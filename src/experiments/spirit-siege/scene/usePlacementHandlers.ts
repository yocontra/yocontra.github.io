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
}

function updateHoverTileVisual(params: {
  pt: { x: number; y: number; z: number }
  hoverRefs: PlacementHoverRefs
  tileLayout: MapTileLayout
  difficulty: DifficultyId
  touchRef: RefObject<TouchState>
  gameStateRef: RefObject<GameState>
  runtime: SceneRuntimeRefs
}): void {
  const { pt, hoverRefs, tileLayout, difficulty, touchRef, gameStateRef, runtime } = params
  const grp = hoverRefs.hoverTileGroupRef.current
  if (!grp) {
    return
  }
  if (
    touchRef.current.usingTouch ||
    gameStateRef.current.status !== 'PLAYING' ||
    runtime.callbacksRef.current.activePowerMode === 'shock_bell'
  ) {
    grp.visible = false
    return
  }
  const { col, row } = worldToTile(pt.x, pt.z)
  const key = tileKey(col, row)
  const cell = tileLayout.tiles.get(key)
  if (!cell) {
    grp.visible = false
    return
  }
  const occupied = runtime.simRef.current.towers.some((t) => t.padId === key)
  const isOpen = cell.kind === 'open' && !occupied
  const qb = runtime.callbacksRef.current.quickBuildType
  if (!(qb || isOpen)) {
    grp.visible = false
    return
  }

  grp.visible = true
  grp.position.set(cell.x, 0.05, cell.z)
  const canAfford =
    !qb || runtime.simRef.current.coins >= getScaledCost(TOWER_SPECS[qb].cost, difficulty)
  const valid = isOpen && canAfford

  if (hoverRefs.hoverSquareMatRef.current) {
    let sqColor = '#7dd3fc'
    if (qb) {
      sqColor = valid ? '#4ade80' : '#f87171'
    }
    hoverRefs.hoverSquareMatRef.current.color.set(sqColor)
    hoverRefs.hoverSquareMatRef.current.opacity = qb ? 0.45 : 0.25
  }
  const rangeMesh = hoverRefs.hoverRangeMeshRef.current
  if (!rangeMesh) {
    return
  }
  if (qb && isOpen) {
    const r = TOWER_SPECS[qb].range
    rangeMesh.visible = true
    rangeMesh.scale.set(r, r, 1)
    const rMat = rangeMesh.material as MeshBasicMaterial
    rMat.color.set(valid ? TOWER_SPECS[qb].color : '#f87171')
  } else {
    rangeMesh.visible = false
  }
}

function handleGroundTapAction(params: {
  pt: { x: number; y: number; z: number }
  tileLayout: MapTileLayout
  difficulty: DifficultyId
  runtime: SceneRuntimeRefs
  setters: SceneStateSetters
  castShockBellAt: (x: number, z: number) => void
  buildTower: (padId: string, type: TowerType) => boolean
}): void {
  const { pt, tileLayout, difficulty, runtime, setters, castShockBellAt, buildTower } = params
  const cb = runtime.callbacksRef.current
  if (cb.activePowerMode === 'shock_bell') {
    castShockBellAt(pt.x, pt.z)
    return
  }

  const { col, row } = worldToTile(pt.x, pt.z)
  const key = tileKey(col, row)
  const cell = tileLayout.tiles.get(key)
  const existingTower = runtime.simRef.current.towers.find((t) => t.padId === key)

  if (existingTower) {
    setters.setSelectedPadId(null)
    setters.setSelectedTowerId((prev) => (prev === existingTower.id ? null : existingTower.id))
    gameAudio.playCrispClick()
    haptics.tap()
    return
  }

  if (cell?.kind === 'open') {
    const qb = cb.quickBuildType
    if (qb) {
      const built = buildTower(key, qb)
      if (built && runtime.simRef.current.coins < getScaledCost(TOWER_SPECS[qb].cost, difficulty)) {
        cb.onClearQuickBuild()
      }
      return
    }
    setters.setSelectedTowerId(null)
    setters.setSelectedPadId((prev) => (prev === key ? null : key))
    gameAudio.playCrispClick()
    haptics.tap()
    return
  }

  if (cb.quickBuildType) {
    gameAudio.playErrorBuzz()
    haptics.error()
  } else if (cb.selectedPadId || cb.selectedTowerId) {
    setters.setSelectedPadId(null)
    setters.setSelectedTowerId(null)
  }
}

export function usePlacementHandlers(params: {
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
  } = params

  const shockReticleRef = useRef<Group>(null)
  const hoverTileGroupRef = useRef<Group>(null)
  const hoverSquareMatRef = useRef<MeshBasicMaterial>(null)
  const hoverRangeMeshRef = useRef<Mesh>(null)

  const hoverRefsRef = useRef<PlacementHoverRefs>({
    hoverTileGroupRef,
    hoverSquareMatRef,
    hoverRangeMeshRef,
    shockReticleRef,
  })

  const castShockBellAt = useCallback(
    (x: number, z: number) => {
      castShockBellInSim(waveEnvRef.current, x, z)
    },
    [waveEnvRef],
  )

  const handleGroundMove = useCallback(
    (pt: { x: number; y: number; z: number }) => {
      updateHoverTileVisual({
        pt,
        hoverRefs: hoverRefsRef.current,
        tileLayout,
        difficulty,
        touchRef,
        gameStateRef,
        runtime,
      })
    },
    [tileLayout, difficulty, gameStateRef, touchRef, runtime],
  )

  const handleGroundClick = useCallback(
    (pt: { x: number; y: number; z: number }) => {
      if (dragMovedRef.current) {
        return
      }
      handleGroundTapAction({
        pt,
        tileLayout,
        difficulty,
        runtime,
        setters,
        castShockBellAt,
        buildTower,
      })
    },
    [tileLayout, difficulty, castShockBellAt, buildTower, dragMovedRef, runtime, setters],
  )

  return { hoverRefs: hoverRefsRef.current, castShockBellAt, handleGroundMove, handleGroundClick }
}
