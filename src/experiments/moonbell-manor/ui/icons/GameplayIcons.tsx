import type { KeepsakeType, TeaType } from '../../types.ts'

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
      <path
        d="M7.2 7.2l9.6 9.6M16.8 7.2l-9.6 9.6"
        stroke="#bae6fd"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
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
