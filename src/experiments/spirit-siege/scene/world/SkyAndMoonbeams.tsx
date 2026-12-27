import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group, Mesh, MeshBasicMaterial } from 'three'
import { DoubleSide } from 'three'
import { createCanvasTexture } from '../../../shared/scene/meshParts.tsx'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import { getTerrainHeightAt } from '../../simulation/terrain.ts'
import { type GlbInstance, InstancedGlb } from '../assets/glbModels.ts'
import { radGrad } from '../assets/textures.ts'
import { createMoonbeamShaderMaterial } from '../shaders/ShaderMaterials.tsx'
import {
  ClocktowerKeepLandmark,
  GothicCathedralLandmark,
  HilltopWindmillLandmark,
} from './HorizonLandmarks.tsx'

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

const HORIZON_PINE_COUNT = 26

/** The far ring of pines, grouped by model. The app places the same trees (seed 3141). */
function buildHorizonPines(seed: number, biome: string): [string, GlbInstance[]][] {
  const rng = mulberry32(3141)
  const byStem = new Map<string, GlbInstance[]>()
  for (let i = 0; i < HORIZON_PINE_COUNT; i++) {
    const angle = (i / HORIZON_PINE_COUNT) * Math.PI * 2 + (rng() - 0.5) * 0.14
    const radius = 31 + rng() * 6
    const x = Math.cos(angle) * radius * 1.15
    const z = Math.sin(angle) * radius * 0.92
    const width = 1.55 + rng() * 0.9
    const height = (2.3 + rng() * 1.6) * 0.55
    const stem = `tree-pine-${biome}-${i % 4}`
    const instances = byStem.get(stem) ?? []
    instances.push({
      pos: [x, getTerrainHeightAt(seed, x, z), z],
      rot: [0, rng() * Math.PI * 2, 0],
      scale: [width, height, width],
    })
    byStem.set(stem, instances)
  }
  return [...byStem]
}

export function DistantSkyAndMoonbeams({
  seed,
  housePos,
  palette,
  showMoonbeams,
}: {
  seed: number
  housePos: [number, number, number]
  palette: BiomePalette
  showMoonbeams: boolean
}) {
  const cloudGroupRef = useRef<Group>(null)
  const farMillRef = useRef<Group>(null)
  const shootingStarRef = useRef<Mesh>(null)
  const moonbeamMat = useMemo(
    () => createMoonbeamShaderMaterial(palette.moonColor),
    [palette.moonColor],
  )
  const horizonPines = useMemo(() => buildHorizonPines(seed, palette.id), [seed, palette.id])

  const cloudTex = useMemo(() => createCloudTexture(), [])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    moonbeamMat.uniforms.uTime.value = t
    moonbeamMat.visible = showMoonbeams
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
      {horizonPines.map(([stem, instances]) => (
        <InstancedGlb key={stem} stem={stem} instances={instances} receiveShadow={false} />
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
