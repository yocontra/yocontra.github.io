import type { CanvasTexture } from 'three'
import { createProceduralTexture } from './terrainTextures.ts'

export interface HouseTextureSet {
  sidingTex: CanvasTexture
  roofTex: CanvasTexture
  brickTex: CanvasTexture
  stainedGlassTex: CanvasTexture
  wardRuneTex: CanvasTexture
}

function pickSteppedShade(n: number, palette: [string, string, string]): string {
  if (n % 3 === 0) {
    return palette[0]
  }
  return n % 2 === 0 ? palette[1] : palette[2]
}

function paintSidingTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#252336'
  ctx.fillRect(0, 0, w, h)
  const planks = 16
  const ph = h / planks
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = pickSteppedShade(i, ['#302c44', '#29263c', '#242134'])
    ctx.fillRect(0, i * ph, w, ph - 2)
    ctx.fillStyle = 'rgba(216, 208, 232, 0.08)'
    ctx.fillRect(0, i * ph + 1, w, 2)
    ctx.fillStyle = '#12101d'
    ctx.fillRect(0, (i + 1) * ph - 3, w, 3)
  }
  for (let x = 18; x < w; x += 36) {
    ctx.fillStyle = 'rgba(10, 8, 18, 0.14)'
    ctx.fillRect(x, 0, 5, h)
  }
}

function paintRoofTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#16142c'
  ctx.fillRect(0, 0, w, h)
  const rows = 10
  const cols = 8
  const rh = h / rows
  const rw = w / cols
  for (let r = 0; r < rows + 1; r++) {
    const off = (r % 2) * (rw * 0.5)
    for (let c = -1; c <= cols + 1; c++) {
      const cx = c * rw + off
      const cy = r * rh
      ctx.fillStyle = pickSteppedShade(r + c, ['#2b2654', '#211d42', '#1a1736'])
      ctx.beginPath()
      ctx.arc(cx, cy, rw * 0.54, 0, Math.PI)
      ctx.lineTo(cx - rw * 0.54, cy - rh * 0.5)
      ctx.lineTo(cx + rw * 0.54, cy - rh * 0.5)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = 'rgba(165, 180, 252, 0.24)'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(cx, cy, rw * 0.52, 0.15, Math.PI - 0.15)
      ctx.stroke()
    }
  }
}

function paintBrickTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#1f191d'
  ctx.fillRect(0, 0, w, h)
  const rows = 12
  const cols = 4
  const rh = h / rows
  const rw = w / cols
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (rw * 0.5)
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = pickSteppedShade(r + c, ['#5c3335', '#4d2b2e', '#3d2226'])
      ctx.fillRect(c * rw + off + 2, r * rh + 2, rw - 4, rh - 4)
    }
  }
}

function paintStainedGlassTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const gr = ctx.createRadialGradient(w * 0.5, h * 0.58, 8, w * 0.5, h * 0.5, w * 0.65)
  gr.addColorStop(0, '#fffbeb')
  gr.addColorStop(0.38, '#fde047')
  gr.addColorStop(0.76, '#f59e0b')
  gr.addColorStop(1, '#78350f')
  ctx.fillStyle = gr
  ctx.fillRect(0, 0, w, h)

  ctx.fillStyle = 'rgba(38, 16, 36, 0.5)'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(w * 0.28, h * 0.35, w * 0.1, h)
  ctx.lineTo(0, h)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(w, 0)
  ctx.quadraticCurveTo(w * 0.72, h * 0.35, w * 0.9, h)
  ctx.lineTo(w, h)
  ctx.closePath()
  ctx.fill()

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
  ctx.beginPath()
  ctx.arc(w * 0.5, h * 0.24, 13, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
}

function paintWardRuneTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h)
  const cx = w / 2
  const cy = h / 2
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(cx, cy, w * 0.45, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 2.5
  ctx.setLineDash([12, 8])
  ctx.beginPath()
  ctx.arc(cx, cy, w * 0.39, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    const r1 = w * (i % 4 === 0 ? 0.34 : 0.41)
    const r2 = w * 0.46
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2)
    ctx.stroke()
  }
}

export function buildHouseTextures(): HouseTextureSet {
  return {
    sidingTex: createProceduralTexture(paintSidingTexture, { size: 256, repeatX: 2, repeatY: 2 }),
    roofTex: createProceduralTexture(paintRoofTexture, { size: 256, repeatX: 3, repeatY: 3 }),
    brickTex: createProceduralTexture(paintBrickTexture, { size: 128, repeatX: 1, repeatY: 3 }),
    stainedGlassTex: createProceduralTexture(paintStainedGlassTexture, {
      size: 128,
      repeatX: 1,
      repeatY: 1,
    }),
    wardRuneTex: createProceduralTexture(paintWardRuneTexture, {
      size: 256,
      repeatX: 1,
      repeatY: 1,
    }),
  }
}
