// tslint:disable
/* eslint-disable */

/**
 * Homescreen / PWA Metadata, Raster App Icons & Standalone Launch Polish
 * for Sanctuary Defense.
 *
 * Generates synchronous, 100% self-contained opaque PNG app icons (iOS Safari
 * requires opaque PNGs for apple-touch-icon), maskable Android icons, favicons,
 * iOS standalone launch splash screens, Web App Manifest, and edge-to-edge
 * standalone viewport/overscroll styling.
 */

const APP_NAME = 'Sanctuary Defense'
const APP_SHORT_NAME = 'Sanctuary'
const APP_DESC =
  'Build Victorian ghost-hunting towers, unlock arcane perks, and defend your sanctuary from invading spirits.'
const THEME_BG = '#0d0912'

let installed = false
let manifestBlobUrl: string | null = null

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5))
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

/**
 * Draws the bespoke Victorian Sanctuary Defense emblem onto a square canvas.
 * Fully opaque background so iOS Safari never fills transparent pixels black.
 * When `maskable` is true, shrinks focal artwork cleanly inside Android's 72% safe circle.
 */
function renderSanctuaryIconCanvas(size: number, maskable: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const s = size
  const cx = s * 0.5
  const cy = s * 0.5

  // 1. Rich Midnight Victorian Sky Gradient (100% opaque edge-to-edge)
  const skyGrad = ctx.createRadialGradient(
    cx,
    s * 0.36,
    Math.max(1, s * 0.04),
    cx,
    cy,
    Math.max(1, s * 0.78),
  )
  skyGrad.addColorStop(0, '#342259')
  skyGrad.addColorStop(0.42, '#1d1333')
  skyGrad.addColorStop(0.78, '#110b1c')
  skyGrad.addColorStop(1, '#090610')
  ctx.fillStyle = skyGrad
  ctx.fillRect(0, 0, s, s)

  // Scale focal scene inward for Android adaptive maskable safe zone
  const focalScale = maskable ? 0.76 : 0.94
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(focalScale, focalScale)
  ctx.translate(-cx, -cy)

  // 2. Subtle Moonlit Starfield
  const starPts: [number, number, number][] = [
    [0.19, 0.22, 0.008],
    [0.27, 0.16, 0.011],
    [0.74, 0.17, 0.01],
    [0.82, 0.25, 0.008],
    [0.16, 0.36, 0.007],
    [0.84, 0.38, 0.009],
    [0.36, 0.14, 0.007],
    [0.66, 0.14, 0.007],
  ]
  for (let i = 0; i < starPts.length; i++) {
    const [sx, sy, sr] = starPts[i]
    ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 243, 199, 0.85)' : 'rgba(186, 230, 253, 0.72)'
    ctx.beginPath()
    ctx.arc(s * sx, s * sy, Math.max(0.8, s * sr), 0, Math.PI * 2)
    ctx.fill()
  }

  // 3. Luminous Full Moon & Halo behind the Sanctuary Spire
  const moonX = s * 0.5
  const moonY = s * 0.36
  const moonHalo = ctx.createRadialGradient(
    moonX,
    moonY,
    Math.max(1, s * 0.06),
    moonX,
    moonY,
    Math.max(1, s * 0.34),
  )
  moonHalo.addColorStop(0, 'rgba(254, 240, 180, 0.52)')
  moonHalo.addColorStop(0.45, 'rgba(212, 175, 55, 0.16)')
  moonHalo.addColorStop(1, 'rgba(212, 175, 55, 0)')
  ctx.fillStyle = moonHalo
  ctx.beginPath()
  ctx.arc(moonX, moonY, Math.max(1, s * 0.34), 0, Math.PI * 2)
  ctx.fill()

  const moonDiscGrad = ctx.createRadialGradient(
    moonX - s * 0.04,
    moonY - s * 0.04,
    Math.max(1, s * 0.02),
    moonX,
    moonY,
    Math.max(1, s * 0.18),
  )
  moonDiscGrad.addColorStop(0, '#fffbeb')
  moonDiscGrad.addColorStop(0.7, '#f7df99')
  moonDiscGrad.addColorStop(1, '#d4af37')
  ctx.fillStyle = moonDiscGrad
  ctx.beginPath()
  ctx.arc(moonX, moonY, Math.max(1, s * 0.175), 0, Math.PI * 2)
  ctx.fill()

  // 4. Protective Emerald-Gold Spectral Ward Ring framing the Sanctuary
  ctx.strokeStyle = 'rgba(82, 191, 164, 0.45)'
  ctx.lineWidth = Math.max(1.5, s * 0.012)
  ctx.beginPath()
  ctx.arc(cx, s * 0.54, Math.max(1, s * 0.35), Math.PI * 1.12, Math.PI * 1.88)
  ctx.stroke()

  // Twin delicate spectral wisp trails curving away from the ward
  const drawWisp = (flip: number) => {
    const wx = cx + flip * s * 0.28
    const wy = s * 0.39
    const wispGrad = ctx.createRadialGradient(
      wx,
      wy,
      Math.max(0.5, s * 0.01),
      wx,
      wy,
      Math.max(1, s * 0.07),
    )
    wispGrad.addColorStop(0, 'rgba(165, 243, 252, 0.92)')
    wispGrad.addColorStop(0.45, 'rgba(94, 234, 212, 0.38)')
    wispGrad.addColorStop(1, 'rgba(94, 234, 212, 0)')
    ctx.fillStyle = wispGrad
    ctx.beginPath()
    ctx.arc(wx, wy, Math.max(1, s * 0.07), 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = 'rgba(165, 243, 252, 0.55)'
    ctx.lineWidth = Math.max(1, s * 0.011)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(wx, wy)
    ctx.quadraticCurveTo(wx + flip * s * 0.06, wy + s * 0.06, wx + flip * s * 0.015, wy + s * 0.13)
    ctx.stroke()
  }
  drawWisp(-1)
  drawWisp(1)

  // 5. Rolling Midnight Hillside & Mist Base
  const hillGrad = ctx.createLinearGradient(0, s * 0.72, 0, s * 0.96)
  hillGrad.addColorStop(0, '#1a2733')
  hillGrad.addColorStop(0.5, '#111622')
  hillGrad.addColorStop(1, '#090610')
  ctx.fillStyle = hillGrad
  ctx.beginPath()
  ctx.moveTo(0, s * 0.8)
  ctx.quadraticCurveTo(cx, s * 0.69, s, s * 0.8)
  ctx.lineTo(s, s)
  ctx.lineTo(0, s)
  ctx.closePath()
  ctx.fill()

  // Subtle emerald courtyard ward mist glow beneath house foundation
  const mistGrad = ctx.createRadialGradient(
    cx,
    s * 0.78,
    Math.max(1, s * 0.02),
    cx,
    s * 0.78,
    Math.max(1, s * 0.34),
  )
  mistGrad.addColorStop(0, 'rgba(82, 191, 164, 0.36)')
  mistGrad.addColorStop(0.6, 'rgba(56, 189, 248, 0.1)')
  mistGrad.addColorStop(1, 'rgba(13, 9, 18, 0)')
  ctx.fillStyle = mistGrad
  ctx.fillRect(s * 0.1, s * 0.65, s * 0.8, s * 0.28)

  // 6. Iconic Victorian Sanctuary Mansion Silhouette (Crisp Architectural Layers)
  const wallFill = '#1b1428'
  const roofFill = '#100c1b'
  const trimStroke = '#d4af37'

  // Main sanctuary body
  ctx.fillStyle = wallFill
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.42)'
  ctx.lineWidth = Math.max(1, s * 0.008)
  ctx.fillRect(s * 0.3, s * 0.47, s * 0.4, s * 0.32)
  ctx.strokeRect(s * 0.3, s * 0.47, s * 0.4, s * 0.32)

  // Left Victorian Witch's-Cap Octagonal Turret
  ctx.fillStyle = '#211932'
  ctx.fillRect(s * 0.22, s * 0.42, s * 0.13, s * 0.37)
  ctx.strokeRect(s * 0.22, s * 0.42, s * 0.13, s * 0.37)

  // Concave Witch's-Cap Turret Spire
  ctx.fillStyle = roofFill
  ctx.beginPath()
  ctx.moveTo(s * 0.195, s * 0.425)
  ctx.quadraticCurveTo(s * 0.275, s * 0.34, s * 0.285, s * 0.185)
  ctx.quadraticCurveTo(s * 0.295, s * 0.34, s * 0.375, s * 0.425)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Turret Spire Needle Finial
  ctx.strokeStyle = trimStroke
  ctx.lineWidth = Math.max(1, s * 0.009)
  ctx.beginPath()
  ctx.moveTo(s * 0.285, s * 0.19)
  ctx.lineTo(s * 0.285, s * 0.135)
  ctx.stroke()

  // Right Side Wing + Victorian Chimney
  ctx.fillStyle = '#201830'
  ctx.fillRect(s * 0.65, s * 0.51, s * 0.125, s * 0.28)
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.38)'
  ctx.strokeRect(s * 0.65, s * 0.51, s * 0.125, s * 0.28)
  // Chimney stack
  ctx.fillStyle = '#171124'
  ctx.fillRect(s * 0.685, s * 0.36, s * 0.055, s * 0.15)

  // Steep Second-Empire Mansard Roof
  ctx.fillStyle = roofFill
  ctx.beginPath()
  ctx.moveTo(s * 0.29, s * 0.475)
  ctx.lineTo(s * 0.35, s * 0.36)
  ctx.lineTo(s * 0.66, s * 0.36)
  ctx.lineTo(s * 0.72, s * 0.475)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Right wing pitched roof
  ctx.beginPath()
  ctx.moveTo(s * 0.64, s * 0.515)
  ctx.lineTo(s * 0.715, s * 0.435)
  ctx.lineTo(s * 0.795, s * 0.515)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Central Projecting Gothic Attic Gable & Golden Spire
  ctx.fillStyle = '#231b35'
  ctx.beginPath()
  ctx.moveTo(s * 0.405, s * 0.475)
  ctx.lineTo(s * 0.405, s * 0.39)
  ctx.lineTo(cx, s * 0.275)
  ctx.lineTo(s * 0.595, s * 0.39)
  ctx.lineTo(s * 0.595, s * 0.475)
  ctx.closePath()
  ctx.fill()
  // Golden roof bargeboards on central gable
  ctx.strokeStyle = trimStroke
  ctx.lineWidth = Math.max(1.2, s * 0.013)
  ctx.beginPath()
  ctx.moveTo(s * 0.39, s * 0.4)
  ctx.lineTo(cx, s * 0.268)
  ctx.lineTo(s * 0.61, s * 0.4)
  ctx.stroke()
  // Central finial needle + gold diamond
  ctx.beginPath()
  ctx.moveTo(cx, s * 0.268)
  ctx.lineTo(cx, s * 0.205)
  ctx.stroke()
  ctx.fillStyle = '#f5e1a4'
  ctx.beginPath()
  ctx.arc(cx, s * 0.205, Math.max(1, s * 0.014), 0, Math.PI * 2)
  ctx.fill()

  // Horizontal golden cornice belt trim
  ctx.fillStyle = trimStroke
  ctx.fillRect(s * 0.21, s * 0.47, s * 0.58, Math.max(1.5, s * 0.013))
  ctx.fillRect(s * 0.27, s * 0.782, s * 0.48, Math.max(1.5, s * 0.016))

  // 7. Glowing Warm Amber Victorian Arched Windows & Sanctuary Doorway
  const drawArchedWindow = (wx: number, wy: number, ww: number, wh: number, glow = '#fbbf24') => {
    const r = ww * 0.5
    // Soft outer window light bloom
    const wg = ctx.createRadialGradient(
      wx + r,
      wy + wh * 0.5,
      Math.max(0.5, r * 0.2),
      wx + r,
      wy + wh * 0.5,
      Math.max(1, wh * 1.1),
    )
    wg.addColorStop(0, 'rgba(251, 191, 36, 0.55)')
    wg.addColorStop(1, 'rgba(251, 191, 36, 0)')
    ctx.fillStyle = wg
    ctx.beginPath()
    ctx.arc(wx + r, wy + wh * 0.5, Math.max(1, wh * 1.1), 0, Math.PI * 2)
    ctx.fill()

    // Glowing amber glass pane
    const paneGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh)
    paneGrad.addColorStop(0, '#fef9c3')
    paneGrad.addColorStop(0.5, glow)
    paneGrad.addColorStop(1, '#d97706')
    ctx.fillStyle = paneGrad
    ctx.beginPath()
    ctx.arc(wx + r, wy + r, Math.max(0.5, r), Math.PI, 0)
    ctx.lineTo(wx + ww, wy + wh)
    ctx.lineTo(wx, wy + wh)
    ctx.closePath()
    ctx.fill()

    // Fine wrought-iron gothic window muntin crossbars
    ctx.strokeStyle = '#1b1428'
    ctx.lineWidth = Math.max(0.8, s * 0.006)
    ctx.beginPath()
    ctx.moveTo(wx + r, wy)
    ctx.lineTo(wx + r, wy + wh)
    ctx.moveTo(wx, wy + wh * 0.56)
    ctx.lineTo(wx + ww, wy + wh * 0.56)
    ctx.stroke()
  }

  // Attic rose/gable window
  drawArchedWindow(cx - s * 0.036, s * 0.355, s * 0.072, s * 0.088)
  // Turret tower window
  drawArchedWindow(s * 0.26, s * 0.52, s * 0.052, s * 0.095)
  // Main facade upper twin windows
  drawArchedWindow(s * 0.375, s * 0.515, s * 0.056, s * 0.095)
  drawArchedWindow(s * 0.569, s * 0.515, s * 0.056, s * 0.095)
  // Right wing window
  drawArchedWindow(s * 0.688, s * 0.555, s * 0.05, s * 0.085)

  // Grand Arched Sanctuary Front Entryway (warm welcoming hearth light!)
  drawArchedWindow(cx - s * 0.054, s * 0.645, s * 0.108, s * 0.138, '#fde047')
  ctx.strokeStyle = trimStroke
  ctx.lineWidth = Math.max(1, s * 0.01)
  ctx.beginPath()
  ctx.arc(cx, s * 0.645 + s * 0.054, Math.max(1, s * 0.054), Math.PI, 0)
  ctx.lineTo(cx + s * 0.054, s * 0.783)
  ctx.moveTo(cx - s * 0.054, s * 0.645 + s * 0.054)
  ctx.lineTo(cx - s * 0.054, s * 0.783)
  ctx.stroke()

  // Golden cobblestone walkway leading out from Sanctuary steps
  const pathGrad = ctx.createLinearGradient(cx, s * 0.785, cx, s * 0.94)
  pathGrad.addColorStop(0, 'rgba(245, 225, 164, 0.52)')
  pathGrad.addColorStop(0.5, 'rgba(148, 163, 184, 0.28)')
  pathGrad.addColorStop(1, 'rgba(148, 163, 184, 0)')
  ctx.fillStyle = pathGrad
  ctx.beginPath()
  ctx.moveTo(cx - s * 0.055, s * 0.785)
  ctx.lineTo(cx + s * 0.055, s * 0.785)
  ctx.lineTo(cx + s * 0.145, s * 0.94)
  ctx.lineTo(cx - s * 0.145, s * 0.94)
  ctx.closePath()
  ctx.fill()

  ctx.restore()

  // 8. Refined Antique-Brass Inner Border Frame (on standard icons; stays clear of iOS squircle corners!)
  if (!maskable) {
    const inset = s * 0.055
    const bw = s - inset * 2
    const borderGrad = ctx.createLinearGradient(0, 0, s, s)
    borderGrad.addColorStop(0, 'rgba(245, 228, 179, 0.82)')
    borderGrad.addColorStop(0.5, 'rgba(201, 162, 75, 0.68)')
    borderGrad.addColorStop(1, 'rgba(138, 102, 34, 0.82)')
    ctx.strokeStyle = borderGrad
    ctx.lineWidth = Math.max(1.5, s * 0.018)
    roundedRectPath(ctx, inset, inset, bw, bw, s * 0.16)
    ctx.stroke()
  }

  return canvas
}

function generatePngIconDataUrl(size: number, maskable: boolean): string | null {
  try {
    const canvas = renderSanctuaryIconCanvas(size, maskable)
    return canvas ? canvas.toDataURL('image/png') : null
  } catch {
    return null
  }
}

/**
 * Generates an iOS standalone launch splash screen matching the device viewport
 * so launching from the Home Screen fades straight into dark Victorian branding
 * with ZERO white flash.
 */
function generateSplashDataUrl(width: number, height: number): string | null {
  try {
    if (typeof document === 'undefined') return null
    const maxEdge = 1024
    const scale = Math.min(1, maxEdge / Math.max(width, height, 1))
    const w = Math.max(200, Math.round(width * scale))
    const h = Math.max(200, Math.round(height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    // Deep obsidian-violet backdrop matching App.tsx root
    const bg = ctx.createRadialGradient(
      w * 0.5,
      h * 0.44,
      Math.max(1, Math.min(w, h) * 0.06),
      w * 0.5,
      h * 0.5,
      Math.max(1, Math.max(w, h) * 0.72),
    )
    bg.addColorStop(0, '#24183d')
    bg.addColorStop(0.52, '#130d20')
    bg.addColorStop(1, THEME_BG)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)

    // Centered crisp Sanctuary emblem
    const iconSize = Math.round(Math.min(w, h) * 0.34)
    const iconCanvas = renderSanctuaryIconCanvas(Math.max(128, iconSize), false)
    if (iconCanvas) {
      const ix = Math.round((w - iconSize) * 0.5)
      const iy = Math.round(h * 0.42 - iconSize * 0.5)
      ctx.save()
      roundedRectPath(ctx, ix, iy, iconSize, iconSize, iconSize * 0.22)
      ctx.clip()
      ctx.drawImage(iconCanvas, ix, iy, iconSize, iconSize)
      ctx.restore()
    }

    // Subtle brass divider + engraved title
    const titleY = Math.round(h * 0.42 + iconSize * 0.5 + Math.min(w, h) * 0.09)
    const fontSize = Math.max(18, Math.round(Math.min(w, h) * 0.055))
    ctx.fillStyle = '#e8cf8a'
    ctx.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('SANCTUARY DEFENSE', w * 0.5, titleY)

    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

/** Crisp scalable vector SVG icon for browser tabs & manifest vector fallback. */
function buildSvgFaviconDataUrl(): string {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">',
    '<defs>',
    '<radialGradient id="sky" cx="50%" cy="36%" r="74%">',
    '<stop offset="0%" stop-color="#342259"/>',
    '<stop offset="45%" stop-color="#1d1333"/>',
    '<stop offset="100%" stop-color="#090610"/>',
    '</radialGradient>',
    '<radialGradient id="moon" cx="44%" cy="42%" r="60%">',
    '<stop offset="0%" stop-color="#fffbeb"/>',
    '<stop offset="72%" stop-color="#f7df99"/>',
    '<stop offset="100%" stop-color="#d4af37"/>',
    '</radialGradient>',
    '</defs>',
    '<rect width="512" height="512" fill="url(#sky)"/>',
    '<circle cx="256" cy="186" r="88" fill="url(#moon)"/>',
    '<path d="M0 408 Q256 352 512 408 L512 512 L0 512 Z" fill="#111622"/>',
    '<rect x="116" y="216" width="66" height="186" fill="#211932" stroke="#d4af37" stroke-opacity="0.45" stroke-width="4"/>',
    '<path d="M104 218 Q144 176 149 98 Q154 176 194 218 Z" fill="#100c1b" stroke="#d4af37" stroke-opacity="0.5" stroke-width="4"/>',
    '<line x1="149" y1="98" x2="149" y2="70" stroke="#d4af37" stroke-width="5" stroke-linecap="round"/>',
    '<rect x="156" y="242" width="200" height="160" fill="#1b1428" stroke="#d4af37" stroke-opacity="0.45" stroke-width="4"/>',
    '<rect x="332" y="262" width="64" height="140" fill="#201830" stroke="#d4af37" stroke-opacity="0.4" stroke-width="4"/>',
    '<polygon points="150,244 182,186 334,186 366,244" fill="#100c1b" stroke="#d4af37" stroke-opacity="0.45" stroke-width="4"/>',
    '<polygon points="208,244 208,200 256,142 304,200 304,244" fill="#231b35"/>',
    '<polyline points="200,206 256,138 312,206" fill="none" stroke="#d4af37" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
    '<line x1="256" y1="138" x2="256" y2="106" stroke="#d4af37" stroke-width="5" stroke-linecap="round"/>',
    '<rect x="110" y="240" width="292" height="7" fill="#d4af37"/>',
    '<rect x="238" y="186" width="36" height="44" rx="18" fill="#fbbf24"/>',
    '<rect x="135" y="268" width="26" height="46" rx="13" fill="#fbbf24"/>',
    '<rect x="192" y="264" width="28" height="48" rx="14" fill="#fbbf24"/>',
    '<rect x="292" y="264" width="28" height="48" rx="14" fill="#fbbf24"/>',
    '<rect x="352" y="284" width="24" height="42" rx="12" fill="#fbbf24"/>',
    '<path d="M228 402 L228 354 A28 28 0 0 1 284 354 L284 402 Z" fill="#fde047" stroke="#d4af37" stroke-width="5"/>',
    '<rect x="28" y="28" width="456" height="456" rx="82" fill="none" stroke="#d4af37" stroke-opacity="0.72" stroke-width="9"/>',
    '</svg>',
  ].join('')
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertLink(id: string, attrs: Record<string, string>): HTMLLinkElement {
  let el = document.getElementById(id) as HTMLLinkElement | null
  if (!el) {
    el = document.createElement('link')
    el.id = id
    document.head.appendChild(el)
  }
  Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v))
  return el
}

/**
 * Installs all Add-to-Home-Screen / PWA metadata, opaque PNG Apple Touch Icons,
 * adaptive maskable Android icons, launch splash screens, Web App Manifest,
 * and standalone native-feeling root CSS into document.head.
 */
export function installHomescreenMetadata(): void {
  if (installed || typeof window === 'undefined' || typeof document === 'undefined') {
    return
  }
  installed = true

  try {
    // 1. Page Title & Core PWA / Mobile Meta Tags
    document.title = APP_NAME

    // Ensure viewport-fit=cover so iOS notch/Dynamic Island & home bar render full-bleed
    const viewportMeta = document.head.querySelector<HTMLMetaElement>('meta[name="viewport"]')
    const desiredViewport =
      'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'
    if (viewportMeta) {
      const curr = viewportMeta.getAttribute('content') ?? ''
      if (!curr.includes('viewport-fit=cover')) {
        viewportMeta.setAttribute('content', curr ? `${curr}, viewport-fit=cover` : desiredViewport)
      }
    } else {
      upsertMeta('name', 'viewport', desiredViewport)
    }

    upsertMeta('name', 'application-name', APP_NAME)
    upsertMeta('name', 'description', APP_DESC)
    upsertMeta('name', 'theme-color', THEME_BG)
    upsertMeta('name', 'msapplication-TileColor', THEME_BG)
    upsertMeta('name', 'mobile-web-app-capable', 'yes')
    upsertMeta('name', 'apple-mobile-web-app-capable', 'yes')
    upsertMeta('name', 'apple-mobile-web-app-status-bar-style', 'black-translucent')
    upsertMeta('name', 'apple-mobile-web-app-title', APP_SHORT_NAME)
    upsertMeta('name', 'format-detection', 'telephone=no')
    upsertMeta('property', 'og:title', APP_NAME)
    upsertMeta('property', 'og:description', APP_DESC)
    upsertMeta('property', 'og:type', 'website')

    // 2. Crisp Vector + Raster PNG Icons (iOS Safari requires opaque PNG!)
    const svgFavicon = buildSvgFaviconDataUrl()
    const png32 = generatePngIconDataUrl(32, false)
    const png152 = generatePngIconDataUrl(152, false)
    const png167 = generatePngIconDataUrl(167, false)
    const png180 = generatePngIconDataUrl(180, false)
    const png192 = generatePngIconDataUrl(192, false)
    const png512 = generatePngIconDataUrl(512, false)
    const png512Maskable = generatePngIconDataUrl(512, true)

    upsertLink('sd-favicon-svg', {
      rel: 'icon',
      type: 'image/svg+xml',
      href: svgFavicon,
    })
    if (png32) {
      upsertLink('sd-favicon-32', {
        rel: 'icon',
        type: 'image/png',
        sizes: '32x32',
        href: png32,
      })
      upsertLink('sd-shortcut-icon', {
        rel: 'shortcut icon',
        type: 'image/png',
        href: png32,
      })
    }
    if (png192) {
      upsertLink('sd-favicon-192', {
        rel: 'icon',
        type: 'image/png',
        sizes: '192x192',
        href: png192,
      })
    }

    // iOS & iPadOS Apple Touch Icons (180 iPhone Retina, 167 iPad Pro, 152 iPad + default)
    if (png180) {
      upsertLink('sd-apple-icon-default', {
        rel: 'apple-touch-icon',
        href: png180,
      })
      upsertLink('sd-apple-icon-180', {
        rel: 'apple-touch-icon',
        sizes: '180x180',
        href: png180,
      })
    }
    if (png167) {
      upsertLink('sd-apple-icon-167', {
        rel: 'apple-touch-icon',
        sizes: '167x167',
        href: png167,
      })
    }
    if (png152) {
      upsertLink('sd-apple-icon-152', {
        rel: 'apple-touch-icon',
        sizes: '152x152',
        href: png152,
      })
    }

    // 3. iOS Standalone Launch Splash Screens (Portrait & Landscape matched to exact device screen & DPR)
    const dpr = Math.max(1, Math.min(3, Math.round(window.devicePixelRatio || 2)))
    const sw = Math.min(
      window.screen?.width || window.innerWidth,
      window.screen?.height || window.innerHeight,
    )
    const sh = Math.max(
      window.screen?.width || window.innerWidth,
      window.screen?.height || window.innerHeight,
    )
    const portraitSplash = generateSplashDataUrl(sw * dpr, sh * dpr)
    const landscapeSplash = generateSplashDataUrl(sh * dpr, sw * dpr)
    if (portraitSplash) {
      upsertLink('sd-splash-default', {
        rel: 'apple-touch-startup-image',
        href: portraitSplash,
      })
      upsertLink('sd-splash-portrait', {
        rel: 'apple-touch-startup-image',
        media: `screen and (device-width: ${sw}px) and (device-height: ${sh}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`,
        href: portraitSplash,
      })
    }
    if (landscapeSplash) {
      upsertLink('sd-splash-landscape', {
        rel: 'apple-touch-startup-image',
        media: `screen and (device-width: ${sw}px) and (device-height: ${sh}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: landscape)`,
        href: landscapeSplash,
      })
    }

    // 4. Dynamic Web App Manifest (Android Add-to-Homescreen / Desktop Install / iOS 17+)
    const manifestIcons: { src: string; sizes: string; type: string; purpose: string }[] = []
    if (png192) {
      manifestIcons.push({
        src: png192,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      })
    }
    if (png512) {
      manifestIcons.push({
        src: png512,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      })
    }
    if (png512Maskable) {
      manifestIcons.push({
        src: png512Maskable,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      })
    }
    manifestIcons.push({
      src: svgFavicon,
      sizes: 'any',
      type: 'image/svg+xml',
      purpose: 'any',
    })

    const startUrl = window.location.href
    let scopeUrl = './'
    try {
      scopeUrl = new URL('.', startUrl).href
    } catch {
      scopeUrl = './'
    }

    const manifest = {
      id: 'sanctuary-defense-pwa',
      name: APP_NAME,
      short_name: APP_SHORT_NAME,
      description: APP_DESC,
      start_url: startUrl,
      scope: scopeUrl,
      display: 'standalone',
      display_override: ['fullscreen', 'standalone', 'minimal-ui'],
      orientation: 'any',
      background_color: THEME_BG,
      theme_color: THEME_BG,
      categories: ['games', 'strategy'],
      icons: manifestIcons,
    }

    if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
      if (manifestBlobUrl) {
        URL.revokeObjectURL(manifestBlobUrl)
      }
      const blob = new Blob([JSON.stringify(manifest)], {
        type: 'application/manifest+json',
      })
      manifestBlobUrl = URL.createObjectURL(blob)
      upsertLink('sd-web-manifest', {
        rel: 'manifest',
        href: manifestBlobUrl,
      })
    }

    // 5. Native Standalone App-Shell Root Polish (Zero white flash, zero iOS rubber-band/callout)
    if (!document.getElementById('sd-homescreen-styles')) {
      const style = document.createElement('style')
      style.id = 'sd-homescreen-styles'
      style.textContent = `
        html, body, #root {
          background-color: ${THEME_BG} !important;
          margin: 0;
          padding: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          overscroll-behavior: none;
          -webkit-touch-callout: none;
          -webkit-user-select: none;
          user-select: none;
          -webkit-tap-highlight-color: transparent;
        }
        @media (display-mode: standalone) {
          html, body {
            position: fixed;
            inset: 0;
            touch-action: none;
          }
        }
      `
      document.head.appendChild(style)
    }
  } catch {
    // Gracefully ignore in restricted headless environments
  }
}
