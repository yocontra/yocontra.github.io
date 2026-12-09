import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { BufferGeometry, InstancedMesh, Mesh, MeshBasicMaterial } from 'three'
import { CatmullRomCurve3, DoubleSide, Object3D, TubeGeometry, Vector3 } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import type { HouseMapDef } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import {
  createFountainJetShaderMaterial,
  createGroundMistShaderMaterial,
  createMoonlitWaterShaderMaterial,
} from '../shaders/ShaderMaterials.tsx'

/** Live GLSL Moonlit Water Shader Zones (Rivers, Moats, Canals & Swamp Pools). */
export function AnimatedWaterZones({
  waterRects,
  palette,
}: {
  waterRects: { c1: number; r1: number; c2: number; r2: number }[]
  palette: BiomePalette
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const waterMat = useMemo(
    () =>
      createMoonlitWaterShaderMaterial(
        palette.waterEmissive,
        palette.waterColor,
        palette.moonHalo,
        0.86,
      ),
    [palette.waterEmissive, palette.waterColor, palette.moonHalo],
  )

  useFrame(({ clock }) => {
    waterMat.uniforms.uTime.value = clock.getElapsedTime()
  })

  return (
    <group>
      {waterRects.map((rect) => {
        const minC = Math.min(rect.c1, rect.c2)
        const maxC = Math.max(rect.c1, rect.c2)
        const minR = Math.min(rect.r1, rect.r2)
        const maxR = Math.max(rect.r1, rect.r2)
        const cx = (minC + maxC) * 0.5 * 2.0
        const cz = (minR + maxR) * 0.5 * 2.0
        const w = (maxC - minC + 1) * 2.0 + 0.15
        const d = (maxR - minR + 1) * 2.0 + 0.15
        return (
          <group key={`wz-${rect.c1}-${rect.r1}-${rect.c2}-${rect.r2}`} position={[cx, 0, cz]}>
            <mesh position={[0, 0.014, 0]} receiveShadow>
              <boxGeometry args={[w + 0.34, 0.028, d + 0.34]} />
              <meshStandardMaterial
                map={assets.mossStoneTex}
                color={palette.curbColor}
                roughness={0.92}
                metalness={0}
              />
            </mesh>
            <mesh position={[0, 0.038, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[w, d]} />
              <meshStandardMaterial
                map={assets.mossStoneTex}
                color={palette.waterEmissive}
                roughness={0.95}
                metalness={0}
              />
            </mesh>
            <mesh position={[0, 0.068, 0]} rotation={[-Math.PI / 2, 0, 0]} material={waterMat}>
              <planeGeometry
                args={[w, d, Math.max(4, Math.round(w)), Math.max(4, Math.round(d))]}
              />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function FountainBasinStructure() {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <>
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.38, 22]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.44} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.24, 1.32, 0.12, 8]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.9} metalness={0} />
      </mesh>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.08, 1.16, 0.26, 8]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.06}
          roughness={0.86}
          metalness={0}
        />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((ci) => {
        const a = (ci * Math.PI) / 4 + Math.PI / 8
        return (
          <group
            key={`fpil-${ci}`}
            position={[Math.cos(a) * 1.07, 0.26, Math.sin(a) * 1.07]}
            rotation={[0, -a, 0]}
          >
            <mesh castShadow>
              <boxGeometry args={[0.16, 0.36, 0.2]} />
              <meshStandardMaterial map={assets.stoneTex} color="#94a3b8" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.21, 0]}>
              <boxGeometry args={[0.2, 0.06, 0.24]} />
              <meshStandardMaterial map={assets.plasterTrimTex} color="#cbd5e1" roughness={0.74} />
            </mesh>
          </group>
        )
      })}
      <mesh
        position={[0, 0.4, 0]}
        rotation={[Math.PI / 2, 0, Math.PI / 8]}
        castShadow
        receiveShadow
      >
        <torusGeometry args={[0.98, 0.11, 8, 8]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.82} metalness={0} />
      </mesh>
      <mesh position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.92, 16]} />
        <meshStandardMaterial
          map={assets.mossStoneTex}
          color="#163542"
          roughness={0.94}
          metalness={0}
        />
      </mesh>
    </>
  )
}

/** Victorian Sculpted Two-Tier Gothic Stone Fountain with GLSL Water & Jet Shaders. */
export function AnimatedFountain({ x, z }: { x: number; z: number }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const rippleARef = useRef<Mesh>(null)
  const rippleBRef = useRef<Mesh>(null)

  const { jetGeoms, basinWaterMat, jetMat } = useMemo(() => {
    const geoms: BufferGeometry[] = []
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + Math.PI / 4
      const ca = Math.cos(ang)
      const sa = Math.sin(ang)
      const curve = new CatmullRomCurve3([
        new Vector3(ca * 0.24, 1.66, sa * 0.24),
        new Vector3(ca * 0.44, 1.82, sa * 0.44),
        new Vector3(ca * 0.62, 1.28, sa * 0.62),
        new Vector3(ca * 0.7, 0.42, sa * 0.7),
      ])
      geoms.push(new TubeGeometry(curve, 18, 0.028, 7, false))
    }
    return {
      jetGeoms: geoms,
      basinWaterMat: createMoonlitWaterShaderMaterial('#0b2a3b', '#1b5f7a', '#e0f2fe', 0.88),
      jetMat: createFountainJetShaderMaterial(),
    }
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    basinWaterMat.uniforms.uTime.value = t
    jetMat.uniforms.uTime.value = t

    if (rippleARef.current) {
      const rp = (t * 0.72) % 1
      rippleARef.current.scale.setScalar(0.32 + rp * 0.66)
      const mat = rippleARef.current.material as MeshBasicMaterial
      mat.opacity = (1 - rp) * 0.36
    }
    if (rippleBRef.current) {
      const rp = (t * 0.72 + 0.5) % 1
      rippleBRef.current.scale.setScalar(0.32 + rp * 0.66)
      const mat = rippleBRef.current.material as MeshBasicMaterial
      mat.opacity = (1 - rp) * 0.36
    }
  })

  return (
    <group position={[x, 0, z]} scale={0.88}>
      <FountainBasinStructure />
      <mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]} material={basinWaterMat}>
        <circleGeometry args={[0.92, 24]} />
      </mesh>
      {[
        { ref: rippleARef, y: 0.446, id: 'a' },
        { ref: rippleBRef, y: 0.454, id: 'b' },
      ].map((r) => (
        <mesh key={r.id} ref={r.ref} position={[0, r.y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.68, 0.76, 24]} />
          <meshBasicMaterial
            color="#e0f2fe"
            transparent
            opacity={0.32}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}

      <mesh geometry={assets.fountainPedestalGeom} position={[0, 0.34, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          roughness={0.82}
        />
      </mesh>
      <mesh
        geometry={assets.fountainBowlGeom}
        position={[0, 1.18, 0]}
        scale={[1.05, 1.0, 1.05]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={assets.stoneTex} color="#cbd5e1" roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.44, 0]} rotation={[-Math.PI / 2, 0, 0]} material={basinWaterMat}>
        <circleGeometry args={[0.52, 20]} />
      </mesh>
      <mesh position={[0, 1.56, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.2, 0.4, 12]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3].map((si) => {
        const a = (si * Math.PI) / 2 + Math.PI / 4
        return (
          <group
            key={`fsp-${si}`}
            position={[Math.cos(a) * 0.16, 1.66, Math.sin(a) * 0.16]}
            rotation={[0, -a, 0]}
          >
            <mesh position={[0.06, 0, 0]} rotation={[0, 0, -Math.PI / 2 + 0.2]} castShadow>
              <coneGeometry args={[0.06, 0.18, 8]} />
              <meshStandardMaterial
                map={assets.brassTex}
                color="#4f9486"
                metalness={0.62}
                roughness={0.38}
              />
            </mesh>
            <mesh position={[0.12, -0.01, 0]}>
              <sphereGeometry args={[0.036, 8, 8]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.78} roughness={0.28} />
            </mesh>
          </group>
        )
      })}
      <mesh geometry={assets.urnGeom} position={[0, 1.74, 0]} scale={0.74} castShadow>
        <meshStandardMaterial
          map={assets.brassTex}
          color="#4f9486"
          metalness={0.62}
          roughness={0.38}
        />
      </mesh>
      <mesh position={[0, 2.15, 0]}>
        <coneGeometry args={[0.045, 0.26, 6]} />
        <meshStandardMaterial map={assets.brassTex} metalness={0.82} roughness={0.26} />
      </mesh>
      {jetGeoms.map((geom, i) => {
        const jetDirs = ['n', 'e', 's', 'w']
        return (
          <mesh key={`jet-${jetDirs[i]}`} geometry={geom} material={jetMat} raycast={() => null} />
        )
      })}
    </group>
  )
}

const WEATHER_COUNT = 58
const MIST_COUNT = 12
const _atmoDummy = new Object3D()

const PARTICLE_COLORS: Record<HouseMapDef['biome'], string> = {
  winter: '#f0f9ff',
  autumn: '#fb923c',
  crimson: '#fb7185',
  marsh: '#6ee7b7',
  crypt: '#d8b4fe',
  moonlit: '#bae6fd',
}

const MIST_COLORS: Record<HouseMapDef['biome'], string> = {
  winter: '#93c5fd',
  autumn: '#fdba74',
  crimson: '#fda4af',
  marsh: '#34d399',
  crypt: '#a78bfa',
  moonlit: '#93c5fd',
}

interface WeatherSeed {
  x: number
  y: number
  z: number
  speed: number
  phase: number
  size: number
}

interface MistSeed {
  x: number
  z: number
  scale: number
  speed: number
  phase: number
}

function updateWeatherInstances(
  wMesh: InstancedMesh | null,
  seeds: WeatherSeed[],
  biome: HouseMapDef['biome'],
  t: number,
): void {
  if (!wMesh) {
    return
  }
  const isFalling = biome === 'winter' || biome === 'autumn'
  const isRising = biome === 'crimson' || biome === 'marsh' || biome === 'crypt'
  for (let i = 0; i < seeds.length; i++) {
    const s = seeds[i]
    let x = s.x + Math.sin(t * s.speed + s.phase) * 1.1
    let y = s.y
    const z = s.z + Math.cos(t * s.speed * 0.85 + s.phase) * 1.0

    if (isFalling) {
      const fallSpeed = biome === 'winter' ? 1.45 : 1.75
      y = 9.5 - ((s.y + t * fallSpeed * s.speed) % 9.2)
      x += Math.sin(t * 1.8 + s.phase) * (biome === 'autumn' ? 1.6 : 0.7)
      _atmoDummy.rotation.set(t * 1.6 + s.phase, t * 1.1 + s.phase, t * 2.0)
    } else if (isRising) {
      const riseSpeed = biome === 'crimson' ? 1.4 : 0.95
      y = 0.2 + ((s.y + t * riseSpeed * s.speed) % 7.5)
      _atmoDummy.rotation.set(t + s.phase, t * 0.8, 0)
    } else {
      y = 0.7 + (s.y % 4.4) + Math.sin(t * s.speed * 1.4 + s.phase) * 0.45
      _atmoDummy.rotation.set(0, 0, 0)
    }

    _atmoDummy.position.set(x, y, z)
    const pulse = s.size * (0.72 + Math.sin(t * 2.8 + s.phase) * 0.28)
    if (biome === 'autumn') {
      _atmoDummy.scale.set(pulse * 1.6, pulse * 0.35, pulse * 1.1)
    } else {
      _atmoDummy.scale.setScalar(pulse)
    }
    _atmoDummy.updateMatrix()
    wMesh.setMatrixAt(i, _atmoDummy.matrix)
  }
  wMesh.instanceMatrix.needsUpdate = true
}

function updateMistInstances(mMesh: InstancedMesh | null, mists: MistSeed[], t: number): void {
  if (!mMesh) {
    return
  }
  for (let i = 0; i < mists.length; i++) {
    const m = mists[i]
    _atmoDummy.position.set(
      m.x + Math.sin(t * m.speed + m.phase) * 2.0,
      0.26 + i * 0.02,
      m.z + Math.cos(t * m.speed * 0.7 + m.phase) * 1.4,
    )
    _atmoDummy.rotation.set(-Math.PI / 2, 0, m.phase + t * 0.04)
    _atmoDummy.scale.set(m.scale, m.scale, 1)
    _atmoDummy.updateMatrix()
    mMesh.setMatrixAt(i, _atmoDummy.matrix)
  }
  mMesh.instanceMatrix.needsUpdate = true
}

/** Biome-Reactive Living Weather System + Soft Gaussian-Feathered Outer Perimeter Mist. */
export function DriftingAtmosphere({ biome }: { biome: HouseMapDef['biome'] }) {
  const weatherRef = useRef<InstancedMesh>(null)
  const mistRef = useRef<InstancedMesh>(null)
  const particleColor = PARTICLE_COLORS[biome]
  const mistMat = useMemo(() => createGroundMistShaderMaterial(MIST_COLORS[biome]), [biome])

  const { seeds, mists } = useMemo(() => {
    const rng = mulberry32(909)
    const s = Array.from({ length: WEATHER_COUNT }, () => ({
      x: (rng() - 0.5) * 36,
      y: 0.4 + rng() * 9.0,
      z: (rng() - 0.5) * 26,
      speed: 0.45 + rng() * 0.95,
      phase: rng() * Math.PI * 2,
      size: 0.72 + rng() * 0.58,
    }))
    const m = Array.from({ length: MIST_COUNT }, (_, idx) => {
      const ang = (idx / MIST_COUNT) * Math.PI * 2
      const rad = 18.5 + rng() * 6.5
      return {
        x: Math.cos(ang) * rad * 1.25,
        z: Math.sin(ang) * rad * 0.88,
        scale: 5.5 + rng() * 4.5,
        speed: 0.14 + rng() * 0.18,
        phase: rng() * Math.PI * 2,
      }
    })
    return { seeds: s, mists: m }
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    mistMat.uniforms.uTime.value = t
    updateWeatherInstances(weatherRef.current, seeds, biome, t)
    updateMistInstances(mistRef.current, mists, t)
  })

  return (
    <group>
      <instancedMesh
        ref={weatherRef}
        args={[undefined, undefined, WEATHER_COUNT]}
        frustumCulled={false}
        raycast={() => null}
      >
        <octahedronGeometry args={[0.095, 0]} />
        <meshBasicMaterial color={particleColor} transparent opacity={0.84} />
      </instancedMesh>
      <instancedMesh
        ref={mistRef}
        args={[undefined, undefined, MIST_COUNT]}
        material={mistMat}
        frustumCulled={false}
        raycast={() => null}
      >
        <planeGeometry args={[1, 1]} />
      </instancedMesh>
    </group>
  )
}
