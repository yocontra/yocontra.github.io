/**
 * Duel flow helpers for `DuelSession`: message parsing, standoff creation, verdict resolution,
 * and leaderboard recording for finished or expired runs.
 */
import type { RankedServerMessage } from '../../src/experiments/out-west/contract/ranked.ts'
import { type DuelRecord, payout, scoreRun } from '../../src/experiments/out-west/data/economy.ts'
import { isNameOwned } from './auth/accounts.ts'
import type { CreditJob } from './duel/credit-outbox.ts'
import type { PvpLink } from './duel/judge-pvp.ts'
import { outlawOpponent } from './duel/opponents.ts'
import {
  CALL_LEAD_MS,
  rankedWaitPlan,
  Standoff,
  type Verdict,
  type WaitStats,
} from './duel/standoff.ts'
import type { Env } from './env.ts'
import { type NameResult, validateName } from './names.ts'
import { creditJobFor } from './ranked/credit.ts'
import { recordRun } from './ranked/finish.ts'
import type { Phase, RunState } from './ranked/run-state.ts'
import { BOSS_LEVEL, LAST_LEVEL, tuningFor } from './tuning.ts'

export interface ActiveDuel {
  duel: number
  level: number
  phase: Phase
  standoff: Standoff
  done: boolean
}

export type ClientMessage =
  | { type: 'standoff'; duel: number; level: number }
  | { type: 'shot'; duel: number; target: number; localMs: number | null }
  | { type: 'pong'; n: number }
  | { type: 'finish'; name: string }

export function parseClientMessage(raw: string): ClientMessage | null {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof value !== 'object' || value === null || !('type' in value)) {
    return null
  }
  return value as ClientMessage
}

export function startRunStandoff(opts: {
  run: RunState | null
  currentActive: ActiveDuel | null
  duel: number
  level: number
  link: () => PvpLink
  onCue: (cue: string) => void
  onCall: (inMs: number) => void
  onEnd: (active: ActiveDuel, verdict: Verdict, stats: WaitStats) => void
}): { ok: true; active: ActiveDuel } | { ok: false; error: string } {
  const { run, currentActive, duel, level } = opts
  if (!run || run.finished || run.complete) {
    return { ok: false, error: 'The run is over.' }
  }
  if (currentActive && !currentActive.done) {
    return { ok: false, error: 'A duel is already in progress.' }
  }
  if (!Number.isInteger(duel) || duel < run.nextDuel) {
    return { ok: false, error: `Duel numbers only go up: use ${run.nextDuel} or more.` }
  }
  if (level !== run.level) {
    return { ok: false, error: 'Ranked runs go in order, starting with outlaw 1.' }
  }
  const tuning = tuningFor(level, run.phase)
  if (!tuning) {
    return { ok: false, error: 'Unknown outlaw.' }
  }
  run.nextDuel = duel + 1
  run.inProgress = duel
  const phase = run.phase
  const standoff: Standoff = new Standoff({
    mode: 'ranked',
    seats: [{ kind: 'human', link: opts.link }, outlawOpponent(tuning)],
    plan: rankedWaitPlan(tuning),
    leadMs: CALL_LEAD_MS,
    events: {
      cue: opts.onCue,
      call: (_seat, inMs) => opts.onCall(inMs),
      end: (verdict, stats) => opts.onEnd(active, verdict, stats),
    },
  })
  const active: ActiveDuel = { duel, level, phase, standoff, done: false }
  return { ok: true, active }
}

export function resolveDuelVerdict(
  run: RunState,
  active: ActiveDuel,
  verdict: Extract<Verdict, { kind: 'ranked' }>,
  stats: WaitStats,
): { resultMessage: RankedServerMessage; creditJob: CreditJob | null } {
  active.done = true
  run.inProgress = null
  const { outcome, reactionMs } = verdict
  const record: DuelRecord = { level: active.level, outcome, reactionMs }

  const bossPhaseOne = active.level === BOSS_LEVEL && active.phase === 1
  let earned = 0
  if (outcome === 'win' && bossPhaseOne) {
    // Phase one only wounds him; the bounty is paid once, on the final kill.
    run.phase = 2
  } else {
    run.records.push(record)
    earned = payout(record)
    if (outcome === 'win') {
      run.winReactions.push(reactionMs ?? 0)
      run.level++
      run.phase = 1
      run.complete = active.level >= LAST_LEVEL
    }
  }
  run.coward ||= outcome === 'coward'

  const creditJob = run.accountId
    ? creditJobFor(run, { level: active.level, outcome, reactionMs, stats, bossPhaseOne })
    : null

  return {
    creditJob,
    resultMessage: {
      type: 'result',
      duel: active.duel,
      outcome,
      reactionMs,
      enemyMs: verdict.enemyMs,
      payout: earned,
      purse: scoreRun(run.records),
      targetsHit: verdict.targetsHit,
    },
  }
}

/** The leaderboard name: the account's own for a signed-in run; a guest may not take an owned one. */
export async function resolveBoardName(
  env: Env,
  run: RunState,
  rawName: string,
): Promise<NameResult> {
  if (run.accountId && run.accountName) {
    return validateName(run.accountName)
  }
  const name = validateName(rawName)
  if (name.ok && (await isNameOwned(env, name.key))) {
    return { ok: false, error: 'That name is taken. Pick another.' }
  }
  return name
}

export async function recordExpiredRun(env: Env, run: RunState): Promise<void> {
  if (!(run.accountId && run.accountName)) {
    return
  }
  const name = validateName(run.accountName)
  if (name.ok) {
    await recordRun(env, run, name).catch((err: unknown) =>
      console.error('expired run could not be recorded', err),
    )
  }
}
