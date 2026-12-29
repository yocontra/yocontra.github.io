import type { CSSProperties, ReactNode } from 'react'
import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { formatCompactNumber, formatNumber } from '../../../shared/utils/format.ts'
import { BrassDivider, OrnamentalCorners } from '../icons/CrestIcons.tsx'
import { StarGemIcon } from '../icons/HudActionIcons.tsx'
import { GAME_PANEL_STYLE } from './Styles.ts'

export function GemChip({ starGems }: { starGems: number }) {
  return (
    <span
      title={`Available Star Gems: ${formatNumber(starGems)}`}
      className="ss-chip ss-disp inline-flex items-center justify-center gap-1.5 h-[28px] px-2.5 rounded-[7px] bg-[#2a1f0f] border border-[#c9a24b]/60 text-[#f5e1a4] font-bold text-xs leading-none tabular-nums"
    >
      <StarGemIcon size={13} />
      <span className="leading-none">{formatCompactNumber(starGems)}</span>
    </span>
  )
}

export function ModalShell({
  title,
  titleNode,
  titleClass = 'text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl text-[#e8cf8a]',
  accent = '#d4af37',
  borderClass = 'border-[#c9a24b]/55',
  tone = 'neutral',
  zIndex = 50,
  maxWidthClass,
  panelClass = 'max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5',
  panelStyle,
  headerRight,
  topSlot,
  showDivider = true,
  children,
}: {
  title?: string
  titleNode?: ReactNode
  titleClass?: string
  accent?: string
  borderClass?: string
  tone?: 'neutral' | 'victory' | 'danger'
  zIndex?: number
  maxWidthClass?: string
  panelClass?: string
  panelStyle?: CSSProperties
  headerRight?: ReactNode
  topSlot?: ReactNode
  showDivider?: boolean
  children: ReactNode
}) {
  const heading = titleNode ?? (
    <h2
      className={`ss-disp font-black tracking-[0.04em] ${headerRight ? 'leading-none' : ''} ${titleClass}`}
    >
      {title}
    </h2>
  )
  return (
    <MenuOverlay tone={tone} zIndex={zIndex} maxWidthClass={maxWidthClass}>
      <div
        className={`relative w-full flex flex-col items-center backdrop-blur-xl border-2 ${borderClass} rounded-xl ${panelClass}`}
        style={{ ...GAME_PANEL_STYLE, ...panelStyle }}
      >
        <OrnamentalCorners color={accent} />
        {topSlot}
        {headerRight ? (
          <div className="w-full flex items-center justify-between gap-2">
            {heading}
            {headerRight}
          </div>
        ) : (
          heading
        )}
        {showDivider ? (
          <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
            <BrassDivider color={accent} />
          </div>
        ) : null}
        {children}
      </div>
    </MenuOverlay>
  )
}
