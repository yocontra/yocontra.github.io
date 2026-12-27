// The look of the twelve rooms.
import type { ModelName } from './models.ts'

export const ROOMS: number = 12

/** The bays of the walls: seven on the long side and five on the short side, from left to right. */
export interface Walls {
  readonly long: readonly ModelName[]
  readonly short: readonly ModelName[]
  readonly corner: ModelName | null
}
const bays = (names: string) => names.split(' ').map((n) => `wall_${n}` as ModelName)
const walls = (long: string, short: string, corner: ModelName): Walls => ({
  long: bays(long),
  short: bays(short),
  corner,
})
const DEFAULT_WALLS: Walls = { long: [], short: [], corner: null }
/** Color of the wallpaper, then the bays. The graveyard has no walls. */
const PLACES: readonly (readonly [readonly number[], Walls])[] = [
  [
    [0.018, 0.075, 0.07],
    walls(
      'panel window portraits fire portraits window panel',
      'panel window fire window panel',
      'corner',
    ),
  ],
  [
    [0.05, 0.035, 0.02],
    walls('books window books fire books window books', 'books window fire window books', 'corner'),
  ],
  [
    [0.075, 0.014, 0.04],
    walls(
      'panel portrait window fire window portrait panel',
      'portrait window fire window portrait',
      'corner',
    ),
  ],
  [
    [0.34, 0.42, 0.4],
    walls('tiles range tiles tiles tiles range tiles', 'tiles tiles range tiles tiles', 'corner'),
  ],
  [
    [0.05, 0.1, 0.08],
    walls('glass glass glass glass glass glass glass', 'glass glass glass glass glass', 'corner'),
  ],
  [
    [0.035, 0.024, 0.115],
    walls(
      'panel window portrait mirror portrait window panel',
      'panel window mirror window panel',
      'corner',
    ),
  ],
  [
    [0.05, 0.04, 0.03],
    walls(
      'planks round planks planks planks round planks',
      'planks planks round planks planks',
      'corner',
    ),
  ],
  [
    [0.05, 0.05, 0.05],
    walls('stone arch stone arch stone arch stone', 'stone arch stone arch stone', 'corner_stone'),
  ],
  [
    [0.05, 0.05, 0.05],
    walls(
      'stained stone stained stained stained stone stained',
      'stone stained stained stained stone',
      'corner_stone',
    ),
  ],
  [[0.05, 0.05, 0.05], DEFAULT_WALLS],
  [
    [0.05, 0.05, 0.05],
    walls('gears dial gears dial gears dial gears', 'gears gears dial gears gears', 'corner_stone'),
  ],
  [
    [0.16, 0.055, 0.085],
    walls(
      'mirror window mirror fire mirror window mirror',
      'mirror window fire window mirror',
      'corner',
    ),
  ],
]

export class Room {
  name: string
  floor: string
  scale: number // texture repeats for each unit
  tint: readonly number[]
  key: readonly number[] // main light
  sky: readonly number[] // light from above and from below
  ground: readonly number[]
  runner: readonly number[]
  trim: readonly number[]
  dust: readonly number[]
  wall: readonly number[] = [0.03, 0.03, 0.03] // wallpaper or tiles
  walls: Walls = DEFAULT_WALLS
  stone: readonly number[] = [0.4, 0.42, 0.52] // color of the crypts where the ghosts come in
  calm = 0.8 // how much of the floor pattern shows
  polish = 1 // how well the floor mirrors a flame
  props: readonly ModelName[] // furniture around the board, clockwise from the far left corner

  constructor(
    name: string,
    floor: string,
    scale: number,
    tint: readonly number[],
    key: readonly number[],
    sky: readonly number[],
    ground: readonly number[],
    runner: readonly number[],
    trim: readonly number[],
    dust: readonly number[],
    props: readonly ModelName[],
  ) {
    this.name = name
    this.floor = floor
    this.scale = scale
    this.tint = tint
    this.key = key
    this.sky = sky
    this.ground = ground
    this.runner = runner
    this.trim = trim
    this.dust = dust
    this.props = props
  }
}

const GOLD: readonly number[] = [0.95, 0.58, 0.18]
const SILVER: readonly number[] = [0.7, 0.76, 0.86]
const WARM: readonly number[] = [2.7, 1.75, 1.0]
const MOON: readonly number[] = [1.25, 1.65, 2.6]

// Dark wood in the house, brick in the kitchen, moss in the glass house, stone below, iron in the tower.
const STONES: readonly (readonly number[])[] = [
  [0.4, 0.19, 0.1],
  [0.34, 0.19, 0.1],
  [0.42, 0.13, 0.1],
  [0.52, 0.2, 0.13],
  [0.2, 0.32, 0.16],
  [0.2, 0.19, 0.34],
  [0.4, 0.24, 0.13],
  [0.36, 0.4, 0.46],
  [0.38, 0.37, 0.46],
  [0.3, 0.38, 0.38],
  [0.32, 0.27, 0.23],
  [0.36, 0.12, 0.17],
]
const CALM: readonly number[] = [0.6, 0.8, 0.8, 0.5, 0.45, 0.7, 0.85, 0.6, 0.7, 0.8, 0.85, 0.7]

// Waxed wood and marble mirror a flame. Rough stone and dry boards do not.
const POLISH: readonly number[] = [0.7, 0.6, 0.6, 0.5, 0.35, 0.7, 0.2, 0, 0.12, 0, 0.12, 0.7]

export function makeRoom(i: number): Room {
  const room = furnished(i)
  const place = PLACES[i]
  if (place) {
    ;[room.wall, room.walls] = place
  }
  room.stone = STONES[i] ?? room.stone
  room.calm = CALM[i] ?? room.calm
  room.polish = POLISH[i] ?? room.polish
  return room
}

function furnished(i: number): Room {
  switch (i) {
    case 0:
      return new Room(
        'The Drawing Room',
        'parquet',
        0.17,
        [0.95, 0.62, 0.45],
        WARM,
        [0.17, 0.2, 0.42],
        [0.1, 0.06, 0.07],
        [0.2, 0.012, 0.03],
        GOLD,
        [1.0, 0.6, 0.3],
        [
          'clock',
          'candles',
          'chair',
          'candelabra',
          'globe',
          'books',
          'chair',
          'candelabra',
          'urn',
          'books',
        ],
      )
    case 1:
      return new Room(
        'The Library',
        'diagonal',
        0.17,
        [0.7, 0.42, 0.28],
        [2.5, 1.8, 0.95],
        [0.12, 0.24, 0.28],
        [0.08, 0.06, 0.05],
        [0.012, 0.085, 0.06],
        GOLD,
        [0.9, 0.8, 0.4],
        [
          'books',
          'candelabra',
          'globe',
          'books',
          'clock',
          'books',
          'chair',
          'candles',
          'books',
          'chest',
        ],
      )
    case 2:
      return new Room(
        'The Dining Hall',
        'marble',
        0.2,
        [0.42, 0.34, 0.36],
        [2.8, 1.6, 0.85],
        [0.24, 0.14, 0.34],
        [0.1, 0.05, 0.06],
        [0.07, 0.01, 0.06],
        GOLD,
        [1.0, 0.5, 0.3],
        [
          'chair',
          'candelabra',
          'urn',
          'candelabra',
          'chair',
          'chair',
          'candelabra',
          'barrel',
          'candelabra',
          'chair',
        ],
      )
    case 3:
      return new Room(
        'The Kitchen',
        'tiles',
        0.22,
        [0.55, 0.62, 0.6],
        [2.6, 1.8, 1.15],
        [0.16, 0.26, 0.3],
        [0.08, 0.07, 0.06],
        [0.25, 0.07, 0.012],
        SILVER,
        [1.0, 0.7, 0.4],
        [
          'barrel',
          'crate',
          'pumpkin',
          'barrel',
          'candles',
          'crate',
          'pumpkin',
          'barrel',
          'candles',
          'crate',
        ],
      )
    case 4:
      return new Room(
        'The Conservatory',
        'cobble',
        0.16,
        [0.48, 0.6, 0.46],
        [1.6, 2.1, 1.7],
        [0.14, 0.32, 0.3],
        [0.05, 0.1, 0.06],
        [0.13, 0.014, 0.055],
        GOLD,
        [0.5, 1.0, 0.5],
        [
          'topiary',
          'urn',
          'topiary',
          'candles',
          'topiary',
          'urn',
          'pumpkin',
          'topiary',
          'candles',
          'urn',
        ],
      )
    case 5:
      return new Room(
        'The Music Room',
        'diagonal',
        0.15,
        [0.85, 0.5, 0.5],
        [2.4, 1.6, 1.5],
        [0.26, 0.16, 0.42],
        [0.09, 0.05, 0.08],
        [0.022, 0.014, 0.085],
        GOLD,
        [0.9, 0.5, 1.0],
        [
          'urn',
          'candelabra',
          'organ',
          'candelabra',
          'chair',
          'chair',
          'books',
          'candelabra',
          'globe',
          'chair',
        ],
      )
    case 6:
      return new Room(
        'The Attic',
        'boards',
        0.16,
        [0.6, 0.5, 0.44],
        [1.7, 1.75, 2.0],
        [0.16, 0.2, 0.36],
        [0.07, 0.06, 0.06],
        [0.012, 0.1, 0.12],
        SILVER,
        [0.8, 0.8, 0.9],
        [
          'chest',
          'crate',
          'clock',
          'books',
          'crate',
          'globe',
          'chest',
          'candles',
          'chair',
          'crate',
        ],
      )
    case 7:
      return new Room(
        'The Cellar',
        'stone',
        0.17,
        [0.46, 0.44, 0.46],
        [2.5, 1.35, 0.6],
        [0.1, 0.14, 0.28],
        [0.08, 0.045, 0.03],
        [0.12, 0.01, 0.014],
        SILVER,
        [1.0, 0.5, 0.2],
        [
          'barrel',
          'barrel',
          'candles',
          'crate',
          'barrel',
          'pillar',
          'barrel',
          'candles',
          'chest',
          'pillar',
        ],
      )
    case 8:
      return new Room(
        'The Chapel',
        'stone',
        0.15,
        [0.58, 0.6, 0.72],
        MOON,
        [0.18, 0.24, 0.52],
        [0.06, 0.05, 0.1],
        [0.012, 0.02, 0.085],
        GOLD,
        [0.6, 0.8, 1.0],
        [
          'pillar',
          'candelabra',
          'organ',
          'candelabra',
          'pillar',
          'pillar',
          'candles',
          'urn',
          'candles',
          'pillar',
        ],
      )
    case 9:
      return new Room(
        'The Graveyard',
        'earth',
        0.15,
        [0.42, 0.46, 0.5],
        MOON,
        [0.12, 0.24, 0.42],
        [0.04, 0.07, 0.07],
        [0.06, 0.035, 0.1],
        SILVER,
        [0.4, 1.0, 0.9],
        [
          'tree',
          'grave',
          'grave',
          'fence',
          'tree',
          'grave',
          'pumpkin',
          'grave',
          'candles',
          'grave',
        ],
      )
    case 10:
      return new Room(
        'The Clock Tower',
        'boards',
        0.19,
        [0.72, 0.56, 0.36],
        [2.7, 2.0, 0.95],
        [0.2, 0.2, 0.36],
        [0.09, 0.07, 0.04],
        [0.17, 0.022, 0.02],
        GOLD,
        [1.0, 0.8, 0.4],
        [
          'clock',
          'candles',
          'clock',
          'crate',
          'clock',
          'clock',
          'chest',
          'candelabra',
          'crate',
          'clock',
        ],
      )
    default:
      return new Room(
        'The Ballroom',
        'marble',
        0.17,
        [0.8, 0.72, 0.78],
        [2.7, 2.0, 1.75],
        [0.3, 0.22, 0.52],
        [0.12, 0.07, 0.1],
        [0.13, 0.008, 0.05],
        GOLD,
        [1.0, 0.7, 0.9],
        [
          'pillar',
          'candelabra',
          'urn',
          'candelabra',
          'pillar',
          'pillar',
          'candelabra',
          'urn',
          'candelabra',
          'pillar',
        ],
      )
  }
}
