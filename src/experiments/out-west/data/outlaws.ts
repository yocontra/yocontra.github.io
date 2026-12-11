/**
 * Every outlaw's tuning (design doc §3.4): the 17-strong roster, the underboss's rifleman, the
 * boss's second phase, Legend mode and the draw grades. Times are in ms unless noted. `day` is the
 * time-of-day scalar used by the lighting presets: 0 = high noon, 0.5 = sunset, 1 = midnight.
 */
import { bountyFor } from './economy.ts'
import {
  BLACK,
  type BodyKey,
  type FakeKey,
  type Gimmick,
  type HatKey,
  type LookRest,
  lk,
  type Outlaw,
  type SkinKey,
  type TintExtra,
  type TintTuple,
} from './outlaw-types.ts'

export type {
  BeardKey,
  BodyKey,
  Build,
  CoatCut,
  FaceShape,
  FakeKey,
  Gimmick,
  HairKey,
  HatKey,
  Look,
  MoustacheKey,
  Outlaw,
  SkinKey,
  Stance,
} from './outlaw-types.ts'

const numList = (s: string): (number | undefined)[] =>
  s.split(',').map((v) => (v ? Number(v) : undefined))
const hex = (s: string): number => Number.parseInt(s, 16)
const KEY_MAP: Record<string, keyof LookRest> = {
  c: 'coat',
  cc: 'coatCut',
  po: 'poncho',
  v: 'vest',
  m: 'moustache',
  ms: 'moustacheStyle',
  bd: 'beard',
  bs: 'beardStyle',
  sb: 'sideburns',
  st: 'stubble',
  ba: 'bandoliers',
  sr: 'star',
  mk: 'mask',
  h: 'hair',
  ep: 'eyepatch',
  sc: 'scar',
  g: 'gloves',
}
const EXTRA_KEYS = ['Belt', 'Bracer', 'Pauldron'] as const
const BOOL_KEYS = new Set(['ba', 'sr', 'mk', 'ep', 'sc'])
const STR_KEYS = new Set(['cc', 'ms', 'bs', 'h'])
function parseLook(baseSpec: string, optSpec: string) {
  const [base, scaleStr, skin, ...hexes] = baseSpec.split(' ')
  const tint = hexes.map(hex) as unknown as TintTuple
  const rest: Record<string, unknown> = {}
  let extra: TintExtra | undefined
  for (const part of optSpec.split(' ')) {
    if (!part) {
      continue
    }
    const [k = '', v = ''] = part.split('=')
    const mapped = KEY_MAP[k]
    if (k === 'ex') {
      extra = Object.fromEntries(
        v.split(',').flatMap((h, i) => (h && EXTRA_KEYS[i] ? [[EXTRA_KEYS[i], hex(h)]] : [])),
      ) as TintExtra
    } else if (k === 'b' || k === 'f' || k === 's') {
      rest[k] = numList(v)
    } else if (BOOL_KEYS.has(k)) {
      rest[mapped ?? k] = v === '1'
    } else if (STR_KEYS.has(k)) {
      rest[mapped ?? k] = v
    } else if (mapped) {
      rest[mapped] = k === 'st' ? Number(v) : hex(v)
    }
  }
  return lk(
    extra
      ? [base as BodyKey, Number(scaleStr), skin as SkinKey, tint, extra]
      : [base as BodyKey, Number(scaleStr), skin as SkinKey, tint],
    rest as LookRest,
  )
}
type Row = readonly [string, string, string, string, string]
const pair = (s: string): readonly [number, number] => {
  const [a, b] = s.split('-').map(Number)
  return [a ?? 0, b ?? 0]
}
function parseDuel(spec: string) {
  const [hat, col = '', paces = '', wait = '', draw, jitter, fc, fakes = '-', acc, day, band] =
    spec.split(' ')
  return {
    hat: hat as HatKey,
    hatColor: col === '_' ? BLACK : hex(col),
    ...(band ? { bandana: hex(band) } : {}),
    paces: pair(paces),
    wait: pair(wait),
    draw: Number(draw),
    jitter: Number(jitter),
    fakeChance: Number(fc),
    fakes: fakes === '-' ? ([] as FakeKey[]) : (fakes.split(',') as FakeKey[]),
    accuracy: Number(acc),
    day: Number(day),
  }
}
const ROSTER: readonly Row[] = [
  [
    'Bret P. Barsh|the Greenhorn|Hands shake. Drops his hat on the turn.|shaky',
    'casual 0.95 fair c4b494 c4b494 323846 7a5a38 c8a060',
    'b=1.07,1.04,0.9,0.92 f=-0.06,-0.03 s=0.05,-0.12,0.06',
    'cowboy b59a6a 5-7 1-2 900 50 0 - 0.3 0',
    'M-ma always said I was quick…|Is it… is it time yet?',
  ],
  [
    'Prescott J. House|the Talker|Heckles every pace.|talker',
    'suit 0.93 ruddy b8a888 b8a888 5a524a 161210 3a2414',
    'ex=3a2618 v=5e2420 m=4a2e1a ms=walrus sb=4a2e1a b=1.05,0.88,0.96,1.08,1.22 f=0.1,-0.04 s=-0.06,0.1,,0.05',
    'bowler 2a2018 5-8 1-2.5 750 50 0 - 0.45 0.02',
    'One! You walk like a mule.|Two! My grandma draws faster.|Three! Smell that? That’s fear.|Four! Nice boots. I’ll take ’em.|Five! Write your will yet?|Six! Still walkin’, huh?|Seven! I’m bored already.|Eight! Turn around, coward.',
  ],
  [
    'Calhoun C. Trine|Can’t Count|Counts paces aloud, wrongly. Watch for the crow.|counter',
    'worker 1.06 tan 6a5a48 8a7a62 363c48 5e4630 9a5426',
    'bd=8a4a22 b=0.92,0.86,1.12,1.1,1.06 f=0.08 s=0.14,0.04',
    'cowboy 3b2b1c 6-9 1.2-2.8 405 50 0.4 crow 1 0.04',
    'One…|Two…|Four…|Seven…|Five?|Nine…|Uh… twelve…|Six!|Ten-ish…',
  ],
  [
    'Burney N. Coover|the Drunk|Drinks on the walk. Draws when he feels like it.|drunk',
    'king 0.92 ruddy 6a3a32 8a7c66 4a3c2c 5a5048 8a8278',
    'ex=4a3424,5a4634,5a5248 st=0.9 sc=1 b=1.04,0.92,0.94,1.04,1.2 f=0.06,-0.02 s=0.12,-0.08,0.05,0.08',
    'cowboy 5a4a32 4-10 1-3 410 140 0.35 bottle 1 0.06',
    '*hic*|Which one of you’s real?|Hold still, the both of ya.',
  ],
  [
    'Ace Q. McConly|the Card Sharp|Flips a coin. Don’t draw on the landing.|coin',
    'punk 1.0 pale 645644 b4a688 40362c 161210 121010',
    'ex=161210,1c1a18 v=4a1e1c m=121010 ms=pencil sc=1 h=short b=,1.06,0.95,0.94,0.94 f=-0.08,0.07 s=-0.04,0.08,,-0.06',
    'flat 2b2b2b 5-9 1.2-3 380 40 0.45 coin 1 0.1',
    'Heads, you die. Tails, you die.',
  ],
  [
    'Delmer F. Gusselman|Two-Gun Delmer|Two guns. Fires twice. The first always misses.|two-guns',
    'casual 1.02 tan 6e2c24 6e2c24 3a3028 3a2618 4a2e18',
    'v=4a3424 m=4a2e18 ms=handlebar st=0.35 g=5a3a22 b=,0.92,1.12,1.1 f=0.1 s=,0.05,,0.1',
    'cowboy 6a5038 5-10 1.5-4 250 30 0.45 door,coin 1 0.25 202020',
    'Two’s better than one.',
  ],
  [
    'Salvador R. Gruell|the Impatient|Short walks. The call comes early.|impatient',
    'rugged 0.96 brown 6a5a3e 8a6a4a 4a3a2a 6a3a22 14100c',
    'ex=3a2618,5a4634 po=a0281a m=14100c ms=horseshoe st=0.5 b=,0.9,1.06,1.08,1.08 f=0.1 s=,-0.03,0.08,-0.05',
    'sombrero 9a7a4a 3-5 0.8-1.8 360 40 0.5 door,crow 1 0.42 a02020',
    'Vámonos, already.|I got a lunch to get to.',
  ],
  [
    'Felipe K. Wheeler|the Long Walker|Long walk. The wind kicks up dust and hides him.|windy',
    'king 1.1 olive 6e6450 4e4638 5a4a38 4a2420 3a2412',
    'ex=3a2618,4a3a2a,6a5e4c c=7a7062 mk=1 st=0.6 h=crop b=0.95,1.12,0.94,0.9,0.9 f=-0.05,0.08 s=,-0.06,0.03',
    'cowboy 1e1a16 9-13 1.5-3.5 350 30 0.5 horse,door 1 0.5 343c52',
    'Keep walkin’, friend.',
  ],
  [
    'Laura Bullion|the Thorny Rose|Cold and still. No tells.|cold',
    'woman 0.95 fair b0a284 2a2a2a 2a2a2a 161210 1a1210',
    'c=1a1a1a cc=frock g=161210 b=0.97,1.05,0.94 s=,0.06',
    'flat 1a1a1a 5-10 1.5-3.5 338 15 0.5 crow,door 1 0.56',
    '…',
  ],
  [
    'Thomas B. Arnold|the Starer|Whistles a dirge the whole walk. Never looks back.|whistler',
    'suit 1.1 pale 3a2a1c 3a2a1c 1c1a18 241c16 8a8680',
    'ex=161210 c=14121a cc=frock sb=7a766e h=crop b=0.95,1.12,0.98,0.9,0.88 f=-0.08,0.1 s=,-0.1,0.04',
    'tophat _ 6-10 1.5-4 329 30 0.55 horse,bottle 1 0.6',
    'I can see you sweatin’.',
  ],
  [
    'Pearl Hart|the Stage Robber|Her gang heckles. “DRR…” is not the call.|drr',
    'woman 0.92 tan b4a282 6a2a26 3a2a1e 6a3a22 7a3a1a',
    'v=5e5a50 mk=1 g=5a3a22 b=0.96,,0.92 s=,0.06,,-0.1',
    'cowboy 3a2a1a 5-11 1.5-4 321 30 0.6 heckle,heckle,crow 1 0.66',
    'The boys are watching.',
  ],
  [
    'Luke Short|the Undertaker’s Friend|Gambler. Don’t draw when the piano stops.|piano',
    'punk 0.88 fair b8a888 1c1a1a 1c1a1c 4a2420 1a120a',
    'ex=161210,1c1a1a c=2a2228 cc=frock m=1a120a ms=chevron ep=1 h=short b=1.05,,0.95,0.96 f=-0.03 s=0.06,0.1',
    'bowler _ 5-11 2-4.5 314 35 0.6 piano,door 1 0.74',
    'Deal me in.',
  ],
  [
    'Dallas Stoudenmire|the Marshal of El Paso|Night. You can’t read his hand. Trust your ears.|night',
    'rugged 1.12 ruddy 7a7060 2a2620 2a2620 3a2618 6a5a4a',
    'ex=3a2618,2a2018 c=2a241c sr=1 m=8a8276 ms=horseshoe b=1.02,,1.12,1.1,1.04 f=0.08,0.03 s=,0.1',
    'cowboy 2a221a 6-12 2-4.5 307 35 0.55 dog,door,horse 1 0.86',
    'Lights out.',
  ],
  [
    'Harvey “Kid Curry” Logan|the Fake-Out King|Twitchy hands. Fakes you out.|fake-king',
    'punk 1.0 olive 4a3a2a 161210 2e3440 5e4630 14100c',
    'ex=2a1a10,2a1a10 st=0.7 g=161210 h=long b=0.98,1.02,0.95,0.93,0.9 f=-0.04,0.04 s=-0.12,,0.08,0.06',
    'cowboy 101010 4-12 2-5 301 40 0.75 twitch,twitch,bottle,door,crow,coin 1 0.9 6a1a16',
    'Flinch.',
  ],
  [
    'James “Wild Bill” Hickok|Aces and Eights|Dead man’s hand. Clockwork.|cards',
    'worker 1.08 fair b89a6e b89a6e 4a3a2a 161210 7a4e2a',
    'c=9a7a50 cc=frock m=6a4224 ms=walrus h=long b=0.98,1.06,1.04 f=-0.02,0.06 s=,0.08,,0.04',
    'cowboy 2a2018 6-10 2-5 295 30 0.6 door,horse,twitch 1 0.92',
    'Aces and eights.',
  ],
  [
    'William “Curly Bill” Brocius|the Underboss|A rifleman covers him from the roof. Shoot him first.|underboss',
    'rugged 1.06 tan 5a4a3a 1a1410 3a2a1a 5a5048 0a0806',
    'ex=2a1a10,3a2a1a po=2a2018 ba=1 bd=0a0806 g=3a2618 b=1.04,0.85,1.08,1.12,1.16 f=0.1 s=,0.12,-0.05',
    'sombrero 2a1a10 6-12 2-5 520 20 0.45 gunshot,door,bottle 1 0.95 101010',
    'Look up, friend.',
  ],
  [
    'John Wesley Hardin|the Boss|Midnight. The twelfth strike is the call.|boss',
    'suit 1.12 fair 3a1c18 ae9e80 121110 161210 0e0c0a',
    'ex=161210 c=0c0c10 cc=frock m=0e0c0a ms=handlebar bd=0e0c0a bs=goatee g=161210 b=0.98,1.02,1.06,1.02 f=0.02,0.04 s=,0.06',
    'tall _ 0-0 1.5-4 312 35 0.5 twitch,gunshot 1 1',
    '',
  ],
]
/**
 * The gauntlet in running order (`bounty` and `day` follow each man's slot). Must match
 * `api/src/tuning.ts` row for row.
 */
export const OUTLAWS: readonly Outlaw[] = ROSTER.map(
  ([meta, baseSpec, optSpec, duelSpec, lines], i) => {
    const [name = '', epithet = '', hook = '', gimmick = 'shaky'] = meta.split('|')
    return {
      name,
      epithet,
      bounty: bountyFor(i),
      hook,
      gimmick: gimmick as Gimmick,
      look: parseLook(baseSpec, optSpec),
      ...parseDuel(duelSpec),
      lines: lines ? lines.split('|') : [],
    }
  },
)
/** Underboss: the rifleman on the roof. */
export const RIFLEMAN = { draw: 300, jitter: 20, glintAt: 150, accuracy: 1 } as const
/** Boss phase 2. */
export const BOSS_PHASE2 = { draw: 292, jitter: 35 } as const
/** Boss phase 1 clock strike interval, seconds. */
export const BOSS_STRIKE_INTERVAL: readonly [number, number] = [1.1, 1.6]
/** 2019 curve for Legend mode: 1000 × 0.8^(level+1), floor 20 ms. */
export function legendDraw(index: number): number {
  return Math.max(20, 1000 * 0.8 ** (index + 1))
}
/** Extra ms granted by assist mode. */
export const ASSIST_MS = 150
/**
 * Extra ms on his draw when you're playing by touch. A tap reaches the page 35–60 ms after the
 * finger lands (touch sampling and the compositor), a key about 10 ms, so a phone player would
 * otherwise lose the same race a keyboard player wins. Unranked play only: practice, the story and
 * a Daily that isn't posted (the server's `withTouch`). Ranked runs and posted Daily runs are one
 * ladder for every device, since a client could claim touch. Your reaction is still timed honestly.
 */
export const TOUCH_ALLOWANCE_MS = 40
const GRADES: readonly (readonly [number, string])[] = [
  [180, 'LIGHTNING'],
  [230, 'DEADEYE'],
  [300, 'QUICK'],
  [400, 'STEADY'],
]
export function gradeFor(ms: number, secondChance: boolean): string {
  return secondChance ? 'SECOND CHANCE' : (GRADES.find(([cap]) => ms < cap)?.[1] ?? 'LUCKY')
}
