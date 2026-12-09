import { DoubleSide } from 'three'
import type { GhostBodyProps } from './GhostArchetypesA.tsx'
import type { GhostArchetypeAssets } from './ghostAssets.ts'

const BOTANIST_FERN_ANGLES = [-0.6, 0.15, 0.85]
const BOTANIST_BUDS: readonly [number, boolean][] = [
  [-0.22, false],
  [0.04, true],
  [0.24, false],
]
const BOTANIST_PETALS = [0, 1, 2, 3].map((pi) => ({ pi, a: (pi / 4) * Math.PI * 2 }))

function AutomatonHead() {
  return (
    <group position={[0, 1.36, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.205, 0.22, 0.34, 18]} />
        <meshPhysicalMaterial
          color="#9a6428"
          metalness={0.82}
          roughness={0.28}
          clearcoat={0.3}
          envMapIntensity={1.35}
        />
      </mesh>
      <mesh position={[0, 0.17, 0]} castShadow>
        <sphereGeometry args={[0.205, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color="#b87630"
          metalness={0.84}
          roughness={0.26}
          envMapIntensity={1.35}
        />
      </mesh>
      <group position={[0, 0.28, 0]} rotation={[0.06, 0, -0.1]}>
        <mesh>
          <cylinderGeometry args={[0.29, 0.3, 0.032, 14]} />
          <meshStandardMaterial
            color="#3c2618"
            metalness={0.72}
            roughness={0.34}
            envMapIntensity={1.2}
          />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.17, 0.19, 0.18, 12]} />
          <meshStandardMaterial
            color="#4d2f1c"
            metalness={0.74}
            roughness={0.32}
            envMapIntensity={1.2}
          />
        </mesh>
        <mesh position={[0.11, 0.2, 0.02]}>
          <cylinderGeometry args={[0.032, 0.038, 0.16, 8]} />
          <meshStandardMaterial
            color="#deb04c"
            metalness={0.88}
            roughness={0.2}
            envMapIntensity={1.35}
          />
        </mesh>
      </group>
      <mesh position={[0, 0.01, -0.205]}>
        <boxGeometry args={[0.28, 0.12, 0.05]} />
        <meshStandardMaterial color="#21140c" metalness={0.7} roughness={0.32} />
      </mesh>
      {[-0.075, 0.075].map((ex) => (
        <mesh key={ex} position={[ex, 0.01, -0.236]}>
          <sphereGeometry args={[0.04, 10, 8]} />
          <meshStandardMaterial
            color="#fef9c3"
            emissive="#fbbf24"
            emissiveIntensity={1.75}
            roughness={0.18}
          />
        </mesh>
      ))}
      {([-0.23, 0.23] as const).map((ex) => (
        <mesh key={ex} position={[ex, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.055, 0.045, 0.08, 8]} />
          <meshStandardMaterial
            color="#deb04c"
            metalness={0.86}
            roughness={0.22}
            envMapIntensity={1.3}
          />
        </mesh>
      ))}
    </group>
  )
}

function AutomatonChassis({ geos }: { geos: GhostArchetypeAssets }) {
  return (
    <>
      <mesh geometry={geos.automatonTorso} castShadow>
        <meshPhysicalMaterial
          map={geos.automatonTex}
          metalness={0.8}
          roughness={0.28}
          clearcoat={0.28}
          envMapIntensity={1.35}
        />
      </mesh>
      <group position={[0, 0.8, -0.375]}>
        <mesh>
          <torusGeometry args={[0.12, 0.024, 6, 14]} />
          <meshStandardMaterial
            color="#deb04c"
            metalness={0.86}
            roughness={0.22}
            envMapIntensity={1.35}
          />
        </mesh>
        <mesh rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[0.11, 14]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#f59e0b"
            emissiveIntensity={1.45}
            roughness={0.24}
          />
        </mesh>
        <mesh position={[0, 0, -0.015]}>
          <cylinderGeometry args={[0.012, 0.012, 0.22, 6]} />
          <meshStandardMaterial color="#4a2c16" metalness={0.82} roughness={0.3} />
        </mesh>
      </group>
      <mesh position={[0, 1.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.24, 0.04, 6, 14]} />
        <meshStandardMaterial
          color="#b86b2a"
          metalness={0.84}
          roughness={0.26}
          envMapIntensity={1.3}
        />
      </mesh>
    </>
  )
}

/** 5. BARON CLOCKWORK — Riveted Brass Victorian Automaton */
export function AutomatonGhost({ geos, tailRef, armsRef, quirkRefA }: GhostBodyProps) {
  return (
    <group>
      <mesh ref={tailRef} geometry={geos.ghostTail}>
        <meshStandardMaterial
          color="#78350f"
          emissive="#f59e0b"
          emissiveIntensity={0.65}
          transparent
          opacity={0.72}
          roughness={0.35}
          depthWrite={false}
        />
      </mesh>
      <AutomatonChassis geos={geos} />
      <AutomatonHead />

      <group ref={quirkRefA} position={[0, 0.88, 0.4]}>
        <mesh geometry={geos.gearWheel} position={[-0.08, 0.05, 0]} castShadow>
          <meshStandardMaterial
            color="#deb04c"
            metalness={0.88}
            roughness={0.2}
            envMapIntensity={1.35}
          />
        </mesh>
        <mesh geometry={geos.smallGear} position={[0.2, -0.1, 0.02]} castShadow>
          <meshStandardMaterial
            color="#c27a34"
            metalness={0.86}
            roughness={0.24}
            envMapIntensity={1.35}
          />
        </mesh>
      </group>

      <group ref={armsRef}>
        {([-0.34, 0.34] as const).map((sx) => (
          <mesh key={sx} position={[sx, 0.96, 0]}>
            <sphereGeometry args={[0.095, 10, 8]} />
            <meshStandardMaterial
              color="#deb04c"
              metalness={0.86}
              roughness={0.22}
              envMapIntensity={1.35}
            />
          </mesh>
        ))}
        <mesh geometry={geos.leftArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.automatonTex}
            metalness={0.8}
            roughness={0.28}
            envMapIntensity={1.3}
          />
        </mesh>
        <mesh geometry={geos.rightArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.automatonTex}
            metalness={0.8}
            roughness={0.28}
            envMapIntensity={1.3}
          />
        </mesh>
        {[-0.36, 0.36].map((hx) => (
          <mesh key={hx} position={[hx, 0.72, -0.34]}>
            <sphereGeometry args={[0.062, 8, 6]} />
            <meshStandardMaterial
              color="#deb04c"
              metalness={0.86}
              roughness={0.22}
              envMapIntensity={1.3}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** 6. MADAME BELLADONNA — Conservatory Moon-Blossom Botanical Spirit */
export function BotanistGhost({ geos, tailRef, armsRef, quirkRefA }: GhostBodyProps) {
  return (
    <group>
      <mesh ref={tailRef} geometry={geos.ghostTail}>
        <meshStandardMaterial
          color="#0f4f42"
          emissive="#10b981"
          emissiveIntensity={0.34}
          transparent
          opacity={0.74}
          roughness={0.48}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geos.mourningGown} castShadow>
        <meshPhysicalMaterial
          map={geos.botanistTex}
          emissive="#065f46"
          emissiveIntensity={0.14}
          roughness={0.62}
          metalness={0.04}
          sheen={0.64}
          sheenRoughness={0.58}
          sheenColor="#6ee7b7"
          side={DoubleSide}
        />
      </mesh>
      <mesh position={[0, 1.32, -0.01]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <sphereGeometry args={[0.215, 14, 10]} />
        <meshStandardMaterial
          map={geos.botanistFace}
          emissiveMap={geos.botanistFace}
          emissive="#34d399"
          emissiveIntensity={0.18}
          roughness={0.46}
          metalness={0.0}
        />
      </mesh>
      <group position={[0, 1.47, 0.01]} rotation={[-0.08, 0, 0.04]}>
        <mesh geometry={geos.floralBonnet} castShadow>
          <meshPhysicalMaterial
            map={geos.botanistTex}
            roughness={0.66}
            sheen={0.58}
            sheenRoughness={0.6}
            sheenColor="#a7f3d0"
            side={DoubleSide}
          />
        </mesh>
        {BOTANIST_FERN_ANGLES.map((ang) => (
          <mesh
            key={`fern-${ang}`}
            geometry={geos.fernFrond}
            position={[0.16, 0.09, -0.14]}
            rotation={[0.35, ang, -0.45]}
            scale={[0.58, 0.56, 0.58]}
          >
            <meshStandardMaterial
              color="#10b981"
              emissive="#059669"
              emissiveIntensity={0.28}
              roughness={0.62}
              side={DoubleSide}
            />
          </mesh>
        ))}
        {BOTANIST_BUDS.map(([bx, isGold]) => (
          <mesh key={`bud-${bx}`} position={[bx, 0.11, -0.22]}>
            <octahedronGeometry args={[0.055, 0]} />
            <meshStandardMaterial
              color={isGold ? '#fef08a' : '#a7f3d0'}
              emissive={isGold ? '#f59e0b' : '#34d399'}
              emissiveIntensity={1.25}
              roughness={0.28}
            />
          </mesh>
        ))}
      </group>

      <group ref={armsRef}>
        <mesh geometry={geos.leftArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.botanistTex}
            emissive="#065f46"
            emissiveIntensity={0.14}
            roughness={0.62}
            sheen={0.62}
            sheenRoughness={0.58}
            sheenColor="#6ee7b7"
          />
        </mesh>
        <mesh geometry={geos.rightArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.botanistTex}
            emissive="#065f46"
            emissiveIntensity={0.14}
            roughness={0.62}
            sheen={0.62}
            sheenRoughness={0.58}
            sheenColor="#6ee7b7"
          />
        </mesh>
        <group position={[0.36, 0.78, -0.4]}>
          <mesh>
            <sphereGeometry args={[0.13, 12, 10]} />
            <meshPhysicalMaterial
              color="#a7f3d0"
              transparent
              opacity={0.34}
              roughness={0.1}
              clearcoat={0.9}
              depthWrite={false}
            />
          </mesh>
          <mesh>
            <octahedronGeometry args={[0.065, 0]} />
            <meshStandardMaterial
              color="#6ee7b7"
              emissive="#10b981"
              emissiveIntensity={1.45}
              roughness={0.25}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.132, 0.015, 5, 14]} />
            <meshStandardMaterial
              color="#deb04c"
              metalness={0.86}
              roughness={0.22}
              envMapIntensity={1.3}
            />
          </mesh>
        </group>
      </group>

      <group ref={quirkRefA} position={[0, 1.0, 0]}>
        {BOTANIST_PETALS.map(({ pi, a }) => (
          <mesh
            key={`petal-${pi}`}
            position={[Math.cos(a) * 0.56, Math.sin(pi * 1.8) * 0.16, Math.sin(a) * 0.56]}
            rotation={[0.4, a, 0.3]}
          >
            <octahedronGeometry args={[0.048, 0]} />
            <meshStandardMaterial
              color={pi % 2 === 0 ? '#6ee7b7' : '#fef08a'}
              emissive={pi % 2 === 0 ? '#10b981' : '#f59e0b'}
              emissiveIntensity={1.2}
              roughness={0.28}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}
