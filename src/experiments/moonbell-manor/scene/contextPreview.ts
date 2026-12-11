import { KEEPSAKE_META, TEA_KEYS, TEA_META } from '../config/catalog.ts'
import { getConfig } from '../config/rules.ts'
import {
  computeNeededTeaMap,
  findBlessableTrayIndex,
  findTrayMatchForOrder,
} from '../simulation/orders.ts'
import type { ActiveGhostOrder, TeaType } from '../types.ts'
import type { SceneActionContext, SceneContextPreview } from './SceneWorld.tsx'

/** Computes unified reach radii shared 1:1 by live target preview and action execution. */
export function computeInteractionReaches(assistOn: boolean, usingTouch: boolean) {
  let reachScale = 1.0
  if (assistOn) {
    reachScale = 1.16
  } else if (usingTouch) {
    reachScale = 1.06
  }
  const baseReach = getConfig('interactRadius') * 0.8 * reachScale
  return {
    baseReach,
    chairReach: baseReach + 0.15,
    alcoveReach: baseReach + 0.2,
    blessReach: baseReach - 0.15,
    ghostReach: baseReach + 0.15,
    altarReach: baseReach + 0.05,
  }
}

export type InteractionReaches = ReturnType<typeof computeInteractionReaches>
export type ClosestAltarHit = ReturnType<typeof findClosestAltar>

export function findClosestAltar(ctx: SceneActionContext, px: number, pz: number, reach: number) {
  let [tea, idx, dist] = [null as TeaType | null, 0, Number.POSITIVE_INFINITY]
  for (const [i, key] of TEA_KEYS.entries()) {
    const cPos = ctx.config.mapLayout.cauldrons[key].pos
    const d = Math.hypot(cPos[0] - px, cPos[2] - pz)
    if (d <= reach && d < dist) {
      ;[tea, idx, dist] = [key, i, d]
    }
  }
  return { tea, idx, dist }
}

export function findClosestOrders(ctx: SceneActionContext, px: number, pz: number, reach: number) {
  let closestOrder: ActiveGhostOrder | null = null
  let closestDist = Number.POSITIVE_INFINITY
  let closestMatchOrder: ActiveGhostOrder | null = null
  let closestMatchDist = Number.POSITIVE_INFINITY

  for (const order of ctx.refs.ordersRef.current) {
    const gp = ctx.config.mapLayout.tables[order.tableId]?.ghostPos
    if (!gp || order.happyTimer > 0 || order.departTimer > 0 || order.spawnAnim < 0.85) {
      continue
    }
    const d = Math.hypot(gp[0] - px, gp[2] - pz)
    if (d <= reach) {
      if (d < closestDist) {
        ;[closestDist, closestOrder] = [d, order]
      }
      if (
        findTrayMatchForOrder(order, ctx.refs.trayRef.current).matchIndex >= 0 &&
        d < closestMatchDist
      ) {
        ;[closestMatchDist, closestMatchOrder] = [d, order]
      }
    }
  }
  return { closestOrder, closestMatchOrder, closestMatchDist }
}

const ALTAR_TONE: Record<TeaType, SceneContextPreview['tone']> = {
  amber: 'gold',
  moonmint: 'teal',
  starberry: 'rose',
}

export function findHauntedChairHit(
  ctx: SceneActionContext,
  [px, pz]: readonly [number, number],
  reach: number,
) {
  for (const prop of ctx.refs.propsRef.current) {
    const tbl = prop.haunted ? ctx.config.mapLayout.tables[prop.tableId] : undefined
    if (!tbl) {
      continue
    }
    const [x, z] = [tbl.pos[0] + tbl.chairOffset[0], tbl.pos[2] + tbl.chairOffset[2]]
    if (Math.hypot(x - px, z - pz) <= reach) {
      return { tableId: prop.tableId, x, z }
    }
  }
  return null
}

export const findSpillHit = (
  ctx: SceneActionContext,
  [px, pz]: readonly [number, number],
  reach: number,
) =>
  ctx.refs.spillsRef.current.find(
    (sp) => Math.hypot(sp.x - px, sp.z - pz) <= reach * 0.72 + sp.radius * 0.65,
  )

export function findKeepsakeHit(
  ctx: SceneActionContext,
  [px, pz]: readonly [number, number],
  reach: number,
) {
  const kCur = ctx.refs.keepsakeRef.current
  const kp =
    kCur.active && kCur.revealedTimer > 0
      ? ctx.config.mapLayout.alcoves[kCur.alcoveIndex]
      : undefined
  return kp && Math.hypot(kp[0] - px, kp[2] - pz) <= reach ? { state: kCur, pos: kp } : null
}

export function findBlessHit(
  ctx: SceneActionContext,
  [px, pz]: readonly [number, number],
  blessReach: number,
  altarHit: ClosestAltarHit,
) {
  const bPos = ctx.config.mapLayout.blessPos
  const dist = Math.hypot(bPos[0] - px, bPos[2] - pz)
  const idx = findBlessableTrayIndex(ctx.refs.trayRef.current, ctx.refs.ordersRef.current)
  return idx < 0 || dist > blessReach || (altarHit.tea && dist > altarHit.dist + 0.15)
    ? null
    : { idx, pos: bPos }
}

function previewPriorityTargets(
  ctx: SceneActionContext,
  pos: readonly [number, number],
  reaches: InteractionReaches,
  altarHit: ClosestAltarHit,
): Partial<SceneContextPreview> | null {
  if (findHauntedChairHit(ctx, pos, reaches.chairReach)) {
    return { label: 'Calm', tone: 'violet', prompt: 'Settle Floating Chair' }
  }
  const spill = findSpillHit(ctx, pos, reaches.baseReach)
  if (spill) {
    return {
      label: 'Cleanse',
      tone: 'emerald',
      prompt: 'Cleanse Ectoplasm (or Dash through)',
      spillHighlight: spill.id,
    }
  }
  const ks = findKeepsakeHit(ctx, pos, reaches.alcoveReach)
  if (ks) {
    return {
      label: 'Take',
      tone: 'gold',
      prompt: `Take ${KEEPSAKE_META[ks.state.keepsakeType].label}`,
    }
  }
  const bl = findBlessHit(ctx, pos, reaches.blessReach, altarHit)
  const item = bl ? ctx.refs.trayRef.current[bl.idx] : undefined
  return item?.kind === 'tea'
    ? {
        label: 'Bless',
        tone: 'gold',
        prompt: `Bless ${TEA_META[item.tea].label} at Hearth`,
        hearthHighlight: true,
      }
    : null
}

/** Evaluates the live Context-Target Preview (mirrors executeContextAction priorities 1:1). */
export function evaluateContextTarget(
  ctx: SceneActionContext,
  usingTouch: boolean,
  steppingInEcto: boolean,
): SceneContextPreview {
  const { x: px, z: pz } = ctx.refs.playerPosRef.current
  const reaches = computeInteractionReaches(ctx.config.assistOnRef.current, usingTouch)
  const altarHit = findClosestAltar(ctx, px, pz, reaches.altarReach)
  const orderHit = findClosestOrders(ctx, px, pz, reaches.ghostReach)

  const preview: SceneContextPreview = {
    label: 'Act',
    tone: 'idle',
    prompt: steppingInEcto ? 'Act or Dash to cleanse Ectoplasm' : '',
    nearId: orderHit.closestOrder ? orderHit.closestOrder.tableId : -1,
    teaHighlight: null,
    hearthHighlight: false,
    spillHighlight: -1,
    closestAltar: altarHit.tea,
  }

  const earlyHit = previewPriorityTargets(ctx, [px, pz], reaches, altarHit)
  if (earlyHit) {
    return { ...preview, ...earlyHit }
  }

  const m = orderHit.closestMatchOrder
  if (m && (!altarHit.tea || orderHit.closestMatchDist <= altarHit.dist + 0.35)) {
    return {
      ...preview,
      nearId: m.tableId,
      label: 'Offer',
      tone: 'emerald',
      prompt: `Offer to ${m.displayName}`,
    }
  }

  if (
    altarHit.tea &&
    computeNeededTeaMap(ctx.refs.trayRef.current, ctx.refs.ordersRef.current)[altarHit.tea]
  ) {
    const tm = TEA_META[altarHit.tea]
    return {
      ...preview,
      teaHighlight: altarHit.tea,
      label: tm.shortLabel,
      tone: ALTAR_TONE[altarHit.tea],
      prompt: `${tm.verb} ${tm.label}`,
    }
  }

  const cur = altarHit.tea ? null : orderHit.closestOrder
  if (cur) {
    const kCur = ctx.refs.keepsakeRef.current
    if (
      cur.orderKind === 'keepsake' &&
      kCur.active &&
      kCur.revealedTimer <= 0 &&
      kCur.forTableId === cur.tableId
    ) {
      return { ...preview, label: 'Bell', tone: 'teal', prompt: `Ring Bell for ${cur.displayName}` }
    }
    if (
      cur.orderKind === 'blessed' &&
      ctx.refs.trayRef.current.some(
        (it) => it.kind === 'tea' && it.tea === cur.teaType && !it.blessed,
      )
    ) {
      return {
        ...preview,
        prompt: `Bless ${TEA_META[cur.teaType].shortLabel} at Hearth Pedestal first`,
      }
    }
  }
  return preview
}
