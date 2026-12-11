import { IconSvg, type SvgAttrs, type SvgShape } from '../../../shared/ui/svgParts.tsx'

export interface IconProps {
  size?: number
  className?: string
}

export const CAP = { strokeLinecap: 'round' } as const
export const JOIN = { strokeLinejoin: 'round' } as const
export const ROUND = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const fl = (fill: string, extra?: SvgAttrs): SvgAttrs => ({ fill, ...extra })
export const fs = (
  fill: string,
  stroke: string,
  strokeWidth = 1.6,
  extra?: SvgAttrs,
): SvgAttrs => ({
  fill,
  stroke,
  strokeWidth,
  ...extra,
})
export const st = (stroke: string, strokeWidth = 1.6, extra?: SvgAttrs): SvgAttrs => ({
  stroke,
  strokeWidth,
  ...extra,
})

export const p = (d: string, a: SvgAttrs): SvgShape => ['p', d, a]
export const c = (x: number, y: number, r: number, a: SvgAttrs): SvgShape => ['c', x, y, r, a]
export const pg = (pts: string, a: SvgAttrs): SvgShape => ['pg', pts, a]

export const svg = (shapes: readonly SvgShape[], defSize: number, x: IconProps, baseCls = '') => (
  <IconSvg
    size={x.size ?? defSize}
    className={baseCls ? `${baseCls} ${x.className ?? ''}` : x.className}
    shapes={shapes}
  />
)
