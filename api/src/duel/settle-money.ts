/**
 * Pure per-seat money, XP, and stats calculation for one Bounty Hunt duel.
 */
import { assertNever } from '../../../src/experiments/out-west/contract/assertNever.ts'
import type { MatchOutcome, Settlement } from '../../../src/experiments/out-west/contract/duel.ts'
import {
  baseBounty,
  bountyForLevel,
  DAILY_FIRST_WIN_XP,
  type DuelResult as DuelXpResult,
  dailyWinBonus,
  duelPayout,
  duelPenalty,
  duelXp,
  GHOST_CASH_WINS_PER_DAY,
  streakBonus,
} from '../../../src/experiments/out-west/data/progression.ts'
import type { LedgerEntry } from '../economy/ledger.ts'
import type { Profile } from '../economy/profile.ts'
import { DODGE_WINDOW_MS } from '../net/constants.ts'
import { drawRating } from './ghost.ts'
import type { Pair, Seat } from './judge-pvp.ts'
import type { WaitStats } from './standoff.ts'
import { type DuelStats, utcDay } from './stats.ts'

export interface HumanSeat {
  accountId: string
  profile: Profile
  stats: DuelStats
  /** In the Badlands (§8): winnings are frozen (booked as $0); losses and XP still apply. */
  frozen?: boolean
}

export interface GhostSeat {
  /** The ghost's owner, or null for a Town Outlaw. */
  ownerId: string | null
  level: number
  prestige: number
  royaltiesToday: number
}

export interface SettleInput {
  /** `<room id>:<rematch>`; also the ledger idempotency key suffix. */
  matchId: string
  rematch: number
  mode: 'pvp' | 'ghost'
  outcome: MatchOutcome
  winner: Seat | null
  culprit: Seat | null
  reactions: Pair<number | null>
  deadHeats: number
  /** Seat 1 is null in a ghost duel. */
  humans: readonly [HumanSeat, HumanSeat | null]
  ghost: GhostSeat | null
  wait: WaitStats | null
  rtts: Pair<number | null>
  flags: number
  /** Match number for this pair in the last 24 h (1 for the first). */
  pairMatchNumber: number
  pairFactor: number
  /** The pair's recent match times, for the pair_stats row. */
  pairRecent: readonly number[]
  startedAt: number
  now: number
}

type Line = Settlement['lines'][number]

export interface SeatMoney {
  entries: LedgerEntry[]
  lines: Line[]
  delta: number
  xp: number
  stats: DuelStats
  /** Penalty taken (for a ghost owner's royalty). */
  penalty: number
}

/** One human seat's view of a settlement. */
interface SeatTurn {
  input: SettleInput
  seat: Seat
  h: HumanSeat
}

/** What each seat's duel counts as for XP. */
function seatResult(input: SettleInput, seat: Seat): DuelXpResult {
  switch (input.outcome) {
    case 'win':
      return input.winner === seat ? 'win' : 'loss'
    case 'coward':
    case 'forfeit':
    case 'dodge':
      if (input.culprit === seat) {
        return input.outcome
      }
      // The honest player of a dodge is simply requeued; of a coward or forfeit, wins.
      return input.outcome === 'dodge' ? 'dodge' : 'win'
    case 'draw':
      return 'dead_heat'
    case 'froze':
      return 'froze'
    default:
      assertNever(input.outcome)
  }
}

function liveBountyOf(h: HumanSeat): number {
  return bountyForLevel(h.profile.level, h.stats.streak, h.profile.prestige)
}

/** The loser's bounty a winner is paid from. */
function opponentBounty(input: SettleInput, seat: Seat): number {
  const other = input.humans[seat === 0 ? 1 : 0]
  if (other) {
    return liveBountyOf(other)
  }
  const ghost = input.ghost
  return ghost ? baseBounty(ghost.level, ghost.prestige) : baseBounty(1)
}

function winnerMoney(input: SettleInput, seat: Seat, h: HumanSeat, money: SeatMoney): void {
  const ghostDuel = input.mode === 'ghost'
  const ref = input.matchId
  const today = utcDay(input.now)
  const ghostCapped = ghostDuel && h.stats.ghostWinsToday >= GHOST_CASH_WINS_PER_DAY
  const reaction = input.outcome === 'win' ? input.reactions[seat] : null
  const payout = ghostCapped
    ? 0
    : duelPayout({
        loserBounty: opponentBounty(input, seat),
        reactionMs: reaction,
        pairFactor: input.pairFactor,
        ghost: ghostDuel,
      })
  const xp = duelXp({
    result: 'win',
    reactionMs: reaction,
    ghost: ghostDuel,
    pairFactor: input.pairFactor,
  })
  money.entries.push({
    accountId: h.accountId,
    kind: ghostDuel ? 'ghost_win' : 'duel_win',
    amount: payout,
    xp,
    ref,
  })
  money.lines.push({ label: ghostDuel ? 'Ghost bounty' : 'Bounty', amount: payout, xp })

  const streak = h.stats.streak + 1
  const base = baseBounty(h.profile.level, h.profile.prestige)
  const bonus = ghostCapped ? 0 : Math.round(streakBonus(streak, base) * input.pairFactor)
  if (bonus > 0) {
    money.entries.push({
      accountId: h.accountId,
      kind: 'duel_win',
      amount: bonus,
      ref: `${ref}:streak`,
    })
    money.lines.push({ label: `${streak}-win streak`, amount: bonus, xp: 0 })
  }
  if (h.stats.lastWinDay !== today && input.pairFactor > 0) {
    const daily = ghostCapped ? 0 : Math.round(dailyWinBonus(base) * input.pairFactor)
    money.entries.push({
      accountId: h.accountId,
      kind: 'duel_win',
      amount: daily,
      xp: DAILY_FIRST_WIN_XP,
      ref: `${ref}:daily`,
    })
    money.lines.push({ label: 'First win of the day', amount: daily, xp: DAILY_FIRST_WIN_XP })
  }
  money.stats = {
    ...money.stats,
    streak,
    bestStreak: Math.max(h.stats.bestStreak, streak),
    wins: h.stats.wins + 1,
    lastWinDay: today,
    ghostWinsToday: h.stats.ghostWinsToday + (ghostDuel ? 1 : 0),
  }
}

function loserMoney({ input, seat, h }: SeatTurn, result: DuelXpResult, money: SeatMoney): void {
  const ghostDuel = input.mode === 'ghost'
  const penalty = duelPenalty(h.profile.purse, liveBountyOf(h), {
    pairFactor: input.pairFactor,
    ghost: ghostDuel,
    dodge: result === 'dodge',
  })
  const fired = input.reactions[seat] !== null
  const xp =
    result === 'loss' && fired
      ? duelXp({
          result,
          reactionMs: input.reactions[seat] ?? null,
          ghost: ghostDuel,
          pairFactor: input.pairFactor,
        })
      : 0
  money.penalty = penalty
  money.entries.push({
    accountId: h.accountId,
    kind: 'duel_loss',
    amount: -penalty,
    xp,
    ref: input.matchId,
  })
  const label = { loss: 'Loss', coward: 'Drew early', forfeit: 'Forfeit', dodge: 'Dodged' }[
    result as 'loss' | 'coward' | 'forfeit' | 'dodge'
  ]
  money.lines.push({ label: label ?? 'Loss', amount: -penalty, xp })
  money.stats = {
    ...money.stats,
    streak: 0,
    losses: h.stats.losses + (result === 'dodge' ? 0 : 1),
    cowardice: h.stats.cowardice + (result === 'coward' ? 1 : 0),
    dodges:
      result === 'dodge'
        ? [...h.stats.dodges.filter((t) => t > input.now - DODGE_WINDOW_MS), input.now]
        : h.stats.dodges,
  }
}

export function seatMoney(input: SettleInput, seat: Seat, h: HumanSeat): SeatMoney {
  const result = seatResult(input, seat)
  const money: SeatMoney = {
    entries: [],
    lines: [],
    delta: 0,
    xp: 0,
    stats: { ...h.stats },
    penalty: 0,
  }
  if (result === 'win') {
    winnerMoney(input, seat, h, money)
  } else if (result === 'dead_heat' || result === 'froze') {
    // Draws pay XP only.
    const xp = duelXp({
      result,
      reactionMs: null,
      ghost: input.mode === 'ghost',
      pairFactor: input.pairFactor,
    })
    money.entries.push({
      accountId: h.accountId,
      kind: result === 'froze' ? 'duel_froze' : 'duel_draw',
      amount: 0,
      xp,
      ref: input.matchId,
    })
    money.lines.push({ label: result === 'froze' ? 'No one drew' : 'Tie', amount: 0, xp })
    money.stats = { ...money.stats, draws: h.stats.draws + 1 }
  } else if (result === 'dodge' && input.culprit !== seat) {
    // The dodged player: nothing moves. They are requeued at the front.
  } else {
    loserMoney({ input, seat, h }, result, money)
  }
  const reaction = input.reactions[seat]
  if (reaction !== null && input.outcome !== 'coward') {
    const recent = [...money.stats.recent, reaction].slice(-30)
    money.stats = { ...money.stats, recent, drawRating: drawRating(recent) }
  }
  if (h.frozen) {
    money.entries = money.entries.map((e) => (e.amount > 0 ? { ...e, amount: 0 } : e))
    money.lines = money.lines.map((l) => (l.amount > 0 ? { ...l, amount: 0 } : l))
  }
  money.delta = money.entries.reduce((sum, e) => sum + e.amount, 0)
  money.xp = money.entries.reduce((sum, e) => sum + (e.xp ?? 0), 0)
  return money
}
