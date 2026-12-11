import {
  type AnimComponentLayer,
  type Entity,
  type GraphNode,
  Mat4,
  type MeshInstance,
  Quat,
  SHADER_FORWARD,
  SHADER_PREPASS,
  Vec3,
} from 'playcanvas'
import type { Player } from '../ffa/sim/types.ts'
import type { PlayerState } from '../runtime/protocol.ts'
import type { AnimatedRider } from './actor-animation.ts'
import type { RiderPose } from './actor-pose.ts'
import type { GameApplication } from './application.ts'
import type { ViewmodelMotion } from './first-person-motion.ts'
import {
  type HeldWeapon,
  hipRotationFor,
  SIGHTS,
  type Sight,
  sightFov,
  viewmodelScale,
} from './first-person-sights.ts'
export interface Arms extends AnimatedRider {
  key: string
  url: string
  pose: RiderPose
  aim: AnimComponentLayer
  weaponLayer: AnimComponentLayer
  throwingUntil: number
  head: GraphNode | null
}
const HIP: Record<HeldWeapon, Vec3> = {
  revolver: new Vec3(0.02, -0.01, -0.06),
  rifle: new Vec3(0.03, -0.015, -0.15),
  shotgun: new Vec3(0.03, -0.015, -0.15),
}
const inverseRoot = new Mat4()
const local = new Mat4()
const basis = new Mat4()
const eye = new Vec3()
const front = new Vec3()
const rear = new Vec3()
const along = new Vec3()
const up = new Vec3()
const side = new Vec3()
const hipPosition = new Vec3()
const targetPosition = new Vec3()
const targetRotation = new Quat()
const sightRoll = new Quat()
export function restoreWorldMask(
  masks: Map<MeshInstance, { pass: number; cull: boolean }>,
): undefined {
  for (const [instance, saved] of masks) {
    instance.shaderPassMask = saved.pass
    instance.cull = saved.cull
  }
  masks.clear()
}
export function applyWorldMask(
  masked: Entity | undefined,
  masks: Map<MeshInstance, { pass: number; cull: boolean }>,
  root: Entity,
): Entity {
  if (masked !== root) {
    restoreWorldMask(masks)
  }
  for (const render of root.findComponents('render')) {
    for (const instance of render.meshInstances) {
      if (!masks.has(instance)) {
        masks.set(instance, { pass: instance.shaderPassMask, cull: instance.cull })
        instance.shaderPassMask &= ~((1 << SHADER_FORWARD) | (1 << SHADER_PREPASS))
        instance.cull = false
      }
    }
  }
  return root
}
function alignArmsToSight(ctx: {
  arms: Arms
  held: HeldWeapon
  sight: number
  dt: number
  sighted: boolean
  sightPosition: Vec3
  sightRotation: Quat
}): boolean {
  const { arms, held, sight, dt, sighted, sightPosition, sightRotation } = ctx
  const profile = SIGHTS.get(held)
  const socket = arms.actor.muzzleSocket(true)
  if (!(profile && socket) || sight <= 0) {
    return false
  }
  if (sighted && performance.now() < arms.firingUntil) {
    return sighted
  }
  local.mul2(inverseRoot, socket.getWorldTransform())
  local.transformPoint(profile.front, front)
  local.transformPoint(profile.rear, rear)
  along.sub2(front, rear).normalize()
  local.transformVector(Vec3.UP, up)
  side.cross(along, up).normalize()
  up.cross(side, along).normalize()
  const m = basis.data
  ;[m[0], m[1], m[2]] = [side.x, side.y, side.z]
  ;[m[4], m[5], m[6]] = [up.x, up.y, up.z]
  ;[m[8], m[9], m[10]] = [-along.x, -along.y, -along.z]
  targetRotation.setFromMat4(basis).invert()
  if (profile.roll) {
    targetRotation.mul2(sightRoll.setFromEulerAngles(0, 0, profile.roll), targetRotation)
  }
  targetRotation.transformVector(rear, targetPosition)
  targetPosition.set(-targetPosition.x, -targetPosition.y, -profile.relief - targetPosition.z)
  if (sighted && performance.now() < arms.firingUntil + 160) {
    const blend = 1 - Math.exp(-dt * 30)
    sightRotation.slerp(sightRotation, targetRotation, blend)
    sightPosition.lerp(sightPosition, targetPosition, blend)
    return sighted
  }
  sightRotation.copy(targetRotation)
  sightPosition.copy(targetPosition)
  return true
}
/** Computes camera-relative hip/sight placement and recoil blend for first-person arms. */
export function presentViewmodelArms(ctx: {
  rig: Entity
  camera: Entity
  game: GameApplication
  arms: Arms
  player: PlayerState
  domain: Player | undefined
  held: HeldWeapon
  sight: Sight
  motion: ViewmodelMotion
  sighted: boolean
  sightPosition: Vec3
  sightRotation: Quat
  dt: number
}): boolean {
  const { rig, camera, game, arms, player, domain, held, sight, motion, sighted, dt } = ctx
  const step = Math.min(dt, 0.1)
  const lens = camera.camera
  if (lens) {
    lens.fov = sightFov(lens.fov, sight)
  }
  const device = game.app.graphicsDevice
  const scale = viewmodelScale(
    lens?.fov ?? 70,
    device.width / Math.max(1, device.height),
    held,
    sight.amount,
  )
  rig.setPosition(camera.getPosition())
  rig.setRotation(camera.getRotation())
  rig.setLocalScale(scale, scale, 1)
  const root = arms.actor.root
  inverseRoot.copy(root.getWorldTransform()).invert()
  if (arms.head) {
    local.mul2(inverseRoot, arms.head.getWorldTransform()).getTranslation(eye)
    eye.y += 0.1
  } else {
    eye.set(0, 1.62, 0)
  }
  const hipRotation = hipRotationFor(held)
  hipRotation.transformVector(eye, hipPosition).mulScalar(-1).add(HIP[held])
  const nextSighted = alignArmsToSight({
    arms,
    held,
    sight: sight.amount,
    dt: step,
    sighted,
    sightPosition: ctx.sightPosition,
    sightRotation: ctx.sightRotation,
  })
  targetRotation.slerp(hipRotation, ctx.sightRotation, sight.amount)
  targetPosition.lerp(hipPosition, ctx.sightPosition, sight.amount)
  motion.apply(
    { player, domain, held, sight: sight.amount, dt: step },
    targetPosition,
    targetRotation,
  )
  root.setLocalPosition(targetPosition)
  root.setLocalRotation(targetRotation)
  root.enabled = true
  return nextSighted
}
