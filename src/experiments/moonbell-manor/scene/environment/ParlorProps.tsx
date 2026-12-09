import { useFrame } from '@react-three/fiber'
import React, { useEffect, useMemo, useRef } from 'react'
import {
  type BufferGeometry,
  type CanvasTexture,
  type Group,
  type InstancedMesh,
  Object3D,
} from 'three'
import { createRosebudGeometry } from '../geometries/primitives.ts'
import { createMoonbeamShaderMaterial } from '../shaders.ts'
import { enhanceCanvasTexture, makeCanvas } from '../textures/canvasUtils.ts'

const _rainDummy = new Object3D()

/** Soft moonlit gothic window-mullion reflection cast onto the floorboards below each window. */
function createWindowReflectionTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256)
    const rad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122)
    rad.addColorStop(0, 'rgba(130, 172, 245, 0.28)')
    rad.addColorStop(0.7, 'rgba(110, 150, 225, 0.14)')
    rad.addColorStop(1, 'rgba(90, 130, 200, 0)')
    ctx.fillStyle = rad
    ctx.fillRect(28, 28, 200, 200)
    ctx.clearRect(120, 20, 16, 216)
    ctx.clearRect(20, 118, 216, 16)
  }
  return enhanceCanvasTexture(canvas, true)
}

const _tableNumberTexCache: Partial<Record<string, CanvasTexture>> = {}

/** Painted antique brass table-number placard texture ('I', 'II', 'III', 'IV'), cached across shifts. */
export function createTableNumberTexture(numeral: string): CanvasTexture {
  const cached = _tableNumberTexCache[numeral]
  if (cached) {
    return cached
  }
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#241826'
    ctx.fillRect(0, 0, 128, 128)
    ctx.strokeStyle = '#d97706'
    ctx.lineWidth = 8
    ctx.strokeRect(8, 8, 112, 112)
    ctx.fillStyle = '#fde68a'
    ctx.font = 'bold 62px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(numeral, 64, 68)
  }
  const tex = enhanceCanvasTexture(canvas, true)
  _tableNumberTexCache[numeral] = tex
  return tex
}

let _sharedRosebudGeo: BufferGeometry | null = null
function getSharedRosebudGeo() {
  if (!_sharedRosebudGeo) {
    _sharedRosebudGeo = createRosebudGeometry()
  }
  return _sharedRosebudGeo
}

const TAROT_CARDS: readonly {
  id: string
  rot: number
  x: number
  y: number
  z: number
  center: boolean
}[] = [
  { id: 'left', rot: -0.25, x: 0, y: 0, z: 0, center: false },
  { id: 'mid', rot: 0.05, x: 0.05, y: 0.004, z: 0.03, center: true },
  { id: 'right', rot: 0.35, x: 0.1, y: 0.008, z: 0.06, center: false },
]

/** Tiny antique brass table-number stand ('I'..'IV') + bespoke micro-storytelling props on each parlor table! */
const TABLE_NUMERALS = ['I', 'II', 'III', 'IV'] as const

function ParlorTableMicroPropsInner({ tableId }: { tableId: number }) {
  const tex = useMemo(() => createTableNumberTexture(TABLE_NUMERALS[tableId % 4]), [tableId])
  const roseGeo = getSharedRosebudGeo()

  return (
    <group>
      <group position={[0.42, 0.925, -0.26]} rotation={[0, -0.55, 0]}>
        <mesh position={[0, 0.015, 0]}>
          <cylinderGeometry args={[0.06, 0.075, 0.03, 12]} />
          <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.075, 0]}>
          <cylinderGeometry args={[0.012, 0.015, 0.1, 8]} />
          <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.155, 0]}>
          <boxGeometry args={[0.16, 0.14, 0.022]} />
          <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.155, 0.013]}>
          <planeGeometry args={[0.135, 0.115]} />
          <meshStandardMaterial map={tex} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.155, -0.013]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.135, 0.115]} />
          <meshStandardMaterial map={tex} roughness={0.45} />
        </mesh>
      </group>

      {tableId === 0 && (
        <group position={[-0.4, 0.93, -0.28]}>
          <mesh rotation={[0, 0.4, 0]}>
            <boxGeometry args={[0.2, 0.018, 0.14]} />
            <meshStandardMaterial color="#c4b8a6" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.016, 0]} rotation={[0, 0.4, Math.PI / 2]}>
            <torusGeometry args={[0.026, 0.008, 6, 12]} />
            <meshStandardMaterial color="#d97706" metalness={0.86} />
          </mesh>
          <mesh position={[0.24, 0.004, 0.18]} rotation={[0, -0.2, 0]}>
            <boxGeometry args={[0.16, 0.008, 0.22]} />
            <meshStandardMaterial color="#3b1d2e" roughness={0.75} />
          </mesh>
        </group>
      )}

      {tableId === 1 && (
        <group position={[-0.38, 0.93, -0.26]}>
          {TAROT_CARDS.map((card) => (
            <mesh key={card.id} position={[card.x, card.y, card.z]} rotation={[0, card.rot, 0]}>
              <boxGeometry args={[0.09, 0.006, 0.14]} />
              <meshStandardMaterial color={card.center ? '#581c87' : '#d4c7b0'} roughness={0.72} />
            </mesh>
          ))}
          <group position={[0.22, 0.09, -0.1]}>
            <mesh>
              <cylinderGeometry args={[0.032, 0.048, 0.16, 10]} />
              <meshPhysicalMaterial
                color="#93c5fd"
                transparent
                opacity={0.55}
                roughness={0.14}
                clearcoat={0.9}
              />
            </mesh>
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.12, 6]} />
              <meshStandardMaterial color="#15803d" roughness={0.8} />
            </mesh>
            <mesh geometry={roseGeo} position={[0, 0.145, 0]}>
              <meshPhysicalMaterial
                color="#be123c"
                roughness={0.52}
                sheen={0.55}
                sheenColor="#fda4af"
              />
            </mesh>
          </group>
        </group>
      )}

      {tableId === 2 && (
        <group position={[-0.38, 0.93, -0.26]}>
          <mesh rotation={[0, 0.3, Math.PI / 2]} position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.024, 0.024, 0.24, 8]} />
            <meshStandardMaterial color="#cbbd9e" roughness={0.86} />
          </mesh>
          <mesh position={[0.14, 0.028, 0.12]} rotation={[0, -0.45, Math.PI / 2]}>
            <cylinderGeometry args={[0.024, 0.034, 0.22, 10]} />
            <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
          </mesh>
        </group>
      )}

      {tableId === 3 && (
        <group position={[-0.38, 0.93, -0.26]}>
          <mesh position={[0, 0.02, 0]} rotation={[0, 0.22, 0]}>
            <boxGeometry args={[0.2, 0.036, 0.15]} />
            <meshStandardMaterial color="#312e81" roughness={0.72} />
          </mesh>
          <mesh position={[0.01, 0.052, 0]} rotation={[0, -0.15, 0]}>
            <boxGeometry args={[0.17, 0.028, 0.13]} />
            <meshStandardMaterial color="#7f1d1d" roughness={0.72} />
          </mesh>
          <mesh position={[0.22, 0.012, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.05, 0.01, 6, 14]} />
            <meshStandardMaterial color="#d97706" metalness={0.88} />
          </mesh>
        </group>
      )}
    </group>
  )
}

/** Tiny antique brass table-number stand ('I'..'IV') + bespoke micro-storytelling props on each parlor table! */
export const ParlorTableMicroProps = React.memo(ParlorTableMicroPropsInner)
export function WindowRainStreaks() {
  const meshRef = useRef<InstancedMesh>(null)
  const drops = useMemo(() => {
    const arr: {
      winX: number
      ox: number
      phase: number
      speed: number
      len: number
    }[] = []
    const windows = [-4.6, 4.6]
    for (let wi = 0; wi < windows.length; wi++) {
      const winX = windows[wi]
      for (let i = 0; i < 16; i++) {
        arr.push({
          winX,
          ox: -0.92 + ((i * 37 + wi * 13) % 184) / 100,
          phase: (i * 0.27 + wi * 0.41) % 1,
          speed: 0.24 + (i % 5) * 0.06,
          len: 0.14 + (i % 3) * 0.06,
        })
      }
    }
    return arr
  }, [])

  useFrame(({ clock }) => {
    const mesh = meshRef.current
    if (!mesh) {
      return
    }
    const t = clock.getElapsedTime()
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i]
      const u = (t * d.speed + d.phase) % 1
      const y = 3.6 - u * 1.9
      _rainDummy.position.set(d.winX + d.ox, y, -7.4)
      _rainDummy.scale.set(0.014, d.len * Math.sin(u * Math.PI), 0.014)
      _rainDummy.updateMatrix()
      mesh.setMatrixAt(i, _rainDummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, drops.length]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="#bfdbfe" transparent opacity={0.42} depthWrite={false} />
    </instancedMesh>
  )
}

/** Animated GLSL volumetric moonbeam shafts, stained-glass rose god-ray & mullion reflections. */
export function FeatheredWindowMoonlight() {
  const { moonMat, roseMat, reflTex } = useMemo(
    () => ({
      moonMat: createMoonbeamShaderMaterial('#8eb8ff', 0.26),
      roseMat: createMoonbeamShaderMaterial('#c490ff', 0.2),
      reflTex: createWindowReflectionTexture(),
    }),
    [],
  )

  useEffect(
    () => () => {
      moonMat.dispose()
      roseMat.dispose()
      reflTex.dispose()
    },
    [moonMat, roseMat, reflTex],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    moonMat.uniforms.uTime.value = t
    roseMat.uniforms.uTime.value = t * 0.85 + 2.1
  })

  return (
    <group>
      {[-4.6, 4.6].map((wx) => (
        <group key={wx}>
          <mesh position={[wx, 1.78, -5.55]} rotation={[0.56, 0, 0]} material={moonMat}>
            <planeGeometry args={[2.65, 4.55]} />
          </mesh>
          <mesh position={[wx, 0.024, -5.85]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
            <planeGeometry args={[2.35, 2.5]} />
            <meshBasicMaterial map={reflTex} transparent opacity={0.75} depthWrite={false} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.38, -5.15]} rotation={[0.64, 0, 0]} material={roseMat}>
        <planeGeometry args={[2.0, 4.2]} />
      </mesh>
    </group>
  )
}

/** Cozy Perched Manor Owl resting atop the left window cornice, blinking & tilting its head! */
export function PerchedManorOwl() {
  const headRef = useRef<Group>(null)
  const eyesRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.65) * 0.42
      headRef.current.rotation.z = Math.sin(t * 1.1) * 0.12
    }
    if (eyesRef.current) {
      const blinkCycle = t % 4.6
      eyesRef.current.scale.y = blinkCycle > 4.42 ? 0.12 : 1.0
    }
  })

  return (
    <group position={[-5.45, 3.84, -7.28]} rotation={[0, 0.35, 0]}>
      <mesh position={[0, 0.18, 0]} castShadow>
        <capsuleGeometry args={[0.14, 0.16, 8, 16]} />
        <meshStandardMaterial color="#574a42" roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.16, 0.08]} scale={[0.92, 1.08, 0.85]}>
        <sphereGeometry args={[0.115, 14, 12]} />
        <meshStandardMaterial color="#968779" roughness={0.88} />
      </mesh>
      {([-0.125, 0.125] as const).map((wx) => (
        <mesh
          key={wx}
          position={[wx, 0.17, -0.01]}
          rotation={[0.18, 0, wx < 0 ? 0.18 : -0.18]}
          scale={[0.48, 1.18, 0.78]}
          castShadow
        >
          <sphereGeometry args={[0.12, 12, 10]} />
          <meshStandardMaterial color="#423731" roughness={0.86} />
        </mesh>
      ))}
      <mesh position={[0, 0.05, -0.14]} rotation={[-0.45, 0, 0]}>
        <coneGeometry args={[0.08, 0.2, 8]} />
        <meshStandardMaterial color="#3c322d" roughness={0.88} />
      </mesh>
      {[-0.055, 0.055].map((tx) => (
        <mesh key={tx} position={[tx, 0.015, 0.065]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.016, 0.04, 4, 6]} />
          <meshStandardMaterial color="#a16207" roughness={0.58} />
        </mesh>
      ))}
      <group ref={headRef} position={[0, 0.38, 0.02]}>
        <mesh castShadow>
          <sphereGeometry args={[0.135, 16, 14]} />
          <meshStandardMaterial color="#4a3f38" roughness={0.86} />
        </mesh>
        {([-0.085, 0.085] as const).map((ex) => (
          <mesh key={ex} position={[ex, 0.12, 0]} rotation={[0, 0, ex < 0 ? 0.35 : -0.35]}>
            <coneGeometry args={[0.04, 0.105, 8]} />
            <meshStandardMaterial color="#3c322d" roughness={0.88} />
          </mesh>
        ))}
        <group ref={eyesRef}>
          {[-0.052, 0.052].map((ex) => (
            <group key={ex} position={[ex, 0.015, 0.118]}>
              <mesh>
                <torusGeometry args={[0.034, 0.01, 6, 14]} />
                <meshStandardMaterial color="#8f8174" roughness={0.88} />
              </mesh>
              <mesh position={[0, 0, 0.008]}>
                <sphereGeometry args={[0.026, 10, 10]} />
                <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.6} />
              </mesh>
            </group>
          ))}
        </group>
        <mesh position={[0, -0.025, 0.14]} rotation={[Math.PI / 2 + 0.15, 0, 0]}>
          <coneGeometry args={[0.025, 0.062, 8]} />
          <meshStandardMaterial color="#b45309" roughness={0.5} />
        </mesh>
      </group>
    </group>
  )
}
