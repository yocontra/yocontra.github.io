import './styles.css'
import { initHostBridge } from '../shared/host/bridge.ts'
import { ensureSafePointerLockPatch } from '../shared/platform/device.ts'
import { installStandaloneViewportSync } from '../shared/platform/viewportSync.ts'
import { installWebViewTouchHygiene } from '../shared/platform/webviewHygiene.ts'
import App from './App.tsx'
import { installFonts } from './platform/fonts.ts'

initHostBridge('spirit-siege', { orientation: 'landscape' })
installWebViewTouchHygiene()
installStandaloneViewportSync()
ensureSafePointerLockPatch()
installFonts()

export default function Root() {
  return <App />
}
