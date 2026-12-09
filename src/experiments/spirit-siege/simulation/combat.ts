import { getConfig } from '../config/rules.ts'
import { TOWER_SPECS } from '../config/towers.ts'
import type {
  GhostInstance,
  HomeUpgradesState,
  PerkId,
  PlacedTower,
  TowerEffectiveStats,
  TowerLevel,
} from '../types.ts'

const LEVEL_DMG_MULT: Record<TowerLevel, number> = {
  1: 1.0,
  2: 1.38,
  3: 1.9,
  4: 2.85,
  5: 4.6,
}

const LEVEL_RATE_MULT: Record<TowerLevel, number> = {
  1: 1.0,
  2: 1.12,
  3: 1.24,
  4: 1.4,
  5: 1.62,
}

const MULTI_ZAP_CHAINS: Record<number, number> = {
  3: 5,
  4: 8,
  5: 12,
}

const TEAM_LIGHT_SPEED: Record<number, number> = {
  3: 1.25,
  4: 1.38,
  5: 1.55,
}

const WAR_BREW_DMG: Record<number, number> = {
  3: 1.22,
  4: 1.34,
  5: 1.48,
}

const WAR_BREW_SPEED: Record<number, number> = {
  3: 1.16,
  4: 1.24,
  5: 1.34,
}

interface MutableBaseStats {
  dmg: number
  range: number
  fireRate: number
  splash: number
  chainCount: number
}

function applyBranchSpecialization(tower: PlacedTower, stats: MutableBaseStats): void {
  const lvl = tower.level
  if (lvl < 3) {
    return
  }
  const tierStep = lvl - 3
  switch (tower.branch) {
    case 'big_flame':
      stats.dmg *= 1.48 + tierStep * 0.36
      stats.range += 0.65 + tierStep * 0.45
      if (lvl >= 4) {
        stats.splash = 1.9 + tierStep * 0.55
      }
      break
    case 'coin_flame':
      stats.fireRate *= 1.2 + tierStep * 0.15
      stats.splash = 1.7 + tierStep * 0.5
      break
    case 'deep_freeze':
      stats.range += 0.48 + tierStep * 0.38
      if (lvl >= 4) {
        stats.splash = 2.0 + tierStep * 0.6
      }
      break
    case 'weak_ice':
      stats.fireRate *= 1.18 + tierStep * 0.16
      stats.range += 0.7 + tierStep * 0.42
      if (lvl >= 4) {
        stats.splash = 2.1 + tierStep * 0.55
      }
      break
    case 'multi_zap':
      stats.chainCount = MULTI_ZAP_CHAINS[lvl] ?? 12
      stats.fireRate *= 1.12 + tierStep * 0.12
      break
    case 'boss_beam':
      stats.dmg *= 1.42 + tierStep * 0.34
      stats.chainCount = 2
      stats.range += 0.95 + tierStep * 0.5
      break
    case 'mega_blast':
      stats.splash = 3.5 + tierStep * 0.75
      stats.dmg *= 1.24 + tierStep * 0.28
      break
    case 'team_light':
    case 'war_brew':
      stats.fireRate *= 1.14 + tierStep * (tower.branch === 'war_brew' ? 0.12 : 0.1)
      stats.range += 0.4 * tierStep
      break
    case 'rapid_shot':
      stats.fireRate *= 2.05 + tierStep * 0.62
      stats.dmg *= 0.85 + tierStep * 0.24
      if (lvl >= 4) {
        stats.splash = 1.65 + tierStep * 0.45
      }
      break
    case 'heavy_cripple':
      stats.dmg *= 1.82 + tierStep * 0.54
      stats.range += 1.6 + tierStep * 1.1
      break
    case 'acid_melt':
      stats.splash = 2.45 + tierStep * 0.52
      stats.dmg *= 1.32 + tierStep * 0.32
      stats.fireRate *= 1.1 + tierStep * 0.14
      break
    default:
      break
  }
}

function computeSupportAuras(
  tower: PlacedTower,
  allTowers: readonly PlacedTower[],
): { bestTeamLightLevel: number; bestWarBrewLevel: number } {
  let bestTeamLightLevel = 0
  let bestWarBrewLevel = 0
  for (const other of allTowers) {
    if (other.id === tower.id) {
      continue
    }
    const dist = Math.hypot(
      other.position[0] - tower.position[0],
      other.position[2] - tower.position[2],
    )
    if (dist <= 5.8) {
      if (other.branch === 'team_light' && other.level > bestTeamLightLevel) {
        bestTeamLightLevel = other.level
      }
      if (other.branch === 'war_brew' && other.level > bestWarBrewLevel) {
        bestWarBrewLevel = other.level
      }
    }
  }
  return { bestTeamLightLevel, bestWarBrewLevel }
}

function applySupportAuraBonuses(
  stats: MutableBaseStats,
  bestTeamLightLevel: number,
  bestWarBrewLevel: number,
): void {
  if (bestTeamLightLevel >= 3) {
    stats.fireRate *= TEAM_LIGHT_SPEED[bestTeamLightLevel] ?? 1.25
    if (bestTeamLightLevel >= 4) {
      stats.dmg *= bestTeamLightLevel === 5 ? 1.25 : 1.15
    }
  }
  if (bestWarBrewLevel >= 3) {
    stats.dmg *= WAR_BREW_DMG[bestWarBrewLevel] ?? 1.22
    stats.fireRate *= WAR_BREW_SPEED[bestWarBrewLevel] ?? 1.16
  }
}

export interface TowerStatsContext {
  perks: readonly PerkId[]
  upgrades: HomeUpgradesState
  boostActive: boolean
  assistOn: boolean
  centuryCrown?: boolean
}

function applyGlobalBuffs(stats: MutableBaseStats, ctx: TowerStatsContext): void {
  if (ctx.perks.includes('longer_range')) {
    stats.range *= 1.2
  }
  if (ctx.perks.includes('house_repair')) {
    stats.dmg *= 1.15
  }
  stats.dmg *= 1 + ctx.upgrades.bright_windows * 0.1
  stats.dmg *= getConfig('towerDamageScale')
  if (ctx.centuryCrown) {
    stats.dmg *= 1.15
    stats.fireRate *= 1.15
  }
  if (ctx.assistOn) {
    stats.dmg *= 1.15
  }
  if (ctx.boostActive) {
    stats.fireRate *= 1.55
  }
}

/** Computes effective combat stats for a placed tower including branch, aura, perk & relic buffs. */
export function getEffectiveTowerStats(
  tower: PlacedTower,
  allTowers: readonly PlacedTower[],
  ctx: TowerStatsContext,
): TowerEffectiveStats {
  const base = TOWER_SPECS[tower.type]
  const lvl = tower.level
  let baseSplash = 0
  if (tower.type === 'sun') {
    baseSplash = 2.35 + (lvl - 1) * 0.32
  } else if (tower.type === 'alch') {
    baseSplash = 2.05 + (lvl - 1) * 0.25
  }

  const stats: MutableBaseStats = {
    dmg: base.damage * LEVEL_DMG_MULT[lvl],
    range: base.range + (lvl - 1) * (tower.type === 'sniper' ? 1.2 : 0.52),
    fireRate: base.fireRate * LEVEL_RATE_MULT[lvl],
    splash: baseSplash,
    chainCount: tower.type === 'zap' ? 2 + (lvl - 1) : 1,
  }

  applyBranchSpecialization(tower, stats)
  const { bestTeamLightLevel, bestWarBrewLevel } = computeSupportAuras(tower, allTowers)
  applySupportAuraBonuses(stats, bestTeamLightLevel, bestWarBrewLevel)
  applyGlobalBuffs(stats, ctx)

  return {
    dmg: stats.dmg,
    range: stats.range,
    fireRate: stats.fireRate,
    splash: stats.splash,
    chainCount: stats.chainCount,
    alchCoated: bestWarBrewLevel >= 3,
    alchArmorPierce: bestWarBrewLevel >= 4,
  }
}

export function canTowerSeeCloaked(tower: PlacedTower, allTowers: readonly PlacedTower[]): boolean {
  if (tower.type === 'ice' || tower.branch === 'team_light' || tower.branch === 'heavy_cripple') {
    return true
  }
  return allTowers.some(
    (other) =>
      other.branch === 'team_light' &&
      Math.hypot(other.position[0] - tower.position[0], other.position[2] - tower.position[2]) <=
        5.8,
  )
}

function scoreTarget(tower: PlacedTower, g: GhostInstance, dist: number): number {
  if (tower.targetRule === 'first') {
    return g.progress
  }
  if (tower.targetRule === 'last') {
    return -g.progress
  }
  if (tower.targetRule === 'strong') {
    return g.hp * 10 + g.progress
  }
  return -dist
}

export function selectTowerTarget(
  tower: PlacedTower,
  ghosts: readonly GhostInstance[],
  range: number,
  canSeeCloaked: boolean,
): GhostInstance | null {
  let best: GhostInstance | null = null
  let bestScore = Number.NEGATIVE_INFINITY
  for (const g of ghosts) {
    if (g.isHidden && !canSeeCloaked) {
      continue
    }
    const d = Math.hypot(g.x - tower.position[0], g.z - tower.position[2])
    if (d > range) {
      continue
    }
    const score = scoreTarget(tower, g, d)
    if (score > bestScore) {
      bestScore = score
      best = g
    }
  }
  return best
}

export function computeSlowFactor(g: GhostInstance): number {
  if (g.type === 'dreadnought') {
    if (g.freezeTimer > 0) {
      return 0.35
    }
    return g.chillTimer > 0 ? 0.85 : 1.0
  }
  if (g.type === 'ship') {
    if (g.freezeTimer > 0) {
      return 0.25
    }
    return g.chillTimer > 0 ? 0.78 : 1.0
  }
  if (g.type === 'frost' && g.acidTimer <= 0) {
    return 1.0
  }
  if (g.freezeTimer > 0) {
    return 0
  }
  return g.chillTimer > 0 ? 0.56 : 1.0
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

export function evaluateGhostDamage(
  ghost: GhostInstance,
  rawDamage: number,
  opts?: DamageEvalOpts,
): DamageEvalResult {
  const armorBrokenByStatus = ghost.weakTimer > 0 || ghost.acidTimer > 0
  if (ghost.type === 'ember' && opts?.fromFire && !armorBrokenByStatus && !opts?.alchCoated) {
    return {
      blockedReason: 'fire_immune',
      armorBlocked: true,
      armorCracked: false,
      killed: false,
      damageDealt: 0,
    }
  }
  if (ghost.type === 'frost' && opts?.fromIce && !armorBrokenByStatus && !opts?.alchCoated) {
    return {
      blockedReason: 'ice_immune',
      armorBlocked: true,
      armorCracked: false,
      killed: false,
      damageDealt: 0,
    }
  }
  const ironBypassed =
    armorBrokenByStatus ||
    Boolean(opts?.fromFire) ||
    Boolean(opts?.fromSun) ||
    Boolean(opts?.fromAlch) ||
    Boolean(opts?.fromShockBell) ||
    Boolean(opts?.pierceArmor) ||
    Boolean(opts?.alchCoated)
  if (ghost.type === 'iron' && !ironBypassed) {
    return {
      blockedReason: 'iron_immune',
      armorBlocked: true,
      armorCracked: false,
      killed: false,
      damageDealt: 0,
    }
  }

  let dmg = rawDamage
  let armorBlocked = false
  if (
    ghost.type === 'wraith_knight' &&
    (opts?.fromFire || opts?.fromIce) &&
    !armorBrokenByStatus &&
    !opts?.alchCoated
  ) {
    dmg *= 0.35
    armorBlocked = true
  }

  const isPorcelainArmored = ghost.type === 'porcelain' && ghost.hp > ghost.maxHp * 0.45
  const isArmoredTarget = ghost.type === 'heavy' || isPorcelainArmored || ghost.armorIntact
  if (
    isArmoredTarget &&
    !armorBrokenByStatus &&
    !opts?.fromSun &&
    !opts?.fromAlch &&
    !opts?.pierceArmor
  ) {
    let armorMult = 0.7
    if (isPorcelainArmored) {
      armorMult = 0.55
    } else if (ghost.armorIntact) {
      armorMult = 0.68
    }
    dmg *= armorMult
    armorBlocked = true
  }

  if (ghost.weakTimer > 0) {
    dmg *= 1.45
  }
  if (ghost.acidTimer > 0) {
    dmg *= 1.25
  }
  ghost.hp -= dmg
  ghost.hitFlash = 0.14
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
