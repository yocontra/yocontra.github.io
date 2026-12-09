import { useFrame } from '@react-three/fiber'
import React, { type RefObject, useEffect, useMemo, useRef } from 'react'
import {
  type BufferGeometry,
  type CanvasTexture,
  DoubleSide,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from 'three'
import type { TableSlotDef } from '../../config/maps.ts'
import type { TrayItem } from '../../types.ts'
import {
  createChairSeatGeometry,
  createTuftedVelvetTexture,
  createVictorianChairBackGeometry,
} from '../geometries/furniture.ts'
import { createTaperedTube } from '../geometries/primitives.ts'
import { KeepsakeModel } from './KeepsakeAndSun.tsx'
import { SpiritOfferingModel } from './SpiritOfferings.tsx'

export interface VictorianChairAssets {
  seatGeo: BufferGeometry
  backGeo: BufferGeometry
  armLeftGeo: BufferGeometry
  armRightGeo: BufferGeometry
  cabrioleLegGeo: BufferGeometry
  velvetTex: CanvasTexture
}

const CHAIR_LEGS: readonly [number, number, number][] = [
  [-0.22, -0.2, 0.4],
  [0.22, -0.2, -0.4],
  [-0.22, 0.2, 2.7],
  [0.22, 0.2, -2.7],
]

const ORBIT_ANGLES = [0, 1, 2].map((oi) => (oi / 3) * Math.PI * 2)

/** Shared sculptural geometries & diamond-tufted velvet texture for Victorian Wingback Armchairs. */
export function useVictorianChairAssets(): VictorianChairAssets {
  const assets = useMemo<VictorianChairAssets>(() => {
    const seatGeo = createChairSeatGeometry()
    const backGeo = createVictorianChairBackGeometry()
    const armLeftGeo = createTaperedTube({
      points: [
        [-0.27, 0.44, 0.22],
        [-0.31, 0.66, 0.12],
        [-0.31, 0.67, -0.14],
        [-0.27, 0.44, -0.22],
      ],
      radiusStart: 0.036,
      radiusEnd: 0.032,
      tubularSegments: 8,
      radialSegments: 6,
    })
    const armRightGeo = createTaperedTube({
      points: [
        [0.27, 0.44, 0.22],
        [0.31, 0.66, 0.12],
        [0.31, 0.67, -0.14],
        [0.27, 0.44, -0.22],
      ],
      radiusStart: 0.036,
      radiusEnd: 0.032,
      tubularSegments: 8,
      radialSegments: 6,
    })
    const cabrioleLegGeo = createTaperedTube({
      points: [
        [0, 0.42, 0],
        [0.035, 0.26, -0.02],
        [-0.015, 0.1, 0.01],
        [0.01, 0.018, -0.01],
      ],
      radiusStart: 0.044,
      radiusEnd: 0.022,
      tubularSegments: 5,
      radialSegments: 5,
    })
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

  useEffect(
    () => () => {
      assets.seatGeo.dispose()
      assets.backGeo.dispose()
      assets.armLeftGeo.dispose()
      assets.armRightGeo.dispose()
      assets.cabrioleLegGeo.dispose()
      assets.velvetTex.dispose()
    },
    [assets],
  )

  return assets
}

interface SettlingChairTarget {
  g: Group
  impactRing: Mesh | null
  impactMat: MeshBasicMaterial | null
  baseX: number
  baseZ: number
  chairYaw: number
}

function animateSettlingChair(target: SettlingChairTarget, rem: number): void {
  const { g, impactRing, impactMat, baseX, baseZ, chairYaw } = target
  const u = 1 - rem
  if (u < 0.35) {
    const dropU = u / 0.35
    const y = 0.95 * (1 - dropU * dropU)
    g.position.set(baseX, y, baseZ)
    g.rotation.set((1 - dropU) * 0.2, chairYaw + (1 - dropU) * 0.6, (1 - dropU) * 0.15)
    g.scale.set(1 - dropU * 0.05, 1 + dropU * 0.08, 1 - dropU * 0.05)
    if (impactRing) {
      impactRing.visible = false
    }
    return
  }
  const bU = (u - 0.35) / 0.65
  const bounceY = Math.abs(Math.sin(bU * Math.PI * 2)) * 0.22 * (1 - bU)
  const squash = Math.sin(bU * Math.PI * 3) * 0.1 * (1 - bU)
  const wobble = Math.sin(bU * Math.PI * 3) * 0.12 * (1 - bU)
  g.position.set(baseX, bounceY, baseZ)
  g.rotation.set(wobble, chairYaw, -wobble * 0.8)
  g.scale.set(1 + squash, 1 - squash, 1 + squash)
  if (impactRing && impactMat) {
    impactRing.visible = true
    const ringScale = 0.55 + bU * 1.15
    impactRing.scale.set(ringScale, ringScale, 1)
    impactMat.opacity = (1 - bU) * 0.75
  }
}

function PoltergeistChairInner({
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
  chairDropRef: RefObject<number[]>
  key?: React.Key
}) {
  const chairRef = useRef<Group>(null)
  const auraRef = useRef<Mesh>(null)
  const orbitRef = useRef<Group>(null)
  const impactRingRef = useRef<Mesh>(null)
  const impactMatRef = useRef<MeshBasicMaterial>(null)
  const baseX = tableSlot.pos[0] + tableSlot.chairOffset[0]
  const baseZ = tableSlot.pos[2] + tableSlot.chairOffset[2]

  useFrame(({ clock }, delta) => {
    const g = chairRef.current
    if (!g) {
      return
    }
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
      if (impactRingRef.current) {
        impactRingRef.current.visible = false
      }
    } else {
      const rem = chairDropRef.current[tableId] ?? 0
      if (rem > 0) {
        const nextRem = Math.max(0, rem - dt * 2.3)
        chairDropRef.current[tableId] = nextRem
        animateSettlingChair(
          {
            g,
            impactRing: impactRingRef.current,
            impactMat: impactMatRef.current,
            baseX,
            baseZ,
            chairYaw: tableSlot.chairYaw,
          },
          nextRem,
        )
      } else {
        g.position.set(baseX, 0, baseZ)
        g.rotation.set(0, tableSlot.chairYaw, 0)
        g.scale.set(1, 1, 1)
        if (impactRingRef.current) {
          impactRingRef.current.visible = false
        }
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
  let emColor = '#000000'
  let emInt = 0
  if (haunted) {
    emColor = '#a855f7'
    emInt = 0.65
  } else if (calmedFlashActive) {
    emColor = '#d97706'
    emInt = 0.9
  }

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

        {CHAIR_LEGS.map(([lx, lz, rot]) => (
          <mesh
            key={`leg-${lx}-${lz}`}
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
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {haunted ? (
        <group position={[baseX, 0, baseZ]}>
          <mesh ref={auraRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.56, 0.84, 24]} />
            <meshBasicMaterial color="#c026d3" transparent opacity={0.82} side={DoubleSide} />
          </mesh>
          <group ref={orbitRef} position={[0, 1.12, 0]}>
            {ORBIT_ANGLES.map((a) => (
              <mesh
                key={`orb-${a.toFixed(3)}`}
                position={[Math.cos(a) * 0.72, Math.sin(a * 2) * 0.2, Math.sin(a) * 0.72]}
              >
                <octahedronGeometry args={[0.09, 0]} />
                <meshStandardMaterial color="#d946ef" emissive="#c026d3" emissiveIntensity={1.5} />
              </mesh>
            ))}
          </group>
        </group>
      ) : null}
    </group>
  )
}

/** Sculpted Victorian Tufted-Velvet Wingback Armchair with levitation & elastic slam-down animation. */
export const PoltergeistChair = React.memo(PoltergeistChairInner)

function buildTraySlots(
  tray: readonly TrayItem[],
): { key: string; offsetX: number; item: TrayItem }[] {
  const result: { key: string; offsetX: number; item: TrayItem }[] = []
  for (let i = 0; i < tray.length; i++) {
    const item = tray[i]
    let slotTag = 'right'
    let offsetX = 0.19
    if (tray.length === 1) {
      slotTag = 'center'
      offsetX = 0
    } else if (i === 0) {
      slotTag = 'left'
      offsetX = -0.19
    }
    const desc =
      item.kind === 'tea'
        ? `tea-${item.tea}-${item.blessed ? 'blessed' : 'plain'}`
        : `keepsake-${item.keepsake}`
    result.push({ key: `${slotTag}-${desc}`, offsetX, item })
  }
  return result
}

function SilverServingTrayVisualInner({ tray }: { tray: readonly TrayItem[] }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.getElapsedTime()
      ref.current.position.y = 1.06 + Math.sin(t * 5.2) * 0.035
      ref.current.rotation.z = Math.sin(t * 3.1) * 0.04
    }
  })

  if (tray.length === 0) {
    return null
  }

  const slots = buildTraySlots(tray)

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

      {slots.map(({ key, offsetX, item }) => {
        if (item.kind === 'tea') {
          return (
            <group key={key} position={[offsetX, 0.02, 0]}>
              <SpiritOfferingModel type={item.tea} scale={0.92} blessed={Boolean(item.blessed)} />
            </group>
          )
        }
        return (
          <group key={key} position={[offsetX, 0.2, 0]}>
            <KeepsakeModel type={item.keepsake} scale={0.78} bright />
          </group>
        )
      })}
    </group>
  )
}

/** Dual-Slot Silver & Brass Serving Tray held by the Caretaker. */
export const SilverServingTrayVisual = React.memo(SilverServingTrayVisualInner)
