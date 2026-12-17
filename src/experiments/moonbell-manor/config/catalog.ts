import { formatRatio } from '../../shared/utils/format.ts'
import type {
  CareerRankInfo,
  CareerRankTier,
  CareerStats,
  GhostArchetypeId,
  GuestbookBonds,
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

export const TEA_META = Object.fromEntries(
  [
    'amber|Soulflame Jar|Soulflame|Bottle|#f59e0b|#fbbf24|#b45309',
    'moonmint|Ecto Elixir|Ecto|Distill|#2dd4bf|#5eead4|#0f766e',
    'starberry|Séance Incense|Incense|Kindle|#fb7185|#fda4af|#be123c',
  ].map((s) => {
    const [k, label, shortLabel, verb, color, emissive, badgeBg] = s.split('|')
    return [k, { label, shortLabel, verb, color, emissive, badgeBg }]
  }),
) as Record<TeaType, TeaOfferingMeta>

export const KEEPSAKE_META: Record<KeepsakeType, { label: string; color: string }> = {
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

const GHOST_ROWS = [
  'gentleman|Lord Hollow|Parlor Phantom|amber|watch|1|#251b38|#d97706|Prefers bottled Soulflame; levitates his armchair if kept waiting.|Built Moonbell Manor in 1884 to host travelers lost in the moor fog.',
  'countess|Lady Mourning|Veiled Banshee|starberry|musicbox|1.15|#471836|#e11d48|Calmed by Séance Incense; stirs furniture whenever her patience wanes.|Still remembers every midnight aria she sang beneath the conservatory glass.',
  'sailor|Cap’n Barnacle|Deepwater Wraith|moonmint|compass|1.2|#143a40|#0d9488|Seeks distilled Ecto Elixir; leaks ectoplasm across the floor when restless.|Follows the manor’s stained-glass rose window like a lighthouse beam.',
  'bookworm|Archivist Vex|Night Scholar|moonmint|locket|1.15|#231445|#7c3aed|Reads silently by grimoire light; rattles nearby chairs if disturbed.|Catalogues every guest’s unfinished business in the ink of falling stars.',
  'automaton|Baron Clockwork|Brass Automaton|amber|watch|1.15|#452b16|#f59e0b|Runs on bottled Soulflame; his brass gears spin faster when delighted.|Built by the manor’s original clockmaker to keep midnight forever on time.',
  'botanist|Madame Belladonna|Conservatory Spirit|moonmint|locket|1.2|#123b32|#34d399|Tends moon-ferns with Ecto Elixir; trails glowing dew when impatient.|Planted the first silver fern beneath the conservatory glass in 1891.',
  'musician|Maestro Nocturne|Phantom Violinist|starberry|musicbox|1.15|#1c1d45|#60a5fa|Plays midnight waltzes amid Séance Incense; sets parlor chairs dancing.|Composed Moonbell Manor’s signature waltz on a violin strung with starlight.',
  'chef|Chef Potage|Spectral Patissier|amber|compass|1.1|#4a2029|#fbbf24|Craves Soulflame to glaze his floating soufflé; jovial but impatient.|Perfected a zero-gravity midnight soufflé that never falls before dawn.',
  'vip|Eclipse Sovereign|Midnight Patron|starberry|locket|2|#1b1230|#ca8a04|A rare masked patron whose gratitude grants generous Moon-Shards.|Blesses caretakers who carry the lantern across endless Moon Cycles.',
]

export const GHOST_CATALOG = Object.fromEntries(
  GHOST_ROWS.map((row) => {
    const [id, name, title, favoriteTea, keepsake, tip, bodyColor, accentColor, bio, secretLore] =
      row.split('|')
    return [
      id,
      {
        id: id as GhostArchetypeId,
        name,
        title,
        favoriteTea: favoriteTea as TeaType,
        keepsake: keepsake as KeepsakeType,
        bodyColor,
        accentColor,
        tipMultiplier: Number(tip),
        bio,
        secretLore,
      },
    ]
  }),
) as Record<GhostArchetypeId, GhostMeta>

export const ALL_GHOST_ARCHETYPES = Object.keys(GHOST_CATALOG) as GhostArchetypeId[]
export const STANDARD_GHOST_ARCHETYPES = ALL_GHOST_ARCHETYPES.filter((id) => id !== 'vip')

export interface UpgradeDef {
  id: InnUpgradeId
  name: string
  tierCosts: readonly number[]
  shortEffect: (lv: number) => string
  detail: string
}

const UPGRADE_ROWS: readonly (readonly [
  string,
  readonly number[],
  (lv: number) => string,
  string,
])[] = [
  [
    'copperKettle|Alchemical Coils',
    [60, 110, 175, 260, 375],
    (lv) => `+${(lv + 1) * 12}% Shards & +${(lv + 1) * 8}% Score`,
    'Gilded coils boost both Moon-Shard tips and offering scores.',
  ],
  [
    'gramophone|Gramophone',
    [75, 130, 200, 290, 410],
    (lv) => `-${Math.min(50, (lv + 1) * 10)}% Guest Patience Drain`,
    'Plays an eerie waltz that keeps impatient apparitions serene longer.',
  ],
  [
    'spiritCat|Mochi Familiar',
    [95, 155, 230, 325, 450],
    (lv) => `${lv === 0 ? 'Auto-calms chairs' : 'Faster pounce'} (+${6 + (lv + 1) * 3} Shards)`,
    'Patrols the manor, pouncing on floating chairs for bonus Shards.',
  ],
  [
    'chandelier|Chandelier',
    [110, 175, 255, 360, 490],
    (lv) => `+${Math.min(40, (lv + 1) * 8)}% Move Speed & -${Math.min(40, (lv + 1) * 8)}% Dash CD`,
    'Suspends a crystal chandelier and accelerates your stride & Dash.',
  ],
]

export const INN_UPGRADES: readonly UpgradeDef[] = UPGRADE_ROWS.map(
  ([meta, tierCosts, shortEffect, detail]) => {
    const [id = '', name = ''] = meta.split('|')
    return { id: id as InnUpgradeId, name, tierCosts, shortEffect, detail }
  },
)

export const getUpgradeCost = (def: UpgradeDef, currentLevel: number): number =>
  def.tierCosts[Math.max(0, Math.min(def.tierCosts.length - 1, currentLevel))] ?? 0

export interface RelicDef {
  id: RelicId
  name: string
  tagline: string
  effect: string
  accent: string
}

export const MANOR_RELICS = [
  'hearthTongs|#f59e0b|Hearthfire Tongs|Master of Sacred Blessings|+40% Blessed Shards & +10 Harmony on serve.',
  'silverClapper|#2dd4bf|Silver Bell Clapper|Resonant Medium|+35% Bell reach, -30% CD, +6s Keepsake reveal.',
  'quicksilverVelvet|#fb7185|Quicksilver Slippers|Phantom Sprinter|-30% Dash cooldown & 2× Ectoplasm cleanse rewards.',
  'soulSiphon|#34d399|Soul-Siphon Locket|Fever Weaver|Fever ignites at 2× Streak (+20% speed, +4 Shards).',
  'gildedLedger|#fbbf24|Gilded Guest Ledger|Hospitality Magnate|+25% Moon-Shards from all served spirits & Duos.',
  'wardAmulet|#c084fc|Amethyst Ward Amulet|Serene Sanctuary|-50% chair Harmony drain & +50% Calm rewards.',
].map((row) => {
  const [id, accent, name, tagline, effect] = row.split('|')
  return { id: id as RelicId, name, tagline, effect, accent }
}) as unknown as readonly [RelicDef, ...RelicDef[]]

export const getRelicById = (id: RelicId): RelicDef =>
  MANOR_RELICS.find((r) => r.id === id) ?? MANOR_RELICS[0]

const RANKS = [
  'Lantern Apprentice|0',
  'Candlebearer|250',
  'Parlor Host|650',
  'Ritual Alchemist|1200',
  'Spirit Confidant|2000',
  'Manor Steward|3100',
  'Midnight Archivist|4500',
  'Grand Medium|6400',
  'Eclipse Warden|8800',
  'Eternal Host|12000',
]
export const CAREER_RANKS = RANKS.map((s, i) => {
  const [title, minXp] = s.split('|')
  return { rank: i + 1, title, minXp: Number(minXp) }
}) as unknown as readonly [CareerRankTier, ...CareerRankTier[]]

export function getCareerRankInfo(xp: number): CareerRankInfo {
  let current = CAREER_RANKS[0]
  let next: CareerRankTier | null = CAREER_RANKS[1] ?? null
  for (const [idx, tier] of CAREER_RANKS.entries()) {
    if (xp >= tier.minXp) {
      current = tier
      next = CAREER_RANKS[idx + 1] ?? null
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
  check: (
    stats: CareerStats,
    upgrades: InnUpgrades,
    moonCycle: number,
    bonds?: GuestbookBonds,
  ) => boolean
  progressText: (
    stats: CareerStats,
    upgrades: InnUpgrades,
    moonCycle: number,
    bonds?: GuestbookBonds,
  ) => string
}

const statTrophy = (row: string): TrophyDef => {
  const [id = '', key = '', maxStr = '0', name = '', goal = ''] = row.split('|')
  const [k, max] = [key as keyof CareerStats, Number(maxStr)]
  return {
    id,
    name,
    goal,
    check: (s) => s[k] >= max,
    progressText: (s) => formatRatio(Math.min(max, s[k]), max),
  }
}

const customTrophy = (
  id: string,
  name: string,
  goal: string,
  fn: (
    s: CareerStats,
    u: InnUpgrades,
    cycle: number,
    bonds?: GuestbookBonds,
  ) => readonly [number, number, string?],
): TrophyDef => ({
  id,
  name,
  goal,
  check: (s, u, c, b) => fn(s, u, c, b)[0] >= fn(s, u, c, b)[1],
  progressText: (s, u, c, b) => {
    const [val, max, pre = ''] = fn(s, u, c, b)
    return `${pre}${formatRatio(Math.min(max, val), max)}`
  },
})

const upgradeTotal = (u: InnUpgrades) => u.copperKettle + u.gramophone + u.spiritCat + u.chandelier
const bondCount = (b?: GuestbookBonds) => Object.values(b ?? {}).filter((v) => v >= 3).length

export const MANOR_TROPHIES: readonly TrophyDef[] = [
  statTrophy(
    'sacred_hearth|totalBlessed|3|Keeper of the Sacred Flame|Deliver 3 Hearth-Blessed Offerings',
  ),
  statTrophy('double_courtesy|totalDuos|3|Two-Course Virtuoso|Complete 3 Two-Course Duo Rituals'),
  statTrophy('heirloom_finder|totalKeepsakes|4|Memory Restorer|Reunite 4 Lost Keepsakes'),
  statTrophy('fever_weaver|bestStreak|5|Moonbell Virtuoso|Reach a 5× Service Streak'),
  statTrophy('clean_sweep|totalCleansed|4|Ectoplasm Sweeper|Vaporize 4 Ectoplasm Spills'),
  customTrophy('master_restorer', 'Manor Architect', 'Reach 6 Total Upgrade Levels', (_s, u) => [
    upgradeTotal(u),
    6,
  ]),
  statTrophy(
    'starlight_host|threeStarShifts|2|Three-Star Luminary|Earn 3 Stars on 2 Midnight Shifts',
  ),
  customTrophy('endless_moon', 'Eternal Caretaker', 'Enter Moon Cycle 2+', (_s, _u, c) => [
    c,
    2,
    'Cycle ',
  ]),
  statTrophy('first_delivery|totalServed|1|First Delivery|Deliver your first spirit offering'),
  customTrophy('first_shift', 'First Night', 'Complete your first night', (s, _u, c) => [
    s.threeStarShifts > 0 || c >= 2 || s.xp >= 100 ? 1 : 0,
    1,
  ]),
  statTrophy('chair_whisperer|totalCalmed|5|Chair Whisperer|Calm 5 floating chairs'),
  statTrophy('poltergeist_tamer|totalCalmed|25|Poltergeist Tamer|Calm 25 floating chairs'),
  statTrophy('spirit_host|totalServed|25|Spirit Host|Serve 25 spirit guests'),
  statTrophy('midnight_maitre|totalServed|100|Midnight Maître|Serve 100 spirit guests'),
  statTrophy('fever_legend|bestStreak|10|Fever Legend|Reach a 10× service streak'),
  statTrophy('flame_master|totalBlessed|15|Flame Master|Deliver 15 Hearth-Blessed offerings'),
  statTrophy('banquet_conductor|totalDuos|12|Banquet Conductor|Complete 12 Two-Course Duo rituals'),
  statTrophy('keepsake_curator|totalKeepsakes|12|Keepsake Curator|Reunite 12 lost keepsakes'),
  customTrophy(
    'kindred_spirit',
    'Kindred Spirit',
    'Reach Bond Lv. 3 with 3 spirits',
    (_s, _u, _c, b) => [bondCount(b), 3],
  ),
  customTrophy('grand_restorer', 'Grand Restorer', 'Reach 12 Total Upgrade Levels', (_s, u) => [
    upgradeTotal(u),
    12,
  ]),
]
