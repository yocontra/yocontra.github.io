import { useFrame } from '@react-three/fiber'
import React, { type RefObject, useEffect, useMemo, useRef } from 'react'
import { DoubleSide, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import { disposeResources } from '../../../shared/scene/meshParts.tsx'
import type { TableSlotDef } from '../../config/maps.ts'
import type { TrayItem } from '../../types.ts'
import { tube } from '../characters/ghostAssets.ts'
import { env as e, GroupParts, type PartSpec } from '../environment/envMaterials.tsx'
import {
  createChairSeatGeometry,
  createTuftedVelvetTexture,
  createVictorianChairBackGeometry,
} from '../geometries/furniture.ts'
import { KeepsakeModel } from './KeepsakeAndSun.tsx'
import { SpiritOfferingModel } from './SpiritOfferings.tsx'

const CHAIR_LEGS = [
  [-0.22, -0.2, 0.4],
  [0.22, -0.2, -0.4],
  [-0.22, 0.2, 2.7],
  [0.22, 0.2, -2.7],
] as const
const ORBIT_ORBS: readonly PartSpec[] = e
  .ringA(3)
  .map((a) =>
    e.oct(
      [Math.cos(a) * 0.72, Math.sin(a * 2) * 0.2, Math.sin(a) * 0.72],
      0.09,
      e.glow('#d946ef', '#c026d3', 1.5),
    ),
  )
const TRAY_SILVER = e.met('#cbd5e1', 0.84, 0.22)
const TRAY_GOLD = e.met('#deb04c', 0.86, 0.22)

export function useVictorianChairAssets() {
  const assets = useMemo(() => {
    const arm = [-0.27, 0.44, 0.22, -0.31, 0.66, 0.12, -0.31, 0.67, -0.14, -0.27, 0.44, -0.22]
    const armO = { radiusStart: 0.036, radiusEnd: 0.032, tubularSegments: 8, radialSegments: 6 }
    return {
      seatGeo: createChairSeatGeometry(),
      backGeo: createVictorianChairBackGeometry(),
      armLeftGeo: tube(arm, armO),
      armRightGeo: tube(arm, armO, true),
      cabrioleLegGeo: tube(
        [0, 0.42, 0, 0.035, 0.26, -0.02, -0.015, 0.1, 0.01, 0.01, 0.018, -0.01],
        {
          radiusStart: 0.044,
          radiusEnd: 0.022,
          tubularSegments: 5,
          radialSegments: 5,
        },
      ),
      velvetTex: createTuftedVelvetTexture('#6e1533', '#38071a'),
    }
  }, [])
  useEffect(() => () => disposeResources(Object.values(assets)), [assets])
  return assets
}

export type VictorianChairAssets = ReturnType<typeof useVictorianChairAssets>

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

function buildChairParts(a: VictorianChairAssets, haunted: boolean, calmed: boolean): PartSpec[] {
  const wood = { color: haunted ? '#6b21a8' : '#3d2219', roughness: 0.48, metalness: 0.06 }
  const calmEm: [string, number] = calmed ? ['#d97706', 0.9] : ['#000000', 0]
  const [emissive, emissiveIntensity] = haunted ? ['#a855f7', 0.65] : calmEm
  const vel = {
    roughness: 0.78,
    sheen: 0.58,
    sheenRoughness: 0.65,
    sheenColor: '#fda4af',
    map: a.velvetTex,
    color: haunted ? '#c084fc' : '#ffffff',
    emissive,
    emissiveIntensity,
  }
  const bRot = [-0.08, 0, 0] as const
  return [
    e.g(a.seatGeo, [0, 0.39, 0], wood, { scale: [1.08, 0.72, 1.08], castShadow: true }),
    e.g(a.backGeo, [0, 0.45, 0.255], wood, [bRot, true, [1.1, 1.06, 1.02]]),
    e.g(a.armLeftGeo, undefined, wood, true),
    e.g(a.armRightGeo, undefined, wood, true),
    e.g(a.seatGeo, [0, 0.45, -0.01], vel, true),
    e.g(a.backGeo, [0, 0.48, 0.205], vel, [bRot, true, [0.92, 0.9, 0.85]]),
    ...CHAIR_LEGS.map(([lx, lz, r]) =>
      e.g(a.cabrioleLegGeo, [lx, 0, lz], { ...wood, roughness: 0.5 }, [[0, r, 0], true]),
    ),
  ]
}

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
  const { tableId, tableSlot, haunted, calmedFlashActive, chairAssets, chairDropRef } = props
  const chairRef = useRef<Group>(null)
  const auraRef = useRef<Mesh>(null)
  const orbitRef = useRef<Group>(null)
  const impactRingRef = useRef<Mesh>(null)
  const impactMatRef = useRef<MeshBasicMaterial>(null)
  const bx = tableSlot.pos[0] + tableSlot.chairOffset[0]
  const bz = tableSlot.pos[2] + tableSlot.chairOffset[2]
  const { chairYaw } = tableSlot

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
      <GroupParts
        gRef={chairRef}
        pos={[bx, 0, bz]}
        parts={buildChairParts(chairAssets, haunted, calmedFlashActive)}
      />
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
  const [rTop, rBot] = tray.length === 2 ? [0.4, 0.34] : [0.26, 0.21]
  const xs = tray.length === 1 ? [0] : [-0.19, 0.19]
  return (
    <GroupParts
      gRef={ref}
      pos={[-0.2, 1.06, -0.62]}
      parts={[
        e.cyl([0, -0.02, 0], [rTop, rBot, 0.036, 20], TRAY_SILVER, true),
        e.tor(undefined, [rTop, 0.018, 8, 24], TRAY_GOLD, e.rxp90),
      ]}
    >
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
    </GroupParts>
  )
}

export const SilverServingTrayVisual = React.memo(SilverServingTrayVisualInner)
