/**
 * The licence road's wish (see `duel/licence-road.ts`): the mode a licence gate stopped you at,
 * kept for the tab's session on web or via the host storage bridge in native/Expo shells.
 * Tiny on purpose: the saloon loads it before the game.
 */
import { getHostBridge } from '../../shared/host/bridge.ts'

export type LicensedMode = 'bounty' | 'frontier'

const KEY = 'out-west-after-licence'

export function licenceWish(): LicensedMode | null {
  try {
    const bridge = getHostBridge()
    const v = bridge.kind === 'web' ? sessionStorage.getItem(KEY) : bridge.storage.getItem(KEY)
    return v === 'bounty' || v === 'frontier' ? v : null
  } catch {
    return null
  }
}

export function setLicenceWish(m: LicensedMode | null): void {
  try {
    const bridge = getHostBridge()
    if (bridge.kind !== 'web') {
      if (m) {
        bridge.storage.setItem(KEY, m)
      } else {
        bridge.storage.removeItem(KEY)
      }
    } else if (m) {
      sessionStorage.setItem(KEY, m)
    } else {
      sessionStorage.removeItem(KEY)
    }
  } catch {
    // private mode: the gate just shows again later
  }
}
