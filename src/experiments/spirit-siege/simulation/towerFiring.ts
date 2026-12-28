import type { GhostInstance, GhostType, PlacedTower, TowerEffectiveStats } from '../types.ts'
import { canTowerSeeCloaked, getEffectiveTowerStats, selectTowerTarget } from './combat.ts'
import {
  applyGhostDamageInSim,
  damageGhostsInRadiusInSim,
  pushCombatCalloutInSim,
  type SimRunEnv,
  spliceGhostById,
  triggerElementalComboInSim,
} from './combatStep.ts'
import {
  allocateProjectile,
  nextSimRandom,
  spawnBeamInPool,
  spawnBurstInPool,
  spawnMuzzleInPool,
  spawnRingInPool,
} from './engine.ts'
import { getTowerMuzzleWorldPos } from './muzzle.ts'
import type { ProjectileItem, SimulationState } from './types.ts'

interface TowerShotParams {
  env: SimRunEnv
  tower: PlacedTower
  best: GhostInstance
  stats: TowerEffectiveStats
  aimYaw: number
  muzzle: [number, number, number]
  aimDir: [number, number, number]
}

const BIG_TYPES = new Set<GhostType>([
  'heavy',
  'porcelain',
  'wraith_knight',
  'ship',
  'dreadnought',
  'boss',
])
const BRANCH_COLORS: Partial<Record<PlacedTower['branch'], string>> = {
  boss_beam: '#f472b6',
  deep_freeze: '#e0f2fe',
  weak_ice: '#22d3ee',
  heavy_cripple: '#fde047',
  rapid_shot: '#38bdf8',
}
const SUN_COLORS: Partial<Record<PlacedTower['branch'], string>> = {
  team_light: '#6ee7b7',
  mega_blast: '#fbbf24',
}
const FIRE_COLORS: Partial<Record<PlacedTower['branch'], string>> = {
  coin_flame: '#facc15',
  big_flame: '#ef4444',
}
const getLvScale = (lv: PlacedTower['level'], lo: number, mid: number, hi: number): number =>
  [lo, mid, hi][Math.max(0, lv - 3)] ?? lo
const revealGhost = (g: GhostInstance) => {
  g.isCloaked = false
  g.isHidden = false
}

function findNextZapTarget(
  ghosts: readonly GhostInstance[],
  hitIds: Set<number>,
  px: number,
  pz: number,
): GhostInstance | null {
  let [nextTarget, nearestDist]: [GhostInstance | null, number] = [null, 4.2]
  for (const cand of ghosts) {
    const d = hitIds.has(cand.id) || cand.isHidden ? 999 : Math.hypot(cand.x - px, cand.z - pz)
    if (d < nearestDist) {
      ;[nearestDist, nextTarget] = [d, cand]
    }
  }
  return nextTarget
}

function fireZapTowerInSim({ env, tower, best, stats, muzzle, aimDir }: TowerShotParams) {
  const { sim, events } = env
  const rng = () => nextSimRandom(sim)
  const isShockChain = best.chillTimer > 0 || best.freezeTimer > 0
  const beamColor = isShockChain ? '#67e8f9' : (BRANCH_COLORS[tower.branch] ?? '#c084fc')
  spawnMuzzleInPool(sim.particles, muzzle, aimDir, [beamColor, 5, 3.2, rng])
  if (isShockChain) {
    triggerElementalComboInSim(sim, events, {
      ghost: best,
      kind: 'shock',
      discover: 'Shock Chain',
      color: '#67e8f9',
      calloutColor: '#c084fc',
      x: best.x,
      y: 2.3,
      z: best.z,
      intensity: 36,
      shake: 0.34,
      audioKind: 'shock_chain_combo',
    })
  } else {
    events.push(
      { type: 'audio', cue: { kind: 'zap_arc', chains: stats.chainCount } },
      { type: 'light_flash', args: [best.x, 1.4, best.z, beamColor, 18] },
    )
  }
  const [maxJumps, hitIds] = [stats.chainCount + (isShockChain ? 2 : 0), new Set<number>()]
  let [curr, structuralDirty]: [GhostInstance | null, boolean] = [best, false]
  let [prevX, prevY, prevZ] = muzzle
  for (let jump = 0; jump < maxJumps && curr; jump++) {
    hitIds.add(curr.id)
    spawnBeamInPool(sim.beams, [prevX, prevY, prevZ, curr.x, curr.y + 1, curr.z, beamColor], rng)
    ;[prevX, prevY, prevZ] = [curr.x, curr.y + 1, curr.z]
    let hitDmg = stats.dmg * (jump === 0 ? 1 : 0.78) * (isShockChain ? 1.25 : 1)
    if (tower.branch === 'boss_beam' && (BIG_TYPES.has(curr.type) || curr.type === 'iron')) {
      hitDmg *= getLvScale(tower.level, 1.8, 2.4, 3.2)
    }
    const opts = {
      sourceColor: beamColor,
      sourceTowerId: tower.id,
      pierceArmor: tower.branch === 'boss_beam' || stats.alchArmorPierce,
      alchCoated: stats.alchCoated,
    }
    if (applyGhostDamageInSim(env, curr, hitDmg, opts)) {
      spliceGhostById(sim, curr.id)
      structuralDirty = true
    }
    curr = findNextZapTarget(sim.ghosts, hitIds, prevX, prevZ)
  }
  return { structuralDirty, statusDirty: false }
}

function fireIceTowerInSim({ env, tower, stats, muzzle }: TowerShotParams) {
  const { sim, events } = env
  const tollColor = BRANCH_COLORS[tower.branch] ?? '#38bdf8'
  const [tx, , tz] = tower.position
  spawnRingInPool(sim.rings, [tx, tz, stats.range, tollColor])
  spawnRingInPool(sim.rings, [tx, tz, stats.range * 0.62, '#e0f2fe'])
  spawnBurstInPool(sim.particles, [muzzle[0], muzzle[1], muzzle[2], tollColor, 16, 3.8], () =>
    nextSimRandom(sim),
  )
  events.push(
    { type: 'audio', cue: { kind: 'ice_chime', level: tower.level } },
    { type: 'light_flash', args: [tx, 1.8, tz, tollColor, 26, 0.14] },
  )
  const chillDur = (2.9 + tower.level * 0.55) * (sim.perks.includes('stronger_ice') ? 1.5 : 1)
  return damageGhostsInRadiusInSim(env, { x: tx, z: tz, radius: stats.range }, (g) => {
    if (g.isCloaked) {
      revealGhost(g)
      pushCombatCalloutInSim(sim, events, ['', '#67e8f9', g.x, g.y + 2, g.z, 'reveal'])
    } else if (g.type === 'sneaky') {
      g.isHidden = false
    }
    if (g.type !== 'frost' || g.acidTimer > 0) {
      g.chillTimer = Math.max(g.chillTimer, chillDur)
      if (
        g.type !== 'ship' &&
        g.type !== 'dreadnought' &&
        tower.branch === 'deep_freeze' &&
        nextSimRandom(sim) < 0.52 + (tower.level - 3) * 0.16
      ) {
        g.freezeTimer = Math.max(g.freezeTimer, 1.45 + (tower.level - 3) * 0.4)
      }
      if (tower.branch === 'weak_ice') {
        g.weakTimer = Math.max(g.weakTimer, 4.4 + (tower.level - 3) * 0.8)
      }
    }
    return {
      damage: stats.dmg,
      opts: {
        fromIce: true,
        pierceArmor: tower.branch === 'weak_ice' || stats.alchArmorPierce,
        alchCoated: stats.alchCoated,
        sourceColor: tollColor,
        sourceTowerId: tower.id,
      },
    }
  })
}

function fireSniperTowerInSim({
  env,
  tower,
  best,
  stats,
  muzzle,
  aimDir,
}: TowerShotParams): boolean {
  const { sim, events } = env
  const rng = () => nextSimRandom(sim)
  const tracerColor = BRANCH_COLORS[tower.branch] ?? '#e2e8f0'
  spawnBeamInPool(
    sim.beams,
    [muzzle[0], muzzle[1], muzzle[2], best.x, best.y + 1.15, best.z, tracerColor, true],
    rng,
  )
  spawnMuzzleInPool(sim.particles, muzzle, aimDir, [tracerColor, 8, 4.6, rng])
  spawnBurstInPool(sim.particles, [best.x, best.y + 1.1, best.z, tracerColor, 12, 3.8], rng)
  spawnRingInPool(sim.rings, [best.x, best.z, 1.35, tracerColor])
  events.push(
    { type: 'audio', cue: { kind: 'sniper_crack', level: tower.level } },
    {
      type: 'light_flash',
      args: [best.x, 1.5, best.z, tracerColor, 24, tower.branch === 'heavy_cripple' ? 0.25 : 0],
    },
  )
  let hitDmg = stats.dmg
  if (tower.branch === 'heavy_cripple') {
    if (BIG_TYPES.has(best.type)) {
      hitDmg *= getLvScale(tower.level, 1.6, 2.2, 2.9)
    }
    best.freezeTimer = Math.max(best.freezeTimer, getLvScale(tower.level, 0.55, 0.85, 1.15))
    best.weakTimer = Math.max(best.weakTimer, 3.2)
    if (best.isCloaked) {
      revealGhost(best)
    }
    if (tower.level >= 4) {
      spawnRingInPool(sim.rings, [best.x, best.z, 1.7, '#fde047'])
    }
  }
  const opts = {
    sourceColor: tracerColor,
    sourceTowerId: tower.id,
    pierceArmor: tower.branch === 'heavy_cripple' || stats.alchArmorPierce,
    alchCoated: stats.alchCoated,
  }
  if (stats.splash > 0) {
    spawnRingInPool(sim.rings, [best.x, best.z, stats.splash, '#94a3b8'])
    return damageGhostsInRadiusInSim(env, { x: best.x, z: best.z, radius: stats.splash }, (gg) => ({
      damage: gg.id === best.id ? hitDmg : hitDmg * 0.55,
      opts,
    })).structuralDirty
  }
  if (applyGhostDamageInSim(env, best, hitDmg, opts)) {
    spliceGhostById(sim, best.id)
    return true
  }
  return false
}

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
    prevX: x,
    prevY: y,
    prevZ: z,
    trailTimer: 0,
    towerLevel: tower.level,
    targetId: -1,
    ...fields,
  })
}

function fireSunTowerInSim({ env, tower, stats }: TowerShotParams): void {
  const { sim, events } = env
  const mega = tower.branch === 'mega_blast'
  const boltCount = mega ? getLvScale(tower.level, 12, 12, 16) : 8
  const projColor = SUN_COLORS[tower.branch] ?? '#fde047'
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
    spawnRingInPool(sim.rings, [tx, tz, stats.range * 0.72, '#fde047'])
  }
  spawnBurstInPool(sim.particles, [tx, baseY, tz, projColor, 8, 3], () => nextSimRandom(sim))
  events.push(
    { type: 'audio', cue: { kind: 'sun_cast' } },
    { type: 'light_flash', args: [tx, baseY + 0.3, tz, projColor, 24, 0.12] },
  )
}

function fireCulverinTowerInSim({
  env,
  tower,
  stats,
  aimYaw,
  muzzle,
  aimDir,
}: TowerShotParams): void {
  const { sim, events } = env
  const projColor = FIRE_COLORS[tower.branch] ?? '#fb923c'
  let fanOffsets = [0]
  if (tower.branch === 'coin_flame') {
    fanOffsets = tower.level >= 4 ? [-0.34, -0.17, 0, 0.17, 0.34] : [-0.22, 0, 0.22]
  }
  let pierceCap = tower.level >= 2 ? 4 : 3
  if (tower.branch === 'big_flame') {
    pierceCap = getLvScale(tower.level, 4, 6, 8)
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
  spawnMuzzleInPool(
    sim.particles,
    muzzle,
    [aimDir[0], Math.max(0.3, aimDir[1]), aimDir[2]],
    [projColor, 6, 4.2, () => nextSimRandom(sim)],
  )
  events.push({ type: 'audio', cue: { kind: 'fire_cast', level: tower.level } })
}

function fireAlchTowerInSim({ env, tower, best, stats, muzzle, aimDir }: TowerShotParams): void {
  const { sim, events } = env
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
  spawnMuzzleInPool(
    sim.particles,
    muzzle,
    [aimDir[0], Math.max(1.8, aimDir[1] + 2.2), aimDir[2]],
    [projColor, 5, 3.2, () => nextSimRandom(sim)],
  )
  events.push({ type: 'audio', cue: { kind: 'alch_splash', level: tower.level } })
}

export function stepTowersAndFireInSim(
  env: SimRunEnv,
  dt: number,
): { structuralDirty: boolean; statusDirty: boolean } {
  const { sim, ctx, events } = env
  let [structuralDirty, statusDirty] = [false, false]
  for (const tower of sim.towers) {
    if (tower.recoil > 0) {
      tower.recoil = Math.max(0, tower.recoil - dt * 5.2)
      events.push({
        type: 'tower_anim',
        towerId: tower.id,
        aimYaw: tower.aimYaw,
        recoil: tower.recoil,
      })
    }
    if (tower.cooldown > 0) {
      tower.cooldown -= dt
      continue
    }
    const stats = getEffectiveTowerStats(tower, sim.towers, {
      perks: sim.perks,
      upgrades: ctx.homeUpgrades,
      boostActive: sim.boostActiveTimer > 0,
      assistOn: ctx.assistOn,
      centuryCrown: ctx.centuryCrownUnlocked,
    })
    const best = selectTowerTarget(
      tower,
      sim.ghosts,
      stats.range,
      canTowerSeeCloaked(tower, sim.towers),
    )
    if (!best) {
      continue
    }
    tower.cooldown = 1 / stats.fireRate
    tower.recoil = 1
    const shotCount = (sim.towerShotCounts[tower.id] ?? 0) + 1
    sim.towerShotCounts[tower.id] = shotCount
    tower.aimYaw = Math.atan2(best.x - tower.position[0], best.z - tower.position[2])
    events.push({
      type: 'tower_anim',
      towerId: tower.id,
      aimYaw: tower.aimYaw,
      recoil: 1,
      shotCount,
    })
    const muzzle = getTowerMuzzleWorldPos({
      towerPos: tower.position,
      ...tower,
      aimYaw: tower.aimYaw,
      shotIndex: shotCount,
    })
    const shotParams: TowerShotParams = {
      env,
      tower,
      best,
      stats,
      aimYaw: tower.aimYaw,
      muzzle,
      aimDir: [best.x - muzzle[0], best.y + 1.05 - muzzle[1], best.z - muzzle[2]],
    }
    if (tower.type === 'zap' || tower.type === 'ice') {
      const r = (tower.type === 'zap' ? fireZapTowerInSim : fireIceTowerInSim)(shotParams)
      structuralDirty ||= r.structuralDirty
      statusDirty ||= r.statusDirty
    } else if (tower.type === 'sniper') {
      structuralDirty ||= fireSniperTowerInSim(shotParams)
    } else {
      ;({ sun: fireSunTowerInSim, fire: fireCulverinTowerInSim, alch: fireAlchTowerInSim })[
        tower.type
      ](shotParams)
    }
  }
  return { structuralDirty, statusDirty }
}
