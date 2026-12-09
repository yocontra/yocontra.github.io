import { useFrame, useThree } from '@react-three/fiber'
import type { MutableRefObject } from 'react'
import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { getConfig } from '../constants'
import type { InputSnapshot } from '../input'
import type { Position3D } from '../types'

// Pre-allocated GC-safe camera scratch vectors
const _camTarget = new THREE.Vector3()
const _camDesired = new THREE.Vector3()

/** Lazy-cached custom painted 3D tactical textures (Arcane Compass Range Ring + Shock Bell Reticle). */
let _cachedTacticalTextures: {
  rangeRingTex: THREE.CanvasTexture
  shockReticleTex: THREE.CanvasTexture
} | null = null

export function getTacticalTextures(): {
  rangeRingTex: THREE.CanvasTexture
  shockReticleTex: THREE.CanvasTexture
} {
  if (_cachedTacticalTextures) return _cachedTacticalTextures

  // 1. Ornate Arcane Compass Range Ring Texture
  const rCanvas = document.createElement('canvas')
  rCanvas.width = 512
  rCanvas.height = 512
  const rCtx = rCanvas.getContext('2d')
  if (rCtx) {
    const cx = 256
    const cy = 256
    const fill = rCtx.createRadialGradient(cx, cy, 48, cx, cy, 248)
    fill.addColorStop(0, 'rgba(255, 255, 255, 0.02)')
    fill.addColorStop(0.76, 'rgba(255, 255, 255, 0.08)')
    fill.addColorStop(0.94, 'rgba(255, 255, 255, 0.24)')
    fill.addColorStop(1, 'rgba(255, 255, 255, 0)')
    rCtx.fillStyle = fill
    rCtx.beginPath()
    rCtx.arc(cx, cy, 248, 0, Math.PI * 2)
    rCtx.fill()

    rCtx.strokeStyle = 'rgba(255, 255, 255, 0.96)'
    rCtx.lineWidth = 6
    rCtx.beginPath()
    rCtx.arc(cx, cy, 242, 0, Math.PI * 2)
    rCtx.stroke()

    rCtx.strokeStyle = 'rgba(255, 255, 255, 0.52)'
    rCtx.lineWidth = 2.5
    rCtx.setLineDash([14, 12])
    rCtx.beginPath()
    rCtx.arc(cx, cy, 224, 0, Math.PI * 2)
    rCtx.stroke()
    rCtx.setLineDash([])

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      const isCardinal = i % 6 === 0
      const r1 = isCardinal ? 212 : 228
      const r2 = 242
      rCtx.strokeStyle = isCardinal ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.6)'
      rCtx.lineWidth = isCardinal ? 4 : 2
      rCtx.beginPath()
      rCtx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
      rCtx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2)
      rCtx.stroke()
    }
  }
  const rangeRingTex = new THREE.CanvasTexture(rCanvas)
  rangeRingTex.colorSpace = THREE.SRGBColorSpace
  rangeRingTex.anisotropy = 8

  // 2. Shock Bell Arcane Blast-Radius Reticle Texture
  const sCanvas = document.createElement('canvas')
  sCanvas.width = 512
  sCanvas.height = 512
  const sCtx = sCanvas.getContext('2d')
  if (sCtx) {
    const cx = 256
    const cy = 256
    const wash = sCtx.createRadialGradient(cx, cy, 12, cx, cy, 246)
    wash.addColorStop(0, 'rgba(254, 240, 138, 0.36)')
    wash.addColorStop(0.45, 'rgba(245, 158, 11, 0.16)')
    wash.addColorStop(0.88, 'rgba(253, 224, 71, 0.28)')
    wash.addColorStop(1, 'rgba(253, 224, 71, 0)')
    sCtx.fillStyle = wash
    sCtx.beginPath()
    sCtx.arc(cx, cy, 246, 0, Math.PI * 2)
    sCtx.fill()

    sCtx.strokeStyle = 'rgba(254, 240, 138, 0.96)'
    sCtx.lineWidth = 7
    sCtx.beginPath()
    sCtx.arc(cx, cy, 240, 0, Math.PI * 2)
    sCtx.stroke()

    sCtx.strokeStyle = 'rgba(251, 191, 36, 0.72)'
    sCtx.lineWidth = 3
    sCtx.setLineDash([18, 10])
    sCtx.beginPath()
    sCtx.arc(cx, cy, 212, 0, Math.PI * 2)
    sCtx.stroke()
    sCtx.setLineDash([])

    sCtx.strokeStyle = 'rgba(255, 251, 235, 0.92)'
    sCtx.lineWidth = 4
    sCtx.beginPath()
    sCtx.arc(cx, cy, 66, 0, Math.PI * 2)
    sCtx.stroke()

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const inner = i % 2 === 0 ? 40 : 184
      const outer = i % 2 === 0 ? 112 : 240
      sCtx.lineWidth = i % 2 === 0 ? 4.5 : 3
      sCtx.beginPath()
      sCtx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner)
      sCtx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer)
      sCtx.stroke()
    }
  }
  const shockReticleTex = new THREE.CanvasTexture(sCanvas)
  shockReticleTex.colorSpace = THREE.SRGBColorSpace
  shockReticleTex.anisotropy = 8

  _cachedTacticalTextures = { rangeRingTex, shockReticleTex }
  return _cachedTacticalTextures
}

/** Slowly rotating custom-painted Arcane Compass Range Indicator. */
export const ArcaneRangeRing = React.memo(function ArcaneRangeRing({
  position,
  range,
  color,
}: {
  position: Position3D
  range: number
  color: string
}) {
  const meshRef = useRef<THREE.Mesh>(null)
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
        side={THREE.DoubleSide}
      />
    </mesh>
  )
})

/** Crisp 3D Tile Selection Frame for any tapped open grass tile. */
export const SelectedTileMarker = React.memo(function SelectedTileMarker({
  position,
  color = '#fde047',
  range = 0,
}: {
  position: Position3D
  color?: string
  range?: number
}) {
  const pulseRef = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    if (!pulseRef.current) return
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
        <meshBasicMaterial color={color} transparent opacity={0.95} side={THREE.DoubleSide} />
      </mesh>
      {range > 0 && <ArcaneRangeRing position={[0, 0, 0]} range={range} color={color} />}
    </group>
  )
})

/** Interactive 3D Onboarding Beacon (pulsing ring + gently bobbing pointer chevron, raycast-transparent). */
export const OnboardingBeacon = React.memo(function OnboardingBeacon({
  position,
  color = '#fbbf24',
  elevated = false,
}: {
  position: Position3D
  color?: string
  elevated?: boolean
}) {
  const ringRef = useRef<THREE.Mesh>(null)
  const arrowRef = useRef<THREE.Group>(null)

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
        <meshBasicMaterial color={color} transparent opacity={0.92} side={THREE.DoubleSide} />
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
})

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
  inputRef: MutableRefObject<InputSnapshot>
  panOffsetRef: MutableRefObject<{ x: number; z: number }>
  zoomRef: MutableRefObject<number>
  camShakeRef: MutableRefObject<number>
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
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov =
        aspect < 1
          ? Math.min(78, baseFov / Math.pow(Math.max(aspect, 0.45), 0.43))
          : aspect < 1.45
            ? Math.min(52, baseFov + (1.45 - aspect) * 9)
            : baseFov
      camera.updateProjectionMatrix()
    }
    if (scene.fog instanceof THREE.Fog) {
      const fogPull =
        aspect < 1
          ? Math.min(1.55, 1 / Math.sqrt(Math.max(aspect, 0.45)))
          : aspect < 1.55
            ? 1.0 + (1.55 - aspect) * 0.22
            : 1.0
      scene.fog.near = baseFogNear * fogPull
      scene.fog.far = baseFogFar * fogPull
    }
  }, [camera, scene, size.width, size.height, baseFov, baseFogNear, baseFogFar])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1)
    const t = clock.getElapsedTime()
    const aspect = size.width / Math.max(1, size.height)

    if (houseShowcaseMode) {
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
      return
    }

    if (isStartMenu) {
      const orbitAngle = t * 0.14
      const radius = aspect < 1 ? 34.5 : aspect < 1.45 ? 31.2 : 29
      const elev = aspect < 1 ? 24.5 : 21.5
      _camDesired.set(
        Math.sin(orbitAngle) * radius * 0.85,
        elev + Math.sin(t * 0.25) * 1.4,
        Math.cos(orbitAngle) * radius * 0.85,
      )
      camera.position.lerp(_camDesired, Math.min(1, 2.8 * dt))
      _camTarget.set(0, 1.0, -0.5)
      camera.lookAt(_camTarget)
      return
    }

    const actions = inputRef.current?.actions
    if (!isPaused && actions) {
      const speed = getConfig('cameraPanSpeed')
      if (actions.left) panOffsetRef.current.x -= speed * dt
      if (actions.right) panOffsetRef.current.x += speed * dt
      if (actions.up) panOffsetRef.current.z -= speed * dt
      if (actions.down) panOffsetRef.current.z += speed * dt
      panOffsetRef.current.x = THREE.MathUtils.clamp(panOffsetRef.current.x, -13, 13)
      panOffsetRef.current.z = THREE.MathUtils.clamp(panOffsetRef.current.z, -8.5, 8.5)
    }

    if (camShakeRef.current > 0) {
      camShakeRef.current = Math.max(0, camShakeRef.current - dt * 3.8)
    }
    const shake = camShakeRef.current
    const shakeX = shake > 0 ? Math.sin(t * 62) * 0.34 * shake : 0
    const shakeY = shake > 0 ? Math.cos(t * 54) * 0.22 * shake : 0

    const isShortLandscape = aspect > 1.85 && size.height < 460
    const pullback =
      aspect < 1
        ? Math.min(1.52, 1 / Math.sqrt(Math.max(aspect, 0.45)))
        : aspect < 1.55
          ? 1.0 + (1.55 - aspect) * 0.24
          : isShortLandscape
            ? 1.08
            : 1.0
    const zScale = pullback * zoomRef.current
    const dockBiasZ = aspect < 1 ? 1.15 : isShortLandscape ? 0.75 : 0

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
  const lightRef = useRef<THREE.DirectionalLight>(null)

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
