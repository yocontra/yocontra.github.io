// ============================================================================
// PWA & "Add to Home Screen" Metadata + Deferred High-Res Procedural App Icons
// Injects lightweight <meta> tags and an instant SVG favicon at boot (0ms cost),
// then generates full PNG icons & the Web App Manifest lazily once idle so
// startup never blocks the main thread.
// ============================================================================

let _pwaInitialized = false

const INLINE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <radialGradient id="b" cx="50%" cy="42%" r="65%">
      <stop offset="0%" stop-color="#322056"/>
      <stop offset="60%" stop-color="#19102e"/>
      <stop offset="100%" stop-color="#0c0817"/>
    </radialGradient>
  </defs>
  <rect width="128" height="128" rx="22" fill="url(#b)"/>
  <rect x="8" y="8" width="112" height="112" rx="18" fill="none" stroke="#c89643" stroke-opacity="0.6" stroke-width="2.5"/>
  <circle cx="64" cy="58" r="34" fill="#f6da92"/>
  <circle cx="74" cy="51" r="29" fill="#1b1233"/>
  <path d="M46 54 L64 38 L82 54 Z" fill="#25193d" stroke="#e6b04c" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M49 54 H79 L74 92 H54 Z" fill="#1d1433" stroke="#e6b04c" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M64 60 C74 70 74 83 64 87 C54 83 54 70 64 60 Z" fill="#fbbf24"/>
  <path d="M64 68 C69 74 69 81 64 83 C59 81 59 74 64 68 Z" fill="#fffbeb"/>
  <path d="M51 92 H77 L71 101 H57 Z" fill="#25193d" stroke="#e6b04c" stroke-width="2.5" stroke-linejoin="round"/>
</svg>`

function drawGhostlightAppIcon(ctx: CanvasRenderingContext2D, size: number, maskable: boolean) {
  const s = size / 512
  ctx.save()
  ctx.scale(s, s)

  // Full-bleed midnight-velvet radial gradient (opaque so iOS never adds black bars)
  const bg = ctx.createRadialGradient(256, 210, 28, 256, 256, 360)
  bg.addColorStop(0, '#322056')
  bg.addColorStop(0.55, '#19102e')
  bg.addColorStop(1, '#0c0817')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 512)

  const glow = ctx.createRadialGradient(256, 268, 18, 256, 268, 195)
  glow.addColorStop(0, 'rgba(254, 240, 138, 0.42)')
  glow.addColorStop(0.42, 'rgba(245, 158, 11, 0.16)')
  glow.addColorStop(0.75, 'rgba(45, 212, 191, 0.08)')
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 512, 512)

  if (maskable) {
    ctx.translate(256, 256)
    ctx.scale(0.84, 0.84)
    ctx.translate(-256, -256)
  }

  ctx.strokeStyle = 'rgba(200, 150, 67, 0.55)'
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.roundRect(32, 32, 448, 448, 76)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(246, 218, 146, 0.28)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.roundRect(48, 48, 416, 416, 62)
  ctx.stroke()

  // Luminous golden crescent moon cradling the lantern
  ctx.fillStyle = '#f6da92'
  ctx.beginPath()
  ctx.arc(256, 232, 146, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1b1233'
  ctx.beginPath()
  ctx.arc(294, 206, 126, 0, Math.PI * 2)
  ctx.fill()

  const lanternHalo = ctx.createRadialGradient(256, 286, 16, 256, 286, 150)
  lanternHalo.addColorStop(0, 'rgba(254, 240, 138, 0.48)')
  lanternHalo.addColorStop(0.55, 'rgba(245, 158, 11, 0.14)')
  lanternHalo.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = lanternHalo
  ctx.beginPath()
  ctx.arc(256, 286, 150, 0, Math.PI * 2)
  ctx.fill()

  // Gothic Manor spires silhouette
  ctx.fillStyle = '#110b22'
  ctx.beginPath()
  ctx.moveTo(64, 416)
  ctx.lineTo(106, 336)
  ctx.lineTo(132, 356)
  ctx.lineTo(162, 304)
  ctx.lineTo(192, 356)
  ctx.lineTo(320, 356)
  ctx.lineTo(350, 304)
  ctx.lineTo(380, 356)
  ctx.lineTo(406, 336)
  ctx.lineTo(448, 416)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#5eead4'
  ctx.fillRect(156, 336, 12, 18)
  ctx.fillRect(344, 336, 12, 18)

  // Victorian Wrought-Iron Ghostlight Lantern centerpiece
  ctx.strokeStyle = '#f6da92'
  ctx.lineWidth = 11
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(256, 124, 22, Math.PI, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(256, 124)
  ctx.lineTo(256, 164)
  ctx.stroke()

  ctx.fillStyle = '#25193d'
  ctx.strokeStyle = '#e6b04c'
  ctx.lineWidth = 9
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(182, 212)
  ctx.lineTo(256, 152)
  ctx.lineTo(330, 212)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#1d1433'
  ctx.beginPath()
  ctx.moveTo(194, 212)
  ctx.lineTo(318, 212)
  ctx.lineTo(300, 366)
  ctx.lineTo(212, 366)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.strokeStyle = 'rgba(230, 176, 76, 0.5)'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(256, 214)
  ctx.lineTo(256, 364)
  ctx.moveTo(203, 288)
  ctx.lineTo(309, 288)
  ctx.stroke()

  const flameGrad = ctx.createLinearGradient(256, 232, 256, 344)
  flameGrad.addColorStop(0, '#fef9c3')
  flameGrad.addColorStop(0.5, '#fbbf24')
  flameGrad.addColorStop(1, '#d97706')
  ctx.fillStyle = flameGrad
  ctx.beginPath()
  ctx.moveTo(256, 232)
  ctx.bezierCurveTo(298, 272, 300, 326, 256, 344)
  ctx.bezierCurveTo(212, 326, 214, 272, 256, 232)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#fffbeb'
  ctx.beginPath()
  ctx.moveTo(256, 266)
  ctx.bezierCurveTo(276, 290, 276, 318, 256, 328)
  ctx.bezierCurveTo(236, 318, 236, 290, 256, 266)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#25193d'
  ctx.strokeStyle = '#e6b04c'
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.moveTo(198, 366)
  ctx.lineTo(314, 366)
  ctx.lineTo(286, 404)
  ctx.lineTo(226, 404)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(256, 404)
  ctx.lineTo(256, 434)
  ctx.stroke()

  const drawStar = (cx: number, cy: number, r: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(cx, cy - r)
    ctx.lineTo(cx + r * 0.28, cy - r * 0.28)
    ctx.lineTo(cx + r, cy)
    ctx.lineTo(cx + r * 0.28, cy + r * 0.28)
    ctx.lineTo(cx, cy + r)
    ctx.lineTo(cx - r * 0.28, cy + r * 0.28)
    ctx.lineTo(cx - r, cy)
    ctx.lineTo(cx - r * 0.28, cy - r * 0.28)
    ctx.closePath()
    ctx.fill()
  }
  drawStar(112, 180, 24, '#5eead4')
  drawStar(402, 200, 20, '#fef08a')
  drawStar(126, 286, 13, '#fde68a')
  drawStar(388, 292, 15, '#5eead4')

  ctx.restore()
}

function renderIconDataUrl(size: number, maskable = false): string {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    drawGhostlightAppIcon(ctx, size, maskable)
  }
  return canvas.toDataURL('image/png')
}

function upsertMeta(name: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.name = name
    document.head.appendChild(el)
  }
  el.content = content
}

function upsertLink(rel: string, href: string, extras?: Record<string, string>) {
  const sizesAttr = extras?.sizes ? `[sizes="${extras.sizes}"]` : ''
  const typeAttr = extras?.type ? `[type="${extras.type}"]` : ''
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]${sizesAttr}${typeAttr}`)
  if (!el) {
    el = document.createElement('link')
    el.rel = rel
    document.head.appendChild(el)
  }
  el.href = href
  if (extras) {
    for (const [k, v] of Object.entries(extras)) {
      el.setAttribute(k, v)
    }
  }
}

function populateDeferredPngIcons(): void {
  try {
    const icon180 = renderIconDataUrl(180, false)
    const icon192 = renderIconDataUrl(192, false)
    const icon512 = renderIconDataUrl(512, false)
    const icon512Maskable = renderIconDataUrl(512, true)

    upsertLink('apple-touch-icon', icon180, { sizes: '180x180' })
    upsertLink('apple-touch-icon', icon180, { sizes: '167x167' })
    upsertLink('apple-touch-icon', icon180, { sizes: '152x152' })
    upsertLink('icon', icon192, { type: 'image/png', sizes: '192x192' })

    const manifest = {
      name: 'Ghostlight Inn',
      short_name: 'Ghostlight',
      description: 'Host quirky ghosts every midnight in a 3D haunted Victorian manor.',
      start_url: typeof window !== 'undefined' ? window.location.href : '.',
      display: 'standalone',
      display_override: ['standalone', 'fullscreen'],
      orientation: 'any',
      background_color: '#0f0c1d',
      theme_color: '#140e24',
      categories: ['games', 'entertainment'],
      icons: [
        { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any' },
        {
          src: icon512Maskable,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    }

    const manifestHref = `data:application/manifest+json;charset=utf-8,${encodeURIComponent(JSON.stringify(manifest))}`
    upsertLink('manifest', manifestHref)
  } catch {
    // Gracefully ignore in restricted headless environments
  }
}

/**
 * Installs complete "Add to Home Screen" / PWA assets & meta tags for
 * iOS Safari, iPadOS, Android Chrome, and Desktop installable web apps
 * without blocking initial startup.
 */
export function installHomeScreenMetadata(): void {
  if (_pwaInitialized || typeof document === 'undefined') return
  _pwaInitialized = true

  try {
    document.title = 'Ghostlight Inn'

    const existingVp = document.head.querySelector<HTMLMetaElement>('meta[name="viewport"]')
    const vpContent =
      'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'
    if (existingVp) {
      if (!existingVp.content.includes('viewport-fit=cover')) {
        existingVp.content = vpContent
      }
    } else {
      upsertMeta('viewport', vpContent)
    }

    upsertMeta('application-name', 'Ghostlight Inn')
    upsertMeta('description', 'Host quirky ghosts every midnight in a 3D haunted Victorian manor.')
    upsertMeta('theme-color', '#140e24')
    upsertMeta('apple-mobile-web-app-capable', 'yes')
    upsertMeta('mobile-web-app-capable', 'yes')
    upsertMeta('apple-mobile-web-app-title', 'Ghostlight Inn')
    upsertMeta('apple-mobile-web-app-status-bar-style', 'black-translucent')
    upsertMeta('msapplication-TileColor', '#140e24')

    // Instant zero-cost SVG favicon & startup splash image
    const svgIconHref = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(INLINE_ICON_SVG)}`
    upsertLink('icon', svgIconHref, { type: 'image/svg+xml' })
    upsertLink('apple-touch-startup-image', svgIconHref)

    // Defer high-res PNG icon rasterization until after first frames render
    const ric = window.requestIdleCallback
    if (typeof ric === 'function') {
      ric(() => populateDeferredPngIcons(), { timeout: 2500 })
    } else {
      window.setTimeout(populateDeferredPngIcons, 1200)
    }
  } catch {
    // Gracefully ignore in restricted headless environments
  }
}
