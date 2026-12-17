import type { MapLayoutDef } from '../config/maps.ts'
import { getConfig } from '../config/rules.ts'

/** Computes unified reach radii shared 1:1 by live target preview and action execution. */
export function computeInteractionReaches(assistOn: boolean, usingTouch: boolean) {
  let reachScale = 1.0
  if (assistOn) {
    reachScale = 1.16
  } else if (usingTouch) {
    reachScale = 1.06
  }
  const baseReach = getConfig('interactRadius') * 0.8 * reachScale
  return {
    baseReach,
    chairReach: baseReach + 0.25,
    alcoveReach: baseReach + 0.2,
    blessReach: baseReach - 0.15,
    ghostReach: baseReach + 0.15,
    altarReach: baseReach + 0.05,
  }
}

export type InteractionReaches = ReturnType<typeof computeInteractionReaches>

export interface CornerGlideInput {
  pos: { x: number; z: number }
  prevPos: { x: number; z: number } | null
  moveDir: { x: number; z: number }
  dt: number
  targetSpeed: number
  layout: MapLayoutDef
}

/**
 * Computes tangential slide velocity when the caretaker clips furniture or counters head-on
 * so movement glides cleanly around corners instead of snagging.
 */
export function computeCornerGlideAssist(input: CornerGlideInput): { vx: number; vz: number } {
  const { pos, prevPos, moveDir, dt, targetSpeed, layout } = input
  const moveLen = Math.hypot(moveDir.x, moveDir.z)
  if (!prevPos || dt <= 0.001 || targetSpeed <= 0.1 || moveLen <= 0.15) {
    return { vx: 0, vz: 0 }
  }
  const dirX = moveDir.x / moveLen
  const dirZ = moveDir.z / moveLen
  const forwardVel = ((pos.x - prevPos.x) * dirX + (pos.z - prevPos.z) * dirZ) / dt
  if (forwardVel >= targetSpeed * 0.45) {
    return { vx: 0, vz: 0 }
  }

  let obsX = 0
  let obsZ = 0
  let hasObs = false
  let bestDistSq = 2.1 * 2.1
  const consider = (ox: number, oz: number) => {
    const dx = ox - pos.x
    const dz = oz - pos.z
    if (dx * dirX + dz * dirZ <= 0) {
      return
    }
    const d2 = dx * dx + dz * dz
    if (d2 < bestDistSq) {
      bestDistSq = d2
      obsX = ox
      obsZ = oz
      hasObs = true
    }
  }

  for (const tbl of layout.tables) {
    consider(tbl.pos[0], tbl.pos[2])
  }
  for (const ctr of layout.counters) {
    consider(ctr.pos[0], ctr.pos[2])
  }
  for (const div of layout.dividers) {
    consider(div.pos[0], div.pos[2])
  }
  consider(layout.blessPos[0], layout.blessPos[2])
  consider(layout.cauldrons.amber.pos[0], layout.cauldrons.amber.pos[2])
  consider(layout.cauldrons.moonmint.pos[0], layout.cauldrons.moonmint.pos[2])
  consider(layout.cauldrons.starberry.pos[0], layout.cauldrons.starberry.pos[2])
  if (layout.fountain) {
    consider(layout.fountain.pos[0], layout.fountain.pos[2])
  }
  if (!hasObs) {
    return { vx: 0, vz: 0 }
  }

  const tx = -dirZ
  const tz = dirX
  const awayDot = (pos.x - obsX) * tx + (pos.z - obsZ) * tz
  const side = awayDot >= 0 ? 1 : -1
  const glideSpeed = targetSpeed * 0.78
  return { vx: tx * side * glideSpeed, vz: tz * side * glideSpeed }
}
