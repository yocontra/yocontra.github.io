import type { MapLayoutDef } from '../types.ts'
import { INITIAL_MAP_LAYOUTS } from './mapLayoutsData.ts'

export type {
  CounterBlockDef,
  DividerBlockDef,
  FloorStyle,
  FountainFeatureDef,
  MapLayoutDef,
  MovingScreenDef,
  TableSlotDef,
} from '../types.ts'

const LATE_MAP_LAYOUTS: readonly MapLayoutDef[] = [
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

/**
 * Five mathematically clearance-verified Moonbell Manor floorplans across all 5 shifts.
 */
export const MAP_LAYOUTS: readonly MapLayoutDef[] = [...INITIAL_MAP_LAYOUTS, ...LATE_MAP_LAYOUTS]

export function getMapLayout(shift: number): MapLayoutDef {
  const idx = Math.max(0, Math.min(MAP_LAYOUTS.length - 1, (shift || 1) - 1))
  const layout = MAP_LAYOUTS[idx] ?? MAP_LAYOUTS[0]
  if (!layout) {
    throw new Error('Moonbell Manor requires at least one map layout')
  }
  return layout
}
