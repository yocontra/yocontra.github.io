// Plays the real rules, to check levels. Skill sets how often and how well it shoots.

import { KIND_BOSS } from './line.ts'
import { Rng } from './rng.ts'
import { PLAYING, type Sim } from './sim.ts'

const RAYS: number = 120

export class Bot {
  private readonly sim: Sim
  private readonly rng: Rng
  private wait = 1
  private readonly pace: number // seconds between shots
  private readonly error: number // aim error in radians
  private readonly sight: number // part of the targets that it sees, people miss many
  private ray = 0 // next direction to look at
  private best = -1 // best target so far
  private bestX = 0
  private bestZ = 1
  private swap = false

  /** Directions that it looks at in one step. The demo uses few, because a full look takes long without compiled code. */
  rays: number = RAYS

  constructor(sim: Sim, pace: number, error: number, seed: number, sight = 1) {
    this.sim = sim
    this.pace = pace
    this.error = error
    this.sight = sight
    this.rng = new Rng(seed)
  }

  /** Runs one simulation step and shoots when it is time. */
  step(dt: number): void {
    this.act(dt)
    this.sim.step()
  }

  /** Shoots when it is time. */
  act(dt: number): void {
    const s = this.sim
    this.wait -= dt
    if (this.wait <= 0 && s.state === PLAYING) {
      this.look()
      if (this.ray < RAYS) {
        return
      }
      this.wait = this.pace * (0.7 + 0.6 * this.rng.unit())
      this.shoot()
    }
  }

  /** Looks at the next directions and keeps the best target. */
  private look(): void {
    const s = this.sim
    if (this.ray >= RAYS) {
      this.ray = 0
      this.best = -1
    }
    const from = this.ray
    this.ray = Math.min(RAYS, from + this.rays)
    for (let k = from; k < this.ray; k++) {
      if (this.sight < 1 && this.rng.unit() > this.sight) {
        continue
      }
      const a = (k / RAYS) * 6.283_185_307
      const dx = Math.cos(a)
      const dz = Math.sin(a)
      if (!s.trace(s.level.lanternX, s.level.lanternZ, dx, dz, 30)) {
        continue
      }
      const i = s.hitLine
      const at = s.hitIndex
      const front = s.hitFront
      const urgent = s.lines[i].ghosts[at].d / s.lines[i].track.length
      for (let c = 0; c < 2; c++) {
        const v = this.value(i, at, front, c === 0 ? s.held : s.next) + urgent * 0.8 - c * 0.05
        if (v > this.best) {
          this.best = v
          this.bestX = dx
          this.bestZ = dz
          this.swap = c === 1
        }
      }
    }
  }

  private shoot(): void {
    const s = this.sim
    if (this.best < 0) {
      return
    }
    if (s.ready && s.danger) {
      s.arm()
    }
    if (this.swap && !s.armed) {
      s.swap()
    }
    s.aim(s.level.lanternX + this.bestX, s.level.lanternZ + this.bestZ)
    s.turn((this.rng.unit() - 0.5) * 2 * this.error)
    s.fire()
  }

  /** Size of the group that a color makes at a place, with a bonus for a match, more beside the boss. */
  private value(i: number, at: number, front: boolean, color: number): number {
    const line = this.sim.lines[i]
    const n = line.meet(at, front, color)
    if (n < 3) {
      return n - 1
    }
    const boss =
      (line.lo > 0 && line.ghosts[line.lo - 1].kind === KIND_BOSS) ||
      (line.hi + 1 < line.count && line.ghosts[line.hi + 1].kind === KIND_BOSS)
    return 3.0 + n * 0.3 + (boss ? 1.5 : 0)
  }
}
