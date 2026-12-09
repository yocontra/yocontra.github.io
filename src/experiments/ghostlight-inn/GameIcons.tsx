import React from 'react'
import type { GhostArchetypeId, InnUpgradeId, KeepsakeType, RelicId, TeaType } from './types'

interface IconProps {
  size?: number
  className?: string
}

/** Illustrated custom SVG emblems for the 3 Paranormal Spirit Offerings (Soulflame Jar, Ecto Elixir, Séance Censer). */
export function TeaIcon({ type, size = 16, className = '' }: IconProps & { type: TeaType }) {
  if (type === 'amber') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        {/* Bottled Soulflame Spirit-Jar */}
        <path d="M9 3.5h6v2.5H9V3.5z" fill="#b45309" stroke="#fde68a" strokeWidth="1.4" />
        <rect
          x="6.5"
          y="6.5"
          width="11"
          height="13.5"
          rx="3.2"
          fill="#451a03"
          stroke="#fbbf24"
          strokeWidth="1.6"
        />
        <path
          d="M12 9.2c1.8 1.9 2.8 3.6 2.8 5.2a2.8 2.8 0 0 1-5.6 0c0-1.6 1-3.3 2.8-5.2z"
          fill="#f59e0b"
        />
        <path
          d="M12 12c.8.9 1.2 1.7 1.2 2.4a1.2 1.2 0 1 1-2.4 0c0-.7.4-1.5 1.2-2.4z"
          fill="#fef08a"
        />
      </svg>
    )
  }
  if (type === 'moonmint') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        {/* Corked Luminous Ecto Elixir Flask */}
        <path d="M10 3h4v2.5h-4V3z" fill="#a16207" stroke="#fde68a" strokeWidth="1.2" />
        <path
          d="M9.8 5.5h4.4v3.4l3.5 5.4a4.6 4.6 0 0 1-3.8 7.2H10.1a4.6 4.6 0 0 1-3.8-7.2l3.5-5.4V5.5z"
          fill="#0f3d3e"
          stroke="#5eead4"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M7.4 15.2h9.2a3.3 3.3 0 0 1-2.8 4.8h-3.6a3.3 3.3 0 0 1-2.8-4.8z" fill="#2dd4bf" />
        <circle cx="10.8" cy="14" r="1.1" fill="#99f6e4" />
        <circle cx="13.8" cy="12.2" r="0.85" fill="#99f6e4" />
      </svg>
    )
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Smoldering Gothic Séance Incense Censer */}
      <path
        d="M12 3v3.2M9 7.8l3-1.6 3 1.6"
        stroke="#fbbf24"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="14.2" r="5.6" fill="#4c1027" stroke="#fda4af" strokeWidth="1.6" />
      <path d="M6.8 14.2h10.4" stroke="#fbbf24" strokeWidth="1.5" />
      <circle cx="12" cy="14.2" r="2.1" fill="#fb7185" />
      <path
        d="M15.8 7.2c1.2-.8 1.5-2 .6-3M8.2 7.2c-1.2-.8-1.5-2-.6-3"
        stroke="#e879f9"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Illustrated custom SVG emblems for the 4 Lost Keepsakes (zero emojis). */
export function KeepsakeIcon({
  type,
  size = 16,
  className = '',
}: IconProps & { type: KeepsakeType }) {
  if (type === 'compass') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="12" cy="13" r="7.8" fill="#451a03" stroke="#fbbf24" strokeWidth="1.8" />
        <circle cx="12" cy="4" r="1.6" stroke="#fbbf24" strokeWidth="1.5" />
        <polygon points="12,7.5 14.3,13 12,18.5 9.7,13" fill="#f59e0b" />
        <polygon points="12,7.5 14.3,13 12,13 9.7,13" fill="#ef4444" />
        <circle cx="12" cy="13" r="1.2" fill="#fef3c7" />
      </svg>
    )
  }
  if (type === 'musicbox') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <rect
          x="4"
          y="11"
          width="16"
          height="9"
          rx="2"
          fill="#831843"
          stroke="#f9a8d4"
          strokeWidth="1.6"
        />
        <path
          d="M5 11l3-5h8l3 5"
          fill="#be185d"
          stroke="#f9a8d4"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M11 8V4.5l4-1v3.2"
          stroke="#fde68a"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="9.8" cy="8.3" r="1.3" fill="#fde68a" />
        <circle cx="14" cy="7.2" r="1.2" fill="#fde68a" />
      </svg>
    )
  }
  if (type === 'watch') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="12" cy="13.2" r="7.5" fill="#1e1b4b" stroke="#fcd34d" strokeWidth="1.9" />
        <path d="M10 3.5h4M12 3.5v2" stroke="#fcd34d" strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M12 9.2v4l2.8 1.6"
          stroke="#fde68a"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  // Moon Locket
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8.5 4.5C9.5 3 14.5 3 15.5 4.5"
        stroke="#93c5fd"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="13.5" r="7" fill="#1e3a8a" stroke="#93c5fd" strokeWidth="1.8" />
      <path d="M13.5 9.2a4.4 4.4 0 1 0 3.3 6.2 3.5 3.5 0 1 1-3.3-6.2z" fill="#e0f2fe" />
    </svg>
  )
}

/** Illustrated Spectral Bell SVG icon. */
export function SpectralBellIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 4a5 5 0 0 0-5 5v4.2L5.2 16a1 1 0 0 0 .8 1.5h12a1 1 0 0 0 .8-1.5L17 13.2V9a5 5 0 0 0-5-5z"
        fill="#0f766e"
        stroke="#99f6e4"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9.8 18a2.2 2.2 0 0 0 4.4 0"
        stroke="#fde68a"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M4 9.5a8.5 8.5 0 0 1 2-4M20 9.5a8.5 8.5 0 0 0-2-4"
        stroke="#5eead4"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Illustrated Harmony Heart icon (filled or empty for Guestbook bonds). */
export function HarmonyHeartIcon({
  size = 14,
  filled = true,
  className = '',
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 20.4l-1.4-1.3C5.4 14.5 2.5 11.8 2.5 8.4A4.9 4.9 0 0 1 7.4 3.5c1.8 0 3.5.9 4.6 2.3 1.1-1.4 2.8-2.3 4.6-2.3a4.9 4.9 0 0 1 4.9 4.9c0 3.4-2.9 6.1-8.1 10.7L12 20.4z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Illustrated Midnight Clock icon. */
export function TimerClockIcon({ size = 14, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8.5" fill="#1e1b4b" stroke="#fbbf24" strokeWidth="1.8" />
      <path
        d="M12 7.5v4.8l3.2 2"
        stroke="#fde68a"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Illustrated Crescent Moon-Shard crystal currency icon. */
export function MoonShardIcon({ size = 15, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M14.8 3.6a8.2 8.2 0 1 0 6.1 12.2 6.4 6.4 0 1 1-6.1-12.2z"
        fill="#fbbf24"
        stroke="#fef3c7"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M17.5 6.5l.8 1.7 1.7.7-1.7.7-.8 1.7-.8-1.7-1.7-.7 1.7-.7.8-1.7z" fill="#99f6e4" />
    </svg>
  )
}

/** Illustrated Mastery Star Medallion (filled or hollow). */
export function StarMedallionIcon({
  size = 18,
  filled = true,
  className = '',
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2.8l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.7l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 2.8z"
        fill={filled ? '#fbbf24' : '#1e1b4b'}
        stroke={filled ? '#fef3c7' : '#64748b'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Illustrated Check Seal for owned upgrades & claimed contracts. */
export function CheckSealIcon({ size = 15, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" fill="#065f46" stroke="#6ee7b7" strokeWidth="1.8" />
      <path
        d="M8.2 12.2l2.6 2.6 5.2-5.4"
        stroke="#ecfdf5"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Illustrated Gothic Wax Seal Crest for Daily Contracts. */
export function ContractCrestIcon({ size = 14, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="12,2.5 14.8,9.2 21.5,12 14.8,14.8 12,21.5 9.2,14.8 2.5,12 9.2,9.2"
        fill="#fbbf24"
        stroke="#fef3c7"
        strokeWidth="1.2"
      />
    </svg>
  )
}

/** Illustrated Poltergeist Swirl badge. */
export function PoltergeistIcon({ size = 15, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 4a8 8 0 1 0 8 8c0-3.3-2.7-6-6-6a4 4 0 1 0 4 4"
        stroke="#e879f9"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2" fill="#f5d0fe" />
    </svg>
  )
}

/** Illustrated Upgrade Blueprint Icons for the 4 3D Inn Restorations. */
export function UpgradeIcon({ id, size = 18, className = '' }: IconProps & { id: InnUpgradeId }) {
  if (id === 'copperKettle') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M7 9h10l1.5 8.5a2 2 0 0 1-2 2.5h-9a2 2 0 0 1-2-2.5L7 9z"
          fill="#b45309"
          stroke="#fde68a"
          strokeWidth="1.6"
        />
        <path d="M9 9V6.5a3 3 0 0 1 6 0V9" stroke="#fbbf24" strokeWidth="1.7" />
        <path d="M17.5 11.5l3-1.5" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  }
  if (id === 'gramophone') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <rect
          x="5"
          y="15"
          width="14"
          height="5"
          rx="1.2"
          fill="#78350f"
          stroke="#fbbf24"
          strokeWidth="1.5"
        />
        <path
          d="M9 15v-3.5c0-1.5 1.5-2.5 3-3l5-3.5 1.8 5.2-6.3 2"
          fill="#d97706"
          stroke="#fef3c7"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  if (id === 'spiritCat') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M6 10V5.5l3.5 2.5h5L18 5.5V10a6 6 0 1 1-12 0z"
          fill="#7c3aed"
          stroke="#ddd6fe"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="9.8" cy="12" r="1.1" fill="#5eead4" />
        <circle cx="14.2" cy="12" r="1.1" fill="#5eead4" />
        <path d="M11 14.5l1 1 1-1" stroke="#fda4af" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    )
  }
  // Chandelier
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 3v7M5 13h14M7 13v2.5M12 13v3M17 13v2.5"
        stroke="#fbbf24"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="7" cy="10.8" r="1.5" fill="#fde68a" />
      <circle cx="12" cy="9.8" r="1.5" fill="#fde68a" />
      <circle cx="17" cy="10.8" r="1.5" fill="#fde68a" />
      <polygon points="12,20 10.3,17.2 13.7,17.2" fill="#93c5fd" />
    </svg>
  )
}

/**
 * Illustrated Celestial Starlight Halo Blessing Seal (used for multi-step Blessed offerings).
 * Distinct pearlescent ivory-and-gold haloed 8-point starburst silhouette so it is
 * unmistakable from the orange-amber Soulflame Jar icon.
 */
export function HearthBlessIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Radiant Celestial Halo Ring */}
      <circle
        cx="12"
        cy="12"
        r="9.2"
        fill="#1b1738"
        fillOpacity="0.88"
        stroke="#fef9c3"
        strokeWidth="1.5"
      />
      <circle
        cx="12"
        cy="12"
        r="6.6"
        stroke="#93c5fd"
        strokeOpacity="0.7"
        strokeWidth="1"
        strokeDasharray="2.2 2"
      />
      {/* Diagonal minor starlight rays */}
      <path
        d="M7.2 7.2l9.6 9.6M16.8 7.2l-9.6 9.6"
        stroke="#bae6fd"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      {/* Primary crisp 4-point Celestial Starburst */}
      <path
        d="M12 3.4l2.1 6.5L20.6 12l-6.5 2.1L12 20.6l-2.1-6.5L3.4 12l6.5-2.1L12 3.4z"
        fill="#fefce8"
        stroke="#fde047"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.1" fill="#ffffff" />
    </svg>
  )
}

/** Six bespoke illustrated Manor Relic Charms (each Relic has its own hand-crafted vector emblem). */
export function RelicCharmIcon({
  id,
  size = 18,
  color = '#fbbf24',
  className = '',
}: IconProps & { id?: RelicId; color?: string }) {
  if (id === 'hearthTongs') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M5 19.5L11.5 11.5M19 19.5L12.5 11.5"
          stroke="#fbbf24"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M9 6.5c0 2.5 1.4 4.2 3 5 1.6-.8 3-2.5 3-5"
          stroke="#fde68a"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="12" cy="7.2" r="2.7" fill="#f59e0b" />
        <circle cx="12" cy="7.2" r="1.3" fill="#fef9c3" />
      </svg>
    )
  }
  if (id === 'silverClapper') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M12 4.5a4.5 4.5 0 0 0-4.5 4.5v3.8L5.8 15.5h12.4l-1.7-2.7V9A4.5 4.5 0 0 0 12 4.5z"
          fill="#134e4a"
          stroke="#5eead4"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="18.2" r="2" fill="#e2e8f0" stroke="#99f6e4" strokeWidth="1.2" />
        <path
          d="M3.2 10.5c.3-2 1.2-3.6 2.6-4.8M20.8 10.5c-.3-2-1.2-3.6-2.6-4.8"
          stroke="#2dd4bf"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  if (id === 'quicksilverVelvet') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M5 15.5h11.5c1.6 0 2.8-1 2.8-2.2 0-1-.7-1.8-1.9-2.1l-3.4-.8-1.5-2.6-3.2 2.2-3.1-.8-1.2 6.3z"
          fill="#1e3a8a"
          stroke="#93c5fd"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 9.2L4.2 6.5M7.2 11.4L3 10.2"
          stroke="#e0f2fe"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M4.5 18.2h13" stroke="#38bdf8" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    )
  }
  if (id === 'soulSiphon') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M8.5 4.2C9.8 2.8 14.2 2.8 15.5 4.2"
          stroke="#fde68a"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M12 20.5c-4.2-3-6.5-5.6-6.5-8.5a4 4 0 0 1 6.5-3.1A4 4 0 0 1 18.5 12c0 2.9-2.3 5.5-6.5 8.5z"
          fill="#065f46"
          stroke="#6ee7b7"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12.6" r="2.2" fill="#a7f3d0" />
      </svg>
    )
  }
  if (id === 'gildedLedger') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={`block shrink-0 ${className}`}
        aria-hidden="true"
      >
        <rect
          x="5.2"
          y="3"
          width="13.6"
          height="16"
          rx="2.2"
          fill="#7f1d1d"
          stroke="#fbbf24"
          strokeWidth="1.6"
        />
        <path d="M8.2 3.4v15.2" stroke="#fde68a" strokeWidth="1.4" />
        <polygon
          points="13.4,7.6 14.4,9.9 16.8,10.6 14.4,11.4 13.4,13.7 12.4,11.4 10,10.6 12.4,9.9"
          fill="#fde68a"
        />
        <path d="M14.5 19.1v2.3l1.5-1 1.5 1v-2.3" fill="#f59e0b" />
      </svg>
    )
  }
  if (id === 'wardAmulet') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <polygon
          points="12,2.8 19,8.8 16.5,19.8 7.5,19.8 5,8.8"
          fill="#4c1d95"
          stroke="#d8b4fe"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <polygon
          points="12,6 15.8,9.8 14,17.2 10,17.2 8.2,9.8"
          fill="#a855f7"
          stroke="#f3e8ff"
          strokeWidth="1.2"
        />
        <circle cx="12" cy="11.5" r="1.8" fill="#fef08a" />
      </svg>
    )
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="12,2.5 19.5,9.5 12,21.5 4.5,9.5"
        fill={color}
        fillOpacity="0.28"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon points="12,6.2 15.5,10 12,17.2 8.5,10" fill={color} />
    </svg>
  )
}

/** Crisp vector Left Chevron icon optically centered in its 24x24 frame. */
export function ChevronLeftIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M14.75 5.5L8.75 12L14.75 18.5"
        stroke="currentColor"
        strokeWidth="2.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Crisp vector Right Chevron icon optically centered in its 24x24 frame. */
export function ChevronRightIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M9.25 5.5L15.25 12L9.25 18.5"
        stroke="currentColor"
        strokeWidth="2.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Crisp vector Right Arrow icon for multi-step ritual medallions. */
export function ArrowRightIcon({ size = 15, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M4.5 12H19M13.5 6.5L19 12L13.5 17.5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Crisp vector Plus icon for two-course Duo Ritual medallions. */
export function PlusIcon({ size = 14, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M12 5.5V18.5M5.5 12H18.5"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Crisp vector Checkmark icon for modal confirmation buttons. */
export function CheckIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M5 12.2L9.8 17L19 7"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Crisp vector Menu icon for the top-right HUD capsule. */
export function MenuBarsIcon({ size = 14, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M4.5 7H19.5M4.5 12H19.5M4.5 17H19.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Crisp vector Dash wind-gust emblem for mobile Dash control. */
export function DashWindIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M3.5 9.5H15.5C17.4 9.5 18.8 8.2 18.8 6.5C18.8 4.9 17.5 3.8 16 3.8C14.7 3.8 13.7 4.6 13.4 5.7M3.5 13.5H18.5C20.2 13.5 21.3 14.6 21.3 16.2C21.3 17.8 20.1 19 18.5 19C17.1 19 16 18.1 15.7 16.9M3.5 17.2H11.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Crisp four-point starlight emblem for context-smart Act touch button. */
export function SparkleActIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M12 3.2L14.2 9.8L20.8 12L14.2 14.2L12 20.8L9.8 14.2L3.2 12L9.8 9.8L12 3.2Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * Bespoke Hero Emblem: Ghostlight Inn Victorian Wrought-Iron Lantern & Crescent Crest.
 * Anchors the Title Screen with museum-grade custom vector artwork.
 */
export function ManorLanternCrest({ size = 56, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="lanternGlow" cx="50%" cy="52%" r="48%">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.52" />
          <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="34" r="28" fill="url(#lanternGlow)" />
      {/* Outer Ornamental Crescent Halo */}
      <path
        d="M46.5 16.5A20 20 0 1 0 49 44.5a15.8 15.8 0 1 1-2.5-28z"
        fill="#fbbf24"
        fillOpacity="0.24"
        stroke="#fbbf24"
        strokeWidth="1.4"
      />
      {/* Wrought-Iron Top Hook & Cap */}
      <path
        d="M32 7.5v5.5M28 9.5a4 4 0 0 1 8 0"
        stroke="#fde68a"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M22.5 21.5L32 13l9.5 8.5H22.5z"
        fill="#271c3d"
        stroke="#fbbf24"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* Glass Lantern Cage */}
      <path
        d="M24 21.5h16l-2.2 21.5H26.2L24 21.5z"
        fill="#1e1533"
        stroke="#fbbf24"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M32 21.5v21.5M25.2 31.5h13.6"
        stroke="#fbbf24"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
      {/* Luminous Ghostlight Spirit Flame */}
      <path
        d="M32 25.5c3.2 3.4 4.8 6.4 4.8 9.4a4.8 4.8 0 1 1-9.6 0c0-3 1.6-6 4.8-9.4z"
        fill="#f59e0b"
      />
      <path
        d="M32 29.8c1.5 1.8 2.2 3.3 2.2 4.8a2.2 2.2 0 1 1-4.4 0c0-1.5.7-3 2.2-4.8z"
        fill="#fef9c3"
      />
      {/* Base Finial & Side Scrollwork */}
      <path
        d="M24.5 43h15l-3.5 5h-8l-3.5-5zM32 48v4.5"
        fill="#271c3d"
        stroke="#fbbf24"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Flanking Starlight Motes */}
      <polygon
        points="13,22 14.3,24.8 17,26 14.3,27.2 13,30 11.7,27.2 9,26 11.7,24.8"
        fill="#5eead4"
      />
      <polygon
        points="51.5,24 52.6,26.4 55,27.5 52.6,28.6 51.5,31 50.4,28.6 48,27.5 50.4,26.4"
        fill="#fde68a"
      />
    </svg>
  )
}

/** Delicate embossed Victorian antique-gold horizontal filigree divider. */
export function VictorianRule({ className = '' }: { className?: string }) {
  return (
    <div
      className={`w-full flex items-center justify-center gap-2 ${className}`}
      aria-hidden="true"
    >
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#c89643]/45 to-[#f3d189]/75" />
      <svg width="26" height="12" viewBox="0 0 26 12" fill="none">
        <path
          d="M2 6C5 6 7 3.5 13 6C19 3.5 21 6 24 6C21 6 19 8.5 13 6C7 8.5 5 6 2 6Z"
          stroke="#c89643"
          strokeWidth="1.1"
          fill="#c89643"
          fillOpacity="0.22"
        />
        <polygon
          points="13,1 15.6,6 13,11 10.4,6"
          fill="#f3d189"
          stroke="#8c5d1a"
          strokeWidth="0.8"
        />
      </svg>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#c89643]/45 to-[#f3d189]/75" />
    </div>
  )
}

/**
 * Ornate Victorian recessed brass double-border & scrolled corner filigree
 * framing every Ghostlight Inn modal sheet cohesively.
 */
export function SheetCornerFiligree() {
  return (
    <div
      className="[@media(max-height:450px)]:hidden pointer-events-none absolute inset-[6px] rounded-[11px] border border-[#c89643]/30 z-0"
      aria-hidden="true"
    >
      {/* Top & bottom centered brass diamond studs */}
      <svg
        width="18"
        height="8"
        viewBox="0 0 18 8"
        fill="none"
        className="absolute -top-[4px] left-1/2 -translate-x-1/2"
      >
        <polygon
          points="9,0.5 16.5,4 9,7.5 1.5,4"
          fill="#181128"
          stroke="#d4a24c"
          strokeWidth="1.1"
        />
        <circle cx="9" cy="4" r="1.4" fill="#f6da92" />
      </svg>
      <svg
        width="18"
        height="8"
        viewBox="0 0 18 8"
        fill="none"
        className="absolute -bottom-[4px] left-1/2 -translate-x-1/2"
      >
        <polygon
          points="9,0.5 16.5,4 9,7.5 1.5,4"
          fill="#110c1e"
          stroke="#d4a24c"
          strokeWidth="1.1"
        />
        <circle cx="9" cy="4" r="1.4" fill="#f6da92" />
      </svg>
      {(
        [
          '-top-[1px] -left-[1px]',
          '-top-[1px] -right-[1px] -scale-x-100',
          '-bottom-[1px] -left-[1px] -scale-y-100',
          '-bottom-[1px] -right-[1px] -scale-x-100 -scale-y-100',
        ] as const
      ).map((pos, i) => (
        <svg
          key={i}
          width="28"
          height="28"
          viewBox="0 0 28 28"
          fill="none"
          className={`absolute ${pos} text-[#d4a24c]`}
        >
          <path
            d="M2 22V9C2 5.1 5.1 2 9 2H22"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M6.5 16V10.5C6.5 8.3 8.3 6.5 10.5 6.5H16"
            stroke="currentColor"
            strokeOpacity="0.55"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <polygon points="6.2,6.2 9.4,7.4 7.4,9.4" fill="#f6da92" />
          <circle cx="21.5" cy="2" r="1.3" fill="currentColor" fillOpacity="0.7" />
          <circle cx="2" cy="21.5" r="1.3" fill="currentColor" fillOpacity="0.7" />
        </svg>
      ))}
    </div>
  )
}

/**
 * Five bespoke illustrated Cameo Portrait Medallions for the Ghost Guestbook Ledger,
 * faithfully matching each 3D apparition's signature silhouette and glow.
 */
export function GhostPortraitBadge({
  archetype,
  size = 42,
  className = '',
}: IconProps & { archetype: GhostArchetypeId }) {
  if (archetype === 'gentleman') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="22" cy="22" r="20" fill="#211538" stroke="#d97706" strokeWidth="1.8" />
        {/* Crooked Stovepipe Hat */}
        <path d="M12 17.5h20v2.4H12v-2.4z" fill="#120c21" stroke="#fbbf24" strokeWidth="1" />
        <path
          d="M15.5 7.5l13 1-1.2 9.2h-11l-.8-10.2z"
          fill="#18102b"
          stroke="#fbbf24"
          strokeWidth="1.1"
        />
        <path d="M16 15.5h11.5" stroke="#d97706" strokeWidth="1.6" />
        {/* Pale Victorian Head, Glowing Amber Eyes & Mustache */}
        <circle cx="22" cy="26" r="7.2" fill="#cbd5e1" />
        <circle cx="19.3" cy="24.8" r="1.6" fill="#f59e0b" />
        <circle cx="24.7" cy="24.8" r="1.6" fill="#f59e0b" />
        <circle cx="24.7" cy="24.8" r="3" stroke="#fbbf24" strokeWidth="1.1" />
        <path
          d="M17.2 28.6c1.8-1.4 3.4-.6 4.8-.6s3-.8 4.8.6"
          stroke="#f8fafc"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Crimson Cravat */}
        <polygon points="18.5,33.5 25.5,33.5 22,38.5" fill="#9f1239" />
      </svg>
    )
  }
  if (archetype === 'countess') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="22" cy="22" r="20" fill="#2e1028" stroke="#fb7185" strokeWidth="1.8" />
        {/* Flowing Gothic Veil */}
        <path
          d="M11 36c0-13 4.2-22 11-22s11 9 11 22"
          fill="#4c1038"
          stroke="#fda4af"
          strokeWidth="1.3"
        />
        {/* Orbiting Candle Crown Motes */}
        <circle cx="13.5" cy="12" r="2" fill="#fda4af" />
        <circle cx="22" cy="8.5" r="2.3" fill="#fef08a" />
        <circle cx="30.5" cy="12" r="2" fill="#fda4af" />
        {/* Porcelain Face & Rose Crescent Eyes */}
        <ellipse cx="22" cy="25.5" rx="6.6" ry="7.6" fill="#e9d5e8" />
        <path
          d="M17.8 24.5c1-1.2 2.2-1.2 3.2 0M23 24.5c1-1.2 2.2-1.2 3.2 0"
          stroke="#e11d48"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M19.8 29.2c1.2.8 3.2.8 4.4 0"
          stroke="#9f1239"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  if (archetype === 'sailor') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="22" cy="22" r="20" fill="#0d2b30" stroke="#2dd4bf" strokeWidth="1.8" />
        {/* Mark-V Copper Diving Helmet */}
        <circle cx="22" cy="22.5" r="11.5" fill="#925e25" stroke="#fbbf24" strokeWidth="1.5" />
        {/* Glowing Teal Front Viewport & Grille */}
        <circle cx="22" cy="22.5" r="6.8" fill="#0f766e" stroke="#fde68a" strokeWidth="1.5" />
        <path d="M22 15.8v13.4M15.2 22.5h13.6" stroke="#d97706" strokeWidth="1.4" />
        <circle cx="19.6" cy="21.5" r="1.5" fill="#99f6e4" />
        <circle cx="24.4" cy="21.5" r="1.5" fill="#99f6e4" />
        {/* Rising Abyssal Bubbles */}
        <circle cx="33.5" cy="11.5" r="2" stroke="#5eead4" strokeWidth="1.2" />
        <circle cx="10.5" cy="13" r="1.4" stroke="#5eead4" strokeWidth="1.2" />
      </svg>
    )
  }
  if (archetype === 'bookworm') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="22" cy="22" r="20" fill="#1d1138" stroke="#a855f7" strokeWidth="1.8" />
        {/* Deep Scholar Hood */}
        <path
          d="M10.5 36.5L14 14.5L22 8.5L30 14.5L33.5 36.5"
          fill="#3b1d70"
          stroke="#c4b5fd"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Shadowed Face & Glowing Star Spectacles */}
        <ellipse cx="22" cy="23.5" rx="6.6" ry="7.4" fill="#0c071a" />
        <circle cx="19" cy="23" r="2.7" stroke="#fbbf24" strokeWidth="1.3" />
        <circle cx="25" cy="23" r="2.7" stroke="#fbbf24" strokeWidth="1.3" />
        <circle cx="19" cy="23" r="1.2" fill="#e9d5ff" />
        <circle cx="25" cy="23" r="1.2" fill="#e9d5ff" />
        {/* Miniature Open Grimoire */}
        <path
          d="M14.5 33.5l7.5 2.2 7.5-2.2v4l-7.5 2-7.5-2v-4z"
          fill="#e2d9c5"
          stroke="#a855f7"
          strokeWidth="1.1"
        />
      </svg>
    )
  }
  if (archetype === 'automaton') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="22" cy="22" r="20" fill="#2a190d" stroke="#f59e0b" strokeWidth="1.8" />
        {/* Brass Boiler Cap & Steam Vent */}
        <path d="M14 16.5h16v2.2H14v-2.2z" fill="#92400e" stroke="#fde68a" strokeWidth="1" />
        <path d="M16 16.5a6 6 0 0 1 12 0" fill="#b45309" stroke="#fde68a" strokeWidth="1.1" />
        {/* Riveted Brass Automaton Head */}
        <rect
          x="13.5"
          y="18.5"
          width="17"
          height="14.5"
          rx="4.5"
          fill="#78350f"
          stroke="#fbbf24"
          strokeWidth="1.4"
        />
        {/* Glowing Optical Visor Slit */}
        <rect
          x="16"
          y="22.5"
          width="12"
          height="5"
          rx="2.5"
          fill="#180d06"
          stroke="#fde68a"
          strokeWidth="1"
        />
        <circle cx="19.2" cy="25" r="1.6" fill="#fef08a" />
        <circle cx="24.8" cy="25" r="1.6" fill="#fef08a" />
        {/* Side Brass Steam Valves & Gear */}
        <circle cx="11.2" cy="25" r="2" fill="#d97706" />
        <circle cx="32.8" cy="25" r="2" fill="#d97706" />
        <circle
          cx="22"
          cy="36.2"
          r="2.6"
          stroke="#fbbf24"
          strokeWidth="1.4"
          strokeDasharray="2 1.5"
        />
      </svg>
    )
  }
  if (archetype === 'botanist') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="22" cy="22" r="20" fill="#0d2922" stroke="#34d399" strokeWidth="1.8" />
        {/* Wide Wavy Botanical Sun-Bonnet */}
        <ellipse
          cx="22"
          cy="17.5"
          rx="14.5"
          ry="5"
          fill="#0f5c4e"
          stroke="#6ee7b7"
          strokeWidth="1.3"
        />
        <path d="M14.5 16.5a7.5 6.5 0 0 1 15 0" fill="#115e59" stroke="#6ee7b7" strokeWidth="1.2" />
        {/* Glowing Blossom Accent */}
        <circle cx="28.5" cy="14" r="2.6" fill="#fef08a" />
        <circle cx="15" cy="14.5" r="2.1" fill="#5eead4" />
        {/* Moonlit Sage Face & Jade Eyes */}
        <ellipse cx="22" cy="26.5" rx="6.6" ry="7.4" fill="#cfe2d4" />
        <circle cx="19.3" cy="25.8" r="1.6" fill="#059669" />
        <circle cx="24.7" cy="25.8" r="1.6" fill="#059669" />
        <path
          d="M19.5 29.8c1.4 1 3.6 1 5 0"
          stroke="#0f766e"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  if (archetype === 'musician') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="22" cy="22" r="20" fill="#16183b" stroke="#60a5fa" strokeWidth="1.8" />
        {/* Swept Silver Composer Hair & High Opera Collar */}
        <path d="M12 22c0-7 4-12 10-12s10 5 10 12" fill="#cbd5e1" />
        <path d="M11 36l4-10h14l4 10" fill="#1e1b4b" stroke="#fbbf24" strokeWidth="1.2" />
        {/* Pale Face + Ivory Half-Opera Mask */}
        <ellipse cx="22" cy="24" rx="6.8" ry="7.8" fill="#c7cde0" />
        <path
          d="M22 16.2a6.8 7.8 0 0 1 6.8 7.8 6.8 7.8 0 0 1-6.8 7.8V16.2z"
          fill="#f5efe0"
          stroke="#d97706"
          strokeWidth="1.1"
        />
        <circle cx="19.2" cy="23.5" r="1.5" fill="#60a5fa" />
        <circle cx="24.8" cy="23.5" r="1.5" fill="#f59e0b" />
        {/* Floating Golden Musical Note */}
        <path
          d="M32 14.5v-5l4-1v4.8"
          stroke="#fde68a"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="30.8" cy="15" r="1.5" fill="#fde68a" />
      </svg>
    )
  }
  if (archetype === 'chef') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="22" cy="22" r="20" fill="#32141f" stroke="#fbbf24" strokeWidth="1.8" />
        {/* Tall Puffy Chef Toque Hat */}
        <path
          d="M14.5 18.5c-2.5-1-3-5 0-6.5 1.2-3 4.5-4.5 7.5-4.5s6.3 1.5 7.5 4.5c3 1.5 2.5 5.5 0 6.5h-15z"
          fill="#f5efe4"
          stroke="#d97706"
          strokeWidth="1.2"
        />
        <rect
          x="15"
          y="17.5"
          width="14"
          height="3.2"
          fill="#e7decb"
          stroke="#9f1239"
          strokeWidth="1"
        />
        {/* Jolly Rosy Face, Amber Eyes & Handlebar Mustache */}
        <circle cx="22" cy="27" r="7.2" fill="#e8cbb6" />
        <circle cx="19.3" cy="25.5" r="1.5" fill="#d97706" />
        <circle cx="24.7" cy="25.5" r="1.5" fill="#d97706" />
        <path
          d="M16.5 29.2c1.8-1.5 3.6-.5 5.5-.5s3.7-1 5.5.5"
          stroke="#ffffff"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Burgundy Neckerchief */}
        <polygon points="17.5,34 26.5,34 22,38.5" fill="#9f1239" />
      </svg>
    )
  }
  // VIP: Eclipse Sovereign
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="22" cy="22" r="20" fill="#1d1336" stroke="#fbbf24" strokeWidth="2" />
      {/* Golden Solar Corona */}
      <circle cx="22" cy="24" r="11.5" stroke="#fbbf24" strokeWidth="2" strokeDasharray="3 2.5" />
      {/* Obsidian Solar Eclipse Mask */}
      <circle cx="22" cy="24" r="8.2" fill="#0c0818" stroke="#f59e0b" strokeWidth="1.6" />
      {/* Fractured Crown */}
      <path
        d="M14.5 14.5l2.5-5 5 3.5 5-3.5 2.5 5h-15z"
        fill="#fbbf24"
        stroke="#fef3c7"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* Celestial Eye Slits */}
      <path
        d="M17.5 23.5h3.2M23.3 23.5h3.2"
        stroke="#fef08a"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Orbiting Teal Moons */}
      <circle cx="10" cy="25" r="2.1" fill="#2dd4bf" />
      <circle cx="34" cy="25" r="2.1" fill="#2dd4bf" />
    </svg>
  )
}

/** Five bespoke Manor Wing Architectural Emblems matching each room's unique identity. */
export function WingEmblemIcon({
  shift,
  size = 22,
  className = '',
}: IconProps & { shift: number }) {
  if (shift === 2) {
    // Moonlit Conservatory: Glasshouse Arch & Moon-Fern
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path d="M5 19V11a7 7 0 0 1 14 0v8H5z" fill="#0f3d3e" stroke="#5eead4" strokeWidth="1.6" />
        <path
          d="M12 19V9.5M12 14.5l3.2-2.2M12 12.5l-3.2-2.2"
          stroke="#99f6e4"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  if (shift === 3) {
    // Arcane Library: Stacked Tomes & Reading Lamp
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <rect
          x="4.5"
          y="5"
          width="4.2"
          height="14"
          rx="1"
          fill="#581c87"
          stroke="#d8b4fe"
          strokeWidth="1.4"
        />
        <rect
          x="9.8"
          y="7"
          width="4.2"
          height="12"
          rx="1"
          fill="#1e3a8a"
          stroke="#93c5fd"
          strokeWidth="1.4"
        />
        <rect
          x="15.1"
          y="5.8"
          width="4.2"
          height="13.2"
          rx="1"
          fill="#881337"
          stroke="#fda4af"
          strokeWidth="1.4"
        />
      </svg>
    )
  }
  if (shift === 4) {
    // Phantom Banquet Hall: Heraldic Velvet Banner & Chalice
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M6 4.5h12v11.5l-6 4-6-4V4.5z"
          fill="#6b1230"
          stroke="#fbbf24"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <polygon
          points="12,7.5 13.4,10.5 16.2,11.5 13.4,12.5 12,15.5 10.6,12.5 7.8,11.5 10.6,10.5"
          fill="#fde68a"
        />
      </svg>
    )
  }
  if (shift === 5) {
    // Grand Starlight Atrium: Brass Astrolabe & Stars
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="7.5" fill="#171b3d" stroke="#fbbf24" strokeWidth="1.6" />
        <ellipse
          cx="12"
          cy="12"
          rx="7.5"
          ry="3.2"
          stroke="#5eead4"
          strokeWidth="1.3"
          transform="rotate(-28 12 12)"
        />
        <circle cx="12" cy="12" r="2.2" fill="#fde68a" />
      </svg>
    )
  }
  // Shift 1: Candlelight Parlor Candelabra
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 19.5V9M7 12c0 2.5 2.2 3.5 5 3.5s5-1 5-3.5M8.5 19.5h7"
        stroke="#fbbf24"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="12" cy="6.2" r="2" fill="#fde68a" />
      <circle cx="7" cy="9.2" r="1.6" fill="#f59e0b" />
      <circle cx="17" cy="9.2" r="1.6" fill="#f59e0b" />
    </svg>
  )
}

/** Custom Manor Trophy Crest Seal (gleaming gilded rosette when unlocked, etched pewter when locked). */
export function TrophyBadgeIcon({
  unlocked,
  size = 32,
  className = '',
}: IconProps & { unlocked: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="16"
        cy="16"
        r="13.5"
        fill={unlocked ? '#422006' : '#1b182c'}
        stroke={unlocked ? '#fbbf24' : '#475569'}
        strokeWidth="1.8"
      />
      <circle
        cx="16"
        cy="16"
        r="10.2"
        stroke={unlocked ? '#fde68a' : '#334155'}
        strokeWidth="1"
        strokeDasharray="2.5 2"
      />
      <path
        d="M11 10.5h10v3.5a5 5 0 0 1-10 0v-3.5zM16 19v3.2M12.8 22.5h6.4"
        fill={unlocked ? '#f59e0b' : 'none'}
        stroke={unlocked ? '#fef08a' : '#64748b'}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Custom Surge Event Starburst Emblem for active mid-shift twists in the top HUD. */
export function SurgeEventIcon({ size = 13, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="12,2 14.8,9.2 22,12 14.8,14.8 12,22 9.2,14.8 2,12 9.2,9.2"
        fill="#fde047"
        stroke="#f59e0b"
        strokeWidth="1.4"
      />
      <circle cx="12" cy="12" r="2.2" fill="#fffbeb" />
    </svg>
  )
}
