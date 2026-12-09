import { formatSignedNumber } from '../../shared/utils/format.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { clampHarmony } from '../simulation/shiftState.ts'
import type {
  CaretakerActionAnim,
  ServedCupEffect,
  SparkParticle,
  SpectralRiftEffect,
  TeaType,
  ToastTone,
  WorldPopup,
} from '../types.ts'
import { MAX_SPARKS } from './props/BellAndSparks.tsx'
import type { SceneActionContext, SceneRefs, SceneSetters, SceneSimState } from './sceneTypes.ts'

/** Allocates the fixed-size reusable spark particle pool. */
export function createInitialSparkPool(): SparkParticle[] {
  return Array.from({ length: MAX_SPARKS }, () => ({
    active: false,
    x: 0,
    y: -50,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1,
    colorHex: '#f59e0b',
    size: 0.12,
  }))
}

export interface SparkBurstParams {
  x: number
  y: number
  z: number
  colorHex: string
  count?: number
}

/** Activates up to `count` pooled sparks around `(x, y, z)` with upward burst velocity. */
export function spawnSparks(list: SparkParticle[], params: SparkBurstParams): void {
  const count = params.count ?? 16
  let spawned = 0
  for (let i = 0; i < MAX_SPARKS && spawned < count; i++) {
    const p = list[i]
    if (p && !p.active) {
      const angle = Math.random() * Math.PI * 2
      const speed = 1.6 + Math.random() * 2.9
      p.active = true
      p.x = params.x
      p.y = params.y
      p.z = params.z
      p.vx = Math.cos(angle) * speed
      p.vy = 2.0 + Math.random() * 2.6
      p.vz = Math.sin(angle) * speed
      p.life = 0.52 + Math.random() * 0.45
      p.maxLife = p.life
      p.colorHex = params.colorHex
      p.size = 0.08 + Math.random() * 0.11
      spawned++
    }
  }
}

export interface PopupParams {
  x: number
  y: number
  z: number
  text: string
  tone?: WorldPopup['tone']
}

export function spawnPopup(ctx: SceneActionContext, params: PopupParams): void {
  const popup: WorldPopup = {
    id: ctx.refs.simRef.current.nextFxId++,
    x: params.x,
    y: params.y,
    z: params.z,
    text: params.text,
    tone: params.tone ?? 'gold',
    life: 1.15,
    maxLife: 1.15,
  }
  ctx.refs.popupsRef.current = [...ctx.refs.popupsRef.current.slice(-5), popup]
  ctx.setters.setPopups(ctx.refs.popupsRef.current)
}

export interface RiftEffectParams {
  x: number
  y: number
  z: number
  yaw: number
  color: string
  kind: SpectralRiftEffect['kind']
  duration: number
}

export function spawnRift(ctx: SceneActionContext, params: RiftEffectParams): void {
  const rift: SpectralRiftEffect = {
    id: ctx.refs.simRef.current.nextFxId++,
    x: params.x,
    y: params.y,
    z: params.z,
    yaw: params.yaw,
    color: params.color,
    kind: params.kind,
    age: 0,
    duration: params.duration,
  }
  ctx.refs.riftsRef.current = [...ctx.refs.riftsRef.current.slice(-7), rift]
  ctx.setters.setRifts(ctx.refs.riftsRef.current)
}

export function triggerCaretakerAnim(
  ctx: SceneActionContext,
  kind: CaretakerActionAnim['kind'],
  duration: number,
): void {
  ctx.refs.actionAnimRef.current = { kind, time: 0, duration }
}

export function spawnServedCup(
  ctx: SceneActionContext,
  tableId: number,
  tea: TeaType,
  blessed = false,
): void {
  const cup: ServedCupEffect = {
    id: ctx.refs.simRef.current.nextFxId++,
    tableId,
    tea,
    blessed,
    life: 1.55,
    maxLife: 1.55,
    fromPos: [ctx.refs.playerPosRef.current.x, 1.15, ctx.refs.playerPosRef.current.z],
  }
  ctx.refs.servedCupsRef.current = [
    ...ctx.refs.servedCupsRef.current.filter((item) => item.tableId !== tableId),
    cup,
  ]
  ctx.setters.setServedCups(ctx.refs.servedCupsRef.current)
}

export function kickCamera(sim: SceneSimState, duration = 0.14, magnitude = 0.18): void {
  sim.shakeTimer = Math.max(sim.shakeTimer, duration)
  sim.shakeMag = Math.max(sim.shakeMag, magnitude)
}

export function setToast(sim: SceneSimState, msg: string, tone: ToastTone = 'gold'): void {
  sim.toast = msg
  sim.toastTone = tone
  sim.toastTimer = 2.6
}

/** Cleanses a single Ectoplasm spill, optionally refunding Dash cooldown on swept dash. */
export function cleanseSpill(ctx: SceneActionContext, spillId: number, refundDash: boolean): void {
  const target = ctx.refs.spillsRef.current.find((sp) => sp.id === spillId)
  if (!target) {
    return
  }
  ctx.refs.spillsRef.current = ctx.refs.spillsRef.current.filter((sp) => sp.id !== spillId)
  ctx.setters.setSpills(ctx.refs.spillsRef.current)

  const s = ctx.refs.simRef.current
  const witchMult = s.witchingTriggered ? 2 : 1
  const relicMult = ctx.config.activeRelic === 'quicksilverVelvet' ? 2 : 1
  const cycleMult = 1 + (ctx.config.moonCycle - 1) * 0.2
  const pts = Math.round(60 * witchMult * relicMult * cycleMult)
  s.harmony = clampHarmony(s.harmony + 4, s.maxHarmony)
  s.shardsEarned += Math.round(5 * relicMult * ctx.config.dailyProfile.shardMultiplier * cycleMult)
  if (refundDash) {
    s.dashCooldown = 0
  }

  gameAudio.playEctoCleanse()
  haptics.trigger('cleanse')
  ctx.callbacks.onContractEvent('cleanse_ecto')
  spawnSparks(ctx.refs.sparksRef.current, {
    x: target.x,
    y: 0.35,
    z: target.z,
    colorHex: '#34d399',
    count: 20,
  })
  spawnPopup(ctx, {
    x: target.x,
    y: 1.0,
    z: target.z,
    text: refundDash ? `Cleansed ${formatSignedNumber(pts)}` : formatSignedNumber(pts),
    tone: 'emerald',
  })
  ctx.setters.setGameState((prev) => ({ ...prev, score: prev.score + pts }))
}

/** Advances floating popups, served cup props, and spectral rifts, syncing React state only on expiry. */
export function tickTransientEffects(dt: number, refs: SceneRefs, setters: SceneSetters): void {
  if (refs.popupsRef.current.length > 0) {
    let expired = false
    for (const popup of refs.popupsRef.current) {
      popup.life -= dt
      if (popup.life <= 0) {
        expired = true
      }
    }
    if (expired) {
      refs.popupsRef.current = refs.popupsRef.current.filter((p) => p.life > 0)
      setters.setPopups(refs.popupsRef.current)
    }
  }

  if (refs.servedCupsRef.current.length > 0) {
    let expired = false
    for (const cup of refs.servedCupsRef.current) {
      cup.life -= dt
      if (cup.life <= 0) {
        expired = true
      }
    }
    if (expired) {
      refs.servedCupsRef.current = refs.servedCupsRef.current.filter((c) => c.life > 0)
      setters.setServedCups(refs.servedCupsRef.current)
    }
  }

  if (refs.riftsRef.current.length > 0) {
    let expired = false
    for (const rift of refs.riftsRef.current) {
      rift.age += dt
      if (rift.age >= rift.duration) {
        expired = true
      }
    }
    if (expired) {
      refs.riftsRef.current = refs.riftsRef.current.filter((r) => r.age < r.duration)
      setters.setRifts(refs.riftsRef.current)
    }
  }
}
