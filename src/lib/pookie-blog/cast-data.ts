import type { ArchetypeId } from './sprites.ts'

export type CastProfile = {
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

export type TranscriptLine = {
  kind: 'partner' | 'agent' | 'delivery' | 'invite' | 'system'
  sender: string
  text: string
}

export type RealTranscript = {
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

export const REAL_TRANSCRIPTS: readonly RealTranscript[] = []
