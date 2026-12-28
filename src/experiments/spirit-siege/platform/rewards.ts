import { getTodayDateKey } from '../../shared/utils/random.ts'
import type { GameState, HudSnapshot, StageWinReward } from '../types.ts'
import type { SpiritSiegeMetaSave } from './save.ts'

/** Every player gets this many doubled wins and this many continues each day. */
export const DAILY_REWARD_LIMIT = 3

export type DailyReward = 'double' | 'continue'

const USED_KEY = { double: 'doublesUsed', continue: 'continuesUsed' } as const

/**
 * Starts the counts again when a later local day begins. The day is always stored, so a clock
 * that moves back gives nothing and cannot lock the next midnight.
 */
export function refreshRewards(
  meta: SpiritSiegeMetaSave,
  today = getTodayDateKey(),
): SpiritSiegeMetaSave {
  const isLaterDay = today > meta.rewardDay
  return {
    ...meta,
    rewardDay: today,
    doublesUsed: isLaterDay ? 0 : meta.doublesUsed,
    continuesUsed: isLaterDay ? 0 : meta.continuesUsed,
    offersUsed: isLaterDay ? 0 : meta.offersUsed,
    // An old card must not stay beside the offer of the new day.
    offer: isLaterDay ? null : meta.offer,
  }
}

export function rewardsLeft(
  meta: SpiritSiegeMetaSave,
  reward: DailyReward,
  today = getTodayDateKey(),
): number {
  return Math.max(0, DAILY_REWARD_LIMIT - refreshRewards(meta, today)[USED_KEY[reward]])
}

/** Uses one reward of today, or returns null when none is left. Call it only to give the reward. */
export function takeReward(
  meta: SpiritSiegeMetaSave,
  reward: DailyReward,
  today = getTodayDateKey(),
): SpiritSiegeMetaSave | null {
  const fresh = refreshRewards(meta, today)
  const key = USED_KEY[reward]
  return fresh[key] < DAILY_REWARD_LIMIT ? { ...fresh, [key]: fresh[key] + 1 } : null
}

/**
 * What the result screen offers. The names and rules match the store game, where a player without
 * Pro also needs an ad that is ready. This version has no ads, so only Pro gets an offer.
 */
export function resolveRewardOffers(p: {
  readonly isPro: boolean
  readonly meta: SpiritSiegeMetaSave
  readonly status: GameState['status']
  readonly win: StageWinReward | null
  readonly isDailyMode: boolean
  readonly hud: Pick<HudSnapshot, 'isEndless' | 'continued'>
}) {
  const doublesLeft = rewardsLeft(p.meta, 'double')
  const continuesLeft = rewardsLeft(p.meta, 'continue')
  const won = p.status === 'LEVEL_COMPLETE' || p.status === 'VICTORY'
  const paysGems = p.win !== null && p.win.gemsEarned > 0 && !p.win.doubled
  const lost = p.status === 'GAME_OVER' && !(p.isDailyMode || p.hud.isEndless || p.hud.continued)
  return {
    doublesLeft,
    continuesLeft,
    canDouble: p.isPro && won && paysGems && doublesLeft > 0,
    canContinue: p.isPro && lost && continuesLeft > 0,
  }
}
