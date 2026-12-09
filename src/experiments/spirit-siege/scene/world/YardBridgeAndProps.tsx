import { useMemo } from 'react'
import type { ShaderMaterial } from 'three'
import type { MapTileLayout } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { SculptedCrypt } from './SculptedCrypt.tsx'
import { HauntedTree } from './TreesAndCrypts.tsx'
import { AnimatedFountain } from './WaterAndAtmosphere.tsx'

export type YardPropDef = MapTileLayout['props'][number]

function StreetLampProp({
  x,
  z,
  rotY,
  luckyBellsLevel,
}: {
  x: number
  z: number
  rotY: number
  luckyBellsLevel: number
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const glowColor = luckyBellsLevel > 0 ? '#f3e8ff' : '#fef3c7'
  const emissiveCol = luckyBellsLevel > 0 ? '#a855f7' : '#f59e0b'

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.3, 0.36, 8]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.04}
          roughness={0.86}
          metalness={0}
        />
      </mesh>
      <mesh position={[0, 0.44, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.16, 0.2, 10]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#232738"
          metalness={0.72}
          roughness={0.36}
        />
      </mesh>
      <mesh position={[0, 1.38, 0]} castShadow>
        <cylinderGeometry args={[0.052, 0.088, 1.88, 12]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#232738"
          metalness={0.72}
          roughness={0.36}
        />
      </mesh>
      <mesh position={[0, 2.12, 0]}>
        <boxGeometry args={[0.5, 0.045, 0.045]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#232738"
          metalness={0.74}
          roughness={0.34}
        />
      </mesh>
      {[-0.25, 0.25].map((kx) => (
        <mesh key={`lkb-${kx}`} position={[kx, 2.12, 0]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshStandardMaterial map={assets.brassTex} metalness={0.82} roughness={0.28} />
        </mesh>
      ))}
      <group position={[0, 2.34, 0]}>
        <mesh>
          <cylinderGeometry args={[0.17, 0.08, 0.1, 6]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#1e2230"
            metalness={0.78}
            roughness={0.32}
          />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.16, 0.12, 0.38, 6]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={emissiveCol}
            emissiveIntensity={1.75 + luckyBellsLevel * 0.35}
            roughness={0.25}
          />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((ri) => {
          const a = (ri * Math.PI) / 3
          return (
            <mesh
              key={`srib-${ri}`}
              position={[Math.cos(a) * 0.16, 0.24, Math.sin(a) * 0.16]}
              rotation={[Math.sin(a) * -0.1, 0, Math.cos(a) * 0.1]}
            >
              <cylinderGeometry args={[0.014, 0.014, 0.42, 6]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#181b26"
                metalness={0.82}
                roughness={0.3}
              />
            </mesh>
          )
        })}
        <mesh position={[0, 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.22, 0.05, 6]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#1c202e"
            metalness={0.8}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 0.59, 0]} castShadow>
          <coneGeometry args={[0.23, 0.24, 6]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#1c202e"
            metalness={0.8}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 0.77, 0]}>
          <cylinderGeometry args={[0.012, 0.025, 0.16, 6]} />
          <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.26} />
        </mesh>
      </group>
      <pointLight
        position={[0, 2.58, 0]}
        color={luckyBellsLevel > 0 ? '#c084fc' : '#ffbe5c'}
        intensity={14 + luckyBellsLevel * 3}
        distance={9.5}
        decay={1.8}
        castShadow={false}
      />
    </group>
  )
}

function selectPropTreeKind(idx: number, variant: number): 'pine' | 'gnarled' | 'willow' {
  if (idx % 3 === 0) {
    return 'willow'
  }
  return variant === 0 ? 'pine' : 'gnarled'
}

export function YardPropItem({
  prop,
  idx,
  pineMats,
  leafMats,
  luckyBellsLevel,
}: {
  prop: YardPropDef
  idx: number
  pineMats: ShaderMaterial[]
  leafMats: ShaderMaterial[]
  luckyBellsLevel: number
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])

  if (prop.kind === 'fountain') {
    return <AnimatedFountain x={prop.x} z={prop.z} />
  }
  if (prop.kind === 'crypt') {
    return <SculptedCrypt x={prop.x} z={prop.z} rotY={prop.rotY} />
  }
  if (prop.kind === 'hedge') {
    return (
      <group position={[prop.x, 0, prop.z]} rotation={[0, prop.rotY, 0]} scale={0.86}>
        <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.76, 0.24, 1.44]} />
          <meshStandardMaterial
            map={assets.stoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.05}
            roughness={0.88}
            metalness={0}
          />
        </mesh>
        <mesh
          geometry={assets.foliageClusterGeom}
          position={[-0.36, 0.64, 0]}
          scale={[0.94, 0.86, 0.88]}
          material={leafMats[0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={assets.foliageClusterGeom}
          position={[0.36, 0.64, 0]}
          scale={[0.94, 0.86, 0.88]}
          material={leafMats[1 % leafMats.length]}
          castShadow
          receiveShadow
        />
        {[-0.42, 0, 0.42].map((fx) => (
          <mesh
            key={`fl-${fx}`}
            geometry={assets.flowerBloomGeom}
            position={[fx, 1.12, 0.1]}
            scale={1.15}
          >
            <meshStandardMaterial
              map={assets.foliageBladeTex}
              color="#e9d5ff"
              emissive="#a855f7"
              emissiveIntensity={1.2}
              roughness={0.55}
            />
          </mesh>
        ))}
      </group>
    )
  }
  if (prop.kind === 'tree') {
    const tIdx = prop.variant % pineMats.length
    return (
      <HauntedTree
        x={prop.x}
        z={prop.z}
        scale={0.8}
        rotY={prop.rotY}
        lean={0.04}
        kind={selectPropTreeKind(idx, prop.variant)}
        pineMat={pineMats[tIdx]}
        leafMat={leafMats[tIdx]}
      />
    )
  }
  if (prop.kind === 'grave') {
    return (
      <group position={[prop.x, 0, prop.z]} rotation={[0, prop.rotY, 0.03]}>
        <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.15, 0.2, 0.62]} />
          <meshStandardMaterial
            map={assets.mossStoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.04}
            color="#768499"
            roughness={0.9}
          />
        </mesh>
        <mesh position={[0, 0.26, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.14, 0.44]} />
          <meshStandardMaterial map={assets.stoneTex} color="#8c99ad" roughness={0.86} />
        </mesh>
        {prop.variant === 1 ? (
          <group position={[0, 0.32, 0]}>
            <mesh geometry={assets.celticCrossGeom} castShadow receiveShadow>
              <meshStandardMaterial
                map={assets.mossStoneTex}
                bumpMap={assets.stoneBump}
                bumpScale={0.05}
                roughness={0.86}
                metalness={0}
              />
            </mesh>
            <mesh position={[0, 0.82, 0]}>
              <torusGeometry args={[0.25, 0.052, 10, 20]} />
              <meshStandardMaterial
                map={assets.stoneTex}
                color="#94a3b8"
                roughness={0.82}
                metalness={0}
              />
            </mesh>
          </group>
        ) : (
          <group position={[0, 0.32, 0]}>
            <mesh geometry={assets.archGraveGeom} castShadow receiveShadow>
              <meshStandardMaterial
                map={assets.mossStoneTex}
                bumpMap={assets.stoneBump}
                bumpScale={0.05}
                roughness={0.86}
                metalness={0}
              />
            </mesh>
          </group>
        )}
        <mesh position={[0.32, 0.38, 0.22]}>
          <cylinderGeometry args={[0.045, 0.052, 0.16, 10]} />
          <meshStandardMaterial map={assets.boneTex} roughness={0.65} />
        </mesh>
        <mesh geometry={assets.flameGeom} position={[0.32, 0.46, 0.22]} scale={0.28}>
          <meshBasicMaterial color="#fef08a" />
        </mesh>
      </group>
    )
  }
  if (prop.kind === 'rock') {
    return (
      <group position={[prop.x, 0, prop.z]}>
        <mesh
          geometry={assets.boulderGeom}
          position={[0, 0.4, 0]}
          rotation={[0.2, prop.rotY, 0.1]}
          scale={0.86}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={assets.mossStoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.06}
            roughness={0.92}
            metalness={0}
          />
        </mesh>
        <mesh
          geometry={assets.boulderGeom}
          position={[0.52, 0.2, 0.28]}
          rotation={[0.4, prop.rotY + 1.1, 0.3]}
          scale={0.46}
          castShadow
        >
          <meshStandardMaterial
            map={assets.mossStoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.06}
            roughness={0.92}
            metalness={0}
          />
        </mesh>
      </group>
    )
  }
  return <StreetLampProp x={prop.x} z={prop.z} rotY={prop.rotY} luckyBellsLevel={luckyBellsLevel} />
}
