import type { RefObject } from 'react'
import { useMemo } from 'react'
import type { CanvasTexture, Group, Mesh, MeshStandardMaterial, ShaderMaterial } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'

export const IRON_COLOR = '#181624'

/** Proportional Victorian Gothic Window with stained glass, sill, pointed hood & shutters. */
export function VictorianWindow({
  position,
  rotationY = 0,
  width = 0.48,
  height = 0.84,
  stainedGlassTex,
  trimColor,
  windowBoost,
  registerMat,
  shutters = true,
  crookedRightShutter = false,
  flowerBox = false,
}: {
  position: [number, number, number]
  rotationY?: number
  width?: number
  height?: number
  stainedGlassTex: CanvasTexture
  trimColor: string
  windowBoost: number
  registerMat: (mat: MeshStandardMaterial | null) => void
  shutters?: boolean
  crookedRightShutter?: boolean
  flowerBox?: boolean
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const halfH = height * 0.5
  const halfW = width * 0.5
  const shutterW = width * 0.3

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0, -0.015]} castShadow>
        <boxGeometry args={[width + 0.1, height + 0.08, 0.06]} />
        <meshStandardMaterial map={assets.woodTex} color="#342d4a" roughness={0.84} />
      </mesh>
      <mesh position={[0, 0, 0.025]}>
        <boxGeometry args={[width, height, 0.03]} />
        <meshStandardMaterial
          ref={registerMat}
          map={stainedGlassTex}
          emissiveMap={stainedGlassTex}
          color="#fef08a"
          emissive="#f59e0b"
          emissiveIntensity={1.5 * windowBoost}
        />
      </mesh>
      <mesh
        geometry={assets.gothicWindowHoodGeom}
        position={[0, halfH + 0.01, 0.04]}
        scale={[width / 0.52, 0.82, 0.9]}
        castShadow
      >
        <meshStandardMaterial
          map={assets.plasterTrimTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.03}
          color={trimColor}
          roughness={0.68}
        />
      </mesh>
      <mesh position={[0, -halfH - 0.045, 0.055]} castShadow>
        <boxGeometry args={[width + 0.18, 0.075, 0.14]} />
        <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.72} />
      </mesh>
      {shutters ? (
        <>
          <mesh position={[-halfW - shutterW * 0.5 - 0.035, 0, 0.03]} castShadow>
            <boxGeometry args={[shutterW, height + 0.02, 0.045]} />
            <meshStandardMaterial
              map={assets.woodTex}
              bumpMap={assets.woodBump}
              bumpScale={0.04}
              color="#3a3357"
              roughness={0.82}
            />
          </mesh>
          <mesh
            position={[halfW + shutterW * 0.5 + 0.035, crookedRightShutter ? -0.02 : 0, 0.03]}
            rotation={[0, 0, crookedRightShutter ? -0.085 : 0]}
            castShadow
          >
            <boxGeometry args={[shutterW, height + 0.02, 0.045]} />
            <meshStandardMaterial
              map={assets.woodTex}
              bumpMap={assets.woodBump}
              bumpScale={0.04}
              color="#3a3357"
              roughness={0.82}
            />
          </mesh>
        </>
      ) : null}
      {flowerBox ? (
        <group position={[0, -halfH - 0.12, 0.11]}>
          <mesh castShadow>
            <boxGeometry args={[width + 0.12, 0.13, 0.16]} />
            <meshStandardMaterial
              map={assets.woodTex}
              bumpMap={assets.woodBump}
              bumpScale={0.04}
              roughness={0.86}
            />
          </mesh>
          {[-0.17, 0, 0.17].map((fx) => (
            <mesh
              key={`wfb-${fx}`}
              geometry={assets.flowerBloomGeom}
              position={[fx, 0.065, 0]}
              scale={0.88}
            >
              <meshStandardMaterial
                map={assets.foliageBladeTex}
                color={fx === 0 ? '#fb923c' : '#a855f7'}
                roughness={0.72}
              />
            </mesh>
          ))}
        </group>
      ) : null}
    </group>
  )
}

function PorchStepsAndColumns({ trimColor }: { trimColor: string }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const porchSteps = [
    { z: 2.85, topY: 0.47 },
    { z: 3.01, topY: 0.37 },
    { z: 3.17, topY: 0.27 },
    { z: 3.33, topY: 0.18 },
  ]
  const columnXs = [-1.58, -0.74, 0.74, 1.58]

  return (
    <>
      <mesh position={[0, 0.28, 2.24]} castShadow receiveShadow>
        <boxGeometry args={[3.48, 0.56, 1.04]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.57, 2.24]} receiveShadow>
        <boxGeometry args={[3.54, 0.06, 1.08]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
      </mesh>
      {porchSteps.map((st) => {
        const yBase = 0.108
        const h = st.topY - yBase
        return (
          <group key={`pst-${st.z}`} position={[0, 0, st.z]}>
            <mesh position={[0, yBase + h * 0.5, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.58, h, 0.156]} />
              <meshStandardMaterial
                map={assets.stoneTex}
                bumpMap={assets.stoneBump}
                bumpScale={0.04}
                roughness={0.86}
              />
            </mesh>
            <mesh position={[0, st.topY + 0.015, 0.012]} castShadow receiveShadow>
              <boxGeometry args={[1.6, 0.032, 0.172]} />
              <meshStandardMaterial map={assets.plasterTrimTex} color="#9aa6ba" roughness={0.8} />
            </mesh>
          </group>
        )
      })}
      {[-0.94, 0.94].map((sx) => (
        <mesh key={`scw-${sx}`} position={[sx, 0.32, 3.09]} castShadow receiveShadow>
          <boxGeometry args={[0.26, 0.42, 0.68]} />
          <meshStandardMaterial map={assets.stoneTex} roughness={0.86} />
        </mesh>
      ))}
      {columnXs.map((cx, i) => (
        <group key={`pc-${cx}`} position={[cx, 0.6, 2.66]}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.2, 0.36, 0.2]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.84, 0]} castShadow>
            <cylinderGeometry args={[0.065, 0.085, 1.12, 10]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#e5dfed" roughness={0.68} />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <boxGeometry args={[0.2, 0.08, 0.2]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.68} />
          </mesh>
          {i === 3 ? null : (
            <mesh position={[0.14, 1.24, 0]} rotation={[0, 0, -Math.PI / 4]}>
              <boxGeometry args={[0.26, 0.045, 0.05]} />
              <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.7} />
            </mesh>
          )}
          {i === 0 ? null : (
            <mesh position={[-0.14, 1.24, 0]} rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.26, 0.045, 0.05]} />
              <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.7} />
            </mesh>
          )}
        </group>
      ))}
    </>
  )
}

export function MansionPorch({
  trimColor,
  roofTex,
  rockingChairRef,
  catTailRef,
}: {
  trimColor: string
  roofTex: CanvasTexture
  rockingChairRef: RefObject<Group | null>
  catTailRef: RefObject<Mesh | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])

  return (
    <>
      <PorchStepsAndColumns trimColor={trimColor} />
      {[-1.16, 1.16].map((rx) => (
        <group key={`pbal-${rx}`} position={[rx, 0.6, 2.66]}>
          <mesh position={[0, 0.44, 0]} castShadow>
            <boxGeometry args={[0.84, 0.075, 0.09]} />
            <meshStandardMaterial color={IRON_COLOR} metalness={0.62} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[0.84, 0.05, 0.06]} />
            <meshStandardMaterial color={IRON_COLOR} metalness={0.62} roughness={0.4} />
          </mesh>
          {[-0.3, -0.15, 0, 0.15, 0.3].map((px) => (
            <mesh key={`ps-${px}`} position={[px, 0.26, 0]}>
              <cylinderGeometry args={[0.018, 0.02, 0.36, 6]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.68} roughness={0.36} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 2.04, 2.66]} castShadow>
        <boxGeometry args={[3.56, 0.12, 0.12]} />
        <meshStandardMaterial color={trimColor} roughness={0.66} />
      </mesh>
      <mesh position={[0, 2.19, 2.26]} rotation={[0.201, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.72, 0.09, 1.14]} />
        <meshStandardMaterial map={roofTex} roughness={0.76} />
      </mesh>
      <mesh position={[0, 2.18, 2.78]}>
        <boxGeometry args={[3.64, 0.04, 0.04]} />
        <meshStandardMaterial color={IRON_COLOR} metalness={0.75} roughness={0.34} />
      </mesh>

      <group position={[1.16, 1.07, 2.66]} rotation={[0, -0.35, 0]}>
        <mesh geometry={assets.catBodyGeom} castShadow>
          <meshStandardMaterial
            map={assets.velvetTex}
            color="#1a1e2e"
            roughness={0.84}
            metalness={0}
          />
        </mesh>
        <mesh position={[0, 0.31, 0.04]} castShadow>
          <sphereGeometry args={[0.078, 12, 10]} />
          <meshStandardMaterial
            map={assets.velvetTex}
            color="#1a1e2e"
            roughness={0.84}
            metalness={0}
          />
        </mesh>
        {[-0.046, 0.046].map((ex) => (
          <mesh key={`cear-${ex}`} position={[ex, 0.38, 0.04]}>
            <coneGeometry args={[0.03, 0.078, 8]} />
            <meshStandardMaterial map={assets.velvetTex} color="#1a1e2e" roughness={0.84} />
          </mesh>
        ))}
        {[-0.028, 0.028].map((ex) => (
          <mesh key={`ceye-${ex}`} position={[ex, 0.32, 0.112]}>
            <sphereGeometry args={[0.015, 8, 8]} />
            <meshBasicMaterial color="#fde047" />
          </mesh>
        ))}
        <mesh ref={catTailRef} geometry={assets.catTailGeom}>
          <meshStandardMaterial map={assets.velvetTex} color="#1a1e2e" roughness={0.84} />
        </mesh>
      </group>

      <group ref={rockingChairRef} position={[-1.16, 0.62, 2.2]} rotation={[0, 0.28, 0]}>
        <mesh position={[0, 0.24, 0]} castShadow>
          <boxGeometry args={[0.42, 0.05, 0.42]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} metalness={0} />
        </mesh>
        {[-0.16, -0.05, 0.05, 0.16].map((sx) => (
          <mesh key={`rs-${sx}`} position={[sx, 0.54, -0.18]} rotation={[-0.12, 0, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.02, 0.56, 8]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
          </mesh>
        ))}
        <mesh position={[0, 0.82, -0.22]} rotation={[-0.12, 0, 0]} castShadow>
          <boxGeometry args={[0.44, 0.09, 0.05]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
        </mesh>
        {[-0.18, 0.18].map((rx) => (
          <mesh
            key={`rc-${rx}`}
            geometry={assets.rockerRunnerGeom}
            position={[rx, 0.06, 0]}
            rotation={[0, Math.PI / 2, 0]}
            castShadow
          >
            <meshStandardMaterial map={assets.woodTex} roughness={0.88} />
          </mesh>
        ))}
      </group>
    </>
  )
}

export function ChimneyAndIvy({
  brickTex,
  smokeMat,
}: {
  brickTex: CanvasTexture
  smokeMat: ShaderMaterial
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const smokeAngles = [0, Math.PI / 3, (2 * Math.PI) / 3]

  return (
    <>
      <group position={[-1.32, 0, -1.28]}>
        <mesh position={[0, 3.06, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.64, 6.12, 0.64]} />
          <meshStandardMaterial map={brickTex} roughness={0.9} />
        </mesh>
        <mesh position={[0, 5.96, 0]} castShadow>
          <boxGeometry args={[0.74, 0.14, 0.74]} />
          <meshStandardMaterial map={brickTex} roughness={0.88} />
        </mesh>
        <mesh position={[0, 6.12, 0]} castShadow>
          <boxGeometry args={[0.84, 0.16, 0.84]} />
          <meshStandardMaterial color="#4b353c" roughness={0.86} />
        </mesh>
        {[-0.16, 0.16].map((cx) => (
          <mesh key={`cpot-${cx}`} position={[cx, 6.32, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.105, 0.28, 8]} />
            <meshStandardMaterial color="#7c3e2e" roughness={0.84} />
          </mesh>
        ))}
      </group>

      <group position={[-1.32, 6.4, -1.28]} raycast={() => null}>
        {smokeAngles.map((ang, si) => (
          <mesh
            key={`smk-plume-${ang}`}
            position={[si === 1 ? 0.14 : -0.1, 1.55, 0]}
            rotation={[0, ang, 0]}
            material={smokeMat}
            raycast={() => null}
          >
            <planeGeometry args={[0.92, 3.1, 1, 18]} />
          </mesh>
        ))}
      </group>

      <group position={[2.02, 0.05, 1.72]}>
        <mesh geometry={assets.ivyVineGeom} castShadow>
          <meshStandardMaterial map={assets.foliageBladeTex} color="#2e4a38" roughness={0.9} />
        </mesh>
        <mesh
          geometry={assets.ivyVineGeom}
          position={[-0.14, 0.25, 0.01]}
          scale={[0.75, 0.8, 0.75]}
        >
          <meshStandardMaterial map={assets.foliageBladeTex} color="#22382a" roughness={0.9} />
        </mesh>
      </group>
    </>
  )
}
