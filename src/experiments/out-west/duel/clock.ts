import type { DuelOutcome } from '../data/economy.ts'
import { planFakes } from './judge.ts'
export const CALL_FRAME_SLACK_MS = 8
const MAX_LEAD_MS = 1000
const rng = (): number => Math.random()
const between = (a: number, b: number): number => a + (b - a) * rng()
const noop = (): void => undefined
export const callLead = (inMs: unknown): number =>
  typeof inMs === 'number' && Number.isFinite(inMs) ? Math.min(MAX_LEAD_MS, Math.max(0, inMs)) : 0
export interface PendingCall {
  arm: (duel: number, inMs: unknown) => boolean
  readonly time: number | null
  due: (now: number) => number | null
  clear: () => void
}
export function createPendingCall(): PendingCall {
  let duelId = -1
  let at = 0
  let armed = false
  return {
    arm(duel, inMs) {
      const lead = callLead(inMs)
      armed = lead > 0
      duelId = duel
      at = performance.now() + lead
      return armed
    },
    get time() {
      return armed ? at : null
    },
    due(now) {
      if (!armed || now < at - CALL_FRAME_SLACK_MS) {
        return null
      }
      armed = false
      return duelId
    },
    clear() {
      armed = false
    },
  }
}
export interface StandoffSpec {
  level: number
  waitMs: readonly [number, number]
  fakeChance: number
  maxFakes: number
  cues: readonly string[]
  forced: readonly string[]
  sequence: { cues: readonly string[]; intervalMs: readonly [number, number] } | null
  touch: boolean
}
export interface Verdict {
  duel: number
  outcome: DuelOutcome
  reactionMs: number | null
  enemyMs: number | null
  payout: number
  purse: number
  targetsHit: number
}
export interface ClockEvents {
  cue: (duel: number, cue: string) => void
  call: (duel: number) => void
  verdict: (v: Verdict) => void
  dropped: (reason: string) => void
  reconnecting: (on: boolean) => void
  resumed: (purse: number) => void
}
export interface DuelClock {
  readonly ranked: boolean
  standoff: (spec: StandoffSpec) => number
  callAt: () => number | null
  tick: (now: number) => void
  shot: (target: number, localMs: number | null) => void
  cancel: () => void
  dispose: () => void
}
interface Timed {
  at: number
  cue: string
  fired: boolean
}

export class LocalDuelClock implements DuelClock {
  readonly ranked: boolean = false
  private readonly events: ClockEvents
  private duel = -1
  private live = false as boolean
  private tCall = 0
  private timed: Timed[] = []
  constructor(events: ClockEvents) {
    this.events = events
  }
  standoff(spec: StandoffSpec): number {
    this.duel++
    const now = performance.now()
    const timed: Timed[] = []
    let callIn: number
    if (spec.sequence) {
      let at = 0
      for (const cue of spec.sequence.cues) {
        at += between(spec.sequence.intervalMs[0], spec.sequence.intervalMs[1])
        timed.push({ at, cue, fired: false })
      }
      callIn = at + between(spec.sequence.intervalMs[0], spec.sequence.intervalMs[1])
    } else {
      callIn = between(spec.waitMs[0], spec.waitMs[1])
    }
    for (const at of planFakes(callIn, spec.fakeChance, spec.maxFakes, rng)) {
      const cue = spec.cues[Math.floor(rng() * spec.cues.length)]
      if (cue !== undefined) {
        timed.push({ at, cue, fired: false })
      }
    }
    for (const cue of spec.forced) {
      if (!timed.some((t) => t.cue === cue)) {
        timed.push({ at: between(0.4, 0.75) * callIn, cue, fired: false })
      }
    }
    this.timed = timed.sort((a, b) => a.at - b.at).map((t) => ({ ...t, at: now + t.at }))
    this.tCall = now + callIn
    this.live = true
    return this.duel
  }
  callAt(): number | null {
    return this.live ? this.tCall : null
  }
  tick(now: number): void {
    if (!this.live) {
      return
    }
    for (const t of this.timed) {
      if (!t.fired && now >= t.at) {
        t.fired = true
        this.events.cue(this.duel, t.cue)
      }
    }
    if (now >= this.tCall - CALL_FRAME_SLACK_MS) {
      this.live = false
      this.events.call(this.duel)
    }
  }
  readonly shot: DuelClock['shot'] = noop
  cancel(): void {
    this.live = false
  }
  dispose(): void {
    this.live = false
  }
}
