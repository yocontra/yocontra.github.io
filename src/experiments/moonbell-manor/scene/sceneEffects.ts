import { type Camera, PerspectiveCamera, Vector3 } from 'three'
import { approach } from '../../shared/input/touch.ts'
import { formatSignedNumber } from '../../shared/utils/format.ts'
import { getConfig } from '../config/rules.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { clampHarmony } from '../simulation/shiftState.ts'
import type {
  CaretakerActionAnim,
  SparkParticle,
  TeaType,
  ToastTone,
  WorldPopup,
} from '../types.ts'
import { MAX_SPARKS } from './props/HauntedEffects.tsx'
import type { SceneActionContext, SceneRenderState, SceneSimState } from './SceneWorld.tsx'

export function addScore(ctx: SceneActionContext, pts: number): void {
  if (pts) {
    ctx.setGameState((prev) => ({ ...prev, score: prev.score + pts }))
  }
}

/** Allocates the fixed-size reusable spark particle pool. */
export const createInitialSparkPool = (): SparkParticle[] =>
  Array.from({ length: MAX_SPARKS }, () => ({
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

type Pt = readonly [number, number, number]
const _camDesired = new Vector3()
const _camLookAt = new Vector3()

export const INITIAL_CAMERA = {
  fov: getConfig('fov'),
  near: 0.4,
  far: 140,
  position: [getConfig('cameraX'), getConfig('cameraY'), getConfig('cameraZ')] as [
    number,
    number,
    number,
  ],
}

/** Computes responsive pullback, FOV, and horizontal follow weights for portrait & wide screens. */
export function computeCameraRig(width: number, height: number) {
  const aspect = width / Math.max(1, height)
  const clampedAspect = Math.max(aspect, 0.32)
  const baseFov = getConfig('fov')
  let pullback = aspect < 1.35 ? 1.08 : 1
  let fov = aspect < 1.35 ? baseFov + 3 : baseFov
  if (aspect < 1) {
    pullback = Math.min(1.88, 1.04 / clampedAspect ** 0.56)
    fov = Math.min(78, baseFov / clampedAspect ** 0.36)
  }
  let [followX, lookX] = [0.38, 0.3]
  if (aspect < 0.55) {
    ;[followX, lookX] = [0.72, 0.62]
  } else if (aspect < 0.85) {
    ;[followX, lookX] = [0.55, 0.45]
  }
  return { aspect, pullback, fov, followX, lookX }
}

/** Smoothly frames the Caretaker during launch countdown or active follow tracking. */
export function updateSceneCamera(
  camera: Camera,
  viewport: readonly [number, number],
  playerPos: Vector3,
  opts: { dt: number; sim?: SceneSimState },
): void {
  const { pullback, followX, lookX } = computeCameraRig(viewport[0], viewport[1])
  const { dt, sim } = opts
  const shake = sim && sim.shakeTimer > 0 ? sim.shakeMag * Math.min(1, sim.shakeTimer * 4) : 0
  const jitter = (s: number) => (shake > 0 ? (Math.random() - 0.5) * shake * s : 0)

  _camDesired.set(
    playerPos.x * followX + getConfig('cameraX') + jitter(1),
    getConfig('cameraY') * pullback + jitter(0.65),
    playerPos.z * (sim ? 0.38 : 0.42) + getConfig('cameraZ') * pullback,
  )
  camera.position.lerp(_camDesired, Math.min(1, (sim ? 5.2 : 5) * dt))
  _camLookAt.set(playerPos.x * lookX, sim ? 0.55 : 0.4, sim ? playerPos.z * 0.3 - 0.5 : -0.4)
  camera.lookAt(_camLookAt)

  if (sim && camera instanceof PerspectiveCamera) {
    const targetFov = sim.baseFov + (sim.dashTimer > 0 ? 4.2 : 0)
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = approach(camera.fov, targetFov, 14, dt)
      camera.updateProjectionMatrix()
    }
  }
}

/** Activates up to `count` pooled sparks around `pos` with upward burst velocity. */
export function spawnSparks(ctx: SceneActionContext, pos: Pt, colorHex: string, count = 16): void {
  const list = ctx.refs.sparksRef.current
  let spawned = 0
  for (let i = 0; i < MAX_SPARKS && spawned < count; i++) {
    const p = list[i]
    if (p && !p.active) {
      const angle = Math.random() * Math.PI * 2
      const speed = 1.6 + Math.random() * 2.9
      const life = 0.52 + Math.random() * 0.45
      Object.assign(p, {
        active: true,
        x: pos[0],
        y: pos[1],
        z: pos[2],
        vx: Math.cos(angle) * speed,
        vy: 2.0 + Math.random() * 2.6,
        vz: Math.sin(angle) * speed,
        life,
        maxLife: life,
        colorHex,
        size: 0.08 + Math.random() * 0.11,
      })
      spawned++
    }
  }
}

export function spawnPopup(
  ctx: SceneActionContext,
  [x, y, z]: Pt,
  text: string,
  tone: WorldPopup['tone'] = 'gold',
) {
  const r = ctx.refs
  r.popupsRef.current = [
    ...r.popupsRef.current.slice(-5),
    { id: r.simRef.current.nextFxId++, x, y, z, text, tone, life: 1.15, maxLife: 1.15 },
  ]
  ctx.patch({ popups: r.popupsRef.current })
}

export function spawnRift(
  ctx: SceneActionContext,
  [x, y, z]: Pt,
  color: string,
  [kind, duration, yaw = 0]: readonly ['rift' | 'doorway' | 'ascend' | 'depart', number, number?],
) {
  const r = ctx.refs
  r.riftsRef.current = [
    ...r.riftsRef.current.slice(-7),
    { id: r.simRef.current.nextFxId++, x, y, z, yaw, color, kind, age: 0, duration },
  ]
  ctx.patch({ rifts: r.riftsRef.current })
}

export const triggerCaretakerAnim = (
  ctx: SceneActionContext,
  kind: CaretakerActionAnim['kind'],
  duration: number,
) => {
  ctx.refs.actionAnimRef.current = { kind, time: 0, duration }
}

export function spawnServedCup(
  ctx: SceneActionContext,
  tableId: number,
  tea: TeaType,
  blessed = false,
) {
  const r = ctx.refs
  const fromPos: [number, number, number] = [
    r.playerPosRef.current.x,
    1.15,
    r.playerPosRef.current.z,
  ]
  const cup = {
    id: r.simRef.current.nextFxId++,
    tableId,
    tea,
    blessed,
    life: 1.55,
    maxLife: 1.55,
    fromPos,
  }
  r.servedCupsRef.current = [...r.servedCupsRef.current.filter((i) => i.tableId !== tableId), cup]
  ctx.patch({ servedCups: r.servedCupsRef.current })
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
  ctx.patch({ spills: ctx.refs.spillsRef.current })

  const s = ctx.refs.simRef.current
  const relicMult = ctx.config.activeRelic === 'quicksilverVelvet' ? 2 : 1
  const cycleMult = 1 + (ctx.config.moonCycle - 1) * 0.2
  const pts = Math.round(60 * (s.witchingTriggered ? 2 : 1) * relicMult * cycleMult)
  s.harmony = clampHarmony(s.harmony + 4, s.maxHarmony)
  s.shardsEarned += Math.round(5 * relicMult * ctx.config.dailyProfile.shardMultiplier * cycleMult)
  if (refundDash) {
    s.dashCooldown = 0
  }

  gameAudio.playEctoCleanse()
  haptics.trigger('cleanse')
  ctx.callbacks.onContractEvent('cleanse_ecto')
  spawnSparks(ctx, [target.x, 0.35, target.z], '#34d399', 20)
  const signed = formatSignedNumber(pts)
  spawnPopup(ctx, [target.x, 1.0, target.z], refundDash ? `Cleansed ${signed}` : signed, 'emerald')
  addScore(ctx, pts)
}

/** Advances floating popups, served cup props, and spectral rifts, syncing React state only on expiry. */
export function tickTransientEffects(dt: number, ctx: SceneActionContext): void {
  const dirty: Partial<SceneRenderState> = {}
  const step = <T extends { life?: number; age?: number; duration?: number }>(
    ref: { current: T[] },
    key: 'popups' | 'servedCups' | 'rifts',
    isAge = false,
  ) => {
    if (ref.current.length === 0) {
      return
    }
    const alive = (it: T) => (isAge ? (it.age ?? 0) < (it.duration ?? 0) : (it.life ?? 0) > 0)
    let expired = false
    for (const item of ref.current) {
      if (isAge && item.age !== undefined) {
        item.age += dt
      } else if (item.life !== undefined) {
        item.life -= dt
      }
      if (!alive(item)) {
        expired = true
      }
    }
    if (expired) {
      ref.current = ref.current.filter(alive)
      ;(dirty as Record<string, unknown>)[key] = ref.current
    }
  }
  step(ctx.refs.popupsRef, 'popups')
  step(ctx.refs.servedCupsRef, 'servedCups')
  step(ctx.refs.riftsRef, 'rifts', true)
  if (Object.keys(dirty).length > 0) {
    ctx.patch(dirty)
  }
}
