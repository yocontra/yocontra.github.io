import { gameAudio } from '../platform/audio.ts'
import { allocateProjectile } from '../simulation/engine.ts'
import type { PlacedTower } from '../types.ts'
import {
  emitBurstParticles,
  emitMuzzleParticles,
  emitShockRing,
  triggerCombatLightFlash,
} from './combatEffects.ts'
import type { FiringShotParams } from './towerDirectFire.ts'

export function fireSunTower(p: FiringShotParams): void {
  const { tower, stats, sim, env } = p
  let boltCount = 8
  if (tower.branch === 'mega_blast') {
    boltCount = tower.level >= 5 ? 16 : 12
  }
  let projColor = '#fde047'
  if (tower.branch === 'team_light') {
    projColor = '#6ee7b7'
  } else if (tower.branch === 'mega_blast') {
    projColor = '#fbbf24'
  }
  const spd = 17.5
  const boltRange = stats.range + 1.1
  const baseY = 1.36

  for (let bi = 0; bi < boltCount; bi++) {
    const ang = (bi * Math.PI * 2) / boltCount
    const dx = Math.cos(ang)
    const dz = Math.sin(ang)
    const sx = tower.position[0] + dx * 0.76
    const sz = tower.position[2] + dz * 0.76
    const proj = allocateProjectile(sim.projectiles)
    if (!proj) {
      continue
    }
    proj.active = true
    proj.mode = 'linear'
    proj.towerId = tower.id
    proj.type = 'sun'
    proj.branch = tower.branch
    proj.sx = sx
    proj.sy = baseY
    proj.sz = sz
    proj.x = sx
    proj.y = baseY
    proj.z = sz
    proj.vx = dx * spd
    proj.vy = -0.35
    proj.vz = dz * spd
    proj.maxDist = boltRange
    proj.traveled = 0
    proj.pierceLeft = tower.level >= 4 ? 3 : 2
    proj.hitIds.clear()
    proj.alchCoated = stats.alchCoated
    proj.alchArmorPierce = stats.alchArmorPierce
    proj.trailTimer = 0
    proj.targetId = -1
    proj.speed = spd
    proj.damage = stats.dmg
    proj.towerLevel = tower.level
    proj.splashRadius = tower.branch === 'mega_blast' && tower.level >= 4 ? 1.75 : 0
    proj.color = projColor
    proj.coreColor = '#ffffff'
    proj.size = 0.28 + tower.level * 0.025
  }

  if (tower.branch === 'mega_blast' && tower.level >= 4) {
    emitShockRing(sim, {
      x: tower.position[0],
      z: tower.position[2],
      maxRadius: stats.range * 0.72,
      color: '#fde047',
    })
  }
  emitBurstParticles(sim, {
    x: tower.position[0],
    y: baseY,
    z: tower.position[2],
    color: projColor,
    count: 8,
    speed: 3.0,
  })
  gameAudio.playSunCast()
  triggerCombatLightFlash(env.runtime, {
    x: tower.position[0],
    y: baseY + 0.3,
    z: tower.position[2],
    color: projColor,
    intensity: 24,
    shake: 0.12,
  })
}

function getFireFanOffsets(tower: PlacedTower): number[] {
  if (tower.branch !== 'coin_flame') {
    return [0]
  }
  return tower.level >= 4 ? [-0.34, -0.17, 0, 0.17, 0.34] : [-0.22, 0, 0.22]
}

function getFirePierceCap(tower: PlacedTower): number {
  if (tower.branch === 'big_flame') {
    if (tower.level === 5) {
      return 8
    }
    return tower.level === 4 ? 6 : 4
  }
  return tower.level >= 2 ? 4 : 3
}

export function fireCulverinTower(p: FiringShotParams): void {
  const { tower, stats, aimYaw, muzzle, aimDir, sim } = p
  let projColor = '#fb923c'
  if (tower.branch === 'coin_flame') {
    projColor = '#facc15'
  } else if (tower.branch === 'big_flame') {
    projColor = '#ef4444'
  }

  const fanOffsets = getFireFanOffsets(tower)
  const pierceCap = getFirePierceCap(tower)
  const spd = 19.5
  const maxDist = stats.range + 2.4

  for (const offset of fanOffsets) {
    const ang = aimYaw + offset
    const dx = Math.sin(ang)
    const dz = Math.cos(ang)
    const proj = allocateProjectile(sim.projectiles)
    if (!proj) {
      continue
    }
    proj.active = true
    proj.mode = 'linear'
    proj.towerId = tower.id
    proj.type = 'fire'
    proj.branch = tower.branch
    proj.sx = muzzle[0]
    proj.sy = muzzle[1]
    proj.sz = muzzle[2]
    proj.x = muzzle[0]
    proj.y = muzzle[1]
    proj.z = muzzle[2]
    proj.vx = dx * spd
    proj.vy = -0.18
    proj.vz = dz * spd
    proj.maxDist = maxDist
    proj.traveled = 0
    proj.pierceLeft = pierceCap
    proj.hitIds.clear()
    proj.alchCoated = stats.alchCoated
    proj.alchArmorPierce = stats.alchArmorPierce
    proj.trailTimer = 0
    proj.targetId = -1
    proj.speed = spd
    proj.damage = fanOffsets.length > 1 ? stats.dmg * 0.72 : stats.dmg
    proj.towerLevel = tower.level
    proj.splashRadius = stats.splash
    proj.color = projColor
    proj.coreColor = '#fef9c3'
    proj.size = 0.33 + tower.level * 0.032
  }

  emitMuzzleParticles(sim, {
    x: muzzle[0],
    y: muzzle[1],
    z: muzzle[2],
    dirX: aimDir[0],
    dirY: Math.max(0.3, aimDir[1]),
    dirZ: aimDir[2],
    color: projColor,
    count: 6,
    speed: 4.2,
  })
  gameAudio.playFireCast(tower.level)
}

export function fireAlchTower(p: FiringShotParams): void {
  const { tower, best, stats, muzzle, aimDir, sim } = p
  const flightDist = Math.max(1.2, Math.hypot(best.x - muzzle[0], best.z - muzzle[2]))
  const spd = 13.0
  const projColor = tower.branch === 'war_brew' ? '#a3e635' : '#34d399'
  const proj = allocateProjectile(sim.projectiles)
  if (proj) {
    proj.active = true
    proj.mode = 'arced'
    proj.towerId = tower.id
    proj.type = 'alch'
    proj.branch = tower.branch
    proj.sx = muzzle[0]
    proj.sy = muzzle[1]
    proj.sz = muzzle[2]
    proj.x = muzzle[0]
    proj.y = muzzle[1]
    proj.z = muzzle[2]
    proj.tx = best.x
    proj.ty = best.y + 0.5
    proj.tz = best.z
    proj.t = 0
    proj.duration = Math.max(0.18, flightDist / spd)
    proj.arcHeight = 2.2 + flightDist * 0.16
    proj.trailTimer = 0
    proj.targetId = best.id
    proj.speed = spd
    proj.damage = stats.dmg
    proj.towerLevel = tower.level
    proj.splashRadius = stats.splash
    proj.color = projColor
    proj.coreColor = '#dcfce7'
    proj.size = 0.34 + tower.level * 0.025
  }

  emitMuzzleParticles(sim, {
    x: muzzle[0],
    y: muzzle[1],
    z: muzzle[2],
    dirX: aimDir[0],
    dirY: Math.max(1.8, aimDir[1] + 2.2),
    dirZ: aimDir[2],
    color: projColor,
    count: 5,
    speed: 3.2,
  })
  gameAudio.playAlchSplash(tower.level)
}
