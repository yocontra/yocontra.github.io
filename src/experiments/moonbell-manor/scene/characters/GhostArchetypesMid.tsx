import { DoubleSide } from 'three'
import type { GhostBodyProps } from './GhostArchetypesA.tsx'
import type { GhostArchetypeAssets } from './ghostAssets.ts'

const HELMET_BOLT_ANGLES = [0, 1, 2, 3, 4, 5].map((bi) => (bi / 6) * Math.PI * 2)

function SailorDiverHelmet({ geos }: { geos: GhostArchetypeAssets }) {
  return (
    <group position={[0, 1.06, 0]}>
      <mesh geometry={geos.diverHelmet} castShadow>
        <meshPhysicalMaterial
          color="#a66f32"
          metalness={0.82}
          roughness={0.28}
          clearcoat={0.32}
          envMapIntensity={1.3}
        />
      </mesh>
      {HELMET_BOLT_ANGLES.map((a) => (
        <mesh
          key={`bolt-${a.toFixed(3)}`}
          position={[Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28]}
        >
          <octahedronGeometry args={[0.024, 0]} />
          <meshStandardMaterial
            color="#deb04c"
            metalness={0.86}
            roughness={0.22}
            envMapIntensity={1.3}
          />
        </mesh>
      ))}
      {([-0.282, 0.282] as const).map((sx) => (
        <group
          key={sx}
          position={[sx, 0.27, 0]}
          rotation={[0, sx < 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
        >
          <mesh>
            <circleGeometry args={[0.092, 12]} />
            <meshPhysicalMaterial
              color="#0f766e"
              emissive="#14b8a6"
              emissiveIntensity={0.9}
              roughness={0.14}
              clearcoat={0.8}
            />
          </mesh>
          <mesh position={[0, 0, 0.006]}>
            <torusGeometry args={[0.095, 0.02, 5, 12]} />
            <meshStandardMaterial
              color="#c88d36"
              metalness={0.86}
              roughness={0.24}
              envMapIntensity={1.3}
            />
          </mesh>
        </group>
      ))}
      <group position={[0, 0.27, -0.286]}>
        <mesh rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[0.145, 14]} />
          <meshPhysicalMaterial
            color="#0f766e"
            emissive="#14b8a6"
            emissiveIntensity={1.08}
            roughness={0.14}
            clearcoat={0.8}
          />
        </mesh>
        <mesh position={[0, 0, -0.006]}>
          <torusGeometry args={[0.15, 0.025, 5, 14]} />
          <meshStandardMaterial
            color="#c88d36"
            metalness={0.86}
            roughness={0.24}
            envMapIntensity={1.3}
          />
        </mesh>
        {[-0.052, 0.052].map((ex) => (
          <mesh key={ex} position={[ex, 0.015, -0.014]}>
            <octahedronGeometry args={[0.028, 0]} />
            <meshStandardMaterial
              color="#ccfbf1"
              emissive="#2dd4bf"
              emissiveIntensity={1.75}
              roughness={0.22}
            />
          </mesh>
        ))}
        <mesh position={[0, 0, -0.026]}>
          <cylinderGeometry args={[0.012, 0.012, 0.28, 6]} />
          <meshStandardMaterial
            color="#c88d36"
            metalness={0.85}
            roughness={0.25}
            envMapIntensity={1.3}
          />
        </mesh>
        <mesh position={[0, 0, -0.026]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 0.28, 6]} />
          <meshStandardMaterial
            color="#c88d36"
            metalness={0.85}
            roughness={0.25}
            envMapIntensity={1.3}
          />
        </mesh>
      </group>
    </group>
  )
}

/** 3. CAP'N BARNACLE — Mark-V Copper Diving-Helmet Sea Wraith */
export function SailorGhost({ geos, tailRef, armsRef, quirkRefA }: GhostBodyProps) {
  return (
    <group>
      <mesh ref={tailRef} geometry={geos.ghostTail}>
        <meshStandardMaterial
          color="#114d52"
          emissive="#0d9488"
          emissiveIntensity={0.34}
          transparent
          opacity={0.76}
          roughness={0.5}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geos.diverCoat} castShadow>
        <meshPhysicalMaterial
          map={geos.sailorTex}
          roughness={0.58}
          metalness={0.05}
          sheen={0.48}
          sheenRoughness={0.62}
          sheenColor="#5eead4"
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={geos.kelpL}>
        <meshStandardMaterial color="#0d6e68" roughness={0.72} metalness={0.02} />
      </mesh>
      <mesh geometry={geos.kelpR}>
        <meshStandardMaterial color="#0d6e68" roughness={0.72} metalness={0.02} />
      </mesh>

      <SailorDiverHelmet geos={geos} />

      <group ref={armsRef}>
        <mesh geometry={geos.leftArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.sailorTex}
            roughness={0.58}
            metalness={0.05}
            sheen={0.48}
            sheenRoughness={0.62}
            sheenColor="#5eead4"
          />
        </mesh>
        <mesh geometry={geos.rightArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.sailorTex}
            roughness={0.58}
            metalness={0.05}
            sheen={0.48}
            sheenRoughness={0.62}
            sheenColor="#5eead4"
          />
        </mesh>
        {[-0.36, 0.36].map((hx) => (
          <mesh key={hx} position={[hx, 0.72, -0.34]}>
            <sphereGeometry args={[0.064, 8, 6]} />
            <meshStandardMaterial
              color="#5eead4"
              emissive="#0d9488"
              emissiveIntensity={0.42}
              roughness={0.38}
            />
          </mesh>
        ))}
      </group>

      <group ref={quirkRefA} position={[0.42, 0.96, 0.36]} rotation={[0.1, -0.35, -0.25]}>
        <mesh geometry={geos.anchor} castShadow>
          <meshStandardMaterial
            color="#477378"
            emissive="#0f766e"
            emissiveIntensity={0.42}
            metalness={0.78}
            roughness={0.3}
            envMapIntensity={1.25}
          />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <torusGeometry args={[0.075, 0.02, 5, 12]} />
          <meshStandardMaterial
            color="#c88d36"
            metalness={0.84}
            roughness={0.24}
            envMapIntensity={1.25}
          />
        </mesh>
      </group>
    </group>
  )
}

/** 4. ARCHIVIST VEX — Open-Cowl Rune Scholar & Painted Grimoire */
export function BookwormGhost({ geos, tailRef, armsRef, quirkRefA }: GhostBodyProps) {
  return (
    <group>
      <mesh ref={tailRef} geometry={geos.ghostTail}>
        <meshStandardMaterial
          color="#341a61"
          emissive="#7c3aed"
          emissiveIntensity={0.34}
          transparent
          opacity={0.74}
          roughness={0.5}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geos.scholarCloak} castShadow>
        <meshPhysicalMaterial
          map={geos.scholarTex}
          roughness={0.62}
          metalness={0.04}
          sheen={0.58}
          sheenRoughness={0.6}
          sheenColor="#c4b5fd"
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={geos.scholarCowl} castShadow>
        <meshPhysicalMaterial
          map={geos.scholarTex}
          roughness={0.62}
          metalness={0.04}
          sheen={0.55}
          sheenRoughness={0.6}
          sheenColor="#c4b5fd"
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={geos.scholarHoodTip} castShadow>
        <meshPhysicalMaterial
          map={geos.scholarTex}
          roughness={0.62}
          metalness={0.04}
          sheen={0.55}
          sheenRoughness={0.6}
          sheenColor="#c4b5fd"
        />
      </mesh>
      <mesh position={[0, 1.24, -0.02]}>
        <sphereGeometry args={[0.21, 12, 9]} />
        <meshStandardMaterial color="#0b0618" roughness={0.95} metalness={0.0} />
      </mesh>
      {[-0.092, 0.092].map((ex) => (
        <group key={ex} position={[ex, 1.24, -0.212]}>
          <mesh>
            <octahedronGeometry args={[0.034, 0]} />
            <meshStandardMaterial
              color="#e9d5ff"
              emissive="#a855f7"
              emissiveIntensity={1.85}
              roughness={0.22}
            />
          </mesh>
          <mesh position={[0, 0, -0.024]}>
            <torusGeometry args={[0.066, 0.012, 5, 12]} />
            <meshStandardMaterial
              color="#deb04c"
              metalness={0.86}
              roughness={0.22}
              envMapIntensity={1.3}
            />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.24, -0.236]}>
        <boxGeometry args={[0.052, 0.014, 0.014]} />
        <meshStandardMaterial
          color="#deb04c"
          metalness={0.86}
          roughness={0.22}
          envMapIntensity={1.3}
        />
      </mesh>

      <group ref={armsRef}>
        <mesh geometry={geos.leftArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.scholarTex}
            roughness={0.62}
            metalness={0.04}
            sheen={0.58}
            sheenRoughness={0.6}
            sheenColor="#c4b5fd"
          />
        </mesh>
        <mesh geometry={geos.rightArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.scholarTex}
            roughness={0.62}
            metalness={0.04}
            sheen={0.58}
            sheenRoughness={0.6}
            sheenColor="#c4b5fd"
          />
        </mesh>
        {[-0.36, 0.36].map((hx) => (
          <mesh key={hx} position={[hx, 0.72, -0.34]}>
            <sphereGeometry args={[0.056, 8, 6]} />
            <meshStandardMaterial
              color="#c4b5fd"
              emissive="#7c3aed"
              emissiveIntensity={0.42}
              roughness={0.4}
            />
          </mesh>
        ))}
      </group>

      <group ref={quirkRefA} position={[0, 0.72, -0.58]} rotation={[0.42, 0, 0]}>
        <mesh position={[0, -0.035, 0]} castShadow>
          <boxGeometry args={[0.72, 0.035, 0.42]} />
          <meshStandardMaterial color="#4c1d95" roughness={0.55} metalness={0.06} />
        </mesh>
        <mesh geometry={geos.openBook} position={[0, 0.01, 0]} castShadow>
          <meshStandardMaterial
            map={geos.spellPageTex}
            emissiveMap={geos.spellPageTex}
            emissive="#7c3aed"
            emissiveIntensity={0.22}
            roughness={0.68}
          />
        </mesh>
      </group>
    </group>
  )
}
