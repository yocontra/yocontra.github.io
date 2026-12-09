import { memo, useMemo } from 'react'
import type { TowerBranch } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import type { TowerBodyProps } from './TowerBases.tsx'

const PERCH_POSTS = [
  { id: 'fl', x: -0.48, z: 0.48 },
  { id: 'fr', x: 0.48, z: 0.48 },
  { id: 'bl', x: -0.48, z: -0.48 },
  { id: 'br', x: 0.48, z: -0.48 },
] as const

const BALUSTERS = [0, 1, 2, 3, 4, 5, 6, 7] as const
const GATLING_BARRELS = [0, 1, 2, 3] as const
const CANOPY_POSTS = [-0.44, 0.44] as const
const ALCH_TRIPOD = [0, 1, 2] as const

function getSniperShieldColor(branch: TowerBranch): string {
  if (branch === 'heavy_cripple') {
    return '#cbd5e1'
  }
  if (branch === 'rapid_shot') {
    return '#d97706'
  }
  return '#64748b'
}

export function SniperTowerBody({ level, branch, animRefs }: TowerBodyProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const flashZ =
    branch === 'rapid_shot'
      ? 0.88 + (1.15 + (level - 3) * 0.16) * 0.52
      : 0.96 + (1.45 + (level - 1) * 0.14) * 0.52

  return (
    <group>
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.82, 0.94, 0.48, 8]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.06}
          roughness={0.86}
        />
      </mesh>
      {PERCH_POSTS.map((lp) => (
        <mesh key={`sp-${lp.id}`} position={[lp.x, 1.1, lp.z]} castShadow>
          <boxGeometry args={[0.14, 1.4, 0.14]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
        </mesh>
      ))}
      <mesh position={[0, 1.84, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.84, 0.88, 0.16, 8]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.76, 0.034, 8, 20]} />
        <meshStandardMaterial map={assets.brassTex} metalness={0.78} roughness={0.3} />
      </mesh>
      {BALUSTERS.map((bi) => {
        const a = (bi * Math.PI) / 4
        return (
          <mesh key={`sb-${bi}`} position={[Math.cos(a) * 0.76, 1.98, Math.sin(a) * 0.76]}>
            <cylinderGeometry args={[0.02, 0.022, 0.24, 6]} />
            <meshStandardMaterial map={assets.wroughtIronTex} metalness={0.76} roughness={0.34} />
          </mesh>
        )
      })}
      <group position={[0.64, 1.6, 0.64]}>
        <mesh position={[-0.1, 0.12, -0.1]} rotation={[0, Math.PI / 4, 0]}>
          <boxGeometry args={[0.035, 0.035, 0.26]} />
          <meshStandardMaterial map={assets.wroughtIronTex} metalness={0.78} roughness={0.34} />
        </mesh>
        <mesh geometry={assets.victorianLanternGeom} scale={0.56}>
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.0} />
        </mesh>
      </group>
      <group ref={animRefs.turretRef} position={[0, 2.22, 0]}>
        {level >= 2 && (
          <group position={[0, 0.34, 0]}>
            {CANOPY_POSTS.map((cx) => (
              <mesh key={`sc-${cx}`} position={[cx, -0.02, -0.34]} castShadow>
                <cylinderGeometry args={[0.034, 0.04, 0.86, 6]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  metalness={0.76}
                  roughness={0.34}
                />
              </mesh>
            ))}
            <mesh position={[0, 0.68, -0.1]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[0.92, 0.68, 4]} />
              <meshStandardMaterial
                map={assets.slateRoofTex}
                bumpMap={assets.slateRoofBump}
                bumpScale={0.04}
                color={branch === 'heavy_cripple' ? '#475569' : '#64748b'}
                roughness={0.72}
              />
            </mesh>
          </group>
        )}
        <mesh position={[0, -0.1, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.34, 0.36, 10]} />
          <meshStandardMaterial
            map={assets.metalTex}
            color="#475569"
            metalness={0.72}
            roughness={0.34}
          />
        </mesh>
        {level >= 2 && (
          <mesh position={[0, 0.12, 0.3]} castShadow>
            <boxGeometry args={[0.74, 0.42, 0.07]} />
            <meshStandardMaterial
              map={assets.metalTex}
              color={getSniperShieldColor(branch)}
              metalness={0.82}
              roughness={0.28}
            />
          </mesh>
        )}
        <group ref={animRefs.recoilBarrelRef}>
          <mesh position={[0, 0.1, 0.02]} castShadow>
            <boxGeometry args={[0.28, 0.24, 0.72]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.78} />
          </mesh>
          {branch === 'rapid_shot' ? (
            <group ref={animRefs.spinARef} position={[0, 0.12, 0.88]}>
              {GATLING_BARRELS.map((bi) => {
                const a = (bi * Math.PI) / 2
                return (
                  <mesh
                    key={`gb-${bi}`}
                    position={[Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0]}
                    rotation={[Math.PI / 2, 0, 0]}
                    castShadow
                  >
                    <cylinderGeometry args={[0.045, 0.05, 1.15 + (level - 3) * 0.16, 8]} />
                    <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.2} />
                  </mesh>
                )
              })}
              <mesh position={[0, 0, 0.28]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.19, 0.19, 0.08, 12]} />
                <meshStandardMaterial color="#d4af37" metalness={0.84} roughness={0.24} />
              </mesh>
            </group>
          ) : (
            <group>
              <mesh position={[0, 0.14, 0.96]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry
                  args={[
                    branch === 'heavy_cripple' ? 0.085 : 0.058,
                    branch === 'heavy_cripple' ? 0.12 : 0.08,
                    1.45 + (level - 1) * 0.14,
                    10,
                  ]}
                />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color="#e2e8f0"
                  metalness={0.86}
                  roughness={0.2}
                />
              </mesh>
              <mesh position={[0, 0.34, 0.24]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.065, 0.055, 0.64, 10]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
              </mesh>
              <mesh position={[0, 0.34, 0.58]}>
                <sphereGeometry args={[0.06, 8, 8]} />
                <meshBasicMaterial color={branch === 'heavy_cripple' ? '#f87171' : '#38bdf8'} />
              </mesh>
            </group>
          )}
          <mesh
            ref={animRefs.muzzleFlashRef}
            position={[0, branch === 'rapid_shot' ? 0.12 : 0.14, flashZ]}
            visible={false}
          >
            <octahedronGeometry args={[0.32, 0]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.95} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

function AlchTowerBodyImpl({ level, branch, animRefs }: TowerBodyProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const cScale = 1.18 + (level - 1) * 0.06
  const bellyR = 0.52 * cScale
  const rimY = 0.34 + 0.68 * cScale
  const archR = bellyR + 0.15
  const turretY = 0.34 + 0.78 * cScale
  const isWarBrew = branch === 'war_brew'
  const flaskR = Math.max(0.84, bellyR + 0.2)

  return (
    <group>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.98, 1.08, 0.28, 12]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          roughness={0.86}
        />
      </mesh>
      {ALCH_TRIPOD.map((li) => {
        const a = (li * Math.PI * 2) / 3
        return (
          <mesh
            key={`tl-${li}`}
            position={[Math.cos(a) * 0.34 * cScale, 0.34, Math.sin(a) * 0.34 * cScale]}
            castShadow
          >
            <cylinderGeometry args={[0.045, 0.065, 0.22, 6]} />
            <meshStandardMaterial map={assets.wroughtIronTex} metalness={0.78} roughness={0.34} />
          </mesh>
        )
      })}
      <mesh geometry={assets.cauldronGeom} position={[0, 0.34, 0]} scale={cScale} castShadow>
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color={isWarBrew ? '#b45309' : '#384152'}
          metalness={0.76}
          roughness={0.32}
        />
      </mesh>
      {[-archR, archR].map((ax) => (
        <mesh
          key={ax < 0 ? 'arch-l' : 'arch-r'}
          position={[ax, 0.28 + (rimY - 0.28) * 0.5, 0]}
          castShadow
        >
          <cylinderGeometry args={[0.042, 0.05, rimY - 0.28, 8]} />
          <meshStandardMaterial map={assets.wroughtIronTex} metalness={0.78} roughness={0.34} />
        </mesh>
      ))}
      <mesh position={[0, rimY, 0]} castShadow>
        <torusGeometry args={[archR, 0.042, 8, 22, Math.PI]} />
        <meshStandardMaterial map={assets.wroughtIronTex} metalness={0.78} roughness={0.34} />
      </mesh>
      <mesh position={[0, 0.34 + 0.38 * cScale, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[bellyR + 0.035, 0.038, 8, 22]} />
        <meshStandardMaterial map={assets.brassTex} metalness={0.82} roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.34 + 0.65 * cScale, 0]}>
        <cylinderGeometry args={[0.37 * cScale, 0.37 * cScale, 0.07, 16]} />
        <meshStandardMaterial
          color={isWarBrew ? '#bef264' : '#34d399'}
          emissive={isWarBrew ? '#84cc16' : '#10b981'}
          emissiveIntensity={2.1}
        />
      </mesh>
      {ALCH_TRIPOD.map((fi) => {
        const a = (fi * Math.PI * 2) / 3 + Math.PI / 6
        return (
          <group key={`af-${fi}`} position={[Math.cos(a) * flaskR, 0.28, Math.sin(a) * flaskR]}>
            <mesh position={[0, 0.02, 0]}>
              <cylinderGeometry args={[0.14, 0.16, 0.04, 10]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
            </mesh>
            <mesh position={[0, 0.17, 0]} castShadow>
              <sphereGeometry args={[0.14, 10, 10]} />
              <meshStandardMaterial
                color={isWarBrew ? '#fde047' : '#4ade80'}
                emissive={isWarBrew ? '#eab308' : '#10b981'}
                emissiveIntensity={1.6}
                transparent
                opacity={0.88}
              />
            </mesh>
            <mesh position={[0, 0.33, 0]}>
              <cylinderGeometry args={[0.048, 0.058, 0.14, 8]} />
              <meshStandardMaterial color="#d4af37" metalness={0.82} roughness={0.26} />
            </mesh>
          </group>
        )
      })}
      <group ref={animRefs.turretRef} position={[0, turretY, 0]}>
        <group ref={animRefs.recoilBarrelRef}>
          <mesh
            geometry={assets.cannonBarrelGeom}
            position={[0, 0.12, 0.36]}
            rotation={[Math.PI / 2 - 0.42, 0, 0]}
            scale={[0.82, 0.78 + (level - 1) * 0.06, 0.82]}
            castShadow
          >
            <meshStandardMaterial
              map={isWarBrew ? assets.brassTex : assets.metalTex}
              color={isWarBrew ? '#f5d076' : '#14b8a6'}
              metalness={0.76}
              roughness={0.3}
            />
          </mesh>
        </group>
      </group>
      {level >= 3 && (
        <group ref={animRefs.spinBRef} position={[0, rimY + archR + 0.18, 0]}>
          {ALCH_TRIPOD.map((oi) => {
            const a = (oi * Math.PI * 2) / 3
            return (
              <mesh key={`ao-${oi}`} position={[Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56]}>
                <octahedronGeometry args={[0.12 + (level - 3) * 0.022, 0]} />
                <meshStandardMaterial
                  color={isWarBrew ? '#fef08a' : '#86efac'}
                  emissive={isWarBrew ? '#a3e635' : '#10b981'}
                  emissiveIntensity={2.2}
                />
              </mesh>
            )
          })}
        </group>
      )}
    </group>
  )
}

export const AlchTowerBody = memo(AlchTowerBodyImpl)
