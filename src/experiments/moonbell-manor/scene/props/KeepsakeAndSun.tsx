import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import React, { useRef } from 'react'
import { type CanvasTexture, DoubleSide, type Group } from 'three'
import { KEEPSAKE_META } from '../../config/catalog.ts'
import { getConfig } from '../../config/rules.ts'
import { THEME } from '../../config/theme.ts'
import type { HiddenKeepsakeState, KeepsakeType, Position3D } from '../../types.ts'
import { KeepsakeIcon } from '../../ui/icons/GameplayIcons.tsx'
import { createCompassRoseTexture, createPaintedClockFaceTexture } from '../textures/decor.ts'

const SUN_OFFSET: readonly [number, number, number] = [8, 18, 10]
const SUN_SHADOW_EXTENT = 13.5

let _sharedKeepsakeTex: {
  compassTex: CanvasTexture
  watchTex: CanvasTexture
} | null = null

function getSharedKeepsakeTextures() {
  if (!_sharedKeepsakeTex) {
    _sharedKeepsakeTex = {
      compassTex: createCompassRoseTexture(),
      watchTex: createPaintedClockFaceTexture(),
    }
  }
  return _sharedKeepsakeTex
}

/** Sculpted 3D Heirloom Keepsake models using cached dial textures. */
function KeepsakeModelInner({
  type,
  scale = 1,
  bright = true,
}: {
  type: KeepsakeType
  scale?: number
  bright?: boolean
}) {
  const { compassTex, watchTex } = getSharedKeepsakeTextures()
  const em = bright ? 0.95 : 0.25
  const op = bright ? 1 : 0.32

  if (type === 'compass') {
    return (
      <group scale={scale}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.09, 14]} />
          <meshPhysicalMaterial
            color="#d97706"
            emissive="#b45309"
            emissiveIntensity={em * 0.45}
            metalness={0.86}
            roughness={0.2}
            clearcoat={0.4}
            transparent={!bright}
            opacity={op}
          />
        </mesh>
        {([1, -1] as const).map((side) => (
          <group key={side} rotation={[0, side < 0 ? Math.PI : 0, 0]}>
            <mesh position={[0, 0, 0.048]}>
              <circleGeometry args={[0.21, 16]} />
              <meshStandardMaterial
                map={compassTex}
                emissiveMap={compassTex}
                emissive="#fbbf24"
                emissiveIntensity={em * 0.25}
                transparent={!bright}
                opacity={op}
              />
            </mesh>
            <mesh position={[0, 0, 0.05]}>
              <torusGeometry args={[0.22, 0.025, 5, 16]} />
              <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.2} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.3, 0]}>
          <torusGeometry args={[0.072, 0.02, 4, 10]} />
          <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
        </mesh>
      </group>
    )
  }

  if (type === 'musicbox') {
    return (
      <group scale={scale}>
        <mesh castShadow>
          <boxGeometry args={[0.38, 0.2, 0.3]} />
          <meshPhysicalMaterial
            color="#831843"
            emissive="#be185d"
            emissiveIntensity={em * 0.42}
            roughness={0.35}
            clearcoat={0.45}
            transparent={!bright}
            opacity={op}
          />
        </mesh>
        <mesh position={[0, 0.09, 0]}>
          <boxGeometry args={[0.4, 0.03, 0.32]} />
          <meshStandardMaterial color="#d97706" metalness={0.86} roughness={0.24} />
        </mesh>
        <group position={[0, 0.1, -0.15]} rotation={[-1.05, 0, 0]}>
          <mesh position={[0, 0.02, 0.15]}>
            <boxGeometry args={[0.38, 0.035, 0.3]} />
            <meshStandardMaterial
              color="#9d174d"
              roughness={0.38}
              transparent={!bright}
              opacity={op}
            />
          </mesh>
          <mesh position={[0, 0.0, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.3, 0.22]} />
            <meshStandardMaterial
              color="#e2e8f0"
              metalness={0.9}
              roughness={0.12}
              side={DoubleSide}
            />
          </mesh>
        </group>
        <mesh position={[0, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 0.2, 12]} />
          <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.22, 0]}>
          <octahedronGeometry args={[0.085, 0]} />
          <meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={em * 1.15} />
        </mesh>
      </group>
    )
  }

  if (type === 'watch') {
    return (
      <group scale={scale}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 0.1, 14]} />
          <meshPhysicalMaterial
            color="#ca8a04"
            emissive="#a16207"
            emissiveIntensity={em * 0.45}
            metalness={0.88}
            roughness={0.2}
            clearcoat={0.4}
            transparent={!bright}
            opacity={op}
          />
        </mesh>
        {([1, -1] as const).map((side) => (
          <mesh
            key={side}
            position={[0, 0, side * 0.054]}
            rotation={[0, side < 0 ? Math.PI : 0, 0]}
          >
            <circleGeometry args={[0.195, 16]} />
            <meshStandardMaterial
              map={watchTex}
              emissiveMap={watchTex}
              emissive="#fde68a"
              emissiveIntensity={em * 0.22}
            />
          </mesh>
        ))}
        <mesh position={[0, 0.27, 0]}>
          <cylinderGeometry args={[0.036, 0.042, 0.08, 8]} />
          <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.33, 0]}>
          <torusGeometry args={[0.068, 0.018, 4, 10]} />
          <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.2} />
        </mesh>
      </group>
    )
  }

  return (
    <group scale={scale}>
      <mesh castShadow>
        <torusGeometry args={[0.2, 0.05, 6, 14]} />
        <meshPhysicalMaterial
          color="#93c5fd"
          emissive="#2563eb"
          emissiveIntensity={em * 0.7}
          metalness={0.82}
          roughness={0.18}
          clearcoat={0.5}
          transparent={!bright}
          opacity={op}
        />
      </mesh>
      <mesh position={[0, 0.26, 0]}>
        <torusGeometry args={[0.055, 0.016, 8, 16]} />
        <meshStandardMaterial color="#93c5fd" metalness={0.85} roughness={0.2} />
      </mesh>
      <mesh>
        <octahedronGeometry args={[0.135, 0]} />
        <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={em * 1.15} />
      </mesh>
    </group>
  )
}

/** Sculpted 3D Heirloom Keepsake models using cached dial textures. */
export const KeepsakeModel = React.memo(KeepsakeModelInner)

function KeepsakePickupMeshInner({
  keepsake,
  alcoves,
  showHtml,
  htmlScale = 1,
}: {
  keepsake: HiddenKeepsakeState
  alcoves: readonly Position3D[]
  showHtml: boolean
  htmlScale?: number
}) {
  const ref = useRef<Group>(null)
  const pos = alcoves[keepsake.alcoveIndex] ?? alcoves[0]
  const meta = KEEPSAKE_META[keepsake.keepsakeType]

  useFrame(({ clock }) => {
    if (!ref.current) {
      return
    }
    const t = clock.getElapsedTime()
    ref.current.position.set(pos[0], pos[1] + 0.42 + Math.sin(t * 4) * 0.14, pos[2])
    ref.current.rotation.y = t * 2.1
  })

  if (!keepsake.active) {
    return null
  }
  const revealed = keepsake.revealedTimer > 0

  return (
    <group>
      <group ref={ref} position={[pos[0], pos[1] + 0.42, pos[2]]}>
        <KeepsakeModel
          type={keepsake.keepsakeType}
          scale={revealed ? 1.2 : 0.65}
          bright={revealed}
        />
        {revealed ? (
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.52, 0.032, 10, 28]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={1.35} />
          </mesh>
        ) : null}
      </group>
      {revealed ? (
        <mesh position={[pos[0], 0.04, pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.66, 0.94, 28]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} side={DoubleSide} />
        </mesh>
      ) : null}
      {revealed && showHtml ? (
        <Html
          position={[pos[0], pos[1] + 1.35, pos[2]]}
          center
          distanceFactor={15 * htmlScale}
          zIndexRange={[10, 0]}
        >
          <div
            className="pointer-events-none select-none inline-flex items-center justify-center gap-1.5 h-[26px] px-2.5 rounded-[9px] bg-gradient-to-b from-[#281b3d]/95 to-[#140e24]/95 backdrop-blur-md border border-[#e6b04c]/80 text-[#f7e7c4] text-[11px] font-bold tracking-[0.04em] whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.28),0_6px_18px_rgba(0,0,0,0.68)]"
            style={{ fontFamily: THEME.displayFont }}
          >
            <KeepsakeIcon type={keepsake.keepsakeType} size={13} className="block shrink-0" />
            <span className="gl-display-text">{meta.label}</span>
          </div>
        </Html>
      ) : null}
    </group>
  )
}

/** Shimmering sculpted Hidden Keepsake resting in a Curio Alcove once revealed by the Spectral Bell. */
export const KeepsakePickupMesh = React.memo(KeepsakePickupMeshInner)

function SunLightInner({ isMobileDevice }: { isMobileDevice: boolean }) {
  const shadowSize = isMobileDevice ? 1024 : 2048
  return (
    <>
      <directionalLight
        position={[SUN_OFFSET[0], SUN_OFFSET[1], SUN_OFFSET[2]]}
        intensity={getConfig('sunIntensity')}
        color={getConfig('sunColor')}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-radius={3}
        shadow-camera-near={1}
        shadow-camera-far={55}
        shadow-camera-left={-SUN_SHADOW_EXTENT}
        shadow-camera-right={SUN_SHADOW_EXTENT}
        shadow-camera-top={SUN_SHADOW_EXTENT}
        shadow-camera-bottom={-SUN_SHADOW_EXTENT}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[-9, 10, -14]} intensity={0.85} color="#6a8bc4" />
    </>
  )
}

/** Crisp silver-moonlight shadow key anchored steadily over the manor. */
export const SunLight = React.memo(SunLightInner)
