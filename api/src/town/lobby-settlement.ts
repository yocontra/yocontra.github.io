/**
 * Durable deposit, XP, and visit settlement helpers for `Lobby`.
 */
import type { Env } from '../env.ts'
import { FLAG_BADLANDS, flagStatements } from '../moderation/flags.ts'
import {
  type Departure,
  FLAG_AIMBOT,
  type LobbyCore,
  type Session,
  type SettledDeposit,
  type TickOutput,
} from './core.ts'
import type { NativeVisit, PendingXp } from './lobby-stats.ts'
import {
  depositKey,
  depositStatements,
  sessionStartStatement,
  xpFlushStatements,
} from './settle.ts'

export async function loadPersistedDeposits(
  ctx: DurableObjectState,
  pending: Map<string, SettledDeposit>,
): Promise<{ lobbyId: string; visits: NativeVisit[] }> {
  let lobbyId = ''
  ctx.storage.sql.exec(
    'CREATE TABLE IF NOT EXISTS pending_deposits (key TEXT PRIMARY KEY, data TEXT NOT NULL)',
  )
  for (const row of ctx.storage.sql.exec<{ key: string; data: string }>(
    'SELECT key,data FROM pending_deposits',
  )) {
    const deposit = JSON.parse(row.data) as SettledDeposit & { lobbyId: string }
    pending.set(row.key, deposit)
    lobbyId ||= deposit.lobbyId
  }
  const saved = await ctx.storage.list<SettledDeposit & { lobbyId: string }>({ prefix: 'dep:' })
  for (const [key, d] of saved) {
    pending.set(key.slice(4), d)
    lobbyId ||= d.lobbyId
  }
  const visits = [...(await ctx.storage.list<NativeVisit>({ prefix: 'visit:' })).values()]
  return { lobbyId, visits }
}

export function recordPendingDeposit(params: {
  ctx: DurableObjectState
  lobbyId: string
  deposit: SettledDeposit
  pending: Map<string, SettledDeposit>
  onFirstPending: () => void
}): void {
  const { ctx, lobbyId, deposit, pending, onFirstPending } = params
  const key = depositKey(lobbyId, deposit)
  if (pending.has(key)) {
    return
  }
  ctx.storage.sql.exec(
    'INSERT OR IGNORE INTO pending_deposits(key,data) VALUES(?,?)',
    key,
    JSON.stringify({ ...deposit, lobbyId }),
  )
  const stored = ctx.storage.sql
    .exec<{ data: string }>('SELECT data FROM pending_deposits WHERE key=?', key)
    .toArray()[0]
  if (!stored) {
    throw new Error('Pending deposit was not recorded')
  }
  pending.set(key, JSON.parse(stored.data) as SettledDeposit)
  if (pending.size === 1) {
    onFirstPending()
  }
}

export async function flushPendingDeposits(params: {
  ctx: DurableObjectState
  env: Env
  lobbyId: string
  pending: Map<string, SettledDeposit>
  confirm: (deposit: SettledDeposit, ok: boolean) => void
}): Promise<void> {
  const { ctx, env, lobbyId, pending, confirm } = params
  for (const [key, d] of [...pending]) {
    try {
      await env.DB.batch(depositStatements(env, lobbyId, d))
      ctx.storage.sql.exec('DELETE FROM pending_deposits WHERE key=?', key)
      await ctx.storage.delete(`dep:${key}`)
      pending.delete(key)
      confirm(d, true)
    } catch (err) {
      console.error('ffa deposit failed; will retry', key, err)
      confirm(d, false)
    }
  }
}

export async function closeRecordedVisits(params: {
  ctx: DurableObjectState
  env: Env
  visits: readonly NativeVisit[]
  now: number
  nativeVisits: Map<string, NativeVisit>
  staleVisits: Map<string, NativeVisit>
}): Promise<boolean> {
  const { ctx, env, visits, now, nativeVisits, staleVisits } = params
  if (visits.length === 0) {
    return false
  }
  for (const visit of visits) {
    staleVisits.set(visit.sessionId, visit)
  }
  await env.DB.batch(
    visits.map((visit) =>
      env.DB.prepare(
        'UPDATE ffa_sessions SET left_at=COALESCE(left_at,?) WHERE id=? AND lobby_id=?',
      ).bind(now, visit.sessionId, visit.lobbyId),
    ),
  )
  await ctx.storage.delete(visits.map((visit) => `visit:${visit.sessionId}`))
  for (const visit of visits) {
    nativeVisits.delete(visit.sessionId)
    staleVisits.delete(visit.sessionId)
  }
  return true
}

export function queueXpFlush(options: {
  env: Env
  dep: Departure
  leftAt: number | null
  xpFlushes: WeakMap<Session, Promise<void>>
  pendingXp: WeakMap<Session, PendingXp>
  aimbotFlagged: Set<string>
}): Promise<void> {
  const { env, dep, leftAt, xpFlushes, pendingXp, aimbotFlagged } = options
  const previous = xpFlushes.get(dep.session) ?? Promise.resolve()
  const next = previous
    .catch(() => undefined)
    .then(() => runXpFlush({ env, dep, leftAt, pendingXp, aimbotFlagged }))
  xpFlushes.set(dep.session, next)
  return next
}

export async function runXpFlush(params: {
  env: Env
  dep: Departure
  leftAt: number | null
  pendingXp: WeakMap<Session, PendingXp>
  aimbotFlagged: Set<string>
}): Promise<void> {
  const { env, dep, leftAt, pendingXp, aimbotFlagged } = params
  const { session: s, player: p } = dep
  if (!s.ledger) {
    return
  }
  const previous = pendingXp.get(s)
  const pending = previous ?? {
    xp: Math.max(0, p.stats.xp - s.xpFlushed),
    flushIndex: s.xpFlushIndex,
    stats: { ...p.stats },
    flags: s.flags,
    flagNow: (s.flags & FLAG_AIMBOT) !== 0 && !aimbotFlagged.has(s.sessionId),
    leftAt,
  }
  const { statements, xp } = xpFlushStatements(env, {
    session: { ...s, flags: pending.flags, xpFlushed: pending.stats.xp - pending.xp },
    player: { ...p, stats: pending.stats },
    flushIndex: pending.flushIndex,
    leftAt: pending.leftAt,
  })
  // The aimbot heuristic (§3.7) flags the account (§8): it rides in the Badlands from its next
  // join. Written once per session, in the same batch as the stats that carry the evidence.
  const flagNow = pending.flagNow
  if (flagNow) {
    statements.push(
      ...flagStatements(env, {
        accountId: s.accountId,
        bits: FLAG_BADLANDS,
        source: 'aimbot',
        detail: `${p.stats.hits}/${p.stats.shots} hits, ${p.stats.snapHits} snaps`,
      }),
    )
  }
  // A lost D1 acknowledgement must replay the original amount/key, never later earnings.
  pendingXp.set(s, pending)
  try {
    await env.DB.batch(statements)
    s.xpFlushed += xp
    if (xp > 0) {
      s.xpFlushIndex++
    }
    if (flagNow) {
      aimbotFlagged.add(s.sessionId)
    }
    pendingXp.delete(s)
    if (previous && (p.stats.xp > s.xpFlushed || previous.leftAt !== leftAt)) {
      await runXpFlush(params)
    }
  } catch (err) {
    console.error('ffa xp flush failed', s.sessionId, err)
  }
}

export async function recordJoinSession(options: {
  ctx: DurableObjectState
  env: Env
  core: LobbyCore
  lobbyId: string
  session: Session
  isCurrentCore: () => boolean
  xpFlushes: WeakMap<Session, Promise<void>>
  pendingXp: WeakMap<Session, PendingXp>
  nativeVisits: Map<string, NativeVisit>
  staleVisits: Map<string, NativeVisit>
  flushXp: (dep: Departure, leftAt: number | null) => Promise<void>
  closeVisits: (visits: readonly NativeVisit[], now: number) => Promise<void>
}): Promise<boolean> {
  const {
    ctx,
    env,
    core,
    lobbyId,
    session,
    isCurrentCore,
    xpFlushes,
    pendingXp,
    nativeVisits,
    staleVisits,
    flushXp,
    closeVisits,
  } = options
  if (!session.ledger) {
    return true
  }
  await xpFlushes.get(session)
  if (pendingXp.has(session)) {
    const player = core.world.players[session.playerId]
    if (player) {
      await flushXp({ session, player }, null)
    }
    if (pendingXp.has(session)) {
      throw new Error('Session settlement is pending. Try reconnecting shortly.')
    }
  }
  const visit = { sessionId: session.sessionId, lobbyId }
  await sessionStartStatement(env, lobbyId, session).run()
  await ctx.storage.put(`visit:${session.sessionId}`, visit)
  const stillHere =
    isCurrentCore() && Boolean(session.peer) && core.sessionOf(session.playerId) === session
  if (!stillHere) {
    const player = core.world.players[session.playerId]
    if (player) {
      await flushXp({ session, player }, Date.now())
    }
    staleVisits.set(visit.sessionId, visit)
    await closeVisits([visit], Date.now())
    return false
  }
  nativeVisits.set(session.sessionId, visit)
  return true
}

export function processTickSettlement(options: {
  ctx: DurableObjectState
  core: LobbyCore | null
  lobbyId: string
  out: TickOutput
  pending: Map<string, SettledDeposit>
  nativeVisits: Map<string, NativeVisit>
  departed: string[]
  onDeposit: (amount: number) => void
  onKill: () => void
  onFirstPending: () => void
  flushXp: (dep: Departure, leftAt: number | null) => Promise<void>
  closeVisits: (visits: readonly NativeVisit[], now: number) => Promise<void>
}): void {
  const {
    ctx,
    core,
    lobbyId,
    out,
    pending,
    nativeVisits,
    departed,
    onDeposit,
    onKill,
    onFirstPending,
    flushXp,
    closeVisits,
  } = options
  for (const d of out.deposits) {
    const s = core?.sessionOf(d.playerId)
    onDeposit(d.amount + d.commission)
    if (s?.ledger === false) {
      // Dev account without a profile: nothing to settle.
      core?.confirmDeposit(d, true)
      continue
    }
    recordPendingDeposit({ ctx, lobbyId, deposit: d, pending, onFirstPending })
  }
  for (const ev of core?.world.events ?? []) {
    if (ev.type === 'kill') {
      onKill()
    }
  }
  for (const dep of out.departures) {
    departed.push(dep.session.accountId)
    const now = Date.now()
    const visit = nativeVisits.get(dep.session.sessionId)
    ctx.waitUntil(flushXp(dep, now).then(() => closeVisits(visit ? [visit] : [], now)))
  }
}
