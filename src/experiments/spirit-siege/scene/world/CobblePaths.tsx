import { useFrame } from '@react-three/fiber'
import { memo, useMemo, useRef } from 'react'
import type { CanvasTexture, Group } from 'three'
import type { BiomePalette } from '../../config/biomes.ts'
import { BIOME_PALETTES } from '../../config/biomes.ts'
import { TILE_SIZE } from '../../simulation/paths.ts'
import type { HouseMapDef, OverpassDef } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import type { RoadTileEntry } from './cobblePathHelpers.ts'
import { buildCobbleTextures, buildRoadAndCurves, sampleGuideWispPos } from './cobblePathHelpers.ts'
import { OverpassViaductBridge } from './OverpassBridge.tsx'

function CobbleEdgeCurbs({
  rt,
  half,
  palette,
}: {
  rt: RoadTileEntry
  half: number
  palette: BiomePalette
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const curbEdges = [
    {
      id: 'n',
      show: !rt.n,
      pos: [0, 0, -half + 0.08] as [number, number, number],
      capZ: -0.008,
      capX: 0,
      w: TILE_SIZE - 0.01,
      d: 0.155,
      cw: TILE_SIZE - 0.015,
      cd: 0.115,
    },
    {
      id: 's',
      show: !rt.s,
      pos: [0, 0, half - 0.08] as [number, number, number],
      capZ: 0.008,
      capX: 0,
      w: TILE_SIZE - 0.01,
      d: 0.155,
      cw: TILE_SIZE - 0.015,
      cd: 0.115,
    },
    {
      id: 'w',
      show: !rt.w,
      pos: [-half + 0.08, 0, 0] as [number, number, number],
      capZ: 0,
      capX: -0.008,
      w: 0.155,
      d: TILE_SIZE - 0.01,
      cw: 0.115,
      cd: TILE_SIZE - 0.015,
    },
    {
      id: 'e',
      show: !rt.e,
      pos: [half - 0.08, 0, 0] as [number, number, number],
      capZ: 0,
      capX: 0.008,
      w: 0.155,
      d: TILE_SIZE - 0.01,
      cw: 0.115,
      cd: TILE_SIZE - 0.015,
    },
  ]

  const bollards = [
    { id: 'nw', show: !(rt.n || rt.w), x: -half + 0.1, z: -half + 0.1 },
    { id: 'ne', show: !(rt.n || rt.e), x: half - 0.1, z: -half + 0.1 },
    { id: 'sw', show: !(rt.s || rt.w), x: -half + 0.1, z: half - 0.1 },
    { id: 'se', show: !(rt.s || rt.e), x: half - 0.1, z: half - 0.1 },
  ]

  return (
    <>
      {curbEdges.map((edge) =>
        edge.show ? (
          <group key={edge.id} position={edge.pos}>
            <mesh position={[0, 0.135, 0]} castShadow receiveShadow>
              <boxGeometry args={[edge.w, 0.09, edge.d]} />
              <meshStandardMaterial
                map={assets.mossStoneTex}
                bumpMap={assets.stoneBump}
                bumpScale={0.04}
                color={palette.curbColor}
                roughness={0.86}
              />
            </mesh>
            <mesh position={[edge.capX, 0.19, edge.capZ]} castShadow receiveShadow>
              <boxGeometry args={[edge.cw, 0.032, edge.cd]} />
              <meshStandardMaterial
                map={assets.stoneTex}
                color={palette.curbColor}
                roughness={0.82}
              />
            </mesh>
          </group>
        ) : null,
      )}
      {bollards.map((cb) =>
        cb.show ? (
          <group key={cb.id} position={[cb.x, 0.09, cb.z]}>
            <mesh position={[0, 0.07, 0]} castShadow>
              <boxGeometry args={[0.26, 0.14, 0.26]} />
              <meshStandardMaterial
                map={assets.stoneTex}
                color={palette.curbColor}
                roughness={0.84}
              />
            </mesh>
            <mesh position={[0, 0.22, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.1, 0.2, 8]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#282d3d"
                metalness={0.68}
                roughness={0.38}
              />
            </mesh>
            <mesh position={[0, 0.34, 0]}>
              <sphereGeometry args={[0.072, 8, 8]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#33394d"
                metalness={0.74}
                roughness={0.34}
              />
            </mesh>
          </group>
        ) : null,
      )}
    </>
  )
}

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
  const assets = useMemo(() => getSharedModelAssets(), [])
  const half = TILE_SIZE * 0.5
  const connections = (rt.n ? 1 : 0) + (rt.s ? 1 : 0) + (rt.e ? 1 : 0) + (rt.w ? 1 : 0)
  const isStraightNS = rt.n && rt.s && !rt.e && !rt.w
  const isStraightEW = rt.e && rt.w && !rt.n && !rt.s
  const isCornerOrJunction =
    connections >= 3 || (connections === 2 && !isStraightNS && !isStraightEW)
  const tileHash = Math.abs(rt.col * 31 + rt.row * 17 + seed)
  const showStormGrate = (isStraightNS || isStraightEW) && tileHash % 7 === 0
  const grateSide = tileHash % 2 === 0 ? -1 : 1
  const gratePos: [number, number, number] = isStraightNS
    ? [grateSide * (half - 0.34), 0.093, 0]
    : [0, 0.093, grateSide * (half - 0.34)]

  return (
    <group position={[rt.x, 0, rt.z]}>
      <mesh
        position={[0, 0.045, 0]}
        rotation={[0, isStraightEW ? Math.PI / 2 : 0, 0]}
        receiveShadow
      >
        <boxGeometry args={[TILE_SIZE, 0.09, TILE_SIZE]} />
        <meshStandardMaterial
          map={cobbleTex}
          bumpMap={cobbleBump}
          bumpScale={0.11}
          roughness={0.88}
          metalness={0}
        />
      </mesh>
      {isCornerOrJunction ? (
        <mesh position={[0, 0.093, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[1.38, 1.38]} />
          <meshStandardMaterial
            map={assets.cobbleCornerMedallionTex}
            transparent
            alphaTest={0.25}
            roughness={0.84}
            metalness={0.12}
          />
        </mesh>
      ) : null}
      {showStormGrate ? (
        <mesh
          position={gratePos}
          rotation={[-Math.PI / 2, 0, isStraightEW ? Math.PI / 2 : 0]}
          receiveShadow
        >
          <planeGeometry args={[0.34, 0.56]} />
          <meshStandardMaterial
            map={assets.stormGrateTex}
            transparent
            alphaTest={0.35}
            metalness={0.62}
            roughness={0.44}
          />
        </mesh>
      ) : null}
      <CobbleEdgeCurbs rt={rt} half={half} palette={palette} />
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
      if (waveActive) {
        grp.visible = false
        continue
      }
      grp.visible = true
      const [x, y, z] = sampleGuideWispPos(guideCurves[cIdx], cIdx, t, overpasses)
      grp.position.set(x, y, z)
    }
  })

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
          <mesh raycast={() => null}>
            <sphereGeometry args={[0.22, 10, 10]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.88} />
          </mesh>
          <mesh raycast={() => null}>
            <sphereGeometry args={[0.42, 10, 10]} />
            <meshBasicMaterial
              color={palette.laneTrim}
              transparent
              opacity={0.28}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export const CobblePaths = memo(CobblePathsImpl)
