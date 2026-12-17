import type { RapierRigidBody } from '@react-three/rapier'
import { type Group, MathUtils, Vector3 } from 'three'
import { approach, shapeStick } from '../../shared/input/touch.ts'
import { getConfig } from '../config/rules.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics, isBodyAlive, toVec3 } from '../platform/haptics.ts'
import type { InputSnapshot } from '../platform/input.ts'
import { computeCornerGlideAssist } from '../simulation/movementAssist.ts'
import { computeFeverState } from '../simulation/orders.ts'
import { findFloorPath } from '../simulation/pathfinding.ts'
import type { TouchState } from '../ui/TouchControls.tsx'
import type { SceneActionContext, SceneRenderState } from './SceneWorld.tsx'
import { cleanseSpill, kickCamera, spawnSparks } from './sceneEffects.ts'

const _moveDir = new Vector3()
const _cleanseIds: number[] = []
type DashEctoStepResult = ReturnType<typeof stepPlayerDashAndEcto>

function processDashTrigger(
  ctx: SceneActionContext,
  dt: number,
  input: InputSnapshot,
  touch: TouchState,
): boolean {
  const [s, trackers] = [ctx.refs.simRef.current, ctx.refs.trackersRef.current]
  const dashTap = touch.taps.dash > 0
  if (dashTap) {
    touch.taps.dash = 0
  }
  const dashKey = input.actions.dash
  const dashPressed = dashTap || (dashKey && !trackers.lastDashKey)
  trackers.lastDashKey = dashKey

  s.dashCooldown = Math.max(0, s.dashCooldown - dt)
  const dashReadyNow = s.dashCooldown <= 0
  if (dashReadyNow && !trackers.prevDashReady) {
    gameAudio.playDashReady()
    haptics.trigger('dashReady')
  }
  trackers.prevDashReady = dashReadyNow
  s.dashTimer = Math.max(0, s.dashTimer - dt)
  s.dashCleanseGrace = Math.max(0, s.dashCleanseGrace - dt)

  if (!dashPressed || s.dashCooldown > 0) {
    return false
  }
  s.dashTimer = getConfig('dashDuration')
  s.dashCleanseGrace = getConfig('dashDuration') + 0.16
  const cdMult = Math.max(0.6, 1 - ctx.config.upgrades.chandelier * 0.08)
  s.dashCooldown = getConfig('dashCooldown') * cdMult
  gameAudio.playDashWhoosh()
  haptics.trigger('dash')
  kickCamera(s, 0.12, 0.14)
  const p = ctx.refs.playerPosRef.current
  spawnSparks(ctx, [p.x, 0.45, p.z], s.feverActive ? '#2dd4bf' : '#e11d48', 14)
  return true
}

/** Evaluates Dash triggers, cooldown audio, and initial Ectoplasm puddle contact/cleanse. */
export function stepPlayerDashAndEcto(
  ctx: SceneActionContext,
  dt: number,
  input: InputSnapshot,
  touch: TouchState,
) {
  const s = ctx.refs.simRef.current
  const justDashed = processDashTrigger(ctx, dt, input, touch)
  const { x: prevPlayerX, z: prevPlayerZ } = ctx.refs.playerPosRef.current
  const canDashCleanse = justDashed || s.dashTimer > 0 || s.dashCleanseGrace > 0
  let steppingInEcto = false

  _cleanseIds.length = 0
  let extra = 0.45
  if (justDashed) {
    extra = 1.25
  } else if (canDashCleanse) {
    extra = 0.95
  }
  for (const sp of ctx.refs.spillsRef.current) {
    sp.age += dt
    if (Math.hypot(sp.x - prevPlayerX, sp.z - prevPlayerZ) <= sp.radius + extra) {
      if (canDashCleanse) {
        _cleanseIds.push(sp.id)
      } else {
        steppingInEcto = true
      }
    }
  }
  for (const id of _cleanseIds) {
    cleanseSpill(ctx, id, true)
    steppingInEcto = false
  }
  return { steppingInEcto, canDashCleanse, prevPlayerX, prevPlayerZ }
}

function clearTapNavigation(ctx: SceneActionContext, touch: TouchState): void {
  const s = ctx.refs.simRef.current
  s.tapPath.length = 0
  s.tapGoal = null
  s.tapAutoAct = false
  s.tapStallTimer = 0
  touch.tapTarget = null
  touch.tapAutoAct = false
}

function readTapMoveDirection(
  ctx: SceneActionContext,
  dt: number,
  touch: TouchState,
): { moving: boolean; arrivedAutoAct: boolean } {
  const [s, trackers] = [ctx.refs.simRef.current, ctx.refs.trackersRef.current]
  if (touch.useJoystick) {
    if (s.tapPath.length > 0 || s.tapGoal) {
      clearTapNavigation(ctx, touch)
    }
    return { moving: false, arrivedAutoAct: false }
  }
  const hasGramophone = ctx.config.upgrades.gramophone > 0
  const p = ctx.refs.playerPosRef.current
  if (touch.tapSeq !== trackers.lastTapSeq) {
    trackers.lastTapSeq = touch.tapSeq
    if (touch.tapTarget) {
      s.tapPath = findFloorPath(ctx.config.mapLayout, [p.x, p.z], touch.tapTarget, hasGramophone)
      s.tapGoal = touch.tapTarget
      s.tapAutoAct = touch.tapAutoAct
      s.tapStallTimer = 0
      s.tapLastDist = Number.POSITIVE_INFINITY
    } else {
      clearTapNavigation(ctx, touch)
    }
  }
  while (s.tapPath.length > 0) {
    const wp = s.tapPath[0]
    if (!wp) {
      break
    }
    const dist = Math.hypot(wp[0] - p.x, wp[1] - p.z)
    const threshold = s.tapPath.length === 1 ? 0.24 : 0.34
    if (dist <= threshold) {
      s.tapPath.shift()
      s.tapStallTimer = 0
      s.tapLastDist = Number.POSITIVE_INFINITY
    } else {
      break
    }
  }
  const target = s.tapPath[0]
  if (!target) {
    if (s.tapGoal) {
      const autoAct = s.tapAutoAct
      clearTapNavigation(ctx, touch)
      return { moving: false, arrivedAutoAct: autoAct }
    }
    return { moving: false, arrivedAutoAct: false }
  }
  const dx = target[0] - p.x
  const dz = target[1] - p.z
  const dist = Math.hypot(dx, dz)
  if (dist >= s.tapLastDist - 0.015) {
    s.tapStallTimer += dt
    if (s.tapStallTimer > 0.45) {
      clearTapNavigation(ctx, touch)
      return { moving: false, arrivedAutoAct: false }
    }
  } else {
    s.tapStallTimer = 0
    s.tapLastDist = dist
  }
  if (dist > 0.001) {
    _moveDir.set(dx / dist, 0, dz / dist)
    return { moving: true, arrivedAutoAct: false }
  }
  return { moving: false, arrivedAutoAct: false }
}

function readMoveDirection(
  ctx: SceneActionContext,
  dt: number,
  input: InputSnapshot,
  touch: TouchState,
): { isMoving: boolean; arrivedAutoAct: boolean } {
  const a = input.actions
  _moveDir.set(
    input.x + (a.right ? 1 : 0) - (a.left ? 1 : 0),
    0,
    input.y + (a.down ? 1 : 0) - (a.up ? 1 : 0),
  )
  if (touch.stickActive) {
    const shaped = shapeStick(
      touch.stickX,
      touch.stickY,
      getConfig('touchDeadZone'),
      getConfig('touchSteerExpo'),
    )
    _moveDir.x += shaped.x
    _moveDir.z += shaped.y
  }
  const lenSq = _moveDir.lengthSq()
  if (lenSq > 0.0025) {
    if (lenSq > 1) {
      _moveDir.normalize()
    }
    if (ctx.refs.simRef.current.tapGoal || touch.tapTarget) {
      clearTapNavigation(ctx, touch)
    }
    return { isMoving: true, arrivedAutoAct: false }
  }
  const tap = readTapMoveDirection(ctx, dt, touch)
  return { isMoving: tap.moving, arrivedAutoAct: tap.arrivedAutoAct }
}

function advanceFootstepsAndTrail(
  ctx: SceneActionContext,
  dt: number,
  isMoving: boolean,
  steppingInEcto: boolean,
): void {
  const s = ctx.refs.simRef.current
  if (isMoving) {
    s.stepTimer -= dt * (s.dashTimer > 0 ? 1.8 : 1.0)
    if (s.stepTimer <= 0) {
      s.stepTimer = 0.32
      gameAudio.playFootstepSoft(steppingInEcto)
    }
  } else {
    s.stepTimer = 0.08
  }
  if (s.dashTimer > 0 || (s.feverActive && isMoving)) {
    s.dashTrailTimer -= dt
    if (s.dashTrailTimer <= 0) {
      s.dashTrailTimer = s.dashTimer > 0 ? 0.04 : 0.15
      const p = ctx.refs.playerPosRef.current
      spawnSparks(
        ctx,
        [p.x, 0.6, p.z],
        s.feverActive ? '#2dd4bf' : '#c084fc',
        s.dashTimer > 0 ? 3 : 1,
      )
    }
  }
}

function sweepDashEctoCleanse(
  ctx: SceneActionContext,
  ecto: DashEctoStepResult,
  posX: number,
  posZ: number,
): void {
  if (!ecto.canDashCleanse || ctx.refs.spillsRef.current.length === 0) {
    return
  }
  const [midX, midZ] = [(ecto.prevPlayerX + posX) * 0.5, (ecto.prevPlayerZ + posZ) * 0.5]
  _cleanseIds.length = 0
  for (const sp of ctx.refs.spillsRef.current) {
    if (
      Math.min(Math.hypot(sp.x - posX, sp.z - posZ), Math.hypot(sp.x - midX, sp.z - midZ)) <=
      sp.radius + 0.95
    ) {
      _cleanseIds.push(sp.id)
    }
  }
  for (const id of _cleanseIds) {
    cleanseSpill(ctx, id, true)
  }
}

function updateCaretakerVisualAndAnim(
  ctx: SceneActionContext,
  visual: Group,
  dt: number,
  isMoving: boolean,
): void {
  const [s, trackers] = [ctx.refs.simRef.current, ctx.refs.trackersRef.current]
  if (isMoving) {
    const targetRotY = Math.atan2(_moveDir.x, _moveDir.z) + Math.PI
    const turn =
      MathUtils.euclideanModulo(targetRotY - ctx.refs.playerRotRef.current + Math.PI, Math.PI * 2) -
      Math.PI
    ctx.refs.playerRotRef.current += MathUtils.clamp(turn, -11 * dt, 11 * dt)
  }
  visual.rotation.y = ctx.refs.playerRotRef.current

  let nextAnim: 'idle' | 'walk' | 'run' = 'idle'
  if (isMoving) {
    nextAnim =
      s.dashTimer > 0 || ctx.config.upgrades.chandelier > 0 || s.feverActive ? 'run' : 'walk'
  }
  const animPatch: Partial<SceneRenderState> = {}
  if (nextAnim !== trackers.prevAnim) {
    trackers.prevAnim = nextAnim
    animPatch.playerAnim = nextAnim
  }
  const dashingNow = s.dashTimer > 0
  if (dashingNow !== trackers.prevDashing) {
    trackers.prevDashing = dashingNow
    animPatch.isDashingState = dashingNow
  }
  if (Object.keys(animPatch).length > 0) {
    ctx.patch(animPatch)
  }
}

function stepPhysicsBody(
  ctx: SceneActionContext,
  body: RapierRigidBody,
  dt: number,
  [isMoving, steppingInEcto]: readonly [boolean, boolean],
) {
  const s = ctx.refs.simRef.current
  const trackers = ctx.refs.trackersRef.current
  const feverSpeedMult = s.feverActive
    ? computeFeverState(s.streak, s.feverActive, ctx.config.activeRelic).speedMultiplier
    : 1
  const ectoSlow = steppingInEcto && s.dashTimer <= 0 ? 0.62 : 1
  const dashMult = s.dashTimer > 0 ? getConfig('dashSpeedMultiplier') : 1
  const targetSpeed =
    getConfig('playerSpeed') *
    (1 + ctx.config.upgrades.chandelier * 0.08) *
    feverSpeedMult *
    ectoSlow *
    dashMult
  const rate = getConfig(isMoving ? 'steerRate' : 'steerReturnRate')
  ctx.refs.velRef.current.x = approach(
    ctx.refs.velRef.current.x,
    isMoving ? _moveDir.x * targetSpeed : 0,
    rate,
    dt,
  )
  ctx.refs.velRef.current.z = approach(
    ctx.refs.velRef.current.z,
    isMoving ? _moveDir.z * targetSpeed : 0,
    rate,
    dt,
  )
  const curPos = body.translation()
  let vx = ctx.refs.velRef.current.x
  let vz = ctx.refs.velRef.current.z
  if (isMoving) {
    const prevPos = trackers.hasPrevPhys ? { x: trackers.prevPhysX, z: trackers.prevPhysZ } : null
    const glide = computeCornerGlideAssist({
      pos: curPos,
      prevPos,
      moveDir: _moveDir,
      dt,
      targetSpeed,
      layout: ctx.config.mapLayout,
    })
    vx += glide.vx
    vz += glide.vz
  }
  trackers.hasPrevPhys = true
  trackers.prevPhysX = curPos.x
  trackers.prevPhysZ = curPos.z
  body.setLinvel(toVec3({ x: vx, y: body.linvel().y, z: vz }), true)
  return curPos
}

/** Updates Caretaker Rapier rigidbody velocity, swept Ectoplasm cleanse, rotation, and anim state. */
export function stepPlayerMovement(
  ctx: SceneActionContext,
  dt: number,
  controls: { input: InputSnapshot; touch: TouchState },
  ecto: DashEctoStepResult,
): boolean {
  const trackers = ctx.refs.trackersRef.current
  const body = ctx.refs.bodyRef.current
  const visual = ctx.refs.playerVisualRef.current
  let arrivedAutoAct = false

  if (body && visual && isBodyAlive(body)) {
    const move = readMoveDirection(ctx, dt, controls.input, controls.touch)
    const isMoving = move.isMoving
    arrivedAutoAct = move.arrivedAutoAct
    advanceFootstepsAndTrail(ctx, dt, isMoving, ecto.steppingInEcto)
    const pos = stepPhysicsBody(ctx, body, dt, [isMoving, ecto.steppingInEcto])
    ctx.refs.playerPosRef.current.set(pos.x, pos.y, pos.z)
    sweepDashEctoCleanse(ctx, ecto, pos.x, pos.z)
    updateCaretakerVisualAndAnim(ctx, visual, dt, isMoving)
  }

  if (ecto.steppingInEcto !== trackers.prevInEcto) {
    trackers.prevInEcto = ecto.steppingInEcto
    ctx.patch({ inEctoState: ecto.steppingInEcto })
    if (ecto.steppingInEcto) {
      haptics.trigger('ectoSquelch')
    }
  }
  return arrivedAutoAct
}
