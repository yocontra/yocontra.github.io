import { type ReactNode, type RefObject, useEffect, useMemo } from 'react'
import { type BufferGeometry, DoubleSide, type Group, type Mesh } from 'three'
import { disposeResources, type MatStdProps } from '../../../shared/scene/meshParts.tsx'
import {
  env as e,
  GeoMeshes,
  GroupParts,
  type PartSpec,
  type Phys,
} from '../environment/envMaterials.tsx'
import { createStylizedFaceTexture } from '../geometries/faces.ts'
import { createCaretakerHatCrownGeometry } from '../geometries/furniture.ts'
import { createSculptedFlameGeometry } from '../geometries/primitives.ts'
import { createVictorianCoatTexture } from '../textures/shrouds.ts'
import { lathe, tube } from './ghostAssets.ts'

const CURL_PTS = [-0.21, 0.12, -0.08, -0.26, -0.01, -0.09, -0.24, -0.14, -0.04, -0.18, -0.2, 0.02]
const CURL_OPTS = { radiusStart: 0.062, radiusEnd: 0.024, tubularSegments: 5, radialSegments: 5 }
const BANGS_PTS = [
  -0.22, 0.09, -0.14, -0.12, 0.152, -0.222, 0.02, 0.162, -0.238, 0.15, 0.138, -0.214, 0.23, 0.08,
  -0.13,
]
const COAT_PTS = [0.37, 0, 0.33, 0.16, 0.24, 0.36, 0.2, 0.5, 0.24, 0.68, 0.21, 0.82, 0.14, 0.88]
const CAPE_PTS = [0.39, -0.29, 0.34, -0.19, 0.26, -0.08, 0.16, 0]
const BRIM_PTS = [0.23, -0.015, 0.265, 0.005, 0.34, 0.02, 0.46, -0.012, 0.52, -0.044, 0.505, -0.052]
const SLEEVE_PTS = [0.095, -0.32, 0.08, -0.25, 0.072, -0.12, 0.082, 0, 0, 0.05]
const HAIR_BACK_PTS = [0.19, -0.17, 0.265, -0.06, 0.272, 0.05, 0.235, 0.155, 0.14, 0.198, 0, 0.205]

function buildCaretakerAssets() {
  return {
    coatGeo: lathe(COAT_PTS, {
      curveSteps: 7,
      radialSegments: 12,
      pleatCount: 6,
      pleatAmp: 0.055,
      pleatStartY: 0,
      pleatEndY: 0.58,
      scallopAmp: 0.02,
      scallopCount: 6,
    }),
    capeletGeo: lathe(CAPE_PTS, {
      curveSteps: 5,
      radialSegments: 14,
      pleatCount: 6,
      pleatAmp: 0.045,
      pleatStartY: 0,
      pleatEndY: 0.85,
      scallopAmp: 0.016,
      scallopCount: 6,
    }),
    hatBrimGeo: lathe(BRIM_PTS, {
      curveSteps: 6,
      radialSegments: 16,
      scallopAmp: 0.015,
      scallopCount: 3,
    }),
    hatCrownTubeGeo: createCaretakerHatCrownGeometry(),
    sleeveGeo: lathe(SLEEVE_PTS, { curveSteps: 4, radialSegments: 7 }),
    hairBackGeo: lathe(HAIR_BACK_PTS, {
      curveSteps: 6,
      radialSegments: 12,
      phiStart: -Math.PI * 0.66,
      phiLength: Math.PI * 1.32,
    }),
    bangsArcGeo: tube(BANGS_PTS, {
      radiusStart: 0.048,
      radiusEnd: 0.044,
      tubularSegments: 7,
      radialSegments: 6,
    }),
    curlLeftGeo: tube(CURL_PTS, CURL_OPTS),
    curlRightGeo: tube(CURL_PTS, CURL_OPTS, true),
    flameGeo: createSculptedFlameGeometry(0.052, 0.15),
    faceTex: createStylizedFaceTexture('caretaker'),
    coatTex: createVictorianCoatTexture(),
  }
}

export type InnkeeperAssets = ReturnType<typeof buildCaretakerAssets>

/** Procedural Caretaker meshes and textures with automatic unmount cleanup. */
export function useInnkeeperAssets(): InnkeeperAssets {
  const assets = useMemo(buildCaretakerAssets, [])
  useEffect(() => () => disposeResources(Object.values(assets)), [assets])
  return assets
}

const BRASS = e.std('#deb04c', 0.84, 0.24, 1.3)
const IRON = e.std('#382c48', 0.76, 0.34, 1.2)
const SKIN: MatStdProps = { color: '#dfb394', roughness: 0.62, metalness: 0 }
const HAIR = e.velvet('#43261c', 0.48, '#9c6348', {
  sheen: 0.42,
  metalness: 0.04,
  sheenRoughness: 0.55,
})
const COAT = e.velvet('#ffffff', 0.74, '#b99cff', { metalness: 0.04, sheenRoughness: 0.62 })
const BOOT_TOP: Phys = {
  ...e.std('#33201a', 0.08, 0.44, 1),
  clearcoat: 0.22,
  clearcoatRoughness: 0.42,
}
const BOOT_SOLE: Phys = {
  ...e.std('#291915', 0.08, 0.42, 1),
  clearcoat: 0.25,
  clearcoatRoughness: 0.4,
}
const VEST_MAT = e.velvet('#6b1838', 0.68, '#fda4af', { sheen: 0.55, metalness: 0.04 })
const GEM_MAT = e.glow('#2dd4bf', '#14b8a6', 0.95, {
  roughness: 0.18,
  metalness: 0.15,
  clearcoat: 0.75,
})
const BTN_STD = { ...BRASS, metalness: 0.82 }
const BUCKLE_STD = { ...BRASS, emissive: '#b45309', emissiveIntensity: 0.35, roughness: 0.22 }
const CAGE_IRON = { ...IRON, metalness: 0.78, roughness: 0.32 }

const LEG_PARTS: readonly PartSpec[] = [
  e.cyl([0, -0.14, 0], [0.068, 0.064, 0.24, 7], { color: '#1d1530', roughness: 0.82 }, true),
  e.tor([0, -0.245, 0], [0.078, 0.018, 4, 8], e.std('#4a2e25', 0.05, 0.52, 1), e.rxp90),
  e.box([0, -0.34, -0.09], [0.06, 0.04, 0.02], e.std('#d49b38', 0.82, 0.26, 1.25)),
  e.cyl([0, -0.35, 0], [0.076, 0.082, 0.22, 8], BOOT_TOP, true),
  e.cap([0, -0.435, -0.042], [0.045, 0.12, 3, 7], BOOT_SOLE, [e.rxp90, true]),
]
const LANTERN_PARTS: readonly PartSpec[] = [
  e.tor([0, -0.01, 0], [0.058, 0.013, 4, 8], { ...BRASS, color: '#d49b38' }),
  e.con([0, -0.09, 0], [0.145, 0.11, 6], IRON),
  ...e
    .ringA(4, Math.PI / 4)
    .map((a) =>
      e.cyl([Math.cos(a) * 0.095, -0.22, Math.sin(a) * 0.095], [0.01, 0.01, 0.22, 6], CAGE_IRON),
    ),
  e.cyl([0, -0.335, 0], [0.115, 0.085, 0.048, 6], IRON),
]
const HEAD_SKIN: readonly PartSpec[] = [
  e.cyl([0, -0.17, 0], [0.078, 0.09, 0.14, 8], SKIN),
  e.sph([0, -0.005, -0.246], [0.026, 6, 5], { ...SKIN, roughness: 0.6 }),
  ...e.symX(0.24, e.sph([0, 0.01, -0.01], [0.042, 6, 5], SKIN)),
]
const TORSO_PARTS: readonly PartSpec[] = [
  e.cap([0, 0.56, -0.12], [0.13, 0.18, 4, 10], VEST_MAT, true),
  ...[0.61, 0.535, 0.46].map((by) => e.oct([0, by, -0.258], 0.022, BTN_STD)),
  e.con([0, 0.72, -0.212], [0.082, 0.16, 6], e.std('#e6dcc9', 0.02, 0.7, 1), [0.28, 0, 0]),
  e.tor([0, 0.415, 0], [0.22, 0.034, 6, 14], e.std('#331e18', 0.08, 0.46, 1), e.rxp90),
  e.box([0, 0.415, -0.262], [0.105, 0.082, 0.032], BRASS),
  e.oct([0, 0.755, -0.26], 0.038, GEM_MAT),
]
const ARM_PARTS: readonly PartSpec[] = [
  e.tor([0, -0.32, 0], [0.082, 0.02, 4, 8], e.std('#d49b38', 0.8, 0.26, 1.25), e.rxp90),
  e.sph([0, -0.37, 0], [0.062, 7, 6], e.std('#34212d', 0.06, 0.54, 1)),
]

type GRef = RefObject<Group | null>
type MRef = RefObject<Mesh | null>

export const InnkeeperArm = ({
  armRef,
  x,
  assets,
  children,
}: {
  armRef: GRef
  x: number
  assets: InnkeeperAssets
  children?: ReactNode
}) => (
  <GroupParts
    gRef={armRef}
    pos={[x, 0.77, 0]}
    parts={[
      e.g(assets.sleeveGeo, undefined, { ...COAT, color: undefined, map: assets.coatTex }, true),
      ...ARM_PARTS,
    ]}
  >
    {children}
  </GroupParts>
)

export const InnkeeperLegs = ({
  leftLegRef,
  rightLegRef,
}: {
  leftLegRef: GRef
  rightLegRef: GRef
}) => (
  <>
    {([-0.125, 0.125] as const).map((lx) => (
      <GroupParts
        key={lx}
        gRef={lx < 0 ? leftLegRef : rightLegRef}
        pos={[lx, 0.48, 0]}
        parts={LEG_PARTS}
      />
    ))}
  </>
)

export function InnkeeperGothicLantern(p: {
  lanternSwingRef: GRef
  flameGeo: BufferGeometry
  feverActive: boolean
}) {
  const f = p.feverActive
  const glassMat = e.glass(f ? '#2dd4bf' : '#f59e0b', 0.42, {
    emissive: f ? '#14b8a6' : '#d97706',
    emissiveIntensity: f ? 0.72 : 0.52,
    roughness: 0.14,
    clearcoat: 0.85,
  })
  const flm = e.glow(f ? '#5eead4' : '#fbbf24', f ? '#2dd4bf' : '#f59e0b', f ? 1.85 : 1.65, 0.28)
  return (
    <GroupParts
      gRef={p.lanternSwingRef}
      pos={[0, -0.43, -0.05]}
      parts={[
        ...LANTERN_PARTS,
        e.cyl([0, -0.22, 0], [0.095, 0.085, 0.21, 6], glassMat),
        e.g(p.flameGeo, [0, -0.29, 0], flm),
      ]}
    />
  )
}

export function InnkeeperHead({
  assets,
  headRef,
  hatRef,
}: {
  assets: InnkeeperAssets
  headRef: GRef
  hatRef: GRef
}) {
  const headParts = [
    ...HEAD_SKIN,
    e.sph([0, 0.02, 0], [0.245, 14, 10], { map: assets.faceTex, roughness: 0.6, metalness: 0 }, [
      e.ry90,
      true,
    ]),
    e.g(assets.hairBackGeo, [0, 0.02, 0.01], { ...HAIR, side: DoubleSide }, true),
    e.g(assets.bangsArcGeo, undefined, { ...HAIR, color: '#4a2a1f', roughness: 0.46 }, true),
    e.g(assets.curlLeftGeo, undefined, HAIR, true),
    e.g(assets.curlRightGeo, undefined, HAIR, true),
  ]
  const bandMat = { ...e.velvet('#881337', 0.64, '#fda4af', 0.5), sheenRoughness: 0.6 }
  const hatParts = [
    e.g(
      assets.hatBrimGeo,
      undefined,
      { ...COAT, color: '#2e1848', roughness: 0.7, side: DoubleSide },
      true,
    ),
    e.g(assets.hatCrownTubeGeo, undefined, { ...COAT, color: '#381e58', roughness: 0.7 }, true),
    e.tor([0, 0.058, 0], [0.258, 0.032, 6, 16], bandMat, e.rxp90),
    e.box([0, 0.062, -0.288], [0.1, 0.082, 0.03], BUCKLE_STD),
  ]
  return (
    <GroupParts gRef={headRef} pos={[0, 1.07, 0]} parts={headParts}>
      <GroupParts gRef={hatRef} pos={[0, 0.24, 0.01]} rot={[-0.05, 0, -0.04]} parts={hatParts} />
    </GroupParts>
  )
}

const COAT_BASE: Phys = { ...COAT, color: undefined, sheen: 0.62, side: DoubleSide }
const CAPE_BASE: Phys = {
  ...COAT,
  color: '#dfd2ff',
  sheen: 0.62,
  sheenColor: '#c4b5fd',
  side: DoubleSide,
}

export const InnkeeperTorsoDetails = ({
  assets,
  capeRef,
  hipBellRef,
}: {
  assets: InnkeeperAssets
  capeRef: MRef
  hipBellRef: MRef
}) => (
  <GeoMeshes
    parts={[
      e.g(assets.coatGeo, [0, -0.08, 0], { ...COAT_BASE, map: assets.coatTex }, e.cr),
      ...TORSO_PARTS,
      e.con(
        [-0.255, 0.335, -0.05],
        [0.058, 0.1, 8],
        { ...BUCKLE_STD, color: '#e0a63b' },
        { ref: hipBellRef },
      ),
      e.g(
        assets.capeletGeo,
        [0, 0.86, 0.015],
        { ...CAPE_BASE, map: assets.coatTex },
        { ref: capeRef, castShadow: true },
      ),
    ]}
  />
)
