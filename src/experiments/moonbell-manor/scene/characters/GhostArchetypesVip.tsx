import type { RefObject } from 'react'
import { DoubleSide, type Group } from 'three'
import type { GhostBodyProps } from './GhostArchetypesA.tsx'
import type { GhostArchetypeAssets } from './ghostAssets.ts'

const CROWN_POINTS = [0, 1, 2, 3, 4].map((ci) => ({
  ci,
  a: (ci / 5) * Math.PI * 2 - Math.PI / 2,
  h: ci === 0 ? 0.19 : 0.14,
}))

const VIP_ORBS = [0, 1, 2].map((mi) => ({ mi, a: (mi / 3) * Math.PI * 2 }))

function SovereignCrown({ geos }: { geos: GhostArchetypeAssets }) {
  return (
    <group position={[0, 1.36, 0]}>
      <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
        <sphereGeometry args={[0.225, 14, 10]} />
        <meshPhysicalMaterial
          map={geos.eclipseFace}
          emissiveMap={geos.eclipseFace}
          emissive="#f59e0b"
          emissiveIntensity={0.32}
          roughness={0.32}
          clearcoat={0.55}
        />
      </mesh>
      <mesh position={[0, 0.02, 0.14]}>
        <torusGeometry args={[0.34, 0.026, 5, 16]} />
        <meshStandardMaterial
          color="#f5b841"
          emissive="#d97706"
          emissiveIntensity={1.1}
          metalness={0.86}
          roughness={0.2}
          envMapIntensity={1.35}
        />
      </mesh>
      <group position={[0, 0.2, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.175, 0.026, 6, 16]} />
          <meshStandardMaterial
            color="#deb04c"
            emissive="#b45309"
            emissiveIntensity={0.42}
            metalness={0.88}
            roughness={0.2}
            envMapIntensity={1.35}
          />
        </mesh>
        {CROWN_POINTS.map(({ ci, a, h }) => (
          <group key={`spike-${ci}`} position={[Math.cos(a) * 0.17, 0.02, Math.sin(a) * 0.17]}>
            <mesh position={[0, h * 0.5, 0]}>
              <coneGeometry args={[0.036, h, 5]} />
              <meshStandardMaterial
                color="#e6b04c"
                emissive="#b45309"
                emissiveIntensity={0.48}
                metalness={0.88}
                roughness={0.2}
                envMapIntensity={1.35}
              />
            </mesh>
            <mesh position={[0, h + 0.018, 0]}>
              <sphereGeometry args={[0.022, 6, 6]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#fde047"
                emissiveIntensity={1.45}
                roughness={0.22}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

function SovereignWings({
  geos,
  quirkRefA,
}: {
  geos: GhostArchetypeAssets
  quirkRefA: RefObject<Group | null>
}) {
  return (
    <group ref={quirkRefA} position={[0, 0.96, 0.26]}>
      <group position={[-0.08, 0, 0]}>
        <mesh geometry={geos.spiritWing} scale={[-1, 1, 1]}>
          <meshStandardMaterial
            color="#e0a63b"
            emissive="#b45309"
            emissiveIntensity={0.55}
            transparent
            opacity={0.82}
            roughness={0.32}
            depthWrite={false}
          />
        </mesh>
        <mesh geometry={geos.spiritWing} position={[0.04, -0.14, 0.04]} scale={[-0.78, 0.78, 0.9]}>
          <meshStandardMaterial
            color="#7c3aed"
            emissive="#6d28d9"
            emissiveIntensity={0.5}
            transparent
            opacity={0.72}
            roughness={0.34}
            depthWrite={false}
          />
        </mesh>
      </group>
      <group position={[0.08, 0, 0]}>
        <mesh geometry={geos.spiritWing}>
          <meshStandardMaterial
            color="#e0a63b"
            emissive="#b45309"
            emissiveIntensity={0.55}
            transparent
            opacity={0.82}
            roughness={0.32}
            depthWrite={false}
          />
        </mesh>
        <mesh geometry={geos.spiritWing} position={[-0.04, -0.14, 0.04]} scale={[0.78, 0.78, 0.9]}>
          <meshStandardMaterial
            color="#7c3aed"
            emissive="#6d28d9"
            emissiveIntensity={0.5}
            transparent
            opacity={0.72}
            roughness={0.34}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  )
}

/** 9. THE ECLIPSE SOVEREIGN — Celestial Dual-Winged Masked Patron */
export function VipGhost({ geos, tailRef, armsRef, quirkRefA, quirkRefB }: GhostBodyProps) {
  return (
    <group>
      <mesh ref={tailRef} geometry={geos.ghostTail}>
        <meshStandardMaterial
          color="#3d2754"
          emissive="#b45309"
          emissiveIntensity={0.38}
          transparent
          opacity={0.78}
          roughness={0.45}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geos.phantomCoat} castShadow>
        <meshPhysicalMaterial
          map={geos.vipTex}
          roughness={0.46}
          metalness={0.16}
          sheen={0.68}
          sheenRoughness={0.55}
          sheenColor="#fbbf24"
          side={DoubleSide}
        />
      </mesh>
      <mesh position={[0, 1.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.25, 0.048, 5, 14]} />
        <meshStandardMaterial
          color="#deb04c"
          metalness={0.86}
          roughness={0.22}
          envMapIntensity={1.35}
        />
      </mesh>
      <SovereignCrown geos={geos} />
      <group ref={armsRef}>
        <mesh geometry={geos.leftArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.vipTex}
            roughness={0.46}
            metalness={0.16}
            sheen={0.68}
            sheenRoughness={0.55}
            sheenColor="#fbbf24"
          />
        </mesh>
        <mesh geometry={geos.rightArmTube} castShadow>
          <meshPhysicalMaterial
            map={geos.vipTex}
            roughness={0.46}
            metalness={0.16}
            sheen={0.68}
            sheenRoughness={0.55}
            sheenColor="#fbbf24"
          />
        </mesh>
      </group>
      <SovereignWings geos={geos} quirkRefA={quirkRefA} />
      <group ref={quirkRefB} position={[0, 0.72, 0]}>
        {VIP_ORBS.map(({ mi, a }) => (
          <mesh key={`orb-${mi}`} position={[Math.cos(a) * 0.64, 0.04, Math.sin(a) * 0.64]}>
            <sphereGeometry args={[0.055, 8, 6]} />
            <meshStandardMaterial
              color="#2dd4bf"
              emissive="#14b8a6"
              emissiveIntensity={1.05}
              roughness={0.24}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}
