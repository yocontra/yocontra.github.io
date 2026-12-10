import { Home, Play, RotateCw, Trophy } from 'lucide-react'
import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { formatNumber, formatSignedNumber } from '../../../shared/utils/format.ts'
import { THEME } from '../../config/theme.ts'
import type { RunStatsSummary, StageWinReward } from '../../types.ts'
import { GameButton } from '../chrome/GameButton.tsx'
import { GAME_PANEL_STYLE, VICTORIAN_CHIP_STYLE } from '../chrome/Styles.ts'
import {
  BrassDivider,
  DefeatLanternCrest,
  HouseProtectedShield,
  OrnamentalCorners,
  VictoryTrophyCrest,
} from '../icons/CrestIcons.tsx'
import { InfinityBadgeIcon, MasteryStarIcon, StarGemIcon } from '../icons/HudActionIcons.tsx'
import { PostMatchStatsGrid } from './PostMatchStats.tsx'

function LevelCompleteOverlay({
  score,
  starGems,
  lastStageReward,
  runStats,
  onNextStoryHouse,
  onContinueEndless,
  onOpenUpgrades,
}: {
  score: number
  starGems: number
  lastStageReward: StageWinReward | null
  runStats: RunStatsSummary
  onNextStoryHouse: () => void
  onContinueEndless: () => void
  onOpenUpgrades: () => void
}) {
  return (
    <MenuOverlay tone="victory" zIndex={40}>
      <div
        className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border-2 border-[#52bfa4]/65 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-center"
        style={{
          ...GAME_PANEL_STYLE,
          backgroundImage:
            'linear-gradient(180deg, rgba(16, 40, 36, 0.97) 0%, rgba(9, 20, 19, 0.99) 100%)',
        }}
      >
        <OrnamentalCorners color="#52bfa4" />
        <div className="[@media(max-height:450px)]:hidden">
          <HouseProtectedShield size={54} />
        </div>
        <h2
          className="text-3xl [@media(max-height:450px)]:text-2xl font-black text-[#8fe0cb] tracking-[0.04em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          Sanctuary Safe!
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#52bfa4" />
        </div>
        <div className="flex items-center justify-center gap-2">
          {[1, 2, 3].map((sIdx) => (
            <MasteryStarIcon key={sIdx} filled={sIdx <= (lastStageReward?.stars ?? 3)} size={34} />
          ))}
        </div>
        <div
          className="ss-chip h-[30px] px-3.5 rounded-lg border border-[#52bfa4]/40 flex items-center justify-center gap-3 text-sm text-[#e8f5f0] font-bold leading-none tabular-nums"
          style={{ ...VICTORIAN_CHIP_STYLE, fontFamily: THEME.displayFont }}
        >
          <span
            className="inline-flex items-center justify-center gap-1.5 leading-none"
            title="Run Score"
          >
            <Trophy size={14} className="text-[#d4af37]" />
            <span className="ss-opt-text">{formatNumber(score)}</span>
          </span>
          <span className="w-px h-3.5 bg-[#52bfa4]/35 shrink-0" />
          <span
            className="inline-flex items-center justify-center gap-1 leading-none text-[#c8e0f0]"
            title="Star Gems earned"
          >
            <StarGemIcon size={14} />
            <span className="ss-opt-text">
              {formatSignedNumber(lastStageReward?.gemsEarned ?? 20)}
            </span>
          </span>
        </div>
        <PostMatchStatsGrid runStats={runStats} />
        <div className="w-full flex flex-col gap-2.5">
          <GameButton
            variant="emerald"
            size="lg"
            rivets
            title="Advance to the next sanctuary estate in the campaign"
            onClick={onNextStoryHouse}
            className="w-full"
          >
            <Play size={20} />
            <span>NEXT SANCTUARY</span>
          </GameButton>
          <div className="w-full grid grid-cols-2 gap-2.5">
            <GameButton
              variant="sky"
              size="md"
              title="Keep defending this sanctuary into infinite Endless rounds"
              onClick={onContinueEndless}
            >
              <InfinityBadgeIcon size={18} color="#e0f2fe" />
              <span>Endless</span>
            </GameButton>
            <GameButton
              variant="ironBrass"
              size="md"
              title="Preview your 3D Sanctuary & spend Star Gems on Sanctuary Upgrades"
              onClick={onOpenUpgrades}
            >
              <Home size={16} className="text-amber-300" />
              <span>Upgrades ({formatNumber(starGems)})</span>
            </GameButton>
          </div>
        </div>
      </div>
    </MenuOverlay>
  )
}

function VictoryOverlay({
  isDailyMode,
  score,
  lastStageReward,
  runStats,
  onContinueEndless,
  onPlayAgain,
  onQuitToMenu,
}: {
  isDailyMode: boolean
  score: number
  lastStageReward: StageWinReward | null
  runStats: RunStatsSummary
  onContinueEndless: () => void
  onPlayAgain: () => void
  onQuitToMenu: () => void
}) {
  return (
    <MenuOverlay tone="victory" zIndex={40}>
      <div
        className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border-2 border-[#d4af37]/75 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-center"
        style={{
          ...GAME_PANEL_STYLE,
          backgroundImage:
            'linear-gradient(180deg, rgba(22, 40, 35, 0.97) 0%, rgba(12, 18, 17, 0.99) 100%)',
        }}
      >
        <OrnamentalCorners color="#d4af37" />
        <div className="[@media(max-height:450px)]:hidden">
          <VictoryTrophyCrest size={58} />
        </div>
        <h2
          className="text-3xl [@media(max-height:450px)]:text-2xl font-black text-[#e8cf8a] tracking-[0.04em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          {isDailyMode ? 'Daily Challenge Won!' : 'All Sanctuaries Safe!'}
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#d4af37" />
        </div>
        <div className="flex items-center justify-center gap-2">
          {[1, 2, 3].map((sIdx) => (
            <MasteryStarIcon key={sIdx} filled={sIdx <= (lastStageReward?.stars ?? 3)} size={36} />
          ))}
        </div>
        <div
          className="ss-chip h-[30px] px-3.5 rounded-lg border border-[#d4af37]/45 flex items-center justify-center gap-3 text-sm text-[#e8f5f0] font-bold leading-none tabular-nums"
          style={{ ...VICTORIAN_CHIP_STYLE, fontFamily: THEME.displayFont }}
        >
          <span
            className="inline-flex items-center justify-center gap-1.5 leading-none"
            title="Final Score"
          >
            <Trophy size={14} className="text-[#d4af37]" />
            <span className="ss-opt-text">{formatNumber(score)}</span>
          </span>
          <span className="w-px h-3.5 bg-[#d4af37]/35 shrink-0" />
          <span
            className="inline-flex items-center justify-center gap-1 leading-none text-[#c8e0f0]"
            title="Star Gems earned"
          >
            <StarGemIcon size={14} />
            <span className="ss-opt-text">
              {formatSignedNumber(lastStageReward?.gemsEarned ?? 30)}
            </span>
          </span>
        </div>
        <PostMatchStatsGrid runStats={runStats} />
        <div className="w-full flex flex-col gap-2.5">
          <GameButton
            variant="sky"
            size="lg"
            rivets
            title="Continue into infinite Endless Freeplay with all current towers"
            onClick={onContinueEndless}
            className="w-full"
          >
            <InfinityBadgeIcon size={22} color="#e0f2fe" />
            <span>KEEP PLAYING ENDLESS</span>
          </GameButton>
          <div className="w-full grid grid-cols-2 gap-2.5">
            <GameButton
              variant="gold"
              size="md"
              title="Start a fresh campaign run from Estate #1"
              onClick={onPlayAgain}
            >
              <RotateCw size={17} />
              <span>Play Again</span>
            </GameButton>
            <GameButton
              variant="ironBrass"
              size="md"
              title="Return to the main Estate Hub"
              onClick={onQuitToMenu}
            >
              <Home size={17} className="text-amber-300" />
              <span>Main Menu</span>
            </GameButton>
          </div>
        </div>
      </div>
    </MenuOverlay>
  )
}

function GameOverOverlay({
  score,
  wave,
  totalWaves,
  isEndless,
  runStats,
  onTryAgain,
  onQuitToMenu,
}: {
  score: number
  wave: number
  totalWaves: number
  isEndless: boolean
  runStats: RunStatsSummary
  onTryAgain: () => void
  onQuitToMenu: () => void
}) {
  return (
    <MenuOverlay tone="danger" zIndex={40}>
      <div
        className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border-2 border-[#c9546b]/70 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-center"
        style={{
          ...GAME_PANEL_STYLE,
          backgroundImage:
            'linear-gradient(180deg, rgba(46, 15, 24, 0.97) 0%, rgba(20, 7, 12, 0.99) 100%)',
        }}
      >
        <OrnamentalCorners color="#c9546b" />
        <div className="[@media(max-height:450px)]:hidden">
          <DefeatLanternCrest size={54} />
        </div>
        <h2
          className="text-3xl [@media(max-height:450px)]:text-2xl font-black text-[#e898a7] tracking-[0.04em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          Sanctuary Breached!
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#c9546b" />
        </div>
        <div
          className="ss-chip h-[30px] px-3.5 rounded-lg border border-[#c9546b]/45 flex items-center justify-center gap-3 text-sm text-[#f7dce1] font-bold leading-none tabular-nums"
          style={{ ...VICTORIAN_CHIP_STYLE, fontFamily: THEME.displayFont }}
        >
          <span
            className="inline-flex items-center justify-center gap-1.5 leading-none"
            title="Final Score"
          >
            <Trophy size={14} className="text-[#d4af37]" />
            <span className="ss-opt-text">{formatNumber(score)}</span>
          </span>
          <span className="w-px h-3.5 bg-[#c9546b]/35 shrink-0" />
          <span className="ss-opt-text">
            Rd {formatNumber(wave)}
            {isEndless ? ' (Endless)' : `/${formatNumber(totalWaves)}`}
          </span>
        </div>
        <PostMatchStatsGrid runStats={runStats} labelColor="#c99aa3" />
        <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2.5">
          <GameButton
            variant="crimson"
            size="lg"
            rivets
            title="Retry defending this sanctuary from Round 1"
            onClick={onTryAgain}
            className="w-full"
          >
            <RotateCw size={20} />
            <span>TRY AGAIN</span>
          </GameButton>
          <GameButton
            variant="ironBrass"
            size="md"
            title="Return to the main Estate Hub"
            onClick={onQuitToMenu}
            className="w-full [@media(max-height:450px)]:h-[44px]"
          >
            <Home size={18} className="text-amber-300" />
            <span>Main Menu</span>
          </GameButton>
        </div>
      </div>
    </MenuOverlay>
  )
}

/** Stage outcome overlays: Level Complete, Victory, and Game Over. */
export function StageOutcomeOverlays({
  status,
  hideForUpgrades,
  isDailyMode,
  score,
  wave,
  totalWaves,
  isEndless,
  starGems,
  lastStageReward,
  runStats,
  onNextStoryHouse,
  onContinueEndless,
  onOpenUpgrades,
  onPlayAgain,
  onTryAgain,
  onQuitToMenu,
}: {
  status: string
  hideForUpgrades: boolean
  isDailyMode: boolean
  score: number
  wave: number
  totalWaves: number
  isEndless: boolean
  starGems: number
  lastStageReward: StageWinReward | null
  runStats: RunStatsSummary
  onNextStoryHouse: () => void
  onContinueEndless: () => void
  onOpenUpgrades: () => void
  onPlayAgain: () => void
  onTryAgain: () => void
  onQuitToMenu: () => void
}) {
  if (status === 'LEVEL_COMPLETE' && !hideForUpgrades) {
    return (
      <LevelCompleteOverlay
        score={score}
        starGems={starGems}
        lastStageReward={lastStageReward}
        runStats={runStats}
        onNextStoryHouse={onNextStoryHouse}
        onContinueEndless={onContinueEndless}
        onOpenUpgrades={onOpenUpgrades}
      />
    )
  }

  if (status === 'VICTORY') {
    return (
      <VictoryOverlay
        isDailyMode={isDailyMode}
        score={score}
        lastStageReward={lastStageReward}
        runStats={runStats}
        onContinueEndless={onContinueEndless}
        onPlayAgain={onPlayAgain}
        onQuitToMenu={onQuitToMenu}
      />
    )
  }

  if (status === 'GAME_OVER') {
    return (
      <GameOverOverlay
        score={score}
        wave={wave}
        totalWaves={totalWaves}
        isEndless={isEndless}
        runStats={runStats}
        onTryAgain={onTryAgain}
        onQuitToMenu={onQuitToMenu}
      />
    )
  }

  return null
}
