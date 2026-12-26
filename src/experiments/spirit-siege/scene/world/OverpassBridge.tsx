import { memo } from 'react'
import type { CanvasTexture } from 'three'
import type { BiomePalette } from '../../config/biomes.ts'
import type { HouseMapDef, OverpassDef } from '../../types.ts'
import { GlbModel } from '../assets/glbModels.ts'
import { P } from '../partBuilders.tsx'
import { VolumetricFlame } from './FlameEffects.tsx'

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
      <pointLight
        position={[0, h + 1.4, 0]}
        color="#ffd28a"
        intensity={3.6}
        distance={7.0}
        decay={2.0}
        castShadow={false}
      />
    </group>
  )
}

export const OverpassViaductBridge = memo(OverpassViaductBridgeImpl)
