import {
  CanvasTexture,
  Color,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import type { HouseMapDef } from '../../types.ts'

export function createProceduralTexture(
  generator: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts: { size?: number; repeatX?: number; repeatY?: number; isColor?: boolean } = {},
): CanvasTexture {
  const { size = 512, repeatX = 6, repeatY = 6, isColor = true } = opts
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    generator(ctx, size, size)
  }
  const tex = new CanvasTexture(canvas)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  tex.generateMipmaps = true
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  if (isColor) {
    tex.colorSpace = SRGBColorSpace
  }
  return tex
}

function drawToroidal(
  dims: [number, number],
  pt: [number, number],
  margin: number,
  drawAt: (x: number, y: number) => void,
): void {
  const [w, h] = dims
  const [px, py] = pt
  const xs = [px]
  if (px < margin) {
    xs.push(px + w)
  }
  if (px > w - margin) {
    xs.push(px - w)
  }
  const ys = [py]
  if (py < margin) {
    ys.push(py + h)
  }
  if (py > h - margin) {
    ys.push(py - h)
  }
  for (const x of xs) {
    for (const y of ys) {
      drawAt(x, y)
    }
  }
}

function fillPeriodicGrassBase(
  ctx: CanvasRenderingContext2D,
  dims: [number, number],
  seed: number,
  palette: BiomePalette,
): void {
  const [w, h] = dims
  const baseCol = new Color(palette.grassBase)
  const lightCol = new Color(palette.grassLight)
  const darkCol = new Color(palette.grassDark)
  const img = ctx.createImageData(w, h)
  const data = img.data
  const twoPi = Math.PI * 2
  const p1 = (seed * 1.37) % twoPi
  const p2 = (seed * 2.91) % twoPi
  const p3 = (seed * 4.13) % twoPi

  for (let py = 0; py < h; py++) {
    const v = (py / h) * twoPi
    const sv1 = Math.sin(v + p1)
    const cv2 = Math.cos(v * 2 - p2)
    const sv3 = Math.sin(v * 3 + p3)
    for (let px = 0; px < w; px++) {
      const u = (px / w) * twoPi
      const n =
        Math.sin(u + p1) * cv2 * 0.34 +
        Math.cos(u * 2 - v + p2) * 0.26 +
        Math.sin(u * 3 + v * 2 + p3) * 0.18 +
        sv1 * Math.cos(u * 2 + p3) * 0.14 +
        sv3 * Math.sin(u * 4 - v * 3 + p1) * 0.08
      const t = Math.max(0, Math.min(1, 0.5 + n * 0.52))
      const fromCol = t < 0.5 ? darkCol : baseCol
      const toCol = t < 0.5 ? baseCol : lightCol
      const k = t < 0.5 ? t * 2 : (t - 0.5) * 2
      const r = fromCol.r + (toCol.r - fromCol.r) * k
      const g = fromCol.g + (toCol.g - fromCol.g) * k
      const b = fromCol.b + (toCol.b - fromCol.b) * k
      const grain = (Math.sin(px * 12.9898 + py * 78.233 + seed) * 43_758.5453) % 1
      const gShift = (Math.abs(grain) - 0.5) * 0.055
      const idx = (py * w + px) * 4
      data[idx] = Math.min(255, Math.max(0, Math.round((r + gShift) * 255)))
      data[idx + 1] = Math.min(255, Math.max(0, Math.round((g + gShift) * 255)))
      data[idx + 2] = Math.min(255, Math.max(0, Math.round((b + gShift) * 255)))
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
}

const BIOME_ACCENT_COLORS: Record<HouseMapDef['biome'], string> = {
  autumn: '#fb923c',
  winter: '#e0f2fe',
  crimson: '#fb7185',
  marsh: '#34d399',
  crypt: '#c4b5fd',
  moonlit: '#fde047',
}

function paintTurfAndAccents(
  ctx: CanvasRenderingContext2D,
  dims: [number, number],
  rng: () => number,
  opts: { biome: HouseMapDef['biome']; palette: BiomePalette },
): void {
  const { biome, palette } = opts
  const [w, h] = dims
  for (let i = 0; i < 42; i++) {
    const px = rng() * w
    const py = rng() * h
    const rad = 16 + rng() * 38
    const tone = i % 3 === 0 ? palette.grassLight : palette.grassDark
    drawToroidal(dims, [px, py], rad + 2, (dx, dy) => {
      const grad = ctx.createRadialGradient(dx, dy, 2, dx, dy, rad)
      grad.addColorStop(0, `${tone}55`)
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(dx, dy, rad, 0, Math.PI * 2)
      ctx.fill()
    })
  }

  for (let i = 0; i < 2800; i++) {
    const px = rng() * w
    const py = rng() * h
    const len = 2.5 + rng() * 4.5
    const tilt = (rng() - 0.5) * 2.4
    const pick = rng()
    let stroke = `${palette.grassHighlight}88`
    if (pick < 0.35) {
      stroke = `${palette.grassLight}99`
    } else if (pick < 0.72) {
      stroke = `${palette.grassDark}aa`
    }
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    drawToroidal(dims, [px, py], 8, (dx, dy) => {
      ctx.beginPath()
      ctx.moveTo(dx, dy)
      ctx.lineTo(dx + tilt, dy - len)
      ctx.stroke()
    })
  }

  const hiCol = new Color(palette.grassHighlight)
  ctx.strokeStyle = `#${hiCol.getHexString()}`
  ctx.globalAlpha = 0.42
  ctx.lineWidth = 1.35
  ctx.lineCap = 'round'
  for (let i = 0; i < 190; i++) {
    const px = rng() * w
    const py = rng() * h
    const hLen = 4.5 + rng() * 6
    drawToroidal(dims, [px, py], 12, (dx, dy) => {
      ctx.beginPath()
      ctx.moveTo(dx, dy)
      ctx.lineTo(dx - 3.4, dy - hLen * 0.85)
      ctx.moveTo(dx, dy)
      ctx.lineTo(dx + 0.4, dy - hLen)
      ctx.moveTo(dx, dy)
      ctx.lineTo(dx + 3.6, dy - hLen * 0.8)
      ctx.stroke()
    })
  }

  ctx.globalAlpha = 0.62
  const accentColor = BIOME_ACCENT_COLORS[biome]
  for (let i = 0; i < 56; i++) {
    const px = rng() * w
    const py = rng() * h
    const rot = rng() * Math.PI * 2
    const col = i % 3 === 0 ? accentColor : palette.grassHighlight
    drawToroidal(dims, [px, py], 10, (dx, dy) => {
      ctx.fillStyle = col
      ctx.save()
      ctx.translate(dx, dy)
      ctx.rotate(rot)
      if (biome === 'autumn' || biome === 'crimson') {
        ctx.beginPath()
        ctx.ellipse(0, 0, 4.2, 2.0, 0, 0, Math.PI * 2)
        ctx.fill()
      } else if (biome === 'winter') {
        ctx.beginPath()
        ctx.moveTo(0, -3.2)
        ctx.lineTo(2.2, 0)
        ctx.lineTo(0, 3.2)
        ctx.lineTo(-2.2, 0)
        ctx.closePath()
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.arc(-1.5, 0, 1.6, 0, Math.PI * 2)
        ctx.arc(1.5, 0, 1.6, 0, Math.PI * 2)
        ctx.arc(0, -1.6, 1.6, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    })
  }
  ctx.globalAlpha = 1
}

export function buildTerrainTextures(
  seed: number,
  biome: HouseMapDef['biome'],
  palette: BiomePalette,
): { grassTex: CanvasTexture; grassBump: CanvasTexture } {
  const rng = mulberry32(seed + 13)
  const grassTex = createProceduralTexture(
    (ctx, w, h) => {
      fillPeriodicGrassBase(ctx, [w, h], seed, palette)
      paintTurfAndAccents(ctx, [w, h], rng, { biome, palette })
    },
    { size: 512, repeatX: 7, repeatY: 7, isColor: true },
  )

  const bumpRng = mulberry32(seed + 19)
  const grassBump = createProceduralTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#808080'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 2400; i++) {
        const px = bumpRng() * w
        const py = bumpRng() * h
        const sz = 1.8 + bumpRng() * 2.8
        const v = 96 + Math.floor(bumpRng() * 72)
        ctx.fillStyle = `rgb(${v},${v},${v})`
        drawToroidal([w, h], [px, py], 6, (dx, dy) => {
          ctx.fillRect(dx, dy, sz, sz)
        })
      }
    },
    { size: 256, repeatX: 7, repeatY: 7, isColor: false },
  )
  return { grassTex, grassBump }
}

export function buildMoonTexture(): CanvasTexture {
  const rng = mulberry32(444)
  return createProceduralTexture(
    (ctx, w, h) => {
      const gr = ctx.createRadialGradient(w * 0.45, h * 0.42, 14, w * 0.5, h * 0.5, w * 0.55)
      gr.addColorStop(0, '#fffef5')
      gr.addColorStop(0.65, '#e8f1ff')
      gr.addColorStop(1, '#b8cae8')
      ctx.fillStyle = gr
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 10; i++) {
        const x = rng() * w
        const y = rng() * h
        const r = 18 + rng() * 34
        const mg = ctx.createRadialGradient(x, y, 2, x, y, r)
        mg.addColorStop(0, 'rgba(118, 145, 194, 0.34)')
        mg.addColorStop(1, 'rgba(118, 145, 194, 0)')
        ctx.fillStyle = mg
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
      for (let i = 0; i < 24; i++) {
        const x = rng() * w
        const y = rng() * h
        const r = Math.max(4, 5 + rng() * 14)
        ctx.fillStyle = `rgba(130, 154, 196, ${0.18 + rng() * 0.22})`
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.arc(x, y, r, Math.PI * 0.9, Math.PI * 1.85)
        ctx.stroke()
      }
    },
    { size: 256, repeatX: 1, repeatY: 1, isColor: true },
  )
}

export function buildSkyDomeTexture(palette: BiomePalette): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')
  if (ctx) {
    const gr = ctx.createLinearGradient(0, 0, 0, 256)
    gr.addColorStop(0, palette.skyTop)
    gr.addColorStop(0.42, palette.skyMid)
    gr.addColorStop(0.76, palette.skyHorizon)
    gr.addColorStop(1, palette.fogColor)
    ctx.fillStyle = gr
    ctx.fillRect(0, 0, 512, 256)

    const cloudRng = mulberry32(812)
    for (let i = 0; i < 18; i++) {
      const cx = cloudRng() * 512
      const cy = 62 + cloudRng() * 112
      const rx = 38 + cloudRng() * 76
      const ry = 8 + cloudRng() * 16
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx)
      cg.addColorStop(0, `${palette.moonHalo}34`)
      cg.addColorStop(0.55, `${palette.skyHorizon}22`)
      cg.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.save()
      ctx.translate(cx, cy)
      ctx.scale(1, ry / rx)
      ctx.fillStyle = cg
      ctx.beginPath()
      ctx.arc(0, 0, rx, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.55)' : 'rgba(224, 242, 254, 0.45)'
      const sz = 0.8 + cloudRng() * 1.4
      ctx.fillRect(cloudRng() * 512, cloudRng() * 140, sz, sz)
    }
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}
