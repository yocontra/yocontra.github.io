import { memo, useMemo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'
import {
  MAT_BRASS,
  MAT_IRON,
  MAT_SLATE,
  MAT_STONE,
  MAT_WOOD,
  type TowerBodyProps,
} from './TowerBases.tsx'

const SIDE_PAIR = [
  { id: 'left', sign: -1 },
  { id: 'right', sign: 1 },
] as const

const CORNER_QUADRANTS = [
  { id: 'fl', sx: -1, sz: 1 },
  { id: 'fr', sx: 1, sz: 1 },
  { id: 'bl', sx: -1, sz: -1 },
  { id: 'br', sx: 1, sz: -1 },
] as const

const CLOCK_FACES = [
  { id: 'front', pos: [0, 1.04, 0.67] as [number, number, number], rotY: 0 },
  { id: 'back', pos: [0, 1.04, -0.67] as [number, number, number], rotY: Math.PI },
  { id: 'right', pos: [0.67, 1.04, 0] as [number, number, number], rotY: Math.PI / 2 },
  { id: 'left', pos: [-0.67, 1.04, 0] as [number, number, number], rotY: -Math.PI / 2 },
] as const

const WINDMILL_BLADES_4 = [0, 1, 2, 3] as const
const WINDMILL_BLADES_6 = [0, 1, 2, 3, 4, 5] as const
const ICE_CRYSTAL_SPOKES = [0, 1, 2] as const

function IceWindmillTower({ level, animRefs }: Omit<TowerBodyProps, 'branch'>) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const blades = level >= 4 ? WINDMILL_BLADES_6 : WINDMILL_BLADES_4
  return (
    <group>
      <mesh position={[0, 1.28, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.56, 0.8, 1.9, 10]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.06}
          roughness={0.82}
        />
      </mesh>
      <mesh position={[0, 1.18, 0]} castShadow>
        <cylinderGeometry args={[0.86, 0.78, 0.14, 10]} />
        <meshStandardMaterial map={assets.woodTex} {...MAT_WOOD} />
      </mesh>
      <mesh position={[0, 1.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.84, 0.035, 6, 16]} />
        <meshStandardMaterial map={assets.woodTex} {...MAT_WOOD} />
      </mesh>
      <mesh
        geometry={assets.cupolaRoofGeom}
        position={[0, 2.2, 0]}
        scale={[1.25, 1.2, 1.25]}
        castShadow
      >
        <meshStandardMaterial
          map={assets.slateRoofTex}
          bumpMap={assets.slateRoofBump}
          bumpScale={0.04}
          color="#38bdf8"
          roughness={0.48}
          metalness={0.32}
        />
      </mesh>
      <group ref={animRefs.turretRef} position={[0, 1.88, 0]}>
        <mesh position={[0, 0, 0.68]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 0.64, 10]} />
          <meshStandardMaterial map={assets.woodTex} {...MAT_WOOD} />
        </mesh>
        <group ref={animRefs.spinARef} position={[0, 0, 0.98]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 0.26, 10]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.3} />
          </mesh>
          {blades.map((k) => (
            <group key={`bl-${k}`} rotation={[0, 0, (k * Math.PI * 2) / blades.length]}>
              <mesh position={[0, 0.62, 0]} castShadow>
                <boxGeometry args={[0.075, 1.18, 0.055]} />
                <meshStandardMaterial map={assets.woodTex} {...MAT_WOOD} />
              </mesh>
              <mesh position={[0.14, 0.68, 0.02]}>
                <boxGeometry args={[0.26, 0.9, 0.03]} />
                <meshStandardMaterial
                  color="#bae6fd"
                  emissive="#38bdf8"
                  emissiveIntensity={0.9 + (level - 3) * 0.4}
                  transparent
                  opacity={0.92}
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>
      {level >= 5
        ? WINDMILL_BLADES_6.map((k) => {
            const a = (k * Math.PI) / 3
            return (
              <mesh key={`ch-${k}`} position={[Math.cos(a) * 0.78, 1.48, Math.sin(a) * 0.78]}>
                <cylinderGeometry args={[0.04, 0.04, 0.58, 8]} />
                <meshStandardMaterial color="#e0f2fe" emissive="#22d3ee" emissiveIntensity={1.9} />
              </mesh>
            )
          })
        : null}
    </group>
  )
}

function IceClockTower({ level, animRefs }: Omit<TowerBodyProps, 'branch'>) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const roofH = 1.2 + (level >= 4 ? 0.55 : 0)
  const roofTipY = 1.14 + roofH
  return (
    <group>
      {level >= 2 ? (
        <group>
          <mesh position={[0, 0.94, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.32, 1.26, 1.32]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.06}
              color={level >= 3 ? '#bae6fd' : '#e2e8f0'}
              roughness={0.8}
            />
          </mesh>
          {CORNER_QUADRANTS.map((q) => (
            <mesh key={`cq-${q.id}`} position={[q.sx * 0.65, 0.94, q.sz * 0.65]} castShadow>
              <boxGeometry args={[0.14, 1.28, 0.14]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.78} />
            </mesh>
          ))}
          <group ref={animRefs.clockHandsRef}>
            {CLOCK_FACES.map((face) => (
              <group key={face.id} position={face.pos} rotation={[0, face.rotY, 0]}>
                <mesh>
                  <circleGeometry args={[0.42, 22]} />
                  <meshStandardMaterial
                    map={assets.clockFaceTex}
                    emissive="#bae6fd"
                    emissiveIntensity={0.45}
                  />
                </mesh>
                <mesh>
                  <torusGeometry args={[0.42, 0.048, 8, 22]} />
                  <meshStandardMaterial color="#fbbf24" {...MAT_BRASS} />
                </mesh>
                <mesh position={[0, 0, 0.02]}>
                  <boxGeometry args={[0.04, 0.3, 0.02]} />
                  <meshBasicMaterial color="#0f172a" />
                </mesh>
                <mesh position={[0, 0, 0.03]}>
                  <boxGeometry args={[0.055, 0.2, 0.02]} />
                  <meshBasicMaterial color="#1e293b" />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      ) : null}
      <group position={[0, level >= 2 ? 1.56 : 0.34, 0]}>
        {CORNER_QUADRANTS.map((q) => (
          <mesh key={`bp-${q.id}`} position={[q.sx * 0.52, 0.56, q.sz * 0.52]} castShadow>
            <boxGeometry args={[0.16, 1.16, 0.16]} />
            <meshStandardMaterial
              map={level >= 3 ? assets.stoneTex : assets.woodTex}
              color={level >= 3 ? '#bae6fd' : '#ffffff'}
              roughness={0.74}
            />
          </mesh>
        ))}
        <mesh position={[0, 1.08, 0]} castShadow>
          <boxGeometry args={[1.22, 0.15, 0.2]} />
          <meshStandardMaterial map={assets.woodTex} {...MAT_WOOD} />
        </mesh>
        <group ref={animRefs.swingBellRef} position={[0, 1.02, 0]}>
          <mesh geometry={assets.churchBellGeom} position={[0, -0.68, 0]} scale={1.06} castShadow>
            <meshStandardMaterial
              map={assets.brassTex}
              color={level >= 3 ? '#93c5fd' : '#f5d076'}
              emissive={level >= 3 ? '#38bdf8' : '#0284c7'}
              emissiveIntensity={level >= 3 ? 1.4 : 0.38}
              {...MAT_BRASS}
            />
          </mesh>
          <mesh position={[0, -0.72, 0]}>
            <sphereGeometry args={[0.11, 10, 10]} />
            <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={2.0} />
          </mesh>
        </group>
        <mesh position={[0, 1.14 + roofH * 0.5, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[1.18, roofH, 4]} />
          <meshStandardMaterial
            map={assets.slateRoofTex}
            bumpMap={assets.slateRoofBump}
            color={level >= 3 ? '#38bdf8' : '#7a87a8'}
            {...MAT_SLATE}
          />
        </mesh>
        <mesh position={[0, roofTipY + 0.18, 0]}>
          <cylinderGeometry args={[0.02, 0.04, 0.44, 6]} />
          <meshStandardMaterial map={assets.wroughtIronTex} {...MAT_IRON} />
        </mesh>
        <mesh position={[0, roofTipY + 0.24, 0]}>
          <boxGeometry args={[0.24, 0.036, 0.036]} />
          <meshStandardMaterial map={assets.wroughtIronTex} {...MAT_IRON} />
        </mesh>
        {CORNER_QUADRANTS.map((q) => (
          <mesh
            key={`ic-${q.id}`}
            position={[q.sx * 0.76, 0.99, q.sz * 0.76]}
            rotation={[Math.PI, 0, 0]}
          >
            <coneGeometry args={[0.06, 0.3, 5]} />
            <meshStandardMaterial
              color="#e0f2fe"
              emissive="#38bdf8"
              emissiveIntensity={1.2}
              roughness={0.2}
            />
          </mesh>
        ))}
        {level >= 5 ? (
          <group ref={animRefs.spinBRef} position={[0, roofTipY + 0.56, 0]}>
            {ICE_CRYSTAL_SPOKES.map((k) => (
              <mesh key={`sf-${k}`} rotation={[0, (k * Math.PI) / 3, 0]}>
                <boxGeometry args={[0.96, 0.1, 0.1]} />
                <meshStandardMaterial color="#f0f9ff" emissive="#38bdf8" emissiveIntensity={2.2} />
              </mesh>
            ))}
          </group>
        ) : null}
        {level >= 4
          ? SIDE_PAIR.map((s) => (
              <group key={`ms-${s.id}`} position={[s.sign * 0.86, -0.3, 0]}>
                <mesh position={[0, 0.45, 0]} castShadow>
                  <cylinderGeometry args={[0.18, 0.24, 0.9, 8]} />
                  <meshStandardMaterial map={assets.stoneTex} color="#bae6fd" roughness={0.45} />
                </mesh>
                <mesh position={[0, 1.18, 0]} castShadow>
                  <coneGeometry args={[0.26, 0.64, 8]} />
                  <meshStandardMaterial
                    color="#e0f2fe"
                    emissive="#38bdf8"
                    emissiveIntensity={1.1}
                  />
                </mesh>
              </group>
            ))
          : null}
      </group>
    </group>
  )
}

function IceTowerBodyImpl({ level, branch, animRefs }: TowerBodyProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group>
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.66, 0.32, 1.66]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.06}
          {...MAT_STONE}
        />
      </mesh>
      <mesh position={[0, 0.34, 0]}>
        <boxGeometry args={[1.7, 0.06, 1.7]} />
        <meshStandardMaterial color="#e0f2fe" roughness={0.42} />
      </mesh>
      {branch === 'weak_ice' ? (
        <IceWindmillTower level={level} animRefs={animRefs} />
      ) : (
        <IceClockTower level={level} animRefs={animRefs} />
      )}
    </group>
  )
}

export const IceTowerBody = memo(IceTowerBodyImpl)
