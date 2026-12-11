import {
  type AppBase,
  BODYGROUP_STATIC,
  BODYGROUP_USER_2,
  type Color,
  CULLFACE_NONE,
  type Entity,
  type Quat,
  type StandardMaterial,
  type Texture,
  type Vec3,
} from 'playcanvas'
import { mkEntity, mkMat } from '../scene/pc-helpers.ts'
import type { GameApplication } from './application.ts'
export const clamp = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, v))
export function addLight(
  parent: Entity,
  name: string,
  opts: { app?: AppBase | undefined } & Record<string, unknown>,
  pos?: Vec3 | readonly [number, number, number],
): Entity {
  const { app, ...rest } = opts
  const light = mkEntity(name, { app, parent })
  if (Array.isArray(pos)) {
    light.setPosition(pos[0], pos[1], pos[2])
  } else if (pos instanceof Object) {
    light.setPosition(pos as Vec3)
  }
  light.addComponent('light', { castShadows: false, ...rest })
  return light
}
export function addBody(
  root: Entity,
  name: string,
  opts: {
    app?: AppBase | undefined
    col: Record<string, unknown>
    rb: Record<string, unknown>
    pos?: Vec3 | undefined
    rot?: Quat | undefined
  },
): Entity {
  const body = mkEntity(name, { app: opts.app, parent: root })
  if (opts.pos) {
    body.setPosition(opts.pos)
  }
  if (opts.rot) {
    body.setRotation(opts.rot)
  }
  body.addComponent('collision', opts.col)
  body.addComponent('rigidbody', { group: BODYGROUP_USER_2, mask: BODYGROUP_STATIC, ...opts.rb })
  return body
}
export function addParticles(
  parent: Entity,
  name: string,
  opts: { app?: AppBase | undefined; enabled?: boolean | undefined } & Record<string, unknown>,
): Entity {
  const { app, enabled, ...rest } = opts
  const e = mkEntity(name, { app, parent, enabled })
  e.addComponent('particlesystem', { lighting: false, depthWrite: false, ...rest })
  return e
}
export function unlitMat(
  props: Partial<StandardMaterial> & {
    diffuse?: Color | undefined
    emissive?: Color | undefined
  } = {},
): StandardMaterial {
  return mkMat({
    useLighting: false,
    depthWrite: false,
    cull: CULLFACE_NONE,
    opacityMapChannel: 'a',
    ...(props as Parameters<typeof mkMat>[0]),
  })
}
export function setMeshOpacity(entity: Entity, opacity: number | null): void {
  for (const m of entity.render?.meshInstances ?? []) {
    if (opacity === null) {
      m.deleteParameter('material_opacity')
    } else {
      m.setParameter('material_opacity', opacity)
    }
  }
}
export function destroyAll(items: { destroy: () => void }[]): void {
  for (const item of items.splice(0)) {
    item.destroy()
  }
}
export function loadTex(
  game: GameApplication,
  url: string,
  apply: (tex: Texture) => void,
  isClosed?: () => boolean,
): Promise<void> {
  return game.loadTexture(url, { srgb: true, flipY: false }).then((asset) => {
    if (!isClosed?.()) {
      apply(asset.resource as Texture)
    }
  })
}
export function waitPostrender(app: AppBase, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      app.off('postrender', done)
      app.off('destroy', done)
      signal?.removeEventListener('abort', done)
      resolve()
    }
    app.once('postrender', done)
    app.once('destroy', done)
    if (signal?.aborted) {
      done()
    } else {
      signal?.addEventListener('abort', done, { once: true })
    }
  })
}
export function ownAfterLoad<T>(signal: AbortSignal, value: T, dispose: (value: T) => void): T {
  if (signal.aborted) {
    dispose(value)
    signal.throwIfAborted()
  }
  return value
}
export function createEmitter<T>() {
  const set = new Set<(value: T) => void>()
  return {
    emit(value: T) {
      for (const fn of set) {
        fn(value)
      }
    },
    sub(fn: (value: T) => void) {
      set.add(fn)
      return () => set.delete(fn)
    },
    clear() {
      set.clear()
    },
  }
}
