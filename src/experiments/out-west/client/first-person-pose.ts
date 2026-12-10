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
import type { DuelActor } from '../duel/native-actor.ts'
import type { Player } from '../ffa/sim/types.ts'
import type { PlayerState } from '../runtime/protocol.ts'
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

export interface Arms {
  key: string
  url: string
  actor: DuelActor
  pose: RiderPose
  clip: string
  aim: AnimComponentLayer
  weaponLayer: AnimComponentLayer
  firingUntil: number
  firingWeapon?: HeldWeapon | undefined
  throwingUntil: number
  head: GraphNode | null
}

// Long guns sit forward so the shouldered stock frames the view without exposing cut sleeves.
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

/** Hidden world geometry contributes neither color nor scene depth; its shadow stays native. */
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
        // Keep native GPU skin palettes updating even when the local body is behind the eye.
        instance.cull = false
      }
    }
  }
  return root
}

export interface PresentArmsContext {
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
}

interface SightAlignContext {
  arms: Arms
  held: HeldWeapon
  sight: number
  dt: number
  sighted: boolean
  sightPosition: Vec3
  sightRotation: Quat
}

/** Sight landmarks on the view axis; held through each shot so the authored kick reads. */
function alignArmsToSight(ctx: SightAlignContext): boolean {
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
  // Columns map camera X/Y/Z to the root's side/up/back directions; invert for root-to-camera.
  const m = basis.data
  m[0] = side.x
  m[1] = side.y
  m[2] = side.z
  m[4] = up.x
  m[5] = up.y
  m[6] = up.z
  m[8] = -along.x
  m[9] = -along.y
  m[10] = -along.z
  targetRotation.setFromMat4(basis).invert()
  if (profile.roll) {
    targetRotation.mul2(sightRoll.setFromEulerAngles(0, 0, profile.roll), targetRotation)
  }
  targetRotation.transformVector(rear, targetPosition)
  targetPosition.set(-targetPosition.x, -targetPosition.y, -profile.relief - targetPosition.z)
  // Ease back onto the sight line only while recovering from a held shot pose.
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
export function presentViewmodelArms(ctx: PresentArmsContext): boolean {
  const {
    rig,
    camera,
    game,
    arms,
    player,
    domain,
    held,
    sight,
    motion,
    sighted,
    sightPosition,
    sightRotation,
    dt,
  } = ctx
  const step = Math.min(dt, 0.1)
  const lens = camera.camera
  if (lens) {
    lens.fov = sightFov(lens.fov, sight)
  }
  const device = game.app.graphicsDevice
  const aspect = device.width / Math.max(1, device.height)
  const scale = viewmodelScale(lens?.fov ?? 70, aspect, held, sight.amount)
  rig.setPosition(camera.getPosition())
  rig.setRotation(camera.getRotation())
  rig.setLocalScale(scale, scale, 1)

  const root = arms.actor.root
  inverseRoot.copy(root.getWorldTransform()).invert()
  // Hip: the authored eye (ten centimetres above Head) sits at the physical camera eye.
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
    sightPosition,
    sightRotation,
  })
  targetRotation.slerp(hipRotation, sightRotation, sight.amount)
  targetPosition.lerp(hipPosition, sightPosition, sight.amount)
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
