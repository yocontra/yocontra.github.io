import { getPathElevationAt, TILE_SIZE, tileKey } from '../../simulation/paths.ts'
import type { HouseMapDef, OverpassDef } from '../../types.ts'
import { guideWispRun, manorApproach } from './manorDoor.ts'

export interface RoadTileEntry {
  col: number
  row: number
  x: number
  z: number
  n: boolean
  s: boolean
  e: boolean
  w: boolean
}
export interface GuideCurve {
  pathIndex: number
  pts: [number, number][]
  cumLens: number[]
  totalLen: number
}

const isElevatedCell = (
  overpasses: OverpassDef[],
  pIdx: number,
  segIdx: number,
  pt: [number, number],
) =>
  overpasses.some(
    (ov) =>
      ov.upperPathIndex === pIdx &&
      ov.upperSegmentIndex === segIdx &&
      (ov.axis === 'ns' ? Math.abs(pt[1] - ov.z) : Math.abs(pt[0] - ov.x)) <= 2.2,
  )

function applyStepDirections(
  entry: RoadTileEntry,
  dc: number,
  dr: number,
  outgoing: boolean,
): void {
  const s = outgoing ? 1 : -1
  entry.e ||= dc * s > 0
  entry.w ||= dc * s < 0
  entry.s ||= dr * s > 0
  entry.n ||= dr * s < 0
}

export function buildRoadAndCurves(
  paths: [number, number][][],
  overpasses: OverpassDef[],
): { roadTiles: RoadTileEntry[]; guideCurves: GuideCurve[] } {
  const tileMap = new Map<string, RoadTileEntry>()
  const ensureTile = (col: number, row: number): RoadTileEntry => {
    const k = tileKey(col, row)
    let entry = tileMap.get(k)
    if (!entry) {
      entry = {
        col,
        row,
        x: col * TILE_SIZE,
        z: row * TILE_SIZE,
        n: false,
        s: false,
        e: false,
        w: false,
      }
      tileMap.set(k, entry)
    }
    return entry
  }
  const curves: GuideCurve[] = []
  for (let pIdx = 0; pIdx < paths.length; pIdx++) {
    const [pts, cumLens] = [paths[pIdx], [0]]
    let totalLen = 0
    for (let segIdx = 0; segIdx < pts.length - 1; segIdx++) {
      totalLen += Math.hypot(
        pts[segIdx + 1][0] - pts[segIdx][0],
        pts[segIdx + 1][1] - pts[segIdx][1],
      )
      cumLens.push(totalLen)
      const grid = (i: number) => pts[i].map((v) => Math.round(v / TILE_SIZE))
      const [[c1, r1], [c2, r2]] = [grid(segIdx), grid(segIdx + 1)]
      const [dc, dr, steps] = [
        Math.sign(c2 - c1),
        Math.sign(r2 - r1),
        Math.max(Math.abs(c2 - c1), Math.abs(r2 - r1)),
      ]
      let [c, r] = [c1, r1]
      for (let step = 0; step < steps; step++) {
        const [nc, nr] = [c + dc, r + dr]
        for (const [gc, gr, out] of [
          [c, r, true],
          [nc, nr, false],
        ] as const) {
          if (!isElevatedCell(overpasses, pIdx, segIdx, [gc * TILE_SIZE, gr * TILE_SIZE])) {
            applyStepDirections(ensureTile(gc, gr), dc, dr, out)
          }
        }
        ;[c, r] = [nc, nr]
      }
    }
    curves.push({ pathIndex: pIdx, pts, cumLens, totalLen: Math.max(1, totalLen) })
  }
  return { roadTiles: Array.from(tileMap.values()), guideCurves: curves }
}

export function sampleGuideWispPos(
  curve: GuideCurve,
  cIdx: number,
  t: number,
  mapDef: HouseMapDef,
): [number, number, number, number] | null {
  const { dist } = guideWispRun(curve.totalLen, cIdx, t)
  if (dist === null) {
    return null
  }
  let seg = 0
  while (seg < curve.cumLens.length - 2 && curve.cumLens[seg + 1] < dist) {
    seg++
  }
  const segStart = curve.cumLens[seg]
  const u = (dist - segStart) / Math.max(0.001, curve.cumLens[seg + 1] - segStart)
  const [x, z] = [
    curve.pts[seg][0] + (curve.pts[seg + 1][0] - curve.pts[seg][0]) * u,
    curve.pts[seg][1] + (curve.pts[seg + 1][1] - curve.pts[seg][1]) * u,
  ]
  // The light goes where a ghost goes: over the bridge, up the steps and in at the door.
  const at = manorApproach(mapDef, { x, z }, 1.5)
  const y = 0.42 + getPathElevationAt(mapDef, curve.pathIndex, seg, { x, z }) + at.y
  const scale = at.scale * Math.min(1, 0.2 + dist, 0.25 + (curve.totalLen - dist) * 2)
  return [at.x, y + Math.sin(t * 6 + cIdx) * 0.1 * at.scale, at.z, scale]
}
