import type { CounterBlockDef, MapLayoutDef, TableSlotDef } from '../types.ts'

export type {
  CounterBlockDef,
  DividerBlockDef,
  FloorStyle,
  FountainFeatureDef,
  MapLayoutDef,
  MovingScreenDef,
  TableSlotDef,
} from '../types.ts'

const ctr = (
  x: number,
  z: number,
  size: readonly [number, number, number],
  hasFootrail?: boolean,
): CounterBlockDef =>
  hasFootrail === undefined
    ? { pos: [x, 0, z], size: [...size] }
    : { pos: [x, 0, z], size: [...size], hasFootrail }

const tbl = (
  id: number,
  pos: readonly [number, number],
  chair: readonly [number, number, number],
  ghost: readonly [number, number],
): TableSlotDef => ({
  id,
  pos: [pos[0], 0, pos[1]],
  chairOffset: [chair[0], 0, chair[1]],
  chairYaw: chair[2],
  ghostPos: [ghost[0], 0, ghost[1]],
})

const pairs = (nums: readonly number[]): [number, number][] =>
  Array.from({ length: nums.length >> 1 }, (_, i) => [nums[i * 2] ?? 0, nums[i * 2 + 1] ?? 0])

const alcoves = (z1: number, z2: number): [number, number, number][] => [
  [-7.18, 0.95, z1],
  [7.18, 0.95, z1],
  [-7.18, 0.95, z2],
  [7.18, 0.95, z2],
]

type CauldronSpec = readonly [number, number, readonly number[]]
const makeCauldrons = (
  amber: CauldronSpec,
  moonmint: CauldronSpec,
  starberry: CauldronSpec,
): MapLayoutDef['cauldrons'] => ({
  amber: { pos: [amber[0], 0, amber[1]], ringOffsets: pairs(amber[2]) },
  moonmint: { pos: [moonmint[0], 0, moonmint[1]], ringOffsets: pairs(moonmint[2]) },
  starberry: { pos: [starberry[0], 0, starberry[1]], ringOffsets: pairs(starberry[2]) },
})

export const MAP_LAYOUTS: readonly MapLayoutDef[] = [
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
    counters: [ctr(0, -5.2, [9.2, 1.04, 1.25], true)],
    cauldrons: makeCauldrons([-3.1, -5.2, [0, 1.15]], [0, -5.2, [0, 1.15]], [3.1, -5.2, [0, 1.15]]),
    tables: [
      tbl(0, [-3.15, -0.55], [-1.32, 0.08, -Math.PI / 2 + 0.08], [-3.15, 0.82]),
      tbl(1, [3.15, -0.55], [1.32, 0.08, Math.PI / 2 - 0.08], [3.15, 0.82]),
      tbl(2, [-3.05, 3.05], [-1.32, -0.08, -Math.PI / 2 - 0.06], [-3.05, 4.4]),
      tbl(3, [3.05, 3.05], [1.32, -0.08, Math.PI / 2 + 0.06], [3.05, 4.4]),
    ],
    alcoves: alcoves(-3.2, 1.6),
    dividers: [],
    openFloorSpots: pairs([-1.55, 1.35, 1.55, 1.35, 0, 3.65, -1.7, -2.45, 1.7, -2.45, 0, -2.15]),
  },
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
    counters: [ctr(0, 0.2, [5.0, 1.04, 1.2], false)],
    cauldrons: makeCauldrons(
      [-1.75, 0.2, [0, 1.12, 0, -1.12]],
      [0, 0.2, [0, 1.12, 0, -1.12]],
      [1.75, 0.2, [0, 1.12, 0, -1.12]],
    ),
    tables: [
      tbl(0, [-3.55, -3.4], [-1.3, 0.08, -Math.PI / 2 + 0.08], [-3.55, -2.05]),
      tbl(1, [3.55, -3.4], [1.3, 0.08, Math.PI / 2 - 0.08], [3.55, -2.05]),
      tbl(2, [-3.55, 3.25], [-1.3, -0.08, -Math.PI / 2 - 0.08], [-3.55, 4.6]),
      tbl(3, [3.55, 3.25], [1.3, -0.08, Math.PI / 2 + 0.08], [3.55, 4.6]),
    ],
    alcoves: alcoves(-1.4, 1.7),
    dividers: [
      { kind: 'planter', pos: [-3.9, 0, -6.45], size: [1.8, 0.82, 0.82] },
      { kind: 'planter', pos: [3.9, 0, -6.45], size: [1.8, 0.82, 0.82] },
    ],
    openFloorSpots: pairs([-4.1, 0.2, 4.1, 0.2, 0, -2.0, 0, 3.7, -1.7, 2.35, 1.7, 2.35]),
  },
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
      ctr(-4.45, -4.65, [2.1, 1.04, 1.25]),
      ctr(0, -5.35, [2.4, 1.04, 1.25], true),
      ctr(4.45, -4.65, [2.1, 1.04, 1.25]),
    ],
    cauldrons: makeCauldrons(
      [-4.45, -4.65, [0, 1.15]],
      [0, -5.35, [0, 1.15]],
      [4.45, -4.65, [0, 1.15]],
    ),
    tables: [
      tbl(0, [-3.25, -0.25], [-1.3, 0, -Math.PI / 2], [-3.25, 1.08]),
      tbl(1, [3.25, -0.25], [1.3, 0, Math.PI / 2], [3.25, 1.08]),
      tbl(2, [-3.25, 3.2], [-1.3, 0, -Math.PI / 2], [-3.25, 4.52]),
      tbl(3, [3.25, 3.2], [1.3, 0, Math.PI / 2], [3.25, 4.52]),
    ],
    alcoves: alcoves(-1.6, 2.5),
    dividers: [{ kind: 'bookcase', pos: [0, 0, -0.35], size: [0.92, 1.32, 1.8] }],
    openFloorSpots: pairs([-1.6, 1.65, 1.6, 1.65, 0, -2.85, -2.1, -2.55, 2.1, -2.55, 0, 5.1]),
  },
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
      ctr(-3.95, -5.25, [2.3, 1.04, 1.2], true),
      ctr(3.95, -5.25, [2.3, 1.04, 1.2], true),
      ctr(0, 4.15, [2.3, 1.04, 1.15]),
    ],
    cauldrons: makeCauldrons(
      [-3.95, -5.25, [0, 1.12]],
      [0, 4.15, [0, -1.08, 0, 1.08]],
      [3.95, -5.25, [0, 1.12]],
    ),
    tables: [
      tbl(0, [-3.75, -1.65], [-1.28, 0.05, -Math.PI / 2], [-3.75, -0.32]),
      tbl(1, [3.75, -1.65], [1.28, 0.05, Math.PI / 2], [3.75, -0.32]),
      tbl(2, [-3.85, 2.95], [-1.28, -0.05, -Math.PI / 2], [-3.85, 4.28]),
      tbl(3, [3.85, 2.95], [1.28, -0.05, Math.PI / 2], [3.85, 4.28]),
    ],
    alcoves: alcoves(-3.5, 1.5),
    dividers: [],
    movingScreen: {
      z: 0.75,
      y: 0,
      size: [2.1, 1.32, 0.5],
      amplitudeX: 1.35,
      speed: 0.52,
      railSpan: 5.0,
    },
    openFloorSpots: pairs([-1.7, -1.7, 1.7, -1.7, -1.9, 2.45, 1.9, 2.45, 0, 2.25]),
  },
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
      ctr(-4.0, -5.2, [2.3, 1.04, 1.2]),
      ctr(4.0, -5.2, [2.3, 1.04, 1.2]),
      ctr(0, 4.45, [2.3, 1.04, 1.15]),
    ],
    cauldrons: makeCauldrons(
      [-4.0, -5.2, [0, 1.12]],
      [0, 4.45, [0, -1.08, 0, 1.08]],
      [4.0, -5.2, [0, 1.12]],
    ),
    tables: [
      tbl(0, [-3.85, -1.35], [-1.28, 0.05, -Math.PI / 2], [-3.85, -0.02]),
      tbl(1, [3.85, -1.35], [1.28, 0.05, Math.PI / 2], [3.85, -0.02]),
      tbl(2, [-3.85, 2.85], [-1.28, -0.05, -Math.PI / 2], [-3.85, 4.18]),
      tbl(3, [3.85, 2.85], [1.28, -0.05, Math.PI / 2], [3.85, 4.18]),
    ],
    alcoves: alcoves(-3.5, 1.0),
    dividers: [],
    fountain: { pos: [0, 0, 0.45], radius: 1.12 },
    openFloorSpots: pairs([-2.05, -1.45, 2.05, -1.45, -2.05, 2.35, 2.05, 2.35, 0, -2.15, 0, 2.75]),
  },
]

export function getMapLayout(shift: number): MapLayoutDef {
  const idx = Math.max(0, Math.min(MAP_LAYOUTS.length - 1, (shift || 1) - 1))
  const layout = MAP_LAYOUTS[idx] ?? MAP_LAYOUTS[0]
  if (!layout) {
    throw new Error('Moonbell Manor requires at least one map layout')
  }
  return layout
}
