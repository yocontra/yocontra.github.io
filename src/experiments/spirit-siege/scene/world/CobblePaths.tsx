import { useFrame } from '@react-three/fiber'
import { memo, useMemo, useRef } from 'react'
import type { CanvasTexture, Group } from 'three'
import { BIOME_PALETTES, type BiomePalette } from '../../config/biomes.ts'
import { TILE_SIZE } from '../../simulation/paths.ts'
import type { HouseMapDef, OverpassDef } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import {
  buildCobbleTextures,
  buildRoadAndCurves,
  type RoadTileEntry,
  sampleGuideWispPos,
} from './cobblePathHelpers.ts'
import { OverpassViaductBridge } from './OverpassBridge.tsx'

function CobbleTileItem({
  rt,
  seed,
  cobbleTex,
  cobbleBump,
  palette,
}: {
  rt: RoadTileEntry
  seed: number
  cobbleTex: CanvasTexture
  cobbleBump: CanvasTexture
  palette: BiomePalette
}) {
  const assets = getSharedModelAssets()
  const half = TILE_SIZE * 0.5
  const connections = (rt.n ? 1 : 0) + (rt.s ? 1 : 0) + (rt.e ? 1 : 0) + (rt.w ? 1 : 0)
  const [isStraightNS, isStraightEW] = [
    rt.n && rt.s && !rt.e && !rt.w,
    rt.e && rt.w && !rt.n && !rt.s,
  ]
  const isCornerOrJunction =
    connections >= 3 || (connections === 2 && !isStraightNS && !isStraightEW)
  const tileHash = Math.abs(rt.col * 31 + rt.row * 17 + seed)
  const showStormGrate = (isStraightNS || isStraightEW) && tileHash % 7 === 0
  const grateSide = tileHash % 2 === 0 ? -1 : 1
  const gratePos: [number, number, number] = isStraightNS
    ? [grateSide * (half - 0.34), 0.093, 0]
    : [0, 0.093, grateSide * (half - 0.34)]
  const m = {
    ...P.mt(`cp=st:c=${palette.curbColor},r=.82 | bl=st:c=${palette.curbColor},r=.84`),
    rd: { map: cobbleTex, bumpMap: cobbleBump, bumpScale: 0.11, roughness: 0.88, metalness: 0 },
    cb: {
      map: assets.mossStoneTex,
      bumpMap: assets.stoneBump,
      bumpScale: 0.04,
      color: palette.curbColor,
      roughness: 0.86,
    },
    ps: P.metalMat(assets.wroughtIronTex, '#282d3d', 0.68, 0.38),
    fn: P.metalMat(assets.wroughtIronTex, '#33394d', 0.74, 0.34),
    med: {
      map: assets.cobbleCornerMedallionTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.84,
      metalness: 0.12,
    },
    grt: {
      map: assets.stormGrateTex,
      transparent: true,
      alphaTest: 0.35,
      metalness: 0.62,
      roughness: 0.44,
    },
  }
  const [edgeLen, capLen] = [TILE_SIZE - 0.01, TILE_SIZE - 0.015]
  const dirs = [
    [!rt.n, 0, -1],
    [!rt.s, 0, 1],
    [!rt.w, -1, 0],
    [!rt.e, 1, 0],
  ] as const
  const bollards = [
    [!(rt.n || rt.w), -1, -1],
    [!(rt.n || rt.e), 1, -1],
    [!(rt.s || rt.w), -1, 1],
    [!(rt.s || rt.e), 1, 1],
  ] as const

  return (
    <group position={[rt.x, 0, rt.z]}>
      {P.m(m)`
        b ${TILE_SIZE},0.09,${TILE_SIZE} | 0,0.045,0 | rd | 0,${isStraightEW ? P.HPI : 0},0 | 2
        ${dirs.flatMap(([show, dx, dz]) => {
          if (!show) {
            return []
          }
          const [ex, ez] = [dx * (half - 0.08), dz * (half - 0.08)]
          const [w, d, cw, cd] =
            dx === 0 ? [edgeLen, 0.155, capLen, 0.115] : [0.155, edgeLen, 0.115, capLen]
          return [
            `b ${w},0.09,${d} | ${ex},0.135,${ez} | cb | - | 3`,
            `b ${cw},0.032,${cd} | ${ex + dx * 0.008},0.19,${ez + dz * 0.008} | cp | - | 3`,
          ]
        })}
        ${bollards.flatMap(([show, sx, sz]) =>
          show
            ? [
                `b 0.26,0.14,0.26 | ${sx * (half - 0.1)},0.16,${sz * (half - 0.1)} | bl | - | 1`,
                `c 0.075,0.1,0.2,8 | ${sx * (half - 0.1)},0.31,${sz * (half - 0.1)} | ps | - | 1`,
                `s 0.072,8,8 | ${sx * (half - 0.1)},0.43,${sz * (half - 0.1)} | fn`,
              ]
            : [],
        )}
        ${isCornerOrJunction && `pl 1.38,1.38 | 0,0.093,0 | med | ${-P.HPI},0,0 | 2`}
        ${showStormGrate && `pl 0.34,0.56 | ${gratePos} | grt | ${-P.HPI},0,${isStraightEW ? P.HPI : 0} | 2`}
      `}
    </group>
  )
}

function CobblePathsImpl({
  paths,
  overpasses = [],
  seed,
  biome,
  waveActive = false,
}: {
  paths: [number, number][][]
  overpasses?: OverpassDef[]
  seed: number
  biome: HouseMapDef['biome']
  waveActive?: boolean
}) {
  const palette = BIOME_PALETTES[biome]
  const guideWispsRef = useRef<(Group | null)[]>([])
  const { cobbleTex, cobbleBump } = useMemo(
    () => buildCobbleTextures(seed, palette),
    [seed, palette],
  )
  const { roadTiles, guideCurves } = useMemo(
    () => buildRoadAndCurves(paths, overpasses),
    [paths, overpasses],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let cIdx = 0; cIdx < guideCurves.length; cIdx++) {
      const grp = guideWispsRef.current[cIdx]
      if (!grp) {
        continue
      }
      grp.visible = !waveActive
      if (!waveActive) {
        const [x, y, z] = sampleGuideWispPos(guideCurves[cIdx], cIdx, t, overpasses)
        grp.position.set(x, y, z)
      }
    }
  })

  const wispMats = {
    core: { color: '#e0f2fe', transparent: true, opacity: 0.88 },
    halo: { color: palette.laneTrim, transparent: true, opacity: 0.28, depthWrite: false },
  }
  return (
    <group>
      {roadTiles.map((rt) => (
        <CobbleTileItem
          key={`rt-${rt.col}-${rt.row}`}
          rt={rt}
          seed={seed}
          cobbleTex={cobbleTex}
          cobbleBump={cobbleBump}
          palette={palette}
        />
      ))}
      {overpasses.map((ov) => (
        <OverpassViaductBridge
          key={`ov-${ov.upperPathIndex}-${ov.upperSegmentIndex}-${ov.x}-${ov.z}`}
          ov={ov}
          cobbleTex={cobbleTex}
          cobbleBump={cobbleBump}
          palette={palette}
        />
      ))}
      {guideCurves.map((curve, idx) => (
        <group
          key={`gw-${curve.pathIndex}`}
          ref={(el) => {
            guideWispsRef.current[idx] = el
          }}
          visible={!waveActive}
        >
          {P.m(wispMats)`
            bs 0.22,10,10 | - | core
            bs 0.42,10,10 | - | halo
          `}
        </group>
      ))}
    </group>
  )
}

export const CobblePaths = memo(CobblePathsImpl)
