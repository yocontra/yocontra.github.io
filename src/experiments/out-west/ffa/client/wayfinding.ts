import { type CameraComponent, Vec3 } from 'playcanvas'
import { el } from '../../ui/sheet.ts'
import { MOST_WANTED_MIN } from '../sim/constants.ts'
import {
  BANK_WINDOWS,
  BLOCK_MOVE,
  type Grid,
  hasLineOfSight,
  TOWN,
  type Zone,
} from '../sim/layout.ts'
export interface BankWindow {
  id: string
  x: number
  z: number
}
export interface BankGuideState {
  x: number
  z: number
  carried: number
  alive: boolean
  inZone: boolean
}
export const bankWindows = (windows: readonly Zone[] = BANK_WINDOWS): BankWindow[] =>
  windows.map((z) => ({ id: z.id, x: z.x, z: z.z }))
let urgent = false
export function setGuideUrgent(on: boolean): void {
  urgent = on
}
const INSET = 52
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
function createHeap() {
  const ids: number[] = []
  const pri: number[] = []
  return {
    get size() {
      return ids.length
    },
    push(id: number, p: number) {
      let i = ids.length
      ids.push(id)
      pri.push(p)
      while (i > 0) {
        const parent = (i - 1) >> 1
        if ((pri[parent] ?? 0) <= p) {
          break
        }
        ids[i] = ids[parent] ?? 0
        pri[i] = pri[parent] ?? 0
        i = parent
      }
      ids[i] = id
      pri[i] = p
    },
    pop(): [number, number] {
      const top: [number, number] = [ids[0] ?? 0, pri[0] ?? 0]
      const lastId = ids.pop() ?? 0
      const lastP = pri.pop() ?? 0
      const n = ids.length
      if (n === 0) {
        return top
      }
      let i = 0
      for (;;) {
        const l = i * 2 + 1
        if (l >= n) {
          break
        }
        const r = l + 1
        const c = r < n && (pri[r] ?? 0) < (pri[l] ?? 0) ? r : l
        if ((pri[c] ?? 0) >= lastP) {
          break
        }
        ids[i] = ids[c] ?? 0
        pri[i] = pri[c] ?? 0
        i = c
      }
      ids[i] = lastId
      pri[i] = lastP
      return top
    },
  }
}
const canStep = (
  grid: Grid,
  from: { c: number; r: number },
  to: { c: number; r: number },
): boolean => {
  const { cells, n } = grid
  if ((cells[to.r * n + to.c] ?? 0) & BLOCK_MOVE) {
    return false
  }
  if (from.c === to.c || from.r === to.r) {
    return true
  }
  return (((cells[from.r * n + to.c] ?? 0) | (cells[to.r * n + from.c] ?? 0)) & BLOCK_MOVE) === 0
}
function forEachStep(
  grid: Grid,
  c: number,
  r: number,
  fn: (cc: number, rr: number, w: number) => void,
): void {
  const { n } = grid
  for (const [dc, dr, w] of NEIGHBOURS) {
    const cc = c + dc
    const rr = r + dr
    if (cc >= 0 && rr >= 0 && cc < n && rr < n && canStep(grid, { c, r }, { c: cc, r: rr })) {
      fn(cc, rr, w)
    }
  }
}
function relax(
  grid: Grid,
  dist: Float64Array,
  heap: ReturnType<typeof createHeap>,
  cell: { i: number; d: number },
): void {
  const { n } = grid
  const c = cell.i % n
  forEachStep(grid, c, (cell.i - c) / n, (cc, rr, w) => {
    const j = rr * n + cc
    const nd = cell.d + w * grid.cell
    if (nd < (dist[j] ?? 0)) {
      dist[j] = nd
      heap.push(j, nd)
    }
  })
}
function propagate(grid: Grid, dist: Float64Array, heap: ReturnType<typeof createHeap>): void {
  while (heap.size > 0) {
    const [i, d] = heap.pop()
    if (d <= (dist[i] ?? 0)) {
      relax(grid, dist, heap, { i, d })
    }
  }
}
export function flood(grid: Grid, targets: readonly BankWindow[]): Float64Array {
  const { n } = grid
  const dist = new Float64Array(n * n).fill(Number.POSITIVE_INFINITY)
  const heap = createHeap()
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
  const { layout } = grid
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
    if ((current ^ before) & BLOCK_MOVE) {
      if (current & BLOCK_MOVE) {
        return false
      }
      opened.push(i)
    }
  }
  if (opened.length === 0) {
    return true
  }
  const heap = createHeap()
  for (const i of opened) {
    const c = i % n
    const r = (i - c) / n
    for (let row = Math.max(0, r - 1); row <= Math.min(n - 1, r + 1); row++) {
      for (let col = Math.max(0, c - 1); col <= Math.min(n - 1, c + 1); col++) {
        const source = row * n + col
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
const sv = new Vec3()
const sw = new Vec3()
const sd = new Vec3()
function toScreen(
  cam: CameraComponent,
  point: { x: number; y: number; z: number },
  out: { x: number; y: number; on: boolean; angle: number },
) {
  const { width: w, height: h } = cam.system.app.graphicsDevice.clientRect
  sw.set(point.x, point.y, point.z)
  sd.sub2(sw, cam.entity.getPosition())
  const behind = sd.dot(cam.entity.forward) < cam.nearClip
  cam.worldToScreen(sw, sv)
  let ox = sv.x - w / 2
  let oy = sv.y - h / 2
  if (behind) {
    ox = -ox
    oy = -oy
    if (Math.abs(ox) + Math.abs(oy) < 0.001) {
      oy = h
    }
    const scale = Math.max(w / Math.max(Math.abs(ox), 0.001), h / Math.max(Math.abs(oy), 0.001))
    ox *= scale
    oy *= scale
  }
  const hx = w / 2 - INSET
  const hy = h / 2 - INSET
  out.angle = Math.atan2(oy, ox)
  if (!behind && Math.abs(ox) <= hx && Math.abs(oy) <= hy) {
    out.x = w / 2 + ox
    out.y = h / 2 + oy
    out.on = true
    return out
  }
  const k = Math.min(hx / Math.max(1e-6, Math.abs(ox)), hy / Math.max(1e-6, Math.abs(oy)))
  out.x = w / 2 + ox * k
  out.y = h / 2 + oy * k
  out.on = false
  return out
}

export class BankGuide {
  private grid: Grid
  private readonly windows: BankWindow[]
  private field: Float64Array | null = null
  private readonly marker: HTMLElement
  private readonly dist: HTMLElement
  private readonly chevron: HTMLElement
  private readonly sp = { x: 0, y: 0, on: false, angle: 0 }
  private readonly worldAt = { x: 0, y: 2.1, z: 0 }
  private readonly at = { x: 0, z: 0, has: false as boolean }
  private shown = false as boolean
  private lastText = ''
  private readonly wp = { x: 0, z: 0 }
  private wpAge = 0
  metres = -1
  constructor(parent: HTMLElement, grid: Grid, windows: readonly Zone[] = BANK_WINDOWS) {
    this.grid = grid
    this.windows = bankWindows(windows)
    const layer = el('div', 'fr-guide', parent)
    this.marker = el('div', 'fr-guide-mark', layer)
    el('div', 'fr-guide-pin', this.marker, '$')
    el('div', 'fr-guide-label', this.marker, 'Bank')
    this.dist = el('div', 'fr-guide-dist', this.marker)
    this.chevron = el('div', 'fr-guide-chevron', layer)
    this.marker.hidden = true
    this.chevron.hidden = true
    this.field ??= flood(this.grid, this.windows)
  }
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
  walk(x: number, z: number): number {
    const i = Math.floor(z / this.grid.cell) * this.grid.n + Math.floor(x / this.grid.cell)
    const d = this.field?.[i]
    if (d !== undefined && Number.isFinite(d)) {
      return d
    }
    const w = this.nearest(x, z)
    return w ? Math.hypot(w.x - x, w.z - z) : -1
  }
  waypoint(x: number, z: number, out: { x: number; z: number }): { x: number; z: number } {
    const w = this.nearest(x, z)
    if (w && hasLineOfSight(this.grid, { x, z }, w, BLOCK_MOVE)) {
      out.x = w.x
      out.z = w.z
      return out
    }
    const g = this.grid
    let c = Math.floor(x / g.cell)
    let r = Math.floor(z / g.cell)
    out.x = w?.x ?? x
    out.z = w?.z ?? z
    const field = this.field
    if (!field) {
      return out
    }
    let best: { x: number; z: number } | null = null
    for (let step = 0; step < 40; step++) {
      const here = field[r * g.n + c] ?? Number.POSITIVE_INFINITY
      if (here === 0) {
        break
      }
      let bc = c
      let br = r
      let bd = here
      forEachStep(g, c, r, (cc, rr) => {
        const d = field[rr * g.n + cc] ?? Number.POSITIVE_INFINITY
        if (d < bd) {
          bd = d
          bc = cc
          br = rr
        }
      })
      if (bc === c && br === r) {
        break
      }
      c = bc
      r = br
      const px = (c + 0.5) * g.cell
      const pz = (r + 0.5) * g.cell
      if (hasLineOfSight(this.grid, { x, z }, { x: px, z: pz }, BLOCK_MOVE)) {
        best = { x: px, z: pz }
      }
    }
    if (best) {
      out.x = best.x
      out.z = best.z
    }
    return out
  }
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
    this.wpAge += dt
    if (this.wpAge >= 0.1 || !this.at.has) {
      this.wpAge = 0
      this.waypoint(x, z, this.wp)
    }
    if (this.at.has) {
      const k = 1 - Math.exp(-dt * 6)
      this.at.x += (this.wp.x - this.at.x) * k
      this.at.z += (this.wp.z - this.at.z) * k
    } else {
      this.at.x = this.wp.x
      this.at.z = this.wp.z
      this.at.has = true
    }
    this.worldAt.x = this.at.x
    this.worldAt.z = this.at.z
    const sp = toScreen(cam, this.worldAt, this.sp)
    const text = `${Math.max(0, Math.round(this.metres))} m`
    if (text !== this.lastText) {
      this.lastText = text
      this.dist.textContent = text
    }
    const big = carried >= MOST_WANTED_MIN || urgent
    this.marker.classList.toggle('big', big)
    this.chevron.classList.toggle('big', big)
    this.marker.hidden = false
    this.chevron.hidden = sp.on
    if (sp.on) {
      this.marker.style.transform = `translate(${sp.x}px, ${sp.y}px)`
    } else {
      this.marker.style.transform = `translate(${sp.x - Math.cos(sp.angle) * 34}px, ${sp.y - Math.sin(sp.angle) * 34}px)`
      this.chevron.style.transform = `translate(${sp.x}px, ${sp.y}px) rotate(${sp.angle}rad)`
    }
  }
  destroy(): void {
    this.marker.parentElement?.remove()
  }
  get state(): { shown: boolean; onScreen: boolean; metres: number } {
    return {
      shown: this.shown,
      onScreen: this.shown && this.chevron.hidden === true,
      metres: this.metres,
    }
  }
}
