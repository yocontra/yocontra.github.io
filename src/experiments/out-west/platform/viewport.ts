/**
 * Viewport CSS variables mirrored onto `<html>` (`--sai-*`, `--ow-sai-*`, `--game-safe-*`, and
 * `--app-h`) and synchronized with `getHostBridge().viewport`.
 */
import { getHostBridge } from '../../shared/host/bridge.ts'
import { type Insets, nativeSafeArea } from './bridge.ts'

const SIDES = ['top', 'right', 'bottom', 'left'] as const
const SHORT = { top: 't', right: 'r', bottom: 'b', left: 'l' } as const

function measureEnvInsets(): Insets {
  const probe = document.createElement('div')
  probe.style.cssText = [
    'position:fixed',
    'visibility:hidden',
    'pointer-events:none',
    ...SIDES.map((s) => `padding-${s}:env(safe-area-inset-${s},0px)`),
  ].join(';')
  document.body.appendChild(probe)
  const cs = getComputedStyle(probe)
  const insets: Insets = {
    top: Number.parseFloat(cs.paddingTop) || 0,
    right: Number.parseFloat(cs.paddingRight) || 0,
    bottom: Number.parseFloat(cs.paddingBottom) || 0,
    left: Number.parseFloat(cs.paddingLeft) || 0,
  }
  probe.remove()
  return insets
}

function heightValue(): string {
  if (CSS.supports('height', '100dvh')) {
    return '100dvh'
  }
  if (CSS.supports('height', '100svh')) {
    return '100svh'
  }
  return `${Math.round(globalThis.visualViewport?.height ?? globalThis.innerHeight)}px`
}

/** Writes the CSS safe-area and app-height variables once. */
export function applyViewportVars(root: HTMLElement = document.documentElement): Insets {
  const native = nativeSafeArea()
  const insets = native ?? measureEnvInsets()
  for (const side of SIDES) {
    root.style.setProperty(`--sai-${side}`, `${insets[side]}px`)
    root.style.setProperty(`--game-safe-${side}`, `${insets[side]}px`)
    const ow = `--ow-sai-${SHORT[side]}`
    if (native) {
      root.style.setProperty(ow, `${native[side]}px`)
    } else {
      root.style.removeProperty(ow)
    }
  }
  root.style.setProperty('--app-h', heightValue())
  return insets
}

/**
 * Keeps the variables current across rotation, keyboard and toolbar changes, and host pushes.
 * Returns a dispose function.
 */
export function installViewportVars(root: HTMLElement = document.documentElement): () => void {
  let frame = 0
  const update = (): void => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => applyViewportVars(root))
  }
  applyViewportVars(root)
  const offHostViewport = getHostBridge().viewport.subscribe(update)
  const targets: [EventTarget | undefined, string][] = [
    [globalThis, 'resize'],
    [globalThis, 'orientationchange'],
    [globalThis, 'ow-safe-area'],
    [globalThis.visualViewport ?? undefined, 'resize'],
  ]
  for (const [t, ev] of targets) {
    t?.addEventListener(ev, update)
  }
  return () => {
    cancelAnimationFrame(frame)
    offHostViewport()
    for (const [t, ev] of targets) {
      t?.removeEventListener(ev, update)
    }
  }
}
