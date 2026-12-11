import {
  doorTop,
  buildingSideRect as sideWallRect,
  townWindows,
  windowPane,
} from './building-rules.ts'
import { shapedCover } from './cover-shape.ts'
import type {
  Building,
  Circle,
  Cover,
  Grid,
  Point,
  Ray,
  Rect,
  Side,
  Stair,
  Surface,
  TownLayout,
  WallBox,
  Zone,
} from './layout.ts'
import {
  frontOf,
  PLATFORM_DEPTH,
  PORCH_DEPTH,
  PORCH_ROOF,
  PORCH_ROOF_T,
  PORCHED,
  sideStrip,
  UPPER_FLOOR_T,
} from './porches.ts'
import { roofHeightAt, roofSlopeAt } from './roofshape.ts'

const BLOCK_MOVE = 1
const BLOCK_SHOT = 2
const BLOCK_SIGHT = 4
const WALL = BLOCK_MOVE | BLOCK_SHOT | BLOCK_SIGHT
const WALL_THICKNESS = 0.5
const EPS = 1e-6
const surface = (
  r: Rect,
  spec: {
    bottom: number
    top: number
    kind: Surface['kind']
    heightAt?: (x: number, z: number) => number
    slope?: number
  },
): Surface => ({ ...r, ...spec })
function cellBounds(grid: Grid, r: Rect, inset = EPS): [number, number, number, number] {
  const c = grid.cell
  return [
    Math.max(0, Math.floor((r.x + inset) / c)),
    Math.min(grid.n - 1, Math.ceil((r.x + r.w - inset) / c) - 1),
    Math.max(0, Math.floor((r.z + inset) / c)),
    Math.min(grid.n - 1, Math.ceil((r.z + r.d - inset) / c) - 1),
  ]
}
function visitCells(grid: Grid, r: Rect, fn: (index: number) => void, inset = EPS): void {
  if (r.w <= 0 || r.d <= 0) {
    return
  }
  const [c0, c1, r0, r1] = cellBounds(grid, r, inset)
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      fn(row * grid.n + col)
    }
  }
}
const fill = (grid: Grid, r: Rect, flags: number) =>
  visitCells(grid, r, (i) => {
    grid.cells[i] = (grid.cells[i] ?? 0) | flags
  })
const clearFlags = (grid: Grid, r: Rect, flags: number) =>
  visitCells(grid, r, (i) => {
    grid.cells[i] = (grid.cells[i] ?? 0) & ~flags
  })
const fillTop = (grid: Grid, r: Rect, top: number) =>
  visitCells(grid, r, (i) => {
    if (top > (grid.tops[i] ?? 0)) {
      grid.tops[i] = top
    }
  })
function stairHeightAt(st: Stair, along: number): (x: number, z: number) => number {
  const span = Math.max(EPS, along)
  const dirFn: Record<Side, (x: number, z: number) => number> = {
    n: (_, z) => (st.z + st.d - z) / span,
    s: (_, z) => (z - st.z) / span,
    w: (x) => (st.x + st.w - x) / span,
    e: (x) => (x - st.x) / span,
  }
  const frac = dirFn[st.dir]
  return (x, z) => st.fromY + (st.toY - st.fromY) * Math.max(0, Math.min(1, frac(x, z)))
}
interface OpeningSpan {
  from: number
  to: number
  bottom: number
  top: number
}
function sideOpenings(b: Building, side: Side): OpeningSpan[] {
  return [
    ...b.doors
      .filter((d) => d.side === side)
      .map((d) => ({
        from: d.at,
        to: d.at + d.width,
        bottom: d.y0 ?? 0,
        top: d.y1 ?? (d.y0 ?? 0) + doorTop(d.width),
      })),
    ...(b.windows ?? [])
      .filter((w) => w.side === side)
      .map((w) => ({ from: w.at, to: w.at + w.width, bottom: w.sill, top: w.top })),
  ]
}
function appendColumnWalls(
  walls: WallBox[],
  col: { b: Building; side: Side; from: number; to: number },
  openings: readonly OpeningSpan[],
): void {
  const { b, side, from, to } = col
  const push = (bottom: number, top: number) => {
    if (top - bottom > EPS) {
      walls.push({ ...sideWallRect(b, side, from, to), y0: bottom, y1: top })
    }
  }
  const vertical = openings
    .filter((o) => o.from < to - EPS && o.to > from + EPS)
    .sort((a, c) => a.bottom - c.bottom)
  let cursor = 0
  for (const o of vertical) {
    const low = Math.max(0, Math.min(b.height, o.bottom))
    const high = Math.max(low, Math.min(b.height, o.top))
    if (low > cursor) {
      push(cursor, low)
    }
    cursor = Math.max(cursor, high)
  }
  push(cursor, b.height)
}
export function buildingSideBoxesImpl(b: Building, side: Side): WallBox[] {
  const len = side === 'n' || side === 's' ? b.w : b.d
  const openings = sideOpenings(b, side)
  const cuts = [
    ...new Set([
      0,
      len,
      ...openings.flatMap((o) => [
        Math.max(0, Math.min(len, o.from)),
        Math.max(0, Math.min(len, o.to)),
      ]),
    ]),
  ].sort((a, c) => a - c)
  const walls: WallBox[] = []
  for (let i = 0; i < cuts.length - 1; i++) {
    const from = cuts[i]
    const to = cuts[i + 1]
    if (from !== undefined && to !== undefined && to - from > EPS) {
      appendColumnWalls(walls, { b, side, from, to }, openings)
    }
  }
  return walls
}
function wallWithGaps(b: Building, side: Side): Rect[] {
  const len = side === 'n' || side === 's' ? b.w : b.d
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
  if (start < len) {
    pieces.push([start, len])
  }
  return pieces.map(([a, z]) => sideWallRect(b, side, a, z))
}
function buildingWalls(b: Building): Rect[] {
  if (!b.hollow) {
    return [b]
  }
  const ground = (b.walls ?? []).filter((w) => (w.y0 ?? 0) <= 0.01)
  return [...(['n', 's', 'e', 'w'] as const).flatMap((side) => wallWithGaps(b, side)), ...ground]
}
export const buildingSideBoxes = buildingSideBoxesImpl
function addDeckAndUpper(grid: Grid, layout: TownLayout, b: Building): void {
  const porched = PORCHED.has(b.kind)
  const depth = b.kind === 'depot' ? PLATFORM_DEPTH : 0
  const deckDepth = porched ? PORCH_DEPTH : depth
  if (deckDepth > 0) {
    const strip = sideStrip(b, frontOf(b, layout), deckDepth)
    grid.decks.push(surface(strip, { bottom: 0, top: 0.06, kind: 'solid' }))
    if (porched) {
      grid.overheads.push(
        surface(strip, {
          bottom: PORCH_ROOF - PORCH_ROOF_T / 2,
          top: PORCH_ROOF + PORCH_ROOF_T / 2,
          kind: 'overhead',
        }),
      )
    }
  }
  for (const f of b.upperFloor ?? []) {
    grid.overheads.push(surface(f, { bottom: f.y - UPPER_FLOOR_T, top: f.y, kind: 'overhead' }))
  }
}
function addBuilding(grid: Grid, layout: TownLayout, b: Building): void {
  for (const r of buildingWalls(b)) {
    fill(grid, r, WALL)
    fillTop(grid, r, b.height)
  }
  if (b.hollow) {
    for (const w of b.windows ?? []) {
      clearFlags(grid, sideWallRect(b, w.side, w.at, w.at + w.width), BLOCK_SHOT | BLOCK_SIGHT)
    }
  }
  for (const w of b.walls ?? []) {
    if ((w.y0 ?? 0) > 0.01) {
      grid.overheads.push(surface(w, { bottom: w.y0 ?? 0, top: w.y1 ?? b.height, kind: 'rail' }))
    }
  }
  addDeckAndUpper(grid, layout, b)
  for (const st of b.stairs ?? []) {
    const along = st.dir === 'n' || st.dir === 's' ? st.d : st.w
    grid.stairs.push(
      surface(st, {
        bottom: st.fromY,
        top: st.toY,
        kind: 'stair',
        heightAt: stairHeightAt(st, along),
        slope: Math.abs(st.toY - st.fromY) / Math.max(EPS, along),
      }),
    )
  }
  if (b.roof) {
    const pad = b.roof.overhang
    grid.roofs.push(
      surface(
        { x: b.x - pad, z: b.z - pad, w: b.w + pad * 2, d: b.d + pad * 2 },
        {
          bottom: b.height,
          top: b.height + b.roof.rise,
          kind: 'roof',
          heightAt: (x, z) => roofHeightAt(b, x, z),
          slope: roofSlopeAt(b),
        },
      ),
    )
  }
}
function addSingleCover(grid: Grid, c: Cover): void {
  const top = c.top ?? c.vaultHeight ?? (c.low ? 1 : 3)
  if ((c.y0 ?? 0) > 0.01) {
    grid.overheads.push(surface(c, { bottom: c.y0 ?? 0, top, kind: 'solid' }))
    return
  }
  fill(grid, c, c.low || c.vaultHeight !== undefined ? BLOCK_MOVE | BLOCK_SHOT : WALL)
  const shape = shapedCover(c)
  if (shape) {
    grid.shaped.push(shape)
  } else {
    fillTop(grid, c, top)
  }
}
export function buildGridFromLayout(layout: TownLayout): Grid {
  const n = Math.round(layout.size / layout.cell)
  const bank = layout.buildings.find((b) => b.kind === 'bank')
  const grid: Grid = {
    layout,
    n,
    cell: layout.cell,
    size: layout.size,
    cells: new Uint8Array(n * n),
    tops: new Float32Array(n * n),
    shaped: [],
    overheads: [],
    stairs: [],
    roofs: [],
    decks: [],
    glass: [],
    bankArea: bank
      ? {
          x: bank.x + WALL_THICKNESS,
          z: bank.z + WALL_THICKNESS,
          w: bank.w - 2 * WALL_THICKNESS,
          d: bank.d - 2 * WALL_THICKNESS,
        }
      : { x: 0, z: 0, w: 0, d: 0 },
  }
  const s = layout.size
  for (const r of [
    { x: 0, z: 0, w: s, d: Math.max(layout.cell, layout.creek.z) },
    { x: 0, z: s - layout.cell, w: s, d: layout.cell },
    { x: 0, z: 0, w: layout.cell, d: s },
    { x: s - layout.cell, z: 0, w: layout.cell, d: s },
  ]) {
    fill(grid, r, WALL)
    fillTop(grid, r, 12)
  }
  for (const bankEdge of layout.creek.banks) {
    fill(grid, bankEdge, BLOCK_MOVE)
  }
  for (const b of layout.buildings) {
    addBuilding(grid, layout, b)
  }
  for (const w of layout.catwalks ?? []) {
    grid.overheads.push(surface(w, { bottom: w.height - 0.02, top: w.height, kind: 'overhead' }))
  }
  for (const c of layout.cover) {
    addSingleCover(grid, c)
  }
  for (const { b, w, index } of townWindows(layout)) {
    grid.glass.push({ index, ...windowPane(b, w) })
  }
  return grid
}
export function cellAt(grid: Grid, x: number, z: number): number {
  const col = Math.floor(x / grid.cell)
  const row = Math.floor(z / grid.cell)
  if (col < 0 || row < 0 || col >= grid.n || row >= grid.n) {
    return WALL
  }
  return grid.cells[row * grid.n + col] ?? WALL
}
export const inRect = (r: Rect, x: number, z: number): boolean =>
  x >= r.x && x <= r.x + r.w && z >= r.z && z <= r.z + r.d
export function circleBlocked(grid: Grid, { x, z, r }: Circle, mask: number, except = 0): boolean {
  const c = grid.cell
  for (let row = Math.floor((z - r) / c); row <= Math.floor((z + r) / c); row++) {
    for (let col = Math.floor((x - r) / c); col <= Math.floor((x + r) / c); col++) {
      const cell = cellAt(grid, (col + 0.5) * c, (row + 0.5) * c)
      if ((cell & mask) === 0 || (cell & except) !== 0) {
        continue
      }
      const nx = Math.max(col * c, Math.min(x, (col + 1) * c))
      const nz = Math.max(row * c, Math.min(z, (row + 1) * c))
      if ((x - nx) ** 2 + (z - nz) ** 2 < r * r) {
        return true
      }
    }
  }
  return false
}
export function rayGrid(grid: Grid, { ox, oz, dx, dz, maxDist }: Ray, mask: number): number {
  const c = grid.cell
  let col = Math.floor(ox / c)
  let row = Math.floor(oz / c)
  const stepX = dx > 0 ? 1 : -1
  const stepZ = dz > 0 ? 1 : -1
  const tDeltaX = dx === 0 ? Number.POSITIVE_INFINITY : Math.abs(c / dx)
  const tDeltaZ = dz === 0 ? Number.POSITIVE_INFINITY : Math.abs(c / dz)
  let tMaxX = dx === 0 ? Number.POSITIVE_INFINITY : ((stepX > 0 ? col + 1 : col) * c - ox) / dx
  let tMaxZ = dz === 0 ? Number.POSITIVE_INFINITY : ((stepZ > 0 ? row + 1 : row) * c - oz) / dz
  let t = 0
  while (t <= maxDist) {
    if ((cellAt(grid, (col + 0.5) * c, (row + 0.5) * c) & mask) !== 0) {
      return t
    }
    if (tMaxX < tMaxZ) {
      t = tMaxX
      tMaxX += tDeltaX
      col += stepX
    } else {
      t = tMaxZ
      tMaxZ += tDeltaZ
      row += stepZ
    }
  }
  return maxDist
}
export function hasLineOfSight(
  grid: Grid,
  { x: ax, z: az }: Point,
  { x: bx, z: bz }: Point,
  mask = BLOCK_SIGHT,
): boolean {
  const d = Math.hypot(bx - ax, bz - az)
  return (
    d < EPS ||
    rayGrid(grid, { ox: ax, oz: az, dx: (bx - ax) / d, dz: (bz - az) / d, maxDist: d }, mask) >= d
  )
}
export function zoneAt(layout: TownLayout, x: number, z: number, y = 0): Zone | null {
  return (
    layout.zones.find(
      (zone) =>
        Math.abs(y - (zone.y ?? 0)) <= 1.2 &&
        (x - zone.x) ** 2 + (z - zone.z) ** 2 <= zone.r * zone.r,
    ) ?? null
  )
}
