import { formatNumber } from '../../../shared/utils/format.ts'
import { THEME } from '../../config/theme.ts'
import { HauntedManorCrest, OrnamentalCorners } from '../icons/CrestIcons.tsx'
import { GAME_DOCK_STYLE } from './Styles.ts'

const FRAME_CORNER_POSITIONS = [
  'top-2 left-2',
  'top-2 right-2 -scale-x-100',
  'bottom-2 left-2 -scale-y-100',
  'bottom-2 right-2 -scale-x-100 -scale-y-100',
] as const

/** Subtle wrought-iron filigree corner framing & gaslamp twilight vignette over the 3D canvas edges. */
export function ViewportGothicFrame() {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      aria-hidden="true"
      style={{
        boxShadow: 'inset 0 0 72px rgba(7, 4, 12, 0.62)',
      }}
    >
      {FRAME_CORNER_POSITIONS.map((pos) => (
        <svg
          key={pos}
          width="40"
          height="40"
          viewBox="0 0 44 44"
          fill="none"
          aria-hidden="true"
          className={`absolute ${pos} opacity-50 max-[480px]:hidden`}
        >
          <path
            d="M3 34V11C3 6.6 6.6 3 11 3H34"
            stroke="#c9a24b"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M8.5 23V12C8.5 10 10 8.5 12 8.5H23"
            stroke="#52bfa4"
            strokeOpacity="0.55"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <polygon points="8.5,8.5 12.2,10.5 8.5,12.5 4.8,10.5" fill="#d4af37" fillOpacity="0.78" />
        </svg>
      ))}
    </div>
  )
}

/** Bespoke Illustrated Victorian Manor Crest & Carved Brass Title Plaque for the Start Screen. */
export function GameTitleCrestBanner({
  title,
  starGems,
  dailyStreak,
  bestEndlessRound,
  centuryUnlocked = false,
}: {
  title: string
  starGems: number
  dailyStreak: number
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
      <div className="min-w-0 relative z-10">
        <div className="[@media(max-height:450px)]:hidden flex items-center gap-1.5 mb-1 leading-none">
          <svg
            width="16"
            height="8"
            viewBox="0 0 16 8"
            fill="none"
            aria-hidden="true"
            className="block shrink-0"
          >
            <path
              d="M1 4H12M12 1.5L15 4L12 6.5"
              stroke="#d4af37"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span
            className="ss-opt-text text-[9px] font-bold uppercase tracking-[0.22em] text-[#d4af37]"
            style={{ fontFamily: THEME.displayFont }}
          >
            Hold Your Keep Against The Night
          </span>
        </div>
        <h1
          className="text-xl sm:text-3xl [@media(max-height:450px)]:text-lg font-black tracking-[0.04em] leading-[1.06] bg-gradient-to-b from-[#fdf5dc] via-[#e8cf8a] to-[#b5872f] bg-clip-text text-transparent drop-shadow-[0_3px_10px_rgba(0,0,0,0.92)]"
          style={{ fontFamily: THEME.displayFont }}
        >
          {title}
        </h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums leading-none">
          <span
            className="ss-chip inline-flex items-center justify-center gap-1 h-[22px] min-w-[52px] px-2 rounded-[6px] bg-[#142230]/90 border border-[#79a7c7]/45 text-[#c8e0f0] leading-none"
            style={{ fontFamily: THEME.displayFont }}
            title="Star Gems earned by defending sanctuaries and contracts — spend on Sanctuary Upgrades"
          >
            <svg width="11" height="11" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <polygon
                points="10,1.5 17.5,7.2 14.5,18 5.5,18 2.5,7.2"
                fill="#79a7c7"
                stroke="#e3f1fa"
                strokeWidth="1.4"
              />
            </svg>
            <span className="leading-none">{formatNumber(starGems)}</span>
          </span>
          <span
            className="ss-chip inline-flex items-center justify-center gap-1 h-[22px] px-2 rounded-[6px] bg-[#2a1f0f]/90 border border-[#c9a24b]/50 text-[#f0dba3] leading-none"
            style={{ fontFamily: THEME.displayFont }}
            title="7-Night Vigil daily streak"
          >
            <span className="leading-none">Day {formatNumber(dailyStreak)}</span>
          </span>
          {bestEndlessRound > 0 ? (
            <span
              className="ss-chip inline-flex items-center justify-center gap-1 h-[22px] px-2 rounded-[6px] bg-[#0e2a24]/90 border border-[#52bfa4]/50 text-[#9ce5d1] leading-none"
              style={{ fontFamily: THEME.displayFont }}
              title="Highest Endless round reached"
            >
              <span className="leading-none">Best R{formatNumber(bestEndlessRound)}</span>
            </span>
          ) : null}
          {centuryUnlocked ? (
            <span
              className="ss-chip inline-flex items-center justify-center gap-1 h-[22px] px-2 rounded-[6px] border border-[#fef08a] text-[#140b02] font-extrabold leading-none shadow-[0_0_12px_rgba(250,204,21,0.5)]"
              style={{
                fontFamily: THEME.uiFont,
                backgroundImage: 'linear-gradient(180deg, #fef08a 0%, #d4af37 100%)',
              }}
              title="Round 100 Conquered! Astral Century Crown active (+15% Tower DMG & SPD permanently!)"
            >
              <span className="leading-none">★ R100 CENTURION</span>
            </span>
          ) : null}
        </div>
      </div>
    </div>
  )
}
