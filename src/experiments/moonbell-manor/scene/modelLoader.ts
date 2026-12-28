import { useGLTF } from '@react-three/drei'
import { useMemo } from 'react'
import {
  type Material,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  type Quaternion,
  Vector3,
} from 'three'

export const MOONBELL_MODEL_BASE = '/experiments/moonbell-manor/models/'

export function modelUrl(file: string): string {
  return `${MOONBELL_MODEL_BASE}${file.endsWith('.glb') ? file : `${file}.glb`}`
}

const _pivotVec = new Vector3()
const _rotPivotVec = new Vector3()

/**
 * Rotate `obj` by `quat` around a model-space pivot `at` while preserving the
 * mesh's baked local coordinates (matches Exact 3 `player/animation.rs` and
 * `characters/spirits/motion.rs` exactly).
 */
export function setPivotTransform(
  obj: Object3D | null,
  at: readonly [number, number, number],
  quat: Quaternion,
  extraOffset?: readonly [number, number, number],
): void {
  if (!obj) {
    return
  }
  _pivotVec.set(at[0], at[1], at[2])
  _rotPivotVec.copy(_pivotVec).applyQuaternion(quat)
  obj.quaternion.copy(quat)
  obj.position.copy(_pivotVec).sub(_rotPivotVec)
  if (extraOffset) {
    obj.position.x += extraOffset[0]
    obj.position.y += extraOffset[1]
    obj.position.z += extraOffset[2]
  }
}

const NO_SHADOW_PREFIXES = [
  'ext_cobble',
  'ext_lawn',
  'ext_walkway',
  'ext_ridge',
  'ext_moon',
  'ext_tower_win',
  'sh_floor',
  'sh_wall',
  'sh_wain',
  'sh_rug',
  'sh_win',
  'sh_rose',
  'sh_pcanvas',
  'sh_doily',
  'sh_cloche',
  'sh_bot',
  'sh_cork',
  'sh_step',
  'sh_hearth_slab',
  'sh_base_',
  'sh_firebox',
  'sh_flame',
]

function shouldCastShadow(name: string, defaultCast: boolean): boolean {
  if (!defaultCast || name.includes('_nocast_')) {
    return false
  }
  return !NO_SHADOW_PREFIXES.some((prefix) => name.startsWith(prefix))
}

const METAL_GLASS_KEYWORDS = [
  'brass',
  'silver',
  'copper',
  'iron',
  'cloche',
  'crystal',
  'glass',
  'water',
  'crown',
  'bezel',
  'horn',
  'vinyl',
]

const MATTE_ARCH_KEYWORDS = [
  'damask',
  'sh_wall',
  'sh_floor',
  'sh_rug',
  'wain',
  'stone',
  'cobble',
  'walnut',
  'wood',
  'bark',
  'leaf',
  'leaves',
  'leather',
  'brick',
  'velvet',
  'book',
  'ledger',
  'parchment',
  'tile',
  'slate',
  'checker',
  'starry',
  'doily',
  'portrait',
  'plaque',
  'horizon',
  'earth',
  'soil',
  'moon',
]

function envIntensityFor(matName: string, meshName: string, override?: number): number {
  if (override !== undefined) {
    return override
  }
  const key = `${matName} ${meshName}`.toLowerCase()
  if (METAL_GLASS_KEYWORDS.some((k) => key.includes(k))) {
    return 1.15
  }
  if (MATTE_ARCH_KEYWORDS.some((k) => key.includes(k))) {
    return 0.28
  }
  return 0.4
}

interface TuneOptions {
  envIntensity: number | undefined
  castShadow: boolean
  receiveShadow: boolean
  cloneMaterials: boolean
}

function tuneMaterials(obj: Object3D, opts: TuneOptions) {
  obj.traverse((child) => {
    if (!(child instanceof Mesh)) {
      return
    }
    child.castShadow = shouldCastShadow(child.name, opts.castShadow)
    child.receiveShadow = opts.receiveShadow
    const cloneMat = (m: Material): Material => {
      const target = opts.cloneMaterials ? m.clone() : m
      const std = target as MeshStandardMaterial
      if ('envMapIntensity' in std && typeof std.envMapIntensity === 'number') {
        std.envMapIntensity = envIntensityFor(std.name, child.name, opts.envIntensity)
      }
      if (std.name === 'harvest_moon' || std.name === 'moon_halo_m') {
        std.fog = false
      }
      if (std.name.includes('halo')) {
        std.depthWrite = false
      }
      return target
    }
    if (Array.isArray(child.material)) {
      child.material = child.material.map(cloneMat)
    } else if (child.material) {
      child.material = cloneMat(child.material)
    }
  })
}

/**
 * Load a canonical Moonbell Manor Blender-authored GLB and return an isolated
 * scene clone so multiple instances (chairs, guests, props) animate independently
 * while sharing cached GPU geometries and textures.
 */
export function useMoonbellModel(
  file: string,
  options: {
    castShadow?: boolean
    receiveShadow?: boolean
    envMapIntensity?: number
    cloneMaterials?: boolean
  } = {},
) {
  const {
    castShadow = true,
    receiveShadow = true,
    envMapIntensity,
    cloneMaterials = false,
  } = options
  const gltf = useGLTF(modelUrl(file))
  return useMemo(() => {
    const clone = gltf.scene.clone(true)
    tuneMaterials(clone, {
      envIntensity: envMapIntensity,
      castShadow,
      receiveShadow,
      cloneMaterials,
    })
    return clone
  }, [gltf.scene, envMapIntensity, castShadow, receiveShadow, cloneMaterials])
}

const CORE_PRELOAD_MODELS: readonly string[] = [
  'room-1.glb',
  'garden-trees.glb',
  'chair.glb',
  'tray-1.glb',
  'tray-2.glb',
  'caretaker.glb',
  'caretaker-head.glb',
  'caretaker-hat.glb',
  'caretaker-cape.glb',
  'caretaker-left-arm.glb',
  'caretaker-right-arm.glb',
  'caretaker-left-leg.glb',
  'caretaker-right-leg.glb',
  'caretaker-bell.glb',
  'caretaker-lantern.glb',
  'mochi.glb',
  'mochi-tail.glb',
  'mochi-halo.glb',
  'watch.glb',
  'watch-dim.glb',
  'compass.glb',
  'compass-dim.glb',
  'locket.glb',
  'locket-dim.glb',
  'musicbox.glb',
  'musicbox-dim.glb',
  'amber.glb',
  'amber-blessed.glb',
  'moonmint.glb',
  'moonmint-blessed.glb',
  'starberry.glb',
  'starberry-blessed.glb',
  'clock-pendulum.glb',
  'owl-head.glb',
  'owl-eyes.glb',
  'luna-body.glb',
  'luna-left.glb',
  'luna-right.glb',
  'floating-taper.glb',
  'gramophone-base.glb',
  'gramophone-horn.glb',
  'hearth-chandelier.glb',
  'kettle-coil.glb',
  'fire-hearth.glb',
  'fire-wisp.glb',
  'fire-altar.glb',
  'fire-witching.glb',
]

const GHOST_PRELOAD_ARCHETYPES: readonly string[] = [
  'gentleman',
  'countess',
  'sailor',
  'bookworm',
  'automaton',
  'botanist',
  'musician',
  'chef',
  'vip',
]

/** Preload all core gameplay and ghost GLBs so spawning never triggers a Suspense flash. */
export function preloadMoonbellCoreModels(): void {
  for (const name of CORE_PRELOAD_MODELS) {
    useGLTF.preload(modelUrl(name))
  }
  for (const arch of GHOST_PRELOAD_ARCHETYPES) {
    for (const suffix of ['', '-arms', '-tail', '-detail']) {
      useGLTF.preload(modelUrl(`${arch}${suffix}.glb`))
    }
  }
  for (const extra of [
    'automaton-detail2.glb',
    'musician-detail2.glb',
    'vip-detail2.glb',
    'vip-detail3.glb',
  ]) {
    useGLTF.preload(modelUrl(extra))
  }
}
