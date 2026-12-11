import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { type CanvasTexture, type Group, RepeatWrapping } from 'three'
import { createVictorianLampPostGeometry } from '../geometries/furniture.ts'
import {
  createBatSilhouetteGeometry,
  createMapleLeafGeometry,
  createRibbedPumpkinGeometry,
  createSculptedFlameGeometry,
} from '../geometries/primitives.ts'
import { createSoftLightPoolMaterial } from '../shaders.ts'
import { dotFill, drawTex } from '../textures/canvasUtils.ts'
import { createTavernSignboardTexture } from '../textures/signage.ts'
import { drawStaggeredGrid } from '../textures/surfaces.ts'
import { env as e, GroupParts, OctaSwarm, useDispose, useInstancedFrame } from './envMaterials.tsx'

/** Procedural wet moonlit cobblestone texture for the exterior manor courtyard terrace. */
const createCobbleTexture = (): CanvasTexture =>
  drawTex(
    512,
    512,
    (ctx) => {
      drawStaggeredGrid(ctx, [512, 512], {
        bg: '#0e0c18',
        cols: 8,
        rows: 10,
        inset: 3,
        shades: ['#232034', '#1d1b2c', '#2a263d', '#191726', '#262336'],
        colMul: 5,
        radius: 8,
        highlight: 'rgba(130, 160, 220, 0.08)',
      })
      for (let i = 0; i < 40; i++) {
        dotFill(ctx, [(i * 89) % 512, (i * 137) % 512, 10 + (i % 12)], 'rgba(20, 95, 82, 0.14)')
      }
    },
    { wrapS: RepeatWrapping, wrapT: RepeatWrapping, repeat: [6, 6] },
  )

const AUTUMN_TREES: readonly [number, number, number][] = [
  [-11.55, -3.5, 0.4],
  [11.55, -3.5, -2.5],
  [-11.45, 4.8, 1.2],
  [11.45, 4.8, -1.4],
]
const TREE_CANOPIES: readonly [number, number, number, number, string][] = [
  [0.62, 4.2, 0.42, 1.12, '#7c2d12'],
  [-0.45, 3.85, -0.32, 0.96, '#6b1d36'],
  [0.12, 4.72, -0.1, 0.9, '#9a3412'],
  [-0.1, 3.45, 0.55, 0.72, '#5e1a36'],
]
const PUMPKINS: readonly [number, number, number, number, number][] = [
  [-2.28, -0.22, 8.2, 0.24, 0.25],
  [-2.52, -0.29, 8.82, 0.16, -0.4],
  [2.28, -0.22, 8.2, 0.22, -0.3],
  [2.54, -0.3, 8.78, 0.15, 0.35],
]
const PUMPKIN_EYE = e.glow('#fef08a', '#f59e0b', 1.75)
const PUMPKIN_EYES = e.s2.map((s) =>
  e.con([s * 0.36, 0.16, 0.94], [0.14, 0.22, 3], PUMPKIN_EYE, [0, 0, -s * 0.2]),
)
const HORIZON_MAT = e.mat('#100d20', 0.98)
const TOWER_MAT = e.mat('#0e0b1c', 0.98)
const HORIZON_PARTS = [
  ...[-12, -3, 7, 15].map((hx, i) =>
    e.sph([hx, 0, (i % 2 === 0 ? 0 : -2) - 19.5], [4.8, 16, 12], HORIZON_MAT, {
      scale: [1.8, 0.65, 1],
    }),
  ),
  e.cyl([8.2, 1.8, -22], [0.9, 1.1, 4.5, 8], TOWER_MAT),
  e.con([8.2, 5.4, -22], [1.15, 2.8, 8], TOWER_MAT),
  e.b(['plane', [0.24, 0.44]], { color: '#d97706' }, [8.2, 3.0, -21.08]),
]
const BARK_MAT = e.mat('#2e1d1a', 0.9)
const BARK_DARK = e.mat('#2b1b18', 0.9)
const PUMPKIN_MAT = e.glow('#c2410c', '#ea580c', 0.34, 0.56)
const BRANCH_PTS = [0, 0, 0, 0.12, 1.2, 0.1, -0.08, 2.5, -0.08, 0.35, 3.5, 0.25, 0.75, 4.1, 0.45]
const STEM_PTS = [0, 0.62, 0, 0.06, 0.92, 0.04, 0.18, 1.12, -0.04, 0.24, 1.18, -0.1]
const CANOPY_S = [1.08, 0.86, 1.05] as const

/** 4. Expansive Exterior Haunted Manor Diorama: Courtyard, Trees, Pumpkins, Bats & Horizon. */
export function ExpansiveExteriorDiorama(p: {
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
}) {
  const res = useMemo(
    () => ({
      cobbleTex: createCobbleTexture(),
      branchGeo: e.tube(BRANCH_PTS, 0.34, 0.05, [10, 9]),
      pumpkinGeo: createRibbedPumpkinGeometry(),
      pumpkinStemGeo: e.tube(STEM_PTS, 0.16, 0.06, [6, 6]),
      batGeo: createBatSilhouetteGeometry(),
    }),
    [],
  )
  useDispose(res)

  const batsRef = useInstancedFrame(6, (d, i, t) => {
    const a = t * (0.45 + i * 0.06) + i * 1.1
    d.position.set(
      Math.sin(a) * (6.5 + (i % 3) * 2.2),
      4.4 + Math.cos(a * 1.6 + i) * 0.75,
      -11.2 - (i % 3) * 1.2,
    )
    d.rotation.set(-0.35, Math.cos(a) > 0 ? 0.25 : -0.25, Math.sin(t * 14 + i * 2) * 0.32)
    d.scale.set(0.36, 0.26, 0.36)
  })

  const st = e.st(p.mossStoneTex, p.mossStoneBump)
  const postMat = e.stone(p.mossStoneTex, undefined, 0.84)
  const capStone = { map: p.mossStoneTex, color: '#b4b2c8', roughness: 0.82 }
  const ballStone = { map: p.mossStoneTex, color: '#c4c2d8', roughness: 0.76 }
  const cobbleMat = { map: res.cobbleTex, roughness: 0.62, metalness: 0.14 }
  const stemMat = e.mat('#3f6212', 0.86)

  return (
    <GroupParts
      parts={[
        e.plane([0, -0.404, 0.8], [32, 26], cobbleMat, { rot: e.rx90, receiveShadow: true }),
        ...e.s2.flatMap((s) => [
          e.box([s * 10.4, -0.1, 0.8], [0.55, 0.68, 18.5], st(0.88), e.cr),
          e.box([s * 10.4, 0.26, 0.8], [0.68, 0.1, 18.7], capStone),
          ...[-8.8, 0, 8.8].flatMap((pz) => [
            e.cyl([s * 10.4, 0.5, 0.8 + pz], [0.32, 0.38, 0.36, 8], postMat, true),
            e.sph([s * 10.4, 0.78, 0.8 + pz], [0.18, 10, 8], ballStone),
          ]),
        ]),
        ...HORIZON_PARTS,
      ]}
    >
      {AUTUMN_TREES.map(([tx, tz, yaw]) => (
        <GroupParts
          key={`tree-${tx}-${tz}`}
          pos={[tx, -0.45, tz]}
          rot={[0, yaw, 0]}
          parts={[
            e.g(res.branchGeo, undefined, BARK_MAT, true),
            e.g(res.branchGeo, undefined, BARK_MAT, [[0, 2.15, 0.12], true, [0.74, 0.82, 0.74]]),
            e.g(res.branchGeo, undefined, BARK_DARK, [[0.08, 4.25, -0.1], true, [0.62, 0.7, 0.62]]),
            ...TREE_CANOPIES.map(([cx, cy, cz, r, col]) =>
              e.ico([cx, cy, cz], [r, 2], e.mat(col, 0.86), { scale: CANOPY_S, castShadow: true }),
            ),
          ]}
        />
      ))}
      {PUMPKINS.map(([px, py, pz, r, rotY]) => (
        <GroupParts
          key={`pumpkin-${px}-${pz}`}
          pos={[px, py, pz]}
          rot={[0, rotY, 0]}
          scale={r}
          parts={[
            ...PUMPKIN_EYES,
            e.g(res.pumpkinGeo, undefined, PUMPKIN_MAT, true),
            e.g(res.pumpkinStemGeo, undefined, stemMat),
          ]}
        />
      ))}
      <instancedMesh ref={batsRef} args={[res.batGeo, undefined, 6]} frustumCulled={false}>
        <meshStandardMaterial color="#18122b" roughness={0.8} />
      </instancedMesh>
      <OctaSwarm
        count={18}
        color="#fde68a"
        update={(d, i, t) => {
          const side = i % 2 === 0 ? -1 : 1
          const baseX = i < 10 ? side * 2.85 : side * 10.2
          const baseZ = i < 10 ? 8.45 : -1.5 + (i % 5) * 1.8
          const ph = t * (1.2 + (i % 4) * 0.25) + i * 1.3
          d.position.set(
            baseX + Math.sin(ph) * 0.95,
            1.4 + Math.cos(ph * 1.3) * 0.65,
            baseZ + Math.cos(ph * 0.8) * 0.95,
          )
          d.scale.setScalar(0.036 + Math.sin(t * 4 + i) * 0.018)
        }}
      />
    </GroupParts>
  )
}

const FENCE_IRON = e.met('#1a1726', 0.78, 0.4)
const LAMP_IRON = e.met('#211c2e', 0.82, 0.34)
const SIGN_IRON = e.met('#1f1b2b', 0.82, 0.36)
const LAMP_GLASS = e.glass('#f59e0b', 0.45, {
  emissive: '#d97706',
  emissiveIntensity: 0.85,
  roughness: 0.14,
  clearcoat: 0.85,
  metalness: 0,
})
const BRASS_84 = { ...e.brass, metalness: 0.84, roughness: 0.26 }
const BRASS_88 = { ...e.brass, metalness: 0.88, roughness: 0.22 }
const LAMP_PARTS = [
  e.cyl([0, 2.32, 0], [0.018, 0.018, 0.56, 8], BRASS_84, e.rz90),
  ...e
    .ringA(4, Math.PI / 4)
    .map((a) =>
      e.cyl([Math.cos(a) * 0.175, 2.84, Math.sin(a) * 0.175], [0.012, 0.012, 0.4, 6], LAMP_IRON, [
        Math.sin(a) * 0.12,
        0,
        -Math.cos(a) * 0.12,
      ]),
    ),
  e.con([0, 3.12, 0], [0.26, 0.22, 6], LAMP_IRON),
  e.sph([0, 3.26, 0], [0.04, 8, 8], BRASS_88),
  e.cyl([0, 2.84, 0], [0.2, 0.14, 0.38, 6], LAMP_GLASS),
]
const PIKE_TIP = e.met('#2a2438', 0.82, 0.35)
const FENCE_PARTS = [
  e.box([0, 1.35, 0], [16.8, 0.07, 0.07], FENCE_IRON),
  e.box([0, 0.45, 0], [16.8, 0.07, 0.07], FENCE_IRON),
  ...Array.from({ length: 19 }, (_, i) => -8.1 + i * 0.9).flatMap((fx) => [
    e.cyl([fx, 0.85, 0], [0.025, 0.025, 1.7, 6], FENCE_IRON),
    e.con([fx, 1.78, 0], [0.05, 0.16, 4], PIKE_TIP),
  ]),
]
const SIGN_POST_PARTS = [
  e.cyl([0, 1.42, 0], [0.07, 0.095, 2.84, 8], SIGN_IRON, true),
  e.cyl([0.72, 2.66, 0], [0.04, 0.04, 1.56, 8], SIGN_IRON, e.rz90),
]

/** Exterior Diorama Framing: Mossy Stone Steps, Streetlamps, Back Fence & Autumn Leaves. */
export function ExteriorDioramaFraming(p: {
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
}) {
  const signPivotRef = useRef<Group>(null)
  const res = useMemo(
    () => ({
      signTex: createTavernSignboardTexture(),
      lampPoolMat: createSoftLightPoolMaterial('#f59e0b', 0.2),
      lampPostGeo: createVictorianLampPostGeometry(),
      flameGeo: createSculptedFlameGeometry(0.06, 0.17),
      leafGeo: createMapleLeafGeometry(),
    }),
    [],
  )
  useDispose(res)

  useFrame(({ clock }) => {
    if (signPivotRef.current) {
      signPivotRef.current.rotation.x = Math.sin(clock.getElapsedTime() * 1.45) * 0.07
    }
  })

  const leavesRef = useInstancedFrame(24, (d, i, t) => {
    const x = (i % 2 === 0 ? -1 : 1) * (1.8 + ((i * 23) % 62) / 10)
    const z = 8.15 + ((i * 19) % 24) / 10
    const ph = i * 0.7
    const sc = 0.11 + (i % 3) * 0.04
    d.position.set(x + Math.sin(t * 0.4 + ph) * 0.04, -0.386, z)
    d.rotation.set(-Math.PI / 2, 0, i * 1.1 + Math.sin(t * 0.6 + ph) * 0.08)
    d.scale.set(sc, sc * 0.65, 1)
  })

  const st = e.st(p.mossStoneTex, p.mossStoneBump)
  const stepParts = [0, 1, 2].map((step) =>
    e.box(
      [0, -0.08 - step * 0.14, 8.05 + step * 0.46],
      [3.2 + step * 0.36, 0.14, 0.5],
      st([0.86, 0.04, step % 2 === 0 ? '#b8b4c8' : '#9c98ad']),
      e.cr,
    ),
  )
  const signFaceMat = e.texGlow(res.signTex, '#fbbf24', 0.42, 0.48)
  const postMat = e.met('#211c2e', 0.8, 0.36)
  const flameMat = { ...e.flame, emissiveIntensity: 1.85 }
  const chainMat = e.met('#b45309', 0.86, 0.24)

  return (
    <GroupParts parts={stepParts}>
      {e.s2.map((s) => (
        <GroupParts
          key={s}
          pos={[s * 2.85, -0.42, 8.45]}
          parts={[
            ...LAMP_PARTS,
            e.g(res.lampPostGeo, undefined, postMat, true),
            e.g(res.flameGeo, [0, 2.74, 0], flameMat),
            e.plane([0, 0.03, 0], [3.0, 3.0], undefined, {
              rot: e.rx90,
              material: res.lampPoolMat,
            }),
          ]}
        />
      ))}
      <GroupParts pos={[0, -0.4, -9.55]} parts={FENCE_PARTS} />
      <GroupParts pos={[-5.25, -0.4, 8.78]} rot={[0, 0.24, 0]} parts={SIGN_POST_PARTS}>
        <GroupParts
          gRef={signPivotRef}
          pos={[0.78, 2.62, 0]}
          parts={[
            ...e.s2.map((s) => e.cyl([s * 0.42, -0.14, 0], [0.014, 0.014, 0.28, 6], chainMat)),
            e.box([0, -0.62, 0], [1.48, 0.78, 0.07], e.mat('#2a192b', 0.7), true),
            e.plane([0, -0.62, 0.038], [1.42, 0.72], signFaceMat),
            e.plane([0, -0.62, -0.038], [1.42, 0.72], signFaceMat, e.ry180),
          ]}
        />
      </GroupParts>
      <instancedMesh ref={leavesRef} args={[res.leafGeo, undefined, 24]} frustumCulled={false}>
        <meshStandardMaterial color="#9a3412" roughness={0.86} />
      </instancedMesh>
    </GroupParts>
  )
}
