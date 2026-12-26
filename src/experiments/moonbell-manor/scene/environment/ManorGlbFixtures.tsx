import { useFrame } from '@react-three/fiber'
import { CuboidCollider, type RapierRigidBody, RigidBody } from '@react-three/rapier'
import type React from 'react'
import { useMemo, useRef } from 'react'
import {
  type Camera,
  type Group,
  type Material,
  Mesh,
  type PointLight,
  Quaternion,
  Vector3,
} from 'three'
import type { MovingScreenDef } from '../../config/maps.ts'
import { isBodyAlive, toVec3 } from '../../platform/haptics.ts'
import type { TeaType } from '../../types.ts'
import { useMoonbellModel } from '../modelLoader.ts'

const TEA_TYPES: readonly TeaType[] = ['amber', 'moonmint', 'starberry']
const SPRAY_INDICES = Array.from({ length: 16 }, (_, i) => i)

export function FloatingTaperInstance({
  pos,
  index,
}: {
  pos: readonly [number, number, number]
  index: number
}) {
  const ref = useRef<Group>(null)
  const model = useMoonbellModel('floating-taper.glb', { castShadow: false, receiveShadow: false })
  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.getElapsedTime()
      ref.current.position.set(pos[0], pos[1] + Math.sin(t * 2.1 + index * 1.4) * 0.16, pos[2])
      ref.current.rotation.z = Math.sin(t * 1.3 + index) * 0.06
    }
  })
  return (
    <group ref={ref} position={[pos[0], pos[1], pos[2]]}>
      <primitive object={model} />
    </group>
  )
}

export function LunaMothInstance({
  pos,
  index,
}: {
  pos: readonly [number, number, number]
  index: number
}) {
  const bodyRef = useRef<Group>(null)
  const leftRef = useRef<Group>(null)
  const rightRef = useRef<Group>(null)
  const body = useMoonbellModel('luna-body.glb', { castShadow: false, receiveShadow: false })
  const left = useMoonbellModel('luna-left.glb', { castShadow: false, receiveShadow: false })
  const right = useMoonbellModel('luna-right.glb', { castShadow: false, receiveShadow: false })

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const ph = t * (1.35 + index * 0.14) + index * 1.9
    if (bodyRef.current) {
      bodyRef.current.position.set(
        pos[0] + Math.sin(ph) * 0.75,
        pos[1] + Math.sin(ph * 2.0) * 0.24,
        pos[2] + Math.cos(ph * 0.85) * 0.55,
      )
      bodyRef.current.rotation.y = Math.atan2(Math.cos(ph), -Math.sin(ph * 0.85)) + Math.PI
    }
    const flap = Math.sin(t * 22 + index * 2) * 0.62
    if (leftRef.current) {
      leftRef.current.rotation.z = flap
    }
    if (rightRef.current) {
      rightRef.current.rotation.z = -flap
    }
  })

  return (
    <group ref={bodyRef} position={[pos[0], pos[1], pos[2]]}>
      <primitive object={body} />
      <group ref={leftRef}>
        <primitive object={left} />
      </group>
      <group ref={rightRef}>
        <primitive object={right} />
      </group>
    </group>
  )
}

function animateFlameNode(g: Group | null, i: number, t: number, pulse: number): void {
  if (!g) {
    return
  }
  const phase = t + i * 0.71
  const base = i < 3 ? 0.78 : 1.0
  const boostXZ = i === 3 ? pulse * 0.35 : 0
  const boostY = i === 3 ? pulse * 0.65 : 0
  g.scale.set(
    base * (1 + Math.sin(phase * 10) * 0.06 + boostXZ),
    base * (1 + Math.sin(phase * 14.5) * 0.12 + boostY),
    base * (1 + Math.cos(phase * 12) * 0.06 + boostXZ),
  )
  if (i === 0) {
    g.rotation.set(0, Math.sin(t * 6.5) * 0.1, 0)
  } else if (i === 3) {
    g.rotation.set(0, t * (1.4 + pulse * 5.0), 0)
  } else {
    const sign = i === 1 ? 1 : -1
    g.rotation.set(0, sign * 0.5, sign * 0.18)
  }
}

export function HearthAndAltarFlames({
  altarPos,
  altarPulseRef,
  witchingHour,
}: {
  altarPos: readonly [number, number, number]
  altarPulseRef: React.MutableRefObject<Record<TeaType, number>>
  witchingHour: boolean
}) {
  const hearthRef = useRef<Group>(null)
  const wispLRef = useRef<Group>(null)
  const wispRRef = useRef<Group>(null)
  const altarRef = useRef<Group>(null)
  const lightRef = useRef<PointLight>(null)

  const hearthFire = useMoonbellModel(witchingHour ? 'fire-witching.glb' : 'fire-hearth.glb', {
    castShadow: false,
    receiveShadow: false,
  })
  const wispL = useMoonbellModel('fire-wisp.glb', { castShadow: false, receiveShadow: false })
  const wispR = useMoonbellModel('fire-wisp.glb', { castShadow: false, receiveShadow: false })
  const altarFire = useMoonbellModel('fire-altar.glb', { castShadow: false, receiveShadow: false })

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    for (const tea of TEA_TYPES) {
      if (altarPulseRef.current[tea] > 0) {
        altarPulseRef.current[tea] = Math.max(0, altarPulseRef.current[tea] - dt * 2.4)
      }
    }
    const pulse = altarPulseRef.current.amber
    animateFlameNode(hearthRef.current, 0, t, pulse)
    animateFlameNode(wispLRef.current, 1, t, pulse)
    animateFlameNode(wispRRef.current, 2, t, pulse)
    animateFlameNode(altarRef.current, 3, t, pulse)
    if (lightRef.current) {
      lightRef.current.intensity = 13.2 + Math.sin(t * 4.2) * 0.75 + Math.cos(t * 6.8) * 0.4
    }
  })

  return (
    <group>
      <group ref={hearthRef} position={[0, 0.18, -7.08]}>
        <primitive object={hearthFire} />
      </group>
      <group ref={wispLRef} position={[-0.22, 0.2, -7.02]}>
        <primitive object={wispL} />
      </group>
      <group ref={wispRRef} position={[0.22, 0.2, -7.02]}>
        <primitive object={wispR} />
      </group>
      <group ref={altarRef} position={[altarPos[0], 1.63, altarPos[2]]}>
        <primitive object={altarFire} />
      </group>
      <pointLight
        ref={lightRef}
        color={witchingHour ? '#a855f7' : '#f59e42'}
        intensity={13.2}
        distance={13}
        decay={1.6}
        position={[0, 1.45, -5.77]}
      />
    </group>
  )
}

export function ClockPendulumGlb() {
  const ref = useRef<Group>(null)
  const model = useMoonbellModel('clock-pendulum.glb', { castShadow: false, receiveShadow: false })
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.z = Math.sin(clock.getElapsedTime() * 2.8) * 0.22
    }
  })
  return (
    <group position={[6.72, 2.08, -6.38]} rotation={[0, -0.52, 0]}>
      <group ref={ref} position={[0, 0, 0.1]}>
        <primitive object={model} />
      </group>
    </group>
  )
}

export function PerchedOwlGlb() {
  const headRef = useRef<Group>(null)
  const eyesRef = useRef<Group>(null)
  const head = useMoonbellModel('owl-head.glb', { castShadow: false, receiveShadow: false })
  const eyes = useMoonbellModel('owl-eyes.glb', { castShadow: false, receiveShadow: false })
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.65) * 0.42
      headRef.current.rotation.z = Math.sin(t * 1.1) * 0.12
    }
    if (eyesRef.current) {
      eyesRef.current.scale.y = t % 4.6 > 4.42 ? 0.12 : 1.0
    }
  })
  return (
    <group position={[-5.45, 4.22, -7.28]} rotation={[0, 0.35, 0]}>
      <group ref={headRef} position={[0, 0, 0.02]}>
        <primitive object={head} />
        <group ref={eyesRef}>
          <primitive object={eyes} />
        </group>
      </group>
    </group>
  )
}

export function MovingScreenGlb({ def, paused }: { def: MovingScreenDef; paused: boolean }) {
  const bodyRef = useRef<RapierRigidBody>(null)
  const phaseRef = useRef(0)
  const model = useMoonbellModel('screen.glb')
  const [w, h, d] = def.size

  useFrame((_, delta) => {
    if (paused) {
      return
    }
    phaseRef.current += Math.min(delta, 0.05) * def.speed
    const body = bodyRef.current
    if (body && isBodyAlive(body)) {
      body.setNextKinematicTranslation(
        toVec3({ x: Math.sin(phaseRef.current) * def.amplitudeX, y: def.y, z: def.z }),
      )
    }
  })

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      colliders={false}
      position={[0, def.y, def.z]}
    >
      <CuboidCollider
        args={[w / 2, h / 2, d / 2]}
        position={[0, h / 2, 0]}
        friction={0}
        restitution={0}
      />
      <primitive object={model} />
    </RigidBody>
  )
}

function FountainSprayDrop({ index }: { index: number }) {
  const ref = useRef<Group>(null)
  const model = useMoonbellModel('fountain-spray.glb', { castShadow: false, receiveShadow: false })
  useFrame(({ clock }) => {
    if (!ref.current) {
      return
    }
    const t = clock.getElapsedTime()
    const offset = index / 16
    const phase = (t * 0.95 + offset) % 1
    const arc = Math.sin(phase * Math.PI)
    const angle = offset * Math.PI * 2 + t * 0.4
    const radius = 0.2 + phase * 0.82
    ref.current.position.set(
      Math.cos(angle) * radius,
      1.55 + arc * 0.65 - phase * 0.8,
      0.45 + Math.sin(angle) * radius,
    )
    ref.current.scale.setScalar(Math.max(0.0001, arc * 0.075))
  })
  return (
    <group ref={ref}>
      <primitive object={model} />
    </group>
  )
}

export function MoonFountainGlb() {
  const waterRef = useRef<Group>(null)
  const crownRef = useRef<Group>(null)
  const water = useMoonbellModel('fountain-water.glb', { castShadow: false, receiveShadow: true })
  const crown = useMoonbellModel('fountain-crown.glb', { castShadow: false, receiveShadow: false })

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (waterRef.current) {
      waterRef.current.rotation.y = t * 0.35
      waterRef.current.scale.set(1, 1 + Math.sin(t * 3.8) * 0.04, 1)
    }
    if (crownRef.current) {
      crownRef.current.position.set(0, 1.92 + Math.sin(t * 2.5) * 0.08, 0.45)
      crownRef.current.rotation.y = t * 0.75
    }
  })

  return (
    <group>
      <group ref={waterRef} position={[0, 0.66, 0.45]}>
        <primitive object={water} />
      </group>
      <group ref={crownRef} position={[0, 1.92, 0.45]}>
        <primitive object={crown} />
      </group>
      {SPRAY_INDICES.map((i) => (
        <FountainSprayDrop key={i} index={i} />
      ))}
      <pointLight
        color="#2dd4bf"
        intensity={8.5}
        distance={8.5}
        decay={2}
        position={[0, 1.9, 0.45]}
      />
    </group>
  )
}

export function KettleCoilGlb({ pos }: { pos: readonly [number, number, number] }) {
  const model = useMoonbellModel('kettle-coil.glb')
  return (
    <group position={[pos[0] - 0.6, 1.12, pos[2] - 0.28]}>
      <primitive object={model} />
    </group>
  )
}

export function GramophoneGlb() {
  const hornRef = useRef<Group>(null)
  const base = useMoonbellModel('gramophone-base.glb')
  const horn = useMoonbellModel('gramophone-horn.glb')
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (hornRef.current) {
      hornRef.current.rotation.z = Math.sin(t * 3.5) * 0.07
      hornRef.current.scale.setScalar(1 + Math.sin(t * 7) * 0.04)
    }
  })
  return (
    <group position={[-6.55, 0, -6.25]} rotation={[0, 0.45, 0]}>
      <primitive object={base} />
      <group ref={hornRef} position={[0, 1.28, -0.14]} rotation={[0.72, 0, 0]}>
        <primitive object={horn} />
      </group>
    </group>
  )
}

const CHANDELIER_POS = new Vector3(0, 5.1, 0.6)
const _invCam = new Quaternion()
const _localPt = new Vector3()
const _worldPt = new Vector3()

function projectBounds(
  camera: Camera,
  points: readonly Vector3[],
): readonly [number, number, number, number] | null {
  _invCam.copy(camera.quaternion).invert()
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  for (const pt of points) {
    _localPt.copy(pt).sub(camera.position).applyQuaternion(_invCam)
    if (_localPt.z < -0.1) {
      const u = _localPt.x / -_localPt.z
      const v = _localPt.y / -_localPt.z
      minX = Math.min(minX, u)
      minY = Math.min(minY, v)
      maxX = Math.max(maxX, u)
      maxY = Math.max(maxY, v)
    }
  }
  return minX <= maxX ? [minX, minY, maxX, maxY] : null
}

function buildChandelierSamples(): Vector3[] {
  const out: Vector3[] = []
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    const s = Math.sin(a)
    const c = Math.cos(a)
    out.push(
      new Vector3(
        CHANDELIER_POS.x + 1.53 * c,
        CHANDELIER_POS.y + 0.08,
        CHANDELIER_POS.z + 1.53 * s,
      ),
      new Vector3(
        CHANDELIER_POS.x + 1.53 * c,
        CHANDELIER_POS.y - 0.08,
        CHANDELIER_POS.z + 1.53 * s,
      ),
      new Vector3(
        CHANDELIER_POS.x + 0.85 * c,
        CHANDELIER_POS.y - 0.45,
        CHANDELIER_POS.z + 0.85 * s,
      ),
      new Vector3(
        CHANDELIER_POS.x + 0.85 * c,
        CHANDELIER_POS.y + 0.45,
        CHANDELIER_POS.z + 0.85 * s,
      ),
    )
  }
  return out
}

const CHANDELIER_SAMPLES = buildChandelierSamples()
const _boxSamples = Array.from({ length: 8 }, () => new Vector3())

function bodyBounds(camera: Camera, at: readonly [number, number], half: number, height: number) {
  let k = 0
  for (const dx of [-half, half]) {
    for (const dz of [-half, half]) {
      for (const y of [0, height]) {
        _boxSamples[k].set(at[0] + dx, y, at[1] + dz)
        k += 1
      }
    }
  }
  return projectBounds(camera, _boxSamples)
}

function rectGap(
  a: readonly [number, number, number, number],
  b: readonly [number, number, number, number],
): number {
  const dx = Math.max(a[0] - b[2], b[0] - a[2], 0)
  const dy = Math.max(a[1] - b[3], b[1] - a[3], 0)
  return Math.hypot(dx, dy)
}

function computeChandelierOpacity(
  camera: Camera,
  player: Vector3,
  stations: readonly (readonly [number, number, number])[],
): number {
  const lamp = projectBounds(camera, CHANDELIER_SAMPLES)
  if (!lamp) {
    return 1
  }
  let gap = Number.POSITIVE_INFINITY
  const pBox = bodyBounds(camera, [player.x, player.z], 0.45, 1.8)
  if (pBox) {
    gap = Math.min(gap, rectGap(lamp, pBox))
  }
  for (const [sx, , sz] of stations) {
    if (_worldPt.set(sx - player.x, 0, sz - player.z).length() < 3.5) {
      const sBox = bodyBounds(camera, [sx, sz], 0.6, 2.1)
      if (sBox) {
        gap = Math.min(gap, rectGap(lamp, sBox))
      }
    }
  }
  const t = Math.max(0, Math.min(1, gap / 0.06))
  return 0.2 + 0.8 * t * t * (3 - 2 * t)
}

export function ChandelierGlb({
  playerPosRef,
  stations,
}: {
  playerPosRef: React.MutableRefObject<Vector3>
  stations: readonly (readonly [number, number, number])[]
}) {
  const ref = useRef<Group>(null)
  const lightRef = useRef<PointLight>(null)
  const model = useMoonbellModel('hearth-chandelier.glb', { cloneMaterials: true })
  const mats = useMemo(() => {
    const out: { mat: Material; baseOpacity: number; baseTransparent: boolean }[] = []
    const seen = new Set<Material>()
    model.traverse((child) => {
      if (!(child instanceof Mesh)) {
        return
      }
      const list = Array.isArray(child.material) ? child.material : [child.material]
      for (const m of list) {
        if (m && !seen.has(m)) {
          seen.add(m)
          out.push({ mat: m, baseOpacity: m.opacity, baseTransparent: m.transparent })
        }
      }
    })
    return out
  }, [model])

  useFrame(({ clock, camera }) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.42) * 0.14
    }
    const op = computeChandelierOpacity(camera, playerPosRef.current, stations)
    for (const entry of mats) {
      const nextOp = entry.baseOpacity * op
      const nextTrans = entry.baseTransparent || op < 0.995
      if (Math.abs(entry.mat.opacity - nextOp) > 0.005 || entry.mat.transparent !== nextTrans) {
        entry.mat.opacity = nextOp
        entry.mat.transparent = nextTrans
        entry.mat.depthWrite = !nextTrans
        entry.mat.needsUpdate = true
      }
    }
    if (lightRef.current) {
      lightRef.current.intensity = 9.5 * (0.45 + 0.55 * op)
    }
  })

  return (
    <group ref={ref} position={[0, 5.1, 0.6]}>
      <primitive object={model} />
      <pointLight
        ref={lightRef}
        color="#f5c678"
        intensity={9.5}
        distance={16}
        decay={1.5}
        position={[0, -0.4, 0]}
      />
    </group>
  )
}

export function MochiFamiliarGlb({
  catPosRef,
  catRotRef,
  catPounceRef,
}: {
  catPosRef: React.MutableRefObject<Vector3>
  catRotRef: React.MutableRefObject<number>
  catPounceRef: React.MutableRefObject<number>
}) {
  const rootRef = useRef<Group>(null)
  const tailRef = useRef<Group>(null)
  const haloRef = useRef<Group>(null)
  const body = useMoonbellModel('mochi.glb')
  const tail = useMoonbellModel('mochi-tail.glb')
  const halo = useMoonbellModel('mochi-halo.glb', { castShadow: false, receiveShadow: false })

  useFrame(({ clock }, delta) => {
    if (!rootRef.current) {
      return
    }
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    if (catPounceRef.current > 0) {
      catPounceRef.current = Math.max(0, catPounceRef.current - dt * 2.2)
    }
    const pounce = catPounceRef.current
    const bob = Math.sin(t * 4.2) * 0.07 + Math.sin(pounce * Math.PI) * 0.58
    rootRef.current.position.set(
      catPosRef.current.x,
      Math.max(0.18, catPosRef.current.y) + bob,
      catPosRef.current.z,
    )
    rootRef.current.rotation.set(
      Math.sin(pounce * Math.PI * 2) * 0.35,
      catRotRef.current + (pounce > 0 ? pounce * Math.PI * 2 : 0),
      0,
    )
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * (pounce > 0 ? 14 : 5.2)) * 0.28
    }
    if (haloRef.current) {
      haloRef.current.rotation.z = t * 1.8
    }
  })

  return (
    <group ref={rootRef}>
      <primitive object={body} />
      <group ref={tailRef} position={[0, 0.2, 0.19]}>
        <primitive object={tail} />
      </group>
      <group ref={haloRef} position={[0, -0.11, 0]}>
        <primitive object={halo} />
      </group>
    </group>
  )
}
