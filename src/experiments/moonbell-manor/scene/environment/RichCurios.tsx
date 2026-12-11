import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  type BufferGeometry,
  type CanvasTexture,
  DoubleSide,
  type Group,
  type Mesh,
} from 'three'
import {
  createFernFrondGeometry,
  createShrineChaliceGeometry,
  createShrinePedestalGeometry,
} from '../geometries/furniture.ts'
import { createSculptedFlameGeometry } from '../geometries/primitives.ts'
import { createArcaneSigilShaderMaterial } from '../shaders.ts'
import { createAlcoveTapestryTexture } from '../textures/decor.ts'
import { createShrineSealPlaqueTexture } from '../textures/signage.ts'
import { env as e, FixedGroup, GeoMeshes, GroupParts, useDispose } from './envMaterials.tsx'

const RIB_ANGLES = e.ringA(4, Math.PI / 4)
const VOTIVE_ANGLES = e.ringA(3)
const VOTIVE_WAX = e.mat('#e8decb', 0.55)
const VOTIVE_PARTS = VOTIVE_ANGLES.flatMap((a) => {
  const [x, z] = [Math.cos(a) * 0.48, Math.sin(a) * 0.48]
  return [
    e.cyl([x, -0.06, z], [0.055, 0.035, 0.04, 8], e.brass),
    e.cyl([x, 0.02, z], [0.028, 0.032, 0.14, 8], VOTIVE_WAX),
  ]
})
const PRESETS = {
  active: [0.95, 1.8, 1.2, 2.1, 1.85, 1.55, 1.45, 6.5],
  hint: [0.65, 1.25, 1.08, 1.55, 1.2, 0.95, 0.85, 4.4],
  idle: [0.1, 0.32, 0.88, 0.45, 0.35, 0.15, 0.12, 1.2],
} as const
const COLS_HI = ['#fef9c3', '#ffffff', '#e0f2fe', '#fef9c3', '#bae6fd'] as const
const COLS_LO = ['#a38954', '#d4c39c', '#94a3b8', '#b89452', '#7c8ea8'] as const
const RIB_PTS = [0.44, 0.14, 0, 0.46, 0.42, 0, 0.27, 0.68, 0, 0.44, 1.02, 0, 0.39, 1.18, 0]
const BRASS_88 = { ...e.brass, metalness: 0.88, roughness: 0.22 }
const RING_MAT = e.met('#d4a24c', 0.88, 0.22)
const FLAME_MAT = e.glow('#fef08a', '#f59e0b', 1.65)

/** Sculpted Victorian Celestial Blessing Shrine with buttress ribs, astrolabe & arcane sigil. */
export function SacredBlessingPedestal(p: {
  position: [number, number, number]
  targetActive: boolean
  blessHint: boolean
  runeStoneTex: CanvasTexture
  stoneBump: CanvasTexture
}) {
  const starRef = useRef<Group>(null)
  const ringARef = useRef<Mesh>(null)
  const ringBRef = useRef<Mesh>(null)
  const votivesRef = useRef<Group>(null)
  const beamRef = useRef<Mesh>(null)

  const res = useMemo(
    () => ({
      pedestalGeo: createShrinePedestalGeometry(),
      chaliceGeo: createShrineChaliceGeometry(),
      ribGeo: e.tube(RIB_PTS, 0.036, 0.018, [9, 6]),
      flameGeo: createSculptedFlameGeometry(0.034, 0.11),
      sealTex: createShrineSealPlaqueTexture(),
      sigilMat: createArcaneSigilShaderMaterial('#fef08a'),
    }),
    [],
  )
  useDispose(res)

  let mode: keyof typeof PRESETS = 'idle'
  if (p.targetActive) {
    mode = 'active'
  } else if (p.blessHint) {
    mode = 'hint'
  }
  const isHi = mode !== 'idle'
  const [seal, bowl, starScale, star, inner, ringA, ringB, light] = PRESETS[mode]
  const [bC, sC, iC, rAC, rBC] = isHi ? COLS_HI : COLS_LO

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (isHi) {
      res.sigilMat.uniforms.uTime.value = t * (p.targetActive ? 1.9 : 1.35)
      res.sigilMat.uniforms.uColor.value.set(p.targetActive ? '#fef9c3' : '#fde047')
      res.sigilMat.uniforms.uIntensity.value = p.targetActive ? 1.0 : 0.82
    } else {
      res.sigilMat.uniforms.uIntensity.value = 0.0
    }
    if (starRef.current) {
      starRef.current.position.y = 1.48 + Math.sin(t * 3.1) * 0.055
      starRef.current.rotation.y = t * (isHi ? 1.35 : 0.65)
    }
    if (ringARef.current) {
      ringARef.current.rotation.x = Math.PI / 2 + Math.sin(t * 1.5) * 0.35
      ringARef.current.rotation.z = t * (isHi ? 1.35 : 0.55)
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.y = -t * (isHi ? 1.75 : 0.7)
      ringBRef.current.rotation.x = 0.62 + Math.cos(t * 1.2) * 0.25
    }
    if (votivesRef.current) {
      votivesRef.current.rotation.y = -t * 0.45
      votivesRef.current.position.y = 1.26 + Math.sin(t * 2.4) * 0.03
    }
    if (beamRef.current) {
      beamRef.current.visible = isHi
      if (isHi) {
        beamRef.current.scale.set(0.92 + Math.sin(t * 4.5) * 0.1, 1, 0.92 + Math.sin(t * 4.5) * 0.1)
      }
    }
  })

  const st = e.st(p.runeStoneTex, p.stoneBump)
  const sealMat = e.texGlow(res.sealTex, '#fef08a', seal, 0.38)
  const ringAMat = e.glow(rAC, '#fde047', ringA, { metalness: 0.8, roughness: 0.4 })
  const ringBMat = e.glow(rBC, '#93c5fd', ringB, { metalness: 0.65, roughness: 0.4 })
  const beamBasic = e.fade('#fef08a', p.targetActive ? 0.18 : 0.1, {
    side: DoubleSide,
    blending: AdditiveBlending,
  })
  const sigilSize: [number, number] = p.targetActive ? [2.02, 2.02] : [1.8, 1.8]

  return (
    <FixedGroup
      pos={p.position}
      cylCol={[0.65, 0.56]}
      colPos={[0, 0.65, 0]}
      parts={[
        e.cyl([0, 0.075, 0], [0.52, 0.58, 0.15, 8], st(0.78), e.cr),
        e.tor([0, 0.15, 0], [0.48, 0.025, 6, 8], e.brass, e.rxp90),
        e.g(res.pedestalGeo, [0, 0.12, 0], st([0.72, 0.055]), e.cr),
        ...RIB_ANGLES.map((rotY) => e.g(res.ribGeo, undefined, BRASS_88, [[0, rotY, 0], true])),
        e.g(res.chaliceGeo, [0, 1.02, 0], BRASS_88, true),
        ...e.s2.flatMap((s) => {
          const rot: [number, number, number] = [0, s < 0 ? Math.PI : 0, 0]
          return [
            e.tor([0, 0.62, s * 0.33], [0.175, 0.022, 8, 22], RING_MAT, rot),
            e.cir([0, 0.62, s * 0.338], [0.165, 22], sealMat, rot),
          ]
        }),
        e.cir([0, 1.15, 0], [0.31, 18], e.glow(bC, '#fde047', bowl), e.rx90),
        e.plane([0, 0.04, 0], sigilSize, undefined, {
          rot: e.rx90,
          renderOrder: 3,
          visible: isHi,
          material: res.sigilMat,
        }),
      ]}
    >
      <GroupParts
        gRef={votivesRef}
        pos={[0, 1.26, 0]}
        parts={[
          ...VOTIVE_PARTS,
          ...VOTIVE_ANGLES.map((a) =>
            e.g(res.flameGeo, [Math.cos(a) * 0.48, 0.085, Math.sin(a) * 0.48], FLAME_MAT),
          ),
        ]}
      />
      <GroupParts
        gRef={starRef}
        pos={[0, 1.48, 0]}
        scale={starScale}
        parts={[
          e.oct(undefined, [0.18, 0], e.glow(sC, '#fef08a', star)),
          e.oct(undefined, [0.18, 0], e.glow(iC, '#93c5fd', inner), [
            [Math.PI / 4, Math.PI / 4, 0],
            false,
            0.78,
          ]),
          e.tor(undefined, [0.36, 0.02, 6, 22], ringAMat, { ref: ringARef }),
          e.tor(undefined, [0.28, 0.016, 6, 20], ringBMat, { ref: ringBRef }),
        ]}
      />
      <GeoMeshes
        items={[
          e.cyl([0, 1.95, 0], [0.26, 0.42, 1.9, 14, 1, true], undefined, {
            ref: beamRef,
            visible: false,
            basic: beamBasic,
          }),
        ]}
      />
      <pointLight {...e.pt('#fef08a', light, 5.5, [0, 1.65, 0])} />
    </FixedGroup>
  )
}

const CLOCHE_MAT = e.glass('#c7d2fe', 0.16)
const CLOCHE_PTS = [0.34, 0, 0.34, 0.42, 0.26, 0.64, 0.08, 0.74, 0, 0.77]
const ALCOVE_STATIC = [
  ...e.corners(0.42, 0.52, (lx, lz) =>
    e.cyl([lx, 0.1, lz], [0.06, 0.04, 0.2, 10], e.mat('#2a1612', 0.68), true),
  ),
  e.box([0, 0.54, 0], [1.02, 0.045, 1.28], e.met('#c89643', 0.84, 0.26)),
  e.cyl([0, 0.98, 0], [0.38, 0.42, 0.07, 18], e.mat('#581c87', 0.9), { receiveShadow: true }),
]

/** Sculpted Gothic Curio Pedestal Cabinets with turned legs, velvet pillow & blown-glass bell-jar cloche. */
export function CurioAlcoves(p: {
  shift: number
  alcoves: readonly [number, number, number][]
  woodTex: CanvasTexture
  woodBump: CanvasTexture
}) {
  const res = useMemo(
    () => ({
      clocheGeo: e.lathe(CLOCHE_PTS, { curveSteps: 6, radialSegments: 12 }),
      tapestryTex: createAlcoveTapestryTexture(),
    }),
    [],
  )
  useDispose(res)

  const wd = e.wd(p)
  const postWood = e.wood(p.woodTex, undefined, 0.56)
  const backWood = e.wood(p.woodTex, undefined, 0.6)
  const knobMat = e.met('#e6b04c', 0.88, 0.2)
  const tapMat = e.texGlow(res.tapestryTex, '#fbbf24', 0.22)
  const topMat = wd([0.5, 0.025, '#c4a696'])
  const woodParts = [
    e.box([0, 0.54, 0], [0.98, 0.72, 1.24], wd([0.6, 0.032]), e.cr),
    ...e.corners(0.48, 0.6, (cx, cz) =>
      e.cyl([cx, 0.54, cz], [0.048, 0.056, 0.74, 8], postWood, true),
    ),
    e.box([0, 0.92, 0], [1.12, 0.09, 1.4], topMat, true),
  ]

  return (
    <group>
      {p.alcoves.map((pos) => {
        const left = pos[0] < 0
        const side = left ? -1 : 1
        const rot = left ? e.ry90 : e.ryn90
        return (
          <FixedGroup
            key={`${p.shift}-alc-${pos[0]}-${pos[2]}`}
            pos={[pos[0], 0, pos[2]]}
            col={[0.52, 0.65, 0.68]}
            colPos={[0, 0.65, 0]}
            parts={[
              ...ALCOVE_STATIC,
              ...woodParts,
              e.sph([-side * 0.51, 0.66, 0], [0.045, 8, 8], knobMat),
              e.box([side * 0.56, 1.4, 0], [0.92, 0.8, 0.05], backWood, [rot, true]),
              e.plane([side * 0.53, 1.4, 0], [0.8, 0.68], tapMat, rot),
              e.g(res.clocheGeo, [0, 1.0, 0], CLOCHE_MAT),
            ]}
          />
        )
      })}
    </group>
  )
}

const ARCH_ANGLES = [0, 1, 2, 3].map((ai) => (ai / 4) * Math.PI)
const ORB_MAT = e.glass('#a78bfa', 0.84, {
  emissive: '#7c3aed',
  emissiveIntensity: 0.65,
  roughness: 0.08,
  clearcoat: 1,
  metalness: 0,
  depthWrite: true,
})
const ORRERY_STATIC = [
  e.cyl([0, 0.56, 0], [0.26, 0.34, 1.12, 12], e.mat('#321b16', 0.64), e.cr),
  e.cyl([0, 1.15, 0], [0.36, 0.32, 0.08, 16], e.mat('#4a2820', 0.55)),
  e.cyl([0, 1.24, 0], [0.04, 0.12, 0.14, 10], e.amberBrass),
  e.sph([0, 1.56, 0], [0.095, 14, 14], e.glow('#5eead4', '#14b8a6', 1.25)),
]
const BRASS_85 = { ...e.brass, metalness: 0.85, roughness: 0.25 }
const BIRDCAGE_PARTS = [
  e.cyl([0, 0.53, 0], [0.012, 0.012, 0.5, 8], e.met('#382d42', 0.82, 0.32)),
  e.cyl([0, -0.24, 0], [0.25, 0.2, 0.065, 16], { ...e.brass, metalness: 0.84, roughness: 0.26 }),
  e.tor([0, 0.24, 0], [0.24, 0.016, 6, 18], e.brass, e.rxp90),
  e.tor([0, 0.51, 0], [0.045, 0.012, 6, 12], { ...e.brightBrass, roughness: 0.22 }),
  ...e
    .ringA(8)
    .map((a) =>
      e.cyl([Math.cos(a) * 0.238, 0, Math.sin(a) * 0.238], [0.008, 0.008, 0.48, 6], BRASS_85),
    ),
  e.cyl([0, -0.08, 0], [0.012, 0.012, 0.42, 6], e.mat('#5c3620', 0.78), e.rz90),
]
const WIN_FERN_MATS = ['#0f766e', '#115e59'].map((c) =>
  e.glow(c, '#14b8a6', 0.32, { roughness: 0.72, side: DoubleSide }),
)
const IVY_MATS = ['#16654e', '#0f5140'].map((c) => ({
  color: c,
  roughness: 0.78,
  side: DoubleSide,
}))
const RING_BRASS = e.met('#b45309', 0.75, 0.32)
const POT_MAT = e.mat('#8c4228', 0.8)
const RIM_MAT = e.mat('#a14f32', 0.76)
const FERN_S = [0.38, 0.36, 0.38] as const
const WFERN_S = [0.38, 0.35, 0.38] as const
const MANTEL_CURIOS = [
  e.cyl([-0.78, 0.05, 0.05], [0.07, 0.11, 0.08, 12], e.amberBrass),
  e.box([0.78, 0.04, 0.02], [0.34, 0.08, 0.24], e.mat('#7f1d1d', 0.68), [[0, 0.18, 0], true]),
  e.box([0.8, 0.115, 0.02], [0.28, 0.07, 0.21], e.mat('#1e3a8a', 0.68), [[0, -0.14, 0], true]),
  e.cyl([0.74, 0.17, 0.04], [0.032, 0.032, 0.26, 8], e.mat('#d4c7b0', 0.82), [
    0,
    0.35,
    Math.PI / 2,
  ]),
  e.sph([-0.78, 0.14, 0.05], [0.13, 16, 14], ORB_MAT),
]
const HANDLE_PTS = [0, 0.82, 0, 0, 0.98, 0, 0.04, 1.05, 0, 0.095, 1.02, 0, 0.1, 0.95, 0]
const SPIDER_LEG_PTS = [0, 0, 0, 0.06, 0.045, 0.01, 0.115, -0.025, 0.02, 0.13, -0.07, 0.02]
const UMBRELLA_PTS = [0, 0, 0.068, 0.16, 0.056, 0.44, 0.032, 0.72, 0.014, 0.86]
const BROOM_PTS = [0.028, 0, 0.045, 0.08, 0.125, 0.24, 0.15, 0.38, 0, 0.39]
const SPIDER_EYES: readonly [number, boolean][] = [
  [-0.018, false],
  [0.018, false],
  [-0.008, true],
  [0.008, true],
]
const BRASS_84 = { ...e.brass, metalness: 0.84, roughness: 0.25 }
const UMBRELLA_MAT = { color: '#581c87', roughness: 0.72, sheen: 0.55, sheenColor: '#c4b5fd' }
const SPIDER_MAT = { color: '#3b1675', roughness: 0.55, sheen: 0.6, sheenColor: '#c4b5fd' }
const STAND_PARTS = [
  e.cyl([0, 0.34, 0], [0.22, 0.18, 0.68, 16], e.met('#3d241c', 0.25, 0.55), e.cr),
  e.tor([0, 0.68, 0], [0.22, 0.022, 8, 18], { ...e.brass, roughness: 0.22 }, e.rxp90),
]
const BROOM_PARTS = [
  e.cyl(undefined, [0.022, 0.024, 1.48, 10], e.mat('#5c3620', 0.78), true),
  ...[0.48, 0.56].map((by) => e.tor([0, by, 0], [0.052, 0.012, 6, 12], BRASS_84, e.rxp90)),
]
const LUGGAGE_PARTS = [
  e.box(undefined, [0.56, 0.28, 0.36], e.mat('#6b1f35', 0.68), true),
  ...e.s2.map((s) => e.box([s * 0.18, 0, 0], [0.04, 0.29, 0.37], e.mat('#2b1712', 0.72))),
  e.arc([0, 0.02, 0.185], [0.065, 0.012, 6, 12, Math.PI], e.brass),
]
const HATBOX_PARTS = [
  e.cyl(undefined, [0.18, 0.18, 0.16, 18], e.mat('#1f4954', 0.7), true),
  e.cyl([0, 0.06, 0], [0.19, 0.19, 0.045, 18], e.mat('#2a5e6b', 0.66)),
  e.tor(
    [0, 0, 0],
    [0.182, 0.012, 6, 18],
    { ...e.brass, metalness: 0.82, roughness: 0.26 },
    e.rxp90,
  ),
]
const SPIDER_HEAD = [
  e.sph([0, -0.055, 0.035], [0.04, 10, 10], e.mat('#241547', 0.52)),
  ...SPIDER_EYES.map(([x, sm]) =>
    e.sph(
      [x, -0.05 + (sm ? 0.014 : 0), 0.072],
      [sm ? 0.007 : 0.01, 6, 6],
      e.glow('#fef08a', '#fbbf24', 1.6),
    ),
  ),
  e.sph(undefined, [0.06, 12, 10], SPIDER_MAT),
]

function MantelAndWindowCurios({ fernGeo }: { fernGeo: BufferGeometry }) {
  const mantelIvy = [0, 1, 2, 3, 4].map((vi) =>
    e.g(
      fernGeo,
      [1.56 + vi * 0.04, 0.03 - vi * 0.12, 0.16 + Math.sin(vi * 1.4) * 0.03],
      IVY_MATS[vi % 2],
      [[1.95 + vi * 0.12, 0.4 + vi * 0.5, -0.35], false, FERN_S],
    ),
  )
  return (
    <>
      <GroupParts pos={[0, 2.44, -6.78]} parts={[...MANTEL_CURIOS, ...mantelIvy]} />
      {([-4.6, 4.6] as const).map((wx) => {
        const wi = wx < 0 ? 0 : 1
        const rA: [number, number, number] = [0, wi === 0 ? 0.2 : -0.25, 0]
        const rB: [number, number, number] = [0, wi === 0 ? -0.12 : 0.15, 0]
        return (
          <GroupParts
            key={wx}
            pos={[wx, 1.62, -7.32]}
            parts={[
              e.cyl([-0.72, 0.1, 0], [0.145, 0.1, 0.2, 14], POT_MAT, true),
              e.tor([-0.72, 0.19, 0], [0.14, 0.018, 6, 14], RIM_MAT, e.rxp90),
              e.box([0.68, 0.04, 0], [0.32, 0.08, 0.22], e.mat('#581c87', 0.7), rA),
              e.box([0.66, 0.11, 0], [0.26, 0.06, 0.19], e.mat('#065f46', 0.7), rB),
              ...e.s2.map((s) =>
                e.tor([s * 1.12, 0.72, 0.05], [0.2, 0.025, 6, 14], RING_BRASS, e.rxp90),
              ),
              ...e
                .ringA(6, wi)
                .map((a, bi) =>
                  e.g(fernGeo, [-0.72, 0.19, 0], WIN_FERN_MATS[bi % 2], [
                    [0.38, a, 0],
                    false,
                    WFERN_S,
                  ]),
                ),
            ]}
          />
        )
      })}
    </>
  )
}

/** 3. Rich Mantelpiece Curios, Botanical Succulents, Brass Orrery, Sculpted Birdcage & Spider. */
export function CuriosOrreryAndBirdcage() {
  const orreryARef = useRef<Mesh>(null)
  const orreryBRef = useRef<Mesh>(null)
  const cageRef = useRef<Group>(null)
  const spiderRef = useRef<Group>(null)
  const threadRef = useRef<Mesh>(null)

  const geos = useMemo(
    () => ({
      fernGeo: createFernFrondGeometry(),
      umbrellaGeo: e.pleat(UMBRELLA_PTS, 6, 14, [7, 0.11, 0.1, 0.88]),
      umbrellaHandleGeo: e.tube(HANDLE_PTS, 0.015, 0.014, [8, 6]),
      broomHeadGeo: e.pleat(BROOM_PTS, 6, 16, [10, 0.1, 0.2, 0.95]),
      spiderLegGeo: e.tube(SPIDER_LEG_PTS, 0.009, 0.004, [6, 5]),
      flameGeo: createSculptedFlameGeometry(0.03, 0.085),
    }),
    [],
  )
  useDispose(geos)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (orreryARef.current) {
      orreryARef.current.rotation.y = t * 0.85
      orreryARef.current.rotation.x = 0.45 + Math.sin(t * 0.5) * 0.15
    }
    if (orreryBRef.current) {
      orreryBRef.current.rotation.y = -t * 1.15
      orreryBRef.current.rotation.z = 0.65
    }
    if (cageRef.current) {
      cageRef.current.rotation.z = Math.sin(t * 1.35) * 0.065
      cageRef.current.rotation.y = Math.sin(t * 0.55) * 0.35
    }
    if (spiderRef.current && threadRef.current) {
      const cycle = (t * 0.22) % 1
      let drop = 0
      if (cycle < 0.3) {
        drop = cycle / 0.3
      } else if (cycle < 0.65) {
        drop = 1 + Math.sin(t * 4) * 0.04
      } else {
        drop = Math.max(0, 1 - (cycle - 0.65) / 0.35)
      }
      const len = 0.12 + drop * 1.15
      spiderRef.current.position.y = 4.18 - len
      spiderRef.current.rotation.y = Math.sin(t * 2.5) * 0.6
      threadRef.current.scale.set(1, len, 1)
      threadRef.current.position.y = 4.18 - len * 0.5
    }
  })

  const orreryGold = { ...e.goldBrass, roughness: 0.2 }
  return (
    <group>
      <MantelAndWindowCurios fernGeo={geos.fernGeo} />
      <GroupParts
        pos={[5.65, 0, -6.95]}
        parts={[
          ...ORRERY_STATIC,
          e.tor([0, 1.56, 0], [0.28, 0.02, 8, 28], orreryGold, { ref: orreryARef }),
          e.tor([0, 1.56, 0], [0.21, 0.018, 8, 24], e.amberBrass, { ref: orreryBRef }),
        ]}
      />
      <GroupParts gRef={cageRef} pos={[-6.85, 4.02, -5.8]}>
        <GroupParts
          pos={[0, -0.78, 0]}
          parts={[
            ...BIRDCAGE_PARTS,
            ...ARCH_ANGLES.map((rotY) =>
              e.arc([0, 0.24, 0], [0.24, 0.011, 5, 16, Math.PI], e.brass, [0, rotY, 0]),
            ),
            e.g(geos.flameGeo, [0, -0.02, 0], e.glow('#fde047', '#f59e0b', 1.8, 0.26)),
          ]}
        />
      </GroupParts>
      <GroupParts pos={[-7.25, 0, 5.25]} parts={STAND_PARTS}>
        <GroupParts
          pos={[-0.06, 0.26, 0.04]}
          rot={[0.12, 0, 0.14]}
          parts={[
            e.g(geos.umbrellaGeo, undefined, UMBRELLA_MAT, true),
            e.g(geos.umbrellaHandleGeo, undefined, BRASS_85),
          ]}
        />
        <GroupParts
          pos={[0.07, 0.82, -0.04]}
          rot={[-0.1, 0, -0.15]}
          parts={[
            ...BROOM_PARTS,
            e.g(geos.broomHeadGeo, [0, 0.44, 0], e.mat('#966a35', 0.92), true),
          ]}
        />
      </GroupParts>
      <GroupParts pos={[6.15, 0.92, 6.42]} rot={[0, -0.45, 0]}>
        <GroupParts pos={[0.24, 0.14, 0.02]} rot={[0, 0.25, 0]} parts={LUGGAGE_PARTS} />
        <GroupParts pos={[0.24, 0.34, 0.02]} parts={HATBOX_PARTS} />
      </GroupParts>
      <GeoMeshes
        items={[
          e.cyl([6.65, 3.6, -7.26], [0.005, 0.005, 1, 6], undefined, {
            ref: threadRef,
            basic: { color: '#cbd5e1', transparent: true, opacity: 0.45 },
          }),
        ]}
      />
      <GroupParts
        gRef={spiderRef}
        pos={[6.65, 3.1, -7.26]}
        defaultMat={e.mat('#1e1338', 0.6)}
        parts={[
          ...SPIDER_HEAD,
          ...e.s2.flatMap((side) =>
            [-0.48, -0.16, 0.16, 0.48].map((yaw) =>
              e.g(geos.spiderLegGeo, [side * 0.03, -0.025, 0.01], undefined, [
                [0, yaw, 0],
                false,
                [side, 1, 1],
              ]),
            ),
          ),
        ]}
      />
    </group>
  )
}
