/**
 * Map pickups (§3.2): shotgun, rifle and dynamite at fixed spots from the layout, respawning 45 s
 * after they're taken. Equal access, nothing carried between lives. Server-authoritative like
 * everything else in the sim.
 */
import {
  BTN_THROW,
  NONE,
  SHOT_HIT,
  SHOT_RIFLE,
  SHOT_SHOTGUN,
  SHOT_WALL,
  WEAPON_REVOLVER,
  WEAPON_RIFLE,
  WEAPON_SHOTGUN,
} from '../../contract/town.ts'
import {
  commitShot,
  DEG,
  pressed,
  rayEnd,
  recordShot,
  rewindTime,
  type ShotRay,
  shotRay,
  spreadFor,
  strike,
  traceTargets,
} from './combat.ts'
import {
  DYNAMITE_DAMAGE,
  DYNAMITE_FUSE_TICKS,
  DYNAMITE_RADIUS,
  DYNAMITE_THROW_RANGE,
  PICKUP_RADIUS,
  PICKUP_RESPAWN_TICKS,
  RIFLE_DAMAGE,
  RIFLE_FIRE_MS,
  RIFLE_RANGE,
  RIFLE_ROUNDS,
  SHOTGUN_FIRE_MS,
  SHOTGUN_PELLET_DAMAGE,
  SHOTGUN_PELLETS,
  SHOTGUN_RANGE,
  SHOTGUN_SHELLS,
} from './constants.ts'
import { applyDamage } from './death.ts'
import { applyPropStrikes, type PropStrike, traceEnvironment } from './environment-response.ts'
import { BLOCK_SIGHT, hasLineOfSight, rayGrid } from './layout.ts'
import { aimRadians, inIframes, quantize, vaulting } from './move.ts'
import { hashSigned } from './rng.ts'
import { bloomAfterShot } from './spread.ts'
import { activePlayers, dist2, isProtected, type World } from './state.ts'
import { strikeTumbleweeds } from './tumbleweed-hits.ts'
import type { Player } from './types.ts'
import { shatterGlass } from './windows.ts'

/** Give `p` what's at a spot. False if they can't take it (already holding dynamite). */
function take(p: Player, kind: string): boolean {
  if (kind === 'dynamite') {
    if (p.dynamite > 0) {
      return false
    }
    p.dynamite = 1
    return true
  }
  const rifle = kind === 'rifle'
  p.weapon = rifle ? WEAPON_RIFLE : WEAPON_SHOTGUN
  p.weaponRounds = rifle ? RIFLE_ROUNDS : SHOTGUN_SHELLS
  p.deadEyeStart = -1
  return true
}
/** The first eligible player standing on a spot takes it. */
function claim(
  w: World,
  index: number,
  { x, y = 0, z, kind }: { x: number; y?: number; z: number; kind: string },
): number {
  for (const p of activePlayers(w)) {
    const free = p.alive && p.lingerUntil < 0 && p.showdown < 0 && Math.abs(p.y - y) <= 1.2
    if (free && dist2(p.x, p.z, x, z) <= PICKUP_RADIUS ** 2 && take(p, kind)) {
      w.events.push({ type: 'pickup_taken', spot: index, player: p.id })
      return p.id
    }
  }
  return -1
}
/** Walk over an available spot to take it. Spawn-protected players can take weapons. */
export function updatePickups(w: World): void {
  for (const pk of w.pickups) {
    const spot = w.layout.pickups[pk.spot]
    if (!spot) {
      continue
    }
    if (pk.availableAt === 0) {
      if (claim(w, pk.spot, spot) >= 0) {
        pk.availableAt = w.tick + PICKUP_RESPAWN_TICKS
      }
    } else if (w.tick >= pk.availableAt) {
      pk.availableAt = 0
      w.events.push({ type: 'pickup_ready', spot: pk.spot })
    }
  }
}
function spend(w: World, p: Player, intervalMs: number): void {
  p.weaponRounds--
  commitShot(w, p, intervalMs)
  if (p.weaponRounds <= 0) {
    p.weapon = WEAPON_REVOLVER
  }
}
function traceWeaponRays(
  w: World,
  p: Player,
  rays: readonly ShotRay[],
  opts: { time: number; damagePerHit: number },
) {
  const { time, damagePerHit } = opts
  const hits = new Map<number, number>()
  const propStrikes: PropStrike[] = []
  const traces: {
    ray: ShotRay
    range: number
    target: number
    wall: boolean
    sceneryHit: ReturnType<typeof traceEnvironment>['hit']
  }[] = []
  for (const ray of rays) {
    const scenery = traceEnvironment(w, ray)
    const wall = scenery.range
    shatterGlass(w, ray, wall)
    const hit = traceTargets(w, p, { ...ray, maxT: wall }, time)
    if (hit) {
      hits.set(hit.id, (hits.get(hit.id) ?? 0) + damagePerHit)
    } else {
      propStrikes.push({ hit: scenery.hit, ray, damage: damagePerHit })
    }
    traces.push({
      ray,
      range: hit?.t ?? wall,
      target: hit?.id ?? NONE,
      wall: wall < ray.maxT,
      sceneryHit: scenery.hit,
    })
  }
  return { hits, propStrikes, traces }
}
function fireRifle(w: World, p: Player, aim: number, viewTime: number): void {
  const spread = spreadFor(p)
  p.bloom = bloomAfterShot(WEAPON_RIFLE, p.bloom)
  spend(w, p, RIFLE_FIRE_MS)
  const jitter = hashSigned(w.seed, p.id, w.tick, p.stats.shots)
  const ray = {
    ...shotRay(p, aim, jitter * spread * DEG, jitter * spread * DEG * 0.6),
    maxT: RIFLE_RANGE,
  }
  const time = rewindTime(w, viewTime)
  const { traces, propStrikes } = traceWeaponRays(w, p, [ray], {
    time,
    damagePerHit: RIFLE_DAMAGE,
  })
  const t = traces[0]
  if (!t) {
    return
  }
  const hit = t.target !== NONE
  if (hit) {
    strike(w, p, { targetId: t.target, time, damage: RIFLE_DAMAGE, deadEye: false, aim })
  }
  const missFlag = t.wall ? SHOT_WALL : 0
  const flags = SHOT_RIFLE | (hit ? SHOT_HIT : missFlag)
  strikeTumbleweeds(w, [{ ray, range: t.range }], time)
  recordShot(w, p, ray, { range: t.range, target: t.target, flags })
  if (!hit) {
    applyPropStrikes(w, propStrikes)
  }
}
function fireShotgun(w: World, p: Player, aim: number, viewTime: number): void {
  const cone = spreadFor(p)
  spend(w, p, SHOTGUN_FIRE_MS)
  const time = rewindTime(w, viewTime)
  const rays = Array.from({ length: SHOTGUN_PELLETS }, (_, i) => {
    const lane = (i / (SHOTGUN_PELLETS - 1) - 0.5) * cone
    const jitter = hashSigned(w.seed, p.id, w.tick, i) * (cone / SHOTGUN_PELLETS / 2)
    return { ...shotRay(p, aim, (lane + jitter) * DEG, jitter * DEG * 0.4), maxT: SHOTGUN_RANGE }
  })
  const { hits, propStrikes, traces } = traceWeaponRays(w, p, rays, {
    time,
    damagePerHit: SHOTGUN_PELLET_DAMAGE,
  })
  let target = NONE
  let most = 0
  for (const [id, dmg] of hits) {
    strike(w, p, { targetId: id, time, damage: dmg, deadEye: false, aim })
    if (dmg > most) {
      most = dmg
      target = id
    }
  }
  const rep = traces.find((t) => t.target === target) ?? traces[0]
  if (rep) {
    const missFlag = rep.wall ? SHOT_WALL : 0
    const flags = SHOT_SHOTGUN | (target === NONE ? missFlag : SHOT_HIT)
    recordShot(w, p, rep.ray, {
      range: rep.range,
      target,
      flags,
      pellets: traces.map((t) => rayEnd(t.ray, t.range)),
    })
  }
  strikeTumbleweeds(w, traces, time)
  applyPropStrikes(w, propStrikes)
}
/** Fire the pickup weapon in hand. Assumes `canFire` passed and `p.weapon` isn't the revolver. */
export function firePickupWeapon(w: World, p: Player, aim: number, viewTime: number): void {
  if (p.weapon === WEAPON_RIFLE) {
    fireRifle(w, p, aim, viewTime)
  } else {
    fireShotgun(w, p, aim, viewTime)
  }
}
/** `BTN_THROW`: lob the stick along your aim, stopping short of walls. */
export function maybeThrow(w: World, p: Player, buttons: number, aim: number): void {
  const free =
    p.alive &&
    p.dynamite > 0 &&
    p.showdown < 0 &&
    p.lingerUntil < 0 &&
    p.rollTicks === 0 &&
    !vaulting(p)
  if (!(free && pressed(buttons, p.lastButtons, BTN_THROW))) {
    return
  }
  const a = aimRadians(aim)
  const dx = Math.cos(a)
  const dz = Math.sin(a)
  const reach = Math.max(
    0,
    rayGrid(w.grid, { ox: p.x, oz: p.z, dx, dz, maxDist: DYNAMITE_THROW_RANGE }, BLOCK_SIGHT) - 0.5,
  )
  const x = quantize(p.x + dx * reach)
  const z = quantize(p.z + dz * reach)
  p.dynamite = 0
  p.protectUntil = Math.min(p.protectUntil, w.tick)
  w.fuses.push({ by: p.id, x, z, explodeAt: w.tick + DYNAMITE_FUSE_TICKS })
  w.events.push({ type: 'dynamite_thrown', player: p.id, x, z, fuseTicks: DYNAMITE_FUSE_TICKS })
}
/** Blow lit fuses: 80 damage within 4 m behind no wall. Showdown rings and i-frames are immune. */
export function updateFuses(w: World): void {
  const due = w.fuses.filter((f) => w.tick >= f.explodeAt)
  if (due.length === 0) {
    return
  }
  w.fuses = w.fuses.filter((f) => w.tick < f.explodeAt)
  for (const f of due) {
    w.events.push({ type: 'explosion', by: f.by, x: f.x, z: f.z })
    for (const target of activePlayers(w)) {
      const inRange = dist2(f.x, f.z, target.x, target.z) <= DYNAMITE_RADIUS ** 2
      const immune =
        !target.alive || isProtected(w, target) || target.showdown >= 0 || inIframes(target)
      if (!inRange || immune || !hasLineOfSight(w.grid, f, target)) {
        continue
      }
      // The thrower may have left; then the blast is nobody's kill.
      const thrower = w.players[f.by]
      applyDamage(w, target, thrower && !thrower.gone ? thrower : target, {
        amount: DYNAMITE_DAMAGE,
        deadEye: false,
      })
    }
  }
}
