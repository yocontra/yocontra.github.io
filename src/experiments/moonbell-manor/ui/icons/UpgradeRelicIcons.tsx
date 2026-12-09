import type { ComponentType } from 'react'
import type { InnUpgradeId, RelicId } from '../../types.ts'

interface IconProps {
  size?: number
  className?: string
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

function HearthTongsIcon({ size = 18, className = '' }: IconProps) {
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

function SilverClapperIcon({ size = 18, className = '' }: IconProps) {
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

function QuicksilverVelvetIcon({ size = 18, className = '' }: IconProps) {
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

function SoulSiphonIcon({ size = 18, className = '' }: IconProps) {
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

function GildedLedgerIcon({ size = 18, className = '' }: IconProps) {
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

function WardAmuletIcon({ size = 18, className = '' }: IconProps) {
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

const RELIC_ICON_MAP: Record<RelicId, ComponentType<IconProps>> = {
  hearthTongs: HearthTongsIcon,
  silverClapper: SilverClapperIcon,
  quicksilverVelvet: QuicksilverVelvetIcon,
  soulSiphon: SoulSiphonIcon,
  gildedLedger: GildedLedgerIcon,
  wardAmulet: WardAmuletIcon,
}

/** Six bespoke illustrated Manor Relic Charms (each Relic has its own hand-crafted vector emblem). */
export function RelicCharmIcon({
  id,
  size = 18,
  color = '#fbbf24',
  className = '',
}: IconProps & { id?: RelicId; color?: string }) {
  if (id) {
    const RelicSvg = RELIC_ICON_MAP[id]
    return <RelicSvg size={size} className={className} />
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
