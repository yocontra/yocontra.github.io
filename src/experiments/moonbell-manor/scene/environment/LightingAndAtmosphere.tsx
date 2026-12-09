import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { DoubleSide, type Group, type InstancedMesh, Object3D } from 'three'
import {
  createDripCandleGeometry,
  createMiniLanternCageGeometry,
  createMothWingGeometry,
  createSculptedFlameGeometry,
  createTaperedTube,
} from '../geometries/primitives.ts'
import { createFloorMistShaderMaterial } from '../shaders.ts'
import { createFullMoonTexture } from '../textures/windowsAndPortraits.ts'

const _moteDummy = new Object3D()
const _starDummy = new Object3D()

/** Spooky moonlit exterior with painted luminous harvest moon, twinkling stars & sculpted gnarled dead oaks. */
export function HauntedExteriorBackdrop() {
  const starsRef = useRef<InstancedMesh>(null)
  const { moonTex, oakTrunkGeo, oakBoughGeo } = useMemo(() => {
    const mTex = createFullMoonTexture()
    const trunk = createTaperedTube({
      points: [
        [0, 0, 0],
        [0.14, 1.1, 0.08],
        [-0.1, 2.25, -0.06],
        [0.24, 3.2, 0.1],
        [0.52, 3.95, 0.04],
      ],
      radiusStart: 0.32,
      radiusEnd: 0.06,
      tubularSegments: 10,
      radialSegments: 9,
    })
    const bough = createTaperedTube({
      points: [
        [0, 2.0, 0],
        [-0.45, 2.55, 0.12],
        [-0.95, 2.85, 0.06],
        [-1.32, 3.32, -0.08],
      ],
      radiusStart: 0.14,
      radiusEnd: 0.032,
      tubularSegments: 8,
      radialSegments: 7,
    })
    return { moonTex: mTex, oakTrunkGeo: trunk, oakBoughGeo: bough }
  }, [])

  useEffect(
    () => () => {
      moonTex.dispose()
      oakTrunkGeo.dispose()
      oakBoughGeo.dispose()
    },
    [moonTex, oakTrunkGeo, oakBoughGeo],
  )

  const seeds = useMemo(() => {
    const arr: { x: number; y: number; z: number; phase: number; s: number }[] = []
    for (let i = 0; i < 48; i++) {
      arr.push({
        x: -18 + ((i * 53) % 36),
        y: 2.6 + ((i * 29) % 11),
        z: -13.8 - ((i * 17) % 5),
        phase: i * 1.13,
        s: 0.045 + (i % 3) * 0.02,
      })
    }
    return arr
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const mesh = starsRef.current
    if (mesh) {
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i]
        const twinkle = s.s * (0.65 + Math.sin(t * 2.1 + s.phase) * 0.35)
        _starDummy.position.set(s.x, s.y, s.z)
        _starDummy.scale.setScalar(twinkle)
        _starDummy.updateMatrix()
        mesh.setMatrixAt(i, _starDummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      <instancedMesh
        ref={starsRef}
        args={[undefined, undefined, seeds.length]}
        frustumCulled={false}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#cbd5e1" />
      </instancedMesh>

      <group position={[-4.9, 5.4, -14.2]}>
        <mesh>
          <planeGeometry args={[5.8, 5.8]} />
          <meshBasicMaterial map={moonTex} transparent depthWrite={false} />
        </mesh>
      </group>

      {[-5.2, 5.1].map((tx) => (
        <group key={tx} position={[tx, 0.15, -10.8]} rotation={[0, tx < 0 ? 0.28 : -0.35, 0]}>
          <mesh geometry={oakTrunkGeo}>
            <meshStandardMaterial color="#171326" roughness={0.94} />
          </mesh>
          <mesh geometry={oakBoughGeo}>
            <meshStandardMaterial color="#171326" roughness={0.94} />
          </mesh>
          <mesh geometry={oakBoughGeo} scale={[-0.82, 0.88, 0.85]} position={[0.08, 0.48, 0]}>
            <meshStandardMaterial color="#171326" roughness={0.94} />
          </mesh>
        </group>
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
    <mesh
      position={[0, 0.062, 0.2]}
      rotation={[-Math.PI / 2, 0, 0]}
      renderOrder={5}
      material={mistMat}
    >
      <planeGeometry args={[15.8, 14.4]} />
    </mesh>
  )
}

/** Drifting muted spectral dust motes. */
export function FloatingStardust({ count = 42 }: { count?: number }) {
  const meshRef = useRef<InstancedMesh>(null)
  const seeds = useMemo(() => {
    const arr: { x: number; y: number; z: number; phase: number; speed: number }[] = []
    for (let i = 0; i < count; i++) {
      const a = (i * 137.5 * Math.PI) / 180
      const r = 1.6 + ((i * 29) % 100) / 13.0
      arr.push({
        x: Math.cos(a) * r,
        y: 0.9 + ((i * 19) % 100) / 26,
        z: Math.sin(a) * r * 0.85,
        phase: i * 0.73,
        speed: 0.34 + (i % 5) * 0.12,
      })
    }
    return arr
  }, [count])

  useFrame(({ clock }) => {
    const mesh = meshRef.current
    if (!mesh) {
      return
    }
    const t = clock.getElapsedTime()
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i]
      _moteDummy.position.set(
        s.x + Math.sin(t * s.speed + s.phase) * 0.42,
        s.y + Math.cos(t * s.speed * 0.8 + s.phase) * 0.32,
        s.z + Math.cos(t * s.speed * 0.6 + s.phase) * 0.42,
      )
      const pulse = 0.032 + Math.sin(t * 2.2 + s.phase) * 0.015
      _moteDummy.scale.set(pulse, pulse, pulse)
      _moteDummy.updateMatrix()
      mesh.setMatrixAt(i, _moteDummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#99e2d0" transparent opacity={0.55} depthWrite={false} />
    </instancedMesh>
  )
}

const CANDLE_POSITIONS: readonly [number, number, number][] = [
  [-6.8, 2.75, -5.0],
  [-6.9, 2.55, 0.8],
  [6.9, 2.7, 0.8],
  [-6.6, 2.6, 4.8],
  [6.6, 2.6, 4.8],
]

/** Floating haunted melted-wax taper candles with antique brass saucers & sculpted teardrop flames. */
export function FloatingHauntedCandles() {
  const refs = useRef<(Group | null)[]>([])

  const { candleGeo, flameGeo } = useMemo(
    () => ({
      candleGeo: createDripCandleGeometry(),
      flameGeo: createSculptedFlameGeometry(0.044, 0.14),
    }),
    [],
  )

  useEffect(
    () => () => {
      candleGeo.dispose()
      flameGeo.dispose()
    },
    [candleGeo, flameGeo],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < CANDLE_POSITIONS.length; i++) {
      const g = refs.current[i]
      if (!g) {
        continue
      }
      const p = CANDLE_POSITIONS[i]
      g.position.set(p[0], p[1] + Math.sin(t * 2.1 + i * 1.4) * 0.16, p[2])
      g.rotation.z = Math.sin(t * 1.3 + i) * 0.06
    }
  })

  return (
    <group>
      {CANDLE_POSITIONS.map((p, idx) => (
        <group
          key={`candle-${p[0]}-${p[2]}`}
          ref={(el) => {
            refs.current[idx] = el
          }}
          position={p}
        >
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.105, 0.065, 0.036, 14]} />
            <meshStandardMaterial color="#c89643" metalness={0.84} roughness={0.25} />
          </mesh>
          <mesh position={[0.105, -0.17, 0]}>
            <torusGeometry args={[0.034, 0.01, 6, 12]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh geometry={candleGeo} position={[0, -0.17, 0]}>
            <meshStandardMaterial color="#dfd4c1" roughness={0.6} />
          </mesh>
          <mesh geometry={flameGeo} position={[0, 0.19, 0]}>
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.6}
              roughness={0.26}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Moody gothic lantern garland with draped catenary wrought-iron cords & sculpted fluted lanterns. */
export function HauntedLanternGarland() {
  const { bulbs, cordLeftGeo, cordRightGeo, lanternGeo } = useMemo(() => {
    const pts: { x: number; y: number; z: number; color: string }[] = []
    const palette = ['#d97706', '#0d9488', '#b45309', '#7c3aed']
    const segments: [number, number][] = [
      [-7.4, -1.75],
      [1.75, 7.4],
    ]
    const cordPts: [number, number, number][][] = [[], []]
    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const [x0, x1] = segments[sIdx]
      const n = 8
      for (let i = 0; i <= n; i++) {
        const u = i / n
        const x = x0 + (x1 - x0) * u
        const sag = Math.sin(u * Math.PI) * 0.56
        const y = 3.9 - sag
        cordPts[sIdx].push([x, y + 0.1, -7.42])
        pts.push({
          x,
          y,
          z: -7.42,
          color: palette[(i + sIdx) % palette.length],
        })
      }
    }
    return {
      bulbs: pts,
      cordLeftGeo: createTaperedTube({
        points: cordPts[0],
        radiusStart: 0.018,
        radiusEnd: 0.018,
        tubularSegments: 16,
        radialSegments: 6,
      }),
      cordRightGeo: createTaperedTube({
        points: cordPts[1],
        radiusStart: 0.018,
        radiusEnd: 0.018,
        tubularSegments: 16,
        radialSegments: 6,
      }),
      lanternGeo: createMiniLanternCageGeometry(),
    }
  }, [])

  useEffect(
    () => () => {
      cordLeftGeo.dispose()
      cordRightGeo.dispose()
      lanternGeo.dispose()
    },
    [cordLeftGeo, cordRightGeo, lanternGeo],
  )

  return (
    <group>
      <mesh geometry={cordLeftGeo}>
        <meshStandardMaterial color="#272034" metalness={0.78} roughness={0.36} />
      </mesh>
      <mesh geometry={cordRightGeo}>
        <meshStandardMaterial color="#272034" metalness={0.78} roughness={0.36} />
      </mesh>
      {bulbs.map((b) => (
        <group key={`bulb-${b.x.toFixed(2)}-${b.y.toFixed(2)}`} position={[b.x, b.y, b.z]}>
          <mesh geometry={lanternGeo}>
            <meshStandardMaterial
              color={b.color}
              emissive={b.color}
              emissiveIntensity={1.25}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.028, 0.036, 0.055, 8]} />
            <meshStandardMaterial color="#272034" metalness={0.78} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <sphereGeometry args={[0.022, 6, 6]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

const MOTH_ANCHORS: readonly [number, number, number][] = [
  [-4.6, 2.3, -5.8],
  [4.6, 2.3, -5.8],
  [0, 2.6, -5.6],
  [-6.5, 2.8, 0.5],
  [6.5, 2.8, 0.5],
]

/** Graceful luminous Luna-Moths with sculpted swallowtail wings fluttering in figure-8 loops. */
export function SpectralLanternMoths() {
  const mothsRef = useRef<(Group | null)[]>([])
  const wingGeo = useMemo(() => createMothWingGeometry(), [])
  useEffect(() => () => wingGeo.dispose(), [wingGeo])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < MOTH_ANCHORS.length; i++) {
      const g = mothsRef.current[i]
      if (!g) {
        continue
      }
      const a = MOTH_ANCHORS[i]
      const ph = t * (1.35 + i * 0.14) + i * 1.9
      const x = a[0] + Math.sin(ph) * 0.75
      const y = a[1] + Math.sin(ph * 2.0) * 0.24
      const z = a[2] + Math.cos(ph * 0.85) * 0.55
      g.position.set(x, y, z)
      g.rotation.y = Math.atan2(Math.cos(ph), -Math.sin(ph * 0.85)) + Math.PI
      const flap = Math.sin(t * 22 + i * 2) * 0.62
      if (g.children[0]) {
        g.children[0].rotation.z = flap
      }
      if (g.children[1]) {
        g.children[1].rotation.z = -flap
      }
    }
  })

  return (
    <group>
      {MOTH_ANCHORS.map((a, idx) => (
        <group
          key={`moth-${a[0]}-${a[2]}`}
          ref={(el) => {
            mothsRef.current[idx] = el
          }}
          position={a}
        >
          <mesh geometry={wingGeo} rotation={[Math.PI / 2, 0, 0]}>
            <meshStandardMaterial
              color="#7ef2df"
              emissive="#2dd4bf"
              emissiveIntensity={1.15}
              roughness={0.35}
              side={DoubleSide}
              transparent
              opacity={0.86}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={wingGeo} scale={[-1, 1, 1]} rotation={[Math.PI / 2, 0, 0]}>
            <meshStandardMaterial
              color="#7ef2df"
              emissive="#2dd4bf"
              emissiveIntensity={1.15}
              roughness={0.35}
              side={DoubleSide}
              transparent
              opacity={0.86}
              depthWrite={false}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.016, 0.055, 4, 8]} />
            <meshStandardMaterial color="#f6da92" roughness={0.65} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
