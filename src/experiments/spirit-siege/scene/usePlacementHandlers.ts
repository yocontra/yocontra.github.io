import { type RefObject, useCallback, useRef } from 'react'
import type { Group, Mesh, MeshBasicMaterial } from 'three'
import { getScaledCost, TOWER_SPECS } from '../config/towers.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { tileKey, worldToTile } from '../simulation/paths.ts'
import type { DifficultyId, GameState, MapTileLayout, TouchState, TowerType } from '../types.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'
import { castShockBellInSim, type WaveControlEnv } from './waveControl.ts'

export interface PlacementHoverRefs {
  hoverTileGroupRef: RefObject<Group | null>
  hoverSquareMatRef: RefObject<MeshBasicMaterial | null>
  hoverRangeMeshRef: RefObject<Mesh | null>
  shockReticleRef: RefObject<Group | null>
  /** The gold frame that shows the arrow-key cursor from a distance. */
  cursorFrameRef: RefObject<Mesh | null>
  /** Where the arrow keys aim the Shock Bell. Without them the pointer does. */
  aimRef: RefObject<{ x: number; z: number } | null>
}

function applyHoverFeedback(
  refs: PlacementHoverRefs,
  opts: { qb: TowerType | null; isOpen: boolean; valid: boolean },
): void {
  const { qb, isOpen, valid } = opts
  const sqMat = refs.hoverSquareMatRef.current
  if (sqMat) {
    let sqColor = '#7dd3fc'
    if (qb) {
      sqColor = valid ? '#4ade80' : '#f87171'
    }
    sqMat.color.set(sqColor)
    sqMat.opacity = qb ? 0.45 : 0.25
  }
  const rangeMesh = refs.hoverRangeMeshRef.current
  if (rangeMesh) {
    rangeMesh.visible = Boolean(qb && isOpen)
    if (qb && isOpen) {
      const r = TOWER_SPECS[qb].range
      rangeMesh.scale.set(r, r, 1)
      ;(rangeMesh.material as MeshBasicMaterial).color.set(
        valid ? TOWER_SPECS[qb].color : '#f87171',
      )
    }
  }
}

export function usePlacementHandlers(p: {
  tileLayout: MapTileLayout
  difficulty: DifficultyId
  touchRef: RefObject<TouchState>
  gameStateRef: RefObject<GameState>
  dragMovedRef: RefObject<boolean>
  runtime: SceneRuntimeRefs
  setters: SceneStateSetters
  waveEnvRef: RefObject<WaveControlEnv>
  buildTower: (padId: string, type: TowerType) => boolean
}) {
  const {
    tileLayout,
    difficulty,
    touchRef,
    gameStateRef,
    dragMovedRef,
    runtime,
    setters,
    waveEnvRef,
    buildTower,
  } = p
  const hoverRefsRef = useRef<PlacementHoverRefs>({
    hoverTileGroupRef: useRef<Group>(null),
    hoverSquareMatRef: useRef<MeshBasicMaterial>(null),
    hoverRangeMeshRef: useRef<Mesh>(null),
    shockReticleRef: useRef<Group>(null),
    cursorFrameRef: useRef<Mesh>(null),
    aimRef: useRef<{ x: number; z: number }>(null),
  })

  const castShockBellAt = useCallback(
    (x: number, z: number) => castShockBellInSim(waveEnvRef.current, x, z),
    [waveEnvRef],
  )

  // The arrow-key cursor also rests on a tower, and no drag holds it back.
  const handleGroundMove = useCallback(
    (pt: { x: number; y: number; z: number }, cursor = false) => {
      const [grp, cb] = [
        hoverRefsRef.current.hoverTileGroupRef.current,
        runtime.callbacksRef.current,
      ]
      hoverRefsRef.current.aimRef.current = cursor ? pt : null
      if (!grp) {
        return
      }
      if (
        touchRef.current.usingTouch ||
        gameStateRef.current.status !== 'PLAYING' ||
        cb.activePowerMode === 'shock_bell'
      ) {
        grp.visible = false
        return
      }
      const { col, row } = worldToTile(pt.x, pt.z)
      const key = tileKey(col, row)
      const cell = tileLayout.tiles.get(key)
      const isOpen =
        cell?.kind === 'open' && !runtime.simRef.current.towers.some((t) => t.padId === key)
      const qb = cb.quickBuildType
      if (!(cell && (qb || isOpen || cursor))) {
        grp.visible = false
        return
      }
      grp.visible = true
      if (hoverRefsRef.current.cursorFrameRef.current) {
        hoverRefsRef.current.cursorFrameRef.current.visible = cursor
      }
      grp.position.set(cell.x, 0.05, cell.z)
      applyHoverFeedback(hoverRefsRef.current, {
        qb,
        isOpen,
        valid:
          isOpen &&
          (!qb || runtime.simRef.current.coins >= getScaledCost(TOWER_SPECS[qb].cost, difficulty)),
      })
    },
    [tileLayout, difficulty, gameStateRef, touchRef, runtime],
  )

  const handleGroundClick = useCallback(
    (pt: { x: number; y: number; z: number }, cursor = false) => {
      if (dragMovedRef.current && !cursor) {
        return
      }
      const cb = runtime.callbacksRef.current
      if (cb.activePowerMode === 'shock_bell') {
        castShockBellAt(pt.x, pt.z)
        return
      }
      const { col, row } = worldToTile(pt.x, pt.z)
      const key = tileKey(col, row)
      const [cell, existing] = [
        tileLayout.tiles.get(key),
        runtime.simRef.current.towers.find((t) => t.padId === key),
      ]
      const toggle = (isTower: boolean, val: string) => {
        if (isTower) {
          setters.setSelectedPadId(null)
          setters.setSelectedTowerId((prev) => (prev === val ? null : val))
        } else {
          setters.setSelectedTowerId(null)
          setters.setSelectedPadId((prev) => (prev === val ? null : val))
        }
        gameAudio.playCrispClick()
        haptics.tap()
      }
      if (existing) {
        cb.onClearQuickBuild()
        return toggle(true, existing.id)
      }
      if (cell?.kind === 'open') {
        const qb = cb.quickBuildType
        if (!qb) {
          return toggle(false, key)
        }
        if (
          buildTower(key, qb) &&
          runtime.simRef.current.coins < getScaledCost(TOWER_SPECS[qb].cost, difficulty)
        ) {
          cb.onClearQuickBuild()
        }
        return
      }
      if (cb.quickBuildType) {
        gameAudio.playErrorBuzz()
        haptics.error()
      } else if (cb.selectedPadId || cb.selectedTowerId) {
        setters.setSelectedPadId(null)
        setters.setSelectedTowerId(null)
      }
    },
    [tileLayout, difficulty, castShockBellAt, buildTower, dragMovedRef, runtime, setters],
  )

  return { hoverRefs: hoverRefsRef.current, castShockBellAt, handleGroundMove, handleGroundClick }
}
