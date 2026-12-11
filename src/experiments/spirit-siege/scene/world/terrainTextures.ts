import {
  type CanvasTexture,
  Color,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
} from 'three'
import { createCanvasTexture } from '../../../shared/scene/meshParts.tsx'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import type { HouseMapDef } from '../../types.ts'
import { linGrad, radGrad, rects, speckle, strokeArc, strokeSeg } from '../assets/textures.ts'

const clampByte = (v: number) => Math.min(255, Math.max(0, Math.round(v)))

export function createProceduralTexture(
  generator: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts: { size?: number; repeatX?: number; repeatY?: number; isColor?: boolean } = {},
): CanvasTexture {
  const { size = 512, repeatX = 6, repeatY = 6, isColor = true } = opts
  const tex = createCanvasTexture(size, size, (ctx) => generator(ctx, size, size), {
    srgb: isColor,
  })
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  tex.generateMipmaps = true
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  return tex
}

const wrapAxis = (p: number, span: number, margin: number): number[] => {
  if (p < margin) {
    return [p, p + span]
  }
  return p > span - margin ? [p, p - span] : [p]
}

function drawToroidal(
  dims: [number, number],
  pt: [number, number],
  margin: number,
  drawAt: (x: number, y: number) => void,
): void {
  const [[w, h], [px, py]] = [dims, pt]
  for (const x of wrapAxis(px, w, margin)) {
    for (const y of wrapAxis(py, h, margin)) {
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
  const [baseCol, lightCol, darkCol] = [
    new Color(palette.grassBase),
    new Color(palette.grassLight),
    new Color(palette.grassDark),
  ]
  const img = ctx.createImageData(w, h)
  const data = img.data
  const twoPi = Math.PI * 2
  const [p1, p2, p3] = [(seed * 1.37) % twoPi, (seed * 2.91) % twoPi, (seed * 4.13) % twoPi]

  for (let py = 0; py < h; py++) {
    const v = (py / h) * twoPi
    const [sv1, cv2, sv3] = [Math.sin(v + p1), Math.cos(v * 2 - p2), Math.sin(v * 3 + p3)]
    for (let px = 0; px < w; px++) {
      const u = (px / w) * twoPi
      const n =
        Math.sin(u + p1) * cv2 * 0.34 +
        Math.cos(u * 2 - v + p2) * 0.26 +
        Math.sin(u * 3 + v * 2 + p3) * 0.18 +
        sv1 * Math.cos(u * 2 + p3) * 0.14 +
        sv3 * Math.sin(u * 4 - v * 3 + p1) * 0.08
      const t = Math.max(0, Math.min(1, 0.5 + n * 0.52))
      const [fromCol, toCol, k] =
        t < 0.5 ? [darkCol, baseCol, t * 2] : [baseCol, lightCol, (t - 0.5) * 2]
      const gShift =
        (Math.abs((Math.sin(px * 12.9898 + py * 78.233 + seed) * 43_758.5453) % 1) - 0.5) * 0.055
      const idx = (py * w + px) * 4
      data[idx] = clampByte((fromCol.r + (toCol.r - fromCol.r) * k + gShift) * 255)
      data[idx + 1] = clampByte((fromCol.g + (toCol.g - fromCol.g) * k + gShift) * 255)
      data[idx + 2] = clampByte((fromCol.b + (toCol.b - fromCol.b) * k + gShift) * 255)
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
  const [{ biome, palette }, [w, h]] = [opts, dims]
  speckle(42, (i) => {
    const [px, py, rad] = [rng() * w, rng() * h, 16 + rng() * 38]
    const tone = i % 3 === 0 ? palette.grassLight : palette.grassDark
    drawToroidal(dims, [px, py], rad + 2, (dx, dy) =>
      radGrad(ctx, [dx, dy, 2, rad, rad], `0:${tone}55|1:rgba(0, 0, 0, 0)`),
    )
  })
  speckle(2800, () => {
    const [px, py, len, tilt, pick] = [
      rng() * w,
      rng() * h,
      2.5 + rng() * 4.5,
      (rng() - 0.5) * 2.4,
      rng(),
    ]
    let stroke = `${palette.grassHighlight}88`
    if (pick < 0.35) {
      stroke = `${palette.grassLight}99`
    } else if (pick < 0.72) {
      stroke = `${palette.grassDark}aa`
    }
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    drawToroidal(dims, [px, py], 8, (dx, dy) => strokeSeg(ctx, [dx, dy, dx + tilt, dy - len]))
  })
  ctx.strokeStyle = `#${new Color(palette.grassHighlight).getHexString()}`
  ctx.globalAlpha = 0.42
  ctx.lineWidth = 1.35
  ctx.lineCap = 'round'
  speckle(190, () => {
    const [px, py, hLen] = [rng() * w, rng() * h, 4.5 + rng() * 6]
    drawToroidal(dims, [px, py], 12, (dx, dy) => {
      ctx.beginPath()
      for (const [ox, my] of [
        [-3.4, 0.85],
        [0.4, 1],
        [3.6, 0.8],
      ]) {
        ctx.moveTo(dx, dy)
        ctx.lineTo(dx + ox, dy - hLen * my)
      }
      ctx.stroke()
    })
  })
  ctx.globalAlpha = 0.62
  const accentColor = BIOME_ACCENT_COLORS[biome]
  speckle(56, (i) => {
    const [px, py, rot, col] = [
      rng() * w,
      rng() * h,
      rng() * Math.PI * 2,
      i % 3 === 0 ? accentColor : palette.grassHighlight,
    ]
    drawToroidal(dims, [px, py], 10, (dx, dy) => {
      ctx.fillStyle = col
      ctx.save()
      ctx.translate(dx, dy)
      ctx.rotate(rot)
      ctx.beginPath()
      if (biome === 'autumn' || biome === 'crimson') {
        ctx.ellipse(0, 0, 4.2, 2.0, 0, 0, Math.PI * 2)
      } else if (biome === 'winter') {
        ctx.moveTo(0, -3.2)
        ctx.lineTo(2.2, 0)
        ctx.lineTo(0, 3.2)
        ctx.lineTo(-2.2, 0)
        ctx.closePath()
      } else {
        for (const [ax, ay] of [
          [-1.5, 0],
          [1.5, 0],
          [0, -1.6],
        ]) {
          ctx.arc(ax, ay, 1.6, 0, Math.PI * 2)
        }
      }
      ctx.fill()
      ctx.restore()
    })
  })
  ctx.globalAlpha = 1
}

export function buildTerrainTextures(
  seed: number,
  biome: HouseMapDef['biome'],
  palette: BiomePalette,
): { grassTex: CanvasTexture; grassBump: CanvasTexture } {
  const [rng, bumpRng] = [mulberry32(seed + 13), mulberry32(seed + 19)]
  const grassTex = createProceduralTexture(
    (ctx, w, h) => {
      fillPeriodicGrassBase(ctx, [w, h], seed, palette)
      paintTurfAndAccents(ctx, [w, h], rng, { biome, palette })
    },
    { size: 512, repeatX: 7, repeatY: 7, isColor: true },
  )
  const grassBump = createProceduralTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#808080'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 2400; i++) {
        const [px, py, sz, v] = [
          bumpRng() * w,
          bumpRng() * h,
          1.8 + bumpRng() * 2.8,
          96 + Math.floor(bumpRng() * 72),
        ]
        ctx.fillStyle = `rgb(${v},${v},${v})`
        drawToroidal([w, h], [px, py], 6, (dx, dy) => ctx.fillRect(dx, dy, sz, sz))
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
      radGrad(ctx, [w * 0.45, h * 0.42, 14, w * 0.55, w], '0:#fffef5|0.65:#e8f1ff|1:#b8cae8')
      for (let i = 0; i < 10; i++) {
        const mr = 18 + rng() * 34
        radGrad(
          ctx,
          [rng() * w, rng() * h, 2, mr, mr],
          '0:rgba(118, 145, 194, 0.34)|1:rgba(118, 145, 194, 0)',
        )
      }
      for (let i = 0; i < 24; i++) {
        const [x, y, r] = [rng() * w, rng() * h, Math.max(4, 5 + rng() * 14)]
        ctx.fillStyle = `rgba(130, 154, 196, ${0.18 + rng() * 0.22})`
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
        strokeArc(ctx, [x, y, r, Math.PI * 0.9, Math.PI * 1.85], 'rgba(255, 255, 255, 0.35)', 1.4)
      }
    },
    { size: 256, repeatX: 1, repeatY: 1, isColor: true },
  )
}

export function buildSkyDomeTexture(palette: BiomePalette): CanvasTexture {
  return createCanvasTexture(512, 256, (ctx) => {
    linGrad(
      ctx,
      [0, 0, 0, 256],
      `0:${palette.skyTop}|0.42:${palette.skyMid}|0.76:${palette.skyHorizon}|1:${palette.fogColor}`,
      [0, 0, 512, 256],
    )
    const cloudRng = mulberry32(812)
    speckle(18, () => {
      const [cx, cy, rx, ry] = [
        cloudRng() * 512,
        62 + cloudRng() * 112,
        38 + cloudRng() * 76,
        8 + cloudRng() * 16,
      ]
      ctx.save()
      ctx.translate(cx, cy)
      ctx.scale(1, ry / rx)
      radGrad(ctx, [0, 0, 2, rx, rx], `0:${palette.moonHalo}34|1:rgba(0,0,0,0)`)
      ctx.restore()
    })
    rects(ctx, 140, (i) => {
      const sz = 0.8 + cloudRng() * 1.4
      return [
        i % 3 === 0 ? 'rgba(254, 240, 138, 0.55)' : 'rgba(224, 242, 254, 0.45)',
        cloudRng() * 512,
        cloudRng() * 140,
        sz,
        sz,
      ]
    })
  })
}
