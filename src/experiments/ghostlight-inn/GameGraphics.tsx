import React from 'react'
import { THEME } from './constants'
import {
  HarmonyHeartIcon,
  HearthBlessIcon,
  KeepsakeIcon,
  SheetCornerFiligree,
  TeaIcon,
  WingEmblemIcon,
} from './GameIcons'
import type { TrayItem } from './types'
import { formatClock, formatMultiplier, formatNumber, formatPercent } from './format'

// ============================================================================
// UNIFIED VICTORIAN PARANORMAL UI PRIMITIVES & DESIGN TOKENS
// Clean symmetrical screen-serif typography (Spectral + Lora), generous
// responsive breathing room on iPad/Laptop/tall phones, compact fallbacks on
// Duo outer & short landscape screens, and deterministic focus styling.
// ============================================================================

export const VICTORIAN_PANEL =
  'w-full rounded-[12px] bg-[#100b1d]/95 border border-[#c89643]/40 shadow-[inset_0_2px_10px_rgba(0,0,0,0.55)]'

export const VICTORIAN_BTN_PRIMARY =
  'gl-btn-primary relative w-full min-h-[46px] sm:min-h-[50px] [@media(max-height:450px)]:min-h-[40px] [@media(max-height:360px)]:min-h-[36px] px-4 sm:px-6 py-2 rounded-[12px] active:translate-y-[1px] border border-[#fef3c7]/90 font-bold text-[13.5px] sm:text-[15px] [@media(max-height:450px)]:text-[12.5px] leading-tight tracking-[0.06em] uppercase transition-all flex items-center justify-center gap-2 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6da92] focus-visible:ring-offset-2 focus-visible:ring-offset-[#150f24]'

export const VICTORIAN_BTN_SECONDARY =
  'gl-btn-secondary min-h-[44px] sm:min-h-[46px] [@media(max-height:450px)]:min-h-[38px] [@media(max-height:360px)]:min-h-[34px] px-3 sm:px-4 py-2 rounded-[11px] active:translate-y-[1px] border border-[#d4a24c]/60 hover:border-[#fae4a4] font-bold text-[12px] sm:text-[13px] leading-tight tracking-[0.05em] uppercase transition-all flex items-center justify-center gap-2 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6da92]'

export const VICTORIAN_BTN_DANGER =
  'gl-btn-danger min-h-[44px] sm:min-h-[46px] [@media(max-height:450px)]:min-h-[38px] [@media(max-height:360px)]:min-h-[34px] px-3 sm:px-4 py-2 rounded-[11px] active:translate-y-[1px] border border-[#f08aa3]/70 hover:border-[#fecdd3] font-bold text-[12px] sm:text-[13px] leading-tight tracking-[0.05em] uppercase transition-all flex items-center justify-center gap-2 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#fda4af]'

export const VICTORIAN_BTN_TEAL =
  'gl-btn-teal min-h-[44px] sm:min-h-[46px] [@media(max-height:450px)]:min-h-[38px] [@media(max-height:360px)]:min-h-[34px] px-3 sm:px-4 py-2 rounded-[11px] active:translate-y-[1px] border border-[#5eead4]/75 hover:border-[#ccfbf1] font-bold text-[12px] sm:text-[13px] leading-tight tracking-[0.05em] uppercase transition-all flex items-center justify-center gap-2 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5eead4]'

export const VICTORIAN_BTN_STEPPER =
  'gl-btn-secondary w-9 h-9 min-[370px]:w-10 min-[370px]:h-10 sm:w-11 sm:h-11 shrink-0 rounded-[10px] active:translate-y-[1px] border border-[#d4a24c]/60 hover:border-[#fae4a4] transition-all flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6da92]'

export const VICTORIAN_KBD_CAP =
  'inline-flex items-center justify-center min-w-[22px] h-[20px] px-1.5 rounded-[5px] bg-gradient-to-b from-[#33244c] to-[#1a112b] border border-[#c89643]/55 text-[10px] font-bold leading-none tracking-wide text-[#f7e7c4] shadow-[inset_0_1px_0_rgba(243,209,137,0.25),0_1px_2px_rgba(0,0,0,0.65)]'

/** Injects the Victorian button/scrollbar CSS classes once into <head>. */
export function installVictorianThemeStyles(): void {
  if (typeof document === 'undefined') return

  const styleId = 'ghostlight-ui-alignment'
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style')
    style.id = styleId
    style.textContent = `
      .gl-btn-primary {
        background: linear-gradient(180deg, #fae8ad 0%, #ecc662 55%, #d6a43a 100%);
        color: #140a02;
        box-shadow: inset 0 1px 0 rgba(255, 253, 240, 0.85), inset 0 -2px 4px rgba(120, 74, 12, 0.3), 0 6px 18px rgba(0, 0, 0, 0.52);
      }
      .gl-btn-primary:hover {
        background: linear-gradient(180deg, #fef0c2 0%, #f5d376 55%, #e2b249 100%);
        color: #140a02;
      }
      .gl-btn-secondary {
        background: linear-gradient(180deg, #2f214d 0%, #1c1333 100%);
        color: #fff8ea;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);
        box-shadow: inset 0 1px 0 rgba(246, 218, 146, 0.28), 0 4px 12px rgba(0, 0, 0, 0.48);
      }
      .gl-btn-secondary:hover {
        background: linear-gradient(180deg, #3c2b61 0%, #251a42 100%);
        color: #ffffff;
      }
      .gl-btn-danger {
        background: linear-gradient(180deg, #6b1b34 0%, #441022 100%);
        color: #fff2f5;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);
        box-shadow: inset 0 1px 0 rgba(253, 164, 175, 0.3), 0 4px 12px rgba(0, 0, 0, 0.48);
      }
      .gl-btn-danger:hover {
        background: linear-gradient(180deg, #822240 0%, #54152b 100%);
        color: #ffffff;
      }
      .gl-btn-teal {
        background: linear-gradient(180deg, #16595c 0%, #0e3a3e 100%);
        color: #f0fdfa;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);
        box-shadow: inset 0 1px 0 rgba(153, 246, 228, 0.3), 0 4px 12px rgba(0, 0, 0, 0.48);
      }
      .gl-btn-teal:hover {
        background: linear-gradient(180deg, #1c6e72 0%, #134a4f 100%);
        color: #ffffff;
      }
      .gl-btn-muted {
        background: linear-gradient(180deg, #1d162e 0%, #140f21 100%);
        color: #d0c6e0;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 3px 8px rgba(0, 0, 0, 0.42);
      }
      .gl-btn-muted:hover:not(:disabled) {
        background: linear-gradient(180deg, #271e3d 0%, #1b142c 100%);
        color: #f4ecff;
      }
      .gl-display-text {
        display: inline-block;
        line-height: 1.1;
      }
      .gl-body-inline {
        display: inline-block;
        line-height: 1.1;
      }
      .gl-scroll {
        scrollbar-width: thin;
        scrollbar-color: rgba(200, 150, 67, 0.48) rgba(15, 10, 27, 0.4);
      }
      .gl-scroll::-webkit-scrollbar {
        width: 6px;
      }
      .gl-scroll::-webkit-scrollbar-track {
        background: rgba(15, 10, 27, 0.35);
        border-radius: 999px;
      }
      .gl-scroll::-webkit-scrollbar-thumb {
        background: rgba(200, 150, 67, 0.48);
        border-radius: 999px;
      }
      .gl-scroll::-webkit-scrollbar-thumb:hover {
        background: rgba(246, 218, 146, 0.72);
      }
    `
    document.head.appendChild(style)
  }
}

/**
 * Unified Victorian Paranormal Modal Frame used by EVERY modal in the game.
 * Adapts padding and vertical rhythm smoothly: roomy on laptops/iPads/tall phones,
 * compact on narrow outer screens and short landscape viewports.
 */
export function VictorianModalFrame({
  tone = 'manor',
  children,
}: {
  tone?: 'manor' | 'danger' | 'victory'
  children: React.ReactNode
}) {
  const bgGradient =
    tone === 'danger'
      ? 'linear-gradient(180deg, rgba(39, 17, 32, 0.96) 0%, rgba(23, 11, 24, 0.97) 55%, rgba(15, 7, 17, 0.98) 100%)'
      : tone === 'victory'
        ? 'linear-gradient(180deg, rgba(35, 25, 56, 0.96) 0%, rgba(21, 16, 38, 0.97) 55%, rgba(14, 10, 26, 0.98) 100%)'
        : 'linear-gradient(180deg, rgba(32, 22, 52, 0.96) 0%, rgba(21, 15, 36, 0.97) 55%, rgba(14, 10, 25, 0.98) 100%)'

  const borderClass =
    tone === 'danger'
      ? 'border-[#c96a7e]/65 shadow-[inset_0_1px_0_rgba(253,186,199,0.22),0_26px_64px_rgba(0,0,0,0.82)]'
      : tone === 'victory'
        ? 'border-[#dfb058]/70 shadow-[inset_0_1px_0_rgba(254,243,199,0.3),0_26px_64px_rgba(0,0,0,0.82)]'
        : 'border-[#c89643]/60 shadow-[inset_0_1px_0_rgba(246,218,146,0.24),0_26px_64px_rgba(0,0,0,0.82)]'

  return (
    <div
      className={`gl-scroll relative w-full max-w-[424px] sm:max-w-[480px] md:max-w-[504px] max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border rounded-[16px] sm:rounded-[18px] p-3.5 min-[370px]:p-4 sm:p-6 [@media(min-height:740px)]:sm:p-7 [@media(max-height:450px)]:p-2.5 [@media(max-height:360px)]:p-2 ${borderClass}`}
      style={{ background: bgGradient }}
    >
      <div
        className="pointer-events-none absolute inset-0 rounded-[16px] sm:rounded-[18px] opacity-40"
        style={{
          background:
            tone === 'danger'
              ? 'radial-gradient(circle at 50% 0%, rgba(224,108,134,0.22), transparent 58%)'
              : 'radial-gradient(circle at 50% 0%, rgba(200,150,67,0.2), transparent 56%)',
        }}
        aria-hidden="true"
      />
      <SheetCornerFiligree />
      <div className="relative z-10 w-full flex flex-col items-center gap-2.5 min-[370px]:gap-3 sm:gap-4 [@media(min-height:740px)]:sm:gap-5 [@media(max-height:450px)]:gap-1.5">
        {children}
      </div>
    </div>
  )
}

/**
 * Full-width handcrafted Gothic Manor & Hanging Brass Signboard Title Artwork.
 * Locked aspect-ratio box prevents mount/font-load layout shift, and
 * dominantBaseline="central" locks lettering vertically inside the brass plaque.
 */
export function GhostlightTitleArtwork({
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
            <radialGradient id="gtMoonGlow" cx="50%" cy="32%" r="45%">
              <stop offset="0%" stopColor="#f6da92" stopOpacity="0.44" />
              <stop offset="50%" stopColor="#4ad4c4" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#1c1430" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="gtPlaqueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2a1c42" />
              <stop offset="55%" stopColor="#19102b" />
              <stop offset="100%" stopColor="#100a1d" />
            </linearGradient>
            <linearGradient id="gtGoldRim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f6da92" />
              <stop offset="48%" stopColor="#c89643" />
              <stop offset="100%" stopColor="#855818" />
            </linearGradient>
          </defs>

          <ellipse cx="190" cy="40" rx="152" ry="38" fill="url(#gtMoonGlow)" />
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

          <path
            d="M10 61 Q24 50 40 63 M370 61 Q356 50 340 63"
            stroke="url(#gtGoldRim)"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {[19, 361].map((lx) => (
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
            fill="url(#gtPlaqueFill)"
            stroke="url(#gtGoldRim)"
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
          {[
            [55, 66],
            [325, 66],
            [55, 99],
            [325, 99],
          ].map(([rx, ry], idx) => (
            <circle key={idx} cx={rx} cy={ry} r="2.1" fill="#e6b04c" />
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
            GHOSTLIGHT INN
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
        </svg>
      </div>

      {/* Daily Moon Phase & Haunt Forecast Plaque (wraps cleanly on narrow screens — zero truncation!) */}
      <div className="mt-2 sm:mt-3 min-h-[28px] inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-3 sm:px-3.5 py-1 rounded-[9px] bg-[#140e24] border border-[#d4a24c]/55 text-[11px] sm:text-[12px] font-semibold text-[#99f6e4] shadow-[inset_0_1px_0_rgba(243,209,137,0.16)] max-w-full">
        <span className="w-1.5 h-1.5 rounded-full bg-[#4ad4c4] shadow-[0_0_6px_#4ad4c4] shrink-0" />
        <span className="leading-snug">{moonPhase}</span>
        <span className="text-[#e6b04c]/85 text-[9px] leading-none shrink-0">◆</span>
        <span className="leading-snug text-[#fef0c7]">{forecast}</span>
      </div>
    </div>
  )
}

/**
 * Bespoke Ornate Brass & Velvet Night + Score Crest Plaque for the gameplay HUD.
 * Fixed numeric score width eliminates horizontal jitter as points increase.
 */
export function GameHudNightPlaque({
  shift,
  moonCycle,
  roomName,
  score,
}: {
  shift: number
  moonCycle: number
  roomName: string
  score: number
}) {
  return (
    <div className="relative h-[32px] sm:h-[34px] pl-1.5 pr-2.5 sm:pr-3 rounded-[8px] sm:rounded-[9px] bg-gradient-to-b from-[#261a3c]/95 to-[#140e24]/95 border border-[#c89643]/55 shadow-[inset_0_1px_0_rgba(246,218,146,0.25),0_4px_12px_rgba(0,0,0,0.48)] flex items-center gap-1.5 sm:gap-2 whitespace-nowrap">
      <span className="max-[379px]:hidden w-6 h-6 rounded-[7px] bg-[#100a1d]/90 border border-[#c89643]/45 flex items-center justify-center shrink-0">
        <WingEmblemIcon shift={shift} size={15} className="block" />
      </span>
      <div className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-[12px] font-bold tracking-wide">
        <span className="leading-none text-[#f6da92]" style={{ fontFamily: THEME.displayFont }}>
          {moonCycle > 1 ? (
            <>
              <span className="max-[440px]:hidden">
                C{moonCycle} · N{shift}
              </span>
              <span className="hidden max-[440px]:inline">
                C{moonCycle}·N{shift}
              </span>
            </>
          ) : (
            <>
              <span className="max-[390px]:hidden">Night {shift}</span>
              <span className="hidden max-[390px]:inline">N{shift}</span>
            </>
          )}
        </span>
        <span className="max-[680px]:hidden text-[#c89643]/50 leading-none">·</span>
        <span className="max-[680px]:hidden leading-none text-[#e6d7b8]/85 font-medium text-[12px]">
          {roomName}
        </span>
      </div>
      <span className="h-3.5 w-px bg-[#c89643]/30 shrink-0" />
      <span
        className="leading-none min-w-[46px] sm:min-w-[54px] text-right text-[11.5px] sm:text-[13px] font-bold text-[#fef3c7] tabular-nums"
        style={{
          fontFamily: THEME.displayFont,
          textShadow: '0 1px 2px rgba(0,0,0,0.75)',
        }}
      >
        {formatNumber(score)}
      </span>
    </div>
  )
}

/**
 * Bespoke Brass & Velvet Harmony Meter Widget with fixed numeric slot (zero shift).
 */
export function GameHudHarmonyMeter({
  harmony,
  maxHarmony,
  activeHaunts,
}: {
  harmony: number
  maxHarmony: number
  activeHaunts: number
}) {
  const pct = Math.max(0, Math.min(100, Math.round((harmony / Math.max(1, maxHarmony)) * 100)))
  const low = pct <= 35

  return (
    <div
      className={`h-[32px] sm:h-[34px] px-2 sm:px-2.5 rounded-[8px] sm:rounded-[9px] bg-gradient-to-b from-[#261634]/95 to-[#140d21]/95 border ${
        low || activeHaunts > 0
          ? 'border-[#e06c86]/80 shadow-[0_0_12px_rgba(224,108,134,0.34),0_4px_12px_rgba(0,0,0,0.48)]'
          : 'border-[#c89643]/45 shadow-[inset_0_1px_0_rgba(246,218,146,0.2),0_4px_12px_rgba(0,0,0,0.48)]'
      } flex items-center gap-1.5 sm:gap-2 whitespace-nowrap`}
    >
      <span
        className={`flex items-center justify-center shrink-0 ${
          low ? 'animate-pulse text-[#f47292]' : 'text-[#e06c86]'
        }`}
      >
        <HarmonyHeartIcon size={14} filled className="block" />
      </span>
      <div className="relative w-9 min-[380px]:w-11 sm:w-16 h-2 sm:h-2.5 rounded-full bg-[#0c0714] border border-[#c89643]/35 overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)] shrink-0">
        <div
          className={`h-full rounded-full transition-all duration-200 ${
            pct > 55
              ? 'bg-gradient-to-r from-[#0f766e] via-[#2dd4bf] to-[#89f0e4]'
              : pct > 30
                ? 'bg-gradient-to-r from-[#a16207] via-[#e6b04c] to-[#f9e29c]'
                : 'bg-gradient-to-r from-[#881337] via-[#e11d48] to-[#fda4af]'
          }`}
          style={{ width: `${pct}%` }}
        />
        <div className="pointer-events-none absolute inset-x-1 top-[1px] h-[2px] rounded-full bg-white/30" />
      </div>
      <span
        className="max-[420px]:hidden leading-none min-w-[34px] text-right text-[11px] font-bold text-[#f7e7c4] tabular-nums"
        style={{ fontFamily: THEME.displayFont }}
      >
        {formatPercent(pct)}
      </span>
    </div>
  )
}

/**
 * Bespoke Antique Brass Pocket-Watch Midnight Clock with locked width (zero shift).
 */
export function GameHudMidnightClock({
  timeLeft,
  totalTime,
  witchingHour,
  lastCall = false,
}: {
  timeLeft: number
  totalTime: number
  witchingHour: boolean
  lastCall?: boolean
}) {
  const frac = Math.max(0, Math.min(1, timeLeft / Math.max(1, totalTime)))
  const radius = 9.5
  const circ = 2 * Math.PI * radius
  const dashOffset = circ * (1 - frac)

  return (
    <div
      className={`relative h-[32px] sm:h-[34px] px-2 sm:px-2.5 rounded-[8px] sm:rounded-[9px] border flex items-center gap-1.5 whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.22),0_4px_12px_rgba(0,0,0,0.48)] ${
        lastCall
          ? 'bg-gradient-to-b from-[#452811]/95 to-[#241308]/95 border-[#f6da92]/85 text-[#fef3c7]'
          : witchingHour
            ? 'bg-gradient-to-b from-[#3d1757]/95 to-[#200c30]/95 border-[#d896ff]/80 text-[#f7e7c4]'
            : 'bg-gradient-to-b from-[#261a3c]/95 to-[#140e24]/95 border-[#c89643]/50 text-[#f7e7c4]'
      }`}
    >
      <svg
        width="19"
        height="19"
        viewBox="0 0 24 24"
        className="block shrink-0 sm:w-[21px] sm:h-[21px]"
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12.5"
          r="10.2"
          fill="#110b1f"
          stroke={lastCall ? '#f6da92' : witchingHour ? '#d896ff' : '#c89643'}
          strokeWidth="1.6"
        />
        <circle
          cx="12"
          cy="12.5"
          r={radius}
          fill="none"
          stroke={lastCall ? '#fbbf24' : witchingHour ? '#e879f9' : '#e6b04c'}
          strokeWidth="2.1"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform="rotate(-90 12 12.5)"
        />
        <line
          x1="12"
          y1="12.5"
          x2="12"
          y2="7.5"
          stroke="#f7e7c4"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12.5" r="1.4" fill="#e6b04c" />
        <rect x="10.2" y="0.7" width="3.6" height="2" rx="0.8" fill="#c89643" />
      </svg>
      <span
        className="leading-none min-w-[32px] sm:min-w-[36px] text-right text-[11px] sm:text-[12px] font-bold tabular-nums"
        style={{ fontFamily: THEME.displayFont }}
      >
        {formatClock(timeLeft)}
      </span>
      {(lastCall || witchingHour) && (
        <span
          className={`pointer-events-none absolute -top-2 -right-2 px-1 py-0.5 rounded border text-[8.5px] font-bold leading-none shadow ${
            lastCall
              ? 'bg-[#6b3c0e] border-[#fef3c7]/85 text-[#fef3c7]'
              : 'bg-[#4a1869] border-[#f3d189]/80 text-[#f6da92]'
          }`}
          style={{ fontFamily: THEME.displayFont }}
        >
          {lastCall ? 'LAST' : '2×'}
        </span>
      )}
    </div>
  )
}

/**
 * Bespoke Engraved Silver & Brass 2-Slot Serving Platter Hotbar.
 */
export function GameHudTrayPlatter({ tray }: { tray: TrayItem[] }) {
  return (
    <div className="h-[32px] sm:h-[34px] px-1.5 sm:px-2 rounded-[8px] sm:rounded-[9px] bg-gradient-to-b from-[#261b3b]/95 to-[#140e24]/95 border border-[#c89643]/45 shadow-[inset_0_1px_0_rgba(246,218,146,0.22),0_4px_12px_rgba(0,0,0,0.48)] flex items-center gap-1.5 whitespace-nowrap">
      {[0, 1].map((slotIdx) => {
        const item = tray[slotIdx]
        const blessed = Boolean(item && item.kind === 'tea' && item.blessed)
        return (
          <div
            key={slotIdx}
            className={`relative w-[22px] h-[22px] sm:w-6 sm:h-6 rounded-full flex items-center justify-center border transition-colors ${
              !item
                ? 'bg-[#0e0a19]/85 border-[#c89643]/25'
                : blessed
                  ? 'bg-[#36200c]/95 border-[#f6da92] shadow-[0_0_8px_rgba(230,176,76,0.6)]'
                  : item.kind === 'keepsake'
                    ? 'bg-[#2f1d0d]/95 border-[#e6b04c]/85'
                    : 'bg-[#1c1430] border-[#4ad4c4]/65'
            }`}
          >
            {item ? (
              item.kind === 'tea' ? (
                <>
                  <TeaIcon type={item.tea} size={14} className="block" />
                  {blessed && (
                    <span className="absolute -top-1 -right-1">
                      <HearthBlessIcon size={10} className="block" />
                    </span>
                  )}
                </>
              ) : (
                <KeepsakeIcon type={item.keepsake} size={14} className="block" />
              )
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-[#c89643]/30" />
            )}
          </div>
        )
      })}
    </div>
  )
}

/**
 * Bespoke Victorian Spectral-Flame Streak & Ghostlight Fever Crest.
 */
export function GameHudStreakBadge({
  streak,
  feverActive,
}: {
  streak: number
  feverActive: boolean
}) {
  return (
    <div
      className={`h-[28px] sm:h-[30px] px-2.5 rounded-[8px] border flex items-center justify-center gap-1.5 whitespace-nowrap font-bold text-[10.5px] sm:text-[11px] leading-none tracking-[0.06em] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_12px_rgba(0,0,0,0.48)] ${
        feverActive
          ? 'bg-gradient-to-b from-[#134c4e]/95 to-[#0a2a2e]/95 border-[#5eead4]/80 text-[#ccfbf1] shadow-[0_0_14px_rgba(74,212,196,0.45)]'
          : 'bg-gradient-to-b from-[#452811]/95 to-[#241308]/95 border-[#e6b04c]/65 text-[#f6da92]'
      }`}
      style={{ fontFamily: THEME.displayFont }}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        className="block shrink-0"
        aria-hidden="true"
      >
        <path
          d="M12 2.5C15.8 6.8 18 10.4 18 14a6 6 0 1 1-12 0c0-3.6 2.2-7.2 6-11.5z"
          fill={feverActive ? '#4ad4c4' : '#e6b04c'}
        />
        <path
          d="M12 9c1.8 2 2.8 3.6 2.8 5.2a2.8 2.8 0 1 1-5.6 0c0-1.6 1-3.2 2.8-5.2z"
          fill={feverActive ? '#ecfeff' : '#fef9c3'}
        />
      </svg>
      <span className="leading-none tabular-nums">
        {feverActive ? `FEVER ${formatMultiplier(streak)}` : `${formatMultiplier(streak)} STREAK`}
      </span>
    </div>
  )
}

/**
 * Bespoke Gothic Velvet & Antique-Brass Ribbon Banner for Launch Announcements & Toasts.
 */
export function GameBannerRibbon({
  text,
  tone = 'gold',
  large = false,
}: {
  text: string
  tone?: 'gold' | 'teal' | 'violet' | 'rose'
  large?: boolean
}) {
  const palette =
    tone === 'rose'
      ? {
          bg: 'from-[#441225]/95 via-[#2b0b18]/95 to-[#441225]/95',
          border: 'border-[#e06c86]/70',
          text: 'text-[#fde4e9]',
          gem: '#f47292',
        }
      : tone === 'teal'
        ? {
            bg: 'from-[#10383c]/95 via-[#0a2328]/95 to-[#10383c]/95',
            border: 'border-[#4ad4c4]/70',
            text: 'text-[#d6faf5]',
            gem: '#5eead4',
          }
        : tone === 'violet'
          ? {
              bg: 'from-[#341652]/95 via-[#1e0d33]/95 to-[#341652]/95',
              border: 'border-[#c084fc]/70',
              text: 'text-[#f3e8ff]',
              gem: '#d8b4fe',
            }
          : {
              bg: 'from-[#3b2210]/95 via-[#241309]/95 to-[#3b2210]/95',
              border: 'border-[#d4a24c]/75',
              text: 'text-[#f7e7c4]',
              gem: '#f6da92',
            }

  return (
    <div
      className={`relative inline-flex items-center justify-center gap-2 bg-gradient-to-r ${palette.bg} border ${palette.border} ${palette.text} backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_28px_rgba(0,0,0,0.62)] max-w-[94%] ${
        large
          ? 'min-h-[46px] px-5 sm:px-6 py-2 rounded-[13px] text-[16px] sm:text-[22px] font-bold tracking-[0.06em]'
          : 'min-h-[32px] px-3.5 sm:px-4 py-1.5 rounded-[10px] text-[12px] sm:text-[13px] font-semibold tracking-wide'
      }`}
      style={{ fontFamily: large ? THEME.displayFont : THEME.fontFamily }}
    >
      <svg
        width="10"
        height="10"
        viewBox="0 0 12 12"
        fill="none"
        className="block shrink-0"
        aria-hidden="true"
      >
        <polygon points="6,0.5 11.5,6 6,11.5 0.5,6" fill={palette.gem} />
      </svg>
      <span className="leading-snug text-center">{text}</span>
      <svg
        width="10"
        height="10"
        viewBox="0 0 12 12"
        fill="none"
        className="block shrink-0"
        aria-hidden="true"
      >
        <polygon points="6,0.5 11.5,6 6,11.5 0.5,6" fill={palette.gem} />
      </svg>
    </div>
  )
}

/**
 * Subtle non-obstructive viewport corner filigree frame that lights up during
 * Ghostlight Fever (spectral teal) or Midnight Witching Hour (violet-gold).
 */
export function GameplayAtmosphereFrame({
  feverActive,
  witchingHour,
}: {
  feverActive: boolean
  witchingHour: boolean
}) {
  if (!feverActive && !witchingHour) return null
  const stroke = feverActive ? '#4ad4c4' : '#d896ff'
  const glow = feverActive
    ? 'inset 0 0 54px rgba(74, 212, 196, 0.2)'
    : 'inset 0 0 60px rgba(192, 100, 245, 0.22)'

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[5] transition-opacity duration-500"
      style={{ boxShadow: glow }}
      aria-hidden="true"
    >
      {(
        [
          'top-12 left-2',
          'top-12 right-2 -scale-x-100',
          'bottom-2 left-2 -scale-y-100',
          'bottom-2 right-2 -scale-x-100 -scale-y-100',
        ] as const
      ).map((pos, idx) => (
        <svg
          key={idx}
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="none"
          className={`absolute ${pos} opacity-60`}
        >
          <path
            d="M3 26V10C3 6.1 6.1 3 10 3H26"
            stroke={stroke}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="9.5" cy="9.5" r="2.2" fill={stroke} />
        </svg>
      ))}
    </div>
  )
}

/**
 * Engraved antique brass compass-rose SVG backdrop mounted inside the mobile FloatingStick.
 */
export function JoystickCompassArt() {
  return (
    <svg
      viewBox="0 0 112 112"
      className="pointer-events-none absolute inset-0 w-full h-full"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="56" cy="56" r="51" stroke="#c89643" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle
        cx="56"
        cy="56"
        r="43"
        stroke="#f6da92"
        strokeOpacity="0.22"
        strokeWidth="1"
        strokeDasharray="4 4"
      />
      <polygon points="56,7 59.5,14 52.5,14" fill="#f6da92" fillOpacity="0.6" />
      <polygon points="56,105 59.5,98 52.5,98" fill="#f6da92" fillOpacity="0.6" />
      <polygon points="7,56 14,52.5 14,59.5" fill="#f6da92" fillOpacity="0.6" />
      <polygon points="105,56 98,52.5 98,59.5" fill="#f6da92" fillOpacity="0.6" />
    </svg>
  )
}
