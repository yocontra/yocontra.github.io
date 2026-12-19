import { Home, Info, Play, RotateCw, Settings, Trophy, Volume2, VolumeX, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { gameAudio } from '../../platform/audio.ts'
import { haptics } from '../../platform/haptics.ts'
import type { SiegeController } from '../../platform/useSpiritSiegeController.ts'
import { GameButton, type GameButtonVariant, StackBtn } from '../chrome/GameButton.tsx'
import { ModalShell } from '../chrome/ModalShell.tsx'

type PauseItem = readonly [
  GameButtonVariant,
  string,
  ReactNode,
  string,
  () => void,
  boolean?,
  string?,
]

export function PauseMenuModal({ c }: { c: SiegeController }) {
  const { sfxMuted, musicMuted, hapticsOn, assistOn } = c.save.settings
  const volIcon = (muted: boolean) =>
    muted ? <VolumeX size={18} /> : <Volume2 size={18} className="text-amber-300" />
  const setSetting = (patch: Partial<typeof c.save.settings>) =>
    c.updateSave((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }))
  const toggleSetting = (key: 'musicMuted' | 'assistOn') => {
    gameAudio.playCrispClick()
    haptics.tick()
    setSetting({ [key]: !c.save.settings[key] })
  }
  const openModal = (fn: () => void) => {
    gameAudio.playCrispClick()
    haptics.tap()
    fn()
  }
  const items: readonly PauseItem[] = [
    [
      'ironBrass',
      'Restart this estate from Round 1',
      <RotateCw key="r" size={18} className="text-amber-300" />,
      'Retry Level',
      () => {
        gameAudio.playCrispClick()
        c.setIsGameMenuOpen(false)
        c.startRun(c.gameStateRef.current.level, c.levelStartScoreRef.current, c.isDailyMode)
      },
    ],
    [
      'crimsonDark',
      'Return to the main Estate Hub',
      <Home key="m" size={18} className="text-rose-300" />,
      'Main Menu',
      c.quitToMainMenu,
    ],
    [
      sfxMuted ? 'iron' : 'ironBrass',
      'Toggle sound effects on or off',
      volIcon(sfxMuted),
      `SFX ${sfxMuted ? 'Off' : 'On'}`,
      () => {
        const next = gameAudio.toggleMute()
        setSetting({ sfxMuted: next })
        haptics.tick()
        if (!next) {
          gameAudio.playCrispClick()
        }
      },
    ],
    [
      musicMuted ? 'iron' : 'ironBrass',
      'Toggle adaptive soundtrack music on or off',
      volIcon(musicMuted),
      `Music ${musicMuted ? 'Off' : 'On'}`,
      () => toggleSetting('musicMuted'),
    ],
    [
      hapticsOn ? 'amethyst' : 'iron',
      'Toggle tactile vibration feedback on supported phones',
      <Zap key="h" size={18} />,
      `Haptics ${hapticsOn ? 'On' : 'Off'}`,
      () => {
        setSetting({ hapticsOn: haptics.toggle() })
        gameAudio.playCrispClick()
      },
    ],
    [
      assistOn ? 'emerald' : 'iron',
      'Assist Mode — slower ghosts, +15% tower power, and extra starting coins',
      <Settings key="a" size={18} />,
      `Assist ${assistOn ? 'On' : 'Off'}`,
      () => toggleSetting('assistOn'),
      false,
    ],
    [
      'iron',
      'Open How to Play guide & replay tutorial',
      <Info key="i" size={18} className="text-sky-300" />,
      'How to Play',
      () => openModal(() => c.setIsHowToPlayOpen(true)),
    ],
    [
      'ironBrass',
      'View Challenges — complete 30 achievements to earn Star Gems',
      <Trophy key="c" size={18} className="text-emerald-300" />,
      'Challenges',
      () => openModal(() => c.setActiveSubModal('goals')),
      undefined,
      'rgba(52,211,153,0.58)',
    ],
  ]

  return (
    <ModalShell
      title="Game Menu"
      zIndex={40}
      titleClass="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl text-[#e8cf8a] tracking-[0.05em]"
    >
      <GameButton
        variant="gold"
        size="lg"
        rivets
        title="Resume defending your house"
        onClick={() => openModal(() => c.setIsGameMenuOpen(false))}
        className="w-full"
      >
        <Play size={22} />
        <span>Resume</span>
      </GameButton>
      <div className="w-full grid grid-cols-2 gap-2.5 [@media(max-height:450px)]:gap-1.5">
        {items.map(([variant, title, icon, label, onClick, rivets, accentBorder]) => (
          <StackBtn
            ui
            key={label}
            variant={variant}
            size="md"
            rivets={rivets}
            accentBorder={accentBorder}
            title={title}
            onClick={onClick}
            className="h-[52px] [@media(max-height:450px)]:h-[44px]"
            icon={icon}
            label={label}
            labelClass="text-[11px] md:text-[13px] font-bold leading-none"
          />
        ))}
      </div>
    </ModalShell>
  )
}
