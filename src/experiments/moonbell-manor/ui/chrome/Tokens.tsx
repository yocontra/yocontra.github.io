import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { IconSvg } from '../../../shared/ui/svgParts.tsx'
import { formatNumber, formatSignedNumber } from '../../../shared/utils/format.ts'
import { THEME } from '../../config/theme.ts'
import { MoonShardIcon } from '../icons/GameplayIcons.tsx'
import { c, fl, p, pg, st } from '../icons/svgHelpers.tsx'
import { SheetCornerFiligree, VictorianRule } from '../icons/UiChromeIcons.tsx'

export const DISPLAY_FONT_STYLE = { fontFamily: THEME.displayFont }

export const Dt = ({ c: cls = '', children }: { c?: string; children: ReactNode }) => (
  <span className={cls ? `mb-display-text ${cls}` : 'mb-display-text'} style={DISPLAY_FONT_STYLE}>
    {children}
  </span>
)

const BTN_ACT =
  'min-w-0 max-w-full active:translate-y-[1px] border font-bold leading-tight uppercase transition-all flex items-center justify-center gap-2 text-center cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2'
const SEC_BTN = `min-h-[44px] sm:min-h-[46px] [@media(max-height:450px)]:min-h-[38px] [@media(max-height:360px)]:min-h-[34px] px-2 min-[380px]:px-3 sm:px-4 py-2 rounded-[11px] gap-1.5 min-[380px]:gap-2 text-[10.5px] min-[380px]:text-[11.5px] sm:text-[13px] tracking-[0.02em] min-[380px]:tracking-[0.04em] sm:tracking-[0.05em] ${BTN_ACT}`

export const VICTORIAN_PANEL =
  'w-full rounded-[12px] bg-[#100b1d]/95 border border-[#c89643]/40 shadow-[inset_0_2px_10px_rgba(0,0,0,0.55)]'
export const VICTORIAN_BTN_PRIMARY = `mb-btn-primary relative w-full min-h-[46px] sm:min-h-[50px] [@media(max-height:450px)]:min-h-[40px] [@media(max-height:360px)]:min-h-[36px] px-4 sm:px-6 py-2 rounded-[12px] border-[#fef3c7]/90 text-[13.5px] sm:text-[15px] [@media(max-height:450px)]:text-[12.5px] tracking-[0.06em] ${BTN_ACT} focus-visible:ring-[#f6da92] focus-visible:ring-offset-2 focus-visible:ring-offset-[#150f24]`
export const VICTORIAN_BTN_SECONDARY = `mb-btn-secondary ${SEC_BTN} border-[#d4a24c]/60 hover:border-[#fae4a4] focus-visible:ring-[#f6da92]`
export const VICTORIAN_BTN_DANGER = `mb-btn-danger ${SEC_BTN} border-[#f08aa3]/70 hover:border-[#fecdd3] focus-visible:ring-[#fda4af]`
export const VICTORIAN_BTN_TEAL = `mb-btn-teal ${SEC_BTN} border-[#5eead4]/75 hover:border-[#ccfbf1] focus-visible:ring-[#5eead4]`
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
  'mb-scroll relative w-full max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)] overflow-y-auto flex flex-col items-center border rounded-[16px] sm:rounded-[18px] p-2.5 min-[380px]:p-3.5 sm:p-6 [@media(min-height:740px)]:sm:p-7 [@media(max-height:450px)]:p-2.5 [@media(max-height:360px)]:p-2'
const FRAME_WIDTH_DEFAULT = 'max-w-[424px] sm:max-w-[480px] md:max-w-[504px]'
const FRAME_WIDTH_WIDE = 'max-w-[900px]'
const FRAME_INNER =
  'relative z-10 w-full flex flex-col items-center gap-2.5 min-[370px]:gap-3 sm:gap-4 [@media(min-height:740px)]:sm:gap-5 [@media(max-height:450px)]:gap-1.5'

export const VictorianModalFrame = ({
  home = false,
  wide = false,
  tone = 'manor',
  zIndex = 40,
  children,
}: {
  home?: boolean
  wide?: boolean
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
    <MenuOverlay
      tone={OVERLAY_TONES[tone]}
      zIndex={zIndex}
      maxWidthClass={wide ? 'max-w-[900px]' : undefined}
    >
      <div
        className={`${FRAME_OUTER} ${wide ? FRAME_WIDTH_WIDE : FRAME_WIDTH_DEFAULT} ${border} ${home ? 'mb-home' : ''}`}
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
  'relative inline-flex items-center justify-center gap-2 bg-gradient-to-r shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_28px_rgba(0,0,0,0.62)] max-w-[94%]'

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
      <span className="leading-snug text-balance text-center">{text}</span>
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
    <Dt c="min-w-0 break-words">{pr.label}</Dt>
  </button>
)

/** A daily reward: what it gives, and how many are left today. */
export const RewardButton = (reward: {
  title: string
  detail: string
  icon: ReactNode
  onClick: () => void
}) => (
  <button
    type="button"
    onClick={reward.onClick}
    className="mb-btn-secondary w-full min-h-[48px] px-3.5 py-2 rounded-[11px] border border-[#e6b04c]/75 flex items-center justify-center gap-3 active:translate-y-[1px]"
  >
    {reward.icon}
    <span className="flex flex-col items-start gap-0.5 text-left">
      <Dt c="text-[13px] text-[#f6da92] leading-tight">{reward.title}</Dt>
      <span className="text-[12px] text-[#f7e7c4] leading-tight tabular-nums">{reward.detail}</span>
    </span>
  </button>
)

export interface DoubleShards {
  readonly shards: number
  readonly doubled: boolean
  readonly left: number
  readonly onDouble: () => void
}

export const DoubleShardsOffer = ({ shards, doubled, left, onDouble }: DoubleShards) => {
  if (doubled) {
    return (
      <span role="status" className="text-[13px] text-[#89f2e4]">
        Moon Shards doubled
      </span>
    )
  }
  return left > 0 && shards > 0 ? (
    <RewardButton
      title="Double your Moon Shards"
      detail={`${formatSignedNumber(shards)} · Left today: ${left}`}
      icon={<MoonShardIcon size={18} />}
      onClick={onDouble}
    />
  ) : null
}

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
        className={`min-w-0 flex flex-col items-center justify-center ${pr.itemClass ?? 'px-1 min-[380px]:px-2'}`}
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
