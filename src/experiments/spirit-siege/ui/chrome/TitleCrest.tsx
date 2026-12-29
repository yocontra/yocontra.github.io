import { Trophy } from 'lucide-react'
import { IconSvg } from '../../../shared/ui/svgParts.tsx'
import { formatCompactNumber, formatNumber } from '../../../shared/utils/format.ts'
import { HauntedManorCrest, OrnamentalCorners } from '../icons/CrestIcons.tsx'
import { svg } from '../icons/svgHelpers.tsx'
import { GAME_DOCK_STYLE } from './Styles.ts'

const FRAME_CORNERS = [
  'top-2 left-2',
  'top-2 right-2 -scale-x-100',
  'bottom-2 left-2 -scale-y-100',
  'bottom-2 right-2 -scale-x-100 -scale-y-100',
] as const
const FRAME_SHAPES = svg`
  ps | M3 34V11C3 6.6 6.6 3 11 3H34 | #c9a24b | 1.6
  ps | M8.5 23V12C8.5 10 10 8.5 12 8.5H23 | #52bfa4 | 1.1 | so=0.55
  pg | 8.5,8.5 12.2,10.5 8.5,12.5 4.8,10.5 | #d4af37 | - | fo=0.78
`
const GEM_SHAPES = svg`pg | 10,1.5 17.5,7.2 14.5,18 5.5,18 2.5,7.2 | #79a7c7 | #e3f1fa | sw=1.4`

export function ViewportGothicFrame() {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      aria-hidden="true"
      style={{ boxShadow: 'inset 0 0 72px rgba(7, 4, 12, 0.62)' }}
    >
      {FRAME_CORNERS.map((pos) => (
        <IconSvg
          key={pos}
          size={40}
          viewBox="0 0 44 44"
          className={`absolute ${pos} opacity-50 max-[480px]:hidden`}
          shapes={FRAME_SHAPES}
        />
      ))}
    </div>
  )
}

const CREST_CHIP =
  'ss-chip ss-disp inline-flex items-center justify-center gap-1 h-[22px] md:h-[26px] px-2 md:px-2.5 rounded-[6px] leading-none border'

export function GameTitleCrestBanner({
  title,
  starGems,
  achievementsUnlocked,
  achievementsTotal = 30,
  bestEndlessRound,
  centuryUnlocked = false,
}: {
  title: string
  starGems: number
  achievementsUnlocked: number
  achievementsTotal?: number
  bestEndlessRound: number
  centuryUnlocked?: boolean
}) {
  return (
    <div
      className="relative flex items-center gap-3 min-w-0 w-full sm:w-auto px-3.5 py-2 [@media(max-height:450px)]:py-1.5 rounded-xl border-2 border-[#c9a24b]/55 backdrop-blur-xl"
      style={GAME_DOCK_STYLE}
    >
      <OrnamentalCorners color="#d4af37" />
      <div className="relative [@media(max-height:450px)]:hidden shrink-0">
        <div className="absolute -inset-1.5 rounded-full bg-[#d4af37]/15 blur-md" />
        <HauntedManorCrest size={54} />
      </div>
      <div className="min-w-0 relative z-10 flex flex-col justify-center">
        <h1 className="ss-disp text-xl sm:text-3xl [@media(max-height:450px)]:text-lg font-black tracking-[0.04em] leading-[1.06] bg-gradient-to-b from-[#fdf5dc] via-[#e8cf8a] to-[#b5872f] bg-clip-text text-transparent drop-shadow-[0_3px_10px_rgba(0,0,0,0.92)]">
          {title}
        </h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] md:text-[13px] font-bold tabular-nums leading-none">
          <span
            className={`${CREST_CHIP} min-w-[52px] bg-[#142230]/90 border-[#79a7c7]/45 text-[#c8e0f0]`}
            title="Star Gems earned by defending houses and challenges — spend on House Upgrades"
          >
            <IconSvg size={11} viewBox="0 0 20 20" shapes={GEM_SHAPES} />
            <span>{formatCompactNumber(starGems)}</span>
          </span>
          <span
            data-testid="title-achievements"
            className={`${CREST_CHIP} bg-[#2a1f0f]/90 border-[#c9a24b]/50 text-[#f0dba3]`}
            title={`Challenges unlocked: ${formatNumber(achievementsUnlocked)} of ${formatNumber(achievementsTotal)}`}
          >
            <Trophy size={11} className="text-[#facc15] shrink-0" />
            <span>
              {formatNumber(achievementsUnlocked)}/{formatNumber(achievementsTotal)}
            </span>
          </span>
          {bestEndlessRound > 0 ? (
            <span
              className={`${CREST_CHIP} bg-[#0e2a24]/90 border-[#52bfa4]/50 text-[#9ce5d1]`}
              title="Highest Endless round reached"
            >
              <span>Best R{formatCompactNumber(bestEndlessRound)}</span>
            </span>
          ) : null}
          {centuryUnlocked ? (
            <span
              className="ss-chip ss-ui inline-flex items-center justify-center gap-1 h-[22px] md:h-[26px] px-2 md:px-2.5 rounded-[6px] border border-[#fef08a] text-[#140b02] font-extrabold leading-none shadow-[0_0_12px_rgba(250,204,21,0.5)]"
              style={{ backgroundImage: 'linear-gradient(180deg, #fef08a 0%, #d4af37 100%)' }}
              title="Round 100 Conquered! Astral Century Crown active (+15% Tower DMG & SPD permanently!)"
            >
              <span>★ R100 CENTURION</span>
            </span>
          ) : null}
        </div>
      </div>
    </div>
  )
}
