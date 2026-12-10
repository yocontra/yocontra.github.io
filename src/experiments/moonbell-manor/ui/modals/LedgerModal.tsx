import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { formatNumber, formatRatio } from '../../../shared/utils/format.ts'
import {
  ALL_GHOST_ARCHETYPES,
  GHOST_CATALOG,
  KEEPSAKE_META,
  MANOR_TROPHIES,
  TEA_META,
} from '../../config/catalog.ts'
import { MAX_BOND_LEVEL } from '../../config/rules.ts'
import { gameAudio } from '../../platform/audio.ts'
import { haptics } from '../../platform/haptics.ts'
import type {
  CareerRankInfo,
  CareerStats,
  DailyHauntProfile,
  GuestbookBonds,
  InnUpgrades,
  LedgerTab,
} from '../../types.ts'
import { VICTORIAN_BTN_PRIMARY, VICTORIAN_PANEL, VictorianModalFrame } from '../chrome/Tokens.tsx'
import { HarmonyHeartIcon, KeepsakeIcon, TeaIcon } from '../icons/GameplayIcons.tsx'
import { GhostPortraitBadge } from '../icons/GhostPortraits.tsx'
import { CheckIcon, VictorianRule } from '../icons/UiChromeIcons.tsx'
import { CheckSealIcon, TrophyBadgeIcon } from '../icons/UpgradeRelicIcons.tsx'
import { DISPLAY_FONT_STYLE } from './SharedCards.tsx'

function SpiritsLedgerList({
  dailyProfile,
  bonds,
}: {
  dailyProfile: DailyHauntProfile
  bonds: GuestbookBonds
}) {
  return (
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
                  <span className="mb-display-text">Lv. {formatRatio(bondLv, MAX_BOND_LEVEL)}</span>
                </span>
              </div>
              <div className="text-[11.5px] italic text-[#e6d5b8] leading-snug">{g.title}</div>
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
                    className="block shrink-0"
                  />
                  <span>{favTea.label}</span>
                </span>
                <span className="text-[#c89643]/50">·</span>
                <span className="inline-flex items-center gap-1 text-[#f6da92]">
                  <KeepsakeIcon type={g.keepsake} size={12} className="block shrink-0" />
                  <span>{KEEPSAKE_META[g.keepsake].label}</span>
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function TrophiesLedgerList({
  career,
  upgrades,
  moonCycle,
}: {
  career: CareerStats
  upgrades: InnUpgrades
  moonCycle: number
}) {
  return (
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
                  <span className="mb-display-text">
                    {tr.progressText(career, upgrades, moonCycle)}
                  </span>
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Tabbed manor ledger modal showing Spirits & Trophies. */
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
              <span className="mb-display-text text-[#f6da92]" style={DISPLAY_FONT_STYLE}>
                Rank {formatNumber(rankInfo.current.rank)} · {rankInfo.current.title}
              </span>
              <span
                className="mb-display-text text-[#cbb692] tabular-nums shrink-0"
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
              title="View ghost guestbook bonds and favorite offerings"
              onClick={() => {
                gameAudio.playCrispClick()
                onSelectTab('guests')
              }}
              style={DISPLAY_FONT_STYLE}
              className={`h-[34px] px-2 rounded-[8px] flex items-center justify-center text-[11px] sm:text-[11.5px] font-bold tracking-[0.05em] uppercase transition-all cursor-pointer disabled:cursor-not-allowed ${
                ledgerTab === 'guests'
                  ? 'mb-btn-secondary border border-[#fae4a4]/80'
                  : 'text-[#ded4ee] hover:text-[#ffffff] hover:bg-[#1e1535] border border-transparent'
              }`}
            >
              <span className="mb-display-text">Spirits</span>
            </button>
            <button
              type="button"
              title="View Manor Trophies and career milestones"
              onClick={() => {
                gameAudio.playCrispClick()
                onSelectTab('trophies')
              }}
              style={DISPLAY_FONT_STYLE}
              className={`h-[34px] px-2 rounded-[8px] flex items-center justify-center text-[11px] sm:text-[11.5px] font-bold tracking-[0.05em] uppercase transition-all cursor-pointer disabled:cursor-not-allowed ${
                ledgerTab === 'trophies'
                  ? 'mb-btn-secondary border border-[#fae4a4]/80'
                  : 'text-[#ded4ee] hover:text-[#ffffff] hover:bg-[#1e1535] border border-transparent'
              }`}
            >
              <span className="mb-display-text">
                Trophies ({formatRatio(unlockedTrophies, MANOR_TROPHIES.length)})
              </span>
            </button>
          </div>
        </div>

        <div className="mb-scroll w-full h-[268px] sm:h-[332px] [@media(min-height:820px)]:h-[372px] [@media(max-height:450px)]:h-[136px] overflow-y-auto rounded-[12px]">
          {ledgerTab === 'guests' ? (
            <SpiritsLedgerList dailyProfile={dailyProfile} bonds={bonds} />
          ) : (
            <TrophiesLedgerList career={career} upgrades={upgrades} moonCycle={moonCycle} />
          )}
        </div>

        <button
          type="button"
          title="Close the Manor Ledger"
          onClick={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            onClose()
          }}
          style={DISPLAY_FONT_STYLE}
          className={VICTORIAN_BTN_PRIMARY}
        >
          <CheckIcon size={16} />
          <span className="mb-display-text">Done</span>
        </button>
      </VictorianModalFrame>
    </MenuOverlay>
  )
}
