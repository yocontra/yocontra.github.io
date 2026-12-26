/** Writes the packed models of pack.py as one compressed GLB. Run: bun tools/pack-glb.ts <meshes.bin> */
import { Document, type GLTF, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { MODELS } from '../config/models.ts'

const GHOSTS = 6
/** Phones draw ghosts with this part of the triangles. */
const LIGHT = 0.25
const HEAVY = 2500 // triangles
const FIRST_WALL = MODELS.indexOf('wall_panel')
const LIGHT_ERROR = 0.02
await MeshoptSimplifier.ready

const STRIDE = 28
const input = Bun.argv[2]
if (!input) {
  throw new Error('Give the path of meshes.bin')
}
const data = await Bun.file(input).arrayBuffer()
const view = new DataView(data)
const count = view.getUint32(0, true)
const vertices = view.getUint32(4, true)
const rows = 12
const start = rows + count * 12
const indexStart = start + vertices * STRIDE

const doc = new Document()
const buffer = doc.createBuffer()
const scene = doc.createScene('models')
let triangles = 0

const row = (i: number) => ({
  first: view.getUint32(rows + i * 12, true),
  length: view.getUint32(rows + i * 12 + 4, true),
  base: view.getUint32(rows + i * 12 + 8, true),
})

for (let i = 0; i < count; i++) {
  const { first, length, base } = row(i)
  const end = i + 1 < count ? row(i + 1).base : vertices
  const n = end - base
  const position = new Int16Array(n * 3)
  let size = 0
  for (let v = 0; v < n; v++) {
    for (let k = 0; k < 3; k++) {
      size = Math.max(size, Math.abs(view.getFloat32(start + (base + v) * STRIDE + k * 4, true)))
    }
  }
  const normal = new Int8Array(n * 3)
  const color = new Uint8Array(n * 4)
  const uv = new Uint16Array(n * 2)
  const rig = new Uint8Array(n * 4)
  const kind = new Uint8Array(n * 4)
  for (let v = 0; v < n; v++) {
    const o = start + (base + v) * STRIDE
    for (let k = 0; k < 3; k++) {
      position[v * 3 + k] = Math.round((view.getFloat32(o + k * 4, true) / size) * 32_767)
      normal[v * 3 + k] = view.getInt8(o + 12 + k)
    }
    kind[v * 4] = view.getInt8(o + 15)
    for (let k = 0; k < 4; k++) {
      color[v * 4 + k] = view.getUint8(o + 16 + k)
      rig[v * 4 + k] = view.getUint8(o + 24 + k)
    }
    uv[v * 2] = view.getUint16(o + 20, true)
    uv[v * 2 + 1] = view.getUint16(o + 22, true)
  }
  const index = new Uint16Array(
    data.slice(indexStart + first * 2, indexStart + (first + length) * 2),
  )
  triangles += length / 3
  const put = (
    type: GLTF.AccessorType,
    array: Int16Array | Int8Array | Uint8Array | Uint16Array,
    normalized = false,
  ) =>
    doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer)
  const parts = {
    POSITION: put('VEC3', position, true),
    NORMAL: put('VEC3', normal, true),
    COLOR_0: put('VEC4', color, true),
    TEXCOORD_0: put('VEC2', uv, true),
    // Surface layer, bone, weight, eye height, then the material kind. Nothing here is interpolated between models.
    _RIG: put('VEC4', rig),
    _KIND: put('VEC4', kind),
  }
  const make = (indices: Uint16Array) => {
    const p = doc.createPrimitive().setIndices(put('SCALAR', indices))
    for (const [name, accessor] of Object.entries(parts)) {
      p.setAttribute(name, accessor)
    }
    return p
  }
  const name = MODELS[i] ?? `far_${MODELS[i - MODELS.length] ?? ''}`
  if (i >= MODELS.length + GHOSTS) {
    throw new Error(`Model ${i} has no name`)
  }
  const add = (title: string, indices: Uint16Array) =>
    scene.addChild(
      doc
        .createNode(title)
        .setScale([size, size, size])
        .setMesh(doc.createMesh(title).addPrimitive(make(indices))),
    )
  add(name, index)
  const simple = (part: number, error: number): Uint16Array => {
    const [out] = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(index),
      Float32Array.from(position, (p) => p / 32_767),
      3,
      Float32Array.from(normal, (p) => p / 127),
      3,
      [0.4, 0.4, 0.4],
      null,
      Math.floor((length * part) / 3) * 3,
      error,
    )
    console.log(`${name}: ${length / 3} triangles, ${out.length / 3} in the small copy`)
    return new Uint16Array(out)
  }
  // Phones draw light copies. The shadow of a heavy model comes from a rough one.
  if (i < GHOSTS) {
    add(`light_${name}`, simple(LIGHT, LIGHT_ERROR))
  } else if (i < MODELS.length && length / 3 > HEAVY) {
    add(`light_${name}`, simple(LIGHT, LIGHT_ERROR / 2))
    if (i < FIRST_WALL) {
      add(`far_${name}`, simple(0.12, 0.08))
    }
  }
}

await MeshoptEncoder.ready
doc.createExtension(KHRMeshQuantization).setRequired(true)
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const bytes = await io.writeBinary(doc)
const small = Bun.gzipSync(new Uint8Array(bytes), { level: 9 })
await Bun.write(new URL('../assets/models.glb.gz', import.meta.url), small)
console.log(
  `${count} models, ${vertices} vertices, ${triangles} triangles, ${(small.length / 1e6).toFixed(2)} MB`,
)
