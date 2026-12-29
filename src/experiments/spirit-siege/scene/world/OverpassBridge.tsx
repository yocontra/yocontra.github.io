import { memo } from 'react'
import type { CanvasTexture } from 'three'
import type { BiomePalette } from '../../config/biomes.ts'
import type { HouseMapDef, OverpassDef } from '../../types.ts'
import { GlbModel } from '../assets/glbModels.ts'
import { P } from '../partBuilders.tsx'
import { GroundLightPool, VolumetricFlame } from './FlameEffects.tsx'

/** The bridge's two iron lanterns (overpass-bridge-*.glb), on opposite corners of the deck. */
const LANTERNS = [
  [-0.86, 1.32],
  [0.86, -1.32],
] as const

function OverpassViaductBridgeImpl({
  ov,
  biome = 'moonlit',
}: {
  ov: OverpassDef
  cobbleTex?: CanvasTexture
  cobbleBump?: CanvasTexture
  palette?: BiomePalette
  biome?: HouseMapDef['biome']
}) {
  const h = ov.height
  return (
    <group position={[ov.x, 0, ov.z]} rotation={[0, ov.axis === 'ns' ? 0 : P.HPI, 0]}>
      <GlbModel stem={`overpass-bridge-${biome}`} castShadow receiveShadow disableRaycast />
      <VolumetricFlame
        position={[-0.86, h + 0.88, 1.32]}
        scale={0.22}
        palette="gold"
        phase={0.5}
        intensity={0.92}
      />
      <VolumetricFlame
        position={[0.86, h + 0.88, -1.32]}
        scale={0.22}
        palette="gold"
        phase={2.2}
        intensity={0.92}
      />
      {LANTERNS.map(([x, z]) => (
        <GroundLightPool key={x} position={[x * 2.5, 0, z]} scale={1.7} />
      ))}
      {LANTERNS.map(([x, z]) => (
        <pointLight
          key={x}
          position={[x, h + 1.15, z]}
          color="#ffa848"
          intensity={30}
          distance={14}
          decay={1.5}
          castShadow={false}
        />
      ))}
    </group>
  )
}

export const OverpassViaductBridge = memo(OverpassViaductBridgeImpl)
