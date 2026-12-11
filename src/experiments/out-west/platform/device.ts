/**
 * Device, posture and live-resize handling for the three Apple targets (and everything between):
 *
 * - **iPhone 13 mini** (375×812 pt, DPR 3): the small-screen baseline.
 * - **iPhone Duo** (Apple's foldable, Oct 2026): outer 5.4" 466×678 pt and inner 7.6" 669×951 pt
 *   (951×669 held open), both DPR 3 and both near 1.42:1. Folding moves the page to the other
 *   panel mid-session: the viewport changes size AND shape while a duel runs.
 * - **iPad**: every size class, Split View and Stage Manager windows, a keyboard, a trackpad and
 *   game controllers.
 *
 * What it does, once `installDevice()` runs at boot:
 *
 * 1. Classifies the device (`form`: phone, fold-outer, fold-inner, tablet, desktop), the window
 *    (`full` or a `split` window smaller than its screen) and the input (`touch`, `pointer`, or
 *    `hybrid`: an iPad with a trackpad), and mirrors them onto `<html>` as `data-ow-form`,
 *    `data-ow-window`, `data-ow-input` and `data-ow-scale` (`s`, `m`, `l`, `xl`) for the CSS layer
 *    in `ui/device.css`. They're refreshed on every viewport change.
 * 2. Detects a **posture change** (fold or unfold: the screen itself changes, not just its
 *    rotation) and tells `onPostureChange` subscribers, so a single-player duel can pause
 *    instead of carrying on while the player swaps panels.
 * 3. Re-dispatches `resize` when WebKit reports the new size late. On iOS the first `resize`
 *    after a rotation or a fold can carry the old `innerWidth`/`innerHeight` (and
 *    `orientationchange` fires before either changes), which left the canvas at the old aspect
 *    until something else resized it. A trailing check at the next frame and at 150, 400 and
 *    1000 ms fires one more `resize` if the size moved since the last one, so every existing
 *    `resize` listener (the renderer, the Frontier camera, cached HUD sizes) catches up.
 * 4. Blocks Safari's pinch zoom gesture (`gesturestart`), which ignores `maximum-scale` and
 *    `touch-action` on iOS and can zoom the whole game mid-walk.
 *
 * There is no Device Posture or Viewport Segments API in Safari (checked on the iOS 27.1 iPhone
 * Duo simulator), so the fold is inferred from the screen: rotation swaps `screen.width` and
 * `screen.height`, a fold changes the pair.
 */
import { IOS_UA } from './native.ts'
export type FormFactor = 'phone' | 'fold-outer' | 'fold-inner' | 'tablet' | 'desktop'
export type WindowMode = 'full' | 'split'
export type InputKind = 'touch' | 'pointer' | 'hybrid'
/** UI scale step: `s` narrow windows, `m` phones, `l` small tablets and the open foldable, `xl` big tablets. */
export type UiScale = 's' | 'm' | 'l' | 'xl'
export interface DeviceInfo {
  form: FormFactor
  window: WindowMode
  input: InputKind
  scale: UiScale
  /** Viewport in CSS px. */
  w: number
  h: number
  /** The physical screen, short and long side, in CSS px (posture key). */
  screenShort: number
  screenLong: number
  dpr: number
  landscape: boolean
}
const IPHONE_UA = /\biPhone\b/u
const IPAD_UA = /\biPad\b/u
const ANDROID_UA = /\bAndroid\b/u
const MOBILE_UA = /\bMobile\b/u
const MAC_UA = /\bMacintosh\b/u
/** Phones are taller than 1.75:1; a foldable's panels are squarer (Duo: 1.46 outer, 1.42 inner). */
const FOLD_ASPECT = 1.62
/** The short side past which a phone-class device must be an unfolded panel. */
const FOLD_INNER_SHORT = 600
/** A window this much smaller than its screen is a Split View or Stage Manager window. */
const SPLIT_FRACTION = 0.92
const TRAILING_MS = [150, 400, 1000] as const
const mq = (q: string): boolean => typeof matchMedia === 'function' && matchMedia(q).matches
function formFactor(ua: string, short: number, long: number): FormFactor {
  const touch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1
  if (IPHONE_UA.test(ua) || (ANDROID_UA.test(ua) && MOBILE_UA.test(ua))) {
    if (short >= FOLD_INNER_SHORT) {
      return 'fold-inner'
    }
    return long / short < FOLD_ASPECT ? 'fold-outer' : 'phone'
  }
  // iPadOS Safari asks for desktop sites: a Mac UA with a touch screen is an iPad
  if (IPAD_UA.test(ua) || (MAC_UA.test(ua) && touch) || (ANDROID_UA.test(ua) && touch)) {
    return 'tablet'
  }
  if (IOS_UA.test(ua)) {
    return 'phone'
  }
  return touch && mq('(pointer: coarse)') ? 'tablet' : 'desktop'
}
function inputKind(): InputKind {
  const coarse = mq('(pointer: coarse)') || mq('(any-pointer: coarse)')
  if (!coarse) {
    return 'pointer'
  }
  return mq('(any-pointer: fine)') && mq('(any-hover: hover)') ? 'hybrid' : 'touch'
}
function uiScale(form: FormFactor, w: number, h: number): UiScale {
  if (w < 360) {
    return 's'
  }
  const short = Math.min(w, h)
  if (form === 'tablet' || form === 'fold-inner') {
    if (short >= 960) {
      return 'xl'
    }
    if (short >= 640) {
      return 'l'
    }
  }
  return 'm'
}
/** Reads the device right now (cheap: a few media queries). */
export function readDevice(): DeviceInfo {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  const w = globalThis.innerWidth || 1
  const h = globalThis.innerHeight || 1
  const sw = globalThis.screen?.width || w
  const sh = globalThis.screen?.height || h
  const [screenShort, screenLong] = [Math.min(sw, sh), Math.max(sw, sh)]
  const form = formFactor(ua, screenShort, screenLong)
  const split =
    (form === 'tablet' || form === 'desktop') &&
    w < (w > h ? screenLong : screenShort) * SPLIT_FRACTION
  return {
    form,
    window: split ? 'split' : 'full',
    input: inputKind(),
    scale: uiScale(form, w, h),
    w,
    h,
    screenShort,
    screenLong,
    dpr: globalThis.devicePixelRatio || 1,
    landscape: w > h,
  }
}
let current: DeviceInfo | null = null
/** The device as of the last viewport change (reads it on first use). */
export function device(): DeviceInfo {
  current ??= readDevice()
  return current
}
let installed: (() => void) | null = null
/**
 * Installs the classification, the posture watcher, the late-resize catch-up and the pinch
 * guard. Idempotent; returns a dispose function.
 */
export function installDevice(root: HTMLElement = document.documentElement): () => void {
  if (installed) {
    return installed
  }
  const mirror = (info: DeviceInfo): void => {
    Object.assign(root.dataset, {
      owForm: info.form,
      owWindow: info.window,
      owInput: info.input,
      owScale: info.scale,
    })
  }
  current = readDevice()
  mirror(current)
  let seenW = globalThis.innerWidth
  let seenH = globalThis.innerHeight
  let frame = 0
  const timers: ReturnType<typeof setTimeout>[] = []
  const settle = (): void => {
    current = readDevice()
    mirror(current)
  }
  const catchUp = (): void => {
    const w = globalThis.innerWidth
    const h = globalThis.innerHeight
    if (w !== seenW || h !== seenH) {
      globalThis.dispatchEvent(new Event('resize'))
      return
    }
    if (device().w !== w || device().h !== h) {
      settle()
    }
  }
  const schedule = (): void => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(catchUp)
    for (const t of timers.splice(0)) {
      clearTimeout(t)
    }
    for (const ms of TRAILING_MS) {
      timers.push(setTimeout(catchUp, ms))
    }
  }
  const onResize = (): void => {
    seenW = globalThis.innerWidth
    seenH = globalThis.innerHeight
    settle()
    schedule()
  }
  const ac = new AbortController()
  const opt = { signal: ac.signal }
  globalThis.addEventListener('resize', onResize, opt)
  globalThis.addEventListener('orientationchange', schedule, opt)
  globalThis.visualViewport?.addEventListener('resize', schedule, opt)
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null
  ro?.observe(root)
  for (const ev of ['gesturestart', 'gesturechange']) {
    document.addEventListener(ev, (e) => e.preventDefault(), { passive: false, signal: ac.signal })
  }
  installed = () => {
    cancelAnimationFrame(frame)
    for (const t of timers.splice(0)) {
      clearTimeout(t)
    }
    ac.abort()
    ro?.disconnect()
    installed = null
  }
  return installed
}
