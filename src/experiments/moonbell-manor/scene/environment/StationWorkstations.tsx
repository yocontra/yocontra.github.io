import { CuboidCollider, RigidBody } from '@react-three/rapier'
import type { BufferGeometry, CanvasTexture, Group, ShaderMaterial } from 'three'
import type { CounterBlockDef } from '../../config/maps.ts'
import type { TeaType } from '../../types.ts'
import { createAlembicCoilGeometry } from '../geometries/furniture.ts'
import {
  createSculptedFlameGeometry,
  createSculptedLathe,
  createTaperedTube,
} from '../geometries/primitives.ts'

const BRAZIER_LEG_ANGLES = [0, 1, 2].map((li) => (li / 3) * Math.PI * 2)

export interface WorkstationGeos {
  brazierGeo: BufferGeometry
  brazierLegGeo: BufferGeometry
  soulflameGeo: BufferGeometry
  alembicRetortGeo: BufferGeometry
  alembicCoilGeo: BufferGeometry
  censerArchGeo: BufferGeometry
  censerBodyGeo: BufferGeometry
  smokeRibbonGeo: BufferGeometry
}

export function buildWorkstationGeos(): WorkstationGeos {
  return {
    brazierGeo: createSculptedLathe(
      [
        [0.0, 0.08],
        [0.24, 0.12],
        [0.44, 0.28],
        [0.52, 0.48],
        [0.44, 0.56],
      ],
      {
        curveSteps: 6,
        radialSegments: 12,
        pleatCount: 6,
        pleatAmp: 0.065,
        pleatStartY: 0.2,
        pleatEndY: 0.9,
      },
    ),
    brazierLegGeo: createTaperedTube({
      points: [
        [0.36, 0.0, 0],
        [0.42, 0.16, 0],
        [0.32, 0.34, 0],
        [0.44, 0.48, 0],
      ],
      radiusStart: 0.042,
      radiusEnd: 0.028,
      tubularSegments: 5,
      radialSegments: 5,
    }),
    soulflameGeo: createSculptedFlameGeometry(0.18, 0.48),
    alembicRetortGeo: createSculptedLathe(
      [
        [0.0, 0.0],
        [0.24, 0.04],
        [0.4, 0.26],
        [0.38, 0.52],
        [0.14, 0.72],
        [0.11, 0.86],
      ],
      { curveSteps: 7, radialSegments: 12 },
    ),
    alembicCoilGeo: createAlembicCoilGeometry(),
    censerArchGeo: createTaperedTube({
      points: [
        [-0.4, 0.0, 0],
        [-0.42, 0.58, 0],
        [-0.24, 1.02, 0],
        [0, 1.18, 0],
        [0.24, 1.02, 0],
        [0.42, 0.58, 0],
        [0.4, 0.0, 0],
      ],
      radiusStart: 0.04,
      radiusEnd: 0.04,
      tubularSegments: 12,
      radialSegments: 6,
    }),
    censerBodyGeo: createSculptedLathe(
      [
        [0.0, -0.24],
        [0.16, -0.18],
        [0.26, -0.02],
        [0.22, 0.14],
        [0.09, 0.24],
        [0.0, 0.32],
      ],
      {
        curveSteps: 7,
        radialSegments: 12,
        pleatCount: 6,
        pleatAmp: 0.08,
        pleatStartY: 0.2,
        pleatEndY: 0.8,
      },
    ),
    smokeRibbonGeo: createTaperedTube({
      points: [
        [0, 0.18, 0],
        [0.08, 0.42, 0.06],
        [-0.08, 0.68, -0.04],
        [0.06, 0.92, 0.04],
      ],
      radiusStart: 0.042,
      radiusEnd: 0.012,
      tubularSegments: 7,
      radialSegments: 5,
    }),
  }
}

export function RitualCounterBlock({
  cnt,
  marbleTex,
  woodTex,
  woodBump,
}: {
  cnt: CounterBlockDef
  marbleTex: CanvasTexture
  woodTex: CanvasTexture
  woodBump: CanvasTexture
}) {
  const [cw, ch, cd] = cnt.size
  return (
    <RigidBody type="fixed" colliders={false} position={cnt.pos}>
      <CuboidCollider args={[cw / 2, ch / 2 + 0.08, cd / 2]} position={[0, ch / 2, 0]} />
      <mesh position={[0, ch / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[cw, ch, cd]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.035} roughness={0.62} />
      </mesh>
      {([-cw / 2 + 0.04, cw / 2 - 0.04] as const).map((px) =>
        ([-cd / 2 + 0.04, cd / 2 - 0.04] as const).map((pz) => (
          <group key={`${px}-${pz}`} position={[px, ch / 2, pz]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.075, 0.088, ch, 10]} />
              <meshStandardMaterial
                map={woodTex}
                bumpMap={woodBump}
                bumpScale={0.02}
                roughness={0.56}
              />
            </mesh>
            <mesh position={[0, ch * 0.42, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.082, 0.018, 6, 12]} />
              <meshStandardMaterial color="#c89643" metalness={0.85} roughness={0.25} />
            </mesh>
          </group>
        )),
      )}
      <mesh position={[0, ch * 0.88, 0]}>
        <boxGeometry args={[cw + 0.06, 0.045, cd + 0.06]} />
        <meshStandardMaterial color="#b45309" metalness={0.82} roughness={0.28} />
      </mesh>
      {cnt.hasFootrail ? (
        <mesh position={[0, 0.18, cd / 2 + 0.13]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, cw - 0.2, 12]} />
          <meshStandardMaterial color="#a16207" metalness={0.82} roughness={0.28} />
        </mesh>
      ) : null}
      <mesh position={[0, ch + 0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[cw + 0.3, 0.14, cd + 0.22]} />
        <meshStandardMaterial map={marbleTex} roughness={0.44} metalness={0.14} />
      </mesh>
      {cw >= 3.0 && (
        <group>
          <mesh position={[cw * 0.44, ch + 0.115, cd * 0.34]}>
            <boxGeometry args={[0.32, 0.02, 0.34]} />
            <meshStandardMaterial color="#bfb3a0" roughness={0.9} />
          </mesh>
          <mesh position={[cw * 0.44, ch - 0.02, cd * 0.52]}>
            <boxGeometry args={[0.32, 0.26, 0.025]} />
            <meshStandardMaterial color="#b3a692" roughness={0.92} />
          </mesh>
          <group position={[-cw * 0.43, ch + 0.12, cd * 0.22]}>
            <mesh position={[0, 0.06, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.08, 0.12, 12]} />
              <meshStandardMaterial color="#4a4654" roughness={0.85} />
            </mesh>
            <mesh position={[0.04, 0.14, 0]} rotation={[0, 0, -0.45]}>
              <cylinderGeometry args={[0.02, 0.026, 0.2, 8]} />
              <meshStandardMaterial color="#b45309" metalness={0.84} roughness={0.26} />
            </mesh>
          </group>
        </group>
      )}
    </RigidBody>
  )
}

export function RitualWorkstationVessel({
  tea,
  baseMetalColor,
  isTargeted,
  geos,
  soulflameMat,
  stationRef,
  coreRef,
}: {
  tea: TeaType
  baseMetalColor: string
  isTargeted: boolean
  geos: WorkstationGeos
  soulflameMat: ShaderMaterial
  stationRef: (el: Group | null) => void
  coreRef: (el: Group | null) => void
}) {
  if (tea === 'amber') {
    return (
      <group ref={stationRef}>
        <mesh geometry={geos.brazierGeo} position={[0, 1.14, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={baseMetalColor} metalness={0.78} roughness={0.32} />
        </mesh>
        {BRAZIER_LEG_ANGLES.map((a) => (
          <mesh
            key={`bleg-${a.toFixed(3)}`}
            geometry={geos.brazierLegGeo}
            position={[0, 1.14, 0]}
            rotation={[0, a, 0]}
            castShadow
          >
            <meshStandardMaterial color="#b45309" metalness={0.84} roughness={0.28} />
          </mesh>
        ))}
        <mesh position={[0, 1.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.42, 20]} />
          <meshStandardMaterial
            color="#c2410c"
            emissive="#ea580c"
            emissiveIntensity={isTargeted ? 1.55 : 1.1}
          />
        </mesh>
        <group ref={coreRef} position={[0, 1.63, 0]}>
          <mesh geometry={geos.soulflameGeo} material={soulflameMat} />
        </group>
      </group>
    )
  }

  if (tea === 'moonmint') {
    return (
      <group ref={stationRef}>
        <mesh position={[0, 1.2, 0]} castShadow>
          <cylinderGeometry args={[0.34, 0.4, 0.14, 16]} />
          <meshStandardMaterial color={baseMetalColor} metalness={0.82} roughness={0.3} />
        </mesh>
        <mesh geometry={geos.alembicRetortGeo} position={[-0.08, 1.24, 0]} castShadow>
          <meshStandardMaterial
            color="#0f766e"
            emissive="#14b8a6"
            emissiveIntensity={isTargeted ? 1.45 : 0.98}
            roughness={0.16}
            metalness={0.18}
            transparent
            opacity={0.86}
          />
        </mesh>
        <mesh geometry={geos.alembicCoilGeo} position={[-0.08, 2.04, 0]} castShadow>
          <meshStandardMaterial color="#b45309" metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh position={[0.28, 1.32, 0.02]}>
          <sphereGeometry args={[0.14, 14, 12]} />
          <meshStandardMaterial
            color="#2dd4bf"
            emissive="#14b8a6"
            emissiveIntensity={1.3}
            roughness={0.18}
          />
        </mesh>
      </group>
    )
  }

  return (
    <group ref={stationRef}>
      <mesh position={[0, 1.18, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.48, 0.12, 16]} />
        <meshStandardMaterial color={baseMetalColor} metalness={0.74} roughness={0.34} />
      </mesh>
      <mesh geometry={geos.censerArchGeo} position={[0, 1.22, 0]} castShadow>
        <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.26} />
      </mesh>
      <group ref={coreRef} position={[0, 2.36, 0]}>
        <mesh position={[0, -0.22, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.42, 8]} />
          <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh geometry={geos.censerBodyGeo} position={[0, -0.58, 0]} castShadow>
          <meshStandardMaterial
            color="#881337"
            emissive="#e11d48"
            emissiveIntensity={isTargeted ? 1.5 : 1.05}
            roughness={0.3}
            metalness={0.42}
          />
        </mesh>
        <mesh position={[0, -0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.26, 0.024, 8, 22]} />
          <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh geometry={geos.smokeRibbonGeo} position={[0, -0.52, 0]}>
          <meshStandardMaterial
            color="#f472b6"
            emissive="#e879f9"
            emissiveIntensity={0.85}
            transparent
            opacity={0.55}
          />
        </mesh>
      </group>
    </group>
  )
}
