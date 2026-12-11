import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { BufferGeometry, CanvasTexture, Group, PointLight } from 'three'
import type { MeshPartSpec } from '../../../shared/scene/meshParts.tsx'
import {
  createGothicFireplaceArchGeometry,
  createOpenBookGeometry,
  createScrollCorbelGeometry,
} from '../geometries/furniture.ts'
import {
  createQuillFeatherGeometry,
  createSculptedFlameGeometry,
} from '../geometries/primitives.ts'
import { createSpectralFlameShaderMaterial } from '../shaders.ts'
import { createSpellbookPageTexture, createSteamerTrunkTexture } from '../textures/decor.ts'
import { createGothicRoseWindowTexture } from '../textures/windowsAndPortraits.ts'
import {
  env as e,
  GeoMeshes,
  GroupParts,
  OctaSwarm,
  useDispose,
  type WoodProps,
} from './envMaterials.tsx'

const GRATE_MAT = e.met('#241e2e', 0.82, 0.35)
const CANDLE_CUP = e.met('#92400e', 0.82, 0.26)
const CANDLE_FLAME = e.glow('#f59e0b', '#d97706', 1.6)
const WAX_MAT = e.mat('#bfb39f', 0.58)
const HEARTH_STATIC = [
  e.box([0, 1.05, -0.22], [2.1, 1.85, 0.22], e.mat('#120d18', 0.98)),
  ...[-0.55, -0.28, 0, 0.28, 0.55].map((gx) =>
    e.cyl([gx, 0.36, 0.56], [0.016, 0.016, 0.36, 8], GRATE_MAT),
  ),
  e.cyl([0, 0.48, 0.56], [0.02, 0.02, 1.24, 8], GRATE_MAT, e.rz90),
  e.box([0, 0.26, 0.26], [1.38, 0.14, 0.42], e.glow('#c2410c', '#ea580c', 1.2, 0.7)),
  e.cyl([-0.24, 0.4, 0.26], [0.1, 0.12, 1.1, 8], e.mat('#27120a', 0.95), [0, 0.22, Math.PI / 2]),
  e.cyl([0.22, 0.44, 0.3], [0.095, 0.11, 1.0, 8], e.mat('#2f160c', 0.95), [0, -0.32, Math.PI / 2]),
  e.tor([0, 2.76, 0.654], [0.18, 0.022, 8, 22], e.met('#b45309', 0.85, 0.25)),
  e.tor([0, 3.55, 0.59], [0.76, 0.06, 10, 28], e.met('#2c2238', 0.78, 0.35)),
  ...e.s2.flatMap((s) => [
    e.cyl([s * 1.25, 2.48, 0.5], [0.1, 0.14, 0.08, 14], CANDLE_CUP),
    e.cyl([s * 1.25, 2.67, 0.5], [0.065, 0.075, 0.34, 12], WAX_MAT),
    e.sph([s * 1.25, 2.88, 0.5], [0.052, 10, 10], CANDLE_FLAME),
  ]),
]

/** Sculpted Gothic Pointed-Arch Stone Fireplace with firebox cutout, corbels & GLSL flames. */
export function CozyFireplace(
  p: WoodProps & {
    stoneTex: CanvasTexture
    stoneBump: CanvasTexture
    corbelGeo: BufferGeometry
    clockFaceTex: CanvasTexture
    witchingHour: boolean
  },
) {
  const flameRef = useRef<Group>(null)
  const lightRef = useRef<PointLight>(null)
  const res = useMemo(
    () => ({
      roseTex: createGothicRoseWindowTexture(),
      archGeo: createGothicFireplaceArchGeometry(),
      mainFlameGeo: createSculptedFlameGeometry(0.38, 1.02),
      sideFlameGeo: createSculptedFlameGeometry(0.23, 0.7),
      mainFlameMat: createSpectralFlameShaderMaterial('#fff6cc', '#ea580c'),
      sideFlameMat: createSpectralFlameShaderMaterial('#ccfbf1', '#0d9488'),
    }),
    [],
  )
  useDispose(res)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    res.mainFlameMat.uniforms.uTime.value = t
    res.sideFlameMat.uniforms.uTime.value = t * 1.15 + 1.4
    res.mainFlameMat.uniforms.uOuterColor.value.set(p.witchingHour ? '#9333ea' : '#ea580c')
    res.mainFlameMat.uniforms.uInnerColor.value.set(p.witchingHour ? '#f5d0fe' : '#fff6cc')
    if (flameRef.current) {
      flameRef.current.scale.set(
        1 + Math.sin(t * 10) * 0.06,
        1 + Math.sin(t * 14.5) * 0.12,
        1 + Math.cos(t * 12) * 0.06,
      )
      flameRef.current.rotation.y = Math.sin(t * 6.5) * 0.1
    }
    if (lightRef.current) {
      lightRef.current.intensity = 13.2 + Math.sin(t * 4.2) * 0.75 + Math.cos(t * 6.8) * 0.4
    }
  })

  const wd = e.wd(p)
  const st = e.st(p.stoneTex, p.stoneBump)
  const clockWood = wd([0.54, 0.02])
  const roseGlow = e.texGlow(res.roseTex, '#ffffff', p.witchingHour ? 1.15 : 0.72, 0.25)
  return (
    <GroupParts
      pos={[0, 0, -7.22]}
      parts={[
        e.box([0, 3.42, -0.02], [3.22, 2.55, 1.1], st([0.92, 0.08]), e.cr),
        e.box([0, 0.11, 0.45], [3.78, 0.22, 1.08], st([0.9, 0.06, '#6e6975']), e.cr),
        e.box([0, 2.26, 0.42], [3.74, 0.22, 0.88], wd(0.58), e.cr),
        e.box([0, 2.39, 0.44], [3.88, 0.08, 0.96], wd([0.52, 0.025, '#b8988a']), true),
        e.box([0, 2.66, 0.5], [0.66, 0.44, 0.28], clockWood, true),
        e.cyl([0, 2.88, 0.5], [0.26, 0.26, 0.26, 20], { ...clockWood, roughness: 0.5 }, [
          e.rxp90,
          true,
        ]),
        ...HEARTH_STATIC,
        e.g(res.archGeo, [0, 0.14, 0.25], st([0.88, 0.08, '#8a8494']), e.cr),
        ...e.s2.map((s) => e.g(p.corbelGeo, [s * 1.35, 1.98, 0.56], wd(0.64), [e.ryn90, true])),
        e.cir([0, 3.55, 0.59], [0.74, 24], roseGlow),
        e.cir([0, 2.76, 0.648], [0.175, 22], e.tex(p.clockFaceTex, 0.45)),
      ]}
    >
      <GroupParts
        gRef={flameRef}
        pos={[0, 0.34, 0.28]}
        parts={[
          { geo: res.mainFlameGeo, material: res.mainFlameMat },
          ...e.s2.map((s) =>
            e.g(res.sideFlameGeo, [s * 0.26, 0.02, 0.05], undefined, {
              material: res.sideFlameMat,
              rot: [0, -s * 0.5, -s * 0.18],
            }),
          ),
        ]}
      />
      <OctaSwarm
        count={12}
        color="#5eead4"
        update={(d, i, t) => {
          const ph = (t * 0.6 + i / 12) % 1
          d.position.set(
            Math.sin(t * 2.8 + i * 2.1) * 0.42,
            0.45 + ph * 1.25,
            0.44 + Math.cos(t * 2.2 + i) * 0.12,
          )
          d.scale.setScalar(Math.sin(ph * Math.PI) * 0.04)
        }}
      />
      <pointLight
        ref={lightRef}
        {...e.pt(p.witchingHour ? '#a855f7' : '#f59e42', 13.5, 13, [0, 1.45, 1.45])}
        decay={1.6}
      />
    </GroupParts>
  )
}

const IRON_25 = e.met('#252030', 0.82, 0.35)
const TOOL_STAND_PARTS: readonly MeshPartSpec[] = [
  e.cyl([0, 0.03, 0], [0.18, 0.21, 0.06, 14], e.iron, true),
  e.cyl([0, 0.56, 0], [0.02, 0.024, 1.06, 8], e.iron, true),
  e.tor([0, 1.1, 0], [0.065, 0.016, 8, 16], e.amberBrass),
  ...e.s2.flatMap((s) => [
    e.cyl([s * 0.08, 0.5, 0.05], [0.012, 0.012, 0.84, 6], IRON_25),
    e.cyl([s * 0.08, 0.94, 0.05], [0.022, 0.018, 0.12, 8], e.amberBrass),
  ]),
  e.box([0.08, 0.06, 0.05], [0.12, 0.14, 0.02], e.met('#252030', 0.8, 0.38)),
]
const LOG_PARTS = [
  [0.16, 0],
  [0.16, 0.16],
  [0.16, -0.16],
  [0.3, 0.08],
  [0.3, -0.08],
  [0.42, 0],
].map(([y, z], i) =>
  e.cyl([0, y, z], [0.075, 0.082, 0.68, 8], e.mat(i % 2 === 0 ? '#4d2b18' : '#3d2113', 0.92), [
    [0, 0.08 * (i - 2), Math.PI / 2],
    true,
  ]),
)

/** Wrought-iron Fireplace Tools Stand, Split Firewood Log Cradle & Braided Hearth Rug. */
export function FireplaceFiresideAccessories({ runnerTex }: { runnerTex: CanvasTexture }) {
  const arcRot = [0, Math.PI / 2, Math.PI] as const
  return (
    <group>
      <GeoMeshes
        items={[
          e.cir([0, 0.018, -6.24], [0.92, 28, 0, Math.PI], e.tex(runnerTex, 0.94), {
            rot: e.rx90,
            receiveShadow: true,
          }),
          e.rng([0, 0.022, -6.24], [0.78, 0.88, 28, 1, 0, Math.PI], e.mat('#92400e', 0.95), e.rx90),
        ]}
      />
      <GroupParts pos={[2.22, 0, -7.12]} parts={TOOL_STAND_PARTS} />
      <GroupParts
        pos={[-2.28, 0, -7.12]}
        rot={[0, 0.25, 0]}
        parts={[
          ...LOG_PARTS,
          ...e.s2.map((s) =>
            e.arc([s * 0.22, 0.24, 0], [0.26, 0.024, 8, 16, Math.PI], e.iron, arcRot),
          ),
        ]}
      />
    </group>
  )
}

const PILASTER_ZS = [-5.35, -0.35, 4.15]
const SCONCE_ZS = [-5.35, 4.15]
const HERB_ANGLES = e.ringA(5)
const HERB_TIE = e.met('#c89643', 0.78, 0.34)
const TWINE_MAT = e.mat('#854d27', 0.9)

function herbBundleParts(idx: number): MeshPartSpec[] {
  const pair = idx % 2 === 0 ? ['#6b428a', '#4f3269'] : ['#2f6656', '#234f42']
  return [
    e.cyl([0, -0.13, 0], [0.014, 0.014, 0.22, 8], TWINE_MAT),
    ...HERB_ANGLES.map((a, si) =>
      e.cap(
        [Math.cos(a) * 0.042, -0.35 - (si % 2) * 0.03, Math.sin(a) * 0.042],
        [0.034, 0.24, 5, 8],
        e.mat(pair[si % 2], 0.88),
        [[Math.sin(a) * 0.16, a, -Math.cos(a) * 0.16], true],
      ),
    ),
    e.tor([0, -0.21, 0], [0.062, 0.016, 6, 14], HERB_TIE, e.rxp90),
  ]
}

/** Overhead Hand-Hewn Wall Timber Beams, S-Scroll Corbels, Pilasters & Hanging Herb Bundles. */
export function VictorianMillworkAndBeams(p: WoodProps) {
  const herbRefs = useRef<(Group | null)[]>([])
  const res = useMemo(
    () => ({
      sconceGeo: e.tube([0, -0.16, 0, 0, -0.05, 0.18, 0, 0.08, 0.24], 0.026, 0.018, [12, 8]),
      corbelGeo: createScrollCorbelGeometry(),
    }),
    [],
  )
  useDispose(res)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    herbRefs.current.forEach((g, i) => {
      if (g) {
        g.rotation.z = Math.sin(t * 1.4 + i * 1.7) * 0.05
      }
    })
  })

  const wd = e.wd(p)
  const beamMat = wd(0.72)
  const pilMat = wd([0.64, 0.025])
  const corbelMat = { ...pilMat, roughness: 0.62 }
  const cupMat = e.met('#3b2b3d', 0.82, 0.32)
  const glowMat = e.glow('#f59e0b', '#d97706', 1.45, 0.22)
  return (
    <GroupParts
      parts={[
        e.box([0, 4.35, -7.36], [16.2, 0.3, 0.36], beamMat, true),
        ...e.s2.map((s) => e.box([s * 7.74, 4.02, 0], [0.34, 0.28, 15.2], beamMat, true)),
        ...PILASTER_ZS.flatMap((pz) =>
          e.s2.flatMap((s) => [
            e.cyl([s * 7.85, 2.02, pz], [0.1, 0.12, 4.02, 8], pilMat, true),
            e.g(res.corbelGeo, [s * 7.81, 3.7, pz], corbelMat, [[0, s < 0 ? 0 : Math.PI, 0], true]),
          ]),
        ),
        ...SCONCE_ZS.flatMap((sz) =>
          e.s2.flatMap((s) => [
            e.cyl([s * 7.76, 2.58, sz], [0.09, 0.11, 0.22, 10], cupMat),
            e.sph([s * 7.52, 2.78, sz], [0.11, 12, 12], glowMat),
            e.g(res.sconceGeo, [s * 7.76, 2.6, sz], e.amberBrass, s < 0 ? e.ry90 : e.ryn90),
          ]),
        ),
      ]}
    >
      {[-2.8, 3.28, -6.15].map((hx, idx) => (
        <GroupParts
          key={`herb-${hx}`}
          gRef={(el) => {
            herbRefs.current[idx] = el
          }}
          pos={[hx, 4.18, -7.25]}
          parts={herbBundleParts(idx)}
        />
      ))}
    </GroupParts>
  )
}

const KEY_PARTS = [
  e.tor(undefined, [0.032, 0.01, 6, 12]),
  e.cyl([0, -0.08, 0], [0.009, 0.009, 0.12, 6]),
  e.box([0.02, -0.12, 0], [0.035, 0.024, 0.01]),
]
const JAR_PHYS = e.glass('#fef3c7', 0.32, { metalness: 0, clearcoat: 0.8, depthWrite: true })
const JAR_PTS = [0, 0, 0.12, 0.01, 0.15, 0.1, 0.14, 0.22, 0.09, 0.29, 0.1, 0.33]

/** Cozy Entryway Storytelling Vignettes: Ledger Lectern, Key Rack & Steamer Trunk. */
export function EntrywayStoryVignettes(p: WoodProps) {
  const keysRef = useRef<Group>(null)
  const assets = useMemo(
    () => ({
      bookGeo: createOpenBookGeometry(),
      pageTex: createSpellbookPageTexture(),
      trunkTex: createSteamerTrunkTexture(),
      jarGeo: e.lathe(JAR_PTS, { curveSteps: 14, radialSegments: 16 }),
      quillGeo: createQuillFeatherGeometry(),
    }),
    [],
  )
  useDispose(assets)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    keysRef.current?.children.forEach((child, i) => {
      child.rotation.z = Math.sin(t * 1.8 + i * 0.9) * 0.07
    })
  })

  const strapMat = e.mat('#24130f', 0.72)
  return (
    <group>
      <GroupParts
        pos={[-6.45, 0, 6.25]}
        rot={[0, 0.65, 0]}
        castShadow
        parts={[
          e.cyl([0, 0.06, 0], [0.28, 0.34, 0.12, 16], e.mat('#321b16', 0.65), {
            receiveShadow: true,
          }),
          e.cyl([0, 0.56, 0], [0.075, 0.11, 0.92, 14], e.mat('#42241c', 0.6)),
        ]}
      >
        <GroupParts
          pos={[0, 1.05, 0]}
          rot={[0.32, 0, 0]}
          parts={[
            e.box(undefined, [0.82, 0.06, 0.54], e.wd(p)([0.52, 0.02]), true),
            e.cyl([0.3, 0.06, -0.14], [0.04, 0.05, 0.07, 10], e.amberBrass),
            e.g(assets.bookGeo, [0, 0.055, 0], e.tex(assets.pageTex, 0.72), {
              scale: 0.92,
              castShadow: true,
            }),
            e.g(assets.quillGeo, [0.31, 0.09, -0.14], e.mat('#f1f5f9', 0.55), [0.18, 0.2, -0.26]),
          ]}
        />
      </GroupParts>
      <GroupParts
        pos={[-7.84, 2.28, 5.38]}
        rot={e.ry90}
        parts={[
          e.box(undefined, [1.1, 0.58, 0.08], e.mat('#3a2019', 0.64), true),
          e.box([0, 0, 0.045], [0.98, 0.46, 0.02], e.mat('#581c36', 0.88)),
        ]}
      >
        <GroupParts gRef={keysRef} pos={[0, 0.06, 0.075]} defaultMat={e.goldBrass}>
          {[-0.36, -0.22, -0.07, 0.07, 0.22, 0.36].map((kx) => (
            <GroupParts
              key={`key-${kx}`}
              pos={[kx, 0, 0]}
              parts={KEY_PARTS}
              defaultMat={e.goldBrass}
            />
          ))}
        </GroupParts>
      </GroupParts>
      <GroupParts
        pos={[6.15, 0, 6.42]}
        rot={[0, -0.45, 0]}
        parts={[
          e.box([0, 0.3, 0], [1.18, 0.6, 0.66], e.tex(assets.trunkTex, 0.62), e.cr),
          ...e.s2.map((s) => e.box([s * 0.36, 0.32, 0], [0.09, 0.64, 0.69], strapMat)),
          e.box([0, 0.56, 0.34], [0.14, 0.12, 0.04], e.goldBrass),
          e.sph([-0.24, 1.04, 0.04], [0.042, 8, 8], e.glow('#5eead4', '#2dd4bf', 1.8)),
          e.cyl(
            [0, 0.6, 0],
            [0.33, 0.33, 1.18, 16, 1, false, 0, Math.PI],
            e.tex(assets.trunkTex, 0.58),
            [e.rz90, true],
          ),
          e.g(assets.jarGeo, [-0.24, 0.88, 0.04], JAR_PHYS),
        ]}
      />
    </group>
  )
}
