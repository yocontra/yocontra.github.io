import type { MapBiome, MapTier } from '../types.ts'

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

const KEYS =
  'id name skyTop skyMid skyHorizon fogColor moonColor moonHalo grassBase grassLight grassDark grassHighlight cobbleBase cobbleMortar curbColor laneTrim waterColor waterEmissive treePalette ambientTint sunTint rimTint previewBg previewPath'.split(
    ' ',
  )

const BIOME_ROWS: readonly (readonly [string, string, string])[] = [
  [
    'moonlit|Moonlit Manor|#060a18|#0f1f3f|#1c3963|#0e1932|#edf5ff|#93c5fd',
    '#224247|#2e595b|#172e36|#417873|#5c6985|#1b2233|#72809b|#38bdf8',
    '#134e6f|#08263b|#1c3f42,#1a364a,#244b47,#293e54|#293a66|#dcebff|#ffb464|#203f47|#6e7da0',
  ],
  [
    'autumn|Pumpkin Orchard|#120a1c|#261433|#472434|#1d1226|#fef3c7|#fb923c',
    '#382d20|#4f3d27|#261e15|#664c29|#635147|#261c18|#786458|#fb923c',
    '#134e4a|#082927|#9a3412,#b45309,#7c2d12,#c2410c|#422c40|#ffe4c4|#fb923c|#3b2e21|#856c5d',
  ],
  [
    'winter|Frosty Estate|#071122|#122647|#264670|#122038|#f0f9ff|#7dd3fc',
    '#425970|#617e99|#2d4054|#8fb2cc|#596e87|#233142|#8ba0b8|#67e8f9',
    '#164e63|#0a2b38|#244c5c,#336173,#4e7d8f,#2d5166|#324b73|#e6f4ff|#93c5fd|#3e5873|#7b95b0',
  ],
  [
    'marsh|Misty Bog|#051414|#0d2929|#16403c|#0c1f20|#d1fae5|#34d399',
    '#1c332b|#28473b|#12211c|#386350|#465750|#18221e|#586b62|#34d399',
    '#115e59|#072e2b|#1c3b30,#244736,#18332c,#2c5440|#204540|#d8f7eb|#4ade80|#1a362c|#5d7369',
  ],
  [
    'crimson|Blood-Moon Manor|#140610|#300b1d|#521429|#1d0a15|#fecdd3|#fb7185',
    '#30202d|#422a3c|#1e131d|#59374d|#564759|#1e1721|#6f5c73|#f43f5e',
    '#6b1429|#360814|#7f1d1d,#9f1239,#581c36,#881337|#4a2638|#ffd6de|#fb7185|#362030|#7a637d',
  ],
  [
    'crypt|Ashen Catacombs|#090717|#1a1236|#2c1d57|#120d24|#ede9fe|#a78bfa',
    '#252238|#332e4c|#171526|#474069|#56526e|#1c192b|#726d8f|#c084fc',
    '#3b1d6e|#1c0c38|#2e2647,#3b2f5c,#231e38,#46386b|#362c59|#e8e0ff|#c084fc|#27223d|#726c91',
  ],
]

export const BIOME_PALETTES = Object.fromEntries(
  BIOME_ROWS.map((parts) => {
    const vals = parts.join('|').split('|')
    const obj: Record<string, unknown> = {}
    KEYS.forEach((k, i) => {
      obj[k] = k === 'treePalette' ? vals[i].split(',') : vals[i]
    })
    return [vals[0], obj]
  }),
) as unknown as Record<MapBiome, BiomePalette>

export const MAP_TIER_SPECS = Object.fromEntries(
  (
    [
      ['beginner|Beginner|#4ade80|rgba(74, 222, 128, 0.16)', 0],
      ['intermediate|Intermediate|#38bdf8|rgba(56, 189, 248, 0.16)', 5],
      ['advanced|Advanced|#fb923c|rgba(251, 146, 60, 0.16)', 12],
      ['expert|Expert|#f87171|rgba(248, 113, 113, 0.18)', 20],
    ] as const
  ).map(([meta, starBonus]) => {
    const [id, label, color, bg] = meta.split('|')
    return [id, { id, label, color, bg, starBonus }]
  }),
) as Record<MapTier, { id: MapTier; label: string; color: string; bg: string; starBonus: number }>

export const MAP_TIER_ORDER: MapTier[] = ['beginner', 'intermediate', 'advanced', 'expert']
