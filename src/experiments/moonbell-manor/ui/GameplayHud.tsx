import type { RefObject } from 'react'
import { THEME } from '../config/theme.ts'
import type { MoonbellOnboardingMeta } from '../platform/onboarding.ts'
import type { ContextActionTone, HudTelemetry } from '../types.ts'
import {
  GameHudHarmonyMeter,
  GameHudMidnightClock,
  GameHudNightPlaque,
  GameHudStreakBadge,
  GameHudTrayPlatter,
} from './chrome/HudWidgets.tsx'
import { GameBannerRibbon, GameplayAtmosphereFrame, VICTORIAN_KBD_CAP } from './chrome/Tokens.tsx'
import { SurgeEventIcon } from './icons/GameplayIcons.tsx'
import { MenuBarsIcon } from './icons/UiChromeIcons.tsx'
import { OnboardingCoach } from './OnboardingCoach.tsx'
import { InnTouchControls, type TouchState } from './TouchControls.tsx'

const DISPLAY_FONT_STYLE = { fontFamily: THEME.displayFont }

const PROMPT_TONE_CLASS: Record<ContextActionTone, string> = {
  emerald: 'bg-gradient-to-b from-[#114540] to-[#0a2624] border-[#5eead4]/75 text-[#f0fdfa]',
  violet: 'bg-gradient-to-b from-[#3b195e] to-[#1f0d33] border-[#d8b4fe]/75 text-[#faf5ff]',
  gold: 'bg-gradient-to-b from-[#472911] to-[#261508] border-[#f6da92]/80 text-[#fff8ea]',
  teal: 'bg-gradient-to-b from-[#114047] to-[#0a2429] border-[#5eead4]/75 text-[#f0fdfa]',
  rose: 'bg-gradient-to-b from-[#4d1429] to-[#290a16] border-[#f08aa3]/75 text-[#fff2f5]',
  idle: 'bg-gradient-to-b from-[#281c42] to-[#140e24] border-[#d4a24c]/60 text-[#fff8ea]',
}

const KEYCAP_HINTS: readonly [string, string][] = [
  ['WASD', 'Move'],
  ['Space', 'Act'],
  ['F', 'Bell'],
  ['Shift', 'Dash'],
]

export interface GameplayHudProps {
  readonly level: number
  readonly moonCycle: number
  readonly roomName: string
  readonly score: number
  readonly shiftTotalDuration: number
  readonly hud: HudTelemetry
  readonly isOverlayPaused: boolean
  readonly showTouchControls: boolean
  readonly touchRef: RefObject<TouchState>
  readonly launchBadge: string | null
  readonly onboardingMeta: MoonbellOnboardingMeta | null
  readonly onboardingDoneToast: boolean
  readonly onSkipOnboarding: () => void
  readonly onToggleMenu: () => void
}

/** Active gameplay HUD bar, streak/event ribbons, onboarding coach, keycaps, and touch controls. */
export function GameplayHud({
  level,
  moonCycle,
  roomName,
  score,
  shiftTotalDuration,
  hud,
  isOverlayPaused,
  showTouchControls,
  touchRef,
  launchBadge,
  onboardingMeta,
  onboardingDoneToast,
  onSkipOnboarding,
  onToggleMenu,
}: GameplayHudProps) {
  const onboardingVisible = Boolean(onboardingMeta) || onboardingDoneToast

  return (
    <>
      <header
        className="absolute top-0 inset-x-0 w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1.5 bg-gradient-to-b from-[#1a122c]/95 to-[#0f0a1b]/92 backdrop-blur-xl border-b border-[#c89643]/40 shadow-[0_6px_24px_rgba(0,0,0,0.55)] z-20"
        style={{
          paddingTop: 'max(6px, var(--game-safe-top, env(safe-area-inset-top, 0px)))',
          paddingBottom: '6px',
          paddingLeft: 'max(10px, var(--game-safe-left, env(safe-area-inset-left, 0px)))',
          paddingRight: 'max(10px, var(--game-safe-right, env(safe-area-inset-right, 0px)))',
        }}
      >
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
          <GameHudNightPlaque
            shift={level}
            moonCycle={moonCycle}
            roomName={roomName}
            score={score}
          />
          <GameHudHarmonyMeter
            harmony={hud.harmony}
            maxHarmony={hud.maxHarmony}
            activeHaunts={hud.activeHaunts}
          />
          <GameHudMidnightClock
            timeLeft={hud.timeLeft}
            totalTime={shiftTotalDuration}
            witchingHour={hud.witchingHour}
            lastCall={hud.lastCall}
          />
          <GameHudTrayPlatter tray={hud.tray} />
        </div>

        <button
          type="button"
          onClick={onToggleMenu}
          aria-label="Open Game Menu"
          title="Open pause menu and settings (Esc)"
          style={DISPLAY_FONT_STYLE}
          className="mb-btn-secondary shrink-0 h-[32px] sm:h-[34px] px-2.5 sm:px-3.5 rounded-[8px] sm:rounded-[9px] active:translate-y-[1px] font-bold text-[11px] sm:text-[12px] tracking-[0.06em] uppercase border border-[#d4a24c]/65 hover:border-[#fae4a4] transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6da92]"
        >
          <MenuBarsIcon size={13} className="text-[#f6da92]" />
          <span className="max-[330px]:hidden mb-display-text">Menu</span>
        </button>
      </header>

      {!isOverlayPaused && (
        <GameplayAtmosphereFrame feverActive={hud.feverActive} witchingHour={hud.witchingHour} />
      )}

      {!isOverlayPaused && (
        <OnboardingCoach
          onboardingMeta={onboardingMeta}
          onboardingDoneToast={onboardingDoneToast}
          onSkip={onSkipOnboarding}
        />
      )}

      {!(isOverlayPaused || onboardingVisible) && (hud.streak >= 2 || hud.surgeEventName) && (
        <div
          className="absolute inset-x-2.5 flex flex-wrap items-center justify-center gap-1.5 pointer-events-none z-20"
          style={{
            top: 'calc(max(6px, var(--game-safe-top, env(safe-area-inset-top, 0px))) + 48px)',
          }}
        >
          {hud.streak >= 2 && (
            <GameHudStreakBadge streak={hud.streak} feverActive={hud.feverActive} />
          )}
          {Boolean(hud.surgeEventName) && (
            <div
              title={`Active Surge Event: ${hud.surgeEventName}`}
              className="h-[28px] sm:h-[30px] px-2.5 rounded-[8px] bg-gradient-to-b from-[#452811]/95 to-[#241308]/95 border border-[#e6b04c]/65 text-[10px] sm:text-[10.5px] font-bold tracking-[0.05em] text-[#f6da92] whitespace-nowrap flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(246,218,146,0.24),0_4px_12px_rgba(0,0,0,0.48)]"
              style={DISPLAY_FONT_STYLE}
            >
              <SurgeEventIcon size={13} className="block shrink-0" />
              <span className="mb-display-text">{hud.surgeEventName}</span>
            </div>
          )}
        </div>
      )}

      {!isOverlayPaused && hud.toast && (
        <div
          className={`absolute inset-x-2.5 flex justify-center pointer-events-none z-20 ${
            onboardingVisible
              ? 'top-[calc(max(6px,var(--game-safe-top,env(safe-area-inset-top,0px)))+186px)] min-[480px]:top-[calc(max(6px,var(--game-safe-top,env(safe-area-inset-top,0px)))+146px)]'
              : 'top-[calc(max(6px,var(--game-safe-top,env(safe-area-inset-top,0px)))+84px)]'
          }`}
        >
          <GameBannerRibbon text={hud.toast} tone={hud.toastTone} />
        </div>
      )}

      {!isOverlayPaused && launchBadge && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20 px-4">
          <GameBannerRibbon text={launchBadge} tone="gold" large />
        </div>
      )}

      {showTouchControls && !isOverlayPaused && (
        <InnTouchControls
          touchRef={touchRef}
          bellReady={hud.bellReady}
          dashReady={hud.dashReady}
          actionLabel={hud.contextActionLabel}
          actionTone={hud.contextActionTone}
          keepsakeNeedsPing={hud.keepsakeActive && !hud.keepsakeRevealed}
        />
      )}

      {!(showTouchControls || isOverlayPaused) && (
        <div
          className="absolute inset-x-0 flex flex-col items-center gap-1.5 pointer-events-none z-10 px-4"
          style={{
            bottom: 'calc(12px + var(--game-safe-bottom, env(safe-area-inset-bottom, 0px)))',
          }}
        >
          {Boolean(hud.contextPrompt) && (
            <div
              className={`min-h-[34px] max-w-full px-3.5 py-1.5 rounded-[10px] border text-[13px] font-semibold shadow-[inset_0_1px_0_rgba(246,218,146,0.2),0_8px_22px_rgba(0,0,0,0.58)] backdrop-blur-xl flex items-center gap-2 ${
                PROMPT_TONE_CLASS[hud.contextActionTone]
              }`}
            >
              {hud.contextActionTone !== 'idle' && (
                <kbd className={`${VICTORIAN_KBD_CAP} shrink-0`} style={DISPLAY_FONT_STYLE}>
                  <span className="mb-display-text">
                    {hud.contextActionLabel === 'Bell' ? 'F' : 'Space'}
                  </span>
                </kbd>
              )}
              <span className="leading-snug">{hud.contextPrompt}</span>
            </div>
          )}
          <div className="h-[32px] px-3.5 rounded-[10px] bg-gradient-to-b from-[#1d1430]/90 to-[#110b1f]/90 backdrop-blur-md text-[#d5c7e3] text-[12px] font-medium border border-[#c89643]/35 shadow-[0_6px_18px_rgba(0,0,0,0.48)] flex items-center justify-center gap-3">
            {KEYCAP_HINTS.map(([cap, label]) => (
              <span key={cap} className="inline-flex items-center gap-1.5">
                <kbd className={VICTORIAN_KBD_CAP} style={DISPLAY_FONT_STYLE}>
                  <span className="mb-display-text">{cap}</span>
                </kbd>
                <span className="mb-body-inline">{label}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
