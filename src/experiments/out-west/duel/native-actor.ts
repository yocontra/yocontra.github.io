import {
  type AnimTrack,
  type Component,
  type ContainerResource,
  Entity,
  type GraphNode,
  Vec3,
} from 'playcanvas'
import type { GameApplication } from '../client/application.ts'
import { clamp } from '../client/pc-utils.ts'
import { ASSETS } from '../content/manifest.ts'
import { nativeActionSpeed } from '../scene/native-animation-timing.ts'
import { type DetachedAttachment, detachAttachment } from '../scene/native-attachments.ts'
import { prepareNativeMaterials } from '../scene/native-materials.ts'
import { authoredMounts, type WeaponMount } from '../scene/native-mounts.ts'
import { visibleRiderPosture } from '../scene/native-rider-posture.ts'
import {
  animateRevolvers,
  loadAnimGraph,
  playWeaponMount,
} from '../scene/native-weapon-animation.ts'

const ONE_SHOT = /Death|Shoot|Hit|Attack|React|Draw|Flinch|Spin|TipHat|Throw|^Turn_[LR]$/u
const HUMANOID = /\/(?:baked\/(?:outlaw-|player)|equipment\/outfit\.)/u
const PLAYER = /\/(?:baked\/player\.glb|equipment\/outfit\.)/u
const GAIT = /^(?:Stride_|Walk$|Run$|Sprint$|Crouch_Walk$)/u
const DRAWN = /Pointing|Shoot|Death|Hit|Draw|Spin|Flinch/u
export function duelOpponentUrl(index: number): string {
  const source = ASSETS[`outlaw-${index}` as keyof typeof ASSETS]
  return 'pair' in source ? source.pair.url : source.url
}
interface ActorOptions {
  enabled: boolean
  tracks?: readonly AnimTrack[] | Promise<readonly AnimTrack[]>
  humanoid?: boolean
}
type ContainerWithData = ContainerResource & { data?: GltfExtras }
async function actorTracks(
  game: GameApplication,
  resource: ContainerResource,
  borrowed: readonly AnimTrack[] | undefined,
  humanoid: boolean,
) {
  const tracks = [
    ...(borrowed ?? resource.animations.map((clip) => clip.resource as AnimTrack)),
  ].filter((t) => t && !t.name.startsWith('Weapon_'))
  const indexed = new Map(tracks.map((t) => [t.name, t]))
  let gaitSpeeds: Record<string, number> = {}
  if (humanoid) {
    const moves = (await game.loadContainer(ASSETS.moves.url)).resource as ContainerWithData
    gaitSpeeds = moves.data?.gltf?.extras?.gaitSpeeds ?? {}
    if (borrowed === undefined) {
      for (const clip of moves.animations) {
        const t = clip.resource as AnimTrack
        if (t && !indexed.has(t.name)) {
          tracks.push(t)
          indexed.set(t.name, t)
        }
      }
    }
  }
  return { tracks, indexed, gaitSpeeds }
}
interface GltfExtras {
  gltf?: {
    extras?: { gaitSpeeds?: Record<string, number> }
    nodes?: { extras?: { paceLength?: number; walkDuration?: number } }[]
    animations?: {
      name?: string
      extras?: {
        speed?: number
        turnRate?: number
        turnPivot?: [number, number, number]
        seatedContact?: { hipsAboveSeat?: number }
      }
    }[]
  }
}

export class DuelActor {
  private current = ''
  private readonly hiddenWeaponComponents = new Map<Component, boolean>()
  private idleClip = 'Idle_Character'
  paired = false as boolean
  pairedDrawn = false as boolean
  batchRigid = true as boolean
  readonly weaponMounts: WeaponMount[] = []
  readonly tracks: readonly AnimTrack[]
  private readonly animations: ReadonlyMap<string, AnimTrack>
  private readonly detached = new Map<Entity, DetachedAttachment>()
  private readonly bonePaths = new Map<string, Set<string>>()
  private held: 'revolver' | 'rifle' | 'shotgun' = 'revolver'
  private carryDrawn = false as boolean
  seatedHipOffset = 0.06
  walkSpeed = 1.13
  paceLength = 0.7
  walkDuration = 1.24
  gaitSpeeds: Record<string, number> = {}
  turns: Record<string, { rate: number; pivot: readonly [number, number, number] }> = {}
  private playbackRate = 1
  readonly root: Entity
  readonly model: Entity
  private readonly fitPosture: boolean
  private constructor(
    root: Entity,
    model: Entity,
    animations: ReadonlyMap<string, AnimTrack>,
    fitPosture: boolean,
  ) {
    root.once('destroy', () => {
      this.releaseDetached(true)
      this.hiddenWeaponComponents.clear()
    })
    this.root = root
    this.model = model
    this.fitPosture = fitPosture
    this.animations = animations
    this.tracks = [...animations.values()]
    for (const track of this.tracks) {
      for (const curve of track.curves) {
        for (const path of curve.paths) {
          const bone = path.entityPath.at(-1)
          if (!bone) {
            continue
          }
          const paths = this.bonePaths.get(bone) ?? new Set<string>()
          paths.add(path.entityPath.join('/'))
          this.bonePaths.set(bone, paths)
        }
      }
    }
  }
  weaponsVisible(visible: boolean): void {
    if (visible) {
      for (const [c, en] of this.hiddenWeaponComponents) {
        c.enabled = en
      }
      this.hiddenWeaponComponents.clear()
      return
    }
    for (const mount of this.weaponMounts) {
      if (!(mount.node instanceof Entity)) {
        continue
      }
      for (const c of [
        ...mount.node.findComponents('render'),
        ...mount.node.findComponents('anim'),
      ]) {
        if (c === this.model.anim) {
          continue
        }
        if (!this.hiddenWeaponComponents.has(c)) {
          this.hiddenWeaponComponents.set(c, c.enabled)
        }
        c.enabled = false
      }
    }
  }
  displayTrack = (track: AnimTrack): AnimTrack =>
    this.fitPosture ? visibleRiderPosture(track) : track
  hasAnimation = (name: string): boolean => this.animations.has(name)
  animationTrack = (name: string): AnimTrack | undefined => this.animations.get(name)
  static async create(
    game: GameApplication,
    url: string,
    name: string,
    options: ActorOptions = { enabled: true },
  ): Promise<DuelActor> {
    const [asset, borrowed] = await Promise.all([game.loadContainer(url), options.tracks])
    const resource = asset.resource as ContainerResource
    const humanoid = options.humanoid ?? HUMANOID.test(url)
    const { tracks, indexed, gaitSpeeds } = await actorTracks(game, resource, borrowed, humanoid)
    const release = await prepareNativeMaterials(game, resource)
    if (!game.stage.parent) {
      release()
      throw new DOMException('Game was closed', 'AbortError')
    }
    let created: Entity | undefined
    try {
      const model = resource.instantiateRenderEntity({ castShadows: true, receiveShadows: true })
      const root = new Entity(name, game.app)
      root.enabled = options.enabled
      created = root
      root.addChild(model)
      root.once('destroy', release)
      game.stage.addChild(root)
      const actor = new DuelActor(root, model, indexed, borrowed === undefined && PLAYER.test(url))
      actor.gaitSpeeds = gaitSpeeds
      const initial = indexed.get('Idle')?.name ?? tracks[0]?.name
      if (initial) {
        loadAnimGraph(model, 'Duel', tracks, {
          initial,
          speed: (t) => (humanoid ? nativeActionSpeed(t) : 1),
          loop: (t) => !ONE_SHOT.test(t.name),
          display: (t) => actor.displayTrack(t),
        })
      }
      actor.readClipMetadata(resource)
      const meta = (resource as ContainerWithData).data?.gltf?.nodes?.find(
        (n) => n.extras?.paceLength,
      )?.extras
      if (meta?.paceLength && meta.walkDuration) {
        actor.walkSpeed = (meta.paceLength * 2) / meta.walkDuration
        actor.paceLength = meta.paceLength
        actor.walkDuration = meta.walkDuration
      }
      for (const { node, point } of authoredMounts(model)) {
        if (point.mode === 'drawn' || point.mode === 'holstered') {
          actor.weaponMounts.push({ node, drawn: point.mode === 'drawn', hand: point.hand })
        }
      }
      animateRevolvers(actor.weaponMounts, resource)
      actor.paired = actor.weaponMounts.some((m) => m.drawn && m.hand === 'L')
      actor.play('Idle')
      return actor
    } catch (error) {
      created?.destroy()
      release()
      throw error
    }
  }
  private readClipMetadata(resource: ContainerResource): void {
    for (const { name, extras } of (resource as ContainerWithData).data?.gltf?.animations ?? []) {
      if (!(name && extras)) {
        continue
      }
      const { speed, turnRate, turnPivot, seatedContact } = extras
      if (
        speed !== undefined &&
        Number.isFinite(speed) &&
        speed > 0 &&
        !(name in this.gaitSpeeds)
      ) {
        this.gaitSpeeds = { ...this.gaitSpeeds, [name]: speed }
      }
      if (turnRate && Number.isFinite(turnRate) && turnPivot?.every(Number.isFinite)) {
        this.turns[name] = { rate: turnRate, pivot: turnPivot }
      }
      const seat = seatedContact?.hipsAboveSeat
      if (name === 'Town_Sit' && seat !== undefined && Number.isFinite(seat) && seat > 0) {
        this.seatedHipOffset = seat
      }
    }
  }
  play(requested: string, seconds = 0.12): void {
    const anim = this.model.anim
    if (!anim) {
      return
    }
    let name = this.animation(requested)
    if (name === 'Idle' || name === 'Idle_Gun') {
      name = this.idleAnimation()
    }
    if (!anim.baseLayer?.states.includes(name)) {
      throw new Error(`Missing native animation ${name} on ${this.root.name}`)
    }
    if (!GAIT.test(name)) {
      anim.speed = 1
      this.playbackRate = 1
    }
    this.showWeapon(name)
    const action = name.replace('_Pair', '')
    if (['Draw', 'Flinch', 'Spin'].includes(action)) {
      this.animateGuns(action)
    } else if ((requested === 'Idle' || requested === 'Idle_Gun') && name !== this.current) {
      this.animateGuns('Idle')
    }
    if (name === this.current) {
      if (ONE_SHOT.test(name)) {
        anim.baseLayer.transition(name, 0)
        anim.update(0)
      }
      return
    }
    anim.baseLayer.transition(name, seconds)
    this.current = name
    if (seconds === 0) {
      anim.update(0)
    }
  }
  shotClip(crouched = false): string {
    if (this.held === 'revolver') {
      return this.animation(crouched ? 'Crouch_Gun_Shoot' : 'Gun_Shoot')
    }
    const shot = `Shoot_${this.held}`
    if (crouched) {
      return `Crouch_${shot}`
    }
    return this.hasAnimation(shot) ? shot : `Hold_${this.held}`
  }
  animDone(states: string | readonly string[], progress = 0.98): boolean {
    const layer = this.model.anim?.baseLayer
    if (!layer || layer.activeStateProgress < progress) {
      return false
    }
    return typeof states === 'string'
      ? layer.activeState === states
      : states.some((s) => layer.activeState.startsWith(s))
  }
  private isAttached(node: GraphNode): node is Entity {
    return node instanceof Entity && !this.detached.has(node)
  }
  private animateGuns(action: string, weaponMatch?: 'revolver' | 'rifle' | 'shotgun'): void {
    for (const m of this.weaponMounts) {
      if (
        this.isAttached(m.node) &&
        (weaponMatch ? m.weapon === weaponMatch : m.drawn && !m.weapon)
      ) {
        playWeaponMount(m.node, action, weaponMatch ?? m.hand ?? 'R')
      }
    }
  }
  drawWeapon = (): void => this.animateGuns('Draw')
  fireWeapon = (): void =>
    this.animateGuns('Shoot', this.held === 'revolver' ? undefined : this.held)
  shoot(): void {
    this.play(this.shotClip(), 0)
    this.fireWeapon()
  }
  animation(name: string): string {
    const pair = `${name}_Pair`
    return this.paired && (!this.carryDrawn || this.pairedDrawn) && this.hasAnimation(pair)
      ? pair
      : name
  }
  idle = (clip: string): void => {
    this.idleClip = clip
  }
  private idleAnimation(): string {
    if (this.hasAnimation(this.idleClip)) {
      return this.idleClip
    }
    return this.hasAnimation('Idle') ? 'Idle' : (this.tracks[0]?.name ?? 'Idle')
  }
  upperBodyMask = (children = true, rootBone = 'Abdomen'): Record<string, { children: boolean }> =>
    Object.fromEntries([...(this.bonePaths.get(rootBone) ?? [])].map((p) => [p, { children }]))
  hold(weapon: 'revolver' | 'rifle' | 'shotgun', drawn = false): void {
    this.held = weapon
    this.carryDrawn = drawn
    this.showWeapon(this.current)
  }
  private showWeapon(name: string): void {
    const drawn = this.carryDrawn || DRAWN.test(name)
    for (const mount of this.weaponMounts) {
      if (!this.isAttached(mount.node)) {
        continue
      }
      const missingHand = this.weaponMounts.some(
        (m) => m.drawn && m.hand === mount.hand && !this.isAttached(m.node),
      )
      if (missingHand) {
        mount.node.enabled = false
      } else if (mount.weapon) {
        mount.node.enabled = mount.weapon === this.held
      } else {
        const spare = this.carryDrawn && !this.pairedDrawn && mount.hand === 'L'
        mount.node.enabled = mount.drawn === (this.held === 'revolver' && drawn && !spare)
      }
    }
  }
  speed(value: number): void {
    const rate = clamp(value, 0.05, 8)
    if (this.playbackRate === rate) {
      return
    }
    if (this.model.anim) {
      this.model.anim.speed = rate
    }
    this.playbackRate = rate
  }
  muzzleSocket(includeDisabled = false): GraphNode | null {
    const mounts = this.weaponMounts.filter(
      (m) =>
        (includeDisabled || m.node.enabled) &&
        this.isAttached(m.node) &&
        (m.weapon
          ? m.weapon === this.held
          : m.drawn && (!includeDisabled || this.held === 'revolver')),
    )
    const active =
      mounts.find((m) => m.weapon === this.held) ?? mounts.find((m) => m.hand === 'R') ?? mounts[0]
    const socket = active?.node.findByName('socket.muzzle')
    return socket && (includeDisabled || socket.enabled) ? socket : null
  }
  muzzle(): { position: Vec3; direction: Vec3 } | null {
    const socket = this.muzzleSocket()
    return socket
      ? {
          position: socket.getPosition().clone(),
          direction: socket.getWorldTransform().transformVector(Vec3.RIGHT, new Vec3()).normalize(),
        }
      : null
  }
  face = (degrees: number): void => this.root.setEulerAngles(0, degrees, 0)
  place = (x: number, y: number, z: number): void => this.root.setPosition(x, y, z)
  detach(kind: 'hat' | 'gun', hand: 'L' | 'R' = 'R'): Entity | null {
    const stage = this.root.parent
    if (!(stage instanceof Entity)) {
      return null
    }
    const mount =
      kind === 'hat'
        ? authoredMounts(this.root).find(
            ({ node, point }) =>
              point.bone === 'Head' && point.mode === 'accessory' && node.enabled,
          )?.node
        : this.weaponMounts.find(
            (m) =>
              m.node.enabled &&
              this.isAttached(m.node) &&
              (m.weapon
                ? hand === 'R' && m.weapon === this.held
                : m.drawn && (m.hand ?? 'R') === hand),
          )?.node
    if (!(mount && this.isAttached(mount))) {
      return null
    }
    this.detached.set(mount, detachAttachment(mount, stage))
    return mount
  }
  restoreAttachments(): void {
    this.releaseDetached(false)
    this.showWeapon(this.current)
  }
  private releaseDetached(destroy: boolean): void {
    for (const a of this.detached.values()) {
      if (destroy) {
        a.destroy()
      } else {
        a.restore()
      }
    }
    this.detached.clear()
  }
  destroy(): void {
    this.releaseDetached(true)
    this.root.destroy()
  }
}
