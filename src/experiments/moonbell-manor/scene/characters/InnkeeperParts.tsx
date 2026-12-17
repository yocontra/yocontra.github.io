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
const BRIM_PTS = [0.23, -0.015, 0.27, 0.008, 0.36, 0.022, 0.49, -0.012, 0.55, -0.044, 0.535, -0.052]
const SLEEVE_PTS = [0.096, -0.32, 0.082, -0.25, 0.074, -0.12, 0.084, 0, 0, 0.052]
const HAIR_BACK_PTS = [0.2, -0.18, 0.275, -0.06, 0.282, 0.055, 0.242, 0.16, 0.145, 0.202, 0, 0.21]

function buildCaretakerAssets() {
  return {
    coatGeo: lathe(COAT_PTS, {
      curveSteps: 8,
      radialSegments: 24,
      pleatCount: 6,
      pleatAmp: 0.052,
      pleatStartY: 0,
      pleatEndY: 0.58,
      scallopAmp: 0.02,
      scallopCount: 6,
    }),
    capeletGeo: lathe(CAPE_PTS, {
      curveSteps: 6,
      radialSegments: 24,
      pleatCount: 8,
      pleatAmp: 0.04,
      pleatStartY: 0,
      pleatEndY: 0.85,
      scallopAmp: 0.016,
      scallopCount: 8,
    }),
    hatBrimGeo: lathe(BRIM_PTS, {
      curveSteps: 8,
      radialSegments: 24,
      scallopAmp: 0.014,
      scallopCount: 3,
    }),
    hatCrownTubeGeo: createCaretakerHatCrownGeometry(),
    sleeveGeo: lathe(SLEEVE_PTS, { curveSteps: 6, radialSegments: 14 }),
    hairBackGeo: lathe(HAIR_BACK_PTS, {
      curveSteps: 8,
      radialSegments: 24,
      phiStart: -Math.PI * 0.68,
      phiLength: Math.PI * 1.36,
    }),
    bangsArcGeo: tube(BANGS_PTS, {
      radiusStart: 0.05,
      radiusEnd: 0.046,
      tubularSegments: 10,
      radialSegments: 8,
    }),
    curlLeftGeo: tube(CURL_PTS, CURL_OPTS),
    curlRightGeo: tube(CURL_PTS, CURL_OPTS, true),
    flameGeo: createSculptedFlameGeometry(0.058, 0.16),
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

const BRASS = e.std('#f0c15a', 0.88, 0.2, 1.35)
const IRON = e.std('#382c48', 0.78, 0.3, 1.25)
const SKIN: MatStdProps = { color: '#e5baa0', roughness: 0.6, metalness: 0 }
const HAIR = e.velvet('#6a341f', 0.44, '#c87c4b', {
  sheen: 0.48,
  metalness: 0.04,
  sheenRoughness: 0.52,
})
const COAT = e.velvet('#ffffff', 0.72, '#c4b5fd', { metalness: 0.04, sheenRoughness: 0.58 })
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
  e.cyl([0, -0.14, 0], [0.068, 0.064, 0.24, 12], { color: '#1d1530', roughness: 0.82 }, true),
  e.tor([0, -0.245, 0], [0.078, 0.018, 6, 12], e.std('#523228', 0.05, 0.5, 1), e.rxp90),
  e.box([0, -0.34, -0.09], [0.06, 0.04, 0.02], e.std('#f0c15a', 0.84, 0.24, 1.25)),
  e.cyl([0, -0.35, 0], [0.076, 0.082, 0.22, 12], BOOT_TOP, true),
  e.cap([0, -0.435, -0.042], [0.045, 0.12, 4, 10], BOOT_SOLE, [e.rxp90, true]),
]
const LANTERN_PARTS: readonly PartSpec[] = [
  e.tor([0, -0.01, 0], [0.06, 0.014, 6, 14], BRASS),
  e.con([0, -0.09, 0], [0.15, 0.115, 8], IRON),
  e.tor([0, -0.145, 0], [0.14, 0.013, 6, 14], BRASS, e.rxp90),
  ...e
    .ringA(4, Math.PI / 4)
    .map((a) =>
      e.cyl([Math.cos(a) * 0.095, -0.22, Math.sin(a) * 0.095], [0.011, 0.011, 0.22, 6], CAGE_IRON),
    ),
  e.cyl([0, -0.335, 0], [0.118, 0.086, 0.05, 8], IRON),
  e.oct([0, -0.375, 0], 0.026, BRASS),
]
const HEAD_SKIN: readonly PartSpec[] = [
  e.cyl([0, -0.17, 0], [0.078, 0.09, 0.14, 12], SKIN),
  e.sph([0, -0.005, -0.248], [0.028, 8, 6], { ...SKIN, roughness: 0.58 }),
  ...e.symX(0.24, e.sph([0, 0.01, -0.01], [0.042, 8, 6], SKIN)),
]
const TORSO_PARTS: readonly PartSpec[] = [
  e.cap([0, 0.56, -0.12], [0.13, 0.18, 6, 14], VEST_MAT, true),
  ...[0.61, 0.535, 0.46].map((by) => e.oct([0, by, -0.258], 0.024, BTN_STD)),
  e.con([0, 0.72, -0.212], [0.084, 0.165, 8], e.std('#f5ebd6', 0.02, 0.68, 1), [0.28, 0, 0]),
  e.tor([0, 0.415, 0], [0.222, 0.035, 8, 20], e.std('#331e18', 0.08, 0.44, 1), e.rxp90),
  e.box([0, 0.415, -0.264], [0.11, 0.084, 0.032], BRASS),
  e.oct([0, 0.755, -0.262], 0.04, GEM_MAT),
  ...e.symX(0.235, e.oct([0, 0.84, 0], 0.042, BRASS)),
]
const ARM_PARTS: readonly PartSpec[] = [
  e.tor([0, -0.305, 0], [0.084, 0.018, 6, 14], e.std('#f3e7cf', 0.04, 0.68, 1), e.rxp90),
  e.tor([0, -0.325, 0], [0.084, 0.02, 6, 14], BRASS, e.rxp90),
  e.sph([0, -0.372, 0], [0.064, 10, 8], e.std('#34212d', 0.06, 0.52, 1)),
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
    e.sph([0, 0.02, 0], [0.248, 20, 14], { map: assets.faceTex, roughness: 0.58, metalness: 0 }, [
      e.ry90,
      true,
    ]),
    e.g(assets.hairBackGeo, [0, 0.02, 0.01], { ...HAIR, side: DoubleSide }, true),
    e.g(assets.bangsArcGeo, undefined, { ...HAIR, color: '#753922', roughness: 0.44 }, true),
    e.g(assets.curlLeftGeo, undefined, HAIR, true),
    e.g(assets.curlRightGeo, undefined, HAIR, true),
  ]
  const bandMat = { ...e.velvet('#9b183e', 0.64, '#fda4af', 0.52), sheenRoughness: 0.55 }
  const hatParts = [
    e.g(
      assets.hatBrimGeo,
      undefined,
      { ...COAT, color: '#331c54', roughness: 0.66, side: DoubleSide },
      true,
    ),
    e.tor([0, -0.052, 0], [0.538, 0.017, 8, 28], BRASS, e.rxp90),
    e.g(assets.hatCrownTubeGeo, undefined, { ...COAT, color: '#3e2266', roughness: 0.66 }, true),
    e.tor([0, 0.058, 0], [0.268, 0.034, 8, 24], bandMat, e.rxp90),
    e.box([0, 0.062, -0.298], [0.105, 0.084, 0.032], BUCKLE_STD),
    e.oct([0.11, 0.075, -0.275], 0.034, GEM_MAT),
    e.sph([0.23, 0.45, 0.27], [0.034, 10, 8], BUCKLE_STD),
  ]
  return (
    <GroupParts gRef={headRef} pos={[0, 1.07, 0]} parts={headParts}>
      <GroupParts gRef={hatRef} pos={[0, 0.24, 0.01]} rot={[-0.05, 0, -0.04]} parts={hatParts} />
    </GroupParts>
  )
}

const COAT_BASE: Phys = { ...COAT, color: undefined, sheen: 0.62, side: DoubleSide }
const CAPE_BASE: Phys = {
  ...e.velvet('#7a183b', 0.65, '#fda4af', { metalness: 0.06, sheenRoughness: 0.55 }),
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
        [0.062, 0.105, 10],
        { ...BUCKLE_STD, color: '#f0c15a' },
        { ref: hipBellRef },
      ),
      e.g(assets.capeletGeo, [0, 0.86, 0.015], CAPE_BASE, { ref: capeRef, castShadow: true }),
      e.tor([0, 0.585, 0.015], [0.382, 0.014, 6, 24], BRASS, e.rxp90),
    ]}
  />
)
