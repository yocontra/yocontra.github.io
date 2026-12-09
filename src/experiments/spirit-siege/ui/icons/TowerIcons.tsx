import { type ReactNode, useId } from 'react'
import type { TowerType } from '../../types.ts'

interface TowerFrameSpec {
  cx: string
  cy: string
  r: string
  stops: readonly [string, string, string]
  midOffset: string
  stroke: string
  innerStroke: string
  innerOpacity: number
}

const TOWER_FRAMES: Record<TowerType, TowerFrameSpec> = {
  fire: {
    cx: '55%',
    cy: '38%',
    r: '60%',
    stops: ['#9a3412', '#431407', '#140703'],
    midOffset: '65%',
    stroke: '#fb923c',
    innerStroke: '#fef08a',
    innerOpacity: 0.18,
  },
  ice: {
    cx: '50%',
    cy: '35%',
    r: '60%',
    stops: ['#075985', '#0c2d48', '#051324'],
    midOffset: '65%',
    stroke: '#38bdf8',
    innerStroke: '#e0f2fe',
    innerOpacity: 0.2,
  },
  zap: {
    cx: '50%',
    cy: '32%',
    r: '62%',
    stops: ['#5b21b6', '#2e1065', '#110624'],
    midOffset: '62%',
    stroke: '#c084fc',
    innerStroke: '#f3e8ff',
    innerOpacity: 0.18,
  },
  sniper: {
    cx: '50%',
    cy: '34%',
    r: '62%',
    stops: ['#334155', '#1e293b', '#090d16'],
    midOffset: '65%',
    stroke: '#cbd5e1',
    innerStroke: '#f8fafc',
    innerOpacity: 0.2,
  },
  alch: {
    cx: '50%',
    cy: '38%',
    r: '62%',
    stops: ['#065f46', '#064e3b', '#041c17'],
    midOffset: '65%',
    stroke: '#34d399',
    innerStroke: '#a7f3d0',
    innerOpacity: 0.2,
  },
  sun: {
    cx: '50%',
    cy: '44%',
    r: '60%',
    stops: ['#713f12', '#27172b', '#0f0914'],
    midOffset: '58%',
    stroke: '#fde047',
    innerStroke: '#fef9c3',
    innerOpacity: 0.2,
  },
}

function TowerIconFrame({
  type,
  size,
  extraDefs,
  children,
}: {
  type: TowerType
  size: number
  extraDefs?: ReactNode
  children: ReactNode
}) {
  const f = TOWER_FRAMES[type]
  const bgGradId = useId()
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
        <radialGradient id={bgGradId} cx={f.cx} cy={f.cy} r={f.r}>
          <stop offset="0%" stopColor={f.stops[0]} />
          <stop offset={f.midOffset} stopColor={f.stops[1]} />
          <stop offset="100%" stopColor={f.stops[2]} />
        </radialGradient>
        {extraDefs}
      </defs>
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="9"
        fill={`url(#${bgGradId})`}
        stroke={f.stroke}
        strokeWidth="1.6"
      />
      <rect
        x="3.5"
        y="3.5"
        width="33"
        height="33"
        rx="7"
        stroke={f.innerStroke}
        strokeOpacity={f.innerOpacity}
        strokeWidth="0.9"
      />
      {children}
    </svg>
  )
}

function FireTowerArt({ size }: { size: number }) {
  const ironGradId = useId()
  return (
    <TowerIconFrame
      type="fire"
      size={size}
      extraDefs={
        <linearGradient
          id={ironGradId}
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
      }
    >
      {/* Warm Glow Halo behind Flame */}
      <circle cx="30" cy="14" r="7" fill="#fb923c" fillOpacity="0.25" />
      {/* Ground Shadow */}
      <ellipse cx="18" cy="34" rx="11" ry="2.2" fill="#000000" fillOpacity="0.45" />
      {/* Flared Naval Cannon Barrel */}
      <path
        d="M8.5 22L24.5 12.8L28.5 18.8L13 27.5L8.5 22Z"
        fill={`url(#${ironGradId})`}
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
    </TowerIconFrame>
  )
}

function IceTowerArt({ size }: { size: number }) {
  return (
    <TowerIconFrame type="ice" size={size}>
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
    </TowerIconFrame>
  )
}

function ZapTowerArt({ size }: { size: number }) {
  return (
    <TowerIconFrame type="zap" size={size}>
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
    </TowerIconFrame>
  )
}

function SniperTowerArt({ size }: { size: number }) {
  return (
    <TowerIconFrame type="sniper" size={size}>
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
    </TowerIconFrame>
  )
}

function AlchTowerArt({ size }: { size: number }) {
  return (
    <TowerIconFrame type="alch" size={size}>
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
    </TowerIconFrame>
  )
}

function SunTowerArt({ size }: { size: number }) {
  return (
    <TowerIconFrame type="sun" size={size}>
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
    </TowerIconFrame>
  )
}

const TOWER_ART_RENDERERS: Record<TowerType, (size: number) => ReactNode> = {
  fire: (size) => <FireTowerArt size={size} />,
  ice: (size) => <IceTowerArt size={size} />,
  zap: (size) => <ZapTowerArt size={size} />,
  sniper: (size) => <SniperTowerArt size={size} />,
  alch: (size) => <AlchTowerArt size={size} />,
  sun: (size) => <SunTowerArt size={size} />,
}

/** High-Craft Multi-Layered Tower Artwork Badges (Fire Cannon, Ice Clock, Spark Coil, Sun Beacon). */
export function TowerArtIcon({ type, size = 30 }: { type: TowerType; size?: number }) {
  return <>{TOWER_ART_RENDERERS[type](size)}</>
}
