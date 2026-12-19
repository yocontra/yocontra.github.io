import { getTodayDateKey, hashString, mulberry32 } from '../../shared/utils/random.ts'
import type {
  DailyGoal,
  DailyGoalKind,
  DailyTwistId,
  GhostType,
  HomeUpgradeId,
  HomeUpgradesState,
  PerkId,
} from '../types.ts'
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
house_repair|House Repair|+4 HP & +15% DMG|#4ade80|Restore +4 House Health right now and gain +15% tower damage.
`
  .trim()
  .split('\n')
  .map((row) => {
    const [id = '', name = '', badge = '', color = '', desc = ''] = row.split('|')
    return { id: id as PerkId, name, desc, badge, color }
  })

export const HOME_UPGRADES: HomeUpgradeSpec[] = `
porch_lamps|Porch Lamps|15|#fbbf24|+20 starting Ghost Coins & lights warm globe lamps around your house.
sturdy_roof|Sturdy Roof|15|#4ade80|+2 max House Health & crowns your roof with protective arcane spires.
bright_windows|Hearth Windows|20|#fb923c|+10% tower damage & brightens your house stained-glass windows.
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
    'foggy_night|Foggy Night|#c084fc|More Sneaky Ghosts appear — use Frost Bells, Beacon Towers, or Shock Bell!',
    'double_boss|Double Boss|#f87171|Two Ghost Bosses march in the final wave for big Star Gem rewards!',
  ].map((row) => {
    const [id, name, badgeColor, desc] = row.split('|')
    return [id, { id, name, desc, badgeColor }]
  }),
) as Record<DailyTwistId, DailyTwistSpec>

export type AchievementId =
  | 'ghosts_25'
  | 'ghosts_100'
  | 'ghosts_500'
  | 'ghosts_2000'
  | 'ghosts_5000'
  | 'combos_4'
  | 'combos_25'
  | 'combos_100'
  | 'all_combos'
  | 'powers_3'
  | 'powers_25'
  | 'early_5'
  | 'early_30'
  | 'upgrade_l3_1'
  | 'upgrade_l3_15'
  | 'house_1'
  | 'house_6'
  | 'house_12'
  | 'compendium_8'
  | 'compendium_14'
  | 'win_1'
  | 'estates_6'
  | 'estates_12'
  | 'estates_24'
  | 'stars_3_x3'
  | 'stars_3_x12'
  | 'hard_win_1'
  | 'nightmare_win_1'
  | 'endless_30'
  | 'endless_100'

export interface AchievementSpec {
  readonly id: AchievementId
  readonly title: string
  readonly desc: string
  readonly target: number
  readonly rewardGems: number
}

export interface AchievementMetaState {
  readonly totalGhostsStopped: number
  readonly totalCombos: number
  readonly totalPowersUsed: number
  readonly totalUpgradesL3: number
  readonly totalEarlyWaves: number
  readonly hardWins: number
  readonly nightmareWins: number
  readonly homeUpgrades: HomeUpgradesState
  readonly seenGhosts: readonly GhostType[]
  readonly seenCombos: readonly string[]
  readonly houseStars: Readonly<Record<number, number>>
  readonly bestEndlessRound: number
  readonly centuryUnlocked: boolean
  readonly claimedAchievements: readonly string[]
}

export const ACHIEVEMENTS: readonly AchievementSpec[] = `
ghosts_25|First Banishing|Stop 25 ghosts|25|10
ghosts_100|Lantern Sweeper|Stop 100 ghosts|100|15
ghosts_500|Spectral Banisher|Stop 500 ghosts|500|25
ghosts_2000|Phantom Reaper|Stop 2,000 ghosts|2000|40
ghosts_5000|Bane of the Veil|Stop 5,000 ghosts|5000|60
combos_4|Combo Adept|Trigger 4 tower combos|4|15
combos_25|Elemental Savant|Trigger 25 tower combos|25|25
combos_100|Arcane Storm|Trigger 100 tower combos|100|40
all_combos|Tri-Elemental|Discover all 3 tower combos|3|25
powers_3|Bell Ringer|Use Special Powers 3 times|3|10
powers_25|Ringing the Toll|Use Special Powers 25 times|25|25
early_5|No Fear of the Dark|Start a wave early 5 times|5|15
early_30|Relentless Warden|Start a wave early 30 times|30|30
upgrade_l3_1|Master Builder|Upgrade 1 tower to Level 3|1|15
upgrade_l3_15|Fortress Engineer|Upgrade 15 towers to Level 3|15|30
house_1|Home Renovation|Buy 1 House Upgrade|1|10
house_6|Master Architect|Reach 6 House Upgrade levels|6|25
house_12|Grand Manor|Max all 4 House Upgrades|12|60
compendium_8|Ghost Scholar|Log 8 spirits in the Compendium|8|20
compendium_14|Complete Compendium|Log all 14 spirits|14|50
win_1|First Siege|Clear your first estate|1|15
estates_6|Estate Warden|Clear 6 different estates|6|25
estates_12|Estate Protector|Clear 12 different estates|12|40
estates_24|Lord of the Manor|Clear all 24 estates|24|80
stars_3_x3|Three-Star Warden|Earn 3 stars on 3 estates|3|25
stars_3_x12|Flawless Guardian|Earn 3 stars on 12 estates|12|50
hard_win_1|Hardened Defender|Clear an estate on Hard or Nightmare|1|30
nightmare_win_1|Nightmare Slayer|Clear an estate on Nightmare|1|50
endless_30|Endless Survivor|Reach Round 30 in Endless mode|30|40
endless_100|Centurion Warden|Reach Round 100 in Endless mode|100|100
`
  .trim()
  .split('\n')
  .map((row) => {
    const [id = '', title = '', desc = '', targetStr = '1', rewardStr = '10'] = row.split('|')
    return {
      id: id as AchievementId,
      title,
      desc,
      target: Number(targetStr),
      rewardGems: Number(rewardStr),
    }
  })

export function getAchievementProgress(meta: AchievementMetaState, spec: AchievementSpec): number {
  let raw = 0
  switch (spec.id) {
    case 'ghosts_25':
    case 'ghosts_100':
    case 'ghosts_500':
    case 'ghosts_2000':
    case 'ghosts_5000':
      raw = meta.totalGhostsStopped
      break
    case 'combos_4':
    case 'combos_25':
    case 'combos_100':
      raw = meta.totalCombos
      break
    case 'all_combos':
      raw = meta.seenCombos.length
      break
    case 'powers_3':
    case 'powers_25':
      raw = meta.totalPowersUsed
      break
    case 'early_5':
    case 'early_30':
      raw = meta.totalEarlyWaves
      break
    case 'upgrade_l3_1':
    case 'upgrade_l3_15':
      raw = meta.totalUpgradesL3
      break
    case 'house_1':
    case 'house_6':
    case 'house_12':
      raw =
        meta.homeUpgrades.porch_lamps +
        meta.homeUpgrades.sturdy_roof +
        meta.homeUpgrades.bright_windows +
        meta.homeUpgrades.lucky_bells
      break
    case 'compendium_8':
    case 'compendium_14':
      raw = meta.seenGhosts.length
      break
    case 'win_1':
    case 'estates_6':
    case 'estates_12':
    case 'estates_24':
      raw = Object.values(meta.houseStars).filter((s) => s >= 1).length
      break
    case 'stars_3_x3':
    case 'stars_3_x12':
      raw = Object.values(meta.houseStars).filter((s) => s >= 3).length
      break
    case 'hard_win_1':
      raw = meta.hardWins
      break
    case 'nightmare_win_1':
      raw = meta.nightmareWins
      break
    case 'endless_30':
      raw = meta.bestEndlessRound
      break
    case 'endless_100':
      raw = meta.centuryUnlocked ? 100 : meta.bestEndlessRound
      break
    default:
      raw = 0
  }
  return Math.max(0, Math.min(spec.target, raw))
}

export function getAchievementCounts(meta: AchievementMetaState): {
  total: number
  unlocked: number
  claimed: number
  claimable: number
} {
  const claimedSet = new Set(meta.claimedAchievements)
  let unlocked = 0
  let claimed = 0
  let claimable = 0
  for (const spec of ACHIEVEMENTS) {
    const isDone = getAchievementProgress(meta, spec) >= spec.target
    const isClaimed = claimedSet.has(spec.id)
    if (isDone) {
      unlocked += 1
    }
    if (isClaimed) {
      claimed += 1
    }
    if (isDone && !isClaimed) {
      claimable += 1
    }
  }
  return { total: ACHIEVEMENTS.length, unlocked, claimed, claimable }
}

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
