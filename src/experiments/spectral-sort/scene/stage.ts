// Shows the rules as a scene: places ghosts, furniture, the lantern and the lamps.
import { isCoarsePointer } from '../../shared/platform/device.ts'
import { COLOR_B, COLOR_G, COLOR_R, GHOSTS, type ModelName } from '../config/models.ts'
import type { Room } from '../config/rooms.ts'
import { type Ghost, KIND_BOSS, KIND_CHAINED, KIND_VEILED, KIND_WILD } from '../simulation/line.ts'
import {
  BOARD_X,
  BOARD_Z,
  BURST_RADIUS,
  LANTERN_Y,
  type Level,
  PLAYING,
  REACH,
  type Shot,
  type Sim,
} from '../simulation/sim.ts'
import type { Track } from '../simulation/track.ts'
import { Actor, clamp, LEAN, paint, ramp, wrap } from './actor.ts'
import type { Batch } from './batch.ts'
import { DECK } from './carpet.ts'
import { LAMP_COUNT } from './lamps.ts'
import { DISC, RING, SOFT, STAR } from './sparks.ts'
import { Spirits } from './spirits.ts'
import { WALL } from './walls.ts'
import type { World } from './world.ts'

const SHEET = 4
const HOST = 5
/** Marks above ghosts: a chain, then the four powers. */
const SIGNS: readonly ModelName[] = ['chain', 'hourglass', 'arrow', 'eye', 'bomb']
const SLOT_X: readonly number[] = [-1.09, -0.52, 0.02, 0.55, 1.09, 1.12, 1.07, 0.35, -0.42, -1.1]
const SLOT_Z: readonly number[] = [-1.16, -1.24, -1.27, -1.23, -1.14, 0.1, 1.13, 1.22, 1.22, 1.08]

const DOOR = 0.86
const DOOR_TALL = 0.8 // low enough to see the row of ghosts behind it
const RAINBOW = 2 // tells the shader to draw all colors, one above the other
const STONE = 0.86 // size of a crypt
const GATE = 0.22 * STONE // from the middle of a gate to the first bay behind it
const BAY = 1.2 * STONE
const OVERLAP = 0.06
const TOUCH_SIGN = 1.35 // signs are larger on a phone
const CRYPT = 2 // furniture keeps this distance from the middle of a crypt
const STOOL = 0.17 // height of the cushion for the next ghost
const SIZE: number = 1.08
const SLIP: number = 0.35 // time for a ghost to step through the doorway into the light
const SLIP_PAST: number = 0.45 // distance past the door where it vanishes
const DOOR_FADE_SPAN: number = 0.75
const ROOF: number = 0.4 // step of the table for low roofs
const NEXT_X: number = -1.42 // where the next ghost waits beside the lantern, to the left and behind
const NEXT_Z: number = 0.74

const shapeOf = (g: { readonly kind: number; readonly color: number }): number => {
  if (g.kind === KIND_BOSS) {
    return HOST
  }
  return g.kind === KIND_VEILED || g.kind === KIND_WILD ? SHEET : g.color
}

/** True when no lower path goes through here. The own ramp does not count. */
function free(level: Level, own: Track, at: number): boolean {
  const { x, y, z } = own
  for (let i = 0; i < level.tracks.length; i++) {
    const t = level.tracks[i]
    for (let d = 0; d < t.length; d += 0.3) {
      if (t === own && Math.abs(d - at) < 4) {
        continue
      }
      t.at(d)
      const dx = t.x - x
      const dz = t.z - z
      if (t.y < y - 0.35 && dx * dx + dz * dz < 1.45) {
        return false
      }
    }
  }
  return true
}

/** Solid blocks under the raised parts. They leave an opening where a lower path goes through. */
function posts(level: Level, b: Batch): void {
  b.mesh('post')
  for (const t of level.tracks) {
    for (let d = 0; d < t.length; d += 0.5) {
      t.at(d - 0.25)
      let low = t.y
      t.at(d + 0.25)
      low = Math.min(low, t.y)
      t.at(d)
      if (low < 0.2 || !free(level, t, d)) {
        continue
      }
      t.at(d) // free() moves the same track
      b.x = t.x
      b.y = 0
      b.z = t.z
      b.yaw = Math.atan2(t.tx, t.tz)
      b.tall = low - 0.12
      b.add()
    }
  }
}

export class Stage {
  readonly scene: World
  recoil = 0 // 1 when the lantern shoots
  hurt = 0 // 1 when the boss was hit
  welcome = false // after a win all doors stand open
  /** Where the next ghost waits. */
  nextX = 0
  nextZ = 0
  private tall = false // the player looks along the long side of the board
  private lampX: number[] = []
  private lampZ: number[] = []
  private facing = 0 // smooth lantern heading
  private facingV = 0
  private kick = 0 // spring of the lantern after a shot
  private kickV = 0
  private seat = 1 // 0 to 1: the next ghost hops into the bowl
  private swapping = false
  private readonly cast: Map<number, Actor> = new Map<number, Actor>() // by line and ghost
  private readonly spare: Actor[] = []
  private readonly escaping: { line: number; kind: number; color: number; age: number }[] = []
  private frame = 0
  private roofX: number[] = []
  private roofZ: number[] = []
  private roofY: number[] = [] // places with a roof
  private ramps: number[] = [] // x, y, z of raised parts
  private roofs: number[][] = [] // how far ghosts bow along each line
  private rider: Actor = new Actor()
  private waiting: Actor = new Actor()
  private turns = 8
  private doorOpen: number[] = []
  private doorPulse = 0
  private readonly spirits: Spirits
  private readonly touch = isCoarsePointer()
  private gates = 0 // the lamps up to this one stand at doors and gates

  constructor(world: World) {
    this.scene = world
    this.spirits = new Spirits(world)
  }

  /** Builds the paths and the furniture. */
  build(room: Room, level: Level): void {
    const s = this.scene
    s.setRoom(room)
    s.lay(level.tracks)
    s.sparks.clear()
    this.spirits.clear()
    this.cast.clear()
    this.escaping.length = 0
    this.welcome = false
    this.rider.reset(3)
    this.waiting.reset(8)
    this.doorOpen = level.tracks.map(() => 0)
    this.dress(room, level)
    this.facing = this.facingV = this.kick = this.kickV = this.recoil = 0
    this.seat = 1
    this.swapping = false
    this.findRoofs(level)
  }

  /** Puts bridges, doors and furniture. They depend on the side from which the player looks. */
  private dress(room: Room, level: Level): void {
    const b = this.scene.props
    const tall = this.scene.camera.yaw > 0
    this.tall = tall
    this.lampX = []
    this.lampZ = []
    b.clear()
    posts(level, b)
    for (const t of level.tracks) {
      this.door(t, b)
    }
    for (const t of level.tracks) {
      this.crypts(t, room, b)
    }
    this.gates = this.lampX.length
    if (!this.scene.camera.hero) {
      const { yaw } = this.scene.camera // not the direction of now, which moves during the entrance
      b.mesh('stool')
      b.x = level.lanternX + Math.cos(yaw) * NEXT_X + Math.sin(yaw) * NEXT_Z
      b.y = 0
      b.z = level.lanternZ - Math.sin(yaw) * NEXT_X + Math.cos(yaw) * NEXT_Z
      b.yaw = yaw
      b.add()
    }
    const hearth = !tall && room.walls.long[3] === 'wall_fire' // nothing stands before the fire
    room.props.forEach((name, i) => {
      // The place in the middle near the player stays empty.
      if (!((i === 2 && hearth) || (i === 5 && tall) || this.scene.camera.hero)) {
        this.furnish(name, i, level, b)
      }
    })
    b.upload()
  }

  /** Ghosts are a little smaller on a tall screen, where the line runs up and down and they stand behind each other. */
  private get scale(): number {
    return this.tall ? SIZE * 0.9 : SIZE
  }

  /** Finds where a path has a roof: in a tunnel or under a bridge. */
  private findRoofs(level: Level): void {
    this.roofs = []
    this.roofX = []
    this.roofZ = []
    this.roofY = []
    this.ramps = []
    for (let i = 0; i < level.tracks.length; i++) {
      const s = level.tracks[i]
      const under: number[] = []
      for (let d = 0; d < s.length; d += ROOF) {
        s.at(d)
        if (s.hidden) {
          under.push(d)
        }
        if (s.y > 0.2) {
          this.ramps.push(s.x, s.y, s.z)
        }
      }
      for (let k = 0; k < level.tracks.length; k++) {
        const t = level.tracks[k]
        const high: number[] = []
        for (let q = 0; q < t.length; q += 0.4) {
          t.at(q)
          if (t.y > 0.9) {
            high.push(t.x, t.y, t.z)
          }
        }
        for (let d = 0; high.length > 0 && d < s.length; d += 0.4) {
          s.at(d)
          const x = s.x
          const y = s.y
          const z = s.z
          for (let q = 0; q < high.length; q += 3) {
            const dx = high[q] - x
            const dz = high[q + 2] - z
            if (high[q + 1] - y > 0.9 && dx * dx + dz * dz < 0.16) {
              under.push(d)
              break
            }
          }
        }
      }
      for (let q = 0; q < under.length; q++) {
        s.at(under[q])
        this.roofX.push(s.x)
        this.roofZ.push(s.z)
        this.roofY.push(s.y)
      }
      // The table keeps how far a ghost bows, so a frame only reads it.
      const bow: number[] = []
      for (let d = 0; d < s.length + ROOF; d += ROOF) {
        let near = 9
        for (let q = 0; q < under.length; q++) {
          near = Math.min(near, Math.abs(under[q] - d))
        }
        bow.push(Math.max(0, Math.min(1, (2.3 - near) / 0.9)))
      }
      this.roofs.push(bow)
    }
  }

  /** 1 under a roof, 0 far from it. */
  private duck(line: number, d: number): number {
    const r = this.roofs[line]
    const f = Math.max(0, Math.min(r.length - 1.001, d / ROOF))
    const i = Math.floor(f)
    return r[i] + (r[i + 1] - r[i]) * (f - i)
  }

  /** 1 when a place on a path has a roof close above. */
  private cover(x: number, z: number, y: number): number {
    for (let i = 0; i < this.roofX.length; i++) {
      const dx = this.roofX[i] - x
      const dz = this.roofZ[i] - z
      if (dx * dx + dz * dz < 1.9 && Math.abs(this.roofY[i] - y) < 0.6) {
        return 1
      }
    }
    return 0
  }

  /** Height of a shot on levels with bridges: over ramps, below decks, and up to the ghost it will meet. */
  private climb(sim: Sim, f: Shot): number {
    const r = this.ramps
    if (r.length === 0) {
      return 0
    }
    let first = 3.6
    let goal = 0
    for (let i = 0; i < sim.lines.length; i++) {
      const line = sim.lines[i]
      const t = line.track
      for (let k = 0; k < line.count; k++) {
        if (line.ghosts[k].d < 0) {
          continue
        }
        t.at(line.ghosts[k].d)
        const dx = t.x - f.x
        const dz = t.z - f.z
        const along = dx * f.dx + dz * f.dz
        if (t.hidden || along < 0 || along >= first || Math.abs(dx * f.dz - dz * f.dx) > REACH) {
          continue
        }
        first = along
        goal = t.y
      }
    }
    let up = goal * ramp((3.6 - first) / 2.4)
    for (let i = 0; i < r.length; i += 3) {
      // Only ramps that the shot crosses, and only where it cannot go under.
      const dx = r[i] - f.x
      const dz = r[i + 2] - f.z
      if (r[i + 1] > 1.15 || Math.abs(dx * f.dz - dz * f.dx) > 0.95) {
        continue
      }
      up = Math.max(up, (r[i + 1] + 0.1) * ramp((2.0 - Math.sqrt(dx * dx + dz * dz)) / 1.1))
    }
    return up
  }

  private door(t: Track, b: Batch): void {
    t.at(t.length)
    b.mesh('door')
    b.x = t.x + t.tx * 0.35
    b.y = t.y
    b.z = t.z + t.tz * 0.35
    b.yaw = this.doorYaw(t)
    b.wide = DOOR
    b.tall = DOOR_TALL
    b.add()
    this.light(t.x - t.tx * 0.5, t.z - t.tz * 0.5)
  }

  /** A door stands across the path, but it turns a little so that the player sees into it. */
  private doorYaw(t: Track): number {
    const across = Math.atan2(-t.tx, -t.tz)
    const off = wrap(this.scene.camera.yaw - across)
    // The side where the ghosts go in always turns to the player, more so when it looks away.
    return across + clamp(off, Math.abs(off) > Math.PI / 2 ? 0.75 : 0.58)
  }

  /** A crypt stands over each hidden part of a path: the one at the start, and the tunnels on the way. */
  private crypts(t: Track, room: Room, b: Batch): void {
    let from = -1
    for (let d = 0; d < t.length; d += 0.05) {
      t.at(d)
      if (t.hidden && from < 0) {
        from = d
      } else if (!t.hidden && from >= 0) {
        this.crypt(t, from, d, room, b)
        from = -1
      }
    }
  }

  private crypt(t: Track, from: number, to: number, room: Room, b: Batch): void {
    const [red = 0, green = 0, blue = 0] = room.stone
    const put = (model: ModelName, px: number, pz: number, heading: number, low = 0) => {
      b.mesh(model)
      b.x = px
      b.z = pz
      b.y = -low
      b.yaw = heading
      b.wide = b.tall = STONE
      b.soft = WALL
      // Gray stone with some of the color of the room.
      b.r = 0.17 + red * 0.5
      b.g = 0.18 + green * 0.5
      b.b = 0.21 + blue * 0.5
      b.add()
    }
    t.at(to)
    const { x, z } = t
    let yaw = Math.atan2(t.tx, t.tz)
    put('gate', x, z, yaw)
    this.light(x + t.tx * 0.9, z + t.tz * 0.9)
    let span = to - GATE
    const through = from > 0
    if (through) {
      t.at(from)
      yaw = Math.atan2(x - t.x, z - t.z)
      put('gate', t.x, t.z, yaw + Math.PI)
      span = Math.hypot(x - t.x, z - t.z) - GATE * 2
    }
    // The bays overlap so that the last one stops at the end wall. A small gap between two does not show.
    const bays = Math.max(1, Math.ceil(span / (BAY - OVERLAP) - 0.1))
    const step = bays > 1 ? (span - BAY) / (bays - 1) : 0
    const back = (d: number, model: ModelName, low = 0) =>
      put(model, x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, yaw, low)
    for (let i = 0; i < bays; i++) {
      // Where two bays overlap, one is under the other.
      back(GATE + i * step, 'vault', i * 0.004)
    }
    const end = Math.max(span, BAY)
    back(GATE + (through ? end / 2 : end), 'crypt_end')
  }

  private light(x: number, z: number): void {
    if (this.lampX.length < LAMP_COUNT - 1) {
      this.lampX.push(x)
      this.lampZ.push(z)
    }
  }

  private furnish(model: ModelName, slot: number, level: Level, b: Batch): void {
    // Wide pieces need more room. A piece moves out a little until it is clear of all paths.
    const clear: number = model === 'organ' || model === 'fence' ? 2.05 : 1.72
    let x = 0
    let z = 0
    let open = false
    // A tall piece also hides the floor behind it.
    const { yaw, tilt } = this.scene.camera
    const behind = (b.height(model) * 1.28) / Math.tan(tilt)
    const awayX = -Math.sin(yaw)
    const awayZ = -Math.cos(yaw)
    for (let out = 0.94; out < 1.34 && !open; out += 0.05) {
      x = SLOT_X[slot] * (BOARD_X + 0.9) * out
      z = SLOT_Z[slot] * (BOARD_Z + 0.4) * out
      open = true
      for (let i = 0; i < level.tracks.length && open; i++) {
        const t = level.tracks[i]
        for (let d = 0; d < t.length; d += 0.5) {
          t.at(d)
          let dx = t.x - x
          let dz = t.z - z
          const room = t.hidden ? Math.max(clear, CRYPT) : clear
          const near = dx * dx + dz * dz < room * room
          const along = Math.max(0, Math.min(behind, dx * awayX + dz * awayZ))
          dx -= along * awayX
          dz -= along * awayZ
          if (near || dx * dx + dz * dz < 1.1) {
            open = false
            break
          }
        }
      }
    }
    if (!open) {
      return
    }
    b.mesh(model)
    b.x = x
    b.y = 0
    b.z = z
    b.yaw = Math.atan2(-x, -z + 7) + Math.sin(slot * 2.4) * 0.25
    b.wide = b.tall = 1.28
    b.add()
    if (model === 'candelabra' || model === 'candles' || model === 'pumpkin') {
      this.light(x, z)
    }
  }

  /** Fills the scene for this frame. */
  show(sim: Sim, dt: number, aiming: boolean): void {
    const s = this.scene
    s.time += dt
    s.camera.intro = Math.max(0, s.camera.intro - dt / 1.5)
    this.hurt = Math.max(0, this.hurt - dt * 2.4)
    s.camera.place(s.time)
    if (s.room && this.tall !== s.camera.yaw > 0) {
      this.dress(s.room, sim.level)
    }
    s.sparks.begin(dt)
    s.actors.clear()
    s.actors.near = s.camera.hero !== null // the title shows few ghosts, and they are large
    const size = aiming && sim.state === PLAYING && !sim.armed ? sim.landing() : 0
    this.ghosts(sim, dt, size >= 3)
    this.slips(sim, dt)
    this.lantern(sim, dt)
    this.shots(sim, dt)
    this.spirits.show(dt, this.scale, this.tall)
    this.doors(sim, dt)
    this.dust(dt)
    if (sim.wispLeft > 0) {
      this.wisp(sim)
    }
    if (aiming && sim.state === PLAYING) {
      this.aim(sim, size)
    }
    this.lamps(sim)
  }

  /** Pushes the ghosts around a place. */
  jolt(sim: Sim, x: number, z: number, reach: number, power: number): void {
    for (let i = 0; i < sim.lines.length; i++) {
      const line = sim.lines[i]
      for (let k = 0; k < line.count; k++) {
        const g = line.ghosts[k]
        const a = this.cast.get(g.id * 2 + i)
        if (g.d < 0 || !a) {
          continue
        }
        line.track.at(g.d)
        const dx = line.track.x - x
        const dz = line.track.z - z
        const d = Math.sqrt(dx * dx + dz * dz)
        if (d < reach) {
          a.jolt(dx / Math.max(0.2, d), dz / Math.max(0.2, d), power * (1 - d / reach))
        }
      }
    }
  }

  private actor(id: number): Actor {
    let a = this.cast.get(id)
    if (!a) {
      a = this.spare.pop() ?? new Actor()
      a.reset(id)
      this.cast.set(id, a)
    }
    return a
  }

  private headingFor(tx: number, tz: number): number {
    // Walks along the runner, but turns the face a little to the camera, so the player can see who it is.
    const cam = this.scene.camera
    const way = Math.atan2(tx, tz)
    return cam.yaw + clamp(wrap(way - cam.yaw) * 0.45, 0.72)
  }

  private ghosts(sim: Sim, dt: number, match: boolean): void {
    const b = this.scene.actors
    this.frame++
    for (let c = 0; c < GHOSTS.length; c++) {
      b.mesh(GHOSTS[c])
      for (let i = 0; i < sim.lines.length; i++) {
        const line = sim.lines[i]
        for (let k = 0; k < line.count; k++) {
          const g = line.ghosts[k]
          if (shapeOf(g) === c) {
            const chosen = match && i === sim.landLine && k >= sim.landLo && k <= sim.landHi
            this.ghost(b, sim, i, g, dt, chosen)
          }
        }
      }
    }
    if (this.frame % 90 === 0) {
      this.forget()
    }
    this.extras(sim, b)
  }

  /** Takes back the actors of ghosts that left. */
  private forget(): void {
    const ids = [...this.cast.keys()]
    for (let i = 0; i < ids.length; i++) {
      const a = this.cast.get(ids[i])!
      if (a.seen < this.frame - 60) {
        this.spare.push(a)
        this.cast.delete(ids[i])
      }
    }
  }

  private ghost(b: Batch, sim: Sim, line: number, g: Ghost, dt: number, chosen: boolean): void {
    if (g.d < 0) {
      return
    }
    const t = sim.lines[line].track
    t.at(g.d)
    const time = this.scene.time
    const left = t.length - g.d
    const a = this.actor(g.id * 2 + line)
    a.seen = this.frame
    let x = t.x
    let z = t.z
    let y = t.y + DECK
    // It comes out of the dark at the start and shrinks smoothly as it steps into the door.
    const doorFade = Math.max(0, Math.min(1, (left + SLIP_PAST) / DOOR_FADE_SPAN))
    let size = this.scale * g.span * Math.min(1, g.d * 1.6 + 0.2) * doorFade
    if (size < 0.01) {
      return
    }
    const low = this.duck(line, g.d)
    if (g.joining) {
      // It hops over its new neighbors and grows as they make room, so nothing overlaps.
      const u = g.size
      x = g.fromX + (t.x - g.fromX) * u
      z = g.fromZ + (t.z - g.fromZ) * u
      y += Math.sin(Math.min(1, 0.35 + u * 0.65) * Math.PI) * 0.85 * (1 - low * 0.45)
      size *= 0.84 + 0.16 * u
    }
    a.fear += ((left < sim.near(line) * 0.6 ? 1.0 : 0.0) - a.fear) * Math.min(1, dt * 4)
    a.joy += ((chosen ? 1.0 : 0.0) - a.joy) * Math.min(1, dt * 12)
    // Ghosts near a shot look at it. Ghosts in the way of the aim look at the lantern.
    let lx = sim.level.lanternX - x
    let lz = sim.level.lanternZ - z
    let alert = chosen ? 1.0 : 0.0
    for (let i = 0; i < sim.flights.length; i++) {
      const f = sim.flights[i]
      const dx = f.x - x
      const dz = f.z - z
      if (dx * dx + dz * dz < 12) {
        lx = dx
        lz = dz
        alert = 1
      }
    }
    a.move(x, z, this.headingFor(t.tx, t.tz), Math.atan2(lx, lz), alert, time, dt)
    b.still()
    b.x = x
    b.z = z
    b.lean = LEAN
    b.y = y + a.pose(b, size, time)
    paint(b, g.color)
    // Everyone bows under a roof. The boss is tall and bows deeply.
    b.tall *= 1 - low * (g.kind === KIND_BOSS ? 0.42 : 0.17)
    b.nod += low * 0.2
    if (g.kind === KIND_BOSS) {
      b.r = 0.42
      b.g = 0.08
      b.b = 0.55
      // A hit throws it back: it goes flat, shakes and lights up.
      const { hurt } = this
      b.flash = Math.max(0, hurt - 0.7) * 0.9
      b.glow += hurt * 0.7
      b.roll += Math.sin(hurt * 21) * hurt * 0.34
      b.tall *= 1 - hurt * 0.2
      b.wide *= 1 + hurt * 0.16
      // Before an order it lifts its arms and lights up.
      const { omen } = sim
      b.glow += omen * 0.9
      b.left += hurt * 1.6 + omen * 1.9
      b.right += hurt * 1.6 + omen * 1.9
    } else if (g.kind === KIND_VEILED) {
      b.r = 0.17
      b.g = 0.2
      b.b = 0.34
      b.glow = 0.22
    } else if (g.kind === KIND_WILD) {
      b.soft = RAINBOW
      b.r = b.g = b.b = 1
      b.glow = 0.35
    }
    if (g.power > 0) {
      b.glow = 0.5 + 0.35 * Math.sin(time * 5)
    }
    b.glow += a.joy * 0.55
    b.add()
  }

  /** Starts a smooth doorway walk-through for a ghost that just reached the door. */
  slip(sim: Sim, line: number, packed: number): void {
    if (line >= 0 && line < sim.lines.length) {
      this.escaping.push({ line, kind: Math.floor(packed / 8), color: packed & 7, age: 0 })
    }
  }

  /** Draws ghosts finishing their step through the open door into the light. */
  private slips(sim: Sim, dt: number): void {
    const b = this.scene.actors
    for (let i = this.escaping.length - 1; i >= 0; i--) {
      const e = this.escaping[i]
      e.age += dt
      if (e.age >= SLIP) {
        this.escaping.splice(i, 1)
        continue
      }
      const t = sim.lines[e.line]?.track
      if (!t) {
        continue
      }
      const u = e.age / SLIP
      const doorFade = Math.max(0, (SLIP_PAST - u * SLIP_PAST) / DOOR_FADE_SPAN)
      const s = this.scale * (e.kind === KIND_BOSS ? 1.55 : 1) * doorFade
      if (s < 0.01) {
        continue
      }
      t.at(t.length + u * SLIP_PAST)
      b.mesh(GHOSTS[shapeOf(e)])
      b.still()
      b.x = t.x
      b.z = t.z
      b.y = t.y + DECK
      b.yaw = this.headingFor(t.tx, t.tz)
      b.lean = LEAN
      b.wide = b.tall = s
      b.phase = this.scene.time * 9
      b.walk = 1
      paint(b, e.color)
      if (e.kind === KIND_BOSS) {
        b.r = 0.42
        b.g = 0.08
        b.b = 0.55
      } else if (e.kind === KIND_VEILED) {
        b.r = 0.17
        b.g = 0.2
        b.b = 0.34
        b.glow = 0.22
      } else if (e.kind === KIND_WILD) {
        b.soft = RAINBOW
        b.r = b.g = b.b = 1
        b.glow = 0.35
      }
      b.glow += 0.3 + u * 1.1
      b.add()
    }
  }

  /** Sends a ghost up and away. All of a group jump together, then they leave one after the other. */
  ascend(sim: Sim, color: number, x: number, y: number, z: number, wait: number): void {
    const p = this.spirits.add(sim, color, x, y, z, wait)
    p.low = this.cover(p.x, p.z, y)
  }

  /** The two leaves of each door swing open when a ghost is near. */
  private doors(sim: Sim, dt: number): void {
    const b = this.scene.actors
    this.doorPulse += dt * (2 + this.scene.danger * 9)
    this.motes(sim, dt)
    b.mesh('leaf')
    for (let i = 0; i < sim.lines.length; i++) {
      const t = sim.lines[i].track
      const near = sim.near(i)
      const left = sim.lines[i].left
      const near01 = left < near ? 0.25 + 0.75 * Math.min(1, ((near - left) / near) * 1.5) : 0.1
      const want = this.welcome ? 1 : near01
      this.doorOpen[i] +=
        (want + Math.sin(this.doorPulse) * 0.035 * (left < near ? 2.0 : 1.0) - this.doorOpen[i]) *
        Math.min(1, dt * 5)
      t.at(t.length)
      const yaw = this.doorYaw(t)
      const x = t.x + t.tx * 0.35
      const z = t.z + t.tz * 0.35
      // The leaves hang on the far side and swing away, so no ghost walks through them.
      const face = t.tx * Math.sin(yaw) + t.tz * Math.cos(yaw) > 0 ? yaw : yaw + Math.PI
      for (const side of [-1, 1]) {
        const c = Math.cos(face)
        const s = Math.sin(face)
        const ox = side * 0.79 * DOOR
        const oz = 0.22 * DOOR
        b.x = x + ox * c + oz * s
        b.z = z + oz * c - ox * s
        b.y = t.y + 0.02
        b.yaw = face + (side < 0 ? -this.doorOpen[i] * 1.75 : Math.PI + this.doorOpen[i] * 1.75)
        b.wide = DOOR
        b.tall = DOOR_TALL
        b.add()
      }
    }
  }

  /** Light drifts out of each open door. */
  private motes(sim: Sim, dt: number): void {
    const s = this.scene.sparks
    if (s.rand() > dt * 9) {
      return
    }
    const line = sim.lines[Math.floor(s.rand() * sim.lines.length)]
    if (!line) {
      return
    }
    const t = line.track
    t.at(t.length)
    const across = s.rand() * 1.2 - 0.6
    const p = s.spawn(
      s.rand() < 0.3 ? STAR : SOFT,
      t.x - t.tz * across,
      t.y + 0.2 + s.rand() * 1.1,
      t.z + t.tx * across,
      0.1 + s.rand() * 0.14,
      1.6,
      0.5,
      0.9,
      1.5,
    )
    p.vx = -t.tx * 0.7
    p.vz = -t.tz * 0.7
    p.vy = 0.35
  }

  private dust(dt: number): void {
    const s = this.scene.sparks
    const d = this.scene.room!.dust
    if (s.rand() > dt * 5) {
      return
    }
    const p = s.spawn(
      SOFT,
      (s.rand() * 2 - 1) * 10,
      0.4 + s.rand() * 2,
      (s.rand() * 2 - 1) * 7,
      0.05 + s.rand() * 0.05,
      3 + s.rand() * 2,
      d[0] * 0.7,
      d[1] * 0.7,
      d[2] * 0.7,
    )
    p.vx = (s.rand() - 0.5) * 0.4
    p.vy = 0.18
    p.vz = (s.rand() - 0.5) * 0.4
  }

  /** Chains around bound ghosts and signs above ghosts that carry a power. */
  private extras(sim: Sim, b: Batch): void {
    const large = this.touch ? TOUCH_SIGN : 1
    const { sparks } = this.scene
    for (let m = 0; m < 5; m++) {
      b.mesh(SIGNS[m])
      for (let i = 0; i < sim.lines.length; i++) {
        const line = sim.lines[i]
        const t = line.track
        for (let k = 0; k < line.count; k++) {
          const g = line.ghosts[k]
          if (g.d < 0.4 || (m === 0 ? g.kind !== KIND_CHAINED : g.power !== m)) {
            continue
          }
          t.at(g.d)
          if (t.hidden) {
            continue
          }
          const show = m === 0 ? 1.0 : 1 - this.duck(i, g.d) // a sign is too tall for a roof
          if (show < 0.05) {
            continue
          }
          const up = m === 0 ? 0.12 : 1.36 + 0.03 * Math.sin(this.scene.time * 3 + g.id)
          b.x = t.x - this.scene.camera.fx * (m === 0 ? 0 : -0.2)
          b.z = t.z
          b.y = t.y + DECK + up
          b.yaw =
            m === 0
              ? this.headingFor(t.tx, t.tz)
              : this.scene.camera.yaw + Math.sin(this.scene.time * 2) * 0.4
          b.lean = LEAN
          b.wide = b.tall = m === 0 ? SIZE : 0.95 * show * large
          b.glow = m === 0 ? 0 : 0.35
          b.add()
          if (m > 0) {
            // Light in the color of its owner shows who carries it.
            const [red, green, blue] = [COLOR_R[g.color], COLOR_G[g.color], COLOR_B[g.color]]
            const dim = 0.5 * show
            sparks.dot(SOFT, b.x, b.y + 0.2, b.z, 0.62 * large, red * dim, green * dim, blue * dim)
            sparks.dot(
              RING,
              b.x,
              b.y + 0.2,
              b.z,
              0.4 * large,
              (red + 0.2) * show,
              (green + 0.2) * show,
              (blue + 0.2) * show,
            )
          }
        }
      }
    }
  }

  private lantern(sim: Sim, dt: number): void {
    const b = this.scene.actors
    const x = sim.level.lanternX
    const z = sim.level.lanternZ
    const cam = this.scene.camera
    const want = Math.atan2(sim.aimX, sim.aimZ)
    if (dt > 0) {
      const n = Math.ceil(dt / 0.008)
      const h = dt / n
      if (this.recoil > 0) {
        this.kickV = 7.5
        this.recoil = 0
      }
      for (let i = 0; i < n; i++) {
        // Both springs are quick and swing past the goal a little.
        this.facingV += (wrap(want - this.facing) * 900 - this.facingV * 46) * h
        this.facing = wrap(this.facing + this.facingV * h)
        this.kickV += (-this.kick * 420 - this.kickV * 19) * h
        this.kick += this.kickV * h
      }
      this.seat = Math.min(1, this.seat + dt * 5.5)
    }
    const kick = this.kick
    const sn = Math.sin(this.facing)
    const cs = Math.cos(this.facing)
    const toX = x - sn * kick
    const toZ = z - cs * kick
    b.mesh('lantern')
    b.x = toX
    b.z = toZ
    b.y = 0
    b.yaw = this.facing
    b.wide = 1.04 + kick * 0.25
    b.tall = 1.04 - kick * 0.45
    b.add()
    // The next ghost waits beside the lantern and hops into the bowl after a shot.
    const u = this.seat
    const hop = ramp(u)
    const nx = x + cam.rx * NEXT_X + Math.sin(cam.yaw) * NEXT_Z
    const nz = z + cam.rz * NEXT_X + Math.cos(cam.yaw) * NEXT_Z
    this.nextX = nx
    this.nextZ = nz
    const r = this.rider
    const w = this.waiting
    const ready = Math.max(0, 1 - (1 - u) * 1.2)
    if (sim.state === PLAYING) {
      r.joy = w.joy = r.fear = w.fear = 0
    } else {
      r.joy = w.joy = sim.candles > 0 ? 1 : 0
      r.fear = w.fear = 1 - r.joy
    }
    this.sit(
      b,
      r,
      sim.held,
      nx + (toX - nx) * hop,
      STOOL + (0.38 - STOOL) * hop + Math.sin(u * Math.PI) * 0.95,
      nz + (toZ - nz) * hop,
      0.7 + 0.12 * hop,
      want,
      0.9,
      dt,
    )
    if (sim.armed) {
      b.glow = 0.4 + 0.2 * Math.sin(this.scene.time * 8)
      this.scene.sparks.dot(SOFT, toX, 0.7, toZ, 1.7, 0.5, 0.27, 0.06)
    }
    b.roll += (1 - hop) * Math.sin(u * Math.PI) * 0.5
    b.left += Math.sin(u * Math.PI) * 1.5
    b.right += Math.sin(u * Math.PI) * 1.5
    b.add()
    // With a swap both ghosts change places. After a shot a new one drops onto the cushion.
    if (this.swapping && u < 1) {
      this.sit(
        b,
        w,
        sim.next,
        toX + (nx - toX) * hop,
        0.38 - (0.38 - STOOL) * hop + Math.sin(u * Math.PI) * 0.5,
        toZ + (nz - toZ) * hop,
        0.82 - 0.12 * hop,
        want,
        0.4,
        dt,
      )
    } else {
      this.sit(
        b,
        w,
        sim.next,
        nx,
        STOOL + (1 - ready) * 1.5,
        nz,
        0.7 * Math.min(1, ready * 3),
        want,
        0.4,
        dt,
      )
    }
    // It ducks when a shot flies over it.
    let near = 9
    for (let i = 0; i < sim.flights.length; i++) {
      const f = sim.flights[i]
      near = Math.min(near, Math.sqrt((f.x - nx) * (f.x - nx) + (f.z - nz) * (f.z - nz)))
    }
    const dodge = ramp((1.4 - near) / 0.7)
    b.tall *= 1 - dodge * 0.72
    b.wide *= 1 + dodge * 0.15
    b.add()
  }

  private sit(
    b: Batch,
    a: Actor,
    c: number,
    x: number,
    y: number,
    z: number,
    size: number,
    eyes: number,
    alert: number,
    dt: number,
  ): void {
    const yaw = this.scene.camera.yaw
    a.move(x, z, yaw, eyes, alert, this.scene.time, dt)
    b.mesh(GHOSTS[c])
    paint(b, c)
    b.x = x
    b.z = z
    b.lean = LEAN
    b.y = y + a.pose(b, size, this.scene.time)
    b.walk *= 0.4
    b.glow = 0.05
  }

  /** The next ghost hops into the bowl, or both change places. */
  reload(swap = false): void {
    // A second swap during the first one turns the hop around.
    this.seat = swap && this.swapping ? 1 - this.seat : 0
    this.swapping = swap
    const r = this.rider
    this.rider = this.waiting
    this.waiting = r
    if (!swap) {
      r.reset(++this.turns)
    }
  }

  private shots(sim: Sim, dt: number): void {
    const b = this.scene.actors
    const s = this.scene.sparks
    for (let k = 0; k < sim.flights.length; k++) {
      const f = sim.flights[k]
      const c = f.color
      const up = this.climb(sim, f)
      if (f.bomb) {
        b.mesh('bomb')
        b.x = f.x
        b.y = LANTERN_Y + up
        b.z = f.z
        b.yaw = this.scene.time * 14
        b.wide = b.tall = 1.9
        b.add()
      } else {
        b.mesh(GHOSTS[c])
        paint(b, c)
        b.x = f.x
        b.y = LANTERN_Y - 0.1 + up
        b.z = f.z
        // It flies like a hero: arms ahead, hat and hem behind, and it turns around its way.
        const v = this.scene.time * 9 + f.id
        b.yaw = this.scene.camera.yaw + Math.sin(v) * 0.5
        b.lean = LEAN
        b.wide = 0.74
        b.tall = 0.98
        b.glow = 0.7
        b.left = b.right = 2.3 + Math.sin(v * 3) * 0.15
        b.phase = v * 3
        b.walk = 0.9
        b.tilt = Math.sin(v) * 0.2
        b.swayX = f.dx * 0.45
        b.swayZ = f.dz * 0.45
        b.add()
      }
      const n = Math.floor(dt * 120 + s.rand())
      for (let i = 0; i < n; i++) {
        const p = s.spawn(
          s.rand() < 0.5 ? SOFT : STAR,
          f.x + (s.rand() - 0.5) * 0.4,
          up + 0.4 + s.rand() * 0.4,
          f.z + (s.rand() - 0.5) * 0.4,
          0.34,
          0.32,
          COLOR_R[c] * 1.4 + 0.1,
          COLOR_G[c] * 1.4 + 0.1,
          COLOR_B[c] * 1.4 + 0.1,
        )
        p.vx = -f.dx * 3
        p.vz = -f.dz * 3
        p.grow = -0.6
      }
    }
  }

  private wisp(sim: Sim): void {
    const s = this.scene.sparks
    const t = this.scene.time
    const fade = Math.min(1, Math.min(sim.wispLeft, 9 - sim.wispLeft) * 2)
    const y = 0.75 + Math.sin(t * 3) * 0.14
    s.dot(SOFT, sim.wispX, y, sim.wispZ, 1.05, 0.35 * fade, 1.1 * fade, 1.5 * fade)
    s.dot(
      STAR,
      sim.wispX,
      y,
      sim.wispZ,
      0.75 + 0.1 * Math.sin(t * 9),
      1.5 * fade,
      2.4 * fade,
      2.8 * fade,
      t,
    )
    s.dot(DISC, sim.wispX, y, sim.wispZ, 0.17, 2 * fade, 3 * fade, 3 * fade)
    for (let i = 0; i < 3; i++) {
      const a = t * 2.6 + i * 2.094
      s.dot(
        SOFT,
        sim.wispX + Math.cos(a) * 0.55,
        y + Math.sin(a * 2) * 0.2,
        sim.wispZ + Math.sin(a) * 0.55,
        0.17,
        0.8 * fade,
        2 * fade,
        2.4 * fade,
      )
    }
  }

  /** Dots run from the lantern to the first ghost in the way. */
  private aim(sim: Sim, size: number): void {
    const s = this.scene.sparks
    const l = sim.level
    const c = sim.held
    let r = COLOR_R[c] + 0.12
    let g = COLOR_G[c] + 0.12
    let b = COLOR_B[c] + 0.12
    if (sim.armed) {
      r = 1.4
      g = 0.6
      b = 0.2
    }
    const hit = sim.trace(l.lanternX, l.lanternZ, sim.aimX, sim.aimZ, 22)
    const far = sim.hitAt
    const limit = hit ? far : Math.min(far, sim.beam > 0 ? 22.0 : 9.0)
    const gap = 0.52
    const run = (this.scene.time * 2.2) % gap
    for (let d = 1.45 + run; d < limit; d += gap) {
      const k =
        Math.min(1, (d - 1.2) * 1.5) *
        (hit ? 1 : Math.max(0.1, 1 - d / limit)) *
        (sim.beam > 0 ? 2.4 : 1.35)
      s.dot(
        DISC,
        l.lanternX + sim.aimX * d,
        0.12,
        l.lanternZ + sim.aimZ * d,
        sim.beam > 0 ? 0.13 : 0.085,
        r * k,
        g * k,
        b * k,
        0,
        true,
      )
    }
    if (!hit) {
      return
    }
    const x = l.lanternX + sim.aimX * far
    const z = l.lanternZ + sim.aimZ * far
    if (sim.armed) {
      // The place that the shot clears.
      const wide = BURST_RADIUS * (0.97 + 0.03 * Math.sin(this.scene.time * 6))
      s.dot(RING, x, 0.1, z, wide, 1.5, 0.9, 0.25, 0, true)
    }
    s.dot(
      RING,
      x,
      0.35,
      z,
      (size >= 3 ? 0.62 : 0.42) + (size >= 3 ? 0.09 : 0.03) * Math.sin(this.scene.time * 9),
      r * 1.6,
      g * 1.6,
      b * 1.6,
    )
  }

  private lamps(sim: Sim): void {
    const s = this.scene
    const t = s.time
    for (let i = 0; i < LAMP_COUNT - 1; i++) {
      if (i >= this.lampX.length) {
        s.lamp(i, 0, 0, 0, 0, 0, 0, 0)
        continue
      }
      const f = 0.86 + 0.09 * Math.sin(t * 9 + i * 4) + 0.05 * Math.sin(t * 23 + i)
      const door = i < sim.lines.length
      if (!door && i < this.gates) {
        s.lamp(i, this.lampX[i], 0.8, this.lampZ[i], 3.6, 0.3 * f, 3.4 * f, 1.9 * f)
        continue
      }
      s.lamp(
        i,
        this.lampX[i],
        door ? 0.9 : 1.7,
        this.lampZ[i],
        door ? 4.2 : 6.5,
        (door ? 1.2 + s.danger * 5 : 7.0) * f,
        (door ? 2.0 : 3.3) * f,
        (door ? 4.4 - s.danger * 3 : 1.05) * f,
      )
    }
    let c = sim.held
    let x = sim.level.lanternX
    let z = sim.level.lanternZ
    if (sim.shotLive) {
      const f = sim.flights.at(-1)
      c = f?.color ?? c
      x = f?.x ?? x
      z = f?.z ?? z
    }
    s.lamp(
      LAMP_COUNT - 1,
      x,
      2.4,
      z,
      4.6,
      COLOR_R[c] * 1.3 + 0.45,
      COLOR_G[c] * 1.3 + 0.28,
      COLOR_B[c] * 1.3 + 0.15,
    )
  }
}
