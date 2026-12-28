import {
  type BufferAttribute,
  DataArrayTexture,
  Float32BufferAttribute,
  type InterleavedBufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { TEXTURES } from '../assets/files.ts'
import modelsUrl from '../assets/models.glb.gz?url'
import surfacesUrl from '../assets/textures/surfaces.webp?url'
import type { ModelShape } from './batch.ts'

const TILE = 512
const ACROSS = 4
const LAYERS = 8
const SMOOTH = 8

export interface Library {
  readonly shapes: ReadonlyMap<string, ModelShape>
  readonly surfaces: DataArrayTexture
}

let loading: Promise<Library> | null = null

/** Loads the models and the surface tiles once. */
export function loadLibrary(): Promise<Library> {
  loading ??= Promise.all([loadShapes(), loadSurfaces()]).then(([shapes, surfaces]) => ({
    shapes,
    surfaces,
  }))
  return loading
}

/** Hosts do not compress models, so the file is compressed. A server can still unpack it on the way. */
async function unpacked(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Models: ${response.status}`)
  }
  const file = await response.blob()
  const [first, second] = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  if (first !== 0x1f || second !== 0x8b) {
    return file.arrayBuffer()
  }
  return new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

async function loadShapes(): Promise<Map<string, ModelShape>> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.parseAsync(await unpacked(modelsUrl), '')
  const shapes = new Map<string, ModelShape>()
  for (const node of gltf.scene.children) {
    if (!(node instanceof Mesh)) {
      continue
    }
    const a = node.geometry.attributes as Record<string, BufferAttribute>
    const index = node.geometry.index as BufferAttribute
    const { position, normal, uv, color, _rig, _kind } = a
    if (!(position && normal && uv && color && _rig && _kind)) {
      throw new Error(`Model ${node.name} is not complete`)
    }
    shapes.set(node.name, {
      index,
      attributes: {
        // The file keeps positions as 16-bit numbers and the size on the node.
        position: scaled(position, node.scale.x),
        normal,
        uv,
        aColor: color,
        aRig: _rig,
        aKind: _kind,
      },
    })
  }
  return shapes
}

function scaled(a: BufferAttribute | InterleavedBufferAttribute, by: number): BufferAttribute {
  const out = new Float32Array(a.count * 3)
  for (let i = 0; i < a.count; i++) {
    out[i * 3] = a.getX(i) * by
    out[i * 3 + 1] = a.getY(i) * by
    out[i * 3 + 2] = a.getZ(i) * by
  }
  return new Float32BufferAttribute(out, 3)
}

/** One picture holds eight tiles. The shader reads them as layers, so that tiles repeat without seams. */
async function loadSurfaces(): Promise<DataArrayTexture> {
  const image = await new TextureLoader().loadAsync(surfacesUrl)
  const canvas = document.createElement('canvas')
  canvas.width = TILE
  canvas.height = TILE
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) {
    throw new Error('No 2D canvas')
  }
  const bytes = TILE * TILE * 4
  const data = new Uint8Array(bytes * LAYERS)
  for (let i = 0; i < LAYERS; i++) {
    const x = (i % ACROSS) * TILE
    const y = Math.floor(i / ACROSS) * TILE
    pen.drawImage(image.image as CanvasImageSource, x, y, TILE, TILE, 0, 0, TILE, TILE)
    data.set(pen.getImageData(0, 0, TILE, TILE).data, bytes * i)
  }
  image.dispose()
  const t = new DataArrayTexture(data, TILE, TILE, LAYERS)
  t.wrapS = RepeatWrapping
  t.wrapT = RepeatWrapping
  t.minFilter = LinearMipmapLinearFilter
  t.magFilter = LinearFilter
  t.generateMipmaps = true
  t.anisotropy = SMOOTH
  t.needsUpdate = true
  return t
}

const kept = new Map<string, Promise<Texture>>()

/** A tile for a floor or a wall. `linear` is for pictures that hold numbers, such as normals. */
/** The clouds around the house. */
export const loadNight = (): Promise<Texture> => loadTile('night')
/** The two pictures of a floor. */
export const loadFloor = (name: string): Promise<[Texture, Texture]> =>
  Promise.all([loadTile(name), loadTile(`${name}_s`, true)])

function loadTile(name: string, linear = false): Promise<Texture> {
  let t = kept.get(name)
  if (!t) {
    const url = TEXTURES[`./textures/${name}.webp`]
    if (!url) {
      return Promise.reject(new Error(`No texture ${name}`))
    }
    t = new TextureLoader().loadAsync(url).then((map) => {
      map.wrapS = RepeatWrapping
      map.wrapT = RepeatWrapping
      map.anisotropy = SMOOTH
      if (!linear) {
        map.colorSpace = SRGBColorSpace
      }
      return map
    })
    kept.set(name, t)
    t.catch(() => kept.delete(name)) // the next room can try again
  }
  return t
}
