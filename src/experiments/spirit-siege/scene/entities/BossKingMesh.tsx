import { memo, useMemo } from 'react'
import { DoubleSide } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import type { GhostMeshProps } from './ghostMotion.ts'

const SIDE_PAIR = [
  { id: 'l', sign: -1 },
  { id: 'r', sign: 1 },
] as const

const BOSS_RIBS = [-0.24, -0.08, 0.08] as const
const CROWN_JEWELS = [0, 1, 2, 3, 4, 5] as const
const CLAW_FINGERS = [-0.06, 0, 0.06] as const
const BOSS_WISPS = [0, 1, 2] as const
const BOSS_BRASS = { metalness: 0.86, roughness: 0.22 } as const

function KingBossTorsoAndCape({ opacity, isHitFlash, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group>
      <mesh geometry={assets.bossMantleGeom} scale={[0.96, 0.84, 0.96]} castShadow>
        <meshStandardMaterial
          map={assets.bossMantleTex}
          color={isHitFlash ? '#ffffff' : '#f8e6ea'}
          emissive="#9f1239"
          emissiveIntensity={0.62}
          roughness={0.42}
          side={DoubleSide}
          transparent
          opacity={opacity}
        />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <coneGeometry args={[0.38, 0.88, 12]} />
        <meshStandardMaterial
          color="#fda4af"
          emissive="#e11d48"
          emissiveIntensity={1.65}
          transparent
          opacity={0.72}
        />
      </mesh>
      <mesh position={[0, 0.72, -0.58]} rotation={[-0.14, 0, 0]} castShadow>
        <boxGeometry args={[0.34, 0.82, 0.04]} />
        <meshStandardMaterial
          map={assets.bossMantleTex}
          color="#fef08a"
          emissive="#be123c"
          emissiveIntensity={0.42}
          roughness={0.45}
        />
      </mesh>
      <mesh position={[0, 0.31, -0.63]} rotation={[-0.14, 0, Math.PI / 4]}>
        <boxGeometry args={[0.24, 0.24, 0.042]} />
        <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
      </mesh>
      <mesh
        geometry={assets.knightArmorCuirassGeom}
        position={[0, 0.96, -0.02]}
        scale={[1.34, 1.15, 1.32]}
        castShadow
      >
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#261320"
          metalness={0.76}
          roughness={0.32}
        />
      </mesh>
      <mesh position={[0, 1.06, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.45, 0.055, 8, 20]} />
        <meshStandardMaterial map={assets.brassTex} {...BOSS_BRASS} />
      </mesh>
      {BOSS_RIBS.map((ry, ri) => (
        <mesh key={`rib-${ry}`} position={[0, 1.48 + ry, -0.49 - (1 - Math.abs(ri - 1)) * 0.04]}>
          <boxGeometry args={[0.52 - ri * 0.06, 0.045, 0.06]} />
          <meshStandardMaterial map={assets.brassTex} {...BOSS_BRASS} />
        </mesh>
      ))}
      <mesh position={[0, 1.44, -0.58]}>
        <octahedronGeometry args={[0.145, 0]} />
        <meshStandardMaterial
          color="#fff1f2"
          emissive="#f43f5e"
          emissiveIntensity={2.6}
          roughness={0.18}
        />
      </mesh>
      <mesh position={[0, 1.44, -0.56]}>
        <torusGeometry args={[0.17, 0.028, 8, 16]} />
        <meshStandardMaterial map={assets.brassTex} {...BOSS_BRASS} />
      </mesh>
      <mesh
        geometry={assets.bossCollarGeom}
        position={[0, 1.78, 0.34]}
        rotation={[-0.26, 0, 0]}
        scale={[1.15, 1.12, 1.1]}
        castShadow
      >
        <meshStandardMaterial
          map={assets.bossMantleTex}
          emissive="#9f1239"
          emissiveIntensity={0.58}
          roughness={0.44}
        />
      </mesh>
      <mesh position={[0, 1.78, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.5, 0.085, 10, 24]} />
        <meshStandardMaterial map={assets.brassTex} {...BOSS_BRASS} />
      </mesh>
      <group ref={rigRefs.tailOrShawlRef} position={[0, 1.76, 0.3]}>
        <mesh geometry={assets.bossCapeGeom} castShadow>
          <meshStandardMaterial
            map={assets.bossMantleTex}
            color="#ffffff"
            emissive="#881337"
            emissiveIntensity={0.48}
            roughness={0.48}
            side={DoubleSide}
            transparent
            opacity={Math.min(1, opacity + 0.04)}
          />
        </mesh>
      </group>
      {SIDE_PAIR.map((s) => (
        <group
          key={`bpld-${s.id}`}
          position={[s.sign * 0.66, 1.66, -0.02]}
          rotation={[0, 0, -s.sign * 0.34]}
        >
          <mesh geometry={assets.bossPauldronGeom} castShadow>
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#2a1624"
              metalness={0.78}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.36, 0.036, 8, 18]} />
            <meshStandardMaterial map={assets.brassTex} {...BOSS_BRASS} />
          </mesh>
          <mesh position={[s.sign * 0.12, 0.34, 0]} rotation={[0, 0, -s.sign * 0.24]} castShadow>
            <coneGeometry args={[0.085, 0.44, 6]} />
            <meshStandardMaterial map={assets.brassTex} {...BOSS_BRASS} />
          </mesh>
          <mesh position={[s.sign * 0.28, 0.2, 0]} rotation={[0, 0, -s.sign * 0.58]} castShadow>
            <coneGeometry args={[0.06, 0.28, 6]} />
            <meshStandardMaterial map={assets.brassTex} {...BOSS_BRASS} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function KingBossHeadAndCrown({ rigRefs }: { rigRefs: GhostMeshProps['rigRefs'] }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group>
      <group ref={rigRefs.headRef} position={[0, 2.2, -0.02]}>
        <mesh position={[0, -0.28, 0.02]}>
          <cylinderGeometry args={[0.12, 0.16, 0.34, 10]} />
          <meshStandardMaterial color="#fecdd3" emissive="#e11d48" emissiveIntensity={2.0} />
        </mesh>
        <mesh geometry={assets.bossSkullGeom} castShadow>
          <meshStandardMaterial
            map={assets.boneTex}
            color="#fff3c4"
            emissive="#d97706"
            emissiveIntensity={0.62}
            roughness={0.38}
            metalness={0.08}
          />
        </mesh>
        {SIDE_PAIR.map((s) => (
          <group key={`bsk-${s.id}`}>
            <mesh position={[s.sign * 0.135, 0.02, -0.29]}>
              <sphereGeometry args={[0.082, 10, 10]} />
              <meshBasicMaterial color="#1a040c" />
            </mesh>
            <mesh position={[s.sign * 0.135, 0.02, -0.35]}>
              <sphereGeometry args={[0.044, 8, 8]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
            <mesh
              position={[s.sign * 0.145, 0.05, -0.36]}
              rotation={[0.3, 0, -s.sign * 0.35]}
              scale={0.28}
            >
              <coneGeometry args={[0.12, 0.42, 6]} />
              <meshBasicMaterial color="#fb7185" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, -0.09, -0.32]} rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.045, 0.09, 4]} />
          <meshBasicMaterial color="#1a040c" />
        </mesh>
        <group ref={rigRefs.jawRef} position={[0, -0.28, -0.18]}>
          <mesh geometry={assets.bossJawGeom} castShadow>
            <meshStandardMaterial
              map={assets.boneTex}
              color="#fde68a"
              emissive="#b45309"
              emissiveIntensity={0.55}
              roughness={0.38}
            />
          </mesh>
        </group>
      </group>
      <group ref={rigRefs.crownRef} position={[0, 2.54, -0.02]}>
        <mesh geometry={assets.bossCrownGeom} castShadow>
          <meshStandardMaterial
            map={assets.brassTex}
            color="#fef08a"
            emissive="#f59e0b"
            emissiveIntensity={1.15}
            metalness={0.86}
            roughness={0.2}
          />
        </mesh>
        {CROWN_JEWELS.map((ji) => {
          const ja = (ji * Math.PI) / 3 - Math.PI / 2
          return (
            <mesh key={`cj-${ji}`} position={[Math.cos(ja) * 0.38, 0.1, Math.sin(ja) * 0.38]}>
              <octahedronGeometry args={[ji === 0 ? 0.068 : 0.048, 0]} />
              <meshStandardMaterial color="#ffe4e6" emissive="#f43f5e" emissiveIntensity={2.4} />
            </mesh>
          )
        })}
        <mesh position={[0, 0.18, 0.24]}>
          <torusGeometry args={[0.64, 0.028, 8, 28]} />
          <meshStandardMaterial
            map={assets.brassTex}
            color="#fde047"
            emissive="#f59e0b"
            emissiveIntensity={1.45}
            metalness={0.85}
          />
        </mesh>
      </group>
    </group>
  )
}

function KingBossArmsAndWisps({ rigRefs }: { rigRefs: GhostMeshProps['rigRefs'] }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group>
      <group ref={rigRefs.armLRef} position={[-0.68, 1.56, -0.06]}>
        <mesh position={[0, -0.18, -0.16]} rotation={[0.78, 0, 0.22]} castShadow>
          <capsuleGeometry args={[0.105, 0.32, 6, 10]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#3a1728"
            metalness={0.68}
            roughness={0.36}
          />
        </mesh>
        <mesh position={[-0.06, -0.32, -0.32]} castShadow>
          <sphereGeometry args={[0.11, 10, 10]} />
          <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
        </mesh>
        <mesh position={[-0.08, -0.44, -0.48]} rotation={[1.2, 0, 0.16]} castShadow>
          <cylinderGeometry args={[0.11, 0.09, 0.28, 8]} />
          <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
        </mesh>
        {CLAW_FINGERS.map((fx) => (
          <mesh
            key={`lc-${fx}`}
            position={[-0.08 + fx, -0.48, -0.66]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <coneGeometry args={[0.024, 0.14, 5]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.86} roughness={0.22} />
          </mesh>
        ))}
        <mesh position={[-0.08, -0.32, -0.72]}>
          <octahedronGeometry args={[0.13, 0]} />
          <meshStandardMaterial color="#fecdd3" emissive="#f43f5e" emissiveIntensity={2.5} />
        </mesh>
      </group>
      <group ref={rigRefs.armRRef} position={[0.68, 1.56, -0.06]}>
        <mesh position={[0, -0.18, -0.16]} rotation={[0.82, 0, -0.22]} castShadow>
          <capsuleGeometry args={[0.105, 0.32, 6, 10]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#3a1728"
            metalness={0.68}
            roughness={0.36}
          />
        </mesh>
        <mesh position={[0.06, -0.3, -0.32]} castShadow>
          <sphereGeometry args={[0.11, 10, 10]} />
          <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
        </mesh>
        <mesh position={[0.08, -0.38, -0.44]} rotation={[1.15, 0, -0.14]} castShadow>
          <cylinderGeometry args={[0.11, 0.09, 0.26, 8]} />
          <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
        </mesh>
        <group position={[0.1, -0.26, -0.52]}>
          <mesh position={[0, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.042, 0.052, 2.05, 10]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
          </mesh>
          <mesh position={[0, -0.84, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.065, 0.24, 6]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.86} roughness={0.22} />
          </mesh>
          <group position={[0, 1.38, 0]}>
            <mesh>
              <torusGeometry args={[0.28, 0.04, 8, 22]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.24, 0.028, 8, 20]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.38, 0]}>
              <coneGeometry args={[0.075, 0.34, 4]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh>
              <octahedronGeometry args={[0.17, 0]} />
              <meshStandardMaterial color="#fffbeb" emissive="#f43f5e" emissiveIntensity={2.8} />
            </mesh>
          </group>
        </group>
      </group>
      <group ref={rigRefs.ornamentRef} position={[0, 1.24, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.12, 0.044, 8, 28]} />
          <meshStandardMaterial color="#f43f5e" emissive="#e11d48" emissiveIntensity={1.65} />
        </mesh>
        {BOSS_WISPS.map((k) => {
          const a = (k * Math.PI * 2) / 3
          return (
            <mesh
              key={`bo-${k}`}
              geometry={assets.flameGeom}
              position={[Math.cos(a) * 1.12, 0.15, Math.sin(a) * 1.12]}
              scale={0.78}
            >
              <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={2.2} />
            </mesh>
          )
        })}
      </group>
    </group>
  )
}

function KingBossGhostMeshImpl(props: GhostMeshProps) {
  return (
    <group>
      <KingBossTorsoAndCape {...props} />
      <KingBossHeadAndCrown rigRefs={props.rigRefs} />
      <KingBossArmsAndWisps rigRefs={props.rigRefs} />
    </group>
  )
}

export const KingBossGhostMesh = memo(KingBossGhostMeshImpl)
