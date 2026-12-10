import {
  type CSSProperties,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
} from 'react'
import {
  useTouchMode as useSharedTouchMode,
  useTouchReset as useSharedTouchReset,
} from '../../shared/input/touch.ts'
import { isCoarsePointer } from '../../shared/platform/device.ts'
import { getConfig } from '../config/rules.ts'
import { THEME } from '../config/theme.ts'
import { haptics } from '../platform/haptics.ts'
import { JoystickCompassArt } from './chrome/HudWidgets.tsx'
import {
  DashWindIcon,
  HearthBlessIcon,
  PoltergeistIcon,
  SparkleActIcon,
  SpectralBellIcon,
} from './icons/GameplayIcons.tsx'

export interface TouchState {
  stickX: number // raw -1..1 (shape in loop)
  stickY: number
  stickActive: boolean
  held: Record<string, boolean>
  taps: Record<string, number>
  usingTouch: boolean
}

export const createTouchState = (usingTouch = isCoarsePointer()): TouchState => ({
  stickX: 0,
  stickY: 0,
  stickActive: false,
  held: {},
  taps: {},
  usingTouch,
})

export function useTouchMode(touch: RefObject<TouchState>): boolean {
  const clearActiveTouches = useCallback(() => {
    Object.assign(touch.current, {
      stickX: 0,
      stickY: 0,
      stickActive: false,
      held: {},
      taps: {},
    })
  }, [touch])

  return useSharedTouchMode(touch, clearActiveTouches)
}

export function useTouchReset(
  touch: RefObject<TouchState>,
  resetKey?: string,
  showTouchControls?: boolean,
  isGameMenuOpen?: boolean,
): void {
  const createReset = useCallback((usingTouch: boolean) => createTouchState(usingTouch), [])
  useSharedTouchReset(touch, createReset, { resetKey, showTouchControls, isGameMenuOpen })
}

const showPressed = (el: HTMLElement, pressed: boolean): void => {
  el.style.opacity = pressed ? '1' : ''
  el.style.transform = pressed ? 'scale(0.9)' : ''
  el.style.filter = pressed ? 'brightness(1.14)' : ''
}

function trySetPointerCapture(el: Element, pointerId: number): void {
  if (!el.isConnected) {
    return
  }
  try {
    el.setPointerCapture(pointerId)
  } catch {
    // Ignore pointer capture errors
  }
}

export function FloatingStick({
  touch,
  radius = 58,
  axis = 'xy',
  className = '',
  style,
}: {
  touch: RefObject<TouchState>
  radius?: number
  axis?: 'xy' | 'x'
  className?: string
  style?: CSSProperties
}) {
  const pointerId = useRef<number | null>(null)
  const origin = useRef({ x: 0, y: 0 })
  const activeRadiusRef = useRef(radius)
  const atRimRef = useRef(false)
  const baseRef = useRef<HTMLDivElement>(null)
  const knobRef = useRef<HTMLDivElement>(null)

  const centerStick = (): void => {
    Object.assign(touch.current, { stickX: 0, stickY: 0, stickActive: false })
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)'
    }
  }

  useEffect(
    () => () => {
      Object.assign(touch.current, { stickX: 0, stickY: 0, stickActive: false })
    },
    [touch],
  )

  const release = (e: ReactPointerEvent): void => {
    if (e.pointerId !== pointerId.current) {
      return
    }
    pointerId.current = null
    centerStick()
    if (baseRef.current) {
      Object.assign(baseRef.current.style, { left: '50%', top: '50%' })
    }
  }

  return (
    <div
      role="slider"
      aria-label="Movement stick"
      title="Drag to move the Caretaker"
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={0}
      tabIndex={-1}
      className={`absolute touch-none select-none pointer-events-auto cursor-grab active:cursor-grabbing ${className}`}
      style={{ WebkitTouchCallout: 'none', ...style }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.stopPropagation()
        pointerId.current = e.pointerId
        trySetPointerCapture(e.currentTarget, e.pointerId)
        origin.current = { x: e.clientX, y: e.clientY }
        const rect = e.currentTarget.getBoundingClientRect()
        const baseW = baseRef.current?.offsetWidth ?? 96
        const half = baseW * 0.5
        activeRadiusRef.current = Math.max(34, Math.min(radius, Math.round(baseW * 0.48)))
        if (baseRef.current) {
          const cx =
            rect.width <= baseW
              ? rect.width * 0.5
              : Math.max(half, Math.min(rect.width - half, e.clientX - rect.left))
          const cy =
            rect.height <= baseW
              ? rect.height * 0.5
              : Math.max(half, Math.min(rect.height - half, e.clientY - rect.top))
          baseRef.current.style.left = `${cx}px`
          baseRef.current.style.top = `${cy}px`
        }
        centerStick()
        atRimRef.current = false
        touch.current.stickActive = true
        haptics.trigger('stickGrab')
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== pointerId.current) {
          return
        }
        const effRadius = activeRadiusRef.current
        const dx = e.clientX - origin.current.x
        const dy = axis === 'x' ? 0 : e.clientY - origin.current.y
        const len = Math.hypot(dx, dy)
        const k = len > effRadius ? effRadius / len : 1
        touch.current.stickX = (dx * k) / effRadius
        touch.current.stickY = (dy * k) / effRadius
        const hitRim = len >= effRadius * 0.94
        if (hitRim && !atRimRef.current) {
          atRimRef.current = true
          haptics.trigger('stickEdge')
        } else if (len < effRadius * 0.78) {
          atRimRef.current = false
        }
        if (knobRef.current) {
          knobRef.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`
        }
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div
        ref={baseRef}
        className="absolute -translate-x-1/2 -translate-y-1/2 w-28 h-28 max-[380px]:w-[88px] max-[380px]:h-[88px] [@media(max-height:450px)]:w-24 [@media(max-height:450px)]:h-24 [@media(max-height:360px)]:w-20 [@media(max-height:360px)]:h-20 rounded-full border-2 border-[#c89643]/60 bg-gradient-to-b from-[#211638]/85 to-[#0f0a1d]/90 backdrop-blur-md opacity-95 shadow-[inset_0_2px_10px_rgba(0,0,0,0.65),0_10px_24px_rgba(0,0,0,0.58)]"
        style={{ left: '50%', top: '50%' }}
      >
        <JoystickCompassArt />
        <div
          ref={knobRef}
          className="absolute left-1/2 top-1/2 -ml-6 -mt-6 w-12 h-12 max-[380px]:-ml-5 max-[380px]:-mt-5 max-[380px]:w-10 max-[380px]:h-10 [@media(max-height:360px)]:-ml-4 [@media(max-height:360px)]:-mt-4 [@media(max-height:360px)]:w-8 [@media(max-height:360px)]:h-8 rounded-full bg-gradient-to-b from-[#f6da92] via-[#d39c3c] to-[#9b661a] border-2 border-[#fef3c7]/90 shadow-[inset_0_2px_2px_rgba(255,253,240,0.85),0_4px_12px_rgba(0,0,0,0.62)] flex items-center justify-center"
        >
          <span className="w-4 h-4 rounded-full bg-gradient-to-b from-[#6e420c]/30 to-[#3d2305]/50 border border-[#fef3c7]/55" />
        </div>
      </div>
    </div>
  )
}

function HoldButton({
  touch,
  name,
  title,
  ariaLabel,
  className = '',
  children,
}: {
  touch: RefObject<TouchState>
  name: string
  title?: string
  ariaLabel?: string
  className?: string
  children?: ReactNode
}) {
  const pointerId = useRef<number | null>(null)
  useEffect(
    () => () => {
      touch.current.held[name] = false
    },
    [touch, name],
  )
  const release = (e: ReactPointerEvent<HTMLButtonElement>): void => {
    if (e.pointerId !== pointerId.current) {
      return
    }
    pointerId.current = null
    touch.current.held[name] = false
    showPressed(e.currentTarget, false)
  }
  return (
    <button
      type="button"
      title={title}
      aria-label={ariaLabel}
      className={`touch-none select-none pointer-events-auto cursor-pointer disabled:cursor-not-allowed opacity-95 ${className}`}
      style={{ WebkitTouchCallout: 'none' }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.stopPropagation()
        pointerId.current = e.pointerId
        trySetPointerCapture(e.currentTarget, e.pointerId)
        touch.current.held[name] = true
        touch.current.taps[name] = (touch.current.taps[name] ?? 0) + 1
        showPressed(e.currentTarget, true)
        haptics.trigger(name === 'ping' ? 'bell' : 'tap')
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      {children}
    </button>
  )
}

function TapButton({
  touch,
  name,
  title,
  ariaLabel,
  className = '',
  children,
}: {
  touch: RefObject<TouchState>
  name: string
  title?: string
  ariaLabel?: string
  className?: string
  children?: ReactNode
}) {
  const unpress = (e: ReactPointerEvent<HTMLButtonElement>): void => {
    showPressed(e.currentTarget, false)
  }
  return (
    <button
      type="button"
      title={title}
      aria-label={ariaLabel}
      className={`touch-none select-none pointer-events-auto cursor-pointer disabled:cursor-not-allowed opacity-95 ${className}`}
      style={{ WebkitTouchCallout: 'none' }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.stopPropagation()
        trySetPointerCapture(e.currentTarget, e.pointerId)
        touch.current.taps[name] = (touch.current.taps[name] ?? 0) + 1
        showPressed(e.currentTarget, true)
        haptics.trigger(name === 'dash' ? 'dash' : 'tap')
      }}
      onPointerUp={unpress}
      onPointerCancel={unpress}
      onLostPointerCapture={unpress}
    >
      {children}
    </button>
  )
}

type ActionTone = 'idle' | 'gold' | 'teal' | 'rose' | 'violet' | 'emerald'

const ACTION_TONE_CLASSES: Record<ActionTone, string> = {
  emerald:
    'border-[#6ee7d8] bg-gradient-to-b from-[#166057] to-[#0b3330] text-[#ffffff] shadow-[inset_0_1px_0_rgba(209,250,229,0.45),0_0_22px_rgba(74,212,196,0.5),0_8px_22px_rgba(0,0,0,0.62)] ring-2 ring-[#4ad4c4]/45',
  violet:
    'border-[#d8b4fe] bg-gradient-to-b from-[#4f2480] to-[#291247] text-[#ffffff] shadow-[inset_0_1px_0_rgba(243,232,255,0.35),0_0_20px_rgba(180,135,245,0.5),0_8px_22px_rgba(0,0,0,0.62)] ring-2 ring-[#b487f5]/45',
  teal: 'border-[#5eead4] bg-gradient-to-b from-[#14535c] to-[#0b2e35] text-[#ffffff] shadow-[inset_0_1px_0_rgba(204,251,241,0.35),0_0_18px_rgba(74,212,196,0.42),0_8px_22px_rgba(0,0,0,0.62)]',
  rose: 'border-[#fda4af] bg-gradient-to-b from-[#6e1a36] to-[#3d0e20] text-[#ffffff] shadow-[inset_0_1px_0_rgba(255,228,230,0.35),0_0_18px_rgba(224,108,134,0.42),0_8px_22px_rgba(0,0,0,0.62)]',
  gold: 'border-[#fef9c3] bg-gradient-to-b from-[#fae7a8] via-[#ecc662] to-[#d6a43a] text-[#140a02] shadow-[inset_0_2px_0_rgba(255,253,240,0.85),0_0_24px_rgba(230,176,76,0.58),0_8px_22px_rgba(0,0,0,0.62)] ring-2 ring-[#f6da92]/60',
  idle: 'border-[#d4a24c]/70 bg-gradient-to-b from-[#2c1f48] to-[#171029] text-[#fff8ea] shadow-[inset_0_1px_0_rgba(246,218,146,0.26),0_8px_20px_rgba(0,0,0,0.55)]',
}

function getBellButtonClass(keepsakeNeedsPing: boolean, bellReady: boolean): string {
  if (keepsakeNeedsPing && bellReady) {
    return 'border-[#fef3c7] bg-gradient-to-b from-[#166664] to-[#0b383b] text-[#ffffff] shadow-[0_0_24px_rgba(74,212,196,0.68),0_6px_18px_rgba(0,0,0,0.6)] ring-2 ring-[#f6da92]/80 animate-pulse'
  }
  if (bellReady) {
    return 'border-[#5eead4]/75 bg-gradient-to-b from-[#14474f] to-[#0b282e] text-[#f0fdfa] shadow-[inset_0_1px_0_rgba(153,246,228,0.3),0_6px_18px_rgba(0,0,0,0.58)]'
  }
  return 'border-[#c89643]/35 bg-[#181229]/90 text-[#c2b8d6]'
}

function renderActionIcon(actionLabel: string): ReactNode {
  if (actionLabel === 'Bless') {
    return <HearthBlessIcon size={18} className="block shrink-0" />
  }
  if (actionLabel === 'Calm') {
    return <PoltergeistIcon size={18} className="block shrink-0" />
  }
  if (actionLabel === 'Bell') {
    return <SpectralBellIcon size={18} className="block shrink-0" />
  }
  return <SparkleActIcon size={17} className="block shrink-0" />
}

export function InnTouchControls({
  touchRef,
  bellReady,
  dashReady,
  actionLabel = 'Act',
  actionTone = 'idle',
  keepsakeNeedsPing = false,
}: {
  touchRef: RefObject<TouchState>
  bellReady: boolean
  dashReady: boolean
  actionLabel?: string
  actionTone?: ActionTone
  keepsakeNeedsPing?: boolean
}) {
  const actStyle = ACTION_TONE_CLASSES[actionTone]

  return (
    <div className="absolute inset-0 z-30 pointer-events-none select-none">
      {/* Left-thumb Floating Stick: strictly inset >= 32px, responsive height on narrow outer & short landscape screens */}
      <FloatingStick
        touch={touchRef}
        radius={getConfig('stickRadiusPx')}
        axis="xy"
        className="left-8 bottom-8 w-[calc(46%-32px)] max-w-[204px] min-w-[96px] h-[34%] max-h-[176px] min-h-[104px] [@media(max-height:450px)]:h-[44%] [@media(max-height:450px)]:min-h-[92px] [@media(max-height:450px)]:max-h-[136px]"
        style={{
          bottom: 'max(24px, calc(16px + env(safe-area-inset-bottom, 0px)))',
          marginLeft: 'env(safe-area-inset-left, 0px)',
        }}
      />

      {/* Right-thumb Ergonomic Arc: compact 2-over-1 cluster on narrow portrait/outer screens (<500px), inline row on wider/landscape */}
      <div
        className="absolute right-8 flex flex-col min-[500px]:flex-row items-end gap-2 min-[500px]:gap-2.5 sm:gap-3"
        style={{
          bottom: 'max(24px, calc(16px + env(safe-area-inset-bottom, 0px)))',
          marginRight: 'env(safe-area-inset-right, 0px)',
        }}
      >
        <div className="flex items-end gap-2 min-[500px]:gap-2.5 sm:gap-3">
          <TapButton
            touch={touchRef}
            name="dash"
            ariaLabel="Dash"
            title={dashReady ? 'Dash forward and cleanse Ectoplasm puddles' : 'Dash recharging'}
            className={`transition-transform duration-100 backdrop-blur-md min-w-[48px] min-h-[48px] w-[48px] h-[48px] min-[380px]:w-[54px] min-[380px]:h-[54px] sm:w-16 sm:h-16 [@media(max-height:360px)]:w-12 [@media(max-height:360px)]:h-12 rounded-full border-2 ring-1 ring-inset ring-[#f3d189]/25 ${
              dashReady
                ? 'border-[#f08aa3]/80 bg-gradient-to-b from-[#541932] to-[#2e0d1e] text-[#fff2f5] shadow-[inset_0_1px_0_rgba(253,164,175,0.32),0_6px_18px_rgba(0,0,0,0.58)]'
                : 'border-[#c89643]/35 bg-[#181229]/90 text-[#c2b8d6]'
            } shrink-0 flex flex-col items-center justify-center gap-1`}
          >
            <DashWindIcon size={15} className="block shrink-0" />
            <span
              className="mb-display-text text-[8px] min-[380px]:text-[8.5px] font-bold uppercase tracking-[0.05em]"
              style={{ fontFamily: THEME.displayFont }}
            >
              Dash
            </span>
          </TapButton>
          <HoldButton
            touch={touchRef}
            name="ping"
            ariaLabel="Ring Spectral Bell"
            title={
              bellReady
                ? 'Ring Spectral Bell to soothe guests, clear puddles, and reveal keepsakes'
                : 'Spectral Bell recharging'
            }
            className={`transition-transform duration-100 backdrop-blur-md min-w-[48px] min-h-[48px] w-[48px] h-[48px] min-[380px]:w-[54px] min-[380px]:h-[54px] sm:w-16 sm:h-16 [@media(max-height:360px)]:w-12 [@media(max-height:360px)]:h-12 rounded-full border-2 ring-1 ring-inset ring-[#f3d189]/25 ${getBellButtonClass(keepsakeNeedsPing, bellReady)} shrink-0 flex flex-col items-center justify-center gap-1`}
          >
            <SpectralBellIcon size={15} className="block shrink-0" />
            <span
              className="mb-display-text text-[8px] min-[380px]:text-[8.5px] font-bold uppercase tracking-[0.05em]"
              style={{ fontFamily: THEME.displayFont }}
            >
              Bell
            </span>
          </HoldButton>
        </div>
        <TapButton
          touch={touchRef}
          name="act"
          ariaLabel={actionLabel}
          title={`Perform context action: ${actionLabel}`}
          className={`transition-colors duration-100 backdrop-blur-md min-w-[64px] min-h-[64px] w-[64px] h-[64px] min-[380px]:w-[72px] min-[380px]:h-[72px] sm:w-20 sm:h-20 [@media(max-height:360px)]:w-[60px] [@media(max-height:360px)]:h-[60px] rounded-full border-2 ring-1 ring-inset ring-[#fef3c7]/25 shrink-0 flex flex-col items-center justify-center gap-1 px-1 ${actStyle}`}
        >
          {renderActionIcon(actionLabel)}
          <span
            className={`mb-display-text whitespace-nowrap text-center font-bold uppercase tracking-[0.03em] ${
              actionLabel.length >= 7
                ? 'text-[8px] min-[380px]:text-[8.5px] sm:text-[9.5px]'
                : 'text-[9px] min-[380px]:text-[10px] sm:text-[10.5px]'
            }`}
            style={{ fontFamily: THEME.displayFont }}
          >
            {actionLabel}
          </span>
        </TapButton>
      </div>
    </div>
  )
}
