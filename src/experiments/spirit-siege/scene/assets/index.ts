import { createEstateGeometries, type EstateGeometries } from './estateGeometries.ts'
import { createGhostGeometries, type GhostGeometries } from './ghostGeometries.ts'
import { createMaterialTextures, type MaterialTextures } from './materials.ts'
import { createPropGeometries, type PropGeometries } from './propGeometries.ts'
import { createSurfaceTextures, type SurfaceTextures } from './textures.ts'

export type SharedModelAssets = SurfaceTextures &
  MaterialTextures &
  GhostGeometries &
  PropGeometries &
  EstateGeometries

let cachedAssets: SharedModelAssets | null = null

export function getSharedModelAssets(): SharedModelAssets {
  if (cachedAssets) {
    return cachedAssets
  }
  cachedAssets = {
    ...createSurfaceTextures(),
    ...createMaterialTextures(),
    ...createGhostGeometries(),
    ...createPropGeometries(),
    ...createEstateGeometries(),
  }
  return cachedAssets
}
