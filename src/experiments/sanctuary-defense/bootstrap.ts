// Pointer-lock safety patch for @react-three/drei's PointerLockControls.
// Kept in its own module so the React entry point gains the patch on import,
// and guarded so SSR / non-DOM evaluation is a no-op.
const SAFE_POINTER_LOCK_PATCHED = '__sanctuarySafePointerLockPatched__'

function ensureSafePointerLockPatch(): void {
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

if (typeof window !== 'undefined') {
  ensureSafePointerLockPatch()
}

export {}
