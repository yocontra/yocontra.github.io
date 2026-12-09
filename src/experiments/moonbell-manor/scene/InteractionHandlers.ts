import { formatSignedNumber } from '../../shared/utils/format.ts'
import { KEEPSAKE_META, TEA_META } from '../config/catalog.ts'
import { getConfig } from '../config/rules.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { findBlessableTrayIndex } from '../simulation/orders.ts'
import { clampHarmony } from '../simulation/shiftState.ts'
import {
  type ClosestAltarHit,
  computeInteractionReaches,
  findClosestAltar,
  findClosestOrders,
} from './contextPreview.ts'
import {
  cleanseSpill,
  kickCamera,
  setToast,
  spawnPopup,
  spawnSparks,
  triggerCaretakerAnim,
} from './sceneEffects.ts'
import type { SceneActionContext } from './sceneTypes.ts'
import { handleNonMatchingGuestHint, tryServeMatchingGuest } from './serveHandlers.ts'

function revealActiveKeepsakeOnBell(ctx: SceneActionContext, clapperBonus: boolean): void {
  if (!ctx.refs.keepsakeRef.current.active) {
    return
  }
  const baseDur = ctx.config.dailyProfile.forecastName === 'Phantom Mist' ? 20 : 14
  const duration = baseDur + (clapperBonus ? 6 : 0)
  ctx.refs.keepsakeRef.current = {
    ...ctx.refs.keepsakeRef.current,
    revealedTimer: duration,
  }
  ctx.setters.setKeepsake(ctx.refs.keepsakeRef.current)
  const pos = ctx.config.mapLayout.alcoves[ctx.refs.keepsakeRef.current.alcoveIndex]
  if (pos) {
    spawnSparks(ctx.refs.sparksRef.current, {
      x: pos[0],
      y: pos[1] + 0.45,
      z: pos[2],
      colorHex: '#f59e0b',
      count: 20,
    })
  }
  haptics.trigger('keepsakeReveal')
  setToast(
    ctx.refs.simRef.current,
    `${KEEPSAKE_META[ctx.refs.keepsakeRef.current.keepsakeType].label} Revealed`,
    'gold',
  )
}

function calmChairsInBellRadius(
  ctx: SceneActionContext,
  px: number,
  pz: number,
  bellRadius: number,
): void {
  const s = ctx.refs.simRef.current
  let calmedCount = 0
  const nextProps = ctx.refs.propsRef.current.map((p) => {
    if (!p.haunted) {
      return p
    }
    const tbl = ctx.config.mapLayout.tables[p.tableId]
    if (!tbl) {
      return p
    }
    const cx = tbl.pos[0] + tbl.chairOffset[0]
    const cz = tbl.pos[2] + tbl.chairOffset[2]
    if (Math.hypot(cx - px, cz - pz) <= bellRadius) {
      calmedCount++
      ctx.refs.chairDropRef.current[p.tableId] = 1.0
      spawnSparks(ctx.refs.sparksRef.current, {
        x: cx,
        y: 0.9,
        z: cz,
        colorHex: '#d97706',
        count: 18,
      })
      return { ...p, haunted: false, intensity: 0, calmedFlash: 0.7 }
    }
    return p
  })

  if (calmedCount === 0) {
    return
  }
  ctx.refs.propsRef.current = nextProps
  ctx.setters.setPropsState(nextProps)
  gameAudio.playChairSnap()
  haptics.trigger('calmProp')
  kickCamera(s, 0.18, 0.22)

  const galeMult = ctx.config.dailyProfile.forecastName === 'Poltergeist Gale' ? 2 : 1
  const surgeMult = s.surgeEvent === 'mischief' && s.surgeTimer > 0 ? 2 : 1
  const wardMult = ctx.config.activeRelic === 'wardAmulet' ? 1.5 : 1
  const witchMult = s.witchingTriggered ? 2 : 1
  const cycleMult = 1 + (ctx.config.moonCycle - 1) * 0.2
  const pts = Math.round(90 * calmedCount * galeMult * surgeMult * wardMult * witchMult * cycleMult)
  const shards = Math.round(
    7 *
      calmedCount *
      wardMult *
      ctx.config.dailyProfile.shardMultiplier *
      cycleMult *
      (s.witchingTriggered ? 1.25 : 1),
  )
  s.propsCalmed += calmedCount
  s.shardsEarned += shards
  s.harmony = clampHarmony(s.harmony + 6 * calmedCount, s.maxHarmony)
  ctx.setters.setGameState((prev) => ({ ...prev, score: prev.score + pts }))
  for (let i = 0; i < calmedCount; i++) {
    ctx.callbacks.onContractEvent('calm_props')
  }
  spawnPopup(ctx, {
    x: px,
    y: 1.9,
    z: pz,
    text: `Calmed ${formatSignedNumber(pts)}`,
    tone: 'violet',
  })
}

/** Rings the Spectral Bell: reveals hidden Keepsakes, cleanses nearby spills, and calms chairs. */
export function performBellPing(ctx: SceneActionContext): void {
  const s = ctx.refs.simRef.current
  if (s.bellCooldown > 0) {
    return
  }
  const clapperBonus = ctx.config.activeRelic === 'silverClapper'
  s.bellCooldown = getConfig('bellCooldown') * (clapperBonus ? 0.7 : 1.0)
  const px = ctx.refs.playerPosRef.current.x
  const pz = ctx.refs.playerPosRef.current.z

  ctx.refs.bellWaveRef.current = { active: true, x: px, z: pz, progress: 0 }
  triggerCaretakerAnim(ctx, 'bell', 0.56)
  gameAudio.playSpectralBell()
  haptics.trigger('bell')
  kickCamera(s, 0.12, 0.12)
  spawnSparks(ctx.refs.sparksRef.current, { x: px, y: 1.35, z: pz, colorHex: '#2dd4bf', count: 18 })

  revealActiveKeepsakeOnBell(ctx, clapperBonus)

  const bellRadius = (ctx.config.assistOnRef.current ? 8.2 : 6.6) * (clapperBonus ? 1.35 : 1.0)
  const nearSpills = ctx.refs.spillsRef.current.filter(
    (sp) => Math.hypot(sp.x - px, sp.z - pz) <= bellRadius + sp.radius,
  )
  for (const sp of nearSpills) {
    cleanseSpill(ctx, sp.id, false)
  }

  calmChairsInBellRadius(ctx, px, pz, bellRadius)
}

function tryCalmNearbyChair(
  ctx: SceneActionContext,
  px: number,
  pz: number,
  chairReach: number,
): boolean {
  const s = ctx.refs.simRef.current
  for (const p of ctx.refs.propsRef.current) {
    if (!p.haunted) {
      continue
    }
    const tbl = ctx.config.mapLayout.tables[p.tableId]
    if (!tbl) {
      continue
    }
    const cx = tbl.pos[0] + tbl.chairOffset[0]
    const cz = tbl.pos[2] + tbl.chairOffset[2]
    if (Math.hypot(cx - px, cz - pz) <= chairReach) {
      const nextProps = ctx.refs.propsRef.current.map((item) =>
        item.tableId === p.tableId
          ? { ...item, haunted: false, intensity: 0, calmedFlash: 0.7 }
          : item,
      )
      ctx.refs.propsRef.current = nextProps
      ctx.setters.setPropsState(nextProps)
      ctx.refs.chairDropRef.current[p.tableId] = 1.0
      triggerCaretakerAnim(ctx, 'calm', 0.44)
      gameAudio.playChairSnap()
      haptics.trigger('calmProp')
      kickCamera(s, 0.18, 0.24)
      spawnSparks(ctx.refs.sparksRef.current, {
        x: cx,
        y: 0.85,
        z: cz,
        colorHex: '#d97706',
        count: 20,
      })
      const galeMult = ctx.config.dailyProfile.forecastName === 'Poltergeist Gale' ? 2 : 1
      const surgeMult = s.surgeEvent === 'mischief' && s.surgeTimer > 0 ? 2 : 1
      const wardMult = ctx.config.activeRelic === 'wardAmulet' ? 1.5 : 1
      const witchMult = s.witchingTriggered ? 2 : 1
      const cycleMult = 1 + (ctx.config.moonCycle - 1) * 0.2
      const pts = Math.round(100 * galeMult * surgeMult * wardMult * witchMult * cycleMult)
      const shards = Math.round(
        8 *
          wardMult *
          ctx.config.dailyProfile.shardMultiplier *
          cycleMult *
          (s.witchingTriggered ? 1.25 : 1),
      )
      s.propsCalmed += 1
      s.shardsEarned += shards
      s.harmony = clampHarmony(s.harmony + 6, s.maxHarmony)
      ctx.setters.setGameState((prev) => ({ ...prev, score: prev.score + pts }))
      ctx.callbacks.onContractEvent('calm_props')
      spawnPopup(ctx, {
        x: cx,
        y: 1.85,
        z: cz,
        text: `Calmed ${formatSignedNumber(pts)}`,
        tone: 'violet',
      })
      return true
    }
  }
  return false
}

function tryPickupRevealedKeepsake(
  ctx: SceneActionContext,
  px: number,
  pz: number,
  alcoveReach: number,
): boolean {
  const kCur = ctx.refs.keepsakeRef.current
  if (!(kCur.active && kCur.revealedTimer > 0)) {
    return false
  }
  const kPos = ctx.config.mapLayout.alcoves[kCur.alcoveIndex]
  if (!kPos || Math.hypot(kPos[0] - px, kPos[2] - pz) > alcoveReach) {
    return false
  }

  const kType = kCur.keepsakeType
  const nextTray = [...ctx.refs.trayRef.current]
  if (nextTray.length < 2) {
    nextTray.push({ kind: 'keepsake', keepsake: kType })
  } else {
    const teaIdx = nextTray.findIndex((item) => item.kind === 'tea')
    if (teaIdx >= 0) {
      nextTray[teaIdx] = { kind: 'keepsake', keepsake: kType }
    } else {
      nextTray[0] = { kind: 'keepsake', keepsake: kType }
    }
  }
  ctx.refs.trayRef.current = nextTray
  ctx.setters.setTray(nextTray)
  ctx.refs.keepsakeRef.current = { ...kCur, active: false, revealedTimer: 0 }
  ctx.setters.setKeepsake(ctx.refs.keepsakeRef.current)
  triggerCaretakerAnim(ctx, 'brew', 0.4)
  gameAudio.playKeepsakePickup()
  haptics.trigger('keepsakePickup')
  spawnSparks(ctx.refs.sparksRef.current, {
    x: kPos[0],
    y: 1.25,
    z: kPos[2],
    colorHex: '#f59e0b',
    count: 22,
  })
  spawnPopup(ctx, {
    x: kPos[0],
    y: 1.75,
    z: kPos[2],
    text: KEEPSAKE_META[kType].label,
    tone: 'gold',
  })
  return true
}

interface BlessAttemptParams {
  ctx: SceneActionContext
  px: number
  pz: number
  blessReach: number
  altarHit: ClosestAltarHit
}

function tryBlessAtHearth({ ctx, px, pz, blessReach, altarHit }: BlessAttemptParams): boolean {
  const s = ctx.refs.simRef.current
  const bPos = ctx.config.mapLayout.blessPos
  const blessDist = Math.hypot(bPos[0] - px, bPos[2] - pz)
  const blessableIdx = findBlessableTrayIndex(ctx.refs.trayRef.current, ctx.refs.ordersRef.current)
  if (
    blessableIdx < 0 ||
    blessDist > blessReach ||
    (altarHit.tea && blessDist > altarHit.dist + 0.15)
  ) {
    return false
  }

  const nextTray = ctx.refs.trayRef.current.map((item, idx) =>
    idx === blessableIdx && item.kind === 'tea' ? { ...item, blessed: true } : item,
  )
  ctx.refs.trayRef.current = nextTray
  ctx.setters.setTray(nextTray)
  triggerCaretakerAnim(ctx, 'brew', 0.45)
  gameAudio.playPowerupChime()
  haptics.trigger('brew')
  spawnSparks(ctx.refs.sparksRef.current, {
    x: bPos[0],
    y: 1.35,
    z: bPos[2],
    colorHex: '#fde047',
    count: 22,
  })

  if (s.surgeEvent === 'soulfire' && s.surgeTimer > 0) {
    s.harmony = clampHarmony(s.harmony + 12, s.maxHarmony)
    const blessBonus = 100 * (s.witchingTriggered ? 2 : 1)
    ctx.setters.setGameState((prev) => ({ ...prev, score: prev.score + blessBonus }))
    spawnPopup(ctx, {
      x: bPos[0],
      y: 1.9,
      z: bPos[2],
      text: `Soulfire Blessed ${formatSignedNumber(blessBonus)}`,
      tone: 'gold',
    })
  } else {
    spawnPopup(ctx, { x: bPos[0], y: 1.9, z: bPos[2], text: 'Hearth Blessed', tone: 'gold' })
  }
  return true
}

function tryBrewAtAltar(ctx: SceneActionContext, altarHit: ClosestAltarHit): boolean {
  if (!altarHit.tea) {
    return false
  }
  const nextTray = [...ctx.refs.trayRef.current]
  if (nextTray.length < 2) {
    nextTray.push({ kind: 'tea', tea: altarHit.tea })
  } else {
    const teaIdx = nextTray.findIndex((item) => item.kind === 'tea')
    if (teaIdx >= 0) {
      nextTray.splice(teaIdx, 1)
      nextTray.push({ kind: 'tea', tea: altarHit.tea })
    } else {
      haptics.trigger('tap')
      setToast(ctx.refs.simRef.current, 'Deliver your Lost Keepsake first', 'gold')
      return true
    }
  }
  ctx.refs.trayRef.current = nextTray
  ctx.setters.setTray(nextTray)
  const cPos = ctx.config.mapLayout.cauldrons[altarHit.tea].pos
  ctx.refs.altarPulseRef.current[altarHit.tea] = 1.0
  triggerCaretakerAnim(ctx, 'brew', 0.42)
  gameAudio.playTeaBrew(altarHit.idx)
  haptics.trigger('brew')
  spawnSparks(ctx.refs.sparksRef.current, {
    x: cPos[0],
    y: 1.78,
    z: cPos[2],
    colorHex: TEA_META[altarHit.tea].color,
    count: 16,
  })
  return true
}

/** Executes the priority-ordered context-smart Act interaction at the Caretaker's current position. */
export function executeContextAction(ctx: SceneActionContext, usingTouch: boolean): void {
  const px = ctx.refs.playerPosRef.current.x
  const pz = ctx.refs.playerPosRef.current.z
  const reaches = computeInteractionReaches(ctx.config.assistOnRef.current, usingTouch)

  if (tryCalmNearbyChair(ctx, px, pz, reaches.chairReach)) {
    return
  }

  for (const sp of ctx.refs.spillsRef.current) {
    if (Math.hypot(sp.x - px, sp.z - pz) <= reaches.baseReach * 0.72 + sp.radius * 0.65) {
      triggerCaretakerAnim(ctx, 'calm', 0.36)
      cleanseSpill(ctx, sp.id, false)
      return
    }
  }

  if (tryPickupRevealedKeepsake(ctx, px, pz, reaches.alcoveReach)) {
    return
  }

  const altarHit = findClosestAltar(ctx, px, pz, reaches.altarReach)
  if (tryBlessAtHearth({ ctx, px, pz, blessReach: reaches.blessReach, altarHit })) {
    return
  }

  const orderHit = findClosestOrders(ctx, px, pz, reaches.ghostReach)
  if (
    orderHit.closestMatchOrder &&
    (!altarHit.tea || orderHit.closestMatchDist <= altarHit.dist + 0.35) &&
    tryServeMatchingGuest(ctx, px, pz, orderHit.closestMatchOrder)
  ) {
    return
  }

  if (tryBrewAtAltar(ctx, altarHit)) {
    return
  }
  if (
    orderHit.closestOrder &&
    handleNonMatchingGuestHint(ctx, orderHit.closestOrder, () => performBellPing(ctx))
  ) {
    return
  }

  gameAudio.playCrispClick()
  haptics.trigger('tap')
}
