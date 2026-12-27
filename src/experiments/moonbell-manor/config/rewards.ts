/**
 * Daily rewards: double the shards of a shift, or continue a lost one. The app
 * gives the same number to every player. The web version is the Pro version, so
 * no ad pays for them.
 */
export const DAILY_REWARDS = 3
export type RewardKind = 'doubles' | 'continues'

export interface DailyRewards {
  readonly dateKey: string
  readonly doubles: number
  readonly continues: number
}

export const NO_REWARDS_USED: DailyRewards = { dateKey: '', doubles: 0, continues: 0 }

/** How many are left on this local day. A clock that moves back does not give a day again. */
export function rewardsLeft(used: DailyRewards, kind: RewardKind, dateKey: string): number {
  return dateKey > used.dateKey ? DAILY_REWARDS : Math.max(0, DAILY_REWARDS - used[kind])
}

export function spendReward(
  used: DailyRewards,
  kind: RewardKind,
  dateKey: string,
): DailyRewards | null {
  if (rewardsLeft(used, kind, dateKey) === 0) {
    return null
  }
  const today = dateKey > used.dateKey ? { ...NO_REWARDS_USED, dateKey } : used
  return { ...today, [kind]: today[kind] + 1 }
}
