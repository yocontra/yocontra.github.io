import { Environment, Lightformer } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { Physics } from '@react-three/rapier'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ACESFilmicToneMapping, Color, PCFShadowMap, WebGLRenderer } from 'three'
import { getHostBridge } from '../shared/host/bridge.ts'
import { isCoarsePointer } from '../shared/platform/device.ts'
import {
  attachWebGlContextLossReporter,
  CanvasErrorBoundary,
  canCreateWebGLContext,
  WebGlUnavailableFallback,
} from '../shared/ui/WebGlBoundary.tsx'
import { getMapLayout } from './config/maps.ts'
import { getConfig } from './config/rules.ts'
import { useInput } from './platform/input.ts'
import { INITIAL_CAMERA } from './scene/cameraRig.ts'
import { SunLight } from './scene/props/KeepsakeAndSun.tsx'
import { SceneController } from './scene/SceneController.tsx'
import type { GameProps } from './scene/sceneTypes.ts'

/** The function form of R3F's `gl` prop (excluding a pre-built renderer). */
type FunctionMember<T> = T extends (...args: infer Args) => infer Result
  ? (...args: Args) => Result
  : never
type CanvasGlFactory = FunctionMember<NonNullable<React.ComponentProps<typeof Canvas>['gl']>>

/** Thin Moonbell Manor 3D canvas wrapper with WebGL boundary, lighting, physics, and postprocessing. */
export const Game = React.memo(function GameInner({
  gameStatus,
  shiftLevel,
  setGameState,
  gameStateRef,
  externalInputRef,
  touchRef,
  isPaused,
  onToggleMenu,
  upgrades,
  activeRelic,
  moonCycle,
  dailyProfile,
  assistOnRef,
  onHudUpdate,
  onShiftComplete,
  onContractEvent,
  onLaunchCountdown,
}: GameProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const glCleanupRef = useRef<(() => void) | null>(null)
  const inputRef = useInput(containerRef, { enabled: true, externalInputRef })
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext)
  const [postEnabled, setPostEnabled] = useState(false)

  useEffect(
    () => () => {
      glCleanupRef.current?.()
      glCleanupRef.current = null
    },
    [],
  )
  const isMobileDevice = useMemo(() => isCoarsePointer(), [])
  const dprRange = useMemo<[number, number]>(
    () => (isMobileDevice ? [1, 1.75] : [1, 2]),
    [isMobileDevice],
  )

  const activeLayout = getMapLayout(shiftLevel || 1)
  const sceneBgColor = useMemo(
    () => new Color(activeLayout.skyTint || dailyProfile.skyTint || getConfig('backgroundColor')),
    [activeLayout.skyTint, dailyProfile.skyTint],
  )
  const sceneProps = useMemo(() => ({ background: sceneBgColor }), [sceneBgColor])

  const createGlRenderer = useCallback<CanvasGlFactory>((defaultProps) => {
    try {
      const context =
        !defaultProps.context && defaultProps.canvas instanceof HTMLCanvasElement
          ? (defaultProps.canvas.getContext('webgl2', {
              alpha: false,
              antialias: true,
              powerPreference: 'high-performance',
              preserveDrawingBuffer: false,
            }) ?? undefined)
          : undefined
      const renderer = new WebGLRenderer({
        ...defaultProps,
        ...(context ? { context } : {}),
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      })
      glCleanupRef.current?.()
      glCleanupRef.current = attachWebGlContextLossReporter(renderer.domElement, 'moonbell-manor')
      globalThis.requestAnimationFrame(() => setPostEnabled(true))
      globalThis.requestAnimationFrame(() => getHostBridge().notifyFirstFrame('moonbell-manor'))
      renderer.toneMapping = ACESFilmicToneMapping
      renderer.toneMappingExposure = 0.88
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
    <div ref={containerRef} className="w-full h-full canvas-wrapper">
      {webGlAvailable ? (
        <CanvasErrorBoundary
          gameId="moonbell-manor"
          title="Moonbell Manor"
          bgColor={activeLayout.skyTint}
          accentColor="#d4af37"
        >
          <Canvas
            shadows="soft"
            dpr={dprRange}
            camera={INITIAL_CAMERA}
            gl={createGlRenderer}
            scene={sceneProps}
            style={{ width: '100%', height: '100%' }}
          >
            <fog attach="fog" args={[activeLayout.skyTint, 18, 46]} />
            <React.Suspense fallback={null}>
              <Environment resolution={128} frames={1}>
                {/* Warm candlelight overhead dome so brass, copper & silver gleam cleanly */}
                <Lightformer
                  form="circle"
                  intensity={1.25}
                  color="#f0c890"
                  scale={7}
                  position={[6, 10, 6]}
                />
                {/* Cool silver-blue moonlit side fill for metallic rim definition */}
                <Lightformer
                  form="rect"
                  intensity={1.05}
                  color="#7ba4e8"
                  scale={[12, 6, 1]}
                  position={[-7, 7, -9]}
                />
                {/* Warm hearth bounce reflection ring */}
                <Lightformer
                  form="ring"
                  intensity={0.9}
                  color="#d97706"
                  scale={6}
                  position={[0, 4, -8]}
                />
                {/* Soft plum manor floor bounce */}
                <Lightformer
                  form="rect"
                  intensity={0.55}
                  color="#4e2a7a"
                  scale={[16, 16, 1]}
                  rotation={[Math.PI / 2, 0, 0]}
                  position={[0, -5, 0]}
                />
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
                <SceneController
                  gameStatus={gameStatus}
                  shiftLevel={shiftLevel}
                  setGameState={setGameState}
                  inputRef={inputRef}
                  touchRef={touchRef}
                  gameStateRef={gameStateRef}
                  isPaused={isPaused}
                  onToggleMenu={onToggleMenu}
                  upgrades={upgrades}
                  activeRelic={activeRelic}
                  moonCycle={moonCycle}
                  dailyProfile={dailyProfile}
                  assistOnRef={assistOnRef}
                  onHudUpdate={onHudUpdate}
                  onShiftComplete={onShiftComplete}
                  onContractEvent={onContractEvent}
                  onLaunchCountdown={onLaunchCountdown}
                />
              </Physics>

              {/* Hardware WebGL2 MSAA + Bloom + Vignette (deferred 1 frame so first paint never stalls) */}
              {postEnabled ? (
                <EffectComposer multisampling={isMobileDevice ? 2 : 4} enableNormalPass={false}>
                  <Bloom
                    luminanceThreshold={1.45}
                    luminanceSmoothing={0.85}
                    intensity={0.26}
                    mipmapBlur
                  />
                  <Vignette eskil={false} offset={0.18} darkness={0.48} />
                </EffectComposer>
              ) : null}
            </React.Suspense>
          </Canvas>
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
