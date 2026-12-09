import { useFrame } from '@react-three/fiber'
import type { RefObject } from 'react'
import { memo, useMemo, useRef } from 'react'
import type { Group, ShaderMaterial } from 'three'
import { DoubleSide } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'

function PineTreeBody({
  pineMat,
  castTreeShadows,
}: {
  pineMat: ShaderMaterial
  castTreeShadows: boolean
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const tiers: {
    pos: [number, number, number]
    rot: [number, number, number]
    scale: [number, number, number]
  }[] = [
    { pos: [0, 0, 0], rot: [0, 0, 0], scale: [1.26, 1.08, 1.26] },
    { pos: [0.04, 0.94, -0.03], rot: [0.04, 0.68, -0.03], scale: [1.02, 0.98, 1.02] },
    { pos: [-0.03, 1.82, 0.02], rot: [-0.03, 1.42, 0.04], scale: [0.76, 0.92, 0.76] },
    { pos: [0.02, 2.58, 0], rot: [0.02, 2.18, -0.02], scale: [0.48, 0.85, 0.48] },
  ]

  return (
    <group>
      <mesh
        geometry={assets.treeBranchTwigGeom}
        position={[0.14, 0.88, 0.04]}
        rotation={[0.2, 0.4, -0.35]}
        scale={0.72}
        castShadow
      >
        <meshStandardMaterial
          map={assets.barkTex}
          bumpMap={assets.barkBump}
          bumpScale={0.07}
          roughness={0.92}
        />
      </mesh>
      <mesh
        geometry={assets.treeBranchTwigGeom}
        position={[-0.14, 1.12, -0.06]}
        rotation={[-0.2, 2.7, 0.25]}
        scale={0.62}
        castShadow
      >
        <meshStandardMaterial
          map={assets.barkTex}
          bumpMap={assets.barkBump}
          bumpScale={0.07}
          roughness={0.92}
        />
      </mesh>
      <group position={[0, 1.02, 0]}>
        {tiers.map((tier) => (
          <mesh
            key={`ptier-${tier.pos[1]}`}
            geometry={assets.pineCrownGeom}
            position={tier.pos}
            rotation={tier.rot}
            scale={tier.scale}
            material={pineMat}
            castShadow={castTreeShadows}
          />
        ))}
      </group>
    </group>
  )
}

function WillowTreeBody({
  leafMat,
  castTreeShadows,
  mossSwayRef,
}: {
  leafMat: ShaderMaterial
  castTreeShadows: boolean
  mossSwayRef: RefObject<Group | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const limbs = [0, 1, 2, 3, 4]

  return (
    <group position={[0, 2.18, 0]}>
      {limbs.map((wi) => {
        const ang = (wi * Math.PI * 2) / 5 + 0.25
        return (
          <group key={`wb-${wi}`} rotation={[0, ang, 0]}>
            <mesh
              geometry={assets.treeBranchTwigGeom}
              position={[0, 0.02, 0]}
              rotation={[0.1, 0, -0.18]}
              scale={[1.15, 0.85, 1.15]}
              castShadow={castTreeShadows}
            >
              <meshStandardMaterial
                map={assets.barkTex}
                bumpMap={assets.barkBump}
                bumpScale={0.07}
                roughness={0.92}
              />
            </mesh>
            <mesh
              geometry={assets.foliageClusterGeom}
              position={[0.74, 0.32, 0.06]}
              scale={[0.88, 0.66, 0.82]}
              material={leafMat}
              castShadow={castTreeShadows}
            />
          </group>
        )
      })}
      <mesh
        geometry={assets.foliageClusterGeom}
        position={[0, 0.66, 0]}
        scale={[1.42, 0.98, 1.42]}
        material={leafMat}
        castShadow={castTreeShadows}
      />
      <mesh
        geometry={assets.foliageClusterGeom}
        position={[0.2, 1.12, -0.12]}
        scale={[0.92, 0.72, 0.92]}
        material={leafMat}
        castShadow={castTreeShadows}
      />

      <group ref={mossSwayRef}>
        {limbs.map((wi) => {
          const ang = (wi * Math.PI * 2) / 5 + 0.25
          const ca = Math.cos(ang)
          const sa = Math.sin(ang)
          return (
            <group key={`wsm-${wi}`}>
              <mesh
                geometry={assets.spanishMossGeom}
                position={[ca * 0.96, 0.22, sa * 0.96]}
                rotation={[0, ang + 0.4, 0]}
                scale={[1.05, 1.25 + (wi % 2) * 0.22, 1.05]}
              >
                <meshStandardMaterial
                  map={assets.spanishMossTex}
                  color="#c8dbd0"
                  alphaTest={0.34}
                  side={DoubleSide}
                  roughness={0.95}
                  metalness={0}
                />
              </mesh>
              <mesh
                geometry={assets.spanishMossGeom}
                position={[ca * 0.62 - sa * 0.28, 0.32, sa * 0.62 + ca * 0.28]}
                rotation={[0, ang + 1.6, 0]}
                scale={[0.86, 1.02 + ((wi + 1) % 2) * 0.2, 0.86]}
              >
                <meshStandardMaterial
                  map={assets.spanishMossTex}
                  color="#aebfb5"
                  alphaTest={0.34}
                  side={DoubleSide}
                  roughness={0.95}
                  metalness={0}
                />
              </mesh>
            </group>
          )
        })}
      </group>
    </group>
  )
}

function OakTreeBody({
  leafMat,
  castTreeShadows,
  mossSwayRef,
}: {
  leafMat: ShaderMaterial
  castTreeShadows: boolean
  mossSwayRef: RefObject<Group | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const canopyClusters: {
    id: string
    pos: [number, number, number]
    scale: [number, number, number]
  }[] = [
    { id: 'c0', pos: [0.04, 1.18, -0.08], scale: [1.38, 1.1, 1.32] },
    { id: 'c1', pos: [-1.12, 0.96, 0.14], scale: [1.08, 0.88, 1.02] },
    { id: 'c2', pos: [1.14, 0.82, 0.22], scale: [1.02, 0.84, 0.98] },
    { id: 'c3', pos: [-0.24, 1.24, -0.96], scale: [0.98, 0.86, 0.94] },
    { id: 'c4', pos: [0.42, 1.04, 0.62], scale: [0.88, 0.78, 0.88] },
    { id: 'c5', pos: [-0.36, 1.56, -0.18], scale: [0.82, 0.76, 0.82] },
  ]
  const mossFestoons: {
    id: string
    pos: [number, number, number]
    s: [number, number, number]
    r: number
  }[] = [
    { id: 'm0', pos: [-1.06, 0.66, 0.18], s: [0.95, 1.05, 0.95], r: 0.4 },
    { id: 'm1', pos: [1.04, 0.56, 0.22], s: [0.9, 1.12, 0.9], r: 1.9 },
    { id: 'm2', pos: [-0.24, 0.86, -0.88], s: [0.88, 0.96, 0.88], r: 3.1 },
    { id: 'm3', pos: [0.46, 0.68, 0.56], s: [0.8, 0.88, 0.8], r: 4.5 },
    { id: 'm4', pos: [-0.62, 0.54, 0.28], s: [0.74, 0.84, 0.74], r: 2.3 },
  ]

  return (
    <group>
      <mesh position={[0, 1.56, 0.21]}>
        <cylinderGeometry args={[0.1, 0.12, 0.08, 10]} />
        <meshStandardMaterial color="#0b080c" roughness={0.96} />
      </mesh>
      <mesh position={[0, 1.56, 0.22]}>
        <torusGeometry args={[0.11, 0.032, 6, 12]} />
        <meshStandardMaterial map={assets.barkTex} roughness={0.92} />
      </mesh>

      <group position={[0, 2.12, 0]}>
        {[assets.treeBranchLGeom, assets.treeBranchRGeom, assets.treeBranchBackGeom].map(
          (geom, bi) => {
            const branchIds = ['l', 'r', 'b']
            return (
              <mesh key={`obr-${branchIds[bi]}`} geometry={geom} castShadow={castTreeShadows}>
                <meshStandardMaterial
                  map={assets.barkTex}
                  bumpMap={assets.barkBump}
                  bumpScale={0.07}
                  roughness={0.92}
                />
              </mesh>
            )
          },
        )}
        <mesh
          geometry={assets.treeBranchTwigGeom}
          position={[-0.68, 0.5, 0.18]}
          rotation={[0.1, 2.2, 0.1]}
          castShadow={castTreeShadows}
        >
          <meshStandardMaterial
            map={assets.barkTex}
            bumpMap={assets.barkBump}
            bumpScale={0.07}
            roughness={0.92}
          />
        </mesh>
        <mesh
          geometry={assets.treeBranchTwigGeom}
          position={[0.65, 0.42, 0.08]}
          rotation={[-0.1, -0.35, -0.15]}
          castShadow={castTreeShadows}
        >
          <meshStandardMaterial
            map={assets.barkTex}
            bumpMap={assets.barkBump}
            bumpScale={0.07}
            roughness={0.92}
          />
        </mesh>

        {canopyClusters.map((c) => (
          <mesh
            key={c.id}
            geometry={assets.foliageClusterGeom}
            position={c.pos}
            scale={c.scale}
            material={leafMat}
            castShadow={castTreeShadows}
          />
        ))}

        <group ref={mossSwayRef}>
          {mossFestoons.map((mp, mi) => (
            <mesh
              key={mp.id}
              geometry={assets.spanishMossGeom}
              position={mp.pos}
              rotation={[0, mp.r, 0]}
              scale={mp.s}
            >
              <meshStandardMaterial
                map={assets.spanishMossTex}
                color={mi % 2 === 0 ? '#c4d8cc' : '#a9bdb2'}
                alphaTest={0.34}
                side={DoubleSide}
                roughness={0.95}
                metalness={0}
              />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  )
}

function HauntedTreeImpl({
  x,
  y = 0,
  z,
  scale,
  rotY,
  lean,
  kind,
  pineMat,
  leafMat,
  castTreeShadows = true,
  animateSway = true,
}: {
  x: number
  y?: number
  z: number
  scale: number
  rotY: number
  lean: number
  kind: 'pine' | 'gnarled' | 'willow'
  pineMat: ShaderMaterial
  leafMat: ShaderMaterial
  castTreeShadows?: boolean
  animateSway?: boolean
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const swayRef = useRef<Group>(null)
  const mossSwayRef = useRef<Group>(null)
  const phase = (x * 0.37 + z * 0.51) % (Math.PI * 2)

  useFrame(({ clock }) => {
    if (!animateSway) {
      return
    }
    const t = clock.getElapsedTime()
    if (swayRef.current) {
      swayRef.current.rotation.z = Math.sin(t * 1.12 + phase) * 0.022
    }
    if (mossSwayRef.current) {
      mossSwayRef.current.rotation.z = Math.sin(t * 1.65 + phase) * 0.065
      mossSwayRef.current.rotation.x = Math.cos(t * 1.25 + phase * 1.3) * 0.04
    }
  })

  return (
    <group ref={swayRef} position={[x, y, z]} rotation={[lean, rotY, 0]} scale={scale}>
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.38, 18]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.4} depthWrite={false} />
      </mesh>
      <mesh
        geometry={assets.treeTrunkGeom}
        position={[0, -0.05, 0]}
        castShadow={castTreeShadows}
        receiveShadow
      >
        <meshStandardMaterial
          map={assets.barkTex}
          bumpMap={assets.barkBump}
          bumpScale={0.08}
          roughness={0.92}
          metalness={0}
        />
      </mesh>
      <mesh geometry={assets.boulderGeom} position={[0.42, 0.1, 0.28]} scale={0.28} receiveShadow>
        <meshStandardMaterial
          map={assets.mossStoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.04}
          roughness={0.92}
        />
      </mesh>
      <mesh
        geometry={assets.mushroomGeom}
        position={[-0.36, 0.02, 0.24]}
        rotation={[0.15, 0.5, -0.2]}
        scale={0.78}
      >
        <meshStandardMaterial map={assets.foliageBladeTex} color="#d97706" roughness={0.76} />
      </mesh>

      {kind === 'pine' ? (
        <PineTreeBody pineMat={pineMat} castTreeShadows={castTreeShadows} />
      ) : null}
      {kind === 'willow' ? (
        <WillowTreeBody
          leafMat={leafMat}
          castTreeShadows={castTreeShadows}
          mossSwayRef={mossSwayRef}
        />
      ) : null}
      {kind === 'gnarled' ? (
        <OakTreeBody
          leafMat={leafMat}
          castTreeShadows={castTreeShadows}
          mossSwayRef={mossSwayRef}
        />
      ) : null}
    </group>
  )
}

export const HauntedTree = memo(HauntedTreeImpl)
