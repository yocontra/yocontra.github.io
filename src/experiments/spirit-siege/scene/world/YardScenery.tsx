import { useFrame } from '@react-three/fiber'
import { memo, useMemo } from 'react'
import { mulberry32 } from '../../../shared/utils/random.ts'
import { BIOME_PALETTES } from '../../config/biomes.ts'
import { getTerrainHeightAt, OUTER_DIORAMA_EXCLUSIONS } from '../../simulation/terrain.ts'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import { createVictorianFoliageShaderMaterial } from '../shaders/ShaderMaterials.tsx'
import { BotanicalMicroClutter } from './BotanicalClutter.tsx'
import { FenceWroughtIronSwags, GrandOuterDioramaLandmarks } from './OuterDiorama.tsx'
import { DistantSkyAndMoonbeams } from './SkyAndMoonbeams.tsx'
import { HauntedTree } from './TreesAndCrypts.tsx'
import { AnimatedWaterZones, DriftingAtmosphere } from './WaterAndAtmosphere.tsx'
import { WaterEdgeStorytelling } from './WaterEdgeDetails.tsx'
import { CirclingNightBats, EstateBenchesAndMoths, PerchedRavens } from './WildlifeAndClutter.tsx'
import { YardBridge, YardPropItem } from './YardBridgeAndProps.tsx'

const selectOuterTreeKind = (kRoll: number): 'pine' | 'gnarled' | 'willow' =>
  kRoll < 0.48 ? 'pine' : (kRoll < 0.8 && 'gnarled') || 'willow'
const NORTH_FENCE_XS = [-18, -14, -10, -6, -2, 2, 6, 10, 14, 18] as const

function EstatePerimeterWall() {
  const a = getSharedModelAssets()
  const M = P.getMats()
  const m = {
    st: { ...M.stB, bumpScale: 0.04, color: '#8c98ab', roughness: 0.86 },
    cp: { ...M.pl, color: '#9aa6ba', roughness: 0.82 },
    rl: P.metalMat(a.wroughtIronTex, '#282b3d', 0.74, 0.36),
    pk: P.metalMat(a.wroughtIronTex, '#25273a', 0.76, 0.34),
    tp: P.metalMat(a.wroughtIronTex, '#25273a', 0.8, 0.3),
    wl: { ...M.moss, bumpScale: 0.04, color: '#7e8ca0', roughness: 0.88 },
    cs: { ...M.stB, color: '#8c98ab', roughness: 0.86 },
    cc: { ...M.pl, roughness: 0.8 },
    urn: { ...M.st82, color: '#9aa6ba' },
  }
  return P.m(m)`
    ${NORTH_FENCE_XS.flatMap((fx) => [
      `b 0.44,1.3,0.44 | ${fx},0.65,-11.6 | st | - | 3`,
      `n 0.32,0.26,4 | ${fx},1.38,-11.6 | cp | - | 1`,
      ...(fx < 18
        ? [
            `b 3.6,0.07,0.07 | ${fx + 2},0.94,-11.6 | rl`,
            `b 3.6,0.07,0.07 | ${fx + 2},0.3,-11.6 | rl`,
            ...[-1.2, -0.6, 0, 0.6, 1.2].flatMap((px) => [
              `c 0.03,0.035,1.08,6 | ${fx + 2 + px},0.66,-11.6 | pk`,
              `n 0.06,0.18,4 | ${fx + 2 + px},1.26,-11.6 | tp`,
            ]),
          ]
        : []),
    ])}
    b 36.4,0.28,0.36 | 0,0.14,11.4 | wl | - | 3
    ${P.s((s) => `b 0.36,0.28,23.2 | ${s * 18},0.14,0 | wl | - | 3`)}
    ${P.qF((sx, sz) => {
      const pz = sz < 0 ? -11.6 : 11.4
      return [
        `b 0.72,1.7,0.72 | ${sx * 18},0.85,${pz} | cs | - | 3`,
        `b 0.88,0.16,0.88 | ${sx * 18},1.76,${pz} | cc | - | 1`,
        P.t`g ${a.urnGeom} | ${sx * 18},1.84,${pz} | urn | - | 1 | 1.25`,
      ]
    })}
  `
}

function YardSceneryImpl({
  mapDef,
  tileLayout,
  luckyBellsLevel,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
  luckyBellsLevel: number
}) {
  const palette = BIOME_PALETTES[mapDef.biome]
  const assets = getSharedModelAssets()
  const { pineMats, leafMats } = useMemo(() => {
    const mk = (leafTex: typeof assets.pineNeedleTex) =>
      palette.treePalette.map((baseHex) =>
        createVictorianFoliageShaderMaterial({
          baseHex,
          rimHex: palette.moonHalo,
          fogHex: palette.fogColor,
          fogNear: 44,
          fogFar: 96,
          leafTex,
        }),
      )
    return { pineMats: mk(assets.pineNeedleTex), leafMats: mk(assets.leafClusterTex) }
  }, [
    palette.treePalette,
    palette.moonHalo,
    palette.fogColor,
    assets.pineNeedleTex,
    assets.leafClusterTex,
  ])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < pineMats.length; i++) {
      pineMats[i].uniforms.uTime.value = t
      leafMats[i].uniforms.uTime.value = t
    }
  })

  const outerTrees = useMemo(() => {
    const rng = mulberry32(mapDef.seed * 31 + 17)
    const list: {
      x: number
      z: number
      scale: number
      rotY: number
      lean: number
      kind: 'pine' | 'gnarled' | 'willow'
      tintIdx: number
    }[] = []
    let tries = 0
    while (list.length < 48 && tries < 900) {
      tries++
      const [angle, rad] = [rng() * Math.PI * 2, 15.6 + rng() * 14.0]
      const [x, z] = [Math.cos(angle) * rad * 1.42, Math.sin(angle) * rad * 0.96]
      if (
        (Math.abs(x) < 20.4 && Math.abs(z) < 14.2) ||
        OUTER_DIORAMA_EXCLUSIONS.some((ex) => Math.hypot(x - ex.x, z - ex.z) < ex.r + 1.85) ||
        list.some((t) => Math.hypot(t.x - x, t.z - z) < 3.1)
      ) {
        continue
      }
      list.push({
        x,
        z,
        scale: 0.92 + rng() * 0.62,
        rotY: rng() * Math.PI * 2,
        lean: (rng() - 0.5) * 0.1,
        kind: selectOuterTreeKind(rng()),
        tintIdx: Math.floor(rng() * palette.treePalette.length),
      })
    }
    return list
  }, [mapDef.seed, palette.treePalette.length])

  return (
    <group>
      {mapDef.waterRects && mapDef.waterRects.length > 0 ? (
        <AnimatedWaterZones waterRects={mapDef.waterRects} palette={palette} />
      ) : null}
      {tileLayout.bridges.map((br) => (
        <YardBridge key={`brg-${br.x}-${br.z}`} br={br} />
      ))}
      {tileLayout.props.map((p, idx) => (
        <YardPropItem
          key={`prop-${p.kind}-${p.x}-${p.z}`}
          prop={p}
          idx={idx}
          pineMats={pineMats}
          leafMats={leafMats}
          luckyBellsLevel={luckyBellsLevel}
        />
      ))}
      {outerTrees.map((t) => {
        const tIdx = t.tintIdx % pineMats.length
        return (
          <HauntedTree
            key={`otr-${t.x.toFixed(2)}-${t.z.toFixed(2)}`}
            x={t.x}
            y={getTerrainHeightAt(mapDef.seed, t.x, t.z)}
            z={t.z}
            scale={t.scale}
            rotY={t.rotY}
            lean={t.lean}
            kind={t.kind}
            pineMat={pineMats[tIdx]}
            leafMat={leafMats[tIdx]}
            castTreeShadows={false}
            animateSway={false}
          />
        )
      })}
      <EstatePerimeterWall />
      <CirclingNightBats center={mapDef.housePos} />
      <PerchedRavens seed={mapDef.seed} />
      <FenceWroughtIronSwags />
      <GrandOuterDioramaLandmarks seed={mapDef.seed} biome={mapDef.biome} palette={palette} />
      <BotanicalMicroClutter mapDef={mapDef} tileLayout={tileLayout} palette={palette} />
      <WaterEdgeStorytelling mapDef={mapDef} tileLayout={tileLayout} />
      <EstateBenchesAndMoths tileLayout={tileLayout} />
      <DistantSkyAndMoonbeams seed={mapDef.seed} housePos={mapDef.housePos} palette={palette} />
      <DriftingAtmosphere biome={mapDef.biome} />
    </group>
  )
}

export const YardScenery = memo(YardSceneryImpl)
