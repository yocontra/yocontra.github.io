import {
  canTowerSeeCloaked,
  getEffectiveTowerStats,
  selectTowerTarget,
} from '../simulation/combat.ts'
import type { PlacedTower } from '../types.ts'
import type { GhostDamageContext } from './combatDamage.ts'
import { getTowerMuzzleWorldPos } from './entities/TowerBases.tsx'
import {
  type FiringShotParams,
  fireIceTower,
  fireSniperTower,
  fireZapTower,
} from './towerDirectFire.ts'
import { fireAlchTower, fireCulverinTower, fireSunTower } from './towerProjectiles.ts'
import type { WaveControlEnv } from './waveControl.ts'

function stepSingleTower(
  tower: PlacedTower,
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
): { structuralDirty: boolean; statusDirty: boolean } {
  const sim = env.runtime.simRef.current
  const cb = env.runtime.callbacksRef.current
  const animMap = env.runtime.towerAnimMapRef.current

  let anim = animMap.get(tower.id)
  if (!anim) {
    anim = { aimYaw: tower.aimYaw, recoil: 0 }
    animMap.set(tower.id, anim)
  }
  if (anim.recoil > 0) {
    anim.recoil = Math.max(0, anim.recoil - dt * 5.2)
  }
  if (tower.cooldown > 0) {
    tower.cooldown -= dt
    return { structuralDirty: false, statusDirty: false }
  }

  const stats = getEffectiveTowerStats(tower, sim.towers, {
    perks: sim.perks,
    upgrades: cb.homeUpgrades,
    boostActive: sim.boostActiveTimer > 0,
    assistOn: env.assistOn,
    centuryCrown: cb.centuryCrownUnlocked,
  })

  const canSeeCloaked = canTowerSeeCloaked(tower, sim.towers)
  const best = selectTowerTarget(tower, sim.ghosts, stats.range, canSeeCloaked)
  if (!best) {
    return { structuralDirty: false, statusDirty: false }
  }

  tower.cooldown = 1 / stats.fireRate
  anim.recoil = 1.0
  anim.shotCount = (anim.shotCount ?? 0) + 1
  anim.aimYaw = Math.atan2(best.x - tower.position[0], best.z - tower.position[2])
  tower.aimYaw = anim.aimYaw

  const muzzle = getTowerMuzzleWorldPos({
    towerPos: tower.position,
    type: tower.type,
    level: tower.level,
    branch: tower.branch,
    aimYaw: anim.aimYaw,
    shotIndex: anim.shotCount,
  })
  const aimDir: [number, number, number] = [
    best.x - muzzle[0],
    best.y + 1.05 - muzzle[1],
    best.z - muzzle[2],
  ]
  const shotParams: FiringShotParams = {
    tower,
    best,
    stats,
    aimYaw: anim.aimYaw,
    muzzle,
    aimDir,
    sim,
    env,
    dmgCtx,
  }

  if (tower.type === 'zap') {
    return fireZapTower(shotParams)
  }
  if (tower.type === 'ice') {
    return fireIceTower(shotParams)
  }
  if (tower.type === 'sun') {
    fireSunTower(shotParams)
    return { structuralDirty: false, statusDirty: false }
  }
  if (tower.type === 'fire') {
    fireCulverinTower(shotParams)
    return { structuralDirty: false, statusDirty: false }
  }
  if (tower.type === 'sniper') {
    return { structuralDirty: fireSniperTower(shotParams), statusDirty: false }
  }
  fireAlchTower(shotParams)
  return { structuralDirty: false, statusDirty: false }
}

export function stepTowersAndFire(
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
): { structuralDirty: boolean; statusDirty: boolean } {
  const sim = env.runtime.simRef.current
  let structuralDirty = false
  let statusDirty = false

  for (const tower of sim.towers) {
    const r = stepSingleTower(tower, env, dmgCtx, dt)
    if (r.structuralDirty) {
      structuralDirty = true
    }
    if (r.statusDirty) {
      statusDirty = true
    }
  }

  return { structuralDirty, statusDirty }
}
