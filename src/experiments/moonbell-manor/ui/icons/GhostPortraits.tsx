import type { ComponentType } from 'react'
import type { GhostArchetypeId } from '../../types.ts'

interface IconProps {
  size?: number
  className?: string
}

function GentlemanPortrait({ size = 42, className = '' }: IconProps) {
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
      <path d="M12 17.5h20v2.4H12v-2.4z" fill="#120c21" stroke="#fbbf24" strokeWidth="1" />
      <path
        d="M15.5 7.5l13 1-1.2 9.2h-11l-.8-10.2z"
        fill="#18102b"
        stroke="#fbbf24"
        strokeWidth="1.1"
      />
      <path d="M16 15.5h11.5" stroke="#d97706" strokeWidth="1.6" />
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
      <polygon points="18.5,33.5 25.5,33.5 22,38.5" fill="#9f1239" />
    </svg>
  )
}

function CountessPortrait({ size = 42, className = '' }: IconProps) {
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
      <path
        d="M11 36c0-13 4.2-22 11-22s11 9 11 22"
        fill="#4c1038"
        stroke="#fda4af"
        strokeWidth="1.3"
      />
      <circle cx="13.5" cy="12" r="2" fill="#fda4af" />
      <circle cx="22" cy="8.5" r="2.3" fill="#fef08a" />
      <circle cx="30.5" cy="12" r="2" fill="#fda4af" />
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

function SailorPortrait({ size = 42, className = '' }: IconProps) {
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
      <circle cx="22" cy="22.5" r="11.5" fill="#925e25" stroke="#fbbf24" strokeWidth="1.5" />
      <circle cx="22" cy="22.5" r="6.8" fill="#0f766e" stroke="#fde68a" strokeWidth="1.5" />
      <path d="M22 15.8v13.4M15.2 22.5h13.6" stroke="#d97706" strokeWidth="1.4" />
      <circle cx="19.6" cy="21.5" r="1.5" fill="#99f6e4" />
      <circle cx="24.4" cy="21.5" r="1.5" fill="#99f6e4" />
      <circle cx="33.5" cy="11.5" r="2" stroke="#5eead4" strokeWidth="1.2" />
      <circle cx="10.5" cy="13" r="1.4" stroke="#5eead4" strokeWidth="1.2" />
    </svg>
  )
}

function BookwormPortrait({ size = 42, className = '' }: IconProps) {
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
      <path
        d="M10.5 36.5L14 14.5L22 8.5L30 14.5L33.5 36.5"
        fill="#3b1d70"
        stroke="#c4b5fd"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <ellipse cx="22" cy="23.5" rx="6.6" ry="7.4" fill="#0c071a" />
      <circle cx="19" cy="23" r="2.7" stroke="#fbbf24" strokeWidth="1.3" />
      <circle cx="25" cy="23" r="2.7" stroke="#fbbf24" strokeWidth="1.3" />
      <circle cx="19" cy="23" r="1.2" fill="#e9d5ff" />
      <circle cx="25" cy="23" r="1.2" fill="#e9d5ff" />
      <path
        d="M14.5 33.5l7.5 2.2 7.5-2.2v4l-7.5 2-7.5-2v-4z"
        fill="#e2d9c5"
        stroke="#a855f7"
        strokeWidth="1.1"
      />
    </svg>
  )
}

function AutomatonPortrait({ size = 42, className = '' }: IconProps) {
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
      <path d="M14 16.5h16v2.2H14v-2.2z" fill="#92400e" stroke="#fde68a" strokeWidth="1" />
      <path d="M16 16.5a6 6 0 0 1 12 0" fill="#b45309" stroke="#fde68a" strokeWidth="1.1" />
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

function BotanistPortrait({ size = 42, className = '' }: IconProps) {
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
      <circle cx="28.5" cy="14" r="2.6" fill="#fef08a" />
      <circle cx="15" cy="14.5" r="2.1" fill="#5eead4" />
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

function MusicianPortrait({ size = 42, className = '' }: IconProps) {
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
      <path d="M12 22c0-7 4-12 10-12s10 5 10 12" fill="#cbd5e1" />
      <path d="M11 36l4-10h14l4 10" fill="#1e1b4b" stroke="#fbbf24" strokeWidth="1.2" />
      <ellipse cx="22" cy="24" rx="6.8" ry="7.8" fill="#c7cde0" />
      <path
        d="M22 16.2a6.8 7.8 0 0 1 6.8 7.8 6.8 7.8 0 0 1-6.8 7.8V16.2z"
        fill="#f5efe0"
        stroke="#d97706"
        strokeWidth="1.1"
      />
      <circle cx="19.2" cy="23.5" r="1.5" fill="#60a5fa" />
      <circle cx="24.8" cy="23.5" r="1.5" fill="#f59e0b" />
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

function ChefPortrait({ size = 42, className = '' }: IconProps) {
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
      <circle cx="22" cy="27" r="7.2" fill="#e8cbb6" />
      <circle cx="19.3" cy="25.5" r="1.5" fill="#d97706" />
      <circle cx="24.7" cy="25.5" r="1.5" fill="#d97706" />
      <path
        d="M16.5 29.2c1.8-1.5 3.6-.5 5.5-.5s3.7-1 5.5.5"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <polygon points="17.5,34 26.5,34 22,38.5" fill="#9f1239" />
    </svg>
  )
}

function VipPortrait({ size = 42, className = '' }: IconProps) {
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
      <circle cx="22" cy="24" r="11.5" stroke="#fbbf24" strokeWidth="2" strokeDasharray="3 2.5" />
      <circle cx="22" cy="24" r="8.2" fill="#0c0818" stroke="#f59e0b" strokeWidth="1.6" />
      <path
        d="M14.5 14.5l2.5-5 5 3.5 5-3.5 2.5 5h-15z"
        fill="#fbbf24"
        stroke="#fef3c7"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path
        d="M17.5 23.5h3.2M23.3 23.5h3.2"
        stroke="#fef08a"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="10" cy="25" r="2.1" fill="#2dd4bf" />
      <circle cx="34" cy="25" r="2.1" fill="#2dd4bf" />
    </svg>
  )
}

const PORTRAIT_MAP: Record<GhostArchetypeId, ComponentType<IconProps>> = {
  gentleman: GentlemanPortrait,
  countess: CountessPortrait,
  sailor: SailorPortrait,
  bookworm: BookwormPortrait,
  automaton: AutomatonPortrait,
  botanist: BotanistPortrait,
  musician: MusicianPortrait,
  chef: ChefPortrait,
  vip: VipPortrait,
}

/**
 * Bespoke illustrated Cameo Portrait Medallions for the Ghost Guestbook Ledger,
 * faithfully matching each 3D apparition's signature silhouette and glow.
 */
export function GhostPortraitBadge({
  archetype,
  size = 42,
  className = '',
}: IconProps & { archetype: GhostArchetypeId }) {
  const PortraitSvg = PORTRAIT_MAP[archetype]
  return <PortraitSvg size={size} className={className} />
}
