import type { ReactNode } from 'react'
import type { HomeUpgradeId, PerkId, TargetRule, TowerBranch } from '../../types.ts'

const BRANCH_ART_GLYPHS: Record<Exclude<TowerBranch, 'none'>, () => ReactNode> = {
  big_flame: () => (
    <>
      <path d="M7 22L22 10L25 14.5L11 26L7 22Z" fill="#b91c1c" stroke="#fca5a5" strokeWidth="1.2" />
      <path
        d="M22 9L27 7L26 13"
        stroke="#fde047"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="24" r="3.5" fill="#7f1d1d" stroke="#fbbf24" strokeWidth="1.4" />
    </>
  ),
  coin_flame: () => (
    <>
      <ellipse cx="16" cy="20" rx="8" ry="6.5" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.5" />
      <ellipse cx="16" cy="15" rx="6.5" ry="2.5" fill="#fde047" />
      <circle cx="13" cy="10" r="2.2" fill="#facc15" stroke="#fef9c3" strokeWidth="0.9" />
      <circle cx="19" cy="8.5" r="2.5" fill="#facc15" stroke="#fef9c3" strokeWidth="0.9" />
    </>
  ),
  deep_freeze: () => (
    <>
      <polygon
        points="16,4 24,13 21,26 11,26 8,13"
        fill="#38bdf8"
        fillOpacity="0.85"
        stroke="#e0f2fe"
        strokeWidth="1.4"
      />
      <path d="M16 7V24M10.5 14L21.5 18" stroke="#f0f9ff" strokeWidth="1.3" strokeLinecap="round" />
    </>
  ),
  weak_ice: () => (
    <>
      <circle cx="16" cy="16" r="3" fill="#e0f2fe" />
      <path
        d="M16 5L19.5 13H16V5ZM27 16L19 19.5V16H27ZM16 27L12.5 19H16V27ZM5 16L13 12.5V16H5Z"
        fill="#22d3ee"
        stroke="#bae6fd"
        strokeWidth="1"
      />
    </>
  ),
  multi_zap: () => (
    <>
      <path
        d="M17 4L10 15H16L13 28L23 14H17L17 4Z"
        fill="#c084fc"
        stroke="#f3e8ff"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M6 10L9 12M23 20L26 22" stroke="#67e8f9" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  boss_beam: () => (
    <>
      <circle cx="16" cy="16" r="8.5" stroke="#f472b6" strokeWidth="1.8" />
      <circle cx="16" cy="16" r="3.5" fill="#fbcfe8" />
      <path
        d="M16 4V9M16 23V28M4 16H9M23 16H28"
        stroke="#f472b6"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </>
  ),
  mega_blast: () => (
    <>
      {/* Exorcist Censer 8-Way Starburst */}
      <path
        d="M16 4V8M16 24V28M4 16H8M24 16H28M7.5 7.5L10.5 10.5M21.5 21.5L24.5 24.5M24.5 7.5L21.5 10.5M10.5 21.5L7.5 24.5"
        stroke="#fde047"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <polygon
        points="16,9.5 21,16 16,22.5 11,16"
        fill="#f59e0b"
        stroke="#fef08a"
        strokeWidth="1.3"
      />
      <circle cx="16" cy="16" r="2.2" fill="#ffffff" />
    </>
  ),
  team_light: () => (
    <>
      {/* Seance Sanctuary Candle Shrine & Cloaked-Sight Eye */}
      <path
        d="M7 25H25V22.5H7V25ZM10 22.5V14L16 7.5L22 14V22.5"
        stroke="#fde047"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <ellipse
        cx="16"
        cy="16.5"
        rx="4.2"
        ry="2.6"
        fill="#fef08a"
        stroke="#f59e0b"
        strokeWidth="1"
      />
      <circle cx="16" cy="16.5" r="1.4" fill="#1e1b4b" />
    </>
  ),
  rapid_shot: () => (
    <>
      <path d="M6 12H18M9 16H24M6 20H20" stroke="#e2e8f0" strokeWidth="2.2" strokeLinecap="round" />
      <polygon points="24,16 20,13 20,19" fill="#fde047" />
    </>
  ),
  heavy_cripple: () => (
    <>
      <circle cx="16" cy="16" r="8" stroke="#e2e8f0" strokeWidth="1.8" />
      <path
        d="M16 5V11M16 21V27M5 16H11M21 16H27"
        stroke="#f87171"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="2.6" fill="#fef08a" />
    </>
  ),
  acid_melt: () => (
    <>
      <path
        d="M16 5C16 5 24 13.5 24 19C24 23.4 20.4 27 16 27C11.6 27 8 23.4 8 19C8 13.5 16 5 16 5Z"
        fill="#10b981"
        stroke="#a7f3d0"
        strokeWidth="1.4"
      />
      <circle cx="14" cy="19" r="2" fill="#bef264" />
    </>
  ),
  war_brew: () => (
    <>
      <path
        d="M13 7H19V12L23 21C23.5 23 22 25 20 25H12C10 25 8.5 23 9 21L13 12V7Z"
        fill="#a3e635"
        stroke="#fef08a"
        strokeWidth="1.4"
      />
      <path d="M16 14V20M13 17H19" stroke="#14532d" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
}

/** Unique Illustrated Icon for each of the 12 Level 3-5 Upgrade Branches! */
export function BranchArtIcon({ branch, size = 26 }: { branch: TowerBranch; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="7"
        fill="#0f172a"
        stroke="#475569"
        strokeWidth="1.4"
      />
      {branch !== 'none' && BRANCH_ART_GLYPHS[branch]()}
    </svg>
  )
}

const TARGET_RULE_GLYPHS: Record<TargetRule, () => ReactNode> = {
  first: () => (
    <path
      d="M3 9H13M9.5 5L14 9L9.5 13"
      stroke="#38bdf8"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  last: () => (
    <path
      d="M15 9H5M8.5 5L4 9L8.5 13"
      stroke="#a78bfa"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  close: () => (
    <>
      <circle cx="9" cy="9" r="6" stroke="#4ade80" strokeWidth="1.8" />
      <circle cx="9" cy="9" r="2.2" fill="#4ade80" />
    </>
  ),
  strong: () => (
    <path
      d="M9 2.5L14.5 5.5V10C14.5 13 12 15 9 16C6 15 3.5 13 3.5 10V5.5L9 2.5Z"
      fill="#f87171"
      stroke="#fecaca"
      strokeWidth="1.2"
    />
  ),
}

/** Distinct Targeting Rule Icon (First, Last, Close, Strong). */
export function TargetRuleIcon({ rule, size = 13 }: { rule: TargetRule; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {TARGET_RULE_GLYPHS[rule]()}
    </svg>
  )
}

const HOME_UPGRADE_GLYPHS: Record<HomeUpgradeId, () => ReactNode> = {
  porch_lamps: () => (
    <>
      <path
        d="M16 6V10M11 10H21L19.5 22H12.5L11 10Z"
        fill="#fbbf24"
        stroke="#fef08a"
        strokeWidth="1.3"
      />
      <rect x="13" y="22" width="6" height="4" rx="1" fill="#475569" />
    </>
  ),
  sturdy_roof: () => (
    <>
      <path
        d="M5 17L16 7L27 17H23V25H9V17H5Z"
        fill="#166534"
        stroke="#4ade80"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M16 12V20M12 16H20" stroke="#bbf7d0" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  bright_windows: () => (
    <>
      <rect
        x="7"
        y="7"
        width="18"
        height="18"
        rx="2.5"
        fill="#fb923c"
        stroke="#fef08a"
        strokeWidth="1.5"
      />
      <path d="M16 7V25M7 16H25" stroke="#1e293b" strokeWidth="2" />
    </>
  ),
  lucky_bells: () => (
    <>
      <path
        d="M10 21L12 11C12 8.5 13.8 7 16 7C18.2 7 20 8.5 20 11L22 21H10Z"
        fill="#a855f7"
        stroke="#f3e8ff"
        strokeWidth="1.4"
      />
      <circle cx="16" cy="24" r="2.2" fill="#e9d5ff" />
    </>
  ),
}

/** Distinct Home Upgrade Icon. */
export function HomeUpgradeIcon({ id, size = 28 }: { id: HomeUpgradeId; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="7"
        fill="#0f172a"
        stroke="#334155"
        strokeWidth="1.4"
      />
      {HOME_UPGRADE_GLYPHS[id]()}
    </svg>
  )
}

const PERK_GLYPHS: Record<PerkId, () => ReactNode> = {
  longer_range: () => (
    <>
      <circle cx="16" cy="16" r="9.5" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="3 2" />
      <circle cx="16" cy="16" r="4" fill="#7dd3fc" />
    </>
  ),
  wave_coins: () => (
    <>
      <circle cx="13" cy="18" r="6" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.4" />
      <circle cx="19.5" cy="13.5" r="5.5" fill="#fbbf24" stroke="#fef9c3" strokeWidth="1.4" />
    </>
  ),
  stronger_ice: () => (
    <path
      d="M16 5V27M5 16H27M8.5 8.5L23.5 23.5M23.5 8.5L8.5 23.5"
      stroke="#67e8f9"
      strokeWidth="2"
      strokeLinecap="round"
    />
  ),
  hot_sparks: () => (
    <path
      d="M16 5C20 10 24 13.5 24 18.5C24 23 20.5 26.5 16 26.5C11.5 26.5 8 23 8 18.5C8 14.5 10.5 11.5 13 9C13 12 14.5 13.5 15.5 13.5C15 10.5 15.5 7.5 16 5Z"
      fill="#fb923c"
      stroke="#fef08a"
      strokeWidth="1.2"
    />
  ),
  fast_recharge: () => (
    <path
      d="M18 5L9 17H16L14 27L23 15H16L18 5Z"
      fill="#c084fc"
      stroke="#f5d0fe"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
  ),
  house_repair: () => (
    <path
      d="M13 7H19V13H25V19H19V25H13V19H7V13H13V7Z"
      fill="#4ade80"
      stroke="#dcfce7"
      strokeWidth="1.3"
    />
  ),
}

/** Distinct Bonus Perk Emblem Icon. */
export function PerkIcon({ id, size = 28 }: { id: PerkId; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="7"
        fill="#0f172a"
        stroke="#475569"
        strokeWidth="1.4"
      />
      {PERK_GLYPHS[id]()}
    </svg>
  )
}
