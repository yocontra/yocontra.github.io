import { KEEPSAKE_META, TEA_KEYS, TEA_META } from '../config/catalog.ts'
import { getConfig } from '../config/rules.ts'
import {
  computeNeededTeaMap,
  findBlessableTrayIndex,
  findTrayMatchForOrder,
} from '../simulation/orders.ts'
import type { ActiveGhostOrder, TeaType } from '../types.ts'
import type { SceneActionContext, SceneContextPreview } from './sceneTypes.ts'

export interface InteractionReaches {
  baseReach: number
  chairReach: number
  alcoveReach: number
  blessReach: number
  ghostReach: number
  altarReach: number
}

export interface ClosestAltarHit {
  tea: TeaType | null
  idx: number
  dist: number
}

export interface ClosestOrderResult {
  closestOrder: ActiveGhostOrder | null
  closestMatchOrder: ActiveGhostOrder | null
  closestMatchDist: number
}

/** Computes unified reach radii shared 1:1 by live target preview and action execution. */
export function computeInteractionReaches(
  assistOn: boolean,
  usingTouch: boolean,
): InteractionReaches {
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

export function findClosestAltar(
  ctx: SceneActionContext,
  px: number,
  pz: number,
  altarReach: number,
): ClosestAltarHit {
  let tea: TeaType | null = null
  let idx = 0
  let dist = Number.POSITIVE_INFINITY
  for (let i = 0; i < TEA_KEYS.length; i++) {
    const key = TEA_KEYS[i]
    if (!key) {
      continue
    }
    const cPos = ctx.config.mapLayout.cauldrons[key].pos
    const d = Math.hypot(cPos[0] - px, cPos[2] - pz)
    if (d <= altarReach && d < dist) {
      dist = d
      tea = key
      idx = i
    }
  }
  return { tea, idx, dist }
}

export function findClosestOrders(
  ctx: SceneActionContext,
  px: number,
  pz: number,
  ghostReach: number,
): ClosestOrderResult {
  let closestOrder: ActiveGhostOrder | null = null
  let closestDist = Number.POSITIVE_INFINITY
  let closestMatchOrder: ActiveGhostOrder | null = null
  let closestMatchDist = Number.POSITIVE_INFINITY

  for (const order of ctx.refs.ordersRef.current) {
    if (order.happyTimer > 0 || order.departTimer > 0 || order.spawnAnim < 0.85) {
      continue
    }
    const tableSlot = ctx.config.mapLayout.tables[order.tableId]
    if (!tableSlot) {
      continue
    }
    const gp = tableSlot.ghostPos
    const d = Math.hypot(gp[0] - px, gp[2] - pz)
    if (d <= ghostReach) {
      if (d < closestDist) {
        closestDist = d
        closestOrder = order
      }
      if (
        findTrayMatchForOrder(order, ctx.refs.trayRef.current).matchIndex >= 0 &&
        d < closestMatchDist
      ) {
        closestMatchDist = d
        closestMatchOrder = order
      }
    }
  }
  return { closestOrder, closestMatchOrder, closestMatchDist }
}

function getAltarTone(tea: TeaType): SceneContextPreview['tone'] {
  if (tea === 'amber') {
    return 'gold'
  }
  if (tea === 'moonmint') {
    return 'teal'
  }
  return 'rose'
}

interface PriorityPreviewInput {
  ctx: SceneActionContext
  px: number
  pz: number
  reaches: InteractionReaches
  altarHit: ClosestAltarHit
}

function previewPriorityTargets({
  ctx,
  px,
  pz,
  reaches,
  altarHit,
}: PriorityPreviewInput): Partial<SceneContextPreview> | null {
  for (const prop of ctx.refs.propsRef.current) {
    if (!prop.haunted) {
      continue
    }
    const tbl = ctx.config.mapLayout.tables[prop.tableId]
    if (!tbl) {
      continue
    }
    const cx = tbl.pos[0] + tbl.chairOffset[0]
    const cz = tbl.pos[2] + tbl.chairOffset[2]
    if (Math.hypot(cx - px, cz - pz) <= reaches.chairReach) {
      return { label: 'Calm', tone: 'violet', prompt: 'Settle Floating Chair' }
    }
  }

  for (const sp of ctx.refs.spillsRef.current) {
    if (Math.hypot(sp.x - px, sp.z - pz) <= reaches.baseReach * 0.72 + sp.radius * 0.65) {
      return {
        label: 'Cleanse',
        tone: 'emerald',
        prompt: 'Cleanse Ectoplasm (or Dash through)',
        spillHighlight: sp.id,
      }
    }
  }

  const kCur = ctx.refs.keepsakeRef.current
  if (kCur.active && kCur.revealedTimer > 0) {
    const kp = ctx.config.mapLayout.alcoves[kCur.alcoveIndex]
    if (kp && Math.hypot(kp[0] - px, kp[2] - pz) <= reaches.alcoveReach) {
      const km = KEEPSAKE_META[kCur.keepsakeType]
      return { label: 'Take', tone: 'gold', prompt: `Take ${km.label}` }
    }
  }

  const bPos = ctx.config.mapLayout.blessPos
  const blessDist = Math.hypot(bPos[0] - px, bPos[2] - pz)
  const blessableIdx = findBlessableTrayIndex(ctx.refs.trayRef.current, ctx.refs.ordersRef.current)
  if (
    blessableIdx >= 0 &&
    blessDist <= reaches.blessReach &&
    (!altarHit.tea || blessDist <= altarHit.dist + 0.15)
  ) {
    const blessItem = ctx.refs.trayRef.current[blessableIdx]
    if (blessItem && blessItem.kind === 'tea') {
      return {
        label: 'Bless',
        tone: 'gold',
        prompt: `Bless ${TEA_META[blessItem.tea].label} at Hearth`,
        hearthHighlight: true,
      }
    }
  }

  return null
}

/** Evaluates the live Context-Target Preview (mirrors executeContextAction priorities 1:1). */
export function evaluateContextTarget(
  ctx: SceneActionContext,
  usingTouch: boolean,
  steppingInEcto: boolean,
): SceneContextPreview {
  const px = ctx.refs.playerPosRef.current.x
  const pz = ctx.refs.playerPosRef.current.z
  const reaches = computeInteractionReaches(ctx.config.assistOnRef.current, usingTouch)
  const altarHit = findClosestAltar(ctx, px, pz, reaches.altarReach)
  const orderHit = findClosestOrders(ctx, px, pz, reaches.ghostReach)

  const preview: SceneContextPreview = {
    label: 'Act',
    tone: 'idle',
    prompt: '',
    nearId: orderHit.closestOrder ? orderHit.closestOrder.tableId : -1,
    teaHighlight: null,
    hearthHighlight: false,
    spillHighlight: -1,
    closestAltar: altarHit.tea,
  }

  const earlyHit = previewPriorityTargets({ ctx, px, pz, reaches, altarHit })
  if (earlyHit) {
    return { ...preview, ...earlyHit }
  }

  if (
    orderHit.closestMatchOrder &&
    (!altarHit.tea || orderHit.closestMatchDist <= altarHit.dist + 0.35)
  ) {
    preview.nearId = orderHit.closestMatchOrder.tableId
    preview.label = 'Offer'
    preview.tone = 'emerald'
    preview.prompt = `Offer to ${orderHit.closestMatchOrder.displayName}`
    return preview
  }

  if (altarHit.tea) {
    const neededMap = computeNeededTeaMap(ctx.refs.trayRef.current, ctx.refs.ordersRef.current)
    if (neededMap[altarHit.tea]) {
      const tm = TEA_META[altarHit.tea]
      preview.teaHighlight = altarHit.tea
      preview.label = tm.shortLabel
      preview.tone = getAltarTone(altarHit.tea)
      preview.prompt = `${tm.verb} ${tm.label}`
      return preview
    }
  }

  if (!altarHit.tea && orderHit.closestOrder) {
    const kCur = ctx.refs.keepsakeRef.current
    const needsBellForOrder =
      orderHit.closestOrder.orderKind === 'keepsake' &&
      kCur.active &&
      kCur.revealedTimer <= 0 &&
      kCur.forTableId === orderHit.closestOrder.tableId

    if (needsBellForOrder) {
      preview.label = 'Bell'
      preview.tone = 'teal'
      preview.prompt = `Ring Bell for ${orderHit.closestOrder.displayName}`
      return preview
    }

    const orderTea = orderHit.closestOrder.teaType
    if (
      orderHit.closestOrder.orderKind === 'blessed' &&
      ctx.refs.trayRef.current.some((it) => it.kind === 'tea' && it.tea === orderTea && !it.blessed)
    ) {
      preview.prompt = `Bless ${TEA_META[orderTea].shortLabel} at Hearth Pedestal first`
      return preview
    }
  }

  if (steppingInEcto) {
    preview.prompt = 'Act or Dash to cleanse Ectoplasm'
  }
  return preview
}
