import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { memo, useRef } from 'react'
import type { Group, Mesh } from 'three'
import { TEA_META } from '../config/catalog.ts'
import type { MapLayoutDef } from '../config/maps.ts'
import type { MoonbellOnboardingStep, Position3D } from '../types.ts'
import type { SceneRefs, SceneRenderState } from './SceneWorld.tsx'

const BADGE_BASE = {
  backgroundImage: 'linear-gradient(180deg, rgba(24, 17, 36, 0.94) 0%, rgba(11, 8, 20, 0.96) 100%)',
} as const

function WorldCuePill({
  label,
  accent,
  textColor,
}: {
  label: string
  accent: string
  textColor: string
}) {
  return (
    <div
      className="mb-coach-bob px-2 py-0.5 rounded-full border-2 font-extrabold text-[10px] tracking-[0.07em] uppercase whitespace-nowrap shadow-lg"
      style={{
        ...BADGE_BASE,
        borderColor: accent,
        color: textColor,
        boxShadow: `0 4px 12px rgba(0,0,0,0.78), 0 0 10px ${accent}55`,
      }}
    >
      {label}
    </div>
  )
}

function PulsingFloorCue({
  position,
  label,
  accent,
  textColor,
  yOffset = 2.05,
  radius = 0.72,
  showHtml,
}: {
  position: Position3D
  label: string
  accent: string
  textColor: string
  yOffset?: number
  radius?: number
  showHtml: boolean
}) {
  const ringRef = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (ringRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 3.8) * 0.1
      ringRef.current.scale.set(s, s, 1)
    }
  })
  return (
    <group position={position}>
      <mesh
        ref={ringRef}
        position={[0, 0.08, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <ringGeometry args={[radius + 0.05, radius + 0.105, 64]} />
        <meshBasicMaterial color={accent} transparent opacity={0.95} />
        <mesh position={[0, 0, -0.01]} raycast={() => null}>
          <circleGeometry args={[radius + 0.05, 64]} />
          <meshBasicMaterial color={accent} transparent opacity={0.13} depthWrite={false} />
        </mesh>
      </mesh>
      {showHtml ? (
        <Html
          position={[0, yOffset, 0]}
          center
          zIndexRange={[8, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <WorldCuePill label={label} accent={accent} textColor={textColor} />
        </Html>
      ) : null}
    </group>
  )
}

function PlayerBellHalo({ refs, showHtml }: { refs: SceneRefs; showHtml: boolean }) {
  const grpRef = useRef<Group>(null)
  const ringRef = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (grpRef.current) {
      const p = refs.playerPosRef.current
      grpRef.current.position.set(p.x, 0.06, p.z)
    }
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 4.5) * 0.14
      ringRef.current.scale.set(s, s, 1)
    }
  })
  return (
    <group ref={grpRef}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[1.12, 1.18, 72]} />
        <meshBasicMaterial color="#2dd4bf" transparent opacity={0.95} />
      </mesh>
      {showHtml ? (
        <Html position={[0, 2.35, 0]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
          <WorldCuePill label="RING BELL" accent="#5eead4" textColor="#f0fdfa" />
        </Html>
      ) : null}
    </group>
  )
}

/** 3D pulsing target floor rings & floating cues synchronized with the interactive walkthrough. */
export const OnboardingSceneCues = memo(function OnboardingSceneCuesInner({
  step,
  mapLayout,
  state,
  refs,
  showHtml,
}: {
  step: MoonbellOnboardingStep
  mapLayout: MapLayoutDef
  state: SceneRenderState
  refs: SceneRefs
  showHtml: boolean
}) {
  if (step === 'complete') {
    return null
  }

  let primaryCue: {
    pos: Position3D
    label: string
    accent: string
    textColor: string
    yOffset: number
  } | null = null

  if (step === 'move_brew') {
    const wantedTea = state.orders[0]?.teaType ?? 'moonmint'
    const cPos = mapLayout.cauldrons[wantedTea].pos
    primaryCue = {
      pos: [cPos[0], 0.04, cPos[2] + 0.95],
      label: `BREW ${TEA_META[wantedTea].shortLabel.toUpperCase()}`,
      accent: '#fbbf24',
      textColor: '#fef9c3',
      // Above the vessel, so the label never hides the thing to walk to.
      yOffset: 3.2,
    }
  } else if (step === 'serve_guest') {
    const carried = state.tray.find((item) => item.kind === 'tea')
    const matchOrder =
      state.orders.find((o) => carried && o.teaType === carried.tea) ?? state.orders[0]
    const slot = matchOrder ? mapLayout.tables[matchOrder.tableId] : mapLayout.tables[0]
    if (slot) {
      primaryCue = {
        pos: [slot.ghostPos[0], 0.04, slot.ghostPos[2]],
        label: 'SERVE HERE',
        accent: '#4ad4c4',
        textColor: '#f0fdfa',
        yOffset: 2.3,
      }
    }
  } else if (step === 'dash_move') {
    const px = refs.playerPosRef.current.x
    const pz = refs.playerPosRef.current.z
    const tx = Math.max(-4.5, Math.min(4.5, px + (px >= 0 ? -2.4 : 2.4)))
    const tz = Math.max(-2.6, Math.min(3.4, pz + (pz >= 0.5 ? -1.8 : 1.8)))
    primaryCue = {
      pos: [tx, 0.04, tz],
      label: 'DASH!',
      accent: '#fda4af',
      textColor: '#fff2f5',
      yOffset: 1.65,
    }
  }

  const hauntedChair = state.propsState.find((p) => p.haunted)
  const chairSlot = hauntedChair ? mapLayout.tables[hauntedChair.tableId] : undefined

  return (
    <group>
      {primaryCue ? (
        <PulsingFloorCue
          position={primaryCue.pos}
          label={primaryCue.label}
          accent={primaryCue.accent}
          textColor={primaryCue.textColor}
          yOffset={primaryCue.yOffset}
          showHtml={showHtml}
        />
      ) : null}
      {step === 'ring_bell' ? <PlayerBellHalo refs={refs} showHtml={showHtml} /> : null}
      {chairSlot ? (
        <PulsingFloorCue
          position={[
            chairSlot.pos[0] + chairSlot.chairOffset[0],
            0.04,
            chairSlot.pos[2] + chairSlot.chairOffset[2],
          ]}
          label="CALM CHAIR"
          accent="#d8b4fe"
          textColor="#faf5ff"
          yOffset={1.95}
          radius={0.62}
          showHtml={showHtml}
        />
      ) : null}
    </group>
  )
})
