import { formatDecimal, formatNumber } from '../../shared/utils/format.ts'
import { THEME } from '../config/theme.ts'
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
import { GameButton } from './chrome/GameButton.tsx'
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
  first: 'Targets the ghost closest to your sanctuary',
  last: 'Targets the ghost furthest back on the path',
  close: 'Targets the ghost closest to this tower',
  strong: 'Targets the highest-HP ghost in range',
}

const TOWER_PIPS = [1, 2, 3, 4, 5] as const

export interface UpgradePreviewCardProps {
  readonly inspectedUpgrade: TowerUpgradePreview
  readonly coins: number
  readonly onUpgrade: (towerId: string, branch?: TowerBranch) => void
  readonly onClose: () => void
}

/** Floating explainer card showing exact upgrade stats and cost before purchase. */
export function UpgradePreviewCard({
  inspectedUpgrade,
  coins,
  onUpgrade,
  onClose,
}: UpgradePreviewCardProps) {
  const canAfford = coins >= inspectedUpgrade.cost
  const deficit = Math.max(0, inspectedUpgrade.cost - coins)
  const isPathChoice = Boolean(inspectedUpgrade.branch && inspectedUpgrade.nextLevel === 3)

  return (
    <div
      className="ss-drawer-in relative pointer-events-auto w-full max-w-[420px] px-3 py-2.5 rounded-xl border-2 backdrop-blur-xl flex items-center justify-between gap-2.5 shadow-2xl"
      style={{
        ...GAME_DOCK_STYLE,
        borderColor: inspectedUpgrade.accentColor,
      }}
    >
      <OrnamentalCorners color={inspectedUpgrade.accentColor} />
      <div className="relative z-10 flex items-center gap-2.5 min-w-0">
        {inspectedUpgrade.branch ? (
          <BranchArtIcon branch={inspectedUpgrade.branch} size={36} />
        ) : (
          <TowerArtIcon type={inspectedUpgrade.towerType} size={36} />
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="text-xs sm:text-sm font-black tracking-[0.03em] leading-none"
              style={{
                color: inspectedUpgrade.accentColor,
                fontFamily: THEME.displayFont,
              }}
            >
              Lv.{inspectedUpgrade.nextLevel} {inspectedUpgrade.name}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-black/55 border border-[#c9a24b]/40 text-[9px] font-bold text-[#e8cf8a] uppercase">
              {isPathChoice ? 'Path Choice' : 'Upgrade'}
            </span>
          </div>
          <p className="text-[12px] text-[#e8d9b5] leading-snug mt-1">{inspectedUpgrade.desc}</p>
          {!canAfford && (
            <div className="text-[10.5px] font-bold text-[#f59ea8] mt-0.5">
              Need {formatNumber(deficit)} more Coins
            </div>
          )}
        </div>
      </div>
      <div className="relative z-10 shrink-0 flex items-center gap-1.5">
        <GameButton
          variant={canAfford ? 'emerald' : 'iron'}
          size="sm"
          rivets={false}
          disabled={!canAfford}
          title={
            canAfford
              ? `Confirm upgrade to ${inspectedUpgrade.name} for ${formatNumber(inspectedUpgrade.cost)} Ghost Coins`
              : `Need ${formatNumber(deficit)} more Ghost Coins`
          }
          onClick={() => onUpgrade(inspectedUpgrade.towerId, inspectedUpgrade.branch)}
          className="h-[48px] min-w-[66px] px-2.5"
        >
          <div className="flex flex-col items-center justify-center gap-1 leading-none">
            <span className="h-[18px] flex items-center justify-center">
              <UpgradeArrowIcon size={18} />
            </span>
            <span className="inline-flex items-center justify-center gap-0.5 text-[9.5px] font-black leading-none tabular-nums">
              <GhostCoinIcon size={9} />
              <span>{formatNumber(inspectedUpgrade.cost)}</span>
            </span>
          </div>
        </GameButton>
        <GameButton
          variant="iron"
          size="sm"
          rivets={false}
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

export interface TowerHeaderStripProps {
  readonly tower: PlacedTower
  readonly stats: { dmg: number; range: number; fireRate: number } | null
}

/** Floating full-name tower header & live stat bars above the dock. */
export function TowerHeaderStrip({ tower, stats }: TowerHeaderStripProps) {
  return (
    <div
      className="ss-drawer-in relative pointer-events-auto max-w-[96vw] px-3 py-1.5 rounded-xl border border-[#c9a24b]/55 backdrop-blur-xl flex flex-wrap items-center justify-center sm:justify-between gap-x-3 gap-y-1 shadow-xl tabular-nums"
      style={GAME_DOCK_STYLE}
    >
      <div className="flex items-center gap-2">
        <TowerArtIcon type={tower.type} size={22} />
        <span
          className="font-bold text-xs sm:text-[13px] tracking-[0.02em] leading-none whitespace-nowrap"
          style={{
            color: TOWER_SPECS[tower.type].color,
            fontFamily: THEME.displayFont,
          }}
        >
          {getTowerDisplayName(tower.type, tower.level, tower.branch)}
        </span>
        <div className="flex items-center gap-0.5 shrink-0">
          {TOWER_PIPS.map((pip) => (
            <MasteryStarIcon key={pip} filled={pip <= tower.level} size={9} />
          ))}
        </div>
        <span
          className="text-[11px] font-bold text-[#fef08a] leading-none whitespace-nowrap"
          style={{ fontFamily: THEME.uiFont }}
        >
          {formatNumber(tower.pops)} stops
        </span>
      </div>
      {stats ? (
        <div className="hidden sm:flex [@media(max-height:450px)]:hidden items-center gap-2.5">
          <span className="w-px h-4 bg-[#c9a24b]/30 shrink-0" />
          <TowerStatGauge
            label="DMG"
            valueText={formatNumber(stats.dmg)}
            ratio={stats.dmg / 260}
            color="#fb923c"
          />
          <TowerStatGauge
            label="RNG"
            valueText={formatDecimal(stats.range)}
            ratio={stats.range / 10}
            color="#38bdf8"
          />
          <TowerStatGauge
            label="SPD"
            valueText={`${formatDecimal(stats.fireRate)}/s`}
            ratio={stats.fireRate / 4}
            color="#c084fc"
          />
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

function getUpgradeHighlightClass(
  isInspecting: boolean,
  onboardingStep: OnboardingStep,
  canAfford: boolean,
): string {
  if (isInspecting) {
    return 'ring-2 ring-[#fef08a]'
  }
  return onboardingStep === 'upgrade_tower' && canAfford
    ? 'ring-2 ring-amber-300 animate-pulse'
    : ''
}

function LinearUpgradeSlot({
  tower,
  coins,
  difficulty,
  onboardingStep,
  inspectedUpgrade,
  onStartUpgradeHold,
  onCancelUpgradeHold,
  onUpgradeButtonClick,
}: {
  tower: PlacedTower
  coins: number
  difficulty: DifficultyId
  onboardingStep: OnboardingStep
  inspectedUpgrade: TowerUpgradePreview | null
  onStartUpgradeHold: (payload: TowerUpgradePreview) => void
  onCancelUpgradeHold: () => void
  onUpgradeButtonClick: (payload: TowerUpgradePreview) => void
}) {
  const nextUp = getNextUpgradeSpec(tower.type, tower.level, tower.branch)
  if (!nextUp) {
    return null
  }
  const scaledCost = getScaledCost(nextUp.cost, difficulty)
  const canAfford = coins >= scaledCost
  const upKey = `${tower.id}_lv${tower.level + 1}`
  const isInspecting = inspectedUpgrade?.key === upKey
  const payload: TowerUpgradePreview = {
    key: upKey,
    towerId: tower.id,
    towerType: tower.type,
    branch: tower.branch === 'none' ? undefined : tower.branch,
    name: nextUp.name,
    nextLevel: tower.level + 1,
    desc: nextUp.desc,
    cost: scaledCost,
    accentColor: nextUp.accentColor,
  }
  const highlightClass = getUpgradeHighlightClass(isInspecting, onboardingStep, canAfford)

  return (
    <GameButton
      variant={canAfford ? 'emerald' : 'ironBrass'}
      size="tile"
      rivets={false}
      style={{ fontFamily: THEME.uiFont }}
      accentBorder={isInspecting ? '#fef08a' : nextUp.accentColor}
      badge={
        <span
          className={`px-1.5 py-[1.5px] rounded text-[8.5px] font-extrabold leading-none border ${
            isInspecting && canAfford
              ? 'bg-[#fef08a] text-[#140b02] border-white'
              : 'bg-[#09070d]/90 text-[#fef08a] border-[#d4af37]/60'
          }`}
        >
          {isInspecting && canAfford ? 'BUY' : `L${payload.nextLevel}`}
        </span>
      }
      title={`Lv.${payload.nextLevel} ${nextUp.name} (${formatNumber(scaledCost)} Coins${
        canAfford ? '' : `, need ${formatNumber(scaledCost - coins)} more`
      }) — ${nextUp.desc}. Click or hold to inspect; click again to upgrade.`}
      onPointerDown={() => onStartUpgradeHold(payload)}
      onPointerUp={onCancelUpgradeHold}
      onPointerLeave={onCancelUpgradeHold}
      onPointerCancel={onCancelUpgradeHold}
      onClick={() => onUpgradeButtonClick(payload)}
      className={`flex-1 min-w-0 h-full px-2.5 ${highlightClass}`}
    >
      <div className="flex items-center justify-center gap-2 leading-tight w-full min-w-0 pr-5">
        <span className="h-[26px] flex items-center justify-center shrink-0">
          {tower.branch === 'none' ? (
            <TowerArtIcon type={tower.type} size={26} />
          ) : (
            <BranchArtIcon branch={tower.branch} size={26} />
          )}
        </span>
        <div className="flex flex-col items-start justify-center gap-1 min-w-0">
          <span className="text-[11px] font-bold text-[#ffffff] leading-[1.12] text-left">
            {nextUp.name}
          </span>
          <span
            className={`inline-flex items-center justify-center gap-1 px-1.5 py-[2px] rounded bg-black/45 border border-amber-300/35 text-[10px] font-extrabold leading-none tabular-nums ${
              canAfford ? 'text-[#fef08a]' : 'text-[#fda4af]'
            }`}
          >
            <GhostCoinIcon size={10} />
            <span>{formatNumber(scaledCost)}</span>
          </span>
        </div>
      </div>
    </GameButton>
  )
}

/** Left dock inspector panel for targeting, upgrades/branch choice, selling, and closing. */
export function TowerInspector({
  tower,
  coins,
  difficulty,
  onboardingStep,
  inspectedUpgrade,
  onCycleTargetRule,
  onSellTower,
  onClearSelection,
  onStartUpgradeHold,
  onCancelUpgradeHold,
  onUpgradeButtonClick,
}: TowerInspectorProps) {
  const refund = Math.round(tower.totalSpent * 0.72)

  return (
    <div className="w-full h-full flex items-center justify-between gap-1.5 min-w-0">
      <GameButton
        variant="sky"
        size="tile"
        rivets={false}
        style={{ fontFamily: THEME.uiFont }}
        title={`Targeting: ${tower.targetRule.toUpperCase()} — ${RULE_DESC[tower.targetRule]}. Click to cycle.`}
        onClick={() => onCycleTargetRule(tower.id)}
        className="shrink-0 h-full w-[64px] sm:w-[70px] px-1"
      >
        <div className="flex flex-col items-center justify-center gap-1 leading-none">
          <span className="h-[20px] flex items-center justify-center">
            <TargetRuleIcon rule={tower.targetRule} size={18} />
          </span>
          <span className="text-[10px] font-extrabold uppercase tracking-[0.02em] leading-none">
            {tower.targetRule}
          </span>
        </div>
      </GameButton>

      <div className="flex-1 min-w-0 h-full flex items-center gap-1.5">
        {(tower.level === 1 || tower.level === 3 || tower.level === 4) && (
          <LinearUpgradeSlot
            tower={tower}
            coins={coins}
            difficulty={difficulty}
            onboardingStep={onboardingStep}
            inspectedUpgrade={inspectedUpgrade}
            onStartUpgradeHold={onStartUpgradeHold}
            onCancelUpgradeHold={onCancelUpgradeHold}
            onUpgradeButtonClick={onUpgradeButtonClick}
          />
        )}

        {tower.level === 2 &&
          TOWER_SPECS[tower.type].branches.map((br) => {
            const scaledCost = getScaledCost(br.cost, difficulty)
            const canAfford = coins >= scaledCost
            const upKey = `${tower.id}_${br.id}`
            const isInspecting = inspectedUpgrade?.key === upKey
            const payload: TowerUpgradePreview = {
              key: upKey,
              towerId: tower.id,
              towerType: tower.type,
              branch: br.id,
              name: br.name,
              nextLevel: 3,
              desc: br.tiers[0]?.desc ?? br.desc,
              cost: scaledCost,
              accentColor: br.accentColor,
            }
            return (
              <GameButton
                key={br.id}
                variant={canAfford ? 'amethyst' : 'iron'}
                size="tile"
                rivets={false}
                style={{ fontFamily: THEME.uiFont }}
                accentBorder={isInspecting ? '#fef08a' : br.accentColor}
                badge={
                  <span
                    className={`px-1 py-[1.5px] rounded text-[8px] font-extrabold leading-none border ${
                      isInspecting && canAfford
                        ? 'bg-[#fef08a] text-[#140b02] border-white'
                        : 'bg-[#09070d]/90 text-[#fef08a] border-[#d4af37]/55'
                    }`}
                  >
                    {isInspecting && canAfford ? 'BUY' : 'L3'}
                  </span>
                }
                title={`Lv.3 Path: ${br.name} (${formatNumber(scaledCost)} Coins${
                  canAfford ? '' : `, need ${formatNumber(scaledCost - coins)} more`
                }) — ${payload.desc}. Click or hold to inspect; click again to choose path.`}
                onPointerDown={() => onStartUpgradeHold(payload)}
                onPointerUp={onCancelUpgradeHold}
                onPointerLeave={onCancelUpgradeHold}
                onPointerCancel={onCancelUpgradeHold}
                onClick={() => onUpgradeButtonClick(payload)}
                className={`flex-1 min-w-0 h-full px-1.5 ${
                  isInspecting ? 'ring-2 ring-[#fef08a]' : ''
                }`}
              >
                <div className="flex flex-col items-center justify-center gap-1 leading-none w-full min-w-0">
                  <div className="flex items-center justify-center gap-1 max-w-full">
                    <span
                      className="w-2 h-2 rounded-full shrink-0 border border-white/40"
                      style={{ backgroundColor: br.accentColor }}
                    />
                    <span className="text-[10px] font-bold text-[#ffffff] leading-[1.1] text-center">
                      {br.name}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center justify-center gap-0.5 px-1.5 py-[2px] rounded bg-black/45 border border-amber-300/35 text-[9.5px] font-extrabold leading-none tabular-nums ${
                      canAfford ? 'text-[#fef08a]' : 'text-[#fda4af]'
                    }`}
                  >
                    <GhostCoinIcon size={9} />
                    <span>{formatNumber(scaledCost)}</span>
                  </span>
                </div>
              </GameButton>
            )
          })}

        {tower.level === 5 && (
          <span
            title="Maximum Level 5 Apex Tower reached"
            className="ss-chip flex-1 h-full inline-flex items-center justify-center gap-2 px-3 rounded-[9px] bg-[#2a1f0f]/95 border-2 border-[#d4af37]/75 text-[#fef08a] font-bold text-xs leading-none"
            style={{ fontFamily: THEME.displayFont }}
          >
            <MasteryStarIcon filled size={20} />
            <span className="leading-none">APEX MAX</span>
          </span>
        )}
      </div>

      <GameButton
        variant="crimsonDark"
        size="tile"
        rivets={false}
        style={{ fontFamily: THEME.uiFont }}
        title={`Sell this tower and recover +${formatNumber(refund)} Ghost Coins (72% refund)`}
        onClick={() => onSellTower(tower.id)}
        className="shrink-0 h-full w-[56px] px-1"
      >
        <div className="flex flex-col items-center justify-center gap-1 leading-none">
          <span className="h-[20px] flex items-center justify-center">
            <SellCoinBagIcon size={20} />
          </span>
          <span className="text-[10px] font-extrabold text-[#fef08a] leading-none tabular-nums">
            +{formatNumber(refund)}
          </span>
        </div>
      </GameButton>

      <GameButton
        variant="iron"
        size="tile"
        rivets={false}
        style={{ fontFamily: THEME.uiFont }}
        title="Close tower inspector and return to the 6-tower picker"
        onClick={onClearSelection}
        className="shrink-0 h-full w-[48px] px-1"
      >
        <div className="flex flex-col items-center justify-center gap-1 leading-none">
          <span className="h-[20px] flex items-center justify-center">
            <TowerGridIcon size={18} />
          </span>
          <span className="text-[10px] font-bold leading-none">Back</span>
        </div>
      </GameButton>
    </div>
  )
}
