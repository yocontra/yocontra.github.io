// Freed ghosts: each one jumps with its arms up, turns around once and floats away.
import { COLOR_B, COLOR_G, COLOR_R, GHOSTS } from '../config/models.ts'
import type { Sim } from '../simulation/sim.ts'
import { LEAN, paint, ramp } from './actor.ts'
import { DECK } from './carpet.ts'
import { SOFT, STAR } from './sparks.ts'
import type { World } from './world.ts'

class Spirit {
  color = 0
  x = 0
  y = 0
  z = 0
  age = 0 // since the match
  wait = 0 // before it leaves
  sideX = 0 // the way off the path
  sideZ = 0
  own = 1 // each one jumps a little higher or lower
  low = 0 // 1 under a roof: there it cannot jump and becomes light
}
const JUMP: number = 0.26
const RISE: number = 0.6
const NO_SHADOW: number = 1.2 // the shadow shader skips a ghost with this value

export class Spirits {
  private readonly scene: World
  private readonly all: Spirit[] = []

  constructor(world: World) {
    this.scene = world
  }

  clear(): void {
    this.all.length = 0
  }

  /** All of a group jump together, then they leave one after the other. */
  add(sim: Sim, color: number, x: number, y: number, z: number, wait: number): Spirit {
    const p = new Spirit()
    p.color = color
    p.x = x
    p.y = y
    p.z = z
    this.leave(sim, p)
    p.own = 0.65 + 0.7 * this.scene.sparks.rand()
    p.wait = JUMP + wait * (0.8 + 0.6 * this.scene.sparks.rand())
    this.all.push(p)
    return p
  }

  /** Finds the way off the path. A ghost that is not out of the first tunnel yet leaves at its mouth. */
  private leave(sim: Sim, p: Spirit): void {
    const { camera } = this.scene
    let least = 1e9
    let mine = sim.lines[0].track
    let at = 0
    for (const { track: t } of sim.lines) {
      for (let d = 0; d < t.length; d += 0.4) {
        t.at(d)
        const far = (t.x - p.x) ** 2 + (t.z - p.z) ** 2 + (t.y - p.y) ** 2
        if (far < least) {
          least = far
          mine = t
          at = d
        }
      }
    }
    let mouth = 0
    for (mine.at(0); mine.hidden && mouth < mine.length; mine.at(mouth)) {
      mouth += 0.4
    }
    if (at < mouth) {
      mine.at(mouth + 0.3)
      p.x = mine.x
      p.y = mine.y
      p.z = mine.z
    } else {
      mine.at(at)
    }
    p.sideX = -mine.tz
    p.sideZ = mine.tx
    // Away from the lantern, but never off the screen.
    const l = sim.level
    if ((p.x - l.lanternX) * p.sideX + (p.z - l.lanternZ) * p.sideZ < 0) {
      p.sideX *= -1
      p.sideZ *= -1
    }
    if (!camera.sees(p.x + p.sideX * 2, p.y + 2.5, p.z + p.sideZ * 2)) {
      p.sideX *= -1
      p.sideZ *= -1
    }
  }

  /** Moves and draws them. size is the scale of all ghosts, and tall is true on a tall screen. */
  show(dt: number, size: number, tall: boolean): void {
    const b = this.scene.actors
    const s = this.scene.sparks
    const time = this.scene.time
    for (let c = 0; c < 5; c++) {
      b.mesh(GHOSTS[c])
      for (let i = 0; i < this.all.length; i++) {
        const p = this.all[i]
        if (p.color !== c) {
          continue
        }
        const before = p.age
        const r = COLOR_R[c] * 1.5 + 0.1
        const g = COLOR_G[c] * 1.5 + 0.1
        const l = COLOR_B[c] * 1.5 + 0.1
        p.age += dt
        if (before < p.wait && p.age >= p.wait) {
          s.burst(9, p.x, p.y + 1.9 - p.low * 1.3, p.z, 3, r, g, l)
          s.ring(p.x, p.y + 0.15, p.z, 0.8, 0.35, r * 0.6, g * 0.6, l * 0.6)
        }
        const u = (p.age - p.wait) / RISE
        if (u >= 1) {
          if (p.low < 0.5) {
            s.spawn(
              STAR,
              p.x + p.sideX * 1.45,
              p.y + 0.4 + 3.2 * p.own,
              p.z + p.sideZ * 1.45,
              0.6,
              0.3,
              1.8,
              1.7,
              1.3,
            )
          }
          this.all.splice(i--, 1)
          continue
        }
        // First a crouch, then a high jump over the line, so the ghosts that close the gap walk under it.
        const j = Math.min(1, p.age / JUMP)
        const crouch = Math.sin(Math.min(1, j * 2.6) * Math.PI) * 0.26
        const up = j < 0.28 ? 0.0 : (j - 0.28) / 0.72
        const ease = 1 - (1 - up) * (1 - up)
        const away = Math.max(0, u)
        const wave = Math.sin(p.age * 17) * 0.35 * up
        paint(b, c)
        b.still()
        b.soft = NO_SHADOW
        const off = (ease * 0.7 + Math.min(1, away * 1.6) * 0.75) * (tall ? 1.35 : 1)
        b.x = p.x + p.sideX * off + Math.sin(away * 5) * 0.06
        b.z = p.z + p.sideZ * off
        b.y =
          p.y +
          DECK +
          (1 - p.low) *
            (ease * 1.55 * p.own +
              Math.sin(time * 6 + p.x * 3) * 0.05 * ease +
              away * away * 2.2 * p.own)
        b.yaw = this.scene.camera.yaw + ramp(away * 2.6) * Math.PI * 2 // one quick turn, then it looks at the player
        b.lean = LEAN
        b.phase = p.age * 14
        b.walk = up * (1 - away * 0.6)
        const stretch = 1 - crouch + Math.sin(up * Math.PI) * 0.2
        // It gets small soon, so that the player sees the ghosts that still walk.
        const k =
          size *
          (1 - ease * 0.22) *
          (1 - away * away * 0.9) *
          (1 - p.low * Math.min(1, p.age / 0.3))
        if (k < 0.05) {
          continue
        }
        b.tall = k * stretch
        b.wide = k * (1 - (stretch - 1) * 0.6)
        b.left = 0.3 + up * 2.0 + wave
        b.right = 0.3 + up * 2.0 - wave
        b.nod = -0.3 * up
        b.tilt = Math.sin(p.age * 9) * 0.16 * up
        b.blink = 0.75 * up // happy, almost closed eyes
        b.swayZ = -0.15 + crouch
        b.swayX = -away * 0.4
        b.glow = 0.25 + ease * 0.45 + away * 1.3
        b.flash = Math.max(0, 0.12 - p.age)
        b.add()
        if (away > 0 && s.rand() < dt * 34) {
          const q = s.spawn(
            SOFT,
            b.x + (s.rand() - 0.5) * 0.4,
            b.y + 0.2,
            b.z,
            0.2,
            0.45,
            r * 0.7,
            g * 0.7,
            l * 0.7,
          )
          q.vy = -0.5
          q.grow = -0.3
        }
      }
    }
  }
}
