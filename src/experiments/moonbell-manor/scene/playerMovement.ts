import type { RapierRigidBody } from '@react-three/rapier'
import { type Group, MathUtils, Vector3 } from 'three'
import { approach, shapeStick } from '../../shared/input/touch.ts'
import { getConfig } from '../config/rules.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { InputSnapshot } from '../platform/input.ts'
import { isBodyAlive, toVec3 } from '../platform/physics.ts'
import { computeFeverState } from '../simulation/orders.ts'
import type { TouchState } from '../ui/TouchControls.tsx'
import { cleanseSpill, kickCamera, spawnSparks } from './sceneEffects.ts'
import type { SceneActionContext } from './sceneTypes.ts'

const _moveDir = new Vector3()
const _cleanseIds: number[] = []
const _sweptIds: number[] = []

export interface DashEctoStepResult {
  steppingInEcto: boolean
  canDashCleanse: boolean
  prevPlayerX: number
  prevPlayerZ: number
}

function processDashTrigger(
  ctx: SceneActionContext,
  dt: number,
  input: InputSnapshot,
  touch: TouchState,
): boolean {
  const s = ctx.refs.simRef.current
  const trackers = ctx.refs.trackersRef.current
  const dashTap = touch.taps.dash > 0
  if (dashTap) {
    touch.taps.dash = 0
  }
  const dashKey = input.actions.dash
  const dashPressed = dashTap || (dashKey && !trackers.lastDashKey)
  trackers.lastDashKey = dashKey

  if (s.dashCooldown > 0) {
    s.dashCooldown = Math.max(0, s.dashCooldown - dt)
  }
  const dashReadyNow = s.dashCooldown <= 0
  if (dashReadyNow && !trackers.prevDashReady) {
    gameAudio.playDashReady()
    haptics.trigger('dashReady')
  }
  trackers.prevDashReady = dashReadyNow
  if (s.dashTimer > 0) {
    s.dashTimer = Math.max(0, s.dashTimer - dt)
  }
  if (s.dashCleanseGrace > 0) {
    s.dashCleanseGrace = Math.max(0, s.dashCleanseGrace - dt)
  }

  if (!dashPressed || s.dashCooldown > 0) {
    return false
  }
  s.dashTimer = getConfig('dashDuration')
  s.dashCleanseGrace = getConfig('dashDuration') + 0.16
  const chandelierCd = Math.max(0.6, 1 - ctx.config.upgrades.chandelier * 0.08)
  const relicCd = ctx.config.activeRelic === 'quicksilverVelvet' ? 0.7 : 1.0
  s.dashCooldown = getConfig('dashCooldown') * chandelierCd * relicCd
  gameAudio.playDashWhoosh()
  haptics.trigger('dash')
  kickCamera(s, 0.12, 0.14)
  spawnSparks(ctx.refs.sparksRef.current, {
    x: ctx.refs.playerPosRef.current.x,
    y: 0.45,
    z: ctx.refs.playerPosRef.current.z,
    colorHex: s.feverActive ? '#2dd4bf' : '#e11d48',
    count: 14,
  })
  return true
}

/** Evaluates Dash triggers, cooldown audio, and initial Ectoplasm puddle contact/cleanse. */
export function stepPlayerDashAndEcto(
  ctx: SceneActionContext,
  dt: number,
  input: InputSnapshot,
  touch: TouchState,
): DashEctoStepResult {
  const s = ctx.refs.simRef.current
  const justDashed = processDashTrigger(ctx, dt, input, touch)
  const prevPlayerX = ctx.refs.playerPosRef.current.x
  const prevPlayerZ = ctx.refs.playerPosRef.current.z
  const canDashCleanse = justDashed || s.dashTimer > 0 || s.dashCleanseGrace > 0
  let steppingInEcto = false

  _cleanseIds.length = 0
  for (const sp of ctx.refs.spillsRef.current) {
    sp.age += dt
    const dist = Math.hypot(sp.x - prevPlayerX, sp.z - prevPlayerZ)
    let cleanseDist = sp.radius + 0.45
    if (justDashed) {
      cleanseDist = sp.radius + 1.25
    } else if (canDashCleanse) {
      cleanseDist = sp.radius + 0.95
    }
    if (dist <= cleanseDist) {
      if (canDashCleanse) {
        _cleanseIds.push(sp.id)
      } else {
        steppingInEcto = true
      }
    }
  }
  if (_cleanseIds.length > 0) {
    for (const id of _cleanseIds) {
      cleanseSpill(ctx, id, true)
    }
    steppingInEcto = false
  }

  return { steppingInEcto, canDashCleanse, prevPlayerX, prevPlayerZ }
}

function readMoveDirection(input: InputSnapshot, touch: TouchState): boolean {
  _moveDir.set(0, 0, 0)
  if (input.actions.left) {
    _moveDir.x -= 1
  }
  if (input.actions.right) {
    _moveDir.x += 1
  }
  if (input.actions.up) {
    _moveDir.z -= 1
  }
  if (input.actions.down) {
    _moveDir.z += 1
  }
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
  if (lenSq > 1) {
    _moveDir.normalize()
  }
  return lenSq > 0.0025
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
      spawnSparks(ctx.refs.sparksRef.current, {
        x: ctx.refs.playerPosRef.current.x,
        y: 0.6,
        z: ctx.refs.playerPosRef.current.z,
        colorHex: s.feverActive ? '#2dd4bf' : '#c084fc',
        count: s.dashTimer > 0 ? 3 : 1,
      })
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
  const midX = (ecto.prevPlayerX + posX) * 0.5
  const midZ = (ecto.prevPlayerZ + posZ) * 0.5
  _sweptIds.length = 0
  for (const sp of ctx.refs.spillsRef.current) {
    const dEnd = Math.hypot(sp.x - posX, sp.z - posZ)
    const dMid = Math.hypot(sp.x - midX, sp.z - midZ)
    if (Math.min(dEnd, dMid) <= sp.radius + 0.95) {
      _sweptIds.push(sp.id)
    }
  }
  for (const id of _sweptIds) {
    cleanseSpill(ctx, id, true)
  }
}

function updateCaretakerVisualAndAnim(
  ctx: SceneActionContext,
  visual: Group,
  dt: number,
  isMoving: boolean,
): void {
  const s = ctx.refs.simRef.current
  const trackers = ctx.refs.trackersRef.current
  if (isMoving) {
    const targetRotY = Math.atan2(_moveDir.x, _moveDir.z) + Math.PI
    const turn =
      MathUtils.euclideanModulo(targetRotY - ctx.refs.playerRotRef.current + Math.PI, Math.PI * 2) -
      Math.PI
    const maxTurn = 11 * dt
    ctx.refs.playerRotRef.current += MathUtils.clamp(turn, -maxTurn, maxTurn)
  }
  visual.rotation.y = ctx.refs.playerRotRef.current

  let nextAnim: 'idle' | 'walk' | 'run' = 'idle'
  if (isMoving) {
    nextAnim =
      s.dashTimer > 0 || ctx.config.upgrades.chandelier > 0 || s.feverActive ? 'run' : 'walk'
  }
  if (nextAnim !== trackers.prevAnim) {
    trackers.prevAnim = nextAnim
    ctx.setters.setPlayerAnim(nextAnim)
  }
  const dashingNow = s.dashTimer > 0
  if (dashingNow !== trackers.prevDashing) {
    trackers.prevDashing = dashingNow
    ctx.setters.setIsDashingState(dashingNow)
  }
}

function stepPhysicsBody(params: {
  ctx: SceneActionContext
  body: RapierRigidBody
  dt: number
  isMoving: boolean
  steppingInEcto: boolean
}): { x: number; y: number; z: number } {
  const { ctx, body, dt, isMoving, steppingInEcto } = params
  const s = ctx.refs.simRef.current
  const upgradeSpeedMult = 1 + ctx.config.upgrades.chandelier * 0.08
  const fever = computeFeverState(s.streak, s.feverActive, ctx.config.activeRelic)
  const feverSpeedMult = s.feverActive ? fever.speedMultiplier : 1.0
  const ectoSlowMult = steppingInEcto && s.dashTimer <= 0 ? 0.62 : 1.0
  const dashMult = s.dashTimer > 0 ? getConfig('dashSpeedMultiplier') : 1.0
  const targetSpeed =
    getConfig('playerSpeed') * upgradeSpeedMult * feverSpeedMult * ectoSlowMult * dashMult

  const targetVx = isMoving ? _moveDir.x * targetSpeed : 0
  const targetVz = isMoving ? _moveDir.z * targetSpeed : 0
  const rate = isMoving ? getConfig('steerRate') : getConfig('steerReturnRate')
  ctx.refs.velRef.current.x = approach(ctx.refs.velRef.current.x, targetVx, rate, dt)
  ctx.refs.velRef.current.z = approach(ctx.refs.velRef.current.z, targetVz, rate, dt)

  const curVel = body.linvel()
  body.setLinvel(
    toVec3({ x: ctx.refs.velRef.current.x, y: curVel.y, z: ctx.refs.velRef.current.z }),
    true,
  )
  return body.translation()
}

export interface PlayerMovementParams {
  ctx: SceneActionContext
  dt: number
  input: InputSnapshot
  touch: TouchState
  ecto: DashEctoStepResult
}

/** Updates Caretaker Rapier rigidbody velocity, swept Ectoplasm cleanse, rotation, and anim state. */
export function stepPlayerMovement({ ctx, dt, input, touch, ecto }: PlayerMovementParams): void {
  const trackers = ctx.refs.trackersRef.current
  const body = ctx.refs.bodyRef.current
  const visual = ctx.refs.playerVisualRef.current

  if (body && visual && isBodyAlive(body)) {
    const isMoving = readMoveDirection(input, touch)
    advanceFootstepsAndTrail(ctx, dt, isMoving, ecto.steppingInEcto)
    const pos = stepPhysicsBody({ ctx, body, dt, isMoving, steppingInEcto: ecto.steppingInEcto })
    ctx.refs.playerPosRef.current.set(pos.x, pos.y, pos.z)
    sweepDashEctoCleanse(ctx, ecto, pos.x, pos.z)
    updateCaretakerVisualAndAnim(ctx, visual, dt, isMoving)
  }

  if (ecto.steppingInEcto !== trackers.prevInEcto) {
    trackers.prevInEcto = ecto.steppingInEcto
    ctx.setters.setInEctoState(ecto.steppingInEcto)
    if (ecto.steppingInEcto) {
      haptics.trigger('ectoSquelch')
    }
  }
}
