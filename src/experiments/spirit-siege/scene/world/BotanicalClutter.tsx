import { useMemo } from 'react'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import { TILE_SIZE, tileKey } from '../../simulation/paths.ts'
import { getTerrainHeightAt, OUTER_DIORAMA_EXCLUSIONS } from '../../simulation/terrain.ts'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { type GlbInstance, InstancedGlb } from '../assets/glbModels.ts'
import { IS_COMPACT_MOBILE_GPU } from '../mobileProfile.ts'

const OUTER_BUSH_COUNT = IS_COMPACT_MOBILE_GPU ? 16 : 28
const PERIMETER_CLUTTER_COUNT = IS_COMPACT_MOBILE_GPU ? 18 : 36

function isClutterSpotClear(
  tileLayout: MapTileLayout,
  wx: number,
  wz: number,
  extraPad = 0.28,
): boolean {
  const [col, row] = [Math.round(wx / TILE_SIZE), Math.round(wz / TILE_SIZE)]
  for (let dc = -1; dc <= 1; dc++) {
    for (let dr = -1; dr <= 1; dr++) {
      const cell = tileLayout.tiles.get(tileKey(col + dc, row + dr))
      if (
        cell &&
        (cell.kind === 'path' ||
          cell.kind === 'water' ||
          cell.kind === 'gate' ||
          cell.kind === 'house')
      ) {
        const half = (cell.kind === 'water' ? 1.2 : 1.04) + extraPad
        if (Math.abs(wx - cell.x) < half && Math.abs(wz - cell.z) < half) {
          return false
        }
      }
    }
  }
  return !OUTER_DIORAMA_EXCLUSIONS.some((ex) => Math.hypot(wx - ex.x, wz - ex.z) < ex.r + extraPad)
}

function scatterOuterBushes(
  seed: number,
  rng: () => number,
  tileLayout: MapTileLayout,
): GlbInstance[] {
  const bushes: GlbInstance[] = []
  let tries = 0
  while (bushes.length < OUTER_BUSH_COUNT && tries < 420) {
    tries++
    const [ang, rad] = [rng() * Math.PI * 2, 15.2 + rng() * 11.2]
    const [x, z] = [Math.cos(ang) * rad * 1.4, Math.sin(ang) * rad * 0.94]
    if ((Math.abs(x) < 19.8 && Math.abs(z) < 13.6) || !isClutterSpotClear(tileLayout, x, z, 1.15)) {
      continue
    }
    bushes.push({
      pos: [x, getTerrainHeightAt(seed, x, z), z],
      rot: [0, rng() * Math.PI * 2, 0],
      scale: 0.72 + rng() * 0.52,
    })
  }
  return bushes
}

function scatterBotanical(seed: number, tileLayout: MapTileLayout) {
  const rng = mulberry32(seed * 71 + 29)
  const clusters: GlbInstance[] = []
  for (const p of tileLayout.props) {
    const n = p.kind === 'tree' || p.kind === 'rock' ? 2 : 1
    for (let i = 0; i < n; i++) {
      const [ang, rad] = [rng() * Math.PI * 2, 0.72 + rng() * 0.42]
      const [tx, tz] = [p.x + Math.cos(ang) * rad, p.z + Math.sin(ang) * rad]
      if (isClutterSpotClear(tileLayout, tx, tz, 0.2)) {
        clusters.push({
          pos: [tx, getTerrainHeightAt(seed, tx, tz), tz],
          rot: [0, rng() * Math.PI * 2, 0],
          scale: 0.78 + rng() * 0.46,
        })
      }
    }
  }
  for (let i = 0; i < PERIMETER_CLUTTER_COUNT; i++) {
    const side = i % 4
    const [x, z] =
      side < 2
        ? [(rng() - 0.5) * 34, side === 0 ? -12.3 - rng() * 0.8 : 12.1 + rng() * 0.9]
        : [side === 2 ? -18.7 - rng() * 0.9 : 18.7 + rng() * 0.9, (rng() - 0.5) * 21]
    if (isClutterSpotClear(tileLayout, x, z, 0.25)) {
      clusters.push({
        pos: [x, getTerrainHeightAt(seed, x, z), z],
        rot: [0, rng() * Math.PI * 2, 0],
        scale: 0.85 + rng() * 0.5,
      })
    }
  }
  return { clusters, bushes: scatterOuterBushes(seed, rng, tileLayout) }
}

export function BotanicalMicroClutter({
  mapDef,
  tileLayout,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
  palette?: BiomePalette
}) {
  const { clusters, bushes } = useMemo(
    () => scatterBotanical(mapDef.seed, tileLayout),
    [mapDef.seed, tileLayout],
  )

  return (
    <group>
      <InstancedGlb
        stem={`clutter-cluster-${mapDef.biome}`}
        instances={clusters}
        castShadow={false}
        receiveShadow
      />
      <InstancedGlb
        stem={`outer-bush-${mapDef.biome}`}
        instances={bushes}
        castShadow={false}
        receiveShadow
      />
    </group>
  )
}
