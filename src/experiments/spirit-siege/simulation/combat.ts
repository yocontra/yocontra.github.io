import { getConfig } from '../config/rules.ts'
import { TOWER_SPECS } from '../config/towers.ts'
import type {
  GhostInstance,
  HomeUpgradesState,
  PerkId,
  PlacedTower,
  TowerBranch,
  TowerEffectiveStats,
  TowerLevel,
} from '../types.ts'
import { HIT_REST } from './types.ts'

function startHitFlash(ghost: GhostInstance): void {
  if (ghost.hitFlash <= 0) {
    ghost.hitFlash = HIT_REST + 0.14
  }
}

const LEVEL_DMG_MULT: Record<TowerLevel, number> = { 1: 1, 2: 1.38, 3: 1.9, 4: 2.85, 5: 4.6 }
const LEVEL_RATE_MULT: Record<TowerLevel, number> = { 1: 1, 2: 1.12, 3: 1.24, 4: 1.4, 5: 1.62 }
const tier3 = (v: number, a: number, b: number, c: number) => [a, b, c][v - 3] ?? a

// [dmgMulBase, dmgMulStep, rateMulBase, rateMulStep, rangeAddBase, rangeAddStep, splashMinLvl, splashBase, splashStep]
const BRANCH_TABLE: Partial<
  Record<
    TowerBranch,
    readonly [number, number, number, number, number, number, number, number, number]
  >
> = {
  big_flame: [1.48, 0.36, 1, 0, 0.65, 0.45, 4, 1.9, 0.55],
  coin_flame: [1, 0, 1.2, 0.15, 0, 0, 3, 1.7, 0.5],
  deep_freeze: [1, 0, 1, 0, 0.48, 0.38, 4, 2, 0.6],
  weak_ice: [1, 0, 1.18, 0.16, 0.7, 0.42, 4, 2.1, 0.55],
  multi_zap: [1, 0, 1.12, 0.12, 0, 0, 99, 0, 0],
  boss_beam: [1.42, 0.34, 1, 0, 0.95, 0.5, 99, 0, 0],
  mega_blast: [1.24, 0.28, 1, 0, 0, 0, 3, 3.5, 0.75],
  team_light: [1, 0, 1.14, 0.1, 0, 0.4, 99, 0, 0],
  war_brew: [1, 0, 1.14, 0.12, 0, 0.4, 99, 0, 0],
  rapid_shot: [0.85, 0.24, 2.05, 0.62, 0, 0, 4, 1.65, 0.45],
  heavy_cripple: [1.82, 0.54, 1, 0, 1.6, 1.1, 99, 0, 0],
  acid_melt: [1.32, 0.32, 1.1, 0.14, 0, 0, 3, 2.45, 0.52],
}

export interface TowerStatsContext {
  perks: readonly PerkId[]
  upgrades: HomeUpgradesState
  boostActive: boolean
  assistOn: boolean
  centuryCrown?: boolean
}

function applySupportAuras(
  tower: PlacedTower,
  allTowers: readonly PlacedTower[],
  stats: { dmg: number; fireRate: number },
): number {
  let [bestTeamLight, bestWarBrew] = [0, 0]
  for (const other of allTowers) {
    if (
      other.id === tower.id ||
      Math.hypot(other.position[0] - tower.position[0], other.position[2] - tower.position[2]) > 5.8
    ) {
      continue
    }
    if (other.branch === 'team_light') {
      bestTeamLight = Math.max(bestTeamLight, other.level)
    }
    if (other.branch === 'war_brew') {
      bestWarBrew = Math.max(bestWarBrew, other.level)
    }
  }
  if (bestTeamLight >= 3) {
    stats.fireRate *= tier3(bestTeamLight, 1.25, 1.38, 1.55)
    if (bestTeamLight >= 4) {
      stats.dmg *= bestTeamLight === 5 ? 1.25 : 1.15
    }
  }
  if (bestWarBrew >= 3) {
    stats.dmg *= tier3(bestWarBrew, 1.22, 1.34, 1.48)
    stats.fireRate *= tier3(bestWarBrew, 1.16, 1.24, 1.34)
  }
  return bestWarBrew
}

/** Computes effective combat stats for a placed tower including branch, aura, perk & relic buffs. */
export function getEffectiveTowerStats(
  tower: PlacedTower,
  allTowers: readonly PlacedTower[],
  ctx: TowerStatsContext,
): TowerEffectiveStats {
  const [base, lvl] = [TOWER_SPECS[tower.type], tower.level]
  let baseSplash = 0
  if (tower.type === 'sun') {
    baseSplash = 2.35 + (lvl - 1) * 0.32
  } else if (tower.type === 'alch') {
    baseSplash = 2.05 + (lvl - 1) * 0.25
  }
  const stats = {
    dmg: base.damage * LEVEL_DMG_MULT[lvl],
    range: base.range + (lvl - 1) * (tower.type === 'sniper' ? 1.2 : 0.52),
    fireRate: base.fireRate * LEVEL_RATE_MULT[lvl],
    splash: baseSplash,
    chainCount: tower.type === 'zap' ? 2 + (lvl - 1) : 1,
  }
  const mod = lvl >= 3 ? BRANCH_TABLE[tower.branch] : undefined
  if (mod) {
    const s = lvl - 3
    stats.dmg *= mod[0] + s * mod[1]
    stats.fireRate *= mod[2] + s * mod[3]
    stats.range += mod[4] + s * mod[5]
    if (lvl >= mod[6]) {
      stats.splash = mod[7] + s * mod[8]
    }
    if (tower.branch === 'multi_zap') {
      stats.chainCount = tier3(lvl, 5, 8, 12)
    } else if (tower.branch === 'boss_beam') {
      stats.chainCount = 2
    }
  }
  const bestWarBrew = applySupportAuras(tower, allTowers, stats)
  if (ctx.perks.includes('longer_range')) {
    stats.range *= 1.2
  }
  if (ctx.perks.includes('house_repair')) {
    stats.dmg *= 1.15
  }
  stats.dmg *=
    (1 + ctx.upgrades.bright_windows * 0.1) *
    getConfig('towerDamageScale') *
    (ctx.assistOn ? 1.15 : 1) *
    (ctx.centuryCrown ? 1.15 : 1)
  stats.fireRate *= (ctx.centuryCrown ? 1.15 : 1) * (ctx.boostActive ? 1.75 : 1)
  return { ...stats, alchCoated: bestWarBrew >= 3, alchArmorPierce: bestWarBrew >= 4 }
}

export const canTowerSeeCloaked = (
  tower: PlacedTower,
  allTowers: readonly PlacedTower[],
): boolean =>
  tower.type === 'ice' ||
  tower.branch === 'team_light' ||
  tower.branch === 'heavy_cripple' ||
  allTowers.some(
    (o) =>
      o.branch === 'team_light' &&
      Math.hypot(o.position[0] - tower.position[0], o.position[2] - tower.position[2]) <= 5.8,
  )

function scoreTarget(tower: PlacedTower, g: GhostInstance, dist: number): number {
  if (tower.targetRule === 'first') {
    return g.progress
  }
  if (tower.targetRule === 'last') {
    return -g.progress
  }
  return tower.targetRule === 'strong' ? g.hp * 10 + g.progress : -dist
}

export function selectTowerTarget(
  tower: PlacedTower,
  ghosts: readonly GhostInstance[],
  range: number,
  canSeeCloaked: boolean,
): GhostInstance | null {
  let [best, bestScore]: [GhostInstance | null, number] = [null, Number.NEGATIVE_INFINITY]
  for (const g of ghosts) {
    if (g.isHidden && !canSeeCloaked) {
      continue
    }
    const d = Math.hypot(g.x - tower.position[0], g.z - tower.position[2])
    if (d <= range) {
      const score = scoreTarget(tower, g, d)
      if (score > bestScore) {
        bestScore = score
        best = g
      }
    }
  }
  return best
}

const tierSlow = (g: GhostInstance, freeze: number, chill: number) =>
  g.freezeTimer > 0 ? freeze : (g.chillTimer > 0 && chill) || 1

export function computeSlowFactor(g: GhostInstance): number {
  if (g.type === 'dreadnought') {
    return tierSlow(g, 0.35, 0.85)
  }
  if (g.type === 'ship') {
    return tierSlow(g, 0.25, 0.78)
  }
  return g.type === 'frost' && g.acidTimer <= 0 ? 1 : tierSlow(g, 0, 0.56)
}

export interface DamageEvalOpts {
  fromFire?: boolean
  fromIce?: boolean
  fromSun?: boolean
  fromAlch?: boolean
  fromShockBell?: boolean
  pierceArmor?: boolean
  alchCoated?: boolean
}
export interface DamageEvalResult {
  blockedReason: 'fire_immune' | 'ice_immune' | 'iron_immune' | null
  armorBlocked: boolean
  armorCracked: boolean
  killed: boolean
  damageDealt: number
}

const blocked = (
  blockedReason: 'fire_immune' | 'ice_immune' | 'iron_immune',
): DamageEvalResult => ({
  blockedReason,
  armorBlocked: true,
  armorCracked: false,
  killed: false,
  damageDealt: 0,
})

export function evaluateGhostDamage(
  ghost: GhostInstance,
  rawDamage: number,
  opts?: DamageEvalOpts,
): DamageEvalResult {
  const armorBrokenByStatus = ghost.weakTimer > 0 || ghost.acidTimer > 0
  const unblocked = armorBrokenByStatus || Boolean(opts?.alchCoated)
  if (!unblocked && ghost.type === 'ember' && opts?.fromFire) {
    return blocked('fire_immune')
  }
  if (!unblocked && ghost.type === 'frost' && opts?.fromIce) {
    return blocked('ice_immune')
  }
  const ironBypassed = Boolean(
    unblocked ||
    opts?.fromFire ||
    opts?.fromSun ||
    opts?.fromAlch ||
    opts?.fromShockBell ||
    opts?.pierceArmor,
  )
  if (ghost.type === 'iron' && !ironBypassed) {
    return blocked('iron_immune')
  }
  let [dmg, armorBlocked] = [rawDamage, false]
  if (!unblocked && ghost.type === 'wraith_knight' && (opts?.fromFire || opts?.fromIce)) {
    dmg *= 0.35
    armorBlocked = true
  }
  const isPorcelainArmored = ghost.type === 'porcelain' && ghost.hp > ghost.maxHp * 0.45
  if (
    (ghost.type === 'heavy' || isPorcelainArmored || ghost.armorIntact) &&
    !(armorBrokenByStatus || opts?.fromSun || opts?.fromAlch || opts?.pierceArmor)
  ) {
    dmg *= isPorcelainArmored ? 0.55 : (ghost.armorIntact && 0.68) || 0.7
    armorBlocked = true
  }
  if (ghost.weakTimer > 0) {
    dmg *= 1.45
  }
  if (ghost.acidTimer > 0) {
    dmg *= 1.25
  }
  ghost.hp -= dmg
  startHitFlash(ghost)
  ghost.regenDelayTimer = 0.95
  let armorCracked = false
  if (ghost.armorIntact && ghost.hp > 0 && ghost.hp <= ghost.maxHp * 0.5) {
    ghost.armorIntact = false
    armorCracked = true
  }
  return {
    blockedReason: null,
    armorBlocked,
    armorCracked,
    killed: ghost.hp <= 0,
    damageDealt: dmg,
  }
}
