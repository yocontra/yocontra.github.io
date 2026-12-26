// Frames the board on any screen. A tall screen looks along the long side of the board.
import { BOARD_X, BOARD_Z } from '../simulation/sim.ts'

export const FOV: number = 0.56
// Radians above the floor. A tall screen has space for the far wall, a wide screen must look lower to show it.
const TALL: number = 1.22
const WIDE: number = 0.84
const EDGE: number = 0.35

export class Camera {
  yaw = 0 // 0 looks toward -z, half pi looks toward -x
  ex = 0
  ey = 10
  ez = 10
  rx = 1
  rz = 0 // right
  ux = 0
  uy = 1
  uz = 0
  fx = 0
  fy = 0
  fz = -1
  tx = 0
  ty = 0
  tz = 0 // what it looks at
  tilt: number = WIDE
  shake = 0
  zoom = 1
  hero: readonly [x: number, z: number, tilt: number, distance: number] | null = null // the title looks along the floor
  intro = 0 // 1 at the start of a level: low and close, then it rises
  private w = 1
  private h = 1
  private dist = 20
  private rise = 0

  /** Finds the nearest place that keeps the board between the top and bottom bars. */
  fit(w: number, h: number, top: number, bottom: number, side: number): void {
    this.w = w
    this.h = h
    this.yaw = w >= h ? 0 : Math.PI * 0.5
    this.tilt = w >= h ? WIDE : TALL
    const { intro, hero } = this
    this.hero = null
    this.shake = 0
    this.intro = 0
    let lo = 6
    let hi = 70
    for (let i = 0; i < 24; i++) {
      this.dist = (lo + hi) * 0.5
      if (this.settle(top, bottom, side)) {
        hi = this.dist
      } else {
        lo = this.dist
      }
    }
    this.dist = hi
    this.settle(top, bottom, side)
    this.intro = intro
    this.hero = hero
    this.place(0)
  }

  /** Centers the board in the free area. Returns true when all of it is visible. */
  private settle(top: number, bottom: number, side: number): boolean {
    this.rise = 0
    let span = 0
    let wide = 0
    for (let k = 0; k < 3; k++) {
      this.place(0)
      let min = 1e9
      let max = -1e9
      wide = 0
      for (let i = 0; i < 4; i++) {
        const x = (BOARD_X + EDGE) * (i % 2 === 0 ? -1 : 1)
        const z = (BOARD_Z + EDGE) * (i < 2 ? -1 : 1)
        this.project(x, i < 2 ? 0.9 : 0, z)
        min = Math.min(min, this.sy)
        max = Math.max(max, this.sy)
        wide = Math.max(wide, Math.abs(this.sx - this.w * 0.5))
      }
      span = max - min
      // A tall screen puts the board a little lower. The far wall is more interesting than the empty floor.
      const free = this.tilt === TALL ? Math.max(0, this.h - top - bottom - span) : 0
      const want = (top + this.h - bottom) * 0.5 + free * 0.1
      this.rise +=
        ((((min + max) * 0.5 - want) / this.h) * 2 * Math.tan(FOV * 0.5) * this.dist) /
        Math.sin(this.tilt)
    }
    this.place(0)
    return span <= this.h - top - bottom && wide <= this.w * 0.5 - side
  }

  place(time: number): void {
    if (this.hero) {
      this.low(this.hero, time)
      return
    }
    const k = this.intro * this.intro * (3 - 2 * this.intro)
    const tilt = this.tilt - k * 0.42
    const yaw = this.yaw + k * 0.3
    const sy = Math.sin(yaw)
    const cy = Math.cos(yaw)
    const flat = Math.cos(tilt)
    const up = Math.sin(tilt)
    const s = this.shake * 0.16
    const d = this.dist * this.zoom * (1 - k * 0.38)
    const tx = sy * this.rise + Math.sin(time * 71) * s
    const tz = cy * this.rise + Math.sin(time * 83 + 1) * s
    this.ty = 0
    this.ex = tx + sy * flat * d
    this.ey = up * d
    this.ez = tz + cy * flat * d
    this.fx = -sy * flat
    this.fy = -up
    this.fz = -cy * flat
    this.rx = cy
    this.rz = -sy
    this.ux = -sy * up
    this.uy = flat
    this.uz = -cy * up
    this.tx = tx
    this.tz = tz
  }

  /** A slow drift near the floor. x is to the right and z toward the player. */
  private low(
    [right, back, tilt, d]: readonly [number, number, number, number],
    time: number,
  ): void {
    const yaw = this.yaw + Math.sin(time * 0.13) * 0.05
    const sy = Math.sin(yaw)
    const cy = Math.cos(yaw)
    const flat = Math.cos(tilt)
    const up = Math.sin(tilt)
    const a = Math.sin(this.yaw)
    const b = Math.cos(this.yaw)
    this.tx = b * right + a * back
    this.ty = 1.5
    this.tz = -a * right + b * back
    this.ex = this.tx + sy * flat * d
    this.ey = this.ty + up * d
    this.ez = this.tz + cy * flat * d
    this.fx = -sy * flat
    this.fy = -up
    this.fz = -cy * flat
    this.rx = cy
    this.rz = -sy
    this.ux = -sy * up
    this.uy = flat
    this.uz = -cy * up
  }

  // Results of project().
  sx = 0
  sy = 0

  /** True when a place is well inside the screen. */
  sees(x: number, y: number, z: number): boolean {
    this.project(x, y, z)
    const edge = Math.min(this.w, this.h) * 0.07
    return this.sx > edge && this.sx < this.w - edge && this.sy > edge && this.sy < this.h - edge
  }

  /** World to screen. */
  project(x: number, y: number, z: number): void {
    const dx = x - this.ex
    const dy = y - this.ey
    const dz = z - this.ez
    const depth = dx * this.fx + dy * this.fy + dz * this.fz
    const k = (this.h * 0.5) / Math.tan(FOV * 0.5) / Math.max(0.1, depth)
    this.sx = this.w * 0.5 + (dx * this.rx + dz * this.rz) * k
    this.sy = this.h * 0.5 - (dx * this.ux + dy * this.uy + dz * this.uz) * k
  }

  // Results of pick().
  px = 0
  pz = 0

  /** Screen to a flat plane at a height. */
  pick(sx: number, sy: number, height: number): void {
    const k = Math.tan(FOV * 0.5) / (this.h * 0.5)
    const a = (sx - this.w * 0.5) * k
    const b = (this.h * 0.5 - sy) * k
    const dx = this.fx + this.rx * a + this.ux * b
    const dy = this.fy + this.uy * b
    const dz = this.fz + this.rz * a + this.uz * b
    const t = (height - this.ey) / Math.min(-0.01, dy)
    this.px = this.ex + dx * t
    this.pz = this.ez + dz * t
  }
}
