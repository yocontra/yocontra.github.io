import React from 'react'
import { BIOME_PALETTES, TILE_SIZE } from '../maps'
import type {
  GhostType,
  HomeUpgradeId,
  HouseMapDef,
  PerkId,
  TargetRule,
  TowerBranch,
  TowerType,
} from '../types'

/** Ornate Victorian Filigree Corner Flourishes for studio-crafted modal & dock framing. */
export function OrnamentalCorners({ color = '#fbbf24' }: { color?: string }) {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      aria-hidden="true"
    >
      {[
        'top-1.5 left-1.5',
        'top-1.5 right-1.5 -scale-x-100',
        'bottom-1.5 left-1.5 -scale-y-100',
        'bottom-1.5 right-1.5 -scale-x-100 -scale-y-100',
      ].map((pos, idx) => (
        <svg
          key={idx}
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          className={`absolute ${pos} opacity-60`}
        >
          <path
            d="M2 16V6C2 3.8 3.8 2 6 2H16"
            stroke={color}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M5.5 11.5V6.5C5.5 5.9 5.9 5.5 6.5 5.5H11.5"
            stroke={color}
            strokeOpacity="0.55"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <circle cx="5.5" cy="5.5" r="1.4" fill={color} />
        </svg>
      ))}
    </div>
  )
}

/** Sculpted Gothic Brass Section Divider. */
export function BrassDivider({ color = '#fbbf24' }: { color?: string }) {
  return (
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
}

/** Circular Radial SVG Cooldown Progress Overlay for Active Power Buttons. */
export function CooldownRingOverlay({
  progress,
  color = '#fbbf24',
}: {
  /** 0 = just used (empty), 1 = fully ready */
  progress: number
  color?: string
}) {
  const clamped = Math.max(0, Math.min(1, progress))
  const r = 22
  const c = 2 * Math.PI * r
  const offset = c * (1 - clamped)
  return (
    <svg
      viewBox="0 0 52 52"
      className="pointer-events-none absolute inset-0 w-full h-full p-0.5"
      aria-hidden="true"
    >
      <circle cx="26" cy="26" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2.4" />
      <circle
        cx="26"
        cy="26"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 26 26)"
        style={{ transition: 'stroke-dashoffset 0.2s linear' }}
      />
    </svg>
  )
}

/** Ornate Gothic Manor & Crescent Moon Emblem for the Start Hub. */
export function HauntedManorCrest({ size = 56 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_4px_14px_rgba(251,191,36,0.42)]"
    >
      <defs>
        <radialGradient id="crestSky" cx="50%" cy="34%" r="60%">
          <stop offset="0%" stopColor="#3730a3" />
          <stop offset="60%" stopColor="#172554" />
          <stop offset="100%" stopColor="#090e1c" />
        </radialGradient>
        <linearGradient id="crestGold" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="48%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
      </defs>
      {/* Ornate Shield Crest */}
      <path
        d="M32 3.5L56.5 11.8V31.2C56.5 46 45.4 56 32 60.5C18.6 56 7.5 46 7.5 31.2V11.8L32 3.5Z"
        fill="url(#crestSky)"
        stroke="url(#crestGold)"
        strokeWidth="2.6"
      />
      <path
        d="M32 7.8L52.2 14.6V30.8C52.2 43.2 43 52 32 55.8C21 52 11.8 43.2 11.8 30.8V14.6L32 7.8Z"
        stroke="#93c5fd"
        strokeOpacity="0.4"
        strokeWidth="1"
      />
      {/* Twinkling Star Sparks */}
      <circle cx="19" cy="18" r="1.2" fill="#e0f2fe" />
      <circle cx="24" cy="13" r="0.9" fill="#fef08a" />
      <circle cx="47" cy="26" r="1.1" fill="#bae6fd" />
      {/* Glowing Crescent Moon */}
      <circle cx="41.5" cy="20.5" r="7.8" fill="#fef08a" fillOpacity="0.95" />
      <circle cx="44.8" cy="18.8" r="6" fill="#1e2a5a" />
      {/* Detailed Gothic Manor Silhouette */}
      <path
        d="M17.5 45V29L24.5 22L31.5 29V45H17.5Z"
        fill="#0f172a"
        stroke="#94a3b8"
        strokeWidth="1"
      />
      <path
        d="M23.5 22L31.5 12.5L39.5 22H23.5Z"
        fill="#1e1b4b"
        stroke="url(#crestGold)"
        strokeWidth="1.25"
      />
      <path d="M29.5 45V26H45.5V45H29.5Z" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
      <path
        d="M28.5 26L37.5 17.5L46.5 26H28.5Z"
        fill="#312e81"
        stroke="url(#crestGold)"
        strokeWidth="1.25"
      />
      {/* Lit Stained-Glass Windows & Door */}
      <rect x="21.5" y="32" width="4.2" height="5.5" rx="1" fill="#fde047" />
      <rect x="33.5" y="29.5" width="4.2" height="5.5" rx="1" fill="#fde047" />
      <rect x="40" y="29.5" width="3.8" height="5.5" rx="1" fill="#fb923c" />
      <rect
        x="35.2"
        y="37.5"
        width="4.6"
        height="7.5"
        rx="1.2"
        fill="#78350f"
        stroke="#fbbf24"
        strokeWidth="0.9"
      />
      {/* Top Crown Gem */}
      <polygon points="32,1 35,5 32,8 29,5" fill="#fef08a" stroke="#b45309" strokeWidth="0.8" />
    </svg>
  )
}

/** Custom Illustrated Crest for Level Complete ("House Protected!"). */
export function HouseProtectedShield({ size = 56 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_6px_16px_rgba(52,211,153,0.45)]"
    >
      <defs>
        <radialGradient id="shieldEmerald" cx="50%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="65%" stopColor="#065f46" />
          <stop offset="100%" stopColor="#022c22" />
        </radialGradient>
        <linearGradient
          id="shieldTrim"
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="50%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      {/* Laurel Wings */}
      <path
        d="M12 46C6 39 5 29 9 20M52 46C58 39 59 29 55 20"
        stroke="#6ee7b7"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />
      <path
        d="M32 6L52 13V31C52 44.5 43.2 53.8 32 58C20.8 53.8 12 44.5 12 31V13L32 6Z"
        fill="url(#shieldEmerald)"
        stroke="url(#shieldTrim)"
        strokeWidth="2.5"
      />
      {/* Glowing Manor Silhouette + Check Seal */}
      <path
        d="M21 41V28L32 19L43 28V41H21Z"
        fill="#064e3b"
        stroke="#a7f3d0"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M26 32.5L30.2 36.8L38.5 27.5"
        stroke="#fef08a"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Custom Illustrated Golden Chalice Trophy Crest for Victory. */
export function VictoryTrophyCrest({ size = 60 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_6px_18px_rgba(251,191,36,0.5)]"
    >
      <defs>
        <linearGradient
          id="trophyGold"
          x1="16"
          y1="10"
          x2="48"
          y2="56"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="45%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      {/* Sunburst Aura */}
      <circle cx="32" cy="26" r="22" fill="#f59e0b" fillOpacity="0.16" />
      <path
        d="M32 3V9M11 14L15 18M53 14L49 18M7 29H12M52 29H57"
        stroke="#fde047"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
      {/* Handles */}
      <path
        d="M20 17H13C13 27 17 31 23 32"
        stroke="url(#trophyGold)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M44 17H51C51 27 47 31 41 32"
        stroke="url(#trophyGold)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Cup Body */}
      <path
        d="M19 13H45V25C45 33.5 39.2 39 32 39C24.8 39 19 33.5 19 25V13Z"
        fill="url(#trophyGold)"
        stroke="#fef9c3"
        strokeWidth="1.5"
      />
      {/* Cup Specular Highlight & Emblem */}
      <path
        d="M24 16V25C24 29 26 32 28.5 34"
        stroke="#ffffff"
        strokeOpacity="0.45"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <polygon
        points="32,19 34.4,24 39.6,24.7 35.8,28.2 36.8,33.2 32,30.6 27.2,33.2 28.2,28.2 24.4,24.7 29.6,24"
        fill="#78350f"
        fillOpacity="0.55"
      />
      {/* Pedestal Base */}
      <rect x="28.5" y="39" width="7" height="9" fill="url(#trophyGold)" />
      <path
        d="M21 53L24 47H40L43 53H21Z"
        fill="url(#trophyGold)"
        stroke="#fef08a"
        strokeWidth="1.2"
      />
      <rect
        x="18"
        y="53"
        width="28"
        height="4.5"
        rx="1.8"
        fill="#78350f"
        stroke="#fbbf24"
        strokeWidth="1.2"
      />
    </svg>
  )
}

/** Mythic Round 100 Reward Emblem: The Astral Century Crown Crest! */
export function CenturyCrownCrest({ size = 64 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_6px_22px_rgba(250,204,21,0.62)]"
    >
      <defs>
        <radialGradient id="centHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.55" />
          <stop offset="55%" stopColor="#d4af37" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#d4af37" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="centGold" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="45%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#centHalo)" />
      {/* Celestial Astrolabe Ring */}
      <circle
        cx="32"
        cy="32"
        r="24"
        stroke="url(#centGold)"
        strokeWidth="1.6"
        strokeDasharray="4 3"
      />
      <circle cx="32" cy="32" r="20" stroke="#6ee7b7" strokeOpacity="0.55" strokeWidth="1.2" />
      {/* 8 Cardinal Starlight Rays */}
      <path
        d="M32 3V9M32 55V61M3 32H9M55 32H61M11 11L15 15M49 49L53 53M53 11L49 15M15 49L11 53"
        stroke="#fef08a"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Sculpted Gothic Sovereign Crown */}
      <path
        d="M14 43L11 22L22 30L32 15L42 30L53 22L50 43H14Z"
        fill="url(#centGold)"
        stroke="#fffbeb"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect
        x="14"
        y="43"
        width="36"
        height="6"
        rx="2"
        fill="#78350f"
        stroke="#fef08a"
        strokeWidth="1.3"
      />
      {/* Glowing Emerald & Starlight Crown Jewels */}
      <polygon points="32,23 36,31 32,39 28,31" fill="#34d399" stroke="#ecfdf5" strokeWidth="1.2" />
      <circle cx="21" cy="36" r="2.3" fill="#fef9c3" />
      <circle cx="43" cy="36" r="2.3" fill="#fef9c3" />
      <circle cx="32" cy="14" r="2.4" fill="#fffbeb" />
    </svg>
  )
}

/** Custom Illustrated Cracked Haunted Lantern Crest for Game Over. */
export function DefeatLanternCrest({ size = 56 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_6px_16px_rgba(244,63,94,0.4)]"
    >
      <circle cx="32" cy="34" r="22" fill="#9f1239" fillOpacity="0.22" />
      {/* Hanging Ring & Cap */}
      <circle cx="32" cy="10" r="4" stroke="#94a3b8" strokeWidth="2.2" />
      <path
        d="M20 22L32 14L44 22H20Z"
        fill="#334155"
        stroke="#cbd5e1"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Cracked Glass Chamber */}
      <path d="M22 22H42L39 46H25L22 22Z" fill="#4c0519" stroke="#fb7185" strokeWidth="1.8" />
      {/* Dying Ghostly Wisp & Crack Lines */}
      <path d="M32 42C28 38 29 33 32 29C35 33 36 38 32 42Z" fill="#fb7185" fillOpacity="0.75" />
      <path
        d="M25 27L31 32L28 37L34 42"
        stroke="#fecdd3"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Heavy Iron Base */}
      <rect
        x="21"
        y="46"
        width="22"
        height="5.5"
        rx="2"
        fill="#1e293b"
        stroke="#94a3b8"
        strokeWidth="1.3"
      />
    </svg>
  )
}

/** High-Craft Multi-Layered Tower Artwork Badges (Fire Cannon, Ice Clock, Spark Coil, Sun Beacon). */
export function TowerArtIcon({ type, size = 30 }: { type: TowerType; size?: number }) {
  if (type === 'fire') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <radialGradient id="fireBg" cx="55%" cy="38%" r="60%">
            <stop offset="0%" stopColor="#9a3412" />
            <stop offset="65%" stopColor="#431407" />
            <stop offset="100%" stopColor="#140703" />
          </radialGradient>
          <linearGradient
            id="ironGrad"
            x1="8"
            y1="12"
            x2="28"
            y2="28"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="50%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="9"
          fill="url(#fireBg)"
          stroke="#fb923c"
          strokeWidth="1.6"
        />
        <rect
          x="3.5"
          y="3.5"
          width="33"
          height="33"
          rx="7"
          stroke="#fef08a"
          strokeOpacity="0.18"
          strokeWidth="0.9"
        />
        {/* Warm Glow Halo behind Flame */}
        <circle cx="30" cy="14" r="7" fill="#fb923c" fillOpacity="0.25" />
        {/* Ground Shadow */}
        <ellipse cx="18" cy="34" rx="11" ry="2.2" fill="#000000" fillOpacity="0.45" />
        {/* Flared Naval Cannon Barrel */}
        <path
          d="M8.5 22L24.5 12.8L28.5 18.8L13 27.5L8.5 22Z"
          fill="url(#ironGrad)"
          stroke="#cbd5e1"
          strokeWidth="1.1"
        />
        <path
          d="M12.5 21.8L23.2 15.6"
          stroke="#94a3b8"
          strokeOpacity="0.45"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M24.2 12L29.2 19.2" stroke="#f59e0b" strokeWidth="3.4" strokeLinecap="round" />
        {/* Layered Muzzle Flame & Sparks */}
        <path d="M28.5 13C32.2 9.2 35.8 10.8 35.2 14.8C34.6 18 31 18.8 29 17.4" fill="#fb923c" />
        <path d="M29.4 14C31.6 12 33.6 12.8 33.2 14.8C32.8 16.3 31 16.6 29.8 15.8" fill="#fef08a" />
        <circle cx="33.5" cy="8.5" r="1.1" fill="#fde047" />
        {/* Stepped Timber Carriage + 8-Spoke Brass-Hub Wheel */}
        <path
          d="M7.5 28.5H24.5L21 22.5H11L7.5 28.5Z"
          fill="#78350f"
          stroke="#d97706"
          strokeWidth="1"
        />
        <circle cx="15.5" cy="28.8" r="5.6" fill="#451a03" stroke="#f59e0b" strokeWidth="1.8" />
        <path
          d="M15.5 23.6V34M10.3 28.8H20.7M11.8 25.1L19.2 32.5M19.2 25.1L11.8 32.5"
          stroke="#b45309"
          strokeWidth="0.9"
        />
        <circle cx="15.5" cy="28.8" r="2.2" fill="#fde047" stroke="#78350f" strokeWidth="0.7" />
      </svg>
    )
  }
  if (type === 'ice') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <radialGradient id="iceBg" cx="50%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#075985" />
            <stop offset="65%" stopColor="#0c2d48" />
            <stop offset="100%" stopColor="#051324" />
          </radialGradient>
        </defs>
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="9"
          fill="url(#iceBg)"
          stroke="#38bdf8"
          strokeWidth="1.6"
        />
        <rect
          x="3.5"
          y="3.5"
          width="33"
          height="33"
          rx="7"
          stroke="#e0f2fe"
          strokeOpacity="0.2"
          strokeWidth="0.9"
        />
        {/* Frost Sparkles */}
        <circle cx="8" cy="11" r="1.1" fill="#bae6fd" />
        <circle cx="32.5" cy="13" r="1.2" fill="#e0f2fe" />
        {/* Steep Snow-Capped Gothic Roof */}
        <path
          d="M20 4.5L31 15.5H9L20 4.5Z"
          fill="#0369a1"
          stroke="#e0f2fe"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path d="M20 5.8L25 15.5H15L20 5.8Z" fill="#38bdf8" fillOpacity="0.28" />
        {/* Open Timber Bell Loft */}
        <rect
          x="11.5"
          y="15.5"
          width="17"
          height="9.5"
          fill="#0f172a"
          stroke="#7dd3fc"
          strokeWidth="1.1"
        />
        {/* Glowing Flared Frost Church Bell */}
        <path
          d="M17.2 17H22.8L25.6 23.2H14.4L17.2 17Z"
          fill="#67e8f9"
          stroke="#f0f9ff"
          strokeWidth="1"
        />
        <circle cx="20" cy="24.2" r="1.6" fill="#ffffff" />
        {/* Ashlar Stone Clock Base + Illuminated Roman Dial */}
        <rect
          x="10"
          y="25"
          width="20"
          height="10.5"
          rx="1.4"
          fill="#334155"
          stroke="#94a3b8"
          strokeWidth="1.1"
        />
        <circle cx="20" cy="30.2" r="4.1" fill="#f0f9ff" stroke="#fbbf24" strokeWidth="1.3" />
        <path
          d="M20 30.2V27.4M20 30.2L22.2 31.4"
          stroke="#0f172a"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  if (type === 'zap') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <radialGradient id="zapBg" cx="50%" cy="32%" r="62%">
            <stop offset="0%" stopColor="#5b21b6" />
            <stop offset="62%" stopColor="#2e1065" />
            <stop offset="100%" stopColor="#110624" />
          </radialGradient>
        </defs>
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="9"
          fill="url(#zapBg)"
          stroke="#c084fc"
          strokeWidth="1.6"
        />
        <rect
          x="3.5"
          y="3.5"
          width="33"
          height="33"
          rx="7"
          stroke="#f3e8ff"
          strokeOpacity="0.18"
          strokeWidth="0.9"
        />
        {/* Electric Halo */}
        <circle cx="20" cy="10.5" r="8" fill="#c084fc" fillOpacity="0.25" />
        {/* Generator House + Glowing Leyden Battery Jar */}
        <rect
          x="11.5"
          y="23.5"
          width="17.5"
          height="12"
          rx="1.6"
          fill="#334155"
          stroke="#cbd5e1"
          strokeWidth="1.1"
        />
        <rect
          x="6.2"
          y="26.5"
          width="4.8"
          height="8.5"
          rx="1.2"
          fill="#a855f7"
          stroke="#f3e8ff"
          strokeWidth="1"
        />
        <rect x="6.2" y="25.5" width="4.8" height="1.8" rx="0.6" fill="#f59e0b" />
        {/* Porcelain Insulator + Copper Helical Coils */}
        <rect x="18" y="12" width="4" height="11.5" fill="#e2e8f0" />
        <path
          d="M13 21H27M13.8 18H26.2M14.8 15H25.2"
          stroke="#f59e0b"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Plasma Orb + Crackling Twin Cyan Arcs */}
        <circle cx="20" cy="9.8" r="4.2" fill="#d8b4fe" stroke="#ffffff" strokeWidth="1.2" />
        <path
          d="M25.5 8.5L30.2 5L28 9.8L34 8.6"
          stroke="#67e8f9"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14.5 8.5L9.8 5L12 9.8L6 8.6"
          stroke="#67e8f9"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  if (type === 'sniper') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <radialGradient id="sniperBg" cx="50%" cy="34%" r="62%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="65%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#090d16" />
          </radialGradient>
        </defs>
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="9"
          fill="url(#sniperBg)"
          stroke="#cbd5e1"
          strokeWidth="1.6"
        />
        <rect
          x="3.5"
          y="3.5"
          width="33"
          height="33"
          rx="7"
          stroke="#f8fafc"
          strokeOpacity="0.2"
          strokeWidth="0.9"
        />
        {/* Brass Watchtower Crosshair Reticle */}
        <circle
          cx="20"
          cy="19"
          r="11"
          stroke="#d4af37"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeDasharray="3 2.5"
        />
        <path
          d="M20 5V10M20 28V33M6 19H11M29 19H34"
          stroke="#e2e8f0"
          strokeOpacity="0.6"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        {/* Long Silver Ghost-Hunter Rifle Barrel + Brass Scope */}
        <path
          d="M7 27L28 11L31.5 14.5L11.5 30.5L7 27Z"
          fill="#e2e8f0"
          stroke="#94a3b8"
          strokeWidth="1.1"
        />
        <path
          d="M16 14.5L23.5 9L25.5 11.4L18 17L16 14.5Z"
          fill="#d4af37"
          stroke="#fef08a"
          strokeWidth="0.9"
        />
        <path
          d="M6.5 29.5L13 24.5L15 27.5L9 32.5L6.5 29.5Z"
          fill="#78350f"
          stroke="#d97706"
          strokeWidth="0.9"
        />
        <circle cx="32" cy="10.5" r="2.2" fill="#fef08a" />
      </svg>
    )
  }
  if (type === 'alch') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <radialGradient id="alchBg" cx="50%" cy="38%" r="62%">
            <stop offset="0%" stopColor="#065f46" />
            <stop offset="65%" stopColor="#064e3b" />
            <stop offset="100%" stopColor="#041c17" />
          </radialGradient>
        </defs>
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="9"
          fill="url(#alchBg)"
          stroke="#34d399"
          strokeWidth="1.6"
        />
        <rect
          x="3.5"
          y="3.5"
          width="33"
          height="33"
          rx="7"
          stroke="#a7f3d0"
          strokeOpacity="0.2"
          strokeWidth="0.9"
        />
        {/* Bubbling Ectoplasm Flask */}
        <path
          d="M16 7H24V13L30 24.5C31.2 27 29.4 31 26.5 31H13.5C10.6 31 8.8 27 10 24.5L16 13V7Z"
          fill="#0f2922"
          stroke="#a7f3d0"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M11.8 23H28.2L29.2 25.5C29.8 27.2 28.4 29.6 26.4 29.6H13.6C11.6 29.6 10.2 27.2 10.8 25.5L11.8 23Z"
          fill="#34d399"
        />
        <rect
          x="14.5"
          y="5.5"
          width="11"
          height="2.6"
          rx="1"
          fill="#d97706"
          stroke="#fef08a"
          strokeWidth="0.8"
        />
        {/* Rising Acid Bubbles */}
        <circle cx="17" cy="20" r="1.8" fill="#86efac" />
        <circle cx="22.5" cy="17.5" r="1.4" fill="#bef264" />
        <circle cx="20" cy="12" r="1.2" fill="#fef08a" />
      </svg>
    )
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <radialGradient id="lanternBg" cx="50%" cy="44%" r="60%">
          <stop offset="0%" stopColor="#713f12" />
          <stop offset="58%" stopColor="#27172b" />
          <stop offset="100%" stopColor="#0f0914" />
        </radialGradient>
      </defs>
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="9"
        fill="url(#lanternBg)"
        stroke="#fde047"
        strokeWidth="1.6"
      />
      <rect
        x="3.5"
        y="3.5"
        width="33"
        height="33"
        rx="7"
        stroke="#fef9c3"
        strokeOpacity="0.2"
        strokeWidth="0.9"
      />
      {/* 8-Way Radial Exorcist Spirit Bolt Rays */}
      <g stroke="#fde047" strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round">
        <line x1="20" y1="20" x2="6" y2="20" />
        <line x1="20" y1="20" x2="34" y2="20" />
        <line x1="20" y1="20" x2="9.5" y2="9.5" />
        <line x1="20" y1="20" x2="30.5" y2="9.5" />
        <line x1="20" y1="20" x2="9.5" y2="30.5" />
        <line x1="20" y1="20" x2="30.5" y2="30.5" />
      </g>
      {/* Ornate Gothic Wrought-Iron & Brass Spirit Lantern Shrine */}
      <path
        d="M12.5 34.5H27.5L25.5 29.5H14.5L12.5 34.5Z"
        fill="#334155"
        stroke="#d4af37"
        strokeWidth="1.1"
      />
      <path
        d="M13.5 14H26.5L24.8 29.5H15.2L13.5 14Z"
        fill="#1e1b2e"
        stroke="#d4af37"
        strokeWidth="1.3"
      />
      {/* Blazing Levitating Soul Flame Crystal inside Iron Cage */}
      <path
        d="M20 15.6C22.4 18.5 23.6 21 23.2 24C22.8 26.2 21.5 27.6 20 27.6C18.5 27.6 17.2 26.2 16.8 24C16.4 21 17.6 18.5 20 15.6Z"
        fill="#fef08a"
        stroke="#f59e0b"
        strokeWidth="0.9"
      />
      <circle cx="20" cy="23.4" r="1.8" fill="#ffffff" />
      {/* Vertical Gothic Lantern Cage Bars + Pointed Spire Finial */}
      <line
        x1="20"
        y1="14"
        x2="20"
        y2="29.5"
        stroke="#d4af37"
        strokeOpacity="0.6"
        strokeWidth="1"
      />
      <path
        d="M11.5 14L20 6L28.5 14H11.5Z"
        fill="#1e1b38"
        stroke="#fde047"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="5.2" r="1.5" fill="#fef08a" />
    </svg>
  )
}

/** Unique Illustrated Icon for each of the 8 Level 3-5 Upgrade Branches! */
export function BranchArtIcon({ branch, size = 26 }: { branch: TowerBranch; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="7"
        fill="#0f172a"
        stroke="#475569"
        strokeWidth="1.4"
      />
      {branch === 'big_flame' && (
        <>
          <path
            d="M7 22L22 10L25 14.5L11 26L7 22Z"
            fill="#b91c1c"
            stroke="#fca5a5"
            strokeWidth="1.2"
          />
          <path
            d="M22 9L27 7L26 13"
            stroke="#fde047"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="24" r="3.5" fill="#7f1d1d" stroke="#fbbf24" strokeWidth="1.4" />
        </>
      )}
      {branch === 'coin_flame' && (
        <>
          <ellipse
            cx="16"
            cy="20"
            rx="8"
            ry="6.5"
            fill="#1e293b"
            stroke="#fbbf24"
            strokeWidth="1.5"
          />
          <ellipse cx="16" cy="15" rx="6.5" ry="2.5" fill="#fde047" />
          <circle cx="13" cy="10" r="2.2" fill="#facc15" stroke="#fef9c3" strokeWidth="0.9" />
          <circle cx="19" cy="8.5" r="2.5" fill="#facc15" stroke="#fef9c3" strokeWidth="0.9" />
        </>
      )}
      {branch === 'deep_freeze' && (
        <>
          <polygon
            points="16,4 24,13 21,26 11,26 8,13"
            fill="#38bdf8"
            fillOpacity="0.85"
            stroke="#e0f2fe"
            strokeWidth="1.4"
          />
          <path
            d="M16 7V24M10.5 14L21.5 18"
            stroke="#f0f9ff"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </>
      )}
      {branch === 'weak_ice' && (
        <>
          <circle cx="16" cy="16" r="3" fill="#e0f2fe" />
          <path
            d="M16 5L19.5 13H16V5ZM27 16L19 19.5V16H27ZM16 27L12.5 19H16V27ZM5 16L13 12.5V16H5Z"
            fill="#22d3ee"
            stroke="#bae6fd"
            strokeWidth="1"
          />
        </>
      )}
      {branch === 'multi_zap' && (
        <>
          <path
            d="M17 4L10 15H16L13 28L23 14H17L17 4Z"
            fill="#c084fc"
            stroke="#f3e8ff"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M6 10L9 12M23 20L26 22"
            stroke="#67e8f9"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      )}
      {branch === 'boss_beam' && (
        <>
          <circle cx="16" cy="16" r="8.5" stroke="#f472b6" strokeWidth="1.8" />
          <circle cx="16" cy="16" r="3.5" fill="#fbcfe8" />
          <path
            d="M16 4V9M16 23V28M4 16H9M23 16H28"
            stroke="#f472b6"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      )}
      {branch === 'mega_blast' && (
        <>
          {/* Exorcist Censer 8-Way Starburst */}
          <path
            d="M16 4V8M16 24V28M4 16H8M24 16H28M7.5 7.5L10.5 10.5M21.5 21.5L24.5 24.5M24.5 7.5L21.5 10.5M10.5 21.5L7.5 24.5"
            stroke="#fde047"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <polygon
            points="16,9.5 21,16 16,22.5 11,16"
            fill="#f59e0b"
            stroke="#fef08a"
            strokeWidth="1.3"
          />
          <circle cx="16" cy="16" r="2.2" fill="#ffffff" />
        </>
      )}
      {branch === 'team_light' && (
        <>
          {/* Seance Sanctuary Candle Shrine & Cloaked-Sight Eye */}
          <path
            d="M7 25H25V22.5H7V25ZM10 22.5V14L16 7.5L22 14V22.5"
            stroke="#fde047"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <ellipse
            cx="16"
            cy="16.5"
            rx="4.2"
            ry="2.6"
            fill="#fef08a"
            stroke="#f59e0b"
            strokeWidth="1"
          />
          <circle cx="16" cy="16.5" r="1.4" fill="#1e1b4b" />
        </>
      )}
      {branch === 'rapid_shot' && (
        <>
          <path
            d="M6 12H18M9 16H24M6 20H20"
            stroke="#e2e8f0"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <polygon points="24,16 20,13 20,19" fill="#fde047" />
        </>
      )}
      {branch === 'heavy_cripple' && (
        <>
          <circle cx="16" cy="16" r="8" stroke="#e2e8f0" strokeWidth="1.8" />
          <path
            d="M16 5V11M16 21V27M5 16H11M21 16H27"
            stroke="#f87171"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="16" cy="16" r="2.6" fill="#fef08a" />
        </>
      )}
      {branch === 'acid_melt' && (
        <>
          <path
            d="M16 5C16 5 24 13.5 24 19C24 23.4 20.4 27 16 27C11.6 27 8 23.4 8 19C8 13.5 16 5 16 5Z"
            fill="#10b981"
            stroke="#a7f3d0"
            strokeWidth="1.4"
          />
          <circle cx="14" cy="19" r="2" fill="#bef264" />
        </>
      )}
      {branch === 'war_brew' && (
        <>
          <path
            d="M13 7H19V12L23 21C23.5 23 22 25 20 25H12C10 25 8.5 23 9 21L13 12V7Z"
            fill="#a3e635"
            stroke="#fef08a"
            strokeWidth="1.4"
          />
          <path d="M16 14V20M13 17H19" stroke="#14532d" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

/** Distinct Targeting Rule Icon (First, Last, Close, Strong). */
export function TargetRuleIcon({ rule, size = 13 }: { rule: TargetRule; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {rule === 'first' && (
        <path
          d="M3 9H13M9.5 5L14 9L9.5 13"
          stroke="#38bdf8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {rule === 'last' && (
        <path
          d="M15 9H5M8.5 5L4 9L8.5 13"
          stroke="#a78bfa"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {rule === 'close' && (
        <>
          <circle cx="9" cy="9" r="6" stroke="#4ade80" strokeWidth="1.8" />
          <circle cx="9" cy="9" r="2.2" fill="#4ade80" />
        </>
      )}
      {rule === 'strong' && (
        <path
          d="M9 2.5L14.5 5.5V10C14.5 13 12 15 9 16C6 15 3.5 13 3.5 10V5.5L9 2.5Z"
          fill="#f87171"
          stroke="#fecaca"
          strokeWidth="1.2"
        />
      )}
    </svg>
  )
}

/** Distinct Home Upgrade Icon. */
export function HomeUpgradeIcon({ id, size = 28 }: { id: HomeUpgradeId; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="7"
        fill="#0f172a"
        stroke="#334155"
        strokeWidth="1.4"
      />
      {id === 'porch_lamps' && (
        <>
          <path
            d="M16 6V10M11 10H21L19.5 22H12.5L11 10Z"
            fill="#fbbf24"
            stroke="#fef08a"
            strokeWidth="1.3"
          />
          <rect x="13" y="22" width="6" height="4" rx="1" fill="#475569" />
        </>
      )}
      {id === 'sturdy_roof' && (
        <>
          <path
            d="M5 17L16 7L27 17H23V25H9V17H5Z"
            fill="#166534"
            stroke="#4ade80"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M16 12V20M12 16H20" stroke="#bbf7d0" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {id === 'bright_windows' && (
        <>
          <rect
            x="7"
            y="7"
            width="18"
            height="18"
            rx="2.5"
            fill="#fb923c"
            stroke="#fef08a"
            strokeWidth="1.5"
          />
          <path d="M16 7V25M7 16H25" stroke="#1e293b" strokeWidth="2" />
        </>
      )}
      {id === 'lucky_bells' && (
        <>
          <path
            d="M10 21L12 11C12 8.5 13.8 7 16 7C18.2 7 20 8.5 20 11L22 21H10Z"
            fill="#a855f7"
            stroke="#f3e8ff"
            strokeWidth="1.4"
          />
          <circle cx="16" cy="24" r="2.2" fill="#e9d5ff" />
        </>
      )}
    </svg>
  )
}

/** Distinct Bonus Perk Emblem Icon. */
export function PerkIcon({ id, size = 28 }: { id: PerkId; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="7"
        fill="#0f172a"
        stroke="#475569"
        strokeWidth="1.4"
      />
      {id === 'longer_range' && (
        <>
          <circle
            cx="16"
            cy="16"
            r="9.5"
            stroke="#38bdf8"
            strokeWidth="1.6"
            strokeDasharray="3 2"
          />
          <circle cx="16" cy="16" r="4" fill="#7dd3fc" />
        </>
      )}
      {id === 'wave_coins' && (
        <>
          <circle cx="13" cy="18" r="6" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.4" />
          <circle cx="19.5" cy="13.5" r="5.5" fill="#fbbf24" stroke="#fef9c3" strokeWidth="1.4" />
        </>
      )}
      {id === 'stronger_ice' && (
        <path
          d="M16 5V27M5 16H27M8.5 8.5L23.5 23.5M23.5 8.5L8.5 23.5"
          stroke="#67e8f9"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
      {id === 'hot_sparks' && (
        <path
          d="M16 5C20 10 24 13.5 24 18.5C24 23 20.5 26.5 16 26.5C11.5 26.5 8 23 8 18.5C8 14.5 10.5 11.5 13 9C13 12 14.5 13.5 15.5 13.5C15 10.5 15.5 7.5 16 5Z"
          fill="#fb923c"
          stroke="#fef08a"
          strokeWidth="1.2"
        />
      )}
      {id === 'fast_recharge' && (
        <path
          d="M18 5L9 17H16L14 27L23 15H16L18 5Z"
          fill="#c084fc"
          stroke="#f5d0fe"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      )}
      {id === 'house_repair' && (
        <path
          d="M13 7H19V13H25V19H19V25H13V19H7V13H13V7Z"
          fill="#4ade80"
          stroke="#dcfce7"
          strokeWidth="1.3"
        />
      )}
    </svg>
  )
}

/** Richly Shaded Custom Illustrated Portraits for all 9 Paranormal Ghost Classes. */
export function GhostPortraitIcon({
  type,
  locked = false,
  size = 32,
}: {
  type: GhostType
  locked?: boolean
  size?: number
}) {
  if (locked) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="2"
          y="2"
          width="32"
          height="32"
          rx="8"
          fill="#0b1120"
          stroke="#334155"
          strokeWidth="1.5"
        />
        <path
          d="M11 26V16C11 11.5 14 8.5 18 8.5C22 8.5 25 11.5 25 16V26L22 23.5L18 26.5L14 23.5L11 26Z"
          fill="#1e293b"
          stroke="#475569"
          strokeWidth="1.2"
        />
        <circle cx="15.5" cy="15.5" r="1.4" fill="#64748b" />
        <circle cx="20.5" cy="15.5" r="1.4" fill="#64748b" />
      </svg>
    )
  }

  const auraMap: Record<GhostType, string> = {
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
  const aura = auraMap[type]

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="8"
        fill="#0a1020"
        stroke={aura}
        strokeOpacity="0.55"
        strokeWidth="1.4"
      />
      {/* Subtle atmospheric backlight halo matching ghost archetype */}
      <circle cx="18" cy="18" r="11" fill={aura} fillOpacity="0.18" />

      {type === 'fast' && (
        <>
          <path
            d="M8.5 17L14 12.5L18 9.5L22 12.5L27.5 17L23 23.5L18 28.5L13 23.5L8.5 17Z"
            fill="#38bdf8"
            stroke="#e0f2fe"
            strokeWidth="1.2"
          />
          <circle cx="15.2" cy="17.2" r="1.8" fill="#0f172a" />
          <circle cx="20.8" cy="17.2" r="1.8" fill="#0f172a" />
          <circle cx="15.6" cy="16.7" r="0.65" fill="#ffffff" />
          <circle cx="21.2" cy="16.7" r="0.65" fill="#ffffff" />
          <ellipse cx="18" cy="21.2" rx="1.4" ry="2.1" fill="#0f172a" />
        </>
      )}
      {type === 'lantern' && (
        <>
          {/* Tilted Victorian Top Hat */}
          <path
            d="M13 11L15 5.5H21.5L23 11H13Z"
            fill="#1e293b"
            stroke="#94a3b8"
            strokeWidth="0.9"
          />
          <line
            x1="11.5"
            y1="11"
            x2="24.5"
            y2="11"
            stroke="#fbbf24"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M11 28.5V16.5C11 12.2 14 10.5 18 10.5C22 10.5 25 12.2 25 16.5V28.5L21.5 25.5L18 28.5L14.5 25.5L11 28.5Z"
            fill="#34d399"
            stroke="#a7f3d0"
            strokeWidth="1.1"
          />
          <circle cx="15.5" cy="16.8" r="1.6" fill="#fef08a" />
          <circle cx="20.5" cy="16.8" r="1.6" fill="#fef08a" />
          <polygon
            points="28,17.5 31,21.5 28,25.5 25,21.5"
            fill="#fde047"
            stroke="#f59e0b"
            strokeWidth="1"
          />
        </>
      )}
      {type === 'heavy' && (
        <>
          <path
            d="M9 27.5L11 13.5L18 9.5L25 13.5L27 27.5H9Z"
            fill="#dc2626"
            stroke="#fecaca"
            strokeWidth="1.2"
          />
          <path
            d="M12.2 13.5C9.5 11.5 8.5 9.2 10.2 7.5M23.8 13.5C26.5 11.5 27.5 9.2 25.8 7.5"
            stroke="#e2e8f0"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <rect x="13" y="15.5" width="4" height="2" rx="0.5" fill="#fef08a" />
          <rect x="19" y="15.5" width="4" height="2" rx="0.5" fill="#fef08a" />
          <ellipse cx="18" cy="23.5" rx="9" ry="2.2" stroke="#94a3b8" strokeWidth="1.8" />
        </>
      )}
      {type === 'sneaky' && (
        <>
          <path
            d="M18 6L25.5 17L22.5 28.5L18 25L13.5 28.5L10.5 17L18 6Z"
            fill="#7c3aed"
            fillOpacity="0.86"
            stroke="#ddd6fe"
            strokeWidth="1.2"
          />
          {/* Porcelain Theater Mask */}
          <ellipse
            cx="18"
            cy="16.8"
            rx="4.6"
            ry="5.5"
            fill="#f5f3ff"
            stroke="#c4b5fd"
            strokeWidth="0.8"
          />
          <rect x="14.8" y="15.5" width="2.6" height="1.3" fill="#1e1b4b" />
          <rect x="18.6" y="15.5" width="2.6" height="1.3" fill="#1e1b4b" />
          <path
            d="M16.2 19.6C17.2 18.7 18.8 18.7 19.8 19.6"
            stroke="#1e1b4b"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </>
      )}
      {type === 'split' && (
        <>
          <line x1="14" y1="18" x2="22" y2="18" stroke="#ecfccb" strokeWidth="2.4" />
          <circle cx="13.2" cy="18.5" r="6.4" fill="#a3e635" stroke="#ecfccb" strokeWidth="1.2" />
          <circle cx="22.8" cy="17.5" r="5.8" fill="#84cc16" stroke="#ecfccb" strokeWidth="1.2" />
          <circle cx="11.8" cy="17.8" r="1.2" fill="#0f172a" />
          <circle cx="14.6" cy="17.8" r="1.2" fill="#0f172a" />
          <circle cx="21.4" cy="17" r="1.2" fill="#0f172a" />
          <circle cx="24.2" cy="17" r="1.2" fill="#0f172a" />
        </>
      )}
      {type === 'iron' && (
        <>
          <path
            d="M9.5 28.5L11.2 14C11.2 9.6 14.2 7.2 18 7.2C21.8 7.2 24.8 9.6 24.8 14L26.5 28.5H9.5Z"
            fill="#475569"
            stroke="#e2e8f0"
            strokeWidth="1.4"
          />
          <rect
            x="12.2"
            y="14.8"
            width="11.6"
            height="3.6"
            rx="1"
            fill="#0f172a"
            stroke="#94a3b8"
            strokeWidth="0.9"
          />
          <rect x="13.8" y="15.8" width="8.4" height="1.6" rx="0.6" fill="#fb923c" />
          <circle cx="13.5" cy="23.5" r="1.2" fill="#cbd5e1" />
          <circle cx="18" cy="23.5" r="1.2" fill="#cbd5e1" />
          <circle cx="22.5" cy="23.5" r="1.2" fill="#cbd5e1" />
        </>
      )}
      {type === 'regen' && (
        <>
          <path
            d="M10.5 28.5V16C10.5 11.2 13.8 8 18 8C22.2 8 25.5 11.2 25.5 16V28.5L21.5 25.5L18 28.5L14.5 25.5L10.5 28.5Z"
            fill="#be185d"
            fillOpacity="0.88"
            stroke="#f9a8d4"
            strokeWidth="1.2"
          />
          <path
            d="M18 24.4C18 24.4 13 20.8 13 17.4C13 15.6 14.3 14.4 15.8 14.4C16.8 14.4 17.5 15 18 15.8C18.5 15 19.2 14.4 20.2 14.4C21.7 14.4 23 15.6 23 17.4C23 20.8 18 24.4 18 24.4Z"
            fill="#4ade80"
            stroke="#dcfce7"
            strokeWidth="1.1"
          />
        </>
      )}
      {type === 'ship' && (
        <>
          <path
            d="M18 6V21M18 7.2C23.2 9.4 25.2 14 23.6 19.2H12.4C13.4 14.6 14.5 10 18 7.2Z"
            fill="#5eead4"
            fillOpacity="0.9"
            stroke="#ccfbf1"
            strokeWidth="1.1"
          />
          <path
            d="M7 21H29L25.8 28.5H10.2L7 21Z"
            fill="#1e293b"
            stroke="#2dd4bf"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <circle cx="13" cy="24.6" r="1.4" fill="#fde047" />
          <circle cx="18" cy="24.6" r="1.4" fill="#fde047" />
          <circle cx="23" cy="24.6" r="1.4" fill="#fde047" />
        </>
      )}
      {type === 'ember' && (
        <>
          <path
            d="M18 5.5C22.5 10.5 26 14 26 19.5C26 24.5 22.5 28.5 18 28.5C13.5 28.5 10 24.5 10 19.5C10 15 12.8 11.5 15.5 8.8C15.5 11.5 17 12.8 18 12.8C17.4 10 17.6 7.5 18 5.5Z"
            fill="#ea580c"
            stroke="#fef08a"
            strokeWidth="1.2"
          />
          <circle cx="15" cy="19" r="1.7" fill="#fef9c3" />
          <circle cx="21" cy="19" r="1.7" fill="#fef9c3" />
          <path d="M15.2 23.2H20.8" stroke="#431407" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {type === 'frost' && (
        <>
          <path
            d="M18 5.5L22 11.5L26.5 16L24 28.5L18 25.2L12 28.5L9.5 16L14 11.5L18 5.5Z"
            fill="#7dd3fc"
            stroke="#f0f9ff"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M12.5 11L18 6L23.5 11"
            stroke="#e0f2fe"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="15" cy="17.5" r="1.6" fill="#0c4a6e" />
          <circle cx="21" cy="17.5" r="1.6" fill="#0c4a6e" />
          <circle cx="15" cy="17.5" r="0.65" fill="#ffffff" />
          <circle cx="21" cy="17.5" r="0.65" fill="#ffffff" />
        </>
      )}
      {type === 'porcelain' && (
        <>
          <path
            d="M11 28.5L10.5 14.5C10.5 10 13.8 7.2 18 7.2C22.2 7.2 25.5 10 25.5 14.5L25 28.5H11Z"
            fill="#f5ebdc"
            stroke="#d4af37"
            strokeWidth="1.4"
          />
          <path
            d="M13 11L17 16L15 21L21 26"
            stroke="#7c3aed"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="13.2" y="15.2" width="3.2" height="1.8" rx="0.5" fill="#4c1d95" />
          <rect x="19.6" y="15.2" width="3.2" height="1.8" rx="0.5" fill="#4c1d95" />
        </>
      )}
      {type === 'wraith_knight' && (
        <>
          <path
            d="M8 26.5L12 13L18 7.5L24 13L28 26.5H8Z"
            fill="#1e1b4b"
            stroke="#818cf8"
            strokeWidth="1.3"
          />
          <path
            d="M12 12L9 6.5M24 12L27 6.5"
            stroke="#38bdf8"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="15" cy="16.5" r="1.7" fill="#38bdf8" />
          <circle cx="21" cy="16.5" r="1.7" fill="#38bdf8" />
          <path d="M11 22.5H25" stroke="#c084fc" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {type === 'dreadnought' && (
        <>
          <ellipse
            cx="18"
            cy="16"
            rx="11.5"
            ry="7.2"
            fill="#991b1b"
            stroke="#fbbf24"
            strokeWidth="1.5"
          />
          <line x1="8" y1="16" x2="28" y2="16" stroke="#fbbf24" strokeWidth="1.4" />
          <path
            d="M12 22.5H24L22 27.5H14L12 22.5Z"
            fill="#1e293b"
            stroke="#f59e0b"
            strokeWidth="1.1"
          />
          <circle cx="13.5" cy="13.5" r="1.5" fill="#fef08a" />
          <circle cx="18" cy="13.5" r="1.5" fill="#fef08a" />
          <circle cx="22.5" cy="13.5" r="1.5" fill="#fef08a" />
        </>
      )}
      {type === 'boss' && (
        <>
          <path
            d="M10.5 11.2L12.8 5.8L16 9.5L18 4.8L20 9.5L23.2 5.8L25.5 11.2H10.5Z"
            fill="#fde047"
            stroke="#f59e0b"
            strokeWidth="1"
          />
          <path
            d="M9.8 29.2L12 13H24L26.2 29.2L21 26L18 29.6L15 26L9.8 29.2Z"
            fill="#e11d48"
            stroke="#fbbf24"
            strokeWidth="1.3"
          />
          <circle cx="18" cy="16.4" r="5" fill="#fef08a" />
          <rect x="14.5" y="15.2" width="2.8" height="1.8" fill="#be123c" />
          <rect x="18.7" y="15.2" width="2.8" height="1.8" fill="#be123c" />
        </>
      )}
    </svg>
  )
}

/** Sculpted Beveled Mastery Star. */
export function MasteryStarIcon({ filled, size = 18 }: { filled: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M12 2.4L14.95 8.38L21.55 9.34L16.78 13.98L17.9 20.55L12 17.45L6.1 20.55L7.22 13.98L2.45 9.34L9.05 8.38L12 2.4Z"
        fill={filled ? '#fbbf24' : '#1e293b'}
        stroke={filled ? '#fef08a' : '#475569'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {filled && (
        <path
          d="M12 4.6L13.7 8.4L17.7 9L14.8 11.8L15.5 15.8L12 13.9V4.6Z"
          fill="#fef08a"
          fillOpacity="0.45"
        />
      )}
    </svg>
  )
}

/** House Heart Emblem. */
export function HouseHeartIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M10 17.2C10 17.2 3 12.6 3 7.3C3 4.8 4.9 3 7.2 3C8.5 3 9.5 3.7 10 4.6C10.5 3.7 11.5 3 12.8 3C15.1 3 17 4.8 17 7.3C17 12.6 10 17.2 10 17.2Z"
        fill="#f43f5e"
        stroke="#fecdd3"
        strokeWidth="1.3"
      />
    </svg>
  )
}

/** Embossed Gold Ghost Coin Emblem. */
export function GhostCoinIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="10" cy="10" r="8" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
      <circle cx="10" cy="10" r="5.2" fill="#d97706" stroke="#fde047" strokeWidth="0.9" />
      <path d="M10 6.2L12.4 10L10 13.8L7.6 10L10 6.2Z" fill="#fef9c3" />
    </svg>
  )
}

/** Faceted Star Gem Crystal Emblem. */
export function StarGemIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <polygon
        points="10,1.8 17.2,7.2 14.5,17.8 5.5,17.8 2.8,7.2"
        fill="#38bdf8"
        stroke="#e0f2fe"
        strokeWidth="1.3"
      />
      <polygon points="10,1.8 14,7.4 10,17.8 6,7.4" fill="#bae6fd" fillOpacity="0.55" />
    </svg>
  )
}

/** Shock Bell Active Power Emblem. */
export function ShockBellPowerIcon({ size = 22, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M9 18L11 9C11 6.8 12.3 5.5 14 5.5C15.7 5.5 17 6.8 17 9L19 18H9Z"
        fill={dark ? '#2b1803' : '#f59e0b'}
        stroke={dark ? '#140b02' : '#fef08a'}
        strokeWidth="1.4"
      />
      <circle cx="14" cy="20.5" r="2" fill={dark ? '#140b02' : '#fef08a'} />
      <path
        d="M5 12C3.8 13.5 3.8 16 5 17.5M23 12C24.2 13.5 24.2 16 23 17.5"
        stroke={dark ? '#140b02' : '#fde047'}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Speed Boost Active Power Emblem. */
export function SpeedBoostPowerIcon({
  size = 22,
  dark = false,
}: {
  size?: number
  dark?: boolean
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M6 19L12 14L6 9"
        stroke={dark ? '#140b02' : '#f3e8ff'}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13 19L19 14L13 9"
        stroke={dark ? '#3b2004' : '#fde047'}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20 19L24.5 14L20 9"
        stroke={dark ? '#140b02' : '#d8b4fe'}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Sculpted Infinity Loop Badge (centered inside a square 24x24 optical box for clean alignment). */
export function InfinityBadgeIcon({
  size = 16,
  color = '#7dd3fc',
}: {
  size?: number
  color?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="block shrink-0"
    >
      <path
        d="M6.8 16C4.1 16 2 14.2 2 12C2 9.8 4.1 8 6.8 8C9.6 8 11.1 10.4 12 12C12.9 13.6 14.4 16 17.2 16C19.9 16 22 14.2 22 12C22 9.8 19.9 8 17.2 8C14.4 8 12.9 10.4 12 12C11.1 13.6 9.6 16 6.8 16Z"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Crisp Emerald Check Seal Icon. */
export function CheckSealIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="9" cy="9" r="7.5" fill="#10b981" stroke="#a7f3d0" strokeWidth="1.2" />
      <path
        d="M5.5 9.2L7.8 11.5L12.6 6.7"
        stroke="#022c22"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Bold Victorian Play Triangle Emblem for Send Round / Next Round. */
export function PlayWaveIcon({ size = 24, color = '#041c17' }: { size?: number; color?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="14" cy="14" r="11.5" stroke={color} strokeOpacity="0.28" strokeWidth="1.4" />
      <path
        d="M10.2 7.8L21.4 14L10.2 20.2V7.8Z"
        fill={color}
        stroke="#e6fff7"
        strokeOpacity="0.55"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Ornate Circular Auto-Next Wave Loop Emblem. */
export function AutoLoopIcon({ size = 22, active = false }: { size?: number; active?: boolean }) {
  const stroke = active ? '#f8fffd' : '#f3e5c3'
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M6.5 11.5A6.8 6.8 0 0 1 18.8 8.2M19.5 14.5A6.8 6.8 0 0 1 7.2 17.8"
        stroke={stroke}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M18.8 4.8V8.8H14.8"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.2 21.2V17.2H11.2"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="13" cy="13" r="1.8" fill={stroke} />
    </svg>
  )
}

/** Speed Multiplier Chevrons Icon (centered in a square 26x26 box so 1x/2x/3x match Auto & Play icons!). */
export function SpeedChevronsIcon({ speed, size = 22 }: { speed: 1 | 2 | 3; size?: number }) {
  const color = speed === 3 ? '#1b1104' : speed === 2 ? '#f3ebd8' : '#e8cf8a'
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden="true"
      className="block shrink-0"
    >
      {speed === 1 && (
        <path
          d="M10 6.5L17.5 13L10 19.5"
          stroke={color}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {speed === 2 && (
        <>
          <path
            d="M6.5 6.5L13 13L6.5 19.5"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13.5 6.5L20 13L13.5 19.5"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {speed === 3 && (
        <>
          <path
            d="M3.5 6.5L9 13L3.5 19.5"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.2 6.5L15.7 13L10.2 19.5"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17 6.5L22.5 13L17 19.5"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  )
}

/** Tied Victorian Coin-Pouch Icon for Sell Tower buttons. */
export function SellCoinBagIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M9.5 4.5H14.5L13.2 8H10.8L9.5 4.5Z"
        fill="#d97706"
        stroke="#fde68a"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 8H13.5C17 9.5 18.5 13 18 16.5C17.6 19 15.6 20.5 12 20.5C8.4 20.5 6.4 19 6 16.5C5.5 13 7 9.5 10.5 8Z"
        fill="#b45309"
        stroke="#fef08a"
        strokeWidth="1.3"
      />
      <circle cx="12" cy="14.6" r="2.8" fill="#fbbf24" stroke="#fef9c3" strokeWidth="1" />
    </svg>
  )
}

/** Sculpted 4-Tile Tower Picker Grid Icon (returns from Tower Inspector to Tower Picker). */
export function TowerGridIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" fill="#e8cf8a" fillOpacity="0.88" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" fill="#e8cf8a" fillOpacity="0.62" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" fill="#e8cf8a" fillOpacity="0.62" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" fill="#e8cf8a" fillOpacity="0.88" />
    </svg>
  )
}

/** Folded Victorian Estate Atlas Map Icon. */
export function AtlasMapIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M3.5 6.5L9 4.2L15 6.8L20.5 4.5V17.5L15 19.8L9 17.2L3.5 19.5V6.5Z"
        fill="#2b2135"
        stroke="#e8cf8a"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 4.2V17.2M15 6.8V19.8" stroke="#d4af37" strokeOpacity="0.65" strokeWidth="1.2" />
      <circle cx="12" cy="11.8" r="1.8" fill="#52bfa4" />
    </svg>
  )
}

/** Ornate Left/Right Navigation Chevron Icon. */
export function ChevronNavIcon({ dir, size = 16 }: { dir: 'left' | 'right'; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d={dir === 'left' ? 'M12.5 4.5L7 10L12.5 15.5' : 'M7.5 4.5L13 10L7.5 15.5'}
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Crisp Wrought-Iron Close Cross Icon. */
export function CloseCrossIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Ornate Upward Forge Chevron Icon for Upgrade Confirmation. */
export function UpgradeArrowIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M4.5 13.5L10 8L15.5 13.5M6.5 8.2L10 4.8L13.5 8.2"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * Live Visual Top-Down Minimap Artwork rendered directly from any HouseMapDef!
 */
export function MapPreviewThumb({
  map,
  className = 'w-full h-24',
}: {
  map: HouseMapDef
  className?: string
}) {
  const palette = BIOME_PALETTES[map.biome]
  const sx = (wx: number) => (wx + 18) * 5
  const sy = (wz: number) => (wz + 12) * 5
  const gradId = `mapVig-${map.level}`

  return (
    <svg
      viewBox="0 0 180 120"
      className={`${className} rounded-lg overflow-hidden block`}
      aria-label={`${map.name} map preview`}
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="50%" r="68%">
          <stop offset="0%" stopColor={palette.grassLight} stopOpacity="0.34" />
          <stop offset="72%" stopColor={palette.previewBg} stopOpacity="0.92" />
          <stop offset="100%" stopColor="#04070f" stopOpacity="0.98" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="180" height="120" fill={palette.previewBg} />
      <rect x="0" y="0" width="180" height="120" fill={`url(#${gradId})`} />

      {/* Subtle cartographic topographic contour rings & surveyor grid */}
      <g stroke="rgba(255,255,255,0.06)" strokeWidth="0.6">
        {[-14, -10, -6, -2, 2, 6, 10, 14].map((gx) => (
          <line key={`gx-${gx}`} x1={sx(gx)} y1="0" x2={sx(gx)} y2="120" />
        ))}
        {[-8, -4, 0, 4, 8].map((gz) => (
          <line key={`gz-${gz}`} x1="0" y1={sy(gz)} x2="180" y2={sy(gz)} />
        ))}
      </g>
      <ellipse
        cx="90"
        cy="60"
        rx="76"
        ry="48"
        fill="none"
        stroke="rgba(254,240,138,0.09)"
        strokeWidth="0.8"
        strokeDasharray="3 3"
      />
      <ellipse
        cx="90"
        cy="60"
        rx="54"
        ry="33"
        fill="none"
        stroke="rgba(254,240,138,0.07)"
        strokeWidth="0.7"
      />

      {map.waterRects?.map((r, idx) => {
        const minC = Math.min(r.c1, r.c2)
        const maxC = Math.max(r.c1, r.c2)
        const minR = Math.min(r.r1, r.r2)
        const maxR = Math.max(r.r1, r.r2)
        const x = sx((minC - 0.5) * TILE_SIZE)
        const y = sy((minR - 0.5) * TILE_SIZE)
        const w = (maxC - minC + 1) * TILE_SIZE * 5
        const h = (maxR - minR + 1) * TILE_SIZE * 5
        return (
          <rect
            key={`wr-${idx}`}
            x={x}
            y={y}
            width={w}
            height={h}
            rx="3"
            fill={palette.waterColor}
            fillOpacity="0.82"
            stroke="#e0f2fe"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
        )
      })}

      {map.paths.map((pts, pIdx) => {
        const d = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${sx(pt[0])} ${sy(pt[1])}`).join(' ')
        return (
          <g key={`p-${pIdx}`}>
            <path
              d={d}
              fill="none"
              stroke={palette.cobbleMortar}
              strokeWidth="12"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={d}
              fill="none"
              stroke={palette.previewPath}
              strokeWidth="8.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={d}
              fill="none"
              stroke={palette.laneTrim}
              strokeOpacity="0.65"
              strokeWidth="1.6"
              strokeDasharray="4 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )
      })}

      {map.landmarks.map((lm, idx) => {
        const lx = sx(lm.col * TILE_SIZE)
        const ly = sy(lm.row * TILE_SIZE)
        if (lm.kind === 'fountain') {
          return (
            <circle
              key={`lm-${idx}`}
              cx={lx}
              cy={ly}
              r="4.2"
              fill="#38bdf8"
              stroke="#e0f2fe"
              strokeWidth="1"
            />
          )
        }
        if (lm.kind === 'crypt') {
          return (
            <rect
              key={`lm-${idx}`}
              x={lx - 3.5}
              y={ly - 3.5}
              width="7"
              height="7"
              rx="1.2"
              fill="#64748b"
              stroke="#cbd5e1"
              strokeWidth="0.9"
            />
          )
        }
        if (lm.kind === 'tree') {
          return (
            <circle
              key={`lm-${idx}`}
              cx={lx}
              cy={ly}
              r="3.2"
              fill={palette.treePalette[0]}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="0.8"
            />
          )
        }
        return null
      })}

      {map.overpasses?.map((ov, idx) => {
        const bx = sx(ov.x)
        const by = sy(ov.z)
        const isNs = ov.axis === 'ns'
        return (
          <g key={`ovm-${idx}`} transform={`translate(${bx}, ${by})`}>
            <rect
              x={isNs ? -7 : -14}
              y={isNs ? -14 : -7}
              width={isNs ? 14 : 28}
              height={isNs ? 28 : 14}
              rx="2.5"
              fill={palette.previewPath}
              stroke="#fbbf24"
              strokeWidth="1.8"
            />
            <circle cx={isNs ? -6 : -11} cy={isNs ? -10 : -6} r="1.6" fill="#fef08a" />
            <circle cx={isNs ? 6 : 11} cy={isNs ? -10 : -6} r="1.6" fill="#fef08a" />
            <circle cx={isNs ? -6 : -11} cy={isNs ? 10 : 6} r="1.6" fill="#fef08a" />
            <circle cx={isNs ? 6 : 11} cy={isNs ? 10 : 6} r="1.6" fill="#fef08a" />
          </g>
        )
      })}

      {map.paths.map((pts, pIdx) => {
        const gx = sx(pts[0][0])
        const gy = sy(pts[0][1])
        return (
          <g key={`gt-${pIdx}`}>
            <circle cx={gx} cy={gy} r="6.2" fill="#38bdf8" fillOpacity="0.3" />
            <circle cx={gx} cy={gy} r="3.8" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.2" />
          </g>
        )
      })}

      <g transform={`translate(${sx(map.housePos[0])}, ${sy(map.housePos[2])})`}>
        <circle cx="0" cy="0" r="9.5" fill="#f59e0b" fillOpacity="0.28" />
        <path
          d="M-6.5 5V-1.5L0 -7.5L6.5 -1.5V5H-6.5Z"
          fill="#1e1b4b"
          stroke="#fde047"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="-2.2" y="-1" width="4.4" height="3.8" rx="0.6" fill="#fef08a" />
      </g>

      {/* Miniature Cartographic Compass Rose in bottom-right corner */}
      <g transform="translate(165, 105)" opacity="0.68">
        <circle
          cx="0"
          cy="0"
          r="8.5"
          fill="#090e1c"
          fillOpacity="0.65"
          stroke="#fbbf24"
          strokeWidth="0.8"
        />
        <polygon
          points="0,-7.5 1.8,-1.8 7.5,0 1.8,1.8 0,7.5 -1.8,1.8 -7.5,0 -1.8,-1.8"
          fill="#fde047"
        />
        <circle cx="0" cy="0" r="1.4" fill="#090e1c" />
      </g>

      {/* Sculpted Brass Cartouche Double Frame */}
      <rect
        x="1.5"
        y="1.5"
        width="177"
        height="117"
        rx="6"
        fill="none"
        stroke="#fbbf24"
        strokeOpacity="0.38"
        strokeWidth="1.4"
      />
      <rect
        x="4.5"
        y="4.5"
        width="171"
        height="111"
        rx="4"
        fill="none"
        stroke="#fef08a"
        strokeOpacity="0.16"
        strokeWidth="0.7"
      />
    </svg>
  )
}
