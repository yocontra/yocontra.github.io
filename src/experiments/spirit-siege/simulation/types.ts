import type {
  CalloutKind,
  GhostInstance,
  GhostType,
  PerkId,
  PlacedTower,
  TowerBranch,
  TowerType,
} from '../types.ts'

export const MAX_PROJECTILES = 96
export const MAX_PARTICLES = 360
export const MAX_BEAMS = 64
export const MAX_RINGS = 32
export const MAX_POOLS = 12

export interface ProjectileItem {
  active: boolean
  mode: 'linear' | 'arced'
  towerId: string
  type: TowerType
  branch: TowerBranch
  sx: number
  sy: number
  sz: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  tx: number
  ty: number
  tz: number
  t: number
  duration: number
  arcHeight: number
  maxDist: number
  traveled: number
  pierceLeft: number
  hitIds: Set<number>
  alchCoated: boolean
  alchArmorPierce: boolean
  trailTimer: number
  targetId: number
  speed: number
  damage: number
  towerLevel: number
  splashRadius: number
  color: string
  coreColor: string
  size: number
}

export interface AcidPoolItem {
  active: boolean
  towerId: string
  branch: TowerBranch
  towerLevel: number
  x: number
  z: number
  radius: number
  dps: number
  life: number
  maxLife: number
  tickTimer: number
  color: string
}

export interface ParticleItem {
  active: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  maxLife: number
  size: number
  color: string
}

export interface BeamItem {
  active: boolean
  ax: number
  ay: number
  az: number
  bx: number
  by: number
  bz: number
  life: number
  maxLife: number
  color: string
}

export interface ShockRingItem {
  active: boolean
  x: number
  z: number
  radius: number
  maxRadius: number
  life: number
  maxLife: number
  color: string
}

export interface SpawnQueueEntry {
  type: GhostType
  delay: number
  pathIndex: number
  armored?: boolean
  cloaked?: boolean
}

export interface GoldenWispState {
  active: boolean
  x: number
  z: number
  vx: number
  vz: number
  phase: number
  life: number
  lastSpawnWave: number
}

export interface SimulationState {
  coins: number
  houseHealth: number
  maxHouseHealth: number
  wave: number
  isEndless: boolean
  autoNextWave: boolean
  waveActive: boolean
  waveCountdown: number
  speedMult: 1 | 2 | 3
  shockCooldown: number
  boostCooldown: number
  boostActiveTimer: number
  spawnQueue: SpawnQueueEntry[]
  spawnTimer: number
  nextGhostId: number
  nextCalloutId: number
  ghosts: GhostInstance[]
  towers: PlacedTower[]
  perks: PerkId[]
  projectiles: ProjectileItem[]
  pools: AcidPoolItem[]
  comboStreak: number
  comboStreakTimer: number
  goldenWisp: GoldenWispState
  particles: ParticleItem[]
  beams: BeamItem[]
  rings: ShockRingItem[]
  callouts: {
    id: number
    text: string
    color: string
    kind?: CalloutKind
    x: number
    y: number
    z: number
    life: number
  }[]
  hudSyncTimer: number
  metaSyncTimer: number
  metaPending: boolean
  pendingScore: number
  stageEnded: boolean
  perkDraftWavesDone: Set<number>
  seenGhosts: Set<GhostType>
  lastWaveGhostsTotal: number
  totalGhostsStopped: number
  totalCombosTriggered: number
  powersUsedCount: number
  wavesCleared: number
  hitStopTimer: number
}

export interface GameControlApi {
  buildTower: (padId: string, type: TowerType) => boolean
  upgradeTower: (towerId: string, branch?: TowerBranch) => boolean
  sellTower: (towerId: string) => void
  cycleTargetRule: (towerId: string) => void
  sendNextWave: () => void
  toggleSpeed: () => void
  toggleAutoNextWave: () => void
  enterEndlessMode: () => void
  activateShockBellMode: () => void
  castSpeedBoost: () => void
  applyPerk: (perk: PerkId) => void
  selectPad: (padId: string | null) => void
  clearSelection: () => void
  adjustZoom: (delta: number) => void
  grantBonusCoins: (amount: number, callout?: string) => void
}
