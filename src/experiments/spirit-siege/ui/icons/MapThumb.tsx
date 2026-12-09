import { useId } from 'react'
import { BIOME_PALETTES, type BiomePalette } from '../../config/biomes.ts'
import { TILE_SIZE } from '../../simulation/paths.ts'
import type { HouseMapDef } from '../../types.ts'

const sx = (wx: number) => (wx + 18) * 5
const sy = (wz: number) => (wz + 12) * 5

function MapWaterLayer({ map, palette }: { map: HouseMapDef; palette: BiomePalette }) {
  if (!map.waterRects?.length) {
    return null
  }
  return (
    <>
      {map.waterRects.map((r) => {
        const minC = Math.min(r.c1, r.c2)
        const maxC = Math.max(r.c1, r.c2)
        const minR = Math.min(r.r1, r.r2)
        const maxR = Math.max(r.r1, r.r2)
        const x = sx((minC - 0.5) * TILE_SIZE)
        const y = sy((minR - 0.5) * TILE_SIZE)
        const w = (maxC - minC + 1) * TILE_SIZE * 5
        const h = (maxR - minR + 1) * TILE_SIZE * 5
        return (
          <rect
            key={`wr-${r.c1}-${r.r1}-${r.c2}-${r.r2}`}
            x={x}
            y={y}
            width={w}
            height={h}
            rx="3"
            fill={palette.waterColor}
            fillOpacity="0.82"
            stroke="#e0f2fe"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
        )
      })}
    </>
  )
}

function MapPathsLayer({ map, palette }: { map: HouseMapDef; palette: BiomePalette }) {
  return (
    <>
      {map.paths.map((pts) => {
        const pathKey = pts.map((pt) => `${pt[0]},${pt[1]}`).join(';')
        const d = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${sx(pt[0])} ${sy(pt[1])}`).join(' ')
        return (
          <g key={`p-${pathKey}`}>
            <path
              d={d}
              fill="none"
              stroke={palette.cobbleMortar}
              strokeWidth="12"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={d}
              fill="none"
              stroke={palette.previewPath}
              strokeWidth="8.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={d}
              fill="none"
              stroke={palette.laneTrim}
              strokeOpacity="0.65"
              strokeWidth="1.6"
              strokeDasharray="4 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )
      })}
    </>
  )
}

function MapLandmarksLayer({ map, palette }: { map: HouseMapDef; palette: BiomePalette }) {
  return (
    <>
      {map.landmarks.map((lm) => {
        const lx = sx(lm.col * TILE_SIZE)
        const ly = sy(lm.row * TILE_SIZE)
        const key = `lm-${lm.kind}-${lm.col}-${lm.row}`
        if (lm.kind === 'fountain') {
          return (
            <circle
              key={key}
              cx={lx}
              cy={ly}
              r="4.2"
              fill="#38bdf8"
              stroke="#e0f2fe"
              strokeWidth="1"
            />
          )
        }
        if (lm.kind === 'crypt') {
          return (
            <rect
              key={key}
              x={lx - 3.5}
              y={ly - 3.5}
              width="7"
              height="7"
              rx="1.2"
              fill="#64748b"
              stroke="#cbd5e1"
              strokeWidth="0.9"
            />
          )
        }
        if (lm.kind === 'tree') {
          return (
            <circle
              key={key}
              cx={lx}
              cy={ly}
              r="3.2"
              fill={palette.treePalette[0]}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="0.8"
            />
          )
        }
        return null
      })}
    </>
  )
}

function MapOverpassesLayer({ map, palette }: { map: HouseMapDef; palette: BiomePalette }) {
  if (!map.overpasses?.length) {
    return null
  }
  return (
    <>
      {map.overpasses.map((ov) => {
        const bx = sx(ov.x)
        const by = sy(ov.z)
        const isNs = ov.axis === 'ns'
        const xOff = isNs ? -6 : -11
        const xPos = isNs ? 6 : 11
        const yOff = isNs ? -10 : -6
        const yPos = isNs ? 10 : 6
        return (
          <g
            key={`ovm-${ov.axis}-${ov.x}-${ov.z}-${ov.upperPathIndex}`}
            transform={`translate(${bx}, ${by})`}
          >
            <rect
              x={isNs ? -7 : -14}
              y={isNs ? -14 : -7}
              width={isNs ? 14 : 28}
              height={isNs ? 28 : 14}
              rx="2.5"
              fill={palette.previewPath}
              stroke="#fbbf24"
              strokeWidth="1.8"
            />
            <circle cx={xOff} cy={yOff} r="1.6" fill="#fef08a" />
            <circle cx={xPos} cy={yOff} r="1.6" fill="#fef08a" />
            <circle cx={xOff} cy={yPos} r="1.6" fill="#fef08a" />
            <circle cx={xPos} cy={yPos} r="1.6" fill="#fef08a" />
          </g>
        )
      })}
    </>
  )
}

function MapCompassAndFrame() {
  return (
    <>
      {/* Miniature Cartographic Compass Rose in bottom-right corner */}
      <g transform="translate(165, 105)" opacity="0.68">
        <circle
          cx="0"
          cy="0"
          r="8.5"
          fill="#090e1c"
          fillOpacity="0.65"
          stroke="#fbbf24"
          strokeWidth="0.8"
        />
        <polygon
          points="0,-7.5 1.8,-1.8 7.5,0 1.8,1.8 0,7.5 -1.8,1.8 -7.5,0 -1.8,-1.8"
          fill="#fde047"
        />
        <circle cx="0" cy="0" r="1.4" fill="#090e1c" />
      </g>
      {/* Sculpted Brass Cartouche Double Frame */}
      <rect
        x="1.5"
        y="1.5"
        width="177"
        height="117"
        rx="6"
        fill="none"
        stroke="#fbbf24"
        strokeOpacity="0.38"
        strokeWidth="1.4"
      />
      <rect
        x="4.5"
        y="4.5"
        width="171"
        height="111"
        rx="4"
        fill="none"
        stroke="#fef08a"
        strokeOpacity="0.16"
        strokeWidth="0.7"
      />
    </>
  )
}

/**
 * Live Visual Top-Down Minimap Artwork rendered directly from any HouseMapDef!
 */
export function MapPreviewThumb({
  map,
  className = 'w-full h-24',
}: {
  map: HouseMapDef
  className?: string
}) {
  const palette = BIOME_PALETTES[map.biome]
  const gradId = useId()

  return (
    <svg
      viewBox="0 0 180 120"
      className={`${className} rounded-lg overflow-hidden block`}
      aria-label={`${map.name} map preview`}
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="50%" r="68%">
          <stop offset="0%" stopColor={palette.grassLight} stopOpacity="0.34" />
          <stop offset="72%" stopColor={palette.previewBg} stopOpacity="0.92" />
          <stop offset="100%" stopColor="#04070f" stopOpacity="0.98" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="180" height="120" fill={palette.previewBg} />
      <rect x="0" y="0" width="180" height="120" fill={`url(#${gradId})`} />

      {/* Subtle cartographic topographic contour rings & surveyor grid */}
      <g stroke="rgba(255,255,255,0.06)" strokeWidth="0.6">
        {[-14, -10, -6, -2, 2, 6, 10, 14].map((gx) => (
          <line key={`gx-${gx}`} x1={sx(gx)} y1="0" x2={sx(gx)} y2="120" />
        ))}
        {[-8, -4, 0, 4, 8].map((gz) => (
          <line key={`gz-${gz}`} x1="0" y1={sy(gz)} x2="180" y2={sy(gz)} />
        ))}
      </g>
      <ellipse
        cx="90"
        cy="60"
        rx="76"
        ry="48"
        fill="none"
        stroke="rgba(254,240,138,0.09)"
        strokeWidth="0.8"
        strokeDasharray="3 3"
      />
      <ellipse
        cx="90"
        cy="60"
        rx="54"
        ry="33"
        fill="none"
        stroke="rgba(254,240,138,0.07)"
        strokeWidth="0.7"
      />

      <MapWaterLayer map={map} palette={palette} />
      <MapPathsLayer map={map} palette={palette} />
      <MapLandmarksLayer map={map} palette={palette} />
      <MapOverpassesLayer map={map} palette={palette} />

      {map.paths.map((pts) => {
        const pathKey = pts.map((pt) => `${pt[0]},${pt[1]}`).join(';')
        const gx = sx(pts[0][0])
        const gy = sy(pts[0][1])
        return (
          <g key={`gt-${pathKey}`}>
            <circle cx={gx} cy={gy} r="6.2" fill="#38bdf8" fillOpacity="0.3" />
            <circle cx={gx} cy={gy} r="3.8" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.2" />
          </g>
        )
      })}

      <g transform={`translate(${sx(map.housePos[0])}, ${sy(map.housePos[2])})`}>
        <circle cx="0" cy="0" r="9.5" fill="#f59e0b" fillOpacity="0.28" />
        <path
          d="M-6.5 5V-1.5L0 -7.5L6.5 -1.5V5H-6.5Z"
          fill="#1e1b4b"
          stroke="#fde047"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="-2.2" y="-1" width="4.4" height="3.8" rx="0.6" fill="#fef08a" />
      </g>

      <MapCompassAndFrame />
    </svg>
  )
}
