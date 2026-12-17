import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react'
import { IconSvg } from '../../../shared/ui/svgParts.tsx'
import { svg } from '../icons/svgHelpers.tsx'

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
  bg: string
  border: string
  lip: string
  rim: string
  glow: string
  text: string
  shadow: string
  filigree: string
}

const mkPal = (s: string): VariantPalette => {
  const [stops, border, lip, rim, glow, text, shadow, filigree] = s.split('|')
  const [c0, c1, c2] = stops.split(',')
  return {
    bg: `linear-gradient(180deg, ${c0} 0%, ${c1} 52%, ${c2} 100%)`,
    border,
    lip,
    rim,
    glow,
    text,
    shadow,
    filigree,
  }
}

const PALETTES = Object.fromEntries(
  `gold | #faeaaf,#e5be58,#c6962c|#fff2c2|#4a2e06|rgba(255, 250, 230, 0.66)|rgba(218, 172, 66, 0.42)|#140b02|0 1px 0 rgba(255, 250, 230, 0.72)|#5c3a0b
emerald | #1f7d67,#145a4a,#0b382d|#7ee6cc|#041c16|rgba(167, 243, 224, 0.34)|rgba(42, 168, 138, 0.38)|#f8fffd|0 1px 2px rgba(2, 18, 14, 0.92)|#99f0da
sky | #2e5d88,#1e4063,#122840|#93c5fd|#081320|rgba(191, 224, 252, 0.32)|rgba(56, 130, 196, 0.35)|#f7fbff|0 1px 2px rgba(4, 10, 20, 0.92)|#bae0ff
amethyst | #5f3482,#3e1e59,#240f36|#d8b4fe|#11061c|rgba(233, 213, 255, 0.32)|rgba(128, 72, 178, 0.36)|#fcf7ff|0 1px 2px rgba(10, 4, 18, 0.94)|#e9d5ff
crimson | #a62b42,#7a182c,#4a0c19|#fda4af|#22040b|rgba(255, 214, 222, 0.34)|rgba(176, 44, 68, 0.38)|#fff6f7|0 1px 2px rgba(22, 3, 8, 0.92)|#fecdd3
crimsonDark | #4d1424,#2f0a15,#1a040b|rgba(244, 114, 138, 0.68)|#0d0205|rgba(253, 186, 198, 0.24)|rgba(143, 34, 56, 0.28)|#fff0f3|0 1px 2px rgba(0, 0, 0, 0.95)|#f5a3b3
iron | #272132,#181322,#0e0b14|rgba(196, 180, 148, 0.45)|#060409|rgba(243, 231, 202, 0.16)|rgba(10, 7, 15, 0.5)|#f6edd8|0 1px 2px rgba(0, 0, 0, 0.92)|#c9ba9b
ironBrass | #2d2336,#1c1524,#100b17|rgba(218, 176, 82, 0.72)|#060409|rgba(245, 224, 166, 0.26)|rgba(200, 155, 60, 0.22)|#fff4d8|0 1px 2px rgba(0, 0, 0, 0.94)|#e5c158`
    .split('\n')
    .map((line) => {
      const [k, s] = line.split(' | ')
      return [k, mkPal(s)]
    }),
) as Record<GameButtonVariant, VariantPalette>

const BASE_H_RE = /(?:^|\s)h-(?:\[[^\]]+\]|full|auto|screen|fit|min|max|\d+)/u
const SIZE_CLS: Record<GameButtonSize, string> = {
  xs: 'px-2.5 py-0.5 rounded-[7px] text-[10px] md:text-xs font-bold tracking-[0.06em]',
  sm: 'px-3 py-0.5 rounded-[8px] text-[11px] md:text-[13px] font-bold tracking-[0.05em]',
  md: 'px-3.5 py-1 rounded-[9px] text-xs sm:text-[13px] md:text-sm font-bold tracking-[0.04em]',
  lg: 'px-5 py-1.5 rounded-[10px] text-sm sm:text-[15px] md:text-base font-extrabold tracking-[0.08em]',
  tile: 'px-1.5 py-1 rounded-[9px] text-[11px] md:text-[13px] font-bold tracking-[0.04em]',
}
const SIZE_H: Record<GameButtonSize, string> = {
  xs: 'h-[28px]',
  sm: 'h-[34px]',
  md: 'h-[48px]',
  lg: 'h-[50px] [@media(max-height:450px)]:h-[44px]',
  tile: 'h-[62px]',
}
const CORNERS = [
  'top-1 left-1',
  'top-1 right-1 -scale-x-100',
  'bottom-1 left-1 -scale-y-100',
  'bottom-1 right-1 -scale-x-100 -scale-y-100',
] as const

export interface GameButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style' | 'children'> {
  variant?: GameButtonVariant
  size?: GameButtonSize
  rivets?: boolean
  ui?: boolean
  accentBorder?: string
  overlay?: ReactNode
  badge?: ReactNode
  className?: string
  style?: CSSProperties
  children?: ReactNode
  'data-testid'?: string
  'data-onboarding-target'?: string
}

type ButtonCssVars = CSSProperties & Record<`--${string}`, string>

function ButtonCorners({
  filigree,
  color,
  size,
}: {
  filigree: boolean
  color: string
  size: GameButtonSize
}) {
  if (filigree) {
    const shapes = svg`
      ps | M1.5 9.5V3.5C1.5 2.4 2.4 1.5 3.5 1.5H9.5 | ${color} | 1.4
      c | 3.8 3.8 1.15 | ${color}
    `
    return (
      <>
        {CORNERS.map((pos) => (
          <IconSvg
            key={pos}
            size={11}
            viewBox="0 0 12 12"
            className={`pointer-events-none absolute ${pos} opacity-80 z-10`}
            shapes={shapes}
          />
        ))}
      </>
    )
  }
  if (size === 'xs') {
    return null
  }
  return (
    <>
      {(['left-1.5', 'right-1.5'] as const).map((side) => (
        <span
          key={side}
          aria-hidden="true"
          className={`pointer-events-none absolute top-1.5 ${side} w-1 h-1 rounded-full opacity-70 z-10`}
          style={{ backgroundColor: color }}
        />
      ))}
    </>
  )
}

export function ButtonStack({
  icon,
  label,
  iconClass = 'h-[18px]',
  labelClass = 'text-[10.5px] sm:text-xs md:text-[13px] font-bold leading-none whitespace-nowrap',
}: {
  readonly icon: ReactNode
  readonly label: ReactNode
  readonly iconClass?: string
  readonly labelClass?: string
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 leading-none">
      <span className={`${iconClass} flex items-center justify-center`}>{icon}</span>
      <span className={labelClass}>{label}</span>
    </div>
  )
}

export function GameButton({
  variant = 'iron',
  size = 'md',
  rivets,
  ui = false,
  accentBorder,
  overlay,
  badge,
  className = '',
  style,
  children,
  type = 'button',
  ...rest
}: GameButtonProps) {
  const pal = PALETTES[variant]
  const filigree =
    rivets ??
    (size === 'lg' || variant === 'gold' || variant === 'emerald' || variant === 'crimson')
  const lipPx = size === 'xs' || size === 'sm' ? 2 : 3
  const { boxShadow: customShadow, ...restStyle } = style ?? {}
  const shadow = `inset 0 1.5px 0 rgba(255, 248, 224, 0.34), inset 0 -2px 5px rgba(0, 0, 0, 0.34), 0 ${lipPx}px 0 ${pal.lip}, 0 ${lipPx + 6}px 16px ${pal.glow}`
  const computedStyle: ButtonCssVars = {
    backgroundImage: pal.bg,
    borderWidth: size === 'xs' ? '1.5px' : '2px',
    borderStyle: 'solid',
    borderColor: accentBorder ?? pal.border,
    color: pal.text,
    textShadow: pal.shadow,
    '--ss-lip': pal.lip,
    '--ss-inner': pal.rim,
    '--ss-shadow': customShadow ?? shadow,
    ...restStyle,
  }
  const hCls = BASE_H_RE.test(className) ? '' : SIZE_H[size]
  return (
    <button
      type={type}
      className={`ss-btn ${ui ? 'ss-ui' : ''} cursor-pointer disabled:cursor-not-allowed inline-flex items-center justify-center ${hCls} ${SIZE_CLS[size]} ${className}`}
      style={computedStyle}
      {...rest}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[44%] rounded-t-[inherit]"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,248,225,0.18) 0%, rgba(255,248,225,0) 100%)',
        }}
      />
      {overlay ? (
        <span className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[inherit]">
          {overlay}
        </span>
      ) : null}
      <ButtonCorners filigree={filigree} color={pal.filigree} size={size} />
      {badge ? (
        <span className="pointer-events-none absolute top-1 right-1 z-20 flex items-center justify-center leading-none">
          {badge}
        </span>
      ) : null}
      <span className="ss-btn-content relative z-10 flex items-center justify-center gap-1.5 w-full h-full leading-none">
        {children}
      </span>
    </button>
  )
}

export function StackBtn({
  icon,
  label,
  iconClass,
  labelClass,
  ...btnProps
}: GameButtonProps & {
  icon: ReactNode
  label: ReactNode
  iconClass?: string
  labelClass?: string
}) {
  return (
    <GameButton {...btnProps}>
      <ButtonStack icon={icon} label={label} iconClass={iconClass} labelClass={labelClass} />
    </GameButton>
  )
}
