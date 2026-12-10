/**
 * Pure beat-sheet helpers for `RoomFlow`: walk pacing, standoff setup, verdict classification,
 * settlement delivery, sync state, and client message dispatch.
 */
import {
  type Beat,
  type DuelResult,
  type MatchOutcome,
  PVP_CUES,
  type RoomClientMessage,
  type RoomServerMessage,
  type Settlement,
  STALL_AUTO_WALK_MS,
  STALL_HECKLE_MS,
  TAUNTS,
  type Taunt,
} from '../../../src/experiments/out-west/contract/duel.ts'
import type { Pair, Seat } from './judge-pvp.ts'
import type { AiOpponent, Rng } from './opponents.ts'
import type { FinishedDuel, RoomIo } from './room-types.ts'
import {
  CALL_LEAD_MS,
  type Clock,
  pvpWaitPlan,
  Standoff,
  type Verdict,
  type WaitStats,
} from './standoff.ts'

export interface WalkState {
  paces: number
  pace: number
  lastProgress: number
  heckled: boolean
  autoWalk: boolean
}

export type WalkStep =
  | { kind: 'wait' | 'heckle' }
  | { kind: 'pace'; n: number; auto: boolean; turn: boolean }

export interface RoomBeatHost {
  matchId: string
  draw: number
  rematch: number
  deadHeats: number
  startedAt: number
  beat: Beat
  deadline: number | null
  pace: number
  ready: [boolean, boolean]
  holding: [boolean, boolean]
  connected: Pair<boolean>
  last: DuelResult | null
  lastTaunt: [number, number]
  makeAi: (() => AiOpponent) | null
  io: RoomIo
  clock: Clock
  rng: Rng
  humans: () => Seat[]
  broadcast: (message: RoomServerMessage) => void
  onLast: (last: DuelResult) => void
  onAfterResult: (outcome: MatchOutcome, culprit: Seat | null) => void
}

export function createWalkState(now: number, rng: Rng): WalkState {
  return {
    paces: 5 + Math.floor(rng() * 5),
    pace: 0,
    lastProgress: now,
    heckled: false,
    autoWalk: false,
  }
}

export function stepWalk(
  state: WalkState,
  opts: { now: number; bothConnected: boolean; bothHolding: boolean },
): WalkStep {
  const { now, bothConnected, bothHolding } = opts
  if (!bothConnected) {
    // A drop pauses the walk and its stall clock until they're back or forfeit.
    state.lastProgress = now
    return { kind: 'wait' }
  }
  if (state.autoWalk || bothHolding) {
    state.pace++
    state.lastProgress = now
    return { kind: 'pace', n: state.pace, auto: state.autoWalk, turn: state.pace >= state.paces }
  }
  if (now - state.lastProgress >= STALL_AUTO_WALK_MS) {
    state.autoWalk = true
  } else if (!state.heckled && now - state.lastProgress >= STALL_HECKLE_MS) {
    state.heckled = true
    return { kind: 'heckle' }
  }
  return { kind: 'wait' }
}

export function createRoomStandoff(
  host: RoomBeatHost,
  suddenDeath: boolean,
  suddenDeathWait: readonly [number, number],
  callbacks: {
    onCall: (seat: Seat, inMs: number) => void
    onEnd: (standoff: Standoff, verdict: Verdict, stats: WaitStats) => void
  },
): Standoff {
  const draw = host.draw
  const plan = suddenDeath
    ? pvpWaitPlan(PVP_CUES, host.rng, suddenDeathWait, host.rng() < 0.5 ? 0 : 1)
    : pvpWaitPlan(PVP_CUES, host.rng)
  const human = (seat: Seat) => ({ kind: 'human' as const, link: () => host.io.link(seat) })
  const standoff: Standoff = new Standoff({
    mode: 'pvp',
    seats: [human(0), host.makeAi ? host.makeAi() : human(1)],
    plan,
    clock: host.clock,
    rng: host.rng,
    leadMs: CALL_LEAD_MS,
    events: {
      cue: (cue) => host.broadcast({ type: 'cue', draw, cue }),
      call: callbacks.onCall,
      end: (verdict, stats) => callbacks.onEnd(standoff, verdict, stats),
    },
  })
  return standoff
}

export type VerdictDecision =
  | { kind: 'ignore' }
  | {
      kind: 'finish'
      outcome: MatchOutcome
      who: { winner: Seat | null; culprit: Seat | null }
      ms: Pair<number | null>
    }
  | { kind: 'deadHeat'; ms: Pair<number | null> }

const otherSeat = (seat: Seat): Seat => (seat === 0 ? 1 : 0)

export function classifyVerdict(verdict: Verdict): VerdictDecision {
  if (verdict.kind === 'ranked') {
    return { kind: 'ignore' }
  }
  const ms = verdict.ms
  switch (verdict.kind) {
    case 'win':
      return { kind: 'finish', outcome: 'win', who: { winner: verdict.winner, culprit: null }, ms }
    case 'coward':
      return {
        kind: 'finish',
        outcome: 'coward',
        who: { winner: otherSeat(verdict.who), culprit: verdict.who },
        ms,
      }
    case 'froze':
      return { kind: 'finish', outcome: 'froze', who: { winner: null, culprit: null }, ms }
    default:
      return { kind: 'deadHeat', ms }
  }
}

export function deliverDuelSettlement(
  host: RoomBeatHost,
  opts: {
    outcome: MatchOutcome
    who: { winner: Seat | null; culprit: Seat | null }
    reactions: Pair<number | null>
    wait: WaitStats | null
    endedAt: number
  },
): void {
  const { winner, culprit } = opts.who
  const duel: FinishedDuel = {
    rematch: host.rematch,
    outcome: opts.outcome,
    winner,
    culprit,
    reactions: [opts.reactions[0], opts.reactions[1]],
    deadHeats: host.deadHeats,
    wait: opts.wait,
    startedAt: host.startedAt,
    endedAt: opts.endedAt,
  }
  const base: DuelResult = {
    type: 'result',
    serverTime: opts.endedAt,
    matchId: host.matchId,
    draw: host.draw,
    outcome: opts.outcome,
    winner,
    culprit,
    reactions: duel.reactions,
    deadHeats: host.deadHeats,
    you: null,
    settled: false,
  }
  host.onLast(base)
  const sendResults = (settlements: Pair<Settlement | null> | null) => {
    for (const seat of host.humans()) {
      const you = settlements?.[seat] ?? null
      const message = {
        ...base,
        serverTime: host.clock.now(),
        you,
        settled: settlements !== null,
      }
      host.onLast({ ...message, you: null })
      if (host.connected[seat]) {
        host.io.send(seat, message)
      }
    }
    host.onAfterResult(opts.outcome, culprit)
  }
  host.io.settle(duel).then(sendResults, () => sendResults(null))
}

export function resolveTaunt(opts: {
  taunt: unknown
  beat: Beat
  lastAt: number
  now: number
  gapMs: number
}): Taunt | null {
  const allowed = opts.beat === 'intro' || opts.beat === 'result'
  if (!allowed || opts.now - opts.lastAt < opts.gapMs) {
    return null
  }
  return TAUNTS.find((t) => t === opts.taunt) ?? null
}

export function cockTimeoutOutcome(
  ready: Pair<boolean>,
): { kind: 'timeout' } | { kind: 'dodge'; winner: Seat; culprit: Seat } {
  const lazy = ([0, 1] as const).filter((s) => !ready[s])
  const [first] = lazy
  if (lazy.length === 2 || first === undefined) {
    return { kind: 'timeout' }
  }
  return { kind: 'dodge', winner: otherSeat(first), culprit: first }
}

export function leaveOutcome(
  beat: Beat,
  hasAi: boolean,
  preCall: boolean,
): 'close' | 'dodge' | 'forfeit' | 'none' {
  const beforeWalk = beat === 'intro' || beat === 'cock'
  if (beforeWalk && hasAi) {
    return 'close'
  }
  if (beforeWalk) {
    return 'dodge'
  }
  return preCall ? 'forfeit' : 'none'
}

export function dispatchRoomMessage(
  host: RoomBeatHost,
  opts: {
    standoff: Standoff | null
    tauntGapMs: number
    onWalkCheck: () => void
    onRematch: (seat: Seat) => void
    onFlee: (seat: Seat) => void
  },
  seat: Seat,
  message: RoomClientMessage,
): void {
  switch (message.type) {
    case 'ready':
      if (host.beat === 'cock' && !host.ready[seat]) {
        host.ready[seat] = true
        host.broadcast({ type: 'ready', seat })
        opts.onWalkCheck()
      }
      return
    case 'hold':
      if (host.holding[seat] !== Boolean(message.down)) {
        host.holding[seat] = Boolean(message.down)
        host.broadcast({ type: 'holding', holding: [host.holding[0], host.holding[1]] })
      }
      return
    case 'shot':
      if (message.draw === host.draw && opts.standoff) {
        const local = typeof message.localMs === 'number' ? message.localMs : null
        opts.standoff.shot(seat, local)
      }
      return
    case 'taunt': {
      const now = host.clock.now()
      const known = resolveTaunt({
        taunt: message.taunt,
        beat: host.beat,
        lastAt: host.lastTaunt[seat],
        now,
        gapMs: opts.tauntGapMs,
      })
      if (known) {
        host.lastTaunt[seat] = now
        host.broadcast({ type: 'taunt', seat, taunt: known })
      }
      return
    }
    case 'rematch':
      opts.onRematch(seat)
      return
    case 'flee':
      opts.onFlee(seat)
      return
    default:
      return
  }
}

export function buildSyncMessage(host: RoomBeatHost): RoomServerMessage {
  return {
    type: 'sync',
    serverTime: host.clock.now(),
    beat: host.beat,
    deadline: host.deadline,
    pace: host.pace,
    draw: host.draw,
    ready: [host.ready[0], host.ready[1]],
    holding: [host.holding[0], host.holding[1]],
    connected: [host.connected[0], host.connected[1]],
    last: host.last,
  }
}
