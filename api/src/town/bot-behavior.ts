/**
 * Bot tactical behavior: 3D line-of-sight, cached navmesh pathing, target scanning, aim tracking,
 * burst trigger control, combat steering, and dev rally crowd behavior.
 */
import {
  BTN_AIM,
  BTN_CROUCH,
  BTN_FIRE,
  BTN_JUMP,
  BTN_RELOAD,
  BTN_ROLL,
  BTN_SPRINT,
  BTN_THROW,
  NONE,
} from '../../../src/experiments/out-west/contract/town.ts'
import type { Grid } from '../../../src/experiments/out-west/ffa/sim/layout.ts'
import { radiansToAim } from '../../../src/experiments/out-west/ffa/sim/move.ts'
import type { Rng } from '../../../src/experiments/out-west/ffa/sim/rng.ts'
import {
  activePlayers,
  dist2,
  type World,
} from '../../../src/experiments/out-west/ffa/sim/state.ts'
import type { InputFrame, Player } from '../../../src/experiments/out-west/ffa/sim/types.ts'
import type { BotAim } from './bot-skill.ts'
import { buildNav, findPath, type NavGrid, nextWaypoint } from './nav.ts'

const REPLAN_TICKS = 40
/** At the goal with nothing to channel: the next goal this soon (ticks). */
const ARRIVED_REPLAN_TICKS = 3
/** Closer than this (m), two fighters back off from each other instead of trading point-blank. */
const POINT_BLANK_M = 1.5
/** Walking without moving for this long (ticks): pick another goal. */
const STUCK_TICKS = 15
/** Dev `rally` only: the crowd fires outward from the rally point, give or take this (rad). */
const RALLY_AIM_JITTER = 0.5

/** Derived grids belong to rooms; weak keys do not retain closed worlds. */
const navigation = new WeakMap<Grid, NavGrid>()

function navFor(w: World): NavGrid {
  let nav = navigation.get(w.grid)
  if (!nav) {
    nav = buildNav(w.grid)
    navigation.set(w.grid, nav)
  }
  return nav
}

export interface BotBrain {
  skill: number
  aim: BotAim
  /** Where the bot's hand points (rad), and its wander: current, goal, and when it re-picks. */
  aimRad: number
  wander: number
  wanderGoal: number
  wanderAt: number
  /** The next trigger pull, and shots left in this burst. */
  fireAt: number
  burstLeft: number
  /** Whether the target was in sight at the last scan; when it went out of sight, and where. */
  visible: boolean
  lostAt: number
  lastSeenX: number
  lastSeenZ: number
  path: { x: number; z: number }[]
  goal: { x: number; z: number } | null
  replanAt: number
  target: number
  scanAt: number
  strafe: number
  seq: number
  /** Where the bot stood last tick and how many ticks it has walked without getting anywhere. */
  lastX: number
  lastZ: number
  stuck: number
  /** Not before this tick: the next slide. */
  slideAt: number
}

/** One bot (`p`, brain `b`) engaging target `q`, writing its intent into `f`. */
export interface Engagement {
  w: World
  p: Player
  b: BotBrain
  q: Player
  f: InputFrame
}

export interface Scan {
  w: World
  p: Player
  b: BotBrain
  /** Bots already fighting each human: only a few gang up on one. */
  pack: Map<number, number>
  grace: number
  spare: number
}

/** A rider's eye, for 3D sight checks. */
export const eyeOf = (p: Player) => ({ x: p.x, y: p.y + 1.45, z: p.z })

export function hasLineOfSight3D(
  w: World,
  a: ReturnType<typeof eyeOf>,
  b: ReturnType<typeof eyeOf>,
): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const dz = b.z - a.z
  const distance = Math.hypot(dx, dy, dz)
  if (distance < 0.0001) {
    return true
  }
  const hit = w.castWorld?.({
    ox: a.x,
    oy: a.y,
    oz: a.z,
    dx: dx / distance,
    dy: dy / distance,
    dz: dz / distance,
    maxT: distance,
  })
  return hit === null || hit === undefined || hit >= distance - 0.05
}

/** The nearest rider in sight and reach, sparing fresh spawns and humans already outnumbered. */
export function pickTarget({ w, p, b, pack, grace, spare }: Scan): Player | null {
  let best: Player | null = null
  let bestD = b.aim.range ** 2
  for (const q of activePlayers(w)) {
    if (q.id === p.id || q.id === spare || !q.alive || q.showdown >= 0) {
      continue
    }
    if (w.tick - q.spawnTick < grace) {
      continue
    }
    if (!q.bot && q.id !== b.target && (pack.get(q.id) ?? 0) >= b.aim.pack) {
      continue
    }
    const d2 = dist2(p.x, p.z, q.x, q.z)
    if (d2 < bestD && hasLineOfSight3D(w, eyeOf(p), eyeOf(q))) {
      bestD = d2
      best = q
    }
  }
  return best
}

function pickBotGoal(
  w: World,
  p: Player,
  rng: Rng,
  options: { rally: number; bankAt: number },
): { x: number; z: number } {
  const host = options.rally === NONE ? null : w.players[options.rally]
  if (host?.alive) {
    return { x: host.x + rng.range(-5, 5), z: host.z + rng.range(-3.5, 3.5) }
  }
  if (p.carried >= options.bankAt) {
    const windows = w.layout.zones
    return windows[rng.int(0, windows.length - 1)] ?? { x: 72, z: 80 }
  }
  const box = w.strongbox
  const spot = box ? w.layout.strongboxes[box.spot] : undefined
  if (spot && rng.next() < 0.5) {
    return spot
  }
  const bag = w.bags[rng.int(0, Math.max(0, w.bags.length - 1))]
  if (bag && rng.next() < 0.5) {
    return bag
  }
  const spawns = w.layout.spawns
  return spawns[rng.int(0, spawns.length - 1)] ?? { x: 72, z: 64 }
}

/** Swing the bot's hand toward `q` at its own pace, and let it wander. Returns how far off it is. */
function trackAim(
  w: World,
  b: BotBrain,
  q: Player,
  options: { toward: { dx: number; dz: number }; rng: Rng },
): number {
  const { toward, rng } = options
  let diff = Math.atan2(toward.dz, toward.dx) - b.aimRad
  diff -= Math.round(diff / (Math.PI * 2)) * Math.PI * 2
  const turn = b.aim.turnRad
  b.aimRad += Math.max(-turn, Math.min(turn, diff))
  if (w.tick >= b.wanderAt) {
    // a fresh slip of the hand every half second or so (a rough bell curve)
    const g = (rng.next() + rng.next() + rng.next() - 1.5) * 2
    b.wanderGoal = g * b.aim.wanderRad * (q.moving ? 1.3 : 1)
    b.wanderAt = w.tick + rng.int(6, 14)
  }
  b.wander += (b.wanderGoal - b.wander) * 0.35
  return Math.abs(diff)
}

/** Pull the trigger this tick? Reaction first, then bursts at the bot's cadence, on target only. */
function pullTrigger(w: World, b: BotBrain, offBy: number, rng: Rng): boolean {
  if (!b.visible || w.tick < b.fireAt || offBy > 0.3) {
    return false
  }
  const a = b.aim
  b.burstLeft--
  if (b.burstLeft <= 0) {
    b.burstLeft = a.burst
    b.fireAt = w.tick + a.pauseTicks + rng.int(0, 6)
  } else {
    b.fireAt = w.tick + a.fireTicks + rng.int(0, 4)
  }
  return true
}

export function fightTarget({ w, p, b, q, f }: Engagement, rng: Rng): void {
  // a hidden target is hunted where it was last seen, not shot through the wall
  let dx = (b.visible ? q.x : b.lastSeenX) - p.x
  let dz = (b.visible ? q.z : b.lastSeenZ) - p.z
  if (dx * dx + dz * dz < POINT_BLANK_M ** 2) {
    // On top of each other (a shared goal, a shared doorway): with no direction between them
    // they'd stand and trade shots forever. Each backs off its own way (by id) and circles.
    const a = (p.id * 2.399_963) % (Math.PI * 2)
    dx = Math.cos(a) * POINT_BLANK_M
    dz = Math.sin(a) * POINT_BLANK_M
  }
  const d = Math.sqrt(dx * dx + dz * dz) || 1
  const offBy = trackAim(w, b, q, { toward: { dx: q.x - p.x, dz: q.z - p.z }, rng })
  f.aim = radiansToAim(b.aimRad + b.wander)
  // Aim pitch at the target's chest, so elevated riders are actually shootable.
  const chest = q.y + 1.2
  const eye = p.y + 1.45
  const horiz = Math.hypot(q.x - p.x, q.z - p.z) || 1
  f.pitch = Math.max(
    -127,
    Math.min(127, Math.round((Math.atan2(chest - eye, horiz) / (Math.PI / 2)) * 127)),
  )
  // Strafe around the target, closing to ~10 m (straight at the spot it was last seen).
  if (rng.next() < 0.03) {
    b.strafe = -b.strafe
  }
  let approach = 0
  if (!b.visible || d > 12) {
    approach = 1
  } else if (d <= POINT_BLANK_M) {
    approach = -1
  } else if (d < 7) {
    approach = -0.6
  }
  const side = b.visible ? 0.8 : 0
  f.moveX = Math.round(((dx / d) * approach - (dz / d) * b.strafe * side) * 100)
  f.moveZ = Math.round(((dz / d) * approach + (dx / d) * b.strafe * side) * 100)
  f.buttons = pullTrigger(w, b, offBy, rng) ? BTN_FIRE : 0
  // CoD habits (wire v5), so riders read as shooters: on the sights at range, some crouch to
  // shoot (by temperament, in spells), the odd jump while strafing
  const spell = Math.floor((w.tick + p.id * 37) / 60)
  if (d > 6 && (spell + p.id) % 4 !== 0) {
    f.buttons |= BTN_AIM
  }
  if (d > 8 && p.id % 3 === 0 && spell % 2 === 0) {
    f.buttons |= BTN_CROUCH
  }
  if (d < 9 && rng.next() < 0.012) {
    f.buttons |= BTN_JUMP
  }
  if (p.ammo === 0) {
    f.buttons |= BTN_RELOAD
  }
  if (b.visible && p.dynamite > 0 && d > 5 && d < 10 && rng.next() < 0.1) {
    f.buttons |= BTN_THROW
  }
  if (p.hp < 50 && rng.next() < 0.04) {
    f.buttons |= BTN_ROLL
  }
}

export function walkToGoal(
  w: World,
  p: Player,
  b: BotBrain,
  options: { f: InputFrame; rng: Rng; rally: number; bankAt: number },
): void {
  const { f, rng, rally, bankAt } = options
  // Pushing into a corner the nav grid thinks is open (or another rider): give up on this goal.
  b.stuck = dist2(p.x, p.z, b.lastX, b.lastZ) < 0.05 ** 2 && b.path.length > 0 ? b.stuck + 1 : 0
  b.lastX = p.x
  b.lastZ = p.z
  if (b.stuck >= STUCK_TICKS) {
    b.stuck = 0
    b.replanAt = 0
  }
  if (w.tick >= b.replanAt || b.path.length === 0) {
    b.goal = pickBotGoal(w, p, rng, { rally, bankAt })
    b.path = findPath(navFor(w), p, b.goal) ?? []
    b.replanAt = w.tick + REPLAN_TICKS + rng.int(0, 20)
  }
  const next = nextWaypoint(w.grid, b.path, p)
  if (!next) {
    // At the goal: press E (bank, open the box). If no channel starts within a few ticks there
    // was nothing to do here: pick the next goal at once rather than idling until the replan.
    f.buttons = 0
    b.replanAt = Math.min(b.replanAt, w.tick + ARRIVED_REPLAN_TICKS)
    return
  }
  const dx = next.x - p.x
  const dz = next.z - p.z
  const d = Math.sqrt(dx * dx + dz * dz) || 1
  f.moveX = Math.round((dx / d) * 127)
  f.moveZ = Math.round((dz / d) * 127)
  f.aim = radiansToAim(Math.atan2(dz, dx))
  // travelling: sprint on the long legs, and now and then slide into a corner or hop
  if (b.path.length > 2) {
    f.buttons |= BTN_SPRINT
    if (p.sprinting && b.slideAt <= w.tick && rng.next() < 0.02) {
      f.buttons |= BTN_CROUCH
      b.slideAt = w.tick + 80
    } else if (rng.next() < 0.006) {
      f.buttons |= BTN_JUMP
    }
  }
}

/**
 * A rally is a crowd, not a massacre: they circle the rally point and shoot (tracers, muzzle
 * flashes, sound) outward, away from the crowd, so it stays on its feet around you.
 */
export function rallyEngage(
  p: Player,
  b: BotBrain,
  f: InputFrame,
  options: { host: Player; rng: Rng },
): void {
  const { host, rng } = options
  const hx = host.x - p.x
  const hz = host.z - p.z
  const hd = Math.hypot(hx, hz) || 1
  f.aim = radiansToAim(Math.atan2(-hz, -hx) + rng.range(-RALLY_AIM_JITTER, RALLY_AIM_JITTER))
  f.buttons &= ~BTN_THROW
  const pull = hd > 5 ? 1 : 0
  f.moveX = Math.round(((hx / hd) * pull - (hz / hd) * b.strafe * 0.5) * 100)
  f.moveZ = Math.round(((hz / hd) * pull + (hx / hd) * b.strafe * 0.5) * 100)
}
