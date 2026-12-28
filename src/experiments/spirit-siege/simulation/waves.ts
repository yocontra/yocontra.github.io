import { mulberry32 } from '../../shared/utils/random.ts'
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

const TIER_HP_BONUS: Record<MapTier, number> = {
  beginner: 0,
  intermediate: 0.08,
  advanced: 0.16,
  expert: 0.24,
}
const HP_STAGES: readonly [number, number][] = [
  [12, 1.165],
  [20, 1.145],
  [45, 1.05],
  [65, 1.058],
  [85, 1.088],
  [100, 1.105],
]
const SPD_STAGES: readonly [number, number][] = [
  [12, 0.028],
  [20, 0.026],
  [45, 0.016],
  [65, 0.016],
]

function evalRamp(
  wave: number,
  initAcc: number,
  stages: readonly [number, number][],
  isMul: boolean,
): { acc: number; val?: number } {
  let [acc, prev] = [initAcc, 5]
  for (const [end, k] of stages) {
    if (wave <= end) {
      return { acc, val: isMul ? acc * k ** (wave - prev) : acc + (wave - prev) * k }
    }
    acc = isMul ? acc * k ** (end - prev) : acc + (end - prev) * k
    prev = end
  }
  return { acc }
}

/** 6-Stage Escalating TD Difficulty Curve (Sharp Post-Round-5 Ramp). */
function getWaveScaling(
  wave: number,
  tier: MapTier,
  difficulty: DifficultyId,
): { waveHpScale: number; lateSpeedRamp: number } {
  const diffSpec = DIFFICULTY_SPECS[difficulty]
  let rawWaveHp = 1 + Math.max(0, wave - 1) * 0.14 + TIER_HP_BONUS[tier]
  if (wave > 5) {
    const r = evalRamp(wave, 1.56 + TIER_HP_BONUS[tier], HP_STAGES, true)
    rawWaveHp = r.val ?? r.acc * 1.15 ** (wave - 100)
  }
  let lateSpeedRamp = 1 + Math.max(0, wave - 1) * 0.02
  if (wave > 5) {
    const r = evalRamp(wave, 1.08, SPD_STAGES, false)
    lateSpeedRamp = r.val ?? Math.min(2.8, r.acc + (wave - 65) * 0.028)
  }
  return { waveHpScale: rawWaveHp * diffSpec.ghostHpScale, lateSpeedRamp }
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
  rng?: () => number
}

const GHOST_ZEROS = Object.fromEntries(
  'y yaw chillTimer freezeTimer weakTimer burnTimer burnDps acidTimer acidDps regenDelayTimer hitFlash bossRallyTimer'
    .split(' ')
    .map((k) => [k, 0]),
)

export function createGhostInstance(p: CreateGhostParams): GhostInstance {
  const { id, type, pathIndex, mapDef, wave, difficulty, dailyTwist, assistOn, overridePos } = p
  const [spec, diffSpec] = [GHOST_SPECS[type], DIFFICULTY_SPECS[difficulty]]
  const resolvedPathIdx = pathIndex % mapDef.paths.length
  const startPt = (mapDef.paths[resolvedPathIdx] ?? mapDef.paths[0])?.[0]
  const { waveHpScale, lateSpeedRamp } = getWaveScaling(wave, mapDef.tier, difficulty)
  const twistFactor = dailyTwist === 'fast_ghosts' ? 1.2 : 1
  const isChildSpawn = Boolean(p.isChildSpawn)
  const isArmored = Boolean(p.armored) || type === 'wraith_knight'
  const isCloaked =
    (Boolean(p.cloaked) || type === 'wraith_knight') &&
    type !== 'ship' &&
    type !== 'dreadnought' &&
    type !== 'boss'
  const maxHp = Math.round(spec.hp * waveHpScale * (isArmored ? 1.42 : 1))
  const phaseRand = p.rng ?? mulberry32((id * 2_654_435_761 + wave * 31) | 0)
  return {
    ...GHOST_ZEROS,
    combosPaid: [],
    id,
    type,
    pathIndex: resolvedPathIdx,
    waypointIndex: overridePos ? overridePos.waypointIndex : 1,
    progress: overridePos?.progress ?? 0,
    x: overridePos ? overridePos.x : (startPt?.[0] ?? 0),
    z: overridePos ? overridePos.z : (startPt?.[1] ?? 0),
    hp: maxHp,
    maxHp,
    speed:
      spec.speed *
      getConfig('ghostSpeedScale') *
      diffSpec.ghostSpeedScale *
      twistFactor *
      (assistOn ? 0.85 : 1) *
      lateSpeedRamp,
    reward: isChildSpawn
      ? 1
      : Math.max(
          1,
          Math.round(
            spec.reward * (isArmored ? 1.15 : 1) * twistFactor * getRoundCashMultiplier(wave),
          ),
        ),
    scoreValue: Math.round(spec.score * (isArmored ? 1.35 : 1) * diffSpec.scoreMult),
    damageToHouse: spec.damage + (isArmored ? 1 : 0),
    isChildSpawn,
    sneakPhase: phaseRand() * Math.PI * 2,
    isHidden: isCloaked,
    isArmored,
    armorIntact: isArmored,
    isCloaked,
    scale: spec.scale,
  } as unknown as GhostInstance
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
  const has = (t: GhostType) => queue.some((q) => q.type === t)
  const [hasDread, hasBoss, hasShip] = [has('dreadnought'), has('boss'), has('ship')]
  const rules: [boolean, string][] = [
    [hasDread && hasBoss, 'DREADNOUGHT & SOVEREIGN ARMADA!'],
    [hasDread, 'CRIMSON DREADNOUGHT INCOMING!'],
    [has('wraith_knight'), 'PHANTOM STEED CAVALRY — NEED STEALTH SIGHT!'],
    [hasShip && hasBoss, 'GHOST SHIP & BOSS FLEET!'],
    [hasShip, 'GHOST SHIP INCOMING!'],
    [hasBoss, 'GHOST KING APPROACHING!'],
    [has('porcelain'), 'PORCELAIN GOLEMS — MELT THEIR SHELLS!'],
    [has('ember') && has('frost'), 'EMBER & FROST IMMUNITY WAVE!'],
    [queue.some((q) => q.cloaked) && queue.some((q) => q.armored), 'CLOAKED & ARMORED ASSAULT!'],
    [has('regen'), 'HEART GHOSTS REGENERATE — BURST THEM!'],
    [has('iron'), 'IRON GHOSTS — USE FLAME, LANTERN OR ACID!'],
  ]
  return rules.find(([cond]) => cond)?.[1] ?? 'DEFEND YOUR HOUSE'
}

export function computeNextWaveBanner(
  nextRoundNum: number,
  queue: readonly SpawnQueueEntry[],
): RoundBannerInfo {
  const has = (t: GhostType) => queue.some((q) => q.type === t)
  const [hasBoss, hasDread, hasShip] = [has('boss'), has('dreadnought'), has('ship')]
  const title =
    (nextRoundNum === CENTURY_MILESTONE_ROUND && 'ROUND 100 — CENTURY RECKONING') ||
    (nextRoundNum === 6 && 'ROUND 6 — THE HAUNTING SURGES') ||
    `ROUND ${nextRoundNum}`
  const bossType =
    (hasBoss && 'boss') || (hasDread && 'dreadnought') || (hasShip && 'ship') || undefined
  return {
    title,
    subtitle: getWaveSubtitle(nextRoundNum, queue),
    isBoss: Boolean(bossType),
    ...(bossType ? { bossType } : {}),
  }
}

export function computeBossHud(ghosts: readonly GhostInstance[]): HudSnapshot['bossHud'] {
  let [bossHp, bossMaxHp, bossCount, hasKingBoss, hasDreadnought] = [0, 0, 0, false, false]
  for (const g of ghosts) {
    if (g.type === 'boss' || g.type === 'dreadnought' || g.type === 'ship') {
      bossHp += Math.max(0, g.hp)
      bossMaxHp += g.maxHp
      bossCount += 1
      hasKingBoss ||= g.type === 'boss'
      hasDreadnought ||= g.type === 'dreadnought'
    }
  }
  if (bossCount === 0) {
    return null
  }
  const pick = (t: GhostType, s: string, p: string): [GhostType, string] => [
    t,
    bossCount > 1 ? `${p} (x${bossCount})` : s,
  ]
  const [iconType, label] =
    (hasKingBoss && pick('boss', 'Ghost Boss', 'Sovereign Armada')) ||
    (hasDreadnought && pick('dreadnought', 'Crimson Dreadnought', 'Dreadnought Fleet')) ||
    pick('ship', 'Ghost Ship', 'Ghost Ships')
  return { hp: Math.ceil(bossHp), maxHp: Math.max(1, bossMaxHp), count: bossCount, label, iconType }
}

/** Sends a live ghost back to its gate. It keeps its health and armor. */
export function restartGhostPath(ghost: GhostInstance, mapDef: HouseMapDef): void {
  const [x, z] = mapDef.paths[ghost.pathIndex]?.[0] ?? [0, 0]
  Object.assign(ghost, { x, y: 0, z, waypointIndex: 1, progress: 0 })
}

/** Advances a ghost along its polyline path and updates yaw + overpass elevation. Returns true if it reached the house. */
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
    const [dx, dz] = [wp[0] - ghost.x, wp[1] - ghost.z]
    const dist = Math.hypot(dx, dz)
    if (dist <= moveDist + 0.05) {
      ;[ghost.x, ghost.z, ghost.waypointIndex, ghost.progress] = [
        wp[0],
        wp[1],
        ghost.waypointIndex + 1,
        ghost.progress + dist,
      ]
    } else if (dist > 0.0001) {
      ghost.x += (dx / dist) * moveDist
      ghost.z += (dz / dist) * moveDist
      ghost.progress += moveDist
      const diff =
        ((((Math.atan2(dx, dz) + Math.PI - ghost.yaw + Math.PI) % (Math.PI * 2)) + Math.PI * 2) %
          (Math.PI * 2)) -
        Math.PI
      ghost.yaw += Math.max(-8 * dt, Math.min(8 * dt, diff))
    }
  }
  if (ghost.waypointIndex >= path.length) {
    return true
  }
  ghost.y = getPathElevationAt(mapDef, ghost.pathIndex, Math.max(0, ghost.waypointIndex - 1), {
    x: ghost.x,
    z: ghost.z,
  })
  return false
}
