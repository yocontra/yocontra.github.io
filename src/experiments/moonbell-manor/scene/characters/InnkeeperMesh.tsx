import { useFrame } from '@react-three/fiber'
import { type RefObject, useRef } from 'react'
import type { Group, Mesh } from 'three'
import type { CaretakerActionAnim } from '../../types.ts'
import {
  InnkeeperGothicLantern,
  InnkeeperHead,
  InnkeeperLegs,
  InnkeeperTorsoDetails,
} from './InnkeeperParts.tsx'
import { useInnkeeperAssets } from './innkeeperAssets.ts'

export interface InnkeeperCharacterProps {
  state: 'idle' | 'walk' | 'run'
  isHolding: boolean
  isDashing: boolean
  feverActive?: boolean
  actionAnimRef?: RefObject<CaretakerActionAnim>
}

interface CaretakerMotionState {
  state: 'idle' | 'walk' | 'run'
  t: number
  freq: number
  isMoving: boolean
  isDashing: boolean
  isHolding: boolean
  legSwing: number
  actKind: CaretakerActionAnim['kind']
  actU: number
  actEnv: number
}

function advanceCaretakerAction(
  actionAnimRef: RefObject<CaretakerActionAnim> | undefined,
  dt: number,
): { actKind: CaretakerActionAnim['kind']; actU: number; actEnv: number } {
  if (!actionAnimRef || actionAnimRef.current.kind === 'none') {
    return { actKind: 'none', actU: 0, actEnv: 0 }
  }
  actionAnimRef.current.time += dt
  if (actionAnimRef.current.time >= actionAnimRef.current.duration) {
    actionAnimRef.current.kind = 'none'
    actionAnimRef.current.time = 0
    return { actKind: 'none', actU: 0, actEnv: 0 }
  }
  const actKind = actionAnimRef.current.kind
  const actU = Math.min(
    1,
    actionAnimRef.current.time / Math.max(0.05, actionAnimRef.current.duration),
  )
  return { actKind, actU, actEnv: Math.sin(actU * Math.PI) }
}

function computeTargetLean(state: 'idle' | 'walk' | 'run', motion: CaretakerMotionState): number {
  let lean = 0
  if (motion.isDashing) {
    lean = -0.27
  } else if (state === 'run') {
    lean = -0.13
  } else if (motion.isMoving) {
    lean = -0.06
  }
  if (motion.actKind === 'serve') {
    lean -= motion.actEnv * 0.24
  }
  if (motion.actKind === 'brew') {
    lean -= motion.actEnv * 0.16
  }
  if (motion.actKind === 'bell') {
    lean += motion.actEnv * 0.12
  }
  if (motion.actKind === 'calm') {
    lean -= Math.sin(motion.actU * Math.PI) * 0.2
  }
  return lean
}

function updateRightArm(rightArm: Group, motion: CaretakerMotionState): void {
  const { t, isMoving, isHolding, legSwing, actKind, actU, actEnv } = motion
  let targetRx = 0.58 + (isMoving ? -legSwing * 0.24 : Math.sin(t * 2.2) * 0.05)
  if (isHolding) {
    targetRx = 0.62
  }
  let targetRz = 0
  if (actKind === 'brew') {
    targetRx = 1.05 * actEnv + 0.45 * (1 - actEnv)
  } else if (actKind === 'calm') {
    targetRx = actU < 0.4 ? 1.55 : 0.25
    targetRz = -actEnv * 0.22
  } else if (actKind === 'bell') {
    targetRx = 0.85
  }
  rightArm.rotation.x += (targetRx - rightArm.rotation.x) * 0.28
  rightArm.rotation.z += (targetRz - rightArm.rotation.z) * 0.25
}

function updateLeftArm(leftArm: Group, motion: CaretakerMotionState): void {
  const { t, isMoving, isHolding, legSwing, actKind, actU, actEnv } = motion
  let targetLx = Math.sin(t * 2.1 + 1) * 0.05
  if (isHolding) {
    targetLx = 0.92
  } else if (isMoving) {
    targetLx = legSwing * 0.52
  }
  let targetLz = 0
  if (actKind === 'bell') {
    targetLx = 2.35
    targetLz = Math.sin(actU * Math.PI * 6) * 0.38
  } else if (actKind === 'brew') {
    targetLx = 1.25 + Math.sin(actU * Math.PI * 2) * 0.32
  } else if (actKind === 'serve') {
    targetLx = 1.45 * actEnv + 0.6 * (1 - actEnv)
    targetLz = 0.2 * actEnv
  } else if (actKind === 'calm') {
    targetLx = actU < 0.4 ? 1.9 : 0.3
    targetLz = actEnv * 0.28
  }
  leftArm.rotation.x += (targetLx - leftArm.rotation.x) * 0.32
  leftArm.rotation.z += (targetLz - leftArm.rotation.z) * 0.32
}

function updateArmsAndLantern(
  rightArm: Group | null,
  leftArm: Group | null,
  lantern: Group | null,
  motion: CaretakerMotionState,
): void {
  if (rightArm) {
    updateRightArm(rightArm, motion)
  }
  if (leftArm) {
    updateLeftArm(leftArm, motion)
  }
  if (lantern) {
    const { t, isMoving, isDashing, actKind, actU } = motion
    lantern.rotation.z =
      Math.sin(t * 4.2) * 0.09 + (actKind === 'calm' ? Math.sin(actU * Math.PI * 4) * 0.35 : 0)
    lantern.rotation.x = (isMoving ? 0.22 : 0) + (isDashing ? 0.35 : 0) + Math.cos(t * 3.6) * 0.07
  }
}

function updateTorsoMotion(torso: Group | null, motion: CaretakerMotionState): void {
  if (!torso) {
    return
  }
  const { t, freq, isMoving, actKind, actU, actEnv } = motion
  let targetYaw = isMoving ? Math.sin(t * freq) * 0.085 : Math.sin(t * 1.4) * 0.02
  if (actKind === 'bell') {
    targetYaw += Math.sin(actU * Math.PI * 4) * 0.18
  } else if (actKind === 'brew') {
    targetYaw += actEnv * 0.22
  } else if (actKind === 'serve') {
    targetYaw -= actEnv * 0.18
  }
  torso.rotation.y += (targetYaw - torso.rotation.y) * 0.24
  const breath = 1 + Math.sin(t * 2.5) * 0.015
  torso.scale.set(breath, 1, breath)
}

function updateHeadAndHatMotion(
  head: Group | null,
  hat: Group | null,
  motion: CaretakerMotionState,
): void {
  const { t, freq, isMoving, isDashing, actKind, actU, actEnv } = motion
  if (head) {
    const idleLookY =
      !isMoving && actKind === 'none'
        ? Math.sin(t * 0.9) * Math.max(0, Math.sin(t * 0.35)) * 0.32
        : 0
    head.rotation.y += (idleLookY - head.rotation.y) * 0.1
    head.rotation.z = isMoving ? Math.sin(t * freq * 0.5) * 0.045 : Math.sin(t * 1.8) * 0.025
    head.rotation.x = (isDashing ? 0.18 : 0) + (actKind === 'bell' ? -actEnv * 0.16 : 0)
  }

  if (hat) {
    const hatBob = isMoving ? Math.sin(t * freq - 0.5) * 0.045 : 0
    hat.rotation.x = -0.05 + hatBob + (isDashing ? 0.09 : 0)
    hat.rotation.z = -0.04 + (actKind === 'bell' ? Math.sin(actU * Math.PI * 5) * 0.1 : 0)
  }
}

function updateRootAndBells(
  root: Group | null,
  hipBell: Mesh | null,
  handBell: Group | null,
  motion: CaretakerMotionState,
): void {
  const { state, t, freq, isMoving, isDashing, actKind, actU } = motion
  const ringingBell = actKind === 'bell'
  if (hipBell) {
    hipBell.visible = !ringingBell
  }
  if (handBell) {
    handBell.visible = ringingBell
    if (ringingBell) {
      handBell.rotation.z = Math.sin(actU * Math.PI * 6) * 0.48
    }
  }
  if (!root) {
    return
  }
  const bounce = isMoving
    ? Math.abs(Math.sin(t * freq)) * (isDashing ? 0.085 : 0.052)
    : Math.sin(t * 2.2) * 0.014
  const actionHop =
    actKind === 'calm' || actKind === 'bell'
      ? Math.sin(actU * Math.PI) * (actKind === 'calm' ? 0.08 : 0.05)
      : 0
  root.position.y = bounce + actionHop

  const targetLean = computeTargetLean(state, motion)
  root.rotation.x += (targetLean - root.rotation.x) * 0.22

  const dashStretch = isDashing ? 0.06 : 0
  const calmSquash = actKind === 'calm' && actU > 0.55 ? (1 - actU) * 0.12 : 0
  root.scale.set(
    1 - dashStretch * 0.5 + calmSquash,
    1 + dashStretch - calmSquash,
    1 + dashStretch * 0.6 + calmSquash,
  )
}

function updateCapeAndLegs(
  cape: Mesh | null,
  leftLeg: Group | null,
  rightLeg: Group | null,
  motion: CaretakerMotionState,
): void {
  const { t, freq, isMoving, isDashing, legSwing, actEnv } = motion
  if (cape) {
    let baseLift = 0.015
    if (isDashing) {
      baseLift = 0.18
    } else if (isMoving) {
      baseLift = 0.08
    }
    const capeLift = baseLift + actEnv * 0.08 + (isMoving ? Math.sin(t * freq) * 0.04 : 0)
    cape.rotation.x += (capeLift - cape.rotation.x) * 0.2
  }
  if (leftLeg) {
    leftLeg.rotation.x = legSwing
  }
  if (rightLeg) {
    rightLeg.rotation.x = -legSwing
  }
}

/**
 * Showcase stylized Victorian Moonbell Manor Caretaker (authored facing -Z, boot soles at Y = 0).
 * Features full-body imperative gesture animations (bell ring, ritual conjure, serving flourish bow,
 * poltergeist ward slam, aerodynamic dash) plus breathing, curious idle glances & hat secondary motion.
 */
export function InnkeeperCharacter({
  state,
  isHolding,
  isDashing,
  feverActive = false,
  actionAnimRef,
}: InnkeeperCharacterProps) {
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

  const motionRef = useRef<CaretakerMotionState>({
    state: 'idle',
    t: 0,
    freq: 8.2,
    isMoving: false,
    isDashing: false,
    isHolding: false,
    legSwing: 0,
    actKind: 'none',
    actU: 0,
    actEnv: 0,
  })

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    const isMoving = state !== 'idle'
    const freq = state === 'run' || isDashing ? 11.5 : 8.2
    const amp = state === 'run' || isDashing ? 0.66 : 0.46

    const { actKind, actU, actEnv } = advanceCaretakerAction(actionAnimRef, dt)
    const legSwing = isMoving ? Math.sin(t * freq) * amp : 0
    const motion = motionRef.current
    motion.state = state
    motion.t = t
    motion.freq = freq
    motion.isMoving = isMoving
    motion.isDashing = isDashing
    motion.isHolding = isHolding
    motion.legSwing = legSwing
    motion.actKind = actKind
    motion.actU = actU
    motion.actEnv = actEnv

    updateRootAndBells(rootRef.current, hipBellRef.current, handBellRef.current, motion)
    updateTorsoMotion(torsoRef.current, motion)
    updateHeadAndHatMotion(headRef.current, hatRef.current, motion)
    updateCapeAndLegs(capeRef.current, leftLegRef.current, rightLegRef.current, motion)
    updateArmsAndLantern(rightArmRef.current, leftArmRef.current, lanternSwingRef.current, motion)
  })

  return (
    <group ref={rootRef}>
      <InnkeeperLegs leftLegRef={leftLegRef} rightLegRef={rightLegRef} />

      <group ref={torsoRef} position={[0, 0.44, 0]}>
        <InnkeeperTorsoDetails assets={assets} capeRef={capeRef} hipBellRef={hipBellRef} />

        <group ref={leftArmRef} position={[-0.29, 0.77, 0]}>
          <mesh geometry={assets.sleeveGeo} castShadow>
            <meshPhysicalMaterial
              map={assets.coatTex}
              roughness={0.74}
              metalness={0.04}
              sheen={0.58}
              sheenRoughness={0.62}
              sheenColor="#b99cff"
            />
          </mesh>
          <mesh position={[0, -0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.082, 0.02, 4, 8]} />
            <meshStandardMaterial
              color="#d49b38"
              metalness={0.8}
              roughness={0.26}
              envMapIntensity={1.25}
            />
          </mesh>
          <mesh position={[0, -0.37, 0]}>
            <sphereGeometry args={[0.062, 7, 6]} />
            <meshStandardMaterial color="#34212d" roughness={0.54} metalness={0.06} />
          </mesh>
          <group ref={handBellRef} visible={false} position={[0, -0.44, -0.04]}>
            <mesh position={[0, -0.04, 0]}>
              <cylinderGeometry args={[0.022, 0.022, 0.1, 6]} />
              <meshStandardMaterial color="#46281f" roughness={0.55} />
            </mesh>
            <mesh position={[0, -0.14, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.095, 0.15, 10]} />
              <meshStandardMaterial
                color="#f5b841"
                emissive="#2dd4bf"
                emissiveIntensity={0.65}
                metalness={0.84}
                roughness={0.22}
                envMapIntensity={1.3}
              />
            </mesh>
          </group>
        </group>

        <group ref={rightArmRef} position={[0.29, 0.77, 0]}>
          <mesh geometry={assets.sleeveGeo} castShadow>
            <meshPhysicalMaterial
              map={assets.coatTex}
              roughness={0.74}
              metalness={0.04}
              sheen={0.58}
              sheenRoughness={0.62}
              sheenColor="#b99cff"
            />
          </mesh>
          <mesh position={[0, -0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.082, 0.02, 4, 8]} />
            <meshStandardMaterial
              color="#d49b38"
              metalness={0.8}
              roughness={0.26}
              envMapIntensity={1.25}
            />
          </mesh>
          <mesh position={[0, -0.37, 0]}>
            <sphereGeometry args={[0.062, 7, 6]} />
            <meshStandardMaterial color="#34212d" roughness={0.54} metalness={0.06} />
          </mesh>

          <InnkeeperGothicLantern
            lanternSwingRef={lanternSwingRef}
            flameGeo={assets.flameGeo}
            feverActive={feverActive}
          />
        </group>

        <InnkeeperHead assets={assets} headRef={headRef} hatRef={hatRef} />
      </group>
    </group>
  )
}
