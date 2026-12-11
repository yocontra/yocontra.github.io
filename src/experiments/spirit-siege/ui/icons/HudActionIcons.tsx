import { ChevronLeft, ChevronRight, ChevronsUp, X } from 'lucide-react'
import { IconSvg, type SvgShape } from '../../../shared/ui/svgParts.tsx'
import { BoxIcon, svg, svgMap } from './svgHelpers.tsx'

const ICONS = svgMap<
  'starBase' | 'starFill' | 'heart' | 'coin' | 'gem' | 'check' | 'sell' | 'grid' | 'map'
>`starBase
pf | M12 2.4L14.95 8.38L21.55 9.34L16.78 13.98L17.9 20.55L12 17.45L6.1 20.55L7.22 13.98L2.45 9.34L9.05 8.38L12 2.4Z | #1e293b | #475569 | sw=1.6 lj=round
===
starFill
pf | M12 2.4L14.95 8.38L21.55 9.34L16.78 13.98L17.9 20.55L12 17.45L6.1 20.55L7.22 13.98L2.45 9.34L9.05 8.38L12 2.4Z | #fbbf24 | #fef08a | sw=1.6 lj=round
pf | M12 4.6L13.7 8.4L17.7 9L14.8 11.8L15.5 15.8L12 13.9V4.6Z | #fef08a | - | fo=0.45
===
heart
pf | M10 17.2C10 17.2 3 12.6 3 7.3C3 4.8 4.9 3 7.2 3C8.5 3 9.5 3.7 10 4.6C10.5 3.7 11.5 3 12.8 3C15.1 3 17 4.8 17 7.3C17 12.6 10 17.2 10 17.2Z | #f43f5e | #fecdd3 | sw=1.3
===
coin
c | 10 10 8 | #f59e0b | #fef08a | sw=1.5
c | 10 10 5.2 | #d97706 | #fde047 | sw=0.9
pf | M10 6.2L12.4 10L10 13.8L7.6 10L10 6.2Z | #fef9c3
===
gem
pg | 10,1.8 17.2,7.2 14.5,17.8 5.5,17.8 2.8,7.2 | #38bdf8 | #e0f2fe | sw=1.3
pg | 10,1.8 14,7.4 10,17.8 6,7.4 | #bae6fd | - | fo=0.55
===
check
c | 9 9 7.5 | #10b981 | #a7f3d0
ps | M5.5 9.2L7.8 11.5L12.6 6.7 | #022c22 | 2 | lj=round
===
sell
pf | M9.5 4.5H14.5L13.2 8H10.8L9.5 4.5Z | #d97706 | #fde68a | lj=round
pf | M10.5 8H13.5C17 9.5 18.5 13 18 16.5C17.6 19 15.6 20.5 12 20.5C8.4 20.5 6.4 19 6 16.5C5.5 13 7 9.5 10.5 8Z | #b45309 | #fef08a | sw=1.3
c | 12 14.6 2.8 | #fbbf24 | #fef9c3 | sw=1
===
grid
r | 4 4 6.5 6.5 1.5 | #e8cf8a | - | fo=0.88
r | 13.5 4 6.5 6.5 1.5 | #e8cf8a | - | fo=0.62
r | 4 13.5 6.5 6.5 1.5 | #e8cf8a | - | fo=0.62
r | 13.5 13.5 6.5 6.5 1.5 | #e8cf8a | - | fo=0.88
===
map
pf | M3.5 6.5L9 4.2L15 6.8L20.5 4.5V17.5L15 19.8L9 17.2L3.5 19.5V6.5Z | #2b2135 | #e8cf8a | sw=1.6 lj=round
ps | M9 4.2V17.2M15 6.8V19.8 | #d4af37 | 1.2 | so=0.65 lc=butt
c | 12 11.8 1.8 | #52bfa4
`
const SPEED_CHEVRONS: Record<1 | 2 | 3, readonly [string, string, number]> = {
  1: ['M10 6.5L17.5 13L10 19.5', '#e8cf8a', 2.8],
  2: ['M6.5 6.5L13 13L6.5 19.5M13.5 6.5L20 13L13.5 19.5', '#f3ebd8', 2.6],
  3: ['M3.5 6.5L9 13L3.5 19.5M10.2 6.5L15.7 13L10.2 19.5M17 6.5L22.5 13L17 19.5', '#1b1104', 2.4],
}
const box = (size: number, vb: string, shapes: readonly SvgShape[], cls?: string) => (
  <BoxIcon size={size} vb={vb} shapes={shapes} className={cls} />
)
interface Sz {
  size?: number
}

export const MasteryStarIcon = ({ filled, size = 18 }: { filled: boolean; size?: number }) =>
  box(size, '0 0 24 24', filled ? ICONS.starFill : ICONS.starBase)
export const HouseHeartIcon = ({ size = 14 }: Sz) => box(size, '0 0 20 20', ICONS.heart)
export const GhostCoinIcon = ({ size = 14 }: Sz) => box(size, '0 0 20 20', ICONS.coin)
export const StarGemIcon = ({ size = 14 }: Sz) => box(size, '0 0 20 20', ICONS.gem)
export const CheckSealIcon = ({ size = 14 }: Sz) => box(size, '0 0 18 18', ICONS.check)
export const SellCoinBagIcon = ({ size = 20 }: Sz) => box(size, '0 0 24 24', ICONS.sell)
export const TowerGridIcon = ({ size = 20 }: Sz) => box(size, '0 0 24 24', ICONS.grid)
export const AtlasMapIcon = ({ size = 18 }: Sz) => box(size, '0 0 24 24', ICONS.map)

export function ShockBellPowerIcon({ size = 22, dark = false }: Sz & { dark?: boolean }) {
  const accent = dark ? '#140b02' : '#fef08a'
  return box(
    size,
    '0 0 28 28',
    svg`pf | M9 18L11 9C11 6.8 12.3 5.5 14 5.5C15.7 5.5 17 6.8 17 9L19 18H9Z | ${dark ? '#2b1803' : '#f59e0b'} | ${accent} | sw=1.4\nc | 14 20.5 2 | ${accent}\nps | M5 12C3.8 13.5 3.8 16 5 17.5M23 12C24.2 13.5 24.2 16 23 17.5 | ${dark ? '#140b02' : '#fde047'} | 1.7`,
  )
}

export function SpeedBoostPowerIcon({ size = 22, dark = false }: Sz & { dark?: boolean }) {
  const s = svg`ps | M6 19L12 14L6 9 | ${dark ? '#140b02' : '#f3e8ff'} | 2.5\nps | M13 19L19 14L13 9 | ${dark ? '#3b2004' : '#fde047'} | 2.5\nps | M20 19L24.5 14L20 9 | ${dark ? '#140b02' : '#d8b4fe'} | 2.2`
  return (
    <IconSvg
      size={size}
      viewBox="0 0 28 28"
      className="shrink-0"
      strokeLinecap="round"
      strokeLinejoin="round"
      shapes={s}
    />
  )
}

export const InfinityBadgeIcon = ({ size = 16, color = '#7dd3fc' }: Sz & { color?: string }) =>
  box(
    size,
    '0 0 24 24',
    svg`ps | M6.8 16C4.1 16 2 14.2 2 12C2 9.8 4.1 8 6.8 8C9.6 8 11.1 10.4 12 12C12.9 13.6 14.4 16 17.2 16C19.9 16 22 14.2 22 12C22 9.8 19.9 8 17.2 8C14.4 8 12.9 10.4 12 12C11.1 13.6 9.6 16 6.8 16Z | ${color} | 2.2`,
    'block shrink-0',
  )

export const PlayWaveIcon = ({ size = 24, color = '#041c17' }: Sz & { color?: string }) =>
  box(
    size,
    '0 0 28 28',
    svg`c | 14 14 11.5 | - | ${color} | so=0.28 sw=1.4\npf | M10.2 7.8L21.4 14L10.2 20.2V7.8Z | ${color} | #e6fff7 | so=0.55 lj=round`,
  )

export function AutoLoopIcon({ size = 22, active = false }: Sz & { active?: boolean }) {
  const s = active ? '#f8fffd' : '#f3e5c3'
  return box(
    size,
    '0 0 26 26',
    svg`ps | M6.5 11.5A6.8 6.8 0 0 1 18.8 8.2M19.5 14.5A6.8 6.8 0 0 1 7.2 17.8 | ${s} | 2.1\nps | M18.8 4.8V8.8H14.8 | ${s} | 2 | lj=round\nps | M7.2 21.2V17.2H11.2 | ${s} | 2 | lj=round\nc | 13 13 1.8 | ${s}`,
  )
}

export function SpeedChevronsIcon({ speed, size = 22 }: { speed: 1 | 2 | 3; size?: number }) {
  const [d, color, sw] = SPEED_CHEVRONS[speed]
  return box(size, '0 0 26 26', svg`ps | ${d} | ${color} | ${sw} | lj=round`, 'block shrink-0')
}

export const ChevronNavIcon = ({ dir, size = 16 }: { dir: 'left' | 'right'; size?: number }) => {
  const Icon = dir === 'left' ? ChevronLeft : ChevronRight
  return <Icon size={size} strokeWidth={2.4} className="shrink-0" aria-hidden="true" />
}
export const CloseCrossIcon = ({ size = 18 }: Sz) => (
  <X size={size} strokeWidth={2.3} className="shrink-0" aria-hidden="true" />
)
export const UpgradeArrowIcon = ({ size = 18 }: Sz) => (
  <ChevronsUp size={size} strokeWidth={2.3} className="shrink-0" aria-hidden="true" />
)
