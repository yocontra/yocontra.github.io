import type { CanvasTexture } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import { createRuneAndOverlayTextures, type RuneAndOverlayTextures } from './runeTextures.ts'
import { makeCanvasTex } from './textures.ts'

function buildArchitecturalTextures() {
  const brassRng = mulberry32(1208)
  const brassTex = makeCanvasTex((ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, w, h)
    gr.addColorStop(0, '#e5c158')
    gr.addColorStop(0.5, '#c89b3c')
    gr.addColorStop(1, '#9e7222')
    ctx.fillStyle = gr
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 245, 200, 0.16)' : 'rgba(60, 36, 8, 0.14)'
      ctx.fillRect(0, brassRng() * h, w, 1 + brassRng() * 2)
    }
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = 'rgba(42, 74, 62, 0.12)'
      ctx.beginPath()
      ctx.arc(brassRng() * w, brassRng() * h, 3 + brassRng() * 9, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  const ironRng = mulberry32(1209)
  const wroughtIronTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#262938'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 420; i++) {
        const v = 22 + Math.floor(ironRng() * 44)
        ctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 12}, 0.48)`
        ctx.beginPath()
        ctx.arc(ironRng() * w, ironRng() * h, 2 + ironRng() * 6, 0, Math.PI * 2)
        ctx.fill()
      }
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.12)'
        ctx.fillRect(ironRng() * w, ironRng() * h, 8 + ironRng() * 14, 1.5)
      }
    },
    256,
    [2, 2],
  )

  const plasterRng = mulberry32(1210)
  const plasterTrimTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#c8c4cf'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 520; i++) {
        const v = 165 + Math.floor(plasterRng() * 55)
        ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v + 4}, 0.25)`
        ctx.beginPath()
        ctx.arc(plasterRng() * w, plasterRng() * h, 2 + plasterRng() * 8, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.strokeStyle = 'rgba(55, 50, 72, 0.22)'
      ctx.lineWidth = 1.4
      for (let k = 0; k < 18; k++) {
        const sx = plasterRng() * w
        const sy = plasterRng() * h
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(sx + (plasterRng() - 0.5) * 28, sy + 12 + plasterRng() * 26)
        ctx.stroke()
      }
    },
    256,
    [2, 2],
  )

  const velRng = mulberry32(1211)
  const velvetTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#9ca3af'
      ctx.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'
        ctx.fillRect(0, y, w, 2)
      }
      for (let x = 0; x < w; x += 4) {
        ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)'
        ctx.fillRect(x, 0, 2, h)
      }
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)'
        ctx.fillRect(velRng() * w, velRng() * h, 3, 3)
      }
    },
    128,
    [2, 2],
  )

  return { brassTex, wroughtIronTex, plasterTrimTex, velvetTex }
}

function buildOrganicMaterialTextures() {
  const porcRng = mulberry32(1213)
  const porcelainTex = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#f5eee2'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(180,165,148,0.16)'
      ctx.beginPath()
      ctx.arc(porcRng() * w, porcRng() * h, 8 + porcRng() * 18, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.strokeStyle = 'rgba(107, 33, 168, 0.34)'
    ctx.lineWidth = 1.4
    for (let c = 0; c < 18; c++) {
      let cx = porcRng() * w
      let cy = porcRng() * h
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      for (let s = 0; s < 4; s++) {
        cx += (porcRng() - 0.5) * 44
        cy += (porcRng() - 0.5) * 44
        ctx.lineTo(cx, cy)
      }
      ctx.stroke()
    }
  })

  const botRng = mulberry32(1214)
  const foliageBladeTex = makeCanvasTex((ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#c8d6cc')
    g.addColorStop(0.55, '#eef5ef')
    g.addColorStop(1, '#98b0a0')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 42; i++) {
      const x = (i / 42) * w
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(15, 35, 25, 0.2)'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + (botRng() - 0.5) * 8, h)
      ctx.stroke()
    }
  }, 128)

  const boneRng = mulberry32(1215)
  const boneTex = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#ece4d0'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 114, 88, 0.16)' : 'rgba(255, 252, 240, 0.22)'
      ctx.fillRect(boneRng() * w, boneRng() * h, 2 + boneRng() * 8, 1.5)
    }
  }, 128)

  const mossRng = mulberry32(1216)
  const mossStoneTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#5a6578'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 480; i++) {
        const v = 58 + Math.floor(mossRng() * 58)
        ctx.fillStyle = `rgb(${v}, ${v + 6}, ${v + 15})`
        ctx.beginPath()
        ctx.arc(mossRng() * w, mossRng() * h, 2 + mossRng() * 9, 0, Math.PI * 2)
        ctx.fill()
      }
      for (let m = 0; m < 36; m++) {
        const mx = mossRng() * w
        const my = mossRng() * h
        const mr = 8 + mossRng() * 18
        const mg = ctx.createRadialGradient(mx, my, 2, mx, my, mr)
        mg.addColorStop(0, 'rgba(54, 112, 82, 0.56)')
        mg.addColorStop(1, 'rgba(54, 112, 82, 0)')
        ctx.fillStyle = mg
        ctx.beginPath()
        ctx.arc(mx, my, mr, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    256,
    [2, 2],
  )

  const coachRng = mulberry32(1217)
  const leatherCoachTex = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#252136'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)'
    ctx.lineWidth = 3
    ctx.strokeRect(10, 10, w - 20, h - 20)
    ctx.strokeStyle = 'rgba(10, 8, 18, 0.65)'
    ctx.lineWidth = 4
    ctx.strokeRect(18, 18, w - 36, h - 36)
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.14)'
      ctx.beginPath()
      ctx.arc(coachRng() * w, coachRng() * h, 1.5 + coachRng() * 3, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  return { porcelainTex, foliageBladeTex, boneTex, mossStoneTex, leatherCoachTex }
}

function buildClockAndSunTextures() {
  const clockFaceTex = makeCanvasTex((ctx, w, h) => {
    const cx = w / 2
    const cy = h / 2
    const rad = w * 0.46
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, rad)
    grad.addColorStop(0, '#ffffff')
    grad.addColorStop(0.75, '#e0f2fe')
    grad.addColorStop(1, '#bae6fd')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(cx, cy, rad, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#0369a1'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, rad * 0.68, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(cx, cy, rad * 0.94, 0, Math.PI * 2)
    ctx.stroke()
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    ctx.fillStyle = '#0f172a'
    ctx.font = 'bold 20px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2
      ctx.fillText(numerals[i], cx + Math.cos(a) * rad * 0.8, cy + Math.sin(a) * rad * 0.8)
    }
  })

  const sunAuraTex = makeCanvasTex((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const cx = w / 2
    const cy = h / 2
    const rad = w * 0.47
    const bg = ctx.createRadialGradient(cx, cy, rad * 0.2, cx, cy, rad)
    bg.addColorStop(0, 'rgba(254, 240, 138, 0.03)')
    bg.addColorStop(0.82, 'rgba(251, 191, 36, 0.12)')
    bg.addColorStop(0.95, 'rgba(254, 249, 195, 0.42)')
    bg.addColorStop(1, 'rgba(254, 249, 195, 0)')
    ctx.fillStyle = bg
    ctx.beginPath()
    ctx.arc(cx, cy, rad, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, rad * 0.94, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)'
    ctx.lineWidth = 2
    ctx.setLineDash([14, 10])
    ctx.beginPath()
    ctx.arc(cx, cy, rad * 0.84, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const r1 = rad * (i % 2 === 0 ? 0.78 : 0.86)
      const r2 = rad * 0.95
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2)
      ctx.stroke()
    }
  })

  return { clockFaceTex, sunAuraTex }
}

function buildClothAndArmorTextures() {
  const ghostClothTex = makeCanvasTex((ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, 0, h)
    gr.addColorStop(0, '#ffffff')
    gr.addColorStop(0.62, '#e2e8f0')
    gr.addColorStop(0.88, '#94a3b8')
    gr.addColorStop(1, '#ffffff')
    ctx.fillStyle = gr
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * w
      const grad = ctx.createLinearGradient(x, 0, x + w / 16, 0)
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.24)')
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.18)')
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.24)')
      ctx.fillStyle = grad
      ctx.fillRect(x, 0, w / 16, h)
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
    ctx.lineWidth = 4
    ctx.beginPath()
    for (let x = 0; x <= w; x += 16) {
      const y = h * 0.86 + (x % 32 === 0 ? -7 : 7)
      if (x === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    }
    ctx.stroke()
  })

  const bossMantleTex = makeCanvasTex(
    (ctx, w, h) => {
      const gr = ctx.createLinearGradient(0, 0, 0, h)
      gr.addColorStop(0, '#881337')
      gr.addColorStop(0.75, '#4c0519')
      gr.addColorStop(1, '#fbbf24')
      ctx.fillStyle = gr
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)'
      ctx.lineWidth = 2.5
      const step = 32
      for (let y = 16; y < h - 32; y += step) {
        for (let x = 0; x < w; x += step) {
          ctx.beginPath()
          ctx.moveTo(x + step * 0.5, y - 10)
          ctx.lineTo(x + step * 0.85, y)
          ctx.lineTo(x + step * 0.5, y + 10)
          ctx.lineTo(x + step * 0.15, y)
          ctx.closePath()
          ctx.stroke()
        }
      }
      ctx.fillStyle = '#f59e0b'
      ctx.fillRect(0, h - 24, w, 10)
      ctx.fillStyle = '#fef08a'
      ctx.fillRect(0, h - 28, w, 4)
    },
    256,
    [2, 1],
  )

  const shipSailTex = makeCanvasTex((ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h)
    bg.addColorStop(0, '#ccfbf1')
    bg.addColorStop(0.55, '#5eead4')
    bg.addColorStop(1, '#115e59')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)'
    ctx.lineWidth = 2.5
    for (let x = 32; x < w; x += 32) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    for (let y = 52; y < h; y += 52) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
    const cx = w / 2
    const cy = h * 0.46
    ctx.strokeStyle = '#042f2e'
    ctx.lineWidth = 7
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + Math.PI / 4
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * -72, cy + Math.sin(a) * -72)
      ctx.lineTo(cx + Math.cos(a) * 72, cy + Math.sin(a) * 72)
      ctx.stroke()
    }
    ctx.fillStyle = '#042f2e'
    ctx.beginPath()
    ctx.arc(cx, cy - 8, 42, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(cx - 24, cy + 16, 48, 28)
    ctx.fillStyle = '#fef08a'
    ctx.beginPath()
    ctx.arc(cx - 16, cy - 8, 10, 0, Math.PI * 2)
    ctx.arc(cx + 16, cy - 8, 10, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(cx, cy + 2)
    ctx.lineTo(cx - 6, cy + 16)
    ctx.lineTo(cx + 6, cy + 16)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#5eead4'
    for (let tx = -14; tx <= 14; tx += 14) {
      ctx.fillRect(cx + tx - 3, cy + 30, 6, 14)
    }
  })

  const ironFurnaceTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#334155'
      ctx.fillRect(0, 0, w, h)
      for (let r = 0; r < 4; r++) {
        const y = r * (h / 4)
        ctx.fillStyle = r % 2 === 0 ? '#475569' : '#3b485c'
        ctx.fillRect(0, y + 3, w, h / 4 - 6)
        ctx.fillStyle = '#f97316'
        ctx.fillRect(0, y, w, 3)
        ctx.fillStyle = '#cbd5e1'
        for (let rx = 16; rx < w; rx += 32) {
          ctx.beginPath()
          ctx.arc(rx, y + 14, 4, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    },
    256,
    [2, 1],
  )

  return { ghostClothTex, bossMantleTex, shipSailTex, ironFurnaceTex }
}

export interface MaterialTextures extends RuneAndOverlayTextures {
  brassTex: CanvasTexture
  wroughtIronTex: CanvasTexture
  plasterTrimTex: CanvasTexture
  velvetTex: CanvasTexture
  porcelainTex: CanvasTexture
  foliageBladeTex: CanvasTexture
  boneTex: CanvasTexture
  mossStoneTex: CanvasTexture
  leatherCoachTex: CanvasTexture
  clockFaceTex: CanvasTexture
  sunAuraTex: CanvasTexture
  ghostClothTex: CanvasTexture
  bossMantleTex: CanvasTexture
  shipSailTex: CanvasTexture
  ironFurnaceTex: CanvasTexture
}

export function createMaterialTextures(): MaterialTextures {
  return {
    ...buildArchitecturalTextures(),
    ...buildOrganicMaterialTextures(),
    ...buildClockAndSunTextures(),
    ...buildClothAndArmorTextures(),
    ...createRuneAndOverlayTextures(),
  }
}
