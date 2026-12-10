/**
 * The Bounty Hunt beat sheet, transport-agnostic: intro, cock, walk, turn, wait, call, judge,
 * result, rematch. The DuelRoom Durable Object feeds it socket events and gives it a clock; tests
 * drive it with a fake clock. Every timed decision is the server's.
 */
import {
  type Beat,
  type DuelResult,
  INTRO_MS,
  MAX_REMATCHES,
  type MatchOutcome,
  PACE_MS,
  READY_TIMEOUT_MS,
  RECONNECT_GRACE_MS,
  REMATCH_WINDOW_MS,
  type RoomClientMessage,
  type RoomServerMessage,
  TURN_MS,
} from '../../../src/experiments/out-west/contract/duel.ts'
import type { Pair, Seat } from './judge-pvp.ts'
import type { AiOpponent, Rng } from './opponents.ts'
import {
  buildSyncMessage,
  classifyVerdict,
  cockTimeoutOutcome,
  createRoomStandoff,
  createWalkState,
  deliverDuelSettlement,
  dispatchRoomMessage,
  leaveOutcome,
  type RoomBeatHost,
  stepWalk,
  type WalkState,
} from './room-beats.ts'
import type { RestState, RoomFlowOptions, RoomIo } from './room-types.ts'
import type { Clock, Standoff, Verdict, WaitStats } from './standoff.ts'

/** Pause between a dead heat and the sudden-death wait (both men fall, then get up). */
export const DEAD_HEAT_PAUSE_MS = 2500
export const SUDDEN_DEATH_WAIT: readonly [number, number] = [1500, 3500]
const TAUNT_GAP_MS = 2000

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0)

export class RoomFlow {
  private readonly makeAi: (() => AiOpponent) | null
  private readonly matchId: string
  private readonly io: RoomIo
  private readonly clock: Clock
  private readonly rng: Rng

  beat: Beat = 'intro'
  deadline: number | null = null
  rematch = 0
  draw = 0
  pace = 0
  private walkState: WalkState = createWalkState(0, Math.random)
  private readonly ready: [boolean, boolean] = [false, false]
  private readonly holding: [boolean, boolean] = [false, false]
  readonly connected: [boolean, boolean] = [false, false]
  private readonly graceUntil: [number | null, number | null] = [null, null]
  private votes: [boolean, boolean] = [false, false]
  private deadHeats = 0
  private startedAt = 0
  private standoff: Standoff | null = null
  private last: DuelResult | null = null
  private readonly lastTaunt: [number, number] = [0, 0]
  private timers: (() => void)[] = []
  private readonly graceTimers: [(() => void) | null, (() => void) | null] = [null, null]

  constructor(options: RoomFlowOptions) {
    this.makeAi = options.ai
    this.matchId = options.matchId ?? ''
    this.io = options.io
    this.clock = options.clock
    this.rng = options.rng ?? Math.random
    if (this.makeAi) {
      // The AI seat is always present, always ready, always holding.
      this.connected[1] = true
    }
  }

  private isAi(seat: Seat): boolean {
    return seat === 1 && this.makeAi !== null
  }

  private humans(): Seat[] {
    return this.makeAi ? [0] : [0, 1]
  }

  private broadcast(message: RoomServerMessage): void {
    for (const seat of this.humans()) {
      if (this.connected[seat]) {
        this.io.send(seat, message)
      }
    }
  }

  private clearTimers(): void {
    for (const cancel of this.timers) {
      cancel()
    }
    this.timers = []
  }

  private after(ms: number, fn: () => void): void {
    this.timers.push(this.clock.after(ms, fn))
  }

  private setBeat(beat: Beat, deadline: number | null = null): void {
    this.beat = beat
    this.deadline = deadline
    this.broadcast({ type: 'beat', serverTime: this.clock.now(), beat, deadline })
  }

  /** True while the duel is live and before the call (drops get a grace, flee is a dodge/forfeit). */
  private preCall(): boolean {
    return ['intro', 'cock', 'walk', 'turn', 'wait'].includes(this.beat)
  }

  // --- start -----------------------------------------------------------------------------------

  /** Begin a duel: the first from the queue (with an intro) or a rematch (without). */
  start(rematch = 0): void {
    this.clearTimers()
    this.rematch = rematch
    this.deadHeats = 0
    this.pace = 0
    this.votes = [false, false]
    this.ready.fill(false)
    this.holding.fill(false)
    this.startedAt = this.clock.now()
    if (this.makeAi) {
      this.ready[1] = true
      this.holding[1] = true
    }
    this.io.started?.(rematch)
    if (rematch === 0) {
      this.setBeat('intro', this.clock.now() + INTRO_MS)
      this.after(INTRO_MS, () => this.cock())
    } else {
      this.cock()
    }
  }

  private cock(): void {
    // No READY deadline (or dodge fine) against a ghost or the Town Outlaw: `maybeWalk` cocks you.
    this.setBeat('cock', this.makeAi ? null : this.clock.now() + READY_TIMEOUT_MS)
    if (!this.makeAi) {
      this.after(READY_TIMEOUT_MS, () => {
        const out = cockTimeoutOutcome(this.ready)
        if (out.kind === 'timeout') {
          this.closeRoom('timeout')
          return
        }
        this.finish('dodge', { winner: out.winner, culprit: out.culprit })
      })
    }
    this.maybeWalk()
  }

  private maybeWalk(): void {
    if (this.makeAi && this.beat === 'cock' && this.connected[0] && !this.ready[0]) {
      // against an AI the human is cocked for them, once they're at the table (a drop waits)
      this.ready[0] = true
      this.broadcast({ type: 'ready', seat: 0 })
    }
    if (this.beat === 'cock' && this.ready[0] && this.ready[1]) {
      this.clearTimers()
      this.walk()
    }
  }

  // --- walk ------------------------------------------------------------------------------------

  private walk(): void {
    this.walkState = createWalkState(this.clock.now(), this.rng)
    this.pace = 0
    this.setBeat('walk')
    this.after(PACE_MS, () => this.walkTick())
  }

  private walkTick(): void {
    if (this.beat !== 'walk') {
      return
    }
    const step = stepWalk(this.walkState, {
      now: this.clock.now(),
      bothConnected: this.connected[0] && this.connected[1],
      bothHolding: this.holding[0] && this.holding[1],
    })
    if (step.kind === 'pace') {
      this.pace = step.n
      this.broadcast({ type: 'pace', n: step.n, auto: step.auto })
      if (step.turn) {
        this.turn()
        return
      }
    } else if (step.kind === 'heckle') {
      this.broadcast({ type: 'heckle' })
    }
    this.after(PACE_MS, () => this.walkTick())
  }

  private turn(): void {
    this.clearTimers()
    this.setBeat('turn', this.clock.now() + TURN_MS)
    this.after(TURN_MS, () => this.wait(false))
  }

  // --- wait, call, judge -----------------------------------------------------------------------

  private beatHost(): RoomBeatHost {
    return {
      matchId: this.matchId,
      draw: this.draw,
      rematch: this.rematch,
      deadHeats: this.deadHeats,
      startedAt: this.startedAt,
      beat: this.beat,
      deadline: this.deadline,
      pace: this.pace,
      ready: this.ready,
      holding: this.holding,
      connected: this.connected,
      last: this.last,
      lastTaunt: this.lastTaunt,
      makeAi: this.makeAi,
      io: this.io,
      clock: this.clock,
      rng: this.rng,
      humans: () => this.humans(),
      broadcast: (msg) => this.broadcast(msg),
      onLast: (last) => {
        this.last = last
      },
      onAfterResult: (outcome, culprit) => this.afterResult(outcome, culprit),
    }
  }

  private wait(suddenDeath: boolean): void {
    this.clearTimers()
    this.draw++
    const draw = this.draw
    const standoff = createRoomStandoff(this.beatHost(), suddenDeath, SUDDEN_DEATH_WAIT, {
      onCall: (seat, inMs) => {
        if (this.connected[seat]) {
          this.io.send(seat, { type: 'call', draw, inMs })
        }
        this.beat = 'called'
      },
      onEnd: (ended, verdict, stats) => {
        if (this.standoff === ended) {
          this.standoff = null
          this.onVerdict(verdict, stats)
        }
      },
    })
    this.standoff = standoff
    if (suddenDeath) {
      this.broadcast({ type: 'suddenDeath', draw })
    }
    this.setBeat('wait')
    standoff.start()
  }

  private onVerdict(verdict: Verdict, stats: WaitStats): void {
    const decision = classifyVerdict(verdict)
    if (decision.kind === 'ignore') {
      return
    }
    if (decision.kind === 'finish') {
      this.finish(decision.outcome, decision.who, decision.ms, stats)
      return
    }
    this.deadHeats++
    if (this.deadHeats >= 2) {
      this.finish('draw', { winner: null, culprit: null }, decision.ms, stats)
      return
    }
    this.broadcast({
      type: 'deadHeat',
      draw: this.draw,
      reactions: decision.ms,
      deadHeats: this.deadHeats,
    })
    this.beat = 'turn'
    this.after(DEAD_HEAT_PAUSE_MS, () => this.wait(true))
  }

  // --- result and rematch ----------------------------------------------------------------------

  private clearGrace(seat: Seat): void {
    this.graceTimers[seat]?.()
    this.graceTimers[seat] = null
    this.graceUntil[seat] = null
  }

  private finish(
    outcome: MatchOutcome,
    who: { winner: Seat | null; culprit: Seat | null },
    reactions: Pair<number | null> = [null, null],
    wait: WaitStats | null = null,
  ): void {
    this.clearTimers()
    this.standoff?.abort()
    this.standoff = null
    this.clearGrace(0)
    this.clearGrace(1)
    const now = this.clock.now()
    // provisional: the window really starts when the settled results go out (`afterResult`)
    this.setBeat('result', now + REMATCH_WINDOW_MS)
    deliverDuelSettlement(this.beatHost(), { outcome, who, reactions, wait, endedAt: now })
  }

  private afterResult(outcome: MatchOutcome, culprit: Seat | null): void {
    if (outcome === 'dodge' && culprit !== null) {
      // A dodge ends the room; the dodged player goes back to the front of the queue.
      this.io.requeue?.(other(culprit))
      this.closeRoom('opponent-left')
      return
    }
    const anyone = this.humans().some((s) => this.connected[s])
    if (!anyone || this.rematch >= MAX_REMATCHES) {
      this.closeRoom('done')
      return
    }
    // The window opens now, with the results, not at the verdict: settling (a D1 batch) and the
    // client's kill cam both come out of it otherwise. `idle` hands the deadline to the host, which
    // keeps it in storage and sets its alarm there, so a hibernated room wakes at the right time.
    this.deadline = this.clock.now() + REMATCH_WINDOW_MS
    this.broadcastVotes()
    this.io.idle(this.deadline ?? this.clock.now())
  }

  private broadcastVotes(): void {
    this.broadcast({
      type: 'rematch',
      votes: this.votes,
      deadline: this.deadline ?? this.clock.now(),
      left: MAX_REMATCHES - this.rematch,
    })
  }

  private vote(seat: Seat): void {
    if (this.beat !== 'result' || this.rematch >= MAX_REMATCHES) {
      return
    }
    this.votes[seat] = true
    if (this.makeAi) {
      this.votes[1] = true
    }
    this.broadcastVotes()
    if (this.votes[0] && this.votes[1]) {
      this.start(this.rematch + 1)
    }
  }

  /** The rematch window ran out (the host's alarm). */
  rematchExpired(): void {
    if (this.beat === 'result') {
      this.closeRoom('done')
    }
  }

  private closeRoom(reason: 'done' | 'opponent-left' | 'timeout'): void {
    this.clearTimers()
    this.standoff?.abort()
    this.beat = 'closed'
    this.broadcast({ type: 'closed', reason })
    this.io.close(reason)
  }

  // --- connections -----------------------------------------------------------------------------

  connect(seat: Seat): void {
    this.connected[seat] = true
    const wasAway = this.graceUntil[seat] !== null
    this.clearGrace(seat)
    this.io.send(seat, this.sync())
    this.sendPresence(seat, true, null)
    this.maybeWalk()
    if (wasAway && this.beat === 'wait' && !this.standoff) {
      // The wait re-rolls after a reconnect.
      this.turn()
    }
  }

  disconnect(seat: Seat): void {
    if (!this.connected[seat]) {
      return
    }
    this.connected[seat] = false
    this.holding[seat] = false
    if (this.beat === 'result' || this.beat === 'closed') {
      if (!this.humans().some((s) => this.connected[s]) && this.beat === 'result') {
        this.closeRoom('done')
      }
      return
    }
    if (!this.preCall()) {
      // After the call there is no grace; any shot already received counts.
      return
    }
    const until = this.clock.now() + RECONNECT_GRACE_MS
    this.graceUntil[seat] = until
    if (this.beat === 'wait' && this.standoff?.phase === 'waiting') {
      this.standoff.abort()
      this.standoff = null
      this.clearTimers()
    }
    this.sendPresence(seat, false, until)
    this.graceTimers[seat] = this.clock.after(RECONNECT_GRACE_MS, () => this.graceExpired(seat))
  }

  private graceExpired(seat: Seat): void {
    this.graceTimers[seat] = null
    if (!this.connected[seat] && this.preCall()) {
      this.leave(seat)
    }
  }

  /** Ran or never came back: a dodge before the walk (against an AI just a close), then a forfeit. */
  private leave(seat: Seat): void {
    const out = leaveOutcome(this.beat, this.makeAi !== null, this.preCall())
    if (out === 'close') {
      this.closeRoom('done')
    } else if (out === 'dodge' || out === 'forfeit') {
      this.finish(out, { winner: other(seat), culprit: seat })
    }
  }

  private sendPresence(seat: Seat, connected: boolean, graceUntil: number | null): void {
    const peer = other(seat)
    if (!this.isAi(peer) && this.connected[peer]) {
      this.io.send(peer, { type: 'presence', seat, connected, graceUntil })
    }
  }

  sync(): RoomServerMessage {
    return buildSyncMessage(this.beatHost())
  }

  // --- messages --------------------------------------------------------------------------------

  message(seat: Seat, message: RoomClientMessage): void {
    dispatchRoomMessage(
      this.beatHost(),
      {
        standoff: this.standoff,
        tauntGapMs: TAUNT_GAP_MS,
        onWalkCheck: () => this.maybeWalk(),
        onRematch: (s) => this.vote(s),
        onFlee: (s) => this.leave(s),
      },
      seat,
      message,
    )
  }

  // --- hibernation -----------------------------------------------------------------------------

  rest(): RestState | null {
    if (this.beat !== 'result' || this.deadline === null) {
      return null
    }
    return { rematch: this.rematch, votes: this.votes, deadline: this.deadline, last: this.last }
  }

  /** Rebuild after the host woke from hibernation during the rematch window. */
  restore(state: RestState, connected: Pair<boolean>): void {
    this.beat = 'result'
    this.rematch = state.rematch
    this.votes = [state.votes[0], state.votes[1]]
    this.deadline = state.deadline
    this.last = state.last
    this.connected[0] = connected[0]
    if (!this.makeAi) {
      this.connected[1] = connected[1]
    }
    this.draw = state.last?.draw ?? 0
  }
}
