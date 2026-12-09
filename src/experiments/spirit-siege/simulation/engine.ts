import { getConfig } from '../config/rules.ts'
import type { GhostType, TowerBranch } from '../types.ts'
import {
  type AcidPoolItem,
  type BeamItem,
  MAX_BEAMS,
  MAX_PARTICLES,
  MAX_POOLS,
  MAX_PROJECTILES,
  MAX_RINGS,
  type ParticleItem,
  type ProjectileItem,
  type ShockRingItem,
  type SimulationState,
} from './types.ts'

function createProjectileSlot(): ProjectileItem {
  return {
    active: false,
    mode: 'linear',
    towerId: '',
    type: 'fire',
    branch: 'none',
    sx: 0,
    sy: 2,
    sz: 0,
    x: 0,
    y: -50,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    tx: 0,
    ty: 1,
    tz: 0,
    t: 0,
    duration: 0.3,
    arcHeight: 1.4,
    maxDist: 8,
    traveled: 0,
    pierceLeft: 1,
    hitIds: new Set<number>(),
    alchCoated: false,
    alchArmorPierce: false,
    trailTimer: 0,
    targetId: -1,
    speed: 15,
    damage: 10,
    towerLevel: 1,
    splashRadius: 0,
    color: '#fb923c',
    coreColor: '#fef9c3',
    size: 0.32,
  }
}

function createAcidPoolSlot(): AcidPoolItem {
  return {
    active: false,
    towerId: '',
    branch: 'none',
    towerLevel: 1,
    x: 0,
    z: 0,
    radius: 1.9,
    dps: 14,
    life: 0,
    maxLife: 4.2,
    tickTimer: 0,
    color: '#34d399',
  }
}

function createParticleSlot(): ParticleItem {
  return {
    active: false,
    x: 0,
    y: -50,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 0.5,
    size: 0.14,
    color: '#ffffff',
  }
}

function createBeamSlot(): BeamItem {
  return {
    active: false,
    ax: 0,
    ay: 0,
    az: 0,
    bx: 0,
    by: 0,
    bz: 0,
    life: 0,
    maxLife: 0.14,
    color: '#c084fc',
  }
}

function createRingSlot(): ShockRingItem {
  return {
    active: false,
    x: 0,
    z: 0,
    radius: 0.2,
    maxRadius: 3.0,
    life: 0,
    maxLife: 0.4,
    color: '#fde047',
  }
}

/** Allocates a fresh zero-GC simulation pool state for a match. */
export function createInitialSimulationState(
  initialCoins: number,
  initialMaxHp: number,
  startEndless: boolean,
): SimulationState {
  return {
    coins: initialCoins,
    houseHealth: initialMaxHp,
    maxHouseHealth: initialMaxHp,
    wave: 0,
    isEndless: startEndless,
    autoNextWave: getConfig('autoStartWaves'),
    waveActive: false,
    waveCountdown: 0,
    speedMult: 1,
    shockCooldown: 0,
    boostCooldown: 0,
    boostActiveTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    nextGhostId: 1,
    nextCalloutId: 1,
    ghosts: [],
    towers: [],
    perks: [],
    projectiles: Array.from({ length: MAX_PROJECTILES }, createProjectileSlot),
    pools: Array.from({ length: MAX_POOLS }, createAcidPoolSlot),
    comboStreak: 0,
    comboStreakTimer: 0,
    goldenWisp: {
      active: false,
      x: -14,
      z: 0,
      vx: 3.4,
      vz: 0,
      phase: 0,
      life: 0,
      lastSpawnWave: 0,
    },
    particles: Array.from({ length: MAX_PARTICLES }, createParticleSlot),
    beams: Array.from({ length: MAX_BEAMS }, createBeamSlot),
    rings: Array.from({ length: MAX_RINGS }, createRingSlot),
    callouts: [],
    hudSyncTimer: 0,
    metaSyncTimer: 0,
    metaPending: false,
    pendingScore: 0,
    stageEnded: false,
    perkDraftWavesDone: new Set<number>(),
    seenGhosts: new Set<GhostType>(),
    lastWaveGhostsTotal: 0,
    totalGhostsStopped: 0,
    totalCombosTriggered: 0,
    powersUsedCount: 0,
    wavesCleared: 0,
    hitStopTimer: 0,
  }
}

export function allocateProjectile(projectiles: readonly ProjectileItem[]): ProjectileItem | null {
  for (const p of projectiles) {
    if (!p.active) {
      return p
    }
  }
  return null
}

export interface BurstParticlesParams {
  x: number
  y: number
  z: number
  color: string
  count?: number
  speed?: number
}

export function spawnBurstParticlesInPool(
  particles: readonly ParticleItem[],
  params: BurstParticlesParams,
): void {
  const count = params.count ?? 8
  const speed = params.speed ?? 3.2
  let spawned = 0
  for (const p of particles) {
    if (spawned >= count) {
      break
    }
    if (!p.active) {
      p.active = true
      p.x = params.x
      p.y = params.y
      p.z = params.z
      const a = Math.random() * Math.PI * 2
      const sp = (0.35 + Math.random() * 0.65) * speed
      p.vx = Math.cos(a) * sp
      p.vy = 1.6 + Math.random() * 2.8
      p.vz = Math.sin(a) * sp
      p.life = 0.35 + Math.random() * 0.35
      p.maxLife = p.life
      p.size = 0.12 + Math.random() * 0.12
      p.color = params.color
      spawned++
    }
  }
}

export interface MuzzleParticlesParams {
  x: number
  y: number
  z: number
  dirX: number
  dirY: number
  dirZ: number
  color: string
  count?: number
  speed?: number
}

export function spawnMuzzleParticlesInPool(
  particles: readonly ParticleItem[],
  params: MuzzleParticlesParams,
): void {
  const count = params.count ?? 5
  const speed = params.speed ?? 3.6
  const len = Math.max(0.001, Math.hypot(params.dirX, params.dirY, params.dirZ))
  const nx = params.dirX / len
  const ny = params.dirY / len
  const nz = params.dirZ / len
  let spawned = 0
  for (const p of particles) {
    if (spawned >= count) {
      break
    }
    if (!p.active) {
      p.active = true
      p.x = params.x
      p.y = params.y
      p.z = params.z
      const sp = (0.55 + Math.random() * 0.55) * speed
      p.vx = (nx + (Math.random() - 0.5) * 0.45) * sp
      p.vy = (ny + (Math.random() - 0.3) * 0.45) * sp + 0.6
      p.vz = (nz + (Math.random() - 0.5) * 0.45) * sp
      p.life = 0.18 + Math.random() * 0.18
      p.maxLife = p.life
      p.size = 0.1 + Math.random() * 0.08
      p.color = params.color
      spawned++
    }
  }
}

export interface BeamSegmentParams {
  ax: number
  ay: number
  az: number
  bx: number
  by: number
  bz: number
  color: string
}

export function spawnBeamInPool(beams: readonly BeamItem[], params: BeamSegmentParams): void {
  const segs = 3
  let px = params.ax
  let py = params.ay
  let pz = params.az
  for (let sIdx = 1; sIdx <= segs; sIdx++) {
    const frac = sIdx / segs
    const isLast = sIdx === segs
    const jitter = isLast ? 0 : 0.42
    const nx = params.ax + (params.bx - params.ax) * frac + (Math.random() - 0.5) * jitter
    const ny =
      params.ay +
      (params.by - params.ay) * frac +
      (isLast ? 0 : 0.25 + (Math.random() - 0.5) * 0.35)
    const nz = params.az + (params.bz - params.az) * frac + (Math.random() - 0.5) * jitter

    for (const beam of beams) {
      if (!beam.active) {
        beam.active = true
        beam.ax = px
        beam.ay = py
        beam.az = pz
        beam.bx = nx
        beam.by = ny
        beam.bz = nz
        beam.life = 0.2
        beam.maxLife = 0.2
        beam.color = sIdx === 2 ? '#ffffff' : params.color
        break
      }
    }
    px = nx
    py = ny
    pz = nz
  }
}

export interface ShockRingParams {
  x: number
  z: number
  maxRadius: number
  color: string
}

export function spawnShockRingInPool(
  rings: readonly ShockRingItem[],
  params: ShockRingParams,
): void {
  for (const ring of rings) {
    if (!ring.active) {
      ring.active = true
      ring.x = params.x
      ring.z = params.z
      ring.radius = 0.3
      ring.maxRadius = params.maxRadius
      ring.life = 0.42
      ring.maxLife = 0.42
      ring.color = params.color
      break
    }
  }
}

export interface AcidPoolParams {
  x: number
  z: number
  radius: number
  dps: number
  duration: number
  towerId: string
  branch: TowerBranch
  towerLevel: number
  color: string
}

export function spawnAcidPoolInPool(pools: readonly AcidPoolItem[], params: AcidPoolParams): void {
  let targetIdx = pools.findIndex((item) => !item.active)
  if (targetIdx === -1) {
    let minLife = Number.POSITIVE_INFINITY
    for (let i = 0; i < pools.length; i++) {
      if (pools[i].life < minLife) {
        minLife = pools[i].life
        targetIdx = i
      }
    }
  }
  const pl = pools[Math.max(0, targetIdx)]
  pl.active = true
  pl.towerId = params.towerId
  pl.branch = params.branch
  pl.towerLevel = params.towerLevel
  pl.x = params.x
  pl.z = params.z
  pl.radius = params.radius
  pl.dps = params.dps
  pl.life = params.duration
  pl.maxLife = params.duration
  pl.tickTimer = 0.1
  pl.color = params.color
}

export function stepParticles(
  particles: readonly ParticleItem[],
  dt: number,
  gravity = 5.8,
): boolean {
  let anyActive = false
  for (const pt of particles) {
    if (!pt.active) {
      continue
    }
    anyActive = true
    pt.life -= dt
    if (pt.life <= 0) {
      pt.active = false
    } else {
      pt.x += pt.vx * dt
      pt.y += pt.vy * dt
      pt.z += pt.vz * dt
      pt.vy -= gravity * dt
    }
  }
  return anyActive
}

export function stepBeams(beams: readonly BeamItem[], dt: number): void {
  for (const b of beams) {
    if (!b.active) {
      continue
    }
    b.life -= dt
    if (b.life <= 0) {
      b.active = false
    }
  }
}

export function stepShockRings(rings: readonly ShockRingItem[], dt: number): void {
  for (const r of rings) {
    if (!r.active) {
      continue
    }
    r.life -= dt
    if (r.life <= 0) {
      r.active = false
    }
  }
}

export function stepArcedProjectilePosition(p: ProjectileItem): void {
  const u = Math.min(1, p.t)
  p.x = p.sx + (p.tx - p.sx) * u
  p.z = p.sz + (p.tz - p.sz) * u
  p.y = p.sy + (p.ty - p.sy) * u + Math.sin(u * Math.PI) * p.arcHeight
}
