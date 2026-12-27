import { approach } from '../../shared/input/touch.ts'
import { formatNumber, formatSignedNumber } from '../../shared/utils/format.ts'
import { GHOST_CATALOG, KEEPSAKE_META } from '../config/catalog.ts'
import type { MapLayoutDef } from '../config/maps.ts'
import { TOTAL_SHIFTS } from '../config/rules.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { createGhostOrder } from '../simulation/orders.ts'
import { computeShiftCompletionBonus, createShiftSummary } from '../simulation/shiftState.ts'
import type { BonusShardMote, SurgeEventKind } from '../types.ts'
import type { SceneActionContext, SceneRenderState } from './SceneWorld.tsx'
import {
  addScore,
  kickCamera,
  setToast,
  spawnPopup,
  spawnRift,
  spawnSparks,
} from './sceneEffects.ts'

const SURGE_POOL = ['starfall', 'soulfire', 'phantomRush', 'mischief'] as const
const SURGE_TOAST: Record<
  Exclude<(typeof SURGE_POOL)[number], 'starfall'>,
  readonly [string, 'gold' | 'teal' | 'violet']
> = {
  soulfire: ['Soulfire Surge · Hearth Blessings Restore +12 Harmony', 'gold'],
  phantomRush: ['Phantom Rush · +50% Spirit Offering Score', 'teal'],
  mischief: ['Poltergeist Mischief · 2× Chair Calm Bonus', 'violet'],
}
const WITCHING_HOUR_SECONDS = 18

export function spawnPatronOrder(ctx: SceneActionContext): void {
  const s = ctx.refs.simRef.current
  const occupied = new Set(ctx.refs.ordersRef.current.map((o) => o.tableId))
  const freeTables = ctx.config.mapLayout.tables.filter((t) => !occupied.has(t.id))
  const chosenTable = freeTables[Math.floor(Math.random() * freeTables.length)]
  if (!chosenTable) {
    return
  }

  const newOrder = createGhostOrder({
    id: s.nextGuestId++,
    tableId: chosenTable.id,
    shift: ctx.config.shiftCfg.shift,
    moonCycle: ctx.config.moonCycle,
    dailyProfile: ctx.config.dailyProfile,
    seatedArchetypes: ctx.refs.ordersRef.current.map((o) => o.archetype),
    keepsakeActive: ctx.refs.keepsakeRef.current.active,
    holdingKeepsake: ctx.refs.trayRef.current.some((it) => it.kind === 'keepsake'),
    forceVip: ctx.config.shiftCfg.vipGuaranteed && !s.vipSpawned && s.served >= 2,
    assistOn: ctx.config.assistOnRef.current,
    helped: ctx.config.careHelpRef.current,
  })
  if (newOrder.archetype === 'vip') {
    s.vipSpawned = true
  }
  ctx.refs.ordersRef.current = [...ctx.refs.ordersRef.current, newOrder]
  ctx.patch({ orders: ctx.refs.ordersRef.current })

  if (newOrder.entranceStyle === 'rift') {
    const gp = chosenTable.ghostPos
    const yaw = Math.atan2(chosenTable.pos[0] - gp[0], chosenTable.pos[2] - gp[2]) + Math.PI
    const [rx, rz] = [gp[0] + Math.sin(yaw) * 0.92, gp[2] + Math.cos(yaw) * 0.92]
    spawnRift(ctx, [rx, 1.25, rz], newOrder.accentColor, ['rift', 1.45, yaw])
    gameAudio.playRiftTear(newOrder.archetype === 'vip')
    spawnSparks(ctx, [rx, 1.2, rz], newOrder.accentColor, 20)
  } else {
    spawnRift(ctx, [0, 0, 6.55], newOrder.accentColor, ['doorway', 1.25])
    gameAudio.playGhostArrive(false)
    spawnSparks(ctx, [0, 0.85, 6.55], newOrder.accentColor, 16)
  }

  if (newOrder.orderKind === 'keepsake') {
    const alcoveIndex = Math.floor(Math.random() * ctx.config.mapLayout.alcoves.length)
    const keepsakeType = GHOST_CATALOG[newOrder.archetype].keepsake
    ctx.refs.keepsakeRef.current = {
      active: true,
      alcoveIndex,
      keepsakeType,
      revealedTimer: 0,
      forTableId: chosenTable.id,
    }
    ctx.patch({ keepsake: ctx.refs.keepsakeRef.current })
    setToast(s, `${newOrder.displayName} seeks a ${KEEPSAKE_META[keepsakeType].label} · Ring Bell`)
  } else if (newOrder.archetype === 'vip') {
    setToast(s, `${ctx.config.dailyProfile.vipName} has rifted into the manor`)
  }
}

export function stepBonusMotes(ctx: SceneActionContext, dt: number): void {
  if (ctx.refs.bonusMotesRef.current.length === 0) {
    return
  }
  const [s, { x: px, z: pz }] = [ctx.refs.simRef.current, ctx.refs.playerPosRef.current]
  let dirty = false
  const remaining: BonusShardMote[] = []
  for (const m of ctx.refs.bonusMotesRef.current) {
    m.age += dt
    if (Math.hypot(m.x - px, m.z - pz) <= 1.1) {
      dirty = true
      s.shardsEarned += m.value
      addScore(ctx, 75 * (s.witchingTriggered ? 2 : 1))
      gameAudio.playCoinPickup()
      haptics.trigger('keepsakePickup')
      spawnSparks(ctx, [m.x, 0.85, m.z], '#fde047', 16)
      spawnPopup(ctx, [m.x, 1.4, m.z], `${formatSignedNumber(m.value)} Shards`, 'gold')
    } else if (m.age < 15) {
      remaining.push(m)
    } else {
      dirty = true
    }
  }
  if (dirty) {
    ctx.refs.bonusMotesRef.current = remaining
    ctx.patch({ bonusMotes: remaining })
  }
}

export function stepClockSurgeAndWitchingHour(ctx: SceneActionContext, dt: number): void {
  const s = ctx.refs.simRef.current
  s.timeLeft = Math.max(0, s.timeLeft - dt)
  if (s.surgeTimer > 0) {
    s.surgeTimer = Math.max(0, s.surgeTimer - dt)
    if (s.surgeTimer === 0) {
      s.surgeEvent = ''
    }
  }
  if (!s.surgeTriggered && s.timeLeft <= 39 && s.timeLeft > WITCHING_HOUR_SECONDS + 4) {
    s.surgeTriggered = true
    const chosen =
      SURGE_POOL[
        (ctx.config.shiftCfg.shift + ctx.config.moonCycle + Math.floor(Math.random() * 4)) % 4
      ] ?? 'starfall'
    ;[s.surgeEvent, s.surgeTimer] = [chosen, 14]
    gameAudio.playPowerupChime()
    haptics.trigger('keepsakeReveal')
    if (chosen === 'starfall') {
      const value = 8 + (ctx.config.moonCycle - 1) * 2
      const motes = ctx.config.mapLayout.openFloorSpots
        .slice(0, 4)
        .map(([x, z]) => ({ id: s.nextFxId++, x, z, age: 0.05, value }))
      ctx.refs.bonusMotesRef.current = motes
      ctx.patch({ bonusMotes: motes })
      setToast(s, 'Starfall Dew · Collect Falling Moon-Crystals')
    } else {
      setToast(s, SURGE_TOAST[chosen][0], SURGE_TOAST[chosen][1])
    }
  }
  if (!s.witchingTriggered && s.timeLeft <= WITCHING_HOUR_SECONDS) {
    s.witchingTriggered = true
    gameAudio.playMidnightChime()
    haptics.trigger('witchingHour')
    kickCamera(s, 0.26, 0.22)
    setToast(s, 'Midnight Strikes · Double Score', 'violet')
    const p = ctx.refs.playerPosRef.current
    spawnPopup(ctx, [p.x, 2.2, p.z], 'Midnight · 2×', 'violet')
  }
  if (s.toastTimer > 0) {
    s.toastTimer = Math.max(0, s.toastTimer - dt)
    if (s.toastTimer === 0) {
      s.toast = ''
    }
  }
  if (s.shakeTimer > 0) {
    s.shakeTimer = Math.max(0, s.shakeTimer - dt)
    if (s.shakeTimer === 0) {
      s.shakeMag = 0
    }
  }
}

function isFamiliarOverObstacle(cx: number, cz: number, m: MapLayoutDef): boolean {
  return (
    [...m.counters, ...m.dividers].some(
      (b) =>
        Math.abs(cx - b.pos[0]) < b.size[0] * 0.5 + 0.45 &&
        Math.abs(cz - b.pos[2]) < b.size[2] * 0.5 + 0.45,
    ) ||
    Boolean(
      m.fountain &&
      Math.hypot(cx - m.fountain.pos[0], cz - m.fountain.pos[2]) < m.fountain.radius + 0.5,
    ) ||
    Boolean(
      m.movingScreen &&
      Math.abs(cz - m.movingScreen.z) < 0.72 &&
      Math.abs(cx) < m.movingScreen.railSpan * 0.5,
    ) ||
    m.tables.some((tbl) => Math.hypot(cx - tbl.pos[0], cz - tbl.pos[2]) < 1.15)
  )
}

export function stepFamiliarAi(ctx: SceneActionContext, dt: number, elapsedTime: number): void {
  const r = ctx.refs
  const { spiritCat } = ctx.config.upgrades
  if (spiritCat <= 0) {
    return
  }
  const s = r.simRef.current
  s.catCooldown = Math.max(0, s.catCooldown - dt)
  const hauntedTarget = r.propsRef.current.find((p) => p.haunted)
  const angle = elapsedTime * 0.55
  let tzBase = 2.85 + Math.sin(angle) * 0.75
  if (ctx.config.mapLayout.shift === 2) {
    tzBase = 2.2 + Math.sin(angle) * 0.55
  } else if (ctx.config.mapLayout.shift === 5) {
    tzBase = 0.45 + Math.sin(angle) * 2.15
  }
  let [tx, tz] = [Math.cos(angle) * 2.05, tzBase]
  const tbl = hauntedTarget ? ctx.config.mapLayout.tables[hauntedTarget.tableId] : undefined
  if (tbl) {
    ;[tx, tz] = [tbl.pos[0] + tbl.chairOffset[0], tbl.pos[2] + tbl.chairOffset[2]]
  }
  const catPos = r.catPosRef.current
  const [dx, dz] = [tx - catPos.x, tz - catPos.z]
  const d = Math.hypot(dx, dz)
  if (d > 0.25) {
    const speed = hauntedTarget ? 4.0 + spiritCat * 0.55 : 2.2 + spiritCat * 0.15
    catPos.x += (dx / d) * speed * dt
    catPos.z += (dz / d) * speed * dt
    r.catRotRef.current = Math.atan2(dx, dz) + Math.PI
  } else if (hauntedTarget && s.catCooldown <= 0) {
    s.catCooldown = Math.max(0.85, 2.35 - spiritCat * 0.28)
    r.catPounceRef.current = 1.0
    r.chairDropRef.current[hauntedTarget.tableId] = 1.0
    r.propsRef.current = r.propsRef.current.map((p) =>
      p.tableId === hauntedTarget.tableId
        ? { ...p, haunted: false, intensity: 0, calmedFlash: 0.7 }
        : p,
    )
    ctx.patch({ propsState: r.propsRef.current })
    gameAudio.playChairSnap()
    haptics.trigger('calmProp')
    spawnSparks(ctx, [tx, 0.85, tz], '#2dd4bf', 18)
    const catPts = Math.round((75 + spiritCat * 25) * (s.witchingTriggered ? 2 : 1))
    s.propsCalmed += 1
    s.shardsEarned += 6 + spiritCat * 3
    s.harmony = Math.min(s.maxHarmony, s.harmony + 5)
    addScore(ctx, catPts)
    ctx.callbacks.onContractEvent('calm_props')
    spawnPopup(ctx, [tx, 1.4, tz], `Mochi ${formatSignedNumber(catPts)}`, 'teal')
  }
  const hoverY = isFamiliarOverObstacle(catPos.x, catPos.z, ctx.config.mapLayout) ? 1.55 : 0.18
  catPos.y = approach(catPos.y, hoverY, 8, dt)
}

/** The clock, the score and the shards stay as they were. */
export function continueLostShift(ctx: SceneActionContext): void {
  const s = ctx.refs.simRef.current
  s.finished = false
  s.harmony = s.maxHarmony / 2
  ctx.refs.ordersRef.current = ctx.refs.ordersRef.current.map((order) => ({
    ...order,
    patience: order.maxPatience,
  }))
  ctx.patch({ orders: ctx.refs.ordersRef.current })
}

export function checkShiftEnd(ctx: SceneActionContext, waitingPatronsCount: number): boolean {
  const s = ctx.refs.simRef.current
  if (s.harmony <= 0) {
    s.finished = true
    ctx.callbacks.onLaunchCountdown(null)
    haptics.trigger('harmonyHit')
    ctx.setGameState((prev) => ({ ...prev, status: 'GAME_OVER' }))
    return true
  }
  if (s.timeLeft > 0) {
    return false
  }
  if (ctx.refs.ordersRef.current.length > 0) {
    s.lastCall = true
    if (!s.lastCallAnnounced && waitingPatronsCount > 0) {
      s.lastCallAnnounced = true
      gameAudio.playConfirmSelect()
      haptics.trigger('keepsakeReveal')
      setToast(
        s,
        waitingPatronsCount === 1
          ? 'Last Call · Serve the Final Patron'
          : `Last Call · Serve ${formatNumber(waitingPatronsCount)} Remaining Patrons`,
      )
    }
    return false
  }

  s.finished = true
  ctx.callbacks.onLaunchCountdown(null)
  haptics.trigger('victory')
  const { shiftCfg, moonCycle, mapLayout } = ctx.config
  const summary = createShiftSummary({
    shift: shiftCfg.shift,
    moonCycle,
    shiftName: mapLayout.roomName,
    servedCount: s.served,
    blessedCount: s.blessedServed,
    duoCount: s.duoServed,
    keepsakesReunited: s.keepsakesReunited,
    propsCalmed: s.propsCalmed,
    shardsEarned: s.shardsEarned,
    harmony: s.harmony,
    maxHarmony: s.maxHarmony,
    bestStreak: s.bestStreak,
    targetServes: shiftCfg.targetServes,
  })
  const { timeBonus } = computeShiftCompletionBonus(s.harmony, summary.stars, moonCycle)
  ctx.setGameState((prev) => ({
    ...prev,
    score: prev.score + timeBonus,
    status: shiftCfg.shift >= TOTAL_SHIFTS ? 'VICTORY' : 'LEVEL_COMPLETE',
  }))
  ctx.callbacks.onShiftComplete(summary)
  return true
}

const SURGE_LABELS: Record<SurgeEventKind, string> = {
  '': '',
  starfall: 'Starfall Dew',
  soulfire: 'Soulfire Surge',
  phantomRush: 'Phantom Rush',
  mischief: 'Mischief 2×',
}

export function syncHudTelemetry(
  ctx: SceneActionContext,
  activeHauntsCount: number,
  dt: number,
): void {
  const s = ctx.refs.simRef.current
  s.hudSyncTimer += dt
  if (s.hudSyncTimer < 0.12) {
    return
  }
  s.hudSyncTimer = 0
  const trackers = ctx.refs.trackersRef.current
  const flags: Partial<SceneRenderState> = {}
  if (s.feverActive !== trackers.prevFever) {
    trackers.prevFever = s.feverActive
    flags.feverState = s.feverActive
  }
  if (s.witchingTriggered !== trackers.prevWitching) {
    trackers.prevWitching = s.witchingTriggered
    flags.witchingHourState = s.witchingTriggered
  }
  if (Object.keys(flags).length > 0) {
    ctx.patch(flags)
  }
  const surgeEventName = s.surgeTimer > 0 ? SURGE_LABELS[s.surgeEvent] : ''
  const [harmony, timeLeft, bellReady, dashReady] = [
    Math.round(s.harmony),
    Math.ceil(s.timeLeft),
    s.bellCooldown <= 0,
    s.dashCooldown <= 0,
  ]
  const ks = ctx.refs.keepsakeRef.current
  const [keepsakeActive, keepsakeRevealed] = [ks.active, ks.revealedTimer > 0]
  const tray = ctx.refs.trayRef.current
  const traySig = tray
    .map((it) => (it.kind === 'tea' ? `${it.tea}${it.blessed ? 'B' : ''}` : `K:${it.keepsake}`))
    .join(',')
  const ectoCount = ctx.refs.spillsRef.current.length
  const bellNeeded = (keepsakeActive && !keepsakeRevealed) || activeHauntsCount > 0 || ectoCount > 0
  const hudSig = `${harmony}|${timeLeft}|${s.served}|${s.streak}|${traySig}|${s.toast}|${s.toastTone}|${Number(bellReady)}|${Number(bellNeeded)}|${Number(dashReady)}|${activeHauntsCount}|${Number(keepsakeActive)}|${Number(keepsakeRevealed)}|${s.contextActionLabel}|${s.contextActionTone}|${s.contextPrompt}|${Number(s.witchingTriggered)}|${Number(s.lastCall)}|${Number(s.feverActive)}|${ectoCount}|${surgeEventName}`
  if (hudSig === trackers.lastHudSig) {
    return
  }
  trackers.lastHudSig = hudSig
  ctx.callbacks.onHudUpdate({
    harmony,
    maxHarmony: s.maxHarmony,
    timeLeft,
    served: s.served,
    targetServes: ctx.config.shiftCfg.targetServes,
    streak: s.streak,
    tray: [...tray],
    heldItem: tray[0] ?? { kind: 'none' },
    toast: s.toast,
    toastTone: s.toastTone,
    bellReady,
    bellNeeded,
    dashReady,
    activeHaunts: activeHauntsCount,
    keepsakeActive,
    keepsakeRevealed,
    contextActionLabel: s.contextActionLabel,
    contextActionTone: s.contextActionTone,
    contextPrompt: s.contextPrompt,
    witchingHour: s.witchingTriggered,
    lastCall: s.lastCall,
    feverActive: s.feverActive,
    ectoCount,
    surgeEventName,
  })
}
