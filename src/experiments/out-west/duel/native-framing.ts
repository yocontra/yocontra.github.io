import { math, Vec3 } from 'playcanvas'
import { FEEL } from '../data/feel.ts'
import type { DuelActor } from './native-actor.ts'
import {
  blendPose,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  type Framing,
  fitFov,
  orbitPose,
  type Pose,
  twoShot,
  V,
} from './native-camera.ts'
import type { NativeDirector } from './native-director.ts'
import { pos as at, reduced } from './native-moments.ts'

const portrait = (d: NativeDirector): boolean =>
  d.game.app.graphicsDevice.width < d.game.app.graphicsDevice.height
const aspect = (d: NativeDirector): number =>
  d.game.app.graphicsDevice.width / Math.max(1, d.game.app.graphicsDevice.height)
const sideOff = (d: NativeDirector): number => (portrait(d) ? 0.9 : 1.25)
const restFov = (d: NativeDirector): number => (portrait(d) ? 50 : FEEL.fovRest)
export function headOf(actor: DuelActor): Vec3 {
  return (
    actor.model.findByName('Head')?.getPosition().clone() ??
    actor.root
      .getPosition()
      .clone()
      .add(V(0, 1.6, 0))
  )
}
const muzzleOf = (actor: DuelActor): Vec3 =>
  actor.muzzle()?.position.clone() ??
  actor.root
    .getPosition()
    .clone()
    .add(V(-0.3, 1.3, 0.4))
export function titleShot(d: NativeDirector): void {
  d.rig.cut(
    'title',
    (t) => {
      const e = reduced(d) ? 1 : easeInOutCubic(clamp01(t / 14))
      return {
        pos: V(math.lerp(0.5, 2.2, e), math.lerp(19, 2, e), math.lerp(56, 18, e)),
        look: V(0, math.lerp(9, 1.6, e), math.lerp(0, -12, e)),
        fov: math.lerp(38, 42, e),
        handheld: 0.15,
      }
    },
    0,
    'hub',
  )
}
export function posterShot(d: NativeDirector): void {
  let anchor: ReturnType<NativeDirector['arenas']['posterAnchor']> = null
  d.rig.cut('poster', (t) => {
    anchor ??= d.arenas.posterAnchor()
    const center = anchor?.center ?? V(-8.08, 1.75, -2.5)
    const normal = anchor?.normal ?? V(1, 0, 0)
    const k = easeOutCubic(clamp01(t / 2.2))
    const slam = t < FEEL.posterSlam ? 0.6 * (1 - easeOutCubic(t / FEEL.posterSlam)) : 0
    return {
      pos: center.clone().add(normal.clone().mulScalar(math.lerp(2.1, 1.35, k) + slam)),
      look: center.clone(),
      fov: portrait(d) ? 52 : 35,
      handheld: 0.2,
    }
  })
}
export function backToBackShot(d: NativeDirector): void {
  const far = portrait(d) ? 6.4 : 3.4
  d.rig.cut('b2b', (t) => ({
    pos: V(far - Math.min(t, 3) * 0.12, 1.15, 0.4),
    look: V(0, 1.1, 0),
    fov: portrait(d) ? 40 : 38,
    handheld: 0.3,
  }))
}
export function walkShot(d: NativeDirector): void {
  d.rig.cut(
    'walk',
    () => {
      const P = at(d.player, V(0, 0, -0.4))
      return {
        pos: V(P.x + sideOff(d), 1.3, P.z - (portrait(d) ? 5.2 : 4.6)),
        look: V(P.x + sideOff(d) * 0.2, 1.15, P.z + 2.5),
        fov: portrait(d) ? 52 : FEEL.fovWalk,
        handheld: 0.25,
      }
    },
    1.4,
  )
}
function waitPush(d: NativeDirector): number {
  return !d.pushing || reduced(d) ? 0 : 0.9 * (1 - Math.exp(-(d.realTime - d.pushStart) / 4))
}
function startPush(d: NativeDirector, name: string, fn: () => Pose, blend: number) {
  d.pushing = name === 'wait'
  d.pushStart = d.realTime
  d.rig.cut(name, fn, blend)
}
export function standoffShot(d: NativeDirector, dolly: boolean, blend: number): void {
  startPush(
    d,
    dolly ? 'wait' : 'stop',
    () => {
      const P = at(d.player, V(0, 0, -4))
      const E = at(d.enemy, V(0, 0, P.z + 9))
      const k = waitPush(d)
      const side = sideOff(d)
      return {
        pos: V(P.x + side * (1 - k * 0.15), 1.32, P.z - (portrait(d) ? 6.2 : 5.4) + k),
        look: V(P.x + side * 0.22, 1.2, math.lerp(P.z, E.z, 0.5)),
        fov: portrait(d) ? 46 : FEEL.fovWait,
        handheld: 0.15,
      }
    },
    blend,
  )
}
function bossPose(d: NativeDirector, push: number, fovIn: number): Pose {
  const P = at(d.player, V(0, 0, 44))
  const narrow = portrait(d)
  const pos = V(P.x - (narrow ? 0.55 : 0.9), 1.05, P.z - 2.6 + push)
  const pitch = (narrow ? 15 : 13) * math.DEG_TO_RAD
  return {
    pos,
    look: V(pos.x + (narrow ? 0.55 : 1.1), pos.y + Math.tan(pitch) * 10, pos.z + 10),
    fov: (narrow ? 60 : 44) - fovIn,
    handheld: 0.15,
  }
}
export const otsShot = (d: NativeDirector, dolly: boolean, blend = 0.9): void =>
  startPush(d, dolly ? 'wait' : 'ots', () => bossPose(d, waitPush(d) * 0.5, 0), blend)
export function clockInsert(d: NativeDirector, seconds: number): void {
  const face = d.arenas.clockFace()
  if (!face) {
    return
  }
  d.clockInsertUntil = d.realTime + seconds
  d.rig.cut('clock', (t) => ({
    pos: V(
      face.x + 0.4,
      face.y - 0.7,
      face.z - 5.6 + easeInOutCubic(clamp01(t / Math.max(0.1, seconds))) * 0.35,
    ),
    look: face.clone(),
    fov: portrait(d) ? 60 : 26,
  }))
}
function underbossCallPose(d: NativeDirector, k: number): Pose | null {
  const r = d.rifleman
  const e = d.enemy
  if (!(r && d.riflemanAlive && e)) {
    return null
  }
  const P = at(d.player, V())
  const pos = V(P.x - 1, 1.75, P.z - 3.2)
  const eHead = headOf(e)
  const rHead = headOf(r)
  const look = new Vec3().lerp(eHead, rHead, 0.5)
  const fov = math.clamp(
    fitFov(pos, look, [eHead, rHead, V(eHead.x, 0.2, eHead.z)], aspect(d)),
    restFov(d),
    80,
  )
  return { pos, look, fov: fov - (reduced(d) ? 0 : k * 2), handheld: 0.1 }
}
const PORTRAIT_CALL_FOV = 38
export function callShot(d: NativeDirector): void {
  const start = d.realTime
  const boss = d.outlaw.gimmick === 'boss'
  const push0 = boss ? waitPush(d) * 0.5 : 0
  d.rig.cut('call', () => {
    const k = reduced(d)
      ? 0
      : easeInOutCubic(clamp01(((d.realTime - start) * 1000) / FEEL.callPushMs))
    if (boss) {
      return bossPose(d, push0, k * (FEEL.fovRest - FEEL.fovCall))
    }
    const under = d.outlaw.gimmick === 'underboss' ? underbossCallPose(d, k) : null
    if (under) {
      return under
    }
    const P = at(d.player, V())
    const E = at(d.enemy, V(0, 0, 10))
    const narrow = portrait(d)
    const baseFov = narrow ? PORTRAIT_CALL_FOV : restFov(d)
    const zoom = narrow ? 4 : FEEL.fovRest - FEEL.fovCall
    const red = reduced(d)
    return {
      pos: narrow ? V(P.x - 0.34, 1.86, P.z - 3.1) : V(P.x - 0.8, 1.55, P.z - 2.3),
      look: narrow ? V(E.x + 0.12, 1.2, E.z) : V(-Math.abs(E.z - P.z) * 0.1, 1.4, E.z),
      fov: red ? baseFov : math.lerp(baseFov, baseFov - zoom, k),
      ...(red && narrow ? { handheld: 0 } : {}),
      ...(red ? {} : { handheld: 0.1 }),
    }
  })
}
function drift(f: Framing, focus: Vec3, t: number, orbit: number): Pose {
  const k = easeInOutCubic(clamp01(t / 3.2))
  const a = orbit * k
  const cs = Math.cos(a)
  const sn = Math.sin(a)
  const turn = (p: Vec3): Vec3 => {
    const rel = p.clone().sub(focus)
    return V(rel.x * cs + rel.z * sn, rel.y, -rel.x * sn + rel.z * cs).add(focus)
  }
  const pos = turn(f.pos)
  const look = turn(f.look)
  pos.lerp(pos, look, 0.035 * k)
  return { pos, look, fov: f.fov, handheld: 0.08 }
}
const roofPose = (R: Vec3, dy: number, look: Vec3, fov: number): Pose => ({
  pos: V(R.x - 5, R.y + dy, R.z - 5),
  look,
  fov,
  ...(dy > 0.5 ? { handheld: 0.08 } : {}),
})
function swingCut(
  d: NativeDirector,
  name: string,
  opts: { fallbackZ: number; orbit: number; roofFocus?: DuelActor | null },
): void {
  const { fallbackZ, orbit, roofFocus } = opts
  const start = d.realTime
  const E0 = at(d.enemy, V(0, 0, fallbackZ))
  const P = at(d.player, V())
  const shot = twoShot(P, E0, aspect(d))
  const fwd = V(E0.x - P.x, 0, E0.z - P.z).normalize()
  const bend = V(-fwd.z, 0, fwd.x).mulScalar(portrait(d) ? 0.3 : 0.45)
  bend.y = 0.12
  const sw = {
    from: d.rig.pose(),
    pivot: d.player ? muzzleOf(d.player) : P.add(V(0, 1.3, 0)),
    bend,
  }
  const lead = reduced(d) ? 0 : FEEL.shotSwingHold + FEEL.shotSwingSeconds
  const roofFor = d.killDur * 0.45 + FEEL.killCamLead
  d.rig.cut(name, () => {
    const t = d.realTime - start
    if (roofFocus) {
      const main = drift(shot, E0, t, orbit)
      const R = roofFocus.root.getPosition()
      const rp = roofPose(R, 0.4, V(R.x, R.y + 1, R.z), 40)
      if (t < roofFor) {
        return rp
      }
      return blendPose(rp, main, easeInOutCubic(clamp01((t - roofFor) / 0.8)), 0.08)
    }
    const main = drift(shot, E0, Math.max(0, t - lead), orbit)
    if (reduced(d) || t >= lead) {
      return main
    }
    return orbitPose(sw.from, main, {
      pivot: sw.pivot,
      k: easeInOutCubic(clamp01((t - FEEL.shotSwingHold) / FEEL.shotSwingSeconds)),
      bend: sw.bend,
    })
  })
}
export const killShot = (d: NativeDirector): void =>
  swingCut(d, 'kill', {
    fallbackZ: 10,
    orbit: d.killOrbit,
    roofFocus: d.outlaw.gimmick === 'underboss' ? d.rifleman : null,
  })
export function secondTargetShot(d: NativeDirector, who: 0 | 1): void {
  const start = d.realTime
  d.rig.cut(
    'second',
    () => {
      const t = d.realTime - start
      const target = who === 1 ? d.rifleman : d.enemy
      const P = at(d.player, V())
      if (!target) {
        return { pos: V(P.x - 0.8, 1.55, P.z - 2.3), look: V(0, 1.4, P.z + 8), fov: 42 }
      }
      const head = headOf(target)
      if (who === 1) {
        return roofPose(target.root.getPosition(), 1.1, head, 38)
      }
      return {
        pos: V(P.x - 0.7, 1.55, P.z - 2.1 + Math.min(0.3, t * 0.04)),
        look: head,
        fov: math.lerp(restFov(d), 40, Math.min(1, t * 2)),
        handheld: 0.12,
      }
    },
    0.35,
  )
}
export const cowardShot = (d: NativeDirector): void =>
  swingCut(d, 'coward', { fallbackZ: 3, orbit: 0 })
const DEATH_CLEARANCE = 2.2
function clearOfActors(d: NativeDirector, pos: Vec3, away: Vec3): void {
  const a = d.enemy
  if (!a?.root.enabled || a === d.player) {
    return
  }
  const A = a.root.getPosition()
  const off = V(pos.x - A.x, 0, pos.z - A.z)
  const dist = off.length()
  if (dist >= DEATH_CLEARANCE || pos.y > A.y + 2) {
    return
  }
  const dir = dist > 1e-3 ? off.mulScalar(1 / dist) : V(away.x, 0, away.z).normalize()
  pos.x = A.x + dir.x * DEATH_CLEARANCE
  pos.z = A.z + dir.z * DEATH_CLEARANCE
}
export function deathShot(d: NativeDirector): void {
  const P0 = at(d.player, V())
  d.rig.cut(
    'death',
    (t) => {
      const E = at(d.enemy, V(0, 0, 10))
      const facing = Math.sign(E.z - P0.z) || 1
      const k = reduced(d) ? 0 : easeInOutCubic(clamp01(t / FEEL.loseFall))
      const pos = V(P0.x, math.lerp(1.62, 0.55, k), P0.z + facing * 0.1)
      clearOfActors(d, pos, V(0, 0, -facing))
      return {
        pos,
        look: V(E.x, math.lerp(1.5, 1.0, k), E.z),
        fov: 42,
        roll: 22 * math.DEG_TO_RAD * k,
        handheld: 0.15,
      }
    },
    reduced(d) ? 0.35 : FEEL.loseBlend,
  )
}
export function endShot(d: NativeDirector): void {
  const face = d.arenas.clockFace() ?? V(0, 12, 60)
  d.rig.cut(
    'end',
    (t) => {
      const k = easeInOutCubic(clamp01(t / 10))
      return {
        pos: V(3, math.lerp(1.6, 22, k), math.lerp(30, 10, k) + (face.z - 64)),
        look: V(0, math.lerp(4, 14, k), face.z),
        fov: 45,
      }
    },
    1.5,
  )
}
