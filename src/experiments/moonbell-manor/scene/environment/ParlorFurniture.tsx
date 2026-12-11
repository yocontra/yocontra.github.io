import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  type BufferGeometry,
  type CanvasTexture,
  DoubleSide,
  type Group,
  type ShaderMaterial,
} from 'three'
import type { TableSlotDef } from '../../config/maps.ts'
import { createClockPedimentGeometry, createFernFrondGeometry } from '../geometries/furniture.ts'
import { createSculptedFlameGeometry } from '../geometries/primitives.ts'
import {
  createHauntedPortraitTexture,
  createManorBannerTexture,
} from '../textures/windowsAndPortraits.ts'
import { ParlorTableMicroProps } from './DynamicFeatures.tsx'
import { env as e, FixedGroup, GroupParts, useDispose, type WoodProps } from './envMaterials.tsx'

const CLAW_ANGLES = e.ringA(3)
const CANDLES: readonly [number, number][] = [
  [-0.2, 0.22],
  [0, 0.28],
  [0.2, 0.22],
]
const CLOCK_BRASS = { ...e.brass, color: '#b45309' }
const PEND_DISC = e.glow('#d97706', '#b45309', 0.25, { metalness: 0.88, roughness: 0.2 })
const CLOCK_PENDULUM = [
  e.cyl([0, -0.48, 0], [0.018, 0.018, 0.92, 8], CLOCK_BRASS),
  e.cyl([0, -0.94, 0], [0.135, 0.135, 0.045, 18], PEND_DISC, e.rxp90),
]
const GLASS_PANE = {
  color: '#7c93b5',
  transparent: true,
  opacity: 0.14,
  roughness: 0.12,
  metalness: 0.2,
}

/** Sculpted Antique Victorian Grandfather Clock with carved woodgrain, columns & painted dial. */
export function GrandfatherClock(p: WoodProps & { clockFaceTex: CanvasTexture }) {
  const pendRef = useRef<Group>(null)
  const pedimentGeo = useMemo(() => createClockPedimentGeometry(), [])
  useEffect(() => () => pedimentGeo.dispose(), [pedimentGeo])

  useFrame(({ clock }) => {
    if (pendRef.current) {
      pendRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 2.8) * 0.22
    }
  })

  const wd = e.wd(p)
  const colWood = wd([0.55, 0.02])
  const ringBrass = e.met('#b45309', 0.85, 0.24)
  const clawFoot = e.met('#b45309', 0.82, 0.28)
  return (
    <FixedGroup
      pos={[6.72, 0, -6.38]}
      rot={[0, -0.52, 0]}
      col={[0.48, 1.5, 0.34]}
      colPos={[0, 1.5, 0]}
      parts={[
        ...e.corners(0.38, 0.24, (fx, fz) => e.sph([fx, 0.05, fz], [0.075, 8, 6], clawFoot, true)),
        e.plane([0, 1.44, 0.25], [0.52, 1.42], GLASS_PANE),
        e.sph([0, 3.36, 0], [0.07, 12, 12], e.goldBrass),
        e.tor([0, 2.58, 0.318], [0.285, 0.028, 10, 26], CLOCK_BRASS),
        ...e.s2.flatMap((s) => [
          e.cyl([s * 0.36, 1.44, 0.22], [0.065, 0.072, 1.54, 10], colWood, true),
          ...e.s2.map((sy) =>
            e.tor([s * 0.36, 1.44 + sy * 0.72, 0.22], [0.072, 0.018, 6, 12], ringBrass, e.rxp90),
          ),
        ]),
        e.box([0, 0.38, 0], [0.92, 0.64, 0.62], wd(0.58), e.cr),
        e.box([0, 1.44, -0.14], [0.78, 1.56, 0.26], wd([0.68, 0.025, '#a89088']), e.cr),
        e.box([0, 2.58, 0], [0.92, 0.8, 0.6], wd(0.56), e.cr),
        e.g(pedimentGeo, [0, 2.98, 0], wd([0.52, 0.025, '#c2a495']), true),
        e.cir([0, 2.58, 0.312], [0.28, 24], e.tex(p.clockFaceTex, 0.45)),
      ]}
    >
      <GroupParts gRef={pendRef} pos={[0, 2.08, 0.1]} parts={CLOCK_PENDULUM} />
    </FixedGroup>
  )
}

/** Carved Victorian haunted bookcase with woodgrain framing, fluted pillars & book rows. */
export function CozyBookshelf(
  p: WoodProps & {
    position: [number, number, number]
    rotationY?: number
    bookSpinesTex: CanvasTexture
  },
) {
  const wd = e.wd(p)
  const pillarWood = wd([0.58, 0.02])
  const shelfMat = e.tex(p.woodTex, 0.62)
  const spineMat = e.tex(p.bookSpinesTex, 0.62)
  return (
    <FixedGroup
      pos={p.position}
      rot={[0, p.rotationY ?? 0, 0]}
      col={[0.85, 1.15, 0.28]}
      colPos={[0, 1.15, 0]}
      parts={[
        e.box([0, 1.15, -0.04], [1.65, 2.3, 0.36], wd(0.66), e.cr),
        ...e.s2.map((s) =>
          e.cyl([s * 0.78, 1.15, 0.16], [0.065, 0.075, 2.26, 10], pillarWood, true),
        ),
        e.box([0, 2.33, 0.04], [1.8, 0.12, 0.5], wd([0.54, 0.025]), true),
        ...[0.68, 1.32, 1.94].flatMap((sy, idx) => [
          e.box([0, sy, 0.06], [1.48, 0.07, 0.4], shelfMat),
          ...(idx < 2 ? [e.box([0, sy + 0.24, 0.1], [1.38, 0.4, 0.24], spineMat, true)] : []),
        ]),
        e.sph([0.48, 2.14, 0.06], [0.14, 12, 12], e.glow('#14b8a6', '#0d9488', 1.25, 0.22)),
      ]}
    />
  )
}

/** Ornate Victorian Haunted Oil-Painting Portrait with painted aristocrat & gilded frame. */
export function GhostPortrait({
  position,
  rotationY = 0,
  tilt = 0.06,
  variant = 'lord',
}: {
  position: [number, number, number]
  rotationY?: number
  tilt?: number
  variant?: 'lord' | 'lady'
}) {
  const portraitTex = useMemo(() => createHauntedPortraitTexture(variant), [variant])
  useEffect(() => () => portraitTex.dispose(), [portraitTex])
  return (
    <GroupParts
      pos={position}
      rot={[0, rotationY, tilt]}
      parts={[
        e.box(undefined, [1.18, 1.46, 0.1], e.met('#8f5d1e', 0.78, 0.32), true),
        e.box([0, 0, 0.03], [1.02, 1.3, 0.06], e.mat('#2b1912', 0.7)),
        e.plane([0, 0, 0.065], [0.92, 1.18], e.texGlow(portraitTex, '#a78bfa', 0.14, 0.72)),
      ]}
    />
  )
}

/** Four Turned-Wood Gothic Parlor Tables with lacquered marquetry tops & brass candelabras. */
export function ParlorTables(
  p: WoodProps & {
    shift: number
    tables: readonly TableSlotDef[]
    tableLightPoolMat: ShaderMaterial
    tablePedestalGeo: BufferGeometry
    tableClawLegGeo: BufferGeometry
    candelabraArmGeo: BufferGeometry
    candleFlameGeo: BufferGeometry
    marquetryTex: CanvasTexture
    laceDoilyTex: CanvasTexture
  },
) {
  const clawMat = e.tex(p.woodTex, 0.58)
  const topPhys = { map: p.marquetryTex, roughness: 0.42, clearcoat: 0.38 }
  const waxMat = e.mat('#c4b8a6', 0.58)
  const dripMat = e.mat('#d4c7b4', 0.5)
  const flameMat = e.glow('#f59e0b', '#d97706', 1.6)
  const doilyMat = { map: p.laceDoilyTex, transparent: true, roughness: 0.92 }
  const parts = [
    e.tor([0, 0.85, 0], [0.86, 0.03, 5, 16], e.met('#92400e', 0.78, 0.28), e.rxp90),
    e.cyl([0, 1.01, 0], [0.035, 0.11, 0.16, 14], CLOCK_BRASS),
    ...CANDLES.flatMap(([cx, cy]) => [
      e.cyl([cx, 0.93 + cy + 0.07, 0], [0.03, 0.034, 0.14, 10], waxMat),
      e.tor([cx, 0.93 + cy + 0.015, 0], [0.036, 0.014, 6, 12], dripMat, e.rxp90),
      e.g(p.candleFlameGeo, [cx, 0.93 + cy + 0.135, 0], flameMat),
    ]),
    e.plane([0, 0.024, 0], [2.7, 2.7], undefined, {
      rot: e.rx90,
      renderOrder: 1,
      material: p.tableLightPoolMat,
    }),
    e.g(p.tablePedestalGeo, undefined, e.wd(p)([0.56, 0.025]), e.cr),
    ...CLAW_ANGLES.map((a) => e.g(p.tableClawLegGeo, undefined, clawMat, [[0, a, 0], true])),
    e.g(p.candelabraArmGeo, [0, 0.99, 0], { ...e.amberBrass, roughness: 0.24 }),
    e.cyl([0, 0.87, 0], [0.86, 0.82, 0.1, 16], topPhys, e.cr),
    e.cir([0, 0.924, 0], [0.62, 24], doilyMat, e.rx90),
  ]

  return (
    <>
      {p.tables.map((tbl) => (
        <FixedGroup
          key={`${p.shift}-tbl-${tbl.id}`}
          pos={[tbl.pos[0], 0, tbl.pos[2]]}
          cylCol={[0.5, 0.88]}
          colPos={[0, 0.5, 0]}
          parts={parts}
        >
          <ParlorTableMicroProps tableId={tbl.id} />
        </FixedGroup>
      ))}
    </>
  )
}

const BASKET_PARTS = [
  e.cyl([0, -0.25, 0], [0.012, 0.012, 0.5, 6], e.met('#2c2438', 0.8, 0.25)),
  e.cyl([0, -0.55, 0], [0.3, 0.16, 0.22, 12], e.met('#b45309', 0.78, 0.32)),
]
const LIBRARY_PARTS = e.s2.flatMap((s) =>
  [0, 1, 2, 3].map((k) =>
    e.box(
      [s < 0 ? -3.35 : 3.75, 0.045 + k * 0.085, -6.85],
      [0.4 - k * 0.03, 0.08, 0.3 - k * 0.02],
      e.mat(k % 2 === 0 ? '#581c87' : '#7f1d1d', 0.72),
      [[0, k * 0.35 + (s < 0 ? 0 : 1), 0], true],
    ),
  ),
)
const LADDER_PARTS = [
  ...e.s2.map((s) =>
    e.cyl([s * 0.26, 1.75, 0], [0.028, 0.028, 3.5, 8], e.mat('#4e2b1d', 0.62), true),
  ),
  ...[0.4, 0.9, 1.4, 1.9, 2.4, 2.9, 3.3].map((ry) =>
    e.cyl([0, ry, 0], [0.02, 0.02, 0.52, 8], e.mat('#633826', 0.62), e.rz90),
  ),
]
const TRIPOD_LEG = e.mat('#3b2218', 0.6)
const TELESCOPE_TRIPOD = [
  ...e
    .ringA(3)
    .map((a) =>
      e.cyl([Math.cos(a) * 0.22, 0.54, Math.sin(a) * 0.22], [0.024, 0.032, 1.15, 10], TRIPOD_LEG, [
        [Math.sin(a) * 0.24, 0, -Math.cos(a) * 0.24],
        true,
      ]),
    ),
  e.cyl([0, 1.1, 0], [0.095, 0.11, 0.12, 14], { ...e.brass, roughness: 0.22 }),
]
const LENS_MAT = e.glow('#93c5fd', '#3b82f6', 0.45, { roughness: 0.1, clearcoat: 1 })
const TELESCOPE_TUBE = [
  e.cyl(undefined, [0.082, 0.11, 0.98, 18], { ...e.brass, metalness: 0.88, roughness: 0.22 }, true),
  e.cyl([0, 0.56, 0], [0.045, 0.068, 0.28, 14], e.brightBrass),
  e.cyl([0, -0.52, 0], [0.125, 0.115, 0.16, 18], e.met('#92400e', 0.86, 0.24)),
  ...e.s2.map((s) => e.cyl([s * 0.095, 0.44, 0], [0.028, 0.028, 0.04, 10], e.brightBrass, e.rz90)),
  e.cir([0, -0.6, 0], [0.11, 16], LENS_MAT, e.rxp90),
]
const CARAFE_MAT = e.glow('#2dd4bf', '#0d9488', 0.62, { roughness: 0.14, clearcoat: 0.9 })
const IVY_MATS = ['#146450', '#0f4f40'].map((c) => e.mat(c, 0.78, { side: DoubleSide }))
const FERN_MATS = ['#0f6a5e', '#145348'].map((c) =>
  e.glow(c, '#0d9488', 0.26, { roughness: 0.74, side: DoubleSide }),
)
const FERN_S = [0.85, 0.78, 0.85] as const
const IVY_S = [0.45, 0.42, 0.45] as const

function ConservatoryBaskets({ fernGeo }: { fernGeo: BufferGeometry }) {
  return (
    <group>
      {[-5.6, 5.6].flatMap((x) =>
        [-4.2, 2.4].map((z) => (
          <GroupParts
            key={`${x}-${z}`}
            pos={[x, 3.85, z]}
            parts={[
              ...BASKET_PARTS,
              ...e
                .ringA(6)
                .map((a, bi) =>
                  e.g(fernGeo, [0, -0.46, 0], FERN_MATS[bi % 2], [[0.45, a, 0], false, FERN_S]),
                ),
            ]}
          />
        )),
      )}
      {e.s2.flatMap((s) =>
        [0.7, 1.4, 2.1, 2.8, 3.45].map((py, idx) => (
          <GroupParts
            key={`ivy-${s}-${py}`}
            pos={[s * 7.4, py, -6.92 + Math.sin(idx * 1.4) * 0.1]}
            parts={e
              .ringA(3, idx * 0.8)
              .map((a, bi) =>
                e.g(fernGeo, undefined, IVY_MATS[bi % 2], [[0.45, a, 0.2], false, IVY_S]),
              )}
          />
        )),
      )}
    </group>
  )
}

function ParlorTeaCart({
  woodTex,
  flameGeo,
}: {
  woodTex: CanvasTexture
  flameGeo: BufferGeometry
}) {
  const shelfMat = e.tex(woodTex, 0.54)
  const urnBrass = { ...e.brass, roughness: 0.22 }
  const cupMat = e.mat('#e6dcc9', 0.4)
  const rimCup = e.mat('#f5efe4', 0.35)
  const legBrass = { ...e.brass, metalness: 0.85 }
  return (
    <GroupParts
      pos={[5.85, 0, -5.2]}
      rot={[0, -0.55, 0]}
      parts={[
        ...[0.24, 0.78].map((ty) => e.box([0, ty, 0], [0.78, 0.06, 0.52], shelfMat, e.cr)),
        ...e.corners(0.34, 0.22, (lx, lz) => [
          e.cyl([lx, 0.45, lz], [0.02, 0.02, 0.82, 8], legBrass),
          e.tor([lx, 0.095, lz], [0.085, 0.016, 6, 14], e.brass, e.ry90),
          e.cyl([lx, 0.095, lz], [0.02, 0.02, 0.03, 8], e.brightBrass, e.rz90),
        ]),
        e.cyl([-0.38, 0.9, 0], [0.016, 0.016, 0.46, 8], e.brightBrass, e.rxp90),
        e.cyl([-0.16, 1.05, 0], [0.032, 0.05, 0.1, 10], urnBrass),
        ...[-0.08, 0.1].flatMap((tz) => [
          e.cyl([0.06, 0.82, tz], [0.065, 0.045, 0.015, 12], cupMat),
          e.cyl([0.06, 0.858, tz], [0.042, 0.028, 0.06, 12], rimCup),
        ]),
        e.cyl([0.24, 0.86, 0], [0.032, 0.055, 0.1, 10], urnBrass),
        e.cyl([0.24, 0.95, 0], [0.022, 0.025, 0.1, 10], e.mat('#e6dcc9', 0.55)),
        e.sph([-0.16, 0.92, 0], [0.1, 14, 12], CARAFE_MAT),
        e.g(flameGeo, [0.24, 1.0, 0], e.glow('#f59e0b', '#d97706', 1.55)),
      ]}
    />
  )
}

/** 5. Room-Specific Signature Architectural & Props Dressing tailored to each Manor Wing. */
export function WingSignatureDressing(p: { shift: number; woodTex: CanvasTexture }) {
  const res = useMemo(
    () => ({
      flameGeo: createSculptedFlameGeometry(0.036, 0.11),
      bannerTex: createManorBannerTexture(),
      fernGeo: createFernFrondGeometry(),
    }),
    [],
  )
  useDispose(res)

  if (p.shift === 2) {
    return <ConservatoryBaskets fernGeo={res.fernGeo} />
  }
  if (p.shift === 3) {
    return (
      <GroupParts parts={LIBRARY_PARTS}>
        <GroupParts pos={[2.72, 0, -6.78]} rot={[-0.17, 0, 0]} parts={LADDER_PARTS} />
      </GroupParts>
    )
  }
  if (p.shift === 4) {
    const rodMat = e.met('#b45309', 0.85, 0.25)
    const bMat = e.texGlow(res.bannerTex, '#fbbf24', 0.14)
    return (
      <GroupParts
        parts={e.s2.flatMap((s) => [
          e.cyl([s * 2.58, 3.27, -7.42], [0.032, 0.032, 0.92, 8], rodMat, e.rz90),
          e.box([s * 2.58, 2.6, -7.4], [0.74, 1.32, 0.03], bMat),
        ])}
      />
    )
  }
  if (p.shift === 5) {
    return (
      <group>
        {e.s2.map((s) => (
          <GroupParts
            key={`scope-${s}`}
            pos={[s * 4.35, 0, -6.75]}
            rot={[0, -s * 0.2, 0]}
            parts={TELESCOPE_TRIPOD}
          >
            <GroupParts pos={[0, 1.28, -0.05]} rot={[0.55, 0, 0]} parts={TELESCOPE_TUBE} />
          </GroupParts>
        ))}
      </group>
    )
  }
  return <ParlorTeaCart woodTex={p.woodTex} flameGeo={res.flameGeo} />
}
