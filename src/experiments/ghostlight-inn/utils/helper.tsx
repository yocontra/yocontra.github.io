// tslint:disable
/* eslint-disable */
import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from 'react'

/**  --- Overlay component ---
 * A full-screen UI overlay component used to display game states
 * such as Start Menus, Pause Screens, Game Over, and Victory screens.
 * It renders a semi-transparent background with a title, optional description,
 * and a primary action button.
 */

export type OverlayTone = 'neutral' | 'danger' | 'victory'

export interface OverlayProps {
  title: string
  description?: string
  actionLabel: string
  onAction: () => void
  icon?: React.ReactNode
  tone?: OverlayTone
  autoFocus?: boolean
  children?: React.ReactNode
}

const TONE_CLASS: Record<OverlayTone, string> = {
  neutral: 'bg-[#080510]/75 backdrop-blur-[4px]',
  danger: 'bg-[#1a0711]/80 backdrop-blur-[4px]',
  victory: 'bg-[#0d0a1b]/75 backdrop-blur-[4px]',
}

const BUTTON_CLASS: Record<OverlayTone, string> = {
  neutral: 'hover:bg-yellow-400',
  danger: 'hover:bg-red-400',
  victory: 'hover:bg-emerald-400',
}

/**
 * @param title - The main, large heading text to display (e.g., "GAME OVER").
 * @param description - Optional subtitle text to display below the title (e.g., "Final Score: 42").
 * @param actionLabel - The text to display inside the primary action button (e.g., "PLAY AGAIN").
 * @param onAction - Callback function executed when the user clicks the primary action button.
 * @param icon - Optional React node (like a Lucide icon) rendered inside the action button next to the label.
 * @param tone - The visual theme of the overlay which dictates background and hover colors. Defaults to 'neutral'. ('neutral' | 'danger' | 'victory')
 */
/** Focuses the referenced element on mount to ensure Enter works. */
export function useAutoFocus<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T>(null)
  useEffect(() => {
    // Only focus if enabled is true
    if (enabled && ref.current) {
      ref.current.focus()
    }
  }, [enabled])
  return ref
}

function isVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return false
  const style = window.getComputedStyle(el)
  return style.visibility !== 'hidden' && style.display !== 'none' && !el.closest('[inert]')
}

function getActiveTvScope(): HTMLElement | null {
  const scopes = Array.from(document.querySelectorAll<HTMLElement>('[data-tv-scope]')).filter(
    isVisible,
  )
  return scopes.length ? scopes[scopes.length - 1] : null
}

/**
 * Auto-focuses the primary action button inside an overlay on mount and enables
 * D-pad arrow key focus navigation across focusable controls while cooperating
 * with `tv.tsx` (`useTvFocusRover`, `useTvModalStack`, and `TvScrollArea`).
 */
export function useOverlayFocusNavigation(
  containerRef: RefObject<HTMLElement | null>,
  autoFocus = true,
): void {
  useEffect(() => {
    const container = containerRef.current
    if (autoFocus && container) {
      const activeScope = getActiveTvScope()
      const isBlockedByExternalScope =
        activeScope != null && !container.contains(activeScope) && !activeScope.contains(container)
      const active = document.activeElement
      const alreadyFocusedInside =
        active instanceof HTMLElement && active !== document.body && container.contains(active)
      if (!isBlockedByExternalScope && !alreadyFocusedInside) {
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>('button:not([disabled]), [data-tv-focusable]'),
        )
        const target =
          container.querySelector<HTMLElement>('[data-testid="start-button"]') ??
          focusables.find(isVisible) ??
          focusables[0]
        target?.focus()
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const currentContainer = containerRef.current
      if (!currentContainer) return
      const isDown = e.key === 'ArrowDown' || e.code === 'ArrowDown'
      const isUp = e.key === 'ArrowUp' || e.code === 'ArrowUp'
      const isRight = e.key === 'ArrowRight' || e.code === 'ArrowRight'
      const isLeft = e.key === 'ArrowLeft' || e.code === 'ArrowLeft'
      if (!isDown && !isUp && !isRight && !isLeft) return

      const activeScope = getActiveTvScope()
      if (
        activeScope != null &&
        !currentContainer.contains(activeScope) &&
        !activeScope.contains(currentContainer)
      ) {
        return
      }
      const active = document.activeElement
      if (
        active &&
        active !== document.body &&
        !(active instanceof HTMLCanvasElement) &&
        !currentContainer.contains(active)
      ) {
        return
      }

      const scopeRoot =
        activeScope != null && currentContainer.contains(activeScope)
          ? activeScope
          : currentContainer
      const items = Array.from(
        scopeRoot.querySelectorAll<HTMLElement>('button:not([disabled]), [data-tv-focusable]'),
      ).filter(isVisible)
      if (!items.length) return

      const isRtl =
        typeof window.getComputedStyle === 'function'
          ? window.getComputedStyle(scopeRoot).direction === 'rtl'
          : (document.documentElement?.dir || '').toLowerCase() === 'rtl'
      const isNext = isDown || (isRtl ? isLeft : isRight)
      const index = active instanceof HTMLElement ? items.indexOf(active) : -1
      const step = isNext ? 1 : -1
      const next = index < 0 ? items[0] : items[(index + step + items.length) % items.length]
      e.preventDefault()
      next.focus()
      next.scrollIntoView({ block: 'nearest' })
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [containerRef, autoFocus])
}

/**
 * Opens the referenced `<dialog>` element as a top-layer modal (`showModal()`)
 * and keeps it open while mounted.
 *
 * Sets `closedby="none"` (Chrome 134+, including Android TV WebView) so the
 * browser's `CloseWatcher` does not consume `Escape` / Android TV Back keys or
 * close the dialog on `START` screens, while keeping `cancel` / `close`
 * fallback listeners for engines without `closedby`.
 */
export function useModalDialog(dialogRef: RefObject<HTMLDialogElement | null>): void {
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    let mounted = true
    dialog.setAttribute('closedby', 'none')
    const openModal = () => {
      if (!mounted || !dialog.isConnected) return
      if (typeof dialog.showModal === 'function') {
        const isNativeModal = typeof dialog.matches === 'function' && dialog.matches(':modal')
        if (dialog.open && !isNativeModal) {
          dialog.removeAttribute('open')
        }
        if (!dialog.open) {
          try {
            dialog.showModal()
          } catch {
            dialog.setAttribute('open', '')
          }
        }
      } else if (!dialog.open) {
        dialog.setAttribute('open', '')
      }
    }
    const handleCancel = (e: Event) => {
      e.preventDefault()
    }
    const handleClose = () => {
      if (mounted && dialog.isConnected && !dialog.open) {
        openModal()
      }
    }
    dialog.addEventListener('cancel', handleCancel)
    dialog.addEventListener('close', handleClose)
    openModal()
    return () => {
      mounted = false
      dialog.removeEventListener('cancel', handleCancel)
      dialog.removeEventListener('close', handleClose)
      if (dialog.open) {
        if (typeof dialog.close === 'function') {
          dialog.close()
        } else {
          dialog.removeAttribute('open')
        }
      }
    }
  }, [dialogRef])
}

/**
 * Full-screen terminal state modal (Start Menu, Pause Screen, Game Over, Victory).
 *
 * Renders a native `<dialog>` opened via `showModal()` in the browser top layer
 * so background canvas and HUD elements are automatically marked `inert`.
 * Because `showModal()` places `<dialog>` in the top layer above all CSS
 * `z-index` stacking contexts, pass any secondary buttons or panels (such as a
 * "Quit to Menu" or "How to Play" button) as `children` inside `<Overlay>`—or
 * use `MenuOverlay`—rather than rendering sibling `z-index` elements outside it.
 */
export function Overlay({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  tone = 'neutral',
  autoFocus = true,
  children,
}: OverlayProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useModalDialog(dialogRef)
  useOverlayFocusNavigation(dialogRef, autoFocus)

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-overlay-container=""
      data-game-modal="true"
      className={`fixed inset-0 z-50 m-0 p-0 max-w-none max-h-none w-full h-full border-0 text-inherit backdrop:bg-transparent ${TONE_CLASS[tone]} overflow-y-auto touch-auto`}
    >
      <div className="min-h-full flex flex-col items-center p-4">
        <div className="m-auto flex flex-col items-center w-full max-w-md">
          <h1
            id={titleId}
            className="text-3xl md:text-5xl font-black mb-4 text-yellow-400 text-center"
          >
            {title}
          </h1>
          {description && <p className="text-lg md:text-2xl mb-8 text-center">{description}</p>}
          <button
            autoFocus={autoFocus}
            onClick={onAction}
            data-testid="start-button"
            className={`bg-white text-black px-6 md:px-8 py-2 md:py-3 rounded-full font-bold text-lg md:text-xl transition-colors flex items-center gap-2 ${BUTTON_CLASS[tone]}`}
          >
            {icon}
            {actionLabel}
          </button>
          {children}
        </div>
      </div>
    </dialog>
  )
}

export interface MenuOverlayProps {
  children: React.ReactNode
  tone?: OverlayTone
  zIndex?: number
  autoFocus?: boolean
}

/**
 * A highly resilient menu wrapper that statically decouples scrolling from flexbox alignment.
 * It strictly avoids the clipping bug on mobile by preventing flex justify-center from being assigned
 * to the overflow-y-auto boundary. Plugs seamlessly into the AI's generation workflows.
 * The inner children should provide their own box styling (e.g., w-full max-w-md bg-slate-900 rounded).
 *
 * Kept as a `zIndex`-positioned `<div role="dialog" aria-modal="true" data-game-modal="true">`
 * rather than a top-layer `showModal()` `<dialog>`, so custom settings panels, confirmation `div`s,
 * or toasts with a higher `zIndex` can still stack above `MenuOverlay` without being trapped
 * underneath the browser top layer.
 */
export function MenuOverlay({
  children,
  tone = 'neutral',
  zIndex = 40,
  autoFocus = true,
}: MenuOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const fallbackTitleId = useId()
  const [titleId, setTitleId] = useState<string | undefined>(undefined)
  useOverlayFocusNavigation(containerRef, autoFocus)

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const heading = container.querySelector<HTMLElement>('h1, h2, h3, [role="heading"]')
    if (heading && heading.textContent?.trim()) {
      if (!heading.id) {
        heading.id = fallbackTitleId
      }
      setTitleId(heading.id)
    } else {
      setTitleId(undefined)
    }
  }, [children, fallbackTitleId])

  useLayoutEffect(() => {
    const previousActive =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null
    return () => {
      if (previousActive && previousActive.isConnected) {
        previousActive.focus()
      }
    }
  }, [])

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-label={titleId ? undefined : 'Game menu'}
      data-overlay-container=""
      data-game-modal="true"
      className={`absolute inset-0 ${TONE_CLASS[tone]} overflow-y-auto touch-auto`}
      style={{ zIndex }}
    >
      <div
        className="min-h-full flex flex-col items-center p-3 sm:p-5 md:p-6"
        style={{
          paddingTop: 'max(12px, env(safe-area-inset-top, 0px))',
          paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="m-auto w-full max-w-[448px] sm:max-w-[508px] flex flex-col items-center">
          {children}
        </div>
      </div>
    </div>
  )
}

/** Actions that can be triggered by the user. */
export type InputAction = 'left' | 'right' | 'up' | 'down' | 'confirm' | 'cancel' | 'tap'

/** Represents the state of the pointer (mouse or touch). */
export interface PointerState {
  /** The X coordinate of the pointer. */
  x: number
  /** The Y coordinate of the pointer. */
  y: number
  /** Whether the pointer is currently pressed down. */
  down: boolean
}

/** A snapshot of the input state at a specific frame. */
export interface InputSnapshot {
  /** Map of actions to their active state. */
  actions: Record<InputAction, boolean>
  /** The current state of the pointer. */
  pointer: PointerState
}

interface LogicalSize {
  width: number
  height: number
}

const ACTION_KEYS: Record<string, InputAction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  a: 'left',
  A: 'left',
  KeyA: 'left',
  d: 'right',
  D: 'right',
  KeyD: 'right',
  w: 'up',
  W: 'up',
  KeyW: 'up',
  s: 'down',
  S: 'down',
  KeyS: 'down',
  Enter: 'confirm',
  ' ': 'confirm',
  Space: 'confirm',
  Escape: 'cancel',
}

/**
 * Initializes all input actions to a default 'false' state.
 */
const createEmptyActions = (): Record<InputAction, boolean> => ({
  left: false,
  right: false,
  up: false,
  down: false,
  confirm: false,
  cancel: false,
  tap: false,
})

/**
 * Calculates the pointer's logical X/Y coordinates on the canvas.
 */
const getPointerPosition = (
  event: PointerEvent,
  canvas: HTMLCanvasElement,
  logicalSize?: LogicalSize,
): { x: number; y: number } => {
  const rect = canvas.getBoundingClientRect()
  const width = logicalSize?.width ?? rect.width
  const height = logicalSize?.height ?? rect.height
  const x = (event.clientX - rect.left) * (width / rect.width)
  const y = (event.clientY - rect.top) * (height / rect.height)
  return { x, y }
}

/**
 * Hook to capture and manage user input (keyboard and pointer).
 * @param canvasRef Reference to the game canvas element.
 * @param enabled Whether input capture is enabled.
 * @param logicalSize Optional logical size of the canvas for coordinate scaling.
 * @returns A mutable ref containing the current input snapshot.
 */
export const useInput = (
  canvasRef: RefObject<HTMLCanvasElement>,
  enabled = true,
  logicalSize?: LogicalSize,
): MutableRefObject<InputSnapshot> => {
  const inputRef = useRef<InputSnapshot>({
    actions: createEmptyActions(),
    pointer: { x: 0, y: 0, down: false },
  })

  useEffect(() => {
    if (!enabled) {
      inputRef.current.actions = createEmptyActions()
      inputRef.current.pointer = { x: 0, y: 0, down: false }
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const action = ACTION_KEYS[event.key] ?? ACTION_KEYS[event.code]
      if (!action) return
      const isArrowOrSpace =
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key) ||
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)
      if (isArrowOrSpace) {
        const active = document.activeElement
        const isUiControlFocused =
          active instanceof HTMLElement &&
          active.matches('button:not([disabled]), [data-tv-focusable], input, select, textarea')
        const hasVisibleOverlayOrModal = Array.from(
          document.querySelectorAll<HTMLElement>('[data-overlay-container], [data-tv-scope]'),
        ).some(isVisible)
        if (!isUiControlFocused && !hasVisibleOverlayOrModal) {
          event.preventDefault()
        }
      }
      inputRef.current.actions[action] = true
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      const action = ACTION_KEYS[event.key] ?? ACTION_KEYS[event.code]
      if (!action) return
      inputRef.current.actions[action] = false
    }

    const canvas = canvasRef.current
    const handlePointerDown = (event: PointerEvent) => {
      if (!canvas) return
      try {
        if (canvas.isConnected && typeof canvas.setPointerCapture === 'function') {
          canvas.setPointerCapture(event.pointerId)
        }
      } catch {
        // Ignore InvalidStateError from synthetic or stale pointerIds.
      }
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: true,
      }
      inputRef.current.actions.tap = true
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (!canvas) return
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: inputRef.current.pointer.down,
      }
    }

    const handlePointerUp = (event: PointerEvent) => {
      if (!canvas) return
      try {
        if (
          typeof canvas.releasePointerCapture === 'function' &&
          canvas.hasPointerCapture(event.pointerId)
        ) {
          canvas.releasePointerCapture(event.pointerId)
        }
      } catch {
        // Ignore InvalidStateError when pointer capture was already lost.
      }
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: false,
      }
      inputRef.current.actions.tap = false
    }

    const handleBlur = () => {
      inputRef.current.actions = createEmptyActions()
      if (inputRef.current.pointer) {
        inputRef.current.pointer.down = false
      }
      inputRef.current.actions.tap = false
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleBlur()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    if (canvas) {
      canvas.addEventListener('pointerdown', handlePointerDown)
      canvas.addEventListener('pointermove', handlePointerMove)
      canvas.addEventListener('pointerup', handlePointerUp)
      canvas.addEventListener('pointercancel', handlePointerUp)
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
      document.removeEventListener('visibilitychange', handleVisibilityChange)

      if (canvas) {
        canvas.removeEventListener('pointerdown', handlePointerDown)
        canvas.removeEventListener('pointermove', handlePointerMove)
        canvas.removeEventListener('pointerup', handlePointerUp)
        canvas.removeEventListener('pointercancel', handlePointerUp)
      }
    }
  }, [canvasRef, enabled])

  return inputRef
}

/**
 * audio.ts — procedural sound effects via the Web Audio API.
 *
 * No asset files, no network: every sound is synthesized on the fly. Import the
 * shared `gameAudio` singleton, insert required SFX methods, and call them:
 *
 *   import { gameAudio } from './utils/helper';
 *
 *   // After inserting playArcadeLaser:
 *   gameAudio.playArcadeLaser();         // on shoot
 *
 * Autoplay: browsers block audio until the first user gesture. This module
 * unlocks itself on the first pointer/key/touch event, and every play call also
 * resumes the context — so it is safe to call any method at any time; calls made
 * before the first interaction simply no-op instead of throwing.
 *
 * Volume & mute are global (master): gameAudio.setVolume(0.4),
 * gameAudio.toggleMute().
 */

interface Beat {
  ctx: AudioContext
  out: GainNode
  now: number
}

class GameAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private sfxMaster: GainNode | null = null
  private reverbSend: GainNode | null = null
  private muted = false // SFX muted
  private volume = 0.72 // master volume, 0..1

  constructor() {}

  // --- Context lifecycle -----------------------------------------------------

  /**
   * Lazily create the AudioContext + master gain on first use. Returns null when
   * Web Audio is unavailable (e.g. during SSR), in which case all play calls
   * become no-ops.
   */
  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    if (typeof window === 'undefined') return null

    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) {
      console.warn('[audio] Web Audio API not supported')
      return null
    }

    this.ctx = new Ctor()
    this.master = this.ctx.createGain()
    this.sfxMaster = this.ctx.createGain()
    this.master.gain.setValueAtTime(this.volume, this.ctx.currentTime)
    this.sfxMaster.gain.setValueAtTime(this.muted ? 0 : 1, this.ctx.currentTime)

    // Warm glue compressor + subtle low-end warmth so stacked chimes & thumps feel rich, punchy, and never clip
    const compressor = this.ctx.createDynamicsCompressor()
    compressor.threshold.setValueAtTime(-16, this.ctx.currentTime)
    compressor.knee.setValueAtTime(14, this.ctx.currentTime)
    compressor.ratio.setValueAtTime(3.2, this.ctx.currentTime)
    compressor.attack.setValueAtTime(0.004, this.ctx.currentTime)
    compressor.release.setValueAtTime(0.14, this.ctx.currentTime)

    const warmth = this.ctx.createBiquadFilter()
    warmth.type = 'lowshelf'
    warmth.frequency.setValueAtTime(210, this.ctx.currentTime)
    warmth.gain.setValueAtTime(2.6, this.ctx.currentTime)

    // Lush stereo-spread wooden-manor reverb/echo bus
    const delayA = this.ctx.createDelay(0.6)
    const delayB = this.ctx.createDelay(0.6)
    delayA.delayTime.setValueAtTime(0.135, this.ctx.currentTime)
    delayB.delayTime.setValueAtTime(0.245, this.ctx.currentTime)
    const fbA = this.ctx.createGain()
    const fbB = this.ctx.createGain()
    fbA.gain.setValueAtTime(0.32, this.ctx.currentTime)
    fbB.gain.setValueAtTime(0.26, this.ctx.currentTime)
    const toneFilter = this.ctx.createBiquadFilter()
    toneFilter.type = 'lowpass'
    toneFilter.frequency.setValueAtTime(2750, this.ctx.currentTime)
    const wetGain = this.ctx.createGain()
    wetGain.gain.setValueAtTime(0.38, this.ctx.currentTime)
    this.reverbSend = this.ctx.createGain()
    this.reverbSend.gain.setValueAtTime(0.72, this.ctx.currentTime)

    this.reverbSend.connect(delayA)
    this.reverbSend.connect(delayB)
    delayA.connect(toneFilter)
    delayB.connect(toneFilter)
    toneFilter.connect(fbA)
    toneFilter.connect(fbB)
    fbA.connect(delayB)
    fbB.connect(delayA)
    toneFilter.connect(wetGain)
    wetGain.connect(this.sfxMaster)

    this.sfxMaster.connect(warmth)
    warmth.connect(compressor)
    compressor.connect(this.master)
    this.master.connect(this.ctx.destination)
    this.attachUnlock()
    return this.ctx
  }

  /** Resume the context on the first user gesture (one-shot). */
  private attachUnlock() {
    if (typeof window === 'undefined') return
    const unlock = () => {
      void this.ctx?.resume().catch(() => {})
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      window.removeEventListener('touchstart', unlock)
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    window.addEventListener('touchstart', unlock)
  }

  /** Manually resume the context — call from a click handler if needed. */
  resume() {
    const ctx = this.ensure()
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => {})
  }

  /** Prepare to play a one-shot. Returns null when muted or unavailable. */
  private begin(): Beat | null {
    const ctx = this.ensure()
    const out = this.sfxMaster
    if (!ctx || !out || this.muted) return null
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    return { ctx, out, now: ctx.currentTime }
  }

  // --- Master controls -------------------------------------------------------

  /** Set master volume (0..1). Affects SFX. */
  setVolume(v: number) {
    if (!Number.isFinite(v)) return
    this.volume = Math.max(0, Math.min(1, v))
    if (this.master && this.ctx && !this.muted && Number.isFinite(this.ctx.currentTime)) {
      this.master.gain.setValueAtTime(this.volume, Math.max(0, this.ctx.currentTime))
    }
  }

  /** Toggle global SFX mute. Returns the new muted state. */
  toggleMute(): boolean {
    this.setMuted(!this.muted)
    return this.muted
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (this.sfxMaster && this.ctx && Number.isFinite(this.ctx.currentTime)) {
      this.sfxMaster.gain.setValueAtTime(muted ? 0 : 1, Math.max(0, this.ctx.currentTime))
    }
  }

  getMuteState(): boolean {
    return this.muted
  }

  // --- Synthesis helpers -----------------------------------------------------

  /** Schedule one enveloped oscillator. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private blip(
    b: Beat,
    at: number,
    o: {
      freq: number
      freqTo?: number
      dur: number
      type?: OscillatorType
      gain?: number
      glide?: 'exp' | 'lin'
    },
  ) {
    if (!Number.isFinite(at) || !Number.isFinite(o.freq) || !Number.isFinite(o.dur) || o.dur <= 0) {
      return
    }
    const { ctx, out } = b
    const startAt = Math.max(0, at)
    const dur = o.dur
    const isLinear = (o.glide ?? 'exp') === 'lin'
    const startFreq = isLinear ? o.freq : Math.max(1, o.freq)
    const osc = ctx.createOscillator()
    const g = ctx.createGain()

    osc.type = o.type ?? 'square'
    osc.frequency.setValueAtTime(startFreq, startAt)
    if (o.freqTo !== undefined && Number.isFinite(o.freqTo)) {
      if (isLinear) {
        osc.frequency.linearRampToValueAtTime(o.freqTo, startAt + dur)
      } else {
        // Exponential ramps cannot target <= 0.
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqTo), startAt + dur)
      }
    }

    const peak = o.gain !== undefined && Number.isFinite(o.gain) ? Math.max(0.0001, o.gain) : 0.15
    g.gain.setValueAtTime(peak, startAt)
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur)

    osc.connect(g)
    g.connect(out)
    osc.start(startAt)
    osc.stop(startAt + dur + 0.02)
  }

  /** Schedule a filtered white-noise burst (impacts, explosions). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private noiseBurst(
    b: Beat,
    at: number,
    o: { dur: number; gain?: number; from?: number; to?: number },
  ) {
    if (!Number.isFinite(at) || !Number.isFinite(o.dur) || o.dur <= 0) {
      return
    }
    const { ctx, out } = b
    const startAt = Math.max(0, at)
    const dur = o.dur
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur))
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1

    const src = ctx.createBufferSource()
    src.buffer = buffer

    const fromFreq = o.from !== undefined && Number.isFinite(o.from) ? Math.max(1, o.from) : 1000
    const toFreq = o.to !== undefined && Number.isFinite(o.to) ? Math.max(1, o.to) : 80
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(fromFreq, startAt)
    filter.frequency.exponentialRampToValueAtTime(toFreq, startAt + dur)

    const peak = o.gain !== undefined && Number.isFinite(o.gain) ? Math.max(0.0001, o.gain) : 0.18
    const g = ctx.createGain()
    g.gain.setValueAtTime(peak, startAt)
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur)

    src.connect(filter)
    filter.connect(g)
    g.connect(out)
    src.start(startAt)
    src.stop(startAt + dur)
  }

  /** Small random multiplier so rapid-fire sounds don't feel robotic. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private vary(amount = 0.05): number {
    return 1 + (Math.random() * 2 - 1) * amount
  }

  // --- Sound effects ---------------------------------------------------------

  /** Generic one-shot tone — escape hatch for custom blips. */
  playTone(o: {
    type?: OscillatorType
    freq: number
    freqTo?: number
    dur?: number
    gain?: number
  }) {
    const b = this.begin()
    if (!b) return
    this.blip(b, b.now, {
      type: o.type,
      freq: o.freq,
      freqTo: o.freqTo,
      dur: o.dur ?? 0.15,
      gain: o.gain,
    })
  }

  // INSERT_SFX_HERE
  /** Crisp wooden-and-glass Apple-Taptic UI click. */
  playCrispClick() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.03)
    this.warmTone(b, b.now, {
      type: 'triangle',
      freq: 920 * v,
      freqTo: 480 * v,
      dur: 0.032,
      attack: 0.002,
      gain: 0.09,
      reverb: false,
    })
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 1960 * v,
      dur: 0.024,
      attack: 0.002,
      gain: 0.045,
      reverb: false,
    })
  }

  /** Warm musical two-tone UI confirmation chime. */
  playConfirmSelect() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.02)
    this.warmTone(b, b.now, {
      type: 'triangle',
      freq: 587.33 * v, // D5
      dur: 0.16,
      attack: 0.004,
      gain: 0.095,
      reverb: true,
    })
    this.warmTone(b, b.now + 0.065, {
      type: 'sine',
      freq: 880.0 * v, // A5
      dur: 0.24,
      attack: 0.004,
      gain: 0.11,
      reverb: true,
    })
  }

  playCoinPickup() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.025)
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 1174.66 * v, // D6
      dur: 0.18,
      attack: 0.003,
      gain: 0.08,
      reverb: true,
    })
    this.warmTone(b, b.now + 0.065, {
      type: 'sine',
      freq: 1760.0 * v, // A6
      dur: 0.32,
      attack: 0.003,
      gain: 0.09,
      reverb: true,
    })
  }

  playPowerupChime() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.02)
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98]
    notes.forEach((freq, i) => {
      this.warmTone(b, b.now + i * 0.052, {
        type: i % 2 === 0 ? 'triangle' : 'sine',
        freq: freq * v,
        dur: 0.28,
        attack: 0.004,
        gain: 0.075,
        reverb: true,
      })
    })
  }

  playLevelUpStinger() {
    const b = this.begin()
    if (!b) return
    const notes = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66]
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 146.83,
      dur: 1.1,
      attack: 0.015,
      gain: 0.14,
      reverb: true,
    })
    notes.forEach((freq, i) => {
      this.warmTone(b, b.now + i * 0.062, {
        type: i % 2 === 0 ? 'triangle' : 'sine',
        freq,
        dur: 0.48,
        attack: 0.005,
        gain: 0.08,
        reverb: true,
      })
    })
    const tailTime = notes.length * 0.062
    this.noiseBurst(b, b.now + tailTime, {
      dur: 0.5,
      gain: 0.032,
      from: 2800,
      to: 5800,
    })
  }

  playFootstepWood() {
    this.playFootstepSoft(false)
  }

  playRetroJump() {
    this.playDashWhoosh()
  }

  /** Tactile muted wooden "nope" double-knock (firm, never harsh buzzer). */
  playErrorBuzz() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.03)
    this.warmTone(b, b.now, {
      type: 'triangle',
      freq: 195 * v,
      freqTo: 120 * v,
      dur: 0.12,
      attack: 0.004,
      gain: 0.14,
      reverb: false,
    })
    this.warmTone(b, b.now + 0.11, {
      type: 'triangle',
      freq: 155 * v,
      freqTo: 92 * v,
      dur: 0.16,
      attack: 0.004,
      gain: 0.13,
      reverb: false,
    })
  }

  /** Lush triumphant Manor Victory fanfare with warm brass, celesta & cathedral chimes. */
  playVictoryFanfare() {
    const b = this.begin()
    if (!b) return
    const fanfare = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66]
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 146.83,
      dur: 1.8,
      attack: 0.02,
      gain: 0.18,
      reverb: true,
    })
    fanfare.forEach((freq, i) => {
      this.warmTone(b, b.now + i * 0.08, {
        type: i < 4 ? 'triangle' : 'sine',
        freq,
        dur: 0.65,
        attack: 0.006,
        gain: 0.095,
        reverb: true,
      })
    })
    const chordTime = fanfare.length * 0.08
    ;[293.66, 440.0, 587.33, 739.99, 1174.66].forEach((freq) => {
      this.warmTone(b, b.now + chordTime, {
        type: 'triangle',
        freq,
        dur: 1.35,
        attack: 0.015,
        gain: 0.075,
        reverb: true,
      })
    })
  }

  /** Moody gothic minor cello/music-box descent on Game Over (melancholic, not harsh). */
  playDefeatMotif() {
    const b = this.begin()
    if (!b) return
    const notes = [349.23, 329.63, 293.66, 220.0] // F4 -> E4 -> D4 -> A3
    notes.forEach((freq, i) => {
      this.warmTone(b, b.now + i * 0.17, {
        type: 'triangle',
        freq,
        dur: 0.55,
        attack: 0.018,
        gain: 0.11,
        reverb: true,
      })
      this.warmTone(b, b.now + i * 0.17, {
        type: 'sine',
        freq: freq * 0.5,
        dur: 0.65,
        attack: 0.02,
        gain: 0.09,
        reverb: true,
      })
    })
  }

  // --- Gratifying Paranormal Layered Studio SFX ------------------------------

  private warmTone(
    b: Beat,
    at: number,
    o: {
      freq: number
      freqTo?: number
      dur: number
      attack?: number
      type?: OscillatorType
      gain?: number
      reverb?: boolean
      detune?: number
    },
  ) {
    const { ctx, out } = b
    const startAt = Math.max(0, at)
    const attack = Math.min(o.attack ?? 0.01, o.dur * 0.4)
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = o.type ?? 'sine'
    osc.frequency.setValueAtTime(Math.max(1, o.freq), startAt)
    if (o.detune) osc.detune.setValueAtTime(o.detune, startAt)
    if (o.freqTo !== undefined && Number.isFinite(o.freqTo)) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqTo), startAt + o.dur)
    }
    const peak = Math.max(0.0001, o.gain ?? 0.1)
    g.gain.setValueAtTime(0.0001, startAt)
    g.gain.linearRampToValueAtTime(peak, startAt + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + o.dur)

    osc.connect(g)
    g.connect(out)
    if (o.reverb !== false && this.reverbSend) {
      g.connect(this.reverbSend)
    }
    osc.start(startAt)
    osc.stop(startAt + o.dur + 0.04)
  }

  /** Whisper-quiet Apple Watch-style tactile detent when stepping onto an actionable target. */
  playContextDetent(bright = false) {
    const b = this.begin()
    if (!b) return
    const f = bright ? 1320 : 880
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: f * this.vary(0.02),
      freqTo: f * 1.12,
      dur: 0.036,
      attack: 0.002,
      gain: 0.032,
      reverb: false,
    })
  }

  /** Crisp tiny emerald chime when Dash comes off cooldown. */
  playDashReady() {
    const b = this.begin()
    if (!b) return
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 1046.5,
      dur: 0.09,
      attack: 0.003,
      gain: 0.035,
      reverb: true,
    })
    this.warmTone(b, b.now + 0.045, {
      type: 'sine',
      freq: 1567.98,
      dur: 0.14,
      attack: 0.003,
      gain: 0.04,
      reverb: true,
    })
  }

  /** Authentic heavy antique brass Spectral Bell with shimmering beat-partials + sonar sub-pulse! */
  playSpectralBell() {
    const b = this.begin()
    if (!b) return
    const base = 783.99 * this.vary(0.015) // G5
    // Deep ghostly sonar sub-ripple
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 146.83,
      freqTo: 98.0,
      dur: 0.42,
      attack: 0.008,
      gain: 0.13,
      reverb: true,
    })
    // Authentic stretched bronze bell partial series with lush detuned shimmer beating
    const partials: [number, number, number, number][] = [
      [1.0, 0.15, 1.25, 0],
      [1.0, 0.09, 1.15, 7], // subtle detune creates warm shimmer beat!
      [2.0, 0.085, 0.85, -5],
      [2.42, 0.055, 0.65, 4], // classic bell minor-third hum partial
      [3.01, 0.045, 0.5, 0],
      [4.22, 0.025, 0.3, 0],
    ]
    for (const [ratio, gain, dur, detune] of partials) {
      this.warmTone(b, b.now, {
        type: 'sine',
        freq: base * ratio,
        dur,
        attack: 0.003,
        gain,
        reverb: true,
        detune,
      })
    }
    // Crisp metallic clapper strike transient
    this.noiseBurst(b, b.now, { dur: 0.028, gain: 0.065, from: 5600, to: 2200 })
  }

  /** Distinct, ultra-tactile ritual conjuring foley for each of the 3 Occult Altars! */
  playTeaBrew(offeringIndex = 0) {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.02)

    if (offeringIndex === 0) {
      // 0: SOULFLAME JAR (Wisp Brazier) — ember whoosh + cork POP + glowing amber fifth!
      this.noiseBurst(b, b.now, { dur: 0.14, gain: 0.085, from: 700, to: 2600 })
      // Cork / glass seal POP!
      this.warmTone(b, b.now + 0.045, {
        type: 'sine',
        freq: 290 * v,
        freqTo: 740 * v,
        dur: 0.075,
        attack: 0.003,
        gain: 0.16,
        reverb: false,
      })
      this.warmTone(b, b.now + 0.06, {
        type: 'triangle',
        freq: 440.0 * v,
        dur: 0.34,
        attack: 0.006,
        gain: 0.12,
        reverb: true,
      })
      this.warmTone(b, b.now + 0.12, {
        type: 'sine',
        freq: 659.25 * v,
        dur: 0.42,
        attack: 0.006,
        gain: 0.1,
        reverb: true,
      })
      this.warmTone(b, b.now + 0.17, {
        type: 'sine',
        freq: 1108.73 * v,
        dur: 0.36,
        attack: 0.005,
        gain: 0.06,
        reverb: true,
      })
    } else if (offeringIndex === 1) {
      // 1: ECTO ELIXIR (Spectral Alembic) — crystal glass clink + 5 juicy ascending glug-bubbles + teal celesta!
      this.warmTone(b, b.now, {
        type: 'sine',
        freq: 2480 * v,
        dur: 0.06,
        attack: 0.002,
        gain: 0.07,
        reverb: true,
      })
      for (let i = 0; i < 5; i++) {
        const f = 250 + i * 105 + Math.random() * 35
        this.warmTone(b, b.now + i * 0.036, {
          type: 'sine',
          freq: f,
          freqTo: f * 1.55,
          dur: 0.07,
          attack: 0.004,
          gain: 0.085,
          reverb: false,
        })
      }
      this.warmTone(b, b.now + 0.08, {
        type: 'triangle',
        freq: 493.88 * v,
        dur: 0.34,
        attack: 0.006,
        gain: 0.11,
        reverb: true,
      })
      this.warmTone(b, b.now + 0.14, {
        type: 'sine',
        freq: 739.99 * v,
        dur: 0.4,
        attack: 0.006,
        gain: 0.095,
        reverb: true,
      })
    } else {
      // 2: SÉANCE INCENSE (Censer Shrine) — brass chain clink + velvet puff + resonant singing-bowl chord!
      this.noiseBurst(b, b.now, { dur: 0.04, gain: 0.06, from: 4800, to: 2600 })
      this.noiseBurst(b, b.now + 0.03, {
        dur: 0.22,
        gain: 0.065,
        from: 1800,
        to: 520,
      })
      ;[349.23, 523.25, 698.46, 1046.5].forEach((f, i) => {
        this.warmTone(b, b.now + 0.03 + i * 0.04, {
          type: i === 0 ? 'triangle' : 'sine',
          freq: f * v,
          dur: 0.54,
          attack: 0.012,
          gain: 0.09 - i * 0.012,
          reverb: true,
          detune: i % 2 === 0 ? 4 : -4,
        })
      })
    }
  }

  /** Euphoric multi-layer streak-escalating Serving Payoff: glass clink + bass bloom + celesta run + tip coins! */
  playServeChime(streak = 1) {
    const b = this.begin()
    if (!b) return
    // Scale up cleanly along a pleasing pentatonic ladder as streak rises!
    const semitones = [0, 2, 4, 7, 9, 12, 14]
    const shift = semitones[Math.min(semitones.length - 1, Math.max(0, streak - 1))]
    const transpose = Math.pow(2, shift / 12)

    // 1. Tactile glass-on-table clink + warm cozy sub-bass bloom
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 2350 * this.vary(0.03),
      dur: 0.055,
      attack: 0.002,
      gain: 0.065,
      reverb: false,
    })
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 146.83 * transpose,
      freqTo: 110.0,
      dur: 0.24,
      attack: 0.006,
      gain: 0.14,
      reverb: false,
    })

    // 2. Ascending crystalline celesta chord
    const notes =
      streak >= 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((n, i) => {
      this.warmTone(b, b.now + i * 0.045, {
        type: i === 0 ? 'triangle' : 'sine',
        freq: n * transpose,
        dur: 0.48,
        attack: 0.004,
        gain: 0.1 - i * 0.008,
        reverb: true,
        detune: i % 2 === 0 ? 3 : -3,
      })
    })

    // 3. Crisp Moon-Shard tip crystal double-ting!
    const coinAt = b.now + 0.19
    this.warmTone(b, coinAt, {
      type: 'sine',
      freq: 1567.98 * transpose,
      dur: 0.18,
      attack: 0.003,
      gain: 0.06,
      reverb: true,
    })
    this.warmTone(b, coinAt + 0.065, {
      type: 'sine',
      freq: 2093.0 * transpose,
      dur: 0.26,
      attack: 0.003,
      gain: 0.065,
      reverb: true,
    })
  }

  /** Shimmering antique music-box discovery swell when picking up a Lost Keepsake. */
  playKeepsakePickup() {
    const b = this.begin()
    if (!b) return
    // Velvet clasp click + 4-note music-box twinkle
    this.noiseBurst(b, b.now, { dur: 0.03, gain: 0.04, from: 3200, to: 1400 })
    const notes = [659.25, 880.0, 1174.66, 1318.51]
    notes.forEach((f, i) => {
      this.warmTone(b, b.now + i * 0.048, {
        type: 'sine',
        freq: f,
        dur: 0.44,
        attack: 0.003,
        gain: 0.085,
        reverb: true,
        detune: i * 2,
      })
    })
  }

  /** Goosebump-inducing golden harp & celesta ascension cascade when reuniting a Lost Keepsake! */
  playKeepsakeAscend() {
    const b = this.begin()
    if (!b) return
    // Deep warm sanctuary bass swell
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 146.83,
      dur: 1.4,
      attack: 0.025,
      gain: 0.18,
      reverb: true,
    })
    // D-Lydian heavenly harp glissando (feels genuinely magical!)
    const arp = [293.66, 369.99, 440.0, 554.37, 587.33, 739.99, 880.0, 1108.73, 1174.66, 1479.98]
    arp.forEach((f, i) => {
      this.warmTone(b, b.now + i * 0.044, {
        type: i % 2 === 0 ? 'triangle' : 'sine',
        freq: f,
        dur: 0.78,
        attack: 0.005,
        gain: 0.085,
        reverb: true,
        detune: i % 2 === 0 ? 4 : -4,
      })
    })
    // Sparkling stardust mist flourish
    this.noiseBurst(b, b.now + 0.24, {
      dur: 0.55,
      gain: 0.04,
      from: 2800,
      to: 6400,
    })
  }

  /** Ultra-gratifying weighted wooden chair slam + 2 rhythmic micro-bounces + calming sparkle chord! */
  playChairSnap() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.03)
    // 1. Quick downward poltergeist yank zip
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 780 * v,
      freqTo: 210 * v,
      dur: 0.07,
      attack: 0.003,
      gain: 0.08,
      reverb: false,
    })
    // 2. Heavy mahogany-on-oak floor SLAM!
    this.warmTone(b, b.now + 0.045, {
      type: 'triangle',
      freq: 168 * v,
      freqTo: 44 * v,
      dur: 0.18,
      attack: 0.002,
      gain: 0.24,
      reverb: false,
    })
    this.noiseBurst(b, b.now + 0.045, {
      dur: 0.085,
      gain: 0.13,
      from: 1150,
      to: 210,
    })
    // 3. Two diminishing elastic wood bounce knocks synced to the chair's visual bounce!
    this.warmTone(b, b.now + 0.17, {
      type: 'triangle',
      freq: 145 * v,
      freqTo: 58 * v,
      dur: 0.08,
      attack: 0.002,
      gain: 0.11,
      reverb: false,
    })
    this.warmTone(b, b.now + 0.27, {
      type: 'triangle',
      freq: 130 * v,
      freqTo: 62 * v,
      dur: 0.055,
      attack: 0.002,
      gain: 0.06,
      reverb: false,
    })
    // 4. Shimmering amethyst-to-gold calming chord
    ;[587.33, 880.0, 1174.66].forEach((f, i) => {
      this.warmTone(b, b.now + 0.075 + i * 0.045, {
        type: 'sine',
        freq: f,
        dur: 0.42,
        attack: 0.005,
        gain: 0.085 - i * 0.012,
        reverb: true,
      })
    })
  }

  /** Eerie rattling wood-creak flutter when a restless spirit levitates their chair. */
  playHauntAlert() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.05)
    this.warmTone(b, b.now, {
      type: 'triangle',
      freq: 190 * v,
      freqTo: 340 * v,
      dur: 0.16,
      attack: 0.015,
      gain: 0.085,
      reverb: true,
    })
    this.warmTone(b, b.now + 0.09, {
      type: 'sine',
      freq: 466.16 * v,
      freqTo: 622.25 * v,
      dur: 0.24,
      attack: 0.015,
      gain: 0.07,
      reverb: true,
    })
    this.noiseBurst(b, b.now, { dur: 0.12, gain: 0.045, from: 700, to: 1600 })
  }

  /** Squishy resonant spectral droplet splat when Cap'n Barnacle leaks Ectoplasm. */
  playEctoSplat() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.06)
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 320 * v,
      freqTo: 135 * v,
      dur: 0.11,
      attack: 0.005,
      gain: 0.1,
      reverb: false,
    })
    this.warmTone(b, b.now + 0.08, {
      type: 'sine',
      freq: 220 * v,
      freqTo: 480 * v,
      dur: 0.12,
      attack: 0.006,
      gain: 0.08,
      reverb: true,
    })
  }

  /** Playful haunted ghost doorway arrival glide. */
  playGhostArrive(isVip = false) {
    const b = this.begin()
    if (!b) return
    const root = isVip ? 659.25 : 466.16 * this.vary(0.06)
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: root * 0.82,
      freqTo: root * 1.18,
      dur: 0.32,
      attack: 0.03,
      gain: 0.08,
      reverb: true,
    })
    this.warmTone(b, b.now + 0.08, {
      type: 'sine',
      freq: root * 1.25,
      freqTo: root * 1.05,
      dur: 0.28,
      attack: 0.025,
      gain: 0.055,
      reverb: true,
    })
    if (isVip) {
      this.warmTone(b, b.now + 0.12, {
        type: 'triangle',
        freq: root * 1.5,
        dur: 0.48,
        attack: 0.01,
        gain: 0.085,
        reverb: true,
      })
    }
  }

  /** Expressive wistful ghost sigh when patience runs out. */
  playGhostSad() {
    const b = this.begin()
    if (!b) return
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 415.3,
      freqTo: 233.08,
      dur: 0.48,
      attack: 0.025,
      gain: 0.11,
      reverb: true,
    })
    this.warmTone(b, b.now + 0.15, {
      type: 'triangle',
      freq: 311.13,
      freqTo: 185.0,
      dur: 0.52,
      attack: 0.025,
      gain: 0.09,
      reverb: true,
    })
  }

  /** Snappy kinetic velvet-cape step-dash with punchy launch & silky air whoosh! */
  playDashWhoosh() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.04)
    // Launch thump
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 185 * v,
      freqTo: 72 * v,
      dur: 0.09,
      attack: 0.003,
      gain: 0.14,
      reverb: false,
    })
    // Silky velvet cape air burst
    this.noiseBurst(b, b.now, { dur: 0.22, gain: 0.1, from: 620, to: 2600 })
    this.warmTone(b, b.now + 0.015, {
      type: 'sine',
      freq: 280 * v,
      freqTo: 660 * v,
      dur: 0.17,
      attack: 0.008,
      gain: 0.075,
      reverb: true,
    })
  }

  /** Surface-aware footsteps: crisp oak floorboard heel-tap vs. squishy bubbling Ectoplasm! */
  playFootstepSoft(inEctoplasm = false) {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.09)
    if (inEctoplasm) {
      this.warmTone(b, b.now, {
        type: 'sine',
        freq: 230 * v,
        freqTo: 420 * v,
        dur: 0.075,
        attack: 0.006,
        gain: 0.065,
        reverb: false,
      })
      this.noiseBurst(b, b.now, { dur: 0.04, gain: 0.032, from: 950, to: 380 })
      return
    }
    this.warmTone(b, b.now, {
      type: 'triangle',
      freq: 140 * v,
      freqTo: 62 * v,
      dur: 0.058,
      attack: 0.002,
      gain: 0.052,
      reverb: false,
    })
    this.noiseBurst(b, b.now, { dur: 0.024, gain: 0.026, from: 720, to: 250 })
  }

  /** Rich restoration construction chime + gilded sparkle when upgrading your 3D manor! */
  playUpgradeBuild() {
    const b = this.begin()
    if (!b) return
    this.warmTone(b, b.now, {
      type: 'triangle',
      freq: 165,
      freqTo: 65,
      dur: 0.14,
      attack: 0.003,
      gain: 0.16,
      reverb: false,
    })
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66]
    notes.forEach((f, i) => {
      this.warmTone(b, b.now + 0.04 + i * 0.055, {
        type: i % 2 === 0 ? 'triangle' : 'sine',
        freq: f,
        dur: 0.52,
        attack: 0.005,
        gain: 0.095,
        reverb: true,
      })
    })
  }

  /** Gentle fireplace ember crackle tick for cozy ambience. */
  playHearthTick() {
    const b = this.begin()
    if (!b) return
    this.noiseBurst(b, b.now, {
      dur: 0.028,
      gain: 0.018 * this.vary(0.35),
      from: 2400 * this.vary(0.25),
      to: 750,
    })
  }

  /** Deep resonant Grandfather Clock cathedral toll for the Midnight Witching Hour. */
  playMidnightChime() {
    const b = this.begin()
    if (!b) return
    const strikes = [0, 0.54]
    strikes.forEach((offset) => {
      const t = b.now + offset
      this.warmTone(b, t, {
        type: 'sine',
        freq: 146.83,
        dur: 1.75,
        attack: 0.008,
        gain: 0.2,
        reverb: true,
      })
      this.warmTone(b, t, {
        type: 'triangle',
        freq: 293.66,
        dur: 1.35,
        attack: 0.006,
        gain: 0.11,
        reverb: true,
      })
      this.warmTone(b, t, {
        type: 'sine',
        freq: 440.0 * 1.006,
        dur: 0.95,
        attack: 0.005,
        gain: 0.07,
        reverb: true,
      })
      this.noiseBurst(b, t, { dur: 0.035, gain: 0.06, from: 2600, to: 800 })
    })
  }

  /** Ultra-juicy 6-bubble sparkling vaporization pop + bright emerald Dash-Refresh ping! */
  playEctoCleanse() {
    const b = this.begin()
    if (!b) return
    const freqs = [310, 440, 610, 820, 1080, 1420]
    freqs.forEach((f, i) => {
      this.warmTone(b, b.now + i * 0.03, {
        type: 'sine',
        freq: f * this.vary(0.04),
        freqTo: f * 1.55,
        dur: 0.11,
        attack: 0.004,
        gain: 0.095,
        reverb: true,
      })
    })
    this.noiseBurst(b, b.now + 0.02, {
      dur: 0.22,
      gain: 0.065,
      from: 1900,
      to: 5200,
    })
    // Crisp emerald "Dash Ready!" confirmation sparkle
    this.warmTone(b, b.now + 0.18, {
      type: 'sine',
      freq: 1567.98,
      dur: 0.28,
      attack: 0.003,
      gain: 0.08,
      reverb: true,
    })
  }

  /** Radiant emerald-gold chord rush when Ghostlight Fever (3x Streak) ignites! */
  playFeverIgnite() {
    const b = this.begin()
    if (!b) return
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 146.83,
      freqTo: 220,
      dur: 0.55,
      attack: 0.015,
      gain: 0.16,
      reverb: true,
    })
    const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51]
    notes.forEach((f, i) => {
      this.warmTone(b, b.now + i * 0.04, {
        type: i % 2 === 0 ? 'triangle' : 'sine',
        freq: f,
        dur: 0.62,
        attack: 0.006,
        gain: 0.095,
        reverb: true,
        detune: i % 2 === 0 ? 4 : -4,
      })
    })
    this.noiseBurst(b, b.now + 0.12, {
      dur: 0.38,
      gain: 0.045,
      from: 2400,
      to: 5800,
    })
  }

  /** Spine-tingling dimensional spectral rift-in tear & crystalline portal resonance! */
  playRiftTear(isVip = false) {
    const b = this.begin()
    if (!b) return
    // Deep dimensional gravity bend
    this.warmTone(b, b.now, {
      type: 'sine',
      freq: 110,
      freqTo: 55,
      dur: 0.22,
      attack: 0.015,
      gain: 0.15,
      reverb: true,
    })
    // Dimensional fabric rip whoosh
    this.noiseBurst(b, b.now, {
      dur: 0.38,
      gain: 0.095,
      from: 260,
      to: 3200,
    })
    const base = isVip ? 329.63 : 220
    this.warmTone(b, b.now + 0.05, {
      type: 'sine',
      freq: base * 0.72,
      freqTo: base * 2.0,
      dur: 0.44,
      attack: 0.025,
      gain: 0.1,
      reverb: true,
    })
    // Crystalline rift sparkle harmonic
    const notes = isVip ? [659.25, 987.77, 1318.5, 1975.5] : [440, 659.25, 880, 1318.5]
    notes.forEach((f, i) => {
      this.warmTone(b, b.now + 0.1 + i * 0.052, {
        type: 'triangle',
        freq: f,
        dur: 0.42,
        attack: 0.006,
        gain: 0.068,
        reverb: true,
      })
    })
  }
}

/** Shared singleton — import and use anywhere. */
export const gameAudio = new GameAudio()

// ============================================================================
// GENERAL UTILITIES & MATH HELPERS
// ============================================================================

export const clamp = (value: number, min: number, max: number): number => {
  return Math.max(min, Math.min(max, value))
}

export const shuffle = <T,>(items: T[]): T[] => {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export const formatTime = (seconds: number): string => {
  const clamped = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(clamped / 60)
  const remaining = clamped % 60
  return `${minutes}:${remaining.toString().padStart(2, '0')}`
}

export const prepareCanvas = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void => {
  const scale = window.devicePixelRatio || 1
  const displayWidth = Math.floor(width * scale)
  const displayHeight = Math.floor(height * scale)

  if (ctx.canvas.width !== displayWidth || ctx.canvas.height !== displayHeight) {
    ctx.canvas.width = displayWidth
    ctx.canvas.height = displayHeight
  }

  ctx.setTransform(scale, 0, 0, scale, 0, 0)
}

export const createFixedStepper = (stepMs: number, maxSubSteps = 5) => {
  let lastTime = 0
  let accumulator = 0

  return (time: number, onStep: (deltaSeconds: number) => void): void => {
    if (lastTime === 0) {
      lastTime = time
      return
    }

    const frameMs = Math.min(time - lastTime, stepMs * maxSubSteps)
    lastTime = time
    accumulator += frameMs

    let steps = 0
    while (accumulator >= stepMs && steps < maxSubSteps) {
      onStep(stepMs / 1000)
      accumulator -= stepMs
      steps += 1
    }
  }
}

/**
 * A 2D coordinate representing a position in the game world.
 */
export interface Position {
  x: number
  y: number
}

/**
 * An entity within the game.
 */
export interface Entity extends Position {
  id: string
  type: string
  width: number
  height: number
  vx: number
  vy: number
  [key: string]: any // Allow flexible properties
}

/**
 * The current phase of the game.
 */
export type GamePhase = 'START' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY' | 'LEVEL_COMPLETE'

/**
 * The overall state of the game.
 */
export interface GameState {
  status: GamePhase
  score: number
  level: number
  timer?: number
  moves?: number
  lives?: number
  [key: string]: any // Allow flexible properties
}

/**
 * Configuration for a sprite sheet.
 */
export interface SpriteConfig {
  url: string
  frameWidth?: number
  frameHeight?: number
  frameCount?: number
}

/**
 * Preloads all assets defined in the manifest.
 * Returns a dictionary of loaded images (keyed by manifest ID) and a loading state.
 *
 * WARNING: Generated sprites already have transparent backgrounds removed server-side.
 * Do not run client-side `ctx.getImageData()` loops to strip backgrounds. If you ever
 * call `ctx.getImageData()`, wrap it in `try / catch` and fall back to raw `ctx.drawImage()`
 * in case an external asset fell back to `no-cors` loading.
 */
export function useAssets(manifest: Record<string, string>) {
  const [assets, setAssets] = useState<Record<string, HTMLImageElement | null>>({})
  const [isReady, setIsReady] = useState(false)

  // Stringify the manifest to prevent infinite re-renders if an inline object is passed
  const manifestStr = JSON.stringify(manifest)

  useEffect(() => {
    const currentManifest = JSON.parse(manifestStr) as Record<string, string>
    const urls = Object.entries(currentManifest)
    if (urls.length === 0) {
      setIsReady(true)
      return
    }

    let loadedCount = 0
    const loadedAssets: Record<string, HTMLImageElement | null> = {}

    urls.forEach(([id, url]) => {
      const img = new Image()
      let retriedWithoutCors = false
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        loadedAssets[id] = img // Keyed by manifest ID for easy lookup
        loadedCount++
        if (loadedCount === urls.length) {
          setAssets(loadedAssets)
          setIsReady(true)
        }
      }
      img.onerror = () => {
        if (!retriedWithoutCors) {
          retriedWithoutCors = true
          img.removeAttribute('crossorigin')
          img.src = url
          return
        }
        console.warn(`[AssetPreloader] Failed to load asset: ${id} at ${url}`)
        loadedAssets[id] = null
        loadedCount++
        if (loadedCount === urls.length) {
          setAssets(loadedAssets)
          setIsReady(true)
        }
      }
      img.src = url
    })
  }, [manifestStr])

  return { assets, isReady }
}

/**
 * Safely draws an entire image asset on the canvas. If the asset failed to load,
 * falls back to rendering a primitive geometric shape to prevent crashing.
 *
 * Note: Draws from top-left (consistent with standard Canvas drawImage).
 *
 * WARNING: This draws the WHOLE source image (5-arg drawImage) and does not support
 * frame extraction. For animated spritesheets, use the `html-sprite-renderer` skill
 * (`SpriteRenderer` class) instead.
 */
export function drawAsset(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  fallbackDraw: (ctx: CanvasRenderingContext2D) => void,
) {
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, x, y, w, h)
  } else {
    fallbackDraw(ctx)
  }
}

/**
 * Robust background drawing function.
 * If a background image is provided, it draws it covering the full canvas width and height.
 * If camera coordinates are provided, it can optionally do parallax scrolling.
 * If the image fails to load, it falls back to a solid color.
 */
export function drawBackground(
  ctx: CanvasRenderingContext2D,
  bgImg: HTMLImageElement | null | undefined,
  canvasWidth: number,
  canvasHeight: number,
  fallbackColor = '#222222',
  camX = 0,
  camY = 0,
) {
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    // Parallax logic: scroll the background slightly slower than the camera
    const parallaxFactor = 0.5
    const bgX = (camX * parallaxFactor) % canvasWidth
    const bgY = (camY * parallaxFactor) % canvasHeight

    // Draw a 2x2 grid of the background image to ensure the whole screen is covered during scrolling
    ctx.drawImage(bgImg, -bgX, -bgY, canvasWidth, canvasHeight)
    ctx.drawImage(bgImg, -bgX + canvasWidth, -bgY, canvasWidth, canvasHeight)
    ctx.drawImage(bgImg, -bgX, -bgY + canvasHeight, canvasWidth, canvasHeight)
    ctx.drawImage(bgImg, -bgX + canvasWidth, -bgY + canvasHeight, canvasWidth, canvasHeight)
  } else {
    // Fallback to solid color
    ctx.fillStyle = fallbackColor
    ctx.fillRect(0, 0, canvasWidth, canvasHeight)
  }
}

const MOBILE_MAX_WIDTH_PX = 768
const MOBILE_LANDSCAPE_MAX_WIDTH_PX = 960
const MOBILE_LANDSCAPE_MAX_HEIGHT_PX = 540

function computeIsMobile(): boolean {
  if (typeof window === 'undefined') return false
  const ua = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent,
  )
  const isIpadOs = /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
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
    const mql =
      typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null
    mql?.addEventListener?.('change', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
      mql?.removeEventListener?.('change', update)
    }
  }, [])

  return isMobile
}
