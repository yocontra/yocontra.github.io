import type { DifficultyId, TowerBranch, TowerLevel, TowerType } from '../types.ts'
import { DIFFICULTY_SPECS } from './rules.ts'
import { ALL_TOWER_SPECS, type TowerSpec } from './towerData.ts'

export type { BranchTierSpec, TowerBranchSpec, TowerSpec } from './towerData.ts'

export function getScaledCost(baseCost: number, difficulty: DifficultyId): number {
  return Math.round((baseCost * DIFFICULTY_SPECS[difficulty].costScale) / 5) * 5
}

export const TOWER_SPECS: Record<TowerType, TowerSpec> = ALL_TOWER_SPECS

export function getTowerDisplayName(
  type: TowerType,
  level: TowerLevel,
  branch: TowerBranch,
): string {
  const sp = TOWER_SPECS[type]
  if (level === 1) {
    return sp.name
  }
  if (level === 2) {
    return sp.level2Name
  }
  const br = sp.branches.find((b) => b.id === branch)
  return br?.tiers.find((t) => t.level === level)?.name ?? br?.name ?? sp.name
}

export function getNextUpgradeSpec(
  type: TowerType,
  level: TowerLevel,
  branch: TowerBranch,
): { name: string; desc: string; cost: number; accentColor: string } | null {
  const sp = TOWER_SPECS[type]
  if (level === 1) {
    return {
      name: sp.level2Name,
      desc: 'Stronger damage, faster shots & new tower build!',
      cost: sp.upgrade2Cost,
      accentColor: sp.color,
    }
  }
  if (level === 3 || level === 4) {
    const br = sp.branches.find((b) => b.id === branch)
    const tier = br?.tiers.find((t) => t.level === level + 1)
    return br && tier
      ? { name: tier.name, desc: tier.desc, cost: tier.cost, accentColor: br.accentColor }
      : null
  }
  return null
}

export const TOWER_ORDER: TowerType[] = ['fire', 'ice', 'zap', 'sun', 'sniper', 'alch']
