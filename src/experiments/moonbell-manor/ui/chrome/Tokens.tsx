import type { ReactNode } from 'react'
import { THEME } from '../../config/theme.ts'
import { SheetCornerFiligree } from '../icons/UiChromeIcons.tsx'

// ============================================================================
// UNIFIED VICTORIAN PARANORMAL UI PRIMITIVES & DESIGN TOKENS
// Clean symmetrical screen-serif typography (Spectral + Lora), generous
// responsive breathing room on iPad/Laptop/tall phones, compact fallbacks on
// Duo outer & short landscape screens, and deterministic focus styling.
// ============================================================================

export const VICTORIAN_PANEL =
  'w-full rounded-[12px] bg-[#100b1d]/95 border border-[#c89643]/40 shadow-[inset_0_2px_10px_rgba(0,0,0,0.55)]'

export const VICTORIAN_BTN_PRIMARY =
  'mb-btn-primary relative w-full min-h-[46px] sm:min-h-[50px] [@media(max-height:450px)]:min-h-[40px] [@media(max-height:360px)]:min-h-[36px] px-4 sm:px-6 py-2 rounded-[12px] active:translate-y-[1px] border border-[#fef3c7]/90 font-bold text-[13.5px] sm:text-[15px] [@media(max-height:450px)]:text-[12.5px] leading-tight tracking-[0.06em] uppercase transition-all flex items-center justify-center gap-2 text-center cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6da92] focus-visible:ring-offset-2 focus-visible:ring-offset-[#150f24]'

export const VICTORIAN_BTN_SECONDARY =
  'mb-btn-secondary min-h-[44px] sm:min-h-[46px] [@media(max-height:450px)]:min-h-[38px] [@media(max-height:360px)]:min-h-[34px] px-3 sm:px-4 py-2 rounded-[11px] active:translate-y-[1px] border border-[#d4a24c]/60 hover:border-[#fae4a4] font-bold text-[12px] sm:text-[13px] leading-tight tracking-[0.05em] uppercase transition-all flex items-center justify-center gap-2 text-center cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6da92]'

export const VICTORIAN_BTN_DANGER =
  'mb-btn-danger min-h-[44px] sm:min-h-[46px] [@media(max-height:450px)]:min-h-[38px] [@media(max-height:360px)]:min-h-[34px] px-3 sm:px-4 py-2 rounded-[11px] active:translate-y-[1px] border border-[#f08aa3]/70 hover:border-[#fecdd3] font-bold text-[12px] sm:text-[13px] leading-tight tracking-[0.05em] uppercase transition-all flex items-center justify-center gap-2 text-center cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#fda4af]'

export const VICTORIAN_BTN_TEAL =
  'mb-btn-teal min-h-[44px] sm:min-h-[46px] [@media(max-height:450px)]:min-h-[38px] [@media(max-height:360px)]:min-h-[34px] px-3 sm:px-4 py-2 rounded-[11px] active:translate-y-[1px] border border-[#5eead4]/75 hover:border-[#ccfbf1] font-bold text-[12px] sm:text-[13px] leading-tight tracking-[0.05em] uppercase transition-all flex items-center justify-center gap-2 text-center cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5eead4]'

export const VICTORIAN_BTN_STEPPER =
  'mb-btn-secondary w-9 h-9 min-[370px]:w-10 min-[370px]:h-10 sm:w-11 sm:h-11 shrink-0 rounded-[10px] active:translate-y-[1px] border border-[#d4a24c]/60 hover:border-[#fae4a4] transition-all flex items-center justify-center cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6da92]'

export const VICTORIAN_KBD_CAP =
  'inline-flex items-center justify-center min-w-[22px] h-[20px] px-1.5 rounded-[5px] bg-gradient-to-b from-[#33244c] to-[#1a112b] border border-[#c89643]/55 text-[10px] font-bold leading-none tracking-wide text-[#f7e7c4] shadow-[inset_0_1px_0_rgba(243,209,137,0.25),0_1px_2px_rgba(0,0,0,0.65)]'

type ModalTone = 'manor' | 'danger' | 'victory'

const FRAME_STYLES: Record<
  ModalTone,
  { bgGradient: string; borderClass: string; haloGradient: string }
> = {
  danger: {
    bgGradient:
      'linear-gradient(180deg, rgba(39, 17, 32, 0.96) 0%, rgba(23, 11, 24, 0.97) 55%, rgba(15, 7, 17, 0.98) 100%)',
    borderClass:
      'border-[#c96a7e]/65 shadow-[inset_0_1px_0_rgba(253,186,199,0.22),0_26px_64px_rgba(0,0,0,0.82)]',
    haloGradient: 'radial-gradient(circle at 50% 0%, rgba(224,108,134,0.22), transparent 58%)',
  },
  victory: {
    bgGradient:
      'linear-gradient(180deg, rgba(35, 25, 56, 0.96) 0%, rgba(21, 16, 38, 0.97) 55%, rgba(14, 10, 26, 0.98) 100%)',
    borderClass:
      'border-[#dfb058]/70 shadow-[inset_0_1px_0_rgba(254,243,199,0.3),0_26px_64px_rgba(0,0,0,0.82)]',
    haloGradient: 'radial-gradient(circle at 50% 0%, rgba(200,150,67,0.2), transparent 56%)',
  },
  manor: {
    bgGradient:
      'linear-gradient(180deg, rgba(32, 22, 52, 0.96) 0%, rgba(21, 15, 36, 0.97) 55%, rgba(14, 10, 25, 0.98) 100%)',
    borderClass:
      'border-[#c89643]/60 shadow-[inset_0_1px_0_rgba(246,218,146,0.24),0_26px_64px_rgba(0,0,0,0.82)]',
    haloGradient: 'radial-gradient(circle at 50% 0%, rgba(200,150,67,0.2), transparent 56%)',
  },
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
  tone?: ModalTone
  children: ReactNode
}) {
  const style = FRAME_STYLES[tone]

  return (
    <div
      className={`mb-scroll relative w-full max-w-[424px] sm:max-w-[480px] md:max-w-[504px] max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border rounded-[16px] sm:rounded-[18px] p-3.5 min-[370px]:p-4 sm:p-6 [@media(min-height:740px)]:sm:p-7 [@media(max-height:450px)]:p-2.5 [@media(max-height:360px)]:p-2 ${style.borderClass}`}
      style={{ background: style.bgGradient }}
    >
      <div
        className="pointer-events-none absolute inset-0 rounded-[16px] sm:rounded-[18px] opacity-40"
        style={{ background: style.haloGradient }}
        aria-hidden="true"
      />
      <SheetCornerFiligree />
      <div className="relative z-10 w-full flex flex-col items-center gap-2.5 min-[370px]:gap-3 sm:gap-4 [@media(min-height:740px)]:sm:gap-5 [@media(max-height:450px)]:gap-1.5">
        {children}
      </div>
    </div>
  )
}

type BannerTone = 'gold' | 'teal' | 'violet' | 'rose'

const BANNER_PALETTES: Record<
  BannerTone,
  { bg: string; border: string; text: string; gem: string }
> = {
  rose: {
    bg: 'from-[#441225]/95 via-[#2b0b18]/95 to-[#441225]/95',
    border: 'border-[#e06c86]/70',
    text: 'text-[#fde4e9]',
    gem: '#f47292',
  },
  teal: {
    bg: 'from-[#10383c]/95 via-[#0a2328]/95 to-[#10383c]/95',
    border: 'border-[#4ad4c4]/70',
    text: 'text-[#d6faf5]',
    gem: '#5eead4',
  },
  violet: {
    bg: 'from-[#341652]/95 via-[#1e0d33]/95 to-[#341652]/95',
    border: 'border-[#c084fc]/70',
    text: 'text-[#f3e8ff]',
    gem: '#d8b4fe',
  },
  gold: {
    bg: 'from-[#3b2210]/95 via-[#241309]/95 to-[#3b2210]/95',
    border: 'border-[#d4a24c]/75',
    text: 'text-[#f7e7c4]',
    gem: '#f6da92',
  },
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
  tone?: BannerTone
  large?: boolean
}) {
  const palette = BANNER_PALETTES[tone]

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

const ATMOSPHERE_CORNERS = [
  { id: 'tl', cls: 'top-12 left-2' },
  { id: 'tr', cls: 'top-12 right-2 -scale-x-100' },
  { id: 'bl', cls: 'bottom-2 left-2 -scale-y-100' },
  { id: 'br', cls: 'bottom-2 right-2 -scale-x-100 -scale-y-100' },
] as const

/**
 * Subtle non-obstructive viewport corner filigree frame that lights up during
 * Moonbell Fever (spectral teal) or Midnight Witching Hour (violet-gold).
 */
export function GameplayAtmosphereFrame({
  feverActive,
  witchingHour,
}: {
  feverActive: boolean
  witchingHour: boolean
}) {
  if (!(feverActive || witchingHour)) {
    return null
  }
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
      {ATMOSPHERE_CORNERS.map((corner) => (
        <svg
          key={corner.id}
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className={`absolute ${corner.cls} opacity-60`}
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
