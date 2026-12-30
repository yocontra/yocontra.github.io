import { IconSvg, type SvgShape } from '../../../shared/ui/svgParts.tsx'
import {
  formatClock,
  formatMultiplier,
  formatNumber,
  formatPercent,
} from '../../../shared/utils/format.ts'
import type { TrayItem } from '../../types.ts'
import {
  HarmonyHeartIcon,
  HearthBlessIcon,
  KeepsakeIcon,
  TeaIcon,
} from '../icons/GameplayIcons.tsx'
import { CAP, c, fl, fs, p, pg, st } from '../icons/svgHelpers.tsx'
import { WingEmblemIcon } from '../icons/UiChromeIcons.tsx'
import { DISPLAY_FONT_STYLE, Dt } from './Tokens.tsx'

const HUD_PILL =
  'relative h-[32px] sm:h-[34px] rounded-[8px] sm:rounded-[9px] border flex items-center whitespace-nowrap'
const HUD_SHADOW = 'shadow-[inset_0_1px_0_rgba(246,218,146,0.22),0_4px_12px_rgba(0,0,0,0.48)]'
const DARK_PILL = 'bg-gradient-to-b from-[#261a3c]/95 to-[#140e24]/95'
const SCORE_STYLE = { ...DISPLAY_FONT_STYLE, textShadow: '0 1px 2px rgba(0,0,0,0.75)' }
const EMBLEM_BOX =
  'mb-emblem w-6 h-6 rounded-[7px] bg-[#100a1d]/90 border border-[#c89643]/45 flex items-center justify-center shrink-0'

export function GameHudNightPlaque(pr: {
  shift: number
  moonCycle: number
  roomName: string
  score: number
}) {
  const cyc = pr.moonCycle > 1
  return (
    <div
      title={`Moon Cycle ${formatNumber(pr.moonCycle)} · Night ${formatNumber(pr.shift)} — ${pr.roomName} (Score: ${formatNumber(pr.score)})`}
      className={`${HUD_PILL} mb-night min-w-0 pl-1.5 pr-2.5 sm:pr-3 ${DARK_PILL} border-[#c89643]/55 ${HUD_SHADOW} gap-1.5 sm:gap-2`}
    >
      <span className={EMBLEM_BOX}>
        <WingEmblemIcon shift={pr.shift} size={15} className="block" />
      </span>
      <div className="min-w-0 flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-[12px] font-bold tracking-wide">
        <span
          className="mb-night-label shrink-0 leading-none text-[#f6da92]"
          style={DISPLAY_FONT_STYLE}
        >
          <span className={cyc ? 'mb-cycle-full' : 'mb-night-full'}>
            {cyc
              ? `C${formatNumber(pr.moonCycle)} · N${formatNumber(pr.shift)}`
              : `Night ${formatNumber(pr.shift)}`}
          </span>
          <span className={cyc ? 'mb-cycle-short' : 'mb-night-short'}>
            {cyc
              ? `C${formatNumber(pr.moonCycle)}·N${formatNumber(pr.shift)}`
              : `N${formatNumber(pr.shift)}`}
          </span>
        </span>
        <span className="mb-room text-[#c89643]/50 leading-none">·</span>
        <span className="mb-room truncate leading-[1.35] text-[#e6d7b8]/85 font-medium text-[12px]">
          {pr.roomName}
        </span>
      </div>
      <span className="mb-night-rule h-3.5 w-px bg-[#c89643]/30 shrink-0" />
      <span
        className="mb-score shrink-0 leading-none min-w-0 pl-0.5 sm:min-w-[46px] text-right text-[11.5px] sm:text-[13px] font-bold text-[#fef3c7] tabular-nums"
        style={SCORE_STYLE}
      >
        {formatNumber(pr.score)}
      </span>
    </div>
  )
}

export function GameHudHarmonyMeter(pr: {
  harmony: number
  maxHarmony: number
  activeHaunts: number
}) {
  const pct = Math.max(
    0,
    Math.min(100, Math.round((pr.harmony / Math.max(1, pr.maxHarmony)) * 100)),
  )
  const low = pct <= 35
  const haunt =
    pr.activeHaunts > 0 ? ` (${pr.activeHaunts} active haunt${pr.activeHaunts > 1 ? 's' : ''})` : ''
  const bdr =
    low || pr.activeHaunts > 0
      ? 'border-[#e06c86]/80 shadow-[0_0_12px_rgba(224,108,134,0.34),0_4px_12px_rgba(0,0,0,0.48)]'
      : `border-[#c89643]/45 ${HUD_SHADOW}`
  let grad = 'from-[#881337] via-[#e11d48] to-[#fda4af]'
  if (pct > 55) {
    grad = 'from-[#0f766e] via-[#2dd4bf] to-[#89f0e4]'
  } else if (pct > 30) {
    grad = 'from-[#a16207] via-[#e6b04c] to-[#f9e29c]'
  }
  return (
    <div
      title={`Manor Harmony: ${formatPercent(pct)}${haunt}`}
      className={`${HUD_PILL} shrink-0 mb-meter px-2 sm:px-2.5 bg-gradient-to-b from-[#261634]/95 to-[#140d21]/95 gap-1.5 sm:gap-2 ${bdr}`}
    >
      <span
        className={`flex items-center justify-center shrink-0 ${low ? 'animate-pulse text-[#f47292]' : 'text-[#e06c86]'}`}
      >
        <HarmonyHeartIcon size={14} filled className="block" />
      </span>
      <div className="mb-health relative w-11 sm:w-16 h-2 sm:h-2.5 rounded-full bg-[#0c0714] border border-[#c89643]/35 overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)] shrink-0">
        <div
          className={`h-full rounded-full transition-all duration-200 bg-gradient-to-r ${grad}`}
          style={{ width: `${pct}%` }}
        />
        <div className="pointer-events-none absolute inset-x-1 top-[1px] h-[2px] rounded-full bg-white/30" />
      </div>
      <span
        className="mb-percent leading-none min-w-[34px] text-right text-[11px] font-bold text-[#f7e7c4] tabular-nums"
        style={DISPLAY_FONT_STYLE}
      >
        {formatPercent(pct)}
      </span>
    </div>
  )
}

const CLOCK_HAND_SHAPES: readonly SvgShape[] = [
  ['l', 12, 12.5, 12, 7.5, st('#f7e7c4', 1.4, CAP)],
  c(12, 12.5, 1.4, fl('#e6b04c')),
  ['r', 10.2, 0.7, 3.6, 2, 0.8, fl('#c89643')],
]
const CLOCK_MODES = {
  last: [
    'bg-gradient-to-b from-[#452811]/95 to-[#241308]/95 border-[#f6da92]/85 text-[#fef3c7]',
    'bg-[#6b3c0e] border-[#fef3c7]/85 text-[#fef3c7]',
    '#f6da92',
    '#fbbf24',
    'LAST',
  ],
  witch: [
    'bg-gradient-to-b from-[#3d1757]/95 to-[#200c30]/95 border-[#d896ff]/80 text-[#f7e7c4]',
    'bg-[#4a1869] border-[#f3d189]/80 text-[#f6da92]',
    '#d896ff',
    '#e879f9',
    '2×',
  ],
  norm: [`${DARK_PILL} border-[#c89643]/50 text-[#f7e7c4]`, '', '#c89643', '#e6b04c', ''],
} as const

export function GameHudMidnightClock(pr: {
  timeLeft: number
  totalTime: number
  witchingHour: boolean
  lastCall?: boolean
}) {
  const frac = Math.max(0, Math.min(1, pr.timeLeft / Math.max(1, pr.totalTime)))
  const circ = 2 * Math.PI * 9.5
  const clockStr = formatClock(pr.timeLeft)
  let [mode, title] = ['norm' as keyof typeof CLOCK_MODES, `Shift time remaining: ${clockStr}`]
  if (pr.lastCall) {
    ;[mode, title] = ['last', `Last Call! ${clockStr} remaining`]
  } else if (pr.witchingHour) {
    ;[mode, title] = ['witch', `Witching Hour (2× points)! ${clockStr} remaining`]
  }
  const [boxCls, badgeCls, rim, arc, badgeText] = CLOCK_MODES[mode]
  const arcOpts = {
    fill: 'none',
    strokeDasharray: circ,
    strokeDashoffset: circ * (1 - frac),
    transform: 'rotate(-90 12 12.5)',
    ...CAP,
  }
  const shapes = [
    c(12, 12.5, 10.2, fs('#110b1f', rim, 1.6)),
    c(12, 12.5, 9.5, st(arc, 2.1, arcOpts)),
    ...CLOCK_HAND_SHAPES,
  ]
  return (
    <div
      title={title}
      className={`${HUD_PILL} shrink-0 mb-meter px-2 sm:px-2.5 gap-1.5 ${HUD_SHADOW} ${boxCls}`}
    >
      <IconSvg
        size={19}
        className="mb-clock block shrink-0 sm:w-[21px] sm:h-[21px]"
        shapes={shapes}
      />
      <span
        className="mb-time leading-none min-w-[32px] sm:min-w-[36px] text-right text-[11px] sm:text-[12px] font-bold tabular-nums"
        style={DISPLAY_FONT_STYLE}
      >
        {clockStr}
      </span>
      {badgeText ? (
        <span
          className={`${pr.lastCall ? 'mb-last-badge ' : ''}pointer-events-none absolute -top-2 -right-2 px-1 py-0.5 rounded border text-[8.5px] font-bold leading-none shadow ${badgeCls}`}
          style={DISPLAY_FONT_STYLE}
        >
          {badgeText}
        </span>
      ) : null}
    </div>
  )
}

const TRAY_SLOTS = ['slot-primary', 'slot-secondary'] as const

export const GameHudTrayPlatter = ({ tray }: { tray: TrayItem[] }) => (
  <div
    title="2-Slot Serving Platter"
    className={`${HUD_PILL} shrink-0 mb-tray px-1.5 sm:px-2 bg-gradient-to-b from-[#261b3b]/95 to-[#140e24]/95 border-[#c89643]/45 ${HUD_SHADOW} gap-1.5`}
  >
    {TRAY_SLOTS.map((key, idx) => {
      const item = tray[idx]
      let [cls, title] = ['bg-[#0e0a19]/85 border-[#c89643]/25', 'Empty tray slot']
      let node = <span className="w-1.5 h-1.5 rounded-full bg-[#c89643]/30" />
      if (item?.kind === 'keepsake') {
        ;[cls, title] = [
          'bg-[#2f1d0d]/95 border-[#e6b04c]/85',
          `Holding keepsake: ${item.keepsake}`,
        ]
        node = <KeepsakeIcon type={item.keepsake} size={14} className="block" />
      } else if (item) {
        const bl = Boolean(item.blessed)
        cls = bl
          ? 'bg-[#36200c]/95 border-[#f6da92] shadow-[0_0_8px_rgba(230,176,76,0.6)]'
          : 'bg-[#1c1430] border-[#4ad4c4]/65'
        title = bl ? `Holding blessed ${item.tea} tea` : `Holding ${item.tea} tea`
        node = (
          <>
            <TeaIcon type={item.tea} size={14} className="block" />
            {bl && <HearthBlessIcon size={10} className="block absolute -top-1 -right-1" />}
          </>
        )
      }
      return (
        <div
          key={key}
          title={title}
          className={`relative w-[22px] h-[22px] sm:w-6 sm:h-6 rounded-full flex items-center justify-center border transition-colors ${cls}`}
        >
          {node}
        </div>
      )
    })}
  </div>
)

export function GameHudStreakBadge({
  streak,
  feverActive: f,
}: {
  streak: number
  feverActive: boolean
}) {
  const toneCls = f
    ? 'bg-gradient-to-b from-[#134c4e]/95 to-[#0a2a2e]/95 border-[#5eead4]/80 text-[#ccfbf1] shadow-[0_0_14px_rgba(74,212,196,0.45)]'
    : 'bg-gradient-to-b from-[#452811]/95 to-[#241308]/95 border-[#e6b04c]/65 text-[#f6da92]'
  const mult = formatMultiplier(streak)
  return (
    <div
      title={f ? `Moonbell Fever active (${mult} score multiplier)` : `Serve streak: ${mult}`}
      className={`h-[28px] sm:h-[30px] px-2.5 rounded-[8px] border flex items-center justify-center gap-1.5 whitespace-nowrap font-bold text-[10.5px] sm:text-[11px] leading-none tracking-[0.06em] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_12px_rgba(0,0,0,0.48)] ${toneCls}`}
      style={DISPLAY_FONT_STYLE}
    >
      <IconSvg
        size={13}
        className="block shrink-0"
        shapes={[
          p(
            'M12 2.5C15.8 6.8 18 10.4 18 14a6 6 0 1 1-12 0c0-3.6 2.2-7.2 6-11.5z',
            fl(f ? '#4ad4c4' : '#e6b04c'),
          ),
          p(
            'M12 9c1.8 2 2.8 3.6 2.8 5.2a2.8 2.8 0 1 1-5.6 0c0-1.6 1-3.2 2.8-5.2z',
            fl(f ? '#ecfeff' : '#fef9c3'),
          ),
        ]}
      />
      <Dt c="leading-none tabular-nums">{f ? `FEVER ${mult}` : `${mult} STREAK`}</Dt>
    </div>
  )
}

const COMPASS_SHAPES: readonly SvgShape[] = [
  c(56, 56, 51, st('#c89643', 1.5, { strokeOpacity: 0.45 })),
  c(56, 56, 43, st('#f6da92', 1, { strokeOpacity: 0.22, strokeDasharray: '4 4' })),
  ...(
    [
      '56,7 59.5,14 52.5,14',
      '56,105 59.5,98 52.5,98',
      '7,56 14,52.5 14,59.5',
      '105,56 98,52.5 98,59.5',
    ] as const
  ).map((pts) => pg(pts, fl('#f6da92', { fillOpacity: 0.6 }))),
]

export const JoystickCompassArt = () => (
  <IconSvg
    size="100%"
    viewBox="0 0 112 112"
    className="pointer-events-none absolute inset-0 w-full h-full"
    shapes={COMPASS_SHAPES}
  />
)
