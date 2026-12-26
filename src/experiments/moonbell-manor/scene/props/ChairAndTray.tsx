import { useFrame } from '@react-three/fiber'
import React, { type RefObject, useMemo, useRef } from 'react'
import { DoubleSide, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import type { TableSlotDef } from '../../config/maps.ts'
import type { TrayItem } from '../../types.ts'
import { env as e, GroupParts, type PartSpec } from '../environment/envMaterials.tsx'
import { useMoonbellModel } from '../modelLoader.ts'
import { KeepsakeModel } from './KeepsakeAndSun.tsx'
import { SpiritOfferingModel } from './SpiritOfferings.tsx'

const ORBIT_ORBS: readonly PartSpec[] = e
  .ringA(3)
  .map((a) =>
    e.oct(
      [Math.cos(a) * 0.72, Math.sin(a * 2) * 0.2, Math.sin(a) * 0.72],
      0.09,
      e.glow('#d946ef', '#c026d3', 1.5),
    ),
  )

export function useVictorianChairAssets(): VictorianChairAssets {
  return useMemo(() => ({}), [])
}

export type VictorianChairAssets = Record<string, never>

function animateSettling(
  g: Group,
  ring: Mesh | null,
  mat: MeshBasicMaterial | null,
  [bx, bz, yaw, rem]: readonly [number, number, number, number],
): void {
  const u = 1 - rem
  if (u < 0.35) {
    const d = u / 0.35
    g.position.set(bx, 0.95 * (1 - d * d), bz)
    g.rotation.set((1 - d) * 0.2, yaw + (1 - d) * 0.6, (1 - d) * 0.15)
    g.scale.set(1 - d * 0.05, 1 + d * 0.08, 1 - d * 0.05)
    if (ring) {
      ring.visible = false
    }
    return
  }
  const bU = (u - 0.35) / 0.65
  const sq = Math.sin(bU * Math.PI * 3) * 0.1 * (1 - bU)
  const wob = Math.sin(bU * Math.PI * 3) * 0.12 * (1 - bU)
  g.position.set(bx, Math.abs(Math.sin(bU * Math.PI * 2)) * 0.22 * (1 - bU), bz)
  g.rotation.set(wob, yaw, -wob * 0.8)
  g.scale.set(1 + sq, 1 - sq, 1 + sq)
  if (mat && ring) {
    ring.visible = true
    ring.scale.set(0.55 + bU * 1.15, 0.55 + bU * 1.15, 1)
    mat.opacity = (1 - bU) * 0.75
  }
}

const M_IMP = e.fade('#fbbf24', 0, { side: DoubleSide })
const M_AURA = { color: '#c026d3', transparent: true, opacity: 0.82, side: DoubleSide }

interface ChairProps {
  tableId: number
  tableSlot: TableSlotDef
  haunted: boolean
  calmedFlashActive: boolean
  chairAssets: VictorianChairAssets
  chairDropRef: RefObject<number[]>
  key?: React.Key
}

function PoltergeistChairInner(props: ChairProps) {
  const { tableId, tableSlot, haunted, chairDropRef } = props
  const chairRef = useRef<Group>(null)
  const auraRef = useRef<Mesh>(null)
  const orbitRef = useRef<Group>(null)
  const impactRingRef = useRef<Mesh>(null)
  const impactMatRef = useRef<MeshBasicMaterial>(null)
  const bx = tableSlot.pos[0] + tableSlot.chairOffset[0]
  const bz = tableSlot.pos[2] + tableSlot.chairOffset[2]
  const { chairYaw } = tableSlot
  const chairModel = useMoonbellModel('chair.glb')

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const g = chairRef.current
    const ring = impactRingRef.current
    if (g) {
      const rem = chairDropRef.current[tableId] ?? 0
      if (haunted) {
        g.position.set(bx, 0.92 + Math.sin(t * 6.2 + tableId) * 0.2, bz)
        g.rotation.set(
          Math.sin(t * 7.2 + tableId) * 0.24,
          chairYaw + t * 2.1,
          Math.cos(t * 5.8 + tableId) * 0.22,
        )
        g.scale.setScalar(1)
      } else if (rem > 0) {
        const next = Math.max(0, rem - Math.min(delta, 0.05) * 2.3)
        chairDropRef.current[tableId] = next
        animateSettling(g, ring, impactMatRef.current, [bx, bz, chairYaw, next])
      } else {
        g.position.set(bx, 0, bz)
        g.rotation.set(0, chairYaw, 0)
        g.scale.setScalar(1)
      }
      if (ring && (haunted || rem <= 0)) {
        ring.visible = false
      }
    }
    if (auraRef.current) {
      auraRef.current.rotation.z = t * 2.8
      auraRef.current.scale.setScalar(1 + Math.sin(t * 8) * 0.14)
    }
    if (orbitRef.current) {
      orbitRef.current.rotation.y = -t * 3.4
    }
  })

  return (
    <GroupParts
      parts={[
        e.b(['rng', [0.52, 0.72, 24]], M_IMP, [bx, 0.04, bz], {
          ref: impactRingRef,
          matRef: impactMatRef,
          rot: e.rx90,
          visible: false,
        }),
      ]}
    >
      <group ref={chairRef} position={[bx, 0, bz]}>
        <primitive object={chairModel} />
      </group>
      {Boolean(haunted) && (
        <GroupParts
          pos={[bx, 0, bz]}
          parts={[
            e.b(['rng', [0.56, 0.84, 24]], M_AURA, [0, 0.04, 0], { ref: auraRef, rot: e.rx90 }),
          ]}
        >
          <GroupParts gRef={orbitRef} pos={[0, 1.12, 0]} parts={ORBIT_ORBS} />
        </GroupParts>
      )}
    </GroupParts>
  )
}

export const PoltergeistChair = React.memo(PoltergeistChairInner)

function TrayMesh({ two }: { two: boolean }) {
  const model = useMoonbellModel(two ? 'tray-2.glb' : 'tray-1.glb')
  return <primitive object={model} />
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
  const two = tray.length === 2
  const xs = two ? [-0.19, 0.19] : [0]
  return (
    <group ref={ref} position={[-0.2, 1.06, -0.62]}>
      <TrayMesh two={two} />
      {tray.map((item, i) => {
        const isTea = item.kind === 'tea'
        return (
          <GroupParts
            key={`${xs[i]}-${isTea ? `${item.tea}-${item.blessed ? 1 : 0}` : item.keepsake}`}
            pos={[xs[i] ?? 0, isTea ? 0.02 : 0.2, 0]}
          >
            {isTea ? (
              <SpiritOfferingModel type={item.tea} scale={0.92} blessed={Boolean(item.blessed)} />
            ) : (
              <KeepsakeModel type={item.keepsake} scale={0.78} bright />
            )}
          </GroupParts>
        )
      })}
    </group>
  )
}

export const SilverServingTrayVisual = React.memo(SilverServingTrayVisualInner)
