import type { CanvasTexture } from 'three'
import {
  dashedRing,
  dot,
  dotFill,
  drawTex,
  fillBox,
  fillLin,
  fillRad,
  lines,
  oval,
  paintLabel,
  pen,
  poly,
  radEach,
  ringPen,
  star4,
  strokeBox,
} from './canvasUtils.ts'

export const createArcaneFloorSigilTexture = (hexColor = '#fbbf24'): CanvasTexture =>
  drawTex(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256)
    const c = 128
    fillRad(
      ctx,
      [c, c, 40, 120],
      [0, 'rgba(255,255,255,0)', 0.75, 'rgba(255,255,255,0.12)', 1, 'rgba(255,255,255,0)'],
    )
    ctx.fillStyle = hexColor
    ringPen(ctx, [c, c, 114], hexColor, 4)
    ringPen(ctx, [c, c, 98], hexColor, 2)
    radEach(24, (_, i, cos, sin) => {
      const r0 = i % 3 === 0 ? 96 : 102
      ctx.lineWidth = i % 3 === 0 ? 3.5 : 1.5
      lines(ctx, [c + cos * r0, c + sin * r0, c + cos * 114, c + sin * 114])
    })
    radEach(4, (_, __, cos, sin) => dot(ctx, c + cos * 106, c + sin * 106, 5.5))
    ctx.lineWidth = 2.5
    dashedRing(ctx, [c, c, 76], [10, 8])
  })

function paintAmberAltarEmblem(ctx: CanvasRenderingContext2D): void {
  fillBox(ctx, [102, 46, 52, 24], '#92400e')
  pen(ctx, '#fbbf24', 5)
  ctx.beginPath()
  ctx.roundRect(74, 72, 108, 126, 28)
  ctx.fillStyle = 'rgba(120, 53, 15, 0.55)'
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#f59e0b'
  ctx.beginPath()
  ctx.moveTo(128, 88)
  ctx.quadraticCurveTo(162, 128, 154, 158)
  ctx.quadraticCurveTo(148, 184, 128, 184)
  ctx.quadraticCurveTo(108, 184, 102, 158)
  ctx.quadraticCurveTo(94, 128, 128, 88)
  ctx.fill()
  ctx.fillStyle = '#fef9c3'
  oval(ctx, [128, 152], [16, 22])
}

function paintMoonmintAltarEmblem(ctx: CanvasRenderingContext2D): void {
  fillBox(ctx, [108, 42, 40, 22], '#d97706')
  pen(ctx, '#5eead4', 5)
  ctx.fillStyle = 'rgba(13, 148, 136, 0.45)'
  ctx.beginPath()
  ctx.moveTo(110, 66)
  ctx.lineTo(146, 66)
  ctx.lineTo(146, 98)
  ctx.quadraticCurveTo(186, 126, 178, 166)
  ctx.quadraticCurveTo(172, 198, 128, 198)
  ctx.quadraticCurveTo(84, 198, 78, 166)
  ctx.quadraticCurveTo(70, 126, 110, 98)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#2dd4bf'
  ctx.beginPath()
  ctx.arc(128, 154, 38, 0.15, Math.PI - 0.15)
  ctx.closePath()
  ctx.fill()
  for (const b of [
    [114, 148, 8],
    [140, 134, 6],
    [128, 122, 4.5],
  ] as const) {
    dotFill(ctx, b, '#ccfbf1')
  }
}

function paintStarberryAltarEmblem(ctx: CanvasRenderingContext2D): void {
  pen(ctx, '#fda4af', 5, 'round')
  ctx.beginPath()
  ctx.moveTo(128, 124)
  ctx.bezierCurveTo(98, 102, 158, 78, 126, 48)
  ctx.stroke()
  pen(ctx, 'rgba(251, 113, 133, 0.65)', 3.5)
  ctx.beginPath()
  ctx.moveTo(108, 128)
  ctx.bezierCurveTo(86, 108, 114, 86, 98, 62)
  ctx.moveTo(148, 128)
  ctx.bezierCurveTo(170, 108, 142, 86, 158, 62)
  ctx.stroke()
  ctx.fillStyle = '#9f1239'
  pen(ctx, '#fb7185', 5)
  ctx.beginPath()
  ctx.arc(128, 138, 48, 0, Math.PI)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  fillBox(ctx, [114, 184, 28, 12], '#fbbf24')
  fillBox(ctx, [96, 194, 64, 10], '#fbbf24')
}

const ALTAR_SIGN_STYLES = {
  amber: ['#fbbf24', 'rgba(251, 191, 36, 0.34)', 'SOULFLAME', paintAmberAltarEmblem],
  moonmint: ['#2dd4bf', 'rgba(45, 212, 191, 0.34)', 'ECTO ELIXIR', paintMoonmintAltarEmblem],
  starberry: ['#fb7185', 'rgba(251, 113, 133, 0.34)', 'INCENSE', paintStarberryAltarEmblem],
} as const

export const createAltarSignTexture = (kind: 'amber' | 'moonmint' | 'starberry'): CanvasTexture =>
  drawTex(256, 256, (ctx) => {
    fillLin(ctx, [0, 0, 256, 256], [0, '#2a1a2e', 1, '#160d1c'])
    const [accent, glow, label, paint] = ALTAR_SIGN_STYLES[kind]
    fillRad(ctx, [128, 120, 12, 92], [0, glow, 1, 'rgba(0,0,0,0)'], [0, 0, 256, 256])
    strokeBox(ctx, [12, 12, 232, 232], accent, 7)
    strokeBox(ctx, [24, 24, 208, 208], 'rgba(254, 243, 199, 0.35)', 2.5)
    for (const rx of [34, 222]) {
      for (const ry of [34, 222]) {
        dotFill(ctx, [rx, ry, 5], '#fde68a')
      }
    }
    paint(ctx)
    paintLabel(ctx, label, [128, 224], { font: 'bold 22px Georgia, serif', color: '#fef3c7' })
  })

export const createTavernSignboardTexture = (): CanvasTexture =>
  drawTex(512, 256, (ctx) => {
    fillLin(ctx, [0, 0, 512, 256], [0, '#2a1a35', 0.5, '#1d1228', 1, '#140c1d'])
    for (let y = 14; y < 248; y += 22) {
      fillBox(ctx, [14, y, 484, 3], 'rgba(255,255,255,0.03)')
    }
    strokeBox(ctx, [14, 14, 484, 228], '#d97706', 8)
    strokeBox(ctx, [26, 26, 460, 204], 'rgba(253, 224, 71, 0.45)', 2.5)
    fillRad(
      ctx,
      [92, 128, 8, 68],
      [0, 'rgba(253,224,71,0.52)', 1, 'rgba(253,224,71,0)'],
      [24, 48, 136, 160],
    )
    dotFill(ctx, [92, 128, 36], '#fbbf24')
    dotFill(ctx, [105, 120, 30], '#1d1228')
    ctx.fillStyle = '#fef08a'
    poly(ctx, [86, 114, 98, 130, 86, 148, 74, 130])
    paintLabel(ctx, 'MOONBELL', [312, 102], { font: 'bold 42px Georgia, serif', color: '#fde68a' })
    paintLabel(ctx, '— MANOR —', [312, 158], { font: 'bold 28px Georgia, serif', color: '#5eead4' })
    paintLabel(ctx, 'Open Midnight Till Dawn', [312, 200], {
      font: 'italic 16px Georgia, serif',
      color: 'rgba(254, 243, 199, 0.65)',
    })
  })

export const createBellSonarTexture = (): CanvasTexture =>
  drawTex(512, 512, (ctx) => {
    ctx.clearRect(0, 0, 512, 512)
    const c = 256
    fillRad(
      ctx,
      [c, c, 160, 248],
      [
        0,
        'rgba(45,212,191,0)',
        0.55,
        'rgba(45,212,191,0.34)',
        0.82,
        'rgba(153,246,228,0.85)',
        0.95,
        'rgba(253,224,71,0.45)',
        1,
        'rgba(45,212,191,0)',
      ],
    )
    ringPen(ctx, [c, c, 232], '#99f6e4', 5)
    pen(ctx, 'rgba(253, 224, 71, 0.72)', 2.5)
    dashedRing(ctx, [c, c, 212], [14, 12])
    ctx.fillStyle = '#fef08a'
    radEach(12, (_, i, cos, sin) => dot(ctx, c + cos * 222, c + sin * 222, i % 3 === 0 ? 6 : 3.5))
  })

export const createShrineSealPlaqueTexture = (): CanvasTexture =>
  drawTex(256, 256, (ctx) => {
    const c = 128
    fillRad(ctx, [c, c, 16, 124], [0, '#2a2252', 1, '#120d26'], 122)
    ringPen(ctx, [c, c, 112], '#fef08a', 9)
    pen(ctx, '#93c5fd', 4)
    dashedRing(ctx, [c, c, 86], [12, 10])
    pen(ctx, '#bae6fd', 7, 'round')
    lines(ctx, [68, 68, 188, 188, 188, 68, 68, 188])
    ctx.fillStyle = '#fefce8'
    pen(ctx, '#fde047', 5)
    star4(ctx, [c, c], [94, 22], 'both')
  })
