import { memo } from 'react'
import type { CanvasTexture } from 'three'
import type { BiomePalette } from '../../config/biomes.ts'
import type { HouseMapDef, OverpassDef } from '../../types.ts'
import { GlbModel } from '../assets/glbModels.ts'
import { P } from '../partBuilders.tsx'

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
      <pointLight
        position={[0, h + 1.4, 0]}
        color="#ffd28a"
        intensity={12}
        distance={9}
        decay={1.5}
        castShadow={false}
      />
    </group>
  )
}

export const OverpassViaductBridge = memo(OverpassViaductBridgeImpl)
