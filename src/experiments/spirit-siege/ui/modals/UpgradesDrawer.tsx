import { Home } from 'lucide-react'
import { formatNumber } from '../../../shared/utils/format.ts'
import { HOME_UPGRADES } from '../../config/progression.ts'
import { THEME } from '../../config/theme.ts'
import type { HomeUpgradeId, HomeUpgradesState } from '../../types.ts'
import { GameButton } from '../chrome/GameButton.tsx'
import { GAME_DOCK_STYLE, GAME_PANEL_STYLE, VICTORIAN_CARD_STYLE } from '../chrome/Styles.ts'
import { HomeUpgradeIcon } from '../icons/BranchPerkIcons.tsx'
import { BrassDivider, OrnamentalCorners } from '../icons/CrestIcons.tsx'
import {
  CheckSealIcon,
  ChevronNavIcon,
  StarGemIcon,
  UpgradeArrowIcon,
} from '../icons/HudActionIcons.tsx'

function HomeUpgradeRow({
  upgrade,
  level,
  starGems,
  onBuy,
}: {
  upgrade: (typeof HOME_UPGRADES)[number]
  level: number
  starGems: number
  onBuy: () => void
}) {
  const maxed = level >= upgrade.maxLevel
  const cost = upgrade.baseCost + level * upgrade.costStep
  const canBuy = !maxed && starGems >= cost
  let buttonTitle = `Upgrade ${upgrade.name} for ${formatNumber(cost)} Star Gems — ${upgrade.desc}`
  if (maxed) {
    buttonTitle = `${upgrade.name} is at maximum level`
  } else if (!canBuy) {
    buttonTitle = `Need ${formatNumber(cost - starGems)} more Star Gems to upgrade ${upgrade.name} (${formatNumber(cost)} required)`
  }

  return (
    <div
      className="w-full p-2.5 rounded-[9px] border flex items-center justify-between gap-2.5"
      style={VICTORIAN_CARD_STYLE}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <HomeUpgradeIcon id={upgrade.id} size={34} />
        <div className="min-w-0">
          <div className="font-bold text-sm text-[#f7ecd0] flex flex-wrap items-center gap-2 leading-none mb-1">
            <span
              className="ss-opt-text"
              style={{ color: upgrade.color, fontFamily: THEME.displayFont }}
            >
              {upgrade.name}
            </span>
            <span
              className="ss-chip inline-flex items-center justify-center h-[18px] px-1.5 rounded-[4px] bg-[#0a070f] border border-[#c9a24b]/35 text-[9.5px] text-[#d4c4a2] tabular-nums leading-none"
              style={{ fontFamily: THEME.displayFont }}
            >
              <span>
                Lv.{level}/{upgrade.maxLevel}
              </span>
            </span>
          </div>
          <div className="text-xs text-[#cbbca0] leading-snug">{upgrade.desc}</div>
        </div>
      </div>
      <GameButton
        variant={maxed ? 'iron' : 'gold'}
        size="sm"
        rivets={false}
        disabled={!canBuy}
        title={buttonTitle}
        onClick={onBuy}
        className="shrink-0 h-[48px] w-[78px] px-1"
      >
        <div className="flex flex-col items-center justify-center gap-1 leading-none">
          {maxed ? (
            <>
              <span className="h-[16px] flex items-center justify-center">
                <CheckSealIcon size={16} />
              </span>
              <span className="text-[9px] leading-none">MAX</span>
            </>
          ) : (
            <>
              <span className="h-[16px] flex items-center justify-center">
                <UpgradeArrowIcon size={16} />
              </span>
              <span className="inline-flex items-center justify-center gap-0.5 text-[10px] leading-none tabular-nums">
                <StarGemIcon size={10} />
                <span>{formatNumber(cost)}</span>
              </span>
            </>
          )}
        </div>
      </GameButton>
    </div>
  )
}

/** Live 3D Sanctuary showcase + Sanctuary Upgrades drawer. */
export function SanctuaryUpgradesDrawer({
  currentMapName,
  starGems,
  homeUpgrades,
  onBuyUpgrade,
  onClose,
}: {
  currentMapName: string
  starGems: number
  homeUpgrades: HomeUpgradesState
  onBuyUpgrade: (id: HomeUpgradeId) => void
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none flex flex-col md:flex-row justify-between"
      role="dialog"
      aria-modal="true"
      data-game-modal="true"
      style={{
        background:
          'linear-gradient(180deg, rgba(10,7,15,0.45) 0%, rgba(10,7,15,0.02) 32%, rgba(10,7,15,0.12) 60%, rgba(10,7,15,0.72) 100%)',
        paddingTop: 'max(10px, env(safe-area-inset-top, 0px))',
        paddingRight: 'max(10px, env(safe-area-inset-right, 0px))',
        paddingBottom: 'max(10px, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(10px, env(safe-area-inset-left, 0px))',
      }}
    >
      <div className="flex-1 min-h-[34vh] md:min-h-0 flex flex-col justify-between p-1.5 sm:p-3">
        <div
          className="pointer-events-auto self-start inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 border-[#c9a24b]/55 backdrop-blur-md"
          style={GAME_DOCK_STYLE}
        >
          <Home size={18} className="text-[#e8cf8a]" />
          <div>
            <div
              className="text-xs sm:text-sm font-black text-[#f5e1a4] leading-none"
              style={{ fontFamily: THEME.displayFont }}
            >
              {currentMapName}
            </div>
            <div className="text-[10px] text-[#cbbca0] mt-0.5">
              Live 3D Sanctuary Preview — upgrades appear immediately!
            </div>
          </div>
        </div>
      </div>

      <div className="pointer-events-auto w-full md:w-[400px] lg:w-[430px] md:self-center shrink-0">
        <div
          className="relative w-full max-h-[58dvh] md:max-h-[calc(100dvh-28px)] overflow-y-auto touch-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#c9a24b]/60 rounded-xl p-3.5 sm:p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5"
          style={GAME_PANEL_STYLE}
        >
          <OrnamentalCorners color="#d4af37" />
          <div className="w-full flex items-center justify-between gap-2">
            <h2
              className="text-lg sm:text-2xl font-black text-[#e8cf8a] tracking-[0.04em] leading-none"
              style={{ fontFamily: THEME.displayFont }}
            >
              Sanctuary Upgrades
            </h2>
            <span
              title={`Available Star Gems: ${formatNumber(starGems)}`}
              className="ss-chip inline-flex items-center justify-center gap-1.5 h-[28px] px-2.5 rounded-[7px] bg-[#2a1f0f] border border-[#c9a24b]/60 text-[#f5e1a4] font-bold text-xs leading-none tabular-nums"
              style={{ fontFamily: THEME.displayFont }}
            >
              <StarGemIcon size={13} />
              <span className="leading-none">{formatNumber(starGems)}</span>
            </span>
          </div>
          <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
            <BrassDivider color="#d4af37" />
          </div>

          <div className="w-full flex flex-col gap-2">
            {HOME_UPGRADES.map((up) => (
              <HomeUpgradeRow
                key={up.id}
                upgrade={up}
                level={homeUpgrades[up.id]}
                starGems={starGems}
                onBuy={() => onBuyUpgrade(up.id)}
              />
            ))}
          </div>

          <GameButton
            variant="ironBrass"
            size="md"
            title="Return from Sanctuary Upgrades"
            onClick={onClose}
            className="w-full"
          >
            <ChevronNavIcon dir="left" size={16} />
            <span>Done</span>
          </GameButton>
        </div>
      </div>
    </div>
  )
}
