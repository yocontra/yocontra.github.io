import { Predict, type Room, type SeatReservation } from '@colyseus/sdk'
import { batchInputs } from 'colyseus-cloudflare/client'
import { COLLISION_VERSION } from '../content/manifest.ts'
import { type ServerControl, TOWN_WIRE_VERSION } from '../contract/town.ts'
import { isRecord } from '../contract/validate.ts'
import { normalizeLoadout } from '../data/catalog.ts'
import type { Dyes } from '../data/dye.ts'
import { createWorld } from '../ffa/sim/state.ts'
import type { SimEvent } from '../ffa/sim/types.ts'
import { API_URL, getAccessToken } from '../net/auth.ts'
import { pageTurnstile } from '../net/turnstile.ts'
import { loadAmmo } from '../runtime/ammo.ts'
import {
  Buttons,
  type CollisionData,
  type PlayerInput,
  type PlayerState,
  PROTOCOL_VERSION,
} from '../runtime/protocol.ts'
import { FrontierState, MoveInput, type PlayerRecord } from '../runtime/schema.ts'
import { createSimulation } from '../runtime/world.ts'
import type { Appearance } from './actors.ts'
import { FrontierRoomClient, waitForPlayer } from './frontier-room-client.ts'
import type { FrontierSession } from './frontier-session.ts'
import { createEmitter } from './pc-utils.ts'
import {
  authoritativePlayerState,
  predictionInput,
  RenderedVelocity,
  snapshotPresentation,
} from './player-pose.ts'
import { playerLifetimeSync, REMOTE_POSE, REMOTE_YAW } from './prediction-lifecycle.ts'
import { type ConnectionNotice, reconnectableSession } from './reconnect-session.ts'
import { ShowdownInput } from './showdown-input.ts'
import {
  applyFrontierState,
  assertCompatibility,
  createEnvironmentSnapshotReader,
} from './state.ts'

interface JoinResponse {
  reservation: SeatReservation
  lobbyId: string
  wsUrl: string
  banked: number
}
export interface RemoteSessionOptions {
  apiUrl?: string
  lobbyId?: string
  getToken?: () => Promise<string | null>
  onState?: ConnectionNotice
  onControl?: (control: ServerControl) => void
}
async function requireToken(options: RemoteSessionOptions): Promise<string> {
  const token = await (options.getToken ?? getAccessToken)()
  if (!token) {
    throw new Error('Sign in to play Frontier.')
  }
  return token
}
/** Read cosmetic assets before reserving a live seat; downloads must not consume spawn protection. */
export async function loadRemoteAppearance(
  options: RemoteSessionOptions = {},
  signal?: AbortSignal,
): Promise<Appearance> {
  const token = await requireToken(options)
  signal?.throwIfAborted()
  const request = new AbortController()
  const cancel = () => request.abort(signal?.reason)
  const timeout = setTimeout(
    () => request.abort(new DOMException('Could not load your rider in time.', 'TimeoutError')),
    15_000,
  )
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    const response = await fetch(`${options.apiUrl ?? API_URL}/me`, {
      headers: { authorization: `Bearer ${token}` },
      signal: request.signal,
    })
    const profile: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      throw new Error(
        response.status === 401
          ? 'Sign in to play Frontier.'
          : 'Could not load your rider. Check your connection and try again.',
      )
    }
    if (!(isRecord(profile) && isRecord(profile.loadout) && isRecord(profile.dyes))) {
      throw new Error('Could not load your rider. Try again.')
    }
    const appearance = { loadout: normalizeLoadout(profile.loadout), dyes: profile.dyes as Dyes }
    return { ...appearance, key: JSON.stringify(appearance) }
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', cancel)
  }
}
async function reserve(options: RemoteSessionOptions): Promise<JoinResponse> {
  const token = await requireToken(options)
  const turnstileToken = await pageTurnstile().take()
  if (!turnstileToken) {
    throw new Error('Could not verify this device. Try again.')
  }
  const response = await fetch(`${options.apiUrl ?? API_URL}/town/native/join`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      wire: TOWN_WIRE_VERSION,
      protocol: PROTOCOL_VERSION,
      collision: COLLISION_VERSION,
      turnstileToken,
      ...(options.lobbyId ? { lobbyId: options.lobbyId } : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  })
  const value = (await response.json()) as JoinResponse & { error?: string; reason?: string }
  if (!response.ok) {
    throw new Error(value.error ?? value.reason ?? 'Could not join Frontier.')
  }
  if (!(value.reservation && value.lobbyId && value.wsUrl)) {
    throw new Error('The server returned an invalid reservation.')
  }
  return value
}
/** Colyseus owns prediction/reconciliation; the adapter supplies the native motor and pose. */
export function createRemoteFrontierSession(
  collision: CollisionData,
  options: RemoteSessionOptions = {},
): Promise<FrontierSession> {
  return reconnectableSession(
    (onState) => connectOnce(collision, { ...options, onState }),
    options.onState,
  )
}
async function connectOnce(
  collision: CollisionData,
  options: RemoteSessionOptions,
): Promise<FrontierSession> {
  const ammo = await loadAmmo()
  const reservation = await reserve(options)
  const query = new URL(reservation.wsUrl).searchParams.toString()
  const client = new FrontierRoomClient(
    `${options.apiUrl ?? API_URL}/town/${reservation.lobbyId}?${query}`,
    reservation.banked,
    options.onState,
  )
  const room = await client.consumeSeatReservation(reservation.reservation, FrontierState)
  let prediction: ReturnType<typeof createSimulation> | undefined
  try {
    const self = await waitForPlayer(room, client.signal)
    client.signal.throwIfAborted()
    assertCompatibility(room.state)
    prediction = createSimulation({ ammo, collision })
    return connectSession(room, self, prediction, {
      client,
      ...options,
      lobbyId: reservation.lobbyId,
    })
  } catch (error) {
    client.release()
    prediction?.dispose()
    void room.leave()
    throw error
  }
}
function connectSession(
  room: Room<unknown, FrontierState>,
  self: PlayerRecord,
  physics: ReturnType<typeof createSimulation>,
  options: RemoteSessionOptions & { client: FrontierRoomClient; lobbyId: string },
): FrontierSession {
  const world = createWorld()
  const selfId = self.id
  const selfSlot = Number(selfId)
  const poses = new Map<string, PlayerState>()
  const appearances = new Map<string, Appearance>()
  const renderedVelocity = new RenderedVelocity()
  const listeners = createEmitter<SimEvent>()
  const controls = createEmitter<ServerControl>()
  let disposed = false
  const packets = batchInputs(room.connection)
  let lastButtons = 0
  physics.addPlayer(selfId, [self.x, self.y + 0.9, self.z])
  const predict = Predict.get(room, { mode: 'lerp', delay: 100 })
  predict.attachAll('players', REMOTE_POSE)
  predict.attachAll('players', REMOTE_YAW)
  const input = room.input({ type: MoveInput, mode: 'reliable' })
  const showdownInput = new ShowdownInput({
    world,
    self: selfSlot,
    send: (text) => room.send('control', JSON.parse(text)),
  })
  let propSeed: number | undefined
  let propTick = -1
  const readEnvironment = createEnvironmentSnapshotReader()
  const syncPropCollision = () => {
    const { seed, health } = readEnvironment(room.state.game)
    if (seed === propSeed && room.state.tick < propTick) {
      return
    }
    if (propSeed !== undefined && seed !== propSeed) {
      if (room.state.tick >= propTick) {
        throw new Error('Invalid town epoch')
      }
      physics.resetProps(health)
    } else {
      physics.updateProps(health)
    }
    propSeed = seed
    propTick = room.state.tick
  }
  const mine = predict.sim({
    input,
    world: { physics },
    step: (_context, local, command) =>
      local.physics.step(new Map([[selfId, predictionInput(command, self)]])),
    adopt: (local) => {
      syncPropCollision()
      const previous = local.physics.players.get(selfId)
      if (previous) {
        local.physics.adopt(selfId, authoritativePlayerState(self, previous))
      }
    },
    pose: (local) => {
      const player = local.physics.players.get(selfId)
      return {
        x: player?.x ?? self.x,
        y: (player?.y ?? self.y + 0.9) - 0.9,
        z: player?.z ?? self.z,
      }
    },
    smoothMs: 90,
    snap: 2,
  })
  const syncLives = playerLifetimeSync(selfId, predict, mine, (id) => renderedVelocity.reset(id))
  const sync = (): void => {
    syncLives(room.state.players.values())
    applyFrontierState(room.state, world, poses, appearances)
    syncPropCollision()
  }
  room.onStateChange(sync)
  sync()
  options.client.attach({
    events: (events) => {
      for (const e of events) {
        listeners.emit(e)
      }
    },
    control(control) {
      showdownInput.control(control)
      options.onControl?.(control)
      controls.emit(control)
    },
  })
  options.onState?.('open')
  const renderPlayer = (record: PlayerRecord, intent: PlayerInput): PlayerState => {
    if (record.id === selfId) {
      return snapshotPresentation(
        record,
        { x: mine.value('x'), y: mine.value('y') + 0.9, z: mine.value('z') },
        { predicted: physics.players.get(selfId), intent, yaw: intent.yaw },
      )
    }
    return renderedVelocity.sample(
      snapshotPresentation(
        record,
        {
          x: predict.value(record, 'x'),
          y: predict.value(record, 'y') + 0.9,
          z: predict.value(record, 'z'),
        },
        { predicted: undefined, intent: undefined, yaw: predict.value(record, 'yaw') },
      ),
      record.spawnTick,
      performance.now(),
    )
  }
  const flushMask =
    Buttons.fire | Buttons.jump | Buttons.roll | Buttons.interact | Buttons.throw | Buttons.callout
  return {
    selfId,
    selfSlot,
    practice: false,
    lobbyId: options.lobbyId,
    control: (text) => room.send('control', JSON.parse(text)),
    subscribeControl: controls.sub,
    world,
    players: poses,
    appearance: (id) => appearances.get(id),
    get banked() {
      return options.client.banked
    },
    subscribe: listeners.sub,
    update(_dt, intent, frameTime = performance.now()) {
      if (disposed) {
        return
      }
      showdownInput.sample(intent)
      const due = Math.min(4, predict.tick(frameTime))
      for (let i = 0; i < due; i++) {
        Object.assign(input.data, intent, { viewTime: world.tick - 2 })
        input.send()
        if (intent.buttons & ~lastButtons & flushMask) {
          packets.flush()
        }
        lastButtons = intent.buttons
      }
      poses.clear()
      for (const record of room.state.players.values()) {
        poses.set(record.id, renderPlayer(record, intent))
      }
      renderedVelocity.retain(poses)
    },
    cameraTrace: physics.cameraTrace,
    dispose() {
      if (!disposed) {
        disposed = true
        options.client.release()
        listeners.clear()
        controls.clear()
        packets.dispose()
        predict.dispose()
        physics.dispose()
        void room.leave()
      }
    },
  }
}
