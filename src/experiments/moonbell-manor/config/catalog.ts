import { formatRatio } from '../../shared/utils/format.ts'
import type {
  CareerRankInfo,
  CareerRankTier,
  CareerStats,
  GhostArchetypeId,
  InnUpgradeId,
  InnUpgrades,
  KeepsakeType,
  RelicId,
  TeaType,
} from '../types.ts'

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
    secretLore: 'Built Moonbell Manor in 1884 to host travelers lost in the moor fog.',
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
    secretLore: 'Composed Moonbell Manor’s signature waltz on a violin strung with starlight.',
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
        ? `Auto-calms chairs (+${nextShards} Shards)`
        : `Faster pounce (+${nextShards} Shards)`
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
  return def.tierCosts[idx] ?? 0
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

export const MANOR_RELICS: readonly [RelicDef, ...RelicDef[]] = [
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
// CAREER CARETAKER RANKS (10 LONG-TERM TIERS) & MANOR TROPHIES
// ============================================================================

export const CAREER_RANKS: readonly [CareerRankTier, ...CareerRankTier[]] = [
  { rank: 1, title: 'Lantern Apprentice', minXp: 0 },
  { rank: 2, title: 'Candlebearer', minXp: 250 },
  { rank: 3, title: 'Parlor Host', minXp: 650 },
  { rank: 4, title: 'Ritual Alchemist', minXp: 1200 },
  { rank: 5, title: 'Spirit Confidant', minXp: 2000 },
  { rank: 6, title: 'Manor Steward', minXp: 3100 },
  { rank: 7, title: 'Midnight Archivist', minXp: 4500 },
  { rank: 8, title: 'Grand Medium', minXp: 6400 },
  { rank: 9, title: 'Eclipse Warden', minXp: 8800 },
  { rank: 10, title: 'Eternal Host', minXp: 12_000 },
]

export function getCareerRankInfo(xp: number): CareerRankInfo {
  let current = CAREER_RANKS[0]
  let next: CareerRankTier | null = CAREER_RANKS[1] ?? null
  for (const tier of CAREER_RANKS) {
    if (xp >= tier.minXp) {
      current = tier
      const tierIdx = CAREER_RANKS.indexOf(tier)
      next = CAREER_RANKS[tierIdx + 1] ?? null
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
    name: 'Moonbell Virtuoso',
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
