import { type Camera, PerspectiveCamera, Vector3 } from 'three'
import { approach } from '../../shared/input/touch.ts'
import { getConfig } from '../config/rules.ts'
import type { SceneSimState } from './sceneTypes.ts'

const _camDesired = new Vector3()
const _camLookAt = new Vector3()

export const INITIAL_CAMERA = {
  fov: getConfig('fov'),
  near: 0.4,
  far: 140,
  position: [getConfig('cameraX'), getConfig('cameraY'), getConfig('cameraZ')] as [
    number,
    number,
    number,
  ],
}

export interface CameraRigMetrics {
  aspect: number
  pullback: number
  fov: number
  followX: number
  lookX: number
}

/** Computes responsive pullback, FOV, and horizontal follow weights for portrait & wide screens. */
export function computeCameraRig(width: number, height: number): CameraRigMetrics {
  const aspect = width / Math.max(1, height)
  const clampedAspect = Math.max(aspect, 0.32)
  // Duo / Fold outer screens (aspect 0.34..0.5) need wider horizontal coverage + stronger X tracking
  let pullback = 1
  if (aspect < 1) {
    pullback = Math.min(1.88, 1.04 / clampedAspect ** 0.56)
  } else if (aspect < 1.35) {
    pullback = 1.08
  }

  const baseFov = getConfig('fov')
  let fov = baseFov
  if (aspect < 1) {
    fov = Math.min(78, baseFov / clampedAspect ** 0.36)
  } else if (aspect < 1.35) {
    fov = baseFov + 3
  }

  let followX = 0.38
  let lookX = 0.3
  if (aspect < 0.55) {
    followX = 0.72
    lookX = 0.62
  } else if (aspect < 0.85) {
    followX = 0.55
    lookX = 0.45
  }

  return { aspect, pullback, fov, followX, lookX }
}

export interface LaunchCameraParams {
  camera: Camera
  width: number
  height: number
  playerPos: Vector3
  dt: number
}

/** Smoothly frames the Caretaker during the post-start Doors Open countdown beat. */
export function updateLaunchCamera({
  camera,
  width,
  height,
  playerPos,
  dt,
}: LaunchCameraParams): void {
  const { pullback, followX, lookX } = computeCameraRig(width, height)
  _camDesired.set(
    playerPos.x * followX + getConfig('cameraX'),
    getConfig('cameraY') * pullback,
    playerPos.z * 0.42 + getConfig('cameraZ') * pullback,
  )
  camera.position.lerp(_camDesired, Math.min(1, 5 * dt))
  camera.lookAt(playerPos.x * lookX, 0.4, -0.4)
}

export interface FollowCameraParams {
  camera: Camera
  width: number
  height: number
  playerPos: Vector3
  sim: SceneSimState
  dt: number
}

/** Smoothly tracks the Caretaker with subtle camera shake and dynamic dash FOV kick. */
export function updateFollowCamera({
  camera,
  width,
  height,
  playerPos,
  sim,
  dt,
}: FollowCameraParams): void {
  const { pullback, followX, lookX } = computeCameraRig(width, height)
  const shakeScale = sim.shakeTimer > 0 ? sim.shakeMag * Math.min(1, sim.shakeTimer * 4) : 0
  const shakeX = shakeScale > 0 ? (Math.random() - 0.5) * shakeScale : 0
  const shakeY = shakeScale > 0 ? (Math.random() - 0.5) * shakeScale * 0.65 : 0

  _camDesired.set(
    playerPos.x * followX + getConfig('cameraX') + shakeX,
    getConfig('cameraY') * pullback + shakeY,
    playerPos.z * 0.38 + getConfig('cameraZ') * pullback,
  )
  camera.position.lerp(_camDesired, Math.min(1, 5.2 * dt))
  _camLookAt.set(playerPos.x * lookX, 0.55, playerPos.z * 0.3 - 0.5)
  camera.lookAt(_camLookAt)

  if (camera instanceof PerspectiveCamera) {
    const targetFov = sim.baseFov + (sim.dashTimer > 0 ? 4.2 : 0)
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = approach(camera.fov, targetFov, 14, dt)
      camera.updateProjectionMatrix()
    }
  }
}
