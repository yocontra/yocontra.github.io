/**
 * The way to the bank while you carry money. A walking-distance field is flooded once over the
 * town's movement grid from every bank window, so the marker never points you into a wall: it sits
 * on the bank window when you can walk straight to it, otherwise on the furthest point down the
 * path you can walk to in a straight line (a door, a corner), eased so it glides rather than hops.
 * It reads "BANK" and the walking distance in metres, and pulses once you carry $300 or more
 * (the Most Wanted line). Off screen it rides the edge as a gold chevron. All views.
 *
 * The windows come from the layout (`bankWindows()`), so the arrow follows any re-layout.
 */
import type { CameraComponent } from 'playcanvas'
import { MOST_WANTED_MIN } from '../sim/constants.ts'
import { BANK_WINDOWS, BLOCK_MOVE, type Grid, rayGrid, TOWN, type Zone } from '../sim/layout.ts'
import { MinHeap } from './min-heap.ts'
import { type ScreenPoint, toScreen, type WorldPoint } from './screen.ts'

export interface BankWindow {
  id: string
  x: number
  z: number
}

/** The bank windows, from the layout (`BANK_WINDOWS`), so the guide follows any re-layout. */
export function bankWindows(windows: readonly Zone[] = BANK_WINDOWS): BankWindow[] {
  return windows.map((z) => ({ id: z.id, x: z.x, z: z.z }))
}

/**
 * The first-bank objective is on (see `objectives.ts`): the marker pulses for any carry, not just
 * the Most Wanted line, so the way to your first deposit can't be missed.
 */
let urgent = false

export function setGuideUrgent(on: boolean): void {
  urgent = on
}

/** Inside the threat arrows' ring (26 px), so the bank chevron never hides among them. */
const INSET = 52
/** How far down the path (cells) to look for a straight-line waypoint. */
const LOOKAHEAD = 40
const NEIGHBOURS: readonly (readonly [number, number, number])[] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
]

function canStep(
  grid: Grid,
  from: { c: number; r: number },
  to: { c: number; r: number },
): boolean {
  const { cells, n } = grid
  if ((cells[to.r * n + to.c] ?? 0) & BLOCK_MOVE) {
    return false
  }
  if (from.c === to.c || from.r === to.r) {
    return true
  }
  // A diagonal needs both adjacent cells clear of walls.
  const adjacent = (cells[from.r * n + to.c] ?? 0) | (cells[to.r * n + from.c] ?? 0)
  return (adjacent & BLOCK_MOVE) === 0
}

function relax(
  grid: Grid,
  dist: Float64Array,
  heap: MinHeap,
  cell: { i: number; d: number },
): void {
  const { i, d } = cell
  const n = grid.n
  const c = i % n
  const r = (i - c) / n
  for (const [dc, dr, w] of NEIGHBOURS) {
    const cc = c + dc
    const rr = r + dr
    if (cc < 0 || rr < 0 || cc >= n || rr >= n || !canStep(grid, { c, r }, { c: cc, r: rr })) {
      continue
    }
    const j = rr * n + cc
    const nd = d + w * grid.cell
    if (nd < (dist[j] ?? 0)) {
      dist[j] = nd
      heap.push(j, nd)
    }
  }
}

function propagate(grid: Grid, dist: Float64Array, heap: MinHeap): void {
  while (heap.size > 0) {
    const [i, d] = heap.pop()
    if (d <= (dist[i] ?? 0)) {
      relax(grid, dist, heap, { i, d })
    }
  }
}

/** Walking distance (m) from every cell to the nearest window, Infinity where unreachable. */
export function flood(grid: Grid, targets: readonly BankWindow[]): Float64Array {
  const n = grid.n
  const dist = new Float64Array(n * n).fill(Number.POSITIVE_INFINITY)
  const heap = new MinHeap()
  for (const t of targets) {
    const c = Math.floor(t.x / grid.cell)
    const r = Math.floor(t.z / grid.cell)
    if (c >= 0 && r >= 0 && c < n && r < n) {
      dist[r * n + c] = 0
      heap.push(r * n + c, 0)
    }
  }
  propagate(grid, dist, heap)
  return dist
}

function authoredBankGrid(grid: Grid): boolean {
  // Prop layout rebuilds replace cover but retain these authored sources.
  const layout = grid.layout
  return (
    layout?.version === TOWN.version &&
    layout.buildings === TOWN.buildings &&
    layout.zones === TOWN.zones &&
    layout.creek === TOWN.creek
  )
}

function repairOpenings(previous: Grid, grid: Grid, dist: Float64Array): boolean {
  const { n, cells } = grid
  if (
    previous.n !== n ||
    previous.cell !== grid.cell ||
    previous.size !== grid.size ||
    cells.length !== n * n ||
    previous.cells.length !== cells.length ||
    dist.length !== cells.length ||
    !authoredBankGrid(previous) ||
    !authoredBankGrid(grid)
  ) {
    return false
  }

  const opened: number[] = []
  for (let i = 0; i < cells.length; i++) {
    const current = cells[i] ?? 0
    const before = previous.cells[i] ?? 0
    if (!((current ^ before) & BLOCK_MOVE)) {
      continue
    }
    if (current & BLOCK_MOVE) {
      return false
    }
    opened.push(i)
  }
  if (opened.length === 0) {
    return true
  }

  const heap = new MinHeap()
  for (const i of opened) {
    const c = i % n
    const r = (i - c) / n
    // New cardinal and diagonal edges all start in this 3×3 neighbourhood.
    for (let row = Math.max(0, r - 1); row <= Math.min(n - 1, r + 1); row++) {
      for (let column = Math.max(0, c - 1); column <= Math.min(n - 1, c + 1); column++) {
        const source = row * n + column
        const distance = dist[source] ?? Number.POSITIVE_INFINITY
        if (Number.isFinite(distance)) {
          relax(grid, dist, heap, { i: source, d: distance })
        }
      }
    }
  }
  propagate(grid, dist, heap)
  return true
}

export interface BankGuideState {
  x: number
  z: number
  carried: number
  alive: boolean
  inZone: boolean
}

export class BankGuide {
  private grid: Grid
  private readonly windows: BankWindow[]
  private field: Float64Array | null = null
  private readonly marker: HTMLElement
  private readonly label: HTMLElement
  private readonly dist: HTMLElement
  private readonly chevron: HTMLElement
  private readonly sp: ScreenPoint = { x: 0, y: 0, on: false, angle: 0 }
  private readonly worldAt: WorldPoint = { x: 0, y: 2.1, z: 0 }
  /** The eased world point the marker sits on. */
  private readonly at: { x: number; z: number; has: boolean } = { x: 0, z: 0, has: false }
  private shown: boolean
  private lastText = ''
  /** Walking metres to the nearest window last frame (for the onboarding hint), or −1. */
  metres = -1

  constructor(parent: HTMLElement, grid: Grid, windows: readonly Zone[] = BANK_WINDOWS) {
    this.shown = false
    this.grid = grid
    this.windows = bankWindows(windows)
    const layer = document.createElement('div')
    layer.className = 'fr-guide'
    this.marker = document.createElement('div')
    this.marker.className = 'fr-guide-mark'
    const pin = document.createElement('div')
    pin.className = 'fr-guide-pin'
    pin.textContent = '$'
    this.label = document.createElement('div')
    this.label.className = 'fr-guide-label'
    this.label.textContent = 'Bank'
    this.dist = document.createElement('div')
    this.dist.className = 'fr-guide-dist'
    this.marker.append(pin, this.label, this.dist)
    this.chevron = document.createElement('div')
    this.chevron.className = 'fr-guide-chevron'
    layer.append(this.marker, this.chevron)
    this.marker.hidden = true
    this.chevron.hidden = true
    parent.append(layer)
    this.prepare()
  }

  /** The room replaced its derived cover grid; retire only this guide's cached route. */
  setGrid(grid: Grid): void {
    if (grid === this.grid) {
      return
    }
    const previous = this.grid
    this.grid = grid
    this.at.has = false
    this.wpAge = 0
    if (this.field && !repairOpenings(previous, grid, this.field)) {
      this.field = flood(grid, this.windows)
    }
  }

  /** Build the walking-distance field before the first HUD update. */
  private prepare(): void {
    this.field ??= flood(this.grid, this.windows)
  }

  /** The nearest window by walking distance from (x, z), or null. */
  nearest(x: number, z: number): BankWindow | null {
    let best: BankWindow | null = null
    let bestD = Number.POSITIVE_INFINITY
    for (const w of this.windows) {
      const d = Math.hypot(w.x - x, w.z - z)
      if (d < bestD) {
        bestD = d
        best = w
      }
    }
    return best
  }

  /** Walking metres from (x, z) to the nearest window (straight-line if the field isn't ready). */
  walk(x: number, z: number): number {
    const f = this.field
    const g = this.grid
    const i = Math.floor(z / g.cell) * g.n + Math.floor(x / g.cell)
    const d = f?.[i]
    if (d !== undefined && Number.isFinite(d)) {
      return d
    }
    const w = this.nearest(x, z)
    return w ? Math.hypot(w.x - x, w.z - z) : -1
  }

  /** Where to walk next: the window if it's in a straight line, else the furthest such point down the path. */
  waypoint(x: number, z: number, out: { x: number; z: number }): { x: number; z: number } {
    const w = this.nearest(x, z)
    const f = this.field
    if (w && this.straight(x, z, w.x, w.z)) {
      out.x = w.x
      out.z = w.z
      return out
    }
    const g = this.grid
    const n = g.n
    let c = Math.floor(x / g.cell)
    let r = Math.floor(z / g.cell)
    out.x = w?.x ?? x
    out.z = w?.z ?? z
    if (!f) {
      return out
    }
    let best: { x: number; z: number } | null = null
    for (let step = 0; step < LOOKAHEAD; step++) {
      const here = f[r * n + c] ?? Number.POSITIVE_INFINITY
      if (here === 0) {
        break
      }
      let bc = c
      let br = r
      let bd = here
      for (const [dc, dr] of NEIGHBOURS) {
        const cc = c + dc
        const rr = r + dr
        if (cc < 0 || rr < 0 || cc >= n || rr >= n || !canStep(g, { c, r }, { c: cc, r: rr })) {
          continue
        }
        const d = f[rr * n + cc] ?? Number.POSITIVE_INFINITY
        if (d < bd) {
          bd = d
          bc = cc
          br = rr
        }
      }
      if (bc === c && br === r) {
        break
      }
      c = bc
      r = br
      const px = (c + 0.5) * g.cell
      const pz = (r + 0.5) * g.cell
      if (this.straight(x, z, px, pz)) {
        best = { x: px, z: pz }
      }
    }
    if (best) {
      out.x = best.x
      out.z = best.z
    }
    return out
  }

  private straight(ax: number, az: number, bx: number, bz: number): boolean {
    const dx = bx - ax
    const dz = bz - az
    const d = Math.hypot(dx, dz)
    if (d < 0.01) {
      return true
    }
    return (
      rayGrid(this.grid, { ox: ax, oz: az, dx: dx / d, dz: dz / d, maxDist: d }, BLOCK_MOVE) >= d
    )
  }

  private readonly wp = { x: 0, z: 0 }
  private wpAge = 0

  /**
   * Per frame. `carried` 0 (or dead) hides it. `inZone` (standing at a window) hides the marker:
   * the bank prompt takes over there.
   */
  update(cam: CameraComponent, state: BankGuideState, dt: number): void {
    const { x, z, carried, alive, inZone } = state
    const show = alive && carried > 0 && !inZone
    this.metres = alive && carried > 0 ? this.walk(x, z) : -1
    if (!show) {
      if (this.shown) {
        this.marker.hidden = true
        this.chevron.hidden = true
        this.shown = false
      }
      this.at.has = false
      return
    }
    this.shown = true
    // the path walk is a few hundred grid reads: ten times a second is plenty for a glide
    this.wpAge += dt
    if (this.wpAge >= 0.1 || !this.at.has) {
      this.wpAge = 0
      this.waypoint(x, z, this.wp)
    }
    const wp = this.wp
    if (this.at.has) {
      const k = 1 - Math.exp(-dt * 6)
      this.at.x += (wp.x - this.at.x) * k
      this.at.z += (wp.z - this.at.z) * k
    } else {
      this.at.x = wp.x
      this.at.z = wp.z
      this.at.has = true
    }
    this.worldAt.x = this.at.x
    this.worldAt.z = this.at.z
    const sp = toScreen(cam, this.worldAt, INSET, this.sp)
    const m = Math.max(0, Math.round(this.metres))
    const text = `${m} m`
    if (text !== this.lastText) {
      this.lastText = text
      this.dist.textContent = text
    }
    const big = carried >= MOST_WANTED_MIN || urgent
    this.marker.classList.toggle('big', big)
    this.chevron.classList.toggle('big', big)
    if (sp.on) {
      this.marker.hidden = false
      this.chevron.hidden = true
      this.marker.style.transform = `translate(${sp.x}px, ${sp.y}px)`
    } else {
      // off screen: the tag rides the edge with the chevron pointing on
      this.marker.hidden = false
      this.chevron.hidden = false
      const ix = sp.x - Math.cos(sp.angle) * 34
      const iy = sp.y - Math.sin(sp.angle) * 34
      this.marker.style.transform = `translate(${ix}px, ${iy}px)`
      this.chevron.style.transform = `translate(${sp.x}px, ${sp.y}px) rotate(${sp.angle}rad)`
    }
  }

  destroy(): void {
    this.marker.parentElement?.remove()
  }

  /** Dev and onboarding: the marker's state. */
  get state(): { shown: boolean; onScreen: boolean; metres: number } {
    return {
      shown: this.shown,
      onScreen: this.shown && this.chevron.hidden === true,
      metres: this.metres,
    }
  }
}
