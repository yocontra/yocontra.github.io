import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { BufferGeometry, InstancedMesh, Mesh, MeshBasicMaterial } from 'three'
import { CatmullRomCurve3, DoubleSide, Object3D, TubeGeometry, Vector3 } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { BiomePalette } from '../../config/biomes.ts'
import type { HouseMapDef } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import {
  createFountainJetShaderMaterial,
  createGroundMistShaderMaterial,
  createMoonlitWaterShaderMaterial,
} from '../shaders/ShaderMaterials.tsx'

export function AnimatedWaterZones({
  waterRects,
  palette,
}: {
  waterRects: { c1: number; r1: number; c2: number; r2: number }[]
  palette: BiomePalette
}) {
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
        const [minC, maxC] = [Math.min(rect.c1, rect.c2), Math.max(rect.c1, rect.c2)]
        const [minR, maxR] = [Math.min(rect.r1, rect.r2), Math.max(rect.r1, rect.r2)]
        const [w, d] = [(maxC - minC + 1) * 2.0 + 0.15, (maxR - minR + 1) * 2.0 + 0.15]
        return (
          <group
            key={`wz-${rect.c1}-${rect.r1}-${rect.c2}-${rect.r2}`}
            position={[minC + maxC, 0, minR + maxR]}
          >
            {P.x`
              b ${w + 0.34},0.028,${d + 0.34} | 0,0.014,0 | moss:c=${palette.curbColor},r=.92 | - | 2
              pl ${w},${d} | 0,0.038,0 | moss:c=${palette.waterEmissive},r=.95 | ${-P.HPI},0,0
            `}
            <mesh position={[0, 0.068, 0]} rotation={[-P.HPI, 0, 0]} material={waterMat}>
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
  return (
    <>
      <P.Sh r={1.38} op={0.44} segs={22} />
      {P.x`
        c 1.24,1.32,0.12,8 | 0,0.06,0 | st:r=.9 | - | 2
        c 1.08,1.16,0.26,8 | 0,0.22,0 | stB:b=.06,r=.86 | - | 2
        ${P.rF(
          8,
          (_, ang, c, s) => [
            `b 0.16,0.36,0.2 | ${c * 1.07},0.26,${s * 1.07} | st82:c=#94a3b8 | 0,${-ang},0`,
            `b 0.2,0.06,0.24 | ${c * 1.07},0.47,${s * 1.07} | pl | 0,${-ang},0`,
          ],
          Math.PI / 8,
        )}
        t 0.98,0.11,8,8 | 0,0.4,0 | st82 | ${P.HPI},0,${Math.PI / 8} | 3
        ci 0.92,16 | 0,0.3,0 | moss:c=#163542,r=.94
      `}
    </>
  )
}

export function AnimatedFountain({ x, z }: { x: number; z: number }) {
  const rippleARef = useRef<Mesh>(null)
  const rippleBRef = useRef<Mesh>(null)
  const { jetGeoms, basinWaterMat, jetMat } = useMemo(() => {
    const geoms: BufferGeometry[] = P.rN(
      4,
      (_, _ang, ca, sa) =>
        new TubeGeometry(
          new CatmullRomCurve3([
            new Vector3(ca * 0.24, 1.66, sa * 0.24),
            new Vector3(ca * 0.44, 1.82, sa * 0.44),
            new Vector3(ca * 0.62, 1.28, sa * 0.62),
            new Vector3(ca * 0.7, 0.42, sa * 0.7),
          ]),
          18,
          0.028,
          7,
          false,
        ),
      Math.PI / 4,
    )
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
    for (const [ref, off] of [
      [rippleARef, 0],
      [rippleBRef, 0.5],
    ] as const) {
      if (ref.current) {
        const rp = (t * 0.72 + off) % 1
        ref.current.scale.setScalar(0.32 + rp * 0.66)
        ;(ref.current.material as MeshBasicMaterial).opacity = (1 - rp) * 0.36
      }
    }
  })

  const a = getSharedModelAssets()
  return (
    <group position={[x, 0, z]} scale={0.88}>
      <FountainBasinStructure />
      {[
        [0.42, 0.92, 24],
        [1.44, 0.52, 20],
      ].map(([y, rad, seg]) => (
        <mesh key={y} position={[0, y, 0]} rotation={[-P.HPI, 0, 0]} material={basinWaterMat}>
          <circleGeometry args={[rad, seg]} />
        </mesh>
      ))}
      {(
        [
          [rippleARef, 0.446, 'a'],
          [rippleBRef, 0.454, 'b'],
        ] as const
      ).map(([ref, y, id]) => (
        <mesh key={id} ref={ref} position={[0, y, 0]} rotation={[-P.HPI, 0, 0]}>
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
      {P.x`
        g ${a.fountainPedestalGeom} | 0,0.34,0 | stB:r=.82 | - | 3
        g ${a.fountainBowlGeom} | 0,1.18,0 | st:c=#cbd5e1,r=.78 | - | 3 | 1.05,1,1.05
        g ${a.urnGeom} | 0,1.74,0 | br:c=#4f9486,m=.62,r=.38 | - | 1 | 0.74
        c 0.13,0.2,0.4,12 | 0,1.56,0 | st:r=.8 | - | 1
        ${P.rF(
          4,
          (_, ang, c, s) => [
            `n 0.06,0.18,8 | ${c * 0.22},1.66,${s * 0.22} | br:c=#4f9486,m=.62,r=.38 | 0,${-ang},${-P.HPI + 0.2} | 1`,
            `s 0.036,8,8 | ${c * 0.28},1.65,${s * 0.28} | br:r=.28,m=.78`,
          ],
          Math.PI / 4,
        )}
        n 0.045,0.26,6 | 0,2.15,0 | br:r=.26,m=.82
      `}
      {(['n', 'e', 's', 'w'] as const).map((dir, i) => (
        <mesh key={`jet-${dir}`} geometry={jetGeoms[i]} material={jetMat} raycast={() => null} />
      ))}
    </group>
  )
}

const WEATHER_COUNT = 58
const MIST_COUNT = 12
const _atmoDummy = new Object3D()
const palPick = (s: string) =>
  Object.fromEntries(s.split(',').map((p) => p.split(':'))) as Record<HouseMapDef['biome'], string>
const PARTICLE_COLORS = palPick(
  'winter:#f0f9ff,autumn:#fb923c,crimson:#fb7185,marsh:#6ee7b7,crypt:#d8b4fe,moonlit:#bae6fd',
)
const MIST_COLORS = palPick(
  'winter:#93c5fd,autumn:#fdba74,crimson:#fda4af,marsh:#34d399,crypt:#a78bfa,moonlit:#93c5fd',
)

interface WeatherSeed {
  x: number
  y: number
  z: number
  speed: number
  phase: number
  size: number
}

const setAtmoMatrix = (mesh: InstancedMesh, i: number, m: readonly number[]) => {
  _atmoDummy.position.set(m[0], m[1], m[2])
  _atmoDummy.rotation.set(m[3], m[4], m[5])
  _atmoDummy.scale.set(m[6], m[7], m[8])
  _atmoDummy.updateMatrix()
  mesh.setMatrixAt(i, _atmoDummy.matrix)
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
  const [isFalling, isRising] = [
    biome === 'winter' || biome === 'autumn',
    biome === 'crimson' || biome === 'marsh' || biome === 'crypt',
  ]
  for (let i = 0; i < seeds.length; i++) {
    const s = seeds[i]
    let [x, y, rx, ry, rz] = [s.x + Math.sin(t * s.speed + s.phase) * 1.1, s.y, 0, 0, 0]
    const z = s.z + Math.cos(t * s.speed * 0.85 + s.phase) * 1.0
    if (isFalling) {
      y = 9.5 - ((s.y + t * (biome === 'winter' ? 1.45 : 1.75) * s.speed) % 9.2)
      x += Math.sin(t * 1.8 + s.phase) * (biome === 'autumn' ? 1.6 : 0.7)
      ;[rx, ry, rz] = [t * 1.6 + s.phase, t * 1.1 + s.phase, t * 2.0]
    } else if (isRising) {
      y = 0.2 + ((s.y + t * (biome === 'crimson' ? 1.4 : 0.95) * s.speed) % 7.5)
      ;[rx, ry] = [t + s.phase, t * 0.8]
    } else {
      y = 0.7 + (s.y % 4.4) + Math.sin(t * s.speed * 1.4 + s.phase) * 0.45
    }
    const pulse = s.size * (0.72 + Math.sin(t * 2.8 + s.phase) * 0.28)
    const [sx, sy, sz] =
      biome === 'autumn' ? [pulse * 1.6, pulse * 0.35, pulse * 1.1] : [pulse, pulse, pulse]
    setAtmoMatrix(wMesh, i, [x, y, z, rx, ry, rz, sx, sy, sz])
  }
  wMesh.instanceMatrix.needsUpdate = true
}

export function DriftingAtmosphere({ biome }: { biome: HouseMapDef['biome'] }) {
  const weatherRef = useRef<InstancedMesh>(null)
  const mistRef = useRef<InstancedMesh>(null)
  const mistMat = useMemo(() => createGroundMistShaderMaterial(MIST_COLORS[biome]), [biome])
  const { seeds, mists } = useMemo(() => {
    const rng = mulberry32(909)
    return {
      seeds: Array.from({ length: WEATHER_COUNT }, () => ({
        x: (rng() - 0.5) * 36,
        y: 0.4 + rng() * 9.0,
        z: (rng() - 0.5) * 26,
        speed: 0.45 + rng() * 0.95,
        phase: rng() * Math.PI * 2,
        size: 0.72 + rng() * 0.58,
      })),
      mists: Array.from({ length: MIST_COUNT }, (_, idx) => {
        const [ang, rad] = [(idx / MIST_COUNT) * Math.PI * 2, 18.5 + rng() * 6.5]
        return {
          x: Math.cos(ang) * rad * 1.25,
          z: Math.sin(ang) * rad * 0.88,
          scale: 5.5 + rng() * 4.5,
          speed: 0.14 + rng() * 0.18,
          phase: rng() * Math.PI * 2,
        }
      }),
    }
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    mistMat.uniforms.uTime.value = t
    updateWeatherInstances(weatherRef.current, seeds, biome, t)
    const mMesh = mistRef.current
    if (mMesh) {
      for (let i = 0; i < mists.length; i++) {
        const m = mists[i]
        setAtmoMatrix(mMesh, i, [
          m.x + Math.sin(t * m.speed + m.phase) * 2.0,
          0.26 + i * 0.02,
          m.z + Math.cos(t * m.speed * 0.7 + m.phase) * 1.4,
          -P.HPI,
          0,
          m.phase + t * 0.04,
          m.scale,
          m.scale,
          1,
        ])
      }
      mMesh.instanceMatrix.needsUpdate = true
    }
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
        <meshBasicMaterial color={PARTICLE_COLORS[biome]} transparent opacity={0.84} />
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
