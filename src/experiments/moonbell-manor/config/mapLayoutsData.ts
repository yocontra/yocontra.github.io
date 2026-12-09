import type { MapLayoutDef } from '../types.ts'

/**
 * Shifts 1–3 clearance-verified Moonbell Manor floorplans.
 * Shifts 4–5 and the combined `MAP_LAYOUTS` registry live in `maps.ts`.
 */
export const INITIAL_MAP_LAYOUTS: readonly MapLayoutDef[] = [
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
]
