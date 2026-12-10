/**
 * How every shipped out west 3D sound is made from its raw take (`manifest.ts`) or a first-party /
 * CC0 original. Run with `build.ts`. Each recipe returns audio at 48 kHz; `build.ts` masters it to
 * its loudness target (true peak ≤ −1 dBTP) and encodes AAC `.m4a`.
 *
 * Mono for everything positional or centred (half the decoded memory); stereo only where width is
 * the point: the gunshot town tail, the ambience beds and the music.
 */
import {
  type Ch,
  fade,
  filt,
  gain,
  load,
  loopify,
  loudness,
  mixInto,
  pack,
  secs,
  silence,
  slice,
  thump,
  tick,
} from './dsp.ts'
import { FRONTIER_RECIPES } from './frontier-recipes.ts'
import {
  bed,
  GEN,
  grid,
  HERE,
  norm,
  OLD,
  OLD3D,
  pitch,
  type Recipe,
  raw,
  shot,
  WIND_AIR,
  widen,
} from './recipes-helpers.ts'
import { MUSIC_RECIPES } from './recipes-music.ts'

// --------------------------------------------------------------------------- the gunshot kit

function revClose(): Ch {
  const x = load(
    raw('rev_close'),
    1,
    'highpass=f=28,equalizer=f=110:t=q:w=0.9:g=4,equalizer=f=2800:t=q:w=1:g=2.5,equalizer=f=8500:t=q:w=1:g=3',
  )
  const body = norm(shot(x, 0.75, 0.35), -1)
  // A pitch-dropping sub thump under the crack: the chest punch a mic at arm's length misses.
  return mixInto(body, norm(thump(110, 46, 0.06, 0.3), -1), 0, -7)
}

function revTail(): Ch {
  const town = load(raw('rev_town'), 1, 'highpass=f=140,lowpass=f=7000')
  // The take's own crack is clipped: keep only its slap and rumble, faded in under the close layer.
  const t = fade(slice(town, 0.26, 3.3), 0.05, 1.2)
  return norm(widen(t, '29|67', '43|83'), -1)
}

export const RECIPES: Record<string, Recipe> = {
  rev_close: { out: 'sfx/rev_close.m4a', lufs: -14, maxGR: 6, credit: GEN, make: revClose },
  rev_tail: { out: 'sfx/rev_tail.m4a', lufs: -16, maxGR: 4, credit: GEN, make: revTail },
  cock: {
    out: 'sfx/cock.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('rev_cock'), 1), 0.42, 0.08),
  },
  hammer: {
    out: 'sfx/hammer.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('rev_hammer'), 1), 0.26, 0.08),
  },
  holster: {
    out: 'sfx/holster.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('holster'), 1, 'highpass=f=60'), 0.48, 0.15),
  },
  whip: {
    out: 'sfx/whip.m4a',
    lufs: -16,
    credit: '2019 original (`assets/whip.m4a`), remastered',
    make: () => fade(load(OLD('whip.m4a'), 1), 0.003, 0.12),
  },
  rifle: {
    out: 'sfx/rifle.m4a',
    lufs: -14,
    maxGR: 6,
    credit: GEN,
    make: () =>
      shot(load(raw('rifle_fire'), 1, 'highpass=f=30,equalizer=f=4000:t=q:w=1:g=2'), 2.6, 0.8),
  },
  rifle_lever: {
    out: 'sfx/rifle_lever.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('rifle_reload'), 1), 0.95, 0.12),
  },
  shotgun: {
    out: 'sfx/shotgun.m4a',
    lufs: -13,
    maxGR: 6,
    credit: GEN,
    make: () => shot(load(raw('shotgun_fire'), 1, 'adeclip,highpass=f=28'), 2.2, 0.9),
  },
  shotgun_load: {
    out: 'sfx/shotgun_load.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('shotgun_reload'), 1), 0.85, 0.12),
  },
  fuse: {
    out: 'sfx/fuse.m4a',
    lufs: -16,
    credit: GEN,
    // Even out the take's slow crescendo, then make it loop on itself (decoded buffer loop).
    make: () => {
      const x = load(raw('fuse'), 1, 'adeclip,dynaudnorm=f=200:g=11:p=0.9')
      const body = loopify(x, 0, secs(x), 0.4)
      return pack(body, slice(body, secs(body) - 0.15), 0.15)
    },
  },
  explosion: {
    out: 'sfx/explosion.m4a',
    lufs: -12,
    maxGR: 6,
    credit: GEN,
    // Take 1 has the crack and debris; take 2 adds the sub. Both arrive hot, so declip first.
    make: () => {
      const body = norm(load(raw('explosion'), 1, 'adeclip,highpass=f=30'), -1)
      const sub = norm(load(raw('explosion2'), 1, 'adeclip,lowpass=f=110'), -1)
      return fade(slice(mixInto(body, sub, 0, -5), 0, 3.6), 0.002, 1.4)
    },
  },
  hit_body: {
    out: 'sfx/hit_body.m4a',
    lufs: -16,
    maxGR: 3,
    credit: GEN,
    make: () => shot(load(raw('hit_body'), 1, 'adeclip'), 0.42, 0.15),
  },
  hit_wood: {
    out: 'sfx/hit_wood.m4a',
    lufs: -16,
    maxGR: 3,
    credit: GEN,
    make: () => shot(load(raw('hit_wood'), 1), 0.5, 0.2),
  },
  hit_dirt: {
    out: 'sfx/hit_dirt.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('hit_dirt'), 1), 0.5, 0.2),
  },
  glass_shatter: {
    out: 'sfx/glass_shatter.m4a',
    lufs: -18,
    maxGR: 6,
    credit:
      'CC0: Kneeling, "break-window.mp3" (https://freesound.org/s/448004/); ElevatorFan2020, "Hard Glass Break 2" (https://freesound.org/s/861043/)',
    // Two takes on a 2.5 s grid (call sites pick `offset: 0..1`, 2.2 s each): the burst of a
    // pane and its shards settling on the boards, so neighbouring windows never repeat.
    make: () =>
      [`${HERE}/cc0/freesound-448004.mp3`, `${HERE}/cc0/freesound-861043.mp3`].reduce(
        (out, file, i) => {
          const take = shot(load(file, 1), 2.2, 0.9, -12)
          return mixInto(out, gain(take, -20 - loudness(take).lufs), i * 2.5)
        },
        silence(5, 1),
      ),
  },
  ricochet: {
    out: 'sfx/ricochet.m4a',
    lufs: -16,
    credit: GEN,
    // Four variants on a 1 s grid (call sites pick `offset: 0..3`, 0.8 s each): the take's own
    // ricochet and three re-pitched copies, so repeats never sound identical.
    make: () => {
      const one = shot(load(raw('ricochet'), 1), 0.8, 0.35)
      let out = silence(4, 1)
      ;[1, 1.09, 0.93, 1.17].forEach((r, i) => {
        const v = r === 1 ? one : filt(one, `asetrate=${Math.round(48_000 * r)},aresample=48000`)
        out = mixInto(out, fade(slice(v, 0, 0.8), 0.002, 0.3), i)
      })
      return out
    },
  },
  // ---------------------------------------------------------------- footsteps (grids the call sites slice)
  dirtsteps: {
    out: 'sfx/dirtsteps.m4a',
    lufs: -18,
    credit: GEN,
    make: () =>
      grid(load(raw('steps_dirt'), 1, 'highpass=f=40'), {
        n: 6,
        step: 0.6,
        len: 0.45,
        minGap: 0.35,
      }),
  },
  woodsteps: {
    out: 'sfx/woodsteps.m4a',
    lufs: -18,
    credit: GEN,
    make: () =>
      grid(load(raw('steps_wood'), 1, 'highpass=f=50'), {
        n: 6,
        step: 0.6,
        len: 0.45,
        minGap: 0.35,
      }),
  },
  spursteps: {
    out: 'sfx/spursteps.m4a',
    lufs: -18,
    credit: GEN,
    make: () =>
      grid(load(raw('spurs'), 1, 'highpass=f=300'), { n: 8, step: 1, len: 0.65, minGap: 0.4 }),
  },
  // ---------------------------------------------------------------- ambience beds (streamed)
  amb_wind_day: {
    out: 'sfx/amb_wind_day.m4a',
    lufs: -16,
    maxGR: 8,
    credit: GEN,
    make: () => bed(load(raw('wind_day'), 2, WIND_AIR)),
  },
  amb_wind_dusk: {
    out: 'sfx/amb_wind_dusk.m4a',
    lufs: -16,
    maxGR: 8,
    credit: GEN,
    make: () => bed(load(raw('wind_dusk'), 2, 'highpass=f=45,highshelf=f=2500:g=3')),
  },
  amb_wind_night: {
    out: 'sfx/amb_wind_night.m4a',
    lufs: -16,
    maxGR: 8,
    credit: GEN,
    make: () => bed(load(raw('wind_night'), 2, 'highpass=f=35')),
  },
  amb_crickets: {
    out: 'sfx/amb_crickets.m4a',
    lufs: -16,
    maxGR: 4,
    credit: GEN,
    make: () => bed(load(raw('crickets'), 2)),
  },
  amb_saloon: {
    out: 'sfx/amb_saloon.m4a',
    lufs: -16,
    maxGR: 8,
    credit: GEN,
    make: () => bed(load(raw('saloon'), 2, 'adeclip')),
  },
  amb_piano: {
    out: 'sfx/amb_piano.m4a',
    lufs: -16,
    credit: GEN,
    make: () => bed(load(raw('s_piano'), 2), 0.5),
  },
  amb_fire: {
    out: 'sfx/amb_fire.m4a',
    lufs: -16,
    maxGR: 8,
    credit: '"Fire Crackle and Flames 002" by TheWoodlandNomad (CC0), looped',
    make: () => bed(load(OLD3D('fire.m4a'), 1), 1.5),
  },
  // ---------------------------------------------------------------- wildlife, town
  crow: {
    out: 'sfx/crow.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('crow'), 1), 2.15, 0.3),
  },
  dog: {
    out: 'sfx/dog.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('dog'), 1, 'highpass=f=120'), 1.9, 0.9, -40),
  },
  heart: {
    out: 'sfx/heart.m4a',
    lufs: -16,
    credit: GEN,
    // One soft beat; the engine plays the lub and a quieter, lower dub from it.
    make: () => {
      const x = shot(load(raw('heart'), 1, 'lowpass=f=180'), 0.3, 0.12)
      return mixInto(norm(x, -1), norm(thump(62, 44, 0.06, 0.25), -1), 0, -9)
    },
  },
  // ---------------------------------------------------------------- money
  coins: {
    out: 'sfx/coins.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('coins'), 1), 1.1, 0.35),
  },
  register: {
    out: 'sfx/register.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('register'), 1), 0.95, 0.3, -24),
  },
  deposit: {
    out: 'sfx/deposit.m4a',
    lufs: -16,
    maxGR: 3,
    credit: GEN,
    make: () => shot(load(raw('deposit'), 1, 'adeclip'), 2.4, 0.3),
  },
  // ---------------------------------------------------------------- UI
  ui_paper: {
    out: 'sfx/ui_paper.m4a',
    lufs: -18,
    credit: GEN,
    make: () => shot(load(raw('ui_paper'), 1, 'highpass=f=150'), 0.45, 0.15, -20),
  },
  ui_stamp: {
    out: 'sfx/ui_stamp.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('ui_stamp'), 1, 'highpass=f=40'), 0.32, 0.12),
  },
  ui_tick: { out: 'sfx/ui_tick.m4a', lufs: -20, credit: 'first-party (synthesised)', make: tick },
  ui_buy: {
    out: 'sfx/ui_buy.m4a',
    lufs: -16,
    maxGR: 3,
    credit: GEN,
    make: () => shot(load(raw('ui_buy'), 1, 'adeclip'), 1.1, 0.3),
  },
  queue_found: {
    out: 'sfx/queue_found.m4a',
    lufs: -16,
    maxGR: 3,
    credit: GEN,
    make: () => shot(load(raw('queue_found'), 1, 'adeclip'), 1.6, 0.8),
  },
  levelup: {
    out: 'sfx/levelup.m4a',
    lufs: -16,
    credit: `${GEN}, pitched into A`,
    make: () => {
      const x = pitch(raw('s_levelup'), 1, 2, false)
      return shot(x, Math.min(2.8, secs(x)), 0.6)
    },
  },
  ghost: {
    out: 'sfx/ghost.m4a',
    lufs: -16,
    credit: GEN,
    // The take ends abruptly at the top of its swell: give it a short airy tail.
    make: () => {
      const x = load(raw('ghost'), 1, 'highpass=f=90')
      const tail = filt(x, 'aecho=0.8:0.6:120|210|330:0.35|0.25|0.15')
      return fade(slice(tail, 0, secs(x) + 0.6), 0.02, 0.7)
    },
  },
  ghost_vanish: {
    out: 'sfx/ghost_vanish.m4a',
    lufs: -16,
    credit: GEN,
    make: () => fade(slice(load(raw('ghost_vanish'), 1, 'highpass=f=90'), 0.05, 1.95), 0.05, 0.6),
  },
  respawn: {
    out: 'sfx/respawn.m4a',
    lufs: -16,
    credit: GEN,
    make: () => shot(load(raw('respawn'), 1), 1.7, 0.6, -40),
  },
  // ---------------------------------------------------------------- remastered CC0 / 2019 one-shots
  bodyfall: {
    out: 'sfx/bodyfall.m4a',
    lufs: -16,
    credit: 'remaster',
    make: () => load(OLD3D('bodyfall.m4a'), 1),
  },
  saloon_crockery: {
    out: 'sfx/saloon_crockery.m4a',
    lufs: -25,
    credit: 'first-party (synthesised ceramic on wood)',
    make: () => {
      const ring = mixInto(
        thump(1340, 1340, 0.062, 0.45),
        gain(thump(3110, 3110, 0.024, 0.18), -8),
        0,
      )
      const contact = mixInto(gain(ring, -3), thump(305, 142, 0.018, 0.12), 0)
      return mixInto(contact, gain(ring, -12), 0.092)
    },
  },
  bottle: {
    out: 'sfx/bottle.m4a',
    lufs: -16,
    credit: 'remaster',
    make: () => load(OLD3D('bottle.m4a'), 1),
  },
  door: {
    out: 'sfx/door.m4a',
    lufs: -16,
    credit: 'remaster',
    make: () => load(OLD3D('door.m4a'), 1),
  },
  flyby: {
    out: 'sfx/flyby.m4a',
    lufs: -16,
    credit: 'remaster',
    make: () => load(OLD3D('flyby.m4a'), 1),
  },
  gasp: {
    out: 'sfx/gasp.m4a',
    lufs: -16,
    credit: 'remaster',
    make: () => load(OLD3D('gasp.m4a'), 1),
  },
  hawk: {
    out: 'sfx/hawk.m4a',
    lufs: -16,
    credit: 'remaster',
    make: () => load(OLD3D('hawk.m4a'), 1),
  },
  horse: {
    out: 'sfx/horse.m4a',
    lufs: -16,
    credit: 'remaster',
    make: () => load(OLD3D('horse.m4a'), 1),
  },
  piano: {
    out: 'sfx/piano.m4a',
    lufs: -16,
    credit: 'remaster',
    make: () => load(OLD3D('piano.m4a'), 1),
  },
  coin: {
    out: 'sfx/coin.m4a',
    lufs: -16,
    credit: 'remaster',
    make: () => load(OLD3D('coin.m4a'), 1),
  },
  shout: {
    out: 'sfx/shout.m4a',
    lufs: -16,
    credit: '2019 original (`assets/shout.m4a`), remastered',
    make: () => fade(load(OLD('shout.m4a'), 1), 0.002, 0.2),
  },
  ...MUSIC_RECIPES,
  ...FRONTIER_RECIPES,
}
