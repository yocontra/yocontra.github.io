import type { RelicDef } from '../../config/catalog.ts'
import { THEME } from '../../config/theme.ts'
import { VICTORIAN_BTN_STEPPER, VICTORIAN_PANEL } from '../chrome/Tokens.tsx'
import { ChevronLeftIcon, ChevronRightIcon } from '../icons/UiChromeIcons.tsx'
import { RelicCharmIcon } from '../icons/UpgradeRelicIcons.tsx'

export const DISPLAY_FONT_STYLE = { fontFamily: THEME.displayFont }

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

export function formatShortDate(dateKey: string): string {
  const parts = dateKey.split('-')
  if (parts.length !== 3) {
    return dateKey
  }
  const monthIdx = Number(parts[1]) - 1
  const dayNum = Number(parts[2])
  if (monthIdx < 0 || monthIdx > 11 || !Number.isFinite(dayNum)) {
    return dateKey
  }
  return `${MONTH_ABBR[monthIdx]} ${dayNum}`
}

/** Reusable Relic stepper shared between Start Modal and Between-Shift Workshop. */
export function RelicSelectorCard({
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
        title={`Previous Relic (current: ${relic.name})`}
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
        title={`Next Relic (current: ${relic.name})`}
        onClick={() => onCycle(1)}
        className={VICTORIAN_BTN_STEPPER}
      >
        <ChevronRightIcon size={17} className="text-[#fae4a4]" />
      </button>
    </div>
  )
}
