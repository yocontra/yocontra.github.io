/** Authored prop motion uses native Anim alongside the masked skeletal controller. */
import { type AnimTrack, type ContainerResource, Entity } from 'playcanvas'
import { nativeActionSpeed } from './native-animation-timing.ts'
import type { WeaponMount } from './native-mounts.ts'
export function loadAnimGraph(
  entity: Entity,
  layer: string,
  clips: readonly AnimTrack[],
  opts: {
    initial: string
    speed?: (clip: AnimTrack) => number
    loop?: (clip: AnimTrack) => boolean
    display?: (clip: AnimTrack) => AnimTrack
  },
): void {
  entity.addComponent('anim', { activate: false })
  const anim = entity.anim
  if (!anim) {
    return
  }
  anim.loadStateGraph({
    layers: [
      {
        name: layer,
        states: [
          { name: 'START' },
          ...clips.map((c) => ({
            name: c.name,
            speed: opts.speed?.(c) ?? 1,
            loop: opts.loop?.(c) ?? true,
          })),
        ],
        transitions: [{ from: 'START', to: opts.initial }],
      },
    ],
    parameters: {},
  })
  for (const clip of clips) {
    anim.baseLayer?.assignAnimation(clip.name, opts.display ? opts.display(clip) : clip)
  }
  anim.baseLayer?.play(opts.initial)
  anim.activate = true
  anim.playing = true
}
export function animateWeaponMount(mount: Entity, resource: ContainerResource, key: string): void {
  const clips = resource.animations
    .map((asset) => asset.resource as AnimTrack)
    .filter((clip) => clip.name.startsWith('Weapon_') && clip.name.endsWith(`_${key}`))
  const initial = `Weapon_Idle_${key}`
  const idle = clips.find((c) => c.name === initial)
  if (!idle) {
    throw new Error(`Missing native ${key} weapon mechanism`)
  }
  loadAnimGraph(mount, 'Weapon', clips, {
    initial,
    speed: nativeActionSpeed,
    loop: (c) => c === idle,
  })
}
export function playWeaponMount(mount: Entity, action: string, key: string): void {
  const name = `Weapon_${action}_${key}`
  if (!mount.anim?.baseLayer?.states.includes(name)) {
    return
  }
  mount.anim.baseLayer.play(name)
  mount.anim.update(0)
}
export function animateRevolvers(
  mounts: readonly WeaponMount[],
  resource: ContainerResource,
): void {
  for (const mount of mounts) {
    if (mount.drawn && mount.node instanceof Entity) {
      animateWeaponMount(mount.node, resource, mount.hand ?? 'R')
    }
  }
}
