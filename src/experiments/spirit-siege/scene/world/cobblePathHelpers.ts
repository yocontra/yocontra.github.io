import type { CanvasTexture } from 'three'
import { Color } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import { getPathElevationAt, TILE_SIZE, tileKey } from '../../simulation/paths.ts'
import type { HouseMapDef, OverpassDef } from '../../types.ts'
import { fillBg, linGrad, radGrad, rects } from '../assets/textures.ts'
import { guideWispRun, manorApproach } from './manorDoor.ts'
import { createProceduralTexture } from './terrainTextures.ts'

export interface CobbleStone {
  x: number
  y: number
  w: number
  h: number
  rad: number
  jitter: number
  warm: number
  archY: number
  hasCrack: boolean
  hasMoss: boolean
  mossT: number
}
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

const clampB = (v: number) => Math.min(255, Math.max(0, Math.round(v)))

function generateCobbleStones(seed: number): CobbleStone[] {
  const layoutRng = mulberry32(seed + 505)
  const [w, rows] = [512, 10]
  const rh = w / rows
  const stones: CobbleStone[] = []
  for (let r = 0; r < rows; r++) {
    const cols = r % 2 === 0 ? 8 : 7
    const [rw, offset] = [w / cols, (r % 2) * ((w / cols) * 0.45)]
    for (let c = -1; c <= cols; c++) {
      const [pad, rawX] = [4.2 + layoutRng() * 1.4, c * rw + offset]
      const u = Math.max(0, Math.min(1, (rawX + rw * 0.5) / w))
      const archY = Math.sin(u * Math.PI) * 5.5
      stones.push({
        x: rawX + pad,
        y: r * rh + pad - archY * 0.35,
        w: rw - pad * 2,
        h: rh - pad * 1.85,
        rad: 7 + layoutRng() * 3.5,
        jitter: 0.78 + layoutRng() * 0.4,
        warm: (layoutRng() - 0.5) * 18,
        archY,
        hasCrack: layoutRng() > 0.78,
        hasMoss: layoutRng() > 0.72 && (u < 0.22 || u > 0.78),
        mossT: 0.2 + layoutRng() * 0.6,
      })
    }
  }
  return stones
}

function drawRoundedStone(
  ctx: CanvasRenderingContext2D,
  [sx, sy, sw, sh, rad]: readonly [number, number, number, number, number],
): void {
  const rr = Math.min(rad, sw * 0.42, sh * 0.42)
  ctx.beginPath()
  ctx.roundRect(sx, sy, sw, sh, rr)
}

function paintSingleCobbleStone(
  ctx: CanvasRenderingContext2D,
  st: CobbleStone,
  opts: { w: number; baseCol: Color; texRng: () => number; grassLight: string },
): void {
  const { w, baseCol, texRng, grassLight } = opts
  const wearLift = (1 - Math.min(1, Math.abs((st.x + st.w * 0.5) / w - 0.5) * 2)) * 0.14
  const mul = st.jitter + wearLift
  const [cr, cg, cb] = [
    clampB(baseCol.r * 255 * mul + st.warm),
    clampB(baseCol.g * 255 * mul),
    clampB(baseCol.b * 255 * mul - st.warm * 0.4),
  ]
  drawRoundedStone(ctx, [st.x, st.y, st.w, st.h, st.rad])
  linGrad(
    ctx,
    [st.x, st.y, st.x + st.w * 0.35, st.y + st.h],
    `0:rgb(${clampB(cr + 28)}, ${clampB(cg + 28)}, ${clampB(cb + 28)})|0.52:rgb(${cr}, ${cg}, ${cb})|1:rgb(${clampB(cr - 32)}, ${clampB(cg - 32)}, ${clampB(cb - 32)})`,
    false,
  )
  ctx.fill()
  ctx.save()
  ctx.clip()
  rects(ctx, 6, (g) => [
    g % 2 === 0 ? 'rgba(255,255,255,0.11)' : 'rgba(10,14,24,0.16)',
    st.x + texRng() * st.w,
    st.y + texRng() * st.h,
    3,
    2.5,
  ])
  if (st.hasCrack) {
    ctx.strokeStyle = 'rgba(15, 20, 32, 0.36)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(st.x + st.w * 0.25, st.y + st.h * 0.15)
    ctx.lineTo(st.x + st.w * 0.52, st.y + st.h * 0.55)
    ctx.lineTo(st.x + st.w * 0.72, st.y + st.h * 0.85)
    ctx.stroke()
  }
  ctx.restore()
  drawRoundedStone(ctx, [st.x + 1, st.y + 1, st.w - 2, st.h - 2, Math.max(2, st.rad - 1)])
  ctx.strokeStyle = 'rgba(226, 238, 255, 0.18)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  if (st.hasMoss) {
    ctx.fillStyle = `${grassLight}78`
    ctx.beginPath()
    ctx.ellipse(st.x + st.w * st.mossT, st.y + st.h + 1, 6.5, 3.2, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

export function buildCobbleTextures(
  seed: number,
  palette: BiomePalette,
): { cobbleTex: CanvasTexture; cobbleBump: CanvasTexture } {
  const [baseCol, stones] = [new Color(palette.cobbleBase), generateCobbleStones(seed)]
  const cobbleTex = createProceduralTexture(
    (ctx, w, h) => {
      fillBg(ctx, w, h, palette.cobbleMortar)
      const texRng = mulberry32(seed + 511)
      rects(ctx, 900, (i) => [
        i % 4 === 0 ? `${palette.grassDark}66` : 'rgba(255, 255, 255, 0.04)',
        texRng() * w,
        texRng() * h,
        2.5,
        2.5,
      ])
      for (const st of stones) {
        paintSingleCobbleStone(ctx, st, { w, baseCol, texRng, grassLight: palette.grassLight })
      }
    },
    { size: 512, repeatX: 1, repeatY: 1, isColor: true },
  )
  const cobbleBump = createProceduralTexture(
    (ctx, w, h) => {
      fillBg(ctx, w, h, '#181818')
      for (const st of stones) {
        drawRoundedStone(ctx, [st.x, st.y, st.w, st.h, st.rad])
        radGrad(
          ctx,
          [st.x + st.w * 0.45, st.y + st.h * 0.42, 4, Math.max(st.w, st.h) * 0.68, 0],
          '0:#f0f0f0|0.75:#c4c4c4|1:#585858',
          false,
        )
        ctx.fill()
      }
    },
    { size: 512, repeatX: 1, repeatY: 1, isColor: false },
  )
  return { cobbleTex, cobbleBump }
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
