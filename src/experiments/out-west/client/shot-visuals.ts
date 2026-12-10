import { Entity, type Texture, Vec3 } from 'playcanvas'
import type { GameApplication } from './application.ts'
import { DUEL_STYLE, FRONTIER_STYLE, type ShotStyle } from './shot-style.ts'
import { createShotMaterials, createSmokeEntity, type ShotMaterials } from './shot-visual-assets.ts'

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
interface Smoke {
  entity: Entity
  age: number
}
interface ShotFlags {
  lightFresh: boolean
  closed: boolean
  warming: boolean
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
  private readonly assets: ShotMaterials
  private readonly tracers: Tracer[] = []
  private readonly bursts: Burst[] = []
  private readonly smoke: Smoke[] = []
  private readonly facing = new Vec3()
  private readonly style: ShotStyle
  private readonly flags: ShotFlags = {
    lightFresh: false,
    closed: false,
    warming: false,
  }
  readonly ready: Promise<void>

  constructor(game: GameApplication, cinematic: boolean) {
    this.game = game
    this.style = cinematic ? DUEL_STYLE : FRONTIER_STYLE
    this.assets = createShotMaterials(game, this.style, cinematic, () => this.flags.closed)
    this.ready = this.assets.ready
    game.app.on('update', this.update)
    game.app.on('postrender', this.rendered)
    game.app.once('destroy', () => this.destroy())
  }

  trace(from: ShotPoint, to: ShotPoint): ShotTrace | undefined {
    if (this.flags.closed) {
      return undefined
    }
    let index = this.tracers.findIndex((entry) => !entry.active)
    if (index < 0) {
      if (this.tracers.length >= 48) {
        return undefined
      }
      const entity = new Entity('bullet-trace', this.game.app)
      entity.addComponent('render', {
        type: 'plane',
        material: this.assets.material,
        castShadows: false,
        receiveShadows: false,
      })
      this.game.stage.addChild(entity)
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
    if (this.flags.closed) {
      return
    }
    this.burst('muzzle-flash', at, this.style.flashSeconds, size)
    if (this.assets.light?.light) {
      this.assets.light.setPosition(
        at.x + (direction?.x ?? 0) * 0.75,
        at.y + (direction?.y ?? 0) * 0.75,
        at.z + (direction?.z ?? 0) * 0.75,
      )
      this.assets.light.light.intensity = 5
      this.flags.lightFresh = true
    }
    const smokeTexture = this.assets.smokeTexture()
    if (smokeTexture) {
      this.emitSmoke(at, smokeTexture)
    }
  }

  impact(at: ShotPoint, hit: boolean): void {
    const { blood, dust, dustSeconds, spark, standoff } = this.style
    // Billboards sit a little towards the camera so the surface they hit does not clip them in half.
    this.facing.set(at.x, at.y, at.z).sub(this.game.camera.getPosition())
    // Past ~10 m the puffs keep a constant screen size instead of shrinking under the crosshair.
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

  private emitSmoke(at: ShotPoint, texture: Texture): void {
    let smoke = this.smoke.find((entry) => entry.age >= 1)
    if (!smoke) {
      if (this.smoke.length >= 3) {
        return
      }
      smoke = { entity: createSmokeEntity(this.game, texture), age: 1 }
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
    for (const mesh of tracer.entity.render?.meshInstances ?? []) {
      mesh.setParameter('material_opacity', opacity * fade)
    }
  }

  private burst(name: string, at: ShotPoint, duration: number, size: number): void {
    if (this.flags.closed) {
      return
    }
    let effect = this.bursts.find(
      (entry) => entry.entity.name === name && entry.age >= entry.duration,
    )
    if (!effect) {
      if (this.bursts.length >= 24) {
        return
      }
      const entity = new Entity(name, this.game.app)
      const flash = name === 'muzzle-flash' || name === 'impact-spark'
      let material = name === 'bullet-hit' ? this.assets.hitMaterial : this.assets.surfaceMaterial
      if (flash) {
        material = name === 'impact-spark' ? this.assets.sparkMaterial : this.assets.flashMaterial
      }
      const mesh = new Entity(flash ? 'flash-star' : 'impact-puff', this.game.app)
      entity.addChild(mesh)
      mesh.setLocalEulerAngles(90, 0, 0)
      if (!flash) {
        mesh.setLocalPosition(0, 0, -0.003)
      }
      mesh.addComponent('render', {
        type: 'plane',
        material,
        castShadows: false,
        receiveShadows: false,
      })
      this.game.stage.addChild(entity)
      effect = { entity, mesh, age: 0, duration, size, fresh: true, flash }
      this.bursts.push(effect)
    }
    effect.entity.enabled = true
    effect.entity.setPosition(at.x, at.y, at.z)
    effect.entity.lookAt(this.game.camera.getPosition())
    if (effect.flash && this.style.spark > 0) {
      effect.entity.rotateLocal(0, 0, Math.random() * 360)
    }
    for (const mesh of effect.mesh.render?.meshInstances ?? []) {
      mesh.setParameter('material_opacity', effect.flash ? 1 : this.style.puffOpacity)
    }
    effect.entity.setLocalScale(size, size, size)
    effect.age = 0
    effect.duration = duration
    effect.size = size
    effect.fresh = true
  }

  private readonly update = (dt: number): void => {
    if (this.flags.warming) {
      return
    }
    for (const tracer of this.tracers) {
      if (!tracer.active || tracer.fresh) {
        continue
      }
      tracer.age += dt
      if (this.style.lead + tracer.age * BULLET_SPEED > tracer.distance + this.style.length) {
        tracer.active = false
        tracer.entity.enabled = false
      } else {
        this.move(tracer)
      }
    }
    for (const effect of this.bursts) {
      if (effect.age >= effect.duration || effect.fresh) {
        continue
      }
      effect.age += dt
      effect.entity.enabled = effect.age < effect.duration
      const growth = effect.flash ? -0.35 : this.style.dustGrowth
      const size = effect.size * (1 + (growth * effect.age) / effect.duration)
      effect.entity.setLocalScale(size, size, size)
      if (!effect.flash) {
        effect.entity.lookAt(this.game.camera.getPosition())
        for (const mesh of effect.mesh.render?.meshInstances ?? []) {
          mesh.setParameter(
            'material_opacity',
            this.style.puffOpacity * Math.max(0, 1 - effect.age / effect.duration),
          )
        }
      }
    }
    for (const smoke of this.smoke) {
      smoke.age += dt
      if (smoke.age >= 1) {
        smoke.entity.enabled = false
      }
    }
    if (this.assets.light?.light && !this.flags.lightFresh) {
      this.assets.light.light.intensity *= Math.exp(-dt * 25)
    }
  }

  private readonly rendered = (): void => {
    this.flags.lightFresh = false
    for (const tracer of this.tracers) {
      tracer.fresh = false
    }
    for (const effect of this.bursts) {
      effect.fresh = false
    }
  }

  async warm(at: ShotPoint): Promise<void> {
    await this.ready
    if (this.flags.closed) {
      return
    }
    this.flags.warming = true
    this.muzzle(at)
    this.trace(at, { x: at.x, y: at.y, z: at.z - 1 })
    this.impact(at, false)
    this.impact(at, true)
    await new Promise<void>((resolve) => {
      const done = () => {
        this.game.app.off('postrender', done)
        this.game.app.off('destroy', done)
        resolve()
      }
      this.game.app.once('postrender', done)
      this.game.app.once('destroy', done)
    })
    this.flags.warming = false
    if (!this.flags.closed) {
      this.reset()
    }
  }

  reset(): void {
    for (const tracer of this.tracers) {
      tracer.active = false
      tracer.entity.enabled = false
      for (const mesh of tracer.entity.render?.meshInstances ?? []) {
        mesh.deleteParameter('material_opacity')
      }
    }
    for (const burst of this.bursts) {
      burst.age = burst.duration
      burst.entity.enabled = false
      for (const mesh of burst.mesh.render?.meshInstances ?? []) {
        mesh.deleteParameter('material_opacity')
      }
    }
    for (const smoke of this.smoke) {
      smoke.age = 1
      smoke.entity.enabled = false
    }
    if (this.assets.light?.light) {
      this.assets.light.light.intensity = 0
    }
  }

  destroy(): void {
    if (this.flags.closed) {
      return
    }
    this.flags.closed = true
    this.game.app.off('update', this.update)
    this.game.app.off('postrender', this.rendered)
    for (const tracer of this.tracers) {
      tracer.entity.destroy()
    }
    for (const burst of this.bursts) {
      burst.entity.destroy()
    }
    for (const smoke of this.smoke) {
      smoke.entity.destroy()
    }
    this.tracers.length = 0
    this.bursts.length = 0
    this.smoke.length = 0
    this.assets.destroy()
  }
}
