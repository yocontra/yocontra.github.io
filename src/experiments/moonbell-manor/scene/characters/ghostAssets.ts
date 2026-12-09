import {
  createAnchorGeometry,
  createChefToqueGeometry,
  createFloralBonnetGeometry,
  createGearWheelGeometry,
  createSpiritWingGeometry,
  createViolinBodyGeometry,
} from '../geometries/characters.ts'
import { createStylizedFaceTexture } from '../geometries/faces.ts'
import { createFernFrondGeometry, createOpenBookGeometry } from '../geometries/furniture.ts'
import {
  createSculptedFlameGeometry,
  createSculptedLathe,
  createTaperedTube,
} from '../geometries/primitives.ts'
import { createSpellbookPageTexture } from '../textures/decor.ts'
import { createGhostShroudTexture } from '../textures/shrouds.ts'

function buildSpecialtyBodyGeometries() {
  const scholarCloak = createSculptedLathe(
    [
      [0.46, 0.18],
      [0.4, 0.44],
      [0.34, 0.72],
      [0.36, 0.98],
      [0.26, 1.16],
    ],
    {
      curveSteps: 6,
      radialSegments: 14,
      pleatCount: 7,
      pleatAmp: 0.07,
      pleatStartY: 0,
      pleatEndY: 0.75,
      scallopAmp: 0.045,
      scallopCount: 7,
    },
  )

  const scholarCowl = createSculptedLathe(
    [
      [0.29, 1.04],
      [0.31, 1.24],
      [0.27, 1.44],
      [0.14, 1.56],
      [0.0, 1.6],
    ],
    {
      curveSteps: 6,
      radialSegments: 12,
      phiStart: -Math.PI * 0.68,
      phiLength: Math.PI * 1.36,
    },
  )

  const chefCoat = createSculptedLathe(
    [
      [0.46, 0.18],
      [0.5, 0.45],
      [0.45, 0.72],
      [0.37, 0.98],
      [0.24, 1.15],
    ],
    {
      curveSteps: 7,
      radialSegments: 14,
      pleatCount: 6,
      pleatAmp: 0.04,
      pleatStartY: 0,
      pleatEndY: 0.45,
      scallopAmp: 0.028,
      scallopCount: 6,
    },
  )

  const operaCollar = createSculptedLathe(
    [
      [0.42, 0.88],
      [0.34, 1.06],
      [0.31, 1.24],
      [0.36, 1.38],
    ],
    {
      curveSteps: 5,
      radialSegments: 12,
      phiStart: -Math.PI * 0.64,
      phiLength: Math.PI * 1.28,
    },
  )

  const automatonTorso = createSculptedLathe(
    [
      [0.34, 0.28],
      [0.36, 0.56],
      [0.42, 0.84],
      [0.38, 1.04],
      [0.24, 1.14],
    ],
    { curveSteps: 7, radialSegments: 16 },
  )

  return { scholarCloak, scholarCowl, chefCoat, operaCollar, automatonTorso }
}

function buildBodyGeometries() {
  const ghostTail = createTaperedTube({
    points: [
      [0, 0.42, 0],
      [0, 0.22, 0.04],
      [0.05, 0.04, 0.14],
      [-0.04, -0.14, 0.24],
      [0.02, -0.26, 0.34],
    ],
    radiusStart: 0.24,
    radiusEnd: 0.015,
    tubularSegments: 8,
    radialSegments: 7,
  })

  const phantomCoat = createSculptedLathe(
    [
      [0.42, 0.24],
      [0.34, 0.46],
      [0.24, 0.68],
      [0.32, 0.9],
      [0.35, 1.04],
      [0.2, 1.14],
    ],
    {
      curveSteps: 7,
      radialSegments: 14,
      pleatCount: 7,
      pleatAmp: 0.075,
      pleatStartY: 0,
      pleatEndY: 0.65,
      scallopAmp: 0.055,
      scallopCount: 7,
    },
  )

  const mourningGown = createSculptedLathe(
    [
      [0.54, 0.1],
      [0.44, 0.36],
      [0.26, 0.66],
      [0.21, 0.84],
      [0.28, 1.04],
      [0.2, 1.16],
    ],
    {
      curveSteps: 7,
      radialSegments: 14,
      pleatCount: 7,
      pleatAmp: 0.08,
      pleatStartY: 0,
      pleatEndY: 0.72,
      scallopAmp: 0.05,
      scallopCount: 7,
    },
  )

  const mourningVeil = createSculptedLathe(
    [
      [0.38, 0.62],
      [0.34, 0.94],
      [0.29, 1.2],
      [0.27, 1.4],
      [0.16, 1.54],
      [0.0, 1.58],
    ],
    {
      curveSteps: 6,
      radialSegments: 12,
      pleatCount: 6,
      pleatAmp: 0.05,
      pleatStartY: 0,
      pleatEndY: 0.65,
      phiStart: -Math.PI * 0.66,
      phiLength: Math.PI * 1.32,
    },
  )

  const diverCoat = createSculptedLathe(
    [
      [0.48, 0.16],
      [0.42, 0.42],
      [0.36, 0.7],
      [0.42, 0.96],
      [0.32, 1.12],
    ],
    {
      curveSteps: 6,
      radialSegments: 14,
      pleatCount: 7,
      pleatAmp: 0.09,
      pleatStartY: 0,
      pleatEndY: 0.6,
      scallopAmp: 0.075,
      scallopCount: 7,
    },
  )

  const diverHelmet = createSculptedLathe(
    [
      [0.32, 0.0],
      [0.24, 0.06],
      [0.27, 0.18],
      [0.28, 0.34],
      [0.22, 0.47],
      [0.09, 0.54],
      [0.0, 0.56],
    ],
    { curveSteps: 7, radialSegments: 14 },
  )

  return {
    ghostTail,
    phantomCoat,
    mourningGown,
    mourningVeil,
    diverCoat,
    diverHelmet,
    ...buildSpecialtyBodyGeometries(),
  }
}

function buildPropGeometries() {
  const scholarHoodTip = createTaperedTube({
    points: [
      [0, 1.38, 0.1],
      [0, 1.5, 0.22],
      [0, 1.48, 0.36],
      [0, 1.36, 0.45],
    ],
    radiusStart: 0.16,
    radiusEnd: 0.022,
    tubularSegments: 6,
    radialSegments: 6,
  })

  const topHatCrown = createSculptedLathe(
    [
      [0.36, 0.0],
      [0.2, 0.03],
      [0.19, 0.18],
      [0.22, 0.38],
      [0.25, 0.52],
      [0.0, 0.54],
    ],
    { curveSteps: 6, radialSegments: 14 },
  )

  const mustache = createTaperedTube({
    points: [
      [-0.19, -0.02, -0.22],
      [-0.12, -0.05, -0.24],
      [0, -0.02, -0.255],
      [0.12, -0.05, -0.24],
      [0.19, -0.02, -0.22],
    ],
    radiusStart: 0.014,
    radiusEnd: 0.014,
    tubularSegments: 8,
    radialSegments: 5,
  })
  const mPos = mustache.attributes.position
  for (let i = 0; i < mPos.count; i++) {
    const mx = Math.abs(mPos.getX(i))
    const boost = 1 + Math.max(0, 1 - mx / 0.19) * 1.15
    mPos.setY(i, -0.035 + (mPos.getY(i) + 0.035) * boost)
  }
  mPos.needsUpdate = true
  mustache.computeVertexNormals()

  const leftArmTube = createTaperedTube({
    points: [
      [-0.28, 0.96, 0.0],
      [-0.4, 0.84, -0.12],
      [-0.36, 0.72, -0.32],
    ],
    radiusStart: 0.095,
    radiusEnd: 0.055,
    tubularSegments: 6,
    radialSegments: 6,
  })
  const rightArmTube = createTaperedTube({
    points: [
      [0.28, 0.96, 0.0],
      [0.4, 0.84, -0.12],
      [0.36, 0.72, -0.32],
    ],
    radiusStart: 0.095,
    radiusEnd: 0.055,
    tubularSegments: 6,
    radialSegments: 6,
  })

  const kelpL = createTaperedTube({
    points: [
      [-0.24, 0.95, 0.12],
      [-0.34, 0.65, 0.24],
      [-0.28, 0.35, 0.32],
    ],
    radiusStart: 0.038,
    radiusEnd: 0.01,
    tubularSegments: 6,
    radialSegments: 5,
  })
  const kelpR = createTaperedTube({
    points: [
      [0.24, 0.95, 0.12],
      [0.34, 0.65, 0.24],
      [0.28, 0.35, 0.32],
    ],
    radiusStart: 0.038,
    radiusEnd: 0.01,
    tubularSegments: 6,
    radialSegments: 5,
  })

  return {
    scholarHoodTip,
    topHatCrown,
    mustache,
    leftArmTube,
    rightArmTube,
    kelpL,
    kelpR,
    gearWheel: createGearWheelGeometry(0.24, 0.175, 8),
    smallGear: createGearWheelGeometry(0.14, 0.1, 6),
    floralBonnet: createFloralBonnetGeometry(),
    fernFrond: createFernFrondGeometry(),
    violinBody: createViolinBodyGeometry(),
    chefToque: createChefToqueGeometry(),
    spiritWing: createSpiritWingGeometry(),
    openBook: createOpenBookGeometry(),
    anchor: createAnchorGeometry(),
    candleFlame: createSculptedFlameGeometry(0.032, 0.1),
  }
}

function buildGhostTextures() {
  return {
    hollowFace: createStylizedFaceTexture('hollow'),
    mourningFace: createStylizedFaceTexture('mourning'),
    eclipseFace: createStylizedFaceTexture('eclipse'),
    botanistFace: createStylizedFaceTexture('botanist'),
    musicianFace: createStylizedFaceTexture('musician'),
    chefFace: createStylizedFaceTexture('chef'),
    spellPageTex: createSpellbookPageTexture(),
    hollowTex: createGhostShroudTexture('#3a2858', '#1e1433', '#d97706', 'baroque'),
    mourningTex: createGhostShroudTexture('#61204b', '#350e28', '#fb7185', 'lace'),
    sailorTex: createGhostShroudTexture('#1d4f57', '#0e292e', '#2dd4bf', 'nautical'),
    scholarTex: createGhostShroudTexture('#352063', '#1b0f38', '#a855f7', 'runes'),
    automatonTex: createGhostShroudTexture('#8f5f28', '#4f2f12', '#f59e0b', 'clockwork'),
    botanistTex: createGhostShroudTexture('#175c4b', '#0c3029', '#6ee7b7', 'botanical'),
    musicianTex: createGhostShroudTexture('#242659', '#111230', '#e6b04c', 'musical'),
    chefTex: createGhostShroudTexture('#dfd5c5', '#b8aa98', '#d97706', 'culinary'),
    vipTex: createGhostShroudTexture('#2a1b4a', '#140b24', '#f59e0b', 'celestial'),
  }
}

function createGhostArchetypeAssets() {
  return {
    ...buildBodyGeometries(),
    ...buildPropGeometries(),
    ...buildGhostTextures(),
  }
}

export type GhostArchetypeAssets = ReturnType<typeof createGhostArchetypeAssets>
let _cachedGhostAssets: GhostArchetypeAssets | null = null

/**
 * Lazily builds & caches all 9 patron meshes and painted textures once across shifts
 * (zero startup overhead while on the Title Screen!).
 */
export function getSharedGhostArchetypeGeometries(): GhostArchetypeAssets {
  if (!_cachedGhostAssets) {
    _cachedGhostAssets = createGhostArchetypeAssets()
  }
  return _cachedGhostAssets
}
