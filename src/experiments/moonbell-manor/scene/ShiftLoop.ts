import type { Camera } from 'three'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { InputSnapshot } from '../platform/input.ts'
import { isBodyAlive, toVec3 } from '../platform/physics.ts'
import type { GameState } from '../types.ts'
import type { TouchState } from '../ui/TouchControls.tsx'
import { updateFollowCamera, updateLaunchCamera } from './cameraRig.ts'
import { evaluateContextTarget } from './contextPreview.ts'
import { executeContextAction, performBellPing } from './InteractionHandlers.ts'
import { stepPlayerDashAndEcto, stepPlayerMovement } from './playerMovement.ts'
import { tickTransientEffects } from './sceneEffects.ts'
import type { SceneActionContext, SceneContextPreview } from './sceneTypes.ts'
import { checkShiftEnd, stepFamiliarAi, syncHudTelemetry } from './shiftEndAndFamiliar.ts'
import { spawnPatronOrder, stepBonusMotes, stepClockSurgeAndWitchingHour } from './shiftEvents.ts'
import { stepAmbientHaunts, stepPatronOrders } from './shiftPatrons.ts'

function getLaunchCountdownLabel(
  launchTimer: number,
  moonCycle: number,
  shift: number,
  roomName: string,
): string | null {
  if (launchTimer <= 0) {
    return null
  }
  if (launchTimer <= 0.55) {
    return 'Doors Open'
  }
  return moonCycle > 1 ? `Cycle ${moonCycle} · ${roomName}` : `Night ${shift} · ${roomName}`
}

interface LaunchBeatParams {
  ctx: SceneActionContext
  dt: number
  input: InputSnapshot
  touch: TouchState
  camera: Camera
  width: number
  height: number
}

function stepLaunchBeat({
  ctx,
  dt,
  input,
  touch,
  camera,
  width,
  height,
}: LaunchBeatParams): boolean {
  const s = ctx.refs.simRef.current
  if (s.launchTimer <= 0) {
    return false
  }

  const stickMoving = touch.stickActive && Math.hypot(touch.stickX, touch.stickY) > 0.25
  const keysMoving =
    input.actions.left || input.actions.right || input.actions.up || input.actions.down
  s.launchTimer -= dt
  if (s.launchTimer < 0.95 && (stickMoving || keysMoving)) {
    s.launchTimer = 0
  }

  const nextLabel = getLaunchCountdownLabel(
    s.launchTimer,
    ctx.config.moonCycle,
    ctx.config.shiftCfg.shift,
    ctx.config.mapLayout.roomName,
  )
  if (nextLabel !== s.lastLaunchLabel) {
    s.lastLaunchLabel = nextLabel ?? ''
    ctx.callbacks.onLaunchCountdown(nextLabel)
  }

  if (s.launchTimer > 0) {
    updateLaunchCamera({ camera, width, height, playerPos: ctx.refs.playerPosRef.current, dt })
    return true
  }
  return false
}

function syncContextPreviewState(ctx: SceneActionContext, preview: SceneContextPreview): void {
  const s = ctx.refs.simRef.current
  const trackers = ctx.refs.trackersRef.current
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

  if (preview.nearId !== trackers.prevNearby) {
    trackers.prevNearby = preview.nearId
    ctx.setters.setNearbyTableId(preview.nearId)
  }
  if (preview.teaHighlight !== trackers.prevTeaTarget) {
    trackers.prevTeaTarget = preview.teaHighlight
    ctx.setters.setActiveTeaTarget(preview.teaHighlight)
  }
  if (preview.hearthHighlight !== trackers.prevHearthTarget) {
    trackers.prevHearthTarget = preview.hearthHighlight
    ctx.setters.setHearthTargetActive(preview.hearthHighlight)
  }
  if (preview.spillHighlight !== trackers.prevTargetedSpill) {
    trackers.prevTargetedSpill = preview.spillHighlight
    ctx.setters.setTargetedSpillId(preview.spillHighlight)
  }
}

interface ActAndBellInputParams {
  ctx: SceneActionContext
  dt: number
  input: InputSnapshot
  touch: TouchState
  preview: SceneContextPreview
}

function handleActAndBellInput({ ctx, dt, input, touch, preview }: ActAndBellInputParams): void {
  const s = ctx.refs.simRef.current
  const trackers = ctx.refs.trackersRef.current
  const actTap = touch.taps.act > 0
  if (actTap) {
    touch.taps.act = 0
  }
  const actKey = input.actions.act || input.actions.confirm
  const mouseTap = !touch.usingTouch && input.actions.tap
  const mouseEdge = mouseTap && !trackers.lastMouseTap
  trackers.lastMouseTap = mouseTap
  const actPressed =
    actTap ||
    (actKey && !trackers.lastActKey) ||
    (mouseEdge && (preview.tone !== 'idle' || preview.closestAltar !== null))
  trackers.lastActKey = actKey
  if (actPressed) {
    executeContextAction(ctx, touch.usingTouch)
  }

  if (s.bellCooldown > 0) {
    s.bellCooldown = Math.max(0, s.bellCooldown - dt)
  }
  const pingTap = touch.taps.ping > 0
  if (pingTap) {
    touch.taps.ping = 0
  }
  const pingHeld = Boolean(touch.held.ping || input.actions.ping)
  const pingEdge = pingTap || (pingHeld && !trackers.lastPingKey)
  trackers.lastPingKey = pingHeld
  if (pingEdge || (pingHeld && s.bellCooldown <= 0)) {
    performBellPing(ctx)
  }

  if (
    ctx.config.assistOnRef.current &&
    ctx.refs.keepsakeRef.current.active &&
    ctx.refs.keepsakeRef.current.revealedTimer <= 0
  ) {
    s.assistAutoPingTimer -= dt
    if (s.assistAutoPingTimer <= 0) {
      s.assistAutoPingTimer = 4.5
      performBellPing(ctx)
    }
  }
}

interface ContextPreviewAndInputParams {
  ctx: SceneActionContext
  dt: number
  input: InputSnapshot
  touch: TouchState
  steppingInEcto: boolean
}

function stepContextPreviewAndInput({
  ctx,
  dt,
  input,
  touch,
  steppingInEcto,
}: ContextPreviewAndInputParams): void {
  const preview = evaluateContextTarget(ctx, touch.usingTouch, steppingInEcto)
  syncContextPreviewState(ctx, preview)
  handleActAndBellInput({ ctx, dt, input, touch, preview })
}

export interface StepFrameParams {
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

/** Main per-frame simulation orchestrator invoked by SceneController's useFrame loop. */
export function stepShiftFrame(params: StepFrameParams): void {
  const { ctx, delta, elapsedTime, input, touch, gameStateRef, isPaused, camera } = params
  const trackers = ctx.refs.trackersRef.current
  const cancelPressed = input.actions.cancel
  if (cancelPressed && !trackers.lastCancelKey) {
    const status = gameStateRef.current.status
    if (status === 'PLAYING') {
      ctx.callbacks.onToggleMenu()
    } else if (status === 'GAME_OVER' || status === 'VICTORY') {
      ctx.setters.setGameState((prev) => ({ ...prev, status: 'START' }))
    }
  }
  trackers.lastCancelKey = cancelPressed

  if (gameStateRef.current.status !== 'PLAYING' || isPaused) {
    const body = ctx.refs.bodyRef.current
    if (body && isBodyAlive(body)) {
      const cv = body.linvel()
      body.setLinvel(toVec3({ x: 0, y: cv.y, z: 0 }), true)
    }
    return
  }

  const dt = Math.min(delta, 0.1)
  const s = ctx.refs.simRef.current
  if (s.finished) {
    return
  }

  s.hearthTickTimer -= dt
  if (s.hearthTickTimer <= 0) {
    s.hearthTickTimer = 1.8 + Math.random() * 2.4
    gameAudio.playHearthTick()
  }

  if (
    stepLaunchBeat({
      ctx,
      dt,
      input,
      touch,
      camera,
      width: params.viewportWidth,
      height: params.viewportHeight,
    })
  ) {
    return
  }

  const ecto = stepPlayerDashAndEcto(ctx, dt, input, touch)
  stepPlayerMovement({ ctx, dt, input, touch, ecto })
  stepBonusMotes(ctx, dt)
  stepContextPreviewAndInput({ ctx, dt, input, touch, steppingInEcto: ecto.steppingInEcto })
  stepClockSurgeAndWitchingHour(ctx, dt)
  tickTransientEffects(dt, ctx.refs, ctx.setters)

  const activeSeatedCount = ctx.refs.ordersRef.current.filter(
    (o) => o.happyTimer <= 0 && o.departTimer <= 0,
  ).length
  if (s.timeLeft > 2.5 && activeSeatedCount < ctx.config.shiftCfg.maxConcurrentGuests) {
    s.spawnTimer -= dt * (s.witchingTriggered ? 1.35 : 1.0)
    if (s.spawnTimer <= 0) {
      spawnPatronOrder(ctx)
      s.spawnTimer = ctx.config.shiftCfg.spawnInterval
    }
  }

  stepPatronOrders(ctx, dt)
  const waitingPatronsCount = ctx.refs.ordersRef.current.filter(
    (o) => o.happyTimer <= 0 && o.departTimer <= 0,
  ).length
  const closingAllServed = s.timeLeft <= 0 && waitingPatronsCount === 0
  const activeHauntsCount = stepAmbientHaunts(ctx, dt, closingAllServed)
  stepFamiliarAi(ctx, dt, elapsedTime)
  updateFollowCamera({
    camera,
    width: params.viewportWidth,
    height: params.viewportHeight,
    playerPos: ctx.refs.playerPosRef.current,
    sim: s,
    dt,
  })

  if (checkShiftEnd(ctx, waitingPatronsCount)) {
    return
  }
  syncHudTelemetry(ctx, activeHauntsCount, dt)
}
