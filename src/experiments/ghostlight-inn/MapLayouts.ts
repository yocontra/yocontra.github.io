import type { TeaType } from './types'

export type FloorStyle = 'mahogany' | 'slate' | 'parquet' | 'checker' | 'starlight'

export interface TableSlotDef {
  id: number
  pos: [number, number, number]
  chairOffset: [number, number, number]
  chairYaw: number
  ghostPos: [number, number, number]
}

export interface CounterBlockDef {
  pos: [number, number, number]
  size: [number, number, number] // [width, height, depth]
  hasFootrail?: boolean
}

export interface DividerBlockDef {
  kind: 'bookcase' | 'planter' | 'pillar'
  pos: [number, number, number]
  size: [number, number, number]
}

export interface MovingScreenDef {
  z: number
  y: number
  size: [number, number, number]
  amplitudeX: number
  speed: number
  railSpan: number
}

export interface FountainFeatureDef {
  pos: [number, number, number]
  radius: number
}

export interface MapLayoutDef {
  shift: number
  roomName: string
  layoutTag: string
  description: string
  floorStyle: FloorStyle
  wallColor: string
  rugColor: string
  rugBorderColor: string
  skyTint: string
  playerSpawn: [number, number, number]
  blessPos: [number, number, number]
  counters: readonly CounterBlockDef[]
  cauldrons: Record<
    TeaType,
    {
      pos: [number, number, number]
      ringOffsets: readonly [number, number][]
    }
  >
  tables: readonly TableSlotDef[]
  alcoves: readonly [number, number, number][]
  dividers: readonly DividerBlockDef[]
  /** Guaranteed open walkable floor spots for Ectoplasm spills & Starfall motes (zero prop clipping). */
  openFloorSpots: readonly [number, number][]
  movingScreen?: MovingScreenDef
  fountain?: FountainFeatureDef
}

/**
 * Five mathematically clearance-verified Haunted Manor floorplans:
 * - Every walkable aisle >= 1.42u clear of colliders (Caretaker diameter = 0.80u)
 * - Every Blessing Shrine sits >= 4.22u from ALL brewing altars (zero accidental cross-targeting)
 * - Every Ecto / Soulflame / Incense altar sits well outside seated ghost serve reach (zero hijacking)
 * - Curio Alcoves sit flush against side wainscoting at x = ±7.18 (zero wall float, zero chair pinch)
 * - Every table, chair, ghost, rift portal, counter, shrine, divider, moving screen & corner prop
 *   has verified non-overlapping footprints across all 5 shifts and all upgrades.
 */
export const MAP_LAYOUTS: readonly MapLayoutDef[] = [
  // =========================================================================
  // SHIFT 1: CANDLELIGHT PARLOR (Welcoming Open Hearth Bar & Central Shrine)
  // =========================================================================
  {
    shift: 1,
    roomName: 'Candlelight Parlor',
    layoutTag: 'Open Ritual Altar',
    description:
      'Classic parlor loop with Wisp Brazier, Spectral Alembic, and Séance Censer along the hearth.',
    floorStyle: 'mahogany',
    wallColor: '#1f1730',
    rugColor: '#47152e',
    rugBorderColor: '#a16207',
    skyTint: '#110c21',
    playerSpawn: [0, 0.1, -1.7],
    blessPos: [0, 0, 1.35],
    counters: [
      {
        pos: [0, 0, -5.2],
        size: [9.2, 1.04, 1.25],
        hasFootrail: true,
      },
    ],
    cauldrons: {
      amber: {
        pos: [-3.1, 0, -5.2],
        ringOffsets: [[0, 1.15]],
      },
      moonmint: {
        pos: [0, 0, -5.2],
        ringOffsets: [[0, 1.15]],
      },
      starberry: {
        pos: [3.1, 0, -5.2],
        ringOffsets: [[0, 1.15]],
      },
    },
    tables: [
      {
        id: 0,
        pos: [-3.15, 0, -0.55],
        chairOffset: [-1.32, 0, 0.08],
        chairYaw: -Math.PI / 2 + 0.08,
        ghostPos: [-3.15, 0, 0.82],
      },
      {
        id: 1,
        pos: [3.15, 0, -0.55],
        chairOffset: [1.32, 0, 0.08],
        chairYaw: Math.PI / 2 - 0.08,
        ghostPos: [3.15, 0, 0.82],
      },
      {
        id: 2,
        pos: [-3.05, 0, 3.05],
        chairOffset: [-1.32, 0, -0.08],
        chairYaw: -Math.PI / 2 - 0.06,
        ghostPos: [-3.05, 0, 4.4],
      },
      {
        id: 3,
        pos: [3.05, 0, 3.05],
        chairOffset: [1.32, 0, -0.08],
        chairYaw: Math.PI / 2 + 0.06,
        ghostPos: [3.05, 0, 4.4],
      },
    ],
    alcoves: [
      [-7.18, 0.95, -3.2],
      [7.18, 0.95, -3.2],
      [-7.18, 0.95, 1.6],
      [7.18, 0.95, 1.6],
    ],
    dividers: [],
    openFloorSpots: [
      [-1.55, 1.35],
      [1.55, 1.35],
      [0, 3.65],
      [-1.7, -2.45],
      [1.7, -2.45],
      [0, -2.15],
    ],
  },

  // =========================================================================
  // SHIFT 2: MOONLIT CONSERVATORY (Sleek Central Island & 4 Open Garden Booths)
  // =========================================================================
  {
    shift: 2,
    roomName: 'Moonlit Conservatory',
    layoutTag: 'Apothecary Island',
    description:
      'Orbit a sleek central apothecary island accessible from both sides with wide lanes to four booths.',
    floorStyle: 'slate',
    wallColor: '#13262b',
    rugColor: '#123b3b',
    rugBorderColor: '#0d9488',
    skyTint: '#09161e',
    playerSpawn: [0, 0.1, 2.35],
    blessPos: [0, 0, -4.25],
    counters: [
      {
        pos: [0, 0, 0.2],
        size: [5.0, 1.04, 1.2],
        hasFootrail: false,
      },
    ],
    cauldrons: {
      amber: {
        pos: [-1.75, 0, 0.2],
        ringOffsets: [
          [0, 1.12],
          [0, -1.12],
        ],
      },
      moonmint: {
        pos: [0, 0, 0.2],
        ringOffsets: [
          [0, 1.12],
          [0, -1.12],
        ],
      },
      starberry: {
        pos: [1.75, 0, 0.2],
        ringOffsets: [
          [0, 1.12],
          [0, -1.12],
        ],
      },
    },
    tables: [
      {
        id: 0,
        pos: [-3.55, 0, -3.4],
        chairOffset: [-1.3, 0, 0.08],
        chairYaw: -Math.PI / 2 + 0.08,
        ghostPos: [-3.55, 0, -2.05],
      },
      {
        id: 1,
        pos: [3.55, 0, -3.4],
        chairOffset: [1.3, 0, 0.08],
        chairYaw: Math.PI / 2 - 0.08,
        ghostPos: [3.55, 0, -2.05],
      },
      {
        id: 2,
        pos: [-3.55, 0, 3.25],
        chairOffset: [-1.3, 0, -0.08],
        chairYaw: -Math.PI / 2 - 0.08,
        ghostPos: [-3.55, 0, 4.6],
      },
      {
        id: 3,
        pos: [3.55, 0, 3.25],
        chairOffset: [1.3, 0, -0.08],
        chairYaw: Math.PI / 2 + 0.08,
        ghostPos: [3.55, 0, 4.6],
      },
    ],
    alcoves: [
      [-7.18, 0.95, -1.4],
      [7.18, 0.95, -1.4],
      [-7.18, 0.95, 1.7],
      [7.18, 0.95, 1.7],
    ],
    dividers: [
      {
        kind: 'planter',
        pos: [-3.9, 0, -6.45],
        size: [1.8, 0.82, 0.82],
      },
      {
        kind: 'planter',
        pos: [3.9, 0, -6.45],
        size: [1.8, 0.82, 0.82],
      },
    ],
    openFloorSpots: [
      [-4.1, 0.2],
      [4.1, 0.2],
      [0, -2.0],
      [0, 3.7],
      [-1.7, 2.35],
      [1.7, 2.35],
    ],
  },

  // =========================================================================
  // SHIFT 3: ARCANE LIBRARY (Tri-Station Study Wings & South Blessing Niche)
  // =========================================================================
  {
    shift: 3,
    roomName: 'Arcane Library',
    layoutTag: 'Split Study Wings',
    description:
      'Three split ritual counters frame a central library bookcase and south Celestial Shrine with wide crossings.',
    floorStyle: 'parquet',
    wallColor: '#23162d',
    rugColor: '#3a1a46',
    rugBorderColor: '#b45309',
    skyTint: '#130b20',
    playerSpawn: [0, 0.1, 1.65],
    blessPos: [0, 0, 3.25],
    counters: [
      {
        pos: [-4.45, 0, -4.65],
        size: [2.1, 1.04, 1.25],
      },
      {
        pos: [0, 0, -5.35],
        size: [2.4, 1.04, 1.25],
        hasFootrail: true,
      },
      {
        pos: [4.45, 0, -4.65],
        size: [2.1, 1.04, 1.25],
      },
    ],
    cauldrons: {
      amber: {
        pos: [-4.45, 0, -4.65],
        ringOffsets: [[0, 1.15]],
      },
      moonmint: {
        pos: [0, 0, -5.35],
        ringOffsets: [[0, 1.15]],
      },
      starberry: {
        pos: [4.45, 0, -4.65],
        ringOffsets: [[0, 1.15]],
      },
    },
    tables: [
      {
        id: 0,
        pos: [-3.25, 0, -0.25],
        chairOffset: [-1.3, 0, 0],
        chairYaw: -Math.PI / 2,
        ghostPos: [-3.25, 0, 1.08],
      },
      {
        id: 1,
        pos: [3.25, 0, -0.25],
        chairOffset: [1.3, 0, 0],
        chairYaw: Math.PI / 2,
        ghostPos: [3.25, 0, 1.08],
      },
      {
        id: 2,
        pos: [-3.25, 0, 3.2],
        chairOffset: [-1.3, 0, 0],
        chairYaw: -Math.PI / 2,
        ghostPos: [-3.25, 0, 4.52],
      },
      {
        id: 3,
        pos: [3.25, 0, 3.2],
        chairOffset: [1.3, 0, 0],
        chairYaw: Math.PI / 2,
        ghostPos: [3.25, 0, 4.52],
      },
    ],
    alcoves: [
      [-7.18, 0.95, -1.6],
      [7.18, 0.95, -1.6],
      [-7.18, 0.95, 2.5],
      [7.18, 0.95, 2.5],
    ],
    dividers: [
      {
        kind: 'bookcase',
        pos: [0, 0, -0.35],
        size: [0.92, 1.32, 1.8],
      },
    ],
    openFloorSpots: [
      [-1.6, 1.65],
      [1.6, 1.65],
      [0, -2.85],
      [-2.1, -2.55],
      [2.1, -2.55],
      [0, 5.1],
    ],
  },

  // =========================================================================
  // SHIFT 4: PHANTOM BANQUET HALL (Sleek Gliding Screen & North/South Bars)
  // =========================================================================
  {
    shift: 4,
    roomName: 'Phantom Banquet Hall',
    layoutTag: 'Shifting Gallery',
    description:
      'A sleek haunted velvet partition glides between twin North altars and a South alembic with wide outer boulevards.',
    floorStyle: 'checker',
    wallColor: '#1e1330',
    rugColor: '#4a1236',
    rugBorderColor: '#ca8a04',
    skyTint: '#110921',
    playerSpawn: [0, 0.1, -1.35],
    blessPos: [0, 0, -3.55],
    counters: [
      {
        pos: [-3.95, 0, -5.25],
        size: [2.3, 1.04, 1.2],
        hasFootrail: true,
      },
      {
        pos: [3.95, 0, -5.25],
        size: [2.3, 1.04, 1.2],
        hasFootrail: true,
      },
      {
        pos: [0, 0, 4.15],
        size: [2.3, 1.04, 1.15],
      },
    ],
    cauldrons: {
      amber: {
        pos: [-3.95, 0, -5.25],
        ringOffsets: [[0, 1.12]],
      },
      starberry: {
        pos: [3.95, 0, -5.25],
        ringOffsets: [[0, 1.12]],
      },
      moonmint: {
        pos: [0, 0, 4.15],
        ringOffsets: [
          [0, -1.08],
          [0, 1.08],
        ],
      },
    },
    tables: [
      {
        id: 0,
        pos: [-3.75, 0, -1.65],
        chairOffset: [-1.28, 0, 0.05],
        chairYaw: -Math.PI / 2,
        ghostPos: [-3.75, 0, -0.32],
      },
      {
        id: 1,
        pos: [3.75, 0, -1.65],
        chairOffset: [1.28, 0, 0.05],
        chairYaw: Math.PI / 2,
        ghostPos: [3.75, 0, -0.32],
      },
      {
        id: 2,
        pos: [-3.85, 0, 2.95],
        chairOffset: [-1.28, 0, -0.05],
        chairYaw: -Math.PI / 2,
        ghostPos: [-3.85, 0, 4.28],
      },
      {
        id: 3,
        pos: [3.85, 0, 2.95],
        chairOffset: [1.28, 0, -0.05],
        chairYaw: Math.PI / 2,
        ghostPos: [3.85, 0, 4.28],
      },
    ],
    alcoves: [
      [-7.18, 0.95, -3.5],
      [7.18, 0.95, -3.5],
      [-7.18, 0.95, 1.5],
      [7.18, 0.95, 1.5],
    ],
    dividers: [],
    movingScreen: {
      z: 0.75,
      y: 0,
      size: [2.1, 1.32, 0.5],
      amplitudeX: 1.35,
      speed: 0.52,
      railSpan: 5.0,
    },
    openFloorSpots: [
      [-1.7, -1.7],
      [1.7, -1.7],
      [-1.9, 2.45],
      [1.9, 2.45],
      [0, 2.25],
    ],
  },

  // =========================================================================
  // SHIFT 5: GRAND STARLIGHT ATRIUM (Wide 360° Moon-Fountain Ring)
  // =========================================================================
  {
    shift: 5,
    roomName: 'Grand Starlight Atrium',
    layoutTag: 'Moon-Fountain Ring',
    description:
      'Glide around the luminous central Moon-Fountain on a wide 360-degree racetrack linking tri-point stations.',
    floorStyle: 'starlight',
    wallColor: '#151736',
    rugColor: '#1a1e4a',
    rugBorderColor: '#d97706',
    skyTint: '#090c1f',
    playerSpawn: [0, 0.1, -2.05],
    blessPos: [0, 0, -3.85],
    counters: [
      {
        pos: [-4.0, 0, -5.2],
        size: [2.3, 1.04, 1.2],
      },
      {
        pos: [4.0, 0, -5.2],
        size: [2.3, 1.04, 1.2],
      },
      {
        pos: [0, 0, 4.45],
        size: [2.3, 1.04, 1.15],
      },
    ],
    cauldrons: {
      amber: {
        pos: [-4.0, 0, -5.2],
        ringOffsets: [[0, 1.12]],
      },
      starberry: {
        pos: [4.0, 0, -5.2],
        ringOffsets: [[0, 1.12]],
      },
      moonmint: {
        pos: [0, 0, 4.45],
        ringOffsets: [
          [0, -1.08],
          [0, 1.08],
        ],
      },
    },
    tables: [
      {
        id: 0,
        pos: [-3.85, 0, -1.35],
        chairOffset: [-1.28, 0, 0.05],
        chairYaw: -Math.PI / 2,
        ghostPos: [-3.85, 0, -0.02],
      },
      {
        id: 1,
        pos: [3.85, 0, -1.35],
        chairOffset: [1.28, 0, 0.05],
        chairYaw: Math.PI / 2,
        ghostPos: [3.85, 0, -0.02],
      },
      {
        id: 2,
        pos: [-3.85, 0, 2.85],
        chairOffset: [-1.28, 0, -0.05],
        chairYaw: -Math.PI / 2,
        ghostPos: [-3.85, 0, 4.18],
      },
      {
        id: 3,
        pos: [3.85, 0, 2.85],
        chairOffset: [1.28, 0, -0.05],
        chairYaw: Math.PI / 2,
        ghostPos: [3.85, 0, 4.18],
      },
    ],
    alcoves: [
      [-7.18, 0.95, -3.5],
      [7.18, 0.95, -3.5],
      [-7.18, 0.95, 1.0],
      [7.18, 0.95, 1.0],
    ],
    dividers: [],
    fountain: {
      pos: [0, 0, 0.45],
      radius: 1.12,
    },
    openFloorSpots: [
      [-2.05, -1.45],
      [2.05, -1.45],
      [-2.05, 2.35],
      [2.05, 2.35],
      [0, -2.15],
      [0, 2.75],
    ],
  },
]

export function getMapLayout(shift: number): MapLayoutDef {
  const idx = Math.max(0, Math.min(MAP_LAYOUTS.length - 1, (shift || 1) - 1))
  return MAP_LAYOUTS[idx]
}
