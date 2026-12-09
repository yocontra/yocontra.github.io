import { CanvasTexture, SRGBColorSpace } from 'three'

export function drawRangeRingCanvas(): CanvasTexture {
  const rCanvas = document.createElement('canvas')
  rCanvas.width = 512
  rCanvas.height = 512
  const rCtx = rCanvas.getContext('2d')
  if (rCtx) {
    const cx = 256
    const cy = 256
    const fill = rCtx.createRadialGradient(cx, cy, 48, cx, cy, 248)
    fill.addColorStop(0, 'rgba(255, 255, 255, 0.02)')
    fill.addColorStop(0.76, 'rgba(255, 255, 255, 0.08)')
    fill.addColorStop(0.94, 'rgba(255, 255, 255, 0.24)')
    fill.addColorStop(1, 'rgba(255, 255, 255, 0)')
    rCtx.fillStyle = fill
    rCtx.beginPath()
    rCtx.arc(cx, cy, 248, 0, Math.PI * 2)
    rCtx.fill()

    rCtx.strokeStyle = 'rgba(255, 255, 255, 0.96)'
    rCtx.lineWidth = 6
    rCtx.beginPath()
    rCtx.arc(cx, cy, 242, 0, Math.PI * 2)
    rCtx.stroke()

    rCtx.strokeStyle = 'rgba(255, 255, 255, 0.52)'
    rCtx.lineWidth = 2.5
    rCtx.setLineDash([14, 12])
    rCtx.beginPath()
    rCtx.arc(cx, cy, 224, 0, Math.PI * 2)
    rCtx.stroke()
    rCtx.setLineDash([])

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      const isCardinal = i % 6 === 0
      const r1 = isCardinal ? 212 : 228
      const r2 = 242
      rCtx.strokeStyle = isCardinal ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.6)'
      rCtx.lineWidth = isCardinal ? 4 : 2
      rCtx.beginPath()
      rCtx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
      rCtx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2)
      rCtx.stroke()
    }
  }
  const rangeRingTex = new CanvasTexture(rCanvas)
  rangeRingTex.colorSpace = SRGBColorSpace
  rangeRingTex.anisotropy = 8
  return rangeRingTex
}

export function drawShockReticleCanvas(): CanvasTexture {
  const sCanvas = document.createElement('canvas')
  sCanvas.width = 512
  sCanvas.height = 512
  const sCtx = sCanvas.getContext('2d')
  if (sCtx) {
    const cx = 256
    const cy = 256
    const wash = sCtx.createRadialGradient(cx, cy, 12, cx, cy, 246)
    wash.addColorStop(0, 'rgba(254, 240, 138, 0.36)')
    wash.addColorStop(0.45, 'rgba(245, 158, 11, 0.16)')
    wash.addColorStop(0.88, 'rgba(253, 224, 71, 0.28)')
    wash.addColorStop(1, 'rgba(253, 224, 71, 0)')
    sCtx.fillStyle = wash
    sCtx.beginPath()
    sCtx.arc(cx, cy, 246, 0, Math.PI * 2)
    sCtx.fill()

    sCtx.strokeStyle = 'rgba(254, 240, 138, 0.96)'
    sCtx.lineWidth = 7
    sCtx.beginPath()
    sCtx.arc(cx, cy, 240, 0, Math.PI * 2)
    sCtx.stroke()

    sCtx.strokeStyle = 'rgba(251, 191, 36, 0.72)'
    sCtx.lineWidth = 3
    sCtx.setLineDash([18, 10])
    sCtx.beginPath()
    sCtx.arc(cx, cy, 212, 0, Math.PI * 2)
    sCtx.stroke()
    sCtx.setLineDash([])

    sCtx.strokeStyle = 'rgba(255, 251, 235, 0.92)'
    sCtx.lineWidth = 4
    sCtx.beginPath()
    sCtx.arc(cx, cy, 66, 0, Math.PI * 2)
    sCtx.stroke()

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const inner = i % 2 === 0 ? 40 : 184
      const outer = i % 2 === 0 ? 112 : 240
      sCtx.lineWidth = i % 2 === 0 ? 4.5 : 3
      sCtx.beginPath()
      sCtx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner)
      sCtx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer)
      sCtx.stroke()
    }
  }
  const shockReticleTex = new CanvasTexture(sCanvas)
  shockReticleTex.colorSpace = SRGBColorSpace
  shockReticleTex.anisotropy = 8
  return shockReticleTex
}
