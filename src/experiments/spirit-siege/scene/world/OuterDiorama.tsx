import { useFrame } from '@react-three/fiber'
import type { RefObject } from 'react'
import { useMemo, useRef } from 'react'
import type { BufferGeometry, Group, ShaderMaterial } from 'three'
import { CatmullRomCurve3, TubeGeometry, Vector3 } from 'three'
import type { BiomePalette } from '../../config/biomes.ts'
import { getTerrainHeightAt } from '../../simulation/terrain.ts'
import type { HouseMapDef } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import {
  createMoonlitWaterShaderMaterial,
  createVictorianFoliageShaderMaterial,
} from '../shaders/ShaderMaterials.tsx'
import { MourningCoachLandmark } from './OuterCoachLandmark.tsx'
import { GardenerShedLandmark, WishingWellLandmark } from './OuterWellAndShed.tsx'

function RuinedArchLandmark({ y }: { y: number }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group position={[-20.2, y, -2.5]} rotation={[0, Math.PI / 2, 0]}>
      <mesh geometry={assets.gothicArchGeom} castShadow receiveShadow>
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.06}
          roughness={0.9}
          metalness={0}
        />
      </mesh>
      <mesh position={[1.95, 0.26, 0.95]} rotation={[Math.PI / 2, 0.4, 0.2]} castShadow>
        <cylinderGeometry args={[0.26, 0.28, 1.15, 16]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.9} metalness={0} />
      </mesh>
      <mesh geometry={assets.cauldronGeom} position={[0, 0.05, 0]} scale={0.85} castShadow>
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#323b4d"
          metalness={0.62}
          roughness={0.44}
        />
      </mesh>
      <mesh geometry={assets.flameGeom} position={[0, 0.62, 0]} scale={1.15}>
        <meshStandardMaterial color="#fde047" emissive="#f97316" emissiveIntensity={2.1} />
      </mesh>
    </group>
  )
}

function ConservatoryGazeboLandmark({
  y,
  roofTint,
  gazeboLeafMat,
}: {
  y: number
  roofTint: string
  gazeboLeafMat: ShaderMaterial
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group position={[20.8, y, 1.5]}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.45, 24]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.38} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.0, 2.18, 0.36, 16]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.88} metalness={0} />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const a = (k * Math.PI) / 4
        return (
          <mesh
            key={`gzc-${k}`}
            position={[Math.cos(a) * 1.78, 1.48, Math.sin(a) * 1.78]}
            castShadow
          >
            <cylinderGeometry args={[0.055, 0.068, 2.25, 10]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#283145"
              metalness={0.62}
              roughness={0.42}
            />
          </mesh>
        )
      })}
      <mesh
        geometry={assets.cupolaRoofGeom}
        position={[0, 2.58, 0]}
        scale={[3.35, 2.2, 3.35]}
        castShadow
      >
        <meshStandardMaterial
          map={assets.slateRoofTex}
          bumpMap={assets.slateRoofBump}
          bumpScale={0.04}
          color={roofTint}
          roughness={0.72}
          metalness={0.22}
        />
      </mesh>
      <group position={[0, 2.15, 0]}>
        <mesh position={[0, 0.32, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.64, 6]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#202436"
            metalness={0.8}
            roughness={0.32}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.42, 0.026, 8, 20]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#202436"
            metalness={0.8}
            roughness={0.32}
          />
        </mesh>
        <mesh>
          <boxGeometry args={[0.82, 0.022, 0.022]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#202436"
            metalness={0.8}
            roughness={0.32}
          />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[0.82, 0.022, 0.022]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#202436"
            metalness={0.8}
            roughness={0.32}
          />
        </mesh>
        {[0, 1, 2, 3].map((ci) => {
          const a = (ci * Math.PI) / 2
          return (
            <group key={`gzc-c-${ci}`} position={[Math.cos(a) * 0.42, 0.04, Math.sin(a) * 0.42]}>
              <mesh position={[0, 0.06, 0]}>
                <cylinderGeometry args={[0.024, 0.028, 0.12, 8]} />
                <meshStandardMaterial map={assets.boneTex} roughness={0.68} />
              </mesh>
              <mesh geometry={assets.flameGeom} position={[0, 0.13, 0]} scale={0.22}>
                <meshBasicMaterial color="#fef08a" />
              </mesh>
            </group>
          )
        })}
      </group>
      <mesh
        geometry={assets.foliageClusterGeom}
        position={[0, 0.82, 0]}
        scale={0.74}
        material={gazeboLeafMat}
        castShadow
      />
    </group>
  )
}

function ScarecrowAndSignpostLandmark({
  yScarecrow,
  ySign,
  biome,
  signpostLanternRef,
}: {
  yScarecrow: number
  ySign: number
  biome: HouseMapDef['biome']
  signpostLanternRef: RefObject<Group | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const pumpkins: { id: string; p: [number, number, number]; s: number; glow: boolean }[] = [
    { id: 'main', p: [-0.08, 0.22, -0.22], s: 1.1, glow: false },
    { id: 'small', p: [0.46, 0.18, -0.52], s: 0.84, glow: false },
    { id: 'crate', p: [-0.66, 0.84, -0.42], s: 0.94, glow: true },
  ]

  return (
    <>
      <group position={[-15.2, yScarecrow, 13.4]} rotation={[0, Math.PI * 0.42, 0]}>
        <mesh position={[-0.75, 0.32, -0.45]} castShadow receiveShadow>
          <boxGeometry args={[0.74, 0.64, 0.7]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} metalness={0} />
        </mesh>
        {pumpkins.map((pk) => (
          <group key={pk.id} position={pk.p} scale={pk.s}>
            <mesh geometry={assets.pumpkinGeom} castShadow>
              <meshStandardMaterial
                map={assets.pumpkinTex}
                bumpMap={assets.pumpkinBump}
                bumpScale={0.05}
                color={biome === 'winter' ? '#dbeafe' : '#ffffff'}
                emissive={pk.glow ? '#f59e0b' : '#000000'}
                emissiveIntensity={pk.glow ? 0.55 : 0}
                roughness={0.66}
                metalness={0}
              />
            </mesh>
            <mesh geometry={assets.pumpkinStemGeom}>
              <meshStandardMaterial map={assets.barkTex} color="#2e6b3f" roughness={0.85} />
            </mesh>
          </group>
        ))}
        <group position={[0.78, 0, 0.28]}>
          <mesh position={[0, 1.05, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.085, 2.1, 10]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.56, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.05, 0.055, 1.55, 10]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.9} />
          </mesh>
          {[-0.76, 0.76].map((sx) => (
            <mesh
              key={`scuff-${sx}`}
              position={[sx, 1.56, 0]}
              rotation={[0, 0, sx > 0 ? -Math.PI / 2 : Math.PI / 2]}
            >
              <coneGeometry args={[0.11, 0.26, 7]} />
              <meshStandardMaterial map={assets.foliageBladeTex} color="#d9a441" roughness={0.92} />
            </mesh>
          ))}
          <mesh
            geometry={assets.ghostSheetGeom}
            position={[0, 0.56, 0]}
            scale={[0.92, 0.8, 0.92]}
            castShadow
          >
            <meshStandardMaterial
              map={assets.velvetTex}
              color="#6b3416"
              roughness={0.92}
              metalness={0}
            />
          </mesh>
          <mesh geometry={assets.pumpkinGeom} position={[0, 1.98, 0]} scale={0.95} castShadow>
            <meshStandardMaterial
              map={assets.pumpkinTex}
              bumpMap={assets.pumpkinBump}
              bumpScale={0.05}
              emissive="#ea580c"
              emissiveIntensity={0.8}
              roughness={0.62}
            />
          </mesh>
          <mesh
            geometry={assets.witchHatGeom}
            position={[0, 2.16, 0]}
            rotation={[0.1, 0, -0.08]}
            castShadow
          >
            <meshStandardMaterial
              map={assets.velvetTex}
              color="#4d321c"
              roughness={0.9}
              metalness={0}
            />
          </mesh>
        </group>
      </group>

      <group position={[-19.2, ySign, 6.8]} rotation={[0, 0.35, 0]}>
        <mesh position={[0, 1.25, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.1, 2.5, 12]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.88} />
        </mesh>
        <mesh position={[0.38, 2.08, 0]} rotation={[0, 0, 0.06]} castShadow>
          <boxGeometry args={[0.96, 0.24, 0.07]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
        </mesh>
        <mesh position={[-0.32, 1.72, 0]} rotation={[0, 0.35, -0.05]} castShadow>
          <boxGeometry args={[0.82, 0.22, 0.07]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
        </mesh>
        <group ref={signpostLanternRef} position={[0.78, 1.96, 0]}>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.2, 6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.74} />
          </mesh>
          <mesh position={[0, -0.22, 0]}>
            <coneGeometry args={[0.13, 0.1, 10]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262938"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
          <mesh position={[0, -0.35, 0]}>
            <cylinderGeometry args={[0.085, 0.095, 0.19, 10]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#f59e0b"
              emissiveIntensity={1.65}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0, -0.35, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.115, 0.01, 6, 14]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262938"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh position={[0, -0.47, 0]}>
            <cylinderGeometry args={[0.12, 0.14, 0.07, 10]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262938"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
        </group>
      </group>
    </>
  )
}

function getDioramaRoofTint(biome: HouseMapDef['biome']): string {
  if (biome === 'winter') {
    return '#587899'
  }
  return biome === 'autumn' ? '#7a4528' : '#7b82a8'
}

/** Draped Wrought-Iron Decorative Chain Swags spanning the North Fence Pillars. */
export function FenceWroughtIronSwags() {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const cables = useMemo(() => {
    const pillars = [-18, -14, -10, -6, -2, 2, 6, 10, 14, 18]
    const list: { id: string; geom: BufferGeometry }[] = []
    for (let i = 0; i < pillars.length - 1; i++) {
      const x1 = pillars[i]
      const x2 = pillars[i + 1]
      const mid = (x1 + x2) * 0.5
      const curve = new CatmullRomCurve3([
        new Vector3(x1, 1.24, -11.6),
        new Vector3(x1 + 1.0, 1.06, -11.6),
        new Vector3(mid, 0.99, -11.6),
        new Vector3(x2 - 1.0, 1.06, -11.6),
        new Vector3(x2, 1.24, -11.6),
      ])
      list.push({ id: `fc-${x1}-${x2}`, geom: new TubeGeometry(curve, 14, 0.024, 6, false) })
    }
    return list
  }, [])

  return (
    <group>
      {cables.map((c) => (
        <mesh key={c.id} geometry={c.geom}>
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#25283a"
            roughness={0.44}
            metalness={0.72}
          />
        </mesh>
      ))}
    </group>
  )
}

/** Mid-Poly Outer-Estate Storybook Architecture Landmarks. */
export function GrandOuterDioramaLandmarks({
  seed,
  biome,
  palette,
}: {
  seed: number
  biome: HouseMapDef['biome']
  palette: BiomePalette
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const signpostLanternRef = useRef<Group>(null)
  const wellBucketRef = useRef<Group>(null)
  const wellWaterMat = useMemo(
    () => createMoonlitWaterShaderMaterial('#082333', '#154e68', palette.moonHalo, 0.92),
    [palette.moonHalo],
  )
  const gazeboLeafMat = useMemo(
    () =>
      createVictorianFoliageShaderMaterial({
        baseHex: palette.treePalette[0],
        rimHex: palette.moonHalo,
        fogHex: palette.fogColor,
        fogNear: 44,
        fogFar: 96,
        leafTex: assets.leafClusterTex,
      }),
    [palette.treePalette, palette.moonHalo, palette.fogColor, assets.leafClusterTex],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    wellWaterMat.uniforms.uTime.value = t
    gazeboLeafMat.uniforms.uTime.value = t
    if (signpostLanternRef.current) {
      signpostLanternRef.current.rotation.z = Math.sin(t * 2.1) * 0.14
    }
    if (wellBucketRef.current) {
      wellBucketRef.current.rotation.z = Math.sin(t * 1.4 + 0.8) * 0.08
    }
  })

  const roofTint = getDioramaRoofTint(biome)

  return (
    <group>
      <MourningCoachLandmark y={getTerrainHeightAt(seed, 14.8, 14.2)} />
      <WishingWellLandmark
        y={getTerrainHeightAt(seed, -14.6, -14.2)}
        roofTint={roofTint}
        wellWaterMat={wellWaterMat}
        wellBucketRef={wellBucketRef}
      />
      <GardenerShedLandmark y={getTerrainHeightAt(seed, 14.8, -14.8)} roofTint={roofTint} />
      <RuinedArchLandmark y={getTerrainHeightAt(seed, -20.2, -2.5)} />
      <ConservatoryGazeboLandmark
        y={getTerrainHeightAt(seed, 20.8, 1.5)}
        roofTint={roofTint}
        gazeboLeafMat={gazeboLeafMat}
      />
      <ScarecrowAndSignpostLandmark
        yScarecrow={getTerrainHeightAt(seed, -15.2, 13.4)}
        ySign={getTerrainHeightAt(seed, -19.2, 6.8)}
        biome={biome}
        signpostLanternRef={signpostLanternRef}
      />
    </group>
  )
}
