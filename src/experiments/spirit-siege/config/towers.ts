import type { DifficultyId, TowerBranch, TowerLevel, TowerType } from '../types.ts'
import { DIFFICULTY_SPECS } from './rules.ts'
import { FIRE_TOWER_SPEC, ICE_TOWER_SPEC, type TowerSpec, ZAP_TOWER_SPEC } from './towerData.ts'

export type { BranchTierSpec, TowerBranchSpec, TowerSpec } from './towerData.ts'

export function getScaledCost(baseCost: number, difficulty: DifficultyId): number {
  return Math.round((baseCost * DIFFICULTY_SPECS[difficulty].costScale) / 5) * 5
}

const SUN_TOWER_SPEC: TowerSpec = {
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
}

const SNIPER_TOWER_SPEC: TowerSpec = {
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
}

const ALCH_TOWER_SPEC: TowerSpec = {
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
}

export const TOWER_SPECS: Record<TowerType, TowerSpec> = {
  fire: FIRE_TOWER_SPEC,
  ice: ICE_TOWER_SPEC,
  zap: ZAP_TOWER_SPEC,
  sun: SUN_TOWER_SPEC,
  sniper: SNIPER_TOWER_SPEC,
  alch: ALCH_TOWER_SPEC,
}

export function getTowerDisplayName(
  type: TowerType,
  level: TowerLevel,
  branch: TowerBranch,
): string {
  const sp = TOWER_SPECS[type]
  if (level === 1) {
    return sp.name
  }
  if (level === 2) {
    return sp.level2Name
  }
  const br = sp.branches.find((b) => b.id === branch)
  const tier = br?.tiers.find((t) => t.level === level)
  return tier?.name ?? br?.name ?? sp.name
}

export function getNextUpgradeSpec(
  type: TowerType,
  level: TowerLevel,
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
    if (!(br && tier)) {
      return null
    }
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
