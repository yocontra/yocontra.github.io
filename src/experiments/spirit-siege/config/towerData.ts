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

const TOWER_TEXT = `
fire|Flame Cannon|Twin Flame Cannon|Flame|1|60|85|25|6.4|1.24|#fb923c|#ff7b00
STRAIGHT-LANE PIERCER: Fires linear soul-fire bolts piercing 3+ ghosts! Best down long straightaways; cracks Iron & burns Heart ghosts.
big_flame|Fire Mortar|#ef4444|Piercing fire lances that detonate in a fiery blast on final impact.
3|165|Fire Mortar|Heavy linear shell pierces 4 ghosts & blasts the end of the line.
4|440|Heavy Mortar|Rapid siege shells piercing 6 ghosts with explosive shockwaves.
5|1350|Inferno Cannon|Winged cannon firing devastating 8-pierce inferno shells.
coin_flame|Gold Burner|#facc15|Sprays a 3-bolt fan of golden embers for +30% extra Ghost Coins.
3|155|Gold Burner|3-way piercing ember fan that drops +30% extra Ghost Coins.
4|410|Treasure Brazier|5-way molten fan & +40% Ghost Coins on every burned spirit.
5|1250|Golden Furnace|Blazing 5-bolt golden barrage showering +50% bonus coins every wave.
===
ice|Frost Bell|Twin Frost Bell|Frost|2|65|90|16|4.5|0.92|#38bdf8|#67e8f9
360° RING TOLL: Best inside loops & bends! Every chime chills, damages & uncloaks ALL ghosts around it.
deep_freeze|Ice Freeze|#bae6fd|360° glacial tolls freeze every surrounding ghost solid in ice.
3|175|Ice Freeze|Wide frost chime freezes nearby spirits solid in crystal blocks.
4|460|Glacier Bell|Larger 360° freezing bell pulse locks down whole hairpin bends.
5|1400|Blizzard Tower|Colossal freezing waves lock down entire late-game intersections.
weak_ice|Chill Chime|#22d3ee|360° wailing frost cracks armor & marks all nearby ghosts for +45% damage.
3|170|Chill Chime|360° brittle aura cracks armor & amplifies ALL tower damage by +45%.
4|435|Frost Chime|Rapid wide frost pulses shatter armor across packed lanes.
5|1320|Winter Spire|Enormous chilling gale powers up every combo across the yard.
===
zap|Tesla Coil|Twin Tesla Coil|Tesla|3|85|110|28|6.1|0.98|#c084fc|#d8b4fe
CHAIN ARC CONDUIT: Best at packed crowds! Lightning leaps between ghosts (+2 jumps on chilled Shock Chains).
multi_zap|Chain Coil|#a855f7|Forked lightning jumps across huge swarms of ghosts.
3|195|Chain Coil|Arc lightning jumps through 5 ghosts at once.
4|520|Storm Spire|Jumps across 8 ghosts with supercharged bolts.
5|1650|Thunder Tower|12-target storm arcs shred dense Porcelain & Split swarms.
boss_beam|Shock Ray|#f472b6|Sustained armor-piercing ray built for Heavy, Ship & Boss ghosts.
3|210|Shock Ray|Pierces armor & deals 1.8x focused ray damage to Giants & Bosses.
4|560|Laser Spire|2.4x giant beam damage with rapid high-voltage discharges.
5|1850|Arc Cannon|3.2x precision ray built to erase Dreadnoughts & Bosses.
===
sun|Sun Lantern|Bright Lantern|Lantern|4|90|115|24|4.4|0.94|#fde047|#fef08a
8-WAY CORNER BURST: Best tucked inside 90° corners & loops! Fires 8 radial spirit bolts cracking Iron & triggering Ice Break.
mega_blast|Solar Burst|#f59e0b|Fires 12→16 explosive radial spirit bolts in a blazing ring!
3|215|Solar Burst|12-way radial spirit bolt starburst + cracks all Iron & Porcelain shells.
4|580|Sun Flare|12 heavy explosive bolts + pulsing golden ring clears bends.
5|1900|Supernova Lantern|16-way radiant spirit storm & shattering blasts obliterate tight loops.
team_light|Beacon Tower|#fef08a|Hallowed candlelight aura buffs nearby towers & grants Cloaked spirit sight!
3|195|Beacon Tower|Nearby towers attack +25% faster & see Cloaked spirits permanently!
4|520|Light Obelisk|+38% speed, +15% damage & Cloaked sight for all nearby towers.
5|1700|Grand Beacon|+55% speed, +25% damage & Cloaked sight across a wide area!
===
sniper|Sniper Tower|Sharpshooter|Sniper|5|95|115|44|14.2|0.68|#cbd5e1|#e2e8f0
GLOBAL BACKLINE SNIPER: Place on any back tile! Yard-wide silver shots ignore Ember/Frost immunity & pick off leaks.
rapid_shot|Rapid Rifle|#94a3b8|Blazing full-auto silver gatling bolts with shrapnel splash.
3|195|Rapid Rifle|2x faster full-auto silver bolts across the whole yard.
4|510|Gatling Tower|Ultra-rapid silver barrage with shrapnel splash.
5|1620|Minigun Tower|Relentless global silver storm that shreds Steeds & Swarms.
heavy_cripple|Heavy Rifle|#e2e8f0|Armor-cracking silver lance that reveals Cloaked spirits & staggers Giants!
3|215|Heavy Rifle|Cracks Iron/Armor, sees Cloaked ghosts & stuns targets briefly.
4|575|Silver Cannon|Huge armor-shattering rounds stagger Ghost Ships & Steeds.
5|1920|Boss Hunter|Colossal silver lance cripples Dreadnoughts & melts Bosses!
===
alch|Acid Lab|Alchemist|Acid|6|80|105|19|5.8|0.88|#34d399|#4ade80
LINGERING ACID POOLS: Best at path merges! Shattered flasks leave bubbling acid pools that strip Iron & Armor.
acid_melt|Acid Vat|#10b981|Wide bubbling corrosive vats melt Porcelain, Iron & Armored shells.
3|175|Acid Vat|Larger 5s corrosive pools dissolve Iron immunity & armor.
4|465|Acid Mortar|Deals 2x corrosive damage to Porcelain, Heavy & Giant vessels.
5|1480|Toxic Fountain|Huge lingering toxic deluges melt armored fleets & Porcelain shells.
war_brew|Potion Brewer|#a3e635|Buffs nearby towers with +22% DMG, +16% SPD & Iron-piercing shots!
3|185|Potion Brewer|Nearby towers gain +22% DMG, +16% SPD & Iron-cracking acid!
4|495|Elixir Lab|Nearby towers gain +34% DMG, +24% SPD & Armor-piercing acid!
5|1600|Master Alchemist|Grand alchemical aura grants +48% DMG & +34% SPD to allies!
`

const parseBranch = (lines: string[]): TowerBranchSpec => {
  const [id = '', name = '', accentColor = '', desc = ''] = (lines[0] ?? '').split('|')
  const tiers = lines.slice(1).map((l) => {
    const [lvl = '3', cost = '0', tName = '', tDesc = ''] = l.split('|')
    return { level: Number(lvl) as 3 | 4 | 5, name: tName, desc: tDesc, cost: Number(cost) }
  }) as [BranchTierSpec, BranchTierSpec, BranchTierSpec]
  return { id: id as TowerBranch, name, desc, cost: tiers[0].cost, accentColor, tiers }
}

export const ALL_TOWER_SPECS: Record<TowerType, TowerSpec> = Object.fromEntries(
  TOWER_TEXT.trim()
    .split('\n===\n')
    .map((block) => {
      const lines = block.trim().split('\n')
      const [
        type = '',
        name = '',
        level2Name = '',
        shortName = '',
        hotkey = '',
        sCost = '0',
        sU2 = '0',
        sDmg = '0',
        sRng = '0',
        sFr = '0',
        color = '',
        glowColor = '',
      ] = (lines[0] ?? '').split('|')
      const [cost = 0, upgrade2Cost = 0, damage = 0, range = 0, fireRate = 0] = [
        sCost,
        sU2,
        sDmg,
        sRng,
        sFr,
      ].map(Number)
      return [
        type,
        {
          type: type as TowerType,
          name,
          level2Name,
          shortName,
          hotkey,
          cost,
          upgrade2Cost,
          damage,
          range,
          fireRate,
          color,
          glowColor,
          summary: lines[1] ?? '',
          branches: [parseBranch(lines.slice(2, 6)), parseBranch(lines.slice(6, 10))],
        },
      ]
    }),
) as Record<TowerType, TowerSpec>
