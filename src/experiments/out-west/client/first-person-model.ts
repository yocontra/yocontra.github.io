/** One native local arms presentation; the physical rider and its shadow never move with it. */
import { Entity, type GraphNode, type MeshInstance, Quat, Vec3 } from 'playcanvas'
import { DYNAMIC_ASSETS } from '../content/manifest.ts'
import { outfitArms } from '../content/outfit-arms.ts'
import { DEFAULT_LOADOUT } from '../data/catalog.ts'
import type { DuelActor } from '../duel/native-actor.ts'
import type { Player } from '../ffa/sim/types.ts'
import type { PlayerInput, PlayerState } from '../runtime/protocol.ts'
import { attachHeldWeapon, equippedActor, fitId } from '../scene/native-equipment.ts'
import { playWeaponMount } from '../scene/native-weapon-animation.ts'
import {
  animateRider,
  beginRecoil,
  displayedWeapon,
  heldWeapon,
  syncDynamiteThrow,
} from './actor-animation.ts'
import { createRiderPose } from './actor-pose.ts'
import type { Appearance } from './actors.ts'
import type { GameApplication } from './application.ts'
import { loadViewmodelTracks } from './first-person-curves.ts'
import { viewmodelLayer } from './first-person-layer.ts'
import { ViewmodelMotion } from './first-person-motion.ts'
import {
  type Arms,
  applyWorldMask,
  presentViewmodelArms,
  restoreWorldMask,
} from './first-person-pose.ts'
import {
  advanceSights,
  type HeldWeapon,
  RESTING_SIGHT,
  type Sight,
  sightState,
} from './first-person-sights.ts'

export interface FirstPersonRequest {
  id: string
  world: DuelActor
  player: PlayerState
  domain: Player | undefined
  appearance: Appearance | undefined
  throwingUntil?: number
}

function armsKey(request: FirstPersonRequest): string {
  const loadout = request.appearance?.loadout ?? DEFAULT_LOADOUT
  return `${fitId(loadout)}:${request.appearance?.key ?? 'default'}:${request.world.root.getGuid()}`
}

function requestIdentity(request: FirstPersonRequest): string {
  return `${request.id}:${request.domain?.spawnTick ?? 'none'}:${armsKey(request)}`
}

export class FirstPersonModel {
  private readonly game: GameApplication
  private readonly rig: Entity
  private readonly layer: ReturnType<typeof viewmodelLayer>
  private current: Arms | undefined
  private desired: FirstPersonRequest | undefined
  private pending: Promise<void> | undefined
  private pendingRoot: Entity | undefined
  private pendingIdentity: string | undefined
  private closed = false as boolean
  private failure: string | undefined
  private readonly urls = new Map<string, number>()
  private masked: Entity | undefined
  private readonly masks = new Map<MeshInstance, { pass: number; cull: boolean }>()
  private life: number | undefined
  private readonly motion = new ViewmodelMotion()
  private readonly sights = sightState()
  private sight: Sight = RESTING_SIGHT
  private readonly sightPosition = new Vec3()
  private readonly sightRotation = new Quat()
  private sighted = false as boolean

  constructor(game: GameApplication) {
    this.game = game
    this.layer = viewmodelLayer(game)
    this.rig = new Entity('viewmodel-rig', game.app)
    game.stage.addChild(this.rig)
  }

  get failed(): boolean {
    return Boolean(this.failure)
  }

  /** Arms are presented with sight landmarks for the held weapon. */
  get ready(): boolean {
    const arms = this.current
    return Boolean(
      arms?.actor.root.enabled &&
      this.desired &&
      armsKey(this.desired) === arms.key &&
      arms.actor.muzzleSocket(),
    )
  }

  retry(): void {
    this.failure = undefined
  }

  async prepare(request: FirstPersonRequest): Promise<void> {
    this.want(request)
    await this.awaitPrepared(requestIdentity(request))
  }

  private async awaitPrepared(identity: string): Promise<void> {
    if (this.closed || !this.desired || requestIdentity(this.desired) !== identity) {
      return
    }
    const pending = this.load(this.desired)
    if (!pending) {
      return
    }
    // Keep exactly one build in flight while coalescing superseding requests.
    await pending
    await this.awaitPrepared(identity)
  }

  private want(request: FirstPersonRequest | undefined): void {
    if (this.closed) {
      return
    }
    this.desired = request
    const alive = request && request.player.hp > 0
    if (!alive) {
      this.masked = restoreWorldMask(this.masks)
    }
    if (!alive || (this.current && this.current.key !== armsKey(request))) {
      this.hide()
    }
    if (!alive || requestIdentity(request) !== this.pendingIdentity) {
      this.pendingRoot?.destroy()
    }
  }

  private lease(url: string, delta: number): void {
    const users = (this.urls.get(url) ?? 0) + delta
    if (users > 0) {
      this.urls.set(url, users)
    } else {
      this.urls.delete(url)
      this.game.releaseContainer(url)
    }
  }

  private release(arms: Arms): void {
    arms.actor.destroy()
    this.lease(arms.url, -1)
  }

  private load(request: FirstPersonRequest): Promise<void> | undefined {
    const key = armsKey(request)
    if (
      this.closed ||
      request.player.hp <= 0 ||
      this.current?.key === key ||
      this.failure === key
    ) {
      return undefined
    }
    if (this.pending) {
      return this.pending
    }
    const asset = outfitArms[fitId(request.appearance?.loadout ?? DEFAULT_LOADOUT)]
    if (!asset) {
      this.failure = key
      return undefined
    }
    const staging = new Entity('viewmodel-pending', this.game.app)
    staging.enabled = false
    this.rig.addChild(staging)
    this.pendingRoot = staging
    const identity = requestIdentity(request)
    this.pendingIdentity = identity
    this.lease(asset.url, 1)
    this.pending = this.build(request, asset.url, { key, identity, staging }).finally(() => {
      staging.destroy()
      this.pendingRoot = undefined
      this.pendingIdentity = undefined
      this.pending = undefined
    })
    return this.pending
  }

  private async build(
    request: FirstPersonRequest,
    url: string,
    { key, identity, staging }: { key: string; identity: string; staging: Entity },
  ): Promise<void> {
    let actor: DuelActor | undefined
    try {
      actor = await equippedActor(
        this.game,
        request.appearance?.loadout ?? DEFAULT_LOADOUT,
        request.appearance?.dyes ?? {},
        {
          viewmodel: {
            url,
            parent: staging,
            tracks: loadViewmodelTracks(this.game, request.world.tracks),
          },
        },
      )
      if (!staging.parent) {
        throw new DOMException('Viewmodel request was removed', 'AbortError')
      }
      const created = actor
      await Promise.all(
        (['rifle', 'shotgun'] as const).map((weapon) =>
          attachHeldWeapon(this.game, created, weapon, DYNAMIC_ASSETS[`held-${weapon}`].url),
        ),
      )
      const desired = this.desired
      if (this.closed || !staging.parent || !desired || requestIdentity(desired) !== identity) {
        actor.destroy()
        this.lease(url, -1)
        return
      }
      this.adoptBuiltArms({ actor, key, url, requestId: request.id, desired })
    } catch {
      actor?.destroy()
      this.lease(url, -1)
      if (
        !this.closed &&
        staging.parent &&
        this.desired &&
        requestIdentity(this.desired) === identity
      ) {
        this.failure = key
      }
    }
  }

  private adoptBuiltArms(ctx: {
    actor: DuelActor
    key: string
    url: string
    requestId: string
    desired: FirstPersonRequest
  }): void {
    const { actor, key, url, requestId, desired } = ctx
    const pose = createRiderPose(this.game, actor)
    const arms: Arms = {
      key,
      url,
      actor,
      pose,
      clip: '',
      aim: pose.aim,
      weaponLayer: pose.weapon,
      firingUntil: 0,
      throwingUntil: 0,
      head: actor.model.findByName('Head'),
    }
    actor.root.tags.add(`viewmodel:${requestId}`)
    actor.root.reparent(this.rig)
    this.layer.assign(actor.root)
    // Settle the candidate's native pose before it can replace working arms.
    actor.hold(heldWeapon(desired.domain), true)
    syncDynamiteThrow(arms, desired.player, desired.throwingUntil ?? 0)
    animateRider(arms, desired.player, { first: true, domain: desired.domain })
    actor.model.anim?.update(0)
    pose.root.anim?.update(0)
    const previous = this.current
    this.current = arms
    this.failure = undefined
    this.sighted = false
    // A resolved load can arrive between frames. Keep its root disabled until present()
    // has applied the current camera transform; otherwise replacement flashes at the origin.
    if (previous) {
      this.release(previous)
    }
  }

  private hide(): void {
    this.layer.setVisible(false)
    if (this.current) {
      const actor = this.current.actor
      if (actor.root.enabled) {
        for (const mount of actor.weaponMounts) {
          if (mount.node instanceof Entity) {
            playWeaponMount(mount.node, 'Idle', mount.weapon ?? mount.hand ?? 'R')
          }
        }
      }
      actor.root.enabled = false
      this.current.firingUntil = 0
      this.current.throwingUntil = 0
      actor.weaponsVisible(true)
    }
    this.motion.reset()
    this.sighted = false
  }

  /** Selects native clips and load state; `present` places the arms after the camera. */
  update(request: FirstPersonRequest | undefined): void {
    this.want(request)
    if (!request || request.player.hp <= 0) {
      return
    }
    void this.load(request)
    const arms = this.current
    if (!arms || arms.key !== armsKey(request)) {
      this.hide()
      return
    }
    const life = request.domain?.spawnTick
    if (life !== this.life) {
      this.life = life
      arms.firingUntil = 0
      this.motion.reset()
      this.sighted = false
    }
    arms.actor.hold(this.presentedWeapon(request), true)
    syncDynamiteThrow(arms, request.player, request.throwingUntil ?? 0)
    animateRider(arms, request.player, { first: true, domain: request.domain })
    if (!arms.actor.muzzleSocket(true)) {
      this.hide()
    }
  }

  private presentedWeapon(request: FirstPersonRequest | undefined): HeldWeapon {
    const domain = request?.domain
    const crouched = request?.player.crouched ?? domain?.crouched ?? false
    return this.current ? displayedWeapon(this.current, domain, crouched, true) : heldWeapon(domain)
  }

  /** Steps the eased sight amount; zero until the arms show the held weapon's landmarks. */
  aim(intent: Pick<PlayerInput, 'buttons'>, active: boolean, dt: number): void {
    const domain = this.desired?.domain
    const held = this.presentedWeapon(this.desired)
    const amount = advanceSights(
      this.sights,
      { active, ready: this.ready, intent, held, player: domain },
      dt,
    )
    this.sight = { held, amount }
  }

  /** Camera-relative placement: hip/sight blend, sway, bob, landing and recoil springs. */
  present(camera: Entity, dt: number): void {
    const arms = this.current
    const request = this.desired
    if (this.closed || !request || request.player.hp <= 0) {
      return
    }
    // The camera is already at the physical eye while new arms load.
    this.masked = applyWorldMask(this.masked, this.masks, request.world.root)
    if (!arms || arms.key !== armsKey(request) || !arms.actor.muzzleSocket(true)) {
      this.hide()
      return
    }
    if (dt <= 0) {
      return
    }
    if (!arms.actor.root.enabled) {
      arms.actor.model.anim?.update(0)
      arms.pose.root.anim?.update(0)
    }
    this.sighted = presentViewmodelArms({
      rig: this.rig,
      camera,
      game: this.game,
      arms,
      player: request.player,
      domain: request.domain,
      held: this.presentedWeapon(request),
      sight: this.sight,
      motion: this.motion,
      sighted: this.sighted,
      sightPosition: this.sightPosition,
      sightRotation: this.sightRotation,
      dt,
    })
    this.layer.setVisible(true)
  }

  muzzle(id: string): ReturnType<DuelActor['muzzle']> {
    return this.ready && this.desired?.id === id ? (this.current?.actor.muzzle() ?? null) : null
  }

  wrist(id: string): GraphNode | null {
    return this.ready && this.desired?.id === id
      ? (this.current?.actor.model.findByName('WristR') ?? null)
      : null
  }

  fire(id: string, crouched: boolean, weapon = heldWeapon(this.desired?.domain)): void {
    const arms = this.current
    if (!(arms && this.ready) || this.desired?.id !== id) {
      return
    }
    beginRecoil(arms, weapon)
    const clip = arms.actor.shotClip(crouched)
    if (arms.weaponLayer.states.includes(clip)) {
      arms.weaponLayer.transition(clip, 0)
      arms.pose.root.anim?.update(0)
    }
    this.motion.kick(weapon)
  }

  stats(): { arms: number; pending: number; masked: number } {
    return {
      arms: this.rig.children.length,
      pending: this.pending ? 1 : 0,
      masked: this.masks.size,
    }
  }

  destroy(): void {
    if (this.closed) {
      return
    }
    this.closed = true
    this.desired = undefined
    this.masked = restoreWorldMask(this.masks)
    if (this.current) {
      this.release(this.current)
      this.current = undefined
    }
    this.rig.destroy()
    this.layer.dispose()
  }
}
