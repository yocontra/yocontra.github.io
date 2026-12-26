import {
  type BufferAttribute,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
} from 'three'
import type { ModelName } from '../config/models.ts'
import type { SpectralMaterials } from './material.ts'

/** Attributes of one model, without the instances. */
export interface ModelShape {
  readonly index: BufferAttribute
  readonly attributes: Readonly<Record<string, BufferAttribute>>
}

const STRIDE = 24
const PARTS = ['aPlace', 'aTint', 'aShape', 'aExtra', 'aHead', 'aLimbs'] as const

/** All copies of one model that show in a frame. */
export class ModelBatch {
  readonly mesh: Mesh
  readonly shade: Mesh | null
  readonly halo: Mesh | null
  count = 0
  data: Float32Array
  private buffer: InstancedInterleavedBuffer
  private readonly geometry: InstancedBufferGeometry
  private readonly shadeGeometry: InstancedBufferGeometry | null
  private readonly haloGeometry: InstancedBufferGeometry | null

  /** `simple` is a small copy of the model that only makes the shadow. */
  constructor(
    shape: ModelShape,
    simple: ModelShape | null,
    materials: SpectralMaterials,
    room = 8,
  ) {
    this.data = new Float32Array(room * STRIDE)
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE)
    this.geometry = toGeometry(shape)
    this.shadeGeometry = simple ? toGeometry(simple) : null
    this.mesh = toMesh(this.geometry, materials)
    this.mesh.castShadow = !simple
    this.shade = this.shadeGeometry ? toMesh(this.shadeGeometry, materials) : null
    if (this.shade) {
      this.shade.castShadow = true
      this.shade.visible = false
    }
    this.haloGeometry = toHalos(shape)
    this.halo = this.haloGeometry ? new Mesh(this.haloGeometry, materials.halo) : null
    if (this.halo) {
      this.halo.frustumCulled = false
      this.halo.matrixAutoUpdate = false
      this.halo.renderOrder = 9
    }
    this.attach()
  }

  private attach(): void {
    this.buffer.setUsage(DynamicDrawUsage)
    for (const g of [this.geometry, this.shadeGeometry, this.haloGeometry]) {
      PARTS.forEach((name, i) => {
        g?.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, i * 4))
      })
    }
  }

  /** The place of the next copy in `data`. */
  next(): number {
    if ((this.count + 1) * STRIDE > this.data.length) {
      const more = new Float32Array(this.data.length * 2)
      more.set(this.data)
      this.data = more
      // A buffer on the GPU cannot grow, so the geometry gets a new one.
      this.geometry.dispose()
      this.shadeGeometry?.dispose()
      this.haloGeometry?.dispose()
      this.buffer = new InstancedInterleavedBuffer(more, STRIDE)
      this.attach()
    }
    return this.count++ * STRIDE
  }

  upload(): void {
    this.geometry.instanceCount = this.count
    this.mesh.visible = this.count > 0
    if (this.shadeGeometry) {
      this.shadeGeometry.instanceCount = this.count
    }
    if (this.halo && this.haloGeometry) {
      this.haloGeometry.instanceCount = this.count
      this.halo.visible = this.count > 0
    }
    if (this.count > 0) {
      this.buffer.clearUpdateRanges()
      this.buffer.addUpdateRange(0, this.count * STRIDE)
      this.buffer.needsUpdate = true
    }
  }

  dispose(): void {
    this.geometry.dispose()
    this.shadeGeometry?.dispose()
    this.haloGeometry?.dispose()
  }
}

function toGeometry(shape: ModelShape): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry()
  g.setIndex(shape.index)
  for (const [name, attribute] of Object.entries(shape.attributes)) {
    g.setAttribute(name, attribute)
  }
  return g
}

const FLAME = 3 // the material kind of everything that burns or shines
const BURNING = new Set([4, 6]) // the bones of flames
const APART = 0.2

/** Finds the flames of a model and makes a square for the glow of each one. Null without flames. */
function toHalos(shape: ModelShape): InstancedBufferGeometry | null {
  const { position, normal, aColor, aRig, aKind } = shape.attributes
  if (!(position && normal && aColor && aRig && aKind)) {
    return null
  }
  const flames: { from: number; x: number; y: number; z: number; n: number; top: number }[] = []
  for (let i = 0; i < position.count; i++) {
    if (Math.round(aKind.getX(i)) !== FLAME || !BURNING.has(aRig.getY(i))) {
      continue
    }
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    let f = flames.find((o) => Math.hypot(o.x / o.n - x, o.y / o.n - y, o.z / o.n - z) < APART)
    if (!f) {
      f = { from: i, x: 0, y: 0, z: 0, n: 0, top: 0 }
      flames.push(f)
    }
    f.x += x
    f.y += y
    f.z += z
    f.n++
    f.top = Math.max(f.top, Math.hypot(f.x / f.n - x, f.y / f.n - y, f.z / f.n - z))
  }
  if (flames.length === 0) {
    return null
  }
  const g = new InstancedBufferGeometry()
  const each = (size: number, of: (f: (typeof flames)[number], corner: number) => number[]) =>
    new Float32BufferAttribute(
      flames.flatMap((f) => [0, 1, 2, 3].flatMap((c) => of(f, c))),
      size,
    )
  const same = (a: BufferAttribute) =>
    each(4, (f) => [0, 1, 2, 3].map((k) => a.getComponent(f.from, k)))
  g.setAttribute(
    'position',
    each(3, (f) => [f.x / f.n, f.y / f.n, f.z / f.n]),
  )
  g.setAttribute(
    'normal',
    each(3, () => [0, 1, 0]),
  )
  g.setAttribute('aRig', same(aRig))
  g.setAttribute('aKind', same(aKind))
  g.setAttribute(
    'aCorner',
    each(2, (_, c) => [(c % 2) * 2 - 1, c > 1 ? 1 : -1]),
  )
  g.setAttribute(
    'aGlow',
    each(4, (f) => [
      ...[0.26, 0.16, 0.1].map((k, i) => k * aColor.getComponent(f.from, i) ** 2),
      0.24 + Math.min(0.4, f.top * 1.5),
    ]),
  )
  g.setIndex(flames.flatMap((_, i) => [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k)))
  return g
}

function toMesh(g: InstancedBufferGeometry, materials: SpectralMaterials): Mesh {
  const m = new Mesh(g, materials.surface)
  m.customDepthMaterial = materials.depth
  // The shader places each copy, so three.js cannot know where they are.
  m.frustumCulled = false
  m.receiveShadow = true
  m.matrixAutoUpdate = false
  return m
}

/** A pen that writes copies of models: choose a model, set the fields, then add. */
export class Batch {
  readonly group = new Group()
  x = 0
  y = 0
  z = 0
  yaw = 0
  r = 1
  g = 1
  b = 1
  soft = 0
  wide = 1
  tall = 1
  lean = 0
  phase = 0
  glow = 0
  flash = 0
  walk = 0
  blink = 0
  // The pose of a ghost: head, body roll, arms, and how far the hat and the hem lag behind.
  turn = 0
  nod = 0
  tilt = 0
  roll = 0
  left = 0
  right = 0
  swayX = 0
  swayZ = 0
  /** Height of a model. */
  height(name: ModelName): number {
    this.mesh(name)
    const g = this.now?.mesh.geometry
    if (g && !g.boundingBox) {
      g.computeBoundingBox()
    }
    return g?.boundingBox?.max.y ?? 0
  }

  /** The camera is close, so the next copies need the full models. */
  near = false
  private readonly models = new Map<string, ModelBatch>()
  private now: ModelBatch | null = null
  private readonly make: (name: ModelName, near: boolean) => ModelBatch

  private readonly layer: number

  /** Batches with a lower layer are drawn first. */
  constructor(make: (name: ModelName, near: boolean) => ModelBatch, layer = 0) {
    this.make = make
    this.layer = layer
  }

  clear(): void {
    for (const m of this.models.values()) {
      m.count = 0
    }
  }

  /** The next copies use this model. */
  mesh(name: ModelName): void {
    const id = this.near ? `near_${name}` : name
    let m = this.models.get(id)
    if (!m) {
      m = this.make(name, this.near)
      this.models.set(id, m)
      m.mesh.renderOrder = this.layer
      this.group.add(m.mesh)
      if (m.shade) {
        this.group.add(m.shade)
      }
      if (m.halo) {
        this.group.add(m.halo)
      }
    }
    this.now = m
    this.r = this.g = this.b = this.wide = this.tall = 1
    this.soft = this.lean = this.phase = this.yaw = 0
    this.still()
  }

  /** No light and no pose. */
  still(): void {
    this.glow = this.flash = this.walk = this.blink = 0
    this.turn = this.nod = this.tilt = this.roll = 0
    this.left = this.right = this.swayX = this.swayZ = 0
  }

  add(): void {
    const m = this.now
    if (!m) {
      return
    }
    const o = m.next()
    const d = m.data
    d[o] = this.x
    d[o + 1] = this.y
    d[o + 2] = this.z
    d[o + 3] = this.yaw
    d[o + 4] = this.r
    d[o + 5] = this.g
    d[o + 6] = this.b
    d[o + 7] = this.soft
    d[o + 8] = this.wide
    d[o + 9] = this.tall
    d[o + 10] = this.lean
    d[o + 11] = this.phase
    d[o + 12] = this.glow
    d[o + 13] = this.flash
    d[o + 14] = this.walk
    d[o + 15] = this.blink
    d[o + 16] = this.turn
    d[o + 17] = this.nod
    d[o + 18] = this.tilt
    d[o + 19] = this.roll
    d[o + 20] = this.left
    d[o + 21] = this.right
    d[o + 22] = this.swayX
    d[o + 23] = this.swayZ
  }

  upload(): void {
    for (const m of this.models.values()) {
      m.upload()
    }
  }

  /** Small copies make the shadows. They show only while the shadows are drawn. */
  shadows(on: boolean): void {
    for (const m of this.models.values()) {
      if (m.shade) {
        m.shade.visible = on && m.count > 0
      }
    }
  }
}
