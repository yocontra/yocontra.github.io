import { THEME } from '../../config/theme.ts'

const PLAQUE_RIVETS = [
  { id: 'tl', x: 55, y: 66 },
  { id: 'tr', x: 325, y: 66 },
  { id: 'bl', x: 55, y: 99 },
  { id: 'br', x: 325, y: 99 },
] as const

const HANGING_LANTERNS = [19, 361] as const

function TitleSkyAndManor() {
  return (
    <>
      <ellipse cx="190" cy="40" rx="152" ry="38" fill="url(#mbMoonGlow)" />
      <circle cx="190" cy="31" r="21" fill="#f6da92" fillOpacity="0.94" />
      <circle cx="199" cy="25" r="17.5" fill="#1a122c" />

      <path
        d="M58 63 L77 42 L92 50 L107 31 L124 50 L147 48 L163 27 L176 42 L190 16 L204 42 L217 27 L233 48 L256 50 L273 31 L288 50 L303 42 L322 63 Z"
        fill="#130d24"
        stroke="#573d7f"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="160" y="39" width="4" height="6" rx="1" fill="#e6b04c" />
      <rect x="216" y="39" width="4" height="6" rx="1" fill="#e6b04c" />
      <rect x="105" y="42" width="4" height="6" rx="1" fill="#4ad4c4" />
      <rect x="271" y="42" width="4" height="6" rx="1" fill="#4ad4c4" />
      <rect x="187" y="31" width="6" height="9" rx="3" fill="#fef3c7" />

      <path
        d="M34 36 C48 28, 56 44, 72 37"
        stroke="#4ad4c4"
        strokeOpacity="0.55"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M346 36 C332 28, 324 44, 308 37"
        stroke="#e6b04c"
        strokeOpacity="0.55"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <polygon
        points="44,20 45.5,23.5 49,25 45.5,26.5 44,30 42.5,26.5 39,25 42.5,23.5"
        fill="#4ad4c4"
      />
      <polygon
        points="336,18 337.5,21.5 341,23 337.5,24.5 336,28 334.5,24.5 331,23 334.5,21.5"
        fill="#f6da92"
      />
      <circle cx="132" cy="19" r="1.8" fill="#f6da92" />
      <circle cx="248" cy="18" r="1.8" fill="#89e8dc" />
    </>
  )
}

function TitleBrassPlaque() {
  return (
    <>
      <path
        d="M10 61 Q24 50 40 63 M370 61 Q356 50 340 63"
        stroke="url(#mbGoldRim)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {HANGING_LANTERNS.map((lx) => (
        <g key={lx}>
          <line x1={lx} y1="60" x2={lx} y2="70" stroke="#c89643" strokeWidth="1.7" />
          <polygon
            points={`${lx - 6.5},73 ${lx},68 ${lx + 6.5},73`}
            fill="#26193a"
            stroke="#e6b04c"
            strokeWidth="1.2"
          />
          <rect
            x={lx - 5}
            y="73"
            width="10"
            height="13"
            rx="2"
            fill="#d99a32"
            fillOpacity="0.4"
            stroke="#e6b04c"
            strokeWidth="1.3"
          />
          <ellipse cx={lx} cy="79.5" rx="2.8" ry="4.2" fill="#fef3c7" />
        </g>
      ))}

      <path
        d="M40 61 L51 54 L329 54 L340 61 L340 104 L329 111 L51 111 L40 104 Z"
        fill="url(#mbPlaqueFill)"
        stroke="url(#mbGoldRim)"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path
        d="M47 64 L55 59 L325 59 L333 64 L333 101 L325 106 L55 106 L47 101 Z"
        stroke="#f6da92"
        strokeOpacity="0.3"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {PLAQUE_RIVETS.map((rivet) => (
        <circle key={rivet.id} cx={rivet.x} cy={rivet.y} r="2.1" fill="#e6b04c" />
      ))}

      <text
        x="190"
        y="77"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#f7e7c4"
        fontSize="20.5"
        fontWeight="700"
        letterSpacing="1.4"
        style={{ fontFamily: THEME.crestFont }}
      >
        MOONBELL MANOR
      </text>
      <text
        x="190"
        y="96.5"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#6ee7d8"
        fontSize="8.8"
        fontWeight="600"
        letterSpacing="1.8"
        style={{ fontFamily: THEME.displayFont }}
      >
        MIDNIGHT MANOR HOSPITALITY
      </text>
    </>
  )
}

/**
 * Full-width handcrafted Gothic Manor & Hanging Brass Signboard Title Artwork.
 * Locked aspect-ratio box prevents mount/font-load layout shift, and
 * dominantBaseline="central" locks lettering vertically inside the brass plaque.
 */
export function MoonbellTitleArtwork({
  moonPhase,
  forecast,
}: {
  moonPhase: string
  forecast: string
}) {
  return (
    <div className="[@media(max-height:450px)]:hidden relative w-full flex flex-col items-center">
      <div className="w-full max-w-[388px] sm:max-w-[412px] aspect-[380/116]">
        <svg
          viewBox="0 0 380 116"
          className="block w-full h-full drop-shadow-[0_10px_22px_rgba(0,0,0,0.7)]"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="mbMoonGlow" cx="50%" cy="32%" r="45%">
              <stop offset="0%" stopColor="#f6da92" stopOpacity="0.44" />
              <stop offset="50%" stopColor="#4ad4c4" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#1c1430" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="mbPlaqueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2a1c42" />
              <stop offset="55%" stopColor="#19102b" />
              <stop offset="100%" stopColor="#100a1d" />
            </linearGradient>
            <linearGradient id="mbGoldRim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f6da92" />
              <stop offset="48%" stopColor="#c89643" />
              <stop offset="100%" stopColor="#855818" />
            </linearGradient>
          </defs>
          <TitleSkyAndManor />
          <TitleBrassPlaque />
        </svg>
      </div>

      {/* Daily Moon Phase & Haunt Forecast Plaque (wraps cleanly on narrow screens — zero truncation!) */}
      <div
        title={`Today's Moon Phase: ${moonPhase} · Forecast: ${forecast}`}
        className="mt-2 sm:mt-3 min-h-[28px] inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-3 sm:px-3.5 py-1 rounded-[9px] bg-[#140e24] border border-[#d4a24c]/55 text-[11px] sm:text-[12px] font-semibold text-[#99f6e4] shadow-[inset_0_1px_0_rgba(243,209,137,0.16)] max-w-full"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#4ad4c4] shadow-[0_0_6px_#4ad4c4] shrink-0" />
        <span className="leading-snug">{moonPhase}</span>
        <span className="text-[#e6b04c]/85 text-[9px] leading-none shrink-0">◆</span>
        <span className="leading-snug text-[#fef0c7]">{forecast}</span>
      </div>
    </div>
  )
}
