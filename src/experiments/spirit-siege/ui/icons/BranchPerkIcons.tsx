import type { SvgShape } from '../../../shared/ui/svgParts.tsx'
import type { HomeUpgradeId, PerkId, TargetRule, TowerBranch } from '../../types.ts'
import { BoxIcon, svg, svgMap } from './svgHelpers.tsx'

const BOX = (stroke: string): SvgShape => svg`r | 1.5 1.5 29 29 7 | #0f172a | ${stroke} | sw=1.4`[0]

const BRANCH_SHAPES = svgMap<Exclude<TowerBranch, 'none'>>`big_flame
pf | M7 22L22 10L25 14.5L11 26L7 22Z | #b91c1c | #fca5a5
ps | M22 9L27 7L26 13 | #fde047 | 2 | lj=round
c | 12 24 3.5 | #7f1d1d | #fbbf24 | sw=1.4
===
coin_flame
e | 16 20 8 6.5 | #1e293b | #fbbf24 | sw=1.5
e | 16 15 6.5 2.5 | #fde047
c | 13 10 2.2 | #facc15 | #fef9c3 | sw=0.9
c | 19 8.5 2.5 | #facc15 | #fef9c3 | sw=0.9
===
deep_freeze
pg | 16,4 24,13 21,26 11,26 8,13 | #38bdf8 | #e0f2fe | fo=0.85 sw=1.4
ps | M16 7V24M10.5 14L21.5 18 | #f0f9ff | 1.3
===
weak_ice
c | 16 16 3 | #e0f2fe
pf | M16 5L19.5 13H16V5ZM27 16L19 19.5V16H27ZM16 27L12.5 19H16V27ZM5 16L13 12.5V16H5Z | #22d3ee | #bae6fd | sw=1
===
multi_zap
pf | M17 4L10 15H16L13 28L23 14H17L17 4Z | #c084fc | #f3e8ff | lj=round
ps | M6 10L9 12M23 20L26 22 | #67e8f9 | 1.8
===
boss_beam
c | 16 16 8.5 | - | #f472b6 | sw=1.8
c | 16 16 3.5 | #fbcfe8
ps | M16 4V9M16 23V28M4 16H9M23 16H28 | #f472b6 | 1.8
===
mega_blast
ps | M16 4V8M16 24V28M4 16H8M24 16H28M7.5 7.5L10.5 10.5M21.5 21.5L24.5 24.5M24.5 7.5L21.5 10.5M10.5 21.5L7.5 24.5 | #fde047 | 1.8
pg | 16,9.5 21,16 16,22.5 11,16 | #f59e0b | #fef08a | sw=1.3
c | 16 16 2.2 | #ffffff
===
team_light
ps | M7 25H25V22.5H7V25ZM10 22.5V14L16 7.5L22 14V22.5 | #fde047 | 1.5 | lc=butt lj=round
e | 16 16.5 4.2 2.6 | #fef08a | #f59e0b | sw=1
c | 16 16.5 1.4 | #1e1b4b
===
rapid_shot
ps | M6 12H18M9 16H24M6 20H20 | #e2e8f0 | 2.2
pg | 24,16 20,13 20,19 | #fde047
===
heavy_cripple
c | 16 16 8 | - | #e2e8f0 | sw=1.8
ps | M16 5V11M16 21V27M5 16H11M21 16H27 | #f87171 | 1.8
c | 16 16 2.6 | #fef08a
===
acid_melt
pf | M16 5C16 5 24 13.5 24 19C24 23.4 20.4 27 16 27C11.6 27 8 23.4 8 19C8 13.5 16 5 16 5Z | #10b981 | #a7f3d0 | sw=1.4
c | 14 19 2 | #bef264
===
war_brew
pf | M13 7H19V12L23 21C23.5 23 22 25 20 25H12C10 25 8.5 23 9 21L13 12V7Z | #a3e635 | #fef08a | sw=1.4
ps | M16 14V20M13 17H19 | #14532d | 1.8
`

const TARGET_RULE_SHAPES = svgMap<TargetRule>`first
ps | M3 9H13M9.5 5L14 9L9.5 13 | #38bdf8 | 2 | lj=round
===
last
ps | M15 9H5M8.5 5L4 9L8.5 13 | #a78bfa | 2 | lj=round
===
close
c | 9 9 6 | - | #4ade80 | sw=1.8
c | 9 9 2.2 | #4ade80
===
strong
pf | M9 2.5L14.5 5.5V10C14.5 13 12 15 9 16C6 15 3.5 13 3.5 10V5.5L9 2.5Z | #f87171 | #fecaca
`

const HOME_UPGRADE_SHAPES = svgMap<HomeUpgradeId>`porch_lamps
pf | M16 6V10M11 10H21L19.5 22H12.5L11 10Z | #fbbf24 | #fef08a | sw=1.3
r | 13 22 6 4 1 | #475569
===
sturdy_roof
pf | M5 17L16 7L27 17H23V25H9V17H5Z | #166534 | #4ade80 | sw=1.5 lj=round
ps | M16 12V20M12 16H20 | #bbf7d0 | 1.8
===
bright_windows
r | 7 7 18 18 2.5 | #fb923c | #fef08a | sw=1.5
ps | M16 7V25M7 16H25 | #1e293b | 2 | lc=butt
===
lucky_bells
pf | M10 21L12 11C12 8.5 13.8 7 16 7C18.2 7 20 8.5 20 11L22 21H10Z | #a855f7 | #f3e8ff | sw=1.4
c | 16 24 2.2 | #e9d5ff
`

const PERK_SHAPES = svgMap<PerkId>`longer_range
c | 16 16 9.5 | - | #38bdf8 | sw=1.6 da=3_2
c | 16 16 4 | #7dd3fc
===
wave_coins
c | 13 18 6 | #f59e0b | #fef08a | sw=1.4
c | 19.5 13.5 5.5 | #fbbf24 | #fef9c3 | sw=1.4
===
stronger_ice
ps | M16 5V27M5 16H27M8.5 8.5L23.5 23.5M23.5 8.5L8.5 23.5 | #67e8f9 | 2
===
hot_sparks
pf | M16 5C20 10 24 13.5 24 18.5C24 23 20.5 26.5 16 26.5C11.5 26.5 8 23 8 18.5C8 14.5 10.5 11.5 13 9C13 12 14.5 13.5 15.5 13.5C15 10.5 15.5 7.5 16 5Z | #fb923c | #fef08a
===
fast_recharge
pf | M18 5L9 17H16L14 27L23 15H16L18 5Z | #c084fc | #f5d0fe | sw=1.3 lj=round
===
house_repair
pf | M13 7H19V13H25V19H19V25H13V19H7V13H13V7Z | #4ade80 | #dcfce7 | sw=1.3
`

export const BranchArtIcon = ({ branch, size = 26 }: { branch: TowerBranch; size?: number }) => (
  <BoxIcon
    size={size}
    shapes={[BOX('#475569'), ...(branch === 'none' ? [] : BRANCH_SHAPES[branch])]}
  />
)
export const TargetRuleIcon = ({ rule, size = 13 }: { rule: TargetRule; size?: number }) => (
  <BoxIcon size={size} vb="0 0 18 18" shapes={TARGET_RULE_SHAPES[rule]} />
)
export const HomeUpgradeIcon = ({ id, size = 28 }: { id: HomeUpgradeId; size?: number }) => (
  <BoxIcon size={size} shapes={[BOX('#334155'), ...HOME_UPGRADE_SHAPES[id]]} />
)
export const PerkIcon = ({ id, size = 28 }: { id: PerkId; size?: number }) => (
  <BoxIcon size={size} shapes={[BOX('#475569'), ...PERK_SHAPES[id]]} />
)
