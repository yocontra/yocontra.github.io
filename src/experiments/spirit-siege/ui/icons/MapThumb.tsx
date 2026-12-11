import { useId } from 'react'
import { IconSvg, type SvgShape } from '../../../shared/ui/svgParts.tsx'
import { BIOME_PALETTES, type BiomePalette } from '../../config/biomes.ts'
import { TILE_SIZE } from '../../simulation/paths.ts'
import type { HouseMapDef } from '../../types.ts'
import { RadGrad, svg } from './svgHelpers.tsx'

const sx = (wx: number) => (wx + 18) * 5
const sy = (wz: number) => (wz + 12) * 5
const GRID_X = [-14, -10, -6, -2, 2, 6, 10, 14]
const GRID_Z = [-8, -4, 0, 4, 8]
const OV_SIGNS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const

const STATIC_BG = svg`
  e | 90 60 76 48 | - | rgba(254,240,138,0.09) | sw=0.8 da=3_3
  e | 90 60 54 33 | - | rgba(254,240,138,0.07) | sw=0.7
  r | 1.5 1.5 177 117 6 | - | #fbbf24 | so=0.38 sw=1.4
  r | 4.5 4.5 171 111 4 | - | #fef08a | so=0.16 sw=0.7
  c | 165 105 8.5 | #090e1c | #fbbf24 | fo=0.65 sw=0.8
  pg | 165,97.5 166.8,103.2 172.5,105 166.8,106.8 165,112.5 163.2,106.8 157.5,105 163.2,103.2 | #fde047
  c | 165 105 1.4 | #090e1c
`

function buildMapShapes(map: HouseMapDef, pal: BiomePalette, gradId: string): SvgShape[] {
  const gl = { stroke: 'rgba(255,255,255,0.06)', strokeWidth: 0.6 }
  const out: SvgShape[] = [
    ['r', 0, 0, 180, 120, undefined, { fill: pal.previewBg }],
    ['r', 0, 0, 180, 120, undefined, { fill: `url(#${gradId})` }],
    ...GRID_X.map((gx): SvgShape => ['l', sx(gx), 0, sx(gx), 120, gl]),
    ...GRID_Z.map((gz): SvgShape => ['l', 0, sy(gz), 180, sy(gz), gl]),
    ...STATIC_BG.slice(0, 4),
  ]
  for (const r of map.waterRects ?? []) {
    const [minC, minR] = [Math.min(r.c1, r.c2), Math.min(r.r1, r.r2)]
    out.push([
      'r',
      sx((minC - 0.5) * TILE_SIZE),
      sy((minR - 0.5) * TILE_SIZE),
      (Math.max(r.c1, r.c2) - minC + 1) * TILE_SIZE * 5,
      (Math.max(r.r1, r.r2) - minR + 1) * TILE_SIZE * 5,
      3,
      {
        fill: pal.waterColor,
        fillOpacity: 0.82,
        stroke: '#e0f2fe',
        strokeOpacity: 0.35,
        strokeWidth: 1,
      },
    ])
  }
  const pathStrokes = [
    [pal.cobbleMortar, 12, 1, undefined],
    [pal.previewPath, 8.5, 1, undefined],
    [pal.laneTrim, 1.6, 0.65, '4 4'],
  ] as const
  for (const pts of map.paths) {
    const d = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${sx(pt[0])} ${sy(pt[1])}`).join(' ')
    for (const [stroke, strokeWidth, strokeOpacity, strokeDasharray] of pathStrokes) {
      out.push([
        'p',
        d,
        {
          stroke,
          strokeWidth,
          strokeOpacity,
          strokeDasharray,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        },
      ])
    }
  }
  for (const lm of map.landmarks) {
    const [lx, ly] = [sx(lm.col * TILE_SIZE), sy(lm.row * TILE_SIZE)]
    if (lm.kind === 'fountain') {
      out.push(['c', lx, ly, 4.2, { fill: '#38bdf8', stroke: '#e0f2fe', strokeWidth: 1 }])
    } else if (lm.kind === 'crypt') {
      out.push([
        'r',
        lx - 3.5,
        ly - 3.5,
        7,
        7,
        1.2,
        { fill: '#64748b', stroke: '#cbd5e1', strokeWidth: 0.9 },
      ])
    } else if (lm.kind === 'tree') {
      out.push([
        'c',
        lx,
        ly,
        3.2,
        { fill: pal.treePalette[0], stroke: 'rgba(255,255,255,0.22)', strokeWidth: 0.8 },
      ])
    }
  }
  for (const ov of map.overpasses ?? []) {
    const [cx, cy, isNs] = [sx(ov.x), sy(ov.z), ov.axis === 'ns']
    const [w, h, xo, yo] = isNs ? [14, 28, 6, 10] : [28, 14, 11, 6]
    out.push([
      'r',
      cx - w / 2,
      cy - h / 2,
      w,
      h,
      2.5,
      { fill: pal.previewPath, stroke: '#fbbf24', strokeWidth: 1.8 },
    ])
    for (const [sxS, syS] of OV_SIGNS) {
      out.push(['c', cx + sxS * xo, cy + syS * yo, 1.6, { fill: '#fef08a' }])
    }
  }
  for (const pts of map.paths) {
    const [gx, gy] = [sx(pts[0][0]), sy(pts[0][1])]
    out.push(
      ['c', gx, gy, 6.2, { fill: '#38bdf8', fillOpacity: 0.3 }],
      ['c', gx, gy, 3.8, { fill: '#38bdf8', stroke: '#ffffff', strokeWidth: 1.2 }],
    )
  }
  const [hx, hy] = [sx(map.housePos[0]), sy(map.housePos[2])]
  out.push(
    ['c', hx, hy, 9.5, { fill: '#f59e0b', fillOpacity: 0.28 }],
    [
      'p',
      `M${hx - 6.5} ${hy + 5}V${hy - 1.5}L${hx} ${hy - 7.5}L${hx + 6.5} ${hy - 1.5}V${hy + 5}H${hx - 6.5}Z`,
      { fill: '#1e1b4b', stroke: '#fde047', strokeWidth: 1.5, strokeLinejoin: 'round' },
    ],
    ['r', hx - 2.2, hy - 1, 4.4, 3.8, 0.6, { fill: '#fef08a' }],
    ...STATIC_BG.slice(4),
  )
  return out
}

export function MapPreviewThumb({
  map,
  className = 'w-full h-24',
}: {
  map: HouseMapDef
  className?: string
}) {
  const [pal, gradId] = [BIOME_PALETTES[map.biome], useId()]
  const defs = (
    <defs>
      <RadGrad
        id={gradId}
        pos={['50%', '50%', '68%']}
        stops={`0%,${pal.grassLight},0.34;72%,${pal.previewBg},0.92;100%,#04070f,0.98`}
      />
    </defs>
  )
  return (
    <div
      className={`${className} rounded-lg overflow-hidden block`}
      role="img"
      aria-label={`${map.name} map preview`}
    >
      <IconSvg
        viewBox="0 0 180 120"
        size="100%"
        className="w-full h-full block"
        defs={defs}
        shapes={buildMapShapes(map, pal, gradId)}
      />
    </div>
  )
}
