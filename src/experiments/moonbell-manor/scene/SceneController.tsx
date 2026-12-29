import { useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { type Camera, PerspectiveCamera } from 'three'
import { formatNumber } from '../../shared/utils/format.ts'
import { getMapLayout } from '../config/maps.ts'
import { getConfig } from '../config/rules.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics, isBodyAlive, toVec3 } from '../platform/haptics.ts'
import { consumeInput, type InputSnapshot } from '../platform/input.ts'
import { computeNeededTeaMap, findBlessableTrayIndex } from '../simulation/orders.ts'
import { getShiftConfig } from '../simulation/shiftState.ts'
import type { GameState } from '../types.ts'
import type { TouchState } from '../ui/TouchControls.tsx'
import { computeCameraRig } from './cameraRig.ts'
import { evaluateContextTarget } from './contextPreview.ts'
import { executeContextAction, performBellPing } from './InteractionHandlers.ts'
import { stepPlayerDashAndEcto, stepPlayerMovement } from './playerMovement.ts'
import { useVictorianChairAssets } from './props/ChairAndTray.tsx'
import {
  createInitialChairProps,
  createInitialRenderState,
  createSceneRefs,
  type SceneActionContext,
  type SceneContextPreview,
  type SceneControllerProps,
  type SceneRenderState,
  SceneWorld,
} from './SceneWorld.tsx'
import { setToast, tickTransientEffects, updateSceneCamera } from './sceneEffects.ts'
import {
  checkShiftEnd,
  continueLostShift,
  spawnPatronOrder,
  stepBonusMotes,
  stepClockSurgeAndWitchingHour,
  stepFamiliarAi,
  syncHudTelemetry,
} from './shiftEndAndFamiliar.ts'
import { stepAmbientHaunts, stepPatronOrders } from './shiftPatrons.ts'

interface StepFrameParams {
  ctx: SceneActionContext
  delta: number
  elapsedTime: number
  input: InputSnapshot
  touch: TouchState
  gameStateRef: { current: GameState }
  isPaused: boolean
  camera: Camera
  viewportWidth: number
  viewportHeight: number
}

const PREVIEW_MAP = [
  ['nearId', 'prevNearby', 'nearbyTableId'],
  ['teaHighlight', 'prevTeaTarget', 'activeTeaTarget'],
  ['hearthHighlight', 'prevHearthTarget', 'hearthTargetActive'],
  ['spillHighlight', 'prevTargetedSpill', 'targetedSpillId'],
  ['hauntedChairTableId', 'prevHauntedChair', 'hauntedChairTableId'],
  ['label', 'prevActionLabel', 'contextActionLabel'],
  ['tone', 'prevActionTone', 'contextActionTone'],
  ['prompt', 'prevContextPrompt', 'contextPrompt'],
] as const

function stepLaunchBeat(p: StepFrameParams, dt: number): boolean {
  const s = p.ctx.refs.simRef.current
  if (s.launchTimer <= 0) {
    return false
  }
  const { left, right, up, down } = p.input.actions
  const moving =
    Boolean(p.touch.tapTarget) ||
    (p.touch.stickActive && Math.hypot(p.touch.stickX, p.touch.stickY) > 0.25) ||
    Math.hypot(p.input.x, p.input.y) > 0.25 ||
    left ||
    right ||
    up ||
    down
  s.launchTimer -= dt
  if (s.launchTimer < 0.95 && moving) {
    s.launchTimer = 0
  }
  const { moonCycle, shiftCfg, mapLayout } = p.ctx.config
  const roomBanner =
    moonCycle > 1
      ? `Cycle ${formatNumber(moonCycle)} · ${mapLayout.roomName}`
      : `Night ${formatNumber(shiftCfg.shift)} · ${mapLayout.roomName}`
  const phaseLabel = s.launchTimer <= 0.55 ? 'Doors Open' : roomBanner
  const nextLabel = s.launchTimer > 0 ? phaseLabel : ''
  if (nextLabel !== s.lastLaunchLabel) {
    s.lastLaunchLabel = nextLabel
    p.ctx.callbacks.onLaunchCountdown(nextLabel || null)
  }
  if (s.launchTimer > 0) {
    updateSceneCamera(
      p.camera,
      [p.viewportWidth, p.viewportHeight],
      p.ctx.refs.playerPosRef.current,
      { dt },
    )
    return true
  }
  return false
}

function syncContextPreviewState(ctx: SceneActionContext, preview: SceneContextPreview): void {
  const [s, trackers] = [ctx.refs.simRef.current, ctx.refs.trackersRef.current]
  s.contextActionLabel = preview.label
  s.contextActionTone = preview.tone
  s.contextPrompt = preview.prompt
  const ctxKey = `${preview.label}:${preview.tone}`
  if (ctxKey !== trackers.prevCtxKey) {
    trackers.prevCtxKey = ctxKey
    if (preview.tone !== 'idle') {
      gameAudio.playContextDetent(preview.tone === 'emerald' || preview.tone === 'gold')
      haptics.trigger('detent')
    }
  }
  const patch: Record<string, unknown> = {}
  for (const [pKey, tKey, sKey] of PREVIEW_MAP) {
    if (preview[pKey] !== trackers[tKey]) {
      ;(trackers as Record<string, unknown>)[tKey] = preview[pKey]
      patch[sKey] = preview[pKey]
    }
  }
  if (Object.keys(patch).length > 0) {
    ctx.patch(patch as Partial<SceneRenderState>)
  }
}

function handleActAndBellInput(
  ctx: SceneActionContext,
  dt: number,
  {
    input,
    touch,
    steppingInEcto,
  }: {
    input: InputSnapshot
    touch: TouchState
    steppingInEcto: boolean
  },
): void {
  const smart = touch.usingTouch || input.actions.tap
  const preview = evaluateContextTarget(ctx, smart, steppingInEcto)
  syncContextPreviewState(ctx, preview)
  const [s, trackers] = [ctx.refs.simRef.current, ctx.refs.trackersRef.current]
  const actTap = touch.taps.act > 0
  touch.taps.act = 0
  const actKey = input.actions.act || input.actions.confirm
  const ring = input.actions.tap && preview.label === 'Bell'
  if (actTap || (actKey && !trackers.lastActKey) || (input.actions.tap && !ring)) {
    executeContextAction(ctx, smart)
  }
  trackers.lastActKey = actKey
  s.bellCooldown = Math.max(0, s.bellCooldown - dt)
  const pingTap = ring || touch.taps.ping > 0
  touch.taps.ping = 0
  const pingHeld = Boolean(touch.held.ping || input.actions.ping)
  const bellNeeded =
    (ctx.refs.keepsakeRef.current.active && ctx.refs.keepsakeRef.current.revealedTimer <= 0) ||
    ctx.refs.propsRef.current.some((p) => p.haunted) ||
    ctx.refs.spillsRef.current.length > 0 ||
    ctx.config.onboardingStep === 'ring_bell'
  if (
    bellNeeded &&
    (pingTap || (pingHeld && !trackers.lastPingKey) || (pingHeld && s.bellCooldown <= 0))
  ) {
    if (pingTap && preview.label === 'Bell' && preview.prompt) {
      setToast(s, preview.prompt)
    }
    performBellPing(ctx)
  }
  trackers.lastPingKey = pingHeld
  const ks = ctx.refs.keepsakeRef.current
  if (ctx.config.assistOnRef.current && ks.active && ks.revealedTimer <= 0) {
    s.assistAutoPingTimer -= dt
    if (s.assistAutoPingTimer <= 0) {
      s.assistAutoPingTimer = 4.5
      performBellPing(ctx)
    }
  }
}

function stepShiftFrame(p: StepFrameParams): void {
  const { ctx, delta, elapsedTime, input, touch, gameStateRef, isPaused, camera } = p
  const trackers = ctx.refs.trackersRef.current
  if (input.actions.cancel && !trackers.lastCancelKey) {
    const st = gameStateRef.current.status
    if (st === 'PLAYING') {
      ctx.callbacks.onToggleMenu()
    } else if (st === 'GAME_OVER' || st === 'VICTORY') {
      ctx.setGameState((prev) => ({ ...prev, status: 'START' }))
    }
  }
  trackers.lastCancelKey = input.actions.cancel
  if (gameStateRef.current.status !== 'PLAYING' || isPaused) {
    const body = ctx.refs.bodyRef.current
    if (body && isBodyAlive(body)) {
      body.setLinvel(toVec3({ x: 0, y: body.linvel().y, z: 0 }), true)
    }
    return
  }
  const [dt, s] = [Math.min(delta, 0.1), ctx.refs.simRef.current]
  // Only a continue starts a lost shift again without a new scene.
  if (s.finished && s.harmony <= 0) {
    continueLostShift(ctx)
  }
  if (s.finished) {
    return
  }
  s.hearthTickTimer -= dt
  if (s.hearthTickTimer <= 0) {
    s.hearthTickTimer = 1.8 + Math.random() * 2.4
    gameAudio.playHearthTick()
  }
  if (stepLaunchBeat(p, dt)) {
    return
  }
  const ecto = stepPlayerDashAndEcto(ctx, dt, input, touch)
  stepPlayerMovement(ctx, dt, { input, touch }, ecto)
  stepBonusMotes(ctx, dt)
  handleActAndBellInput(ctx, dt, {
    input,
    touch,
    steppingInEcto: ecto.steppingInEcto,
  })
  stepClockSurgeAndWitchingHour(ctx, dt)
  tickTransientEffects(dt, ctx)
  const countWaiting = () =>
    ctx.refs.ordersRef.current.filter((o) => o.happyTimer <= 0 && o.departTimer <= 0).length
  if (s.timeLeft > 2.5 && countWaiting() < ctx.config.shiftCfg.maxConcurrentGuests) {
    s.spawnTimer -= dt * (s.witchingTriggered ? 1.35 : 1)
    if (s.spawnTimer <= 0) {
      spawnPatronOrder(ctx)
      s.spawnTimer = ctx.config.shiftCfg.spawnInterval
    }
  }
  stepPatronOrders(ctx, dt)
  const waitingPatrons = countWaiting()
  const activeHauntsCount = stepAmbientHaunts(ctx, dt, s.timeLeft <= 0 && waitingPatrons === 0)
  stepFamiliarAi(ctx, dt, elapsedTime)
  updateSceneCamera(camera, [p.viewportWidth, p.viewportHeight], ctx.refs.playerPosRef.current, {
    sim: s,
    dt,
  })
  if (!checkShiftEnd(ctx, waitingPatrons)) {
    syncHudTelemetry(ctx, activeHauntsCount, dt)
  }
}

export function SceneController(props: SceneControllerProps) {
  const { camera, size } = useThree()
  const chairAssets = useVictorianChairAssets()
  const shiftCfg = getShiftConfig(props.shiftLevel || 1)
  const mapLayout = getMapLayout(shiftCfg.shift)
  const [state, setState] = useState(() => createInitialRenderState(mapLayout.tables))
  const [refs] = useState(() => createSceneRefs(mapLayout, shiftCfg))
  const patch = useCallback((u: Partial<SceneRenderState>) => setState((p) => ({ ...p, ...u })), [])
  const {
    upgrades,
    activeRelic,
    moonCycle,
    dailyProfile,
    assistOnRef,
    careHelpRef,
    onToggleMenu,
    onHudUpdate,
    onShiftComplete,
    onContractEvent,
    onLaunchCountdown,
  } = props
  const actionContext: SceneActionContext = {
    refs,
    patch,
    setGameState: props.setGameState,
    config: {
      shiftCfg,
      mapLayout,
      upgrades,
      activeRelic,
      moonCycle,
      dailyProfile,
      assistOnRef,
      careHelpRef,
      onboardingStep: props.onboardingStep,
    },
    callbacks: { onToggleMenu, onHudUpdate, onShiftComplete, onContractEvent, onLaunchCountdown },
  }

  const orbit = useRef(0)
  const firstPose = useRef<boolean>(true)
  const [motion] = useState(() => globalThis.matchMedia('(prefers-reduced-motion: reduce)'))
  useLayoutEffect(() => {
    const { rise, back, fov, followX, lookX } = computeCameraRig(size.width, size.height)
    if (camera instanceof PerspectiveCamera) {
      refs.simRef.current.baseFov = fov
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (firstPose.current || props.gameStateRef.current.status !== 'PLAYING') {
      firstPose.current = false
      const px = refs.playerPosRef.current.x
      const pz = refs.playerPosRef.current.z
      const playing = props.gameStateRef.current.status === 'PLAYING'
      camera.position.set(
        px * (playing ? followX : 0) + getConfig('cameraX'),
        getConfig('cameraY') * rise,
        pz * (playing ? 0.38 : 0) + getConfig('cameraZ') * back,
      )
      camera.lookAt(px * (playing ? lookX : 0), playing ? 0.55 : 0.4, playing ? pz * 0.3 - 0.5 : 0)
    }
  }, [camera, props.gameStateRef, refs.playerPosRef, refs.simRef, size.width, size.height])

  useEffect(() => {
    if (props.gameStatus !== 'START') {
      return
    }
    const [sx, sy, sz] = mapLayout.playerSpawn
    refs.playerPosRef.current.set(sx, sy, sz)
    refs.catPosRef.current.set(sx - 1.4, 0.18, sz)
    const body = refs.bodyRef.current
    if (body && isBodyAlive(body)) {
      body.setTranslation(toVec3({ x: sx, y: sy, z: sz }), true)
      body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    }
    const freshProps = createInitialChairProps(mapLayout.tables)
    refs.propsRef.current = freshProps
    patch({ propsState: freshProps })
  }, [mapLayout, patch, props.gameStatus, refs])

  useEffect(() => () => onLaunchCountdown(null), [onLaunchCountdown])

  useFrame(({ clock }, delta) => {
    if (props.gameStatus === 'START') {
      if (motion.matches) {
        orbit.current = 0
      } else {
        orbit.current = (orbit.current + delta) % 90
      }
      // From the front, slowly to both sides, and never behind the walls.
      const angle = Math.sin((orbit.current * Math.PI * 2) / 90) * 0.52
      const zoom = size.width < size.height ? 0.8 : 1
      // Low enough to put the sky above the roofless walls, high enough to look into the café.
      const radius = 19 * zoom
      camera.position.set(-Math.sin(angle) * radius, 8 * zoom, Math.cos(angle) * radius)
      camera.lookAt(0, 6, 0)
    }
    stepShiftFrame({
      ctx: actionContext,
      delta,
      elapsedTime: clock.getElapsedTime(),
      input: consumeInput(props.inputRef.current),
      touch: props.touchRef.current,
      gameStateRef: props.gameStateRef,
      isPaused: props.isPaused,
      camera,
      viewportWidth: size.width,
      viewportHeight: size.height,
    })
  })

  const rawNeeded = computeNeededTeaMap(state.tray, state.orders)
  const neededTeas = useMemo(
    () => ({
      amber: rawNeeded.amber,
      moonmint: rawNeeded.moonmint,
      starberry: rawNeeded.starberry,
    }),
    [rawNeeded.amber, rawNeeded.moonmint, rawNeeded.starberry],
  )

  return (
    <SceneWorld
      mapLayout={mapLayout}
      upgrades={upgrades}
      isPaused={props.isPaused}
      isPlaying={props.gameStatus === 'PLAYING'}
      showTouchControls={props.showTouchControls}
      useJoystick={props.useJoystick}
      touchRef={props.touchRef}
      onboardingStep={props.onboardingStep}
      showWorldHtml={props.gameStatus === 'PLAYING' && !props.isPaused}
      htmlScale={computeCameraRig(size.width, size.height).pullback ** 0.84}
      neededTeas={neededTeas}
      hearthBlessHint={findBlessableTrayIndex(state.tray, state.orders) >= 0}
      chairAssets={chairAssets}
      state={state}
      refs={refs}
    />
  )
}
