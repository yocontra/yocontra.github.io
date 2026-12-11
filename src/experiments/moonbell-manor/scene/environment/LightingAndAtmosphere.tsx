import { useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import { DoubleSide, type Group, type Mesh, type Vector3 } from 'three'
import {
  createDripCandleGeometry,
  createMiniLanternCageGeometry,
  createMothWingGeometry,
  createSculptedFlameGeometry,
} from '../geometries/primitives.ts'
import { createFloorMistShaderMaterial } from '../shaders.ts'
import { createFullMoonTexture } from '../textures/windowsAndPortraits.ts'
import {
  env as e,
  FixedGroup,
  GeoMeshes,
  GroupParts,
  OctaSwarm,
  useDispose,
  type WoodProps,
} from './envMaterials.tsx'

const OAK_MAT = e.mat('#171326', 0.94)
const MOTH_WING = e.glow('#7ef2df', '#2dd4bf', 1.15, {
  ...e.fade('#7ef2df', 0.86, { side: DoubleSide }),
  roughness: 0.35,
})
const SAUCER_PARTS = [
  e.cyl([0, -0.18, 0], [0.105, 0.065, 0.036, 14], { ...e.brass, metalness: 0.84, roughness: 0.25 }),
  e.tor([0.105, -0.17, 0], [0.034, 0.01, 6, 12], e.brass),
]
const LANTERN_CAP = [
  e.cyl([0, 0.1, 0], [0.028, 0.036, 0.055, 8], e.met('#272034', 0.78, 0.35)),
  e.sph([0, -0.1, 0], [0.022, 6, 6], e.brass),
]
const CANDLE_POS: readonly [number, number, number][] = [
  [-6.8, 2.75, -5.0],
  [-6.9, 2.55, 0.8],
  [6.9, 2.7, 0.8],
  [-6.6, 2.6, 4.8],
  [6.6, 2.6, 4.8],
]
const MOTH_POS: readonly [number, number, number][] = [
  [-4.6, 2.3, -5.8],
  [4.6, 2.3, -5.8],
  [0, 2.6, -5.6],
  [-6.5, 2.8, 0.5],
  [6.5, 2.8, 0.5],
]
const MOTH_BODY = [e.cap(undefined, [0.016, 0.055, 4, 8], e.mat('#f6da92', 0.65), e.rxp90)]
const TRUNK_PTS = [0, 0, 0, 0.14, 1.1, 0.08, -0.1, 2.25, -0.06, 0.24, 3.2, 0.1, 0.52, 3.95, 0.04]
const BOUGH_PTS = [0, 2.0, 0, -0.45, 2.55, 0.12, -0.95, 2.85, 0.06, -1.32, 3.32, -0.08]
const HORN_PTS = [0.05, 0, 0.07, 0.22, 0.14, 0.44, 0.28, 0.62, 0.46, 0.76]
const CAT_BODY_PTS = [0, 0, 0.19, 0.06, 0.24, 0.2, 0.2, 0.36, 0.14, 0.48, 0, 0.52]
const CAT_TAIL_PTS = [0, 0, 0, 0, 0.12, 0.16, 0.04, 0.34, 0.22, -0.02, 0.52, 0.12]

/** Spooky moonlit exterior with luminous harvest moon, twinkling stars & gnarled dead oaks. */
export function HauntedExteriorBackdrop() {
  const res = useMemo(
    () => ({
      moonTex: createFullMoonTexture(),
      trunk: e.tube(TRUNK_PTS, 0.32, 0.06, [10, 9]),
      bough: e.tube(BOUGH_PTS, 0.14, 0.032, [8, 7]),
    }),
    [],
  )
  useDispose(res)

  const moonMat = { map: res.moonTex, transparent: true, depthWrite: false }
  return (
    <group>
      <OctaSwarm
        count={48}
        color="#cbd5e1"
        update={(d, i, t) => {
          d.position.set(-18 + ((i * 53) % 36), 2.6 + ((i * 29) % 11), -13.8 - ((i * 17) % 5))
          d.scale.setScalar((0.045 + (i % 3) * 0.02) * (0.65 + Math.sin(t * 2.1 + i * 1.13) * 0.35))
        }}
      />
      <GeoMeshes items={[e.b(['plane', [5.8, 5.8]], moonMat, [-4.9, 5.4, -14.2])]} />
      {[-5.2, 5.1].map((tx) => (
        <GroupParts
          key={tx}
          pos={[tx, 0.15, -10.8]}
          rot={[0, tx < 0 ? 0.28 : -0.35, 0]}
          defaultMat={OAK_MAT}
          parts={[
            { geo: res.trunk },
            { geo: res.bough },
            e.g(res.bough, [0.08, 0.48, 0], undefined, { scale: [-0.82, 0.88, 0.85] }),
          ]}
        />
      ))}
    </group>
  )
}

/** Seamless GLSL low-lying spectral floor mist curling softly along the manor perimeter. */
export function HauntedFloorMist() {
  const mistMat = useMemo(() => createFloorMistShaderMaterial(), [])
  useEffect(() => () => mistMat.dispose(), [mistMat])
  useFrame(({ clock }) => {
    mistMat.uniforms.uTime.value = clock.getElapsedTime()
  })
  return (
    <GeoMeshes
      items={[
        e.plane([0, 0.062, 0.2], [15.8, 14.4], undefined, {
          rot: e.rx90,
          renderOrder: 5,
          material: mistMat,
        }),
      ]}
    />
  )
}

/** Drifting muted spectral dust motes. */
export function FloatingStardust({ count = 42 }: { count?: number }) {
  return (
    <OctaSwarm
      count={count}
      color="#99e2d0"
      opacity={0.55}
      update={(d, i, t) => {
        const a = (i * 137.5 * Math.PI) / 180
        const r = 1.6 + ((i * 29) % 100) / 13.0
        const [ph, sp] = [i * 0.73, 0.34 + (i % 5) * 0.12]
        d.position.set(
          Math.cos(a) * r + Math.sin(t * sp + ph) * 0.42,
          0.9 + ((i * 19) % 100) / 26 + Math.cos(t * sp * 0.8 + ph) * 0.32,
          Math.sin(a) * r * 0.85 + Math.cos(t * sp * 0.6 + ph) * 0.42,
        )
        d.scale.setScalar(0.032 + Math.sin(t * 2.2 + ph) * 0.015)
      }}
    />
  )
}

/** Floating haunted melted-wax taper candles with brass saucers & sculpted teardrop flames. */
export function FloatingHauntedCandles() {
  const refs = useRef<(Group | null)[]>([])
  const res = useMemo(
    () => ({
      candleGeo: createDripCandleGeometry(),
      flameGeo: createSculptedFlameGeometry(0.044, 0.14),
    }),
    [],
  )
  useDispose(res)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    refs.current.forEach((g, i) => {
      if (g) {
        const p = CANDLE_POS[i]
        g.position.set(p[0], p[1] + Math.sin(t * 2.1 + i * 1.4) * 0.16, p[2])
        g.rotation.z = Math.sin(t * 1.3 + i) * 0.06
      }
    })
  })

  const waxMat = e.mat('#dfd4c1', 0.6)
  return (
    <group>
      {CANDLE_POS.map((p, idx) => (
        <GroupParts
          key={`candle-${p[0]}-${p[2]}`}
          gRef={(el) => {
            refs.current[idx] = el
          }}
          pos={p}
          parts={[
            ...SAUCER_PARTS,
            e.g(res.candleGeo, [0, -0.17, 0], waxMat),
            e.g(res.flameGeo, [0, 0.19, 0], e.flame),
          ]}
        />
      ))}
    </group>
  )
}

const GARLAND_PAL = ['#d97706', '#0d9488', '#b45309', '#7c3aed']

/** Moody gothic lantern garland with draped catenary wrought-iron cords & fluted lanterns. */
export function HauntedLanternGarland() {
  const { bulbs, res } = useMemo(() => {
    const pts: { x: number; y: number; z: number; color: string }[] = []
    const cords: [number, number, number][][] = [[], []]
    for (const [sIdx, [x0, x1]] of [
      [-7.4, -1.75],
      [1.75, 7.4],
    ].entries()) {
      for (let i = 0; i <= 8; i++) {
        const x = x0 + (x1 - x0) * (i / 8)
        const y = 3.9 - Math.sin((i / 8) * Math.PI) * 0.56
        cords[sIdx].push([x, y + 0.1, -7.42])
        pts.push({ x, y, z: -7.42, color: GARLAND_PAL[(i + sIdx) % GARLAND_PAL.length] })
      }
    }
    return {
      bulbs: pts,
      res: {
        cordL: e.tube(cords[0], 0.018, 0.018, [16, 6]),
        cordR: e.tube(cords[1], 0.018, 0.018, [16, 6]),
        lanternGeo: createMiniLanternCageGeometry(),
      },
    }
  }, [])
  useDispose(res)

  return (
    <GroupParts
      defaultMat={e.met('#272034', 0.78, 0.36)}
      parts={[{ geo: res.cordL }, { geo: res.cordR }]}
    >
      {bulbs.map((b) => (
        <GroupParts
          key={`bulb-${b.x.toFixed(2)}-${b.y.toFixed(2)}`}
          pos={[b.x, b.y, b.z]}
          parts={[
            ...LANTERN_CAP,
            e.g(res.lanternGeo, undefined, e.glow(b.color, b.color, 1.25, 0.3)),
          ]}
        />
      ))}
    </GroupParts>
  )
}

/** Graceful luminous Luna-Moths with sculpted swallowtail wings fluttering in figure-8 loops. */
export function SpectralLanternMoths() {
  const mothsRef = useRef<(Group | null)[]>([])
  const wingGeo = useMemo(() => createMothWingGeometry(), [])
  useEffect(() => () => wingGeo.dispose(), [wingGeo])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    mothsRef.current.forEach((g, i) => {
      if (!g) {
        return
      }
      const a = MOTH_POS[i]
      const ph = t * (1.35 + i * 0.14) + i * 1.9
      g.position.set(
        a[0] + Math.sin(ph) * 0.75,
        a[1] + Math.sin(ph * 2.0) * 0.24,
        a[2] + Math.cos(ph * 0.85) * 0.55,
      )
      g.rotation.y = Math.atan2(Math.cos(ph), -Math.sin(ph * 0.85)) + Math.PI
      const flap = Math.sin(t * 22 + i * 2) * 0.62
      if (g.children[1]) {
        g.children[0].rotation.z = flap
        g.children[1].rotation.z = -flap
      }
    })
  })

  return (
    <group>
      {MOTH_POS.map((a, idx) => (
        <GroupParts
          key={`moth-${a[0]}-${a[2]}`}
          gRef={(el) => {
            mothsRef.current[idx] = el
          }}
          pos={a}
          parts={[
            ...MOTH_BODY,
            e.g(wingGeo, undefined, MOTH_WING, e.rxp90),
            e.g(wingGeo, undefined, MOTH_WING, { scale: [-1, 1, 1], rot: e.rxp90 }),
          ]}
        />
      ))}
    </group>
  )
}

const ARMS = e.ringA(8).map((a) => ({ x: Math.cos(a) * 1.45, z: Math.sin(a) * 1.45 }))
const CHANDELIER_RING = e.glow('#b45309', '#78350f', 0.25, { metalness: 0.82, roughness: 0.28 })
const CRYSTAL_MAT = e.glow('#93c5fd', '#3b82f6', 0.45, 0.18)
const CHANDELIER_PARTS = [
  e.cyl([0, 0.65, 0], [0.045, 0.045, 1.3, 10], e.met('#443c4c', 0.82, 0.32)),
  e.tor(undefined, [1.45, 0.075, 6, 18], CHANDELIER_RING, e.rxp90),
  e.tor([0, -0.35, 0], [0.78, 0.05, 5, 14], e.met('#92400e', 0.84, 0.26), e.rxp90),
  ...ARMS.flatMap(({ x, z }) => [
    e.cyl([x, 0.18, z], [0.05, 0.06, 0.24, 8], e.mat('#bfb39f', 0.55)),
    e.sph([x, 0.35, z], [0.095, 10, 10], e.glow('#f59e0b', '#d97706', 1.65)),
    e.oct([x, -0.22, z], [0.09, 0], CRYSTAL_MAT),
  ]),
]
const fur = (c: string, em: number, extra?: Record<string, unknown>) =>
  e.velvet(c, 0.5, '#ede9fe', {
    emissive: '#6d28d9',
    emissiveIntensity: em,
    metalness: 0.02,
    ...extra,
  })
const CAT_FUR = fur('#a78bfa', 0.24, { roughness: 0.52, sheen: 0.65 })
const HEAD_MAT = fur('#b49ef7', 0.22, { emissive: '#7c3aed' })
const EAR_MAT = fur('#9376de', 0.18, { roughness: 0.52, sheen: 0.5, sheenColor: '#ddd6fe' })
const PAW_MAT = fur('#c4b5fd', 0.18, { sheen: 0.5 })
const TAIL_MAT = fur('#a78bfa', 0.26, { sheen: 0.55 })
const COLLAR_MAT = e.velvet('#881337', 0.65, '#fda4af', 0.5)

/** Sculpted Victorian Spectral Gramophone with woodgrain cabinet, turned feet, brass horn & crank. */
export function SpectralGramophone(p: WoodProps) {
  const hornRef = useRef<Mesh>(null)
  const vinylRef = useRef<Mesh>(null)
  const hornGeo = useMemo(() => e.lathe(HORN_PTS, { radialSegments: 12 }), [])
  useEffect(() => () => hornGeo.dispose(), [hornGeo])

  const wd = e.wd(p)
  const footMat = e.met('#b45309', 0.82, 0.28)
  const hornMat = e.glow('#b45309', '#92400e', 0.25, {
    metalness: 0.82,
    roughness: 0.26,
    side: DoubleSide,
  })
  return (
    <FixedGroup
      pos={[-6.55, 0, -6.25]}
      rot={[0, 0.45, 0]}
      cylCol={[0.6, 0.56]}
      colPos={[0, 0.6, 0]}
      parts={[
        ...e.corners(0.34, 0.34, (fx, fz) =>
          e.cyl([fx, 0.07, fz], [0.055, 0.035, 0.14, 8], footMat, true),
        ),
        e.cyl([0, 0.54, 0], [0.52, 0.58, 0.84, 8], wd(0.58), e.cr),
        e.tor([0, 0.98, 0], [0.5, 0.028, 6, 8], e.brass, e.rxp90),
        e.cyl([0, 1.09, 0], [0.42, 0.46, 0.22, 8], wd([0.54, 0.025, '#c8a89a']), true),
        e.cyl([0.48, 1.08, 0], [0.016, 0.016, 0.2, 6], e.goldBrass, e.rz90),
        e.cyl([0, 1.24, 0], [0.09, 0.09, 0.02, 16], e.met('#b45309', 0.5, 0.35)),
        e.cyl([0, 1.21, 0], [0.28, 0.28, 0.04, 24], e.met('#141422', 0.6, 0.25), { ref: vinylRef }),
        e.g(hornGeo, [0, 1.28, -0.14], hornMat, {
          ref: hornRef,
          rot: [0.72, 0, 0],
          castShadow: true,
        }),
      ]}
    >
      <OctaSwarm
        count={8}
        color="#2dd4bf"
        emissive="#0d9488"
        emissiveIntensity={1.35}
        update={(d, i, t) => {
          if (i === 0) {
            if (hornRef.current) {
              hornRef.current.rotation.z = Math.sin(t * 3.5) * 0.07
              hornRef.current.scale.setScalar(1 + Math.sin(t * 7) * 0.04)
            }
            if (vinylRef.current) {
              vinylRef.current.rotation.y = t * 3.2
            }
          }
          const ph = (t * 0.55 + i / 8) % 1
          d.position.set(
            Math.sin(t * 2.2 + i * 1.4) * 0.42,
            1.45 + ph * 1.75,
            Math.cos(t * 2.2 + i * 1.1) * 0.42,
          )
          d.scale.setScalar(Math.sin(ph * Math.PI) * 0.11)
          d.rotation.y = t * 2.4 + i
        }}
      />
    </FixedGroup>
  )
}

/** Gothic Wrought-Iron & Crystal Chandelier upgrade prop. */
export function HearthChandelier() {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.42) * 0.14
    }
  })
  return (
    <GroupParts gRef={ref} pos={[0, 5.1, 0.6]} parts={CHANDELIER_PARTS}>
      <pointLight {...e.pt('#f5c678', 11, 16, [0, -0.4, 0])} decay={1.5} />
    </GroupParts>
  )
}

/** Bespoke Sculpted Mochi the Spirit-Cat Familiar with springy pounce animation when calming props. */
export function SpiritCatCompanion(p: {
  catPosRef: RefObject<Vector3>
  catRotRef: RefObject<number>
  catPounceRef: RefObject<number>
  active: boolean
}) {
  const groupRef = useRef<Group>(null)
  const tailRef = useRef<Mesh>(null)
  const haloRef = useRef<Mesh>(null)
  const res = useMemo(
    () => ({
      bodyGeo: e.lathe(CAT_BODY_PTS, { curveSteps: 6, radialSegments: 12 }),
      tailGeo: e.tube(CAT_TAIL_PTS, 0.046, 0.018, [8, 6]),
    }),
    [],
  )
  useDispose(res)

  useFrame(({ clock }, delta) => {
    if (!(p.active && groupRef.current)) {
      return
    }
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    if (p.catPounceRef.current > 0) {
      p.catPounceRef.current = Math.max(0, p.catPounceRef.current - dt * 2.2)
    }
    const pounce = p.catPounceRef.current
    const bob = Math.sin(t * 4.2) * 0.07 + Math.sin(pounce * Math.PI) * 0.58
    groupRef.current.position.set(
      p.catPosRef.current.x,
      Math.max(0.18, p.catPosRef.current.y) + bob,
      p.catPosRef.current.z,
    )
    groupRef.current.rotation.set(
      Math.sin(pounce * Math.PI * 2) * 0.35,
      p.catRotRef.current + (pounce > 0 ? pounce * Math.PI * 2 : 0),
      0,
    )
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * (pounce > 0 ? 14 : 5.2)) * 0.28
    }
    if (haloRef.current) {
      haloRef.current.rotation.z = t * 1.8
    }
  })

  if (!p.active) {
    return null
  }
  const innerEar = e.mat('#f5a8be', 0.62)
  const eyeMat = e.glow('#99f6e4', '#2dd4bf', 1.65, 0.22)
  const bellMat = e.glow('#deb04c', '#b45309', 0.45, {
    metalness: 0.84,
    roughness: 0.22,
    envMapIntensity: 1.3,
  })
  return (
    <GroupParts
      gRef={groupRef}
      parts={[
        e.sph([0, 0.41, -0.19], [0.048, 8, 8], bellMat),
        e.g(res.tailGeo, [0, 0.2, 0.19], TAIL_MAT, { ref: tailRef, castShadow: true }),
        e.b(
          ['rng', [0.38, 0.52, 24]],
          e.fade('#2dd4bf', 0.48, { side: DoubleSide }),
          [0, -0.11, 0],
          { ref: haloRef, rot: e.rx90 },
        ),
        e.g(res.bodyGeo, undefined, CAT_FUR, true),
        e.arc([0, 0.44, -0.03], [0.145, 0.025, 5, 12, Math.PI * 2], COLLAR_MAT, e.rxp90),
        ...e.s2.map((s) => e.sph([s * 0.095, 0.04, -0.155], [0.052, 8, 6], PAW_MAT, true)),
      ]}
    >
      <GroupParts
        pos={[0, 0.58, -0.06]}
        parts={[
          ...e.s2.map((s) => e.sph([s * 0.07, 0.02, -0.175], [0.032, 10, 10], eyeMat)),
          e.sph([0, -0.025, -0.19], [0.02, 8, 8], e.met('#f29db5', 0.04, 0.48)),
          e.sph(undefined, [0.19, 12, 10], HEAD_MAT, true),
        ]}
      >
        {e.s2.map((s) => (
          <GroupParts
            key={s}
            pos={[s * 0.12, 0.16, -0.02]}
            rot={[0.1, 0, -s * 0.28]}
            parts={[
              e.con(undefined, [0.072, 0.165, 6], EAR_MAT, true),
              e.con([0, -0.01, -0.036], [0.068, 0.14, 5], innerEar, { scale: [0.58, 0.65, 0.5] }),
            ]}
          />
        ))}
      </GroupParts>
    </GroupParts>
  )
}
