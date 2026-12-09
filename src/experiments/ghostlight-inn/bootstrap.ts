// Pointer-lock guard for @react-three/drei's PointerLockControls. Some browsers
// reject requestPointerLock() with a promise rejection during canvas teardown;
// swallowing that rejection keeps the game from logging unhandled errors.
const SAFE_POINTER_LOCK_PATCHED = '__ghostlightSafePointerLockPatched__'

export function ensureSafePointerLockPatch(): void {
  if (typeof Element === 'undefined' || !Element.prototype) return
  try {
    if (Reflect.get(Element.prototype, SAFE_POINTER_LOCK_PATCHED)) return
    const nativeRequestPointerLock = Element.prototype.requestPointerLock
    if (typeof nativeRequestPointerLock !== 'function') return
    Object.defineProperty(Element.prototype, SAFE_POINTER_LOCK_PATCHED, {
      value: true,
      configurable: true,
    })
    Element.prototype.requestPointerLock = function patchedRequestPointerLock(
      this: Element,
      ...args: Parameters<Element['requestPointerLock']>
    ): ReturnType<Element['requestPointerLock']> {
      try {
        const result = nativeRequestPointerLock.apply(this, args)
        Promise.resolve(result).catch(() => {})
        return result
      } catch (err) {
        const rejected = Promise.reject(err)
        rejected.catch(() => {})
        return rejected
      }
    }
  } catch {
    // Ignore frozen Element.prototype realms.
  }
}

ensureSafePointerLockPatch()
