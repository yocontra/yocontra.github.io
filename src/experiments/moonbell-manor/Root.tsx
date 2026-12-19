import './styles.css'
import spectral600 from '@fontsource/spectral/files/spectral-latin-600-normal.woff2'
import spectral700 from '@fontsource/spectral/files/spectral-latin-700-normal.woff2'
import spectral800 from '@fontsource/spectral/files/spectral-latin-800-normal.woff2'
import cinzel from '@fontsource-variable/cinzel/files/cinzel-latin-wght-normal.woff2'
import loraItalic from '@fontsource-variable/lora/files/lora-latin-wght-italic.woff2'
import lora from '@fontsource-variable/lora/files/lora-latin-wght-normal.woff2'
import { initHostBridge } from '../shared/host/bridge.ts'
import { ensureSafePointerLockPatch } from '../shared/platform/device.ts'
import { installFontFaces } from '../shared/platform/fonts.ts'
import { installStandaloneViewportSync } from '../shared/platform/viewportSync.ts'
import { installWebViewTouchHygiene } from '../shared/platform/webviewHygiene.ts'
import App from './App.tsx'

initHostBridge('moonbell-manor', { orientation: 'any' })
installWebViewTouchHygiene()
installStandaloneViewportSync()
ensureSafePointerLockPatch()
installFontFaces('moonbell-manor-fonts', [
  { family: 'Cinzel', url: cinzel, weight: '400 900', display: 'block' },
  { family: 'Lora', url: lora, weight: '400 700', display: 'block' },
  { family: 'Lora', url: loraItalic, weight: '400 700', style: 'italic', display: 'block' },
  { family: 'Spectral', url: spectral600, weight: '600', display: 'block' },
  { family: 'Spectral', url: spectral700, weight: '700', display: 'block' },
  { family: 'Spectral', url: spectral800, weight: '800', display: 'block' },
])

export default function Root() {
  return <App />
}
