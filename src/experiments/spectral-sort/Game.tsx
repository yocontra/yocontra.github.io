import { Canvas, useFrame, useThree } from '@react-three/fiber'
import React, { type ComponentProps, memo, useCallback, useEffect, useRef, useState } from 'react'
import { PCFShadowMap, type PerspectiveCamera, WebGLRenderer } from 'three'
import { getHostBridge } from '../shared/host/bridge.ts'
import { isCoarsePointer } from '../shared/platform/device.ts'
import { attachWebGlContextLossReporter, canCreateWebGLContext } from '../shared/platform/webgl.ts'
import { CanvasErrorBoundary, WebGlUnavailableFallback } from '../shared/ui/WebGlBoundary.tsx'
import { director } from './platform/director.ts'
import { useAim } from './platform/input.ts'
import { Quality } from './platform/quality.ts'
import { loadLibrary } from './scene/library.ts'
import { Picture } from './scene/Picture.tsx'
import { World } from './scene/world.ts'
import { WorldLabels } from './ui/WorldLabels.tsx'

const TITLE = 'Spectral Sort'
const ID = 'spectral-sort'
const DARK = '#0d0912'
const SCREEN = Math.min(globalThis.screen?.width ?? 1024, globalThis.screen?.height ?? 768)
const COMPACT = isCoarsePointer() && SCREEN <= 560
const SHADOW = COMPACT ? 1024 : 2048
const BEST_RATIO = Math.min(globalThis.devicePixelRatio ?? 1, COMPACT ? 1.75 : 2)

type Fn<T> = T extends (...a: infer A) => infer R ? (...a: A) => R : never
type GlFactory = Fn<NonNullable<ComponentProps<typeof Canvas>['gl']>>

interface SceneProps {
  readonly onRendered: () => void
  readonly onRatio: (ratio: number) => void
}

/** Joins the game to the frames of the canvas. */
function Scene({ onRendered, onRatio }: SceneProps) {
  const library = React.use(loadLibrary())
  const { gl, scene, camera } = useThree()
  const [world] = useState(
    () => new World(gl, scene, camera as PerspectiveCamera, library, SHADOW, COMPACT),
  )
  const [quality] = useState(() => new Quality(BEST_RATIO))
  const drawn = useRef<boolean>(false)
  useEffect(() => {
    director.attach(world)
    return () => director.detach()
  }, [world])
  useEffect(() => {
    if (import.meta.env.DEV) {
      Reflect.set(globalThis, '__spectral', { director, world, gl, quality })
    }
  }, [world, gl, quality])
  useFrame((_, dt) => {
    if (!Reflect.get(globalThis, '__spectralFrozen')) {
      director.frame(dt)
    }
    if (!world.ready) {
      quality.rest()
    } else if (quality.frame(dt)) {
      onRatio(quality.ratio)
    }
    if (!drawn.current && world.ready) {
      drawn.current = true
      requestAnimationFrame(onRendered)
    }
  })
  return <primitive object={world.group} />
}

function insets(probe: HTMLElement) {
  const s = getComputedStyle(probe)
  const n = (v: string) => Number.parseFloat(v) || 0
  return {
    top: n(s.paddingTop),
    right: n(s.paddingRight),
    bottom: n(s.paddingBottom),
    left: n(s.paddingLeft),
  }
}

/** It has no part in the score, so a new score does not touch the canvas. */
export const Game = memo(({ onRendered }: { readonly onRendered: () => void }) => {
  const [ratio, setRatio] = useState(BEST_RATIO)
  const box = useRef<HTMLDivElement>(null)
  const probe = useRef<HTMLDivElement>(null)
  const cleanup = useRef<(() => void) | null>(null)
  const [available, setAvailable] = useState(canCreateWebGLContext)
  useAim(box)

  useEffect(() => () => cleanup.current?.(), [])
  useEffect(() => {
    const el = box.current
    if (!el) {
      return
    }
    const measure = () => {
      if (probe.current) {
        director.resize(el.clientWidth, el.clientHeight, insets(probe.current))
      }
    }
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    measure()
    return () => watch.disconnect()
  }, [])

  const createGl = useCallback<GlFactory>((defaults) => {
    try {
      const renderer = new WebGLRenderer({
        ...defaults,
        alpha: false,
        antialias: false,
        powerPreference: 'high-performance',
      })
      cleanup.current?.()
      cleanup.current = attachWebGlContextLossReporter(renderer.domElement, ID)
      globalThis.requestAnimationFrame(() => getHostBridge().notifyFirstFrame(ID))
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = PCFShadowMap
      return renderer
    } catch (err) {
      console.error(err)
      getHostBridge().reportError({
        gameId: ID,
        source: 'startup',
        message: err instanceof Error ? err.message : String(err),
        fatal: true,
      })
      setAvailable(false)
      return new Promise<never>(() => undefined) as never
    }
  }, [])

  return (
    <div ref={box} className="sp-canvas">
      <div ref={probe} className="sp-insets" aria-hidden="true" />
      {available ? (
        <CanvasErrorBoundary gameId={ID} title={TITLE} bgColor={DARK}>
          <Canvas shadows dpr={ratio} gl={createGl} flat={true}>
            <color attach="background" args={[DARK]} />
            <React.Suspense fallback={null}>
              <Scene onRendered={onRendered} onRatio={setRatio} />
              <Picture />
            </React.Suspense>
          </Canvas>
          <WorldLabels />
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback title={TITLE} bgColor={DARK} />
      )}
    </div>
  )
})
