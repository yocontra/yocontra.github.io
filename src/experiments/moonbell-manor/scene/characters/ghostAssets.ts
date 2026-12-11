import { createStylizedFaceTexture } from '../geometries/faces.ts'
import {
  createAnchorGeometry,
  createChefToqueGeometry,
  createFernFrondGeometry,
  createFloralBonnetGeometry,
  createGearWheelGeometry,
  createOpenBookGeometry,
  createSpiritWingGeometry,
  createViolinBodyGeometry,
} from '../geometries/furniture.ts'
import {
  createSculptedFlameGeometry,
  createSculptedLathe,
  createTaperedTube,
  type SculptedLatheOptions,
  type TaperedTubeOptions,
} from '../geometries/primitives.ts'
import { createSpellbookPageTexture } from '../textures/decor.ts'
import { createGhostShroudTexture } from '../textures/shrouds.ts'

export const lathe = createSculptedLathe
export const tube = (
  points: readonly number[],
  opts: Omit<TaperedTubeOptions, 'points'>,
  mirrorX = false,
) => createTaperedTube({ points, ...opts, mirrorX })

const gLathe = (
  flat: readonly number[],
  curveSteps: number,
  radialSegments: number,
  extra: Partial<SculptedLatheOptions> = {},
) => lathe(flat, { curveSteps, radialSegments, ...extra })

const pLathe = (
  flat: readonly number[],
  [curveSteps, radialSegments]: readonly [number, number],
  [pleatCount, pleatAmp, pleatEndY, scallopAmp]: readonly [number, number, number, number?],
  extra: Partial<SculptedLatheOptions> = {},
) =>
  lathe(flat, {
    curveSteps,
    radialSegments,
    pleatCount,
    pleatAmp,
    pleatStartY: 0,
    pleatEndY,
    ...(scallopAmp ? { scallopAmp, scallopCount: pleatCount } : {}),
    ...extra,
  })

function buildMustacheGeometry() {
  const m = tube(
    [
      -0.19, -0.02, -0.22, -0.12, -0.05, -0.24, 0, -0.02, -0.255, 0.12, -0.05, -0.24, 0.19, -0.02,
      -0.22,
    ],
    { radiusStart: 0.014, radiusEnd: 0.014, tubularSegments: 8, radialSegments: 5 },
  )
  const pos = m.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const boost = 1 + Math.max(0, 1 - Math.abs(pos.getX(i)) / 0.19) * 1.15
    pos.setY(i, -0.035 + (pos.getY(i) + 0.035) * boost)
  }
  pos.needsUpdate = true
  m.computeVertexNormals()
  return m
}

function createGhostArchetypeAssets() {
  const [f, s] = [createStylizedFaceTexture, createGhostShroudTexture]
  const arm = [-0.28, 0.96, 0, -0.4, 0.84, -0.12, -0.36, 0.72, -0.32]
  const armO = { radiusStart: 0.095, radiusEnd: 0.055, tubularSegments: 6, radialSegments: 6 }
  const kelp = [-0.24, 0.95, 0.12, -0.34, 0.65, 0.24, -0.28, 0.35, 0.32]
  const kelpO = { radiusStart: 0.038, radiusEnd: 0.01, tubularSegments: 6, radialSegments: 5 }
  return {
    ghostTail: tube(
      [0, 0.42, 0, 0, 0.22, 0.04, 0.05, 0.04, 0.14, -0.04, -0.14, 0.24, 0.02, -0.26, 0.34],
      { radiusStart: 0.24, radiusEnd: 0.015, tubularSegments: 8, radialSegments: 7 },
    ),
    phantomCoat: pLathe(
      [0.42, 0.24, 0.34, 0.46, 0.24, 0.68, 0.32, 0.9, 0.35, 1.04, 0.2, 1.14],
      [7, 14],
      [7, 0.075, 0.65, 0.055],
    ),
    mourningGown: pLathe(
      [0.54, 0.1, 0.44, 0.36, 0.26, 0.66, 0.21, 0.84, 0.28, 1.04, 0.2, 1.16],
      [7, 14],
      [7, 0.08, 0.72, 0.05],
    ),
    mourningVeil: pLathe(
      [0.38, 0.62, 0.34, 0.94, 0.29, 1.2, 0.27, 1.4, 0.16, 1.54, 0, 1.58],
      [6, 12],
      [6, 0.05, 0.65],
      {
        phiStart: -Math.PI * 0.66,
        phiLength: Math.PI * 1.32,
      },
    ),
    diverCoat: pLathe(
      [0.48, 0.16, 0.42, 0.42, 0.36, 0.7, 0.42, 0.96, 0.32, 1.12],
      [6, 14],
      [7, 0.09, 0.6, 0.075],
    ),
    diverHelmet: gLathe(
      [0.32, 0, 0.24, 0.06, 0.27, 0.18, 0.28, 0.34, 0.22, 0.47, 0.09, 0.54, 0, 0.56],
      7,
      14,
    ),
    scholarCloak: pLathe(
      [0.46, 0.18, 0.4, 0.44, 0.34, 0.72, 0.36, 0.98, 0.26, 1.16],
      [6, 14],
      [7, 0.07, 0.75, 0.045],
    ),
    scholarCowl: gLathe([0.29, 1.04, 0.31, 1.24, 0.27, 1.44, 0.14, 1.56, 0, 1.6], 6, 12, {
      phiStart: -Math.PI * 0.68,
      phiLength: Math.PI * 1.36,
    }),
    chefCoat: pLathe(
      [0.46, 0.18, 0.5, 0.45, 0.45, 0.72, 0.37, 0.98, 0.24, 1.15],
      [7, 14],
      [6, 0.04, 0.45, 0.028],
    ),
    operaCollar: gLathe([0.42, 0.88, 0.34, 1.06, 0.31, 1.24, 0.36, 1.38], 5, 12, {
      phiStart: -Math.PI * 0.64,
      phiLength: Math.PI * 1.28,
    }),
    automatonTorso: gLathe([0.34, 0.28, 0.36, 0.56, 0.42, 0.84, 0.38, 1.04, 0.24, 1.14], 7, 16),
    scholarHoodTip: tube([0, 1.38, 0.1, 0, 1.5, 0.22, 0, 1.48, 0.36, 0, 1.36, 0.45], {
      radiusStart: 0.16,
      radiusEnd: 0.022,
      tubularSegments: 6,
      radialSegments: 6,
    }),
    topHatCrown: gLathe([0.36, 0, 0.2, 0.03, 0.19, 0.18, 0.22, 0.38, 0.25, 0.52, 0, 0.54], 6, 14),
    mustache: buildMustacheGeometry(),
    leftArmTube: tube(arm, armO),
    rightArmTube: tube(arm, armO, true),
    kelpL: tube(kelp, kelpO),
    kelpR: tube(kelp, kelpO, true),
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
    hollowFace: f('hollow'),
    mourningFace: f('mourning'),
    eclipseFace: f('eclipse'),
    botanistFace: f('botanist'),
    musicianFace: f('musician'),
    chefFace: f('chef'),
    spellPageTex: createSpellbookPageTexture(),
    hollowTex: s('#3a2858', '#1e1433', '#d97706', 'baroque'),
    mourningTex: s('#61204b', '#350e28', '#fb7185', 'lace'),
    sailorTex: s('#1d4f57', '#0e292e', '#2dd4bf', 'nautical'),
    scholarTex: s('#352063', '#1b0f38', '#a855f7', 'runes'),
    automatonTex: s('#8f5f28', '#4f2f12', '#f59e0b', 'clockwork'),
    botanistTex: s('#175c4b', '#0c3029', '#6ee7b7', 'botanical'),
    musicianTex: s('#242659', '#111230', '#e6b04c', 'musical'),
    chefTex: s('#dfd5c5', '#b8aa98', '#d97706', 'culinary'),
    vipTex: s('#2a1b4a', '#140b24', '#f59e0b', 'celestial'),
  }
}

export type GhostArchetypeAssets = ReturnType<typeof createGhostArchetypeAssets>
let _cachedGhostAssets: GhostArchetypeAssets | null = null

/** Lazily builds & caches all 9 patron meshes and painted textures once across shifts. */
export function getSharedGhostArchetypeGeometries(): GhostArchetypeAssets {
  _cachedGhostAssets ??= createGhostArchetypeAssets()
  return _cachedGhostAssets
}
