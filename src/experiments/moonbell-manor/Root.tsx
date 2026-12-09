import './styles.css'
import { initHostBridge } from '../shared/host/bridge.ts'
import { ensureSafePointerLockPatch } from '../shared/platform/device.ts'
import App from './App.tsx'
import { installFonts } from './platform/fonts.ts'

initHostBridge('moonbell-manor')
ensureSafePointerLockPatch()
installFonts()

export default function Root() {
  return <App />
}
