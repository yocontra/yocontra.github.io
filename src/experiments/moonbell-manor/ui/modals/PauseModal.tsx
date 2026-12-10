import { Home, Info, Play, RotateCw, Settings, Volume2, VolumeX, Zap } from 'lucide-react'
import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { formatNumber } from '../../../shared/utils/format.ts'
import {
  VICTORIAN_BTN_DANGER,
  VICTORIAN_BTN_PRIMARY,
  VICTORIAN_BTN_SECONDARY,
  VICTORIAN_BTN_TEAL,
  VictorianModalFrame,
} from '../chrome/Tokens.tsx'
import { VictorianRule } from '../icons/UiChromeIcons.tsx'
import { DISPLAY_FONT_STYLE } from './SharedCards.tsx'

function AudioToggleButton({
  label,
  muted,
  onToggle,
}: {
  label: string
  muted: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={muted ? `Unmute ${label}` : `Mute ${label}`}
      style={DISPLAY_FONT_STYLE}
      className={`min-h-[42px] px-1.5 sm:px-2 py-1.5 rounded-[11px] border font-bold text-[10.5px] sm:text-[11.5px] tracking-[0.04em] uppercase transition-all active:translate-y-[1px] flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed ${
        muted ? 'mb-btn-muted border-[#c89643]/30' : 'mb-btn-secondary border-[#d4a24c]/65'
      }`}
    >
      {muted ? (
        <VolumeX size={13} className="block shrink-0 text-[#c9bddb]" />
      ) : (
        <Volume2 size={13} className="block shrink-0 text-[#5eead4]" />
      )}
      <span className="mb-display-text">{label}</span>
      <span
        className={`max-[350px]:hidden w-1.5 h-1.5 rounded-full shrink-0 ${
          muted ? 'bg-[#7d7096]' : 'bg-[#4ad4c4] shadow-[0_0_6px_#4ad4c4]'
        }`}
      />
    </button>
  )
}

/** Pause and quick-settings overlay modal. */
export function PauseModal({
  level,
  roomName,
  score,
  isSfxMuted,
  isMusicMuted,
  hapticsOn,
  assistOn,
  onResume,
  onTryAgain,
  onQuitToMenu,
  onToggleSfx,
  onToggleMusic,
  onToggleHaptics,
  onToggleAssist,
  onOpenGuide,
}: {
  level: number
  roomName: string
  score: number
  isSfxMuted: boolean
  isMusicMuted: boolean
  hapticsOn: boolean
  assistOn: boolean
  onResume: () => void
  onTryAgain: () => void
  onQuitToMenu: () => void
  onToggleSfx: () => void
  onToggleMusic: () => void
  onToggleHaptics: () => void
  onToggleAssist: () => void
  onOpenGuide: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={40}>
      <VictorianModalFrame tone="manor">
        <div className="text-center flex flex-col items-center w-full">
          <h2
            className="text-[23px] sm:text-[26px] [@media(max-height:450px)]:text-[19px] font-bold text-[#f6da92] leading-tight tracking-[0.06em]"
            style={DISPLAY_FONT_STYLE}
          >
            Manor Paused
          </h2>
          <VictorianRule className="[@media(max-height:450px)]:hidden max-w-[200px] my-1.5" />
          <p className="[@media(max-height:450px)]:hidden text-[12px] sm:text-[13px] text-[#d5c7e3] tabular-nums">
            Night {formatNumber(level)} · {roomName} ·{' '}
            <span className="font-bold text-[#f6da92]" style={DISPLAY_FONT_STYLE}>
              {formatNumber(score)} pts
            </span>
          </p>
        </div>

        <button
          type="button"
          title="Resume your current shift"
          onClick={onResume}
          style={DISPLAY_FONT_STYLE}
          className={VICTORIAN_BTN_PRIMARY}
        >
          <Play size={15} className="block shrink-0" />
          <span className="mb-display-text">Resume Shift</span>
        </button>

        <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
          <button
            type="button"
            title="Restart this night's shift"
            onClick={onTryAgain}
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_SECONDARY}
          >
            <RotateCw size={14} className="block shrink-0 text-[#e6b04c]" />
            <span className="mb-display-text">Try Level Again</span>
          </button>

          <button
            type="button"
            title="Return to the Manor title lobby"
            onClick={onQuitToMenu}
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_DANGER}
          >
            <Home size={14} className="block shrink-0 text-[#fda4af]" />
            <span className="mb-display-text">Quit to Menu</span>
          </button>

          <div className="col-span-2 grid grid-cols-3 gap-1.5 sm:gap-2">
            <AudioToggleButton label="SFX" muted={isSfxMuted} onToggle={onToggleSfx} />
            <AudioToggleButton label="Music" muted={isMusicMuted} onToggle={onToggleMusic} />

            <button
              type="button"
              title={hapticsOn ? 'Disable tactile haptics' : 'Enable tactile haptics'}
              onClick={onToggleHaptics}
              style={DISPLAY_FONT_STYLE}
              className={`min-h-[42px] px-1.5 sm:px-2 py-1.5 rounded-[11px] border font-bold text-[10.5px] sm:text-[11.5px] tracking-[0.04em] uppercase transition-all active:translate-y-[1px] flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed ${
                hapticsOn
                  ? 'mb-btn-secondary border-[#d4a24c]/65'
                  : 'mb-btn-muted border-[#c89643]/30'
              }`}
            >
              <Zap
                size={13}
                className={`block shrink-0 ${hapticsOn ? 'text-[#f6da92]' : 'text-[#c9bddb]'}`}
              />
              <span className="mb-display-text">Haptics</span>
              <span
                className={`max-[350px]:hidden w-1.5 h-1.5 rounded-full shrink-0 ${
                  hapticsOn ? 'bg-[#f6da92] shadow-[0_0_6px_#f6da92]' : 'bg-[#7d7096]'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            title={
              assistOn
                ? 'Disable Caretaker Assist (slower patience drain and gentler haunts)'
                : 'Enable Caretaker Assist (slower patience drain and gentler haunts)'
            }
            onClick={onToggleAssist}
            style={DISPLAY_FONT_STYLE}
            className={assistOn ? VICTORIAN_BTN_TEAL : VICTORIAN_BTN_SECONDARY}
          >
            <Settings
              size={14}
              className={`block shrink-0 ${assistOn ? 'text-[#89f2e4]' : 'text-[#f6da92]'}`}
            />
            <span className="mb-display-text">
              Assist:{' '}
              <span className="inline-block min-w-[24px] text-left">{assistOn ? 'On' : 'Off'}</span>
            </span>
          </button>

          <button
            type="button"
            title="Open Caretaker Guide (controls & rituals)"
            onClick={onOpenGuide}
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_SECONDARY}
          >
            <Info size={14} className="block shrink-0 text-[#4ad4c4]" />
            <span className="mb-display-text">Guide</span>
          </button>
        </div>
      </VictorianModalFrame>
    </MenuOverlay>
  )
}
