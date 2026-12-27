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
    'moonlit|Moonlit Manor|#0e1c3b|#1c3663|#3c5e8c|#1b3054|#f5f7ff|#93c5fd',
    '#244d44|#366b59|#16302d|#4b876b|#687691|#192130|#7e8ca6|#38bdf8',
    '#15526e|#0a2d40|#2b6659,#285a6b,#387864,#3b6580|#384e7d|#f5e6cc|#ffb05c|#264a46|#7484a3',
  ],
  [
    'autumn|Pumpkin Orchard|#1c1130|#3e2042|#7a3f3c|#362033|#fef3c7|#fb923c',
    '#473720|#664e2b|#2b2013|#8a6835|#756153|#241914|#8f7968|#fb923c',
    '#195c54|#0b2e2a|#b84518,#cc6819,#943515,#d45520|#5c3f52|#ffe6c7|#fb923c|#443421|#8f7968',
  ],
  [
    'winter|Frosty Estate|#0f2240|#1e3d6b|#446e9c|#244066|#f0f9ff|#93c5fd',
    '#486480|#6a8aa8|#2d4359|#90b0cc|#5f7591|#192636|#8ba4bf|#67e8f9',
    '#185b78|#0a2e40|#2e5f73,#3e758a,#578b9e,#36637d|#46628c|#e8f4ff|#93c5fd|#435f7d|#839cb8',
  ],
  [
    'marsh|Misty Bog|#0a2121|#153d3b|#2b6159|#153636|#d1fae5|#4ade80',
    '#224536|#32614a|#142b21|#44805f|#576b62|#16211c|#6e857b|#34d399',
    '#13594f|#082b27|#295c46,#356e51,#235042,#3d7a5b|#325e57|#dff7ee|#4ade80|#1f4032|#6c8279',
  ],
  [
    'crimson|Blood-Moon Manor|#1c0a17|#401228|#70243b|#301222|#fecdd3|#fb7185',
    '#3b2333|#523045|#23131f|#703f58|#635269|#1c1321|#7d6882|#f43f5e',
    '#66162d|#300915|#91222a,#ad2446,#6b2140,#991e42|#592f42|#ffdbe3|#fb7185|#382130|#7d6882',
  ],
  [
    'crypt|Ashen Catacombs|#120d2b|#271d52|#49387d|#211942|#ede9fe|#c4b5fd',
    '#322e4d|#47416b|#1e1b33|#61568c|#666182|#1c192b|#827ba1|#c084fc',
    '#3b2075|#1a0d38|#463b6e,#59498a,#3a315c,#665499|#4c4175|#ebe3ff|#c084fc|#322d4f|#8079a1',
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
