import type { RefObject } from 'react'
import { useMemo } from 'react'
import type { Group, ShaderMaterial } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'

function WishingWellShaft({
  wellWaterMat,
  wellBucketRef,
}: {
  wellWaterMat: ShaderMaterial
  wellBucketRef: RefObject<Group | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const rimAngles = Array.from({ length: 12 }, (_, ci) => ci)

  return (
    <>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.68, 22]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.42} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <cylinderGeometry args={[1.44, 1.54, 0.14, 20]} />
        <meshStandardMaterial
          map={assets.mossStoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          roughness={0.9}
          metalness={0}
        />
      </mesh>
      <mesh geometry={assets.wellWallGeom} position={[0, 0.08, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.07}
          roughness={0.88}
          metalness={0}
        />
      </mesh>
      {rimAngles.map((ci) => {
        const a = (ci / 12) * Math.PI * 2
        return (
          <mesh
            key={`wc-${ci}`}
            position={[Math.cos(a) * 0.87, 1.055, Math.sin(a) * 0.87]}
            rotation={[0, -a, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.32, 0.085, 0.42]} />
            <meshStandardMaterial
              map={ci % 3 === 0 ? assets.mossStoneTex : assets.stoneTex}
              color={ci % 2 === 0 ? '#9aa6ba' : '#8592a6'}
              roughness={0.85}
            />
          </mesh>
        )
      })}
      <mesh position={[0, 0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.69, 18]} />
        <meshStandardMaterial color="#05131f" roughness={0.96} />
      </mesh>
      <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]} material={wellWaterMat}>
        <circleGeometry args={[0.68, 20]} />
      </mesh>
      <group ref={wellBucketRef} position={[0, 1.66, 0]}>
        <mesh position={[0, -0.16, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.32, 8]} />
          <meshStandardMaterial map={assets.boneTex} color="#c2a270" roughness={0.94} />
        </mesh>
        <mesh position={[0, -0.34, 0]}>
          <torusGeometry args={[0.17, 0.016, 6, 14, Math.PI]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#242736"
            metalness={0.8}
            roughness={0.32}
          />
        </mesh>
        <mesh geometry={assets.oakBucketGeom} position={[0, -0.62, 0]} castShadow>
          <meshStandardMaterial map={assets.woodTex} roughness={0.84} metalness={0} />
        </mesh>
      </group>
    </>
  )
}

export function WishingWellLandmark({
  y,
  roofTint,
  wellWaterMat,
  wellBucketRef,
}: {
  y: number
  roofTint: string
  wellWaterMat: ShaderMaterial
  wellBucketRef: RefObject<Group | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])

  return (
    <group position={[-14.6, y, -14.2]} rotation={[0, 0.42, 0]}>
      <WishingWellShaft wellWaterMat={wellWaterMat} wellBucketRef={wellBucketRef} />
      {[-0.86, 0.86].map((wx) => (
        <group key={`wp-${wx}`} position={[wx, 0, 0]}>
          <mesh position={[0, 1.11, 0]}>
            <boxGeometry args={[0.21, 0.08, 0.21]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#242736"
              metalness={0.76}
              roughness={0.36}
            />
          </mesh>
          <mesh position={[0, 1.68, 0]} castShadow>
            <boxGeometry args={[0.15, 1.18, 0.15]} />
            <meshStandardMaterial
              map={assets.woodTex}
              bumpMap={assets.woodBump}
              bumpScale={0.04}
              roughness={0.86}
            />
          </mesh>
          {[-0.24, 0.24].map((bz) => (
            <mesh
              key={`kb-${bz}`}
              position={[0, 2.04, bz]}
              rotation={[bz > 0 ? 0.72 : -0.72, 0, 0]}
              castShadow
            >
              <boxGeometry args={[0.09, 0.44, 0.09]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
            </mesh>
          ))}
          <mesh position={[wx < 0 ? 0.09 : -0.09, 1.66, 0]}>
            <boxGeometry args={[0.04, 0.18, 0.14]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#242736"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.24, 0]} castShadow>
        <boxGeometry args={[1.94, 0.14, 0.16]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
      </mesh>
      {[-0.78, 0.78].map((ez) => (
        <mesh key={`ep-${ez}`} position={[0, 2.22, ez]} castShadow>
          <boxGeometry args={[2.06, 0.1, 0.1]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
        </mesh>
      ))}
      <mesh position={[0, 1.66, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.085, 0.085, 1.66, 12]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
      </mesh>
      <mesh position={[0, 1.66, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.115, 0.115, 0.36, 12]} />
        <meshStandardMaterial map={assets.boneTex} color="#b89868" roughness={0.94} />
      </mesh>
      <group position={[0.95, 1.66, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 0.22, 8]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#242736"
            metalness={0.8}
            roughness={0.32}
          />
        </mesh>
        <mesh position={[0.1, -0.14, 0]}>
          <boxGeometry args={[0.04, 0.3, 0.04]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#242736"
            metalness={0.8}
            roughness={0.32}
          />
        </mesh>
        <mesh position={[0.2, -0.26, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 0.22, 8]} />
          <meshStandardMaterial map={assets.woodTex} color="#784a2a" roughness={0.84} />
        </mesh>
      </group>
      {[-0.86, 0.86].map((gx) => (
        <mesh
          key={`wgbl-${gx}`}
          geometry={assets.wellGableGeom}
          position={[gx, 2.24, 0]}
          rotation={[0, Math.PI / 2, 0]}
          castShadow
        >
          <meshStandardMaterial
            map={assets.woodTex}
            bumpMap={assets.woodBump}
            bumpScale={0.04}
            color="#7c563a"
            roughness={0.86}
          />
        </mesh>
      ))}
      {[0.53, -0.53].map((rz) => (
        <mesh
          key={`wrf-${rz}`}
          position={[0, 2.58, rz]}
          rotation={[rz > 0 ? 0.654 : -0.654, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[2.18, 0.1, 1.38]} />
          <meshStandardMaterial
            map={assets.slateRoofTex}
            bumpMap={assets.slateRoofBump}
            bumpScale={0.04}
            color={roofTint}
            roughness={0.78}
          />
        </mesh>
      ))}
      <mesh position={[0, 2.99, 0]} castShadow>
        <boxGeometry args={[2.24, 0.11, 0.14]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
      </mesh>
      <mesh position={[0, 3.22, 0]}>
        <cylinderGeometry args={[0.015, 0.03, 0.36, 6]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#242736"
          metalness={0.8}
          roughness={0.3}
        />
      </mesh>
      <mesh
        geometry={assets.oakBucketGeom}
        position={[-1.08, 0.14, 0.56]}
        rotation={[0, 0.7, 0]}
        scale={0.9}
        castShadow
      >
        <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
      </mesh>
    </group>
  )
}

export function GardenerShedLandmark({ y, roofTint }: { y: number; roofTint: string }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const logPile: [number, number, number][] = [
    [0, 0.12, 0],
    [0, 0.12, 0.26],
    [0, 0.12, -0.26],
    [0, 0.34, 0.13],
    [0, 0.34, -0.13],
    [0, 0.54, 0],
  ]

  return (
    <group position={[14.8, y, -14.8]} rotation={[0, -0.4, 0]}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.3, 22]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.4} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 2.1, 2.05]} />
        <meshStandardMaterial
          map={assets.woodTex}
          bumpMap={assets.woodBump}
          bumpScale={0.05}
          roughness={0.88}
          metalness={0}
        />
      </mesh>
      <mesh position={[0, 2.24, 0]} rotation={[0.18, 0, 0]} castShadow>
        <boxGeometry args={[2.95, 0.16, 2.55]} />
        <meshStandardMaterial
          map={assets.slateRoofTex}
          bumpMap={assets.slateRoofBump}
          bumpScale={0.04}
          color={roofTint}
          roughness={0.8}
        />
      </mesh>
      <mesh position={[-0.56, 1.15, 1.04]}>
        <boxGeometry args={[0.62, 0.62, 0.06]} />
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.5} />
      </mesh>
      <mesh position={[0.52, 0.85, 1.04]}>
        <boxGeometry args={[0.76, 1.55, 0.08]} />
        <meshStandardMaterial
          map={assets.woodTex}
          bumpMap={assets.woodBump}
          bumpScale={0.04}
          color="#6b4022"
          roughness={0.86}
        />
      </mesh>
      <group position={[1.55, 0, 0.2]}>
        {logPile.map((lp) => (
          <mesh
            key={`lg-${lp[1]}-${lp[2]}`}
            position={lp}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[0.11, 0.11, 0.85, 12]} />
            <meshStandardMaterial map={assets.barkTex} roughness={0.92} metalness={0} />
          </mesh>
        ))}
      </group>
      <group position={[-1.52, 1.04, 0.1]} rotation={[0, 0, -0.26]}>
        {[-0.22, 0.22].map((lz) => (
          <mesh key={`ls-${lz}`} position={[0, 0, lz]} castShadow>
            <boxGeometry args={[0.07, 2.15, 0.07]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.88} />
          </mesh>
        ))}
        {[-0.75, -0.38, 0, 0.38, 0.75].map((ry) => (
          <mesh key={`lr-${ry}`} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.44, 8]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.88} />
          </mesh>
        ))}
      </group>
      <group position={[-0.75, 0, 1.75]} rotation={[0, 0.52, 0]}>
        <mesh position={[0, 0.4, 0]} castShadow>
          <boxGeometry args={[0.72, 0.34, 0.98]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
        </mesh>
        {[-0.26, 0.26].map((hx) => (
          <group key={`wbh-${hx}`}>
            <mesh position={[hx, 0.3, -0.16]} castShadow>
              <boxGeometry args={[0.055, 0.055, 1.66]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
            </mesh>
            <mesh position={[hx, 0.15, -0.36]} castShadow>
              <boxGeometry args={[0.055, 0.3, 0.055]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.22, 0.64]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 0.56, 8]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#343f52"
            metalness={0.68}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 0.22, 0.64]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.18, 0.042, 10, 16]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#343f52"
            metalness={0.6}
            roughness={0.44}
          />
        </mesh>
        <group position={[0, 0.65, 0]} scale={0.9}>
          <mesh geometry={assets.pumpkinGeom} castShadow>
            <meshStandardMaterial
              map={assets.pumpkinTex}
              bumpMap={assets.pumpkinBump}
              bumpScale={0.05}
              roughness={0.66}
            />
          </mesh>
          <mesh geometry={assets.pumpkinStemGeom}>
            <meshStandardMaterial map={assets.barkTex} color="#2e6b3f" roughness={0.85} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
