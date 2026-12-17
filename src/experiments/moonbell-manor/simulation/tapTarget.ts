import type { MapLayoutDef, TeaType } from '../types.ts'
import { isPointWalkable, snapWalkablePoint } from './pathfinding.ts'

type Point2 = readonly [number, number]
const TEA_TYPES: readonly TeaType[] = ['amber', 'moonmint', 'starberry']
const INF = Number.POSITIVE_INFINITY

export interface TapTargetContext {
  readonly playerPos: Point2
  readonly hasGramophone: boolean
  readonly holdingPlainTea: boolean
  readonly waitingTableIds: readonly number[]
  readonly hauntedTableIds: readonly number[]
  readonly revealedAlcovePos: Point2 | null
}

export interface ResolvedTapTarget {
  readonly destination: [number, number]
  readonly autoAct: boolean
  readonly kind: 'floor' | 'cauldron' | 'guest' | 'chair' | 'hearth' | 'keepsake'
}

function closestStandRing(
  layout: MapLayoutDef,
  center: Point2,
  ctx: TapTargetContext,
  radius = 1.38,
): [number, number] {
  const angleToPlayer = Math.atan2(ctx.playerPos[1] - center[1], ctx.playerPos[0] - center[0])
  let best: [number, number] | null = null
  let bestScore = INF
  for (let i = 0; i < 12; i++) {
    const a = angleToPlayer + (i * Math.PI * 2) / 12
    const px = center[0] + Math.cos(a) * radius
    const pz = center[1] + Math.sin(a) * radius
    if (!isPointWalkable(layout, px, pz, ctx.hasGramophone)) {
      continue
    }
    const score = Math.hypot(px - ctx.playerPos[0], pz - ctx.playerPos[1])
    if (score < bestScore) {
      bestScore = score
      best = [px, pz]
    }
  }
  return best ?? snapWalkablePoint(layout, center[0], center[1], ctx.hasGramophone)
}

function resolveCauldronTap(
  layout: MapLayoutDef,
  tapXZ: Point2,
  ctx: TapTargetContext,
): ResolvedTapTarget | null {
  for (const tea of TEA_TYPES) {
    const caul = layout.cauldrons[tea]
    const [cx, , cz] = caul.pos
    if (Math.hypot(tapXZ[0] - cx, tapXZ[1] - cz) > 1.45) {
      continue
    }
    let bestOffset = caul.ringOffsets[0] ?? [0, 1.15]
    let bestDist = INF
    for (const off of caul.ringOffsets) {
      const rx = cx + off[0]
      const rz = cz + off[1]
      if (!isPointWalkable(layout, rx, rz, ctx.hasGramophone)) {
        continue
      }
      const d = Math.hypot(rx - ctx.playerPos[0], rz - ctx.playerPos[1])
      if (d < bestDist) {
        bestDist = d
        bestOffset = off
      }
    }
    return {
      destination: snapWalkablePoint(
        layout,
        cx + bestOffset[0],
        cz + bestOffset[1],
        ctx.hasGramophone,
      ),
      autoAct: true,
      kind: 'cauldron',
    }
  }
  return null
}

/** Resolves a floor-plane pointer hit into a walkable destination and optional auto-action. */
export function resolveTapTarget(
  layout: MapLayoutDef,
  tapXZ: Point2,
  ctx: TapTargetContext,
): ResolvedTapTarget {
  const [tx, tz] = tapXZ
  if (ctx.revealedAlcovePos) {
    const [ax, az] = ctx.revealedAlcovePos
    if (Math.hypot(tx - ax, tz - az) <= 1.5) {
      return {
        destination: snapWalkablePoint(layout, ax, az, ctx.hasGramophone),
        autoAct: true,
        kind: 'keepsake',
      }
    }
  }
  const cauldron = resolveCauldronTap(layout, tapXZ, ctx)
  if (cauldron) {
    return cauldron
  }
  for (const tableId of ctx.hauntedTableIds) {
    const tbl = layout.tables[tableId]
    if (!tbl) {
      continue
    }
    const chX = tbl.pos[0] + tbl.chairOffset[0]
    const chZ = tbl.pos[2] + tbl.chairOffset[2]
    if (Math.hypot(tx - chX, tz - chZ) <= 1.35) {
      return {
        destination: closestStandRing(layout, [chX, chZ], ctx, 1.05),
        autoAct: true,
        kind: 'chair',
      }
    }
  }
  for (const tableId of ctx.waitingTableIds) {
    const tbl = layout.tables[tableId]
    if (!tbl) {
      continue
    }
    const dMin = Math.min(
      Math.hypot(tx - tbl.ghostPos[0], tz - tbl.ghostPos[2]),
      Math.hypot(tx - tbl.pos[0], tz - tbl.pos[2]),
    )
    if (dMin <= 1.55) {
      return {
        destination: closestStandRing(layout, [tbl.pos[0], tbl.pos[2]], ctx, 1.45),
        autoAct: true,
        kind: 'guest',
      }
    }
  }
  if (ctx.holdingPlainTea) {
    const [bx, , bz] = layout.blessPos
    if (Math.hypot(tx - bx, tz - bz) <= 1.45) {
      return {
        destination: closestStandRing(layout, [bx, bz], ctx, 1.15),
        autoAct: true,
        kind: 'hearth',
      }
    }
  }
  return {
    destination: snapWalkablePoint(layout, tx, tz, ctx.hasGramophone),
    autoAct: false,
    kind: 'floor',
  }
}
