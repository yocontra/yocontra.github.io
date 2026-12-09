import { type RefObject, useEffect, useRef } from 'react'
import { MathUtils } from 'three'
import type { GameState } from '../types.ts'

interface DragState {
  id: number | null
  startX: number
  startY: number
  lastX: number
  lastY: number
  moved: boolean
}

function handlePointerDownEvent(params: {
  e: PointerEvent
  isPaused: boolean
  status: GameState['status']
  dragResetTimerRef: RefObject<number>
  activePointersRef: RefObject<Map<number, { x: number; y: number }>>
  pinchDistRef: RefObject<number | null>
  dragMovedRef: RefObject<boolean>
  dragRef: RefObject<DragState>
}): void {
  const {
    e,
    isPaused,
    status,
    dragResetTimerRef,
    activePointersRef,
    pinchDistRef,
    dragMovedRef,
    dragRef,
  } = params
  if (isPaused || status !== 'PLAYING') {
    return
  }
  if (dragResetTimerRef.current) {
    globalThis.clearTimeout(dragResetTimerRef.current)
    dragResetTimerRef.current = 0
  }
  activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (activePointersRef.current.size === 2) {
    const pts = Array.from(activePointersRef.current.values())
    const p0 = pts[0]
    const p1 = pts[1]
    if (p0 && p1) {
      pinchDistRef.current = Math.hypot(p0.x - p1.x, p0.y - p1.y)
    }
    dragRef.current.id = null
    dragMovedRef.current = true
    return
  }
  dragMovedRef.current = false
  dragRef.current = {
    id: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    lastX: e.clientX,
    lastY: e.clientY,
    moved: false,
  }
}

function handlePointerMoveEvent(params: {
  e: PointerEvent
  activePointersRef: RefObject<Map<number, { x: number; y: number }>>
  pinchDistRef: RefObject<number | null>
  dragMovedRef: RefObject<boolean>
  dragRef: RefObject<DragState>
  panOffsetRef: RefObject<{ x: number; z: number }>
  zoomRef: RefObject<number>
}): void {
  const { e, activePointersRef, pinchDistRef, dragMovedRef, dragRef, panOffsetRef, zoomRef } =
    params
  if (e.pointerType === 'mouse' && e.buttons === 0 && dragRef.current.id === e.pointerId) {
    activePointersRef.current.delete(e.pointerId)
    dragRef.current.id = null
    dragMovedRef.current = false
    return
  }
  if (activePointersRef.current.has(e.pointerId)) {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  if (activePointersRef.current.size === 2) {
    const pts = Array.from(activePointersRef.current.values())
    const p0 = pts[0]
    const p1 = pts[1]
    if (p0 && p1) {
      const dist = Math.hypot(p0.x - p1.x, p0.y - p1.y)
      if (pinchDistRef.current && dist > 10) {
        const delta = pinchDistRef.current - dist
        zoomRef.current = MathUtils.clamp(zoomRef.current + delta * 0.0032, 0.62, 1.32)
      }
      pinchDistRef.current = dist
    }
    dragMovedRef.current = true
    return
  }
  if (dragRef.current.id !== e.pointerId) {
    return
  }
  const threshold = e.pointerType === 'touch' ? 14 : 6
  if (
    !dragRef.current.moved &&
    Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY) < threshold
  ) {
    return
  }
  const dx = e.clientX - dragRef.current.lastX
  const dy = e.clientY - dragRef.current.lastY
  dragRef.current.moved = true
  dragMovedRef.current = true
  dragRef.current.lastX = e.clientX
  dragRef.current.lastY = e.clientY
  const panScale = (e.pointerType === 'touch' ? 0.032 : 0.026) * zoomRef.current
  panOffsetRef.current.x = MathUtils.clamp(panOffsetRef.current.x - dx * panScale, -13, 13)
  panOffsetRef.current.z = MathUtils.clamp(panOffsetRef.current.z - dy * panScale, -8.5, 8.5)
}

export function useCanvasGestures(params: {
  containerRef: RefObject<HTMLDivElement | null>
  isPaused: boolean
  gameStateRef: RefObject<GameState>
}) {
  const { containerRef, isPaused, gameStateRef } = params
  const panOffsetRef = useRef({ x: 0, z: 0 })
  const zoomRef = useRef(1.0)
  const dragMovedRef = useRef(false)
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchDistRef = useRef<number | null>(null)
  const dragResetTimerRef = useRef<number>(0)
  const dragRef = useRef<DragState>({
    id: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  })

  const isPausedRef = useRef(isPaused)
  isPausedRef.current = isPaused

  useEffect(() => {
    const el = containerRef.current
    if (!el) {
      return
    }
    const onWheel = (e: WheelEvent) => {
      if (isPausedRef.current || gameStateRef.current.status !== 'PLAYING') {
        return
      }
      e.preventDefault()
      const step = Math.sign(e.deltaY) * Math.min(80, Math.abs(e.deltaY))
      const scale = e.ctrlKey ? 0.0055 : 0.0012
      zoomRef.current = MathUtils.clamp(zoomRef.current + step * scale, 0.62, 1.32)
    }
    const onContextMenu = (e: MouseEvent) => e.preventDefault()
    const onPointerDown = (e: PointerEvent) =>
      handlePointerDownEvent({
        e,
        isPaused: isPausedRef.current,
        status: gameStateRef.current.status,
        dragResetTimerRef,
        activePointersRef,
        pinchDistRef,
        dragMovedRef,
        dragRef,
      })
    const onPointerMove = (e: PointerEvent) =>
      handlePointerMoveEvent({
        e,
        activePointersRef,
        pinchDistRef,
        dragMovedRef,
        dragRef,
        panOffsetRef,
        zoomRef,
      })
    const onPointerUp = (e: PointerEvent) => {
      activePointersRef.current.delete(e.pointerId)
      if (activePointersRef.current.size < 2) {
        pinchDistRef.current = null
      }
      if (dragRef.current.id === e.pointerId) {
        dragRef.current.id = null
        if (dragResetTimerRef.current) {
          globalThis.clearTimeout(dragResetTimerRef.current)
        }
        dragResetTimerRef.current = globalThis.setTimeout(() => {
          dragMovedRef.current = false
          dragResetTimerRef.current = 0
        }, 50)
      }
    }
    const onPointerCancel = (e: PointerEvent) => {
      activePointersRef.current.delete(e.pointerId)
      if (activePointersRef.current.size < 2) {
        pinchDistRef.current = null
      }
      if (dragRef.current.id === e.pointerId) {
        dragRef.current.id = null
        dragMovedRef.current = false
      }
    }
    const onBlur = () => {
      activePointersRef.current.clear()
      pinchDistRef.current = null
      dragRef.current.id = null
      dragMovedRef.current = false
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('contextmenu', onContextMenu)
    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', onPointerUp)
    el.addEventListener('pointercancel', onPointerCancel)
    globalThis.addEventListener('blur', onBlur)
    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('contextmenu', onContextMenu)
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerup', onPointerUp)
      el.removeEventListener('pointercancel', onPointerCancel)
      globalThis.removeEventListener('blur', onBlur)
      if (dragResetTimerRef.current) {
        globalThis.clearTimeout(dragResetTimerRef.current)
      }
    }
  }, [containerRef, gameStateRef])

  return { panOffsetRef, zoomRef, dragMovedRef }
}
