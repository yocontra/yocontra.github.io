import { Html } from '@react-three/drei'
import React from 'react'
import { IconSvg } from '../../../shared/ui/svgParts.tsx'
import { THEME } from '../../config/theme.ts'
import type { ContextActionTone, Position3D } from '../../types.ts'

const POPUP_TONE: Record<ContextActionTone, { cls: string; fill: string; stroke: string }> = {
  emerald: {
    cls: 'from-[#114540]/95 to-[#0a2624]/95 border-[#5eead4]/85 text-[#f0fdfa]',
    fill: '#0a2624',
    stroke: '#5eead4',
  },
  violet: {
    cls: 'from-[#3b195e]/95 to-[#1f0d33]/95 border-[#d8b4fe]/85 text-[#faf5ff]',
    fill: '#1f0d33',
    stroke: '#d8b4fe',
  },
  gold: {
    cls: 'from-[#472911]/95 to-[#261508]/95 border-[#f6da92]/90 text-[#fff8ea]',
    fill: '#261508',
    stroke: '#f6da92',
  },
  teal: {
    cls: 'from-[#114047]/95 to-[#0a2429]/95 border-[#5eead4]/85 text-[#f0fdfa]',
    fill: '#0a2429',
    stroke: '#5eead4',
  },
  rose: {
    cls: 'from-[#4d1429]/95 to-[#290a16]/95 border-[#f08aa3]/85 text-[#fff2f5]',
    fill: '#290a16',
    stroke: '#f08aa3',
  },
  idle: {
    cls: 'from-[#281c42]/95 to-[#140e24]/95 border-[#d4a24c]/70 text-[#fff8ea]',
    fill: '#140e24',
    stroke: '#d4a24c',
  },
}

const BTN_CLS =
  'pointer-events-auto cursor-pointer select-none inline-flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-2 py-2.5 bg-transparent border-0 active:scale-95 transition-transform focus:outline-none'
const PILL_CLS =
  'inline-flex items-center justify-center gap-1.5 min-h-[28px] px-3 rounded-[9px] bg-gradient-to-b border text-[11.5px] font-bold tracking-[0.04em] whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.28),0_8px_20px_rgba(0,0,0,0.72)]'

function WorldActionPopupInner({
  position,
  prompt,
  tone,
  htmlScale,
  onTrigger,
}: {
  position: Position3D
  prompt: string
  tone: ContextActionTone
  htmlScale: number
  onTrigger: () => void
}) {
  const palette = POPUP_TONE[tone]
  return (
    <Html
      position={[position[0], position[1] + 0.62, position[2]]}
      center
      distanceFactor={13.5 * htmlScale}
      zIndexRange={[16, 0]}
    >
      <button
        type="button"
        aria-label={prompt}
        onPointerDown={(e) => {
          e.stopPropagation()
          onTrigger()
        }}
        onPointerUp={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className={BTN_CLS}
        style={{ fontFamily: THEME.displayFont }}
      >
        <span className={`${PILL_CLS} ${palette.cls}`}>
          <span className="gl-display-text">{prompt}</span>
        </span>
        <IconSvg
          size={12}
          viewBox="0 0 12 7"
          className="-mt-[1px] w-3 h-[7px]"
          shapes={[
            [
              'pg',
              '1,0 11,0 6,6.5',
              { fill: palette.fill, stroke: palette.stroke, strokeWidth: 1.2 },
            ],
          ]}
        />
      </button>
    </Html>
  )
}

export const WorldActionPopup = React.memo(WorldActionPopupInner)
