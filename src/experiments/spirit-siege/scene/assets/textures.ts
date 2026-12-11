import { type CanvasTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'
import { createCanvasTexture } from '../../../shared/scene/meshParts.tsx'
import { mulberry32 } from '../../../shared/utils/random.ts'

export type Ctx2D = CanvasRenderingContext2D
type R2 = readonly [number, number]
type R4 = readonly [number, number, number, number]
type R5 = readonly [number, number, number, number, number]

export function makeCanvasTex(
  draw: (ctx: Ctx2D, w: number, h: number) => void,
  size = 256,
  repeat: [number, number] = [1, 1],
  isColor = true,
): CanvasTexture {
  const tex = createCanvasTexture(size, size, draw, { wrap: RepeatWrapping, repeat, srgb: isColor })
  tex.anisotropy = 8
  tex.generateMipmaps = true
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  return tex
}

export const bumpTex = (
  draw: (ctx: Ctx2D, w: number, h: number) => void,
  size = 256,
  repeat: [number, number] = [1, 1],
) => makeCanvasTex(draw, size, repeat, false)

export const fillBg = (ctx: Ctx2D, w: number, h: number, color: string): void => {
  ctx.fillStyle = color
  ctx.fillRect(0, 0, w, h)
}

export const fillDot = (ctx: Ctx2D, x: number, y: number, r: number): void => {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

export const strokeBox = (ctx: Ctx2D, dims: R2, pad: number, stroke: readonly [string, number]) => {
  ctx.strokeStyle = stroke[0]
  ctx.lineWidth = stroke[1]
  ctx.strokeRect(pad, pad, dims[0] - pad * 2, dims[1] - pad * 2)
}

const setStroke = (ctx: Ctx2D, style?: string, lw?: number) => {
  if (style) {
    ctx.strokeStyle = style
  }
  if (lw !== undefined) {
    ctx.lineWidth = lw
  }
  ctx.beginPath()
}

export const strokeArc = (
  ctx: Ctx2D,
  spec: readonly [number, number, number, number?, number?],
  style?: string,
  lw?: number,
) => {
  setStroke(ctx, style, lw)
  ctx.arc(spec[0], spec[1], spec[2], spec[3] ?? 0, spec[4] ?? Math.PI * 2)
  ctx.stroke()
}

export const strokeSeg = (ctx: Ctx2D, pts: R4, style?: string, lw?: number) => {
  setStroke(ctx, style, lw)
  ctx.moveTo(pts[0], pts[1])
  ctx.lineTo(pts[2], pts[3])
  ctx.stroke()
}

const applyGrad = (ctx: Ctx2D, g: CanvasGradient, spec: string) => {
  for (const s of spec.split('|')) {
    const i = s.indexOf(':')
    g.addColorStop(Number(s.slice(0, i)), s.slice(i + 1))
  }
  ctx.fillStyle = g
}

export const linGrad = (ctx: Ctx2D, c: R4, spec: string, rect?: R4 | false) => {
  applyGrad(ctx, ctx.createLinearGradient(c[0], c[1], c[2], c[3]), spec)
  if (rect === false) {
    return
  }
  const r = rect ?? [0, 0, ctx.canvas.width, ctx.canvas.height]
  ctx.fillRect(r[0], r[1], r[2], r[3])
}

export const radGrad = (ctx: Ctx2D, c: R5, spec: string, fillCircle = true) => {
  applyGrad(ctx, ctx.createRadialGradient(c[0], c[1], c[2], c[0], c[1], c[3]), spec)
  if (fillCircle) {
    fillDot(ctx, c[0], c[1], c[4])
  }
}

export const speckle = (n: number, fn: (i: number) => void): void => {
  for (let i = 0; i < n; i++) {
    fn(i)
  }
}

export const dots = (
  ctx: Ctx2D,
  n: number,
  step: (i: number) => R5 | readonly [string, number, number, number],
) => {
  for (let i = 0; i < n; i++) {
    const [fill, x, y, r] = step(i) as readonly [string, number, number, number]
    ctx.fillStyle = fill
    fillDot(ctx, x, y, r)
  }
}

export const rects = (
  ctx: Ctx2D,
  n: number,
  step: (i: number) => readonly [string, number, number, number, number],
) => {
  for (let i = 0; i < n; i++) {
    const [fill, x, y, w, h] = step(i)
    ctx.fillStyle = fill
    ctx.fillRect(x, y, w, h)
  }
}

const [mk, bp, bg, dot, sp, seg, arc, lg, rg] = [
  makeCanvasTex,
  bumpTex,
  fillBg,
  fillDot,
  speckle,
  strokeSeg,
  strokeArc,
  linGrad,
  radGrad,
]

function drawStrands(
  ctx: Ctx2D,
  [w, h]: R2,
  rng: () => number,
  [count, pick]: readonly [number, (i: number) => [string, number]],
) {
  sp(count, (i) => {
    const [x, [col, lw]] = [rng() * w, pick(i)]
    ctx.strokeStyle = col
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.bezierCurveTo(x + (rng() - 0.5) * 14, h * 0.33, x + (rng() - 0.5) * 14, h * 0.66, x, h)
    ctx.stroke()
  })
}

function grid(
  [rows, cols, inclusive = true]: readonly [number, number, boolean?],
  dims: R2,
  fn: (cell: R4, idx: number) => void,
) {
  const [rh, rw] = [dims[1] / rows, dims[0] / cols]
  const [endR, endC] = inclusive ? [rows, cols + 1] : [rows - 1, cols]
  for (let r = 0; r <= endR; r++) {
    const off = (r % 2) * (rw * 0.5)
    for (let c = -1; c <= endC; c++) {
      fn([c * rw + off, r * rh, rw, rh], r + c)
    }
  }
}

function buildWoodAndStone() {
  const [woodRng, stoneRng] = [mulberry32(1201), mulberry32(1202)]
  const woodTex = mk((ctx, w, h) => {
    bg(ctx, w, h, '#6b4226')
    const ph = h / 6
    sp(6, (p) => {
      const [y0, shade] = [p * ph, 88 + Math.floor(woodRng() * 34)]
      ctx.fillStyle = `rgb(${shade + 22}, ${Math.floor(shade * 0.72)}, ${Math.floor(shade * 0.44)})`
      ctx.fillRect(0, y0 + 2, w, ph - 4)
      rects(ctx, 24, (g) => [
        g % 2 === 0 ? 'rgba(38, 19, 8, 0.22)' : 'rgba(180, 128, 76, 0.14)',
        0,
        y0 + 3 + woodRng() * (ph - 6),
        w,
        1 + woodRng() * 2,
      ])
      ctx.fillStyle = '#291509'
      ctx.fillRect(0, y0, w, 3)
      ctx.fillStyle = '#1e293b'
      dot(ctx, 16, y0 + ph * 0.5, 3)
      dot(ctx, w - 16, y0 + ph * 0.5, 3)
    })
  })
  const woodBump = bp((ctx, w, h) => {
    bg(ctx, w, h, '#909090')
    ctx.fillStyle = '#202020'
    sp(6, (i) => ctx.fillRect(0, (i * h) / 6, w, 4))
    rects(ctx, 160, () => {
      const v = 100 + Math.floor(woodRng() * 70)
      return [`rgb(${v},${v},${v})`, 0, woodRng() * h, w, 1.5]
    })
  })
  const stoneTex = mk((ctx, w, h) => {
    bg(ctx, w, h, '#283245')
    grid([8, 4, false], [w, h], ([x, y, rw, rh]) => {
      const base = 78 + Math.floor(stoneRng() * 34)
      ctx.fillStyle = `rgb(${base}, ${base + 9}, ${base + 22})`
      ctx.fillRect(x + 2, y + 2, rw - 4, rh - 4)
      ctx.fillStyle = 'rgba(226, 232, 240, 0.22)'
      ctx.fillRect(x + 3, y + 2, rw - 6, 3)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)'
      ctx.fillRect(x + 3, y + rh - 5, rw - 6, 3)
    })
    rects(ctx, 550, (s) => [
      s % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.12)',
      stoneRng() * w,
      stoneRng() * h,
      2,
      2,
    ])
  })
  const stoneBump = bp((ctx, w, h) => {
    bg(ctx, w, h, '#252525')
    ctx.fillStyle = '#d4d4d4'
    grid([8, 4, false], [w, h], ([x, y, rw, rh]) => ctx.fillRect(x + 3, y + 3, rw - 6, rh - 6))
  })
  return { woodTex, woodBump, stoneTex, stoneBump }
}

function buildNatureTextures() {
  const [metalRng, barkRng, bRng, leafRng, pineRng] = [1203, 1204, 1205, 1206, 1207].map(mulberry32)
  const metalTex = mk((ctx, w, h) => {
    bg(ctx, w, h, '#2a3444')
    dots(ctx, 420, () => {
      const v = 35 + Math.floor(metalRng() * 48)
      return [
        `rgba(${v + 8}, ${v + 14}, ${v + 24}, 0.4)`,
        metalRng() * w,
        metalRng() * h,
        2 + metalRng() * 5,
      ]
    })
    strokeBox(ctx, [w, h], 4, ['rgba(15, 23, 42, 0.55)', 2])
    ctx.fillStyle = '#64748b'
    for (let i = 16; i < w; i += 32) {
      dot(ctx, i, 12, 3)
      dot(ctx, i, h - 12, 3)
    }
  })
  const barkCols = ['#1c120f', '#584036', '#2c1e19', '#4a352c']
  const barkTex = mk(
    (ctx, w, h) => {
      bg(ctx, w, h, '#382721')
      drawStrands(ctx, [w, h], barkRng, [145, (i) => [barkCols[i % 4], 2 + barkRng() * 6.5]])
      sp(28, (m) => {
        const [mx, my, mr] = [barkRng() * w, barkRng() * h, 5 + barkRng() * 14]
        rg(
          ctx,
          [mx, my, 1, mr, mr],
          `0:${m % 2 === 0 ? 'rgba(68, 108, 78, 0.38)' : 'rgba(116, 134, 104, 0.24)'}|1:rgba(68, 108, 78, 0)`,
        )
      })
    },
    256,
    [2, 2],
  )
  const barkBump = bp(
    (ctx, w, h) => {
      bg(ctx, w, h, '#707070')
      const vals = [30, 210, 120]
      drawStrands(ctx, [w, h], bRng, [
        130,
        (i) => [`rgb(${vals[i % 3]},${vals[i % 3]},${vals[i % 3]})`, 2 + bRng() * 5],
      ])
    },
    256,
    [2, 2],
  )
  const leafClusterTex = mk(
    (ctx, w, h) => {
      bg(ctx, w, h, '#5c7066')
      sp(360, () => {
        const [lx, ly, rx, ry, ang] = [
          leafRng() * w,
          leafRng() * h,
          7 + leafRng() * 11,
          4 + leafRng() * 6,
          leafRng() * Math.PI * 2,
        ]
        const t = 115 + Math.floor(leafRng() * 120)
        ctx.save()
        ctx.translate(lx, ly)
        ctx.rotate(ang)
        ctx.fillStyle = `rgb(${Math.round(t * 0.88)}, ${t}, ${Math.round(t * 0.92)})`
        ctx.beginPath()
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = 'rgba(20, 32, 28, 0.42)'
        ctx.lineWidth = 1.1
        ctx.stroke()
        seg(ctx, [-rx * 0.7, 0, rx * 0.7, 0], 'rgba(255, 255, 255, 0.22)')
        ctx.restore()
      })
    },
    256,
    [2, 2],
  )
  const pineNeedleTex = mk(
    (ctx, w, h) => {
      bg(ctx, w, h, '#475955')
      ctx.lineWidth = 2.2
      sp(12, (row) => {
        const y0 = (row / 12) * h
        sp(10, (col) => {
          const [x0, t] = [((col + (row % 2) * 0.5) / 10) * w, 120 + Math.floor(pineRng() * 105)]
          ctx.strokeStyle = `rgb(${Math.round(t * 0.85)}, ${t}, ${Math.round(t * 0.94)})`
          for (let n = -5; n <= 5; n++) {
            const [a, len] = [
              Math.PI * 0.5 + n * 0.16 + (pineRng() - 0.5) * 0.08,
              14 + (5 - Math.abs(n)) * 2.4,
            ]
            seg(ctx, [x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len])
          }
        })
      })
    },
    256,
    [3, 2],
  )
  return { metalTex, barkTex, barkBump, leafClusterTex, pineNeedleTex }
}

const SLATE_SHADES = ['#323052', '#201e38', '#272542', '#323052', '#272542', '#201e38'] as const

function buildSlateAndPumpkin() {
  const slateRoofTex = mk(
    (ctx, w, h) => {
      bg(ctx, w, h, '#1d1c33')
      grid([10, 8], [w, h], ([cx, cy, rw, rh], rc) => {
        ctx.fillStyle = SLATE_SHADES[((rc % 6) + 6) % 6]
        ctx.beginPath()
        ctx.arc(cx, cy, rw * 0.54, 0, Math.PI)
        ctx.lineTo(cx - rw * 0.54, cy - rh * 0.52)
        ctx.lineTo(cx + rw * 0.54, cy - rh * 0.52)
        ctx.closePath()
        ctx.fill()
        arc(ctx, [cx, cy, rw * 0.51, 0.15, Math.PI - 0.15], 'rgba(186, 198, 240, 0.22)', 1.4)
      })
    },
    256,
    [2, 2],
  )
  const slateRoofBump = bp(
    (ctx, w, h) => {
      bg(ctx, w, h, '#303030')
      ctx.fillStyle = '#cccccc'
      grid([10, 8], [w, h], ([cx, cy, rw]) => {
        ctx.beginPath()
        ctx.arc(cx, cy, rw * 0.46, 0, Math.PI)
        ctx.fill()
      })
    },
    256,
    [2, 2],
  )
  const rng = mulberry32(1212)
  const ribFill = (ctx: Ctx2D, w: number, h: number, spec: string) =>
    sp(10, (i) =>
      lg(ctx, [(i * w) / 10, 0, ((i + 1) * w) / 10, 0], spec, [(i * w) / 10, 0, w / 10, h]),
    )
  const pumpkinTex = mk((ctx, w, h) => {
    bg(ctx, w, h, '#ea580c')
    ribFill(ctx, w, h, '0:#9a3412|0.25:#ea580c|0.55:#fb923c|1:#9a3412')
    dots(ctx, 260, (i) => [
      i % 2 === 0 ? 'rgba(124, 45, 18, 0.24)' : 'rgba(254, 215, 170, 0.16)',
      rng() * w,
      rng() * h,
      1 + rng() * 3,
    ])
  })
  const pumpkinBump = bp((ctx, w, h) => {
    bg(ctx, w, h, '#808080')
    ribFill(ctx, w, h, '0:#303030|0.5:#e0e0e0|1:#303030')
  }, 128)
  return { slateRoofTex, slateRoofBump, pumpkinTex, pumpkinBump }
}

export type SurfaceTextures = ReturnType<typeof createSurfaceTextures>

export function createSurfaceTextures() {
  return { ...buildWoodAndStone(), ...buildNatureTextures(), ...buildSlateAndPumpkin() }
}
