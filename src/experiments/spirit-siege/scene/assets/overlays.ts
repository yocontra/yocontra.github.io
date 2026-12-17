import { type CanvasTexture, ClampToEdgeWrapping } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import {
  strokeArc as arc,
  type Ctx2D,
  fillDot as dot,
  makeCanvasTex as mk,
  radGrad as rg,
  strokeSeg as seg,
  speckle as sp,
  strokeBox,
} from './textures.ts'

const SPOKES = { fire: 8, ice: 8, zap: 6, sun: 12 } as const
const clampEdge = (t: CanvasTexture): CanvasTexture => {
  t.wrapS = ClampToEdgeWrapping
  t.wrapT = ClampToEdgeWrapping
  return t
}

export function drawSpokes(
  ctx: Ctx2D,
  [cx, cy, n]: readonly [number, number, number],
  [r1Fn, r2Fn]: readonly [(i: number) => number, (i: number) => number],
  styleFn?: (i: number) => readonly [string?, number?],
): void {
  sp(n, (i) => {
    const a = (i / n) * Math.PI * 2
    const st = styleFn?.(i)
    seg(
      ctx,
      [
        cx + Math.cos(a) * r1Fn(i),
        cy + Math.sin(a) * r1Fn(i),
        cx + Math.cos(a) * r2Fn(i),
        cy + Math.sin(a) * r2Fn(i),
      ],
      st?.[0],
      st?.[1],
    )
  })
}

function polyPath(ctx: Ctx2D, count: number, ptFn: (i: number) => [number, number], close = true) {
  ctx.beginPath()
  sp(count, (i) => {
    const [x, y] = ptFn(i)
    if (i === 0) {
      ctx.moveTo(x, y)
    } else {
      ctx.lineTo(x, y)
    }
  })
  if (close) {
    ctx.closePath()
  }
}

function drawMossStrand(
  ctx: Ctx2D,
  rng: () => number,
  si: number,
  [w, h]: readonly [number, number],
) {
  const [baseX, maxLen] = [
    w * (0.14 + (si / 8) * 0.72) + (rng() - 0.5) * 14,
    h * (0.48 + (1 - Math.abs(si - 4) / 4.5) * 0.44 + (rng() - 0.5) * 0.12),
  ]
  const [swayFreq, swayAmp, phase] = [2.4 + rng() * 2.2, 6 + rng() * 10, rng() * Math.PI * 2]
  sp(28, (k) => {
    const u = k / 27
    const [y, x] = [u * maxLen, baseX + Math.sin(u * Math.PI * swayFreq + phase) * swayAmp * u]
    const [r, shade] = [Math.max(2.2, (1 - u * 0.78) * (13 + Math.sin(u * 14 + si) * 4)), rng()]
    let mossFill = 'rgba(84, 110, 98, 0.88)'
    if (shade < 0.3) {
      mossFill = 'rgba(176, 198, 186, 0.92)'
    } else if (shade < 0.65) {
      mossFill = 'rgba(132, 158, 144, 0.9)'
    }
    ctx.fillStyle = mossFill
    ctx.beginPath()
    ctx.ellipse(
      x + (rng() - 0.5) * 5,
      y,
      r * (0.62 + rng() * 0.4),
      r * (1.1 + rng() * 0.45),
      (rng() - 0.5) * 0.5,
      0,
      Math.PI * 2,
    )
    ctx.fill()
    if (k % 2 === 0 && u < 0.92) {
      ctx.strokeStyle = k % 4 === 0 ? 'rgba(196, 216, 206, 0.86)' : 'rgba(112, 138, 125, 0.84)'
      ctx.lineWidth = Math.max(1.2, (1 - u) * 2.6)
      const side = k % 4 === 0 ? 1 : -1
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(
        x + side * (r * 0.9 + 5),
        y + 5,
        x + side * (r * 0.65 + 4),
        y + 13 + rng() * 7,
      )
      ctx.stroke()
    }
  })
}

function makeTowerRuneTex(
  primary: string,
  secondary: string,
  motif: keyof typeof SPOKES,
): CanvasTexture {
  return mk((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const [cx, cy, rad, spokes] = [w / 2, h / 2, w * 0.46, SPOKES[motif]]
    rg(
      ctx,
      [cx, cy, rad * 0.25, rad, rad],
      `0:rgba(0,0,0,0)|0.65:${primary}30|0.92:${secondary}55|1:rgba(0,0,0,0)`,
    )
    arc(ctx, [cx, cy, rad * 0.9], primary, 4)
    ctx.setLineDash([10, 8])
    arc(ctx, [cx, cy, rad * 0.76], secondary, 2)
    ctx.setLineDash([])
    ctx.fillStyle = primary
    sp(spokes, (i) => {
      const a = (i / spokes) * Math.PI * 2
      const [x1, y1] = [cx + Math.cos(a) * rad * 0.74, cy + Math.sin(a) * rad * 0.74]
      seg(ctx, [x1, y1, cx + Math.cos(a) * rad * 0.96, cy + Math.sin(a) * rad * 0.96], undefined, 3)
      if (motif === 'fire' || motif === 'sun') {
        dot(ctx, cx + Math.cos(a) * rad * 0.84, cy + Math.sin(a) * rad * 0.84, 4)
      } else if (motif === 'ice') {
        const [mx, my] = [cx + Math.cos(a) * rad * 0.86, cy + Math.sin(a) * rad * 0.86]
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(mx + Math.cos(a + 0.6) * 8, my + Math.sin(a + 0.6) * 8)
        ctx.lineTo(mx, my)
        ctx.lineTo(mx + Math.cos(a - 0.6) * 8, my + Math.sin(a - 0.6) * 8)
        ctx.stroke()
      } else {
        const aNext = ((i + 0.5) / spokes) * Math.PI * 2
        seg(
          ctx,
          [x1, y1, cx + Math.cos(aNext) * rad * 0.86, cy + Math.sin(aNext) * rad * 0.86],
          undefined,
          2.2,
        )
      }
    })
  })
}

export function buildRunesAndOverlays() {
  const impactBurstTex = mk((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const [cx, cy, rad] = [w / 2, h / 2, w * 0.47]
    rg(
      ctx,
      [cx, cy, rad * 0.16, rad, rad],
      '0:rgba(255,255,255,0.12)|0.42:rgba(255,255,255,0.3)|0.72:rgba(255,255,255,0.96)|0.86:rgba(255,255,255,0.58)|0.96:rgba(255,255,255,0.15)|1:rgba(255,255,255,0)',
    )
    arc(ctx, [cx, cy, rad * 0.72], 'rgba(255,255,255,0.95)', 5.5)
    ctx.setLineDash([16, 12])
    arc(ctx, [cx, cy, rad * 0.54], 'rgba(255,255,255,0.65)', 3)
    ctx.setLineDash([])
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)'
    ctx.lineCap = 'round'
    drawSpokes(
      ctx,
      [cx, cy, 24],
      [(i) => rad * (i % 2 === 0 ? 0.44 : 0.64), (i) => rad * (i % 2 === 0 ? 0.97 : 0.87)],
      (i) => ['rgba(255, 255, 255, 0.94)', i % 2 === 0 ? 4.5 : 2.5],
    )
  })
  const acidPoolTex = mk((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const [cx, cy, rad, rng] = [w / 2, h / 2, w * 0.46, mulberry32(909)]
    rg(
      ctx,
      [cx, cy, rad * 0.1, rad, rad],
      '0:rgba(236, 253, 245, 0.92)|0.36:rgba(110, 231, 183, 0.84)|0.72:rgba(16, 185, 129, 0.64)|0.9:rgba(6, 95, 70, 0.35)|1:rgba(6, 78, 59, 0)',
      false,
    )
    polyPath(ctx, 28, (i) => {
      const a = (i / 28) * Math.PI * 2
      const wobble = rad * (0.8 + Math.sin(a * 5) * 0.09 + Math.cos(a * 3) * 0.07)
      return [cx + Math.cos(a) * wobble, cy + Math.sin(a) * wobble]
    })
    ctx.fill()
    ctx.strokeStyle = 'rgba(190, 242, 100, 0.72)'
    ctx.lineWidth = 4
    ctx.stroke()
    sp(3, (ringIdx) => {
      const r = rad * (0.28 + ringIdx * 0.2)
      ctx.setLineDash([28, 22])
      arc(ctx, [cx, cy, r], 'rgba(220, 252, 231, 0.42)', 2.5)
    })
    ctx.setLineDash([])
    sp(18, () => {
      const [ba, br, sz] = [rng() * Math.PI * 2, rng() * rad * 0.66, 5 + rng() * 12]
      const [bx, by] = [cx + Math.cos(ba) * br, cy + Math.sin(ba) * br]
      arc(ctx, [bx, by, sz], 'rgba(236, 253, 245, 0.86)', 2.4)
      ctx.fillStyle = 'rgba(217, 249, 157, 0.56)'
      dot(ctx, bx - sz * 0.28, by - sz * 0.28, sz * 0.34)
    })
  })
  const spanishMossTex = clampEdge(
    mk((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      const rng = mulberry32(1407)
      sp(9, (s) => drawMossStrand(ctx, rng, s, [w, h]))
      rg(
        ctx,
        [w * 0.5, 28, 8, w * 0.42, 0],
        '0:rgba(118, 144, 130, 0.94)|0.65:rgba(92, 118, 106, 0.78)|1:rgba(92, 118, 106, 0)',
        false,
      )
      ctx.beginPath()
      ctx.ellipse(w * 0.5, 22, w * 0.4, 24, 0, 0, Math.PI * 2)
      ctx.fill()
    }),
  )
  const cobbleCornerMedallionTex = clampEdge(
    mk((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      const [cx, cy, rad] = [w / 2, h / 2, w * 0.44]
      ctx.fillStyle = 'rgba(22, 26, 36, 0.85)'
      dot(ctx, cx, cy, rad)
      sp(12, (i) => {
        const [a0, a1] = [(i / 12) * Math.PI * 2 + 0.04, ((i + 1) / 12) * Math.PI * 2 - 0.04]
        ctx.fillStyle = i % 2 === 0 ? '#748096' : '#616d82'
        ctx.beginPath()
        ctx.arc(cx, cy, rad * 0.92, a0, a1)
        ctx.arc(cx, cy, rad * 0.62, a1, a0, true)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)'
        ctx.lineWidth = 1.5
        ctx.stroke()
      })
      const drawPoly = (
        sides: number,
        rotOff: number,
        rFn: (i: number) => number,
        fill: string,
      ) => {
        ctx.fillStyle = fill
        polyPath(ctx, sides, (i) => {
          const [a, r] = [(i / sides) * Math.PI * 2 + rotOff, rFn(i)]
          return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
        })
        ctx.fill()
      }
      drawPoly(8, Math.PI / 8, () => rad * 0.56, '#485266')
      drawPoly(8, 0, (i) => (i % 2 === 0 ? rad * 0.44 : rad * 0.14), '#9c834c')
      arc(ctx, [cx, cy, rad * 0.58], 'rgba(170, 146, 94, 0.72)', 3.5)
      ctx.fillStyle = '#363d4d'
      dot(ctx, cx, cy, rad * 0.09)
    }),
  )
  const stormGrateTex = clampEdge(
    mk((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#242936'
      ctx.fillRect(6, 6, w - 12, h - 12)
      strokeBox(ctx, [w, h], 8, ['#475569', 3])
      ctx.fillStyle = '#090b12'
      ctx.fillRect(18, 18, w - 36, h - 36)
      ctx.fillStyle = '#333b4d'
      const bw = (w - 36) / 6
      sp(6, (i) => ctx.fillRect(18 + i * bw + 3, 18, bw * 0.42, h - 36))
      ctx.fillRect(18, h * 0.5 - 4, w - 36, 8)
    }, 128),
  )
  return {
    fireRuneTex: makeTowerRuneTex('#fb923c', '#fef08a', 'fire'),
    iceRuneTex: makeTowerRuneTex('#38bdf8', '#e0f2fe', 'ice'),
    zapRuneTex: makeTowerRuneTex('#c084fc', '#67e8f9', 'zap'),
    sunRuneTex: makeTowerRuneTex('#facc15', '#a7f3d0', 'sun'),
    impactBurstTex,
    acidPoolTex,
    spanishMossTex,
    cobbleCornerMedallionTex,
    stormGrateTex,
  }
}
