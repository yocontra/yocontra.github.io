import { Pause, Trophy } from 'lucide-react'
import { formatNumber } from '../../shared/utils/format.ts'
import { DAILY_TWISTS } from '../config/progression.ts'
import { DIFFICULTY_SPECS } from '../config/rules.ts'
import { THEME } from '../config/theme.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { DailyTwistId, DifficultyId, HudSnapshot } from '../types.ts'
import { GameButton } from './chrome/GameButton.tsx'
import { ManorHealthGauge } from './chrome/HudGauges.tsx'
import { GAME_HEADER_STYLE, VICTORIAN_CHIP_STYLE } from './chrome/Styles.ts'
import { GhostCoinIcon, InfinityBadgeIcon } from './icons/HudActionIcons.tsx'

export interface TopHudBarProps {
  readonly hud: HudSnapshot
  readonly score: number
  readonly difficulty: DifficultyId
  readonly isDailyMode: boolean
  readonly dailyTwist: DailyTwistId
  readonly currentMapName: string
  readonly coinPop: boolean
  readonly onOpenMenu: () => void
}

/** Single-row Victorian brass top HUD rail for Spirit Siege gameplay. */
export function TopHudBar({
  hud,
  score,
  difficulty,
  isDailyMode,
  dailyTwist,
  currentMapName,
  coinPop,
  onOpenMenu,
}: TopHudBarProps) {
  const wavePct = Math.max(
    4,
    Math.min(
      100,
      ((hud.waveTotalGhosts - hud.ghostsRemaining) / Math.max(1, hud.waveTotalGhosts)) * 100,
    ),
  )

  const locationLabel = isDailyMode ? `Daily: ${DAILY_TWISTS[dailyTwist].name}` : currentMapName

  return (
    <header
      className="relative w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1 sm:gap-x-1.5 gap-y-1 py-1.5 backdrop-blur-xl border-b border-[#c9a24b]/45 z-20 shrink-0"
      style={{
        ...GAME_HEADER_STYLE,
        paddingTop: 'max(6px, var(--game-safe-top, env(safe-area-inset-top, 0px)))',
        paddingLeft: 'max(8px, var(--game-safe-left, env(safe-area-inset-left, 0px)))',
        paddingRight: 'max(8px, var(--game-safe-right, env(safe-area-inset-right, 0px)))',
      }}
    >
      <div className="flex flex-wrap min-w-0 items-center gap-1 sm:gap-1.5 tabular-nums leading-none">
        <ManorHealthGauge hp={hud.houseHealth} maxHp={hud.maxHouseHealth} />
        <span
          title={`Ghost Coins: ${formatNumber(hud.coins)} — spend to build & upgrade towers`}
          className={`ss-chip inline-flex items-center justify-center gap-1 sm:gap-1.5 h-[34px] min-w-[66px] sm:min-w-[82px] px-2 sm:px-2.5 rounded-[8px] border border-[#c9a24b]/65 text-[#fef08a] font-bold text-[11px] sm:text-xs whitespace-nowrap leading-none transition-transform duration-150 ${
            coinPop
              ? 'scale-105 border-[#fff3c4] shadow-[0_0_12px_rgba(212,175,55,0.45)]'
              : 'scale-100'
          }`}
          style={{
            fontFamily: THEME.uiFont,
            backgroundImage: 'linear-gradient(180deg, #342410 0%, #191006 100%)',
            boxShadow: 'inset 0 1px 0 rgba(245,228,179,0.22), inset 0 -1.5px 4px rgba(0,0,0,0.75)',
          }}
        >
          <GhostCoinIcon size={14} />
          <span className="leading-none">{formatNumber(hud.coins)}</span>
        </span>
        <span
          title={
            hud.isEndless
              ? `Endless Freeplay — Round ${formatNumber(hud.wave)}`
              : `Round ${formatNumber(hud.wave)} of ${formatNumber(hud.totalWaves)}`
          }
          className={`ss-chip inline-flex items-center justify-center ${
            hud.isEndless ? 'gap-1' : 'gap-0'
          } h-[34px] min-w-[60px] sm:min-w-[78px] px-2 sm:px-2.5 rounded-[8px] border border-[#79a7c7]/50 text-[#e8f4ff] font-bold text-[11px] sm:text-xs whitespace-nowrap leading-none`}
          style={{
            fontFamily: THEME.uiFont,
            backgroundImage: 'linear-gradient(180deg, #1b2838 0%, #0e1621 100%)',
            boxShadow: 'inset 0 1px 0 rgba(169,204,227,0.2), inset 0 -1.5px 4px rgba(0,0,0,0.75)',
          }}
        >
          <span className="leading-none">R{formatNumber(hud.wave)}</span>
          {hud.isEndless ? (
            <InfinityBadgeIcon size={13} color="#bae6fd" />
          ) : (
            <span className="text-[#a9cce3] leading-none">/{formatNumber(hud.totalWaves)}</span>
          )}
        </span>
        <span
          title={`Current Score: ${formatNumber(score)}`}
          className="ss-chip inline-flex items-center justify-center gap-1 sm:gap-1.5 h-[34px] min-w-[66px] sm:min-w-[86px] px-2 sm:px-2.5 rounded-[8px] border border-[#c9a24b]/40 text-[#fff6e0] font-bold text-[11px] sm:text-xs whitespace-nowrap leading-none"
          style={{ ...VICTORIAN_CHIP_STYLE, fontFamily: THEME.uiFont }}
        >
          <Trophy size={12} className="text-[#facc15] shrink-0" />
          <span className="leading-none">{formatNumber(score)}</span>
        </span>
        {difficulty !== 'normal' && (
          <span
            title={`${DIFFICULTY_SPECS[difficulty].label} difficulty (${DIFFICULTY_SPECS[difficulty].scoreMult}x Score)`}
            className="ss-chip max-[520px]:hidden inline-flex items-center justify-center h-[34px] px-2.5 rounded-[8px] font-bold text-[11px] uppercase tracking-[0.04em] whitespace-nowrap leading-none border"
            style={{
              fontFamily: THEME.uiFont,
              backgroundColor: '#171120',
              borderColor: DIFFICULTY_SPECS[difficulty].accentColor,
              color: DIFFICULTY_SPECS[difficulty].accentColor,
            }}
          >
            <span>{DIFFICULTY_SPECS[difficulty].label}</span>
          </span>
        )}
        <span
          title={
            isDailyMode
              ? `Daily Twist: ${DAILY_TWISTS[dailyTwist].name}`
              : `Estate: ${currentMapName}`
          }
          className="ss-chip max-[720px]:hidden inline-flex items-center justify-center h-[34px] px-3 rounded-[8px] border border-[#c9a24b]/35 text-[#efe2c2] font-semibold text-xs whitespace-nowrap leading-none"
          style={{ ...VICTORIAN_CHIP_STYLE, fontFamily: THEME.uiFont }}
        >
          <span className="leading-none">{locationLabel}</span>
        </span>
      </div>

      <GameButton
        variant="ironBrass"
        size="sm"
        rivets={false}
        title="Pause game & open Game Menu (Esc)"
        onClick={() => {
          gameAudio.playCrispClick()
          haptics.tap()
          onOpenMenu()
        }}
        style={{
          fontFamily: THEME.uiFont,
          boxShadow: 'inset 0 1px 0 rgba(245,228,179,0.26), inset 0 -1.5px 4px rgba(0,0,0,0.75)',
        }}
        className="shrink-0 h-[34px] min-w-[66px] sm:min-w-[82px] px-2 sm:px-3"
      >
        <Pause size={13} className="text-amber-300" />
        <span className="text-[11px] sm:text-xs font-bold">Menu</span>
      </GameButton>

      {Boolean(hud.waveActive) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-[#07050a]">
          <div
            className="h-full transition-all duration-300"
            style={{
              background: 'linear-gradient(90deg, #52bfa4 0%, #d4af37 100%)',
              width: `${wavePct}%`,
            }}
          />
        </div>
      )}
    </header>
  )
}
