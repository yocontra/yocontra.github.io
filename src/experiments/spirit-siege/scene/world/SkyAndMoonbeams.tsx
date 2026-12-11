import { useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import type { Group, InstancedMesh, Mesh, MeshBasicMaterial } from 'three'
import { DoubleSide, Object3D } from 'three'
import { createCanvasTexture } from '../../../shared/scene/meshParts.tsx'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import { getTerrainHeightAt } from '../../simulation/terrain.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { radGrad } from '../assets/textures.ts'
import {
  createMoonbeamShaderMaterial,
  createVictorianFoliageShaderMaterial,
} from '../shaders/ShaderMaterials.tsx'
import {
  ClocktowerKeepLandmark,
  GothicCathedralLandmark,
  HilltopWindmillLandmark,
} from './HorizonLandmarks.tsx'

const _skyDummy = new Object3D()

function createCloudTexture() {
  return createCanvasTexture(
    256,
    128,
    (ctx) => {
      ctx.clearRect(0, 0, 256, 128)
      for (const [px, py, r] of [
        [70, 68, 50],
        [118, 56, 62],
        [170, 66, 52],
        [135, 76, 44],
      ]) {
        radGrad(
          ctx,
          [px, py, 6, r, r],
          '0:rgba(220, 236, 255, 0.36)|0.55:rgba(180, 208, 248, 0.16)|1:rgba(180, 208, 248, 0)',
        )
      }
    },
    { srgb: false },
  )
}

const CLOUDS = [
  ['c0', [-26, 2, -30], 0.4, [18, 8, 1]],
  ['c1', [14, 4, -36], -0.25, [22, 9, 1]],
  ['c2', [34, 1, -14], -1.1, [16, 7, 1]],
  ['c3', [-34, 3, -6], 1.2, [18, 8, 1]],
  ['c4', [2, 3, -40], 0.1, [20, 8, 1]],
] as const

function setTierMatrix(
  mesh: InstancedMesh | null,
  idx: number,
  rotY: number,
  xform: readonly [number, number, number, number, number, number],
) {
  if (!mesh) {
    return
  }
  _skyDummy.position.set(xform[0], xform[1], xform[2])
  _skyDummy.rotation.set(0, rotY, 0)
  _skyDummy.scale.set(xform[3], xform[4], xform[5])
  _skyDummy.updateMatrix()
  mesh.setMatrixAt(idx, _skyDummy.matrix)
}

function syncHorizonTrees(
  seed: number,
  horizonTrees: { x: number; z: number; sx: number; sy: number; rotY: number }[],
  meshes: (InstancedMesh | null)[],
): void {
  const tiers: readonly [number, number, number, number][] = [
    [-0.15, 0.85, 0.62, 0],
    [0.65, 1.12, 0.66, 0],
    [1.28, 0.86, 0.62, 0.72],
    [1.85, 0.56, 0.55, 1.44],
  ]
  for (let i = 0; i < horizonTrees.length; i++) {
    const ht = horizonTrees[i]
    const gy = getTerrainHeightAt(seed, ht.x, ht.z)
    for (let ti = 0; ti < tiers.length; ti++) {
      const [yK, sxK, syK, rOff] = tiers[ti]
      setTierMatrix(meshes[ti] ?? null, i, ht.rotY + rOff, [
        ht.x,
        gy + (ti === 0 ? yK : ht.sy * yK),
        ht.z,
        ht.sx * sxK,
        ht.sy * syK,
        ht.sx * sxK,
      ])
    }
  }
  for (const m of meshes) {
    if (m) {
      m.instanceMatrix.needsUpdate = true
    }
  }
}

export function DistantSkyAndMoonbeams({
  seed,
  housePos,
  palette,
}: {
  seed: number
  housePos: [number, number, number]
  palette: BiomePalette
}) {
  const assets = getSharedModelAssets()
  const cloudGroupRef = useRef<Group>(null)
  const farMillRef = useRef<Group>(null)
  const shootingStarRef = useRef<Mesh>(null)
  const t0Ref = useRef<InstancedMesh>(null)
  const t1Ref = useRef<InstancedMesh>(null)
  const t2Ref = useRef<InstancedMesh>(null)
  const t3Ref = useRef<InstancedMesh>(null)
  const moonbeamMat = useMemo(
    () => createMoonbeamShaderMaterial(palette.moonColor),
    [palette.moonColor],
  )
  const foliageMat = useMemo(
    () =>
      createVictorianFoliageShaderMaterial({
        baseHex: palette.treePalette[0],
        rimHex: palette.moonHalo,
        fogHex: palette.fogColor,
        fogNear: 42,
        fogFar: 92,
        leafTex: assets.pineNeedleTex,
      }),
    [palette.treePalette, palette.moonHalo, palette.fogColor, assets.pineNeedleTex],
  )
  const horizonTrees = useMemo(() => {
    const rng = mulberry32(3141)
    return Array.from({ length: 26 }, (_, i) => {
      const [ang, rad] = [(i / 26) * Math.PI * 2 + (rng() - 0.5) * 0.14, 31 + rng() * 6]
      return {
        x: Math.cos(ang) * rad * 1.15,
        z: Math.sin(ang) * rad * 0.92,
        sx: 1.55 + rng() * 0.9,
        sy: 2.3 + rng() * 1.6,
        rotY: rng() * Math.PI * 2,
      }
    })
  }, [])

  useEffect(() => {
    syncHorizonTrees(seed, horizonTrees, [
      t0Ref.current,
      t1Ref.current,
      t2Ref.current,
      t3Ref.current,
    ])
  }, [seed, horizonTrees])

  const cloudTex = useMemo(() => createCloudTexture(), [])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    moonbeamMat.uniforms.uTime.value = t
    foliageMat.uniforms.uTime.value = t
    if (cloudGroupRef.current) {
      cloudGroupRef.current.rotation.y += delta * 0.012
    }
    if (farMillRef.current) {
      farMillRef.current.rotation.z = -t * 0.45
    }
    if (shootingStarRef.current) {
      const cycle = t % 11
      if (cycle < 1.05) {
        shootingStarRef.current.visible = true
        const u = cycle / 1.05
        shootingStarRef.current.position.set(-28 + u * 44, 34 - u * 11, -48)
        ;(shootingStarRef.current.material as MeshBasicMaterial).opacity =
          Math.sin(u * Math.PI) * 0.9
      } else {
        shootingStarRef.current.visible = false
      }
    }
  })

  return (
    <group>
      <mesh
        ref={shootingStarRef}
        position={[0, 30, -48]}
        rotation={[0, 0, -0.25]}
        visible={false}
        raycast={() => null}
      >
        <boxGeometry args={[4.2, 0.14, 0.14]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.85} fog={false} />
      </mesh>
      <group ref={cloudGroupRef} position={[0, 20, 0]}>
        {CLOUDS.map(([id, pos, rotY, scale]) => (
          <mesh key={id} position={pos} rotation={[0, rotY, 0]} scale={scale} raycast={() => null}>
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
              map={cloudTex}
              color={palette.moonHalo}
              transparent
              opacity={0.46}
              fog={false}
              depthWrite={false}
              side={DoubleSide}
            />
          </mesh>
        ))}
      </group>
      <instancedMesh
        ref={t0Ref}
        args={[assets.treeTrunkGeom, undefined, horizonTrees.length]}
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial map={assets.barkTex} roughness={0.94} />
      </instancedMesh>
      {(
        [
          ['t1', t1Ref],
          ['t2', t2Ref],
          ['t3', t3Ref],
        ] as [string, RefObject<InstancedMesh | null>][]
      ).map(([id, ref]) => (
        <instancedMesh
          key={id}
          ref={ref}
          args={[assets.pineCrownGeom, foliageMat, horizonTrees.length]}
          frustumCulled={false}
          raycast={() => null}
        />
      ))}
      <GothicCathedralLandmark y={getTerrainHeightAt(seed, -25, -34)} />
      <HilltopWindmillLandmark y={getTerrainHeightAt(seed, 26, -32)} farMillRef={farMillRef} />
      <ClocktowerKeepLandmark y={getTerrainHeightAt(seed, -35, -14)} />
      {[[housePos[0] - 2, 7.5, housePos[2] - 1.5] as const, [-3.5, 7.0, -2.5] as const].map(
        (bp) => (
          <mesh
            key={`mb-${bp[0]}-${bp[2]}`}
            position={bp}
            rotation={[0.25, 0.35, -0.32]}
            material={moonbeamMat}
            raycast={() => null}
          >
            <cylinderGeometry args={[1.1, 4.1, 18, 20, 1, true]} />
          </mesh>
        ),
      )}
    </group>
  )
}
