import { type Asset, Entity, type SoundComponent, type SoundInstance, Vec3 } from 'playcanvas'
import { db, filterNode, gainNode } from '../audio/math.ts'
import { type Grid, TOWN } from '../ffa/sim/layout.ts'
import type { GameApplication } from './application.ts'
import { type ImpactMaterial, impactMaterial, stepSurface } from './audio-surfaces.ts'
import { FrontierAmbience } from './frontier-ambience.ts'
import { FrontierFeet, type RiderPose } from './frontier-feet.ts'
import {
  applyRange,
  clamp01,
  type FrontierSound,
  RANGES,
  type Range,
  type RangeName,
  SOUNDS,
  type SoundDef,
  slider,
  soundUrl,
} from './frontier-sounds.ts'
import { type Space, SpaceReturns, spaceAt } from './frontier-space.ts'
export interface PlayOptions {
  volume?: number
  pitch?: number
  variant?: number
  range?: RangeName
  occlude?: { hz: number; gain: number }
  space?: number
  air?: boolean
}
export interface Point {
  x: number
  y: number
  z: number
}
export interface Emitter {
  entity: Entity
  sound: SoundComponent
  busyUntil: number
}
export interface FrontierAudioHooks {
  trace?: (from: Vec3, to: Vec3) => Vec3 | null | undefined
  grid?: () => Grid | undefined
}
export interface PlayedSound {
  t: number
  name: FrontierSound
  source: string
  at: Point | null
  distance: number
  volume: number
  occluded: boolean
  lowpass: number
  send: number
}
const POOL = 28
const NO_FILTER = 19_000
const arriving = (d: number, range: Range) =>
  range.ref / (range.ref + range.rolloff * (Math.max(d, range.ref) - range.ref))

export class FrontierAudio {
  readonly ready: Promise<void>
  readonly log: PlayedSound[] = []
  clock = 0
  space: Space = { kind: 'open', slap: 0.42 }
  duck = 1
  private readonly game: GameApplication
  private readonly hooks: FrontierAudioHooks
  private readonly assets = new Map<FrontierSound, Asset>()
  private readonly pool: Emitter[] = []
  private readonly flat: Emitter
  private readonly feet: FrontierFeet
  private readonly ambience: FrontierAmbience
  private readonly from = new Vec3()
  private readonly to = new Vec3()
  private returns: SpaceReturns | null = null
  private spaceDue = 0
  private duckTarget = 1
  private heartDue = Number.POSITIVE_INFINITY
  private firing = 0
  private crackDue = 0
  private destroyed = false as boolean
  constructor(game: GameApplication, hooks: FrontierAudioHooks = {}) {
    this.game = game
    this.hooks = hooks
    this.flat = this.emitter('sound-flat', false)
    this.feet = new FrontierFeet(this)
    this.ambience = new FrontierAmbience(this)
    this.ready = Promise.all(
      (Object.entries(SOUNDS) as [FrontierSound, SoundDef][]).map(async ([name, def]) => {
        try {
          this.assets.set(name, await this.game.loadAudio(soundUrl(def)))
        } catch {
          // Optional sound failure must not prevent joining town.
        }
      }),
    ).then(() => undefined)
  }
  emitter(name: string, positional = true): Emitter {
    const entity = new Entity(name, this.game.app)
    entity.addComponent('sound', { positional })
    this.game.stage.addChild(entity)
    return { entity, sound: entity.sound as SoundComponent, busyUntil: 0 }
  }
  private take(): Emitter {
    let best: Emitter | undefined
    for (const e of this.pool) {
      if (e.busyUntil <= this.clock) {
        return e
      }
      if (!best || e.busyUntil < best.busyUntil) {
        best = e
      }
    }
    if (this.pool.length < POOL || !best) {
      const e = this.emitter(`sound-${this.pool.length}`)
      this.pool.push(e)
      return e
    }
    return best
  }
  get context(): AudioContext | null {
    const manager = this.game.app.soundManager
    return this.destroyed || manager.suspended || manager.context?.state !== 'running'
      ? null
      : manager.context
  }
  assetOf = (name: FrontierSound): Asset | undefined => this.assets.get(name)
  get listener(): Vec3 {
    return this.game.camera.getPosition()
  }
  distance = (at: Point): number => {
    const ear = this.listener
    return Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z)
  }
  play(name: FrontierSound, at: Point | null, o: PlayOptions = {}): SoundInstance | null {
    const range: Range = RANGES[o.range ?? 'impact']
    if (!(this.context && this.assets.has(name)) || (at && this.distance(at) > range.cull)) {
      return null
    }
    const emitter = at ? this.take() : this.flat
    if (at) {
      emitter.entity.setPosition(at.x, at.y, at.z)
    }
    return this.playOn(emitter, name, o)
  }
  playOn(emitter: Emitter, name: FrontierSound, o: PlayOptions = {}): SoundInstance | null {
    const asset = this.assets.get(name)
    const ctx = this.context
    if (!(asset && ctx)) {
      return null
    }
    const s = emitter.sound
    if (s.positional) {
      applyRange(s, RANGES[o.range ?? 'impact'])
    }
    const at = emitter.entity.getPosition()
    const occluded = Boolean(s.positional && o.occlude && this.occluded(at))
    const wall = occluded && o.occlude ? o.occlude : { hz: NO_FILTER, gain: 1 }
    const volume = clamp01((o.volume ?? 1) * db(SOUNDS[name].trim) * slider(name) * wall.gain)
    const slot = s.slot(name) ?? s.addSlot(name, { asset: asset.id, overlap: true })
    if (!slot) {
      return null
    }
    const { grid } = SOUNDS[name] as SoundDef
    const variant = grid ? (o.variant ?? Math.floor(Math.random() * grid.count)) % grid.count : 0
    slot.startTime = grid ? variant * grid.step : 0
    slot.duration = grid ? grid.len : 0
    slot.volume = volume
    slot.pitch = Math.max(0.25, o.pitch ?? 1)
    const instance = slot.play()
    if (!instance) {
      return null
    }
    emitter.busyUntil = Math.max(
      emitter.busyUntil,
      this.clock + (grid ? grid.len : instance.duration || 1) / slot.pitch + 0.05,
    )
    const d = s.positional ? this.distance(at) : 0
    const air = o.air && d > 30 ? Math.max(1600, 18_000 * (30 / d) ** 1.3) : NO_FILTER
    const send = o.space ? o.space * Math.min(1, 24 / (d + 12)) : 0
    const lowpass = Math.min(wall.hz, air)
    this.chain(ctx, instance, lowpass, send)
    if (import.meta.env.DEV) {
      this.log.push({
        t: this.clock,
        name,
        source: emitter.entity.name,
        at: s.positional ? { x: at.x, y: at.y, z: at.z } : null,
        distance: d,
        volume,
        occluded,
        lowpass,
        send,
      })
      this.log.splice(0, Math.max(0, this.log.length - 4000))
    }
    return instance
  }
  chain(ctx: AudioContext, instance: SoundInstance, lowpass = NO_FILTER, send = 0): void {
    const bus = this.returns ?? new SpaceReturns(ctx, this.space)
    this.returns = bus
    const input = ctx.createGain()
    const dry: AudioNode =
      lowpass < NO_FILTER ? input.connect(filterNode(ctx, 'lowpass', lowpass, 0.6)) : input
    dry.connect(bus.master)
    const s = send > 0.001 ? gainNode(ctx, send * instance.volume) : null
    if (s) {
      dry.connect(s)
      s.connect(bus.room)
      s.connect(bus.slap)
    }
    const release = () =>
      setTimeout(() => {
        input.disconnect()
        dry.disconnect()
        s?.disconnect()
      }, 2500)
    instance.once('end', release)
    instance.once('stop', release)
    instance.setExternalNodes(input, bus.mute)
  }
  occluded(at: Point): boolean {
    const trace = this.hooks.trace
    if (!trace) {
      return false
    }
    this.from.copy(this.listener)
    this.to.set(at.x, at.y, at.z)
    const total = this.from.distance(this.to)
    if (total < 1.5) {
      return false
    }
    const hit = trace(this.from, this.to)
    return Boolean(hit && this.from.distance(hit) < total - 0.9)
  }
  gunshot(kind: 'revolver' | 'rifle' | 'shotgun', at: Point, self: boolean): void {
    const close = { revolver: 'shot', rifle: 'rifle', shotgun: 'shotgun' } as const
    const tailPitch = { revolver: 1, rifle: 0.96, shotgun: 0.86 } as const
    const tailLevel = { interior: 0.6, street: 0.85, open: 0.45 } as const
    const jitter = 0.97 + Math.random() * 0.06
    const give = self ? 1 : 0.7 / (1 + 1.2 * this.firing)
    this.firing += arriving(this.distance(at), RANGES.gun)
    this.play(close[kind], at, {
      range: 'gun',
      pitch: jitter,
      volume: give,
      occlude: { hz: 1800, gain: 0.7 },
      air: true,
      space: self ? 0.5 : 0.8,
    })
    this.play('tail', at, {
      range: 'tail',
      pitch: tailPitch[kind] * jitter * (this.space.kind === 'interior' ? 0.9 : 1),
      volume: tailLevel[this.space.kind] * give,
      air: true,
      space: 0.25,
    })
    if (kind === 'rifle') {
      setTimeout(() => this.play('lever', at, { range: 'foley', volume: self ? 0.8 : 0.6 }), 380)
    }
  }
  impact(material: ImpactMaterial, at: Point, volume = 1): void {
    if (material !== 'glass') {
      this.play(material, at, {
        range: 'impact',
        volume,
        pitch: 0.93 + Math.random() * 0.14,
        occlude: { hz: 1200, gain: 0.55 },
      })
    }
  }
  surfaceAt = (at: Point) => stepSurface(at.x, at.y, at.z, this.hooks.grid?.()?.layout ?? TOWN)
  impactAt(at: Point, volume = 1): ImpactMaterial | null {
    const material = impactMaterial(at, this.hooks.grid?.())
    if (material) {
      this.impact(material, at, volume)
    }
    return material
  }
  nearMiss(origin: Point, end: Point, loud: boolean): boolean {
    const ear = this.listener
    const [dx, dy, dz] = [end.x - origin.x, end.y - origin.y, end.z - origin.z]
    const len2 = dx * dx + dy * dy + dz * dz
    if (len2 < 1) {
      return false
    }
    const t = ((ear.x - origin.x) * dx + (ear.y - origin.y) * dy + (ear.z - origin.z) * dz) / len2
    if (t <= 0.05 || t >= 0.97) {
      return false
    }
    const at = { x: origin.x + dx * t, y: origin.y + dy * t, z: origin.z + dz * t }
    const miss = this.distance(at)
    if (miss > 3 || this.clock < this.crackDue) {
      return false
    }
    this.crackDue = this.clock + 0.2
    const k = 1 - miss / 3
    this.play('crack', at, { range: 'near', volume: (loud ? 0.85 : 0.65) * (0.5 + 0.5 * k) })
    setTimeout(() => this.play('flyby', at, { range: 'near', volume: 0.2 + 0.7 * k }), 25)
    return true
  }
  hitMarker(kill: boolean): void {
    this.play('hitMarker', null, { volume: 0.9, pitch: 0.97 + Math.random() * 0.06 })
    if (kill) {
      setTimeout(() => this.play('kill', null), 70)
    }
  }
  foley(what: 'reload-revolver' | 'reload-shell' | 'holster', at: Point, self: boolean): void {
    const volume = self ? 1 : 0.6
    if (what === 'holster') {
      this.play('holster', at, { range: 'foley', volume })
      setTimeout(() => this.play('cock', at, { range: 'foley', volume: volume * 0.8 }), 260)
      return
    }
    this.play(what === 'reload-shell' ? 'shell' : 'reload', at, {
      range: 'foley',
      volume,
      pitch: 0.96 + Math.random() * 0.08,
      occlude: { hz: 900, gain: 0.5 },
    })
  }
  tension(on: boolean, mine: boolean): void {
    this.duckTarget = on ? 0.3 : 1
    this.heartDue = on && mine ? this.clock + 0.2 : Number.POSITIVE_INFINITY
  }
  update(
    dt: number,
    riders: ReadonlyMap<string, RiderPose>,
    self: string,
    spursOf: (id: string) => string | undefined,
  ): void {
    this.clock += dt
    this.firing *= Math.exp(-dt / 0.6)
    if (!this.context) {
      return
    }
    if (this.clock >= this.spaceDue) {
      this.spaceDue = this.clock + 0.25
      const next = spaceAt(this.listener)
      if (
        next.kind !== this.space.kind ||
        next.building !== this.space.building ||
        Math.abs(next.slap - this.space.slap) > 0.01
      ) {
        this.space = next
        this.returns?.apply(next)
      }
    }
    this.duck += (this.duckTarget - this.duck) * Math.min(1, dt * 3)
    this.ambience.update(dt)
    if (this.clock >= this.heartDue) {
      this.play('heart', null, { volume: 0.8 })
      setTimeout(() => this.play('heart', null, { volume: 0.5, pitch: 0.92 }), 170)
      this.heartDue = this.clock + 60 / 78
    }
    this.feet.update(dt, riders, self, spursOf)
  }
  destroy(): void {
    this.destroyed = true
    for (const e of [...this.pool, this.flat]) {
      e.entity.destroy()
    }
    this.pool.length = 0
    this.feet.destroy()
    this.ambience.destroy()
    this.returns?.dispose()
  }
}
