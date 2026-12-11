import {
  BLEND_ADDITIVEALPHA,
  BLEND_NORMAL,
  Color,
  Curve,
  CurveSet,
  type Entity,
  type StandardMaterial,
  type Texture,
  Vec3,
} from 'playcanvas'
import { AMBIENT_ASSETS } from '../content/ambient.ts'
import { addPart, mkEntity } from '../scene/pc-helpers.ts'
import type { GameApplication } from './application.ts'
import {
  addLight,
  addParticles,
  destroyAll,
  loadTex,
  setMeshOpacity,
  unlitMat,
  waitPostrender,
} from './pc-utils.ts'

const texUrl = (name: string) => new URL(`./${name}.png`, import.meta.url).href
const STYLE = {
  duel: {
    width: 0,
    minWidth: 0.0045,
    maxWidth: 0.0045,
    length: 0.45,
    lead: 0.12,
    opacity: 0.7,
    flashSeconds: 0.035,
    dust: 0.12,
    dustSeconds: 0.16,
    dustGrowth: 1,
    dustColor: [0.62, 0.54, 0.42] as const,
    puffOpacity: 0.8,
    blood: 0.09,
    spark: 0,
    sprites: false,
    standoff: 0,
  },
  frontier: {
    width: 0.0045,
    minWidth: 0.012,
    maxWidth: 0.06,
    length: 2.4,
    lead: 1.5,
    opacity: 0.95,
    flashSeconds: 0.05,
    dust: 0.8,
    dustSeconds: 0.42,
    dustGrowth: 1.2,
    dustColor: [0.8, 0.74, 0.64] as const,
    puffOpacity: 0.95,
    blood: 0.3,
    spark: 0.8,
    sprites: true,
    standoff: 0.12,
  },
}
type BurstName = 'bullet-impact' | 'bullet-hit' | 'muzzle-flash' | 'impact-spark'
export interface ShotPoint {
  x: number
  y: number
  z: number
}
export interface ShotTrace {
  readonly index: number
  readonly generation: number
}
interface Tracer {
  entity: Entity
  from: Vec3
  to: Vec3
  direction: Vec3
  distance: number
  age: number
  active: boolean
  generation: number
  fresh: boolean
}
interface Burst {
  entity: Entity
  mesh: Entity
  age: number
  duration: number
  size: number
  fresh: boolean
  flash: boolean
}
const BULLET_SPEED = 260
const applications = new WeakMap<GameApplication, ShotVisuals>()
/** One application-owned native visual pool serves both Frontier and cinematic Duel shots. */
export function shotVisuals(game: GameApplication, cinematic = false): ShotVisuals {
  let visuals = applications.get(game)
  if (!visuals) {
    visuals = new ShotVisuals(game, cinematic)
    applications.set(game, visuals)
  }
  return visuals
}

export class ShotVisuals {
  private readonly game: GameApplication
  private readonly style: (typeof STYLE)['duel' | 'frontier']
  private readonly mats: Record<'trace' | BurstName, StandardMaterial>
  private readonly light: Entity | undefined
  private readonly tracers: Tracer[] = []
  private readonly bursts: Burst[] = []
  private readonly smoke: { entity: Entity; age: number }[] = []
  private readonly facing = new Vec3()
  private smokeTex: Texture | undefined
  private lightFresh = false as boolean
  private closed = false as boolean
  private warming = false as boolean
  readonly ready: Promise<void>
  constructor(game: GameApplication, cinematic: boolean) {
    this.game = game
    const style = cinematic ? STYLE.duel : STYLE.frontier
    this.style = style
    const isClosed = () => this.closed
    const puffOpts = { blendType: BLEND_NORMAL, opacity: style.puffOpacity }
    const glowOpts = {
      diffuse: Color.BLACK,
      emissive: Color.WHITE,
      emissiveIntensity: 2,
      blendType: BLEND_ADDITIVEALPHA,
    }
    this.mats = {
      trace: unlitMat({
        diffuse: Color.BLACK,
        emissive: new Color(1, 0.91, 0.72),
        emissiveIntensity: cinematic ? 1 : 2.2,
        blendType: BLEND_ADDITIVEALPHA,
        opacity: style.opacity,
      }),
      'bullet-impact': unlitMat({ ...puffOpts, diffuse: new Color(...style.dustColor) }),
      'bullet-hit': unlitMat({ ...puffOpts, diffuse: new Color(0.35, 0.08, 0.05) }),
      'muzzle-flash': unlitMat(glowOpts),
      'impact-spark': unlitMat(glowOpts),
    }
    if (cinematic) {
      this.light = addLight(game.stage, 'gun-flash-light', {
        type: 'point',
        color: new Color(1, 0.72, 0.34),
        intensity: 0,
        range: 6,
      })
    }
    const setGlow = (mat: StandardMaterial) => (tex: Texture) => {
      mat.emissiveMap = tex
      mat.opacityMap = tex
      mat.update()
    }
    this.ready = Promise.all([
      loadTex(game, texUrl('muzzle-flash'), setGlow(this.mats['muzzle-flash']), isClosed),
      loadTex(
        game,
        style.sprites ? texUrl('impact-puff') : AMBIENT_ASSETS.dust.url,
        (tex) => {
          for (const k of ['bullet-impact', 'bullet-hit'] as const) {
            this.mats[k].opacityMap = tex
            this.mats[k].update()
          }
          if (cinematic) {
            this.smokeTex = tex
          }
        },
        isClosed,
      ),
      loadTex(
        game,
        texUrl('shot-streak'),
        (tex) => {
          this.mats.trace.opacityMap = tex
          this.mats.trace.update()
        },
        isClosed,
      ),
      style.sprites
        ? loadTex(game, texUrl('impact-spark'), setGlow(this.mats['impact-spark']), isClosed)
        : undefined,
    ]).then(() => undefined)
    game.app.on('update', this.update)
    game.app.on('postrender', this.rendered)
    game.app.once('destroy', () => this.destroy())
  }
  trace(from: ShotPoint, to: ShotPoint): ShotTrace | undefined {
    if (this.closed) {
      return undefined
    }
    let index = this.tracers.findIndex((e) => !e.active)
    if (index < 0) {
      if (this.tracers.length >= 48) {
        return undefined
      }
      const entity = addPart(this.game.stage, 'bullet-trace', {
        app: this.game.app,
        type: 'plane',
        mat: this.mats.trace,
      })
      index = this.tracers.length
      this.tracers.push({
        entity,
        from: new Vec3(),
        to: new Vec3(),
        direction: new Vec3(),
        distance: 0,
        age: 0,
        active: false,
        generation: 0,
        fresh: true,
      })
    }
    const tracer = this.tracers[index]
    if (!tracer) {
      return undefined
    }
    tracer.from.set(from.x, from.y, from.z)
    tracer.to.set(to.x, to.y, to.z)
    tracer.age = 0
    tracer.generation++
    tracer.active = true
    tracer.fresh = true
    tracer.entity.enabled = true
    ShotVisuals.aim(tracer)
    this.move(tracer)
    return { index, generation: tracer.generation }
  }
  retarget(handle: ShotTrace | undefined, to: ShotPoint): void {
    const tracer = handle ? this.tracers[handle.index] : undefined
    if (tracer?.active && tracer.generation === handle?.generation) {
      tracer.to.set(to.x, to.y, to.z)
      ShotVisuals.aim(tracer)
      this.move(tracer)
    }
  }
  muzzle(at: ShotPoint, size = 0.09, direction?: Vec3): void {
    if (this.closed) {
      return
    }
    this.burst('muzzle-flash', at, this.style.flashSeconds, size)
    if (this.light?.light) {
      this.light.setPosition(
        at.x + (direction?.x ?? 0) * 0.75,
        at.y + (direction?.y ?? 0) * 0.75,
        at.z + (direction?.z ?? 0) * 0.75,
      )
      this.light.light.intensity = 5
      this.lightFresh = true
    }
    if (this.smokeTex) {
      this.emitSmoke(at, this.smokeTex)
    }
  }
  impact(at: ShotPoint, hit: boolean): void {
    const { blood, dust, dustSeconds, spark, standoff } = this.style
    this.facing.set(at.x, at.y, at.z).sub(this.game.camera.getPosition())
    const reach = Math.max(1, this.facing.length() / 10)
    this.facing.normalize()
    const point = {
      x: at.x - this.facing.x * standoff,
      y: at.y - this.facing.y * standoff,
      z: at.z - this.facing.z * standoff,
    }
    const puff = (hit ? blood : dust) * (spark > 0 ? reach : 1)
    this.burst(hit ? 'bullet-hit' : 'bullet-impact', point, dustSeconds, puff)
    if (spark > 0 && !hit) {
      this.burst('impact-spark', point, 0.07, spark * reach)
    }
  }
  private emitSmoke(at: ShotPoint, colorMap: Texture): void {
    let smoke = this.smoke.find((e) => e.age >= 1)
    if (!smoke) {
      if (this.smoke.length >= 3) {
        return
      }
      const entity = addParticles(this.game.stage, 'gun-smoke', {
        app: this.game.app,
        enabled: false,
        numParticles: 10,
        lifetime: 0.7,
        rate: 0.012,
        loop: false,
        autoPlay: false,
        colorMap,
        blendType: BLEND_NORMAL,
        emitterExtents: new Vec3(0.025, 0.025, 0.025),
        localVelocityGraph: new CurveSet(
          [0, -0.08, 1, 0.08],
          [0, 0.25, 1, 0.6],
          [0, -0.08, 1, 0.08],
        ),
        colorGraph: new CurveSet([0, 0.7, 1, 0.7], [0, 0.67, 1, 0.67], [0, 0.63, 1, 0.63]),
        alphaGraph: new Curve([0, 0, 0.1, 0.3, 1, 0]),
        scaleGraph: new Curve([0, 0.03, 1, 0.18]),
      })
      smoke = { entity, age: 1 }
      this.smoke.push(smoke)
    }
    smoke.entity.setPosition(at.x, at.y, at.z)
    smoke.entity.enabled = true
    smoke.entity.particlesystem?.reset()
    smoke.entity.particlesystem?.play()
    smoke.age = 0
  }
  private static aim(tracer: Tracer): void {
    tracer.direction.sub2(tracer.to, tracer.from)
    tracer.distance = tracer.direction.length()
    tracer.direction.normalize()
    tracer.entity.lookAt(tracer.to)
  }
  private move(tracer: Tracer): void {
    const { lead, length, width, minWidth, maxWidth, opacity } = this.style
    const head = Math.min(tracer.distance, lead + tracer.age * BULLET_SPEED)
    const tail = Math.max(0, head - length)
    const center = (head + tail) / 2
    tracer.entity.setPosition(
      tracer.from.x + tracer.direction.x * center,
      tracer.from.y + tracer.direction.y * center,
      tracer.from.z + tracer.direction.z * center,
    )
    this.facing.sub2(this.game.camera.getPosition(), tracer.entity.getPosition())
    tracer.entity.lookAt(tracer.to, this.facing)
    const thickness = Math.min(maxWidth, Math.max(minWidth, this.facing.length() * width))
    tracer.entity.setLocalScale(thickness, 1, Math.max(0.001, head - tail))
    const fade = Math.max(0, 1 - tracer.age / Math.max(0.025, tracer.distance / BULLET_SPEED))
    setMeshOpacity(tracer.entity, opacity * fade)
  }
  private burst(name: BurstName, at: ShotPoint, duration: number, size: number): void {
    if (this.closed) {
      return
    }
    let effect = this.bursts.find((e) => e.entity.name === name && e.age >= e.duration)
    if (!effect) {
      if (this.bursts.length >= 24) {
        return
      }
      const entity = mkEntity(name, { app: this.game.app, parent: this.game.stage })
      const flash = name === 'muzzle-flash' || name === 'impact-spark'
      const mesh = addPart(entity, flash ? 'flash-star' : 'impact-puff', {
        app: this.game.app,
        type: 'plane',
        mat: this.mats[name],
        rot: [90, 0, 0],
        ...(flash ? {} : { pos: [0, 0, -0.003] as const }),
      })
      effect = { entity, mesh, age: 0, duration, size, fresh: true, flash }
      this.bursts.push(effect)
    }
    effect.entity.enabled = true
    effect.entity.setPosition(at.x, at.y, at.z)
    effect.entity.lookAt(this.game.camera.getPosition())
    if (effect.flash && this.style.spark > 0) {
      effect.entity.rotateLocal(0, 0, Math.random() * 360)
    }
    setMeshOpacity(effect.mesh, effect.flash ? 1 : this.style.puffOpacity)
    effect.entity.setLocalScale(size, size, size)
    effect.age = 0
    effect.duration = duration
    effect.size = size
    effect.fresh = true
  }
  private readonly update = (dt: number): void => {
    if (this.warming) {
      return
    }
    for (const t of this.tracers) {
      if (!t.active || t.fresh) {
        continue
      }
      t.age += dt
      if (this.style.lead + t.age * BULLET_SPEED > t.distance + this.style.length) {
        t.active = false
        t.entity.enabled = false
      } else {
        this.move(t)
      }
    }
    for (const e of this.bursts) {
      if (e.age >= e.duration || e.fresh) {
        continue
      }
      e.age += dt
      e.entity.enabled = e.age < e.duration
      const growth = e.flash ? -0.35 : this.style.dustGrowth
      const size = e.size * (1 + (growth * e.age) / e.duration)
      e.entity.setLocalScale(size, size, size)
      if (!e.flash) {
        e.entity.lookAt(this.game.camera.getPosition())
        setMeshOpacity(e.mesh, this.style.puffOpacity * Math.max(0, 1 - e.age / e.duration))
      }
    }
    for (const s of this.smoke) {
      s.age += dt
      if (s.age >= 1) {
        s.entity.enabled = false
      }
    }
    if (this.light?.light && !this.lightFresh) {
      this.light.light.intensity *= Math.exp(-dt * 25)
    }
  }
  private readonly rendered = (): void => {
    this.lightFresh = false
    for (const item of [...this.tracers, ...this.bursts]) {
      item.fresh = false
    }
  }
  async warm(at: ShotPoint): Promise<void> {
    await this.ready
    if (this.closed) {
      return
    }
    this.warming = true
    this.muzzle(at)
    this.trace(at, { x: at.x, y: at.y, z: at.z - 1 })
    this.impact(at, false)
    this.impact(at, true)
    await waitPostrender(this.game.app)
    this.warming = false
    if (!this.closed) {
      this.reset()
    }
  }
  reset(): void {
    for (const t of this.tracers) {
      t.active = false
      t.entity.enabled = false
      setMeshOpacity(t.entity, null)
    }
    for (const b of this.bursts) {
      b.age = b.duration
      b.entity.enabled = false
      setMeshOpacity(b.mesh, null)
    }
    for (const s of this.smoke) {
      s.age = 1
      s.entity.enabled = false
    }
    if (this.light?.light) {
      this.light.light.intensity = 0
    }
  }
  destroy(): void {
    if (this.closed) {
      return
    }
    this.closed = true
    this.game.app.off('update', this.update)
    this.game.app.off('postrender', this.rendered)
    for (const pool of [this.tracers, this.bursts, this.smoke]) {
      destroyAll(pool.map((x) => x.entity))
      pool.length = 0
    }
    this.light?.destroy()
    destroyAll(Object.values(this.mats))
  }
}
