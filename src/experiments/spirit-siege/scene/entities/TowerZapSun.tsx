import { memo, useMemo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'
import { MAT_BRASS, MAT_IRON, MAT_METAL, MAT_STONE, type TowerBodyProps } from './TowerBases.tsx'

const SIDE_PAIR = [
  { id: 'left', sign: -1 },
  { id: 'right', sign: 1 },
] as const

const PYLON_LEGS = [
  { id: 'fl', sx: -1, sz: 1 },
  { id: 'fr', sx: 1, sz: 1 },
  { id: 'bl', sx: -1, sz: -1 },
  { id: 'br', sx: 1, sz: -1 },
] as const

const PYLON_RINGS = [
  { id: 'low', u: 0.38 },
  { id: 'high', u: 0.74 },
] as const

function ZapObservatoryTower({ level, animRefs }: Omit<TowerBodyProps, 'branch'>) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group>
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.76, 0.84, 0.98, 16]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          color="#94a3b8"
          roughness={0.72}
        />
      </mesh>
      {SIDE_PAIR.map((s) => (
        <group key={`pt-${s.id}`} position={[s.sign * 0.9, 0.72, 0]}>
          <mesh position={[-s.sign * 0.14, 0.12, 0]}>
            <boxGeometry args={[0.22, 0.08, 0.12]} />
            <meshStandardMaterial map={assets.brassTex} {...MAT_BRASS} />
          </mesh>
          <mesh castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.76, 12]} />
            <meshStandardMaterial color="#f472b6" emissive="#db2777" emissiveIntensity={1.9} />
          </mesh>
          <mesh position={[0, 0.4, 0]}>
            <cylinderGeometry args={[0.19, 0.19, 0.08, 12]} />
            <meshStandardMaterial color="#b45309" {...MAT_BRASS} />
          </mesh>
          <mesh position={[0, -0.4, 0]}>
            <cylinderGeometry args={[0.19, 0.19, 0.08, 12]} />
            <meshStandardMaterial color="#b45309" {...MAT_BRASS} />
          </mesh>
        </group>
      ))}
      <group ref={animRefs.turretRef} position={[0, 1.24, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.74, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial map={assets.metalTex} color="#c98528" {...MAT_METAL} />
        </mesh>
        <group ref={animRefs.recoilBarrelRef} position={[0, 0.28, 0.2]}>
          <mesh
            geometry={assets.cannonBarrelGeom}
            position={[0, 0, 0.62]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[0.82, 1.15 + (level - 3) * 0.16, 0.82]}
            castShadow
          >
            <meshStandardMaterial color="#f59e0b" metalness={0.88} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0, 1.25 + (level - 3) * 0.18]}>
            <sphereGeometry args={[0.18, 12, 12]} />
            <meshStandardMaterial color="#fbcfe8" emissive="#ec4899" emissiveIntensity={2.6} />
          </mesh>
          {level >= 4 ? (
            <mesh position={[0, 0, 0.88]}>
              <torusGeometry args={[0.32, 0.048, 8, 18]} />
              <meshStandardMaterial color="#f472b6" emissive="#db2777" emissiveIntensity={2.1} />
            </mesh>
          ) : null}
        </group>
        {level >= 5 ? (
          <group ref={animRefs.spinBRef} position={[0, 0.48, 0]}>
            <mesh rotation={[0.5, 0, 0]}>
              <torusGeometry args={[0.98, 0.055, 8, 24]} />
              <meshStandardMaterial color="#f472b6" emissive="#a855f7" emissiveIntensity={2.2} />
            </mesh>
          </group>
        ) : null}
      </group>
    </group>
  )
}

function ZapStormPylon({
  level,
  spinBRef,
}: {
  level: 1 | 2 | 3 | 4 | 5
  spinBRef: TowerBodyProps['animRefs']['spinBRef']
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const pylonH = 1.82 + (level - 3) * 0.3
  const orbSpan = 0.6 + (level - 3) * 0.12
  return (
    <group position={[0, 1.35, 0]}>
      {PYLON_LEGS.map((leg) => (
        <mesh
          key={`lt-${leg.id}`}
          position={[leg.sx * 0.32, pylonH * 0.5, leg.sz * 0.32]}
          rotation={[leg.sz > 0 ? -0.11 : 0.11, 0, leg.sx > 0 ? 0.11 : -0.11]}
          castShadow
        >
          <cylinderGeometry args={[0.045, 0.068, pylonH, 8]} />
          <meshStandardMaterial map={assets.metalTex} metalness={0.82} roughness={0.28} />
        </mesh>
      ))}
      {PYLON_RINGS.map((ring) => (
        <mesh key={ring.id} position={[0, pylonH * ring.u, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.42 - ring.u * 0.14, 0.032, 6, 16]} />
          <meshStandardMaterial map={assets.wroughtIronTex} {...MAT_IRON} />
        </mesh>
      ))}
      <mesh
        geometry={assets.helixCoilGeom}
        position={[0, 0.35, 0]}
        scale={[0.8, 1.15 + (level - 3) * 0.24, 0.8]}
        castShadow
      >
        <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.18} />
      </mesh>
      <group ref={spinBRef} position={[0, pylonH + 0.16, 0]}>
        <mesh>
          <sphereGeometry args={[0.28 + (level - 3) * 0.04, 14, 14]} />
          <meshStandardMaterial color="#f3e8ff" emissive="#a855f7" emissiveIntensity={2.8} />
        </mesh>
        <mesh>
          <boxGeometry args={[1.18 + (level - 3) * 0.24, 0.075, 0.075]} />
          <meshStandardMaterial color="#d97706" metalness={0.85} />
        </mesh>
        {SIDE_PAIR.map((s) => (
          <mesh key={`so-${s.id}`} position={[s.sign * orbSpan, 0, 0]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial color="#67e8f9" emissive="#38bdf8" emissiveIntensity={2.4} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function ZapGeneratorPylon({ level, animRefs }: Omit<TowerBodyProps, 'branch'>) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const jarSlots =
    level >= 2
      ? [
          { id: 'left', x: -0.72 },
          { id: 'right', x: 0.72 },
        ]
      : [{ id: 'left', x: -0.72 }]
  return (
    <group>
      <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.2, 0.94, 1.1]} />
        <meshStandardMaterial
          map={assets.metalTex}
          color="#94a3b8"
          metalness={0.55}
          roughness={0.52}
        />
      </mesh>
      <mesh position={[0, 1.24, 0]} rotation={[0, 0, 0.1]} castShadow>
        <boxGeometry args={[1.4, 0.12, 1.26]} />
        <meshStandardMaterial map={assets.metalTex} color="#64748b" {...MAT_METAL} />
      </mesh>
      {jarSlots.map((j) => (
        <group key={`lj-${j.id}`} position={[j.x, 0.56, 0.34]}>
          <mesh>
            <cylinderGeometry args={[0.15, 0.15, 0.54, 12]} />
            <meshStandardMaterial color="#d8b4fe" emissive="#a855f7" emissiveIntensity={2.0} />
          </mesh>
          <mesh position={[0, 0.29, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.06, 10]} />
            <meshStandardMaterial color="#d97706" {...MAT_BRASS} />
          </mesh>
        </group>
      ))}
      {level >= 2 ? (
        <group
          ref={animRefs.spinARef}
          position={[0.66, 0.72, -0.18]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <mesh>
            <torusGeometry args={[0.31, 0.055, 8, 16]} />
            <meshStandardMaterial color="#d97706" {...MAT_BRASS} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.58, 0.06, 0.05]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.82} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <boxGeometry args={[0.58, 0.06, 0.05]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.82} />
          </mesh>
        </group>
      ) : null}
      <mesh position={[0, 1.28, 0]} castShadow>
        <cylinderGeometry args={[0.52, 0.58, 0.16, 12]} />
        <meshStandardMaterial map={assets.wroughtIronTex} color="#334155" {...MAT_IRON} />
      </mesh>
      {level <= 2 ? (
        <group ref={animRefs.turretRef} position={[0, 1.35, 0]}>
          <mesh geometry={assets.insulatorGeom} scale={[0.92, 0.95, 0.92]} castShadow>
            <meshStandardMaterial map={assets.porcelainTex} roughness={0.32} metalness={0.06} />
          </mesh>
          <mesh geometry={assets.helixCoilGeom} castShadow>
            <meshStandardMaterial map={assets.brassTex} color="#e09042" {...MAT_BRASS} />
          </mesh>
          <mesh position={[0, 1.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.26, 0.08, 10, 20]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 1.18, 0]}>
            <sphereGeometry args={[0.2, 12, 12]} />
            <meshStandardMaterial color="#f3e8ff" emissive="#a855f7" emissiveIntensity={2.6} />
          </mesh>
          <group ref={animRefs.spinBRef} position={[0, 1.18, 0]}>
            <mesh rotation={[0.55, 0, 0]}>
              <torusGeometry args={[0.38, 0.028, 8, 20]} />
              <meshStandardMaterial map={assets.brassTex} {...MAT_BRASS} />
            </mesh>
          </group>
        </group>
      ) : (
        <ZapStormPylon level={level} spinBRef={animRefs.spinBRef} />
      )}
    </group>
  )
}

function ZapTowerBodyImpl({ level, branch, animRefs }: TowerBodyProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group>
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.68, 0.24, 1.68]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          {...MAT_STONE}
        />
      </mesh>
      {branch === 'boss_beam' ? (
        <ZapObservatoryTower level={level} animRefs={animRefs} />
      ) : (
        <ZapGeneratorPylon level={level} animRefs={animRefs} />
      )}
    </group>
  )
}

export const ZapTowerBody = memo(ZapTowerBodyImpl)
