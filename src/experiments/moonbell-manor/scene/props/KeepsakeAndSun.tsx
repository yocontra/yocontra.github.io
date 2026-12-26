import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import React, { useRef } from 'react'
import { DoubleSide, type Group } from 'three'
import { KEEPSAKE_META } from '../../config/catalog.ts'
import { getConfig } from '../../config/rules.ts'
import { THEME } from '../../config/theme.ts'
import type { HiddenKeepsakeState, KeepsakeType, Position3D } from '../../types.ts'
import { KeepsakeIcon } from '../../ui/icons/GameplayIcons.tsx'
import { env as e, GroupParts } from '../environment/envMaterials.tsx'
import { useMoonbellModel } from '../modelLoader.ts'

const SUN_EXT = 13.5
const REVEAL_TORUS = [
  e.tor(undefined, [0.52, 0.032, 10, 28], e.glow('#f59e0b', '#d97706', 1.35), e.rxp90),
]
const BADGE_CLS =
  'pointer-events-none select-none inline-flex items-center justify-center gap-1.5 h-[26px] px-2.5 rounded-[9px] bg-gradient-to-b from-[#281b3d]/95 to-[#140e24]/95 border border-[#e6b04c]/80 text-[#f7e7c4] text-[11px] font-bold tracking-[0.04em] whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.28),0_6px_18px_rgba(0,0,0,0.68)]'
const SHADOW_PROPS = {
  'shadow-camera-near': 1,
  'shadow-camera-far': 55,
  'shadow-camera-left': -SUN_EXT,
  'shadow-camera-right': SUN_EXT,
  'shadow-camera-top': SUN_EXT,
  'shadow-camera-bottom': -SUN_EXT,
  'shadow-bias': -0.0003,
  'shadow-normalBias': 0.045,
} as const

export const KeepsakeModel = React.memo(
  ({
    type,
    scale = 1,
    bright = true,
  }: {
    type: KeepsakeType
    scale?: number
    bright?: boolean
  }) => {
    const file = bright ? `${type}.glb` : `${type}-dim.glb`
    const model = useMoonbellModel(file)
    return (
      <group scale={scale}>
        <primitive object={model} />
      </group>
    )
  },
)

function KeepsakePickupMeshInner({
  keepsake,
  alcoves,
  showHtml,
  canTake = false,
  onTakeTap,
  htmlScale = 1,
}: {
  keepsake: HiddenKeepsakeState
  alcoves: readonly Position3D[]
  showHtml: boolean
  canTake?: boolean
  onTakeTap?: () => void
  htmlScale?: number
}) {
  const ref = useRef<Group>(null)
  const pos = alcoves[keepsake.alcoveIndex] ?? alcoves[0]
  const kt = keepsake.keepsakeType

  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.getElapsedTime()
      ref.current.position.set(pos[0], pos[1] + 0.42 + Math.sin(t * 4) * 0.14, pos[2])
      ref.current.rotation.y = t * 2.1
    }
  })

  if (!keepsake.active) {
    return null
  }
  const revealed = keepsake.revealedTimer > 0
  const floorRing = [
    e.b(
      ['rng', [0.66, 0.94, 28]],
      e.fade('#f59e0b', 0.85, { side: DoubleSide }),
      [pos[0], 0.04, pos[2]],
      e.rxp90,
    ),
  ]

  return (
    <group>
      <GroupParts
        gRef={ref}
        pos={[pos[0], pos[1] + 0.42, pos[2]]}
        parts={revealed ? REVEAL_TORUS : undefined}
      >
        <KeepsakeModel type={kt} scale={revealed ? 1.2 : 0.65} bright={revealed} />
      </GroupParts>
      {revealed ? <GroupParts parts={floorRing} /> : null}
      {revealed && showHtml ? (
        <Html
          position={[pos[0], pos[1] + 1.35, pos[2]]}
          center
          distanceFactor={15 * htmlScale}
          zIndexRange={[10, 0]}
        >
          {canTake && onTakeTap ? (
            <button
              type="button"
              aria-label={`Take ${KEEPSAKE_META[kt].label}`}
              onPointerDown={(ev) => {
                ev.stopPropagation()
                onTakeTap()
              }}
              onPointerUp={(ev) => ev.stopPropagation()}
              onClick={(ev) => ev.stopPropagation()}
              className="pointer-events-auto cursor-pointer select-none inline-flex items-center justify-center gap-1.5 h-[28px] px-3 rounded-[9px] bg-gradient-to-b from-[#472911]/95 to-[#261508]/95 border border-[#f6da92] text-[#fff8ea] text-[11px] font-bold tracking-[0.04em] whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.35),0_8px_20px_rgba(0,0,0,0.72)] active:scale-95 transition-transform focus:outline-none"
              style={{ fontFamily: THEME.displayFont }}
            >
              <KeepsakeIcon type={kt} size={13} className="block shrink-0" />
              <span className="gl-display-text">Take {KEEPSAKE_META[kt].label}</span>
            </button>
          ) : (
            <div className={BADGE_CLS} style={{ fontFamily: THEME.displayFont }}>
              <KeepsakeIcon type={kt} size={13} className="block shrink-0" />
              <span className="gl-display-text">{KEEPSAKE_META[kt].label}</span>
            </div>
          )}
        </Html>
      ) : null}
    </group>
  )
}

export const KeepsakePickupMesh = React.memo(KeepsakePickupMeshInner)

export const SunLight = React.memo(({ isMobileDevice }: { isMobileDevice: boolean }) => {
  const s = isMobileDevice ? 1024 : 2048
  return (
    <>
      <directionalLight
        position={[8, 18, 10]}
        intensity={getConfig('sunIntensity')}
        color={getConfig('sunColor')}
        castShadow
        shadow-mapSize={[s, s]}
        shadow-radius={isMobileDevice ? 2 : 3}
        {...SHADOW_PROPS}
      />
      <directionalLight position={[-9, 10, -14]} intensity={1.75} color="#a6c6f8" />
    </>
  )
})
