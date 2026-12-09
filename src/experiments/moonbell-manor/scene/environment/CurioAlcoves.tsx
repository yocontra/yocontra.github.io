import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { useEffect, useMemo } from 'react'
import type { CanvasTexture } from 'three'
import { createSculptedLathe } from '../geometries/primitives.ts'
import { createAlcoveTapestryTexture } from '../textures/decor.ts'

const ALCOVE_FEET: readonly [number, number][] = [
  [-0.42, -0.52],
  [0.42, -0.52],
  [-0.42, 0.52],
  [0.42, 0.52],
]

/** Sculpted Gothic Curio Pedestal Cabinets with turned legs, velvet pillow & blown-glass bell-jar cloche. */
export function CurioAlcoves({
  shift,
  alcoves,
  woodTex,
  woodBump,
}: {
  shift: number
  alcoves: readonly [number, number, number][]
  woodTex: CanvasTexture
  woodBump: CanvasTexture
}) {
  const { clocheGeo, tapestryTex } = useMemo(
    () => ({
      clocheGeo: createSculptedLathe(
        [
          [0.34, 0.0],
          [0.34, 0.42],
          [0.26, 0.64],
          [0.08, 0.74],
          [0.0, 0.77],
        ],
        { curveSteps: 6, radialSegments: 12 },
      ),
      tapestryTex: createAlcoveTapestryTexture(),
    }),
    [],
  )
  useEffect(
    () => () => {
      clocheGeo.dispose()
      tapestryTex.dispose()
    },
    [clocheGeo, tapestryTex],
  )

  return (
    <group>
      {alcoves.map((pos) => (
        <RigidBody
          key={`${shift}-alc-${pos[0]}-${pos[2]}`}
          type="fixed"
          colliders={false}
          position={[pos[0], 0, pos[2]]}
        >
          <CuboidCollider args={[0.52, 0.65, 0.68]} position={[0, 0.65, 0]} />
          {ALCOVE_FEET.map(([lx, lz]) => (
            <mesh key={`foot-${lx}-${lz}`} position={[lx, 0.1, lz]} castShadow>
              <cylinderGeometry args={[0.06, 0.04, 0.2, 10]} />
              <meshStandardMaterial color="#2a1612" roughness={0.68} />
            </mesh>
          ))}
          <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.98, 0.72, 1.24]} />
            <meshStandardMaterial
              map={woodTex}
              bumpMap={woodBump}
              bumpScale={0.032}
              roughness={0.6}
            />
          </mesh>
          {([-0.48, 0.48] as const).map((cx) =>
            ([-0.6, 0.6] as const).map((cz) => (
              <mesh key={`${cx}-${cz}`} position={[cx, 0.54, cz]} castShadow>
                <cylinderGeometry args={[0.048, 0.056, 0.74, 8]} />
                <meshStandardMaterial map={woodTex} roughness={0.56} />
              </mesh>
            )),
          )}
          <mesh position={[0, 0.92, 0]} castShadow>
            <boxGeometry args={[1.12, 0.09, 1.4]} />
            <meshStandardMaterial
              map={woodTex}
              bumpMap={woodBump}
              bumpScale={0.025}
              color="#c4a696"
              roughness={0.5}
            />
          </mesh>
          <mesh position={[0, 0.54, 0]}>
            <boxGeometry args={[1.02, 0.045, 1.28]} />
            <meshStandardMaterial color="#c89643" metalness={0.84} roughness={0.26} />
          </mesh>
          <mesh position={[pos[0] < 0 ? 0.51 : -0.51, 0.66, 0]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshStandardMaterial color="#e6b04c" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.98, 0]} receiveShadow>
            <cylinderGeometry args={[0.38, 0.42, 0.07, 18]} />
            <meshStandardMaterial color="#581c87" roughness={0.9} />
          </mesh>
          <mesh geometry={clocheGeo} position={[0, 1.0, 0]}>
            <meshPhysicalMaterial
              color="#c7d2fe"
              transparent
              opacity={0.16}
              roughness={0.12}
              metalness={0.1}
              clearcoat={0.9}
              depthWrite={false}
            />
          </mesh>
          <group
            position={[pos[0] < 0 ? -0.56 : 0.56, 1.4, 0]}
            rotation={[0, pos[0] < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
          >
            <mesh castShadow>
              <boxGeometry args={[0.92, 0.8, 0.05]} />
              <meshStandardMaterial map={woodTex} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0, 0.03]}>
              <planeGeometry args={[0.8, 0.68]} />
              <meshStandardMaterial
                map={tapestryTex}
                emissiveMap={tapestryTex}
                emissive="#fbbf24"
                emissiveIntensity={0.22}
                roughness={0.82}
              />
            </mesh>
          </group>
        </RigidBody>
      ))}
    </group>
  )
}
