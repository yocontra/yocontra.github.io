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
