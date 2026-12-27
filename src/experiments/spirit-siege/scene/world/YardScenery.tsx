import { memo, useEffect, useMemo, useRef } from 'react'
import { Euler, type InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import { BIOME_PALETTES } from '../../config/biomes.ts'
import { getTerrainHeightAt, OUTER_DIORAMA_EXCLUSIONS } from '../../simulation/terrain.ts'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { type GlbInstance, InstancedGlb } from '../assets/glbModels.ts'
import { IS_COMPACT_MOBILE_GPU } from '../mobileProfile.ts'
import { getSoftShadowTex } from '../partBuilders.tsx'
import { BotanicalMicroClutter } from './BotanicalClutter.tsx'
import { FenceWroughtIronSwags, GrandOuterDioramaLandmarks } from './OuterDiorama.tsx'
import { DistantSkyAndMoonbeams } from './SkyAndMoonbeams.tsx'
import { AnimatedWaterZones, DriftingAtmosphere } from './WaterAndAtmosphere.tsx'
import { WaterEdgeStorytelling } from './WaterEdgeDetails.tsx'
import { CirclingNightBats, EstateBenchesAndMoths, PerchedRavens } from './WildlifeAndClutter.tsx'
import { YardBridge, YardPropItem } from './YardBridgeAndProps.tsx'

const selectOuterTreeKind = (kRoll: number): 'pine' | 'oak' | 'willow' =>
  kRoll < 0.48 ? 'pine' : (kRoll < 0.8 && 'oak') || 'willow'
const NORTH_FENCE_XS = [-18, -14, -10, -6, -2, 2, 6, 10, 14, 18] as const
const OUTER_TREE_COUNT = IS_COMPACT_MOBILE_GPU ? 28 : 48

const FENCE_POST_INSTANCES: readonly GlbInstance[] = NORTH_FENCE_XS.map((fx) => ({
  pos: [fx, 0, -11.6],
}))
const FENCE_RAIL_INSTANCES: readonly GlbInstance[] = NORTH_FENCE_XS.filter((fx) => fx < 18).map(
  (fx) => ({
    pos: [fx + 2, 0, -11.6],
  }),
)
const FENCE_LOW_WALL_INSTANCES: readonly GlbInstance[] = [
  { pos: [0, 0, 11.4], scale: [36.4, 1.48, 1.28] },
  { pos: [-18, 0, 0], rot: [0, Math.PI * 0.5, 0], scale: [23.2, 1.48, 1.28] },
  { pos: [18, 0, 0], rot: [0, Math.PI * 0.5, 0], scale: [23.2, 1.48, 1.28] },
]
const FENCE_URN_INSTANCES: readonly GlbInstance[] = [
  { pos: [-18, 0, -11.6] },
  { pos: [-18, 0, 11.4] },
  { pos: [18, 0, -11.6] },
  { pos: [18, 0, 11.4] },
]

function EstatePerimeterWall() {
  return (
    <group>
      <InstancedGlb stem="fence-post" instances={FENCE_POST_INSTANCES} castShadow receiveShadow />
      <InstancedGlb
        stem="fence-rail"
        instances={FENCE_RAIL_INSTANCES}
        castShadow={false}
        receiveShadow
      />
      <InstancedGlb
        stem="fence-low-wall"
        instances={FENCE_LOW_WALL_INSTANCES}
        castShadow
        receiveShadow
      />
      <InstancedGlb
        stem="fence-corner-urn"
        instances={FENCE_URN_INSTANCES}
        castShadow
        receiveShadow
      />
    </group>
  )
}

function OuterTreeShadows({ instances }: { instances: readonly GlbInstance[] }) {
  const ref = useRef<InstancedMesh>(null)
  const map = useMemo(() => getSoftShadowTex(), [])
  useEffect(() => {
    const mesh = ref.current
    if (!mesh) {
      return
    }
    const pos = new Vector3()
    const quat = new Quaternion().setFromEuler(new Euler(-Math.PI * 0.5, 0, 0))
    const sc = new Vector3()
    const mat = new Matrix4()
    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i]
      const s = typeof inst.scale === 'number' ? inst.scale : 1
      pos.set(inst.pos[0], inst.pos[1] + 0.025, inst.pos[2])
      sc.set(s * 1.54, s * 1.54, 1)
      mat.compose(pos, quat, sc)
      mesh.setMatrixAt(i, mat)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [instances])

  if (instances.length === 0) {
    return null
  }
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, instances.length]}
      frustumCulled={false}
      raycast={() => null}
    >
      <circleGeometry args={[1, 16]} />
      <meshBasicMaterial
        color={map ? '#ffffff' : '#020617'}
        map={map ?? undefined}
        transparent
        opacity={0.4}
        depthWrite={false}
      />
    </instancedMesh>
  )
}

function YardSceneryImpl({
  mapDef,
  tileLayout,
  luckyBellsLevel,
  showMoonbeams,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
  luckyBellsLevel: number
  showMoonbeams: boolean
}) {
  const palette = BIOME_PALETTES[mapDef.biome]

  const { outerTreeGroups, allTreeInstances } = useMemo(() => {
    const rng = mulberry32(mapDef.seed * 31 + 17)
    const placed: { x: number; z: number }[] = []
    const byStem = new Map<string, GlbInstance[]>()
    const all: GlbInstance[] = []
    let tries = 0
    while (placed.length < OUTER_TREE_COUNT && tries < 900) {
      tries++
      const [angle, rad] = [rng() * Math.PI * 2, 15.6 + rng() * 14.0]
      const [x, z] = [Math.cos(angle) * rad * 1.42, Math.sin(angle) * rad * 0.96]
      if (
        (Math.abs(x) < 20.4 && Math.abs(z) < 14.2) ||
        OUTER_DIORAMA_EXCLUSIONS.some((ex) => Math.hypot(x - ex.x, z - ex.z) < ex.r + 1.85) ||
        placed.some((t) => Math.hypot(t.x - x, t.z - z) < 3.1)
      ) {
        continue
      }
      const scale = 0.92 + rng() * 0.62
      const rotY = rng() * Math.PI * 2
      const lean = (rng() - 0.5) * 0.1
      const kind = selectOuterTreeKind(rng())
      const tintIdx = Math.floor(rng() * 4)
      const stem = `tree-${kind}-${mapDef.biome}-${tintIdx}`
      const inst: GlbInstance = {
        pos: [x, getTerrainHeightAt(mapDef.seed, x, z), z],
        rot: [lean, rotY, 0],
        scale,
      }
      placed.push({ x, z })
      all.push(inst)
      const bucket = byStem.get(stem)
      if (bucket) {
        bucket.push(inst)
      } else {
        byStem.set(stem, [inst])
      }
    }
    return { outerTreeGroups: Array.from(byStem.entries()), allTreeInstances: all }
  }, [mapDef.seed, mapDef.biome])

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
          biome={mapDef.biome}
          luckyBellsLevel={luckyBellsLevel}
        />
      ))}
      <OuterTreeShadows instances={allTreeInstances} />
      {outerTreeGroups.map(([stem, instances]) => (
        <InstancedGlb
          key={stem}
          stem={stem}
          instances={instances}
          castShadow={false}
          receiveShadow
        />
      ))}
      <EstatePerimeterWall />
      <CirclingNightBats center={mapDef.housePos} />
      <PerchedRavens seed={mapDef.seed} />
      <FenceWroughtIronSwags />
      <GrandOuterDioramaLandmarks seed={mapDef.seed} biome={mapDef.biome} palette={palette} />
      <BotanicalMicroClutter mapDef={mapDef} tileLayout={tileLayout} palette={palette} />
      <WaterEdgeStorytelling mapDef={mapDef} tileLayout={tileLayout} />
      <EstateBenchesAndMoths tileLayout={tileLayout} />
      <DistantSkyAndMoonbeams
        seed={mapDef.seed}
        housePos={mapDef.housePos}
        palette={palette}
        showMoonbeams={showMoonbeams}
      />
      <DriftingAtmosphere biome={mapDef.biome} />
    </group>
  )
}

export const YardScenery = memo(YardSceneryImpl)
