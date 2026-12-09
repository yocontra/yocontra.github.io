import type { RefObject } from 'react'
import { useMemo } from 'react'
import type { Group } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'

export function GothicCathedralLandmark({ y }: { y: number }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group position={[-25, y + 0.1, -34]} rotation={[0, 0.42, 0]} scale={1.55}>
      <mesh position={[0, -0.8, 0]}>
        <boxGeometry args={[3.7, 1.6, 2.9]} />
        <meshStandardMaterial map={assets.stoneTex} color="#242033" roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[3.4, 0.5, 2.6]} />
        <meshStandardMaterial map={assets.stoneTex} color="#302b42" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.65, 0]}>
        <boxGeometry args={[2.5, 2.4, 1.9]} />
        <meshStandardMaterial map={assets.stoneTex} color="#3a344f" roughness={0.88} />
      </mesh>
      <mesh geometry={assets.cryptPedimentGeom} position={[0, 2.82, 0]} scale={[1.45, 1.5, 1.15]}>
        <meshStandardMaterial map={assets.slateRoofTex} roughness={0.82} />
      </mesh>
      <mesh position={[0, 4.35, -0.15]}>
        <cylinderGeometry args={[0.08, 0.2, 1.5, 8]} />
        <meshStandardMaterial map={assets.slateRoofTex} roughness={0.78} />
      </mesh>
      <mesh position={[0, 5.2, -0.15]}>
        <coneGeometry args={[0.14, 0.9, 6]} />
        <meshStandardMaterial map={assets.wroughtIronTex} metalness={0.7} roughness={0.35} />
      </mesh>
      {[-1.42, 1.42].map((bx) => (
        <group key={`fb-${bx}`} position={[bx, 1.4, -0.62]}>
          <mesh position={[0, -0.2, 0]}>
            <boxGeometry args={[0.32, 2.1, 0.36]} />
            <meshStandardMaterial map={assets.stoneTex} color="#332e47" roughness={0.9} />
          </mesh>
          <mesh
            position={[bx > 0 ? -0.24 : 0.24, 0.72, 0]}
            rotation={[0, 0, bx > 0 ? 0.55 : -0.55]}
          >
            <boxGeometry args={[0.62, 0.16, 0.2]} />
            <meshStandardMaterial color="#453e5c" roughness={0.88} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.25, 0.96]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.42, 0.42, 0.06, 16]} />
        <meshBasicMaterial color="#fde047" />
      </mesh>
      <mesh position={[0, 2.25, 1.0]}>
        <torusGeometry args={[0.42, 0.055, 6, 16]} />
        <meshStandardMaterial color="#181624" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.05, 0.96]}>
        <boxGeometry args={[0.56, 1.1, 0.06]} />
        <meshBasicMaterial color="#f59e0b" />
      </mesh>
      {[-1.08, 1.08].map((tx) => (
        <group key={`cs-${tx}`} position={[tx, 0, 0.12]}>
          <mesh position={[0, 2.3, 0]}>
            <boxGeometry args={[0.92, 4.6, 0.92]} />
            <meshStandardMaterial map={assets.stoneTex} color="#38324d" roughness={0.88} />
          </mesh>
          <mesh position={[0, 4.65, 0]}>
            <boxGeometry args={[1.04, 0.18, 1.04]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#6b6385" roughness={0.82} />
          </mesh>
          <mesh
            geometry={assets.victorianSpireGeom}
            position={[0, 4.72, 0]}
            scale={[0.62, 1.05, 0.62]}
          >
            <meshStandardMaterial map={assets.slateRoofTex} roughness={0.78} />
          </mesh>
          <mesh position={[0, 7.38, 0]}>
            <cylinderGeometry args={[0.02, 0.035, 0.56, 6]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 3.85, 0.48]}>
            <boxGeometry args={[0.24, 0.68, 0.05]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export function HilltopWindmillLandmark({
  y,
  farMillRef,
}: {
  y: number
  farMillRef: RefObject<Group | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const sailAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]

  return (
    <group position={[26, y + 0.1, -32]} rotation={[0, -0.48, 0]} scale={1.38}>
      <mesh position={[0, -0.75, 0]}>
        <cylinderGeometry args={[1.52, 1.75, 1.5, 12]} />
        <meshStandardMaterial map={assets.stoneTex} color="#2a2538" roughness={0.94} />
      </mesh>
      <mesh position={[0, 2.3, 0]}>
        <cylinderGeometry args={[0.82, 1.38, 4.6, 12]} />
        <meshStandardMaterial map={assets.stoneTex} color="#413b52" roughness={0.88} />
      </mesh>
      <mesh position={[0, 2.55, 0]}>
        <cylinderGeometry args={[1.42, 1.32, 0.18, 12]} />
        <meshStandardMaterial map={assets.woodTex} color="#4a3121" roughness={0.86} />
      </mesh>
      <mesh position={[0, 2.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.38, 0.04, 6, 16]} />
        <meshStandardMaterial color="#181624" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh geometry={assets.cupolaRoofGeom} position={[0, 4.58, 0]} scale={[1.72, 1.72, 1.72]}>
        <meshStandardMaterial map={assets.slateRoofTex} roughness={0.78} />
      </mesh>
      <mesh position={[0, 2.35, -1.78]} rotation={[0.56, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.075, 4.95, 6]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.88} />
      </mesh>
      <group ref={farMillRef} position={[0, 4.15, 0.98]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.2, 0.24, 0.36, 10]} />
          <meshStandardMaterial color="#2c2538" metalness={0.5} roughness={0.45} />
        </mesh>
        {sailAngles.map((ang) => (
          <group key={`wms-${ang}`} rotation={[0, 0, ang]}>
            <mesh position={[0, 1.45, 0]}>
              <boxGeometry args={[0.1, 2.75, 0.08]} />
              <meshStandardMaterial map={assets.woodTex} color="#452b1a" roughness={0.86} />
            </mesh>
            <mesh position={[0.28, 1.62, -0.02]}>
              <boxGeometry args={[0.46, 2.15, 0.025]} />
              <meshStandardMaterial
                map={assets.velvetTex}
                color="#b8c4d4"
                roughness={0.92}
                transparent
                opacity={0.88}
              />
            </mesh>
            {[0.72, 1.28, 1.84, 2.4].map((ry) => (
              <mesh key={`wmr-${ry}`} position={[0.24, ry, 0.01]}>
                <boxGeometry args={[0.56, 0.045, 0.04]} />
                <meshStandardMaterial map={assets.woodTex} color="#54321c" roughness={0.86} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      <mesh position={[0, 1.7, 1.18]}>
        <boxGeometry args={[0.34, 0.5, 0.06]} />
        <meshBasicMaterial color="#fbbf24" />
      </mesh>
      <mesh position={[0, 0.72, 1.32]}>
        <boxGeometry args={[0.42, 0.78, 0.08]} />
        <meshStandardMaterial map={assets.woodTex} color="#3b2214" roughness={0.88} />
      </mesh>
    </group>
  )
}

export function ClocktowerKeepLandmark({ y }: { y: number }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const merlons: [number, number][] = [
    [-0.95, 0.95],
    [0, 0.95],
    [0.95, 0.95],
    [-0.95, -0.95],
    [0, -0.95],
    [0.95, -0.95],
    [-0.95, 0],
    [0.95, 0],
  ]

  return (
    <group position={[-35, y + 0.1, -14]} rotation={[0, 1.1, 0]} scale={1.45}>
      <mesh position={[0, -0.85, 0]}>
        <boxGeometry args={[2.35, 1.7, 2.35]} />
        <meshStandardMaterial map={assets.stoneTex} color="#262336" roughness={0.94} />
      </mesh>
      <mesh position={[0, 2.7, 0]}>
        <boxGeometry args={[1.95, 5.4, 1.95]} />
        <meshStandardMaterial map={assets.stoneTex} color="#38344b" roughness={0.88} />
      </mesh>
      <mesh position={[0, 5.42, 0]}>
        <boxGeometry args={[2.28, 0.36, 2.28]} />
        <meshStandardMaterial map={assets.stoneTex} color="#4e4966" roughness={0.84} />
      </mesh>
      {merlons.map(([mx, mz]) => (
        <mesh key={`mer-${mx}-${mz}`} position={[mx, 5.76, mz]}>
          <boxGeometry args={[0.36, 0.36, 0.36]} />
          <meshStandardMaterial map={assets.stoneTex} color="#585273" roughness={0.84} />
        </mesh>
      ))}
      <group position={[0.98, 4.6, 0.98]}>
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.48, 0.42, 1.5, 8]} />
          <meshStandardMaterial map={assets.stoneTex} color="#45405c" roughness={0.86} />
        </mesh>
        <mesh
          geometry={assets.victorianSpireGeom}
          position={[0, 1.4, 0]}
          scale={[0.58, 0.72, 0.58]}
        >
          <meshStandardMaterial map={assets.slateRoofTex} roughness={0.78} />
        </mesh>
      </group>
      <mesh position={[0, 4.18, 1.0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.58, 0.58, 0.08, 20]} />
        <meshStandardMaterial
          map={assets.clockFaceTex}
          emissive="#fef08a"
          emissiveMap={assets.clockFaceTex}
          emissiveIntensity={1.1}
        />
      </mesh>
      <mesh position={[0, 4.18, 1.04]}>
        <torusGeometry args={[0.58, 0.06, 8, 20]} />
        <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  )
}
