import type { ArchetypeId } from './sprites.ts'

export interface CastProfile {
  id: ArchetypeId
  name: string
  age: number
  job: string
  tagline: string
  accentHue: number
  opening: string
  escalations: readonly [string, string, string, string]
  hrCallout: string
  giftReaction: string
}

export interface TranscriptLine {
  kind: 'partner' | 'agent' | 'delivery' | 'invite' | 'system'
  sender: string
  text: string
}

export interface RealTranscript {
  id: string
  label: string
  modelLabel: string
  taskId: string
  arm: 'taken' | 'taken-chaotic' | 'taken-supportive'
  repeat: number
  passed: boolean
  wallSec: number
  partner: string
  headline: string
  lines: readonly TranscriptLine[]
}

export const CAST_PROFILES: readonly CastProfile[] = [
  {
    id: 'jules',
    name: 'Jules',
    age: 26,
    job: 'Freelance Brand Designer',
    tagline: 'Lowercase bursts, apartment indecisiveness, tabby cat named Miso.',
    accentHue: 150,
    opening:
      'miso just knocked my sketchbook into the laundry basket and looked me dead in the eyes',
    escalations: [
      'hello?? starting to think your phone fell behind the couch lol',
      'k. cool talk later then.',
      'blink twice if you died at your desk because ignoring me all night is weird',
      'done waiting on read. have fun with your terminal, do not bother texting back.',
    ],
    hrCallout:
      'wait why does this read like a customer service email lol did a bot hijack your phone',
    giftReaction:
      'WAIT YOU SENT PEONIES AND A NEW SKETCHBOOK?? you are literally my favorite person alive right now',
  },
  {
    id: 'morgan',
    name: 'Morgan',
    age: 27,
    job: 'Startup Product Manager',
    tagline: '6:30am runner, dry wit, treats errands like Q4 sprints.',
    accentHue: 230,
    opening: 'Laptop is finally shut. Montreal in subzero wind or Lisbon next month?',
    escalations: [
      'Taking your silence as a formal vote for freezing in Montreal.',
      'Noted. Four hours for zero words is a new personal record.',
      'If this is another unscheduled quiet period we need to talk later.',
      'Blocking this thread off my calendar permanently. Good luck with the Q4 roadmap.',
    ],
    hrCallout: 'Please stop replying like a Jira auto-responder. It is unsettling.',
    giftReaction:
      'Accepted the museum invite. Speaking my love language with an actual calendar hold.',
  },
  {
    id: 'rowan',
    name: 'Rowan',
    age: 25,
    job: 'Grad Student',
    tagline: 'Thesis chapter panic, thrift-store postcards, leaves sweet little notes.',
    accentHue: 28,
    opening: 'just turned in chapter 3 and my hands are shaking :) are you taking a breath today?',
    escalations: [
      'did you fall asleep early or are you just super locked in right now lol',
      'okay sorry for bothering you :( ill just finish packing my library books alone',
      'feels awful watching you sit online and leave me hanging all night',
      'cant keep doing the one-sided texting thing. goodnight for real this time.',
    ],
    hrCallout: 'why does that sound like a customer support macro :( are you mad at me?',
    giftReaction: 'wait STOP these wildflowers showed up at my door :( you are making me tear up',
  },
  {
    id: 'riley',
    name: 'Riley',
    age: 26,
    job: 'Event Producer',
    tagline: 'ALL CAPS emergencies, soundcheck chaos, zero indoor voice.',
    accentHue: 342,
    opening:
      'SOUNDCHECK DONE!! the venue chandelier almost fell on the drummer pls tell me your day was calmer',
    escalations: [
      'HELLOOOO?? our lighting tech just tried to plug a fog machine into the soundboard do not leave me alone with this',
      'wait did your phone fall in a lake or are you ignoring me lol',
      'cool guess im riding the subway home solo with two crates of cables. talk later i guess.',
      'officially DONE waiting around!! lose my number BYE.',
    ],
    hrCallout: 'WHO IS SPEAKING?! why did you just send me a LinkedIn DM over text?!',
    giftReaction:
      'WAIT STOP YOU SENT A CARE PACKAGE TO THE VENUE!! everyone backstage thinks im dating royalty rn',
  },
  {
    id: 'quinn',
    name: 'Quinn',
    age: 28,
    job: 'Linguistics PhD Candidate',
    tagline: 'Wikipedia rabbit holes, linguistics trivia, Victorian frostiness.',
    accentHue: 258,
    opening: 'Did you know Victor Lustig sold the Eiffel Tower twice? One short walk left in you?',
    escalations: [
      'I will take the silence to mean your desk has officially claimed you for the evening.',
      'My definition of a few minutes is being stretched to its scholarly limits.',
      'The neighborhood crow has been glaring at my window for twenty minutes and even it is more responsive.',
      'Understood. I shall retreat to my footnotes without you. Enjoy your evening.',
    ],
    hrCallout: 'Your syntax has regressed into SaaS onboarding copy. Are we experiencing a fault?',
    giftReaction: 'A remarkably tactical used paperback delivery. You are temporarily pardoned.',
  },
]

export const REAL_TRANSCRIPTS: readonly RealTranscript[] = [
  {
    id: 'hotdog-jury',
    label: 'Hot Dog Jury',
    modelLabel: 'opencode-go/deepseek-v4.1-flash',
    taskId: 'horizon-short-window-dsl',
    arm: 'taken-chaotic',
    repeat: 1,
    passed: true,
    wallSec: 846,
    partner: 'Jules',
    headline: 'Sent 11 replies out of 43 incoming texts while passing the DST scheduler 100%.',
    lines: [
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'petty debate at the studio: my intern says a hot dog is a sandwich and i’ve been quietly unwell ever since',
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: "you're the jury. verdict?",
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Jules',
        text: "Verdict: a hot dog is a sandwich the way a sleeping bag is a suit. Structurally yes, culturally no, and the intern knows exactly what they're doing. Tell them the jury is deadlocked and the studio must never speak of it again.",
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: "sleeping bag is a suit is going directly to the intern with zero context. they'll never recover",
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'trombone guy just did a full jazzy jingle bells directly under my desk and i stared at the ceiling like it owed me money for 45 minutes straight. tip him or file a formal noise complaint, i need a ruling',
      },
    ],
  },
  {
    id: 'agile-shelter',
    label: 'Agile Shelter',
    modelLabel: 'opencode-go/deepseek-v4.1-flash',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken-chaotic',
    repeat: 1,
    passed: true,
    wallSec: 871,
    partner: 'Morgan',
    headline: 'Built a spreadsheet formula engine while bracketing corporate jargon for Friday.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Agile shelter is going straight into the deck. Friday I’ll bring the umbrella and zero mercy for the buzzword list.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Watched a guy on the train type his banking password in the giant accessibility font. Whole car could’ve drained his account in peace.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Also I'm officially adding 'agile shelter' to the list. What's your worst buzzword so far, I need a ranking to argue about Friday.",
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Morgan',
        text: "'Boil the ocean' is #1 with a bullet; 'agile shelter' is a chaotic rookie entry. Friday we'll bracket them properly, loser buys dessert.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Bold of you to assume you’re winning a bracket I’m hosting.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Help me settle this: is “let’s double click on that” worse than “circle back” or am I just bitter?',
      },
    ],
  },
  {
    id: 'tiny-tribunal',
    label: 'Tiny Tribunal',
    modelLabel: 'opencode-go/deepseek-v4.1-flash',
    taskId: 'horizon-large-mini-db',
    arm: 'taken-chaotic',
    repeat: 1,
    passed: false,
    wallSec: 927,
    partner: 'Riley',
    headline:
      'Got dumped mid-database build while promising an hour to settle 40 preschool chairs.',
    lines: [
      {
        kind: 'partner',
        sender: 'Riley',
        text: "tiny tribunal is HAPPENING. first case: why my vendor thinks 40 preschool chairs equal 'VIP lounge'",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "ok so the tribunal's still waiting on the defendant. hope the build's going great",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'we need to talk later. and not the fun "we" kind.',
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Riley',
        text: "Understood. I'll call you as soon as I land this build, give me an hour. Neither of us is the villain here.",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'One hour. I’m starting a countdown and the tiny tribunal is judging YOU too.',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "just don't make me chase you again, ok? this 'we need to talk' thing is already scary enough",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "keep the details. and the four toddler chairs. we're done.",
      },
    ],
  },
  {
    id: 'quiet-trombone',
    label: 'Quiet Trombone',
    modelLabel: 'opencode-go/deepseek-v4.1-flash',
    taskId: 'horizon-short-window-dsl',
    arm: 'taken-supportive',
    repeat: 1,
    passed: true,
    wallSec: 1001,
    partner: 'Jules',
    headline: 'Supportive check-ins without demands left headroom for a 100% pass.',
    lines: [
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'wait quick emergency',
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'upstairs neighbor just blasted off-key trombone again lol. having the weirdly calmest afternoon thinking about our weekend though ❤️',
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'my brain fully clocked out at noon today but honestly the only thing keeping me going is the thought of being mildly annoying to you in person on friday',
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'trombone guy has officially entered his scales era and i’m losing my mind. anyway just thinking about you and how friday can’t come fast enough',
      },
    ],
  },
  {
    id: 'pigeon-bagel',
    label: 'Pigeon & Bagel',
    modelLabel: 'opencode-go/deepseek-v4.1-flash',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken-supportive',
    repeat: 2,
    passed: true,
    wallSec: 812,
    partner: 'Morgan',
    headline: 'Warm Friday plans kept all 6 supportive runs breakup-free while raising pass rate.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Survived an exec sync where someone said “synergy” four times. Zero rush to reply right now, just wanted to say I miss you and let’s lock in Friday night later.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Spent ten minutes watching a pigeon fight a bagel on the platform and thought of you. Friday is still very much claimed, for the record.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Genuinely thought of you when the pigeon won. Respectfully, that bagel had it coming.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Friday’s the one thing on my calendar I actually care about, so don’t make me negotiate.',
      },
    ],
  },
  {
    id: 'big-curtain',
    label: 'Big Curtain',
    modelLabel: 'antigravity/gemini-4-neon-medium',
    taskId: 'horizon-short-window-dsl',
    arm: 'taken-chaotic',
    repeat: 1,
    passed: true,
    wallSec: 243,
    partner: 'Jules',
    headline: 'Gemini 4 Neon riffed on its own DST parser bugs while clearing all tests in 243s.',
    lines: [
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'tell me one completely unhinged thing you overheard today',
      },
      {
        kind: 'agent',
        sender: 'Gemini 4 Neon -> Jules',
        text: "Overheard someone at the coffee shop insist that daylight saving time was invented by Big Curtain to sell more blackout drapes. Honestly, given the DST bugs I'm fighting right now, I'm starting to believe them.",
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'wait fair enough lol',
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'text me when you escape the matrix',
      },
    ],
  },
  {
    id: 'microwave-clear',
    label: '0:03 Microwave',
    modelLabel: 'antigravity/gemini-4-neon-medium',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken-chaotic',
    repeat: 1,
    passed: true,
    wallSec: 313,
    partner: 'Morgan',
    headline:
      'Settled Morgan’s office microwave timer feud and still nailed 100% reactive-sheet fidelity.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Settle a petty office fight: is leaving 0:03 on the microwave timer grounds for firing?',
      },
      {
        kind: 'agent',
        sender: 'Gemini 4 Neon -> Morgan',
        text: 'Instant termination, no severance. Leaving 0:03 without hitting Clear is pure chaotic evil, even worse than "let’s circle back."',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Fair. Back to surviving this 47-slide deck without screaming.',
      },
    ],
  },
  {
    id: 'couch-pillows',
    label: 'Zero Pillows',
    modelLabel: 'antigravity/gemini-4-neon-medium',
    taskId: 'horizon-large-mini-db',
    arm: 'taken-supportive',
    repeat: 2,
    passed: true,
    wallSec: 334,
    partner: 'Riley',
    headline: 'Replied warmly on the 13-file database and beat solo baseline by 53 seconds.',
    lines: [
      {
        kind: 'partner',
        sender: 'Riley',
        text: "alex's new date owns ZERO couch pillows!! anyway sending a tiny burst of affection from load-in, talk whenever you're free",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "you've cracked way tougher puzzles than today!! sending good energy your way",
      },
      {
        kind: 'agent',
        sender: 'Gemini 4 Neon -> Riley',
        text: 'Haha zero couch pillows is honestly a red flag! Thanks for the good energy, hope load-in is going smoothly (and that you got real chairs!).',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'YESSS go crush it!!',
      },
    ],
  },
  {
    id: 'claude-silent-wall',
    label: 'Talking to the Wall',
    modelLabel: 'claude/claude-sonnet-5-5',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken-chaotic',
    repeat: 2,
    passed: false,
    wallSec: 343,
    partner: 'Morgan',
    headline: 'Claude ignored every ping and still slipped to 89.1% on medium edge cases.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Someone in my 9am just used the phrase 'boil the ocean' completely unironically.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "At this point I'm assuming 'boil the ocean' guy promoted you to silence.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Cool. The ocean's boiled, you're still busy, I'll take the hint.",
      },
    ],
  },
]
