import { getConfig } from '../config/rules.ts'
import type { GhostInstance, GhostType, TowerBranch } from '../types.ts'
import {
  type AcidPoolItem,
  type BeamItem,
  MAX_BEAMS,
  MAX_PARTICLES,
  MAX_POOLS,
  MAX_PROJECTILES,
  MAX_RINGS,
  MAX_SOULS,
  type ParticleItem,
  type ProjectileItem,
  type ShockRingItem,
  type SimulationState,
  SOUL_LIFE,
  type SoulItem,
} from './types.ts'

const zeros = (keys: string) => Object.fromEntries(keys.split(' ').map((k) => [k, 0]))
const mkProj = (): ProjectileItem =>
  ({
    ...zeros('sx sz x z prevX prevY prevZ vx vy vz tx tz t traveled targetId splashRadius'),
    active: false,
    mode: 'linear',
    towerId: '',
    type: 'fire',
    branch: 'none',
    sy: 2,
    y: -50,
    ty: 1,
    duration: 0.3,
    arcHeight: 1.4,
    maxDist: 8,
    pierceLeft: 1,
    hitIds: new Set<number>(),
    alchCoated: false,
    alchArmorPierce: false,
    trailTimer: 0,
    targetId: -1,
    speed: 15,
    damage: 10,
    towerLevel: 1,
    color: '#fb923c',
    coreColor: '#fef9c3',
    size: 0.32,
  }) as unknown as ProjectileItem
const mkPool = (): AcidPoolItem =>
  ({
    ...zeros('x z life tickTimer'),
    active: false,
    towerId: '',
    branch: 'none',
    towerLevel: 1,
    radius: 1.9,
    dps: 14,
    maxLife: 4.2,
    color: '#34d399',
  }) as unknown as AcidPoolItem
const mkPart = (): ParticleItem =>
  ({
    ...zeros('x z vx vy vz life'),
    active: false,
    y: -50,
    maxLife: 0.5,
    size: 0.14,
    color: '#ffffff',
  }) as unknown as ParticleItem
const mkBeam = (): BeamItem =>
  ({
    ...zeros('ax ay az bx by bz life'),
    active: false,
    maxLife: 0.14,
    color: '#c084fc',
  }) as unknown as BeamItem
const mkSoul = (): SoulItem => ({
  active: false,
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  scale: 1,
  life: 0,
})
const mkRing = (): ShockRingItem =>
  ({
    ...zeros('x z life'),
    active: false,
    radius: 0.2,
    maxRadius: 3,
    maxLife: 0.4,
    color: '#fde047',
  }) as unknown as ShockRingItem

/** Advances the simulation's deterministic mulberry32 PRNG and returns a float in [0, 1). */
export function nextSimRandom(sim: SimulationState): number {
  let state = (sim.rngState + 0x6d_2b_79_f5) | 0
  sim.rngState = state
  state = Math.imul(state ^ (state >>> 15), state | 1)
  state ^= state + Math.imul(state ^ (state >>> 7), state | 61)
  return ((state ^ (state >>> 14)) >>> 0) / 4_294_967_296
}

/** Allocates a fresh zero-GC simulation pool state for a match. */
export function createInitialSimulationState(
  initialCoins: number,
  initialMaxHp: number,
  startEndless: boolean,
  rngSeed = 1337,
): SimulationState {
  return {
    ...zeros(
      'wave waveCountdown shockCooldown boostCooldown boostActiveTimer spawnTimer comboStreak comboStreakTimer hudSyncTimer metaSyncTimer pendingScore lastWaveGhostsTotal totalGhostsStopped totalCombosTriggered powersUsedCount wavesCleared hitStopTimer simAccumulator elapsedSimTime graceTimer',
    ),
    coins: initialCoins,
    houseHealth: initialMaxHp,
    maxHouseHealth: initialMaxHp,
    isEndless: startEndless,
    autoNextWave: getConfig('autoStartWaves'),
    waveActive: false,
    speedMult: 1,
    spawnQueue: [],
    nextGhostId: 1,
    nextTowerId: 1,
    nextCalloutId: 1,
    rngState: rngSeed | 0,
    towerShotCounts: {},
    ghosts: [],
    towers: [],
    perks: [],
    projectiles: Array.from({ length: MAX_PROJECTILES }, mkProj),
    pools: Array.from({ length: MAX_POOLS }, mkPool),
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
    particles: Array.from({ length: MAX_PARTICLES }, mkPart),
    beams: Array.from({ length: MAX_BEAMS }, mkBeam),
    rings: Array.from({ length: MAX_RINGS }, mkRing),
    souls: Array.from({ length: MAX_SOULS }, mkSoul),
    callouts: [],
    metaPending: false,
    stageEnded: false,
    continued: false,
    perkDraftWavesDone: new Set<number>(),
    seenGhosts: new Set<GhostType>(),
  } as unknown as SimulationState
}

export const allocateProjectile = (projectiles: readonly ProjectileItem[]): ProjectileItem | null =>
  projectiles.find((p) => !p.active) ?? null

function fillParticleSlots(
  particles: readonly ParticleItem[],
  count: number,
  init: (p: ParticleItem) => void,
) {
  let spawned = 0
  for (const p of particles) {
    if (spawned >= count) {
      break
    }
    if (!p.active) {
      init(p)
      p.active = true
      p.maxLife = p.life
      spawned++
    }
  }
}

export function spawnBurstInPool(
  particles: readonly ParticleItem[],
  [x, y, z, color, count = 8, speed = 3.2]: readonly [
    number,
    number,
    number,
    string,
    number?,
    number?,
  ],
  rng: () => number = Math.random,
): void {
  fillParticleSlots(particles, count, (pt) => {
    const [a, sp] = [rng() * Math.PI * 2, (0.35 + rng() * 0.65) * speed]
    Object.assign(pt, {
      x,
      y,
      z,
      vx: Math.cos(a) * sp,
      vy: 1.6 + rng() * 2.8,
      vz: Math.sin(a) * sp,
      life: 0.35 + rng() * 0.35,
      size: 0.12 + rng() * 0.12,
      color,
    })
  })
}

type Pt3 = readonly [number, number, number]
type BeamSpec = readonly [...Pt3, ...Pt3, string, boolean?]
type PoolSpec = readonly [
  number,
  number,
  number,
  number,
  number,
  string,
  TowerBranch,
  number,
  string,
]

export function spawnMuzzleInPool(
  particles: readonly ParticleItem[],
  [x, y, z]: Pt3,
  [dirX, dirY, dirZ]: Pt3,
  [color, count = 5, speed = 3.6, rng = Math.random]: readonly [
    string,
    number?,
    number?,
    (() => number)?,
  ],
): void {
  const len = Math.max(0.001, Math.hypot(dirX, dirY, dirZ))
  const [nx, ny, nz] = [dirX / len, dirY / len, dirZ / len]
  fillParticleSlots(particles, count, (pt) => {
    const sp = (0.55 + rng() * 0.55) * speed
    Object.assign(pt, {
      x,
      y,
      z,
      vx: (nx + (rng() - 0.5) * 0.45) * sp,
      vy: (ny + (rng() - 0.3) * 0.45) * sp + 0.6,
      vz: (nz + (rng() - 0.5) * 0.45) * sp,
      life: 0.18 + rng() * 0.18,
      size: 0.1 + rng() * 0.08,
      color,
    })
  })
}

export function spawnBeamInPool(
  beams: readonly BeamItem[],
  [ax, ay, az, bx, by, bz, color, straight = false]: BeamSpec,
  rng: () => number = Math.random,
): void {
  if (straight) {
    const beam = beams.find((b) => !b.active)
    if (beam) {
      Object.assign(beam, {
        active: true,
        ax,
        ay,
        az,
        bx,
        by,
        bz,
        life: 0.24,
        maxLife: 0.24,
        color,
      })
    }
    return
  }
  const segCount = 5
  let [px, py, pz] = [ax, ay, az]
  for (let sIdx = 1; sIdx <= segCount; sIdx++) {
    const [frac, isLast] = [sIdx / segCount, sIdx === segCount]
    const jitter = isLast ? 0 : 0.46
    const [nx, ny, nz] = [
      ax + (bx - ax) * frac + (rng() - 0.5) * jitter,
      ay + (by - ay) * frac + (isLast ? 0 : 0.22 + (rng() - 0.5) * 0.36),
      az + (bz - az) * frac + (rng() - 0.5) * jitter,
    ]
    const beam = beams.find((b) => !b.active)
    if (beam) {
      const col = sIdx === 2 || sIdx === 4 ? '#ffffff' : color
      Object.assign(beam, {
        active: true,
        ax: px,
        ay: py,
        az: pz,
        bx: nx,
        by: ny,
        bz: nz,
        life: 0.22,
        maxLife: 0.22,
        color: col,
      })
    }
    ;[px, py, pz] = [nx, ny, nz]
  }
}

export function releaseSoulInPool(souls: readonly SoulItem[], g: GhostInstance): void {
  const soul = souls.find((s) => !s.active)
  if (soul) {
    const isGiant = g.type === 'boss' || g.type === 'ship' || g.type === 'dreadnought'
    Object.assign(soul, {
      active: true,
      x: g.x,
      y: g.y,
      z: g.z,
      yaw: g.yaw,
      scale: isGiant ? 1.9 : 1,
      life: SOUL_LIFE,
    })
  }
}

export function spawnRingInPool(
  rings: readonly ShockRingItem[],
  [x, z, maxRadius, color]: readonly [number, number, number, string],
): void {
  const ring = rings.find((r) => !r.active)
  if (ring) {
    Object.assign(ring, {
      active: true,
      x,
      z,
      radius: 0.3,
      maxRadius,
      life: 0.42,
      maxLife: 0.42,
      color,
    })
  }
}

export function spawnPoolInPool(
  pools: readonly AcidPoolItem[],
  [x, z, radius, dps, duration, towerId, branch, towerLevel, color]: PoolSpec,
): void {
  let targetIdx = pools.findIndex((item) => !item.active)
  if (targetIdx === -1) {
    let minLife = Number.POSITIVE_INFINITY
    pools.forEach((item, i) => {
      if (item.life < minLife) {
        minLife = item.life
        targetIdx = i
      }
    })
  }
  const patch = {
    active: true,
    x,
    z,
    radius,
    dps,
    towerId,
    branch,
    towerLevel,
    color,
    life: duration,
    maxLife: duration,
    tickTimer: 0.1,
  }
  const slot = pools[Math.max(0, targetIdx)]
  if (slot) {
    Object.assign(slot, patch)
  }
}

export function stepArcedProjectilePosition(p: ProjectileItem): void {
  const u = Math.min(1, p.t)
  p.x = p.sx + (p.tx - p.sx) * u
  p.z = p.sz + (p.tz - p.sz) * u
  p.y = p.sy + (p.ty - p.sy) * u + Math.sin(u * Math.PI) * p.arcHeight
}
