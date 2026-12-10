import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react'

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

const BASE_HEIGHT_CLASS_RE = /(?:^|\s)h-(?:\[[^\]]+\]|full|auto|screen|fit|min|max|\d+)/u

const SIZE_CLASSES: Record<GameButtonSize, string> = {
  xs: 'px-2.5 py-0.5 rounded-[7px] text-[10px] font-bold tracking-[0.06em]',
  sm: 'px-3 py-0.5 rounded-[8px] text-[11px] font-bold tracking-[0.05em]',
  md: 'px-3.5 py-1 rounded-[9px] text-xs sm:text-[13px] font-bold tracking-[0.04em]',
  lg: 'px-5 py-1.5 rounded-[10px] text-sm sm:text-[15px] font-extrabold tracking-[0.08em]',
  tile: 'px-1.5 py-1 rounded-[9px] text-[11px] font-bold tracking-[0.04em]',
}

const SIZE_DEFAULT_HEIGHTS: Record<GameButtonSize, string> = {
  xs: 'h-[28px]',
  sm: 'h-[34px]',
  md: 'h-[48px]',
  lg: 'h-[50px] [@media(max-height:450px)]:h-[44px]',
  tile: 'h-[62px]',
}

const FILIGREE_CORNER_POSITIONS = [
  'top-1 left-1',
  'top-1 right-1 -scale-x-100',
  'bottom-1 left-1 -scale-y-100',
  'bottom-1 right-1 -scale-x-100 -scale-y-100',
] as const

export interface GameButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style' | 'children'> {
  variant?: GameButtonVariant
  size?: GameButtonSize
  /** Renders ornate Victorian brass corner filigree brackets instead of minimal pinheads. */
  rivets?: boolean
  /** Optional custom border tint override (e.g., tier or perk accent). */
  accentBorder?: string
  /** Optional full-button absolute overlay (e.g., CooldownRingOverlay) anchored cleanly to button bounds! */
  overlay?: ReactNode
  /** Optional top-right corner badge (e.g., hotkey Q/E, bonus coins, count pill) anchored to button bounds without shifting content! */
  badge?: ReactNode
  className?: string
  style?: CSSProperties
  children?: ReactNode
  'data-testid'?: string
}

type ButtonCssVars = CSSProperties & Record<`--${string}`, string>

function ButtonCorners({
  showFiligree,
  color,
  size,
}: {
  showFiligree: boolean
  color: string
  size: GameButtonSize
}) {
  if (showFiligree) {
    return (
      <>
        {FILIGREE_CORNER_POSITIONS.map((pos) => (
          <svg
            key={pos}
            width="11"
            height="11"
            viewBox="0 0 12 12"
            fill="none"
            aria-hidden="true"
            className={`pointer-events-none absolute ${pos} opacity-80 z-10`}
          >
            <path
              d="M1.5 9.5V3.5C1.5 2.4 2.4 1.5 3.5 1.5H9.5"
              stroke={color}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <circle cx="3.8" cy="3.8" r="1.15" fill={color} />
          </svg>
        ))}
      </>
    )
  }
  if (size === 'xs') {
    return null
  }
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 left-1.5 w-1 h-1 rounded-full opacity-70 z-10"
        style={{ backgroundColor: color }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 right-1.5 w-1 h-1 rounded-full opacity-70 z-10"
        style={{ backgroundColor: color }}
      />
    </>
  )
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
  const lipPx = size === 'xs' || size === 'sm' ? 2 : 3
  const { boxShadow: customShadow, ...restStyle } = style ?? {}
  const defaultShadow = `inset 0 1.5px 0 rgba(255, 248, 224, 0.34), inset 0 -2px 5px rgba(0, 0, 0, 0.34), 0 ${lipPx}px 0 ${pal.lipColor}, 0 ${lipPx + 6}px 16px ${pal.glow}`

  const computedStyle: ButtonCssVars = {
    backgroundImage: pal.background,
    borderWidth: size === 'xs' ? '1.5px' : '2px',
    borderStyle: 'solid',
    borderColor: accentBorder ?? pal.borderColor,
    color: pal.textColor,
    textShadow: pal.textShadow,
    '--ss-lip': pal.lipColor,
    '--ss-inner': pal.innerRim,
    '--ss-shadow': customShadow ?? defaultShadow,
    ...restStyle,
  }

  const hasBaseHeightOverride = BASE_HEIGHT_CLASS_RE.test(className)
  const heightClass = hasBaseHeightOverride ? '' : SIZE_DEFAULT_HEIGHTS[size]

  return (
    <button
      type={type}
      className={`ss-btn cursor-pointer disabled:cursor-not-allowed inline-flex items-center justify-center ${heightClass} ${SIZE_CLASSES[size]} ${className}`}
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
      {overlay ? (
        <span className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[inherit]">
          {overlay}
        </span>
      ) : null}

      <ButtonCorners showFiligree={showFiligree} color={pal.filigreeColor} size={size} />

      {/* Top-right corner badge (e.g. Q/E hotkey, +bonus, goal count) anchored cleanly to button bounds */}
      {badge ? (
        <span className="pointer-events-none absolute top-1 right-1 z-20 flex items-center justify-center leading-none">
          {badge}
        </span>
      ) : null}

      {/* Optically & Vertically Centered Plaque Content */}
      <span className="ss-btn-content relative z-10 flex items-center justify-center gap-1.5 w-full h-full leading-none">
        {children}
      </span>
    </button>
  )
}
