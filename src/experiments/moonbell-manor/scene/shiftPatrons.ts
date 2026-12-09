import { formatSignedNumber } from '../../shared/utils/format.ts'
import { getConfig } from '../config/rules.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { ActiveGhostOrder, EctoplasmSpill } from '../types.ts'
import { kickCamera, setToast, spawnRift, spawnSparks } from './sceneEffects.ts'
import type { SceneActionContext } from './sceneTypes.ts'

function spawnBehavioralEctoSpill(
  ctx: SceneActionContext,
  ghostPos: readonly [number, number, number],
): boolean {
  const s = ctx.refs.simRef.current
  let bestSpot: readonly [number, number] = ctx.config.mapLayout.openFloorSpots[0] ?? [0, 1.2]
  let bestSpotDist = Number.POSITIVE_INFINITY
  for (const spot of ctx.config.mapLayout.openFloorSpots) {
    const occupied = ctx.refs.spillsRef.current.some(
      (sp) => Math.hypot(sp.x - spot[0], sp.z - spot[1]) < 1.35,
    )
    if (occupied) {
      continue
    }
    const d = Math.hypot(spot[0] - ghostPos[0], spot[1] - ghostPos[2])
    if (d < bestSpotDist) {
      bestSpotDist = d
      bestSpot = spot
    }
  }
  const [sx, sz] = bestSpot
  const spill: EctoplasmSpill = {
    id: s.nextFxId++,
    x: sx,
    z: sz,
    radius: 0.88,
    age: 0.05,
  }
  ctx.refs.spillsRef.current = [...ctx.refs.spillsRef.current, spill]
  gameAudio.playEctoSplat()
  haptics.trigger('ectoSquelch')
  spawnSparks(ctx.refs.sparksRef.current, { x: sx, y: 0.28, z: sz, colorHex: '#10b981', count: 12 })
  return true
}

function triggerBehavioralHaunt(
  ctx: SceneActionContext,
  order: ActiveGhostOrder,
): { spillsDirty: boolean; propsDirty: boolean } {
  const tbl = ctx.config.mapLayout.tables[order.tableId]
  if (!tbl) {
    return { spillsDirty: false, propsDirty: false }
  }

  const spillCount = ctx.refs.spillsRef.current.length
  const wantsEcto =
    spillCount < 2 &&
    (order.archetype === 'sailor' ||
      order.archetype === 'botanist' ||
      (spillCount === 0 && Math.random() < 0.3))

  if (wantsEcto) {
    return { spillsDirty: spawnBehavioralEctoSpill(ctx, tbl.ghostPos), propsDirty: false }
  }

  const currentHaunts = ctx.refs.propsRef.current.filter((p) => p.haunted).length
  const maxHaunts = ctx.config.shiftCfg.shift >= 4 ? 2 : 1
  const ownChair = ctx.refs.propsRef.current[order.tableId]
  if (ownChair && !ownChair.haunted && currentHaunts < maxHaunts) {
    ctx.refs.propsRef.current = ctx.refs.propsRef.current.map((p) =>
      p.tableId === order.tableId ? { ...p, haunted: true, intensity: 0.2 } : p,
    )
    gameAudio.playHauntAlert()
    haptics.trigger('hauntAlert')
    spawnSparks(ctx.refs.sparksRef.current, {
      x: tbl.pos[0] + tbl.chairOffset[0],
      y: 0.95,
      z: tbl.pos[2] + tbl.chairOffset[2],
      colorHex: '#c026d3',
      count: 16,
    })
    return { spillsDirty: false, propsDirty: true }
  }
  return { spillsDirty: false, propsDirty: false }
}

function handleOrderDeparture(ctx: SceneActionContext, order: ActiveGhostOrder): boolean {
  const s = ctx.refs.simRef.current
  s.streak = 0
  s.feverActive = false
  const dmg = ctx.config.assistOnRef.current ? 11 : 16
  s.harmony = Math.max(0, s.harmony - dmg)
  kickCamera(s, 0.32, 0.36)
  gameAudio.playGhostSad()
  haptics.trigger('harmonyHit')
  setToast(s, `${order.displayName} departed · ${formatSignedNumber(-dmg)} Harmony`, 'rose')
  order.departTimer = 0.85

  const gp = ctx.config.mapLayout.tables[order.tableId]?.ghostPos
  if (gp) {
    spawnRift(ctx, {
      x: gp[0],
      y: 0,
      z: gp[2],
      yaw: 0,
      color: '#e11d48',
      kind: 'depart',
      duration: 0.9,
    })
    spawnSparks(ctx.refs.sparksRef.current, {
      x: gp[0],
      y: 0.8,
      z: gp[2],
      colorHex: '#e11d48',
      count: 16,
    })
  }

  if (
    ctx.refs.keepsakeRef.current.active &&
    ctx.refs.keepsakeRef.current.forTableId === order.tableId
  ) {
    ctx.refs.keepsakeRef.current = {
      ...ctx.refs.keepsakeRef.current,
      active: false,
      revealedTimer: 0,
    }
  }

  if (order.orderKind === 'keepsake') {
    const anotherNeedsIt = ctx.refs.ordersRef.current.some(
      (other) =>
        other.id !== order.id &&
        other.happyTimer <= 0 &&
        other.departTimer <= 0 &&
        other.orderKind === 'keepsake' &&
        other.keepsakeType === order.keepsakeType,
    )
    if (
      !anotherNeedsIt &&
      ctx.refs.trayRef.current.some(
        (it) => it.kind === 'keepsake' && it.keepsake === order.keepsakeType,
      )
    ) {
      ctx.refs.trayRef.current = ctx.refs.trayRef.current.filter(
        (it) => !(it.kind === 'keepsake' && it.keepsake === order.keepsakeType),
      )
      return true
    }
  }
  return false
}

interface OrderStepAccumulator {
  ordersChanged: boolean
  spillsDirty: boolean
  propsHauntDirty: boolean
  trayDirty: boolean
  nextOrders: ActiveGhostOrder[]
}

interface AdvanceSingleOrderParams {
  ctx: SceneActionContext
  order: ActiveGhostOrder
  dt: number
  patienceDecayRate: number
  acc: OrderStepAccumulator
}

function advanceSingleOrder({
  ctx,
  order,
  dt,
  patienceDecayRate,
  acc,
}: AdvanceSingleOrderParams): void {
  if (order.happyTimer > 0) {
    const nh = order.happyTimer - dt
    if (nh > 0) {
      order.happyTimer = nh
      acc.nextOrders.push(order)
    } else {
      acc.ordersChanged = true
    }
    return
  }
  if (order.departTimer > 0) {
    const nd = order.departTimer - dt
    if (nd > 0) {
      order.departTimer = nd
      acc.nextOrders.push(order)
    } else {
      acc.ordersChanged = true
    }
    return
  }

  const wasSeated = order.spawnAnim >= 0.85
  const enterSpeed = order.entranceStyle === 'rift' ? 0.72 : 0.62
  order.spawnAnim = Math.min(1, order.spawnAnim + dt * enterSpeed)
  if (!wasSeated && order.spawnAnim >= 0.85) {
    acc.ordersChanged = true
  }
  if (order.spawnAnim >= 0.96) {
    order.patience -= dt * patienceDecayRate
  }

  const patienceFrac = order.patience / Math.max(1, order.maxPatience)
  if (!order.hauntTriggered && order.spawnAnim >= 0.98 && patienceFrac < 0.56) {
    order.hauntTriggered = true
    const res = triggerBehavioralHaunt(ctx, order)
    if (res.spillsDirty) {
      acc.spillsDirty = true
    }
    if (res.propsDirty) {
      acc.propsHauntDirty = true
    }
  }

  if (order.patience <= 0) {
    acc.ordersChanged = true
    if (handleOrderDeparture(ctx, order)) {
      acc.trayDirty = true
    }
  }
  acc.nextOrders.push(order)
}

/** Advances seated patron orders, behavioral haunts, departures, and dirty React state sync. */
export function stepPatronOrders(ctx: SceneActionContext, dt: number): void {
  const s = ctx.refs.simRef.current
  const patienceDecayRate = Math.max(0.5, 1 - ctx.config.upgrades.gramophone * 0.1)
  const acc: OrderStepAccumulator = {
    ordersChanged: false,
    spillsDirty: false,
    propsHauntDirty: false,
    trayDirty: false,
    nextOrders: [],
  }

  for (const order of ctx.refs.ordersRef.current) {
    advanceSingleOrder({ ctx, order, dt, patienceDecayRate, acc })
  }

  if (ctx.refs.keepsakeRef.current.active && ctx.refs.keepsakeRef.current.revealedTimer > 0) {
    ctx.refs.keepsakeRef.current.revealedTimer = Math.max(
      0,
      ctx.refs.keepsakeRef.current.revealedTimer - dt,
    )
  }

  ctx.refs.ordersRef.current = acc.nextOrders
  s.orderUiSyncTimer += dt
  const kCur = ctx.refs.keepsakeRef.current
  const kKey = `${kCur.active}:${kCur.alcoveIndex}:${kCur.keepsakeType}:${kCur.revealedTimer > 0}`
  const keepsakeChanged = kKey !== ctx.refs.trackersRef.current.prevKeepsakeKey

  if (
    acc.ordersChanged ||
    acc.spillsDirty ||
    acc.propsHauntDirty ||
    keepsakeChanged ||
    (s.orderUiSyncTimer >= 0.3 && ctx.refs.ordersRef.current.length > 0)
  ) {
    s.orderUiSyncTimer = 0
    if (acc.ordersChanged || ctx.refs.ordersRef.current.length > 0) {
      ctx.setters.setOrders([...ctx.refs.ordersRef.current])
    }
    if (acc.spillsDirty) {
      ctx.setters.setSpills([...ctx.refs.spillsRef.current])
    }
    if (acc.propsHauntDirty) {
      ctx.setters.setPropsState([...ctx.refs.propsRef.current])
    }
    if (acc.trayDirty) {
      ctx.setters.setTray([...ctx.refs.trayRef.current])
    }
    if (keepsakeChanged) {
      ctx.refs.trackersRef.current.prevKeepsakeKey = kKey
      ctx.setters.setKeepsake({ ...kCur })
    }
  }
}

function maybeTriggerAmbientHaunt(ctx: SceneActionContext): void {
  const s = ctx.refs.simRef.current
  const maxHaunts = ctx.config.shiftCfg.shift >= 4 ? 2 : 1
  const currentHaunts = ctx.refs.propsRef.current.filter((p) => p.haunted).length
  if (!(s.timeLeft > 0 && s.hauntTimer <= 0)) {
    return
  }

  s.hauntTimer =
    getConfig('hauntIntervalBase') *
    ctx.config.shiftCfg.hauntIntervalScale *
    1.35 *
    (ctx.config.assistOnRef.current ? 1.25 : 1.0)

  if (!(currentHaunts < maxHaunts && (s.witchingTriggered || ctx.config.shiftCfg.shift >= 2))) {
    return
  }

  const occupiedIds = ctx.refs.ordersRef.current
    .filter((o) => o.happyTimer <= 0 && o.spawnAnim >= 0.95)
    .map((o) => o.tableId)
  const preferred = ctx.refs.propsRef.current.filter(
    (p) => !p.haunted && occupiedIds.includes(p.tableId),
  )
  const pool =
    preferred.length > 0 ? preferred : ctx.refs.propsRef.current.filter((p) => !p.haunted)
  const pick = pool[Math.floor(Math.random() * pool.length)]
  if (!pick) {
    return
  }

  ctx.refs.propsRef.current = ctx.refs.propsRef.current.map((p) =>
    p.tableId === pick.tableId ? { ...p, haunted: true, intensity: 0.2 } : p,
  )
  ctx.setters.setPropsState(ctx.refs.propsRef.current)
  const tbl = ctx.config.mapLayout.tables[pick.tableId]
  gameAudio.playHauntAlert()
  haptics.trigger('hauntAlert')
  if (tbl) {
    spawnSparks(ctx.refs.sparksRef.current, {
      x: tbl.pos[0] + tbl.chairOffset[0],
      y: 0.95,
      z: tbl.pos[2] + tbl.chairOffset[2],
      colorHex: '#c026d3',
      count: 14,
    })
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
        p.haunted = false
        p.intensity = 0
        p.calmedFlash = 0.5
        ctx.refs.chairDropRef.current[p.tableId] = 1.0
        propDirty = true
      } else {
        activeHauntsCount++
        p.intensity = Math.min(1, p.intensity + dt * 0.14)
        const wardScale = ctx.config.activeRelic === 'wardAmulet' ? 0.5 : 1.0
        const drain = (ctx.config.assistOnRef.current ? 1.2 : 2.0) * wardScale * dt
        s.harmony = Math.max(0, s.harmony - drain)
      }
    }
  }
  if (propDirty) {
    ctx.setters.setPropsState([...ctx.refs.propsRef.current])
  }
  return activeHauntsCount
}
