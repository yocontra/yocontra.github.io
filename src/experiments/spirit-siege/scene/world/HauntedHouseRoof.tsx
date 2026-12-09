import type { RefObject } from 'react'
import { useMemo } from 'react'
import type { CanvasTexture, Group, MeshStandardMaterial } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import { IRON_COLOR, VictorianWindow } from './HauntedHouseDetails.tsx'

function WidowsWalkAndVane({
  roofTex,
  trimColor,
  weathervaneRef,
}: {
  roofTex: CanvasTexture
  trimColor: string
  weathervaneRef: RefObject<Group | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const cornerPosts: [number, number][] = [
    [-1.34, 0.98],
    [1.34, 0.98],
    [-1.34, -0.98],
    [1.34, -0.98],
  ]

  return (
    <>
      <mesh geometry={assets.mansardRoofGeom} position={[0, 4.06, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={roofTex} roughness={0.74} />
      </mesh>
      <mesh position={[0, 5.44, 0]} castShadow>
        <boxGeometry args={[2.86, 0.1, 2.14]} />
        <meshStandardMaterial color={trimColor} roughness={0.64} />
      </mesh>
      <group position={[0, 5.49, 0]}>
        {cornerPosts.map(([wx, wz]) => (
          <group key={`wwp-${wx}-${wz}`} position={[wx, 0, wz]}>
            <mesh position={[0, 0.24, 0]}>
              <cylinderGeometry args={[0.03, 0.036, 0.48, 6]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.78} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0.54, 0]}>
              <coneGeometry args={[0.06, 0.18, 4]} />
              <meshStandardMaterial color={trimColor} metalness={0.82} roughness={0.26} />
            </mesh>
          </group>
        ))}
        {[0.12, 0.42].map((ry) => (
          <group key={`wwr-${ry}`}>
            <mesh position={[0, ry, 0.98]}>
              <boxGeometry args={[2.68, 0.035, 0.035]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.76} roughness={0.34} />
            </mesh>
            <mesh position={[0, ry, -0.98]}>
              <boxGeometry args={[2.68, 0.035, 0.035]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.76} roughness={0.34} />
            </mesh>
            <mesh position={[-1.34, ry, 0]}>
              <boxGeometry args={[0.035, 0.035, 1.96]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.76} roughness={0.34} />
            </mesh>
            <mesh position={[1.34, ry, 0]}>
              <boxGeometry args={[0.035, 0.035, 1.96]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.76} roughness={0.34} />
            </mesh>
          </group>
        ))}
        {[-0.9, -0.45, 0, 0.45, 0.9].map((px) => (
          <group key={`wwk-${px}`}>
            <mesh position={[px, 0.27, 0.98]}>
              <cylinderGeometry args={[0.015, 0.015, 0.36, 5]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.76} roughness={0.34} />
            </mesh>
            <mesh position={[px, 0.27, -0.98]}>
              <cylinderGeometry args={[0.015, 0.015, 0.36, 5]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.76} roughness={0.34} />
            </mesh>
          </group>
        ))}
        {[-0.5, 0, 0.5].map((pz) => (
          <group key={`wwks-${pz}`}>
            <mesh position={[-1.34, 0.27, pz]}>
              <cylinderGeometry args={[0.015, 0.015, 0.36, 5]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.76} roughness={0.34} />
            </mesh>
            <mesh position={[1.34, 0.27, pz]}>
              <cylinderGeometry args={[0.015, 0.015, 0.36, 5]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.76} roughness={0.34} />
            </mesh>
          </group>
        ))}
      </group>
      <group position={[0, 5.5, 0]}>
        <mesh position={[0, 0.44, 0]}>
          <cylinderGeometry args={[0.024, 0.04, 0.88, 8]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#232236"
            metalness={0.76}
            roughness={0.36}
          />
        </mesh>
        <group ref={weathervaneRef} position={[0, 0.86, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 0.9, 6]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0.48, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.075, 0.22, 4]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[-0.4, 0.03, 0]}>
            <boxGeometry args={[0.22, 0.16, 0.022]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      </group>
    </>
  )
}

export function MansardAndGables({
  sidingTex,
  roofTex,
  stainedGlassTex,
  trimColor,
  windowBoost,
  registerMats,
  weathervaneRef,
}: {
  sidingTex: CanvasTexture
  roofTex: CanvasTexture
  stainedGlassTex: CanvasTexture
  trimColor: string
  windowBoost: number
  registerMats: ((mat: MeshStandardMaterial | null) => void)[]
  weathervaneRef: RefObject<Group | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const gables = [
    { zSign: 1, rotY: 0, matIdx: 5 },
    { zSign: -1, rotY: Math.PI, matIdx: 13 },
  ]

  return (
    <>
      <WidowsWalkAndVane roofTex={roofTex} trimColor={trimColor} weathervaneRef={weathervaneRef} />
      {gables.map((gb) => (
        <group
          key={`gbl-${gb.zSign}`}
          position={[0, 4.04, gb.zSign * 1.44]}
          rotation={[0, gb.rotY, 0]}
        >
          <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.44, 0.84, 0.92]} />
            <meshStandardMaterial map={sidingTex} roughness={0.84} />
          </mesh>
          <mesh
            geometry={assets.gablePedimentGeom}
            position={[0, 0.84, 0.02]}
            scale={[0.96, 0.72, 0.82]}
            castShadow
          >
            <meshStandardMaterial map={sidingTex} roughness={0.84} />
          </mesh>
          <mesh position={[-0.41, 1.19, 0.04]} rotation={[0, 0, 0.705]} castShadow>
            <boxGeometry args={[1.18, 0.085, 1.06]} />
            <meshStandardMaterial map={roofTex} roughness={0.74} />
          </mesh>
          <mesh position={[0.41, 1.19, 0.04]} rotation={[0, 0, -0.705]} castShadow>
            <boxGeometry args={[1.18, 0.085, 1.06]} />
            <meshStandardMaterial map={roofTex} roughness={0.74} />
          </mesh>
          <mesh position={[0, 1.54, 0.04]}>
            <boxGeometry args={[0.09, 0.09, 1.08]} />
            <meshStandardMaterial color={IRON_COLOR} metalness={0.7} roughness={0.38} />
          </mesh>
          <mesh position={[-0.4, 1.14, 0.56]} rotation={[0, 0, 0.705]}>
            <boxGeometry args={[1.14, 0.075, 0.055]} />
            <meshStandardMaterial color={trimColor} roughness={0.62} />
          </mesh>
          <mesh position={[0.4, 1.14, 0.56]} rotation={[0, 0, -0.705]}>
            <boxGeometry args={[1.14, 0.075, 0.055]} />
            <meshStandardMaterial color={trimColor} roughness={0.62} />
          </mesh>
          <mesh position={[0, 1.78, 0.54]}>
            <cylinderGeometry args={[0.02, 0.036, 0.46, 6]} />
            <meshStandardMaterial color={IRON_COLOR} metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 2.04, 0.54]}>
            <octahedronGeometry args={[0.072, 0]} />
            <meshStandardMaterial color={trimColor} metalness={0.82} roughness={0.26} />
          </mesh>
          <VictorianWindow
            position={[0, 0.52, 0.48]}
            width={0.46}
            height={0.64}
            stainedGlassTex={stainedGlassTex}
            trimColor={trimColor}
            windowBoost={windowBoost}
            registerMat={registerMats[gb.matIdx]}
            shutters={false}
          />
        </group>
      ))}
    </>
  )
}

export function TurretsAssembly({
  hasSecondTurret,
  sidingTex,
  roofTex,
  stainedGlassTex,
  trimColor,
  windowBoost,
  registerMats,
}: {
  hasSecondTurret: boolean
  sidingTex: CanvasTexture
  roofTex: CanvasTexture
  stainedGlassTex: CanvasTexture
  trimColor: string
  windowBoost: number
  registerMats: ((mat: MeshStandardMaterial | null) => void)[]
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])

  return (
    <>
      <group position={[-2.42, 0, 0.96]}>
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.84, 0.9, 0.6, 8]} />
          <meshStandardMaterial
            map={assets.stoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.05}
            roughness={0.88}
          />
        </mesh>
        <mesh position={[0, 2.9, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.76, 0.78, 4.6, 8]} />
          <meshStandardMaterial map={sidingTex} roughness={0.84} />
        </mesh>
        <mesh position={[0, 2.32, 0]} castShadow>
          <cylinderGeometry args={[0.83, 0.83, 0.12, 8]} />
          <meshStandardMaterial color={trimColor} roughness={0.66} />
        </mesh>
        <mesh position={[0, 3.98, 0]} castShadow>
          <cylinderGeometry args={[0.83, 0.83, 0.12, 8]} />
          <meshStandardMaterial color={trimColor} roughness={0.66} />
        </mesh>
        <mesh position={[0, 5.18, 0]} castShadow>
          <cylinderGeometry args={[0.9, 0.8, 0.2, 8]} />
          <meshStandardMaterial color={trimColor} roughness={0.64} />
        </mesh>
        {[0, -Math.PI / 4, -Math.PI / 2].map((ang, wi) => (
          <VictorianWindow
            key={`tw3-${ang}`}
            position={[Math.sin(ang) * 0.74, 4.56, Math.cos(ang) * 0.74]}
            rotationY={ang}
            width={0.34}
            height={0.62}
            stainedGlassTex={stainedGlassTex}
            trimColor={trimColor}
            windowBoost={windowBoost}
            registerMat={registerMats[wi === 0 ? 6 : 15 + wi]}
            shutters={false}
          />
        ))}
        <VictorianWindow
          position={[Math.sin(-Math.PI / 4) * 0.74, 3.16, Math.cos(-Math.PI / 4) * 0.74]}
          rotationY={-Math.PI / 4}
          width={0.36}
          height={0.72}
          stainedGlassTex={stainedGlassTex}
          trimColor={trimColor}
          windowBoost={windowBoost}
          registerMat={registerMats[18]}
          shutters={false}
        />
        <mesh geometry={assets.victorianSpireGeom} position={[0, 5.24, 0]} castShadow>
          <meshStandardMaterial map={roofTex} roughness={0.74} />
        </mesh>
        <mesh position={[0, 7.82, 0]}>
          <cylinderGeometry args={[0.022, 0.045, 0.68, 6]} />
          <meshStandardMaterial color={IRON_COLOR} metalness={0.82} roughness={0.28} />
        </mesh>
        <mesh position={[0, 7.72, 0]}>
          <torusGeometry args={[0.12, 0.022, 6, 12]} />
          <meshStandardMaterial color={trimColor} metalness={0.84} roughness={0.24} />
        </mesh>
      </group>

      {hasSecondTurret ? (
        <group position={[2.36, 0, -1.05]}>
          <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.78, 0.84, 0.6, 8]} />
            <meshStandardMaterial map={assets.stoneTex} roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.7, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.7, 0.72, 4.2, 8]} />
            <meshStandardMaterial map={sidingTex} roughness={0.84} />
          </mesh>
          <mesh position={[0, 2.32, 0]}>
            <cylinderGeometry args={[0.76, 0.76, 0.12, 8]} />
            <meshStandardMaterial color={trimColor} roughness={0.66} />
          </mesh>
          <mesh position={[0, 3.98, 0]}>
            <cylinderGeometry args={[0.76, 0.76, 0.12, 8]} />
            <meshStandardMaterial color={trimColor} roughness={0.66} />
          </mesh>
          <mesh position={[0, 4.78, 0]} castShadow>
            <cylinderGeometry args={[0.82, 0.74, 0.18, 8]} />
            <meshStandardMaterial color={trimColor} roughness={0.64} />
          </mesh>
          {[Math.PI / 2, Math.PI * 0.75].map((ang, wi) => (
            <VictorianWindow
              key={`twr-${ang}`}
              position={[Math.sin(ang) * 0.68, 4.35, Math.cos(ang) * 0.68]}
              rotationY={ang}
              width={0.32}
              height={0.54}
              stainedGlassTex={stainedGlassTex}
              trimColor={trimColor}
              windowBoost={windowBoost}
              registerMat={registerMats[wi === 0 ? 7 : 19]}
              shutters={false}
            />
          ))}
          <mesh
            geometry={assets.victorianSpireGeom}
            position={[0, 4.84, 0]}
            scale={[0.9, 0.88, 0.9]}
            castShadow
          >
            <meshStandardMaterial map={roofTex} roughness={0.74} />
          </mesh>
          <mesh position={[0, 7.12, 0]}>
            <cylinderGeometry args={[0.02, 0.04, 0.56, 6]} />
            <meshStandardMaterial color={IRON_COLOR} metalness={0.82} roughness={0.28} />
          </mesh>
        </group>
      ) : null}
    </>
  )
}
