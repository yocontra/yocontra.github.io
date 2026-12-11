import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
  Menu,
  Plus,
} from 'lucide-react'
import { useId } from 'react'
import { IconSvg, type SvgShape } from '../../../shared/ui/svgParts.tsx'
import { CAP, c, fl, fs, type IconProps, JOIN, p, pg, ROUND, st, svg } from './svgHelpers.tsx'

const cIcon = (Icon: LucideIcon, defSize: number, sw: number, x: IconProps) => (
  <Icon
    size={x.size ?? defSize}
    strokeWidth={sw}
    className={`block shrink-0 ${x.className ?? ''}`}
    aria-hidden="true"
  />
)

export const ChevronLeftIcon = (x: IconProps) => cIcon(ChevronLeft, 16, 2.35, x)
export const ChevronRightIcon = (x: IconProps) => cIcon(ChevronRight, 16, 2.35, x)
export const ArrowRightIcon = (x: IconProps) => cIcon(ArrowRight, 15, 2.5, x)
export const PlusIcon = (x: IconProps) => cIcon(Plus, 14, 2.6, x)
export const CheckIcon = (x: IconProps) => cIcon(Check, 16, 2.4, x)
export const MenuBarsIcon = (x: IconProps) => cIcon(Menu, 14, 2.2, x)

const LANTERN_STATIC_SHAPES: readonly SvgShape[] = [
  p(
    'M46.5 16.5A20 20 0 1 0 49 44.5a15.8 15.8 0 1 1-2.5-28z',
    fs('#fbbf24', '#fbbf24', 1.4, { fillOpacity: 0.24 }),
  ),
  p('M32 7.5v5.5M28 9.5a4 4 0 0 1 8 0', st('#fde68a', 1.8, CAP)),
  p('M22.5 21.5L32 13l9.5 8.5H22.5z', fs('#271c3d', '#fbbf24', 1.7, JOIN)),
  p('M24 21.5h16l-2.2 21.5H26.2L24 21.5z', fs('#1e1533', '#fbbf24', 1.7, JOIN)),
  p('M32 21.5v21.5M25.2 31.5h13.6', st('#fbbf24', 1.2, { strokeOpacity: 0.45 })),
  p('M32 25.5c3.2 3.4 4.8 6.4 4.8 9.4a4.8 4.8 0 1 1-9.6 0c0-3 1.6-6 4.8-9.4z', fl('#f59e0b')),
  p('M32 29.8c1.5 1.8 2.2 3.3 2.2 4.8a2.2 2.2 0 1 1-4.4 0c0-1.5.7-3 2.2-4.8z', fl('#fef9c3')),
  p('M24.5 43h15l-3.5 5h-8l-3.5-5zM32 48v4.5', fs('#271c3d', '#fbbf24', 1.6, ROUND)),
  pg('13,22 14.3,24.8 17,26 14.3,27.2 13,30 11.7,27.2 9,26 11.7,24.8', fl('#5eead4')),
  pg('51.5,24 52.6,26.4 55,27.5 52.6,28.6 51.5,31 50.4,28.6 48,27.5 50.4,26.4', fl('#fde68a')),
]

export function ManorLanternCrest({ size = 56, className = '' }: IconProps) {
  const glowId = useId()
  const defs = (
    <defs>
      <radialGradient id={glowId} cx="50%" cy="52%" r="48%">
        <stop offset="0%" stopColor="#fde68a" stopOpacity="0.52" />
        <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
      </radialGradient>
    </defs>
  )
  return (
    <IconSvg
      size={size}
      viewBox="0 0 64 64"
      className={className}
      defs={defs}
      shapes={[c(32, 34, 28, fl(`url(#${glowId})`)), ...LANTERN_STATIC_SHAPES]}
    />
  )
}

const RULE_SHAPES: readonly SvgShape[] = [
  p(
    'M2 6C5 6 7 3.5 13 6C19 3.5 21 6 24 6C21 6 19 8.5 13 6C7 8.5 5 6 2 6Z',
    fs('#c89643', '#c89643', 1.1, { fillOpacity: 0.22 }),
  ),
  pg('13,1 15.6,6 13,11 10.4,6', fs('#f3d189', '#8c5d1a', 0.8)),
]

export const VictorianRule = ({ className = '' }: { className?: string }) => (
  <div className={`w-full flex items-center justify-center gap-2 ${className}`} aria-hidden="true">
    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#c89643]/45 to-[#f3d189]/75" />
    <IconSvg
      size={26}
      viewBox="0 0 26 12"
      className="w-[26px] h-[12px] shrink-0"
      shapes={RULE_SHAPES}
    />
    <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#c89643]/45 to-[#f3d189]/75" />
  </div>
)

const SHEET_CORNERS = [
  ['tl', '-top-[1px] -left-[1px]'],
  ['tr', '-top-[1px] -right-[1px] -scale-x-100'],
  ['bl', '-bottom-[1px] -left-[1px] -scale-y-100'],
  ['br', '-bottom-[1px] -right-[1px] -scale-x-100 -scale-y-100'],
] as const
const CORNER_SHAPES: readonly SvgShape[] = [
  p('M2 22V9C2 5.1 5.1 2 9 2H22', st('currentColor', 1.6, CAP)),
  p(
    'M6.5 16V10.5C6.5 8.3 8.3 6.5 10.5 6.5H16',
    st('currentColor', 1.1, { strokeOpacity: 0.55, ...CAP }),
  ),
  pg('6.2,6.2 9.4,7.4 7.4,9.4', fl('#f6da92')),
  c(21.5, 2, 1.3, fl('currentColor', { fillOpacity: 0.7 })),
  c(2, 21.5, 1.3, fl('currentColor', { fillOpacity: 0.7 })),
]
const SHEET_DIAMONDS = [
  ['top', '-top-[4px]', '#181128'],
  ['bottom', '-bottom-[4px]', '#110c1e'],
] as const

export const SheetCornerFiligree = () => (
  <div
    className="[@media(max-height:450px)]:hidden pointer-events-none absolute inset-[6px] rounded-[11px] border border-[#c89643]/30 z-0"
    aria-hidden="true"
  >
    {SHEET_DIAMONDS.map(([id, cls, fill]) => (
      <IconSvg
        key={id}
        size={18}
        viewBox="0 0 18 8"
        className={`absolute ${cls} left-1/2 -translate-x-1/2 w-[18px] h-[8px]`}
        shapes={[
          pg('9,0.5 16.5,4 9,7.5 1.5,4', fs(fill, '#d4a24c', 1.1)),
          c(9, 4, 1.4, fl('#f6da92')),
        ]}
      />
    ))}
    {SHEET_CORNERS.map(([id, cls]) => (
      <IconSvg
        key={id}
        size={28}
        viewBox="0 0 28 28"
        className={`absolute ${cls} text-[#d4a24c]`}
        shapes={CORNER_SHAPES}
      />
    ))}
  </div>
)

const WING_SHAPES: Record<number, readonly SvgShape[]> = {
  1: [
    p('M12 19.5V9M7 12c0 2.5 2.2 3.5 5 3.5s5-1 5-3.5M8.5 19.5h7', st('#fbbf24', 1.7, CAP)),
    c(12, 6.2, 2, fl('#fde68a')),
    c(7, 9.2, 1.6, fl('#f59e0b')),
    c(17, 9.2, 1.6, fl('#f59e0b')),
  ],
  2: [
    p('M5 19V11a7 7 0 0 1 14 0v8H5z', fs('#0f3d3e', '#5eead4', 1.6)),
    p('M12 19V9.5M12 14.5l3.2-2.2M12 12.5l-3.2-2.2', st('#99f6e4', 1.5, CAP)),
  ],
  3: [
    ['r', 4.5, 5, 4.2, 14, 1, fs('#581c87', '#d8b4fe', 1.4)],
    ['r', 9.8, 7, 4.2, 12, 1, fs('#1e3a8a', '#93c5fd', 1.4)],
    ['r', 15.1, 5.8, 4.2, 13.2, 1, fs('#881337', '#fda4af', 1.4)],
  ],
  4: [
    p('M6 4.5h12v11.5l-6 4-6-4V4.5z', fs('#6b1230', '#fbbf24', 1.6, JOIN)),
    pg('12,7.5 13.4,10.5 16.2,11.5 13.4,12.5 12,15.5 10.6,12.5 7.8,11.5 10.6,10.5', fl('#fde68a')),
  ],
  5: [
    c(12, 12, 7.5, fs('#171b3d', '#fbbf24', 1.6)),
    ['e', 12, 12, 7.5, 3.2, st('#5eead4', 1.3, { transform: 'rotate(-28 12 12)' })],
    c(12, 12, 2.2, fl('#fde68a')),
  ],
}

export const WingEmblemIcon = ({ shift, ...x }: IconProps & { shift: number }) =>
  svg(WING_SHAPES[shift] ?? WING_SHAPES[1], 22, x)
