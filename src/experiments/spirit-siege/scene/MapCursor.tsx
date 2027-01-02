import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useRef } from 'react'
import type { ArrowKey, InputSnapshot } from '../platform/input.ts'
import { createArrowRepeat, nextOpenTile, type Way } from '../simulation/cursor.ts'
import type { MapTileLayout } from '../types.ts'
import { isSideView, screenToGround } from './cameraPose.ts'

const SCREEN: Record<ArrowKey, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
const TILE = 2

type Ground = (point: { x: number; y: number; z: number }, cursor: true) => void

/** Moves between the building places with the arrow keys or a D-pad. */
export function MapCursor(p: {
  inputRef: RefObject<InputSnapshot>
  layout: MapTileLayout
  start: Way | null
  enabled: boolean
  aiming: boolean
  onMove: Ground
  onAct: Ground
}) {
  const size = useThree((state) => state.size)
  const at = useRef<Way | null>(null)
  const acts = useRef(p.inputRef.current.acts)
  const repeat = useRef(createArrowRepeat())

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new map starts without a cursor
  useEffect(() => {
    at.current = null
  }, [p.layout])
  useEffect(() => {
    const hide = () => {
      at.current = null
    }
    globalThis.addEventListener('pointermove', hide)
    return () => globalThis.removeEventListener('pointermove', hide)
  }, [])

  useFrame((_, dt) => {
    const input = p.inputRef.current
    const act = input.acts !== acts.current
    acts.current = input.acts
    const key = p.enabled ? (input.arrows[0] ?? '') : ''
    const step = repeat.current(key, dt)
    if (!p.enabled) {
      return
    }
    if (step && key) {
      const [right, down] = SCREEN[key]
      const ground = screenToGround(right, down, isSideView(size.width, size.height))
      const way = { col: Math.sign(ground.x), row: Math.sign(ground.z) }
      const from = at.current
      if (!from) {
        // The first arrow shows the cursor where it stands.
        at.current = p.start
      } else if (p.aiming) {
        // The Shock Bell rings anywhere, so its aim goes tile by tile.
        at.current = {
          col: Math.max(-8, Math.min(8, from.col + way.col)),
          row: Math.max(-5, Math.min(5, from.row + way.row)),
        }
      } else {
        at.current = nextOpenTile(p.layout, from, way) ?? from
      }
    }
    if (act && !at.current) {
      at.current = p.start
    }
    if (!at.current) {
      return
    }
    const point = { x: at.current.col * TILE, y: 0, z: at.current.row * TILE }
    p.onMove(point, true)
    if (act) {
      p.onAct(point, true)
    }
  })
  return null
}
