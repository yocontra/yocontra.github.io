import { stepTowersAndFireInSim } from '../simulation/towerFiring.ts'
import type { SimEvent } from '../simulation/types.ts'
import { dispatchEnvSimEvents, toSimContext, type WaveControlEnv } from './waveControl.ts'

export function stepTowersAndFire(
  env: WaveControlEnv,
  dt: number,
): { structuralDirty: boolean; statusDirty: boolean } {
  const events: SimEvent[] = []
  const res = stepTowersAndFireInSim(
    { sim: env.runtime.simRef.current, ctx: toSimContext(env), events },
    dt,
  )
  dispatchEnvSimEvents(events, env)
  return res
}
