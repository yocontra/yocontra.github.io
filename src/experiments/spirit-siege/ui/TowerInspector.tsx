import { formatCompactNumber, formatDecimal, formatNumber } from '../../shared/utils/format.ts'
import {
  getNextUpgradeSpec,
  getScaledCost,
  getTowerDisplayName,
  TOWER_SPECS,
} from '../config/towers.ts'
import type {
  DifficultyId,
  OnboardingStep,
  PlacedTower,
  TargetRule,
  TowerBranch,
  TowerUpgradePreview,
} from '../types.ts'
import { GameButton, StackBtn } from './chrome/GameButton.tsx'
import { TowerStatGauge } from './chrome/HudGauges.tsx'
import { GAME_DOCK_STYLE } from './chrome/Styles.ts'
import { BranchArtIcon, TargetRuleIcon } from './icons/BranchPerkIcons.tsx'
import { OrnamentalCorners } from './icons/CrestIcons.tsx'
import {
  CloseCrossIcon,
  GhostCoinIcon,
  MasteryStarIcon,
  SellCoinBagIcon,
  TowerGridIcon,
  UpgradeArrowIcon,
} from './icons/HudActionIcons.tsx'
import { TowerArtIcon } from './icons/TowerIcons.tsx'

const RULE_DESC: Record<TargetRule, string> = {
  first: 'Targets the ghost closest to your house',
  last: 'Targets the ghost furthest back on the path',
  close: 'Targets the ghost closest to this tower',
  strong: 'Targets the highest-HP ghost in range',
}
const TOWER_PIPS = [1, 2, 3, 4, 5] as const

export interface UpgradePreviewCardProps {
  readonly inspectedUpgrade: TowerUpgradePreview
  readonly coins: number
  readonly onboardingStep?: OnboardingStep
  readonly onUpgrade: (towerId: string, branch?: TowerBranch) => void
  readonly onClose: () => void
}

export function UpgradePreviewCard({
  inspectedUpgrade: up,
  coins,
  onboardingStep,
  onUpgrade,
  onClose,
}: UpgradePreviewCardProps) {
  const [canAfford, deficit] = [coins >= up.cost, Math.max(0, up.cost - coins)]
  const needCoins = `Need ${formatNumber(deficit)} more Ghost Coins`
  const coachConfirm = onboardingStep === 'upgrade_tower' && canAfford
  return (
    <div
      className="ss-drawer-in relative pointer-events-auto w-full max-w-[420px] px-3 py-2.5 rounded-xl border-2 backdrop-blur-xl flex items-center justify-between gap-2.5 shadow-2xl"
      style={{ ...GAME_DOCK_STYLE, borderColor: up.accentColor }}
    >
      <OrnamentalCorners color={up.accentColor} />
      <div className="relative z-10 flex items-center gap-2.5 min-w-0">
        {up.branch ? (
          <BranchArtIcon branch={up.branch} size={36} />
        ) : (
          <TowerArtIcon type={up.towerType} size={36} />
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="ss-disp text-xs sm:text-sm font-black tracking-[0.03em] leading-none"
              style={{ color: up.accentColor }}
            >
              Lv.{up.nextLevel} {up.name}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-black/55 border border-[#c9a24b]/40 text-[9px] md:text-[11px] font-bold text-[#e8cf8a] uppercase">
              {up.branch && up.nextLevel === 3 ? 'Path Choice' : 'Upgrade'}
            </span>
          </div>
          <p className="text-[12px] md:text-sm text-[#e8d9b5] leading-snug mt-1">{up.desc}</p>
          {canAfford ? null : (
            <div className="text-[10.5px] md:text-xs font-bold text-[#f59ea8] mt-0.5">
              Need {formatCompactNumber(deficit)} more Coins
            </div>
          )}
        </div>
      </div>
      <div className="relative z-10 shrink-0 flex items-center gap-1.5">
        <StackBtn
          variant={canAfford ? 'emerald' : 'iron'}
          size="sm"
          rivets={false}
          disabled={!canAfford}
          data-onboarding-target="confirm_upgrade"
          title={
            canAfford
              ? `Confirm upgrade to ${up.name} for ${formatNumber(up.cost)} Ghost Coins`
              : needCoins
          }
          onClick={() => onUpgrade(up.towerId, up.branch)}
          className={`h-[48px] min-w-[66px] px-2.5 ${coachConfirm ? 'ring-2 ring-emerald-200 ss-coach-glow' : ''}`}
          icon={<UpgradeArrowIcon size={18} />}
          label={
            <span className="inline-flex items-center justify-center gap-0.5 text-[9.5px] md:text-xs font-black leading-none tabular-nums">
              <GhostCoinIcon size={9} />
              <span>{formatCompactNumber(up.cost)}</span>
            </span>
          }
        />
        <GameButton
          variant="iron"
          size="sm"
          title="Dismiss upgrade preview"
          onClick={onClose}
          className="h-[48px] w-[38px] px-0"
        >
          <CloseCrossIcon size={16} />
        </GameButton>
      </div>
    </div>
  )
}

export function TowerHeaderStrip({
  tower,
  stats,
}: {
  readonly tower: PlacedTower
  readonly stats: { dmg: number; range: number; fireRate: number } | null
}) {
  const gauges = stats
    ? ([
        ['DMG', formatCompactNumber(stats.dmg), stats.dmg / 260, '#fb923c'],
        ['RNG', formatDecimal(stats.range), stats.range / 10, '#38bdf8'],
        ['SPD', `${formatDecimal(stats.fireRate)}/s`, stats.fireRate / 4, '#c084fc'],
      ] as const)
    : null
  return (
    <div
      className="ss-drawer-in relative pointer-events-auto max-w-[96vw] px-3 py-1.5 rounded-xl border border-[#c9a24b]/55 backdrop-blur-xl flex flex-wrap items-center justify-center sm:justify-between gap-x-3 gap-y-1 shadow-xl tabular-nums"
      style={GAME_DOCK_STYLE}
    >
      <div className="flex items-center gap-2">
        <TowerArtIcon type={tower.type} size={22} />
        <span
          className="ss-disp font-bold text-xs sm:text-[13px] md:text-sm tracking-[0.02em] leading-none whitespace-nowrap"
          style={{ color: TOWER_SPECS[tower.type].color }}
        >
          {getTowerDisplayName(tower.type, tower.level, tower.branch)}
        </span>
        <div className="flex items-center gap-0.5 shrink-0">
          {TOWER_PIPS.map((pip) => (
            <MasteryStarIcon key={pip} filled={pip <= tower.level} size={9} />
          ))}
        </div>
        <span className="ss-ui text-[11px] md:text-[13px] font-bold text-[#fef08a] leading-none whitespace-nowrap">
          {formatCompactNumber(tower.pops)} stops
        </span>
      </div>
      {gauges ? (
        <div className="hidden sm:flex [@media(max-height:450px)]:hidden items-center gap-2.5">
          <span className="w-px h-4 bg-[#c9a24b]/30 shrink-0" />
          {gauges.map(([label, valueText, ratio, color]) => (
            <TowerStatGauge
              key={label}
              label={label}
              valueText={valueText}
              ratio={ratio}
              color={color}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

export interface TowerInspectorProps {
  readonly tower: PlacedTower
  readonly coins: number
  readonly difficulty: DifficultyId
  readonly onboardingStep: OnboardingStep
  readonly inspectedUpgrade: TowerUpgradePreview | null
  readonly onCycleTargetRule: (towerId: string) => void
  readonly onSellTower: (towerId: string) => void
  readonly onClearSelection: () => void
  readonly onStartUpgradeHold: (payload: TowerUpgradePreview) => void
  readonly onCancelUpgradeHold: () => void
  readonly onUpgradeButtonClick: (payload: TowerUpgradePreview) => void
}

const getBadge = (inspect: boolean, afford: boolean, lvl: string, border: string) => {
  const buy = inspect && afford
  const cls = buy
    ? 'bg-[#fef08a] text-[#140b02] border-white'
    : `bg-[#09070d]/90 text-[#fef08a] ${border}`
  return (
    <span
      className={`px-1.5 py-[1.5px] rounded text-[8.5px] md:text-[10.5px] font-extrabold leading-none border ${cls}`}
    >
      {buy ? 'BUY' : <span>{lvl}</span>}
    </span>
  )
}

const coinPill = (cost: number, afford: boolean, compact: boolean) => (
  <span
    className={`inline-flex items-center justify-center ${compact ? 'gap-0.5 text-[9.5px] md:text-[11.5px]' : 'gap-1 text-[10px] md:text-xs'} px-1.5 py-[2px] rounded bg-black/45 border border-amber-300/35 font-extrabold leading-none tabular-nums ${afford ? 'text-[#fef08a]' : 'text-[#fda4af]'}`}
  >
    <GhostCoinIcon size={compact ? 9 : 10} />
    <span>{formatCompactNumber(cost)}</span>
  </span>
)

const upgradeBtnProps = (
  p: TowerInspectorProps,
  payload: TowerUpgradePreview,
  variant: 'emerald' | 'ironBrass' | 'amethyst' | 'iron',
  opts: { rivets?: boolean; lvl: string; border: string; title: string; className: string },
) => {
  const [afford, inspect] = [p.coins >= payload.cost, p.inspectedUpgrade?.key === payload.key]
  return {
    ui: true,
    variant,
    size: 'tile' as const,
    rivets: opts.rivets,
    accentBorder: inspect ? '#fef08a' : payload.accentColor,
    badge: getBadge(inspect, afford, opts.lvl, opts.border),
    title: opts.title,
    onPointerDown: () => p.onStartUpgradeHold(payload),
    onPointerUp: p.onCancelUpgradeHold,
    onPointerLeave: p.onCancelUpgradeHold,
    onPointerCancel: p.onCancelUpgradeHold,
    onClick: () => p.onUpgradeButtonClick(payload),
    className: `flex-1 min-w-0 h-full ${opts.className}`,
  }
}

const makeUpgradePayload = (
  tower: PlacedTower,
  opts: {
    key: string
    branch?: TowerBranch
    name: string
    nextLevel: number
    desc: string
    cost: number
    accentColor: string
  },
): TowerUpgradePreview => ({ towerId: tower.id, towerType: tower.type, ...opts })

function LinearUpgradeSlot(p: TowerInspectorProps) {
  const { tower, coins, difficulty, onboardingStep, inspectedUpgrade } = p
  const nextUp = getNextUpgradeSpec(tower.type, tower.level, tower.branch)
  if (!nextUp) {
    return null
  }
  const scaledCost = getScaledCost(nextUp.cost, difficulty)
  const [canAfford, upKey] = [coins >= scaledCost, `${tower.id}_lv${tower.level + 1}`]
  const payload = makeUpgradePayload(tower, {
    key: upKey,
    branch: tower.branch === 'none' ? undefined : tower.branch,
    name: nextUp.name,
    nextLevel: tower.level + 1,
    desc: nextUp.desc,
    cost: scaledCost,
    accentColor: nextUp.accentColor,
  })
  let hl = ''
  if (inspectedUpgrade?.key === upKey) {
    hl = 'ring-2 ring-[#fef08a]'
  } else if (onboardingStep === 'upgrade_tower' && canAfford) {
    hl = 'ring-2 ring-amber-300 ss-coach-glow'
  }
  const miss = canAfford ? '' : `, need ${formatNumber(scaledCost - coins)} more`
  return (
    <GameButton
      data-onboarding-target={tower.level === 1 ? 'upgrade_lv2' : undefined}
      {...upgradeBtnProps(p, payload, canAfford ? 'emerald' : 'ironBrass', {
        rivets: false,
        lvl: `L${payload.nextLevel}`,
        border: 'border-[#d4af37]/60',
        title: `Lv.${payload.nextLevel} ${nextUp.name} (${formatNumber(scaledCost)} Coins${miss}) — ${nextUp.desc}. Click or hold to inspect; click again to upgrade.`,
        className: `px-1.5 sm:px-2.5 ${hl}`,
      })}
    >
      <div className="flex items-center justify-center gap-1.5 sm:gap-2 leading-tight w-full min-w-0 pr-4 sm:pr-5">
        <span className="h-[24px] sm:h-[26px] flex items-center justify-center shrink-0">
          {tower.branch === 'none' ? (
            <TowerArtIcon type={tower.type} size={24} />
          ) : (
            <BranchArtIcon branch={tower.branch} size={24} />
          )}
        </span>
        <div className="flex flex-col items-start justify-center gap-0.5 sm:gap-1 min-w-0">
          <span className="text-[10px] sm:text-[11px] md:text-[13px] font-bold text-[#ffffff] leading-[1.1] text-left">
            {nextUp.name}
          </span>
          {coinPill(scaledCost, canAfford, false)}
        </div>
      </div>
    </GameButton>
  )
}

export function TowerInspector(p: TowerInspectorProps) {
  const { tower, coins, difficulty, inspectedUpgrade } = p
  const refund = Math.round(tower.totalSpent * 0.72)

  return (
    <div className="w-full h-full flex items-center justify-between gap-1 sm:gap-1.5 min-w-0">
      <StackBtn
        ui
        variant="sky"
        size="tile"
        title={`Targeting: ${tower.targetRule.toUpperCase()} — ${RULE_DESC[tower.targetRule]}. Click to cycle.`}
        onClick={() => p.onCycleTargetRule(tower.id)}
        className="shrink-0 h-full w-[48px] min-[375px]:w-[52px] min-[860px]:w-[68px] px-0.5 sm:px-1"
        icon={<TargetRuleIcon rule={tower.targetRule} size={18} />}
        label={tower.targetRule}
        iconClass="h-[19px] sm:h-[20px]"
        labelClass="text-[9px] min-[375px]:text-[9.5px] min-[860px]:text-xs font-extrabold uppercase tracking-[0.02em] leading-none"
      />
      <div className="flex-1 min-w-0 h-full flex items-center gap-1 sm:gap-1.5">
        {tower.level === 1 || tower.level === 3 || tower.level === 4 ? (
          <LinearUpgradeSlot {...p} />
        ) : null}
        {tower.level === 2
          ? TOWER_SPECS[tower.type].branches.map((br) => {
              const [cost, upKey] = [getScaledCost(br.cost, difficulty), `${tower.id}_${br.id}`]
              const [afford, inspect] = [coins >= cost, inspectedUpgrade?.key === upKey]
              const payload = makeUpgradePayload(tower, {
                key: upKey,
                branch: br.id,
                name: br.name,
                nextLevel: 3,
                desc: br.tiers[0]?.desc ?? br.desc,
                cost,
                accentColor: br.accentColor,
              })
              const miss = afford ? '' : `, need ${formatNumber(cost - coins)} more`
              return (
                <GameButton
                  key={br.id}
                  {...upgradeBtnProps(p, payload, afford ? 'amethyst' : 'iron', {
                    lvl: 'L3',
                    border: 'border-[#d4af37]/55',
                    title: `Lv.3 Path: ${br.name} (${formatNumber(cost)} Coins${miss}) — ${payload.desc}. Click or hold to inspect; click again to choose path.`,
                    className: `px-1 sm:px-1.5 ${inspect ? 'ring-2 ring-[#fef08a]' : ''}`,
                  })}
                >
                  <div className="flex flex-col items-center justify-center gap-1 leading-none w-full min-w-0">
                    <div className="flex items-center justify-center gap-1 max-w-full">
                      <span
                        className="w-2 h-2 rounded-full shrink-0 border border-white/40"
                        style={{ backgroundColor: br.accentColor }}
                      />
                      <span className="text-[9.5px] sm:text-[10px] md:text-xs font-bold text-[#ffffff] leading-[1.08] text-center break-words">
                        {br.name}
                      </span>
                    </div>
                    {coinPill(cost, afford, true)}
                  </div>
                </GameButton>
              )
            })
          : null}
        {tower.level === 5 ? (
          <span
            title="Maximum Level 5 Apex Tower reached"
            className="ss-chip ss-disp flex-1 h-full inline-flex items-center justify-center gap-2 px-3 rounded-[9px] bg-[#2a1f0f]/95 border-2 border-[#d4af37]/75 text-[#fef08a] font-bold text-xs md:text-sm leading-none"
          >
            <MasteryStarIcon filled size={20} />
            <span className="leading-none">APEX MAX</span>
          </span>
        ) : null}
      </div>
      <StackBtn
        ui
        variant="crimsonDark"
        size="tile"
        title={`Sell this tower and recover +${formatNumber(refund)} Ghost Coins (72% refund)`}
        onClick={() => p.onSellTower(tower.id)}
        className="shrink-0 h-full w-[46px] min-[375px]:w-[50px] min-[860px]:w-[64px] px-0.5 sm:px-1"
        icon={<SellCoinBagIcon size={19} />}
        label={`+${formatCompactNumber(refund)}`}
        iconClass="h-[19px] sm:h-[20px]"
        labelClass="text-[9px] min-[375px]:text-[9.5px] min-[860px]:text-xs font-extrabold text-[#fef08a] leading-none tabular-nums"
      />
      <StackBtn
        ui
        variant="iron"
        size="tile"
        title="Close tower inspector and return to the 6-tower picker"
        onClick={p.onClearSelection}
        className="shrink-0 h-full w-[40px] min-[375px]:w-[44px] min-[860px]:w-[56px] px-0.5 sm:px-1"
        icon={<TowerGridIcon size={18} />}
        label="Back"
        iconClass="h-[19px] sm:h-[20px]"
        labelClass="text-[9px] min-[375px]:text-[9.5px] min-[860px]:text-xs font-bold leading-none"
      />
    </div>
  )
}
