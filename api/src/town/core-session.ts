/**
 * LobbyCore types and stateless world/session helpers: roster assembly, control broadcasts,
 * bot population balancing, departed player reaping, and deposit settlement collection.
 */
import {
  CONTRACT_VERSION,
  type RosterEntry,
  type ServerControl,
} from '../../../src/experiments/out-west/contract/town.ts'
import {
  MAX_PLAYERS,
  SOFT_CAP,
  TICK_HZ,
} from '../../../src/experiments/out-west/ffa/sim/constants.ts'
import { activePlayers, type World } from '../../../src/experiments/out-west/ffa/sim/state.ts'
import type { Deposit, Player } from '../../../src/experiments/out-west/ffa/sim/types.ts'
import { addPlayer, removePlayer } from '../../../src/experiments/out-west/ffa/sim/world.ts'
import { type BotDirector, freshBotName } from './bots.ts'
import { botLevel, type PracticeOptions } from './practice.ts'

/** Anything that can carry bytes or text to one client. */
export interface Peer {
  send: (data: Uint8Array | string) => void
  close: (code: number, reason: string) => void
}

export interface JoinProfile {
  accountId: string
  name: string
  level: number
  prestige: number
  loadout: readonly string[]
  /** Wallet balance as of joining. */
  banked: number
  tcpRtt: number | null
  /** False for dev accounts without a profile: nothing is written to D1 for them. */
  ledger?: boolean
  /** The equipped saddlebag's wire index (`bagStyleIndex`): the look of the bags this player drops. */
  saddlebag?: number
  /** In the Badlands (§8): deposits bank XP only, the dollars are frozen. */
  frozen?: boolean
  /** Accounts this one blocks or is blocked by: never paired in a call-out. */
  blocked?: readonly string[]
}

export interface Session {
  playerId: number
  accountId: string
  name: string
  sessionId: string
  joinedAt: number
  peer: Peer | null
  banked: number
  roster: RosterEntry
  rtt: number[]
  tcpRtt: number | null
  windowStart: number
  windowCount: number
  strikes: number
  malformed: number
  flags: number
  xpFlushed: number
  xpFlushIndex: number
  ledger: boolean
  /** Badlands: payouts frozen. */
  frozen: boolean
  blocked: Set<string>
  msgsIn: number
}

/** A session that finished (left, lingered out, or kicked): settle its stats. */
export interface Departure {
  session: Session
  player: Player
}

export interface SettledDeposit extends Deposit {
  sessionId: string
  /** The depositor is in the Badlands: book the XP, freeze the dollars. */
  frozen?: boolean
}

export interface TickOutput {
  deposits: SettledDeposit[]
  departures: Departure[]
}

export interface CoreMetrics {
  ticks: number
  bytesOut: number
  msgsOut: number
  msgsIn: number
  droppedIn: number
}

export function rosterOf(p: Player, loadout: readonly string[]): RosterEntry {
  return { id: p.id, name: p.name, level: p.level, prestige: p.prestige, bot: p.bot, loadout }
}

export function updateBlocked(
  session: Session | undefined,
  accountId: string,
  blocked: boolean,
): void {
  if (blocked) {
    session?.blocked.add(accountId)
  } else {
    session?.blocked.delete(accountId)
  }
}

export function broadcastControl(
  sessions: Iterable<Session>,
  msg: ServerControl,
  except = -1,
): void {
  const text = JSON.stringify(msg)
  for (const s of sessions) {
    if (s.peer && s.playerId !== except) {
      s.peer.send(text)
    }
  }
}

export function buildRoster(world: World, sessions: ReadonlyMap<number, Session>): RosterEntry[] {
  const out: RosterEntry[] = []
  for (const p of activePlayers(world)) {
    out.push(sessions.get(p.id)?.roster ?? rosterOf(p, []))
  }
  return out
}

export function sendWelcome(
  lobbyId: string,
  world: World,
  sessions: ReadonlyMap<number, Session>,
  s: Session,
): void {
  s.peer?.send(
    JSON.stringify({
      type: 'welcome',
      contractVersion: CONTRACT_VERSION,
      lobbyId,
      you: s.playerId,
      tick: world.tick,
      tickHz: TICK_HZ,
      roster: buildRoster(world, sessions),
      banked: s.banked,
    } satisfies ServerControl),
  )
}

export function createSession(options: {
  id: number
  player: Player
  profile: JoinProfile
  peer: Peer
  now: number
}): Session {
  const { id, player: p, profile, peer, now } = options
  return {
    playerId: id,
    accountId: profile.accountId,
    name: profile.name,
    sessionId: crypto.randomUUID(),
    joinedAt: now,
    peer,
    banked: profile.banked,
    roster: rosterOf(p, profile.loadout),
    rtt: [],
    tcpRtt: profile.tcpRtt,
    windowStart: now,
    windowCount: 0,
    strikes: 0,
    malformed: 0,
    flags: 0,
    xpFlushed: 0,
    xpFlushIndex: 0,
    ledger: profile.ledger !== false,
    frozen: profile.frozen === true,
    blocked: new Set(profile.blocked ?? []),
    msgsIn: 0,
  }
}

/** Make room for a human by sending a bot home. */
export function evictTownBot(world: World): boolean {
  for (const p of activePlayers(world)) {
    if (p.bot && p.showdown < 0) {
      world.burned += p.carried
      p.carried = 0
      p.gone = true
      return true
    }
  }
  return false
}

export function balanceTownBots(params: {
  world: World
  maxBots: number
  botTarget: number
  ambientPopulation: number
  practice: PracticeOptions | null
  lobbyId: string
  humans: number
  sessions: ReadonlyMap<number, Session>
}): void {
  const { world, maxBots, botTarget, ambientPopulation, practice, lobbyId, humans, sessions } =
    params
  // Ambient bots stay under the soft cap (room for humans); an explicit dev/load-test target may
  // fill all 32 slots (a joining human still sends one home).
  const cap = Math.max(0, Math.min(maxBots, (botTarget > 0 ? MAX_PLAYERS : SOFT_CAP) - humans))
  const wanted = humans > 0 ? Math.min(cap, Math.max(botTarget, ambientPopulation - humans, 0)) : 0
  let bots = 0
  let occupied = 0
  const names = new Set<string>()
  for (const p of activePlayers(world)) {
    occupied++
    bots += p.bot ? 1 : 0
    names.add(p.name)
  }
  if (bots > wanted) {
    evictTownBot(world)
  } else if (bots < wanted && occupied < MAX_PLAYERS) {
    const n = world.tick + bots
    const id = addPlayer(world, {
      accountId: `bot:${lobbyId}:${n}`,
      name: freshBotName(n, names),
      level: botLevel(world, n, practice),
      prestige: 0,
      bot: true,
    })
    const p = world.players[id]
    if (p) {
      broadcastControl(sessions.values(), { type: 'roster_add', entry: rosterOf(p, []) })
    }
  }
}

/** Free slots of players who have gone; returns departing humans. */
export function reapGonePlayers(params: {
  world: World
  sessions: Map<number, Session>
  byAccount: Map<string, Session>
  bots: BotDirector
}): Departure[] {
  const { world, sessions, byAccount, bots } = params
  const out: Departure[] = []
  for (const p of world.players.filter((q): q is Player => q?.gone === true)) {
    const s = sessions.get(p.id)
    if (s) {
      sessions.delete(p.id)
      byAccount.delete(s.accountId)
      s.peer?.close(1000, 'Left town.')
      out.push({ session: s, player: p })
    }
    bots.forget(p.id)
    for (const key of world.noDuel) {
      if (key % 256 === p.id || Math.floor(key / 256) === p.id) {
        world.noDuel.delete(key)
      }
    }
    removePlayer(world, p.id)
    broadcastControl(sessions.values(), { type: 'roster_remove', id: p.id })
  }
  return out
}

export function collectDeposits(
  world: World,
  sessions: ReadonlyMap<number, Session>,
): SettledDeposit[] {
  const deposits: SettledDeposit[] = []
  for (const d of world.deposits) {
    const s = sessions.get(d.playerId)
    if (d.bot || !s) {
      // Bots' banked money leaves the economy.
      world.burned += d.amount
      continue
    }
    deposits.push({ ...d, sessionId: s.sessionId, ...(s.frozen ? { frozen: true } : {}) })
  }
  world.deposits = []
  return deposits
}
