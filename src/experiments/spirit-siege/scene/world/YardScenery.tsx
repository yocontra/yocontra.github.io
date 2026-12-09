import { useFrame } from '@react-three/fiber'
import { memo, useMemo } from 'react'
import { mulberry32 } from '../../../shared/utils/random.ts'
import { BIOME_PALETTES } from '../../config/biomes.ts'
import { getTerrainHeightAt, OUTER_DIORAMA_EXCLUSIONS } from '../../simulation/terrain.ts'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { createVictorianFoliageShaderMaterial } from '../shaders/ShaderMaterials.tsx'
import { EstateStorytellingDetails } from './EstateDetails.tsx'
import { HauntedTree } from './TreesAndCrypts.tsx'
import { AnimatedWaterZones, DriftingAtmosphere } from './WaterAndAtmosphere.tsx'
import { YardBridge } from './YardBridge.tsx'
import { YardPropItem } from './YardBridgeAndProps.tsx'

function selectOuterTreeKind(kRoll: number): 'pine' | 'gnarled' | 'willow' {
  if (kRoll < 0.48) {
    return 'pine'
  }
  return kRoll < 0.8 ? 'gnarled' : 'willow'
}

function EstatePerimeterWall() {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const northFenceXs = [-18, -14, -10, -6, -2, 2, 6, 10, 14, 18]
  const cornerPiers: [number, number][] = [
    [-18.0, -11.6],
    [18.0, -11.6],
    [-18.0, 11.4],
    [18.0, 11.4],
  ]

  return (
    <>
      {northFenceXs.map((fx) => (
        <group key={`fn-${fx}`} position={[fx, 0, -11.6]}>
          <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.44, 1.3, 0.44]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.04}
              color="#8c98ab"
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 1.38, 0]} castShadow>
            <coneGeometry args={[0.32, 0.26, 4]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#9aa6ba" roughness={0.82} />
          </mesh>
          {fx < 18 ? (
            <group position={[2.0, 0, 0]}>
              <mesh position={[0, 0.94, 0]}>
                <boxGeometry args={[3.6, 0.07, 0.07]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#282b3d"
                  metalness={0.74}
                  roughness={0.36}
                />
              </mesh>
              <mesh position={[0, 0.3, 0]}>
                <boxGeometry args={[3.6, 0.07, 0.07]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#282b3d"
                  metalness={0.74}
                  roughness={0.36}
                />
              </mesh>
              {[-1.2, -0.6, 0, 0.6, 1.2].map((px) => (
                <group key={`pk-${px}`} position={[px, 0.66, 0]}>
                  <mesh>
                    <cylinderGeometry args={[0.03, 0.035, 1.08, 6]} />
                    <meshStandardMaterial
                      map={assets.wroughtIronTex}
                      color="#25273a"
                      metalness={0.76}
                      roughness={0.34}
                    />
                  </mesh>
                  <mesh position={[0, 0.6, 0]}>
                    <coneGeometry args={[0.06, 0.18, 4]} />
                    <meshStandardMaterial
                      map={assets.wroughtIronTex}
                      color="#25273a"
                      metalness={0.8}
                      roughness={0.3}
                    />
                  </mesh>
                </group>
              ))}
            </group>
          ) : null}
        </group>
      ))}

      <mesh position={[0, 0.14, 11.4]} castShadow receiveShadow>
        <boxGeometry args={[36.4, 0.28, 0.36]} />
        <meshStandardMaterial
          map={assets.mossStoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.04}
          color="#7e8ca0"
          roughness={0.88}
        />
      </mesh>
      {[-18.0, 18.0].map((wx) => (
        <mesh key={`ew-${wx}`} position={[wx, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.36, 0.28, 23.2]} />
          <meshStandardMaterial
            map={assets.mossStoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.04}
            color="#7e8ca0"
            roughness={0.88}
          />
        </mesh>
      ))}
      {cornerPiers.map(([cx, cz]) => (
        <group key={`cpil-${cx}-${cz}`} position={[cx, 0, cz]}>
          <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.72, 1.7, 0.72]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color="#8c98ab"
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 1.76, 0]} castShadow>
            <boxGeometry args={[0.88, 0.16, 0.88]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#a4b0c2" roughness={0.8} />
          </mesh>
          <mesh geometry={assets.urnGeom} position={[0, 1.84, 0]} scale={1.25} castShadow>
            <meshStandardMaterial map={assets.stoneTex} color="#9aa6ba" roughness={0.82} />
          </mesh>
        </group>
      ))}
    </>
  )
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
  const assets = useMemo(() => getSharedModelAssets(), [])

  const { pineMats, leafMats } = useMemo(
    () => ({
      pineMats: palette.treePalette.map((hex) =>
        createVictorianFoliageShaderMaterial({
          baseHex: hex,
          rimHex: palette.moonHalo,
          fogHex: palette.fogColor,
          fogNear: 44,
          fogFar: 96,
          leafTex: assets.pineNeedleTex,
        }),
      ),
      leafMats: palette.treePalette.map((hex) =>
        createVictorianFoliageShaderMaterial({
          baseHex: hex,
          rimHex: palette.moonHalo,
          fogHex: palette.fogColor,
          fogNear: 44,
          fogFar: 96,
          leafTex: assets.leafClusterTex,
        }),
      ),
    }),
    [
      palette.treePalette,
      palette.moonHalo,
      palette.fogColor,
      assets.pineNeedleTex,
      assets.leafClusterTex,
    ],
  )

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
      const angle = rng() * Math.PI * 2
      const rad = 15.6 + rng() * 14.0
      const x = Math.cos(angle) * rad * 1.42
      const z = Math.sin(angle) * rad * 0.96
      if (Math.abs(x) < 20.4 && Math.abs(z) < 14.2) {
        continue
      }
      if (OUTER_DIORAMA_EXCLUSIONS.some((ex) => Math.hypot(x - ex.x, z - ex.z) < ex.r + 1.85)) {
        continue
      }
      if (list.some((t) => Math.hypot(t.x - x, t.z - z) < 3.1)) {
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
        const groundY = getTerrainHeightAt(mapDef.seed, t.x, t.z)
        return (
          <HauntedTree
            key={`otr-${t.x.toFixed(2)}-${t.z.toFixed(2)}`}
            x={t.x}
            y={groundY}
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
      <EstateStorytellingDetails mapDef={mapDef} tileLayout={tileLayout} />
      <DriftingAtmosphere biome={mapDef.biome} />
    </group>
  )
}

export const YardScenery = memo(YardSceneryImpl)
