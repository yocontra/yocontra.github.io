import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import type { FloorStyle } from '../../config/maps.ts'

export function createProceduralTexture(
  generator: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  size = 512,
  repeat: number | readonly [number, number] = 4,
  srgb = true,
): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    generator(ctx, size, size)
  }
  const [repeatX, repeatY] = typeof repeat === 'number' ? [repeat, repeat] : repeat
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(repeatX, repeatY)
  texture.generateMipmaps = true
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  if (srgb) {
    texture.colorSpace = SRGBColorSpace
  }
  texture.anisotropy = 8
  return texture
}

function paintSlateFloor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#182628'
  ctx.fillRect(0, 0, w, h)
  const rows = 4
  const cols = 4
  const cw = w / cols
  const rh = h / rows
  const shades = ['#283a3e', '#233338', '#2e4347', '#1f2e33']
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5)
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = shades[(r * 3 + c + 4) % shades.length]
      ctx.fillRect(c * cw + off + 4, r * rh + 4, cw - 8, rh - 8)
      ctx.fillStyle = 'rgba(45,212,191,0.06)'
      ctx.fillRect(c * cw + off + 4, r * rh + 4, cw - 8, 5)
    }
  }
}

function paintParquetFloor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#241514'
  ctx.fillRect(0, 0, w, h)
  const cells = 4
  const s = w / cells
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const horiz = (r + c) % 2 === 0
      const x = c * s
      const y = r * s
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = k % 2 === 0 ? '#472c26' : '#3a221f'
        if (horiz) {
          ctx.fillRect(x + 2, y + k * (s / 4) + 2, s - 4, s / 4 - 3)
        } else {
          ctx.fillRect(x + k * (s / 4) + 2, y + 2, s / 4 - 3, s - 4)
        }
      }
    }
  }
}

function paintCheckerFloor(ctx: CanvasRenderingContext2D, w: number): void {
  const n = 4
  const s = w / n
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#231d32' : '#3e354f'
      ctx.fillRect(c * s, r * s, s, s)
      ctx.strokeStyle = 'rgba(180, 130, 60, 0.16)'
      ctx.lineWidth = 3
      ctx.strokeRect(c * s + 2, r * s + 2, s - 4, s - 4)
    }
  }
}

function paintStarlightFloor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#181c3a'
  ctx.fillRect(0, 0, w, h)
  const n = 4
  const s = w / n
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#1d2247' : '#252b54'
      ctx.fillRect(c * s + 3, r * s + 3, s - 6, s - 6)
      ctx.strokeStyle = 'rgba(217, 150, 50, 0.25)'
      ctx.lineWidth = 2
      ctx.strokeRect(c * s + 8, r * s + 8, s - 16, s - 16)
    }
  }
}

function paintMahoganyFloor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#332127'
  ctx.fillRect(0, 0, w, h)
  const planks = 8
  const ph = h / planks
  const tones = ['#452d32', '#3a252b', '#4d3336', '#332026']
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = tones[i % tones.length]
    ctx.fillRect(0, i * ph + 2, w, ph - 4)
    const grad = ctx.createLinearGradient(0, i * ph, 0, (i + 1) * ph)
    grad.addColorStop(0, 'rgba(190,175,215,0.06)')
    grad.addColorStop(0.5, 'rgba(0,0,0,0)')
    grad.addColorStop(1, 'rgba(10,5,15,0.28)')
    ctx.fillStyle = grad
    ctx.fillRect(0, i * ph + 2, w, ph - 4)
    ctx.fillStyle = 'rgba(18, 9, 14, 0.28)'
    for (let g = 0; g < 14; g++) {
      const gy = i * ph + 4 + ((g * 9 + i * 5) % Math.max(8, ph - 8))
      ctx.fillRect(0, gy, w, 1.5)
    }
    ctx.fillStyle = '#180d14'
    ctx.fillRect(0, i * ph, w, 3)
    const jointX = ((i * 179 + 64) % (w - 80)) + 40
    ctx.fillRect(jointX, i * ph, 3, ph)
  }
}

/** Generates a tailored floor albedo + bump map pair for each of the 5 room styles. */
export function buildFloorTextures(style: FloorStyle): {
  albedo: CanvasTexture
  bump: CanvasTexture
} {
  const albedo = createProceduralTexture(
    (ctx, w, h) => {
      if (style === 'slate') {
        paintSlateFloor(ctx, w, h)
      } else if (style === 'parquet') {
        paintParquetFloor(ctx, w, h)
      } else if (style === 'checker') {
        paintCheckerFloor(ctx, w)
      } else if (style === 'starlight') {
        paintStarlightFloor(ctx, w, h)
      } else {
        paintMahoganyFloor(ctx, w, h)
      }
    },
    512,
    4,
  )

  const bump = createProceduralTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#b4b4b4'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#1c1c1c'
      if (style === 'mahogany') {
        const planks = 8
        const ph = h / planks
        for (let i = 0; i < planks; i++) {
          ctx.fillRect(0, i * ph, w, 4)
          const jointX = ((i * 179 + 64) % (w - 80)) + 40
          ctx.fillRect(jointX, i * ph, 4, ph)
        }
      } else {
        const n = 4
        const s = w / n
        for (let i = 0; i < n; i++) {
          ctx.fillRect(0, i * s, w, 5)
          ctx.fillRect(i * s, 0, 5, h)
        }
      }
    },
    512,
    4,
    false,
  )

  return { albedo, bump }
}
