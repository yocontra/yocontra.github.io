import { Html } from '@react-three/drei'
import { IconSvg } from '../../../shared/ui/svgParts.tsx'
import type { ActiveGhostOrder, TeaType } from '../../types.ts'
import {
  CheckSealIcon,
  HearthBlessIcon,
  KeepsakeIcon,
  SpectralBellIcon,
  TeaIcon,
} from '../../ui/icons/GameplayIcons.tsx'
import { c, st } from '../../ui/icons/svgHelpers.tsx'
import { ArrowRightIcon, PlusIcon } from '../../ui/icons/UiChromeIcons.tsx'

export interface OrderMedallionProps {
  order: ActiveGhostOrder
  patiencePct: number
  barColor: string
  urgent: boolean
  firstDelivered: boolean
  secondDelivered: boolean
  isNearby: boolean
  isHoldingMatch: boolean
  needsBellPing: boolean
  canTapAct?: boolean
  onActionTap?: () => void
  htmlScale: number
}

const DOTS = [
  [31, 2.2],
  [31, 59.8],
  [2.2, 31],
  [59.8, 31],
] as const
const RING = { cx: 31, cy: 31, r: 24.5, fill: 'none', strokeWidth: 4.4 } as const
const CARD_CLS =
  'relative flex flex-col items-center gap-1 px-2.5 py-2 rounded-[12px] bg-gradient-to-b border-2 transition-transform'
const DUO_CLS =
  'from-[#23173a]/95 to-[#120c22]/95 shadow-[inset_0_1px_0_rgba(246,218,146,0.28),0_10px_28px_rgba(0,0,0,0.72)]'
const BLESS_CLS =
  'from-[#331f16]/95 to-[#190f24]/95 shadow-[inset_0_1px_0_rgba(246,218,146,0.35),0_10px_28px_rgba(200,150,67,0.38)]'
const CIRCLE_CLS =
  'relative w-[62px] h-[62px] rounded-full bg-gradient-to-b from-[#23193b]/95 to-[#110c21]/95 flex items-center justify-center shadow-[inset_0_1px_0_rgba(254,243,199,0.25),0_10px_28px_rgba(0,0,0,0.7)] transition-transform'

const pointerTip = ([w, h]: readonly [number, number], fill: string, sw: number, op?: number) => (
  <IconSvg
    size={w}
    viewBox={`0 0 ${w} ${h}`}
    className={w === 16 ? '-mt-[1px] w-4 h-[9px]' : '-mt-[1px] w-3 h-[7px]'}
    shapes={[
      [
        'pg',
        `1,0 ${w - 1},0 ${w / 2},${h - 0.5}`,
        { fill, stroke: '#fcd34d', strokeOpacity: op, strokeWidth: sw },
      ],
    ]}
  />
)

function duoSlot(teaType: TeaType, delivered: boolean) {
  const tone = delivered
    ? 'bg-emerald-950/90 border-emerald-400/70 opacity-65'
    : 'bg-[#0e0a1a]/90 border-amber-200/30'
  return (
    <span
      className={`relative w-[36px] h-[36px] rounded-xl flex items-center justify-center border ${tone}`}
    >
      <TeaIcon type={teaType} size={26} />
      {Boolean(delivered) && (
        <span className="absolute -top-1.5 -right-1.5">
          <CheckSealIcon size={15} />
        </span>
      )}
    </span>
  )
}

function CardMedallion({
  p,
  isDuo,
  isHighlight,
}: {
  p: OrderMedallionProps
  isDuo: boolean
  isHighlight: boolean
}) {
  let borderCls = isDuo ? 'border-[#c89643]/85' : 'border-[#d4a24c]'
  if (isHighlight) {
    borderCls = 'scale-110 border-[#5eead4] ring-2 ring-[#4ad4c4]/75'
  } else if (p.urgent) {
    borderCls = 'border-[#e06c86] ring-2 ring-[#e06c86]/75'
  }
  const dotCls = `w-1.5 h-1.5 rounded-full ${isDuo ? 'bg-amber-300/70' : 'bg-amber-300'}`
  return (
    <>
      <div className={`${CARD_CLS} ${isDuo ? DUO_CLS : BLESS_CLS} ${borderCls}`}>
        <span className={`absolute top-1 left-1 ${dotCls}`} />
        <span className={`absolute top-1 right-1 ${dotCls}`} />
        {isDuo && p.order.secondTeaType ? (
          <div className="flex items-center gap-1.5">
            {duoSlot(p.order.teaType, p.firstDelivered)}
            <PlusIcon size={13} className="text-amber-200 shrink-0" />
            {duoSlot(p.order.secondTeaType, p.secondDelivered)}
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <TeaIcon type={p.order.teaType} size={30} />
            <ArrowRightIcon size={15} className="text-amber-300 shrink-0" />
            <HearthBlessIcon size={24} />
          </div>
        )}
        <div className="w-full h-2 rounded-full bg-[#090612] border border-white/15 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-150"
            style={{ width: `${p.patiencePct}%`, backgroundColor: p.barColor }}
          />
        </div>
      </div>
      {pointerTip([16, 9], isDuo ? '#120c22' : '#190f24', 1.5, isDuo ? 0.75 : undefined)}
    </>
  )
}

function CircleMedallion({ p, isHighlight }: { p: OrderMedallionProps; isHighlight: boolean }) {
  const { order, patiencePct, barColor, urgent } = p
  const circ = 2 * Math.PI * 24.5
  let [ringCls, stroke] = ['', '#d97706']
  if (isHighlight) {
    ;[ringCls, stroke] = [
      'scale-110 ring-2 ring-emerald-300/95 shadow-[0_0_24px_rgba(52,211,153,0.6)]',
      '#6ee7b7',
    ]
  } else if (urgent) {
    ;[ringCls, stroke] = ['ring-2 ring-rose-400/95', '#fb7185']
  }
  const isKeepsake = order.orderKind === 'keepsake'
  const shapes = [
    c(31, 31, 29.5, st(stroke, 1.6)),
    ...DOTS.map(([cx, cy]) => c(cx, cy, 1.8, { fill: '#fde68a' })),
    c(31, 31, 24.5, { ...RING, stroke: 'rgba(255,255,255,0.15)' }),
    c(31, 31, 24.5, {
      ...RING,
      stroke: barColor,
      strokeLinecap: 'round',
      strokeDasharray: circ,
      strokeDashoffset: circ * (1 - patiencePct / 100),
      transform: 'rotate(-90 31 31)',
    }),
  ]

  return (
    <>
      <div className={`${CIRCLE_CLS} ${ringCls}`}>
        <IconSvg size={62} viewBox="0 0 62 62" className="absolute inset-0" shapes={shapes} />
        <div className="relative z-10 flex items-center justify-center">
          {isKeepsake ? (
            <KeepsakeIcon type={order.keepsakeType} size={30} className="block" />
          ) : (
            <TeaIcon type={order.teaType} size={30} className="block" />
          )}
        </div>
        {Boolean(isKeepsake) && (
          <span className="absolute -top-[7px] -right-[7px] w-[22px] h-[22px] rounded-full bg-teal-950 border-[1.5px] border-teal-300 ring-2 ring-[#110c21] flex items-center justify-center shadow">
            <SpectralBellIcon size={13} className="block" />
          </span>
        )}
      </div>
      {pointerTip([12, 7], '#110c21', 1.2, 0.6)}
    </>
  )
}

/** Ornate Handcrafted Brass-Filigree Order Medallions (Standard, Blessed, Duo & Keepsake!). */
export function OrderMedallion(props: OrderMedallionProps) {
  const { order, isNearby, isHoldingMatch, htmlScale, canTapAct, onActionTap } = props
  const isHighlight = isNearby && isHoldingMatch
  const isDuo = order.orderKind === 'duo' && Boolean(order.secondTeaType)
  const isCard = isDuo || order.orderKind === 'blessed'
  const content = isCard ? (
    <CardMedallion p={props} isDuo={isDuo} isHighlight={isHighlight} />
  ) : (
    <CircleMedallion p={props} isHighlight={isHighlight} />
  )
  const actionAria = isHighlight
    ? `Serve ${order.displayName}`
    : `Ring Bell for ${order.displayName}`

  return (
    <Html position={[0, 2.95, 0]} center distanceFactor={11.2 * htmlScale} zIndexRange={[10, 0]}>
      {canTapAct && onActionTap ? (
        <button
          type="button"
          aria-label={actionAria}
          onPointerDown={(e) => {
            e.stopPropagation()
            onActionTap()
          }}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto cursor-pointer select-none flex flex-col items-center bg-transparent border-0 p-0 active:scale-95 transition-transform focus:outline-none"
        >
          {content}
        </button>
      ) : (
        <div className="pointer-events-none select-none flex flex-col items-center">{content}</div>
      )}
    </Html>
  )
}
