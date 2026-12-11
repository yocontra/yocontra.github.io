import { useEffect, useRef, useState } from 'react'
import { getHostBridge } from '../host/bridge.ts'

const SAFE_LOCK_KEY = '__contraSafePointerLockPatched__'
const MOBILE_UA_RE = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/iu
const MAC_UA_RE = /Macintosh/iu

const coarseQuery = (): MediaQueryList | null =>
  typeof globalThis.matchMedia === 'function' ? globalThis.matchMedia('(pointer: coarse)') : null

export function isCoarsePointer(): boolean {
  return coarseQuery()?.matches ?? false
}

function computeIsMobile(): boolean {
  if (typeof globalThis.innerWidth !== 'number') {
    return false
  }
  const nav = typeof navigator === 'undefined' ? null : navigator
  const ua = nav?.userAgent ?? ''
  const maxTouch = nav?.maxTouchPoints ?? 0
  const hasTouch = maxTouch > 0 || 'ontouchstart' in globalThis
  return (
    MOBILE_UA_RE.test(ua) ||
    (MAC_UA_RE.test(ua) && maxTouch > 1) ||
    isCoarsePointer() ||
    (hasTouch && globalThis.innerWidth <= 960 && globalThis.innerHeight <= 540) ||
    globalThis.innerWidth < 768
  )
}

export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(computeIsMobile)
  useEffect(() => {
    const update = (): void => setIsMobile(computeIsMobile())
    const mql = coarseQuery()
    globalThis.addEventListener('resize', update)
    globalThis.addEventListener('orientationchange', update)
    mql?.addEventListener('change', update)
    return () => {
      globalThis.removeEventListener('resize', update)
      globalThis.removeEventListener('orientationchange', update)
      mql?.removeEventListener('change', update)
    }
  }, [])
  return isMobile
}

export function useAppLifecycle(onBackground?: () => void, onForeground?: () => void): void {
  const refs = useRef({ onBackground, onForeground })
  refs.current = { onBackground, onForeground }
  useEffect(
    () =>
      getHostBridge().lifecycle.subscribe((state) =>
        state === 'background' ? refs.current.onBackground?.() : refs.current.onForeground?.(),
      ),
    [],
  )
}

export function ensureSafePointerLockPatch(): void {
  if (typeof Element === 'undefined') {
    return
  }
  try {
    if (Reflect.get(Element.prototype, SAFE_LOCK_KEY)) {
      return
    }
    const nativeLock = Element.prototype.requestPointerLock
    if (typeof nativeLock !== 'function') {
      return
    }
    Object.defineProperty(Element.prototype, SAFE_LOCK_KEY, { value: true, configurable: true })
    Element.prototype.requestPointerLock = function patched(
      this: Element,
      ...args: Parameters<Element['requestPointerLock']>
    ): ReturnType<Element['requestPointerLock']> {
      try {
        const res = nativeLock.apply(this, args)
        void Promise.resolve(res).catch(() => undefined)
        return res
      } catch (err) {
        const rej = Promise.reject(err)
        void rej.catch(() => undefined)
        return rej
      }
    }
  } catch {
    // Ignore frozen Element.prototype realms.
  }
}
