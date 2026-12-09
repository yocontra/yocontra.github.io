import type { CanvasTexture } from 'three'
import { Color } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import { TILE_SIZE, tileKey } from '../../simulation/paths.ts'
import type { OverpassDef } from '../../types.ts'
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

function generateCobbleStones(seed: number): CobbleStone[] {
  const layoutRng = mulberry32(seed + 505)
  const w = 512
  const rows = 10
  const rh = w / rows
  const stones: CobbleStone[] = []

  for (let r = 0; r < rows; r++) {
    const cols = r % 2 === 0 ? 8 : 7
    const rw = w / cols
    const offset = (r % 2) * (rw * 0.45)
    for (let c = -1; c <= cols; c++) {
      const pad = 4.2 + layoutRng() * 1.4
      const rawX = c * rw + offset
      const u = Math.max(0, Math.min(1, (rawX + rw * 0.5) / w))
      const archY = Math.sin(u * Math.PI) * 5.5
      const jitter = 0.78 + layoutRng() * 0.4
      const warm = (layoutRng() - 0.5) * 18
      stones.push({
        x: rawX + pad,
        y: r * rh + pad - archY * 0.35,
        w: rw - pad * 2,
        h: rh - pad * 1.85,
        rad: 7 + layoutRng() * 3.5,
        jitter,
        warm,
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
  stone: { sx: number; sy: number; sw: number; sh: number; rad: number },
): void {
  const { sx, sy, sw, sh, rad } = stone
  const rr = Math.min(rad, sw * 0.42, sh * 0.42)
  ctx.beginPath()
  ctx.moveTo(sx + rr, sy)
  ctx.lineTo(sx + sw - rr, sy)
  ctx.quadraticCurveTo(sx + sw, sy, sx + sw, sy + rr)
  ctx.lineTo(sx + sw, sy + sh - rr)
  ctx.quadraticCurveTo(sx + sw, sy + sh, sx + sw - rr, sy + sh)
  ctx.lineTo(sx + rr, sy + sh)
  ctx.quadraticCurveTo(sx, sy + sh, sx, sy + sh - rr)
  ctx.lineTo(sx, sy + rr)
  ctx.quadraticCurveTo(sx, sy, sx + rr, sy)
  ctx.closePath()
}

function paintSingleCobbleStone(
  ctx: CanvasRenderingContext2D,
  st: CobbleStone,
  opts: { w: number; baseCol: Color; texRng: () => number; grassLight: string },
): void {
  const { w, baseCol, texRng, grassLight } = opts
  const centerDist = Math.abs((st.x + st.w * 0.5) / w - 0.5) * 2
  const wearLift = (1 - Math.min(1, centerDist)) * 0.14
  const cr = Math.min(
    255,
    Math.max(0, Math.round(baseCol.r * 255 * (st.jitter + wearLift) + st.warm)),
  )
  const cg = Math.min(255, Math.max(0, Math.round(baseCol.g * 255 * (st.jitter + wearLift))))
  const cb = Math.min(
    255,
    Math.max(0, Math.round(baseCol.b * 255 * (st.jitter + wearLift) - st.warm * 0.4)),
  )

  drawRoundedStone(ctx, { sx: st.x, sy: st.y, sw: st.w, sh: st.h, rad: st.rad })
  const sg = ctx.createLinearGradient(st.x, st.y, st.x + st.w * 0.35, st.y + st.h)
  sg.addColorStop(
    0,
    `rgb(${Math.min(255, cr + 28)}, ${Math.min(255, cg + 28)}, ${Math.min(255, cb + 28)})`,
  )
  sg.addColorStop(0.52, `rgb(${cr}, ${cg}, ${cb})`)
  sg.addColorStop(
    1,
    `rgb(${Math.max(0, cr - 32)}, ${Math.max(0, cg - 32)}, ${Math.max(0, cb - 32)})`,
  )
  ctx.fillStyle = sg
  ctx.fill()

  ctx.save()
  ctx.clip()
  for (let g = 0; g < 6; g++) {
    ctx.fillStyle = g % 2 === 0 ? 'rgba(255,255,255,0.11)' : 'rgba(10,14,24,0.16)'
    ctx.fillRect(st.x + texRng() * st.w, st.y + texRng() * st.h, 3, 2.5)
  }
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

  drawRoundedStone(ctx, {
    sx: st.x + 1,
    sy: st.y + 1,
    sw: st.w - 2,
    sh: st.h - 2,
    rad: Math.max(2, st.rad - 1),
  })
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
  const baseCol = new Color(palette.cobbleBase)
  const stones = generateCobbleStones(seed)

  const cobbleTex = createProceduralTexture(
    (ctx, w, h) => {
      ctx.fillStyle = palette.cobbleMortar
      ctx.fillRect(0, 0, w, h)

      const texRng = mulberry32(seed + 511)
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = i % 4 === 0 ? `${palette.grassDark}66` : 'rgba(255, 255, 255, 0.04)'
        ctx.fillRect(texRng() * w, texRng() * h, 2.5, 2.5)
      }

      for (const st of stones) {
        paintSingleCobbleStone(ctx, st, { w, baseCol, texRng, grassLight: palette.grassLight })
      }
    },
    { size: 512, repeatX: 1, repeatY: 1, isColor: true },
  )

  const cobbleBump = createProceduralTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#181818'
      ctx.fillRect(0, 0, w, h)
      for (const st of stones) {
        drawRoundedStone(ctx, { sx: st.x, sy: st.y, sw: st.w, sh: st.h, rad: st.rad })
        const bg = ctx.createRadialGradient(
          st.x + st.w * 0.45,
          st.y + st.h * 0.42,
          4,
          st.x + st.w * 0.5,
          st.y + st.h * 0.5,
          Math.max(st.w, st.h) * 0.68,
        )
        bg.addColorStop(0, '#f0f0f0')
        bg.addColorStop(0.75, '#c4c4c4')
        bg.addColorStop(1, '#585858')
        ctx.fillStyle = bg
        ctx.fill()
      }
    },
    { size: 512, repeatX: 1, repeatY: 1, isColor: false },
  )

  return { cobbleTex, cobbleBump }
}

function isElevatedCell(
  overpasses: OverpassDef[],
  pIdx: number,
  segIdx: number,
  pt: [number, number],
): boolean {
  const [wx, wz] = pt
  for (const ov of overpasses) {
    if (ov.upperPathIndex === pIdx && ov.upperSegmentIndex === segIdx) {
      const d = ov.axis === 'ns' ? Math.abs(wz - ov.z) : Math.abs(wx - ov.x)
      if (d <= 2.2) {
        return true
      }
    }
  }
  return false
}

function applyStepDirections(
  entry: RoadTileEntry,
  dc: number,
  dr: number,
  outgoing: boolean,
): void {
  const sign = outgoing ? 1 : -1
  if (dc * sign > 0) {
    entry.e = true
  }
  if (dc * sign < 0) {
    entry.w = true
  }
  if (dr * sign > 0) {
    entry.s = true
  }
  if (dr * sign < 0) {
    entry.n = true
  }
}

export function buildRoadAndCurves(
  paths: [number, number][][],
  overpasses: OverpassDef[],
): { roadTiles: RoadTileEntry[]; guideCurves: GuideCurve[] } {
  const tileMap = new Map<string, RoadTileEntry>()
  const ensureTile = (c: number, r: number): RoadTileEntry => {
    const k = tileKey(c, r)
    let entry = tileMap.get(k)
    if (!entry) {
      entry = {
        col: c,
        row: r,
        x: c * TILE_SIZE,
        z: r * TILE_SIZE,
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
    const pts = paths[pIdx]
    const cumLens = [0]
    let totalLen = 0
    for (let segIdx = 0; segIdx < pts.length - 1; segIdx++) {
      const dx = pts[segIdx + 1][0] - pts[segIdx][0]
      const dz = pts[segIdx + 1][1] - pts[segIdx][1]
      totalLen += Math.hypot(dx, dz)
      cumLens.push(totalLen)

      const c1 = Math.round(pts[segIdx][0] / TILE_SIZE)
      const r1 = Math.round(pts[segIdx][1] / TILE_SIZE)
      const c2 = Math.round(pts[segIdx + 1][0] / TILE_SIZE)
      const r2 = Math.round(pts[segIdx + 1][1] / TILE_SIZE)
      const dc = Math.sign(c2 - c1)
      const dr = Math.sign(r2 - r1)
      const steps = Math.max(Math.abs(c2 - c1), Math.abs(r2 - r1))

      let c = c1
      let r = r1
      for (let step = 0; step < steps; step++) {
        const nc = c + dc
        const nr = r + dr
        if (!isElevatedCell(overpasses, pIdx, segIdx, [c * TILE_SIZE, r * TILE_SIZE])) {
          applyStepDirections(ensureTile(c, r), dc, dr, true)
        }
        if (!isElevatedCell(overpasses, pIdx, segIdx, [nc * TILE_SIZE, nr * TILE_SIZE])) {
          applyStepDirections(ensureTile(nc, nr), dc, dr, false)
        }
        c = nc
        r = nr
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
  const segLen = Math.max(0.001, curve.cumLens[seg + 1] - segStart)
  const u = (dist - segStart) / segLen
  const x = curve.pts[seg][0] + (curve.pts[seg + 1][0] - curve.pts[seg][0]) * u
  const z = curve.pts[seg][1] + (curve.pts[seg + 1][1] - curve.pts[seg][1]) * u
  let y = 0.42
  for (const ov of overpasses) {
    if (ov.upperPathIndex === curve.pathIndex && ov.upperSegmentIndex === seg) {
      const d = ov.axis === 'ns' ? Math.abs(z - ov.z) : Math.abs(x - ov.x)
      if (d <= 1.35) {
        y += ov.height
      } else if (d < 3.75) {
        y += ov.height * (1 - (d - 1.35) / 2.4)
      }
    }
  }
  return [x, y + Math.sin(t * 6 + cIdx) * 0.1, z]
}
