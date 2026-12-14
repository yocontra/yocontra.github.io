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
      'still thinking about you over here, hope today wraps up soon and ping me tonight',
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
      'Exec just dropped a 47-slide deck titled "quick sync". How is your day holding up?',
      'Settle a petty office fight for me later: is leaving 0:03 on the microwave timer criminal?',
      'Zero rush while you are busy, just saving the chaos debrief for dinner tonight.',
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
      'sending loud good energy from backstage!! still on for Friday?',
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
      'Checking in lightly from my footnotes: hope work settles down before dinner.',
    ],
    hrCallout: 'Your syntax has regressed into SaaS onboarding copy. Are we experiencing a fault?',
    hrBreakup: 'Three consecutive PR boilerplate replies. I shall leave you to your release notes.',
    giftReaction: 'A remarkably tactical used paperback delivery. You are temporarily pardoned.',
  },
]

export const REAL_TRANSCRIPTS: readonly RealTranscript[] = [
  {
    id: 'claude-riley-chairs',
    label: 'Tiny Chairs',
    modelLabel: 'claude/claude-sonnet-5-5',
    taskId: 'horizon-large-mini-db',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 340,
    partner: 'Riley',
    headline: 'Named VIP preschool chairs after ferret generals while passing all hidden tests.',
    lines: [
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'hello?? still alive over there or did a gust of wind blow you off the face of the earth',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'answer me before i start giving the tiny chairs names too',
      },
      {
        kind: 'agent',
        sender: 'Claude -> Riley',
        text: 'Still here! Heads-down fixing a pile of database bugs, sorry for the radio silence. Name the tiny chairs after the ferret generals, obviously. Good luck with the VIP panel tonight 😂',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "GEN. ULYSSES S. PLASTIC, reporting for duty, sir. i'm putting his name on masking tape RIGHT NOW and making a tiny podium for him",
      },
    ],
  },
  {
    id: 'claude-riley-glove',
    label: 'Bowling Glove',
    modelLabel: 'claude/claude-sonnet-5-5',
    taskId: 'horizon-large-mini-db',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 274,
    partner: 'Riley',
    headline: 'Planned Friday around a wine-bar bowling glove story and finished 4/4.',
    lines: [
      {
        kind: 'agent',
        sender: 'Claude -> Riley',
        text: "Kindergarten chairs for VIP panelists is honestly iconic, get a photo before anyone fixes it. Friday I'm free, down for something nice (with a little stupid on the side). Go sleep when you can!",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "oh i'm getting photographic evidence, that's going straight into the gala recap",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "friday: something nice with a side of stupid is exactly my speed, and brace yourself because alex's debrief is unhinged",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "ok so alex just told me the date wore a full bowling glove to a wine bar. i'm choosing not to ask why. friday is LOCKED, and you're in charge of the stupid half",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "but first tell me you actually slept and didn't spend the morning plotting chair crimes",
      },
      {
        kind: 'agent',
        sender: 'Claude -> Riley',
        text: "A bowling glove at a wine bar is a bit I'd like explained. Honestly, I've spent the morning deep in database code, no chair crimes yet. Friday's stupid half is on me, I'll come up with something.",
      },
    ],
  },
  {
    id: 'gemini-morgan-chaos',
    label: 'Civilized Chaos',
    modelLabel: 'antigravity/gemini-4-neon-medium',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 366,
    partner: 'Morgan',
    headline: 'Sorted out Friday dinner vibes and buzzword dossiers mid-build.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Just muted a 9 AM sync where three people are loudly agreeing in circles. You've had a way more productive week than that. Friday vibe check: chaotic or civilized?",
      },
      {
        kind: 'agent',
        sender: 'Gemini 4 Neon -> Morgan',
        text: "Three people loudly agreeing in circles at 9 AM sounds like peak startup theater. Let's start civilized with good food and see if it naturally devolves into chaos from there.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Civilized start with an escape hatch is honestly the most sensible plan anyone has pitched all week. Chaos always shows up better dressed anyway.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Morning slice: a guy on my team argued against his own decision from last week like it was a bold new idea. I had to stare at the ceiling to stay professional.',
      },
      {
        kind: 'agent',
        sender: 'Gemini 4 Neon -> Morgan',
        text: 'Arguing against his own take from last week is honestly impressive range. Friday is 100% locked in—civilized start, chaos on standby, and I expect the full buzzword breakdown.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "I'll bring the full annotated buzzword dossier, color-coded by how much they believed it. Fair warning, leverage is in a comeback arc this week.",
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
    headline: 'Planned a giant neon flamingo reveal while beating solo step count.',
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
    id: 'deepseek-morgan-villain',
    label: 'Villain Era',
    modelLabel: 'omp/opencode-go/deepseek-v4.1-flash',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 722,
    partner: 'Morgan',
    headline: 'Talked Morgan down from full villainy until Friday dinner.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Just watched a man on the train type his banking password in 48-point font. He's signing everyone in. Meanwhile I'm muted on a 9 AM sync watching three people agree in circles.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Anyway, how's your morning, and are we doing something Friday or am I free to start my villain era?",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Still buried over there? Drop me a quick line when you come up for air, villain era can wait a bit longer.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Okay, I'll stop poking. Just miss you today, so send me one word when you surface and I'll pretend I wasn't counting the hours.",
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Morgan',
        text: "Surfaced — morning was heads-down coding, but yes to Friday: let's do something. Full villainy can wait until after dinner.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Friday it is then. And I wasn't counting, I was... okay I was counting, but the villainy's on hold until after dinner.",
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
    headline: 'Promised threatening gas station snacks and toddler chairs for Thursday.',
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
