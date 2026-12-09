import type { ReactNode } from 'react'
import type { GhostType } from '../../types.ts'

const AURA_MAP: Record<GhostType, string> = {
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

const GHOST_GLYPHS: Record<GhostType, () => ReactNode> = {
  fast: () => (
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
  ),
  lantern: () => (
    <>
      {/* Tilted Victorian Top Hat */}
      <path d="M13 11L15 5.5H21.5L23 11H13Z" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.9" />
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
  ),
  heavy: () => (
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
  ),
  sneaky: () => (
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
  ),
  split: () => (
    <>
      <line x1="14" y1="18" x2="22" y2="18" stroke="#ecfccb" strokeWidth="2.4" />
      <circle cx="13.2" cy="18.5" r="6.4" fill="#a3e635" stroke="#ecfccb" strokeWidth="1.2" />
      <circle cx="22.8" cy="17.5" r="5.8" fill="#84cc16" stroke="#ecfccb" strokeWidth="1.2" />
      <circle cx="11.8" cy="17.8" r="1.2" fill="#0f172a" />
      <circle cx="14.6" cy="17.8" r="1.2" fill="#0f172a" />
      <circle cx="21.4" cy="17" r="1.2" fill="#0f172a" />
      <circle cx="24.2" cy="17" r="1.2" fill="#0f172a" />
    </>
  ),
  iron: () => (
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
  ),
  regen: () => (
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
  ),
  ship: () => (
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
  ),
  ember: () => (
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
  ),
  frost: () => (
    <>
      <path
        d="M18 5.5L22 11.5L26.5 16L24 28.5L18 25.2L12 28.5L9.5 16L14 11.5L18 5.5Z"
        fill="#7dd3fc"
        stroke="#f0f9ff"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M12.5 11L18 6L23.5 11" stroke="#e0f2fe" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="15" cy="17.5" r="1.6" fill="#0c4a6e" />
      <circle cx="21" cy="17.5" r="1.6" fill="#0c4a6e" />
      <circle cx="15" cy="17.5" r="0.65" fill="#ffffff" />
      <circle cx="21" cy="17.5" r="0.65" fill="#ffffff" />
    </>
  ),
  porcelain: () => (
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
  ),
  wraith_knight: () => (
    <>
      <path
        d="M8 26.5L12 13L18 7.5L24 13L28 26.5H8Z"
        fill="#1e1b4b"
        stroke="#818cf8"
        strokeWidth="1.3"
      />
      <path d="M12 12L9 6.5M24 12L27 6.5" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
      <circle cx="15" cy="16.5" r="1.7" fill="#38bdf8" />
      <circle cx="21" cy="16.5" r="1.7" fill="#38bdf8" />
      <path d="M11 22.5H25" stroke="#c084fc" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  dreadnought: () => (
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
      <path d="M12 22.5H24L22 27.5H14L12 22.5Z" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.1" />
      <circle cx="13.5" cy="13.5" r="1.5" fill="#fef08a" />
      <circle cx="18" cy="13.5" r="1.5" fill="#fef08a" />
      <circle cx="22.5" cy="13.5" r="1.5" fill="#fef08a" />
    </>
  ),
  boss: () => (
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
  ),
}

/** Richly Shaded Custom Illustrated Portraits for all 14 Paranormal Ghost Classes. */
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

  const aura = AURA_MAP[type]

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
      {GHOST_GLYPHS[type]()}
    </svg>
  )
}
