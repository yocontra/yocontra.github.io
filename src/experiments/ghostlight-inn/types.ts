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
  [key: string]: unknown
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
  [key: string]: unknown
}

export type TeaType = 'amber' | 'moonmint' | 'starberry'

export type KeepsakeType = 'compass' | 'musicbox' | 'locket' | 'watch'

export type GhostArchetypeId =
  | 'gentleman'
  | 'countess'
  | 'sailor'
  | 'bookworm'
  | 'automaton'
  | 'botanist'
  | 'musician'
  | 'chef'
  | 'vip'

export type InnUpgradeId = 'copperKettle' | 'gramophone' | 'spiritCat' | 'chandelier'

/** Multi-tier upgrade levels (0..5) for long-term manor restoration. */
export type InnUpgrades = Record<InnUpgradeId, number>

export type RelicId =
  | 'hearthTongs'
  | 'silverClapper'
  | 'quicksilverVelvet'
  | 'soulSiphon'
  | 'gildedLedger'
  | 'wardAmulet'

export type TrayItem =
  | { kind: 'tea'; tea: TeaType; blessed?: boolean }
  | { kind: 'keepsake'; keepsake: KeepsakeType }

export type HeldItem = { kind: 'none' } | TrayItem

export type ToastTone = 'gold' | 'teal' | 'rose' | 'violet'

export type ContextActionTone = 'idle' | 'gold' | 'teal' | 'rose' | 'violet' | 'emerald'

export type SurgeEventKind = '' | 'starfall' | 'soulfire' | 'phantomRush' | 'mischief'

export type PlayerAnimState = 'idle' | 'walk' | 'run'

export type LedgerTab = 'guests' | 'trophies'

export interface SparkParticle {
  active: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  maxLife: number
  colorHex: string
  size: number
}

export interface BellWaveState {
  active: boolean
  x: number
  z: number
  progress: number
}

export interface EctoplasmSpill {
  id: number
  x: number
  z: number
  radius: number
  age: number
}

export interface BonusShardMote {
  id: number
  x: number
  z: number
  age: number
  value: number
}

export interface WorldPopup {
  id: number
  x: number
  y: number
  z: number
  text: string
  tone: 'gold' | 'teal' | 'rose' | 'violet' | 'emerald'
  life: number
  maxLife: number
}

export interface ServedCupEffect {
  id: number
  tableId: number
  tea: TeaType
  blessed?: boolean
  life: number
  maxLife: number
  fromPos: Position3D
}

export type GhostEntranceStyle = 'rift' | 'doorway'

/**
 * Four distinct paranormal hospitality tasks:
 * - 'tea': Standard 1-step Spirit Offering
 * - 'blessed': Multi-step Ritual (conjure -> bless at Celestial Shrine -> serve)
 * - 'duo': Multi-step Two-Course Ritual (serve two distinct offerings)
 * - 'keepsake': Multi-step Séance Investigation (ring Bell -> retrieve -> reunite)
 */
export type GhostOrderKind = 'tea' | 'blessed' | 'duo' | 'keepsake'

export interface ActiveGhostOrder {
  id: number
  tableId: number
  archetype: GhostArchetypeId
  displayName: string
  bodyColor: string
  accentColor: string
  orderKind: GhostOrderKind
  teaType: TeaType
  secondTeaType?: TeaType
  firstDelivered?: boolean
  secondDelivered?: boolean
  keepsakeType: KeepsakeType
  patience: number
  maxPatience: number
  happyTimer: number
  departTimer: number
  spawnAnim: number
  entranceStyle: GhostEntranceStyle
  hauntTriggered?: boolean
}

export interface HauntedPropState {
  tableId: number
  haunted: boolean
  intensity: number
  calmedFlash: number
  dropAnim: number
}

export interface CaretakerActionAnim {
  kind: 'none' | 'bell' | 'brew' | 'serve' | 'calm'
  time: number
  duration: number
}

export interface SpectralRiftEffect {
  id: number
  x: number
  y: number
  z: number
  yaw: number
  color: string
  kind: 'rift' | 'doorway' | 'ascend' | 'depart'
  age: number
  duration: number
}

export interface HiddenKeepsakeState {
  active: boolean
  alcoveIndex: number
  keepsakeType: KeepsakeType
  revealedTimer: number
  forTableId: number
}

export type ContractKind =
  | 'serve_teas'
  | 'calm_props'
  | 'reunite_keepsakes'
  | 'bless_offerings'
  | 'complete_duos'
  | 'cleanse_ecto'

export interface DailyContract {
  id: ContractKind
  label: string
  target: number
  progress: number
  rewardShards: number
  rewardScore: number
  claimed: boolean
}

export interface DailyHauntProfile {
  dateKey: string
  moonPhaseName: string
  forecastName: string
  forecastBonus: string
  skyTint: string
  shardMultiplier: number
  hauntSpeedScale: number
  vipName: string
  vipColor: string
  vipAccent: string
  vipFavoriteTea: TeaType
  featuredRelic: RelicId
  contracts: DailyContract[]
}

export type GuestbookBonds = Record<GhostArchetypeId, number>

export interface CareerRankTier {
  rank: number
  title: string
  minXp: number
}

export interface CareerRankInfo {
  current: CareerRankTier
  next: CareerRankTier | null
  pct: number
}

export interface CareerStats {
  totalServed: number
  totalBlessed: number
  totalDuos: number
  totalKeepsakes: number
  totalCalmed: number
  totalCleansed: number
  bestStreak: number
  threeStarShifts: number
  xp: number
}

export interface ShiftSummary {
  shift: number
  moonCycle: number
  shiftName: string
  servedCount: number
  blessedCount: number
  duoCount: number
  keepsakesReunited: number
  propsCalmed: number
  shardsEarned: number
  xpEarned: number
  harmonyRemaining: number
  stars: number
  bestStreak: number
}

export interface HudTelemetry {
  harmony: number
  maxHarmony: number
  timeLeft: number
  served: number
  targetServes: number
  streak: number
  tray: TrayItem[]
  heldItem: HeldItem
  toast: string
  toastTone: ToastTone
  bellReady: boolean
  dashReady: boolean
  activeHaunts: number
  keepsakeActive: boolean
  keepsakeRevealed: boolean
  contextActionLabel: string
  contextActionTone: ContextActionTone
  contextPrompt: string
  witchingHour: boolean
  lastCall: boolean
  feverActive: boolean
  ectoCount: number
  surgeEventName: string
}
