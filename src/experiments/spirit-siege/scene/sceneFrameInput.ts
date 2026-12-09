import type { RootState } from '@react-three/fiber'
import type { RefObject } from 'react'
import { MathUtils } from 'three'
import type { InputSnapshot } from '../platform/input.ts'
import type { SceneCallbacks, SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'
import type { PlacementHoverRefs } from './usePlacementHandlers.ts'

const INTERACTIVE_TAGS = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'])

function isUiControlFocused(): boolean {
  const activeEl = typeof document === 'undefined' ? null : document.activeElement
  if (!(activeEl instanceof HTMLElement)) {
    return false
  }
  if (activeEl.tagName === 'BUTTON' && activeEl.hasAttribute('disabled')) {
    return false
  }
  return INTERACTIVE_TAGS.has(activeEl.tagName) || activeEl.getAttribute('role') === 'button'
}

export function handleFrameInput(params: {
  input: InputSnapshot | undefined
  lastCancelRef: RefObject<boolean>
  lastConfirmRef: RefObject<boolean>
  status: string
  isPaused: boolean
  callbacks: SceneCallbacks
  setActivePowerMode: SceneStateSetters['setActivePowerMode']
  sendNextWave: () => void
}): void {
  const { input, lastCancelRef, lastConfirmRef, status, isPaused, callbacks, setActivePowerMode } =
    params
  if (!input) {
    return
  }
  const cancelPressed = input.actions.cancel
  if (cancelPressed && !lastCancelRef.current) {
    if (status === 'PLAYING' && callbacks.activePowerMode !== 'none') {
      setActivePowerMode('none')
    } else {
      callbacks.onToggleMenu()
    }
  }
  lastCancelRef.current = cancelPressed

  const confirmPressed = input.actions.confirm
  if (
    confirmPressed &&
    !lastConfirmRef.current &&
    !isUiControlFocused() &&
    status === 'PLAYING' &&
    !isPaused
  ) {
    params.sendNextWave()
  }
  lastConfirmRef.current = confirmPressed
}

export function updateShockReticleAndCombatLight(params: {
  state: RootState
  delta: number
  activePowerMode: 'none' | 'shock_bell'
  hoverRefs: PlacementHoverRefs
  runtime: Pick<SceneRuntimeRefs, 'combatLightRef' | 'combatFlashRef'>
}): void {
  const { state, delta, activePowerMode, hoverRefs, runtime } = params
  if (hoverRefs.shockReticleRef.current && activePowerMode === 'shock_bell') {
    hoverRefs.shockReticleRef.current.rotation.z = state.clock.getElapsedTime() * 2.4
    const hitPlane = state.raycaster.ray.origin
    const dir = state.raycaster.ray.direction
    if (Math.abs(dir.y) > 0.001) {
      const t = -hitPlane.y / dir.y
      if (t > 0 && t < 120) {
        const rx = MathUtils.clamp(hitPlane.x + dir.x * t, -15, 15)
        const rz = MathUtils.clamp(hitPlane.z + dir.z * t, -11, 11)
        hoverRefs.shockReticleRef.current.position.set(rx, 0.22, rz)
      }
    }
  }

  const light = runtime.combatLightRef.current
  if (!light) {
    return
  }
  const flash = runtime.combatFlashRef.current
  if (flash.intensity > 0.05) {
    flash.intensity = Math.max(0, flash.intensity - delta * 36)
    light.position.set(flash.x, flash.y, flash.z)
    light.color.set(flash.color)
    light.intensity = flash.intensity
  } else {
    light.intensity = 0
  }
}
