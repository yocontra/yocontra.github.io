import type { RefObject } from 'react'
import { DoubleSide, type Group, type Mesh } from 'three'
import type { GhostArchetypeAssets } from './ghostAssets.ts'

export interface GhostBodyProps {
  geos: GhostArchetypeAssets
  tailRef: RefObject<Mesh | null>
  armsRef: RefObject<Group | null>
  quirkRefA: RefObject<Group | null>
  quirkRefB?: RefObject<Group | null>
}

const COUNTESS_CANDLE_ANGLES = [0, 1, 2, 3].map((ci) => ({
  ci,
  a: (ci / 4) * Math.PI * 2,
}))

/** 1. LORD HOLLOW — Baroque Tailcoat Gentleman Phantom */
export function GentlemanGhost({ geos, tailRef, armsRef, quirkRefA }: GhostBodyProps) {
  return (
    <group>
      <mesh ref={tailRef} geometry={geos.ghostTail}>
        <meshStandardMaterial
          color="#3b2d56"
          emissive="#92400e"
          emissiveIntensity={0.32}
          transparent
          opacity={0.74}
          roughness={0.5}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geos.phantomCoat} castShadow>
        <meshPhysicalMaterial
          map={geos.hollowTex}
          roughness={0.62}
          metalness={0.04}
          sheen={0.58}
          sheenRoughness={0.6}
          sheenColor="#f59e0b"
          side={DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0.99, -0.35]} rotation={[0.32, 0, 0]}>
        <coneGeometry args={[0.088, 0.2, 10]} />
        <meshPhysicalMaterial
          color="#881337"
          roughness={0.58}
          sheen={0.5}
          sheenRoughness={0.58}
          sheenColor="#fda4af"
        />
      </mesh>
      <mesh position={[0, 1.02, -0.395]}>
        <octahedronGeometry args={[0.03, 0]} />
        <meshStandardMaterial
          color="#e6b04c"
          metalness={0.84}
          roughness={0.22}
          envMapIntensity={1.3}
        />
      </mesh>
      <mesh position={[0, 1.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.2, 0.038, 5, 12]} />
        <meshStandardMaterial
          color="#c89643"
          metalness={0.82}
          roughness={0.26}
          envMapIntensity={1.25}
        />
      </mesh>

      <group ref={armsRef}>
        <mesh geometry={geos.leftArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.hollowTex}
            roughness={0.62}
            metalness={0.04}
            sheen={0.58}
            sheenRoughness={0.6}
            sheenColor="#f59e0b"
          />
        </mesh>
        <mesh geometry={geos.rightArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.hollowTex}
            roughness={0.62}
            metalness={0.04}
            sheen={0.58}
            sheenRoughness={0.6}
            sheenColor="#f59e0b"
          />
        </mesh>
        <mesh position={[-0.36, 0.72, -0.34]}>
          <sphereGeometry args={[0.058, 8, 6]} />
          <meshStandardMaterial color="#cfc7d8" roughness={0.52} metalness={0.0} />
        </mesh>
        <group position={[0.36, 0.72, -0.34]}>
          <mesh>
            <sphereGeometry args={[0.058, 8, 6]} />
            <meshStandardMaterial color="#cfc7d8" roughness={0.52} metalness={0.0} />
          </mesh>
          <group position={[0.02, 0, -0.02]} rotation={[0.08, 0, -0.1]}>
            <mesh position={[0, -0.24, 0]}>
              <cylinderGeometry args={[0.02, 0.015, 0.88, 8]} />
              <meshStandardMaterial color="#2e1914" roughness={0.44} metalness={0.08} />
            </mesh>
            <mesh position={[0, 0.21, 0]}>
              <sphereGeometry args={[0.052, 8, 8]} />
              <meshStandardMaterial
                color="#deb04c"
                metalness={0.85}
                roughness={0.22}
                envMapIntensity={1.3}
              />
            </mesh>
            <mesh position={[0, -0.68, 0]}>
              <cylinderGeometry args={[0.016, 0.014, 0.06, 6]} />
              <meshStandardMaterial
                color="#deb04c"
                metalness={0.84}
                roughness={0.24}
                envMapIntensity={1.25}
              />
            </mesh>
          </group>
        </group>
      </group>

      <group ref={quirkRefA} position={[0, 1.34, 0]}>
        <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
          <sphereGeometry args={[0.23, 14, 10]} />
          <meshStandardMaterial
            map={geos.hollowFace}
            emissiveMap={geos.hollowFace}
            emissive="#f59e0b"
            emissiveIntensity={0.22}
            roughness={0.5}
            metalness={0.0}
          />
        </mesh>
        <mesh geometry={geos.mustache}>
          <meshStandardMaterial color="#e2dce8" roughness={0.56} metalness={0.0} />
        </mesh>
        <mesh position={[0.084, 0.01, -0.228]} rotation={[0, -0.32, 0]}>
          <torusGeometry args={[0.065, 0.012, 5, 12]} />
          <meshStandardMaterial
            color="#deb04c"
            metalness={0.86}
            roughness={0.2}
            envMapIntensity={1.3}
          />
        </mesh>
        <group position={[0, 0.2, 0]} rotation={[0.05, 0, -0.1]}>
          <mesh geometry={geos.topHatCrown} castShadow>
            <meshPhysicalMaterial
              color="#1f1734"
              roughness={0.56}
              sheen={0.55}
              sheenRoughness={0.58}
              sheenColor="#c4b5fd"
            />
          </mesh>
          <mesh position={[0, 0.09, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.2, 0.032, 5, 14]} />
            <meshStandardMaterial
              color="#deb04c"
              metalness={0.82}
              roughness={0.24}
              envMapIntensity={1.25}
            />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/** 2. LADY MOURNING — Lace-Gowned Veiled Gothic Banshee */
export function CountessGhost({ geos, tailRef, armsRef, quirkRefA }: GhostBodyProps) {
  return (
    <group>
      <mesh ref={tailRef} geometry={geos.ghostTail}>
        <meshStandardMaterial
          color="#631b3e"
          emissive="#be123c"
          emissiveIntensity={0.3}
          transparent
          opacity={0.72}
          roughness={0.45}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geos.mourningGown} castShadow>
        <meshPhysicalMaterial
          map={geos.mourningTex}
          emissive="#881337"
          emissiveIntensity={0.14}
          roughness={0.58}
          metalness={0.04}
          sheen={0.62}
          sheenRoughness={0.58}
          sheenColor="#fda4af"
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={geos.mourningVeil} position={[0, 0, 0.02]} castShadow>
        <meshPhysicalMaterial
          map={geos.mourningTex}
          roughness={0.56}
          sheen={0.52}
          sheenRoughness={0.6}
          sheenColor="#fda4af"
          transparent
          opacity={0.76}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
      <mesh position={[0, 1.3, -0.02]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <sphereGeometry args={[0.21, 14, 10]} />
        <meshStandardMaterial
          map={geos.mourningFace}
          emissiveMap={geos.mourningFace}
          emissive="#fb7185"
          emissiveIntensity={0.2}
          roughness={0.44}
          metalness={0.0}
        />
      </mesh>
      <mesh position={[0, 1.46, -0.02]} rotation={[Math.PI / 2.15, 0, Math.PI]}>
        <torusGeometry args={[0.168, 0.018, 5, 14, Math.PI]} />
        <meshStandardMaterial
          color="#deb04c"
          metalness={0.86}
          roughness={0.22}
          envMapIntensity={1.3}
        />
      </mesh>
      <mesh position={[0, 1.51, -0.185]}>
        <octahedronGeometry args={[0.032, 0]} />
        <meshStandardMaterial
          color="#fda4af"
          emissive="#e11d48"
          emissiveIntensity={1.3}
          roughness={0.22}
        />
      </mesh>

      <group ref={armsRef}>
        <mesh geometry={geos.leftArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.mourningTex}
            emissive="#881337"
            emissiveIntensity={0.14}
            roughness={0.58}
            metalness={0.04}
            sheen={0.62}
            sheenRoughness={0.58}
            sheenColor="#fda4af"
          />
        </mesh>
        <mesh geometry={geos.rightArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.mourningTex}
            emissive="#881337"
            emissiveIntensity={0.14}
            roughness={0.58}
            metalness={0.04}
            sheen={0.62}
            sheenRoughness={0.58}
            sheenColor="#fda4af"
          />
        </mesh>
        <group position={[0.38, 0.78, -0.38]} rotation={[0.15, -0.32, -0.15]}>
          <mesh>
            <torusGeometry args={[0.135, 0.022, 5, 14]} />
            <meshStandardMaterial
              color="#cbd5e1"
              metalness={0.86}
              roughness={0.2}
              envMapIntensity={1.35}
            />
          </mesh>
          <mesh>
            <circleGeometry args={[0.125, 14]} />
            <meshPhysicalMaterial
              color="#e11d48"
              emissive="#fb7185"
              emissiveIntensity={0.85}
              roughness={0.12}
              metalness={0.32}
              clearcoat={0.85}
              side={DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0, -0.012]} rotation={[0, Math.PI, 0]}>
            <circleGeometry args={[0.132, 14]} />
            <meshStandardMaterial
              color="#94a3b8"
              metalness={0.86}
              roughness={0.24}
              envMapIntensity={1.3}
            />
          </mesh>
          <mesh position={[0, -0.21, 0]}>
            <cylinderGeometry args={[0.02, 0.015, 0.16, 10]} />
            <meshStandardMaterial
              color="#cbd5e1"
              metalness={0.86}
              roughness={0.22}
              envMapIntensity={1.3}
            />
          </mesh>
        </group>
      </group>

      <group ref={quirkRefA} position={[0, 1.56, 0]}>
        {COUNTESS_CANDLE_ANGLES.map(({ ci, a }) => (
          <group
            key={`candle-${ci}`}
            position={[Math.cos(a) * 0.42, Math.sin(ci * 2) * 0.03, Math.sin(a) * 0.42]}
          >
            <mesh>
              <cylinderGeometry args={[0.026, 0.03, 0.17, 6]} />
              <meshStandardMaterial color="#d8ccd2" roughness={0.55} />
            </mesh>
            <mesh geometry={geos.candleFlame} position={[0, 0.085, 0]}>
              <meshStandardMaterial
                color="#fda4af"
                emissive="#e11d48"
                emissiveIntensity={1.65}
                roughness={0.28}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
