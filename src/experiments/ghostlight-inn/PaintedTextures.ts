import * as THREE from 'three'

/**
 * Hand-crafted procedural painted CanvasTexture library for Ghostlight Inn.
 * Gives characters, fabrics, clocks, portraits, doilies, and spellbooks genuine
 * illustrated surface richness instead of flat untextured colors.
 */

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return { canvas, ctx: canvas.getContext('2d') }
}

/**
 * Applies high-quality trilinear mipmapping + 8x anisotropic filtering (auto-clamped to GPU max)
 * to any CanvasTexture so angled 3D surfaces stay razor-sharp without shimmer.
 */
export function enhanceCanvasTexture(
  canvas: HTMLCanvasElement,
  isSrgb = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.anisotropy = 8
  if (isSrgb) {
    tex.colorSpace = THREE.SRGBColorSpace
  }
  return tex
}

/** Victorian plum-and-gold brocade fabric texture for the Caretaker's coat. */
export function createVictorianCoatTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    // Rich vertical shaded plum wool-velvet gradient (darker near lower hem for natural AO)
    const grad = ctx.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, '#532b82')
    grad.addColorStop(0.55, '#3b1d5e')
    grad.addColorStop(1, '#22103b')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 256, 256)

    // Subtle vertical woven tailoring seams
    ctx.strokeStyle = 'rgba(18, 8, 34, 0.35)'
    ctx.lineWidth = 2
    for (let x = 16; x < 256; x += 32) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, 256)
      ctx.stroke()
    }

    // Ornate antique gold brocade embroidery along the bottom coat hem
    ctx.fillStyle = 'rgba(217, 150, 48, 0.85)'
    ctx.fillRect(0, 232, 256, 5)
    ctx.fillRect(0, 244, 256, 3)
    ctx.strokeStyle = 'rgba(245, 190, 90, 0.65)'
    ctx.lineWidth = 2
    for (let x = 8; x < 256; x += 24) {
      ctx.beginPath()
      ctx.moveTo(x, 226)
      ctx.lineTo(x + 8, 214)
      ctx.lineTo(x + 16, 226)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x + 8, 238, 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}

/**
 * Painted spectral fabric texture for ghosts: shaded vertical cloth folds,
 * baroque lace / maritime / arcane rune / botanical / musical / culinary / clockwork
 * embroidery, and soft luminous lower-hem fade.
 */
export function createGhostShroudTexture(
  topHex: string,
  bottomHex: string,
  accentHex: string,
  motif:
    | 'baroque'
    | 'lace'
    | 'nautical'
    | 'runes'
    | 'botanical'
    | 'musical'
    | 'culinary'
    | 'clockwork'
    | 'celestial',
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, topHex)
    grad.addColorStop(0.68, bottomHex)
    grad.addColorStop(1, accentHex)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 256, 256)

    // Vertical cloth fold highlights & shadows (or riveted brass plating for clockwork)
    if (motif === 'clockwork') {
      // Riveted Victorian brass & copper armor panel seams
      ctx.strokeStyle = 'rgba(20, 12, 6, 0.55)'
      ctx.lineWidth = 3
      for (let x = 0; x < 256; x += 64) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, 256)
        ctx.stroke()
      }
      for (let y = 64; y < 256; y += 64) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(256, y)
        ctx.stroke()
      }
      // Subtle brushed metallic grain
      for (let y = 0; y < 256; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? 'rgba(255,235,190,0.06)' : 'rgba(15,8,4,0.08)'
        ctx.fillRect(0, y, 256, 2)
      }
      // Brass rivets along seam intersections
      ctx.fillStyle = accentHex
      for (let y = 14; y < 256; y += 64) {
        for (let x = 14; x < 256; x += 64) {
          for (const [rx, ry] of [
            [x, y],
            [x + 36, y],
            [x, y + 36],
            [x + 36, y + 36],
          ]) {
            ctx.beginPath()
            ctx.arc(rx, ry, 3.2, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      }
    } else {
      for (let x = 0; x < 256; x += 32) {
        const fGrad = ctx.createLinearGradient(x, 0, x + 32, 0)
        fGrad.addColorStop(0, 'rgba(0,0,0,0.22)')
        fGrad.addColorStop(0.5, 'rgba(255,255,255,0.08)')
        fGrad.addColorStop(1, 'rgba(0,0,0,0.22)')
        ctx.fillStyle = fGrad
        ctx.fillRect(x, 0, 32, 256)
      }
    }

    ctx.strokeStyle = accentHex
    ctx.fillStyle = accentHex
    ctx.globalAlpha = 0.6

    if (motif === 'baroque') {
      ctx.lineWidth = 2
      ctx.fillRect(0, 218, 256, 4)
      for (let x = 16; x < 256; x += 32) {
        ctx.beginPath()
        ctx.arc(x, 206, 9, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(x, 120, 4, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (motif === 'lace') {
      ctx.lineWidth = 1.8
      for (let y = 188; y <= 236; y += 16) {
        for (let x = 0; x < 256; x += 16) {
          ctx.beginPath()
          ctx.arc(x + 8, y, 7, 0, Math.PI)
          ctx.stroke()
        }
      }
    } else if (motif === 'nautical') {
      ctx.fillRect(0, 214, 256, 5)
      ctx.fillRect(0, 226, 256, 3)
      for (let y = 44; y < 160; y += 28) {
        ctx.beginPath()
        ctx.arc(114, y, 4.5, 0, Math.PI * 2)
        ctx.arc(142, y, 4.5, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (motif === 'runes') {
      ctx.lineWidth = 2
      ctx.fillRect(0, 212, 256, 3)
      for (let x = 14; x < 256; x += 28) {
        ctx.beginPath()
        ctx.moveTo(x, 198)
        ctx.lineTo(x + 7, 184)
        ctx.lineTo(x + 14, 198)
        ctx.lineTo(x + 7, 206)
        ctx.closePath()
        ctx.stroke()
      }
    } else if (motif === 'botanical') {
      // Climbing golden vines & moon-leaf filigree along hem
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.moveTo(0, 204)
      for (let x = 0; x <= 256; x += 32) {
        ctx.quadraticCurveTo(x + 16, 186, x + 32, 204)
      }
      ctx.stroke()
      for (let x = 16; x < 256; x += 32) {
        ctx.beginPath()
        ctx.ellipse(x, 190, 5, 11, 0.35, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.ellipse(x + 10, 212, 4.5, 9, -0.45, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (motif === 'musical') {
      // Gold musical staff lines & sixteenth-note motifs along opera coat hem
      ctx.lineWidth = 1.6
      for (let y = 186; y <= 214; y += 7) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(256, y)
        ctx.stroke()
      }
      for (let x = 22; x < 256; x += 42) {
        const ny = 194 + ((x * 3) % 16)
        ctx.beginPath()
        ctx.ellipse(x, ny, 5.5, 4, -0.35, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillRect(x + 4, ny - 22, 2.2, 22)
      }
    } else if (motif === 'culinary') {
      // Crisp double-breasted Victorian pastry-chef buttons & burgundy trim apron piping
      ctx.fillStyle = '#7f1d1d'
      ctx.fillRect(0, 206, 256, 8)
      ctx.fillStyle = accentHex
      ctx.fillRect(0, 200, 256, 3)
      ctx.fillRect(0, 218, 256, 3)
      for (let y = 42; y < 164; y += 26) {
        ctx.beginPath()
        ctx.arc(108, y, 5, 0, Math.PI * 2)
        ctx.arc(148, y, 5, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (motif === 'clockwork') {
      // Engraved brass filigree clockwork border band
      ctx.lineWidth = 2.4
      ctx.strokeRect(4, 194, 248, 28)
      for (let x = 20; x < 256; x += 36) {
        ctx.beginPath()
        ctx.arc(x, 208, 8, 0, Math.PI * 2)
        ctx.stroke()
      }
    } else {
      // Celestial starburst embroidery
      ctx.lineWidth = 2
      ctx.fillRect(0, 218, 256, 5)
      for (let x = 24; x < 256; x += 48) {
        for (const y of [78, 152]) {
          ctx.beginPath()
          ctx.moveTo(x, y - 12)
          ctx.lineTo(x + 4, y - 4)
          ctx.lineTo(x + 12, y)
          ctx.lineTo(x + 4, y + 4)
          ctx.lineTo(x, y + 12)
          ctx.lineTo(x - 4, y + 4)
          ctx.lineTo(x - 12, y)
          ctx.lineTo(x - 4, y - 4)
          ctx.closePath()
          ctx.fill()
        }
      }
    }
    ctx.globalAlpha = 1
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}

/** Antique Victorian parchment clock face showing 11:55 (five minutes to midnight!). */
export function createPaintedClockFaceTexture(): THREE.CanvasTexture {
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

    // Outer & inner brass chapter rings
    ctx.strokeStyle = '#3b2416'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(cx, cy, 112, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, 88, 0, Math.PI * 2)
    ctx.stroke()

    // 12 crisp hour markers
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

    // Ornate midnight hands (11:55)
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

    // Center brass pin
    ctx.fillStyle = '#b45309'
    ctx.beginPath()
    ctx.arc(cx, cy, 8, 0, Math.PI * 2)
    ctx.fill()
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Antique nautical compass rose texture for the Brass Compass keepsake. */
export function createCompassRoseTexture(): THREE.CanvasTexture {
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

    // 8-point compass star
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const r = i % 2 === 0 ? 96 : 62
      ctx.fillStyle = i === 6 ? '#dc2626' : i % 2 === 0 ? '#271b16' : '#7c5938'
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
export function createLaceDoilyTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256)
    const cx = 128
    const cy = 128

    // Soft antique ivory linen center
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 112)
    grad.addColorStop(0, 'rgba(196, 184, 165, 0.92)')
    grad.addColorStop(0.76, 'rgba(176, 163, 144, 0.85)')
    grad.addColorStop(1, 'rgba(166, 152, 134, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(cx, cy, 108, 0, Math.PI * 2)
    ctx.fill()

    // Scalloped lace border loops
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

/** Moody Victorian haunted oil-painting portrait texture for parlor walls. */
export function createHauntedPortraitTexture(variant: 'lord' | 'lady'): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 320)
  if (ctx) {
    // Rich dark oil-painting background vignette
    const bg = ctx.createRadialGradient(128, 130, 20, 128, 160, 180)
    bg.addColorStop(0, variant === 'lord' ? '#362d54' : '#4a2342')
    bg.addColorStop(1, '#120d1d')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 256, 320)

    // Oval inner gilded mat frame
    ctx.strokeStyle = 'rgba(180, 130, 58, 0.55)'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.ellipse(128, 160, 102, 132, 0, 0, Math.PI * 2)
    ctx.stroke()

    // Painted Victorian torso silhouette
    ctx.fillStyle = variant === 'lord' ? '#1c152e' : '#301129'
    ctx.beginPath()
    ctx.ellipse(128, 286, 86, 76, 0, Math.PI, Math.PI * 2)
    ctx.fill()

    // Collar / cravat / lace neckline
    ctx.fillStyle = '#c4b8a8'
    ctx.beginPath()
    ctx.moveTo(108, 224)
    ctx.lineTo(128, 260)
    ctx.lineTo(148, 224)
    ctx.closePath()
    ctx.fill()

    // Painted pale spectral face oval
    ctx.fillStyle = variant === 'lord' ? '#a7b0c2' : '#bfa7c4'
    ctx.beginPath()
    ctx.ellipse(128, 152, 40, 52, 0, 0, Math.PI * 2)
    ctx.fill()

    if (variant === 'lord') {
      // Stovepipe hat silhouette
      ctx.fillStyle = '#140f21'
      ctx.fillRect(72, 96, 112, 12)
      ctx.fillRect(92, 42, 72, 58)
      // Mustache
      ctx.strokeStyle = '#d8dee9'
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(102, 174)
      ctx.quadraticCurveTo(128, 162, 154, 174)
      ctx.stroke()
    } else {
      // Sweeping gothic veil & Victorian updo
      ctx.fillStyle = '#240c21'
      ctx.beginPath()
      ctx.arc(128, 116, 46, Math.PI, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(128, 86, 22, 0, Math.PI * 2)
      ctx.fill()
    }

    // Subtle eerie glowing eyes painted into the oil portrait
    ctx.fillStyle = variant === 'lord' ? '#fbbf24' : '#5eead4'
    ctx.beginPath()
    ctx.arc(114, 146, 4.5, 0, Math.PI * 2)
    ctx.arc(142, 146, 4.5, 0, Math.PI * 2)
    ctx.fill()

    // Soft eye luminescence halo
    const eyeGlow = ctx.createRadialGradient(128, 146, 4, 128, 146, 36)
    eyeGlow.addColorStop(
      0,
      variant === 'lord' ? 'rgba(251, 191, 36, 0.25)' : 'rgba(94, 234, 212, 0.25)',
    )
    eyeGlow.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = eyeGlow
    ctx.fillRect(88, 110, 80, 72)

    // Ornate baroque gilded corner filigree curls
    ctx.strokeStyle = 'rgba(217, 150, 48, 0.55)'
    ctx.lineWidth = 2.5
    const corners: [number, number, number, number][] = [
      [14, 14, 1, 1],
      [242, 14, -1, 1],
      [14, 306, 1, -1],
      [242, 306, -1, -1],
    ]
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath()
      ctx.moveTo(cx, cy + sy * 24)
      ctx.quadraticCurveTo(cx, cy, cx + sx * 24, cy)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cx + sx * 8, cy + sy * 8, 3, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Enchanted parchment spread with arcane rune circle & calligraphy for Archivist Vex's open grimoire. */
export function createSpellbookPageTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 160)
  if (ctx) {
    ctx.fillStyle = '#d4c8b0'
    ctx.fillRect(0, 0, 256, 160)
    // Center book gutter shadow
    const gutter = ctx.createLinearGradient(116, 0, 140, 0)
    gutter.addColorStop(0, 'rgba(40,25,18,0)')
    gutter.addColorStop(0.5, 'rgba(30,18,12,0.55)')
    gutter.addColorStop(1, 'rgba(40,25,18,0)')
    ctx.fillStyle = gutter
    ctx.fillRect(116, 0, 24, 160)

    // Left page calligraphy lines
    ctx.fillStyle = '#4a3556'
    for (let y = 26; y <= 132; y += 16) {
      ctx.fillRect(22, y, 76 - ((y * 7) % 22), 4)
    }
    // Right page glowing violet arcane sigil circle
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

/**
 * Hand-painted Gothic Cathedral Stained-Glass Rose Window texture with jewel-glass
 * gradients, pointed trefoil petal arches, dark leadwork cames, and crescent centerpiece.
 */
export function createGothicRoseWindowTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    const cx = 256
    const cy = 256
    ctx.fillStyle = '#110c1e'
    ctx.fillRect(0, 0, 512, 512)

    const jewelPairs: [string, string][] = [
      ['#a855f7', '#4c1d95'],
      ['#2dd4bf', '#115e59'],
      ['#fbbf24', '#92400e'],
      ['#fb7185', '#881337'],
    ]

    // Outer 12-petal cathedral jewel ring
    const petals = 12
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2
      const a1 = ((i + 1) / petals) * Math.PI * 2
      const mid = (a0 + a1) * 0.5
      const [bright, deep] = jewelPairs[i % jewelPairs.length]
      const grad = ctx.createRadialGradient(
        cx + Math.cos(mid) * 140,
        cy + Math.sin(mid) * 140,
        14,
        cx + Math.cos(mid) * 140,
        cy + Math.sin(mid) * 140,
        110,
      )
      grad.addColorStop(0, bright)
      grad.addColorStop(1, deep)
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, 236, a0, a1)
      ctx.closePath()
      ctx.fillStyle = grad
      ctx.fill()

      // Pointed gothic trefoil arch near outer rim
      const tx = cx + Math.cos(mid) * 194
      const ty = cy + Math.sin(mid) * 194
      ctx.fillStyle = jewelPairs[(i + 2) % jewelPairs.length][0]
      ctx.beginPath()
      ctx.arc(tx, ty, 22, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#130e20'
      ctx.lineWidth = 7
      ctx.stroke()

      // Radial lead came spoke
      ctx.strokeStyle = '#130e20'
      ctx.lineWidth = 8
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(a0) * 240, cy + Math.sin(a0) * 240)
      ctx.stroke()
    }

    // Middle tracery ring
    ctx.strokeStyle = '#130e20'
    ctx.lineWidth = 12
    ctx.beginPath()
    ctx.arc(cx, cy, 152, 0, Math.PI * 2)
    ctx.stroke()

    // Inner glowing golden lantern-moon rosette
    const coreGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 82)
    coreGrad.addColorStop(0, '#fef08a')
    coreGrad.addColorStop(0.55, '#f59e0b')
    coreGrad.addColorStop(1, '#78350f')
    ctx.fillStyle = coreGrad
    ctx.beginPath()
    ctx.arc(cx, cy, 78, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#130e20'
    ctx.lineWidth = 10
    ctx.stroke()

    // Crescent silhouette inside the golden core
    ctx.fillStyle = '#311a4f'
    ctx.beginPath()
    ctx.arc(cx + 14, cy - 8, 34, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fef3c7'
    ctx.beginPath()
    ctx.arc(cx - 18, cy + 8, 9, 0, Math.PI * 2)
    ctx.fill()

    // Subtle glass specular shimmer across upper-left arc
    const sheen = ctx.createLinearGradient(60, 40, 420, 440)
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.22)')
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = sheen
    ctx.beginPath()
    ctx.arc(cx, cy, 236, 0, Math.PI * 2)
    ctx.fill()
  }
  return enhanceCanvasTexture(canvas, true)
}

/**
 * Hand-painted Victorian Gothic Damask Wallpaper texture with plush vertical stripes,
 * antique-gold acanthus fleur-de-lis medallions, and subtle cornice/baseboard shading.
 */
export function createVictorianDamaskTexture(wallColor: string): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    ctx.fillStyle = wallColor
    ctx.fillRect(0, 0, 512, 512)

    // Rich plush velvet vertical bands
    for (let x = 0; x < 512; x += 64) {
      const band = ctx.createLinearGradient(x, 0, x + 32, 0)
      band.addColorStop(0, 'rgba(8, 5, 18, 0.42)')
      band.addColorStop(0.5, 'rgba(8, 5, 18, 0.26)')
      band.addColorStop(1, 'rgba(8, 5, 18, 0.42)')
      ctx.fillStyle = band
      ctx.fillRect(x, 0, 30, 512)
      // Thin satin pinstripe
      ctx.fillStyle = 'rgba(217, 165, 88, 0.1)'
      ctx.fillRect(x + 31, 0, 2, 512)
    }

    // Symmetrical baroque damask medallions
    ctx.strokeStyle = 'rgba(217, 165, 88, 0.16)'
    ctx.fillStyle = 'rgba(217, 165, 88, 0.08)'
    ctx.lineWidth = 2
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const cx = col * 128 + (row % 2 === 0 ? 48 : 112)
        const cy = row * 128 + 64
        // Outer ogee quatrefoil diamond
        ctx.beginPath()
        ctx.moveTo(cx, cy - 42)
        ctx.quadraticCurveTo(cx + 16, cy - 16, cx + 34, cy)
        ctx.quadraticCurveTo(cx + 16, cy + 16, cx, cy + 42)
        ctx.quadraticCurveTo(cx - 16, cy + 16, cx - 34, cy)
        ctx.quadraticCurveTo(cx - 16, cy - 16, cx, cy - 42)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()

        // Inner crescent-fleur crest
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

    // Subtle top & bottom vertical ambient occlusion gradient
    const ao = ctx.createLinearGradient(0, 0, 0, 512)
    ao.addColorStop(0, 'rgba(6, 4, 14, 0.42)')
    ao.addColorStop(0.18, 'rgba(0, 0, 0, 0)')
    ao.addColorStop(0.84, 'rgba(0, 0, 0, 0)')
    ao.addColorStop(1, 'rgba(6, 4, 14, 0.35)')
    ctx.fillStyle = ao
    ctx.fillRect(0, 0, 512, 512)
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 1)
  return tex
}

/**
 * Hand-painted Victorian Occult Persian Rug texture with woven wool grain,
 * scalloped gold borders, 4 corner rosettes, and an ornate celestial center medallion.
 */
export function createOrnateManorRugTexture(
  rugColor: string,
  borderColor: string,
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    ctx.fillStyle = rugColor
    ctx.fillRect(0, 0, 512, 512)

    // Subtle horizontal woven tapestry wool grain
    for (let y = 0; y < 512; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)'
      ctx.fillRect(0, y, 512, 2)
    }

    // Rich dark border framing
    ctx.strokeStyle = borderColor
    ctx.lineWidth = 28
    ctx.strokeRect(24, 24, 464, 464)

    // Double gilded inner trim with repeating diamond motif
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

    // Spectral teal inner accent border
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.34)'
    ctx.lineWidth = 6
    ctx.strokeRect(82, 82, 348, 348)

    // Four ornate corner rosettes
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

    // Center Celestial Octagram & Crescent Medallion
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

    // 8-point starburst medallion
    ctx.strokeStyle = '#ca8a04'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const r = i % 2 === 0 ? 104 : 58
      const px = cx + Math.cos(a) * r
      const py = cy + Math.sin(a) * r
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fillStyle = 'rgba(180, 110, 30, 0.16)'
    ctx.fill()
    ctx.stroke()

    // Inner ring + crescent motif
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
 * Hand-painted Moonlit Gothic Leaded Diamond-Mullion Windowpane texture with
 * midnight twilight sky gradient, drifting mist clouds, twinkling stars & frosted rim.
 */
export function createGothicWindowPaneTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    // Rich moonlit twilight gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 256)
    sky.addColorStop(0, '#17254a')
    sky.addColorStop(0.45, '#2b477a')
    sky.addColorStop(0.85, '#466a9e')
    sky.addColorStop(1, '#263a63')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 256, 256)

    // Luminous moonlit halo in upper-left quadrant
    const moonGlow = ctx.createRadialGradient(84, 68, 8, 84, 68, 128)
    moonGlow.addColorStop(0, 'rgba(219, 234, 254, 0.58)')
    moonGlow.addColorStop(0.45, 'rgba(147, 197, 253, 0.22)')
    moonGlow.addColorStop(1, 'rgba(147, 197, 253, 0)')
    ctx.fillStyle = moonGlow
    ctx.fillRect(0, 0, 256, 256)

    // Soft drifting nocturnal cloud wisps
    ctx.fillStyle = 'rgba(15, 23, 52, 0.35)'
    for (const [cx, cy, rx, ry] of [
      [56, 178, 72, 22],
      [184, 146, 80, 20],
      [126, 214, 96, 24],
    ]) {
      ctx.beginPath()
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // Distant pinprick stars
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)'
    for (const [sx, sy, sr] of [
      [42, 34, 2],
      [168, 44, 2.4],
      [212, 76, 1.8],
      [128, 30, 1.6],
      [196, 110, 1.8],
      [48, 118, 1.6],
    ]) {
      ctx.beginPath()
      ctx.arc(sx, sy, sr, 0, Math.PI * 2)
      ctx.fill()
    }

    // Diagonal antique leaded-glass diamond muntins
    ctx.strokeStyle = 'rgba(18, 14, 30, 0.62)'
    ctx.lineWidth = 3
    for (let i = -256; i <= 512; i += 36) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i + 256, 256)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(i + 256, 0)
      ctx.lineTo(i, 256)
      ctx.stroke()
    }

    // Frosted dark condensation edge vignette
    const vig = ctx.createRadialGradient(128, 128, 60, 128, 128, 165)
    vig.addColorStop(0, 'rgba(0,0,0,0)')
    vig.addColorStop(1, 'rgba(10, 14, 32, 0.55)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, 256, 256)
  }
  return enhanceCanvasTexture(canvas, true)
}

/**
 * Custom painted luminous Arcane Floor Sigil texture with concentric compass rings,
 * 8-point star geometry, and mystic tick marks for Ritual Altars, Hearth Pedestal & Caretaker aura.
 */
export function createArcaneFloorSigilTexture(hexColor = '#fbbf24'): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256)
    const cx = 128
    const cy = 128

    // Soft radial aura wash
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

    // Outer double astrological circles
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, 114, 0, Math.PI * 2)
    ctx.stroke()

    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, 98, 0, Math.PI * 2)
    ctx.stroke()

    // 24 compass degree tick notches around the ring
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      const major = i % 3 === 0
      ctx.lineWidth = major ? 3.5 : 1.5
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * (major ? 96 : 102), cy + Math.sin(a) * (major ? 96 : 102))
      ctx.lineTo(cx + Math.cos(a) * 114, cy + Math.sin(a) * 114)
      ctx.stroke()
    }

    // 4 cardinal diamond points
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2
      const px = cx + Math.cos(a) * 106
      const py = cy + Math.sin(a) * 106
      ctx.beginPath()
      ctx.arc(px, py, 5.5, 0, Math.PI * 2)
      ctx.fill()
    }

    // Inner dashed ritual ring
    ctx.lineWidth = 2.5
    ctx.setLineDash([10, 8])
    ctx.beginPath()
    ctx.arc(cx, cy, 76, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
  }
  return enhanceCanvasTexture(canvas, true)
}

/**
 * Hand-painted Heraldic Manor Tapestry Banner texture featuring the Ghostlight Inn
 * antique-gold lantern & crescent crest on plush crimson velvet.
 */
export function createManorBannerTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(192, 320)
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 320)
    grad.addColorStop(0, '#781534')
    grad.addColorStop(0.55, '#590f28')
    grad.addColorStop(1, '#3b0a1b')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 192, 320)

    // Gilded side trim lines
    ctx.strokeStyle = '#d97706'
    ctx.lineWidth = 4
    ctx.strokeRect(12, 12, 168, 296)
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(20, 20, 152, 280)

    // Heraldic Crescent Moon Crest
    const cx = 96
    const cy = 128
    ctx.fillStyle = '#fbbf24'
    ctx.beginPath()
    ctx.arc(cx, cy, 42, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#590f28'
    ctx.beginPath()
    ctx.arc(cx + 16, cy - 10, 36, 0, Math.PI * 2)
    ctx.fill()

    // Glowing Ghostlight Lantern suspended beneath crescent
    ctx.strokeStyle = '#fde68a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(cx, cy + 44)
    ctx.lineTo(cx, cy + 62)
    ctx.stroke()
    ctx.fillStyle = '#fef08a'
    ctx.beginPath()
    ctx.moveTo(cx, cy + 62)
    ctx.lineTo(cx + 18, cy + 84)
    ctx.lineTo(cx, cy + 110)
    ctx.lineTo(cx - 18, cy + 84)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#d97706'
    ctx.lineWidth = 3
    ctx.stroke()

    // Bottom woven gold fringe bars
    ctx.fillStyle = '#d97706'
    for (let x = 16; x < 176; x += 10) {
      ctx.fillRect(x, 294, 5, 22)
    }
  }
  return enhanceCanvasTexture(canvas, true)
}

/**
 * Hand-painted illustrated apothecary hanging plaque texture for each of the 3 Ritual Altars
 * (Soulflame Jar, Ecto Elixir Flask, Séance Incense Censer) so every station reads like a
 * handcrafted storybook game signpost from across the manor.
 */
export function createAltarSignTexture(
  kind: 'amber' | 'moonmint' | 'starberry',
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    // Rich dark stained oak plaque base
    const bg = ctx.createLinearGradient(0, 0, 0, 256)
    bg.addColorStop(0, '#2a1a2e')
    bg.addColorStop(1, '#160d1c')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 256, 256)

    const accent = kind === 'amber' ? '#fbbf24' : kind === 'moonmint' ? '#2dd4bf' : '#fb7185'
    const glow =
      kind === 'amber'
        ? 'rgba(251, 191, 36, 0.34)'
        : kind === 'moonmint'
          ? 'rgba(45, 212, 191, 0.34)'
          : 'rgba(251, 113, 133, 0.34)'

    // Soft glowing radial backdrop behind icon
    const rad = ctx.createRadialGradient(128, 120, 12, 128, 120, 92)
    rad.addColorStop(0, glow)
    rad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rad
    ctx.fillRect(0, 0, 256, 256)

    // Engraved double antique-gold Victorian frame
    ctx.strokeStyle = accent
    ctx.lineWidth = 7
    ctx.strokeRect(12, 12, 232, 232)
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.35)'
    ctx.lineWidth = 2.5
    ctx.strokeRect(24, 24, 208, 208)

    // Corner brass studs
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
      // Illustrated Soulflame Apothecary Jar
      ctx.fillStyle = '#92400e'
      ctx.fillRect(102, 46, 52, 24)
      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.roundRect(74, 72, 108, 126, 28)
      ctx.fillStyle = 'rgba(120, 53, 15, 0.55)'
      ctx.fill()
      ctx.stroke()
      // Luminous Soulflame inside jar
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
    } else if (kind === 'moonmint') {
      // Illustrated Ecto Elixir Alchemy Flask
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
      // Glowing swirling ecto liquid + bubbles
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
    } else {
      // Illustrated Séance Rose Incense Censer + Swirling Smoke Plumes
      ctx.strokeStyle = '#fda4af'
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      // Rising incense plumes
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
      // Ornate bronze censer bowl
      ctx.fillStyle = '#9f1239'
      ctx.strokeStyle = '#fb7185'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.arc(128, 138, 48, 0, Math.PI)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      // Pedestal foot
      ctx.fillStyle = '#fbbf24'
      ctx.fillRect(114, 184, 28, 12)
      ctx.fillRect(96, 194, 64, 10)
    }

    // Engraved bottom plaque caption
    const label = kind === 'amber' ? 'SOULFLAME' : kind === 'moonmint' ? 'ECTO ELIXIR' : 'INCENSE'
    ctx.fillStyle = '#fef3c7'
    ctx.font = 'bold 22px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 128, 224)
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Hand-painted gilded tavern signboard texture for the exterior "GHOSTLIGHT INN" swinging sign. */
export function createTavernSignboardTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 256)
  if (ctx) {
    // Weathered midnight-plum wooden plank board
    const bg = ctx.createLinearGradient(0, 0, 0, 256)
    bg.addColorStop(0, '#2a1a35')
    bg.addColorStop(0.5, '#1d1228')
    bg.addColorStop(1, '#140c1d')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 512, 256)

    // Subtle woodgrain lines
    ctx.fillStyle = 'rgba(255,255,255,0.03)'
    for (let y = 14; y < 248; y += 22) {
      ctx.fillRect(14, y, 484, 3)
    }

    // Ornate antique-gold border with beveled corner notches
    ctx.strokeStyle = '#d97706'
    ctx.lineWidth = 8
    ctx.strokeRect(14, 14, 484, 228)
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)'
    ctx.lineWidth = 2.5
    ctx.strokeRect(26, 26, 460, 204)

    // Warm radial lantern halo on left crest
    const halo = ctx.createRadialGradient(92, 128, 8, 92, 128, 68)
    halo.addColorStop(0, 'rgba(253, 224, 71, 0.52)')
    halo.addColorStop(1, 'rgba(253, 224, 71, 0)')
    ctx.fillStyle = halo
    ctx.fillRect(24, 48, 136, 160)

    // Painted golden crescent & spirit lantern emblem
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

    // Gold-leaf Victorian lettering
    ctx.fillStyle = '#fde68a'
    ctx.font = 'bold 42px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('GHOSTLIGHT', 312, 102)

    ctx.fillStyle = '#5eead4'
    ctx.font = 'bold 28px Georgia, serif'
    ctx.fillText('—  INN  —', 312, 158)

    ctx.fillStyle = 'rgba(254, 243, 199, 0.65)'
    ctx.font = 'italic 16px Georgia, serif'
    ctx.fillText('Open Midnight Till Dawn', 312, 200)
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Hand-painted luminous Full Harvest/Midnight Moon texture with lunar craters & soft silver halo. */
export function createFullMoonTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512)
    const cx = 256
    const cy = 256

    // Outer ethereal atmospheric halo
    const outer = ctx.createRadialGradient(cx, cy, 110, cx, cy, 252)
    outer.addColorStop(0, 'rgba(224, 242, 254, 0.55)')
    outer.addColorStop(0.45, 'rgba(147, 197, 253, 0.22)')
    outer.addColorStop(1, 'rgba(147, 197, 253, 0)')
    ctx.fillStyle = outer
    ctx.fillRect(0, 0, 512, 512)

    // Luminous moon disc
    const disc = ctx.createRadialGradient(cx - 28, cy - 30, 18, cx, cy, 132)
    disc.addColorStop(0, '#fefce8')
    disc.addColorStop(0.65, '#e0f2fe')
    disc.addColorStop(1, '#93c5fd')
    ctx.fillStyle = disc
    ctx.beginPath()
    ctx.arc(cx, cy, 128, 0, Math.PI * 2)
    ctx.fill()

    // Painted lunar maria & craters clipped neatly to disc
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, 126, 0, Math.PI * 2)
    ctx.clip()

    const craters: [number, number, number, string][] = [
      [212, 206, 36, 'rgba(100, 116, 165, 0.28)'],
      [294, 242, 42, 'rgba(100, 116, 165, 0.22)'],
      [234, 304, 30, 'rgba(100, 116, 165, 0.24)'],
      [318, 182, 20, 'rgba(100, 116, 165, 0.22)'],
      [186, 268, 22, 'rgba(100, 116, 165, 0.2)'],
      [272, 326, 16, 'rgba(100, 116, 165, 0.24)'],
    ]
    for (const [mx, my, mr, col] of craters) {
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.arc(mx, my, mr, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(mx - 2, my - 2, mr * 0.85, 0.6, 2.5)
      ctx.stroke()
    }
    ctx.restore()
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Hand-painted expanding Spectral Bell Sonar Rune-Wave texture with concentric sacred arcs & chime motes. */
export function createBellSonarTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512)
    const cx = 256
    const cy = 256

    // Soft glowing turquoise wave band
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

    // Crisp outer and inner engraved sonar rings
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

    // 12 radial chime diamond stars around the wave crest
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

/** Hand-painted midnight velvet celestial backing tapestry for the Curio Alcove cabinets. */
export function createAlcoveTapestryTexture(): THREE.CanvasTexture {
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

    // Constellation starburst & orbit lines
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
 * Rich Victorian Carved Mahogany Woodgrain + Subtle Molded Paneling Texture.
 * Replaces flat untextured brown boxes across counters, cabinets, wainscoting,
 * bookcases, grandfather clock, gramophone, pilasters, and tabletops.
 */
export function createCarvedMahoganyWoodTexture(
  baseHex = '#3d221c',
  grainHex = '#24120f',
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512)
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 512)
    grad.addColorStop(0, baseHex)
    grad.addColorStop(0.5, '#4b2a22')
    grad.addColorStop(1, '#311a15')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 512, 512)

    // Organic fine mahogany woodgrain fibers
    for (let y = 0; y < 512; y += 3) {
      const wave = Math.sin(y * 0.06) * 0.5 + 0.5
      ctx.fillStyle =
        y % 6 === 0
          ? `rgba(22, 10, 8, ${0.18 + wave * 0.16})`
          : `rgba(180, 118, 88, ${0.04 + wave * 0.05})`
      ctx.fillRect(0, y, 512, 2)
    }

    // Subtle swirling wood knots & cathedral grain arcs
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

    // Recessed Victorian beveled wainscot trim border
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
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Matching woodgrain bump map for tactile sheen & carved panel depth. */
export function createMahoganyWoodBumpTexture(): THREE.CanvasTexture {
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
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/**
 * Hand-painted Gothic Carved Rune-Stone Texture with chiseled ashlar blocks,
 * etched antique silver-gold celestial runes, and subtle mossy crevices.
 * Used on the Celestial Blessing Shrine, Moon-Fountain, Planters & Stone Steps.
 */
export function createCarvedRuneStoneTexture(withRunes = true): THREE.CanvasTexture {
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
        // Top chiseled moonlight highlight
        ctx.fillStyle = 'rgba(216, 224, 255, 0.11)'
        ctx.fillRect(x + 4, y + 2, w - 8, 4)
        // Bottom ambient shadow
        ctx.fillStyle = 'rgba(10, 8, 18, 0.34)'
        ctx.fillRect(x + 4, y + h - 5, w - 8, 4)
      }
    }

    // Subtle stone grain speckles
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(8,6,14,0.14)'
      ctx.fillRect((i * 73) % 512, (i * 139) % 512, 3, 3)
    }

    if (withRunes) {
      // Engraved antique gold & moonlit silver celestial band around mid-shaft
      ctx.strokeStyle = 'rgba(246, 218, 146, 0.58)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(0, 214)
      ctx.lineTo(512, 214)
      ctx.moveTo(0, 298)
      ctx.lineTo(512, 298)
      ctx.stroke()

      for (let x = 32; x < 512; x += 64) {
        // 4-point star & crescent rune carved into the stone frieze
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
      // Subtle mossy patina in mortar seams for planters & courtyard walls
      ctx.fillStyle = 'rgba(24, 118, 98, 0.2)'
      for (let i = 0; i < 28; i++) {
        ctx.beginPath()
        ctx.arc((i * 97) % 512, (i * 151) % 512, 10 + (i % 14), 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Matching bump texture for carved gothic stone blocks & frieze runes. */
export function createCarvedStoneBumpTexture(): THREE.CanvasTexture {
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
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/**
 * Hand-painted Victorian Brocade Velvet Drapery Texture with vertical woven sheen
 * and antique-gold scalloped hem embroidery for window curtains & velvet trims.
 */
export function createVelvetDraperyTexture(baseHex = '#57122d'): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    ctx.fillStyle = baseHex
    ctx.fillRect(0, 0, 256, 256)

    // Plush vertical velvet fold highlights & deep shadow valleys
    for (let x = 0; x < 256; x += 32) {
      const fGrad = ctx.createLinearGradient(x, 0, x + 32, 0)
      fGrad.addColorStop(0, 'rgba(10, 4, 12, 0.45)')
      fGrad.addColorStop(0.45, 'rgba(255, 195, 210, 0.12)')
      fGrad.addColorStop(1, 'rgba(10, 4, 12, 0.45)')
      ctx.fillStyle = fGrad
      ctx.fillRect(x, 0, 32, 256)
    }

    // Subtle embossed gold damask flecks
    ctx.fillStyle = 'rgba(230, 176, 76, 0.16)'
    for (let y = 24; y < 210; y += 36) {
      for (let x = 16; x < 256; x += 32) {
        ctx.beginPath()
        ctx.moveTo(x, y - 8)
        ctx.lineTo(x + 5, y)
        ctx.lineTo(x, y + 8)
        ctx.lineTo(x - 5, y)
        ctx.closePath()
        ctx.fill()
      }
    }

    // Gold embroidered curtain hem band
    ctx.fillStyle = 'rgba(217, 150, 48, 0.85)'
    ctx.fillRect(0, 232, 256, 6)
    ctx.fillRect(0, 244, 256, 3)
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}

/**
 * Hand-painted Library Bookshelf Spines Texture with richly bound Victorian tomes,
 * gilded spine bands, and leather texture (replaces giant solid-color brick boxes!).
 */
export function createBookSpinesTexture(): THREE.CanvasTexture {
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

      // Spine leather body + cylindrical shading
      ctx.fillStyle = col
      ctx.fillRect(x, y, bw - 2, bh)
      const shade = ctx.createLinearGradient(x, 0, x + bw - 2, 0)
      shade.addColorStop(0, 'rgba(0,0,0,0.42)')
      shade.addColorStop(0.35, 'rgba(255,255,255,0.14)')
      shade.addColorStop(1, 'rgba(0,0,0,0.45)')
      ctx.fillStyle = shade
      ctx.fillRect(x, y, bw - 2, bh)

      // Gold-leaf Victorian raised spine bands
      ctx.fillStyle = '#d99a32'
      ctx.fillRect(x + 2, y + 18, bw - 6, 4)
      ctx.fillRect(x + 2, y + 28, bw - 6, 2)
      ctx.fillRect(x + 2, 168, bw - 6, 4)
      // Tiny title cartouche
      ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'
      ctx.fillRect(x + 4, y + 46, bw - 10, 26)

      x += bw
      idx++
    }
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = THREE.RepeatWrapping
  return tex
}

/** Hand-painted brass-riveted leather steamer trunk texture with vintage Victorian hotel luggage tags. */
export function createSteamerTrunkTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    ctx.fillStyle = '#4a251d'
    ctx.fillRect(0, 0, 256, 256)
    // Horizontal wooden protective trunk slats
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
    // Vintage oval paranormal resort luggage stickers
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

/** Hand-painted inlaid walnut & gold marquetry radial parlor tabletop texture. */
export function createMarquetryTabletopTexture(): THREE.CanvasTexture {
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

    // Subtle radial veneer grain lines
    ctx.strokeStyle = 'rgba(20, 10, 8, 0.25)'
    ctx.lineWidth = 1.5
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(a) * 128, cy + Math.sin(a) * 128)
      ctx.stroke()
    }

    // Double brass-inlaid Victorian marquetry rings near rim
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

/** Hand-painted woven crimson-and-gold hearth & entryway runner rug texture. */
export function createWovenRunnerTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 128)
  if (ctx) {
    ctx.fillStyle = '#5c1830'
    ctx.fillRect(0, 0, 256, 128)
    for (let y = 0; y < 128; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)'
      ctx.fillRect(0, y, 256, 2)
    }
    ctx.strokeStyle = '#ca8a04'
    ctx.lineWidth = 6
    ctx.strokeRect(10, 10, 236, 108)
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.35)'
    ctx.lineWidth = 3
    ctx.strokeRect(20, 20, 216, 88)
    // Centered crescent star motif
    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)'
    ctx.beginPath()
    ctx.moveTo(128, 36)
    ctx.lineTo(148, 64)
    ctx.lineTo(128, 92)
    ctx.lineTo(108, 64)
    ctx.closePath()
    ctx.fill()
  }
  return enhanceCanvasTexture(canvas, true)
}

/** Hand-painted Celestial Starlight Blessing Seal plaque for the front of the Blessing Shrine. */
export function createShrineSealPlaqueTexture(): THREE.CanvasTexture {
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

    // Outer pearlescent-gold seal ring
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

    // Diagonal star rays
    ctx.strokeStyle = '#bae6fd'
    ctx.lineWidth = 7
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(68, 68)
    ctx.lineTo(188, 188)
    ctx.moveTo(188, 68)
    ctx.lineTo(68, 188)
    ctx.stroke()

    // Crisp 4-point celestial starburst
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
