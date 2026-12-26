// The sixty levels of the campaign, five for each room, and the seeded runs.
import { Rng } from '../simulation/rng.ts'
import { Level } from '../simulation/sim.ts'
import { ROOMS } from './rooms.ts'
import { PAIRS, type Shape, shapes } from './shapes.ts'

export const LEVELS: number = 60
export const PER_ROOM: number = 5
const COLS: number = 10

// shape, mirror (1 left-right, 2 far-near, 3 both), colors, ghosts in each line, speed x100, veiled %, chained %, wild %, powers %, repeat %
const TABLE: readonly number[] = [
  0, 0, 3, 42, 94, 0, 0, 0, 0, 46, 14, 0, 3, 50, 106, 0, 0, 0, 0, 40, 1, 0, 3, 59, 92, 0, 0, 0, 6,
  50, 9, 0, 3, 64, 96, 0, 0, 2, 6, 48, 2, 0, 3, 78, 103, 0, 0, 3, 7, 46, 11, 0, 3, 64, 138, 0, 0, 3,
  6, 45, 0, 2, 4, 64, 129, 0, 0, 3, 7, 50, 6, 0, 4, 70, 93, 0, 0, 3, 7, 48, 3, 0, 4, 70, 69, 0, 0,
  3, 7, 48, 17, 0, 3, 38, 33, 0, 0, 3, 8, 50, 1, 1, 4, 73, 107, 7, 0, 3, 7, 47, 13, 0, 4, 78, 122,
  7, 0, 3, 7, 46, 8, 0, 4, 78, 72, 7, 0, 3, 7, 46, 14, 3, 4, 70, 129, 9, 0, 3, 8, 46, 5, 0, 4, 92,
  137, 8, 0, 3, 8, 45, 9, 1, 4, 78, 104, 9, 0, 3, 7, 45, 2, 1, 4, 90, 164, 8, 0, 3, 7, 44, 16, 0, 4,
  84, 70, 9, 0, 3, 7, 44, 12, 0, 4, 90, 126, 9, 0, 3, 8, 44, 18, 0, 4, 38, 29, 6, 0, 4, 10, 50, 10,
  0, 4, 90, 150, 6, 6, 3, 8, 45, 6, 1, 4, 81, 80, 6, 7, 3, 8, 45, 11, 1, 4, 84, 117, 7, 7, 3, 8, 44,
  7, 0, 4, 95, 137, 7, 7, 3, 8, 44, 4, 0, 4, 92, 127, 8, 8, 4, 9, 44, 3, 1, 5, 76, 74, 0, 5, 4, 9,
  52, 13, 1, 5, 84, 129, 5, 5, 4, 9, 50, 8, 1, 5, 81, 73, 5, 6, 4, 9, 50, 12, 2, 5, 92, 119, 6, 6,
  4, 9, 49, 19, 0, 4, 47, 33, 6, 6, 4, 10, 50, 1, 2, 5, 84, 105, 6, 6, 4, 9, 49, 5, 1, 5, 98, 146,
  6, 7, 4, 9, 48, 16, 1, 5, 92, 58, 7, 7, 4, 9, 48, 10, 2, 5, 98, 142, 7, 7, 4, 9, 48, 2, 2, 5, 106,
  136, 7, 7, 4, 9, 47, 14, 1, 5, 81, 122, 8, 6, 4, 10, 48, 9, 2, 5, 90, 119, 8, 7, 4, 10, 48, 7, 1,
  5, 104, 147, 8, 7, 4, 9, 47, 4, 1, 5, 101, 136, 8, 8, 4, 9, 47, 17, 2, 4, 50, 28, 6, 6, 4, 11, 49,
  12, 1, 5, 104, 126, 8, 8, 4, 9, 47, 11, 2, 5, 95, 131, 8, 8, 4, 10, 47, 6, 2, 5, 95, 80, 9, 8, 4,
  10, 47, 13, 2, 5, 104, 116, 9, 8, 4, 10, 46, 15, 0, 5, 134, 159, 8, 8, 4, 9, 46, 8, 2, 5, 101, 82,
  9, 9, 4, 10, 46, 3, 2, 5, 95, 70, 9, 9, 4, 10, 46, 16, 2, 5, 89, 66, 9, 9, 4, 10, 46, 5, 2, 5,
  115, 133, 10, 9, 4, 10, 45, 18, 1, 5, 45, 33, 5, 5, 5, 12, 52, 10, 1, 5, 112, 146, 10, 9, 4, 10,
  45, 7, 2, 5, 118, 144, 10, 10, 4, 10, 45, 2, 3, 5, 120, 142, 10, 10, 4, 10, 45, 4, 2, 5, 115, 153,
  10, 10, 4, 10, 45, 19, 1, 5, 56, 38, 7, 7, 5, 12, 50, 1, 3, 5, 106, 106, 11, 10, 4, 10, 44, 12, 3,
  5, 120, 125, 11, 10, 4, 10, 44, 13, 3, 5, 118, 127, 11, 11, 4, 10, 44, 20, 0, 5, 42, 20, 5, 5, 6,
  13, 54, 15, 1, 5, 168, 165, 10, 10, 4, 10, 44,
]

const NAMES: readonly string[] = [
  'First Light',
  'The Quiet Hall',
  'Slow Steps',
  'A Second Guest',
  'The Long Carpet',
  'Whispered Pages',
  'Four Candles',
  'Top Shelf',
  'The Restless Reader',
  'Two Stories',
  'Covered Plates',
  'The Seating Plan',
  'Under the Table',
  'Late Arrivals',
  'The Full Course',
  'Cold Stove',
  'Bubbling Over',
  'The Pantry',
  'Loose Spoons',
  'Two Cooks',
  'Bound Roots',
  'Glass and Ivy',
  'Heart of Thorns',
  'The Turning Vine',
  'Over the Pond',
  'Warm Strings',
  'Bow and Bridge',
  'The Low Notes',
  'A Longer Bar',
  'Duet',
  'Dust Sheets',
  'Old Trunks',
  'The Two Rooms',
  'Loose Boards',
  'Moth Season',
  'Down the Steps',
  'The Iron Hook',
  'Barrel Roll',
  'Deep Vaults',
  'Twin Tunnels',
  'Morning Bell',
  'The Blue Window',
  'Three Aisles',
  'The Choir',
  'All Souls',
  'The Gate',
  'Crooked Stones',
  'Two Plots',
  'The Far Fence',
  'Midnight Pair',
  'First Gear',
  'The Mainspring',
  'Counterweight',
  'The Escapement',
  'Two Hands',
  'The Invitation',
  'The Grand Stair',
  'The Mirror Walk',
  'The Last Waltz',
  'The Procession',
]

export function levelName(i: number): string {
  return NAMES[i]
}

/** The moment when a hint has something to point at. */
export type Moment = 'start' | 'match' | 'power' | 'wild' | 'veiled' | 'chained'

/** When the hint of a level shows. */
export function lessonMoment(i: number): Moment {
  const late: Readonly<Record<number, Moment>> = {
    2: 'power',
    3: 'wild',
    10: 'veiled',
    20: 'chained',
  }
  return late[i] ?? 'start'
}

/** What a level shows for the first time. The game explains it once. */
export function lesson(i: number): string {
  switch (i) {
    case 0:
      return 'Shoot a ghost beside two of its kind. Three walk free.'
    case 1:
      return 'Tap the lantern to swap the ghost you hold.'
    case 2:
      return 'This ghost carries a power. Free it to use the power.'
    case 3:
      return 'A rainbow ghost joins every color.'
    case 4:
      return 'The Host leads this line. Free ghosts next to the Host to hurt the Host.'
    case 9:
      return 'Two lines walk at once. Watch both doors.'
    case 10:
      return 'Veiled ghosts hide their color. Free a neighbor to lift the veil.'
    case 12:
      return 'You cannot hit a ghost inside a tunnel.'
    case 20:
      return 'Chained ghosts need two matches.'
    default:
      return ''
  }
}

/** Speed for each difficulty: calm, normal, fierce. */
const PACE: readonly number[] = [0.78, 1.0, 1.2]
/** All ghosts walk this much faster than in the first version, which was too easy. */
const HARDER = 1.2

function place(lv: Level, all: Shape[], shape: number, mirror: number): void {
  const s = all[shape]
  const sx: number = (mirror & 1) === 0 ? 1 : -1
  const sz: number = (mirror & 2) === 0 ? 1 : -1
  lv.tracks = s.tracks(sx, sz)
  lv.lanternX = s.lanternX * sx
  lv.lanternZ = s.lanternZ * sz
}

export function campaign(i: number, difficulty: number): Level {
  const lv = new Level()
  const o = i * COLS
  const t = TABLE
  place(lv, shapes(), t[o], t[o + 1])
  lv.colors = t[o + 2]
  lv.total = t[o + 3]
  lv.speed = (t[o + 4] / 100) * PACE[difficulty] * HARDER
  lv.veiled = t[o + 5]
  lv.chained = t[o + 6]
  lv.wild = t[o + 7]
  lv.power = t[o + 8]
  lv.run = t[o + 9]
  lv.rush = lv.tracks[0].length < 30 ? 0.3 : 0.36
  // The last level of every room has a leader.
  if (i % PER_ROOM === PER_ROOM - 1) {
    lv.boss = 3 + Math.floor(i / 20)
  }
  // In the first rooms everyone gets to ring the bell.
  lv.chime = i < PER_ROOM ? 1.5 : 1.15
  lv.seed = 7919 * (i + 1)
  return lv
}

export const DAILY: number = 1
export const WEEKLY: number = 2
export const ENDLESS: number = 3
export const TWISTS: readonly string[] = [
  'Swift feet',
  'Heavy veils',
  'Rainbow crowd',
  'Iron chains',
]

/** A run that is the same for everyone with the same seed. */
export function seeded(mode: number, seed: number, difficulty: number): Level {
  const r = new Rng(seed * 4 + mode)
  const lv = new Level()
  const all = shapes()
  let shape = r.int(PAIRS)
  while (mode === ENDLESS && all[shape].lines[0].length < 40) {
    shape = r.int(PAIRS)
  }
  place(lv, all, shape, r.int(4))
  lv.seed = seed * 31 + mode
  lv.speed = 0.6 * PACE[difficulty] * HARDER
  lv.colors = 4
  lv.total = 70
  lv.veiled = 6
  lv.chained = 5
  lv.wild = 4
  lv.power = 10
  lv.run = 46
  if (mode === WEEKLY) {
    lv.colors = 5
    lv.total = 100
    lv.run = 48
    switch (seed % 4) {
      case 0:
        lv.speed *= 1.25
        break
      case 1:
        lv.veiled = 22
        break
      case 2:
        lv.wild = 14
        lv.speed *= 1.12
        break
      default:
        lv.chained = 20
        break
    }
  } else if (mode === ENDLESS) {
    lv.endless = true
    lv.colors = 3
    lv.veiled = 4
    lv.chained = 4
    lv.speed *= 0.92
  }
  return lv
}

export function seededRoom(mode: number, seed: number): number {
  return (seed * 7 + mode * 5) % ROOMS
}
