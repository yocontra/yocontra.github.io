import { type CanvasTexture, RepeatWrapping } from 'three'
import { enhanceCanvasTexture, makeCanvas } from './canvasUtils.ts'

/** Antique Victorian parchment clock face showing 11:55 (five minutes to midnight!). */
export function createPaintedClockFaceTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    const cx = 128
    const cy = 128
    const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, 124)
    bg.addColorStop(0, '#ddd2be')
    bg.addColorStop(0.82, '#bfb095')
    bg.addColorStop(1, '#8c7a60')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 256, 256)

    ctx.strokeStyle = '#3b2416'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(cx, cy, 112, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, 88, 0, Math.PI * 2)
    ctx.stroke()

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2
      const major = i % 3 === 0
      ctx.strokeStyle = '#1e1410'
      ctx.lineWidth = major ? 6 : 3
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * (major ? 84 : 92), cy + Math.sin(a) * (major ? 84 : 92))
      ctx.lineTo(cx + Math.cos(a) * 108, cy + Math.sin(a) * 108)
      ctx.stroke()
    }

    ctx.strokeStyle = '#140e12'
    ctx.lineCap = 'round'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx - 12, cy - 58)
    ctx.stroke()
    ctx.lineWidth = 4.5
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx - 32, cy - 78)
    ctx.stroke()

    ctx.fillStyle = '#b45309'
    ctx.beginPath()
    ctx.arc(cx, cy, 8, 0, Math.PI * 2)
    ctx.fill()
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Antique nautical compass rose texture for the Brass Compass keepsake. */
export function createCompassRoseTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    const cx = 128
    const cy = 128
    ctx.fillStyle = '#d5c7ab'
    ctx.fillRect(0, 0, 256, 256)
    ctx.strokeStyle = '#4a2f1a'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, 114, 0, Math.PI * 2)
    ctx.stroke()

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const r = i % 2 === 0 ? 96 : 62
      let spokeColor = '#7c5938'
      if (i === 6) {
        spokeColor = '#dc2626'
      } else if (i % 2 === 0) {
        spokeColor = '#271b16'
      }
      ctx.fillStyle = spokeColor
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(a - 0.18) * 20, cy + Math.sin(a - 0.18) * 20)
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
      ctx.lineTo(cx + Math.cos(a + 0.18) * 20, cy + Math.sin(a + 0.18) * 20)
      ctx.closePath()
      ctx.fill()
    }
    ctx.fillStyle = '#d97706'
    ctx.beginPath()
    ctx.arc(cx, cy, 10, 0, Math.PI * 2)
    ctx.fill()
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Intricate radial antique lace doily texture for parlor tabletops. */
export function createLaceDoilyTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256)
    const cx = 128
    const cy = 128

    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 112)
    grad.addColorStop(0, 'rgba(196, 184, 165, 0.92)')
    grad.addColorStop(0.76, 'rgba(176, 163, 144, 0.85)')
    grad.addColorStop(1, 'rgba(166, 152, 134, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(cx, cy, 108, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = 'rgba(220, 210, 192, 0.85)'
    ctx.lineWidth = 3
    const petals = 16
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2
      ctx.beginPath()
      ctx.arc(cx + Math.cos(a) * 98, cy + Math.sin(a) * 98, 16, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40)
      ctx.lineTo(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(cx, cy, 62, 0, Math.PI * 2)
    ctx.stroke()
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Enchanted parchment spread with arcane rune circle & calligraphy for Archivist Vex's open grimoire. */
export function createSpellbookPageTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 160)
  if (ctx) {
    ctx.fillStyle = '#d4c8b0'
    ctx.fillRect(0, 0, 256, 160)
    const gutter = ctx.createLinearGradient(116, 0, 140, 0)
    gutter.addColorStop(0, 'rgba(40,25,18,0)')
    gutter.addColorStop(0.5, 'rgba(30,18,12,0.55)')
    gutter.addColorStop(1, 'rgba(40,25,18,0)')
    ctx.fillStyle = gutter
    ctx.fillRect(116, 0, 24, 160)

    ctx.fillStyle = '#4a3556'
    for (let y = 26; y <= 132; y += 16) {
      ctx.fillRect(22, y, 76 - ((y * 7) % 22), 4)
    }
    ctx.strokeStyle = '#7c3aed'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(190, 80, 40, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(190, 44)
    ctx.lineTo(220, 100)
    ctx.lineTo(160, 100)
    ctx.closePath()
    ctx.stroke()
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Hand-painted midnight velvet celestial backing tapestry for the Curio Alcove cabinets. */
export function createAlcoveTapestryTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    const bg = ctx.createRadialGradient(128, 120, 16, 128, 128, 150)
    bg.addColorStop(0, '#2b1b4a')
    bg.addColorStop(1, '#120a24')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 256, 256)

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)'
    ctx.lineWidth = 4
    ctx.strokeRect(14, 14, 228, 228)

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.35)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(128, 128, 74, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = '#fde68a'
    const stars: [number, number, number][] = [
      [128, 54, 4.5],
      [202, 128, 4.5],
      [128, 202, 4.5],
      [54, 128, 4.5],
      [76, 76, 3],
      [180, 76, 3],
      [180, 180, 3],
      [76, 180, 3],
    ]
    for (const [sx, sy, sr] of stars) {
      ctx.beginPath()
      ctx.arc(sx, sy, sr, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  return enhanceCanvasTexture(canvas, true)
}

/**
 * Hand-painted Library Bookshelf Spines Texture with richly bound Victorian tomes,
 * gilded spine bands, and leather texture.
 */
export function createBookSpinesTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 192)
  if (ctx) {
    ctx.fillStyle = '#180d12'
    ctx.fillRect(0, 0, 512, 192)

    const colors = [
      '#7f1d1d',
      '#1e3a8a',
      '#065f46',
      '#581c87',
      '#92400e',
      '#4c1d3d',
      '#115e59',
      '#312e81',
    ]
    let x = 4
    let idx = 0
    while (x < 504) {
      const bw = 20 + ((idx * 11) % 16)
      const bh = 140 + ((idx * 17) % 38)
      const y = 188 - bh
      const col = colors[idx % colors.length]

      ctx.fillStyle = col
      ctx.fillRect(x, y, bw - 2, bh)
      const shade = ctx.createLinearGradient(x, 0, x + bw - 2, 0)
      shade.addColorStop(0, 'rgba(0,0,0,0.42)')
      shade.addColorStop(0.35, 'rgba(255,255,255,0.14)')
      shade.addColorStop(1, 'rgba(0,0,0,0.45)')
      ctx.fillStyle = shade
      ctx.fillRect(x, y, bw - 2, bh)

      ctx.fillStyle = '#d99a32'
      ctx.fillRect(x + 2, y + 18, bw - 6, 4)
      ctx.fillRect(x + 2, y + 28, bw - 6, 2)
      ctx.fillRect(x + 2, 168, bw - 6, 4)
      ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'
      ctx.fillRect(x + 4, y + 46, bw - 10, 26)

      x += bw
      idx++
    }
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = RepeatWrapping
  return tex
}

/** Hand-painted brass-riveted leather steamer trunk texture with vintage Victorian hotel luggage tags. */
export function createSteamerTrunkTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    ctx.fillStyle = '#4a251d'
    ctx.fillRect(0, 0, 256, 256)
    for (let y = 0; y < 256; y += 64) {
      ctx.fillStyle = '#331914'
      ctx.fillRect(0, y, 256, 12)
      ctx.fillStyle = '#d99a32'
      for (let x = 14; x < 256; x += 36) {
        ctx.beginPath()
        ctx.arc(x, y + 6, 3.5, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.save()
    ctx.translate(78, 124)
    ctx.rotate(-0.18)
    ctx.fillStyle = '#115e59'
    ctx.beginPath()
    ctx.ellipse(0, 0, 34, 22, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#fde68a'
    ctx.lineWidth = 2.5
    ctx.stroke()
    ctx.restore()

    ctx.save()
    ctx.translate(184, 152)
    ctx.rotate(0.22)
    ctx.fillStyle = '#881337'
    ctx.fillRect(-26, -18, 52, 36)
    ctx.strokeStyle = '#fbbf24'
    ctx.lineWidth = 2.5
    ctx.strokeRect(-26, -18, 52, 36)
    ctx.restore()
  }
  return enhanceCanvasTexture(canvas, true)
}
