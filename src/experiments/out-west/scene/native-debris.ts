import { BoundingBox, type Entity, Mat4, Quat, Vec3 } from 'playcanvas'
import type { DuelActor } from '../duel/native-actor.ts'
import { loadAmmo } from '../runtime/ammo.ts'
import { createSimulation, type Simulation } from '../runtime/world.ts'
import { renderBounds } from './native-attachments.ts'
import { bindVisualOffset, clampedExtents, mkEntity, syncVisualOffset } from './pc-helpers.ts'

interface Piece {
  actor: DuelActor
  visual: Entity
  body: Entity | null
  offset: Mat4
  seconds: number
}
/** Presentation props use the same native Ammo adapter as the player motor. */
export class NativeDebris {
  readonly ready: Promise<void>
  private physics: Simulation | null = null
  private readonly pieces: Piece[] = []
  private elapsed = 0
  private closed = false as boolean
  constructor() {
    this.ready = loadAmmo().then((ammo) => {
      if (this.closed) {
        return
      }
      this.physics = createSimulation({
        ammo,
        gravity: 18,
        collision: {
          version: 'duel-prop-floor',
          boxes: [{ center: [0, -0.05, 0], halfExtents: [128, 0.05, 128] }],
          meshes: [],
        },
      })
    })
  }
  drop(
    actor: DuelActor,
    kind: 'hat' | 'gun',
    away: Vec3,
    { big = false, hand = 'R' }: { big?: boolean; hand?: 'L' | 'R' } = {},
  ): void {
    if (!this.physics || this.closed || this.pieces.length >= 8) {
      return
    }
    const visual = actor.detach(kind, hand)
    if (!visual) {
      return
    }
    const bounds =
      renderBounds(visual) ?? new BoundingBox(visual.getPosition(), new Vec3(0.08, 0.04, 0.08))
    const body = mkEntity(`duel-dropped-${kind}`, {
      pos: [bounds.center.x, bounds.center.y, bounds.center.z],
      parent: this.physics.app.root,
    })
    body.addComponent('collision', { type: 'box', halfExtents: clampedExtents(bounds, 0.025) })
    body.addComponent('rigidbody', {
      type: 'dynamic',
      mass: kind === 'hat' ? 0.25 : 0.4,
      friction: 0.7,
      restitution: 0.15,
      linearDamping: 0.15,
      angularDamping: 0.3,
    })
    const velocity = away.clone().mulScalar(big ? 1.6 : 1)
    const up = big ? 4.5 : 2.2
    velocity.y = kind === 'gun' ? 2.6 : up
    if (body.rigidbody) {
      body.rigidbody.linearVelocity = velocity
      body.rigidbody.angularVelocity = new Vec3(6, 4, kind === 'gun' ? 12 : 6)
    }
    this.pieces.push({ actor, visual, body, offset: bindVisualOffset(body, visual), seconds: 0 })
  }
  update(dt: number): void {
    if (!this.physics || this.closed || this.pieces.length === 0) {
      return
    }
    const step = 1 / 60
    this.elapsed = Math.min(this.elapsed + Math.max(0, dt), step * 3)
    while (this.elapsed >= step) {
      this.physics.step(new Map())
      this.elapsed -= step
    }
    const scratch = { m: new Mat4(), p: new Vec3(), r: new Quat() }
    for (const p of this.pieces) {
      p.seconds += dt
      const b = p.body
      if (p.seconds < 0.04 || !b) {
        continue
      }
      syncVisualOffset(b, p.visual, p.offset, scratch)
      const v = b.rigidbody?.linearVelocity
      if (
        p.seconds > 2 ||
        (p.seconds > 0.3 && v && v.lengthSq() < 0.04 && b.getPosition().y < 0.2)
      ) {
        b.destroy()
        p.body = null
      }
    }
  }
  reset(): void {
    const actors = new Set<DuelActor>()
    for (const p of this.pieces) {
      p.body?.destroy()
      actors.add(p.actor)
    }
    this.pieces.length = 0
    this.elapsed = 0
    for (const actor of actors) {
      actor.restoreAttachments()
    }
  }
  destroy(): void {
    if (this.closed) {
      return
    }
    this.closed = true
    this.reset()
    this.physics?.dispose()
    this.physics = null
  }
}
