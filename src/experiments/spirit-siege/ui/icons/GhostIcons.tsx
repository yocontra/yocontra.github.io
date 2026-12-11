import type { GhostType } from '../../types.ts'
import { BoxIcon, svg, svgMap } from './svgHelpers.tsx'

const AURA_MAP: Record<GhostType, string> = {
  fast: '#0ea5e9',
  lantern: '#10b981',
  ember: '#f97316',
  frost: '#38bdf8',
  heavy: '#ef4444',
  sneaky: '#8b5cf6',
  split: '#84cc16',
  iron: '#94a3b8',
  regen: '#ec4899',
  porcelain: '#e7d7c1',
  wraith_knight: '#6366f1',
  ship: '#14b8a6',
  dreadnought: '#dc2626',
  boss: '#f59e0b',
}

const GHOST_SHAPES = svgMap<GhostType>`fast
pf | M8.5 17L14 12.5L18 9.5L22 12.5L27.5 17L23 23.5L18 28.5L13 23.5L8.5 17Z | #38bdf8 | #e0f2fe
c | 15.2 17.2 1.8 | #0f172a
c | 20.8 17.2 1.8 | #0f172a
c | 15.6 16.7 0.65 | #ffffff
c | 21.2 16.7 0.65 | #ffffff
e | 18 21.2 1.4 2.1 | #0f172a
===
lantern
pf | M13 11L15 5.5H21.5L23 11H13Z | #1e293b | #94a3b8 | sw=0.9
l | 11.5 11 24.5 11 | #fbbf24 | 1.5 | lc=round
pf | M11 28.5V16.5C11 12.2 14 10.5 18 10.5C22 10.5 25 12.2 25 16.5V28.5L21.5 25.5L18 28.5L14.5 25.5L11 28.5Z | #34d399 | #a7f3d0 | sw=1.1
c | 15.5 16.8 1.6 | #fef08a
c | 20.5 16.8 1.6 | #fef08a
pg | 28,17.5 31,21.5 28,25.5 25,21.5 | #fde047 | #f59e0b | sw=1
===
heavy
pf | M9 27.5L11 13.5L18 9.5L25 13.5L27 27.5H9Z | #dc2626 | #fecaca
ps | M12.2 13.5C9.5 11.5 8.5 9.2 10.2 7.5M23.8 13.5C26.5 11.5 27.5 9.2 25.8 7.5 | #e2e8f0 | 2.1
r | 13 15.5 4 2 0.5 | #fef08a
r | 19 15.5 4 2 0.5 | #fef08a
e | 18 23.5 9 2.2 | - | #94a3b8 | sw=1.8
===
sneaky
pf | M18 6L25.5 17L22.5 28.5L18 25L13.5 28.5L10.5 17L18 6Z | #7c3aed | #ddd6fe | fo=0.86
e | 18 16.8 4.6 5.5 | #f5f3ff | #c4b5fd | sw=0.8
r | 14.8 15.5 2.6 1.3 | #1e1b4b
r | 18.6 15.5 2.6 1.3 | #1e1b4b
ps | M16.2 19.6C17.2 18.7 18.8 18.7 19.8 19.6 | #1e1b4b | 1.1
===
split
l | 14 18 22 18 | #ecfccb | 2.4
c | 13.2 18.5 6.4 | #a3e635 | #ecfccb
c | 22.8 17.5 5.8 | #84cc16 | #ecfccb
c | 11.8 17.8 1.2 | #0f172a
c | 14.6 17.8 1.2 | #0f172a
c | 21.4 17 1.2 | #0f172a
c | 24.2 17 1.2 | #0f172a
===
iron
pf | M9.5 28.5L11.2 14C11.2 9.6 14.2 7.2 18 7.2C21.8 7.2 24.8 9.6 24.8 14L26.5 28.5H9.5Z | #475569 | #e2e8f0 | sw=1.4
r | 12.2 14.8 11.6 3.6 1 | #0f172a | #94a3b8 | sw=0.9
r | 13.8 15.8 8.4 1.6 0.6 | #fb923c
c | 13.5 23.5 1.2 | #cbd5e1
c | 18 23.5 1.2 | #cbd5e1
c | 22.5 23.5 1.2 | #cbd5e1
===
regen
pf | M10.5 28.5V16C10.5 11.2 13.8 8 18 8C22.2 8 25.5 11.2 25.5 16V28.5L21.5 25.5L18 28.5L14.5 25.5L10.5 28.5Z | #be185d | #f9a8d4 | fo=0.88
pf | M18 24.4C18 24.4 13 20.8 13 17.4C13 15.6 14.3 14.4 15.8 14.4C16.8 14.4 17.5 15 18 15.8C18.5 15 19.2 14.4 20.2 14.4C21.7 14.4 23 15.6 23 17.4C23 20.8 18 24.4 18 24.4Z | #4ade80 | #dcfce7 | sw=1.1
===
ship
pf | M18 6V21M18 7.2C23.2 9.4 25.2 14 23.6 19.2H12.4C13.4 14.6 14.5 10 18 7.2Z | #5eead4 | #ccfbf1 | fo=0.9 sw=1.1
pf | M7 21H29L25.8 28.5H10.2L7 21Z | #1e293b | #2dd4bf | sw=1.3 lj=round
c | 13 24.6 1.4 | #fde047
c | 18 24.6 1.4 | #fde047
c | 23 24.6 1.4 | #fde047
===
ember
pf | M18 5.5C22.5 10.5 26 14 26 19.5C26 24.5 22.5 28.5 18 28.5C13.5 28.5 10 24.5 10 19.5C10 15 12.8 11.5 15.5 8.8C15.5 11.5 17 12.8 18 12.8C17.4 10 17.6 7.5 18 5.5Z | #ea580c | #fef08a
c | 15 19 1.7 | #fef9c3
c | 21 19 1.7 | #fef9c3
ps | M15.2 23.2H20.8 | #431407 | 1.8
===
frost
pf | M18 5.5L22 11.5L26.5 16L24 28.5L18 25.2L12 28.5L9.5 16L14 11.5L18 5.5Z | #7dd3fc | #f0f9ff | lj=round
ps | M12.5 11L18 6L23.5 11 | #e0f2fe | 1.4
c | 15 17.5 1.6 | #0c4a6e
c | 21 17.5 1.6 | #0c4a6e
c | 15 17.5 0.65 | #ffffff
c | 21 17.5 0.65 | #ffffff
===
porcelain
pf | M11 28.5L10.5 14.5C10.5 10 13.8 7.2 18 7.2C22.2 7.2 25.5 10 25.5 14.5L25 28.5H11Z | #f5ebdc | #d4af37 | sw=1.4
ps | M13 11L17 16L15 21L21 26 | #7c3aed | 1.4 | lj=round
r | 13.2 15.2 3.2 1.8 0.5 | #4c1d95
r | 19.6 15.2 3.2 1.8 0.5 | #4c1d95
===
wraith_knight
pf | M8 26.5L12 13L18 7.5L24 13L28 26.5H8Z | #1e1b4b | #818cf8 | sw=1.3
ps | M12 12L9 6.5M24 12L27 6.5 | #38bdf8 | 2
c | 15 16.5 1.7 | #38bdf8
c | 21 16.5 1.7 | #38bdf8
ps | M11 22.5H25 | #c084fc | 1.8
===
dreadnought
e | 18 16 11.5 7.2 | #991b1b | #fbbf24 | sw=1.5
l | 8 16 28 16 | #fbbf24
pf | M12 22.5H24L22 27.5H14L12 22.5Z | #1e293b | #f59e0b | sw=1.1
c | 13.5 13.5 1.5 | #fef08a
c | 18 13.5 1.5 | #fef08a
c | 22.5 13.5 1.5 | #fef08a
===
boss
pf | M10.5 11.2L12.8 5.8L16 9.5L18 4.8L20 9.5L23.2 5.8L25.5 11.2H10.5Z | #fde047 | #f59e0b | sw=1
pf | M9.8 29.2L12 13H24L26.2 29.2L21 26L18 29.6L15 26L9.8 29.2Z | #e11d48 | #fbbf24 | sw=1.3
c | 18 16.4 5 | #fef08a
r | 14.5 15.2 2.8 1.8 | #be123c
r | 18.7 15.2 2.8 1.8 | #be123c
`

const LOCKED_GHOST_SHAPES = svg`
  r | 2 2 32 32 8 | #0b1120 | #334155 | sw=1.5
  pf | M11 26V16C11 11.5 14 8.5 18 8.5C22 8.5 25 11.5 25 16V26L22 23.5L18 26.5L14 23.5L11 26Z | #1e293b | #475569
  c | 15.5 15.5 1.4 | #64748b
  c | 20.5 15.5 1.4 | #64748b
`

export function GhostPortraitIcon({
  type,
  locked = false,
  size = 32,
}: {
  type: GhostType
  locked?: boolean
  size?: number
}) {
  const aura = AURA_MAP[type]
  const shapes = locked
    ? LOCKED_GHOST_SHAPES
    : [
        ...svg`r | 2 2 32 32 8 | #0a1020 | ${aura} | so=0.55 sw=1.4\nc | 18 18 11 | ${aura} | - | fo=0.18`,
        ...GHOST_SHAPES[type],
      ]
  return <BoxIcon size={size} vb="0 0 36 36" shapes={shapes} />
}
