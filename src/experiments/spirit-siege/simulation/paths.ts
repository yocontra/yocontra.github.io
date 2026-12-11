import type {
  HouseMapDef,
  MapBridgeDef,
  MapLandmarkKind,
  MapPropPlacement,
  MapTileLayout,
  OverpassDef,
  TileKind,
} from '../types.ts'

export const TILE_SIZE = 2
const [GRID_MIN_COL, GRID_MAX_COL, GRID_MIN_ROW, GRID_MAX_ROW] = [-8, 8, -5, 5]

export const tileKey = (col: number, row: number): string => `tile_${col}_${row}`
export const worldToTile = (x: number, z: number) => ({
  col: Math.round(x / TILE_SIZE),
  row: Math.round(z / TILE_SIZE),
})

interface TileCell {
  col: number
  row: number
  x: number
  z: number
  kind: TileKind
}

function markTile(tiles: Map<string, TileCell>, col: number, row: number, kind: TileKind): void {
  const cell = tiles.get(tileKey(col, row))
  if (cell) {
    cell.kind = kind
  }
}

function markWaterTiles(mapDef: HouseMapDef, tiles: Map<string, TileCell>) {
  const [waterSet, waterTiles]: [Set<string>, { x: number; z: number }[]] = [new Set(), []]
  for (const rect of mapDef.waterRects ?? []) {
    const [minC, maxC] = [Math.min(rect.c1, rect.c2), Math.max(rect.c1, rect.c2)]
    const [minR, maxR] = [Math.min(rect.r1, rect.r2), Math.max(rect.r1, rect.r2)]
    for (let c = minC; c <= maxC; c++) {
      for (let r = minR; r <= maxR; r++) {
        const k = tileKey(c, r)
        if (!waterSet.has(k)) {
          waterSet.add(k)
          markTile(tiles, c, r, 'water')
          waterTiles.push({ x: c * TILE_SIZE, z: r * TILE_SIZE })
        }
      }
    }
  }
  return { waterSet, waterTiles }
}

interface SegmentTraceContext {
  tiles: Map<string, TileCell>
  waterSet: Set<string>
  pathSet: Set<string>
  bridgeSet: Set<string>
  bridges: MapBridgeDef[]
}

function tracePathSegment(
  ctx: SegmentTraceContext,
  p1: readonly [number, number],
  p2: readonly [number, number],
): void {
  const c1 = Math.round(p1[0] / TILE_SIZE)
  const r1 = Math.round(p1[1] / TILE_SIZE)
  const c2 = Math.round(p2[0] / TILE_SIZE)
  const r2 = Math.round(p2[1] / TILE_SIZE)
  const [dc, dr] = [Math.sign(c2 - c1), Math.sign(r2 - r1)]
  let [c, r] = [c1, r1]
  for (let guard = 0; guard < 40; guard++) {
    const k = tileKey(c, r)
    if (ctx.waterSet.has(k) && !ctx.bridgeSet.has(k)) {
      ctx.bridgeSet.add(k)
      ctx.bridges.push({ x: c * TILE_SIZE, z: r * TILE_SIZE, rotY: dc === 0 ? Math.PI / 2 : 0 })
    }
    markTile(ctx.tiles, c, r, 'path')
    ctx.pathSet.add(k)
    if (c === c2 && r === r2) {
      break
    }
    c += dc
    r += dr
  }
}

const isBlockedForLarge = (tiles: Map<string, TileCell>, col: number, row: number): boolean => {
  const k = tiles.get(tileKey(col, row))?.kind
  return k === 'path' || k === 'water' || k === 'gate' || k === 'house'
}

function isLargePropPlacementValid(
  tiles: Map<string, TileCell>,
  props: MapPropPlacement[],
  lm: { col: number; row: number; kind: MapLandmarkKind },
  cell: TileCell,
): boolean {
  const cardinalDirs: readonly (readonly [number, number])[] = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ]
  if (cardinalDirs.some(([dc, dr]) => isBlockedForLarge(tiles, lm.col + dc, lm.row + dr))) {
    return false
  }
  if (
    lm.kind === 'tree' &&
    (lm.row <= GRID_MIN_ROW ||
      lm.row >= GRID_MAX_ROW ||
      lm.col <= GRID_MIN_COL ||
      lm.col >= GRID_MAX_COL)
  ) {
    return false
  }
  return !props.some(
    (o) =>
      (o.kind === 'fountain' || o.kind === 'crypt' || o.kind === 'tree') &&
      Math.hypot(o.x - cell.x, o.z - cell.z) < 3.4,
  )
}

function computePropRotation(
  mapDef: HouseMapDef,
  tiles: Map<string, TileCell>,
  pathSet: Set<string>,
  opts: { kind: MapLandmarkKind; cell: TileCell; idx: number },
): number {
  const { kind, cell, idx } = opts
  let [nearX, nearZ, nearDist] = [0, 0, Number.POSITIVE_INFINITY]
  for (const pk of pathSet) {
    const pt = tiles.get(pk)
    const d = pt ? Math.hypot(pt.x - cell.x, pt.z - cell.z) : Number.POSITIVE_INFINITY
    if (pt && d < nearDist) {
      ;[nearDist, nearX, nearZ] = [d, pt.x, pt.z]
    }
  }
  const [toDx, toDz] = [nearX - cell.x, nearZ - cell.z]
  const horiz = Math.abs(toDx) > Math.abs(toDz)
  let cardinal = toDz >= 0 ? 0 : Math.PI
  if (horiz) {
    cardinal = toDx >= 0 ? Math.PI / 2 : -Math.PI / 2
  }
  if (kind === 'crypt') {
    return cardinal
  }
  if (kind === 'grave') {
    return cardinal + (((mapDef.seed + idx * 13) % 3) - 1) * 0.05
  }
  if (kind === 'hedge' || kind === 'lamp') {
    return horiz ? Math.PI / 2 : 0
  }
  return ((mapDef.seed + idx * 37) % 12) * (Math.PI / 6)
}

function isNearGateOrOverpass(
  cell: TileCell,
  isLarge: boolean,
  gates: { x: number; z: number }[],
  overpasses: OverpassDef[],
): boolean {
  if (gates.some((gp) => Math.hypot(gp.x - cell.x, gp.z - cell.z) < (isLarge ? 3.2 : 2.3))) {
    return true
  }
  const maxAcross = isLarge ? 3.1 : 1.9
  return overpasses.some(
    (ov) =>
      (ov.axis === 'ns' ? Math.abs(cell.z - ov.z) : Math.abs(cell.x - ov.x)) < 4.2 &&
      (ov.axis === 'ns' ? Math.abs(cell.x - ov.x) : Math.abs(cell.z - ov.z)) < maxAcross,
  )
}

function placeInteriorProps(
  mapDef: HouseMapDef,
  tiles: Map<string, TileCell>,
  pathSet: Set<string>,
): MapPropPlacement[] {
  const [props, gates, overpasses]: [
    MapPropPlacement[],
    { x: number; z: number }[],
    OverpassDef[],
  ] = [
    [],
    mapDef.paths.flatMap((p) => (p[0] ? [{ x: p[0][0], z: p[0][1] }] : [])),
    mapDef.overpasses ?? [],
  ]
  mapDef.landmarks.forEach((lm, idx) => {
    const cell = tiles.get(tileKey(lm.col, lm.row))
    const isLarge = lm.kind === 'fountain' || lm.kind === 'crypt' || lm.kind === 'tree'
    if (
      cell?.kind !== 'open' ||
      (isLarge && !isLargePropPlacementValid(tiles, props, lm, cell)) ||
      isNearGateOrOverpass(cell, isLarge, gates, overpasses)
    ) {
      return
    }
    cell.kind = 'prop'
    props.push({
      col: lm.col,
      row: lm.row,
      x: cell.x,
      z: cell.z,
      kind: lm.kind,
      rotY: computePropRotation(mapDef, tiles, pathSet, { kind: lm.kind, cell, idx }),
      scale: lm.kind === 'tree' ? 0.8 : 1,
      variant: idx % 3,
    })
  })
  return props
}

/** Single source of truth for the full 17x11 buildable yard grid. */
export function buildMapTileLayout(mapDef: HouseMapDef): MapTileLayout {
  const tiles = new Map<string, TileCell>()
  for (let col = GRID_MIN_COL; col <= GRID_MAX_COL; col++) {
    for (let row = GRID_MIN_ROW; row <= GRID_MAX_ROW; row++) {
      tiles.set(tileKey(col, row), {
        col,
        row,
        x: col * TILE_SIZE,
        z: row * TILE_SIZE,
        kind: 'open',
      })
    }
  }
  const { waterSet, waterTiles } = markWaterTiles(mapDef, tiles)
  const [pathSet, bridgeSet, bridges] = [new Set<string>(), new Set<string>(), [] as MapBridgeDef[]]
  const ctx: SegmentTraceContext = { tiles, waterSet, pathSet, bridgeSet, bridges }
  for (const path of mapDef.paths) {
    if (!path[0]) {
      continue
    }
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i]
      const b = path[i + 1]
      if (a && b) {
        tracePathSegment(ctx, a, b)
      }
    }
    markTile(tiles, Math.round(path[0][0] / TILE_SIZE), Math.round(path[0][1] / TILE_SIZE), 'gate')
  }
  const [hc, hr] = [
    Math.round(mapDef.housePos[0] / TILE_SIZE),
    Math.round(mapDef.housePos[2] / TILE_SIZE),
  ]
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      if (!pathSet.has(tileKey(hc + dx, hr + dz))) {
        markTile(tiles, hc + dx, hr + dz, 'house')
      }
    }
  }
  const props = placeInteriorProps(mapDef, tiles, pathSet)
  const openTiles: { id: string; col: number; row: number; x: number; z: number }[] = []
  for (const [id, cell] of tiles.entries()) {
    if (cell.kind === 'open') {
      openTiles.push({ id, col: cell.col, row: cell.row, x: cell.x, z: cell.z })
    }
  }
  return {
    tileSize: TILE_SIZE,
    minCol: GRID_MIN_COL,
    maxCol: GRID_MAX_COL,
    minRow: GRID_MIN_ROW,
    maxRow: GRID_MAX_ROW,
    tiles,
    openTiles,
    props,
    waterTiles,
    bridges,
    overpasses: mapDef.overpasses ?? [],
  }
}

/** Computes the Y-rotation so HauntedHouse's front door (+Z local) faces the cobblestone sidewalk. */
export function getHouseDoorRotY(mapDef: HouseMapDef): number {
  const [hx, , hz] = mapDef.housePos
  let [sumDx, sumDz] = [0, 0]
  for (const path of mapDef.paths) {
    const [lastPt, prevPt] = [path.at(-1), path.at(-2)]
    if (!lastPt) {
      continue
    }
    let [ex, ez] = lastPt
    if (Math.hypot(ex - hx, ez - hz) < 0.01 && prevPt) {
      ;[ex, ez] = prevPt
    }
    const [dx, dz] = [ex - hx, ez - hz]
    const len = Math.hypot(dx, dz)
    if (len > 0.001) {
      sumDx += dx / len
      sumDz += dz / len
    }
  }
  return Math.hypot(sumDx, sumDz) > 0.01 ? Math.atan2(sumDx, sumDz) : mapDef.houseRotY
}

/** Computes exact smooth vertical elevation Y for any ghost walking along an Overpass segment. */
export function getPathElevationAt(
  mapDef: HouseMapDef,
  pathIndex: number,
  segmentIndex: number,
  pos: { x: number; z: number },
): number {
  for (const ov of mapDef.overpasses ?? []) {
    if (ov.upperPathIndex === pathIndex && ov.upperSegmentIndex === segmentIndex) {
      const dist = ov.axis === 'ns' ? Math.abs(pos.z - ov.z) : Math.abs(pos.x - ov.x)
      if (dist < 3.75) {
        return ov.height * Math.min(1, 1 - (dist - 1.35) / 2.4)
      }
    }
  }
  return 0
}

/** Picks the highest-coverage open grass tile for onboarding tower placement hints. */
export function pickRecommendedOpenTile(
  tileLayout: MapTileLayout,
): { id: string; col: number; row: number; x: number; z: number } | null {
  const pathCells = Array.from(tileLayout.tiles.values()).filter((c) => c.kind === 'path')
  let best = tileLayout.openTiles[0] ?? null
  let bestScore = Number.NEGATIVE_INFINITY
  for (const tile of tileLayout.openTiles) {
    let covered = 0
    for (const pc of pathCells) {
      if (Math.hypot(tile.x - pc.x, tile.z - pc.z) <= 5.5) {
        covered += 1
      }
    }
    const score = covered - Math.hypot(tile.x, tile.z) * 0.12
    if (score > bestScore) {
      bestScore = score
      best = tile
    }
  }
  return best
}
