import { approach } from '../../shared/input/touch.ts'
import { formatNumber, formatSignedNumber } from '../../shared/utils/format.ts'
import type { MapLayoutDef } from '../config/maps.ts'
import { TOTAL_SHIFTS } from '../config/rules.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { computeShiftCompletionBonus, createShiftSummary } from '../simulation/shiftState.ts'
import type { SurgeEventKind } from '../types.ts'
import { setToast, spawnPopup, spawnSparks } from './sceneEffects.ts'
import type { SceneActionContext } from './sceneTypes.ts'

function isFamiliarOverObstacle(cx: number, cz: number, mapLayout: MapLayoutDef): boolean {
  for (const cnt of mapLayout.counters) {
    if (
      Math.abs(cx - cnt.pos[0]) < cnt.size[0] * 0.5 + 0.45 &&
      Math.abs(cz - cnt.pos[2]) < cnt.size[2] * 0.5 + 0.45
    ) {
      return true
    }
  }
  for (const div of mapLayout.dividers) {
    if (
      Math.abs(cx - div.pos[0]) < div.size[0] * 0.5 + 0.45 &&
      Math.abs(cz - div.pos[2]) < div.size[2] * 0.5 + 0.45
    ) {
      return true
    }
  }
  if (
    mapLayout.fountain &&
    Math.hypot(cx - mapLayout.fountain.pos[0], cz - mapLayout.fountain.pos[2]) <
      mapLayout.fountain.radius + 0.5
  ) {
    return true
  }
  if (
    mapLayout.movingScreen &&
    Math.abs(cz - mapLayout.movingScreen.z) < 0.72 &&
    Math.abs(cx) < mapLayout.movingScreen.railSpan * 0.5
  ) {
    return true
  }
  for (const tbl of mapLayout.tables) {
    if (Math.hypot(cx - tbl.pos[0], cz - tbl.pos[2]) < 1.15) {
      return true
    }
  }
  return false
}

/** Updates Mochi the Familiar Companion patrol, pounce-calm, and obstacle clearance height. */
export function stepFamiliarAi(ctx: SceneActionContext, dt: number, elapsedTime: number): void {
  const spiritCat = ctx.config.upgrades.spiritCat
  if (spiritCat <= 0) {
    return
  }

  const s = ctx.refs.simRef.current
  if (s.catCooldown > 0) {
    s.catCooldown -= dt
  }
  const hauntedTarget = ctx.refs.propsRef.current.find((p) => p.haunted)

  const patrolAngle = elapsedTime * 0.55
  let tx = Math.cos(patrolAngle) * 2.05
  let tz = 2.85 + Math.sin(patrolAngle) * 0.75
  if (ctx.config.mapLayout.shift === 2) {
    tz = 2.2 + Math.sin(patrolAngle) * 0.55
  } else if (ctx.config.mapLayout.shift === 5) {
    tz = 0.45 + Math.sin(patrolAngle) * 2.15
  }

  if (hauntedTarget) {
    const tbl = ctx.config.mapLayout.tables[hauntedTarget.tableId]
    if (tbl) {
      tx = tbl.pos[0] + tbl.chairOffset[0]
      tz = tbl.pos[2] + tbl.chairOffset[2]
    }
  }

  const dx = tx - ctx.refs.catPosRef.current.x
  const dz = tz - ctx.refs.catPosRef.current.z
  const d = Math.hypot(dx, dz)
  if (d > 0.25) {
    const speed = hauntedTarget ? 4.0 + spiritCat * 0.55 : 2.2 + spiritCat * 0.15
    ctx.refs.catPosRef.current.x += (dx / d) * speed * dt
    ctx.refs.catPosRef.current.z += (dz / d) * speed * dt
    ctx.refs.catRotRef.current = Math.atan2(dx, dz) + Math.PI
  } else if (hauntedTarget && s.catCooldown <= 0) {
    s.catCooldown = Math.max(0.85, 2.35 - spiritCat * 0.28)
    ctx.refs.catPounceRef.current = 1.0
    ctx.refs.chairDropRef.current[hauntedTarget.tableId] = 1.0
    ctx.refs.propsRef.current = ctx.refs.propsRef.current.map((p) =>
      p.tableId === hauntedTarget.tableId
        ? { ...p, haunted: false, intensity: 0, calmedFlash: 0.7 }
        : p,
    )
    ctx.setters.setPropsState(ctx.refs.propsRef.current)
    gameAudio.playChairSnap()
    haptics.trigger('calmProp')
    spawnSparks(ctx.refs.sparksRef.current, {
      x: tx,
      y: 0.85,
      z: tz,
      colorHex: '#2dd4bf',
      count: 18,
    })
    const catShards = 6 + spiritCat * 3
    const catPts = Math.round((75 + spiritCat * 25) * (s.witchingTriggered ? 2 : 1))
    s.propsCalmed += 1
    s.shardsEarned += catShards
    s.harmony = Math.min(s.maxHarmony, s.harmony + 5)
    ctx.setters.setGameState((prev) => ({ ...prev, score: prev.score + catPts }))
    ctx.callbacks.onContractEvent('calm_props')
    spawnPopup(ctx, {
      x: tx,
      y: 1.4,
      z: tz,
      text: `Mochi ${formatSignedNumber(catPts)}`,
      tone: 'teal',
    })
  }

  const overObstacle = isFamiliarOverObstacle(
    ctx.refs.catPosRef.current.x,
    ctx.refs.catPosRef.current.z,
    ctx.config.mapLayout,
  )
  ctx.refs.catPosRef.current.y = approach(
    ctx.refs.catPosRef.current.y,
    overObstacle ? 1.55 : 0.18,
    8,
    dt,
  )
}

/** Checks defeat (Harmony <= 0) and Last Call / Shift Victory completion conditions. */
export function checkShiftEnd(ctx: SceneActionContext, waitingPatronsCount: number): boolean {
  const s = ctx.refs.simRef.current
  if (s.harmony <= 0) {
    s.finished = true
    ctx.callbacks.onLaunchCountdown(null)
    haptics.trigger('harmonyHit')
    ctx.setters.setGameState((prev) => ({ ...prev, status: 'GAME_OVER' }))
    return true
  }

  if (s.timeLeft > 0) {
    return false
  }

  if (ctx.refs.ordersRef.current.length > 0) {
    if (!s.lastCall) {
      s.lastCall = true
    }
    if (!s.lastCallAnnounced && waitingPatronsCount > 0) {
      s.lastCallAnnounced = true
      gameAudio.playConfirmSelect()
      haptics.trigger('keepsakeReveal')
      setToast(
        s,
        waitingPatronsCount === 1
          ? 'Last Call · Serve the Final Patron'
          : `Last Call · Serve ${formatNumber(waitingPatronsCount)} Remaining Patrons`,
        'gold',
      )
    }
    return false
  }

  s.finished = true
  ctx.callbacks.onLaunchCountdown(null)
  haptics.trigger('victory')

  const summary = createShiftSummary({
    shift: ctx.config.shiftCfg.shift,
    moonCycle: ctx.config.moonCycle,
    shiftName: ctx.config.mapLayout.roomName,
    servedCount: s.served,
    blessedCount: s.blessedServed,
    duoCount: s.duoServed,
    keepsakesReunited: s.keepsakesReunited,
    propsCalmed: s.propsCalmed,
    shardsEarned: s.shardsEarned,
    harmony: s.harmony,
    maxHarmony: s.maxHarmony,
    bestStreak: s.bestStreak,
    targetServes: ctx.config.shiftCfg.targetServes,
  })
  const { timeBonus } = computeShiftCompletionBonus(s.harmony, summary.stars, ctx.config.moonCycle)

  ctx.setters.setGameState((prev) => ({
    ...prev,
    score: prev.score + timeBonus,
    status: ctx.config.shiftCfg.shift >= TOTAL_SHIFTS ? 'VICTORY' : 'LEVEL_COMPLETE',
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

/** Syncs throttled HUD telemetry (~8 Hz) and Fever/Witching Hour state flags. */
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
  if (s.feverActive !== trackers.prevFever) {
    trackers.prevFever = s.feverActive
    ctx.setters.setFeverState(s.feverActive)
  }
  if (s.witchingTriggered !== trackers.prevWitching) {
    trackers.prevWitching = s.witchingTriggered
    ctx.setters.setWitchingHourState(s.witchingTriggered)
  }

  const surgeLabel = s.surgeTimer > 0 ? SURGE_LABELS[s.surgeEvent] : ''
  const roundedHarmony = Math.round(s.harmony)
  const ceilTime = Math.ceil(s.timeLeft)
  const bellReady = s.bellCooldown <= 0
  const dashReady = s.dashCooldown <= 0
  const kActive = ctx.refs.keepsakeRef.current.active
  const kRev = ctx.refs.keepsakeRef.current.revealedTimer > 0
  const traySig = ctx.refs.trayRef.current
    .map((it) => (it.kind === 'tea' ? `${it.tea}${it.blessed ? 'B' : ''}` : `K:${it.keepsake}`))
    .join(',')
  const hudSig = `${roundedHarmony}|${ceilTime}|${s.served}|${s.streak}|${traySig}|${s.toast}|${s.toastTone}|${bellReady ? 1 : 0}|${dashReady ? 1 : 0}|${activeHauntsCount}|${kActive ? 1 : 0}|${kRev ? 1 : 0}|${s.contextActionLabel}|${s.contextActionTone}|${s.contextPrompt}|${s.witchingTriggered ? 1 : 0}|${s.lastCall ? 1 : 0}|${s.feverActive ? 1 : 0}|${ctx.refs.spillsRef.current.length}|${surgeLabel}`

  if (hudSig === trackers.lastHudSig) {
    return
  }
  trackers.lastHudSig = hudSig
  ctx.callbacks.onHudUpdate({
    harmony: roundedHarmony,
    maxHarmony: s.maxHarmony,
    timeLeft: ceilTime,
    served: s.served,
    targetServes: ctx.config.shiftCfg.targetServes,
    streak: s.streak,
    tray: [...ctx.refs.trayRef.current],
    heldItem: ctx.refs.trayRef.current[0] ?? { kind: 'none' },
    toast: s.toast,
    toastTone: s.toastTone,
    bellReady,
    dashReady,
    activeHaunts: activeHauntsCount,
    keepsakeActive: kActive,
    keepsakeRevealed: kRev,
    contextActionLabel: s.contextActionLabel,
    contextActionTone: s.contextActionTone,
    contextPrompt: s.contextPrompt,
    witchingHour: s.witchingTriggered,
    lastCall: s.lastCall,
    feverActive: s.feverActive,
    ectoCount: ctx.refs.spillsRef.current.length,
    surgeEventName: surgeLabel,
  })
}
