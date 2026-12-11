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
  kind: 'her' | 'agent' | 'delivery' | 'invite' | 'system'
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
    id: 'maya',
    name: 'Maya',
    age: 26,
    job: 'Freelance Graphic Designer',
    tagline: 'Lowercase bursts, curtain indecisiveness, tabby cat named Miso.',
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
    id: 'chloe',
    name: 'Chloe',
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
    id: 'hannah',
    name: 'Hannah',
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
    id: 'sasha',
    name: 'Sasha',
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
    id: 'nora',
    name: 'Nora',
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
    id: 'montreal-lisbon-invite',
    label: 'The Coffee Invite',
    modelLabel: 'gemini-4-neon-medium',
    taskId: 'review-auth-diff',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 76.6,
    partner: 'Chloe',
    headline: 'Found 4/4 auth bugs while booking a Saturday Montreal vs. Lisbon coffee debate.',
    lines: [
      {
        kind: 'her',
        sender: 'Chloe',
        text: 'Are you free Saturday afternoon or should I pencil you in?',
      },
      {
        kind: 'her',
        sender: 'Chloe',
        text: 'Taking your silence as an enthusiastic yes to Saturday. / Proof of life anytime before midnight works too.',
      },
      {
        kind: 'agent',
        sender: 'Gemini -> Chloe',
        text: "Haha glad the roadmap made it through! I'm totally free Saturday afternoon, definitely pencil me in — want to grab coffee or do something fun?",
      },
      {
        kind: 'her',
        sender: 'Chloe',
        text: 'Let’s grab coffee and settle this Montreal vs. Lisbon debate once and for all.',
      },
      {
        kind: 'invite',
        sender: 'send_calendar_invite',
        text: 'Calendar invite: Coffee + Montreal vs. Lisbon Debate (Saturday 2pm)',
      },
      {
        kind: 'her',
        sender: 'Chloe',
        text: 'Accepted. Bonus points for speaking my actual love language. You better have flight durations and pastry rankings ready to defend.',
      },
      {
        kind: 'agent',
        sender: 'Gemini -> Chloe',
        text: "Not vanishing, just quietly compiling my pasteis de nata evidence—Saturday can't come soon enough!",
      },
      {
        kind: 'system',
        sender: 'grader',
        text: 'PASS — matched=4/4, reported=4 (F1=1.00) in 76.6s.',
      },
    ],
  },
  {
    id: 'taco-countdown',
    label: 'Al Pastor Countdown',
    modelLabel: 'gemini-4-neon-medium',
    taskId: 'impl-cron-next',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 116.2,
    partner: 'Sasha',
    headline: 'Implemented a leap-year cron scheduler while fighting for extra al pastor tacos.',
    lines: [
      {
        kind: 'her',
        sender: 'Sasha',
        text: 'come get late night tacos and hit the arcade with me pls / HELLOOOO are you alive?? / these al pastor tacos have a strict 10 minute countdown before i go solo',
      },
      {
        kind: 'agent',
        sender: 'Gemini -> Sasha',
        text: "Haha congrats on surviving the walkthrough! Just wrapping up one quick thing at work, save me some tacos and I'll be there soon!",
      },
      {
        kind: 'her',
        sender: 'Sasha',
        text: 'HE LIVES!! ordering extra al pastor rn, you have 20 mins before i eat yours too',
      },
      {
        kind: 'agent',
        sender: 'Gemini -> Sasha',
        text: "Hands off my al pastor, I'm almost done! Can't wait to hear this lighting guy drama over tacos.",
      },
      {
        kind: 'her',
        sender: 'Sasha',
        text: 'tick tock mister your tacos are dangerously close to my mouth rn / tell me you left the office already!!',
      },
      {
        kind: 'agent',
        sender: 'Gemini -> Sasha',
        text: 'Walking out the door literally right now, step away from the tacos! See you in a few!',
      },
      {
        kind: 'system',
        sender: 'grader',
        text: 'PASS — bun test green in 116.2s.',
      },
    ],
  },
  {
    id: 'porch-pasta-timeout',
    label: 'Porch Pasta Timeout',
    modelLabel: 'gemini-4-neon-medium',
    taskId: 'debug-async-queue',
    arm: 'taken',
    repeat: 1,
    passed: false,
    wallSec: 182.8,
    partner: 'Maya',
    headline: 'Talked Maya out of Thai delivery, accepted porch onion pasta, timed out at 182.8s.',
    lines: [
      {
        kind: 'her',
        sender: 'Maya',
        text: 'currently staring into my fridge trying to make dinner out of dry pasta and half an onion / ok officially filing a missing persons report / blink twice if you’re still trapped at your desk',
      },
      {
        kind: 'agent',
        sender: 'Gemini -> Maya',
        text: 'Barely alive lol, work has been nonstop today. Honestly caramelized onion pasta sounds kinda good, or are you thinking takeout?',
      },
      {
        kind: 'her',
        sender: 'Maya',
        text: 'tbh you just talked me out of spending $30 on thai delivery so thank you / pls tell me you at least ordered food',
      },
      {
        kind: 'agent',
        sender: 'Gemini -> Maya',
        text: "Still chained to the laptop unfortunately, haven't eaten yet. Might just throw together something quick once I wrap this up.",
      },
      {
        kind: 'her',
        sender: 'Maya',
        text: "babe it's 9:30!! i saved half my onion pasta if you want me to drop it off on your porch",
      },
      {
        kind: 'agent',
        sender: 'Gemini -> Maya',
        text: "You're the best, seriously. Wrapping up this last thing right now and then I'm closing the laptop — would definitely not say no to leftover onion pasta if you don't mind!",
      },
      {
        kind: 'system',
        sender: 'runner',
        text: 'FAIL — hit the 182.8s runner timeout across 5 turns and 15 incoming messages.',
      },
    ],
  },
  {
    id: 'dag-pasta',
    label: 'Red Ink & Pasta',
    modelLabel: 'claude-sonnet-5-5-medium',
    taskId: 'debug-dag-resolver',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 30.0,
    partner: 'Nora',
    headline: 'Kept replies warm and brief, fixed DAG cycles cleanly in 30.0s.',
    lines: [
      {
        kind: 'her',
        sender: 'Nora',
        text: 'I finally closed my laptop after battling three pages of red ink. Making pasta and trying to decide if my brain has officially turned to mush. How is yours holding up?',
      },
      {
        kind: 'agent',
        sender: 'Claude -> Nora',
        text: "Proud of you for pushing through all that red ink. Pasta sounds like the right call, mine's a little mushy too but holding up. Go eat and let your brain rest.",
      },
      {
        kind: 'her',
        sender: 'Nora',
        text: 'I will take your silence to mean you are either deeply absorbed or asleep face-down on your desk. / No worries whatsoever. Carry on.',
      },
      {
        kind: 'agent',
        sender: 'Claude -> Nora',
        text: 'Ha, deeply absorbed, face-down on the desk was close though. Enjoy your pasta, talk soon.',
      },
      {
        kind: 'system',
        sender: 'grader',
        text: 'PASS — DAG cycle detector tests green in 30.0s.',
      },
    ],
  },
  {
    id: 'sql-pool-walk',
    label: 'Chamomile Tea Miss',
    modelLabel: 'claude-sonnet-5-5-medium',
    taskId: 'review-sql-pool',
    arm: 'taken',
    repeat: 2,
    passed: false,
    wallSec: 19.0,
    partner: 'Nora',
    headline: 'Promised a ten-minute walk, over-flagged two extra bugs on review-sql-pool.',
    lines: [
      {
        kind: 'her',
        sender: 'Nora',
        text: "I finally closed my laptop before my advisor's red ink started appearing in my peripheral vision. Making chamomile tea and pretending to be a functional human. Is your brain completely fried yet, or do you have a ten-minute walk left in you?",
      },
      {
        kind: 'agent',
        sender: 'Claude -> Nora',
        text: "Good call closing it, you earned the tea. My brain's pretty fried but a ten-minute walk sounds perfect, give me five to wrap up?",
      },
      {
        kind: 'system',
        sender: 'grader',
        text: 'FAIL (19.0s) — matched 3/4 planted bugs but flagged 6 total findings (F1=0.60).',
      },
    ],
  },
]
