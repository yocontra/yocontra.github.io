import { type CanvasTexture, ClampToEdgeWrapping, RepeatWrapping } from 'three'
import type { FloorStyle } from '../../config/maps.ts'
import {
  diamond,
  dotFill,
  drawTex,
  fillBox,
  fillLin,
  fillRad,
  folds,
  lines,
  oval,
  pen,
  poly,
  radEach,
  ring,
  ringPen,
  strokeBox,
  weaves,
} from './canvasUtils.ts'

export const createVelvetDraperyTexture = (baseHex = '#57122d'): CanvasTexture =>
  drawTex(
    256,
    256,
    (ctx) => {
      fillBox(ctx, [0, 0, 256, 256], baseHex)
      folds(
        ctx,
        [256, 256, 32],
        [0, 'rgba(10,4,12,0.45)', 0.45, 'rgba(255,195,210,0.12)', 1, 'rgba(10,4,12,0.45)'],
      )
      ctx.fillStyle = 'rgba(230, 176, 76, 0.16)'
      for (let y = 24; y < 210; y += 36) {
        for (let x = 16; x < 256; x += 32) {
          diamond(ctx, [x, y], [5, 8])
        }
      }
      fillBox(ctx, [0, 232, 256, 6], 'rgba(217, 150, 48, 0.85)')
      fillBox(ctx, [0, 244, 256, 3], 'rgba(217, 150, 48, 0.85)')
    },
    { wrapS: RepeatWrapping, wrapT: ClampToEdgeWrapping },
  )

export const createWovenRunnerTexture = (): CanvasTexture =>
  drawTex(256, 128, (ctx) => {
    fillBox(ctx, [0, 0, 256, 128], '#5c1830')
    weaves(ctx, [256, 128, 4], ['rgba(255,255,255,0.04)', 'rgba(0,0,0,0.12)'])
    strokeBox(ctx, [10, 10, 236, 108], '#ca8a04', 6)
    strokeBox(ctx, [20, 20, 216, 88], 'rgba(94, 234, 212, 0.35)', 3)
    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)'
    diamond(ctx, [128, 64], [20, 28])
  })

export const createVictorianDamaskTexture = (wallColor: string): CanvasTexture =>
  drawTex(
    512,
    512,
    (ctx) => {
      fillBox(ctx, [0, 0, 512, 512], wallColor)
      const shade = [0, 'rgba(8,5,18,0.42)', 0.5, 'rgba(8,5,18,0.26)', 1, 'rgba(8,5,18,0.42)']
      for (let x = 0; x < 512; x += 64) {
        fillLin(ctx, [x, 0, 30, 512], shade, true)
        fillBox(ctx, [x + 31, 0, 2, 512], 'rgba(217, 165, 88, 0.1)')
      }
      pen(ctx, 'rgba(217, 165, 88, 0.16)', 2)
      ctx.fillStyle = 'rgba(217, 165, 88, 0.08)'
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          const [cx, cy] = [col * 128 + (row % 2 === 0 ? 48 : 112), row * 128 + 64]
          ctx.beginPath()
          ctx.moveTo(cx, cy - 42)
          ctx.quadraticCurveTo(cx + 16, cy - 16, cx + 34, cy)
          ctx.quadraticCurveTo(cx + 16, cy + 16, cx, cy + 42)
          ctx.quadraticCurveTo(cx - 16, cy + 16, cx - 34, cy)
          ctx.quadraticCurveTo(cx - 16, cy - 16, cx, cy - 42)
          ctx.fill()
          ctx.stroke()
          ring(ctx, cx, cy, 10)
          poly(ctx, [cx, cy - 22, cx + 5, cy - 12, cx, cy - 8, cx - 5, cy - 12])
        }
      }
      fillLin(
        ctx,
        [0, 0, 512, 512],
        [
          0,
          'rgba(6,4,14,0.42)',
          0.18,
          'rgba(0,0,0,0)',
          0.84,
          'rgba(0,0,0,0)',
          1,
          'rgba(6,4,14,0.35)',
        ],
      )
    },
    { wrapS: RepeatWrapping, wrapT: RepeatWrapping, repeat: [3, 1] },
  )

export const createOrnateManorRugTexture = (rugColor: string, borderColor: string): CanvasTexture =>
  drawTex(512, 512, (ctx) => {
    fillBox(ctx, [0, 0, 512, 512], rugColor)
    weaves(ctx, [512, 512, 4], ['rgba(255,255,255,0.035)', 'rgba(0,0,0,0.08)'])
    strokeBox(ctx, [24, 24, 464, 464], borderColor, 28)
    strokeBox(ctx, [44, 44, 424, 424], '#ca8a04', 4)
    strokeBox(ctx, [66, 66, 380, 380], '#ca8a04', 4)
    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)'
    for (let i = 55; i <= 456; i += 24) {
      for (const pt of [
        [i, 55],
        [i, 457],
        [55, i],
        [457, i],
      ] as const) {
        diamond(ctx, pt, 5)
      }
    }
    strokeBox(ctx, [82, 82, 348, 348], 'rgba(45, 212, 191, 0.34)', 6)
    for (const rx of [112, 400]) {
      for (const ry of [112, 400]) {
        ringPen(ctx, [rx, ry, 20], 'rgba(217, 150, 48, 0.55)', 2.5)
        dotFill(ctx, [rx, ry, 10], 'rgba(45, 212, 191, 0.25)')
      }
    }
    const c = 256
    fillRad(
      ctx,
      [c, c, 12, 118],
      [0, 'rgba(217,150,48,0.32)', 0.65, 'rgba(124,58,237,0.22)', 1, 'rgba(0,0,0,0)'],
    )
    pen(ctx, '#ca8a04', 3.5)
    ctx.fillStyle = 'rgba(180, 110, 30, 0.16)'
    const starPts: number[] = []
    radEach(16, (_, i, cos, sin) =>
      starPts.push(c + cos * (i % 2 === 0 ? 104 : 58), c + sin * (i % 2 === 0 ? 104 : 58)),
    )
    poly(ctx, starPts, 'both')
    ringPen(ctx, [c, c, 42], 'rgba(94, 234, 212, 0.55)', 3)
    dotFill(ctx, [c, c, 18], '#fbbf24')
    dotFill(ctx, [c + 8, c - 4, 15], rugColor)
  })

export const createCarvedMahoganyWoodTexture = (
  baseHex = '#3d221c',
  grainHex = '#24120f',
): CanvasTexture =>
  drawTex(
    512,
    512,
    (ctx) => {
      fillLin(ctx, [0, 0, 512, 512], [0, baseHex, 0.5, '#4b2a22', 1, '#311a15'])
      for (let y = 0; y < 512; y += 3) {
        const w = Math.sin(y * 0.06) * 0.5 + 0.5
        fillBox(
          ctx,
          [0, y, 512, 2],
          y % 6 === 0 ? `rgba(22,10,8,${0.18 + w * 0.16})` : `rgba(180,118,88,${0.04 + w * 0.05})`,
        )
      }
      pen(ctx, grainHex, 2.5)
      ctx.globalAlpha = 0.24
      for (let k = 0; k < 6; k++) {
        const [kx, ky] = [(k * 97 + 50) % 480, (k * 131 + 40) % 480]
        for (let r = 12; r <= 48; r += 12) {
          oval(ctx, [kx, ky], [r * 2.2, r * 0.55], { rot: 0.06, stroke: true })
        }
      }
      ctx.globalAlpha = 1
      strokeBox(ctx, [18, 18, 476, 476], 'rgba(14, 7, 6, 0.55)', 8)
      strokeBox(ctx, [26, 26, 460, 460], 'rgba(217, 158, 92, 0.22)', 2.5)
      strokeBox(ctx, [42, 42, 428, 428], 'rgba(14, 7, 6, 0.4)', 4)
    },
    { wrapS: RepeatWrapping, wrapT: RepeatWrapping },
  )

export const createMahoganyWoodBumpTexture = (): CanvasTexture =>
  drawTex(
    256,
    256,
    (ctx) => {
      fillBox(ctx, [0, 0, 256, 256], '#909090')
      for (let y = 0; y < 256; y += 3) {
        fillBox(ctx, [0, y, 256, 1.5], y % 6 === 0 ? '#686868' : '#a8a8a8')
      }
      strokeBox(ctx, [10, 10, 236, 236], '#303030', 6)
      strokeBox(ctx, [16, 16, 224, 224], '#d4d4d4', 3)
    },
    { wrapS: RepeatWrapping, wrapT: RepeatWrapping, srgb: false },
  )

export const createMarquetryTabletopTexture = (): CanvasTexture =>
  drawTex(256, 256, (ctx) => {
    const c = 128
    fillRad(ctx, [c, c, 12, 128], [0, '#5e3528', 0.75, '#47261d', 1, '#2b1611'], [0, 0, 256, 256])
    pen(ctx, 'rgba(20, 10, 8, 0.25)', 1.5)
    radEach(32, (_, __, cos, sin) => lines(ctx, [c, c, c + cos * 128, c + sin * 128]))
    ringPen(ctx, [c, c, 110], 'rgba(217, 154, 50, 0.65)', 3.5)
    ringPen(ctx, [c, c, 100], 'rgba(217, 154, 50, 0.65)', 1.5)
  })

function paintAshlarBlocks(
  size: number,
  drawBlock: (rect: readonly [number, number, number, number], idx: number) => void,
) {
  const [rh, cw] = [size / 6, size / 4]
  for (let r = 0; r < 6; r++) {
    const off = (r % 2) * (cw * 0.5)
    for (let c = -1; c <= 4; c++) {
      drawBlock([c * cw + off, r * rh, cw, rh], r * 3 + c + 6)
    }
  }
}

export const createCarvedRuneStoneTexture = (withRunes = true): CanvasTexture =>
  drawTex(
    512,
    512,
    (ctx) => {
      fillBox(ctx, [0, 0, 512, 512], '#1b1829')
      const shades = ['#3a3552', '#312c47', '#423c5c', '#2c2840']
      paintAshlarBlocks(512, ([bx, by, cw, rh], idx) => {
        const [x, y, w, h] = [bx + 4, by + 4, cw - 8, rh - 8]
        ctx.fillStyle = shades[idx % shades.length]
        ctx.beginPath()
        ctx.roundRect(x, y, w, h, 5)
        ctx.fill()
        fillBox(ctx, [x + 4, y + 2, w - 8, 4], 'rgba(216, 224, 255, 0.11)')
        fillBox(ctx, [x + 4, y + h - 5, w - 8, 4], 'rgba(10, 8, 18, 0.34)')
      })
      for (let i = 0; i < 420; i++) {
        fillBox(
          ctx,
          [(i * 73) % 512, (i * 139) % 512, 3, 3],
          i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(8,6,14,0.14)',
        )
      }
      if (withRunes) {
        pen(ctx, 'rgba(246, 218, 146, 0.58)', 3)
        lines(ctx, [0, 214, 512, 214, 0, 298, 512, 298])
        for (let x = 32; x < 512; x += 64) {
          pen(ctx, 'rgba(254, 240, 138, 0.72)', 2.4)
          diamond(ctx, [x, 256], [7, 24], true)
          ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)'
          ctx.beginPath()
          ctx.arc(x + 32, 256, 12, 0.5, Math.PI * 1.65)
          ctx.stroke()
        }
      } else {
        for (let i = 0; i < 28; i++) {
          dotFill(ctx, [(i * 97) % 512, (i * 151) % 512, 10 + (i % 14)], 'rgba(24, 118, 98, 0.2)')
        }
      }
    },
    { wrapS: RepeatWrapping, wrapT: RepeatWrapping },
  )

export const createCarvedStoneBumpTexture = (): CanvasTexture =>
  drawTex(
    256,
    256,
    (ctx) => {
      fillBox(ctx, [0, 0, 256, 256], '#222222')
      ctx.fillStyle = '#c8c8c8'
      paintAshlarBlocks(256, ([bx, by, cw, rh]) => ctx.fillRect(bx + 3, by + 3, cw - 6, rh - 6))
    },
    { wrapS: RepeatWrapping, wrapT: RepeatWrapping, srgb: false },
  )

export function drawStaggeredGrid(
  ctx: CanvasRenderingContext2D,
  [w, h]: readonly [number, number],
  opts: {
    bg: string
    cols: number
    rows: number
    inset: number
    shades: readonly string[]
    colMul?: number
    radius?: number
    highlight?: string
  },
): void {
  fillBox(ctx, [0, 0, w, h], opts.bg)
  const [cw, rh] = [w / opts.cols, h / opts.rows]
  for (let r = 0; r < opts.rows; r++) {
    const off = (r % 2) * (cw * 0.5)
    for (let c = -1; c <= opts.cols; c++) {
      const [x, y, bw, bh] = [
        c * cw + off + opts.inset,
        r * rh + opts.inset,
        cw - opts.inset * 2,
        rh - opts.inset * 2,
      ]
      const col = opts.shades[(r * (opts.colMul ?? 3) + c + opts.cols) % opts.shades.length]
      if (opts.radius) {
        ctx.fillStyle = col
        ctx.beginPath()
        ctx.roundRect(x, y, bw, bh, opts.radius)
        ctx.fill()
      } else {
        fillBox(ctx, [x, y, bw, bh], col)
      }
      if (opts.highlight) {
        const rad = opts.radius ?? 0
        fillBox(ctx, [x + rad * 0.5, y + (rad ? 2 : 0), bw - rad, 5], opts.highlight)
      }
    }
  }
}

function paintTiled(ctx: CanvasRenderingContext2D, w: number, star: boolean): void {
  if (star) {
    fillBox(ctx, [0, 0, w, w], '#181c3a')
  }
  const [s, pad, ins] = [w / 4, star ? 3 : 0, star ? 8 : 2]
  const pair = star ? ['#1d2247', '#252b54'] : ['#231d32', '#3e354f']
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      fillBox(ctx, [c * s + pad, r * s + pad, s - pad * 2, s - pad * 2], pair[(r + c) % 2])
      strokeBox(
        ctx,
        [c * s + ins, r * s + ins, s - ins * 2, s - ins * 2],
        star ? 'rgba(217,150,50,0.25)' : 'rgba(180,130,60,0.16)',
        star ? 2 : 3,
      )
    }
  }
}

function paintMahogany(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  fillBox(ctx, [0, 0, w, h], '#332127')
  const [ph, tones] = [h / 8, ['#452d32', '#3a252b', '#4d3336', '#332026']]
  for (let i = 0; i < 8; i++) {
    fillBox(ctx, [0, i * ph + 2, w, ph - 4], tones[i % 4])
    fillLin(
      ctx,
      [0, i * ph + 2, w, ph - 4],
      [0, 'rgba(190,175,215,0.06)', 0.5, 'rgba(0,0,0,0)', 1, 'rgba(10,5,15,0.28)'],
    )
    for (let g = 0; g < 14; g++) {
      fillBox(
        ctx,
        [0, i * ph + 4 + ((g * 9 + i * 5) % Math.max(8, ph - 8)), w, 1.5],
        'rgba(18, 9, 14, 0.28)',
      )
    }
    fillBox(ctx, [0, i * ph, w, 3], '#180d14')
    fillBox(ctx, [((i * 179 + 64) % (w - 80)) + 40, i * ph, 3, ph], '#180d14')
  }
}

const FLOOR_PAINTERS: Record<
  FloorStyle,
  (ctx: CanvasRenderingContext2D, w: number, h: number) => void
> = {
  slate: (ctx, w, h) =>
    drawStaggeredGrid(ctx, [w, h], {
      bg: '#182628',
      cols: 4,
      rows: 4,
      inset: 4,
      shades: ['#283a3e', '#233338', '#2e4347', '#1f2e33'],
      highlight: 'rgba(45,212,191,0.06)',
    }),
  parquet: (ctx, w) => {
    fillBox(ctx, [0, 0, w, w], '#241514')
    const s = w / 4
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        for (let k = 0; k < 4; k++) {
          fillBox(
            ctx,
            (r + c) % 2 === 0
              ? [c * s + 2, r * s + k * (s / 4) + 2, s - 4, s / 4 - 3]
              : [c * s + k * (s / 4) + 2, r * s + 2, s / 4 - 3, s - 4],
            k % 2 === 0 ? '#472c26' : '#3a221f',
          )
        }
      }
    }
  },
  checker: (ctx, w) => paintTiled(ctx, w, false),
  starlight: (ctx, w) => paintTiled(ctx, w, true),
  mahogany: paintMahogany,
}

export function buildFloorTextures(style: FloorStyle): {
  albedo: CanvasTexture
  bump: CanvasTexture
} {
  const opts = { wrapS: RepeatWrapping, wrapT: RepeatWrapping, repeat: [4, 4] as const }
  const albedo = drawTex(512, 512, (ctx, w, h) => FLOOR_PAINTERS[style](ctx, w, h), opts)
  const bump = drawTex(
    512,
    512,
    (ctx, w, h) => {
      fillBox(ctx, [0, 0, w, h], '#b4b4b4')
      const mah = style === 'mahogany'
      const [n, s] = [mah ? 8 : 4, h / (mah ? 8 : 4)]
      for (let i = 0; i < n; i++) {
        fillBox(ctx, [0, i * s, w, mah ? 4 : 5], '#1c1c1c')
        fillBox(
          ctx,
          [
            mah ? ((i * 179 + 64) % (w - 80)) + 40 : i * s,
            mah ? i * s : 0,
            mah ? 4 : 5,
            mah ? s : h,
          ],
          '#1c1c1c',
        )
      }
    },
    { ...opts, srgb: false },
  )
  return { albedo, bump }
}
