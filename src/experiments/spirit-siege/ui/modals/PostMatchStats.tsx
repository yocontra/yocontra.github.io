import { formatNumber } from '../../../shared/utils/format.ts'
import { THEME } from '../../config/theme.ts'
import type { RunStatsSummary } from '../../types.ts'
import { VICTORIAN_CARD_STYLE } from '../chrome/Styles.ts'
import { TowerArtIcon } from '../icons/TowerIcons.tsx'

/** Reusable 3-column post-match breakdown grid shared by Level Complete, Victory & Game Over. */
export function PostMatchStatsGrid({
  runStats,
  labelColor = '#b8a786',
}: {
  runStats: RunStatsSummary
  labelColor?: string
}) {
  return (
    <div className="[@media(max-height:450px)]:hidden w-full grid grid-cols-3 gap-1.5 text-center tabular-nums">
      <div
        className="h-[56px] p-2 rounded-[8px] border flex flex-col items-center justify-center gap-1.5 leading-none"
        style={VICTORIAN_CARD_STYLE}
      >
        <div
          className="text-[10px] font-semibold uppercase tracking-wide leading-none"
          style={{ color: labelColor, fontFamily: THEME.displayFont }}
        >
          Stopped
        </div>
        <div className="h-[18px] flex items-center justify-center text-sm font-bold text-[#f7ecd0] leading-none">
          {formatNumber(runStats.ghostsStopped)}
        </div>
      </div>
      <div
        className="h-[56px] p-2 rounded-[8px] border flex flex-col items-center justify-center gap-1.5 leading-none"
        style={VICTORIAN_CARD_STYLE}
      >
        <div
          className="text-[10px] font-semibold uppercase tracking-wide leading-none"
          style={{ color: labelColor, fontFamily: THEME.displayFont }}
        >
          Combos
        </div>
        <div className="h-[18px] flex items-center justify-center text-sm font-bold text-[#8fe0cb] leading-none">
          {formatNumber(runStats.combosTriggered)}
        </div>
      </div>
      <div
        className="h-[56px] p-2 rounded-[8px] border flex flex-col items-center justify-center gap-1.5 leading-none"
        style={VICTORIAN_CARD_STYLE}
      >
        <div
          className="text-[10px] font-semibold uppercase tracking-wide leading-none"
          style={{ color: labelColor, fontFamily: THEME.displayFont }}
        >
          MVP
        </div>
        {runStats.mvpTower ? (
          <div className="h-[18px] flex items-center justify-center gap-1 leading-none">
            <TowerArtIcon type={runStats.mvpTower.type} size={18} />
            <span className="text-xs font-bold text-[#f0dba3] leading-none">
              {formatNumber(runStats.mvpTower.pops)}
            </span>
          </div>
        ) : (
          <div className="h-[18px] flex items-center justify-center text-xs font-bold text-[#7c6f59] leading-none">
            —
          </div>
        )}
      </div>
    </div>
  )
}
