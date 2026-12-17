import { useId } from 'react'
import { IconSvg, type SvgShape } from '../../../shared/ui/svgParts.tsx'
import { formatNumber } from '../../../shared/utils/format.ts'
import type { TowerType } from '../../types.ts'
import { GhostCoinIcon } from '../icons/HudActionIcons.tsx'
import { parseSvgText, RadGrad } from '../icons/svgHelpers.tsx'
import { TowerArtIcon } from '../icons/TowerIcons.tsx'

interface BackdropSpec {
  readonly cy: string
  readonly stops: readonly [readonly [string, string, number], readonly [string, string, number]]
  readonly shapes: readonly SvgShape[]
}

const BACKDROP_SPEC = `fire | 32% | 0%,#c45c20,0.62;65%,#3b1609,0.38
ps | M12 72C18 52 28 46 24 24M68 72C62 50 54 44 58 22 | #e8a664 | 1.4 | so=0.24 lc=butt
c | 18 18 1.7 | #f3df9b | - | fo=0.55
c | 64 24 1.4 | #d97736 | - | fo=0.6
===
ice | 32% | 0%,#356894,0.62;65%,#112438,0.38
c | 40 34 24 | - | #b8d9ef | so=0.22 sw=1.1 da=4_3
ps | M40 6V62M12 34H68M20 14L60 54M60 14L20 54 | #b8d9ef | 1.1 | so=0.22 lc=butt
===
zap | 30% | 0%,#6a3e91,0.65;65%,#26133b,0.38
ps | M8 22L22 14L17 28L30 20 | #9ce5d1 | 1.4 | so=0.3 lj=round
ps | M72 24L58 16L63 30L50 22 | #d5b8eb | 1.4 | so=0.3 lj=round
c | 40 34 21 | - | #b38cd4 | so=0.22 sw=1
===
sniper | 32% | 0%,#64748b,0.58;65%,#1e293b,0.38
c | 40 32 22 | - | #e2e8f0 | so=0.24 sw=1.1 da=5_3
ps | M40 4V60M12 32H68 | #e2e8f0 | 1.1 | so=0.24 lc=butt
===
alch | 34% | 0%,#10b981,0.58;65%,#064e3b,0.38
c | 24 24 5 | - | #a7f3d0 | so=0.26 sw=1
c | 58 20 3.5 | - | #bef264 | so=0.28 sw=1
c | 52 42 6 | - | #6ee7b7 | so=0.2 sw=1
===
sun | 32% | 0%,#b88424,0.62;62%,#2e1938,0.42
ps | M40 4V64M10 34H70M18 12L62 56M62 12L18 56 | #f0d78c | 1.2 | so=0.26 lc=butt
c | 40 34 18 | - | #6ee7b7 | so=0.24 sw=1 da=3_3`

const BACKDROPS = Object.fromEntries(
  BACKDROP_SPEC.split('\n===\n').map((block) => {
    const nl = block.indexOf('\n')
    const [k, cy, rawStops] = block.slice(0, nl).split(' | ')
    const stops = rawStops.split(';').map((s) => {
      const [o, c, op] = s.split(',')
      return [o, c, Number(op)] as const
    })
    return [
      k,
      { cy, stops: [stops[0], stops[1]] as const, shapes: parseSvgText(block.slice(nl + 1)) },
    ]
  }),
) as Record<TowerType, BackdropSpec>

function TowerCardBackdropSvg({ type }: { type: TowerType }) {
  const gradId = useId()
  const spec = BACKDROPS[type]
  return (
    <svg
      viewBox="0 0 80 80"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-70"
    >
      <defs>
        <RadGrad
          id={gradId}
          pos={['50%', spec.cy, '72%']}
          stops={[spec.stops[0], spec.stops[1], ['100%', '#120e17', 0]]}
        />
      </defs>
      <IconSvg
        viewBox="0 0 80 80"
        size={80}
        shapes={[['r', 0, 0, 80, 80, undefined, { fill: `url(#${gradId})` }], ...spec.shapes]}
      />
    </svg>
  )
}

export function IllustratedTowerCard({
  type,
  label,
  cost,
  hotkey,
  title,
  accentColor,
  canAfford,
  selected = false,
  highlighted = false,
  showHotkey = true,
  disabled = false,
  onClick,
  'data-onboarding-target': onboardingTarget,
}: {
  type: TowerType
  label: string
  cost: number
  hotkey?: string
  title?: string
  accentColor: string
  canAfford: boolean
  selected?: boolean
  highlighted?: boolean
  showHotkey?: boolean
  disabled?: boolean
  onClick: () => void
  'data-onboarding-target'?: string
}) {
  let ringClass = ''
  if (selected) {
    ringClass = 'ring-2 ring-[#f5e4b3] brightness-110'
  } else if (highlighted) {
    ringClass = 'ring-2 ring-[#d4af37] ss-coach-glow'
  }
  let resolvedTitle = title ?? `${label} tower (${formatNumber(cost)} Ghost Coins)`
  if (!title && (disabled || !canAfford)) {
    resolvedTitle += ` — Need ${formatNumber(cost)} Ghost Coins to build`
  } else if (disabled && !canAfford && !resolvedTitle.includes('Need')) {
    resolvedTitle += ' — Not enough Ghost Coins'
  } else if (disabled && !resolvedTitle.includes('Unavailable')) {
    resolvedTitle += ' — Unavailable'
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      data-onboarding-target={onboardingTarget}
      title={resolvedTitle}
      aria-label={resolvedTitle}
      className={`ss-tower-card ss-ui ${disabled || !canAfford ? 'cursor-not-allowed' : 'cursor-pointer'} disabled:cursor-not-allowed relative overflow-hidden shrink-0 h-[62px] sm:h-[68px] md:h-[76px] [@media(max-height:450px)]:h-[56px] w-[56px] sm:w-[70px] md:w-[78px] [@media(max-height:450px)]:w-[58px] px-[3px] py-[3px] rounded-[9px] border-2 font-bold text-[10px] sm:text-[11px] md:text-xs flex flex-col items-center justify-between touch-manipulation ${ringClass} ${canAfford ? '' : 'opacity-72 saturate-[0.45]'}`}
      style={{
        borderColor: selected ? '#fef08a' : '#b8903c',
        backgroundColor: '#130e19',
        boxShadow: selected
          ? 'inset 0 1.5px 0 rgba(255,248,225,0.62), inset 0 0 14px rgba(245,228,179,0.26), 0 3px 0 #452b07, 0 0 16px rgba(212,175,55,0.48)'
          : `inset 0 1.5px 0 rgba(243,231,202,0.22), inset 0 -2px 6px rgba(0,0,0,0.75), 0 3px 0 #07050b, 0 6px 14px rgba(0,0,0,0.6), 0 0 0 1px ${accentColor}33`,
      }}
    >
      <TowerCardBackdropSvg type={type} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[2px] rounded-[7px] border border-[#e8cf8a]/25 z-10"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 left-1 w-1 h-1 rounded-full bg-[#e8cf8a]/75 z-10"
      />
      {showHotkey && hotkey ? (
        <span className="absolute top-1 right-1 z-20 px-1 py-[1px] rounded-[4px] bg-[#09070d]/85 border border-[#c9a24b]/45 text-[8px] md:text-[10px] text-[#f0dba3] font-bold leading-none shadow">
          {hotkey}
        </span>
      ) : null}
      <div className="relative z-10 flex items-center justify-center w-[22px] h-[22px] sm:w-[26px] sm:h-[26px] [@media(max-height:450px)]:w-[19px] [@media(max-height:450px)]:h-[19px] drop-shadow-[0_3px_6px_rgba(0,0,0,0.85)] [&>svg]:w-full [&>svg]:h-full">
        <TowerArtIcon type={type} size={26} />
      </div>
      <span className="relative z-10 text-[10px] sm:text-[11px] md:text-xs font-bold text-[#fff9ec] leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.98)] whitespace-nowrap">
        {label}
      </span>
      <span
        className={`relative z-10 w-full h-[16px] md:h-[20px] px-0.5 sm:px-1 rounded-[5px] bg-gradient-to-b from-[#3b290f] to-[#1a1106] border border-[#c9a24b]/65 inline-flex items-center justify-center gap-0.5 text-[10px] md:text-xs font-extrabold leading-none tabular-nums ${canAfford ? 'text-[#fef08a]' : 'text-[#fda4af]'}`}
        style={{ boxShadow: 'inset 0 1px 0 rgba(255,244,206,0.24)' }}
      >
        <GhostCoinIcon size={9} />
        <span>{formatNumber(cost)}</span>
      </span>
    </button>
  )
}
