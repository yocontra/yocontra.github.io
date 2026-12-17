import { Canvas, useFrame } from '@react-three/fiber'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ACESFilmicToneMapping, PCFShadowMap, WebGLRenderer } from 'three'
import { getHostBridge } from '../shared/host/bridge.ts'
import { isCoarsePointer } from '../shared/platform/device.ts'
import { attachWebGlContextLossReporter, canCreateWebGLContext } from '../shared/platform/webgl.ts'
import { CanvasErrorBoundary, WebGlUnavailableFallback } from '../shared/ui/WebGlBoundary.tsx'
import { BIOME_PALETTES } from './config/biomes.ts'
import { getMapForLevel } from './config/maps.ts'
import { getConfig } from './config/rules.ts'
import { type ControlMode, type InputPulse, useInput } from './platform/input.ts'
import { SceneController, SceneLighting, ScenePostProcessing } from './scene/SceneController.tsx'
import type { GameProps } from './scene/sceneTypes.ts'
import { useCanvasGestures } from './scene/useCanvasGestures.ts'

const SCREEN_W = globalThis.screen?.width ?? globalThis.innerWidth ?? 1024
const SCREEN_H = globalThis.screen?.height ?? globalThis.innerHeight ?? 768
const IS_COMPACT_MOBILE_GPU = isCoarsePointer() && Math.min(SCREEN_W, SCREEN_H) <= 560

type Fn<T> = T extends (...a: infer A) => infer R ? (...a: A) => R : never
type CanvasGlFactory = Fn<NonNullable<React.ComponentProps<typeof Canvas>['gl']>>

const CANVAS_DPR: [number, number] = IS_COMPACT_MOBILE_GPU ? [1, 1.5] : [1, 2]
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
  ...props
}: GameProps & {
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

  const createGlRenderer = useCallback<CanvasGlFactory>((defaultProps) => {
    try {
      const glOpts: WebGLContextAttributes = {
        alpha: false,
        antialias: false,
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
      renderer.toneMapping = ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.0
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
  const activeBiome = BIOME_PALETTES[activeMap.biome]
  const bgColor = activeBiome.fogColor
  const [fogNear, fogFar] = props.dailyTwist === 'foggy_night' ? [28, 66] : [44, 96]

  return (
    <div
      ref={containerRef}
      className="w-full h-full canvas-wrapper touch-none select-none"
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
    >
      {webGlAvailable ? (
        <CanvasErrorBoundary gameId="spirit-siege" title="Spirit Siege" bgColor={bgColor}>
          <Canvas
            shadows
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
                {...props}
                inputRef={inputRef}
                panOffsetRef={panOffsetRef}
                zoomRef={zoomRef}
                dragMovedRef={dragMovedRef}
                baseFogNear={fogNear}
                baseFogFar={fogFar}
              />
              <ScenePostProcessing />
            </React.Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback title="Spirit Siege" bgColor={bgColor} />
      )}
    </div>
  )
}
