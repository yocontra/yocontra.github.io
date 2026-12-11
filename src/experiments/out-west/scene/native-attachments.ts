/** Native mounted props retain their authored pose and asset ownership across a presentation drop. */
import { BoundingBox, type Entity, type GraphNode, Mat4, Quat } from 'playcanvas'
export interface DetachedAttachment {
  readonly entity: Entity
  restore: () => void
  destroy: () => void
}
export function renderBounds(
  root: GraphNode | readonly GraphNode[],
  accept: (node: GraphNode) => boolean = () => true,
): BoundingBox | null {
  const box = new BoundingBox()
  let found = false
  const roots: readonly GraphNode[] = Array.isArray(root) ? root : [root]
  for (const r of roots) {
    for (const node of r.find(
      (n: GraphNode) => 'render' in n && Boolean((n as Entity).render) && accept(n),
    )) {
      for (const mesh of (node as Entity).render?.meshInstances ?? []) {
        if (found) {
          box.add(mesh.aabb)
        } else {
          box.copy(mesh.aabb)
          found = true
        }
      }
    }
  }
  return found ? box : null
}
export function detachAttachment(entity: Entity, stage: Entity): DetachedAttachment {
  const parent = entity.parent
  if (!parent) {
    throw new Error('Cannot detach an unmounted prop')
  }
  const originalEnabled = entity.enabled
  const position = entity.getLocalPosition().clone()
  const rotation = entity.getLocalRotation().clone()
  const scale = entity.getLocalScale().clone()
  const world = entity.getWorldTransform().clone()
  const renderers = entity.findComponents('render').map((c) => ({ c, group: c.batchGroupId }))
  const animations = entity.findComponents('anim').map((c) => ({ c, enabled: c.enabled }))
  for (const { c } of renderers) {
    c.batchGroupId = -1
  }
  for (const { c } of animations) {
    c.enabled = false
  }
  entity.reparent(stage)
  const local = new Mat4().mul2(stage.getWorldTransform().clone().invert(), world)
  entity.setLocalPosition(local.getTranslation())
  entity.setLocalRotation(new Quat().setFromMat4(local))
  entity.setLocalScale(local.getScale())
  let retired = false
  return {
    entity,
    restore() {
      if (retired) {
        return
      }
      retired = true
      entity.reparent(parent)
      entity.enabled = originalEnabled
      entity.setLocalPosition(position)
      entity.setLocalRotation(rotation)
      entity.setLocalScale(scale)
      for (const { c, enabled } of animations) {
        c.enabled = enabled
      }
      for (const { c, group } of renderers) {
        c.batchGroupId = group
      }
    },
    destroy() {
      if (!retired) {
        retired = true
        entity.destroy()
      }
    },
  }
}
