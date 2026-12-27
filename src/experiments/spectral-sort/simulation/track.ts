// An authored path. Control points become a smooth curve, sampled at equal distances.
// Points are x, y, z, hidden: y lifts bridges, hidden marks tunnels that block shots.
import { BOARD_X } from './sim.ts'

const TOWARD: number = 0.35 // a path that ends like this still shows its ghosts
const HOOK: number = 0.12 // the largest part of a path that can go
const STEP: number = 0.05
const STRIDE: number = 4
const FINE: number = 48
const RAMP: number = 4.4 // length of the way up to a bridge

export class Track {
  length = 0
  count = 0
  private readonly data: number[] = []

  // Results of the last at() call.
  x = 0
  y = 0
  z = 0
  tx = 0
  tz = 1
  hidden = false

  constructor(points: number[]) {
    const n = points.length / STRIDE
    let px = points[0]
    let py = points[1]
    let pz = points[2]
    let carry = 0
    this.push(px, py, pz, points[3])
    for (let i = 0; i < n - 1; i++) {
      const a = i > 0 ? i - 1 : 0
      const d = i + 2 < n ? i + 2 : n - 1
      for (let k = 1; k <= FINE; k++) {
        const t = k / FINE
        const x = spline(points, a, i, d, 0, t)
        // Height eases between the points. A spline would dip below the floor beside a bridge.
        const y0 = points[i * STRIDE + 1]
        const y = y0 + (points[(i + 1) * STRIDE + 1] - y0) * t * t * (3 - 2 * t)
        const z = spline(points, a, i, d, 2, t)
        const h = points[(t < 0.5 ? i : i + 1) * STRIDE + 3]
        const dx = x - px
        const dy = y - py
        const dz = z - pz
        const len = Math.sqrt(dx * dx + dz * dz)
        let at = STEP - carry
        while (at <= len) {
          const u = at / len
          this.push(px + dx * u, py + dy * u, pz + dz * u, h)
          at += STEP
        }
        carry = len - (at - STEP)
        px = x
        py = y
        pz = z
      }
    }
    this.length = (this.count - 1) * STEP
    this.ramps()
  }

  /** Ends the path before a last turn toward the player, because the door would hide the ghosts behind it. */
  straighten(): void {
    const least = this.length * (1 - HOOK)
    this.at(this.length)
    while (this.tz > TOWARD && this.length > least) {
      this.count--
      this.length = (this.count - 1) * STEP
      this.at(this.length)
    }
  }

  /** Gives each bridge a long, soft way up and down. The highest part keeps its height. */
  private ramps(): void {
    let top = 0
    const g = this.data
    const n = this.count
    for (let i = 0; i < n; i++) {
      top = Math.max(top, g[i * STRIDE + 1])
    }
    if (top === 0) {
      return
    }
    // Distance to the nearest high part: one look forward and one look back.
    const near: number[] = []
    let far: number = RAMP
    for (let i = 0; i < n; i++) {
      far = g[i * STRIDE + 1] > top * 0.8 ? 0 : far + STEP
      near.push(far)
    }
    far = RAMP
    for (let i = n - 1; i >= 0; i--) {
      far = g[i * STRIDE + 1] > top * 0.8 ? 0 : far + STEP
      const u = Math.max(0, 1 - Math.min(far, near[i]) / RAMP)
      g[i * STRIDE + 1] = top * u * u * (3 - 2 * u)
    }
  }

  private push(x: number, y: number, z: number, h: number): void {
    this.data.push(x, y, z, h)
    this.count++
  }

  /** Reads position, heading and cover at a distance. Off the ends it continues straight. */
  at(d: number): void {
    const last = this.count - 1
    const f = d / STEP
    let i = Math.floor(f)
    if (i < 0) {
      i = 0
    }
    if (i > last - 1) {
      i = last - 1
    }
    const u = f - i
    const o = i * STRIDE
    const g = this.data
    const dx = g[o + 4] - g[o]
    const dy = g[o + 5] - g[o + 1]
    const dz = g[o + 6] - g[o + 2]
    this.x = g[o] + dx * u
    this.y = g[o + 1] + dy * u
    this.z = g[o + 2] + dz * u
    const l = Math.sqrt(dx * dx + dz * dz)
    if (l > 0.000_001) {
      this.tx = dx / l
      this.tz = dz / l
    }
    this.hidden = g[o + 3] > 0.5
  }

  /** Points around the visible part, from the floor to the top of a ghost: x, y, z of each. The camera shows all of them. */
  outline(): number[] {
    const points: number[] = []
    let inside = false
    for (let d = 0; d <= this.length; d += 0.6) {
      this.at(d)
      const gate = inside && !this.hidden // the first place in front of a crypt
      inside = this.hidden
      if (this.hidden || (!gate && Math.abs(this.x) > BOARD_X)) {
        continue
      }
      // The door at the end is wider than the carpet.
      const half = d > this.length - 0.6 ? 1.06 : 0.5
      for (const side of [-half, half]) {
        for (const up of [0, 1]) {
          points.push(this.x + this.tz * side, this.y + up, this.z - this.tx * side)
        }
      }
    }
    return points
  }
}

function spline(p: number[], a: number, b: number, d: number, k: number, t: number): number {
  const p0 = p[a * STRIDE + k]
  const p1 = p[b * STRIDE + k]
  const p2 = p[(b + 1) * STRIDE + k]
  const p3 = p[d * STRIDE + k]
  const t2 = t * t
  const t3 = t2 * t
  return (
    0.5 *
    (2.0 * p1 +
      (p2 - p0) * t +
      (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 +
      (3.0 * p1 - p0 - 3.0 * p2 + p3) * t3)
  )
}
