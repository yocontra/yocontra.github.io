import { Canvas, useFrame } from '@react-three/fiber'
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ACESFilmicToneMapping, PCFShadowMap, WebGLRenderer } from 'three'
import { getHostBridge } from '../shared/host/bridge.ts'
import { attachWebGlContextLossReporter, canCreateWebGLContext } from '../shared/platform/webgl.ts'
import { CanvasErrorBoundary, WebGlUnavailableFallback } from '../shared/ui/WebGlBoundary.tsx'
import { BIOME_PALETTES } from './config/biomes.ts'
import { getMapForLevel } from './config/maps.ts'
import { getConfig } from './config/rules.ts'
import { type ControlMode, type InputPulse, useInput } from './platform/input.ts'
import { openingPan, openingZoom } from './scene/cameraPose.ts'
import { IS_COMPACT_MOBILE_GPU } from './scene/mobileProfile.ts'
import { SceneController, SceneLighting, ScenePostProcessing } from './scene/SceneController.tsx'
import type { GameProps } from './scene/sceneTypes.ts'
import { clampZoom, useCanvasGestures } from './scene/useCanvasGestures.ts'

type Fn<T> = T extends (...a: infer A) => infer R ? (...a: A) => R : never
type CanvasGlFactory = Fn<NonNullable<React.ComponentProps<typeof Canvas>['gl']>>

const CANVAS_DPR: [number, number] = [1, 4]
const SHADOW_MAP_SIZE: [number, number] = IS_COMPACT_MOBILE_GPU ? [1024, 1024] : [2048, 2048]
const CANVAS_CAMERA = {
  fov: getConfig('fov'),
  near: 0.5,
  far: 220,
  position: [getConfig('cameraX'), getConfig('cameraY'), getConfig('cameraZ')] as [
    number,
    number,
    number,
  ],
}

// Keep the server-rendered crest until the suspended world has painted.
function FirstFrame({ onRendered }: { onRendered?: (ready: true) => void }) {
  const queued = useRef<boolean>(false)
  useFrame(() => {
    if (queued.current) {
      return
    }
    queued.current = true
    requestAnimationFrame(() => onRendered?.(true))
  })
  return null
}

export function Game({
  onRendered,
  onMode,
  onPulse,
  matchKey,
  ...props
}: GameProps & {
  /** A new value starts a new match. The canvas and its GPU assets stay. */
  matchKey: number
  onRendered?: (ready: true) => void
  onMode?: (mode: ControlMode) => void
  onPulse?: (pulse: InputPulse) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const glCleanupRef = useRef<(() => void) | null>(null)
  const inputRef = useInput(containerRef, {
    onMode,
    onPulse,
    enabled: props.gameState.status === 'PLAYING' && !props.isPaused,
    externalInputRef: props.externalInputRef,
  })
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext)

  useEffect(
    () => () => {
      glCleanupRef.current?.()
      glCleanupRef.current = null
    },
    [],
  )

  const { panOffsetRef, zoomRef, dragMovedRef } = useCanvasGestures({
    containerRef,
    isPaused: props.isPaused,
    gameStateRef: props.gameStateRef,
  })
  const titleSeenRef = useRef(false)

  const createGlRenderer = useCallback<CanvasGlFactory>((defaultProps) => {
    try {
      const glOpts: WebGLContextAttributes = {
        alpha: false,
        antialias: IS_COMPACT_MOBILE_GPU,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      }
      const context =
        !defaultProps.context && defaultProps.canvas instanceof HTMLCanvasElement
          ? (defaultProps.canvas.getContext('webgl2', glOpts) ?? undefined)
          : undefined
      const renderer = new WebGLRenderer({
        ...defaultProps,
        ...(context ? { context } : {}),
        ...glOpts,
      })
      glCleanupRef.current?.()
      glCleanupRef.current = attachWebGlContextLossReporter(renderer.domElement, 'spirit-siege')
      globalThis.requestAnimationFrame(() => getHostBridge().notifyFirstFrame('spirit-siege'))
      renderer.setPixelRatio(globalThis.devicePixelRatio || 1)
      renderer.toneMapping = ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.2
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = PCFShadowMap
      return renderer
    } catch (err) {
      console.error(err)
      getHostBridge().reportError({
        gameId: 'spirit-siege',
        source: 'startup',
        message: err instanceof Error ? err.message : String(err),
        fatal: true,
      })
      setWebGlAvailable(false)
      return new Promise<never>(() => undefined) as never
    }
  }, [])

  const activeMap = useMemo(
    () => getMapForLevel(props.gameState.level, props.dailyTwist),
    [props.gameState.level, props.dailyTwist],
  )
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new match resets the view.
  useLayoutEffect(() => {
    panOffsetRef.current = { x: 0, z: 0 }
    dragMovedRef.current = false
    const container = containerRef.current
    if (!container) {
      return
    }
    // The canvas fills this container, which is shorter than the window by the HUD header.
    const openingView = () => {
      const size = { width: container.clientWidth, height: container.clientHeight }
      return { pan: openingPan(activeMap, size), zoom: openingZoom(activeMap, size) }
    }
    let fitted = openingView()
    zoomRef.current = fitted.zoom
    panOffsetRef.current.z = fitted.pan
    // A turned phone or a resized window keeps the player's view relative to the new fit.
    const observer = new ResizeObserver(() => {
      const next = openingView()
      zoomRef.current = clampZoom((zoomRef.current * next.zoom) / fitted.zoom)
      panOffsetRef.current.z += next.pan - fitted.pan
      fitted = next
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [matchKey, activeMap, panOffsetRef, zoomRef, dragMovedRef])
  const activeBiome = BIOME_PALETTES[activeMap.biome]
  const bgColor = activeBiome.fogColor
  const [fogNear, fogFar] = props.dailyTwist === 'foggy_night' ? [24, 52] : [32, 68]

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full canvas-wrapper touch-none select-none"
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
    >
      {webGlAvailable ? (
        <CanvasErrorBoundary gameId="spirit-siege" title="Spirit Siege" bgColor={bgColor}>
          <Canvas
            shadows="percentage"
            dpr={CANVAS_DPR}
            camera={CANVAS_CAMERA}
            gl={createGlRenderer}
            className="w-full h-full block"
          >
            <color attach="background" args={[bgColor]} />
            <fog attach="fog" args={[bgColor, fogNear, fogFar]} />
            <React.Suspense fallback={null}>
              <SceneLighting activeBiome={activeBiome} shadowMapSize={SHADOW_MAP_SIZE} />
              <FirstFrame onRendered={onRendered} />
              <SceneController
                key={matchKey}
                {...props}
                titleSeenRef={titleSeenRef}
                inputRef={inputRef}
                panOffsetRef={panOffsetRef}
                zoomRef={zoomRef}
                dragMovedRef={dragMovedRef}
                baseFogNear={fogNear}
                baseFogFar={fogFar}
              />
              {IS_COMPACT_MOBILE_GPU ? null : <ScenePostProcessing />}
            </React.Suspense>
          </Canvas>
          {IS_COMPACT_MOBILE_GPU ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at center, transparent 62%, rgba(8, 12, 26, 0.28) 100%)',
              }}
            />
          ) : null}
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback title="Spirit Siege" bgColor={bgColor} />
      )}
    </div>
  )
}
