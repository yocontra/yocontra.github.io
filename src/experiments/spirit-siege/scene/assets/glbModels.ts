import { createElement, useEffect, useMemo, useRef, useState } from 'react'
import {
  type BufferGeometry,
  Cache,
  Color,
  DoubleSide,
  Euler,
  type Group,
  type InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Quaternion,
  type Texture,
  Vector3,
} from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader, type GLTFParser } from 'three/examples/jsm/loaders/GLTFLoader.js'

const MODEL_BASE_URL = '/experiments/spirit-siege/models/'

Cache.enabled = true

const sharedTexCache = new Map<string, Promise<Texture>>()

function getSharedTextureKey(parser: GLTFParser, textureIndex: number): string | null {
  const json = parser.json as {
    textures?: { source?: number; sampler?: number }[]
    images?: { uri?: string }[]
    samplers?: { wrapS?: number; wrapT?: number; minFilter?: number; magFilter?: number }[]
  }
  const texDef = json.textures?.[textureIndex]
  const srcIdx = texDef?.source
  if (typeof srcIdx !== 'number') {
    return null
  }
  const uri = json.images?.[srcIdx]?.uri
  if (!uri?.startsWith('tex/')) {
    return null
  }
  const sampler = typeof texDef?.sampler === 'number' ? json.samplers?.[texDef.sampler] : undefined
  const sKey = `${sampler?.wrapS ?? 10_497}:${sampler?.wrapT ?? 10_497}:${sampler?.minFilter ?? 9987}:${sampler?.magFilter ?? 9729}`
  return `${uri}|${sKey}`
}

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
loader.register((parser) => ({
  name: 'SS_SHARED_TEX',
  loadTexture(textureIndex: number): Promise<Texture> | null {
    const key = getSharedTextureKey(parser, textureIndex)
    if (!key) {
      return null
    }
    const existing = sharedTexCache.get(key)
    if (existing) {
      return existing
    }
    const texDef = (parser.json as { textures?: { source?: number }[] }).textures?.[textureIndex]
    const srcIdx = texDef?.source
    if (typeof srcIdx !== 'number') {
      return null
    }
    const p = parser.loadTextureImage(textureIndex, srcIdx, parser.textureLoader).catch((err) => {
      sharedTexCache.delete(key)
      throw err
    })
    sharedTexCache.set(key, p)
    return p
  },
}))

const gltfCache = new Map<string, Promise<Group>>()
const resolvedCache = new Map<string, Group>()

function patchLoadedScene(root: Group): Group {
  root.traverse((obj: Object3D) => {
    if (!(obj instanceof Mesh)) {
      return
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const mat of mats) {
      if (!(mat instanceof MeshStandardMaterial)) {
        continue
      }
      if (mat.alphaTest > 0) {
        mat.side = DoubleSide
        mat.transparent = false
        mat.depthWrite = true
        mat.envMapIntensity = 1.25
        // Preserve authored spherical canopy normals & add gentle foliage wrap/rim matching Exact 3.
        mat.customProgramCacheKey = () => 'ss-foliage-mask-v1'
        mat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <normal_fragment_begin>',
              `#include <normal_fragment_begin>
              normal = normalize(vNormal);`,
            )
            .replace(
              '#include <dithering_fragment>',
              `vec3 _folView = normalize(vViewPosition);
              float _folRim = pow(clamp(1.0 - max(dot(normalize(vNormal), _folView), 0.0), 0.0, 1.0), 2.4);
              gl_FragColor.rgb += diffuseColor.rgb * (0.14 + _folRim * 0.24);
              #include <dithering_fragment>`,
            )
        }
        // Prevent harsh shadow-map self-shadow acne on thin overlapping alpha-MASK foliage cards.
        obj.receiveShadow = false
      } else if (mat.transparent && mat.opacity < 0.99) {
        mat.depthWrite = false
      }
      mat.needsUpdate = true
    }
  })
  return root
}

/** Load and cache a shared Blender GLB from /experiments/spirit-siege/models/<stem>.glb. */
export function loadGlbStem(stem: string): Promise<Group> {
  const existing = gltfCache.get(stem)
  if (existing) {
    return existing
  }
  const p = new Promise<Group>((resolve, reject) => {
    loader.load(
      `${MODEL_BASE_URL}${stem}.glb`,
      (gltf) => {
        const patched = patchLoadedScene(gltf.scene)
        resolvedCache.set(stem, patched)
        resolve(patched)
      },
      undefined,
      (err) => {
        gltfCache.delete(stem)
        reject(err)
      },
    )
  })
  gltfCache.set(stem, p)
  return p
}

export function getResolvedGlb(stem: string): Group | null {
  return resolvedCache.get(stem) ?? null
}

export function preloadGlbStems(stems: readonly string[]): void {
  for (const s of stems) {
    if (!gltfCache.has(s)) {
      void loadGlbStem(s).catch(() => {
        // Ignore transient offline/unmounted fetch failures; individual components retry cleanly.
      })
    }
  }
}

export function preloadGlbStemsAsync(stems: readonly string[]): Promise<void> {
  return Promise.all(
    stems.map((s) =>
      loadGlbStem(s).catch(() => {
        // Keep startup resilient if a single asset fails transiently.
      }),
    ),
  ).then(() => undefined)
}

export interface CloneGlbOptions {
  castShadow?: boolean
  receiveShadow?: boolean
  clonePrimaryMat?: boolean
  disableRaycast?: boolean
}

export interface ClonedGlbResult {
  root: Group
  /** Primary material (glTF material slot 0) cloned when `clonePrimaryMat` is true (e.g. ghosts). */
  primaryMats: MeshStandardMaterial[]
  dispose: () => void
}

function getMatIndex(mesh: Mesh, fallbackIdx: number): number {
  const ud = mesh.userData as { materialIndex?: number } | undefined
  if (typeof ud?.materialIndex === 'number') {
    return ud.materialIndex
  }
  return fallbackIdx
}

function clonePrimaryOnMesh(
  obj: Mesh,
  ctx: {
    sourceName: string
    ownedMats: Material[]
    primaryMats: MeshStandardMaterial[]
    assigned: boolean
  },
): void {
  if (Array.isArray(obj.material)) {
    obj.material = obj.material.map((m, slotIdx) => {
      if (slotIdx === 0 && m instanceof MeshStandardMaterial) {
        const c = m.clone()
        ctx.ownedMats.push(c)
        ctx.primaryMats.push(c)
        return c
      }
      return m
    })
    return
  }
  if (!(obj.material instanceof MeshStandardMaterial)) {
    return
  }
  const idx = getMatIndex(obj, ctx.assigned ? 1 : 0)
  if (ctx.assigned && idx !== 0) {
    return
  }
  const matName = obj.material.name
  const isSlot0 =
    !ctx.assigned ||
    obj.name.endsWith('_0') ||
    obj.name === ctx.sourceName ||
    ctx.primaryMats.some((pm) => pm.name === matName)
  if (isSlot0) {
    const c = obj.material.clone()
    obj.material = c
    ctx.ownedMats.push(c)
    ctx.primaryMats.push(c)
    ctx.assigned = true
  }
}

function applyMeshFlags(obj: Mesh, opts: CloneGlbOptions): void {
  const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
  const hasAlphaMask = mats.some((m) => m instanceof MeshStandardMaterial && m.alphaTest > 0)
  if (opts.castShadow !== undefined) {
    obj.castShadow = opts.castShadow
  }
  if (opts.receiveShadow !== undefined) {
    obj.receiveShadow = hasAlphaMask ? false : opts.receiveShadow
  }
  if (opts.disableRaycast) {
    obj.raycast = () => null
  }
}

/** Deep-clone a cached GLB scene, preserving shared geometries & textures while allowing safe per-entity overrides. */
export function cloneGlbScene(source: Group, opts: CloneGlbOptions = {}): ClonedGlbResult {
  const root = source.clone(true)
  const ctx = {
    sourceName: source.name,
    ownedMats: [] as Material[],
    primaryMats: [] as MeshStandardMaterial[],
    assigned: false,
  }

  root.traverse((obj: Object3D) => {
    if (!(obj instanceof Mesh)) {
      return
    }
    applyMeshFlags(obj, opts)
    if (opts.clonePrimaryMat) {
      clonePrimaryOnMesh(obj, ctx)
    }
  })

  return {
    root,
    primaryMats: ctx.primaryMats,
    dispose: () => {
      for (const m of ctx.ownedMats) {
        m.dispose()
      }
    },
  }
}

export function applyPrimaryTint(
  mats: readonly MeshStandardMaterial[],
  tint: { colorHex: string; emissiveHex: string; emissiveIntensity: number; opacity: number },
): void {
  const c = new Color(tint.colorHex)
  const e = new Color(tint.emissiveHex)
  const transparent = tint.opacity < 0.99
  for (const m of mats) {
    m.color.copy(c)
    m.emissive.copy(e)
    m.emissiveIntensity = tint.emissiveIntensity
    m.opacity = tint.opacity
    if (m.transparent !== transparent) {
      m.transparent = transparent
      m.depthWrite = !transparent
      m.needsUpdate = true
    }
  }
}

export function useGlbAsset(stem: string): Group | null {
  const [asset, setAsset] = useState<Group | null>(() => getResolvedGlb(stem))
  useEffect(() => {
    const cached = getResolvedGlb(stem)
    if (cached) {
      setAsset(cached)
      return
    }
    let alive = true
    void loadGlbStem(stem)
      .then((loaded) => {
        if (alive) {
          setAsset(loaded)
        }
      })
      .catch((err) => {
        if (alive) {
          console.warn(`[spirit-siege] failed to load GLB "${stem}":`, err)
        }
      })
    return () => {
      alive = false
    }
  }, [stem])
  return asset
}

export function GlbModel({
  stem,
  position,
  rotation,
  scale,
  castShadow = true,
  receiveShadow = true,
  disableRaycast = false,
}: {
  stem: string
  position?: [number, number, number]
  rotation?: [number, number, number]
  scale?: number | [number, number, number]
  castShadow?: boolean
  receiveShadow?: boolean
  disableRaycast?: boolean
}) {
  const asset = useGlbAsset(stem)
  const cloned = useMemo(() => {
    if (!asset) {
      return null
    }
    return cloneGlbScene(asset, { castShadow, receiveShadow, disableRaycast })
  }, [asset, castShadow, receiveShadow, disableRaycast])

  useEffect(() => () => cloned?.dispose(), [cloned])
  if (!cloned) {
    return null
  }
  return createElement('primitive', { object: cloned.root, position, rotation, scale })
}

export interface GlbInstance {
  pos: readonly [number, number, number]
  rot?: readonly [number, number, number]
  scale?: number | readonly [number, number, number]
}

interface GlbPart {
  key: string
  geometry: BufferGeometry
  material: Material
  localMatrix: Matrix4
  hasAlphaMask: boolean
}

const _instPos = new Vector3()
const _instEuler = new Euler()
const _instQuat = new Quaternion()
const _instScale = new Vector3()
const _instMat = new Matrix4()
const _instFinal = new Matrix4()

function collectGlbParts(root: Group): GlbPart[] {
  root.updateMatrixWorld(true)
  const parts: GlbPart[] = []
  let idx = 0
  root.traverse((obj: Object3D) => {
    if (!(obj instanceof Mesh)) {
      return
    }
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material
    if (!mat) {
      return
    }
    const hasAlphaMask = mat instanceof MeshStandardMaterial && mat.alphaTest > 0
    parts.push({
      key: `${obj.uuid}-${idx++}`,
      geometry: obj.geometry,
      material: mat,
      localMatrix: obj.matrixWorld.clone(),
      hasAlphaMask,
    })
  })
  return parts
}

function writeInstanceMatrix(
  mesh: InstancedMesh,
  index: number,
  inst: GlbInstance,
  local: Matrix4,
): void {
  _instPos.set(inst.pos[0], inst.pos[1], inst.pos[2])
  if (inst.rot) {
    _instEuler.set(inst.rot[0], inst.rot[1], inst.rot[2])
    _instQuat.setFromEuler(_instEuler)
  } else {
    _instQuat.identity()
  }
  const sc = inst.scale
  if (typeof sc === 'number') {
    _instScale.set(sc, sc, sc)
  } else if (sc) {
    _instScale.set(sc[0], sc[1], sc[2])
  } else {
    _instScale.set(1, 1, 1)
  }
  _instMat.compose(_instPos, _instQuat, _instScale)
  _instFinal.multiplyMatrices(_instMat, local)
  mesh.setMatrixAt(index, _instFinal)
}

function InstancedGlbPart({
  part,
  instances,
  castShadow,
  receiveShadow,
}: {
  part: GlbPart
  instances: readonly GlbInstance[]
  castShadow: boolean
  receiveShadow: boolean
}) {
  const ref = useRef<InstancedMesh>(null)
  useEffect(() => {
    const mesh = ref.current
    if (!mesh) {
      return
    }
    for (let i = 0; i < instances.length; i++) {
      writeInstanceMatrix(mesh, i, instances[i], part.localMatrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [instances, part.localMatrix])

  return createElement('instancedMesh', {
    ref,
    args: [part.geometry, part.material, instances.length],
    castShadow,
    receiveShadow: part.hasAlphaMask ? false : receiveShadow,
    frustumCulled: false,
    raycast: () => null,
  })
}

/** Hardware-instanced multi-part GLB renderer (collapses N clones into 1 draw call per primitive slot). */
export function InstancedGlb({
  stem,
  instances,
  castShadow = false,
  receiveShadow = true,
}: {
  stem: string
  instances: readonly GlbInstance[]
  castShadow?: boolean
  receiveShadow?: boolean
}) {
  const asset = useGlbAsset(stem)
  const parts = useMemo(() => (asset ? collectGlbParts(asset) : []), [asset])
  if (parts.length === 0 || instances.length === 0) {
    return null
  }
  return createElement(
    'group',
    null,
    ...parts.map((part) =>
      createElement(InstancedGlbPart, {
        key: `${part.key}-${instances.length}`,
        part,
        instances,
        castShadow,
        receiveShadow,
      }),
    ),
  )
}
