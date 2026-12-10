import { Info, Play, Trophy } from 'lucide-react'
import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { formatNumber, formatRatio, formatSignedNumber } from '../../../shared/utils/format.ts'
import { MANOR_TROPHIES, type RelicDef } from '../../config/catalog.ts'
import type { MapLayoutDef } from '../../config/maps.ts'
import { getConfig } from '../../config/rules.ts'
import type { CareerRankInfo, DailyContract, DailyHauntProfile } from '../../types.ts'
import { MoonbellTitleArtwork } from '../chrome/TitleArtwork.tsx'
import {
  VICTORIAN_BTN_PRIMARY,
  VICTORIAN_BTN_SECONDARY,
  VICTORIAN_BTN_STEPPER,
  VICTORIAN_PANEL,
  VictorianModalFrame,
} from '../chrome/Tokens.tsx'
import { MoonShardIcon } from '../icons/GameplayIcons.tsx'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  VictorianRule,
  WingEmblemIcon,
} from '../icons/UiChromeIcons.tsx'
import { ContractCrestIcon } from '../icons/UpgradeRelicIcons.tsx'
import { DISPLAY_FONT_STYLE, formatShortDate, RelicSelectorCard } from './SharedCards.tsx'

function WingSelectorCard({
  activeRoom,
  onPrevWing,
  onNextWing,
}: {
  activeRoom: MapLayoutDef
  onPrevWing: () => void
  onNextWing: () => void
}) {
  return (
    <div
      className={`${VICTORIAN_PANEL} min-h-[60px] sm:min-h-[66px] flex items-center justify-between gap-2 sm:gap-3 px-2 sm:px-3 py-2`}
    >
      <button
        type="button"
        aria-label="Previous Manor Wing"
        title={`Previous Manor Wing (current: Night ${activeRoom.shift} · ${activeRoom.roomName})`}
        onClick={onPrevWing}
        className={VICTORIAN_BTN_STEPPER}
      >
        <ChevronLeftIcon size={17} className="text-[#fae4a4]" />
      </button>
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <span className="max-[350px]:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] bg-[#1d1433] border border-[#d4a24c]/50 flex items-center justify-center shrink-0">
          <WingEmblemIcon shift={activeRoom.shift} size={21} className="block" />
        </span>
        <div className="flex flex-col justify-center items-start gap-0.5 min-w-0 flex-1">
          <span
            className="w-full text-left text-[12px] sm:text-[13px] font-bold leading-snug tracking-[0.02em] text-[#fff8ea]"
            style={DISPLAY_FONT_STYLE}
          >
            Night {activeRoom.shift} · {activeRoom.roomName}
          </span>
          <span className="w-full text-left text-[11.5px] sm:text-[12px] leading-snug text-[#e2d3b5]">
            {activeRoom.layoutTag}
          </span>
        </div>
      </div>
      <button
        type="button"
        aria-label="Next Manor Wing"
        title={`Next Manor Wing (current: Night ${activeRoom.shift} · ${activeRoom.roomName})`}
        onClick={onNextWing}
        className={VICTORIAN_BTN_STEPPER}
      >
        <ChevronRightIcon size={17} className="text-[#fae4a4]" />
      </button>
    </div>
  )
}

function DailyContractsSection({
  dailyProfile,
  contracts,
}: {
  dailyProfile: DailyHauntProfile
  contracts: readonly DailyContract[]
}) {
  return (
    <div className="[@media(max-height:450px)]:hidden w-full pt-1 sm:pt-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1 mb-2 text-[11px] sm:text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#e6d5b8]">
        <span className="mb-display-text" style={DISPLAY_FONT_STYLE}>
          Daily Contracts · {formatShortDate(dailyProfile.dateKey)}
        </span>
        <span className="text-[#89f2e4] normal-case tracking-normal text-[11.5px] sm:text-[12.5px] font-semibold leading-snug">
          {dailyProfile.forecastBonus}
        </span>
      </div>
      <div className={`${VICTORIAN_PANEL} divide-y divide-[#c89643]/25 overflow-hidden`}>
        {contracts.map((c) => (
          <div
            key={c.id}
            className="min-h-[38px] sm:min-h-[42px] py-2 flex items-center justify-between gap-3 px-3 sm:px-4 text-[12.5px] sm:text-[13.5px] text-[#fff6e5]"
          >
            <span className="flex items-center gap-2.5 min-w-0 flex-1">
              <ContractCrestIcon size={13} className="block shrink-0" />
              <span className="font-medium leading-snug">{c.label}</span>
            </span>
            <span
              className="flex items-center justify-end gap-1.5 min-w-[46px] text-[#fae4a4] font-bold text-[12px] tabular-nums shrink-0"
              style={DISPLAY_FONT_STYLE}
            >
              <MoonShardIcon size={12} className="block shrink-0" />
              <span className="mb-display-text">{formatSignedNumber(c.rewardShards)}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Title & launch lobby modal for Moonbell Manor. */
export function StartModal({
  dailyProfile,
  rankInfo,
  unlockedTrophies,
  activeRoom,
  equippedRelic,
  contracts,
  onPrevWing,
  onNextWing,
  onCycleRelic,
  onStart,
  onOpenLedger,
  onOpenGuide,
}: {
  dailyProfile: DailyHauntProfile
  rankInfo: CareerRankInfo
  unlockedTrophies: number
  activeRoom: MapLayoutDef
  equippedRelic: RelicDef
  contracts: readonly DailyContract[]
  onPrevWing: () => void
  onNextWing: () => void
  onCycleRelic: (dir: 1 | -1) => void
  onStart: () => void
  onOpenLedger: () => void
  onOpenGuide: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={40}>
      <VictorianModalFrame tone="manor">
        <div className="text-center flex flex-col items-center w-full">
          <MoonbellTitleArtwork
            moonPhase={dailyProfile.moonPhaseName}
            forecast={dailyProfile.forecastName}
          />
          <h1
            className="hidden [@media(max-height:450px)]:block text-[21px] font-bold text-[#f6da92] leading-tight tracking-[0.06em]"
            style={DISPLAY_FONT_STYLE}
          >
            {getConfig('title')}
          </h1>
          <p className="text-[12px] sm:text-[13px] font-medium text-[#d8cbe6] mt-2 sm:mt-2.5 leading-snug">
            Rank {formatNumber(rankInfo.current.rank)} · {rankInfo.current.title} ·{' '}
            {formatRatio(unlockedTrophies, MANOR_TROPHIES.length)} Trophies
          </p>
          <VictorianRule className="hidden [@media(min-height:740px)]:flex max-w-[230px] mt-2.5" />
        </div>

        <div className="[@media(max-height:450px)]:hidden w-full flex flex-col gap-2 sm:gap-2.5">
          <WingSelectorCard
            activeRoom={activeRoom}
            onPrevWing={onPrevWing}
            onNextWing={onNextWing}
          />
          <RelicSelectorCard relic={equippedRelic} onCycle={onCycleRelic} />
        </div>

        <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2.5 sm:gap-3 pt-0.5 items-stretch">
          <button
            type="button"
            title={`Begin Night ${activeRoom.shift} in ${activeRoom.roomName}`}
            onClick={onStart}
            data-testid="start-button"
            style={DISPLAY_FONT_STYLE}
            className={`h-full ${VICTORIAN_BTN_PRIMARY}`}
          >
            <Play size={15} className="block shrink-0" />
            <span className="mb-display-text">Begin Shift</span>
          </button>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 h-full">
            <button
              type="button"
              title="Open Manor Ledger (Spirits & Trophies)"
              onClick={onOpenLedger}
              style={DISPLAY_FONT_STYLE}
              className={`h-full ${VICTORIAN_BTN_SECONDARY}`}
            >
              <Trophy size={14} className="block shrink-0 text-[#e6b04c]" />
              <span className="mb-display-text">Ledger</span>
            </button>
            <button
              type="button"
              title="Open Caretaker Guide (controls & rituals)"
              onClick={onOpenGuide}
              style={DISPLAY_FONT_STYLE}
              className={`h-full ${VICTORIAN_BTN_SECONDARY}`}
            >
              <Info size={14} className="block shrink-0 text-[#4ad4c4]" />
              <span className="mb-display-text">Guide</span>
            </button>
          </div>
        </div>

        <DailyContractsSection dailyProfile={dailyProfile} contracts={contracts} />
      </VictorianModalFrame>
    </MenuOverlay>
  )
}
