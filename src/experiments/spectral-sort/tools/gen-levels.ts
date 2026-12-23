// Deterministic generator + validator for Spectral Sort v4 levels (12 chapters x 25 = 300).
// Run: bun tools/gen-levels.ts
//
// Chapter 1 is the locked v2/v3 twenty-five levels (fixed names/queues/colors/candles/speeds).
// Chapters 2-12 are composed from per-level pacing archetypes (chapter opener statement,
// escalating rises, veiled procession / wildcard respite / cursed gauntlet set-pieces,
// single-lane breath and sprint beats, and a distinct chapter finale). The offline
// validator is a deliberately conservative legacy two-lane model (slower tap cadence
// than Normal, veiled/cursed multi-tap costs) so every emitted wave keeps a safety
// margin under a harsher rule set than the current single interleaved chain:
//   reaction latency >= 0.16s, global tap cadence >= 0.21s,
//   greedy urgency policy (always tap the ready lead with the smallest time-to-veil).
// Every level must be cleared with 0 candles lost and minimum margin >= 0.35s.

// biome-ignore-all lint/complexity/noExcessiveCognitiveComplexity: deterministic generator + validator is clearer as one pass
// biome-ignore-all lint/style/noNestedTernary: compact difficulty-curve expressions
// biome-ignore-all lint/style/noExcessiveLinesPerFile: single-file deterministic level generator + solver
// biome-ignore-all lint/suspicious/noConsole: CLI build tool prints its report
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const CHAPTER_COUNT = 12
const LEVELS_PER_CHAPTER = 25
const LEVEL_COUNT = CHAPTER_COUNT * LEVELS_PER_CHAPTER

const CHAPTER_NAMES = [
  'The Drawing Room',
  'The Conservatory',
  'The Library',
  'The Ballroom',
  'The Chapel',
  'The Nursery',
  'The Observatory',
  'The Parlor',
  'The Cellar',
  'The Gallery',
  'The Bell Tower',
  'The Hollow Hour',
]

// ---- Sim constants mirrored from game/sim.as
const LEAD_START = 0.24
const GAP_NORMAL = 0.17
const GAP_VEILED = 0.24
const GAP_CURSED = 0.28
const RAMP = 0.25
const SLOW_FACTOR = 0.55
const SLOW_TIME = 1.35
const START_DELAY = 0.85

// ---- Human constraints for the validator
const REACTION = 0.16
const CADENCE = 0.21
const MIN_MARGIN = 0.35
const TAP_TRIGGER = 1.05 // start working a lead once it is this many seconds from the veil
const SIM_DT = 1 / 240

const KIND_NORMAL = 0
const KIND_VEILED = 1
const KIND_WILDCARD = 2
const KIND_CURSED = 3

type Archetype =
  | 'opener'
  | 'rise'
  | 'procession'
  | 'breath'
  | 'respite'
  | 'gauntlet'
  | 'sprint'
  | 'finale'

interface LevelSpec {
  name: string
  colors: number
  speed: number
  lenA: number
  lenB: number
  veiled: number
  wild: number
  cursed: number
  archetype?: Archetype
  fixedA?: string
  fixedB?: string
}

// Chapter 1 (v2/v3) — locked byte-for-byte so the tutorial and opening curve never drift.
const CHAPTER_ONE_FIXED_QUEUES: ReadonlyArray<[string, string]> = [
  ['012C*B*10210', ''],
  ['22002B20022B0021', ''],
  ['220B212B21210A2121', ''],
  ['2303112A301C2A11A202', ''],
  ['032D11C001331A10B2213C', ''],
  ['2200211020', '2110022102'],
  ['00B102B2121', '2100C2A1020'],
  ['110221A02*10', '200210B0*010'],
  ['00*31D2001C23', '11*21231A012'],
  ['11D2*213B00332', '0123130A31B2*'],
  ['33223A231*23D0A', '30022A3C1200*3'],
  ['03300*3B*D223D21', '0130A2B2D31*221'],
  ['240420*A212A1A4*', '3223E4301A*014C1'],
  ['0034312*E1*E1B32', '004C302324D414*B'],
  ['13C*1A303*3C4A103', '42*3B244C1B44311'],
  ['030B03E14*C23B4*0', '220D*1043E220B1*0'],
  ['4110*A321C1C14*E21', '11D21E400E*14A0*3'],
  ['0133B2042*C*01A4A3', '21024*03*B21C1C4D0'],
  ['024E*C31C3*00E412E1', '331423*2A*B10A4D30'],
  ['1342A3*B3C2E*30*A34', '203434B2D*31A*113D2'],
  ['23*A*01A3A3*4D2032E4', '414*E0D4*A41E02040D0'],
  ['132E211E*3A4C*0B03*B0', '04412024*A03D42E*E3E1'],
  ['20B1D03*14C2332E34A*B*', '00C1C100E3C13**24E*00B'],
  ['40C142*B4*B22A4B*004D1B', '03**E33*A4C134A34C4201B'],
  ['32*4*E*1B0C42D2E2B*40D344D23', '2414D4A*0D1D21A*0B1203E31*3C'],
]

const CHAPTER_ONE_NAMES = [
  'First Light',
  'Cold Brass',
  'Whisper Rail',
  'Candle Vigil',
  'The Veil Thins',
  'Twin Currents',
  'Dust and Bone',
  'Wild Card',
  'Glass Bell Toll',
  'Restless Guests',
  'Moth to Flame',
  'Shadow Ledger',
  'Spirit Conductor',
  'Ivory Knuckles',
  'The Long Table',
  'Crimson Draught',
  'Hollow Circle',
  'Phantom Choir',
  'Candlelight Rite',
  'Velvet Intruder',
  'The Bell Jar',
  'Grave Whispers',
  'Final Communion',
  'Last Seance',
  'The Medium',
]

// Chapter 1 specs mirror the locked v2/v3 table (speeds/colors/counts used for validation).
const CHAPTER_ONE_SPECS: LevelSpec[] = [
  { name: 'First Light', colors: 3, speed: 0.07, lenA: 12, lenB: 0, veiled: 2, wild: 2, cursed: 0 },
  { name: 'Cold Brass', colors: 3, speed: 0.076, lenA: 16, lenB: 0, veiled: 2, wild: 0, cursed: 0 },
  {
    name: 'Whisper Rail',
    colors: 3,
    speed: 0.082,
    lenA: 18,
    lenB: 0,
    veiled: 3,
    wild: 0,
    cursed: 0,
  },
  {
    name: 'Candle Vigil',
    colors: 4,
    speed: 0.088,
    lenA: 20,
    lenB: 0,
    veiled: 4,
    wild: 0,
    cursed: 0,
  },
  {
    name: 'The Veil Thins',
    colors: 4,
    speed: 0.094,
    lenA: 22,
    lenB: 0,
    veiled: 5,
    wild: 0,
    cursed: 0,
  },
  {
    name: 'Twin Currents',
    colors: 3,
    speed: 0.086,
    lenA: 10,
    lenB: 10,
    veiled: 0,
    wild: 0,
    cursed: 0,
  },
  {
    name: 'Dust and Bone',
    colors: 3,
    speed: 0.092,
    lenA: 11,
    lenB: 11,
    veiled: 4,
    wild: 0,
    cursed: 0,
  },
  { name: 'Wild Card', colors: 3, speed: 0.098, lenA: 12, lenB: 12, veiled: 2, wild: 2, cursed: 0 },
  {
    name: 'Glass Bell Toll',
    colors: 4,
    speed: 0.104,
    lenA: 13,
    lenB: 12,
    veiled: 3,
    wild: 2,
    cursed: 0,
  },
  {
    name: 'Restless Guests',
    colors: 4,
    speed: 0.109,
    lenA: 14,
    lenB: 13,
    veiled: 4,
    wild: 2,
    cursed: 0,
  },
  {
    name: 'Moth to Flame',
    colors: 4,
    speed: 0.114,
    lenA: 15,
    lenB: 14,
    veiled: 5,
    wild: 2,
    cursed: 0,
  },
  {
    name: 'Shadow Ledger',
    colors: 4,
    speed: 0.119,
    lenA: 16,
    lenB: 15,
    veiled: 6,
    wild: 3,
    cursed: 0,
  },
  {
    name: 'Spirit Conductor',
    colors: 5,
    speed: 0.123,
    lenA: 16,
    lenB: 16,
    veiled: 6,
    wild: 3,
    cursed: 0,
  },
  {
    name: 'Ivory Knuckles',
    colors: 5,
    speed: 0.127,
    lenA: 16,
    lenB: 16,
    veiled: 6,
    wild: 3,
    cursed: 0,
  },
  {
    name: 'The Long Table',
    colors: 5,
    speed: 0.131,
    lenA: 17,
    lenB: 16,
    veiled: 7,
    wild: 3,
    cursed: 0,
  },
  {
    name: 'Crimson Draught',
    colors: 5,
    speed: 0.135,
    lenA: 17,
    lenB: 17,
    veiled: 7,
    wild: 4,
    cursed: 0,
  },
  {
    name: 'Hollow Circle',
    colors: 5,
    speed: 0.139,
    lenA: 18,
    lenB: 17,
    veiled: 8,
    wild: 4,
    cursed: 0,
  },
  {
    name: 'Phantom Choir',
    colors: 5,
    speed: 0.142,
    lenA: 18,
    lenB: 18,
    veiled: 8,
    wild: 4,
    cursed: 0,
  },
  {
    name: 'Candlelight Rite',
    colors: 5,
    speed: 0.145,
    lenA: 19,
    lenB: 18,
    veiled: 9,
    wild: 4,
    cursed: 0,
  },
  {
    name: 'Velvet Intruder',
    colors: 5,
    speed: 0.148,
    lenA: 19,
    lenB: 19,
    veiled: 9,
    wild: 5,
    cursed: 0,
  },
  {
    name: 'The Bell Jar',
    colors: 5,
    speed: 0.151,
    lenA: 20,
    lenB: 20,
    veiled: 10,
    wild: 5,
    cursed: 0,
  },
  {
    name: 'Grave Whispers',
    colors: 5,
    speed: 0.154,
    lenA: 21,
    lenB: 21,
    veiled: 11,
    wild: 5,
    cursed: 0,
  },
  {
    name: 'Final Communion',
    colors: 5,
    speed: 0.157,
    lenA: 22,
    lenB: 22,
    veiled: 12,
    wild: 6,
    cursed: 0,
  },
  {
    name: 'Last Seance',
    colors: 5,
    speed: 0.16,
    lenA: 23,
    lenB: 23,
    veiled: 13,
    wild: 6,
    cursed: 0,
  },
  {
    name: 'The Medium',
    colors: 5,
    speed: 0.166,
    lenA: 28,
    lenB: 28,
    veiled: 16,
    wild: 7,
    cursed: 0,
  },
].map((spec, i) => {
  const q = CHAPTER_ONE_FIXED_QUEUES[i]
  return {
    ...spec,
    name: CHAPTER_ONE_NAMES[i],
    fixedA: q[0],
    fixedB: q[1],
  }
})

// ---- Chapters 2-12 curated level names (25 per chapter, paced around the archetype beats)
const CHAPTER_LEVEL_NAMES: string[][] = [
  [
    'Glasshouse Overture',
    'Hothouse Roses',
    'Thorned Trellis',
    'Withered Vines',
    'Cursed Orchid',
    'Orchid Procession',
    'Thorns in Bloom',
    'Glasshouse Whisper',
    'Cursed Pollen',
    'Conservatory Chorus',
    'Wilted Chandelier',
    'Quiet Hothouse',
    'Creeping Vines',
    'Butterfly Respite',
    'Prickling Canopy',
    'Thorned Rosary',
    'Briar Gauntlet',
    'Withered Chorus',
    'Glasshouse Dirge',
    'Orchid Wraith',
    'Hothouse Eclipse',
    'Hothouse Rush',
    'Withered Crown',
    'Glasshouse Storm',
    'Cursed Bloom',
  ],
  [
    'Dustbound Overture',
    'Forbidden Folio',
    'Gilded Index',
    'Faded Ledger',
    'Whispering Tomes',
    'Marginal Procession',
    'Ink and Ash',
    'Cracked Spine',
    'Forbidden Paragraph',
    'Whispering Index',
    'Gilded Bookmark',
    'Silent Stacks',
    'Dustbound Ledger',
    'Marginalia Respite',
    'Faded Footnote',
    'Gilded Appendix',
    'Cursed Codex',
    'Forbidden Lesson',
    'Whispering Quill',
    'Faded Prologue',
    'Gilded Epilogue',
    'Black Ink Sprint',
    'Forbidden Chapter',
    'Whispering Last Page',
    'Final Folio',
  ],
  [
    'Velvet Overture',
    'Candlelit Waltz',
    'Rosewood Curtsy',
    'Midnight Fanfare',
    'Fading Masque',
    'Chandelier Procession',
    'Velvet Turn',
    'Candlelit Minuet',
    'Rosewood Reel',
    'Midnight Polonaise',
    'Fading Waltz',
    'Quiet Ballroom',
    'Velvet Chandelier',
    'Rosewood Respite',
    'Candlelit Gavotte',
    'Midnight Curtsy',
    'Cursed Cotillon',
    'Rosewood Duet',
    'Fading Chandelier',
    'Candlelit Tango',
    'Midnight Tarantella',
    'Velvet Sprint',
    'Fading Curtsy',
    'Midnight Waltz',
    'Last Masque',
  ],
  [
    'Ivory Overture',
    'Stained Vesper',
    'Solemn Hymn',
    'Gilded Reliquary',
    'Pale Censer',
    'Choir Procession',
    'Stained Glass Vow',
    'Solemn Candle',
    'Gilded Halo',
    'Pale Confession',
    'Ivory Bell',
    'Silent Nave',
    'Stained Choir',
    'Censer Respite',
    'Solemn Litany',
    'Gilded Rosary',
    'Cursed Canticle',
    'Pale Reliquary',
    'Ivory Antiphon',
    'Solemn Vigil',
    'Gilded Benediction',
    'Ivory Sprint',
    'Stained Doxology',
    'Pale Requiem',
    'Final Vespers',
  ],
  [
    'Lullaby Overture',
    'Porcelain Cradle',
    'Hushful Music Box',
    'Mintleaf Shadow',
    'Midnight Kitten',
    'Cradle Procession',
    'Lullaby Mobile',
    'Porcelain Doll',
    'Hushful Rocking Horse',
    'Mintleaf Dusk',
    'Shadow in the Nursery',
    'Hushful Nursery',
    'Porcelain Kitten',
    'Music Box Respite',
    'Twilight Cradle',
    'Rocking Horse Reverie',
    'Cursed Jack-in-Box',
    'Lullaby Nocturne',
    'Mintleaf Wraith',
    'Porcelain Tears',
    'Hushful Eleventh Hour',
    'Mobile Sprint',
    'Shadow Cradle',
    'Lullaby Last Verse',
    'Fading Mobile',
  ],
  [
    'Starward Overture',
    'Brass Telescope',
    'Comet Almanac',
    'Orrery of Dust',
    'Lunar Zodiac',
    'Comet Procession',
    'Brass Meridian',
    'Silent Dome',
    'Lunar Parallax',
    'Comet Tail',
    'Almanac of Night',
    'Silent Observatory',
    'Brass Orrery',
    'Starlight Respite',
    'Lunar Almanac',
    'Comet Nebula',
    'Cursed Constellation',
    'Brass Astrolabe',
    'Silent Zenith',
    'Starward Meteor',
    'Lunar Occultation',
    'Comet Sprint',
    'Brass Horizon',
    'Starward Nova',
    'Final Transit',
  ],
  [
    'Burgundy Overture',
    'Seance Divan',
    'Smoky Teacup',
    'Antique Portrait',
    'Parlor Tapestry',
    'Salon Procession',
    'Burgundy Sofa',
    'Smoky Candle',
    'Antique Locket',
    'Parlor Whispers',
    'Seance Circle',
    'Quiet Parlor',
    'Smoky Portrait',
    'Teacup Respite',
    'Antique Mirror',
    'Burgundy Curtain',
    'Cursed Parlor Game',
    'Smoky Gramophone',
    'Parlor Medium',
    'Antique Music Box',
    'Burgundy Velvet',
    'Parlor Sprint',
    'Smoky Requiem',
    'Antique Goodnight',
    'The Final Toast',
  ],
  [
    'Ember Overture',
    'Damp Cask',
    'Iron Lantern',
    'Mouldering Hearth',
    'Rootbound Catacomb',
    'Cellar Procession',
    'Ember Cellar',
    'Damp Stones',
    'Iron Ring',
    'Rootbound Tunnel',
    'Mouldering Wine',
    'Damp Silence',
    'Ember Lantern',
    'Hearth Respite',
    'Iron Gate',
    'Rootbound Thicket',
    'Mouldering Gauntlet',
    'Damp Whisper',
    'Ember Draft',
    'Mouldering Archive',
    'Rootbound Descent',
    'Cellar Sprint',
    'Iron Echo',
    'Damp Catacomb',
    'Ember Requiem',
  ],
  [
    'Platinum Overture',
    'Framed Cameo',
    'Cracked Relic',
    'Varnish Canvas',
    'Marbled Statue',
    'Gallery Procession',
    'Framed Portrait',
    'Cracked Gilt',
    'Varnish Brush',
    'Marbled Veil',
    'Platinum Frame',
    'Empty Gallery',
    'Cracked Cameo',
    'Cameo Respite',
    'Framed Statue',
    'Varnish Still Life',
    'Gilded Gauntlet',
    'Marbled Bust',
    'Platinum Veil',
    'Cracked Fresco',
    'Gallery of Whispers',
    'Gilt Sprint',
    'Varnish Requiem',
    'The Last Portrait',
    'Final Exhibition',
  ],
  [
    'Bronze Overture',
    'Tolling Belfry',
    'Carillon Rope',
    'Stormworn Spire',
    'Cyan Lightning',
    'Belfry Procession',
    'Bronze Carillon',
    'Tolling Peal',
    'Stormworn Gargoyle',
    'High Vigil',
    'Cyan Mist',
    'Hushed Belfry',
    'Tolling Spire',
    'Carillon Respite',
    'Stormworn Bell',
    'Bronze Clapper',
    'Tolling Gauntlet',
    'High Storm',
    'Cyan Thunder',
    'Stormworn Chime',
    'Belfry Tempest',
    'Carillon Sprint',
    'Tolling Requiem',
    'High Tempest',
    'The Last Toll',
  ],
  [
    'Violet Overture',
    'Endless Threshold',
    'Waning Elegy',
    'Final Nocturne',
    'Violet Hour',
    'Hollow Procession',
    'Endless Hour',
    'Waning Threshold',
    'Final Elegy',
    'Eclipse Hour',
    'Nocturne of Ash',
    'Hushed Hour',
    'Waning Nocturne',
    'Eclipse Respite',
    'Endless Elegy',
    'Final Threshold',
    'Hollow Gauntlet',
    'Violet Requiem',
    'Eclipse Threshold',
    'Endless Nocturne',
    'Waning Requiem',
    'Violet Sprint',
    'Final Eclipse',
    'Endless Eclipse',
    'Eclipse Requiem',
  ],
]

// Per-chapter hardness curves (indexed by zero-based chapter c, 1..11).
const CHAPTER_ORB_MIN = [0, 32, 34, 38, 40, 44, 46, 50, 52, 56, 58, 60]
const CHAPTER_ORB_MAX = [0, 48, 50, 54, 58, 62, 66, 70, 74, 78, 80, 84]
const CHAPTER_SPEED_MIN = [
  0, 0.162, 0.164, 0.166, 0.168, 0.17, 0.172, 0.174, 0.176, 0.178, 0.181, 0.185,
]
const CHAPTER_SPEED_MAX = [
  0, 0.17, 0.172, 0.174, 0.176, 0.178, 0.18, 0.182, 0.184, 0.188, 0.191, 0.195,
]

// Pacing shapes across a chapter's 25 levels (fraction of the chapter orb/speed span).
// local 0 opener, 5 veiled procession, 11 single-lane breath, 13 wildcard respite,
// 16 cursed gauntlet, 21 single-lane sprint, 24 chapter finale.
const ORB_SHAPE = [
  0, 0.1, 0.18, 0.25, 0.31, 0.37, 0.41, 0.46, 0.5, 0.54, 0.58, 0.2, 0.57, 0.53, 0.63, 0.67, 0.71,
  0.75, 0.79, 0.83, 0.87, 0.62, 0.91, 0.96, 1.0,
]
const SPEED_SHAPE = [
  0, 0.06, 0.12, 0.18, 0.24, 0.3, 0.34, 0.38, 0.42, 0.46, 0.5, 0.2, 0.48, 0.42, 0.56, 0.6, 0.64,
  0.68, 0.72, 0.76, 0.8, 1.0, 0.86, 0.92, 1.0,
]

function archetypeOf(local: number): Archetype {
  if (local === 0) return 'opener'
  if (local === 5) return 'procession'
  if (local === 11) return 'breath'
  if (local === 13) return 'respite'
  if (local === 16) return 'gauntlet'
  if (local === 21) return 'sprint'
  if (local === 24) return 'finale'
  return 'rise'
}

const KIND_MULTIPLIERS: Record<Archetype, [number, number, number]> = {
  // [veiled, wild, cursed]
  opener: [1, 1, 0.8],
  rise: [1, 1, 1],
  procession: [1.5, 0.7, 0.55],
  breath: [0.5, 1, 0.5],
  respite: [0.6, 2.1, 0.45],
  gauntlet: [0.75, 0.7, 2.2],
  sprint: [1.15, 1.05, 1.2],
  finale: [1.05, 1.05, 1.05],
}

function specialCountsFor(
  c: number,
  local: number,
  total: number,
  archetype: Archetype,
): { veiled: number; wild: number; cursed: number } {
  const [vm, wm, cm] = KIND_MULTIPLIERS[archetype]
  const wb = 0.030 + 0.0015 * c
  const wild = Math.max(1, Math.round(total * wb * wm * (archetype === 'respite' ? 1.6 : 1)))
  const noCursed = c === 1 && local < 2
  // Cap veiled + cursed to ~12% of the wave so late special orbs remain
  // accents rather than becoming the default surface of every level.
  const cap = Math.max(2, Math.floor(total * 0.12))
  const vb = 0.045 + 0.002 * c
  const cb = 0.015 + 0.001 * c
  const rawV = Math.max(1, Math.round(total * vb * vm))
  const rawC = noCursed ? 0 : Math.max(1, Math.round(total * cb * cm))
  let veiled = rawV
  let cursed = rawC
  if (veiled + cursed > cap) {
    const keepV = Math.max(1, Math.round((cap * veiled) / (veiled + cursed)))
    const keepC = Math.max(noCursed ? 0 : 1, cap - keepV)
    veiled = keepV
    cursed = noCursed ? 0 : keepC
  }
  return { veiled, wild, cursed }
}

function buildSpecs(): LevelSpec[] {
  const specs: LevelSpec[] = CHAPTER_ONE_SPECS.slice()
  for (let c = 1; c < CHAPTER_COUNT; c++) {
    const colors = 5
    for (let local = 0; local < LEVELS_PER_CHAPTER; local++) {
      const orbSpan = CHAPTER_ORB_MAX[c] - CHAPTER_ORB_MIN[c]
      const total =
        local === 0
          ? CHAPTER_ORB_MIN[c]
          : local === 24
            ? CHAPTER_ORB_MAX[c]
            : CHAPTER_ORB_MIN[c] + Math.round(orbSpan * ORB_SHAPE[local])
      const single = local === 11 || local === 21
      const lenA = single ? total : Math.ceil(total / 2)
      const lenB = single ? 0 : total - lenA
      const speedSpan = CHAPTER_SPEED_MAX[c] - CHAPTER_SPEED_MIN[c]
      const speed =
        local === 0
          ? CHAPTER_SPEED_MIN[c]
          : local === 24
            ? CHAPTER_SPEED_MAX[c]
            : Math.round((CHAPTER_SPEED_MIN[c] + speedSpan * SPEED_SHAPE[local]) * 1000) / 1000
      const archetype = archetypeOf(local)
      const { veiled, wild, cursed } = specialCountsFor(c, local, total, archetype)
      const name = CHAPTER_LEVEL_NAMES[c - 1][local]
      specs.push({
        name,
        colors,
        speed,
        lenA,
        lenB,
        veiled,
        wild,
        cursed,
        archetype,
      })
    }
  }
  return specs
}

const SPECS = buildSpecs()

interface Level {
  level: number
  name: string
  colors: number
  speed: number
  queueA: string
  queueB: string
  candles: number
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function isVeiledChar(ch: string): boolean {
  return ch >= 'A' && ch <= 'E'
}

function isCursedChar(ch: string): boolean {
  return ch >= 'F' && ch <= 'J'
}

function isNormalChar(ch: string): boolean {
  return ch >= '0' && ch <= '4'
}

function hueOf(ch: string): number {
  const c = ch.charCodeAt(0)
  if (c >= 48 && c <= 52) return c - 48
  if (c >= 65 && c <= 69) return c - 65
  if (c >= 70 && c <= 74) return c - 70
  return -1
}

function codeOf(ch: string): number {
  if (ch === '*') return KIND_WILDCARD << 3
  const c = ch.charCodeAt(0)
  if (c >= 65 && c <= 69) return (c - 65) | (KIND_VEILED << 3)
  if (c >= 70 && c <= 74) return (c - 70) | (KIND_CURSED << 3)
  return c - 48
}

function hueAllowed(hues: number[], h: number): boolean {
  const pos = hues.length
  if (pos >= 2 && hues[pos - 1] === h && hues[pos - 2] === h) return false
  for (let w = 4; w <= 8; w++) {
    if (pos + 1 < w) continue
    let count = 1
    for (let k = pos - (w - 1); k < pos; k++) {
      if (hues[k] === h) count++
    }
    if (count > Math.floor(0.6 * w)) return false
  }
  return true
}

function generateHues(len: number, colors: number, rng: () => number): number[] | null {
  const hues: number[] = []
  for (let p = 0; p < len; p++) {
    const valid: number[] = []
    for (let h = 0; h < colors; h++) {
      if (hueAllowed(hues, h)) valid.push(h)
    }
    if (valid.length === 0) return null
    hues.push(valid[Math.floor(rng() * valid.length)])
  }
  return hues
}

function checkHueRuns(queue: string): string | null {
  for (let p = 2; p < queue.length; p++) {
    const h0 = hueOf(queue[p - 2])
    const h1 = hueOf(queue[p - 1])
    const h2 = hueOf(queue[p])
    if (h0 >= 0 && h0 === h1 && h1 === h2) {
      return `3 identical hues in a row at ${p - 2}`
    }
  }
  return null
}

function checkHueWindows(queue: string, colors: number): string | null {
  for (let w = 4; w <= 8; w++) {
    const limit = Math.floor(0.6 * w)
    for (let start = 0; start + w <= queue.length; start++) {
      const counts = new Array<number>(colors).fill(0)
      for (let k = start; k < start + w; k++) {
        const h = hueOf(queue[k])
        if (h >= 0) counts[h]++
      }
      for (let h = 0; h < colors; h++) {
        if (counts[h] > limit) {
          return `window ${start}..${start + w - 1} has ${counts[h]}/${w} hue ${h}`
        }
      }
    }
  }
  return null
}

function validateLane(
  queue: string,
  len: number,
  colors: number,
  wantVeiled: number,
  wantWild: number,
  wantCursed: number,
): string | null {
  if (queue.length !== len) return `length ${queue.length} != ${len}`
  let veiledCount = 0
  let wildCount = 0
  let cursedCount = 0
  const veiled = new Set<number>()
  for (let p = 0; p < queue.length; p++) {
    const ch = queue[p]
    if (ch === '*') {
      wildCount++
      if (p < 2) return `special orb in first 2 positions at ${p}`
      continue
    }
    const hue = hueOf(ch)
    if (hue < 0) return `invalid char '${ch}' at ${p}`
    if (hue >= colors) return `hue ${hue} >= colors ${colors} at ${p}`
    if (isVeiledChar(ch)) {
      veiledCount++
      veiled.add(p)
      if (p < 2) return `veiled orb in first 2 positions at ${p}`
      if (veiled.has(p - 1)) return `adjacent veiled orbs at ${p - 1},${p}`
    } else if (isCursedChar(ch)) {
      cursedCount++
      if (p < 2) return `cursed orb in first 2 positions at ${p}`
    }
  }
  if (veiledCount !== wantVeiled) return `veiled count ${veiledCount} != ${wantVeiled}`
  if (wildCount !== wantWild) return `wild count ${wildCount} != ${wantWild}`
  if (cursedCount !== wantCursed) return `cursed count ${cursedCount} != ${wantCursed}`
  return checkHueRuns(queue) ?? checkHueWindows(queue, colors)
}

function validateOverallHues(queueA: string, queueB: string, colors: number): string | null {
  const counts = new Array<number>(colors).fill(0)
  for (const ch of queueA + queueB) {
    const h = hueOf(ch)
    if (h >= 0) counts[h]++
  }
  for (let h = 0; h < colors; h++) {
    if (counts[h] < 2) return `hue ${h} appears ${counts[h]} < 2 times`
  }
  return null
}

function countKinds(queue: string): { v: number; w: number; c: number } {
  let v = 0
  let w = 0
  let c = 0
  for (const ch of queue) {
    if (ch === '*') w++
    else if (isVeiledChar(ch)) v++
    else if (isCursedChar(ch)) c++
  }
  return { v, w, c }
}

interface PlacementConfig {
  balanced: boolean
  priority: string
  pairWild: boolean
  startPos: number
  startLane?: number
}

function placementConfigFor(c: number, archetype: Archetype): PlacementConfig {
  if (archetype === 'opener') {
    return { balanced: false, priority: 'vwc', pairWild: false, startPos: 4 }
  }
  if (archetype === 'procession') {
    return { balanced: false, priority: 'vwc', pairWild: false, startPos: 3 }
  }
  if (archetype === 'breath') {
    return { balanced: true, priority: 'vwc', pairWild: false, startPos: 4 }
  }
  if (archetype === 'respite') {
    return { balanced: false, priority: 'vc', pairWild: true, startPos: 3 }
  }
  if (archetype === 'gauntlet') {
    return { balanced: false, priority: 'cvw', pairWild: false, startPos: 3 }
  }
  if (archetype === 'sprint') {
    return { balanced: true, priority: 'vwc', pairWild: false, startPos: 3 }
  }
  if (archetype === 'finale') {
    // Distinct signature motif per chapter ship (see validateLevels).
    const motifs: PlacementConfig[] = [
      { balanced: true, priority: 'vwc', pairWild: false, startPos: 3, startLane: 0 }, // ch2
      { balanced: false, priority: 'vwc', pairWild: false, startPos: 3, startLane: 1 }, // ch3
      { balanced: false, priority: 'cvw', pairWild: false, startPos: 4, startLane: 0 }, // ch4
      { balanced: false, priority: 'vwc', pairWild: true, startPos: 3, startLane: 1 }, // ch5
      { balanced: true, priority: 'wvc', pairWild: false, startPos: 4, startLane: 0 }, // ch6
      { balanced: false, priority: 'cvw', pairWild: false, startPos: 3, startLane: 1 }, // ch7
      { balanced: false, priority: 'wvc', pairWild: true, startPos: 3, startLane: 0 }, // ch8
      { balanced: false, priority: 'cwv', pairWild: false, startPos: 4, startLane: 1 }, // ch9
      { balanced: true, priority: 'vwc', pairWild: false, startPos: 4, startLane: 1 }, // ch10
      { balanced: false, priority: 'wcv', pairWild: false, startPos: 3, startLane: 0 }, // ch11
      { balanced: false, priority: 'vwc', pairWild: true, startPos: 4, startLane: 1 }, // ch12
    ]
    return motifs[c - 1]
  }
  return { balanced: true, priority: 'vwc', pairWild: false, startPos: 3 }
}

function kindCode(key: string): number {
  if (key === 'v') return KIND_VEILED
  if (key === 'w') return KIND_WILDCARD
  return KIND_CURSED
}

function buildKindSequence(
  config: PlacementConfig,
  veiled: number,
  wild: number,
  cursed: number,
): number[] {
  const n = veiled + wild + cursed
  const seq = new Array<number>(n).fill(KIND_NORMAL)
  const used = new Array<boolean>(n).fill(false)
  const remaining: Record<number, number> = {
    [KIND_VEILED]: veiled,
    [KIND_WILDCARD]: wild,
    [KIND_CURSED]: cursed,
  }
  const placeKind = (kind: number, count: number): void => {
    if (count <= 0) return
    const free: number[] = []
    for (let i = 0; i < n; i++) if (!used[i]) free.push(i)
    for (let j = 0; j < count && j < free.length; j++) {
      const idx = free[Math.floor((j * free.length) / count)]
      used[idx] = true
      seq[idx] = kind
    }
  }
  if (config.balanced) {
    const order = [...config.priority].map(kindCode)
    let cursor = 0
    for (let b = 0; b < n; b++) {
      let guard = 0
      while (remaining[order[cursor]] <= 0 && guard < order.length) {
        cursor = (cursor + 1) % order.length
        guard++
      }
      const kind = order[cursor]
      seq[b] = kind
      remaining[kind]--
      cursor = (cursor + 1) % order.length
    }
    return seq
  }
  let pairsPlaced = 0
  if (config.pairWild) {
    const pairs = Math.floor(wild / 2)
    const pairStarts: number[] = []
    for (let p = 0; p + 1 < n; p += 2) pairStarts.push(p)
    for (let k = 0; k < pairs && pairStarts.length > 0; k++) {
      const pick = Math.floor(((k + 0.5) * pairStarts.length) / pairs)
      const idx = pairStarts[Math.min(pairStarts.length - 1, pick)]
      if (!(used[idx] || used[idx + 1])) {
        used[idx] = true
        used[idx + 1] = true
        seq[idx] = KIND_WILDCARD
        seq[idx + 1] = KIND_WILDCARD
        pairsPlaced++
      }
    }
  }
  const rem: Record<string, number> = {
    v: veiled,
    w: wild - pairsPlaced * 2,
    c: cursed,
  }
  for (const key of config.priority) {
    if (rem[key] > 0) {
      placeKind(kindCode(key), rem[key])
      rem[key] = 0
    }
  }
  if (rem.w > 0) placeKind(KIND_WILDCARD, rem.w)
  return seq
}

function placeLayout(
  lenA: number,
  lenB: number,
  kindSeq: number[],
  config: PlacementConfig,
  rng: () => number,
): { a: number[]; b: number[] } | null {
  const laneCount = lenB > 0 ? 2 : 1
  const startLane =
    config.startLane === undefined ? Math.floor(rng() * laneCount) : config.startLane % laneCount
  const jitter = Math.floor(rng() * 3) // 0..2 position phase
  const occ: boolean[][] = [
    new Array<boolean>(lenA).fill(false),
    new Array<boolean>(lenB).fill(false),
  ]
  const layout: number[][] = [new Array<number>(lenA).fill(0), new Array<number>(lenB).fill(0)]
  const n = kindSeq.length
  let prevPos = -1
  let prevLane = -1
  for (let i = 0; i < n; i++) {
    const kind = kindSeq[i]
    let lane = laneCount === 2 ? (startLane + i) % 2 : 0
    // If this lane is full, use the other lane.
    if (occ[lane].every((v) => v) && laneCount === 2) lane = 1 - lane
    const len = lane === 0 ? lenA : lenB
    const startPos = Math.min(config.startPos, len - 2)
    let pos = -1
    const aligned =
      config.pairWild &&
      kind === KIND_WILDCARD &&
      i > 0 &&
      kindSeq[i - 1] === KIND_WILDCARD &&
      prevLane !== lane &&
      prevPos >= startPos &&
      prevPos < len
    if (aligned && !occ[lane][prevPos]) {
      pos = prevPos
    } else {
      const denom = Math.max(1, n - 1)
      const usable = Math.max(0, len - 1 - startPos)
      const phase = Math.min(jitter, usable)
      const span = usable - phase
      const base = startPos + phase + Math.floor((i * span) / denom)
      const scan = Math.min(len - 1, Math.max(startPos, base))
      for (let p = scan; p < len; p++) {
        if (!occ[lane][p]) {
          pos = p
          break
        }
      }
      if (pos < 0) {
        for (let p = scan - 1; p >= startPos; p--) {
          if (!occ[lane][p]) {
            pos = p
            break
          }
        }
      }
    }
    if (pos < 0) return null
    occ[lane][pos] = true
    layout[lane][pos] = kind
    prevPos = pos
    prevLane = lane
  }
  return { a: layout[0], b: layout[1] }
}

function encodeQueue(layout: number[], hues: number[]): string {
  let queue = ''
  for (let p = 0; p < layout.length; p++) {
    const kind = layout[p]
    const h = hues[p]
    if (kind === KIND_WILDCARD) queue += '*'
    else if (kind === KIND_VEILED) queue += String.fromCharCode(65 + h)
    else if (kind === KIND_CURSED) queue += String.fromCharCode(70 + h)
    else queue += String.fromCharCode(48 + h)
  }
  return queue
}

interface SolverResult {
  cleared: boolean
  candlesLost: number
  taps: number
  minMargin: number
  peakTapsPerSec: number
  maxLanes: number
  totalTime: number
  failure: string | null
}

function solveLevel(queueA: string, queueB: string, speed: number): SolverResult {
  const lenA = queueA.length
  const lenB = queueB.length
  const laneCount = lenB > 0 ? 2 : 1
  const total = [lenA, lenB]
  const queues: number[][] = [[...queueA].map(codeOf), [...queueB].map(codeOf)]
  const head = [0, 0]
  const dist = [LEAD_START, LEAD_START]
  const readyAt = [START_DELAY + REACTION, START_DELAY + REACTION]
  const totalAll = lenA + lenB
  let startDelay = START_DELAY
  let slowTimer = 0
  let combo = 0
  let absorbed = 0
  let lastTap = -1e9
  let t = 0
  let taps = 0
  const margins: number[] = []
  const tapTimes: number[] = []
  let maxLanes = 0
  let cleared = false

  const allDone = (): boolean => {
    for (let lane = 0; lane < laneCount; lane++) {
      if (head[lane] < total[lane]) return false
    }
    return true
  }

  while (t < 900) {
    let activeLanes = 0
    for (let lane = 0; lane < laneCount; lane++) {
      if (head[lane] < total[lane]) activeLanes++
    }
    if (activeLanes > maxLanes) maxLanes = activeLanes

    // ---- Decision point (before the tick, mirroring the game loop).
    if (startDelay <= 0 && t - lastTap >= CADENCE - 1e-9) {
      const slow = slowTimer > 0 ? SLOW_FACTOR : 1
      const speedBase = speed * (1 + RAMP * (absorbed / totalAll))
      const speedNow = speedBase * slow
      let bestLane = -1
      let bestTtl = Number.POSITIVE_INFINITY
      for (let lane = 0; lane < laneCount; lane++) {
        if (head[lane] >= total[lane]) continue
        if (t < readyAt[lane] - 1e-9) continue
        const ttl = dist[lane] / speedBase
        if (ttl < bestTtl) {
          bestTtl = ttl
          bestLane = lane
        }
      }
      if (bestLane >= 0 && bestTtl <= TAP_TRIGGER) {
        const leadCode = queues[bestLane][head[bestLane]]
        const leadKind = (leadCode >> 3) & 7
        const j = leadKind === KIND_WILDCARD ? 0 : leadCode & 7

        // Exact sim candidate resolution (smaller leadDist; tie -> outer).
        let candLane = -1
        let candDist = Number.POSITIVE_INFINITY
        for (let lane = 0; lane < laneCount; lane++) {
          if (head[lane] >= total[lane]) continue
          const c = queues[lane][head[lane]]
          const k = (c >> 3) & 7
          const accepts =
            k === KIND_WILDCARD ||
            ((k === KIND_NORMAL || k === KIND_VEILED || k === KIND_CURSED) && (c & 7) === j)
          if (!accepts) continue
          if (dist[lane] < candDist) {
            candDist = dist[lane]
            candLane = lane
          }
        }
        if (candLane < 0) {
          return {
            cleared: false,
            candlesLost: 0,
            taps,
            minMargin: 0,
            peakTapsPerSec: 0,
            maxLanes,
            totalTime: t,
            failure: 'solver produced an invalid tap',
          }
        }

        let code = queues[candLane][head[candLane]]
        const kind = (code >> 3) & 7
        margins.push(dist[candLane] / speedNow)
        taps++
        tapTimes.push(t)
        lastTap = t

        let strike = false
        if (kind === KIND_VEILED && (code & 64) === 0) {
          queues[candLane][head[candLane]] = code | 64
          combo++
          strike = true
        } else if (kind === KIND_CURSED && ((code >> 6) & 3) < 2) {
          code += 64
          queues[candLane][head[candLane]] = code
          combo++
          strike = true
        }
        if (!strike) {
          combo++
          absorbed++
          // Ecto-burst slow-mo at every 10-combo absorb (manifest no longer suppresses it).
          if (combo % 10 === 0) {
            slowTimer = SLOW_TIME
          }
          head[candLane]++
          if (head[candLane] < total[candLane]) {
            const nextCode = queues[candLane][head[candLane]]
            const nextKind = (nextCode >> 3) & 7
            dist[candLane] +=
              nextKind === KIND_VEILED
                ? GAP_VEILED
                : nextKind === KIND_CURSED
                  ? GAP_CURSED
                  : GAP_NORMAL
            readyAt[candLane] = t + REACTION
          } else {
            dist[candLane] = 0
          }
          if (allDone()) {
            cleared = true
            break
          }
        }
      }
    }

    if (cleared) break

    // ---- Tick.
    if (startDelay > 0) {
      startDelay = Math.max(0, startDelay - SIM_DT)
      t += SIM_DT
      continue
    }
    let slow = 1
    if (slowTimer > 0) {
      slowTimer = Math.max(0, slowTimer - SIM_DT)
      slow = SLOW_FACTOR
    }
    const speedNow = speed * (1 + RAMP * (absorbed / totalAll)) * slow
    for (let lane = 0; lane < laneCount; lane++) {
      if (head[lane] >= total[lane]) continue
      dist[lane] -= speedNow * SIM_DT
      if (dist[lane] <= 0) {
        return {
          cleared: false,
          candlesLost: 1,
          taps,
          minMargin: margins.length > 0 ? Math.min(...margins) : 0,
          peakTapsPerSec: 0,
          maxLanes,
          totalTime: t,
          failure: `lane ${lane} reached the veil at t=${t.toFixed(2)}s`,
        }
      }
    }
    t += SIM_DT
  }

  if (!cleared) {
    return {
      cleared: false,
      candlesLost: 0,
      taps,
      minMargin: margins.length > 0 ? Math.min(...margins) : 0,
      peakTapsPerSec: 0,
      maxLanes,
      totalTime: t,
      failure: 'timeout',
    }
  }

  let peak = 0
  for (let i = 0; i < tapTimes.length; i++) {
    let c = 0
    for (let k = i; k < tapTimes.length && tapTimes[k] < tapTimes[i] + 1.0; k++) c++
    if (c > peak) peak = c
  }
  return {
    cleared: true,
    candlesLost: 0,
    taps,
    minMargin: margins.length > 0 ? Math.min(...margins) : 0,
    peakTapsPerSec: peak,
    maxLanes,
    totalTime: t,
    failure: null,
  }
}

const MAX_ATTEMPTS = 2000

function buildLevels(): { levels: Level[]; results: SolverResult[] } {
  const levels: Level[] = []
  const results: SolverResult[] = []
  for (let idx = 0; idx < LEVEL_COUNT; idx++) {
    const spec = SPECS[idx]
    const level = idx + 1
    if (spec.fixedA !== undefined) {
      const queueA = spec.fixedA
      const queueB = spec.fixedB ?? ''
      const res = solveLevel(queueA, queueB, spec.speed)
      levels.push({
        level,
        name: spec.name,
        colors: spec.colors,
        speed: spec.speed,
        queueA,
        queueB,
        candles: 3,
      })
      results.push(res)
      continue
    }
    const c = Math.floor(idx / LEVELS_PER_CHAPTER)
    const local = idx % LEVELS_PER_CHAPTER
    const archetype = archetypeOf(local)
    const rng = mulberry32(Math.imul(level + 0x5e_ed, 0x9e_37_79_b9) >>> 0)
    const config = placementConfigFor(c, archetype)
    const kindSeq = buildKindSequence(config, spec.veiled, spec.wild, spec.cursed)
    let built: { queueA: string; queueB: string; res: SolverResult } | null = null
    let lastDiag = 'no attempts'
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const huesA = generateHues(spec.lenA, spec.colors, rng)
      if (huesA === null) {
        lastDiag = 'hueA'
        continue
      }
      const huesB = spec.lenB > 0 ? generateHues(spec.lenB, spec.colors, rng) : []
      if (huesB === null) {
        lastDiag = 'hueB'
        continue
      }
      const layout = placeLayout(spec.lenA, spec.lenB, kindSeq, config, rng)
      if (layout === null) {
        lastDiag = 'layout'
        continue
      }
      const queueA = encodeQueue(layout.a, huesA)
      const queueB = spec.lenB > 0 ? encodeQueue(layout.b, huesB) : ''
      const countA = countKinds(queueA)
      const countB = countKinds(queueB)
      if (countA.v + countB.v !== spec.veiled) {
        lastDiag = 'countV'
        continue
      }
      if (countA.w + countB.w !== spec.wild) {
        lastDiag = 'countW'
        continue
      }
      if (countA.c + countB.c !== spec.cursed) {
        lastDiag = 'countC'
        continue
      }
      const errA = validateLane(queueA, spec.lenA, spec.colors, countA.v, countA.w, countA.c)
      if (errA) {
        lastDiag = `laneA ${errA}`
        continue
      }
      if (spec.lenB > 0) {
        const errB = validateLane(queueB, spec.lenB, spec.colors, countB.v, countB.w, countB.c)
        if (errB) {
          lastDiag = `laneB ${errB}`
          continue
        }
      }
      const errHue = validateOverallHues(queueA, queueB, spec.colors)
      if (errHue) {
        lastDiag = errHue
        continue
      }
      const res = solveLevel(queueA, queueB, spec.speed)
      if (!res.cleared || res.minMargin < MIN_MARGIN) {
        lastDiag = res.cleared ? `margin ${res.minMargin.toFixed(3)}` : `solve ${res.failure}`
        continue
      }
      built = { queueA, queueB, res }
      break
    }
    if (!built) {
      throw new Error(`could not generate a valid level ${level} (${spec.name}): ${lastDiag}`)
    }
    levels.push({
      level,
      name: spec.name,
      colors: spec.colors,
      speed: spec.speed,
      queueA: built.queueA,
      queueB: built.queueB,
      candles: 3,
    })
    results.push(built.res)
  }
  return { levels, results }
}

function validateChapterNames(): string[] {
  const errors: string[] = []
  if (CHAPTER_NAMES.length !== CHAPTER_COUNT)
    errors.push(`CHAPTER_NAMES length ${CHAPTER_NAMES.length}`)
  const seen = new Set<string>()
  for (const name of CHAPTER_NAMES) {
    if (seen.has(name)) errors.push(`duplicate chapter name "${name}"`)
    seen.add(name)
    if (!/^[\x20-\x7e]+$/u.test(name)) errors.push(`non-ASCII chapter name "${name}"`)
    if (name.includes('"') || name.includes('\\')) errors.push(`bad chapter name chars "${name}"`)
    if (name.length > 22) errors.push(`chapter name too long (${name.length}): "${name}"`)
  }
  return errors
}

function firstSpecialIndex(q: string): number {
  for (let p = 0; p < q.length; p++) {
    if (!isNormalChar(q[p])) return p
  }
  return q.length
}

function alignedWildPairs(queueA: string, queueB: string): number {
  let pairs = 0
  const len = Math.min(queueA.length, queueB.length)
  for (let p = 0; p < len; p++) {
    if (queueA[p] === '*' && queueB[p] === '*') pairs++
  }
  return pairs
}

function crowdedCursed(queue: string): boolean {
  let last = -10
  for (let p = 0; p < queue.length; p++) {
    if (isCursedChar(queue[p])) {
      if (p - last < 2) return true
      last = p
    }
  }
  return false
}

function validateLevels(levels: Level[], results: SolverResult[]): string[] {
  const errors: string[] = []
  errors.push(...validateChapterNames())
  if (levels.length !== LEVEL_COUNT) errors.push(`LEVEL_COUNT mismatch: ${levels.length}`)
  const names = new Set<string>()
  for (const lv of levels) {
    if (names.has(lv.name)) errors.push(`duplicate level name "${lv.name}"`)
    names.add(lv.name)
    if (!/^[\x20-\x7e]+$/u.test(lv.name)) errors.push(`non-ASCII name "${lv.name}"`)
    if (lv.name.includes('"') || lv.name.includes('\\')) errors.push(`bad name chars "${lv.name}"`)
    if (lv.name.length > 22) errors.push(`name too long (${lv.name.length}): "${lv.name}"`)
    if (lv.candles !== 3) errors.push(`L${lv.level} candles ${lv.candles} != 3`)
  }

  // Chapter 1 speed curve invariants (v2 unchanged).
  if (SPECS[0].speed !== 0.07) errors.push(`L1 speed ${SPECS[0].speed} != 0.070`)
  for (let i = 1; i < 5; i++) {
    if (SPECS[i].speed <= SPECS[i - 1].speed) errors.push(`L${i + 1} speed must rise above L${i}`)
  }
  if (SPECS[5].speed >= SPECS[4].speed) errors.push('L6 (Twin Currents) must be slower than L5')
  for (let i = 6; i < LEVELS_PER_CHAPTER; i++) {
    if (SPECS[i].speed < SPECS[i - 1].speed) errors.push(`L${i + 1} speed drops below L${i}`)
  }
  // Chapter 1 queues are locked byte-for-byte to the v2/v3 tutorial table.
  for (let i = 0; i < LEVELS_PER_CHAPTER; i++) {
    if (
      levels[i].queueA !== CHAPTER_ONE_FIXED_QUEUES[i][0] ||
      levels[i].queueB !== CHAPTER_ONE_FIXED_QUEUES[i][1]
    ) {
      errors.push(`L${i + 1} Chapter 1 queue drifted from the locked table`)
    }
  }

  // Chapter curve invariants for chapters 2-12.
  for (let c = 1; c < CHAPTER_COUNT; c++) {
    const base = c * LEVELS_PER_CHAPTER
    let chapterMinOrb = Number.POSITIVE_INFINITY
    let chapterMaxOrb = 0
    let prevFinaleSpecials = 0
    for (let local = 0; local < LEVELS_PER_CHAPTER; local++) {
      const idx = base + local
      const spec = SPECS[idx]
      const lv = levels[idx]
      const level = idx + 1
      const total = spec.lenA + spec.lenB
      if (total < chapterMinOrb) chapterMinOrb = total
      if (total > chapterMaxOrb) chapterMaxOrb = total
      if (spec.colors !== 5) {
        errors.push(`L${level} colors ${spec.colors} != 5 in chapter ${c + 1}`)
      }
      if (spec.speed < CHAPTER_SPEED_MIN[c] - 1e-9 || spec.speed > CHAPTER_SPEED_MAX[c] + 1e-9) {
        errors.push(`L${level} speed ${spec.speed} out of chapter ${c + 1} range`)
      }
      const sprint = local === 11 || local === 21
      if (sprint && spec.lenB !== 0) errors.push(`L${level} sprint must be single-lane`)
      if (!sprint && spec.lenB === 0) errors.push(`L${level} must be dual-lane`)
      if (spec.lenB > 0 && lv.queueB.length !== spec.lenB) errors.push(`L${level} lane B length`)
      if (spec.lenB === 0 && lv.queueB !== '')
        errors.push(`L${level} single-lane must have empty queueB`)
      if (spec.cursed > 0 && spec.veiled <= 0) errors.push(`L${level} special counts malformed`)
      if (c === 1 && local < 2 && spec.cursed !== 0) {
        errors.push(`L${level} must not contain cursed orbs yet`)
      }
      if (c === 1 && local >= 2 && spec.cursed <= 0)
        errors.push(`L${level} should introduce cursed`)
      if (c > 1 && spec.cursed <= 0) errors.push(`L${level} should include cursed orbs`)
      if (spec.veiled <= 0) errors.push(`L${level} should include veiled orbs`)
      if (spec.wild <= 0) errors.push(`L${level} should include wildcards`)

      // ---- Pacing archetype invariants.
      const archetype = archetypeOf(local)
      const specials = spec.veiled + spec.wild + spec.cursed
      const baseDensity = 0.11 + 0.003 * c
      if (local === 0 && level > 25) {
        if (firstSpecialIndex(lv.queueA) < 4 || firstSpecialIndex(lv.queueB) < 4) {
          errors.push(`L${level} opener must open with four normal orbs per lane`)
        }
        if (total !== CHAPTER_ORB_MIN[c] || spec.speed !== CHAPTER_SPEED_MIN[c]) {
          errors.push(`L${level} opener must sit at chapter orb/speed minimum`)
        }
        if (firstSpecialIndex(lv.queueA) >= lv.queueA.length) {
          errors.push(`L${level} opener missing specials in lane A`)
        }
      }
      if (
        archetype === 'procession' &&
        spec.veiled < Math.floor(total * (0.045 + 0.002 * c) * 1.2)
      ) {
        errors.push(`L${level} veiled procession needs a heavier veiled cluster (${spec.veiled})`)
      }
      if (archetype === 'breath') {
        if (spec.lenB !== 0) errors.push(`L${level} breath must be single-lane`)
        if (
          spec.speed !==
          Math.round(
            (CHAPTER_SPEED_MIN[c] +
              (CHAPTER_SPEED_MAX[c] - CHAPTER_SPEED_MIN[c]) * SPEED_SHAPE[11]) *
              1000,
          ) /
            1000
        ) {
          errors.push(`L${level} breath speed should ease the chapter rail`)
        }
        if (specials > Math.ceil(total * baseDensity * 0.85)) {
          errors.push(`L${level} breath should thin its specials (${specials}/${total})`)
        }
        if (local > 0 && firstSpecialIndex(lv.queueA) < 4) {
          errors.push(`L${level} breath must open with four normal orbs`)
        }
      }
      if (archetype === 'respite') {
        if (spec.wild < Math.floor(total * (0.030 + 0.0015 * c) * 1.7)) {
          errors.push(`L${level} wildcard respite needs more wildcards (${spec.wild})`)
        }
        if (alignedWildPairs(lv.queueA, lv.queueB) < 2) {
          errors.push(`L${level} wildcard respite needs paired twin wildcards`)
        }
      }
      if (archetype === 'gauntlet') {
        if (spec.cursed < Math.floor(total * (0.015 + 0.001 * c) * 1.2)) {
          errors.push(`L${level} cursed gauntlet needs more cursed orbs (${spec.cursed})`)
        }
        if (crowdedCursed(lv.queueA) || crowdedCursed(lv.queueB)) {
          errors.push(`L${level} cursed gauntlet must space cursed orbs`)
        }
      }
      if (archetype === 'sprint') {
        if (spec.lenB !== 0) errors.push(`L${level} sprint must be single-lane`)
        if (spec.speed !== CHAPTER_SPEED_MAX[c]) {
          errors.push(`L${level} sprint must ride the chapter speed ceiling`)
        }
        if (
          total <
          CHAPTER_ORB_MIN[c] + Math.floor((CHAPTER_ORB_MAX[c] - CHAPTER_ORB_MIN[c]) * 0.55)
        ) {
          errors.push(`L${level} sprint should carry a fuller queue than the breath`)
        }
      }
      if (archetype === 'finale') {
        if (lv.queueA.length + lv.queueB.length !== CHAPTER_ORB_MAX[c]) {
          errors.push(`L${level} finale should reach top of orb range`)
        }
        if (spec.speed !== CHAPTER_SPEED_MAX[c])
          errors.push(`L${level} finale should hit speed ceiling`)
        if (specials < Math.floor(total * baseDensity * 0.95)) {
          errors.push(`L${level} finale should not thin its specials`)
        }
        if (c > 1 && specials <= prevFinaleSpecials) {
          errors.push(`L${level} finale special count must escalate across chapters`)
        }
        prevFinaleSpecials = specials
      }
    }
    if (chapterMinOrb < CHAPTER_ORB_MIN[c] || chapterMaxOrb > CHAPTER_ORB_MAX[c]) {
      errors.push(`chapter ${c + 1} orb range ${chapterMinOrb}-${chapterMaxOrb} outside curve`)
    }
    if (
      levels[base + LEVELS_PER_CHAPTER - 1].queueA.length +
        levels[base + LEVELS_PER_CHAPTER - 1].queueB.length !==
      CHAPTER_ORB_MAX[c]
    ) {
      errors.push(`chapter ${c + 1} finale should reach top of orb range`)
    }
  }

  // L300 climax check.
  {
    const last = levels[LEVEL_COUNT - 1]
    const lastSpec = SPECS[LEVEL_COUNT - 1]
    const lastTotal = lastSpec.lenA + lastSpec.lenB
    if (lastTotal !== 84) errors.push(`L300 total ${lastTotal} != 84`)
    if (last.colors !== 5) errors.push(`L300 colors ${last.colors} != 5`)
    if (last.queueB.length === 0) errors.push('L300 must be dual-lane')
    if (last.speed < 0.185 || last.speed > 0.195) {
      errors.push(`L300 speed ${last.speed} outside 0.185-0.195`)
    }
  }

  for (let i = 0; i < LEVEL_COUNT; i++) {
    const lv = levels[i]
    const spec = SPECS[i]
    const res = results[i]
    const level = lv.level
    const dual = spec.lenB > 0
    const total = spec.lenA + spec.lenB

    if (level <= LEVELS_PER_CHAPTER) {
      // Chapter 1 curve / shape invariants from REFINEMENT_V2 §1.6.
      if (level <= 3 && lv.colors !== 3) errors.push(`L${level} colors ${lv.colors} != 3`)
      if (level >= 4 && level <= 5 && lv.colors !== 4)
        errors.push(`L${level} colors ${lv.colors} != 4`)
      if (level >= 6 && level <= 8 && lv.colors !== 3)
        errors.push(`L${level} colors ${lv.colors} != 3`)
      if (level >= 9 && level <= 12 && lv.colors !== 4)
        errors.push(`L${level} colors ${lv.colors} != 4`)
      if (level >= 13 && lv.colors !== 5) errors.push(`L${level} colors ${lv.colors} != 5`)
      if (level <= 5 && dual) errors.push(`L${level} should be single-lane`)
      if (level === 6 && !dual) errors.push('L6 must be dual-lane')
      if (level >= 7 && !dual) errors.push(`L${level} must be dual-lane`)
      if (level >= 2 && level <= 7 && spec.wild > 0) errors.push(`L${level} has wildcard before L8`)
      if (level === 7 && spec.wild > 0) errors.push('L7 should not have wildcards yet')
      if (level === 8 && spec.wild === 0) errors.push('L8 must introduce wildcard')
      if (level >= 9 && spec.wild === 0) errors.push(`L${level} should include wildcards`)
      if (level >= 7 && spec.veiled === 0) errors.push(`L${level} should include veiled orbs`)
      if (level === 1 && spec.lenA !== 12) errors.push(`L1 length ${spec.lenA} != 12`)
      if (level === 1 && dual) errors.push('L1 must be single-lane')
      if (level === 6 && (spec.lenA !== 10 || spec.lenB !== 10)) {
        errors.push(`L6 should be ~10+10 (is ${spec.lenA}+${spec.lenB})`)
      }
      if (level >= 2 && total < 16) errors.push(`L${level} too short (${total})`)
      if (level <= 24 && total > 48) errors.push(`L${level} too long (${total})`)
      if (level >= 25 && (total < 50 || total > 60))
        errors.push(`L25 length ${total} out of 50..60`)
      if (spec.cursed !== 0) errors.push(`L${level} chapter 1 must not contain cursed orbs`)
    }

    // Structural queue checks.
    if (level === 1) {
      if (lv.queueA !== '012C*B*10210') errors.push(`L1 tutorial queue changed: ${lv.queueA}`)
      const q = lv.queueA
      if (q.length !== 12) errors.push(`L1 length ${q.length} != 12`)
      if (!isNormalChar(q[0])) errors.push('L1 must start with a normal orb')
      if (q[1] !== '1' || q[2] !== '2')
        errors.push('L1 combo/resonance lessons must follow amber+teal+violet')
      if (q[3] !== 'C' || q[4] !== '*' || q[5] !== 'B' || q[6] !== '*') {
        errors.push('L1 lesson order must be veiled, wildcard, veiled, wildcard')
      }
      let v = 0
      let w = 0
      for (const ch of q) {
        if (isVeiledChar(ch)) v++
        if (ch === '*') w++
      }
      if (v !== 2) errors.push(`L1 veiled count ${v} != 2`)
      if (w !== 2) errors.push(`L1 wildcard count ${w} != 2`)
      for (let p = q.length - 5; p < q.length; p++) {
        if (!isNormalChar(q[p])) errors.push(`L1 trailing orb ${p} must be normal`)
      }
    } else {
      const countA = countKinds(lv.queueA)
      const countB = countKinds(lv.queueB)
      const errA = validateLane(lv.queueA, spec.lenA, lv.colors, countA.v, countA.w, countA.c)
      if (errA) errors.push(`L${level} lane A: ${errA}`)
      if (dual) {
        const errB = validateLane(lv.queueB, spec.lenB, lv.colors, countB.v, countB.w, countB.c)
        if (errB) errors.push(`L${level} lane B: ${errB}`)
      } else if (lv.queueB !== '') {
        errors.push(`L${level} single-lane must have empty queueB`)
      }
      if (countA.v + countB.v !== spec.veiled) errors.push(`L${level} veiled total mismatch`)
      if (countA.w + countB.w !== spec.wild) errors.push(`L${level} wildcard total mismatch`)
      if (countA.c + countB.c !== spec.cursed) errors.push(`L${level} cursed total mismatch`)
      const errHue = validateOverallHues(lv.queueA, lv.queueB, lv.colors)
      if (errHue) errors.push(`L${level}: ${errHue}`)
    }

    // Solver gate.
    if (!res.cleared) errors.push(`L${level} solver failed: ${res.failure ?? 'unknown'}`)
    if (res.candlesLost !== 0) errors.push(`L${level} loses ${res.candlesLost} candle(s)`)
    if (res.minMargin < MIN_MARGIN) {
      errors.push(`L${level} min margin ${res.minMargin.toFixed(3)}s < ${MIN_MARGIN}s`)
    }

    // Chapter 1 named checkpoints unchanged.
    if (level === 6 && lv.name !== 'Twin Currents') errors.push('L6 name changed')
    if (level === 8 && lv.name !== 'Wild Card') errors.push('L8 name changed')
    if (level === 25) {
      if (spec.veiled === 0 || spec.wild === 0) errors.push('L25 must use all mechanics')
      if (lv.colors !== 5) errors.push('L25 must use 5 colors')
      if (lv.name !== 'The Medium') errors.push('L25 name changed')
    }
  }
  return Array.from(new Set(errors))
}

function emitLevelsAs(levels: Level[]): string {
  const lines: string[] = []
  lines.push('// Generated by tools/gen-levels.ts - do not edit by hand.')
  lines.push('')
  lines.push(`export const CHAPTER_COUNT: i32 = ${CHAPTER_COUNT};`)
  lines.push(`export const LEVELS_PER_CHAPTER: i32 = ${LEVELS_PER_CHAPTER};`)
  lines.push('export const CHAPTER_NAMES: StaticArray<string> = [')
  for (let i = 0; i < CHAPTER_NAMES.length; i++) {
    lines.push(`  "${CHAPTER_NAMES[i]}"${i < CHAPTER_NAMES.length - 1 ? ',' : ''}`)
  }
  lines.push('];')
  lines.push(`export const LEVEL_COUNT: i32 = ${LEVEL_COUNT};`)
  lines.push('export const LEVEL_NAMES: StaticArray<string> = [')
  for (let i = 0; i < levels.length; i++) {
    lines.push(`  "${levels[i].name}"${i < levels.length - 1 ? ',' : ''}`)
  }
  lines.push('];')
  lines.push('export const LEVEL_QUEUES_A: StaticArray<string> = [')
  for (let i = 0; i < levels.length; i++) {
    lines.push(`  "${levels[i].queueA}"${i < levels.length - 1 ? ',' : ''}`)
  }
  lines.push('];')
  lines.push('export const LEVEL_QUEUES_B: StaticArray<string> = [')
  for (let i = 0; i < levels.length; i++) {
    lines.push(`  "${levels[i].queueB}"${i < levels.length - 1 ? ',' : ''}`)
  }
  lines.push('];')
  lines.push(
    `export const LEVEL_SPEEDS: StaticArray<f32> = [${levels.map((l) => l.speed.toFixed(3)).join(', ')}];`,
  )
  lines.push(
    `export const LEVEL_COLORS: StaticArray<i32> = [${levels.map((l) => l.colors).join(', ')}];`,
  )
  lines.push(
    `export const LEVEL_CANDLES: StaticArray<i32> = [${levels.map((l) => l.candles).join(', ')}];`,
  )
  lines.push('')
  return lines.join('\n')
}

function validateEmittedSource(src: string): string[] {
  const errors: string[] = []
  const expected = [
    'CHAPTER_COUNT',
    'LEVELS_PER_CHAPTER',
    'CHAPTER_NAMES',
    'LEVEL_COUNT',
    'LEVEL_NAMES',
    'LEVEL_QUEUES_A',
    'LEVEL_QUEUES_B',
    'LEVEL_SPEEDS',
    'LEVEL_COLORS',
    'LEVEL_CANDLES',
  ]
  const exports = [
    ...src.matchAll(/^export\s+(?:const|let|var|function|class|type|enum)\s+(\w+)/gmu),
  ].map((m) => m[1])
  if (exports.length !== expected.length || exports.some((e, i) => e !== expected[i])) {
    errors.push(`unexpected exports: ${exports.join(', ')}`)
  }
  if (/^\s*import\b/mu.test(src)) errors.push('generated source contains an import')
  for (const name of expected) {
    if (!new RegExp(`^export const ${name}: `, 'mu').test(src)) {
      errors.push(`missing declaration ${name}`)
    }
  }
  const countMatch = src.match(/export const LEVEL_COUNT: i32 = (\d+);/u)
  if (!countMatch || Number(countMatch[1]) !== LEVEL_COUNT) {
    errors.push(`LEVEL_COUNT literal is not ${LEVEL_COUNT}`)
  }
  if (!src.includes(`export const CHAPTER_COUNT: i32 = ${CHAPTER_COUNT};`)) {
    errors.push('CHAPTER_COUNT literal mismatch')
  }
  if (!src.includes(`export const LEVELS_PER_CHAPTER: i32 = ${LEVELS_PER_CHAPTER};`)) {
    errors.push('LEVELS_PER_CHAPTER literal mismatch')
  }
  return errors
}

let built: { levels: Level[]; results: SolverResult[] }
try {
  built = buildLevels()
} catch (e) {
  console.error(`FAIL — ${e instanceof Error ? e.message : String(e)}`)
  process.exit(1)
}
const { levels, results } = built
const errors = validateLevels(levels, results)
const source = emitLevelsAs(levels)
errors.push(...validateEmittedSource(source))

if (process.env.SS_LEVEL_DETAIL === '1') {
  const header =
    'lvl name              ln  col  spd    vld wld crs taps peak/s avg/s lanes margin  time   queueA | queueB'
  console.log(header)
  for (let i = 0; i < levels.length; i++) {
    const lv = levels[i]
    const res = results[i]
    const veiled = [...(lv.queueA + lv.queueB)].filter(isVeiledChar).length
    const wild = [...(lv.queueA + lv.queueB)].filter((ch) => ch === '*').length
    const cursed = [...(lv.queueA + lv.queueB)].filter(isCursedChar).length
    const total = lv.queueA.length + lv.queueB.length
    const ok = res.cleared && res.minMargin >= MIN_MARGIN ? 'PASS' : 'FAIL'
    const active = Math.max(0.001, res.totalTime - START_DELAY)
    console.log(
      `${String(lv.level).padStart(3)} ${lv.name.padEnd(17)} ${String(total).padStart(3)} ${String(lv.colors).padStart(3)}  ${lv.speed.toFixed(3)}  ${String(veiled).padStart(3)} ${String(wild).padStart(3)} ${String(cursed).padStart(3)} ${String(res.taps).padStart(4)}  ${res.peakTapsPerSec.toFixed(2).padStart(5)} ${(res.taps / active).toFixed(2).padStart(5)} ${String(res.maxLanes).padStart(5)}  ${res.minMargin.toFixed(3).padStart(6)} ${res.totalTime.toFixed(2).padStart(5)}  ${ok}  ${lv.queueA}${lv.queueB ? ' | ' + lv.queueB : ''}`,
    )
  }
  console.log('')
}

// Per-chapter roll-up summary.
for (let c = 0; c < CHAPTER_COUNT; c++) {
  const base = c * LEVELS_PER_CHAPTER
  let pass = 0
  let minMargin = Number.POSITIVE_INFINITY
  let minSpeed = Number.POSITIVE_INFINITY
  let maxSpeed = 0
  let minOrb = Number.POSITIVE_INFINITY
  let maxOrb = 0
  for (let local = 0; local < LEVELS_PER_CHAPTER; local++) {
    const idx = base + local
    const lv = levels[idx]
    const res = results[idx]
    if (res.cleared && res.candlesLost === 0 && res.minMargin >= MIN_MARGIN) pass++
    if (res.minMargin < minMargin) minMargin = res.minMargin
    if (lv.speed < minSpeed) minSpeed = lv.speed
    if (lv.speed > maxSpeed) maxSpeed = lv.speed
    const total = lv.queueA.length + lv.queueB.length
    if (total < minOrb) minOrb = total
    if (total > maxOrb) maxOrb = total
  }
  console.log(
    `ch ${String(c + 1).padStart(2, '0')} ${CHAPTER_NAMES[c].padEnd(18)} PASS ${String(pass).padStart(2)}/25 minMargin=${minMargin.toFixed(3)}s speed=${minSpeed.toFixed(3)}-${maxSpeed.toFixed(3)} orbs=${minOrb}-${maxOrb}`,
  )
}

const totalOrbs = levels.reduce((a, lv) => a + lv.queueA.length + lv.queueB.length, 0)
const totalPass = results.filter(
  (r) => r.cleared && r.candlesLost === 0 && r.minMargin >= MIN_MARGIN,
).length
const minMargin = Math.min(...results.map((r) => r.minMargin))
const maxSpeed = Math.max(...levels.map((l) => l.speed))
console.log('')
console.log(
  `levels=${levels.length} pass=${totalPass}/${levels.length} totalOrbs=${totalOrbs} speedRange=${Math.min(...levels.map((l) => l.speed)).toFixed(3)}-${maxSpeed.toFixed(3)} minMargin=${minMargin.toFixed(3)}s (>=${MIN_MARGIN}s) reaction=${REACTION}s cadence=${CADENCE}s`,
)

if (errors.length > 0) {
  console.error('\nFAIL')
  for (const e of errors) console.error(`  - ${e}`)
  process.exit(1)
}

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, '..', 'game')
const outFile = join(outDir, 'levels.as')
mkdirSync(outDir, { recursive: true })
writeFileSync(outFile, source)

console.log(`\nPASS — ${totalPass}/${levels.length} levels verified, wrote ${outFile}`)
