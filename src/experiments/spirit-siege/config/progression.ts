import { getTodayDateKey, hashString, mulberry32 } from '../../shared/utils/random.ts'
import type { DailyGoal, DailyGoalKind, DailyTwistId, HomeUpgradeId, PerkId } from '../types.ts'
import { TOTAL_STORY_LEVELS } from './rules.ts'

export interface BonusPerkSpec {
  id: PerkId
  name: string
  desc: string
  badge: string
  color: string
}
export interface HomeUpgradeSpec {
  id: HomeUpgradeId
  name: string
  desc: string
  maxLevel: number
  baseCost: number
  costStep: number
  color: string
}
export interface DailyTwistSpec {
  id: DailyTwistId
  name: string
  desc: string
  badgeColor: string
}

export const BONUS_PERKS: BonusPerkSpec[] = `
longer_range|Longer Range|+20% Range|#38bdf8|All towers gain +20% reach across the yard.
wave_coins|Wave Bonus Coins|+40 Coins/Wave|#fbbf24|Get +40 extra Ghost Coins after every wave.
stronger_ice|Stronger Ice|Combo Boost|#67e8f9|Ice slows last 50% longer and Ice Break hits +25% harder.
hot_sparks|Hot Sparks|2x Fire Burn|#fb923c|Fire burn deals double damage and lights up nearby ghosts.
fast_recharge|Fast Recharge|-30% Cooldown|#c084fc|Shock Bell and Speed Boost recharge 30% faster.
house_repair|Sanctuary Ward|+4 HP & +15% DMG|#4ade80|Restore +4 Sanctuary Health right now and gain +15% tower damage.
`
  .trim()
  .split('\n')
  .map((row) => {
    const [id = '', name = '', badge = '', color = '', desc = ''] = row.split('|')
    return { id: id as PerkId, name, desc, badge, color }
  })

export const HOME_UPGRADES: HomeUpgradeSpec[] = `
porch_lamps|Porch Lamps|15|#fbbf24|+20 starting Ghost Coins & lights warm globe lamps around your sanctuary.
sturdy_roof|Sanctuary Wards|15|#4ade80|+2 max Sanctuary Health & crowns your roof with protective arcane spires.
bright_windows|Hearth Windows|20|#fb923c|+10% tower damage & brightens your sanctuary stained-glass windows.
lucky_bells|Yard Gaslamps|20|#c084fc|-10% special power recharge time & empowers your yard gaslamps.
`
  .trim()
  .split('\n')
  .map((row) => {
    const [id = '', name = '', costStr = '0', color = '', desc = ''] = row.split('|')
    const baseCost = Number(costStr)
    return { id: id as HomeUpgradeId, name, desc, maxLevel: 3, baseCost, costStep: baseCost, color }
  })

export const DAILY_TWISTS = Object.fromEntries(
  [
    'none|Clear Moonlight|#60a5fa|Classic spirit siege against the midnight horde.',
    'fast_ghosts|Fast Ghosts|#38bdf8|Ghosts move 20% faster, but drop +20% Ghost Coins!',
    'foggy_night|Foggy Night|#c084fc|More Sneaky Ghosts appear — use Chilling Belfries, Seance Shrines, or Shock Bell!',
    'double_boss|Double Boss|#f87171|Two Ghost Bosses march in the final wave for big Star Gem rewards!',
  ].map((row) => {
    const [id, name, badgeColor, desc] = row.split('|')
    return [id, { id, name, desc, badgeColor }]
  }),
) as Record<DailyTwistId, DailyTwistSpec>

const GOAL_TEMPLATES: readonly [string, DailyGoalKind, string, number, number][] = [
  ['1', 'stop_ghosts', 'Stop 20 ghosts', 20, 15],
  ['2', 'trigger_combos', 'Trigger 4 tower combos', 4, 20],
  ['3', 'use_powers', 'Use Special Powers 2 times', 2, 15],
  ['4', 'upgrade_l3', 'Upgrade 1 tower to Level 3', 1, 20],
  ['5', 'early_wave', 'Start a wave early 2 times', 2, 15],
]

/** Deterministic date-based Daily Challenge info (changes every calendar day). */
export function getDailyChallengeInfo(now = new Date()): {
  dateKey: string
  dateLabel: string
  daySeed: number
  mapLevel: number
  twist: DailyTwistId
  goals: DailyGoal[]
} {
  const dateKey = getTodayDateKey(now)
  const daySeed = hashString(dateKey)
  const rng = mulberry32(daySeed)
  const dateLabel = `${now.toLocaleString('en-US', { month: 'short' })} ${now.getDate()}`
  const mapLevel = Math.floor(rng() * TOTAL_STORY_LEVELS) + 1
  const twists: DailyTwistId[] = ['fast_ghosts', 'foggy_night', 'double_boss']
  const twist = twists[Math.floor(rng() * twists.length)] ?? 'fast_ghosts'
  const pool = GOAL_TEMPLATES.map(([suffix, kind, label, target, rewardGems]) => ({
    id: `g-${dateKey}-${suffix}`,
    kind,
    label,
    target,
    rewardGems,
    progress: 0,
    claimed: false,
  }))
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const [tmp, swap] = [pool[i], pool[j]]
    if (tmp && swap) {
      pool[i] = swap
      pool[j] = tmp
    }
  }
  return { dateKey, dateLabel, daySeed, mapLevel, twist, goals: pool.slice(0, 3) }
}
