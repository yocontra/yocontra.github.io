import type { CanvasTexture } from 'three'
import {
  diamond,
  dotFill,
  drawTex,
  fillBox,
  fillLin,
  fillRad,
  lines,
  oval,
  pen,
  poly,
  ring,
} from '../textures/canvasUtils.ts'

export type StylizedFaceVariant =
  | 'caretaker'
  | 'hollow'
  | 'mourning'
  | 'eclipse'
  | 'botanist'
  | 'musician'
  | 'chef'

function paintBlushPair(
  ctx: CanvasRenderingContext2D,
  [cx, cy, dxAbs]: readonly [number, number, number],
  color: string,
  r: number,
): void {
  for (const dx of [-dxAbs, dxAbs]) {
    fillRad(
      ctx,
      [cx + dx, cy, 2, r],
      [0, color, 1, 'rgba(0,0,0,0)'],
      [cx + dx - r - 4, cy - r - 4, (r + 4) * 2, (r + 4) * 2],
    )
  }
}

function paintCurve(
  ctx: CanvasRenderingContext2D,
  [x0, y0, x1, y1, x2, y2]: readonly [number, number, number, number, number, number],
  color: string,
  width: number,
): void {
  pen(ctx, color, width, 'round')
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.quadraticCurveTo(x1, y1, x2, y2)
  ctx.stroke()
}

function paintSmile(
  ctx: CanvasRenderingContext2D,
  [x, y, r, a0, a1]: readonly [number, number, number, number, number],
  color: string,
  width: number,
): void {
  pen(ctx, color, width, 'round')
  ctx.beginPath()
  ctx.arc(x, y, r, a0, a1)
  ctx.stroke()
}

function paintEyeIris(
  ctx: CanvasRenderingContext2D,
  [x, y]: readonly [number, number],
  [c0, c1]: readonly [string, string],
  [r0, r1, off]: readonly [number, number, number],
): void {
  dotFill(ctx, [x, y, r0], c0)
  dotFill(ctx, [x + off, y + off, r1], c1)
}

const bg = (ctx: CanvasRenderingContext2D, c0: string, c1: string) =>
  fillLin(ctx, [0, 0, 512, 256], [0, c0, 1, c1])

const FACE_PAINTERS: Record<
  StylizedFaceVariant,
  (ctx: CanvasRenderingContext2D, cx: number, cy: number) => void
> = {
  caretaker(ctx, cx, cy) {
    bg(ctx, '#ecd0b6', '#d8aa8a')
    paintBlushPair(ctx, [cx, cy + 20, 50], 'rgba(224, 110, 126, 0.6)', 24)
    for (const dx of [-31, 31]) {
      const x = cx + dx
      for (const [col, oy, rx, ry] of [
        ['#fbf5ee', -2, 16, 19],
        ['#9a5b22', 0, 11, 13.5],
        ['#1b1028', 1, 6.2, 8.2],
      ] as const) {
        ctx.fillStyle = col
        oval(ctx, [x, cy + oy], [rx, ry])
      }
      dotFill(ctx, [x - 4.2, cy - 5.2, 3.8], '#ffffff')
      dotFill(ctx, [x + 3.8, cy + 5.2, 1.9], '#ffffff')
      paintSmile(ctx, [x, cy + 1, 17, Math.PI * 1.14, Math.PI * 1.86], '#261422', 4.8)
      paintCurve(ctx, [x - 15, cy - 25, x, cy - 31, x + 15, cy - 25], '#4d281c', 4.2)
    }
    paintSmile(ctx, [cx, cy + 22, 13, 0.18 * Math.PI, 0.82 * Math.PI], '#86483a', 3.6)
  },
  hollow(ctx, cx, cy) {
    bg(ctx, '#cfc7d8', '#9c92ad')
    for (const dx of [-32, 32]) {
      ctx.fillStyle = '#120b1f'
      oval(ctx, [cx + dx, cy - 2], [18, 22], { rot: dx < 0 ? -0.14 : 0.14 })
      fillRad(
        ctx,
        [cx + dx, cy - 2, 1, 11],
        [0, '#fde047', 0.55, '#f59e0b', 1, 'rgba(245, 158, 11, 0)'],
      )
    }
    ctx.fillStyle = '#181026'
    poly(ctx, [cx, cy + 12, cx - 7, cy + 26, cx + 7, cy + 26])
    paintCurve(ctx, [cx - 32, cy + 40, cx, cy + 50, cx + 32, cy + 40], '#181026', 3.5)
    for (let t = -20; t <= 20; t += 10) {
      lines(ctx, [cx + t, cy + 38, cx + t, cy + 49])
    }
  },
  mourning(ctx, cx, cy) {
    bg(ctx, '#d8c8de', '#ab96b8')
    paintBlushPair(ctx, [cx, cy + 2, 30], 'rgba(72, 20, 58, 0.72)', 22)
    for (const dx of [-30, 30]) {
      ctx.fillStyle = '#1a0c21'
      oval(ctx, [cx + dx, cy + 2], [14, 10], { rot: dx < 0 ? 0.12 : -0.12 })
      paintEyeIris(ctx, [cx + dx, cy + 2], ['#fb7185', '#ffe4e6'], [6.5, 2.2, -2.5])
      ctx.fillStyle = 'rgba(253, 164, 175, 0.8)'
      oval(ctx, [cx + dx + (dx < 0 ? -4 : 4), cy + 20], [2.8, 6.5])
    }
    ctx.fillStyle = '#9f1239'
    oval(ctx, [cx, cy + 32], [9, 4.5])
  },
  botanist(ctx, cx, cy) {
    bg(ctx, '#d2e2d6', '#9ab7a5')
    for (const dx of [-30, 30]) {
      ctx.fillStyle = '#0f2924'
      oval(ctx, [cx + dx, cy], [14, 12], { rot: dx < 0 ? -0.1 : 0.1 })
      paintEyeIris(ctx, [cx + dx, cy], ['#34d399', '#ecfdf5'], [7.5, 2.5, -2.5])
      paintSmile(ctx, [cx + dx * 1.45, cy + 20, 8, 0.2, Math.PI * 1.2], '#0f766e', 2.5)
    }
    paintSmile(ctx, [cx, cy + 24, 11, 0.22 * Math.PI, 0.78 * Math.PI], '#115e59', 3)
  },
  musician(ctx, cx, cy) {
    bg(ctx, '#c8cce0', '#9298b8')
    ctx.fillStyle = '#f1ead8'
    pen(ctx, '#d97706', 4)
    oval(ctx, [cx + 28, cy - 4], [46, 58], { rot: -0.08, fill: true, stroke: true })
    for (const dx of [-30, 30]) {
      ctx.fillStyle = '#141028'
      oval(ctx, [cx + dx, cy - 2], [15, 11], { rot: dx < 0 ? 0.14 : -0.14 })
      paintEyeIris(
        ctx,
        [cx + dx, cy - 2],
        [dx > 0 ? '#fbbf24' : '#60a5fa', '#ffffff'],
        [6.2, 2.2, -2],
      )
    }
    paintCurve(ctx, [cx - 14, cy + 30, cx + 2, cy + 36, cx + 18, cy + 26], '#31254d', 3.2)
  },
  chef(ctx, cx, cy) {
    bg(ctx, '#ebd3c0', '#caa790')
    paintBlushPair(ctx, [cx, cy + 16, 50], 'rgba(225, 92, 108, 0.58)', 24)
    for (const dx of [-30, 30]) {
      dotFill(ctx, [cx + dx, cy - 2, 11], '#241510')
      paintEyeIris(ctx, [cx + dx, cy - 2], ['#fbbf24', '#fefce8'], [6.5, 2.6, -2.5])
      paintCurve(
        ctx,
        [cx + dx - 14, cy - 20, cx + dx, cy - 28, cx + dx + 14, cy - 20],
        '#f8f2eb',
        5,
      )
    }
    paintSmile(ctx, [cx, cy + 26, 15, 0.15 * Math.PI, 0.85 * Math.PI], '#7c2d12', 4)
  },
  eclipse(ctx, cx, cy) {
    fillBox(ctx, [0, 0, 512, 256], '#19122b')
    pen(ctx, '#d97706', 5)
    ring(ctx, cx, cy, 74)
    ctx.fillStyle = '#fbbf24'
    for (const dx of [-28, 28]) {
      ctx.beginPath()
      ctx.moveTo(cx + dx - 16, cy)
      ctx.quadraticCurveTo(cx + dx, cy - 14, cx + dx + 16, cy)
      ctx.quadraticCurveTo(cx + dx, cy + 12, cx + dx - 16, cy)
      ctx.fill()
    }
    ctx.fillStyle = '#5eead4'
    diamond(ctx, [cx, cy - 28], [8, 14])
  },
}

/** Paints a crisp, expressive stylized character face texture onto a UV-mapped sphere. */
export const createStylizedFaceTexture = (variant: StylizedFaceVariant): CanvasTexture =>
  drawTex(512, 256, (ctx) => FACE_PAINTERS[variant](ctx, 256, 128))
