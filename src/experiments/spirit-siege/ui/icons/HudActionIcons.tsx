import type { ReactNode } from 'react'

function SvgIcon({
  size,
  viewBox,
  className = 'shrink-0',
  children,
}: {
  size: number
  viewBox: string
  className?: string
  children: ReactNode
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  )
}

/** Sculpted Beveled Mastery Star. */
export function MasteryStarIcon({ filled, size = 18 }: { filled: boolean; size?: number }) {
  return (
    <SvgIcon size={size} viewBox="0 0 24 24">
      <path
        d="M12 2.4L14.95 8.38L21.55 9.34L16.78 13.98L17.9 20.55L12 17.45L6.1 20.55L7.22 13.98L2.45 9.34L9.05 8.38L12 2.4Z"
        fill={filled ? '#fbbf24' : '#1e293b'}
        stroke={filled ? '#fef08a' : '#475569'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {filled ? (
        <path
          d="M12 4.6L13.7 8.4L17.7 9L14.8 11.8L15.5 15.8L12 13.9V4.6Z"
          fill="#fef08a"
          fillOpacity="0.45"
        />
      ) : null}
    </SvgIcon>
  )
}

/** House Heart Emblem. */
export function HouseHeartIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size} viewBox="0 0 20 20">
      <path
        d="M10 17.2C10 17.2 3 12.6 3 7.3C3 4.8 4.9 3 7.2 3C8.5 3 9.5 3.7 10 4.6C10.5 3.7 11.5 3 12.8 3C15.1 3 17 4.8 17 7.3C17 12.6 10 17.2 10 17.2Z"
        fill="#f43f5e"
        stroke="#fecdd3"
        strokeWidth="1.3"
      />
    </SvgIcon>
  )
}

/** Embossed Gold Ghost Coin Emblem. */
export function GhostCoinIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size} viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="8" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
      <circle cx="10" cy="10" r="5.2" fill="#d97706" stroke="#fde047" strokeWidth="0.9" />
      <path d="M10 6.2L12.4 10L10 13.8L7.6 10L10 6.2Z" fill="#fef9c3" />
    </SvgIcon>
  )
}

/** Faceted Star Gem Crystal Emblem. */
export function StarGemIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size} viewBox="0 0 20 20">
      <polygon
        points="10,1.8 17.2,7.2 14.5,17.8 5.5,17.8 2.8,7.2"
        fill="#38bdf8"
        stroke="#e0f2fe"
        strokeWidth="1.3"
      />
      <polygon points="10,1.8 14,7.4 10,17.8 6,7.4" fill="#bae6fd" fillOpacity="0.55" />
    </SvgIcon>
  )
}

/** Shock Bell Active Power Emblem. */
export function ShockBellPowerIcon({ size = 22, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <SvgIcon size={size} viewBox="0 0 28 28">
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
    </SvgIcon>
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
    <SvgIcon size={size} viewBox="0 0 28 28">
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
    </SvgIcon>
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
    <SvgIcon size={size} viewBox="0 0 24 24" className="block shrink-0">
      <path
        d="M6.8 16C4.1 16 2 14.2 2 12C2 9.8 4.1 8 6.8 8C9.6 8 11.1 10.4 12 12C12.9 13.6 14.4 16 17.2 16C19.9 16 22 14.2 22 12C22 9.8 19.9 8 17.2 8C14.4 8 12.9 10.4 12 12C11.1 13.6 9.6 16 6.8 16Z"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </SvgIcon>
  )
}

/** Crisp Emerald Check Seal Icon. */
export function CheckSealIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size} viewBox="0 0 18 18">
      <circle cx="9" cy="9" r="7.5" fill="#10b981" stroke="#a7f3d0" strokeWidth="1.2" />
      <path
        d="M5.5 9.2L7.8 11.5L12.6 6.7"
        stroke="#022c22"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </SvgIcon>
  )
}

/** Bold Victorian Play Triangle Emblem for Send Round / Next Round. */
export function PlayWaveIcon({ size = 24, color = '#041c17' }: { size?: number; color?: string }) {
  return (
    <SvgIcon size={size} viewBox="0 0 28 28">
      <circle cx="14" cy="14" r="11.5" stroke={color} strokeOpacity="0.28" strokeWidth="1.4" />
      <path
        d="M10.2 7.8L21.4 14L10.2 20.2V7.8Z"
        fill={color}
        stroke="#e6fff7"
        strokeOpacity="0.55"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </SvgIcon>
  )
}

/** Ornate Circular Auto-Next Wave Loop Emblem. */
export function AutoLoopIcon({ size = 22, active = false }: { size?: number; active?: boolean }) {
  const stroke = active ? '#f8fffd' : '#f3e5c3'
  return (
    <SvgIcon size={size} viewBox="0 0 26 26">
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
    </SvgIcon>
  )
}

const SPEED_CHEVRON_COLORS: Record<1 | 2 | 3, string> = {
  1: '#e8cf8a',
  2: '#f3ebd8',
  3: '#1b1104',
}

/** Speed Multiplier Chevrons Icon (centered in a square 26x26 box so 1x/2x/3x match Auto & Play icons!). */
export function SpeedChevronsIcon({ speed, size = 22 }: { speed: 1 | 2 | 3; size?: number }) {
  const color = SPEED_CHEVRON_COLORS[speed]
  return (
    <SvgIcon size={size} viewBox="0 0 26 26" className="block shrink-0">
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
    </SvgIcon>
  )
}

/** Tied Victorian Coin-Pouch Icon for Sell Tower buttons. */
export function SellCoinBagIcon({ size = 20 }: { size?: number }) {
  return (
    <SvgIcon size={size} viewBox="0 0 24 24">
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
    </SvgIcon>
  )
}

/** Sculpted 4-Tile Tower Picker Grid Icon (returns from Tower Inspector to Tower Picker). */
export function TowerGridIcon({ size = 20 }: { size?: number }) {
  return (
    <SvgIcon size={size} viewBox="0 0 24 24">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" fill="#e8cf8a" fillOpacity="0.88" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" fill="#e8cf8a" fillOpacity="0.62" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" fill="#e8cf8a" fillOpacity="0.62" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" fill="#e8cf8a" fillOpacity="0.88" />
    </SvgIcon>
  )
}

/** Folded Victorian Estate Atlas Map Icon. */
export function AtlasMapIcon({ size = 18 }: { size?: number }) {
  return (
    <SvgIcon size={size} viewBox="0 0 24 24">
      <path
        d="M3.5 6.5L9 4.2L15 6.8L20.5 4.5V17.5L15 19.8L9 17.2L3.5 19.5V6.5Z"
        fill="#2b2135"
        stroke="#e8cf8a"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 4.2V17.2M15 6.8V19.8" stroke="#d4af37" strokeOpacity="0.65" strokeWidth="1.2" />
      <circle cx="12" cy="11.8" r="1.8" fill="#52bfa4" />
    </SvgIcon>
  )
}

/** Ornate Left/Right Navigation Chevron Icon. */
export function ChevronNavIcon({ dir, size = 16 }: { dir: 'left' | 'right'; size?: number }) {
  return (
    <SvgIcon size={size} viewBox="0 0 20 20">
      <path
        d={dir === 'left' ? 'M12.5 4.5L7 10L12.5 15.5' : 'M7.5 4.5L13 10L7.5 15.5'}
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </SvgIcon>
  )
}

/** Crisp Wrought-Iron Close Cross Icon. */
export function CloseCrossIcon({ size = 18 }: { size?: number }) {
  return (
    <SvgIcon size={size} viewBox="0 0 20 20">
      <path
        d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </SvgIcon>
  )
}

/** Ornate Upward Forge Chevron Icon for Upgrade Confirmation. */
export function UpgradeArrowIcon({ size = 18 }: { size?: number }) {
  return (
    <SvgIcon size={size} viewBox="0 0 20 20">
      <path
        d="M4.5 13.5L10 8L15.5 13.5M6.5 8.2L10 4.8L13.5 8.2"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </SvgIcon>
  )
}
