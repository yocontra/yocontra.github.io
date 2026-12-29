import { useId } from 'react'
import { formatCompactNumber, formatNumber } from '../../../shared/utils/format.ts'
import type { GhostType } from '../../types.ts'
import { OrnamentalCorners } from '../icons/CrestIcons.tsx'
import { GhostPortraitIcon } from '../icons/GhostIcons.tsx'
import { HouseHeartIcon } from '../icons/HudActionIcons.tsx'
import { VICTORIAN_DAMASK_URI } from './Styles.ts'

export function ManorHealthGauge({ hp, maxHp }: { hp: number; maxHp: number }) {
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)))
  const isLow = ratio <= 0.35
  let fillGrad = 'linear-gradient(90deg, #7a1428 0%, #d45d72 100%)'
  if (ratio > 0.55) {
    fillGrad = 'linear-gradient(90deg, #1d6e5c 0%, #52bfa4 100%)'
  } else if (ratio > 0.35) {
    fillGrad = 'linear-gradient(90deg, #996515 0%, #e0b956 100%)'
  }
  return (
    <div
      title={`House Health: ${formatNumber(hp)} of ${formatNumber(maxHp)} remaining`}
      className={`ss-chip inline-flex items-center gap-1 sm:gap-1.5 h-[34px] md:h-[38px] min-w-[78px] sm:min-w-[98px] md:min-w-[108px] shrink-0 px-2 rounded-[8px] border tabular-nums ${isLow ? 'bg-[#300b14]/90 border-[#d45d72]/75 animate-pulse' : 'ss-chip-bg border-[#c9a24b]/45'}`}
    >
      <HouseHeartIcon size={14} />
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-[3px]">
        <div className="ss-ui flex items-center justify-center text-[10.5px] sm:text-[11.5px] md:text-[13px] font-bold leading-none text-[#fff6e0] whitespace-nowrap">
          <span>{formatCompactNumber(hp)}</span>
          <span className="text-[#d6c8a8]">/{formatCompactNumber(maxHp)}</span>
        </div>
        <div className="w-full h-[5px] rounded-[3px] bg-[#07050a] border border-[#c9a24b]/30 overflow-hidden">
          <div
            className="h-full transition-all duration-300"
            style={{ width: `${Math.max(4, ratio * 100)}%`, background: fillGrad }}
          />
        </div>
      </div>
    </div>
  )
}

export function TowerStatGauge({
  label,
  valueText,
  ratio,
  color,
}: {
  label: string
  valueText: string
  ratio: number
  color: string
}) {
  return (
    <div
      title={`${label}: ${valueText}`}
      className="flex flex-col justify-center w-[68px] md:w-[78px] shrink-0 gap-[3px]"
    >
      <div className="ss-ui flex items-center justify-between text-[10px] md:text-xs font-bold leading-none">
        <span className="text-[#d4c4a2]">{label}</span>
        <span className="text-[#fff8e6] tabular-nums">{valueText}</span>
      </div>
      <div className="w-full h-1 rounded-[2px] bg-[#07050b] border border-[#c9a24b]/28 overflow-hidden">
        <div
          className="h-full"
          style={{ width: `${Math.max(8, Math.min(100, ratio * 100))}%`, backgroundColor: color }}
        />
      </div>
    </div>
  )
}

function RibbonSwallowtailWing({
  gradId,
  fillTop,
  fillBot,
  rim,
  flipped = false,
}: {
  gradId: string
  fillTop: string
  fillBot: string
  rim: string
  flipped?: boolean
}) {
  return (
    <svg
      viewBox="0 0 28 76"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`w-5 sm:w-7 shrink-0 overflow-visible ${flipped ? '-ml-px -scale-x-100' : '-mr-px'}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillTop} />
          <stop offset="100%" stopColor={fillBot} />
        </linearGradient>
      </defs>
      <path d="M28 1H2L22 38L2 75H28Z" fill={`url(#${gradId})`} />
      <path
        d="M28 1H2L22 38L2 75H28"
        fill="none"
        stroke={rim}
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
      <path
        d="M28 6H8L25 38L8 70H28"
        fill="none"
        stroke={rim}
        strokeOpacity="0.42"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function GothicWaveRibbonBanner({
  title,
  subtitle,
  isBoss,
  bossType,
}: {
  title: string
  subtitle: string
  isBoss: boolean
  bossType?: 'boss' | 'ship' | 'dreadnought'
}) {
  const [leftGradId, rightGradId] = [useId(), useId()]
  const rim = isBoss ? '#d46a7a' : '#d4af37'
  const [fillTop, fillBot] = isBoss
    ? ['rgba(74, 13, 29, 0.97)', 'rgba(33, 5, 12, 0.97)']
    : ['rgba(36, 26, 46, 0.97)', 'rgba(16, 12, 23, 0.97)']
  return (
    <div
      data-testid="round-banner"
      className="pointer-events-none relative inline-flex items-stretch justify-center max-w-full drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)]"
    >
      <RibbonSwallowtailWing gradId={leftGradId} fillTop={fillTop} fillBot={fillBot} rim={rim} />
      <div
        data-testid="round-banner-plaque"
        className="relative z-10 flex items-center justify-center gap-3 min-w-[230px] sm:min-w-[320px] max-w-[min(calc(94vw-44px),600px)] px-6 sm:px-9 py-3.5 sm:py-4 [@media(max-height:450px)]:py-2.5 border-y-2"
        style={{
          borderColor: rim,
          backgroundImage: `linear-gradient(180deg, ${fillTop} 0%, ${fillBot} 100%)`,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 inset-y-[5px] border-y opacity-[0.42]"
          style={{ borderColor: rim }}
        />
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 -top-[9px] -translate-x-1/2 w-4 h-4"
        >
          <polygon points="8,1 15,8 8,15 1,8" fill={rim} />
        </svg>
        {bossType ? (
          <div className="relative z-10 shrink-0">
            <GhostPortraitIcon type={bossType} size={32} />
          </div>
        ) : null}
        <div className="relative z-10 text-center flex flex-col items-center min-w-0">
          <div
            className={`ss-disp text-base sm:text-2xl [@media(max-height:450px)]:text-base font-black tracking-[0.08em] leading-tight text-center drop-shadow ${isBoss ? 'bg-gradient-to-b from-[#fdf2d0] to-[#e0798b] bg-clip-text text-transparent' : 'bg-gradient-to-b from-[#fdf5dc] to-[#d4af37] bg-clip-text text-transparent'}`}
          >
            {title}
          </div>
          <div
            className={`ss-ui text-[11px] sm:text-xs md:text-[13px] font-bold tracking-[0.06em] uppercase mt-1 leading-snug text-center break-words ${isBoss ? 'text-[#ffd6de]' : 'text-[#a7f3e0]'}`}
          >
            {subtitle}
          </div>
        </div>
      </div>
      <RibbonSwallowtailWing
        gradId={rightGradId}
        fillTop={fillTop}
        fillBot={fillBot}
        rim={rim}
        flipped
      />
    </div>
  )
}

export function SovereignBossBar({
  label,
  hp,
  maxHp,
  iconType,
}: {
  label: string
  hp: number
  maxHp: number
  iconType: GhostType
}) {
  const pct = Math.max(2, Math.min(100, (hp / Math.max(1, maxHp)) * 100))
  return (
    <div
      className="relative px-3 py-2 rounded-xl border-2 border-[#c9546b]/75 flex items-center gap-2.5 tabular-nums"
      style={{
        backgroundImage: `${VICTORIAN_DAMASK_URI}, linear-gradient(180deg, rgba(56, 12, 24, 0.96) 0%, rgba(22, 6, 12, 0.98) 100%)`,
        boxShadow: 'inset 0 1px 0 rgba(235, 177, 188, 0.34), 0 12px 30px rgba(143, 34, 56, 0.45)',
      }}
    >
      <OrnamentalCorners color="#d4af37" />
      <div className="relative z-10 shrink-0">
        <GhostPortraitIcon type={iconType} size={32} />
      </div>
      <div className="relative z-10 flex-1 min-w-0 flex flex-col justify-center">
        <div className="ss-ui flex items-center justify-between gap-2 text-[11px] md:text-[13px] font-bold tracking-[0.03em] leading-none">
          <span className="text-[#fff2f5] uppercase whitespace-nowrap drop-shadow">{label}</span>
          <span className="text-[#fef08a] shrink-0 tabular-nums">
            {formatNumber(hp)}/{formatNumber(maxHp)}
          </span>
        </div>
        <div className="relative w-full h-2.5 rounded-[4px] bg-[#090407] mt-1 overflow-hidden border border-[#c9a24b]/45 shadow-inner">
          <div
            className="h-full transition-all duration-200 relative"
            style={{
              width: `${pct}%`,
              background: 'linear-gradient(90deg, #6e0f24 0%, #b82d47 62%, #d4af37 100%)',
            }}
          >
            <div className="absolute inset-x-0 top-0 h-[38%] bg-[#fff8e1]/25" />
          </div>
          <div className="pointer-events-none absolute inset-0 flex justify-evenly">
            {[1, 2, 3].map((k) => (
              <span key={k} className="w-px h-full bg-black/55" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
