import { type CanvasTexture, ClampToEdgeWrapping, RepeatWrapping } from 'three'
import { enhanceCanvasTexture, makeCanvas } from './canvasUtils.ts'

export type ShroudMotif =
  | 'baroque'
  | 'lace'
  | 'nautical'
  | 'runes'
  | 'botanical'
  | 'musical'
  | 'culinary'
  | 'clockwork'
  | 'celestial'

/** Victorian plum-and-gold brocade fabric texture for the Caretaker's coat. */
export function createVictorianCoatTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, '#532b82')
    grad.addColorStop(0.55, '#3b1d5e')
    grad.addColorStop(1, '#22103b')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 256, 256)

    ctx.strokeStyle = 'rgba(18, 8, 34, 0.35)'
    ctx.lineWidth = 2
    for (let x = 16; x < 256; x += 32) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, 256)
      ctx.stroke()
    }

    ctx.fillStyle = 'rgba(217, 150, 48, 0.85)'
    ctx.fillRect(0, 232, 256, 5)
    ctx.fillRect(0, 244, 256, 3)
    ctx.strokeStyle = 'rgba(245, 190, 90, 0.65)'
    ctx.lineWidth = 2
    for (let x = 8; x < 256; x += 24) {
      ctx.beginPath()
      ctx.moveTo(x, 226)
      ctx.lineTo(x + 8, 214)
      ctx.lineTo(x + 16, 226)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x + 8, 238, 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = RepeatWrapping
  tex.wrapT = ClampToEdgeWrapping
  return tex
}

function paintClockworkBase(ctx: CanvasRenderingContext2D, accentHex: string): void {
  ctx.strokeStyle = 'rgba(20, 12, 6, 0.55)'
  ctx.lineWidth = 3
  for (let x = 0; x < 256; x += 64) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, 256)
    ctx.stroke()
  }
  for (let y = 64; y < 256; y += 64) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(256, y)
    ctx.stroke()
  }
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,235,190,0.06)' : 'rgba(15,8,4,0.08)'
    ctx.fillRect(0, y, 256, 2)
  }
  ctx.fillStyle = accentHex
  for (let y = 14; y < 256; y += 64) {
    for (let x = 14; x < 256; x += 64) {
      for (const [rx, ry] of [
        [x, y],
        [x + 36, y],
        [x, y + 36],
        [x + 36, y + 36],
      ]) {
        ctx.beginPath()
        ctx.arc(rx, ry, 3.2, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}

function paintClothFoldsBase(ctx: CanvasRenderingContext2D): void {
  for (let x = 0; x < 256; x += 32) {
    const fGrad = ctx.createLinearGradient(x, 0, x + 32, 0)
    fGrad.addColorStop(0, 'rgba(0,0,0,0.22)')
    fGrad.addColorStop(0.5, 'rgba(255,255,255,0.08)')
    fGrad.addColorStop(1, 'rgba(0,0,0,0.22)')
    ctx.fillStyle = fGrad
    ctx.fillRect(x, 0, 32, 256)
  }
}

const MOTIF_PAINTERS: Record<
  ShroudMotif,
  (ctx: CanvasRenderingContext2D, accentHex: string) => void
> = {
  baroque(ctx) {
    ctx.lineWidth = 2
    ctx.fillRect(0, 218, 256, 4)
    for (let x = 16; x < 256; x += 32) {
      ctx.beginPath()
      ctx.arc(x, 206, 9, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, 120, 4, 0, Math.PI * 2)
      ctx.fill()
    }
  },
  lace(ctx) {
    ctx.lineWidth = 1.8
    for (let y = 188; y <= 236; y += 16) {
      for (let x = 0; x < 256; x += 16) {
        ctx.beginPath()
        ctx.arc(x + 8, y, 7, 0, Math.PI)
        ctx.stroke()
      }
    }
  },
  nautical(ctx) {
    ctx.fillRect(0, 214, 256, 5)
    ctx.fillRect(0, 226, 256, 3)
    for (let y = 44; y < 160; y += 28) {
      ctx.beginPath()
      ctx.arc(114, y, 4.5, 0, Math.PI * 2)
      ctx.arc(142, y, 4.5, 0, Math.PI * 2)
      ctx.fill()
    }
  },
  runes(ctx) {
    ctx.lineWidth = 2
    ctx.fillRect(0, 212, 256, 3)
    for (let x = 14; x < 256; x += 28) {
      ctx.beginPath()
      ctx.moveTo(x, 198)
      ctx.lineTo(x + 7, 184)
      ctx.lineTo(x + 14, 198)
      ctx.lineTo(x + 7, 206)
      ctx.closePath()
      ctx.stroke()
    }
  },
  botanical(ctx) {
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(0, 204)
    for (let x = 0; x <= 256; x += 32) {
      ctx.quadraticCurveTo(x + 16, 186, x + 32, 204)
    }
    ctx.stroke()
    for (let x = 16; x < 256; x += 32) {
      ctx.beginPath()
      ctx.ellipse(x, 190, 5, 11, 0.35, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(x + 10, 212, 4.5, 9, -0.45, 0, Math.PI * 2)
      ctx.fill()
    }
  },
  musical(ctx) {
    ctx.lineWidth = 1.6
    for (let y = 186; y <= 214; y += 7) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(256, y)
      ctx.stroke()
    }
    for (let x = 22; x < 256; x += 42) {
      const ny = 194 + ((x * 3) % 16)
      ctx.beginPath()
      ctx.ellipse(x, ny, 5.5, 4, -0.35, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillRect(x + 4, ny - 22, 2.2, 22)
    }
  },
  culinary(ctx, accentHex) {
    ctx.fillStyle = '#7f1d1d'
    ctx.fillRect(0, 206, 256, 8)
    ctx.fillStyle = accentHex
    ctx.fillRect(0, 200, 256, 3)
    ctx.fillRect(0, 218, 256, 3)
    for (let y = 42; y < 164; y += 26) {
      ctx.beginPath()
      ctx.arc(108, y, 5, 0, Math.PI * 2)
      ctx.arc(148, y, 5, 0, Math.PI * 2)
      ctx.fill()
    }
  },
  clockwork(ctx) {
    ctx.lineWidth = 2.4
    ctx.strokeRect(4, 194, 248, 28)
    for (let x = 20; x < 256; x += 36) {
      ctx.beginPath()
      ctx.arc(x, 208, 8, 0, Math.PI * 2)
      ctx.stroke()
    }
  },
  celestial(ctx) {
    ctx.lineWidth = 2
    ctx.fillRect(0, 218, 256, 5)
    for (let x = 24; x < 256; x += 48) {
      for (const y of [78, 152]) {
        ctx.beginPath()
        ctx.moveTo(x, y - 12)
        ctx.lineTo(x + 4, y - 4)
        ctx.lineTo(x + 12, y)
        ctx.lineTo(x + 4, y + 4)
        ctx.lineTo(x, y + 12)
        ctx.lineTo(x - 4, y + 4)
        ctx.lineTo(x - 12, y)
        ctx.lineTo(x - 4, y - 4)
        ctx.closePath()
        ctx.fill()
      }
    }
  },
}

/**
 * Painted spectral fabric texture for ghosts: shaded vertical cloth folds,
 * baroque lace / maritime / arcane rune / botanical / musical / culinary / clockwork
 * embroidery, and soft luminous lower-hem fade.
 */
export function createGhostShroudTexture(
  topHex: string,
  bottomHex: string,
  accentHex: string,
  motif: ShroudMotif,
): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, topHex)
    grad.addColorStop(0.68, bottomHex)
    grad.addColorStop(1, accentHex)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 256, 256)

    if (motif === 'clockwork') {
      paintClockworkBase(ctx, accentHex)
    } else {
      paintClothFoldsBase(ctx)
    }

    ctx.strokeStyle = accentHex
    ctx.fillStyle = accentHex
    ctx.globalAlpha = 0.6
    MOTIF_PAINTERS[motif](ctx, accentHex)
    ctx.globalAlpha = 1
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = RepeatWrapping
  tex.wrapT = ClampToEdgeWrapping
  return tex
}
