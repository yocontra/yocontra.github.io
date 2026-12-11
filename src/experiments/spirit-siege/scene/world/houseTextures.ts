import type { CanvasTexture } from 'three'
import { fillBg, fillDot, radGrad, speckle, strokeArc, strokeSeg } from '../assets/textures.ts'
import { createProceduralTexture } from './terrainTextures.ts'

export interface HouseTextureSet {
  sidingTex: CanvasTexture
  roofTex: CanvasTexture
  brickTex: CanvasTexture
  stainedGlassTex: CanvasTexture
  wardRuneTex: CanvasTexture
}

const pickShade = (n: number, p: [string, string, string]) => {
  if (n % 3 === 0) {
    return p[0]
  }
  return n % 2 === 0 ? p[1] : p[2]
}

function paintSidingTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  fillBg(ctx, w, h, '#252336')
  const ph = h / 16
  speckle(16, (i) => {
    for (const [col, oy, sh] of [
      [pickShade(i, ['#302c44', '#29263c', '#242134']), i * ph, ph - 2],
      ['rgba(216, 208, 232, 0.08)', i * ph + 1, 2],
      ['#12101d', (i + 1) * ph - 3, 3],
    ] as const) {
      ctx.fillStyle = col
      ctx.fillRect(0, oy, w, sh)
    }
  })
  ctx.fillStyle = 'rgba(10, 8, 18, 0.14)'
  for (let x = 18; x < w; x += 36) {
    ctx.fillRect(x, 0, 5, h)
  }
}

function paintRoofTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  fillBg(ctx, w, h, '#16142c')
  const [rh, rw] = [h / 10, w / 8]
  for (let r = 0; r <= 10; r++) {
    const off = (r % 2) * (rw * 0.5)
    for (let c = -1; c <= 9; c++) {
      const [cx, cy] = [c * rw + off, r * rh]
      ctx.fillStyle = pickShade(r + c, ['#2b2654', '#211d42', '#1a1736'])
      ctx.beginPath()
      ctx.arc(cx, cy, rw * 0.54, 0, Math.PI)
      ctx.lineTo(cx - rw * 0.54, cy - rh * 0.5)
      ctx.lineTo(cx + rw * 0.54, cy - rh * 0.5)
      ctx.closePath()
      ctx.fill()
      strokeArc(ctx, [cx, cy, rw * 0.52, 0.15, Math.PI - 0.15], 'rgba(165, 180, 252, 0.24)', 1.4)
    }
  }
}

function paintBrickTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  fillBg(ctx, w, h, '#1f191d')
  const [rh, rw] = [h / 12, w / 4]
  for (let r = 0; r < 12; r++) {
    const off = (r % 2) * (rw * 0.5)
    for (let c = -1; c <= 4; c++) {
      ctx.fillStyle = pickShade(r + c, ['#5c3335', '#4d2b2e', '#3d2226'])
      ctx.fillRect(c * rw + off + 2, r * rh + 2, rw - 4, rh - 4)
    }
  }
}

function paintStainedGlassTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  radGrad(
    ctx,
    [w * 0.5, h * 0.58, 8, w * 0.65, 0],
    '0:#fffbeb|0.38:#fde047|0.76:#f59e0b|1:#78350f',
    false,
  )
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(38, 16, 36, 0.5)'
  for (const [sx, cx, ex] of [
    [0, 0.28, 0.1],
    [w, 0.72, 0.9],
  ] as const) {
    ctx.beginPath()
    ctx.moveTo(sx, 0)
    ctx.quadraticCurveTo(w * cx, h * 0.35, w * ex, h)
    ctx.lineTo(sx, h)
    ctx.closePath()
    ctx.fill()
  }
  ctx.strokeStyle = '#18142b'
  ctx.lineWidth = 6
  ctx.strokeRect(4, 4, w - 8, h - 8)
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(w * 0.5, 0)
  ctx.lineTo(w * 0.5, h)
  ctx.moveTo(0, h * 0.44)
  ctx.lineTo(w, h * 0.44)
  ctx.moveTo(8, h * 0.44)
  ctx.quadraticCurveTo(w * 0.14, h * 0.1, w * 0.5, 10)
  ctx.quadraticCurveTo(w * 0.86, h * 0.1, w - 8, h * 0.44)
  ctx.stroke()
  ctx.fillStyle = '#e11d48'
  fillDot(ctx, w * 0.5, h * 0.24, 13)
  ctx.stroke()
}

function paintWardRuneTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h)
  const [cx, cy] = [w / 2, h / 2]
  strokeArc(ctx, [cx, cy, w * 0.45], 'rgba(255, 255, 255, 0.9)', 5)
  ctx.setLineDash([12, 8])
  strokeArc(ctx, [cx, cy, w * 0.39], undefined, 2.5)
  ctx.setLineDash([])
  speckle(16, (i) => {
    const [a, r1] = [(i / 16) * Math.PI * 2, w * (i % 4 === 0 ? 0.34 : 0.41)]
    strokeSeg(ctx, [
      cx + Math.cos(a) * r1,
      cy + Math.sin(a) * r1,
      cx + Math.cos(a) * w * 0.46,
      cy + Math.sin(a) * w * 0.46,
    ])
  })
}

export function buildHouseTextures(): HouseTextureSet {
  return Object.fromEntries(
    (
      [
        ['sidingTex', paintSidingTexture, 256, 2, 2],
        ['roofTex', paintRoofTexture, 256, 3, 3],
        ['brickTex', paintBrickTexture, 128, 1, 3],
        ['stainedGlassTex', paintStainedGlassTexture, 128, 1, 1],
        ['wardRuneTex', paintWardRuneTexture, 256, 1, 1],
      ] as const
    ).map(([k, fn, size, rx, ry]) => [
      k,
      createProceduralTexture(fn, { size, repeatX: rx, repeatY: ry }),
    ]),
  ) as unknown as HouseTextureSet
}
