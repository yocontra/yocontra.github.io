import { useEffect, useState } from 'react'

const MOBILE_MAX_WIDTH_PX = 768
const MOBILE_LANDSCAPE_MAX_WIDTH_PX = 960
const MOBILE_LANDSCAPE_MAX_HEIGHT_PX = 540
const COARSE_POINTER_QUERY = '(pointer: coarse)'

function coarsePointerMediaQuery(): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(COARSE_POINTER_QUERY)
    : null
}

/** Checks primary pointer coarseness (never gates on maxTouchPoints or viewport width). */
export function isCoarsePointer(): boolean {
  return coarsePointerMediaQuery()?.matches ?? false
}

function computeIsMobile(): boolean {
  if (typeof window === 'undefined') return false
  const ua = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent,
  )
  const isIpadOs = /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1
  const coarsePointer = isCoarsePointer()
  const hasTouch = (navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window
  const touchPhoneLandscape =
    hasTouch &&
    window.innerWidth <= MOBILE_LANDSCAPE_MAX_WIDTH_PX &&
    window.innerHeight <= MOBILE_LANDSCAPE_MAX_HEIGHT_PX
  const small = window.innerWidth < MOBILE_MAX_WIDTH_PX
  return ua || isIpadOs || coarsePointer || touchPhoneLandscape || small
}

/**
 * Detects mobile/touch devices, including landscape phone viewports in
 * Chrome DevTools touch emulation without activating on full-size touch
 * laptops. Reacts to viewport resize, orientation changes, and DevTools
 * touch-emulation media query changes.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(computeIsMobile)

  useEffect(() => {
    const update = () => {
      setIsMobile(computeIsMobile())
    }
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    const mql = coarsePointerMediaQuery()
    mql?.addEventListener?.('change', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
      mql?.removeEventListener?.('change', update)
    }
  }, [])

  return isMobile
}
