const TRAILING_MS = [150, 400, 1000] as const

export interface ViewportSyncDocument {
  readonly documentElement: { scrollTop: number; scrollLeft: number }
  readonly body: { scrollTop: number; scrollLeft: number } | null
  readonly visibilityState?: string
  addEventListener: (
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions,
  ) => void
}

export interface ViewportSyncWindow {
  readonly innerWidth: number
  readonly innerHeight: number
  readonly scrollX?: number
  readonly scrollY?: number
  readonly visualViewport?: {
    addEventListener: (
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: AddEventListenerOptions,
    ) => void
  } | null
  scrollTo?: (x: number, y: number) => void
  dispatchEvent: (event: Event) => boolean
  addEventListener: (
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions,
  ) => void
}

/**
 * Guards iOS Safari and standalone Add-to-Home-Screen PWAs (including foldable iPhone Duo)
 * against stuck root scroll offsets, pinch-zoom scaling, and late WebKit resize reporting.
 */
export function installStandaloneViewportSync(
  win: ViewportSyncWindow = globalThis,
  doc: ViewportSyncDocument | null = typeof document === 'undefined' ? null : document,
): () => void {
  if (!doc) {
    return () => undefined
  }
  let seenW = win.innerWidth
  let seenH = win.innerHeight
  let frame = 0
  const timers: ReturnType<typeof setTimeout>[] = []
  const ac = new AbortController()
  const opt = { signal: ac.signal }

  const resetRootScroll = (): void => {
    if ((win.scrollX ?? 0) !== 0 || (win.scrollY ?? 0) !== 0) {
      win.scrollTo?.(0, 0)
    }
    if (doc.documentElement.scrollTop !== 0) {
      doc.documentElement.scrollTop = 0
    }
    if (doc.documentElement.scrollLeft !== 0) {
      doc.documentElement.scrollLeft = 0
    }
    if (doc.body && doc.body.scrollTop !== 0) {
      doc.body.scrollTop = 0
    }
    if (doc.body && doc.body.scrollLeft !== 0) {
      doc.body.scrollLeft = 0
    }
  }

  const catchUp = (): void => {
    resetRootScroll()
    const w = win.innerWidth
    const h = win.innerHeight
    if (w !== seenW || h !== seenH) {
      seenW = w
      seenH = h
      win.dispatchEvent(new Event('resize'))
    }
  }

  const schedule = (): void => {
    resetRootScroll()
    globalThis.cancelAnimationFrame?.(frame)
    if (typeof globalThis.requestAnimationFrame === 'function') {
      frame = globalThis.requestAnimationFrame(catchUp)
    }
    for (const t of timers.splice(0)) {
      globalThis.clearTimeout(t)
    }
    for (const ms of TRAILING_MS) {
      timers.push(globalThis.setTimeout(catchUp, ms))
    }
  }

  const onResize = (): void => {
    seenW = win.innerWidth
    seenH = win.innerHeight
    resetRootScroll()
    schedule()
  }

  const onVisibility = (): void => {
    if (doc.visibilityState !== 'hidden') {
      schedule()
    }
  }

  const preventZoom = (e: Event): void => {
    e.preventDefault()
  }

  resetRootScroll()
  win.addEventListener('resize', onResize, opt)
  win.addEventListener('orientationchange', schedule, opt)
  win.addEventListener('pageshow', schedule, opt)
  win.visualViewport?.addEventListener('resize', schedule, opt)
  win.visualViewport?.addEventListener('scroll', resetRootScroll, opt)
  doc.addEventListener('visibilitychange', onVisibility, opt)
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) {
    doc.addEventListener(ev, preventZoom, { passive: false, signal: ac.signal })
  }

  return () => {
    globalThis.cancelAnimationFrame?.(frame)
    for (const t of timers.splice(0)) {
      globalThis.clearTimeout(t)
    }
    ac.abort()
  }
}
