import { expect, test as it } from 'bun:test'
import {
  DAILY_REWARDS,
  NO_REWARDS_USED,
  rewardsLeft,
  spendReward,
} from '../src/experiments/moonbell-manor/config/rewards.ts'

it('each daily reward has its own count, and a new day fills both again', () => {
  let used = NO_REWARDS_USED
  for (let i = 0; i < DAILY_REWARDS; i++) {
    expect(rewardsLeft(used, 'continues', '2026-12-27')).toBe(DAILY_REWARDS - i)
    used = spendReward(used, 'continues', '2026-12-27') ?? used
  }
  expect(spendReward(used, 'continues', '2026-12-27')).toBeNull()
  expect(rewardsLeft(used, 'doubles', '2026-12-27')).toBe(DAILY_REWARDS)
  // A clock that moves back does not give the day again.
  expect(rewardsLeft(used, 'continues', '2026-12-26')).toBe(0)
  expect(spendReward(used, 'doubles', '2026-12-28')).toEqual({
    dateKey: '2026-12-28',
    doubles: 1,
    continues: 0,
  })
})
