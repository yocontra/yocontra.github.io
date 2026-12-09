import type { TowerBranch, TowerType } from '../types.ts'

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
  fireRate: number
  summary: string
  branches: [TowerBranchSpec, TowerBranchSpec]
}

export const FIRE_TOWER_SPEC: TowerSpec = {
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
}

export const ICE_TOWER_SPEC: TowerSpec = {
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
}

export const ZAP_TOWER_SPEC: TowerSpec = {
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
}
