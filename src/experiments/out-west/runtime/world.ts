import { createPhysicsWorld, type PhysicsWorldOptions } from 'colyseus-cloudflare/physics'
import {
  type AppBase,
  BODYGROUP_STATIC,
  BODYGROUP_TRIGGER,
  BODYMASK_ALL,
  Entity,
  GraphNode,
  Mesh,
  MeshInstance,
  Model,
  StandardMaterial,
  Vec3,
} from 'playcanvas'
import { ENVIRONMENT_PROPS } from '../content/environment-props.ts'
import type { ShotRay } from '../ffa/sim/combat.ts'
import { BODY_HEIGHT, CROUCH_HEIGHT, FALL_GRAVITY_SCALE, GRAVITY } from '../ffa/sim/constants.ts'
import { roofWalkAt } from '../ffa/sim/roofwalks.ts'
import { motorFrame, newMotion } from './abilities.ts'
import {
  type CollisionData,
  MAX_PLAYERS,
  neutralInput,
  PHYSICS_HZ,
  type PlayerInput,
  type PlayerState,
  SIMULATION_HZ,
  type StaticColliderSource,
  type StaticWorldHit,
} from './protocol.ts'
export interface SimulationOptions extends PhysicsWorldOptions {
  collision: CollisionData
}
export function createSimulation(options: SimulationOptions) {
  const { app, physics } = createPhysicsWorld({ ...options, gravity: options.gravity ?? GRAVITY })
  const players = new Map<string, PlayerState>()
  const entities = new Map<string, Entity>()
  let disposed = false
  const colliders = addColliders(app, options.collision)
  const props = propColliders(app, options.collision, colliders.sources)
  function addPlayer(
    id: string,
    position: readonly [number, number, number] = [0, 3, 0],
  ): PlayerState {
    if (disposed) {
      throw new Error('Simulation disposed')
    }
    if (players.has(id)) {
      throw new Error('Duplicate player')
    }
    if (players.size >= MAX_PLAYERS) {
      throw new Error('Room full')
    }
    const entity = new Entity(id, app)
    entity.setPosition(...position)
    entity.addComponent('collision', { type: 'capsule', radius: 0.4, height: 1.8 })
    entity.addComponent('rigidbody', {
      type: 'dynamic',
      mass: 80,
      friction: 0,
      angularFactor: new Vec3(0, 0, 0),
      restitution: 0,
      linearDamping: 0,
    })
    app.root.addChild(entity)
    const state: PlayerState = {
      id,
      motion: newMotion(position[0], position[1] - 0.9, position[2]),
      x: position[0],
      y: position[1],
      z: position[2],
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      grounded: false,
      crouched: false,
      hp: 100,
      ammo: 6,
      seq: 0,
      lastButtons: 0,
    }
    players.set(id, state)
    entities.set(id, entity)
    return state
  }
  function removePlayer(id: string) {
    entities.get(id)?.destroy()
    entities.delete(id)
    players.delete(id)
  }
  function prepare(id: string, state: PlayerState, input: PlayerInput) {
    const entity = entities.get(id)
    const body = entity?.rigidbody
    if (!(entity && body)) {
      return
    }
    const position = entity.getPosition()
    const oldHeight = entity.collision?.height ?? 1.8
    const motion = state.motion ?? newMotion(state.x, state.y - 0.9, state.z)
    state.motion = motion
    motion.x = position.x
    motion.y = position.y - oldHeight / 2
    motion.z = position.z
    motion.vy = body.linearVelocity.y
    const cast = (from: import('./abilities.ts').Point, to: import('./abilities.ts').Point) =>
      physics.raycastFirst(new Vec3(...from), new Vec3(...to), {
        filterCollisionMask: BODYMASK_ALL ^ BODYGROUP_TRIGGER,
        filterCallback: (target: Entity) => target !== entity,
      })
    const hit = cast([motion.x, motion.y + 0.08, motion.z], [motion.x, motion.y - 0.15, motion.z])
    motion.grounded = hit !== null && hit.normal.y > 0.65
    const motor = motorFrame(motion, input, state.lastButtons ?? 0, cast)
    let height = motor.height
    if (
      height > oldHeight &&
      cast([motion.x, motion.y + oldHeight, motion.z], [motion.x, motion.y + height, motion.z])
    ) {
      height = oldHeight
    }
    if (height !== oldHeight && entity.collision) {
      entity.collision.height = height
      body.teleport(position.x, position.y + (height - oldHeight) / 2, position.z)
    }
    body.type = motor.position ? 'kinematic' : 'dynamic'
    if (motor.position) {
      body.teleport(motor.position[0], motor.position[1] + height / 2, motor.position[2])
    }
    const fall = motor.vy > 0 ? 1 : FALL_GRAVITY_SCALE
    body.gravityScale = motor.gravity ? fall : 0
    const ctx = { body, position, motion, motor, height, cast, gravity: physics.gravity.y }
    stepRiser(ctx)
    if (motor.gravity && !motion.grounded && !motor.position) {
      landOnSupport(ctx)
    }
    body.linearVelocity = new Vec3(motor.vx, motor.vy, motor.vz)
    state.yaw = input.yaw
    state.pitch = input.pitch
    state.seq = input.seq
    state.lastButtons = input.buttons
  }
  function step(inputs: ReadonlyMap<string, PlayerInput>) {
    if (disposed) {
      throw new Error('Simulation disposed')
    }
    for (const [id, state] of players) {
      prepare(id, state, inputs.get(id) ?? neutralInput())
    }
    for (let i = 0; i < PHYSICS_HZ / SIMULATION_HZ; i++) {
      physics.step(1 / PHYSICS_HZ)
    }
    for (const [id, state] of players) {
      const entity = entities.get(id)
      const body = entity?.rigidbody
      if (!(entity && body)) {
        continue
      }
      const pos = entity.getPosition()
      const vel = body.linearVelocity
      Object.assign(state, {
        x: pos.x,
        y: pos.y + 0.9 - (entity.collision?.height ?? 1.8) / 2,
        z: pos.z,
        vx: vel.x,
        vy: vel.y,
        vz: vel.z,
        crouched: (entity.collision?.height ?? BODY_HEIGHT) < BODY_HEIGHT,
      })
      updateMotion(state, entity, physics)
    }
  }
  function adopt(id: string, state: PlayerState) {
    if (restoreCapsule(entities.get(id), state)) {
      Object.assign(players.get(id) ?? {}, state, { lastButtons: state.lastButtons ?? 0 })
    }
  }
  function dispose() {
    if (disposed) {
      return
    }
    disposed = true
    props.destroy()
    colliders.material.destroy()
    app.destroy()
    for (const mesh of colliders.meshes) {
      mesh.destroy()
    }
    players.clear()
    entities.clear()
    colliders.sources.clear()
  }
  const queries = staticQueries(physics, colliders.sources)
  return {
    app,
    players,
    addPlayer,
    removePlayer,
    step,
    adopt,
    ...queries,
    // The view is obstructed by town geometry and intact cover. Window contact
    // triggers and rider capsules must not shorten the camera boom.
    cameraTrace(from: Vec3, to: Vec3): Vec3 | null {
      return (
        physics.raycastFirst(from, to, { filterCollisionMask: BODYGROUP_STATIC })?.point ?? null
      )
    },
    updateProps: props.update,
    resetProps: props.reset,
    dispose,
  }
}
export type Simulation = ReturnType<typeof createSimulation>
function restoreCapsule(entity: Entity | undefined, state: PlayerState): boolean {
  if (!entity?.rigidbody) {
    return false
  }
  if (entity.collision && state.crouched !== undefined) {
    const height = state.crouched ? CROUCH_HEIGHT : BODY_HEIGHT
    if (entity.collision.height !== height) {
      entity.collision.height = height
    }
  }
  entity.rigidbody.teleport(
    state.x,
    state.y - 0.9 + (entity.collision?.height ?? BODY_HEIGHT) / 2,
    state.z,
  )
  entity.rigidbody.linearVelocity = new Vec3(state.vx, state.vy, state.vz)
  return true
}
interface StepCtx {
  body: import('playcanvas').RigidBodyComponent
  position: Vec3
  motion: import('../ffa/sim/types.ts').MoveState
  motor: import('./abilities.ts').MotorFrame
  height: number
  cast: import('./abilities.ts').Cast
  gravity: number
}
function stepRiser({ body, position, motion, motor, height, cast }: StepCtx) {
  // Step over shallow stair risers using engine support and head-clearance queries.
  const distance = Math.hypot(motor.vx, motor.vz)
  if (motion.grounded && distance > 0.1) {
    const x = motion.x + (motor.vx / distance) * 0.5
    const z = motion.z + (motor.vz / distance) * 0.5
    const riser = cast([motion.x, motion.y + 0.08, motion.z], [x, motion.y + 0.08, z])
    if (riser) {
      const support = cast([x, motion.y + 0.4, z], [x, motion.y + 0.02, z])
      if (
        support &&
        support.normal.y > 0.65 &&
        !cast([motion.x, motion.y + height, motion.z], [x, support.point.y + height, z])
      ) {
        body.teleport(position.x, support.point.y + height / 2, position.z)
      }
    }
  }
}
/**
 * Bullet detects contacts before integrating, so a fast fall sinks a substep into the floor and
 * pops back out. Arrive on the support this tick instead.
 */
function landOnSupport({ body, motion, motor, cast, gravity }: StepCtx) {
  const dt = 1 / SIMULATION_HZ
  const drop = -(motor.vy * dt + 0.5 * gravity * body.gravityScale * dt * dt)
  if (drop <= 0) {
    return
  }
  const x = motion.x + motor.vx * dt
  const z = motion.z + motor.vz * dt
  const hit = cast([x, motion.y + 0.05, z], [x, motion.y - drop - 0.05, z])
  if (!hit || hit.normal.y <= 0.65 || hit.point.y > motion.y) {
    return
  }
  body.gravityScale = 0
  motor.vy = (hit.point.y - motion.y) / dt
}
function updateMotion(
  state: PlayerState,
  entity: Entity,
  physics: import('playcanvas').RigidBodyComponentSystem,
) {
  if (state.motion) {
    const motion = state.motion
    motion.x = state.x
    motion.y = state.y - 0.9
    motion.z = state.z
    motion.vy = state.vy
    motion.airPeakY = Math.max(motion.airPeakY, motion.y)
    const hit = physics.raycastFirst(
      new Vec3(state.x, motion.y + 0.1, state.z),
      new Vec3(state.x, motion.y - 0.15, state.z),
      { filterCallback: (target: Entity) => target !== entity },
    )
    motion.grounded = hit !== null && hit.normal.y > 0.65
    state.grounded = motion.grounded
    motion.fallDamage = motion.grounded
      ? Math.max(0, Math.round((motion.airPeakY - (hit?.point.y ?? motion.y) - 9.6) * 10))
      : 0
    const deck = roofWalkAt(motion.roof)
    if (
      deck &&
      (motion.x < deck.x ||
        motion.x > deck.x + deck.w ||
        motion.z < deck.z ||
        motion.z > deck.z + deck.d)
    ) {
      motion.roof = 0
    }
    if (motion.grounded) {
      motion.airPeakY = motion.y
      motion.support = motion.y
    }
    motion.fallTicks = !motion.grounded && motion.vy < 0 ? motion.fallTicks + 1 : 0
  }
}
function addStaticCollider(
  app: AppBase,
  sources: Map<Entity, StaticColliderSource>,
  source: StaticColliderSource,
  {
    col,
    pos,
    rot,
  }: {
    col: object
    pos?: readonly [number, number, number]
    rot?: readonly [number, number, number]
  },
) {
  const entity = new Entity('collision', app)
  if (pos) {
    entity.setPosition(...pos)
  }
  if (rot) {
    entity.setEulerAngles(...rot)
  }
  entity.addComponent('collision', col)
  entity.addComponent('rigidbody', { type: 'static', friction: 0.8 })
  app.root.addChild(entity)
  sources.set(entity, source)
  return entity
}
function addColliders(app: AppBase, collision: CollisionData) {
  const material = new StandardMaterial()
  const meshes: Mesh[] = []
  const sources = new Map<Entity, StaticColliderSource>()
  for (const [index, box] of collision.boxes.entries()) {
    addStaticCollider(
      app,
      sources,
      { kind: 'box', index, id: box.id ?? null },
      {
        col: { type: 'box', halfExtents: new Vec3(...box.halfExtents) },
        pos: box.center,
        ...(box.rotation ? { rot: box.rotation } : {}),
      },
    )
  }
  for (const [index, source] of collision.meshes.entries()) {
    const mesh = new Mesh(app.graphicsDevice)
    mesh.setPositions([...source.positions])
    mesh.setIndices([...source.indices])
    mesh.update()
    meshes.push(mesh)
    const model = new Model()
    model.graph = new GraphNode('collision-mesh')
    model.meshInstances = [new MeshInstance(mesh, material, model.graph)]
    addStaticCollider(
      app,
      sources,
      { kind: 'mesh', index, id: source.id ?? null },
      { col: { type: 'mesh', model } },
    )
  }
  return { meshes, material, sources }
}
function propColliders(
  app: AppBase,
  collision: CollisionData,
  sources: Map<Entity, StaticColliderSource>,
) {
  const groups = [...sources].flatMap(([entity, source]) => {
    const parts = ENVIRONMENT_PROPS.map((prop, index) => ({ prop, index })).filter(
      ({ prop }) => `cover:${prop.cover}` === source.id,
    )
    const box = source.kind === 'box' ? collision.boxes[source.index] : undefined
    const first = parts[0]?.prop
    return box &&
      first &&
      !box.rotation &&
      box.center[0] === Math.floor(first.x) + 0.5 &&
      box.center[1] === 0.475 &&
      box.center[2] === Math.floor(first.z) + 0.5 &&
      box.halfExtents.every((v, i) => v === [0.5, 0.475, 0.5][i])
      ? [{ entity, source, parts, replaced: false, cells: new Map<number, Entity>() }]
      : []
  })
  const clearCells = (group: (typeof groups)[number]) => {
    for (const entity of group.cells.values()) {
      sources.delete(entity)
      entity.destroy()
    }
    group.cells.clear()
  }
  const update = (health: Uint8Array) => {
    for (const group of groups) {
      if (!group.replaced && group.parts.every(({ index }) => health[index] !== 0)) {
        continue
      }
      if (!group.replaced) {
        group.replaced = true
        group.entity.enabled = false
        for (const { prop, index } of group.parts) {
          if (health[index] === 0) {
            continue
          }
          const entity = addStaticCollider(
            app,
            sources,
            { ...group.source, id: prop.id },
            {
              col: {
                type: 'box',
                halfExtents: new Vec3(...(prop.halfExtents as [number, number, number])),
              },
              pos: prop.center as [number, number, number],
            },
          )
          group.cells.set(index, entity)
        }
      }
      for (const [index, entity] of group.cells) {
        if (health[index] === 0) {
          sources.delete(entity)
          entity.destroy()
          group.cells.delete(index)
        }
      }
    }
  }
  const destroy = () => {
    for (const group of groups) {
      clearCells(group)
    }
    groups.length = 0
  }
  const reset = (health: Uint8Array) => {
    for (const group of groups) {
      clearCells(group)
      group.replaced = false
      group.entity.enabled = true
    }
    update(health)
  }
  return { update, reset, destroy }
}
function castStatic(
  physics: import('playcanvas').RigidBodyComponentSystem,
  sources: ReadonlyMap<Entity, StaticColliderSource>,
  ray: ShotRay,
) {
  const from = new Vec3(ray.ox, ray.oy, ray.oz)
  const to = new Vec3(
    ray.ox + ray.dx * ray.maxT,
    ray.oy + ray.dy * ray.maxT,
    ray.oz + ray.dz * ray.maxT,
  )
  const hit = physics.raycastFirst(from, to, {
    filterCallback: (target: Entity) => sources.has(target),
  })
  return hit ? { hit, distance: hit.point.distance(from) } : null
}
/** Both APIs use the same native query and world-owned source registry. */
function staticQueries(
  physics: import('playcanvas').RigidBodyComponentSystem,
  sources: ReadonlyMap<Entity, StaticColliderSource>,
) {
  const castWorld = (ray: ShotRay) => castStatic(physics, sources, ray)?.distance ?? null
  const castWorldHit = (ray: ShotRay): StaticWorldHit | null => {
    const res = castStatic(physics, sources, ray)
    const collider = res && sources.get(res.hit.entity)
    return res && collider
      ? {
          collider,
          distance: res.distance,
          point: { x: res.hit.point.x, y: res.hit.point.y, z: res.hit.point.z },
          normal: { x: res.hit.normal.x, y: res.hit.normal.y, z: res.hit.normal.z },
        }
      : null
  }
  return { castWorld, castWorldHit }
}
