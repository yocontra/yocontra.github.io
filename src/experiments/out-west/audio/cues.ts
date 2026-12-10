import type { UiName } from './catalog.ts'
import { playSfx } from './sfx.ts'
import {
  type AudioRuntime,
  BUS_LEVELS,
  CALL_CLEAR,
  CALL_DUCK,
  CALL_DUCK_HOLD,
  CALL_DUCK_SONG,
  clampParam,
  type PlayOpts,
  type Voice,
} from './types.ts'

/** Grid of the footstep files (see `tools/audio/recipes.ts`). */
const STEP = { dirt: ['dirtsteps', 6, 0.6, 0.5], wood: ['woodsteps', 6, 0.6, 0.5] } as const
const SPURS = { count: 8, step: 1, len: 0.7 } as const
export const IMPACT = {
  body: 'hitBody',
  wood: 'hitWood',
  dirt: 'hitDirt',
  metal: 'ricochet',
} as const

/** One footstep on `surface` (a random step from its grid), with an optional spur jingle. */
export function playFootstep(
  rt: AudioRuntime,
  surface: 'dirt' | 'wood',
  o: PlayOpts & { spurs?: boolean } = {},
): Voice | null {
  const [name, count, step, len] = STEP[surface]
  const v = playSfx(rt, name, {
    ...o,
    offset: Math.floor(Math.random() * count) * step,
    duration: len,
    rate: (o.rate ?? 1) * (0.94 + Math.random() * 0.12),
  })
  if (o.spurs) {
    playSfx(rt, 'spursteps', {
      ...o,
      gain: (o.gain ?? 1) * 0.8,
      offset: Math.floor(Math.random() * SPURS.count) * SPURS.step,
      duration: SPURS.len,
      rate: 0.95 + Math.random() * 0.1,
    })
  }
  return v
}

/** A bullet hitting something. */
export function playImpact(
  rt: AudioRuntime,
  surface: keyof typeof IMPACT,
  o: PlayOpts = {},
): Voice | null {
  return playSfx(rt, IMPACT[surface], {
    ...o,
    rate: (o.rate ?? 1) * (0.92 + Math.random() * 0.16),
  })
}

/**
 * UI sounds: dry, centred, a touch of pitch variety so repeats never machine-gun. Silent through
 * a standoff (`hushUi`) and while the call rings, so nothing on screen can be mistaken for it.
 */
export function playUi(rt: AudioRuntime, name: UiName, gain = 1): Voice | null {
  const now = rt.ctx?.currentTime ?? 0
  if (rt.uiHushed || now < rt.lastCall + CALL_DUCK_HOLD) {
    rt.dbg?.log('uiHushed', name)
    return null
  }
  return playSfx(rt, name, { gain, rate: name === 'uiTick' ? 0.94 + Math.random() * 0.12 : 1 })
}

/** Synth bullet whizz-by: band-passed noise with a doppler sweep. */
export function playWhizz(rt: AudioRuntime, pan: number, when?: number): void {
  rt.dbg?.log('whizz', pan, when)
  const { ctx, graph, dbg } = rt
  if (!(ctx && graph) || rt.paused) {
    return
  }
  const t = Math.max(
    clampParam(dbg, 'whizz when', when, { fallback: 0, lo: 0, hi: ctx.currentTime + 30 }),
    ctx.currentTime,
  )
  const side = clampParam(dbg, 'whizz pan', pan, { fallback: 0, lo: -1, hi: 1 })
  const src = ctx.createBufferSource()
  src.buffer = graph.noise
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = 6
  f.frequency.setValueAtTime(3800, t)
  f.frequency.exponentialRampToValueAtTime(900, t + 0.22)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(1.2, t + 0.09)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
  const p = ctx.createStereoPanner()
  p.pan.setValueAtTime(-side, t)
  p.pan.linearRampToValueAtTime(side, t + 0.25)
  src.connect(f).connect(g).connect(p).connect(graph.buses.sfx)
  src.start(t, Math.random() * 0.5, 0.3)
  src.onended = () => src.disconnect()
  playSfx(rt, 'flyby', { gain: 0.7, pan: side, when: t + 0.06 })
}

/**
 * The call: the one sound the whole game hinges on, so it is never subject to distance falloff.
 * The bell rings close and centred at full level (with a little reverb for space) while music and
 * ambience duck under it and any heartbeat due in its attack is cancelled, so it is always the
 * loudest, clearest thing you hear.
 */
export function triggerCall(rt: AudioRuntime, when?: number): Voice | null {
  const { ctx, graph, dbg } = rt
  if (!(ctx && graph)) {
    return null
  }
  const at = Math.max(
    clampParam(dbg, 'when', when, {
      fallback: ctx.currentTime,
      lo: 0,
      hi: ctx.currentTime + 30,
    }),
    ctx.currentTime,
  )
  const songName = rt.song?.name ?? null
  for (const [bus, duck] of CALL_DUCK) {
    const song = bus === 'music' && songName ? CALL_DUCK_SONG[songName] : undefined
    const level = song ?? duck
    const g = graph.buses[bus].gain
    const base = BUS_LEVELS[bus]
    g.cancelScheduledValues(at)
    g.setTargetAtTime(base * level, at, 0.012)
    g.setTargetAtTime(base, at + CALL_DUCK_HOLD, 0.25)
  }
  rt.lastCall = at
  for (const h of rt.heartVoices) {
    if (h.t > at - 0.03 && h.t < at + CALL_CLEAR) {
      h.v.stop(Math.max(ctx.currentTime, Math.min(h.t, at) - 0.005))
    }
  }
  return playSfx(rt, 'bell', {
    gain: 1.25,
    when: at,
    pan: 0,
    reverb: 0.35,
    priority: true,
    bus: 'call',
  })
}

export function setHeartbeatBpm(rt: AudioRuntime, bpm: number): void {
  const b = clampParam(rt.dbg, 'heartbeat', bpm, { fallback: 0, lo: 0, hi: 240 })
  if (b > 0 && rt.heartBpm === 0) {
    rt.heartNext = (rt.ctx?.currentTime ?? 0) + 0.05
  }
  rt.heartBpm = b
}

export function updateHeartbeat(rt: AudioRuntime): void {
  const ctx = rt.ctx
  if (!ctx || rt.heartBpm <= 0 || rt.paused) {
    return
  }
  const now = ctx.currentTime
  // After a hitch or a hidden tab never fire a backlog of beats at once.
  if (rt.heartNext < now) {
    rt.heartNext = now + 0.02
  }
  const ahead = now + 0.12
  if (rt.heartNext < ahead) {
    const t = rt.heartNext
    rt.heartNext += 60 / rt.heartBpm
    // Keep the call's attack clear.
    if (t > rt.lastCall - 0.03 && t < rt.lastCall + CALL_CLEAR) {
      return
    }
    rt.heartVoices.splice(0, rt.heartVoices.length, ...rt.heartVoices.filter((h) => h.t > now - 1))
    const lub = playSfx(rt, 'heart', { gain: 1.1, when: t, lowpass: 900 })
    const dub = playSfx(rt, 'heart', { gain: 0.6, when: t + 0.16, rate: 0.92, lowpass: 700 })
    for (const [v, at] of [
      [lub, t],
      [dub, t + 0.16],
    ] as const) {
      if (v) {
        rt.heartVoices.push({ t: at, v })
      }
    }
  }
}
