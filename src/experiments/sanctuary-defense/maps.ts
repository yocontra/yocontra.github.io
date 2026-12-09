import type {
  HouseMapDef,
  MapBiome,
  MapBridgeDef,
  MapPropPlacement,
  MapTier,
  MapTileLayout,
  OverpassDef,
  TileKind,
  WaveDef,
} from './types'
import { createSeededRandom } from './random'

export const TILE_SIZE = 2.0
export const GRID_MIN_COL = -8
export const GRID_MAX_COL = 8
export const GRID_MIN_ROW = -5
export const GRID_MAX_ROW = 5

/**
 * Shared exclusion footprints for all outer-estate storybook landmarks so outer trees,
 * bushes, boulders, and park benches NEVER clip into the Carriage, Well, Shed, Ruin Arch,
 * Gazebo, Scarecrow, or Signpost!
 */
export const OUTER_DIORAMA_EXCLUSIONS: { x: number; z: number; r: number }[] = [
  { x: 14.8, z: 14.2, r: 3.6 }, // Victorian Mourning Coach
  { x: -14.6, z: -14.2, r: 2.8 }, // Covered Ashlar Wishing Well
  { x: 14.8, z: -14.8, r: 3.8 }, // Gardener's Tool Shed + Woodpile + Wheelbarrow
  { x: -20.2, z: -2.5, r: 3.4 }, // Pointed Gothic Ruin Archway + Fallen Column
  { x: 20.8, z: 1.5, r: 3.3 }, // Wrought-Iron Conservatory Gazebo
  { x: -15.2, z: 13.4, r: 2.9 }, // Scarecrow & Harvest Pumpkin Patch
  { x: -19.2, z: 6.8, r: 2.2 }, // Swinging Manor Signpost
  { x: -7.0, z: 12.4, r: 2.0 }, // South-West Overlook Park Bench
  { x: 7.0, z: 12.4, r: 2.0 }, // South-East Overlook Park Bench
]

export function tileKey(col: number, row: number): string {
  return `tile_${col}_${row}`
}

export function worldToTile(x: number, z: number): { col: number; row: number } {
  return {
    col: Math.round(x / TILE_SIZE),
    row: Math.round(z / TILE_SIZE),
  }
}

const _terrainNoiseCache = new Map<number, (x: number, y: number) => number>()

function getTerrainNoise2D(seed: number): (x: number, y: number) => number {
  const existing = _terrainNoiseCache.get(seed)
  if (existing) return existing
  const rng = createSeededRandom(seed + 77)
  const p = new Uint8Array(512)
  for (let i = 0; i < 256; i++) p[i] = i
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const t = p[i]
    p[i] = p[j]
    p[j] = t
  }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i]
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const lerp = (a: number, b: number, t: number) => a + t * (b - a)
  const grad = (h: number, x: number, y: number) => (h & 1 ? x : -x) + (h & 2 ? y : -y)

  const noise2 = (x: number, y: number) => {
    const X = Math.floor(x) & 255
    const Y = Math.floor(y) & 255
    x -= Math.floor(x)
    y -= Math.floor(y)
    const u = fade(x)
    const v = fade(y)
    const A = p[X] + Y
    const B = p[X + 1] + Y
    return lerp(
      lerp(grad(p[A], x, y), grad(p[B], x - 1, y), u),
      lerp(grad(p[A + 1], x, y - 1), grad(p[B + 1], x - 1, y - 1), u),
      v,
    )
  }

  const fn = (x: number, y: number) => {
    let s = 0
    let a = 0.5
    let f = 1
    let norm = 0
    for (let i = 0; i < 3; i++) {
      s += a * noise2(x * f, y * f)
      norm += a
      a *= 0.5
      f *= 2
    }
    return s / norm
  }
  _terrainNoiseCache.set(seed, fn)
  return fn
}

/**
 * Single source of truth for exact terrain elevation Y at any world (x, z)!
 * - Keeps the entire playable yard AND outer storybook promenade apron (|x| <= 23.2, |z| <= 16.8)
 *   completely level at Y = 0 so zero landmarks, coaches, wells, sheds, or paths clip into hills.
 * - Beyond the estate apron, smoothly rolls into moonlit woodland hills used by BOTH the terrain
 *   mesh and every outer tree, bush, stone, and horizon landmark so nothing clips or floats!
 */
export function getTerrainHeightAt(seed: number, x: number, z: number): number {
  const radial = Math.max(Math.abs(x) / 23.2, Math.abs(z) / 16.8)
  let y = 0
  if (radial > 1.0) {
    const fbm = getTerrainNoise2D(seed)
    const edgeBlend = Math.min(1, (radial - 1.0) / 0.36)
    const smoothBlend = edgeBlend * edgeBlend * (3 - 2 * edgeBlend)
    const hills = (fbm(x * 0.08, z * 0.08) * 0.5 + 0.5) * 3.4
    y = hills * smoothBlend
  }
  const dist = Math.hypot(x, z)
  if (dist > 40) {
    const dropT = (dist - 40) / 12
    y -= dropT * dropT * 4.5
  }
  return y
}

export interface BiomePalette {
  id: MapBiome
  name: string
  skyTop: string
  skyMid: string
  skyHorizon: string
  fogColor: string
  moonColor: string
  moonHalo: string
  grassBase: string
  grassLight: string
  grassDark: string
  grassHighlight: string
  cobbleBase: string
  cobbleMortar: string
  curbColor: string
  laneTrim: string
  waterColor: string
  waterEmissive: string
  treePalette: string[]
  ambientTint: string
  sunTint: string
  rimTint: string
  previewBg: string
  previewPath: string
}

export const BIOME_PALETTES: Record<MapBiome, BiomePalette> = {
  moonlit: {
    id: 'moonlit',
    name: 'Moonlit Manor',
    skyTop: '#060a18',
    skyMid: '#0f1f3f',
    skyHorizon: '#1c3963',
    fogColor: '#0e1932',
    moonColor: '#edf5ff',
    moonHalo: '#93c5fd',
    grassBase: '#224247',
    grassLight: '#2e595b',
    grassDark: '#172e36',
    grassHighlight: '#417873',
    cobbleBase: '#5c6985',
    cobbleMortar: '#1b2233',
    curbColor: '#72809b',
    laneTrim: '#38bdf8',
    waterColor: '#134e6f',
    waterEmissive: '#08263b',
    treePalette: ['#1c3f42', '#1a364a', '#244b47', '#293e54'],
    ambientTint: '#293a66',
    sunTint: '#dcebff',
    rimTint: '#ffb464',
    previewBg: '#203f47',
    previewPath: '#6e7da0',
  },
  autumn: {
    id: 'autumn',
    name: 'Pumpkin Orchard',
    skyTop: '#120a1c',
    skyMid: '#261433',
    skyHorizon: '#472434',
    fogColor: '#1d1226',
    moonColor: '#fef3c7',
    moonHalo: '#fb923c',
    grassBase: '#382d20',
    grassLight: '#4f3d27',
    grassDark: '#261e15',
    grassHighlight: '#664c29',
    cobbleBase: '#635147',
    cobbleMortar: '#261c18',
    curbColor: '#786458',
    laneTrim: '#fb923c',
    waterColor: '#134e4a',
    waterEmissive: '#082927',
    treePalette: ['#9a3412', '#b45309', '#7c2d12', '#c2410c'],
    ambientTint: '#422c40',
    sunTint: '#ffe4c4',
    rimTint: '#fb923c',
    previewBg: '#3b2e21',
    previewPath: '#856c5d',
  },
  winter: {
    id: 'winter',
    name: 'Frosty Estate',
    skyTop: '#071122',
    skyMid: '#122647',
    skyHorizon: '#264670',
    fogColor: '#122038',
    moonColor: '#f0f9ff',
    moonHalo: '#7dd3fc',
    grassBase: '#425970',
    grassLight: '#617e99',
    grassDark: '#2d4054',
    grassHighlight: '#8fb2cc',
    cobbleBase: '#596e87',
    cobbleMortar: '#233142',
    curbColor: '#8ba0b8',
    laneTrim: '#67e8f9',
    waterColor: '#164e63',
    waterEmissive: '#0a2b38',
    treePalette: ['#244c5c', '#336173', '#4e7d8f', '#2d5166'],
    ambientTint: '#324b73',
    sunTint: '#e6f4ff',
    rimTint: '#93c5fd',
    previewBg: '#3e5873',
    previewPath: '#7b95b0',
  },
  marsh: {
    id: 'marsh',
    name: 'Misty Bog',
    skyTop: '#051414',
    skyMid: '#0d2929',
    skyHorizon: '#16403c',
    fogColor: '#0c1f20',
    moonColor: '#d1fae5',
    moonHalo: '#34d399',
    grassBase: '#1c332b',
    grassLight: '#28473b',
    grassDark: '#12211c',
    grassHighlight: '#386350',
    cobbleBase: '#465750',
    cobbleMortar: '#18221e',
    curbColor: '#586b62',
    laneTrim: '#34d399',
    waterColor: '#115e59',
    waterEmissive: '#072e2b',
    treePalette: ['#1c3b30', '#244736', '#18332c', '#2c5440'],
    ambientTint: '#204540',
    sunTint: '#d8f7eb',
    rimTint: '#4ade80',
    previewBg: '#1a362c',
    previewPath: '#5d7369',
  },
  crimson: {
    id: 'crimson',
    name: 'Blood-Moon Manor',
    skyTop: '#140610',
    skyMid: '#300b1d',
    skyHorizon: '#521429',
    fogColor: '#1d0a15',
    moonColor: '#fecdd3',
    moonHalo: '#fb7185',
    grassBase: '#30202d',
    grassLight: '#422a3c',
    grassDark: '#1e131d',
    grassHighlight: '#59374d',
    cobbleBase: '#564759',
    cobbleMortar: '#1e1721',
    curbColor: '#6f5c73',
    laneTrim: '#f43f5e',
    waterColor: '#6b1429',
    waterEmissive: '#360814',
    treePalette: ['#7f1d1d', '#9f1239', '#581c36', '#881337'],
    ambientTint: '#4a2638',
    sunTint: '#ffd6de',
    rimTint: '#fb7185',
    previewBg: '#362030',
    previewPath: '#7a637d',
  },
  crypt: {
    id: 'crypt',
    name: 'Ashen Catacombs',
    skyTop: '#090717',
    skyMid: '#1a1236',
    skyHorizon: '#2c1d57',
    fogColor: '#120d24',
    moonColor: '#ede9fe',
    moonHalo: '#a78bfa',
    grassBase: '#252238',
    grassLight: '#332e4c',
    grassDark: '#171526',
    grassHighlight: '#474069',
    cobbleBase: '#56526e',
    cobbleMortar: '#1c192b',
    curbColor: '#726d8f',
    laneTrim: '#c084fc',
    waterColor: '#3b1d6e',
    waterEmissive: '#1c0c38',
    treePalette: ['#2e2647', '#3b2f5c', '#231e38', '#46386b'],
    ambientTint: '#362c59',
    sunTint: '#e8e0ff',
    rimTint: '#c084fc',
    previewBg: '#27223d',
    previewPath: '#726c91',
  },
}

export const MAP_TIER_SPECS: Record<
  MapTier,
  { id: MapTier; label: string; color: string; bg: string; starBonus: number }
> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    color: '#4ade80',
    bg: 'rgba(74, 222, 128, 0.16)',
    starBonus: 0,
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.16)',
    starBonus: 5,
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    color: '#fb923c',
    bg: 'rgba(251, 146, 60, 0.16)',
    starBonus: 12,
  },
  expert: {
    id: 'expert',
    label: 'Expert',
    color: '#f87171',
    bg: 'rgba(248, 113, 113, 0.18)',
    starBonus: 20,
  },
}

export const MAP_TIER_ORDER: MapTier[] = ['beginner', 'intermediate', 'advanced', 'expert']

/**
 * Escalating 20-Round Story Campaign across all 4 Estate Tiers!
 * Gives every estate a full 4-Act tactical arc so players build out Tier 2–5 towers before advancing:
 * - Act I (Rd 1–5): Opening vanguard, Iron (Rd 3), Sneaky (Rd 4), Ember & Frost immunities (Rd 5)
 * - Act II (Rd 6–10): Heart Regen (Rd 6), Splitters (Rd 7), Armored Knights (Rd 9), First Ghost Ship (Rd 10!)
 * - Act III (Rd 11–15): Cloaked Blitz (Rd 11), Porcelain Golems (Rd 12), Twin Ships (Rd 14), First Ghost Boss (Rd 15!)
 * - Act IV (Rd 16–20): Phantom Steeds (Rd 16), Armored Porcelain Siege (Rd 17), Crimson Dreadnought (Rd 19),
 *                      and Grand Sanctuary Climax: Dreadnought + Sovereign Boss Armada (Rd 20!)
 */
function makeStoryWaves(tier: MapTier, pathCount: number): WaveDef[] {
  const m =
    tier === 'beginner' ? 1.0 : tier === 'intermediate' ? 1.07 : tier === 'advanced' ? 1.14 : 1.22
  const p = (i: number) => i % pathCount
  const c = (n: number) => Math.max(1, Math.round(n * m))
  const iv = (base: number) => Math.max(0.24, Number((base / Math.sqrt(m)).toFixed(2)))
  const isAdv = tier === 'advanced' || tier === 'expert'

  return [
    // ================= ACT I: THE FIRST HAUNTING (Rounds 1–5) =================
    {
      // Round 1: Clean, readable opening vanguard
      clearBonus: 28,
      groups: [
        { type: 'lantern', count: c(7), interval: iv(0.92), pathIndex: p(0) },
        { type: 'fast', count: c(4), interval: iv(0.76), pathIndex: p(1) },
      ],
    },
    {
      // Round 2: Steady dual-speed stream
      clearBonus: 32,
      groups: [
        { type: 'lantern', count: c(9), interval: iv(0.76), pathIndex: p(0) },
        { type: 'fast', count: c(7), interval: iv(0.62), pathIndex: p(1) },
      ],
    },
    {
      // Round 3: Introduces IRON GHOSTS (immune to Belfry & Aether — crack with Culverin, Lantern, or Alch!)
      clearBonus: 36,
      groups: [
        { type: 'lantern', count: c(9), interval: iv(0.7), pathIndex: p(0) },
        { type: 'iron', count: c(5), interval: iv(0.95), pathIndex: p(1) },
        { type: 'fast', count: c(6), interval: iv(0.56), pathIndex: p(0) },
      ],
    },
    {
      // Round 4: Introduces SNEAKY GHOSTS (stealth phasing!) + swift escorts
      clearBonus: 40,
      groups: [
        { type: 'sneaky', count: c(7), interval: iv(0.72), pathIndex: p(0) },
        { type: 'fast', count: c(9), interval: iv(0.5), pathIndex: p(1) },
        { type: 'lantern', count: c(7), interval: iv(0.64), pathIndex: p(2) },
      ],
    },
    {
      // Round 5 (Act I Milestone): EMBER WRAITHS, FROST BANSHEES & Heavy Dread Knights!
      clearBonus: 48,
      groups: [
        { type: 'ember', count: c(6), interval: iv(0.76), pathIndex: p(0) },
        { type: 'frost', count: c(6), interval: iv(0.76), pathIndex: p(1) },
        { type: 'heavy', count: c(3), interval: iv(1.15), pathIndex: p(0) },
      ],
    },

    // ================= ACT II: THE HAUNTING ESCALATES (Rounds 6–10 — Sharp Ramp!) =================
    {
      // Round 6: Immediate post-Round-5 difficulty surge — Heart Regen + Armored Iron + tight Fast flankers!
      clearBonus: 50,
      groups: [
        { type: 'regen', count: c(7), interval: iv(0.7), pathIndex: p(0) },
        { type: 'iron', count: c(6), interval: iv(0.74), pathIndex: p(1), armored: true },
        { type: 'fast', count: c(12), interval: iv(0.42), pathIndex: p(2) },
        { type: 'heavy', count: c(2), interval: iv(1.05), pathIndex: p(0) },
      ],
    },
    {
      // Round 7: Dense Split Ghost wave + Cloaked Sneaky flankers & relentless Fast sprinters!
      clearBonus: 54,
      groups: [
        { type: 'split', count: c(7), interval: iv(0.72), pathIndex: p(0) },
        { type: 'sneaky', count: c(8), interval: iv(0.54), pathIndex: p(1), cloaked: true },
        { type: 'fast', count: c(12), interval: iv(0.38), pathIndex: p(2), cloaked: isAdv },
        { type: 'ember', count: c(6), interval: iv(0.62), pathIndex: p(0) },
      ],
    },
    {
      // Round 8: Armored Elemental Shieldwall + Dread Knight Vanguard!
      clearBonus: 58,
      groups: [
        { type: 'heavy', count: c(4), interval: iv(0.95), pathIndex: p(0), armored: true },
        {
          type: 'ember',
          count: c(8),
          interval: iv(0.58),
          pathIndex: p(1),
          armored: tier !== 'beginner',
        },
        { type: 'frost', count: c(8), interval: iv(0.58), pathIndex: p(2), cloaked: true },
        { type: 'iron', count: c(7), interval: iv(0.64), pathIndex: p(0), armored: true },
        { type: 'regen', count: c(6), interval: iv(0.68), pathIndex: p(1) },
      ],
    },
    {
      // Round 9: Fortified Dread Knights + Armored Splitters + Cloaked Heart Regen!
      clearBonus: 62,
      groups: [
        { type: 'heavy', count: c(6), interval: iv(0.88), pathIndex: p(0), armored: true },
        { type: 'split', count: c(8), interval: iv(0.64), pathIndex: p(1), armored: true },
        {
          type: 'regen',
          count: c(7),
          interval: iv(0.6),
          pathIndex: p(2),
          armored: true,
          cloaked: tier !== 'beginner',
        },
        { type: 'sneaky', count: c(9), interval: iv(0.46), pathIndex: p(0) },
      ],
    },
    {
      // Round 10 (Act II Boss Milestone): GHOST SHIP VANGUARD + Armored Knights & Cloaked Blitz!
      clearBonus: 76,
      groups: [
        {
          type: 'ship',
          count: tier === 'expert' ? 2 : 1,
          interval: 2.6,
          pathIndex: p(0),
          armored: isAdv,
        },
        { type: 'heavy', count: c(5), interval: iv(0.86), pathIndex: p(1), armored: true },
        { type: 'ember', count: c(7), interval: iv(0.56), pathIndex: p(2), armored: true },
        { type: 'fast', count: c(12), interval: iv(0.36), pathIndex: p(0), cloaked: true },
      ],
    },

    // ================= ACT III: RISING SPECTERS (Rounds 11–15) =================
    {
      // Round 11: Relentless Cloaked Stealth Blitz (strict stealth-detection check!)
      clearBonus: 74,
      groups: [
        { type: 'fast', count: c(14), interval: iv(0.34), pathIndex: p(0), cloaked: true },
        { type: 'sneaky', count: c(11), interval: iv(0.44), pathIndex: p(1), armored: true },
        {
          type: 'iron',
          count: c(8),
          interval: iv(0.6),
          pathIndex: p(2),
          cloaked: true,
          armored: tier !== 'beginner',
        },
        { type: 'frost', count: c(8), interval: iv(0.54), pathIndex: p(0), armored: true },
      ],
    },
    {
      // Round 12: Introduces PORCELAIN GOLEMS (glazed armor shells bursting into 2 Split Ghosts!)
      clearBonus: 80,
      groups: [
        {
          type: 'porcelain',
          count: c(6),
          interval: iv(1.02),
          pathIndex: p(0),
          armored: tier !== 'beginner',
        },
        { type: 'regen', count: c(8), interval: iv(0.56), pathIndex: p(1), armored: true },
        { type: 'ember', count: c(8), interval: iv(0.54), pathIndex: p(2), armored: true },
        { type: 'heavy', count: c(5), interval: iv(0.84), pathIndex: p(0), armored: true },
      ],
    },
    {
      // Round 13: Armored Porcelain & Ghost Ship Combined Assault
      clearBonus: 86,
      groups: [
        {
          type: 'ship',
          count: tier === 'beginner' ? 1 : 2,
          interval: 2.7,
          pathIndex: p(0),
          armored: true,
        },
        { type: 'porcelain', count: c(7), interval: iv(0.92), pathIndex: p(1), armored: true },
        {
          type: 'frost',
          count: c(9),
          interval: iv(0.48),
          pathIndex: p(2),
          cloaked: true,
          armored: true,
        },
        { type: 'split', count: c(8), interval: iv(0.56), pathIndex: p(0), armored: true },
      ],
    },
    {
      // Round 14: Twin Armored Ghost Ships + Cloaked Heart Regen & Armored Heavies
      clearBonus: 92,
      groups: [
        { type: 'ship', count: 2, interval: 2.5, pathIndex: p(0), armored: true },
        { type: 'porcelain', count: c(6), interval: iv(0.88), pathIndex: p(1), armored: true },
        {
          type: 'regen',
          count: c(9),
          interval: iv(0.5),
          pathIndex: p(2),
          cloaked: true,
          armored: true,
        },
        { type: 'heavy', count: c(6), interval: iv(0.76), pathIndex: p(0), armored: true },
      ],
    },
    {
      // Round 15 (Act III Boss Milestone): PHANTOM SOVEREIGN (GHOST BOSS) + Twin Ship Escort!
      clearBonus: 112,
      groups: [
        {
          type: 'boss',
          count: 1,
          interval: 2.8,
          pathIndex: p(pathCount >= 2 ? 1 : 0),
          armored: isAdv,
        },
        { type: 'ship', count: 2, interval: 2.6, pathIndex: p(0), armored: true },
        { type: 'porcelain', count: c(7), interval: iv(0.82), pathIndex: p(2), armored: true },
        { type: 'sneaky', count: c(10), interval: iv(0.42), pathIndex: p(0), armored: true },
      ],
    },

    // ================= ACT IV: THE MIDNIGHT SIEGE (Rounds 16–20) =================
    {
      // Round 16: Introduces PHANTOM STEEDS (Ultra-fast Cloaked & Armored nightmare chargers!)
      clearBonus: 102,
      groups: [
        {
          type: 'wraith_knight',
          count: tier === 'beginner' ? 3 : c(4),
          interval: iv(1.18),
          pathIndex: p(0),
          armored: true,
        },
        { type: 'sneaky', count: c(12), interval: iv(0.38), pathIndex: p(1), armored: true },
        {
          type: 'split',
          count: c(9),
          interval: iv(0.54),
          pathIndex: p(2),
          cloaked: true,
          armored: true,
        },
        { type: 'ember', count: c(9), interval: iv(0.48), pathIndex: p(0), armored: true },
      ],
    },
    {
      // Round 17: Dense Armored Porcelain, Ship & Cloaked Heart Push
      clearBonus: 108,
      groups: [
        { type: 'ship', count: 2, interval: 2.3, pathIndex: p(0), armored: true },
        { type: 'porcelain', count: c(9), interval: iv(0.74), pathIndex: p(1), armored: true },
        {
          type: 'regen',
          count: c(10),
          interval: iv(0.46),
          pathIndex: p(2),
          cloaked: true,
          armored: true,
        },
        {
          type: 'iron',
          count: c(9),
          interval: iv(0.5),
          pathIndex: p(3),
          cloaked: true,
          armored: true,
        },
      ],
    },
    {
      // Round 18: Armored Ghost Ship Flotilla + Phantom Steed Cavalry
      clearBonus: 118,
      groups: [
        {
          type: 'ship',
          count: tier === 'beginner' ? 2 : 3,
          interval: 2.2,
          pathIndex: p(0),
          armored: true,
        },
        {
          type: 'wraith_knight',
          count: tier === 'beginner' ? 4 : c(5),
          interval: iv(0.96),
          pathIndex: p(1),
          armored: true,
        },
        {
          type: 'porcelain',
          count: c(8),
          interval: iv(0.72),
          pathIndex: p(2),
          armored: true,
          cloaked: isAdv,
        },
        {
          type: 'heavy',
          count: c(8),
          interval: iv(0.68),
          pathIndex: p(0),
          armored: true,
          cloaked: true,
        },
      ],
    },
    {
      // Round 19: Introduces CRIMSON DREADNOUGHT (releases 2 Ghost Ships!) + Elite Cavalry
      clearBonus: 132,
      groups: [
        {
          type: 'dreadnought',
          count: 1,
          interval: 3.2,
          pathIndex: p(0),
          armored: tier !== 'beginner',
        },
        { type: 'ship', count: 2, interval: 2.3, pathIndex: p(1), armored: true },
        {
          type: 'wraith_knight',
          count: tier === 'beginner' ? 4 : c(6),
          interval: iv(0.92),
          pathIndex: p(2),
          armored: true,
        },
        {
          type: 'regen',
          count: c(10),
          interval: iv(0.45),
          pathIndex: p(0),
          armored: true,
          cloaked: true,
        },
      ],
    },
    {
      // Round 20 (Grand 20-Round Sanctuary Climax): CRIMSON DREADNOUGHT + PHANTOM SOVEREIGN BOSS + ARMADA!
      clearBonus: 175,
      groups: [
        {
          type: 'dreadnought',
          count: tier === 'expert' ? 2 : 1,
          interval: 3.0,
          pathIndex: p(0),
          armored: true,
        },
        {
          type: 'boss',
          count: tier === 'expert' ? 2 : 1,
          interval: 2.8,
          pathIndex: p(pathCount >= 2 ? 1 : 0),
          armored: true,
        },
        { type: 'ship', count: 2, interval: 2.2, pathIndex: p(2), armored: true },
        {
          type: 'wraith_knight',
          count: tier === 'beginner' ? 5 : c(6),
          interval: iv(0.85),
          pathIndex: p(3),
          armored: true,
        },
        {
          type: 'porcelain',
          count: c(9),
          interval: iv(0.7),
          pathIndex: p(0),
          armored: true,
          cloaked: isAdv,
        },
        {
          type: 'iron',
          count: c(9),
          interval: iv(0.48),
          pathIndex: p(1),
          cloaked: true,
          armored: true,
        },
      ],
    },
  ]
}

/**
 * 24 Handcrafted, Structurally Unique Sanctuary Estates across 4 Difficulty Tiers & 6 Biomes!
 * Every waypoint sits on exact even grid coordinates (col * 2, row * 2) in [-16..16] x [-10..10].
 */
export const STORY_MAPS: HouseMapDef[] = [
  // =========================================================================
  // TIER 1: BEGINNER (Maps 1–6)
  // =========================================================================
  {
    level: 1,
    name: 'Lantern Bridge',
    subtitle: 'A grand figure-8 estate with a stone arch overpass crossing the main road.',
    tacticalNote: 'Build around the stone bridge to strike ghosts going both over and under!',
    biome: 'moonlit',
    tier: 'beginner',
    seed: 101,
    housePos: [14, 0, -6],
    houseRotY: -Math.PI / 2,
    houseStyle: 'hill',
    paths: [
      [
        [-16, 4],
        [-12, 4],
        [-12, -6],
        [0, -6],
        [0, 6],
        [-8, 6],
        [-8, 0],
        [8, 0],
        [8, -6],
        [12, -6],
      ],
    ],
    overpasses: [
      {
        x: 0,
        z: 0,
        axis: 'ns',
        height: 2.15,
        upperPathIndex: 0,
        upperSegmentIndex: 3, // segment [0, -6] -> [0, 6] arches OVER [-8, 0] -> [8, 0]
      },
    ],
    landmarks: [
      { col: 3, row: 3, kind: 'fountain' },
      { col: 6, row: 3, kind: 'crypt' },
      { col: -7, row: -4, kind: 'tree' },
      { col: 7, row: 1, kind: 'tree' },
      { col: -7, row: 4, kind: 'grave' },
      { col: 2, row: -4, kind: 'lamp' },
      { col: -3, row: -2, kind: 'lamp' },
      { col: -4, row: -5, kind: 'grave' },
    ],
    waves: makeStoryWaves('beginner', 1),
  },
  {
    level: 2,
    name: 'Pumpkin Switchback',
    subtitle: 'Four long harvest hairpins winding past glowing autumn orchards.',
    tacticalNote: 'Build inside the hairpin pockets so towers cover 3 parallel lanes.',
    biome: 'autumn',
    tier: 'beginner',
    seed: 102,
    housePos: [14, 0, -8],
    houseRotY: 0,
    houseStyle: 'hill',
    paths: [
      [
        [-16, 8],
        [-12, 8],
        [-12, -8],
        [-4, -8],
        [-4, 8],
        [4, 8],
        [4, -8],
        [10, -8],
        [10, 6],
        [14, 6],
        [14, -6],
      ],
    ],
    landmarks: [
      { col: 0, row: 0, kind: 'fountain' },
      { col: -4, row: 0, kind: 'crypt' },
      { col: -4, row: -2, kind: 'tree' },
      { col: -4, row: 2, kind: 'tree' },
      { col: -8, row: 1, kind: 'grave' },
      { col: 0, row: -3, kind: 'lamp' },
      { col: 0, row: 3, kind: 'lamp' },
      { col: 3, row: 5, kind: 'grave' },
    ],
    waves: makeStoryWaves('beginner', 1),
  },
  {
    level: 3,
    name: 'Frozen Spiral',
    subtitle: 'An inward snowy snail spiral circling your central frost-covered home.',
    tacticalNote: 'Place towers on the inner ring to fire outward across every turn.',
    biome: 'winter',
    tier: 'beginner',
    seed: 103,
    housePos: [0, 0, 0],
    houseRotY: -Math.PI / 2,
    houseStyle: 'courtyard',
    paths: [
      [
        [-16, -8],
        [14, -8],
        [14, 8],
        [-12, 8],
        [-12, -4],
        [8, -4],
        [8, 4],
        [-6, 4],
        [-6, 0],
        [-2, 0],
      ],
    ],
    landmarks: [
      { col: -8, row: 2, kind: 'crypt' },
      { col: -7, row: 4, kind: 'grave' },
      { col: 8, row: -5, kind: 'grave' },
      { col: 8, row: 5, kind: 'grave' },
      { col: -8, row: -1, kind: 'lamp' },
      { col: 5, row: 0, kind: 'grave' },
      { col: 0, row: -3, kind: 'lamp' },
      { col: 0, row: 3, kind: 'lamp' },
    ],
    waves: makeStoryWaves('beginner', 1),
  },
  {
    level: 4,
    name: 'Willow Pond Loop',
    subtitle:
      'A winding marshland lane circles a glowing lily pond and crosses a timber creek bridge.',
    tacticalNote: 'Line the pond banks with Belfries & Lanterns to cover both sides of the loop!',
    biome: 'marsh',
    tier: 'beginner',
    seed: 104,
    housePos: [14, 0, -6],
    houseRotY: -Math.PI / 2,
    houseStyle: 'hill',
    waterRects: [
      { c1: -2, r1: -1, c2: 1, r2: 1 },
      { c1: 0, r1: 2, c2: 0, r2: 5 },
    ],
    paths: [
      [
        [-16, 8],
        [-12, 8],
        [-12, -8],
        [-6, -8],
        [-6, 6],
        [8, 6],
        [8, -6],
        [12, -6],
      ],
    ],
    landmarks: [
      { col: -5, row: -1, kind: 'crypt' },
      { col: 2, row: -4, kind: 'fountain' },
      { col: -7, row: -4, kind: 'tree' },
      { col: 6, row: 4, kind: 'tree' },
      { col: -5, row: 3, kind: 'lamp' },
      { col: 2, row: 1, kind: 'lamp' },
      { col: 6, row: 1, kind: 'grave' },
      { col: -2, row: -4, kind: 'grave' },
    ],
    waves: makeStoryWaves('beginner', 1),
  },
  {
    level: 5,
    name: 'Crimson Promenade',
    subtitle:
      'Three sweeping grand avenues under a blood moon with wide straightaways and sharp turns.',
    tacticalNote:
      'Aim Soul Culverins straight down the three long avenues to pierce entire columns!',
    biome: 'crimson',
    tier: 'beginner',
    seed: 105,
    housePos: [14, 0, 6],
    houseRotY: -Math.PI / 2,
    houseStyle: 'twin',
    paths: [
      [
        [-16, -8],
        [12, -8],
        [12, -2],
        [-12, -2],
        [-12, 6],
        [12, 6],
      ],
    ],
    landmarks: [
      { col: 0, row: -3, kind: 'fountain' },
      { col: 0, row: 1, kind: 'crypt' },
      { col: -7, row: 1, kind: 'tree' },
      { col: 7, row: -3, kind: 'tree' },
      { col: -4, row: -3, kind: 'lamp' },
      { col: 4, row: 1, kind: 'lamp' },
      { col: -4, row: 5, kind: 'grave' },
      { col: 4, row: 5, kind: 'grave' },
    ],
    waves: makeStoryWaves('beginner', 1),
  },
  {
    level: 6,
    name: 'Crypt Cloister',
    subtitle:
      'An ancient ashen cloister where an east-west stone viaduct arches over the courtyard lane.',
    tacticalNote:
      'Tuck Spirit Lanterns & Alchemists beside the central viaduct to strike both decks!',
    biome: 'crypt',
    tier: 'beginner',
    seed: 106,
    housePos: [14, 0, -8],
    houseRotY: -Math.PI / 2,
    houseStyle: 'courtyard',
    paths: [
      [
        [-16, -6],
        [0, -6],
        [0, 8],
        [-10, 8],
        [-10, 0],
        [10, 0],
        [10, -8],
        [12, -8],
      ],
    ],
    overpasses: [
      {
        x: 0,
        z: 0,
        axis: 'ew',
        height: 2.15,
        upperPathIndex: 0,
        upperSegmentIndex: 4, // segment [-10, 0] -> [10, 0] arches OVER [0, -6] -> [0, 8]
      },
    ],
    landmarks: [
      { col: -3, row: 2, kind: 'fountain' },
      { col: 3, row: 3, kind: 'crypt' },
      { col: 7, row: 3, kind: 'tree' },
      { col: -7, row: 3, kind: 'tree' },
      { col: 3, row: -2, kind: 'lamp' },
      { col: -3, row: -2, kind: 'lamp' },
      { col: 7, row: 1, kind: 'grave' },
      { col: -7, row: -5, kind: 'grave' },
    ],
    waves: makeStoryWaves('beginner', 1),
  },

  // =========================================================================
  // TIER 2: INTERMEDIATE (Maps 7–12)
  // =========================================================================
  {
    level: 7,
    name: 'Twin Bridge Creek',
    subtitle: 'Two mossy bog lanes cross wooden bridges over a glowing emerald creek.',
    tacticalNote:
      'Guard the twin bridges—Spirit Lantern & Belfry combos on the east bank hit both!',
    biome: 'marsh',
    tier: 'intermediate',
    seed: 204,
    housePos: [14, 0, 0],
    houseRotY: -Math.PI / 2,
    houseStyle: 'twin',
    waterRects: [{ c1: 0, r1: -5, c2: 0, r2: 5 }],
    paths: [
      [
        [-16, -8],
        [-10, -8],
        [-10, -2],
        [-4, -2],
        [-4, -8],
        [4, -8],
        [4, -2],
        [10, -2],
        [10, 0],
        [12, 0],
      ],
      [
        [-16, 8],
        [-10, 8],
        [-10, 2],
        [-4, 2],
        [-4, 8],
        [4, 8],
        [4, 2],
        [10, 2],
        [10, 0],
        [12, 0],
      ],
    ],
    landmarks: [
      { col: -7, row: 0, kind: 'crypt' },
      { col: 4, row: -4, kind: 'fountain' },
      { col: 4, row: 4, kind: 'tree' },
      { col: -7, row: -2, kind: 'tree' },
      { col: -7, row: 2, kind: 'tree' },
      { col: 3, row: 0, kind: 'lamp' },
      { col: -3, row: -5, kind: 'grave' },
      { col: -3, row: 5, kind: 'grave' },
    ],
    waves: makeStoryWaves('intermediate', 2),
  },
  {
    level: 8,
    name: 'Moat Island Manor',
    subtitle: 'A moonlit castle moat rings a fortified central island with four bridges.',
    tacticalNote: 'Pack your strongest towers onto the moat island for 360-degree fire!',
    biome: 'moonlit',
    tier: 'intermediate',
    seed: 205,
    housePos: [0, 0, -8],
    houseRotY: 0,
    houseStyle: 'courtyard',
    waterRects: [
      { c1: -4, r1: -2, c2: -4, r2: 3 },
      { c1: 4, r1: -2, c2: 4, r2: 3 },
      { c1: -4, r1: 3, c2: 4, r2: 3 },
    ],
    paths: [
      [
        [-16, 6],
        [-12, 6],
        [-12, -2],
        [-6, -2],
        [-6, 2],
        [-2, 2],
        [-2, -4],
        [0, -4],
        [0, -6],
      ],
      [
        [16, 6],
        [12, 6],
        [12, -2],
        [6, -2],
        [6, 2],
        [2, 2],
        [2, -4],
        [0, -4],
        [0, -6],
      ],
    ],
    landmarks: [
      { col: -4, row: -4, kind: 'fountain' },
      { col: 4, row: -4, kind: 'crypt' },
      { col: -7, row: -4, kind: 'tree' },
      { col: 7, row: -4, kind: 'tree' },
      { col: 0, row: 0, kind: 'lamp' },
      { col: -2, row: 5, kind: 'grave' },
      { col: 2, row: 5, kind: 'grave' },
      { col: 0, row: 5, kind: 'lamp' },
    ],
    waves: makeStoryWaves('intermediate', 2),
  },
  {
    level: 9,
    name: 'Clover Overpass',
    subtitle: 'An autumn orchard clover crossing a tall timber-and-stone viaduct bridge.',
    tacticalNote: 'Seance Shrine + Banshee Chime beside the viaduct hit both upper & lower lanes!',
    biome: 'autumn',
    tier: 'intermediate',
    seed: 206,
    housePos: [14, 0, 4],
    houseRotY: Math.PI,
    houseStyle: 'twin',
    paths: [
      [
        [-16, -4],
        [-10, -4],
        [-10, -8],
        [-2, -8],
        [-2, 8],
        [-10, 8],
        [-10, 2],
        [6, 2],
        [6, -8],
        [12, -8],
        [12, 0],
        [14, 0],
        [14, 2],
      ],
    ],
    overpasses: [
      {
        x: -2,
        z: 2,
        axis: 'ns',
        height: 2.15,
        upperPathIndex: 0,
        upperSegmentIndex: 3, // segment [-2, -8] -> [-2, 8] arches OVER [-10, 2] -> [6, 2]
      },
    ],
    landmarks: [
      { col: -3, row: -2, kind: 'fountain' },
      { col: 2, row: 4, kind: 'crypt' },
      { col: -7, row: -4, kind: 'tree' },
      { col: -7, row: 4, kind: 'tree' },
      { col: 1, row: -2, kind: 'tree' },
      { col: 1, row: 4, kind: 'lamp' },
      { col: 1, row: -4, kind: 'lamp' },
      { col: -3, row: 3, kind: 'hedge' },
    ],
    waves: makeStoryWaves('intermediate', 1),
  },
  {
    level: 10,
    name: 'Frostbite Viaduct',
    subtitle:
      'Two snowy lanes intersect at a towering stone viaduct before merging at the east yard.',
    tacticalNote:
      'Build around the viaduct crossing & eastern merge to hit both frosty lanes at once!',
    biome: 'winter',
    tier: 'intermediate',
    seed: 210,
    housePos: [14, 0, 0],
    houseRotY: -Math.PI / 2,
    houseStyle: 'twin',
    paths: [
      [
        [-14, -8],
        [-2, -8],
        [-2, 6],
        [8, 6],
        [8, 0],
        [12, 0],
      ],
      [
        [-16, 4],
        [-10, 4],
        [-10, 0],
        [12, 0],
      ],
    ],
    overpasses: [
      {
        x: -2,
        z: 0,
        axis: 'ns',
        height: 2.15,
        upperPathIndex: 0,
        upperSegmentIndex: 1, // segment [-2, -8] -> [-2, 6] arches OVER [-10, 0] -> [12, 0]
      },
    ],
    landmarks: [
      { col: 2, row: -3, kind: 'fountain' },
      { col: -7, row: -2, kind: 'crypt' },
      { col: 6, row: -4, kind: 'tree' },
      { col: 6, row: 4, kind: 'tree' },
      { col: 2, row: 2, kind: 'lamp' },
      { col: -4, row: 4, kind: 'lamp' },
      { col: -7, row: 4, kind: 'grave' },
      { col: 2, row: -5, kind: 'grave' },
    ],
    waves: makeStoryWaves('intermediate', 2),
  },
  {
    level: 11,
    name: 'Sunken Crypt Basin',
    subtitle:
      'Twin spectral pools divide mirrored crypt avenues converging on a southern sanctuary.',
    tacticalNote: 'Fortify the central stone terrace between the sunken pools to guard both wings!',
    biome: 'crypt',
    tier: 'intermediate',
    seed: 211,
    housePos: [0, 0, 8],
    houseRotY: Math.PI,
    houseStyle: 'courtyard',
    waterRects: [
      { c1: -5, r1: 0, c2: -3, r2: 1 },
      { c1: 3, r1: 0, c2: 5, r2: 1 },
    ],
    paths: [
      [
        [-16, -8],
        [-2, -8],
        [-2, -4],
        [-14, -4],
        [-14, 6],
        [0, 6],
      ],
      [
        [16, -8],
        [2, -8],
        [2, -4],
        [14, -4],
        [14, 6],
        [0, 6],
      ],
    ],
    landmarks: [
      { col: 0, row: 0, kind: 'fountain' },
      { col: 0, row: -3, kind: 'crypt' },
      { col: -7, row: 4, kind: 'tree' },
      { col: 7, row: 4, kind: 'tree' },
      { col: -2, row: 2, kind: 'lamp' },
      { col: 2, row: 2, kind: 'lamp' },
      { col: -5, row: 5, kind: 'grave' },
      { col: 5, row: 5, kind: 'grave' },
    ],
    waves: makeStoryWaves('intermediate', 2),
  },
  {
    level: 12,
    name: 'Orchard Crossroads',
    subtitle:
      'Two harvest lanes cross an autumn creek before intersecting at an east-west stone bridge.',
    tacticalNote: 'Plague Alchemists & Aether Coils at the east overpass shred both merging lanes!',
    biome: 'autumn',
    tier: 'intermediate',
    seed: 212,
    housePos: [14, 0, -6],
    houseRotY: -Math.PI / 2,
    houseStyle: 'hill',
    waterRects: [{ c1: -5, r1: -5, c2: -5, r2: 5 }],
    paths: [
      [
        [-16, -4],
        [-6, -4],
        [-6, 2],
        [10, 2],
        [10, -6],
        [12, -6],
      ],
      [
        [-16, 8],
        [2, 8],
        [2, -6],
        [12, -6],
      ],
    ],
    overpasses: [
      {
        x: 2,
        z: 2,
        axis: 'ew',
        height: 2.15,
        upperPathIndex: 0,
        upperSegmentIndex: 2, // segment [-6, 2] -> [10, 2] arches OVER [2, 8] -> [2, -6]
      },
    ],
    landmarks: [
      { col: -2, row: -3, kind: 'fountain' },
      { col: 6, row: 4, kind: 'crypt' },
      { col: -7, row: -4, kind: 'tree' },
      { col: 7, row: 3, kind: 'tree' },
      { col: -2, row: 3, kind: 'lamp' },
      { col: 4, row: -1, kind: 'lamp' },
      { col: -7, row: 1, kind: 'grave' },
      { col: 3, row: 4, kind: 'grave' },
    ],
    waves: makeStoryWaves('intermediate', 2),
  },

  // =========================================================================
  // TIER 3: ADVANCED (Maps 13–18)
  // =========================================================================
  {
    level: 13,
    name: 'Double Canal Estate',
    subtitle: 'Two frozen canals divide the snowy yard into three tight bridge islands.',
    tacticalNote: 'Long-range Aether Coils & Silver Marksmen shoot right across both icy canals!',
    biome: 'winter',
    tier: 'advanced',
    seed: 307,
    housePos: [14, 0, 0],
    houseRotY: -Math.PI / 2,
    houseStyle: 'twin',
    waterRects: [
      { c1: -4, r1: -5, c2: -4, r2: 5 },
      { c1: 3, r1: -5, c2: 3, r2: 5 },
    ],
    paths: [
      [
        [-16, -8],
        [-12, -8],
        [-12, -4],
        [-2, -4],
        [-2, -8],
        [8, -8],
        [8, -2],
        [10, -2],
        [10, 0],
        [12, 0],
      ],
      [
        [-16, 8],
        [-12, 8],
        [-12, 4],
        [-2, 4],
        [-2, 8],
        [8, 8],
        [8, 2],
        [10, 2],
        [10, 0],
        [12, 0],
      ],
    ],
    landmarks: [
      { col: -6, row: 0, kind: 'crypt' },
      { col: 0, row: 0, kind: 'fountain' },
      { col: 0, row: -3, kind: 'lamp' },
      { col: 0, row: 3, kind: 'lamp' },
      { col: 6, row: -4, kind: 'tree' },
      { col: 6, row: 4, kind: 'tree' },
      { col: 1, row: 0, kind: 'hedge' },
      { col: 7, row: -5, kind: 'grave' },
    ],
    waves: makeStoryWaves('advanced', 2),
  },
  {
    level: 14,
    name: 'Crimson Courtyard',
    subtitle: 'Mirrored twin labyrinths climb toward a blood-moon courtyard mansion.',
    tacticalNote: 'Upgrade center-plaza towers to Level 3+ so they cover both wings.',
    biome: 'crimson',
    tier: 'advanced',
    seed: 308,
    housePos: [0, 0, -8],
    houseRotY: 0,
    houseStyle: 'courtyard',
    paths: [
      [
        [-14, 8],
        [-14, -6],
        [-10, -6],
        [-10, 8],
        [-4, 8],
        [-4, -2],
        [0, -2],
        [0, -6],
      ],
      [
        [14, 8],
        [14, -6],
        [10, -6],
        [10, 8],
        [4, 8],
        [4, -2],
        [0, -2],
        [0, -6],
      ],
    ],
    landmarks: [
      { col: 0, row: 2, kind: 'fountain' },
      { col: -4, row: -4, kind: 'crypt' },
      { col: 4, row: -4, kind: 'crypt' },
      { col: -6, row: 0, kind: 'lamp' },
      { col: 6, row: 0, kind: 'lamp' },
      { col: -4, row: 1, kind: 'grave' },
      { col: 4, row: 1, kind: 'grave' },
      { col: 0, row: 5, kind: 'lamp' },
    ],
    waves: makeStoryWaves('advanced', 2),
  },
  {
    level: 15,
    name: 'Bog Labyrinth',
    subtitle: 'Glowing swamp lagoons force ghosts onto asymmetric braided lanes.',
    tacticalNote: 'South lane ghosts arrive fast—set target rules to FIRST near the porch!',
    biome: 'marsh',
    tier: 'advanced',
    seed: 309,
    housePos: [14, 0, -2],
    houseRotY: -Math.PI / 2,
    houseStyle: 'hill',
    waterRects: [
      { c1: -5, r1: -2, c2: -3, r2: 0 },
      { c1: 1, r1: 1, c2: 3, r2: 3 },
      { c1: 2, r1: -4, c2: 4, r2: -3 },
    ],
    paths: [
      [
        [-16, -8],
        [-10, -8],
        [-10, 4],
        [-2, 4],
        [-2, -6],
        [0, -6],
        [0, -2],
        [12, -2],
      ],
      [
        [-6, 10],
        [-6, 8],
        [8, 8],
        [8, 0],
        [10, 0],
        [10, -2],
        [12, -2],
      ],
    ],
    landmarks: [
      { col: -7, row: -1, kind: 'tree' },
      { col: -7, row: 1, kind: 'crypt' },
      { col: -1, row: 0, kind: 'lamp' },
      { col: 6, row: 3, kind: 'fountain' },
      { col: 6, row: -4, kind: 'tree' },
      { col: 6, row: 5, kind: 'grave' },
      { col: -7, row: 4, kind: 'grave' },
      { col: 3, row: 0, kind: 'lamp' },
    ],
    waves: makeStoryWaves('advanced', 2),
  },
  {
    level: 16,
    name: 'Moonlit Causeway',
    subtitle:
      'Three shimmering lake basins force twin lanes across narrow stone causeways to the north keep.',
    tacticalNote:
      'Lock down the northern stone promenade where both causeway lanes funnel together!',
    biome: 'moonlit',
    tier: 'advanced',
    seed: 316,
    housePos: [0, 0, -8],
    houseRotY: 0,
    houseStyle: 'courtyard',
    waterRects: [
      { c1: -7, r1: 0, c2: -4, r2: 1 },
      { c1: -1, r1: 0, c2: 1, r2: 1 },
      { c1: 4, r1: 0, c2: 7, r2: 1 },
    ],
    paths: [
      [
        [-16, 8],
        [-10, 8],
        [-10, 6],
        [-6, 6],
        [-6, -6],
        [-4, -6],
        [-4, -2],
        [0, -2],
        [0, -6],
      ],
      [
        [16, 8],
        [10, 8],
        [10, 6],
        [6, 6],
        [6, -6],
        [4, -6],
        [4, -2],
        [0, -2],
        [0, -6],
      ],
    ],
    landmarks: [
      { col: -6, row: -3, kind: 'crypt' },
      { col: 6, row: -3, kind: 'crypt' },
      { col: 0, row: 4, kind: 'fountain' },
      { col: -7, row: -4, kind: 'tree' },
      { col: 7, row: -4, kind: 'tree' },
      { col: -2, row: 3, kind: 'lamp' },
      { col: 2, row: 3, kind: 'lamp' },
      { col: 0, row: 5, kind: 'grave' },
    ],
    waves: makeStoryWaves('advanced', 2),
  },
  {
    level: 17,
    name: 'Harvest Double-Bridge',
    subtitle:
      'Two braided autumn viaducts weave over and under each other in a double-bridge gauntlet.',
    tacticalNote:
      'Twin overpasses! Place Belfries & Lanterns beside both bridges for massive double coverage.',
    biome: 'autumn',
    tier: 'advanced',
    seed: 317,
    housePos: [14, 0, 0],
    houseRotY: -Math.PI / 2,
    houseStyle: 'twin',
    paths: [
      [
        [-16, -6],
        [-6, -6],
        [-6, 6],
        [4, 6],
        [4, -6],
        [10, -6],
        [10, 0],
        [12, 0],
      ],
      [
        [-16, 0],
        [-2, 0],
        [12, 0],
      ],
    ],
    overpasses: [
      {
        x: -6,
        z: 0,
        axis: 'ns',
        height: 2.15,
        upperPathIndex: 0,
        upperSegmentIndex: 1, // [-6, -6] -> [-6, 6] arches OVER [-16, 0] -> [-2, 0]
      },
      {
        x: 4,
        z: 0,
        axis: 'ew',
        height: 2.15,
        upperPathIndex: 1,
        upperSegmentIndex: 1, // [-2, 0] -> [12, 0] arches OVER [4, 6] -> [4, -6]
      },
    ],
    landmarks: [
      { col: -1, row: -3, kind: 'fountain' },
      { col: -1, row: 4, kind: 'crypt' },
      { col: 6, row: 4, kind: 'tree' },
      { col: -7, row: 4, kind: 'tree' },
      { col: -1, row: 2, kind: 'lamp' },
      { col: 6, row: -4, kind: 'lamp' },
      { col: 3, row: 5, kind: 'grave' },
      { col: -6, row: -5, kind: 'grave' },
    ],
    waves: makeStoryWaves('advanced', 2),
  },
  {
    level: 18,
    name: 'Glacier Switchyard',
    subtitle:
      'Three icy lanes cross a frozen northern fissure and converge on the southeast sanctuary.',
    tacticalNote:
      'Three lanes merge along the south avenue—stack Alchemists & Culverins on the final stretch!',
    biome: 'winter',
    tier: 'advanced',
    seed: 318,
    housePos: [14, 0, 6],
    houseRotY: -Math.PI / 2,
    houseStyle: 'hill',
    waterRects: [{ c1: -2, r1: -5, c2: -2, r2: 2 }],
    paths: [
      [
        [-16, -8],
        [-8, -8],
        [-8, -4],
        [6, -4],
        [6, 6],
        [12, 6],
      ],
      [
        [-16, 0],
        [10, 0],
        [10, 6],
        [12, 6],
      ],
      [
        [-16, 8],
        [0, 8],
        [0, 6],
        [12, 6],
      ],
    ],
    landmarks: [
      { col: 0, row: -4, kind: 'crypt' },
      { col: 6, row: -3, kind: 'fountain' },
      { col: -6, row: 2, kind: 'tree' },
      { col: 7, row: -4, kind: 'tree' },
      { col: 1, row: 2, kind: 'lamp' },
      { col: 4, row: -1, kind: 'lamp' },
      { col: -6, row: -1, kind: 'grave' },
      { col: 3, row: 5, kind: 'grave' },
    ],
    waves: makeStoryWaves('advanced', 3),
  },

  // =========================================================================
  // TIER 4: EXPERT (Maps 19–24)
  // =========================================================================
  {
    level: 19,
    name: 'Three-Gate Siege',
    subtitle: 'Three cursed portals strike from west, north, and south at once.',
    tacticalNote: 'Three gates! Lock down the east choke point before expanding outward.',
    biome: 'crypt',
    tier: 'expert',
    seed: 410,
    housePos: [14, 0, 0],
    houseRotY: -Math.PI / 2,
    houseStyle: 'courtyard',
    paths: [
      [
        [-16, 0],
        [-8, 0],
        [-8, -2],
        [4, -2],
        [4, 0],
        [12, 0],
      ],
      [
        [-10, -8],
        [-2, -8],
        [-2, -6],
        [8, -6],
        [8, 0],
        [12, 0],
      ],
      [
        [-10, 8],
        [-2, 8],
        [-2, 6],
        [8, 6],
        [8, 0],
        [12, 0],
      ],
    ],
    landmarks: [
      { col: -7, row: -3, kind: 'crypt' },
      { col: -7, row: 3, kind: 'crypt' },
      { col: 2, row: -2, kind: 'lamp' },
      { col: 2, row: 2, kind: 'lamp' },
      { col: -1, row: 1, kind: 'fountain' },
      { col: 6, row: -4, kind: 'tree' },
      { col: 6, row: 4, kind: 'tree' },
      { col: 6, row: -5, kind: 'grave' },
    ],
    waves: makeStoryWaves('expert', 3),
  },
  {
    level: 20,
    name: 'Blood-Moon Gauntlet',
    subtitle: 'A crimson river splits two fast, relentless sprint lanes.',
    tacticalNote: 'Short sprint lanes! Chilling Belfries + Shock Bell are essential on both banks.',
    biome: 'crimson',
    tier: 'expert',
    seed: 411,
    housePos: [14, 0, 0],
    houseRotY: -Math.PI / 2,
    houseStyle: 'twin',
    waterRects: [{ c1: -8, r1: 0, c2: 4, r2: 0 }],
    paths: [
      [
        [-16, -6],
        [-6, -6],
        [-6, -4],
        [4, -4],
        [4, -6],
        [10, -6],
        [10, 0],
        [12, 0],
      ],
      [
        [-16, 6],
        [-6, 6],
        [-6, 4],
        [4, 4],
        [4, 6],
        [10, 6],
        [10, 0],
        [12, 0],
      ],
    ],
    landmarks: [
      { col: 7, row: -4, kind: 'tree' },
      { col: 7, row: 4, kind: 'tree' },
      { col: -1, row: -4, kind: 'crypt' },
      { col: -1, row: 4, kind: 'crypt' },
      { col: 3, row: -1, kind: 'lamp' },
      { col: 3, row: 1, kind: 'lamp' },
      { col: -7, row: -5, kind: 'grave' },
      { col: -7, row: 5, kind: 'grave' },
    ],
    waves: makeStoryWaves('expert', 2),
  },
  {
    level: 21,
    name: 'Catacomb Citadel',
    subtitle: 'Four corner gates assault your central fortress across a spectral moat.',
    tacticalNote: 'Ultimate 4-way siege! Build a Seance Shrine core to supercharge all 4 bridges.',
    biome: 'crypt',
    tier: 'expert',
    seed: 412,
    housePos: [0, 0, 0],
    houseRotY: 0,
    houseStyle: 'courtyard',
    waterRects: [
      { c1: -3, r1: -4, c2: -3, r2: 4 },
      { c1: 3, r1: -4, c2: 3, r2: 4 },
    ],
    paths: [
      [
        [-16, -8],
        [-12, -8],
        [-12, -2],
        [-8, -2],
        [-8, -6],
        [-4, -6],
        [-4, 4],
        [0, 4],
        [0, 2],
      ],
      [
        [16, -8],
        [12, -8],
        [12, -2],
        [8, -2],
        [8, -6],
        [4, -6],
        [4, 4],
        [0, 4],
        [0, 2],
      ],
      [
        [-16, 8],
        [-12, 8],
        [-12, 2],
        [-8, 2],
        [-8, 6],
        [-4, 6],
        [-4, 4],
        [0, 4],
        [0, 2],
      ],
      [
        [16, 8],
        [12, 8],
        [12, 2],
        [8, 2],
        [8, 6],
        [4, 6],
        [4, 4],
        [0, 4],
        [0, 2],
      ],
    ],
    landmarks: [
      { col: -7, row: 0, kind: 'crypt' },
      { col: 7, row: 0, kind: 'crypt' },
      { col: 0, row: -4, kind: 'fountain' },
      { col: 0, row: 4, kind: 'fountain' },
      { col: -5, row: -5, kind: 'lamp' },
      { col: 5, row: -5, kind: 'lamp' },
      { col: -5, row: 5, kind: 'lamp' },
      { col: 5, row: 5, kind: 'lamp' },
    ],
    waves: makeStoryWaves('expert', 4),
  },
  {
    level: 22,
    name: 'Mire Convergence',
    subtitle:
      'Three fast swamp lanes race across glowing marsh canals straight for the east sanctuary.',
    tacticalNote:
      'The center lane sprints straight across! Hold the east canal & central merge immediately.',
    biome: 'marsh',
    tier: 'expert',
    seed: 422,
    housePos: [14, 0, 0],
    houseRotY: -Math.PI / 2,
    houseStyle: 'twin',
    waterRects: [
      { c1: -3, r1: -5, c2: -3, r2: -1 },
      { c1: -3, r1: 1, c2: -3, r2: 5 },
      { c1: 2, r1: -2, c2: 2, r2: 2 },
    ],
    paths: [
      [
        [-16, -8],
        [-10, -8],
        [-10, -6],
        [8, -6],
        [8, 0],
        [12, 0],
      ],
      [
        [-16, 0],
        [12, 0],
      ],
      [
        [-16, 8],
        [-10, 8],
        [-10, 6],
        [8, 6],
        [8, 0],
        [12, 0],
      ],
    ],
    landmarks: [
      { col: -1, row: -2, kind: 'crypt' },
      { col: -1, row: 2, kind: 'fountain' },
      { col: 6, row: -4, kind: 'tree' },
      { col: 6, row: 4, kind: 'tree' },
      { col: -6, row: -2, kind: 'lamp' },
      { col: -6, row: 2, kind: 'lamp' },
      { col: 0, row: -5, kind: 'grave' },
      { col: 0, row: 5, kind: 'grave' },
    ],
    waves: makeStoryWaves('expert', 3),
  },
  {
    level: 23,
    name: 'Eclipse Overpass',
    subtitle:
      'Three ruthless crimson portals storm the northern sanctuary—one charging straight over a stone viaduct.',
    tacticalNote:
      'Watch the south sprint lane racing straight over the viaduct—freeze & burst early!',
    biome: 'crimson',
    tier: 'expert',
    seed: 423,
    housePos: [0, 0, -8],
    houseRotY: 0,
    houseStyle: 'courtyard',
    paths: [
      [
        [-16, 2],
        [8, 2],
        [8, -4],
        [0, -4],
        [0, -6],
      ],
      [
        [16, -6],
        [10, -6],
        [10, 6],
        [4, 6],
        [4, -4],
        [0, -4],
        [0, -6],
      ],
      [
        [0, 10],
        [0, -6],
      ],
    ],
    overpasses: [
      {
        x: 0,
        z: 2,
        axis: 'ns',
        height: 2.15,
        upperPathIndex: 2,
        upperSegmentIndex: 0, // [0, 10] -> [0, -6] arches OVER [-16, 2] -> [8, 2]
      },
    ],
    landmarks: [
      { col: -5, row: -3, kind: 'crypt' },
      { col: -5, row: 3, kind: 'fountain' },
      { col: 7, row: 4, kind: 'tree' },
      { col: -7, row: -4, kind: 'tree' },
      { col: -2, row: -1, kind: 'lamp' },
      { col: 3, row: -1, kind: 'lamp' },
      { col: 7, row: 1, kind: 'grave' },
      { col: -3, row: 4, kind: 'grave' },
    ],
    waves: makeStoryWaves('expert', 3),
  },
  {
    level: 24,
    name: 'Grand Obsidian Keep',
    subtitle:
      'Four cardinal gates assault a central moated island keep across four wooden drawbridges.',
    tacticalNote:
      'The ultimate 4-bridge fortress! Pack the inner moat island with Seance Shrine & Elixir Brewer auras.',
    biome: 'moonlit',
    tier: 'expert',
    seed: 424,
    housePos: [0, 0, 0],
    houseRotY: 0,
    houseStyle: 'courtyard',
    waterRects: [
      { c1: -5, r1: -3, c2: -5, r2: 3 },
      { c1: 5, r1: -3, c2: 5, r2: 3 },
      { c1: -4, r1: -3, c2: 4, r2: -3 },
      { c1: -4, r1: 3, c2: 4, r2: 3 },
    ],
    paths: [
      [
        [-16, 0],
        [-4, 0],
        [-4, 4],
        [0, 4],
        [0, 2],
      ],
      [
        [16, 0],
        [4, 0],
        [4, 4],
        [0, 4],
        [0, 2],
      ],
      [
        [0, -10],
        [0, -4],
        [-4, -4],
        [-4, 4],
        [0, 4],
        [0, 2],
      ],
      [
        [0, 10],
        [0, 2],
      ],
    ],
    landmarks: [
      { col: -7, row: -3, kind: 'crypt' },
      { col: 7, row: -3, kind: 'crypt' },
      { col: -7, row: 3, kind: 'fountain' },
      { col: 7, row: 3, kind: 'fountain' },
      { col: -3, row: -1, kind: 'lamp' },
      { col: 3, row: -1, kind: 'lamp' },
      { col: -3, row: 4, kind: 'grave' },
      { col: 3, row: 4, kind: 'grave' },
    ],
    waves: makeStoryWaves('expert', 4),
  },
]

/**
 * Single source of truth for the full 17x11 buildable yard grid!
 * Every single tile without a prop, path, house, gate, or water moat is 100% buildable.
 */
export function buildMapTileLayout(mapDef: HouseMapDef): MapTileLayout {
  const tiles = new Map<
    string,
    { col: number; row: number; x: number; z: number; kind: TileKind }
  >()

  for (let col = GRID_MIN_COL; col <= GRID_MAX_COL; col++) {
    for (let row = GRID_MIN_ROW; row <= GRID_MAX_ROW; row++) {
      tiles.set(tileKey(col, row), {
        col,
        row,
        x: col * TILE_SIZE,
        z: row * TILE_SIZE,
        kind: 'open',
      })
    }
  }

  const mark = (col: number, row: number, kind: TileKind) => {
    const t = tiles.get(tileKey(col, row))
    if (t) t.kind = kind
  }

  // 1. Mark all water rects (rivers, moats, swamp pools)
  const waterSet = new Set<string>()
  const waterTiles: { x: number; z: number }[] = []
  if (mapDef.waterRects) {
    for (const rect of mapDef.waterRects) {
      const minC = Math.min(rect.c1, rect.c2)
      const maxC = Math.max(rect.c1, rect.c2)
      const minR = Math.min(rect.r1, rect.r2)
      const maxR = Math.max(rect.r1, rect.r2)
      for (let c = minC; c <= maxC; c++) {
        for (let r = minR; r <= maxR; r++) {
          const k = tileKey(c, r)
          if (!waterSet.has(k)) {
            waterSet.add(k)
            mark(c, r, 'water')
            waterTiles.push({ x: c * TILE_SIZE, z: r * TILE_SIZE })
          }
        }
      }
    }
  }

  // 2. Mark all orthogonal paths, gates, and auto-spawn wooden bridges where paths cross water!
  const pathSet = new Set<string>()
  const bridgeSet = new Set<string>()
  const bridges: MapBridgeDef[] = []

  for (const path of mapDef.paths) {
    for (let i = 0; i < path.length - 1; i++) {
      const c1 = Math.round(path[i][0] / TILE_SIZE)
      const r1 = Math.round(path[i][1] / TILE_SIZE)
      const c2 = Math.round(path[i + 1][0] / TILE_SIZE)
      const r2 = Math.round(path[i + 1][1] / TILE_SIZE)
      const dc = Math.sign(c2 - c1)
      const dr = Math.sign(r2 - r1)
      let c = c1
      let r = r1
      for (let guard = 0; guard < 40; guard++) {
        const k = tileKey(c, r)
        if (waterSet.has(k) && !bridgeSet.has(k)) {
          bridgeSet.add(k)
          bridges.push({
            x: c * TILE_SIZE,
            z: r * TILE_SIZE,
            rotY: dc !== 0 ? 0 : Math.PI / 2,
          })
        }
        mark(c, r, 'path')
        pathSet.add(k)
        if (c === c2 && r === r2) break
        c += dc
        r += dr
      }
    }
    const gc = Math.round(path[0][0] / TILE_SIZE)
    const gr = Math.round(path[0][1] / TILE_SIZE)
    mark(gc, gr, 'gate')
  }

  // 3. Mark Haunted House footprint (3x3 tiles around housePos, never overwriting paths)
  const hc = Math.round(mapDef.housePos[0] / TILE_SIZE)
  const hr = Math.round(mapDef.housePos[2] / TILE_SIZE)
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const k = tileKey(hc + dx, hr + dz)
      if (!pathSet.has(k)) {
        mark(hc + dx, hr + dz, 'house')
      }
    }
  }

  // 4. Mark curated interior props with strict geometric clearance guards against tracks, water, gates, overpasses, fences & house!
  const props: MapPropPlacement[] = []
  const gatePositions = mapDef.paths.map((p) => ({ x: p[0][0], z: p[0][1] }))
  const overpasses = mapDef.overpasses ?? []

  const isTileBlockedForLargeProp = (col: number, row: number): boolean => {
    const t = tiles.get(tileKey(col, row))
    if (!t) return false
    return t.kind === 'path' || t.kind === 'water' || t.kind === 'gate' || t.kind === 'house'
  }

  mapDef.landmarks.forEach((lm, idx) => {
    const k = tileKey(lm.col, lm.row)
    const cell = tiles.get(k)
    if (!cell || cell.kind !== 'open') return

    const isLarge = lm.kind === 'fountain' || lm.kind === 'crypt' || lm.kind === 'tree'

    // Large landmarks must NEVER touch an orthogonally adjacent track, water bank, gate, or house!
    if (isLarge) {
      if (
        isTileBlockedForLargeProp(lm.col - 1, lm.row) ||
        isTileBlockedForLargeProp(lm.col + 1, lm.row) ||
        isTileBlockedForLargeProp(lm.col, lm.row - 1) ||
        isTileBlockedForLargeProp(lm.col, lm.row + 1)
      ) {
        return
      }
      // Keep tree canopies inside the yard perimeter fences
      if (
        lm.kind === 'tree' &&
        (lm.row <= GRID_MIN_ROW ||
          lm.row >= GRID_MAX_ROW ||
          lm.col <= GRID_MIN_COL ||
          lm.col >= GRID_MAX_COL)
      ) {
        return
      }
      // Keep clear of other large props
      if (
        props.some(
          (other) =>
            (other.kind === 'fountain' || other.kind === 'crypt' || other.kind === 'tree') &&
            Math.hypot(other.x - cell.x, other.z - cell.z) < 3.4,
        )
      ) {
        return
      }
    }

    // Keep ALL props clear of GhostGate wide stone pillars & Overpass ramps
    if (
      gatePositions.some((gp) => Math.hypot(gp.x - cell.x, gp.z - cell.z) < (isLarge ? 3.2 : 2.3))
    ) {
      return
    }
    if (
      overpasses.some((ov) => {
        const along = ov.axis === 'ns' ? Math.abs(cell.z - ov.z) : Math.abs(cell.x - ov.x)
        const across = ov.axis === 'ns' ? Math.abs(cell.x - ov.x) : Math.abs(cell.z - ov.z)
        return along < 4.2 && across < (isLarge ? 3.1 : 1.9)
      })
    ) {
      return
    }

    // Find nearest cobblestone road tile so every directional prop faces naturally onto the walkway!
    let nearPathX = 0
    let nearPathZ = 0
    let nearPathDist = Infinity
    pathSet.forEach((pk) => {
      const pt = tiles.get(pk)
      if (!pt) return
      const d = Math.hypot(pt.x - cell.x, pt.z - cell.z)
      if (d < nearPathDist) {
        nearPathDist = d
        nearPathX = pt.x
        nearPathZ = pt.z
      }
    })
    const toRoadDx = nearPathX - cell.x
    const toRoadDz = nearPathZ - cell.z
    const cardinalToRoad =
      Math.abs(toRoadDx) > Math.abs(toRoadDz)
        ? toRoadDx >= 0
          ? Math.PI / 2
          : -Math.PI / 2
        : toRoadDz >= 0
          ? 0
          : Math.PI

    let rotY = ((mapDef.seed + idx * 37) % 12) * (Math.PI / 6)
    if (lm.kind === 'crypt') {
      // Crypt portico steps & iron gate face cleanly onto the nearest cobblestone walkway
      rotY = cardinalToRoad
    } else if (lm.kind === 'grave') {
      // Headstones & vigil candles face the nearest walkway (with tiny ±0.05 rad organic age charm)
      rotY = cardinalToRoad + (((mapDef.seed + idx * 13) % 3) - 1) * 0.05
    } else if (lm.kind === 'hedge') {
      // Wide planter box aligns cleanly parallel to the adjacent walkway
      rotY = Math.abs(toRoadDx) > Math.abs(toRoadDz) ? Math.PI / 2 : 0
    } else if (lm.kind === 'lamp') {
      // Lamp crossbar aligns cleanly with the nearest walkway
      rotY = Math.abs(toRoadDx) > Math.abs(toRoadDz) ? Math.PI / 2 : 0
    }

    cell.kind = 'prop'
    props.push({
      col: lm.col,
      row: lm.row,
      x: cell.x,
      z: cell.z,
      kind: lm.kind,
      rotY,
      scale: lm.kind === 'tree' ? 0.8 : 1.0,
      variant: idx % 3,
    })
  })

  // 5. Collect EVERY remaining open tile -> 100% buildable!
  const openTiles: { id: string; col: number; row: number; x: number; z: number }[] = []
  tiles.forEach((cell, id) => {
    if (cell.kind === 'open') {
      openTiles.push({ id, col: cell.col, row: cell.row, x: cell.x, z: cell.z })
    }
  })

  return {
    tileSize: TILE_SIZE,
    minCol: GRID_MIN_COL,
    maxCol: GRID_MAX_COL,
    minRow: GRID_MIN_ROW,
    maxRow: GRID_MAX_ROW,
    tiles,
    openTiles,
    props,
    waterTiles,
    bridges,
    overpasses: mapDef.overpasses ?? [],
  }
}

/**
 * Computes the exact Y-rotation so HauntedHouse's front door (+Z local)
 * ALWAYS faces directly onto the cobblestone sidewalk leading up to it.
 */
export function getHouseDoorRotY(mapDef: HouseMapDef): number {
  const [hx, , hz] = mapDef.housePos
  let sumDx = 0
  let sumDz = 0
  for (const path of mapDef.paths) {
    if (path.length === 0) continue
    let [ex, ez] = path[path.length - 1]
    if (Math.hypot(ex - hx, ez - hz) < 0.01 && path.length >= 2) {
      ;[ex, ez] = path[path.length - 2]
    }
    const dx = ex - hx
    const dz = ez - hz
    const len = Math.hypot(dx, dz)
    if (len > 0.001) {
      sumDx += dx / len
      sumDz += dz / len
    }
  }
  if (Math.hypot(sumDx, sumDz) > 0.01) {
    return Math.atan2(sumDx, sumDz)
  }
  return mapDef.houseRotY
}

/**
 * Computes exact smooth vertical elevation Y for any ghost walking along an Overpass segment!
 * - Flat bridge deck spans +/- 1.35 world units over the lower road (at full `ov.height`).
 * - Smooth linear stone ramps span from 1.35 to 3.75 world units on both sides of the deck.
 */
export function getPathElevationAt(
  mapDef: HouseMapDef,
  pathIndex: number,
  segmentIndex: number,
  x: number,
  z: number,
): number {
  const ops = mapDef.overpasses
  if (!ops || ops.length === 0) return 0
  for (let i = 0; i < ops.length; i++) {
    const ov: OverpassDef = ops[i]
    if (ov.upperPathIndex === pathIndex && ov.upperSegmentIndex === segmentIndex) {
      const dist = ov.axis === 'ns' ? Math.abs(z - ov.z) : Math.abs(x - ov.x)
      const deckHalf = 1.35
      const rampOuter = 3.75
      if (dist <= deckHalf) return ov.height
      if (dist < rampOuter) {
        const t = 1 - (dist - deckHalf) / (rampOuter - deckHalf)
        return ov.height * t
      }
    }
  }
  return 0
}
