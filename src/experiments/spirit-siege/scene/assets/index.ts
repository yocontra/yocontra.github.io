import { createEstateGeometries, type EstateGeometries } from './estateGeometries.ts'
import { createGhostGeometries, type GhostGeometries } from './ghostGeometries.ts'
import { createMaterialTextures, type MaterialTextures } from './materials.ts'
import { createPropGeometries, type PropGeometries } from './propGeometries.ts'
import { createSurfaceTextures, type SurfaceTextures } from './textures.ts'
import { createTowerGeometries, type TowerGeometries } from './towerGeometries.ts'

/**
 * Shared Studio-Grade Procedural PBR Texture & Sculpted Geometry Library.
 * Created lazily once and reused across every tower, ghost, bridge, and landmark.
 */
export type SharedModelAssets = SurfaceTextures &
  MaterialTextures &
  TowerGeometries &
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
    ...createTowerGeometries(),
    ...createGhostGeometries(),
    ...createPropGeometries(),
    ...createEstateGeometries(),
  }
  return cachedAssets
}
