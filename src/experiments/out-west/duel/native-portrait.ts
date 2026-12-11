import {
  ASPECT_MANUAL,
  Color,
  type Entity,
  FILTER_LINEAR,
  Layer,
  PIXELFORMAT_RGBA8,
  type RenderComponent,
  RenderTarget,
  Texture,
  Vec3,
} from 'playcanvas'
import type { GameApplication } from '../client/application.ts'
import { addLight } from '../client/pc-utils.ts'
import { mkEntity } from '../scene/pc-helpers.ts'
import type { DuelActor } from './native-actor.ts'

const PW = 384
const PH = 324
const ASPECT = PW / PH
const DIST = 2.4

export class NativePortraits {
  private readonly game: GameApplication
  private readonly cache = new Map<number, HTMLCanvasElement>()
  private busy = false as boolean
  constructor(game: GameApplication) {
    this.game = game
  }
  async print(index: number, actor: DuelActor | null): Promise<HTMLCanvasElement | null> {
    const have = this.cache.get(index)
    if (have || !actor?.root.enabled || this.busy || !actor.root.parent?.enabled) {
      return have ?? null
    }
    this.busy = true
    try {
      const print = await this.shoot(actor)
      if (print) {
        this.cache.set(index, print)
      }
      return print
    } finally {
      this.busy = false
    }
  }
  private async shoot(actor: DuelActor): Promise<HTMLCanvasElement | null> {
    const app = this.game.app
    const layer = new Layer({ name: 'duel-portrait' })
    app.scene.layers.push(layer)
    const texture = new Texture(app.graphicsDevice, {
      name: 'duel-portrait',
      width: PW,
      height: PH,
      format: PIXELFORMAT_RGBA8,
      mipmaps: false,
      minFilter: FILTER_LINEAR,
      magFilter: FILTER_LINEAR,
    })
    const target = new RenderTarget({ colorBuffer: texture, depth: true })
    const rig = mkEntity('duel-portrait-rig', { parent: app.root })
    const camera = mkEntity('duel-portrait-camera', { parent: rig })
    camera.addComponent('camera', {
      layers: [layer.id],
      renderTarget: target,
      clearColor: new Color(0, 0, 0, 0),
      aspectRatioMode: ASPECT_MANUAL,
      aspectRatio: ASPECT,
      nearClip: 0.05,
      farClip: 20,
      priority: -10,
    })
    const key = addLight(rig, 'duel-portrait-key', {
      type: 'directional',
      layers: [layer.id],
      intensity: 2.6,
      castShadows: false,
    })
    const rim = addLight(rig, 'duel-portrait-rim', {
      type: 'directional',
      layers: [layer.id],
      intensity: 1.1,
      castShadows: false,
    })
    const renders = actor.root.findComponents('render') as RenderComponent[]
    const saved = renders.map((r) => [...r.layers])
    for (const r of renders) {
      r.layers = [layer.id]
    }
    try {
      frame(actor, renders, { camera, key, rim })
      await new Promise<void>((resolve) => app.once('frameend', () => resolve()))
    } finally {
      renders.forEach((r, i) => {
        r.layers = saved[i] ?? r.layers
      })
    }
    try {
      const px = (await texture.read(0, 0, PW, PH, {
        renderTarget: target,
        immediate: true,
      })) as Uint8Array
      return toCanvas(px)
    } catch {
      return null
    } finally {
      rig.destroy()
      app.scene.layers.remove(layer)
      target.destroy()
      texture.destroy()
    }
  }
}
function frame(
  actor: DuelActor,
  renders: RenderComponent[],
  { camera, key, rim }: { camera: Entity; key: Entity; rim: Entity },
): void {
  const node = actor.model.findByName('Head')
  const head = node
    ? node.getPosition().clone()
    : actor.root
        .getPosition()
        .clone()
        .add(new Vec3(0, 1.6, 0))
  let crown = head.y + 0.22
  for (const r of renders) {
    for (const mi of r.meshInstances) {
      const box = mi.aabb
      if (Math.hypot(box.center.x - head.x, box.center.z - head.z) < 0.35) {
        crown = Math.max(crown, Math.min(head.y + 0.5, box.getMax().y))
      }
    }
  }
  const top = crown + 0.035
  const half = Math.max((top - (head.y - 0.36)) / 2, 0.28 / ASPECT)
  const centre = new Vec3(head.x, top - half, head.z)
  const fwd = actor.root.forward.clone().mulScalar(-1)
  fwd.y = 0
  fwd.normalize()
  const side = new Vec3(-fwd.z, 0, fwd.x)
  const dir = fwd
    .clone()
    .mulScalar(Math.cos(0.5))
    .add(side.clone().mulScalar(Math.sin(0.5)))
  camera.setPosition(
    centre
      .clone()
      .add(dir.mulScalar(DIST))
      .add(new Vec3(0, 0.05, 0)),
  )
  camera.lookAt(centre)
  if (camera.camera) {
    camera.camera.fov = (2 * Math.atan(half / DIST) * 180) / Math.PI
  }
  for (const [light, dirVec] of [
    [
      key,
      side
        .clone()
        .mulScalar(1.2)
        .sub(fwd.clone().mulScalar(1.4))
        .add(new Vec3(0, -1.6, 0)),
    ],
    [
      rim,
      side
        .clone()
        .mulScalar(-1.5)
        .add(fwd.clone().mulScalar(1.2))
        .add(new Vec3(0, -0.8, 0)),
    ],
  ] as const) {
    light.setPosition(0, 0, 0)
    light.lookAt(dirVec)
    light.rotateLocal(90, 0, 0)
  }
}
function toCanvas(px: Uint8Array): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = PW
  canvas.height = PH
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return canvas
  }
  const img = ctx.createImageData(PW, PH)
  const row = PW * 4
  for (let y = 0; y < PH; y++) {
    img.data.set(px.subarray((PH - 1 - y) * row, (PH - y) * row), y * row)
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}
