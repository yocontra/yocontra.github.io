import { Home, Info, Play, RotateCw, Settings, Trophy, Volume2, VolumeX, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { THEME } from '../../config/theme.ts'
import { GameButton, type GameButtonVariant } from '../chrome/GameButton.tsx'
import { GAME_PANEL_STYLE } from '../chrome/Styles.ts'
import { BrassDivider, OrnamentalCorners } from '../icons/CrestIcons.tsx'

function PauseGridButton({
  variant,
  rivets,
  accentBorder,
  title,
  icon,
  label,
  onClick,
}: {
  variant: GameButtonVariant
  rivets?: boolean
  accentBorder?: string
  title: string
  icon: ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <GameButton
      variant={variant}
      size="md"
      rivets={rivets}
      accentBorder={accentBorder}
      style={{ fontFamily: THEME.uiFont }}
      title={title}
      onClick={onClick}
      className="h-[52px] [@media(max-height:450px)]:h-[44px]"
    >
      <div className="flex flex-col items-center justify-center gap-1 leading-none">
        <span className="h-[18px] flex items-center justify-center">{icon}</span>
        <span className="text-[11px] font-bold leading-none">{label}</span>
      </div>
    </GameButton>
  )
}

/** Pause / Game Menu modal (ONLY Resume is full-width; all secondary actions in 2-col grid). */
export function PauseMenuModal({
  sfxMuted,
  musicMuted,
  hapticsOn,
  assistOn,
  onResume,
  onRetryLevel,
  onQuitToMenu,
  onToggleSfx,
  onToggleMusic,
  onToggleHaptics,
  onToggleAssist,
  onOpenHowToPlay,
  onOpenGoals,
}: {
  sfxMuted: boolean
  musicMuted: boolean
  hapticsOn: boolean
  assistOn: boolean
  onResume: () => void
  onRetryLevel: () => void
  onQuitToMenu: () => void
  onToggleSfx: () => void
  onToggleMusic: () => void
  onToggleHaptics: () => void
  onToggleAssist: () => void
  onOpenHowToPlay: () => void
  onOpenGoals: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={40}>
      <div
        className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#c9a24b]/55 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5"
        style={GAME_PANEL_STYLE}
      >
        <OrnamentalCorners color="#d4af37" />
        <h2
          className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-[#e8cf8a] tracking-[0.05em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          Game Menu
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#d4af37" />
        </div>

        <GameButton
          variant="gold"
          size="lg"
          rivets
          title="Resume defending your sanctuary"
          onClick={onResume}
          className="w-full"
        >
          <Play size={22} />
          <span>Resume</span>
        </GameButton>

        <div className="w-full grid grid-cols-2 gap-2.5 [@media(max-height:450px)]:gap-1.5">
          <PauseGridButton
            variant="ironBrass"
            title="Restart this estate from Round 1"
            icon={<RotateCw size={18} className="text-amber-300" />}
            label="Retry Level"
            onClick={onRetryLevel}
          />
          <PauseGridButton
            variant="crimsonDark"
            title="Return to the main Estate Hub"
            icon={<Home size={18} className="text-rose-300" />}
            label="Main Menu"
            onClick={onQuitToMenu}
          />
          <PauseGridButton
            variant={sfxMuted ? 'iron' : 'ironBrass'}
            title="Toggle sound effects on or off"
            icon={
              sfxMuted ? <VolumeX size={18} /> : <Volume2 size={18} className="text-amber-300" />
            }
            label={`SFX ${sfxMuted ? 'Off' : 'On'}`}
            onClick={onToggleSfx}
          />
          <PauseGridButton
            variant={musicMuted ? 'iron' : 'ironBrass'}
            title="Toggle adaptive soundtrack music on or off"
            icon={
              musicMuted ? <VolumeX size={18} /> : <Volume2 size={18} className="text-amber-300" />
            }
            label={`Music ${musicMuted ? 'Off' : 'On'}`}
            onClick={onToggleMusic}
          />
          <PauseGridButton
            variant={hapticsOn ? 'amethyst' : 'iron'}
            title="Toggle tactile vibration feedback on supported phones"
            icon={<Zap size={18} />}
            label={`Haptics ${hapticsOn ? 'On' : 'Off'}`}
            onClick={onToggleHaptics}
          />
          <PauseGridButton
            variant={assistOn ? 'emerald' : 'iron'}
            rivets={false}
            title="Assist Mode — slower ghosts, +15% tower power, and extra starting coins"
            icon={<Settings size={18} />}
            label={`Assist ${assistOn ? 'On' : 'Off'}`}
            onClick={onToggleAssist}
          />
          <PauseGridButton
            variant="iron"
            title="Open How to Play guide & replay tutorial"
            icon={<Info size={18} className="text-sky-300" />}
            label="How to Play"
            onClick={onOpenHowToPlay}
          />
          <PauseGridButton
            variant="ironBrass"
            title="View Daily Contracts & 7-Night Vigil streak rewards"
            accentBorder="rgba(52,211,153,0.58)"
            icon={<Trophy size={18} className="text-emerald-300" />}
            label="Contracts"
            onClick={onOpenGoals}
          />
        </div>
      </div>
    </MenuOverlay>
  )
}
