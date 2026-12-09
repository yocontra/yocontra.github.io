import { DIFFICULTY_SPECS, getConfig } from '../config/rules.ts'
import { getNextUpgradeSpec, getScaledCost, TOWER_SPECS } from '../config/towers.ts'
import type {
  DifficultyId,
  HouseMapDef,
  PerkId,
  PlacedTower,
  StageWinReward,
  TowerBranch,
  TowerType,
} from '../types.ts'

/** Tight diminishing kill-cash curve: fair through Round 5, then noticeably leaner from Round 6+. */
export function getRoundCashMultiplier(wave: number): number {
  if (wave <= 5) {
    return 0.9
  }
  if (wave <= 12) {
    return 0.7
  }
  if (wave <= 20) {
    return 0.5
  }
  if (wave <= 35) {
    return 0.36
  }
  if (wave <= 55) {
    return 0.23
  }
  if (wave <= 75) {
    return 0.14
  }
  if (wave <= 95) {
    return 0.09
  }
  return 0.06
}

function getTierStartCoinBonus(tier: HouseMapDef['tier']): number {
  if (tier === 'beginner') {
    return 0
  }
  if (tier === 'intermediate') {
    return 35
  }
  if (tier === 'advanced') {
    return 70
  }
  return 115
}

export interface InitialRunResourcesParams {
  mapDef: HouseMapDef
  difficulty: DifficultyId
  porchLampsLevel: number
  sturdyRoofLevel: number
  assistOn: boolean
}

/** Computes starting Ghost Coins and Sanctuary Health for a stage run. */
export function getInitialRunResources(params: InitialRunResourcesParams): {
  initialCoins: number
  initialMaxHp: number
} {
  const diffSpec = DIFFICULTY_SPECS[params.difficulty]
  const initialMaxHp = Math.max(
    1,
    Math.round(getConfig('startingHouseHealth') * diffSpec.houseHpScale) +
      params.sturdyRoofLevel * 2,
  )
  const tierStartBonus = getTierStartCoinBonus(params.mapDef.tier)
  const multiLaneBonus = Math.max(0, params.mapDef.paths.length - 2) * 20
  const initialCoins =
    getConfig('startingCoins') +
    tierStartBonus +
    multiLaneBonus +
    params.porchLampsLevel * 20 +
    (params.assistOn ? 35 : 0)
  return { initialCoins, initialMaxHp }
}

export function getTowerBuildCost(type: TowerType, difficulty: DifficultyId): number {
  return getScaledCost(TOWER_SPECS[type].cost, difficulty)
}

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

export function getTowerSellRefund(tower: PlacedTower): number {
  return Math.round(tower.totalSpent * 0.72)
}

export function getEarlyWaveBonus(waveActive: boolean, wave: number): number {
  if (waveActive) {
    return 25
  }
  return wave > 0 ? 15 : 0
}

export function getPowerMaxCooldown(
  which: 'shock' | 'boost',
  perks: readonly PerkId[],
  luckyBellsLevel: number,
): number {
  const base = which === 'shock' ? getConfig('shockBellCooldown') : getConfig('speedBoostCooldown')
  const perkFactor = perks.includes('fast_recharge') ? 0.7 : 1.0
  const upgradeFactor = 1 - luckyBellsLevel * 0.1
  return Math.max(5, Math.round(base * perkFactor * upgradeFactor))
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
  const diffSpec = DIFFICULTY_SPECS[params.difficulty]
  const gemsEarned = Math.round((stars * 10 + (params.isDaily ? 25 : 5)) * diffSpec.gemMult)
  return { stars, gemsEarned, isDaily: params.isDaily, level: params.level }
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
    if (params.coinFlameLevel && params.coinFlameLevel >= 5) {
      coinMult = 1.5
    } else if (params.coinFlameLevel === 4) {
      coinMult = 1.4
    } else {
      coinMult = 1.3
    }
  }
  const burnBonus = params.isBurning && !params.isChildSpawn ? coinMult : 1.0
  return Math.max(1, Math.round(params.baseReward * burnBonus))
}
