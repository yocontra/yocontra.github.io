import type { CanvasTexture } from 'three'
import { enhanceCanvasTexture, makeCanvas } from './canvasUtils.ts'

/** Moody Victorian haunted oil-painting portrait texture for parlor walls. */
export function createHauntedPortraitTexture(variant: 'lord' | 'lady'): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 320)
  if (ctx) {
    const bg = ctx.createRadialGradient(128, 130, 20, 128, 160, 180)
    bg.addColorStop(0, variant === 'lord' ? '#362d54' : '#4a2342')
    bg.addColorStop(1, '#120d1d')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 256, 320)

    ctx.strokeStyle = 'rgba(180, 130, 58, 0.55)'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.ellipse(128, 160, 102, 132, 0, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = variant === 'lord' ? '#1c152e' : '#301129'
    ctx.beginPath()
    ctx.ellipse(128, 286, 86, 76, 0, Math.PI, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#c4b8a8'
    ctx.beginPath()
    ctx.moveTo(108, 224)
    ctx.lineTo(128, 260)
    ctx.lineTo(148, 224)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = variant === 'lord' ? '#a7b0c2' : '#bfa7c4'
    ctx.beginPath()
    ctx.ellipse(128, 152, 40, 52, 0, 0, Math.PI * 2)
    ctx.fill()

    if (variant === 'lord') {
      ctx.fillStyle = '#140f21'
      ctx.fillRect(72, 96, 112, 12)
      ctx.fillRect(92, 42, 72, 58)
      ctx.strokeStyle = '#d8dee9'
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(102, 174)
      ctx.quadraticCurveTo(128, 162, 154, 174)
      ctx.stroke()
    } else {
      ctx.fillStyle = '#240c21'
      ctx.beginPath()
      ctx.arc(128, 116, 46, Math.PI, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(128, 86, 22, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.fillStyle = variant === 'lord' ? '#fbbf24' : '#5eead4'
    ctx.beginPath()
    ctx.arc(114, 146, 4.5, 0, Math.PI * 2)
    ctx.arc(142, 146, 4.5, 0, Math.PI * 2)
    ctx.fill()

    const eyeGlow = ctx.createRadialGradient(128, 146, 4, 128, 146, 36)
    eyeGlow.addColorStop(
      0,
      variant === 'lord' ? 'rgba(251, 191, 36, 0.25)' : 'rgba(94, 234, 212, 0.25)',
    )
    eyeGlow.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = eyeGlow
    ctx.fillRect(88, 110, 80, 72)

    ctx.strokeStyle = 'rgba(217, 150, 48, 0.55)'
    ctx.lineWidth = 2.5
    const corners: [number, number, number, number][] = [
      [14, 14, 1, 1],
      [242, 14, -1, 1],
      [14, 306, 1, -1],
      [242, 306, -1, -1],
    ]
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath()
      ctx.moveTo(cx, cy + sy * 24)
      ctx.quadraticCurveTo(cx, cy, cx + sx * 24, cy)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cx + sx * 8, cy + sy * 8, 3, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  return enhanceCanvasTexture(canvas, true)
}

/**
 * Hand-painted Gothic Cathedral Stained-Glass Rose Window texture with jewel-glass
 * gradients, pointed trefoil petal arches, dark leadwork cames, and crescent centerpiece.
 */
export function createGothicRoseWindowTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    const cx = 256
    const cy = 256
    ctx.fillStyle = '#110c1e'
    ctx.fillRect(0, 0, 512, 512)

    const jewelPairs: [string, string][] = [
      ['#a855f7', '#4c1d95'],
      ['#2dd4bf', '#115e59'],
      ['#fbbf24', '#92400e'],
      ['#fb7185', '#881337'],
    ]

    const petals = 12
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2
      const a1 = ((i + 1) / petals) * Math.PI * 2
      const mid = (a0 + a1) * 0.5
      const [bright, deep] = jewelPairs[i % jewelPairs.length]
      const grad = ctx.createRadialGradient(
        cx + Math.cos(mid) * 140,
        cy + Math.sin(mid) * 140,
        14,
        cx + Math.cos(mid) * 140,
        cy + Math.sin(mid) * 140,
        110,
      )
      grad.addColorStop(0, bright)
      grad.addColorStop(1, deep)
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, 236, a0, a1)
      ctx.closePath()
      ctx.fillStyle = grad
      ctx.fill()

      const tx = cx + Math.cos(mid) * 194
      const ty = cy + Math.sin(mid) * 194
      ctx.fillStyle = jewelPairs[(i + 2) % jewelPairs.length][0]
      ctx.beginPath()
      ctx.arc(tx, ty, 22, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#130e20'
      ctx.lineWidth = 7
      ctx.stroke()

      ctx.strokeStyle = '#130e20'
      ctx.lineWidth = 8
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(a0) * 240, cy + Math.sin(a0) * 240)
      ctx.stroke()
    }

    ctx.strokeStyle = '#130e20'
    ctx.lineWidth = 12
    ctx.beginPath()
    ctx.arc(cx, cy, 152, 0, Math.PI * 2)
    ctx.stroke()

    const coreGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 82)
    coreGrad.addColorStop(0, '#fef08a')
    coreGrad.addColorStop(0.55, '#f59e0b')
    coreGrad.addColorStop(1, '#78350f')
    ctx.fillStyle = coreGrad
    ctx.beginPath()
    ctx.arc(cx, cy, 78, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#130e20'
    ctx.lineWidth = 10
    ctx.stroke()

    ctx.fillStyle = '#311a4f'
    ctx.beginPath()
    ctx.arc(cx + 14, cy - 8, 34, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fef3c7'
    ctx.beginPath()
    ctx.arc(cx - 18, cy + 8, 9, 0, Math.PI * 2)
    ctx.fill()

    const sheen = ctx.createLinearGradient(60, 40, 420, 440)
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.22)')
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = sheen
    ctx.beginPath()
    ctx.arc(cx, cy, 236, 0, Math.PI * 2)
    ctx.fill()
  }
  return enhanceCanvasTexture(canvas, true)
}

/**
 * Hand-painted Moonlit Gothic Leaded Diamond-Mullion Windowpane texture with
 * midnight twilight sky gradient, drifting mist clouds, twinkling stars & frosted rim.
 */
export function createGothicWindowPaneTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 256)
    sky.addColorStop(0, '#17254a')
    sky.addColorStop(0.45, '#2b477a')
    sky.addColorStop(0.85, '#466a9e')
    sky.addColorStop(1, '#263a63')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 256, 256)

    const moonGlow = ctx.createRadialGradient(84, 68, 8, 84, 68, 128)
    moonGlow.addColorStop(0, 'rgba(219, 234, 254, 0.58)')
    moonGlow.addColorStop(0.45, 'rgba(147, 197, 253, 0.22)')
    moonGlow.addColorStop(1, 'rgba(147, 197, 253, 0)')
    ctx.fillStyle = moonGlow
    ctx.fillRect(0, 0, 256, 256)

    ctx.fillStyle = 'rgba(15, 23, 52, 0.35)'
    for (const [cx, cy, rx, ry] of [
      [56, 178, 72, 22],
      [184, 146, 80, 20],
      [126, 214, 96, 24],
    ]) {
      ctx.beginPath()
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)'
    for (const [sx, sy, sr] of [
      [42, 34, 2],
      [168, 44, 2.4],
      [212, 76, 1.8],
      [128, 30, 1.6],
      [196, 110, 1.8],
      [48, 118, 1.6],
    ]) {
      ctx.beginPath()
      ctx.arc(sx, sy, sr, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.strokeStyle = 'rgba(18, 14, 30, 0.62)'
    ctx.lineWidth = 3
    for (let i = -256; i <= 512; i += 36) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i + 256, 256)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(i + 256, 0)
      ctx.lineTo(i, 256)
      ctx.stroke()
    }

    const vig = ctx.createRadialGradient(128, 128, 60, 128, 128, 165)
    vig.addColorStop(0, 'rgba(0,0,0,0)')
    vig.addColorStop(1, 'rgba(10, 14, 32, 0.55)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, 256, 256)
  }
  return enhanceCanvasTexture(canvas, true)
}

/**
 * Hand-painted Heraldic Manor Tapestry Banner texture featuring the Moonbell Manor
 * antique-gold lantern & crescent crest on plush crimson velvet.
 */
export function createManorBannerTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(192, 320)
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 320)
    grad.addColorStop(0, '#781534')
    grad.addColorStop(0.55, '#590f28')
    grad.addColorStop(1, '#3b0a1b')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 192, 320)

    ctx.strokeStyle = '#d97706'
    ctx.lineWidth = 4
    ctx.strokeRect(12, 12, 168, 296)
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(20, 20, 152, 280)

    const cx = 96
    const cy = 128
    ctx.fillStyle = '#fbbf24'
    ctx.beginPath()
    ctx.arc(cx, cy, 42, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#590f28'
    ctx.beginPath()
    ctx.arc(cx + 16, cy - 10, 36, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#fde68a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(cx, cy + 44)
    ctx.lineTo(cx, cy + 62)
    ctx.stroke()
    ctx.fillStyle = '#fef08a'
    ctx.beginPath()
    ctx.moveTo(cx, cy + 62)
    ctx.lineTo(cx + 18, cy + 84)
    ctx.lineTo(cx, cy + 110)
    ctx.lineTo(cx - 18, cy + 84)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#d97706'
    ctx.lineWidth = 3
    ctx.stroke()

    ctx.fillStyle = '#d97706'
    for (let x = 16; x < 176; x += 10) {
      ctx.fillRect(x, 294, 5, 22)
    }
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Hand-painted luminous Full Harvest/Midnight Moon texture with lunar craters & soft silver halo. */
export function createFullMoonTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512)
    const cx = 256
    const cy = 256

    const outer = ctx.createRadialGradient(cx, cy, 110, cx, cy, 252)
    outer.addColorStop(0, 'rgba(224, 242, 254, 0.55)')
    outer.addColorStop(0.45, 'rgba(147, 197, 253, 0.22)')
    outer.addColorStop(1, 'rgba(147, 197, 253, 0)')
    ctx.fillStyle = outer
    ctx.fillRect(0, 0, 512, 512)

    const disc = ctx.createRadialGradient(cx - 28, cy - 30, 18, cx, cy, 132)
    disc.addColorStop(0, '#fefce8')
    disc.addColorStop(0.65, '#e0f2fe')
    disc.addColorStop(1, '#93c5fd')
    ctx.fillStyle = disc
    ctx.beginPath()
    ctx.arc(cx, cy, 128, 0, Math.PI * 2)
    ctx.fill()

    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, 126, 0, Math.PI * 2)
    ctx.clip()

    const craters: [number, number, number, string][] = [
      [212, 206, 36, 'rgba(100, 116, 165, 0.28)'],
      [294, 242, 42, 'rgba(100, 116, 165, 0.22)'],
      [234, 304, 30, 'rgba(100, 116, 165, 0.24)'],
      [318, 182, 20, 'rgba(100, 116, 165, 0.22)'],
      [186, 268, 22, 'rgba(100, 116, 165, 0.2)'],
      [272, 326, 16, 'rgba(100, 116, 165, 0.24)'],
    ]
    for (const [mx, my, mr, col] of craters) {
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.arc(mx, my, mr, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(mx - 2, my - 2, mr * 0.85, 0.6, 2.5)
      ctx.stroke()
    }
    ctx.restore()
  }
  return enhanceCanvasTexture(canvas, true)
}
