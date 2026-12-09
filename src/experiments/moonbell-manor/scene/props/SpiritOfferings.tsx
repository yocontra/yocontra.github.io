import { useFrame } from '@react-three/fiber'
import React, { useRef } from 'react'
import { type BufferGeometry, DoubleSide, type Group, MathUtils } from 'three'
import type { BonusShardMote, ServedCupEffect, TeaType } from '../../types.ts'
import { createSculptedFlameGeometry, createSculptedLathe } from '../geometries/primitives.ts'

interface SharedOfferingGeos {
  jarGeo: BufferGeometry
  flameGeo: BufferGeometry
  flaskGeo: BufferGeometry
  censerGeo: BufferGeometry
}

let _sharedOfferingGeos: SharedOfferingGeos | null = null

function getSharedOfferingGeos(): SharedOfferingGeos {
  if (!_sharedOfferingGeos) {
    _sharedOfferingGeos = {
      jarGeo: createSculptedLathe(
        [
          [0.0, 0.0],
          [0.11, 0.01],
          [0.145, 0.08],
          [0.14, 0.2],
          [0.095, 0.26],
          [0.11, 0.29],
        ],
        { curveSteps: 6, radialSegments: 12 },
      ),
      flameGeo: createSculptedFlameGeometry(0.065, 0.17),
      flaskGeo: createSculptedLathe(
        [
          [0.0, 0.0],
          [0.1, 0.02],
          [0.145, 0.11],
          [0.12, 0.19],
          [0.048, 0.25],
          [0.056, 0.32],
        ],
        { curveSteps: 7, radialSegments: 12 },
      ),
      censerGeo: createSculptedLathe(
        [
          [0.0, 0.0],
          [0.095, 0.02],
          [0.045, 0.07],
          [0.14, 0.15],
          [0.125, 0.22],
          [0.055, 0.28],
          [0.0, 0.33],
        ],
        {
          curveSteps: 7,
          radialSegments: 12,
          pleatCount: 5,
          pleatAmp: 0.075,
          pleatStartY: 0.3,
          pleatEndY: 0.8,
        },
      ),
    }
  }
  return _sharedOfferingGeos
}

/**
 * Sculpted 3D Paranormal Spirit Offering models using cached shared spline-lathed vessels
 * (zero CPU geometry rebuild or GPU buffer upload stutter on brew/serve!).
 */
function SpiritOfferingModelInner({
  type,
  scale = 1,
  blessed = false,
}: {
  type: TeaType
  scale?: number
  blessed?: boolean
}) {
  const { jarGeo, flameGeo, flaskGeo, censerGeo } = getSharedOfferingGeos()

  const blessHalo = blessed ? (
    <group position={[0, 0.22, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.21, 0.018, 5, 16]} />
        <meshStandardMaterial
          color="#fefce8"
          emissive="#fde047"
          emissiveIntensity={1.75}
          roughness={0.24}
          metalness={0.35}
        />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <octahedronGeometry args={[0.06, 0]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#bae6fd"
          emissiveIntensity={1.9}
          roughness={0.2}
        />
      </mesh>
    </group>
  ) : null

  if (type === 'amber') {
    return (
      <group scale={scale}>
        <mesh geometry={jarGeo}>
          <meshPhysicalMaterial
            color="#b45309"
            emissive="#b45309"
            emissiveIntensity={blessed ? 0.5 : 0.25}
            transparent
            opacity={0.44}
            roughness={0.12}
            metalness={0.08}
            clearcoat={0.9}
            clearcoatRoughness={0.12}
            depthWrite={false}
          />
        </mesh>
        <mesh geometry={flameGeo} position={[0, 0.05, 0]}>
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={blessed ? 2.0 : 1.7}
            roughness={0.28}
          />
        </mesh>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.092, 0.1, 0.045, 10]} />
          <meshStandardMaterial
            color="#d49b38"
            metalness={0.84}
            roughness={0.24}
            envMapIntensity={1.25}
          />
        </mesh>
        <mesh position={[0, 0.35, 0]}>
          <torusGeometry args={[0.052, 0.013, 4, 10]} />
          <meshStandardMaterial
            color="#deb04c"
            metalness={0.86}
            roughness={0.22}
            envMapIntensity={1.25}
          />
        </mesh>
        {blessHalo}
      </group>
    )
  }

  if (type === 'moonmint') {
    return (
      <group scale={scale}>
        <mesh geometry={flaskGeo} castShadow>
          <meshPhysicalMaterial
            color="#14b8a6"
            emissive="#0d9488"
            emissiveIntensity={blessed ? 1.45 : 1.1}
            roughness={0.14}
            metalness={0.1}
            clearcoat={0.85}
            clearcoatRoughness={0.14}
          />
        </mesh>
        <mesh position={[0, 0.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.058, 0.015, 4, 10]} />
          <meshStandardMaterial
            color="#d49b38"
            metalness={0.84}
            roughness={0.24}
            envMapIntensity={1.25}
          />
        </mesh>
        <mesh position={[0, 0.34, 0]}>
          <cylinderGeometry args={[0.042, 0.036, 0.06, 8]} />
          <meshStandardMaterial color="#9a5c32" roughness={0.82} metalness={0.0} />
        </mesh>
        {blessHalo}
      </group>
    )
  }

  return (
    <group scale={scale}>
      <mesh geometry={censerGeo} castShadow>
        <meshPhysicalMaterial
          color="#96183f"
          emissive="#e11d48"
          emissiveIntensity={blessed ? 1.35 : 0.95}
          roughness={0.28}
          metalness={0.48}
          clearcoat={0.45}
          envMapIntensity={1.2}
        />
      </mesh>
      <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.135, 0.018, 4, 12]} />
        <meshStandardMaterial
          color="#deb04c"
          metalness={0.86}
          roughness={0.22}
          envMapIntensity={1.25}
        />
      </mesh>
      <mesh position={[0, 0.35, 0]}>
        <torusGeometry args={[0.036, 0.01, 4, 8]} />
        <meshStandardMaterial
          color="#deb04c"
          metalness={0.86}
          roughness={0.22}
          envMapIntensity={1.25}
        />
      </mesh>
      {blessHalo}
    </group>
  )
}

/**
 * Sculpted 3D Paranormal Spirit Offering models using cached shared spline-lathed vessels
 * (zero CPU geometry rebuild or GPU buffer upload stutter on brew/serve!).
 */
export const SpiritOfferingModel = React.memo(SpiritOfferingModelInner)

/** Collectible Starfall Dew Moon-Crystal Mote spawned during mid-shift Surge Events! */
export function BonusShardMoteMesh({ mote }: { mote: BonusShardMote; key?: React.Key }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) {
      return
    }
    const t = clock.getElapsedTime() + mote.id * 1.1
    const pop = Math.min(1, mote.age * 4)
    ref.current.position.set(mote.x, 0.72 + Math.sin(t * 4.5) * 0.16, mote.z)
    ref.current.rotation.y = t * 2.4
    ref.current.scale.setScalar(pop)
  })

  return (
    <group>
      <group ref={ref} position={[mote.x, 0.72, mote.z]}>
        <mesh>
          <octahedronGeometry args={[0.24, 0]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#f59e0b"
            emissiveIntensity={1.8}
            metalness={0.65}
            roughness={0.2}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.36, 0.022, 5, 16]} />
          <meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={1.4} />
        </mesh>
      </group>
      <mesh position={[mote.x, 0.035, mote.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.34, 0.5, 18]} />
        <meshBasicMaterial
          color="#fbbf24"
          transparent
          opacity={0.72}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

/** Served Spirit Offering that arcs gracefully from the Caretaker's tray onto the parlor table with a soft landing bounce! */
export function ServedTeaTableProp({
  cup,
  tablePos,
}: {
  cup: ServedCupEffect
  tablePos: [number, number, number]
  key?: React.Key
}) {
  const ref = useRef<Group>(null)
  const targetX = tablePos[0] - 0.34
  const targetY = 0.94
  const targetZ = tablePos[2] + 0.18

  useFrame(({ clock }) => {
    if (!ref.current) {
      return
    }
    const t = clock.getElapsedTime()
    const elapsed = Math.max(0, cup.maxLife - cup.life)
    const flyDur = 0.28
    const flyU = Math.min(1, elapsed / flyDur)
    const ease = 1 - (1 - flyU) ** 2.4
    const x = MathUtils.lerp(cup.fromPos[0], targetX, ease)
    const z = MathUtils.lerp(cup.fromPos[2], targetZ, ease)
    const arc = Math.sin(flyU * Math.PI) * 0.62
    const y = MathUtils.lerp(cup.fromPos[1], targetY, ease) + arc

    const landTime = Math.max(0, elapsed - flyDur)
    const squash =
      landTime < 0.26 ? Math.sin((landTime / 0.26) * Math.PI * 2) * 0.16 * (1 - landTime / 0.26) : 0
    const fade = Math.min(1, cup.life * 2.2)

    ref.current.position.set(x, y, z)
    ref.current.scale.set((1 + squash) * fade, (1 - squash) * fade, (1 + squash) * fade)
    ref.current.rotation.y = t * 1.4
  })

  return (
    <group ref={ref} position={cup.fromPos}>
      <SpiritOfferingModel type={cup.tea} scale={0.95} blessed={Boolean(cup.blessed)} />
    </group>
  )
}
