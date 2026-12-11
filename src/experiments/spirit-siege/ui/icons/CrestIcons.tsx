import { type ReactNode, useId } from 'react'
import { IconSvg, type SvgShape } from '../../../shared/ui/svgParts.tsx'
import { BoxIcon, RadGrad, svg } from './svgHelpers.tsx'

const CORNERS = [
  'top-1.5 left-1.5',
  'top-1.5 right-1.5 -scale-x-100',
  'bottom-1.5 left-1.5 -scale-y-100',
  'bottom-1.5 right-1.5 -scale-x-100 -scale-y-100',
] as const

export function OrnamentalCorners({ color = '#fbbf24' }: { color?: string }) {
  const shapes = svg`
    ps | M2 16V6C2 3.8 3.8 2 6 2H16 | ${color} | 1.6
    ps | M5.5 11.5V6.5C5.5 5.9 5.9 5.5 6.5 5.5H11.5 | ${color} | 1.1 | so=0.55
    c | 5.5 5.5 1.4 | ${color}
  `
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      aria-hidden="true"
    >
      {CORNERS.map((p) => (
        <BoxIcon
          key={p}
          size={20}
          vb="0 0 24 24"
          className={`absolute ${p} opacity-60`}
          shapes={shapes}
        />
      ))}
    </div>
  )
}

export const BrassDivider = ({ color = '#fbbf24' }: { color?: string }) => (
  <svg
    viewBox="0 0 220 12"
    fill="none"
    aria-hidden="true"
    className="w-full max-w-[220px] h-3 shrink-0 opacity-75"
  >
    <line x1="6" y1="6" x2="94" y2="6" stroke={color} strokeOpacity="0.45" strokeWidth="1" />
    <line x1="126" y1="6" x2="214" y2="6" stroke={color} strokeOpacity="0.45" strokeWidth="1" />
    <polygon points="110,1.5 117,6 110,10.5 103,6" fill={color} fillOpacity="0.85" />
    <circle cx="96" cy="6" r="1.6" fill={color} />
    <circle cx="124" cy="6" r="1.6" fill={color} />
  </svg>
)

export function CooldownRingOverlay({
  progress,
  color = '#fbbf24',
}: {
  progress: number
  color?: string
}) {
  const [clamped, c] = [Math.max(0, Math.min(1, progress)), 2 * Math.PI * 22]
  return (
    <svg
      viewBox="0 0 52 52"
      className="pointer-events-none absolute inset-0 w-full h-full p-0.5"
      aria-hidden="true"
    >
      <circle
        cx="26"
        cy="26"
        r={22}
        fill="none"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="2.4"
      />
      <circle
        cx="26"
        cy="26"
        r={22}
        fill="none"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - clamped)}
        transform="rotate(-90 26 26)"
        style={{ transition: 'stroke-dashoffset 0.2s linear' }}
      />
    </svg>
  )
}

function GoldGrad({
  id,
  c,
  mid = '#fbbf24',
  end = '#b45309',
}: {
  id: string
  c: readonly [number, number, number, number]
  mid?: string
  end?: string
}) {
  return (
    <linearGradient id={id} x1={c[0]} y1={c[1]} x2={c[2]} y2={c[3]} gradientUnits="userSpaceOnUse">
      <stop offset="0%" stopColor="#fef9c3" />
      <stop offset="48%" stopColor={mid} />
      <stop offset="100%" stopColor={end} />
    </linearGradient>
  )
}

const Crest = ({
  size,
  cls,
  defs,
  shapes,
}: {
  size: number
  cls: string
  defs?: ReactNode
  shapes: readonly SvgShape[]
}) => (
  <IconSvg
    size={size}
    viewBox="0 0 64 64"
    className={`shrink-0 ${cls}`}
    defs={defs}
    shapes={shapes}
  />
)

export function HauntedManorCrest({ size = 56 }: { size?: number }) {
  const [skyId, goldId] = [useId(), useId()]
  return (
    <Crest
      size={size}
      cls="drop-shadow-[0_4px_14px_rgba(251,191,36,0.42)]"
      defs={
        <defs>
          <RadGrad
            id={skyId}
            pos={['50%', '34%', '60%']}
            stops="0%,#3730a3;60%,#172554;100%,#090e1c"
          />
          <GoldGrad id={goldId} c={[0, 0, 64, 64]} mid="#f59e0b" end="#92400e" />
        </defs>
      }
      shapes={svg`
        pf | M32 3.5L56.5 11.8V31.2C56.5 46 45.4 56 32 60.5C18.6 56 7.5 46 7.5 31.2V11.8L32 3.5Z | url(#${skyId}) | url(#${goldId}) | sw=2.6
        ps | M32 7.8L52.2 14.6V30.8C52.2 43.2 43 52 32 55.8C21 52 11.8 43.2 11.8 30.8V14.6L32 7.8Z | #93c5fd | 1 | so=0.4 lc=butt
        c | 19 18 1.2 | #e0f2fe
        c | 24 13 0.9 | #fef08a
        c | 47 26 1.1 | #bae6fd
        c | 41.5 20.5 7.8 | #fef08a | - | fo=0.95
        c | 44.8 18.8 6 | #1e2a5a
        pf | M17.5 45V29L24.5 22L31.5 29V45H17.5Z | #0f172a | #94a3b8 | sw=1
        pf | M23.5 22L31.5 12.5L39.5 22H23.5Z | #1e1b4b | url(#${goldId}) | sw=1.25
        pf | M29.5 45V26H45.5V45H29.5Z | #1e293b | #94a3b8 | sw=1
        pf | M28.5 26L37.5 17.5L46.5 26H28.5Z | #312e81 | url(#${goldId}) | sw=1.25
        r | 21.5 32 4.2 5.5 1 | #fde047
        r | 33.5 29.5 4.2 5.5 1 | #fde047
        r | 40 29.5 3.8 5.5 1 | #fb923c
        r | 35.2 37.5 4.6 7.5 1.2 | #78350f | #fbbf24 | sw=0.9
        pg | 32,1 35,5 32,8 29,5 | #fef08a | #b45309 | sw=0.8
      `}
    />
  )
}

export function HouseProtectedShield({ size = 56 }: { size?: number }) {
  const [shieldId, trimId] = [useId(), useId()]
  return (
    <Crest
      size={size}
      cls="drop-shadow-[0_6px_16px_rgba(52,211,153,0.45)]"
      defs={
        <defs>
          <RadGrad id={shieldId} stops="0%,#10b981;65%,#065f46;100%,#022c22" />
          <GoldGrad id={trimId} c={[8, 6, 56, 58]} />
        </defs>
      }
      shapes={svg`
        ps | M12 46C6 39 5 29 9 20M52 46C58 39 59 29 55 20 | #6ee7b7 | 2.4 | so=0.65
        pf | M32 6L52 13V31C52 44.5 43.2 53.8 32 58C20.8 53.8 12 44.5 12 31V13L32 6Z | url(#${shieldId}) | url(#${trimId}) | sw=2.5
        pf | M21 41V28L32 19L43 28V41H21Z | #064e3b | #a7f3d0 | sw=1.4 lj=round
        ps | M26 32.5L30.2 36.8L38.5 27.5 | #fef08a | 3.2 | lj=round
      `}
    />
  )
}

export function VictoryTrophyCrest({ size = 60 }: { size?: number }) {
  const goldId = useId()
  return (
    <Crest
      size={size}
      cls="drop-shadow-[0_6px_18px_rgba(251,191,36,0.5)]"
      defs={
        <defs>
          <GoldGrad id={goldId} c={[16, 10, 48, 56]} />
        </defs>
      }
      shapes={svg`
        c | 32 26 22 | #f59e0b | - | fo=0.16
        ps | M32 3V9M11 14L15 18M53 14L49 18M7 29H12M52 29H57 | #fde047 | 2 | so=0.7
        ps | M20 17H13C13 27 17 31 23 32 | url(#${goldId}) | 3
        ps | M44 17H51C51 27 47 31 41 32 | url(#${goldId}) | 3
        pf | M19 13H45V25C45 33.5 39.2 39 32 39C24.8 39 19 33.5 19 25V13Z | url(#${goldId}) | #fef9c3 | sw=1.5
        ps | M24 16V25C24 29 26 32 28.5 34 | #ffffff | 2.4 | so=0.45
        pg | 32,19 34.4,24 39.6,24.7 35.8,28.2 36.8,33.2 32,30.6 27.2,33.2 28.2,28.2 24.4,24.7 29.6,24 | #78350f | - | fo=0.55
        r | 28.5 39 7 9 | url(#${goldId})
        pf | M21 53L24 47H40L43 53H21Z | url(#${goldId}) | #fef08a
        r | 18 53 28 4.5 1.8 | #78350f | #fbbf24
      `}
    />
  )
}

export function CenturyCrownCrest({ size = 64 }: { size?: number }) {
  const [haloId, goldId] = [useId(), useId()]
  return (
    <Crest
      size={size}
      cls="drop-shadow-[0_6px_22px_rgba(250,204,21,0.62)]"
      defs={
        <defs>
          <RadGrad
            id={haloId}
            pos={['50%', '50%', '50%']}
            stops="0%,#fef08a,0.55;55%,#d4af37,0.16;100%,#d4af37,0"
          />
          <GoldGrad id={goldId} c={[10, 8, 54, 56]} />
        </defs>
      }
      shapes={svg`
        c | 32 32 30 | url(#${haloId})
        c | 32 32 24 | - | url(#${goldId}) | sw=1.6 da=4_3
        c | 32 32 20 | - | #6ee7b7 | so=0.55 sw=1.2
        ps | M32 3V9M32 55V61M3 32H9M55 32H61M11 11L15 15M49 49L53 53M53 11L49 15M15 49L11 53 | #fef08a | 1.8
        pf | M14 43L11 22L22 30L32 15L42 30L53 22L50 43H14Z | url(#${goldId}) | #fffbeb | sw=1.5 lj=round
        r | 14 43 36 6 2 | #78350f | #fef08a | sw=1.3
        pg | 32,23 36,31 32,39 28,31 | #34d399 | #ecfdf5
        c | 21 36 2.3 | #fef9c3
        c | 43 36 2.3 | #fef9c3
        c | 32 14 2.4 | #fffbeb
      `}
    />
  )
}

const DEFEAT_SHAPES = svg`
  c | 32 34 22 | #9f1239 | - | fo=0.22
  c | 32 10 4 | - | #94a3b8 | sw=2.2
  pf | M20 22L32 14L44 22H20Z | #334155 | #cbd5e1 | sw=1.4 lj=round
  pf | M22 22H42L39 46H25L22 22Z | #4c0519 | #fb7185 | sw=1.8
  pf | M32 42C28 38 29 33 32 29C35 33 36 38 32 42Z | #fb7185 | - | fo=0.75
  ps | M25 27L31 32L28 37L34 42 | #fecdd3 | 1.5 | lj=round
  r | 21 46 22 5.5 2 | #1e293b | #94a3b8 | sw=1.3
`

export const DefeatLanternCrest = ({ size = 56 }: { size?: number }) => (
  <Crest size={size} cls="drop-shadow-[0_6px_16px_rgba(244,63,94,0.4)]" shapes={DEFEAT_SHAPES} />
)
