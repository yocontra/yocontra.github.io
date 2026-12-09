import { memo, useMemo } from 'react'
import type { TowerBranch } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { MAT_BRASS, MAT_IRON, MAT_METAL, type TowerBodyProps } from './TowerBases.tsx'

const CANDLE_CORNERS = [0, 1, 2, 3] as const
const RADIAL_MAX = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as const

function getSpireRoofColor(branch: TowerBranch): string {
  if (branch === 'mega_blast') {
    return '#b45309'
  }
  if (branch === 'team_light') {
    return '#f5d076'
  }
  return '#7b82a8'
}

function SunLanternSpire({
  level,
  branch,
  spinARef,
}: {
  level: 1 | 2 | 3 | 4 | 5
  branch: TowerBranch
  spinARef: TowerBodyProps['animRefs']['spinARef']
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const capY = 1.05 + (level - 1) * 0.1
  const spireScaleY = 0.64 + (level - 1) * 0.06
  const spireTipY = 0.06 + 2.34 * spireScaleY
  const isTeamLight = branch === 'team_light'
  return (
    <group position={[0, capY, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.74, 0.64, 0.14, 8]} />
        <meshStandardMaterial
          map={isTeamLight ? assets.brassTex : assets.wroughtIronTex}
          {...MAT_IRON}
        />
      </mesh>
      <mesh
        geometry={assets.victorianSpireGeom}
        position={[0, 0.06, 0]}
        scale={[0.76, spireScaleY, 0.76]}
        castShadow
      >
        <meshStandardMaterial
          map={isTeamLight ? assets.brassTex : assets.slateRoofTex}
          bumpMap={assets.slateRoofBump}
          bumpScale={0.04}
          color={getSpireRoofColor(branch)}
          metalness={isTeamLight ? 0.72 : 0.2}
          roughness={isTeamLight ? 0.3 : 0.68}
        />
      </mesh>
      {branch === 'mega_blast' && level >= 4 ? (
        <group position={[0, spireTipY + 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <group ref={spinARef}>
            <mesh>
              <torusGeometry args={[0.42, 0.032, 8, 20]} />
              <meshStandardMaterial map={assets.brassTex} {...MAT_BRASS} />
            </mesh>
            {RADIAL_MAX.slice(0, 8).map((k) => {
              const a = (k * Math.PI) / 4
              return (
                <mesh
                  key={`exr-${k}`}
                  position={[Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0]}
                  rotation={[0, 0, a - Math.PI / 2]}
                >
                  <coneGeometry args={[0.07, 0.32, 4]} />
                  <meshStandardMaterial
                    color="#fde047"
                    emissive="#f59e0b"
                    emissiveIntensity={2.2}
                  />
                </mesh>
              )
            })}
          </group>
        </group>
      ) : null}
      {isTeamLight ? (
        <group position={[0, spireTipY + 0.34, 0]}>
          <mesh>
            <torusGeometry args={[0.34, 0.042, 8, 20]} />
            <meshStandardMaterial
              map={assets.brassTex}
              emissive="#eab308"
              emissiveIntensity={1.2}
              metalness={0.84}
            />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.15, 12, 12]} />
            <meshStandardMaterial color="#dcfce7" emissive="#34d399" emissiveIntensity={2.5} />
          </mesh>
        </group>
      ) : null}
    </group>
  )
}

function SunTowerBodyImpl({ level, branch, animRefs }: TowerBodyProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const isTeamLight = branch === 'team_light'
  let nozzleCount = 8
  if (branch === 'mega_blast') {
    nozzleCount = level >= 5 ? 16 : 12
  }
  const nozzles = RADIAL_MAX.slice(0, nozzleCount)
  const pillars = RADIAL_MAX.slice(0, isTeamLight && level < 5 ? 4 : 6)
  const colH = 1.05 + (level - 1) * 0.1

  return (
    <group>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.96, 1.08, 0.28, 8]} />
        <meshStandardMaterial
          map={assets.mossStoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.06}
          roughness={0.88}
        />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.78, 0.88, 0.2, 8]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          color={isTeamLight ? '#e5dfed' : '#94a3b8'}
          roughness={0.82}
        />
      </mesh>
      <mesh position={[0, 0.66, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.46, 0.62, 0.48, 8]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          color={isTeamLight ? '#d8d2e0' : '#475569'}
          roughness={0.82}
        />
      </mesh>
      {CANDLE_CORNERS.map((ci) => {
        const a = (ci * Math.PI) / 2 + Math.PI / 4
        return (
          <group key={`vc-${ci}`} position={[Math.cos(a) * 0.9, 0.28, Math.sin(a) * 0.9]}>
            <mesh position={[0, 0.02, 0]}>
              <cylinderGeometry args={[0.085, 0.07, 0.04, 8]} />
              <meshStandardMaterial map={assets.wroughtIronTex} {...MAT_IRON} />
            </mesh>
            <mesh position={[0, 0.16, 0]} castShadow>
              <cylinderGeometry args={[0.048, 0.056, 0.24, 8]} />
              <meshStandardMaterial map={assets.boneTex} roughness={0.68} />
            </mesh>
            <mesh geometry={assets.flameGeom} position={[0, 0.29, 0]} scale={0.34}>
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.3} />
            </mesh>
          </group>
        )
      })}
      <group position={[0, 1.36, 0]}>
        <mesh position={[0, -0.44, 0]} castShadow>
          <cylinderGeometry args={[0.68, 0.56, 0.16, 8]} />
          <meshStandardMaterial map={assets.wroughtIronTex} color="#262438" {...MAT_METAL} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.56, 0.052, 8, 24]} />
          <meshStandardMaterial map={assets.brassTex} {...MAT_BRASS} />
        </mesh>
        {nozzles.map((ni) => {
          const ang = (ni * Math.PI * 2) / nozzles.length
          return (
            <group
              key={`noz-${ni}`}
              position={[Math.cos(ang) * 0.64, 0, Math.sin(ang) * 0.64]}
              rotation={[0, -ang, 0]}
            >
              <mesh rotation={[0, 0, -Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.048, 0.072, 0.22, 8]} />
                <meshStandardMaterial map={assets.brassTex} {...MAT_BRASS} />
              </mesh>
              <mesh position={[0.12, 0, 0]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshBasicMaterial color={isTeamLight ? '#a7f3d0' : '#fef08a'} />
              </mesh>
            </group>
          )
        })}
      </group>
      <group position={[0, 0.94, 0]}>
        {pillars.map((pi) => {
          const a = (pi * Math.PI * 2) / pillars.length
          return (
            <group
              key={`glp-${pi}`}
              position={[Math.cos(a) * 0.48, colH * 0.5, Math.sin(a) * 0.48]}
            >
              <mesh castShadow>
                <cylinderGeometry args={[0.044, 0.056, colH, 8]} />
                <meshStandardMaterial
                  map={isTeamLight ? assets.plasterTrimTex : assets.wroughtIronTex}
                  color={isTeamLight ? '#e5dfed' : '#2a2840'}
                  metalness={isTeamLight ? 0.1 : 0.76}
                  roughness={isTeamLight ? 0.55 : 0.34}
                />
              </mesh>
              {level >= 2 && pi % 2 === 0 ? (
                <group position={[Math.cos(a) * 0.24, colH * 0.32, Math.sin(a) * 0.24]}>
                  <mesh
                    position={[-Math.cos(a) * 0.12, 0.1, -Math.sin(a) * 0.12]}
                    rotation={[0, -a, 0]}
                  >
                    <boxGeometry args={[0.24, 0.03, 0.03]} />
                    <meshStandardMaterial map={assets.wroughtIronTex} {...MAT_IRON} />
                  </mesh>
                  <mesh geometry={assets.victorianLanternGeom} scale={0.5}>
                    <meshStandardMaterial
                      color="#fef08a"
                      emissive="#f59e0b"
                      emissiveIntensity={2.1}
                    />
                  </mesh>
                </group>
              ) : null}
            </group>
          )
        })}
        <mesh position={[0, 0.54, 0]}>
          <cylinderGeometry args={[0.35, 0.38, 0.88, 12]} />
          <meshStandardMaterial
            color={isTeamLight ? '#a7f3d0' : '#fef08a'}
            emissive={isTeamLight ? '#34d399' : '#f59e0b'}
            emissiveIntensity={1.25}
            transparent
            opacity={0.34}
            depthWrite={false}
          />
        </mesh>
        <group ref={animRefs.spinBRef} position={[0, 0.56, 0]}>
          <mesh>
            <octahedronGeometry args={[0.24 + (level - 1) * 0.024, 0]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive={isTeamLight ? '#34d399' : '#fbbf24'}
              emissiveIntensity={2.6}
            />
          </mesh>
          <mesh rotation={[0.55, 0, 0]}>
            <torusGeometry args={[0.34, 0.026, 8, 22]} />
            <meshStandardMaterial map={assets.brassTex} {...MAT_BRASS} />
          </mesh>
          <mesh rotation={[-0.6, Math.PI / 2, 0]}>
            <torusGeometry args={[0.29, 0.022, 8, 22]} />
            <meshStandardMaterial map={assets.brassTex} {...MAT_BRASS} />
          </mesh>
        </group>
        <SunLanternSpire level={level} branch={branch} spinARef={animRefs.spinARef} />
      </group>
    </group>
  )
}

export const SunTowerBody = memo(SunTowerBodyImpl)
