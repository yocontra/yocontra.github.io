import type { MapLayoutDef, TeaType } from '../types.ts'
import { isPointWalkable, snapWalkablePoint } from './pathfinding.ts'

type Point2 = readonly [number, number]
type Point3 = readonly [number, number, number]
const TEA_TYPES: readonly TeaType[] = ['amber', 'moonmint', 'starberry']
const INF = Number.POSITIVE_INFINITY

export interface TapRay {
  readonly origin: Point3
  readonly dir: Point3
}

export interface TapTargetContext {
  readonly playerPos: Point2
  readonly hasGramophone: boolean
  readonly holdingPlainTea: boolean
  readonly waitingTableIds: readonly number[]
  readonly hauntedTableIds: readonly number[]
  readonly revealedAlcovePos: Point2 | null
  readonly spillPositions?: readonly Point2[]
  readonly ray?: TapRay
}

export interface ResolvedTapTarget {
  readonly destination: [number, number]
  readonly autoAct: boolean
  readonly kind: 'floor' | 'cauldron' | 'guest' | 'chair' | 'hearth' | 'keepsake' | 'spill'
}

export function rayDistToColumn(
  ray: TapRay,
  xz: Point2,
  yMin: number,
  yMax: number,
): { dist: number; t: number } {
  const [ox, oy, oz] = ray.origin
  const [dx, dy, dz] = ray.dir
  const lenSq = dx * dx + dy * dy + dz * dz
  const xzLenSq = dx * dx + dz * dz
  const tCandidates = [0]
  if (xzLenSq > 1e-8) {
    tCandidates.push(Math.max(0, ((xz[0] - ox) * dx + (xz[1] - oz) * dz) / xzLenSq))
  }
  if (lenSq > 1e-8) {
    for (const yEnd of [yMin, yMax]) {
      tCandidates.push(
        Math.max(0, ((xz[0] - ox) * dx + (yEnd - oy) * dy + (xz[1] - oz) * dz) / lenSq),
      )
    }
  }
  let bestDist = INF
  let bestT = INF
  for (const t of tCandidates) {
    const px = ox + t * dx
    const py = oy + t * dy
    const pz = oz + t * dz
    const cy = Math.max(yMin, Math.min(yMax, py))
    const d = Math.hypot(px - xz[0], py - cy, pz - xz[1])
    if (d < bestDist) {
      bestDist = d
      bestT = t
    }
  }
  return { dist: bestDist, t: bestT }
}

function optimalStandTile(
  layout: MapLayoutDef,
  center: Point2,
  ctx: TapTargetContext,
  { radii, idealR, maxReach }: { radii: readonly number[]; idealR: number; maxReach: number },
): [number, number] {
  let best: [number, number] | null = null
  let bestScore = INF
  for (const r of radii) {
    if (r > maxReach) {
      continue
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16
      const px = center[0] + Math.cos(a) * r
      const pz = center[1] + Math.sin(a) * r
      if (!isPointWalkable(layout, px, pz, ctx.hasGramophone)) {
        continue
      }
      const distToTarget = Math.hypot(px - center[0], pz - center[1])
      if (distToTarget > maxReach) {
        continue
      }
      const score =
        Math.hypot(px - ctx.playerPos[0], pz - ctx.playerPos[1]) + 0.12 * Math.abs(r - idealR)
      if (score < bestScore) {
        bestScore = score
        best = [px, pz]
      }
    }
  }
  return best ?? snapWalkablePoint(layout, center[0], center[1], ctx.hasGramophone)
}

interface HitCheck {
  readonly target: Point2
  readonly yMin: number
  readonly yMax: number
  readonly hitR: number
  readonly floorR: number
}

function hitScore(tapXZ: Point2, check: HitCheck, ray?: TapRay): number | null {
  const { target, yMin, yMax, hitR, floorR } = check
  const d2d = Math.hypot(tapXZ[0] - target[0], tapXZ[1] - target[1])
  if (ray) {
    const rayHit = rayDistToColumn(ray, target, yMin, yMax)
    if (rayHit.dist <= hitR) {
      return rayHit.dist + rayHit.t * 0.02
    }
  }
  return d2d <= floorR ? d2d + 0.5 : null
}

function resolveCauldronTap(
  layout: MapLayoutDef,
  tapXZ: Point2,
  ctx: TapTargetContext,
): ResolvedTapTarget | null {
  let pickedTea: TeaType | null = null
  let bestScore = INF
  for (const tea of TEA_TYPES) {
    const [cx, , cz] = layout.cauldrons[tea].pos
    const score = hitScore(
      tapXZ,
      { target: [cx, cz], yMin: 0.2, yMax: 1.7, hitR: 0.95, floorR: 1.45 },
      ctx.ray,
    )
    if (score !== null && score < bestScore) {
      bestScore = score
      pickedTea = tea
    }
  }
  if (!pickedTea) {
    return null
  }
  const caul = layout.cauldrons[pickedTea]
  const [cx, , cz] = caul.pos
  let bestDest: [number, number] | null = null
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
      bestDest = [rx, rz]
    }
  }
  return {
    destination:
      bestDest ??
      optimalStandTile(layout, [cx, cz], ctx, {
        radii: [0.95, 1.2, 1.45],
        idealR: 1.2,
        maxReach: 1.85,
      }),
    autoAct: false,
    kind: 'cauldron',
  }
}

function resolveGuestTap(
  layout: MapLayoutDef,
  tapXZ: Point2,
  ctx: TapTargetContext,
): ResolvedTapTarget | null {
  let bestGuest: { pos: Point2; score: number } | null = null
  for (const tableId of ctx.waitingTableIds) {
    const tbl = layout.tables[tableId]
    if (!tbl) {
      continue
    }
    const gp: Point2 = [tbl.ghostPos[0], tbl.ghostPos[2]]
    const gScore = hitScore(
      tapXZ,
      { target: gp, yMin: 0.2, yMax: 2.95, hitR: 1.05, floorR: 1.45 },
      ctx.ray,
    )
    const tDist = Math.hypot(tapXZ[0] - tbl.pos[0], tapXZ[1] - tbl.pos[2])
    const tScore = tDist <= 1.25 ? tDist + 0.6 : null
    const score = gScore !== null && tScore !== null ? Math.min(gScore, tScore) : (gScore ?? tScore)
    if (score !== null && (!bestGuest || score < bestGuest.score)) {
      bestGuest = { pos: gp, score }
    }
  }
  if (!bestGuest) {
    return null
  }
  return {
    destination: optimalStandTile(layout, bestGuest.pos, ctx, {
      radii: [0.9, 1.15, 1.4],
      idealR: 1.05,
      maxReach: 1.85,
    }),
    autoAct: false,
    kind: 'guest',
  }
}

function resolveHazardOrHearthTap(
  layout: MapLayoutDef,
  tapXZ: Point2,
  ctx: TapTargetContext,
): ResolvedTapTarget | null {
  for (const tableId of ctx.hauntedTableIds) {
    const tbl = layout.tables[tableId]
    if (!tbl) {
      continue
    }
    const ch: Point2 = [tbl.pos[0] + tbl.chairOffset[0], tbl.pos[2] + tbl.chairOffset[2]]
    if (
      hitScore(tapXZ, { target: ch, yMin: 0.1, yMax: 1.6, hitR: 0.9, floorR: 1.35 }, ctx.ray) !==
      null
    ) {
      return {
        destination: optimalStandTile(layout, ch, ctx, {
          radii: [0.85, 1.1, 1.35],
          idealR: 1.0,
          maxReach: 1.75,
        }),
        autoAct: false,
        kind: 'chair',
      }
    }
  }
  const blessXZ: Point2 = [layout.blessPos[0], layout.blessPos[2]]
  if (
    ctx.holdingPlainTea &&
    hitScore(
      tapXZ,
      { target: blessXZ, yMin: 0.2, yMax: 1.7, hitR: 0.95, floorR: 1.45 },
      ctx.ray,
    ) !== null
  ) {
    return {
      destination: optimalStandTile(layout, blessXZ, ctx, {
        radii: [0.95, 1.2, 1.4],
        idealR: 1.15,
        maxReach: 1.65,
      }),
      autoAct: false,
      kind: 'hearth',
    }
  }
  for (const sp of ctx.spillPositions ?? []) {
    if (
      hitScore(tapXZ, { target: sp, yMin: 0.0, yMax: 0.55, hitR: 0.95, floorR: 1.15 }, ctx.ray) !==
      null
    ) {
      return {
        destination: optimalStandTile(layout, sp, ctx, {
          radii: [0.75, 1.0, 1.2],
          idealR: 0.95,
          maxReach: 1.35,
        }),
        autoAct: false,
        kind: 'spill',
      }
    }
  }
  return null
}

/** Resolves a world pointer tap into an optimal walkable stand tile without auto-acting. */
export function resolveTapTarget(
  layout: MapLayoutDef,
  tapXZ: Point2,
  ctx: TapTargetContext,
): ResolvedTapTarget {
  if (
    ctx.revealedAlcovePos &&
    hitScore(
      tapXZ,
      { target: ctx.revealedAlcovePos, yMin: 0.3, yMax: 2.4, hitR: 1.0, floorR: 1.5 },
      ctx.ray,
    ) !== null
  ) {
    return {
      destination: optimalStandTile(layout, ctx.revealedAlcovePos, ctx, {
        radii: [0.85, 1.15, 1.4],
        idealR: 1.1,
        maxReach: 1.85,
      }),
      autoAct: false,
      kind: 'keepsake',
    }
  }
  return (
    resolveGuestTap(layout, tapXZ, ctx) ??
    resolveCauldronTap(layout, tapXZ, ctx) ??
    resolveHazardOrHearthTap(layout, tapXZ, ctx) ?? {
      destination: snapWalkablePoint(layout, tapXZ[0], tapXZ[1], ctx.hasGramophone),
      autoAct: false,
      kind: 'floor',
    }
  )
}
