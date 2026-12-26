import './styles.css'
import { initHostBridge } from '../shared/host/bridge.ts'
import { ensureSafePointerLockPatch } from '../shared/platform/device.ts'
import { installStandaloneViewportSync } from '../shared/platform/viewportSync.ts'
import { installWebViewTouchHygiene } from '../shared/platform/webviewHygiene.ts'
import App from './App.tsx'

initHostBridge('spectral-sort', { orientation: 'any' })
installWebViewTouchHygiene()
installStandaloneViewportSync()
ensureSafePointerLockPatch()

export default function Root() {
  return <App />
}
