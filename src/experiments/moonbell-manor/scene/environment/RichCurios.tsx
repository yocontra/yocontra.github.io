import { useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import { type BufferGeometry, DoubleSide, type Group, type Mesh } from 'three'
import { createFernFrondGeometry } from '../geometries/furniture.ts'
import {
  createSculptedFlameGeometry,
  createSculptedLathe,
  createTaperedTube,
} from '../geometries/primitives.ts'
import { EntrywayStandsAndSpider } from './EntrywayCurios.tsx'

const MANTEL_IVY_INDICES = [0, 1, 2, 3, 4]
const SUCCULENT_FROND_INDICES = [0, 1, 2, 3, 4, 5]
const BIRDCAGE_ARCH_ANGLES = [0, 1, 2, 3].map((ai) => (ai / 4) * Math.PI)
const BIRDCAGE_BAR_ANGLES = [0, 1, 2, 3, 4, 5, 6, 7].map((bi) => (bi / 8) * Math.PI * 2)

function MantelAndWindowCurios({ fernGeo }: { fernGeo: BufferGeometry }) {
  return (
    <>
      <group position={[0, 2.44, -6.78]}>
        <group position={[-0.78, 0.14, 0.05]}>
          <mesh position={[0, -0.09, 0]}>
            <cylinderGeometry args={[0.07, 0.11, 0.08, 12]} />
            <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.13, 16, 14]} />
            <meshPhysicalMaterial
              color="#a78bfa"
              emissive="#7c3aed"
              emissiveIntensity={0.65}
              roughness={0.08}
              clearcoat={1}
              transparent
              opacity={0.84}
            />
          </mesh>
        </group>
        <group position={[0.78, 0.04, 0.02]}>
          <mesh position={[0, 0, 0]} rotation={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.34, 0.08, 0.24]} />
            <meshStandardMaterial color="#7f1d1d" roughness={0.68} />
          </mesh>
          <mesh position={[0.02, 0.075, 0]} rotation={[0, -0.14, 0]} castShadow>
            <boxGeometry args={[0.28, 0.07, 0.21]} />
            <meshStandardMaterial color="#1e3a8a" roughness={0.68} />
          </mesh>
          <mesh position={[-0.04, 0.13, 0.02]} rotation={[0, 0.35, Math.PI / 2]}>
            <cylinderGeometry args={[0.032, 0.032, 0.26, 8]} />
            <meshStandardMaterial color="#d4c7b0" roughness={0.82} />
          </mesh>
        </group>
        {MANTEL_IVY_INDICES.map((vi) => (
          <mesh
            key={`ivy-${vi}`}
            geometry={fernGeo}
            position={[1.56 + vi * 0.04, 0.03 - vi * 0.12, 0.16 + Math.sin(vi * 1.4) * 0.03]}
            rotation={[1.95 + vi * 0.12, 0.4 + vi * 0.5, -0.35]}
            scale={[0.38, 0.36, 0.38]}
          >
            <meshStandardMaterial
              color={vi % 2 === 0 ? '#16654e' : '#0f5140'}
              roughness={0.78}
              side={DoubleSide}
            />
          </mesh>
        ))}
      </group>

      {([-4.6, 4.6] as const).map((wx) => {
        const wi = wx < 0 ? 0 : 1
        return (
          <group key={wx} position={[wx, 1.62, -7.32]}>
            <group position={[-0.72, 0, 0]}>
              <mesh position={[0, 0.1, 0]} castShadow>
                <cylinderGeometry args={[0.145, 0.1, 0.2, 14]} />
                <meshStandardMaterial color="#8c4228" roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.19, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.14, 0.018, 6, 14]} />
                <meshStandardMaterial color="#a14f32" roughness={0.76} />
              </mesh>
              {SUCCULENT_FROND_INDICES.map((bi) => (
                <mesh
                  key={`frond-${bi}`}
                  geometry={fernGeo}
                  position={[0, 0.19, 0]}
                  rotation={[0.38, (bi / 6) * Math.PI * 2 + wi, 0]}
                  scale={[0.38, 0.35, 0.38]}
                >
                  <meshStandardMaterial
                    color={bi % 2 === 0 ? '#0f766e' : '#115e59'}
                    emissive="#14b8a6"
                    emissiveIntensity={0.32}
                    roughness={0.72}
                    side={DoubleSide}
                  />
                </mesh>
              ))}
            </group>
            <mesh position={[0.68, 0.04, 0]} rotation={[0, wi === 0 ? 0.2 : -0.25, 0]}>
              <boxGeometry args={[0.32, 0.08, 0.22]} />
              <meshStandardMaterial color="#581c87" roughness={0.7} />
            </mesh>
            <mesh position={[0.66, 0.11, 0]} rotation={[0, wi === 0 ? -0.12 : 0.15, 0]}>
              <boxGeometry args={[0.26, 0.06, 0.19]} />
              <meshStandardMaterial color="#065f46" roughness={0.7} />
            </mesh>
            {[-1.12, 1.12].map((cx) => (
              <mesh key={cx} position={[cx, 0.72, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.2, 0.025, 6, 14]} />
                <meshStandardMaterial color="#b45309" metalness={0.75} roughness={0.32} />
              </mesh>
            ))}
          </group>
        )
      })}
    </>
  )
}

function OrreryAndBirdcage({
  orreryARef,
  orreryBRef,
  cageRef,
  flameGeo,
}: {
  orreryARef: RefObject<Mesh | null>
  orreryBRef: RefObject<Mesh | null>
  cageRef: RefObject<Group | null>
  flameGeo: BufferGeometry
}) {
  return (
    <>
      <group position={[5.65, 0, -6.95]}>
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.34, 1.12, 12]} />
          <meshStandardMaterial color="#321b16" roughness={0.64} />
        </mesh>
        <mesh position={[0, 1.15, 0]}>
          <cylinderGeometry args={[0.36, 0.32, 0.08, 16]} />
          <meshStandardMaterial color="#4a2820" roughness={0.55} />
        </mesh>
        <group position={[0, 1.56, 0]}>
          <mesh position={[0, -0.32, 0]}>
            <cylinderGeometry args={[0.04, 0.12, 0.14, 10]} />
            <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
          </mesh>
          <mesh ref={orreryARef}>
            <torusGeometry args={[0.28, 0.02, 8, 28]} />
            <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh ref={orreryBRef}>
            <torusGeometry args={[0.21, 0.018, 8, 24]} />
            <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.095, 14, 14]} />
            <meshStandardMaterial color="#5eead4" emissive="#14b8a6" emissiveIntensity={1.25} />
          </mesh>
        </group>
      </group>

      <group ref={cageRef} position={[-6.85, 4.02, -5.8]}>
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.5, 8]} />
          <meshStandardMaterial color="#382d42" metalness={0.82} roughness={0.32} />
        </mesh>
        <group position={[0, -0.78, 0]}>
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.25, 0.2, 0.065, 16]} />
            <meshStandardMaterial color="#c89643" metalness={0.84} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.24, 0.016, 6, 18]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
          {BIRDCAGE_ARCH_ANGLES.map((rotY) => (
            <mesh key={`arch-${rotY.toFixed(3)}`} position={[0, 0.24, 0]} rotation={[0, rotY, 0]}>
              <torusGeometry args={[0.24, 0.011, 5, 16, Math.PI]} />
              <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
            </mesh>
          ))}
          <mesh position={[0, 0.51, 0]}>
            <torusGeometry args={[0.045, 0.012, 6, 12]} />
            <meshStandardMaterial color="#deb04c" metalness={0.88} roughness={0.22} />
          </mesh>
          {BIRDCAGE_BAR_ANGLES.map((a) => (
            <mesh
              key={`bar-${a.toFixed(3)}`}
              position={[Math.cos(a) * 0.238, 0, Math.sin(a) * 0.238]}
            >
              <cylinderGeometry args={[0.008, 0.008, 0.48, 6]} />
              <meshStandardMaterial color="#c89643" metalness={0.85} roughness={0.25} />
            </mesh>
          ))}
          <mesh position={[0, -0.08, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, 0.42, 6]} />
            <meshStandardMaterial color="#5c3620" roughness={0.78} />
          </mesh>
          <mesh geometry={flameGeo} position={[0, -0.02, 0]}>
            <meshStandardMaterial
              color="#fde047"
              emissive="#f59e0b"
              emissiveIntensity={1.8}
              roughness={0.26}
            />
          </mesh>
        </group>
      </group>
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

  const { fernGeo, umbrellaGeo, umbrellaHandleGeo, broomHeadGeo, spiderLegGeo, flameGeo } =
    useMemo(() => {
      const fern = createFernFrondGeometry()
      const umb = createSculptedLathe(
        [
          [0.0, 0.0],
          [0.068, 0.16],
          [0.056, 0.44],
          [0.032, 0.72],
          [0.014, 0.86],
        ],
        {
          curveSteps: 6,
          radialSegments: 14,
          pleatCount: 7,
          pleatAmp: 0.11,
          pleatStartY: 0.1,
          pleatEndY: 0.88,
        },
      )
      const handle = createTaperedTube({
        points: [
          [0, 0.82, 0],
          [0, 0.98, 0],
          [0.04, 1.05, 0],
          [0.095, 1.02, 0],
          [0.1, 0.95, 0],
        ],
        radiusStart: 0.015,
        radiusEnd: 0.014,
        tubularSegments: 8,
        radialSegments: 6,
      })
      const broom = createSculptedLathe(
        [
          [0.028, 0.0],
          [0.045, 0.08],
          [0.125, 0.24],
          [0.15, 0.38],
          [0.0, 0.39],
        ],
        {
          curveSteps: 6,
          radialSegments: 16,
          pleatCount: 10,
          pleatAmp: 0.1,
          pleatStartY: 0.2,
          pleatEndY: 0.95,
        },
      )
      const sLeg = createTaperedTube({
        points: [
          [0, 0, 0],
          [0.06, 0.045, 0.01],
          [0.115, -0.025, 0.02],
          [0.13, -0.07, 0.02],
        ],
        radiusStart: 0.009,
        radiusEnd: 0.004,
        tubularSegments: 6,
        radialSegments: 5,
      })
      const flame = createSculptedFlameGeometry(0.03, 0.085)
      return {
        fernGeo: fern,
        umbrellaGeo: umb,
        umbrellaHandleGeo: handle,
        broomHeadGeo: broom,
        spiderLegGeo: sLeg,
        flameGeo: flame,
      }
    }, [])

  useEffect(
    () => () => {
      fernGeo.dispose()
      umbrellaGeo.dispose()
      umbrellaHandleGeo.dispose()
      broomHeadGeo.dispose()
      spiderLegGeo.dispose()
      flameGeo.dispose()
    },
    [fernGeo, umbrellaGeo, umbrellaHandleGeo, broomHeadGeo, spiderLegGeo, flameGeo],
  )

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
      let drop: number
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

  return (
    <group>
      <MantelAndWindowCurios fernGeo={fernGeo} />
      <OrreryAndBirdcage
        orreryARef={orreryARef}
        orreryBRef={orreryBRef}
        cageRef={cageRef}
        flameGeo={flameGeo}
      />
      <EntrywayStandsAndSpider
        umbrellaGeo={umbrellaGeo}
        umbrellaHandleGeo={umbrellaHandleGeo}
        broomHeadGeo={broomHeadGeo}
        spiderLegGeo={spiderLegGeo}
        spiderRef={spiderRef}
        threadRef={threadRef}
      />
    </group>
  )
}
