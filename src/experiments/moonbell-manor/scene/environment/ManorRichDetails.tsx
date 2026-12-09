import React from 'react'
import type { CanvasTexture } from 'three'
import { ExpansiveExteriorDiorama } from './CourtyardDiorama.tsx'
import {
  CarvedBalustersAndWainscoting,
  WallApothecaryShelvesAndGallery,
} from './GalleryAndWainscoting.tsx'
import { CuriosOrreryAndBirdcage } from './RichCurios.tsx'
import { WingSignatureDressing } from './WingDressing.tsx'

function ManorRichDetailsInner({
  shift,
  woodTex,
  woodBump,
  mossStoneTex,
  mossStoneBump,
}: {
  shift: number
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
}) {
  return (
    <group>
      <CarvedBalustersAndWainscoting woodTex={woodTex} woodBump={woodBump} />
      <WallApothecaryShelvesAndGallery />
      <CuriosOrreryAndBirdcage />
      <ExpansiveExteriorDiorama mossStoneTex={mossStoneTex} mossStoneBump={mossStoneBump} />
      <WingSignatureDressing shift={shift} woodTex={woodTex} />
    </group>
  )
}

/** Master Environmental Craft Layer reusing shared parent textures (zero redundant canvas uploads!). */
export const ManorRichDetails = React.memo(ManorRichDetailsInner)
