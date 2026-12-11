/** Voice lines, written by `tools/audio/build-voices.ts`. */
export type VoiceKind = 'open' | 'taunt' | 'death'
export type EffortKind = 'draw' | 'flinch' | 'win' | 'death'
export interface VoiceLine {
  readonly kind: VoiceKind | EffortKind
  readonly text: string
  readonly at: number
  readonly len: number
}
export interface VoiceFile {
  readonly url: string
  readonly lines: readonly VoiceLine[]
}
const SHARED = [
  'You plannin’ on walkin’ today?',
  'I ain’t got all day, friend.',
  'My grandma walks faster.',
  'Scared?',
] as const
type Custom = readonly [VoiceKind, string, number, number]
const pairs = (
  nums: readonly number[],
  kind: VoiceKind | EffortKind,
  texts?: readonly string[],
): VoiceLine[] => {
  const out: VoiceLine[] = []
  for (let i = 0; i < nums.length; i += 2) {
    out.push({ kind, text: texts?.[i / 2] ?? '', at: nums[i] ?? 0, len: nums[i + 1] ?? 0 })
  }
  return out
}
const cast = (file: string, custom: readonly Custom[], tail: readonly number[]): VoiceFile => ({
  url: `/experiments/out-west/3d/voice/${file}.m4a`,
  lines: [
    ...custom.map(([kind, text, at, len]) => ({ kind, text, at, len })),
    ...pairs(tail.slice(0, 8), 'taunt', SHARED),
    ...pairs(tail.slice(8), 'death'),
  ],
})
/** Outlaws by roster name. */
export const VOICE_CAST: Readonly<Record<string, VoiceFile>> = {
  'Bret P. Barsh': cast(
    'greenhorn',
    [
      ['open', 'M-ma always said I was quick…', 0, 3.213],
      ['taunt', 'Is it… is it time yet?', 3.333, 2.508],
    ],
    [5.961, 2.398, 8.479, 2.892, 11.491, 3.159, 14.77, 1.207, 16.097, 3.44, 19.657, 2.548],
  ),
  'Prescott J. House': cast(
    'talker',
    [
      ['open', 'One! You walk like a mule.', 0, 2.605],
      ['taunt', 'Two! My grandma draws faster.', 2.725, 2.605],
      ['taunt', 'Three! Smell that? That’s fear.', 5.45, 2.605],
      ['taunt', 'Four! Nice boots. I’ll take ’em.', 8.176, 3.014],
      ['taunt', 'Five! Write your will yet?', 11.31, 2.411],
      ['taunt', 'Six! Still walkin’, huh?', 13.841, 2.606],
      ['taunt', 'Seven! I’m bored already.', 16.567, 2.639],
      ['taunt', 'Eight! Turn around, coward.', 19.326, 2.323],
    ],
    [21.768, 2.034, 23.923, 2.362, 26.405, 2.609, 29.134, 0.931, 30.185, 2.96, 33.265, 2.353],
  ),
  'Calhoun C. Trine': cast(
    'counter',
    [
      ['open', 'One…', 0, 0.855],
      ['taunt', 'Two…', 0.975, 1.145],
      ['taunt', 'Four…', 2.24, 1.44],
      ['taunt', 'Seven…', 3.8, 1.099],
      ['taunt', 'Five?', 5.019, 1.667],
      ['taunt', 'Nine…', 6.806, 1.009],
      ['taunt', 'Uh… twelve…', 7.935, 2.154],
      ['taunt', 'Six!', 10.209, 1.41],
      ['taunt', 'Ten-ish…', 11.739, 1.414],
    ],
    [13.273, 1.453, 14.846, 1.703, 16.669, 1.959, 18.747, 1.76, 20.627, 1.9, 22.647, 2.692],
  ),
  'Ace Q. McConly': cast(
    'cardsharp',
    [['open', 'Heads, you die. Tails, you die.', 0, 3.611]],
    [3.731, 2.022, 5.872, 2.335, 8.327, 2.344, 10.791, 1.88, 12.79, 0.666, 13.577, 3.4],
  ),
  'Burney N. Coover': cast(
    'drunk',
    [
      ['open', '*hic*', 0, 1.555],
      ['taunt', 'Which one of you’s real?', 1.675, 3.609],
      ['taunt', 'Hold still, the both of ya.', 5.404, 3.608],
    ],
    [9.131, 3.698, 12.949, 3.577, 16.646, 4.186, 20.953, 3.618, 24.69, 3.4, 28.21, 2.32],
  ),
  'Salvador R. Gruell': cast(
    'impatient',
    [
      ['open', 'Vámonos, already.', 0, 1.445],
      ['taunt', 'I got a lunch to get to.', 1.565, 2.067],
    ],
    [3.752, 1.917, 5.789, 1.438, 7.348, 1.831, 9.299, 0.632, 10.051, 2.436, 12.607, 3.09],
  ),
  'Felipe K. Wheeler': cast(
    'longwalker',
    [['open', 'Keep walkin’, friend.', 0, 2.457]],
    [2.577, 3.044, 5.741, 2.355, 8.216, 2.485, 10.821, 3.619, 14.56, 3.4, 18.08, 2.851],
  ),
  'Laura Bullion': cast(
    'thornyrose',
    [['open', '…', 0, 1.227]],
    [1.347, 1.324, 2.791, 1.6, 4.511, 1.68, 6.311, 1.182, 7.612, 2.041, 9.773, 2.335],
  ),
  'Thomas B. Arnold': cast(
    'starer',
    [['open', 'I can see you sweatin’.', 0, 2.178]],
    [2.298, 2.608, 5.026, 2.768, 7.914, 3.062, 11.096, 1.115, 12.331, 3.4, 15.851, 3.4],
  ),
  'Delmer F. Gusselman': cast(
    'twogun',
    [['open', 'Two’s better than one.', 0, 2.162]],
    [2.282, 1.946, 4.347, 2.271, 6.738, 2.864, 9.722, 0.903, 10.745, 3.4, 14.265, 3.209],
  ),
  'Pearl Hart': cast(
    'stagerobber',
    [['open', 'The boys are watching.', 0, 2.05]],
    [2.17, 2.609, 4.9, 2.201, 7.221, 2.541, 9.882, 1.581, 11.583, 1.952, 13.655, 2.145],
  ),
  'Luke Short': cast(
    'gambler',
    [['open', 'Deal me in.', 0, 1.378]],
    [1.498, 2.201, 3.819, 2, 5.939, 2.302, 8.361, 0.733, 9.214, 1.22, 10.554, 2.984],
  ),
  'Dallas Stoudenmire': cast(
    'marshal',
    [['open', 'Lights out.', 0, 1.21]],
    [1.33, 2.491, 3.941, 2.495, 6.556, 3.364, 10.04, 1.413, 11.573, 3.367, 15.06, 2.128],
  ),
  'Harvey “Kid Curry” Logan': cast(
    'fakeking',
    [['open', 'Flinch.', 0, 1.591]],
    [1.711, 2.59, 4.421, 2.341, 6.882, 2.94, 9.942, 1.314, 11.376, 3.4, 14.896, 3.14],
  ),
  'James “Wild Bill” Hickok': cast(
    'deadmanshand',
    [['open', 'Aces and eights.', 0, 1.335]],
    [1.455, 1.813, 3.388, 2.385, 5.893, 2.299, 8.312, 0.787, 9.219, 3.4, 12.739, 2.76],
  ),
  'William “Curly Bill” Brocius': cast(
    'underboss',
    [['open', 'Look up, friend.', 0, 1.913]],
    [2.033, 2.333, 4.486, 2.557, 7.163, 2.701, 9.984, 2.594, 12.698, 3.217, 16.035, 3.115],
  ),
  'John Wesley Hardin': cast(
    'boss',
    [
      ['taunt', '…TWELVE!', 0, 1.077],
      ['taunt', 'That… that’s just a scratch.', 1.197, 2.645],
    ],
    [3.961, 2.288, 6.369, 2.797, 9.287, 2.5, 11.907, 1.265, 13.292, 3.4, 16.812, 3.4],
  ),
}
/** The player's breaths and grunts. */
export const PLAYER_VOICE: {
  readonly url: string
  readonly efforts: Readonly<Record<EffortKind, readonly VoiceLine[]>>
} = {
  url: '/experiments/out-west/3d/voice/player.m4a',
  efforts: {
    draw: pairs([0, 1.115, 1.235, 0.697, 2.052, 0.982], 'draw'),
    flinch: pairs([3.154, 0.559, 3.833, 1.262], 'flinch'),
    win: pairs([5.215, 2.201, 7.536, 1.678], 'win'),
    death: pairs([9.334, 2.255, 11.709, 2.989, 14.818, 3.185], 'death'),
  },
}
