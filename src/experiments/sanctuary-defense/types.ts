/** 3D Vector. */
export interface Vec3 {
  x: number
  y: number
  z: number
}

/** 3D Position as a tuple. */
export type Position3D = [number, number, number]

/** Represents an object in the 3D scene. */
export interface Entity3D {
  id: string | number
  type?: string
  position: Vec3 | Position3D
  rotation?: Vec3 | Position3D
  scale?: Vec3 | Position3D
  velocity?: Vec3
  active?: boolean
}

/** Represents a particle in a particle system. */
export interface Particle {
  id: string | number
  position: Vec3 | Position3D
  velocity?: Vec3 | Position3D
  life: number
  maxLife: number
  color?: string
  size?: number
}

export type TowerType = 'fire' | 'ice' | 'zap' | 'sun' | 'sniper' | 'alch'

export type TowerLevel = 1 | 2 | 3 | 4 | 5

export type TowerBranch =
  | 'none'
  | 'big_flame'
  | 'coin_flame'
  | 'deep_freeze'
  | 'weak_ice'
  | 'multi_zap'
  | 'boss_beam'
  | 'mega_blast'
  | 'team_light'
  | 'rapid_shot'
  | 'heavy_cripple'
  | 'acid_melt'
  | 'war_brew'

export type TargetRule = 'first' | 'last' | 'close' | 'strong'

export type GhostType =
  | 'fast'
  | 'lantern'
  | 'ember'
  | 'frost'
  | 'iron'
  | 'regen'
  | 'sneaky'
  | 'split'
  | 'heavy'
  | 'porcelain'
  | 'wraith_knight'
  | 'ship'
  | 'dreadnought'
  | 'boss'

export type DifficultyId = 'normal' | 'hard' | 'nightmare'

export type OnboardingStep =
  | 'pick_tower'
  | 'place_tower'
  | 'send_wave'
  | 'combat_tip'
  | 'upgrade_tower'
  | 'complete'

export type MapBiome = 'moonlit' | 'autumn' | 'winter' | 'marsh' | 'crimson' | 'crypt'

export type MapTier = 'beginner' | 'intermediate' | 'advanced' | 'expert'

export type ActiveSubModal = 'none' | 'maps' | 'upgrades' | 'goals' | 'guide'

export type ScreenFlashKind = 'damage' | 'power' | 'combo'

export interface WaterRect {
  c1: number
  r1: number
  c2: number
  r2: number
}

export type DailyTwistId = 'none' | 'fast_ghosts' | 'foggy_night' | 'double_boss'

export type PerkId =
  | 'longer_range'
  | 'wave_coins'
  | 'stronger_ice'
  | 'hot_sparks'
  | 'fast_recharge'
  | 'house_repair'

export type HomeUpgradeId = 'porch_lamps' | 'sturdy_roof' | 'bright_windows' | 'lucky_bells'

export type DailyGoalKind =
  | 'stop_ghosts'
  | 'trigger_combos'
  | 'upgrade_l3'
  | 'use_powers'
  | 'early_wave'

export interface DailyGoal {
  id: string
  kind: DailyGoalKind
  label: string
  target: number
  progress: number
  rewardGems: number
  claimed: boolean
}

export interface HomeUpgradesState {
  porch_lamps: number
  sturdy_roof: number
  bright_windows: number
  lucky_bells: number
}

export interface PlacedTower {
  id: string
  padId: string
  type: TowerType
  level: TowerLevel
  branch: TowerBranch
  targetRule: TargetRule
  position: Position3D
  totalSpent: number
  pops: number
  cooldown: number
  recoil: number
  aimYaw: number
}

export interface TowerEffectiveStats {
  dmg: number
  range: number
  fireRate: number
  splash: number
  chainCount: number
  alchCoated: boolean
  alchArmorPierce: boolean
}

export interface TowerUpgradePreview {
  key: string
  towerId: string
  towerType: TowerType
  branch?: TowerBranch
  name: string
  nextLevel: number
  desc: string
  cost: number
  accentColor: string
}

export interface RoundBannerInfo {
  title: string
  subtitle: string
  isBoss: boolean
  bossType?: 'boss' | 'ship' | 'dreadnought'
}

export interface StageWinReward {
  stars: number
  gemsEarned: number
  isDaily: boolean
  level: number
}

export interface GhostMetaItem {
  id: number
  type: GhostType
  isChilled: boolean
  isFrozen: boolean
  isBurning: boolean
  isAcid: boolean
  isWeak: boolean
  isHidden: boolean
  isArmored: boolean
  isHitFlash: boolean
  hpBucket: number
}

export interface GhostInstance {
  id: number
  type: GhostType
  pathIndex: number
  waypointIndex: number
  progress: number
  x: number
  y: number
  z: number
  yaw: number
  hp: number
  maxHp: number
  speed: number
  reward: number
  scoreValue: number
  damageToHouse: number
  chillTimer: number
  freezeTimer: number
  weakTimer: number
  burnTimer: number
  burnDps: number
  burnSourceTowerId?: string
  burnFromCoinFlame?: boolean
  burnCoinFlameLevel?: number
  acidTimer: number
  acidDps: number
  acidSourceTowerId?: string
  isChildSpawn: boolean
  sneakPhase: number
  isHidden: boolean
  isArmored: boolean
  armorIntact: boolean
  isCloaked: boolean
  regenDelayTimer: number
  hitFlash: number
  bossRallyTimer: number
  scale: number
}

export type TileKind = 'open' | 'path' | 'house' | 'gate' | 'prop' | 'water'

export type MapLandmarkKind = 'fountain' | 'crypt' | 'tree' | 'grave' | 'rock' | 'lamp' | 'hedge'

export interface MapPropPlacement {
  col: number
  row: number
  x: number
  z: number
  kind: MapLandmarkKind
  rotY: number
  scale: number
  variant: number
}

export interface MapBridgeDef {
  x: number
  z: number
  rotY: number
}

/**
 * Elevated 3D Overpass Viaduct Bridge where an upper path segment cleanly crosses
 * OVER a lower ground-level path segment (with stone arch + ramps + ghosts climbing up/over).
 */
export interface OverpassDef {
  /** World center [x, z] of the bridge deck tile (must sit on grid center). */
  x: number
  z: number
  /** Direction of the UPPER bridge deck: 'ns' runs along Z (north-south), 'ew' runs along X (east-west). */
  axis: 'ns' | 'ew'
  /** Deck height above ground (default 2.15 units so lower ghosts pass cleanly underneath). */
  height: number
  /** Which pathIndex uses the upper deck (all other segments at [x,z] stay on ground y=0). */
  upperPathIndex: number
  /** Which segment index (i -> i+1) of upperPathIndex is elevated over the bridge. */
  upperSegmentIndex: number
}

export interface MapTileLayout {
  tileSize: number
  minCol: number
  maxCol: number
  minRow: number
  maxRow: number
  tiles: Map<string, { col: number; row: number; x: number; z: number; kind: TileKind }>
  openTiles: { id: string; col: number; row: number; x: number; z: number }[]
  props: MapPropPlacement[]
  waterTiles: { x: number; z: number }[]
  bridges: MapBridgeDef[]
  overpasses: OverpassDef[]
}

export interface WaveSpawnGroup {
  type: GhostType
  count: number
  interval: number
  pathIndex?: number
  armored?: boolean
  cloaked?: boolean
}

export interface WaveDef {
  groups: WaveSpawnGroup[]
  clearBonus: number
}

export interface HouseMapDef {
  level: number
  name: string
  subtitle: string
  tacticalNote: string
  biome: MapBiome
  tier: MapTier
  seed: number
  housePos: Position3D
  houseRotY: number
  houseStyle: 'hill' | 'twin' | 'courtyard'
  paths: [number, number][][]
  overpasses?: OverpassDef[]
  landmarks: { col: number; row: number; kind: MapLandmarkKind }[]
  waterRects?: WaterRect[]
  waves: WaveDef[]
}

export interface ComboCallout {
  id: number
  text: string
  color: string
  x: number
  y: number
  z: number
  life: number
}

export interface RunStatsSummary {
  ghostsStopped: number
  combosTriggered: number
  mvpTower: { type: TowerType; name: string; pops: number } | null
}

export interface HudSnapshot {
  coins: number
  houseHealth: number
  maxHouseHealth: number
  wave: number
  totalWaves: number
  isEndless: boolean
  autoNextWave: boolean
  waveActive: boolean
  ghostsRemaining: number
  speedMult: 1 | 2 | 3
  shockCooldown: number
  shockMaxCooldown: number
  boostCooldown: number
  boostMaxCooldown: number
  boostActiveTimer: number
  selectedPadId: string | null
  selectedTower: PlacedTower | null
  activePowerMode: 'none' | 'shock_bell'
  nextWavePreview: { type: GhostType; count: number }[]
  canCallWaveEarly: boolean
  earlyWaveBonus: number
  activePerks: PerkId[]
  waveCountdown: number
  comboStreak: number
  goldenWispActive: boolean
  difficulty: DifficultyId
  waveTotalGhosts: number
  bossHud: { hp: number; maxHp: number; count: number; label: string; iconType: GhostType } | null
  selectedTowerStats: { dmg: number; range: number; fireRate: number } | null
  runStats: RunStatsSummary
  towerCount: number
  maxTowerLevel: number
  powersUsedCount: number
  wavesCleared: number
}

export interface TouchState {
  stickX: number
  stickY: number
  stickActive: boolean
  held: Record<string, boolean>
  taps: Record<string, number>
  usingTouch: boolean
}
