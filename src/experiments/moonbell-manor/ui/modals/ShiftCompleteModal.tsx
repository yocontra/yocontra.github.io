import { Play } from 'lucide-react'
import { formatNumber, formatSignedNumber } from '../../../shared/utils/format.ts'
import { getUpgradeCost, INN_UPGRADES, type RelicDef } from '../../config/catalog.ts'
import type { MapLayoutDef } from '../../config/maps.ts'
import { MAX_UPGRADE_LEVEL } from '../../config/rules.ts'
import type { DailyContract, InnUpgradeId, InnUpgrades, ShiftSummary } from '../../types.ts'
import {
  DISPLAY_FONT_STYLE,
  Dt,
  ic,
  ModalHeading,
  mBtn,
  RelicSelectorCard,
  ShardAmount,
  StatPanel,
  VictorianModalFrame,
} from '../chrome/Tokens.tsx'
import {
  CheckSealIcon,
  ContractCrestIcon,
  StarMedallionIcon,
  UpgradeIcon,
} from '../icons/GameplayIcons.tsx'

const UPGRADE_CARD_BASE =
  'min-h-[96px] h-full [@media(max-height:450px)]:min-h-[72px] p-2.5 sm:p-3 [@media(max-height:450px)]:p-2 rounded-[11px] border text-left flex flex-col justify-between gap-1.5 transition-colors active:translate-y-[1px] cursor-pointer disabled:cursor-not-allowed'
const PILL_BASE =
  'inline-flex items-center px-2.5 h-[24px] rounded-[6px] text-[10px] leading-none font-bold uppercase tracking-[0.06em]'
const HIDE_SM = '[@media(max-height:450px)]:hidden'

function getUpgradeCard(u: (typeof INN_UPGRADES)[number], lv: number, shards: number) {
  const maxed = lv >= MAX_UPGRADE_LEVEL
  const cost = getUpgradeCost(u, lv)
  const canBuy = !maxed && shards >= cost
  if (maxed) {
    return {
      maxed,
      cost,
      canBuy,
      cardCls: 'mb-btn-teal border-[#5eead4]/75',
      detailCls: 'text-[#ccfbf1]',
      tip: `${u.name} — Master Tier complete (maximum level reached)`,
    }
  }
  const cardCls = canBuy
    ? 'mb-btn-secondary border-[#e6b04c]/75 hover:border-[#fef0c7]'
    : 'mb-btn-muted border-[#c89643]/30 cursor-not-allowed'
  const detailCls = canBuy ? 'text-[#f0e8fa]' : 'text-[#d0c6e0]'
  const tip = canBuy
    ? `Upgrade ${u.name} for ${formatNumber(cost)} Moon Shards: ${u.shortEffect(lv)}`
    : `${u.name} (${u.shortEffect(lv)}) — Need ${formatNumber(cost)} Moon Shards (have ${formatNumber(shards)})`
  return { maxed, cost, canBuy, cardCls, detailCls, tip }
}

export function ShiftCompleteModal({
  shiftSummary: s,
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
  const ready = contracts.filter((c) => c.progress >= c.target)
  const title =
    s.moonCycle > 1 ? `Cycle ${s.moonCycle} · Shift ${s.shift}` : `Shift ${s.shift} Complete`

  return (
    <VictorianModalFrame tone="victory">
      <div className="text-center flex flex-col items-center w-full">
        <div className="flex items-center justify-center gap-1.5 mb-0.5">
          {[1, 2, 3].map((star) => (
            <StarMedallionIcon key={star} size={22} filled={star <= s.stars} />
          ))}
        </div>
        <ModalHeading
          title={title}
          titleClass="text-[21px] sm:text-[24px] [@media(max-height:450px)]:text-[18px] text-[#f6da92]"
          ruleClass={`${HIDE_SM} max-w-[200px] my-1.5`}
        />
        <StatPanel
          colsClass="grid-cols-4"
          panelClass={`${HIDE_SM} divide-[#c89643]/20 py-2 mt-1`}
          itemClass="px-1"
          valCls="text-[12px] sm:text-[13.5px] tabular-nums"
          lblCls="text-[10px] text-[#cbb692]"
          items={[
            [formatNumber(s.servedCount), 'Served', 'text-[#f7e7c4]'],
            [formatNumber(s.blessedCount), 'Blessed', 'text-[#f6da92]'],
            [formatNumber(s.duoCount), 'Duos', 'text-[#d8b4fe]'],
            [`${formatSignedNumber(s.xpEarned)} XP`, 'Earned', 'text-[#6ee7d8]'],
          ]}
        />
      </div>
      <div className="w-full flex flex-col items-center gap-1">
        {mBtn([
          `Next: ${nextRoom.roomName}`,
          `Begin Shift ${s.shift + 1} in ${nextRoom.roomName}`,
          ic(Play, 15),
          onStartNextShift,
          { tone: 'primary' },
        ])}
        <span className={`${HIDE_SM} text-[12px] italic text-[#cbb692]`}>{nextRoom.layoutTag}</span>
      </div>
      {ready.length > 0 && (
        <div className="w-full flex flex-col gap-1.5">
          {ready.map((c) => {
            const cls = c.claimed
              ? 'mb-btn-muted border-[#4ad4c4]/40'
              : 'mb-btn-teal active:translate-y-[1px] border-[#5eead4]/75'
            const tip = c.claimed
              ? `${c.label} — reward already claimed`
              : `Claim ${formatSignedNumber(c.rewardShards)} Moon Shards for completing: ${c.label}`
            return (
              <button
                key={c.id}
                type="button"
                disabled={c.claimed}
                title={tip}
                onClick={() => onClaimContract(c.id)}
                className={`w-full min-h-[44px] px-3.5 py-2 rounded-[11px] border text-[13px] font-semibold flex items-center justify-between gap-2.5 transition-colors text-left cursor-pointer disabled:cursor-not-allowed ${cls}`}
              >
                <span className="flex items-center gap-2 min-w-0 flex-1">
                  <ContractCrestIcon size={13} className="block shrink-0" />
                  <span className="leading-snug">{c.label}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {c.claimed ? (
                    <span
                      className={`${PILL_BASE} gap-1 bg-[#144340] border border-[#5eead4]/55 text-[#ccfbf1]`}
                      style={DISPLAY_FONT_STYLE}
                    >
                      <CheckSealIcon size={12} className="block shrink-0" />
                      <Dt>Claimed</Dt>
                    </span>
                  ) : (
                    <>
                      <Dt c={`${PILL_BASE} justify-center bg-[#fae8ad] text-[#140a02]`}>Claim</Dt>
                      <ShardAmount
                        amount={c.rewardShards}
                        signed
                        className="min-w-[40px] justify-end text-[#fae4a4] text-[12px] font-bold"
                      />
                    </>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      )}
      <div className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-1 mb-2 text-[11px] font-bold uppercase tracking-[0.06em] text-[#cbb692]">
          <Dt>Manor Restoration</Dt>
          <ShardAmount amount={moonShards} suffix="Shards" className="gap-1.5 text-[#f6da92]" />
        </div>
        <div className="grid grid-cols-1 min-[350px]:grid-cols-2 gap-2 sm:gap-2.5">
          {INN_UPGRADES.map((u) => {
            const curLv = upgrades[u.id] ?? 0
            const g = getUpgradeCard(u, curLv, moonShards)
            const costCls = g.canBuy ? 'text-[#fae4a4]' : 'text-[#e2c67c]'
            return (
              <button
                key={u.id}
                type="button"
                disabled={g.maxed || !g.canBuy}
                title={g.tip}
                onClick={() => onBuyUpgrade(u.id)}
                className={`${UPGRADE_CARD_BASE} ${g.cardCls}`}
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
                    className={`shrink-0 inline-flex items-center justify-end gap-1 min-w-[34px] tabular-nums ${costCls}`}
                  >
                    {g.maxed ? (
                      <CheckSealIcon size={14} className="block" />
                    ) : (
                      <ShardAmount amount={g.cost} size={11} />
                    )}
                  </span>
                </div>
                <div className="w-full flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((t) => (
                    <span
                      key={t}
                      className={`h-1.5 flex-1 rounded-full ${t <= curLv ? 'bg-gradient-to-r from-[#d39c3c] to-[#fae4a4]' : 'bg-[#c89643]/25'}`}
                    />
                  ))}
                </div>
                <div className={`text-[11.5px] sm:text-[12px] leading-snug ${g.detailCls}`}>
                  {g.maxed ? 'Master Tier Complete' : u.shortEffect(curLv)}
                </div>
              </button>
            )
          })}
        </div>
      </div>
      <RelicSelectorCard relic={equippedRelic} onCycle={onCycleRelic} className={HIDE_SM} />
    </VictorianModalFrame>
  )
}
