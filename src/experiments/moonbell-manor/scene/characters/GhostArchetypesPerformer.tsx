import { DoubleSide } from 'three'
import type { GhostBodyProps } from './GhostArchetypesA.tsx'

const MUSICIAN_NOTES = [0, 1, 2].map((ni) => ({ ni, a: (ni / 3) * Math.PI * 2 }))

/** 7. MAESTRO NOCTURNE — Masked Phantom Opera Violinist */
export function MusicianGhost({ geos, tailRef, armsRef, quirkRefA, quirkRefB }: GhostBodyProps) {
  return (
    <group>
      <mesh ref={tailRef} geometry={geos.ghostTail}>
        <meshStandardMaterial
          color="#1e2257"
          emissive="#3b82f6"
          emissiveIntensity={0.34}
          transparent
          opacity={0.76}
          roughness={0.48}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geos.phantomCoat} castShadow>
        <meshPhysicalMaterial
          map={geos.musicianTex}
          roughness={0.58}
          metalness={0.06}
          sheen={0.62}
          sheenRoughness={0.58}
          sheenColor="#93c5fd"
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={geos.operaCollar} position={[0, 0, 0.04]} castShadow>
        <meshPhysicalMaterial
          color="#59122b"
          roughness={0.64}
          sheen={0.58}
          sheenRoughness={0.58}
          sheenColor="#fda4af"
          side={DoubleSide}
        />
      </mesh>
      <group position={[0, 1.32, 0]}>
        <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
          <sphereGeometry args={[0.215, 14, 10]} />
          <meshStandardMaterial
            map={geos.musicianFace}
            emissiveMap={geos.musicianFace}
            emissive="#93c5fd"
            emissiveIntensity={0.18}
            roughness={0.42}
            metalness={0.0}
          />
        </mesh>
        <mesh position={[0, 0.14, 0.04]} rotation={[-0.2, 0, 0]} castShadow>
          <sphereGeometry args={[0.225, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
          <meshPhysicalMaterial
            color="#d8dee9"
            roughness={0.46}
            sheen={0.45}
            sheenRoughness={0.52}
            sheenColor="#ffffff"
          />
        </mesh>
      </group>

      <group ref={armsRef}>
        <mesh geometry={geos.leftArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.musicianTex}
            roughness={0.58}
            metalness={0.06}
            sheen={0.62}
            sheenRoughness={0.58}
            sheenColor="#93c5fd"
          />
        </mesh>
        <mesh geometry={geos.rightArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.musicianTex}
            roughness={0.58}
            metalness={0.06}
            sheen={0.62}
            sheenRoughness={0.58}
            sheenColor="#93c5fd"
          />
        </mesh>
        <group position={[-0.22, 0.88, -0.44]} rotation={[0.45, 0.35, -0.55]}>
          <mesh geometry={geos.violinBody} castShadow>
            <meshPhysicalMaterial
              color="#8c3b1e"
              roughness={0.28}
              metalness={0.08}
              clearcoat={0.75}
              clearcoatRoughness={0.18}
            />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <cylinderGeometry args={[0.022, 0.028, 0.28, 8]} />
            <meshStandardMaterial color="#2a1610" roughness={0.46} />
          </mesh>
          <mesh position={[0, 0.06, -0.036]}>
            <boxGeometry args={[0.026, 0.46, 0.012]} />
            <meshStandardMaterial
              color="#deb04c"
              metalness={0.84}
              roughness={0.22}
              envMapIntensity={1.3}
            />
          </mesh>
        </group>
        <group ref={quirkRefA} position={[0.06, 0.92, -0.52]} rotation={[0.2, 0.1, -0.35]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.01, 0.012, 0.68, 6]} />
            <meshStandardMaterial color="#4a2216" roughness={0.42} />
          </mesh>
          <mesh position={[0, -0.016, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.005, 0.005, 0.62, 5]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fde047"
              emissiveIntensity={0.65}
              roughness={0.35}
            />
          </mesh>
        </group>
      </group>

      <group ref={quirkRefB} position={[0, 1.48, 0]}>
        {MUSICIAN_NOTES.map(({ ni, a }) => (
          <mesh
            key={`note-${ni}`}
            position={[Math.cos(a) * 0.48, Math.sin(ni * 2) * 0.08, Math.sin(a) * 0.48]}
          >
            <octahedronGeometry args={[0.052, 0]} />
            <meshStandardMaterial
              color={ni % 2 === 0 ? '#fde047' : '#93c5fd'}
              emissive={ni % 2 === 0 ? '#f59e0b' : '#3b82f6'}
              emissiveIntensity={1.35}
              roughness={0.24}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** 8. CHEF POTAGE — Jovial Spectral Patissier & Floating Soufflé */
export function ChefGhost({ geos, tailRef, armsRef, quirkRefA }: GhostBodyProps) {
  return (
    <group>
      <mesh ref={tailRef} geometry={geos.ghostTail}>
        <meshStandardMaterial
          color="#78350f"
          emissive="#d97706"
          emissiveIntensity={0.32}
          transparent
          opacity={0.72}
          roughness={0.5}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geos.chefCoat} castShadow>
        <meshPhysicalMaterial
          map={geos.chefTex}
          roughness={0.72}
          metalness={0.02}
          sheen={0.45}
          sheenRoughness={0.68}
          sheenColor="#fef3c7"
          side={DoubleSide}
        />
      </mesh>
      <mesh position={[0, 1.09, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.23, 0.045, 6, 14]} />
        <meshPhysicalMaterial
          color="#881337"
          roughness={0.62}
          sheen={0.52}
          sheenRoughness={0.58}
          sheenColor="#fda4af"
        />
      </mesh>
      <mesh position={[0, 0.99, -0.32]} rotation={[0.35, 0, 0]}>
        <coneGeometry args={[0.095, 0.18, 6]} />
        <meshPhysicalMaterial
          color="#881337"
          roughness={0.62}
          sheen={0.52}
          sheenRoughness={0.58}
          sheenColor="#fda4af"
        />
      </mesh>

      <group position={[0, 1.32, 0]}>
        <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
          <sphereGeometry args={[0.23, 14, 10]} />
          <meshStandardMaterial map={geos.chefFace} roughness={0.56} metalness={0.0} />
        </mesh>
        <mesh geometry={geos.mustache} position={[0, -0.015, 0.005]}>
          <meshStandardMaterial color="#f5efe6" roughness={0.58} metalness={0.0} />
        </mesh>
        <group position={[0, 0.18, 0.01]} rotation={[-0.06, 0, 0.05]}>
          <mesh geometry={geos.chefToque} castShadow>
            <meshPhysicalMaterial
              color="#efe8dc"
              roughness={0.72}
              sheen={0.42}
              sheenRoughness={0.7}
              sheenColor="#ffffff"
            />
          </mesh>
          <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.222, 0.024, 5, 14]} />
            <meshStandardMaterial color="#881337" roughness={0.62} />
          </mesh>
        </group>
      </group>

      <group ref={armsRef}>
        <mesh geometry={geos.leftArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.chefTex}
            roughness={0.72}
            sheen={0.45}
            sheenRoughness={0.68}
            sheenColor="#fef3c7"
          />
        </mesh>
        <mesh geometry={geos.rightArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.chefTex}
            roughness={0.72}
            sheen={0.45}
            sheenRoughness={0.68}
            sheenColor="#fef3c7"
          />
        </mesh>
        {[-0.36, 0.36].map((hx) => (
          <mesh key={hx} position={[hx, 0.72, -0.34]}>
            <sphereGeometry args={[0.058, 8, 6]} />
            <meshStandardMaterial color="#e5c8b2" roughness={0.58} />
          </mesh>
        ))}
        <group position={[0, 0.66, -0.56]}>
          <mesh>
            <cylinderGeometry args={[0.26, 0.22, 0.032, 16]} />
            <meshStandardMaterial
              color="#cbd5e1"
              metalness={0.86}
              roughness={0.2}
              envMapIntensity={1.35}
            />
          </mesh>
          <mesh position={[0, 0.09, 0]}>
            <cylinderGeometry args={[0.125, 0.11, 0.14, 12]} />
            <meshStandardMaterial
              color="#fbbf24"
              emissive="#f59e0b"
              emissiveIntensity={0.85}
              roughness={0.45}
            />
          </mesh>
          <group ref={quirkRefA} position={[0, 0.1, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.23, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshPhysicalMaterial
                color="#d8e0ea"
                metalness={0.88}
                roughness={0.18}
                clearcoat={0.45}
                envMapIntensity={1.4}
                side={DoubleSide}
              />
            </mesh>
            <mesh position={[0, 0.25, 0]}>
              <sphereGeometry args={[0.042, 8, 8]} />
              <meshStandardMaterial
                color="#deb04c"
                metalness={0.88}
                roughness={0.2}
                envMapIntensity={1.35}
              />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  )
}
