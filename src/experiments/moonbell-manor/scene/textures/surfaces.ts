import { type CanvasTexture, RepeatWrapping } from 'three'
import { enhanceCanvasTexture, makeCanvas } from './canvasUtils.ts'

/**
 * Hand-painted Victorian Gothic Damask Wallpaper texture with plush vertical stripes,
 * antique-gold acanthus fleur-de-lis medallions, and subtle cornice/baseboard shading.
 */
export function createVictorianDamaskTexture(wallColor: string): CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    ctx.fillStyle = wallColor
    ctx.fillRect(0, 0, 512, 512)

    for (let x = 0; x < 512; x += 64) {
      const band = ctx.createLinearGradient(x, 0, x + 32, 0)
      band.addColorStop(0, 'rgba(8, 5, 18, 0.42)')
      band.addColorStop(0.5, 'rgba(8, 5, 18, 0.26)')
      band.addColorStop(1, 'rgba(8, 5, 18, 0.42)')
      ctx.fillStyle = band
      ctx.fillRect(x, 0, 30, 512)
      ctx.fillStyle = 'rgba(217, 165, 88, 0.1)'
      ctx.fillRect(x + 31, 0, 2, 512)
    }

    ctx.strokeStyle = 'rgba(217, 165, 88, 0.16)'
    ctx.fillStyle = 'rgba(217, 165, 88, 0.08)'
    ctx.lineWidth = 2
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const cx = col * 128 + (row % 2 === 0 ? 48 : 112)
        const cy = row * 128 + 64
        ctx.beginPath()
        ctx.moveTo(cx, cy - 42)
        ctx.quadraticCurveTo(cx + 16, cy - 16, cx + 34, cy)
        ctx.quadraticCurveTo(cx + 16, cy + 16, cx, cy + 42)
        ctx.quadraticCurveTo(cx - 16, cy + 16, cx - 34, cy)
        ctx.quadraticCurveTo(cx - 16, cy - 16, cx, cy - 42)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()

        ctx.beginPath()
        ctx.arc(cx, cy, 10, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(cx, cy - 22)
        ctx.lineTo(cx + 5, cy - 12)
        ctx.lineTo(cx, cy - 8)
        ctx.lineTo(cx - 5, cy - 12)
        ctx.closePath()
        ctx.fill()
      }
    }

    const ao = ctx.createLinearGradient(0, 0, 0, 512)
    ao.addColorStop(0, 'rgba(6, 4, 14, 0.42)')
    ao.addColorStop(0.18, 'rgba(0, 0, 0, 0)')
    ao.addColorStop(0.84, 'rgba(0, 0, 0, 0)')
    ao.addColorStop(1, 'rgba(6, 4, 14, 0.35)')
    ctx.fillStyle = ao
    ctx.fillRect(0, 0, 512, 512)
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(3, 1)
  return tex
}

/**
 * Hand-painted Victorian Occult Persian Rug texture with woven wool grain,
 * scalloped gold borders, 4 corner rosettes, and an ornate celestial center medallion.
 */
export function createOrnateManorRugTexture(rugColor: string, borderColor: string): CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    ctx.fillStyle = rugColor
    ctx.fillRect(0, 0, 512, 512)

    for (let y = 0; y < 512; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)'
      ctx.fillRect(0, y, 512, 2)
    }

    ctx.strokeStyle = borderColor
    ctx.lineWidth = 28
    ctx.strokeRect(24, 24, 464, 464)

    ctx.strokeStyle = '#ca8a04'
    ctx.lineWidth = 4
    ctx.strokeRect(44, 44, 424, 424)
    ctx.strokeRect(66, 66, 380, 380)

    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)'
    for (let i = 55; i <= 456; i += 24) {
      for (const [bx, by] of [
        [i, 55],
        [i, 457],
        [55, i],
        [457, i],
      ]) {
        ctx.beginPath()
        ctx.moveTo(bx, by - 5)
        ctx.lineTo(bx + 5, by)
        ctx.lineTo(bx, by + 5)
        ctx.lineTo(bx - 5, by)
        ctx.closePath()
        ctx.fill()
      }
    }

    ctx.strokeStyle = 'rgba(45, 212, 191, 0.34)'
    ctx.lineWidth = 6
    ctx.strokeRect(82, 82, 348, 348)

    for (const [rx, ry] of [
      [112, 112],
      [400, 112],
      [112, 400],
      [400, 400],
    ]) {
      ctx.strokeStyle = 'rgba(217, 150, 48, 0.55)'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.arc(rx, ry, 20, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = 'rgba(45, 212, 191, 0.25)'
      ctx.beginPath()
      ctx.arc(rx, ry, 10, 0, Math.PI * 2)
      ctx.fill()
    }

    const cx = 256
    const cy = 256
    const medGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 118)
    medGrad.addColorStop(0, 'rgba(217, 150, 48, 0.32)')
    medGrad.addColorStop(0.65, 'rgba(124, 58, 237, 0.22)')
    medGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = medGrad
    ctx.beginPath()
    ctx.arc(cx, cy, 118, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#ca8a04'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const r = i % 2 === 0 ? 104 : 58
      const px = cx + Math.cos(a) * r
      const py = cy + Math.sin(a) * r
      if (i === 0) {
        ctx.moveTo(px, py)
      } else {
        ctx.lineTo(px, py)
      }
    }
    ctx.closePath()
    ctx.fillStyle = 'rgba(180, 110, 30, 0.16)'
    ctx.fill()
    ctx.stroke()

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(cx, cy, 42, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = '#fbbf24'
    ctx.beginPath()
    ctx.arc(cx, cy, 18, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = rugColor
    ctx.beginPath()
    ctx.arc(cx + 8, cy - 4, 15, 0, Math.PI * 2)
    ctx.fill()
  }
  return enhanceCanvasTexture(canvas, true)
}

/**
 * Rich Victorian Carved Mahogany Woodgrain + Subtle Molded Paneling Texture.
 */
export function createCarvedMahoganyWoodTexture(
  baseHex = '#3d221c',
  grainHex = '#24120f',
): CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 512)
    grad.addColorStop(0, baseHex)
    grad.addColorStop(0.5, '#4b2a22')
    grad.addColorStop(1, '#311a15')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 512, 512)

    for (let y = 0; y < 512; y += 3) {
      const wave = Math.sin(y * 0.06) * 0.5 + 0.5
      ctx.fillStyle =
        y % 6 === 0
          ? `rgba(22, 10, 8, ${0.18 + wave * 0.16})`
          : `rgba(180, 118, 88, ${0.04 + wave * 0.05})`
      ctx.fillRect(0, y, 512, 2)
    }

    ctx.strokeStyle = grainHex
    ctx.globalAlpha = 0.24
    ctx.lineWidth = 2.5
    for (let k = 0; k < 6; k++) {
      const kx = (k * 97 + 50) % 480
      const ky = (k * 131 + 40) % 480
      for (let r = 12; r <= 48; r += 12) {
        ctx.beginPath()
        ctx.ellipse(kx, ky, r * 2.2, r * 0.55, 0.06, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1

    ctx.strokeStyle = 'rgba(14, 7, 6, 0.55)'
    ctx.lineWidth = 8
    ctx.strokeRect(18, 18, 476, 476)
    ctx.strokeStyle = 'rgba(217, 158, 92, 0.22)'
    ctx.lineWidth = 2.5
    ctx.strokeRect(26, 26, 460, 460)
    ctx.strokeStyle = 'rgba(14, 7, 6, 0.4)'
    ctx.lineWidth = 4
    ctx.strokeRect(42, 42, 428, 428)
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  return tex
}

/** Matching woodgrain bump map for tactile sheen & carved panel depth. */
export function createMahoganyWoodBumpTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    ctx.fillStyle = '#909090'
    ctx.fillRect(0, 0, 256, 256)
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? '#686868' : '#a8a8a8'
      ctx.fillRect(0, y, 256, 1.5)
    }
    ctx.strokeStyle = '#303030'
    ctx.lineWidth = 6
    ctx.strokeRect(10, 10, 236, 236)
    ctx.strokeStyle = '#d4d4d4'
    ctx.lineWidth = 3
    ctx.strokeRect(16, 16, 224, 224)
  }
  const tex = enhanceCanvasTexture(canvas, false)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  return tex
}

/** Hand-painted inlaid walnut & gold marquetry radial parlor tabletop texture. */
export function createMarquetryTabletopTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    const cx = 128
    const cy = 128
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 128)
    grad.addColorStop(0, '#5e3528')
    grad.addColorStop(0.75, '#47261d')
    grad.addColorStop(1, '#2b1611')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 256, 256)

    ctx.strokeStyle = 'rgba(20, 10, 8, 0.25)'
    ctx.lineWidth = 1.5
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(a) * 128, cy + Math.sin(a) * 128)
      ctx.stroke()
    }

    ctx.strokeStyle = 'rgba(217, 154, 50, 0.65)'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.arc(cx, cy, 110, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(cx, cy, 100, 0, Math.PI * 2)
    ctx.stroke()
  }
  return enhanceCanvasTexture(canvas, true)
}

/**
 * Hand-painted Gothic Carved Rune-Stone Texture with chiseled ashlar blocks,
 * etched antique silver-gold celestial runes, and subtle mossy crevices.
 */
export function createCarvedRuneStoneTexture(withRunes = true): CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    ctx.fillStyle = '#1b1829'
    ctx.fillRect(0, 0, 512, 512)

    const rows = 6
    const rh = 512 / rows
    const shades = ['#3a3552', '#312c47', '#423c5c', '#2c2840']
    for (let r = 0; r < rows; r++) {
      const cols = 4
      const cw = 512 / cols
      const off = (r % 2) * (cw * 0.5)
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + off + 4
        const y = r * rh + 4
        const w = cw - 8
        const h = rh - 8
        ctx.fillStyle = shades[(r * 3 + c + 6) % shades.length]
        ctx.beginPath()
        ctx.roundRect(x, y, w, h, 5)
        ctx.fill()
        ctx.fillStyle = 'rgba(216, 224, 255, 0.11)'
        ctx.fillRect(x + 4, y + 2, w - 8, 4)
        ctx.fillStyle = 'rgba(10, 8, 18, 0.34)'
        ctx.fillRect(x + 4, y + h - 5, w - 8, 4)
      }
    }

    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(8,6,14,0.14)'
      ctx.fillRect((i * 73) % 512, (i * 139) % 512, 3, 3)
    }

    if (withRunes) {
      ctx.strokeStyle = 'rgba(246, 218, 146, 0.58)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(0, 214)
      ctx.lineTo(512, 214)
      ctx.moveTo(0, 298)
      ctx.lineTo(512, 298)
      ctx.stroke()

      for (let x = 32; x < 512; x += 64) {
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(x, 232)
        ctx.lineTo(x + 7, 256)
        ctx.lineTo(x, 280)
        ctx.lineTo(x - 7, 256)
        ctx.closePath()
        ctx.stroke()

        ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)'
        ctx.beginPath()
        ctx.arc(x + 32, 256, 12, 0.5, Math.PI * 1.65)
        ctx.stroke()
      }
    } else {
      ctx.fillStyle = 'rgba(24, 118, 98, 0.2)'
      for (let i = 0; i < 28; i++) {
        ctx.beginPath()
        ctx.arc((i * 97) % 512, (i * 151) % 512, 10 + (i % 14), 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  return tex
}

/** Matching bump texture for carved gothic stone blocks & frieze runes. */
export function createCarvedStoneBumpTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    ctx.fillStyle = '#222222'
    ctx.fillRect(0, 0, 256, 256)
    const rows = 6
    const rh = 256 / rows
    for (let r = 0; r < rows; r++) {
      const cols = 4
      const cw = 256 / cols
      const off = (r % 2) * (cw * 0.5)
      for (let c = -1; c <= cols; c++) {
        ctx.fillStyle = '#c8c8c8'
        ctx.fillRect(c * cw + off + 3, r * rh + 3, cw - 6, rh - 6)
      }
    }
  }
  const tex = enhanceCanvasTexture(canvas, false)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  return tex
}
