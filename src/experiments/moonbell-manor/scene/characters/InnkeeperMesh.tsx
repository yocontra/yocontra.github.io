import { useFrame } from '@react-three/fiber'
import { type RefObject, useMemo, useRef } from 'react'
import { Euler, type Group, Quaternion, Vector3 } from 'three'
import type { CaretakerActionAnim } from '../../types.ts'
import { useMoonbellModel } from '../modelLoader.ts'

export interface InnkeeperCharacterProps {
  state: 'idle' | 'walk' | 'run'
  isHolding: boolean
  isDashing: boolean
  feverActive?: boolean
  actionAnimRef?: RefObject<CaretakerActionAnim>
}

interface JointPose {
  pos: Vector3
  quat: Quaternion
}

type PosePool = ReturnType<typeof createPosePool>

interface AnimState {
  state: 'idle' | 'walk' | 'run'
  t: number
  isMoving: boolean
  isDashing: boolean
  isHolding: boolean
  freq: number
  stride: number
  swing: number
  actKind: CaretakerActionAnim['kind']
  actU: number
  actEnv: number
}

const _tmpV = new Vector3()
const _tmpE = new Euler()
const _qTurn = new Quaternion()
const _qHead = new Quaternion()
const _qHat = new Quaternion()
const _qCape = new Quaternion()
const _qArmL = new Quaternion()
const _qArmR = new Quaternion()
const _qLeg = new Quaternion()
const _qLantern = new Quaternion()
const _qRoot = new Quaternion()
const _pTorso = new Vector3(0, 0.44, 0)
const _pBootL = new Vector3(-0.125, 0.44, 0)
const _pBootR = new Vector3(0.125, 0.44, 0)
const _pHead = new Vector3(0, 1.34, 0)
const _pHat = new Vector3(0, 1.75, 0)
const _pCape = new Vector3(0, 1.3, 0)
const _pArmL = new Vector3(-0.29, 1.21, 0)
const _pArmR = new Vector3(0.29, 1.21, 0)
const _pLantern = new Vector3(0.29, 0.77, -0.05)

const mkPose = (): JointPose => ({ pos: new Vector3(), quat: new Quaternion() })

function createPosePool() {
  return {
    turn: mkPose(),
    tmpA: mkPose(),
    tmpB: mkPose(),
    head: mkPose(),
    hat: mkPose(),
    cape: mkPose(),
    armL: mkPose(),
    armR: mkPose(),
    bell: mkPose(),
    lantern: mkPose(),
    leg: mkPose(),
  }
}

function pivotPose(out: JointPose, at: Vector3, turn: Quaternion): JointPose {
  _tmpV.copy(at).applyQuaternion(turn)
  out.pos.copy(at).sub(_tmpV)
  out.quat.copy(turn)
  return out
}

function chainPose(out: JointPose, a: JointPose, b: JointPose): JointPose {
  _tmpV.copy(b.pos).applyQuaternion(a.quat)
  out.pos.copy(a.pos).add(_tmpV)
  out.quat.copy(a.quat).multiply(b.quat)
  return out
}

function applyPose(obj: Group | null, pose: JointPose): void {
  if (!obj) {
    return
  }
  obj.position.copy(pose.pos)
  obj.quaternion.copy(pose.quat)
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

const ACT_POSE: Record<CaretakerActionAnim['kind'], readonly [number, number, number]> = {
  none: [0, 0, 0],
  serve: [-0.24, -0.18, 0],
  brew: [-0.16, 0.22, 0],
  bell: [0.12, 0, 0.05],
  calm: [-0.2, 0, 0.08],
}

function updateRoot(root: Group | null, a: AnimState, poses: PosePool): void {
  const [tilt, twist, hop] = ACT_POSE[a.actKind]
  let lean = a.isMoving ? -0.06 : 0
  if (a.isDashing) {
    lean = -0.27
  } else if (a.state === 'run') {
    lean = -0.13
  }
  const bounce = a.isMoving
    ? Math.abs(a.stride) * (a.isDashing ? 0.085 : 0.052)
    : Math.sin(a.t * 2.2) * 0.014
  if (root) {
    root.position.y = bounce + hop * a.actEnv
    _qRoot.setFromEuler(_tmpE.set(lean + tilt * a.actEnv, 0, 0, 'XYZ'))
    root.quaternion.slerp(_qRoot, 0.22)
    const ds = a.isDashing ? 0.06 : 0
    const cs = a.actKind === 'calm' && a.actU > 0.55 ? (1 - a.actU) * 0.12 : 0
    root.scale.set(1 - ds * 0.5 + cs, 1 + ds - cs, 1 + ds * 0.6 + cs)
  }
  const sway = a.isMoving ? a.stride * 0.085 : Math.sin(a.t * 1.4) * 0.02
  const bellYaw = a.actKind === 'bell' ? Math.sin(a.actU * Math.PI * 4) * 0.18 : 0
  _qTurn.setFromEuler(_tmpE.set(0, sway + twist * a.actEnv + bellYaw, 0, 'XYZ'))
  pivotPose(poses.turn, _pTorso, _qTurn)
}

function updateHeadHatCape(
  [head, hat, cape]: readonly [Group | null, Group | null, Group | null],
  a: AnimState,
  poses: PosePool,
): void {
  const idle = !a.isMoving && a.actKind === 'none'
  const look = idle ? Math.sin(a.t * 0.9) * Math.max(0, Math.sin(a.t * 0.35)) * 0.32 : 0
  const headX = (a.isDashing ? 0.18 : 0) + (a.actKind === 'bell' ? -a.actEnv * 0.16 : 0)
  const headZ = a.isMoving ? Math.sin(a.t * a.freq * 0.5) * 0.045 : Math.sin(a.t * 1.8) * 0.025
  _qHead.setFromEuler(_tmpE.set(headX, look, headZ, 'YXZ'))
  applyPose(head, chainPose(poses.head, poses.turn, pivotPose(poses.tmpA, _pHead, _qHead)))

  const hatBob = a.isMoving ? Math.sin(a.t * a.freq - 0.5) * 0.045 : 0
  const hatZ = a.actKind === 'bell' ? Math.sin(a.actU * Math.PI * 5) * 0.1 : 0
  _qHat.setFromEuler(_tmpE.set(hatBob + (a.isDashing ? 0.09 : 0), 0, hatZ, 'XYZ'))
  applyPose(hat, chainPose(poses.hat, poses.head, pivotPose(poses.tmpA, _pHat, _qHat)))

  const baseLift = a.isMoving ? 0.08 : 0.015
  const capeX = (a.isDashing ? 0.18 : baseLift) + a.actEnv * 0.08 + a.stride * 0.04
  _qCape.setFromEuler(_tmpE.set(capeX, 0, 0, 'XYZ'))
  applyPose(cape, chainPose(poses.cape, poses.turn, pivotPose(poses.tmpA, _pCape, _qCape)))
}

function leftArmAngles(a: AnimState): readonly [number, number] {
  const move = a.isMoving ? a.swing * 0.52 : Math.sin(a.t * 2.1 + 1) * 0.05
  const table: Record<CaretakerActionAnim['kind'], readonly [number, number]> = {
    none: [a.isHolding ? 0.92 : move, 0],
    bell: [2.35, Math.sin(a.actU * Math.PI * 6) * 0.38],
    brew: [1.25 + Math.sin(a.actU * Math.PI * 2) * 0.32, 0],
    serve: [0.6 + 0.85 * a.actEnv, 0.2 * a.actEnv],
    calm: [a.actU < 0.4 ? 1.9 : 0.3, a.actEnv * 0.28],
  }
  return table[a.actKind]
}

function rightArmAngle(a: AnimState): number {
  const base = a.isHolding ? 0.62 : 0.58 - a.swing * 0.24
  const table: Record<CaretakerActionAnim['kind'], number> = {
    none: base,
    serve: base,
    bell: 0.85,
    brew: 0.45 + 0.6 * a.actEnv,
    calm: a.actU < 0.4 ? 1.55 : 0.25,
  }
  return table[a.actKind]
}

function updateArmsAndTools(
  [leftArm, rightArm, bell, lantern]: readonly [
    Group | null,
    Group | null,
    Group | null,
    Group | null,
  ],
  a: AnimState,
  poses: PosePool,
): void {
  const [armLx, armLz] = leftArmAngles(a)
  const armRx = rightArmAngle(a)
  _qArmL.setFromEuler(_tmpE.set(armLx, 0, armLz, 'XYZ'))
  _qArmR.setFromEuler(_tmpE.set(armRx, 0, 0, 'XYZ'))
  applyPose(leftArm, chainPose(poses.armL, poses.turn, pivotPose(poses.tmpA, _pArmL, _qArmL)))
  applyPose(rightArm, chainPose(poses.armR, poses.turn, pivotPose(poses.tmpB, _pArmR, _qArmR)))

  if (a.actKind === 'bell') {
    poses.tmpA.pos.set(-0.035, 0, 0)
    poses.tmpA.quat.identity()
    applyPose(bell, chainPose(poses.bell, poses.armL, poses.tmpA))
  } else {
    applyPose(bell, poses.turn)
  }

  const lantX =
    -armRx + (a.isMoving ? 0.22 : 0) + (a.isDashing ? 0.35 : 0) + Math.cos(a.t * 3.6) * 0.07
  _qLantern.setFromEuler(_tmpE.set(lantX, 0, Math.sin(a.t * 4.2) * 0.09, 'XYZ'))
  applyPose(
    lantern,
    chainPose(poses.lantern, poses.armR, pivotPose(poses.tmpA, _pLantern, _qLantern)),
  )
}

/** Canonical Blender-authored Caretaker rig (10 articulated GLBs matching Exact 3 `player/animation.rs`). */
export function InnkeeperCharacter(props: InnkeeperCharacterProps) {
  const { state, isHolding, isDashing, actionAnimRef } = props
  const rootRef = useRef<Group>(null)
  const headRef = useRef<Group>(null)
  const hatRef = useRef<Group>(null)
  const capeRef = useRef<Group>(null)
  const leftLegRef = useRef<Group>(null)
  const rightLegRef = useRef<Group>(null)
  const leftArmRef = useRef<Group>(null)
  const rightArmRef = useRef<Group>(null)
  const lanternRef = useRef<Group>(null)
  const bellRef = useRef<Group>(null)

  const coat = useMoonbellModel('caretaker.glb')
  const head = useMoonbellModel('caretaker-head.glb')
  const hat = useMoonbellModel('caretaker-hat.glb')
  const cape = useMoonbellModel('caretaker-cape.glb')
  const leftArm = useMoonbellModel('caretaker-left-arm.glb')
  const rightArm = useMoonbellModel('caretaker-right-arm.glb')
  const leftLeg = useMoonbellModel('caretaker-left-leg.glb')
  const rightLeg = useMoonbellModel('caretaker-right-leg.glb')
  const hipBell = useMoonbellModel('caretaker-bell.glb')
  const lantern = useMoonbellModel('caretaker-lantern.glb')
  const poses = useMemo(createPosePool, [])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const isMoving = state !== 'idle'
    const fast = state === 'run' || isDashing
    const freq = fast ? 11.5 : 8.2
    const stride = isMoving ? Math.sin(t * freq) : 0
    const act = advanceAction(actionAnimRef, Math.min(delta, 0.05))
    const a: AnimState = {
      state,
      t,
      isMoving,
      isDashing,
      isHolding,
      freq,
      stride,
      swing: stride * (fast ? 0.66 : 0.46),
      ...act,
    }
    updateRoot(rootRef.current, a, poses)
    _qLeg.setFromEuler(_tmpE.set(a.swing, 0, 0, 'XYZ'))
    applyPose(leftLegRef.current, pivotPose(poses.leg, _pBootL, _qLeg))
    _qLeg.setFromEuler(_tmpE.set(-a.swing, 0, 0, 'XYZ'))
    applyPose(rightLegRef.current, pivotPose(poses.leg, _pBootR, _qLeg))
    updateHeadHatCape([headRef.current, hatRef.current, capeRef.current], a, poses)
    updateArmsAndTools(
      [leftArmRef.current, rightArmRef.current, bellRef.current, lanternRef.current],
      a,
      poses,
    )
  })

  return (
    <group ref={rootRef}>
      <primitive object={coat} />
      <group ref={leftLegRef}>
        <primitive object={leftLeg} />
      </group>
      <group ref={rightLegRef}>
        <primitive object={rightLeg} />
      </group>
      <group ref={headRef}>
        <primitive object={head} />
      </group>
      <group ref={hatRef}>
        <primitive object={hat} />
      </group>
      <group ref={capeRef}>
        <primitive object={cape} />
      </group>
      <group ref={leftArmRef}>
        <primitive object={leftArm} />
      </group>
      <group ref={rightArmRef}>
        <primitive object={rightArm} />
      </group>
      <group ref={bellRef}>
        <primitive object={hipBell} />
      </group>
      <group ref={lanternRef}>
        <primitive object={lantern} />
      </group>
    </group>
  )
}
