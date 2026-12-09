import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { Group, InstancedMesh, Mesh, MeshBasicMaterial } from 'three'
import { CanvasTexture, DoubleSide, Object3D } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import { getTerrainHeightAt } from '../../simulation/terrain.ts'
import { getSharedModelAssets } from '../assets/index.ts'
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

function createCloudTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const ctx = c.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128)
    const puffs = [
      [70, 68, 50],
      [118, 56, 62],
      [170, 66, 52],
      [135, 76, 44],
    ]
    for (const [px, py, r] of puffs) {
      const g = ctx.createRadialGradient(px, py, 6, px, py, r)
      g.addColorStop(0, 'rgba(220, 236, 255, 0.36)')
      g.addColorStop(0.55, 'rgba(180, 208, 248, 0.16)')
      g.addColorStop(1, 'rgba(180, 208, 248, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(px, py, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  return new CanvasTexture(c)
}

interface HorizonTreeSeed {
  x: number
  z: number
  sx: number
  sy: number
  rotY: number
}

function syncHorizonTrees(opts: {
  seed: number
  horizonTrees: HorizonTreeSeed[]
  trunks: InstancedMesh | null
  t1: InstancedMesh | null
  t2: InstancedMesh | null
  t3: InstancedMesh | null
}): void {
  const { seed, horizonTrees, trunks, t1, t2, t3 } = opts
  for (let i = 0; i < horizonTrees.length; i++) {
    const ht = horizonTrees[i]
    const gy = getTerrainHeightAt(seed, ht.x, ht.z)
    if (trunks) {
      _skyDummy.position.set(ht.x, gy - 0.15, ht.z)
      _skyDummy.rotation.set(0, ht.rotY, 0)
      _skyDummy.scale.set(ht.sx * 0.85, ht.sy * 0.62, ht.sx * 0.85)
      _skyDummy.updateMatrix()
      trunks.setMatrixAt(i, _skyDummy.matrix)
    }
    if (t1) {
      _skyDummy.position.set(ht.x, gy + ht.sy * 0.65, ht.z)
      _skyDummy.rotation.set(0, ht.rotY, 0)
      _skyDummy.scale.set(ht.sx * 1.12, ht.sy * 0.66, ht.sx * 1.12)
      _skyDummy.updateMatrix()
      t1.setMatrixAt(i, _skyDummy.matrix)
    }
    if (t2) {
      _skyDummy.position.set(ht.x, gy + ht.sy * 1.28, ht.z)
      _skyDummy.rotation.set(0, ht.rotY + 0.72, 0)
      _skyDummy.scale.set(ht.sx * 0.86, ht.sy * 0.62, ht.sx * 0.86)
      _skyDummy.updateMatrix()
      t2.setMatrixAt(i, _skyDummy.matrix)
    }
    if (t3) {
      _skyDummy.position.set(ht.x, gy + ht.sy * 1.85, ht.z)
      _skyDummy.rotation.set(0, ht.rotY + 1.44, 0)
      _skyDummy.scale.set(ht.sx * 0.56, ht.sy * 0.55, ht.sx * 0.56)
      _skyDummy.updateMatrix()
      t3.setMatrixAt(i, _skyDummy.matrix)
    }
  }
  if (trunks) {
    trunks.instanceMatrix.needsUpdate = true
  }
  if (t1) {
    t1.instanceMatrix.needsUpdate = true
  }
  if (t2) {
    t2.instanceMatrix.needsUpdate = true
  }
  if (t3) {
    t3.instanceMatrix.needsUpdate = true
  }
}

/** Detailed Victorian Gothic 360° Horizon Panorama & Volumetric Moonbeams. */
export function DistantSkyAndMoonbeams({
  seed,
  housePos,
  palette,
}: {
  seed: number
  housePos: [number, number, number]
  palette: BiomePalette
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const cloudGroupRef = useRef<Group>(null)
  const farMillRef = useRef<Group>(null)
  const shootingStarRef = useRef<Mesh>(null)
  const horizonTier1Ref = useRef<InstancedMesh>(null)
  const horizonTier2Ref = useRef<InstancedMesh>(null)
  const horizonTier3Ref = useRef<InstancedMesh>(null)
  const horizonTrunksRef = useRef<InstancedMesh>(null)

  const moonbeamMat = useMemo(
    () => createMoonbeamShaderMaterial(palette.moonColor),
    [palette.moonColor],
  )
  const horizonFoliageMat = useMemo(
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
      const ang = (i / 26) * Math.PI * 2 + (rng() - 0.5) * 0.14
      const rad = 31 + rng() * 6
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
    syncHorizonTrees({
      seed,
      horizonTrees,
      trunks: horizonTrunksRef.current,
      t1: horizonTier1Ref.current,
      t2: horizonTier2Ref.current,
      t3: horizonTier3Ref.current,
    })
  }, [seed, horizonTrees])

  const cloudTex = useMemo(() => createCloudTexture(), [])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    moonbeamMat.uniforms.uTime.value = t
    horizonFoliageMat.uniforms.uTime.value = t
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
        const mat = shootingStarRef.current.material as MeshBasicMaterial
        mat.opacity = Math.sin(u * Math.PI) * 0.9
      } else {
        shootingStarRef.current.visible = false
      }
    }
  })

  const clouds: {
    id: string
    pos: [number, number, number]
    rotY: number
    scale: [number, number, number]
  }[] = [
    { id: 'c0', pos: [-26, 2, -30], rotY: 0.4, scale: [18, 8, 1] },
    { id: 'c1', pos: [14, 4, -36], rotY: -0.25, scale: [22, 9, 1] },
    { id: 'c2', pos: [34, 1, -14], rotY: -1.1, scale: [16, 7, 1] },
    { id: 'c3', pos: [-34, 3, -6], rotY: 1.2, scale: [18, 8, 1] },
    { id: 'c4', pos: [2, 3, -40], rotY: 0.1, scale: [20, 8, 1] },
  ]
  const moonbeamPositions: [number, number, number][] = [
    [housePos[0] - 2, 7.5, housePos[2] - 1.5],
    [-3.5, 7.0, -2.5],
  ]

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
        {clouds.map((cl) => (
          <mesh
            key={cl.id}
            position={cl.pos}
            rotation={[0, cl.rotY, 0]}
            scale={cl.scale}
            raycast={() => null}
          >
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
        ref={horizonTrunksRef}
        args={[assets.treeTrunkGeom, undefined, horizonTrees.length]}
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial map={assets.barkTex} roughness={0.94} />
      </instancedMesh>
      <instancedMesh
        ref={horizonTier1Ref}
        args={[assets.pineCrownGeom, horizonFoliageMat, horizonTrees.length]}
        frustumCulled={false}
        raycast={() => null}
      />
      <instancedMesh
        ref={horizonTier2Ref}
        args={[assets.pineCrownGeom, horizonFoliageMat, horizonTrees.length]}
        frustumCulled={false}
        raycast={() => null}
      />
      <instancedMesh
        ref={horizonTier3Ref}
        args={[assets.pineCrownGeom, horizonFoliageMat, horizonTrees.length]}
        frustumCulled={false}
        raycast={() => null}
      />

      <GothicCathedralLandmark y={getTerrainHeightAt(seed, -25, -34)} />
      <HilltopWindmillLandmark y={getTerrainHeightAt(seed, 26, -32)} farMillRef={farMillRef} />
      <ClocktowerKeepLandmark y={getTerrainHeightAt(seed, -35, -14)} />

      {moonbeamPositions.map((bp) => (
        <mesh
          key={`mb-${bp[0]}-${bp[2]}`}
          position={bp}
          rotation={[0.25, 0.35, -0.32]}
          material={moonbeamMat}
          raycast={() => null}
        >
          <cylinderGeometry args={[1.1, 4.1, 18, 20, 1, true]} />
        </mesh>
      ))}
    </group>
  )
}
