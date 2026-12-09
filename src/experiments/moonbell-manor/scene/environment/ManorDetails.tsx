import React from 'react'
import type { CanvasTexture } from 'three'
import { ExteriorDioramaFraming } from './ExteriorDiorama.tsx'
import {
  EntrywayStoryVignettes,
  FireplaceFiresideAccessories,
  VictorianMillworkAndBeams,
} from './InteriorMillwork.tsx'
import { FeatheredWindowMoonlight, PerchedManorOwl, WindowRainStreaks } from './ParlorProps.tsx'

function ManorEnvironmentDetailsInner({
  woodTex,
  woodBump,
  mossStoneTex,
  mossStoneBump,
  runnerTex,
}: {
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
  runnerTex: CanvasTexture
}) {
  return (
    <group>
      <WindowRainStreaks />
      <FeatheredWindowMoonlight />
      <PerchedManorOwl />
      <FireplaceFiresideAccessories runnerTex={runnerTex} />
      <VictorianMillworkAndBeams woodTex={woodTex} woodBump={woodBump} />
      <EntrywayStoryVignettes woodTex={woodTex} woodBump={woodBump} />
      <ExteriorDioramaFraming mossStoneTex={mossStoneTex} mossStoneBump={mossStoneBump} />
    </group>
  )
}

/** Complete detail-oriented environmental craft layer reusing shared parent textures (zero redundant canvas uploads!). */
export const ManorEnvironmentDetails = React.memo(ManorEnvironmentDetailsInner)
