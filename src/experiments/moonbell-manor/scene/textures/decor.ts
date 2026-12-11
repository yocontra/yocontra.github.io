import { type CanvasTexture, RepeatWrapping } from 'three'
import {
  dotFill,
  drawTex,
  fillBox,
  fillLin,
  fillRad,
  lines,
  oval,
  pen,
  poly,
  radEach,
  ring,
  ringPen,
  strokeBox,
} from './canvasUtils.ts'

export const createPaintedClockFaceTexture = (): CanvasTexture =>
  drawTex(256, 256, (ctx) => {
    const c = 128
    fillRad(ctx, [c, c, 18, 124], [0, '#ddd2be', 0.82, '#bfb095', 1, '#8c7a60'], [0, 0, 256, 256])
    ringPen(ctx, [c, c, 112], '#3b2416', 5)
    ringPen(ctx, [c, c, 88], '#3b2416', 2)
    ctx.strokeStyle = '#1e1410'
    radEach(
      12,
      (_, i, cos, sin) => {
        const r0 = i % 3 === 0 ? 84 : 92
        ctx.lineWidth = i % 3 === 0 ? 6 : 3
        lines(ctx, [c + cos * r0, c + sin * r0, c + cos * 108, c + sin * 108])
      },
      -Math.PI / 2,
    )
    pen(ctx, '#140e12', 7, 'round')
    lines(ctx, [c, c, c - 12, c - 58])
    ctx.lineWidth = 4.5
    lines(ctx, [c, c, c - 32, c - 78])
    dotFill(ctx, [c, c, 8], '#b45309')
  })

export const createCompassRoseTexture = (): CanvasTexture =>
  drawTex(256, 256, (ctx) => {
    const c = 128
    fillBox(ctx, [0, 0, 256, 256], '#d5c7ab')
    ringPen(ctx, [c, c, 114], '#4a2f1a', 4)
    radEach(8, (a, i, cos, sin) => {
      const r = i % 2 === 0 ? 96 : 62
      let col = '#7c5938'
      if (i === 6) {
        col = '#dc2626'
      } else if (i % 2 === 0) {
        col = '#271b16'
      }
      ctx.fillStyle = col
      poly(ctx, [
        c,
        c,
        c + Math.cos(a - 0.18) * 20,
        c + Math.sin(a - 0.18) * 20,
        c + cos * r,
        c + sin * r,
        c + Math.cos(a + 0.18) * 20,
        c + Math.sin(a + 0.18) * 20,
      ])
    })
    dotFill(ctx, [c, c, 10], '#d97706')
  })

export const createLaceDoilyTexture = (): CanvasTexture =>
  drawTex(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256)
    const c = 128
    fillRad(
      ctx,
      [c, c, 10, 112],
      [0, 'rgba(196,184,165,0.92)', 0.76, 'rgba(176,163,144,0.85)', 1, 'rgba(166,152,134,0)'],
      108,
    )
    pen(ctx, 'rgba(220, 210, 192, 0.85)', 3)
    radEach(16, (_, __, cos, sin) => {
      ring(ctx, c + cos * 98, c + sin * 98, 16)
      lines(ctx, [c + cos * 40, c + sin * 40, c + cos * 86, c + sin * 86])
    })
    ring(ctx, c, c, 62)
  })

export const createSpellbookPageTexture = (): CanvasTexture =>
  drawTex(256, 160, (ctx) => {
    fillBox(ctx, [0, 0, 256, 160], '#d4c8b0')
    fillLin(
      ctx,
      [116, 0, 24, 160],
      [0, 'rgba(40,25,18,0)', 0.5, 'rgba(30,18,12,0.55)', 1, 'rgba(40,25,18,0)'],
      true,
    )
    for (let y = 26; y <= 132; y += 16) {
      fillBox(ctx, [22, y, 76 - ((y * 7) % 22), 4], '#4a3556')
    }
    ringPen(ctx, [190, 80, 40], '#7c3aed', 3)
    poly(ctx, [190, 44, 220, 100, 160, 100], 'stroke')
  })

export const createAlcoveTapestryTexture = (): CanvasTexture =>
  drawTex(256, 256, (ctx) => {
    fillRad(ctx, [128, 120, 16, 150], [0, '#2b1b4a', 1, '#120a24'], [0, 0, 256, 256])
    strokeBox(ctx, [14, 14, 228, 228], 'rgba(251, 191, 36, 0.45)', 4)
    ringPen(ctx, [128, 128, 74], 'rgba(94, 234, 212, 0.35)', 2)
    radEach(8, (_, i, cos, sin) =>
      dotFill(ctx, [128 + cos * 74, 128 + sin * 74, i % 2 === 0 ? 4.5 : 3], '#fde68a'),
    )
  })

const SPINE_COLORS = [
  '#7f1d1d',
  '#1e3a8a',
  '#065f46',
  '#581c87',
  '#92400e',
  '#4c1d3d',
  '#115e59',
  '#312e81',
]

export const createBookSpinesTexture = (): CanvasTexture =>
  drawTex(
    512,
    192,
    (ctx) => {
      fillBox(ctx, [0, 0, 512, 192], '#180d12')
      let x = 4
      let idx = 0
      while (x < 504) {
        const [bw, bh] = [20 + ((idx * 11) % 16), 140 + ((idx * 17) % 38)]
        const y = 188 - bh
        fillBox(ctx, [x, y, bw - 2, bh], SPINE_COLORS[idx % SPINE_COLORS.length])
        fillLin(
          ctx,
          [x, y, bw - 2, bh],
          [0, 'rgba(0,0,0,0.42)', 0.35, 'rgba(255,255,255,0.14)', 1, 'rgba(0,0,0,0.45)'],
          true,
        )
        for (const [ry, rh] of [
          [y + 18, 4],
          [y + 28, 2],
          [168, 4],
        ] as const) {
          fillBox(ctx, [x + 2, ry, bw - 6, rh], '#d99a32')
        }
        fillBox(ctx, [x + 4, y + 46, bw - 10, 26], 'rgba(254, 243, 199, 0.55)')
        x += bw
        idx++
      }
    },
    { wrapS: RepeatWrapping },
  )

export const createSteamerTrunkTexture = (): CanvasTexture =>
  drawTex(256, 256, (ctx) => {
    fillBox(ctx, [0, 0, 256, 256], '#4a251d')
    for (let y = 0; y < 256; y += 64) {
      fillBox(ctx, [0, y, 256, 12], '#331914')
      for (let x = 14; x < 256; x += 36) {
        dotFill(ctx, [x, y + 6, 3.5], '#d99a32')
      }
    }
    ctx.save()
    ctx.translate(78, 124)
    ctx.rotate(-0.18)
    ctx.fillStyle = '#115e59'
    pen(ctx, '#fde68a', 2.5)
    oval(ctx, [0, 0], [34, 22], { fill: true, stroke: true })
    ctx.restore()
    ctx.save()
    ctx.translate(184, 152)
    ctx.rotate(0.22)
    fillBox(ctx, [-26, -18, 52, 36], '#881337')
    strokeBox(ctx, [-26, -18, 52, 36], '#fbbf24', 2.5)
    ctx.restore()
  })
