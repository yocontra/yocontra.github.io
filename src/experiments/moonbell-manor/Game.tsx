import { Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing'
import { Physics } from '@react-three/rapier'
import { ToneMappingMode } from 'postprocessing'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ACESFilmicToneMapping, Color, PCFShadowMap, WebGLRenderer } from 'three'
import { getHostBridge } from '../shared/host/bridge.ts'
import { isCoarsePointer } from '../shared/platform/device.ts'
import { attachWebGlContextLossReporter, canCreateWebGLContext } from '../shared/platform/webgl.ts'
import { CanvasErrorBoundary, WebGlUnavailableFallback } from '../shared/ui/WebGlBoundary.tsx'
import { getMapLayout } from './config/maps.ts'
import { getConfig } from './config/rules.ts'
import { type ControlMode, useInput } from './platform/input.ts'
import { NightSky } from './scene/environment/NightSky.tsx'
import { preloadMoonbellCoreModels } from './scene/modelLoader.ts'
import { SunLight } from './scene/props/KeepsakeAndSun.tsx'
import { SceneController } from './scene/SceneController.tsx'
import type { GameProps } from './scene/SceneWorld.tsx'
import { INITIAL_CAMERA } from './scene/sceneEffects.ts'

type Lf = [
  'circle' | 'rect' | 'ring',
  number,
  string,
  number | [number, number, number],
  [number, number, number],
  [number, number, number]?,
]
/** The room as brass, glass and polish see it: dark, with small warm lamps and tall cool windows. */
const LIGHTFORMERS: Lf[] = [
  ['rect', 5, '#ffc37a', [1.3, 1.7, 1], [-5, 2, -9.5]],
  ['rect', 5, '#ffc37b', [1.3, 1.7, 1], [5, 2, -9.5]],
  ['rect', 5, '#ffc37c', [1.3, 1.7, 1], [-9.5, 2.2, 3]],
  ['rect', 5, '#ffc37d', [1.3, 1.7, 1], [9.5, 2.2, 3]],
  ['rect', 2.6, '#8fb4ff', [2.4, 4.8, 1], [-9.5, 3, -4]],
  ['rect', 2.6, '#8fb4fe', [2.4, 4.8, 1], [9.5, 3, -4]],
  ['circle', 4, '#ffd9a0', 2.6, [2, 9, 3]],
  ['rect', 0.3, '#78523c', [16, 16, 1], [0, -5, 0], [Math.PI / 2, 0, 0]],
]

type CanvasGlFactory = Extract<
  NonNullable<React.ComponentProps<typeof Canvas>['gl']>,
  (...a: never[]) => unknown
>
const GL_OPTS: WebGLContextAttributes = {
  alpha: false,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
}

// Report when the suspended world has painted, so that it can fade in.
function FirstFrame({ onRendered }: { onRendered: (ready: true) => void }) {
  const frames = useRef(0)
  const done = useRef<boolean>(false)
  useFrame(() => {
    if (done.current) {
      return
    }
    frames.current += 1
    if (frames.current >= 3) {
      done.current = true
      requestAnimationFrame(() => onRendered(true))
    }
  })
  return null
}

/** Thin Moonbell Manor 3D canvas wrapper with WebGL boundary, lighting, physics, and postprocessing. */
export const Game = React.memo(function GameInner({
  sceneKey,
  onRendered,
  onMode,
  externalInputRef,
  ...sceneProps
}: GameProps & {
  onMode: (mode: ControlMode) => void
  sceneKey: number
  onRendered: (ready: true) => void
}) {
  const { gameStatus, shiftLevel, isPaused, dailyProfile } = sceneProps
  const containerRef = useRef<HTMLDivElement>(null)
  const glCleanupRef = useRef<(() => void) | null>(null)
  const inputRef = useInput(containerRef, {
    onMode,
    enabled: gameStatus === 'PLAYING' && !isPaused,
    externalInputRef,
  })
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext)

  useEffect(() => {
    preloadMoonbellCoreModels()
    return () => {
      glCleanupRef.current?.()
      glCleanupRef.current = null
    }
  }, [])
  const isMobileDevice = useMemo(() => isCoarsePointer(), [])
  const deviceDpr = useMemo(
    () =>
      typeof globalThis.window === 'undefined'
        ? 1
        : Math.max(1, globalThis.window.devicePixelRatio || 1),
    [],
  )

  const activeLayout = getMapLayout(shiftLevel || 1)
  const sceneBgColor = useMemo(
    () => new Color(activeLayout.skyTint || dailyProfile.skyTint || getConfig('backgroundColor')),
    [activeLayout.skyTint, dailyProfile.skyTint],
  )

  const createGlRenderer = useCallback<CanvasGlFactory>((defaultProps) => {
    try {
      const context =
        !defaultProps.context && defaultProps.canvas instanceof HTMLCanvasElement
          ? (defaultProps.canvas.getContext('webgl2', GL_OPTS) ?? undefined)
          : undefined
      const renderer = new WebGLRenderer({
        ...defaultProps,
        ...(context ? { context } : {}),
        ...GL_OPTS,
      })
      glCleanupRef.current?.()
      glCleanupRef.current = attachWebGlContextLossReporter(renderer.domElement, 'moonbell-manor')
      globalThis.requestAnimationFrame(() => getHostBridge().notifyFirstFrame('moonbell-manor'))
      renderer.setPixelRatio(Math.max(1, globalThis.window.devicePixelRatio || 1))
      renderer.toneMapping = ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.18
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = PCFShadowMap
      return renderer
    } catch (err) {
      console.error(err)
      getHostBridge().reportError({
        gameId: 'moonbell-manor',
        source: 'startup',
        message: err instanceof Error ? err.message : String(err),
        fatal: true,
      })
      setWebGlAvailable(false)
      // R3F accepts an async gl factory at runtime. A never-settling renderer
      // keeps the failed canvas inert while the WebGL fallback UI renders.
      return new Promise<never>(() => {
        /* inert fallback */
      }) as never
    }
  }, [])

  return (
    <div ref={containerRef} className="relative w-full h-full canvas-wrapper">
      {webGlAvailable ? (
        <CanvasErrorBoundary
          gameId="moonbell-manor"
          title="Moonbell Manor"
          bgColor={activeLayout.skyTint}
          accentColor="#d4af37"
        >
          <Canvas
            shadows="soft"
            dpr={deviceDpr}
            camera={INITIAL_CAMERA}
            gl={createGlRenderer}
            scene={{ background: sceneBgColor }}
            style={{ width: '100%', height: '100%' }}
          >
            <NightSky open={sceneProps.gameStatus === 'START'} tint={activeLayout.skyTint} />
            <React.Suspense fallback={null}>
              <Environment resolution={isMobileDevice ? 64 : 128} frames={1}>
                {LIGHTFORMERS.map(([form, intensity, color, scale, position, rotation]) => (
                  <Lightformer
                    key={color}
                    {...{ form, intensity, color, scale, position, rotation }}
                  />
                ))}
              </Environment>
              <ambientLight
                color={getConfig('ambientColor')}
                intensity={getConfig('ambientIntensity')}
              />
              <SunLight isMobileDevice={isMobileDevice} />
              <hemisphereLight
                color={getConfig('hemiSkyColor')}
                groundColor={getConfig('hemiGroundColor')}
                intensity={getConfig('hemiIntensity')}
              />
              <Physics
                gravity={[0, getConfig('gravity'), 0]}
                timeStep={1 / 60}
                interpolate
                paused={isPaused || gameStatus !== 'PLAYING'}
              >
                <FirstFrame onRendered={onRendered} />
                <SceneController key={sceneKey} {...sceneProps} inputRef={inputRef} />
              </Physics>
              {isMobileDevice ? null : (
                <EffectComposer multisampling={4} enableNormalPass={false}>
                  {/* Furniture and guests stand on the floor: creases and contacts get dark. */}
                  <N8AO aoRadius={0.8} distanceFalloff={0.5} intensity={4} quality="medium" />
                  <Bloom
                    luminanceThreshold={1.15}
                    luminanceSmoothing={0.6}
                    intensity={0.34}
                    mipmapBlur
                  />
                  <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
                  <Vignette eskil={false} offset={0.24} darkness={0.34} />
                </EffectComposer>
              )}
            </React.Suspense>
          </Canvas>
          {isMobileDevice ? (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at center, transparent 50%, rgba(14, 9, 28, 0.24) 100%)',
              }}
            />
          ) : null}
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback
          title="Moonbell Manor"
          bgColor={activeLayout.skyTint}
          accentColor="#d4af37"
        />
      )}
    </div>
  )
})
