import { type CanvasTexture, ClampToEdgeWrapping, RepeatWrapping } from 'three'
import {
  dot,
  drawTex,
  fillBox,
  fillLin,
  folds,
  lines,
  oval,
  pen,
  poly,
  ring,
  star4,
  strokeBox,
  weaves,
} from './canvasUtils.ts'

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

export const createVictorianCoatTexture = (): CanvasTexture =>
  drawTex(
    256,
    256,
    (ctx) => {
      fillLin(ctx, [0, 0, 256, 256], [0, '#4b297e', 0.55, '#301858', 1, '#1b0d35'])
      pen(ctx, 'rgba(14, 6, 28, 0.38)', 2.5)
      for (let x = 16; x < 256; x += 32) {
        lines(ctx, [x, 0, x, 256])
      }
      pen(ctx, 'rgba(167, 139, 250, 0.14)', 1.5)
      for (let x = 24; x < 256; x += 32) {
        lines(ctx, [x, 12, x, 214])
      }
      fillBox(ctx, [0, 224, 256, 3], 'rgba(240, 190, 92, 0.55)')
      fillBox(ctx, [0, 232, 256, 6], 'rgba(240, 190, 92, 0.92)')
      fillBox(ctx, [0, 244, 256, 4], 'rgba(240, 190, 92, 0.88)')
      pen(ctx, 'rgba(250, 210, 120, 0.78)', 2)
      ctx.fillStyle = 'rgba(252, 211, 77, 0.85)'
      for (let x = 8; x < 256; x += 24) {
        lines(ctx, [x, 222, x + 8, 208, x + 8, 208, x + 16, 222])
        star4(ctx, [x + 8, 202], [4.5, 1.8])
        dot(ctx, x + 8, 235, 2.5)
      }
    },
    { wrapS: RepeatWrapping, wrapT: ClampToEdgeWrapping },
  )

function paintClockworkBase(ctx: CanvasRenderingContext2D, accentHex: string): void {
  pen(ctx, 'rgba(20, 12, 6, 0.55)', 3)
  for (let i = 0; i < 256; i += 64) {
    lines(ctx, i > 0 ? [i, 0, i, 256, 0, i, 256, i] : [i, 0, i, 256])
  }
  weaves(ctx, [256, 256, 4], ['rgba(255,235,190,0.06)', 'rgba(15,8,4,0.08)'])
  ctx.fillStyle = accentHex
  for (let y = 14; y < 256; y += 64) {
    for (let x = 14; x < 256; x += 64) {
      for (const [rx, ry] of [
        [x, y],
        [x + 36, y],
        [x, y + 36],
        [x + 36, y + 36],
      ]) {
        dot(ctx, rx, ry, 3.2)
      }
    }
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
      ring(ctx, x, 206, 9)
      dot(ctx, x, 120, 4)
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
      dot(ctx, 114, y, 4.5)
      dot(ctx, 142, y, 4.5)
    }
  },
  runes(ctx) {
    ctx.lineWidth = 2
    ctx.fillRect(0, 212, 256, 3)
    for (let x = 14; x < 256; x += 28) {
      poly(ctx, [x, 198, x + 7, 184, x + 14, 198, x + 7, 206], 'stroke')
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
      oval(ctx, [x, 190], [5, 11], { rot: 0.35 })
      oval(ctx, [x + 10, 212], [4.5, 9], { rot: -0.45 })
    }
  },
  musical(ctx) {
    ctx.lineWidth = 1.6
    for (let y = 186; y <= 214; y += 7) {
      lines(ctx, [0, y, 256, y])
    }
    for (let x = 22; x < 256; x += 42) {
      const ny = 194 + ((x * 3) % 16)
      oval(ctx, [x, ny], [5.5, 4], { rot: -0.35 })
      ctx.fillRect(x + 4, ny - 22, 2.2, 22)
    }
  },
  culinary(ctx, accentHex) {
    fillBox(ctx, [0, 206, 256, 8], '#7f1d1d')
    fillBox(ctx, [0, 200, 256, 3], accentHex)
    fillBox(ctx, [0, 218, 256, 3], accentHex)
    for (let y = 42; y < 164; y += 26) {
      dot(ctx, 108, y, 5)
      dot(ctx, 148, y, 5)
    }
  },
  clockwork(ctx) {
    strokeBox(ctx, [4, 194, 248, 28], ctx.strokeStyle as string, 2.4)
    for (let x = 20; x < 256; x += 36) {
      ring(ctx, x, 208, 8)
    }
  },
  celestial(ctx) {
    ctx.lineWidth = 2
    ctx.fillRect(0, 218, 256, 5)
    for (let x = 24; x < 256; x += 48) {
      for (const y of [78, 152]) {
        star4(ctx, [x, y], [12, 4])
      }
    }
  },
}

export const createGhostShroudTexture = (
  topHex: string,
  bottomHex: string,
  accentHex: string,
  motif: ShroudMotif,
): CanvasTexture =>
  drawTex(
    256,
    256,
    (ctx) => {
      fillLin(ctx, [0, 0, 256, 256], [0, topHex, 0.68, bottomHex, 1, accentHex])
      if (motif === 'clockwork') {
        paintClockworkBase(ctx, accentHex)
      } else {
        folds(
          ctx,
          [256, 256, 32],
          [0, 'rgba(0,0,0,0.22)', 0.5, 'rgba(255,255,255,0.08)', 1, 'rgba(0,0,0,0.22)'],
        )
      }
      ctx.strokeStyle = accentHex
      ctx.fillStyle = accentHex
      ctx.globalAlpha = 0.6
      MOTIF_PAINTERS[motif](ctx, accentHex)
      ctx.globalAlpha = 1
    },
    { wrapS: RepeatWrapping, wrapT: ClampToEdgeWrapping },
  )
