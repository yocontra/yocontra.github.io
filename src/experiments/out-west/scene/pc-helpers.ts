import {
  AnimCurve,
  AnimEvents,
  type AnimTrack,
  type AppBase,
  type BoundingBox,
  Color,
  Entity,
  type GraphNode,
  Mat4,
  type Quat,
  StandardMaterial,
  Vec3,
} from 'playcanvas'
export type Vec3Tuple = readonly [number, number, number]
export interface MatOptions {
  readonly diffuse?: number | Vec3Tuple | Color | undefined
  readonly emissive?: number | Vec3Tuple | Color | undefined
  readonly emissiveIntensity?: number | undefined
  readonly gloss?: number | undefined
  readonly metalness?: number | undefined
  readonly opacity?: number | undefined
  readonly name?: string | undefined
  readonly useLighting?: boolean | undefined
  readonly blendType?: number | undefined
  readonly depthWrite?: boolean | undefined
  readonly cull?: number | undefined
  readonly opacityMapChannel?: string | undefined
}
function toColor(v: number | Vec3Tuple | Color): Color {
  if (v instanceof Color) {
    return v
  }
  if (typeof v === 'number') {
    return new Color(((v >> 16) & 0xff) / 255, ((v >> 8) & 0xff) / 255, (v & 0xff) / 255)
  }
  return new Color(v[0], v[1], v[2])
}
/** Creates and configures a PlayCanvas `StandardMaterial` cleanly in one call. */
export function mkMat(opts: MatOptions = {}): StandardMaterial {
  const m = new StandardMaterial()
  if (opts.name) {
    m.name = opts.name
  }
  if (opts.diffuse !== undefined) {
    m.diffuse.copy(toColor(opts.diffuse))
  }
  if (opts.emissive !== undefined) {
    m.emissive.copy(toColor(opts.emissive))
  }
  if (opts.metalness !== undefined) {
    m.metalness = opts.metalness
    m.useMetalness = true
  }
  for (const k of [
    'emissiveIntensity',
    'gloss',
    'opacity',
    'useLighting',
    'blendType',
    'depthWrite',
    'cull',
    'opacityMapChannel',
  ] as const) {
    if (opts[k] !== undefined) {
      ;(m[k] as unknown) = opts[k]
    }
  }
  m.update()
  return m
}
export interface EntityTransform {
  readonly app?: AppBase | undefined
  readonly pos?: Vec3Tuple | undefined
  readonly rot?: Vec3Tuple | undefined
  readonly scale?: Vec3Tuple | number | undefined
  readonly parent?: Entity | undefined
  readonly enabled?: boolean | undefined
}
/** Creates an `Entity` with optional position, rotation, scale, parent, and enabled state. */
export function mkEntity(name: string, opts?: EntityTransform): Entity {
  const e = new Entity(name, opts?.app)
  if (opts?.pos) {
    e.setLocalPosition(opts.pos[0], opts.pos[1], opts.pos[2])
  }
  if (opts?.rot) {
    e.setLocalEulerAngles(opts.rot[0], opts.rot[1], opts.rot[2])
  }
  if (opts?.scale !== undefined) {
    if (typeof opts.scale === 'number') {
      e.setLocalScale(opts.scale, opts.scale, opts.scale)
    } else {
      e.setLocalScale(opts.scale[0], opts.scale[1], opts.scale[2])
    }
  }
  if (opts?.enabled !== undefined) {
    e.enabled = opts.enabled
  }
  opts?.parent?.addChild(e)
  return e
}
export interface PartOptions extends Omit<EntityTransform, 'parent'> {
  readonly type: 'box' | 'sphere' | 'cylinder' | 'cone' | 'capsule' | 'plane'
  readonly mat: StandardMaterial
  readonly castShadows?: boolean | undefined
  readonly receiveShadows?: boolean | undefined
}
/** Creates a primitive renderable `Entity` attached to `parent` with a shared material. */
export function addPart(parent: Entity, name: string, opts: PartOptions): Entity {
  const e = mkEntity(name, { ...opts, parent })
  e.addComponent('render', {
    type: opts.type,
    material: opts.mat,
    castShadows: opts.castShadows ?? false,
    receiveShadows: opts.receiveShadows ?? false,
  })
  return e
}
export function filterTrackCurves(
  curves: readonly AnimCurve[],
  keep: (path: AnimCurve['paths'][number]) => boolean,
): AnimCurve[] {
  const out: AnimCurve[] = []
  for (const curve of curves) {
    const paths = curve.paths.filter(keep)
    if (paths.length === curve.paths.length) {
      out.push(curve)
    } else if (paths.length > 0) {
      out.push(new AnimCurve(paths, curve.input, curve.output, curve.interpolation))
    }
  }
  return out
}
export const cloneAnimEvents = (track: AnimTrack): AnimEvents =>
  new AnimEvents(Array.isArray(track.events) ? track.events : track.events.events)
export const clampedExtents = (bounds: BoundingBox, min = 0.01): Vec3 =>
  new Vec3(
    Math.max(min, bounds.halfExtents.x),
    Math.max(min, bounds.halfExtents.y),
    Math.max(min, bounds.halfExtents.z),
  )
export const bindVisualOffset = (body: GraphNode, target: GraphNode): Mat4 =>
  new Mat4().mul2(body.getWorldTransform().clone().invert(), target.getWorldTransform())
export function syncVisualOffset(
  body: GraphNode,
  target: GraphNode,
  offset: Mat4,
  scratch: { m: Mat4; p: Vec3; r: Quat },
): void {
  const world = scratch.m.mul2(body.getWorldTransform(), offset)
  target.setPosition(world.getTranslation(scratch.p))
  target.setRotation(scratch.r.setFromMat4(world))
}
