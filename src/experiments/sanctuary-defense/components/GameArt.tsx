import React from 'react'
import type { GhostType, TowerType } from '../types'
import {
  GhostCoinIcon,
  GhostPortraitIcon,
  HauntedManorCrest,
  HouseHeartIcon,
  OrnamentalCorners,
  TowerArtIcon,
} from './GameIcons'
import { THEME } from '../constants'
import { formatNumber } from '../utils'

/**
 * Authentic Paranormal Victorian Fleur-de-Lis Damask Wallpaper SVG Tile (smoked gold on obsidian plum).
 * Used across EVERY modal, HUD bar, and command dock for total visual coherence.
 */
const VICTORIAN_DAMASK_URI =
  "url(\"data:image/svg+xml,%3Csvg width='44' height='44' viewBox='0 0 44 44' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M22 4C25 11 29 15 36 22C29 29 25 33 22 40C19 33 15 29 8 22C15 15 19 11 22 4Z' fill='none' stroke='%23d4af37' stroke-opacity='0.06' stroke-width='0.9'/%3E%3Ccircle cx='22' cy='22' r='2.1' fill='none' stroke='%23d4af37' stroke-opacity='0.09' stroke-width='0.8'/%3E%3Ccircle cx='22' cy='22' r='0.8' fill='%23d4af37' fill-opacity='0.12'/%3E%3Cpath d='M0 0L4 4M44 0L40 4M0 44L4 40M44 44L40 40' stroke='%23d4af37' stroke-opacity='0.07' stroke-width='0.8'/%3E%3C/svg%3E\")"

/** Unified Smoked-Mahogany & Tarnished-Brass Modal Panel Material. */
export const GAME_PANEL_STYLE: React.CSSProperties = {
  backgroundImage: `${VICTORIAN_DAMASK_URI}, linear-gradient(180deg, rgba(28, 21, 35, 0.96) 0%, rgba(14, 10, 19, 0.98) 100%)`,
  boxShadow:
    'inset 0 1px 0 rgba(235, 210, 143, 0.28), inset 0 0 0 1px rgba(201, 162, 75, 0.14), inset 0 -4px 14px rgba(0, 0, 0, 0.78), 0 22px 50px rgba(0, 0, 0, 0.84)',
}

/** Unified Victorian Command Dock Material (Bottom HUD & Start Crest). */
export const GAME_DOCK_STYLE: React.CSSProperties = {
  backgroundImage: `${VICTORIAN_DAMASK_URI}, linear-gradient(180deg, rgba(26, 20, 33, 0.95) 0%, rgba(13, 9, 17, 0.97) 100%)`,
  boxShadow:
    'inset 0 1px 0 rgba(235, 210, 143, 0.3), inset 0 0 0 1px rgba(201, 162, 75, 0.14), inset 0 -3px 10px rgba(0, 0, 0, 0.78), 0 16px 38px rgba(0, 0, 0, 0.78)',
}

/** Unified Top Header Bar Material (Cast Wrought-Iron + Brass Moulding). */
export const GAME_HEADER_STYLE: React.CSSProperties = {
  backgroundImage: `${VICTORIAN_DAMASK_URI}, linear-gradient(180deg, rgba(24, 18, 30, 0.96) 0%, rgba(12, 9, 16, 0.98) 100%)`,
  boxShadow: 'inset 0 -1px 0 rgba(201, 162, 75, 0.32), 0 6px 22px rgba(0, 0, 0, 0.68)',
}

/** Unified Recessed Inner Ledger / Apothecary Card Material (for rows, stat boxes, tips). */
export const VICTORIAN_CARD_STYLE: React.CSSProperties = {
  backgroundImage: 'linear-gradient(180deg, rgba(22, 16, 28, 0.92) 0%, rgba(12, 9, 17, 0.96) 100%)',
  borderColor: 'rgba(201, 162, 75, 0.32)',
  boxShadow: 'inset 0 1px 0 rgba(235, 210, 143, 0.12), inset 0 -2px 6px rgba(0, 0, 0, 0.65)',
}

/** Recessed Victorian Apothecary HUD Chip Material (Coins, Round, Score, Map Name). */
export const VICTORIAN_CHIP_STYLE: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(180deg, rgba(28, 21, 34, 0.94) 0%, rgba(14, 10, 19, 0.97) 100%)',
  boxShadow: 'inset 0 1px 0 rgba(235, 210, 143, 0.2), inset 0 -1.5px 4px rgba(0, 0, 0, 0.75)',
}

/** Subtle wrought-iron filigree corner framing & gaslamp twilight vignette over the 3D canvas edges. */
export function ViewportGothicFrame() {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      aria-hidden="true"
      style={{
        boxShadow: 'inset 0 0 72px rgba(7, 4, 12, 0.62)',
      }}
    >
      {[
        'top-2 left-2',
        'top-2 right-2 -scale-x-100',
        'bottom-2 left-2 -scale-y-100',
        'bottom-2 right-2 -scale-x-100 -scale-y-100',
      ].map((pos, i) => (
        <svg
          key={i}
          width="40"
          height="40"
          viewBox="0 0 44 44"
          fill="none"
          className={`absolute ${pos} opacity-50 max-[480px]:hidden`}
        >
          <path
            d="M3 34V11C3 6.6 6.6 3 11 3H34"
            stroke="#c9a24b"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M8.5 23V12C8.5 10 10 8.5 12 8.5H23"
            stroke="#52bfa4"
            strokeOpacity="0.55"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <polygon points="8.5,8.5 12.2,10.5 8.5,12.5 4.8,10.5" fill="#d4af37" fillOpacity="0.78" />
        </svg>
      ))}
    </div>
  )
}

/** Bespoke Illustrated Victorian Manor Crest & Carved Brass Title Plaque for the Start Screen. */
export function GameTitleCrestBanner({
  title,
  starGems,
  dailyStreak,
  bestEndlessRound,
  centuryUnlocked = false,
}: {
  title: string
  starGems: number
  dailyStreak: number
  bestEndlessRound: number
  centuryUnlocked?: boolean
}) {
  return (
    <div
      className="relative flex items-center gap-3 min-w-0 w-full sm:w-auto px-3.5 py-2 [@media(max-height:450px)]:py-1.5 rounded-xl border-2 border-[#c9a24b]/55 backdrop-blur-xl"
      style={GAME_DOCK_STYLE}
    >
      <OrnamentalCorners color="#d4af37" />
      <div className="relative [@media(max-height:450px)]:hidden shrink-0">
        <div className="absolute -inset-1.5 rounded-full bg-[#d4af37]/15 blur-md" />
        <HauntedManorCrest size={54} />
      </div>
      <div className="min-w-0 relative z-10">
        <div className="[@media(max-height:450px)]:hidden flex items-center gap-1.5 mb-1 leading-none">
          <svg
            width="16"
            height="8"
            viewBox="0 0 16 8"
            fill="none"
            aria-hidden="true"
            className="block shrink-0"
          >
            <path
              d="M1 4H12M12 1.5L15 4L12 6.5"
              stroke="#d4af37"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span
            className="ghd-opt-text text-[9px] font-bold uppercase tracking-[0.22em] text-[#d4af37]"
            style={{ fontFamily: THEME.displayFont }}
          >
            Hold Your Refuge Against The Night
          </span>
        </div>
        <h1
          className="text-xl sm:text-3xl [@media(max-height:450px)]:text-lg font-black tracking-[0.04em] leading-[1.06] bg-gradient-to-b from-[#fdf5dc] via-[#e8cf8a] to-[#b5872f] bg-clip-text text-transparent drop-shadow-[0_3px_10px_rgba(0,0,0,0.92)]"
          style={{ fontFamily: THEME.displayFont }}
        >
          {title}
        </h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums leading-none">
          <span
            className="ghd-chip inline-flex items-center justify-center gap-1 h-[22px] min-w-[52px] px-2 rounded-[6px] bg-[#142230]/90 border border-[#79a7c7]/45 text-[#c8e0f0] leading-none"
            style={{ fontFamily: THEME.displayFont }}
            title="Star Gems earned by defending sanctuaries and contracts — spend on Sanctuary Upgrades"
          >
            <svg width="11" height="11" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <polygon
                points="10,1.5 17.5,7.2 14.5,18 5.5,18 2.5,7.2"
                fill="#79a7c7"
                stroke="#e3f1fa"
                strokeWidth="1.4"
              />
            </svg>
            <span className="leading-none">{formatNumber(starGems)}</span>
          </span>
          <span
            className="ghd-chip inline-flex items-center justify-center gap-1 h-[22px] px-2 rounded-[6px] bg-[#2a1f0f]/90 border border-[#c9a24b]/50 text-[#f0dba3] leading-none"
            style={{ fontFamily: THEME.displayFont }}
            title="7-Night Vigil daily streak"
          >
            <span className="leading-none">Day {formatNumber(dailyStreak)}</span>
          </span>
          {bestEndlessRound > 0 && (
            <span
              className="ghd-chip inline-flex items-center justify-center gap-1 h-[22px] px-2 rounded-[6px] bg-[#0e2a24]/90 border border-[#52bfa4]/50 text-[#9ce5d1] leading-none"
              style={{ fontFamily: THEME.displayFont }}
              title="Highest Endless round reached"
            >
              <span className="leading-none">Best R{formatNumber(bestEndlessRound)}</span>
            </span>
          )}
          {centuryUnlocked && (
            <span
              className="ghd-chip inline-flex items-center justify-center gap-1 h-[22px] px-2 rounded-[6px] border border-[#fef08a] text-[#140b02] font-extrabold leading-none shadow-[0_0_12px_rgba(250,204,21,0.5)]"
              style={{
                fontFamily: THEME.uiFont,
                backgroundImage: 'linear-gradient(180deg, #fef08a 0%, #d4af37 100%)',
              }}
              title="Round 100 Conquered! Astral Century Crown active (+15% Tower DMG & SPD permanently!)"
            >
              <span className="leading-none">★ R100 CENTURION</span>
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

/** Custom Sculpted Victorian Apothecary Health Vial Gauge for Top HUD Bar. */
export function ManorHealthGauge({ hp, maxHp }: { hp: number; maxHp: number }) {
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)))
  const isLow = ratio <= 0.35
  const fillGrad =
    ratio > 0.55
      ? 'linear-gradient(90deg, #1d6e5c 0%, #52bfa4 100%)'
      : ratio > 0.35
        ? 'linear-gradient(90deg, #996515 0%, #e0b956 100%)'
        : 'linear-gradient(90deg, #7a1428 0%, #d45d72 100%)'

  return (
    <div
      title={`Sanctuary Health: ${formatNumber(hp)} of ${formatNumber(maxHp)} remaining`}
      className={`ghd-chip inline-flex items-center gap-1 sm:gap-1.5 h-[34px] min-w-[78px] sm:min-w-[98px] shrink-0 px-2 rounded-[8px] border tabular-nums ${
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

/** Custom Illustrated Paranormal Victorian Tarot Backdrop Artwork behind each Tower Card! */
export function TowerCardBackdropSvg({ type }: { type: TowerType }) {
  if (type === 'fire') {
    return (
      <svg
        viewBox="0 0 80 80"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-70"
      >
        <defs>
          <radialGradient id="tcFire" cx="50%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#c45c20" stopOpacity="0.62" />
            <stop offset="65%" stopColor="#3b1609" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="80" height="80" fill="url(#tcFire)" />
        <path
          d="M12 72C18 52 28 46 24 24M68 72C62 50 54 44 58 22"
          stroke="#e8a664"
          strokeOpacity="0.24"
          strokeWidth="1.4"
          fill="none"
        />
        <circle cx="18" cy="18" r="1.7" fill="#f3df9b" fillOpacity="0.55" />
        <circle cx="64" cy="24" r="1.4" fill="#d97736" fillOpacity="0.6" />
      </svg>
    )
  }
  if (type === 'ice') {
    return (
      <svg
        viewBox="0 0 80 80"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-70"
      >
        <defs>
          <radialGradient id="tcIce" cx="50%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#356894" stopOpacity="0.62" />
            <stop offset="65%" stopColor="#112438" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="80" height="80" fill="url(#tcIce)" />
        <g stroke="#b8d9ef" strokeOpacity="0.22" strokeWidth="1.1">
          <circle cx="40" cy="34" r="24" fill="none" strokeDasharray="4 3" />
          <line x1="40" y1="6" x2="40" y2="62" />
          <line x1="12" y1="34" x2="68" y2="34" />
          <line x1="20" y1="14" x2="60" y2="54" />
          <line x1="60" y1="14" x2="20" y2="54" />
        </g>
      </svg>
    )
  }
  if (type === 'zap') {
    return (
      <svg
        viewBox="0 0 80 80"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-70"
      >
        <defs>
          <radialGradient id="tcZap" cx="50%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#6a3e91" stopOpacity="0.65" />
            <stop offset="65%" stopColor="#26133b" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="80" height="80" fill="url(#tcZap)" />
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
      </svg>
    )
  }
  if (type === 'sniper') {
    return (
      <svg
        viewBox="0 0 80 80"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-70"
      >
        <defs>
          <radialGradient id="tcSniper" cx="50%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#64748b" stopOpacity="0.58" />
            <stop offset="65%" stopColor="#1e293b" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="80" height="80" fill="url(#tcSniper)" />
        <g stroke="#e2e8f0" strokeOpacity="0.24" strokeWidth="1.1">
          <circle cx="40" cy="32" r="22" fill="none" strokeDasharray="5 3" />
          <line x1="40" y1="4" x2="40" y2="60" />
          <line x1="12" y1="32" x2="68" y2="32" />
        </g>
      </svg>
    )
  }
  if (type === 'alch') {
    return (
      <svg
        viewBox="0 0 80 80"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-70"
      >
        <defs>
          <radialGradient id="tcAlch" cx="50%" cy="34%" r="72%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.58" />
            <stop offset="65%" stopColor="#064e3b" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="80" height="80" fill="url(#tcAlch)" />
        <circle cx="24" cy="24" r="5" stroke="#a7f3d0" strokeOpacity="0.26" fill="none" />
        <circle cx="58" cy="20" r="3.5" stroke="#bef264" strokeOpacity="0.28" fill="none" />
        <circle cx="52" cy="42" r="6" stroke="#6ee7b7" strokeOpacity="0.2" fill="none" />
      </svg>
    )
  }
  return (
    <svg
      viewBox="0 0 80 80"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-70"
    >
      <defs>
        <radialGradient id="tcLantern" cx="50%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#b88424" stopOpacity="0.62" />
          <stop offset="62%" stopColor="#2e1938" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#120e17" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="80" height="80" fill="url(#tcLantern)" />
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
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={title}
      aria-label={title ?? `${label} tower (${formatNumber(cost)} Ghost Coins)`}
      className={`ghd-tower-card relative overflow-hidden shrink-0 h-[62px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] w-[56px] sm:w-[70px] [@media(max-height:450px)]:w-[58px] px-[3px] py-[3px] rounded-[9px] border-2 font-bold text-[10px] sm:text-[11px] flex flex-col items-center justify-between touch-manipulation ${
        selected
          ? 'ring-2 ring-[#f5e4b3] brightness-110'
          : highlighted
            ? 'ring-2 ring-[#d4af37] animate-pulse'
            : ''
      } ${canAfford ? '' : 'opacity-72 saturate-[0.45]'}`}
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

      {showHotkey && hotkey && (
        <span className="absolute top-1 right-1 z-20 px-1 py-[1px] rounded-[4px] bg-[#09070d]/85 border border-[#c9a24b]/45 text-[8px] text-[#f0dba3] font-bold leading-none shadow">
          {hotkey}
        </span>
      )}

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
    <div className="flex flex-col justify-center w-[68px] shrink-0 gap-[3px]">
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
          <linearGradient id="bannerFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fillTop} stopOpacity="0.97" />
            <stop offset="100%" stopColor={fillBot} stopOpacity="0.97" />
          </linearGradient>
        </defs>
        <path
          d="M4 12L26 38L4 64H336L314 38L336 12H4Z"
          fill="url(#bannerFill)"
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
        {bossType && <GhostPortraitIcon type={bossType} size={32} />}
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
