import { type CanvasTexture, LinearFilter, LinearMipmapLinearFilter, type Wrapping } from 'three'
import { type CanvasTextureOptions, createCanvasTexture } from '../../../shared/scene/meshParts.tsx'

export type Pt2 = readonly [number, number]
export type Rect4 = readonly [number, number, number, number]
export type GradStop = readonly [number, string]
export type FlatStops = readonly (number | string)[] | readonly GradStop[]
export const TAU = Math.PI * 2

export interface DrawTexOptions extends CanvasTextureOptions {
  readonly wrapS?: Wrapping | undefined
  readonly wrapT?: Wrapping | undefined
}

function addStops(g: CanvasGradient, stops: FlatStops): void {
  if (typeof stops[0] === 'number') {
    for (let i = 0; i < stops.length; i += 2) {
      g.addColorStop(stops[i] as number, stops[i + 1] as string)
    }
  } else {
    for (const [t, c] of stops as readonly GradStop[]) {
      g.addColorStop(t, c)
    }
  }
}

export function pen(
  ctx: CanvasRenderingContext2D,
  color: string,
  width: number,
  cap?: CanvasLineCap,
) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  if (cap) {
    ctx.lineCap = cap
  }
}

/** Creates an enhanced CanvasTexture with trilinear mipmaps and 8x anisotropic filtering. */
export function drawTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: DrawTexOptions,
): CanvasTexture {
  const tex = createCanvasTexture(w, h, draw, { ...opts, srgb: opts?.srgb ?? true })
  tex.generateMipmaps = true
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  tex.anisotropy = 8
  if (opts?.wrapS !== undefined) {
    tex.wrapS = opts.wrapS
  }
  if (opts?.wrapT !== undefined) {
    tex.wrapT = opts.wrapT
  }
  return tex
}

export function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
}

export function dotFill(
  ctx: CanvasRenderingContext2D,
  c: readonly [number, number, number],
  fill: string,
) {
  ctx.fillStyle = fill
  dot(ctx, c[0], c[1], c[2])
}

export function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.stroke()
}

export function ringPen(
  ctx: CanvasRenderingContext2D,
  c: readonly [number, number, number],
  stroke: string,
  lw?: number,
) {
  pen(ctx, stroke, lw ?? ctx.lineWidth)
  ring(ctx, c[0], c[1], c[2])
}

export function fillBox(ctx: CanvasRenderingContext2D, r: Rect4, fill: string) {
  ctx.fillStyle = fill
  ctx.fillRect(r[0], r[1], r[2], r[3])
}

export function radEach(
  n: number,
  fn: (a: number, i: number, cos: number, sin: number) => void,
  offset = 0,
) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + offset
    fn(a, i, Math.cos(a), Math.sin(a))
  }
}

export function oval(
  ctx: CanvasRenderingContext2D,
  pos: Pt2,
  radii: Pt2,
  opts?: { rot?: number; start?: number; end?: number; stroke?: boolean; fill?: boolean },
) {
  ctx.beginPath()
  ctx.ellipse(
    pos[0],
    pos[1],
    radii[0],
    radii[1],
    opts?.rot ?? 0,
    opts?.start ?? 0,
    opts?.end ?? TAU,
  )
  if (opts?.fill ?? !opts?.stroke) {
    ctx.fill()
  }
  if (opts?.stroke) {
    ctx.stroke()
  }
}

export function poly(
  ctx: CanvasRenderingContext2D,
  pts: readonly Pt2[] | readonly number[],
  mode: 'fill' | 'stroke' | 'both' = 'fill',
) {
  if (pts.length === 0) {
    return
  }
  ctx.beginPath()
  if (typeof pts[0] === 'number') {
    const n = pts as readonly number[]
    ctx.moveTo(n[0] ?? 0, n[1] ?? 0)
    for (let i = 2; i < n.length; i += 2) {
      ctx.lineTo(n[i] ?? 0, n[i + 1] ?? 0)
    }
  } else {
    const p = pts as readonly Pt2[]
    ctx.moveTo(p[0][0], p[0][1])
    for (let i = 1; i < p.length; i++) {
      ctx.lineTo(p[i][0], p[i][1])
    }
  }
  ctx.closePath()
  if (mode !== 'stroke') {
    ctx.fill()
  }
  if (mode !== 'fill') {
    ctx.stroke()
  }
}

export function diamond(
  ctx: CanvasRenderingContext2D,
  pos: Pt2,
  size: number | Pt2,
  stroke = false,
) {
  const [cx, cy] = pos
  const [rx, ry] = typeof size === 'number' ? [size, size] : size
  poly(ctx, [cx, cy - ry, cx + rx, cy, cx, cy + ry, cx - rx, cy], stroke ? 'stroke' : 'fill')
}

export function star4(
  ctx: CanvasRenderingContext2D,
  [cx, cy]: Pt2,
  [ro, ri]: Pt2,
  mode: 'fill' | 'stroke' | 'both' = 'fill',
) {
  const pts = [
    cx,
    cy - ro,
    cx + ri,
    cy - ri,
    cx + ro,
    cy,
    cx + ri,
    cy + ri,
    cx,
    cy + ro,
    cx - ri,
    cy + ri,
    cx - ro,
    cy,
    cx - ri,
    cy - ri,
  ]
  poly(ctx, pts, mode)
}

export function lines(ctx: CanvasRenderingContext2D, segs: readonly Rect4[] | readonly number[]) {
  ctx.beginPath()
  if (typeof segs[0] === 'number') {
    const n = segs as readonly number[]
    for (let i = 0; i < n.length; i += 4) {
      ctx.moveTo(n[i] ?? 0, n[i + 1] ?? 0)
      ctx.lineTo(n[i + 2] ?? 0, n[i + 3] ?? 0)
    }
  } else {
    for (const [x0, y0, x1, y1] of segs as readonly Rect4[]) {
      ctx.moveTo(x0, y0)
      ctx.lineTo(x1, y1)
    }
  }
  ctx.stroke()
}

export function fillLin(
  ctx: CanvasRenderingContext2D,
  [x, y, w, h]: Rect4,
  stops: FlatStops,
  horiz = false,
) {
  const g = ctx.createLinearGradient(x, y, horiz ? x + w : x, horiz ? y : y + h)
  addStops(g, stops)
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
}

export function fillRad(
  ctx: CanvasRenderingContext2D,
  [cx, cy, r0, r1]: Rect4,
  stops: FlatStops,
  target?: Rect4 | number,
) {
  const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1)
  addStops(g, stops)
  ctx.fillStyle = g
  if (typeof target === 'number' || target === undefined) {
    dot(ctx, cx, cy, target ?? r1)
  } else {
    ctx.fillRect(target[0], target[1], target[2], target[3])
  }
}

export function strokeBox(
  ctx: CanvasRenderingContext2D,
  rect: Rect4,
  color: string,
  width: number,
) {
  pen(ctx, color, width)
  ctx.strokeRect(rect[0], rect[1], rect[2], rect[3])
}

export function dashedRing(
  ctx: CanvasRenderingContext2D,
  c: readonly [number, number, number],
  dash: Pt2,
) {
  ctx.setLineDash([dash[0], dash[1]])
  ring(ctx, c[0], c[1], c[2])
  ctx.setLineDash([])
}

export function weaves(
  ctx: CanvasRenderingContext2D,
  [w, h, step]: readonly [number, number, number],
  colors: readonly [string, string],
) {
  for (let y = 0; y < h; y += step) {
    fillBox(ctx, [0, y, w, 2], y % (step * 2) === 0 ? colors[0] : colors[1])
  }
}

export function folds(
  ctx: CanvasRenderingContext2D,
  [w, h, step]: readonly [number, number, number],
  stops: FlatStops,
) {
  for (let x = 0; x < w; x += step) {
    fillLin(ctx, [x, 0, step, h], stops, true)
  }
}

export function paintLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  pos: Pt2,
  style: { font: string; color: string },
) {
  ctx.fillStyle = style.color
  ctx.font = style.font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, pos[0], pos[1])
}
