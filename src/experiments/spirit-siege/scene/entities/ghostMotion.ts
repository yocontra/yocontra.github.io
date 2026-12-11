import type { RefObject } from 'react'
import type { Group, Mesh, Object3D } from 'three'
import type { GhostType } from '../../types.ts'

export interface GhostRigRefs {
  headRef: RefObject<Group | null>
  armLRef: RefObject<Group | null>
  armRRef: RefObject<Group | null>
  propPendulumRef: RefObject<Group | null>
  tailOrShawlRef: RefObject<Group | null>
  ornamentRef: RefObject<Group | null>
  crownRef: RefObject<Group | null>
  jawRef: RefObject<Group | null>
  twinARef: RefObject<Group | null>
  twinBRef: RefObject<Group | null>
  tetherRef: RefObject<Mesh | null>
  heartRef: RefObject<Mesh | null>
  sailRef: RefObject<Mesh | null>
}

export interface GhostMeshProps {
  bodyColor: string
  emissiveColor: string
  opacity: number
  isHidden: boolean
  isHitFlash: boolean
  isWeak: boolean
  hpRatio: number
  rigRefs: GhostRigRefs
}

export interface MotionParams {
  type: GhostType
  t: number
  spawnScale: number
  hitTilt: number
  chillShiver: number
  isHidden: boolean
}

const rSet = (r: RefObject<Object3D | null>, x: number, y: number, z: number) =>
  r.current?.rotation.set(x, y, z)
const rot1 = (r: RefObject<Object3D | null>, ax: 'x' | 'y' | 'z', v: number) => {
  if (r.current) {
    r.current.rotation[ax] = v
  }
}
const mv = (
  root: Group,
  [px, py, pz]: readonly [number, number, number],
  [rx, ry, rz]: readonly [number, number, number],
  sc: number | readonly [number, number, number],
) => {
  root.position.set(px, py, pz)
  root.rotation.set(rx, ry, rz)
  if (typeof sc === 'number') {
    root.scale.setScalar(sc)
  } else {
    root.scale.set(sc[0], sc[1], sc[2])
  }
}

const ROOT_MOTION: Partial<Record<GhostType, (root: Group, p: MotionParams) => void>> = {
  fast: (root, { t, spawnScale, hitTilt, chillShiver }) => {
    const [weave, bank, st] = [Math.sin(t * 6.4), Math.cos(t * 6.4), 1 + Math.sin(t * 8.2) * 0.08]
    mv(
      root,
      [weave * 0.22 + chillShiver, 0.12 + Math.sin(t * 8.2) * 0.08, 0],
      [0.32 + hitTilt + Math.sin(t * 5.2) * 0.06, 0, -bank * 0.32],
      [spawnScale / Math.sqrt(st), spawnScale * st, spawnScale * (1.06 + Math.abs(weave) * 0.08)],
    )
  },
  lantern: (root, { t, spawnScale, hitTilt, chillShiver }) => {
    const br = Math.sin(t * 3.4) * 0.04
    mv(
      root,
      [Math.sin(t * 2.1) * 0.08 + chillShiver, 0.16 + Math.sin(t * 3.4) * 0.08, 0],
      [0.05 + hitTilt + Math.sin(t * 2.4) * 0.04, 0, Math.cos(t * 2.1) * 0.07],
      [spawnScale * (1 - br * 0.4), spawnScale * (1 + br), spawnScale * (1 - br * 0.4)],
    )
  },
  heavy: (root, { t, spawnScale, hitTilt, chillShiver }) => {
    const stomp = Math.abs(Math.sin(t * 2.6))
    const xz = spawnScale * (1 + (1 - stomp) * 0.035)
    mv(
      root,
      [chillShiver, stomp * 0.13 + 0.1, 0],
      [0.06 + hitTilt + stomp * 0.04, 0, Math.sin(t * 2.6) * 0.09],
      [xz, spawnScale * (1 - (1 - stomp) * 0.035), xz],
    )
  },
  sneaky: (root, { t, spawnScale, hitTilt, chillShiver, isHidden }) =>
    mv(
      root,
      [
        Math.sin(t * 3.6) * 0.14 + (isHidden ? Math.sin(t * 16) * 0.08 : 0) + chillShiver,
        0.14 + Math.sin(t * 4.4) * 0.08,
        0,
      ],
      [0.12 + hitTilt, Math.sin(t * 2.8) * 0.14, Math.cos(t * 3.6) * 0.08],
      [
        spawnScale * (isHidden ? 0.88 + Math.sin(t * 12) * 0.07 : 1),
        spawnScale * (1.03 + Math.sin(t * 4.4) * 0.05),
        spawnScale,
      ],
    ),
  iron: (root, { t, spawnScale, hitTilt, chillShiver }) =>
    mv(
      root,
      [chillShiver, 0.08 + Math.abs(Math.sin(t * 3.0)) * 0.08, 0],
      [0.05 + hitTilt, 0, Math.sin(t * 3.0) * 0.09],
      spawnScale,
    ),
  regen: (root, { t, spawnScale, hitTilt, chillShiver }) =>
    mv(
      root,
      [Math.sin(t * 2.4) * 0.08 + chillShiver, 0.14 + Math.sin(t * 3.8) * 0.08, 0],
      [0.06 + hitTilt, 0, Math.cos(t * 2.4) * 0.07],
      spawnScale * (1 + Math.max(0, Math.sin(t * 4.8)) ** 4 * 0.08),
    ),
  wraith_knight: (root, { t, spawnScale, hitTilt, chillShiver }) =>
    mv(
      root,
      [chillShiver, 0.16 + Math.abs(Math.sin(t * 7.2)) * 0.22, 0],
      [0.12 + Math.sin(t * 7.2) * 0.1 + hitTilt, 0, Math.cos(t * 7.2) * 0.06],
      spawnScale,
    ),
  split: (root, { t, spawnScale, hitTilt, chillShiver }) =>
    mv(
      root,
      [chillShiver, 0.14 + Math.sin(t * 4.2) * 0.08, 0],
      [hitTilt, 0, Math.sin(t * 3.8) * 0.06],
      spawnScale,
    ),
}

const shipMotion =
  (baseY: number) =>
  (root: Group, { t, spawnScale, hitTilt, chillShiver }: MotionParams) =>
    mv(
      root,
      [chillShiver, baseY + Math.sin(t * 1.8) * 0.12, 0],
      [Math.sin(t * 1.8) * 0.05 + hitTilt * 0.28, 0, Math.sin(t * 1.35) * 0.065],
      spawnScale,
    )
const floatMotion =
  (freq: number) =>
  (root: Group, { t, spawnScale, hitTilt, chillShiver }: MotionParams) =>
    mv(
      root,
      [Math.sin(t * 2.5) * 0.09 + chillShiver, 0.14 + Math.sin(t * freq) * 0.09, 0],
      [0.08 + hitTilt, 0, Math.cos(t * 2.5) * 0.08],
      spawnScale,
    )
ROOT_MOTION.ship = shipMotion(0.32)
ROOT_MOTION.dreadnought = shipMotion(0.56)
ROOT_MOTION.ember = floatMotion(4.2)
ROOT_MOTION.frost = floatMotion(4.2)
ROOT_MOTION.porcelain = floatMotion(2.8)

export function updateGhostRootMotion(root: Group, p: MotionParams): void {
  const fn = ROOT_MOTION[p.type]
  if (fn) {
    fn(root, p)
    return
  }
  const br = Math.sin(p.t * 2.2) * 0.04
  mv(
    root,
    [p.chillShiver, Math.sin(p.t * 2.2) * 0.15 + 0.16, 0],
    [0.05 + p.hitTilt + Math.sin(p.t * 1.8) * 0.05, 0, Math.sin(p.t * 1.5) * 0.06],
    [p.spawnScale * (1 - br * 0.35), p.spawnScale * (1 + br), p.spawnScale * (1 - br * 0.35)],
  )
}

function updateBossSecondary(r: GhostRigRefs, t: number): void {
  rSet(r.headRef, 0, Math.sin(t * 1.1) * 0.18, Math.sin(t * 1.5) * 0.04)
  if (r.crownRef.current) {
    r.crownRef.current.position.y = 2.54 + Math.sin(t * 2.4) * 0.06
    r.crownRef.current.rotation.z = Math.sin(t * 1.6) * 0.05
  }
  if (r.jawRef.current) {
    const roar = Math.max(0, Math.sin(t * 2.1)) ** 2
    r.jawRef.current.position.y = -0.28 - roar * 0.09
    r.jawRef.current.rotation.x = roar * 0.4
  }
  rSet(r.tailOrShawlRef, 0.08 + Math.sin(t * 2.6) * 0.1, Math.sin(t * 1.8) * 0.08, 0)
  rSet(r.armRRef, -0.22 + Math.sin(t * 2.2) * 0.3, 0, -0.14 + Math.cos(t * 2.2) * 0.1)
  rSet(r.armLRef, 0.24 + Math.sin(t * 2.2 + 1.5) * 0.26, 0, 0.12 + Math.sin(t * 1.9) * 0.08)
  if (r.ornamentRef.current) {
    r.ornamentRef.current.rotation.y = t * 1.45
    const ch = r.ornamentRef.current.children
    for (let ci = 1; ci < ch.length; ci++) {
      ch[ci].position.y = 0.15 + Math.sin(t * 3.4 + ci * 2.1) * 0.3
    }
  }
}

const SECONDARY_ANIM: Partial<Record<GhostType, (r: GhostRigRefs, t: number) => void>> = {
  fast: (r, t) => {
    rSet(r.tailOrShawlRef, Math.cos(t * 9.5) * 0.16, Math.sin(t * 12.5) * 0.42, 0)
    rot1(r.armLRef, 'x', 0.7 + Math.sin(t * 11) * 0.35)
    rot1(r.armRRef, 'x', 0.7 - Math.sin(t * 11) * 0.35)
  },
  lantern: (r, t) => {
    rot1(r.armRRef, 'x', Math.sin(t * 3.1) * 0.2)
    rot1(r.armLRef, 'x', Math.sin(t * 3.1 + 1.8) * 0.24)
    rSet(r.propPendulumRef, Math.cos(t * 2.8 - 0.5) * 0.2, 0, Math.sin(t * 3.4 - 0.8) * 0.32)
    rSet(r.headRef, 0, Math.sin(t * 1.6) * 0.1, Math.sin(t * 2.3) * 0.07)
  },
  heavy: (r, t) => {
    rot1(r.headRef, 'y', Math.sin(t * 1.4) * 0.32)
    rot1(r.armRRef, 'x', Math.sin(t * 2.6) * 0.42)
    rot1(r.armLRef, 'x', -Math.sin(t * 2.6) * 0.3)
    rSet(r.propPendulumRef, Math.cos(t * 2.6 - 0.9) * 0.35, 0, Math.sin(t * 3.2 - 0.7) * 0.45)
    rot1(r.ornamentRef, 'y', t * 1.4)
  },
  sneaky: (r, t) => {
    const pulse = Math.sin(t * 1.7)
    let tilt = Math.sin(t * 3.2) * 0.06
    if (pulse > 0.55) {
      tilt = 0.24
    } else if (pulse < -0.65) {
      tilt = -0.22
    }
    rot1(r.headRef, 'z', tilt)
    rSet(r.tailOrShawlRef, Math.sin(t * 4.4) * 0.16, Math.sin(t * 5.8) * 0.25, 0)
    rot1(r.armLRef, 'x', Math.sin(t * 4.2) * 0.28)
    rot1(r.armRRef, 'x', Math.sin(t * 4.2 + 1.4) * 0.28)
    rot1(r.ornamentRef, 'y', -t * 2.4)
  },
  split: (r, t) => {
    const [orbAng, spread] = [t * 2.4, 0.36 + Math.sin(t * 4.8) * 0.07]
    const [ox, oz] = [Math.cos(orbAng) * spread, Math.sin(orbAng) * spread * 0.58]
    if (r.twinARef.current) {
      r.twinARef.current.position.set(-ox, 0.06 + Math.sin(t * 5.4) * 0.09, -oz)
      r.twinARef.current.rotation.z = Math.sin(t * 5.4) * 0.16
    }
    if (r.twinBRef.current) {
      r.twinBRef.current.position.set(ox, 0.1 + Math.cos(t * 5.4) * 0.09, oz)
      r.twinBRef.current.rotation.z = -Math.cos(t * 5.4) * 0.16
    }
    if (r.tetherRef.current) {
      r.tetherRef.current.rotation.set(t * 5.0, -orbAng, 0)
      r.tetherRef.current.scale.set(spread / 0.28, 1, 1)
    }
  },
  boss: updateBossSecondary,
  regen: (r, t) => {
    if (r.heartRef.current) {
      r.heartRef.current.scale.setScalar(
        1 +
          Math.max(0, Math.sin(t * 4.8)) ** 6 * 0.34 +
          Math.max(0, Math.sin(t * 4.8 - 0.7)) ** 6 * 0.22,
      )
      r.heartRef.current.rotation.y = Math.sin(t * 2.2) * 0.35
    }
    rot1(r.ornamentRef, 'y', t * 2.2)
  },
  ship: (r, t) => {
    r.sailRef.current?.scale.set(1, 1, 1 + Math.sin(t * 3.2) * 0.22)
    rot1(r.propPendulumRef, 'z', Math.sin(t * 2.8) * 0.26)
  },
  dreadnought: (r, t) => rot1(r.ornamentRef, 'z', t * 7.5),
}

const ORNAMENT_Y_RATE: Partial<Record<GhostType, number>> = { iron: -1.2, wraith_knight: 3.2 }

export function updateGhostSecondaryAnim(type: GhostType, r: GhostRigRefs, t: number): void {
  const fn = SECONDARY_ANIM[type]
  if (fn) {
    fn(r, t)
    return
  }
  rot1(r.ornamentRef, 'y', t * (ORNAMENT_Y_RATE[type] ?? 1.9))
}
