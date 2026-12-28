import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type {
  MoonbellOnboardingMeta,
  MoonbellOnboardingPointer,
  MoonbellOnboardingTone,
} from '../platform/onboarding.ts'
import { DISPLAY_FONT_STYLE, Dt } from './chrome/Tokens.tsx'
import { CheckSealIcon } from './icons/GameplayIcons.tsx'

const OB_STEPS = [1, 2, 3, 4] as const

const TONE_THEME: Record<
  MoonbellOnboardingTone,
  { bg: string; border: string; text: string; arrow: string; dot: string }
> = {
  gold: {
    bg: 'linear-gradient(180deg, #fae8ad 0%, #d6a43a 100%)',
    border: '#fff2c2',
    text: '#140a02',
    arrow: '#d6a43a',
    dot: 'bg-[#f6da92]',
  },
  emerald: {
    bg: 'linear-gradient(180deg, #1d8a74 0%, #0d453b 100%)',
    border: '#7ee6cc',
    text: '#f8fffd',
    arrow: '#0d453b',
    dot: 'bg-[#4ad4c4]',
  },
  rose: {
    bg: 'linear-gradient(180deg, #c22854 0%, #6e1633 100%)',
    border: '#fda4af',
    text: '#fff2f5',
    arrow: '#6e1633',
    dot: 'bg-[#f47292]',
  },
  teal: {
    bg: 'linear-gradient(180deg, #167c80 0%, #0b3d42 100%)',
    border: '#5eead4',
    text: '#f0fdfa',
    arrow: '#0b3d42',
    dot: 'bg-[#5eead4]',
  },
}

const getDotClass = (pip: number, cur: number, tone: MoonbellOnboardingTone) => {
  if (pip < cur) {
    return 'w-1.5 bg-[#4ad4c4]'
  }
  return pip === cur ? `w-4 ${TONE_THEME[tone].dot}` : 'w-1.5 bg-[#d4a24c]/30'
}

const RIBBON_SLOT_CLS =
  'pointer-events-none absolute inset-x-2.5 top-[calc(max(6px,var(--game-safe-top,env(safe-area-inset-top,0px)))+48px)] z-20 flex justify-center'

const DONE_CLS =
  'px-3.5 py-1.5 rounded-full border border-[#5eead4]/80 bg-gradient-to-b from-[#14535c]/95 to-[#0a2a2e]/95 text-[#f0fdfa] font-bold text-[11.5px] sm:text-[12px] leading-tight shadow-[inset_0_1px_0_rgba(204,251,241,0.28),0_10px_24px_rgba(0,0,0,0.65)] flex items-center justify-center gap-1.5 whitespace-nowrap'

function OnboardingProgressRibbon({
  meta,
  onSkip,
}: {
  meta: MoonbellOnboardingMeta
  onSkip: () => void
}) {
  return (
    <div className={RIBBON_SLOT_CLS}>
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto inline-flex items-center gap-2 h-[30px] pl-2.5 pr-1.5 rounded-full bg-gradient-to-b from-[#1a122c]/95 to-[#0f0a1b]/95 border border-[#d4a24c]/65 shadow-[inset_0_1px_0_rgba(246,218,146,0.22),0_10px_24px_rgba(0,0,0,0.62)] max-w-full"
      >
        <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
          {OB_STEPS.map((pip) => (
            <span
              key={pip}
              className={`h-1.5 rounded-full transition-all ${getDotClass(pip, meta.index, meta.tone)}`}
            />
          ))}
        </div>
        <span
          className="text-[11px] sm:text-[11.5px] font-bold text-[#f7ecd0] tracking-[0.04em] whitespace-nowrap truncate leading-none"
          style={DISPLAY_FONT_STYLE}
        >
          {meta.tag}
        </span>
        <button
          type="button"
          onClick={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            onSkip()
          }}
          title="Skip interactive walkthrough"
          style={DISPLAY_FONT_STYLE}
          className="cursor-pointer shrink-0 min-w-[44px] min-h-[44px] -my-[10px] px-2 flex items-center justify-center"
        >
          <span className="h-[22px] px-2 rounded-full bg-[#24183b] hover:bg-[#332252] border border-[#d4a24c]/45 hover:border-[#f6da92]/80 text-[10px] font-bold uppercase tracking-[0.05em] text-[#cbbca0] hover:text-[#fff7e2] leading-none flex items-center justify-center transition-colors">
            <Dt>Skip</Dt>
          </span>
        </button>
      </div>
    </div>
  )
}

interface AnchorRect {
  readonly boxLeft: number
  readonly arrowOffset: number
  readonly bottom: number
}

function measureTargetAnchor(container: HTMLElement, targetId: string): AnchorRect | null {
  const target = container.querySelector(`[data-onboarding-target="${targetId}"]`)
  if (!(target instanceof HTMLElement)) {
    return null
  }
  const cRect = container.getBoundingClientRect()
  const tRect = target.getBoundingClientRect()
  if (cRect.width <= 0 || tRect.width <= 0 || tRect.height <= 0) {
    return null
  }
  const centerX = tRect.left - cRect.left + tRect.width * 0.5
  const pill = container.querySelector('[data-coach-pill]')
  const pillHalf = pill instanceof HTMLElement ? pill.offsetWidth * 0.5 : 74
  const reach = pillHalf - 22
  const clampedCenter = Math.max(pillHalf + 8, Math.min(cRect.width - pillHalf - 8, centerX))
  const bar =
    targetId === 'act' ? container.querySelector('[data-desktop-action-bar="true"]') : null
  const topEdge = bar instanceof HTMLElement ? bar.getBoundingClientRect().top : tRect.top
  return {
    boxLeft: clampedCenter,
    arrowOffset: Math.max(-reach, Math.min(reach, centerX - clampedCenter)),
    bottom: Math.max(16, cRect.bottom - topEdge + 10),
  }
}

function AnchoredCoachPointer({ pointer }: { pointer: MoonbellOnboardingPointer }) {
  const markerRef = useRef<HTMLDivElement>(null)
  const [rect, setRect] = useState<AnchorRect | null>(null)

  const refresh = useCallback(() => {
    const container = markerRef.current?.parentElement
    if (!container) {
      return
    }
    setRect(measureTargetAnchor(container, pointer.targetId))
  }, [pointer.targetId])

  useLayoutEffect(() => {
    refresh()
    const raf = globalThis.requestAnimationFrame(refresh)
    const settle = globalThis.setTimeout(refresh, 160)
    return () => {
      globalThis.cancelAnimationFrame(raf)
      globalThis.clearTimeout(settle)
    }
  }, [refresh])

  useEffect(() => {
    const container = markerRef.current?.parentElement
    if (!container) {
      return
    }
    const timers: ReturnType<typeof setTimeout>[] = []
    const onViewportChange = () => {
      refresh()
      for (const timer of timers.splice(0)) {
        globalThis.clearTimeout(timer)
      }
      timers.push(globalThis.setTimeout(refresh, 180))
      timers.push(globalThis.setTimeout(refresh, 450))
    }
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => refresh())
    observer?.observe(container)
    globalThis.addEventListener('resize', onViewportChange)
    globalThis.addEventListener('orientationchange', onViewportChange)
    globalThis.visualViewport?.addEventListener('resize', onViewportChange)
    return () => {
      observer?.disconnect()
      for (const timer of timers.splice(0)) {
        globalThis.clearTimeout(timer)
      }
      globalThis.removeEventListener('resize', onViewportChange)
      globalThis.removeEventListener('orientationchange', onViewportChange)
      globalThis.visualViewport?.removeEventListener('resize', onViewportChange)
    }
  }, [refresh])

  const theme = TONE_THEME[pointer.tone]

  return (
    <div ref={markerRef} className="pointer-events-none absolute inset-0 z-30">
      {rect ? (
        <div
          className="absolute -translate-x-1/2 pointer-events-none"
          style={{ left: `${rect.boxLeft}px`, bottom: `${rect.bottom}px` }}
        >
          <div
            className="mb-coach-bob relative flex flex-col items-center"
            style={{ filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.55))' }}
          >
            <div
              data-coach-pill
              className="px-3 py-1.5 rounded-[12px] border-2 flex items-center gap-1.5 whitespace-nowrap"
              style={{
                backgroundImage: theme.bg,
                borderColor: theme.border,
                color: theme.text,
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22)',
              }}
            >
              <span
                className="text-[10.5px] sm:text-[11px] font-black tracking-[0.05em] uppercase leading-none"
                style={DISPLAY_FONT_STYLE}
              >
                {pointer.label}
              </span>
              {pointer.hotkey ? (
                <span className="px-1.5 py-[2px] rounded-[5px] bg-black/75 border border-white/30 text-[9px] font-black text-[#fff7e2] leading-none">
                  {pointer.hotkey}
                </span>
              ) : null}
            </div>
            <svg
              width="18"
              height="10"
              viewBox="0 0 18 10"
              aria-hidden="true"
              className="-mt-[2px] block shrink-0"
              style={{ transform: `translateX(${rect.arrowOffset}px)` }}
            >
              <path d="M1 0 L9 8.5 L17 0 Z" fill={theme.arrow} />
              <path
                d="M1.5 0.5 L9 8.5 L16.5 0.5"
                fill="none"
                stroke={theme.border}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** Compact interactive walkthrough ribbon + bouncing control pointer for Moonbell Manor. */
export function MoonbellOnboardingCoach({
  meta,
  doneToast,
  onSkip,
}: {
  meta: MoonbellOnboardingMeta | null
  doneToast: boolean
  onSkip: () => void
}) {
  if (doneToast) {
    return (
      <div className={RIBBON_SLOT_CLS}>
        <div className={DONE_CLS} style={DISPLAY_FONT_STYLE} role="status" aria-live="polite">
          <CheckSealIcon size={14} className="block shrink-0" />
          <Dt>Manor Ready — Keep the Spirits Calm!</Dt>
        </div>
      </div>
    )
  }
  if (!meta) {
    return null
  }
  return (
    <>
      <OnboardingProgressRibbon meta={meta} onSkip={onSkip} />
      <AnchoredCoachPointer pointer={meta.pointer} />
    </>
  )
}
