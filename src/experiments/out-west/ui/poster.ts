/**
 * The wanted posters, painted on canvas: real poster stock (aged newsprint with nail holes and
 * folds), letterpress wood type with worn ink, the outlaw's printed mugshot in a ruled frame, and
 * rubber stamps (PAID, NO BOUNTY) that look pressed rather than drawn.
 *
 * Canvas never swaps in a late font, so callers paint only after `loadPosterArt()` (fonts and the
 * stock image); before that a procedural paper stands in for the stock.
 */
import type { Outlaw } from '../data/outlaws.ts'
import {
  engrave,
  fitType,
  hatPath,
  inkLayer,
  MUG,
  POSTER_H,
  POSTER_W,
  rnd,
  rule,
  stamp,
  wrap,
} from './poster-ink.ts'
import { canvasFont, loadFonts } from './type.ts'

const INK = '#1d140c'
const RED_INK = '#9e2218'

let stock: HTMLImageElement | null = null
let stockReady = false as boolean
let art: Promise<void> | null = null

/** Fonts plus the poster stock image. Resolves even if the image fails (a painted stock stands in). */
export function loadPosterArt(): Promise<void> {
  if (art) {
    return art
  }
  const img = new Image()
  img.decoding = 'async'
  img.src = '/experiments/out-west/ui/poster.webp'
  stock = img
  art = Promise.all([
    loadFonts(),
    img
      .decode()
      .then(() => {
        stockReady = true
      })
      .catch(() => undefined),
  ]).then(() => undefined)
  return art
}

export interface PosterOpts {
  index: number
  stamp?: 'coward' | 'dead' | null
  /** Printed mugshot of his actual model (see PortraitStudio). */
  portrait?: HTMLCanvasElement | null
}

/** The sheet: the photographed stock, or a painted stand-in until it decodes. */
function paper(ctx: CanvasRenderingContext2D, r: () => number): void {
  if (stock && stockReady) {
    const k = Math.max(POSTER_W / stock.naturalWidth, POSTER_H / stock.naturalHeight)
    const dw = stock.naturalWidth * k
    const dh = stock.naturalHeight * k
    ctx.drawImage(stock, (POSTER_W - dw) / 2, (POSTER_H - dh) / 2, dw, dh)
    return
  }
  const g = ctx.createRadialGradient(
    POSTER_W / 2,
    POSTER_H / 2,
    100,
    POSTER_W / 2,
    POSTER_H / 2,
    620,
  )
  g.addColorStop(0, '#ecdcb4')
  g.addColorStop(0.7, '#d9c08c')
  g.addColorStop(1, '#9c7a48')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, POSTER_W, POSTER_H)
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(${90 + r() * 40},${60 + r() * 30},20,${r() * 0.07})`
    ctx.fillRect(r() * POSTER_W, r() * POSTER_H, 1 + r() * 3, 1 + r() * 3)
  }
}

function portraitBox(
  ctx: CanvasRenderingContext2D,
  o: Outlaw,
  opts: PosterOpts,
  r: () => number,
): void {
  const { x: px, y: py, w: pw, h: ph } = MUG
  if (opts.portrait) {
    const pr = opts.portrait
    // a whisper of the photograph's tone under the engraving, then the engraving in ink
    ctx.save()
    ctx.beginPath()
    ctx.rect(px, py, pw, ph)
    ctx.clip()
    const k = Math.max(pw / pr.width, ph / pr.height)
    ctx.globalCompositeOperation = 'multiply'
    ctx.globalAlpha = 0.22
    ctx.filter = 'grayscale(1) sepia(0.5)'
    ctx.drawImage(
      pr,
      px + (pw - pr.width * k) / 2,
      py + (ph - pr.height * k) / 2,
      pr.width * k,
      pr.height * k,
    )
    ctx.restore()
    inkLayer(ctx, r, (k2) => engrave(k2, pr))
    return
  }
  ctx.save()
  ctx.beginPath()
  ctx.rect(px, py, pw, ph)
  ctx.clip()
  {
    // silhouette while his model streams in
    ctx.fillStyle = 'rgba(201,173,122,0.6)'
    ctx.fillRect(px, py, pw, ph)
    ctx.fillStyle = '#24170c'
    const cx = POSTER_W / 2
    ctx.beginPath()
    ctx.ellipse(cx, py + 160, 48, 60, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(cx - 140, py + ph)
    ctx.bezierCurveTo(cx - 130, py + 230, cx - 60, py + 220, cx - 30, py + 210)
    ctx.lineTo(cx + 30, py + 210)
    ctx.bezierCurveTo(cx + 60, py + 220, cx + 130, py + 230, cx + 140, py + ph)
    ctx.fill()
    hatPath(ctx, o.hat, cx, py + 36)
  }
  ctx.restore()
}

/** Draw a wanted poster onto a canvas. */
export function drawPoster(canvas: HTMLCanvasElement, o: Outlaw, opts: PosterOpts): void {
  canvas.width = POSTER_W
  canvas.height = POSTER_H
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return
  }
  const r = rnd(opts.index * 7919 + 13)
  paper(ctx, r)
  // the mugshot is printed first, so the type and frame overprint its edge like a real forme
  portraitBox(ctx, o, opts, r)

  inkLayer(ctx, r, (k) => {
    k.fillStyle = INK
    k.strokeStyle = INK
    k.textAlign = 'center'
    k.textBaseline = 'alphabetic'
    // a printer's double border, inset from the torn margin
    k.lineWidth = 5
    k.strokeRect(34, 34, POSTER_W - 68, POSTER_H - 68)
    k.lineWidth = 1.5
    k.strokeRect(44, 44, POSTER_W - 88, POSTER_H - 88)

    fitType(k, 'WANTED', {
      role: 'display',
      max: 132,
      min: 80,
      measure: POSTER_W - 120,
      track: 0.03,
    })
    k.fillText('WANTED', POSTER_W / 2 + 2, 166)
    k.letterSpacing = '0px'

    const sub = opts.index >= 15 ? 'DEAD ONLY' : 'DEAD OR ALIVE'
    k.font = canvasFont('ornate', 30)
    k.letterSpacing = '4px'
    k.fillText(sub, POSTER_W / 2 + 2, 210)
    k.letterSpacing = '0px'

    // the mugshot frame: a heavy rule and a hairline
    k.lineWidth = 4
    k.strokeRect(140, 236, POSTER_W - 280, 286)
    k.lineWidth = 1.2
    k.strokeRect(132, 228, POSTER_W - 264, 302)

    const name = o.name.toUpperCase()
    fitType(k, name, { role: 'display', max: 52, min: 22, measure: POSTER_W - 120, track: 0.02 })
    k.fillText(name, POSTER_W / 2, 586)
    k.letterSpacing = '0px'
    k.font = canvasFont('text', 30, { italic: true })
    k.fillText(o.epithet, POSTER_W / 2, 624)
    rule(k, 646, 150, POSTER_W - 150)
    k.font = canvasFont('text', 24)
    wrap(k, o.hook, { x: POSTER_W / 2, y: 682, max: POSTER_W - 150, lh: 27 })

    k.font = canvasFont('ornate', 24)
    k.letterSpacing = '10px'
    k.fillText('REWARD', POSTER_W / 2 + 5, 812)
    k.letterSpacing = '0px'
  })
  // the bounty in red ink, its own pass of the press (slightly off register)
  inkLayer(ctx, r, (k) => {
    k.fillStyle = RED_INK
    k.textAlign = 'center'
    k.font = canvasFont('display', 70)
    k.letterSpacing = '2px'
    k.fillText(`$${o.bounty.toLocaleString('en-US')}`, POSTER_W / 2 + 1.5, 784)
    k.letterSpacing = '0px'
  })

  if (opts.stamp === 'coward') {
    stamp(ctx, r, { lines: ['SHOT IN THE BACK', 'NO BOUNTY'], rot: -0.26 })
  }
  if (opts.stamp === 'dead') {
    stamp(ctx, r, { lines: ['PAID'], rot: -0.18 })
  }
}
