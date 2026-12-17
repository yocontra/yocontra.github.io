import { useId } from 'react'
import { IconSvg, type SvgShape } from '../../../shared/ui/svgParts.tsx'
import { TEA_META } from '../../config/catalog.ts'
import type { MapLayoutDef } from '../../types.ts'

const sx = (x: number) => 80 + x * 9.5
const sy = (z: number) => 50 + z * 7.2

function buildRoomShapes(map: MapLayoutDef, gradId: string): SvgShape[] {
  const out: SvgShape[] = [
    ['r', 0, 0, 160, 100, undefined, { fill: map.wallColor }],
    ['r', 0, 0, 160, 100, undefined, { fill: `url(#${gradId})` }],
    [
      'r',
      12,
      10,
      136,
      80,
      5,
      {
        fill: map.rugColor,
        fillOpacity: 0.55,
        stroke: map.rugBorderColor,
        strokeWidth: 1.2,
        strokeOpacity: 0.7,
      },
    ],
    [
      'r',
      2,
      2,
      156,
      96,
      5,
      { fill: 'none', stroke: '#e6b04c', strokeOpacity: 0.35, strokeWidth: 1.1 },
    ],
  ]
  for (const c of map.counters) {
    const [w, d] = [c.size[0] * 9.5, c.size[2] * 7.2]
    out.push([
      'r',
      sx(c.pos[0]) - w / 2,
      sy(c.pos[2]) - d / 2,
      w,
      d,
      2.5,
      { fill: '#2a1d44', stroke: '#d4a24c', strokeWidth: 1 },
    ])
  }
  for (const d of map.dividers) {
    const [w, dep] = [d.size[0] * 9.5, d.size[2] * 7.2]
    out.push([
      'r',
      sx(d.pos[0]) - w / 2,
      sy(d.pos[2]) - dep / 2,
      w,
      dep,
      2,
      {
        fill: d.kind === 'planter' ? '#114a3e' : '#3a224d',
        stroke: d.kind === 'planter' ? '#34d399' : '#c89643',
        strokeWidth: 1,
      },
    ])
  }
  if (map.movingScreen) {
    const [w, dep] = [map.movingScreen.size[0] * 9.5, map.movingScreen.size[2] * 7.2]
    const cx = sx(0)
    const cy = sy(map.movingScreen.z)
    out.push([
      'l',
      cx - 18,
      cy,
      cx + 18,
      cy,
      { stroke: '#c89643', strokeOpacity: 0.55, strokeWidth: 1.4, strokeDasharray: '3 2' },
    ])
    out.push([
      'r',
      cx - w / 2,
      cy - dep / 2,
      w,
      dep,
      2,
      { fill: '#5b1e48', stroke: '#f6da92', strokeWidth: 1 },
    ])
  }
  if (map.fountain) {
    out.push([
      'c',
      sx(map.fountain.pos[0]),
      sy(map.fountain.pos[2]),
      10,
      { fill: '#114860', stroke: '#5eead4', strokeWidth: 1.4 },
    ])
  }
  for (const tbl of map.tables) {
    out.push([
      'c',
      sx(tbl.pos[0]),
      sy(tbl.pos[2]),
      6.2,
      { fill: '#211636', stroke: '#d4a24c', strokeWidth: 1.1 },
    ])
  }
  for (const tea of ['amber', 'moonmint', 'starberry'] as const) {
    const [cx, cy] = [sx(map.cauldrons[tea].pos[0]), sy(map.cauldrons[tea].pos[2])]
    out.push(['c', cx, cy, 4.4, { fill: TEA_META[tea].color, stroke: '#fff8ea', strokeWidth: 1 }])
  }
  const [hx, hy] = [sx(map.blessPos[0]), sy(map.blessPos[2])]
  out.push(
    ['c', hx, hy, 5.8, { fill: '#f6da92', fillOpacity: 0.28 }],
    ['c', hx, hy, 3.6, { fill: '#f6da92', stroke: '#fef3c7', strokeWidth: 1.1 }],
  )
  return out
}

export function LevelPreviewThumb({
  map,
  className = 'w-full h-24',
}: {
  map: MapLayoutDef
  className?: string
}) {
  const gradId = useId()
  const defs = (
    <defs>
      <radialGradient id={gradId} cx="50%" cy="50%" r="70%">
        <stop offset="0%" stopColor={map.rugColor} stopOpacity="0.35" />
        <stop offset="75%" stopColor={map.wallColor} stopOpacity="0.9" />
        <stop offset="100%" stopColor="#090612" stopOpacity="0.96" />
      </radialGradient>
    </defs>
  )
  return (
    <div
      className={`${className} rounded-[9px] overflow-hidden block border border-[#c89643]/40 bg-[#0d0917]`}
      role="img"
      aria-label={`${map.roomName} layout preview`}
    >
      <IconSvg
        viewBox="0 0 160 100"
        size="100%"
        className="w-full h-full block"
        defs={defs}
        shapes={buildRoomShapes(map, gradId)}
      />
    </div>
  )
}
