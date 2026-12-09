import { useFrame, useThree } from '@react-three/fiber'
import type { RefObject } from 'react'
import { memo, useEffect, useMemo, useRef } from 'react'
import {
  type Camera,
  type CanvasTexture,
  type DirectionalLight,
  DoubleSide,
  Fog,
  type Group,
  MathUtils,
  type Mesh,
  PerspectiveCamera,
  Vector3,
} from 'three'
import { getConfig } from '../config/rules.ts'
import type { InputSnapshot } from '../platform/input.ts'
import type { Position3D } from '../types.ts'
import { drawRangeRingCanvas, drawShockReticleCanvas } from './tacticalTextures.ts'

// Pre-allocated GC-safe camera scratch vectors
const _camTarget = new Vector3()
const _camDesired = new Vector3()

/** Lazy-cached custom painted 3D tactical textures (Arcane Compass Range Ring + Shock Bell Reticle). */
let _cachedTacticalTextures: {
  rangeRingTex: CanvasTexture
  shockReticleTex: CanvasTexture
} | null = null

export function getTacticalTextures(): {
  rangeRingTex: CanvasTexture
  shockReticleTex: CanvasTexture
} {
  if (_cachedTacticalTextures) {
    return _cachedTacticalTextures
  }
  _cachedTacticalTextures = {
    rangeRingTex: drawRangeRingCanvas(),
    shockReticleTex: drawShockReticleCanvas(),
  }
  return _cachedTacticalTextures
}

function ArcaneRangeRingImpl({
  position,
  range,
  color,
}: {
  position: Position3D
  range: number
  color: string
}) {
  const meshRef = useRef<Mesh>(null)
  const { rangeRingTex } = useMemo(() => getTacticalTextures(), [])

  useFrame(({ clock }) => {
    if (meshRef.current) {
      meshRef.current.rotation.z = clock.getElapsedTime() * 0.24
    }
  })

  return (
    <mesh
      ref={meshRef}
      position={[position[0], 0.14, position[2]]}
      rotation={[-Math.PI / 2, 0, 0]}
      raycast={() => null}
    >
      <planeGeometry args={[range * 2, range * 2]} />
      <meshBasicMaterial
        map={rangeRingTex}
        color={color}
        transparent
        opacity={0.92}
        depthWrite={false}
        side={DoubleSide}
      />
    </mesh>
  )
}

/** Slowly rotating custom-painted Arcane Compass Range Indicator. */
export const ArcaneRangeRing = memo(ArcaneRangeRingImpl)

function SelectedTileMarkerImpl({
  position,
  color = '#fde047',
  range = 0,
}: {
  position: Position3D
  color?: string
  range?: number
}) {
  const pulseRef = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    if (!pulseRef.current) {
      return
    }
    const s = 1 + Math.sin(clock.getElapsedTime() * 4.5) * 0.04
    pulseRef.current.scale.set(s, s, 1)
  })

  return (
    <group position={position}>
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.86, 1.86]} />
        <meshBasicMaterial color={color} transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <mesh ref={pulseRef} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
        <ringGeometry args={[1.15, 1.32, 4]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} side={DoubleSide} />
      </mesh>
      {range > 0 && <ArcaneRangeRing position={[0, 0, 0]} range={range} color={color} />}
    </group>
  )
}

/** Crisp 3D Tile Selection Frame for any tapped open grass tile. */
export const SelectedTileMarker = memo(SelectedTileMarkerImpl)

function OnboardingBeaconImpl({
  position,
  color = '#fbbf24',
  elevated = false,
}: {
  position: Position3D
  color?: string
  elevated?: boolean
}) {
  const ringRef = useRef<Mesh>(null)
  const arrowRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 4.5) * 0.14
      ringRef.current.scale.set(s, s, 1)
    }
    if (arrowRef.current) {
      const baseY = elevated ? 3.45 : 1.75
      arrowRef.current.position.y = baseY + Math.sin(t * 5.0) * 0.28
      arrowRef.current.rotation.y = t * 1.8
    }
  })

  return (
    <group position={position}>
      <mesh
        ref={ringRef}
        position={[0, 0.12, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <ringGeometry args={[0.92, 1.18, 28]} />
        <meshBasicMaterial color={color} transparent opacity={0.92} side={DoubleSide} />
      </mesh>
      <group ref={arrowRef} position={[0, elevated ? 3.45 : 1.75, 0]}>
        <mesh position={[0, 0.34, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.14, 0.14, 0.44, 12]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[0, -0.05, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
          <coneGeometry args={[0.34, 0.48, 12]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.8} />
        </mesh>
      </group>
    </group>
  )
}

/** Interactive 3D Onboarding Beacon (pulsing ring + gently bobbing pointer chevron, raycast-transparent). */
export const OnboardingBeacon = memo(OnboardingBeaconImpl)

function computeResponsiveFov(aspect: number, baseFov: number): number {
  if (aspect < 1) {
    return Math.min(78, baseFov / Math.max(aspect, 0.45) ** 0.43)
  }
  if (aspect < 1.45) {
    return Math.min(52, baseFov + (1.45 - aspect) * 9)
  }
  return baseFov
}

function computeFogPull(aspect: number): number {
  if (aspect < 1) {
    return Math.min(1.55, 1 / Math.sqrt(Math.max(aspect, 0.45)))
  }
  if (aspect < 1.55) {
    return 1.0 + (1.55 - aspect) * 0.22
  }
  return 1.0
}

function computeCameraPullback(aspect: number, isShortLandscape: boolean): number {
  if (aspect < 1) {
    return Math.min(1.52, 1 / Math.sqrt(Math.max(aspect, 0.45)))
  }
  if (aspect < 1.55) {
    return 1.0 + (1.55 - aspect) * 0.24
  }
  return isShortLandscape ? 1.08 : 1.0
}

interface ShowcaseCameraParams {
  camera: Camera
  t: number
  dt: number
  aspect: number
  housePos: Position3D
  houseDoorYaw: number
}

function updateShowcaseCamera({
  camera,
  t,
  dt,
  aspect,
  housePos,
  houseDoorYaw,
}: ShowcaseCameraParams): void {
  const sway = Math.sin(t * 0.42) * 0.24
  const viewYaw = houseDoorYaw + sway
  const dist = aspect < 1 ? 13.8 : 11.4
  const elev = aspect < 1 ? 6.6 : 5.7
  const rightX = Math.cos(viewYaw)
  const rightZ = -Math.sin(viewYaw)
  const sideShift = aspect >= 1 ? 2.15 : 0
  const lookY = aspect < 1 ? 1.55 : 2.95

  _camDesired.set(
    housePos[0] + Math.sin(viewYaw) * dist + rightX * sideShift,
    housePos[1] + elev,
    housePos[2] + Math.cos(viewYaw) * dist + rightZ * sideShift,
  )
  camera.position.lerp(_camDesired, Math.min(1, 5.2 * dt))
  _camTarget.set(
    housePos[0] + rightX * sideShift,
    housePos[1] + lookY,
    housePos[2] + rightZ * sideShift,
  )
  camera.lookAt(_camTarget)
}

function updateStartMenuCamera({
  camera,
  t,
  dt,
  aspect,
}: {
  camera: Camera
  t: number
  dt: number
  aspect: number
}): void {
  const orbitAngle = t * 0.14
  let radius = 29
  if (aspect < 1) {
    radius = 34.5
  } else if (aspect < 1.45) {
    radius = 31.2
  }
  const elev = aspect < 1 ? 24.5 : 21.5
  _camDesired.set(
    Math.sin(orbitAngle) * radius * 0.85,
    elev + Math.sin(t * 0.25) * 1.4,
    Math.cos(orbitAngle) * radius * 0.85,
  )
  camera.position.lerp(_camDesired, Math.min(1, 2.8 * dt))
  _camTarget.set(0, 1.0, -0.5)
  camera.lookAt(_camTarget)
}

function applyCameraPan({
  inputRef,
  panOffsetRef,
  isPaused,
  dt,
}: {
  inputRef: RefObject<InputSnapshot>
  panOffsetRef: RefObject<{ x: number; z: number }>
  isPaused: boolean
  dt: number
}): void {
  const actions = inputRef.current.actions
  if (isPaused) {
    return
  }
  const speed = getConfig('cameraPanSpeed')
  if (actions.left) {
    panOffsetRef.current.x -= speed * dt
  }
  if (actions.right) {
    panOffsetRef.current.x += speed * dt
  }
  if (actions.up) {
    panOffsetRef.current.z -= speed * dt
  }
  if (actions.down) {
    panOffsetRef.current.z += speed * dt
  }
  panOffsetRef.current.x = MathUtils.clamp(panOffsetRef.current.x, -13, 13)
  panOffsetRef.current.z = MathUtils.clamp(panOffsetRef.current.z, -8.5, 8.5)
}

/**
 * Tactical Camera Controller:
 * - Cinematic orbital flyover on the Start Screen showing each live 3D biome
 * - Hero close-up Sanctuary showcase during Sanctuary Upgrades
 * - Smooth spring-damped WASD/Arrows/drag pan + wheel/pinch zoom + portrait pullback & impact shake
 */
export function TacticalCameraController({
  inputRef,
  panOffsetRef,
  zoomRef,
  camShakeRef,
  isPaused,
  isStartMenu,
  houseShowcaseMode,
  housePos,
  houseDoorYaw,
  baseFogNear,
  baseFogFar,
}: {
  inputRef: RefObject<InputSnapshot>
  panOffsetRef: RefObject<{ x: number; z: number }>
  zoomRef: RefObject<number>
  camShakeRef: RefObject<number>
  isPaused: boolean
  isStartMenu: boolean
  houseShowcaseMode: boolean
  housePos: Position3D
  houseDoorYaw: number
  baseFogNear: number
  baseFogFar: number
}) {
  const { camera, scene, size } = useThree()
  const baseFov = getConfig('fov')

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height)
    if (camera instanceof PerspectiveCamera) {
      camera.fov = computeResponsiveFov(aspect, baseFov)
      camera.updateProjectionMatrix()
    }
    if (scene.fog instanceof Fog) {
      const fogPull = computeFogPull(aspect)
      scene.fog.near = baseFogNear * fogPull
      scene.fog.far = baseFogFar * fogPull
    }
  }, [camera, scene, size.width, size.height, baseFov, baseFogNear, baseFogFar])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1)
    const t = clock.getElapsedTime()
    const aspect = size.width / Math.max(1, size.height)

    if (houseShowcaseMode) {
      updateShowcaseCamera({ camera, t, dt, aspect, housePos, houseDoorYaw })
      return
    }
    if (isStartMenu) {
      updateStartMenuCamera({ camera, t, dt, aspect })
      return
    }

    applyCameraPan({ inputRef, panOffsetRef, isPaused, dt })

    if (camShakeRef.current > 0) {
      camShakeRef.current = Math.max(0, camShakeRef.current - dt * 3.8)
    }
    const shake = camShakeRef.current
    const shakeX = shake > 0 ? Math.sin(t * 62) * 0.34 * shake : 0
    const shakeY = shake > 0 ? Math.cos(t * 54) * 0.22 * shake : 0

    const isShortLandscape = aspect > 1.85 && size.height < 460
    const zScale = computeCameraPullback(aspect, isShortLandscape) * zoomRef.current
    let dockBiasZ = 0
    if (aspect < 1) {
      dockBiasZ = 1.15
    } else if (isShortLandscape) {
      dockBiasZ = 0.75
    }

    const px = panOffsetRef.current.x
    const pz = panOffsetRef.current.z
    _camDesired.set(
      px + getConfig('cameraX') * zScale + shakeX,
      getConfig('cameraY') * zScale + shakeY,
      pz + dockBiasZ + getConfig('cameraZ') * zScale,
    )
    camera.position.lerp(_camDesired, Math.min(1, 8.5 * dt))
    _camTarget.set(px + shakeX * 0.5, 0, pz + dockBiasZ - 0.6)
    camera.lookAt(_camTarget)
  })

  return null
}

/** High-definition Biome Key Light + Contrasting Rim Back-Light for sculpted model definition. */
export function MoonDirectionalLight({
  sunColor,
  rimColor,
  shadowMapSize,
}: {
  sunColor: string
  rimColor: string
  shadowMapSize: [number, number]
}) {
  const lightRef = useRef<DirectionalLight>(null)

  useEffect(() => {
    if (lightRef.current) {
      lightRef.current.target.position.set(0, 0, 0)
      lightRef.current.target.updateMatrixWorld()
    }
  }, [])

  return (
    <group>
      <directionalLight
        ref={lightRef}
        position={[16, 30, 18]}
        intensity={getConfig('sunIntensity')}
        color={sunColor}
        castShadow
        shadow-mapSize={shadowMapSize}
        shadow-camera-near={4}
        shadow-camera-far={82}
        shadow-camera-left={-23}
        shadow-camera-right={23}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0003}
        shadow-normalBias={0.028}
      />
      <directionalLight position={[-16, 15, -20]} intensity={1.7} color={rimColor} />
    </group>
  )
}
