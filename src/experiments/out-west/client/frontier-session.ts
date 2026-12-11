import { BotDirector, freshBotName } from '../../../../api/src/town/bots.ts'
import { applyPractice, stakeRespawns } from '../../../../api/src/town/practice.ts'
import { ANGLE_SCALE, type ServerControl } from '../contract/town.ts'
import { DEFAULT_LOADOUT } from '../data/catalog.ts'
import {
  loadRecord,
  PRACTICE_PURSE_CAP,
  patchRecord,
  practiceBots,
  practiceOptions,
} from '../ffa/client/practice.ts'
import type { World } from '../ffa/sim/state.ts'
import type { InputFrame, SimEvent } from '../ffa/sim/types.ts'
import { addPlayer } from '../ffa/sim/world.ts'
import { loadAmmo } from '../runtime/ammo.ts'
import { createFrontierSimulation } from '../runtime/frontier.ts'
import {
  type CollisionData,
  type PlayerInput,
  type PlayerState,
  SIMULATION_HZ,
} from '../runtime/protocol.ts'
import { ShowdownJudge } from '../runtime/showdown.ts'
import { createEmitter } from './pc-utils.ts'
import { ownPresentation } from './player-pose.ts'
import { ShowdownInput } from './showdown-input.ts'
import type { GameSession } from './viewport.ts'
export interface FrontierSession extends GameSession {
  readonly world: World
  readonly selfSlot: number
  readonly banked: number
  readonly practice: boolean
  readonly lobbyId: string
  control: (text: string) => void
  subscribeControl: (listener: (control: ServerControl) => void) => () => void
  subscribe: (listener: (event: SimEvent) => void) => () => void
}
export function domainInput(input: PlayerInput, seq: number, tick: number): InputFrame {
  const turns = (-input.yaw - Math.PI / 2) / (Math.PI * 2)
  return {
    seq,
    moveX: Math.round(input.moveX * 127),
    moveZ: Math.round(input.moveZ * 127),
    aim: Math.round((((turns % 1) + 1) % 1) * ANGLE_SCALE) % ANGLE_SCALE,
    pitch: Math.round((input.pitch / (Math.PI / 2)) * 127),
    buttons: input.buttons,
    viewTime: tick,
  }
}
function syncPoses(simulation: ReturnType<typeof createFrontierSimulation>): void {
  for (const player of simulation.world.players) {
    const pose = player ? simulation.physics.players.get(String(player.id)) : undefined
    if (player && pose) {
      pose.hp = player.hp
      pose.ammo = player.ammo
    }
  }
}
function createPresentation(
  bodies: ReadonlyMap<string, PlayerState>,
  world: World,
  selfId: string,
) {
  const poses = new Map(bodies)
  const origins = new Map<string, { x: number; y: number; z: number; life: number }>()
  const life = (id: string) => world.players[Number(id)]?.spawnTick ?? -1
  return {
    poses,
    capture() {
      origins.clear()
      for (const [id, b] of bodies) {
        origins.set(id, { x: b.x, y: b.y, z: b.z, life: life(id) })
      }
    },
    present(alpha: number, input: PlayerInput) {
      poses.clear()
      for (const [id, body] of bodies) {
        const from = origins.get(id)
        const pose = { ...body }
        if (
          from &&
          from.life === life(id) &&
          Math.hypot(body.x - from.x, body.y - from.y, body.z - from.z) < 2
        ) {
          pose.x = from.x + (body.x - from.x) * alpha
          pose.y = from.y + (body.y - from.y) * alpha
          pose.z = from.z + (body.z - from.z) * alpha
        }
        poses.set(id, id === selfId ? ownPresentation(pose, input) : pose)
      }
    },
  }
}
/** Full Frontier domain rules and bots use the same native motor as online matches. */
export async function createLocalFrontierSession(
  collision: CollisionData,
  options: {
    bots?: number
    seed?: number
    cluster?: boolean
    spawn?: { x: number; z: number }
    name?: string
  } = {},
): Promise<FrontierSession> {
  const simulation = createFrontierSimulation({
    ammo: await loadAmmo(),
    collision,
    seed: options.seed ?? 7,
    practice: true,
  })
  const { world } = simulation
  const selfSlot = addPlayer(world, {
    accountId: 'local',
    name: options.name ?? 'You',
    level: 1,
    prestige: 0,
    bot: false,
  })
  const selfId = String(selfSlot)
  const bots = new BotDirector(world.seed)
  const record = loadRecord()
  let rules = practiceOptions(record)
  let banked = record.purse
  applyPractice(world, bots, rules)
  const stress = import.meta.env.DEV || import.meta.env.PUBLIC_OW_PERF_HARNESS === '1'
  for (let i = 0; i < practiceBots(options.bots, Boolean(stress)); i++) {
    addPlayer(world, {
      accountId: `bot-${i}`,
      name: freshBotName(i, new Set(world.players.flatMap((p) => (p ? [p.name] : [])))),
      level: 1 + (i % 5),
      prestige: 0,
      bot: true,
    })
  }
  const self = world.players[selfSlot]
  if (self && options.spawn) {
    Object.assign(self, { x: options.spawn.x, z: options.spawn.z })
  }
  if (stress && options.cluster && self) {
    bots.rally = selfSlot
    for (const p of world.players) {
      if (p?.bot) {
        const angle = p.id * 2.399_963
        const radius = 4 + (p.id % 6)
        p.x = self.x + Math.cos(angle) * radius
        p.z = self.z + Math.sin(angle) * radius
      }
    }
  }
  const listeners = createEmitter<SimEvent>()
  const controls = createEmitter<ServerControl>()
  const frames: (InputFrame | null)[] = Array.from({ length: 32 }, () => null)
  const deposits = new Set<number>()
  let elapsed = 0
  let seq = 0
  let disposed = false
  let paused = false
  const judge = new ShowdownJudge(world.seed)
  const showdownInput = new ShowdownInput({
    world,
    self: selfSlot,
    send(text) {
      const msg = JSON.parse(text) as { showdownId: number; localMs: number | null }
      judge.shot(msg.showdownId, selfSlot, msg.localMs, performance.now())
    },
  })
  const judgeHost = {
    world,
    sessionOf: (id: number) =>
      id === selfSlot
        ? {
            rtt: [],
            tcpRtt: null,
            peer: {
              send(text: string) {
                const control = JSON.parse(text) as ServerControl
                showdownInput.control(control)
                controls.emit(control)
              },
            },
          }
        : undefined,
  }
  simulation.step([])
  syncPoses(simulation)
  const presentation = createPresentation(simulation.physics.players, world, selfId)
  return {
    selfId,
    selfSlot,
    practice: true,
    lobbyId: 'loopback',
    subscribeControl: controls.sub,
    control(text) {
      const msg = JSON.parse(text) as {
        type: string
        on?: boolean
        showdownId?: number
        localMs?: number
      }
      if (msg.type === 'showdown_shot') {
        judge.shot(msg.showdownId ?? -1, selfSlot, msg.localMs ?? null, performance.now())
      } else if (msg.type === 'practice_pause') {
        paused = msg.on === true
      } else if (msg.type === 'practice_record') {
        rules = practiceOptions()
        applyPractice(world, bots, rules)
      }
    },
    world,
    players: presentation.poses,
    appearance: (id) =>
      id === selfId ? { loadout: DEFAULT_LOADOUT, dyes: {}, key: 'local-player' } : undefined,
    get banked() {
      return banked
    },
    subscribe: listeners.sub,
    update(dt, input) {
      if (disposed || paused) {
        return
      }
      showdownInput.sample(input)
      elapsed = Math.min(0.2, elapsed + dt)
      while (elapsed >= 1 / SIMULATION_HZ) {
        presentation.capture()
        frames.fill(null)
        frames[selfSlot] = domainInput(input, seq++, world.tick)
        bots.frames(world, frames)
        stakeRespawns(world, rules)
        simulation.step(frames)
        judge.update(judgeHost, performance.now())
        syncPoses(simulation)
        for (const e of world.events) {
          listeners.emit(e)
        }
        for (const d of world.deposits) {
          if (d.playerId !== selfSlot || deposits.has(d.seq)) {
            continue
          }
          deposits.add(d.seq)
          banked = Math.min(PRACTICE_PURSE_CAP, banked + d.amount + d.commission)
          controls.emit({
            type: 'deposit',
            seq: d.seq,
            amount: d.amount,
            commission: d.commission,
            banked,
            ok: true,
          })
          patchRecord({ purse: banked, firstBank: true })
        }
        world.deposits.length = 0
        elapsed -= 1 / SIMULATION_HZ
      }
      presentation.present(elapsed * SIMULATION_HZ, input)
    },
    cameraTrace: simulation.physics.cameraTrace,
    dispose() {
      if (!disposed) {
        disposed = true
        listeners.clear()
        controls.clear()
        simulation.dispose()
      }
    },
  }
}
