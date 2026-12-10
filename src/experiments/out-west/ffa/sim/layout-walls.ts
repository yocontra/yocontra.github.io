import { doorTop, buildingSideRect as sideWallRect } from './building-rules.ts'
import type { Building, Rect, Side, Wall, WallBox } from './layout.ts'

const WALL_THICKNESS = 0.5
const EPS = 1e-6

interface OpeningSpan {
  from: number
  to: number
  bottom: number
  top: number
}

function sideOpenings(b: Building, side: Side): OpeningSpan[] {
  return [
    ...b.doors
      .filter((door) => door.side === side)
      .map((door) => ({
        from: door.at,
        to: door.at + door.width,
        bottom: door.y0 ?? 0,
        top: door.y1 ?? (door.y0 ?? 0) + doorTop(door.width),
      })),
    ...(b.windows ?? [])
      .filter((window) => window.side === side)
      .map((window) => ({
        from: window.at,
        to: window.at + window.width,
        bottom: window.sill,
        top: window.top,
      })),
  ]
}

function spanCuts(length: number, openings: readonly OpeningSpan[]): number[] {
  return [
    ...new Set([
      0,
      length,
      ...openings.flatMap((opening) => [
        Math.max(0, Math.min(length, opening.from)),
        Math.max(0, Math.min(length, opening.to)),
      ]),
    ]),
  ].sort((a, c) => a - c)
}

function appendColumnWalls(
  walls: WallBox[],
  col: { b: Building; side: Side; from: number; to: number },
  openings: readonly OpeningSpan[],
): void {
  const { b, side, from, to } = col
  const pushSpan = (bottom: number, top: number) => {
    if (top - bottom > EPS) {
      walls.push({ ...sideWallRect(b, side, from, to), y0: bottom, y1: top })
    }
  }
  const vertical = openings
    .filter((opening) => opening.from < to - EPS && opening.to > from + EPS)
    .sort((a, c) => a.bottom - c.bottom)
  let cursor = 0
  for (const opening of vertical) {
    const low = Math.max(0, Math.min(b.height, opening.bottom))
    const high = Math.max(low, Math.min(b.height, opening.top))
    if (low > cursor) {
      pushSpan(cursor, low)
    }
    cursor = Math.max(cursor, high)
  }
  pushSpan(cursor, b.height)
}

/** Visible walls and native collision use the same full three-dimensional opening subtraction. */
export function buildingSideBoxesImpl(b: Building, side: Side): WallBox[] {
  const horizontal = side === 'n' || side === 's'
  const length = horizontal ? b.w : b.d
  const openings = sideOpenings(b, side)
  const cuts = spanCuts(length, openings)
  const walls: WallBox[] = []
  for (let i = 0; i < cuts.length - 1; i++) {
    const from = cuts[i]
    const to = cuts[i + 1]
    if (from === undefined || to === undefined || to - from <= EPS) {
      continue
    }
    appendColumnWalls(walls, { b, side, from, to }, openings)
  }
  return walls
}

/** Split one wall segment around its door gaps. `along` is x for n/s walls, z for e/w walls. */
function wallWithGaps(b: Building, side: Side): Rect[] {
  const horizontal = side === 'n' || side === 's'
  const length = horizontal ? b.w : b.d
  const gaps = b.doors
    .filter((d) => d.side === side && (d.y0 ?? 0) <= 0.01)
    .map((d) => [d.at, d.at + d.width] as const)
    .toSorted((p, q) => p[0] - q[0])
  const pieces: [number, number][] = []
  let start = 0
  for (const [g0, g1] of gaps) {
    if (g0 > start) {
      pieces.push([start, g0])
    }
    start = Math.max(start, g1)
  }
  if (start < length) {
    pieces.push([start, length])
  }
  return pieces.map(([a, z]) => {
    if (horizontal) {
      const zz = side === 'n' ? b.z : b.z + b.d - WALL_THICKNESS
      return { x: b.x + a, z: zz, w: z - a, d: WALL_THICKNESS }
    }
    const xx = side === 'w' ? b.x : b.x + b.w - WALL_THICKNESS
    return { x: xx, z: b.z + a, w: WALL_THICKNESS, d: z - a }
  })
}

/** Every ground-level blocking rect a building contributes (upper-floor walls live in surfaces). */
export function buildingWallsImpl(b: Building): Rect[] {
  if (!b.hollow) {
    return [b]
  }
  const sides: Side[] = ['n', 's', 'e', 'w']
  const ground = (b.walls ?? []).filter((w) => (w.y0 ?? 0) <= 0.01)
  return [...sides.flatMap((side) => wallWithGaps(b, side)), ...ground]
}

/** Every wall span a building contributes, ground and upper floors. */
export function buildingWallSpansImpl(b: Building): Wall[] {
  if (!b.hollow) {
    return [{ ...b, y0: 0, y1: b.height }]
  }
  const sides: Side[] = ['n', 's', 'e', 'w']
  return [
    ...sides.flatMap((side) =>
      wallWithGaps(b, side).map((r) => ({ ...r, y0: 0, y1: b.height }) as Wall),
    ),
    ...(b.walls ?? []).map((w) => ({ ...w, y0: w.y0 ?? 0, y1: w.y1 ?? b.height }) as Wall),
  ]
}
