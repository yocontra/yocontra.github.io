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
  Quaternion,
  Vector3,
} from 'three'
import { getConfig } from '../config/rules.ts'
import type { InputSnapshot } from '../platform/input.ts'
import type { Position3D } from '../types.ts'
import { drawSpokes } from './assets/overlays.ts'
import { makeCanvasTex, radGrad, strokeArc } from './assets/textures.ts'
import {
  computeAspectPull,
  computeResponsiveFov,
  easeFlight,
  INTRO_SECONDS,
  isSideView,
  screenToGround,
  tacticalPose,
  titlePose,
} from './cameraPose.ts'
import { P } from './partBuilders.tsx'

const [_camTarget, _camDesired] = [new Vector3(), new Vector3()]
let _cachedTex: { rangeRingTex: CanvasTexture; shockReticleTex: CanvasTexture } | null = null

const makeTex512 = (draw: (ctx: CanvasRenderingContext2D, cx: number, cy: number) => void) =>
  makeCanvasTex((ctx) => draw(ctx, 256, 256), 512)

export function getTacticalTextures() {
  _cachedTex ??= {
    rangeRingTex: makeTex512((ctx, cx, cy) => {
      radGrad(
        ctx,
        [cx, cy, 48, 248, 248],
        '0:rgba(255,255,255,0.02)|0.76:rgba(255,255,255,0.08)|0.94:rgba(255,255,255,0.24)|1:rgba(255,255,255,0)',
      )
      strokeArc(ctx, [cx, cy, 242], 'rgba(255,255,255,0.96)', 6)
      ctx.setLineDash([14, 12])
      strokeArc(ctx, [cx, cy, 224], 'rgba(255,255,255,0.52)', 2.5)
      ctx.setLineDash([])
      drawSpokes(ctx, [cx, cy, 24], [(i) => (i % 6 === 0 ? 212 : 228), () => 242], (i) => [
        i % 6 === 0 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.6)',
        i % 6 === 0 ? 4 : 2,
      ])
    }),
    shockReticleTex: makeTex512((ctx, cx, cy) => {
      radGrad(
        ctx,
        [cx, cy, 12, 246, 246],
        '0:rgba(254,240,138,0.36)|0.45:rgba(245,158,11,0.16)|0.88:rgba(253,224,71,0.28)|1:rgba(253,224,71,0)',
      )
      strokeArc(ctx, [cx, cy, 240], 'rgba(254,240,138,0.96)', 7)
      ctx.setLineDash([18, 10])
      strokeArc(ctx, [cx, cy, 212], 'rgba(251,191,36,0.72)', 3)
      ctx.setLineDash([])
      strokeArc(ctx, [cx, cy, 66], 'rgba(255,251,235,0.92)', 4)
      drawSpokes(
        ctx,
        [cx, cy, 8],
        [(i) => (i % 2 === 0 ? 40 : 184), (i) => (i % 2 === 0 ? 112 : 240)],
        (i) => ['rgba(255,251,235,0.92)', i % 2 === 0 ? 4.5 : 3],
      )
    }),
  }
  return _cachedTex
}

export const ArcaneRangeRing = memo(function ArcaneRangeRingImpl({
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
      rotation={[-P.HPI, 0, 0]}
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
})

export const SelectedTileMarker = memo(function SelectedTileMarkerImpl({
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
    if (pulseRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 4.5) * 0.04
      pulseRef.current.scale.set(s, s, 1)
    }
  })
  return (
    <group position={position}>
      {P.x`bp 1.86,1.86 | 0,.06,0 | ${{ color, transparent: true, opacity: 0.28, depthWrite: false }} | ${-P.HPI},0,0`}
      <mesh ref={pulseRef} position={[0, 0.08, 0]} rotation={[-P.HPI, 0, Math.PI / 4]}>
        <ringGeometry args={[1.15, 1.32, 4]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} side={DoubleSide} />
      </mesh>
      {range > 0 ? <ArcaneRangeRing position={[0, 0, 0]} range={range} color={color} /> : null}
    </group>
  )
})

export const OnboardingBeacon = memo(function OnboardingBeaconImpl({
  position,
  color = '#fbbf24',
  elevated = false,
}: {
  position: Position3D
  color?: string
  elevated?: boolean
}) {
  const [ringRef, arrowRef] = [useRef<Mesh>(null), useRef<Group>(null)]
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 4.5) * 0.14
      ringRef.current.scale.set(s, s, 1)
    }
    if (arrowRef.current) {
      arrowRef.current.position.y = (elevated ? 3.45 : 1.75) + Math.sin(t * 5) * 0.28
      arrowRef.current.rotation.y = t * 1.8
    }
  })
  return (
    <group position={position}>
      <mesh ref={ringRef} position={[0, 0.12, 0]} rotation={[-P.HPI, 0, 0]} raycast={() => null}>
        <ringGeometry args={[0.92, 1.18, 28]} />
        <meshBasicMaterial color={color} transparent opacity={0.92} side={DoubleSide} />
      </mesh>
      <group ref={arrowRef} position={[0, elevated ? 3.45 : 1.75, 0]}>
        {P.m([P.em(color, color, 1.6), P.em(color, color, 1.8)])`
          c .14,.14,.44,12 | 0,.34,0 | #0
          n .34,.48,12 | 0,-.05,0 | #1 | ${Math.PI},0,0
        `}
      </group>
    </group>
  )
})

const _flightFrom = { position: new Vector3(), rotation: new Quaternion(), fov: 46 }
const _flightTo = new Quaternion()

const setFov = (camera: Camera, fov: number) => {
  if (camera instanceof PerspectiveCamera && Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
}

function updateShowcaseCam(
  camera: Camera,
  t: number,
  dt: number,
  opts: { aspect: number; housePos: Position3D; houseDoorYaw: number },
): void {
  const { aspect, housePos, houseDoorYaw } = opts
  const viewYaw = houseDoorYaw + Math.sin(t * 0.42) * 0.24
  const [dist, elev, rightX, rightZ] = [
    aspect < 1 ? 13.8 : 11.4,
    aspect < 1 ? 6.6 : 5.7,
    Math.cos(viewYaw),
    -Math.sin(viewYaw),
  ]
  const [sideShift, lookY] = [aspect >= 1 ? 2.15 : 0, aspect < 1 ? 1.55 : 2.95]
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

export function TacticalCameraController(p: {
  inputRef: RefObject<InputSnapshot>
  panOffsetRef: RefObject<{ x: number; z: number }>
  zoomRef: RefObject<number>
  dragMovedRef: RefObject<boolean>
  /** True while the title shot holds the camera; it outlives a match. */
  titleSeenRef: RefObject<boolean>
  camShakeRef: RefObject<number>
  isPaused: boolean
  isStartMenu: boolean
  houseShowcaseMode: boolean
  housePos: Position3D
  houseDoorYaw: number
  level: number
  baseFogNear: number
  baseFogFar: number
}) {
  const { camera, scene, size } = useThree()
  const baseFov = getConfig('fov')
  const flightLeft = useRef(0)
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height)
    if (scene.fog instanceof Fog) {
      const fogPull = computeAspectPull(aspect, 1.55, 0.22)
      scene.fog.near = p.baseFogNear * fogPull
      scene.fog.far = p.baseFogFar * fogPull
    }
  }, [scene, size.width, size.height, p.baseFogNear, p.baseFogFar])

  useFrame(({ clock }, delta) => {
    const [dt, t, aspect] = [
      Math.min(delta, 0.1),
      clock.getElapsedTime(),
      size.width / Math.max(1, size.height),
    ]
    if (p.houseShowcaseMode) {
      setFov(camera, computeResponsiveFov(aspect, baseFov))
      return updateShowcaseCam(camera, t, dt, {
        aspect,
        housePos: p.housePos,
        houseDoorYaw: p.houseDoorYaw,
      })
    }
    if (p.isStartMenu) {
      const pose = titlePose(
        t,
        size,
        { level: p.level, housePos: p.housePos, doorYaw: p.houseDoorYaw },
        baseFov,
      )
      setFov(camera, pose.fov)
      _camDesired.set(...pose.position)
      camera.position.lerp(_camDesired, p.titleSeenRef.current ? Math.min(1, 2.8 * dt) : 1)
      camera.lookAt(_camTarget.set(...pose.target))
      p.titleSeenRef.current = true
      return
    }
    let cut = false
    if (p.titleSeenRef.current) {
      p.titleSeenRef.current = false
      _flightFrom.position.copy(camera.position)
      _flightFrom.rotation.copy(camera.quaternion)
      _flightFrom.fov = (camera as PerspectiveCamera).fov
      cut = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      flightLeft.current = cut ? 0 : INTRO_SECONDS
    }
    if (!p.isPaused) {
      const [a, spd] = [p.inputRef.current.actions, getConfig('cameraPanSpeed') * dt]
      const panRoom = 1 / Math.max(0.65, Math.min(1, p.zoomRef.current))
      const step = screenToGround(
        (Number(a.right) - Number(a.left)) * spd,
        (Number(a.down) - Number(a.up)) * spd,
        isSideView(size.width, size.height),
      )
      p.panOffsetRef.current.x = MathUtils.clamp(
        p.panOffsetRef.current.x + step.x,
        -13 * panRoom,
        13 * panRoom,
      )
      p.panOffsetRef.current.z = MathUtils.clamp(
        p.panOffsetRef.current.z + step.z,
        -8.5 * panRoom,
        8.5 * panRoom,
      )
    }
    if (scene.fog instanceof Fog) {
      const fogZoom = Math.max(1, p.zoomRef.current)
      const fogPull = computeAspectPull(aspect, 1.55, 0.22) * fogZoom
      scene.fog.near = p.baseFogNear * fogPull
      scene.fog.far = p.baseFogFar * fogPull
    }
    p.camShakeRef.current = Math.max(0, p.camShakeRef.current - dt * 3.8)
    const shake = p.camShakeRef.current
    const [shakeX, shakeY] =
      shake > 0 ? [Math.sin(t * 62) * 0.34 * shake, Math.cos(t * 54) * 0.22 * shake] : [0, 0]
    const pose = tacticalPose(p.panOffsetRef.current, p.zoomRef.current, size, {
      fov: baseFov,
      x: getConfig('cameraX'),
      y: getConfig('cameraY'),
      z: getConfig('cameraZ'),
    })
    _camDesired.set(...pose.position)
    _camTarget.set(...pose.target)
    flightLeft.current = p.dragMovedRef.current ? 0 : Math.max(0, flightLeft.current - dt)
    if (flightLeft.current > 0) {
      const k = easeFlight(1 - flightLeft.current / INTRO_SECONDS)
      camera.position.copy(_camDesired)
      camera.lookAt(_camTarget)
      _flightTo.copy(camera.quaternion)
      camera.position.lerpVectors(_flightFrom.position, _camDesired, k)
      camera.quaternion.slerpQuaternions(_flightFrom.rotation, _flightTo, k)
      setFov(camera, MathUtils.lerp(_flightFrom.fov, pose.fov, k))
      return
    }
    setFov(camera, pose.fov)
    camera.position.lerp(
      _camDesired.set(pose.position[0] + shakeX, pose.position[1] + shakeY, pose.position[2]),
      cut ? 1 : Math.min(1, 8.5 * dt),
    )
    camera.lookAt(_camTarget.setX(pose.target[0] + shakeX * 0.5))
  })
  return null
}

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
      <directionalLight position={[-16, 15, -20]} intensity={2.2} color={rimColor} />
    </group>
  )
}
