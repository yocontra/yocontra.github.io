import { useId } from 'react'
import { IconSvg, type SvgShape } from '../../../shared/ui/svgParts.tsx'
import type { TowerType } from '../../types.ts'
import { RadGrad, svg, svgMap } from './svgHelpers.tsx'

type Frame = readonly [readonly [string, string, string], string, string, string, number]
const TOWER_FRAMES: Record<TowerType, Frame> = {
  fire: [['55%', '38%', '60%'], '0%,#9a3412;65%,#431407;100%,#140703', '#fb923c', '#fef08a', 0.18],
  ice: [['50%', '35%', '60%'], '0%,#075985;65%,#0c2d48;100%,#051324', '#38bdf8', '#e0f2fe', 0.2],
  zap: [['50%', '32%', '62%'], '0%,#5b21b6;62%,#2e1065;100%,#110624', '#c084fc', '#f3e8ff', 0.18],
  sniper: [['50%', '34%', '62%'], '0%,#334155;65%,#1e293b;100%,#090d16', '#cbd5e1', '#f8fafc', 0.2],
  alch: [['50%', '38%', '62%'], '0%,#065f46;65%,#064e3b;100%,#041c17', '#34d399', '#a7f3d0', 0.2],
  sun: [['50%', '44%', '60%'], '0%,#713f12;58%,#27172b;100%,#0f0914', '#fde047', '#fef9c3', 0.2],
}

const STATIC_TOWER_SHAPES = svgMap<Exclude<TowerType, 'fire'>>`ice
c | 8 11 1.1 | #bae6fd
c | 32.5 13 1.2 | #e0f2fe
pf | M20 4.5L31 15.5H9L20 4.5Z | #0369a1 | #e0f2fe | sw=1.3 lj=round
pf | M20 5.8L25 15.5H15L20 5.8Z | #38bdf8 | - | fo=0.28
r | 11.5 15.5 17 9.5 | #0f172a | #7dd3fc | sw=1.1
pf | M17.2 17H22.8L25.6 23.2H14.4L17.2 17Z | #67e8f9 | #f0f9ff | sw=1
c | 20 24.2 1.6 | #ffffff
r | 10 25 20 10.5 1.4 | #334155 | #94a3b8 | sw=1.1
c | 20 30.2 4.1 | #f0f9ff | #fbbf24 | sw=1.3
ps | M20 30.2V27.4M20 30.2L22.2 31.4 | #0f172a | 1.3
===
zap
c | 20 10.5 8 | #c084fc | - | fo=0.25
r | 11.5 23.5 17.5 12 1.6 | #334155 | #cbd5e1 | sw=1.1
r | 6.2 26.5 4.8 8.5 1.2 | #a855f7 | #f3e8ff | sw=1
r | 6.2 25.5 4.8 1.8 0.6 | #f59e0b
r | 18 12 4 11.5 | #e2e8f0
ps | M13 21H27M13.8 18H26.2M14.8 15H25.2 | #f59e0b | 2.2
c | 20 9.8 4.2 | #d8b4fe | #ffffff
ps | M25.5 8.5L30.2 5L28 9.8L34 8.6 | #67e8f9 | 1.8 | lj=round
ps | M14.5 8.5L9.8 5L12 9.8L6 8.6 | #67e8f9 | 1.8 | lj=round
===
sniper
c | 20 19 11 | - | #d4af37 | so=0.45 sw=1.2 da=3_2.5
ps | M20 5V10M20 28V33M6 19H11M29 19H34 | #e2e8f0 | 1.3 | so=0.6
pf | M7 27L28 11L31.5 14.5L11.5 30.5L7 27Z | #e2e8f0 | #94a3b8 | sw=1.1
pf | M16 14.5L23.5 9L25.5 11.4L18 17L16 14.5Z | #d4af37 | #fef08a | sw=0.9
pf | M6.5 29.5L13 24.5L15 27.5L9 32.5L6.5 29.5Z | #78350f | #d97706 | sw=0.9
c | 32 10.5 2.2 | #fef08a
===
alch
pf | M16 7H24V13L30 24.5C31.2 27 29.4 31 26.5 31H13.5C10.6 31 8.8 27 10 24.5L16 13V7Z | #0f2922 | #a7f3d0 | sw=1.4 lj=round
pf | M11.8 23H28.2L29.2 25.5C29.8 27.2 28.4 29.6 26.4 29.6H13.6C11.6 29.6 10.2 27.2 10.8 25.5L11.8 23Z | #34d399
r | 14.5 5.5 11 2.6 1 | #d97706 | #fef08a | sw=0.8
c | 17 20 1.8 | #86efac
c | 22.5 17.5 1.4 | #bef264
c | 20 12 1.2 | #fef08a
===
sun
ps | M20 20H6M20 20H34M20 20L9.5 9.5M20 20L30.5 9.5M20 20L9.5 30.5M20 20L30.5 30.5 | #fde047 | 1.4 | so=0.65
pf | M12.5 34.5H27.5L25.5 29.5H14.5L12.5 34.5Z | #334155 | #d4af37 | sw=1.1
pf | M13.5 14H26.5L24.8 29.5H15.2L13.5 14Z | #1e1b2e | #d4af37 | sw=1.3
pf | M20 15.6C22.4 18.5 23.6 21 23.2 24C22.8 26.2 21.5 27.6 20 27.6C18.5 27.6 17.2 26.2 16.8 24C16.4 21 17.6 18.5 20 15.6Z | #fef08a | #f59e0b | sw=0.9
c | 20 23.4 1.8 | #ffffff
l | 20 14 20 29.5 | #d4af37 | 1 | so=0.6
pf | M11.5 14L20 6L28.5 14H11.5Z | #1e1b38 | #fde047 | lj=round
c | 20 5.2 1.5 | #fef08a
`

const fireTowerShapes = (id: string): readonly SvgShape[] => svg`
  c | 30 14 7 | #fb923c | - | fo=0.25
  e | 18 34 11 2.2 | #000000 | - | fo=0.45
  pf | M8.5 22L24.5 12.8L28.5 18.8L13 27.5L8.5 22Z | url(#${id}) | #cbd5e1 | sw=1.1
  ps | M12.5 21.8L23.2 15.6 | #94a3b8 | 1.6 | so=0.45
  ps | M24.2 12L29.2 19.2 | #f59e0b | 3.4
  pf | M28.5 13C32.2 9.2 35.8 10.8 35.2 14.8C34.6 18 31 18.8 29 17.4 | #fb923c
  pf | M29.4 14C31.6 12 33.6 12.8 33.2 14.8C32.8 16.3 31 16.6 29.8 15.8 | #fef08a
  c | 33.5 8.5 1.1 | #fde047
  pf | M7.5 28.5H24.5L21 22.5H11L7.5 28.5Z | #78350f | #d97706 | sw=1
  c | 15.5 28.8 5.6 | #451a03 | #f59e0b | sw=1.8
  pf | M15.5 23.6V34M10.3 28.8H20.7M11.8 25.1L19.2 32.5M19.2 25.1L11.8 32.5 | - | #b45309 | sw=0.9
  c | 15.5 28.8 2.2 | #fde047 | #78350f | sw=0.7
`

export function TowerArtIcon({ type, size = 30 }: { type: TowerType; size?: number }) {
  const [pos, stops, stroke, inner, op] = TOWER_FRAMES[type]
  const [bgId, ironId] = [useId(), useId()]
  const frame = svg`r | 1.5 1.5 37 37 9 | url(#${bgId}) | ${stroke} | sw=1.6\nr | 3.5 3.5 33 33 7 | - | ${inner} | so=${op} sw=0.9`
  const defs = (
    <defs>
      <RadGrad id={bgId} pos={pos} stops={stops} />
      {type === 'fire' ? (
        <linearGradient id={ironId} x1="8" y1="12" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="50%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      ) : null}
    </defs>
  )
  return (
    <IconSvg
      size={size}
      viewBox="0 0 40 40"
      defs={defs}
      shapes={[
        ...frame,
        ...(type === 'fire' ? fireTowerShapes(ironId) : STATIC_TOWER_SHAPES[type]),
      ]}
    />
  )
}
