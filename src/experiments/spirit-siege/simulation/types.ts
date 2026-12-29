import type {
  CalloutKind,
  DailyGoalKind,
  DailyTwistId,
  DifficultyId,
  GhostInstance,
  GhostType,
  HomeUpgradesState,
  HouseMapDef,
  PerkId,
  PlacedTower,
  RoundBannerInfo,
  ScreenFlashKind,
  StageWinReward,
  TowerBranch,
  TowerType,
} from '../types.ts'

export const MAX_PROJECTILES = 96
/** A hit makes a ghost flash, then the flash rests for this long, or steady fire never lets it end. */
export const HIT_REST = 0.36
export const MAX_PARTICLES = 360
export const MAX_BEAMS = 64
export const MAX_RINGS = 32
export const MAX_SOULS = 14
export const SOUL_LIFE = 0.62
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
  prevX: number
  prevY: number
  prevZ: number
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
  prevX: number
  prevY: number
  prevZ: number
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

/** A banished ghost's soul, rising and thinning to nothing. */
export interface SoulItem {
  active: boolean
  x: number
  y: number
  z: number
  yaw: number
  scale: number
  life: number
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
  nextTowerId: number
  nextCalloutId: number
  rngState: number
  simAccumulator: number
  elapsedSimTime: number
  towerShotCounts: Record<string, number>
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
  souls: SoulItem[]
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
  continued: boolean
  graceTimer: number
  perkDraftWavesDone: Set<number>
  seenGhosts: Set<GhostType>
  lastWaveGhostsTotal: number
  totalGhostsStopped: number
  totalCombosTriggered: number
  powersUsedCount: number
  wavesCleared: number
  hitStopTimer: number
}

export interface SimContext {
  readonly mapDef: HouseMapDef
  readonly dailyTwist: DailyTwistId
  readonly difficulty: DifficultyId
  readonly isDailyMode: boolean
  readonly assistOn: boolean
  readonly homeUpgrades: HomeUpgradesState
  readonly centuryCrownUnlocked: boolean
  readonly selectedPadId: string | null
  readonly selectedTowerId: string | null
  readonly activePowerMode: 'none' | 'shock_bell'
}

export type SimAudioCue =
  | { kind: 'crisp_click' }
  | { kind: 'error_buzz' }
  | { kind: 'tower_build'; towerType: TowerType }
  | { kind: 'tower_upgrade'; level: number }
  | { kind: 'tower_sell' }
  | { kind: 'sun_cast' }
  | { kind: 'fire_cast'; level: number }
  | { kind: 'alch_splash'; level: number }
  | { kind: 'zap_arc'; chains: number }
  | { kind: 'ice_chime'; level: number }
  | { kind: 'sniper_crack'; level: number }
  | { kind: 'hit_impact'; towerType: TowerType; blocked: boolean }
  | { kind: 'sword_clash' }
  | { kind: 'ghost_banish'; isGiant: boolean; ghostType: GhostType }
  | { kind: 'boss_roar' }
  | { kind: 'wave_horn' }
  | { kind: 'wave_clear' }
  | { kind: 'house_alarm' }
  | { kind: 'shock_bell' }
  | { kind: 'speed_boost' }
  | { kind: 'perk_pick' }
  | { kind: 'golden_wisp' }
  | { kind: 'powerup_chime' }
  | { kind: 'coin_pickup' }
  | { kind: 'ice_break_combo'; streak: number }
  | { kind: 'shock_chain_combo'; streak: number }

export type SimHapticCue =
  | { kind: 'tap' }
  | { kind: 'tick' }
  | { kind: 'error' }
  | { kind: 'build' }
  | { kind: 'upgrade'; level?: number }
  | { kind: 'sell' }
  | { kind: 'power' }
  | { kind: 'wave_start' }
  | { kind: 'wave_clear' }
  | { kind: 'house_hit' }
  | { kind: 'boss_spawn' }
  | { kind: 'boss_kill' }
  | { kind: 'pop'; streak: number }
  | { kind: 'combo'; streak: number }
  | { kind: 'jackpot' }

export type SimEvent =
  | { type: 'audio'; cue: SimAudioCue }
  | { type: 'haptic'; cue: SimHapticCue }
  | { type: 'light_flash'; args: readonly [number, number, number, string, number?, number?] }
  | { type: 'screen_flash'; kind: ScreenFlashKind }
  | { type: 'cam_shake'; minShake: number }
  | { type: 'goal_progress'; kind: DailyGoalKind; amount: number }
  | { type: 'discover_ghost'; ghostType: GhostType }
  | { type: 'discover_combo'; combo: string }
  | { type: 'score_delta'; delta: number }
  | { type: 'bonus_gems'; gems: number }
  | { type: 'round_banner'; banner: RoundBannerInfo }
  | { type: 'perk_draft'; choices: PerkId[] }
  | { type: 'century_reached' }
  | { type: 'stage_win'; reward: StageWinReward; finalScoreDelta: number; isFinal: boolean }
  | { type: 'stage_lose'; finalScoreDelta: number }
  | { type: 'house_hit'; ratio: number }
  | { type: 'sync_towers' }
  | { type: 'sync_ghost_meta' }
  | { type: 'sync_callouts' }
  | { type: 'sync_hud' }
  | { type: 'wave_active'; active: boolean }
  | { type: 'boost_visual'; active: boolean }
  | { type: 'wisp_visible'; visible: boolean }
  | { type: 'power_mode'; mode: 'none' | 'shock_bell' }
  | { type: 'select_pad'; padId: string | null }
  | { type: 'select_tower'; towerId: string | null }
  | { type: 'tower_anim'; towerId: string; aimYaw: number; recoil?: number; shotCount?: number }
  | { type: 'tower_anim_delete'; towerId: string }

export interface GameControlApi {
  buildTower: (padId: string, type: TowerType) => boolean
  upgradeTower: (towerId: string, branch?: TowerBranch) => boolean
  sellTower: (towerId: string) => void
  cycleTargetRule: (towerId: string) => void
  sendNextWave: () => void
  toggleSpeed: () => void
  toggleAutoNextWave: () => void
  enterEndlessMode: () => void
  continueRun: () => boolean
  activateShockBellMode: () => void
  castSpeedBoost: () => void
  applyPerk: (perk: PerkId) => void
  selectPad: (padId: string | null) => void
  clearSelection: () => void
  adjustZoom: (delta: number) => void
  grantBonusCoins: (amount: number, callout?: string) => void
}
