import { Play } from 'lucide-react'
import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { formatNumber, formatSignedNumber } from '../../../shared/utils/format.ts'
import { getUpgradeCost, INN_UPGRADES, type RelicDef } from '../../config/catalog.ts'
import type { MapLayoutDef } from '../../config/maps.ts'
import { MAX_UPGRADE_LEVEL } from '../../config/rules.ts'
import type { DailyContract, InnUpgradeId, InnUpgrades, ShiftSummary } from '../../types.ts'
import { VICTORIAN_BTN_PRIMARY, VICTORIAN_PANEL, VictorianModalFrame } from '../chrome/Tokens.tsx'
import { MoonShardIcon } from '../icons/GameplayIcons.tsx'
import { VictorianRule } from '../icons/UiChromeIcons.tsx'
import {
  CheckSealIcon,
  ContractCrestIcon,
  StarMedallionIcon,
  UpgradeIcon,
} from '../icons/UpgradeRelicIcons.tsx'
import { DISPLAY_FONT_STYLE, RelicSelectorCard } from './SharedCards.tsx'

const STAR_SLOTS = [1, 2, 3] as const
const UPGRADE_TIERS = [1, 2, 3, 4, 5] as const

function getUpgradeCardClass(maxed: boolean, affordable: boolean): string {
  if (maxed) {
    return 'mb-btn-teal border-[#5eead4]/75'
  }
  if (affordable) {
    return 'mb-btn-secondary border-[#e6b04c]/75 hover:border-[#fef0c7]'
  }
  return 'mb-btn-muted border-[#c89643]/30 cursor-not-allowed'
}

function getUpgradeDetailClass(maxed: boolean, affordable: boolean): string {
  if (maxed) {
    return 'text-[#ccfbf1]'
  }
  if (affordable) {
    return 'text-[#f0e8fa]'
  }
  return 'text-[#d0c6e0]'
}

function CompletedContractsPanel({
  contracts,
  onClaimContract,
}: {
  contracts: readonly DailyContract[]
  onClaimContract: (id: DailyContract['id']) => void
}) {
  const readyContracts = contracts.filter((c) => c.progress >= c.target)
  if (readyContracts.length === 0) {
    return null
  }

  return (
    <div className="w-full flex flex-col gap-1.5">
      {readyContracts.map((c) => (
        <button
          key={c.id}
          type="button"
          disabled={c.claimed}
          title={
            c.claimed
              ? `${c.label} — reward already claimed`
              : `Claim ${formatSignedNumber(c.rewardShards)} Moon Shards for completing: ${c.label}`
          }
          onClick={() => onClaimContract(c.id)}
          className={`w-full min-h-[44px] px-3.5 py-2 rounded-[11px] border text-[13px] font-semibold flex items-center justify-between gap-2.5 transition-colors text-left cursor-pointer disabled:cursor-not-allowed ${
            c.claimed
              ? 'mb-btn-muted border-[#4ad4c4]/40'
              : 'mb-btn-teal active:translate-y-[1px] border-[#5eead4]/75'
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
                <span className="mb-display-text">Claimed</span>
              </span>
            ) : (
              <>
                <span
                  className="inline-flex items-center justify-center px-2.5 h-[24px] rounded-[6px] bg-[#fae8ad] text-[10px] font-bold uppercase tracking-[0.06em] text-[#140a02]"
                  style={DISPLAY_FONT_STYLE}
                >
                  <span className="mb-display-text">Claim</span>
                </span>
                <span
                  className="flex items-center gap-1 min-w-[40px] justify-end text-[#fae4a4] text-[12px] font-bold tabular-nums"
                  style={DISPLAY_FONT_STYLE}
                >
                  <MoonShardIcon size={12} className="block shrink-0" />
                  <span className="mb-display-text">{formatSignedNumber(c.rewardShards)}</span>
                </span>
              </>
            )}
          </span>
        </button>
      ))}
    </div>
  )
}

function ManorRestorationGrid({
  moonShards,
  upgrades,
  onBuyUpgrade,
}: {
  moonShards: number
  upgrades: InnUpgrades
  onBuyUpgrade: (id: InnUpgradeId) => void
}) {
  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-1 mb-2 text-[11px] font-bold uppercase tracking-[0.06em] text-[#cbb692]">
        <span className="mb-display-text" style={DISPLAY_FONT_STYLE}>
          Manor Restoration
        </span>
        <span
          className="inline-flex items-center gap-1.5 text-[#f6da92] tabular-nums"
          style={DISPLAY_FONT_STYLE}
        >
          <MoonShardIcon size={12} className="block shrink-0" />
          <span className="mb-display-text">{formatNumber(moonShards)} Shards</span>
        </span>
      </div>
      <div className="grid grid-cols-1 min-[350px]:grid-cols-2 gap-2 sm:gap-2.5">
        {INN_UPGRADES.map((u) => {
          const curLv = upgrades[u.id] ?? 0
          const maxed = curLv >= MAX_UPGRADE_LEVEL
          const cost = getUpgradeCost(u, curLv)
          const affordable = !maxed && moonShards >= cost
          let upgradeTitle = `Upgrade ${u.name} for ${formatNumber(cost)} Moon Shards: ${u.shortEffect(curLv)}`
          if (maxed) {
            upgradeTitle = `${u.name} — Master Tier complete (maximum level reached)`
          } else if (!affordable) {
            upgradeTitle = `${u.name} (${u.shortEffect(curLv)}) — Need ${formatNumber(cost)} Moon Shards (have ${formatNumber(moonShards)})`
          }
          return (
            <button
              key={u.id}
              type="button"
              disabled={maxed || !affordable}
              title={upgradeTitle}
              onClick={() => onBuyUpgrade(u.id)}
              className={`min-h-[96px] h-full [@media(max-height:450px)]:min-h-[72px] p-2.5 sm:p-3 [@media(max-height:450px)]:p-2 rounded-[11px] border text-left flex flex-col justify-between gap-1.5 transition-colors active:translate-y-[1px] cursor-pointer disabled:cursor-not-allowed ${getUpgradeCardClass(maxed, affordable)}`}
            >
              <div
                className="w-full text-[11.5px] sm:text-[12px] font-bold flex items-center justify-between gap-1.5"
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
                      <span className="mb-display-text">{formatNumber(cost)}</span>
                    </>
                  )}
                </span>
              </div>
              <div className="w-full flex items-center gap-1">
                {UPGRADE_TIERS.map((tier) => (
                  <span
                    key={tier}
                    className={`h-1.5 flex-1 rounded-full ${
                      tier <= curLv
                        ? 'bg-gradient-to-r from-[#d39c3c] to-[#fae4a4]'
                        : 'bg-[#c89643]/25'
                    }`}
                  />
                ))}
              </div>
              <div
                className={`text-[11.5px] sm:text-[12px] leading-snug ${getUpgradeDetailClass(maxed, affordable)}`}
              >
                {maxed ? 'Master Tier Complete' : u.shortEffect(curLv)}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Between-shift restoration workshop modal (LEVEL_COMPLETE). */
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
  const stats = [
    ['Served', formatNumber(shiftSummary.servedCount), 'text-[#f7e7c4]'],
    ['Blessed', formatNumber(shiftSummary.blessedCount), 'text-[#f6da92]'],
    ['Duos', formatNumber(shiftSummary.duoCount), 'text-[#d8b4fe]'],
    ['Earned', `${formatSignedNumber(shiftSummary.xpEarned)} XP`, 'text-[#6ee7d8]'],
  ] as const

  return (
    <MenuOverlay tone="victory" zIndex={40}>
      <VictorianModalFrame tone="victory">
        <div className="text-center flex flex-col items-center w-full">
          <div className="flex items-center justify-center gap-1.5 mb-0.5">
            {STAR_SLOTS.map((star) => (
              <StarMedallionIcon key={star} size={22} filled={star <= shiftSummary.stars} />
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
            {stats.map(([lbl, val, valClass]) => (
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
            title={`Begin Shift ${shiftSummary.shift + 1} in ${nextRoom.roomName}`}
            onClick={onStartNextShift}
            style={DISPLAY_FONT_STYLE}
            className={VICTORIAN_BTN_PRIMARY}
          >
            <Play size={15} className="block shrink-0" />
            <span className="mb-display-text">Next: {nextRoom.roomName}</span>
          </button>
          <span className="[@media(max-height:450px)]:hidden text-[12px] italic text-[#cbb692]">
            {nextRoom.layoutTag}
          </span>
        </div>

        <CompletedContractsPanel contracts={contracts} onClaimContract={onClaimContract} />

        <ManorRestorationGrid
          moonShards={moonShards}
          upgrades={upgrades}
          onBuyUpgrade={onBuyUpgrade}
        />

        <RelicSelectorCard
          relic={equippedRelic}
          onCycle={onCycleRelic}
          className="[@media(max-height:450px)]:hidden"
        />
      </VictorianModalFrame>
    </MenuOverlay>
  )
}
