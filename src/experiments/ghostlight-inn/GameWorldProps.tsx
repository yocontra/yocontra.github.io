import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import type { MutableRefObject } from 'react'
import React, { Component, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { getConfig, KEEPSAKE_META, THEME } from './constants'
import { KeepsakeIcon } from './GameIcons'
import { SpiritOfferingModel } from './HauntedEffects'
import type { TableSlotDef } from './MapLayouts'
import {
  createBellSonarTexture,
  createCompassRoseTexture,
  createPaintedClockFaceTexture,
} from './PaintedTextures'
import {
  createChairSeatGeometry,
  createTaperedTube,
  createTuftedVelvetTexture,
  createVictorianChairBackGeometry,
} from './SculptedGeometries'
import type {
  ActiveGhostOrder,
  BellWaveState,
  HiddenKeepsakeState,
  KeepsakeType,
  Position3D,
  SparkParticle,
  TeaType,
  TrayItem,
} from './types'

export const MAX_SPARKS = 144

const SUN_OFFSET: readonly [number, number, number] = [8, 18, 10]
const SUN_SHADOW_EXTENT = 13.5

const _sparkDummy = new THREE.Object3D()
const _sparkColor = new THREE.Color()

export interface TrayOrderMatch {
  matchIndex: number
  duoSlotHit: 0 | 1 | 2
}

/**
 * Single source of truth for matching any item on the Caretaker's 2-slot tray
 * against a patron's order (Standard, Hearth-Blessed, Two-Course Duo, or Keepsake).
 */
export function findTrayMatchForOrder(
  order: ActiveGhostOrder,
  tray: readonly TrayItem[],
): TrayOrderMatch {
  if (order.orderKind === 'tea') {
    const matchIndex = tray.findIndex((it) => it.kind === 'tea' && it.tea === order.teaType)
    return { matchIndex, duoSlotHit: 0 }
  }
  if (order.orderKind === 'blessed') {
    const matchIndex = tray.findIndex(
      (it) => it.kind === 'tea' && it.tea === order.teaType && Boolean(it.blessed),
    )
    return { matchIndex, duoSlotHit: 0 }
  }
  if (order.orderKind === 'duo') {
    if (!order.firstDelivered) {
      const i1 = tray.findIndex((it) => it.kind === 'tea' && it.tea === order.teaType)
      if (i1 >= 0) return { matchIndex: i1, duoSlotHit: 1 }
    }
    if (!order.secondDelivered && order.secondTeaType) {
      const i2 = tray.findIndex((it) => it.kind === 'tea' && it.tea === order.secondTeaType)
      if (i2 >= 0) return { matchIndex: i2, duoSlotHit: 2 }
    }
    return { matchIndex: -1, duoSlotHit: 0 }
  }
  const matchIndex = tray.findIndex(
    (it) => it.kind === 'keepsake' && it.keepsake === order.keepsakeType,
  )
  return { matchIndex, duoSlotHit: 0 }
}

/**
 * Returns the tray index of an unblessed Spirit Offering ONLY when an active
 * patron currently has an unfulfilled Hearth-Blessed request for that exact offering
 * (accounting for any already-blessed copies already on the Caretaker's tray).
 * Returns -1 whenever nobody needs a blessed item or nothing held matches one.
 */
export function findBlessableTrayIndex(
  tray: readonly TrayItem[],
  orders: readonly ActiveGhostOrder[],
): number {
  let needAmber = 0
  let needMoonmint = 0
  let needStarberry = 0
  for (let i = 0; i < orders.length; i++) {
    const o = orders[i]
    if (o.happyTimer > 0 || o.departTimer > 0 || o.orderKind !== 'blessed') {
      continue
    }
    if (o.teaType === 'amber') needAmber++
    else if (o.teaType === 'moonmint') needMoonmint++
    else if (o.teaType === 'starberry') needStarberry++
  }
  if (needAmber === 0 && needMoonmint === 0 && needStarberry === 0) {
    return -1
  }
  for (let i = 0; i < tray.length; i++) {
    const it = tray[i]
    if (it.kind === 'tea' && it.blessed) {
      if (it.tea === 'amber') needAmber--
      else if (it.tea === 'moonmint') needMoonmint--
      else if (it.tea === 'starberry') needStarberry--
    }
  }
  for (let i = 0; i < tray.length; i++) {
    const it = tray[i]
    if (it.kind !== 'tea' || it.blessed) continue
    if (it.tea === 'amber' && needAmber > 0) return i
    if (it.tea === 'moonmint' && needMoonmint > 0) return i
    if (it.tea === 'starberry' && needStarberry > 0) return i
  }
  return -1
}

/**
 * Computes which Spirit Offering altars are currently helpful to conjure from:
 * true ONLY for offerings requested by active patrons that are not already
 * satisfied by matching offerings on the Caretaker's tray.
 */
export function computeNeededTeaMap(
  tray: readonly TrayItem[],
  orders: readonly ActiveGhostOrder[],
): Record<TeaType, boolean> {
  let amber = 0
  let moonmint = 0
  let starberry = 0
  const addNeed = (tea: TeaType) => {
    if (tea === 'amber') amber++
    else if (tea === 'moonmint') moonmint++
    else starberry++
  }
  for (let i = 0; i < orders.length; i++) {
    const o = orders[i]
    if (o.happyTimer > 0 || o.departTimer > 0) continue
    if (o.orderKind === 'tea' || o.orderKind === 'blessed') {
      addNeed(o.teaType)
    } else if (o.orderKind === 'duo') {
      if (!o.firstDelivered) addNeed(o.teaType)
      if (!o.secondDelivered && o.secondTeaType) addNeed(o.secondTeaType)
    }
  }
  for (let i = 0; i < tray.length; i++) {
    const it = tray[i]
    if (it.kind !== 'tea') continue
    if (it.tea === 'amber') amber--
    else if (it.tea === 'moonmint') moonmint--
    else starberry--
  }
  return {
    amber: amber > 0,
    moonmint: moonmint > 0,
    starberry: starberry > 0,
  }
}

/** Instanced 3D sparkle burst pool driven imperatively inside useFrame (skips GPU upload when idle). */
export const SparkBurstSystem = React.memo(function SparkBurstSystem({
  sparksRef,
  paused,
}: {
  sparksRef: MutableRefObject<SparkParticle[]>
  paused: boolean
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const hadActiveRef = useRef(true)

  useFrame((_, delta) => {
    const mesh = meshRef.current
    if (!mesh) return
    const dt = paused ? 0 : Math.min(delta, 0.05)
    const list = sparksRef.current

    let anyActive = false
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (list[i]?.active) {
        anyActive = true
        break
      }
    }
    if (!anyActive && !hadActiveRef.current) return

    let stillActive = false
    for (let i = 0; i < MAX_SPARKS; i++) {
      const p = list[i]
      if (!p || !p.active) {
        _sparkDummy.position.set(0, -50, 0)
        _sparkDummy.scale.set(0, 0, 0)
        _sparkDummy.updateMatrix()
        mesh.setMatrixAt(i, _sparkDummy.matrix)
        continue
      }
      if (dt > 0) {
        p.life -= dt
        if (p.life <= 0) {
          p.active = false
          _sparkDummy.position.set(0, -50, 0)
          _sparkDummy.scale.set(0, 0, 0)
          _sparkDummy.updateMatrix()
          mesh.setMatrixAt(i, _sparkDummy.matrix)
          continue
        }
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        p.vy -= 3.1 * dt
      }
      stillActive = true
      const ratio = Math.max(0, p.life / p.maxLife)
      const s = p.size * ratio
      _sparkDummy.position.set(p.x, p.y, p.z)
      _sparkDummy.rotation.set(ratio * 5, ratio * 7, 0)
      _sparkDummy.scale.set(s, s, s)
      _sparkDummy.updateMatrix()
      mesh.setMatrixAt(i, _sparkDummy.matrix)
      _sparkColor.set(p.colorHex)
      mesh.setColorAt(i, _sparkColor)
    }

    hadActiveRef.current = stillActive
    mesh.instanceMatrix.needsUpdate = true
    if (stillActive && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_SPARKS]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        color="#d8d0c4"
        emissive="#d97706"
        emissiveIntensity={1.1}
        roughness={0.25}
      />
    </instancedMesh>
  )
})

let _sharedKeepsakeTex: {
  compassTex: THREE.CanvasTexture
  watchTex: THREE.CanvasTexture
} | null = null

function getSharedKeepsakeTextures() {
  if (!_sharedKeepsakeTex) {
    _sharedKeepsakeTex = {
      compassTex: createCompassRoseTexture(),
      watchTex: createPaintedClockFaceTexture(),
    }
  }
  return _sharedKeepsakeTex
}

/** Sculpted 3D Heirloom Keepsake models using cached dial textures. */
export const KeepsakeModel = React.memo(function KeepsakeModel({
  type,
  scale = 1,
  bright = true,
}: {
  type: KeepsakeType
  scale?: number
  bright?: boolean
}) {
  const { compassTex, watchTex } = getSharedKeepsakeTextures()
  const em = bright ? 0.95 : 0.25
  const op = bright ? 1 : 0.32

  if (type === 'compass') {
    return (
      <group scale={scale}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.09, 14]} />
          <meshPhysicalMaterial
            color="#d97706"
            emissive="#b45309"
            emissiveIntensity={em * 0.45}
            metalness={0.86}
            roughness={0.2}
            clearcoat={0.4}
            transparent={!bright}
            opacity={op}
          />
        </mesh>
        {([1, -1] as const).map((side) => (
          <group key={side} rotation={[0, side < 0 ? Math.PI : 0, 0]}>
            <mesh position={[0, 0, 0.048]}>
              <circleGeometry args={[0.21, 16]} />
              <meshStandardMaterial
                map={compassTex}
                emissiveMap={compassTex}
                emissive="#fbbf24"
                emissiveIntensity={em * 0.25}
                transparent={!bright}
                opacity={op}
              />
            </mesh>
            <mesh position={[0, 0, 0.05]}>
              <torusGeometry args={[0.22, 0.025, 5, 16]} />
              <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.2} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.3, 0]}>
          <torusGeometry args={[0.072, 0.02, 4, 10]} />
          <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
        </mesh>
      </group>
    )
  }

  if (type === 'musicbox') {
    return (
      <group scale={scale}>
        <mesh castShadow>
          <boxGeometry args={[0.38, 0.2, 0.3]} />
          <meshPhysicalMaterial
            color="#831843"
            emissive="#be185d"
            emissiveIntensity={em * 0.42}
            roughness={0.35}
            clearcoat={0.45}
            transparent={!bright}
            opacity={op}
          />
        </mesh>
        <mesh position={[0, 0.09, 0]}>
          <boxGeometry args={[0.4, 0.03, 0.32]} />
          <meshStandardMaterial color="#d97706" metalness={0.86} roughness={0.24} />
        </mesh>
        <group position={[0, 0.1, -0.15]} rotation={[-1.05, 0, 0]}>
          <mesh position={[0, 0.02, 0.15]}>
            <boxGeometry args={[0.38, 0.035, 0.3]} />
            <meshStandardMaterial
              color="#9d174d"
              roughness={0.38}
              transparent={!bright}
              opacity={op}
            />
          </mesh>
          <mesh position={[0, 0.0, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.3, 0.22]} />
            <meshStandardMaterial
              color="#e2e8f0"
              metalness={0.9}
              roughness={0.12}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
        <mesh position={[0, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 0.2, 12]} />
          <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.22, 0]}>
          <octahedronGeometry args={[0.085, 0]} />
          <meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={em * 1.15} />
        </mesh>
      </group>
    )
  }

  if (type === 'watch') {
    return (
      <group scale={scale}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 0.1, 14]} />
          <meshPhysicalMaterial
            color="#ca8a04"
            emissive="#a16207"
            emissiveIntensity={em * 0.45}
            metalness={0.88}
            roughness={0.2}
            clearcoat={0.4}
            transparent={!bright}
            opacity={op}
          />
        </mesh>
        {([1, -1] as const).map((side) => (
          <mesh
            key={side}
            position={[0, 0, side * 0.054]}
            rotation={[0, side < 0 ? Math.PI : 0, 0]}
          >
            <circleGeometry args={[0.195, 16]} />
            <meshStandardMaterial
              map={watchTex}
              emissiveMap={watchTex}
              emissive="#fde68a"
              emissiveIntensity={em * 0.22}
            />
          </mesh>
        ))}
        <mesh position={[0, 0.27, 0]}>
          <cylinderGeometry args={[0.036, 0.042, 0.08, 8]} />
          <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.33, 0]}>
          <torusGeometry args={[0.068, 0.018, 4, 10]} />
          <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.2} />
        </mesh>
      </group>
    )
  }

  return (
    <group scale={scale}>
      <mesh castShadow>
        <torusGeometry args={[0.2, 0.05, 6, 14]} />
        <meshPhysicalMaterial
          color="#93c5fd"
          emissive="#2563eb"
          emissiveIntensity={em * 0.7}
          metalness={0.82}
          roughness={0.18}
          clearcoat={0.5}
          transparent={!bright}
          opacity={op}
        />
      </mesh>
      <mesh position={[0, 0.26, 0]}>
        <torusGeometry args={[0.055, 0.016, 8, 16]} />
        <meshStandardMaterial color="#93c5fd" metalness={0.85} roughness={0.2} />
      </mesh>
      <mesh>
        <octahedronGeometry args={[0.135, 0]} />
        <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={em * 1.15} />
      </mesh>
    </group>
  )
})

export interface VictorianChairAssets {
  seatGeo: THREE.BufferGeometry
  backGeo: THREE.BufferGeometry
  armLeftGeo: THREE.BufferGeometry
  armRightGeo: THREE.BufferGeometry
  cabrioleLegGeo: THREE.BufferGeometry
  velvetTex: THREE.CanvasTexture
}

/** Shared sculptural geometries & diamond-tufted velvet texture for Victorian Wingback Armchairs. */
export function useVictorianChairAssets(): VictorianChairAssets {
  const assets = useMemo<VictorianChairAssets>(() => {
    const seatGeo = createChairSeatGeometry()
    const backGeo = createVictorianChairBackGeometry()
    const armLeftGeo = createTaperedTube(
      [
        [-0.27, 0.44, 0.22],
        [-0.31, 0.66, 0.12],
        [-0.31, 0.67, -0.14],
        [-0.27, 0.44, -0.22],
      ],
      0.036,
      0.032,
      8,
      6,
    )
    const armRightGeo = createTaperedTube(
      [
        [0.27, 0.44, 0.22],
        [0.31, 0.66, 0.12],
        [0.31, 0.67, -0.14],
        [0.27, 0.44, -0.22],
      ],
      0.036,
      0.032,
      8,
      6,
    )
    const cabrioleLegGeo = createTaperedTube(
      [
        [0, 0.42, 0],
        [0.035, 0.26, -0.02],
        [-0.015, 0.1, 0.01],
        [0.01, 0.018, -0.01],
      ],
      0.044,
      0.022,
      5,
      5,
    )
    const velvetTex = createTuftedVelvetTexture('#6e1533', '#38071a')
    return {
      seatGeo,
      backGeo,
      armLeftGeo,
      armRightGeo,
      cabrioleLegGeo,
      velvetTex,
    }
  }, [])

  useEffect(() => {
    return () => {
      assets.seatGeo.dispose()
      assets.backGeo.dispose()
      assets.armLeftGeo.dispose()
      assets.armRightGeo.dispose()
      assets.cabrioleLegGeo.dispose()
      assets.velvetTex.dispose()
    }
  }, [assets])

  return assets
}

/** Sculpted Victorian Tufted-Velvet Wingback Armchair with levitation & elastic slam-down animation. */
export const PoltergeistChair = React.memo(function PoltergeistChair({
  tableId,
  tableSlot,
  haunted,
  calmedFlashActive,
  chairAssets,
  chairDropRef,
}: {
  tableId: number
  tableSlot: TableSlotDef
  haunted: boolean
  calmedFlashActive: boolean
  chairAssets: VictorianChairAssets
  chairDropRef: MutableRefObject<number[]>
  key?: React.Key
}) {
  const chairRef = useRef<THREE.Group>(null)
  const auraRef = useRef<THREE.Mesh>(null)
  const orbitRef = useRef<THREE.Group>(null)
  const impactRingRef = useRef<THREE.Mesh>(null)
  const impactMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const baseX = tableSlot.pos[0] + tableSlot.chairOffset[0]
  const baseZ = tableSlot.pos[2] + tableSlot.chairOffset[2]

  useFrame(({ clock }, delta) => {
    const g = chairRef.current
    if (!g) return
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)

    if (haunted) {
      const floatH = 0.92 + Math.sin(t * 6.2 + tableId) * 0.2
      g.position.set(baseX, floatH, baseZ)
      g.rotation.set(
        Math.sin(t * 7.2 + tableId) * 0.24,
        tableSlot.chairYaw + t * 2.1,
        Math.cos(t * 5.8 + tableId) * 0.22,
      )
      g.scale.set(1, 1, 1)
      if (impactRingRef.current) impactRingRef.current.visible = false
    } else {
      const rem = chairDropRef.current[tableId] ?? 0
      if (rem > 0) {
        const nextRem = Math.max(0, rem - dt * 2.3)
        chairDropRef.current[tableId] = nextRem
        const u = 1 - nextRem
        if (u < 0.35) {
          const dropU = u / 0.35
          const y = 0.95 * (1 - dropU * dropU)
          g.position.set(baseX, y, baseZ)
          g.rotation.set(
            (1 - dropU) * 0.2,
            tableSlot.chairYaw + (1 - dropU) * 0.6,
            (1 - dropU) * 0.15,
          )
          g.scale.set(1 - dropU * 0.05, 1 + dropU * 0.08, 1 - dropU * 0.05)
          if (impactRingRef.current) impactRingRef.current.visible = false
        } else {
          const bU = (u - 0.35) / 0.65
          const bounceY = Math.abs(Math.sin(bU * Math.PI * 2)) * 0.22 * (1 - bU)
          const squash = Math.sin(bU * Math.PI * 3) * 0.1 * (1 - bU)
          const wobble = Math.sin(bU * Math.PI * 3) * 0.12 * (1 - bU)
          g.position.set(baseX, bounceY, baseZ)
          g.rotation.set(wobble, tableSlot.chairYaw, -wobble * 0.8)
          g.scale.set(1 + squash, 1 - squash, 1 + squash)
          if (impactRingRef.current && impactMatRef.current) {
            impactRingRef.current.visible = true
            const ringScale = 0.55 + bU * 1.15
            impactRingRef.current.scale.set(ringScale, ringScale, 1)
            impactMatRef.current.opacity = (1 - bU) * 0.75
          }
        }
      } else {
        g.position.set(baseX, 0, baseZ)
        g.rotation.set(0, tableSlot.chairYaw, 0)
        g.scale.set(1, 1, 1)
        if (impactRingRef.current) impactRingRef.current.visible = false
      }
    }
    if (auraRef.current) {
      auraRef.current.rotation.z = t * 2.8
      const sc = 1 + Math.sin(t * 8) * 0.14
      auraRef.current.scale.set(sc, sc, 1)
    }
    if (orbitRef.current) {
      orbitRef.current.rotation.y = -t * 3.4
    }
  })

  const woodColor = haunted ? '#6b21a8' : '#3d2219'
  const cushionTint = haunted ? '#c084fc' : '#ffffff'
  const emColor = haunted ? '#a855f7' : calmedFlashActive ? '#d97706' : '#000000'
  const emInt = haunted ? 0.65 : calmedFlashActive ? 0.9 : 0

  return (
    <group>
      <group ref={chairRef} position={[baseX, 0, baseZ]}>
        <mesh
          geometry={chairAssets.seatGeo}
          position={[0, 0.39, 0]}
          scale={[1.08, 0.72, 1.08]}
          castShadow
        >
          <meshStandardMaterial color={woodColor} roughness={0.48} metalness={0.06} />
        </mesh>
        <mesh geometry={chairAssets.seatGeo} position={[0, 0.45, -0.01]} castShadow>
          <meshPhysicalMaterial
            map={chairAssets.velvetTex}
            color={cushionTint}
            emissive={emColor}
            emissiveIntensity={emInt}
            roughness={0.78}
            sheen={0.58}
            sheenRoughness={0.65}
            sheenColor="#fda4af"
          />
        </mesh>

        <mesh geometry={chairAssets.armLeftGeo} castShadow>
          <meshStandardMaterial color={woodColor} roughness={0.48} metalness={0.06} />
        </mesh>
        <mesh geometry={chairAssets.armRightGeo} castShadow>
          <meshStandardMaterial color={woodColor} roughness={0.48} metalness={0.06} />
        </mesh>

        <mesh
          geometry={chairAssets.backGeo}
          position={[0, 0.45, 0.255]}
          rotation={[-0.08, 0, 0]}
          scale={[1.1, 1.06, 1.02]}
          castShadow
        >
          <meshStandardMaterial color={woodColor} roughness={0.48} metalness={0.06} />
        </mesh>
        <mesh
          geometry={chairAssets.backGeo}
          position={[0, 0.48, 0.205]}
          rotation={[-0.08, 0, 0]}
          scale={[0.92, 0.9, 0.85]}
          castShadow
        >
          <meshPhysicalMaterial
            map={chairAssets.velvetTex}
            color={cushionTint}
            emissive={emColor}
            emissiveIntensity={emInt}
            roughness={0.78}
            sheen={0.58}
            sheenRoughness={0.65}
            sheenColor="#fda4af"
          />
        </mesh>

        {(
          [
            [-0.22, -0.2, 0.4],
            [0.22, -0.2, -0.4],
            [-0.22, 0.2, 2.7],
            [0.22, 0.2, -2.7],
          ] as const
        ).map(([lx, lz, rot], i) => (
          <mesh
            key={i}
            geometry={chairAssets.cabrioleLegGeo}
            position={[lx, 0, lz]}
            rotation={[0, rot, 0]}
            castShadow
          >
            <meshStandardMaterial color={woodColor} roughness={0.5} metalness={0.06} />
          </mesh>
        ))}
      </group>

      <mesh
        ref={impactRingRef}
        visible={false}
        position={[baseX, 0.04, baseZ]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.52, 0.72, 24]} />
        <meshBasicMaterial
          ref={impactMatRef}
          color="#fbbf24"
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {haunted && (
        <group position={[baseX, 0, baseZ]}>
          <mesh ref={auraRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.56, 0.84, 24]} />
            <meshBasicMaterial color="#c026d3" transparent opacity={0.82} side={THREE.DoubleSide} />
          </mesh>
          <group ref={orbitRef} position={[0, 1.12, 0]}>
            {[0, 1, 2].map((oi) => {
              const a = (oi / 3) * Math.PI * 2
              return (
                <mesh
                  key={oi}
                  position={[Math.cos(a) * 0.72, Math.sin(a * 2) * 0.2, Math.sin(a) * 0.72]}
                >
                  <octahedronGeometry args={[0.09, 0]} />
                  <meshStandardMaterial
                    color="#d946ef"
                    emissive="#c026d3"
                    emissiveIntensity={1.5}
                  />
                </mesh>
              )
            })}
          </group>
        </group>
      )}
    </group>
  )
})

/** Shimmering sculpted Hidden Keepsake resting in a Curio Alcove once revealed by the Spectral Bell. */
export const KeepsakePickupMesh = React.memo(function KeepsakePickupMesh({
  keepsake,
  alcoves,
  showHtml,
  htmlScale = 1,
}: {
  keepsake: HiddenKeepsakeState
  alcoves: readonly Position3D[]
  showHtml: boolean
  htmlScale?: number
}) {
  const ref = useRef<THREE.Group>(null)
  const pos = alcoves[keepsake.alcoveIndex] ?? alcoves[0]
  const meta = KEEPSAKE_META[keepsake.keepsakeType]

  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.getElapsedTime()
    ref.current.position.set(pos[0], pos[1] + 0.42 + Math.sin(t * 4) * 0.14, pos[2])
    ref.current.rotation.y = t * 2.1
  })

  if (!keepsake.active) return null
  const revealed = keepsake.revealedTimer > 0

  return (
    <group>
      <group ref={ref} position={[pos[0], pos[1] + 0.42, pos[2]]}>
        <KeepsakeModel
          type={keepsake.keepsakeType}
          scale={revealed ? 1.2 : 0.65}
          bright={revealed}
        />
        {revealed && (
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.52, 0.032, 10, 28]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={1.35} />
          </mesh>
        )}
      </group>
      {revealed && (
        <mesh position={[pos[0], 0.04, pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.66, 0.94, 28]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      )}
      {revealed && showHtml && (
        <Html
          position={[pos[0], pos[1] + 1.35, pos[2]]}
          center
          distanceFactor={15 * htmlScale}
          zIndexRange={[10, 0]}
        >
          <div
            className="pointer-events-none select-none inline-flex items-center justify-center gap-1.5 h-[26px] px-2.5 rounded-[9px] bg-gradient-to-b from-[#281b3d]/95 to-[#140e24]/95 backdrop-blur-md border border-[#e6b04c]/80 text-[#f7e7c4] text-[11px] font-bold tracking-[0.04em] whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.28),0_6px_18px_rgba(0,0,0,0.68)]"
            style={{ fontFamily: THEME.displayFont }}
          >
            <KeepsakeIcon type={keepsake.keepsakeType} size={13} className="block shrink-0" />
            <span className="gl-display-text">{meta.label}</span>
          </div>
        </Html>
      )}
    </group>
  )
})

/** Hand-painted Expanding Spectral Bell Rune-Wave pulse on the floorboards. */
export const BellSonarWave = React.memo(function BellSonarWave({
  bellWaveRef,
}: {
  bellWaveRef: MutableRefObject<BellWaveState>
}) {
  const ringRef = useRef<THREE.Mesh>(null)
  const matRef = useRef<THREE.MeshBasicMaterial>(null)
  const sonarTex = useMemo(() => createBellSonarTexture(), [])

  useEffect(() => {
    return () => sonarTex.dispose()
  }, [sonarTex])

  useFrame((_, delta) => {
    const w = bellWaveRef.current
    const mesh = ringRef.current
    const mat = matRef.current
    if (!mesh || !mat) return
    if (!w.active) {
      mesh.visible = false
      return
    }
    w.progress += Math.min(delta, 0.05) * 1.85
    if (w.progress >= 1) {
      w.active = false
      mesh.visible = false
      return
    }
    mesh.visible = true
    mesh.position.set(w.x, 0.072, w.z)
    const diameter = 1.6 + w.progress * 23.0
    mesh.scale.set(diameter, diameter, 1)
    mesh.rotation.z = w.progress * 1.4
    mat.opacity = (1 - w.progress) * 0.92
  })

  return (
    <mesh ref={ringRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} renderOrder={6}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial ref={matRef} map={sonarTex} transparent opacity={0.9} depthWrite={false} />
    </mesh>
  )
})

/** Dual-Slot Silver & Brass Serving Tray held by the Caretaker. */
export const SilverServingTrayVisual = React.memo(function SilverServingTrayVisual({
  tray,
}: {
  tray: readonly TrayItem[]
}) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.getElapsedTime()
      ref.current.position.y = 1.06 + Math.sin(t * 5.2) * 0.035
      ref.current.rotation.z = Math.sin(t * 3.1) * 0.04
    }
  })

  if (tray.length === 0) return null

  return (
    <group ref={ref} position={[-0.2, 1.06, -0.62]}>
      <mesh position={[0, -0.02, 0]} castShadow>
        <cylinderGeometry
          args={[tray.length === 2 ? 0.4 : 0.26, tray.length === 2 ? 0.34 : 0.21, 0.036, 20]}
        />
        <meshStandardMaterial
          color="#cbd5e1"
          metalness={0.84}
          roughness={0.22}
          envMapIntensity={1.35}
        />
      </mesh>
      <mesh position={[0, 0.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[tray.length === 2 ? 0.4 : 0.26, 0.018, 8, 24]} />
        <meshStandardMaterial
          color="#deb04c"
          metalness={0.86}
          roughness={0.22}
          envMapIntensity={1.35}
        />
      </mesh>

      {tray.map((item, idx) => {
        const offsetX = tray.length === 1 ? 0 : idx === 0 ? -0.19 : 0.19
        if (item.kind === 'tea') {
          return (
            <group key={idx} position={[offsetX, 0.02, 0]}>
              <SpiritOfferingModel type={item.tea} scale={0.92} blessed={Boolean(item.blessed)} />
            </group>
          )
        }
        return (
          <group key={idx} position={[offsetX, 0.2, 0]}>
            <KeepsakeModel type={item.keepsake} scale={0.78} bright />
          </group>
        )
      })}
    </group>
  )
})

/** Crisp silver-moonlight shadow key anchored steadily over the manor. */
export const SunLight = React.memo(function SunLight({
  isMobileDevice,
}: {
  isMobileDevice: boolean
}) {
  const shadowSize = isMobileDevice ? 1024 : 2048
  return (
    <>
      <directionalLight
        position={[SUN_OFFSET[0], SUN_OFFSET[1], SUN_OFFSET[2]]}
        intensity={getConfig('sunIntensity')}
        color={getConfig('sunColor')}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-radius={3}
        shadow-camera-near={1}
        shadow-camera-far={55}
        shadow-camera-left={-SUN_SHADOW_EXTENT}
        shadow-camera-right={SUN_SHADOW_EXTENT}
        shadow-camera-top={SUN_SHADOW_EXTENT}
        shadow-camera-bottom={-SUN_SHADOW_EXTENT}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[-9, 10, -14]} intensity={0.85} color="#6a8bc4" />
    </>
  )
})

export function canCreateWebGLContext(): boolean {
  if (typeof window === 'undefined') return true
  return typeof window.WebGL2RenderingContext !== 'undefined'
}

export function WebGlUnavailableFallback() {
  return (
    <div role="alert" className="w-full h-full flex items-center justify-center bg-[#0d0917] p-6">
      <div className="max-w-xs w-full rounded-[14px] bg-gradient-to-b from-[#201633] to-[#110b1f] border border-[#c89643]/55 px-5 py-6 text-center shadow-[inset_0_1px_0_rgba(246,218,146,0.22),0_20px_50px_rgba(0,0,0,0.72)]">
        <p
          className="text-[#f6da92] font-bold text-base tracking-[0.06em] mb-1.5"
          style={{ fontFamily: THEME.displayFont }}
        >
          3D Graphics Unavailable
        </p>
        <p
          className="text-[#d5c7e3] text-sm leading-relaxed"
          style={{ fontFamily: THEME.fontFamily }}
        >
          WebGL2 could not be initialized in this browser tab. Try enabling hardware acceleration or
          opening the manor in a fresh tab.
        </p>
      </div>
    </div>
  )
}

const WEBGL_CONTEXT_ERROR_RE = /webgl2? context/i

export class CanvasErrorBoundary extends Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    if (WEBGL_CONTEXT_ERROR_RE.test(error?.message ?? '')) {
      console.error(error)
    }
  }

  render() {
    const { error } = this.state
    if (error) {
      if (!WEBGL_CONTEXT_ERROR_RE.test(error.message ?? '')) {
        throw error
      }
      return <WebGlUnavailableFallback />
    }
    return this.props.children
  }
}
