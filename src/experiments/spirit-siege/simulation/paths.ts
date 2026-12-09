import type {
  HouseMapDef,
  MapBridgeDef,
  MapLandmarkKind,
  MapPropPlacement,
  MapTileLayout,
  OverpassDef,
  TileKind,
} from '../types.ts'

export const TILE_SIZE = 2.0
const GRID_MIN_COL = -8
const GRID_MAX_COL = 8
const GRID_MIN_ROW = -5
const GRID_MAX_ROW = 5

export function tileKey(col: number, row: number): string {
  return `tile_${col}_${row}`
}

export function worldToTile(x: number, z: number): { col: number; row: number } {
  return {
    col: Math.round(x / TILE_SIZE),
    row: Math.round(z / TILE_SIZE),
  }
}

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

function markWaterTiles(
  mapDef: HouseMapDef,
  tiles: Map<string, TileCell>,
): { waterSet: Set<string>; waterTiles: { x: number; z: number }[] } {
  const waterSet = new Set<string>()
  const waterTiles: { x: number; z: number }[] = []
  if (!mapDef.waterRects) {
    return { waterSet, waterTiles }
  }

  for (const rect of mapDef.waterRects) {
    const minC = Math.min(rect.c1, rect.c2)
    const maxC = Math.max(rect.c1, rect.c2)
    const minR = Math.min(rect.r1, rect.r2)
    const maxR = Math.max(rect.r1, rect.r2)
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
  const dc = Math.sign(c2 - c1)
  const dr = Math.sign(r2 - r1)
  let c = c1
  let r = r1
  for (let guard = 0; guard < 40; guard++) {
    const k = tileKey(c, r)
    if (ctx.waterSet.has(k) && !ctx.bridgeSet.has(k)) {
      ctx.bridgeSet.add(k)
      ctx.bridges.push({
        x: c * TILE_SIZE,
        z: r * TILE_SIZE,
        rotY: dc === 0 ? Math.PI / 2 : 0,
      })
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

function markPathAndBridgeTiles(
  mapDef: HouseMapDef,
  tiles: Map<string, TileCell>,
  waterSet: Set<string>,
): { pathSet: Set<string>; bridges: MapBridgeDef[] } {
  const pathSet = new Set<string>()
  const bridgeSet = new Set<string>()
  const bridges: MapBridgeDef[] = []
  const ctx: SegmentTraceContext = { tiles, waterSet, pathSet, bridgeSet, bridges }

  for (const path of mapDef.paths) {
    const gatePt = path[0]
    if (!gatePt) {
      continue
    }
    for (let i = 0; i < path.length - 1; i++) {
      const p1 = path[i]
      const p2 = path[i + 1]
      if (p1 && p2) {
        tracePathSegment(ctx, p1, p2)
      }
    }
    markTile(tiles, Math.round(gatePt[0] / TILE_SIZE), Math.round(gatePt[1] / TILE_SIZE), 'gate')
  }

  return { pathSet, bridges }
}

function isTileBlockedForLargeProp(
  tiles: Map<string, TileCell>,
  col: number,
  row: number,
): boolean {
  const t = tiles.get(tileKey(col, row))
  if (!t) {
    return false
  }
  return t.kind === 'path' || t.kind === 'water' || t.kind === 'gate' || t.kind === 'house'
}

function isLargePropPlacementValid(
  tiles: Map<string, TileCell>,
  props: MapPropPlacement[],
  lm: { col: number; row: number; kind: MapLandmarkKind },
  cell: TileCell,
): boolean {
  if (
    isTileBlockedForLargeProp(tiles, lm.col - 1, lm.row) ||
    isTileBlockedForLargeProp(tiles, lm.col + 1, lm.row) ||
    isTileBlockedForLargeProp(tiles, lm.col, lm.row - 1) ||
    isTileBlockedForLargeProp(tiles, lm.col, lm.row + 1)
  ) {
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
  for (const other of props) {
    const otherLarge = other.kind === 'fountain' || other.kind === 'crypt' || other.kind === 'tree'
    if (otherLarge && Math.hypot(other.x - cell.x, other.z - cell.z) < 3.4) {
      return false
    }
  }
  return true
}

function computePropRotation(params: {
  mapDef: HouseMapDef
  tiles: Map<string, TileCell>
  pathSet: Set<string>
  kind: MapLandmarkKind
  cell: TileCell
  idx: number
}): number {
  const { mapDef, tiles, pathSet, kind, cell, idx } = params
  let nearPathX = 0
  let nearPathZ = 0
  let nearPathDist = Number.POSITIVE_INFINITY
  for (const pk of pathSet) {
    const pt = tiles.get(pk)
    if (!pt) {
      continue
    }
    const d = Math.hypot(pt.x - cell.x, pt.z - cell.z)
    if (d < nearPathDist) {
      nearPathDist = d
      nearPathX = pt.x
      nearPathZ = pt.z
    }
  }
  const toRoadDx = nearPathX - cell.x
  const toRoadDz = nearPathZ - cell.z
  let cardinalToRoad = toRoadDz >= 0 ? 0 : Math.PI
  if (Math.abs(toRoadDx) > Math.abs(toRoadDz)) {
    cardinalToRoad = toRoadDx >= 0 ? Math.PI / 2 : -Math.PI / 2
  }

  if (kind === 'crypt') {
    return cardinalToRoad
  }
  if (kind === 'grave') {
    return cardinalToRoad + (((mapDef.seed + idx * 13) % 3) - 1) * 0.05
  }
  if (kind === 'hedge' || kind === 'lamp') {
    return Math.abs(toRoadDx) > Math.abs(toRoadDz) ? Math.PI / 2 : 0
  }
  return ((mapDef.seed + idx * 37) % 12) * (Math.PI / 6)
}

function isNearGateOrOverpass(
  cell: TileCell,
  isLarge: boolean,
  gatePositions: { x: number; z: number }[],
  overpasses: OverpassDef[],
): boolean {
  const gateDist = isLarge ? 3.2 : 2.3
  for (const gp of gatePositions) {
    if (Math.hypot(gp.x - cell.x, gp.z - cell.z) < gateDist) {
      return true
    }
  }
  const maxAcross = isLarge ? 3.1 : 1.9
  for (const ov of overpasses) {
    const along = ov.axis === 'ns' ? Math.abs(cell.z - ov.z) : Math.abs(cell.x - ov.x)
    const across = ov.axis === 'ns' ? Math.abs(cell.x - ov.x) : Math.abs(cell.z - ov.z)
    if (along < 4.2 && across < maxAcross) {
      return true
    }
  }
  return false
}

function placeInteriorProps(
  mapDef: HouseMapDef,
  tiles: Map<string, TileCell>,
  pathSet: Set<string>,
): MapPropPlacement[] {
  const props: MapPropPlacement[] = []
  const gatePositions: { x: number; z: number }[] = []
  for (const p of mapDef.paths) {
    const firstPt = p[0]
    if (firstPt) {
      gatePositions.push({ x: firstPt[0], z: firstPt[1] })
    }
  }
  const overpasses = mapDef.overpasses ?? []

  for (let idx = 0; idx < mapDef.landmarks.length; idx++) {
    const lm = mapDef.landmarks[idx]
    if (!lm) {
      continue
    }
    const cell = tiles.get(tileKey(lm.col, lm.row))
    if (cell?.kind !== 'open') {
      continue
    }

    const isLarge = lm.kind === 'fountain' || lm.kind === 'crypt' || lm.kind === 'tree'
    if (isLarge && !isLargePropPlacementValid(tiles, props, lm, cell)) {
      continue
    }
    if (isNearGateOrOverpass(cell, isLarge, gatePositions, overpasses)) {
      continue
    }

    const rotY = computePropRotation({ mapDef, tiles, pathSet, kind: lm.kind, cell, idx })
    cell.kind = 'prop'
    props.push({
      col: lm.col,
      row: lm.row,
      x: cell.x,
      z: cell.z,
      kind: lm.kind,
      rotY,
      scale: lm.kind === 'tree' ? 0.8 : 1.0,
      variant: idx % 3,
    })
  }
  return props
}

/**
 * Single source of truth for the full 17x11 buildable yard grid.
 * Every tile without a prop, path, house, gate, or water moat is buildable.
 */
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
  const { pathSet, bridges } = markPathAndBridgeTiles(mapDef, tiles, waterSet)

  const hc = Math.round(mapDef.housePos[0] / TILE_SIZE)
  const hr = Math.round(mapDef.housePos[2] / TILE_SIZE)
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const k = tileKey(hc + dx, hr + dz)
      if (!pathSet.has(k)) {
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

/**
 * Computes the Y-rotation so HauntedHouse's front door (+Z local)
 * faces directly onto the cobblestone sidewalk leading up to it.
 */
export function getHouseDoorRotY(mapDef: HouseMapDef): number {
  const [hx, , hz] = mapDef.housePos
  let sumDx = 0
  let sumDz = 0
  for (const path of mapDef.paths) {
    if (path.length === 0) {
      continue
    }
    const lastPt = path.at(-1)
    const prevPt = path.at(-2)
    if (!lastPt) {
      continue
    }
    let [ex, ez] = lastPt
    if (Math.hypot(ex - hx, ez - hz) < 0.01 && prevPt) {
      ;[ex, ez] = prevPt
    }
    const dx = ex - hx
    const dz = ez - hz
    const len = Math.hypot(dx, dz)
    if (len > 0.001) {
      sumDx += dx / len
      sumDz += dz / len
    }
  }
  if (Math.hypot(sumDx, sumDz) > 0.01) {
    return Math.atan2(sumDx, sumDz)
  }
  return mapDef.houseRotY
}

/**
 * Computes exact smooth vertical elevation Y for any ghost walking along an Overpass segment.
 */
export function getPathElevationAt(
  mapDef: HouseMapDef,
  pathIndex: number,
  segmentIndex: number,
  pos: { x: number; z: number },
): number {
  const ops = mapDef.overpasses
  if (!ops?.length) {
    return 0
  }
  for (const ov of ops) {
    if (ov.upperPathIndex === pathIndex && ov.upperSegmentIndex === segmentIndex) {
      const dist = ov.axis === 'ns' ? Math.abs(pos.z - ov.z) : Math.abs(pos.x - ov.x)
      const deckHalf = 1.35
      const rampOuter = 3.75
      if (dist <= deckHalf) {
        return ov.height
      }
      if (dist < rampOuter) {
        const t = 1 - (dist - deckHalf) / (rampOuter - deckHalf)
        return ov.height * t
      }
    }
  }
  return 0
}

/** Picks the highest-coverage open grass tile for onboarding tower placement hints. */
export function pickRecommendedOpenTile(
  tileLayout: MapTileLayout,
): { id: string; col: number; row: number; x: number; z: number } | null {
  const pathCells: { x: number; z: number }[] = []
  for (const cell of tileLayout.tiles.values()) {
    if (cell.kind === 'path') {
      pathCells.push({ x: cell.x, z: cell.z })
    }
  }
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
