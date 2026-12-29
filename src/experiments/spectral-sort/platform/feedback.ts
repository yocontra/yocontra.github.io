// Turns what the rules report into sound, light, touch and floating words.

import { COLOR_B, COLOR_G, COLOR_R } from '../config/models.ts'
import { grouped } from '../config/numbers.ts'
import { RING, SOFT, STAR } from '../scene/sparks.ts'
import type { Stage } from '../scene/stage.ts'
import {
  EV_ARM,
  EV_BANISH,
  EV_BOSS,
  EV_BREACH,
  EV_CLASH,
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
  type SimEvent,
} from '../simulation/events.ts'
import { PLAYING, type Sim } from '../simulation/sim.ts'
import type { Track } from '../simulation/track.ts'
import type { Sound } from './audio.ts'
import { type Buzz, haptics } from './haptics.ts'

const POP_STEP: number = 0.055 // time between two ghosts of one group
const POPS: number = 14
const POWER_NAMES: readonly string[] = ['', 'Slow', 'Turn back', 'True sight', 'Burst']
const POWER_SOUNDS: readonly string[] = ['', 'slow', 'reverse', 'beam', 'burst']

const CANDLES_LEFT: readonly string[] = ['The candles are out', 'One candle left!', 'Candle lost!']
/** After a win a light runs along each carpet, from the gate to the door, and the door takes it. */
const RUN: number = 1.15 // seconds from the gate to the door
const LIGHTS: number = 34 // stars that it leaves on the carpet
/** From the longest chain down: the chain, and what the game says about it. */
const PRAISE: readonly (readonly [number, string])[] = [
  [8, 'Unearthly'],
  [6, 'Phantasmal'],
  [5, 'Haunting'],
  [4, 'Marvelous'],
  [3, 'Lovely'],
]
const GRAND = 6 // ghosts in one group

const praiseFor = (chain: number, group: number): string =>
  PRAISE.find(([least]) => chain >= least)?.[1] ?? (group >= GRAND ? 'Grand' : '')

/** A few letters over a place in the room. */
interface Word {
  readonly text: string
  readonly x: number
  readonly y: number
  readonly z: number
  readonly size: number
  readonly color: string
  readonly life: number
  age: number
}

interface Later {
  readonly at: number
  readonly sound: string
  readonly volume: number
  readonly buzz: Buzz | null
}

export class Feedback {
  readonly words: Word[] = []
  cheer: { text: string; color: string; life: number; age: number } | null = null
  calm = false
  speed = 1 // play slows down for a moment on great moves
  private readonly stage: Stage
  private readonly sound: Sound
  private readonly queue: Later[] = []
  private time = 0
  private hold = 0
  private beat = 0
  private combo = 0
  private party = -1 // seconds since the win
  private carpets: readonly Track[] = []
  private dark = false
  private lastPower = -1

  constructor(stage: Stage, sound: Sound) {
    this.stage = stage
    this.sound = sound
  }

  private later(wait: number, sound: string, volume: number, buzz: Buzz | null = null): void {
    this.queue.push({ at: this.time + wait, sound, volume, buzz })
  }

  private word(
    text: string,
    x: number,
    y: number,
    z: number,
    size: number,
    color: string,
    life = 1,
  ): void {
    this.words.push({ text, x, y, z, size, color, life, age: 0 })
    if (this.words.length > 4) {
      this.words.shift()
    }
  }

  /** One short line at the top. A new one takes the place of the old one. */
  private praise(text: string, color: string, life = 1.3): void {
    this.cheer = { text, color, life, age: 0 }
  }

  clear(): void {
    this.cheer = null
    this.words.length = 0
    this.queue.length = 0
    this.hold = 0
    this.speed = 1
    this.party = -1
    this.carpets = []
    this.dark = false
    this.stage.scene.gloom = 0
  }

  tick(dt: number): void {
    this.time += dt
    for (let i = 0; i < this.queue.length; i++) {
      const l = this.queue[i]
      if (l.at > this.time) {
        continue
      }
      this.sound.play(l.sound, l.volume)
      if (l.buzz) {
        haptics.buzz(l.buzz)
      }
      this.queue.splice(i--, 1)
    }
    if (this.cheer) {
      this.cheer.age += dt
      if (this.cheer.age >= this.cheer.life) {
        this.cheer = null
      }
    }
    for (let i = 0; i < this.words.length; i++) {
      this.words[i].age += dt
      if (this.words[i].age >= this.words[i].life) {
        this.words.splice(i--, 1)
      }
    }
    this.hold = Math.max(0, this.hold - dt)
    const want = this.hold > 0 && !this.calm ? 0.35 : 1.0
    this.speed += (want - this.speed) * Math.min(1, dt * (want < 1 ? 30 : 6))
    const s = this.stage.scene
    s.camera.shake = Math.max(0, s.camera.shake - dt * 2.6)
    s.camera.zoom += (1 - s.camera.zoom) * Math.min(1, dt * 7)
    s.gloom += (Number(this.dark) - s.gloom) * Math.min(1, dt * 1.6)
    this.celebrate(dt)
  }

  private celebrate(dt: number): void {
    if (this.party < 0 || this.party > RUN) {
      return
    }
    // It starts slowly and gets faster, like a held breath that goes out.
    const step = (t: number) => Math.floor(Math.min(1, t / RUN) ** 1.5 * LIGHTS)
    const from = step(this.party)
    this.party += dt
    const to = step(this.party)
    for (const t of this.carpets) {
      for (let i = from; i < to; i++) {
        t.at((t.length * (i + 0.5)) / LIGHTS)
        this.lightCarpet(t, i)
      }
      if (this.party > RUN) {
        t.at(t.length)
        this.lightDoor(t)
      }
    }
    if (this.party > RUN) {
      haptics.buzz('grand')
      this.punch(0.05)
    } else if (to > from && to % 5 === 0) {
      haptics.buzz('tick')
    }
    this.stage.welcome ||= this.party > RUN * 0.6
  }

  /** The ghosts are gone, but their colors walk the carpet one last time. */
  private lightCarpet(t: Track, i: number): void {
    const { sparks } = this.stage.scene
    const c = i % COLOR_R.length
    const [r, g, b] = [(COLOR_R[c] ?? 1) + 0.35, (COLOR_G[c] ?? 1) + 0.35, (COLOR_B[c] ?? 1) + 0.35]
    const star = sparks.spawn(STAR, t.x, t.y + 0.55, t.z, 0.85, 0.75, r * 1.5, g * 1.5, b * 1.5)
    star.vy = 0.9
    star.spin = 1.2
    sparks.ring(t.x, t.y + 0.08, t.z, 0.75, 0.5, r, g, b)
    for (let k = this.calm ? 2 : 5; k > 0; k--) {
      const side = (sparks.rand() - 0.5) * 1.1
      const p = sparks.spawn(
        SOFT,
        t.x - t.tz * side,
        t.y + 0.2,
        t.z + t.tx * side,
        0.1 + 0.12 * sparks.rand(),
        0.7 + 0.6 * sparks.rand(),
        r,
        g,
        b,
      )
      p.vy = 0.8 + 1.8 * sparks.rand()
      p.vx = t.tx * 1.6
      p.vz = t.tz * 1.6
      p.drag = 1.2
    }
  }

  private lightDoor(t: Track): void {
    const { sparks } = this.stage.scene
    sparks.ring(t.x, t.y + 0.1, t.z, 3.4, 0.7, 1.5, 1.7, 2.2)
    sparks.ring(t.x, t.y + 0.14, t.z, 2.1, 0.55, 2.0, 1.5, 0.7)
    sparks.burst(this.calm ? 12 : 44, t.x, t.y + 0.9, t.z, 5.5, 1.6, 1.5, 1.7)
    const glow = sparks.spawn(SOFT, t.x, t.y + 1.0, t.z, 2.4, 0.55, 1.7, 1.9, 2.4)
    glow.grow = 3
  }

  /** The heartbeat while a line is close to a door. */
  danger(sim: Sim, dt: number): void {
    const s = this.stage.scene
    let near = 0
    for (let i = 0; i < sim.lines.length; i++) {
      near = Math.max(near, 1 - sim.lines[i].left / sim.near(i))
    }
    near = sim.state === PLAYING ? Math.max(0, near) : 0
    this.beat += dt * (0.8 + near * 1.3)
    const pulse =
      near > 0 ? near * (0.45 + 0.55 * Math.max(0, Math.sin(this.beat * Math.PI * 2))) : 0
    s.danger += (pulse - s.danger) * Math.min(1, dt * 12)
    if (near > 0 && this.beat >= 1) {
      this.sound.play('heart', 0.4 + near * 0.6)
      haptics.buzz('miss')
    }
    if (this.beat >= 1) {
      this.beat -= 1
    }
  }

  private shake(v: number): void {
    if (!this.calm) {
      this.stage.scene.camera.shake = Math.max(this.stage.scene.camera.shake, v)
    }
  }
  private punch(v: number): void {
    if (!this.calm) {
      this.stage.scene.camera.zoom = Math.min(this.stage.scene.camera.zoom, 1 - v)
    }
  }

  read(sim: Sim): void {
    for (let i = 0; i < sim.events.count; i++) {
      this.event(sim, sim.events.get(i))
    }
    sim.events.clear()
  }

  private event(sim: Sim, e: SimEvent): void {
    const sparks = this.stage.scene.sparks
    switch (e.kind) {
      case EV_FIRE:
        this.stage.recoil = 1
        // The bomb does not use the ghost in the bowl.
        if (e.b === 0) {
          this.stage.reload()
        }
        this.sound.play('fire', e.b === 1 ? 1 : 0.65)
        haptics.buzz('fire')
        sparks.ring(
          e.x + sim.aimX,
          0.4,
          e.z + sim.aimZ,
          0.9,
          0.25,
          COLOR_R[e.a],
          COLOR_G[e.a],
          COLOR_B[e.a],
        )
        break
      case EV_SWAP:
        this.stage.reload(true)
        this.sound.play('swap', 0.7)
        haptics.buzz('swap')
        break
      case EV_JOIN:
        this.stage.jolt(sim, e.x, e.z, 2.4, 0.55)
        this.sound.play('join', 0.8)
        haptics.buzz('join')
        sparks.burst(4, e.x, 0.5, e.z, 1.6, COLOR_R[e.a], COLOR_G[e.a], COLOR_B[e.a])
        break
      case EV_POP:
        this.pop(sim, e)
        break
      case EV_MATCH:
        this.match(e)
        this.stage.jolt(sim, e.x, e.z, 3.2, 0.5)
        break
      case EV_STREAK:
        this.streak(e)
        break
      case EV_MISS:
        this.sound.play('miss', 0.8)
        haptics.buzz('miss')
        sparks.burst(8, e.x, 0.4, e.z, 2.2, 0.5, 0.5, 0.7)
        break
      case EV_CLASH:
        this.stage.jolt(sim, e.x, e.z, 3.4, Math.min(1, 0.3 + e.v * 0.09))
        this.sound.play('clash', Math.min(1, 0.25 + e.v * 0.08))
        haptics.buzz('join')
        if (e.v > 2) {
          sparks.ring(e.x, e.y + 0.1, e.z, 1.0, 0.3, 0.9, 0.7, 0.4)
        }
        break
      case EV_FREED:
        this.sound.play('freed', 0.7)
        haptics.buzz('tick')
        sparks.burst(10, e.x, e.y + 0.6, e.z, 2.6, 0.9, 0.9, 1.1)
        break
      case EV_BREACH: {
        this.stage.slip(sim, e.b, e.v)
        this.sound.play('breach', e.a > 0 ? 0.65 : 0.9)
        this.sound.duck = 0.2
        haptics.buzz('breach')
        this.shake(e.a > 0 ? 0.3 : 0.55)
        const track = sim.lines[e.b]?.track
        if (track) {
          track.at(track.length)
          for (let i = 0; i < 7; i++) {
            const spread = (sparks.rand() - 0.5) * 0.55
            const warm = i % 2 === 0
            const p = sparks.spawn(
              SOFT,
              e.x - track.tz * spread,
              e.y + 0.35 + sparks.rand() * 0.65,
              e.z + track.tx * spread,
              0.15 + sparks.rand() * 0.13,
              0.55,
              warm ? 1.15 : 0.65,
              warm ? 0.85 : 0.95,
              warm ? 0.45 : 1.25,
            )
            p.vx = track.tx * (0.9 + sparks.rand() * 0.55)
            p.vz = track.tz * (0.9 + sparks.rand() * 0.55)
            p.vy = 0.25 + sparks.rand() * 0.35
          }
        }
        this.praise(CANDLES_LEFT[Math.min(2, e.a)] ?? '', '#ff8a7a', 1.6)
        break
      }
      case EV_POWER:
        this.power(e)
        break
      case EV_GAP:
        this.sound.play('gap', 0.9)
        haptics.buzz('star')
        this.word(`Through the gap +${grouped(e.v)}`, e.x, 1.4, e.z, 0.8, '#9be8ff', 1)
        break
      case EV_WISP:
        if (e.a === 0) {
          break
        }
        this.sound.play(e.a === 1 ? 'wisp' : 'catch', e.a === 1 ? 0.6 : 1)
        sparks.burst(e.a === 1 ? 8 : 26, e.x, e.y, e.z, e.a === 1 ? 1.5 : 4, 0.5, 1.4, 1.8)
        if (e.a === 2) {
          haptics.buzz('star')
          this.word(`Wisp +${grouped(e.v)}`, e.x, 1.4, e.z, 0.8, '#b9f4ff', 1)
        }
        break
      case EV_READY:
        this.sound.play('ready')
        haptics.buzz('power')
        break
      case EV_ARM:
        this.sound.play(e.a === 1 ? 'arm' : 'back', 0.9)
        haptics.buzz('tick')
        break
      case EV_BOSS:
        this.boss(sim, e)
        break
      case EV_BANISH:
        this.sound.play('banish')
        this.sound.duck = 0.3
        haptics.buzz('grand')
        this.shake(0.9)
        this.hold = 0.3
        this.blast(e.x, e.z)
        this.praise(`Banished ${grouped(e.a)}`, '#ffd98a')
        break
      case EV_WIN:
        this.sound.play('win')
        this.sound.duck = 0
        this.party = 0
        this.carpets = sim.lines.map((line) => line.track)
        this.hold = 0.35
        this.punch(0.04)
        haptics.buzz('win')
        break
      case EV_LOSE:
        this.sound.play('lose')
        this.sound.duck = 0
        this.dark = true
        haptics.buzz('lose')
        break
      default:
        break
    }
  }

  private blast(x: number, z: number): void {
    const s = this.stage.scene.sparks
    s.ring(x, 0.25, z, 3.2, 0.45, 2.2, 1.2, 0.4)
    s.ring(x, 0.45, z, 2.2, 0.6, 1.6, 0.6, 0.2)
    s.burst(34, x, 0.6, z, 6.5, 1.8, 0.9, 0.3)
    const p = s.spawn(SOFT, x, 0.8, z, 2.6, 0.3, 2.6, 1.6, 0.7)
    p.grow = 4
  }

  /** One freed ghost. Each one in a group plays the next note and gives a small tick. */
  private pop(sim: Sim, e: SimEvent): void {
    const wait = e.b * POP_STEP
    const note = this.combo * 2 + e.b
    this.stage.ascend(sim, e.a, e.x, e.y, e.z, wait)
    if (e.b < 9) {
      this.later(
        wait,
        `pop_${note < POPS ? note : POPS - 1 - (note % 3)}`,
        0.85,
        e.b > 0 && e.b < 6 ? 'tick' : null,
      )
    }
  }

  private match(e: SimEvent): void {
    this.combo = e.b - 1
    const y = e.y + 1.3
    const words = praiseFor(e.b, e.a)
    this.word(`+${grouped(e.v)}`, e.x, y, e.z, 0.8 + Math.min(0.5, e.v / 1200), '#fff0c8', 0.7)
    const chain = e.b > 1 ? `Chain x${grouped(e.b)}` : ''
    if (words !== '' || chain !== '') {
      // It shows where the player looks, and a longer chain is larger.
      const text = words && chain ? `${words} · ${chain}` : words + chain
      this.word(text, e.x, y + 0.9, e.z, 0.85 + Math.min(0.5, e.b * 0.07), '#ffd27a', 1.3)
    }
    this.stage.scene.sparks.ring(e.x, e.y + 0.12, e.z, 1.0 + e.a * 0.2, 0.4, 1.3, 1.0, 0.5)
    if (e.b % 5 === 0 || e.a >= 8) {
      this.later(0.05, 'grand', 0.9, 'grand')
      this.hold = 0.22
      this.punch(0.05)
      this.shake(0.35)
    } else if (e.b >= 2) {
      this.later(0.05, 'chain', 0.7, 'chain')
      this.punch(0.028)
    } else if (e.a >= 4) {
      this.later(0.04, 'match_big', 0.7, 'big')
      this.punch(0.018)
    } else {
      this.later(0.04, 'match', 0.5, 'match')
    }
  }

  /** Every fifth hit in a row is worth a word. */
  private streak(e: SimEvent): void {
    this.praise(`${grouped(e.a)} in a row`, '#ffc96b')
    this.later(0.1, 'chain', 0.8, 'chain')
  }

  private boss(sim: Sim, e: SimEvent): void {
    const sparks = this.stage.scene.sparks
    if (e.a === 0) {
      this.sound.play('clash')
      haptics.buzz('big')
      this.shake(0.5)
      this.punch(0.04)
      this.hold = 0.12
      this.stage.hurt = 1
      sparks.ring(e.x, 0.3, e.z, 2.6, 0.45, 1.5, 0.6, 1.7)
      sparks.burst(26, e.x, 1.4, e.z, 4, 1.4, 0.5, 1.6)
      if (e.b === 0) {
        this.praise('Enough!', '#e3a6ff')
      }
      this.stage.jolt(sim, e.x, e.z, 2.0, 1)
    } else if (e.a === 3) {
      this.sound.play('grand')
      haptics.buzz('grand')
      this.hold = 0.3
      this.shake(0.8)
      this.punch(0.06)
      sparks.ring(e.x, 0.3, e.z, 6, 0.8, 1.4, 0.6, 1.8)
      sparks.burst(40, e.x, 1.2, e.z, 6, 1.6, 0.8, 2.0)
      this.praise('The host gives up', '#ffc96b', 2)
    } else {
      this.sound.play(e.a === 1 ? 'freed' : 'breach', e.a === 1 ? 0.8 : 0.45)
      haptics.buzz('power')
      sparks.ring(e.x, 0.3, e.z, 4.5, 0.6, 0.7, 0.25, 1.0)
      this.praise(e.a === 1 ? 'Hide!' : 'Faster!', '#ff9fd0')
      this.stage.jolt(sim, e.x, e.z, 4.5, 0.6)
    }
  }

  private power(e: SimEvent): void {
    this.sound.play(POWER_SOUNDS[e.a])
    haptics.buzz(e.a === 4 ? 'burst' : 'power')
    const name = POWER_NAMES[e.a] ?? ''
    const both = this.lastPower === this.time && this.cheer !== null
    this.praise(both ? `${this.cheer?.text} + ${name}` : name, '#e6d6ff')
    this.lastPower = this.time
    if (e.a === 4) {
      this.blast(e.x, e.z)
      this.shake(0.6)
      return
    }
    const s = this.stage.scene.sparks
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2
      const p = s.spawn(i % 2 === 0 ? STAR : RING, e.x, 0.8, e.z, 0.22, 0.7, 1.0, 0.8, 1.6)
      p.vx = Math.cos(a) * 3.4
      p.vz = Math.sin(a) * 3.4
      p.vy = 1.4
      p.drag = 2.4
    }
  }
}
