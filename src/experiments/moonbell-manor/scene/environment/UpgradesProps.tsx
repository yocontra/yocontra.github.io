import { useFrame } from '@react-three/fiber'
import { CylinderCollider, RigidBody } from '@react-three/rapier'
import type React from 'react'
import { useEffect, useMemo, useRef } from 'react'
import {
  type CanvasTexture,
  DoubleSide,
  type Group,
  type InstancedMesh,
  LatheGeometry,
  type Mesh,
  Object3D,
  Vector2,
  type Vector3,
} from 'three'
import { createSculptedLathe, createTaperedTube } from '../geometries/primitives.ts'

const _noteDummy = new Object3D()
const CHANDELIER_ARMS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
  const a = (i / 8) * Math.PI * 2
  return { a, x: Math.cos(a) * 1.45, z: Math.sin(a) * 1.45 }
})

/** Sculpted Victorian Spectral Gramophone with fluted woodgrain cabinet, turned feet, brass horn & crank. */
export function SpectralGramophone({
  woodTex,
  woodBump,
}: {
  woodTex: CanvasTexture
  woodBump: CanvasTexture
}) {
  const hornRef = useRef<Group>(null)
  const vinylRef = useRef<Mesh>(null)
  const notesRef = useRef<InstancedMesh>(null)

  const hornGeo = useMemo(() => {
    const pts = [
      new Vector2(0.05, 0),
      new Vector2(0.07, 0.22),
      new Vector2(0.14, 0.44),
      new Vector2(0.28, 0.62),
      new Vector2(0.46, 0.76),
    ]
    return new LatheGeometry(pts, 12)
  }, [])

  useEffect(() => () => hornGeo.dispose(), [hornGeo])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (hornRef.current) {
      hornRef.current.rotation.z = Math.sin(t * 3.5) * 0.07
      hornRef.current.scale.setScalar(1 + Math.sin(t * 7) * 0.04)
    }
    if (vinylRef.current) {
      vinylRef.current.rotation.y = t * 3.2
    }
    if (notesRef.current) {
      for (let i = 0; i < 8; i++) {
        const phase = (t * 0.55 + i / 8) % 1
        _noteDummy.position.set(
          Math.sin(t * 2.2 + i * 1.4) * 0.42,
          1.45 + phase * 1.75,
          Math.cos(t * 2.2 + i * 1.1) * 0.42,
        )
        const sc = Math.sin(phase * Math.PI) * 0.11
        _noteDummy.scale.set(sc, sc, sc)
        _noteDummy.rotation.y = t * 2.4 + i
        _noteDummy.updateMatrix()
        notesRef.current.setMatrixAt(i, _noteDummy.matrix)
      }
      notesRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <RigidBody type="fixed" colliders={false} position={[-6.55, 0, -6.25]} rotation={[0, 0.45, 0]}>
      <CylinderCollider args={[0.6, 0.56]} position={[0, 0.6, 0]} />
      {([-0.34, 0.34] as const).map((fx) =>
        ([-0.34, 0.34] as const).map((fz) => (
          <mesh key={`${fx}-${fz}`} position={[fx, 0.07, fz]} castShadow>
            <cylinderGeometry args={[0.055, 0.035, 0.14, 8]} />
            <meshStandardMaterial color="#b45309" metalness={0.82} roughness={0.28} />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.52, 0.58, 0.84, 8]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.58} />
      </mesh>
      <mesh position={[0, 0.98, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.5, 0.028, 6, 8]} />
        <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
      </mesh>
      <mesh position={[0, 1.09, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.46, 0.22, 8]} />
        <meshStandardMaterial
          map={woodTex}
          bumpMap={woodBump}
          bumpScale={0.025}
          color="#c8a89a"
          roughness={0.54}
        />
      </mesh>
      <mesh position={[0.48, 1.08, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.016, 0.016, 0.2, 6]} />
        <meshStandardMaterial color="#d97706" metalness={0.86} roughness={0.22} />
      </mesh>
      <mesh ref={vinylRef} position={[0, 1.21, 0]}>
        <cylinderGeometry args={[0.28, 0.28, 0.04, 24]} />
        <meshStandardMaterial color="#141422" roughness={0.25} metalness={0.6} />
      </mesh>
      <mesh position={[0, 1.24, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 0.02, 16]} />
        <meshStandardMaterial color="#b45309" roughness={0.35} metalness={0.5} />
      </mesh>
      <group ref={hornRef} position={[0, 1.28, -0.14]} rotation={[0.72, 0, 0]}>
        <mesh geometry={hornGeo} castShadow>
          <meshStandardMaterial
            color="#b45309"
            emissive="#92400e"
            emissiveIntensity={0.25}
            metalness={0.82}
            roughness={0.26}
            side={DoubleSide}
          />
        </mesh>
      </group>
      <instancedMesh ref={notesRef} args={[undefined, undefined, 8]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#2dd4bf" emissive="#0d9488" emissiveIntensity={1.35} />
      </instancedMesh>
    </RigidBody>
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
    <group ref={ref} position={[0, 5.1, 0.6]}>
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 1.3, 10]} />
        <meshStandardMaterial color="#443c4c" metalness={0.82} roughness={0.32} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.45, 0.075, 6, 18]} />
        <meshStandardMaterial
          color="#b45309"
          emissive="#78350f"
          emissiveIntensity={0.25}
          metalness={0.82}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0, -0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.78, 0.05, 5, 14]} />
        <meshStandardMaterial color="#92400e" metalness={0.84} roughness={0.26} />
      </mesh>
      {CHANDELIER_ARMS.map(({ a, x, z }) => (
        <group key={`arm-${a.toFixed(3)}`} position={[x, 0, z]}>
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.05, 0.06, 0.24, 8]} />
            <meshStandardMaterial color="#bfb39f" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.35, 0]}>
            <sphereGeometry args={[0.095, 10, 10]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={1.65} />
          </mesh>
          <mesh position={[0, -0.22, 0]}>
            <octahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial
              color="#93c5fd"
              emissive="#3b82f6"
              emissiveIntensity={0.45}
              roughness={0.18}
            />
          </mesh>
        </group>
      ))}
      <pointLight
        color="#f5c678"
        intensity={11}
        distance={16}
        decay={1.5}
        position={[0, -0.4, 0]}
        castShadow={false}
      />
    </group>
  )
}

/** Bespoke Sculpted Mochi the Spirit-Cat Familiar with springy pounce animation when calming props. */
export function SpiritCatCompanion({
  catPosRef,
  catRotRef,
  catPounceRef,
  active,
}: {
  catPosRef: React.MutableRefObject<Vector3>
  catRotRef: React.MutableRefObject<number>
  catPounceRef: React.MutableRefObject<number>
  active: boolean
}) {
  const groupRef = useRef<Group>(null)
  const tailRef = useRef<Group>(null)
  const haloRef = useRef<Mesh>(null)

  const { bodyGeo, tailGeo } = useMemo(() => {
    const body = createSculptedLathe(
      [
        [0.0, 0.0],
        [0.19, 0.06],
        [0.24, 0.2],
        [0.2, 0.36],
        [0.14, 0.48],
        [0.0, 0.52],
      ],
      { curveSteps: 6, radialSegments: 12 },
    )
    const tail = createTaperedTube({
      points: [
        [0, 0.0, 0.0],
        [0, 0.12, 0.16],
        [0.04, 0.34, 0.22],
        [-0.02, 0.52, 0.12],
      ],
      radiusStart: 0.046,
      radiusEnd: 0.018,
      tubularSegments: 8,
      radialSegments: 6,
    })
    return { bodyGeo: body, tailGeo: tail }
  }, [])

  useEffect(
    () => () => {
      bodyGeo.dispose()
      tailGeo.dispose()
    },
    [bodyGeo, tailGeo],
  )

  useFrame(({ clock }, delta) => {
    if (!(active && groupRef.current)) {
      return
    }
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    if (catPounceRef.current > 0) {
      catPounceRef.current = Math.max(0, catPounceRef.current - dt * 2.2)
    }
    const pounceArc = Math.sin(catPounceRef.current * Math.PI) * 0.58
    const pouncePitch = Math.sin(catPounceRef.current * Math.PI * 2) * 0.35
    groupRef.current.position.set(
      catPosRef.current.x,
      Math.max(0.18, catPosRef.current.y) + Math.sin(t * 4.2) * 0.07 + pounceArc,
      catPosRef.current.z,
    )
    groupRef.current.rotation.set(
      pouncePitch,
      catRotRef.current + (catPounceRef.current > 0 ? catPounceRef.current * Math.PI * 2 : 0),
      0,
    )
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * (catPounceRef.current > 0 ? 14 : 5.2)) * 0.28
    }
    if (haloRef.current) {
      haloRef.current.rotation.z = t * 1.8
    }
  })

  if (!active) {
    return null
  }
  return (
    <group ref={groupRef}>
      <mesh geometry={bodyGeo} castShadow>
        <meshPhysicalMaterial
          color="#a78bfa"
          emissive="#6d28d9"
          emissiveIntensity={0.24}
          roughness={0.52}
          metalness={0.02}
          sheen={0.65}
          sheenRoughness={0.58}
          sheenColor="#ede9fe"
        />
      </mesh>
      <group position={[0, 0.58, -0.06]}>
        <mesh castShadow>
          <sphereGeometry args={[0.19, 12, 10]} />
          <meshPhysicalMaterial
            color="#b49ef7"
            emissive="#7c3aed"
            emissiveIntensity={0.22}
            roughness={0.5}
            metalness={0.02}
            sheen={0.6}
            sheenRoughness={0.58}
            sheenColor="#ede9fe"
          />
        </mesh>
        {([-0.12, 0.12] as const).map((ex) => (
          <group key={ex} position={[ex, 0.16, -0.02]} rotation={[0.1, 0, ex < 0 ? 0.28 : -0.28]}>
            <mesh castShadow>
              <coneGeometry args={[0.072, 0.165, 6]} />
              <meshPhysicalMaterial
                color="#9376de"
                emissive="#6d28d9"
                emissiveIntensity={0.18}
                roughness={0.52}
                sheen={0.5}
                sheenRoughness={0.6}
                sheenColor="#ddd6fe"
              />
            </mesh>
            <mesh position={[0, -0.01, -0.036]} scale={[0.58, 0.65, 0.5]}>
              <coneGeometry args={[0.068, 0.14, 5]} />
              <meshStandardMaterial color="#f5a8be" roughness={0.62} metalness={0.0} />
            </mesh>
          </group>
        ))}
        {[-0.07, 0.07].map((ex) => (
          <mesh key={ex} position={[ex, 0.02, -0.175]}>
            <sphereGeometry args={[0.032, 10, 10]} />
            <meshStandardMaterial
              color="#99f6e4"
              emissive="#2dd4bf"
              emissiveIntensity={1.65}
              roughness={0.22}
            />
          </mesh>
        ))}
        <mesh position={[0, -0.025, -0.19]}>
          <sphereGeometry args={[0.02, 8, 8]} />
          <meshStandardMaterial color="#f29db5" roughness={0.48} metalness={0.04} />
        </mesh>
      </group>
      <mesh position={[0, 0.44, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.145, 0.025, 5, 12]} />
        <meshPhysicalMaterial
          color="#881337"
          roughness={0.65}
          sheen={0.5}
          sheenRoughness={0.6}
          sheenColor="#fda4af"
        />
      </mesh>
      <mesh position={[0, 0.41, -0.19]}>
        <sphereGeometry args={[0.048, 8, 8]} />
        <meshStandardMaterial
          color="#deb04c"
          emissive="#b45309"
          emissiveIntensity={0.45}
          metalness={0.84}
          roughness={0.22}
          envMapIntensity={1.3}
        />
      </mesh>
      {([-0.095, 0.095] as const).map((px) => (
        <mesh key={px} position={[px, 0.04, -0.155]} castShadow>
          <sphereGeometry args={[0.052, 8, 6]} />
          <meshPhysicalMaterial
            color="#c4b5fd"
            emissive="#6d28d9"
            emissiveIntensity={0.18}
            roughness={0.5}
            sheen={0.5}
            sheenRoughness={0.6}
            sheenColor="#ede9fe"
          />
        </mesh>
      ))}
      <group ref={tailRef} position={[0, 0.2, 0.19]}>
        <mesh geometry={tailGeo} castShadow>
          <meshPhysicalMaterial
            color="#a78bfa"
            emissive="#6d28d9"
            emissiveIntensity={0.26}
            roughness={0.5}
            sheen={0.55}
            sheenRoughness={0.6}
            sheenColor="#ede9fe"
          />
        </mesh>
      </group>
      <mesh ref={haloRef} position={[0, -0.11, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.52, 24]} />
        <meshBasicMaterial
          color="#2dd4bf"
          transparent
          opacity={0.48}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}
