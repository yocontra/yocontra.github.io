import type { ThreeEvent } from '@react-three/fiber'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { DoubleSide, type Mesh } from 'three'
import type { MapLayoutDef } from '../config/maps.ts'
import { haptics } from '../platform/haptics.ts'
import { resolveTapTarget } from '../simulation/tapTarget.ts'
import type * as T from '../types.ts'
import type { TouchState } from '../ui/TouchControls.tsx'
import type { SceneRefs, SceneRenderState } from './SceneWorld.tsx'

export function TapDestinationMarker({
  touchRef,
  active,
}: {
  touchRef: { current: TouchState }
  active: boolean
}) {
  const ringRef = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    const ring = ringRef.current
    if (!ring) {
      return
    }
    const target = active ? touchRef.current.tapTarget : null
    ring.visible = Boolean(target)
    if (target) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 5.2) * 0.14
      ring.position.set(target[0], 0.045, target[1])
      ring.scale.set(s, s, 1)
    }
  })
  return (
    <mesh ref={ringRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <ringGeometry args={[0.3, 0.45, 28]} />
      <meshBasicMaterial color="#f6da92" transparent opacity={0.78} side={DoubleSide} />
    </mesh>
  )
}

export function TapHoverMarker({
  touchRef,
  active,
}: {
  touchRef: { current: TouchState }
  active: boolean
}) {
  const ringRef = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    const ring = ringRef.current
    if (!ring) {
      return
    }
    const target = active ? touchRef.current.hoverTarget : null
    ring.visible = Boolean(target)
    if (target) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 3.6) * 0.06
      ring.position.set(target[0], 0.042, target[1])
      ring.scale.set(s, s, 1)
      const mat = ring.material
      if (!Array.isArray(mat) && 'color' in mat && 'opacity' in mat) {
        const hitInteractable = touchRef.current.hoverOnInteractable
        ;(mat as { color: { set: (hex: string) => void }; opacity: number }).color.set(
          hitInteractable ? '#f6da92' : '#9ce9e0',
        )
        ;(mat as { opacity: number }).opacity = hitInteractable ? 0.82 : 0.65
      }
    }
  })
  return (
    <mesh ref={ringRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <ringGeometry args={[0.28, 0.39, 28]} />
      <meshBasicMaterial color="#9ce9e0" transparent opacity={0.65} side={DoubleSide} />
    </mesh>
  )
}

export function TapFloorHitPlane({
  isPlaying,
  isPaused,
  showTouchControls,
  useJoystick,
  touchRef,
  refs,
  mapLayout,
  hasGramophone,
}: {
  isPlaying: boolean
  isPaused: boolean
  showTouchControls: boolean
  useJoystick: boolean
  touchRef: { current: TouchState }
  refs: SceneRefs
  mapLayout: MapLayoutDef
  hasGramophone: boolean
}) {
  const tapPtr = useRef<number | null>(null)
  const tapEnabled = isPlaying && !isPaused && !(showTouchControls && useJoystick)
  if (!tapEnabled) {
    return null
  }
  const resolveEvent = (e: ThreeEvent<PointerEvent>) => {
    const waitingTableIds = refs.ordersRef.current
      .filter((o) => o.happyTimer <= 0 && o.departTimer <= 0)
      .map((o) => o.tableId)
    const hauntedTableIds = refs.propsRef.current
      .filter((prop) => prop.haunted)
      .map((prop) => prop.tableId)
    const ks = refs.keepsakeRef.current
    const alcove = ks.active && ks.revealedTimer > 0 ? mapLayout.alcoves[ks.alcoveIndex] : undefined
    const revealedAlcovePos: readonly [number, number] | null = alcove
      ? [alcove[0], alcove[2]]
      : null
    const holdingPlainTea = refs.trayRef.current.some(
      (item) => item.kind === 'tea' && !item.blessed,
    )
    const pl = refs.playerPosRef.current
    return resolveTapTarget(mapLayout, [e.point.x, e.point.z], {
      playerPos: [pl.x, pl.z],
      hasGramophone,
      holdingPlainTea,
      waitingTableIds,
      hauntedTableIds,
      revealedAlcovePos,
      spillPositions: refs.spillsRef.current.map((sp) => [sp.x, sp.z] as const),
      ray: {
        origin: [e.ray.origin.x, e.ray.origin.y, e.ray.origin.z],
        dir: [e.ray.direction.x, e.ray.direction.y, e.ray.direction.z],
      },
    })
  }
  const routeTap = (e: ThreeEvent<PointerEvent>, triggerHaptic: boolean) => {
    e.stopPropagation()
    const resolved = resolveEvent(e)
    touchRef.current.tapTarget = resolved.destination
    touchRef.current.tapSeq += 1
    if (e.pointerType !== 'touch') {
      touchRef.current.hoverTarget = resolved.destination
      touchRef.current.hoverOnInteractable = resolved.kind !== 'floor'
    }
    if (triggerHaptic) {
      haptics.trigger('tap')
    }
  }
  return (
    <mesh
      position={[0, 0.01, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) {
          return
        }
        tapPtr.current = e.pointerId
        routeTap(e, true)
      }}
      onPointerMove={(e) => {
        if (e.pointerType !== 'touch') {
          const resolved = resolveEvent(e)
          touchRef.current.hoverTarget = resolved.destination
          touchRef.current.hoverOnInteractable = resolved.kind !== 'floor'
        }
        if (tapPtr.current === e.pointerId && e.buttons > 0) {
          routeTap(e, false)
        }
      }}
      onPointerOut={() => {
        touchRef.current.hoverTarget = null
        touchRef.current.hoverOnInteractable = false
      }}
      onPointerUp={(e) => {
        if (tapPtr.current === e.pointerId) {
          tapPtr.current = null
        }
      }}
      onPointerCancel={(e) => {
        if (tapPtr.current === e.pointerId) {
          tapPtr.current = null
        }
      }}
    >
      <planeGeometry args={[28, 28]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}

export function worldActionPopupPos(
  mapLayout: MapLayoutDef,
  state: SceneRenderState,
): T.Position3D | null {
  if (!state.contextPrompt) {
    return null
  }
  if (state.activeTeaTarget) {
    const pos = mapLayout.cauldrons[state.activeTeaTarget].pos
    return [pos[0], 1.78, pos[2]]
  }
  if (state.hearthTargetActive) {
    return [mapLayout.blessPos[0], 1.82, mapLayout.blessPos[2]]
  }
  if (state.hauntedChairTableId >= 0) {
    const tbl = mapLayout.tables[state.hauntedChairTableId]
    if (tbl) {
      return [tbl.pos[0] + tbl.chairOffset[0], 1.55, tbl.pos[2] + tbl.chairOffset[2]]
    }
  }
  if (state.targetedSpillId >= 0) {
    const spill = state.spills.find((sp) => sp.id === state.targetedSpillId)
    if (spill) {
      return [spill.x, 0.95, spill.z]
    }
  }
  return null
}
