import type { MapLayoutDef } from '../types.ts'

export const PATH_CELL = 0.4
export const PATH_MIN_X = -7.4
export const PATH_MIN_Z = -7.0
export const PATH_GRID_W = 38
export const PATH_GRID_H = 35
const PLAYER_PAD = 0.44
const SQRT2 = Math.SQRT2
const INF = Number.POSITIVE_INFINITY

type Point2 = readonly [number, number]

const DIRS: readonly (readonly [number, number, number])[] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
]

function inBox(pt: Point2, center: Point2, half: Point2): boolean {
  return Math.abs(pt[0] - center[0]) < half[0] && Math.abs(pt[1] - center[1]) < half[1]
}

function inCircle(pt: Point2, center: Point2, radius: number): boolean {
  const dx = pt[0] - center[0]
  const dz = pt[1] - center[1]
  return dx * dx + dz * dz < radius * radius
}

/** Returns true when a Caretaker center position at `[x, z]` clears walls and static furniture. */
export function isPointWalkable(
  layout: MapLayoutDef,
  x: number,
  z: number,
  hasGramophone = false,
): boolean {
  if (Math.abs(x) > 7.35 || z < -6.95 || z > 6.75) {
    return false
  }
  const pt: Point2 = [x, z]
  for (const ctr of layout.counters) {
    if (
      inBox(
        pt,
        [ctr.pos[0], ctr.pos[2]],
        [ctr.size[0] * 0.5 + PLAYER_PAD, ctr.size[2] * 0.5 + PLAYER_PAD],
      )
    ) {
      return false
    }
  }
  for (const div of layout.dividers) {
    if (
      inBox(
        pt,
        [div.pos[0], div.pos[2]],
        [div.size[0] * 0.5 + PLAYER_PAD, div.size[2] * 0.5 + PLAYER_PAD],
      )
    ) {
      return false
    }
  }
  // The mantel, its fender and the fire irons.
  if (inBox(pt, [0, -6.95], [1.78 + PLAYER_PAD, 0.5 + PLAYER_PAD])) {
    return false
  }
  if (inCircle(pt, [layout.blessPos[0], layout.blessPos[2]], 0.56 + PLAYER_PAD)) {
    return false
  }
  for (const tbl of layout.tables) {
    if (inCircle(pt, [tbl.pos[0], tbl.pos[2]], 0.88 + PLAYER_PAD)) {
      return false
    }
    const ch: Point2 = [tbl.pos[0] + tbl.chairOffset[0], tbl.pos[2] + tbl.chairOffset[2]]
    if (inCircle(pt, ch, 0.34 + PLAYER_PAD)) {
      return false
    }
  }
  if (
    layout.fountain &&
    inCircle(
      pt,
      [layout.fountain.pos[0], layout.fountain.pos[2]],
      layout.fountain.radius + 0.12 + PLAYER_PAD,
    )
  ) {
    return false
  }
  if (hasGramophone && inCircle(pt, [6.2, 5.2], 0.56 + PLAYER_PAD)) {
    return false
  }
  return true
}

function cellToWorld(gx: number, gz: number): [number, number] {
  return [PATH_MIN_X + (gx + 0.5) * PATH_CELL, PATH_MIN_Z + (gz + 0.5) * PATH_CELL]
}

function worldToCell(x: number, z: number): [number, number] {
  const gx = Math.max(0, Math.min(PATH_GRID_W - 1, Math.floor((x - PATH_MIN_X) / PATH_CELL)))
  const gz = Math.max(0, Math.min(PATH_GRID_H - 1, Math.floor((z - PATH_MIN_Z) / PATH_CELL)))
  return [gx, gz]
}

function buildWalkGrid(layout: MapLayoutDef, hasGramophone: boolean): Uint8Array {
  const grid = new Uint8Array(PATH_GRID_W * PATH_GRID_H)
  for (let gz = 0; gz < PATH_GRID_H; gz++) {
    for (let gx = 0; gx < PATH_GRID_W; gx++) {
      const [wx, wz] = cellToWorld(gx, gz)
      if (isPointWalkable(layout, wx, wz, hasGramophone)) {
        grid[gz * PATH_GRID_W + gx] = 1
      }
    }
  }
  return grid
}

function findRingCell(
  grid: Uint8Array,
  origin: readonly [number, number],
  target: Point2,
  radius: number,
): [number, number] | null {
  let best: [number, number] | null = null
  let bestDistSq = INF
  for (let dz = -radius; dz <= radius; dz++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) !== radius && Math.abs(dz) !== radius) {
        continue
      }
      const nx = origin[0] + dx
      const nz = origin[1] + dz
      if (nx < 0 || nx >= PATH_GRID_W || nz < 0 || nz >= PATH_GRID_H) {
        continue
      }
      if (!grid[nz * PATH_GRID_W + nx]) {
        continue
      }
      const [wx, wz] = cellToWorld(nx, nz)
      const d2 = (wx - target[0]) * (wx - target[0]) + (wz - target[1]) * (wz - target[1])
      if (d2 < bestDistSq) {
        bestDistSq = d2
        best = [nx, nz]
      }
    }
  }
  return best
}

function nearestWalkableCell(
  grid: Uint8Array,
  targetX: number,
  targetZ: number,
): [number, number] | null {
  const origin = worldToCell(targetX, targetZ)
  if (grid[origin[1] * PATH_GRID_W + origin[0]]) {
    return origin
  }
  for (let r = 1; r <= 12; r++) {
    const found = findRingCell(grid, origin, [targetX, targetZ], r)
    if (found) {
      return found
    }
  }
  return null
}

/** Finds the closest walkable stand point to `[x, z]` in room coordinates. */
export function snapWalkablePoint(
  layout: MapLayoutDef,
  x: number,
  z: number,
  hasGramophone = false,
): [number, number] {
  if (isPointWalkable(layout, x, z, hasGramophone)) {
    return [x, z]
  }
  const grid = buildWalkGrid(layout, hasGramophone)
  const cell = nearestWalkableCell(grid, x, z)
  return cell ? cellToWorld(cell[0], cell[1]) : [layout.playerSpawn[0], layout.playerSpawn[2]]
}

/** Checks straight-line walkability sampled every 0.18m so string-pulling never clips corners. */
export function hasLineOfSight(
  layout: MapLayoutDef,
  a: Point2,
  b: Point2,
  hasGramophone = false,
): boolean {
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const dist = Math.hypot(dx, dz)
  const steps = Math.max(1, Math.ceil(dist / 0.18))
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    if (!isPointWalkable(layout, a[0] + dx * t, a[1] + dz * t, hasGramophone)) {
      return false
    }
  }
  return true
}

function octile(ax: number, az: number, bx: number, bz: number): number {
  const dx = Math.abs(ax - bx)
  const dz = Math.abs(az - bz)
  return Math.max(dx, dz) + (SQRT2 - 1) * Math.min(dx, dz)
}

function popLowestF(open: number[], fScore: Float32Array): number | undefined {
  if (open.length === 0) {
    return undefined
  }
  let bestPos = 0
  let bestF = fScore[open[0] ?? 0] ?? INF
  for (let i = 1; i < open.length; i++) {
    const cand = fScore[open[i] ?? 0] ?? INF
    if (cand < bestF) {
      bestF = cand
      bestPos = i
    }
  }
  const chosen = open[bestPos]
  const last = open.pop()
  if (bestPos < open.length && last !== undefined) {
    open[bestPos] = last
  }
  return chosen
}

function searchGrid(grid: Uint8Array, startCell: Point2, goalCell: Point2): Int32Array | null {
  const total = PATH_GRID_W * PATH_GRID_H
  const startIdx = startCell[1] * PATH_GRID_W + startCell[0]
  const goalIdx = goalCell[1] * PATH_GRID_W + goalCell[0]
  const gScore = new Float32Array(total).fill(INF)
  const fScore = new Float32Array(total).fill(INF)
  const cameFrom = new Int32Array(total).fill(-1)
  const closed = new Uint8Array(total)
  const open: number[] = [startIdx]
  gScore[startIdx] = 0
  fScore[startIdx] = octile(startCell[0], startCell[1], goalCell[0], goalCell[1])

  while (open.length > 0) {
    const current = popLowestF(open, fScore)
    if (current === undefined) {
      break
    }
    if (current === goalIdx) {
      return cameFrom
    }
    if (closed[current]) {
      continue
    }
    closed[current] = 1
    expandNeighbors(grid, current, goalCell, { gScore, fScore, cameFrom, closed, open })
  }
  return null
}

function expandNeighbors(
  grid: Uint8Array,
  current: number,
  goalCell: Point2,
  state: {
    gScore: Float32Array
    fScore: Float32Array
    cameFrom: Int32Array
    closed: Uint8Array
    open: number[]
  },
): void {
  const cx = current % PATH_GRID_W
  const cz = (current - cx) / PATH_GRID_W
  const curG = state.gScore[current] ?? INF
  for (const [dx, dz, cost] of DIRS) {
    const nx = cx + dx
    const nz = cz + dz
    if (nx < 0 || nx >= PATH_GRID_W || nz < 0 || nz >= PATH_GRID_H) {
      continue
    }
    const nextIdx = nz * PATH_GRID_W + nx
    if (state.closed[nextIdx] || !grid[nextIdx]) {
      continue
    }
    if (dx !== 0 && dz !== 0 && !(grid[cz * PATH_GRID_W + nx] && grid[nz * PATH_GRID_W + cx])) {
      continue
    }
    const tentative = curG + cost
    if (tentative < (state.gScore[nextIdx] ?? INF)) {
      state.cameFrom[nextIdx] = current
      state.gScore[nextIdx] = tentative
      state.fScore[nextIdx] = tentative + octile(nx, nz, goalCell[0], goalCell[1])
      state.open.push(nextIdx)
    }
  }
}

function reconstructPulledPath(params: {
  layout: MapLayoutDef
  start: Point2
  goal: [number, number]
  cameFrom: Int32Array
  indices: readonly [number, number]
  hasGramophone: boolean
}): [number, number][] {
  const { layout, start, goal, cameFrom, indices, hasGramophone } = params
  const [startIdx, goalIdx] = indices
  const rawPoints: [number, number][] = []
  let cur = goalIdx
  while (cur !== -1 && cur !== startIdx) {
    const gx = cur % PATH_GRID_W
    const gz = (cur - gx) / PATH_GRID_W
    rawPoints.push(cellToWorld(gx, gz))
    cur = cameFrom[cur] ?? -1
  }
  rawPoints.reverse()
  if (rawPoints.length > 0) {
    rawPoints[rawPoints.length - 1] = goal
  } else {
    rawPoints.push(goal)
  }

  const pulled: [number, number][] = []
  let anchor: Point2 = start
  let i = 0
  while (i < rawPoints.length) {
    let furthest = i
    for (let j = i + 1; j < rawPoints.length; j++) {
      const cand = rawPoints[j]
      if (cand && hasLineOfSight(layout, anchor, cand, hasGramophone)) {
        furthest = j
      }
    }
    const nextPt = rawPoints[furthest]
    if (!nextPt) {
      break
    }
    pulled.push(nextPt)
    anchor = nextPt
    i = furthest + 1
  }
  return pulled
}

/** Computes a string-pulled 8-directional A* floor path from `start` toward `goal`. */
export function findFloorPath(
  layout: MapLayoutDef,
  start: Point2,
  goal: Point2,
  hasGramophone = false,
): [number, number][] {
  const snappedGoal = snapWalkablePoint(layout, goal[0], goal[1], hasGramophone)
  if (Math.hypot(snappedGoal[0] - start[0], snappedGoal[1] - start[1]) < 0.15) {
    return []
  }
  if (
    isPointWalkable(layout, start[0], start[1], hasGramophone) &&
    hasLineOfSight(layout, start, snappedGoal, hasGramophone)
  ) {
    return [snappedGoal]
  }

  const grid = buildWalkGrid(layout, hasGramophone)
  const startCell = nearestWalkableCell(grid, start[0], start[1])
  const goalCell = nearestWalkableCell(grid, snappedGoal[0], snappedGoal[1])
  if (!(startCell && goalCell)) {
    return []
  }
  const startIdx = startCell[1] * PATH_GRID_W + startCell[0]
  const goalIdx = goalCell[1] * PATH_GRID_W + goalCell[0]
  if (startIdx === goalIdx) {
    return [snappedGoal]
  }
  const cameFrom = searchGrid(grid, startCell, goalCell)
  if (!cameFrom) {
    return []
  }
  return reconstructPulledPath({
    layout,
    start,
    goal: snappedGoal,
    cameFrom,
    indices: [startIdx, goalIdx],
    hasGramophone,
  })
}
