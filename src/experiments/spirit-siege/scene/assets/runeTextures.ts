import { type CanvasTexture, ClampToEdgeWrapping } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import { makeCanvasTex } from './textures.ts'

function makeTowerRuneTex(
  primary: string,
  secondary: string,
  motif: 'fire' | 'ice' | 'zap' | 'sun',
): CanvasTexture {
  return makeCanvasTex((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const cx = w / 2
    const cy = h / 2
    const rad = w * 0.46
    const gr = ctx.createRadialGradient(cx, cy, rad * 0.25, cx, cy, rad)
    gr.addColorStop(0, 'rgba(0,0,0,0)')
    gr.addColorStop(0.65, `${primary}30`)
    gr.addColorStop(0.92, `${secondary}55`)
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gr
    ctx.beginPath()
    ctx.arc(cx, cy, rad, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = primary
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, rad * 0.9, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = secondary
    ctx.lineWidth = 2
    ctx.setLineDash([10, 8])
    ctx.beginPath()
    ctx.arc(cx, cy, rad * 0.76, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])

    let spokes = 8
    if (motif === 'sun') {
      spokes = 12
    } else if (motif === 'zap') {
      spokes = 6
    }
    ctx.strokeStyle = secondary
    ctx.fillStyle = primary
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2
      const x1 = cx + Math.cos(a) * rad * 0.74
      const y1 = cy + Math.sin(a) * rad * 0.74
      const x2 = cx + Math.cos(a) * rad * 0.96
      const y2 = cy + Math.sin(a) * rad * 0.96
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
      if (motif === 'fire' || motif === 'sun') {
        ctx.beginPath()
        ctx.arc(cx + Math.cos(a) * rad * 0.84, cy + Math.sin(a) * rad * 0.84, 4, 0, Math.PI * 2)
        ctx.fill()
      } else if (motif === 'ice') {
        const mx = cx + Math.cos(a) * rad * 0.86
        const my = cy + Math.sin(a) * rad * 0.86
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(mx + Math.cos(a + 0.6) * 8, my + Math.sin(a + 0.6) * 8)
        ctx.lineTo(mx, my)
        ctx.lineTo(mx + Math.cos(a - 0.6) * 8, my + Math.sin(a - 0.6) * 8)
        ctx.stroke()
      } else {
        const aNext = ((i + 0.5) / spokes) * Math.PI * 2
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(cx + Math.cos(aNext) * rad * 0.86, cy + Math.sin(aNext) * rad * 0.86)
        ctx.stroke()
      }
    }
  })
}

function buildImpactAndAcidTextures() {
  const impactBurstTex = makeCanvasTex((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const cx = w / 2
    const cy = h / 2
    const rad = w * 0.47
    const grad = ctx.createRadialGradient(cx, cy, rad * 0.42, cx, cy, rad)
    grad.addColorStop(0, 'rgba(255,255,255,0)')
    grad.addColorStop(0.55, 'rgba(255,255,255,0.22)')
    grad.addColorStop(0.84, 'rgba(255,255,255,0.92)')
    grad.addColorStop(0.95, 'rgba(255,255,255,0.35)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(cx, cy, rad, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const inner = rad * (i % 2 === 0 ? 0.56 : 0.7)
      const outer = rad * (i % 2 === 0 ? 0.96 : 0.88)
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner)
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer)
      ctx.stroke()
    }
  })

  const acidPoolTex = makeCanvasTex((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const cx = w / 2
    const cy = h / 2
    const rad = w * 0.46
    const rng = mulberry32(909)
    const g = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad)
    g.addColorStop(0, 'rgba(220, 252, 231, 0.85)')
    g.addColorStop(0.42, 'rgba(52, 211, 153, 0.78)')
    g.addColorStop(0.78, 'rgba(16, 185, 129, 0.55)')
    g.addColorStop(1, 'rgba(6, 78, 59, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2
      const wobble = rad * (0.78 + Math.sin(a * 5) * 0.1 + Math.cos(a * 3) * 0.08)
      const px = cx + Math.cos(a) * wobble
      const py = cy + Math.sin(a) * wobble
      if (i === 0) {
        ctx.moveTo(px, py)
      } else {
        ctx.lineTo(px, py)
      }
    }
    ctx.closePath()
    ctx.fill()
    for (let b = 0; b < 14; b++) {
      const ba = rng() * Math.PI * 2
      const br = rng() * rad * 0.62
      const bx = cx + Math.cos(ba) * br
      const by = cy + Math.sin(ba) * br
      const sz = 5 + rng() * 11
      ctx.strokeStyle = 'rgba(236, 253, 245, 0.78)'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.arc(bx, by, sz, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = 'rgba(190, 242, 100, 0.45)'
      ctx.beginPath()
      ctx.arc(bx - sz * 0.28, by - sz * 0.28, sz * 0.3, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  return { impactBurstTex, acidPoolTex }
}

function drawMossStrand(
  ctx: CanvasRenderingContext2D,
  rng: () => number,
  strandIdx: number,
  dims: [number, number],
): void {
  const [w, h] = dims
  const strandCount = 9
  const baseX = w * (0.14 + (strandIdx / (strandCount - 1)) * 0.72) + (rng() - 0.5) * 14
  const maxLen =
    h *
    (0.48 + (1 - Math.abs(strandIdx - (strandCount - 1) * 0.5) / 4.5) * 0.44 + (rng() - 0.5) * 0.12)
  const swayFreq = 2.4 + rng() * 2.2
  const swayAmp = 6 + rng() * 10
  const phase = rng() * Math.PI * 2

  for (let k = 0; k < 28; k++) {
    const u = k / 27
    const y = u * maxLen
    const x = baseX + Math.sin(u * Math.PI * swayFreq + phase) * swayAmp * u
    const r = Math.max(2.2, (1 - u * 0.78) * (13 + Math.sin(u * 14 + strandIdx) * 4))
    const shade = rng()
    let fill = 'rgba(84, 110, 98, 0.88)'
    if (shade < 0.3) {
      fill = 'rgba(176, 198, 186, 0.92)'
    } else if (shade < 0.65) {
      fill = 'rgba(132, 158, 144, 0.9)'
    }
    ctx.fillStyle = fill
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
  }
}

function buildMossAndRoadTextures() {
  const spanishMossTex = makeCanvasTex((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const rng = mulberry32(1407)
    for (let s = 0; s < 9; s++) {
      drawMossStrand(ctx, rng, s, [w, h])
    }
    const topGrad = ctx.createRadialGradient(w * 0.5, 16, 8, w * 0.5, 28, w * 0.42)
    topGrad.addColorStop(0, 'rgba(118, 144, 130, 0.94)')
    topGrad.addColorStop(0.65, 'rgba(92, 118, 106, 0.78)')
    topGrad.addColorStop(1, 'rgba(92, 118, 106, 0)')
    ctx.fillStyle = topGrad
    ctx.beginPath()
    ctx.ellipse(w * 0.5, 22, w * 0.4, 24, 0, 0, Math.PI * 2)
    ctx.fill()
  })
  spanishMossTex.wrapS = ClampToEdgeWrapping
  spanishMossTex.wrapT = ClampToEdgeWrapping

  const cobbleCornerMedallionTex = makeCanvasTex((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const cx = w / 2
    const cy = h / 2
    const rad = w * 0.44
    ctx.fillStyle = 'rgba(22, 26, 36, 0.85)'
    ctx.beginPath()
    ctx.arc(cx, cy, rad, 0, Math.PI * 2)
    ctx.fill()
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2 + 0.04
      const a1 = ((i + 1) / 12) * Math.PI * 2 - 0.04
      ctx.fillStyle = i % 2 === 0 ? '#748096' : '#616d82'
      ctx.beginPath()
      ctx.arc(cx, cy, rad * 0.92, a0, a1)
      ctx.arc(cx, cy, rad * 0.62, a1, a0, true)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
    ctx.fillStyle = '#485266'
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8
      const px = cx + Math.cos(a) * rad * 0.56
      const py = cy + Math.sin(a) * rad * 0.56
      if (i === 0) {
        ctx.moveTo(px, py)
      } else {
        ctx.lineTo(px, py)
      }
    }
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#9c834c'
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const r = i % 2 === 0 ? rad * 0.44 : rad * 0.14
      const px = cx + Math.cos(a) * r
      const py = cy + Math.sin(a) * r
      if (i === 0) {
        ctx.moveTo(px, py)
      } else {
        ctx.lineTo(px, py)
      }
    }
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(170, 146, 94, 0.72)'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.arc(cx, cy, rad * 0.58, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#363d4d'
    ctx.beginPath()
    ctx.arc(cx, cy, rad * 0.09, 0, Math.PI * 2)
    ctx.fill()
  })
  cobbleCornerMedallionTex.wrapS = ClampToEdgeWrapping
  cobbleCornerMedallionTex.wrapT = ClampToEdgeWrapping

  const stormGrateTex = makeCanvasTex((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#242936'
    ctx.fillRect(6, 6, w - 12, h - 12)
    ctx.strokeStyle = '#475569'
    ctx.lineWidth = 3
    ctx.strokeRect(8, 8, w - 16, h - 16)
    ctx.fillStyle = '#090b12'
    ctx.fillRect(18, 18, w - 36, h - 36)
    ctx.fillStyle = '#333b4d'
    const bw = (w - 36) / 6
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(18 + i * bw + 3, 18, bw * 0.42, h - 36)
    }
    ctx.fillRect(18, h * 0.5 - 4, w - 36, 8)
  }, 128)
  stormGrateTex.wrapS = ClampToEdgeWrapping
  stormGrateTex.wrapT = ClampToEdgeWrapping

  return { spanishMossTex, cobbleCornerMedallionTex, stormGrateTex }
}

export interface RuneAndOverlayTextures {
  fireRuneTex: CanvasTexture
  iceRuneTex: CanvasTexture
  zapRuneTex: CanvasTexture
  sunRuneTex: CanvasTexture
  impactBurstTex: CanvasTexture
  acidPoolTex: CanvasTexture
  spanishMossTex: CanvasTexture
  cobbleCornerMedallionTex: CanvasTexture
  stormGrateTex: CanvasTexture
}

export function createRuneAndOverlayTextures(): RuneAndOverlayTextures {
  return {
    fireRuneTex: makeTowerRuneTex('#fb923c', '#fef08a', 'fire'),
    iceRuneTex: makeTowerRuneTex('#38bdf8', '#e0f2fe', 'ice'),
    zapRuneTex: makeTowerRuneTex('#c084fc', '#67e8f9', 'zap'),
    sunRuneTex: makeTowerRuneTex('#facc15', '#a7f3d0', 'sun'),
    ...buildImpactAndAcidTextures(),
    ...buildMossAndRoadTextures(),
  }
}
