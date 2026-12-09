import type { ComponentType } from 'react'

interface IconProps {
  size?: number
  className?: string
}

function ChromeStrokeIcon({
  size = 16,
  className = '',
  d,
  strokeWidth,
  roundJoin = true,
}: IconProps & { d: string; strokeWidth: number; roundJoin?: boolean }) {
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
        d={d}
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin={roundJoin ? 'round' : undefined}
      />
    </svg>
  )
}

/** Crisp vector Left Chevron icon optically centered in its 24x24 frame. */
export function ChevronLeftIcon({ size = 16, className = '' }: IconProps) {
  return (
    <ChromeStrokeIcon
      size={size}
      className={className}
      d="M14.75 5.5L8.75 12L14.75 18.5"
      strokeWidth={2.35}
    />
  )
}

/** Crisp vector Right Chevron icon optically centered in its 24x24 frame. */
export function ChevronRightIcon({ size = 16, className = '' }: IconProps) {
  return (
    <ChromeStrokeIcon
      size={size}
      className={className}
      d="M9.25 5.5L15.25 12L9.25 18.5"
      strokeWidth={2.35}
    />
  )
}

/** Crisp vector Right Arrow icon for multi-step ritual medallions. */
export function ArrowRightIcon({ size = 15, className = '' }: IconProps) {
  return (
    <ChromeStrokeIcon
      size={size}
      className={className}
      d="M4.5 12H19M13.5 6.5L19 12L13.5 17.5"
      strokeWidth={2.5}
    />
  )
}

/** Crisp vector Plus icon for two-course Duo Ritual medallions. */
export function PlusIcon({ size = 14, className = '' }: IconProps) {
  return (
    <ChromeStrokeIcon
      size={size}
      className={className}
      d="M12 5.5V18.5M5.5 12H18.5"
      strokeWidth={2.6}
      roundJoin={false}
    />
  )
}

/** Crisp vector Checkmark icon for modal confirmation buttons. */
export function CheckIcon({ size = 16, className = '' }: IconProps) {
  return (
    <ChromeStrokeIcon size={size} className={className} d="M5 12.2L9.8 17L19 7" strokeWidth={2.4} />
  )
}

/** Crisp vector Menu icon for the top-right HUD capsule. */
export function MenuBarsIcon({ size = 14, className = '' }: IconProps) {
  return (
    <ChromeStrokeIcon
      size={size}
      className={className}
      d="M4.5 7H19.5M4.5 12H19.5M4.5 17H19.5"
      strokeWidth={2.2}
      roundJoin={false}
    />
  )
}

/**
 * Bespoke Hero Emblem: Moonbell Manor Victorian Wrought-Iron Lantern & Crescent Crest.
 * Anchors the Victory & Title accents with museum-grade custom vector artwork.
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
      <path
        d="M46.5 16.5A20 20 0 1 0 49 44.5a15.8 15.8 0 1 1-2.5-28z"
        fill="#fbbf24"
        fillOpacity="0.24"
        stroke="#fbbf24"
        strokeWidth="1.4"
      />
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
      <path
        d="M32 25.5c3.2 3.4 4.8 6.4 4.8 9.4a4.8 4.8 0 1 1-9.6 0c0-3 1.6-6 4.8-9.4z"
        fill="#f59e0b"
      />
      <path
        d="M32 29.8c1.5 1.8 2.2 3.3 2.2 4.8a2.2 2.2 0 1 1-4.4 0c0-1.5.7-3 2.2-4.8z"
        fill="#fef9c3"
      />
      <path
        d="M24.5 43h15l-3.5 5h-8l-3.5-5zM32 48v4.5"
        fill="#271c3d"
        stroke="#fbbf24"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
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
      <svg width="26" height="12" viewBox="0 0 26 12" fill="none" aria-hidden="true">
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

const SHEET_CORNERS = [
  { id: 'tl', cls: '-top-[1px] -left-[1px]' },
  { id: 'tr', cls: '-top-[1px] -right-[1px] -scale-x-100' },
  { id: 'bl', cls: '-bottom-[1px] -left-[1px] -scale-y-100' },
  { id: 'br', cls: '-bottom-[1px] -right-[1px] -scale-x-100 -scale-y-100' },
] as const

/**
 * Ornate Victorian recessed brass double-border & scrolled corner filigree
 * framing every Moonbell Manor modal sheet cohesively.
 */
export function SheetCornerFiligree() {
  return (
    <div
      className="[@media(max-height:450px)]:hidden pointer-events-none absolute inset-[6px] rounded-[11px] border border-[#c89643]/30 z-0"
      aria-hidden="true"
    >
      <svg
        width="18"
        height="8"
        viewBox="0 0 18 8"
        fill="none"
        aria-hidden="true"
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
        aria-hidden="true"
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
      {SHEET_CORNERS.map((corner) => (
        <svg
          key={corner.id}
          width="28"
          height="28"
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
          className={`absolute ${corner.cls} text-[#d4a24c]`}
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

function ParlorWingIcon({ size = 22, className = '' }: IconProps) {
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

function ConservatoryWingIcon({ size = 22, className = '' }: IconProps) {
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

function LibraryWingIcon({ size = 22, className = '' }: IconProps) {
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

function BanquetWingIcon({ size = 22, className = '' }: IconProps) {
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

function AtriumWingIcon({ size = 22, className = '' }: IconProps) {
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

const WING_ICONS: Record<number, ComponentType<IconProps>> = {
  2: ConservatoryWingIcon,
  3: LibraryWingIcon,
  4: BanquetWingIcon,
  5: AtriumWingIcon,
}

/** Five bespoke Manor Wing Architectural Emblems matching each room's unique identity. */
export function WingEmblemIcon({
  shift,
  size = 22,
  className = '',
}: IconProps & { shift: number }) {
  const WingSvg = WING_ICONS[shift] ?? ParlorWingIcon
  return <WingSvg size={size} className={className} />
}
