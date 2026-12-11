/** Leased authored timber/curved-iron fragments; native boxes are collision proxies only. */
import { type ContainerResource, Entity, Mat4, type Material, Quat, Vec3 } from 'playcanvas'
import { ENVIRONMENT_PROPS } from '../content/environment-props.ts'
import type { SimEvent } from '../ffa/sim/types.ts'
import type { Simulation } from '../runtime/world.ts'
import { renderBounds } from '../scene/native-attachments.ts'
import { bindVisualOffset, clampedExtents, syncVisualOffset } from '../scene/pc-helpers.ts'
import type { GameApplication } from './application.ts'
import { addBody } from './pc-utils.ts'
import type { NativeRagdolls } from './ragdolls.ts'

const MAX_PIECES = 24
const LIFE_SECONDS = 3
export const BARREL_PIECES = [
  'stave-0',
  'stave-1',
  'stave-2',
  'stave-3',
  'hoop-0',
  'hoop-1',
] as const
type Break = Extract<SimEvent, { type: 'prop_break' }>

export class BarrelDebris {
  readonly ready: Promise<void>
  private readonly game: GameApplication
  private readonly physics: Simulation
  private readonly url: string
  private readonly pieces: { body: Entity; visual: Entity; offset: Mat4; age: number }[] = []
  private readonly pending: { event: Break; material: Material; at: number }[] = []
  private templates: Entity | undefined
  private readonly matrix = new Mat4()
  private readonly rotation = new Quat()
  private readonly position = new Vec3()
  private acquired = false as boolean
  private closed = false as boolean
  constructor(game: GameApplication, ragdolls: NativeRagdolls, url: string) {
    this.game = game
    this.url = url
    this.physics = ragdolls.share(() => this.pieces.length > 0)
    this.ready = game
      .loadContainer(url)
      .then((asset) => {
        this.acquired = true
        if (this.closed) {
          this.release()
          return
        }
        this.templates = (asset.resource as ContainerResource).instantiateRenderEntity()
        this.templates.enabled = false
        for (let prop = 0; prop < ENVIRONMENT_PROPS.length; prop++) {
          for (const piece of BARREL_PIECES) {
            const node = this.templates.findByName(`barrel-debris:${prop}:${piece}`)
            if (!(node instanceof Entity && node.findComponents('render').length > 0)) {
              throw new Error('Incomplete authored barrel fragments')
            }
          }
        }
        for (const queued of this.pending.splice(0)) {
          if (performance.now() - queued.at < LIFE_SECONDS * 1000) {
            this.burst(queued.event, queued.material)
          }
        }
      })
      .catch((error: unknown) => {
        this.templates?.destroy()
        this.templates = undefined
        this.release()
        throw error
      })
    void this.ready.catch(() => undefined)
    game.app.on('update', this.update)
  }
  sync(health: Uint8Array): void {
    this.physics.updateProps(health)
  }
  event(event: Break, material: Material): void {
    if (this.closed) {
      return
    }
    if (this.templates) {
      this.burst(event, material)
    } else if (this.pending.length < ENVIRONMENT_PROPS.length) {
      this.pending.push({ event, material, at: performance.now() })
    }
  }
  private burst(event: Break, material: Material): void {
    for (const name of BARREL_PIECES) {
      if (this.pieces.length >= MAX_PIECES) {
        break
      }
      const template = this.templates?.findByName(`barrel-debris:${event.prop}:${name}`)
      if (!(template instanceof Entity)) {
        continue
      }
      const visual = template.clone()
      for (const render of visual.findComponents('render')) {
        for (const mi of render.meshInstances) {
          mi.material = material
        }
      }
      const bounds = renderBounds(visual)
      if (!bounds) {
        visual.destroy()
        continue
      }
      const body = addBody(this.physics.app.root, 'barrel-debris', {
        app: this.physics.app,
        pos: bounds.center,
        col: { type: 'box', halfExtents: clampedExtents(bounds) },
        rb: {
          type: 'dynamic',
          mass: name.startsWith('hoop') ? 0.12 : 0.5,
          friction: 0.7,
          restitution: 0.1,
          linearDamping: 0.25,
          angularDamping: 0.35,
        },
      })
      this.game.stage.addChild(visual)
      const offset = bindVisualOffset(body, visual)
      body.rigidbody?.applyImpulse(
        new Vec3(event.impulse.x, event.impulse.y + 0.5, event.impulse.z).mulScalar(
          body.rigidbody.mass,
        ),
        new Vec3(event.point.x, event.point.y, event.point.z).sub(bounds.center),
      )
      this.pieces.push({ body, visual, offset, age: 0 })
    }
    this.update(0)
  }
  private readonly update = (dt: number): void => {
    const scratch = { m: this.matrix, p: this.position, r: this.rotation }
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const piece = this.pieces[i]
      if (!piece) {
        continue
      }
      piece.age += Math.max(0, dt)
      if (piece.age >= LIFE_SECONDS) {
        piece.body.destroy()
        piece.visual.destroy()
        this.pieces.splice(i, 1)
      } else {
        syncVisualOffset(piece.body, piece.visual, piece.offset, scratch)
      }
    }
  }
  private clearPieces(): void {
    for (const p of this.pieces.splice(0)) {
      p.body.destroy()
      p.visual.destroy()
    }
  }
  reset(health: Uint8Array): void {
    this.pending.length = 0
    this.clearPieces()
    this.physics.resetProps(health)
  }
  stats() {
    return { pieces: this.pieces.length, bodies: this.pieces.length, pending: this.pending.length }
  }
  private release(): void {
    if (this.acquired) {
      this.acquired = false
      this.game.releaseContainer(this.url)
    }
  }
  destroy(): void {
    if (this.closed) {
      return
    }
    this.closed = true
    this.game.app.off('update', this.update)
    this.pending.length = 0
    this.clearPieces()
    this.templates?.destroy()
    this.templates = undefined
    this.release()
  }
}
