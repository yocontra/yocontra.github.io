import type { ReactNode } from 'react'

function Icon({ children }: { readonly children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const PauseIcon = () => (
  <Icon>
    <path d="M9 6v12M15 6v12" strokeWidth="3" />
  </Icon>
)
export const BackIcon = () => (
  <Icon>
    <path d="M15 5l-7 7 7 7" />
  </Icon>
)
export const NextIcon = () => (
  <Icon>
    <path d="M9 5l7 7-7 7" />
  </Icon>
)
export const LockIcon = () => (
  <Icon>
    <rect x="6" y="11" width="12" height="9" rx="2" fill="currentColor" stroke="none" />
    <path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
  </Icon>
)
export const GearIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="3" />
    <path d="M10.3 3.2h3.4l.5 2.6 1.9 1.1 2.5-.9 1.7 3-2 1.7v2.6l2 1.7-1.7 3-2.5-.9-1.9 1.1-.5 2.6h-3.4l-.5-2.6-1.9-1.1-2.5.9-1.7-3 2-1.7v-2.6l-2-1.7 1.7-3 2.5.9 1.9-1.1z" />
  </Icon>
)
export const ShareIcon = () => (
  <Icon>
    <path d="M12 15V4M8 7.5L12 3.5l4 4M6 12v7h12v-7" />
  </Icon>
)
export const TrophyIcon = () => (
  <Icon>
    <path d="M8 4h8v5a4 4 0 0 1-8 0V4z" />
    <path d="M8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8.5 20h7M10 17h4" />
  </Icon>
)
export const BellIcon = () => (
  <svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true">
    <path
      d="M16 4a2 2 0 0 1 2 2v.6c4 .9 6.5 4.2 6.5 8.6 0 5 1.2 6.4 2.6 7.6.7.6.3 1.7-.6 1.7H5.5c-.9 0-1.3-1.1-.6-1.7 1.4-1.2 2.6-2.6 2.6-7.6 0-4.4 2.5-7.7 6.5-8.6V6a2 2 0 0 1 2-2z"
      fill="currentColor"
    />
    <circle cx="16" cy="27" r="2.3" fill="currentColor" />
  </svg>
)

export function Star({ on }: { readonly on: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className="sp-star" data-on={on} aria-hidden="true">
      <path
        d="M16 2.8l3.9 8.4 9.2 1.1-6.8 6.3 1.8 9.1-8.1-4.5-8.1 4.5 1.8-9.1L2.9 12.3l9.2-1.1z"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** A wax candle. The flame goes out when a ghost gets through the door. */
export function Candle({ lit }: { readonly lit: boolean }) {
  return (
    <svg viewBox="0 0 24 48" className="sp-candle" data-lit={lit} aria-hidden="true">
      <defs>
        <linearGradient id="sp-wax" x1="0" x2="1">
          <stop offset="0" stopColor="#b98f63" />
          <stop offset=".35" stopColor="#fff1d6" />
          <stop offset="1" stopColor="#a87a52" />
        </linearGradient>
        <radialGradient id="sp-flame" cx=".5" cy=".7" r=".6">
          <stop offset="0" stopColor="#fffbe6" />
          <stop offset=".45" stopColor="#ffd25e" />
          <stop offset="1" stopColor="#ff7a1c" stopOpacity=".85" />
        </radialGradient>
      </defs>
      <path d="M5 45h14l-1.5 2.5h-11z" fill="#8a5a22" />
      <path d="M7 23c0-2 10-2 10 0v22H7z" fill="url(#sp-wax)" />
      <path d="M7 23c1 0 1 5 2.2 5s1-4 2.3-4 1 7 2.3 7S15 24 17 23c0-2-10-2-10 0z" fill="#fff8e6" />
      <path d="M12 22v-4" stroke="#3a2418" strokeWidth="1.3" />
      <path
        className="sp-flame"
        d="M12 3c4.5 6 5 9 5 11a5 5 0 0 1-10 0c0-3 3-5 5-11z"
        fill="url(#sp-flame)"
      />
      <path
        className="sp-smoke"
        d="M12 17c-3-4 3-6 0-10s2-5 1-6"
        stroke="#cfc4d8"
        strokeWidth="1.4"
        fill="none"
      />
    </svg>
  )
}
