import {
  formatClock,
  formatMultiplier,
  formatNumber,
  formatPercent,
} from '../../../shared/utils/format.ts'
import { THEME } from '../../config/theme.ts'
import type { TrayItem } from '../../types.ts'
import {
  HarmonyHeartIcon,
  HearthBlessIcon,
  KeepsakeIcon,
  TeaIcon,
} from '../icons/GameplayIcons.tsx'
import { WingEmblemIcon } from '../icons/UiChromeIcons.tsx'

/**
 * Bespoke Ornate Brass & Velvet Night + Score Crest Plaque for the gameplay HUD.
 * Fixed numeric score width eliminates horizontal jitter as points increase.
 */
export function GameHudNightPlaque({
  shift,
  moonCycle,
  roomName,
  score,
}: {
  shift: number
  moonCycle: number
  roomName: string
  score: number
}) {
  return (
    <div
      title={`Moon Cycle ${moonCycle} · Night ${shift} — ${roomName} (Score: ${formatNumber(score)})`}
      className="relative h-[32px] sm:h-[34px] pl-1.5 pr-2.5 sm:pr-3 rounded-[8px] sm:rounded-[9px] bg-gradient-to-b from-[#261a3c]/95 to-[#140e24]/95 border border-[#c89643]/55 shadow-[inset_0_1px_0_rgba(246,218,146,0.25),0_4px_12px_rgba(0,0,0,0.48)] flex items-center gap-1.5 sm:gap-2 whitespace-nowrap"
    >
      <span className="max-[379px]:hidden w-6 h-6 rounded-[7px] bg-[#100a1d]/90 border border-[#c89643]/45 flex items-center justify-center shrink-0">
        <WingEmblemIcon shift={shift} size={15} className="block" />
      </span>
      <div className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-[12px] font-bold tracking-wide">
        <span className="leading-none text-[#f6da92]" style={{ fontFamily: THEME.displayFont }}>
          {moonCycle > 1 ? (
            <>
              <span className="max-[440px]:hidden">
                C{moonCycle} · N{shift}
              </span>
              <span className="hidden max-[440px]:inline">
                C{moonCycle}·N{shift}
              </span>
            </>
          ) : (
            <>
              <span className="max-[390px]:hidden">Night {shift}</span>
              <span className="hidden max-[390px]:inline">N{shift}</span>
            </>
          )}
        </span>
        <span className="max-[680px]:hidden text-[#c89643]/50 leading-none">·</span>
        <span className="max-[680px]:hidden leading-none text-[#e6d7b8]/85 font-medium text-[12px]">
          {roomName}
        </span>
      </div>
      <span className="h-3.5 w-px bg-[#c89643]/30 shrink-0" />
      <span
        className="leading-none min-w-[46px] sm:min-w-[54px] text-right text-[11.5px] sm:text-[13px] font-bold text-[#fef3c7] tabular-nums"
        style={{
          fontFamily: THEME.displayFont,
          textShadow: '0 1px 2px rgba(0,0,0,0.75)',
        }}
      >
        {formatNumber(score)}
      </span>
    </div>
  )
}

function getHarmonyBarGradient(pct: number): string {
  if (pct > 55) {
    return 'bg-gradient-to-r from-[#0f766e] via-[#2dd4bf] to-[#89f0e4]'
  }
  if (pct > 30) {
    return 'bg-gradient-to-r from-[#a16207] via-[#e6b04c] to-[#f9e29c]'
  }
  return 'bg-gradient-to-r from-[#881337] via-[#e11d48] to-[#fda4af]'
}

/**
 * Bespoke Brass & Velvet Harmony Meter Widget with fixed numeric slot (zero shift).
 */
export function GameHudHarmonyMeter({
  harmony,
  maxHarmony,
  activeHaunts,
}: {
  harmony: number
  maxHarmony: number
  activeHaunts: number
}) {
  const pct = Math.max(0, Math.min(100, Math.round((harmony / Math.max(1, maxHarmony)) * 100)))
  const low = pct <= 35

  return (
    <div
      title={`Manor Harmony: ${formatPercent(pct)}${activeHaunts > 0 ? ` (${activeHaunts} active haunt${activeHaunts > 1 ? 's' : ''})` : ''}`}
      className={`h-[32px] sm:h-[34px] px-2 sm:px-2.5 rounded-[8px] sm:rounded-[9px] bg-gradient-to-b from-[#261634]/95 to-[#140d21]/95 border ${
        low || activeHaunts > 0
          ? 'border-[#e06c86]/80 shadow-[0_0_12px_rgba(224,108,134,0.34),0_4px_12px_rgba(0,0,0,0.48)]'
          : 'border-[#c89643]/45 shadow-[inset_0_1px_0_rgba(246,218,146,0.2),0_4px_12px_rgba(0,0,0,0.48)]'
      } flex items-center gap-1.5 sm:gap-2 whitespace-nowrap`}
    >
      <span
        className={`flex items-center justify-center shrink-0 ${
          low ? 'animate-pulse text-[#f47292]' : 'text-[#e06c86]'
        }`}
      >
        <HarmonyHeartIcon size={14} filled className="block" />
      </span>
      <div className="relative w-9 min-[380px]:w-11 sm:w-16 h-2 sm:h-2.5 rounded-full bg-[#0c0714] border border-[#c89643]/35 overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)] shrink-0">
        <div
          className={`h-full rounded-full transition-all duration-200 ${getHarmonyBarGradient(pct)}`}
          style={{ width: `${pct}%` }}
        />
        <div className="pointer-events-none absolute inset-x-1 top-[1px] h-[2px] rounded-full bg-white/30" />
      </div>
      <span
        className="max-[420px]:hidden leading-none min-w-[34px] text-right text-[11px] font-bold text-[#f7e7c4] tabular-nums"
        style={{ fontFamily: THEME.displayFont }}
      >
        {formatPercent(pct)}
      </span>
    </div>
  )
}

function getClockPalette(lastCall: boolean, witchingHour: boolean) {
  if (lastCall) {
    return {
      container:
        'bg-gradient-to-b from-[#452811]/95 to-[#241308]/95 border-[#f6da92]/85 text-[#fef3c7]',
      rim: '#f6da92',
      arc: '#fbbf24',
    }
  }
  if (witchingHour) {
    return {
      container:
        'bg-gradient-to-b from-[#3d1757]/95 to-[#200c30]/95 border-[#d896ff]/80 text-[#f7e7c4]',
      rim: '#d896ff',
      arc: '#e879f9',
    }
  }
  return {
    container:
      'bg-gradient-to-b from-[#261a3c]/95 to-[#140e24]/95 border-[#c89643]/50 text-[#f7e7c4]',
    rim: '#c89643',
    arc: '#e6b04c',
  }
}

/**
 * Bespoke Antique Brass Pocket-Watch Midnight Clock with locked width (zero shift).
 */
export function GameHudMidnightClock({
  timeLeft,
  totalTime,
  witchingHour,
  lastCall = false,
}: {
  timeLeft: number
  totalTime: number
  witchingHour: boolean
  lastCall?: boolean
}) {
  const frac = Math.max(0, Math.min(1, timeLeft / Math.max(1, totalTime)))
  const radius = 9.5
  const circ = 2 * Math.PI * radius
  const dashOffset = circ * (1 - frac)
  const palette = getClockPalette(lastCall, witchingHour)
  let clockTitle = `Shift time remaining: ${formatClock(timeLeft)}`
  if (lastCall) {
    clockTitle = `Last Call! ${formatClock(timeLeft)} remaining`
  } else if (witchingHour) {
    clockTitle = `Witching Hour (2× points)! ${formatClock(timeLeft)} remaining`
  }

  return (
    <div
      title={clockTitle}
      className={`relative h-[32px] sm:h-[34px] px-2 sm:px-2.5 rounded-[8px] sm:rounded-[9px] border flex items-center gap-1.5 whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.22),0_4px_12px_rgba(0,0,0,0.48)] ${palette.container}`}
    >
      <svg
        width="19"
        height="19"
        viewBox="0 0 24 24"
        className="block shrink-0 sm:w-[21px] sm:h-[21px]"
        aria-hidden="true"
      >
        <circle cx="12" cy="12.5" r="10.2" fill="#110b1f" stroke={palette.rim} strokeWidth="1.6" />
        <circle
          cx="12"
          cy="12.5"
          r={radius}
          fill="none"
          stroke={palette.arc}
          strokeWidth="2.1"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform="rotate(-90 12 12.5)"
        />
        <line
          x1="12"
          y1="12.5"
          x2="12"
          y2="7.5"
          stroke="#f7e7c4"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12.5" r="1.4" fill="#e6b04c" />
        <rect x="10.2" y="0.7" width="3.6" height="2" rx="0.8" fill="#c89643" />
      </svg>
      <span
        className="leading-none min-w-[32px] sm:min-w-[36px] text-right text-[11px] sm:text-[12px] font-bold tabular-nums"
        style={{ fontFamily: THEME.displayFont }}
      >
        {formatClock(timeLeft)}
      </span>
      {lastCall || witchingHour ? (
        <span
          className={`pointer-events-none absolute -top-2 -right-2 px-1 py-0.5 rounded border text-[8.5px] font-bold leading-none shadow ${
            lastCall
              ? 'bg-[#6b3c0e] border-[#fef3c7]/85 text-[#fef3c7]'
              : 'bg-[#4a1869] border-[#f3d189]/80 text-[#f6da92]'
          }`}
          style={{ fontFamily: THEME.displayFont }}
        >
          {lastCall ? 'LAST' : '2×'}
        </span>
      ) : null}
    </div>
  )
}

const TRAY_SLOT_KEYS = ['slot-primary', 'slot-secondary'] as const

function getTraySlotClass(item: TrayItem | undefined, blessed: boolean): string {
  if (!item) {
    return 'bg-[#0e0a19]/85 border-[#c89643]/25'
  }
  if (blessed) {
    return 'bg-[#36200c]/95 border-[#f6da92] shadow-[0_0_8px_rgba(230,176,76,0.6)]'
  }
  if (item.kind === 'keepsake') {
    return 'bg-[#2f1d0d]/95 border-[#e6b04c]/85'
  }
  return 'bg-[#1c1430] border-[#4ad4c4]/65'
}

function TraySlotGraphic({ item, blessed }: { item: TrayItem | undefined; blessed: boolean }) {
  if (!item) {
    return <span className="w-1.5 h-1.5 rounded-full bg-[#c89643]/30" />
  }
  if (item.kind === 'keepsake') {
    return <KeepsakeIcon type={item.keepsake} size={14} className="block" />
  }
  return (
    <>
      <TeaIcon type={item.tea} size={14} className="block" />
      {blessed ? (
        <span className="absolute -top-1 -right-1">
          <HearthBlessIcon size={10} className="block" />
        </span>
      ) : null}
    </>
  )
}

/**
 * Bespoke Engraved Silver & Brass 2-Slot Serving Platter Hotbar.
 */
export function GameHudTrayPlatter({ tray }: { tray: TrayItem[] }) {
  return (
    <div
      title="2-Slot Serving Platter"
      className="h-[32px] sm:h-[34px] px-1.5 sm:px-2 rounded-[8px] sm:rounded-[9px] bg-gradient-to-b from-[#261b3b]/95 to-[#140e24]/95 border border-[#c89643]/45 shadow-[inset_0_1px_0_rgba(246,218,146,0.22),0_4px_12px_rgba(0,0,0,0.48)] flex items-center gap-1.5 whitespace-nowrap"
    >
      {TRAY_SLOT_KEYS.map((slotKey, slotIdx) => {
        const item = tray[slotIdx]
        const blessed = Boolean(item && item.kind === 'tea' && item.blessed)
        let slotTitle = 'Empty tray slot'
        if (item?.kind === 'keepsake') {
          slotTitle = `Holding keepsake: ${item.keepsake}`
        } else if (item?.kind === 'tea') {
          slotTitle = blessed ? `Holding blessed ${item.tea} tea` : `Holding ${item.tea} tea`
        }
        return (
          <div
            key={slotKey}
            title={slotTitle}
            className={`relative w-[22px] h-[22px] sm:w-6 sm:h-6 rounded-full flex items-center justify-center border transition-colors ${getTraySlotClass(item, blessed)}`}
          >
            <TraySlotGraphic item={item} blessed={blessed} />
          </div>
        )
      })}
    </div>
  )
}

/**
 * Bespoke Victorian Spectral-Flame Streak & Moonbell Fever Crest.
 */
export function GameHudStreakBadge({
  streak,
  feverActive,
}: {
  streak: number
  feverActive: boolean
}) {
  return (
    <div
      title={
        feverActive
          ? `Moonbell Fever active (${formatMultiplier(streak)} score multiplier)`
          : `Serve streak: ${formatMultiplier(streak)}`
      }
      className={`h-[28px] sm:h-[30px] px-2.5 rounded-[8px] border flex items-center justify-center gap-1.5 whitespace-nowrap font-bold text-[10.5px] sm:text-[11px] leading-none tracking-[0.06em] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_12px_rgba(0,0,0,0.48)] ${
        feverActive
          ? 'bg-gradient-to-b from-[#134c4e]/95 to-[#0a2a2e]/95 border-[#5eead4]/80 text-[#ccfbf1] shadow-[0_0_14px_rgba(74,212,196,0.45)]'
          : 'bg-gradient-to-b from-[#452811]/95 to-[#241308]/95 border-[#e6b04c]/65 text-[#f6da92]'
      }`}
      style={{ fontFamily: THEME.displayFont }}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        className="block shrink-0"
        aria-hidden="true"
      >
        <path
          d="M12 2.5C15.8 6.8 18 10.4 18 14a6 6 0 1 1-12 0c0-3.6 2.2-7.2 6-11.5z"
          fill={feverActive ? '#4ad4c4' : '#e6b04c'}
        />
        <path
          d="M12 9c1.8 2 2.8 3.6 2.8 5.2a2.8 2.8 0 1 1-5.6 0c0-1.6 1-3.2 2.8-5.2z"
          fill={feverActive ? '#ecfeff' : '#fef9c3'}
        />
      </svg>
      <span className="leading-none tabular-nums">
        {feverActive ? `FEVER ${formatMultiplier(streak)}` : `${formatMultiplier(streak)} STREAK`}
      </span>
    </div>
  )
}

/**
 * Engraved antique brass compass-rose SVG backdrop mounted inside the mobile FloatingStick.
 */
export function JoystickCompassArt() {
  return (
    <svg
      viewBox="0 0 112 112"
      className="pointer-events-none absolute inset-0 w-full h-full"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="56" cy="56" r="51" stroke="#c89643" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle
        cx="56"
        cy="56"
        r="43"
        stroke="#f6da92"
        strokeOpacity="0.22"
        strokeWidth="1"
        strokeDasharray="4 4"
      />
      <polygon points="56,7 59.5,14 52.5,14" fill="#f6da92" fillOpacity="0.6" />
      <polygon points="56,105 59.5,98 52.5,98" fill="#f6da92" fillOpacity="0.6" />
      <polygon points="7,56 14,52.5 14,59.5" fill="#f6da92" fillOpacity="0.6" />
      <polygon points="105,56 98,52.5 98,59.5" fill="#f6da92" fillOpacity="0.6" />
    </svg>
  )
}
