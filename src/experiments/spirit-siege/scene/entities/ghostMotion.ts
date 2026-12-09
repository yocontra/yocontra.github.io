import type { RefObject } from 'react'
import type { Group, Mesh } from 'three'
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

export function updateGhostRootMotion(root: Group, p: MotionParams): void {
  const { type, t, spawnScale, hitTilt, chillShiver, isHidden } = p
  switch (type) {
    case 'fast': {
      const weave = Math.sin(t * 6.4)
      const bank = Math.cos(t * 6.4)
      root.position.set(weave * 0.22 + chillShiver, 0.12 + Math.sin(t * 8.2) * 0.08, 0)
      root.rotation.set(0.32 + hitTilt + Math.sin(t * 5.2) * 0.06, 0, -bank * 0.32)
      const stretch = 1 + Math.sin(t * 8.2) * 0.08
      root.scale.set(
        spawnScale * (1 / Math.sqrt(stretch)),
        spawnScale * stretch,
        spawnScale * (1.06 + Math.abs(weave) * 0.08),
      )
      return
    }
    case 'lantern': {
      root.position.set(Math.sin(t * 2.1) * 0.08 + chillShiver, 0.16 + Math.sin(t * 3.4) * 0.08, 0)
      root.rotation.set(0.05 + hitTilt + Math.sin(t * 2.4) * 0.04, 0, Math.cos(t * 2.1) * 0.07)
      const breath = Math.sin(t * 3.4) * 0.04
      root.scale.set(
        spawnScale * (1 - breath * 0.4),
        spawnScale * (1 + breath),
        spawnScale * (1 - breath * 0.4),
      )
      return
    }
    case 'heavy': {
      const stomp = Math.abs(Math.sin(t * 2.6))
      root.position.set(chillShiver, stomp * 0.13 + 0.1, 0)
      root.rotation.set(0.06 + hitTilt + stomp * 0.04, 0, Math.sin(t * 2.6) * 0.09)
      root.scale.set(
        spawnScale * (1 + (1 - stomp) * 0.035),
        spawnScale * (1 - (1 - stomp) * 0.035),
        spawnScale * (1 + (1 - stomp) * 0.035),
      )
      return
    }
    case 'sneaky': {
      const ripple = isHidden ? Math.sin(t * 16) * 0.08 : 0
      root.position.set(
        Math.sin(t * 3.6) * 0.14 + ripple + chillShiver,
        0.14 + Math.sin(t * 4.4) * 0.08,
        0,
      )
      root.rotation.set(0.12 + hitTilt, Math.sin(t * 2.8) * 0.14, Math.cos(t * 3.6) * 0.08)
      root.scale.set(
        spawnScale * (isHidden ? 0.88 + Math.sin(t * 12) * 0.07 : 1.0),
        spawnScale * (1.03 + Math.sin(t * 4.4) * 0.05),
        spawnScale,
      )
      return
    }
    case 'iron': {
      root.position.set(chillShiver, 0.08 + Math.abs(Math.sin(t * 3.0)) * 0.08, 0)
      root.rotation.set(0.05 + hitTilt, 0, Math.sin(t * 3.0) * 0.09)
      root.scale.setScalar(spawnScale)
      return
    }
    case 'regen': {
      const beat = Math.max(0, Math.sin(t * 4.8)) ** 4
      root.position.set(Math.sin(t * 2.4) * 0.08 + chillShiver, 0.14 + Math.sin(t * 3.8) * 0.08, 0)
      root.rotation.set(0.06 + hitTilt, 0, Math.cos(t * 2.4) * 0.07)
      root.scale.setScalar(spawnScale * (1 + beat * 0.08))
      return
    }
    case 'ship':
    case 'dreadnought': {
      const lift = type === 'dreadnought' ? 0.56 : 0.32
      root.position.set(chillShiver, lift + Math.sin(t * 1.8) * 0.12, 0)
      root.rotation.set(Math.sin(t * 1.8) * 0.05 + hitTilt * 0.28, 0, Math.sin(t * 1.35) * 0.065)
      root.scale.setScalar(spawnScale)
      return
    }
    case 'wraith_knight': {
      root.position.set(chillShiver, 0.16 + Math.abs(Math.sin(t * 7.2)) * 0.22, 0)
      root.rotation.set(0.12 + Math.sin(t * 7.2) * 0.1 + hitTilt, 0, Math.cos(t * 7.2) * 0.06)
      root.scale.setScalar(spawnScale)
      return
    }
    case 'ember':
    case 'frost':
    case 'porcelain': {
      const rate = type === 'porcelain' ? 2.8 : 4.2
      root.position.set(Math.sin(t * 2.5) * 0.09 + chillShiver, 0.14 + Math.sin(t * rate) * 0.09, 0)
      root.rotation.set(0.08 + hitTilt, 0, Math.cos(t * 2.5) * 0.08)
      root.scale.setScalar(spawnScale)
      return
    }
    case 'split': {
      root.position.set(chillShiver, 0.14 + Math.sin(t * 4.2) * 0.08, 0)
      root.rotation.set(hitTilt, 0, Math.sin(t * 3.8) * 0.06)
      root.scale.setScalar(spawnScale)
      return
    }
    default: {
      root.position.set(chillShiver, Math.sin(t * 2.2) * 0.15 + 0.16, 0)
      root.rotation.set(0.05 + hitTilt + Math.sin(t * 1.8) * 0.05, 0, Math.sin(t * 1.5) * 0.06)
      const breath = Math.sin(t * 2.2) * 0.04
      root.scale.set(
        spawnScale * (1 - breath * 0.35),
        spawnScale * (1 + breath),
        spawnScale * (1 - breath * 0.35),
      )
    }
  }
}

function updateFastSecondary(rigRefs: GhostRigRefs, t: number): void {
  if (rigRefs.tailOrShawlRef.current) {
    rigRefs.tailOrShawlRef.current.rotation.y = Math.sin(t * 12.5) * 0.42
    rigRefs.tailOrShawlRef.current.rotation.x = Math.cos(t * 9.5) * 0.16
  }
  if (rigRefs.armLRef.current) {
    rigRefs.armLRef.current.rotation.x = 0.7 + Math.sin(t * 11) * 0.35
  }
  if (rigRefs.armRRef.current) {
    rigRefs.armRRef.current.rotation.x = 0.7 - Math.sin(t * 11) * 0.35
  }
}

function updateLanternSecondary(rigRefs: GhostRigRefs, t: number): void {
  if (rigRefs.armRRef.current) {
    rigRefs.armRRef.current.rotation.x = Math.sin(t * 3.1) * 0.2
  }
  if (rigRefs.armLRef.current) {
    rigRefs.armLRef.current.rotation.x = Math.sin(t * 3.1 + 1.8) * 0.24
  }
  if (rigRefs.propPendulumRef.current) {
    rigRefs.propPendulumRef.current.rotation.z = Math.sin(t * 3.4 - 0.8) * 0.32
    rigRefs.propPendulumRef.current.rotation.x = Math.cos(t * 2.8 - 0.5) * 0.2
  }
  if (rigRefs.headRef.current) {
    rigRefs.headRef.current.rotation.z = Math.sin(t * 2.3) * 0.07
    rigRefs.headRef.current.rotation.y = Math.sin(t * 1.6) * 0.1
  }
}

function updateHeavySecondary(rigRefs: GhostRigRefs, t: number): void {
  if (rigRefs.headRef.current) {
    rigRefs.headRef.current.rotation.y = Math.sin(t * 1.4) * 0.32
  }
  if (rigRefs.armRRef.current) {
    rigRefs.armRRef.current.rotation.x = Math.sin(t * 2.6) * 0.42
  }
  if (rigRefs.armLRef.current) {
    rigRefs.armLRef.current.rotation.x = -Math.sin(t * 2.6) * 0.3
  }
  if (rigRefs.propPendulumRef.current) {
    rigRefs.propPendulumRef.current.rotation.z = Math.sin(t * 3.2 - 0.7) * 0.45
    rigRefs.propPendulumRef.current.rotation.x = Math.cos(t * 2.6 - 0.9) * 0.35
  }
  if (rigRefs.ornamentRef.current) {
    rigRefs.ornamentRef.current.rotation.y = t * 1.4
  }
}

function updateSneakySecondary(rigRefs: GhostRigRefs, t: number): void {
  if (rigRefs.headRef.current) {
    const pulse = Math.sin(t * 1.7)
    let snapTilt = Math.sin(t * 3.2) * 0.06
    if (pulse > 0.55) {
      snapTilt = 0.24
    } else if (pulse < -0.65) {
      snapTilt = -0.22
    }
    rigRefs.headRef.current.rotation.z = snapTilt
  }
  if (rigRefs.tailOrShawlRef.current) {
    rigRefs.tailOrShawlRef.current.rotation.y = Math.sin(t * 5.8) * 0.25
    rigRefs.tailOrShawlRef.current.rotation.x = Math.sin(t * 4.4) * 0.16
  }
  if (rigRefs.armLRef.current) {
    rigRefs.armLRef.current.rotation.x = Math.sin(t * 4.2) * 0.28
  }
  if (rigRefs.armRRef.current) {
    rigRefs.armRRef.current.rotation.x = Math.sin(t * 4.2 + 1.4) * 0.28
  }
  if (rigRefs.ornamentRef.current) {
    rigRefs.ornamentRef.current.rotation.y = -t * 2.4
  }
}

function updateSplitSecondary(rigRefs: GhostRigRefs, t: number): void {
  const orbAng = t * 2.4
  const spread = 0.36 + Math.sin(t * 4.8) * 0.07
  const ox = Math.cos(orbAng) * spread
  const oz = Math.sin(orbAng) * spread * 0.58
  if (rigRefs.twinARef.current) {
    rigRefs.twinARef.current.position.set(-ox, 0.06 + Math.sin(t * 5.4) * 0.09, -oz)
    rigRefs.twinARef.current.rotation.z = Math.sin(t * 5.4) * 0.16
  }
  if (rigRefs.twinBRef.current) {
    rigRefs.twinBRef.current.position.set(ox, 0.1 + Math.cos(t * 5.4) * 0.09, oz)
    rigRefs.twinBRef.current.rotation.z = -Math.cos(t * 5.4) * 0.16
  }
  if (rigRefs.tetherRef.current) {
    rigRefs.tetherRef.current.rotation.y = -orbAng
    rigRefs.tetherRef.current.rotation.x = t * 5.0
    rigRefs.tetherRef.current.scale.set(spread / 0.28, 1, 1)
  }
}

function updateBossSecondary(rigRefs: GhostRigRefs, t: number): void {
  if (rigRefs.headRef.current) {
    rigRefs.headRef.current.rotation.y = Math.sin(t * 1.1) * 0.18
    rigRefs.headRef.current.rotation.z = Math.sin(t * 1.5) * 0.04
  }
  if (rigRefs.crownRef.current) {
    rigRefs.crownRef.current.position.y = 2.54 + Math.sin(t * 2.4) * 0.06
    rigRefs.crownRef.current.rotation.z = Math.sin(t * 1.6) * 0.05
  }
  if (rigRefs.jawRef.current) {
    const roar = Math.max(0, Math.sin(t * 2.1)) ** 2
    rigRefs.jawRef.current.position.y = -0.28 - roar * 0.09
    rigRefs.jawRef.current.rotation.x = roar * 0.4
  }
  if (rigRefs.tailOrShawlRef.current) {
    rigRefs.tailOrShawlRef.current.rotation.x = 0.08 + Math.sin(t * 2.6) * 0.1
    rigRefs.tailOrShawlRef.current.rotation.y = Math.sin(t * 1.8) * 0.08
  }
  if (rigRefs.armRRef.current) {
    rigRefs.armRRef.current.rotation.x = -0.22 + Math.sin(t * 2.2) * 0.3
    rigRefs.armRRef.current.rotation.z = -0.14 + Math.cos(t * 2.2) * 0.1
  }
  if (rigRefs.armLRef.current) {
    rigRefs.armLRef.current.rotation.x = 0.24 + Math.sin(t * 2.2 + 1.5) * 0.26
    rigRefs.armLRef.current.rotation.z = 0.12 + Math.sin(t * 1.9) * 0.08
  }
  if (rigRefs.ornamentRef.current) {
    rigRefs.ornamentRef.current.rotation.y = t * 1.45
    const children = rigRefs.ornamentRef.current.children
    for (let ci = 1; ci < children.length; ci++) {
      children[ci].position.y = 0.15 + Math.sin(t * 3.4 + ci * 2.1) * 0.3
    }
  }
}

export function updateGhostSecondaryAnim(type: GhostType, rigRefs: GhostRigRefs, t: number): void {
  switch (type) {
    case 'fast':
      updateFastSecondary(rigRefs, t)
      return
    case 'lantern':
      updateLanternSecondary(rigRefs, t)
      return
    case 'heavy':
      updateHeavySecondary(rigRefs, t)
      return
    case 'sneaky':
      updateSneakySecondary(rigRefs, t)
      return
    case 'split':
      updateSplitSecondary(rigRefs, t)
      return
    case 'boss':
      updateBossSecondary(rigRefs, t)
      return
    case 'regen':
      if (rigRefs.heartRef.current) {
        const beatA = Math.max(0, Math.sin(t * 4.8)) ** 6
        const beatB = Math.max(0, Math.sin(t * 4.8 - 0.7)) ** 6
        rigRefs.heartRef.current.scale.setScalar(1 + beatA * 0.34 + beatB * 0.22)
        rigRefs.heartRef.current.rotation.y = Math.sin(t * 2.2) * 0.35
      }
      if (rigRefs.ornamentRef.current) {
        rigRefs.ornamentRef.current.rotation.y = t * 2.2
      }
      return
    case 'ship':
      if (rigRefs.sailRef.current) {
        rigRefs.sailRef.current.scale.set(1, 1, 1 + Math.sin(t * 3.2) * 0.22)
      }
      if (rigRefs.propPendulumRef.current) {
        rigRefs.propPendulumRef.current.rotation.z = Math.sin(t * 2.8) * 0.26
      }
      return
    default:
      if (rigRefs.ornamentRef.current) {
        if (type === 'dreadnought') {
          rigRefs.ornamentRef.current.rotation.z = t * 7.5
        } else if (type === 'iron') {
          rigRefs.ornamentRef.current.rotation.y = -t * 1.2
        } else {
          rigRefs.ornamentRef.current.rotation.y = t * (type === 'wraith_knight' ? 3.2 : 1.9)
        }
      }
  }
}
