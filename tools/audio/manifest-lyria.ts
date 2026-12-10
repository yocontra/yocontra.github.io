/**
 * Round-two Lyria 2 (Vertex AI) music takes and acoustic stings for `tools/audio/manifest.ts`.
 * Every cue avoids bell/chime timbres and vocals (spec §7: nothing may sound like the call).
 */

/** Lyria: never a bell, a chime or a voice (spec §7: nothing may sound like the call). */
const LYRIA_NO =
  'vocals, singing, choir, bells, chimes, church bell, glockenspiel, celesta, music box, synthesizer, electronic, modern drum kit'

/** Round-two Vertex AI Lyria 2 beds, duel underscores and acoustic stings. */
export const LYRIA_GENS = [
  // -------------------------------------------------------- music, round two (Lyria 2)
  // The ElevenLabs Music API stays paid-only, so the hub bed, the three act themes and the streak
  // stings come from Google's Lyria 2 (Vertex AI, on the cloud credit): 30 s instrumental takes,
  // looped in `recipes.ts`.
  {
    id: 'l_saloon',
    kind: 'lyria',
    seconds: 30,
    seed: 1881,
    prompt:
      'Honky-tonk upright saloon piano, lively ragtime stride, slightly out of tune, old west saloon, solo piano with a walking left hand, warm and cheerful, steady tempo, instrumental',
    negative: LYRIA_NO,
  },
  {
    id: 'l_day',
    kind: 'lyria',
    seconds: 30,
    seed: 1877,
    prompt:
      'Spaghetti western theme at high noon in A minor: brisk strummed nylon-string guitar, a lonely harmonica melody, a twangy baritone guitar answering, light shaker and low tom heartbeat, sun-bleached and tense but adventurous, cinematic, instrumental',
    negative: LYRIA_NO,
  },
  {
    id: 'l_dusk',
    kind: 'lyria',
    seconds: 30,
    seed: 1879,
    prompt:
      'Spaghetti western theme at sunset in A minor: slow twangy reverb electric guitar melody, a mournful muted trumpet, warm low strings swelling, gentle strummed acoustic guitar, golden, brooding and wide, cinematic, instrumental',
    negative: LYRIA_NO,
  },
  {
    id: 'l_night',
    kind: 'lyria',
    seconds: 30,
    seed: 1883,
    prompt:
      'Dark night western theme in A minor: low tremolo baritone guitar, a sparse plucked double bass, a distant lonely harmonica, eerie sustained low strings, slow and ominous, moonlit desert, cinematic, instrumental',
    negative: LYRIA_NO,
  },
  {
    id: 's_victory_big',
    kind: 'sfx',
    seconds: 5,
    prompt:
      'Short triumphant spaghetti western victory fanfare in A major: a heroic soaring trumpet call over fast strummed guitar and a booming timpani roll, ending on one big held major chord, no vocals, no bells',
  },
  {
    id: 's_victory_lucky',
    kind: 'sfx',
    seconds: 5,
    prompt:
      'Short wry western music sting: a plucky comic twangy guitar phrase and a slightly wobbly harmonica, relieved and cheeky, ending on a quick major chord stab, no vocals, no bells',
  },
  // Second-round prompts: Lyria writes a whole piece with an intro and a fade, so these ask for a
  // groove that never ends (the recipe still loops only the steady middle).
  {
    id: 'l_saloon_b',
    kind: 'lyria',
    seconds: 30,
    seed: 2101,
    prompt:
      'Honky-tonk upright saloon piano, lively ragtime stride in A minor, slightly out of tune, old west saloon, solo piano, 110 bpm, one continuous steady groove from start to finish, no intro, no ending',
    negative: `${LYRIA_NO}, drums, modern, fade out`,
  },
  {
    id: 'l_day_b',
    kind: 'lyria',
    seconds: 30,
    seed: 2103,
    prompt:
      'Spaghetti western high noon theme in A minor, 110 bpm: galloping strummed nylon-string guitar, a lonely harmonica melody, twangy baritone guitar riff, low tom pulse, sun-bleached, tense and adventurous, cinematic, one continuous steady groove from start to finish, no intro, no ending',
    negative: `${LYRIA_NO}, fade out`,
  },
  {
    id: 'l_dusk_b',
    kind: 'lyria',
    seconds: 30,
    seed: 2105,
    prompt:
      'Spaghetti western sunset theme in A minor, 80 bpm: slow twangy reverb electric guitar melody, mournful trumpet, warm low strings, gently strummed acoustic guitar, golden, brooding and wide, one continuous steady piece from start to finish, no intro, no ending',
    negative: `${LYRIA_NO}, piano, jazz, fade out`,
  },
  {
    id: 'l_night_b',
    kind: 'lyria',
    seconds: 30,
    seed: 2107,
    prompt:
      'Dark night western theme in A minor, 70 bpm: low tremolo baritone guitar, sparse plucked double bass, distant lonely harmonica, eerie sustained low strings, slow and ominous, moonlit desert, one continuous steady piece from start to finish, no intro, no ending',
    negative: `${LYRIA_NO}, piano, jazz, fade out`,
  },
  // The duel cues (audio director pass, Nov 2026): the act theme thins to one of these for the
  // walk and the standoff, in the act's key and tempo, so the score never stops but steps back to a
  // sparse Morricone texture: no percussion (the heartbeat owns the pulse) and nothing bell-like.
  {
    id: 'l_duel_day',
    kind: 'lyria',
    seconds: 30,
    seed: 3101,
    prompt:
      'Spaghetti western duel standoff underscore in A minor, 110 bpm, very sparse: a quiet low tremolo baritone guitar holding the A minor chord, a soft sustained low string drone, a lonely distant harmonica phrase now and then, lots of space, tense and suspended, slowly simmering at one steady level, one continuous piece from start to finish, no intro, no ending',
    negative: `${LYRIA_NO}, drums, percussion, toms, piano, fade out, crescendo, climax`,
  },
  {
    id: 'l_duel_dusk',
    kind: 'lyria',
    seconds: 30,
    seed: 3111,
    prompt:
      'Spaghetti western sunset duel underscore in A minor, 80 bpm, very sparse: a slow twangy reverb electric guitar note every bar, a soft sustained low string pad, a faint mournful distant trumpet line, lots of space, tense and brooding, holding at one steady level, one continuous piece from start to finish, no intro, no ending',
    negative: `${LYRIA_NO}, drums, percussion, toms, piano, fade out, crescendo, climax`,
  },
  {
    id: 'l_duel_night',
    kind: 'lyria',
    seconds: 30,
    seed: 3121,
    prompt:
      'Dark night western duel underscore in A minor, 70 bpm, very sparse: low tremolo baritone guitar, an eerie sustained low cello drone, a sparse plucked double bass note now and then, a faint distant lonely whistle, moonlit desert, ominous and still, holding at one steady level, one continuous piece from start to finish, no intro, no ending',
    negative: `${LYRIA_NO}, drums, percussion, toms, piano, fade out, crescendo, climax`,
  },
  // The hub is heard between every duel: two saloon tunes that take turns (a real band, not a
  // lone piano that reads as MIDI), and the two stings Gemini rated weakest, redone acoustic.
  {
    id: 'l_saloon_c',
    kind: 'lyria',
    seconds: 30,
    seed: 3201,
    prompt:
      'Old west saloon band playing a lively honky-tonk ragtime tune in A minor, 112 bpm: a slightly out-of-tune upright piano with a stride left hand, a fiddle playing the melody, a plunky banjo, an upright bass, brushed snare, warm wooden room, recorded live, one continuous steady groove from start to finish, no intro, no ending',
    negative: `${LYRIA_NO}, electric bass, synth, drum machine, fade out`,
  },
  {
    id: 'l_saloon_d',
    kind: 'lyria',
    seconds: 30,
    seed: 3211,
    prompt:
      'Dusty frontier saloon, a loping cowboy two-step in A minor, 104 bpm: honky-tonk upright piano, harmonica melody, strummed acoustic guitar, upright bass, washboard, relaxed and warm, recorded live in a wooden room, one continuous steady groove from start to finish, no intro, no ending',
    negative: `${LYRIA_NO}, electric bass, synth, drum machine, fade out`,
  },
  {
    id: 'l_victory',
    kind: 'lyria',
    seconds: 30,
    seed: 3221,
    prompt:
      'A short triumphant spaghetti western victory flourish in A major: a bold solo trumpet call over fast strummed acoustic guitar and a timpani roll, ending on a big sustained major chord, cinematic, instrumental',
    negative: `${LYRIA_NO}, drum kit, synth`,
  },
  {
    id: 'l_lucky_b',
    kind: 'lyria',
    seconds: 30,
    seed: 3231,
    prompt:
      'A short wry comic western sting: a twangy acoustic guitar lick, a cheeky bent harmonica answer and a jaw harp boing, then a final major chord, relieved and funny, played by real musicians, instrumental',
    negative: `${LYRIA_NO}, drum kit, synth`,
  },
  {
    id: 'l_lucky',
    kind: 'lyria',
    seconds: 30,
    seed: 2109,
    prompt:
      'A short wry comic western music sting: a plucky twangy guitar lick, a cheeky wobbly harmonica answer and a jaw harp twang, then a final major chord stab, relieved and funny, instrumental',
    negative: LYRIA_NO,
  },
] as const
