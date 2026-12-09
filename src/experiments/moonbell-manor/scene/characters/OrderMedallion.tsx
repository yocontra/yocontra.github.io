import { Html } from '@react-three/drei'
import type { ReactNode } from 'react'
import { THEME } from '../../config/theme.ts'
import type { ActiveGhostOrder } from '../../types.ts'
import {
  HearthBlessIcon,
  KeepsakeIcon,
  SpectralBellIcon,
  TeaIcon,
} from '../../ui/icons/GameplayIcons.tsx'
import { ArrowRightIcon, PlusIcon } from '../../ui/icons/UiChromeIcons.tsx'
import { CheckSealIcon } from '../../ui/icons/UpgradeRelicIcons.tsx'

export interface OrderMedallionProps {
  order: ActiveGhostOrder
  offeringShortLabel: string
  offeringColor: string
  patiencePct: number
  barColor: string
  urgent: boolean
  firstDelivered: boolean
  secondDelivered: boolean
  isNearby: boolean
  isHoldingMatch: boolean
  htmlScale: number
}

function getCardBorderClass(isHighlight: boolean, urgent: boolean, defaultBorder: string): string {
  if (isHighlight) {
    return 'scale-110 border-[#5eead4] ring-2 ring-[#4ad4c4]/75'
  }
  if (urgent) {
    return 'border-[#e06c86] ring-2 ring-[#e06c86]/75'
  }
  return defaultBorder
}

function DuoMedallion({
  order,
  patiencePct,
  barColor,
  urgent,
  firstDelivered,
  secondDelivered,
  isHighlight,
}: {
  order: ActiveGhostOrder
  patiencePct: number
  barColor: string
  urgent: boolean
  firstDelivered: boolean
  secondDelivered: boolean
  isHighlight: boolean
}) {
  if (!order.secondTeaType) {
    return null
  }
  const borderCls = getCardBorderClass(isHighlight, urgent, 'border-[#c89643]/85')
  return (
    <div className="pointer-events-none select-none flex flex-col items-center">
      <div
        className={`relative flex flex-col items-center gap-1 px-2.5 py-2 rounded-[12px] bg-gradient-to-b from-[#23173a]/95 to-[#120c22]/95 backdrop-blur-md border-2 shadow-[inset_0_1px_0_rgba(246,218,146,0.28),0_10px_28px_rgba(0,0,0,0.72)] transition-transform ${borderCls}`}
        style={{ fontFamily: THEME.displayFont }}
      >
        <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-amber-300/70" />
        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-300/70" />
        <div className="flex items-center gap-1.5">
          <span
            className={`relative w-[36px] h-[36px] rounded-xl flex items-center justify-center border ${
              firstDelivered
                ? 'bg-emerald-950/90 border-emerald-400/70 opacity-65'
                : 'bg-[#0e0a1a]/90 border-amber-200/30'
            }`}
          >
            <TeaIcon type={order.teaType} size={26} />
            {firstDelivered ? (
              <span className="absolute -top-1.5 -right-1.5">
                <CheckSealIcon size={15} />
              </span>
            ) : null}
          </span>
          <PlusIcon size={13} className="text-amber-200 shrink-0" />
          <span
            className={`relative w-[36px] h-[36px] rounded-xl flex items-center justify-center border ${
              secondDelivered
                ? 'bg-emerald-950/90 border-emerald-400/70 opacity-65'
                : 'bg-[#0e0a1a]/90 border-amber-200/30'
            }`}
          >
            <TeaIcon type={order.secondTeaType} size={26} />
            {secondDelivered ? (
              <span className="absolute -top-1.5 -right-1.5">
                <CheckSealIcon size={15} />
              </span>
            ) : null}
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-[#090612] border border-white/15 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-150"
            style={{ width: `${patiencePct}%`, backgroundColor: barColor }}
          />
        </div>
        <span className="gl-display-text text-[10px] font-extrabold tracking-wider text-amber-200 uppercase">
          Duo Ritual
        </span>
      </div>
      <svg
        width="16"
        height="9"
        viewBox="0 0 16 9"
        className="-mt-[1px] drop-shadow"
        aria-hidden="true"
      >
        <polygon
          points="1,0 15,0 8,8.5"
          fill="#120c22"
          stroke="#fcd34d"
          strokeOpacity="0.75"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  )
}

function BlessedMedallion({
  order,
  offeringShortLabel,
  patiencePct,
  barColor,
  urgent,
  isHighlight,
}: {
  order: ActiveGhostOrder
  offeringShortLabel: string
  patiencePct: number
  barColor: string
  urgent: boolean
  isHighlight: boolean
}) {
  const borderCls = getCardBorderClass(isHighlight, urgent, 'border-[#d4a24c]')
  return (
    <div className="pointer-events-none select-none flex flex-col items-center">
      <div
        className={`relative flex flex-col items-center gap-1 px-2.5 py-2 rounded-[12px] bg-gradient-to-b from-[#331f16]/95 to-[#190f24]/95 backdrop-blur-md border-2 shadow-[inset_0_1px_0_rgba(246,218,146,0.35),0_10px_28px_rgba(200,150,67,0.38)] transition-transform ${borderCls}`}
        style={{ fontFamily: THEME.displayFont }}
      >
        <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-amber-300" />
        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-300" />
        <div className="flex items-center gap-1.5">
          <TeaIcon type={order.teaType} size={30} />
          <ArrowRightIcon size={15} className="text-amber-300 shrink-0" />
          <HearthBlessIcon size={24} />
        </div>
        <div className="w-full h-2 rounded-full bg-[#090612] border border-white/15 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-150"
            style={{ width: `${patiencePct}%`, backgroundColor: barColor }}
          />
        </div>
        <span className="gl-display-text text-[10px] font-extrabold tracking-wider text-amber-200 uppercase">
          Blessed {offeringShortLabel}
        </span>
      </div>
      <svg
        width="16"
        height="9"
        viewBox="0 0 16 9"
        className="-mt-[1px] drop-shadow"
        aria-hidden="true"
      >
        <polygon points="1,0 15,0 8,8.5" fill="#190f24" stroke="#fcd34d" strokeWidth="1.5" />
      </svg>
    </div>
  )
}

function CircleMedallion({
  order,
  offeringShortLabel,
  offeringColor,
  patiencePct,
  barColor,
  urgent,
  isHighlight,
}: {
  order: ActiveGhostOrder
  offeringShortLabel: string
  offeringColor: string
  patiencePct: number
  barColor: string
  urgent: boolean
  isHighlight: boolean
}) {
  const ringRadius = 29
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringDashOffset = ringCircumference * (1 - patiencePct / 100)

  let ringHighlightCls = ''
  let strokeColor = '#d97706'
  if (isHighlight) {
    ringHighlightCls = 'scale-110 ring-2 ring-emerald-300/95 shadow-[0_0_24px_rgba(52,211,153,0.6)]'
    strokeColor = '#6ee7b7'
  } else if (urgent) {
    ringHighlightCls = 'ring-2 ring-rose-400/95'
    strokeColor = '#fb7185'
  }

  let labelColor = offeringColor
  let labelText = offeringShortLabel
  if (isHighlight) {
    labelColor = '#6ee7d8'
    labelText = 'Serve'
  } else if (order.orderKind === 'keepsake') {
    labelColor = '#f6da92'
    labelText = 'Keepsake'
  }

  return (
    <div className="pointer-events-none select-none flex flex-col items-center">
      <div
        className={`relative w-[72px] h-[72px] rounded-full bg-gradient-to-b from-[#23193b]/95 to-[#110c21]/95 backdrop-blur-md flex items-center justify-center shadow-[inset_0_1px_0_rgba(254,243,199,0.25),0_10px_28px_rgba(0,0,0,0.7)] transition-transform ${ringHighlightCls}`}
      >
        <svg
          width="72"
          height="72"
          viewBox="0 0 72 72"
          className="absolute inset-0"
          aria-hidden="true"
        >
          <circle cx="36" cy="36" r="34.5" fill="none" stroke={strokeColor} strokeWidth="1.6" />
          <circle cx="36" cy="2.2" r="2" fill="#fde68a" />
          <circle cx="36" cy="69.8" r="2" fill="#fde68a" />
          <circle cx="2.2" cy="36" r="2" fill="#fde68a" />
          <circle cx="69.8" cy="36" r="2" fill="#fde68a" />
          <g transform="rotate(-90 36 36)">
            <circle
              cx="36"
              cy="36"
              r={ringRadius}
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="4.6"
            />
            <circle
              cx="36"
              cy="36"
              r={ringRadius}
              fill="none"
              stroke={barColor}
              strokeWidth="4.6"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
            />
          </g>
        </svg>
        <div className="relative z-10 flex items-center justify-center">
          {order.orderKind === 'keepsake' ? (
            <KeepsakeIcon type={order.keepsakeType} size={35} className="block" />
          ) : (
            <TeaIcon type={order.teaType} size={35} className="block" />
          )}
        </div>
        {order.orderKind === 'keepsake' && (
          <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-teal-950 border border-teal-300 flex items-center justify-center shadow">
            <SpectralBellIcon size={14} className="block" />
          </span>
        )}
      </div>
      <span
        className="-mt-1.5 relative z-20 min-w-[66px] h-[18px] inline-flex items-center justify-center px-2.5 rounded-[7px] bg-gradient-to-b from-[#25193d] to-[#120c21] border border-[#c89643]/65 text-[9.5px] font-bold tracking-[0.07em] uppercase shadow-[0_3px_8px_rgba(0,0,0,0.65)]"
        style={{ color: labelColor, fontFamily: THEME.displayFont }}
      >
        <span className="gl-display-text">{labelText}</span>
      </span>
      <svg width="12" height="7" viewBox="0 0 12 7" className="-mt-[1px]" aria-hidden="true">
        <polygon
          points="1,0 11,0 6,6.5"
          fill="#120c21"
          stroke="#fcd34d"
          strokeOpacity="0.6"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  )
}

/** Ornate Handcrafted Brass-Filigree Order Medallions (Standard, Blessed, Duo & Keepsake!). */
export function OrderMedallion({
  order,
  offeringShortLabel,
  offeringColor,
  patiencePct,
  barColor,
  urgent,
  firstDelivered,
  secondDelivered,
  isNearby,
  isHoldingMatch,
  htmlScale,
}: OrderMedallionProps) {
  const isHighlight = isNearby && isHoldingMatch
  let medallion: ReactNode
  if (order.orderKind === 'duo' && order.secondTeaType) {
    medallion = (
      <DuoMedallion
        order={order}
        patiencePct={patiencePct}
        barColor={barColor}
        urgent={urgent}
        firstDelivered={firstDelivered}
        secondDelivered={secondDelivered}
        isHighlight={isHighlight}
      />
    )
  } else if (order.orderKind === 'blessed') {
    medallion = (
      <BlessedMedallion
        order={order}
        offeringShortLabel={offeringShortLabel}
        patiencePct={patiencePct}
        barColor={barColor}
        urgent={urgent}
        isHighlight={isHighlight}
      />
    )
  } else {
    medallion = (
      <CircleMedallion
        order={order}
        offeringShortLabel={offeringShortLabel}
        offeringColor={offeringColor}
        patiencePct={patiencePct}
        barColor={barColor}
        urgent={urgent}
        isHighlight={isHighlight}
      />
    )
  }
  return (
    <Html position={[0, 2.48, 0]} center distanceFactor={11.2 * htmlScale} zIndexRange={[10, 0]}>
      {medallion}
    </Html>
  )
}
