import { useFrame } from '@react-three/fiber'
import React, { useRef } from 'react'
import { DoubleSide, type Group, MathUtils, type Mesh } from 'three'
import { TEA_META } from '../../config/catalog.ts'
import type { TableSlotDef } from '../../config/maps.ts'
import type { ActiveGhostOrder, GhostArchetypeId } from '../../types.ts'
import { CountessGhost, GentlemanGhost, type GhostBodyProps } from './GhostArchetypesA.tsx'
import { AutomatonGhost, BotanistGhost } from './GhostArchetypesB.tsx'
import { BookwormGhost, SailorGhost } from './GhostArchetypesMid.tsx'
import { ChefGhost, MusicianGhost } from './GhostArchetypesPerformer.tsx'
import { VipGhost } from './GhostArchetypesVip.tsx'
import { getSharedGhostArchetypeGeometries } from './ghostAssets.ts'
import { OrderMedallion } from './OrderMedallion.tsx'

interface GhostFrameState {
  tablePos: readonly [number, number, number]
  fwdX: number
  fwdZ: number
  baseFacingYaw: number
  t: number
  excited: boolean
  urgent: boolean
  bob: number
  arrivingBow: number
}

function updateRiftSpawn(g: Group, arms: Group | null, raw: number, fs: GhostFrameState): void {
  const { tablePos, fwdX, fwdZ, baseFacingYaw, bob } = fs
  if (raw < 0.24) {
    g.position.set(tablePos[0] - fwdX * 0.95, 0.38, tablePos[2] - fwdZ * 0.95)
    g.rotation.set(0, baseFacingYaw, 0)
    g.scale.set(0.001, 0.001, 0.001)
    return
  }
  if (raw < 0.78) {
    const e = (raw - 0.24) / 0.54
    const ease = 1 - (1 - e) ** 3
    const distBack = (1 - ease) * 0.95
    const emergeScaleXZ = 0.15 + ease * 0.85
    const emergeStretchY = 1.38 - ease * 0.38
    g.position.set(
      tablePos[0] - fwdX * distBack,
      0.38 + Math.sin(e * Math.PI) * 0.18,
      tablePos[2] - fwdZ * distBack,
    )
    g.rotation.set((1 - ease) * 0.22, baseFacingYaw + Math.sin((1 - ease) * Math.PI) * 0.28, 0)
    g.scale.set(emergeScaleXZ, emergeStretchY, emergeScaleXZ)
    if (arms) {
      arms.rotation.x = -0.5 * (1 - ease)
    }
    return
  }
  const f = (raw - 0.78) / 0.22
  const bow = Math.sin(f * Math.PI) * 0.24
  const squash = Math.sin(f * Math.PI) * 0.06
  g.position.set(tablePos[0], 0.36 + bob, tablePos[2])
  g.rotation.set(bow, baseFacingYaw, 0)
  g.scale.set(1 + squash, 1 - squash, 1 + squash)
  if (arms) {
    arms.rotation.x = -0.35 * Math.sin(f * Math.PI)
  }
}

function updateDoorwaySpawn(g: Group, arms: Group | null, raw: number, fs: GhostFrameState): void {
  const { tablePos, baseFacingYaw } = fs
  const moveU = Math.min(1, raw / 0.82)
  const ease = moveU < 0.5 ? 2 * moveU * moveU : 1 - (-2 * moveU + 2) ** 2 / 2
  const p0x = 0
  const p0z = 6.65
  const sideSign = tablePos[0] >= 0 ? 1 : -1
  const ctrlX = sideSign * 2.08
  const ctrlZ = tablePos[2] > 2.0 ? 5.65 : 5.25
  const p2x = tablePos[0]
  const p2z = tablePos[2]

  const inv = 1 - ease
  const gx = inv * inv * p0x + 2 * inv * ease * ctrlX + ease * ease * p2x
  const gz = inv * inv * p0z + 2 * inv * ease * ctrlZ + ease * ease * p2z
  const tx = 2 * inv * (ctrlX - p0x) + 2 * ease * (p2x - ctrlX)
  const tz = 2 * inv * (ctrlZ - p0z) + 2 * ease * (p2z - ctrlZ)
  const travelYaw = Math.atan2(tx, tz) + Math.PI
  const turnBlend = moveU > 0.75 ? (moveU - 0.75) / 0.25 : 0
  const yawDiff =
    MathUtils.euclideanModulo(baseFacingYaw - travelYaw + Math.PI, Math.PI * 2) - Math.PI
  const curYaw = travelYaw + yawDiff * turnBlend
  const strideBob = Math.abs(Math.sin(raw * Math.PI * 5)) * 0.14
  const bankZ = moveU < 0.9 ? -Math.sign(tablePos[0]) * Math.sin(moveU * Math.PI) * 0.16 : 0
  const pitchX = raw > 0.82 ? Math.sin(((raw - 0.82) / 0.18) * Math.PI) * 0.25 : -0.14

  g.position.set(gx, 0.36 + strideBob, gz)
  g.rotation.set(pitchX, curYaw, bankZ)
  g.scale.setScalar(Math.min(1, raw * 4.5))
  if (arms) {
    arms.rotation.x = Math.sin(raw * Math.PI * 5) * 0.22
  }
}

function updateHappyExit(
  g: Group,
  arms: Group | null,
  happyTimer: number,
  fs: GhostFrameState,
): void {
  const u = Math.min(1, 1 - happyTimer / 1.15)
  const lift = u < 0.18 ? -Math.sin((u / 0.18) * Math.PI) * 0.12 : ((u - 0.18) / 0.82) ** 2 * 3.1
  const stretchY = u < 0.18 ? 0.92 : 1 + ((u - 0.18) / 0.82) * 0.55
  const shrinkXZ = Math.max(0.04, 1 - u ** 1.8)
  g.position.set(fs.tablePos[0], 0.4 + lift, fs.tablePos[2])
  g.rotation.set(0, fs.baseFacingYaw + u * Math.PI * 3.0, 0)
  g.scale.set(shrinkXZ, shrinkXZ * stretchY, shrinkXZ)
  if (arms) {
    arms.rotation.x = -0.85
  }
}

function updateDepartExit(
  g: Group,
  arms: Group | null,
  departTimer: number,
  fs: GhostFrameState,
): void {
  const u = Math.min(1, 1 - departTimer / 0.85)
  const sink = u < 0.25 ? 0.14 * Math.sin((u / 0.25) * Math.PI) : -(((u - 0.25) / 0.75) ** 2) * 1.6
  const shrink = Math.max(0.04, 1 - Math.max(0, (u - 0.2) / 0.8) ** 1.6)
  const shakeX = u < 0.35 ? Math.sin(fs.t * 42) * 0.08 : 0
  g.position.set(fs.tablePos[0] + shakeX, 0.38 + sink, fs.tablePos[2])
  g.rotation.set(
    u < 0.25 ? -0.25 : 0.15,
    fs.baseFacingYaw - u * Math.PI * 2.5,
    Math.sin(fs.t * 24) * 0.12,
  )
  g.scale.set(shrink, shrink * (1 + u * 0.35), shrink)
  if (arms) {
    arms.rotation.x = -0.45 + Math.sin(fs.t * 22) * 0.2
  }
}

function updateSeatedIdle(
  g: Group,
  arms: Group | null,
  orderId: number,
  fs: GhostFrameState,
): void {
  const { tablePos, baseFacingYaw, t, excited, urgent, bob } = fs
  const shiverX = urgent ? Math.sin(t * 26 + orderId) * 0.045 : 0
  const swayZ = urgent ? Math.sin(t * 14 + orderId) * 0.06 : Math.sin(t * 1.5 + orderId) * 0.025
  g.position.set(tablePos[0] + shiverX, 0.36 + bob, tablePos[2])
  g.rotation.set(excited ? 0.08 : 0, baseFacingYaw + Math.sin(t * 1.2 + orderId) * 0.12, swayZ)
  const pulse = excited ? 1.07 : 1.0
  g.scale.set(pulse, pulse, pulse)
  if (!arms) {
    return
  }
  if (excited) {
    arms.rotation.x = -0.34 + Math.sin(t * 11) * 0.14
  } else if (urgent) {
    arms.rotation.x = -0.2 + Math.sin(t * 14) * 0.12
  } else {
    arms.rotation.x = Math.sin(t * 2.2) * 0.06
  }
}

function updateGhostTransform(
  g: Group,
  arms: Group | null,
  order: ActiveGhostOrder,
  fs: GhostFrameState,
): void {
  if (order.happyTimer > 0) {
    updateHappyExit(g, arms, order.happyTimer, fs)
    return
  }
  if (order.departTimer > 0) {
    updateDepartExit(g, arms, order.departTimer, fs)
    return
  }
  if (order.spawnAnim < 1) {
    const raw = Math.min(1, order.spawnAnim)
    if (order.entranceStyle === 'rift') {
      updateRiftSpawn(g, arms, raw, fs)
    } else {
      updateDoorwaySpawn(g, arms, raw, fs)
    }
    return
  }
  updateSeatedIdle(g, arms, order.id, fs)
}

const QUIRK_HANDLERS: Record<GhostArchetypeId, (q: Group, fs: GhostFrameState) => void> = {
  gentleman(q, fs) {
    q.position.y =
      1.34 +
      fs.arrivingBow * 0.16 +
      Math.sin(fs.t * (fs.excited ? 6.8 : 2.8)) * (fs.excited ? 0.1 : 0.045)
    q.rotation.z = fs.arrivingBow * 0.22 + Math.sin(fs.t * 1.9) * 0.08
  },
  countess(q, fs) {
    q.rotation.y = fs.t * (fs.excited ? 2.4 : 1.05)
  },
  sailor(q, fs) {
    q.rotation.z = Math.sin(fs.t * 2.1) * 0.14
  },
  bookworm(q, fs) {
    q.position.y = 0.72 + Math.sin(fs.t * 3.2) * 0.05
    q.rotation.x = 0.42 + Math.sin(fs.t * 2.2) * 0.07
  },
  automaton(q, fs) {
    let gearSpeed = 1.6
    if (fs.excited) {
      gearSpeed = 4.8
    } else if (fs.urgent) {
      gearSpeed = 3.5
    }
    if (q.children[0]) {
      q.children[0].rotation.z = fs.t * gearSpeed
    }
    if (q.children[1]) {
      q.children[1].rotation.z = -fs.t * gearSpeed * 1.4
    }
  },
  botanist(q, fs) {
    q.rotation.y = fs.t * (fs.excited ? 2.2 : 0.9)
  },
  musician(q, fs) {
    const bowSpeed = fs.excited ? 7.5 : 3.6
    q.position.x = 0.06 + Math.sin(fs.t * bowSpeed) * 0.16
    q.rotation.z = -0.35 + Math.cos(fs.t * bowSpeed) * 0.12
  },
  chef(q, fs) {
    const peek = 0.08 + Math.max(0, Math.sin(fs.t * (fs.excited ? 5.2 : 2.2))) * 0.16
    q.position.y = peek
    q.rotation.z = Math.sin(fs.t * 2.4) * 0.08
  },
  vip(q, fs) {
    const wingBoost = fs.arrivingBow * 0.45 + (fs.excited ? 0.2 : 0)
    const flap = Math.sin(fs.t * (fs.excited ? 6.5 : 2.5)) * 0.26
    if (q.children[0]) {
      q.children[0].rotation.y = 0.25 + flap + wingBoost
    }
    if (q.children[1]) {
      q.children[1].rotation.y = -0.25 - flap - wingBoost
    }
  },
}

function updateGhostAppendages(
  order: ActiveGhostOrder,
  fs: GhostFrameState,
  tail: Mesh | null,
  auraRing: Mesh | null,
): void {
  if (tail) {
    const tailFreq = order.spawnAnim < 0.85 ? 7.5 : 3.1
    tail.rotation.y = Math.sin(fs.t * tailFreq + order.id) * 0.26
    tail.rotation.x = (order.spawnAnim < 0.85 ? 0.28 : 0) + Math.cos(fs.t * 2.4 + order.id) * 0.1
  }
  if (auraRing) {
    auraRing.rotation.z = fs.t * 2.0
  }
}

function updateGhostQuirks(
  archetype: GhostArchetypeId,
  fs: GhostFrameState,
  quirkA: Group | null,
  quirkB: Group | null,
): void {
  if (quirkA) {
    QUIRK_HANDLERS[archetype](quirkA, fs)
  }
  if (quirkB) {
    quirkB.rotation.y = -fs.t * (archetype === 'musician' ? 1.5 : 1.2)
  }
}

const ARCHETYPE_COMPONENTS: Record<GhostArchetypeId, React.ComponentType<GhostBodyProps>> = {
  gentleman: GentlemanGhost,
  countess: CountessGhost,
  sailor: SailorGhost,
  bookworm: BookwormGhost,
  automaton: AutomatonGhost,
  botanist: BotanistGhost,
  musician: MusicianGhost,
  chef: ChefGhost,
  vip: VipGhost,
}

function getPatienceBarColor(patiencePct: number): string {
  if (patiencePct > 50) {
    return '#34d399'
  }
  if (patiencePct > 25) {
    return '#fbbf24'
  }
  return '#f43f5e'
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
  htmlScale?: number
  key?: React.Key
}

function GhostGuestMeshInner({
  order,
  tableSlot,
  showHtml,
  seated,
  patiencePct,
  firstDelivered,
  secondDelivered,
  isNearby,
  isHoldingMatch,
  needsBellPing,
  isChairHaunted,
  htmlScale = 1,
}: GhostGuestMeshProps) {
  const geos = getSharedGhostArchetypeGeometries()
  const rootRef = useRef<Group>(null)
  const auraRingRef = useRef<Mesh>(null)
  const tailRef = useRef<Mesh>(null)
  const quirkRefA = useRef<Group>(null)
  const quirkRefB = useRef<Group>(null)
  const armsRef = useRef<Group>(null)

  const tablePos = tableSlot.ghostPos
  const baseFacingYaw =
    Math.atan2(tableSlot.pos[0] - tablePos[0], tableSlot.pos[2] - tablePos[2]) + Math.PI
  const offeringMeta = TEA_META[order.teaType]
  const urgent = patiencePct < 30 && seated
  const fwdX = -Math.sin(baseFacingYaw)
  const fwdZ = -Math.cos(baseFacingYaw)

  const frameStateRef = useRef<GhostFrameState>({
    tablePos,
    fwdX,
    fwdZ,
    baseFacingYaw,
    t: 0,
    excited: false,
    urgent: false,
    bob: 0,
    arrivingBow: 0,
  })

  useFrame(({ clock }) => {
    const g = rootRef.current
    if (!g) {
      return
    }
    const t = clock.getElapsedTime()
    const excited = isNearby && isHoldingMatch && seated
    const bobSpeed = excited ? 6.0 : 2.6
    const bobAmp = excited ? 0.15 : 0.1
    const fs = frameStateRef.current
    fs.tablePos = tablePos
    fs.fwdX = fwdX
    fs.fwdZ = fwdZ
    fs.baseFacingYaw = baseFacingYaw
    fs.t = t
    fs.excited = excited
    fs.urgent = urgent
    fs.bob = Math.sin(t * bobSpeed + order.id * 1.3) * bobAmp
    fs.arrivingBow =
      order.spawnAnim > 0.78 && order.spawnAnim < 1.0
        ? Math.sin(((order.spawnAnim - 0.78) / 0.22) * Math.PI)
        : 0

    updateGhostTransform(g, armsRef.current, order, fs)
    updateGhostAppendages(order, fs, tailRef.current, auraRingRef.current)
    updateGhostQuirks(order.archetype, fs, quirkRefA.current, quirkRefB.current)
  })

  const barColor = getPatienceBarColor(patiencePct)
  const GhostBody = ARCHETYPE_COMPONENTS[order.archetype]

  return (
    <group ref={rootRef} position={[tablePos[0], 0.36, tablePos[2]]}>
      <GhostBody
        geos={geos}
        tailRef={tailRef}
        armsRef={armsRef}
        quirkRefA={quirkRefA}
        quirkRefB={quirkRefB}
      />

      {isChairHaunted && seated ? (
        <mesh position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.56, 0.018, 6, 28]} />
          <meshStandardMaterial
            color="#c084fc"
            emissive="#a855f7"
            emissiveIntensity={1.15}
            roughness={0.28}
            transparent
            opacity={0.72}
            depthWrite={false}
          />
        </mesh>
      ) : null}

      {isNearby && seated && (isHoldingMatch || needsBellPing) ? (
        <mesh ref={auraRingRef} position={[0, -0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.62, 0.82, 28]} />
          <meshBasicMaterial
            color={isHoldingMatch ? '#34d399' : '#2dd4bf'}
            transparent
            opacity={0.85}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ) : null}

      {showHtml && seated ? (
        <OrderMedallion
          order={order}
          offeringShortLabel={offeringMeta.shortLabel}
          offeringColor={offeringMeta.color}
          patiencePct={patiencePct}
          barColor={barColor}
          urgent={urgent}
          firstDelivered={firstDelivered}
          secondDelivered={secondDelivered}
          isNearby={isNearby}
          isHoldingMatch={isHoldingMatch}
          htmlScale={htmlScale}
        />
      ) : null}
    </group>
  )
}

/**
 * Nine sculptural Victorian haunted-manor apparitions (authored facing -Z) with
 * calibrated PBR velvet/metal/porcelain materials, zero-clipping hoods & props,
 * choreographed rift/doorway entrances, and ornate radial order medallions.
 */
export const GhostGuestMesh = React.memo(GhostGuestMeshInner)
