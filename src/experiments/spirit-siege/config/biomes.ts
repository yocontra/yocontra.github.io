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
    'moonlit|Moonlit Manor|#1b3466|#2f5594|#6a8ec4|#325487|#fffbeb|#bae6fd',
    '#3d7d5e|#5da678|#255242|#82c48c|#8c9bb8|#29344a|#a0afc9|#38bdf8',
    '#2282a3|#104863|#4ea87e,#4596a3,#64bd8a,#5d99b8|#5670a6|#ffecc7|#ffaa54|#3a785c|#97a8c7',
  ],
  [
    'autumn|Pumpkin Orchard|#2d1e4a|#63345e|#b86652|#59334d|#fff7d6|#fdba74',
    '#6b542c|#94763c|#45351c|#b58d46|#9c826e|#33251d|#b59984|#fb923c',
    '#257a70|#11403b|#e05e24,#f08a24,#bd471e,#f5732c|#8a647a|#ffebd2|#ffa952|#664e2b|#b59984',
  ],
  [
    'winter|Frosty Estate|#1c3a66|#38659e|#7fb2de|#436e9e|#ffffff|#bae6fd',
    '#7699ba|#a7c5de|#4d6e8f|#cfe6fa|#8aa3bf|#2c4057|#b2c8de|#67e8f9',
    '#2682a6|#114761|#4c94ad,#62abc2,#88c2d6,#5891b3|#7396c4|#f5faff|#93c5fd|#6d90b2|#a9c1d9',
  ],
  [
    'marsh|Misty Bog|#133b3b|#24615d|#4d9487|#265956|#ecfdf5|#6ee7b7',
    '#346b50|#4e946e|#1f4534|#6ec48f|#769184|#213029|#8fa89c|#34d399',
    '#1f8072|#0e423b|#459470,#56a87a,#3d8269,#60b585|#548f82|#ebfff7|#6ee7b7|#2f634a|#8da69a',
  ],
  [
    'crimson|Blood-Moon Manor|#2a1022|#591c38|#9c3852|#45192e|#ffe4e6|#fb7185',
    '#522e45|#75415e|#331a2b|#945573|#6e5a73|#221724|#8a7291|#f43f5e',
    '#7a1c38|#3b0c1a|#b8323e,#cf3559,#8f365a,#bf2e58|#784259|#ffe3e8|#ff8093|#4f2d42|#967d9c',
  ],
  [
    'crypt|Ashen Catacombs|#211a4a|#3f307d|#725bb5|#3b2d6e|#f5f3ff|#c4b5fd',
    '#4b4573|#6a629c|#2f2b4d|#8c7cc2|#857fa8|#26223b|#a099c4|#c084fc',
    '#532fa1|#271357|#6d5ea3,#836ec2,#5d508f,#937bd6|#7365a8|#f2edff|#d8b4fe|#4a4370|#9e97c2',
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
