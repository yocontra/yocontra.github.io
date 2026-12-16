/** WebGL helpers with no React dependency, shared by React and non-React games. */
import { getHostBridge } from '../host/bridge.ts'

export function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') {
    return true
  }
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

export function attachWebGlContextLossReporter(
  canvas: HTMLCanvasElement,
  gameId: string,
): () => void {
  const onLost = (): void =>
    getHostBridge().reportError({
      gameId,
      source: 'webgl-context-lost',
      message: 'WebGL context lost',
      fatal: false,
    })
  const onRestored = (): void => getHostBridge().postEvent('game:webglRestored', { gameId })
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)
  return () => {
    canvas.removeEventListener('webglcontextlost', onLost)
    canvas.removeEventListener('webglcontextrestored', onRestored)
  }
}
