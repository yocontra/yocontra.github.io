// One line of ghosts on one track. Index 0 is the leader, nearest the door.
import type { Track } from './track.ts'

export const SPACING: number = 1.0 // wider than every ghost model, so neighbors never touch
export const KIND_PLAIN: number = 0
export const KIND_VEILED: number = 1 // color hidden until a neighbor is freed
export const KIND_CHAINED: number = 2 // the first match breaks the chain, the second frees it
export const KIND_WILD: number = 3 // matches every color
export const KIND_BOSS: number = 4 // leads the line; matches beside it hurt it

const TOUCH: number = 0.0001
const JOIN_TIME: number = 0.11
const PULL_ACCEL: number = 26
const PULL_MAX: number = 13
const ROLL_ACCEL: number = 5 // colors that differ also close a gap, but slower
const ROLL_MAX: number = 4.5

export class Ghost {
  id = 0
  color = 0
  kind = 0
  power = 0
  d = 0
  span = 1 // width compared with a normal ghost
  health = 0 // only the boss has it
  size = 1 // grows from 0 while a shot joins, and the neighbors make room
  fromX = 0 // where the shot touched the line
  fromZ = 0
  pull = 0 // speed of a front part that rushes back, kept on its last ghost
  gap = false // there is open space behind this ghost
  closed = false // the space behind this ghost closed and was not tested for a match yet
  joining = false // a shot that has not been tested for a match yet
  cast = false // the boss put the veil on, so it does not last
}

export class Line {
  track: Track
  ghosts: Ghost[] = []
  private readonly pool: Ghost[] = []
  private ids = 0
  chain = 0 // matches in the chain reaction that runs now

  constructor(track: Track) {
    this.track = track
  }

  get count(): number {
    return this.ghosts.length
  }
  /** Distance of the leader from the door. */
  get left(): number {
    return this.ghosts.length > 0 ? this.track.length - this.ghosts[0].d : this.track.length
  }

  make(color: number, kind: number, power: number): Ghost {
    const g = this.pool.length > 0 ? this.pool.pop()! : new Ghost()
    g.id = ++this.ids
    g.color = color
    g.kind = kind
    g.power = power
    g.d = 0
    g.size = 1
    g.span = 1
    g.health = 0
    g.pull = 0
    g.gap = false
    g.closed = false
    g.joining = false
    g.cast = false
    return g
  }

  remove(i: number): void {
    this.pool.push(this.ghosts[i])
    this.ghosts.splice(i, 1)
  }

  insert(i: number, g: Ghost): void {
    this.ghosts.splice(i, 0, g)
  }

  /** Room that ghosts i and i + 1 need between their centers. */
  room(i: number): number {
    const a = this.ghosts[i]
    const b = this.ghosts[i + 1]
    return SPACING * 0.5 * (a.size * a.span + b.size * b.span)
  }
  touching(i: number): boolean {
    return this.ghosts[i].d - this.ghosts[i + 1].d <= this.room(i) + TOUCH
  }

  /** True while a front part rushes back to its own color. */
  get rushing(): boolean {
    for (let i = 0; i + 1 < this.ghosts.length; i++) {
      if (this.ghosts[i].pull > 0 && this.attracts(i)) {
        return true
      }
    }
    return false
  }

  fits(i: number, color: number): boolean {
    const g = this.ghosts[i]
    return (
      g.kind === KIND_WILD || (g.kind !== KIND_VEILED && g.kind !== KIND_BOSS && g.color === color)
    )
  }

  /** True when the ghosts on both sides of a gap attract each other. */
  attracts(i: number): boolean {
    const a = this.ghosts[i]
    const b = this.ghosts[i + 1]
    if (
      a.kind === KIND_VEILED ||
      b.kind === KIND_VEILED ||
      a.kind === KIND_BOSS ||
      b.kind === KIND_BOSS
    ) {
      return false
    }
    return a.kind === KIND_WILD || b.kind === KIND_WILD || a.color === b.color
  }

  /**
   * Moves the line. The tail part walks and pushes what it touches. A part in front of a gap
   * rolls back to close it, and rushes when the colors at the gap match.
   * Marks the ghost in front of a gap that closed in this step.
   */
  move(walk: number, dt: number): void {
    const g = this.ghosts
    const n = g.length
    for (let i = 0; i < n; i++) {
      if (g[i].size < 1) {
        g[i].size = Math.min(1, g[i].size + dt / JOIN_TIME)
      }
    }
    if (n === 0) {
      return
    }
    if (walk < 0) {
      // Reverse: the front part walks back and pushes the rest toward the entry.
      g[0].d += walk
      for (let i = 1; i < n; i++) {
        const lim = g[i - 1].d - this.room(i - 1)
        if (g[i].d < lim - TOUCH) {
          g[i - 1].gap = true
          continue
        }
        g[i].d = Math.min(g[i].d, lim)
        if (g[i - 1].gap) {
          this.close(i - 1)
        }
      }
      return
    }
    g[n - 1].d += walk
    for (let i = n - 2; i >= 0; i--) {
      const need = g[i + 1].d + this.room(i)
      if (g[i].d < need) {
        if (g[i].gap) {
          this.close(i)
        } else {
          g[i].pull = 0
        }
        g[i].d = need
        continue
      }
      if (g[i].d - need <= TOUCH) {
        continue
      }
      g[i].gap = true
      const rush = this.attracts(i)
      g[i].pull = Math.min(
        rush ? PULL_MAX : ROLL_MAX,
        g[i].pull + (rush ? PULL_ACCEL : ROLL_ACCEL) * dt,
      )
      const back = Math.min(g[i].pull * dt, g[i].d - need)
      // The touching part in front moves as one body.
      let lead = i
      while (lead > 0 && g[lead - 1].d - g[lead].d <= this.room(lead - 1) + TOUCH) {
        lead--
      }
      for (let k = lead; k <= i; k++) {
        g[k].d -= back
      }
      if (g[i].d - need <= TOUCH) {
        this.close(i)
      }
    }
  }

  private close(i: number): void {
    this.ghosts[i].gap = false
    this.ghosts[i].closed = true
  }

  /** First and last index of the touching group that fits a color around i, packed as lo * 1000 + hi. */
  group(i: number, color: number): number {
    let lo = i
    let hi = i
    while (lo > 0 && this.touching(lo - 1) && this.fits(lo - 1, color)) {
      lo--
    }
    while (hi + 1 < this.ghosts.length && this.touching(hi) && this.fits(hi + 1, color)) {
      hi++
    }
    return lo * 1000 + hi
  }

  // Results of the last meet() call.
  lo = 0
  hi = -1

  /** Size of the group that a new ghost of a color makes beside ghost i. lo and hi give its members in the line. */
  meet(i: number, front: boolean, color: number): number {
    const g = this.ghosts
    const a = front ? i - 1 : i
    const b = front ? i : i + 1
    this.lo = b
    this.hi = a
    // The new ghost touches ghost i. The one on the other side counts only when there is no gap.
    const open = a >= 0 && b < g.length && !this.touching(a)
    if (!(open && front)) {
      while (
        this.lo > 0 &&
        this.fits(this.lo - 1, color) &&
        (this.lo === b || this.touching(this.lo - 1))
      ) {
        this.lo--
      }
    }
    if (!open || front) {
      while (
        this.hi + 1 < g.length &&
        this.fits(this.hi + 1, color) &&
        (this.hi === a || this.touching(this.hi))
      ) {
        this.hi++
      }
    }
    // A match leaves the rainbow ghosts that it does not need at its ends.
    while (this.hi - this.lo > 1 && this.hi >= b && g[this.hi].kind === KIND_WILD) {
      this.hi--
    }
    while (this.hi - this.lo > 1 && this.lo <= a && g[this.lo].kind === KIND_WILD) {
      this.lo++
    }
    return this.hi - this.lo + 2
  }

  /** Place of the boss in the line, or -1. */
  get boss(): number {
    for (let k = 0; k < this.count; k++) {
      if (this.ghosts[k].kind === KIND_BOSS) {
        return k
      }
    }
    return -1
  }

  /** The color that ghost i matches with. A wild ghost takes the color of its best neighbor. */
  colorAt(i: number): number {
    if (this.ghosts[i].kind !== KIND_WILD) {
      return this.ghosts[i].color
    }
    let best = this.ghosts[i].color
    let size = 0
    for (let c = 0; c < 6; c++) {
      const r = this.group(i, c)
      const s = (r % 1000) - Math.floor(r / 1000) + 1
      if (s > size) {
        size = s
        best = c
      }
    }
    return best
  }
}
