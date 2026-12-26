import {
  type BufferAttribute,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  type ShaderMaterial,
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
  readonly fire: Mesh | null
  readonly glint: Mesh | null
  readonly contact: Mesh | null
  count = 0
  data: Float32Array
  private buffer: InstancedInterleavedBuffer
  private readonly geometry: InstancedBufferGeometry
  private readonly shadeGeometry: InstancedBufferGeometry | null
  private readonly fireGeometry: InstancedBufferGeometry | null
  private readonly contactGeometry: InstancedBufferGeometry | null

  /** `simple` is a small copy of the model that only makes the shadow. `stands`: it needs a dark place on the ground. */
  constructor(
    shape: ModelShape,
    simple: ModelShape | null,
    materials: SpectralMaterials,
    room = 8,
    stands = false,
  ) {
    this.data = new Float32Array(room * STRIDE)
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE)
    const { flames, solid } = findFlames(shape)
    this.geometry = toGeometry(shape, solid)
    this.shadeGeometry = simple ? toGeometry(simple, findFlames(simple).solid) : null
    this.mesh = toMesh(this.geometry, materials)
    this.mesh.castShadow = !simple
    this.shade = this.shadeGeometry ? toMesh(this.shadeGeometry, materials) : null
    if (this.shade) {
      this.shade.castShadow = true
      this.shade.visible = false
    }
    this.fireGeometry = toFire(shape, flames)
    this.contactGeometry = stands ? toFoot(shape) : null
    const flat = (g: InstancedBufferGeometry | null, material: ShaderMaterial, order: number) => {
      if (!g) {
        return null
      }
      const m = new Mesh(g, material)
      m.frustumCulled = false
      m.matrixAutoUpdate = false
      m.renderOrder = order
      return m
    }
    this.fire = flat(this.fireGeometry, materials.fire, 9)
    this.glint = flat(this.fireGeometry, materials.glint, 2)
    this.contact = flat(this.contactGeometry, materials.contact, 2)
    this.attach()
  }

  private attach(): void {
    this.buffer.setUsage(DynamicDrawUsage)
    for (const g of [this.geometry, this.shadeGeometry, this.fireGeometry, this.contactGeometry]) {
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
      this.fireGeometry?.dispose()
      this.contactGeometry?.dispose()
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
    if (this.contact && this.contactGeometry) {
      this.contactGeometry.instanceCount = this.count
      this.contact.visible = this.count > 0
    }
    if (this.fire && this.fireGeometry) {
      this.fireGeometry.instanceCount = this.count
      this.fire.visible = this.count > 0
      if (this.glint) {
        this.glint.visible = this.count > 0
      }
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
    this.fireGeometry?.dispose()
    this.contactGeometry?.dispose()
  }
}

function toGeometry(shape: ModelShape, triangles: number[]): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry()
  g.setIndex(triangles)
  for (const [name, attribute] of Object.entries(shape.attributes)) {
    g.setAttribute(name, attribute)
  }
  return g
}

const FLAME = 3 // the material kind of everything that burns or shines
const BURNING = new Set([4, 6]) // the bones of flames

/** Where a flame stands in its model. */
interface Flame {
  readonly from: number // one of its vertices
  readonly base: readonly [number, number, number]
  readonly tip: readonly [number, number, number]
}

/** The model marks each flame with a small solid. Finds them, and leaves the other triangles in `solid`. */
export function findFlames(shape: ModelShape): { flames: Flame[]; solid: number[] } {
  const { position, aRig, aKind } = shape.attributes
  const solid: number[] = []
  const parent = new Map<string, string>()
  const root = (corner: string): string => {
    let k = corner
    while ((parent.get(k) ?? k) !== k) {
      k = parent.get(k) ?? k
    }
    return k
  }
  const { index } = shape
  if (!(position && aRig && aKind && index)) {
    return { flames: [], solid }
  }
  // Vertices at the same place belong together, also when their normals are different.
  const key = (i: number) =>
    [position.getX(i), position.getY(i), position.getZ(i)].map((v) => v.toFixed(3)).join()
  const burning = new Map<string, number>()
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    const [a = 0] = corners
    if (Math.round(aKind.getX(a)) !== FLAME || !BURNING.has(aRig.getY(a))) {
      solid.push(...corners)
      continue
    }
    const home = root(key(a))
    parent.set(home, home)
    for (const c of corners) {
      parent.set(root(key(c)), home)
      burning.set(key(c), c)
    }
  }
  const groups = new Map<string, number[]>()
  for (const [k, i] of burning) {
    const home = root(k)
    groups.set(home, [...(groups.get(home) ?? []), i])
  }
  const flames = [...groups.values()].map((all): Flame => {
    const at = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)] as const
    const byHeight = all.map(at).sort((a, b) => a[1] - b[1])
    const tip = byHeight.at(-1) ?? [0, 0, 0]
    return { from: all[0] ?? 0, base: [tip[0], byHeight[0]?.[1] ?? 0, tip[2]], tip }
  })
  return { flames, solid }
}

/** A square for each flame. The shader draws the fire and its glow on it. Null without flames. */
function toFire(shape: ModelShape, flames: readonly Flame[]): InstancedBufferGeometry | null {
  const { aColor, aRig, aKind } = shape.attributes
  if (!(aColor && aRig && aKind) || flames.length === 0) {
    return null
  }
  const g = new InstancedBufferGeometry()
  const each = (name: string, size: number, of: (f: Flame, corner: number) => readonly number[]) =>
    g.setAttribute(
      name,
      new Float32BufferAttribute(
        flames.flatMap((f) => [0, 1, 2, 3].flatMap((c) => [...of(f, c)])),
        size,
      ),
    )
  each('position', 3, (f, c) => (c > 1 ? f.tip : f.base))
  each('normal', 3, () => [0, 1, 0])
  // Only the tip bends in the wind.
  each('aRig', 4, (f, c) => [aRig.getX(f.from), aRig.getY(f.from), c > 1 ? 255 : 0, 0])
  each('aKind', 4, (f) => [0, 1, 2, 3].map((k) => aKind.getComponent(f.from, k)))
  each('aCorner', 2, (_, c) => [(c % 2) * 2 - 1, c > 1 ? 1 : -1])
  // Height, a number of its own, and 1 for green ghost fire.
  each('aFire', 3, (f) => [
    f.tip[1] - f.base[1],
    (f.base[0] * 7.3 + f.base[2] * 3.1) % 1,
    aColor.getY(f.from) > aColor.getX(f.from) ? 1 : 0,
  ])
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

/** A flat square, a bit larger than the part of the model that is near the ground. */
function toFoot(shape: ModelShape): InstancedBufferGeometry {
  const { position } = shape.attributes
  let x = 0
  let z = 0
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < 0.3) {
      x = Math.max(x, Math.abs(position.getX(i)))
      z = Math.max(z, Math.abs(position.getZ(i)))
    }
  }
  const g = new InstancedBufferGeometry()
  const foot = [x * 1.2 + 0.12, z * 1.2 + 0.12]
  g.setAttribute('aFoot', new Float32BufferAttribute([foot, foot, foot, foot].flat(), 2))
  g.setAttribute('aCorner', new Float32BufferAttribute([-1, -1, 1, -1, -1, 1, 1, 1], 2))
  g.setIndex([0, 2, 1, 1, 2, 3])
  return g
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
      if (m.fire) {
        this.group.add(m.fire)
      }
      if (m.contact) {
        this.group.add(m.contact)
      }
      if (m.glint) {
        this.group.add(m.glint)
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
