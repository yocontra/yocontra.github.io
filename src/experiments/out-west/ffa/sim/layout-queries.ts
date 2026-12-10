import type { Circle, Grid, Point, Ray, Rect, TownLayout, Zone } from './layout.ts'

const BLOCK_MOVE = 1
const BLOCK_SHOT = 2
const BLOCK_SIGHT = 4
const WALL = BLOCK_MOVE | BLOCK_SHOT | BLOCK_SIGHT
const EPS = 1e-6
/** Spawns this close to the map's edge face straight in from it. */
const EDGE_SPAWN = 16

/** One square cell box: its min corner (`x0`, `z0`) and side length. */
interface CellBox {
  x0: number
  z0: number
  size: number
}

export function cellAtImpl(grid: Grid, x: number, z: number): number {
  const col = Math.floor(x / grid.cell)
  const row = Math.floor(z / grid.cell)
  if (col < 0 || row < 0 || col >= grid.n || row >= grid.n) {
    return WALL
  }
  return grid.cells[row * grid.n + col] ?? WALL
}

export const inRectImpl = (r: Rect, x: number, z: number): boolean =>
  x >= r.x && x <= r.x + r.w && z >= r.z && z <= r.z + r.d

/** Whether a circle overlaps a cell with any `mask` bit (cells with any `except` bit don't count). */
export function circleBlockedImpl(
  grid: Grid,
  { x, z, r }: Circle,
  mask: number,
  except = 0,
): boolean {
  const c = grid.cell
  const c0 = Math.floor((x - r) / c)
  const c1 = Math.floor((x + r) / c)
  const r0 = Math.floor((z - r) / c)
  const r1 = Math.floor((z + r) / c)
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      const cell = cellAtImpl(grid, (col + 0.5) * c, (row + 0.5) * c)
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

/** Push point `p` (a circle of radius `r`) out of one cell box. Returns true if it moved. */
function resolveCell(p: Point, { x0: bx0, z0: bz0, size: c }: CellBox, r: number): boolean {
  const nx = Math.max(bx0, Math.min(p.x, bx0 + c))
  const nz = Math.max(bz0, Math.min(p.z, bz0 + c))
  const dx = p.x - nx
  const dz = p.z - nz
  const d2 = dx * dx + dz * dz
  if (d2 >= r * r) {
    return false
  }
  if (d2 > EPS * EPS) {
    const d = Math.sqrt(d2)
    p.x = nx + (dx / d) * r
    p.z = nz + (dz / d) * r
    return true
  }
  // Centre inside the cell: leave along the shallowest axis.
  const left = p.x - bx0
  const right = bx0 + c - p.x
  const up = p.z - bz0
  const down = bz0 + c - p.z
  const m = Math.min(left, right, up, down)
  if (m === left) {
    p.x = bx0 - r
  } else if (m === right) {
    p.x = bx0 + c + r
  } else if (m === up) {
    p.z = bz0 - r
  } else {
    p.z = bz0 + c + r
  }
  return true
}

/**
 * Push a circle out of every blocked cell it overlaps. Deterministic (fixed cell order, up to three
 * passes). Returns the resolved position.
 */
export function pushOutImpl(
  grid: Grid,
  { x: px, z: pz, r }: Circle,
  mask: number,
  except = 0,
): Point {
  const p = { x: px, z: pz }
  const c = grid.cell
  for (let pass = 0; pass < 3; pass++) {
    let moved = false
    const c0 = Math.floor((p.x - r) / c)
    const c1 = Math.floor((p.x + r) / c)
    const r0 = Math.floor((p.z - r) / c)
    const r1 = Math.floor((p.z + r) / c)
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const cell = cellAtImpl(grid, (col + 0.5) * c, (row + 0.5) * c)
        const blocked = (cell & mask) !== 0 && (cell & except) === 0
        if (blocked && resolveCell(p, { x0: col * c, z0: row * c, size: c }, r)) {
          moved = true
        }
      }
    }
    if (!moved) {
      break
    }
  }
  return p
}

/**
 * Walk a ray through the grid (Amanatides–Woo DDA). Returns the distance to the first cell with
 * `mask`, or `maxDist` if none.
 */
export function rayGridImpl(grid: Grid, { ox, oz, dx, dz, maxDist }: Ray, mask: number): number {
  const c = grid.cell
  let col = Math.floor(ox / c)
  let row = Math.floor(oz / c)
  const stepX = dx > 0 ? 1 : -1
  const stepZ = dz > 0 ? 1 : -1
  const tDeltaX = dx === 0 ? Number.POSITIVE_INFINITY : Math.abs(c / dx)
  const tDeltaZ = dz === 0 ? Number.POSITIVE_INFINITY : Math.abs(c / dz)
  const nextX = stepX > 0 ? (col + 1) * c : col * c
  const nextZ = stepZ > 0 ? (row + 1) * c : row * c
  let tMaxX = dx === 0 ? Number.POSITIVE_INFINITY : (nextX - ox) / dx
  let tMaxZ = dz === 0 ? Number.POSITIVE_INFINITY : (nextZ - oz) / dz
  let t = 0
  while (t <= maxDist) {
    if ((cellAtImpl(grid, (col + 0.5) * c, (row + 0.5) * c) & mask) !== 0) {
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

/** Line of sight between two points (only sight-blocking cells count). */
export function hasLineOfSightImpl(
  grid: Grid,
  { x: ax, z: az }: Point,
  { x: bx, z: bz }: Point,
): boolean {
  const dx = bx - ax
  const dz = bz - az
  const d = Math.sqrt(dx * dx + dz * dz)
  if (d < EPS) {
    return true
  }
  return rayGridImpl(grid, { ox: ax, oz: az, dx: dx / d, dz: dz / d, maxDist: d }, BLOCK_SIGHT) >= d
}

export function zoneAtImpl(layout: TownLayout, x: number, z: number, y = 0): Zone | null {
  for (const zone of layout.zones) {
    if (
      Math.abs(y - (zone.y ?? 0)) <= 1.2 &&
      (x - zone.x) ** 2 + (z - zone.z) ** 2 <= zone.r * zone.r
    ) {
      return zone
    }
  }
  return null
}

/**
 * Which way a rider faces on spawning there (radians, 0 = +x, toward +z): into town. Perimeter
 * spawns look in from their edge, leaning toward the crossroads; interior ones look at it.
 */
export function spawnFacingImpl(p: Point, layout: TownLayout): number {
  const main = layout.streets[0]
  const cx = main ? main.x + main.w / 2 : layout.size / 2
  const cz = main ? main.z + main.d / 2 : layout.size / 2
  let dx = cx - p.x
  let dz = cz - p.z
  const len = Math.hypot(dx, dz) || 1
  dx /= len
  dz /= len
  const s = layout.size
  const edges: [number, number, number][] = [
    [p.x, 1, 0],
    [s - p.x, -1, 0],
    [p.z - layout.creek.z, 0, 1],
    [s - p.z, 0, -1],
  ]
  const [d, nx, nz] = edges.reduce((a, e) => (e[0] < a[0] ? e : a))
  if (d < EDGE_SPAWN) {
    dx += nx * 2
    dz += nz * 2
  }
  return Math.atan2(dz, dx)
}
