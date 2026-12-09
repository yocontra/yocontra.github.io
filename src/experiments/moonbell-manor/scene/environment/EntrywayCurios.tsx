import type { RefObject } from 'react'
import type { BufferGeometry, Group, Mesh } from 'three'

const SPIDER_EYES: readonly { x: number; small: boolean; key: string }[] = [
  { x: -0.018, small: false, key: 'eye-lo' },
  { x: 0.018, small: false, key: 'eye-ro' },
  { x: -0.008, small: true, key: 'eye-li' },
  { x: 0.008, small: true, key: 'eye-ri' },
]
const SPIDER_LEGS_YAW = [-0.48, -0.16, 0.16, 0.48]

export function EntrywayStandsAndSpider({
  umbrellaGeo,
  umbrellaHandleGeo,
  broomHeadGeo,
  spiderLegGeo,
  spiderRef,
  threadRef,
}: {
  umbrellaGeo: BufferGeometry
  umbrellaHandleGeo: BufferGeometry
  broomHeadGeo: BufferGeometry
  spiderLegGeo: BufferGeometry
  spiderRef: RefObject<Group | null>
  threadRef: RefObject<Mesh | null>
}) {
  return (
    <>
      <group position={[-7.25, 0, 5.25]}>
        <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.22, 0.18, 0.68, 16]} />
          <meshStandardMaterial color="#3d241c" metalness={0.25} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.68, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.22, 0.022, 8, 18]} />
          <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.22} />
        </mesh>
        <group position={[-0.06, 0.26, 0.04]} rotation={[0.12, 0, 0.14]}>
          <mesh geometry={umbrellaGeo} castShadow>
            <meshPhysicalMaterial
              color="#581c87"
              roughness={0.72}
              sheen={0.55}
              sheenColor="#c4b5fd"
            />
          </mesh>
          <mesh geometry={umbrellaHandleGeo}>
            <meshStandardMaterial color="#c89643" metalness={0.85} roughness={0.24} />
          </mesh>
        </group>
        <group position={[0.07, 0.82, -0.04]} rotation={[-0.1, 0, -0.15]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.022, 0.024, 1.48, 10]} />
            <meshStandardMaterial color="#5c3620" roughness={0.78} />
          </mesh>
          <mesh geometry={broomHeadGeo} position={[0, 0.44, 0]} castShadow>
            <meshStandardMaterial color="#966a35" roughness={0.92} />
          </mesh>
          {[0.48, 0.56].map((by) => (
            <mesh key={by} position={[0, by, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.052, 0.012, 6, 12]} />
              <meshStandardMaterial color="#c89643" metalness={0.84} roughness={0.25} />
            </mesh>
          ))}
        </group>
      </group>

      <group position={[6.15, 0.92, 6.42]} rotation={[0, -0.45, 0]}>
        <group position={[0.24, 0.14, 0.02]} rotation={[0, 0.25, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.56, 0.28, 0.36]} />
            <meshStandardMaterial color="#6b1f35" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.02, 0.185]}>
            <torusGeometry args={[0.065, 0.012, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
          {[-0.18, 0.18].map((sx) => (
            <mesh key={sx} position={[sx, 0, 0]}>
              <boxGeometry args={[0.04, 0.29, 0.37]} />
              <meshStandardMaterial color="#2b1712" roughness={0.72} />
            </mesh>
          ))}
        </group>
        <group position={[0.24, 0.34, 0.02]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.18, 0.18, 0.16, 18]} />
            <meshStandardMaterial color="#1f4954" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.19, 0.19, 0.045, 18]} />
            <meshStandardMaterial color="#2a5e6b" roughness={0.66} />
          </mesh>
          <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.182, 0.012, 6, 18]} />
            <meshStandardMaterial color="#c89643" metalness={0.82} roughness={0.26} />
          </mesh>
        </group>
      </group>

      <mesh ref={threadRef} position={[6.65, 3.6, -7.26]}>
        <cylinderGeometry args={[0.005, 0.005, 1, 6]} />
        <meshBasicMaterial color="#cbd5e1" transparent opacity={0.45} />
      </mesh>
      <group ref={spiderRef} position={[6.65, 3.1, -7.26]}>
        <mesh>
          <sphereGeometry args={[0.06, 12, 10]} />
          <meshPhysicalMaterial color="#3b1675" roughness={0.55} sheen={0.6} sheenColor="#c4b5fd" />
        </mesh>
        <mesh position={[0, -0.055, 0.035]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial color="#241547" roughness={0.52} />
        </mesh>
        {SPIDER_EYES.map(({ x, small, key }) => (
          <mesh key={key} position={[x, -0.05 + (small ? 0.014 : 0), 0.072]}>
            <sphereGeometry args={[small ? 0.007 : 0.01, 6, 6]} />
            <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={1.6} />
          </mesh>
        ))}
        {([-1, 1] as const).map((side) =>
          SPIDER_LEGS_YAW.map((yaw) => (
            <mesh
              key={`leg-${side}-${yaw}`}
              geometry={spiderLegGeo}
              position={[side * 0.03, -0.025, 0.01]}
              rotation={[0, yaw, 0]}
              scale={[side, 1, 1]}
            >
              <meshStandardMaterial color="#1e1338" roughness={0.6} />
            </mesh>
          )),
        )}
      </group>
    </>
  )
}
