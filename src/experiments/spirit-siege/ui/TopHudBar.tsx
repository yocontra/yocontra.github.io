import { Pause, Trophy } from 'lucide-react'
import { formatCompactNumber, formatNumber } from '../../shared/utils/format.ts'
import { DAILY_TWISTS } from '../config/progression.ts'
import { DIFFICULTY_SPECS } from '../config/rules.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { SiegeController } from '../platform/useSpiritSiegeController.ts'
import { GameButton } from './chrome/GameButton.tsx'
import { ManorHealthGauge } from './chrome/HudGauges.tsx'
import { GAME_HEADER_STYLE } from './chrome/Styles.ts'
import { GhostCoinIcon, InfinityBadgeIcon } from './icons/HudActionIcons.tsx'

const CHIP_BASE =
  'ss-chip ss-ui inline-flex items-center justify-center h-[34px] md:h-[38px] rounded-[8px] border font-bold text-[11px] sm:text-xs md:text-sm whitespace-nowrap leading-none'

const chipBox = (grad: string) => ({
  backgroundImage: `linear-gradient(180deg, ${grad})`,
  boxShadow: 'inset 0 1px 0 rgba(245,228,179,0.22), inset 0 -1.5px 4px rgba(0,0,0,0.75)',
})

export function TopHudBar({ c }: { c: SiegeController }) {
  const { hud, gameState, isDailyMode, dailyTwist, currentMapName, coinPop } = c
  const difficulty = c.save.meta.difficulty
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
      className="relative w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between sm:justify-center gap-x-1.5 sm:gap-x-2 gap-y-1 py-1.5 backdrop-blur-xl border-b border-[#c9a24b]/45 z-20 shrink-0"
      style={{
        ...GAME_HEADER_STYLE,
        paddingTop: 'max(8px, var(--game-safe-top, env(safe-area-inset-top, 0px)))',
        paddingLeft:
          'max(clamp(4px, calc(50vw - 176px), 14px), var(--game-safe-left, env(safe-area-inset-left, 0px)))',
        paddingRight:
          'max(clamp(4px, calc(50vw - 176px), 14px), var(--game-safe-right, env(safe-area-inset-right, 0px)))',
      }}
    >
      <div className="flex flex-wrap min-w-0 items-center justify-center gap-1 sm:gap-1.5 tabular-nums leading-none">
        <ManorHealthGauge hp={hud.houseHealth} maxHp={hud.maxHouseHealth} />
        <span
          title={`Ghost Coins: ${formatNumber(hud.coins)} — spend to build & upgrade towers`}
          className={`${CHIP_BASE} gap-1 sm:gap-1.5 min-w-[66px] sm:min-w-[82px] px-2 sm:px-2.5 border-[#c9a24b]/65 text-[#fef08a] transition-transform duration-150 ${coinPop ? 'scale-105 border-[#fff3c4] shadow-[0_0_12px_rgba(212,175,55,0.45)]' : 'scale-100'}`}
          style={chipBox('#342410 0%, #191006 100%')}
        >
          <GhostCoinIcon size={14} />
          <span key={formatCompactNumber(hud.coins)} className="ss-number-pop leading-none">
            {formatCompactNumber(hud.coins)}
          </span>
        </span>
        <span
          title={
            hud.isEndless
              ? `Endless Freeplay — Round ${formatNumber(hud.wave)}`
              : `Round ${formatNumber(hud.wave)} of ${formatNumber(hud.totalWaves)}`
          }
          className={`${CHIP_BASE} ${hud.isEndless ? 'gap-1' : 'gap-0'} min-w-[60px] sm:min-w-[78px] px-2 sm:px-2.5 border-[#79a7c7]/50 text-[#e8f4ff]`}
          style={chipBox('#1b2838 0%, #0e1621 100%')}
        >
          <span className="leading-none">R{formatNumber(hud.wave)}</span>
          {hud.isEndless ? (
            <InfinityBadgeIcon size={13} color="#bae6fd" />
          ) : (
            <span className="text-[#a9cce3] leading-none">/{formatNumber(hud.totalWaves)}</span>
          )}
        </span>
        <span
          title={`Current Score: ${formatNumber(gameState.score)}`}
          className={`${CHIP_BASE} ss-chip-bg gap-1 sm:gap-1.5 min-w-[66px] max-[379px]:min-w-[50px] sm:min-w-[86px] px-2 sm:px-2.5 border-[#c9a24b]/40 text-[#fff6e0]`}
        >
          <Trophy size={12} className="text-[#facc15] shrink-0" />
          <span key={formatCompactNumber(gameState.score)} className="ss-number-pop leading-none">
            {formatCompactNumber(gameState.score)}
          </span>
        </span>
        {difficulty !== 'normal' && (
          <span
            title={`${DIFFICULTY_SPECS[difficulty].label} difficulty (${DIFFICULTY_SPECS[difficulty].scoreMult}x Score)`}
            className={`${CHIP_BASE} max-[520px]:hidden px-2.5 uppercase tracking-[0.04em] bg-[#171120]`}
            style={{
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
          className={`${CHIP_BASE} ss-chip-bg max-[720px]:hidden px-3 border-[#c9a24b]/35 text-[#efe2c2] font-semibold`}
        >
          <span className="leading-none">{locationLabel}</span>
        </span>
      </div>

      <GameButton
        ui
        variant="ironBrass"
        size="sm"
        title="Pause game & open Game Menu (Esc)"
        onClick={() => {
          gameAudio.playCrispClick()
          haptics.tap()
          c.setIsGameMenuOpen(true)
        }}
        style={{
          boxShadow: 'inset 0 1px 0 rgba(245,228,179,0.26), inset 0 -1.5px 4px rgba(0,0,0,0.75)',
        }}
        className="shrink-0 h-[34px] md:h-[38px] min-w-[66px] sm:min-w-[82px] px-2 sm:px-3"
      >
        <Pause size={13} className="text-amber-300" />
        <span className="text-[11px] sm:text-xs md:text-sm font-bold">Menu</span>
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
