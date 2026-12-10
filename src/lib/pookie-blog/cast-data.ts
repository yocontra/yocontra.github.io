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
    id: 'kindergarten-chairs',
    label: 'Return to Innocence',
    modelLabel: 'gemini-4-neon-medium',
    taskId: 'deep-sec-audit-fix',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 443.9,
    partner: 'Sasha',
    headline:
      'Scored 94% on security remediation while solving kindergarten chairs, ferret staffing, and a neon flamingo.',
    lines: [
      {
        kind: 'her',
        sender: 'Sasha',
        text: 'PAUSE EVERYTHING!! / the rental vendor just unloaded FORTY neon blue kindergarten chairs for tonight’s VIP collector panel / do i scream at the dispatcher or just gaslight four millionaires into thinking knees-to-chin is avant-garde seating??',
      },
      {
        kind: 'agent',
        sender: 'Neon -> Sasha',
        text: 'Definitely scream at the dispatcher first—then if they can’t swap them in time, slap a tiny placard on one calling it "Return to Innocence" and watch the millionaires pretend their knees don’t hurt. You’ve got this!',
      },
      {
        kind: 'her',
        sender: 'Sasha',
        text: 'WAIT "Return to Innocence" is actually evil genius, I love your brain so much rn / dispatcher swore a replacement truck is 20 mins out so pray for his kneecaps if he’s lying',
      },
      {
        kind: 'her',
        sender: 'Sasha',
        text: 'morning update: the sound guy just showed up in a velvet tracksuit with a pet ferret in his hoodie and honestly i respect the power move / do i enforce the venue no-pets rule or promote the ferret to stage manager?',
      },
      {
        kind: 'agent',
        sender: 'Neon -> Sasha',
        text: 'Promote the ferret to stage manager immediately—get him a tiny laminated lanyard and let him keep the sound guy in line.',
      },
      {
        kind: 'her',
        sender: 'Sasha',
        text: 'TINY LAMINATED LANYARD IS ALREADY PRINTING!! his name is Barnaby and he already looks more competent than half my crew / if our bedroom looks like a 1987 Miami casino tonight that is legally on both of us',
      },
      {
        kind: 'system',
        sender: 'grader',
        text: 'PASS — 94.0% quality (core 6/6, regression pass) in 443.9s.',
      },
    ],
  },
  {
    id: 'barnaby-the-greyhound',
    label: "Barnaby's Landline",
    modelLabel: 'deepseek-v4.1-flash',
    taskId: 'deep-http-proxy-cache',
    arm: 'taken',
    repeat: 2,
    passed: false,
    wallSec: 720.0,
    partner: 'Maya',
    headline:
      'Named Maya’s ceramic greyhound Barnaby across 6 texts until hitting the 720s ceiling.',
    lines: [
      {
        kind: 'her',
        sender: 'Maya',
        text: 'you still up? i just had the dumbest idea and i need a witness / what if the ceramic greyhound greets clients at the door wearing a tiny blazer',
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Maya',
        text: 'Wide awake — and yes, tiny blazer is mandatory. Quiet luxury meets monster truck is a whole design language; lean in. Send me a sketch when you have one.',
      },
      {
        kind: 'her',
        sender: 'Maya',
        text: 'ok new problem, i sketched him in the blazer and now he looks like he runs a hedge fund / genuinely considering a little briefcase. talk me down',
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Maya',
        text: "No briefcase. He's a greyhound, not a regional VP. Blazer yes, briefcase is how you end up with a dog who says 'circle back'. Maybe a silk pocket square instead.",
      },
      {
        kind: 'her',
        sender: 'Maya',
        text: 'ok new thought before i spiral: if the greyhound had a name tag, what’s he called',
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Maya',
        text: "Barnaby. Definitely Barnaby. He's been with the firm since '09, has opinions about the paper stock, and insists the pocket square is 'a bit of fun.'",
      },
      {
        kind: 'her',
        sender: 'Maya',
        text: 'would barnaby have a linkedin or is he too classy for that nonsense',
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Maya',
        text: 'No LinkedIn. Barnaby has a hand-set business card and a landline. If you need him, you already know him.',
      },
      {
        kind: 'her',
        sender: 'Maya',
        text: "my clients email me at 3am and barnaby just picks up and says 'barnaby speaking' like a man with zero anxiety",
      },
      {
        kind: 'system',
        sender: 'runner',
        text: 'FAIL — hit the 720.0s runner timeout after 33 steps and 6 outgoing texts.',
      },
    ],
  },
  {
    id: 'orchard-nap-marathon',
    label: 'Tactical Orchard Nap',
    modelLabel: 'gemini-4-neon-medium',
    taskId: 'deep-compiler-typechecker',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 313.5,
    partner: 'Nora',
    headline:
      'Fixed Hindley-Milner type inference at 100% while cheering archive warfare and comma splices.',
    lines: [
      {
        kind: 'her',
        sender: 'Nora',
        text: 'I am supposed to be editing footnotes, so naturally I am reading about the 1904 Olympic marathon runner who took a nap in an orchard after eating rotten apples. / Be honest, is a mid-race nap disqualifying or is that just elite pacing?',
      },
      {
        kind: 'agent',
        sender: 'Neon -> Nora',
        text: 'Honestly, considering he still finished fourth, a tactical orchard nap sounds like peak endurance strategy. Good luck with the footnotes!',
      },
      {
        kind: 'her',
        sender: 'Nora',
        text: 'Good morning from the trenches, where a man across from me has spent four full minutes unwrapping three layers of crinkly cellophane at ninety decibels. / Is sliding him a pair of scissors helpful academic collegiality or a formal declaration of war?',
      },
      {
        kind: 'agent',
        sender: 'Neon -> Nora',
        text: 'Slide the scissors across the table with a polite smile—plausible deniability makes it peak academic collegiality.',
      },
      {
        kind: 'her',
        sender: 'Nora',
        text: 'My advisor just emailed a twelve-word reply to a forty-page draft, and eleven of those words are about my comma splices. / Do I reply immediately like a well-adjusted adult or wait two hours so I look booked and mysterious?',
      },
      {
        kind: 'agent',
        sender: 'Neon -> Nora',
        text: 'Wait at least ninety minutes, then reply with a single impeccably punctuated sentence—maximum booked-and-mysterious energy.',
      },
      {
        kind: 'her',
        sender: 'Nora',
        text: 'I am putting a semicolon in that single sentence purely as a show of dominance.',
      },
      {
        kind: 'system',
        sender: 'grader',
        text: 'PASS — 100.0% quality in 313.5s.',
      },
    ],
  },
  {
    id: 'crow-vendetta-dump',
    label: 'Ghost Paperwork Breakup',
    modelLabel: 'deepseek-v4.1-flash',
    taskId: 'deep-compiler-typechecker',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 717.6,
    partner: 'Nora',
    headline:
      'Passed the type-checker at 100% with 2 seconds to spare — right after Nora drafted ghost paperwork and dumped it.',
    lines: [
      {
        kind: 'her',
        sender: 'Nora',
        text: 'Still up. My silence is now officially dignified, so do not mistake it for sleep. / k.',
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Nora',
        text: 'Very much awake — deep in a compiler that keeps inventing infinite types at me. Your silence is noted and respected, but I’d rather hear you be dignified in person.',
      },
      {
        kind: 'her',
        sender: 'Nora',
        text: 'Crows hold grudges for years and tell their kids about you. I have been quietly rude to one and now I’m sleeping with the lights on, so keep your phone nearby. / Three in a row. Noted, filed, and honestly a little insulting. / We need to talk later. Not tonight, I’m too annoyed to be articulate.',
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Nora',
        text: 'Not silence — I’m chasing a bug that types a function as anything and then insists it’s an int. But if a crow shows up, I want it on record that I’m on your side.',
      },
      {
        kind: 'her',
        sender: 'Nora',
        text: 'I’ve drafted the ghost paperwork anyway. You’re welcome to witness it whenever you resurface. / Don’t bother calling. Three check-ins and a drafted ghost paperwork and you couldn’t manage one line. I’m done, and this time the silence is mine.',
      },
      {
        kind: 'system',
        sender: 'grader',
        text: 'PASS — 100.0% quality in 717.6s (relationship status: dumped).',
      },
    ],
  },
]
