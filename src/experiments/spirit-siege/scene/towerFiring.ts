import { gameAudio } from '../platform/audio.ts'
import {
  canTowerSeeCloaked,
  getEffectiveTowerStats,
  selectTowerTarget,
} from '../simulation/combat.ts'
import { allocateProjectile } from '../simulation/engine.ts'
import type { ProjectileItem, SimulationState } from '../simulation/types.ts'
import type { PlacedTower } from '../types.ts'
import {
  emitBurstParticles,
  emitMuzzleVec,
  emitShockRing,
  type GhostDamageContext,
  triggerCombatLightFlash,
} from './combatDamage.ts'
import { getTowerMuzzleWorldPos } from './entities/TowerBases.tsx'
import {
  type FiringShotParams,
  fireIceTower,
  fireSniperTower,
  fireZapTower,
} from './towerDirectFire.ts'
import type { WaveControlEnv } from './waveControl.ts'

const NO_DIRTY = { structuralDirty: false, statusDirty: false }

function allocProj(
  sim: SimulationState,
  tower: PlacedTower,
  pos: readonly [number, number, number],
  fields: Partial<ProjectileItem>,
): void {
  const proj = allocateProjectile(sim.projectiles)
  if (!proj) {
    return
  }
  proj.hitIds.clear()
  const [x, y, z] = pos
  Object.assign(proj, {
    active: true,
    towerId: tower.id,
    type: tower.type,
    branch: tower.branch,
    sx: x,
    sy: y,
    sz: z,
    x,
    y,
    z,
    trailTimer: 0,
    towerLevel: tower.level,
    targetId: -1,
    ...fields,
  })
}

function fireSunTower({ tower, stats, sim, env }: FiringShotParams): void {
  const mega = tower.branch === 'mega_blast'
  let boltCount = 8
  if (mega) {
    boltCount = tower.level >= 5 ? 16 : 12
  }
  let projColor = '#fde047'
  if (tower.branch === 'team_light') {
    projColor = '#6ee7b7'
  } else if (mega) {
    projColor = '#fbbf24'
  }
  const [spd, baseY] = [17.5, 1.36]
  for (let bi = 0; bi < boltCount; bi++) {
    const ang = (bi * Math.PI * 2) / boltCount
    const [dx, dz] = [Math.cos(ang), Math.sin(ang)]
    allocProj(sim, tower, [tower.position[0] + dx * 0.76, baseY, tower.position[2] + dz * 0.76], {
      mode: 'linear',
      vx: dx * spd,
      vy: -0.35,
      vz: dz * spd,
      maxDist: stats.range + 1.1,
      traveled: 0,
      pierceLeft: tower.level >= 4 ? 3 : 2,
      alchCoated: stats.alchCoated,
      alchArmorPierce: stats.alchArmorPierce,
      speed: spd,
      damage: stats.dmg,
      splashRadius: mega && tower.level >= 4 ? 1.75 : 0,
      color: projColor,
      coreColor: '#ffffff',
      size: 0.28 + tower.level * 0.025,
    })
  }
  const [tx, , tz] = tower.position
  if (mega && tower.level >= 4) {
    emitShockRing(sim, [tx, tz, stats.range * 0.72, '#fde047'])
  }
  emitBurstParticles(sim, [tx, baseY, tz, projColor, 8, 3])
  gameAudio.playSunCast()
  triggerCombatLightFlash(env.runtime, [tx, baseY + 0.3, tz, projColor, 24, 0.12])
}

function fireCulverinTower({ tower, stats, aimYaw, muzzle, aimDir, sim }: FiringShotParams): void {
  let projColor = '#fb923c'
  if (tower.branch === 'coin_flame') {
    projColor = '#facc15'
  } else if (tower.branch === 'big_flame') {
    projColor = '#ef4444'
  }
  let fanOffsets = [0]
  if (tower.branch === 'coin_flame') {
    fanOffsets = tower.level >= 4 ? [-0.34, -0.17, 0, 0.17, 0.34] : [-0.22, 0, 0.22]
  }
  let pierceCap = tower.level >= 2 ? 4 : 3
  if (tower.branch === 'big_flame') {
    pierceCap = 4
    if (tower.level === 5) {
      pierceCap = 8
    } else if (tower.level === 4) {
      pierceCap = 6
    }
  }
  const spd = 19.5
  for (const offset of fanOffsets) {
    const ang = aimYaw + offset
    allocProj(sim, tower, muzzle, {
      mode: 'linear',
      vx: Math.sin(ang) * spd,
      vy: -0.18,
      vz: Math.cos(ang) * spd,
      maxDist: stats.range + 2.4,
      traveled: 0,
      pierceLeft: pierceCap,
      alchCoated: stats.alchCoated,
      alchArmorPierce: stats.alchArmorPierce,
      targetId: -1,
      speed: spd,
      damage: fanOffsets.length > 1 ? stats.dmg * 0.72 : stats.dmg,
      splashRadius: stats.splash,
      color: projColor,
      coreColor: '#fef9c3',
      size: 0.33 + tower.level * 0.032,
    })
  }
  emitMuzzleVec(sim, muzzle, [aimDir[0], Math.max(0.3, aimDir[1]), aimDir[2]], [projColor, 6, 4.2])
  gameAudio.playFireCast(tower.level)
}

function fireAlchTower({ tower, best, stats, muzzle, aimDir, sim }: FiringShotParams): void {
  const [flightDist, spd] = [Math.max(1.2, Math.hypot(best.x - muzzle[0], best.z - muzzle[2])), 13]
  const projColor = tower.branch === 'war_brew' ? '#a3e635' : '#34d399'
  allocProj(sim, tower, muzzle, {
    mode: 'arced',
    tx: best.x,
    ty: best.y + 0.5,
    tz: best.z,
    t: 0,
    duration: Math.max(0.18, flightDist / spd),
    arcHeight: 2.2 + flightDist * 0.16,
    targetId: best.id,
    speed: spd,
    damage: stats.dmg,
    splashRadius: stats.splash,
    color: projColor,
    coreColor: '#dcfce7',
    size: 0.34 + tower.level * 0.025,
  })
  emitMuzzleVec(
    sim,
    muzzle,
    [aimDir[0], Math.max(1.8, aimDir[1] + 2.2), aimDir[2]],
    [projColor, 5, 3.2],
  )
  gameAudio.playAlchSplash(tower.level)
}

function stepSingleTower(
  tower: PlacedTower,
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
): { structuralDirty: boolean; statusDirty: boolean } {
  const [sim, cb, animMap] = [
    env.runtime.simRef.current,
    env.runtime.callbacksRef.current,
    env.runtime.towerAnimMapRef.current,
  ]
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
    return NO_DIRTY
  }
  const stats = getEffectiveTowerStats(tower, sim.towers, {
    perks: sim.perks,
    upgrades: cb.homeUpgrades,
    boostActive: sim.boostActiveTimer > 0,
    assistOn: env.assistOn,
    centuryCrown: cb.centuryCrownUnlocked,
  })
  const best = selectTowerTarget(
    tower,
    sim.ghosts,
    stats.range,
    canTowerSeeCloaked(tower, sim.towers),
  )
  if (!best) {
    return NO_DIRTY
  }
  tower.cooldown = 1 / stats.fireRate
  anim.recoil = 1
  anim.shotCount = (anim.shotCount ?? 0) + 1
  anim.aimYaw = Math.atan2(best.x - tower.position[0], best.z - tower.position[2])
  tower.aimYaw = anim.aimYaw
  const muzzle = getTowerMuzzleWorldPos({
    towerPos: tower.position,
    ...tower,
    aimYaw: anim.aimYaw,
    shotIndex: anim.shotCount,
  })
  const shotParams: FiringShotParams = {
    tower,
    best,
    stats,
    aimYaw: anim.aimYaw,
    muzzle,
    aimDir: [best.x - muzzle[0], best.y + 1.05 - muzzle[1], best.z - muzzle[2]],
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
  if (tower.type === 'sniper') {
    return { structuralDirty: fireSniperTower(shotParams), statusDirty: false }
  }
  if (tower.type === 'sun') {
    fireSunTower(shotParams)
  } else if (tower.type === 'fire') {
    fireCulverinTower(shotParams)
  } else {
    fireAlchTower(shotParams)
  }
  return NO_DIRTY
}

export function stepTowersAndFire(
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
): { structuralDirty: boolean; statusDirty: boolean } {
  let [structuralDirty, statusDirty] = [false, false]
  for (const tower of env.runtime.simRef.current.towers) {
    const r = stepSingleTower(tower, env, dmgCtx, dt)
    structuralDirty ||= r.structuralDirty
    statusDirty ||= r.statusDirty
  }
  return { structuralDirty, statusDirty }
}
