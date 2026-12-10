/**
 * Native room admission, WebSocket attachment, alarm scheduling, and minute accounting helpers for `Lobby`.
 */
import { connectClientToRoom, createAuthContext } from '@colyseus/core'
import { CloudflareClient } from 'colyseus-cloudflare/transport'
import { bagStyleIndex } from '../../../src/experiments/out-west/contract/town.ts'
import { recordUsage } from '../budget.ts'
import { getProfile } from '../economy/profile.ts'
import { dyesOf } from '../economy/sinks.ts'
import type { Env } from '../env.ts'
import { NativeBudgetRefusal } from '../game/budget-refusal.ts'
import { createNativeRoom, type NativeFrontierRoom, reserveNativeRoom } from '../game/room.ts'
import type { NativeSeats } from '../game/seats.ts'
import { accountFlags, isShadowed } from '../moderation/flags.ts'
import type { LobbyCore } from './core.ts'
import { buildLobbyStats } from './lobby-stats.ts'
import { lobbyStatsStatement } from './settle.ts'
import { lobbyUpgradeError } from './wire.ts'

export async function issueNativeSeat(options: {
  ctx: DurableObjectState
  env: Env
  seats: NativeSeats
  lobbyId: string
  accountId: string
  protocol: number
}) {
  const { ctx, env, seats, lobbyId, accountId, protocol } = options
  const [profile, flags, dyes] = await Promise.all([
    getProfile(env, accountId),
    accountFlags(env, accountId),
    dyesOf(env, accountId),
  ])
  if (!profile) {
    throw new Error('Profile unavailable')
  }
  return seats.issue(ctx.id.toString(), {
    lobbyId,
    protocol,
    profile: {
      accountId,
      name: profile.name,
      level: profile.level,
      prestige: profile.prestige,
      loadout: Object.values(profile.loadout),
      banked: profile.purse,
      tcpRtt: null,
      ledger: true,
      saddlebag: bagStyleIndex(profile.loadout.saddlebag),
      frozen: isShadowed(flags),
      appearance: { loadout: profile.loadout, dyes },
    },
  })
}

export async function acceptNativeClient(options: {
  ctx: DurableObjectState
  request: Request
  native: NativeFrontierRoom
  core: LobbyCore
  seat: ReturnType<NativeSeats['consume']> & object
  sessionId: string
  nativeClients: Map<WebSocket, CloudflareClient>
}): Promise<Response> {
  const { ctx, request, native, core, seat, sessionId, nativeClients } = options
  await reserveNativeRoom(native, seat.profile, seat.protocol, sessionId)
  const pair = new WebSocketPair()
  const server = pair[1]
  ctx.acceptWebSocket(server)
  const client = new CloudflareClient(sessionId, server, (bytes) => {
    core.metrics.bytesOut += bytes
    core.metrics.msgsOut++
  })
  nativeClients.set(server, client)
  ctx.waitUntil(
    connectClientToRoom(native, client, createAuthContext({ headers: request.headers }), {}).catch(
      (error: unknown) => {
        nativeClients.delete(server)
        server.close(4001, error instanceof Error ? error.message : 'Join failed')
      },
    ),
  )
  return new Response(null, { status: 101, webSocket: pair[0] })
}

export function computeNextAlarmAt(params: {
  hasSettlement: boolean
  seatExpiry: number | undefined
  voiceRetry: number | undefined
  settlementRetryMs: number
  currentAlarmAt: number | undefined
  now: number
}): number | undefined {
  const { hasSettlement, seatExpiry, voiceRetry, settlementRetryMs, currentAlarmAt, now } = params
  const hasWork = hasSettlement || seatExpiry !== undefined || voiceRetry !== undefined
  if (!hasWork) {
    return undefined
  }
  const retry = hasSettlement ? now + settlementRetryMs : Number.POSITIVE_INFINITY
  const next = Math.min(
    seatExpiry ?? Number.POSITIVE_INFINITY,
    retry,
    voiceRetry ?? Number.POSITIVE_INFINITY,
    currentAlarmAt ?? Number.POSITIVE_INFINITY,
  )
  return Number.isFinite(next) ? next : undefined
}

export async function recordMinuteUsage(options: {
  env: Env
  lobbyId: string
  seconds: number
  peakHumans: number
  msgs: number
  minted: number
  burned: number
  deposited: number
  kills: number
  flushes: Promise<void>[]
}): Promise<void> {
  const { env, lobbyId, seconds, peakHumans, msgs, minted, burned, deposited, kills, flushes } =
    options
  const stats = lobbyStatsStatement(env, lobbyId, {
    occupiedSeconds: seconds,
    peakHumans,
    messagesIn: msgs,
    minted,
    burned,
    deposited,
    kills,
  })
  await Promise.allSettled([
    ...flushes,
    recordUsage(env, 'lobby_seconds', seconds),
    recordUsage(env, 'ws_messages', msgs),
    stats.run(),
  ])
}

export async function handleLobbyFetch(options: {
  ctx: DurableObjectState
  request: Request
  seats: NativeSeats
  nativeClients: Map<WebSocket, CloudflareClient>
  scheduleRetry: () => Promise<void>
  openNativeRoom: (lobbyId: string) => Promise<NativeFrontierRoom>
  getCore: () => LobbyCore | null
  getStatsParams: () => {
    lobbyId: string
    running: boolean
    core: LobbyCore | null
    tickDurations: readonly number[]
  }
}): Promise<Response> {
  const {
    ctx,
    request,
    seats,
    nativeClients,
    scheduleRetry,
    openNativeRoom,
    getCore,
    getStatsParams,
  } = options
  const url = new URL(request.url)
  if (request.headers.get('X-Native-Room')) {
    const upgradeError = lobbyUpgradeError(request)
    if (upgradeError) {
      return upgradeError
    }
    if (request.headers.get('X-Native-Room') !== ctx.id.toString()) {
      return new Response('Room expired', { status: 409 })
    }
    const sessionId = url.searchParams.get('sessionId')
    if (!sessionId) {
      return new Response('Seat required', { status: 401 })
    }
    const seat = seats.consume(
      sessionId,
      request.headers.get('X-Account-Id') ?? '',
      request.headers.get('X-Lobby-Id') ?? '',
    )
    if (!seat || seat.lobbyId !== request.headers.get('X-Lobby-Id')) {
      return new Response('Seat expired or already consumed', { status: 409 })
    }
    await scheduleRetry()
    const native = await openNativeRoom(seat.lobbyId)
    const core = getCore()
    if (!core) {
      return new Response('Room expired', { status: 409 })
    }
    return acceptNativeClient({
      ctx,
      request,
      native,
      core,
      seat,
      sessionId,
      nativeClients,
    })
  }
  if (url.pathname === '/stats') {
    return Response.json(buildLobbyStats(getStatsParams()))
  }
  return new Response('The game has been updated. Refresh to reconnect.', { status: 410 })
}

export function reportLobbyDirectory(options: {
  ctx: DurableObjectState
  env: Env
  directoryName: string
  report: { lobbyId: string; humans: number; arrived: string[]; departed: string[] }
}): void {
  const { ctx, env, directoryName, report } = options
  const dir = env.LOBBY_DIR.get(env.LOBBY_DIR.idFromName(directoryName))
  ctx.waitUntil(
    dir.report(report).catch((err: unknown) => console.error('directory report failed', err)),
  )
}

export async function startNativeRoomLease(options: {
  directory: ReturnType<Env['LOBBY_DIR']['get']>
  isCurrentCore: () => boolean
  setLeaseId: (id: string) => void
  isActiveLease: (id: string) => boolean
  onGranted: (observedAt: number) => void
}): Promise<void> {
  const { directory, isCurrentCore, setLeaseId, isActiveLease, onGranted } = options
  if (!isCurrentCore()) {
    throw new DOMException('Town was closed', 'AbortError')
  }
  const id = crypto.randomUUID()
  setLeaseId(id)
  const grant = await directory.leaseRoom(id, 0)
  if (!isActiveLease(id)) {
    if (grant.ok) {
      await directory.leaseRoom(id, 0, true)
    }
    throw new DOMException('Town was closed', 'AbortError')
  }
  if (!grant.ok) {
    setLeaseId('')
    throw new NativeBudgetRefusal('Today’s free hosting allowance is exhausted')
  }
  onGranted(grant.observedAt)
}

export async function renewNativeRoomLease(options: {
  directory: ReturnType<Env['LOBBY_DIR']['get']>
  leaseId: string
  messages: number
  lobbyId: string
  humans: number
  accounts: string[]
  isActiveLease: () => boolean
  onRenewed: () => void
  onExpired: (observedAt: number) => void
  onError: () => void
}): Promise<void> {
  const {
    directory,
    leaseId,
    messages,
    lobbyId,
    humans,
    accounts,
    isActiveLease,
    onRenewed,
    onExpired,
    onError,
  } = options
  try {
    const grant = await directory.leaseRoom(leaseId, messages, false, {
      lobbyId,
      humans,
      accounts,
    })
    if (!isActiveLease()) {
      await directory.leaseRoom(leaseId, 0, true)
      return
    }
    if (grant.ok) {
      onRenewed()
    } else {
      onExpired(grant.observedAt)
    }
  } catch {
    if (isActiveLease()) {
      onError()
    }
  }
}

export function openLobbyNativeRoom(options: {
  id: string
  core: LobbyCore
  onTick: (out: import('./core.ts').TickOutput) => void
  onStart: () => Promise<void>
  readJoinBlocks: (id: string) => Promise<import('./callout-blocks.ts').JoinBlocks>
  onJoin: (session: import('./core.ts').Session) => Promise<void>
  onLeave: (session: import('./core.ts').Session) => void
  onEmpty: () => void
  onControl: (session: import('./core.ts').Session, text: string, gameNow: number) => void
  isCurrentCore: () => boolean
  onCreated: (created: NativeFrontierRoom) => void
  onFailed: () => void
}): Promise<NativeFrontierRoom> {
  const { isCurrentCore, onCreated, onFailed, ...roomOptions } = options
  return createNativeRoom(roomOptions)
    .then(async (created) => {
      if (!isCurrentCore()) {
        created.stopGameplay()
        await created.disconnect()
        throw new DOMException('Town was closed', 'AbortError')
      }
      onCreated(created)
      return created
    })
    .catch((error) => {
      if (isCurrentCore()) {
        onFailed()
      }
      throw error
    })
}

export function retireNativeRuntime(options: {
  ctx: DurableObjectState
  directory: ReturnType<Env['LOBBY_DIR']['get']>
  leaseId: string
  msgsDelta: number
  leaseTimer: ReturnType<typeof setTimeout> | undefined
  leaseWatchdog: ReturnType<typeof setTimeout> | undefined
  native: NativeFrontierRoom | undefined
}): void {
  const { ctx, directory, leaseId, msgsDelta, leaseTimer, leaseWatchdog, native } = options
  if (leaseId) {
    ctx.waitUntil(directory.leaseRoom(leaseId, Math.max(0, msgsDelta), true).then(() => undefined))
  }
  clearTimeout(leaseTimer)
  clearTimeout(leaseWatchdog)
  if (native) {
    native.stopGameplay()
    ctx.waitUntil(native.disconnect().then(() => undefined))
  }
}
