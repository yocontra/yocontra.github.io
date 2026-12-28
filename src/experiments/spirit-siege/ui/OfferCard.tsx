import { X } from 'lucide-react'
import { formatNumber, formatSignedNumber } from '../../shared/utils/format.ts'
import { STORY_MAPS } from '../config/maps.ts'
import { getHelpHealth, AWAY_GEMS, HELP_COINS } from '../platform/offers.ts'
import { getRunResources } from '../platform/useSpiritSiegeActions.ts'
import type { SiegeController } from '../platform/useSpiritSiegeController.ts'
import { GameButton } from './chrome/GameButton.tsx'
import { GAME_PANEL_STYLE } from './chrome/Styles.ts'
import { HouseHeartIcon, StarGemIcon } from './icons/HudActionIcons.tsx'

export const getHelpText = (houseHealth: number): string =>
  `${formatSignedNumber(HELP_COINS)} coins · ${formatSignedNumber(houseHealth)} house health`

/** One friendly offer above the title dock. It never covers Play and never takes the first focus. */
export function OfferCard({ c }: { c: SiegeController }) {
  if (!c.titleOffer) {
    return null
  }
  const { offerLevel, difficulty, homeUpgrades } = c.save.meta
  const estate = STORY_MAPS[offerLevel - 1]?.name ?? ''
  const isGift = c.titleOffer === 'away'
  const { initialMaxHp } = getRunResources({
    level: offerLevel,
    difficulty,
    homeUpgrades,
    assistOn: c.save.settings.assistOn,
    dailyTwist: 'none',
  })
  return (
    <div
      className="ss-ui relative w-full max-w-[560px] mx-auto mb-2 border-2 border-[#c9a24b]/55 rounded-xl p-2.5 [@media(max-height:450px)]:py-2 flex flex-wrap sm:flex-nowrap items-center gap-2.5"
      style={GAME_PANEL_STYLE}
      data-testid="offer-card"
    >
      {isGift ? <StarGemIcon size={26} /> : <HouseHeartIcon size={26} />}
      <div className="flex-1 min-w-0 flex flex-col gap-0.5 text-left">
        <span className="ss-disp font-bold text-[13px] sm:text-[15px] text-[#f5e1a4] leading-tight">
          {isGift ? 'Welcome back!' : `Another try at ${estate}?`}
        </span>
        <span className="text-xs font-semibold text-[#e8dcc2] leading-snug tabular-nums">
          {isGift
            ? `${formatNumber(AWAY_GEMS)} Star Gems for you. Next stop: ${estate}.`
            : getHelpText(getHelpHealth(initialMaxHp))}
        </span>
      </div>
      <GameButton
        variant="emerald"
        size="md"
        title={isGift ? 'Take the Star Gems' : `Play ${estate} with extra coins and house health`}
        data-testid="take-offer"
        onClick={isGift ? c.takeGift : () => c.startHelpedRun(offerLevel, 0)}
        className="h-[44px] px-3 shrink-0 order-last w-full sm:order-none sm:w-auto"
      >
        <span className="text-xs sm:text-[13px]">{isGift ? 'TAKE GIFT' : 'PLAY WITH HELP'}</span>
      </GameButton>
      <GameButton
        variant="iron"
        size="md"
        title="Close"
        aria-label="Close"
        data-testid="close-offer"
        onClick={c.closeOffer}
        className="h-[44px] w-[44px] px-0 shrink-0"
      >
        <X size={16} />
      </GameButton>
    </div>
  )
}
