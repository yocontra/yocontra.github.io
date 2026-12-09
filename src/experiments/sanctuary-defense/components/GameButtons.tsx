import React from 'react'
import { THEME } from '../constants'

export type GameButtonVariant =
  | 'gold'
  | 'emerald'
  | 'sky'
  | 'amethyst'
  | 'crimson'
  | 'crimsonDark'
  | 'iron'
  | 'ironBrass'

export type GameButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'tile'

/**
 * Mounts once at the root of <App /> to provide the Paranormal Victorian button
 * & plaque interaction physics, optical vertical centering for serif typography + SVG icons,
 * cast-brass beveled push-down travel, warm gaslamp sheen sweep, and zero-shift styling.
 */
export function GameButtonStyles() {
  return (
    <style>{`
      .ghd-btn {
        position: relative;
        isolation: isolate;
        overflow: hidden;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
        font-family: ${THEME.displayFont};
        line-height: 1;
        box-sizing: border-box;
        vertical-align: middle;
        transition:
          transform 115ms cubic-bezier(0.22, 1, 0.36, 1),
          box-shadow 115ms cubic-bezier(0.22, 1, 0.36, 1),
          filter 150ms ease,
          border-color 150ms ease;
      }
      .ghd-btn svg,
      .ghd-tower-card svg,
      .ghd-chip svg {
        display: block;
        flex-shrink: 0;
      }
      /* Optical vertical centering for Cinzel all-caps serif glyphs next to SVG icons */
      .ghd-opt-text {
        display: inline-block;
        line-height: 1;
        transform: translateY(0.055em);
      }
      .ghd-btn > .ghd-btn-content > span:not([class*="h-"]):not([class*="flex"]):not([class*="inline-flex"]),
      .ghd-chip > span:not([class*="h-"]):not([class*="flex"]):not([class*="inline-flex"]) {
        transform: translateY(0.05em);
      }
      .ghd-btn::before {
        content: '';
        position: absolute;
        inset: 2px;
        border-radius: inherit;
        pointer-events: none;
        border: 1px solid var(--ghd-inner, rgba(232, 207, 138, 0.28));
        z-index: 1;
      }
      .ghd-btn::after {
        content: '';
        position: absolute;
        inset: 0;
        pointer-events: none;
        background: linear-gradient(
          112deg,
          transparent 24%,
          rgba(248, 232, 184, 0.28) 49%,
          transparent 68%
        );
        transform: translateX(-140%);
        transition: transform 560ms cubic-bezier(0.22, 1, 0.36, 1);
        z-index: 1;
      }
      @media (hover: hover) {
        .ghd-btn:hover:not(:disabled) {
          filter: brightness(1.08);
          transform: translateY(-1px);
        }
        .ghd-btn:hover:not(:disabled)::after {
          transform: translateX(140%);
        }
        .ghd-tower-card:hover:not(:disabled) {
          transform: translateY(-2px);
          filter: brightness(1.08);
        }
      }
      .ghd-btn:active:not(:disabled) {
        transform: translateY(2.5px) scale(0.988);
        box-shadow:
          inset 0 2px 6px rgba(0, 0, 0, 0.55),
          0 1px 0 var(--ghd-lip, #0a070d),
          0 2px 6px rgba(0, 0, 0, 0.6) !important;
      }
      .ghd-btn:focus-visible {
        outline: 2px solid #e8cf8a;
        outline-offset: 2px;
      }
      .ghd-btn:disabled {
        opacity: 0.68;
        filter: saturate(0.32) brightness(0.92);
        cursor: not-allowed;
        box-shadow:
          inset 0 1px 0 rgba(232, 207, 138, 0.16),
          0 1px 0 #07050a !important;
      }
      .ghd-tower-card {
        position: relative;
        box-sizing: border-box;
        line-height: 1;
        -webkit-tap-highlight-color: transparent;
        transition:
          transform 125ms cubic-bezier(0.22, 1, 0.36, 1),
          box-shadow 125ms cubic-bezier(0.22, 1, 0.36, 1),
          filter 150ms ease,
          border-color 150ms ease;
      }
      .ghd-tower-card:active:not(:disabled) {
        transform: translateY(2px) scale(0.97);
      }
      .ghd-no-scrollbar {
        scrollbar-width: none;
        -ms-overflow-style: none;
      }
      .ghd-no-scrollbar::-webkit-scrollbar {
        display: none;
      }
      @keyframes ghdFadeIn {
        from {
          opacity: 0;
          transform: translateY(-4px) scale(0.985);
        }
        to {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
      @keyframes ghdDrawerUp {
        from {
          opacity: 0;
          transform: translateY(6px) scale(0.985);
        }
        to {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
      .ghd-banner-in {
        animation: ghdFadeIn 160ms cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      .ghd-drawer-in {
        animation: ghdDrawerUp 160ms cubic-bezier(0.22, 1, 0.36, 1) both;
      }
    `}</style>
  )
}

interface VariantPalette {
  background: string
  borderColor: string
  lipColor: string
  innerRim: string
  glow: string
  textColor: string
  textShadow: string
  filigreeColor: string
}

const VARIANT_PALETTES: Record<GameButtonVariant, VariantPalette> = {
  gold: {
    background: 'linear-gradient(180deg, #faeaaf 0%, #e5be58 52%, #c6962c 100%)',
    borderColor: '#fff2c2',
    lipColor: '#4a2e06',
    innerRim: 'rgba(255, 250, 230, 0.66)',
    glow: 'rgba(218, 172, 66, 0.42)',
    textColor: '#140b02',
    textShadow: '0 1px 0 rgba(255, 250, 230, 0.72)',
    filigreeColor: '#5c3a0b',
  },
  emerald: {
    background: 'linear-gradient(180deg, #1f7d67 0%, #145a4a 52%, #0b382d 100%)',
    borderColor: '#7ee6cc',
    lipColor: '#041c16',
    innerRim: 'rgba(167, 243, 224, 0.34)',
    glow: 'rgba(42, 168, 138, 0.38)',
    textColor: '#f8fffd',
    textShadow: '0 1px 2px rgba(2, 18, 14, 0.92)',
    filigreeColor: '#99f0da',
  },
  sky: {
    background: 'linear-gradient(180deg, #2e5d88 0%, #1e4063 54%, #122840 100%)',
    borderColor: '#93c5fd',
    lipColor: '#081320',
    innerRim: 'rgba(191, 224, 252, 0.32)',
    glow: 'rgba(56, 130, 196, 0.35)',
    textColor: '#f7fbff',
    textShadow: '0 1px 2px rgba(4, 10, 20, 0.92)',
    filigreeColor: '#bae0ff',
  },
  amethyst: {
    background: 'linear-gradient(180deg, #5f3482 0%, #3e1e59 54%, #240f36 100%)',
    borderColor: '#d8b4fe',
    lipColor: '#11061c',
    innerRim: 'rgba(233, 213, 255, 0.32)',
    glow: 'rgba(128, 72, 178, 0.36)',
    textColor: '#fcf7ff',
    textShadow: '0 1px 2px rgba(10, 4, 18, 0.94)',
    filigreeColor: '#e9d5ff',
  },
  crimson: {
    background: 'linear-gradient(180deg, #a62b42 0%, #7a182c 52%, #4a0c19 100%)',
    borderColor: '#fda4af',
    lipColor: '#22040b',
    innerRim: 'rgba(255, 214, 222, 0.34)',
    glow: 'rgba(176, 44, 68, 0.38)',
    textColor: '#fff6f7',
    textShadow: '0 1px 2px rgba(22, 3, 8, 0.92)',
    filigreeColor: '#fecdd3',
  },
  crimsonDark: {
    background: 'linear-gradient(180deg, #4d1424 0%, #2f0a15 55%, #1a040b 100%)',
    borderColor: 'rgba(244, 114, 138, 0.68)',
    lipColor: '#0d0205',
    innerRim: 'rgba(253, 186, 198, 0.24)',
    glow: 'rgba(143, 34, 56, 0.28)',
    textColor: '#fff0f3',
    textShadow: '0 1px 2px rgba(0, 0, 0, 0.95)',
    filigreeColor: '#f5a3b3',
  },
  iron: {
    background: 'linear-gradient(180deg, #272132 0%, #181322 55%, #0e0b14 100%)',
    borderColor: 'rgba(196, 180, 148, 0.45)',
    lipColor: '#060409',
    innerRim: 'rgba(243, 231, 202, 0.16)',
    glow: 'rgba(10, 7, 15, 0.5)',
    textColor: '#f6edd8',
    textShadow: '0 1px 2px rgba(0, 0, 0, 0.92)',
    filigreeColor: '#c9ba9b',
  },
  ironBrass: {
    background: 'linear-gradient(180deg, #2d2336 0%, #1c1524 55%, #100b17 100%)',
    borderColor: 'rgba(218, 176, 82, 0.72)',
    lipColor: '#060409',
    innerRim: 'rgba(245, 224, 166, 0.26)',
    glow: 'rgba(200, 155, 60, 0.22)',
    textColor: '#fff4d8',
    textShadow: '0 1px 2px rgba(0, 0, 0, 0.94)',
    filigreeColor: '#e5c158',
  },
}

const SIZE_CLASSES: Record<GameButtonSize, string> = {
  xs: 'h-[28px] px-2.5 py-0.5 rounded-[7px] text-[10px] font-bold tracking-[0.06em]',
  sm: 'h-[34px] px-3 py-0.5 rounded-[8px] text-[11px] font-bold tracking-[0.05em]',
  md: 'h-[48px] px-3.5 py-1 rounded-[9px] text-xs sm:text-[13px] font-bold tracking-[0.04em]',
  lg: 'h-[50px] px-5 py-1.5 [@media(max-height:450px)]:h-[44px] rounded-[10px] text-sm sm:text-[15px] font-extrabold tracking-[0.08em]',
  tile: 'h-[62px] px-1.5 py-1 rounded-[9px] text-[11px] font-bold tracking-[0.04em]',
}

export interface GameButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'style' | 'children'
> {
  variant?: GameButtonVariant
  size?: GameButtonSize
  /** Renders ornate Victorian brass corner filigree brackets instead of minimal pinheads. */
  rivets?: boolean
  /** Optional custom border tint override (e.g., tier or perk accent). */
  accentBorder?: string
  /** Optional full-button absolute overlay (e.g., CooldownRingOverlay) anchored cleanly to button bounds! */
  overlay?: React.ReactNode
  /** Optional top-right corner badge (e.g., hotkey Q/E, bonus coins, count pill) anchored to button bounds without shifting content! */
  badge?: React.ReactNode
  className?: string
  style?: React.CSSProperties
  children?: React.ReactNode
  'data-testid'?: string
}

/**
 * Paranormal Victorian Cast-Brass & Wrought-Iron Plaque Button.
 * Enforces pixel-accurate vertical centering of SVG icons and Cinzel serif labels,
 * while isolating full-bleed overlays (cooldown rings) and corner badges from flex layout
 * so dynamic states NEVER shift button content.
 */
export function GameButton({
  variant = 'iron',
  size = 'md',
  rivets,
  accentBorder,
  overlay,
  badge,
  className = '',
  style,
  children,
  type = 'button',
  ...rest
}: GameButtonProps) {
  const pal = VARIANT_PALETTES[variant]
  const showFiligree =
    rivets ??
    (size === 'lg' || variant === 'gold' || variant === 'emerald' || variant === 'crimson')
  const lipPx = size === 'xs' ? 2 : size === 'sm' ? 2 : 3

  const computedStyle: React.CSSProperties = {
    backgroundImage: pal.background,
    borderWidth: size === 'xs' ? '1.5px' : '2px',
    borderStyle: 'solid',
    borderColor: accentBorder ?? pal.borderColor,
    color: pal.textColor,
    textShadow: pal.textShadow,
    boxShadow: `inset 0 1.5px 0 rgba(255, 248, 224, 0.34), inset 0 -2px 5px rgba(0, 0, 0, 0.34), 0 ${lipPx}px 0 ${pal.lipColor}, 0 ${lipPx + 6}px 16px ${pal.glow}`,
    ['--ghd-lip' as string]: pal.lipColor,
    ['--ghd-inner' as string]: pal.innerRim,
    ...style,
  }

  return (
    <button
      type={type}
      className={`ghd-btn inline-flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
      style={computedStyle}
      {...rest}
    >
      {/* Subtle gaslamp top bevel patina */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[44%] rounded-t-[inherit]"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,248,225,0.18) 0%, rgba(255,248,225,0) 100%)',
        }}
      />

      {/* Full-button absolute overlay (e.g., radial cooldown ring) — zero impact on content centering */}
      {overlay && (
        <span className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[inherit]">
          {overlay}
        </span>
      )}

      {/* Ornate Victorian SVG Filigree Corner Brackets on featured plaques, or subtle brass pins */}
      {showFiligree ? (
        <>
          {[
            'top-1 left-1',
            'top-1 right-1 -scale-x-100',
            'bottom-1 left-1 -scale-y-100',
            'bottom-1 right-1 -scale-x-100 -scale-y-100',
          ].map((pos, idx) => (
            <svg
              key={idx}
              width="11"
              height="11"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden="true"
              className={`pointer-events-none absolute ${pos} opacity-80 z-10`}
            >
              <path
                d="M1.5 9.5V3.5C1.5 2.4 2.4 1.5 3.5 1.5H9.5"
                stroke={pal.filigreeColor}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <circle cx="3.8" cy="3.8" r="1.15" fill={pal.filigreeColor} />
            </svg>
          ))}
        </>
      ) : (
        size !== 'xs' && (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1.5 left-1.5 w-1 h-1 rounded-full opacity-70 z-10"
              style={{ backgroundColor: pal.filigreeColor }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1.5 right-1.5 w-1 h-1 rounded-full opacity-70 z-10"
              style={{ backgroundColor: pal.filigreeColor }}
            />
          </>
        )
      )}

      {/* Top-right corner badge (e.g. Q/E hotkey, +bonus, goal count) anchored cleanly to button bounds */}
      {badge && (
        <span className="pointer-events-none absolute top-1 right-1 z-20 flex items-center justify-center leading-none">
          {badge}
        </span>
      )}

      {/* Optically & Vertically Centered Plaque Content */}
      <span className="ghd-btn-content relative z-10 flex items-center justify-center gap-1.5 w-full h-full leading-none">
        {children}
      </span>
    </button>
  )
}
