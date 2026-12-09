import { useFrame } from '@react-three/fiber'
import {
  CuboidCollider,
  CylinderCollider,
  type RapierRigidBody,
  RigidBody,
} from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import {
  type BufferGeometry,
  type CanvasTexture,
  DoubleSide,
  type Group,
  type InstancedMesh,
  Object3D,
} from 'three'
import type { DividerBlockDef, FountainFeatureDef, MovingScreenDef } from '../../config/maps.ts'
import { isBodyAlive, toVec3 } from '../../platform/physics.ts'
import { createFountainWaterShaderMaterial } from '../shaders.ts'

const _dropDummy = new Object3D()
const PLANTER_FROND_ANGLES = [0, 1, 2, 3, 4, 5].map((bi) => ({ bi, a: (bi / 6) * Math.PI * 2 }))
const PLANTER_CLUSTERS = [-0.48, 0.48]

function PlanterDivider({
  w,
  h,
  d,
  mossStoneTex,
  mossStoneBump,
  fernGeo,
}: {
  w: number
  h: number
  d: number
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
  fernGeo: BufferGeometry
}) {
  return (
    <group>
      <mesh position={[0, h * 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h * 0.84, d]} />
        <meshStandardMaterial
          map={mossStoneTex}
          bumpMap={mossStoneBump}
          bumpScale={0.05}
          roughness={0.86}
        />
      </mesh>
      <mesh position={[0, h * 0.86, 0]} castShadow>
        <boxGeometry args={[w + 0.14, 0.12, d + 0.14]} />
        <meshStandardMaterial
          map={mossStoneTex}
          bumpMap={mossStoneBump}
          bumpScale={0.04}
          color="#b8c4d4"
          roughness={0.76}
        />
      </mesh>
      {([-w / 2, w / 2] as const).map((px) =>
        ([-d / 2, d / 2] as const).map((pz) => (
          <mesh key={`${px}-${pz}`} position={[px, h * 0.44, pz]}>
            <cylinderGeometry args={[0.045, 0.055, h * 0.86, 8]} />
            <meshStandardMaterial color="#b45309" metalness={0.82} roughness={0.28} />
          </mesh>
        )),
      )}
      <mesh position={[0, h * 0.88, 0]}>
        <boxGeometry args={[w - 0.18, 0.08, d - 0.18]} />
        <meshStandardMaterial color="#1f1a19" roughness={0.96} />
      </mesh>
      {PLANTER_CLUSTERS.map((fx, fi) => (
        <group key={`cluster-${fx}`} position={[fx, h * 0.9, 0]}>
          {PLANTER_FROND_ANGLES.map(({ bi, a }) => (
            <mesh
              key={`frond-${bi}`}
              geometry={fernGeo}
              rotation={[0.28, a + fi * 0.5, 0]}
              scale={[0.92, 0.85 + (bi % 2) * 0.18, 0.92]}
              castShadow
            >
              <meshStandardMaterial
                color={bi % 2 === 0 ? '#0f6a5e' : '#145348'}
                emissive="#0d9488"
                emissiveIntensity={0.24}
                roughness={0.72}
                side={DoubleSide}
              />
            </mesh>
          ))}
          <mesh position={[0, 0.34, 0]}>
            <octahedronGeometry args={[0.07, 0]} />
            <meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={1.5} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function BookcaseDivider({
  w,
  h,
  d,
  woodTex,
  woodBump,
  bookSpinesTex,
}: {
  w: number
  h: number
  d: number
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  bookSpinesTex: CanvasTexture
}) {
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.62} />
      </mesh>
      {([-w / 2, w / 2] as const).map((px) =>
        ([-d / 2, d / 2] as const).map((pz) => (
          <mesh key={`${px}-${pz}`} position={[px, h / 2, pz]} castShadow>
            <cylinderGeometry args={[0.055, 0.062, h, 8]} />
            <meshStandardMaterial map={woodTex} roughness={0.56} />
          </mesh>
        )),
      )}
      <mesh position={[0, h + 0.04, 0]} castShadow>
        <boxGeometry args={[w + 0.16, 0.1, d + 0.16]} />
        <meshStandardMaterial
          map={woodTex}
          bumpMap={woodBump}
          bumpScale={0.025}
          color="#c4a698"
          roughness={0.5}
        />
      </mesh>
      {([0.42, 0.92] as const).map((sy) => (
        <mesh key={sy} position={[0, sy, 0]}>
          <boxGeometry args={[w + 0.04, 0.34, d - 0.24]} />
          <meshStandardMaterial map={bookSpinesTex} roughness={0.64} />
        </mesh>
      ))}
      {[-d * 0.34, d * 0.34].map((lz) => (
        <group key={lz} position={[0, h + 0.09, lz]}>
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.036, 0.088, 0.28, 10]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.3, 0]}>
            <coneGeometry args={[0.19, 0.14, 10]} />
            <meshStandardMaterial color="#0f766e" emissive="#14b8a6" emissiveIntensity={1.2} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Bespoke Textured & Sculpted Architectural Dividers: Moon-Fern Planters & Arcane Library Reading Desk. */
export function RoomDividers({
  shift,
  dividers,
  woodTex,
  woodBump,
  mossStoneTex,
  mossStoneBump,
  bookSpinesTex,
  fernGeo,
}: {
  shift: number
  dividers: readonly DividerBlockDef[]
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
  bookSpinesTex: CanvasTexture
  fernGeo: BufferGeometry
}) {
  return (
    <group>
      {dividers.map((div) => {
        const [w, h, d] = div.size
        return (
          <RigidBody
            key={`${shift}-div-${div.kind}-${div.pos[0]}-${div.pos[2]}`}
            type="fixed"
            colliders={false}
            position={div.pos}
          >
            <CuboidCollider args={[w / 2, h / 2, d / 2]} position={[0, h / 2, 0]} />
            {div.kind === 'planter' ? (
              <PlanterDivider
                w={w}
                h={h}
                d={d}
                mossStoneTex={mossStoneTex}
                mossStoneBump={mossStoneBump}
                fernGeo={fernGeo}
              />
            ) : (
              <BookcaseDivider
                w={w}
                h={h}
                d={d}
                woodTex={woodTex}
                woodBump={woodBump}
                bookSpinesTex={bookSpinesTex}
              />
            )}
          </RigidBody>
        )
      })}
    </group>
  )
}

/** Shift 4 Dynamic Map Feature: Tufted-Velvet & Carved-Mahogany Banquet Screen gliding smoothly on brass rails! */
export function MovingBanquetScreen({
  def,
  paused,
  woodTex,
  woodBump,
  tuftedVelvetTex,
}: {
  def: MovingScreenDef
  paused: boolean
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  tuftedVelvetTex: CanvasTexture
}) {
  const bodyRef = useRef<RapierRigidBody>(null)
  const phaseRef = useRef(0)
  const [w, h, d] = def.size

  useFrame((_, delta) => {
    if (paused) {
      return
    }
    phaseRef.current += Math.min(delta, 0.05) * def.speed
    const x = Math.sin(phaseRef.current) * def.amplitudeX
    const body = bodyRef.current
    if (body && isBodyAlive(body)) {
      body.setNextKinematicTranslation(toVec3({ x, y: def.y, z: def.z }))
    }
  })

  return (
    <group>
      <mesh position={[0, 0.025, def.z]}>
        <boxGeometry args={[def.railSpan, 0.04, 0.26]} />
        <meshStandardMaterial color="#92400e" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.048, def.z]}>
        <boxGeometry args={[def.railSpan - 0.16, 0.02, 0.08]} />
        <meshStandardMaterial color="#1e172b" metalness={0.4} roughness={0.6} />
      </mesh>

      <RigidBody
        ref={bodyRef}
        type="kinematicPosition"
        colliders={false}
        position={[0, def.y, def.z]}
      >
        <CuboidCollider args={[w / 2, h / 2, d / 2]} position={[0, h / 2, 0]} />
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, 0.44, d]} />
          <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.88, 0]} castShadow>
          <boxGeometry args={[w - 0.24, 0.96, d * 0.45]} />
          <meshStandardMaterial map={tuftedVelvetTex} roughness={0.82} />
        </mesh>
        {[-w / 2 + 0.1, 0, w / 2 - 0.1].map((px) => (
          <mesh key={`post-${px.toFixed(2)}`} position={[px, h / 2, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.085, h, 10]} />
            <meshStandardMaterial color="#b45309" metalness={0.84} roughness={0.24} />
          </mesh>
        ))}
        <mesh position={[0, h - 0.04, 0]}>
          <boxGeometry args={[w, 0.1, d * 0.55]} />
          <meshStandardMaterial color="#b45309" metalness={0.84} roughness={0.24} />
        </mesh>
        {[-w / 2 + 0.4, w / 2 - 0.4].map((lx) => (
          <mesh key={`lantern-${lx.toFixed(2)}`} position={[lx, h + 0.14, 0]}>
            <octahedronGeometry args={[0.11, 0]} />
            <meshStandardMaterial color="#d946ef" emissive="#c026d3" emissiveIntensity={1.35} />
          </mesh>
        ))}
      </RigidBody>
    </group>
  )
}

/** Shift 5 Finale Centerpiece: Carved Rune-Stone Octagonal Spectral Moon-Fountain creating a 360° racetrack! */
export function SpectralMoonFountain({
  def,
  runeStoneTex,
  stoneBump,
}: {
  def: FountainFeatureDef
  runeStoneTex: CanvasTexture
  stoneBump: CanvasTexture
}) {
  const dropletsRef = useRef<InstancedMesh>(null)
  const crescentRef = useRef<Group>(null)
  const waterMat = useMemo(() => createFountainWaterShaderMaterial(), [])

  useEffect(() => () => waterMat.dispose(), [waterMat])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    waterMat.uniforms.uTime.value = t
    if (crescentRef.current) {
      crescentRef.current.rotation.y = t * 0.75
      crescentRef.current.position.y = 1.92 + Math.sin(t * 2.5) * 0.08
    }
    const mesh = dropletsRef.current
    if (mesh) {
      for (let i = 0; i < 16; i++) {
        const phase = (t * 0.95 + i / 16) % 1
        const angle = (i / 16) * Math.PI * 2 + t * 0.4
        const rad = 0.2 + phase * 0.82
        const y = 1.55 + Math.sin(phase * Math.PI) * 0.65 - phase * 0.8
        _dropDummy.position.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad)
        const s = Math.sin(phase * Math.PI) * 0.075
        _dropDummy.scale.setScalar(s)
        _dropDummy.updateMatrix()
        mesh.setMatrixAt(i, _dropDummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <RigidBody type="fixed" colliders={false} position={def.pos}>
      <CylinderCollider args={[0.9, def.radius + 0.12]} position={[0, 0.9, 0]} />
      <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[def.radius, def.radius + 0.14, 0.68, 8]} />
        <meshStandardMaterial
          map={runeStoneTex}
          bumpMap={stoneBump}
          bumpScale={0.055}
          roughness={0.74}
        />
      </mesh>
      <mesh position={[0, 0.68, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[def.radius - 0.04, 0.08, 8, 8]} />
        <meshStandardMaterial map={runeStoneTex} color="#a8b4d8" roughness={0.58} />
      </mesh>
      <mesh position={[0, 0.63, 0]} rotation={[-Math.PI / 2, 0, 0]} material={waterMat}>
        <circleGeometry args={[def.radius - 0.1, 24]} />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.42, 0.95, 8]} />
        <meshStandardMaterial
          map={runeStoneTex}
          bumpMap={stoneBump}
          bumpScale={0.05}
          roughness={0.7}
        />
      </mesh>
      <mesh position={[0, 1.48, 0]} castShadow>
        <cylinderGeometry args={[0.58, 0.24, 0.22, 8]} />
        <meshStandardMaterial color="#c89643" metalness={0.82} roughness={0.26} />
      </mesh>
      <group ref={crescentRef} position={[0, 1.92, 0]}>
        <mesh>
          <torusGeometry args={[0.32, 0.055, 10, 24]} />
          <meshStandardMaterial
            color="#d97706"
            emissive="#b45309"
            emissiveIntensity={0.75}
            metalness={0.85}
            roughness={0.22}
          />
        </mesh>
        <mesh>
          <octahedronGeometry args={[0.16, 0]} />
          <meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={1.4} />
        </mesh>
      </group>
      <instancedMesh ref={dropletsRef} args={[undefined, undefined, 16]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={1.2} />
      </instancedMesh>
      <pointLight
        color="#2dd4bf"
        intensity={8.5}
        distance={8.5}
        decay={1.8}
        position={[0, 1.9, 0]}
        castShadow={false}
      />
    </RigidBody>
  )
}
