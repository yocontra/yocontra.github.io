import { IconSvg, type SvgShape } from '../../../shared/ui/svgParts.tsx'
import type { GhostArchetypeId, InnUpgradeId, KeepsakeType, RelicId, TeaType } from '../../types.ts'
import { CAP, c, fl, fs, type IconProps, JOIN, p, pg, ROUND, st, svg } from './svgHelpers.tsx'

const TEA_SHAPES: Record<TeaType, readonly SvgShape[]> = {
  amber: [
    p('M9 3.5h6v2.5H9V3.5z', fs('#b45309', '#fde68a', 1.4)),
    ['r', 6.5, 6.5, 11, 13.5, 3.2, fs('#451a03', '#fbbf24', 1.6)],
    p('M12 9.2c1.8 1.9 2.8 3.6 2.8 5.2a2.8 2.8 0 0 1-5.6 0c0-1.6 1-3.3 2.8-5.2z', fl('#f59e0b')),
    p('M12 12c.8.9 1.2 1.7 1.2 2.4a1.2 1.2 0 1 1-2.4 0c0-.7.4-1.5 1.2-2.4z', fl('#fef08a')),
  ],
  moonmint: [
    p('M10 3h4v2.5h-4V3z', fs('#a16207', '#fde68a', 1.2)),
    p(
      'M9.8 5.5h4.4v3.4l3.5 5.4a4.6 4.6 0 0 1-3.8 7.2H10.1a4.6 4.6 0 0 1-3.8-7.2l3.5-5.4V5.5z',
      fs('#0f3d3e', '#5eead4', 1.6, JOIN),
    ),
    p('M7.4 15.2h9.2a3.3 3.3 0 0 1-2.8 4.8h-3.6a3.3 3.3 0 0 1-2.8-4.8z', fl('#2dd4bf')),
    c(10.8, 14, 1.1, fl('#99f6e4')),
    c(13.8, 12.2, 0.85, fl('#99f6e4')),
  ],
  starberry: [
    p('M12 3v3.2M9 7.8l3-1.6 3 1.6', st('#fbbf24', 1.5, ROUND)),
    c(12, 14.2, 5.6, fs('#4c1027', '#fda4af', 1.6)),
    p('M6.8 14.2h10.4', st('#fbbf24', 1.5)),
    c(12, 14.2, 2.1, fl('#fb7185')),
    p('M15.8 7.2c1.2-.8 1.5-2 .6-3M8.2 7.2c-1.2-.8-1.5-2-.6-3', st('#e879f9', 1.4, CAP)),
  ],
}

const KEEPSAKE_SHAPES: Record<KeepsakeType, readonly SvgShape[]> = {
  compass: [
    c(12, 13, 7.8, fs('#451a03', '#fbbf24', 1.8)),
    c(12, 4, 1.6, st('#fbbf24', 1.5)),
    pg('12,7.5 14.3,13 12,18.5 9.7,13', fl('#f59e0b')),
    pg('12,7.5 14.3,13 12,13 9.7,13', fl('#ef4444')),
    c(12, 13, 1.2, fl('#fef3c7')),
  ],
  musicbox: [
    ['r', 4, 11, 16, 9, 2, fs('#831843', '#f9a8d4', 1.6)],
    p('M5 11l3-5h8l3 5', fs('#be185d', '#f9a8d4', 1.5, JOIN)),
    p('M11 8V4.5l4-1v3.2', st('#fde68a', 1.6, ROUND)),
    c(9.8, 8.3, 1.3, fl('#fde68a')),
    c(14, 7.2, 1.2, fl('#fde68a')),
  ],
  watch: [
    c(12, 13.2, 7.5, fs('#1e1b4b', '#fcd34d', 1.9)),
    p('M10 3.5h4M12 3.5v2', st('#fcd34d', 1.8, CAP)),
    p('M12 9.2v4l2.8 1.6', st('#fde68a', 1.8, ROUND)),
  ],
  locket: [
    p('M8.5 4.5C9.5 3 14.5 3 15.5 4.5', st('#93c5fd', 1.5, CAP)),
    c(12, 13.5, 7, fs('#1e3a8a', '#93c5fd', 1.8)),
    p('M13.5 9.2a4.4 4.4 0 1 0 3.3 6.2 3.5 3.5 0 1 1-3.3-6.2z', fl('#e0f2fe')),
  ],
}

const UPGRADE_SHAPES: Record<InnUpgradeId, readonly SvgShape[]> = {
  copperKettle: [
    p('M7 9h10l1.5 8.5a2 2 0 0 1-2 2.5h-9a2 2 0 0 1-2-2.5L7 9z', fs('#b45309', '#fde68a', 1.6)),
    p('M9 9V6.5a3 3 0 0 1 6 0V9', st('#fbbf24', 1.7)),
    p('M17.5 11.5l3-1.5', st('#fbbf24', 1.8, CAP)),
  ],
  gramophone: [
    ['r', 5, 15, 14, 5, 1.2, fs('#78350f', '#fbbf24', 1.5)],
    p('M9 15v-3.5c0-1.5 1.5-2.5 3-3l5-3.5 1.8 5.2-6.3 2', fs('#d97706', '#fef3c7', 1.5, JOIN)),
  ],
  spiritCat: [
    p('M6 10V5.5l3.5 2.5h5L18 5.5V10a6 6 0 1 1-12 0z', fs('#7c3aed', '#ddd6fe', 1.6, JOIN)),
    c(9.8, 12, 1.1, fl('#5eead4')),
    c(14.2, 12, 1.1, fl('#5eead4')),
    p('M11 14.5l1 1 1-1', st('#fda4af', 1.4, CAP)),
  ],
  chandelier: [
    p('M12 3v7M5 13h14M7 13v2.5M12 13v3M17 13v2.5', st('#fbbf24', 1.7, CAP)),
    c(7, 10.8, 1.5, fl('#fde68a')),
    c(12, 9.8, 1.5, fl('#fde68a')),
    c(17, 10.8, 1.5, fl('#fde68a')),
    pg('12,20 10.3,17.2 13.7,17.2', fl('#93c5fd')),
  ],
}

const RELIC_SHAPES: Record<RelicId, readonly SvgShape[]> = {
  hearthTongs: [
    p('M5 19.5L11.5 11.5M19 19.5L12.5 11.5', st('#fbbf24', 2, CAP)),
    p('M9 6.5c0 2.5 1.4 4.2 3 5 1.6-.8 3-2.5 3-5', st('#fde68a', 1.8, CAP)),
    c(12, 7.2, 2.7, fl('#f59e0b')),
    c(12, 7.2, 1.3, fl('#fef9c3')),
  ],
  silverClapper: [
    p(
      'M12 4.5a4.5 4.5 0 0 0-4.5 4.5v3.8L5.8 15.5h12.4l-1.7-2.7V9A4.5 4.5 0 0 0 12 4.5z',
      fs('#134e4a', '#5eead4', 1.6, JOIN),
    ),
    c(12, 18.2, 2, fs('#e2e8f0', '#99f6e4', 1.2)),
    p('M3.2 10.5c.3-2 1.2-3.6 2.6-4.8M20.8 10.5c-.3-2-1.2-3.6-2.6-4.8', st('#2dd4bf', 1.5, CAP)),
  ],
  quicksilverVelvet: [
    p(
      'M5 15.5h11.5c1.6 0 2.8-1 2.8-2.2 0-1-.7-1.8-1.9-2.1l-3.4-.8-1.5-2.6-3.2 2.2-3.1-.8-1.2 6.3z',
      fs('#1e3a8a', '#93c5fd', 1.6, JOIN),
    ),
    p('M8.5 9.2L4.2 6.5M7.2 11.4L3 10.2', st('#e0f2fe', 1.6, CAP)),
    p('M4.5 18.2h13', st('#38bdf8', 1.5, CAP)),
  ],
  soulSiphon: [
    p('M8.5 4.2C9.8 2.8 14.2 2.8 15.5 4.2', st('#fde68a', 1.5, CAP)),
    p(
      'M12 20.5c-4.2-3-6.5-5.6-6.5-8.5a4 4 0 0 1 6.5-3.1A4 4 0 0 1 18.5 12c0 2.9-2.3 5.5-6.5 8.5z',
      fs('#065f46', '#6ee7b7', 1.6, JOIN),
    ),
    c(12, 12.6, 2.2, fl('#a7f3d0')),
  ],
  gildedLedger: [
    ['r', 5.2, 3, 13.6, 16, 2.2, fs('#7f1d1d', '#fbbf24', 1.6)],
    p('M8.2 3.4v15.2', st('#fde68a', 1.4)),
    pg('13.4,7.6 14.4,9.9 16.8,10.6 14.4,11.4 13.4,13.7 12.4,11.4 10,10.6 12.4,9.9', fl('#fde68a')),
    p('M14.5 19.1v2.3l1.5-1 1.5 1v-2.3', fl('#f59e0b')),
  ],
  wardAmulet: [
    pg('12,2.8 19,8.8 16.5,19.8 7.5,19.8 5,8.8', fs('#4c1d95', '#d8b4fe', 1.6, JOIN)),
    pg('12,6 15.8,9.8 14,17.2 10,17.2 8.2,9.8', fs('#a855f7', '#f3e8ff', 1.2)),
    c(12, 11.5, 1.8, fl('#fef08a')),
  ],
}

const bg20 = (f: string, s: string, w = 1.8) => c(22, 22, 20, fs(f, s, w))
const eyePair = (dx: number, y: number, r: number, color: string): SvgShape[] => [
  c(22 - dx, y, r, fl(color)),
  c(22 + dx, y, r, fl(color)),
]

const PORTRAIT_SHAPES: Record<GhostArchetypeId, readonly SvgShape[]> = {
  gentleman: [
    bg20('#211538', '#d97706'),
    p('M12 17.5h20v2.4H12v-2.4z', fs('#120c21', '#fbbf24', 1)),
    p('M15.5 7.5l13 1-1.2 9.2h-11l-.8-10.2z', fs('#18102b', '#fbbf24', 1.1)),
    p('M16 15.5h11.5', st('#d97706', 1.6)),
    c(22, 26, 7.2, fl('#cbd5e1')),
    ...eyePair(2.7, 24.8, 1.6, '#f59e0b'),
    c(24.7, 24.8, 3, st('#fbbf24', 1.1)),
    p('M17.2 28.6c1.8-1.4 3.4-.6 4.8-.6s3-.8 4.8.6', st('#f8fafc', 2.1, CAP)),
    pg('18.5,33.5 25.5,33.5 22,38.5', fl('#9f1239')),
  ],
  countess: [
    bg20('#2e1028', '#fb7185'),
    p('M11 36c0-13 4.2-22 11-22s11 9 11 22', fs('#4c1038', '#fda4af', 1.3)),
    ...eyePair(8.5, 12, 2, '#fda4af'),
    c(22, 8.5, 2.3, fl('#fef08a')),
    ['e', 22, 25.5, 6.6, 7.6, fl('#e9d5e8')],
    p('M17.8 24.5c1-1.2 2.2-1.2 3.2 0M23 24.5c1-1.2 2.2-1.2 3.2 0', st('#e11d48', 1.8, CAP)),
    p('M19.8 29.2c1.2.8 3.2.8 4.4 0', st('#9f1239', 1.3, CAP)),
  ],
  sailor: [
    bg20('#0d2b30', '#2dd4bf'),
    c(22, 22.5, 11.5, fs('#925e25', '#fbbf24', 1.5)),
    c(22, 22.5, 6.8, fs('#0f766e', '#fde68a', 1.5)),
    p('M22 15.8v13.4M15.2 22.5h13.6', st('#d97706', 1.4)),
    ...eyePair(2.4, 21.5, 1.5, '#99f6e4'),
    c(33.5, 11.5, 2, st('#5eead4', 1.2)),
    c(10.5, 13, 1.4, st('#5eead4', 1.2)),
  ],
  bookworm: [
    bg20('#1d1138', '#a855f7'),
    p('M10.5 36.5L14 14.5L22 8.5L30 14.5L33.5 36.5', fs('#3b1d70', '#c4b5fd', 1.4, JOIN)),
    ['e', 22, 23.5, 6.6, 7.4, fl('#0c071a')],
    c(19, 23, 2.7, st('#fbbf24', 1.3)),
    c(25, 23, 2.7, st('#fbbf24', 1.3)),
    ...eyePair(3, 23, 1.2, '#e9d5ff'),
    p('M14.5 33.5l7.5 2.2 7.5-2.2v4l-7.5 2-7.5-2v-4z', fs('#e2d9c5', '#a855f7', 1.1)),
  ],
  automaton: [
    bg20('#2a190d', '#f59e0b'),
    p('M14 16.5h16v2.2H14v-2.2z', fs('#92400e', '#fde68a', 1)),
    p('M16 16.5a6 6 0 0 1 12 0', fs('#b45309', '#fde68a', 1.1)),
    ['r', 13.5, 18.5, 17, 14.5, 4.5, fs('#78350f', '#fbbf24', 1.4)],
    ['r', 16, 22.5, 12, 5, 2.5, fs('#180d06', '#fde68a', 1)],
    ...eyePair(2.8, 25, 1.6, '#fef08a'),
    ...eyePair(10.8, 25, 2, '#d97706'),
    c(22, 36.2, 2.6, st('#fbbf24', 1.4, { strokeDasharray: '2 1.5' })),
  ],
  botanist: [
    bg20('#0d2922', '#34d399'),
    ['e', 22, 17.5, 14.5, 5, fs('#0f5c4e', '#6ee7b7', 1.3)],
    p('M14.5 16.5a7.5 6.5 0 0 1 15 0', fs('#115e59', '#6ee7b7', 1.2)),
    c(28.5, 14, 2.6, fl('#fef08a')),
    c(15, 14.5, 2.1, fl('#5eead4')),
    ['e', 22, 26.5, 6.6, 7.4, fl('#cfe2d4')],
    ...eyePair(2.7, 25.8, 1.6, '#059669'),
    p('M19.5 29.8c1.4 1 3.6 1 5 0', st('#0f766e', 1.3, CAP)),
  ],
  musician: [
    bg20('#16183b', '#60a5fa'),
    p('M12 22c0-7 4-12 10-12s10 5 10 12', fl('#cbd5e1')),
    p('M11 36l4-10h14l4 10', fs('#1e1b4b', '#fbbf24', 1.2)),
    ['e', 22, 24, 6.8, 7.8, fl('#c7cde0')],
    p('M22 16.2a6.8 7.8 0 0 1 6.8 7.8 6.8 7.8 0 0 1-6.8 7.8V16.2z', fs('#f5efe0', '#d97706', 1.1)),
    c(19.2, 23.5, 1.5, fl('#60a5fa')),
    c(24.8, 23.5, 1.5, fl('#f59e0b')),
    p('M32 14.5v-5l4-1v4.8', st('#fde68a', 1.4, ROUND)),
    c(30.8, 15, 1.5, fl('#fde68a')),
  ],
  chef: [
    bg20('#32141f', '#fbbf24'),
    p(
      'M14.5 18.5c-2.5-1-3-5 0-6.5 1.2-3 4.5-4.5 7.5-4.5s6.3 1.5 7.5 4.5c3 1.5 2.5 5.5 0 6.5h-15z',
      fs('#f5efe4', '#d97706', 1.2),
    ),
    ['r', 15, 17.5, 14, 3.2, undefined, fs('#e7decb', '#9f1239', 1)],
    c(22, 27, 7.2, fl('#e8cbb6')),
    ...eyePair(2.7, 25.5, 1.5, '#d97706'),
    p('M16.5 29.2c1.8-1.5 3.6-.5 5.5-.5s3.7-1 5.5.5', st('#ffffff', 2.2, CAP)),
    pg('17.5,34 26.5,34 22,38.5', fl('#9f1239')),
  ],
  vip: [
    bg20('#1d1336', '#fbbf24', 2),
    c(22, 24, 11.5, st('#fbbf24', 2, { strokeDasharray: '3 2.5' })),
    c(22, 24, 8.2, fs('#0c0818', '#f59e0b', 1.6)),
    p('M14.5 14.5l2.5-5 5 3.5 5-3.5 2.5 5h-15z', fs('#fbbf24', '#fef3c7', 1, JOIN)),
    p('M17.5 23.5h3.2M23.3 23.5h3.2', st('#fef08a', 2, CAP)),
    ...eyePair(12, 25, 2.1, '#2dd4bf'),
  ],
}

const BELL_SHAPES: readonly SvgShape[] = [
  p(
    'M12 4a5 5 0 0 0-5 5v4.2L5.2 16a1 1 0 0 0 .8 1.5h12a1 1 0 0 0 .8-1.5L17 13.2V9a5 5 0 0 0-5-5z',
    fs('#0f766e', '#99f6e4', 1.6, JOIN),
  ),
  p('M9.8 18a2.2 2.2 0 0 0 4.4 0', st('#fde68a', 1.8, CAP)),
  p('M4 9.5a8.5 8.5 0 0 1 2-4M20 9.5a8.5 8.5 0 0 0-2-4', st('#5eead4', 1.5, CAP)),
]
const SHARD_SHAPES: readonly SvgShape[] = [
  p(
    'M14.8 3.6a8.2 8.2 0 1 0 6.1 12.2 6.4 6.4 0 1 1-6.1-12.2z',
    fs('#fbbf24', '#fef3c7', 1.3, JOIN),
  ),
  p('M17.5 6.5l.8 1.7 1.7.7-1.7.7-.8 1.7-.8-1.7-1.7-.7 1.7-.7.8-1.7z', fl('#99f6e4')),
]
const POLTERGEIST_SHAPES: readonly SvgShape[] = [
  p('M12 4a8 8 0 1 0 8 8c0-3.3-2.7-6-6-6a4 4 0 1 0 4 4', st('#e879f9', 2, CAP)),
  c(12, 12, 2, fl('#f5d0fe')),
]
const BLESS_SHAPES: readonly SvgShape[] = [
  c(12, 12, 9.2, fs('#1b1738', '#fef9c3', 1.5, { fillOpacity: 0.88 })),
  c(12, 12, 6.6, st('#93c5fd', 1, { strokeOpacity: 0.7, strokeDasharray: '2.2 2' })),
  p('M7.2 7.2l9.6 9.6M16.8 7.2l-9.6 9.6', st('#bae6fd', 1.35, CAP)),
  p(
    'M12 3.4l2.1 6.5L20.6 12l-6.5 2.1L12 20.6l-2.1-6.5L3.4 12l6.5-2.1L12 3.4z',
    fs('#fefce8', '#fde047', 1.15, JOIN),
  ),
  c(12, 12, 2.1, fl('#ffffff')),
]
const DASH_SHAPES: readonly SvgShape[] = [
  p(
    'M3.5 9.5H15.5C17.4 9.5 18.8 8.2 18.8 6.5C18.8 4.9 17.5 3.8 16 3.8C14.7 3.8 13.7 4.6 13.4 5.7M3.5 13.5H18.5C20.2 13.5 21.3 14.6 21.3 16.2C21.3 17.8 20.1 19 18.5 19C17.1 19 16 18.1 15.7 16.9M3.5 17.2H11.5',
    st('currentColor', 2, ROUND),
  ),
]
const SPARKLE_SHAPES: readonly SvgShape[] = [
  p(
    'M12 3.2L14.2 9.8L20.8 12L14.2 14.2L12 20.8L9.8 14.2L3.2 12L9.8 9.8L12 3.2Z',
    fs('currentColor', 'currentColor', 1.9, { fillOpacity: 0.22, ...JOIN }),
  ),
]
const SURGE_SHAPES: readonly SvgShape[] = [
  pg('12,2 14.8,9.2 22,12 14.8,14.8 12,22 9.2,14.8 2,12 9.2,9.2', fs('#fde047', '#f59e0b', 1.4)),
  c(12, 12, 2.2, fl('#fffbeb')),
]
const SEAL_SHAPES: readonly SvgShape[] = [
  c(12, 12, 9, fs('#065f46', '#6ee7b7', 1.8)),
  p('M8.2 12.2l2.6 2.6 5.2-5.4', st('#ecfdf5', 2.1, ROUND)),
]
const CREST_SHAPES: readonly SvgShape[] = [
  pg(
    '12,2.5 14.8,9.2 21.5,12 14.8,14.8 12,21.5 9.2,14.8 2.5,12 9.2,9.2',
    fs('#fbbf24', '#fef3c7', 1.2),
  ),
]
const STAR_PATH =
  'M12 2.8l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.7l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 2.8z'
const HEART_PATH =
  'M12 20.4l-1.4-1.3C5.4 14.5 2.5 11.8 2.5 8.4A4.9 4.9 0 0 1 7.4 3.5c1.8 0 3.5.9 4.6 2.3 1.1-1.4 2.8-2.3 4.6-2.3a4.9 4.9 0 0 1 4.9 4.9c0 3.4-2.9 6.1-8.1 10.7L12 20.4z'

export const TeaIcon = ({ type, ...x }: IconProps & { type: TeaType }) =>
  svg(TEA_SHAPES[type], 16, x)
export const KeepsakeIcon = ({ type, ...x }: IconProps & { type: KeepsakeType }) =>
  svg(KEEPSAKE_SHAPES[type], 16, x)
export const SpectralBellIcon = (x: IconProps) => svg(BELL_SHAPES, 16, x)
export const MoonShardIcon = (x: IconProps) => svg(SHARD_SHAPES, 15, x)
export const PoltergeistIcon = (x: IconProps) => svg(POLTERGEIST_SHAPES, 15, x)
export const HearthBlessIcon = (x: IconProps) => svg(BLESS_SHAPES, 16, x)
export const DashWindIcon = (x: IconProps) => svg(DASH_SHAPES, 16, x, 'block shrink-0')
export const SparkleActIcon = (x: IconProps) => svg(SPARKLE_SHAPES, 16, x, 'block shrink-0')
export const SurgeEventIcon = (x: IconProps) => svg(SURGE_SHAPES, 13, x)
export const HarmonyHeartIcon = ({ filled = true, ...x }: IconProps & { filled?: boolean }) =>
  svg([p(HEART_PATH, fs(filled ? 'currentColor' : 'none', 'currentColor', 1.8, JOIN))], 14, x)
export const StarMedallionIcon = ({ filled = true, ...x }: IconProps & { filled?: boolean }) =>
  svg(
    [p(STAR_PATH, fs(filled ? '#fbbf24' : '#1e1b4b', filled ? '#fef3c7' : '#64748b', 1.6, JOIN))],
    18,
    x,
  )
export const CheckSealIcon = (x: IconProps) => svg(SEAL_SHAPES, 15, x)
export const ContractCrestIcon = (x: IconProps) => svg(CREST_SHAPES, 14, x)
export const UpgradeIcon = ({ id, ...x }: IconProps & { id: InnUpgradeId }) =>
  svg(UPGRADE_SHAPES[id], 18, x)

export const TrophyBadgeIcon = ({
  unlocked: on,
  size = 32,
  className,
}: IconProps & { unlocked: boolean }) => (
  <IconSvg
    size={size}
    viewBox="0 0 32 32"
    className={className}
    shapes={[
      c(16, 16, 13.5, fs(on ? '#422006' : '#1b182c', on ? '#fbbf24' : '#475569', 1.8)),
      c(16, 16, 10.2, st(on ? '#fde68a' : '#334155', 1, { strokeDasharray: '2.5 2' })),
      p(
        'M11 10.5h10v3.5a5 5 0 0 1-10 0v-3.5zM16 19v3.2M12.8 22.5h6.4',
        fs(on ? '#f59e0b' : 'none', on ? '#fef08a' : '#64748b', 1.6, ROUND),
      ),
    ]}
  />
)

export function RelicCharmIcon({
  id,
  color = '#fbbf24',
  ...x
}: IconProps & { id?: RelicId; color?: string }) {
  const fb: readonly SvgShape[] = [
    pg('12,2.5 19.5,9.5 12,21.5 4.5,9.5', fs(color, color, 1.8, { fillOpacity: 0.28, ...JOIN })),
    pg('12,6.2 15.5,10 12,17.2 8.5,10', fl(color)),
  ]
  return svg(id ? RELIC_SHAPES[id] : fb, 18, x, id === 'gildedLedger' ? 'block shrink-0' : '')
}

export const GhostPortraitBadge = ({
  archetype,
  size = 42,
  className = '',
}: {
  archetype: GhostArchetypeId
  size?: number
  className?: string
}) => (
  <IconSvg
    size={size}
    viewBox="0 0 44 44"
    className={className}
    shapes={PORTRAIT_SHAPES[archetype]}
  />
)
