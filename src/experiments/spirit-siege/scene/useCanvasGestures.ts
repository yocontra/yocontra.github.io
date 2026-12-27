import { type RefObject, useEffect, useRef } from 'react'
import { MathUtils } from 'three'
import type { GameState } from '../types.ts'
import { isSideView, screenToGround } from './cameraPose.ts'

interface DragState {
  id: number | null
  startX: number
  startY: number
  lastX: number
  lastY: number
  moved: boolean
}

export const MIN_CAMERA_ZOOM = 0.48
export const MAX_CAMERA_ZOOM = 1.58

const EMPTY_DRAG: DragState = { id: null, startX: 0, startY: 0, lastX: 0, lastY: 0, moved: false }
export const clampZoom = (next: number) => MathUtils.clamp(next, MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM)

function twoTouchMetrics(touches: TouchList) {
  const [t0, t1] = [touches[0], touches[1]]
  if (!(t0 && t1)) {
    return null
  }
  return {
    dist: Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY),
    midX: (t0.clientX + t1.clientX) * 0.5,
    midY: (t0.clientY + t1.clientY) * 0.5,
  }
}

function twoPointerDist(pointers: Map<number, { x: number; y: number }>) {
  const [p0, p1] = Array.from(pointers.values())
  return p0 && p1 ? Math.hypot(p0.x - p1.x, p0.y - p1.y) : null
}

function clampPanOffset(refs: GestureRefs, dx: number, dy: number, panScale: number) {
  const pan = refs.panOffsetRef.current
  const canvas = refs.containerRef.current
  const side = canvas ? isSideView(canvas.clientWidth, canvas.clientHeight) : false
  const move = screenToGround(dx * panScale, dy * panScale, side)
  pan.x = MathUtils.clamp(pan.x - move.x, -16, 16)
  pan.z = MathUtils.clamp(pan.z - move.z, -11, 11)
}

interface GestureRefs {
  containerRef: RefObject<HTMLDivElement | null>
  panOffsetRef: RefObject<{ x: number; z: number }>
  zoomRef: RefObject<number>
  dragMovedRef: RefObject<boolean>
  activePointersRef: RefObject<Map<number, { x: number; y: number }>>
  pinchDistRef: RefObject<number | null>
  touchPinchRef: RefObject<{ dist: number; midX: number; midY: number } | null>
  dragResetTimerRef: RefObject<number>
  dragRef: RefObject<DragState>
  isPausedRef: RefObject<boolean>
  gameStateRef: RefObject<GameState>
}

function buildGestureListeners(refs: GestureRefs): {
  listeners: [string, EventListener, AddEventListenerOptions?][]
  onBlur: () => void
} {
  const canInteract = () =>
    !refs.isPausedRef.current && refs.gameStateRef.current.status === 'PLAYING'
  const clearDrag = (clearPointers = false) => {
    if (clearPointers) {
      refs.activePointersRef.current.clear()
      refs.pinchDistRef.current = null
      refs.touchPinchRef.current = null
    }
    refs.dragRef.current.id = null
    refs.dragMovedRef.current = false
  }
  const armDragMovedReset = (delayMs: number) => {
    if (refs.dragResetTimerRef.current) {
      globalThis.clearTimeout(refs.dragResetTimerRef.current)
    }
    refs.dragResetTimerRef.current = globalThis.setTimeout(() => {
      refs.dragMovedRef.current = false
      refs.dragResetTimerRef.current = 0
    }, delayMs)
  }
  const onWheel = (e: WheelEvent) => {
    if (!canInteract()) {
      return
    }
    e.preventDefault()
    const rawDelta = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY
    const clampedDelta = Math.sign(rawDelta) * Math.min(100, Math.abs(rawDelta))
    const factor = 1 + clampedDelta * (e.ctrlKey ? 0.008 : 0.0022)
    refs.zoomRef.current = clampZoom(refs.zoomRef.current * factor)
  }
  const onTouchStart = (e: TouchEvent) => {
    if (!canInteract() || e.touches.length !== 2) {
      return
    }
    e.preventDefault()
    refs.touchPinchRef.current = twoTouchMetrics(e.touches)
    refs.dragRef.current.id = null
    refs.dragMovedRef.current = true
  }
  const onTouchMove = (e: TouchEvent) => {
    if (!canInteract() || e.touches.length !== 2) {
      return
    }
    e.preventDefault()
    const curr = twoTouchMetrics(e.touches)
    const prev = refs.touchPinchRef.current
    if (curr && prev && curr.dist > 10 && prev.dist > 10) {
      refs.zoomRef.current = clampZoom(refs.zoomRef.current * (prev.dist / curr.dist))
      clampPanOffset(
        refs,
        curr.midX - prev.midX,
        curr.midY - prev.midY,
        0.032 * refs.zoomRef.current,
      )
    }
    refs.touchPinchRef.current = curr
    refs.dragMovedRef.current = true
  }
  const onTouchEnd = (e: TouchEvent) => {
    if (refs.touchPinchRef.current && e.touches.length < 2) {
      refs.touchPinchRef.current = null
      refs.dragRef.current.id = null
      refs.dragMovedRef.current = true
      armDragMovedReset(140)
    }
  }
  const onPointerDown = (e: PointerEvent) => {
    if (!canInteract()) {
      return
    }
    if (refs.dragResetTimerRef.current) {
      globalThis.clearTimeout(refs.dragResetTimerRef.current)
      refs.dragResetTimerRef.current = 0
    }
    refs.activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (refs.activePointersRef.current.size === 2) {
      refs.pinchDistRef.current = twoPointerDist(refs.activePointersRef.current)
      refs.dragRef.current.id = null
      refs.dragMovedRef.current = true
      return
    }
    refs.dragMovedRef.current = false
    refs.dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    }
  }
  const applyPanDrag = (e: PointerEvent, d: DragState) => {
    const threshold = e.pointerType === 'touch' ? 14 : 6
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < threshold) {
      return
    }
    const panScale = (e.pointerType === 'touch' ? 0.032 : 0.026) * refs.zoomRef.current
    clampPanOffset(refs, e.clientX - d.lastX, e.clientY - d.lastY, panScale)
    d.moved = true
    refs.dragMovedRef.current = true
    ;[d.lastX, d.lastY] = [e.clientX, e.clientY]
  }
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.buttons === 0 && refs.dragRef.current.id === e.pointerId) {
      refs.activePointersRef.current.delete(e.pointerId)
      return clearDrag()
    }
    if (refs.activePointersRef.current.has(e.pointerId)) {
      refs.activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    if (refs.touchPinchRef.current) {
      refs.dragMovedRef.current = true
      return
    }
    if (refs.activePointersRef.current.size === 2) {
      const dist = twoPointerDist(refs.activePointersRef.current)
      if (dist !== null && refs.pinchDistRef.current && dist > 10) {
        refs.zoomRef.current = clampZoom(
          refs.zoomRef.current + (refs.pinchDistRef.current - dist) * 0.0032,
        )
      }
      refs.pinchDistRef.current = dist
      refs.dragMovedRef.current = true
      return
    }
    if (refs.dragRef.current.id === e.pointerId) {
      applyPanDrag(e, refs.dragRef.current)
    }
  }
  const releasePointer = (pointerId: number, delayed: boolean) => {
    refs.activePointersRef.current.delete(pointerId)
    if (refs.activePointersRef.current.size < 2) {
      refs.pinchDistRef.current = null
    }
    if (refs.dragRef.current.id !== pointerId) {
      return
    }
    if (!delayed) {
      return clearDrag()
    }
    refs.dragRef.current.id = null
    armDragMovedReset(50)
  }
  return {
    onBlur: () => clearDrag(true),
    listeners: [
      ['wheel', onWheel as EventListener, { passive: false }],
      ['touchstart', onTouchStart as EventListener, { passive: false }],
      ['touchmove', onTouchMove as EventListener, { passive: false }],
      ['touchend', onTouchEnd as EventListener, { passive: false }],
      ['touchcancel', onTouchEnd as EventListener, { passive: false }],
      ['contextmenu', ((e: MouseEvent) => e.preventDefault()) as EventListener],
      ['pointerdown', onPointerDown as EventListener],
      ['pointermove', onPointerMove as EventListener],
      ['pointerup', ((e: PointerEvent) => releasePointer(e.pointerId, true)) as EventListener],
      ['pointercancel', ((e: PointerEvent) => releasePointer(e.pointerId, false)) as EventListener],
    ],
  }
}

export function useCanvasGestures(p: {
  containerRef: RefObject<HTMLDivElement | null>
  isPaused: boolean
  gameStateRef: RefObject<GameState>
}) {
  const { containerRef, isPaused, gameStateRef } = p
  const panOffsetRef = useRef({ x: 0, z: 0 })
  const zoomRef = useRef(1)
  const dragMovedRef = useRef(false)
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchDistRef = useRef<number | null>(null)
  const touchPinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null)
  const dragResetTimerRef = useRef<number>(0)
  const dragRef = useRef<DragState>({ ...EMPTY_DRAG })
  const isPausedRef = useRef(isPaused)
  isPausedRef.current = isPaused

  useEffect(() => {
    const el = containerRef.current
    if (!el) {
      return
    }
    const { listeners, onBlur } = buildGestureListeners({
      containerRef,
      panOffsetRef,
      zoomRef,
      dragMovedRef,
      activePointersRef,
      pinchDistRef,
      touchPinchRef,
      dragResetTimerRef,
      dragRef,
      isPausedRef,
      gameStateRef,
    })
    for (const [ev, fn, opt] of listeners) {
      el.addEventListener(ev, fn, opt)
    }
    globalThis.addEventListener('blur', onBlur)
    return () => {
      for (const [ev, fn] of listeners) {
        el.removeEventListener(ev, fn)
      }
      globalThis.removeEventListener('blur', onBlur)
      if (dragResetTimerRef.current) {
        globalThis.clearTimeout(dragResetTimerRef.current)
      }
    }
  }, [containerRef, gameStateRef])

  return { panOffsetRef, zoomRef, dragMovedRef }
}
