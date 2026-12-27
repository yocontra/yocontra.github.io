import { getConfig } from '../config/rules.ts'

/** Computes responsive pullback, FOV, and horizontal follow weights for portrait & wide screens. */
export function computeCameraRig(width: number, height: number) {
  const aspect = width / Math.max(1, height)
  const clampedAspect = Math.max(aspect, 0.32)
  const baseFov = getConfig('fov')
  let pullback = aspect < 1.35 ? 1.08 : 1
  let fov = aspect < 1.35 ? baseFov + 3 : baseFov
  if (aspect < 1) {
    pullback = Math.min(1.5, 1.04 / clampedAspect ** 0.38)
    fov = Math.min(68, baseFov / clampedAspect ** 0.24)
  }
  // A tall screen looks down more steeply, so the floor fills it instead of sky and lawn.
  const steep = Math.min(1, Math.max(0, (1 - aspect) * 2))
  let [followX, lookX] = [0.38, 0.3]
  if (aspect < 0.55) {
    ;[followX, lookX] = [0.72, 0.62]
  } else if (aspect < 0.85) {
    ;[followX, lookX] = [0.55, 0.45]
  }
  return {
    aspect,
    pullback,
    fov,
    followX,
    lookX,
    rise: pullback * (1 + 0.14 * steep),
    back: pullback * (1 - 0.2 * steep),
  }
}
