import { GHOST_SPECS } from '../config/ghosts.ts'
import { CENTURY_MILESTONE_ROUND, DIFFICULTY_SPECS, getConfig } from '../config/rules.ts'
import type {
  DailyTwistId,
  DifficultyId,
  GhostInstance,
  GhostType,
  HouseMapDef,
  HudSnapshot,
  MapTier,
  RoundBannerInfo,
  WaveDef,
} from '../types.ts'
import { getRoundCashMultiplier } from './economy.ts'
import { getPathElevationAt } from './paths.ts'
import type { SpawnQueueEntry } from './types.ts'

function getTierHpBonus(tier: MapTier): number {
  if (tier === 'beginner') {
    return 0
  }
  if (tier === 'intermediate') {
    return 0.08
  }
  if (tier === 'advanced') {
    return 0.16
  }
  return 0.24
}

/** 6-Stage Escalating TD Difficulty Curve (Sharp Post-Round-5 Ramp). */
export function getWaveScaling(
  wave: number,
  tier: MapTier,
  difficulty: DifficultyId,
): { waveHpScale: number; lateSpeedRamp: number } {
  const diffSpec = DIFFICULTY_SPECS[difficulty]
  const tierHpBonus = getTierHpBonus(tier)

  const rd5Base = 1.56 + tierHpBonus
  const rd12Base = rd5Base * 1.165 ** 7
  const rd20Base = rd12Base * 1.145 ** 8
  const rd45Base = rd20Base * 1.05 ** 25
  const rd65Base = rd45Base * 1.058 ** 20
  const rd85Base = rd65Base * 1.088 ** 20
  const rd100Base = rd85Base * 1.105 ** 15

  let rawWaveHp: number
  if (wave <= 5) {
    rawWaveHp = 1 + Math.max(0, wave - 1) * 0.14 + tierHpBonus
  } else if (wave <= 12) {
    rawWaveHp = rd5Base * 1.165 ** (wave - 5)
  } else if (wave <= 20) {
    rawWaveHp = rd12Base * 1.145 ** (wave - 12)
  } else if (wave <= 45) {
    rawWaveHp = rd20Base * 1.05 ** (wave - 20)
  } else if (wave <= 65) {
    rawWaveHp = rd45Base * 1.058 ** (wave - 45)
  } else if (wave <= 85) {
    rawWaveHp = rd65Base * 1.088 ** (wave - 65)
  } else if (wave <= 100) {
    rawWaveHp = rd85Base * 1.105 ** (wave - 85)
  } else {
    rawWaveHp = rd100Base * 1.15 ** (wave - 100)
  }

  let lateSpeedRamp: number
  if (wave <= 5) {
    lateSpeedRamp = 1 + Math.max(0, wave - 1) * 0.02
  } else if (wave <= 12) {
    lateSpeedRamp = 1.08 + (wave - 5) * 0.028
  } else if (wave <= 20) {
    lateSpeedRamp = 1.276 + (wave - 12) * 0.026
  } else if (wave <= 45) {
    lateSpeedRamp = 1.484 + (wave - 20) * 0.016
  } else if (wave <= 65) {
    lateSpeedRamp = 1.884 + (wave - 45) * 0.016
  } else {
    lateSpeedRamp = Math.min(2.8, 2.204 + (wave - 65) * 0.028)
  }

  return {
    waveHpScale: rawWaveHp * diffSpec.ghostHpScale,
    lateSpeedRamp,
  }
}

export interface CreateGhostParams {
  id: number
  type: GhostType
  pathIndex: number
  mapDef: HouseMapDef
  wave: number
  difficulty: DifficultyId
  dailyTwist: DailyTwistId
  assistOn: boolean
  overridePos?: { x: number; z: number; waypointIndex: number; progress?: number }
  armored?: boolean
  cloaked?: boolean
  isChildSpawn?: boolean
}

export function createGhostInstance(params: CreateGhostParams): GhostInstance {
  const { id, type, pathIndex, mapDef, wave, difficulty, dailyTwist, assistOn, overridePos } =
    params
  const spec = GHOST_SPECS[type]
  const diffSpec = DIFFICULTY_SPECS[difficulty]
  const resolvedPathIdx = pathIndex % mapDef.paths.length
  const path = mapDef.paths[resolvedPathIdx] ?? mapDef.paths[0]
  const startPt = path?.[0]
  const startX = overridePos ? overridePos.x : (startPt?.[0] ?? 0)
  const startZ = overridePos ? overridePos.z : (startPt?.[1] ?? 0)
  const { waveHpScale, lateSpeedRamp } = getWaveScaling(wave, mapDef.tier, difficulty)
  const cashScale = getRoundCashMultiplier(wave)
  const twistSpeed = dailyTwist === 'fast_ghosts' ? 1.2 : 1.0
  const twistReward = dailyTwist === 'fast_ghosts' ? 1.2 : 1.0
  const assistSpeed = assistOn ? 0.85 : 1.0
  const isChildSpawn = Boolean(params.isChildSpawn)
  const isArmored = Boolean(params.armored) || type === 'wraith_knight'
  const isCloaked =
    (Boolean(params.cloaked) || type === 'wraith_knight') &&
    type !== 'ship' &&
    type !== 'dreadnought' &&
    type !== 'boss'
  const armorHpMult = isArmored ? 1.42 : 1.0
  const maxHp = Math.round(spec.hp * waveHpScale * armorHpMult)

  return {
    id,
    type,
    pathIndex: resolvedPathIdx,
    waypointIndex: overridePos ? overridePos.waypointIndex : 1,
    progress: overridePos?.progress ?? 0,
    x: startX,
    y: 0,
    z: startZ,
    yaw: 0,
    hp: maxHp,
    maxHp,
    speed:
      spec.speed *
      getConfig('ghostSpeedScale') *
      diffSpec.ghostSpeedScale *
      twistSpeed *
      assistSpeed *
      lateSpeedRamp,
    reward: isChildSpawn
      ? 1
      : Math.max(1, Math.round(spec.reward * (isArmored ? 1.15 : 1) * twistReward * cashScale)),
    scoreValue: Math.round(spec.score * (isArmored ? 1.35 : 1) * diffSpec.scoreMult),
    damageToHouse: spec.damage + (isArmored ? 1 : 0),
    chillTimer: 0,
    freezeTimer: 0,
    weakTimer: 0,
    burnTimer: 0,
    burnDps: 0,
    acidTimer: 0,
    acidDps: 0,
    isChildSpawn,
    sneakPhase: Math.random() * Math.PI * 2,
    isHidden: isCloaked,
    isArmored,
    armorIntact: isArmored,
    isCloaked,
    regenDelayTimer: 0,
    hitFlash: 0,
    bossRallyTimer: 0,
    scale: spec.scale,
  }
}

export function buildWaveSpawnQueue(waveDef: WaveDef, pathCount: number): SpawnQueueEntry[] {
  const queue: SpawnQueueEntry[] = []
  for (const grp of waveDef.groups) {
    for (let i = 0; i < grp.count; i++) {
      queue.push({
        type: grp.type,
        delay: i === 0 ? 0.32 : grp.interval,
        pathIndex: grp.pathIndex ?? i % pathCount,
        ...(grp.armored === undefined ? {} : { armored: grp.armored }),
        ...(grp.cloaked === undefined ? {} : { cloaked: grp.cloaked }),
      })
    }
  }
  return queue
}

function getWaveSubtitle(roundNum: number, queue: readonly SpawnQueueEntry[]): string {
  if (roundNum === CENTURY_MILESTONE_ROUND) {
    return 'SURVIVE THIS ARMADA TO CLAIM THE ASTRAL CENTURY CROWN!'
  }
  if (roundNum === 6) {
    return 'GHOSTS GROW STRONGER & FASTER FROM HERE — UPGRADE YOUR DEFENSES!'
  }
  const hasDread = queue.some((q) => q.type === 'dreadnought')
  const hasBoss = queue.some((q) => q.type === 'boss')
  const hasShip = queue.some((q) => q.type === 'ship')
  if (hasDread && hasBoss) {
    return 'DREADNOUGHT & SOVEREIGN ARMADA!'
  }
  if (hasDread) {
    return 'CRIMSON DREADNOUGHT INCOMING!'
  }
  if (queue.some((q) => q.type === 'wraith_knight')) {
    return 'PHANTOM STEED CAVALRY — NEED STEALTH SIGHT!'
  }
  if (hasShip && hasBoss) {
    return 'GHOST SHIP & BOSS FLEET!'
  }
  if (hasShip) {
    return 'GHOST SHIP INCOMING!'
  }
  if (hasBoss) {
    return 'GHOST KING APPROACHING!'
  }
  if (queue.some((q) => q.type === 'porcelain')) {
    return 'PORCELAIN GOLEMS — MELT THEIR SHELLS!'
  }
  if (queue.some((q) => q.type === 'ember') && queue.some((q) => q.type === 'frost')) {
    return 'EMBER & FROST IMMUNITY WAVE!'
  }
  if (queue.some((q) => q.cloaked) && queue.some((q) => q.armored)) {
    return 'CLOAKED & ARMORED ASSAULT!'
  }
  if (queue.some((q) => q.type === 'regen')) {
    return 'HEART GHOSTS REGENERATE — BURST THEM!'
  }
  if (queue.some((q) => q.type === 'iron')) {
    return 'IRON GHOSTS — USE CULVERIN, LANTERN OR ALCH!'
  }
  return 'DEFEND YOUR SANCTUARY'
}

export function computeNextWaveBanner(
  nextRoundNum: number,
  queue: readonly SpawnQueueEntry[],
): RoundBannerInfo {
  const hasBoss = queue.some((q) => q.type === 'boss')
  const hasDread = queue.some((q) => q.type === 'dreadnought')
  const hasShip = queue.some((q) => q.type === 'ship')
  let title = `ROUND ${nextRoundNum}`
  if (nextRoundNum === CENTURY_MILESTONE_ROUND) {
    title = 'ROUND 100 — CENTURY RECKONING'
  } else if (nextRoundNum === 6) {
    title = 'ROUND 6 — THE HAUNTING SURGES'
  }

  let bossType: RoundBannerInfo['bossType']
  if (hasBoss) {
    bossType = 'boss'
  } else if (hasDread) {
    bossType = 'dreadnought'
  } else if (hasShip) {
    bossType = 'ship'
  }

  return {
    title,
    subtitle: getWaveSubtitle(nextRoundNum, queue),
    isBoss: hasBoss || hasDread || hasShip,
    ...(bossType === undefined ? {} : { bossType }),
  }
}

export function computeBossHud(ghosts: readonly GhostInstance[]): HudSnapshot['bossHud'] {
  let bossHp = 0
  let bossMaxHp = 0
  let bossCount = 0
  let hasKingBoss = false
  let hasDreadnought = false
  for (const g of ghosts) {
    if (g.type === 'boss' || g.type === 'dreadnought' || g.type === 'ship') {
      bossHp += Math.max(0, g.hp)
      bossMaxHp += g.maxHp
      bossCount += 1
      if (g.type === 'boss') {
        hasKingBoss = true
      }
      if (g.type === 'dreadnought') {
        hasDreadnought = true
      }
    }
  }
  if (bossCount === 0) {
    return null
  }

  let label = 'Ghost Ship'
  if (bossCount > 1) {
    if (hasKingBoss) {
      label = `Sovereign Armada (x${bossCount})`
    } else if (hasDreadnought) {
      label = `Dreadnought Fleet (x${bossCount})`
    } else {
      label = `Ghost Ships (x${bossCount})`
    }
  } else if (hasKingBoss) {
    label = 'Ghost Boss'
  } else if (hasDreadnought) {
    label = 'Crimson Dreadnought'
  }

  let iconType: GhostType = 'ship'
  if (hasKingBoss) {
    iconType = 'boss'
  } else if (hasDreadnought) {
    iconType = 'dreadnought'
  }

  return {
    hp: Math.ceil(bossHp),
    maxHp: Math.max(1, bossMaxHp),
    count: bossCount,
    label,
    iconType,
  }
}

function euclideanModulo(n: number, m: number): number {
  return ((n % m) + m) % m
}

function clampNum(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/** Advances a ghost along its polyline path and updates yaw + overpass elevation. Returns true if it reached the sanctuary. */
export function advanceGhostAlongPath(
  ghost: GhostInstance,
  mapDef: HouseMapDef,
  moveDist: number,
  dt: number,
): boolean {
  const path = mapDef.paths[ghost.pathIndex]
  if (!path) {
    return true
  }
  const wp = path[ghost.waypointIndex]
  if (wp) {
    const dx = wp[0] - ghost.x
    const dz = wp[1] - ghost.z
    const dist = Math.hypot(dx, dz)
    if (dist <= moveDist + 0.05) {
      ghost.x = wp[0]
      ghost.z = wp[1]
      ghost.waypointIndex += 1
      ghost.progress += dist
    } else if (dist > 0.0001) {
      ghost.x += (dx / dist) * moveDist
      ghost.z += (dz / dist) * moveDist
      ghost.progress += moveDist
      const targetYaw = Math.atan2(dx, dz) + Math.PI
      const diff = euclideanModulo(targetYaw - ghost.yaw + Math.PI, Math.PI * 2) - Math.PI
      ghost.yaw += clampNum(diff, -8 * dt, 8 * dt)
    }
  }

  if (ghost.waypointIndex >= path.length) {
    return true
  }

  const segIdx = Math.max(0, ghost.waypointIndex - 1)
  ghost.y = getPathElevationAt(mapDef, ghost.pathIndex, segIdx, { x: ghost.x, z: ghost.z })
  return false
}
