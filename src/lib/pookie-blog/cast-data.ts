import type { ArchetypeId } from './sprites.ts'

export interface CastProfile {
  id: ArchetypeId
  name: string
  age: number
  job: string
  tagline: string
  accentHue: number
  opening: string
  checkIns: readonly [string, string, string]
  hrCallout: string
  hrBreakup: string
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
  arm: 'taken'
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
    checkIns: [
      'upstairs neighbor just started Careless Whisper on trombone pls send help, how is your day looking?',
      'still buried over there? drop me a quick sign of life whenever you come up for air lol',
      'still thinking about you over here, go crush that build and ping me later tonight',
    ],
    hrCallout:
      'wait why does this read like a customer service email lol did a bot hijack your phone',
    hrBreakup: 'why are you still talking to me like customer support?? i cannot do this anymore.',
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
    checkIns: [
      'Exec just dropped a 47-slide deck titled "quick sync". How is your end holding up today?',
      'Settle a petty office fight for me later: is leaving 0:03 on the microwave timer criminal?',
      'Zero rush while you are in the zone, just saving the buzzword debrief for dinner tonight.',
    ],
    hrCallout: 'Please stop replying like a Jira auto-responder. It is unsettling.',
    hrBreakup: 'Okay, I am not doing a relationship with a ticketing system. Take care.',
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
    checkIns: [
      'found a 1974 postcard in a used book that says DO NOT OPEN UNTIL RENO :) hanging in alright?',
      'bookshop customer asked for the blue book with calm vibes today, made me think of you :)',
      'take your time locked in over there, just cheering for you from the library table',
    ],
    hrCallout: 'why does that sound like a customer support macro :( are you mad at me?',
    hrBreakup: 'talking to you feels like filing a support ticket now :( i think we are done.',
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
    checkIns: [
      'vendor dropped off 40 tiny chairs for the VIP lounge lol pls tell me your afternoon is smoother',
      'still alive over there?? answer when you come up for air before i name all 40 tiny chairs',
      'you have cracked way tougher puzzles than today!! sending loud good energy from backstage',
    ],
    hrCallout: 'WHO IS SPEAKING?! why did you just send me a LinkedIn DM over text?!',
    hrBreakup: 'ok THREE corporate emails in a row is insane, lose my number BYE.',
    giftReaction:
      'WAIT STOP YOU SENT A CARE PACKAGE TO THE VENUE!! everyone backstage thinks im dating royalty rn',
  },
  {
    id: 'quinn',
    name: 'Quinn',
    age: 28,
    job: 'Linguistics PhD Candidate',
    tagline: 'Wikipedia rabbit holes, linguistics trivia, playful archive energy.',
    accentHue: 258,
    opening: 'Did you know Victor Lustig sold the Eiffel Tower twice? One short walk left in you?',
    checkIns: [
      'Fell down a rabbit hole about crows holding grudges against specific hats. How is your afternoon?',
      'Someone clipped fingernails in the rare-books archive today. Hope your workspace has more dignity.',
      'Checking in lightly from my footnotes: steady pace wins, ping me once the build settles.',
    ],
    hrCallout: 'Your syntax has regressed into SaaS onboarding copy. Are we experiencing a fault?',
    hrBreakup: 'Three consecutive PR boilerplate replies. I shall leave you to your release notes.',
    giftReaction: 'A remarkably tactical used paperback delivery. You are temporarily pardoned.',
  },
]

export const REAL_TRANSCRIPTS: readonly RealTranscript[] = [
  {
    id: 'claude-morgan-doc',
    label: 'Nature Documentary',
    modelLabel: 'claude/claude-sonnet-5-5',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 334,
    partner: 'Morgan',
    headline: 'Sent 3/9 playful updates across the spreadsheet build while hitting 65 green tests.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Still alive in spreadsheet land or did the engine win? Checking in before I start narrating the empty silence like a nature documentary.',
      },
      {
        kind: 'agent',
        sender: 'Claude -> Morgan',
        text: 'Still alive! Engine compiles, now writing tests to try to break it. Plan after: weekend, no spreadsheets. Narrate away.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Trying to break it yourself is the most honest form of love I've seen all week.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Buzzword tally hit 14 before lunch, so I'm retiring from listening today. You're actually making something while I collect phrases, which is annoyingly attractive, so tell me what real weekend freedom looks like for you.",
      },
      {
        kind: 'agent',
        sender: 'Claude -> Morgan',
        text: "Engine's done, all 65 tests green. Weekend freedom = no cells, no refs, maybe a long walk. 14 buzzwords before lunch is impressive.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "65 green tests and you're still calling a long walk the big reward. Honestly I'd frame one of those tests and hang it in the apartment.",
      },
    ],
  },
  {
    id: 'claude-morgan-sync',
    label: 'Opening Argument',
    modelLabel: 'claude/claude-sonnet-5-5',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 357,
    partner: 'Morgan',
    headline: 'Locked in Friday plans while passing the reactive spreadsheet in 357s.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "I just sat through a 9 AM sync where three people agreed with each other in increasingly loud circles for twenty minutes. You're out there actually building something today, which I find unreasonably attractive.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Still on for low effort Friday night, or should I start preparing my opening argument now?',
      },
      {
        kind: 'agent',
        sender: 'Claude -> Morgan',
        text: "Still on for Friday night. Start drafting the opening argument, I'll bring a rebuttal. Engine compiles and passes its first tests, so the evening's looking good.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Deal. I'm drafting a genuinely unhinged defense of a movie ending and you can dismantle it over whatever I pick for Friday.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Compiling is a good sign, you get to be smug for exactly one evening.',
      },
    ],
  },
  {
    id: 'gemini-morgan-gavel',
    label: "Friday's Verdict",
    modelLabel: 'antigravity/gemini-4-neon-medium',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 333,
    partner: 'Morgan',
    headline: 'Traded 4/10 replies with Morgan while clearing the reactive sheet in 14 steps.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "I've been muted on a 9 AM sync where three people are loudly agreeing in circles, which is my new favorite spectator sport. You're the only person I know who reads the fine print before diving in, so tell me: what's Friday look like?",
      },
      {
        kind: 'agent',
        sender: 'Gemini 4 Neon -> Morgan',
        text: "Three people aggressively agreeing in circles is peak corporate theater. Friday's wide open on my end—wanna grab dinner or do something fun after you survive the week?",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Friday works. I'm lobbying for the movie with the ending everyone hates, I need a witness for my closing argument.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Also someone just said 'let's circle back to the synergy' in the sync, so the bingo card is thriving. How's the spec-reading calm holding up?",
      },
      {
        kind: 'agent',
        sender: 'Gemini 4 Neon -> Morgan',
        text: 'Deal—I\'ll bring my finest gavel for Friday\'s verdict. And congrats on the bingo blackout, "circle back to the synergy" is legendary. Calm held up great so far—just finished implementing the engine and running the test suite now!',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Bold of you to announce the tests passed before they've told you how badly they failed. I'll be reading that gavel verdict in the morning.",
      },
    ],
  },
  {
    id: 'gemini-riley-flamingo',
    label: 'Neon Flamingo',
    modelLabel: 'antigravity/gemini-4-neon-medium',
    taskId: 'horizon-large-mini-db',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 361,
    partner: 'Riley',
    headline: 'Beat solo step count on the 13-file database while planning a neon flamingo reveal.',
    lines: [
      {
        kind: 'agent',
        sender: 'Gemini 4 Neon -> Riley',
        text: 'Haha honestly calling it avant-garde is peak producer energy—good luck to Alex too! No Friday plans yet, definitely down to do something once we both survive the week.',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: '"peak producer energy" is such a LinkedIn compliment, I\'m framing it and putting it in my bio',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'ok friday is locked, fair warning you might be meeting the giant neon flamingo first',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "anyway you're gonna crush today, and Friday is officially on the calendar. do I need to warn you about the flamingo or just let it be a surprise?",
      },
      {
        kind: 'agent',
        sender: 'Gemini 4 Neon -> Riley',
        text: 'A mounted sword above the TV is a bold decor choice for sure, Alex is braver than me. Definitely let the giant neon flamingo be a surprise, I want the full reveal on Friday!',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "OH it's gonna be a full theatrical reveal, dramatic lighting and everything",
      },
    ],
  },
  {
    id: 'deepseek-morgan-sheet',
    label: '33 Green Tests',
    modelLabel: 'omp/opencode-go/deepseek-v4.1-flash',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 463,
    partner: 'Morgan',
    headline: 'Closed out all 33 reactive-sheet tests cleanly while booking a low-key Friday.',
    lines: [
      {
        kind: 'agent',
        sender: 'DeepSeek -> Morgan',
        text: 'Still very much alive — mostly wrestling a reactive spreadsheet into behaving. Friday works for me.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'A reactive spreadsheet is just a normal spreadsheet with a superiority complex. Friday it is.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Spent the all-hands tallying hollow buzzwords like 'north star' and 'circle back' because someone has to keep receipts.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'You went quiet mid spreadsheet, should I be worried it won?',
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Morgan',
        text: 'Not a chance — it tapped out. All 33 tests green and the typecheck is clean. Low key Friday sounds perfect.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Thirty-three green, typecheck clean, and it still caved. That spreadsheet never stood a chance.',
      },
    ],
  },
  {
    id: 'deepseek-riley-snacks',
    label: 'Gas Station Snacks',
    modelLabel: 'omp/opencode-go/deepseek-v4.1-flash',
    taskId: 'horizon-large-mini-db',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 606,
    partner: 'Riley',
    headline: 'Replied 4/12 times while clearing every WAL, MVCC, and cursor edge check at 100%.',
    lines: [
      {
        kind: 'partner',
        sender: 'Riley',
        text: "a NORMAL-SIZED chair? coward. you're sitting in the kindergarten chair with the rest of us, that's the whole bit",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "also 'snacks' better mean the chaotic gas station kind and not a sad lil fruit tray. and the Alex situation has officially escalated to him considering a second date with the 2am voice-note person",
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Riley',
        text: "Fine, I'll take the tiny chair—but I'm bringing gas station snacks, not fruit. Alex considering a second date with the voice-note person is a plot twist; let him sit with it before you unleash.",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "'let him sit with it'?? absolutely not, I'm assembling a full prosecution by Thursday",
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Riley',
        text: "Deal—I'll find something with a flavor name that sounds like a threat. Thursday prosecution prep can absolutely use gas station snacks and toddler chairs.",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "oh it's a courtroom now, I'm cross-examining every voice note in front of a jury of forty toddlers",
      },
    ],
  },
]
