import type { RefObject } from 'react'
import { useMemo } from 'react'
import type { Group } from 'three'
import { DoubleSide } from 'three'
import type { HomeUpgradesState } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { IRON_COLOR } from './HauntedHouseDetails.tsx'

export function HouseUpgradesDecor({
  upgrades,
  centuryCrown,
  centuryHaloRef,
}: {
  upgrades: HomeUpgradesState
  centuryCrown: boolean
  centuryHaloRef: RefObject<Group | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const sconceCornerPosts: [number, number, number][] = [
    [-0.085, 0, -0.065],
    [0.085, 0, -0.065],
    [-0.085, 0, 0.105],
    [0.085, 0, 0.105],
  ]

  return (
    <>
      {upgrades.sturdy_roof >= 1 ? (
        <group position={[0, 6.62, 0]}>
          <mesh castShadow>
            <octahedronGeometry args={[0.32 + upgrades.sturdy_roof * 0.06, 0]} />
            <meshStandardMaterial
              map={assets.brassTex}
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={2.1}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.52, 0.05, 6, 16]} />
            <meshStandardMaterial
              map={assets.brassTex}
              emissive="#f59e0b"
              emissiveIntensity={1.5}
            />
          </mesh>
        </group>
      ) : null}

      {centuryCrown ? (
        <group ref={centuryHaloRef} position={[0, 7.42, 0]} raycast={() => null}>
          <mesh>
            <octahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial
              color="#fffbeb"
              emissive="#fbbf24"
              emissiveIntensity={2.5}
              metalness={0.4}
              roughness={0.18}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.18, 0.055, 8, 28]} />
            <meshStandardMaterial
              map={assets.brassTex}
              color="#fef08a"
              emissive="#d97706"
              emissiveIntensity={1.45}
              metalness={0.88}
              roughness={0.2}
            />
          </mesh>
          <mesh rotation={[0.62, 0.4, 0]}>
            <torusGeometry args={[0.88, 0.04, 8, 24]} />
            <meshStandardMaterial
              color="#a7f3d0"
              emissive="#34d399"
              emissiveIntensity={1.85}
              metalness={0.6}
              roughness={0.22}
            />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((ci) => {
            const a = (ci * Math.PI) / 4
            return (
              <mesh
                key={`cr-${ci}`}
                position={[Math.cos(a) * 1.38, 0, Math.sin(a) * 1.38]}
                rotation={[0, -a, -Math.PI / 2]}
              >
                <coneGeometry args={[0.075, 0.34, 4]} />
                <meshStandardMaterial color="#fef9c3" emissive="#f59e0b" emissiveIntensity={2.1} />
              </mesh>
            )
          })}
          <mesh position={[0, 2.1, 0]}>
            <cylinderGeometry args={[0.45, 0.14, 4.2, 12, 1, true]} />
            <meshBasicMaterial
              color="#fef08a"
              transparent
              opacity={0.13}
              side={DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      ) : null}

      {[-0.94, 0.94].map((px) => (
        <group key={`pmk-${px}`} position={[px, 0.64, 3.04]} scale={0.86}>
          <mesh geometry={assets.pumpkinGeom} castShadow>
            <meshStandardMaterial
              map={assets.pumpkinTex}
              bumpMap={assets.pumpkinBump}
              bumpScale={0.05}
              emissive="#ea580c"
              emissiveIntensity={0.85}
              roughness={0.6}
            />
          </mesh>
          <mesh geometry={assets.pumpkinStemGeom}>
            <meshStandardMaterial map={assets.barkTex} color="#2e6b3f" roughness={0.85} />
          </mesh>
          <mesh position={[-0.08, 0.04, 0.26]}>
            <boxGeometry args={[0.06, 0.06, 0.04]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
          <mesh position={[0.08, 0.04, 0.26]}>
            <boxGeometry args={[0.06, 0.06, 0.04]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
          <mesh position={[0, -0.06, 0.26]}>
            <boxGeometry args={[0.16, 0.05, 0.04]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        </group>
      ))}

      {[-0.74, 0.74].map((lx) => (
        <group key={`lan-${lx}`} position={[lx, 1.72, 2.78]}>
          <mesh position={[0, 0.06, -0.07]}>
            <boxGeometry args={[0.05, 0.05, 0.14]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color={IRON_COLOR}
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.16, 0.24, 0.16]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.65 + upgrades.porch_lamps * 0.4}
              roughness={0.28}
            />
          </mesh>
          {sconceCornerPosts.map((cp) => (
            <mesh key={`psb-${cp[0]}-${cp[2]}`} position={cp}>
              <boxGeometry args={[0.024, 0.26, 0.024]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color={IRON_COLOR}
                metalness={0.82}
                roughness={0.3}
              />
            </mesh>
          ))}
          <mesh position={[0, 0.17, 0.02]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.16, 0.12, 4]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color={IRON_COLOR}
              metalness={0.82}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, -0.15, 0.02]}>
            <boxGeometry args={[0.18, 0.04, 0.18]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color={IRON_COLOR}
              metalness={0.82}
              roughness={0.3}
            />
          </mesh>
        </group>
      ))}

      {upgrades.porch_lamps >= 1 ? (
        <group position={[0, 0, 3.16]}>
          {[-1.65, 1.65].map((lx) => (
            <group key={`pl-${lx}`} position={[lx, 0, 0]}>
              <mesh position={[0, 0.16, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.18, 0.32, 8]} />
                <meshStandardMaterial map={assets.stoneTex} roughness={0.86} />
              </mesh>
              <mesh position={[0, 1.05, 0]} castShadow>
                <cylinderGeometry args={[0.05, 0.08, 1.72, 10]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color={IRON_COLOR}
                  metalness={0.76}
                  roughness={0.34}
                />
              </mesh>
              <mesh position={[0, 2.02, 0]}>
                <sphereGeometry args={[0.18, 14, 12]} />
                <meshStandardMaterial
                  color="#fef3c7"
                  emissive="#fb923c"
                  emissiveIntensity={1.9}
                  roughness={0.25}
                />
              </mesh>
              <mesh position={[0, 2.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.19, 0.02, 6, 16]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.26} />
              </mesh>
              <mesh position={[0, 2.21, 0]}>
                <coneGeometry args={[0.09, 0.14, 8]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color={IRON_COLOR}
                  metalness={0.8}
                  roughness={0.3}
                />
              </mesh>
            </group>
          ))}
        </group>
      ) : null}
    </>
  )
}
