import { buildingSideRect as sideWallRect, townWindows, windowPane } from './building-rules.ts'
import { shapedCover } from './cover-shape.ts'
import type {
  Building,
  Cover,
  Grid,
  Rect,
  Stair,
  Surface,
  TownLayout,
  WindowHole,
} from './layout.ts'
import { buildingWallsImpl } from './layout-walls.ts'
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
const BLOCK_VAULT = 8
const WALL = BLOCK_MOVE | BLOCK_SHOT | BLOCK_SIGHT
const WALL_THICKNESS = 0.5
const EPS = 1e-6

interface SurfaceSpec {
  bottom: number
  top: number
  kind: Surface['kind']
  heightAt?: (x: number, z: number) => number
  slope?: number
}

const surface = (r: Rect, spec: SurfaceSpec): Surface => ({ ...r, ...spec })

function visitCells(grid: Grid, r: Rect, fn: (index: number) => void): void {
  if (r.w <= 0 || r.d <= 0) {
    return
  }
  const c0 = Math.max(0, Math.floor((r.x + EPS) / grid.cell))
  const c1 = Math.min(grid.n - 1, Math.ceil((r.x + r.w - EPS) / grid.cell) - 1)
  const r0 = Math.max(0, Math.floor((r.z + EPS) / grid.cell))
  const r1 = Math.min(grid.n - 1, Math.ceil((r.z + r.d - EPS) / grid.cell) - 1)
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      fn(row * grid.n + col)
    }
  }
}

function fill(grid: Grid, r: Rect, flags: number): void {
  visitCells(grid, r, (i) => {
    grid.cells[i] = (grid.cells[i] ?? 0) | flags
  })
}

/** Clear flags from every cell a rect covers. */
function clearFlags(grid: Grid, r: Rect, flags: number): void {
  visitCells(grid, r, (i) => {
    grid.cells[i] = (grid.cells[i] ?? 0) & ~flags
  })
}

/** Set the top of the base solid in every cell a rect covers. */
function fillTop(grid: Grid, r: Rect, top: number): void {
  visitCells(grid, r, (i) => {
    if (top > (grid.tops[i] ?? 0)) {
      grid.tops[i] = top
    }
  })
}

/** Mark every cell a rect covers as standable. */
function fillStandable(grid: Grid, r: Rect): void {
  visitCells(grid, r, (i) => {
    grid.standable[i] = 1
  })
}

function stairHeightAt(st: Stair, along: number): (x: number, z: number) => number {
  const span = Math.max(1e-6, along)
  return (x: number, z: number): number => {
    let t: number
    switch (st.dir) {
      case 'n':
        t = (st.z + st.d - z) / span
        break
      case 's':
        t = (z - st.z) / span
        break
      case 'w':
        t = (st.x + st.w - x) / span
        break
      default:
        t = (x - st.x) / span
        break
    }
    return st.fromY + (st.toY - st.fromY) * Math.max(0, Math.min(1, t))
  }
}

function addBuilding(grid: Grid, layout: TownLayout, b: Building): void {
  for (const r of buildingWallsImpl(b)) {
    fill(grid, r, WALL)
    fillTop(grid, r, b.height)
  }
  // Real windows: movement still blocks on the wall cells; 3D rays pass through the opening
  // (see `windowHoles`), and sight ignores the pane. Glass below/above stays solid.
  if (b.hollow) {
    for (const w of b.windows ?? []) {
      clearFlags(grid, sideWallRect(b, w.side, w.at, w.at + w.width), BLOCK_SHOT | BLOCK_SIGHT)
    }
  }
  // Upper-floor walls are solid only above the ground floor.
  for (const w of b.walls ?? []) {
    if ((w.y0 ?? 0) > 0.01) {
      grid.overheads.push(surface(w, { bottom: w.y0 ?? 0, top: w.y1 ?? b.height, kind: 'rail' }))
    }
  }
  // Porch roofs are thin slabs: walk under them, stand on them.
  if (PORCHED.has(b.kind)) {
    const strip = sideStrip(b, frontOf(b, layout), PORCH_DEPTH)
    grid.decks.push(surface(strip, { bottom: 0, top: 0.06, kind: 'solid' }))
    grid.overheads.push(
      surface(strip, {
        bottom: PORCH_ROOF - PORCH_ROOF_T / 2,
        top: PORCH_ROOF + PORCH_ROOF_T / 2,
        kind: 'overhead',
      }),
    )
  } else if (b.kind === 'depot') {
    const strip = sideStrip(b, frontOf(b, layout), PLATFORM_DEPTH)
    grid.decks.push(surface(strip, { bottom: 0, top: 0.06, kind: 'solid' }))
  }
  for (const f of b.upperFloor ?? []) {
    grid.overheads.push(surface(f, { bottom: f.y - UPPER_FLOOR_T, top: f.y, kind: 'overhead' }))
  }
  for (const st of b.stairs ?? []) {
    const along = st.dir === 'n' || st.dir === 's' ? st.d : st.w
    grid.stairs.push(
      surface(st, {
        bottom: st.fromY,
        top: st.toY,
        kind: 'stair',
        heightAt: stairHeightAt(st, along),
        slope: Math.abs(st.toY - st.fromY) / Math.max(1e-6, along),
      }),
    )
  }
  if (b.roof) {
    const pad = b.roof.overhang
    const r = { x: b.x - pad, z: b.z - pad, w: b.w + pad * 2, d: b.d + pad * 2 }
    grid.roofs.push(
      surface(r, {
        bottom: b.height,
        top: b.height + b.roof.rise,
        kind: 'roof',
        heightAt: (x, z) => roofHeightAt(b, x, z),
        slope: roofSlopeAt(b),
      }),
    )
  }
}

function addSingleCover(grid: Grid, c: Cover): void {
  const top = c.top ?? c.vaultHeight ?? (c.low ? 1 : 3)
  if ((c.y0 ?? 0) > 0.01) {
    // Upper-floor furniture: a solid span above the ground floor, not a base solid.
    grid.overheads.push(surface(c, { bottom: c.y0 ?? 0, top, kind: 'solid' }))
    return
  }
  if (c.vaultHeight === undefined) {
    fill(grid, c, c.low ? BLOCK_MOVE | BLOCK_SHOT : WALL)
  }
  const shape = shapedCover(c)
  if (shape) {
    grid.shaped.push(shape)
    const c0 = Math.max(0, Math.floor(c.x / grid.cell))
    const c1 = Math.min(grid.n - 1, Math.ceil((c.x + c.w) / grid.cell) - 1)
    const r0 = Math.max(0, Math.floor(c.z / grid.cell))
    const r1 = Math.min(grid.n - 1, Math.ceil((c.z + c.d) / grid.cell) - 1)
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const i = row * grid.n + col
        grid.shapeCells[i] = [...(grid.shapeCells[i] ?? []), shape]
      }
    }
  } else {
    fillTop(grid, c, top)
  }
  if (c.standable) {
    fillStandable(grid, c)
  }
}

function addVaultableCover(grid: Grid, layout: TownLayout): void {
  // Vaultable cover last, so a cell it shares with anything solid stays solid.
  const solid = grid.cells.slice()
  for (const c of layout.cover) {
    if (c.vaultHeight !== undefined && (c.y0 ?? 0) <= 0.01) {
      fill(grid, c, BLOCK_MOVE | BLOCK_SHOT | BLOCK_VAULT)
    }
  }
  for (const [i, before] of solid.entries()) {
    if (before & BLOCK_MOVE) {
      grid.cells[i] = (grid.cells[i] ?? 0) & ~BLOCK_VAULT
    }
  }
}

function holeBounds(grid: Grid, h: WindowHole): [number, number, number, number] {
  return [
    Math.max(0, Math.floor((h.x + EPS) / grid.cell)),
    Math.min(grid.n - 1, Math.ceil((h.x + h.w - EPS) / grid.cell) - 1),
    Math.max(0, Math.floor((h.z + EPS) / grid.cell)),
    Math.min(grid.n - 1, Math.ceil((h.z + h.d - EPS) / grid.cell) - 1),
  ]
}

/**
 * Bucket every hollow window opening by grid cell, so a 3D ray finds the hole it is passing
 * through with one lookup. Openings only affect ray tests: the wall cells stay solid for movement.
 */
function indexWindowHoles(grid: Grid, layout: TownLayout): void {
  const holes: WindowHole[] = []
  for (const b of layout.buildings) {
    if (!b.hollow) {
      continue
    }
    for (const w of b.windows ?? []) {
      holes.push({
        ...sideWallRect(b, w.side, w.at, w.at + w.width),
        y0: w.sill,
        y1: w.top,
      })
    }
  }
  grid.windowHoles = holes
  const n = grid.n
  const starts = new Int32Array(n * n + 1)
  for (const h of holes) {
    const [c0, c1, r0, r1] = holeBounds(grid, h)
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const ci = row * n + col + 1
        starts[ci] = (starts[ci] ?? 0) + 1
      }
    }
  }
  for (let i = 1; i < starts.length; i++) {
    starts[i] = (starts[i] ?? 0) + (starts[i - 1] ?? 0)
  }
  const refs = new Int32Array(starts[n * n] ?? 0)
  const cursor = starts.slice(0, n * n)
  for (const [k, h] of holes.entries()) {
    const [c0, c1, r0, r1] = holeBounds(grid, h)
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const slot = row * n + col
        refs[cursor[slot] ?? 0] = k
        cursor[slot] = (cursor[slot] ?? 0) + 1
      }
    }
  }
  grid.holeStarts = starts
  grid.holeRefs = refs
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
    shapeCells: new Array(n * n),
    shaped: [],
    standable: new Uint8Array(n * n),
    overheads: [],
    stairs: [],
    roofs: [],
    decks: [],
    glass: [],
    windowHoles: [],
    holeStarts: new Int32Array(n * n + 1),
    holeRefs: new Int32Array(0),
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
  // Map border, and the steep ground north of the creek bed.
  const borders: Rect[] = [
    { x: 0, z: 0, w: s, d: Math.max(layout.cell, layout.creek.z) },
    { x: 0, z: s - layout.cell, w: s, d: layout.cell },
    { x: 0, z: 0, w: layout.cell, d: s },
    { x: s - layout.cell, z: 0, w: layout.cell, d: s },
  ]
  for (const r of borders) {
    fill(grid, r, WALL)
    fillTop(grid, r, 12)
  }
  for (const bankEdge of layout.creek.banks) {
    fill(grid, bankEdge, BLOCK_MOVE)
  }
  for (const b of layout.buildings) {
    addBuilding(grid, layout, b)
  }
  // The four porch catwalks sit a couple of centimetres above the porch roof.
  for (const w of layout.catwalks ?? []) {
    grid.overheads.push(surface(w, { bottom: w.height - 0.02, top: w.height, kind: 'overhead' }))
  }
  for (const c of layout.cover) {
    addSingleCover(grid, c)
  }
  addVaultableCover(grid, layout)
  for (const { b, w, index } of townWindows(layout)) {
    grid.glass.push({ index, ...windowPane(b, w) })
  }
  indexWindowHoles(grid, layout)
  return grid
}
