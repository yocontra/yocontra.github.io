// Frames the board on any screen. A tall screen looks along the long side of the board.
import { WALL_X } from './walls.ts'

export const FOV: number = 0.56
const NEAREST: number = 2 // how far a player can zoom in
const LARGE: number = 78 // pixels of one step of the board where the ghosts show all details
const SMALL: number = 44
const WALL_TOP: number = 5 // the height of the walls
// Radians above the floor. A tall screen has space for the far wall, a wide screen must look lower to show it.
const TALL: number = 1.22
const WIDE: number = 0.84
const STEEPER: readonly number[] = [WIDE, 0.94, 1.04, 1.14]

/** Pixels of the screen edges that the paths do not use. The bell is in the bottom right corner. */
export interface FreeArea {
  readonly top: number
  readonly bottom: number
  readonly side: number
  /** The middle of the bell, from the right and from the bottom, and the room around it. */
  readonly bellX: number
  readonly bellY: number
  readonly bellR: number
}

/** A view along the floor: what it looks at to the right and toward the player, then angle and distance. */
export type LowView = readonly [right: number, back: number, tilt: number, distance: number]

/** Parts of the free space to move to the left and up. The first one that keeps the bell free wins. */
const ASIDE: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.4, 0],
  [0, 0.45],
  [0.8, 0],
  [0, 0.9],
  [0.8, 0.9],
]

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
  hero: LowView | null = null // the title looks along the floor
  intro = 0 // 1 at the start of a level: low and close, then it rises
  /** The zoom of the player: 1 shows the whole board. */
  near = 1
  private panX = 0
  private panZ = 0
  private w = 1
  private h = 1
  private dist = 20
  private rise = 0
  private slide = 0
  private far = 0

  /** Finds the nearest place that keeps the paths of the level clear of the screen edges and the bell. */
  fit(w: number, h: number, free: FreeArea, paths: readonly number[], touch: boolean): void {
    this.w = w
    this.h = h
    this.yaw = w >= h ? 0 : Math.PI * 0.5
    if (paths.length === 0) {
      return
    }
    const { intro, hero, zoom } = this
    this.hero = null
    this.zoom = 1
    this.near = 1
    this.panX = this.panZ = 0
    this.shake = 0
    this.intro = 0
    let best = 0
    let tilt = WIDE
    // A finger needs large ghosts, so a touch screen can look more from above. That makes the far row larger.
    const wide = touch ? STEEPER : [WIDE]
    for (const t of w < h ? [TALL] : wide) {
      this.tilt = t
      const size = this.approach(free, paths)
      if (size > best * 1.03) {
        best = size
        tilt = t
      }
    }
    this.tilt = tilt
    this.approach(free, paths)
    this.intro = intro
    this.hero = hero
    this.zoom = zoom
    this.place(0)
  }

  /** Goes as near as possible. Returns the size of the farthest ghost. */
  private approach(free: FreeArea, paths: readonly number[]): number {
    let lo = 6
    let hi = 70
    for (let i = 0; i < 20; i++) {
      this.dist = (lo + hi) * 0.5
      if (this.settle(free, paths)) {
        hi = this.dist
      } else {
        lo = this.dist
      }
    }
    this.dist = hi
    this.settle(free, paths)
    return this.far
  }

  /** Finds a place where all paths are visible: in the middle, or moved a part of the free space away from the bell. */
  private settle(free: FreeArea, paths: readonly number[]): boolean {
    for (const [left, up] of ASIDE) {
      const found = this.center(free, paths, left, up)
      if (found !== 'bell') {
        return found === 'free' // a board that is too large does not fit in another place
      }
    }
    return false
  }

  /** Above the far wall there is nothing. On a tall screen the board goes up until the top of the wall is out of sight. */
  private under(want: number, top: number, min: number, max: number): number {
    if (this.w >= this.h) {
      return want
    }
    this.project(-WALL_X, WALL_TOP, 0)
    const lowest = (min + max) * 0.5 - this.sy - 2
    return Math.max(top + (max - min) * 0.5, Math.min(want, lowest))
  }

  private center(
    free: FreeArea,
    paths: readonly number[],
    aside: number,
    up: number,
  ): 'free' | 'bell' | 'large' {
    const { top, bottom, side, bellX, bellY, bellR } = free
    const high = this.h - top - bottom
    const perPixel = ((2 * Math.tan(FOV * 0.5)) / this.h) * this.dist
    this.rise = 0
    this.slide = 0
    let left = 0
    let right = 0
    let min = 0
    let max = 0
    let clear = true
    for (let k = 0; k < 4; k++) {
      this.place(0)
      left = min = 1e9
      right = max = -1e9
      clear = true
      this.far = 1e9
      for (let i = 0; i < paths.length; i += 3) {
        this.project(paths[i] ?? 0, paths[i + 1] ?? 0, paths[i + 2] ?? 0)
        left = Math.min(left, this.sx)
        right = Math.max(right, this.sx)
        min = Math.min(min, this.sy)
        max = Math.max(max, this.sy)
        this.far = Math.min(this.far, this.scale)
        clear &&= Math.hypot(this.sx - this.w + bellX, this.sy - this.h + bellY) > bellR
      }
      if (k === 3) {
        break
      }
      // A tall screen puts the board a little lower. The far wall is more interesting than the empty floor.
      const spare = this.w < this.h ? Math.max(0, high - (max - min)) : 0
      const room = Math.max(0, high - (max - min)) * 0.5
      const want = (top + this.h - bottom) * 0.5 + spare * 0.1 * (1 - up) - room * up
      const middle = this.w * 0.5 - Math.max(0, this.w - side * 2 - (right - left)) * 0.5 * aside
      this.rise +=
        (((min + max) * 0.5 - this.under(want, top, min, max)) * perPixel) / Math.sin(this.tilt)
      this.slide += ((left + right) * 0.5 - middle) * perPixel
    }
    if (max - min > high || right - left > this.w - side * 2) {
      return 'large'
    }
    return clear ? 'free' : 'bell'
  }

  place(time: number): void {
    if (this.hero) {
      this.low(this.hero, time)
      return
    }
    const k = this.intro * this.intro * (3 - 2 * this.intro)
    const tilt = this.tilt - k * 0.42
    const yaw = this.yaw + k * 0.3
    const s = this.shake * 0.16
    this.look(
      Math.sin(yaw) * this.rise + Math.cos(yaw) * this.slide + this.panX + Math.sin(time * 71) * s,
      0,
      Math.cos(yaw) * this.rise -
        Math.sin(yaw) * this.slide +
        this.panZ +
        Math.sin(time * 83 + 1) * s,
      yaw,
      tilt,
      (this.dist * this.zoom * (1 - k * 0.38)) / this.near,
    )
  }

  /** Fingers or a wheel zoom by a factor and move the view. The place between the fingers stays under them. */
  pinch(x: number, y: number, factor: number, dx: number, dy: number): void {
    this.place(0)
    this.pick(x - dx, y - dy, 0)
    const { px, pz } = this
    this.near = Math.max(1, Math.min(NEAREST, this.near * factor))
    this.place(0)
    this.pick(x, y, 0)
    this.panX += px - this.px
    this.panZ += pz - this.pz
    // The view stays inside the view of the whole board.
    const step = (Math.tan(FOV * 0.5) / (this.h * 0.5)) * this.dist
    const free = 1 - 1 / this.near
    const across = this.w * 0.5 * free * step
    const along = (this.h * 0.5 * free * step) / Math.sin(this.tilt)
    const sin = Math.sin(this.yaw)
    const cos = Math.cos(this.yaw)
    const right = Math.max(-across, Math.min(across, this.panX * cos - this.panZ * sin))
    const back = Math.max(-along, Math.min(along, this.panX * sin + this.panZ * cos))
    this.panX = right * cos + back * sin
    this.panZ = back * cos - right * sin
    this.place(0)
  }

  /** From 0, large ghosts with all details, to 1, small ghosts in plain colors. */
  get plain(): number {
    const size = (this.h * 0.5 * this.near) / Math.tan(FOV * 0.5) / this.dist
    return this.hero ? 0 : Math.max(0, Math.min(1, (LARGE - size) / (LARGE - SMALL)))
  }

  /** A slow drift near the floor. */
  private low([right, back, tilt, d]: LowView, time: number): void {
    const a = Math.sin(this.yaw)
    const b = Math.cos(this.yaw)
    const yaw = this.yaw + Math.sin(time * 0.13) * 0.05
    this.look(b * right + a * back, 1.5, -a * right + b * back, yaw, tilt, d)
  }

  /** Looks at a place from the distance d. */
  private look(tx: number, ty: number, tz: number, yaw: number, tilt: number, d: number): void {
    const sy = Math.sin(yaw)
    const cy = Math.cos(yaw)
    const flat = Math.cos(tilt)
    const up = Math.sin(tilt)
    this.tx = tx
    this.ty = ty
    this.tz = tz
    this.ex = tx + sy * flat * d
    this.ey = ty + up * d
    this.ez = tz + cy * flat * d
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
  private scale = 0

  /** True when a place is well inside the screen. */
  sees(x: number, y: number, z: number): boolean {
    this.project(x, y, z)
    const edge = Math.min(this.w, this.h) * 0.07
    return this.sx > edge && this.sx < this.w - edge && this.sy > edge && this.sy < this.h - edge
  }

  /** The same without the zoom of the player, because the zoom must not change the rules. */
  seesAll(x: number, y: number, z: number): boolean {
    const { near, panX, panZ } = this
    if (near === 1) {
      return this.sees(x, y, z)
    }
    this.near = 1
    this.panX = this.panZ = 0
    this.place(0)
    const seen = this.sees(x, y, z)
    this.near = near
    this.panX = panX
    this.panZ = panZ
    this.place(0)
    return seen
  }

  /** World to screen. */
  project(x: number, y: number, z: number): void {
    const dx = x - this.ex
    const dy = y - this.ey
    const dz = z - this.ez
    const depth = dx * this.fx + dy * this.fy + dz * this.fz
    const k = (this.h * 0.5) / Math.tan(FOV * 0.5) / Math.max(0.1, depth)
    this.scale = k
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
