import { useFrame } from '@react-three/fiber'
import React, { useMemo, useRef } from 'react'
import { DoubleSide, Euler, type Group, MathUtils, type Mesh, Quaternion } from 'three'
import type { Vec3 } from '../../../shared/scene/meshParts.tsx'
import type { TableSlotDef } from '../../config/maps.ts'
import type { ActiveGhostOrder, GhostArchetypeId } from '../../types.ts'
import { env as e, GroupParts } from '../environment/envMaterials.tsx'
import { setPivotTransform, useMoonbellModel } from '../modelLoader.ts'
import { OrderMedallion } from './OrderMedallion.tsx'

interface FrameState {
  tp: Vec3
  fwdX: number
  fwdZ: number
  yaw: number
  t: number
  excited: boolean
  urgent: boolean
  bob: number
  bow: number
}

interface GhostRigRefs {
  root: Group | null
  arms: Group | null
  tail: Group | null
  aura: Mesh | null
  detailA: Group | null
  detailB: Group | null
  detailC: Group | null
}

const HALO_MAT = e.glow('#c084fc', '#a855f7', 1.15, {
  roughness: 0.28,
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
})
// Subtle low-lying violet poltergeist wisps instead of a ring around the ghost's head.
const HALO_PARTS = [0, 1, 2].map((i) => {
  const a = (i / 3) * Math.PI * 2
  return e.oct([Math.cos(a) * 0.48, 0.08 + (i % 2) * 0.06, Math.sin(a) * 0.48], 0.055, HALO_MAT, {
    key: `wisp-${i}`,
  })
})

const _e = new Euler()
const _qA = new Quaternion()
const _qB = new Quaternion()
const _qC = new Quaternion()
const _qArm = new Quaternion()
const _qBase = new Quaternion()

/** Guests turn three-quarters to the camera and the middle of the room, so their faces can be read. */
const facePlayer = (x: number) => Math.atan2(Math.sign(x) * 0.62, -1)

function updateRiftSpawn(g: Group, raw: number, fs: FrameState): number | undefined {
  const { tp, fwdX, fwdZ, yaw, bob } = fs
  if (raw < 0.24) {
    g.position.set(tp[0] - fwdX * 0.95, 0.38, tp[2] - fwdZ * 0.95)
    g.rotation.set(0, yaw, 0)
    g.scale.setScalar(0.001)
    return undefined
  }
  if (raw < 0.78) {
    const u = (raw - 0.24) / 0.54
    const ease = 1 - (1 - u) ** 3
    const back = (1 - ease) * 0.95
    const xz = 0.15 + ease * 0.85
    g.position.set(tp[0] - fwdX * back, 0.38 + Math.sin(u * Math.PI) * 0.18, tp[2] - fwdZ * back)
    g.rotation.set((1 - ease) * 0.22, yaw + Math.sin((1 - ease) * Math.PI) * 0.28, 0)
    g.scale.set(xz, 1.38 - ease * 0.38, xz)
    return -0.5 * (1 - ease)
  }
  const f = (raw - 0.78) / 0.22
  const sq = Math.sin(f * Math.PI) * 0.06
  g.position.set(tp[0], 0.36 + bob, tp[2])
  g.rotation.set(Math.sin(f * Math.PI) * 0.24, yaw, 0)
  g.scale.set(1 + sq, 1 - sq, 1 + sq)
  return -0.35 * Math.sin(f * Math.PI)
}

function updateDoorwaySpawn(g: Group, raw: number, fs: FrameState): number {
  const { tp, yaw } = fs
  const moveU = Math.min(1, raw / 0.82)
  const ease = moveU < 0.5 ? 2 * moveU * moveU : 1 - (-2 * moveU + 2) ** 2 / 2
  const [cx, cz, inv] = [(tp[0] >= 0 ? 1 : -1) * 2.08, tp[2] > 2.0 ? 5.65 : 5.25, 1 - ease]
  const gx = 2 * inv * ease * cx + ease * ease * tp[0]
  const gz = inv * inv * 6.65 + 2 * inv * ease * cz + ease * ease * tp[2]
  const ty =
    Math.atan2(
      2 * inv * cx + 2 * ease * (tp[0] - cx),
      2 * inv * (cz - 6.65) + 2 * ease * (tp[2] - cz),
    ) + Math.PI
  const turn = moveU > 0.75 ? (moveU - 0.75) / 0.25 : 0
  const yDiff = MathUtils.euclideanModulo(yaw - ty + Math.PI, Math.PI * 2) - Math.PI
  const bankZ = moveU < 0.9 ? -Math.sign(tp[0]) * Math.sin(moveU * Math.PI) * 0.16 : 0
  const pitchX = raw > 0.82 ? Math.sin(((raw - 0.82) / 0.18) * Math.PI) * 0.25 : -0.14
  g.position.set(gx, 0.36 + Math.abs(Math.sin(raw * Math.PI * 5)) * 0.14, gz)
  g.rotation.set(pitchX, ty + yDiff * turn, bankZ)
  g.scale.setScalar(Math.min(1, raw * 4.5))
  return Math.sin(raw * Math.PI * 5) * 0.22
}

function updateExitMotion(g: Group, order: ActiveGhostOrder, fs: FrameState): number {
  const { tp, yaw, t } = fs
  if (order.happyTimer > 0) {
    const u = Math.min(1, 1 - order.happyTimer / 1.15)
    const lift = u < 0.18 ? -Math.sin((u / 0.18) * Math.PI) * 0.12 : ((u - 0.18) / 0.82) ** 2 * 3.1
    const stretchY = u < 0.18 ? 0.92 : 1 + ((u - 0.18) / 0.82) * 0.55
    const xz = Math.max(0.04, 1 - u ** 1.8)
    g.position.set(tp[0], 0.4 + lift, tp[2])
    g.rotation.set(0, yaw + u * Math.PI * 3.0, 0)
    g.scale.set(xz, xz * stretchY, xz)
    return -0.85
  }
  const u = Math.min(1, 1 - order.departTimer / 0.85)
  const sink = u < 0.25 ? 0.14 * Math.sin((u / 0.25) * Math.PI) : -(((u - 0.25) / 0.75) ** 2) * 1.6
  const shrink = Math.max(0.04, 1 - Math.max(0, (u - 0.2) / 0.8) ** 1.6)
  g.position.set(tp[0] + (u < 0.35 ? Math.sin(t * 42) * 0.08 : 0), 0.38 + sink, tp[2])
  g.rotation.set(u < 0.25 ? -0.25 : 0.15, yaw - u * Math.PI * 2.5, Math.sin(t * 24) * 0.12)
  g.scale.set(shrink, shrink * (1 + u * 0.35), shrink)
  return -0.45 + Math.sin(t * 22) * 0.2
}

function updateSeatedIdle(g: Group, orderId: number, fs: FrameState): number {
  const { tp, yaw, t, excited, urgent, bob } = fs
  const shX = urgent ? Math.sin(t * 26 + orderId) * 0.045 : 0
  const swZ = urgent ? Math.sin(t * 14 + orderId) * 0.06 : Math.sin(t * 1.5 + orderId) * 0.025
  g.position.set(tp[0] + shX, 0.36 + bob, tp[2])
  g.rotation.set(excited ? 0.08 : 0, yaw + Math.sin(t * 1.2 + orderId) * 0.12, swZ)
  g.scale.setScalar(excited ? 1.07 : 1.0)
  if (excited) {
    return -0.34 + Math.sin(t * 11) * 0.14
  }
  return urgent ? -0.2 + Math.sin(t * 14) * 0.12 : Math.sin(t * 2.2) * 0.06
}

/** Arms, and what they hold, turn at the shoulder. Around the floor they leave the body. */
const SHOULDER: [number, number, number] = [0, 0.96, 0]

function applyHeld(obj: Group | null, armQ: Quaternion): void {
  if (!obj) {
    return
  }
  obj.position.y -= SHOULDER[1]
  obj.position.applyQuaternion(armQ)
  obj.position.y += SHOULDER[1]
  obj.quaternion.premultiply(armQ)
}

function updateAccessories(opts: {
  archetype: GhostArchetypeId
  refs: GhostRigRefs
  armQ: Quaternion
  fs: FrameState
}): void {
  const { archetype, refs, armQ, fs } = opts
  const { detailA, detailB, detailC } = refs
  const { t, excited, urgent, bow } = fs
  switch (archetype) {
    case 'gentleman':
      _qA.setFromEuler(_e.set(0, 0, bow * 0.22 + Math.sin(t * 1.9) * 0.08, 'XYZ'))
      setPivotTransform(detailA, [0, 1.34, 0], _qA, [
        0,
        bow * 0.16 + Math.sin(t * (excited ? 6.8 : 2.8)) * (excited ? 0.1 : 0.045),
        0,
      ])
      break
    case 'countess':
      _qA.setFromEuler(_e.set(0, t * (excited ? 2.4 : 1.05), 0, 'XYZ'))
      setPivotTransform(detailA, [0, 1.56, 0], _qA)
      break
    case 'sailor':
      _qBase.setFromEuler(_e.set(0.1, -0.35, -0.25, 'YXZ')).invert()
      _qA.setFromEuler(_e.set(0.1, -0.35, Math.sin(t * 2.1) * 0.14, 'YXZ')).multiply(_qBase)
      setPivotTransform(detailA, [0.42, 0.96, 0.36], _qA)
      break
    case 'bookworm':
      _qA.setFromEuler(_e.set(Math.sin(t * 2.2) * 0.07, 0, 0, 'XYZ'))
      setPivotTransform(detailA, [0, 0.72, -0.58], _qA, [0, Math.sin(t * 3.2) * 0.05, 0])
      break
    case 'automaton': {
      let spd = urgent ? 3.5 : 1.6
      if (excited) {
        spd = 4.8
      }
      _qA.setFromEuler(_e.set(0, 0, t * spd, 'XYZ'))
      _qB.setFromEuler(_e.set(0, 0, -1.4 * t * spd, 'XYZ'))
      setPivotTransform(detailA, [-0.08, 0.93, 0.4], _qA)
      setPivotTransform(detailB, [0.2, 0.78, 0.42], _qB)
      break
    }
    case 'botanist':
      _qA.setFromEuler(_e.set(0, t * (excited ? 2.2 : 0.9), 0, 'XYZ'))
      setPivotTransform(detailA, [0, 1, 0], _qA)
      break
    case 'musician': {
      const ph = t * (excited ? 7.5 : 3.6)
      _qBase.setFromEuler(_e.set(0.2, 0.1, -0.35, 'YXZ')).invert()
      _qA.setFromEuler(_e.set(0.2, 0.1, -0.35 + Math.cos(ph) * 0.12, 'YXZ')).multiply(_qBase)
      setPivotTransform(detailA, [0.06, 0.92, -0.52], _qA, [Math.sin(ph) * 0.16, 0, 0])
      applyHeld(detailA, armQ)
      _qB.setFromEuler(_e.set(0, -t * 1.5, 0, 'XYZ'))
      setPivotTransform(detailB, [0, 1.48, 0], _qB)
      break
    }
    case 'chef':
      _qA.setFromEuler(_e.set(0, 0, Math.sin(t * 2.4) * 0.08, 'XYZ'))
      setPivotTransform(detailA, [0, 0.76, -0.56], _qA, [
        0,
        -0.02 + Math.max(0, Math.sin(t * (excited ? 5.2 : 2.2))) * 0.16,
        0,
      ])
      applyHeld(detailA, armQ)
      break
    default: {
      const flap =
        0.25 + Math.sin(t * (excited ? 6.5 : 2.5)) * 0.26 + bow * 0.45 + (excited ? 0.2 : 0)
      _qA.setFromEuler(_e.set(0, flap, 0, 'XYZ'))
      _qB.setFromEuler(_e.set(0, -flap, 0, 'XYZ'))
      _qC.setFromEuler(_e.set(0, -t * 1.2, 0, 'XYZ'))
      setPivotTransform(detailA, [-0.08, 0.96, 0.26], _qA)
      setPivotTransform(detailB, [0.08, 0.96, 0.26], _qB)
      setPivotTransform(detailC, [0, 0.72, 0], _qC)
      break
    }
  }
}

function stepGhostPose(order: ActiveGhostOrder, refs: GhostRigRefs, fs: FrameState): void {
  const g = refs.root
  if (!g) {
    return
  }
  const sa = order.spawnAnim
  let armRx: number | undefined
  if (order.happyTimer > 0 || order.departTimer > 0) {
    armRx = updateExitMotion(g, order, fs)
  } else if (sa < 1) {
    const raw = Math.min(1, sa)
    armRx =
      order.entranceStyle === 'rift' ? updateRiftSpawn(g, raw, fs) : updateDoorwaySpawn(g, raw, fs)
  } else {
    armRx = updateSeatedIdle(g, order.id, fs)
  }

  const angle = armRx ?? 0
  _qArm.setFromEuler(_e.set(angle, 0, 0, 'XYZ'))
  if (refs.arms && armRx !== undefined) {
    setPivotTransform(refs.arms, SHOULDER, _qArm)
  }
  if (refs.tail) {
    const tailFreq = sa < 0.85 ? 7.5 : 3.1
    refs.tail.rotation.y = Math.sin(fs.t * tailFreq + order.id) * 0.26
    refs.tail.rotation.x = (sa < 0.85 ? 0.28 : 0) + Math.cos(fs.t * 2.4 + order.id) * 0.1
  }
  if (refs.aura) {
    refs.aura.rotation.z = fs.t * 2.0
  }
  updateAccessories({ archetype: order.archetype, refs, armQ: _qArm, fs })
}

const HAS_DETAIL2: Readonly<Partial<Record<GhostArchetypeId, true>>> = {
  automaton: true,
  musician: true,
  vip: true,
}

function GhostDetailParts({
  archetype,
  dARef,
  dBRef,
  dCRef,
}: {
  archetype: GhostArchetypeId
  dARef: React.RefObject<Group | null>
  dBRef: React.RefObject<Group | null>
  dCRef: React.RefObject<Group | null>
}) {
  const d1 = useMoonbellModel(`${archetype}-detail.glb`)
  return (
    <>
      <group ref={dARef}>
        <primitive object={d1} />
      </group>
      {HAS_DETAIL2[archetype] ? <GhostDetail2 archetype={archetype} dBRef={dBRef} /> : null}
      {archetype === 'vip' ? <GhostDetail3 dCRef={dCRef} /> : null}
    </>
  )
}

function GhostDetail2({
  archetype,
  dBRef,
}: {
  archetype: GhostArchetypeId
  dBRef: React.RefObject<Group | null>
}) {
  const d2 = useMoonbellModel(`${archetype}-detail2.glb`)
  return (
    <group ref={dBRef}>
      <primitive object={d2} />
    </group>
  )
}

function GhostDetail3({ dCRef }: { dCRef: React.RefObject<Group | null> }) {
  const d3 = useMoonbellModel('vip-detail3.glb')
  return (
    <group ref={dCRef}>
      <primitive object={d3} />
    </group>
  )
}

interface GhostGuestMeshProps {
  order: ActiveGhostOrder
  tableSlot: TableSlotDef
  showHtml: boolean
  seated: boolean
  patiencePct: number
  firstDelivered: boolean
  secondDelivered: boolean
  isNearby: boolean
  isHoldingMatch: boolean
  needsBellPing: boolean
  isChairHaunted: boolean
  canTapAct?: boolean
  onActionTap?: () => void
  htmlScale?: number
  key?: React.Key
}

/** Nine canonical Blender-authored Victorian apparitions matching Exact 3 `characters/spirits/motion.rs`. */
export const GhostGuestMesh = React.memo((props: GhostGuestMeshProps) => {
  const { order, tableSlot, showHtml, seated, patiencePct, isNearby, isHoldingMatch } = props
  const rootRef = useRef<Group>(null)
  const auraRingRef = useRef<Mesh>(null)
  const tailRef = useRef<Group>(null)
  const armsRef = useRef<Group>(null)
  const dARef = useRef<Group>(null)
  const dBRef = useRef<Group>(null)
  const dCRef = useRef<Group>(null)

  const body = useMoonbellModel(`${order.archetype}.glb`)
  const arms = useMoonbellModel(`${order.archetype}-arms.glb`)
  const tail = useMoonbellModel(`${order.archetype}-tail.glb`)

  const tp = tableSlot.ghostPos
  const tableYaw = Math.atan2(tableSlot.pos[0] - tp[0], tableSlot.pos[2] - tp[2]) + Math.PI
  const yaw = facePlayer(tp[0])
  const urgent = patiencePct < 30 && seated
  const [fwdX, fwdZ] = [-Math.sin(tableYaw), -Math.cos(tableYaw)]

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const excited = isNearby && isHoldingMatch && seated
    const bob = Math.sin(t * (excited ? 6.0 : 2.6) + order.id * 1.3) * (excited ? 0.15 : 0.1)
    const sa = order.spawnAnim
    const bow = sa > 0.78 && sa < 1.0 ? Math.sin(((sa - 0.78) / 0.22) * Math.PI) : 0
    stepGhostPose(
      order,
      {
        root: rootRef.current,
        arms: armsRef.current,
        tail: tailRef.current,
        aura: auraRingRef.current,
        detailA: dARef.current,
        detailB: dBRef.current,
        detailC: dCRef.current,
      },
      { tp, fwdX, fwdZ, yaw, t, excited, urgent, bob, bow },
    )
  })

  const lowColor = patiencePct > 25 ? '#fbbf24' : '#f43f5e'
  const auraMat = useMemo(
    () => e.fade(isHoldingMatch ? '#34d399' : '#2dd4bf', 0.85, { side: DoubleSide }),
    [isHoldingMatch],
  )
  const showAura = isNearby && seated && (isHoldingMatch || props.needsBellPing)
  const auraPart = showAura
    ? [
        e.b(['rng', [0.62, 0.82, 28]], auraMat, [0, -0.32, 0], {
          key: 'aura',
          ref: auraRingRef,
          rot: e.rxp90,
        }),
      ]
    : []
  const extraParts = [...(props.isChairHaunted && seated ? HALO_PARTS : []), ...auraPart]

  return (
    <GroupParts gRef={rootRef} pos={[tp[0], 0.36, tp[2]]} parts={extraParts}>
      <primitive object={body} />
      <group ref={tailRef}>
        <primitive object={tail} />
      </group>
      <group ref={armsRef}>
        <primitive object={arms} />
      </group>
      <GhostDetailParts archetype={order.archetype} dARef={dARef} dBRef={dBRef} dCRef={dCRef} />
      {showHtml && seated ? (
        <OrderMedallion
          {...props}
          barColor={patiencePct > 50 ? '#34d399' : lowColor}
          urgent={urgent}
          htmlScale={props.htmlScale ?? 1}
        />
      ) : null}
    </GroupParts>
  )
})
