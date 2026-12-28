import { getMapForLevel } from '../config/maps.ts'
import { DIFFICULTY_SPECS, getConfig } from '../config/rules.ts'
import { getNextUpgradeSpec, getScaledCost, TOWER_SPECS } from '../config/towers.ts'
import { getHelpHealth, HELP_COINS } from '../platform/offers.ts'
import type {
  DailyTwistId,
  DifficultyId,
  HomeUpgradesState,
  HouseMapDef,
  PerkId,
  PlacedTower,
  StageWinReward,
  TowerBranch,
  TowerType,
} from '../types.ts'

const CASH_CURVE: readonly [number, number][] = [
  [5, 1],
  [12, 0.9],
  [20, 0.9],
  [35, 0.5],
  [55, 0.23],
  [75, 0.14],
  [95, 0.09],
]
const TIER_COIN_BONUS: Record<HouseMapDef['tier'], number> = {
  beginner: 0,
  intermediate: 35,
  advanced: 70,
  expert: 115,
}

/** Diminishing kill-cash curve: near full pay through Round 20, then much leaner in endless. */
export function getRoundCashMultiplier(wave: number): number {
  return CASH_CURVE.find(([maxW]) => wave <= maxW)?.[1] ?? 0.06
}

export interface InitialRunResourcesParams {
  mapDef: HouseMapDef
  difficulty: DifficultyId
  porchLampsLevel: number
  sturdyRoofLevel: number
  assistOn: boolean
  /** Free help for one run, see `offers.ts`. */
  isHelped: boolean
}

/** Computes starting Ghost Coins and House Health for a stage run. */
export function getInitialRunResources(p: InitialRunResourcesParams): {
  initialCoins: number
  initialMaxHp: number
} {
  const maxHp = Math.max(
    1,
    Math.round(getConfig('startingHouseHealth') * DIFFICULTY_SPECS[p.difficulty].houseHpScale) +
      p.sturdyRoofLevel * 2,
  )
  return {
    initialMaxHp: maxHp + (p.isHelped ? getHelpHealth(maxHp) : 0),
    initialCoins:
      getConfig('startingCoins') +
      TIER_COIN_BONUS[p.mapDef.tier] +
      Math.max(0, p.mapDef.paths.length - 2) * 20 +
      p.porchLampsLevel * 20 +
      (p.assistOn ? 35 : 0) +
      (p.isHelped ? HELP_COINS : 0),
  }
}

export const getTowerBuildCost = (type: TowerType, difficulty: DifficultyId): number =>
  getScaledCost(TOWER_SPECS[type].cost, difficulty)

export function getTowerUpgradeCost(
  tower: PlacedTower,
  branch: TowerBranch | undefined,
  difficulty: DifficultyId,
): number | null {
  if (tower.level >= 5) {
    return null
  }
  const spec = TOWER_SPECS[tower.type]
  if (tower.level === 1) {
    return getScaledCost(spec.upgrade2Cost, difficulty)
  }
  if (tower.level === 2 && branch) {
    const bSpec = spec.branches.find((b) => b.id === branch)
    return bSpec ? getScaledCost(bSpec.cost, difficulty) : null
  }
  if (tower.level === 3 || tower.level === 4) {
    const nextSpec = getNextUpgradeSpec(tower.type, tower.level, tower.branch)
    return nextSpec ? getScaledCost(nextSpec.cost, difficulty) : null
  }
  return null
}

export const getTowerSellRefund = (tower: PlacedTower): number =>
  Math.round(tower.totalSpent * 0.72)
export const getEarlyWaveBonus = (waveActive: boolean, wave: number): number =>
  waveActive ? 35 : (wave > 0 && 20) || 0

export function getPowerMaxCooldown(
  which: 'shock' | 'boost',
  perks: readonly PerkId[],
  luckyBellsLevel: number,
): number {
  const base = which === 'shock' ? getConfig('shockBellCooldown') : getConfig('speedBoostCooldown')
  return Math.max(
    5,
    Math.round(base * (perks.includes('fast_recharge') ? 0.7 : 1.0) * (1 - luckyBellsLevel * 0.1)),
  )
}

export interface StageWinRewardParams {
  houseHealth: number
  maxHouseHealth: number
  difficulty: DifficultyId
  isDaily: boolean
  level: number
}

export function computeStageWinReward(params: StageWinRewardParams): StageWinReward {
  const hpPct = params.houseHealth / Math.max(1, params.maxHouseHealth)
  let stars = 1
  if (hpPct >= 0.9) {
    stars = 3
  } else if (hpPct >= 0.5) {
    stars = 2
  }
  return {
    stars,
    gemsEarned: Math.round(
      (stars * 10 + (params.isDaily ? 25 : 5)) * DIFFICULTY_SPECS[params.difficulty].gemMult,
    ),
    isDaily: params.isDaily,
    level: params.level,
  }
}

export interface KillCoinsParams {
  baseReward: number
  isBurning: boolean
  isChildSpawn: boolean
  fromCoinFlame?: boolean
  coinFlameLevel?: number
}

export function computeKillCoins(params: KillCoinsParams): number {
  let coinMult = 1.2
  if (params.fromCoinFlame) {
    coinMult = 1.3
    if (params.coinFlameLevel && params.coinFlameLevel >= 5) {
      coinMult = 1.5
    } else if (params.coinFlameLevel === 4) {
      coinMult = 1.4
    }
  }
  return Math.max(
    1,
    Math.round(params.baseReward * (params.isBurning && !params.isChildSpawn ? coinMult : 1.0)),
  )
}

export interface RunStart {
  level: number
  difficulty: DifficultyId
  homeUpgrades: HomeUpgradesState
  assistOn: boolean
  dailyTwist: DailyTwistId
  isHelped?: boolean
}

export const getRunResources = (p: RunStart) =>
  getInitialRunResources({
    mapDef: getMapForLevel(p.level, p.dailyTwist),
    difficulty: p.difficulty,
    porchLampsLevel: p.homeUpgrades.porch_lamps,
    sturdyRoofLevel: p.homeUpgrades.sturdy_roof,
    assistOn: p.assistOn,
    isHelped: p.isHelped ?? false,
  })
