import { useFrame } from '@react-three/fiber'
import type { RefObject } from 'react'
import { useEffect, useMemo, useRef } from 'react'
import type { BufferGeometry, InstancedMesh, ShaderMaterial } from 'three'
import { Object3D } from 'three'
import type { MatStdProps } from '../../../shared/scene/meshParts.tsx'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import { TILE_SIZE, tileKey } from '../../simulation/paths.ts'
import { getTerrainHeightAt, OUTER_DIORAMA_EXCLUSIONS } from '../../simulation/terrain.ts'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { createVictorianFoliageShaderMaterial } from '../shaders/ShaderMaterials.tsx'

const _d = new Object3D()
interface ClutterItem {
  x: number
  z: number
  s: number
  rotY: number
  tilt?: number
}
interface ClutterLists {
  tufts: ClutterItem[]
  blooms: ClutterItem[]
  mushrooms: ClutterItem[]
  bushes: ClutterItem[]
  pebbles: ClutterItem[]
}

const palMap = (s: string) =>
  Object.fromEntries(s.split(',').map((p) => p.split(':'))) as Record<HouseMapDef['biome'], string>
const BLOOM_COLORS = palMap(
  'autumn:#fb923c,winter:#e0f2fe,crimson:#fda4af,crypt:#ddd6fe,marsh:#fef08a,moonlit:#fef08a',
)
const MUSH_COLORS = palMap(
  'marsh:#34d399,autumn:#f97316,crimson:#f43f5e,crypt:#a855f7,winter:#38bdf8,moonlit:#38bdf8',
)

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

function appendPropClutter(
  tileLayout: MapTileLayout,
  rng: () => number,
  lists: ClutterLists,
): void {
  for (const p of tileLayout.props) {
    const tuftN = p.kind === 'tree' || p.kind === 'rock' ? 5 : 3
    for (let i = 0; i < tuftN; i++) {
      const [ang, rad] = [rng() * Math.PI * 2, 0.56 + rng() * 0.34]
      const [tx, tz] = [p.x + Math.cos(ang) * rad, p.z + Math.sin(ang) * rad]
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
      const [mCount, baseAng] = [2 + Math.floor(rng() * 3), rng() * Math.PI * 2]
      for (let m = 0; m < mCount; m++) {
        const [a, r] = [baseAng + (m - 1) * 0.38, 0.56 + rng() * 0.24]
        const [mx, mz] = [p.x + Math.cos(a) * r, p.z + Math.sin(a) * r]
        if (isClutterSpotClear(tileLayout, mx, mz, 0.16)) {
          lists.mushrooms.push({
            x: mx,
            z: mz,
            s: 0.72 + rng() * 0.55,
            rotY: 0,
            tilt: (rng() - 0.5) * 0.22,
          })
        }
      }
      const [px, pz] = [p.x + (rng() - 0.5) * 0.9, p.z + (rng() - 0.5) * 0.9]
      if (isClutterSpotClear(tileLayout, px, pz, 0.24)) {
        lists.pebbles.push({ x: px, z: pz, s: 0.24 + rng() * 0.2, rotY: rng() * Math.PI })
      }
    }
  }
}

function appendOuterBushes(
  tileLayout: MapTileLayout,
  rng: () => number,
  lists: ClutterLists,
): void {
  let tries = 0
  while (lists.bushes.length < 40 && tries < 520) {
    tries++
    const [ang, rad] = [rng() * Math.PI * 2, 15.2 + rng() * 11.5]
    const [x, z] = [Math.cos(ang) * rad * 1.4, Math.sin(ang) * rad * 0.94]
    if ((Math.abs(x) < 19.6 && Math.abs(z) < 13.4) || !isClutterSpotClear(tileLayout, x, z, 1.15)) {
      continue
    }
    lists.bushes.push({ x, z, s: 0.72 + rng() * 0.7, rotY: rng() * Math.PI })
    if (rng() > 0.62) {
      const [px, pz] = [x + (rng() - 0.5) * 1.8, z + (rng() - 0.5) * 1.8]
      if (isClutterSpotClear(tileLayout, px, pz, 0.45)) {
        lists.pebbles.push({ x: px, z: pz, s: 0.3 + rng() * 0.32, rotY: rng() * Math.PI })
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
    const [x, z] =
      side < 2
        ? [(rng() - 0.5) * 35, side === 0 ? -12.1 - rng() * 0.8 : 11.9 + rng() * 0.9]
        : [side === 2 ? -18.5 - rng() * 0.9 : 18.5 + rng() * 0.9, (rng() - 0.5) * 22]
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
  appendOuterBushes(tileLayout, rng, lists)
}

function populateInstanceMatrices(
  mesh: InstancedMesh | null,
  items: ClutterItem[],
  placeFn: (item: ClutterItem, idx: number) => void,
): void {
  if (!mesh) {
    return
  }
  for (let i = 0; i < items.length; i++) {
    placeFn(items[i], i)
    _d.updateMatrix()
    mesh.setMatrixAt(i, _d.matrix)
  }
  mesh.instanceMatrix.needsUpdate = true
}

const setD = (
  p: [number, number, number],
  r: [number, number, number],
  sc: [number, number, number],
) => {
  _d.position.set(...p)
  _d.rotation.set(...r)
  _d.scale.set(...sc)
}

function syncClutterInstances(
  s: number,
  lists: ClutterLists,
  [tuft, bloom, mush, bush, pebble]: readonly (InstancedMesh | null)[],
) {
  const y = (x: number, z: number) => getTerrainHeightAt(s, x, z)
  populateInstanceMatrices(tuft, lists.tufts, (c) =>
    setD([c.x, y(c.x, c.z), c.z], [0, c.rotY, 0], [c.s, c.s, c.s]),
  )
  populateInstanceMatrices(bloom, lists.blooms, (c) =>
    setD([c.x, y(c.x, c.z) + 0.18 * c.s, c.z], [0, c.rotY, 0], [c.s, c.s, c.s]),
  )
  populateInstanceMatrices(mush, lists.mushrooms, (c, i) =>
    setD([c.x, y(c.x, c.z), c.z], [c.tilt ?? 0, i * 1.1, (c.tilt ?? 0) * 0.6], [c.s, c.s, c.s]),
  )
  populateInstanceMatrices(bush, lists.bushes, (c) =>
    setD(
      [c.x, y(c.x, c.z) + 0.42 * c.s, c.z],
      [0.06, c.rotY, 0.05],
      [c.s * 1.25, c.s * 0.85, c.s * 1.18],
    ),
  )
  populateInstanceMatrices(pebble, lists.pebbles, (c) =>
    setD([c.x, y(c.x, c.z) + 0.2 * c.s, c.z], [0.15, c.rotY, 0.12], [c.s, c.s, c.s]),
  )
}

export function BotanicalMicroClutter({
  mapDef,
  tileLayout,
  palette,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
  palette: BiomePalette
}) {
  const assets = getSharedModelAssets()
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

  const lists = useMemo(() => {
    const rng = mulberry32(mapDef.seed * 71 + 29)
    const out: ClutterLists = { tufts: [], blooms: [], mushrooms: [], bushes: [], pebbles: [] }
    appendPropClutter(tileLayout, rng, out)
    appendPerimeterAndOuterClutter(tileLayout, rng, out)
    return out
  }, [mapDef.seed, tileLayout])
  const { tufts, blooms, mushrooms, bushes, pebbles } = lists

  useEffect(() => {
    syncClutterInstances(mapDef.seed, lists, [
      tuftRef.current,
      bloomRef.current,
      mushRef.current,
      bushRef.current,
      pebbleRef.current,
    ])
  }, [mapDef.seed, lists])

  const [bloomCol, mushCol] = [BLOOM_COLORS[mapDef.biome], MUSH_COLORS[mapDef.biome]]
  const leafStd = (
    color: string,
    emissive: string,
    ei: number,
    roughness: number,
  ): MatStdProps => ({
    map: assets.foliageBladeTex,
    color,
    emissive,
    emissiveIntensity: ei,
    roughness,
    metalness: 0,
  })
  const inst = (
    key: string,
    ref: RefObject<InstancedMesh | null>,
    args: [BufferGeometry, ShaderMaterial | undefined, number],
    opts: { recv?: boolean; std?: MatStdProps },
  ) =>
    args[2] > 0 ? (
      <instancedMesh
        key={key}
        ref={ref}
        args={args}
        frustumCulled={false}
        receiveShadow={Boolean(opts.recv)}
        raycast={() => null}
      >
        {opts.std ? <meshStandardMaterial {...opts.std} /> : null}
      </instancedMesh>
    ) : null
  return (
    <group>
      {inst('tuft', tuftRef, [assets.grassClumpGeom, undefined, tufts.length], {
        std: {
          map: assets.foliageBladeTex,
          color: palette.grassHighlight,
          roughness: 0.92,
          metalness: 0,
        },
      })}
      {inst('bloom', bloomRef, [assets.flowerBloomGeom, undefined, blooms.length], {
        std: leafStd(bloomCol, bloomCol, 0.35, 0.62),
      })}
      {inst('mush', mushRef, [assets.mushroomGeom, undefined, mushrooms.length], {
        std: leafStd(mushCol, mushCol, 0.55, 0.58),
      })}
      {inst('bush', bushRef, [assets.foliageClusterGeom, bushMat, bushes.length], { recv: true })}
      {inst('pebble', pebbleRef, [assets.boulderGeom, undefined, pebbles.length], {
        recv: true,
        std: {
          map: assets.mossStoneTex,
          bumpMap: assets.stoneBump,
          bumpScale: 0.05,
          color: palette.curbColor,
          roughness: 0.92,
          metalness: 0,
        },
      })}
    </group>
  )
}
