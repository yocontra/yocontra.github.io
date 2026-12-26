// How one ghost moves: steps, a heavy head, a hat and a hem that lag behind, looks, blinks and shocks.
import { COLOR_B, COLOR_G, COLOR_R } from '../config/models.ts'
import type { Batch } from './batch.ts'

export const LEAN: number = 0.36 // toward the camera
const STRIDE: number = 5.4 // step angle for each unit of way
const STIFF: number = 95 // springs of the hat and the hem
const SOFT: number = 9
const BOUNCE: number = 210 // spring of the body when something hits it
const FIRM: number = 13

/** Turns an angle into the range from minus pi to pi. */
export function wrap(a: number): number {
  return a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
}
export function clamp(v: number, m: number): number {
  return Math.max(-m, Math.min(m, v))
}
/** A soft step from 0 to 1. */
export function ramp(v: number): number {
  const u = Math.max(0, Math.min(1, v))
  return u * u * (3 - 2 * u)
}
/** Gives the next copies the color of a ghost. */
export function paint(b: Batch, c: number): void {
  b.r = COLOR_R[c]
  b.g = COLOR_G[c]
  b.b = COLOR_B[c]
  b.soft = 1
}

export class Actor {
  seen = 0 // last frame that used it
  yaw = 0
  joy = 0 // 1 when the aim would free it
  fear = 0
  private seed = 0
  private x = 0
  private z = 0
  private vx = 0
  private vz = 0
  private sx = 0
  private sz = 0 // lag of the hat and the hem, in the room
  private sxv = 0
  private szv = 0
  private squash = 0
  private squashV = 0
  private roll = 0
  private rollV = 0
  private steps = 0
  private walk = 0
  private look = 0
  private blink = 1
  private fresh = true

  /** Starts again for a new ghost. */
  reset(id: number): void {
    this.seed = ((id * 37) % 101) * 0.61
    this.vx = this.vz = 0
    this.fresh = true
    this.joy = this.fear = this.sx = this.sz = this.sxv = this.szv = 0
    this.squash = this.squashV = this.roll = this.rollV = this.walk = this.look = 0
    this.steps = this.seed
    this.blink = 0.5 + (this.seed % 3)
  }

  /** A push from a place: the ghost squashes, tilts and its clothes swing away. */
  jolt(dx: number, dz: number, power: number): void {
    this.squashV -= power * 5
    this.rollV += (dx > 0 ? 1.0 : -1.0) * power * 3.4
    this.sxv -= dx * power * 5
    this.szv -= dz * power * 5
  }

  /**
   * Moves the ghost to a place. heading is where it wants to face, and eyes is the heading of what it looks at.
   * alert goes from 0, only short looks, to 1, a fixed look.
   */
  move(
    x: number,
    z: number,
    heading: number,
    eyes: number,
    alert: number,
    time: number,
    dt: number,
  ): void {
    if (this.fresh) {
      this.x = x
      this.z = z
      this.yaw = heading
      this.fresh = false
    }
    if (dt <= 0) {
      return
    }
    const vx = (x - this.x) / dt
    const vz = (z - this.z) / dt
    const way = Math.sqrt((x - this.x) * (x - this.x) + (z - this.z) * (z - this.z))
    this.x = x
    this.z = z
    const k = Math.min(1, dt * 14)
    const ax = clamp(((vx - this.vx) * k) / dt, 60)
    const az = clamp(((vz - this.vz) * k) / dt, 60)
    this.vx += (vx - this.vx) * k
    this.vz += (vz - this.vz) * k
    const speed = Math.sqrt(this.vx * this.vx + this.vz * this.vz)

    // Springs run in small steps, so a slow frame cannot make them explode.
    const n = Math.ceil(dt / 0.009)
    const h = dt / n
    for (let i = 0; i < n; i++) {
      this.sxv += (ax * 0.9 + this.vx * 7 - this.sx * STIFF - this.sxv * SOFT) * h
      this.sx += this.sxv * h
      this.szv += (az * 0.9 + this.vz * 7 - this.sz * STIFF - this.szv * SOFT) * h
      this.sz += this.szv * h
      this.squashV += (-this.squash * BOUNCE - this.squashV * FIRM) * h
      this.squash += this.squashV * h
      this.rollV += (-this.roll * BOUNCE * 0.6 - this.rollV * FIRM * 0.7) * h
      this.roll += this.rollV * h
    }
    this.sx = clamp(this.sx, 0.5)
    this.sz = clamp(this.sz, 0.5)
    this.squash = clamp(this.squash, 0.28)
    this.roll = clamp(this.roll, 0.35)

    const back = this.vx * Math.sin(heading) + this.vz * Math.cos(heading) < 0 && speed > 0.1
    this.steps += Math.min(way, dt * 7) * STRIDE * (back ? -1 : 1)
    this.walk += (Math.min(1, speed * 1.5) - this.walk) * Math.min(1, dt * 9)
    this.yaw += wrap(heading - this.yaw) * Math.min(1, dt * 9)

    // Now and then a ghost looks around. It follows a shot and the lantern with its head.
    const idle =
      Math.sin(time * 0.53 + this.seed * 3) * Math.sin(time * 0.91 + this.seed) > 0.45
        ? Math.sin(this.seed * 7 + Math.floor(time * 0.5)) * 0.65
        : 0
    const want = clamp(wrap(eyes - this.yaw), 0.95) * alert + idle * (1 - alert)
    this.look += (want - this.look) * Math.min(1, dt * 8)
    this.blink -= dt
    if (this.blink < -0.13) {
      this.blink = 1.4 + (Math.sin(time * 13 + this.seed) + 1) * 1.7
    }
  }

  /** Writes the pose. size scales the ghost. Returns the height of the step. */
  pose(b: Batch, size: number, time: number): number {
    const s = Math.sin(this.steps)
    const c = Math.cos(this.steps)
    const w = this.walk
    const j = this.joy
    const f = this.fear
    const bounce = Math.abs(Math.sin(time * 7.5 + this.seed)) * j
    // The body is low when a foot lands and high when the legs pass each other.
    const high = 0.5 + 0.5 * Math.cos(this.steps * 2)
    const lift = high * 0.055 * w + bounce * 0.1
    const breath = Math.sin(time * 2.1 + this.seed) * 0.012 * (1 - w)
    const tall = 1 + this.squash + high * 0.05 * w - 0.025 * w + breath + bounce * 0.05
    b.tall = size * tall
    b.wide = size * (1 - (tall - 1) * 0.55)
    b.phase = this.steps
    b.walk = w
    b.yaw = this.yaw
    const shiver = f * Math.sin(time * 41 + this.seed) * 0.035
    b.roll = c * 0.075 * w + this.roll + shiver
    b.turn = this.look - s * 0.07 * w
    b.nod = Math.cos(this.steps * 2 + 0.8) * 0.045 * w - this.squash * 0.9 + f * 0.1 - j * 0.12
    b.tilt =
      -c * 0.055 * w - this.roll * 0.5 + Math.sin(time * 0.8 + this.seed) * 0.03 + bounce * 0.05
    const wave = Math.sin(time * 11 + this.seed) * 0.35
    b.left = Math.max(j * (1.5 + wave), f * 1.15) - this.squash * 1.6 + 0.05
    b.right = Math.max(j * (1.5 - wave), f * 1.15) - this.squash * 1.6 + 0.05
    // From the room into the frame of the ghost.
    const cy = Math.cos(this.yaw)
    const sy = Math.sin(this.yaw)
    b.swayX = this.sx * cy - this.sz * sy
    b.swayZ = this.sx * sy + this.sz * cy
    b.blink = this.blink < 0 ? Math.sin(Math.min(1, -this.blink / 0.13) * Math.PI) : 0
    return lift * size
  }
}
