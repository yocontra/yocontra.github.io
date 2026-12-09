import type { GhostType } from '../types.ts'

export interface GhostSpec {
  type: GhostType
  name: string
  hp: number
  speed: number
  reward: number
  score: number
  damage: number
  color: string
  glow: string
  scale: number
  tip: string
}

export const GHOST_SPECS: Record<GhostType, GhostSpec> = {
  fast: {
    type: 'fast',
    name: 'Fast Ghost',
    hp: 54,
    speed: 3.75,
    reward: 8,
    score: 30,
    damage: 1,
    color: '#38bdf8',
    glow: '#7dd3fc',
    scale: 0.85,
    tip: 'Sprints past weak defenses! Slow it with a Chilling Belfry.',
  },
  lantern: {
    type: 'lantern',
    name: 'Lantern Ghost',
    hp: 94,
    speed: 2.48,
    reward: 10,
    score: 45,
    damage: 1,
    color: '#34d399',
    glow: '#6ee7b7',
    scale: 1.0,
    tip: 'Marches in tight lines—line up a Soul Culverin or Aether Coil!',
  },
  ember: {
    type: 'ember',
    name: 'Ember Wraith',
    hp: 126,
    speed: 2.62,
    reward: 13,
    score: 65,
    damage: 2,
    color: '#f97316',
    glow: '#fde047',
    scale: 1.02,
    tip: 'IMMUNE to Soul Culverin! Stop it with Belfry, Aether Coil, Marksman, or Alchemist.',
  },
  frost: {
    type: 'frost',
    name: 'Frost Banshee',
    hp: 132,
    speed: 2.58,
    reward: 13,
    score: 65,
    damage: 2,
    color: '#bae6fd',
    glow: '#0ea5e9',
    scale: 1.02,
    tip: 'IMMUNE to Chilling Belfry slows! Melt it with Soul Culverin, Spirit Lantern, Aether, or Marksman.',
  },
  iron: {
    type: 'iron',
    name: 'Iron Ghost',
    hp: 155,
    speed: 1.98,
    reward: 15,
    score: 75,
    damage: 2,
    color: '#94a3b8',
    glow: '#f97316',
    scale: 1.08,
    tip: 'IMMUNE to Belfry & Aether! Crack its iron shell with Soul Culverin, Spirit Lantern, Alchemist, or Shock Bell.',
  },
  regen: {
    type: 'regen',
    name: 'Heart Ghost',
    hp: 148,
    speed: 2.38,
    reward: 15,
    score: 75,
    damage: 2,
    color: '#f472b6',
    glow: '#4ade80',
    scale: 1.04,
    tip: 'Regrows lost HP rapidly when left alone! Scorch it with a Soul Culverin or focus fire.',
  },
  sneaky: {
    type: 'sneaky',
    name: 'Sneaky Ghost',
    hp: 114,
    speed: 2.95,
    reward: 14,
    score: 80,
    damage: 2,
    color: '#a78bfa',
    glow: '#c4b5fd',
    scale: 0.98,
    tip: 'Turns invisible & surges faster! Reveal with Chilling Belfry, Seance Shrine, Relic Rifle, or Shock Bell.',
  },
  split: {
    type: 'split',
    name: 'Split Ghost',
    hp: 165,
    speed: 2.28,
    reward: 16,
    score: 90,
    damage: 2,
    color: '#a3e635',
    glow: '#bef264',
    scale: 1.12,
    tip: 'Splits into 2 Fast Ghosts unless shattered with a Belfry + Spirit Lantern Ice Break!',
  },
  heavy: {
    type: 'heavy',
    name: 'Heavy Ghost',
    hp: 295,
    speed: 1.74,
    reward: 20,
    score: 105,
    damage: 3,
    color: '#f87171',
    glow: '#fb7185',
    scale: 1.32,
    tip: 'Tough armored Dread Knight. Dissolve its shell with Alchemist, Banshee Chime, Spirit Lantern, or Spectrometer.',
  },
  porcelain: {
    type: 'porcelain',
    name: 'Porcelain Golem',
    hp: 420,
    speed: 2.16,
    reward: 25,
    score: 145,
    damage: 3,
    color: '#e7d7c1',
    glow: '#c084fc',
    scale: 1.24,
    tip: 'Hard glazed armor shell that bursts into 2 Split Ghosts! Melt with Alchemist, Spirit Lantern, or Marksman.',
  },
  wraith_knight: {
    type: 'wraith_knight',
    name: 'Phantom Steed',
    hp: 520,
    speed: 3.45,
    reward: 40,
    score: 260,
    damage: 5,
    color: '#312e81',
    glow: '#38bdf8',
    scale: 1.28,
    tip: 'CLOAKED & ARMORED nightmare charger! Reveal with Seance Shrine or Relic Rifle, then melt with Alch/Aether!',
  },
  ship: {
    type: 'ship',
    name: 'Ghost Ship',
    hp: 1080,
    speed: 1.26,
    reward: 60,
    score: 420,
    damage: 6,
    color: '#2dd4bf',
    glow: '#0ea5e9',
    scale: 1.25,
    tip: 'Floating spectral galleon! Resists slows & bursts into 1 Heavy + 2 Fast Ghosts when sunk.',
  },
  dreadnought: {
    type: 'dreadnought',
    name: 'Crimson Dreadnought',
    hp: 2700,
    speed: 1.0,
    reward: 130,
    score: 880,
    damage: 10,
    color: '#b91c1c',
    glow: '#fbbf24',
    scale: 1.48,
    tip: 'Colossal ironclad war-dirigible! Resists stuns & releases 2 Ghost Ships when destroyed.',
  },
  boss: {
    type: 'boss',
    name: 'Ghost King',
    hp: 2100,
    speed: 1.22,
    reward: 105,
    score: 680,
    damage: 8,
    color: '#fbbf24',
    glow: '#f43f5e',
    scale: 1.75,
    tip: 'Phantom Sovereign! Rallies allies, summons escorts, & unleashes elites in late rounds.',
  },
}

export interface ComboRecipe {
  readonly id: string
  readonly name: string
  readonly desc: string
  readonly color: string
}

export const COMBO_RECIPES: readonly ComboRecipe[] = [
  {
    id: 'Ice Break',
    name: 'Ice Break',
    desc: 'Spirit Lantern bolts shatter chilled ghosts for +50% burst & stop Split Ghosts!',
    color: '#79a7c7',
  },
  {
    id: 'Shock Chain',
    name: 'Shock Chain',
    desc: 'Aether Coil hits chilled ghost for +2 extra lightning jumps!',
    color: '#9d75b8',
  },
  {
    id: 'Coin Burn',
    name: 'Coin Burn',
    desc: 'Burning ghosts drop extra Coins & cuts Heart Ghost healing in half!',
    color: '#d4af37',
  },
]
