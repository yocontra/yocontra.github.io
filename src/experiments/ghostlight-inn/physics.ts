// ============================================================================
// Rapier-safe type conversions
// ============================================================================
// Rapier (WASM) expects plain {x,y,z} objects. Passing Three.js class instances
// (THREE.Vector3) directly causes:
//   "recursive use of an object detected which would lead to unsafe aliasing in rust"
// Always use this helper (or inline object literals) when calling Rapier APIs
// such as setTranslation, setRotation, setLinvel, applyImpulse, etc.
// ============================================================================

interface Vec3 {
  x: number
  y: number
  z: number
}

function finite(n: number): number {
  return Number.isFinite(n) ? n : 0
}

/**
 * Converts any {x,y,z} object (including THREE.Vector3) to a plain,
 * NaN/Infinity-safe Rapier object literal. Use when calling
 * body.setTranslation(), body.setLinvel(), body.applyImpulse(), etc.
 *
 * Usage:
 *   body.setTranslation(toVec3(mesh.position), true);
 *   body.setLinvel(toVec3(velocity), true);
 */
export function toVec3(v: Vec3): Vec3 {
  return {
    x: finite(v.x),
    y: finite(v.y),
    z: finite(v.z),
  }
}

/**
 * Returns false if the RigidBody ref is null, removed from the physics world
 * (avoiding "Invalid RigidBody reference" WASM panics from stale refs after
 * unmount), or belongs to a freed physics world.
 */
export function isBodyAlive(body: { isValid(): boolean } | null | undefined): boolean {
  try {
    return Boolean(body?.isValid())
  } catch {
    return false
  }
}
