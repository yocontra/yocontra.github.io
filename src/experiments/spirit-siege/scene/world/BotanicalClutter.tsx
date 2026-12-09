import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { InstancedMesh } from 'three'
import { Object3D } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import { TILE_SIZE, tileKey } from '../../simulation/paths.ts'
import { getTerrainHeightAt, OUTER_DIORAMA_EXCLUSIONS } from '../../simulation/terrain.ts'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { createVictorianFoliageShaderMaterial } from '../shaders/ShaderMaterials.tsx'

const _clutterDummy = new Object3D()

interface ClutterLists {
  tufts: { x: number; z: number; s: number; rotY: number }[]
  blooms: { x: number; z: number; s: number; rotY: number }[]
  mushrooms: { x: number; z: number; s: number; tilt: number }[]
  bushes: { x: number; z: number; s: number; rotY: number }[]
  pebbles: { x: number; z: number; s: number; rotY: number }[]
}

const BLOOM_COLORS: Record<HouseMapDef['biome'], string> = {
  autumn: '#fb923c',
  winter: '#e0f2fe',
  crimson: '#fda4af',
  crypt: '#ddd6fe',
  marsh: '#fef08a',
  moonlit: '#fef08a',
}

const MUSH_COLORS: Record<HouseMapDef['biome'], string> = {
  marsh: '#34d399',
  autumn: '#f97316',
  crimson: '#f43f5e',
  crypt: '#a855f7',
  winter: '#38bdf8',
  moonlit: '#38bdf8',
}

function isClutterSpotClear(
  tileLayout: MapTileLayout,
  wx: number,
  wz: number,
  extraPad = 0.28,
): boolean {
  const col = Math.round(wx / TILE_SIZE)
  const row = Math.round(wz / TILE_SIZE)
  for (let dc = -1; dc <= 1; dc++) {
    for (let dr = -1; dr <= 1; dr++) {
      const cell = tileLayout.tiles.get(tileKey(col + dc, row + dr))
      if (!cell) {
        continue
      }
      if (
        cell.kind === 'path' ||
        cell.kind === 'water' ||
        cell.kind === 'gate' ||
        cell.kind === 'house'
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

function appendPropClutter(
  tileLayout: MapTileLayout,
  rng: () => number,
  lists: ClutterLists,
): void {
  for (const p of tileLayout.props) {
    const tuftN = p.kind === 'tree' || p.kind === 'rock' ? 5 : 3
    for (let i = 0; i < tuftN; i++) {
      const ang = rng() * Math.PI * 2
      const rad = 0.56 + rng() * 0.34
      const tx = p.x + Math.cos(ang) * rad
      const tz = p.z + Math.sin(ang) * rad
      if (!isClutterSpotClear(tileLayout, tx, tz, 0.18)) {
        continue
      }
      lists.tufts.push({ x: tx, z: tz, s: 0.8 + rng() * 0.55, rotY: rng() * Math.PI * 2 })
      if (rng() > 0.48) {
        lists.blooms.push({
          x: tx + Math.cos(ang) * 0.08,
          z: tz + Math.sin(ang) * 0.08,
          s: 0.85 + rng() * 0.5,
          rotY: rng() * Math.PI * 2,
        })
      }
    }
    if (p.kind === 'tree' || p.kind === 'crypt' || p.kind === 'rock' || p.kind === 'grave') {
      const mCount = 2 + Math.floor(rng() * 3)
      const baseAng = rng() * Math.PI * 2
      for (let m = 0; m < mCount; m++) {
        const a = baseAng + (m - 1) * 0.38
        const r = 0.56 + rng() * 0.24
        const mx = p.x + Math.cos(a) * r
        const mz = p.z + Math.sin(a) * r
        if (isClutterSpotClear(tileLayout, mx, mz, 0.16)) {
          lists.mushrooms.push({ x: mx, z: mz, s: 0.72 + rng() * 0.55, tilt: (rng() - 0.5) * 0.22 })
        }
      }
      const px = p.x + (rng() - 0.5) * 0.9
      const pz = p.z + (rng() - 0.5) * 0.9
      if (isClutterSpotClear(tileLayout, px, pz, 0.24)) {
        lists.pebbles.push({ x: px, z: pz, s: 0.24 + rng() * 0.2, rotY: rng() * Math.PI })
      }
    }
  }
}

function appendPerimeterAndOuterClutter(
  tileLayout: MapTileLayout,
  rng: () => number,
  lists: ClutterLists,
): void {
  for (let i = 0; i < 84; i++) {
    const side = i % 4
    let x = 0
    let z = 0
    if (side === 0) {
      x = (rng() - 0.5) * 35
      z = -12.1 - rng() * 0.8
    } else if (side === 1) {
      x = (rng() - 0.5) * 35
      z = 11.9 + rng() * 0.9
    } else if (side === 2) {
      x = -18.5 - rng() * 0.9
      z = (rng() - 0.5) * 22
    } else {
      x = 18.5 + rng() * 0.9
      z = (rng() - 0.5) * 22
    }
    if (!isClutterSpotClear(tileLayout, x, z, 0.25)) {
      continue
    }
    lists.tufts.push({ x, z, s: 0.9 + rng() * 0.65, rotY: rng() * Math.PI * 2 })
    if (rng() > 0.52) {
      lists.blooms.push({
        x: x + (rng() - 0.5) * 0.22,
        z: z + (rng() - 0.5) * 0.22,
        s: 0.9 + rng() * 0.5,
        rotY: rng() * Math.PI * 2,
      })
    }
    if (rng() > 0.74) {
      lists.pebbles.push({
        x: x + (rng() - 0.5) * 0.35,
        z: z + (rng() - 0.5) * 0.35,
        s: 0.22 + rng() * 0.26,
        rotY: rng() * Math.PI,
      })
    }
  }

  let tries = 0
  while (lists.bushes.length < 40 && tries < 520) {
    tries++
    const ang = rng() * Math.PI * 2
    const rad = 15.2 + rng() * 11.5
    const x = Math.cos(ang) * rad * 1.4
    const z = Math.sin(ang) * rad * 0.94
    if (Math.abs(x) < 19.6 && Math.abs(z) < 13.4) {
      continue
    }
    if (!isClutterSpotClear(tileLayout, x, z, 1.15)) {
      continue
    }
    lists.bushes.push({ x, z, s: 0.72 + rng() * 0.7, rotY: rng() * Math.PI })
    if (rng() > 0.62) {
      const px = x + (rng() - 0.5) * 1.8
      const pz = z + (rng() - 0.5) * 1.8
      if (isClutterSpotClear(tileLayout, px, pz, 0.45)) {
        lists.pebbles.push({ x: px, z: pz, s: 0.3 + rng() * 0.32, rotY: rng() * Math.PI })
      }
    }
  }
}

function populateInstanceMatrices(
  mesh: InstancedMesh | null,
  items: { x: number; z: number }[],
  placeFn: (itemIndex: number) => void,
): void {
  if (!mesh) {
    return
  }
  for (let i = 0; i < items.length; i++) {
    placeFn(i)
    _clutterDummy.updateMatrix()
    mesh.setMatrixAt(i, _clutterDummy.matrix)
  }
  mesh.instanceMatrix.needsUpdate = true
}

/** Instanced Botanical Clutter & Woodland Underbrush. */
export function BotanicalMicroClutter({
  mapDef,
  tileLayout,
  palette,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
  palette: BiomePalette
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const tuftRef = useRef<InstancedMesh>(null)
  const bloomRef = useRef<InstancedMesh>(null)
  const mushRef = useRef<InstancedMesh>(null)
  const bushRef = useRef<InstancedMesh>(null)
  const pebbleRef = useRef<InstancedMesh>(null)
  const bushMat = useMemo(
    () =>
      createVictorianFoliageShaderMaterial({
        baseHex: palette.treePalette[1],
        rimHex: palette.moonHalo,
        fogHex: palette.fogColor,
        fogNear: 44,
        fogFar: 96,
        leafTex: assets.leafClusterTex,
      }),
    [palette.treePalette, palette.moonHalo, palette.fogColor, assets.leafClusterTex],
  )
  useFrame(({ clock }) => {
    bushMat.uniforms.uTime.value = clock.getElapsedTime()
  })

  const { tufts, blooms, mushrooms, bushes, pebbles } = useMemo(() => {
    const rng = mulberry32(mapDef.seed * 71 + 29)
    const lists: ClutterLists = { tufts: [], blooms: [], mushrooms: [], bushes: [], pebbles: [] }
    appendPropClutter(tileLayout, rng, lists)
    appendPerimeterAndOuterClutter(tileLayout, rng, lists)
    return lists
  }, [mapDef.seed, tileLayout])

  useEffect(() => {
    const s = mapDef.seed
    populateInstanceMatrices(tuftRef.current, tufts, (i) => {
      const tf = tufts[i]
      _clutterDummy.position.set(tf.x, getTerrainHeightAt(s, tf.x, tf.z), tf.z)
      _clutterDummy.rotation.set(0, tf.rotY, 0)
      _clutterDummy.scale.setScalar(tf.s)
    })
    populateInstanceMatrices(bloomRef.current, blooms, (i) => {
      const bl = blooms[i]
      _clutterDummy.position.set(bl.x, getTerrainHeightAt(s, bl.x, bl.z) + 0.18 * bl.s, bl.z)
      _clutterDummy.rotation.set(0, bl.rotY, 0)
      _clutterDummy.scale.setScalar(bl.s)
    })
    populateInstanceMatrices(mushRef.current, mushrooms, (i) => {
      const m = mushrooms[i]
      _clutterDummy.position.set(m.x, getTerrainHeightAt(s, m.x, m.z), m.z)
      _clutterDummy.rotation.set(m.tilt, i * 1.1, m.tilt * 0.6)
      _clutterDummy.scale.setScalar(m.s)
    })
    populateInstanceMatrices(bushRef.current, bushes, (i) => {
      const b = bushes[i]
      _clutterDummy.position.set(b.x, getTerrainHeightAt(s, b.x, b.z) + 0.42 * b.s, b.z)
      _clutterDummy.rotation.set(0.06, b.rotY, 0.05)
      _clutterDummy.scale.set(b.s * 1.25, b.s * 0.85, b.s * 1.18)
    })
    populateInstanceMatrices(pebbleRef.current, pebbles, (i) => {
      const pb = pebbles[i]
      _clutterDummy.position.set(pb.x, getTerrainHeightAt(s, pb.x, pb.z) + 0.2 * pb.s, pb.z)
      _clutterDummy.rotation.set(0.15, pb.rotY, 0.12)
      _clutterDummy.scale.setScalar(pb.s)
    })
  }, [mapDef.seed, tufts, blooms, mushrooms, bushes, pebbles])

  const bloomColor = BLOOM_COLORS[mapDef.biome]
  const mushColor = MUSH_COLORS[mapDef.biome]

  return (
    <group>
      {tufts.length > 0 ? (
        <instancedMesh
          ref={tuftRef}
          args={[assets.grassClumpGeom, undefined, tufts.length]}
          frustumCulled={false}
          raycast={() => null}
        >
          <meshStandardMaterial
            map={assets.foliageBladeTex}
            color={palette.grassHighlight}
            roughness={0.92}
            metalness={0}
          />
        </instancedMesh>
      ) : null}
      {blooms.length > 0 ? (
        <instancedMesh
          ref={bloomRef}
          args={[assets.flowerBloomGeom, undefined, blooms.length]}
          frustumCulled={false}
          raycast={() => null}
        >
          <meshStandardMaterial
            map={assets.foliageBladeTex}
            color={bloomColor}
            emissive={bloomColor}
            emissiveIntensity={0.35}
            roughness={0.62}
            metalness={0}
          />
        </instancedMesh>
      ) : null}
      {mushrooms.length > 0 ? (
        <instancedMesh
          ref={mushRef}
          args={[assets.mushroomGeom, undefined, mushrooms.length]}
          frustumCulled={false}
          raycast={() => null}
        >
          <meshStandardMaterial
            map={assets.foliageBladeTex}
            color={mushColor}
            emissive={mushColor}
            emissiveIntensity={0.55}
            roughness={0.58}
            metalness={0}
          />
        </instancedMesh>
      ) : null}
      {bushes.length > 0 ? (
        <instancedMesh
          ref={bushRef}
          args={[assets.foliageClusterGeom, bushMat, bushes.length]}
          frustumCulled={false}
          receiveShadow
          raycast={() => null}
        />
      ) : null}
      {pebbles.length > 0 ? (
        <instancedMesh
          ref={pebbleRef}
          args={[assets.boulderGeom, undefined, pebbles.length]}
          frustumCulled={false}
          receiveShadow
          raycast={() => null}
        >
          <meshStandardMaterial
            map={assets.mossStoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.05}
            color={palette.curbColor}
            roughness={0.92}
            metalness={0}
          />
        </instancedMesh>
      ) : null}
    </group>
  )
}
