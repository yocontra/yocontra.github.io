import { Home, Play, RotateCw, Trophy } from 'lucide-react'
import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { formatNumber } from '../../../shared/utils/format.ts'
import type { CareerRankInfo } from '../../types.ts'
import {
  VICTORIAN_BTN_PRIMARY,
  VICTORIAN_BTN_SECONDARY,
  VICTORIAN_PANEL,
  VictorianModalFrame,
} from '../chrome/Tokens.tsx'
import { ManorLanternCrest, VictorianRule } from '../icons/UiChromeIcons.tsx'
import { StarMedallionIcon } from '../icons/UpgradeRelicIcons.tsx'
import { DISPLAY_FONT_STYLE } from './SharedCards.tsx'

/** Harmony-depleted game-over modal. */
export function GameOverModal({
  moonCycle,
  level,
  roomName,
  score,
  onTryAgain,
  onBackToLobby,
}: {
  moonCycle: number
  level: number
  roomName: string
  score: number
  onTryAgain: () => void
  onBackToLobby: () => void
}) {
  return (
    <MenuOverlay tone="danger" zIndex={40}>
      <VictorianModalFrame tone="danger">
        <h2
          className="text-[24px] sm:text-[28px] [@media(max-height:450px)]:text-[20px] font-bold text-[#f4a4b6] leading-tight tracking-[0.06em] text-center"
          style={DISPLAY_FONT_STYLE}
        >
          Harmony Lost
        </h2>
        <VictorianRule className="[@media(max-height:450px)]:hidden max-w-[200px] -mt-1" />
        <div className={`${VICTORIAN_PANEL} grid grid-cols-2 divide-x divide-[#c89643]/25 py-2.5`}>
          <div className="flex flex-col items-center justify-center px-2">
            <span
              className="text-[14px] sm:text-[15px] font-bold text-[#f4a4b6]"
              style={DISPLAY_FONT_STYLE}
            >
              Cycle {moonCycle} · Night {level}
            </span>
            <span className="text-[11px] text-[#cbb692] mt-0.5">{roomName}</span>
          </div>
          <div className="flex flex-col items-center justify-center px-2">
            <span
              className="text-[15px] sm:text-[17px] font-bold text-[#f6da92] tabular-nums"
              style={DISPLAY_FONT_STYLE}
            >
              {formatNumber(score)}
            </span>
            <span className="text-[11px] text-[#cbb692] mt-0.5">Final Score</span>
          </div>
        </div>
        <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2.5 items-stretch">
          <button
            type="button"
            title="Retry this shift from the beginning"
            onClick={onTryAgain}
            style={DISPLAY_FONT_STYLE}
            className={`h-full ${VICTORIAN_BTN_PRIMARY}`}
          >
            <RotateCw size={15} className="block shrink-0" />
            <span className="mb-display-text">Try Again</span>
          </button>
          <button
            type="button"
            title="Return to the Manor title lobby"
            onClick={onBackToLobby}
            style={DISPLAY_FONT_STYLE}
            className={`h-full w-full ${VICTORIAN_BTN_SECONDARY}`}
          >
            <Home size={14} className="block shrink-0 text-[#e6b04c]" />
            <span className="mb-display-text">Back to Lobby</span>
          </button>
        </div>
      </VictorianModalFrame>
    </MenuOverlay>
  )
}

/** Endless Moon Cycle mastery victory modal. */
export function VictoryModal({
  moonCycle,
  score,
  rankInfo,
  onEnterNextCycle,
  onPlayAgain,
  onOpenLedger,
}: {
  moonCycle: number
  score: number
  rankInfo: CareerRankInfo
  onEnterNextCycle: () => void
  onPlayAgain: () => void
  onOpenLedger: () => void
}) {
  return (
    <MenuOverlay tone="victory" zIndex={40}>
      <VictorianModalFrame tone="victory">
        <div className="flex items-center justify-center gap-2">
          <StarMedallionIcon size={24} filled />
          <ManorLanternCrest size={48} />
          <StarMedallionIcon size={24} filled />
        </div>
        <h2
          className="text-[22px] sm:text-[26px] [@media(max-height:450px)]:text-[19px] font-bold text-[#f6da92] leading-tight tracking-[0.06em] text-center"
          style={DISPLAY_FONT_STYLE}
        >
          Moon Cycle {moonCycle} Mastered
        </h2>
        <VictorianRule className="[@media(max-height:450px)]:hidden max-w-[200px] -mt-1" />
        <div className={`${VICTORIAN_PANEL} grid grid-cols-2 divide-x divide-[#c89643]/25 py-2.5`}>
          <div className="flex flex-col items-center justify-center px-2">
            <span
              className="text-[16px] sm:text-[18px] font-bold text-[#f6da92] tabular-nums"
              style={DISPLAY_FONT_STYLE}
            >
              {formatNumber(score)}
            </span>
            <span className="text-[11px] text-[#cbb692] mt-0.5">Total Score</span>
          </div>
          <div className="flex flex-col items-center justify-center px-2">
            <span
              className="text-[13.5px] sm:text-[15px] font-bold text-[#6ee7d8]"
              style={DISPLAY_FONT_STYLE}
            >
              Rank {formatNumber(rankInfo.current.rank)}
            </span>
            <span className="text-[11.5px] text-[#e6d5b8] mt-0.5 text-center leading-snug">
              {rankInfo.current.title}
            </span>
          </div>
        </div>
        <div className="w-full flex flex-col gap-2">
          <button
            type="button"
            title={`Advance to Moon Cycle ${moonCycle + 1} with all upgrades, relics, and bonds`}
            onClick={onEnterNextCycle}
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_PRIMARY}
          >
            <Play size={15} className="block shrink-0" />
            <span className="mb-display-text">Enter Moon Cycle {moonCycle + 1}</span>
          </button>
          <p className="[@media(max-height:450px)]:hidden text-[12px] italic text-[#89e8dc]/85 text-center -mt-0.5">
            Carries over all Manor Upgrades, Relics &amp; Spirit Bonds
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              title="Start a fresh run from Night 1"
              onClick={onPlayAgain}
              style={DISPLAY_FONT_STYLE}
              className={VICTORIAN_BTN_SECONDARY}
            >
              <RotateCw size={14} className="block shrink-0 text-[#e6b04c]" />
              <span className="mb-display-text">Play Again</span>
            </button>
            <button
              type="button"
              title="Open Manor Ledger (Spirits & Trophies)"
              onClick={onOpenLedger}
              style={DISPLAY_FONT_STYLE}
              className={VICTORIAN_BTN_SECONDARY}
            >
              <Trophy size={14} className="block shrink-0 text-[#e6b04c]" />
              <span className="mb-display-text">Ledger</span>
            </button>
          </div>
        </div>
      </VictorianModalFrame>
    </MenuOverlay>
  )
}
