import { type ReactNode, useId } from 'react'
import { formatNumber } from '../../../shared/utils/format.ts'
import { THEME } from '../../config/theme.ts'
import type { TowerType } from '../../types.ts'
import { GhostCoinIcon } from '../icons/HudActionIcons.tsx'
import { TowerArtIcon } from '../icons/TowerIcons.tsx'

const TOWER_BACKDROPS: Record<TowerType, (gradId: string) => ReactNode> = {
  fire: (gradId) => (
    <>
      <defs>
        <radialGradient id={gradId} cx="50%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#c45c20" stopOpacity="0.62" />
          <stop offset="65%" stopColor="#3b1609" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="80" height="80" fill={`url(#${gradId})`} />
      <path
        d="M12 72C18 52 28 46 24 24M68 72C62 50 54 44 58 22"
        stroke="#e8a664"
        strokeOpacity="0.24"
        strokeWidth="1.4"
        fill="none"
      />
      <circle cx="18" cy="18" r="1.7" fill="#f3df9b" fillOpacity="0.55" />
      <circle cx="64" cy="24" r="1.4" fill="#d97736" fillOpacity="0.6" />
    </>
  ),
  ice: (gradId) => (
    <>
      <defs>
        <radialGradient id={gradId} cx="50%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#356894" stopOpacity="0.62" />
          <stop offset="65%" stopColor="#112438" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="80" height="80" fill={`url(#${gradId})`} />
      <g stroke="#b8d9ef" strokeOpacity="0.22" strokeWidth="1.1">
        <circle cx="40" cy="34" r="24" fill="none" strokeDasharray="4 3" />
        <line x1="40" y1="6" x2="40" y2="62" />
        <line x1="12" y1="34" x2="68" y2="34" />
        <line x1="20" y1="14" x2="60" y2="54" />
        <line x1="60" y1="14" x2="20" y2="54" />
      </g>
    </>
  ),
  zap: (gradId) => (
    <>
      <defs>
        <radialGradient id={gradId} cx="50%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#6a3e91" stopOpacity="0.65" />
          <stop offset="65%" stopColor="#26133b" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="80" height="80" fill={`url(#${gradId})`} />
      <path
        d="M8 22L22 14L17 28L30 20"
        stroke="#9ce5d1"
        strokeOpacity="0.3"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M72 24L58 16L63 30L50 22"
        stroke="#d5b8eb"
        strokeOpacity="0.3"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="40"
        cy="34"
        r="21"
        stroke="#b38cd4"
        strokeOpacity="0.22"
        strokeWidth="1"
        fill="none"
      />
    </>
  ),
  sniper: (gradId) => (
    <>
      <defs>
        <radialGradient id={gradId} cx="50%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#64748b" stopOpacity="0.58" />
          <stop offset="65%" stopColor="#1e293b" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="80" height="80" fill={`url(#${gradId})`} />
      <g stroke="#e2e8f0" strokeOpacity="0.24" strokeWidth="1.1">
        <circle cx="40" cy="32" r="22" fill="none" strokeDasharray="5 3" />
        <line x1="40" y1="4" x2="40" y2="60" />
        <line x1="12" y1="32" x2="68" y2="32" />
      </g>
    </>
  ),
  alch: (gradId) => (
    <>
      <defs>
        <radialGradient id={gradId} cx="50%" cy="34%" r="72%">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.58" />
          <stop offset="65%" stopColor="#064e3b" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="80" height="80" fill={`url(#${gradId})`} />
      <circle cx="24" cy="24" r="5" stroke="#a7f3d0" strokeOpacity="0.26" fill="none" />
      <circle cx="58" cy="20" r="3.5" stroke="#bef264" strokeOpacity="0.28" fill="none" />
      <circle cx="52" cy="42" r="6" stroke="#6ee7b7" strokeOpacity="0.2" fill="none" />
    </>
  ),
  sun: (gradId) => (
    <>
      <defs>
        <radialGradient id={gradId} cx="50%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#b88424" stopOpacity="0.62" />
          <stop offset="62%" stopColor="#2e1938" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="80" height="80" fill={`url(#${gradId})`} />
      {/* 8-Way Radial Ghost-Ward Compass Rays */}
      <g stroke="#f0d78c" strokeOpacity="0.26" strokeWidth="1.2">
        <line x1="40" y1="34" x2="40" y2="4" />
        <line x1="40" y1="34" x2="40" y2="64" />
        <line x1="40" y1="34" x2="10" y2="34" />
        <line x1="40" y1="34" x2="70" y2="34" />
        <line x1="40" y1="34" x2="18" y2="12" />
        <line x1="40" y1="34" x2="62" y2="12" />
        <line x1="40" y1="34" x2="18" y2="56" />
        <line x1="40" y1="34" x2="62" y2="56" />
      </g>
      <circle
        cx="40"
        cy="34"
        r="18"
        stroke="#6ee7b7"
        strokeOpacity="0.24"
        strokeWidth="1"
        strokeDasharray="3 3"
        fill="none"
      />
    </>
  ),
}

/** Custom Illustrated Paranormal Victorian Tarot Backdrop Artwork behind each Tower Card! */
function TowerCardBackdropSvg({ type }: { type: TowerType }) {
  const gradId = useId()
  return (
    <svg
      viewBox="0 0 80 80"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-70"
    >
      {TOWER_BACKDROPS[type](gradId)}
    </svg>
  )
}

/** Collectible Victorian Tarot-Plaque Tower Card (bottom tactical dock & open-tile build tray). */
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
}) {
  let ringClass = ''
  if (selected) {
    ringClass = 'ring-2 ring-[#f5e4b3] brightness-110'
  } else if (highlighted) {
    ringClass = 'ring-2 ring-[#d4af37] animate-pulse'
  }

  let resolvedTitle = title ?? `${label} tower (${formatNumber(cost)} Ghost Coins)`
  if (!title && (disabled || !canAfford)) {
    resolvedTitle = `${resolvedTitle} — Need ${formatNumber(cost)} Ghost Coins to build`
  } else if (disabled && !canAfford && !resolvedTitle.includes('Need')) {
    resolvedTitle = `${resolvedTitle} — Not enough Ghost Coins`
  } else if (disabled && !resolvedTitle.includes('Unavailable')) {
    resolvedTitle = `${resolvedTitle} — Unavailable`
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={resolvedTitle}
      aria-label={resolvedTitle}
      className={`ss-tower-card ${
        disabled || !canAfford ? 'cursor-not-allowed' : 'cursor-pointer'
      } disabled:cursor-not-allowed relative overflow-hidden shrink-0 h-[62px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] w-[56px] sm:w-[70px] [@media(max-height:450px)]:w-[58px] px-[3px] py-[3px] rounded-[9px] border-2 font-bold text-[10px] sm:text-[11px] flex flex-col items-center justify-between touch-manipulation ${ringClass} ${
        canAfford ? '' : 'opacity-72 saturate-[0.45]'
      }`}
      style={{
        fontFamily: THEME.uiFont,
        borderColor: selected ? '#fef08a' : '#b8903c',
        backgroundColor: '#130e19',
        boxShadow: selected
          ? 'inset 0 1.5px 0 rgba(255,248,225,0.62), inset 0 0 14px rgba(245,228,179,0.26), 0 3px 0 #452b07, 0 0 16px rgba(212,175,55,0.48)'
          : `inset 0 1.5px 0 rgba(243,231,202,0.22), inset 0 -2px 6px rgba(0,0,0,0.75), 0 3px 0 #07050b, 0 6px 14px rgba(0,0,0,0.6), 0 0 0 1px ${accentColor}33`,
      }}
    >
      <TowerCardBackdropSvg type={type} />

      {/* Engraved Victorian Inner Tarot Border + Top Brass Pin */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[2px] rounded-[7px] border border-[#e8cf8a]/25 z-10"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 left-1 w-1 h-1 rounded-full bg-[#e8cf8a]/75 z-10"
      />

      {showHotkey && hotkey ? (
        <span className="absolute top-1 right-1 z-20 px-1 py-[1px] rounded-[4px] bg-[#09070d]/85 border border-[#c9a24b]/45 text-[8px] text-[#f0dba3] font-bold leading-none shadow">
          {hotkey}
        </span>
      ) : null}

      <div className="relative z-10 flex items-center justify-center w-[22px] h-[22px] sm:w-[26px] sm:h-[26px] [@media(max-height:450px)]:w-[19px] [@media(max-height:450px)]:h-[19px] drop-shadow-[0_3px_6px_rgba(0,0,0,0.85)] [&>svg]:w-full [&>svg]:h-full">
        <TowerArtIcon type={type} size={26} />
      </div>

      <span className="relative z-10 text-[10px] sm:text-[11px] font-bold text-[#fff9ec] leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.98)] whitespace-nowrap">
        {label}
      </span>

      {/* Sculpted Beveled Antique-Brass Coin Ribbon */}
      <span
        className={`relative z-10 w-full h-[16px] px-0.5 sm:px-1 rounded-[5px] bg-gradient-to-b from-[#3b290f] to-[#1a1106] border border-[#c9a24b]/65 inline-flex items-center justify-center gap-0.5 text-[10px] font-extrabold leading-none tabular-nums ${
          canAfford ? 'text-[#fef08a]' : 'text-[#fda4af]'
        }`}
        style={{ boxShadow: 'inset 0 1px 0 rgba(255,244,206,0.24)' }}
      >
        <GhostCoinIcon size={9} />
        <span>{formatNumber(cost)}</span>
      </span>
    </button>
  )
}
