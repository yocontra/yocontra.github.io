import { useFrame } from '@react-three/fiber'
import { memo, useMemo, useRef } from 'react'
import type { Group } from 'three'
import { BIOME_PALETTES } from '../../config/biomes.ts'
import { TILE_SIZE } from '../../simulation/paths.ts'
import type { HouseMapDef, OverpassDef } from '../../types.ts'
import { type GlbInstance, InstancedGlb } from '../assets/glbModels.ts'
import { P } from '../partBuilders.tsx'
import { buildRoadAndCurves, type RoadTileEntry, sampleGuideWispPos } from './cobblePathHelpers.ts'
import { OverpassViaductBridge } from './OverpassBridge.tsx'

interface TileInstanceBuckets {
  tiles: GlbInstance[]
  curbs: GlbInstance[]
  bollards: GlbInstance[]
  medallions: GlbInstance[]
  grates: GlbInstance[]
}

function pushTileCurbsAndBollards(rt: RoadTileEntry, out: TileInstanceBuckets) {
  const half = TILE_SIZE * 0.5
  const edges: readonly [boolean, number, number, number][] = [
    [!rt.n, 0, -(half - 0.08), 0],
    [!rt.s, 0, half - 0.08, Math.PI],
    [!rt.w, -(half - 0.08), 0, P.HPI],
    [!rt.e, half - 0.08, 0, -P.HPI],
  ]
  for (const [show, dx, dz, ry] of edges) {
    if (show) {
      out.curbs.push({ pos: [rt.x + dx, 0, rt.z + dz], rot: [0, ry, 0] })
    }
  }
  const corners: readonly [boolean, number, number][] = [
    [!(rt.n || rt.w), -1, -1],
    [!(rt.n || rt.e), 1, -1],
    [!(rt.s || rt.w), -1, 1],
    [!(rt.s || rt.e), 1, 1],
  ]
  for (const [show, sx, sz] of corners) {
    if (show) {
      out.bollards.push({ pos: [rt.x + sx * (half - 0.1), 0, rt.z + sz * (half - 0.1)] })
    }
  }
}

function pushTileDetails(rt: RoadTileEntry, seed: number, out: TileInstanceBuckets) {
  const half = TILE_SIZE * 0.5
  const connections = Number(rt.n) + Number(rt.s) + Number(rt.e) + Number(rt.w)
  const isStraightNS = rt.n && rt.s && !rt.e && !rt.w
  const isStraightEW = rt.e && rt.w && !rt.n && !rt.s
  if (connections >= 3 || (connections === 2 && !isStraightNS && !isStraightEW)) {
    out.medallions.push({ pos: [rt.x, 0.095, rt.z] })
  }
  const tileHash = Math.abs(rt.col * 31 + rt.row * 17 + seed)
  if ((isStraightNS || isStraightEW) && tileHash % 7 === 0) {
    const side = tileHash % 2 === 0 ? -1 : 1
    const gx = isStraightNS ? rt.x + side * (half - 0.34) : rt.x
    const gz = isStraightNS ? rt.z : rt.z + side * (half - 0.34)
    out.grates.push({ pos: [gx, 0.095, gz], rot: [0, isStraightEW ? P.HPI : 0, 0] })
  }
}

function collectTileInstances(
  roadTiles: readonly RoadTileEntry[],
  seed: number,
): TileInstanceBuckets {
  const out: TileInstanceBuckets = {
    tiles: [],
    curbs: [],
    bollards: [],
    medallions: [],
    grates: [],
  }
  for (const rt of roadTiles) {
    const isStraightEW = rt.e && rt.w && !rt.n && !rt.s
    out.tiles.push({ pos: [rt.x, 0, rt.z], rot: [0, isStraightEW ? P.HPI : 0, 0] })
    pushTileCurbsAndBollards(rt, out)
    pushTileDetails(rt, seed, out)
  }
  return out
}

function CobblePathsImpl({
  paths,
  overpasses = [],
  seed,
  biome,
  waveActive = false,
  mapDef,
}: {
  paths: [number, number][][]
  overpasses?: OverpassDef[]
  seed: number
  biome: HouseMapDef['biome']
  waveActive?: boolean
  mapDef: HouseMapDef
}) {
  const palette = BIOME_PALETTES[biome]
  const guideWispsRef = useRef<(Group | null)[]>([])
  const { roadTiles, guideCurves } = useMemo(
    () => buildRoadAndCurves(paths, overpasses),
    [paths, overpasses],
  )
  const inst = useMemo(() => collectTileInstances(roadTiles, seed), [roadTiles, seed])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let cIdx = 0; cIdx < guideCurves.length; cIdx++) {
      const grp = guideWispsRef.current[cIdx]
      if (!grp) {
        continue
      }
      const at = waveActive ? null : sampleGuideWispPos(guideCurves[cIdx], cIdx, t, mapDef)
      grp.visible = at !== null
      if (at) {
        grp.position.set(at[0], at[1], at[2])
        grp.scale.setScalar(at[3])
      }
    }
  })

  const wispMats = {
    core: { color: '#e0f2fe', transparent: true, opacity: 0.88 },
    halo: { color: palette.laneTrim, transparent: true, opacity: 0.28, depthWrite: false },
  }
  return (
    <group>
      <InstancedGlb
        stem={`path-tile-${biome}`}
        instances={inst.tiles}
        castShadow={false}
        receiveShadow
      />
      <InstancedGlb
        stem={`path-curb-${biome}`}
        instances={inst.curbs}
        castShadow={false}
        receiveShadow
      />
      <InstancedGlb
        stem={`path-bollard-${biome}`}
        instances={inst.bollards}
        castShadow={false}
        receiveShadow
      />
      <InstancedGlb
        stem="path-medallion"
        instances={inst.medallions}
        castShadow={false}
        receiveShadow
      />
      <InstancedGlb stem="path-grate" instances={inst.grates} castShadow={false} receiveShadow />
      {overpasses.map((ov) => (
        <OverpassViaductBridge
          key={`ov-${ov.upperPathIndex}-${ov.upperSegmentIndex}-${ov.x}-${ov.z}`}
          ov={ov}
          palette={palette}
          biome={biome}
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
