import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { THEME } from './constants'
import {
  createArcaneSigilShaderMaterial,
  createEctoplasmShaderMaterial,
  createRiftVortexShaderMaterial,
} from './HauntedShaders'
import { createSculptedFlameGeometry, createSculptedLathe } from './SculptedGeometries'
import type {
  BonusShardMote,
  EctoplasmSpill,
  ServedCupEffect,
  SpectralRiftEffect,
  TeaType,
  WorldPopup,
} from './types'

/** Bubbling custom-GLSL bioluminescent Ectoplasm puddle (slows walking; Dash, Act/Cleanse, or Bell cleanses!). */
export function EctoplasmSpillMesh({
  spill,
  targeted = false,
}: {
  spill: EctoplasmSpill
  targeted?: boolean
  key?: React.Key
}) {
  const groupRef = useRef<THREE.Group>(null)
  const bubbleARef = useRef<THREE.Mesh>(null)
  const bubbleBRef = useRef<THREE.Mesh>(null)
  const ectoMat = useMemo(() => createEctoplasmShaderMaterial(spill.id * 1.73), [spill.id])

  useEffect(() => {
    return () => ectoMat.dispose()
  }, [ectoMat])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() + spill.id * 1.3
    ectoMat.uniforms.uTime.value = clock.getElapsedTime()
    ectoMat.uniforms.uTargeted.value = targeted ? 1.0 : 0.0
    if (groupRef.current) {
      const grow = Math.min(1, spill.age * 3.8)
      const pulse = 1 + Math.sin(t * 3.2) * 0.04
      groupRef.current.scale.set(grow * pulse, 1, grow * (2 - pulse))
    }
    if (bubbleARef.current) {
      const pA = (t * 0.85) % 1
      bubbleARef.current.position.y = 0.05 + pA * 0.24
      bubbleARef.current.scale.setScalar(Math.sin(pA * Math.PI) * 0.125)
    }
    if (bubbleBRef.current) {
      const pB = (t * 0.72 + 0.5) % 1
      bubbleBRef.current.position.y = 0.05 + pB * 0.22
      bubbleBRef.current.scale.setScalar(Math.sin(pB * Math.PI) * 0.1)
    }
  })

  const poolSize = spill.radius * 2.55

  return (
    <group ref={groupRef} position={[spill.x, 0.052, spill.z]}>
      {/* Animated custom GLSL domain-warped caustic Ectoplasm puddle */}
      <mesh rotation={[-Math.PI / 2, 0, spill.id * 1.1]} renderOrder={4} material={ectoMat}>
        <planeGeometry args={[poolSize, poolSize]} />
      </mesh>
      {/* Rising spectral bubbles */}
      <mesh ref={bubbleARef} position={[-0.22, 0.08, 0.14]}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshStandardMaterial
          color="#a7f3d0"
          emissive="#34d399"
          emissiveIntensity={1.1}
          transparent
          opacity={0.85}
        />
      </mesh>
      <mesh ref={bubbleBRef} position={[0.26, 0.08, -0.18]}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshStandardMaterial
          color="#a7f3d0"
          emissive="#34d399"
          emissiveIntensity={1.1}
          transparent
          opacity={0.85}
        />
      </mesh>
    </group>
  )
}

interface SharedOfferingGeos {
  jarGeo: THREE.BufferGeometry
  flameGeo: THREE.BufferGeometry
  flaskGeo: THREE.BufferGeometry
  censerGeo: THREE.BufferGeometry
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
export const SpiritOfferingModel = React.memo(function SpiritOfferingModel({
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
})

/** Collectible Starfall Dew Moon-Crystal Mote spawned during mid-shift Surge Events! */
export function BonusShardMoteMesh({ mote }: { mote: BonusShardMote; key?: React.Key }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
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
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

/**
 * Dramatic 3D Spectral Rift Portal / Doorway Vortex / Ascension Beam!
 * Tears open cleanly, swirls with counter-rotating arcane rings & shards, and snaps shut.
 */
export function SpectralRiftPortalMesh({ rift }: { rift: SpectralRiftEffect; key?: React.Key }) {
  const rootRef = useRef<THREE.Group>(null)
  const ringARef = useRef<THREE.Mesh>(null)
  const ringBRef = useRef<THREE.Mesh>(null)
  const shardsRef = useRef<THREE.Group>(null)
  const vortexMat = useMemo(() => createRiftVortexShaderMaterial(rift.color), [rift.color])

  useEffect(() => {
    return () => vortexMat.dispose()
  }, [vortexMat])

  useFrame(({ clock }) => {
    const g = rootRef.current
    if (!g) return
    const t = clock.getElapsedTime()
    vortexMat.uniforms.uTime.value = t
    const u = Math.min(1, Math.max(0, rift.age / Math.max(0.1, rift.duration)))
    // Snappy open (0 -> 0.22), hold (0.22 -> 0.72), crisp snap-shut (0.72 -> 1.0)
    const open =
      u < 0.22
        ? 1 - Math.pow(1 - u / 0.22, 3)
        : u > 0.72
          ? Math.max(0, 1 - Math.pow((u - 0.72) / 0.28, 2))
          : 1

    if (rift.kind === 'rift') {
      // Vertical elliptical dimensional tear that slices open tall & narrow, then widens
      const sx = open * (0.68 + Math.sin(t * 9) * 0.04)
      const sy = Math.min(1, open * 1.35)
      g.scale.set(sx, sy, sx)
    } else if (rift.kind === 'ascend') {
      const rise = u * 1.6
      g.position.set(rift.x, rift.y + rise * 0.4, rift.z)
      g.scale.set(open, 0.4 + open * 1.2, open)
    } else {
      g.scale.set(open, 1, open)
    }

    if (ringARef.current) {
      ringARef.current.rotation.z = t * 3.2
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.z = -t * 2.4
      if (rift.kind === 'ascend') {
        ringBRef.current.position.y = 0.25 + u * 2.1
      }
    }
    if (shardsRef.current) {
      shardsRef.current.rotation.z = t * 2.1
    }
  })

  if (rift.kind === 'rift') {
    return (
      <group ref={rootRef} position={[rift.x, rift.y, rift.z]} rotation={[0, rift.yaw, 0]}>
        {/* Swirling Custom GLSL Dimensional Spiral Vortex */}
        <mesh scale={[0.62, 1.26, 1]} material={vortexMat}>
          <circleGeometry args={[0.92, 28]} />
        </mesh>
        {/* Glowing Luminous Rift Edge Frame */}
        <mesh ref={ringARef} scale={[0.62, 1.26, 1]}>
          <torusGeometry args={[0.92, 0.055, 10, 32]} />
          <meshStandardMaterial
            color={rift.color}
            emissive={rift.color}
            emissiveIntensity={1.7}
            roughness={0.2}
          />
        </mesh>
        {/* Outer Counter-Rotating Arcane Halo */}
        <mesh ref={ringBRef} scale={[0.78, 1.38, 1]}>
          <ringGeometry args={[0.88, 0.96, 28]} />
          <meshBasicMaterial
            color={rift.color}
            transparent
            opacity={0.55}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Orbiting Energy Rift Shards */}
        <group ref={shardsRef}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2
            return (
              <mesh
                key={i}
                position={[Math.cos(a) * 0.66, Math.sin(a) * 1.2, 0.04]}
                rotation={[0, 0, a]}
              >
                <octahedronGeometry args={[0.075, 0]} />
                <meshStandardMaterial
                  color={rift.color}
                  emissive={rift.color}
                  emissiveIntensity={1.8}
                />
              </mesh>
            )
          })}
        </group>
      </group>
    )
  }

  if (rift.kind === 'ascend') {
    return (
      <group ref={rootRef} position={[rift.x, rift.y, rift.z]}>
        {/* Translucent Golden Ascension Light Column */}
        <mesh position={[0, 1.4, 0]}>
          <cylinderGeometry args={[0.42, 0.72, 2.8, 20, 1, true]} />
          <meshBasicMaterial
            color={rift.color}
            transparent
            opacity={0.22}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Floor Starlight Ring */}
        <mesh ref={ringARef} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.78, 28]} />
          <meshBasicMaterial
            color={rift.color}
            transparent
            opacity={0.8}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Rising Luminous Halo */}
        <mesh ref={ringBRef} position={[0, 0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.56, 0.035, 8, 24]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.65} />
        </mesh>
      </group>
    )
  }

  // 'doorway' mist vortex or 'depart' closing shadow vortex on the floor
  return (
    <group ref={rootRef} position={[rift.x, rift.y + 0.072, rift.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={6} material={vortexMat}>
        <circleGeometry args={[0.96, 28]} />
      </mesh>
      <mesh ref={ringARef} position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.68, 0.94, 28]} />
        <meshBasicMaterial
          color={rift.color}
          transparent
          opacity={0.8}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={ringBRef} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.32, 0.48, 24]} />
        <meshBasicMaterial
          color={rift.color}
          transparent
          opacity={0.65}
          side={THREE.DoubleSide}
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
  const ref = useRef<THREE.Group>(null)
  const targetX = tablePos[0] - 0.34
  const targetY = 0.94
  const targetZ = tablePos[2] + 0.18

  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.getElapsedTime()
    const elapsed = Math.max(0, cup.maxLife - cup.life)
    const flyDur = 0.28
    const flyU = Math.min(1, elapsed / flyDur)
    // Smooth parabolic toss from Caretaker's tray to parlor tabletop
    const ease = 1 - Math.pow(1 - flyU, 2.4)
    const x = THREE.MathUtils.lerp(cup.fromPos[0], targetX, ease)
    const z = THREE.MathUtils.lerp(cup.fromPos[2], targetZ, ease)
    const arc = Math.sin(flyU * Math.PI) * 0.62
    const y = THREE.MathUtils.lerp(cup.fromPos[1], targetY, ease) + arc

    // Gentle landing squash-and-stretch settle right after touchdown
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

/**
 * 60-FPS Ref-Driven World-Space Score & Combo Popup (zero React re-renders while floating!).
 * Strictly uses zIndexRange={[10, 0]} and unmounts when paused or not playing.
 */
export const FloatingScorePopup = React.memo(function FloatingScorePopup({
  popup,
  showHtml,
  htmlScale = 1,
}: {
  popup: WorldPopup
  showHtml: boolean
  htmlScale?: number
  key?: React.Key
}) {
  const groupRef = useRef<THREE.Group>(null)
  const badgeRef = useRef<HTMLDivElement>(null)

  useFrame(() => {
    const elapsed = popup.maxLife - popup.life
    const progress = Math.min(1, Math.max(0, elapsed / Math.max(0.1, popup.maxLife)))
    if (groupRef.current) {
      groupRef.current.position.y = popup.y + progress * 1.25
    }
    if (badgeRef.current) {
      const opacity = progress < 0.72 ? 1 : Math.max(0, (1 - progress) / 0.28)
      const scale = 0.92 + Math.sin(Math.min(1, progress * 3.4) * Math.PI * 0.5) * 0.16
      badgeRef.current.style.opacity = String(opacity)
      badgeRef.current.style.transform = `scale(${scale})`
    }
  })

  if (!showHtml) return null

  const toneStyle =
    popup.tone === 'emerald'
      ? {
          cls: 'from-[#12423d]/95 to-[#0a2322]/95 border-[#5eead4]/85 text-[#d6faf5]',
          gem: '#6ee7d8',
        }
      : popup.tone === 'violet'
        ? {
            cls: 'from-[#3a195c]/95 to-[#1f0d33]/95 border-[#d8b4fe]/85 text-[#f3e8ff]',
            gem: '#d8b4fe',
          }
        : popup.tone === 'teal'
          ? {
              cls: 'from-[#133e45]/95 to-[#0a2228]/95 border-[#4ad4c4]/85 text-[#d6faf5]',
              gem: '#5eead4',
            }
          : popup.tone === 'rose'
            ? {
                cls: 'from-[#4a1528]/95 to-[#290b17]/95 border-[#e06c86]/85 text-[#fde4e9]',
                gem: '#fda4af',
              }
            : {
                cls: 'from-[#422610]/95 to-[#241308]/95 border-[#e6b04c]/90 text-[#f7e7c4]',
                gem: '#f6da92',
              }

  return (
    <group ref={groupRef} position={[popup.x, popup.y, popup.z]}>
      <Html center distanceFactor={14.5 * htmlScale} zIndexRange={[10, 0]}>
        <div
          ref={badgeRef}
          className={`pointer-events-none select-none inline-flex items-center justify-center gap-1.5 h-[26px] px-3 rounded-[9px] bg-gradient-to-b border backdrop-blur-md text-[11.5px] font-bold tracking-[0.06em] whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.28),0_6px_18px_rgba(0,0,0,0.68)] ${toneStyle.cls}`}
          style={{
            textShadow: '0 1px 2px rgba(0,0,0,0.85)',
            fontFamily: THEME.displayFont,
          }}
        >
          <svg
            width="9"
            height="9"
            viewBox="0 0 12 12"
            fill="none"
            className="block shrink-0"
            aria-hidden="true"
          >
            <polygon points="6,0.5 11.5,6 6,11.5 0.5,6" fill={toneStyle.gem} />
          </svg>
          <span className="gl-display-text">{popup.text}</span>
        </div>
      </Html>
    </group>
  )
})

/** Grounded soft lantern light pool & animated GLSL Arcane Compass Aura beneath the Caretaker's boots. */
export function CaretakerFloorAura({
  feverActive,
  inEctoplasm,
}: {
  feverActive: boolean
  inEctoplasm: boolean
}) {
  const ringRef = useRef<THREE.Mesh>(null)
  const sigilMat = useMemo(() => createArcaneSigilShaderMaterial('#f59e0b'), [])

  useEffect(() => {
    return () => sigilMat.dispose()
  }, [sigilMat])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    sigilMat.uniforms.uTime.value = t * (feverActive ? 2.2 : 1.0)
    sigilMat.uniforms.uColor.value.set(
      inEctoplasm ? '#10b981' : feverActive ? '#2dd4bf' : '#e6b04c',
    )
    sigilMat.uniforms.uIntensity.value = feverActive ? 0.92 : inEctoplasm ? 0.86 : 0.48
    if (ringRef.current) {
      const sc = 1 + Math.sin(t * (feverActive ? 6 : 2.5)) * 0.04
      ringRef.current.scale.set(sc, sc, 1)
    }
  })

  return (
    <group position={[0, 0.036, 0]}>
      {/* Grounded contact shadow disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <circleGeometry args={[0.48, 20]} />
        <meshBasicMaterial color="#080612" transparent opacity={0.45} depthWrite={false} />
      </mesh>
      {/* Procedural GLSL Arcane Compass Aura (turns radiant teal during Fever, emerald in goo) */}
      <mesh
        ref={ringRef}
        position={[0, 0.008, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={3}
        material={sigilMat}
      >
        <planeGeometry args={[feverActive ? 1.72 : 1.48, feverActive ? 1.72 : 1.48]} />
      </mesh>
    </group>
  )
}
