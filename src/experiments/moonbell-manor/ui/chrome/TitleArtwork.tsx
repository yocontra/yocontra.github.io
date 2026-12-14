import { useId } from 'react'
import { IconSvg, type SvgShape } from '../../../shared/ui/svgParts.tsx'
import { THEME } from '../../config/theme.ts'
import { CAP, c, fl, fs, JOIN, p, pg, st } from '../icons/svgHelpers.tsx'

const STATIC_TITLE_SHAPES: readonly SvgShape[] = [
  c(190, 31, 21, fl('#f6da92', { fillOpacity: 0.94 })),
  c(199, 25, 17.5, fl('#1a122c')),
  p(
    'M58 63 L77 42 L92 50 L107 31 L124 50 L147 48 L163 27 L176 42 L190 16 L204 42 L217 27 L233 48 L256 50 L273 31 L288 50 L303 42 L322 63 Z',
    fs('#130d24', '#573d7f', 1.2, JOIN),
  ),
  ['r', 160, 39, 4, 6, 1, fl('#e6b04c')],
  ['r', 216, 39, 4, 6, 1, fl('#e6b04c')],
  ['r', 105, 42, 4, 6, 1, fl('#4ad4c4')],
  ['r', 271, 42, 4, 6, 1, fl('#4ad4c4')],
  ['r', 187, 31, 6, 9, 3, fl('#fef3c7')],
  p('M34 36 C48 28, 56 44, 72 37', st('#4ad4c4', 1.4, { strokeOpacity: 0.55, ...CAP })),
  p('M346 36 C332 28, 324 44, 308 37', st('#e6b04c', 1.4, { strokeOpacity: 0.55, ...CAP })),
  pg('44,20 45.5,23.5 49,25 45.5,26.5 44,30 42.5,26.5 39,25 42.5,23.5', fl('#4ad4c4')),
  pg('336,18 337.5,21.5 341,23 337.5,24.5 336,28 334.5,24.5 331,23 334.5,21.5', fl('#f6da92')),
  c(132, 19, 1.8, fl('#f6da92')),
  c(248, 18, 1.8, fl('#89e8dc')),
  ...[19, 361].flatMap((lx): SvgShape[] => [
    ['l', lx, 60, lx, 70, st('#c89643', 1.7)],
    pg(`${lx - 6.5},73 ${lx},68 ${lx + 6.5},73`, fs('#26193a', '#e6b04c', 1.2)),
    ['r', lx - 5, 73, 10, 13, 2, fs('#d99a32', '#e6b04c', 1.3, { fillOpacity: 0.4 })],
    ['e', lx, 79.5, 2.8, 4.2, fl('#fef3c7')],
  ]),
  c(55, 66, 2.1, fl('#e6b04c')),
  c(325, 66, 2.1, fl('#e6b04c')),
  c(55, 99, 2.1, fl('#e6b04c')),
  c(325, 99, 2.1, fl('#e6b04c')),
]

const PLAQUE_TEXTS = [
  ['title', 77, '#f7e7c4', '20.5', '700', '1.4', THEME.crestFont, 'MOONBELL MANOR'],
  ['sub', 96.5, '#6ee7d8', '8.8', '600', '1.8', THEME.displayFont, 'MIDNIGHT MANOR HOSPITALITY'],
] as const

const LIN_GRADS = [
  [
    'plaque',
    '0',
    '1',
    [
      ['0%', '#2a1c42'],
      ['55%', '#19102b'],
      ['100%', '#100a1d'],
    ],
  ],
  [
    'gold',
    '1',
    '1',
    [
      ['0%', '#f6da92'],
      ['48%', '#c89643'],
      ['100%', '#855818'],
    ],
  ],
] as const

export function MoonbellCrest() {
  const uid = useId()
  const [moonGlowId, plaqueFillId, goldRimId] = [`${uid}-moon`, `${uid}-plaque`, `${uid}-gold`]
  const shapes: SvgShape[] = [
    ['e', 190, 40, 152, 38, fl(`url(#${moonGlowId})`)],
    ...STATIC_TITLE_SHAPES,
    p('M10 61 Q24 50 40 63 M370 61 Q356 50 340 63', st(`url(#${goldRimId})`, 2.1, CAP)),
    p(
      'M40 61 L51 54 L329 54 L340 61 L340 104 L329 111 L51 111 L40 104 Z',
      fs(`url(#${plaqueFillId})`, `url(#${goldRimId})`, 2.3, JOIN),
    ),
    p(
      'M47 64 L55 59 L325 59 L333 64 L333 101 L325 106 L55 106 L47 101 Z',
      st('#f6da92', 1.1, { strokeOpacity: 0.3, ...JOIN }),
    ),
  ]
  const defs = (
    <defs>
      <radialGradient id={moonGlowId} cx="50%" cy="32%" r="45%">
        <stop offset="0%" stopColor="#f6da92" stopOpacity="0.44" />
        <stop offset="50%" stopColor="#4ad4c4" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#1c1430" stopOpacity="0" />
      </radialGradient>
      {LIN_GRADS.map(([suffix, x2, y2, stops]) => (
        <linearGradient key={suffix} id={`${uid}-${suffix}`} x1="0" y1="0" x2={x2} y2={y2}>
          {stops.map(([o, col]) => (
            <stop key={o} offset={o} stopColor={col} />
          ))}
        </linearGradient>
      ))}
    </defs>
  )
  return (
    <>
      <IconSvg
        size="100%"
        viewBox="0 0 380 116"
        className="block w-full h-full"
        defs={defs}
        shapes={shapes}
      />
      <svg
        viewBox="0 0 380 116"
        className="pointer-events-none absolute inset-0 w-full h-full"
        fill="none"
        aria-hidden="true"
      >
        {PLAQUE_TEXTS.map(
          ([id, y, fill, fontSize, fontWeight, letterSpacing, fontFamily, label]) => (
            <text
              key={id}
              x="190"
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
              fill={fill}
              fontSize={fontSize}
              fontWeight={fontWeight}
              letterSpacing={letterSpacing}
              style={{ fontFamily }}
            >
              {label}
            </text>
          ),
        )}
      </svg>
    </>
  )
}

export function MoonbellTitleArtwork({
  moonPhase,
  forecast,
}: {
  moonPhase: string
  forecast: string
}) {
  return (
    <div className="[@media(max-height:450px)]:hidden relative w-full flex flex-col items-center">
      <div className="relative w-full max-w-[388px] sm:max-w-[412px] aspect-[380/116] drop-shadow-[0_10px_22px_rgba(0,0,0,0.7)]">
        <MoonbellCrest />
      </div>
      <div
        title={`Today's Moon Phase: ${moonPhase} · Forecast: ${forecast}`}
        className="mt-2 sm:mt-3 min-h-[28px] inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-3 sm:px-3.5 py-1 rounded-[9px] bg-[#140e24] border border-[#d4a24c]/55 text-[11px] sm:text-[12px] font-semibold text-[#99f6e4] shadow-[inset_0_1px_0_rgba(243,209,137,0.16)] max-w-full"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#4ad4c4] shadow-[0_0_6px_#4ad4c4] shrink-0" />
        <span className="leading-snug">{moonPhase}</span>
        <span className="text-[#e6b04c]/85 text-[9px] leading-none shrink-0">◆</span>
        <span className="leading-snug text-[#fef0c7]">{forecast}</span>
      </div>
    </div>
  )
}
