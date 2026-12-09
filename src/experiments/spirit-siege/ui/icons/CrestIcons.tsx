import { useId } from 'react'

const CORNER_POSITIONS = [
  'top-1.5 left-1.5',
  'top-1.5 right-1.5 -scale-x-100',
  'bottom-1.5 left-1.5 -scale-y-100',
  'bottom-1.5 right-1.5 -scale-x-100 -scale-y-100',
] as const

/** Ornate Victorian Filigree Corner Flourishes for studio-crafted modal & dock framing. */
export function OrnamentalCorners({ color = '#fbbf24' }: { color?: string }) {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      aria-hidden="true"
    >
      {CORNER_POSITIONS.map((pos) => (
        <svg
          key={pos}
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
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
  const skyId = useId()
  const goldId = useId()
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
        <radialGradient id={skyId} cx="50%" cy="34%" r="60%">
          <stop offset="0%" stopColor="#3730a3" />
          <stop offset="60%" stopColor="#172554" />
          <stop offset="100%" stopColor="#090e1c" />
        </radialGradient>
        <linearGradient id={goldId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="48%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
      </defs>
      {/* Ornate Shield Crest */}
      <path
        d="M32 3.5L56.5 11.8V31.2C56.5 46 45.4 56 32 60.5C18.6 56 7.5 46 7.5 31.2V11.8L32 3.5Z"
        fill={`url(#${skyId})`}
        stroke={`url(#${goldId})`}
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
        stroke={`url(#${goldId})`}
        strokeWidth="1.25"
      />
      <path d="M29.5 45V26H45.5V45H29.5Z" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
      <path
        d="M28.5 26L37.5 17.5L46.5 26H28.5Z"
        fill="#312e81"
        stroke={`url(#${goldId})`}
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
  const shieldId = useId()
  const trimId = useId()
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
        <radialGradient id={shieldId} cx="50%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="65%" stopColor="#065f46" />
          <stop offset="100%" stopColor="#022c22" />
        </radialGradient>
        <linearGradient id={trimId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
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
        fill={`url(#${shieldId})`}
        stroke={`url(#${trimId})`}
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
  const goldId = useId()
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
        <linearGradient id={goldId} x1="16" y1="10" x2="48" y2="56" gradientUnits="userSpaceOnUse">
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
        stroke={`url(#${goldId})`}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M44 17H51C51 27 47 31 41 32"
        stroke={`url(#${goldId})`}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Cup Body */}
      <path
        d="M19 13H45V25C45 33.5 39.2 39 32 39C24.8 39 19 33.5 19 25V13Z"
        fill={`url(#${goldId})`}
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
      <rect x="28.5" y="39" width="7" height="9" fill={`url(#${goldId})`} />
      <path
        d="M21 53L24 47H40L43 53H21Z"
        fill={`url(#${goldId})`}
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
  const haloId = useId()
  const goldId = useId()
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
        <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.55" />
          <stop offset="55%" stopColor="#d4af37" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#d4af37" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={goldId} x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="45%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${haloId})`} />
      {/* Celestial Astrolabe Ring */}
      <circle
        cx="32"
        cy="32"
        r="24"
        stroke={`url(#${goldId})`}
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
        fill={`url(#${goldId})`}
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
