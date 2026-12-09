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
  neutral: 'bg-[#07050b]/80 backdrop-blur-[2px]',
  danger: 'bg-[#1a050b]/84 backdrop-blur-[2px]',
  victory: 'bg-[#071715]/84 backdrop-blur-[2px]',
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
  maxWidthClass?: string
}

/**
 * A highly resilient menu wrapper that statically decouples scrolling from flexbox alignment.
 * It strictly avoids the clipping bug on mobile by preventing flex justify-center from being assigned
 * to the overflow-y-auto boundary. Plugs seamlessly into the AI's generation workflows.
 * The inner children should provide their own box styling (e.g., w-full max-w-md bg-slate-900 rounded).
 *
 * Kept as a `zIndex`-positioned `<div role="dialog" aria-modal="true" data-game-modal="true">`
 * rather than a top-layer `showModal()` `<dialog>`, so custom settings panels,
 * confirmation `div`s, or toasts with a higher `zIndex` can still stack above
 * `MenuOverlay` without being trapped underneath the browser top layer.
 */
export function MenuOverlay({
  children,
  tone = 'neutral',
  zIndex = 40,
  autoFocus = true,
  maxWidthClass = 'max-w-md',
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
        className="min-h-full flex flex-col items-center"
        style={{
          paddingTop: 'max(12px, env(safe-area-inset-top, 0px))',
          paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
          paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
        }}
      >
        <div className={`m-auto w-full ${maxWidthClass} flex flex-col items-center`}>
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

interface AndroidTvWindow extends Window {
  /** Injected by Android TV WebView when the host handles the Back key. */
  canHandleBackKey?: boolean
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
      const isEscapeWithHandshake =
        (event.key === 'Escape' || event.code === 'Escape') &&
        Boolean((window as AndroidTvWindow).canHandleBackKey)
      if (isEscapeWithHandshake) {
        event.preventDefault()
      } else if (isArrowOrSpace) {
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
  private echoSend: GainNode | null = null
  private muted = false // SFX muted
  private volume = 0.78 // master volume, 0..1
  popChainStep = 0
  private lastPopAt = -10

  // --- Context lifecycle -----------------------------------------------------

  /**
   * Lazily creates the studio SFX mastering chain:
   * sfxMaster -> DynamicsCompressor (punchy glue, zero clipping!) -> master -> destination,
   * plus a subtle warm courtyard echo tap for bells, combos, coins, and fanfare!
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

    const ctx = new Ctor()
    this.ctx = ctx
    const master = ctx.createGain()
    const sfxMaster = ctx.createGain()
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.setValueAtTime(-14, ctx.currentTime)
    compressor.knee.setValueAtTime(18, ctx.currentTime)
    compressor.ratio.setValueAtTime(4.5, ctx.currentTime)
    compressor.attack.setValueAtTime(0.004, ctx.currentTime)
    compressor.release.setValueAtTime(0.14, ctx.currentTime)

    // Subtle warm haunted-courtyard acoustic echo bus
    const echoSend = ctx.createGain()
    const delay = ctx.createDelay(0.5)
    const echoFilter = ctx.createBiquadFilter()
    const echoFeedback = ctx.createGain()
    delay.delayTime.setValueAtTime(0.075, ctx.currentTime)
    echoFilter.type = 'lowpass'
    echoFilter.frequency.setValueAtTime(2200, ctx.currentTime)
    echoFeedback.gain.setValueAtTime(0.24, ctx.currentTime)
    echoSend.gain.setValueAtTime(0.16, ctx.currentTime)

    sfxMaster.connect(compressor)
    sfxMaster.connect(echoSend)
    echoSend.connect(delay)
    delay.connect(echoFilter)
    echoFilter.connect(compressor)
    echoFilter.connect(echoFeedback)
    echoFeedback.connect(delay)

    compressor.connect(master)
    master.connect(ctx.destination)

    master.gain.setValueAtTime(this.volume, ctx.currentTime)
    sfxMaster.gain.setValueAtTime(this.muted ? 0 : 1, ctx.currentTime)

    this.master = master
    this.sfxMaster = sfxMaster
    this.echoSend = echoSend
    this.attachUnlock()
    return ctx
  }

  /** Resume the context on user gestures (handles iPhone/iPad Safari touchend/click & interrupted states). */
  private attachUnlock() {
    if (typeof window === 'undefined') return
    const unlock = () => {
      const st = this.ctx?.state as string | undefined
      if (st === 'suspended' || st === 'interrupted') {
        void this.ctx?.resume().catch(() => {})
      }
      if (this.ctx?.state === 'running') {
        window.removeEventListener('pointerdown', unlock)
        window.removeEventListener('keydown', unlock)
        window.removeEventListener('touchstart', unlock)
        window.removeEventListener('touchend', unlock)
        window.removeEventListener('click', unlock)
      }
    }
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('keydown', unlock, { passive: true })
    window.addEventListener('touchstart', unlock, { passive: true })
    window.addEventListener('touchend', unlock, { passive: true })
    window.addEventListener('click', unlock, { passive: true })
  }

  /** Manually resume the context — call from a click handler if needed. */
  resume() {
    const ctx = this.ensure()
    const st = ctx?.state as string | undefined
    if (ctx && (st === 'suspended' || st === 'interrupted')) {
      void ctx.resume().catch(() => {})
    }
  }

  /** Prepare to play a one-shot. Returns null when muted or unavailable. */
  private begin(): Beat | null {
    const ctx = this.ensure()
    const out = this.sfxMaster
    if (!ctx || !out || this.muted) return null
    const st = ctx.state as string
    if (st === 'suspended' || st === 'interrupted') {
      void ctx.resume().catch(() => {})
    }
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

  private lastSfxTime: Record<string, number> = {}

  private canPlay(tag: string, minGapSec: number, now: number): boolean {
    const prev = this.lastSfxTime[tag] ?? -10
    if (now - prev < minGapSec) return false
    this.lastSfxTime[tag] = now
    return true
  }

  // INSERT_SFX_HERE
  playSwordClash() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    this.blip(b, b.now, { type: 'sine', freq: 2800 * v, dur: 0.25, gain: 0.05 })
    this.blip(b, b.now, { type: 'sine', freq: 3420 * v, dur: 0.2, gain: 0.04 })
    this.blip(b, b.now, { type: 'sine', freq: 4150 * v, dur: 0.15, gain: 0.03 })
    this.blip(b, b.now, { type: 'sine', freq: 4980 * v, dur: 0.1, gain: 0.02 })
    this.noiseBurst(b, b.now, { dur: 0.08, gain: 0.08, from: 3000, to: 800 })
  }

  playGunshotBlast() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    this.blip(b, b.now, { type: 'sine', freq: 120 * v, freqTo: 40 * v, dur: 0.15, gain: 0.2 })
    this.noiseBurst(b, b.now, { dur: 0.08, gain: 0.15, from: 4000 * v, to: 1000 * v })
  }

  playMeleePunch() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    this.blip(b, b.now, { type: 'triangle', freq: 140 * v, freqTo: 30 * v, dur: 0.15, gain: 0.18 })
    this.noiseBurst(b, b.now, { dur: 0.08, gain: 0.1, from: 600, to: 80 })
  }

  playJumpLandingThud() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    this.blip(b, b.now, { type: 'sine', freq: 140 * v, freqTo: 35 * v, dur: 0.16, gain: 0.15 })
    this.noiseBurst(b, b.now, { dur: 0.12, gain: 0.08, from: 300, to: 60 })
  }

  playPotionGulp() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    this.blip(b, b.now, { type: 'sine', freq: 320 * v, freqTo: 140 * v, dur: 0.15, gain: 0.1 })
    this.blip(b, b.now + 0.12, {
      type: 'sine',
      freq: 280 * v,
      freqTo: 120 * v,
      dur: 0.18,
      gain: 0.08,
    })
  }

  playHoverMicroTone() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.02)
    this.blip(b, b.now, { type: 'sine', freq: 880 * v, dur: 0.03, gain: 0.05 })
  }

  /** Punchy cannon blast with bass thump, crisp snap, and ember crackle (scales with tower level!). */
  playFireCast(level = 1) {
    const b = this.begin()
    if (!b || !this.canPlay('fire', 0.065, b.now)) return
    const v = this.vary(0.07)
    const weight = 1 + (level - 1) * 0.12
    this.blip(b, b.now, {
      type: 'sine',
      freq: (165 - level * 8) * v,
      freqTo: 40,
      dur: 0.16,
      gain: 0.18 * weight,
    })
    this.noiseBurst(b, b.now, { dur: 0.12, gain: 0.14, from: 2600 * v, to: 240 })
    this.blip(b, b.now + 0.015, {
      type: 'triangle',
      freq: 440 * v,
      freqTo: 140 * v,
      dur: 0.09,
      gain: 0.065,
    })
  }

  /** Shimmering crystalline frost bell chord for Ice Clock (grows lusher with level!). */
  playIceChime(level = 1) {
    const b = this.begin()
    if (!b || !this.canPlay('ice', 0.075, b.now)) return
    const v = this.vary(0.05)
    const root = level >= 3 ? 1174.66 : 1318.5
    this.blip(b, b.now, { type: 'sine', freq: root * v, dur: 0.28, gain: 0.085 })
    this.blip(b, b.now, { type: 'triangle', freq: root * 1.5 * v, dur: 0.22, gain: 0.05 })
    this.blip(b, b.now + 0.028, { type: 'sine', freq: root * 2.0 * v, dur: 0.18, gain: 0.04 })
    this.noiseBurst(b, b.now, { dur: 0.09, gain: 0.045, from: 6000, to: 2200 })
  }

  /** High-voltage crackling Tesla arc with pitch-stepping chain jumps for Spark Coil! */
  playZapArc(jumps = 2) {
    const b = this.begin()
    if (!b || !this.canPlay('zap', 0.07, b.now)) return
    const v = this.vary(0.08)
    this.noiseBurst(b, b.now, { dur: 0.11, gain: 0.15, from: 5800 * v, to: 900 })
    const count = Math.min(4, Math.max(1, jumps))
    for (let i = 0; i < count; i++) {
      const f = (980 + i * 240) * v
      this.blip(b, b.now + i * 0.022, {
        type: i % 2 === 0 ? 'sawtooth' : 'square',
        freq: f,
        freqTo: f * 0.32,
        dur: 0.085,
        gain: 0.062 / (1 + i * 0.22),
      })
    }
  }

  /** Luminous upward whoosh when Sun Beacon launches a solar orb. */
  playSunCast() {
    const b = this.begin()
    if (!b || !this.canPlay('suncast', 0.08, b.now)) return
    const v = this.vary(0.05)
    this.blip(b, b.now, { type: 'sine', freq: 392 * v, freqTo: 784 * v, dur: 0.13, gain: 0.07 })
    this.blip(b, b.now + 0.02, {
      type: 'triangle',
      freq: 587.33 * v,
      freqTo: 1174.66 * v,
      dur: 0.11,
      gain: 0.04,
    })
  }

  /** Radiant deep sub-boom + warm golden harmonic bloom for Sun Beacon detonation! */
  playSunBlast(level = 1) {
    const b = this.begin()
    if (!b || !this.canPlay('sun', 0.08, b.now)) return
    const v = this.vary(0.05)
    const boost = 1 + (level - 1) * 0.1
    this.blip(b, b.now, { type: 'sine', freq: 150 * v, freqTo: 38, dur: 0.28, gain: 0.23 * boost })
    this.noiseBurst(b, b.now, { dur: 0.22, gain: 0.16, from: 1600 * v, to: 130 })
    this.blip(b, b.now + 0.015, {
      type: 'triangle',
      freq: 523.25 * v,
      freqTo: 783.99 * v,
      dur: 0.22,
      gain: 0.07,
    })
    this.blip(b, b.now + 0.035, { type: 'sine', freq: 1046.5 * v, dur: 0.2, gain: 0.045 })
  }

  /** Sharp Victorian silver marksman rifle crack with metallic bolt resonance. */
  playSniperCrack(level = 1) {
    const b = this.begin()
    if (!b || !this.canPlay('sniper', 0.055, b.now)) return
    const v = this.vary(0.06)
    const weight = 1 + (level - 1) * 0.1
    this.noiseBurst(b, b.now, { dur: 0.07, gain: 0.17 * weight, from: 6200 * v, to: 900 })
    this.blip(b, b.now, {
      type: 'sawtooth',
      freq: 420 * v,
      freqTo: 72,
      dur: 0.11,
      gain: 0.14 * weight,
    })
    this.blip(b, b.now + 0.012, {
      type: 'sine',
      freq: 2150 * v,
      freqTo: 1320 * v,
      dur: 0.09,
      gain: 0.05,
    })
  }

  /** Bubbling glass flask shatter & corrosive hiss for the Plague Alchemist! */
  playAlchSplash(level = 1) {
    const b = this.begin()
    if (!b || !this.canPlay('alch', 0.07, b.now)) return
    const v = this.vary(0.07)
    const boost = 1 + (level - 1) * 0.08
    this.noiseBurst(b, b.now, { dur: 0.14, gain: 0.12 * boost, from: 3600 * v, to: 520 })
    this.blip(b, b.now, { type: 'sine', freq: 520 * v, freqTo: 240 * v, dur: 0.12, gain: 0.09 })
    this.blip(b, b.now + 0.05, {
      type: 'triangle',
      freq: 680 * v,
      freqTo: 920 * v,
      dur: 0.08,
      gain: 0.055,
    })
  }

  /** Tactile micro-impact on every projectile hit (including metallic armor clink on armored spirits!). */
  playHitImpact(type: 'fire' | 'ice' | 'zap' | 'sun' | 'sniper' | 'alch', armorBlocked = false) {
    const b = this.begin()
    if (!b || !this.canPlay(armorBlocked ? 'clink' : `hit_${type}`, 0.055, b.now)) return
    const v = this.vary(0.08)
    if (armorBlocked) {
      // Metallic deflected iron clink tells the player armor reduced damage!
      this.blip(b, b.now, {
        type: 'triangle',
        freq: 1680 * v,
        freqTo: 1420 * v,
        dur: 0.075,
        gain: 0.07,
      })
      this.blip(b, b.now, { type: 'sine', freq: 2420 * v, dur: 0.055, gain: 0.04 })
    } else if (type === 'ice') {
      this.blip(b, b.now, {
        type: 'sine',
        freq: 1960 * v,
        freqTo: 2480 * v,
        dur: 0.06,
        gain: 0.055,
      })
    } else if (type === 'alch') {
      this.noiseBurst(b, b.now, { dur: 0.08, gain: 0.07, from: 3200, to: 850 })
      this.blip(b, b.now, { type: 'sine', freq: 380 * v, freqTo: 620 * v, dur: 0.07, gain: 0.06 })
    } else if (type === 'sniper') {
      this.blip(b, b.now, {
        type: 'triangle',
        freq: 1240 * v,
        freqTo: 420 * v,
        dur: 0.06,
        gain: 0.08,
      })
    } else if (type === 'fire') {
      this.blip(b, b.now, {
        type: 'triangle',
        freq: 220 * v,
        freqTo: 85 * v,
        dur: 0.07,
        gain: 0.08,
      })
      this.noiseBurst(b, b.now, { dur: 0.05, gain: 0.06, from: 2200, to: 600 })
    }
  }

  /** Euphoric crystal-shatter + sub-punch combo when Sun hits Chilled ghost (climbs with streak!). */
  playIceBreakCombo(streak = 1) {
    const b = this.begin()
    if (!b || !this.canPlay('icebreak', 0.09, b.now)) return
    const pitchMult = Math.pow(1.06, Math.min(4, Math.max(0, streak - 1)))
    const v = this.vary(0.03) * pitchMult
    this.blip(b, b.now, { type: 'sine', freq: 185, freqTo: 42, dur: 0.24, gain: 0.24 })
    this.noiseBurst(b, b.now, { dur: 0.16, gain: 0.16, from: 5600, to: 1100 })
    ;[1318.5, 1760, 2349.3, 2959.9, 3520].forEach((f, idx) => {
      this.blip(b, b.now + idx * 0.022, { type: 'sine', freq: f * v, dur: 0.22, gain: 0.055 })
    })
  }

  /** Supercharged cascading lightning chord when Spark hits Chilled ghost (climbs with streak!). */
  playShockChainCombo(streak = 1) {
    const b = this.begin()
    if (!b || !this.canPlay('shockchain', 0.09, b.now)) return
    const pitchMult = Math.pow(1.06, Math.min(4, Math.max(0, streak - 1)))
    const v = this.vary(0.03) * pitchMult
    this.blip(b, b.now, { type: 'sine', freq: 160, freqTo: 55, dur: 0.18, gain: 0.18 })
    ;[587.33, 880, 1174.66, 1567.98, 2093].forEach((f, idx) => {
      this.blip(b, b.now + idx * 0.025, {
        type: 'sawtooth',
        freq: f * v,
        freqTo: f * 1.18 * v,
        dur: 0.11,
        gain: 0.048,
      })
    })
    this.noiseBurst(b, b.now, { dur: 0.15, gain: 0.13, from: 4800, to: 1000 })
  }

  /** Deep haunted cathedral bronze bell toll + seismic shockwave for Shock Bell power! */
  playShockBellPower() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.025)
    // Authentic cathedral bell harmonic partials (minor 3rd & octave hum)
    this.blip(b, b.now, { type: 'sine', freq: 196 * v, dur: 1.15, gain: 0.22 })
    this.blip(b, b.now, { type: 'triangle', freq: 392 * v, dur: 0.9, gain: 0.12 })
    this.blip(b, b.now, { type: 'sine', freq: 466.16 * v, dur: 0.72, gain: 0.09 })
    this.blip(b, b.now, { type: 'sine', freq: 783.99 * v, dur: 0.5, gain: 0.06 })
    this.blip(b, b.now, { type: 'sine', freq: 1174.66 * v, dur: 0.34, gain: 0.04 })
    // Deep shockwave chest thump
    this.blip(b, b.now, { type: 'sine', freq: 118 * v, freqTo: 28 * v, dur: 0.42, gain: 0.28 })
    this.noiseBurst(b, b.now, { dur: 0.35, gain: 0.2, from: 1800, to: 85 })
  }

  /** Soaring luminous harmonic overdrive swell for Speed Boost power! */
  playSpeedBoostPower() {
    const b = this.begin()
    if (!b) return
    this.blip(b, b.now, { type: 'sine', freq: 146.83, freqTo: 293.66, dur: 0.32, gain: 0.14 })
    const notes = [392, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98]
    notes.forEach((f, idx) => {
      this.blip(b, b.now + idx * 0.038, { type: 'triangle', freq: f, dur: 0.28, gain: 0.08 })
      this.blip(b, b.now + idx * 0.038, { type: 'sine', freq: f * 2, dur: 0.18, gain: 0.035 })
    })
  }

  /**
   * Crisp paranormal banish pop + ascending D-minor pentatonic sparkle on rapid banishments!
   * Consecutive kills within 0.7s climb a lush musical scale for crisp tactile feedback.
   */
  playGhostBanish(isBoss = false, ghostType?: string) {
    const b = this.begin()
    if (!b || (!isBoss && !this.canPlay('banish', 0.048, b.now))) return
    const v = this.vary(0.04)

    if (isBoss) {
      // Monumental Boss Banishment: seismic sub-drop + shattering burst + heroic fanfare chord!
      this.blip(b, b.now, { type: 'sine', freq: 145, freqTo: 26, dur: 0.65, gain: 0.3 })
      this.noiseBurst(b, b.now, { dur: 0.55, gain: 0.24, from: 2600, to: 80 })
      ;[293.66, 440, 587.33, 739.99, 880, 1174.66].forEach((f, idx) => {
        this.blip(b, b.now + 0.06 + idx * 0.055, {
          type: 'triangle',
          freq: f,
          dur: 0.42,
          gain: 0.095,
        })
        this.blip(b, b.now + 0.06 + idx * 0.055, {
          type: 'sine',
          freq: f * 2,
          dur: 0.26,
          gain: 0.04,
        })
      })
      return
    }

    // Track rapid kill streak for musical ascending pentatonic pops!
    if (b.now - this.lastPopAt < 0.72) {
      this.popChainStep = Math.min(7, this.popChainStep + 1)
    } else {
      this.popChainStep = 0
    }
    this.lastPopAt = b.now

    const pentatonic = [587.33, 698.46, 783.99, 880.0, 1046.5, 1174.66, 1396.91, 1567.98]
    const chimeFreq = pentatonic[this.popChainStep] * v

    // 1. Juicy tactile bubble/ectoplasm POP transient
    this.blip(b, b.now, {
      type: 'sine',
      freq: 290 * v,
      freqTo: 760 * v,
      dur: 0.052,
      gain: 0.14,
    })
    // 2. Airy spectral poof
    this.noiseBurst(b, b.now, { dur: 0.085, gain: 0.075, from: 2600 * v, to: 650 })
    // 3. Ascending pentatonic coin/spirit chime!
    this.blip(b, b.now + 0.025, { type: 'triangle', freq: chimeFreq, dur: 0.14, gain: 0.08 })
    this.blip(b, b.now + 0.045, { type: 'sine', freq: chimeFreq * 1.5, dur: 0.12, gain: 0.045 })

    // Subtle archetype accent
    if (ghostType === 'heavy') {
      // Heavy iron armor shatter clang!
      this.blip(b, b.now, { type: 'sine', freq: 130, freqTo: 42, dur: 0.16, gain: 0.16 })
      this.blip(b, b.now + 0.01, { type: 'triangle', freq: 1850 * v, dur: 0.14, gain: 0.05 })
    } else if (ghostType === 'split') {
      // Wet bouncy double-pop
      this.blip(b, b.now + 0.055, {
        type: 'sine',
        freq: 340 * v,
        freqTo: 860 * v,
        dur: 0.05,
        gain: 0.1,
      })
    }
  }

  /** Weighty stone placement thud + crisp latch + elemental chord tuned to tower type! */
  playTowerBuild(type?: 'fire' | 'ice' | 'zap' | 'sun' | 'sniper' | 'alch') {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.03)
    // Solid stone drop thud
    this.blip(b, b.now, { type: 'sine', freq: 155 * v, freqTo: 40 * v, dur: 0.16, gain: 0.24 })
    this.noiseBurst(b, b.now, { dur: 0.09, gain: 0.11, from: 480, to: 85 })
    // Mechanical click-latch
    this.blip(b, b.now + 0.035, {
      type: 'triangle',
      freq: 920 * v,
      freqTo: 480 * v,
      dur: 0.035,
      gain: 0.08,
    })

    // Elemental confirmation dyad
    const dyad: [number, number] =
      type === 'fire'
        ? [440, 659.25]
        : type === 'ice'
          ? [659.25, 987.77]
          : type === 'zap'
            ? [587.33, 880]
            : type === 'sniper'
              ? [392, 783.99]
              : type === 'alch'
                ? [349.23, 523.25]
                : [523.25, 783.99]
    this.blip(b, b.now + 0.055, { type: 'triangle', freq: dyad[0] * v, dur: 0.18, gain: 0.09 })
    this.blip(b, b.now + 0.11, { type: 'sine', freq: dyad[1] * v, dur: 0.24, gain: 0.095 })
  }

  /** Escalating deeply gratifying upgrade fanfare (Lv.2 anvil chime -> Lv.3 branch -> Lv.5 MASTER!). */
  playTowerUpgrade(level = 2) {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.02)
    // Crisp forging anvil strike
    this.blip(b, b.now, { type: 'sine', freq: 160, freqTo: 46, dur: 0.15, gain: 0.2 })
    this.blip(b, b.now, { type: 'triangle', freq: 1480 * v, dur: 0.14, gain: 0.065 })

    const scales: Record<number, number[]> = {
      2: [523.25, 659.25, 783.99],
      3: [440, 554.37, 659.25, 880, 1108.73],
      4: [523.25, 659.25, 783.99, 1046.5, 1318.51],
      5: [293.66, 440, 587.33, 739.99, 880, 1174.66, 1479.98, 1760],
    }
    const notes = scales[level] ?? scales[2]
    const step = level >= 5 ? 0.052 : 0.058
    notes.forEach((f, idx) => {
      this.blip(b, b.now + 0.04 + idx * step, {
        type: level >= 3 ? 'triangle' : 'sine',
        freq: f * v,
        dur: level >= 5 ? 0.42 : 0.26,
        gain: 0.085,
      })
      if (level >= 3) {
        this.blip(b, b.now + 0.04 + idx * step, {
          type: 'sine',
          freq: f * 2 * v,
          dur: 0.18,
          gain: 0.032,
        })
      }
    })
    if (level >= 5) {
      // Monumental sub-bass bloom + golden shimmer tail for Lv.5 Max Master!
      this.blip(b, b.now + 0.35, {
        type: 'sine',
        freq: 146.83,
        freqTo: 73.42,
        dur: 0.65,
        gain: 0.22,
      })
      this.noiseBurst(b, b.now + 0.36, { dur: 0.65, gain: 0.06, from: 4200, to: 7200 })
    }
  }

  /** Crisp dismantle thud + triple metallic coin-pouch jingle when selling a tower! */
  playTowerSell() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.04)
    this.blip(b, b.now, { type: 'triangle', freq: 180, freqTo: 65, dur: 0.1, gain: 0.14 })
    ;[1318.5, 1567.98, 1975.53].forEach((f, i) => {
      this.blip(b, b.now + 0.04 + i * 0.055, { type: 'sine', freq: f * v, dur: 0.16, gain: 0.085 })
      this.blip(b, b.now + 0.04 + i * 0.055, {
        type: 'triangle',
        freq: f * 2 * v,
        dur: 0.09,
        gain: 0.03,
      })
    })
  }

  /** Pure jackpot euphoria: shimmering golden harp glissando + coin shower! */
  playGoldenWispCatch() {
    const b = this.begin()
    if (!b) return
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98, 1760, 2349.32]
    notes.forEach((f, i) => {
      this.blip(b, b.now + i * 0.042, { type: 'sine', freq: f, dur: 0.32, gain: 0.09 })
      this.blip(b, b.now + i * 0.042, { type: 'triangle', freq: f * 1.5, dur: 0.18, gain: 0.035 })
    })
    this.blip(b, b.now, { type: 'sine', freq: 293.66, dur: 0.45, gain: 0.12 })
  }

  /** Warm relieved resolution chord + coin tally when a round is cleared! */
  playWaveClear() {
    const b = this.begin()
    if (!b) return
    const notes = [392.0, 493.88, 587.33, 783.99]
    notes.forEach((f, i) => {
      this.blip(b, b.now + i * 0.075, { type: 'triangle', freq: f, dur: 0.35, gain: 0.09 })
      this.blip(b, b.now + i * 0.075, { type: 'sine', freq: f * 2, dur: 0.22, gain: 0.04 })
    })
  }

  /** Deep ominous spectral war-horn when a Ghost Boss enters or summons escorts! */
  playBossRoar() {
    const b = this.begin()
    if (!b || !this.canPlay('bossroar', 0.8, b.now)) return
    this.blip(b, b.now, { type: 'sawtooth', freq: 98, freqTo: 73.42, dur: 0.72, gain: 0.12 })
    this.blip(b, b.now, { type: 'sine', freq: 110, freqTo: 55, dur: 0.78, gain: 0.22 })
    this.blip(b, b.now + 0.05, {
      type: 'triangle',
      freq: 146.83,
      freqTo: 138.59,
      dur: 0.65,
      gain: 0.1,
    })
    this.noiseBurst(b, b.now, { dur: 0.48, gain: 0.12, from: 600, to: 110 })
  }

  /** Magical card-snap + rising shimmer when picking a Bonus Perk! */
  playPerkPick() {
    const b = this.begin()
    if (!b) return
    this.noiseBurst(b, b.now, { dur: 0.05, gain: 0.08, from: 3200, to: 900 })
    ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.blip(b, b.now + 0.02 + i * 0.048, { type: 'triangle', freq: f, dur: 0.28, gain: 0.085 })
    })
  }

  /** Haunting gothic twilight horn + crisp chime announcing a wave launch. */
  playWaveHorn() {
    const b = this.begin()
    if (!b) return
    this.blip(b, b.now, { type: 'sine', freq: 146.83, dur: 0.48, gain: 0.14 })
    this.blip(b, b.now, { type: 'sawtooth', freq: 196, freqTo: 192, dur: 0.45, gain: 0.065 })
    this.blip(b, b.now, { type: 'triangle', freq: 293.66, dur: 0.5, gain: 0.11 })
    this.blip(b, b.now + 0.13, { type: 'sine', freq: 440, dur: 0.44, gain: 0.09 })
    this.blip(b, b.now + 0.23, { type: 'sine', freq: 587.33, dur: 0.48, gain: 0.08 })
  }

  /** Heavy timber impact + urgent warning gong when a ghost strikes the Haunted House. */
  playHouseAlarm() {
    const b = this.begin()
    if (!b) return
    this.blip(b, b.now, { type: 'sine', freq: 118, freqTo: 34, dur: 0.28, gain: 0.3 })
    this.noiseBurst(b, b.now, { dur: 0.2, gain: 0.2, from: 820, to: 95 })
    this.blip(b, b.now + 0.04, { type: 'sawtooth', freq: 185, freqTo: 122, dur: 0.28, gain: 0.13 })
    this.blip(b, b.now + 0.12, { type: 'triangle', freq: 155, freqTo: 110, dur: 0.26, gain: 0.1 })
  }

  /** Apple-style tactile damped glass/wood micro-detent UI click! */
  playCrispClick() {
    const b = this.begin()
    if (!b) return
    const v = this.vary(0.03)
    this.blip(b, b.now, {
      type: 'triangle',
      freq: 920 * v,
      freqTo: 420 * v,
      dur: 0.022,
      gain: 0.11,
    })
    this.blip(b, b.now, { type: 'sine', freq: 1840 * v, dur: 0.014, gain: 0.045 })
  }

  playConfirmSelect() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    this.blip(b, b.now, { type: 'sine', freq: 523.25 * v, dur: 0.1, gain: 0.08 })
    this.blip(b, b.now + 0.08, { type: 'sine', freq: 783.99 * v, dur: 0.15, gain: 0.1 })
  }

  playErrorBuzz() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    this.blip(b, b.now, { type: 'sawtooth', freq: 150 * v, dur: 0.2, gain: 0.08 })
    this.blip(b, b.now, { type: 'sawtooth', freq: 159 * v, dur: 0.2, gain: 0.08 })
  }

  playArcadeLaser() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    const dur = 0.2

    const osc = b.ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(1800 * v, b.now)
    osc.frequency.exponentialRampToValueAtTime(80 * v, b.now + dur)

    const filter = b.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 5
    filter.frequency.setValueAtTime(2000 * v, b.now)
    filter.frequency.exponentialRampToValueAtTime(100 * v, b.now + dur)

    const gain = b.ctx.createGain()
    gain.gain.setValueAtTime(0.12, b.now)
    gain.gain.exponentialRampToValueAtTime(0.0001, b.now + dur)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(b.out)

    osc.start(b.now)
    osc.stop(b.now + dur)
  }

  playChiptuneExplosion() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    this.noiseBurst(b, b.now, { dur: 0.4, gain: 0.2, from: 1000, to: 100 })
    this.blip(b, b.now, { type: 'triangle', freq: 160 * v, freqTo: 30 * v, dur: 0.35, gain: 0.25 })
  }

  playCoinPickup() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    this.blip(b, b.now, { type: 'square', freq: 987.77 * v, dur: 0.1, gain: 0.08 })
    this.blip(b, b.now + 0.08, { type: 'square', freq: 1318.51 * v, dur: 0.2, gain: 0.08 })
  }

  playPowerupChime() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.06, { type: 'sine', freq: freq * v, dur: 0.15, gain: 0.06 })
    })
  }

  playShieldBlock() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    this.blip(b, b.now, { type: 'sine', freq: 100 * v, freqTo: 30 * v, dur: 0.2, gain: 0.2 })
    this.noiseBurst(b, b.now, { dur: 0.15, gain: 0.12, from: 500, to: 100 })
  }

  playGeneralDamage() {
    const b = this.begin()
    if (!b) return
    this.blip(b, b.now, { type: 'sawtooth', freq: 180, dur: 0.1, gain: 0.22 })
    this.blip(b, b.now + 0.1, {
      type: 'sawtooth',
      freq: 90,
      dur: 0.15,
      gain: 0.22,
    })
  }

  playLevelUpStinger() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5]
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.07, { type: 'sine', freq: freq * v, dur: 0.25, gain: 0.06 })
    })
    const tailTime = notes.length * 0.07
    this.noiseBurst(b, b.now + tailTime, { dur: 0.8, gain: 0.05, from: 3000, to: 6000 })
    for (let i = 0; i < 5; i++) {
      this.blip(b, b.now + tailTime + i * 0.1, {
        type: 'sine',
        freq: (2000 + i * 500) * this.vary(0.1),
        dur: 0.2,
        gain: 0.03,
      })
    }
  }

  playVictoryFanfare() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    const notes = [261.63, 329.63, 392.0, 523.25]
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.1, { type: 'sawtooth', freq: freq * v, dur: 0.4, gain: 0.06 })
      this.blip(b, b.now + i * 0.1, { type: 'sine', freq: freq * v, dur: 0.4, gain: 0.04 })
    })
    const chordTime = notes.length * 0.1
    notes.forEach((freq) => {
      this.blip(b, b.now + chordTime, { type: 'triangle', freq: freq * v, dur: 0.8, gain: 0.06 })
    })
  }

  playDefeatMotif() {
    const b = this.begin()
    if (!b) return
    const v = this.vary()
    const notes = [311.13, 261.63, 246.94, 196.0]
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.15, { type: 'sawtooth', freq: freq * v, dur: 0.3, gain: 0.08 })
      this.blip(b, b.now + i * 0.15, { type: 'sine', freq: freq * 0.5 * v, dur: 0.35, gain: 0.06 })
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
