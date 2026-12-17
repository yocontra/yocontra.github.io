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
  `gold | #fef3b4,#eab949,#b8831d|#fff6cf|#5e3b05|rgba(255, 255, 255, 0.36)|rgba(234, 185, 73, 0.42)|#180d02|0 1px 0 rgba(255, 252, 232, 0.65)|#5c3a0b
emerald | #27997e,#176b57,#0c4235|#7ae8cc|#04241c|rgba(170, 245, 226, 0.32)|rgba(46, 178, 146, 0.38)|#f7fffd|0 1px 2px rgba(2, 18, 14, 0.9)|#99f0da
sky | #3a73a8,#234f7a,#13304d|#93c5fd|#09192b|rgba(191, 224, 252, 0.32)|rgba(64, 144, 214, 0.36)|#f7fbff|0 1px 2px rgba(4, 10, 20, 0.9)|#bae0ff
amethyst | #7644a1,#4d2570,#2d1245|#d8b4fe|#160824|rgba(233, 213, 255, 0.3)|rgba(148, 84, 204, 0.36)|#fcf7ff|0 1px 2px rgba(10, 4, 18, 0.92)|#e9d5ff
crimson | #bf364f,#8c1d33,#540e1d|#fda4af|#29050e|rgba(255, 214, 222, 0.32)|rgba(191, 54, 79, 0.4)|#fff6f7|0 1px 2px rgba(22, 3, 8, 0.9)|#fecdd3
crimsonDark | #611d30,#3b0e1b,#21060e|rgba(244, 114, 138, 0.7)|#0f0206|rgba(253, 186, 198, 0.24)|rgba(143, 34, 56, 0.3)|#fff0f3|0 1px 2px rgba(0, 0, 0, 0.94)|#f5a3b3
iron | #312940,#1f182c,#110d1a|rgba(196, 180, 148, 0.42)|#07050b|rgba(243, 231, 202, 0.16)|rgba(10, 7, 15, 0.5)|#f6edd8|0 1px 2px rgba(0, 0, 0, 0.9)|#c9ba9b
ironBrass | #392c47,#231a2f,#140e1c|rgba(224, 182, 88, 0.72)|#07050b|rgba(245, 224, 166, 0.24)|rgba(200, 155, 60, 0.24)|#fff4d8|0 1px 2px rgba(0, 0, 0, 0.92)|#e5c158`
    .split('\n')
    .map((line) => {
      const [k, s] = line.split(' | ')
      return [k, mkPal(s)]
    }),
) as Record<GameButtonVariant, VariantPalette>

const BASE_H_RE = /(?:^|\s)h-(?:\[[^\]]+\]|full|auto|screen|fit|min|max|\d+)/u
const BASE_PX_RE = /(?:^|\s)px-(?:\[[^\]]+\]|\d+(?:\.\d+)?)/u
const SIZE_CLS: Record<GameButtonSize, string> = {
  xs: 'py-0.5 rounded-[8px] text-[10px] md:text-xs font-bold tracking-[0.06em]',
  sm: 'py-0.5 rounded-[9px] text-[11px] md:text-[13px] font-bold tracking-[0.05em]',
  md: 'py-1 rounded-[11px] text-xs sm:text-[13px] md:text-sm font-bold tracking-[0.04em]',
  lg: 'py-1.5 rounded-[12px] text-sm sm:text-[15px] md:text-base font-extrabold tracking-[0.08em]',
  tile: 'py-1 rounded-[11px] text-[11px] md:text-[13px] font-bold tracking-[0.04em]',
}
const SIZE_PX: Record<GameButtonSize, string> = {
  xs: 'px-2.5',
  sm: 'px-3',
  md: 'px-3.5',
  lg: 'px-5',
  tile: 'px-1.5',
}
const SIZE_H: Record<GameButtonSize, string> = {
  xs: 'h-[28px]',
  sm: 'h-[34px]',
  md: 'h-[48px]',
  lg: 'h-[50px] [@media(max-height:450px)]:h-[44px]',
  tile: 'h-[62px]',
}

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
  const hasGoldShimmer = Boolean(rivets)
  const lipPx = size === 'xs' || size === 'sm' ? 3 : 4
  const { boxShadow: customShadow, ...restStyle } = style ?? {}
  const shadow = `inset 0 1.5px 0 rgba(255, 255, 255, 0.34), inset 0 -2px 4px rgba(0, 0, 0, 0.36), 0 ${lipPx}px 0 ${pal.lip}, 0 ${lipPx + 6}px 14px ${pal.glow}`
  const computedStyle: ButtonCssVars = {
    backgroundImage: pal.bg,
    borderWidth: '1.5px',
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
  const pxCls = BASE_PX_RE.test(className) ? '' : SIZE_PX[size]
  return (
    <button
      type={type}
      className={`ss-btn ${ui ? 'ss-ui' : ''} cursor-pointer disabled:cursor-not-allowed inline-flex items-center justify-center ${hCls} ${pxCls} ${SIZE_CLS[size]} ${className}`}
      style={computedStyle}
      {...rest}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[2px] top-[1px] h-[52%] rounded-t-[9px] rounded-b-[40%]"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0.06) 55%, rgba(255,255,255,0) 100%)',
        }}
      />
      {hasGoldShimmer ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[1px] rounded-[inherit] border border-[#fef08a]/25 z-10"
        />
      ) : null}
      {overlay ? (
        <span className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[inherit]">
          {overlay}
        </span>
      ) : null}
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
