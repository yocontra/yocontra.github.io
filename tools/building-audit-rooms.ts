/**
 * Room reachability audit helpers for `building-audit.ts`.
 * Flood-fills each storey's floor grid to catch sealed rooms and walled-off stairs.
 */
import { WALL_T } from '../src/experiments/out-west/ffa/sim/building-rules.ts'
import type { Building } from '../src/experiments/out-west/ffa/sim/layout.ts'

export type RoomAuditLevel = 'error' | 'warn'
export type RoomAuditFlag = (
  level: RoomAuditLevel,
  building: string,
  kind: string,
  msg: string,
) => void

/** Room reachability audit: raster step, minimum room area (m²), body clearance and upper storey. */
const ROOM_CELL = 0.2
const ROOM_MIN_AREA = 2
const ROOM_CLEARANCE = 0.3
const UPPER_Y = 3.3
/** How far inside an exterior door the reachability seed starts, metres. */
const DOOR_SEED_INSET = 0.6

interface Seed {
  x: number
  z: number
}

/** The stair's top landing (or its foot, for the ground-floor connectivity check). */
function stairPoint(st: NonNullable<Building['stairs']>[number], top: boolean): Seed {
  const x = st.x + st.w / 2
  const z = st.z + st.d / 2
  const out = 0.6
  switch (st.dir) {
    case 'n':
      return top ? { x, z: st.z - out } : { x, z: st.z + st.d - 0.4 }
    case 's':
      return top ? { x, z: st.z + st.d + out } : { x, z: st.z + 0.4 }
    case 'e':
      return top ? { x: st.x + st.w + out, z } : { x: st.x + 0.4, z }
    default:
      return top ? { x: st.x - out, z } : { x: st.x + st.w - 0.4, z }
  }
}

interface FloorGrid {
  x0: number
  z0: number
  x1: number
  z1: number
  cols: number
  rows: number
  n: number
  cell: (x: number, z: number) => number | null
}

const CARDINAL_STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const

function makeFloorGrid(b: Building): FloorGrid {
  const x0 = b.x + WALL_T + ROOM_CLEARANCE
  const z0 = b.z + WALL_T + ROOM_CLEARANCE
  const x1 = b.x + b.w - WALL_T - ROOM_CLEARANCE
  const z1 = b.z + b.d - WALL_T - ROOM_CLEARANCE
  const cols = Math.max(1, Math.floor((x1 - x0) / ROOM_CELL))
  const rows = Math.max(1, Math.floor((z1 - z0) / ROOM_CELL))
  return {
    x0,
    z0,
    x1,
    z1,
    cols,
    rows,
    n: cols * rows,
    cell: (x: number, z: number): number | null => {
      const c = Math.floor((x - x0) / ROOM_CELL)
      const r = Math.floor((z - z0) / ROOM_CELL)
      return c < 0 || r < 0 || c >= cols || r >= rows ? null : r * cols + c
    },
  }
}

function markWallCells(
  grid: FloorGrid,
  blocked: Uint8Array,
  w: NonNullable<Building['walls']>[number],
): void {
  const c0 = Math.max(0, Math.floor((w.x - ROOM_CLEARANCE - grid.x0) / ROOM_CELL))
  const c1 = Math.min(
    grid.cols - 1,
    Math.ceil((w.x + w.w + ROOM_CLEARANCE - grid.x0) / ROOM_CELL) - 1,
  )
  const r0 = Math.max(0, Math.floor((w.z - ROOM_CLEARANCE - grid.z0) / ROOM_CELL))
  const r1 = Math.min(
    grid.rows - 1,
    Math.ceil((w.z + w.d + ROOM_CLEARANCE - grid.z0) / ROOM_CELL) - 1,
  )
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const cx = grid.x0 + (c + 0.5) * ROOM_CELL
      const cz = grid.z0 + (r + 0.5) * ROOM_CELL
      if (
        cx >= w.x - ROOM_CLEARANCE &&
        cx <= w.x + w.w + ROOM_CLEARANCE &&
        cz >= w.z - ROOM_CLEARANCE &&
        cz <= w.z + w.d + ROOM_CLEARANCE
      ) {
        blocked[r * grid.cols + c] = 1
      }
    }
  }
}

function rasterizeFloorWalls(b: Building, grid: FloorGrid, floorY: number): Uint8Array {
  const blocked = new Uint8Array(grid.n)
  for (const w of b.walls ?? []) {
    const y0 = w.y0 ?? 0
    const y1 = w.y1 ?? b.height
    if (y0 <= floorY + 0.2 && y1 >= floorY + 1) {
      markWallCells(grid, blocked, w)
    }
  }
  return blocked
}

function collectFloorSeeds(b: Building, grid: FloorGrid, floorY: number): Seed[] {
  if (floorY > 0) {
    return (b.stairs ?? []).map((st) => stairPoint(st, true))
  }
  return b.doors.map((d) => {
    const along = d.side === 'n' || d.side === 's'
    let x = b.x + d.at + d.width / 2
    let z = b.z + d.at + d.width / 2
    if (along) {
      z = d.side === 'n' ? grid.z0 + DOOR_SEED_INSET : grid.z1 - DOOR_SEED_INSET
    } else {
      x = d.side === 'w' ? grid.x0 + DOOR_SEED_INSET : grid.x1 - DOOR_SEED_INSET
    }
    return { x, z }
  })
}

function findUnblockedSeedCell(grid: FloorGrid, blocked: Uint8Array, s: Seed): number | null {
  const direct = grid.cell(s.x, s.z)
  if (direct === null || blocked[direct] === 0) {
    return direct
  }
  // A door or stair seed can sit in a jamb: look a little way around it.
  for (let rad = 1; rad <= 5; rad++) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        const q = grid.cell(s.x + dc * ROOM_CELL, s.z + dr * ROOM_CELL)
        if (q !== null && blocked[q] === 0) {
          return q
        }
      }
    }
  }
  return direct
}

function floodGridComponent(grid: FloorGrid, traversable: Uint8Array, start: number): number {
  let visited = 0
  const queue: number[] = [start]
  traversable[start] = 0
  for (const i of queue) {
    visited++
    const c = i % grid.cols
    const r = Math.floor(i / grid.cols)
    for (const [dc, dr] of CARDINAL_STEPS) {
      const nc = c + dc
      const nr = r + dr
      if (nc < 0 || nr < 0 || nc >= grid.cols || nr >= grid.rows) {
        continue
      }
      const q = nr * grid.cols + nc
      if (traversable[q] === 1) {
        traversable[q] = 0
        queue.push(q)
      }
    }
  }
  return visited
}

function floodReachableFloor(
  grid: FloorGrid,
  blocked: Uint8Array,
  seeds: Seed[],
  onBlockedSeed: () => void,
): Uint8Array {
  const unvisited = blocked.map((v) => (v === 0 ? 1 : 0))
  for (const s of seeds) {
    const cellIndex = findUnblockedSeedCell(grid, blocked, s)
    if (cellIndex === null || blocked[cellIndex] === 1) {
      onBlockedSeed()
    } else if (unvisited[cellIndex] === 1) {
      floodGridComponent(grid, unvisited, cellIndex)
    }
  }
  return unvisited.map((v, i) => (blocked[i] === 0 && v === 0 ? 1 : 0))
}

interface FloorAuditContext {
  b: Building
  grid: FloorGrid
  id: string
  flag: RoomAuditFlag
}

function auditFloor(ctx: FloorAuditContext, floorY: number): void {
  const { b, grid, id, flag } = ctx
  const label = floorY > 0 ? 'upper' : 'ground'
  const blocked = rasterizeFloorWalls(b, grid, floorY)
  const seeds = collectFloorSeeds(b, grid, floorY)
  if (seeds.length === 0) {
    flag('error', id, 'room', `${label} floor has no way in`)
    return
  }
  const seen = floodReachableFloor(grid, blocked, seeds, () => {
    flag('error', id, 'room', `${label} floor: a door or stair landing is walled off`)
  })
  if (floorY === 0) {
    for (const st of b.stairs ?? []) {
      const p = stairPoint(st, false)
      const i = grid.cell(p.x, p.z)
      if (i !== null && seen[i] === 0) {
        flag('error', id, 'stair', 'stair foot is walled off from the ground floor')
      }
    }
  }
  // Any decent-sized free area the doors/stairs could not reach is a sealed room.
  const open = seen.map((v, i) => (blocked[i] === 0 && v === 0 ? 1 : 0))
  for (let i = 0; i < grid.n; i++) {
    if (open[i] === 0) {
      continue
    }
    const m2 = floodGridComponent(grid, open, i) * ROOM_CELL * ROOM_CELL
    if (m2 >= ROOM_MIN_AREA) {
      flag('error', id, 'room', `${label} room of ${m2.toFixed(1)} m² is sealed off`)
    }
  }
}

/**
 * Flood each storey's floor and report sealed rooms and walled-off stairs. Walls are the same
 * `b.walls` rects the scene and sim use; the stairwell is a hole in the floor, not a wall, so it
 * connects the strips around it.
 */
export function auditRooms(b: Building, id: string, flag: RoomAuditFlag): void {
  const grid = makeFloorGrid(b)
  const ctx: FloorAuditContext = { b, grid, id, flag }
  auditFloor(ctx, 0)
  if (b.upperFloor && b.upperFloor.length > 0) {
    auditFloor(ctx, UPPER_Y)
  }
}
