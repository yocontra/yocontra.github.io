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
fire|Soul Culverin|Twin Soul Culverin|Brazier|1|60|85|25|6.4|1.24|#fb923c|#ff7b00
STRAIGHT-LANE PIERCER: Fires linear soul-fire bolts piercing 3+ ghosts! Best down long straightaways; cracks Iron & burns Heart ghosts.
big_flame|Hellfire Mortar|#ef4444|Piercing brimstone lances that detonate in a fiery blast on final impact.
3|165|Hellfire Mortar|Heavy linear shell pierces 4 ghosts & blasts the end of the line.
4|440|Brimstone Howitzer|Rapid siege shells piercing 6 ghosts with explosive brimstone shockwaves.
5|1350|Phantom Crematorium|Winged exorcist cannon firing devastating 8-pierce inferno shells.
coin_flame|Cursed Thurible|#facc15|Sprays a 3-bolt fan of golden soul-sparks for +30% extra Ghost Coins.
3|155|Cursed Thurible|3-way piercing ember fan that drops +30% extra Ghost Coins.
4|410|Gilded Crucible|5-way molten fan & +40% Ghost Coins on every burned spirit.
5|1250|Sovereign Mint|Blazing 5-bolt golden barrage showering +50% bonus coins every wave.
===
ice|Chilling Belfry|Haunted Belfry|Belfry|2|65|90|16|4.5|0.92|#38bdf8|#67e8f9
360° RING TOLL: Best inside loops & bends! Every chime chills, damages & uncloaks ALL ghosts around it.
deep_freeze|Tombstone Bell|#bae6fd|360° glacial tolls freeze every surrounding ghost solid in ice.
3|175|Tombstone Bell|Wide frost chime freezes nearby spirits solid in crystal blocks.
4|460|Glacier Belfry|Larger 360° freezing bell pulse locks down whole hairpin bends.
5|1400|Permafrost Cathedral|Colossal freezing waves lock down entire late-game intersections.
weak_ice|Banshee Chime|#22d3ee|360° wailing frost cracks armor & marks all nearby ghosts for +45% damage.
3|170|Banshee Chime|360° brittle aura cracks armor & amplifies ALL tower damage by +45%.
4|435|Rime Carillon|Rapid wide frost pulses shatter armor across packed lanes.
5|1320|Winter Ossuary|Enormous chilling gale powers up every combo across the yard.
===
zap|Aether Coil|Twin Aether Coil|Aether|3|85|110|28|6.1|0.98|#c084fc|#d8b4fe
CHAIN ARC CONDUIT: Best at packed crowds! Lightning leaps between ghosts (+2 jumps on chilled Shock Chains).
multi_zap|Seance Pylon|#a855f7|Forked ecto-lightning jumps across huge swarms of ghosts.
3|195|Seance Pylon|Arc lightning jumps through 5 ghosts at once.
4|520|Tempest Spire|Jumps across 8 ghosts with supercharged phantom bolts.
5|1650|Astral Conduit|12-target storm arcs shred dense Porcelain & Split swarms.
boss_beam|Ecto Spectrometer|#f472b6|Sustained armor-piercing death-ray beam built for Heavy, Ship & Boss ghosts.
3|210|Ecto Spectrometer|Pierces armor & deals 1.8x focused ray damage to Giants & Bosses.
4|560|Void Observatory|2.4x giant beam damage with rapid high-voltage discharges.
5|1850|Phantom Slicer|3.2x precision observatory ray built to erase Dreadnoughts & Bosses.
===
sun|Spirit Lantern|Warden Lantern|Lantern|4|90|115|24|4.4|0.94|#fde047|#fef08a
8-WAY CORNER BURST: Best tucked inside 90° corners & loops! Fires 8 radial spirit bolts cracking Iron & triggering Ice Break.
mega_blast|Exorcist Censer|#f59e0b|Fires 12→16 explosive radial spirit bolts in a blazing exorcism ring!
3|215|Exorcist Censer|12-way radial spirit bolt starburst + cracks all Iron & Porcelain shells.
4|580|Wraith Pyre|12 heavy explosive bolts + pulsing golden exorcism ring clears bends.
5|1900|Purgatory Lantern|16-way radiant spirit storm & shattering blasts obliterate tight loops.
team_light|Seance Shrine|#fef08a|Hallowed candlelight aura buffs nearby towers & grants Cloaked spirit sight!
3|195|Seance Shrine|Nearby towers attack +25% faster & see Cloaked spirits permanently!
4|520|Sanctuary Obelisk|+38% speed, +15% damage & Cloaked sight for all nearby towers.
5|1700|Grand Ward Shrine|+55% speed, +25% damage & Cloaked sight across a wide sanctuary!
===
sniper|Silver Marksman|Belltower Marksman|Hunter|5|95|115|44|14.2|0.68|#cbd5e1|#e2e8f0
GLOBAL BACKLINE SNIPER: Place on any back tile! Estate-wide silver shots ignore Ember/Frost immunity & pick off leaks.
rapid_shot|Silver Repeater|#94a3b8|Blazing full-auto silver gatling bolts with shrapnel splash.
3|195|Silver Repeater|2x faster full-auto silver bolts across the whole yard.
4|510|Belfry Gatling|Ultra-rapid silver barrage with shrapnel splash.
5|1620|Spectral Minigun|Relentless global silver storm that shreds Steeds & Swarms.
heavy_cripple|Relic Rifle|#e2e8f0|Armor-cracking silver lance that reveals Cloaked spirits & staggers Giants!
3|215|Relic Rifle|Cracks Iron/Armor, sees Cloaked ghosts & stuns targets briefly.
4|575|Wraithbane Lance|Huge armor-shattering rounds stagger Ghost Ships & Steeds.
5|1920|Sovereign Slayer|Colossal silver lance cripples Dreadnoughts & melts Bosses!
===
alch|Plague Alchemist|Acid Apothecary|Alch|6|80|105|19|5.8|0.88|#34d399|#4ade80
LINGERING ACID POOLS: Best at path merges! Shattered flasks leave bubbling ectoplasm pools that strip Iron & Armor.
acid_melt|Acid Crucible|#10b981|Wide bubbling corrosive vats melt Porcelain, Iron & Armored shells.
3|175|Acid Crucible|Larger 5s corrosive pools dissolve Iron immunity & armor.
4|465|Plague Mortar|Deals 2x corrosive damage to Porcelain, Heavy & Giant vessels.
5|1480|Blight Alchemist|Huge lingering toxic deluges melt armored fleets & Porcelain shells.
war_brew|Elixir Brewer|#a3e635|Buffs nearby towers with +22% DMG, +16% SPD & Iron-piercing shots!
3|185|Elixir Brewer|Nearby towers gain +22% DMG, +16% SPD & Iron-cracking acid!
4|495|Tonic Distillery|Nearby towers gain +34% DMG, +24% SPD & Armor-piercing acid!
5|1600|Eternal Apothecary|Grand alchemical aura grants +48% DMG & +34% SPD to allies!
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
