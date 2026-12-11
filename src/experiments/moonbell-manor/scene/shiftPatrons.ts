import { formatSignedNumber } from '../../shared/utils/format.ts'
import { getConfig } from '../config/rules.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { ActiveGhostOrder } from '../types.ts'
import type { SceneActionContext, SceneRenderState } from './SceneWorld.tsx'
import { kickCamera, setToast, spawnRift, spawnSparks } from './sceneEffects.ts'

function spawnBehavioralEctoSpill(
  ctx: SceneActionContext,
  gp: readonly [number, number, number],
): boolean {
  const { refs, config } = ctx
  const s = refs.simRef.current
  let best: readonly [number, number] = config.mapLayout.openFloorSpots[0] ?? [0, 1.2]
  let bestDist = Number.POSITIVE_INFINITY
  for (const spot of config.mapLayout.openFloorSpots) {
    if (refs.spillsRef.current.some((sp) => Math.hypot(sp.x - spot[0], sp.z - spot[1]) < 1.35)) {
      continue
    }
    const d = Math.hypot(spot[0] - gp[0], spot[1] - gp[2])
    if (d < bestDist) {
      ;[bestDist, best] = [d, spot]
    }
  }
  const [x, z] = best
  const spill = { id: s.nextFxId++, x, z, radius: 0.88, age: 0.05 }
  refs.spillsRef.current = [...refs.spillsRef.current, spill]
  gameAudio.playEctoSplat()
  haptics.trigger('ectoSquelch')
  spawnSparks(ctx, [x, 0.28, z], '#10b981', 12)
  return true
}

function hauntChair(ctx: SceneActionContext, tableId: number, sparkCount: number): boolean {
  const tbl = ctx.config.mapLayout.tables[tableId]
  ctx.refs.propsRef.current = ctx.refs.propsRef.current.map((p) =>
    p.tableId === tableId ? { ...p, haunted: true, intensity: 0.2 } : p,
  )
  gameAudio.playHauntAlert()
  haptics.trigger('hauntAlert')
  if (tbl) {
    const pos: [number, number, number] = [
      tbl.pos[0] + tbl.chairOffset[0],
      0.95,
      tbl.pos[2] + tbl.chairOffset[2],
    ]
    spawnSparks(ctx, pos, '#c026d3', sparkCount)
  }
  return true
}

function triggerBehavioralHaunt(ctx: SceneActionContext, order: ActiveGhostOrder) {
  const tbl = ctx.config.mapLayout.tables[order.tableId]
  if (!tbl) {
    return { spillsDirty: false, propsDirty: false }
  }
  const n = ctx.refs.spillsRef.current.length
  const ectoArch = order.archetype === 'sailor' || order.archetype === 'botanist'
  if (n < 2 && (ectoArch || (n === 0 && Math.random() < 0.3))) {
    return { spillsDirty: spawnBehavioralEctoSpill(ctx, tbl.ghostPos), propsDirty: false }
  }
  const maxHaunts = ctx.config.shiftCfg.shift >= 4 ? 2 : 1
  const ownChair = ctx.refs.propsRef.current[order.tableId]
  const canHaunt = ownChair && !ownChair.haunted
  if (canHaunt && ctx.refs.propsRef.current.filter((p) => p.haunted).length < maxHaunts) {
    return { spillsDirty: false, propsDirty: hauntChair(ctx, order.tableId, 16) }
  }
  return { spillsDirty: false, propsDirty: false }
}

function handleOrderDeparture(ctx: SceneActionContext, order: ActiveGhostOrder): boolean {
  const r = ctx.refs
  const s = r.simRef.current
  ;[s.streak, s.feverActive] = [0, false]
  const dmg = ctx.config.assistOnRef.current ? 11 : 16
  s.harmony = Math.max(0, s.harmony - dmg)
  kickCamera(s, 0.32, 0.36)
  gameAudio.playGhostSad()
  haptics.trigger('harmonyHit')
  setToast(s, `${order.displayName} departed · ${formatSignedNumber(-dmg)} Harmony`, 'rose')
  order.departTimer = 0.85

  const gp = ctx.config.mapLayout.tables[order.tableId]?.ghostPos
  if (gp) {
    spawnRift(ctx, [gp[0], 0, gp[2]], '#e11d48', ['depart', 0.9])
    spawnSparks(ctx, [gp[0], 0.8, gp[2]], '#e11d48', 16)
  }
  const ks = r.keepsakeRef.current
  if (ks.active && ks.forTableId === order.tableId) {
    r.keepsakeRef.current = { ...ks, active: false, revealedTimer: 0 }
  }
  if (order.orderKind !== 'keepsake') {
    return false
  }
  const kType = order.keepsakeType
  const needed = r.ordersRef.current.some(
    (o) =>
      o.id !== order.id &&
      o.happyTimer <= 0 &&
      o.departTimer <= 0 &&
      o.orderKind === 'keepsake' &&
      o.keepsakeType === kType,
  )
  const held = r.trayRef.current.some((it) => it.kind === 'keepsake' && it.keepsake === kType)
  if (!needed && held) {
    r.trayRef.current = r.trayRef.current.filter(
      (it) => !(it.kind === 'keepsake' && it.keepsake === kType),
    )
    return true
  }
  return false
}

interface OrderAcc {
  ordersChanged: boolean
  spillsDirty: boolean
  propsDirty: boolean
  trayDirty: boolean
  nextOrders: ActiveGhostOrder[]
}

function advanceSingleOrder(
  ctx: SceneActionContext,
  order: ActiveGhostOrder,
  dt: number,
  acc: OrderAcc,
) {
  let exitKey: 'happyTimer' | 'departTimer' | null = null
  if (order.happyTimer > 0) {
    exitKey = 'happyTimer'
  } else if (order.departTimer > 0) {
    exitKey = 'departTimer'
  }
  if (exitKey) {
    const next = order[exitKey] - dt
    if (next > 0) {
      order[exitKey] = next
      acc.nextOrders.push(order)
    } else {
      acc.ordersChanged = true
    }
    return
  }
  const wasSeated = order.spawnAnim >= 0.85
  const rate = order.entranceStyle === 'rift' ? 0.72 : 0.62
  order.spawnAnim = Math.min(1, order.spawnAnim + dt * rate)
  if (!wasSeated && order.spawnAnim >= 0.85) {
    acc.ordersChanged = true
  }
  if (order.spawnAnim >= 0.96) {
    order.patience -= dt * Math.max(0.5, 1 - ctx.config.upgrades.gramophone * 0.1)
  }
  const lowPatience = order.patience / Math.max(1, order.maxPatience) < 0.56
  if (!order.hauntTriggered && order.spawnAnim >= 0.98 && lowPatience) {
    order.hauntTriggered = true
    const res = triggerBehavioralHaunt(ctx, order)
    acc.spillsDirty ||= res.spillsDirty
    acc.propsDirty ||= res.propsDirty
  }
  if (order.patience <= 0) {
    acc.ordersChanged = true
    acc.trayDirty ||= handleOrderDeparture(ctx, order)
  }
  acc.nextOrders.push(order)
}

/** Advances seated patron orders, behavioral haunts, departures, and dirty React state sync. */
export function stepPatronOrders(ctx: SceneActionContext, dt: number): void {
  const r = ctx.refs
  const s = r.simRef.current
  const acc: OrderAcc = {
    ordersChanged: false,
    spillsDirty: false,
    propsDirty: false,
    trayDirty: false,
    nextOrders: [],
  }
  for (const order of r.ordersRef.current) {
    advanceSingleOrder(ctx, order, dt, acc)
  }
  if (r.keepsakeRef.current.active && r.keepsakeRef.current.revealedTimer > 0) {
    r.keepsakeRef.current.revealedTimer = Math.max(0, r.keepsakeRef.current.revealedTimer - dt)
  }
  r.ordersRef.current = acc.nextOrders
  s.orderUiSyncTimer += dt
  const kCur = r.keepsakeRef.current
  const kKey = `${kCur.active}:${kCur.alcoveIndex}:${kCur.keepsakeType}:${kCur.revealedTimer > 0}`
  const keepsakeChanged = kKey !== r.trackersRef.current.prevKeepsakeKey

  const uiTick = s.orderUiSyncTimer >= 0.3 && acc.nextOrders.length > 0
  if (acc.ordersChanged || acc.spillsDirty || acc.propsDirty || keepsakeChanged || uiTick) {
    s.orderUiSyncTimer = 0
    const dirty: Partial<SceneRenderState> = {}
    if (acc.ordersChanged || acc.nextOrders.length > 0) {
      dirty.orders = [...acc.nextOrders]
    }
    if (acc.spillsDirty) {
      dirty.spills = [...r.spillsRef.current]
    }
    if (acc.propsDirty) {
      dirty.propsState = [...r.propsRef.current]
    }
    if (acc.trayDirty) {
      dirty.tray = [...r.trayRef.current]
    }
    if (keepsakeChanged) {
      r.trackersRef.current.prevKeepsakeKey = kKey
      dirty.keepsake = { ...kCur }
    }
    ctx.patch(dirty)
  }
}

function maybeTriggerAmbientHaunt(ctx: SceneActionContext): void {
  const s = ctx.refs.simRef.current
  if (!(s.timeLeft > 0 && s.hauntTimer <= 0)) {
    return
  }
  const { shiftCfg, assistOnRef } = ctx.config
  const baseHaunt = getConfig('hauntIntervalBase') * shiftCfg.hauntIntervalScale * 1.35
  s.hauntTimer = baseHaunt * (assistOnRef.current ? 1.25 : 1)
  const props = ctx.refs.propsRef.current
  const atCap = props.filter((p) => p.haunted).length >= (shiftCfg.shift >= 4 ? 2 : 1)
  if (atCap || (!s.witchingTriggered && shiftCfg.shift < 2)) {
    return
  }
  const occupied = new Set(
    ctx.refs.ordersRef.current
      .filter((o) => o.happyTimer <= 0 && o.spawnAnim >= 0.95)
      .map((o) => o.tableId),
  )
  const free = props.filter((p) => !p.haunted)
  const preferred = free.filter((p) => occupied.has(p.tableId))
  const pool = preferred.length > 0 ? preferred : free
  const pick = pool[Math.floor(Math.random() * pool.length)]
  if (pick) {
    hauntChair(ctx, pick.tableId, 14)
    ctx.patch({ propsState: props })
  }
}

/** Triggers ambient poltergeist chair haunts and drains Harmony while chairs remain floating. */
export function stepAmbientHaunts(
  ctx: SceneActionContext,
  dt: number,
  closingAllServed: boolean,
): number {
  const s = ctx.refs.simRef.current
  s.hauntTimer -= dt * ctx.config.dailyProfile.hauntSpeedScale
  maybeTriggerAmbientHaunt(ctx)

  let propDirty = false
  let activeHauntsCount = 0
  for (const p of ctx.refs.propsRef.current) {
    if (p.calmedFlash > 0) {
      p.calmedFlash = Math.max(0, p.calmedFlash - dt)
      if (p.calmedFlash === 0) {
        propDirty = true
      }
    }
    if (p.haunted) {
      if (closingAllServed) {
        ;[p.haunted, p.intensity, p.calmedFlash] = [false, 0, 0.5]
        ctx.refs.chairDropRef.current[p.tableId] = 1.0
        propDirty = true
      } else {
        activeHauntsCount++
        p.intensity = Math.min(1, p.intensity + dt * 0.14)
        const drain =
          (ctx.config.assistOnRef.current ? 1.2 : 2.0) *
          (ctx.config.activeRelic === 'wardAmulet' ? 0.5 : 1)
        s.harmony = Math.max(0, s.harmony - drain * dt)
      }
    }
  }
  if (propDirty) {
    ctx.patch({ propsState: [...ctx.refs.propsRef.current] })
  }
  return activeHauntsCount
}
