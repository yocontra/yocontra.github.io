import type { RefObject } from 'react'
import { type BufferGeometry, DoubleSide, type Group, type Mesh } from 'three'
import type { InnkeeperAssets } from './innkeeperAssets.ts'

const LANTERN_RIB_ANGLES = [0, 1, 2, 3].map((ri) => (ri / 4) * Math.PI * 2 + Math.PI / 4)
const VEST_BUTTON_YS = [0.61, 0.535, 0.46]

export function InnkeeperLegs({
  leftLegRef,
  rightLegRef,
}: {
  leftLegRef: RefObject<Group | null>
  rightLegRef: RefObject<Group | null>
}) {
  return (
    <>
      {([-0.125, 0.125] as const).map((lx) => (
        <group key={lx} ref={lx < 0 ? leftLegRef : rightLegRef} position={[lx, 0.48, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.064, 0.24, 7]} />
            <meshStandardMaterial color="#1d1530" roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.35, 0]} castShadow>
            <cylinderGeometry args={[0.076, 0.082, 0.22, 8]} />
            <meshPhysicalMaterial
              color="#33201a"
              roughness={0.44}
              metalness={0.08}
              clearcoat={0.22}
              clearcoatRoughness={0.42}
            />
          </mesh>
          <mesh position={[0, -0.245, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.078, 0.018, 4, 8]} />
            <meshStandardMaterial color="#4a2e25" roughness={0.52} metalness={0.05} />
          </mesh>
          <mesh position={[0, -0.435, -0.042]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <capsuleGeometry args={[0.045, 0.12, 3, 7]} />
            <meshPhysicalMaterial
              color="#291915"
              roughness={0.42}
              metalness={0.08}
              clearcoat={0.25}
              clearcoatRoughness={0.4}
            />
          </mesh>
          <mesh position={[0, -0.34, -0.09]}>
            <boxGeometry args={[0.06, 0.04, 0.02]} />
            <meshStandardMaterial
              color="#d49b38"
              metalness={0.82}
              roughness={0.26}
              envMapIntensity={1.25}
            />
          </mesh>
        </group>
      ))}
    </>
  )
}

export function InnkeeperGothicLantern({
  lanternSwingRef,
  flameGeo,
  feverActive,
}: {
  lanternSwingRef: RefObject<Group | null>
  flameGeo: BufferGeometry
  feverActive: boolean
}) {
  return (
    <group ref={lanternSwingRef} position={[0, -0.43, -0.05]}>
      <mesh position={[0, -0.01, 0]}>
        <torusGeometry args={[0.058, 0.013, 4, 8]} />
        <meshStandardMaterial
          color="#d49b38"
          metalness={0.84}
          roughness={0.24}
          envMapIntensity={1.3}
        />
      </mesh>
      <mesh position={[0, -0.09, 0]}>
        <coneGeometry args={[0.145, 0.11, 6]} />
        <meshStandardMaterial
          color="#382c48"
          metalness={0.76}
          roughness={0.34}
          envMapIntensity={1.2}
        />
      </mesh>
      <mesh position={[0, -0.22, 0]}>
        <cylinderGeometry args={[0.095, 0.085, 0.21, 6]} />
        <meshPhysicalMaterial
          color={feverActive ? '#2dd4bf' : '#f59e0b'}
          emissive={feverActive ? '#14b8a6' : '#d97706'}
          emissiveIntensity={feverActive ? 0.72 : 0.52}
          transparent
          opacity={0.42}
          roughness={0.14}
          clearcoat={0.85}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={flameGeo} position={[0, -0.29, 0]}>
        <meshStandardMaterial
          color={feverActive ? '#5eead4' : '#fbbf24'}
          emissive={feverActive ? '#2dd4bf' : '#f59e0b'}
          emissiveIntensity={feverActive ? 1.85 : 1.65}
          roughness={0.28}
        />
      </mesh>
      {LANTERN_RIB_ANGLES.map((a) => (
        <mesh
          key={`rib-${a.toFixed(3)}`}
          position={[Math.cos(a) * 0.095, -0.22, Math.sin(a) * 0.095]}
        >
          <cylinderGeometry args={[0.01, 0.01, 0.22, 6]} />
          <meshStandardMaterial
            color="#382c48"
            metalness={0.78}
            roughness={0.32}
            envMapIntensity={1.2}
          />
        </mesh>
      ))}
      <mesh position={[0, -0.335, 0]}>
        <cylinderGeometry args={[0.115, 0.085, 0.048, 6]} />
        <meshStandardMaterial
          color="#382c48"
          metalness={0.76}
          roughness={0.34}
          envMapIntensity={1.2}
        />
      </mesh>
    </group>
  )
}

export function InnkeeperHead({
  assets,
  headRef,
  hatRef,
}: {
  assets: InnkeeperAssets
  headRef: RefObject<Group | null>
  hatRef: RefObject<Group | null>
}) {
  return (
    <group ref={headRef} position={[0, 1.07, 0]}>
      <mesh position={[0, -0.17, 0]}>
        <cylinderGeometry args={[0.078, 0.09, 0.14, 8]} />
        <meshStandardMaterial color="#dfb394" roughness={0.62} metalness={0.0} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <sphereGeometry args={[0.245, 14, 10]} />
        <meshStandardMaterial map={assets.faceTex} roughness={0.6} metalness={0.0} />
      </mesh>
      <mesh position={[0, -0.005, -0.246]}>
        <sphereGeometry args={[0.026, 6, 5]} />
        <meshStandardMaterial color="#dfb394" roughness={0.6} metalness={0.0} />
      </mesh>
      {[-0.24, 0.24].map((ex) => (
        <mesh key={ex} position={[ex, 0.01, -0.01]}>
          <sphereGeometry args={[0.042, 6, 5]} />
          <meshStandardMaterial color="#dfb394" roughness={0.62} metalness={0.0} />
        </mesh>
      ))}
      <mesh geometry={assets.hairBackGeo} position={[0, 0.02, 0.01]} castShadow>
        <meshPhysicalMaterial
          color="#43261c"
          roughness={0.48}
          metalness={0.04}
          sheen={0.42}
          sheenRoughness={0.55}
          sheenColor="#9c6348"
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={assets.bangsArcGeo} castShadow>
        <meshPhysicalMaterial
          color="#4a2a1f"
          roughness={0.46}
          metalness={0.04}
          sheen={0.42}
          sheenRoughness={0.55}
          sheenColor="#9c6348"
        />
      </mesh>
      <mesh geometry={assets.curlLeftGeo} castShadow>
        <meshPhysicalMaterial
          color="#43261c"
          roughness={0.48}
          metalness={0.04}
          sheen={0.42}
          sheenRoughness={0.55}
          sheenColor="#9c6348"
        />
      </mesh>
      <mesh geometry={assets.curlRightGeo} castShadow>
        <meshPhysicalMaterial
          color="#43261c"
          roughness={0.48}
          metalness={0.04}
          sheen={0.42}
          sheenRoughness={0.55}
          sheenColor="#9c6348"
        />
      </mesh>

      <group ref={hatRef} position={[0, 0.24, 0.01]} rotation={[-0.05, 0, -0.04]}>
        <mesh geometry={assets.hatBrimGeo} castShadow>
          <meshPhysicalMaterial
            color="#2e1848"
            roughness={0.7}
            metalness={0.04}
            sheen={0.58}
            sheenRoughness={0.6}
            sheenColor="#b99cff"
            side={DoubleSide}
          />
        </mesh>
        <mesh geometry={assets.hatCrownTubeGeo} castShadow>
          <meshPhysicalMaterial
            color="#381e58"
            roughness={0.7}
            metalness={0.04}
            sheen={0.58}
            sheenRoughness={0.6}
            sheenColor="#b99cff"
          />
        </mesh>
        <mesh position={[0, 0.058, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.258, 0.032, 6, 16]} />
          <meshPhysicalMaterial
            color="#881337"
            roughness={0.64}
            sheen={0.5}
            sheenRoughness={0.6}
            sheenColor="#fda4af"
          />
        </mesh>
        <mesh position={[0, 0.062, -0.288]}>
          <boxGeometry args={[0.1, 0.082, 0.03]} />
          <meshStandardMaterial
            color="#deb04c"
            emissive="#b45309"
            emissiveIntensity={0.35}
            metalness={0.84}
            roughness={0.22}
            envMapIntensity={1.3}
          />
        </mesh>
      </group>
    </group>
  )
}

export function InnkeeperTorsoDetails({
  assets,
  capeRef,
  hipBellRef,
}: {
  assets: InnkeeperAssets
  capeRef: RefObject<Mesh | null>
  hipBellRef: RefObject<Mesh | null>
}) {
  return (
    <>
      <mesh geometry={assets.coatGeo} position={[0, -0.08, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={assets.coatTex}
          roughness={0.74}
          metalness={0.04}
          sheen={0.62}
          sheenRoughness={0.62}
          sheenColor="#b99cff"
          side={DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0.56, -0.12]} castShadow>
        <capsuleGeometry args={[0.13, 0.18, 4, 10]} />
        <meshPhysicalMaterial
          color="#6b1838"
          roughness={0.68}
          metalness={0.04}
          sheen={0.55}
          sheenRoughness={0.6}
          sheenColor="#fda4af"
        />
      </mesh>
      {VEST_BUTTON_YS.map((by) => (
        <mesh key={by} position={[0, by, -0.258]}>
          <octahedronGeometry args={[0.022, 0]} />
          <meshStandardMaterial
            color="#deb04c"
            metalness={0.82}
            roughness={0.24}
            envMapIntensity={1.3}
          />
        </mesh>
      ))}
      <mesh position={[0, 0.72, -0.212]} rotation={[0.28, 0, 0]}>
        <coneGeometry args={[0.082, 0.16, 6]} />
        <meshStandardMaterial color="#e6dcc9" roughness={0.7} metalness={0.02} />
      </mesh>
      <mesh position={[0, 0.755, -0.26]}>
        <octahedronGeometry args={[0.038, 0]} />
        <meshPhysicalMaterial
          color="#2dd4bf"
          emissive="#14b8a6"
          emissiveIntensity={0.95}
          roughness={0.18}
          metalness={0.15}
          clearcoat={0.75}
        />
      </mesh>
      <mesh position={[0, 0.415, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.22, 0.034, 6, 14]} />
        <meshStandardMaterial color="#331e18" roughness={0.46} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.415, -0.262]}>
        <boxGeometry args={[0.105, 0.082, 0.032]} />
        <meshStandardMaterial
          color="#deb04c"
          metalness={0.84}
          roughness={0.24}
          envMapIntensity={1.3}
        />
      </mesh>
      <mesh ref={hipBellRef} position={[-0.255, 0.335, -0.05]}>
        <coneGeometry args={[0.058, 0.1, 8]} />
        <meshStandardMaterial
          color="#e0a63b"
          emissive="#b45309"
          emissiveIntensity={0.35}
          metalness={0.84}
          roughness={0.22}
          envMapIntensity={1.3}
        />
      </mesh>
      <mesh ref={capeRef} geometry={assets.capeletGeo} position={[0, 0.86, 0.015]} castShadow>
        <meshPhysicalMaterial
          map={assets.coatTex}
          color="#dfd2ff"
          roughness={0.74}
          metalness={0.04}
          sheen={0.62}
          sheenRoughness={0.62}
          sheenColor="#c4b5fd"
          side={DoubleSide}
        />
      </mesh>
    </>
  )
}
