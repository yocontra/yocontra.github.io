import { getTodayDateKey, hashString, mulberry32 } from '../../shared/utils/random.ts'
import type { DailyGoal, DailyTwistId, HomeUpgradeId, PerkId } from '../types.ts'
import { TOTAL_STORY_LEVELS } from './rules.ts'

export interface BonusPerkSpec {
  id: PerkId
  name: string
  desc: string
  badge: string
  color: string
}

export const BONUS_PERKS: BonusPerkSpec[] = [
  {
    id: 'longer_range',
    name: 'Longer Range',
    desc: 'All towers gain +20% reach across the yard.',
    badge: '+20% Range',
    color: '#38bdf8',
  },
  {
    id: 'wave_coins',
    name: 'Wave Bonus Coins',
    desc: 'Get +40 extra Ghost Coins after every wave.',
    badge: '+40 Coins/Wave',
    color: '#fbbf24',
  },
  {
    id: 'stronger_ice',
    name: 'Stronger Ice',
    desc: 'Ice slows last 50% longer and Ice Break hits +25% harder.',
    badge: 'Combo Boost',
    color: '#67e8f9',
  },
  {
    id: 'hot_sparks',
    name: 'Hot Sparks',
    desc: 'Fire burn deals double damage and lights up nearby ghosts.',
    badge: '2x Fire Burn',
    color: '#fb923c',
  },
  {
    id: 'fast_recharge',
    name: 'Fast Recharge',
    desc: 'Shock Bell and Speed Boost recharge 30% faster.',
    badge: '-30% Cooldown',
    color: '#c084fc',
  },
  {
    id: 'house_repair',
    name: 'Sanctuary Ward',
    desc: 'Restore +4 Sanctuary Health right now and gain +15% tower damage.',
    badge: '+4 HP & +15% DMG',
    color: '#4ade80',
  },
]

export interface HomeUpgradeSpec {
  id: HomeUpgradeId
  name: string
  desc: string
  maxLevel: number
  baseCost: number
  costStep: number
  color: string
}

export const HOME_UPGRADES: HomeUpgradeSpec[] = [
  {
    id: 'porch_lamps',
    name: 'Porch Lamps',
    desc: '+20 starting Ghost Coins & lights warm globe lamps around your sanctuary.',
    maxLevel: 3,
    baseCost: 15,
    costStep: 15,
    color: '#fbbf24',
  },
  {
    id: 'sturdy_roof',
    name: 'Sanctuary Wards',
    desc: '+2 max Sanctuary Health & crowns your roof with protective arcane spires.',
    maxLevel: 3,
    baseCost: 15,
    costStep: 15,
    color: '#4ade80',
  },
  {
    id: 'bright_windows',
    name: 'Hearth Windows',
    desc: '+10% tower damage & brightens your sanctuary stained-glass windows.',
    maxLevel: 3,
    baseCost: 20,
    costStep: 20,
    color: '#fb923c',
  },
  {
    id: 'lucky_bells',
    name: 'Yard Gaslamps',
    desc: '-10% special power recharge time & empowers your yard gaslamps.',
    maxLevel: 3,
    baseCost: 20,
    costStep: 20,
    color: '#c084fc',
  },
]

export interface DailyTwistSpec {
  id: DailyTwistId
  name: string
  desc: string
  badgeColor: string
}

export const DAILY_TWISTS: Record<DailyTwistId, DailyTwistSpec> = {
  none: {
    id: 'none',
    name: 'Clear Moonlight',
    desc: 'Classic spirit siege against the midnight horde.',
    badgeColor: '#60a5fa',
  },
  fast_ghosts: {
    id: 'fast_ghosts',
    name: 'Fast Ghosts',
    desc: 'Ghosts move 20% faster, but drop +20% Ghost Coins!',
    badgeColor: '#38bdf8',
  },
  foggy_night: {
    id: 'foggy_night',
    name: 'Foggy Night',
    desc: 'More Sneaky Ghosts appear — use Chilling Belfries, Seance Shrines, or Shock Bell!',
    badgeColor: '#c084fc',
  },
  double_boss: {
    id: 'double_boss',
    name: 'Double Boss',
    desc: 'Two Ghost Bosses march in the final wave for big Star Gem rewards!',
    badgeColor: '#f87171',
  },
}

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

  const allGoalTemplates: Omit<DailyGoal, 'progress' | 'claimed'>[] = [
    {
      id: `g-${dateKey}-1`,
      kind: 'stop_ghosts',
      label: 'Stop 20 ghosts',
      target: 20,
      rewardGems: 15,
    },
    {
      id: `g-${dateKey}-2`,
      kind: 'trigger_combos',
      label: 'Trigger 4 tower combos',
      target: 4,
      rewardGems: 20,
    },
    {
      id: `g-${dateKey}-3`,
      kind: 'use_powers',
      label: 'Use Special Powers 2 times',
      target: 2,
      rewardGems: 15,
    },
    {
      id: `g-${dateKey}-4`,
      kind: 'upgrade_l3',
      label: 'Upgrade 1 tower to Level 3',
      target: 1,
      rewardGems: 20,
    },
    {
      id: `g-${dateKey}-5`,
      kind: 'early_wave',
      label: 'Start a wave early 2 times',
      target: 2,
      rewardGems: 15,
    },
  ]

  const pool = [...allGoalTemplates]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = pool[i]
    const swap = pool[j]
    if (tmp && swap) {
      pool[i] = swap
      pool[j] = tmp
    }
  }

  const goals: DailyGoal[] = pool.slice(0, 3).map((t) => ({
    ...t,
    progress: 0,
    claimed: false,
  }))

  return { dateKey, dateLabel, daySeed, mapLevel, twist, goals }
}
