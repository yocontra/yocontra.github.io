// Deterministic generator + validator for Spectral Sort v3 collection data
// (spirit photographs, centerpieces, curios, achievements, helper functions).
// Run: bun tools/gen-collection.ts
//
// Output: game/collection.as. Everything here is original Victorian-spiritualist
// flavor text; the generator validates counts, uniqueness, ASCII, length limits,
// stat ids, thresholds, monotonicity and duplicates before writing. It exits
// non-zero on any failure and never uses randomness, so reruns are byte-identical.

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

// ---- Limits / contract constants
const PHOTO_COUNT = 60
const PHOTO_PER_CHAPTER = 5
const CENTERPIECE_COUNT = 12
const CURIO_COUNT = 24
const ACH_COUNT = 80
const ACH_PER_STAT = 4
const STAT_COUNT = 20
const MAX_NAME_LEN = 26
const MAX_FLAVOR_LEN = 90
const MAX_DESC_LEN = 60
const PHOTO_STAR_MIN = [3, 9, 18, 30, 45] as const

// Chapter names must match RELEASE_V3.md §1 / game/levels.as.
const CHAPTER_NAMES: readonly string[] = [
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

// Each centerpiece name must carry the chapter's distinctive keyword.
const CHAPTER_KEYWORDS: readonly string[] = [
  'Drawing Room',
  'Conservatory',
  'Library',
  'Ballroom',
  'Chapel',
  'Nursery',
  'Observatory',
  'Parlor',
  'Cellar',
  'Gallery',
  'Bell Tower',
  'Hollow Hour',
]

// ---- Stat definitions (ids are part of the save/collection contract)
interface StatDef {
  id: number
  name: string
  label: string
  cap: number
}

const STAT_DEFS: readonly StatDef[] = [
  { id: 0, name: 'STAT_LEVELS_CLEARED', label: 'levels cleared', cap: 300 },
  { id: 1, name: 'STAT_STARS_ALL', label: 'campaign stars', cap: 900 },
  { id: 2, name: 'STAT_THREE_STARS', label: 'three-star levels', cap: 300 },
  { id: 3, name: 'STAT_CHAPTERS_COMPLETE', label: 'chapters complete', cap: 12 },
  { id: 4, name: 'STAT_ABSORBED', label: 'spirits absorbed', cap: Number.POSITIVE_INFINITY },
  { id: 5, name: 'STAT_MAX_COMBO', label: 'best combo', cap: 500 },
  { id: 6, name: 'STAT_RESONANT', label: 'resonant absorbs', cap: Number.POSITIVE_INFINITY },
  { id: 7, name: 'STAT_MANIFEST', label: 'manifest bursts', cap: Number.POSITIVE_INFINITY },
  { id: 8, name: 'STAT_WILD', label: 'wildcards absorbed', cap: Number.POSITIVE_INFINITY },
  { id: 9, name: 'STAT_VEILED', label: 'veiled cracked', cap: Number.POSITIVE_INFINITY },
  { id: 10, name: 'STAT_CURSED', label: 'cursed struck', cap: Number.POSITIVE_INFINITY },
  { id: 11, name: 'STAT_DAILY_WINS', label: 'daily wins', cap: Number.POSITIVE_INFINITY },
  { id: 12, name: 'STAT_DAILY_STREAK', label: 'daily streak', cap: Number.POSITIVE_INFINITY },
  {
    id: 13,
    name: 'STAT_DAILY_BEST_STREAK',
    label: 'best daily streak',
    cap: Number.POSITIVE_INFINITY,
  },
  { id: 14, name: 'STAT_DAILY_BEST', label: 'daily best score', cap: 12_000 },
  { id: 15, name: 'STAT_WEEKLY_WINS', label: 'weekly wins', cap: Number.POSITIVE_INFINITY },
  { id: 16, name: 'STAT_WEEKLY_BEST', label: 'weekly best score', cap: 22_000 },
  { id: 17, name: 'STAT_ENDLESS_BEST', label: 'endless best score', cap: Number.POSITIVE_INFINITY },
  {
    id: 18,
    name: 'STAT_ENDLESS_ORBS',
    label: 'endless orbs (best run)',
    cap: Number.POSITIVE_INFINITY,
  },
  { id: 19, name: 'STAT_ENDLESS_RUNS', label: 'endless runs', cap: Number.POSITIVE_INFINITY },
]

// ---- Content types
interface NamedFlavor {
  name: string
  flavor: string
}

interface CurioDef {
  name: string
  flavor: string
  stat: number
  threshold: number
}

interface AchDef {
  stat: number
  threshold: number
  name: string
  desc: string
}

// ---- Spirit photographs: 5 per chapter, themed to the 12 chapters
const PHOTO_CHAPTERS: readonly (readonly NamedFlavor[])[] = [
  // 1. The Drawing Room
  [
    {
      name: 'The First Circle',
      flavor: 'Five hands on the table, and a sixth that no sitter brought.',
    },
    {
      name: 'Table of Whispers',
      flavor: 'The mahogany answered questions before the medium asked them.',
    },
    {
      name: 'Candle at the Mantel',
      flavor: 'Its flame leans toward an empty chair whenever the bell rings.',
    },
    {
      name: 'The Unseen Guest',
      flavor: 'He arrives just after the clock stops and leaves before the toast.',
    },
    {
      name: 'Hands in the Dark',
      flavor: "Only the sitters' knuckles remain in focus; the rest is warmth.",
    },
  ],
  // 2. The Conservatory
  [
    {
      name: 'Fernlight Apparition',
      flavor: 'A pale figure walks the glasshouse at dusk, leaving dew instead of footprints.',
    },
    {
      name: 'The Glasshouse Veil',
      flavor: 'Fog gathers beneath the panes and spells out a name in the condensation.',
    },
    {
      name: 'Mist Among the Palms',
      flavor: 'The palms bend inward as if listening to a visitor only they can see.',
    },
    {
      name: 'Orchid in Mourning',
      flavor: 'This bloom opens only beside the empty bench where a widow once sang.',
    },
    {
      name: 'Roots That Remember',
      flavor: 'Beneath the flagstones, the fig spreads in the shape of a family tree.',
    },
  ],
  // 3. The Library
  [
    {
      name: 'Ink That Would Not Dry',
      flavor: 'The page keeps rewriting the same plea in a hand no living scholar knows.',
    },
    {
      name: 'The Reading Room Ghost',
      flavor: 'A lamplit reader sits in the corner, turning pages that rustle after he vanishes.',
    },
    {
      name: 'Marginalia of the Dead',
      flavor: 'Notes in the margins argue with the printed text in three vanished hands.',
    },
    {
      name: 'A Book Left Open',
      flavor: 'No draft moves the pages, yet the bookmark advances each night.',
    },
    {
      name: 'The Silent Lexicon',
      flavor: 'The forbidden dictionary hums softly when someone speaks a name aloud.',
    },
  ],
  // 4. The Ballroom
  [
    {
      name: 'The Unlit Chandelier',
      flavor: 'Candles ignite as the orchestra starts, though the orchestra is only dust.',
    },
    {
      name: 'Waltz for Empty Arms',
      flavor: 'A couple turns slowly across the floor, casting shadows without bodies.',
    },
    {
      name: 'Slippers on the Stair',
      flavor: 'A single pair of dancing slippers waits where the marble staircase begins.',
    },
    {
      name: 'The Last Cotillion',
      flavor: 'Two hundred guests were invited; only the mirror shows them returning.',
    },
    {
      name: 'Silk in the Lamplight',
      flavor: 'A trailing sleeve crosses the dance floor, stiff with a century of dust.',
    },
  ],
  // 5. The Chapel
  [
    {
      name: 'Pew of Cold Marble',
      flavor: 'One bench stays colder than the others, even in August.',
    },
    { name: 'The Hollow Hymn', flavor: 'The choir loft echoes a hymn that no hymnbook contains.' },
    {
      name: 'Stained Glass Witness',
      flavor: 'Every figure in the window turns its painted eyes toward the aisle.',
    },
    {
      name: 'Ash on the Altar',
      flavor: 'The ashes reform into a name each midnight, then scatter again.',
    },
    {
      name: 'Kneeling in Shadow',
      flavor: 'The shadow at the rail kneels long after the last parishioner leaves.',
    },
  ],
  // 6. The Nursery
  [
    {
      name: 'The Rocking Horse',
      flavor: 'It rocks on its own while a small voice counts the strokes.',
    },
    {
      name: 'Lullaby in the Hall',
      flavor: 'A lullaby drifts under the door from a room that has no crib.',
    },
    {
      name: 'Paper Soldiers',
      flavor: 'Tiny regiments stand at attention on the sill, marching toward the window.',
    },
    {
      name: 'The Empty Cradle',
      flavor: 'The rockers sway in rhythm with a tune hummed in the walls.',
    },
    {
      name: 'Doll with Glass Eyes',
      flavor: 'Her eyes are fixed on the doorway, and they follow only the unseen.',
    },
  ],
  // 7. The Observatory
  [
    {
      name: 'The Backward Lens',
      flavor: 'Through the eyepiece, the stars are falling upward into a dark hour.',
    },
    {
      name: 'Orbit of the Lost',
      flavor: 'A small light circles a star that has been dead for years.',
    },
    {
      name: 'The Dimming Star',
      flavor: 'Every plate records it dimmer by a hair, though the night sky stays unchanged.',
    },
    {
      name: 'Telescope at Midnight',
      flavor: 'The brass tube points at the ceiling and still shows a sky.',
    },
    {
      name: 'Constellation of Ash',
      flavor: 'Forty stars arrange themselves into the face of someone waiting.',
    },
  ],
  // 8. The Parlor
  [
    {
      name: 'Tea for the Departed',
      flavor: 'Two cups steam on the tray; only one chair is ever pulled out.',
    },
    {
      name: 'The Music Box Waltz',
      flavor: 'The tin cylinder plays a tune its maker never cut into it.',
    },
    {
      name: 'Portrait with No Sitter',
      flavor: 'The velvet chair in the painting was empty on the night it was finished.',
    },
    {
      name: 'Mirror Across the Hall',
      flavor: 'The reflection blinks a moment after the visitor does.',
    },
    {
      name: 'Cards on the Round Table',
      flavor: "The deck deals itself a hand that always includes the dead man's card.",
    },
  ],
  // 9. The Cellar
  [
    {
      name: 'Barrel of Old Voices',
      flavor: 'Lean close and hear a toast in a language that died with the vintage.',
    },
    {
      name: 'The Damp Lantern',
      flavor: 'Its flame burns blue beside the bricked arch no map mentions.',
    },
    {
      name: 'Chains Without a Key',
      flavor: 'The iron links clink gently, as though someone had just set them down.',
    },
    {
      name: 'Vintage of 1863',
      flavor: 'The bottle is sealed with a wax seal bearing a house that never existed.',
    },
    {
      name: 'Footsteps on the Stair',
      flavor: 'They descend to the cellar every dusk and never climb back up.',
    },
  ],
  // 10. The Gallery
  [
    {
      name: 'Frame Without a Face',
      flavor: 'The canvas shows only an empty coat and a shadow holding its hat.',
    },
    {
      name: 'The Painted Eavesdropper',
      flavor: 'Its ear is pressed to the painted wall, and the wall is listening too.',
    },
    {
      name: 'Oil and Ectoplasm',
      flavor: 'A vaporous smear crosses the varnish, shaped like a reaching hand.',
    },
    {
      name: 'The Unfinished Bust',
      flavor: 'The sculptor left the eyes blank; they are not blank after midnight.',
    },
    {
      name: 'Gallery of Turned Eyes',
      flavor: 'Every portrait in the west wing faces the door when the lamps are low.',
    },
  ],
  // 11. The Bell Tower
  [
    {
      name: 'Rope That Swung Alone',
      flavor: 'It sways and stops, as if a hand withdrew the moment the photograph was taken.',
    },
    {
      name: 'The Thirteenth Toll',
      flavor: 'The clock strikes thirteen on nights when the fog hides the town.',
    },
    {
      name: 'Bronze in the Wind',
      flavor: 'The great bell murmurs without moving, humming a note no metal owns.',
    },
    {
      name: 'Watchman in the Belfry',
      flavor: 'His lantern is still lit, though the watchman was buried last spring.',
    },
    {
      name: 'Echo Above the Rooftops',
      flavor: 'The sound returns from the sky a full minute after the rope is still.',
    },
  ],
  // 12. The Hollow Hour
  [
    {
      name: 'The Hollow Hour',
      flavor: 'Three in the morning, and the whole house holds its breath together.',
    },
    {
      name: 'Threshold of the Last Lamp',
      flavor: 'The final flame in the hall marks where the waking world ends.',
    },
    {
      name: 'At the Edge of Morning',
      flavor: 'A grey light rises from the wrong horizon and the clocks agree to wait.',
    },
    {
      name: 'The Final Guest',
      flavor: 'He has been expected all evening, and he brings the silence with him.',
    },
    {
      name: 'Beyond the Veil',
      flavor: 'The glass turns clear and shows a room with no walls, only company.',
    },
  ],
]

// ---- Centerpieces: 1 per chapter, each tied to its chapter
const CENTERPIECES: readonly NamedFlavor[] = [
  {
    name: 'The Drawing Room Circle',
    flavor: 'The table tipped once for every name, and the circle never truly closed.',
  },
  {
    name: 'The Conservatory Bloom',
    flavor: 'A night-blooming lily that opens for the dead and closes before dawn.',
  },
  {
    name: 'The Library Grimoire',
    flavor: "Bound in black morocco, its pages turn themselves to the visitor's chapter.",
  },
  {
    name: 'The Ballroom Finale',
    flavor: 'The last figure of the cotillion, frozen mid-turn in a photograph of dust.',
  },
  {
    name: 'The Chapel Reliquary',
    flavor: 'A silver casket that chimes at vespers, though its bell was lost to the flood.',
  },
  {
    name: 'The Nursery Music Box',
    flavor: 'A painted toy that plays the lullaby only children can hear clearly.',
  },
  {
    name: 'The Observatory Atlas',
    flavor: 'Star charts of a sky that has not existed since the house was raised.',
  },
  {
    name: 'The Parlor Portrait',
    flavor: 'A family portrait with one chair empty and one figure too many.',
  },
  {
    name: 'The Cellar Vault',
    flavor: 'The sealed cellar door that opens onto a chamber larger than the house.',
  },
  {
    name: 'The Gallery Masterpiece',
    flavor: 'An unfinished canvas that finishes itself whenever the lamps are lowered.',
  },
  {
    name: 'The Bell Tower Peal',
    flavor: 'The great bronze bell whose lowest note is heard only in dreams.',
  },
  {
    name: 'The Hollow Hour Crown',
    flavor: 'The final keepsake: a crown of cold light from the hour beyond the veil.',
  },
]

// ---- Curios: 24 distinct keepsakes, spread across stats
const CURIOS: readonly CurioDef[] = [
  {
    stat: 4,
    threshold: 50,
    name: 'Watch of Still Hours',
    flavor: 'Its hands rest at the hour a spirit first brushed past your sleeve.',
  },
  {
    stat: 4,
    threshold: 500,
    name: 'Phial of First Ectoplasm',
    flavor: 'A stoppered vial of pearly mist that glows faintly when orbs draw near.',
  },
  {
    stat: 4,
    threshold: 2500,
    name: 'Casket of Gathered Wisps',
    flavor: 'A velvet-lined reliquary crowded with the quiet afterglow of many seances.',
  },
  {
    stat: 1,
    threshold: 120,
    name: 'Brass Star Chart',
    flavor: 'A folding chart studded with tiny jewels marking each star you have earned.',
  },
  {
    stat: 2,
    threshold: 30,
    name: 'Gilded Laurel Pin',
    flavor: 'Awarded only for spotless rounds; its leaves never tarnish in the lamplight.',
  },
  {
    stat: 0,
    threshold: 15,
    name: 'Candle Stub Shelf',
    flavor: 'Fifteen melted stubs lined in order, each one a room you refused to leave dark.',
  },
  {
    stat: 0,
    threshold: 150,
    name: 'Half-House Ledger',
    flavor: 'A leather ledger recording a century and a half of rooms brought back to light.',
  },
  {
    stat: 3,
    threshold: 2,
    name: 'Twin Wax Seals',
    flavor: 'Two seals pressed in deep crimson, proving two wings of the house are settled.',
  },
  {
    stat: 3,
    threshold: 8,
    name: 'Eight-Pointed Compass',
    flavor: 'Its needle points always toward the rooms still waiting for your lamp.',
  },
  {
    stat: 5,
    threshold: 20,
    name: 'Rosary of Linked Beads',
    flavor: 'Twenty jet beads strung without a gap, warm from a steady hand.',
  },
  {
    stat: 5,
    threshold: 75,
    name: 'Sable Bead Spindle',
    flavor: 'A spinner threaded with seventy-five beads that hum when spun together.',
  },
  {
    stat: 6,
    threshold: 35,
    name: 'Tuning Fork of the Veil',
    flavor: 'Its note matches the exact pitch at which a spirit answers in harmony.',
  },
  {
    stat: 7,
    threshold: 30,
    name: 'Empty Manifest Jar',
    flavor: 'A wide glass jar that rattles when a vessel is close to overflowing.',
  },
  {
    stat: 8,
    threshold: 15,
    name: "Joker's Ivory Token",
    flavor: 'A carved token stamped with a star, always found face up in the drawer.',
  },
  {
    stat: 8,
    threshold: 150,
    name: 'Star-Marked Die',
    flavor: 'Its faces show no numbers, only the wild spark that accepts any hue.',
  },
  {
    stat: 9,
    threshold: 50,
    name: 'Cracked Opera Glass',
    flavor: 'A brass spyglass through which the shrouded shapes look almost like friends.',
  },
  {
    stat: 9,
    threshold: 350,
    name: 'Mourning Veil Fragment',
    flavor: 'A square of black lace that lifts when someone calls a hidden spirit by name.',
  },
  {
    stat: 10,
    threshold: 5,
    name: 'Charred Spirit Ledger',
    flavor: 'Its scorched pages record the first five curses you dared to strike.',
  },
  {
    stat: 10,
    threshold: 150,
    name: 'Iron Hex Nail',
    flavor: "Cold iron twisted by a witch's bargain, kept for luck against the bitten orbs.",
  },
  {
    stat: 11,
    threshold: 3,
    name: 'Almanac of Three Mornings',
    flavor: 'Three dates underlined in red ink: proof that the dawn seance is a ritual now.',
  },
  {
    stat: 13,
    threshold: 6,
    name: 'Six-Day Candle Ring',
    flavor: 'Six small tapers joined in a wreath, each one lit on a different morning.',
  },
  {
    stat: 16,
    threshold: 8500,
    name: 'Silver Seance Medal',
    flavor: 'Struck for a single week of hauntings worthy of the Sunday papers.',
  },
  {
    stat: 18,
    threshold: 100,
    name: 'Bottomless Hourglass',
    flavor: 'Its sand falls upward in a slow loop, counting orbs that never seem to end.',
  },
  {
    stat: 19,
    threshold: 3,
    name: 'Midnight Loop Charm',
    flavor: 'A tiny brass gear worn smooth by three nights of returning to the start.',
  },
]

// ---- Achievements: exactly 4 per stat, thresholds strictly increasing per stat
const ACHIEVEMENTS: readonly AchDef[] = [
  // 0: levels cleared
  { stat: 0, threshold: 1, name: 'First Footfall', desc: 'Clear 1 level' },
  { stat: 0, threshold: 25, name: 'Drawing Room Regular', desc: 'Clear 25 levels' },
  { stat: 0, threshold: 100, name: 'Seasoned Investigator', desc: 'Clear 100 levels' },
  { stat: 0, threshold: 300, name: 'Master of the House', desc: 'Clear all 300 levels' },
  // 1: campaign stars
  { stat: 1, threshold: 3, name: 'First Gleam', desc: 'Earn 3 campaign stars' },
  { stat: 1, threshold: 75, name: 'Star Collector', desc: 'Earn 75 campaign stars' },
  { stat: 1, threshold: 300, name: 'Constellation Maker', desc: 'Earn 300 campaign stars' },
  { stat: 1, threshold: 900, name: 'Firmament of Light', desc: 'Earn all 900 campaign stars' },
  // 2: three-star levels
  { stat: 2, threshold: 1, name: 'Perfect Circle', desc: 'Three-star 1 level' },
  { stat: 2, threshold: 10, name: 'Flawless Ten', desc: 'Three-star 10 levels' },
  { stat: 2, threshold: 50, name: 'Golden Fifty', desc: 'Three-star 50 levels' },
  { stat: 2, threshold: 250, name: 'Unblemished Record', desc: 'Three-star 250 levels' },
  // 3: chapters complete
  { stat: 3, threshold: 1, name: 'Chapter Closed', desc: 'Complete 1 chapter' },
  { stat: 3, threshold: 3, name: 'Three Wings Cleared', desc: 'Complete 3 chapters' },
  { stat: 3, threshold: 6, name: 'Half the House', desc: 'Complete 6 chapters' },
  { stat: 3, threshold: 12, name: 'The Whole Mansion', desc: 'Complete all 12 chapters' },
  // 4: absorbed
  { stat: 4, threshold: 250, name: 'Gathering Wisps', desc: 'Absorb 250 spirits' },
  { stat: 4, threshold: 1000, name: 'Keeper of the Threshold', desc: 'Absorb 1000 spirits' },
  { stat: 4, threshold: 5000, name: 'Tide of Souls', desc: 'Absorb 5000 spirits' },
  { stat: 4, threshold: 15_000, name: 'Bottomless Vessel', desc: 'Absorb 15000 spirits' },
  // 5: max combo
  { stat: 5, threshold: 10, name: 'Steady Hand', desc: 'Reach a 10 combo' },
  { stat: 5, threshold: 25, name: 'Unbroken Chain', desc: 'Reach a 25 combo' },
  { stat: 5, threshold: 50, name: 'Seance Streak', desc: 'Reach a 50 combo' },
  { stat: 5, threshold: 100, name: 'Perfect Medium', desc: 'Reach a 100 combo' },
  // 6: resonant
  { stat: 6, threshold: 10, name: 'Sympathetic Note', desc: 'Trigger 10 resonance absorbs' },
  { stat: 6, threshold: 50, name: 'Of One Mind', desc: 'Trigger 50 resonance absorbs' },
  { stat: 6, threshold: 200, name: 'Chorus of Echoes', desc: 'Trigger 200 resonance absorbs' },
  { stat: 6, threshold: 600, name: 'Perfect Accord', desc: 'Trigger 600 resonance absorbs' },
  // 7: manifest
  { stat: 7, threshold: 10, name: 'First Manifestation', desc: 'Manifest 10 spirit bursts' },
  { stat: 7, threshold: 50, name: 'Vessel-Filler', desc: 'Manifest 50 spirit bursts' },
  { stat: 7, threshold: 200, name: 'Bursting Archive', desc: 'Manifest 200 spirit bursts' },
  { stat: 7, threshold: 500, name: 'Full House', desc: 'Manifest 500 spirit bursts' },
  // 8: wild
  { stat: 8, threshold: 5, name: 'Lucky Draw', desc: 'Absorb 5 wildcards' },
  { stat: 8, threshold: 25, name: "Joker's Favor", desc: 'Absorb 25 wildcards' },
  { stat: 8, threshold: 100, name: 'Wild at Heart', desc: 'Absorb 100 wildcards' },
  { stat: 8, threshold: 300, name: 'Deck of Fools', desc: 'Absorb 300 wildcards' },
  // 9: veiled
  { stat: 9, threshold: 25, name: 'Peeking Through', desc: 'Crack 25 veiled spirits' },
  { stat: 9, threshold: 100, name: 'Lifting the Gauze', desc: 'Crack 100 veiled spirits' },
  { stat: 9, threshold: 400, name: 'Mist Walker', desc: 'Crack 400 veiled spirits' },
  { stat: 9, threshold: 1000, name: 'Unveiled', desc: 'Crack 1000 veiled spirits' },
  // 10: cursed
  { stat: 10, threshold: 10, name: 'First Wound', desc: 'Strike 10 cursed spirits' },
  { stat: 10, threshold: 50, name: 'Bramble of Hexes', desc: 'Strike 50 cursed spirits' },
  { stat: 10, threshold: 200, name: 'Iron Resolve', desc: 'Strike 200 cursed spirits' },
  { stat: 10, threshold: 600, name: 'Cursebreaker', desc: 'Strike 600 cursed spirits' },
  // 11: daily wins
  { stat: 11, threshold: 1, name: 'Morning Seance', desc: 'Win 1 Daily Seance' },
  { stat: 11, threshold: 5, name: 'Daily Habit', desc: 'Win 5 Daily Seances' },
  { stat: 11, threshold: 15, name: 'Familiar Spirits', desc: 'Win 15 Daily Seances' },
  { stat: 11, threshold: 40, name: 'Lifetime Subscriber', desc: 'Win 40 Daily Seances' },
  // 12: daily streak
  { stat: 12, threshold: 2, name: 'Two Nights Running', desc: 'Reach a 2-day streak' },
  { stat: 12, threshold: 5, name: 'Faithful Vigil', desc: 'Reach a 5-day streak' },
  { stat: 12, threshold: 10, name: 'Unbroken Week', desc: 'Reach a 10-day streak' },
  { stat: 12, threshold: 21, name: 'Candle Never Out', desc: 'Reach a 21-day streak' },
  // 13: daily best streak
  { stat: 13, threshold: 3, name: 'Three Dawns', desc: 'Best streak of 3 days' },
  { stat: 13, threshold: 7, name: 'Seven Mourning Days', desc: 'Best streak of 7 days' },
  { stat: 13, threshold: 14, name: 'Fortnight Vigil', desc: 'Best streak of 14 days' },
  { stat: 13, threshold: 30, name: 'Month of Whispers', desc: 'Best streak of 30 days' },
  // 14: daily best
  { stat: 14, threshold: 1500, name: 'Good Morning, Spirits', desc: 'Score 1500 in a Daily' },
  { stat: 14, threshold: 3000, name: 'Rising Tide', desc: 'Score 3000 in a Daily' },
  { stat: 14, threshold: 5000, name: 'Morning Star', desc: 'Score 5000 in a Daily' },
  { stat: 14, threshold: 7000, name: 'Dawn of the Medium', desc: 'Score 7000 in a Daily' },
  // 15: weekly wins
  { stat: 15, threshold: 1, name: 'First Haunt', desc: 'Win 1 Weekly Haunt' },
  { stat: 15, threshold: 4, name: 'Haunted Calendar', desc: 'Win 4 Weekly Haunts' },
  { stat: 15, threshold: 10, name: 'Season of Shadows', desc: 'Win 10 Weekly Haunts' },
  { stat: 15, threshold: 25, name: 'Perpetual Haunting', desc: 'Win 25 Weekly Haunts' },
  // 16: weekly best
  { stat: 16, threshold: 3000, name: 'Weekly Stirring', desc: 'Score 3000 in a Weekly' },
  { stat: 16, threshold: 6000, name: 'Haunt Master', desc: 'Score 6000 in a Weekly' },
  { stat: 16, threshold: 10_000, name: 'Grand Phantom', desc: 'Score 10000 in a Weekly' },
  { stat: 16, threshold: 15_000, name: 'Legend of the Veil', desc: 'Score 15000 in a Weekly' },
  // 17: endless best
  { stat: 17, threshold: 5000, name: 'First Loop', desc: 'Score 5000 in Midnight Loop' },
  { stat: 17, threshold: 15_000, name: 'Round and Round', desc: 'Score 15000 in Midnight Loop' },
  { stat: 17, threshold: 40_000, name: 'Clockwork Trance', desc: 'Score 40000 in Midnight Loop' },
  { stat: 17, threshold: 100_000, name: 'Beyond Midnight', desc: 'Score 100000 in Midnight Loop' },
  // 18: endless orbs
  {
    stat: 18,
    threshold: 25,
    name: 'Spinning Spool',
    desc: 'Absorb 25 orbs in one Midnight Loop run',
  },
  { stat: 18, threshold: 60, name: 'Deep Well', desc: 'Absorb 60 orbs in one Midnight Loop run' },
  {
    stat: 18,
    threshold: 120,
    name: 'Sleepless Tide',
    desc: 'Absorb 120 orbs in one Midnight Loop run',
  },
  {
    stat: 18,
    threshold: 200,
    name: 'Endless Appetite',
    desc: 'Absorb 200 orbs in one Midnight Loop run',
  },
  // 19: endless runs
  { stat: 19, threshold: 1, name: 'Night Owl', desc: 'Complete 1 Midnight Loop run' },
  { stat: 19, threshold: 5, name: 'Loop Devotee', desc: 'Complete 5 Midnight Loop runs' },
  { stat: 19, threshold: 15, name: 'Wearied Watchman', desc: 'Complete 15 Midnight Loop runs' },
  { stat: 19, threshold: 40, name: 'Eternal Return', desc: 'Complete 40 Midnight Loop runs' },
]

// ---- Helpers emitted in game/collection.as (also used as source snippets for validation)
const HELPERS_SOURCE = `export function photoUnlockedFor(chapStars: StaticArray<i32>, idx: i32): bool {
  if (idx < 0 || idx >= PHOTO_COUNT) { return false; }
  let c = idx / 5;
  let p = idx % 5;
  return chapStars[c] >= PHOTO_STAR_MIN[p];
}

export function centerpieceUnlockedFor(chapCleared: StaticArray<i32>, idx: i32): bool {
  if (idx < 0 || idx >= CENTERPIECE_COUNT) { return false; }
  return chapCleared[idx] >= 25;
}

export function curioUnlockedFor(stats: StaticArray<i32>, idx: i32): bool {
  if (idx < 0 || idx >= CURIO_COUNT) { return false; }
  return stats[CURIO_STAT[idx]] >= CURIO_THRESHOLD[idx];
}

export function curioProgressFor(stats: StaticArray<i32>, idx: i32): i32 {
  if (idx < 0 || idx >= CURIO_COUNT) { return 0; }
  let v = stats[CURIO_STAT[idx]];
  let t = CURIO_THRESHOLD[idx];
  if (v < 0) { v = 0; }
  if (v > t) { v = t; }
  return v;
}

export function achUnlockedFor(stats: StaticArray<i32>, idx: i32): bool {
  if (idx < 0 || idx >= ACH_COUNT) { return false; }
  return stats[ACH_STAT[idx]] >= ACH_THRESHOLD[idx];
}

export function achProgressFor(stats: StaticArray<i32>, idx: i32): i32 {
  if (idx < 0 || idx >= ACH_COUNT) { return 0; }
  let v = stats[ACH_STAT[idx]];
  let t = ACH_THRESHOLD[idx];
  if (v < 0) { v = 0; }
  if (v > t) { v = t; }
  return v;
}`

// ---- Flattened collections
const PHOTOS: readonly NamedFlavor[] = PHOTO_CHAPTERS.flat()

// ---- Validation
function isAsciiPrintable(s: string): boolean {
  if (s.length === 0) {
    return false
  }
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i)
    if (code < 32 || code > 126) {
      return false
    }
  }
  return true
}

function checkNamesAndFlavors(
  label: string,
  entries: readonly NamedFlavor[],
  errors: string[],
): void {
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]
    if (!isAsciiPrintable(e.name)) {
      errors.push(`${label}[${i}] name is empty or not printable ASCII: ${JSON.stringify(e.name)}`)
    }
    if (!isAsciiPrintable(e.flavor)) {
      errors.push(
        `${label}[${i}] flavor is empty or not printable ASCII: ${JSON.stringify(e.flavor)}`,
      )
    }
    if (e.name.length > MAX_NAME_LEN) {
      errors.push(`${label}[${i}] name exceeds ${MAX_NAME_LEN} chars (${e.name.length}): ${e.name}`)
    }
    if (e.flavor.length > MAX_FLAVOR_LEN) {
      errors.push(
        `${label}[${i}] flavor exceeds ${MAX_FLAVOR_LEN} chars (${e.flavor.length}): ${e.flavor}`,
      )
    }
    if (
      e.name.includes('"') ||
      e.name.includes('\\') ||
      e.flavor.includes('"') ||
      e.flavor.includes('\\')
    ) {
      errors.push(`${label}[${i}] contains quote or backslash (cannot emit safely): ${e.name}`)
    }
  }
}

function validateData(): string[] {
  const errors: string[] = []

  // Stat constants contract
  if (STAT_DEFS.length !== STAT_COUNT) {
    errors.push(`expected ${STAT_COUNT} stat definitions, got ${STAT_DEFS.length}`)
  }
  for (let i = 0; i < STAT_DEFS.length; i++) {
    if (STAT_DEFS[i].id !== i) {
      errors.push(`stat ${STAT_DEFS[i].name} has id ${STAT_DEFS[i].id}, expected ${i}`)
    }
  }
  if (CHAPTER_NAMES.length !== CENTERPIECE_COUNT) {
    errors.push(`expected ${CENTERPIECE_COUNT} chapter names, got ${CHAPTER_NAMES.length}`)
  }

  // Photographs
  if (PHOTO_CHAPTERS.length !== CENTERPIECE_COUNT) {
    errors.push(`expected ${CENTERPIECE_COUNT} photo chapters, got ${PHOTO_CHAPTERS.length}`)
  }
  for (let c = 0; c < PHOTO_CHAPTERS.length; c++) {
    if (PHOTO_CHAPTERS[c].length !== PHOTO_PER_CHAPTER) {
      errors.push(
        `photo chapter ${c} (${CHAPTER_NAMES[c]}) has ${PHOTO_CHAPTERS[c].length} photos, expected ${PHOTO_PER_CHAPTER}`,
      )
    }
  }
  if (PHOTOS.length !== PHOTO_COUNT) {
    errors.push(`expected ${PHOTO_COUNT} spirit photographs, got ${PHOTOS.length}`)
  }
  checkNamesAndFlavors('PHOTO', PHOTOS, errors)
  if (
    PHOTO_STAR_MIN.length !== PHOTO_PER_CHAPTER ||
    PHOTO_STAR_MIN[0] !== 3 ||
    PHOTO_STAR_MIN[1] !== 9 ||
    PHOTO_STAR_MIN[2] !== 18 ||
    PHOTO_STAR_MIN[3] !== 30 ||
    PHOTO_STAR_MIN[4] !== 45
  ) {
    errors.push(`PHOTO_STAR_MIN must be [3, 9, 18, 30, 45], got [${PHOTO_STAR_MIN.join(', ')}]`)
  }
  let prevMin = 0
  for (let i = 0; i < PHOTO_STAR_MIN.length; i++) {
    if (PHOTO_STAR_MIN[i] <= prevMin || PHOTO_STAR_MIN[i] > 75) {
      errors.push(
        `PHOTO_STAR_MIN[${i}]=${PHOTO_STAR_MIN[i]} must be strictly increasing and <= 75 (25 levels x 3 stars)`,
      )
    }
    prevMin = PHOTO_STAR_MIN[i]
  }

  // Centerpieces
  if (CENTERPIECES.length !== CENTERPIECE_COUNT) {
    errors.push(`expected ${CENTERPIECE_COUNT} centerpieces, got ${CENTERPIECES.length}`)
  }
  checkNamesAndFlavors('CENTERPIECE', CENTERPIECES, errors)
  for (let i = 0; i < CENTERPIECES.length && i < CHAPTER_KEYWORDS.length; i++) {
    if (!CENTERPIECES[i].name.includes(CHAPTER_KEYWORDS[i])) {
      errors.push(
        `CENTERPIECE[${i}] "${CENTERPIECES[i].name}" does not tie to chapter "${CHAPTER_NAMES[i]}" (missing "${CHAPTER_KEYWORDS[i]}")`,
      )
    }
  }

  // Curios
  if (CURIOS.length !== CURIO_COUNT) {
    errors.push(`expected ${CURIO_COUNT} curios, got ${CURIOS.length}`)
  }
  const curioPairs = new Set<string>()
  for (let i = 0; i < CURIOS.length; i++) {
    const c = CURIOS[i]
    if (!(isAsciiPrintable(c.name) && isAsciiPrintable(c.flavor))) {
      errors.push(`CURIO[${i}] name/flavor is empty or not printable ASCII`)
    }
    if (c.name.length > MAX_NAME_LEN) {
      errors.push(`CURIO[${i}] name exceeds ${MAX_NAME_LEN} chars (${c.name.length}): ${c.name}`)
    }
    if (c.flavor.length > MAX_FLAVOR_LEN) {
      errors.push(
        `CURIO[${i}] flavor exceeds ${MAX_FLAVOR_LEN} chars (${c.flavor.length}): ${c.flavor}`,
      )
    }
    if (
      c.name.includes('"') ||
      c.name.includes('\\') ||
      c.flavor.includes('"') ||
      c.flavor.includes('\\')
    ) {
      errors.push(`CURIO[${i}] contains quote or backslash (cannot emit safely): ${c.name}`)
    }
    if (!Number.isInteger(c.stat) || c.stat < 0 || c.stat >= STAT_COUNT) {
      errors.push(`CURIO[${i}] "${c.name}" has invalid stat id ${c.stat}`)
    } else {
      const cap = STAT_DEFS[c.stat].cap
      if (!Number.isFinite(cap) && c.threshold > 100_000) {
        errors.push(
          `CURIO[${i}] "${c.name}" threshold ${c.threshold} looks unreachable for ${STAT_DEFS[c.stat].name}`,
        )
      }
    }
    if (!Number.isInteger(c.threshold) || c.threshold < 1) {
      errors.push(`CURIO[${i}] "${c.name}" has invalid threshold ${c.threshold}`)
    }
    if (Number.isInteger(c.stat) && c.stat >= 0 && c.stat < STAT_COUNT) {
      const cap = STAT_DEFS[c.stat].cap
      if (Number.isFinite(cap) && c.threshold > cap) {
        errors.push(
          `CURIO[${i}] "${c.name}" threshold ${c.threshold} exceeds reachable cap ${cap} for ${STAT_DEFS[c.stat].name}`,
        )
      }
    }
    const pair = `${c.stat}:${c.threshold}`
    if (curioPairs.has(pair)) {
      errors.push(`duplicate curio (stat,threshold) pair ${pair} at CURIO[${i}]`)
    }
    curioPairs.add(pair)
  }

  // Achievements
  if (ACHIEVEMENTS.length !== ACH_COUNT) {
    errors.push(`expected ${ACH_COUNT} achievements, got ${ACHIEVEMENTS.length}`)
  }
  const achPairs = new Set<string>()
  const perStatCount = new Array<number>(STAT_COUNT).fill(0)
  const perStatLast = new Array<number>(STAT_COUNT).fill(0)
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    const a = ACHIEVEMENTS[i]
    if (!isAsciiPrintable(a.name)) {
      errors.push(`ACH[${i}] name is empty or not printable ASCII`)
    }
    if (!isAsciiPrintable(a.desc)) {
      errors.push(`ACH[${i}] desc is empty or not printable ASCII: ${JSON.stringify(a.desc)}`)
    }
    if (a.name.length > MAX_NAME_LEN) {
      errors.push(`ACH[${i}] name exceeds ${MAX_NAME_LEN} chars (${a.name.length}): ${a.name}`)
    }
    if (a.desc.length > MAX_DESC_LEN) {
      errors.push(`ACH[${i}] desc exceeds ${MAX_DESC_LEN} chars (${a.desc.length}): ${a.desc}`)
    }
    if (
      a.name.includes('"') ||
      a.name.includes('\\') ||
      a.desc.includes('"') ||
      a.desc.includes('\\')
    ) {
      errors.push(`ACH[${i}] contains quote or backslash (cannot emit safely): ${a.name}`)
    }
    if (!Number.isInteger(a.stat) || a.stat < 0 || a.stat >= STAT_COUNT) {
      errors.push(`ACH[${i}] "${a.name}" has invalid stat id ${a.stat}`)
      continue
    }
    if (!Number.isInteger(a.threshold) || a.threshold < 1) {
      errors.push(`ACH[${i}] "${a.name}" has invalid threshold ${a.threshold}`)
    }
    const cap = STAT_DEFS[a.stat].cap
    if (Number.isFinite(cap) && a.threshold > cap) {
      errors.push(
        `ACH[${i}] "${a.name}" threshold ${a.threshold} exceeds reachable cap ${cap} for ${STAT_DEFS[a.stat].name}`,
      )
    }
    if (!Number.isFinite(cap) && a.threshold > 100_000) {
      errors.push(
        `ACH[${i}] "${a.name}" threshold ${a.threshold} looks unreachable for ${STAT_DEFS[a.stat].name}`,
      )
    }
    const pair = `${a.stat}:${a.threshold}`
    if (achPairs.has(pair)) {
      errors.push(`duplicate achievement (stat,threshold) pair ${pair} at ACH[${i}]`)
    }
    achPairs.add(pair)
    if (curioPairs.has(pair)) {
      errors.push(`achievement (stat,threshold) pair ${pair} at ACH[${i}] collides with a curio`)
    }
    if (a.threshold <= perStatLast[a.stat]) {
      errors.push(
        `ACH[${i}] "${a.name}" threshold ${a.threshold} is not strictly increasing for ${STAT_DEFS[a.stat].name} (previous ${perStatLast[a.stat]})`,
      )
    }
    perStatLast[a.stat] = a.threshold
    perStatCount[a.stat] += 1
  }
  for (let s = 0; s < STAT_COUNT; s++) {
    if (perStatCount[s] !== ACH_PER_STAT) {
      errors.push(
        `${STAT_DEFS[s].name} has ${perStatCount[s]} achievements, expected ${ACH_PER_STAT}`,
      )
    }
  }
  // Keep achievements grouped by stat in ascending stat order for monotonic ordering.
  let lastStat = -1
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    if (ACHIEVEMENTS[i].stat < lastStat) {
      errors.push(
        `ACH[${i}] "${ACHIEVEMENTS[i].name}" is out of stat order (stat ${ACHIEVEMENTS[i].stat} after ${lastStat})`,
      )
    }
    lastStat = ACHIEVEMENTS[i].stat
  }

  // Global name uniqueness across photos, centerpieces, curios, achievements.
  const seenNames = new Map<string, string>()
  const checkName = (name: string, source: string) => {
    const prev = seenNames.get(name)
    if (prev === undefined) {
      seenNames.set(name, source)
    } else {
      errors.push(`duplicate name "${name}" in ${source} (already used by ${prev})`)
    }
  }
  for (let i = 0; i < PHOTOS.length; i++) {
    checkName(PHOTOS[i].name, `PHOTO[${i}]`)
  }
  for (let i = 0; i < CENTERPIECES.length; i++) {
    checkName(CENTERPIECES[i].name, `CENTERPIECE[${i}]`)
  }
  for (let i = 0; i < CURIOS.length; i++) {
    checkName(CURIOS[i].name, `CURIO[${i}]`)
  }
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    checkName(ACHIEVEMENTS[i].name, `ACH[${i}]`)
  }

  return errors
}

// ---- Emission
function quote(s: string): string {
  return `"${s}"`
}

function emitStringArray(constName: string, values: readonly string[]): string {
  const lines = values.map((v) => `  ${quote(v)}`)
  return `export const ${constName}: StaticArray<string> = [\n${lines.join(',\n')}\n];\n`
}

function emitIntArray(constName: string, values: readonly number[], inline = false): string {
  if (inline) {
    return `export const ${constName}: StaticArray<i32> = [${values.join(', ')}];\n`
  }
  const lines = values.map((v) => `  ${String(v)}`)
  return `export const ${constName}: StaticArray<i32> = [\n${lines.join(',\n')}\n];\n`
}

function emitCollectionAs(): string {
  const blocks: string[] = []
  blocks.push('// Generated by tools/gen-collection.ts - do not edit by hand.\n')
  blocks.push(`export const STAT_COUNT: i32 = ${STAT_DEFS.length};\n`)
  blocks.push(STAT_DEFS.map((s) => `export const ${s.name}: i32 = ${s.id};`).join('\n') + '\n')
  blocks.push(
    [
      `export const PHOTO_COUNT: i32 = ${PHOTO_COUNT};`,
      `export const CENTERPIECE_COUNT: i32 = ${CENTERPIECE_COUNT};`,
      `export const CURIO_COUNT: i32 = ${CURIO_COUNT};`,
      `export const ACH_COUNT: i32 = ${ACH_COUNT};`,
    ].join('\n') + '\n',
  )
  blocks.push(
    emitStringArray(
      'PHOTO_NAMES',
      PHOTOS.map((p) => p.name),
    ),
  )
  blocks.push(
    emitStringArray(
      'PHOTO_FLAVOR',
      PHOTOS.map((p) => p.flavor),
    ),
  )
  blocks.push(emitIntArray('PHOTO_STAR_MIN', PHOTO_STAR_MIN, true))
  blocks.push(
    emitStringArray(
      'CENTERPIECE_NAMES',
      CENTERPIECES.map((p) => p.name),
    ),
  )
  blocks.push(
    emitStringArray(
      'CENTERPIECE_FLAVOR',
      CENTERPIECES.map((p) => p.flavor),
    ),
  )
  blocks.push(
    emitStringArray(
      'CURIO_NAMES',
      CURIOS.map((c) => c.name),
    ),
  )
  blocks.push(
    emitStringArray(
      'CURIO_FLAVOR',
      CURIOS.map((c) => c.flavor),
    ),
  )
  blocks.push(
    emitIntArray(
      'CURIO_STAT',
      CURIOS.map((c) => c.stat),
    ),
  )
  blocks.push(
    emitIntArray(
      'CURIO_THRESHOLD',
      CURIOS.map((c) => c.threshold),
    ),
  )
  blocks.push(
    emitStringArray(
      'ACH_NAMES',
      ACHIEVEMENTS.map((a) => a.name),
    ),
  )
  blocks.push(
    emitStringArray(
      'ACH_DESC',
      ACHIEVEMENTS.map((a) => a.desc),
    ),
  )
  blocks.push(
    emitIntArray(
      'ACH_STAT',
      ACHIEVEMENTS.map((a) => a.stat),
    ),
  )
  blocks.push(
    emitIntArray(
      'ACH_THRESHOLD',
      ACHIEVEMENTS.map((a) => a.threshold),
    ),
  )
  blocks.push(HELPERS_SOURCE)
  return blocks.join('\n') + '\n'
}

function validateEmittedSource(source: string): string[] {
  const errors: string[] = []
  if (!source.startsWith('// Generated by tools/gen-collection.ts - do not edit by hand.')) {
    errors.push('emitted source is missing generated header')
  }
  if (source.includes('\r')) {
    errors.push('emitted source contains CR characters')
  }
  // No trailing commas in array literals.
  if (/,\s*\]/u.test(source)) {
    errors.push('emitted source contains a trailing comma before ]')
  }
  // ASCII-only output.
  if (!isAsciiPrintable(source.replaceAll('\n', ''))) {
    errors.push('emitted source contains non-printable or non-ASCII characters')
  }

  const expectedConsts = [
    'STAT_COUNT',
    ...STAT_DEFS.map((s) => s.name),
    'PHOTO_COUNT',
    'CENTERPIECE_COUNT',
    'CURIO_COUNT',
    'ACH_COUNT',
    'PHOTO_NAMES',
    'PHOTO_FLAVOR',
    'PHOTO_STAR_MIN',
    'CENTERPIECE_NAMES',
    'CENTERPIECE_FLAVOR',
    'CURIO_NAMES',
    'CURIO_FLAVOR',
    'CURIO_STAT',
    'CURIO_THRESHOLD',
    'ACH_NAMES',
    'ACH_DESC',
    'ACH_STAT',
    'ACH_THRESHOLD',
  ]
  const actualConsts = [...source.matchAll(/^export const ([A-Z0-9_]+):/gmu)].map((m) => m[1])
  if (actualConsts.length !== expectedConsts.length) {
    errors.push(`emitted ${actualConsts.length} const exports, expected ${expectedConsts.length}`)
  }
  for (let i = 0; i < expectedConsts.length; i++) {
    if (actualConsts[i] !== expectedConsts[i]) {
      errors.push(
        `const export ${i} is ${actualConsts[i] ?? '<missing>'}, expected ${expectedConsts[i]}`,
      )
    }
  }

  const expectedFuncs = [
    'photoUnlockedFor',
    'centerpieceUnlockedFor',
    'curioUnlockedFor',
    'curioProgressFor',
    'achUnlockedFor',
    'achProgressFor',
  ]
  const actualFuncs = [...source.matchAll(/^export function ([A-Za-z0-9_]+)\(/gmu)].map((m) => m[1])
  if (actualFuncs.join(',') !== expectedFuncs.join(',')) {
    errors.push(
      `emitted helper functions [${actualFuncs.join(', ')}] do not match [${expectedFuncs.join(', ')}]`,
    )
  }

  // Helper guard + clamp checks (explicit contract).
  if (!source.includes('if (idx < 0 || idx >= PHOTO_COUNT) { return false; }')) {
    errors.push('photoUnlockedFor is missing idx bounds guard')
  }
  if (!source.includes('if (idx < 0 || idx >= CENTERPIECE_COUNT) { return false; }')) {
    errors.push('centerpieceUnlockedFor is missing idx bounds guard')
  }
  if (!source.includes('if (idx < 0 || idx >= CURIO_COUNT) { return false; }')) {
    errors.push('curioUnlockedFor is missing idx bounds guard')
  }
  if (!source.includes('if (idx < 0 || idx >= ACH_COUNT) { return false; }')) {
    errors.push('achUnlockedFor is missing idx bounds guard')
  }
  if (!source.includes('return chapStars[c] >= PHOTO_STAR_MIN[p];')) {
    errors.push('photoUnlockedFor is missing chapter/slot threshold comparison')
  }
  if (!source.includes('return chapCleared[idx] >= 25;')) {
    errors.push('centerpieceUnlockedFor is missing 25-cleared check')
  }
  for (const fn of ['curioProgressFor', 'achProgressFor']) {
    const re = new RegExp(
      `export function ${fn}\\(stats: StaticArray<i32>, idx: i32\\): i32 \\{\\n  if \\(idx < 0 \\|\\| idx >= (?:CURIO_COUNT|ACH_COUNT)\\) \\{ return 0; \\}\\n  let v = stats\\[(?:CURIO_STAT|ACH_STAT)\\[idx\\]\\];\\n  let t = (?:CURIO_THRESHOLD|ACH_THRESHOLD)\\[idx\\];\\n  if \\(v < 0\\) \\{ v = 0; \\}\\n  if \\(v > t\\) \\{ v = t; \\}\\n  return v;\\n\\}`,
    )
    if (!re.test(source)) {
      errors.push(`${fn} does not match guarded/clamped contract`)
    }
  }
  // Curio and achievement arrays must be aligned in length.
  if (CURIOS.length !== CURIO_COUNT || ACHIEVEMENTS.length !== ACH_COUNT) {
    errors.push('internal length mismatch before emission')
  }
  if (!source.includes('export const PHOTO_STAR_MIN: StaticArray<i32> = [3, 9, 18, 30, 45];')) {
    errors.push('PHOTO_STAR_MIN line is not exact')
  }
  return errors
}

// ---- Main
const dataErrors = validateData()
const source = emitCollectionAs()
const sourceErrors = validateEmittedSource(source)
const errors = [...dataErrors, ...sourceErrors]

if (errors.length > 0) {
  console.error('FAIL — collection validation failed:')
  for (const e of errors) {
    console.error(`  - ${e}`)
  }
  process.exit(1)
}

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, '..', 'game')
const outFile = join(outDir, 'collection.as')
mkdirSync(outDir, { recursive: true })
writeFileSync(outFile, source)

// ---- Summary (deterministic)
console.log('Spectral Sort v3 collection')
console.log(
  `photos=${PHOTOS.length} (${PHOTO_PER_CHAPTER}/chapter x ${CHAPTER_NAMES.length} chapters) centerpieces=${CENTERPIECES.length} curios=${CURIOS.length} achievements=${ACHIEVEMENTS.length} stats=${STAT_DEFS.length}`,
)
console.log(
  `photoStarMin=[${PHOTO_STAR_MIN.join(', ')}] nameMax<=${MAX_NAME_LEN} flavorMax<=${MAX_FLAVOR_LEN} descMax<=${MAX_DESC_LEN}`,
)
console.log('chapters:')
for (let c = 0; c < CHAPTER_NAMES.length; c++) {
  console.log(
    `  ${String(c + 1).padStart(2)}. ${CHAPTER_NAMES[c].padEnd(16)} photos=${PHOTO_CHAPTERS[c].length} centerpiece="${CENTERPIECES[c].name}"`,
  )
}
console.log('achievement thresholds per stat:')
for (let s = 0; s < STAT_DEFS.length; s++) {
  const stat = STAT_DEFS[s]
  const thresholds = ACHIEVEMENTS.filter((a) => a.stat === s).map((a) => a.threshold)
  const curioCount = CURIOS.filter((c) => c.stat === s).length
  console.log(
    `  ${String(s).padStart(2)} ${stat.name.padEnd(24)} [${thresholds.join(', ')}] curios=${curioCount}`,
  )
}
console.log(`UTF-8 ASCII check passed; output bytes=${Buffer.byteLength(source, 'utf8')}`)
console.log(`\nPASS — wrote ${outFile}`)
