import { useId } from 'react'
import { formatNumber } from '../../../shared/utils/format.ts'
import { THEME } from '../../config/theme.ts'
import type { GhostType } from '../../types.ts'
import { OrnamentalCorners } from '../icons/CrestIcons.tsx'
import { GhostPortraitIcon } from '../icons/GhostIcons.tsx'
import { HouseHeartIcon } from '../icons/HudActionIcons.tsx'
import { VICTORIAN_CHIP_STYLE, VICTORIAN_DAMASK_URI } from './Styles.ts'

/** Custom Sculpted Victorian Apothecary Health Vial Gauge for Top HUD Bar. */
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
      title={`Sanctuary Health: ${formatNumber(hp)} of ${formatNumber(maxHp)} remaining`}
      className={`ss-chip inline-flex items-center gap-1 sm:gap-1.5 h-[34px] min-w-[78px] sm:min-w-[98px] shrink-0 px-2 rounded-[8px] border tabular-nums ${
        isLow ? 'bg-[#300b14]/90 border-[#d45d72]/75 animate-pulse' : 'border-[#c9a24b]/45'
      }`}
      style={isLow ? undefined : VICTORIAN_CHIP_STYLE}
    >
      <HouseHeartIcon size={14} />
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-[3px]">
        <div
          className="flex items-center justify-center text-[10.5px] sm:text-[11.5px] font-bold leading-none text-[#fff6e0] whitespace-nowrap"
          style={{ fontFamily: THEME.uiFont }}
        >
          <span>{formatNumber(hp)}</span>
          <span className="text-[#d6c8a8]">/{formatNumber(maxHp)}</span>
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

/** Sculpted Victorian Brass Stat Gauge Bar for the Tower Inspector Panel. */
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
  const pct = Math.max(8, Math.min(100, ratio * 100))
  return (
    <div
      title={`${label}: ${valueText}`}
      className="flex flex-col justify-center w-[68px] shrink-0 gap-[3px]"
    >
      <div
        className="flex items-center justify-between text-[10px] font-bold leading-none"
        style={{ fontFamily: THEME.uiFont }}
      >
        <span className="text-[#d4c4a2]">{label}</span>
        <span className="text-[#fff8e6] tabular-nums">{valueText}</span>
      </div>
      <div className="w-full h-1 rounded-[2px] bg-[#07050b] border border-[#c9a24b]/28 overflow-hidden">
        <div className="h-full" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}

/** Custom Illustrated Swallowtail Victorian Mourning/Brass War-Banner for Round Launches! */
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
  const bannerFillId = useId()
  const rim = isBoss ? '#d46a7a' : '#d4af37'
  const fillTop = isBoss ? '#4a0d1d' : '#241a2e'
  const fillBot = isBoss ? '#21050c' : '#100c17'

  return (
    <div className="pointer-events-none relative flex items-center justify-center max-w-[92vw] px-6 sm:px-8 py-2 [@media(max-height:450px)]:py-1.5 drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)]">
      <svg
        viewBox="0 0 340 76"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id={bannerFillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fillTop} stopOpacity="0.97" />
            <stop offset="100%" stopColor={fillBot} stopOpacity="0.97" />
          </linearGradient>
        </defs>
        <path
          d="M4 12L26 38L4 64H336L314 38L336 12H4Z"
          fill={`url(#${bannerFillId})`}
          stroke={rim}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M17 18L33 38L17 58H323L307 38L323 18H17Z"
          fill="none"
          stroke={rim}
          strokeOpacity="0.42"
          strokeWidth="1"
        />
        <polygon points="170,3 177,12 170,21 163,12" fill={rim} />
      </svg>

      <div className="relative z-10 flex items-center gap-2.5 sm:gap-3 px-1.5 sm:px-2">
        {bossType ? <GhostPortraitIcon type={bossType} size={32} /> : null}
        <div className="text-center flex flex-col items-center min-w-0">
          <div
            className={`text-base sm:text-2xl [@media(max-height:450px)]:text-base font-black tracking-[0.08em] leading-none drop-shadow ${
              isBoss
                ? 'bg-gradient-to-b from-[#fdf2d0] to-[#e0798b] bg-clip-text text-transparent'
                : 'bg-gradient-to-b from-[#fdf5dc] to-[#d4af37] bg-clip-text text-transparent'
            }`}
            style={{ fontFamily: THEME.displayFont }}
          >
            {title}
          </div>
          <div
            className={`text-[10px] sm:text-[11px] font-bold tracking-[0.08em] uppercase mt-0.5 sm:mt-1 leading-tight text-center max-w-[80vw] ${
              isBoss ? 'text-[#ffd6de]' : 'text-[#a7f3e0]'
            }`}
            style={{ fontFamily: THEME.uiFont }}
          >
            {subtitle}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Custom Sculpted Wrought-Iron & Sealing-Wax Burgundy Sovereign Boss Plaque. */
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
        <div
          className="flex items-center justify-between gap-2 text-[11px] font-bold tracking-[0.03em] leading-none"
          style={{ fontFamily: THEME.uiFont }}
        >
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
            <span className="w-px h-full bg-black/55" />
            <span className="w-px h-full bg-black/55" />
            <span className="w-px h-full bg-black/55" />
          </div>
        </div>
      </div>
    </div>
  )
}
