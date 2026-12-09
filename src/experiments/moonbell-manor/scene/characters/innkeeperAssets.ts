import { useEffect, useMemo } from 'react'
import type { BufferGeometry, CanvasTexture } from 'three'
import { createCaretakerHatCrownGeometry } from '../geometries/characters.ts'
import { createStylizedFaceTexture } from '../geometries/faces.ts'
import {
  createSculptedFlameGeometry,
  createSculptedLathe,
  createTaperedTube,
} from '../geometries/primitives.ts'
import { createVictorianCoatTexture } from '../textures/shrouds.ts'

export interface InnkeeperAssets {
  coatGeo: BufferGeometry
  capeletGeo: BufferGeometry
  hatBrimGeo: BufferGeometry
  hatCrownTubeGeo: BufferGeometry
  hairBackGeo: BufferGeometry
  bangsArcGeo: BufferGeometry
  curlLeftGeo: BufferGeometry
  curlRightGeo: BufferGeometry
  flameGeo: BufferGeometry
  sleeveGeo: BufferGeometry
  faceTex: CanvasTexture
  coatTex: CanvasTexture
}

function buildCaretakerCoatAndHat() {
  const coatGeo = createSculptedLathe(
    [
      [0.37, 0.0],
      [0.33, 0.16],
      [0.24, 0.36],
      [0.2, 0.5],
      [0.24, 0.68],
      [0.21, 0.82],
      [0.14, 0.88],
    ],
    {
      curveSteps: 7,
      radialSegments: 12,
      pleatCount: 6,
      pleatAmp: 0.055,
      pleatStartY: 0,
      pleatEndY: 0.58,
      scallopAmp: 0.02,
      scallopCount: 6,
    },
  )
  const capeletGeo = createSculptedLathe(
    [
      [0.39, -0.29],
      [0.34, -0.19],
      [0.26, -0.08],
      [0.16, 0.0],
    ],
    {
      curveSteps: 5,
      radialSegments: 14,
      pleatCount: 6,
      pleatAmp: 0.045,
      pleatStartY: 0,
      pleatEndY: 0.85,
      scallopAmp: 0.016,
      scallopCount: 6,
    },
  )
  const hatBrimGeo = createSculptedLathe(
    [
      [0.23, -0.015],
      [0.265, 0.005],
      [0.34, 0.02],
      [0.46, -0.012],
      [0.52, -0.044],
      [0.505, -0.052],
    ],
    { curveSteps: 6, radialSegments: 16, scallopAmp: 0.015, scallopCount: 3 },
  )
  const hatCrownTubeGeo = createCaretakerHatCrownGeometry()
  const sleeveGeo = createSculptedLathe(
    [
      [0.095, -0.32],
      [0.08, -0.25],
      [0.072, -0.12],
      [0.082, 0.0],
      [0.0, 0.05],
    ],
    { curveSteps: 4, radialSegments: 7 },
  )
  return { coatGeo, capeletGeo, hatBrimGeo, hatCrownTubeGeo, sleeveGeo }
}

function buildCaretakerHairAndTextures() {
  const hairBackGeo = createSculptedLathe(
    [
      [0.19, -0.17],
      [0.265, -0.06],
      [0.272, 0.05],
      [0.235, 0.155],
      [0.14, 0.198],
      [0.0, 0.205],
    ],
    {
      curveSteps: 6,
      radialSegments: 12,
      phiStart: -Math.PI * 0.66,
      phiLength: Math.PI * 1.32,
    },
  )
  const bangsArcGeo = createTaperedTube({
    points: [
      [-0.22, 0.09, -0.14],
      [-0.12, 0.152, -0.222],
      [0.02, 0.162, -0.238],
      [0.15, 0.138, -0.214],
      [0.23, 0.08, -0.13],
    ],
    radiusStart: 0.048,
    radiusEnd: 0.044,
    tubularSegments: 7,
    radialSegments: 6,
  })
  const curlLeftGeo = createTaperedTube({
    points: [
      [-0.21, 0.12, -0.08],
      [-0.26, -0.01, -0.09],
      [-0.24, -0.14, -0.04],
      [-0.18, -0.2, 0.02],
    ],
    radiusStart: 0.062,
    radiusEnd: 0.024,
    tubularSegments: 5,
    radialSegments: 5,
  })
  const curlRightGeo = createTaperedTube({
    points: [
      [0.21, 0.12, -0.08],
      [0.26, -0.01, -0.09],
      [0.24, -0.14, -0.04],
      [0.18, -0.2, 0.02],
    ],
    radiusStart: 0.062,
    radiusEnd: 0.024,
    tubularSegments: 5,
    radialSegments: 5,
  })
  return {
    hairBackGeo,
    bangsArcGeo,
    curlLeftGeo,
    curlRightGeo,
    flameGeo: createSculptedFlameGeometry(0.052, 0.15),
    faceTex: createStylizedFaceTexture('caretaker'),
    coatTex: createVictorianCoatTexture(),
  }
}

/** Procedural Caretaker meshes and textures with automatic unmount cleanup. */
export function useInnkeeperAssets(): InnkeeperAssets {
  const assets = useMemo<InnkeeperAssets>(
    () => ({
      ...buildCaretakerCoatAndHat(),
      ...buildCaretakerHairAndTextures(),
    }),
    [],
  )

  useEffect(
    () => () => {
      assets.coatGeo.dispose()
      assets.capeletGeo.dispose()
      assets.hatBrimGeo.dispose()
      assets.hatCrownTubeGeo.dispose()
      assets.hairBackGeo.dispose()
      assets.bangsArcGeo.dispose()
      assets.curlLeftGeo.dispose()
      assets.curlRightGeo.dispose()
      assets.flameGeo.dispose()
      assets.sleeveGeo.dispose()
      assets.faceTex.dispose()
      assets.coatTex.dispose()
    },
    [assets],
  )

  return assets
}
