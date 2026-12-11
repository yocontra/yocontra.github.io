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

const EMPTY_DRAG: DragState = { id: null, startX: 0, startY: 0, lastX: 0, lastY: 0, moved: false }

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
  const dragResetTimerRef = useRef<number>(0)
  const dragRef = useRef<DragState>({ ...EMPTY_DRAG })
  const isPausedRef = useRef(isPaused)
  isPausedRef.current = isPaused

  useEffect(() => {
    const el = containerRef.current
    if (!el) {
      return
    }
    const twoPointerDist = () => {
      const [p0, p1] = Array.from(activePointersRef.current.values())
      return p0 && p1 ? Math.hypot(p0.x - p1.x, p0.y - p1.y) : null
    }
    const addZoom = (d: number) => {
      zoomRef.current = MathUtils.clamp(zoomRef.current + d, 0.62, 1.32)
    }
    const clearDrag = (clearPointers = false) => {
      if (clearPointers) {
        activePointersRef.current.clear()
        pinchDistRef.current = null
      }
      dragRef.current.id = null
      dragMovedRef.current = false
    }
    const onWheel = (e: WheelEvent) => {
      if (isPausedRef.current || gameStateRef.current.status !== 'PLAYING') {
        return
      }
      e.preventDefault()
      addZoom(
        Math.sign(e.deltaY) * Math.min(80, Math.abs(e.deltaY)) * (e.ctrlKey ? 0.0055 : 0.0012),
      )
    }
    const onContextMenu = (e: MouseEvent) => e.preventDefault()
    const onPointerDown = (e: PointerEvent) => {
      if (isPausedRef.current || gameStateRef.current.status !== 'PLAYING') {
        return
      }
      if (dragResetTimerRef.current) {
        globalThis.clearTimeout(dragResetTimerRef.current)
        dragResetTimerRef.current = 0
      }
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (activePointersRef.current.size === 2) {
        pinchDistRef.current = twoPointerDist()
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
    const applyPanDrag = (e: PointerEvent, d: DragState) => {
      const threshold = e.pointerType === 'touch' ? 14 : 6
      if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < threshold) {
        return
      }
      const panScale = (e.pointerType === 'touch' ? 0.032 : 0.026) * zoomRef.current
      panOffsetRef.current.x = MathUtils.clamp(
        panOffsetRef.current.x - (e.clientX - d.lastX) * panScale,
        -13,
        13,
      )
      panOffsetRef.current.z = MathUtils.clamp(
        panOffsetRef.current.z - (e.clientY - d.lastY) * panScale,
        -8.5,
        8.5,
      )
      d.moved = true
      dragMovedRef.current = true
      ;[d.lastX, d.lastY] = [e.clientX, e.clientY]
    }
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.buttons === 0 && dragRef.current.id === e.pointerId) {
        activePointersRef.current.delete(e.pointerId)
        return clearDrag()
      }
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      }
      if (activePointersRef.current.size === 2) {
        const dist = twoPointerDist()
        if (dist !== null) {
          if (pinchDistRef.current && dist > 10) {
            addZoom((pinchDistRef.current - dist) * 0.0032)
          }
          pinchDistRef.current = dist
        }
        dragMovedRef.current = true
        return
      }
      if (dragRef.current.id === e.pointerId) {
        applyPanDrag(e, dragRef.current)
      }
    }
    const releasePointer = (pointerId: number, delayed: boolean) => {
      activePointersRef.current.delete(pointerId)
      if (activePointersRef.current.size < 2) {
        pinchDistRef.current = null
      }
      if (dragRef.current.id !== pointerId) {
        return
      }
      if (!delayed) {
        return clearDrag()
      }
      dragRef.current.id = null
      if (dragResetTimerRef.current) {
        globalThis.clearTimeout(dragResetTimerRef.current)
      }
      dragResetTimerRef.current = globalThis.setTimeout(() => {
        dragMovedRef.current = false
        dragResetTimerRef.current = 0
      }, 50)
    }
    const onBlur = () => clearDrag(true)
    const listeners: [string, EventListener, AddEventListenerOptions?][] = [
      ['wheel', onWheel as EventListener, { passive: false }],
      ['contextmenu', onContextMenu as EventListener],
      ['pointerdown', onPointerDown as EventListener],
      ['pointermove', onPointerMove as EventListener],
      ['pointerup', ((e: PointerEvent) => releasePointer(e.pointerId, true)) as EventListener],
      ['pointercancel', ((e: PointerEvent) => releasePointer(e.pointerId, false)) as EventListener],
    ]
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
