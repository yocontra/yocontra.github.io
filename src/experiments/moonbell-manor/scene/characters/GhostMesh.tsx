import { useFrame } from '@react-three/fiber'
import React, { type RefObject, useRef } from 'react'
import { DoubleSide, type Group, MathUtils, type Mesh, type Object3D } from 'three'
import type { Vec3 } from '../../../shared/scene/meshParts.tsx'
import { TEA_META } from '../../config/catalog.ts'
import type { TableSlotDef } from '../../config/maps.ts'
import type { ActiveGhostOrder, GhostArchetypeId } from '../../types.ts'
import { env as e, GroupParts, type PartSpec, type Phys } from '../environment/envMaterials.tsx'
import {
  GHOST_BUILDERS_B,
  type GhostGroupNode,
  type GhostVisualDef,
  gn,
} from './GhostArchetypesB.tsx'
import { type GhostArchetypeAssets, getSharedGhostArchetypeGeometries } from './ghostAssets.ts'
import { OrderMedallion } from './OrderMedallion.tsx'

const CANE_PARTS: readonly PartSpec[] = [
  e.cyl([0, -0.24, 0], [0.02, 0.015, 0.88, 8], e.std('#2e1914', 0.08, 0.44, 1)),
  e.sph([0, 0.21, 0], [0.052, 8, 8], { ...e.gold, metalness: 0.85 }),
  e.cyl([0, -0.68, 0], [0.016, 0.014, 0.06, 6], e.gold84),
]
const HOLLOW_PARTS: readonly PartSpec[] = [
  e.con(
    [0, 0.99, -0.35],
    [0.088, 0.2, 10],
    e.velvet('#881337', 0.58, '#fda4af', 0.5),
    [0.32, 0, 0],
  ),
  e.oct([0, 1.02, -0.395], 0.03, e.met('#e6b04c', 0.84, 0.22)),
  e.tor([0, 1.12, 0], [0.2, 0.038, 5, 12], e.std('#c89643', 0.82, 0.26, 1.25), e.rxp90),
]
const VEIL_MAT = e.velvet('#ffffff', 0.56, '#fda4af', {
  sheen: 0.52,
  sheenRoughness: 0.6,
  transparent: true,
  opacity: 0.76,
  depthWrite: false,
  side: DoubleSide,
})
const MIRROR_GLOW = e.glow('#e11d48', '#fb7185', 0.85, {
  roughness: 0.12,
  metalness: 0.32,
  clearcoat: 0.85,
  side: DoubleSide,
})
const MIRROR_PARTS: readonly PartSpec[] = [
  e.tor(undefined, [0.135, 0.022, 5, 14], e.silver),
  e.cyl([0, -0.21, 0], [0.02, 0.015, 0.16, 10], { ...e.silver, roughness: 0.22 }),
  e.cir(undefined, [0.125, 14], MIRROR_GLOW),
  e.cir([0, 0, -0.012], [0.132, 14], e.std('#94a3b8', 0.86, 0.24), [0, Math.PI, 0]),
]
const CANDLES = e
  .ringA(4)
  .map((a, ci) => [Math.cos(a) * 0.42, Math.sin(ci * 2) * 0.03, Math.sin(a) * 0.42] as const)
const TIARA_ROT: Vec3 = [Math.PI / 2.15, 0, Math.PI]
const FLAME_STD = e.glow('#fda4af', '#e11d48', 1.65, 0.28)
const WAX_STD = { color: '#d8ccd2', roughness: 0.55 }
const GOWN_EXTRA: Phys = { emissive: '#881337', emissiveIntensity: 0.14, sheen: 0.62 }

function buildGhostVisual(id: GhostArchetypeId, g: GhostArchetypeAssets): GhostVisualDef {
  const b = GHOST_BUILDERS_B[id]
  if (b) {
    return b(g)
  }
  if (id === 'gentleman') {
    const hatVel = e.velvet('#1f1734', 0.56, '#c4b5fd', 0.55)
    const hat = gn(
      [
        e.g(g.topHatCrown, undefined, hatVel, true),
        e.tor([0, 0.09, 0], [0.2, 0.032, 5, 14], { ...e.gold84, metalness: 0.82 }, e.rxp90),
      ],
      { pos: [0, 0.2, 0], rot: [0.05, 0, -0.1] },
    )
    return {
      tail: ['#3b2d56', '#92400e', 0.74, 0.32],
      bodyGeo: g.phantomCoat,
      bodyMat: e.sheen(g.hollowTex, '#f59e0b'),
      handMat: { color: '#cfc7d8', roughness: 0.52, metalness: 0.0 },
      parts: HOLLOW_PARTS,
      armNodes: [gn(CANE_PARTS, { pos: [0.38, 0.72, -0.36], rot: [0.08, 0, -0.1] })],
      kids: [
        gn(
          [
            e.sph(undefined, [0.23, 14, 10], e.texGlow(g.hollowFace, '#f59e0b', 0.22, 0.5), [
              e.ry90,
              true,
            ]),
            e.g(g.mustache, undefined, { color: '#e2dce8', roughness: 0.56, metalness: 0.0 }),
            e.tor(
              [0.084, 0.01, -0.228],
              [0.065, 0.012, 5, 12],
              { ...e.gold, roughness: 0.2 },
              [0, -0.32, 0],
            ),
          ],
          { ref: 'A', pos: [0, 1.34, 0], kids: [hat] },
        ),
      ],
    }
  }
  return {
    tail: ['#631b3e', '#be123c', 0.72, 0.3, 0.45],
    bodyGeo: g.mourningGown,
    bodyMat: e.sheen(g.mourningTex, '#fda4af', GOWN_EXTRA),
    armNodes: [gn(MIRROR_PARTS, { pos: [0.38, 0.78, -0.38], rot: [0.15, -0.32, -0.15] })],
    parts: [
      e.g(
        g.mourningVeil,
        [0, 0, 0.02],
        { ...VEIL_MAT, map: g.mourningTex, color: undefined },
        true,
      ),
      e.sph([0, 1.3, -0.02], [0.21, 14, 10], e.texGlow(g.mourningFace, '#fb7185', 0.2), [
        e.ry90,
        true,
      ]),
      e.arc([0, 1.46, -0.02], [0.168, 0.018, 5, 14, Math.PI], e.gold, TIARA_ROT),
      e.oct([0, 1.51, -0.185], 0.032, e.glow('#fda4af', '#e11d48', 1.3)),
    ],
    kids: [
      gn(
        CANDLES.flatMap((pos) => [
          e.cyl(pos, [0.026, 0.03, 0.17, 6], WAX_STD),
          e.g(g.candleFlame, [pos[0], pos[1] + 0.085, pos[2]], FLAME_STD),
        ]),
        { ref: 'A', pos: [0, 1.56, 0] },
      ),
    ],
  }
}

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

const HALO_MAT = e.glow('#c084fc', '#a855f7', 1.15, {
  roughness: 0.28,
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
})
const HALO_PARTS = [
  e.tor([0, 0.85, 0], [0.56, 0.018, 6, 28], HALO_MAT, { key: 'halo', rot: e.rxp90 }),
]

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

function spin(o: Object3D | undefined, axis: 'y' | 'z', v: number): void {
  if (o) {
    o.rotation[axis] = v
  }
}

const QUIRK_HANDLERS: Record<GhostArchetypeId, (q: Group, fs: FrameState) => void> = {
  gentleman: (q, { t, excited, bow }) => {
    q.position.y = 1.34 + bow * 0.16 + Math.sin(t * (excited ? 6.8 : 2.8)) * (excited ? 0.1 : 0.045)
    q.rotation.z = bow * 0.22 + Math.sin(t * 1.9) * 0.08
  },
  countess: (q, { t, excited }) => spin(q, 'y', t * (excited ? 2.4 : 1.05)),
  botanist: (q, { t, excited }) => spin(q, 'y', t * (excited ? 2.2 : 0.9)),
  sailor: (q, { t }) => spin(q, 'z', Math.sin(t * 2.1) * 0.14),
  bookworm: (q, { t }) => {
    q.position.y = 0.72 + Math.sin(t * 3.2) * 0.05
    q.rotation.x = 0.42 + Math.sin(t * 2.2) * 0.07
  },
  automaton: (q, { t, excited, urgent }) => {
    let spd = urgent ? 3.5 : 1.6
    if (excited) {
      spd = 4.8
    }
    spin(q.children[0], 'z', t * spd)
    spin(q.children[1], 'z', -t * spd * 1.4)
  },
  musician: (q, { t, excited }) => {
    const spd = excited ? 7.5 : 3.6
    q.position.x = 0.06 + Math.sin(t * spd) * 0.16
    q.rotation.z = -0.35 + Math.cos(t * spd) * 0.12
  },
  chef: (q, { t, excited }) => {
    q.position.y = 0.08 + Math.max(0, Math.sin(t * (excited ? 5.2 : 2.2))) * 0.16
    q.rotation.z = Math.sin(t * 2.4) * 0.08
  },
  vip: (q, { t, excited, bow }) => {
    const flap = Math.sin(t * (excited ? 6.5 : 2.5)) * 0.26 + bow * 0.45 + (excited ? 0.2 : 0)
    spin(q.children[0], 'y', 0.25 + flap)
    spin(q.children[1], 'y', -0.25 - flap)
  },
}

function updateGhostFrame(
  g: Group,
  order: ActiveGhostOrder,
  fs: FrameState,
  [arms, tail, aura, qA, qB]: readonly [
    Group | null,
    Mesh | null,
    Mesh | null,
    Group | null,
    Group | null,
  ],
): void {
  let armRx: number | undefined
  if (order.happyTimer > 0 || order.departTimer > 0) {
    armRx = updateExitMotion(g, order, fs)
  } else if (order.spawnAnim < 1) {
    const raw = Math.min(1, order.spawnAnim)
    armRx =
      order.entranceStyle === 'rift' ? updateRiftSpawn(g, raw, fs) : updateDoorwaySpawn(g, raw, fs)
  } else {
    armRx = updateSeatedIdle(g, order.id, fs)
  }
  if (arms && armRx !== undefined) {
    arms.rotation.x = armRx
  }
  if (tail) {
    tail.rotation.y = Math.sin(fs.t * (order.spawnAnim < 0.85 ? 7.5 : 3.1) + order.id) * 0.26
    tail.rotation.x = (order.spawnAnim < 0.85 ? 0.28 : 0) + Math.cos(fs.t * 2.4 + order.id) * 0.1
  }
  if (aura) {
    aura.rotation.z = fs.t * 2.0
  }
  if (qA) {
    QUIRK_HANDLERS[order.archetype](qA, fs)
  }
  if (qB) {
    qB.rotation.y = -fs.t * (order.archetype === 'musician' ? 1.5 : 1.2)
  }
}

function renderNodes(
  nodes: readonly GhostGroupNode[] | undefined,
  qA: RefObject<Group | null>,
  qB: RefObject<Group | null>,
) {
  const refs = { A: qA, B: qB }
  return nodes?.map((n) => (
    <GroupParts
      key={`${n.ref ?? 'g'}-${n.pos?.join(',') ?? n.rot?.join(',') ?? 'root'}`}
      gRef={n.ref ? refs[n.ref] : undefined}
      pos={n.pos}
      rot={n.rot}
      parts={n.parts}
    >
      {renderNodes(n.kids, qA, qB)}
    </GroupParts>
  ))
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

/** Nine sculptural Victorian apparitions with choreographed entrances and radial order medallions. */
export const GhostGuestMesh = React.memo((props: GhostGuestMeshProps) => {
  const { order, tableSlot, showHtml, seated, patiencePct, isNearby, isHoldingMatch } = props
  const geos = getSharedGhostArchetypeGeometries()
  const rootRef = useRef<Group>(null)
  const auraRingRef = useRef<Mesh>(null)
  const tailRef = useRef<Mesh>(null)
  const quirkRefA = useRef<Group>(null)
  const quirkRefB = useRef<Group>(null)
  const armsRef = useRef<Group>(null)

  const tp = tableSlot.ghostPos
  const yaw = Math.atan2(tableSlot.pos[0] - tp[0], tableSlot.pos[2] - tp[2]) + Math.PI
  const { shortLabel, color } = TEA_META[order.teaType]
  const urgent = patiencePct < 30 && seated
  const [fwdX, fwdZ] = [-Math.sin(yaw), -Math.cos(yaw)]

  useFrame(({ clock }) => {
    const g = rootRef.current
    if (!g) {
      return
    }
    const t = clock.getElapsedTime()
    const excited = isNearby && isHoldingMatch && seated
    const bob = Math.sin(t * (excited ? 6.0 : 2.6) + order.id * 1.3) * (excited ? 0.15 : 0.1)
    const sa = order.spawnAnim
    const bow = sa > 0.78 && sa < 1.0 ? Math.sin(((sa - 0.78) / 0.22) * Math.PI) : 0
    updateGhostFrame(g, order, { tp, fwdX, fwdZ, yaw, t, excited, urgent, bob, bow }, [
      armsRef.current,
      tailRef.current,
      auraRingRef.current,
      quirkRefA.current,
      quirkRefB.current,
    ])
  })

  const v = buildGhostVisual(order.archetype, geos)
  const sleeve = v.armMat ?? v.bodyMat
  const bodyPhys = v.ds === false ? v.bodyMat : { ...v.bodyMat, side: DoubleSide }
  const tailStd = {
    ...e.fade(v.tail[0], v.tail[2]),
    emissive: v.tail[1],
    emissiveIntensity: v.tail[3] ?? 0.34,
    roughness: v.tail[4] ?? 0.5,
  }
  const hands = v.handMat
    ? e.symX(0.36, e.sph([0, 0.72, -0.34], [v.hr ?? 0.058, 8, 6], v.handMat))
    : []
  const lowColor = patiencePct > 25 ? '#fbbf24' : '#f43f5e'
  const auraMat = e.fade(isHoldingMatch ? '#34d399' : '#2dd4bf', 0.85, { side: DoubleSide })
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
      <GroupParts
        parts={[
          e.g(geos.ghostTail, undefined, tailStd, { ref: tailRef }),
          e.g(v.bodyGeo, undefined, bodyPhys, true),
          ...(v.parts ?? []),
        ]}
      >
        <GroupParts
          gRef={armsRef}
          parts={[
            e.g(geos.leftArmTube, undefined, sleeve, true),
            e.g(geos.rightArmTube, undefined, sleeve, true),
            ...hands,
          ]}
        >
          {renderNodes(v.armNodes, quirkRefA, quirkRefB)}
        </GroupParts>
        {renderNodes(v.kids, quirkRefA, quirkRefB)}
      </GroupParts>
      {showHtml && seated ? (
        <OrderMedallion
          {...props}
          offeringShortLabel={shortLabel}
          offeringColor={color}
          barColor={patiencePct > 50 ? '#34d399' : lowColor}
          urgent={urgent}
          htmlScale={props.htmlScale ?? 1}
        />
      ) : null}
    </GroupParts>
  )
})
