import { memo, useMemo } from 'react'
import type { TowerBranch } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import {
  MAT_BRASS,
  MAT_IRON,
  MAT_METAL,
  MAT_STONE,
  MAT_WOOD,
  SpokedCannonWheel,
  type TowerBodyProps,
} from './TowerBases.tsx'

const SIDE_PAIR = [
  { id: 'left', sign: -1 },
  { id: 'right', sign: 1 },
] as const

const FIRE_WHEELS = [
  { id: 'fl', pos: [-0.48, 0.286, 0.26] as [number, number, number], r: 0.25 },
  { id: 'fr', pos: [0.48, 0.286, 0.26] as [number, number, number], r: 0.25 },
  { id: 'bl', pos: [-0.48, 0.256, -0.36] as [number, number, number], r: 0.22 },
  { id: 'br', pos: [0.48, 0.256, -0.36] as [number, number, number], r: 0.22 },
] as const

function FireCoinKettleTurret({
  level,
  spinARef,
}: {
  level: 1 | 2 | 3 | 4 | 5
  spinARef: TowerBodyProps['animRefs']['spinARef']
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const kettleScale = 1 + (level - 3) * 0.12
  return (
    <group>
      <mesh
        geometry={assets.cauldronGeom}
        position={[0, -0.18, -0.16]}
        scale={kettleScale}
        castShadow
      >
        <meshStandardMaterial
          map={assets.metalTex}
          color="#475569"
          metalness={0.8}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0, -0.18 + 0.65 * kettleScale, -0.16]}>
        <cylinderGeometry args={[0.33 * kettleScale, 0.33 * kettleScale, 0.07, 14]} />
        <meshStandardMaterial color="#fef08a" emissive="#eab308" emissiveIntensity={2.3} />
      </mesh>
      <mesh
        geometry={assets.cannonBarrelGeom}
        position={[0, 0.16, 0.54]}
        rotation={[Math.PI / 2 - 0.1, 0, 0]}
        scale={[1.15, 0.85, 1.15]}
        castShadow
      >
        <meshStandardMaterial map={assets.brassTex} {...MAT_BRASS} />
      </mesh>
      {level >= 4
        ? SIDE_PAIR.map((s) => (
            <mesh
              key={`cb-${s.id}`}
              geometry={assets.cannonBarrelGeom}
              position={[s.sign * 0.36, 0.18, 0.42]}
              rotation={[Math.PI / 2 - 0.1, 0, 0]}
              scale={[0.58, 0.72, 0.58]}
              castShadow
            >
              <meshStandardMaterial color="#facc15" metalness={0.88} roughness={0.18} />
            </mesh>
          ))
        : null}
      {level >= 5 ? (
        <group ref={spinARef} position={[0, 0.86, -0.16]}>
          <mesh>
            <torusGeometry args={[0.46, 0.06, 8, 20]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={2.1} />
          </mesh>
        </group>
      ) : null}
    </group>
  )
}

function FireStandardCannonTurret({
  level,
  muzzleFlashRef,
}: {
  level: 1 | 2 | 3 | 4 | 5
  muzzleFlashRef: TowerBodyProps['animRefs']['muzzleFlashRef']
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const scaleY = level === 1 ? 1.05 : 1.08 + (level - 2) * 0.08
  const tilt = level === 1 ? 0.14 : 0.12
  const baseY = level === 1 ? 0.08 : 0.1
  const baseZ = level === 1 ? 0.24 : 0.28
  const mY = baseY + 0.56 * scaleY * Math.sin(tilt)
  const mZ = baseZ + 0.56 * scaleY * Math.cos(tilt)
  const barrels =
    level === 1
      ? [{ id: 'center', x: 0 }]
      : [
          { id: 'left', x: -0.2 },
          { id: 'right', x: 0.2 },
        ]

  return (
    <group>
      {barrels.map((b) => (
        <group key={b.id}>
          <mesh
            geometry={assets.cannonBarrelGeom}
            position={[b.x, baseY, baseZ]}
            rotation={[Math.PI / 2 - tilt, 0, 0]}
            scale={[level === 1 ? 1.05 : 0.92, scaleY, level === 1 ? 1.05 : 0.92]}
            castShadow
          >
            <meshStandardMaterial
              map={assets.metalTex}
              color={level >= 3 ? '#992424' : '#4a5568'}
              metalness={0.62}
              roughness={0.42}
            />
          </mesh>
          <group position={[b.x, mY, mZ]} rotation={[-tilt, 0, 0]}>
            <mesh>
              <torusGeometry args={[level === 1 ? 0.2 : 0.175, 0.036, 8, 16]} />
              <meshStandardMaterial map={assets.brassTex} {...MAT_BRASS} />
            </mesh>
            <mesh position={[0, 0, -0.02]}>
              <sphereGeometry args={[level === 1 ? 0.11 : 0.095, 10, 10]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
          </group>
        </group>
      ))}
      <mesh ref={muzzleFlashRef} position={[0, mY + 0.02, mZ + 0.22]} visible={false}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshBasicMaterial color="#fef08a" transparent opacity={0.92} />
      </mesh>
      <mesh
        geometry={assets.victorianLanternGeom}
        position={[0, level >= 3 ? 0.56 : 0.42, level >= 3 ? -0.34 : -0.06]}
        scale={0.58}
      >
        <meshStandardMaterial color="#fef08a" emissive="#fb923c" emissiveIntensity={2.1} />
      </mesh>
      {level >= 3 ? (
        <group>
          <mesh position={[0, 0.18, -0.36]} castShadow>
            <boxGeometry args={[0.68, 0.48, 0.54]} />
            <meshStandardMaterial map={assets.metalTex} color="#7f1d1d" {...MAT_METAL} />
          </mesh>
          {SIDE_PAIR.map((s) => (
            <mesh
              key={`fc-${s.id}`}
              position={[s.sign * 0.26, 0.56, 0.15]}
              rotation={[-0.4, 0, -s.sign * 0.35]}
              castShadow
            >
              <coneGeometry args={[0.1, 0.46, 6]} />
              <meshStandardMaterial color="#fbbf24" {...MAT_BRASS} />
            </mesh>
          ))}
        </group>
      ) : null}
      {level >= 4
        ? SIDE_PAIR.map((s) => (
            <group key={`fs-${s.id}`}>
              <mesh position={[s.sign * 0.28, 0.72, -0.4]} castShadow>
                <cylinderGeometry args={[0.09, 0.13, 0.7, 10]} />
                <meshStandardMaterial map={assets.metalTex} metalness={0.8} roughness={0.3} />
              </mesh>
              <mesh position={[s.sign * 0.28, 1.1, -0.4]}>
                <sphereGeometry args={[0.13, 8, 8]} />
                <meshStandardMaterial color="#fb923c" emissive="#ef4444" emissiveIntensity={2.2} />
              </mesh>
            </group>
          ))
        : null}
      {level >= 5
        ? SIDE_PAIR.map((s) => (
            <mesh
              key={`fw-${s.id}`}
              position={[s.sign * 0.66, 0.54, -0.15]}
              rotation={[0.2, -s.sign * 0.3, -s.sign * 0.65]}
              castShadow
            >
              <boxGeometry args={[0.76, 0.08, 0.5]} />
              <meshStandardMaterial
                color="#ef4444"
                emissive="#f97316"
                emissiveIntensity={1.6}
                metalness={0.55}
              />
            </mesh>
          ))
        : null}
    </group>
  )
}

function getShieldColor(branch: TowerBranch): string {
  if (branch === 'coin_flame') {
    return '#eab308'
  }
  if (branch === 'big_flame') {
    return '#991b1b'
  }
  return '#94a3b8'
}

function FireTowerBodyImpl({ level, branch, animRefs }: TowerBodyProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const isCoin = branch === 'coin_flame'
  return (
    <group>
      <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.96, 1.04, 0.22, 12]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          {...MAT_STONE}
        />
      </mesh>
      <mesh position={[0, 0.24, 0]} receiveShadow>
        <cylinderGeometry args={[0.88, 0.92, 0.06, 12]} />
        <meshStandardMaterial
          map={assets.woodTex}
          bumpMap={assets.woodBump}
          bumpScale={0.04}
          roughness={0.8}
        />
      </mesh>
      <mesh position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.86, 0.04, 8, 20]} />
        <meshStandardMaterial
          map={isCoin ? assets.brassTex : assets.wroughtIronTex}
          color={isCoin ? '#f5d076' : '#334155'}
          metalness={0.8}
          roughness={0.3}
        />
      </mesh>
      {SIDE_PAIR.map((s) => (
        <group key={`sbz-${s.id}`} position={[s.sign * 0.84, 0, 0.62]}>
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.14, 0.18, 0.28, 8]} />
            <meshStandardMaterial map={assets.stoneTex} {...MAT_STONE} />
          </mesh>
          <mesh position={[0, 0.36, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.06, 0.2, 6]} />
            <meshStandardMaterial map={assets.wroughtIronTex} {...MAT_IRON} />
          </mesh>
          <mesh geometry={assets.flameGeom} position={[0, 0.46, 0]} scale={0.42}>
            <meshStandardMaterial
              color="#fef08a"
              emissive={isCoin ? '#eab308' : '#f97316'}
              emissiveIntensity={2.2}
            />
          </mesh>
        </group>
      ))}
      {isCoin ? (
        <group position={[-0.78, 0.0, -0.68]} rotation={[0, 0.55, 0]}>
          <mesh position={[0, 0.14, 0]} castShadow>
            <boxGeometry args={[0.42, 0.28, 0.28]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.31, 0]}>
            <boxGeometry args={[0.36, 0.09, 0.22]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#eab308"
              emissiveIntensity={1.6}
              metalness={0.65}
            />
          </mesh>
        </group>
      ) : (
        <group position={[-0.84, 0.13, -0.64]}>
          <mesh castShadow>
            <sphereGeometry args={[0.12, 10, 10]} />
            <meshStandardMaterial map={assets.metalTex} metalness={0.82} roughness={0.32} />
          </mesh>
          <mesh position={[0.22, 0, 0.06]} castShadow>
            <sphereGeometry args={[0.12, 10, 10]} />
            <meshStandardMaterial map={assets.metalTex} metalness={0.82} roughness={0.32} />
          </mesh>
          <mesh position={[0.11, 0.18, 0.02]} castShadow>
            <sphereGeometry args={[0.12, 10, 10]} />
            <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={1.3} />
          </mesh>
        </group>
      )}
      <group ref={animRefs.turretRef} position={[0, 0.27, 0]}>
        {SIDE_PAIR.map((s) => (
          <mesh
            key={`chk-${s.id}`}
            geometry={assets.carriageCheekGeom}
            position={[s.sign * 0.36, 0.38, -0.04]}
            rotation={[0, Math.PI / 2, 0]}
            castShadow
          >
            <meshStandardMaterial
              map={assets.woodTex}
              bumpMap={assets.woodBump}
              bumpScale={0.04}
              color={level >= 4 ? '#9c6644' : '#ffffff'}
              roughness={0.8}
            />
          </mesh>
        ))}
        <mesh position={[0, 0.28, 0.26]} castShadow>
          <boxGeometry args={[0.88, 0.12, 0.14]} />
          <meshStandardMaterial map={assets.woodTex} {...MAT_WOOD} />
        </mesh>
        <mesh position={[0, 0.25, -0.36]} castShadow>
          <boxGeometry args={[0.88, 0.12, 0.14]} />
          <meshStandardMaterial map={assets.woodTex} {...MAT_WOOD} />
        </mesh>
        {FIRE_WHEELS.map((w) => (
          <SpokedCannonWheel key={w.id} position={w.pos} radius={w.r} />
        ))}
        {level >= 2 ? (
          <mesh position={[0, 0.64, 0.36]} rotation={[-0.18, 0, 0]} castShadow>
            <boxGeometry args={[0.96, 0.54, 0.08]} />
            <meshStandardMaterial
              map={assets.metalTex}
              color={getShieldColor(branch)}
              {...MAT_IRON}
            />
          </mesh>
        ) : null}
        <group ref={animRefs.recoilBarrelRef} position={[0, 0.68, 0]}>
          {isCoin ? (
            <FireCoinKettleTurret level={level} spinARef={animRefs.spinARef} />
          ) : (
            <FireStandardCannonTurret level={level} muzzleFlashRef={animRefs.muzzleFlashRef} />
          )}
        </group>
      </group>
    </group>
  )
}

export const FireTowerBody = memo(FireTowerBodyImpl)
