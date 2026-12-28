import type { RefObject } from 'react'
import type { ControlMode } from '../platform/input.ts'
import type { MoonbellOnboardingMeta } from '../platform/onboarding.ts'
import type { ContextActionTone, HudTelemetry } from '../types.ts'
import {
  GameHudHarmonyMeter,
  GameHudMidnightClock,
  GameHudNightPlaque,
  GameHudStreakBadge,
  GameHudTrayPlatter,
} from './chrome/HudWidgets.tsx'
import {
  DISPLAY_FONT_STYLE,
  Dt,
  GameBannerRibbon,
  GameplayAtmosphereFrame,
  VICTORIAN_KBD_CAP,
} from './chrome/Tokens.tsx'
import { SurgeEventIcon } from './icons/GameplayIcons.tsx'
import { MenuBarsIcon } from './icons/UiChromeIcons.tsx'
import { MoonbellOnboardingCoach } from './OnboardingCoach.tsx'
import { InnTouchControls, type TouchState } from './TouchControls.tsx'

const SAFE_TOP = 'max(6px, var(--game-safe-top, env(safe-area-inset-top, 0px)))'
const HEADER_CLS =
  'absolute top-0 inset-x-0 w-full max-w-full mb-shift-bar flex items-center justify-between min-[900px]:grid min-[900px]:grid-cols-[1fr_auto_1fr] gap-1.5 bg-gradient-to-b from-[#1a122c]/95 to-[#0f0a1b]/92 border-b border-[#c89643]/40 shadow-[0_6px_24px_rgba(0,0,0,0.55)] z-20'
const HEADER_STYLE = {
  paddingTop: SAFE_TOP,
  paddingBottom: '6px',
  paddingLeft: 'max(10px, var(--game-safe-left, env(safe-area-inset-left, 0px)))',
  paddingRight: 'max(10px, var(--game-safe-right, env(safe-area-inset-right, 0px)))',
}
const MENU_BTN_CLS =
  'mb-btn-secondary shrink-0 h-[32px] sm:h-[34px] mb-menu-face px-3 sm:px-3.5 rounded-[8px] sm:rounded-[9px] active:translate-y-[1px] font-bold text-[11px] sm:text-[12px] tracking-[0.06em] uppercase border border-[#d4a24c]/65 hover:border-[#fae4a4] transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6da92]'
const SURGE_PILL_CLS =
  'h-[28px] sm:h-[30px] px-2.5 rounded-[8px] bg-gradient-to-b from-[#452811]/95 to-[#241308]/95 border border-[#e6b04c]/65 text-[10px] sm:text-[10.5px] font-bold tracking-[0.05em] text-[#f6da92] whitespace-nowrap flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(246,218,146,0.24),0_4px_12px_rgba(0,0,0,0.48)]'
const PROMPT_BOX_CLS =
  'min-h-[34px] max-w-full px-3.5 py-1.5 rounded-[10px] border text-[13px] font-semibold shadow-[inset_0_1px_0_rgba(246,218,146,0.2),0_8px_22px_rgba(0,0,0,0.58)] flex items-center gap-2'
const KEYCAP_BAR_CLS =
  'h-[32px] px-3.5 rounded-[10px] bg-gradient-to-b from-[#1d1430]/90 to-[#110b1f]/90 text-[#d5c7e3] text-[12px] font-medium border border-[#c89643]/35 shadow-[0_6px_18px_rgba(0,0,0,0.48)] flex items-center justify-center gap-3'
const PROMPT_TONE: Record<ContextActionTone, string> = {
  emerald: 'bg-gradient-to-b from-[#114540] to-[#0a2624] border-[#5eead4]/75 text-[#f0fdfa]',
  violet: 'bg-gradient-to-b from-[#3b195e] to-[#1f0d33] border-[#d8b4fe]/75 text-[#faf5ff]',
  gold: 'bg-gradient-to-b from-[#472911] to-[#261508] border-[#f6da92]/80 text-[#fff8ea]',
  teal: 'bg-gradient-to-b from-[#114047] to-[#0a2429] border-[#5eead4]/75 text-[#f0fdfa]',
  rose: 'bg-gradient-to-b from-[#4d1429] to-[#290a16] border-[#f08aa3]/75 text-[#fff2f5]',
  idle: 'bg-gradient-to-b from-[#281c42] to-[#140e24] border-[#d4a24c]/60 text-[#fff8ea]',
}
const KEYCAP_HINTS = {
  keyboard: ['WASD', 'Space', 'F', 'Shift'],
  mouse: ['Click', 'Space', 'Middle', 'Right'],
  gamepad: ['Stick', 'A', 'X', 'B'],
} as const
const KEYCAP_ACTIONS = ['Move', 'Act', 'Bell', 'Dash']
const KEYCAP_TARGETS = ['move', 'act', 'bell', 'dash'] as const
const BOTTOM_STYLE = {
  bottom: 'calc(12px + var(--game-safe-bottom, env(safe-area-inset-bottom, 0px)))',
}
const TOP_ONBOARD = 'top-[calc(max(6px,var(--game-safe-top,env(safe-area-inset-top,0px)))+88px)]'
const TOP_BASE = 'top-[calc(max(6px,var(--game-safe-top,env(safe-area-inset-top,0px)))+84px)]'

export interface GameplayHudProps {
  readonly mode: ControlMode
  readonly level: number
  readonly moonCycle: number
  readonly roomName: string
  readonly score: number
  readonly shiftTotalDuration: number
  readonly hud: HudTelemetry
  readonly isOverlayPaused: boolean
  readonly showTouchControls: boolean
  readonly useJoystick: boolean
  readonly touchRef: RefObject<TouchState>
  readonly launchBadge: string | null
  readonly onboardingMeta: MoonbellOnboardingMeta | null
  readonly onboardingDoneToast: boolean
  readonly onSkipOnboarding: () => void
  readonly onToggleMenu: () => void
}

function triggerContextAction(touchRef: RefObject<TouchState>, label: string) {
  if (label === 'Bell') {
    touchRef.current.taps.ping = (touchRef.current.taps.ping || 0) + 1
  } else {
    touchRef.current.taps.act = (touchRef.current.taps.act || 0) + 1
  }
}

function DesktopActionBar({
  hud,
  mode,
  ringStep,
  touchRef,
}: {
  hud: HudTelemetry
  mode: ControlMode
  ringStep: boolean
  touchRef: RefObject<TouchState>
}) {
  const hints = KEYCAP_HINTS[mode]
  const key = hud.contextActionLabel === 'Bell' ? hints[2] : hints[1]
  const actLabel =
    hud.contextActionLabel && hud.contextActionLabel !== 'Bell' ? hud.contextActionLabel : 'Act'
  const actActive = actLabel !== 'Act' && hud.contextActionTone !== 'idle'
  const bellUsable = hud.bellReady && (hud.bellNeeded || ringStep)
  const promptInteractive = Boolean(hud.contextPrompt) && hud.contextActionTone !== 'idle'
  return (
    <div
      data-desktop-action-bar="true"
      className="absolute inset-x-0 flex flex-col items-center gap-1.5 pointer-events-none z-10 px-4"
      style={BOTTOM_STYLE}
    >
      {Boolean(hud.contextPrompt) && (
        <button
          type="button"
          disabled={!promptInteractive}
          onPointerDown={(e) => {
            if (!promptInteractive) {
              return
            }
            e.stopPropagation()
            triggerContextAction(touchRef, hud.contextActionLabel)
          }}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className={`${PROMPT_BOX_CLS} ${PROMPT_TONE[hud.contextActionTone]} ${
            promptInteractive
              ? 'pointer-events-auto cursor-pointer active:scale-95 transition-transform'
              : ''
          }`}
        >
          {hud.contextActionTone !== 'idle' && (
            <kbd className={`${VICTORIAN_KBD_CAP} shrink-0`} style={DISPLAY_FONT_STYLE}>
              <Dt>{key}</Dt>
            </kbd>
          )}
          <span className="leading-snug">{hud.contextPrompt}</span>
        </button>
      )}
      <div className={KEYCAP_BAR_CLS}>
        {hints.map((cap, index) => {
          const isAct = index === 1
          const isBell = index === 2
          const label = isAct ? actLabel : KEYCAP_ACTIONS[index]
          const dimmed = isBell && !bellUsable
          return (
            <span
              key={cap}
              aria-disabled={dimmed || undefined}
              className={`inline-flex items-center gap-1.5 transition-opacity${dimmed ? ' opacity-45' : ''}`}
              data-onboarding-target={KEYCAP_TARGETS[index]}
            >
              <kbd
                className={`${VICTORIAN_KBD_CAP}${
                  isAct && actActive ? ' border-[#f6da92]/90 text-[#fef3c7]' : ''
                }`}
                style={DISPLAY_FONT_STYLE}
              >
                <Dt>{cap}</Dt>
              </kbd>
              <span
                className={`mb-body-inline${isAct && actActive ? ' font-bold text-[#fef3c7]' : ''}`}
              >
                {label}
              </span>
            </span>
          )
        })}
      </div>
    </div>
  )
}

export function GameplayHud(p: GameplayHudProps) {
  const { hud: h, onboardingMeta: om, onboardingDoneToast: done } = p
  const onboardOn = Boolean(om) || done
  const showStreak = !onboardOn && (h.streak >= 2 || Boolean(h.surgeEventName))

  return (
    <>
      <header className={HEADER_CLS} style={HEADER_STYLE} inert={p.isOverlayPaused || undefined}>
        <div className="hidden min-[900px]:block" aria-hidden="true" />
        <div
          className="mb-shift-panels flex items-center gap-1.5 min-w-0 flex-1 min-[900px]:flex-initial min-[900px]:justify-center"
          data-clock-badge={(h.witchingHour && !h.lastCall) || undefined}
        >
          <GameHudNightPlaque
            shift={p.level}
            moonCycle={p.moonCycle}
            roomName={p.roomName}
            score={p.score}
          />
          <GameHudHarmonyMeter
            harmony={h.harmony}
            maxHarmony={h.maxHarmony}
            activeHaunts={h.activeHaunts}
          />
          <GameHudMidnightClock
            timeLeft={h.timeLeft}
            totalTime={p.shiftTotalDuration}
            witchingHour={h.witchingHour}
            lastCall={h.lastCall}
          />
          <GameHudTrayPlatter tray={h.tray} />
        </div>
        <button
          type="button"
          onClick={p.onToggleMenu}
          aria-label="Open Game Menu"
          title="Open pause menu and settings (Esc)"
          style={DISPLAY_FONT_STYLE}
          className="mb-menu-hit flex items-center justify-center shrink-0 min-[900px]:justify-self-end min-w-[44px] h-[44px] -my-[6px] sm:-my-[5px]"
        >
          <span className={MENU_BTN_CLS}>
            <MenuBarsIcon size={13} className="text-[#f6da92]" />
            <Dt c="mb-menu-label">Menu</Dt>
          </span>
        </button>
      </header>
      {!p.isOverlayPaused && (
        <>
          <GameplayAtmosphereFrame feverActive={h.feverActive} witchingHour={h.witchingHour} />
          <MoonbellOnboardingCoach meta={om} doneToast={done} onSkip={p.onSkipOnboarding} />
          {Boolean(showStreak) && (
            <div
              className="absolute inset-x-2.5 flex flex-wrap items-center justify-center gap-1.5 pointer-events-none z-20"
              style={{ top: `calc(${SAFE_TOP} + 48px)` }}
            >
              {h.streak >= 2 && (
                <GameHudStreakBadge streak={h.streak} feverActive={h.feverActive} />
              )}
              {Boolean(h.surgeEventName) && (
                <div
                  title={`Active Surge Event: ${h.surgeEventName}`}
                  className={SURGE_PILL_CLS}
                  style={DISPLAY_FONT_STYLE}
                >
                  <SurgeEventIcon size={13} className="block shrink-0" />
                  <Dt>{h.surgeEventName}</Dt>
                </div>
              )}
            </div>
          )}
          {Boolean(h.toast) && (
            <div
              className={`absolute inset-x-2.5 flex justify-center pointer-events-none z-20 ${onboardOn ? TOP_ONBOARD : TOP_BASE}`}
            >
              <GameBannerRibbon text={h.toast} tone={h.toastTone} />
            </div>
          )}
          {Boolean(p.launchBadge) && p.launchBadge && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20 px-4">
              <GameBannerRibbon text={p.launchBadge} tone="gold" large />
            </div>
          )}
          {p.showTouchControls ? (
            <InnTouchControls
              touchRef={p.touchRef}
              useJoystick={p.useJoystick}
              bellReady={h.bellReady}
              bellNeeded={h.bellNeeded}
              ringStep={om?.step === 'ring_bell'}
              dashReady={h.dashReady}
              actionLabel={h.contextActionLabel}
              actionTone={h.contextActionTone}
              keepsakeNeedsPing={h.keepsakeActive && !h.keepsakeRevealed}
            />
          ) : (
            <DesktopActionBar
              mode={p.mode}
              hud={h}
              ringStep={om?.step === 'ring_bell'}
              touchRef={p.touchRef}
            />
          )}
        </>
      )}
    </>
  )
}
