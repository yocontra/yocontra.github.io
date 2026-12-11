import { useFrame } from '@react-three/fiber'
import { type RefObject, useRef } from 'react'
import type { Group, Mesh } from 'three'
import type { CaretakerActionAnim } from '../../types.ts'
import { env as e, GroupParts } from '../environment/envMaterials.tsx'
import {
  InnkeeperArm,
  InnkeeperGothicLantern,
  InnkeeperHead,
  InnkeeperLegs,
  InnkeeperTorsoDetails,
  useInnkeeperAssets,
} from './InnkeeperParts.tsx'

export interface InnkeeperCharacterProps {
  state: 'idle' | 'walk' | 'run'
  isHolding: boolean
  isDashing: boolean
  feverActive?: boolean
  actionAnimRef?: RefObject<CaretakerActionAnim>
}

const HAND_BELL_PARTS = [
  e.cyl([0, -0.04, 0], [0.022, 0.022, 0.1, 6], { color: '#46281f', roughness: 0.55 }),
  e.con(
    [0, -0.14, 0],
    [0.095, 0.15, 10],
    e.glow('#f5b841', '#2dd4bf', 0.65, { metalness: 0.84, roughness: 0.22, envMapIntensity: 1.3 }),
    [Math.PI, 0, 0],
  ),
]
const lerpTo = (cur: number, dst: number, k: number) => cur + (dst - cur) * k
const ACT_POSE: Record<CaretakerActionAnim['kind'], readonly [number, number, number]> = {
  none: [0, 0, 0],
  serve: [-0.24, -0.18, 0],
  brew: [-0.16, 0.22, 0],
  bell: [0.12, 0, 0.05],
  calm: [-0.2, 0, 0.08],
}
const NONE_ACT = { actKind: 'none' as const, actU: 0, actEnv: 0 }

function advanceAction(ref: RefObject<CaretakerActionAnim> | undefined, dt: number) {
  const cur = ref?.current
  if (!cur || cur.kind === 'none') {
    return NONE_ACT
  }
  cur.time += dt
  if (cur.time >= cur.duration) {
    ;[cur.kind, cur.time] = ['none', 0]
    return NONE_ACT
  }
  const actU = Math.min(1, cur.time / Math.max(0.05, cur.duration))
  return { actKind: cur.kind, actU, actEnv: Math.sin(actU * Math.PI) }
}

type MotionState = ReturnType<typeof advanceAction> & {
  state: 'idle' | 'walk' | 'run'
  t: number
  freq: number
  isMoving: boolean
  isDashing: boolean
  isHolding: boolean
  legSwing: number
}

function updateArms(rightArm: Group | null, leftArm: Group | null, m: MotionState): void {
  const { t, isMoving, isHolding, legSwing, actKind, actU, actEnv } = m
  const baseRx = isHolding ? 0.62 : 0.58 + (isMoving ? -legSwing * 0.24 : Math.sin(t * 2.2) * 0.05)
  const moveLx = isMoving ? legSwing * 0.52 : Math.sin(t * 2.1 + 1) * 0.05
  const baseLx = isHolding ? 0.92 : moveLx
  const calmLift = actU < 0.4
  if (rightArm) {
    const rx: Record<CaretakerActionAnim['kind'], number> = {
      none: baseRx,
      serve: baseRx,
      brew: 1.05 * actEnv + 0.45 * (1 - actEnv),
      calm: calmLift ? 1.55 : 0.25,
      bell: 0.85,
    }
    rightArm.rotation.x = lerpTo(rightArm.rotation.x, rx[actKind], 0.28)
    rightArm.rotation.z = lerpTo(rightArm.rotation.z, actKind === 'calm' ? -actEnv * 0.22 : 0, 0.25)
  }
  if (leftArm) {
    const lPose: Record<CaretakerActionAnim['kind'], readonly [number, number]> = {
      none: [baseLx, 0],
      bell: [2.35, Math.sin(actU * Math.PI * 6) * 0.38],
      brew: [1.25 + Math.sin(actU * Math.PI * 2) * 0.32, 0],
      serve: [1.45 * actEnv + 0.6 * (1 - actEnv), 0.2 * actEnv],
      calm: [calmLift ? 1.9 : 0.3, actEnv * 0.28],
    }
    const [lx, lz] = lPose[actKind]
    leftArm.rotation.x = lerpTo(leftArm.rotation.x, lx, 0.32)
    leftArm.rotation.z = lerpTo(leftArm.rotation.z, lz, 0.32)
  }
}

function updateRoot(root: Group | null, m: MotionState): void {
  if (!root) {
    return
  }
  const { t, freq, isMoving, isDashing, state, actKind, actU, actEnv } = m
  let lean = isMoving ? -0.06 : 0
  if (isDashing) {
    lean = -0.27
  } else if (state === 'run') {
    lean = -0.13
  }
  const [leanMod, , hopScale] = ACT_POSE[actKind]
  const bounce = isMoving
    ? Math.abs(Math.sin(t * freq)) * (isDashing ? 0.085 : 0.052)
    : Math.sin(t * 2.2) * 0.014
  root.position.y = bounce + actEnv * hopScale
  root.rotation.x = lerpTo(root.rotation.x, lean + leanMod * actEnv, 0.22)
  const ds = isDashing ? 0.06 : 0
  const cs = actKind === 'calm' && actU > 0.55 ? (1 - actU) * 0.12 : 0
  root.scale.set(1 - ds * 0.5 + cs, 1 + ds - cs, 1 + ds * 0.6 + cs)
}

function updateHeadTorso(
  [torso, head, hat]: readonly [Group | null, Group | null, Group | null],
  m: MotionState,
): void {
  const { t, freq, isMoving, isDashing, actKind, actU, actEnv } = m
  if (torso) {
    const [, yawAdd] = ACT_POSE[actKind]
    const sway = isMoving ? Math.sin(t * freq) * 0.085 : Math.sin(t * 1.4) * 0.02
    const bellYaw = actKind === 'bell' ? Math.sin(actU * Math.PI * 4) * 0.18 : 0
    torso.rotation.y = lerpTo(torso.rotation.y, sway + yawAdd * actEnv + bellYaw, 0.24)
    const br = 1 + Math.sin(t * 2.5) * 0.015
    torso.scale.set(br, 1, br)
  }
  if (head) {
    head.rotation.z = isMoving ? Math.sin(t * freq * 0.5) * 0.045 : Math.sin(t * 1.8) * 0.025
    head.rotation.x = (isDashing ? 0.18 : 0) + (actKind === 'bell' ? -actEnv * 0.16 : 0)
    const idleLook = Math.sin(t * 0.9) * Math.max(0, Math.sin(t * 0.35)) * 0.32
    head.rotation.y = lerpTo(head.rotation.y, isMoving || actKind !== 'none' ? 0 : idleLook, 0.1)
  }
  if (hat) {
    const bob = isMoving ? Math.sin(t * freq - 0.5) * 0.045 : 0
    hat.rotation.x = -0.05 + bob + (isDashing ? 0.09 : 0)
    hat.rotation.z = -0.04 + (actKind === 'bell' ? Math.sin(actU * Math.PI * 5) * 0.1 : 0)
  }
}

function updateAppendages(
  cape: Mesh | null,
  [lLeg, rLeg]: readonly [Group | null, Group | null],
  [hipBell, handBell, lantern]: readonly [Mesh | null, Group | null, Group | null],
  m: MotionState,
): void {
  const { t, freq, isMoving, isDashing, legSwing, actKind, actU, actEnv } = m
  if (cape) {
    const baseLift = isMoving ? 0.08 : 0.015
    const lift = isDashing ? 0.18 : baseLift
    const target = lift + actEnv * 0.08 + (isMoving ? Math.sin(t * freq) * 0.04 : 0)
    cape.rotation.x = lerpTo(cape.rotation.x, target, 0.2)
  }
  if (lLeg) {
    lLeg.rotation.x = legSwing
  }
  if (rLeg) {
    rLeg.rotation.x = -legSwing
  }
  const ringing = actKind === 'bell'
  if (hipBell) {
    hipBell.visible = !ringing
  }
  if (handBell) {
    handBell.visible = ringing
    if (ringing) {
      handBell.rotation.z = Math.sin(actU * Math.PI * 6) * 0.48
    }
  }
  if (lantern) {
    const calmSwing = actKind === 'calm' ? Math.sin(actU * Math.PI * 4) * 0.35 : 0
    lantern.rotation.z = Math.sin(t * 4.2) * 0.09 + calmSwing
    lantern.rotation.x = (isMoving ? 0.22 : 0) + (isDashing ? 0.35 : 0) + Math.cos(t * 3.6) * 0.07
  }
}

/** Showcase stylized Victorian Moonbell Manor Caretaker (authored facing -Z, boot soles at Y = 0). */
export function InnkeeperCharacter(props: InnkeeperCharacterProps) {
  const { state, isHolding, isDashing, feverActive = false, actionAnimRef } = props
  const rootRef = useRef<Group>(null)
  const torsoRef = useRef<Group>(null)
  const headRef = useRef<Group>(null)
  const hatRef = useRef<Group>(null)
  const capeRef = useRef<Mesh>(null)
  const leftLegRef = useRef<Group>(null)
  const rightLegRef = useRef<Group>(null)
  const leftArmRef = useRef<Group>(null)
  const rightArmRef = useRef<Group>(null)
  const lanternSwingRef = useRef<Group>(null)
  const hipBellRef = useRef<Mesh>(null)
  const handBellRef = useRef<Group>(null)
  const assets = useInnkeeperAssets()

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const isMoving = state !== 'idle'
    const fast = state === 'run' || isDashing
    const freq = fast ? 11.5 : 8.2
    const legSwing = isMoving ? Math.sin(t * freq) * (fast ? 0.66 : 0.46) : 0
    const act = advanceAction(actionAnimRef, Math.min(delta, 0.05))
    const m: MotionState = { state, t, freq, isMoving, isDashing, isHolding, legSwing, ...act }
    updateRoot(rootRef.current, m)
    updateHeadTorso([torsoRef.current, headRef.current, hatRef.current], m)
    updateArms(rightArmRef.current, leftArmRef.current, m)
    const p3 = [hipBellRef.current, handBellRef.current, lanternSwingRef.current] as const
    updateAppendages(capeRef.current, [leftLegRef.current, rightLegRef.current], p3, m)
  })

  return (
    <group ref={rootRef}>
      <InnkeeperLegs leftLegRef={leftLegRef} rightLegRef={rightLegRef} />
      <group ref={torsoRef} position={[0, 0.44, 0]}>
        <InnkeeperTorsoDetails assets={assets} capeRef={capeRef} hipBellRef={hipBellRef} />
        <InnkeeperArm armRef={leftArmRef} x={-0.29} assets={assets}>
          <GroupParts
            gRef={handBellRef}
            visible={false}
            pos={[0, -0.44, -0.04]}
            parts={HAND_BELL_PARTS}
          />
        </InnkeeperArm>
        <InnkeeperArm armRef={rightArmRef} x={0.29} assets={assets}>
          <InnkeeperGothicLantern
            lanternSwingRef={lanternSwingRef}
            flameGeo={assets.flameGeo}
            feverActive={feverActive}
          />
        </InnkeeperArm>
        <InnkeeperHead assets={assets} headRef={headRef} hatRef={hatRef} />
      </group>
    </group>
  )
}
