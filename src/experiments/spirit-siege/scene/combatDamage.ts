import { GHOST_SPECS } from '../config/ghosts.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { type DamageEvalOpts, evaluateGhostDamage } from '../simulation/combat.ts'
import { computeKillCoins } from '../simulation/economy.ts'
import {
  spawnBeamInPool,
  spawnBurstInPool,
  spawnMuzzleInPool,
  spawnPoolInPool,
  spawnRingInPool,
} from '../simulation/engine.ts'
import type { SimulationState } from '../simulation/types.ts'
import type {
  CalloutKind,
  ComboCallout,
  GameState,
  GhostInstance,
  GhostMetaItem,
  GhostType,
  TowerBranch,
} from '../types.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'
import type { WaveControlEnv } from './waveControl.ts'

export interface SpawnGhostParams {
  type: GhostType
  pathIndex: number
  overridePos?: { x: number; z: number; waypointIndex: number; progress?: number }
  mods?: { armored?: boolean; cloaked?: boolean; isChildSpawn?: boolean }
}
export interface GhostDamageContext {
  runtime: SceneRuntimeRefs
  setters: SceneStateSetters
  spawnGhost: (params: SpawnGhostParams) => void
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

export function pushCombatCallout(
  sim: SimulationState,
  setCallouts: SceneStateSetters['setComboCallouts'],
  [text, color, x, y, z, kind]: readonly [string, string, number, number, number, CalloutKind?],
): void {
  if (kind && NOISY_CALLOUT_KINDS.has(kind)) {
    const existing = sim.callouts.find(
      (c) => c.kind === kind && (c.life > 0.36 || Math.hypot(c.x - x, c.z - z) < 3.5),
    )
    if (existing) {
      existing.text = text
      existing.color = color
      existing.x = x
      existing.y = y
      existing.z = z
      existing.life = 0.72
      setCallouts([...sim.callouts])
      return
    }
  }
  const item: ComboCallout = {
    id: sim.nextCalloutId++,
    text,
    color,
    ...(kind ? { kind } : {}),
    x,
    y,
    z,
    life: 0.72,
  }
  sim.callouts = [...sim.callouts.slice(-2), item]
  setCallouts([...sim.callouts])
}

export function triggerCombatLightFlash(
  runtime: Pick<SceneRuntimeRefs, 'combatFlashRef' | 'camShakeRef'>,
  [x, y, z, color, intensity = 14, shake = 0]: readonly [
    number,
    number,
    number,
    string,
    number?,
    number?,
  ],
): void {
  runtime.combatFlashRef.current = {
    intensity: Math.min(18, Math.max(0, intensity * 0.32)),
    x,
    y,
    z,
    color,
  }
  if (shake > 0) {
    runtime.camShakeRef.current = Math.min(1.4, Math.max(runtime.camShakeRef.current, shake))
  }
}

export const buildGhostMetaSnapshot = (sim: SimulationState): GhostMetaItem[] =>
  sim.ghosts.map((g) => ({
    id: g.id,
    type: g.type,
    isChilled: g.chillTimer > 0,
    isFrozen: g.freezeTimer > 0,
    isBurning: g.burnTimer > 0,
    isAcid: g.acidTimer > 0,
    isWeak: g.weakTimer > 0,
    isHidden: g.isHidden,
    isArmored: g.isArmored && g.armorIntact,
    isHitFlash: false,
    hpBucket: Math.max(0, Math.min(10, Math.ceil((g.hp / g.maxHp) * 10))),
  }))

export function registerComboStreakInSim(
  sim: SimulationState,
  setGameState: (updater: (prev: GameState) => GameState) => void,
): void {
  sim.totalCombosTriggered += 1
  sim.comboStreak = Math.min(5, sim.comboStreak + 1)
  sim.comboStreakTimer = 7
  if (sim.comboStreak >= 2) {
    sim.coins += sim.comboStreak * 2
    setGameState((prev) => ({ ...prev, score: prev.score + sim.comboStreak * 30 }))
  }
}

export function triggerElementalCombo(
  env: WaveControlEnv,
  o: {
    kind: CalloutKind
    discover: string
    color: string
    calloutColor?: string
    x: number
    y?: number
    z: number
    intensity: number
    shake: number
    playAudio: (streak: number) => void
  },
): void {
  const [sim, cb] = [env.runtime.simRef.current, env.runtime.callbacksRef.current]
  registerComboStreakInSim(sim, env.setGameState)
  o.playAudio(sim.comboStreak)
  haptics.combo(sim.comboStreak)
  triggerCombatLightFlash(env.runtime, [o.x, 1.8, o.z, o.color, o.intensity, o.shake])
  cb.onScreenFlash?.('combo')
  cb.onGoalProgress('trigger_combos', 1)
  cb.onDiscoverCombo(o.discover)
  const suffix = sim.comboStreak >= 2 ? `x${sim.comboStreak}` : ''
  pushCombatCallout(sim, env.setters.setComboCallouts, [
    suffix,
    o.calloutColor ?? o.color,
    o.x,
    o.y ?? 2.35,
    o.z,
    o.kind,
  ])
}

export const emitBurstParticles = (
  sim: SimulationState,
  a: readonly [number, number, number, string, number?, number?],
) => spawnBurstInPool(sim.particles, a)
export const emitMuzzleVec = (
  sim: SimulationState,
  p: readonly [number, number, number],
  d: readonly [number, number, number],
  c: readonly [string, number, number],
) => spawnMuzzleInPool(sim.particles, p, d, c)
export const emitBeam = (
  sim: SimulationState,
  a: readonly [number, number, number, number, number, number, string, boolean?],
) => spawnBeamInPool(sim.beams, a)
export const emitShockRing = (sim: SimulationState, a: readonly [number, number, number, string]) =>
  spawnRingInPool(sim.rings, a)
export const emitAcidPool = (
  sim: SimulationState,
  a: readonly [number, number, number, number, number, string, TowerBranch, number, string],
) => spawnPoolInPool(sim.pools, a)

export function spliceGhostById(sim: SimulationState, id: number): void {
  const idx = sim.ghosts.findIndex((gg) => gg.id === id)
  if (idx !== -1) {
    sim.ghosts.splice(idx, 1)
  }
}

function spawnTwinPair(
  ctx: GhostDamageContext,
  parent: GhostInstance,
  type: GhostType,
  offsets: readonly [number, number][],
): void {
  const base = { waypointIndex: parent.waypointIndex, progress: parent.progress }
  for (const [dx, dz] of offsets) {
    ctx.spawnGhost({
      type,
      pathIndex: parent.pathIndex,
      overridePos: { ...base, x: parent.x + dx, z: parent.z + dz },
      mods: { isChildSpawn: true },
    })
  }
}

function spawnDeathChildren(
  g: GhostInstance,
  fromIceBreak: boolean | undefined,
  sim: SimulationState,
  ctx: GhostDamageContext,
): void {
  const note = (text: string, col: string, dy: number, kind: CalloutKind) =>
    pushCombatCallout(sim, ctx.setters.setComboCallouts, [text, col, g.x, g.y + dy, g.z, kind])
  const pair = (t: GhostType, a: number, b: number) =>
    spawnTwinPair(ctx, g, t, [
      [-a, b],
      [a, -b],
    ])
  if (g.type === 'dreadnought') {
    note('2 SHIPS', '#fb7185', 3.1, 'shatter')
    pair('ship', 0.55, 0.45)
  } else if (g.type === 'ship') {
    note('CREW', '#2dd4bf', 2.9, 'shatter')
    spawnTwinPair(ctx, g, 'heavy', [[0, 0]])
    pair('fast', Math.cos(0.5) * 0.6, -Math.sin(0.5) * 0.6)
  } else if (!fromIceBreak) {
    if (g.type === 'boss' && sim.wave >= 20) {
      spawnTwinPair(ctx, g, 'ship', [[0, 0]])
      pair('wraith_knight', 0.5, 0.35)
    } else if (g.type === 'porcelain') {
      note('', '#e7d7c1', 2.3, 'shatter')
      pair('split', 0.42, 0.3)
    } else if (g.type === 'split') {
      pair('fast', 0.35, 0.25)
    }
  }
}

function handleGhostBanished(
  ghost: GhostInstance,
  opts: ApplyGhostDamageOpts | undefined,
  ctx: GhostDamageContext,
): void {
  const { runtime, setters } = ctx
  const [sim, cb] = [runtime.simRef.current, runtime.callbacksRef.current]
  sim.totalGhostsStopped += 1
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
    fromCoinFlame: opts?.fromCoinFlame,
    coinFlameLevel: opts?.coinFlameLevel,
  })
  sim.pendingScore += ghost.scoreValue
  cb.onGoalProgress('stop_ghosts', 1)
  if (ghost.burnTimer > 0) {
    cb.onDiscoverCombo('Coin Burn')
  }
  const [isBoss, isShip, isDread] = [
    ghost.type === 'boss',
    ghost.type === 'ship',
    ghost.type === 'dreadnought',
  ]
  const isGiant = isBoss || isShip || isDread
  emitBurstParticles(sim, [
    ghost.x,
    ghost.y + 1.1,
    ghost.z,
    opts?.sourceColor ?? GHOST_SPECS[ghost.type].color,
    isGiant ? 36 : 12,
    isGiant ? 6.2 : 3.4,
  ])
  gameAudio.playGhostBanish(isGiant, ghost.type)
  if (isGiant) {
    haptics.bossKill()
    sim.hitStopTimer = isDread || isBoss ? 0.06 : 0.045
    let ringColor = '#fbbf24'
    if (isDread) {
      ringColor = '#ef4444'
    } else if (isShip) {
      ringColor = '#2dd4bf'
    }
    emitShockRing(sim, [ghost.x, ghost.z, isDread ? 5.2 : 4.2, ringColor])
    triggerCombatLightFlash(runtime, [ghost.x, 2.2, ghost.z, ringColor, 56, 1.1])
    cb.onScreenFlash?.('power')
    if (sim.isEndless && (isBoss || isDread)) {
      cb.onBonusGems?.(5)
      pushCombatCallout(sim, setters.setComboCallouts, [
        '+5',
        '#fde047',
        ghost.x,
        2.7,
        ghost.z,
        'gems',
      ])
    }
  } else {
    haptics.pop(sim.comboStreak)
  }
  spawnDeathChildren(ghost, opts?.fromIceBreak, sim, ctx)
}

export function applyGhostDamage(
  ghost: GhostInstance,
  rawDamage: number,
  ctx: GhostDamageContext,
  opts?: ApplyGhostDamageOpts,
): boolean {
  if (ghost.hp <= 0) {
    return false
  }
  const [sim, res] = [ctx.runtime.simRef.current, evaluateGhostDamage(ghost, rawDamage, opts)]
  if (res.blockedReason) {
    gameAudio.playHitImpact(res.blockedReason === 'ice_immune' ? 'ice' : 'fire', true)
    if (ghost.hitFlash <= 0) {
      ghost.hitFlash = 0.18
      const [kind, color] = BLOCKED_KIND[res.blockedReason]
      pushCombatCallout(sim, ctx.setters.setComboCallouts, [
        '',
        color,
        ghost.x,
        ghost.y + 2.1,
        ghost.z,
        kind,
      ])
    }
    return false
  }
  if (res.armorBlocked) {
    gameAudio.playHitImpact('fire', true)
  }
  if (res.armorCracked) {
    emitBurstParticles(sim, [ghost.x, ghost.y + 1.1, ghost.z, '#cbd5e1', 12, 4])
    gameAudio.playSwordClash()
    pushCombatCallout(sim, ctx.setters.setComboCallouts, [
      '',
      '#fde047',
      ghost.x,
      ghost.y + 2.2,
      ghost.z,
      'armor',
    ])
  }
  if (!res.killed) {
    return false
  }
  handleGhostBanished(ghost, opts, ctx)
  return true
}

export function damageGhostsInRadius(
  sim: SimulationState,
  zone: { x: number; z: number; radius: number },
  dmgCtx: GhostDamageContext,
  onHit: (g: GhostInstance) => { damage: number; opts: ApplyGhostDamageOpts } | null,
): { structuralDirty: boolean; statusDirty: boolean } {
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
    if (applyGhostDamage(g, hit.damage, dmgCtx, hit.opts)) {
      sim.ghosts.splice(i, 1)
      structuralDirty = true
    } else {
      statusDirty = true
    }
  }
  return { structuralDirty, statusDirty }
}
