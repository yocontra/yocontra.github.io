import type { AnimTrack, ContainerResource, Entity } from 'playcanvas'
import { ASSETS, DYNAMIC_ASSETS } from '../content/manifest.ts'
import { DEFAULT_LOADOUT, type Loadout } from '../data/catalog.ts'
import type { Dyes } from '../data/dye.ts'
import { DuelActor } from '../duel/native-actor.ts'
import {
  attachHeldWeapon,
  equippedActor,
  setRigidEquipmentBatching,
} from '../scene/native-equipment.ts'
import { prepareNativeMaterials } from '../scene/native-materials.ts'
import type { AnimatedRider } from './actor-animation.ts'
import { createRiderPose, type RiderPose } from './actor-pose.ts'
import type { GameApplication } from './application.ts'
import type { NativeRagdolls } from './ragdolls.ts'
export interface RiderAppearance {
  loadout: Loadout
  dyes: Dyes
  key: string
}
export interface PreparedCharacterBundle {
  readonly root: Entity
  dispose: () => void
  take: () => { actor: DuelActor; key: string; release: () => void }
}
export interface Rider extends AnimatedRider {
  key: string
  throwingUntil: number
  dead: boolean
  pose: RiderPose
  held: Map<string, Entity>
  heldPending: Set<string>
  heldFailures: Set<string>
}
export async function commonCharacters(game: GameApplication): Promise<() => void> {
  const [, fallback] = await Promise.all([
    game.loadContainer(ASSETS.moves.url),
    game.loadContainer(ASSETS['outlaw-0'].url),
    game.loadContainer(DYNAMIC_ASSETS['held-rifle'].url),
    game.loadContainer(DYNAMIC_ASSETS['held-shotgun'].url),
  ])
  return prepareNativeMaterials(game, fallback.resource as ContainerResource)
}
export async function loadCharacterTracks(game: GameApplication): Promise<AnimTrack[]> {
  const moves = await game.loadContainer(ASSETS.moves.url)
  return (moves.resource as ContainerResource).animations.map((clip) => clip.resource as AnimTrack)
}
export async function prepareCharacters(
  game: GameApplication,
  appearance?: RiderAppearance,
): Promise<PreparedCharacterBundle> {
  const [own, common] = await Promise.allSettled([
    equippedActor(game, appearance?.loadout ?? DEFAULT_LOADOUT, appearance?.dyes ?? {}, {
      local: true,
      carryDrawn: true,
    }),
    commonCharacters(game),
  ])
  if (own.status === 'rejected' || common.status === 'rejected') {
    if (own.status === 'fulfilled') {
      own.value.destroy()
    }
    if (common.status === 'fulfilled') {
      common.value()
    }
    throw own.status === 'rejected' ? own.reason : (common as PromiseRejectedResult).reason
  }
  const actor = own.value
  const release = common.value
  actor.root.enabled = false
  let available = true
  return {
    root: actor.root,
    dispose() {
      if (available) {
        available = false
        actor.destroy()
        release()
      }
    },
    take() {
      if (!available) {
        throw new Error('Prepared character was already disposed or adopted')
      }
      available = false
      return { actor, key: appearance?.key ?? 'default', release }
    },
  }
}
export const createFallbackActor = (game: GameApplication, id: string, suffix = 'loading') =>
  DuelActor.create(game, ASSETS['outlaw-0'].url, `rider-${id}-${suffix}`)
export const createRiderActor = (
  game: GameApplication,
  id: string,
  isOwn: boolean,
  appearance: RiderAppearance | undefined,
): Promise<DuelActor> =>
  appearance
    ? equippedActor(game, appearance.loadout, appearance.dyes, { local: isOwn, carryDrawn: true })
    : DuelActor.create(
        game,
        ASSETS[`outlaw-${Math.abs(Number(id)) % 17}` as keyof typeof ASSETS].url,
        `rider-${id}`,
      )
export function createAssignedRider(ctx: {
  game: GameApplication
  ragdolls: NativeRagdolls
  tracks: readonly AnimTrack[]
  id: string
  actor: DuelActor
  key: string
  isOwn: boolean
  previous: Rider | undefined
}): Rider {
  const { game, ragdolls, tracks, id, actor, key, isOwn, previous } = ctx
  setRigidEquipmentBatching(game, actor, !isOwn)
  actor.root.tags.add(`rider:${id}`)
  game.frontierShadows?.registerRider(actor.root, id)
  for (const track of tracks) {
    if (!actor.hasAnimation(track.name)) {
      actor.model.anim?.baseLayer?.assignAnimation(track.name, track)
    }
  }
  const pose = createRiderPose(game, actor)
  ragdolls.release(id)
  previous?.actor.destroy()
  actor.root.enabled = false
  return {
    actor,
    key,
    clip: '',
    firingUntil: 0,
    throwingUntil: 0,
    dead: false,
    aim: pose.aim,
    weaponLayer: pose.weapon,
    pose,
    held: new Map(),
    heldPending: new Set(),
    heldFailures: new Set(),
  }
}
export function requestRiderHeldWeapon(
  game: GameApplication,
  rider: Rider,
  weapon: 'rifle' | 'shotgun',
  ctx: { aborted: () => boolean; onFailure: () => void },
): void {
  if (rider.held.has(weapon) || rider.heldPending.has(weapon) || rider.heldFailures.has(weapon)) {
    return
  }
  rider.heldPending.add(weapon)
  void attachHeldWeapon(game, rider.actor, weapon, DYNAMIC_ASSETS[`held-${weapon}`].url)
    .then((model) => {
      if (ctx.aborted() || !rider.actor.root.parent) {
        model.destroy()
        return
      }
      rider.held.set(weapon, model)
    })
    .catch(() => {
      if (rider.actor.root.parent) {
        rider.heldFailures.add(weapon)
        ctx.onFailure()
      }
    })
    .finally(() => rider.heldPending.delete(weapon))
}
