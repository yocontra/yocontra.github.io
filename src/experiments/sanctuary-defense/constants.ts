import {
  BIOME_PALETTES,
  GRID_MAX_COL,
  GRID_MAX_ROW,
  GRID_MIN_COL,
  GRID_MIN_ROW,
  MAP_TIER_ORDER,
  MAP_TIER_SPECS,
  STORY_MAPS,
  TILE_SIZE,
  buildMapTileLayout,
  getHouseDoorRotY,
  getPathElevationAt,
  tileKey,
  worldToTile,
} from './maps'
import type {
  DailyGoal,
  DailyTwistId,
  DifficultyId,
  GhostType,
  HomeUpgradeId,
  HouseMapDef,
  PerkId,
  TowerBranch,
  TowerType,
} from './types'
export {
  BIOME_PALETTES,
  GRID_MAX_COL,
  GRID_MAX_ROW,
  GRID_MIN_COL,
  GRID_MIN_ROW,
  MAP_TIER_ORDER,
  MAP_TIER_SPECS,
  STORY_MAPS,
  TILE_SIZE,
  buildMapTileLayout,
  getHouseDoorRotY,
  getPathElevationAt,
  tileKey,
  worldToTile,
}

/** Coherent Paranormal Victorian typography & Gaslamp Brass / Ectoplasm / Mahogany palette. */
export const THEME = {
  fontFamily: "'Crimson Pro', 'Spectral', Georgia, 'Times New Roman', serif",
  displayFont: "'Cinzel', 'Trajan Pro', Georgia, 'Times New Roman', serif",
  uiFont: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  panelBg: '#120e17',
  panelBorder: 'rgba(201, 162, 75, 0.38)',
  gold: '#d4af37',
  parchment: '#f3e7ca',
  parchmentMuted: '#bfb08e',
  ghostCyan: '#5eb8a8',
  fireOrange: '#d97736',
  iceBlue: '#79a7c7',
  zapViolet: '#9d75b8',
  sunGold: '#e3c062',
  dangerRed: '#c9546b',
  goodGreen: '#52bfa4',
}

/** Game configuration schema. */
export const CONFIG = {
  // --- Game ---
  title: {
    value: 'Sanctuary Defense',
    type: 'string',
    label: 'Game Title',
    group: 'Game',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'Game',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'Game',
  },

  // --- Rules ---
  startingHouseHealth: {
    value: 20,
    type: 'number',
    label: 'Sanctuary Health',
    group: 'Rules',
    min: 5,
    max: 30,
    step: 1,
  },
  startingCoins: {
    value: 140,
    type: 'number',
    label: 'Starting Ghost Coins',
    group: 'Rules',
    min: 90,
    max: 260,
    step: 10,
  },
  ghostSpeedScale: {
    value: 1.0,
    type: 'number',
    label: 'Ghost Speed',
    group: 'Rules',
    min: 0.6,
    max: 1.6,
    step: 0.1,
  },
  towerDamageScale: {
    value: 1.0,
    type: 'number',
    label: 'Tower Power',
    group: 'Rules',
    min: 0.6,
    max: 1.8,
    step: 0.1,
  },
  shockBellCooldown: {
    value: 20,
    type: 'number',
    label: 'Shock Bell Recharge (s)',
    group: 'Rules',
    min: 10,
    max: 36,
    step: 2,
  },
  speedBoostCooldown: {
    value: 24,
    type: 'number',
    label: 'Speed Boost Recharge (s)',
    group: 'Rules',
    min: 12,
    max: 40,
    step: 2,
  },
  autoStartWaves: {
    value: false,
    type: 'boolean',
    label: 'Auto-Start Waves',
    group: 'Rules',
  },

  // --- Camera ---
  fov: {
    value: 46,
    type: 'number',
    label: 'Field of View',
    group: 'Camera',
    min: 30,
    max: 80,
    step: 2,
  },
  cameraX: {
    value: 0,
    type: 'number',
    label: 'Camera X',
    group: 'Camera',
  },
  cameraY: {
    value: 27,
    type: 'number',
    label: 'Camera Y',
    group: 'Camera',
  },
  cameraZ: {
    value: 25,
    type: 'number',
    label: 'Camera Z',
    group: 'Camera',
  },

  // --- Visuals ---
  backgroundColor: {
    value: '#0e172e',
    type: 'color',
    label: 'Background Color',
    group: 'Visuals',
  },
  primaryColor: {
    value: '#fbbf24',
    type: 'color',
    label: 'Primary Color',
    group: 'Visuals',
  },
  fontFamily: {
    value: "'Crimson Pro', 'Spectral', Georgia, 'Times New Roman', serif",
    type: 'string',
    label: 'Font Family',
    group: 'Visuals',
  },
  ambientColor: {
    value: '#253559',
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
    max: 4.0,
    step: 0.1,
  },
  sunColor: {
    value: '#d8e9ff',
    type: 'color',
    label: 'Moonlight Color',
    group: 'Visuals',
  },
  sunIntensity: {
    value: 4.8,
    type: 'number',
    label: 'Moonlight Intensity',
    group: 'Visuals',
    min: 3.0,
    max: 7.0,
    step: 0.2,
  },
  hemiSkyColor: {
    value: '#6d94de',
    type: 'color',
    label: 'Hemisphere Sky Color',
    group: 'Visuals',
  },
  hemiGroundColor: {
    value: '#182133',
    type: 'color',
    label: 'Hemisphere Ground Color',
    group: 'Visuals',
  },
  hemiIntensity: {
    value: 1.15,
    type: 'number',
    label: 'Hemisphere Intensity',
    group: 'Visuals',
    min: 0.5,
    max: 3.0,
    step: 0.1,
  },

  // --- Controls ---
  cameraPanSpeed: {
    value: 14,
    type: 'number',
    label: 'Camera Pan Speed',
    group: 'CONTROLS',
    min: 6,
    max: 24,
    step: 1,
  },
  touchDeadZone: {
    value: 0.14,
    type: 'number',
    label: 'Touch Dead Zone',
    group: 'CONTROLS',
  },
  touchSteerExpo: {
    value: 1.5,
    type: 'number',
    label: 'Touch Response Curve',
    group: 'CONTROLS',
  },

  // --- Physics ---
  gravity: {
    value: -9.81,
    type: 'number',
    label: 'Gravity',
    group: 'Physics',
    min: -30,
    max: 0,
    step: 0.5,
  },

  // --- System ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'System',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'System',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'System',
  },

  // --- Audio ---
  defaultMusicVolume: {
    value: 0.26,
    type: 'number',
    label: 'Default Music Volume',
    group: 'Audio',
    min: 0,
    max: 1,
    step: 0.05,
  },
  defaultSfxVolume: {
    value: 0.78,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'Audio',
    min: 0,
    max: 1,
    step: 0.05,
  },
}

/** Type helper for reading values in game code. */
export type ConfigKey = keyof typeof CONFIG

/** Gets a configuration value by key. */
export function getConfig<K extends ConfigKey>(key: K): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value
}

export const PRESETS = {}

export const TOTAL_STORY_LEVELS = STORY_MAPS.length
export const STORY_CAMPAIGN_ROUNDS = 20
export const CENTURY_MILESTONE_ROUND = 100

export interface DifficultySpec {
  id: DifficultyId
  label: string
  houseHpScale: number
  ghostHpScale: number
  ghostSpeedScale: number
  costScale: number
  scoreMult: number
  gemMult: number
  accentColor: string
}

export const DIFFICULTY_SPECS: Record<DifficultyId, DifficultySpec> = {
  normal: {
    id: 'normal',
    label: 'Normal',
    houseHpScale: 1.0,
    ghostHpScale: 1.0,
    ghostSpeedScale: 1.0,
    costScale: 1.0,
    scoreMult: 1.0,
    gemMult: 1.0,
    accentColor: '#38bdf8',
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    houseHpScale: 0.6,
    ghostHpScale: 1.28,
    ghostSpeedScale: 1.15,
    costScale: 1.1,
    scoreMult: 1.5,
    gemMult: 1.5,
    accentColor: '#fb923c',
  },
  nightmare: {
    id: 'nightmare',
    label: 'Nightmare',
    houseHpScale: 0.25,
    ghostHpScale: 1.55,
    ghostSpeedScale: 1.26,
    costScale: 1.2,
    scoreMult: 2.2,
    gemMult: 2.0,
    accentColor: '#f87171',
  },
}

export const DIFFICULTY_ORDER: DifficultyId[] = ['normal', 'hard', 'nightmare']

export function getScaledCost(baseCost: number, difficulty: DifficultyId): number {
  return Math.round((baseCost * DIFFICULTY_SPECS[difficulty].costScale) / 5) * 5
}

export interface BranchTierSpec {
  level: 3 | 4 | 5
  name: string
  desc: string
  cost: number
}

export interface TowerBranchSpec {
  id: TowerBranch
  name: string
  desc: string
  cost: number
  accentColor: string
  tiers: [BranchTierSpec, BranchTierSpec, BranchTierSpec]
}

export interface TowerSpec {
  type: TowerType
  name: string
  level2Name: string
  shortName: string
  hotkey: string
  cost: number
  upgrade2Cost: number
  color: string
  glowColor: string
  damage: number
  range: number
  fireRate: number // shots per second
  summary: string
  branches: [TowerBranchSpec, TowerBranchSpec]
}

export const TOWER_SPECS: Record<TowerType, TowerSpec> = {
  fire: {
    type: 'fire',
    name: 'Soul Culverin',
    level2Name: 'Twin Soul Culverin',
    shortName: 'Brazier',
    hotkey: '1',
    cost: 60,
    upgrade2Cost: 85,
    color: '#fb923c',
    glowColor: '#ff7b00',
    damage: 25,
    range: 6.4,
    fireRate: 1.24,
    summary:
      'STRAIGHT-LANE PIERCER: Fires linear soul-fire bolts piercing 3+ ghosts! Best down long straightaways; cracks Iron & burns Heart ghosts.',
    branches: [
      {
        id: 'big_flame',
        name: 'Hellfire Mortar',
        desc: 'Piercing brimstone lances that detonate in a fiery blast on final impact.',
        cost: 165,
        accentColor: '#ef4444',
        tiers: [
          {
            level: 3,
            name: 'Hellfire Mortar',
            desc: 'Heavy linear shell pierces 4 ghosts & blasts the end of the line.',
            cost: 165,
          },
          {
            level: 4,
            name: 'Brimstone Howitzer',
            desc: 'Rapid siege shells piercing 6 ghosts with explosive brimstone shockwaves.',
            cost: 440,
          },
          {
            level: 5,
            name: 'Phantom Crematorium',
            desc: 'Winged exorcist cannon firing devastating 8-pierce inferno shells.',
            cost: 1350,
          },
        ],
      },
      {
        id: 'coin_flame',
        name: 'Cursed Thurible',
        desc: 'Sprays a 3-bolt fan of golden soul-sparks for +30% extra Ghost Coins.',
        cost: 155,
        accentColor: '#facc15',
        tiers: [
          {
            level: 3,
            name: 'Cursed Thurible',
            desc: '3-way piercing ember fan that drops +30% extra Ghost Coins.',
            cost: 155,
          },
          {
            level: 4,
            name: 'Gilded Crucible',
            desc: '5-way molten fan & +40% Ghost Coins on every burned spirit.',
            cost: 410,
          },
          {
            level: 5,
            name: 'Sovereign Mint',
            desc: 'Blazing 5-bolt golden barrage showering +50% bonus coins every wave.',
            cost: 1250,
          },
        ],
      },
    ],
  },
  ice: {
    type: 'ice',
    name: 'Chilling Belfry',
    level2Name: 'Haunted Belfry',
    shortName: 'Belfry',
    hotkey: '2',
    cost: 65,
    upgrade2Cost: 90,
    color: '#38bdf8',
    glowColor: '#67e8f9',
    damage: 16,
    range: 4.5,
    fireRate: 0.92,
    summary:
      '360° RING TOLL: Best inside loops & bends! Every chime chills, damages & uncloaks ALL ghosts around it.',
    branches: [
      {
        id: 'deep_freeze',
        name: 'Tombstone Bell',
        desc: '360° glacial tolls freeze every surrounding ghost solid in ice.',
        cost: 175,
        accentColor: '#bae6fd',
        tiers: [
          {
            level: 3,
            name: 'Tombstone Bell',
            desc: 'Wide frost chime freezes nearby spirits solid in crystal blocks.',
            cost: 175,
          },
          {
            level: 4,
            name: 'Glacier Belfry',
            desc: 'Larger 360° freezing bell pulse locks down whole hairpin bends.',
            cost: 460,
          },
          {
            level: 5,
            name: 'Permafrost Cathedral',
            desc: 'Colossal freezing waves lock down entire late-game intersections.',
            cost: 1400,
          },
        ],
      },
      {
        id: 'weak_ice',
        name: 'Banshee Chime',
        desc: '360° wailing frost cracks armor & marks all nearby ghosts for +45% damage.',
        cost: 170,
        accentColor: '#22d3ee',
        tiers: [
          {
            level: 3,
            name: 'Banshee Chime',
            desc: '360° brittle aura cracks armor & amplifies ALL tower damage by +45%.',
            cost: 170,
          },
          {
            level: 4,
            name: 'Rime Carillon',
            desc: 'Rapid wide frost pulses shatter armor across packed lanes.',
            cost: 435,
          },
          {
            level: 5,
            name: 'Winter Ossuary',
            desc: 'Enormous chilling gale powers up every combo across the yard.',
            cost: 1320,
          },
        ],
      },
    ],
  },
  zap: {
    type: 'zap',
    name: 'Aether Coil',
    level2Name: 'Twin Aether Coil',
    shortName: 'Aether',
    hotkey: '3',
    cost: 85,
    upgrade2Cost: 110,
    color: '#c084fc',
    glowColor: '#d8b4fe',
    damage: 28,
    range: 6.1,
    fireRate: 0.98,
    summary:
      'CHAIN ARC CONDUIT: Best at packed crowds! Lightning leaps between ghosts (+2 jumps on chilled Shock Chains).',
    branches: [
      {
        id: 'multi_zap',
        name: 'Seance Pylon',
        desc: 'Forked ecto-lightning jumps across huge swarms of ghosts.',
        cost: 195,
        accentColor: '#a855f7',
        tiers: [
          {
            level: 3,
            name: 'Seance Pylon',
            desc: 'Arc lightning jumps through 5 ghosts at once.',
            cost: 195,
          },
          {
            level: 4,
            name: 'Tempest Spire',
            desc: 'Jumps across 8 ghosts with supercharged phantom bolts.',
            cost: 520,
          },
          {
            level: 5,
            name: 'Astral Conduit',
            desc: '12-target storm arcs shred dense Porcelain & Split swarms.',
            cost: 1650,
          },
        ],
      },
      {
        id: 'boss_beam',
        name: 'Ecto Spectrometer',
        desc: 'Sustained armor-piercing death-ray beam built for Heavy, Ship & Boss ghosts.',
        cost: 210,
        accentColor: '#f472b6',
        tiers: [
          {
            level: 3,
            name: 'Ecto Spectrometer',
            desc: 'Pierces armor & deals 1.8x focused ray damage to Giants & Bosses.',
            cost: 210,
          },
          {
            level: 4,
            name: 'Void Observatory',
            desc: '2.4x giant beam damage with rapid high-voltage discharges.',
            cost: 560,
          },
          {
            level: 5,
            name: 'Phantom Slicer',
            desc: '3.2x precision observatory ray built to erase Dreadnoughts & Bosses.',
            cost: 1850,
          },
        ],
      },
    ],
  },
  sun: {
    type: 'sun',
    name: 'Spirit Lantern',
    level2Name: 'Warden Lantern',
    shortName: 'Lantern',
    hotkey: '4',
    cost: 90,
    upgrade2Cost: 115,
    color: '#fde047',
    glowColor: '#fef08a',
    damage: 24,
    range: 4.4,
    fireRate: 0.94,
    summary:
      '8-WAY CORNER BURST: Best tucked inside 90° corners & loops! Fires 8 radial spirit bolts cracking Iron & triggering Ice Break.',
    branches: [
      {
        id: 'mega_blast',
        name: 'Exorcist Censer',
        desc: 'Fires 12→16 explosive radial spirit bolts in a blazing exorcism ring!',
        cost: 215,
        accentColor: '#f59e0b',
        tiers: [
          {
            level: 3,
            name: 'Exorcist Censer',
            desc: '12-way radial spirit bolt starburst + cracks all Iron & Porcelain shells.',
            cost: 215,
          },
          {
            level: 4,
            name: 'Wraith Pyre',
            desc: '12 heavy explosive bolts + pulsing golden exorcism ring clears bends.',
            cost: 580,
          },
          {
            level: 5,
            name: 'Purgatory Lantern',
            desc: '16-way radiant spirit storm & shattering blasts obliterate tight loops.',
            cost: 1900,
          },
        ],
      },
      {
        id: 'team_light',
        name: 'Seance Shrine',
        desc: 'Hallowed candlelight aura buffs nearby towers & grants Cloaked spirit sight!',
        cost: 195,
        accentColor: '#fef08a',
        tiers: [
          {
            level: 3,
            name: 'Seance Shrine',
            desc: 'Nearby towers attack +25% faster & see Cloaked spirits permanently!',
            cost: 195,
          },
          {
            level: 4,
            name: 'Sanctuary Obelisk',
            desc: '+38% speed, +15% damage & Cloaked sight for all nearby towers.',
            cost: 520,
          },
          {
            level: 5,
            name: 'Grand Ward Shrine',
            desc: '+55% speed, +25% damage & Cloaked sight across a wide sanctuary!',
            cost: 1700,
          },
        ],
      },
    ],
  },
  sniper: {
    type: 'sniper',
    name: 'Silver Marksman',
    level2Name: 'Belltower Marksman',
    shortName: 'Hunter',
    hotkey: '5',
    cost: 95,
    upgrade2Cost: 115,
    color: '#cbd5e1',
    glowColor: '#e2e8f0',
    damage: 44,
    range: 14.2,
    fireRate: 0.68,
    summary:
      'GLOBAL BACKLINE SNIPER: Place on any back tile! Estate-wide silver shots ignore Ember/Frost immunity & pick off leaks.',
    branches: [
      {
        id: 'rapid_shot',
        name: 'Silver Repeater',
        desc: 'Blazing full-auto silver gatling bolts with shrapnel splash.',
        cost: 195,
        accentColor: '#94a3b8',
        tiers: [
          {
            level: 3,
            name: 'Silver Repeater',
            desc: '2x faster full-auto silver bolts across the whole yard.',
            cost: 195,
          },
          {
            level: 4,
            name: 'Belfry Gatling',
            desc: 'Ultra-rapid silver barrage with shrapnel splash.',
            cost: 510,
          },
          {
            level: 5,
            name: 'Spectral Minigun',
            desc: 'Relentless global silver storm that shreds Steeds & Swarms.',
            cost: 1620,
          },
        ],
      },
      {
        id: 'heavy_cripple',
        name: 'Relic Rifle',
        desc: 'Armor-cracking silver lance that reveals Cloaked spirits & staggers Giants!',
        cost: 215,
        accentColor: '#e2e8f0',
        tiers: [
          {
            level: 3,
            name: 'Relic Rifle',
            desc: 'Cracks Iron/Armor, sees Cloaked ghosts & stuns targets briefly.',
            cost: 215,
          },
          {
            level: 4,
            name: 'Wraithbane Lance',
            desc: 'Huge armor-shattering rounds stagger Ghost Ships & Steeds.',
            cost: 575,
          },
          {
            level: 5,
            name: 'Sovereign Slayer',
            desc: 'Colossal silver lance cripples Dreadnoughts & melts Bosses!',
            cost: 1920,
          },
        ],
      },
    ],
  },
  alch: {
    type: 'alch',
    name: 'Plague Alchemist',
    level2Name: 'Acid Apothecary',
    shortName: 'Alch',
    hotkey: '6',
    cost: 80,
    upgrade2Cost: 105,
    color: '#34d399',
    glowColor: '#4ade80',
    damage: 19,
    range: 5.8,
    fireRate: 0.88,
    summary:
      'LINGERING ACID POOLS: Best at path merges! Shattered flasks leave bubbling ectoplasm pools that strip Iron & Armor.',
    branches: [
      {
        id: 'acid_melt',
        name: 'Acid Crucible',
        desc: 'Wide bubbling corrosive vats melt Porcelain, Iron & Armored shells.',
        cost: 175,
        accentColor: '#10b981',
        tiers: [
          {
            level: 3,
            name: 'Acid Crucible',
            desc: 'Larger 5s corrosive pools dissolve Iron immunity & armor.',
            cost: 175,
          },
          {
            level: 4,
            name: 'Plague Mortar',
            desc: 'Deals 2x corrosive damage to Porcelain, Heavy & Giant vessels.',
            cost: 465,
          },
          {
            level: 5,
            name: 'Blight Alchemist',
            desc: 'Huge lingering toxic deluges melt armored fleets & Porcelain shells.',
            cost: 1480,
          },
        ],
      },
      {
        id: 'war_brew',
        name: 'Elixir Brewer',
        desc: 'Buffs nearby towers with +22% DMG, +16% SPD & Iron-piercing shots!',
        cost: 185,
        accentColor: '#a3e635',
        tiers: [
          {
            level: 3,
            name: 'Elixir Brewer',
            desc: 'Nearby towers gain +22% DMG, +16% SPD & Iron-cracking acid!',
            cost: 185,
          },
          {
            level: 4,
            name: 'Tonic Distillery',
            desc: 'Nearby towers gain +34% DMG, +24% SPD & Armor-piercing acid!',
            cost: 495,
          },
          {
            level: 5,
            name: 'Eternal Apothecary',
            desc: 'Grand alchemical aura grants +48% DMG & +34% SPD to allies!',
            cost: 1600,
          },
        ],
      },
    ],
  },
}

export function getTowerDisplayName(
  type: TowerType,
  level: 1 | 2 | 3 | 4 | 5,
  branch: TowerBranch,
): string {
  const sp = TOWER_SPECS[type]
  if (level === 1) return sp.name
  if (level === 2) return sp.level2Name
  const br = sp.branches.find((b) => b.id === branch)
  const tier = br?.tiers.find((t) => t.level === level)
  return tier?.name ?? br?.name ?? sp.name
}

export function getNextUpgradeSpec(
  type: TowerType,
  level: 1 | 2 | 3 | 4 | 5,
  branch: TowerBranch,
): { name: string; desc: string; cost: number; accentColor: string } | null {
  const sp = TOWER_SPECS[type]
  if (level === 1) {
    return {
      name: sp.level2Name,
      desc: 'Stronger damage, faster shots & new tower build!',
      cost: sp.upgrade2Cost,
      accentColor: sp.color,
    }
  }
  if (level === 3 || level === 4) {
    const br = sp.branches.find((b) => b.id === branch)
    const tier = br?.tiers.find((t) => t.level === level + 1)
    if (!br || !tier) return null
    return {
      name: tier.name,
      desc: tier.desc,
      cost: tier.cost,
      accentColor: br.accentColor,
    }
  }
  return null
}

export const TOWER_ORDER: TowerType[] = ['fire', 'ice', 'zap', 'sun', 'sniper', 'alch']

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

export interface BonusPerkSpec {
  id: PerkId
  name: string
  desc: string
  badge: string
  color: string
}

export const BONUS_PERKS: BonusPerkSpec[] = [
  {
    id: 'longer_range',
    name: 'Longer Range',
    desc: 'All towers gain +20% reach across the yard.',
    badge: '+20% Range',
    color: '#38bdf8',
  },
  {
    id: 'wave_coins',
    name: 'Wave Bonus Coins',
    desc: 'Get +40 extra Ghost Coins after every wave.',
    badge: '+40 Coins/Wave',
    color: '#fbbf24',
  },
  {
    id: 'stronger_ice',
    name: 'Stronger Ice',
    desc: 'Ice slows last 50% longer and Ice Break hits +25% harder.',
    badge: 'Combo Boost',
    color: '#67e8f9',
  },
  {
    id: 'hot_sparks',
    name: 'Hot Sparks',
    desc: 'Fire burn deals double damage and lights up nearby ghosts.',
    badge: '2x Fire Burn',
    color: '#fb923c',
  },
  {
    id: 'fast_recharge',
    name: 'Fast Recharge',
    desc: 'Shock Bell and Speed Boost recharge 30% faster.',
    badge: '-30% Cooldown',
    color: '#c084fc',
  },
  {
    id: 'house_repair',
    name: 'Sanctuary Ward',
    desc: 'Restore +4 Sanctuary Health right now and gain +15% tower damage.',
    badge: '+4 HP & +15% DMG',
    color: '#4ade80',
  },
]

export interface HomeUpgradeSpec {
  id: HomeUpgradeId
  name: string
  desc: string
  maxLevel: number
  baseCost: number
  costStep: number
  color: string
}

export const HOME_UPGRADES: HomeUpgradeSpec[] = [
  {
    id: 'porch_lamps',
    name: 'Porch Lamps',
    desc: '+20 starting Ghost Coins & lights warm globe lamps around your sanctuary.',
    maxLevel: 3,
    baseCost: 15,
    costStep: 15,
    color: '#fbbf24',
  },
  {
    id: 'sturdy_roof',
    name: 'Sanctuary Wards',
    desc: '+2 max Sanctuary Health & crowns your roof with protective arcane spires.',
    maxLevel: 3,
    baseCost: 15,
    costStep: 15,
    color: '#4ade80',
  },
  {
    id: 'bright_windows',
    name: 'Hearth Windows',
    desc: '+10% tower damage & brightens your sanctuary stained-glass windows.',
    maxLevel: 3,
    baseCost: 20,
    costStep: 20,
    color: '#fb923c',
  },
  {
    id: 'lucky_bells',
    name: 'Yard Gaslamps',
    desc: '-10% special power recharge time & empowers your yard gaslamps.',
    maxLevel: 3,
    baseCost: 20,
    costStep: 20,
    color: '#c084fc',
  },
]

export interface DailyTwistSpec {
  id: DailyTwistId
  name: string
  desc: string
  badgeColor: string
}

export const DAILY_TWISTS: Record<DailyTwistId, DailyTwistSpec> = {
  none: {
    id: 'none',
    name: 'Clear Moonlight',
    desc: 'Classic sanctuary defense against the midnight horde.',
    badgeColor: '#60a5fa',
  },
  fast_ghosts: {
    id: 'fast_ghosts',
    name: 'Fast Ghosts',
    desc: 'Ghosts move 20% faster, but drop +20% Ghost Coins!',
    badgeColor: '#38bdf8',
  },
  foggy_night: {
    id: 'foggy_night',
    name: 'Foggy Night',
    desc: 'More Sneaky Ghosts appear — use Chilling Belfries, Seance Shrines, or Shock Bell!',
    badgeColor: '#c084fc',
  },
  double_boss: {
    id: 'double_boss',
    name: 'Double Boss',
    desc: 'Two Ghost Bosses march in the final wave for big Star Gem rewards!',
    badgeColor: '#f87171',
  },
}

// Maps and grid layout helpers are imported & re-exported from ./maps.ts above.

/** Deterministic date-based Daily Challenge info (changes every calendar day). */
export function getDailyChallengeInfo(): {
  dateLabel: string
  daySeed: number
  mapLevel: number
  twist: DailyTwistId
  goals: DailyGoal[]
} {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const d = now.getDate()
  const daySeed = y * 10000 + m * 100 + d
  const dateLabel = `${now.toLocaleString('en-US', { month: 'short' })} ${d}`
  const mapLevel = (daySeed % TOTAL_STORY_LEVELS) + 1
  const twists: DailyTwistId[] = ['fast_ghosts', 'foggy_night', 'double_boss']
  const twist = twists[daySeed % twists.length]

  const allGoalTemplates: Omit<DailyGoal, 'progress' | 'claimed'>[] = [
    {
      id: `g-${daySeed}-1`,
      kind: 'stop_ghosts',
      label: 'Stop 20 ghosts',
      target: 20,
      rewardGems: 15,
    },
    {
      id: `g-${daySeed}-2`,
      kind: 'trigger_combos',
      label: 'Trigger 4 tower combos',
      target: 4,
      rewardGems: 20,
    },
    {
      id: `g-${daySeed}-3`,
      kind: 'use_powers',
      label: 'Use Special Powers 2 times',
      target: 2,
      rewardGems: 15,
    },
    {
      id: `g-${daySeed}-4`,
      kind: 'upgrade_l3',
      label: 'Upgrade 1 tower to Level 3',
      target: 1,
      rewardGems: 20,
    },
    {
      id: `g-${daySeed}-5`,
      kind: 'early_wave',
      label: 'Start a wave early 2 times',
      target: 2,
      rewardGems: 15,
    },
  ]

  const offset = daySeed % allGoalTemplates.length
  const picked: DailyGoal[] = [0, 1, 2].map((i) => {
    const t = allGoalTemplates[(offset + i) % allGoalTemplates.length]
    return { ...t, progress: 0, claimed: false }
  })

  return { dateLabel, daySeed, mapLevel, twist, goals: picked }
}

export function getMapForLevel(level: number, dailyTwist: DailyTwistId = 'none'): HouseMapDef {
  const idx = Math.max(0, Math.min(STORY_MAPS.length - 1, level - 1))
  const base = STORY_MAPS[idx]
  if (dailyTwist === 'none') return base

  // Apply daily twist cleanly to a cloned 20-round wave list
  const waves = base.waves.map((w, wIdx) => {
    const groups = w.groups.map((g) => ({ ...g }))
    if (dailyTwist === 'foggy_night' && wIdx >= 2 && wIdx % 2 === 0) {
      groups.push({
        type: 'sneaky',
        count: Math.min(10, 3 + Math.floor(wIdx * 0.45)),
        interval: 0.72,
        pathIndex: wIdx % base.paths.length,
      })
    }
    if (dailyTwist === 'double_boss' && (wIdx === 14 || wIdx === base.waves.length - 1)) {
      groups.push({
        type: 'boss',
        count: 1,
        interval: 2.4,
        pathIndex: base.paths.length > 1 ? 1 : 0,
      })
    }
    return { ...w, groups }
  })

  return { ...base, waves }
}

/**
 * Generates any Round 1..Infinity for the 20-Round Campaign & 80–100+ Round Endless Freeplay!
 * Smoothly escalates across 4 Endless eras while capping entity counts for steady 60fps:
 * - Rd 21–45: Full Apex Build Era (Armored Ships, Dreadnought escorts, Phantom Steed packs)
 * - Rd 46–74: High Synergy Siege (Multi-Dreadnought convoys, Armored Bosses, Cloaked Porcelain)
 * - Rd 75–99: The Impossible Wall (~Rd 80 becomes punishingly lethal unless optimized to perfection!)
 * - Rd 100: THE CENTURY RECKONING — signature mythic armada unlocking the permanent Astral Century Crown!
 */
export function getWaveDefForRound(
  mapDef: HouseMapDef,
  roundNumber: number,
  dailyTwist: DailyTwistId = 'none',
): {
  groups: {
    type: GhostType
    count: number
    interval: number
    pathIndex?: number
    armored?: boolean
    cloaked?: boolean
  }[]
  clearBonus: number
} {
  if (roundNumber >= 1 && roundNumber <= mapDef.waves.length) {
    return mapDef.waves[roundNumber - 1]
  }

  const extra = Math.max(1, roundNumber - mapDef.waves.length) // 1 at Rd 21, 60 at Rd 80, 80 at Rd 100
  const paths = mapDef.paths.length
  const p = (i: number) => i % paths
  const tight = Math.max(0.18, 0.54 - extra * 0.0055)
  const groups: {
    type: GhostType
    count: number
    interval: number
    pathIndex?: number
    armored?: boolean
    cloaked?: boolean
  }[] = []

  if (roundNumber === CENTURY_MILESTONE_ROUND) {
    // SIGNATURE LANDMARK ROUND 100: THE CENTURY RECKONING!
    groups.push({
      type: 'dreadnought',
      count: 6,
      interval: 1.55,
      pathIndex: p(0),
      armored: true,
    })
    groups.push({
      type: 'boss',
      count: 4,
      interval: 1.85,
      pathIndex: p(1),
      armored: true,
    })
    groups.push({
      type: 'wraith_knight',
      count: 14,
      interval: 0.36,
      pathIndex: p(2),
      armored: true,
    })
    groups.push({
      type: 'ship',
      count: 6,
      interval: 1.25,
      pathIndex: p(3),
      armored: true,
    })
    groups.push({
      type: 'porcelain',
      count: 12,
      interval: 0.32,
      pathIndex: p(0),
      armored: true,
      cloaked: true,
    })
    return {
      groups,
      clearBonus: 500,
    }
  }

  const isMegaFleetRound = roundNumber % 10 === 0
  const isBossRound = roundNumber % 5 === 0
  const isWallEra = roundNumber >= 75

  if (isMegaFleetRound) {
    // Landmark 30 / 40 / 50 / 60 / 70 / 80 / 90 / 110+ Supreme Armada
    const dreadCount = Math.min(8, 2 + Math.floor(extra / 12))
    const bossCount = Math.min(5, 1 + Math.floor(extra / 16))
    const steedCount = Math.min(16, 4 + Math.floor(extra * 0.18))
    const porcCount = Math.min(14, 7 + Math.floor(extra * 0.12))
    groups.push({
      type: 'dreadnought',
      count: dreadCount,
      interval: Math.max(1.35, 2.9 - extra * 0.022),
      pathIndex: p(0),
      armored: roundNumber >= 30,
    })
    groups.push({
      type: 'wraith_knight',
      count: steedCount,
      interval: Math.max(0.32, 0.86 - extra * 0.008),
      pathIndex: p(1),
      armored: roundNumber >= 30,
    })
    groups.push({
      type: 'boss',
      count: bossCount,
      interval: Math.max(1.4, 2.6 - extra * 0.018),
      pathIndex: p(2),
      armored: roundNumber >= 40,
    })
    groups.push({
      type: 'porcelain',
      count: porcCount,
      interval: Math.max(0.3, 0.62 - extra * 0.005),
      pathIndex: p(3),
      armored: true,
      cloaked: isWallEra,
    })
  } else if (isBossRound) {
    // Landmark 25 / 35 / 45 / 55 / 65 / 75 / 85 / 95+ Dreadnought & Boss Siege
    const dreadCount = Math.min(6, 1 + Math.floor(extra / 14))
    groups.push({
      type: 'dreadnought',
      count: dreadCount,
      interval: Math.max(1.5, 3.1 - extra * 0.022),
      pathIndex: p(0),
      armored: roundNumber >= 35,
    })
    groups.push({
      type: 'ship',
      count: Math.min(7, 2 + Math.floor(extra / 11)),
      interval: Math.max(1.15, 2.0 - extra * 0.012),
      pathIndex: p(1),
      armored: true,
    })
    groups.push({
      type: 'boss',
      count: Math.min(4, 1 + Math.floor(extra / 22)),
      interval: 2.1,
      pathIndex: p(2),
      armored: roundNumber >= 55,
    })
    groups.push({
      type: 'wraith_knight',
      count: Math.min(12, 3 + Math.floor(extra * 0.14)),
      interval: Math.max(0.38, 0.78 - extra * 0.006),
      pathIndex: p(0),
      armored: roundNumber >= 45,
    })
  } else {
    const theme = roundNumber % 5
    if (theme === 1) {
      // Porcelain & Armored Immunity Wall (Ember + Frost + Iron + Porcelain)
      groups.push({
        type: 'porcelain',
        count: Math.min(14, 6 + Math.floor(extra * 0.14)),
        interval: Math.max(0.32, tight * 1.1),
        pathIndex: p(0),
        armored: true,
        cloaked: isWallEra,
      })
      groups.push({
        type: 'ember',
        count: Math.min(14, 8 + Math.floor(extra * 0.12)),
        interval: Math.max(0.24, tight * 0.85),
        pathIndex: p(1),
        armored: true,
      })
      groups.push({
        type: 'frost',
        count: Math.min(14, 8 + Math.floor(extra * 0.12)),
        interval: Math.max(0.24, tight * 0.85),
        pathIndex: p(2),
        cloaked: true,
        armored: roundNumber >= 50,
      })
      groups.push({
        type: 'iron',
        count: Math.min(12, 6 + Math.floor(extra * 0.1)),
        interval: 0.44,
        pathIndex: p(0),
        armored: true,
        cloaked: roundNumber >= 60,
      })
      if (isWallEra) {
        groups.push({
          type: 'dreadnought',
          count: Math.min(4, 1 + Math.floor((roundNumber - 70) / 10)),
          interval: 2.2,
          pathIndex: p(1),
          armored: true,
        })
      }
    } else if (theme === 2) {
      // Spectral Armada Rush (Ships + Dreadnought escort + Cloaked Splitters)
      groups.push({
        type: 'ship',
        count: Math.min(8, 2 + Math.floor(extra / 9)),
        interval: Math.max(1.05, 2.35 - extra * 0.018),
        pathIndex: p(0),
        armored: roundNumber >= 26,
      })
      if (roundNumber >= 27) {
        groups.push({
          type: 'dreadnought',
          count: Math.min(5, 1 + Math.floor((roundNumber - 25) / 16)),
          interval: Math.max(1.7, 2.9 - extra * 0.016),
          pathIndex: p(1),
          armored: roundNumber >= 47,
        })
      }
      groups.push({
        type: 'split',
        count: Math.min(14, 8 + Math.floor(extra * 0.12)),
        interval: 0.38,
        pathIndex: p(2),
        cloaked: true,
        armored: roundNumber >= 55,
      })
      groups.push({
        type: 'porcelain',
        count: Math.min(12, 5 + Math.floor(extra * 0.12)),
        interval: 0.52,
        pathIndex: p(0),
        armored: true,
      })
    } else if (theme === 3) {
      // Phantom Steed Stealth Cavalry (Speed & stealth detection exam!)
      groups.push({
        type: 'wraith_knight',
        count: Math.min(16, 4 + Math.floor(extra * 0.2)),
        interval: Math.max(0.34, 0.96 - extra * 0.01),
        pathIndex: p(0),
        armored: roundNumber >= 28,
      })
      groups.push({
        type: 'sneaky',
        count: Math.min(16, 10 + Math.floor(extra * 0.12)),
        interval: 0.28,
        pathIndex: p(1),
        armored: true,
      })
      groups.push({
        type: 'regen',
        count: Math.min(14, 8 + Math.floor(extra * 0.12)),
        interval: 0.4,
        pathIndex: p(2),
        cloaked: true,
        armored: true,
      })
      if (roundNumber >= 53) {
        groups.push({
          type: 'ship',
          count: Math.min(6, 2 + Math.floor((roundNumber - 50) / 14)),
          interval: 1.6,
          pathIndex: p(3),
          armored: true,
        })
      }
    } else {
      // Full Combined Arms Siege (Dreadnought + Ships + Armored Porcelain + Heart)
      groups.push({
        type: 'dreadnought',
        count: Math.min(6, 1 + Math.floor(extra / 13)),
        interval: Math.max(1.6, 2.8 - extra * 0.018),
        pathIndex: p(0),
        armored: roundNumber >= 34,
      })
      groups.push({
        type: 'porcelain',
        count: Math.min(14, 7 + Math.floor(extra * 0.12)),
        interval: Math.max(0.3, tight * 0.95),
        pathIndex: p(1),
        armored: true,
        cloaked: isWallEra,
      })
      groups.push({
        type: 'regen',
        count: Math.min(14, 8 + Math.floor(extra * 0.12)),
        interval: 0.38,
        pathIndex: p(2),
        armored: true,
        cloaked: roundNumber >= 44,
      })
      groups.push({
        type: 'wraith_knight',
        count: Math.min(12, 3 + Math.floor(extra * 0.14)),
        interval: Math.max(0.42, 0.82 - extra * 0.006),
        pathIndex: p(3),
        armored: roundNumber >= 40,
      })
    }
  }

  if (dailyTwist === 'foggy_night') {
    groups.push({
      type: 'sneaky',
      count: Math.min(10, 5 + Math.floor(extra * 0.1)),
      interval: 0.46,
      pathIndex: p(roundNumber),
    })
  }

  // Tight classic TD wave-clear bonus scaled smoothly across Rounds 21..100+
  return {
    groups,
    clearBonus: 48 + Math.min(115, Math.round(roundNumber * 1.6)),
  }
}
