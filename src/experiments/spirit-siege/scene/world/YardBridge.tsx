import { useMemo } from 'react'
import type { MapTileLayout } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'

export type YardBridgeDef = MapTileLayout['bridges'][number]

export function YardBridge({ br }: { br: YardBridgeDef }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const planks = [-0.96, -0.64, -0.32, 0, 0.32, 0.64, 0.96]

  return (
    <group position={[br.x, 0, br.z]} rotation={[0, br.rotY, 0]}>
      {[-1, 1].map((side) => (
        <group key={`ba-${side}`}>
          <mesh position={[side * 1.18, 0.19, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.24, 0.19, 2.04]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[side * 1.39, 0.155, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.175, 0.125, 1.98]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.04}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[side * 1.56, 0.125, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.065, 1.92]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.04}
              roughness={0.86}
            />
          </mesh>
        </group>
      ))}
      {[-0.82, 0.82].map((rz) => (
        <mesh
          key={`bar-${rz}`}
          geometry={assets.bridgeArchRibGeom}
          position={[0, 0.02, rz]}
          scale={[1, 0.64, 1]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial map={assets.woodTex} color="#5b3a22" roughness={0.84} />
        </mesh>
      ))}
      {planks.map((px) => {
        const camber = (1 - (px / 1.15) ** 2) * 0.14
        return (
          <mesh
            key={`plk-${px}`}
            position={[px, 0.24 + camber, 0]}
            rotation={[0, 0, -px * 0.16]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.28, 0.08, 1.92]} />
            <meshStandardMaterial
              map={assets.woodTex}
              bumpMap={assets.woodBump}
              bumpScale={0.05}
              roughness={0.82}
            />
          </mesh>
        )
      })}
      {[-0.94, 0.94].map((rz) => (
        <group key={`brl-${rz}`} position={[0, 0, rz]}>
          <mesh position={[0, 0.78, 0]} castShadow>
            <boxGeometry args={[2.56, 0.08, 0.1]} />
            <meshStandardMaterial map={assets.woodTex} color="#5c3923" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[2.46, 0.045, 0.05]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262538"
              metalness={0.74}
              roughness={0.36}
            />
          </mesh>
          {[-0.78, -0.4, 0, 0.4, 0.78].map((bx) => (
            <mesh key={`bpk-${bx}`} position={[bx, 0.56, 0]}>
              <cylinderGeometry args={[0.018, 0.02, 0.44, 6]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#262538"
                metalness={0.76}
                roughness={0.34}
              />
            </mesh>
          ))}
          {[-0.58, 0.58].map((dx) => (
            <group key={`bx-${dx}`}>
              <mesh position={[dx, 0.58, 0]} rotation={[0, 0, 0.65]}>
                <boxGeometry args={[0.42, 0.026, 0.026]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#262538"
                  metalness={0.76}
                  roughness={0.34}
                />
              </mesh>
              <mesh position={[dx, 0.58, 0]} rotation={[0, 0, -0.65]}>
                <boxGeometry args={[0.42, 0.026, 0.026]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#262538"
                  metalness={0.76}
                  roughness={0.34}
                />
              </mesh>
            </group>
          ))}
          {[-1.18, 0, 1.18].map((px) => {
            const isCenter = px === 0
            return (
              <group key={`bp-${px}`} position={[px, 0.5, 0]}>
                <mesh castShadow>
                  <boxGeometry
                    args={[isCenter ? 0.15 : 0.22, isCenter ? 0.66 : 0.78, isCenter ? 0.15 : 0.22]}
                  />
                  <meshStandardMaterial
                    map={isCenter ? assets.woodTex : assets.stoneTex}
                    color={isCenter ? '#5e3920' : '#94a3b8'}
                    roughness={0.84}
                  />
                </mesh>
                {isCenter ? null : (
                  <>
                    <mesh position={[0, 0.42, 0]}>
                      <boxGeometry args={[0.26, 0.06, 0.26]} />
                      <meshStandardMaterial
                        map={assets.plasterTrimTex}
                        color="#cbd5e1"
                        roughness={0.74}
                      />
                    </mesh>
                    <mesh position={[0, 0.54, 0]} castShadow>
                      <sphereGeometry args={[0.11, 10, 8]} />
                      <meshStandardMaterial
                        map={assets.stoneTex}
                        color="#9aa6ba"
                        roughness={0.82}
                      />
                    </mesh>
                  </>
                )}
              </group>
            )
          })}
        </group>
      ))}
    </group>
  )
}
