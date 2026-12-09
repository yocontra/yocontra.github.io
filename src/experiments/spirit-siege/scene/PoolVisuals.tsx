import { memo, useEffect, useMemo } from 'react'
import { DoubleSide } from 'three'
import {
  MAX_BEAMS,
  MAX_PARTICLES,
  MAX_POOLS,
  MAX_PROJECTILES,
  MAX_RINGS,
} from '../simulation/types.ts'
import { getSharedModelAssets } from './assets/index.ts'
import { initParticleInstancedMesh } from './poolSync.ts'
import type { PoolVisualRefs } from './sceneTypes.ts'

interface PoolSlot {
  index: number
  key: string
}

const PROJECTILE_SLOTS: PoolSlot[] = Array.from({ length: MAX_PROJECTILES }, (_, index) => ({
  index,
  key: `prj-${index}`,
}))
const POOL_SLOTS: PoolSlot[] = Array.from({ length: MAX_POOLS }, (_, index) => ({
  index,
  key: `pl-${index}`,
}))
const BEAM_SLOTS: PoolSlot[] = Array.from({ length: MAX_BEAMS }, (_, index) => ({
  index,
  key: `bm-${index}`,
}))
const RING_SLOTS: PoolSlot[] = Array.from({ length: MAX_RINGS }, (_, index) => ({
  index,
  key: `rg-${index}`,
}))

function PoolVisualsImpl({ refs }: { refs: PoolVisualRefs }) {
  const { impactBurstTex, acidPoolTex } = useMemo(() => getSharedModelAssets(), [])

  useEffect(() => {
    initParticleInstancedMesh(refs.particleMeshRef.current)
  }, [refs.particleMeshRef])

  return (
    <group>
      {/* Bespoke Pooled 3D Spirit-Spear & Flask Projectiles */}
      {PROJECTILE_SLOTS.map((slot) => (
        <group
          key={slot.key}
          ref={(el) => {
            refs.projGroupRefs.current[slot.index] = el
          }}
          visible={false}
        >
          <mesh scale={[0.55, 1.35, 0.55]} raycast={() => null}>
            <octahedronGeometry args={[0.85, 0]} />
            <meshBasicMaterial
              ref={(el) => {
                refs.projCoreMatRefs.current[slot.index] = el
              }}
              color="#fef9c3"
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.72, 0.16, 6, 12]} />
            <meshBasicMaterial
              ref={(el) => {
                refs.projShellMatRefs.current[slot.index] = el
              }}
              color="#fb923c"
              transparent
              opacity={0.82}
            />
          </mesh>
          <mesh position={[0, -1.5, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
            <coneGeometry args={[0.48, 2.5, 6]} />
            <meshBasicMaterial
              ref={(el) => {
                refs.projTailMatRefs.current[slot.index] = el
              }}
              color="#fb923c"
              transparent
              opacity={0.55}
            />
          </mesh>
        </group>
      ))}

      {/* Pooled Lingering Bubbling Alchemist Acid Puddles on the Track */}
      {POOL_SLOTS.map((slot) => (
        <mesh
          key={slot.key}
          ref={(el) => {
            refs.poolMeshRefs.current[slot.index] = el
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          raycast={() => null}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={acidPoolTex}
            color="#34d399"
            transparent
            opacity={0.82}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ))}

      {/* Pooled Instanced Burst & Trail Particles */}
      <instancedMesh
        ref={refs.particleMeshRef}
        args={[undefined, undefined, MAX_PARTICLES]}
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>

      {/* Pooled Lightning Beams */}
      {BEAM_SLOTS.map((slot) => (
        <mesh
          key={slot.key}
          ref={(el) => {
            refs.beamMeshRefs.current[slot.index] = el
          }}
          visible={false}
        >
          <cylinderGeometry args={[0.08, 0.08, 1, 6]} />
          <meshBasicMaterial color="#c084fc" transparent opacity={0.9} />
        </mesh>
      ))}

      {/* Pooled Hand-Painted Arcane Starburst Impact Decals */}
      {RING_SLOTS.map((slot) => (
        <mesh
          key={slot.key}
          ref={(el) => {
            refs.ringMeshRefs.current[slot.index] = el
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          raycast={() => null}
        >
          <planeGeometry args={[2.1, 2.1]} />
          <meshBasicMaterial
            map={impactBurstTex}
            color="#fde047"
            transparent
            opacity={0.9}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ))}
    </group>
  )
}

export const PoolVisuals = memo(PoolVisualsImpl)
