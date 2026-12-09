import { memo } from 'react'
import { BIOME_PALETTES } from '../../config/biomes.ts'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { BotanicalMicroClutter } from './BotanicalClutter.tsx'
import { FenceWroughtIronSwags, GrandOuterDioramaLandmarks } from './OuterDiorama.tsx'
import { DistantSkyAndMoonbeams } from './SkyAndMoonbeams.tsx'
import { WaterEdgeStorytelling } from './WaterEdgeDetails.tsx'
import { CirclingNightBats, EstateBenchesAndMoths, PerchedRavens } from './WildlifeAndClutter.tsx'

/** Master Mid-Poly Environmental Storytelling Layer. */
function EstateStorytellingDetailsImpl({
  mapDef,
  tileLayout,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
}) {
  const palette = BIOME_PALETTES[mapDef.biome]
  return (
    <group>
      <CirclingNightBats center={mapDef.housePos} />
      <PerchedRavens seed={mapDef.seed} />
      <FenceWroughtIronSwags />
      <GrandOuterDioramaLandmarks seed={mapDef.seed} biome={mapDef.biome} palette={palette} />
      <BotanicalMicroClutter mapDef={mapDef} tileLayout={tileLayout} palette={palette} />
      <WaterEdgeStorytelling mapDef={mapDef} tileLayout={tileLayout} />
      <EstateBenchesAndMoths tileLayout={tileLayout} />
      <DistantSkyAndMoonbeams seed={mapDef.seed} housePos={mapDef.housePos} palette={palette} />
    </group>
  )
}

export const EstateStorytellingDetails = memo(EstateStorytellingDetailsImpl)
