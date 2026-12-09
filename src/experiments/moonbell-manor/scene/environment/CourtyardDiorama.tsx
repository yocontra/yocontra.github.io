import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { type CanvasTexture, type InstancedMesh, Object3D, RepeatWrapping } from 'three'
import {
  createBatSilhouetteGeometry,
  createRibbedPumpkinGeometry,
  createTaperedTube,
} from '../geometries/primitives.ts'
import { enhanceCanvasTexture } from '../textures/canvasUtils.ts'

const _batDummy = new Object3D()
const _fireflyDummy = new Object3D()

/** Procedural wet moonlit cobblestone texture for the exterior manor courtyard terrace. */
function createCourtyardCobbleTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#0e0c18'
    ctx.fillRect(0, 0, 512, 512)
    const rows = 10
    const rh = 512 / rows
    const tones = ['#232034', '#1d1b2c', '#2a263d', '#191726', '#262336']
    for (let r = 0; r < rows; r++) {
      const cols = 8
      const cw = 512 / cols
      const offset = (r % 2) * (cw * 0.5)
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset + 3
        const y = r * rh + 3
        const w = cw - 6
        const h = rh - 6
        ctx.fillStyle = tones[(r * 5 + c * 3 + 12) % tones.length]
        ctx.beginPath()
        ctx.roundRect(x, y, w, h, 8)
        ctx.fill()
        ctx.fillStyle = 'rgba(130, 160, 220, 0.08)'
        ctx.fillRect(x + 4, y + 2, w - 8, 4)
      }
    }
    ctx.fillStyle = 'rgba(20, 95, 82, 0.14)'
    for (let i = 0; i < 40; i++) {
      ctx.beginPath()
      ctx.arc((i * 89) % 512, (i * 137) % 512, 10 + (i % 12), 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(6, 6)
  return tex
}

const AUTUMN_TREES: readonly [number, number, number][] = [
  [-11.55, -3.5, 0.4],
  [11.55, -3.5, -2.5],
  [-11.45, 4.8, 1.2],
  [11.45, 4.8, -1.4],
]

const TREE_CANOPIES: readonly [number, number, number, number, string][] = [
  [0.62, 4.2, 0.42, 1.12, '#7c2d12'],
  [-0.45, 3.85, -0.32, 0.96, '#6b1d36'],
  [0.12, 4.72, -0.1, 0.9, '#9a3412'],
  [-0.1, 3.45, 0.55, 0.72, '#5e1a36'],
]

const PUMPKINS: readonly [number, number, number, number, number][] = [
  [-2.28, -0.22, 8.2, 0.24, 0.25],
  [-2.52, -0.29, 8.82, 0.16, -0.4],
  [2.28, -0.22, 8.2, 0.22, -0.3],
  [2.54, -0.3, 8.78, 0.15, 0.35],
]

const HORIZON_HILLS: readonly { hx: number; hz: number }[] = [
  { hx: -12, hz: 0 },
  { hx: -3, hz: -2 },
  { hx: 7, hz: 0 },
  { hx: 15, hz: -2 },
]

function updateCourtyardBats(bats: InstancedMesh | null, t: number): void {
  if (!bats) {
    return
  }
  for (let i = 0; i < 6; i++) {
    const a = t * (0.45 + i * 0.06) + i * 1.1
    _batDummy.position.set(
      Math.sin(a) * (6.5 + (i % 3) * 2.2),
      4.4 + Math.cos(a * 1.6 + i) * 0.75,
      -11.2 - (i % 3) * 1.2,
    )
    _batDummy.rotation.set(-0.35, Math.cos(a) > 0 ? 0.25 : -0.25, Math.sin(t * 14 + i * 2) * 0.32)
    _batDummy.scale.set(0.36, 0.26, 0.36)
    _batDummy.updateMatrix()
    bats.setMatrixAt(i, _batDummy.matrix)
  }
  bats.instanceMatrix.needsUpdate = true
}

function updateCourtyardFireflies(fireflies: InstancedMesh | null, t: number): void {
  if (!fireflies) {
    return
  }
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1
    const baseX = i < 10 ? side * 2.85 : side * 10.2
    const baseZ = i < 10 ? 8.45 : -1.5 + (i % 5) * 1.8
    const ph = t * (1.2 + (i % 4) * 0.25) + i * 1.3
    _fireflyDummy.position.set(
      baseX + Math.sin(ph) * 0.95,
      1.4 + Math.cos(ph * 1.3) * 0.65,
      baseZ + Math.cos(ph * 0.8) * 0.95,
    )
    const s = 0.036 + Math.sin(t * 4 + i) * 0.018
    _fireflyDummy.scale.setScalar(s)
    _fireflyDummy.updateMatrix()
    fireflies.setMatrixAt(i, _fireflyDummy.matrix)
  }
  fireflies.instanceMatrix.needsUpdate = true
}

/** 4. Expansive Exterior Haunted Manor Diorama: Cobblestone Courtyard, Twisted Autumn Trees, Pumpkins, Bats & Distant Horizon Hills. */
export function ExpansiveExteriorDiorama({
  mossStoneTex,
  mossStoneBump,
}: {
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
}) {
  const cobbleTex = useMemo(() => createCourtyardCobbleTexture(), [])
  const batsRef = useRef<InstancedMesh>(null)
  const firefliesRef = useRef<InstancedMesh>(null)

  const { branchGeo, pumpkinGeo, pumpkinStemGeo, batGeo } = useMemo(() => {
    const branch = createTaperedTube({
      points: [
        [0, 0, 0],
        [0.12, 1.2, 0.1],
        [-0.08, 2.5, -0.08],
        [0.35, 3.5, 0.25],
        [0.75, 4.1, 0.45],
      ],
      radiusStart: 0.34,
      radiusEnd: 0.05,
      tubularSegments: 10,
      radialSegments: 9,
    })
    const pumpkin = createRibbedPumpkinGeometry()
    const stem = createTaperedTube({
      points: [
        [0, 0.62, 0],
        [0.06, 0.92, 0.04],
        [0.18, 1.12, -0.04],
        [0.24, 1.18, -0.1],
      ],
      radiusStart: 0.16,
      radiusEnd: 0.06,
      tubularSegments: 6,
      radialSegments: 6,
    })
    const bat = createBatSilhouetteGeometry()
    return {
      branchGeo: branch,
      pumpkinGeo: pumpkin,
      pumpkinStemGeo: stem,
      batGeo: bat,
    }
  }, [])

  useEffect(
    () => () => {
      cobbleTex.dispose()
      branchGeo.dispose()
      pumpkinGeo.dispose()
      pumpkinStemGeo.dispose()
      batGeo.dispose()
    },
    [cobbleTex, branchGeo, pumpkinGeo, pumpkinStemGeo, batGeo],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    updateCourtyardBats(batsRef.current, t)
    updateCourtyardFireflies(firefliesRef.current, t)
  })

  return (
    <group>
      <mesh position={[0, -0.404, 0.8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[32, 26]} />
        <meshStandardMaterial map={cobbleTex} roughness={0.62} metalness={0.14} />
      </mesh>

      {([-10.4, 10.4] as const).map((wx) => (
        <group key={wx} position={[wx, -0.1, 0.8]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.55, 0.68, 18.5]} />
            <meshStandardMaterial
              map={mossStoneTex}
              bumpMap={mossStoneBump}
              bumpScale={0.05}
              roughness={0.88}
            />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <boxGeometry args={[0.68, 0.1, 18.7]} />
            <meshStandardMaterial map={mossStoneTex} color="#b4b2c8" roughness={0.82} />
          </mesh>
          {[-8.8, 0, 8.8].map((pz) => (
            <group key={pz} position={[0, 0.42, pz]}>
              <mesh position={[0, 0.18, 0]} castShadow>
                <cylinderGeometry args={[0.32, 0.38, 0.36, 8]} />
                <meshStandardMaterial map={mossStoneTex} roughness={0.84} />
              </mesh>
              <mesh position={[0, 0.46, 0]}>
                <sphereGeometry args={[0.18, 10, 8]} />
                <meshStandardMaterial map={mossStoneTex} color="#c4c2d8" roughness={0.76} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {AUTUMN_TREES.map(([tx, tz, yaw]) => (
        <group key={`tree-${tx}-${tz}`} position={[tx, -0.45, tz]} rotation={[0, yaw, 0]}>
          <mesh geometry={branchGeo} castShadow>
            <meshStandardMaterial color="#2e1d1a" roughness={0.9} />
          </mesh>
          <mesh
            geometry={branchGeo}
            scale={[0.74, 0.82, 0.74]}
            rotation={[0, 2.15, 0.12]}
            castShadow
          >
            <meshStandardMaterial color="#2e1d1a" roughness={0.9} />
          </mesh>
          <mesh
            geometry={branchGeo}
            scale={[0.62, 0.7, 0.62]}
            rotation={[0.08, 4.25, -0.1]}
            castShadow
          >
            <meshStandardMaterial color="#2b1b18" roughness={0.9} />
          </mesh>
          {TREE_CANOPIES.map(([cx, cy, cz, r, col]) => (
            <mesh
              key={`canopy-${cx}-${cy}`}
              position={[cx, cy, cz]}
              scale={[1.08, 0.86, 1.05]}
              castShadow
            >
              <icosahedronGeometry args={[r, 2]} />
              <meshStandardMaterial color={col} roughness={0.86} />
            </mesh>
          ))}
        </group>
      ))}

      {PUMPKINS.map(([px, py, pz, r, rotY]) => (
        <group
          key={`pumpkin-${px}-${pz}`}
          position={[px, py, pz]}
          rotation={[0, rotY, 0]}
          scale={r}
        >
          <mesh geometry={pumpkinGeo} castShadow>
            <meshStandardMaterial
              color="#c2410c"
              emissive="#ea580c"
              emissiveIntensity={0.34}
              roughness={0.56}
            />
          </mesh>
          <mesh geometry={pumpkinStemGeo}>
            <meshStandardMaterial color="#3f6212" roughness={0.86} />
          </mesh>
          {[-0.36, 0.36].map((ex) => (
            <mesh key={ex} position={[ex, 0.16, 0.94]} rotation={[0, 0, ex < 0 ? 0.2 : -0.2]}>
              <coneGeometry args={[0.14, 0.22, 3]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.75} />
            </mesh>
          ))}
        </group>
      ))}

      <group position={[0, -0.4, -19.5]}>
        {HORIZON_HILLS.map(({ hx, hz }) => (
          <mesh key={`hill-${hx}`} position={[hx, 0.4, hz]} scale={[1.8, 0.65, 1]}>
            <sphereGeometry args={[4.8, 16, 12]} />
            <meshStandardMaterial color="#100d20" roughness={0.98} />
          </mesh>
        ))}
        <group position={[8.2, 2.2, -2.5]}>
          <mesh>
            <cylinderGeometry args={[0.9, 1.1, 4.5, 8]} />
            <meshStandardMaterial color="#0e0b1c" roughness={0.98} />
          </mesh>
          <mesh position={[0, 3.6, 0]}>
            <coneGeometry args={[1.15, 2.8, 8]} />
            <meshStandardMaterial color="#0e0b1c" roughness={0.98} />
          </mesh>
          <mesh position={[0, 1.2, 0.92]}>
            <planeGeometry args={[0.24, 0.44]} />
            <meshBasicMaterial color="#d97706" />
          </mesh>
        </group>
      </group>

      <instancedMesh ref={batsRef} args={[batGeo, undefined, 6]} frustumCulled={false}>
        <meshStandardMaterial color="#18122b" roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={firefliesRef} args={[undefined, undefined, 18]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#fde68a" />
      </instancedMesh>
    </group>
  )
}
