import { TILE_SIZE, tileKey } from '../../simulation/paths.ts'
import type { OverpassDef } from '../../types.ts'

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

/** Path pieces of `scripts/blender/env_path.py`: models are `path-<piece>-<biome>`. */
export const PATH_PIECES = ['tile', 'tile-b', 'tile-c', 'corner', 'tee', 'cross', 'end'] as const
export type PathPiece = (typeof PATH_PIECES)[number]

/** Where the bollard of a bend stands on both axes from the tile centre: 0.2 off the curb. */
export const BOLLARD_OUT = 0.56

/** Bends, tees, crosses and ends by their open sides in the order n, e, s, w. */
const TURNED_PIECES: Readonly<Record<string, readonly [PathPiece, number]>> = {
  ne: ['corner', 0],
  nw: ['corner', 1],
  sw: ['corner', 2],
  es: ['corner', 3],
  esw: ['tee', 0],
  nes: ['tee', 1],
  new: ['tee', 2],
  nsw: ['tee', 3],
  nesw: ['cross', 0],
  s: ['end', 0],
  e: ['end', 1],
  n: ['end', 2],
  w: ['end', 3],
}

/** A number that follows no pattern from tile to tile, so that a long road does not repeat. */
export const tileMix = (col: number, row: number) =>
  (Math.imul(col, 73_856_093) ^ Math.imul(row, 19_349_663)) >> 4

/**
 * The piece for a tile and its quarter turns about +Y. One quarter turn takes east to north.
 * `hash` picks a straight and the way it lies. The app has the same table in lighting.rs.
 */
export function pathPiece(
  open: Pick<RoadTileEntry, 'n' | 'e' | 's' | 'w'>,
  hash: number,
): readonly [PathPiece, number] {
  const sides = (['n', 'e', 's', 'w'] as const).filter((side) => open[side]).join('')
  const turned = TURNED_PIECES[sides]
  if (turned) {
    return turned
  }
  const pick = (n: number) => ((hash % n) + n) % n
  return [PATH_PIECES[pick(3)], (pick(5) % 2) * 2 + Number(sides === 'ew')]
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
  overpasses: OverpassDef[],
): [number, number, number] {
  const dist = (t * 7.5 + cIdx * 9) % curve.totalLen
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
  let y = 0.42
  for (const ov of overpasses) {
    if (ov.upperPathIndex === curve.pathIndex && ov.upperSegmentIndex === seg) {
      const d = ov.axis === 'ns' ? Math.abs(z - ov.z) : Math.abs(x - ov.x)
      if (d < 3.75) {
        y += ov.height * Math.min(1, 1 - (d - 1.35) / 2.4)
      }
    }
  }
  return [x, y + Math.sin(t * 6 + cIdx) * 0.1, z]
}
