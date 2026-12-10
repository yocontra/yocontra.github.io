import { THEME } from '../config/theme.ts'
import type { MoonbellOnboardingMeta } from '../platform/onboarding.ts'
import { CheckSealIcon } from './icons/UpgradeRelicIcons.tsx'

const ONBOARDING_STEPS = [1, 2, 3, 4, 5] as const
const DISPLAY_FONT_STYLE = { fontFamily: THEME.displayFont }

function getPipClass(pip: number, current: number): string {
  if (pip < current) {
    return 'w-1.5 bg-[#4ad4c4]'
  }
  return pip === current ? 'w-3.5 bg-[#f6da92]' : 'w-1.5 bg-[#d4a24c]/25'
}

/**
 * Non-blocking auto-advancing Victorian onboarding coach card and natural-completion toast.
 * Outer wrappers stay pointer-events-none so canvas/touch input is never obstructed.
 */
export function OnboardingCoach({
  onboardingMeta,
  onboardingDoneToast,
  onSkip,
}: {
  readonly onboardingMeta: MoonbellOnboardingMeta | null
  readonly onboardingDoneToast: boolean
  readonly onSkip: () => void
}) {
  return (
    <>
      {onboardingMeta ? (
        <div className="pointer-events-none absolute inset-x-2.5 top-[calc(max(6px,var(--game-safe-top,env(safe-area-inset-top,0px)))+92px)] min-[480px]:top-[calc(max(6px,var(--game-safe-top,env(safe-area-inset-top,0px)))+52px)] z-20 flex justify-center">
          <div
            className="pointer-events-auto relative w-full max-w-[388px] rounded-[12px] border border-[#d4a24c]/70 bg-gradient-to-b from-[#1a122c]/95 to-[#0f0a1b]/95 backdrop-blur-xl px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(246,218,146,0.22),0_12px_30px_rgba(0,0,0,0.65)] flex items-start justify-between gap-2.5"
            role="status"
            aria-live="polite"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 leading-none">
                <span
                  className="text-[10px] font-bold uppercase tracking-[0.1em] leading-none text-[#d4a24c]"
                  style={DISPLAY_FONT_STYLE}
                >
                  Step {onboardingMeta.index}/5
                </span>
                <div className="flex items-center gap-1" aria-hidden="true">
                  {ONBOARDING_STEPS.map((pip) => (
                    <span
                      key={pip}
                      className={`h-1.5 rounded-[2px] transition-all ${getPipClass(pip, onboardingMeta.index)}`}
                    />
                  ))}
                </div>
              </div>
              <div
                className="text-[12.5px] sm:text-[13px] font-bold text-[#f6da92] leading-tight mt-1"
                style={DISPLAY_FONT_STYLE}
              >
                {onboardingMeta.title}
              </div>
              <div className="text-[11.5px] sm:text-[12px] text-[#ded6eb] leading-snug mt-0.5">
                {onboardingMeta.body}
              </div>
            </div>
            <button
              type="button"
              onClick={onSkip}
              title="Skip the onboarding guide"
              style={DISPLAY_FONT_STYLE}
              className="mb-btn-muted shrink-0 h-[28px] px-2.5 rounded-[7px] border border-[#d4a24c]/45 hover:border-[#f6da92]/75 text-[10.5px] font-bold uppercase tracking-[0.06em] flex items-center justify-center whitespace-nowrap cursor-pointer disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6da92]"
            >
              <span className="mb-display-text">Skip</span>
            </button>
          </div>
        </div>
      ) : null}

      {onboardingDoneToast ? (
        <div className="pointer-events-none absolute inset-x-2.5 top-[calc(max(6px,var(--game-safe-top,env(safe-area-inset-top,0px)))+92px)] min-[480px]:top-[calc(max(6px,var(--game-safe-top,env(safe-area-inset-top,0px)))+52px)] z-20 flex justify-center">
          <div
            className="px-4 py-2 rounded-[10px] border border-[#5eead4]/80 bg-gradient-to-b from-[#14535c]/95 to-[#0a2a2e]/95 text-[#f0fdfa] font-bold text-[12px] sm:text-[12.5px] leading-tight shadow-[inset_0_1px_0_rgba(204,251,241,0.28),0_10px_28px_rgba(0,0,0,0.65)] backdrop-blur-xl flex items-center justify-center gap-2 text-center max-w-[92vw]"
            style={DISPLAY_FONT_STYLE}
            role="status"
            aria-live="polite"
          >
            <CheckSealIcon size={15} className="block shrink-0" />
            <span className="mb-display-text">
              You&apos;re Ready — Keep the Manor Calm Until Dawn!
            </span>
          </div>
        </div>
      ) : null}
    </>
  )
}
