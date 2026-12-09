import { useEffect, useRef, useState } from 'react'
import { getHostBridge } from '../host/bridge.ts'

const MOBILE_MAX_WIDTH_PX = 768
const MOBILE_LANDSCAPE_MAX_WIDTH_PX = 960
const MOBILE_LANDSCAPE_MAX_HEIGHT_PX = 540
const COARSE_POINTER_QUERY = '(pointer: coarse)'
const SAFE_POINTER_LOCK_PATCHED = '__contraSafePointerLockPatched__'
const MOBILE_UA_RE = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/iu
const MAC_UA_RE = /Macintosh/iu

function coarsePointerMediaQuery(): MediaQueryList | null {
  return typeof globalThis.matchMedia === 'function'
    ? globalThis.matchMedia(COARSE_POINTER_QUERY)
    : null
}

/** Checks primary pointer coarseness (never gates on maxTouchPoints or viewport width). */
export function isCoarsePointer(): boolean {
  return coarsePointerMediaQuery()?.matches ?? false
}

/** Evaluates whether the current viewport / device should receive mobile UI ergonomics. */
export function computeIsMobile(): boolean {
  if (typeof globalThis.innerWidth !== 'number') {
    return false
  }
  const nav = typeof navigator === 'undefined' ? null : navigator
  const uaString = nav?.userAgent ?? ''
  const maxTouch = nav?.maxTouchPoints ?? 0
  const ua = MOBILE_UA_RE.test(uaString)
  const isIpadOs = MAC_UA_RE.test(uaString) && maxTouch > 1
  const coarsePointer = isCoarsePointer()
  const hasTouch = maxTouch > 0 || 'ontouchstart' in globalThis
  const touchPhoneLandscape =
    hasTouch &&
    globalThis.innerWidth <= MOBILE_LANDSCAPE_MAX_WIDTH_PX &&
    globalThis.innerHeight <= MOBILE_LANDSCAPE_MAX_HEIGHT_PX
  const small = globalThis.innerWidth < MOBILE_MAX_WIDTH_PX
  return ua || isIpadOs || coarsePointer || touchPhoneLandscape || small
}

/**
 * Detects mobile/touch devices, including landscape phone viewports in
 * Chrome DevTools touch emulation without activating on full-size touch
 * laptops. Reacts to viewport resize, orientation changes, and media query changes.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(computeIsMobile)

  useEffect(() => {
    const update = (): void => {
      setIsMobile(computeIsMobile())
    }
    globalThis.addEventListener('resize', update)
    globalThis.addEventListener('orientationchange', update)
    const mql = coarsePointerMediaQuery()
    mql?.addEventListener('change', update)
    return () => {
      globalThis.removeEventListener('resize', update)
      globalThis.removeEventListener('orientationchange', update)
      mql?.removeEventListener('change', update)
    }
  }, [])

  return isMobile
}

/**
 * Invokes `onBackground` and `onForeground` when the app transitions between
 * active and background states (either browser tab visibility or Expo native lifecycle).
 */
export function useAppLifecycle(onBackground?: () => void, onForeground?: () => void): void {
  const bgRef = useRef(onBackground)
  const fgRef = useRef(onForeground)
  bgRef.current = onBackground
  fgRef.current = onForeground

  useEffect(() => {
    const bridge = getHostBridge()
    return bridge.lifecycle.subscribe((state) => {
      if (state === 'background') {
        bgRef.current?.()
      } else {
        fgRef.current?.()
      }
    })
  }, [])
}

function swallowPromiseRejection(promise: Promise<unknown>): void {
  promise.catch(() => {
    // Ignore pointer-lock rejections during canvas teardown.
  })
}

/**
 * Pointer-lock guard for @react-three/drei's PointerLockControls. Some browsers
 * reject requestPointerLock() during canvas teardown; swallowing that rejection
 * keeps the game from logging unhandled errors.
 */
export function ensureSafePointerLockPatch(): void {
  if (typeof Element === 'undefined') {
    return
  }
  try {
    if (Reflect.get(Element.prototype, SAFE_POINTER_LOCK_PATCHED)) {
      return
    }
    const nativeRequestPointerLock = Element.prototype.requestPointerLock
    if (typeof nativeRequestPointerLock !== 'function') {
      return
    }
    Object.defineProperty(Element.prototype, SAFE_POINTER_LOCK_PATCHED, {
      value: true,
      configurable: true,
    })
    Element.prototype.requestPointerLock = function patchedRequestPointerLock(
      this: Element,
      ...args: Parameters<Element['requestPointerLock']>
    ): ReturnType<Element['requestPointerLock']> {
      try {
        const result = nativeRequestPointerLock.apply(this, args)
        swallowPromiseRejection(Promise.resolve(result))
        return result
      } catch (err) {
        const rejected = Promise.reject(err)
        swallowPromiseRejection(rejected)
        return rejected
      }
    }
  } catch {
    // Ignore frozen Element.prototype realms.
  }
}
