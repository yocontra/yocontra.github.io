import type { CanvasTexture } from 'three'
import { enhanceCanvasTexture, makeCanvas } from './canvasUtils.ts'

/**
 * Custom painted luminous Arcane Floor Sigil texture with concentric compass rings,
 * 8-point star geometry, and mystic tick marks for Ritual Altars, Hearth Pedestal & Caretaker aura.
 */
export function createArcaneFloorSigilTexture(hexColor = '#fbbf24'): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256)
    const cx = 128
    const cy = 128

    const wash = ctx.createRadialGradient(cx, cy, 40, cx, cy, 120)
    wash.addColorStop(0, 'rgba(255,255,255,0)')
    wash.addColorStop(0.75, 'rgba(255,255,255,0.12)')
    wash.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = wash
    ctx.beginPath()
    ctx.arc(cx, cy, 120, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = hexColor
    ctx.fillStyle = hexColor

    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, 114, 0, Math.PI * 2)
    ctx.stroke()

    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, 98, 0, Math.PI * 2)
    ctx.stroke()

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      const major = i % 3 === 0
      ctx.lineWidth = major ? 3.5 : 1.5
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * (major ? 96 : 102), cy + Math.sin(a) * (major ? 96 : 102))
      ctx.lineTo(cx + Math.cos(a) * 114, cy + Math.sin(a) * 114)
      ctx.stroke()
    }

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2
      const px = cx + Math.cos(a) * 106
      const py = cy + Math.sin(a) * 106
      ctx.beginPath()
      ctx.arc(px, py, 5.5, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.lineWidth = 2.5
    ctx.setLineDash([10, 8])
    ctx.beginPath()
    ctx.arc(cx, cy, 76, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
  }
  return enhanceCanvasTexture(canvas, true)
}

function paintAmberAltarEmblem(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#92400e'
  ctx.fillRect(102, 46, 52, 24)
  ctx.strokeStyle = '#fbbf24'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.roundRect(74, 72, 108, 126, 28)
  ctx.fillStyle = 'rgba(120, 53, 15, 0.55)'
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#f59e0b'
  ctx.beginPath()
  ctx.moveTo(128, 88)
  ctx.quadraticCurveTo(162, 128, 154, 158)
  ctx.quadraticCurveTo(148, 184, 128, 184)
  ctx.quadraticCurveTo(108, 184, 102, 158)
  ctx.quadraticCurveTo(94, 128, 128, 88)
  ctx.fill()
  ctx.fillStyle = '#fef9c3'
  ctx.beginPath()
  ctx.ellipse(128, 152, 16, 22, 0, 0, Math.PI * 2)
  ctx.fill()
}

function paintMoonmintAltarEmblem(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#d97706'
  ctx.fillRect(108, 42, 40, 22)
  ctx.strokeStyle = '#5eead4'
  ctx.lineWidth = 5
  ctx.fillStyle = 'rgba(13, 148, 136, 0.45)'
  ctx.beginPath()
  ctx.moveTo(110, 66)
  ctx.lineTo(146, 66)
  ctx.lineTo(146, 98)
  ctx.quadraticCurveTo(186, 126, 178, 166)
  ctx.quadraticCurveTo(172, 198, 128, 198)
  ctx.quadraticCurveTo(84, 198, 78, 166)
  ctx.quadraticCurveTo(70, 126, 110, 98)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#2dd4bf'
  ctx.beginPath()
  ctx.arc(128, 154, 38, 0.15, Math.PI - 0.15)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ccfbf1'
  ctx.beginPath()
  ctx.arc(114, 148, 8, 0, Math.PI * 2)
  ctx.arc(140, 134, 6, 0, Math.PI * 2)
  ctx.arc(128, 122, 4.5, 0, Math.PI * 2)
  ctx.fill()
}

function paintStarberryAltarEmblem(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = '#fda4af'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(128, 124)
  ctx.bezierCurveTo(98, 102, 158, 78, 126, 48)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.65)'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(108, 128)
  ctx.bezierCurveTo(86, 108, 114, 86, 98, 62)
  ctx.moveTo(148, 128)
  ctx.bezierCurveTo(170, 108, 142, 86, 158, 62)
  ctx.stroke()
  ctx.fillStyle = '#9f1239'
  ctx.strokeStyle = '#fb7185'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(128, 138, 48, 0, Math.PI)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#fbbf24'
  ctx.fillRect(114, 184, 28, 12)
  ctx.fillRect(96, 194, 64, 10)
}

/**
 * Hand-painted illustrated apothecary hanging plaque texture for each of the 3 Ritual Altars
 * (Soulflame Jar, Ecto Elixir Flask, Séance Incense Censer).
 */
const ALTAR_SIGN_STYLES: Record<
  'amber' | 'moonmint' | 'starberry',
  { accent: string; glow: string; label: string }
> = {
  amber: {
    accent: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.34)',
    label: 'SOULFLAME',
  },
  moonmint: {
    accent: '#2dd4bf',
    glow: 'rgba(45, 212, 191, 0.34)',
    label: 'ECTO ELIXIR',
  },
  starberry: {
    accent: '#fb7185',
    glow: 'rgba(251, 113, 133, 0.34)',
    label: 'INCENSE',
  },
}

/**
 * Hand-painted illustrated apothecary hanging plaque texture for each of the 3 Ritual Altars
 * (Soulflame Jar, Ecto Elixir Flask, Séance Incense Censer).
 */
export function createAltarSignTexture(kind: 'amber' | 'moonmint' | 'starberry'): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 256)
    bg.addColorStop(0, '#2a1a2e')
    bg.addColorStop(1, '#160d1c')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 256, 256)

    const { accent, glow, label } = ALTAR_SIGN_STYLES[kind]

    const rad = ctx.createRadialGradient(128, 120, 12, 128, 120, 92)
    rad.addColorStop(0, glow)
    rad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rad
    ctx.fillRect(0, 0, 256, 256)

    ctx.strokeStyle = accent
    ctx.lineWidth = 7
    ctx.strokeRect(12, 12, 232, 232)
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.35)'
    ctx.lineWidth = 2.5
    ctx.strokeRect(24, 24, 208, 208)

    ctx.fillStyle = '#fde68a'
    for (const [rx, ry] of [
      [34, 34],
      [222, 34],
      [34, 222],
      [222, 222],
    ]) {
      ctx.beginPath()
      ctx.arc(rx, ry, 5, 0, Math.PI * 2)
      ctx.fill()
    }

    if (kind === 'amber') {
      paintAmberAltarEmblem(ctx)
    } else if (kind === 'moonmint') {
      paintMoonmintAltarEmblem(ctx)
    } else {
      paintStarberryAltarEmblem(ctx)
    }

    ctx.fillStyle = '#fef3c7'
    ctx.font = 'bold 22px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 128, 224)
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Hand-painted gilded manor signboard texture for the exterior "MOONBELL MANOR" swinging sign. */
export function createTavernSignboardTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 256)
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 256)
    bg.addColorStop(0, '#2a1a35')
    bg.addColorStop(0.5, '#1d1228')
    bg.addColorStop(1, '#140c1d')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 512, 256)

    ctx.fillStyle = 'rgba(255,255,255,0.03)'
    for (let y = 14; y < 248; y += 22) {
      ctx.fillRect(14, y, 484, 3)
    }

    ctx.strokeStyle = '#d97706'
    ctx.lineWidth = 8
    ctx.strokeRect(14, 14, 484, 228)
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)'
    ctx.lineWidth = 2.5
    ctx.strokeRect(26, 26, 460, 204)

    const halo = ctx.createRadialGradient(92, 128, 8, 92, 128, 68)
    halo.addColorStop(0, 'rgba(253, 224, 71, 0.52)')
    halo.addColorStop(1, 'rgba(253, 224, 71, 0)')
    ctx.fillStyle = halo
    ctx.fillRect(24, 48, 136, 160)

    ctx.fillStyle = '#fbbf24'
    ctx.beginPath()
    ctx.arc(92, 128, 36, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#1d1228'
    ctx.beginPath()
    ctx.arc(105, 120, 30, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fef08a'
    ctx.beginPath()
    ctx.moveTo(86, 114)
    ctx.lineTo(98, 130)
    ctx.lineTo(86, 148)
    ctx.lineTo(74, 130)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#fde68a'
    ctx.font = 'bold 42px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('MOONBELL', 312, 102)

    ctx.fillStyle = '#5eead4'
    ctx.font = 'bold 28px Georgia, serif'
    ctx.fillText('— MANOR —', 312, 158)

    ctx.fillStyle = 'rgba(254, 243, 199, 0.65)'
    ctx.font = 'italic 16px Georgia, serif'
    ctx.fillText('Open Midnight Till Dawn', 312, 200)
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Hand-painted expanding Spectral Bell Sonar Rune-Wave texture with concentric sacred arcs & chime motes. */
export function createBellSonarTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512)
    const cx = 256
    const cy = 256

    const band = ctx.createRadialGradient(cx, cy, 160, cx, cy, 248)
    band.addColorStop(0, 'rgba(45, 212, 191, 0)')
    band.addColorStop(0.55, 'rgba(45, 212, 191, 0.34)')
    band.addColorStop(0.82, 'rgba(153, 246, 228, 0.85)')
    band.addColorStop(0.95, 'rgba(253, 224, 71, 0.45)')
    band.addColorStop(1, 'rgba(45, 212, 191, 0)')
    ctx.fillStyle = band
    ctx.beginPath()
    ctx.arc(cx, cy, 248, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#99f6e4'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(cx, cy, 232, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)'
    ctx.lineWidth = 2.5
    ctx.setLineDash([14, 12])
    ctx.beginPath()
    ctx.arc(cx, cy, 212, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])

    ctx.fillStyle = '#fef08a'
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const sx = cx + Math.cos(a) * 222
      const sy = cy + Math.sin(a) * 222
      ctx.beginPath()
      ctx.arc(sx, sy, i % 3 === 0 ? 6 : 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Hand-painted Celestial Starlight Blessing Seal plaque for the front of the Blessing Shrine. */
export function createShrineSealPlaqueTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    const cx = 128
    const cy = 128
    const bg = ctx.createRadialGradient(cx, cy, 16, cx, cy, 124)
    bg.addColorStop(0, '#2a2252')
    bg.addColorStop(1, '#120d26')
    ctx.fillStyle = bg
    ctx.beginPath()
    ctx.arc(cx, cy, 122, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#fef08a'
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.arc(cx, cy, 112, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = '#93c5fd'
    ctx.lineWidth = 4
    ctx.setLineDash([12, 10])
    ctx.beginPath()
    ctx.arc(cx, cy, 86, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])

    ctx.strokeStyle = '#bae6fd'
    ctx.lineWidth = 7
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(68, 68)
    ctx.lineTo(188, 188)
    ctx.moveTo(188, 68)
    ctx.lineTo(68, 188)
    ctx.stroke()

    ctx.fillStyle = '#fefce8'
    ctx.strokeStyle = '#fde047'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(cx, 34)
    ctx.lineTo(cx + 22, cy - 22)
    ctx.lineTo(222, cy)
    ctx.lineTo(cx + 22, cy + 22)
    ctx.lineTo(cx, 222)
    ctx.lineTo(cx - 22, cy + 22)
    ctx.lineTo(34, cy)
    ctx.lineTo(cx - 22, cy - 22)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  return enhanceCanvasTexture(canvas, true)
}
