import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { IconSvg } from '../../../shared/ui/svgParts.tsx'
import { formatNumber, formatSignedNumber } from '../../../shared/utils/format.ts'
import type { RelicDef } from '../../config/catalog.ts'
import { THEME } from '../../config/theme.ts'
import { MoonShardIcon, RelicCharmIcon } from '../icons/GameplayIcons.tsx'
import { c, fl, p, pg, st } from '../icons/svgHelpers.tsx'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  SheetCornerFiligree,
  VictorianRule,
} from '../icons/UiChromeIcons.tsx'

export const DISPLAY_FONT_STYLE = { fontFamily: THEME.displayFont }

export const Dt = ({ c: cls = '', children }: { c?: string; children: ReactNode }) => (
  <span className={cls ? `mb-display-text ${cls}` : 'mb-display-text'} style={DISPLAY_FONT_STYLE}>
    {children}
  </span>
)

const BTN_ACT =
  'active:translate-y-[1px] border font-bold leading-tight uppercase transition-all flex items-center justify-center gap-2 text-center cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2'
const SEC_BTN = `min-h-[44px] sm:min-h-[46px] [@media(max-height:450px)]:min-h-[38px] [@media(max-height:360px)]:min-h-[34px] px-3 sm:px-4 py-2 rounded-[11px] text-[12px] sm:text-[13px] tracking-[0.05em] ${BTN_ACT}`

export const VICTORIAN_PANEL =
  'w-full rounded-[12px] bg-[#100b1d]/95 border border-[#c89643]/40 shadow-[inset_0_2px_10px_rgba(0,0,0,0.55)]'
export const VICTORIAN_BTN_PRIMARY = `mb-btn-primary relative w-full min-h-[46px] sm:min-h-[50px] [@media(max-height:450px)]:min-h-[40px] [@media(max-height:360px)]:min-h-[36px] px-4 sm:px-6 py-2 rounded-[12px] border-[#fef3c7]/90 text-[13.5px] sm:text-[15px] [@media(max-height:450px)]:text-[12.5px] tracking-[0.06em] ${BTN_ACT} focus-visible:ring-[#f6da92] focus-visible:ring-offset-2 focus-visible:ring-offset-[#150f24]`
export const VICTORIAN_BTN_SECONDARY = `mb-btn-secondary ${SEC_BTN} border-[#d4a24c]/60 hover:border-[#fae4a4] focus-visible:ring-[#f6da92]`
export const VICTORIAN_BTN_DANGER = `mb-btn-danger ${SEC_BTN} border-[#f08aa3]/70 hover:border-[#fecdd3] focus-visible:ring-[#fda4af]`
export const VICTORIAN_BTN_TEAL = `mb-btn-teal ${SEC_BTN} border-[#5eead4]/75 hover:border-[#ccfbf1] focus-visible:ring-[#5eead4]`
export const VICTORIAN_BTN_STEPPER =
  'mb-btn-secondary w-9 h-9 min-[370px]:w-10 min-[370px]:h-10 sm:w-11 sm:h-11 shrink-0 rounded-[10px] active:translate-y-[1px] border border-[#d4a24c]/60 hover:border-[#fae4a4] transition-all flex items-center justify-center cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6da92]'
export const VICTORIAN_KBD_CAP =
  'inline-flex items-center justify-center min-w-[22px] h-[20px] px-1.5 rounded-[5px] bg-gradient-to-b from-[#33244c] to-[#1a112b] border border-[#c89643]/55 text-[10px] font-bold leading-none tracking-wide text-[#f7e7c4] shadow-[inset_0_1px_0_rgba(243,209,137,0.25),0_1px_2px_rgba(0,0,0,0.65)]'

type ModalTone = 'manor' | 'danger' | 'victory'
type BannerTone = 'gold' | 'teal' | 'violet' | 'rose'

const OVERLAY_TONES = { manor: 'neutral', danger: 'danger', victory: 'victory' } as const
const FRAME_TONES: Record<ModalTone, readonly [string, string]> = {
  danger: ['border-[#c96a7e]/65', '39,17,32|23,11,24|15,7,17|253,186,199,0.22|224,108,134,0.22'],
  victory: ['border-[#dfb058]/70', '35,25,56|21,16,38|14,10,26|254,243,199,0.3|200,150,67,0.2'],
  manor: ['border-[#c89643]/60', '32,22,52|21,15,36|14,10,25|246,218,146,0.24|200,150,67,0.2'],
}
const FRAME_OUTER =
  'mb-scroll relative w-full max-w-[424px] sm:max-w-[480px] md:max-w-[504px] max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border rounded-[16px] sm:rounded-[18px] p-3.5 min-[370px]:p-4 sm:p-6 [@media(min-height:740px)]:sm:p-7 [@media(max-height:450px)]:p-2.5 [@media(max-height:360px)]:p-2'
const FRAME_INNER =
  'relative z-10 w-full flex flex-col items-center gap-2.5 min-[370px]:gap-3 sm:gap-4 [@media(min-height:740px)]:sm:gap-5 [@media(max-height:450px)]:gap-1.5'

export const VictorianModalFrame = ({
  home = false,
  tone = 'manor',
  zIndex = 40,
  children,
}: {
  home?: boolean
  tone?: ModalTone
  zIndex?: 40 | 50
  children: ReactNode
}) => {
  const [border, rgb] = FRAME_TONES[tone]
  const [c1, c2, c3, inset, halo] = rgb.split('|')
  const bg = home
    ? `linear-gradient(180deg,rgba(${c1},0.84),rgba(${c2},0.88) 55%,rgba(${c3},0.92))`
    : `linear-gradient(180deg, rgba(${c1},0.96) 0%, rgba(${c2},0.97) 55%, rgba(${c3},0.98) 100%)`
  const boxShadow = `inset 0 1px 0 rgba(${inset}), 0 26px 64px rgba(0,0,0,0.82)`
  const haloBg = `radial-gradient(circle at 50% 0%, rgba(${halo}), transparent 56%)`
  return (
    <MenuOverlay tone={OVERLAY_TONES[tone]} zIndex={zIndex}>
      <div
        className={`${FRAME_OUTER} ${border} ${home ? 'mb-home' : ''}`}
        style={{ background: bg, boxShadow }}
      >
        <div
          className="pointer-events-none absolute inset-0 rounded-[16px] sm:rounded-[18px] opacity-40"
          style={{ background: haloBg }}
          aria-hidden="true"
        />
        <SheetCornerFiligree />
        <div className={FRAME_INNER}>{children}</div>
      </div>
    </MenuOverlay>
  )
}

const BANNER_TONES: Record<BannerTone, readonly [string, string]> = {
  rose: [
    'from-[#441225]/95 via-[#2b0b18]/95 to-[#441225]/95 border-[#e06c86]/70 text-[#fde4e9]',
    '#f47292',
  ],
  teal: [
    'from-[#10383c]/95 via-[#0a2328]/95 to-[#10383c]/95 border-[#4ad4c4]/70 text-[#d6faf5]',
    '#5eead4',
  ],
  violet: [
    'from-[#341652]/95 via-[#1e0d33]/95 to-[#341652]/95 border-[#c084fc]/70 text-[#f3e8ff]',
    '#d8b4fe',
  ],
  gold: [
    'from-[#3b2210]/95 via-[#241309]/95 to-[#3b2210]/95 border-[#d4a24c]/75 text-[#f7e7c4]',
    '#f6da92',
  ],
}
const BANNER_WRAP =
  'relative inline-flex items-center justify-center gap-2 bg-gradient-to-r backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_28px_rgba(0,0,0,0.62)] max-w-[94%]'

export function GameBannerRibbon({
  text,
  tone = 'gold',
  large = false,
}: {
  text: string
  tone?: BannerTone
  large?: boolean
}) {
  const [toneCls, gemFill] = BANNER_TONES[tone]
  const gem = (
    <IconSvg
      size={10}
      viewBox="0 0 12 12"
      className="block shrink-0"
      shapes={[pg('6,0.5 11.5,6 6,11.5 0.5,6', fl(gemFill))]}
    />
  )
  const sizeCls = large
    ? 'min-h-[46px] px-5 sm:px-6 py-2 rounded-[13px] text-[16px] sm:text-[22px] font-bold tracking-[0.06em]'
    : 'min-h-[32px] px-3.5 sm:px-4 py-1.5 rounded-[10px] text-[12px] sm:text-[13px] font-semibold tracking-wide'
  return (
    <div
      className={`${BANNER_WRAP} ${toneCls} ${sizeCls}`}
      style={{ fontFamily: large ? THEME.displayFont : THEME.fontFamily }}
    >
      {gem}
      <span className="leading-snug text-center">{text}</span>
      {gem}
    </div>
  )
}

const ATMOSPHERE_CORNERS = [
  ['tl', 'top-12 left-2'],
  ['tr', 'top-12 right-2 -scale-x-100'],
  ['bl', 'bottom-2 left-2 -scale-y-100'],
  ['br', 'bottom-2 right-2 -scale-x-100 -scale-y-100'],
] as const

export function GameplayAtmosphereFrame({
  feverActive,
  witchingHour,
}: {
  feverActive: boolean
  witchingHour: boolean
}) {
  if (!(feverActive || witchingHour)) {
    return null
  }
  const stroke = feverActive ? '#4ad4c4' : '#d896ff'
  const glow = feverActive
    ? 'inset 0 0 54px rgba(74, 212, 196, 0.2)'
    : 'inset 0 0 60px rgba(192, 100, 245, 0.22)'
  const shapes = [
    p('M3 26V10C3 6.1 6.1 3 10 3H26', st(stroke, 2, { strokeLinecap: 'round' })),
    c(9.5, 9.5, 2.2, fl(stroke)),
  ]
  return (
    <div
      className="pointer-events-none absolute inset-0 z-[5] transition-opacity duration-500"
      style={{ boxShadow: glow }}
      aria-hidden="true"
    >
      {ATMOSPHERE_CORNERS.map(([id, cls]) => (
        <IconSvg
          key={id}
          size={36}
          viewBox="0 0 36 36"
          className={`absolute ${cls} opacity-60`}
          shapes={shapes}
        />
      ))}
    </div>
  )
}

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const BTN_CLS = {
  primary: VICTORIAN_BTN_PRIMARY,
  secondary: VICTORIAN_BTN_SECONDARY,
  danger: VICTORIAN_BTN_DANGER,
} as const
const ICON_BOX =
  'max-[350px]:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] bg-[#1d1433] border border-[#d4a24c]/50 flex items-center justify-center shrink-0'
const STEP_TITLE =
  'w-full text-left text-[12px] sm:text-[13px] font-bold leading-snug tracking-[0.02em] text-[#fff8ea]'
const HEAD_DEF = 'text-[22px] [@media(max-height:450px)]:text-[18px] text-[#f6da92]'
const RULE_DEF = '[@media(max-height:450px)]:hidden max-w-[200px] -mt-1'

export const ic = (Icon: LucideIcon, size = 14, cls = '') => (
  <Icon size={size} className={cls ? `block shrink-0 ${cls}` : 'block shrink-0'} />
)

export function formatShortDate(dateKey: string): string {
  const [y, mRaw, dRaw] = dateKey.split('-')
  const [m, d] = [Number(mRaw) - 1, Number(dRaw)]
  return y && m >= 0 && m <= 11 && Number.isFinite(d) ? `${MONTHS[m]} ${d}` : dateKey
}

export interface ModalBtnSpec {
  label: string
  title: string
  icon: ReactNode
  onClick: () => void
  tone?: keyof typeof BTN_CLS
  extraClass?: string
  testId?: string
}

export const ModalBtn = (pr: ModalBtnSpec) => (
  <button
    type="button"
    title={pr.title}
    onClick={pr.onClick}
    data-testid={pr.testId}
    style={DISPLAY_FONT_STYLE}
    className={`${BTN_CLS[pr.tone ?? 'secondary']} ${pr.extraClass ?? ''}`}
  >
    {pr.icon}
    <Dt>{pr.label}</Dt>
  </button>
)

export const mBtn = ([label, title, icon, onClick, extra]: readonly [
  string,
  string,
  ReactNode,
  () => void,
  Partial<ModalBtnSpec>?,
]) => <ModalBtn label={label} title={title} icon={icon} onClick={onClick} {...extra} />

export const ShardAmount = ({
  amount,
  signed,
  size = 12,
  suffix,
  className = '',
}: {
  amount: number
  signed?: boolean
  size?: number
  suffix?: string
  className?: string
}) => {
  const num = signed ? formatSignedNumber(amount) : formatNumber(amount)
  const label = suffix ? `${num} ${suffix}` : num
  return (
    <span
      className={`inline-flex items-center gap-1 tabular-nums ${className}`}
      style={DISPLAY_FONT_STYLE}
    >
      <MoonShardIcon size={size} className="block shrink-0" />
      <Dt>{label}</Dt>
    </span>
  )
}

export const ModalHeading = (pr: { title: string; titleClass?: string; ruleClass?: string }) => (
  <>
    <h2
      className={`font-bold leading-tight tracking-[0.06em] text-center ${pr.titleClass ?? HEAD_DEF}`}
      style={DISPLAY_FONT_STYLE}
    >
      {pr.title}
    </h2>
    <VictorianRule className={pr.ruleClass ?? RULE_DEF} />
  </>
)

export type StatItem = readonly [string, string, string, string?]

export const StatPanel = (pr: {
  items: readonly StatItem[]
  colsClass: string
  panelClass?: string
  itemClass?: string
  valCls?: string
  lblCls?: string
}) => (
  <div className={`${VICTORIAN_PANEL} grid ${pr.colsClass} divide-x ${pr.panelClass ?? 'py-2.5'}`}>
    {pr.items.map(([val, lbl, vc, lc]) => (
      <div
        key={lbl}
        className={`flex flex-col items-center justify-center ${pr.itemClass ?? 'px-2'}`}
      >
        <span
          className={`font-bold leading-tight ${pr.valCls ?? ''} ${vc}`}
          style={DISPLAY_FONT_STYLE}
        >
          {val}
        </span>
        <span className={`mt-0.5 leading-tight ${lc ?? pr.lblCls ?? 'text-[11px] text-[#cbb692]'}`}>
          {lbl}
        </span>
      </div>
    ))}
  </div>
)

export function CarouselSelectorCard(pr: {
  noun: string
  onStep: (dir: 1 | -1) => void
  icon: ReactNode
  title: string
  subtitle: string
  subtitleClass?: string
  className?: string
}) {
  const stepEdge = (dir: -1 | 1) => {
    const Icon = dir < 0 ? ChevronLeftIcon : ChevronRightIcon
    const dirLabel = dir < 0 ? 'Previous' : 'Next'
    return (
      <button
        type="button"
        aria-label={`${dirLabel} ${pr.noun}`}
        title={`${dirLabel} ${pr.noun} (current: ${pr.title})`}
        onClick={() => pr.onStep(dir)}
        className={VICTORIAN_BTN_STEPPER}
      >
        <Icon size={17} className="text-[#fae4a4]" />
      </button>
    )
  }
  return (
    <div
      className={`${VICTORIAN_PANEL} flex items-center justify-between gap-2 sm:gap-3 px-2 sm:px-3 py-2 ${pr.className ?? ''}`}
    >
      {stepEdge(-1)}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <span className={ICON_BOX}>{pr.icon}</span>
        <div className="flex flex-col justify-center items-start gap-0.5 min-w-0 flex-1">
          <span className={STEP_TITLE} style={DISPLAY_FONT_STYLE}>
            {pr.title}
          </span>
          <span
            className={`w-full text-left text-[11.5px] sm:text-[12px] leading-snug ${pr.subtitleClass ?? 'text-[#ded6eb]'}`}
          >
            {pr.subtitle}
          </span>
        </div>
      </div>
      {stepEdge(1)}
    </div>
  )
}

export const RelicSelectorCard = ({
  relic,
  onCycle,
  className = '',
}: {
  relic: RelicDef
  onCycle: (dir: 1 | -1) => void
  className?: string
}) => (
  <CarouselSelectorCard
    noun="Relic"
    onStep={onCycle}
    icon={<RelicCharmIcon id={relic.id} size={21} color={relic.accent} className="block" />}
    title={relic.name}
    subtitle={relic.effect}
    className={`min-h-[62px] sm:min-h-[66px] ${className}`}
  />
)
