import { useMemo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'

/** Detailed Victorian Gothic Family Mausoleum. */
export function SculptedCrypt({ x, z, rotY }: { x: number; z: number; rotY: number }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const pinnacles: [number, number, number][] = [
    [-0.84, 1.82, 0.86],
    [0.84, 1.82, 0.86],
    [-0.84, 1.82, -0.82],
    [0.84, 1.82, -0.82],
  ]

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]} scale={0.86}>
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.38, 20]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.44} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.92, 0.2, 2.02]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          roughness={0.88}
        />
      </mesh>
      <mesh position={[0, 0.26, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[1.68, 0.14, 1.76]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.84} />
      </mesh>
      <mesh position={[0, 0.18, 0.94]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.14, 0.34]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.86} />
      </mesh>
      <mesh position={[0, 1.0, -0.08]} castShadow receiveShadow>
        <boxGeometry args={[1.46, 1.36, 1.44]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.06}
          roughness={0.82}
        />
      </mesh>
      {[-0.68, -0.43, 0.43, 0.68].map((cx) => (
        <group key={`cc-${cx}`} position={[cx, 0.32, 0.76]}>
          <mesh position={[0, 0.1, 0]} castShadow>
            <boxGeometry args={[0.2, 0.2, 0.2]} />
            <meshStandardMaterial map={assets.stoneTex} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.72, 0]} castShadow>
            <cylinderGeometry args={[0.072, 0.088, 1.12, 12]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#a4b0c2" roughness={0.76} />
          </mesh>
          <mesh position={[0, 1.32, 0]}>
            <boxGeometry args={[0.22, 0.1, 0.22]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#cbd5e1" roughness={0.72} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.72, 0.02]} castShadow>
        <boxGeometry args={[1.82, 0.16, 1.84]} />
        <meshStandardMaterial map={assets.stoneTex} color="#94a3b8" roughness={0.78} />
      </mesh>
      <mesh geometry={assets.cryptPedimentGeom} position={[0, 1.79, 0.02]} castShadow>
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          roughness={0.82}
        />
      </mesh>
      <mesh position={[-0.47, 2.16, 0.02]} rotation={[0, 0, 0.69]} castShadow>
        <boxGeometry args={[1.22, 0.09, 1.92]} />
        <meshStandardMaterial
          map={assets.slateRoofTex}
          bumpMap={assets.slateRoofBump}
          bumpScale={0.04}
          roughness={0.76}
        />
      </mesh>
      <mesh position={[0.47, 2.16, 0.02]} rotation={[0, 0, -0.69]} castShadow>
        <boxGeometry args={[1.22, 0.09, 1.92]} />
        <meshStandardMaterial
          map={assets.slateRoofTex}
          bumpMap={assets.slateRoofBump}
          bumpScale={0.04}
          roughness={0.76}
        />
      </mesh>
      <mesh position={[0, 2.54, 0.02]}>
        <boxGeometry args={[0.06, 0.08, 1.88]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#232438"
          metalness={0.76}
          roughness={0.35}
        />
      </mesh>
      {pinnacles.map((pp) => (
        <group key={`cpin-${pp[0]}-${pp[2]}`} position={pp}>
          <mesh position={[0, 0.14, 0]} castShadow>
            <boxGeometry args={[0.16, 0.28, 0.16]} />
            <meshStandardMaterial map={assets.stoneTex} color="#8a96a8" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.38, 0]} castShadow>
            <coneGeometry args={[0.1, 0.24, 4]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#a4b0c2" roughness={0.76} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.08, 0.86]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.06, 12]} />
        <meshStandardMaterial color="#c4b5fd" emissive="#7c3aed" emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[0, 2.08, 0.89]}>
        <torusGeometry args={[0.16, 0.025, 6, 12]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#232438"
          metalness={0.78}
          roughness={0.34}
        />
      </mesh>
      <mesh geometry={assets.urnGeom} position={[0, 2.52, 0.72]} scale={0.82} castShadow>
        <meshStandardMaterial map={assets.plasterTrimTex} color="#aeb8c7" roughness={0.68} />
      </mesh>

      <mesh position={[0, 0.84, 0.64]}>
        <boxGeometry args={[0.56, 1.0, 0.06]} />
        <meshStandardMaterial color="#1e1b4b" emissive="#6d28d9" emissiveIntensity={1.35} />
      </mesh>
      <mesh
        geometry={assets.gothicWindowHoodGeom}
        position={[0, 1.32, 0.68]}
        scale={[1.1, 0.78, 1.1]}
        castShadow
      >
        <meshStandardMaterial map={assets.plasterTrimTex} color="#cbd5e1" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.82, 0.69]}>
        <boxGeometry args={[0.56, 0.045, 0.035]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#232438"
          metalness={0.8}
          roughness={0.32}
        />
      </mesh>
      {[-0.18, -0.06, 0.06, 0.18].map((bx) => (
        <group key={`cb-${bx}`} position={[bx, 0.84, 0.69]}>
          <mesh>
            <cylinderGeometry args={[0.017, 0.017, 0.96, 6]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232438"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <coneGeometry args={[0.034, 0.09, 4]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232438"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
        </group>
      ))}
      {[-0.5, 0.5].map((vx) => (
        <group key={`vb-${vx}`} position={[vx, 0.22, 0.94]}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.055, 0.36, 8]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232438"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
          <mesh geometry={assets.cauldronGeom} position={[0, 0.32, 0]} scale={0.24}>
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232438"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
          <mesh geometry={assets.flameGeom} position={[0, 0.44, 0]} scale={0.52}>
            <meshStandardMaterial color="#e9d5ff" emissive="#a855f7" emissiveIntensity={2.2} />
          </mesh>
        </group>
      ))}
      <mesh
        geometry={assets.ivyVineGeom}
        position={[-0.74, 0.24, 0.38]}
        rotation={[0, -Math.PI / 2, 0]}
        scale={[0.6, 0.42, 0.6]}
      >
        <meshStandardMaterial map={assets.foliageBladeTex} color="#2c4a38" roughness={0.9} />
      </mesh>
    </group>
  )
}
