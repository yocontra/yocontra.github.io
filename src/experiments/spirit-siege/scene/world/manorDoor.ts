import { getHouseDoorRotY } from '../../simulation/paths.ts'
import type { GhostInstance, GhostType, HouseMapDef } from '../../types.ts'

/*
 * How ghosts and the guide lights are drawn on the manor's steps, and when its door opens.
 * Every path stops on the porch, 2 units before the middle of the manor. Only the drawing goes
 * on from there: the simulation never sees these numbers. The app has the same code in
 * lighting.rs; keep the two alike.
 */

export const MANOR_SCALE = 0.86
export const DOOR_OPEN_ANGLE = 1.83
/** Distances in front of the middle of the manor. */
const PATH_END = 2
const APPROACH_START = 3.6
const STEPS_FOOT = 2.96
const STEPS_HEAD = 2.4
const DECK_Y = 0.527
/** How much further than its path a ghost is drawn, so that it ends inside the hall. */
const REACH = 0.75
/** The height of a ghost that fits the doorway. */
const DOOR_FIT = 0.98

const TALL_GHOSTS: Partial<Record<GhostType, number>> = {
  dreadnought: 3.65,
  ship: 3.55,
  boss: 3.45,
  heavy: 2.45,
  porcelain: 2.45,
  wraith_knight: 2.45,
}
export const ghostHeight = (type: GhostType) => TALL_GHOSTS[type] ?? 2.12

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (v: number) => {
  const u = clamp01(v)
  return u * u * (3 - 2 * u)
}

export interface Approach {
  x: number
  y: number
  z: number
  /** 1 on the path, less on the steps: how much of its size a ghost of this height keeps. */
  scale: number
}

/** Where a ghost at (x, z) is drawn: up the steps, then through the door. */
export function manorApproach(
  mapDef: HouseMapDef,
  pos: { x: number; z: number },
  height: number,
): Approach {
  const [hx, , hz] = mapDef.housePos
  const [dx, dz] = [pos.x - hx, pos.z - hz]
  if (Math.hypot(dx, dz) >= APPROACH_START) {
    return { x: pos.x, y: 0, z: pos.z, scale: 1 }
  }
  const rot = getHouseDoorRotY(mapDef)
  const [sin, cos] = [Math.sin(rot), Math.cos(rot)]
  const [ahead, side] = [dx * sin + dz * cos, dx * cos - dz * sin]
  if (ahead <= 0 || Math.abs(side) > 0.9) {
    return { x: pos.x, y: 0, z: pos.z, scale: 1 }
  }
  const u = clamp01((APPROACH_START - ahead) / (APPROACH_START - PATH_END))
  const reach = REACH * u * u
  const drawn = ahead - reach
  const squeeze = smooth((STEPS_FOOT - drawn) / (STEPS_FOOT - 1.75))
  const centre = side * squeeze
  return {
    x: pos.x - reach * sin - centre * cos,
    y: DECK_Y * clamp01((STEPS_FOOT - drawn) / (STEPS_FOOT - STEPS_HEAD)),
    z: pos.z - reach * cos + centre * sin,
    scale: 1 + (Math.min(1, DOOR_FIT / height) - 1) * squeeze,
  }
}

const WISP_SPEED = 7.5
/** The last stretch, over which a guide light slows down to climb the steps. */
const WISP_SLOW_DIST = 3.4
const WISP_SLOW_TIME = 0.72
const WISP_REST = 1.1

export interface WispRun {
  /** Distance along the path, or null while the light rests inside the manor. */
  dist: number | null
  /** 0 to 1: how far the door stands ajar for it. */
  ajar: number
}

/** Guide light `index` at time `t`, on a path `length` long. */
export function guideWispRun(length: number, index: number, t: number): WispRun {
  const cruise = Math.max(0, length - WISP_SLOW_DIST) / WISP_SPEED
  const period = cruise + WISP_SLOW_TIME + WISP_REST
  const tau = (t + index * 1.2) % period
  const w = tau - cruise
  const ajar = smooth((w + 0.12) / 0.4) * (1 - smooth((w - WISP_SLOW_TIME - 0.1) / 0.6))
  if (w <= 0) {
    return { dist: tau * WISP_SPEED, ajar }
  }
  if (w >= WISP_SLOW_TIME) {
    return { dist: null, ajar }
  }
  const end = Math.min(length, WISP_SLOW_DIST)
  const brake = (WISP_SPEED * WISP_SLOW_TIME - end) / (WISP_SLOW_TIME * WISP_SLOW_TIME)
  return { dist: length - end + WISP_SPEED * w - brake * w * w, ajar }
}

export function pathLength(path: readonly (readonly [number, number])[]): number {
  let total = 0
  path.forEach(([x, z], i) => {
    const [px, pz] = path[i - 1] ?? [x, z]
    total += Math.hypot(x - px, z - pz)
  })
  return total
}

export interface DoorState {
  /** How far the door has swung, 0 to 1. */
  open: number
  /** Seconds the door still waits for another ghost. */
  hold: number
  /** How much of the sparks' flight is left, 1 to 0. */
  burst: number
  /** Seconds the flare still stays up. */
  lit: number
  /** How far the flare is up, 0 to 1. */
  rise: number
  /** Light in the doorway, 0 to 1. */
  glow: number
}

/** Seconds the flare stays up after the last ghost got in. */
export const FLARE_HOLD = 0.45

export const createDoorState = (): DoorState => ({
  open: 0,
  hold: 0,
  burst: 0,
  lit: 0,
  rise: 0,
  glow: 0,
})

/** How near the door the nearest ghost is: 0 far away, 1 as it goes in. */
export function ghostAtDoor(
  mapDef: HouseMapDef,
  ghosts: readonly GhostInstance[],
  speedMult: number,
): number {
  const [hx, , hz] = mapDef.housePos
  let near = 0
  for (const g of ghosts) {
    if (g.waypointIndex < (mapDef.paths[g.pathIndex]?.length ?? 0) - 1) {
      continue
    }
    const left = Math.hypot(g.x - hx, g.z - hz) - PATH_END
    // Open about half a second early, whatever the speed, so that the leaves clear the ghost.
    const lead = Math.max(0.95, g.speed * speedMult * 0.45)
    if (left < lead) {
      near = Math.max(near, 0.01 + 0.99 * clamp01(1 - left / 0.95))
    }
  }
  return near
}

/** Step the door. `near` is ghostAtDoor, `breached` is true on the frame a ghost got in. */
export function stepDoor(
  door: DoorState,
  dt: number,
  cue: {
    near: number
    breached: boolean
    /** Whether the light may start again now; see `scene/flash.ts`. */
    mayFlare: boolean
    ajar: number
  },
): void {
  // A ghost that comes while the manor is lit keeps the light up. It never falls and rises again
  // within FLARE_HOLD, so a crowd of ghosts cannot make it flash.
  if (cue.breached && (door.lit > 0 || cue.mayFlare)) {
    door.lit = FLARE_HOLD
  } else {
    door.lit = Math.max(0, door.lit - dt)
  }
  if (cue.breached && door.burst < 0.5) {
    door.burst = 1
  }
  door.rise = door.lit > 0 ? Math.min(1, door.rise + dt / 0.08) : Math.max(0, door.rise - dt / 0.6)
  if (cue.near > 0 || cue.breached) {
    door.hold = 0.4
  } else {
    door.hold = Math.max(0, door.hold - dt)
  }
  const target = door.hold > 0 ? 1 : cue.ajar * 0.4
  const rate = target > door.open ? dt / 0.24 : dt / 0.6
  door.open += Math.max(-rate, Math.min(rate, target - door.open))
  door.burst = Math.max(0, door.burst - dt / 0.9)
  const light = Math.max(cue.near * 0.75, doorFlare(door), cue.ajar * 0.32)
  door.glow += (light - door.glow) * Math.min(1, dt * (light > door.glow ? 22 : 7))
}

/**
 * The flare all round the manor: full for a moment after the last ghost got in, then it fades in
 * 0.6 seconds. A guide light never sets it off.
 */
export const doorFlare = (door: DoorState) => smooth(door.rise)

/** The leaf's turn about its hinge: quick at first, then it settles. */
export const doorAngle = (open: number) => DOOR_OPEN_ANGLE * Math.sin(clamp01(open) * Math.PI * 0.5)
