import type {
  CareerRankInfo,
  CareerRankTier,
  CareerStats,
  DailyContract,
  DailyHauntProfile,
  GhostArchetypeId,
  InnUpgradeId,
  InnUpgrades,
  KeepsakeType,
  RelicId,
  TeaType,
} from './types'
import { formatNumber, formatRatio } from './utils'

/** Unified Victorian Paranormal palette & typography for Ghostlight Inn. */
export const THEME = {
  fontFamily: "'Lora', Georgia, 'Times New Roman', serif",
  displayFont: "'Spectral', Georgia, 'Times New Roman', serif",
  crestFont: "'Cinzel', 'Spectral', Georgia, serif",
  bgDeep: '#0d0917',
  panelBg: '#160f24',
  panelBorder: 'rgba(200, 150, 67, 0.48)',
  antiqueBrass: '#c89643',
  gildedCream: '#f7e7c4',
  amberGold: '#e6b04c',
  moonTeal: '#4ad4c4',
  starRose: '#e06c86',
  hauntViolet: '#b487f5',
  creamText: '#f7e7c4',
  mutedText: '#c8bcd8',
}

/** Game configuration schema. */
export const CONFIG = {
  // --- Game ---
  title: {
    value: 'Ghostlight Inn',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // --- Rules ---
  maxHarmony: {
    value: 100,
    type: 'number',
    label: 'Max Inn Harmony',
    group: 'Rules',
    min: 60,
    max: 160,
    step: 10,
  },
  shiftDuration: {
    value: 70,
    type: 'number',
    label: 'Shift Duration (s)',
    group: 'Rules',
    min: 45,
    max: 110,
    step: 5,
  },
  guestPatienceBase: {
    value: 30,
    type: 'number',
    label: 'Guest Patience (s)',
    group: 'Rules',
    min: 18,
    max: 45,
    step: 2,
  },
  hauntIntervalBase: {
    value: 11,
    type: 'number',
    label: 'Poltergeist Interval (s)',
    group: 'Rules',
    min: 6,
    max: 20,
    step: 1,
  },
  playerSpeed: {
    value: 6.8,
    type: 'number',
    label: 'Innkeeper Speed',
    group: 'Rules',
    min: 4.5,
    max: 10.0,
    step: 0.5,
  },
  dashSpeedMultiplier: {
    value: 2.1,
    type: 'number',
    label: 'Dash Speed Multiplier',
    group: 'Rules',
    min: 1.5,
    max: 3.0,
    step: 0.1,
  },
  interactRadius: {
    value: 2.75,
    type: 'number',
    label: 'Action Reach Radius',
    group: 'Rules',
    min: 2.0,
    max: 4.0,
    step: 0.25,
  },
  scorePerServe: {
    value: 150,
    type: 'number',
    label: 'Base Offering Score',
    group: 'Rules',
    min: 50,
    max: 300,
    step: 25,
  },

  // --- Controls ---
  touchDeadZone: {
    value: 0.14,
    type: 'number',
    label: 'Touch Dead Zone',
    group: 'CONTROLS',
    min: 0.05,
    max: 0.3,
    step: 0.01,
  },
  touchSteerExpo: {
    value: 1.5,
    type: 'number',
    label: 'Touch Stick Curve',
    group: 'CONTROLS',
    min: 1.0,
    max: 2.2,
    step: 0.1,
  },
  steerRate: {
    value: 14,
    type: 'number',
    label: 'Move Acceleration Rate',
    group: 'CONTROLS',
    min: 6,
    max: 24,
    step: 1,
  },
  steerReturnRate: {
    value: 18,
    type: 'number',
    label: 'Move Stop Rate',
    group: 'CONTROLS',
    min: 8,
    max: 28,
    step: 1,
  },
  stickRadiusPx: {
    value: 58,
    type: 'number',
    label: 'Stick Radius (px)',
    group: 'CONTROLS',
    min: 44,
    max: 72,
    step: 2,
  },
  dashDuration: {
    value: 0.24,
    type: 'number',
    label: 'Dash Duration (s)',
    group: 'CONTROLS',
  },
  dashCooldown: {
    value: 1.35,
    type: 'number',
    label: 'Dash Cooldown (s)',
    group: 'CONTROLS',
  },
  bellCooldown: {
    value: 1.2,
    type: 'number',
    label: 'Spectral Bell Cooldown (s)',
    group: 'CONTROLS',
  },

  // --- Camera ---
  fov: {
    value: 48,
    type: 'number',
    label: 'Field of View',
    group: 'Camera',
    min: 35,
    max: 75,
    step: 2,
  },
  cameraX: {
    value: 0,
    type: 'number',
    label: 'Camera X',
    group: 'Camera',
  },
  cameraY: {
    value: 12.2,
    type: 'number',
    label: 'Camera Y',
    group: 'Camera',
  },
  cameraZ: {
    value: 11.4,
    type: 'number',
    label: 'Camera Z',
    group: 'Camera',
  },

  // --- Visuals / Theme ---
  backgroundColor: {
    value: '#0e0b1c',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#f5b041',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Lora', Georgia, 'Times New Roman', serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },
  ambientColor: {
    value: '#2b2242',
    type: 'color',
    label: 'Ambient Light Color',
    group: 'Visuals',
  },
  ambientIntensity: {
    value: 1.5,
    type: 'number',
    label: 'Ambient Intensity',
    group: 'Visuals',
    min: 1.5,
    max: 4,
    step: 0.1,
  },
  sunColor: {
    value: '#86a2d4',
    type: 'color',
    label: 'Sun Color',
    group: 'Visuals',
  },
  sunIntensity: {
    value: 3.0,
    type: 'number',
    label: 'Sun Intensity',
    group: 'Visuals',
    min: 3.0,
    max: 8,
    step: 0.2,
  },
  hemiSkyColor: {
    value: '#42528a',
    type: 'color',
    label: 'Hemisphere Sky Color',
    group: 'Visuals',
  },
  hemiGroundColor: {
    value: '#26182c',
    type: 'color',
    label: 'Hemisphere Ground Color',
    group: 'Visuals',
  },
  hemiIntensity: {
    value: 0.85,
    type: 'number',
    label: 'Hemisphere Intensity',
    group: 'Visuals',
    min: 0.6,
    max: 2.5,
    step: 0.1,
  },

  // --- Physics ---
  gravity: {
    value: -18,
    type: 'number',
    label: 'Gravity',
    group: 'Physics',
    min: -30,
    max: -5,
    step: 1,
  },

  // --- System ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // --- Audio ---
  defaultMusicVolume: {
    value: 0.34,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
    min: 0,
    max: 1,
    step: 0.05,
  },
  defaultSfxVolume: {
    value: 0.78,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
    min: 0,
    max: 1,
    step: 0.05,
  },
}

/** Type helper for reading values in game code. */
export type ConfigKey = keyof typeof CONFIG

export function getConfig<K extends ConfigKey>(key: K): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value
}

export const PRESETS = {}

// ============================================================================
// GHOSTLIGHT INN WORLD, MULTI-STEP TASKS & MONTHS-LONG META PROGRESSION
// ============================================================================

export const TOTAL_SHIFTS = 5
export const MAX_UPGRADE_LEVEL = 5
export const MAX_BOND_LEVEL = 10

export interface ShiftConfig {
  shift: number
  name: string
  subtitle: string
  durationBonus: number
  targetServes: number
  spawnInterval: number
  maxConcurrentGuests: number
  patienceScale: number
  hauntIntervalScale: number
  keepsakeChance: number
  blessedChance: number
  duoChance: number
  vipGuaranteed: boolean
}

export const SHIFT_CONFIGS: readonly ShiftConfig[] = [
  {
    shift: 1,
    name: 'Candlelight Parlor',
    subtitle: 'Open ritual altar and symmetrical parlor loop.',
    durationBonus: 0,
    targetServes: 5,
    spawnInterval: 6.0,
    maxConcurrentGuests: 2,
    patienceScale: 1.15,
    hauntIntervalScale: 1.25,
    keepsakeChance: 0.24,
    blessedChance: 0.22,
    duoChance: 0.0,
    vipGuaranteed: false,
  },
  {
    shift: 2,
    name: 'Moonlit Conservatory',
    subtitle: 'Central apothecary island with four corner booths.',
    durationBonus: 5,
    targetServes: 7,
    spawnInterval: 5.3,
    maxConcurrentGuests: 3,
    patienceScale: 1.04,
    hauntIntervalScale: 1.02,
    keepsakeChance: 0.24,
    blessedChance: 0.24,
    duoChance: 0.22,
    vipGuaranteed: true,
  },
  {
    shift: 3,
    name: 'Arcane Library',
    subtitle: 'Split alchemy counters and central bookcase divider.',
    durationBonus: 10,
    targetServes: 9,
    spawnInterval: 4.8,
    maxConcurrentGuests: 3,
    patienceScale: 0.96,
    hauntIntervalScale: 0.9,
    keepsakeChance: 0.26,
    blessedChance: 0.26,
    duoChance: 0.26,
    vipGuaranteed: true,
  },
  {
    shift: 4,
    name: 'Phantom Banquet Hall',
    subtitle: 'North/South ritual altars split by a gliding haunted screen.',
    durationBonus: 12,
    targetServes: 11,
    spawnInterval: 4.3,
    maxConcurrentGuests: 4,
    patienceScale: 0.9,
    hauntIntervalScale: 0.8,
    keepsakeChance: 0.26,
    blessedChance: 0.28,
    duoChance: 0.28,
    vipGuaranteed: true,
  },
  {
    shift: 5,
    name: 'Grand Starlight Atrium',
    subtitle: '360° spectral moon-fountain racetrack and tri-point stations.',
    durationBonus: 15,
    targetServes: 13,
    spawnInterval: 3.9,
    maxConcurrentGuests: 4,
    patienceScale: 0.86,
    hauntIntervalScale: 0.74,
    keepsakeChance: 0.28,
    blessedChance: 0.3,
    duoChance: 0.3,
    vipGuaranteed: true,
  },
]

export interface TeaOfferingMeta {
  label: string
  shortLabel: string
  verb: string
  color: string
  emissive: string
  badgeBg: string
}

export const TEA_KEYS: readonly TeaType[] = ['amber', 'moonmint', 'starberry']

export const TEA_META: Record<TeaType, TeaOfferingMeta> = {
  amber: {
    label: 'Soulflame Jar',
    shortLabel: 'Soulflame',
    verb: 'Bottle',
    color: '#f59e0b',
    emissive: '#fbbf24',
    badgeBg: '#b45309',
  },
  moonmint: {
    label: 'Ecto Elixir',
    shortLabel: 'Ecto',
    verb: 'Distill',
    color: '#2dd4bf',
    emissive: '#5eead4',
    badgeBg: '#0f766e',
  },
  starberry: {
    label: 'Séance Incense',
    shortLabel: 'Incense',
    verb: 'Kindle',
    color: '#fb7185',
    emissive: '#fda4af',
    badgeBg: '#be123c',
  },
}

export const ALL_GHOST_ARCHETYPES: readonly GhostArchetypeId[] = [
  'gentleman',
  'countess',
  'sailor',
  'bookworm',
  'automaton',
  'botanist',
  'musician',
  'chef',
  'vip',
]

export const STANDARD_GHOST_ARCHETYPES: readonly GhostArchetypeId[] = [
  'gentleman',
  'countess',
  'sailor',
  'bookworm',
  'automaton',
  'botanist',
  'musician',
  'chef',
]

export const KEEPSAKE_META: Record<
  KeepsakeType,
  {
    label: string
    color: string
  }
> = {
  compass: { label: 'Brass Compass', color: '#fbbf24' },
  musicbox: { label: 'Music Box', color: '#f472b6' },
  locket: { label: 'Moon Locket', color: '#60a5fa' },
  watch: { label: 'Pocket Watch', color: '#fcd34d' },
}

export interface GhostMeta {
  id: GhostArchetypeId
  name: string
  title: string
  favoriteTea: TeaType
  keepsake: KeepsakeType
  bodyColor: string
  accentColor: string
  bio: string
  secretLore: string
  tipMultiplier: number
}

export const GHOST_CATALOG: Record<GhostArchetypeId, GhostMeta> = {
  gentleman: {
    id: 'gentleman',
    name: 'Lord Hollow',
    title: 'Parlor Phantom',
    favoriteTea: 'amber',
    keepsake: 'watch',
    bodyColor: '#251b38',
    accentColor: '#d97706',
    bio: 'Prefers bottled Soulflame; levitates his armchair if kept waiting.',
    secretLore: 'Built Ghostlight Manor in 1884 to host travelers lost in the moor fog.',
    tipMultiplier: 1.0,
  },
  countess: {
    id: 'countess',
    name: 'Lady Mourning',
    title: 'Veiled Banshee',
    favoriteTea: 'starberry',
    keepsake: 'musicbox',
    bodyColor: '#471836',
    accentColor: '#e11d48',
    bio: 'Calmed by Séance Incense; stirs furniture whenever her patience wanes.',
    secretLore: 'Still remembers every midnight aria she sang beneath the conservatory glass.',
    tipMultiplier: 1.15,
  },
  sailor: {
    id: 'sailor',
    name: 'Cap’n Barnacle',
    title: 'Deepwater Wraith',
    favoriteTea: 'moonmint',
    keepsake: 'compass',
    bodyColor: '#143a40',
    accentColor: '#0d9488',
    bio: 'Seeks distilled Ecto Elixir; leaks ectoplasm across the floor when restless.',
    secretLore: 'Follows the manor’s stained-glass rose window like a lighthouse beam.',
    tipMultiplier: 1.2,
  },
  bookworm: {
    id: 'bookworm',
    name: 'Archivist Vex',
    title: 'Night Scholar',
    favoriteTea: 'moonmint',
    keepsake: 'locket',
    bodyColor: '#231445',
    accentColor: '#7c3aed',
    bio: 'Reads silently by grimoire light; rattles nearby chairs if disturbed.',
    secretLore: 'Catalogues every guest’s unfinished business in the ink of falling stars.',
    tipMultiplier: 1.15,
  },
  automaton: {
    id: 'automaton',
    name: 'Baron Clockwork',
    title: 'Brass Automaton',
    favoriteTea: 'amber',
    keepsake: 'watch',
    bodyColor: '#452b16',
    accentColor: '#f59e0b',
    bio: 'Runs on bottled Soulflame; his brass gears spin faster when delighted.',
    secretLore: 'Built by the manor’s original clockmaker to keep midnight forever on time.',
    tipMultiplier: 1.15,
  },
  botanist: {
    id: 'botanist',
    name: 'Madame Belladonna',
    title: 'Conservatory Spirit',
    favoriteTea: 'moonmint',
    keepsake: 'locket',
    bodyColor: '#123b32',
    accentColor: '#34d399',
    bio: 'Tends moon-ferns with Ecto Elixir; trails glowing dew when impatient.',
    secretLore: 'Planted the first silver fern beneath the conservatory glass in 1891.',
    tipMultiplier: 1.2,
  },
  musician: {
    id: 'musician',
    name: 'Maestro Nocturne',
    title: 'Phantom Violinist',
    favoriteTea: 'starberry',
    keepsake: 'musicbox',
    bodyColor: '#1c1d45',
    accentColor: '#60a5fa',
    bio: 'Plays midnight waltzes amid Séance Incense; sets parlor chairs dancing.',
    secretLore: 'Composed Ghostlight Inn’s signature waltz on a violin strung with starlight.',
    tipMultiplier: 1.15,
  },
  chef: {
    id: 'chef',
    name: 'Chef Potage',
    title: 'Spectral Patissier',
    favoriteTea: 'amber',
    keepsake: 'compass',
    bodyColor: '#4a2029',
    accentColor: '#fbbf24',
    bio: 'Craves Soulflame to glaze his floating soufflé; jovial but impatient.',
    secretLore: 'Perfected a zero-gravity midnight soufflé that never falls before dawn.',
    tipMultiplier: 1.1,
  },
  vip: {
    id: 'vip',
    name: 'Eclipse Sovereign',
    title: 'Midnight Patron',
    favoriteTea: 'starberry',
    keepsake: 'locket',
    bodyColor: '#1b1230',
    accentColor: '#ca8a04',
    bio: 'A rare masked patron whose gratitude grants generous Moon-Shards.',
    secretLore: 'Blesses caretakers who carry the lantern across endless Moon Cycles.',
    tipMultiplier: 2.0,
  },
}

export interface UpgradeDef {
  id: InnUpgradeId
  name: string
  tierCosts: readonly number[]
  shortEffect: (lv: number) => string
  detail: string
}

export const INN_UPGRADES: readonly UpgradeDef[] = [
  {
    id: 'copperKettle',
    name: 'Alchemical Coils',
    tierCosts: [60, 110, 175, 260, 375],
    shortEffect: (lv) => {
      const nextLv = lv + 1
      return `+${nextLv * 12}% Shards & +${nextLv * 8}% Score`
    },
    detail: 'Gilded coils boost both Moon-Shard tips and offering scores.',
  },
  {
    id: 'gramophone',
    name: 'Gramophone',
    tierCosts: [75, 130, 200, 290, 410],
    shortEffect: (lv) => {
      const nextPct = Math.min(50, (lv + 1) * 10)
      return `-${nextPct}% Guest Patience Drain`
    },
    detail: 'Plays an eerie waltz that keeps impatient apparitions serene longer.',
  },
  {
    id: 'spiritCat',
    name: 'Mochi Familiar',
    tierCosts: [95, 155, 230, 325, 450],
    shortEffect: (lv) => {
      const nextShards = 6 + (lv + 1) * 3
      return lv === 0
        ? `Auto-calms chairs (+${formatNumber(nextShards)} Shards)`
        : `Faster pounce (+${formatNumber(nextShards)} Shards)`
    },
    detail: 'Patrols the manor, pouncing on floating chairs for bonus Shards.',
  },
  {
    id: 'chandelier',
    name: 'Chandelier',
    tierCosts: [110, 175, 255, 360, 490],
    shortEffect: (lv) => {
      const nextPct = Math.min(40, (lv + 1) * 8)
      return `+${nextPct}% Move Speed & -${nextPct}% Dash CD`
    },
    detail: 'Suspends a crystal chandelier and accelerates your stride & Dash.',
  },
]

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  const idx = Math.max(0, Math.min(def.tierCosts.length - 1, currentLevel))
  return def.tierCosts[idx]
}

// ============================================================================
// EQUIPABLE HAUNT RELICS (BALANCED PLAYSTYLE BUILD VARIETY)
// ============================================================================

export interface RelicDef {
  id: RelicId
  name: string
  tagline: string
  effect: string
  accent: string
}

export const MANOR_RELICS: readonly RelicDef[] = [
  {
    id: 'hearthTongs',
    name: 'Hearthfire Tongs',
    tagline: 'Master of Sacred Blessings',
    effect: '+40% Blessed Shards & +10 Harmony on serve.',
    accent: '#f59e0b',
  },
  {
    id: 'silverClapper',
    name: 'Silver Bell Clapper',
    tagline: 'Resonant Medium',
    effect: '+35% Bell reach, -30% CD, +6s Keepsake reveal.',
    accent: '#2dd4bf',
  },
  {
    id: 'quicksilverVelvet',
    name: 'Quicksilver Slippers',
    tagline: 'Phantom Sprinter',
    effect: '-30% Dash cooldown & 2× Ectoplasm cleanse rewards.',
    accent: '#fb7185',
  },
  {
    id: 'soulSiphon',
    name: 'Soul-Siphon Locket',
    tagline: 'Fever Weaver',
    effect: 'Fever ignites at 2× Streak (+20% speed, +4 Shards).',
    accent: '#34d399',
  },
  {
    id: 'gildedLedger',
    name: 'Gilded Guest Ledger',
    tagline: 'Hospitality Magnate',
    effect: '+25% Moon-Shards from all served spirits & Duos.',
    accent: '#fbbf24',
  },
  {
    id: 'wardAmulet',
    name: 'Amethyst Ward Amulet',
    tagline: 'Serene Sanctuary',
    effect: '-50% chair Harmony drain & +50% Calm rewards.',
    accent: '#c084fc',
  },
]

export function getRelicById(id: RelicId): RelicDef {
  return MANOR_RELICS.find((r) => r.id === id) ?? MANOR_RELICS[0]
}

// ============================================================================
// CAREER INNKEEPER RANKS (10 LONG-TERM TIERS) & MANOR TROPHIES
// ============================================================================

export const CAREER_RANKS: readonly CareerRankTier[] = [
  { rank: 1, title: 'Lantern Apprentice', minXp: 0 },
  { rank: 2, title: 'Candlebearer', minXp: 250 },
  { rank: 3, title: 'Parlor Host', minXp: 650 },
  { rank: 4, title: 'Ritual Alchemist', minXp: 1200 },
  { rank: 5, title: 'Spirit Confidant', minXp: 2000 },
  { rank: 6, title: 'Manor Steward', minXp: 3100 },
  { rank: 7, title: 'Midnight Archivist', minXp: 4500 },
  { rank: 8, title: 'Grand Medium', minXp: 6400 },
  { rank: 9, title: 'Eclipse Warden', minXp: 8800 },
  { rank: 10, title: 'Eternal Host', minXp: 12000 },
]

export function getCareerRankInfo(xp: number): CareerRankInfo {
  let current = CAREER_RANKS[0]
  let next: CareerRankTier | null = CAREER_RANKS[1]
  for (let i = 0; i < CAREER_RANKS.length; i++) {
    if (xp >= CAREER_RANKS[i].minXp) {
      current = CAREER_RANKS[i]
      next = CAREER_RANKS[i + 1] ?? null
    }
  }
  const pct = next
    ? Math.min(
        100,
        Math.round(((xp - current.minXp) / Math.max(1, next.minXp - current.minXp)) * 100),
      )
    : 100
  return { current, next, pct }
}

export interface TrophyDef {
  id: string
  name: string
  goal: string
  check: (stats: CareerStats, upgrades: InnUpgrades, moonCycle: number) => boolean
  progressText: (stats: CareerStats, upgrades: InnUpgrades, moonCycle: number) => string
}

export const MANOR_TROPHIES: readonly TrophyDef[] = [
  {
    id: 'sacred_hearth',
    name: 'Keeper of the Sacred Flame',
    goal: 'Deliver 3 Hearth-Blessed Offerings',
    check: (s) => s.totalBlessed >= 3,
    progressText: (s) => formatRatio(Math.min(3, s.totalBlessed), 3),
  },
  {
    id: 'double_courtesy',
    name: 'Two-Course Virtuoso',
    goal: 'Complete 3 Two-Course Duo Rituals',
    check: (s) => s.totalDuos >= 3,
    progressText: (s) => formatRatio(Math.min(3, s.totalDuos), 3),
  },
  {
    id: 'heirloom_finder',
    name: 'Memory Restorer',
    goal: 'Reunite 4 Lost Keepsakes',
    check: (s) => s.totalKeepsakes >= 4,
    progressText: (s) => formatRatio(Math.min(4, s.totalKeepsakes), 4),
  },
  {
    id: 'fever_weaver',
    name: 'Ghostlight Virtuoso',
    goal: 'Reach a 5× Service Streak',
    check: (s) => s.bestStreak >= 5,
    progressText: (s) => formatRatio(Math.min(5, s.bestStreak), 5),
  },
  {
    id: 'clean_sweep',
    name: 'Ectoplasm Sweeper',
    goal: 'Vaporize 4 Ectoplasm Spills',
    check: (s) => s.totalCleansed >= 4,
    progressText: (s) => formatRatio(Math.min(4, s.totalCleansed), 4),
  },
  {
    id: 'master_restorer',
    name: 'Manor Architect',
    goal: 'Reach 6 Total Upgrade Levels',
    check: (_, u) => u.copperKettle + u.gramophone + u.spiritCat + u.chandelier >= 6,
    progressText: (_, u) =>
      formatRatio(Math.min(6, u.copperKettle + u.gramophone + u.spiritCat + u.chandelier), 6),
  },
  {
    id: 'starlight_host',
    name: 'Three-Star Luminary',
    goal: 'Earn 3 Stars on 2 Midnight Shifts',
    check: (s) => s.threeStarShifts >= 2,
    progressText: (s) => formatRatio(Math.min(2, s.threeStarShifts), 2),
  },
  {
    id: 'endless_moon',
    name: 'Eternal Caretaker',
    goal: 'Enter Moon Cycle 2+',
    check: (_s, _u, cycle) => cycle >= 2,
    progressText: (_s, _u, cycle) => `Cycle ${formatRatio(Math.min(2, cycle), 2)}`,
  },
]

// Deterministic calendar-seeded Daily Moon Phase, Forecast, Featured Relic, Daily VIP & Rotating Contracts
export function getDailyHauntProfile(date = new Date()): DailyHauntProfile {
  const y = date.getFullYear()
  const m = date.getMonth() + 1
  const d = date.getDate()
  const dateKey = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const seed = (y * 10000 + m * 100 + d) >>> 0

  const moonPhases = [
    'Waxing Crescent',
    'Silver Quarter',
    'Gibbous Glow',
    'Harvest Full Moon',
    'Amethyst Eclipse',
    'Waning Veil',
    'New Moon Shadow',
  ]

  const forecasts = [
    {
      name: 'Blood Moon Fog',
      bonusLabel: '+20% Moon-Shard Tips',
      skyTint: '#120c21',
      shardMultiplier: 1.2,
      hauntSpeedScale: 1.0,
    },
    {
      name: 'Phantom Mist',
      bonusLabel: 'Longer Keepsake Shimmer',
      skyTint: '#0b1121',
      shardMultiplier: 1.1,
      hauntSpeedScale: 0.92,
    },
    {
      name: 'Poltergeist Gale',
      bonusLabel: '2× Poltergeist Calm Bonus',
      skyTint: '#170b24',
      shardMultiplier: 1.15,
      hauntSpeedScale: 1.12,
    },
    {
      name: 'Eerie Stillness',
      bonusLabel: '+15% Guest Patience',
      skyTint: '#0d0f21',
      shardMultiplier: 1.1,
      hauntSpeedScale: 0.88,
    },
    {
      name: 'Sacred Hearthlight',
      bonusLabel: '+30% Blessed Offering Bonus',
      skyTint: '#181024',
      shardMultiplier: 1.15,
      hauntSpeedScale: 0.96,
    },
  ]

  const vips = [
    {
      name: 'Eclipse Sovereign',
      color: '#1b1230',
      accent: '#d97706',
      tea: 'amber' as TeaType,
    },
    {
      name: 'Mistress Umbra',
      color: '#102c36',
      accent: '#0d9488',
      tea: 'moonmint' as TeaType,
    },
    {
      name: 'Countess Nocturne',
      color: '#34112c',
      accent: '#e11d48',
      tea: 'starberry' as TeaType,
    },
    {
      name: 'Oracle Solstice',
      color: '#1d1842',
      accent: '#7c3aed',
      tea: 'moonmint' as TeaType,
    },
  ]

  const forecast = forecasts[seed % forecasts.length]
  const vip = vips[(seed >> 2) % vips.length]
  const moonPhaseName = moonPhases[(seed >> 1) % moonPhases.length]
  const featuredRelic = MANOR_RELICS[(seed >> 3) % MANOR_RELICS.length].id

  const teaTarget = 5 + (seed % 3)
  const calmTarget = 2 + ((seed >> 1) % 3)
  const blessTarget = 1 + ((seed >> 2) % 2)
  const keepsakeTarget = 1 + ((seed >> 3) % 2)

  const rotatingThird: DailyContract =
    seed % 2 === 0
      ? {
          id: 'bless_offerings',
          label: `Bless ${formatNumber(blessTarget)} Offering${blessTarget > 1 ? 's' : ''} at Hearth`,
          target: blessTarget,
          progress: 0,
          rewardShards: 55,
          rewardScore: 450,
          claimed: false,
        }
      : {
          id: 'reunite_keepsakes',
          label: `Reunite ${formatNumber(keepsakeTarget)} Lost Keepsake${keepsakeTarget > 1 ? 's' : ''}`,
          target: keepsakeTarget,
          progress: 0,
          rewardShards: 55,
          rewardScore: 450,
          claimed: false,
        }

  return {
    dateKey,
    moonPhaseName,
    forecastName: forecast.name,
    forecastBonus: forecast.bonusLabel,
    skyTint: forecast.skyTint,
    shardMultiplier: forecast.shardMultiplier,
    hauntSpeedScale: forecast.hauntSpeedScale,
    vipName: vip.name,
    vipColor: vip.color,
    vipAccent: vip.accent,
    vipFavoriteTea: vip.tea,
    featuredRelic,
    contracts: [
      {
        id: 'serve_teas',
        label: `Deliver ${formatNumber(teaTarget)} Spirit Offerings`,
        target: teaTarget,
        progress: 0,
        rewardShards: 40,
        rewardScore: 300,
        claimed: false,
      },
      {
        id: 'calm_props',
        label: `Calm ${formatNumber(calmTarget)} Floating Props`,
        target: calmTarget,
        progress: 0,
        rewardShards: 45,
        rewardScore: 350,
        claimed: false,
      },
      rotatingThird,
    ],
  }
}
