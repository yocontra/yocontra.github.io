import { Home, Info, Play, RotateCw, Settings, Trophy, Volume2, VolumeX, Zap } from 'lucide-react'
import React from 'react'
import {
  ALL_GHOST_ARCHETYPES,
  getConfig,
  getUpgradeCost,
  GHOST_CATALOG,
  INN_UPGRADES,
  KEEPSAKE_META,
  MANOR_TROPHIES,
  MAX_BOND_LEVEL,
  MAX_UPGRADE_LEVEL,
  type RelicDef,
  TEA_META,
  THEME,
} from './constants'
import {
  GhostlightTitleArtwork,
  VICTORIAN_BTN_DANGER,
  VICTORIAN_BTN_PRIMARY,
  VICTORIAN_BTN_SECONDARY,
  VICTORIAN_BTN_STEPPER,
  VICTORIAN_BTN_TEAL,
  VICTORIAN_PANEL,
  VictorianModalFrame,
} from './GameGraphics'
import {
  CheckIcon,
  CheckSealIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ContractCrestIcon,
  GhostPortraitBadge,
  HarmonyHeartIcon,
  HearthBlessIcon,
  KeepsakeIcon,
  ManorLanternCrest,
  MoonShardIcon,
  PoltergeistIcon,
  RelicCharmIcon,
  StarMedallionIcon,
  TeaIcon,
  TrophyBadgeIcon,
  UpgradeIcon,
  VictorianRule,
  WingEmblemIcon,
} from './GameIcons'
import { haptics } from './haptics'
import type { MapLayoutDef } from './MapLayouts'
import type {
  CareerRankInfo,
  CareerStats,
  DailyContract,
  DailyHauntProfile,
  GuestbookBonds,
  InnUpgradeId,
  InnUpgrades,
  LedgerTab,
  ShiftSummary,
} from './types'
import { formatNumber, formatRatio, formatSignedNumber } from './utils'
import { gameAudio, MenuOverlay } from './utils/helper'

const DISPLAY_FONT_STYLE = { fontFamily: THEME.displayFont }

const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

function formatShortDate(dateKey: string): string {
  const parts = dateKey.split('-')
  if (parts.length !== 3) return dateKey
  const monthIdx = Number(parts[1]) - 1
  const dayNum = Number(parts[2])
  if (monthIdx < 0 || monthIdx > 11 || !Number.isFinite(dayNum)) return dateKey
  return `${MONTH_ABBR[monthIdx]} ${dayNum}`
}

/** Reusable Relic stepper shared between Start Modal and Between-Shift Workshop. */
function RelicSelectorCard({
  relic,
  onCycle,
  className = '',
}: {
  relic: RelicDef
  onCycle: (dir: 1 | -1) => void
  className?: string
}) {
  return (
    <div
      className={`${VICTORIAN_PANEL} min-h-[62px] sm:min-h-[66px] flex items-center justify-between gap-2 sm:gap-3 px-2 sm:px-3 py-2 ${className}`}
    >
      <button
        type="button"
        aria-label="Previous Relic"
        onClick={() => onCycle(-1)}
        className={VICTORIAN_BTN_STEPPER}
      >
        <ChevronLeftIcon size={17} className="text-[#fae4a4]" />
      </button>
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <span className="max-[350px]:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] bg-[#1d1433] border border-[#d4a24c]/50 flex items-center justify-center shrink-0">
          <RelicCharmIcon id={relic.id} size={21} color={relic.accent} className="block" />
        </span>
        <div className="flex flex-col justify-center items-start gap-0.5 min-w-0 flex-1">
          <span
            className="w-full text-left text-[12px] sm:text-[13px] font-bold leading-snug tracking-[0.02em] text-[#fff8ea]"
            style={DISPLAY_FONT_STYLE}
          >
            {relic.name}
          </span>
          <span className="w-full text-left text-[11.5px] sm:text-[12px] leading-snug text-[#ded6eb]">
            {relic.effect}
          </span>
        </div>
      </div>
      <button
        type="button"
        aria-label="Next Relic"
        onClick={() => onCycle(1)}
        className={VICTORIAN_BTN_STEPPER}
      >
        <ChevronRightIcon size={17} className="text-[#fae4a4]" />
      </button>
    </div>
  )
}

// ============================================================================
// 1. START MODAL
// ============================================================================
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
          <GhostlightTitleArtwork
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
          <div
            className={`${VICTORIAN_PANEL} min-h-[60px] sm:min-h-[66px] flex items-center justify-between gap-2 sm:gap-3 px-2 sm:px-3 py-2`}
          >
            <button
              type="button"
              aria-label="Previous Manor Wing"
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
              onClick={onNextWing}
              className={VICTORIAN_BTN_STEPPER}
            >
              <ChevronRightIcon size={17} className="text-[#fae4a4]" />
            </button>
          </div>

          <RelicSelectorCard relic={equippedRelic} onCycle={onCycleRelic} />
        </div>

        <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2.5 sm:gap-3 pt-0.5">
          <button
            type="button"
            onClick={onStart}
            autoFocus
            data-testid="start-button"
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_PRIMARY}
          >
            <Play size={15} className="block shrink-0" />
            <span className="gl-display-text">Begin Shift</span>
          </button>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onOpenLedger}
              style={DISPLAY_FONT_STYLE}
              className={VICTORIAN_BTN_SECONDARY}
            >
              <Trophy size={14} className="block shrink-0 text-[#e6b04c]" />
              <span className="gl-display-text">Ledger</span>
            </button>
            <button
              type="button"
              onClick={onOpenGuide}
              style={DISPLAY_FONT_STYLE}
              className={VICTORIAN_BTN_SECONDARY}
            >
              <Info size={14} className="block shrink-0 text-[#4ad4c4]" />
              <span className="gl-display-text">Guide</span>
            </button>
          </div>
        </div>

        <div className="[@media(max-height:450px)]:hidden w-full pt-1 sm:pt-1.5">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1 mb-2 text-[11px] sm:text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#e6d5b8]">
            <span className="gl-display-text" style={DISPLAY_FONT_STYLE}>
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
                  <span className="gl-display-text">{formatSignedNumber(c.rewardShards)}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </VictorianModalFrame>
    </MenuOverlay>
  )
}

// ============================================================================
// 2. PAUSE / GAME MENU MODAL
// ============================================================================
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
            Inn Paused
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
          autoFocus
          onClick={onResume}
          style={DISPLAY_FONT_STYLE}
          className={VICTORIAN_BTN_PRIMARY}
        >
          <Play size={15} className="block shrink-0" />
          <span className="gl-display-text">Resume Shift</span>
        </button>

        <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
          <button
            type="button"
            onClick={onTryAgain}
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_SECONDARY}
          >
            <RotateCw size={14} className="block shrink-0 text-[#e6b04c]" />
            <span className="gl-display-text">Try Level Again</span>
          </button>

          <button
            type="button"
            onClick={onQuitToMenu}
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_DANGER}
          >
            <Home size={14} className="block shrink-0 text-[#fda4af]" />
            <span className="gl-display-text">Quit to Menu</span>
          </button>

          <div className="col-span-2 grid grid-cols-3 gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onToggleSfx}
              style={DISPLAY_FONT_STYLE}
              className={`min-h-[42px] px-1.5 sm:px-2 py-1.5 rounded-[11px] border font-bold text-[10.5px] sm:text-[11.5px] tracking-[0.04em] uppercase transition-all active:translate-y-[1px] flex items-center justify-center gap-1.5 ${
                !isSfxMuted
                  ? 'gl-btn-secondary border-[#d4a24c]/65'
                  : 'gl-btn-muted border-[#c89643]/30'
              }`}
            >
              {isSfxMuted ? (
                <VolumeX size={13} className="block shrink-0 text-[#c9bddb]" />
              ) : (
                <Volume2 size={13} className="block shrink-0 text-[#5eead4]" />
              )}
              <span className="gl-display-text">SFX</span>
              <span
                className={`max-[350px]:hidden w-1.5 h-1.5 rounded-full shrink-0 ${
                  !isSfxMuted ? 'bg-[#4ad4c4] shadow-[0_0_6px_#4ad4c4]' : 'bg-[#7d7096]'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={onToggleMusic}
              style={DISPLAY_FONT_STYLE}
              className={`min-h-[42px] px-1.5 sm:px-2 py-1.5 rounded-[11px] border font-bold text-[10.5px] sm:text-[11.5px] tracking-[0.04em] uppercase transition-all active:translate-y-[1px] flex items-center justify-center gap-1.5 ${
                !isMusicMuted
                  ? 'gl-btn-secondary border-[#d4a24c]/65'
                  : 'gl-btn-muted border-[#c89643]/30'
              }`}
            >
              {isMusicMuted ? (
                <VolumeX size={13} className="block shrink-0 text-[#c9bddb]" />
              ) : (
                <Volume2 size={13} className="block shrink-0 text-[#5eead4]" />
              )}
              <span className="gl-display-text">Music</span>
              <span
                className={`max-[350px]:hidden w-1.5 h-1.5 rounded-full shrink-0 ${
                  !isMusicMuted ? 'bg-[#4ad4c4] shadow-[0_0_6px_#4ad4c4]' : 'bg-[#7d7096]'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={onToggleHaptics}
              style={DISPLAY_FONT_STYLE}
              className={`min-h-[42px] px-1.5 sm:px-2 py-1.5 rounded-[11px] border font-bold text-[10.5px] sm:text-[11.5px] tracking-[0.04em] uppercase transition-all active:translate-y-[1px] flex items-center justify-center gap-1.5 ${
                hapticsOn
                  ? 'gl-btn-secondary border-[#d4a24c]/65'
                  : 'gl-btn-muted border-[#c89643]/30'
              }`}
            >
              <Zap
                size={13}
                className={`block shrink-0 ${hapticsOn ? 'text-[#f6da92]' : 'text-[#c9bddb]'}`}
              />
              <span className="gl-display-text">Haptics</span>
              <span
                className={`max-[350px]:hidden w-1.5 h-1.5 rounded-full shrink-0 ${
                  hapticsOn ? 'bg-[#f6da92] shadow-[0_0_6px_#f6da92]' : 'bg-[#7d7096]'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleAssist}
            style={DISPLAY_FONT_STYLE}
            className={assistOn ? VICTORIAN_BTN_TEAL : VICTORIAN_BTN_SECONDARY}
          >
            <Settings
              size={14}
              className={`block shrink-0 ${assistOn ? 'text-[#89f2e4]' : 'text-[#f6da92]'}`}
            />
            <span className="gl-display-text">
              Assist:{' '}
              <span className="inline-block min-w-[24px] text-left">{assistOn ? 'On' : 'Off'}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_SECONDARY}
          >
            <Info size={14} className="block shrink-0 text-[#4ad4c4]" />
            <span className="gl-display-text">Guide</span>
          </button>
        </div>
      </VictorianModalFrame>
    </MenuOverlay>
  )
}

// ============================================================================
// 3. BETWEEN-SHIFT RESTORATION WORKSHOP MODAL (LEVEL_COMPLETE)
// ============================================================================
export function ShiftCompleteModal({
  shiftSummary,
  nextRoom,
  contracts,
  moonShards,
  upgrades,
  equippedRelic,
  onStartNextShift,
  onClaimContract,
  onBuyUpgrade,
  onCycleRelic,
}: {
  shiftSummary: ShiftSummary
  nextRoom: MapLayoutDef
  contracts: readonly DailyContract[]
  moonShards: number
  upgrades: InnUpgrades
  equippedRelic: RelicDef
  onStartNextShift: () => void
  onClaimContract: (id: DailyContract['id']) => void
  onBuyUpgrade: (id: InnUpgradeId) => void
  onCycleRelic: (dir: 1 | -1) => void
}) {
  return (
    <MenuOverlay tone="victory" zIndex={40}>
      <VictorianModalFrame tone="victory">
        <div className="text-center flex flex-col items-center w-full">
          <div className="flex items-center justify-center gap-1.5 mb-0.5">
            {[1, 2, 3].map((idx) => (
              <StarMedallionIcon key={idx} size={22} filled={idx <= shiftSummary.stars} />
            ))}
          </div>
          <h2
            className="text-[21px] sm:text-[24px] [@media(max-height:450px)]:text-[18px] font-bold text-[#f6da92] leading-tight tracking-[0.06em]"
            style={DISPLAY_FONT_STYLE}
          >
            {shiftSummary.moonCycle > 1
              ? `Cycle ${shiftSummary.moonCycle} · Shift ${shiftSummary.shift}`
              : `Shift ${shiftSummary.shift} Complete`}
          </h2>
          <VictorianRule className="[@media(max-height:450px)]:hidden max-w-[200px] my-1.5" />
          <div
            className={`[@media(max-height:450px)]:hidden ${VICTORIAN_PANEL} grid grid-cols-4 divide-x divide-[#c89643]/20 py-2 mt-1`}
          >
            {(
              [
                ['Served', formatNumber(shiftSummary.servedCount), 'text-[#f7e7c4]'],
                ['Blessed', formatNumber(shiftSummary.blessedCount), 'text-[#f6da92]'],
                ['Duos', formatNumber(shiftSummary.duoCount), 'text-[#d8b4fe]'],
                ['Earned', `${formatSignedNumber(shiftSummary.xpEarned)} XP`, 'text-[#6ee7d8]'],
              ] as const
            ).map(([lbl, val, valClass]) => (
              <div key={lbl} className="flex flex-col items-center justify-center px-1">
                <span
                  className={`text-[12px] sm:text-[13.5px] font-bold tabular-nums leading-tight ${valClass}`}
                  style={DISPLAY_FONT_STYLE}
                >
                  {val}
                </span>
                <span className="text-[10px] text-[#cbb692] leading-tight mt-0.5">{lbl}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="w-full flex flex-col items-center gap-1">
          <button
            type="button"
            autoFocus
            onClick={onStartNextShift}
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_PRIMARY}
          >
            <Play size={15} className="block shrink-0" />
            <span className="gl-display-text">Next: {nextRoom.roomName}</span>
          </button>
          <span className="[@media(max-height:450px)]:hidden text-[12px] italic text-[#cbb692]">
            {nextRoom.layoutTag}
          </span>
        </div>

        {contracts.some((c) => c.progress >= c.target) && (
          <div className="w-full flex flex-col gap-1.5">
            {contracts
              .filter((c) => c.progress >= c.target)
              .map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={c.claimed}
                  onClick={() => onClaimContract(c.id)}
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-[11px] border text-[13px] font-semibold flex items-center justify-between gap-2.5 transition-colors text-left ${
                    c.claimed
                      ? 'gl-btn-muted border-[#4ad4c4]/40 cursor-default'
                      : 'gl-btn-teal active:translate-y-[1px] border-[#5eead4]/75'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0 flex-1">
                    <ContractCrestIcon size={13} className="block shrink-0" />
                    <span className="leading-snug">{c.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {c.claimed ? (
                      <span
                        className="inline-flex items-center gap-1 px-2.5 h-[24px] rounded-[6px] bg-[#144340] border border-[#5eead4]/55 text-[10px] font-bold uppercase tracking-[0.06em] text-[#ccfbf1]"
                        style={DISPLAY_FONT_STYLE}
                      >
                        <CheckSealIcon size={12} className="block shrink-0" />
                        <span className="gl-display-text">Claimed</span>
                      </span>
                    ) : (
                      <>
                        <span
                          className="inline-flex items-center justify-center px-2.5 h-[24px] rounded-[6px] bg-[#fae8ad] text-[10px] font-bold uppercase tracking-[0.06em] text-[#140a02]"
                          style={DISPLAY_FONT_STYLE}
                        >
                          <span className="gl-display-text">Claim</span>
                        </span>
                        <span
                          className="flex items-center gap-1 min-w-[40px] justify-end text-[#fae4a4] text-[12px] font-bold tabular-nums"
                          style={DISPLAY_FONT_STYLE}
                        >
                          <MoonShardIcon size={12} className="block shrink-0" />
                          <span className="gl-display-text">
                            {formatSignedNumber(c.rewardShards)}
                          </span>
                        </span>
                      </>
                    )}
                  </span>
                </button>
              ))}
          </div>
        )}

        <div className="w-full">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-1 mb-2 text-[11px] font-bold uppercase tracking-[0.06em] text-[#cbb692]">
            <span className="gl-display-text" style={DISPLAY_FONT_STYLE}>
              Manor Restoration
            </span>
            <span
              className="inline-flex items-center gap-1.5 text-[#f6da92] tabular-nums"
              style={DISPLAY_FONT_STYLE}
            >
              <MoonShardIcon size={12} className="block shrink-0" />
              <span className="gl-display-text">{formatNumber(moonShards)} Shards</span>
            </span>
          </div>
          <div className="grid grid-cols-1 min-[350px]:grid-cols-2 gap-2 sm:gap-2.5">
            {INN_UPGRADES.map((u) => {
              const curLv = upgrades[u.id] ?? 0
              const maxed = curLv >= MAX_UPGRADE_LEVEL
              const cost = getUpgradeCost(u, curLv)
              const affordable = !maxed && moonShards >= cost
              return (
                <button
                  key={u.id}
                  type="button"
                  disabled={maxed || !affordable}
                  onClick={() => onBuyUpgrade(u.id)}
                  className={`min-h-[96px] h-full [@media(max-height:450px)]:min-h-[72px] p-2.5 sm:p-3 [@media(max-height:450px)]:p-2 rounded-[11px] border text-left flex flex-col justify-between gap-1.5 transition-colors active:translate-y-[1px] ${
                    maxed
                      ? 'gl-btn-teal border-[#5eead4]/75'
                      : affordable
                        ? 'gl-btn-secondary border-[#e6b04c]/75 hover:border-[#fef0c7]'
                        : 'gl-btn-muted border-[#c89643]/30 cursor-not-allowed'
                  }`}
                >
                  <div
                    className="w-full text-[11.5px] sm:text-[12px] font-bold flex items-start justify-between gap-1.5"
                    style={DISPLAY_FONT_STYLE}
                  >
                    <span className="flex items-center gap-1.5 min-w-0 flex-1">
                      <UpgradeIcon id={u.id} size={15} className="block shrink-0" />
                      <span className="leading-snug">{u.name}</span>
                    </span>
                    <span
                      className={`shrink-0 inline-flex items-center justify-end gap-1 min-w-[34px] tabular-nums ${
                        affordable ? 'text-[#fae4a4]' : 'text-[#e2c67c]'
                      }`}
                    >
                      {maxed ? (
                        <CheckSealIcon size={14} className="block" />
                      ) : (
                        <>
                          <MoonShardIcon size={11} className="block shrink-0" />
                          <span className="gl-display-text">{formatNumber(cost)}</span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="w-full flex items-center gap-1">
                    {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, pi) => (
                      <span
                        key={pi}
                        className={`h-1.5 flex-1 rounded-full ${
                          pi < curLv
                            ? 'bg-gradient-to-r from-[#d39c3c] to-[#fae4a4]'
                            : 'bg-[#c89643]/25'
                        }`}
                      />
                    ))}
                  </div>
                  <div
                    className={`text-[11.5px] sm:text-[12px] leading-snug ${
                      maxed ? 'text-[#ccfbf1]' : affordable ? 'text-[#f0e8fa]' : 'text-[#d0c6e0]'
                    }`}
                  >
                    {maxed ? 'Master Tier Complete' : u.shortEffect(curLv)}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <RelicSelectorCard
          relic={equippedRelic}
          onCycle={onCycleRelic}
          className="[@media(max-height:450px)]:hidden"
        />
      </VictorianModalFrame>
    </MenuOverlay>
  )
}

// ============================================================================
// 4. GAME OVER MODAL
// ============================================================================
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
        <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2.5">
          <button
            type="button"
            autoFocus
            onClick={onTryAgain}
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_PRIMARY}
          >
            <RotateCw size={15} className="block shrink-0" />
            <span className="gl-display-text">Try Again</span>
          </button>
          <button
            type="button"
            onClick={onBackToLobby}
            style={DISPLAY_FONT_STYLE}
            className={`w-full ${VICTORIAN_BTN_SECONDARY}`}
          >
            <Home size={14} className="block shrink-0 text-[#e6b04c]" />
            <span className="gl-display-text">Back to Lobby</span>
          </button>
        </div>
      </VictorianModalFrame>
    </MenuOverlay>
  )
}

// ============================================================================
// 5. VICTORY MODAL (ENDLESS MOON CYCLES)
// ============================================================================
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
            autoFocus
            onClick={onEnterNextCycle}
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_PRIMARY}
          >
            <Play size={15} className="block shrink-0" />
            <span className="gl-display-text">Enter Moon Cycle {moonCycle + 1}</span>
          </button>
          <p className="[@media(max-height:450px)]:hidden text-[12px] italic text-[#89e8dc]/85 text-center -mt-0.5">
            Carries over all Manor Upgrades, Relics &amp; Spirit Bonds
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onPlayAgain}
              style={DISPLAY_FONT_STYLE}
              className={VICTORIAN_BTN_SECONDARY}
            >
              <RotateCw size={14} className="block shrink-0 text-[#e6b04c]" />
              <span className="gl-display-text">Play Again</span>
            </button>
            <button
              type="button"
              onClick={onOpenLedger}
              style={DISPLAY_FONT_STYLE}
              className={VICTORIAN_BTN_SECONDARY}
            >
              <Trophy size={14} className="block shrink-0 text-[#e6b04c]" />
              <span className="gl-display-text">Ledger</span>
            </button>
          </div>
        </div>
      </VictorianModalFrame>
    </MenuOverlay>
  )
}

// ============================================================================
// 6. INNKEEPER GUIDE MODAL
// ============================================================================
export function InnkeeperGuideModal({
  isMobile,
  onClose,
}: {
  isMobile: boolean
  onClose: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={50}>
      <VictorianModalFrame tone="manor">
        <h2
          className="text-[22px] [@media(max-height:450px)]:text-[18px] font-bold text-[#f6da92] leading-tight tracking-[0.06em]"
          style={DISPLAY_FONT_STYLE}
        >
          Innkeeper Guide
        </h2>
        <VictorianRule className="[@media(max-height:450px)]:hidden max-w-[200px] -mt-1" />

        <div
          className={`${VICTORIAN_PANEL} divide-y divide-[#c89643]/20 text-[12.5px] sm:text-[13.5px] text-[#e6dcf0]`}
        >
          <div className="p-3 sm:p-3.5 flex items-start gap-3">
            <span className="w-8 h-8 rounded-[9px] bg-[#1b122b] border border-[#c89643]/35 flex items-center justify-center shrink-0 mt-0.5">
              <TeaIcon type="amber" size={17} className="block" />
            </span>
            <div className="leading-relaxed">
              <span
                className="font-bold text-[#f6da92] text-[11.5px] tracking-wide"
                style={DISPLAY_FONT_STYLE}
              >
                2-Slot Tray &amp; Duo Rituals:
              </span>{' '}
              Carry two Spirit Offerings (Soulflame, Ecto, Incense) to complete single &amp;
              two-course Duo orders. Chain serves to ignite{' '}
              <span className="font-semibold text-[#6ee7d8]">Ghostlight Fever</span>.
            </div>
          </div>
          <div className="p-3 sm:p-3.5 flex items-start gap-3">
            <span className="w-8 h-8 rounded-[9px] bg-[#1b122b] border border-[#c89643]/35 flex items-center justify-center shrink-0 mt-0.5">
              <HearthBlessIcon size={17} className="block" />
            </span>
            <div className="leading-relaxed">
              <span
                className="font-bold text-[#f6da92] text-[11.5px] tracking-wide"
                style={DISPLAY_FONT_STYLE}
              >
                Multi-Step Hearth Blessings:
              </span>{' '}
              When an order shows the pearlescent{' '}
              <span className="font-semibold text-[#fef3c7]">Starlight Halo</span> seal, conjure the
              offering first, then tap <span className="font-semibold text-[#f6da92]">Bless</span>{' '}
              at the glowing <span className="font-semibold text-[#fef3c7]">Hearth Pedestal</span>{' '}
              before serving for 2× rewards.
            </div>
          </div>
          <div className="p-3 sm:p-3.5 flex items-start gap-3">
            <span className="w-8 h-8 rounded-[9px] bg-[#1b122b] border border-[#c89643]/35 flex items-center justify-center shrink-0 mt-0.5">
              <PoltergeistIcon size={17} className="block" />
            </span>
            <div className="leading-relaxed">
              <span
                className="font-bold text-[#d8b4fe] text-[11.5px] tracking-wide"
                style={DISPLAY_FONT_STYLE}
              >
                Chairs, Ectoplasm &amp; Keepsakes:
              </span>{' '}
              Tap <span className="font-semibold text-[#fef3c7]">Calm</span> on floating chairs,{' '}
              <span className="font-semibold text-[#6ee7d8]">Dash</span> through (or tap{' '}
              <span className="font-semibold text-[#6ee7d8]">Cleanse</span> /{' '}
              <span className="font-semibold text-[#6ee7d8]">Bell</span> near) Ectoplasm puddles for
              bonus points &amp; instant Dash resets, and ring{' '}
              <span className="font-semibold text-[#6ee7d8]">Bell</span> to reveal hidden Keepsakes
              in side alcoves.
            </div>
          </div>
          <div className="px-3 py-2 text-[12px] italic text-[#cbb692] text-center">
            {isMobile
              ? 'Left brass compass stick moves · Right medallions trigger Act, Bell, and Dash.'
              : 'Move: WASD / Arrows · Act: Space / Click · Bell: F · Dash: Shift'}
          </div>
        </div>

        <button
          type="button"
          autoFocus
          onClick={onClose}
          style={DISPLAY_FONT_STYLE}
          className={VICTORIAN_BTN_PRIMARY}
        >
          <CheckIcon size={16} />
          <span className="gl-display-text">Done</span>
        </button>
      </VictorianModalFrame>
    </MenuOverlay>
  )
}

// ============================================================================
// 7. TABBED MANOR LEDGER MODAL (SPIRITS & TROPHIES)
// ============================================================================
export function ManorLedgerModal({
  rankInfo,
  career,
  ledgerTab,
  unlockedTrophies,
  dailyProfile,
  bonds,
  upgrades,
  moonCycle,
  onSelectTab,
  onClose,
}: {
  rankInfo: CareerRankInfo
  career: CareerStats
  ledgerTab: LedgerTab
  unlockedTrophies: number
  dailyProfile: DailyHauntProfile
  bonds: GuestbookBonds
  upgrades: InnUpgrades
  moonCycle: number
  onSelectTab: (tab: LedgerTab) => void
  onClose: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={50}>
      <VictorianModalFrame tone="manor">
        <div className="w-full flex flex-col items-center gap-2">
          <h2
            className="text-[22px] [@media(max-height:450px)]:text-[18px] font-bold text-[#f6da92] leading-tight tracking-[0.06em]"
            style={DISPLAY_FONT_STYLE}
          >
            Manor Ledger
          </h2>
          <VictorianRule className="[@media(max-height:450px)]:hidden max-w-[200px] -mt-1" />

          <div className={`${VICTORIAN_PANEL} px-3 py-2`}>
            <div className="flex items-center justify-between gap-2 text-[11px] sm:text-[11.5px] font-bold">
              <span className="gl-display-text text-[#f6da92]" style={DISPLAY_FONT_STYLE}>
                Rank {formatNumber(rankInfo.current.rank)} · {rankInfo.current.title}
              </span>
              <span
                className="gl-display-text text-[#cbb692] tabular-nums shrink-0"
                style={DISPLAY_FONT_STYLE}
              >
                {rankInfo.next
                  ? `${formatRatio(career.xp, rankInfo.next.minXp)} XP`
                  : `${formatNumber(career.xp)} XP · MAX`}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#090612] border border-[#c89643]/30 overflow-hidden mt-1.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#c89643] via-[#f6da92] to-[#4ad4c4]"
                style={{ width: `${rankInfo.pct}%` }}
              />
            </div>
          </div>

          <div className="w-full grid grid-cols-2 p-1 rounded-[11px] bg-[#0e0918] border border-[#c89643]/45 gap-1">
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick()
                onSelectTab('guests')
              }}
              style={DISPLAY_FONT_STYLE}
              className={`h-[34px] px-2 rounded-[8px] flex items-center justify-center text-[11px] sm:text-[11.5px] font-bold tracking-[0.05em] uppercase transition-all ${
                ledgerTab === 'guests'
                  ? 'gl-btn-secondary border border-[#fae4a4]/80'
                  : 'text-[#ded4ee] hover:text-[#ffffff] hover:bg-[#1e1535] border border-transparent'
              }`}
            >
              <span className="gl-display-text">Spirits</span>
            </button>
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick()
                onSelectTab('trophies')
              }}
              style={DISPLAY_FONT_STYLE}
              className={`h-[34px] px-2 rounded-[8px] flex items-center justify-center text-[11px] sm:text-[11.5px] font-bold tracking-[0.05em] uppercase transition-all ${
                ledgerTab === 'trophies'
                  ? 'gl-btn-secondary border border-[#fae4a4]/80'
                  : 'text-[#ded4ee] hover:text-[#ffffff] hover:bg-[#1e1535] border border-transparent'
              }`}
            >
              <span className="gl-display-text">
                Trophies ({formatRatio(unlockedTrophies, MANOR_TROPHIES.length)})
              </span>
            </button>
          </div>
        </div>

        <div className="gl-scroll w-full h-[268px] sm:h-[332px] [@media(min-height:820px)]:h-[372px] [@media(max-height:450px)]:h-[136px] overflow-y-auto rounded-[12px]">
          {ledgerTab === 'guests' ? (
            <div className={`${VICTORIAN_PANEL} divide-y divide-[#c89643]/20 overflow-hidden`}>
              {ALL_GHOST_ARCHETYPES.map((id) => {
                const g = GHOST_CATALOG[id]
                const displayName = id === 'vip' ? dailyProfile.vipName : g.name
                const favTea =
                  id === 'vip' ? TEA_META[dailyProfile.vipFavoriteTea] : TEA_META[g.favoriteTea]
                const bondLv = bonds[id] ?? 0
                const loreUnlocked = bondLv >= 3
                return (
                  <div key={id} className="p-2.5 flex items-start gap-2.5">
                    <GhostPortraitBadge
                      archetype={id}
                      size={42}
                      className="shrink-0 mt-0.5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
                    />
                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                        <span
                          className="text-[13px] font-bold text-[#fff8ea] leading-snug"
                          style={DISPLAY_FONT_STYLE}
                        >
                          {displayName}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#fda4af] shrink-0 tabular-nums"
                          style={DISPLAY_FONT_STYLE}
                        >
                          <HarmonyHeartIcon
                            size={12}
                            filled={bondLv > 0}
                            className="block shrink-0 text-[#f47292]"
                          />
                          <span className="gl-display-text">
                            Lv. {formatRatio(bondLv, MAX_BOND_LEVEL)}
                          </span>
                        </span>
                      </div>
                      <div className="text-[11.5px] italic text-[#e6d5b8] leading-snug">
                        {g.title}
                      </div>
                      <div className="text-[12.5px] text-[#ece4f7] leading-snug">{g.bio}</div>
                      <div
                        className={`text-[12px] italic leading-snug ${
                          loreUnlocked ? 'text-[#fae4a4]' : 'text-[#c9bddb]'
                        }`}
                      >
                        {loreUnlocked
                          ? `Secret: ${g.secretLore}`
                          : 'Reach Bond Lv. 3 to reveal hidden manor lore'}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] font-semibold text-[#6ee7d8]">
                        <span className="inline-flex items-center gap-1">
                          <TeaIcon
                            type={id === 'vip' ? dailyProfile.vipFavoriteTea : g.favoriteTea}
                            size={12}
                          />
                          <span>{favTea.label}</span>
                        </span>
                        <span className="text-[#c89643]/50">·</span>
                        <span className="inline-flex items-center gap-1 text-[#f6da92]">
                          <KeepsakeIcon type={g.keepsake} size={12} />
                          <span>{KEEPSAKE_META[g.keepsake].label}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className={`${VICTORIAN_PANEL} divide-y divide-[#c89643]/20 overflow-hidden`}>
              {MANOR_TROPHIES.map((tr) => {
                const done = tr.check(career, upgrades, moonCycle)
                return (
                  <div key={tr.id} className="p-2.5 flex items-center justify-between gap-2.5">
                    <TrophyBadgeIcon unlocked={done} size={32} className="shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-[12.5px] font-bold leading-snug ${
                          done ? 'text-[#fae4a4]' : 'text-[#fff8ea]'
                        }`}
                        style={DISPLAY_FONT_STYLE}
                      >
                        {tr.name}
                      </div>
                      <div className="text-[12px] text-[#e2daf0] leading-snug">{tr.goal}</div>
                    </div>
                    <div className="shrink-0 min-w-[48px] flex items-center justify-end">
                      {done ? (
                        <CheckSealIcon size={18} className="block" />
                      ) : (
                        <span
                          className="inline-flex items-center justify-center h-[24px] px-2 rounded-[7px] bg-[#211738] border border-[#d4a24c]/50 text-[10.5px] font-bold text-[#fae4a4] tabular-nums"
                          style={DISPLAY_FONT_STYLE}
                        >
                          <span className="gl-display-text">
                            {tr.progressText(career, upgrades, moonCycle)}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          autoFocus
          onClick={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            onClose()
          }}
          style={DISPLAY_FONT_STYLE}
          className={VICTORIAN_BTN_PRIMARY}
        >
          <CheckIcon size={16} />
          <span className="gl-display-text">Done</span>
        </button>
      </VictorianModalFrame>
    </MenuOverlay>
  )
}
