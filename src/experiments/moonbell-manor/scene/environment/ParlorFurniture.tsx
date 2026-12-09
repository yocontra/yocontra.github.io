import { useFrame } from '@react-three/fiber'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import type { BufferGeometry, CanvasTexture, Group, ShaderMaterial } from 'three'
import type { TableSlotDef } from '../../config/maps.ts'
import { createClockPedimentGeometry } from '../geometries/furniture.ts'
import { createHauntedPortraitTexture } from '../textures/windowsAndPortraits.ts'
import { ParlorTableMicroProps } from './ParlorProps.tsx'

const BOOKSHELF_SHELVES = [0.68, 1.32, 1.94]
const TABLE_CLAW_ANGLES = [0, 1, 2].map((li) => (li / 3) * Math.PI * 2)
const CANDELABRA_CANDLES: readonly [number, number][] = [
  [-0.2, 0.22],
  [0, 0.28],
  [0.2, 0.22],
]

/** Sculpted Antique Victorian Grandfather Clock with carved woodgrain, turned columns, swan-neck pediment & painted dial. */
export function GrandfatherClock({
  clockFaceTex,
  woodTex,
  woodBump,
}: {
  clockFaceTex: CanvasTexture
  woodTex: CanvasTexture
  woodBump: CanvasTexture
}) {
  const pendRef = useRef<Group>(null)
  const pedimentGeo = useMemo(() => createClockPedimentGeometry(), [])

  useEffect(() => () => pedimentGeo.dispose(), [pedimentGeo])

  useFrame(({ clock }) => {
    if (pendRef.current) {
      pendRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 2.8) * 0.22
    }
  })

  return (
    <RigidBody type="fixed" colliders={false} position={[6.72, 0, -6.38]} rotation={[0, -0.52, 0]}>
      <CuboidCollider args={[0.48, 1.5, 0.34]} position={[0, 1.5, 0]} />
      {([-0.38, 0.38] as const).map((fx) =>
        ([-0.24, 0.24] as const).map((fz) => (
          <mesh key={`${fx}-${fz}`} position={[fx, 0.05, fz]} castShadow>
            <sphereGeometry args={[0.075, 8, 6]} />
            <meshStandardMaterial color="#b45309" metalness={0.82} roughness={0.28} />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.64, 0.62]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.58} />
      </mesh>
      <mesh position={[0, 1.44, -0.14]} castShadow receiveShadow>
        <boxGeometry args={[0.78, 1.56, 0.26]} />
        <meshStandardMaterial
          map={woodTex}
          bumpMap={woodBump}
          bumpScale={0.025}
          color="#a89088"
          roughness={0.68}
        />
      </mesh>
      {[-0.36, 0.36].map((cx) => (
        <group key={cx} position={[cx, 1.44, 0.22]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.065, 0.072, 1.54, 10]} />
            <meshStandardMaterial
              map={woodTex}
              bumpMap={woodBump}
              bumpScale={0.02}
              roughness={0.55}
            />
          </mesh>
          {[-0.72, 0.72].map((cy) => (
            <mesh key={cy} position={[0, cy, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.072, 0.018, 6, 12]} />
              <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.24} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 1.44, 0.25]}>
        <planeGeometry args={[0.52, 1.42]} />
        <meshStandardMaterial
          color="#7c93b5"
          transparent
          opacity={0.14}
          roughness={0.12}
          metalness={0.2}
        />
      </mesh>
      <mesh position={[0, 2.58, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.8, 0.6]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.56} />
      </mesh>
      <mesh geometry={pedimentGeo} position={[0, 2.98, 0]} castShadow>
        <meshStandardMaterial
          map={woodTex}
          bumpMap={woodBump}
          bumpScale={0.025}
          color="#c2a495"
          roughness={0.52}
        />
      </mesh>
      <mesh position={[0, 3.36, 0]}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[0, 2.58, 0.312]}>
        <circleGeometry args={[0.28, 24]} />
        <meshStandardMaterial map={clockFaceTex} roughness={0.45} />
      </mesh>
      <mesh position={[0, 2.58, 0.318]}>
        <torusGeometry args={[0.285, 0.028, 10, 26]} />
        <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
      </mesh>
      <group ref={pendRef} position={[0, 2.08, 0.1]}>
        <mesh position={[0, -0.48, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.92, 8]} />
          <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, -0.94, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.135, 0.135, 0.045, 18]} />
          <meshStandardMaterial
            color="#d97706"
            emissive="#b45309"
            emissiveIntensity={0.25}
            metalness={0.88}
            roughness={0.2}
          />
        </mesh>
      </group>
    </RigidBody>
  )
}

/** Carved Victorian haunted bookcase with woodgrain framing, fluted pillars & painted leather book rows. */
export function CozyBookshelf({
  position,
  rotationY = 0,
  woodTex,
  woodBump,
  bookSpinesTex,
}: {
  position: [number, number, number]
  rotationY?: number
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  bookSpinesTex: CanvasTexture
}) {
  return (
    <RigidBody type="fixed" colliders={false} position={position} rotation={[0, rotationY, 0]}>
      <CuboidCollider args={[0.85, 1.15, 0.28]} position={[0, 1.15, 0]} />
      <mesh position={[0, 1.15, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 2.3, 0.36]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.66} />
      </mesh>
      {[-0.78, 0.78].map((sx) => (
        <mesh key={sx} position={[sx, 1.15, 0.16]} castShadow>
          <cylinderGeometry args={[0.065, 0.075, 2.26, 10]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.02}
            roughness={0.58}
          />
        </mesh>
      ))}
      <mesh position={[0, 2.33, 0.04]} castShadow>
        <boxGeometry args={[1.8, 0.12, 0.5]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.025} roughness={0.54} />
      </mesh>
      {BOOKSHELF_SHELVES.map((sy, idx) => (
        <group key={sy}>
          <mesh position={[0, sy, 0.06]}>
            <boxGeometry args={[1.48, 0.07, 0.4]} />
            <meshStandardMaterial map={woodTex} roughness={0.62} />
          </mesh>
          {idx < 2 && (
            <mesh position={[0, sy + 0.24, 0.1]} castShadow>
              <boxGeometry args={[1.38, 0.4, 0.24]} />
              <meshStandardMaterial map={bookSpinesTex} roughness={0.62} />
            </mesh>
          )}
        </group>
      ))}
      <mesh position={[0.48, 2.14, 0.06]}>
        <sphereGeometry args={[0.14, 12, 12]} />
        <meshStandardMaterial
          color="#14b8a6"
          emissive="#0d9488"
          emissiveIntensity={1.25}
          roughness={0.22}
        />
      </mesh>
    </RigidBody>
  )
}

/** Ornate Victorian Haunted Oil-Painting Portrait with painted spectral aristocrat & gilded frame. */
export function GhostPortrait({
  position,
  rotationY = 0,
  tilt = 0.06,
  variant = 'lord',
}: {
  position: [number, number, number]
  rotationY?: number
  tilt?: number
  variant?: 'lord' | 'lady'
}) {
  const portraitTex = useMemo(() => createHauntedPortraitTexture(variant), [variant])
  useEffect(() => () => portraitTex.dispose(), [portraitTex])

  return (
    <group position={position} rotation={[0, rotationY, tilt]}>
      <mesh castShadow>
        <boxGeometry args={[1.18, 1.46, 0.1]} />
        <meshStandardMaterial color="#8f5d1e" metalness={0.78} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <boxGeometry args={[1.02, 1.3, 0.06]} />
        <meshStandardMaterial color="#2b1912" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0, 0.065]}>
        <planeGeometry args={[0.92, 1.18]} />
        <meshStandardMaterial
          map={portraitTex}
          emissiveMap={portraitTex}
          emissive="#a78bfa"
          emissiveIntensity={0.14}
          roughness={0.72}
        />
      </mesh>
    </group>
  )
}

/** Four Turned-Wood Gothic Parlor Tables with lacquered marquetry tops & brass candelabras. */
export function ParlorTables({
  shift,
  tables,
  tableLightPoolMat,
  tablePedestalGeo,
  tableClawLegGeo,
  candelabraArmGeo,
  candleFlameGeo,
  woodTex,
  woodBump,
  marquetryTex,
  laceDoilyTex,
}: {
  shift: number
  tables: readonly TableSlotDef[]
  tableLightPoolMat: ShaderMaterial
  tablePedestalGeo: BufferGeometry
  tableClawLegGeo: BufferGeometry
  candelabraArmGeo: BufferGeometry
  candleFlameGeo: BufferGeometry
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  marquetryTex: CanvasTexture
  laceDoilyTex: CanvasTexture
}) {
  return (
    <>
      {tables.map((tbl) => (
        <RigidBody
          key={`${shift}-tbl-${tbl.id}`}
          type="fixed"
          colliders={false}
          position={[tbl.pos[0], 0, tbl.pos[2]]}
        >
          <CylinderCollider args={[0.5, 0.88]} position={[0, 0.5, 0]} />
          <mesh
            position={[0, 0.024, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={1}
            material={tableLightPoolMat}
          >
            <planeGeometry args={[2.7, 2.7]} />
          </mesh>
          <mesh geometry={tablePedestalGeo} castShadow receiveShadow>
            <meshStandardMaterial
              map={woodTex}
              bumpMap={woodBump}
              bumpScale={0.025}
              roughness={0.56}
            />
          </mesh>
          {TABLE_CLAW_ANGLES.map((a) => (
            <mesh
              key={`claw-${a.toFixed(3)}`}
              geometry={tableClawLegGeo}
              rotation={[0, a, 0]}
              castShadow
            >
              <meshStandardMaterial map={woodTex} roughness={0.58} />
            </mesh>
          ))}
          <mesh position={[0, 0.87, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.86, 0.82, 0.1, 16]} />
            <meshPhysicalMaterial map={marquetryTex} roughness={0.42} clearcoat={0.38} />
          </mesh>
          <mesh position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.86, 0.03, 5, 16]} />
            <meshStandardMaterial color="#92400e" metalness={0.78} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.924, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.62, 24]} />
            <meshStandardMaterial map={laceDoilyTex} transparent roughness={0.92} />
          </mesh>
          <group position={[0, 0.93, 0]}>
            <mesh position={[0, 0.08, 0]}>
              <cylinderGeometry args={[0.035, 0.11, 0.16, 14]} />
              <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
            </mesh>
            <mesh geometry={candelabraArmGeo} position={[0, 0.06, 0]}>
              <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
            </mesh>
            {CANDELABRA_CANDLES.map(([cx, cy]) => (
              <group key={`candle-${cx}`} position={[cx, cy, 0]}>
                <mesh position={[0, 0.07, 0]}>
                  <cylinderGeometry args={[0.03, 0.034, 0.14, 10]} />
                  <meshStandardMaterial color="#c4b8a6" roughness={0.58} />
                </mesh>
                <mesh position={[0, 0.015, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.036, 0.014, 6, 12]} />
                  <meshStandardMaterial color="#d4c7b4" roughness={0.5} />
                </mesh>
                <mesh geometry={candleFlameGeo} position={[0, 0.135, 0]}>
                  <meshStandardMaterial
                    color="#f59e0b"
                    emissive="#d97706"
                    emissiveIntensity={1.6}
                  />
                </mesh>
              </group>
            ))}
          </group>
          <ParlorTableMicroProps tableId={tbl.id} />
        </RigidBody>
      ))}
    </>
  )
}
