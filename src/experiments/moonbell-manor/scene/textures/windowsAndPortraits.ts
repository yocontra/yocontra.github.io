import type { CanvasTexture } from 'three'
import {
  dot,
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

export function createHauntedPortraitTexture(variant: 'lord' | 'lady'): CanvasTexture {
  const isLord = variant === 'lord'
  return drawTex(256, 320, (ctx) => {
    fillRad(
      ctx,
      [128, 145, 20, 180],
      [0, isLord ? '#362d54' : '#4a2342', 1, '#120d1d'],
      [0, 0, 256, 320],
    )
    pen(ctx, 'rgba(180, 130, 58, 0.55)', 6)
    oval(ctx, [128, 160], [102, 132], { stroke: true })
    ctx.fillStyle = isLord ? '#1c152e' : '#301129'
    oval(ctx, [128, 286], [86, 76], { start: Math.PI, end: Math.PI * 2 })
    ctx.fillStyle = '#c4b8a8'
    poly(ctx, [108, 224, 128, 260, 148, 224])
    ctx.fillStyle = isLord ? '#a7b0c2' : '#bfa7c4'
    oval(ctx, [128, 152], [40, 52])
    if (isLord) {
      fillBox(ctx, [72, 96, 112, 12], '#140f21')
      fillBox(ctx, [92, 42, 72, 58], '#140f21')
      pen(ctx, '#d8dee9', 6)
      ctx.beginPath()
      ctx.moveTo(102, 174)
      ctx.quadraticCurveTo(128, 162, 154, 174)
      ctx.stroke()
    } else {
      ctx.fillStyle = '#240c21'
      ctx.beginPath()
      ctx.arc(128, 116, 46, Math.PI, Math.PI * 2)
      ctx.fill()
      dot(ctx, 128, 86, 22)
    }
    const eyeCol = isLord ? '#fbbf24' : '#5eead4'
    dotFill(ctx, [114, 146, 4.5], eyeCol)
    dotFill(ctx, [142, 146, 4.5], eyeCol)
    fillRad(
      ctx,
      [128, 146, 4, 36],
      [0, isLord ? 'rgba(251,191,36,0.25)' : 'rgba(94,234,212,0.25)', 1, 'rgba(0,0,0,0)'],
      [88, 110, 80, 72],
    )
    pen(ctx, 'rgba(217, 150, 48, 0.55)', 2.5)
    for (const [cx, cy, sx, sy] of [
      [14, 14, 1, 1],
      [242, 14, -1, 1],
      [14, 306, 1, -1],
      [242, 306, -1, -1],
    ]) {
      ctx.beginPath()
      ctx.moveTo(cx, cy + sy * 24)
      ctx.quadraticCurveTo(cx, cy, cx + sx * 24, cy)
      ctx.stroke()
      ring(ctx, cx + sx * 8, cy + sy * 8, 3)
    }
  })
}

const JEWELS: readonly [string, string][] = [
  ['#a855f7', '#4c1d95'],
  ['#2dd4bf', '#115e59'],
  ['#fbbf24', '#92400e'],
  ['#fb7185', '#881337'],
]

export const createGothicRoseWindowTexture = (): CanvasTexture =>
  drawTex(512, 512, (ctx) => {
    const c = 256
    fillBox(ctx, [0, 0, 512, 512], '#110c1e')
    radEach(12, (a0, i) => {
      const mid = ((i + 0.5) / 12) * Math.PI * 2
      const [bright, deep] = JEWELS[i % JEWELS.length]
      const [mx, my] = [c + Math.cos(mid) * 140, c + Math.sin(mid) * 140]
      const grad = ctx.createRadialGradient(mx, my, 14, mx, my, 110)
      grad.addColorStop(0, bright)
      grad.addColorStop(1, deep)
      ctx.beginPath()
      ctx.moveTo(c, c)
      ctx.arc(c, c, 236, a0, ((i + 1) / 12) * Math.PI * 2)
      ctx.closePath()
      ctx.fillStyle = grad
      ctx.fill()
      pen(ctx, '#130e20', 7)
      dotFill(ctx, [c + Math.cos(mid) * 194, c + Math.sin(mid) * 194, 22], JEWELS[(i + 2) % 4][0])
      ctx.stroke()
      ctx.lineWidth = 8
      lines(ctx, [c, c, c + Math.cos(a0) * 240, c + Math.sin(a0) * 240])
    })
    ringPen(ctx, [c, c, 152], '#130e20', 12)
    fillRad(ctx, [c, c, 10, 82], [0, '#fef08a', 0.55, '#f59e0b', 1, '#78350f'], 78)
    ringPen(ctx, [c, c, 78], '#130e20', 10)
    dotFill(ctx, [c + 14, c - 8, 34], '#311a4f')
    dotFill(ctx, [c - 18, c + 8, 9], '#fef3c7')
    const sheen = ctx.createLinearGradient(60, 40, 420, 440)
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.22)')
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = sheen
    dot(ctx, c, c, 236)
  })

export const createGothicWindowPaneTexture = (): CanvasTexture =>
  drawTex(256, 256, (ctx) => {
    fillLin(ctx, [0, 0, 256, 256], [0, '#17254a', 0.45, '#2b477a', 0.85, '#466a9e', 1, '#263a63'])
    fillRad(
      ctx,
      [84, 68, 8, 128],
      [0, 'rgba(219,234,254,0.58)', 0.45, 'rgba(147,197,253,0.22)', 1, 'rgba(147,197,253,0)'],
      [0, 0, 256, 256],
    )
    ctx.fillStyle = 'rgba(15, 23, 52, 0.35)'
    for (const [cx, cy, rx, ry] of [
      [56, 178, 72, 22],
      [184, 146, 80, 20],
      [126, 214, 96, 24],
    ]) {
      oval(ctx, [cx, cy], [rx, ry])
    }
    for (const s of [
      [42, 34, 2],
      [168, 44, 2.4],
      [212, 76, 1.8],
      [128, 30, 1.6],
      [196, 110, 1.8],
      [48, 118, 1.6],
    ] as const) {
      dotFill(ctx, s, 'rgba(241, 245, 249, 0.85)')
    }
    pen(ctx, 'rgba(18, 14, 30, 0.62)', 3)
    for (let i = -256; i <= 512; i += 36) {
      lines(ctx, [i, 0, i + 256, 256, i + 256, 0, i, 256])
    }
    fillRad(
      ctx,
      [128, 128, 60, 165],
      [0, 'rgba(0,0,0,0)', 1, 'rgba(10,14,32,0.55)'],
      [0, 0, 256, 256],
    )
  })

export const createManorBannerTexture = (): CanvasTexture =>
  drawTex(192, 320, (ctx) => {
    fillLin(ctx, [0, 0, 192, 320], [0, '#781534', 0.55, '#590f28', 1, '#3b0a1b'])
    strokeBox(ctx, [12, 12, 168, 296], '#d97706', 4)
    strokeBox(ctx, [20, 20, 152, 280], 'rgba(251, 191, 36, 0.45)', 1.5)
    const [cx, cy] = [96, 128]
    dotFill(ctx, [cx, cy, 42], '#fbbf24')
    dotFill(ctx, [cx + 16, cy - 10, 36], '#590f28')
    pen(ctx, '#fde68a', 3)
    lines(ctx, [cx, cy + 44, cx, cy + 62])
    ctx.fillStyle = '#fef08a'
    pen(ctx, '#d97706', 3)
    poly(ctx, [cx, cy + 62, cx + 18, cy + 84, cx, cy + 110, cx - 18, cy + 84], 'both')
    for (let x = 16; x < 176; x += 10) {
      fillBox(ctx, [x, 294, 5, 22], '#d97706')
    }
  })

const CRATERS: readonly [number, number, number, string][] = [
  [212, 206, 36, 'rgba(100, 116, 165, 0.28)'],
  [294, 242, 42, 'rgba(100, 116, 165, 0.22)'],
  [234, 304, 30, 'rgba(100, 116, 165, 0.24)'],
  [318, 182, 20, 'rgba(100, 116, 165, 0.22)'],
  [186, 268, 22, 'rgba(100, 116, 165, 0.2)'],
  [272, 326, 16, 'rgba(100, 116, 165, 0.24)'],
]

export const createFullMoonTexture = (): CanvasTexture =>
  drawTex(512, 512, (ctx) => {
    ctx.clearRect(0, 0, 512, 512)
    const c = 256
    fillRad(
      ctx,
      [c, c, 110, 252],
      [0, 'rgba(224,242,254,0.55)', 0.45, 'rgba(147,197,253,0.22)', 1, 'rgba(147,197,253,0)'],
      [0, 0, 512, 512],
    )
    fillRad(ctx, [c - 28, c - 30, 18, 132], [0, '#fefce8', 0.65, '#e0f2fe', 1, '#93c5fd'], 128)
    ctx.save()
    ctx.beginPath()
    ctx.arc(c, c, 126, 0, Math.PI * 2)
    ctx.clip()
    pen(ctx, 'rgba(255, 255, 255, 0.3)', 2)
    for (const [mx, my, mr, col] of CRATERS) {
      dotFill(ctx, [mx, my, mr], col)
      ctx.beginPath()
      ctx.arc(mx - 2, my - 2, mr * 0.85, 0.6, 2.5)
      ctx.stroke()
    }
    ctx.restore()
  })
