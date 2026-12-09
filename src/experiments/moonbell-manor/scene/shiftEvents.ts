import { formatSignedNumber } from '../../shared/utils/format.ts'
import { GHOST_CATALOG, KEEPSAKE_META } from '../config/catalog.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { createGhostOrder } from '../simulation/orders.ts'
import type { BonusShardMote } from '../types.ts'
import { kickCamera, setToast, spawnPopup, spawnRift, spawnSparks } from './sceneEffects.ts'
import type { SceneActionContext } from './sceneTypes.ts'

const WITCHING_HOUR_SECONDS = 18

/** Spawns a new seated ghost patron at a free dining table with rift or doorway entrance VFX. */
export function spawnPatronOrder(ctx: SceneActionContext): void {
  const s = ctx.refs.simRef.current
  const occupied = new Set(ctx.refs.ordersRef.current.map((o) => o.tableId))
  const freeTables = ctx.config.mapLayout.tables.filter((t) => !occupied.has(t.id))
  if (freeTables.length === 0) {
    return
  }

  const chosenTable = freeTables[Math.floor(Math.random() * freeTables.length)]
  if (!chosenTable) {
    return
  }

  const forceVip = ctx.config.shiftCfg.vipGuaranteed && !s.vipSpawned && s.served >= 2
  const newOrder = createGhostOrder({
    id: s.nextGuestId++,
    tableId: chosenTable.id,
    shift: ctx.config.shiftCfg.shift,
    moonCycle: ctx.config.moonCycle,
    dailyProfile: ctx.config.dailyProfile,
    seatedArchetypes: ctx.refs.ordersRef.current.map((o) => o.archetype),
    keepsakeActive: ctx.refs.keepsakeRef.current.active,
    holdingKeepsake: ctx.refs.trayRef.current.some((it) => it.kind === 'keepsake'),
    forceVip,
    assistOn: ctx.config.assistOnRef.current,
  })
  if (newOrder.archetype === 'vip') {
    s.vipSpawned = true
  }

  ctx.refs.ordersRef.current = [...ctx.refs.ordersRef.current, newOrder]
  ctx.setters.setOrders(ctx.refs.ordersRef.current)

  if (newOrder.entranceStyle === 'rift') {
    const gPos = chosenTable.ghostPos
    const facingYaw =
      Math.atan2(chosenTable.pos[0] - gPos[0], chosenTable.pos[2] - gPos[2]) + Math.PI
    const fwdX = -Math.sin(facingYaw)
    const fwdZ = -Math.cos(facingYaw)
    const rx = gPos[0] - fwdX * 0.92
    const rz = gPos[2] - fwdZ * 0.92
    spawnRift(ctx, {
      x: rx,
      y: 1.25,
      z: rz,
      yaw: facingYaw,
      color: newOrder.accentColor,
      kind: 'rift',
      duration: 1.45,
    })
    gameAudio.playRiftTear(newOrder.archetype === 'vip')
    spawnSparks(ctx.refs.sparksRef.current, {
      x: rx,
      y: 1.2,
      z: rz,
      colorHex: newOrder.accentColor,
      count: 20,
    })
  } else {
    spawnRift(ctx, {
      x: 0,
      y: 0,
      z: 6.55,
      yaw: 0,
      color: newOrder.accentColor,
      kind: 'doorway',
      duration: 1.25,
    })
    gameAudio.playGhostArrive(false)
    spawnSparks(ctx.refs.sparksRef.current, {
      x: 0,
      y: 0.85,
      z: 6.55,
      colorHex: newOrder.accentColor,
      count: 16,
    })
  }

  if (newOrder.orderKind === 'keepsake') {
    const alcoveIndex = Math.floor(Math.random() * ctx.config.mapLayout.alcoves.length)
    const meta = GHOST_CATALOG[newOrder.archetype]
    ctx.refs.keepsakeRef.current = {
      active: true,
      alcoveIndex,
      keepsakeType: meta.keepsake,
      revealedTimer: 0,
      forTableId: chosenTable.id,
    }
    ctx.setters.setKeepsake(ctx.refs.keepsakeRef.current)
    setToast(
      s,
      `${newOrder.displayName} seeks a ${KEEPSAKE_META[meta.keepsake].label} · Ring Bell`,
      'gold',
    )
  } else if (newOrder.archetype === 'vip') {
    setToast(s, `${ctx.config.dailyProfile.vipName} has rifted into the manor`, 'gold')
  }
}

/** Collects Starfall Dew bonus moon-crystal motes on contact and expires stale motes. */
export function stepBonusMotes(ctx: SceneActionContext, dt: number): void {
  if (ctx.refs.bonusMotesRef.current.length === 0) {
    return
  }
  const s = ctx.refs.simRef.current
  let collectedAny = false
  const px = ctx.refs.playerPosRef.current.x
  const pz = ctx.refs.playerPosRef.current.z
  const remaining: BonusShardMote[] = []

  for (const m of ctx.refs.bonusMotesRef.current) {
    m.age += dt
    if (Math.hypot(m.x - px, m.z - pz) <= 1.1) {
      collectedAny = true
      s.shardsEarned += m.value
      const pts = 75 * (s.witchingTriggered ? 2 : 1)
      ctx.setters.setGameState((prev) => ({ ...prev, score: prev.score + pts }))
      gameAudio.playCoinPickup()
      haptics.trigger('keepsakePickup')
      spawnSparks(ctx.refs.sparksRef.current, {
        x: m.x,
        y: 0.85,
        z: m.z,
        colorHex: '#fde047',
        count: 16,
      })
      spawnPopup(ctx, {
        x: m.x,
        y: 1.4,
        z: m.z,
        text: `${formatSignedNumber(m.value)} Shards`,
        tone: 'gold',
      })
    } else if (m.age < 15) {
      remaining.push(m)
    } else {
      collectedAny = true
    }
  }
  if (collectedAny) {
    ctx.refs.bonusMotesRef.current = remaining
    ctx.setters.setBonusMotes(remaining)
  }
}

/** Advances the shift clock, mid-shift Surge event, Midnight Witching Hour, and toast/shake timers. */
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
    const surgePool: readonly ('starfall' | 'soulfire' | 'phantomRush' | 'mischief')[] = [
      'starfall',
      'soulfire',
      'phantomRush',
      'mischief',
    ]
    const idx =
      (ctx.config.shiftCfg.shift + ctx.config.moonCycle + Math.floor(Math.random() * 4)) %
      surgePool.length
    const chosen = surgePool[idx] ?? 'starfall'
    s.surgeEvent = chosen
    s.surgeTimer = 14
    gameAudio.playPowerupChime()
    haptics.trigger('keepsakeReveal')

    if (chosen === 'starfall') {
      const motes: BonusShardMote[] = ctx.config.mapLayout.openFloorSpots
        .slice(0, 4)
        .map(([mx, mz]) => ({
          id: s.nextFxId++,
          x: mx,
          z: mz,
          age: 0.05,
          value: 8 + (ctx.config.moonCycle - 1) * 2,
        }))
      ctx.refs.bonusMotesRef.current = motes
      ctx.setters.setBonusMotes(motes)
      setToast(s, 'Starfall Dew · Collect Falling Moon-Crystals', 'gold')
    } else if (chosen === 'soulfire') {
      setToast(s, 'Soulfire Surge · Hearth Blessings Restore +12 Harmony', 'gold')
    } else if (chosen === 'phantomRush') {
      setToast(s, 'Phantom Rush · +50% Spirit Offering Score', 'teal')
    } else {
      setToast(s, 'Poltergeist Mischief · 2× Chair Calm Bonus', 'violet')
    }
  }

  if (!s.witchingTriggered && s.timeLeft <= WITCHING_HOUR_SECONDS) {
    s.witchingTriggered = true
    gameAudio.playMidnightChime()
    haptics.trigger('witchingHour')
    kickCamera(s, 0.26, 0.22)
    setToast(s, 'Midnight Strikes · Double Score', 'violet')
    spawnPopup(ctx, {
      x: ctx.refs.playerPosRef.current.x,
      y: 2.2,
      z: ctx.refs.playerPosRef.current.z,
      text: 'Midnight · 2×',
      tone: 'violet',
    })
  }

  if (s.toastTimer > 0) {
    s.toastTimer -= dt
    if (s.toastTimer <= 0) {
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
