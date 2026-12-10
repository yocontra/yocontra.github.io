/**
 * LobbyCore: one Frontier lobby without the Workers plumbing. Sessions, send-on-change input
 * queues, rate limits, server bots, the tick, showdown judging, snapshots, and the money that must
 * be settled. The Lobby DO wraps it with sockets, timers and D1; tests and the bench drive it
 * directly.
 */
import {
  NONE,
  type ServerControl,
  TOWN_CLOSE_REPLACED,
} from '../../../src/experiments/out-west/contract/town.ts'
import {
  MAX_FRONTIER_BOTS,
  MAX_INPUT_MSGS_PER_SEC,
  MAX_PLAYERS,
  TICK_HZ,
} from '../../../src/experiments/out-west/ffa/sim/constants.ts'
import {
  activePlayers,
  createWorld,
  pairKey,
  type World,
} from '../../../src/experiments/out-west/ffa/sim/state.ts'
import type { InputFrame } from '../../../src/experiments/out-west/ffa/sim/types.ts'
import {
  addPlayer,
  disconnectPlayer,
  reconnectPlayer,
  removePlayer,
  step,
} from '../../../src/experiments/out-west/ffa/sim/world.ts'
import { ShowdownJudge } from '../../../src/experiments/out-west/runtime/showdown.ts'
import { looksLikeAimbot } from './aimbot.ts'
import { BotDirector } from './bots.ts'
import {
  balanceTownBots,
  broadcastControl,
  type CoreMetrics,
  collectDeposits,
  createSession,
  type Departure,
  evictTownBot,
  type JoinProfile,
  type Peer,
  reapGonePlayers,
  type Session,
  type SettledDeposit,
  sendWelcome,
  type TickOutput,
  updateBlocked,
} from './core-session.ts'
import { applyPractice, type PracticeOptions, stakeRespawns } from './practice.ts'

export type {
  CoreMetrics,
  Departure,
  JoinProfile,
  Peer,
  Session,
  SettledDeposit,
  TickOutput,
} from './core-session.ts'

/** Lobbies keep at least this many bodies in town (bots fill in) while any human is present. */
export const DEFAULT_TOWN_POPULATION = 6
const MAX_FLOOD_STRIKES = 60
/** Aimbot heuristics (§3.7): flag, never auto-ban. */
export const FLAG_AIMBOT = 1
export const FLAG_FLOOD = 2

export class LobbyCore {
  private readonly maxBots: number
  readonly lobbyId: string
  world: World
  readonly sessions = new Map<number, Session>()
  private readonly byAccount = new Map<string, Session>()
  /** The bots' brains (dev harnesses set `rally` on it; see `BotDirector.rally`). */
  readonly bots: BotDirector
  private readonly judge: ShowdownJudge
  /** Explicit test/bench target; the constructor's production bot limit still applies. */
  botTarget = 0
  /** Bodies bots keep the town at while a human is in; only dev `?bots=0` sets it to 0. */
  ambientPopulation = DEFAULT_TOWN_POPULATION
  practice: PracticeOptions | null = null
  readonly metrics: CoreMetrics = { ticks: 0, bytesOut: 0, msgsOut: 0, msgsIn: 0, droppedIn: 0 }

  constructor(lobbyId: string, seed: number, maxBots = MAX_FRONTIER_BOTS) {
    this.maxBots = maxBots
    this.lobbyId = lobbyId
    this.world = createWorld({ seed })
    this.bots = new BotDirector(seed)
    this.judge = new ShowdownJudge(seed)
  }

  /** The practice town (the loopback host only, never the Lobby DO): see `practice.ts`. */
  usePractice(rules: PracticeOptions | null): void {
    this.practice = rules
    applyPractice(this.world, this.bots, rules)
  }

  /** Connected or lingering humans: the lobby ticks while this is above zero. */
  humans(): number {
    return this.sessions.size
  }

  connectedHumans(): number {
    let n = 0
    for (const s of this.sessions.values()) {
      if (s.peer) {
        n++
      }
    }
    return n
  }

  accounts(): string[] {
    return [...this.byAccount.keys()]
  }

  private broadcast(msg: ServerControl, except = -1): void {
    broadcastControl(this.sessions.values(), msg, except)
  }

  private welcome(s: Session): void {
    sendWelcome(this.lobbyId, this.world, this.sessions, s)
  }

  /** Apply current symmetric D1 truth to the account pair, resolving their live slots here. */
  setCalloutBlocked(accountA: string, accountB: string, blocked: boolean): void {
    const a = this.byAccount.get(accountA)
    const b = this.byAccount.get(accountB)
    updateBlocked(a, accountB, blocked)
    updateBlocked(b, accountA, blocked)
    if (!(a && b)) {
      return
    }
    const key = pairKey(a.playerId, b.playerId)
    if (blocked) {
      this.world.noDuel.add(key)
      const from = this.world.players[a.playerId]
      const to = this.world.players[b.playerId]
      if (from?.calledBy === b.playerId) {
        from.calledBy = NONE
      }
      if (to?.calledBy === a.playerId) {
        to.calledBy = NONE
      }
    } else {
      this.world.noDuel.delete(key)
    }
  }

  private adoptCalloutBlocks(session: Session, blocked: readonly string[]): void {
    session.blocked = new Set(blocked)
    for (const other of this.sessions.values()) {
      if (other !== session) {
        this.setCalloutBlocked(
          session.accountId,
          other.accountId,
          session.blocked.has(other.accountId),
        )
      }
    }
  }

  private occupied(): number {
    return [...activePlayers(this.world)].length
  }

  /**
   * A human joins (or rejoins: a lingering avatar is reclaimed with its carry). Returns the
   * session, or null if the lobby is full of humans.
   */
  join(
    profile: JoinProfile,
    peer: Peer,
    now: number,
    currentBlocks?: readonly string[],
  ): Session | null {
    const existing = this.byAccount.get(profile.accountId)
    if (existing) {
      existing.peer?.close(TOWN_CLOSE_REPLACED, 'Joined from somewhere else.')
      existing.peer = peer
      existing.tcpRtt = profile.tcpRtt
      const p = this.world.players[existing.playerId]
      if (p) {
        reconnectPlayer(p)
      }
      if (currentBlocks) {
        this.adoptCalloutBlocks(existing, currentBlocks)
      }
      this.welcome(existing)
      return existing
    }
    while (this.occupied() >= MAX_PLAYERS && evictTownBot(this.world)) {
      this.reapGone()
    }
    const id = addPlayer(this.world, {
      accountId: profile.accountId,
      name: profile.name,
      level: profile.level,
      prestige: profile.prestige,
      bot: false,
      saddlebag: profile.saddlebag ?? 0,
    })
    const p = this.world.players[id]
    if (id < 0 || !p) {
      return null
    }
    const s = createSession({ id, player: p, profile, peer, now })
    this.sessions.set(id, s)
    this.byAccount.set(profile.accountId, s)
    if (currentBlocks) {
      this.adoptCalloutBlocks(s, currentBlocks)
    } else {
      for (const other of this.sessions.values()) {
        if (other !== s && (s.blocked.has(other.accountId) || other.blocked.has(s.accountId))) {
          this.world.noDuel.add(pairKey(s.playerId, other.playerId))
        }
      }
    }
    this.welcome(s)
    this.broadcast({ type: 'roster_add', entry: s.roster }, id)
    return s
  }

  /** The socket dropped: the avatar lingers (the sim drops its carry after 10 s). */
  disconnect(playerId: number, peer: Peer): void {
    const s = this.sessions.get(playerId)
    if (!s || s.peer !== peer) {
      return
    }
    s.peer = null
    if (this.connectedHumans() === 0) {
      for (const bot of activePlayers(this.world)) {
        if (bot.bot) {
          this.world.burned += bot.carried
          this.bots.forget(bot.id)
          removePlayer(this.world, bot.id)
        }
      }
    }
    const p = this.world.players[playerId]
    if (p) {
      disconnectPlayer(this.world, p)
    }
  }

  private kick(s: Session, reason: string): void {
    s.peer?.send(
      JSON.stringify({ type: 'error', message: reason, fatal: true } satisfies ServerControl),
    )
    const peer = s.peer
    if (peer) {
      this.disconnect(s.playerId, peer)
      peer.close(1008, reason)
    }
  }

  /** Flood control: at most 40 input messages per second; persistent flooding is kicked. */
  private admit(s: Session, now: number, counted = false): boolean {
    if (now - s.windowStart >= 1000) {
      s.windowStart = now
      s.windowCount = 0
    }
    s.windowCount++
    s.msgsIn++
    if (!counted) {
      this.metrics.msgsIn++
    }
    if (s.windowCount <= MAX_INPUT_MSGS_PER_SEC) {
      return true
    }
    this.metrics.droppedIn++
    s.strikes++
    if (s.strikes > MAX_FLOOD_STRIKES) {
      s.flags |= FLAG_FLOOD
      this.kick(s, 'Too many messages.')
    }
    return false
  }

  onText(playerId: number, text: string, now: number, counted = false): void {
    const s = this.sessions.get(playerId)
    if (!(s && this.admit(s, now, counted)) || text.length > 512) {
      return
    }
    let msg: unknown
    try {
      msg = JSON.parse(text)
    } catch {
      s.malformed++
      return
    }
    if (typeof msg !== 'object' || msg === null || !('type' in msg)) {
      return
    }
    if (msg.type === 'showdown_shot' && 'showdownId' in msg && 'localMs' in msg) {
      const localMs =
        typeof msg.localMs === 'number' && Number.isFinite(msg.localMs) ? msg.localMs : null
      this.judge.shot(Number(msg.showdownId), playerId, localMs, now)
    } else if (msg.type === 'bye') {
      const peer = s.peer
      if (peer) {
        this.disconnect(playerId, peer)
        peer.close(1000, 'Bye.')
      }
    }
  }

  private reapGone(): Departure[] {
    return reapGonePlayers({
      world: this.world,
      sessions: this.sessions,
      byAccount: this.byAccount,
      bots: this.bots,
    })
  }

  private flagCheats(): void {
    for (const s of this.sessions.values()) {
      const st = this.world.players[s.playerId]?.stats
      if (st && looksLikeAimbot(st)) {
        s.flags |= FLAG_AIMBOT
      }
    }
  }

  /** One 20 Hz tick. */
  tick(now: number, options: { frames?: (InputFrame | null)[] } = {}): TickOutput {
    balanceTownBots({
      world: this.world,
      maxBots: this.maxBots,
      botTarget: this.botTarget,
      ambientPopulation: this.ambientPopulation,
      practice: this.practice,
      lobbyId: this.lobbyId,
      humans: this.connectedHumans(),
      sessions: this.sessions,
    })
    const frames = options.frames ?? []
    this.bots.frames(this.world, frames)
    step(this.world, frames)
    stakeRespawns(this.world, this.practice)
    this.judge.update(this, now)
    this.metrics.ticks++
    if (this.world.tick % TICK_HZ === 0) {
      this.flagCheats()
    }
    return { deposits: collectDeposits(this.world, this.sessions), departures: this.reapGone() }
  }

  sessionOf(playerId: number): Session | undefined {
    return this.sessions.get(playerId)
  }

  /** A deposit was committed (or will retry): update the wallet and tell the player. */
  confirmDeposit(d: SettledDeposit, ok: boolean): void {
    const s = this.byAccount.get(d.accountId)
    if (!s || s.sessionId !== d.sessionId) {
      return
    }
    if (ok) {
      s.banked += d.amount + d.commission
    }
    s.peer?.send(
      JSON.stringify({
        type: 'deposit',
        seq: d.seq,
        amount: d.amount,
        commission: d.commission,
        banked: s.banked,
        ok,
      } satisfies ServerControl),
    )
  }

  notice(text: string): void {
    this.broadcast({ type: 'notice', text })
  }
}
