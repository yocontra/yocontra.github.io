import type { CSSProperties, PointerEvent as PE, RefObject } from 'react'
import { useCallback, useEffect, useRef } from 'react'
import {
  useTouchMode as sharedTouchMode,
  useTouchReset as sharedTouchReset,
} from '../../shared/input/touch.ts'
import { isCoarsePointer } from '../../shared/platform/device.ts'
import { getConfig } from '../config/rules.ts'
import { haptics } from '../platform/haptics.ts'
import { JoystickCompassArt } from './chrome/HudWidgets.tsx'
import { DISPLAY_FONT_STYLE } from './chrome/Tokens.tsx'
import {
  DashWindIcon,
  HearthBlessIcon,
  PoltergeistIcon,
  SparkleActIcon,
  SpectralBellIcon,
} from './icons/GameplayIcons.tsx'

export interface TouchState {
  stickX: number
  stickY: number
  stickActive: boolean
  tapTarget: [number, number] | null
  hoverTarget: [number, number] | null
  hoverOnInteractable: boolean
  tapSeq: number
  useJoystick: boolean
  held: Record<string, boolean>
  taps: Record<string, number>
  usingTouch: boolean
}

const ZERO = {
  stickX: 0,
  stickY: 0,
  stickActive: false,
  tapTarget: null as [number, number] | null,
  hoverTarget: null as [number, number] | null,
  hoverOnInteractable: false,
}
export const createTouchState = (usingTouch = isCoarsePointer()): TouchState => ({
  ...ZERO,
  tapSeq: 0,
  useJoystick: false,
  held: {},
  taps: {},
  usingTouch,
})
export const useTouchMode = (touch: RefObject<TouchState>): boolean =>
  sharedTouchMode(
    touch,
    useCallback(() => void Object.assign(touch.current, { ...ZERO, held: {}, taps: {} }), [touch]),
  )
export const useTouchReset = (
  touch: RefObject<TouchState>,
  resetKey?: string,
  showTouchControls?: boolean,
  isGameMenuOpen?: boolean,
): void =>
  sharedTouchReset(
    touch,
    useCallback((t: boolean) => createTouchState(t), []),
    { resetKey, showTouchControls, isGameMenuOpen },
  )

const NO_CALLOUT: CSSProperties = { WebkitTouchCallout: 'none' }
const PRESSED = { opacity: '1', transform: 'scale(0.9)', filter: 'brightness(1.14)' }
const RELEASED = { opacity: '', transform: '', filter: '' }
const SAFE_B = 'max(24px, calc(16px + env(safe-area-inset-bottom, 0px)))'
const STICK_AREA_CLS =
  'left-8 bottom-8 w-[calc(46%-32px)] max-w-[204px] min-w-[96px] h-[34%] max-h-[176px] min-h-[104px] [@media(max-height:450px)]:h-[44%] [@media(max-height:450px)]:min-h-[92px] [@media(max-height:450px)]:max-h-[136px] absolute touch-none select-none pointer-events-auto cursor-grab active:cursor-grabbing'
const STICK_BASE_CLS =
  'absolute -translate-x-1/2 -translate-y-1/2 w-28 h-28 max-[380px]:w-[88px] max-[380px]:h-[88px] [@media(max-height:450px)]:w-24 [@media(max-height:450px)]:h-24 [@media(max-height:360px)]:w-20 [@media(max-height:360px)]:h-20 rounded-full border-2 border-[#c89643]/60 bg-gradient-to-b from-[#211638]/85 to-[#0f0a1d]/90 backdrop-blur-md opacity-95 shadow-[inset_0_2px_10px_rgba(0,0,0,0.65),0_10px_24px_rgba(0,0,0,0.58)]'
const STICK_KNOB_CLS =
  'absolute left-1/2 top-1/2 -ml-6 -mt-6 w-12 h-12 max-[380px]:-ml-5 max-[380px]:-mt-5 max-[380px]:w-10 max-[380px]:h-10 [@media(max-height:360px)]:-ml-4 [@media(max-height:360px)]:-mt-4 [@media(max-height:360px)]:w-8 [@media(max-height:360px)]:h-8 rounded-full bg-gradient-to-b from-[#f6da92] via-[#d39c3c] to-[#9b661a] border-2 border-[#fef3c7]/90 shadow-[inset_0_2px_2px_rgba(255,253,240,0.85),0_4px_12px_rgba(0,0,0,0.62)] flex items-center justify-center'
const ROUND_BASE =
  'touch-none select-none pointer-events-auto cursor-pointer disabled:cursor-not-allowed opacity-95 backdrop-blur-md rounded-full border-2 ring-1 ring-inset shrink-0 flex flex-col items-center justify-center gap-1'
const SMALL_BTN_CLS = `transition-transform duration-100 ${ROUND_BASE} ring-[#f3d189]/25 min-w-[48px] min-h-[48px] w-[48px] h-[48px] min-[380px]:w-[54px] min-[380px]:h-[54px] sm:w-16 sm:h-16 [@media(max-height:360px)]:w-12 [@media(max-height:360px)]:h-12`
const ACT_BTN_CLS = `transition-colors duration-100 ${ROUND_BASE} ring-[#fef3c7]/25 min-w-[64px] min-h-[64px] w-[64px] h-[64px] min-[380px]:w-[72px] min-[380px]:h-[72px] sm:w-20 sm:h-20 [@media(max-height:360px)]:w-[60px] [@media(max-height:360px)]:h-[60px] px-1`
const HAPTIC_FOR: Record<string, 'bell' | 'dash'> = { ping: 'bell', dash: 'dash' }
const setCss = (el: HTMLElement | null, s: Partial<CSSStyleDeclaration>) =>
  el && Object.assign(el.style, s)
const relProps = <T,>(fn: (e: PE<T>) => void) => ({
  onContextMenu: (e: PE<T>) => e.preventDefault(),
  onPointerUp: fn,
  onPointerCancel: fn,
  onLostPointerCapture: fn,
})

function capturePtr(el: Element, id: number) {
  if (el.isConnected) {
    try {
      el.setPointerCapture(id)
    } catch {
      // Ignore pointer capture errors
    }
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
  const st = useRef({ id: null as number | null, ox: 0, oy: 0, r: radius, rim: false })
  const baseRef = useRef<HTMLDivElement>(null)
  const knobRef = useRef<HTMLDivElement>(null)
  const centerStick = () => {
    Object.assign(touch.current, ZERO)
    setCss(knobRef.current, { transform: 'translate(0px, 0px)' })
  }
  useEffect(() => () => void Object.assign(touch.current, ZERO), [touch])

  const release = (e: PE<HTMLDivElement>) => {
    if (e.pointerId === st.current.id) {
      st.current.id = null
      centerStick()
      setCss(baseRef.current, { left: '50%', top: '50%' })
    }
  }
  const onDown = (e: PE<HTMLDivElement>) => {
    e.stopPropagation()
    const s = st.current
    Object.assign(s, { id: e.pointerId, ox: e.clientX, oy: e.clientY, rim: false })
    capturePtr(e.currentTarget, e.pointerId)
    const rect = e.currentTarget.getBoundingClientRect()
    const bw = baseRef.current?.offsetWidth ?? 96
    const half = bw * 0.5
    s.r = Math.max(34, Math.min(radius, Math.round(bw * 0.48)))
    const cl = (v: number, lim: number) =>
      lim <= bw ? lim * 0.5 : Math.max(half, Math.min(lim - half, v))
    setCss(baseRef.current, {
      left: `${cl(e.clientX - rect.left, rect.width)}px`,
      top: `${cl(e.clientY - rect.top, rect.height)}px`,
    })
    centerStick()
    touch.current.stickActive = true
    haptics.trigger('stickGrab')
  }
  const onMove = (e: PE<HTMLDivElement>) => {
    const s = st.current
    if (e.pointerId !== s.id) {
      return
    }
    const [dx, dy] = [e.clientX - s.ox, axis === 'x' ? 0 : e.clientY - s.oy]
    const len = Math.hypot(dx, dy)
    const k = len > s.r ? s.r / len : 1
    touch.current.stickX = (dx * k) / s.r
    touch.current.stickY = (dy * k) / s.r
    if (len >= s.r * 0.94 && !s.rim) {
      s.rim = true
      haptics.trigger('stickEdge')
    } else if (len < s.r * 0.78) {
      s.rim = false
    }
    setCss(knobRef.current, { transform: `translate(${dx * k}px, ${dy * k}px)` })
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
      data-onboarding-target="move"
      className={`${STICK_AREA_CLS} ${className}`}
      style={{ ...NO_CALLOUT, ...style }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      {...relProps(release)}
    >
      <div ref={baseRef} className={STICK_BASE_CLS} style={{ left: '50%', top: '50%' }}>
        <JoystickCompassArt />
        <div ref={knobRef} className={STICK_KNOB_CLS}>
          <span className="w-4 h-4 rounded-full bg-gradient-to-b from-[#6e420c]/30 to-[#3d2305]/50 border border-[#fef3c7]/55" />
        </div>
      </div>
    </div>
  )
}

const BTN_ICONS: Record<string, typeof SparkleActIcon> = {
  dash: DashWindIcon,
  Bless: HearthBlessIcon,
  Calm: PoltergeistIcon,
  Bell: SpectralBellIcon,
}

function TouchBtn({
  t,
  name,
  tip,
  cls,
  label,
  disabled = false,
}: {
  t: RefObject<TouchState>
  name: string
  tip: string
  cls: string
  label: string
  disabled?: boolean
}) {
  // Capture the action on press. Moving away from a station while holding
  // Brew must never turn the same press into an automatic bell.
  const pid = useRef<number | null>(null)
  useEffect(() => {
    if (disabled && pid.current !== null) {
      pid.current = null
      if (name === 'act') {
        t.current.held.ping = false
      }
    }
  }, [disabled, name, t])
  useEffect(
    () => () => {
      if (pid.current !== null) {
        t.current.held.ping = false
      }
    },
    [t],
  )
  const release = (e: PE<HTMLButtonElement>) => {
    if (e.pointerId !== pid.current) {
      return
    }
    pid.current = null
    if (name === 'act') {
      t.current.held.ping = false
    }
    setCss(e.currentTarget, RELEASED)
  }
  const onDown = (e: PE<HTMLButtonElement>) => {
    e.stopPropagation()
    if (disabled || pid.current !== null) {
      return
    }
    pid.current = e.pointerId
    const action = label === 'Bell' ? 'ping' : name
    if (action === 'ping') {
      t.current.held.ping = true
    }
    capturePtr(e.currentTarget, e.pointerId)
    t.current.taps[action] = (t.current.taps[action] ?? 0) + 1
    setCss(e.currentTarget, PRESSED)
    haptics.trigger(HAPTIC_FOR[action] ?? 'tap')
  }

  const Icon = BTN_ICONS[name] ?? BTN_ICONS[label] ?? SparkleActIcon
  let iconSize = 15
  if (name === 'act') {
    iconSize = label in BTN_ICONS ? 18 : 17
  }
  const actSz =
    label.length >= 7
      ? 'text-[8px] min-[380px]:text-[8.5px] sm:text-[9.5px]'
      : 'text-[9px] min-[380px]:text-[10px] sm:text-[10.5px]'

  return (
    <button
      type="button"
      title={tip}
      aria-label={label}
      disabled={disabled}
      data-onboarding-target={name}
      className={cls}
      style={NO_CALLOUT}
      onPointerDown={onDown}
      {...relProps(release)}
    >
      <Icon size={iconSize} className="block shrink-0" />
      <span
        className={
          name === 'act'
            ? `mb-display-text whitespace-nowrap text-center font-bold uppercase tracking-[0.03em] ${actSz}`
            : 'mb-display-text text-[8px] min-[380px]:text-[8.5px] font-bold uppercase tracking-[0.05em]'
        }
        style={DISPLAY_FONT_STYLE}
      >
        {label}
      </span>
    </button>
  )
}

type ActionTone = 'idle' | 'gold' | 'teal' | 'rose' | 'violet' | 'emerald'
const ACTION_TONES: Record<ActionTone, string> = {
  emerald:
    'border-[#6ee7d8] bg-gradient-to-b from-[#166057] to-[#0b3330] text-[#ffffff] shadow-[inset_0_1px_0_rgba(209,250,229,0.45),0_0_22px_rgba(74,212,196,0.5),0_8px_22px_rgba(0,0,0,0.62)] ring-2 ring-[#4ad4c4]/45',
  violet:
    'border-[#d8b4fe] bg-gradient-to-b from-[#4f2480] to-[#291247] text-[#ffffff] shadow-[inset_0_1px_0_rgba(243,232,255,0.35),0_0_20px_rgba(180,135,245,0.5),0_8px_22px_rgba(0,0,0,0.62)] ring-2 ring-[#b487f5]/45',
  teal: 'border-[#5eead4] bg-gradient-to-b from-[#14535c] to-[#0b2e35] text-[#ffffff] shadow-[inset_0_1px_0_rgba(204,251,241,0.35),0_0_18px_rgba(74,212,196,0.42),0_8px_22px_rgba(0,0,0,0.62)]',
  rose: 'border-[#fda4af] bg-gradient-to-b from-[#6e1a36] to-[#3d0e20] text-[#ffffff] shadow-[inset_0_1px_0_rgba(255,228,230,0.35),0_0_18px_rgba(224,108,134,0.42),0_8px_22px_rgba(0,0,0,0.62)]',
  gold: 'border-[#fef9c3] bg-gradient-to-b from-[#fae7a8] via-[#ecc662] to-[#d6a43a] text-[#140a02] shadow-[inset_0_2px_0_rgba(255,253,240,0.85),0_0_24px_rgba(230,176,76,0.58),0_8px_22px_rgba(0,0,0,0.62)] ring-2 ring-[#f6da92]/60',
  idle: 'border-[#d4a24c]/70 bg-gradient-to-b from-[#2c1f48] to-[#171029] text-[#fff8ea] shadow-[inset_0_1px_0_rgba(246,218,146,0.26),0_8px_20px_rgba(0,0,0,0.55)]',
}
const OFF_CLS = 'border-[#c89643]/35 bg-[#181229]/90 text-[#c2b8d6]'
const DASH_ON =
  'border-[#f08aa3]/80 bg-gradient-to-b from-[#541932] to-[#2e0d1e] text-[#fff2f5] shadow-[inset_0_1px_0_rgba(253,164,175,0.32),0_6px_18px_rgba(0,0,0,0.58)]'
const BELL_URGENT =
  'border-[#fef3c7] bg-gradient-to-b from-[#166664] to-[#0b383b] text-[#ffffff] shadow-[0_0_24px_rgba(74,212,196,0.68),0_6px_18px_rgba(0,0,0,0.6)] ring-2 ring-[#f6da92]/80 animate-pulse'

export function InnTouchControls({
  touchRef: t,
  useJoystick = false,
  bellReady,
  bellNeeded = false,
  ringStep = false,
  dashReady,
  actionLabel = 'Act',
  actionTone = 'idle',
  keepsakeNeedsPing = false,
}: {
  touchRef: RefObject<TouchState>
  useJoystick?: boolean
  bellReady: boolean
  bellNeeded?: boolean
  ringStep?: boolean
  dashReady: boolean
  actionLabel?: string
  actionTone?: ActionTone
  keepsakeNeedsPing?: boolean
}) {
  const bellUsable = bellReady && (bellNeeded || ringStep)
  const actDisabled = actionLabel === 'Bell' && !bellUsable
  let actionClass = ACTION_TONES[actionTone]
  if (actionLabel === 'Bell') {
    if (!bellUsable) {
      actionClass = `${OFF_CLS} opacity-50`
    } else if (keepsakeNeedsPing) {
      actionClass = BELL_URGENT
    }
  }
  let bellTip = 'Nothing needs the Spectral Bell right now'
  if (!bellReady) {
    bellTip = 'Spectral Bell recharging'
  } else if (bellNeeded || ringStep) {
    bellTip = 'Ring Spectral Bell to soothe guests, clear puddles, and reveal keepsakes'
  }
  return (
    <div className="absolute inset-0 z-30 pointer-events-none select-none">
      {useJoystick ? (
        <FloatingStick
          touch={t}
          radius={getConfig('stickRadiusPx')}
          axis="xy"
          style={{ bottom: SAFE_B, marginLeft: 'env(safe-area-inset-left, 0px)' }}
        />
      ) : null}
      <div
        className="absolute right-8 flex items-end gap-2 min-[500px]:gap-2.5 sm:gap-3"
        style={{ bottom: SAFE_B, marginRight: 'env(safe-area-inset-right, 0px)' }}
      >
        <TouchBtn
          t={t}
          name="dash"
          tip={dashReady ? 'Dash forward and cleanse Ectoplasm puddles' : 'Dash recharging'}
          cls={`${SMALL_BTN_CLS} ${dashReady ? DASH_ON : OFF_CLS}`}
          label="Dash"
        />
        <TouchBtn
          t={t}
          name="act"
          tip={actionLabel === 'Bell' ? bellTip : `Perform context action: ${actionLabel}`}
          cls={`${ACT_BTN_CLS} ${actionClass}`}
          label={actionLabel}
          disabled={actDisabled}
        />
      </div>
    </div>
  )
}
