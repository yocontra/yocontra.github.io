/**
 * Bounty Hunt settlement and helper builders for `DuelRoom`: D1 batch writes, ghost royalties,
 * Badlands/timing review dispatch, and level-up reconciliation.
 */
import type {
  DuelMode,
  Poster,
  Settlement,
} from '../../../src/experiments/out-west/contract/duel.ts'
import { pairFactor } from '../../../src/experiments/out-west/data/progression.ts'
import { recordUsage } from '../budget.ts'
import { isConstraintError } from '../economy/ledger.ts'
import { getProfile } from '../economy/profile.ts'
import type { Env } from '../env.ts'
import { accountFlags, isShadowed } from '../moderation/flags.ts'
import { reviewTiming } from '../moderation/timing.ts'
import { type Pair, type PvpLink, rttCapped, type Seat } from './judge-pvp.ts'
import type { GhostTraits } from './opponents.ts'
import type { FinishedDuel } from './room-types.ts'
import {
  BOOKED_LEVEL_REWARD,
  buildSettlement,
  FLAG_ROUGH_TRAIL,
  FLAG_RTT_CAPPED,
  type HumanSeat,
  pairHistory,
  reconcileLevelReward,
} from './settle.ts'
import { duelStats } from './stats.ts'

const ROUGH_JITTER_MS = 50

export interface RoomInit {
  roomId: string
  mode: DuelMode
  /** Seat 0 and seat 1 account ids. Seat 1 is null in a ghost duel. */
  accounts: [string, string | null]
  posters: [Poster, Poster]
  /** The ghost (ownerId set) or Town Outlaw (ownerId null) in seat 1. */
  ghost: { ownerId: string | null; level: number; prestige: number; rating: number } | null
}

export interface StoredRoom {
  init: RoomInit
  traits: GhostTraits | null
  /** RealtimeKit voice, created lazily when a seat turns it on. */
  voice?: { meetingId: string; participants: [string | null, string | null] }
}

async function loadHumanSeat(env: Env, accountId: string | null): Promise<HumanSeat | null> {
  if (!accountId) {
    return null
  }
  const [profile, stats, flags] = await Promise.all([
    getProfile(env, accountId),
    duelStats(env, accountId),
    accountFlags(env, accountId),
  ])
  return profile ? { accountId, profile, stats, frozen: isShadowed(flags) } : null
}

/** A seat's settlement as committed: its purse now and the level reward actually booked. */
async function committedSettlement(
  env: Env,
  s: Settlement | null,
  accountId: string | null,
  matchId: string,
): Promise<Settlement | null> {
  if (!(s && accountId)) {
    return s
  }
  const [profile, booked] = await Promise.all([
    getProfile(env, accountId),
    env.DB.prepare(BOOKED_LEVEL_REWARD)
      .bind(accountId, `match:${matchId}#`)
      .first<{ reward: number }>(),
  ])
  const settled = reconcileLevelReward(s, booked?.reward ?? 0)
  return { ...settled, purse: profile?.purse ?? settled.purse }
}

async function royaltiesToday(env: Env, ownerId: string): Promise<number> {
  const row = await env.DB.prepare(
    'SELECT royalties_today, royalties_day FROM ghost_profiles WHERE account_id = ?',
  )
    .bind(ownerId)
    .first<{ royalties_today: number; royalties_day: string | null }>()
  return row?.royalties_day === new Date().toISOString().slice(0, 10) ? row.royalties_today : 0
}

export async function settleRoomDuel(
  env: Env,
  ctx: DurableObjectState,
  options: {
    stored: StoredRoom
    duel: FinishedDuel
    links: readonly [PvpLink, PvpLink]
  },
): Promise<Pair<Settlement | null>> {
  const { stored, duel, links } = options
  const { init } = stored
  const matchId = `${init.roomId}:${duel.rematch}`
  const now = Date.now()
  ctx.waitUntil(
    recordUsage(env, 'duel_seconds', (duel.endedAt - duel.startedAt) / 1000).catch(() => undefined),
  )
  const [a, b] = await Promise.all([
    loadHumanSeat(env, init.accounts[0]),
    loadHumanSeat(env, init.accounts[1]),
  ])
  if (!a || (init.mode === 'pvp' && !b)) {
    return [null, null]
  }
  const pair =
    init.mode === 'pvp' && b
      ? await pairHistory(env, a.accountId, b.accountId, now)
      : { recent: [], matchNumber: 1 }
  const royalties = init.ghost?.ownerId ? await royaltiesToday(env, init.ghost.ownerId) : 0
  const humanSeats: Seat[] = init.mode === 'pvp' ? [0, 1] : [0]
  let flags = 0
  for (const s of humanSeats) {
    if (rttCapped(links[s])) {
      flags |= FLAG_RTT_CAPPED
    }
    if (links[s].jitter > ROUGH_JITTER_MS) {
      flags |= FLAG_ROUGH_TRAIL
    }
  }
  const { statements, settlements } = buildSettlement(env, {
    matchId,
    rematch: duel.rematch,
    mode: init.mode,
    outcome: duel.outcome,
    winner: duel.winner,
    culprit: duel.culprit,
    reactions: duel.reactions,
    deadHeats: duel.deadHeats,
    humans: [a, init.mode === 'pvp' ? b : null],
    ghost: init.ghost ? { ...init.ghost, royaltiesToday: royalties } : null,
    wait: duel.wait,
    rtts: [links[0].median, init.mode === 'pvp' ? links[1].median : null],
    flags,
    pairMatchNumber: pair.matchNumber,
    pairFactor: init.mode === 'pvp' ? pairFactor(pair.matchNumber) : 1,
    pairRecent: pair.recent,
    startedAt: duel.startedAt,
    now,
  })
  try {
    await env.DB.batch(statements)
  } catch (err) {
    // A retried settlement collides on the match row: it already committed.
    const done = await env.DB.prepare('SELECT 1 AS done FROM matches WHERE id = ?')
      .bind(matchId)
      .first<{ done: number }>()
    if (!done) {
      console.error('settlement failed', isConstraintError(err), err)
      throw err
    }
  }
  // The §8 timing statistics, on the reactions this duel just added: a tripped tell sends the
  // account to the Badlands. Out of band, so it never delays the result.
  for (const h of [a, b]) {
    if (h && duel.outcome !== 'dodge') {
      ctx.waitUntil(reviewTiming(env, h.accountId).then(() => undefined))
    }
  }
  // Level-up rewards are applied inside the ledger, so read the purses and rewards back.
  return [
    await committedSettlement(env, settlements[0], a.accountId, matchId),
    await committedSettlement(env, settlements[1], b?.accountId ?? null, matchId),
  ]
}
