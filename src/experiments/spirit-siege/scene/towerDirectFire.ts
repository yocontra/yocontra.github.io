import type { SimEvent } from '../simulation/types.ts'
import type { WaveControlEnv } from './waveControl.ts'
import { dispatchEnvSimEvents } from './waveControl.ts'

export function dispatchDirectFireEvents(events: readonly SimEvent[], env: WaveControlEnv): void {
  dispatchEnvSimEvents(events, env)
}
