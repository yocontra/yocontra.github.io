/**
 * Streamed music and sting recipes for out west 3D (`recipes.ts`).
 */
import { concat, fade, load, loopify, mono, secs, slice } from './dsp.ts'
import {
  act,
  bed,
  GEN,
  LYRIA,
  lyriaTake,
  OLD,
  pitch,
  type Recipe,
  raw,
  shot,
  theme,
  widen,
} from './recipes-helpers.ts'

export const MUSIC_RECIPES: Record<string, Recipe> = {
  m_title: {
    out: 'music/title.m4a',
    lufs: -18,
    kbps: 96,
    credit: '2019 original (`assets/intro.m4a`), remastered and looped',
    make: () => theme(OLD('intro.m4a'), 50, 157),
  },
  m_boss: {
    out: 'music/boss.m4a',
    lufs: -18,
    kbps: 96,
    credit: '2019 original (`assets/boss.m4a`), remastered and looped',
    make: () => theme(OLD('boss.m4a'), 60, 198),
  },
  m_tension: {
    out: 'music/tension.m4a',
    lufs: -18,
    kbps: 112,
    credit: `${GEN}, pitched into A`,
    // Tape-style down a major third into A: darker and slower, and further below the bell.
    make: () => {
      const m = mono(pitch(raw('s_tension'), 1, -4, false))
      const body = loopify(m, 0, secs(m), 1.5)
      const wide = widen(
        concat(slice(body, secs(body) - 2), body, slice(body, 0, 2)),
        '31|73',
        '47|97',
      )
      // Re-cut after widening (the echoes are periodic with the loop, so the wrap stays seamless).
      return {
        ch: wide.map((c) => c.slice(0, Math.round((secs(body) + 4) * 48_000))),
        loopStart: 2,
        loopEnd: 2 + secs(body),
      }
    },
  },
  m_frontier: {
    out: 'music/frontier.m4a',
    lufs: -18,
    kbps: 128,
    credit: `${GEN}, pitched into A`,
    make: () => bed(pitch(raw('s_frontier2'), 2, -2, true), 0.25),
  },
  m_victory: {
    out: 'music/victory.m4a',
    lufs: -18,
    kbps: 128,
    credit: LYRIA,
    // audio director pass: the old synth sting (rated 4/10) redone as a Lyria trumpet flourish
    make: () => shot(load(lyriaTake('l_victory', 2), 2), 6, 1.5, -40),
  },
  m_defeat: {
    out: 'music/defeat.m4a',
    lufs: -18,
    kbps: 128,
    credit: GEN,
    make: () => fade(load(raw('s_defeat'), 2), 0.005, 1),
  },
  // ---------------------------------------------------------------- music, round two (Lyria 2)
  m_saloon: {
    out: 'music/saloon.m4a',
    lufs: -18,
    kbps: 96,
    credit: LYRIA,
    // audio director pass: a live fiddle band instead of the lone piano that read as MIDI
    make: () => act(lyriaTake('l_saloon_c', 2), false),
  },
  /** The hub's second tune: the two take turns visit by visit (`AudioEngine.playSong`). */
  m_saloon_b: {
    out: 'music/saloon_b.m4a',
    lufs: -18,
    kbps: 96,
    credit: LYRIA,
    make: () => act(lyriaTake('l_saloon_d', 3), false),
  },
  /** The duel cues: the act theme thins to these for the walk and the standoff. */
  m_duel_day: {
    out: 'music/duel_day.m4a',
    lufs: -18,
    kbps: 96,
    credit: LYRIA,
    make: () => act(lyriaTake('l_duel_day', 1), false),
  },
  m_duel_dusk: {
    out: 'music/duel_dusk.m4a',
    lufs: -18,
    kbps: 96,
    credit: LYRIA,
    make: () => act(lyriaTake('l_duel_dusk', 2), false),
  },
  m_duel_night: {
    out: 'music/duel_night.m4a',
    lufs: -18,
    kbps: 96,
    credit: LYRIA,
    make: () => act(lyriaTake('l_duel_night', 3), false),
  },
  m_act_day: {
    out: 'music/act_day.m4a',
    lufs: -18,
    kbps: 96,
    credit: LYRIA,
    make: () => act(lyriaTake('l_day_b', 3), false),
  },
  m_act_day_hot: {
    out: 'music/act_day_hot.m4a',
    lufs: -18,
    kbps: 96,
    credit: `${LYRIA}, with a synthesised percussion layer`,
    make: () => act(lyriaTake('l_day_b', 3), true),
  },
  m_act_dusk: {
    out: 'music/act_dusk.m4a',
    lufs: -18,
    kbps: 96,
    credit: LYRIA,
    make: () => act(lyriaTake('l_dusk_b', 1), false),
  },
  m_act_dusk_hot: {
    out: 'music/act_dusk_hot.m4a',
    lufs: -18,
    kbps: 96,
    credit: `${LYRIA}, with a synthesised percussion layer`,
    make: () => act(lyriaTake('l_dusk_b', 1), true),
  },
  m_act_night: {
    out: 'music/act_night.m4a',
    lufs: -18,
    kbps: 96,
    credit: LYRIA,
    make: () => act(lyriaTake('l_night_b', 1), false),
  },
  m_act_night_hot: {
    out: 'music/act_night_hot.m4a',
    lufs: -18,
    kbps: 96,
    credit: `${LYRIA}, with a synthesised percussion layer`,
    make: () => act(lyriaTake('l_night_b', 1), true),
  },
  m_victory_big: {
    out: 'music/victory_big.m4a',
    lufs: -18,
    kbps: 128,
    credit: GEN,
    make: () => shot(load(raw('s_victory_big'), 2), 5, 1.2, -40),
  },
  m_victory_lucky: {
    out: 'music/victory_lucky.m4a',
    lufs: -18,
    kbps: 128,
    credit: LYRIA,
    make: () => shot(load(lyriaTake('l_lucky_b', 3), 2), 5, 1.2, -40),
  },
}
