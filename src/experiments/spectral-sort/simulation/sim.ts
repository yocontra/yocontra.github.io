// The rules of The Procession. No drawing, sound or screen size here: see events.ts.

import {
  EV_ARM,
  EV_BANISH,
  EV_BOSS,
  EV_BREACH,
  EV_CLASH,
  EV_DANGER,
  EV_FIRE,
  EV_FREED,
  EV_GAP,
  EV_JOIN,
  EV_LOSE,
  EV_MATCH,
  EV_MISS,
  EV_POP,
  EV_POWER,
  EV_READY,
  EV_STREAK,
  EV_SWAP,
  EV_WIN,
  EV_WISP,
  EventQueue,
} from './events.ts'
import {
  Ghost,
  KIND_BOSS,
  KIND_CHAINED,
  KIND_PLAIN,
  KIND_VEILED,
  KIND_WILD,
  Line,
  SPACING,
} from './line.ts'
import { Rng } from './rng.ts'
import type { Track } from './track.ts'

export const STEP: number = 1.0 / 120.0
const ALIKE: number = 4 // the longest row of one color that walks in
const RADIUS: number = 0.46
export const REACH: number = RADIUS * 1.72 // a shot hits a ghost that is this near to its way
export const BOARD_X: number = 6.1
export const BOARD_Z: number = 3.8
const SHOT_SPEED: number = 24
const DANGER: number = 6.3
export const LANTERN_Y: number = 0.3
export const PLAYING: number = 0
export const WON: number = 1
export const LOST: number = 2
export const POWER_SLOW: number = 1
export const POWER_REVERSE: number = 2
export const POWER_BEAM: number = 3
export const POWER_BURST: number = 4

const MAX_STEPS: number = 6
const COOLDOWN: number = 0.17
const FLIGHTS: number = 3 // shots in the air at once
const BOSS_SPAN: number = 1.55
const BOSS_WAIT: number = 7 // time between two orders of the boss
const SURGE: number = 1.3
const CLOAKS: number = 3 // ghosts that one order hides
const GUARD: number = 4 // the three ghosts beside the boss stay visible, because only they can hurt it
const PATIENCE: number = 1 // an order waits this long for a shot that flies
const OMEN: number = 1 // the boss shows an order this long before it comes
const CONTINUE_ROLL: number = 4.5 // time the line rolls back from the door after a continue
const DOOR_PAST: number = 0.45 // distance past the door where draining ghosts finish stepping through
const HEAD: number = 14 // ghosts at the front that the color pick prefers
export const BURST_RADIUS: number = 3.05
const WISP_RADIUS: number = 0.62

/** Everything that makes one level different from another. */
export class Level {
  tracks: Track[] = []
  lanternX = 0
  lanternZ = 0
  colors = 3
  total = 40 // ghosts in each line
  speed = 0.62
  candles = 3
  run = 45 // percent chance that a ghost repeats the last color
  veiled = 0 // percent
  chained = 0
  wild = 2
  power = 5
  rush = 0.4 // part of the track covered fast at the start
  boss = 0 // health of the boss at the head of each line, 0 for none
  seed = 1
  endless = false
  chime = 1 // how fast the bell fills
}

/** A ghost in the air. */
export class Shot {
  id = 0
  color = 0
  bomb = false
  x = 0
  z = 0
  dx = 0
  dz = 0
  gaps = 0
  gapAt = 0 // the ghost in front of the last gap, so a gap counts once
}

/** The boss hides the color of a few ghosts. */
function cloak(line: Line, from: number): void {
  for (let n = 0, k = from; k < line.count && n < CLOAKS; k += 2) {
    const g = line.ghosts[k]
    if (g.kind === KIND_PLAIN && g.power === 0) {
      g.kind = KIND_VEILED
      g.cast = true
      n++
    }
  }
}

/** The boss that stands next to a freed group, or -1. */
function bossBeside(line: Line, lo: number, hi: number): number {
  if (lo > 0 && line.ghosts[lo - 1].kind === KIND_BOSS && line.touching(lo - 1)) {
    return lo - 1
  }
  if (hi + 1 < line.count && line.ghosts[hi + 1].kind === KIND_BOSS && line.touching(hi)) {
    return hi + 1
  }
  return -1
}

/** The board at a loss. The line drains through the door after it, so a continue needs a copy. */
interface Fallen {
  readonly lines: readonly Ghost[][]
  readonly escaped: number
  readonly bossEscaped: number
}

export class Sim {
  level: Level
  lines: Line[] = []
  events: EventQueue = new EventQueue()
  state: number = PLAYING
  time = 0
  score = 0
  candles = 3
  freed = 0
  escaped = 0 // went through the door
  private bossEscaped = 0 // health of any boss that slipped through the door
  /** False for a place that the player cannot see. The page sets it. */
  sees: ((x: number, z: number) => boolean) | null = null
  colors = 3 // colors that can come now; an endless run adds more
  combo = 0 // matches in the last chain reaction
  streak = 0 // shots in a row that made a match
  bestCombo = 0
  shots = 0
  hits = 0
  held = 0
  next = 0
  aimX = 0
  aimZ = 1
  charge = 0
  armed = false
  danger = false
  slow = 0
  reverse = 0
  beam = 0
  surge = 0
  flights: Shot[] = []
  wispLeft = 0
  wispX = 0
  wispZ = 0
  // Results of the last trace() call.
  hitLine = -1
  hitIndex = -1
  hitFront = false
  hitAt = 0
  // Results of the last landing() call: the members of the group that the held ghost would free.
  landLine = -1
  landLo = 0
  landHi = -1

  private readonly rng: Rng
  /** The wisp depends on what the screen shows, so it must not change the colors that come. */
  private readonly wispRng: Rng
  private readonly spawned: number[] = []
  private readonly lastColor: number[] = []
  private readonly alike: number[] = [] // how many ghosts of the last color came one after the other
  private readonly rushing: boolean[] = []
  private cool = 0
  /** True for a moment after each shot. */
  get cooling(): boolean {
    return this.cool > 0
  }
  private blasts = 0 // blasts that run now, one inside the other
  private last = -1 // color of the shot before
  private wispWait = 12
  private bossWait: number = BOSS_WAIT
  private orders = 0
  private carry = 0
  private fallen: Fallen | null = null // the board as it was when the last candle went out

  constructor(level: Level) {
    this.level = level
    this.colors = level.endless ? 3 : level.colors
    this.rng = new Rng(level.seed)
    this.wispRng = new Rng(level.seed + 7919)
    this.candles = level.candles
    for (let i = 0; i < level.tracks.length; i++) {
      this.lines.push(new Line(level.tracks[i]))
      this.spawned.push(0)
      this.lastColor.push(this.rng.int(this.colors))
      this.alike.push(0)
      this.rushing.push(true)
    }
    this.held = this.rng.int(this.colors)
    // Two colors from the start, so that the first swap shows a difference.
    this.next = (this.held + 1 + this.rng.int(Math.max(1, this.colors - 1))) % this.colors
  }

  get total(): number {
    return this.level.total * this.lines.length
  }
  /** True when every ghost has come and gone. */
  get cleared(): boolean {
    if (this.level.endless) {
      return false
    }
    for (let i = 0; i < this.lines.length; i++) {
      if (this.spawned[i] < this.level.total || this.lines[i].count > 0) {
        return false
      }
    }
    return true
  }
  /** Part of the ghosts that have entered, from 0 to 1. */
  get progress(): number {
    let n = 0
    for (let i = 0; i < this.spawned.length; i++) {
      n += this.spawned[i]
    }
    return this.total > 0 ? n / this.total : 0
  }
  get shotLive(): boolean {
    return this.flights.length > 0
  }
  /** From 0 to 1 in the last moment before an order of the boss. */
  get omen(): number {
    return this.level.boss > 0 ? Math.max(0, Math.min(1, 1 - this.bossWait / OMEN)) : 0
  }
  get ready(): boolean {
    return this.charge >= 1
  }
  /** Health of every Host that has not been defeated, including one that reached the door. */
  get hostHealth(): number {
    let h = this.bossEscaped
    for (let i = 0; i < this.lines.length; i++) {
      const at = this.lines[i].boss
      if (at >= 0) {
        h += this.lines[i].ghosts[at].health
      }
    }
    return h
  }

  /** Runs whole fixed steps for the elapsed time. */
  advance(seconds: number): void {
    this.carry = Math.min(this.carry + seconds, STEP * MAX_STEPS)
    while (this.carry >= STEP) {
      this.carry -= STEP
      this.step()
    }
  }

  aim(x: number, z: number): void {
    const dx = x - this.level.lanternX
    const dz = z - this.level.lanternZ
    const l = Math.sqrt(dx * dx + dz * dz)
    if (l > 0.05) {
      this.aimX = dx / l
      this.aimZ = dz / l
    }
  }

  turn(radians: number): void {
    const c = Math.cos(radians)
    const s = Math.sin(radians)
    const x = this.aimX * c - this.aimZ * s
    this.aimZ = this.aimX * s + this.aimZ * c
    this.aimX = x
  }

  fire(): boolean {
    if (this.state !== PLAYING || this.flights.length >= FLIGHTS || this.cool > 0) {
      return false
    }
    const f = new Shot()
    f.id = this.shots
    f.bomb = this.armed
    f.color = this.held
    f.x = this.level.lanternX
    f.z = this.level.lanternZ
    f.dx = this.aimX
    f.dz = this.aimZ
    this.flights.push(f)
    this.shots++
    this.cool = COOLDOWN
    if (this.armed) {
      this.armed = false
      this.charge = 0
    } else {
      this.last = this.held
      this.held = this.next
      this.next = this.pickColor()
    }
    this.events.push(EV_FIRE, f.color, f.bomb ? 1 : 0, 0, f.x, LANTERN_Y, f.z)
    return true
  }

  swap(): boolean {
    if (this.state !== PLAYING || this.held === this.next) {
      return false
    }
    const h = this.held
    this.held = this.next
    this.next = h
    this.events.push(EV_SWAP, this.held)
    return true
  }

  arm(): boolean {
    if (this.state !== PLAYING || !(this.armed || this.ready)) {
      return false
    }
    this.armed = !this.armed
    this.events.push(EV_ARM, this.armed ? 1 : 0)
    return true
  }

  step(): void {
    this.time += STEP
    if (this.state === LOST) {
      this.drain()
      return
    }
    if (this.state !== PLAYING) {
      return
    }
    this.cool = Math.max(0, this.cool - STEP)
    this.slow = Math.max(0, this.slow - STEP)
    this.reverse = Math.max(0, this.reverse - STEP)
    this.beam = Math.max(0, this.beam - STEP)
    this.surge = Math.max(0, this.surge - STEP)
    if (this.level.endless) {
      this.colors = 3 + Number(this.freed >= 45) + Number(this.freed >= 120)
    }
    for (let i = 0; i < this.lines.length && this.state === PLAYING; i++) {
      this.spawn(i)
      this.walk(i)
    }
    if (this.state !== PLAYING) {
      return
    }
    for (let i = 0; i < this.flights.length; i++) {
      if (!this.fly(this.flights[i])) {
        this.flights.splice(i--, 1)
      }
    }
    if (this.level.boss > 0) {
      this.command()
    }
    this.wisp()
    this.keepColors()
    this.checkDanger()
    if (this.cleared && !this.shotLive) {
      this.state = WON
      this.events.push(EV_WIN)
    }
  }

  // ---- the line

  private spawn(i: number): void {
    const line = this.lines[i]
    const lv = this.level
    if (!lv.endless && this.spawned[i] >= lv.total) {
      return
    }
    const n = line.count
    if (n > 0 && line.ghosts[n - 1].d < 0) {
      return
    }
    const r = this.rng
    if (lv.boss > 0 && this.spawned[i] === 0) {
      const b = line.make(0, KIND_BOSS, 0)
      b.d = -SPACING * 0.5
      b.span = BOSS_SPAN
      b.health = lv.boss
      line.insert(n, b)
      this.spawned[i] = 1
      return
    }
    let color = r.int(100) < lv.run ? this.lastColor[i] : r.int(this.colors)
    // Long rows of one color are dull, because there is nothing to think about.
    if (color === this.lastColor[i] && this.alike[i] >= ALIKE && this.colors > 1) {
      color = (color + 1 + r.int(this.colors - 1)) % this.colors
    }
    this.alike[i] = color === this.lastColor[i] ? this.alike[i] + 1 : 1
    this.lastColor[i] = color
    let kind = KIND_PLAIN
    let power = 0
    const roll = r.int(100)
    if (roll < lv.veiled) {
      kind = KIND_VEILED
    } else if (roll < lv.veiled + lv.chained) {
      kind = KIND_CHAINED
    } else if (roll < lv.veiled + lv.chained + lv.wild) {
      kind = KIND_WILD
    } else if (roll < lv.veiled + lv.chained + lv.wild + lv.power) {
      power = 1 + r.int(4)
    }
    const g = line.make(color, kind, power)
    g.d =
      n > 0
        ? Math.min(
            -SPACING * 0.5,
            line.ghosts[n - 1].d - SPACING * 0.5 * (1 + line.ghosts[n - 1].span),
          )
        : -SPACING * 0.5
    line.insert(n, g)
    this.spawned[i] += 1
  }

  /** Distance from the door where the danger starts. */
  near(i: number): number {
    return Math.min(DANGER, this.lines[i].track.length * 0.28)
  }

  /** Current walking speed of a line. */
  pace(i: number): number {
    const line = this.lines[i]
    const lv = this.level
    const done = line.count > 0 ? line.ghosts[0].d / line.track.length : 0
    if (this.rushing[i]) {
      if (done >= lv.rush) {
        this.rushing[i] = false
      } else {
        return lv.speed + 5.0 * Math.min(1, (lv.rush - done) * 5 + 0.08)
      }
    }
    if (this.reverse > 0) {
      return -1.7 * Math.min(1, this.reverse * 2)
    }
    // The pace rises while the level goes on.
    let v = lv.speed * (0.86 + 0.28 * this.progress) * (this.surge > 0 ? 2.2 : 1)
    // A short line hurries, so the board never stays empty.
    const more = lv.endless || this.spawned[i] < lv.total
    if (more && line.count > 0) {
      v +=
        3.0 * Math.max(0, Math.min(1, (lv.rush * 0.75 - line.ghosts[0].d / line.track.length) * 8))
    }
    if (lv.endless) {
      v *= 1 + Math.min(1.2, this.freed * 0.004)
    }
    // The last steps to the door are slower, so a save is always possible.
    const near = this.near(i)
    if (line.left < near) {
      v *= 0.55 + 0.45 * Math.max(0, line.left / near)
    }
    return this.slow > 0 ? v * 0.4 : v
  }

  private walk(i: number): void {
    const line = this.lines[i]
    line.move(this.pace(i) * STEP, STEP)
    for (let k = 0; k < line.count; k++) {
      const g = line.ghosts[k]
      if (!g.joining || g.size < 1) {
        continue
      }
      g.joining = false
      // A match by a shot starts a new chain, but it does not cut one that still runs.
      if (!line.rushing) {
        line.chain = 0
      }
      line.track.at(g.d)
      const x = line.track.x
      const y = line.track.y
      const z = line.track.z
      if (this.match(i, k, false)) {
        this.streak++
        if (this.streak % 5 === 0) {
          this.events.push(EV_STREAK, this.streak, 0, 0, x, y, z)
        }
      } else {
        this.streak = 0
      }
      break
    }
    for (let k = 0; k < line.count; k++) {
      const g = line.ghosts[k]
      if (!g.closed) {
        continue
      }
      const speed = g.pull
      g.closed = false
      g.pull = 0
      if (k + 1 >= line.count) {
        break
      }
      line.track.at(g.d)
      this.events.push(EV_CLASH, i, 0, speed, line.track.x, line.track.y, line.track.z)
      // A match removes ghosts, so the search for the next closed gap starts again.
      if (line.attracts(k) && this.match(i, k, true)) {
        k = -1
      }
    }
    // Each ghost that reaches the door slips through and snuffs a candle. The line keeps walking.
    while (
      this.state === PLAYING &&
      line.count > 0 &&
      line.left <= 0 &&
      !line.ghosts[0].joining &&
      this.reverse <= 0
    ) {
      this.breach(i)
    }
  }

  private match(i: number, k: number, chain: boolean): boolean {
    const line = this.lines[i]
    const color = line.colorAt(k)
    const r = line.group(k, color)
    let lo = Math.floor(r / 1000)
    let hi = r % 1000
    if (hi - lo < 2) {
      return false
    }
    // A rainbow ghost at an end stays when the group is complete without it.
    while (hi - lo > 2 && line.ghosts[hi].kind === KIND_WILD) {
      hi--
    }
    while (hi - lo > 2 && line.ghosts[lo].kind === KIND_WILD) {
      lo++
    }
    // The ones that leave take the color of the group.
    for (let j = lo; j <= hi; j++) {
      const g = line.ghosts[j]
      if (g.kind === KIND_WILD) {
        g.color = color
      }
    }
    const n = hi - lo + 1
    this.combo = ++line.chain
    this.bestCombo = Math.max(this.combo, this.bestCombo)
    let points = (n * 10 + (n > 3 ? (n - 3) * 20 : 0) + (chain ? 60 : 0)) * Math.min(this.combo, 10)
    line.track.at((line.ghosts[lo].d + line.ghosts[hi].d) * 0.5)
    if (!chain && this.streak >= 2) {
      points += 20 * Math.min(10, this.streak)
    }
    this.events.push(EV_MATCH, n, this.combo, points, line.track.x, line.track.y, line.track.z)
    this.score += points
    this.fill((0.01 * n + (chain ? 0.04 : 0)) * this.level.chime)
    this.clear(i, lo, hi, false)
    return true
  }

  /** Frees a range. A chained ghost loses its chain first unless the light is strong. */
  private clear(i: number, lo: number, hi: number, strong: boolean): number {
    const line = this.lines[i]
    let order = 0
    let burstAt = -1000.0
    if (lo > 0 && line.ghosts[lo - 1].kind === KIND_VEILED) {
      this.unmask(line, lo - 1)
    }
    if (hi + 1 < line.count && line.ghosts[hi + 1].kind === KIND_VEILED) {
      this.unmask(line, hi + 1)
    }
    const boss = strong ? -1 : bossBeside(line, lo, hi)
    if (boss >= 0) {
      this.hurt(line, line.ghosts[boss], 1)
    }
    for (let k = hi; k >= lo; k--) {
      const g = line.ghosts[k]
      line.track.at(g.d)
      if (g.kind === KIND_BOSS) {
        this.hurt(line, g, 2)
        continue
      }
      if (g.kind === KIND_CHAINED && !strong) {
        this.unmask(line, k)
        continue
      }
      this.events.push(EV_POP, g.color, order++, 0, line.track.x, line.track.y, line.track.z)
      if (g.power === POWER_BURST) {
        burstAt = g.d
      } else if (g.power > 0) {
        this.usePower(g.power, line.track)
      }
      line.remove(k)
      this.freed++
    }
    if (burstAt > -999.0) {
      line.track.at(burstAt)
      this.usePower(POWER_BURST, line.track)
      order += this.blast(line.track.x, line.track.z)
    }
    return order
  }

  private hurt(line: Line, g: Ghost, by: number): void {
    g.health = g.health > by ? g.health - by : 0
    this.score += 150
    line.track.at(g.d)
    this.events.push(EV_BOSS, 0, g.health, 150, line.track.x, line.track.y, line.track.z)
  }

  /** Orders of the boss, and its end when it has no health or no followers. */
  private command(): void {
    this.bossWait -= STEP
    // An order does not take away a match that is on its way, but quick shots cannot stop the boss.
    const order = this.bossWait <= 0 && (!this.busy || this.bossWait < -PATIENCE)
    if (order) {
      this.bossWait = BOSS_WAIT
      this.orders++
    }
    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i]
      const at = line.boss
      if (at < 0) {
        continue
      }
      const g = line.ghosts[at]
      const t = line.track
      t.at(Math.max(0, g.d))
      if (g.health <= 0 || (line.count === 1 && this.spawned[i] >= this.level.total)) {
        line.remove(at)
        this.score += 1000
        this.freed++
        this.slow = 5
        this.events.push(EV_BOSS, 3, 0, 1000, t.x, t.y, t.z)
        this.uncloak(line)
        continue
      }
      if (order && this.orders % 2 === 0) {
        this.uncloak(line)
        t.at(Math.max(0, g.d))
      }
      if (!order || t.hidden) {
        continue
      }
      if (this.orders % 2 === 0) {
        this.surge = SURGE
      } else if (this.beam <= 0) {
        cloak(line, at + GUARD)
      } else {
        continue // True Sight looks through every veil
      }
      this.events.push(EV_BOSS, this.orders % 2 === 0 ? 2 : 1, g.health, 0, t.x, t.y, t.z)
    }
  }

  /** True while a shot flies or joins a line. */
  private get busy(): boolean {
    return this.shotLive || this.lines.some((l) => l.ghosts.some((g) => g.joining))
  }

  /** Lifts the veils of the boss, or all of them. */
  private uncloak(line: Line, all = false): void {
    for (let k = 0; k < line.count; k++) {
      const g = line.ghosts[k]
      if (g.kind === KIND_VEILED && (all || g.cast)) {
        this.unmask(line, k)
      }
    }
  }

  private unmask(line: Line, k: number): void {
    const g = line.ghosts[k]
    g.kind = KIND_PLAIN
    g.cast = false
    line.track.at(g.d)
    this.events.push(EV_FREED, g.color, 0, 0, line.track.x, line.track.y, line.track.z)
  }

  private usePower(p: number, t: Track): void {
    if (p === POWER_SLOW) {
      this.slow = 7
    } else if (p === POWER_REVERSE) {
      this.reverse = 1.7
    } else if (p === POWER_BEAM) {
      this.beam = 12
    }
    this.events.push(EV_POWER, p, 0, 0, t.x, t.y, t.z)
    if (p === POWER_BEAM) {
      for (const line of this.lines) {
        this.uncloak(line, true)
      }
    }
  }

  /** Frees every visible ghost near a point. */
  private blast(x: number, z: number): number {
    let n = 0
    this.blasts++
    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i]
      for (let k = line.count - 1; k >= 0; k--) {
        if (k >= line.count) {
          continue
        }
        line.track.at(line.ghosts[k].d)
        const dx = line.track.x - x
        const dz = line.track.z - z
        if (!line.track.hidden && dx * dx + dz * dz < BURST_RADIUS * BURST_RADIUS) {
          n += this.clear(i, k, k, true)
        }
      }
    }
    // n holds the ghosts of blasts that this one started, so only the first one scores.
    if (--this.blasts === 0) {
      this.score += n * 15
    }
    return n
  }

  private fill(v: number): void {
    if (this.armed || this.charge >= 1) {
      return
    }
    this.charge = Math.min(1, this.charge + v)
    if (this.charge >= 1) {
      this.events.push(EV_READY)
    }
  }

  private breach(i: number): void {
    const line = this.lines[i]
    const g = line.ghosts[0]
    const boss = g.kind === KIND_BOSS
    if (boss || this.candles <= 1) {
      this.fallen = {
        lines: this.lines.map((l) => l.ghosts.map((ghost) => Object.assign(new Ghost(), ghost))),
        escaped: this.escaped,
        bossEscaped: this.bossEscaped,
      }
    }
    if (boss) {
      this.bossEscaped += g.health
      this.candles = 0
    } else {
      this.candles--
    }
    this.combo = 0
    this.streak = 0
    const packed = g.kind * 8 + g.color
    line.remove(0)
    this.escaped++
    line.track.at(line.track.length)
    this.events.push(EV_BREACH, this.candles, i, packed, line.track.x, line.track.y, line.track.z)
    if (this.candles <= 0) {
      this.state = LOST
      this.events.push(EV_LOSE)
    }
  }

  /** Takes a loss back once: one candle burns again and the line rolls away from the door. */
  revive(): boolean {
    const was = this.fallen
    if (this.state !== LOST || !was) {
      return false
    }
    this.fallen = null
    for (let i = 0; i < this.lines.length; i++) {
      this.lines[i].ghosts = was.lines[i]
    }
    this.escaped = was.escaped
    this.bossEscaped = was.bossEscaped
    this.flights.length = 0
    this.candles = 1
    this.state = PLAYING
    this.reverse = CONTINUE_ROLL
    this.surge = 0
    return true
  }

  /** After a loss, the remaining ghosts keep walking through the open door. */
  private drain(): void {
    const move = Math.max(1.8, this.level.speed * 2.4) * STEP
    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i]
      for (let k = 0; k < line.count; k++) {
        line.ghosts[k].d += move
      }
      while (line.count > 0 && line.ghosts[0].d >= line.track.length + DOOR_PAST) {
        line.remove(0)
        this.escaped++
      }
    }
  }

  private checkDanger(): void {
    let now = false
    for (let i = 0; i < this.lines.length; i++) {
      if (this.lines[i].left < this.near(i)) {
        now = true
      }
    }
    if (now !== this.danger) {
      this.danger = now
      this.events.push(EV_DANGER, now ? 1 : 0)
    }
  }

  // ---- the shot

  /** Finds the first visible ghost on a straight path. */
  trace(x: number, z: number, dx: number, dz: number, reach: number): boolean {
    let best = reach
    this.hitLine = -1
    const r = REACH
    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i]
      const t = line.track
      for (let k = 0; k < line.count; k++) {
        const d = line.ghosts[k].d
        if (d < 0) {
          break
        }
        t.at(d)
        if (t.hidden) {
          continue
        }
        const ox = t.x - x
        const oz = t.z - z
        const along = ox * dx + oz * dz
        if (along < 0) {
          continue
        }
        const miss = ox * ox + oz * oz - along * along
        if (miss >= r * r) {
          continue
        }
        const at = Math.max(0, along - Math.sqrt(r * r - miss))
        if (at < best) {
          best = at
          this.hitLine = i
          this.hitIndex = k
          this.hitFront = (x + dx * at - t.x) * t.tx + (z + dz * at - t.z) * t.tz >= 0
        }
      }
    }
    this.hitAt = best
    return this.hitLine >= 0
  }

  /** Finds where the held ghost would land. Returns the size of the group it would make, 0 for no ghost. */
  landing(): number {
    this.landLine = -1
    if (!this.trace(this.level.lanternX, this.level.lanternZ, this.aimX, this.aimZ, 30)) {
      return 0
    }
    const line = this.lines[this.hitLine]
    const n = line.meet(this.hitIndex, this.hitFront, this.held)
    this.landLine = this.hitLine
    this.landLo = line.lo
    this.landHi = line.hi
    return n
  }

  /** Moves a shot. Returns false when its flight ends. */
  private fly(f: Shot): boolean {
    const reach = SHOT_SPEED * STEP
    if (this.trace(f.x, f.z, f.dx, f.dz, reach)) {
      const i = this.hitLine
      const k = this.hitIndex
      f.x += f.dx * this.hitAt
      f.z += f.dz * this.hitAt
      this.hits++
      if (f.gaps > 0) {
        const bonus = 100 * f.gaps
        this.score += bonus
        this.fill(0.08)
        this.events.push(EV_GAP, f.gaps, 0, bonus, f.x, LANTERN_Y, f.z)
      }
      if (f.bomb) {
        const n = this.blast(f.x, f.z)
        this.events.push(EV_BANISH, n, 0, 0, f.x, LANTERN_Y, f.z)
      } else {
        this.join(f, i, k, this.hitFront)
      }
      return false
    }
    this.countGaps(f, reach)
    f.x += f.dx * reach
    f.z += f.dz * reach
    const wx = f.x - this.wispX
    const wz = f.z - this.wispZ
    if (this.wispLeft > 0 && wx * wx + wz * wz < (WISP_RADIUS + RADIUS) * (WISP_RADIUS + RADIUS)) {
      this.wispLeft = 0
      this.score += 250
      this.fill(0.15)
      this.events.push(EV_WISP, 2, 0, 250, this.wispX, 0.6, this.wispZ)
    }
    if (Math.abs(f.x) > BOARD_X + 1 || Math.abs(f.z) > BOARD_Z + 1) {
      this.streak = 0
      this.events.push(EV_MISS, f.color, 0, 0, f.x, LANTERN_Y, f.z)
      return false
    }
    return true
  }

  private join(f: Shot, i: number, k: number, front: boolean): void {
    const line = this.lines[i]
    const g = line.make(f.color, KIND_PLAIN, 0)
    const other = line.ghosts[k]
    // With no size it fits between two touching ghosts, then it grows and they make room.
    g.size = 0
    g.d = other.d + (front ? 0.5 : -0.5) * SPACING * other.size * other.span
    g.fromX = f.x
    g.fromZ = f.z
    g.joining = true
    // Behind the last ghost of a waiting part, the open space is now behind the new ghost.
    if (!front && other.gap) {
      other.gap = false
      g.gap = true
    }
    line.insert(front ? k : k + 1, g)
    this.events.push(EV_JOIN, g.color, g.id, 0, f.x, LANTERN_Y, f.z)
  }

  /** Counts gaps inside a line that the shot flies through. */
  private countGaps(f: Shot, reach: number): void {
    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i]
      const t = line.track
      for (let k = 0; k + 1 < line.count; k++) {
        const a = line.ghosts[k].d
        const b = line.ghosts[k + 1].d
        if (b < 0) {
          break
        }
        if (a - b < SPACING * 1.9 || line.ghosts[k].id * 2 + i === f.gapAt) {
          continue
        }
        for (let d = b; d < a; d += 0.2) {
          t.at(d)
          const along = (t.x - f.x) * f.dx + (t.z - f.z) * f.dz
          if (along < 0 || along >= reach || t.hidden) {
            continue
          }
          const side = (t.x - f.x) * f.dz - (t.z - f.z) * f.dx
          if (Math.abs(side) < 0.11) {
            f.gaps++
            f.gapAt = line.ghosts[k].id * 2 + i
            return
          }
        }
      }
    }
  }

  // ---- small extras

  private wisp(): void {
    if (this.wispLeft > 0) {
      this.wispLeft -= STEP
      if (this.wispLeft <= 0) {
        this.events.push(EV_WISP, 0, 0, 0, this.wispX, 0.6, this.wispZ)
      }
      return
    }
    this.wispWait -= STEP
    if (this.wispWait > 0) {
      return
    }
    // One place for each try, because the search reads whole paths.
    const x = (this.wispRng.unit() * 2 - 1) * (BOARD_X - 1)
    const z = (this.wispRng.unit() * 2 - 1) * (BOARD_Z - 1)
    if (!this.open(x, z) || this.sees?.(x, z) === false) {
      this.wispWait = 0.05
      return
    }
    this.wispWait = 14 + this.wispRng.unit() * 10
    this.wispX = x
    this.wispZ = z
    this.wispLeft = 9
    this.events.push(EV_WISP, 1, 0, 0, x, 0.6, z)
  }

  /** True for a place that is clear of the lantern, the ghost that waits beside it, and every track. */
  private open(x: number, z: number): boolean {
    const lx = x - this.level.lanternX
    const lz = z - this.level.lanternZ
    if (lx * lx + lz * lz < 6.8) {
      return false
    }
    for (let i = 0; i < this.lines.length; i++) {
      const t = this.lines[i].track
      for (let d = 0; d < t.length; d += 0.4) {
        t.at(d)
        const dx = t.x - x
        const dz = t.z - z
        if (dx * dx + dz * dz < 1.0) {
          return false
        }
      }
    }
    return true
  }

  /** Colors that are still on the board, as bits. */
  colorsLeft(): number {
    let bits = 0
    for (let i = 0; i < this.lines.length; i++) {
      const g = this.lines[i].ghosts
      for (let k = 0; k < g.length; k++) {
        if (g[k].kind !== KIND_WILD && g[k].kind !== KIND_BOSS) {
          bits |= 1 << g[k].color
        }
      }
    }
    return bits
  }

  /** A color that is on the board. Colors near the front come more often, and three times the same is rare. */
  private pickColor(): number {
    let bits = this.colorsLeft()
    const r = this.rng
    for (let i = 0; i < this.flights.length; i++) {
      bits |= 1 << this.flights[i].color
    }
    if (bits === 0) {
      return r.int(this.colors)
    }
    let c = this.anyOf(bits)
    if (r.int(100) < 60) {
      const g = this.lines[r.int(this.lines.length)].ghosts
      if (g.length > 0) {
        const k = r.int(Math.min(HEAD, g.length))
        if (g[k].kind !== KIND_WILD && g[k].kind !== KIND_BOSS) {
          c = g[k].color
        }
      }
    }
    return c === this.next && c === this.last ? this.anyOf(bits) : c
  }

  private anyOf(bits: number): number {
    let n = 0
    for (let c = 0; c < 8; c++) {
      n += (bits >> c) & 1
    }
    let k = this.rng.int(n)
    for (let c = 0; c < 8; c++) {
      if (((bits >> c) & 1) === 1 && k-- === 0) {
        return c
      }
    }
    return 0
  }

  /** The lantern never holds a color that has left the board. */
  private keepColors(): void {
    const bits = this.colorsLeft()
    if (bits === 0 || this.shotLive) {
      return
    }
    if ((bits & (1 << this.held)) === 0) {
      this.held = this.anyOf(bits)
    }
    if ((bits & (1 << this.next)) === 0) {
      this.next = this.anyOf(bits)
    }
  }

  /** One number for the full state. Equal runs give equal numbers. */
  hash(): number {
    let h = 2_166_136_261
    const mix = (v: number): void => {
      h = Math.imul(h ^ v, 16_777_619)
    }
    for (const line of this.lines) {
      for (const g of line.ghosts) {
        mix(Math.round(g.d * 4096))
        mix(g.color * 8 + g.kind)
      }
    }
    mix(this.score)
    mix(this.held * 8 + this.next)
    return h >>> 0
  }
}
