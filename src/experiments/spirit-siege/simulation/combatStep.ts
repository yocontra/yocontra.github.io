import { formatSignedCompactNumber } from '../../shared/utils/format.ts'
import { GHOST_SPECS } from '../config/ghosts.ts'
import type { CalloutKind, GhostInstance, GhostType } from '../types.ts'
import { type DamageEvalOpts, evaluateGhostDamage } from './combat.ts'
import { computeKillCoins } from './economy.ts'
import { nextSimRandom, releaseSoulInPool, spawnBurstInPool, spawnRingInPool } from './engine.ts'
import { HIT_REST, type SimContext, type SimEvent, type SimulationState } from './types.ts'
import { createGhostInstance } from './waves.ts'

export interface SimRunEnv {
  sim: SimulationState
  ctx: SimContext
  events: SimEvent[]
}
export interface SpawnGhostParams {
  type: GhostType
  pathIndex: number
  overridePos?: { x: number; z: number; waypointIndex: number; progress?: number }
  mods?: { armored?: boolean; cloaked?: boolean; isChildSpawn?: boolean }
}
export interface ApplyGhostDamageOpts extends DamageEvalOpts {
  fromIceBreak?: boolean
  fromCoinFlame?: boolean
  coinFlameLevel?: number
  sourceColor?: string
  sourceTowerId?: string
}

const BLOCKED_KIND: Record<
  'fire_immune' | 'ice_immune' | 'iron_immune',
  readonly [CalloutKind, string]
> = {
  fire_immune: ['immune_fire', '#fb923c'],
  ice_immune: ['immune_ice', '#7dd3fc'],
  iron_immune: ['immune_iron', '#cbd5e1'],
}
const NOISY_CALLOUT_KINDS = new Set<CalloutKind>([
  'armor',
  'shock',
  'ice',
  'immune_fire',
  'immune_ice',
  'immune_iron',
  'reveal',
  'shatter',
])
const ELITE_GHOST_TYPES = new Set<GhostType>(['heavy', 'wraith_knight', 'porcelain', 'iron'])

export function pushCombatCalloutInSim(
  sim: SimulationState,
  events: SimEvent[],
  [text, color, x, y, z, kind]: readonly [string, string, number, number, number, CalloutKind?],
): void {
  // One badge at a place, or they hide the ghosts there. Words go before a sign.
  const near = (c: { x: number; z: number }) => Math.hypot(c.x - x, c.z - z) < 3.5
  if (!text && sim.callouts.some((c) => c.text && near(c))) {
    return
  }
  const noisy = (k?: CalloutKind) => k !== undefined && NOISY_CALLOUT_KINDS.has(k)
  sim.callouts = sim.callouts.filter(
    (c) => !near(c) || c.kind === kind || (c.text && !(noisy(kind) && noisy(c.kind))),
  )
  if (noisy(kind)) {
    const existing = sim.callouts.find((c) => c.kind === kind && (c.life > 0.36 || near(c)))
    if (existing) {
      Object.assign(existing, { text, color, x, y, z, life: 0.72 })
      events.push({ type: 'sync_callouts' })
      return
    }
  }
  const item = {
    id: sim.nextCalloutId++,
    text,
    color,
    ...(kind ? { kind } : {}),
    x,
    y,
    z,
    life: 0.72,
  }
  const others = sim.callouts.filter((c) => !near(c) || c.kind !== kind)
  sim.callouts = [...others.slice(-2), item]
  events.push({ type: 'sync_callouts' })
}

/**
 * Raises the streak and gives the coins the combo pays. Each ghost pays for each combo once: a
 * coin for each step of the streak, and never more than the ghost itself is worth. `balance.rs`
 * in the Exact version measures what that gives.
 */
function payCombo(
  sim: SimulationState,
  events: SimEvent[],
  ghost: GhostInstance,
  combo: string,
): number {
  sim.totalCombosTriggered += 1
  sim.comboStreak = Math.min(5, sim.comboStreak + 1)
  sim.comboStreakTimer = 8.5
  if (sim.comboStreak < 2 || ghost.combosPaid.includes(combo)) {
    return 0
  }
  ghost.combosPaid.push(combo)
  const coins = Math.min(sim.comboStreak, ghost.reward)
  sim.coins += coins
  events.push({ type: 'score_delta', delta: sim.comboStreak * 50 })
  return coins
}

export function triggerElementalComboInSim(
  sim: SimulationState,
  events: SimEvent[],
  o: {
    ghost: GhostInstance
    kind: CalloutKind
    discover: string
    color: string
    calloutColor?: string
    x: number
    y?: number
    z: number
    intensity: number
    shake: number
    audioKind: 'ice_break_combo' | 'shock_chain_combo'
  },
): void {
  const coins = payCombo(sim, events, o.ghost, o.discover)
  sim.hitStopTimer = Math.max(sim.hitStopTimer, 0.024)
  spawnRingInPool(sim.rings, [o.x, o.z, 2.6, o.color])
  spawnBurstInPool(sim.particles, [o.x, 1.4, o.z, o.color, 16, 4.6], () => nextSimRandom(sim))
  events.push(
    { type: 'audio', cue: { kind: o.audioKind, streak: sim.comboStreak } },
    { type: 'haptic', cue: { kind: 'combo', streak: sim.comboStreak } },
    { type: 'light_flash', args: [o.x, 1.8, o.z, o.color, o.intensity, o.shake] },
    { type: 'screen_flash', kind: 'combo' },
    { type: 'goal_progress', kind: 'trigger_combos', amount: 1 },
    { type: 'discover_combo', combo: o.discover },
  )
  const suffix = coins > 0 ? `x${sim.comboStreak} ${formatSignedCompactNumber(coins)}` : ''
  pushCombatCalloutInSim(sim, events, [
    suffix,
    o.calloutColor ?? o.color,
    o.x,
    o.y ?? 2.35,
    o.z,
    o.kind,
  ])
}

export function spawnGhostInSim(env: SimRunEnv, params: SpawnGhostParams): void {
  const { sim, ctx, events } = env
  sim.ghosts.push(
    createGhostInstance({
      id: sim.nextGhostId++,
      type: params.type,
      pathIndex: params.pathIndex,
      mapDef: ctx.mapDef,
      wave: sim.wave,
      difficulty: ctx.difficulty,
      dailyTwist: ctx.dailyTwist,
      assistOn: ctx.assistOn,
      ...(params.overridePos ? { overridePos: params.overridePos } : {}),
      ...(params.mods?.armored === undefined ? {} : { armored: params.mods.armored }),
      ...(params.mods?.cloaked === undefined ? {} : { cloaked: params.mods.cloaked }),
      ...(params.mods?.isChildSpawn === undefined
        ? {}
        : { isChildSpawn: params.mods.isChildSpawn }),
      rng: () => nextSimRandom(sim),
    }),
  )
  if (params.type === 'boss' || params.type === 'ship' || params.type === 'dreadnought') {
    events.push(
      { type: 'audio', cue: { kind: 'boss_roar' } },
      { type: 'haptic', cue: { kind: 'boss_spawn' } },
      { type: 'cam_shake', minShake: params.type === 'dreadnought' ? 0.65 : 0.45 },
    )
  }
  if (!sim.seenGhosts.has(params.type)) {
    sim.seenGhosts.add(params.type)
    events.push({ type: 'discover_ghost', ghostType: params.type })
  }
  events.push({ type: 'sync_ghost_meta' })
}

export function spliceGhostById(sim: SimulationState, id: number): void {
  const idx = sim.ghosts.findIndex((gg) => gg.id === id)
  if (idx !== -1) {
    sim.ghosts.splice(idx, 1)
  }
}

function spawnTwinPair(
  env: SimRunEnv,
  parent: GhostInstance,
  type: GhostType,
  offsets: readonly [number, number][],
): void {
  const base = { waypointIndex: parent.waypointIndex, progress: parent.progress }
  for (const [dx, dz] of offsets) {
    spawnGhostInSim(env, {
      type,
      pathIndex: parent.pathIndex,
      overridePos: { ...base, x: parent.x + dx, z: parent.z + dz },
      mods: { isChildSpawn: true },
    })
  }
}

function spawnDeathChildren(env: SimRunEnv, g: GhostInstance, fromIceBreak?: boolean): void {
  const { sim, events } = env
  const note = (text: string, col: string, dy: number, kind: CalloutKind) =>
    pushCombatCalloutInSim(sim, events, [text, col, g.x, g.y + dy, g.z, kind])
  const pair = (t: GhostType, a: number, b: number) =>
    spawnTwinPair(env, g, t, [
      [-a, b],
      [a, -b],
    ])
  if (g.type === 'dreadnought') {
    note('2 SHIPS', '#fb7185', 3.1, 'shatter')
    pair('ship', 0.55, 0.45)
  } else if (g.type === 'ship') {
    note('CREW', '#2dd4bf', 2.9, 'shatter')
    spawnTwinPair(env, g, 'heavy', [[0, 0]])
    pair('fast', Math.cos(0.5) * 0.6, -Math.sin(0.5) * 0.6)
  } else if (!fromIceBreak) {
    if (g.type === 'boss' && sim.wave >= 20) {
      spawnTwinPair(env, g, 'ship', [[0, 0]])
      pair('wraith_knight', 0.5, 0.35)
    } else if (g.type === 'porcelain') {
      note('', '#e7d7c1', 2.3, 'shatter')
      pair('split', 0.42, 0.3)
    } else if (g.type === 'split') {
      pair('fast', 0.35, 0.25)
    }
  }
}

function emitBanishEffects(
  env: SimRunEnv,
  ghost: GhostInstance,
  isGiant: boolean,
  col: string,
): void {
  const { sim, events } = env
  const [isBoss, isShip, isDread] = [
    ghost.type === 'boss',
    ghost.type === 'ship',
    ghost.type === 'dreadnought',
  ]
  if (!isGiant) {
    if (ELITE_GHOST_TYPES.has(ghost.type)) {
      spawnRingInPool(sim.rings, [ghost.x, ghost.z, 2.2, col])
    }
    events.push({ type: 'haptic', cue: { kind: 'pop', streak: sim.comboStreak } })
    return
  }
  sim.hitStopTimer = isDread || isBoss ? 0.06 : 0.045
  let ringColor = '#fbbf24'
  if (isDread) {
    ringColor = '#ef4444'
  } else if (isShip) {
    ringColor = '#2dd4bf'
  }
  spawnRingInPool(sim.rings, [ghost.x, ghost.z, isDread ? 5.2 : 4.2, ringColor])
  events.push(
    { type: 'haptic', cue: { kind: 'boss_kill' } },
    { type: 'light_flash', args: [ghost.x, 2.2, ghost.z, ringColor, 56, 1.1] },
    { type: 'screen_flash', kind: 'power' },
  )
  if (sim.isEndless && (isBoss || isDread)) {
    events.push({ type: 'bonus_gems', gems: 5 })
    pushCombatCalloutInSim(sim, events, ['+5', '#fde047', ghost.x, 2.7, ghost.z, 'gems'])
  }
}

function handleGhostBanished(
  env: SimRunEnv,
  ghost: GhostInstance,
  opts?: ApplyGhostDamageOpts,
): void {
  const { sim, events } = env
  sim.totalGhostsStopped += 1
  releaseSoulInPool(sim.souls, ghost)
  const srcTower = opts?.sourceTowerId
    ? sim.towers.find((t) => t.id === opts.sourceTowerId)
    : undefined
  if (srcTower) {
    srcTower.pops += 1
  }
  sim.coins += computeKillCoins({
    baseReward: ghost.reward,
    isBurning: ghost.burnTimer > 0,
    isChildSpawn: ghost.isChildSpawn,
    ...(opts?.fromCoinFlame === undefined ? {} : { fromCoinFlame: opts.fromCoinFlame }),
    ...(opts?.coinFlameLevel === undefined ? {} : { coinFlameLevel: opts.coinFlameLevel }),
  })
  sim.pendingScore += ghost.scoreValue
  events.push({ type: 'goal_progress', kind: 'stop_ghosts', amount: 1 })
  if (ghost.burnTimer > 0) {
    events.push({ type: 'discover_combo', combo: 'Coin Burn' })
  }
  const isGiant = ghost.type === 'boss' || ghost.type === 'ship' || ghost.type === 'dreadnought'
  const col = opts?.sourceColor ?? GHOST_SPECS[ghost.type].color
  spawnBurstInPool(
    sim.particles,
    [ghost.x, ghost.y + 1.1, ghost.z, col, isGiant ? 36 : 18, isGiant ? 6.2 : 4.2],
    () => nextSimRandom(sim),
  )
  events.push({ type: 'audio', cue: { kind: 'ghost_banish', isGiant, ghostType: ghost.type } })
  emitBanishEffects(env, ghost, isGiant, col)
  spawnDeathChildren(env, ghost, opts?.fromIceBreak)
}

export function applyGhostDamageInSim(
  env: SimRunEnv,
  ghost: GhostInstance,
  rawDamage: number,
  opts?: ApplyGhostDamageOpts,
): boolean {
  if (ghost.hp <= 0) {
    return false
  }
  const { sim, events } = env
  const res = evaluateGhostDamage(ghost, rawDamage, opts)
  if (res.blockedReason) {
    events.push({
      type: 'audio',
      cue: {
        kind: 'hit_impact',
        towerType: res.blockedReason === 'ice_immune' ? 'ice' : 'fire',
        blocked: true,
      },
    })
    if (ghost.hitFlash <= 0) {
      ghost.hitFlash = HIT_REST + 0.18
      const [kind, color] = BLOCKED_KIND[res.blockedReason]
      pushCombatCalloutInSim(sim, events, ['', color, ghost.x, ghost.y + 2.1, ghost.z, kind])
    }
    return false
  }
  if (res.armorBlocked) {
    events.push({ type: 'audio', cue: { kind: 'hit_impact', towerType: 'fire', blocked: true } })
  }
  if (res.armorCracked) {
    spawnBurstInPool(sim.particles, [ghost.x, ghost.y + 1.1, ghost.z, '#cbd5e1', 12, 4], () =>
      nextSimRandom(sim),
    )
    events.push({ type: 'audio', cue: { kind: 'sword_clash' } })
    pushCombatCalloutInSim(sim, events, ['', '#fde047', ghost.x, ghost.y + 2.2, ghost.z, 'armor'])
  }
  if (!res.killed) {
    return false
  }
  handleGhostBanished(env, ghost, opts)
  return true
}

export function damageGhostsInRadiusInSim(
  env: SimRunEnv,
  zone: { x: number; z: number; radius: number },
  onHit: (g: GhostInstance) => { damage: number; opts: ApplyGhostDamageOpts } | null,
): { structuralDirty: boolean; statusDirty: boolean } {
  const { sim } = env
  let [structuralDirty, statusDirty] = [false, false]
  for (let i = sim.ghosts.length - 1; i >= 0; i--) {
    const g = sim.ghosts[i]
    if (!g || Math.hypot(g.x - zone.x, g.z - zone.z) > zone.radius) {
      continue
    }
    const hit = onHit(g)
    if (!hit) {
      continue
    }
    if (applyGhostDamageInSim(env, g, hit.damage, hit.opts)) {
      sim.ghosts.splice(i, 1)
      structuralDirty = true
    } else {
      statusDirty = true
    }
  }
  return { structuralDirty, statusDirty }
}
