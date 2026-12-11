import type { ReactNode, SVGProps } from 'react'

export type SvgAttrs = SVGProps<SVGElement>
export type SvgShape =
  | readonly ['p', string, SvgAttrs?]
  | readonly ['c', number, number, number, SvgAttrs?]
  | readonly ['r', number, number, number, number, number?, SvgAttrs?]
  | readonly ['l', number, number, number, number, SvgAttrs?]
  | readonly ['pg', string, SvgAttrs?]
  | readonly ['e', number, number, number, number, SvgAttrs?]

export interface IconSvgProps {
  readonly viewBox?: string | undefined
  readonly size?: number | string | undefined
  readonly className?: string | undefined
  readonly fill?: string | undefined
  readonly stroke?: string | undefined
  readonly strokeWidth?: number | string | undefined
  readonly strokeLinecap?: 'round' | 'butt' | 'square' | undefined
  readonly strokeLinejoin?: 'round' | 'bevel' | 'miter' | undefined
  readonly defs?: ReactNode | undefined
  readonly shapes: readonly SvgShape[]
}

function renderShape(s: SvgShape, i: number) {
  const key = `${s[0]}-${i}-${String(s[1]).slice(0, 12)}`
  switch (s[0]) {
    case 'p':
      return <path key={key} d={s[1]} {...(s[2] as SVGProps<SVGPathElement>)} />
    case 'c':
      return (
        <circle key={key} cx={s[1]} cy={s[2]} r={s[3]} {...(s[4] as SVGProps<SVGCircleElement>)} />
      )
    case 'r':
      return (
        <rect
          key={key}
          x={s[1]}
          y={s[2]}
          width={s[3]}
          height={s[4]}
          {...(s[5] === undefined ? {} : { rx: s[5] })}
          {...(s[6] as SVGProps<SVGRectElement>)}
        />
      )
    case 'l':
      return (
        <line
          key={key}
          x1={s[1]}
          y1={s[2]}
          x2={s[3]}
          y2={s[4]}
          {...(s[5] as SVGProps<SVGLineElement>)}
        />
      )
    case 'pg':
      return <polygon key={key} points={s[1]} {...(s[2] as SVGProps<SVGPolygonElement>)} />
    default:
      return (
        <ellipse
          key={key}
          cx={s[1]}
          cy={s[2]}
          rx={s[3]}
          ry={s[4]}
          {...(s[5] as SVGProps<SVGEllipseElement>)}
        />
      )
  }
}

/** Compact tuple-driven SVG icon renderer preserving exact vector geometry. */
export function IconSvg(props: IconSvgProps) {
  const { viewBox = '0 0 24 24', size = 18, fill = 'none', defs, shapes, ...rest } = props
  return (
    <svg width={size} height={size} viewBox={viewBox} fill={fill} {...rest} aria-hidden="true">
      {defs}
      {shapes.map(renderShape)}
    </svg>
  )
}
