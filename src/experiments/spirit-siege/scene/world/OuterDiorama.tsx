import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import type { BiomePalette } from '../../config/biomes.ts'
import { getTerrainHeightAt } from '../../simulation/terrain.ts'
import type { HouseMapDef } from '../../types.ts'
import { GlbModel } from '../assets/glbModels.ts'
import { P } from '../partBuilders.tsx'
import { GroundLightPool, VolumetricFlame } from './FlameEffects.tsx'

export function FenceWroughtIronSwags() {
  return null
}

export function GrandOuterDioramaLandmarks({
  seed,
  biome,
}: {
  seed: number
  biome: HouseMapDef['biome']
  palette?: BiomePalette
}) {
  const signpostLanternRef = useRef<Group>(null)
  const wellBucketRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (signpostLanternRef.current) {
      signpostLanternRef.current.rotation.z = Math.sin(t * 2.1) * 0.14
    }
    if (wellBucketRef.current) {
      wellBucketRef.current.rotation.z = Math.sin(t * 1.4 + 0.8) * 0.08
    }
  })

  return (
    <group>
      <group
        position={[14.8, getTerrainHeightAt(seed, 14.8, 14.2), 14.2]}
        rotation={[0, -Math.PI * 0.56, 0]}
      >
        <P.Sh r={2.55} y={0.03} op={0.44} segs={24} />
        <GlbModel stem="coach-prop" castShadow receiveShadow disableRaycast />
      </group>
      <group
        position={[-14.6, getTerrainHeightAt(seed, -14.6, -14.2), -14.2]}
        rotation={[0, 0.42, 0]}
      >
        <P.Sh r={1.68} y={0.03} op={0.42} segs={22} />
        <GlbModel stem={`well-${biome}`} castShadow receiveShadow disableRaycast />
        <group ref={wellBucketRef} position={[0, 1.66, 0]}>
          <GlbModel stem="well-bucket" castShadow receiveShadow disableRaycast />
        </group>
      </group>
      <group
        position={[14.8, getTerrainHeightAt(seed, 14.8, -14.8), -14.8]}
        rotation={[0, -0.4, 0]}
      >
        <P.Sh r={2.3} y={0.03} segs={22} />
        <GlbModel stem={`shed-${biome}`} castShadow receiveShadow disableRaycast />
      </group>
      <group
        position={[-20.2, getTerrainHeightAt(seed, -20.2, -2.5), -2.5]}
        rotation={[0, P.HPI, 0]}
      >
        <GlbModel stem="ruin-arch" castShadow receiveShadow disableRaycast />
        <VolumetricFlame
          position={[0, 0.58, 0]}
          width={0.95}
          height={1.45}
          palette="warm"
          phase={1.1}
          intensity={1.18}
        />
        <GroundLightPool position={[0, 0, 0]} scale={1.25} />
        <pointLight
          position={[0, 1.35, 0]}
          color="#ff9a3c"
          intensity={30}
          distance={14}
          decay={1.6}
          castShadow={false}
        />
      </group>
      <group position={[20.8, getTerrainHeightAt(seed, 20.8, 1.5), 1.5]}>
        <P.Sh r={2.45} y={0.03} op={0.38} segs={24} />
        <GlbModel stem={`gazebo-${biome}`} castShadow receiveShadow disableRaycast />
        <pointLight
          position={[0, 1.7, 0]}
          color="#ffa54a"
          intensity={26}
          distance={12}
          decay={1.6}
          castShadow={false}
        />
      </group>
      <group
        position={[-15.2, getTerrainHeightAt(seed, -15.2, 13.4), 13.4]}
        rotation={[0, Math.PI * 0.42, 0]}
      >
        <GlbModel stem="scarecrow-prop" castShadow receiveShadow disableRaycast />
      </group>
      <group position={[-19.2, getTerrainHeightAt(seed, -19.2, 6.8), 6.8]} rotation={[0, 0.35, 0]}>
        <GlbModel stem="signpost-prop" castShadow receiveShadow disableRaycast />
        <group ref={signpostLanternRef} position={[0.78, 1.96, 0]}>
          <GlbModel
            stem="signpost-lantern"
            castShadow={false}
            receiveShadow={false}
            disableRaycast
          />
        </group>
      </group>
    </group>
  )
}
