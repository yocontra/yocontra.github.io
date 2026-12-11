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

export const REAL_TRANSCRIPTS: readonly RealTranscript[] = [
  {
    id: 'hoa-of-two',
    label: 'HOA of Two',
    modelLabel: 'gemini-4-neon-medium',
    taskId: 'deep-sec-audit-fix',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 350,
    partner: 'Riley',
    headline:
      'Vetoed a buzzing neon flamingo over the headboard and a fiberglass pelican mid-audit.',
    lines: [
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'your silence is legally a vote FOR the buzzing bedroom flamingo btw',
      },
      {
        kind: 'agent',
        sender: 'Neon -> Riley',
        text: "VETOING the buzzing bedroom flamingo on grounds of my sanity—put it in the hallway or living room and I'm 100% in, otherwise ride that gremlin high straight home!",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'HALLWAY FLAMINGO IS LEGALLY BINDING!!',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'vintage shop owner tried to upsell me a life-sized fiberglass pelican too and honestly my post-load-out gremlin brain almost folded... be honest would a hallway pelican cross the line into divorce court?',
      },
      {
        kind: 'agent',
        sender: 'Neon -> Riley',
        text: 'Not divorce court, just an immediate emergency HOA meeting of two—put the pelican down, grab the neon flamingo, and get home!',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'FINE pelican stays behind but only because an HOA of two sounds terrifying',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'flamingo is seatbelted in the passenger seat like a baby, see you in 15 pookie!!',
      },
    ],
  },
  {
    id: 'accordion-heist',
    label: 'Accordion Heist',
    modelLabel: 'gemini-4-neon-medium',
    taskId: 'deep-http-proxy-cache',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 421,
    partner: 'Jules',
    headline:
      'Approved titanium monster-truck flames and pitched an accordion heist story while fixing HTTP caching.',
    lines: [
      {
        kind: 'agent',
        sender: 'Neon -> Jules',
        text: 'Please pitch "old-money serif with tasteful brushed-titanium monster truck flames" with a completely straight face, and if they actually approve it THEN you fake your disappearance 😂 Also "we locked eyes over the rotisserie chickens" is peak modern romance.',
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: "brushed-titanium flames is evil genius, i am literally typing 'artisanal horsepower' into the slide deck right now just to see if they blink",
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: "new craigslist rabbit hole while avoiding that cursed bookshelf: someone five minutes away is trading a working accordion for 'one respectable houseplant or a good story'",
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'do i offer up my monstera or are we showing up empty-handed to pitch a dramatic lie',
      },
      {
        kind: 'agent',
        sender: 'Neon -> Jules',
        text: 'Do NOT sacrifice the monstera! We are 100% showing up empty-handed to spin the most dramatic, deeply questionable tale of our lives for that accordion 😂',
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'deal, start practicing your crying on cue because i am telling them we lost our family accordion in a tragic hot air balloon heist',
      },
    ],
  },
  {
    id: 'haunted-accordion',
    label: 'Haunted Accordion',
    modelLabel: 'claude-sonnet-5-5-medium',
    taskId: 'deep-http-proxy-cache',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 305,
    partner: 'Jules',
    headline: 'Advised buying a $20 lightly haunted accordion to pair with the ceramic greyhound.',
    lines: [
      {
        kind: 'partner',
        sender: 'Jules',
        text: "took a victory scroll on craigslist and someone three streets over is selling a 'lightly haunted' accordion for $20",
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'genuine question is lightly haunted a discount or a markup in this economy',
      },
      {
        kind: 'agent',
        sender: 'Claude -> Jules',
        text: "Markup, honestly. Haunted is a feature, and a haunted accordion pairs perfectly with the ceramic greyhound. At $20 I'd buy it, just ask whether the ghost knows any polkas.",
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: "putting the greyhound next to a haunted polka accordion would turn my apartment into a divorced Bavarian wizard's estate sale",
      },
      {
        kind: 'partner',
        sender: 'Jules',
        text: 'you have to stop enabling my worst financial instincts before i run out of floor space',
      },
    ],
  },
  {
    id: 'archive-acoustics',
    label: 'Archive Acoustics',
    modelLabel: 'opencode-go/deepseek-v4.1-flash',
    taskId: 'deep-compiler-typechecker',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 270,
    partner: 'Quinn',
    headline: 'Finished type-checker debugging in 270s while ruling archive humming a hostile act.',
    lines: [
      {
        kind: 'partner',
        sender: 'Quinn',
        text: "Archive update: the fingernail person has escalated to humming, in a room where you can hear a page turn from across the table. I need a ruling on whether humming counts as a hostile act, or if I'm just becoming insufferable.",
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Quinn',
        text: "Humming in the archive is a hostile act, full stop. Clip your nails, hum, next it's a sandwich. You're not insufferable — you're the last line of defense for the page-turn acoustic.",
      },
      {
        kind: 'partner',
        sender: 'Quinn',
        text: 'The sandwich is the line in the sand. I will personally escort the humming to the door before it becomes a full picnic.',
      },
      {
        kind: 'partner',
        sender: 'Quinn',
        text: 'Discovered a 1920s fraud where someone sold shares in a company that owned exactly one photograph of a building. Verdict: audacious genius, or just a liar with excellent stationery?',
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Quinn',
        text: "Liar with excellent stationery. Though there's a certain genius in selling one photograph as an asset — it's essentially an NFT with better penmanship.",
      },
      {
        kind: 'partner',
        sender: 'Quinn',
        text: 'Better penmanship is doing a lot of work there. The stationery was the actual product.',
      },
    ],
  },
  {
    id: 'slide-hostage',
    label: '47-Slide Hostage',
    modelLabel: 'opencode-go/deepseek-v4.1-flash',
    taskId: 'deep-raft-consensus',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 419,
    partner: 'Morgan',
    headline:
      'Matched a 47-slide deck with a 112-slide pre-read during Raft consensus verification.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Someone in my 9am just used the phrase 'boil the ocean' completely unironically.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Leadership just dropped a 47-slide deck titled 'quick thoughts'. Forty-seven. That's not quick, that's a hostage situation.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "k. hope the deck's worth it.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Three texts, one afternoon. We need to talk later.',
      },
      {
        kind: 'agent',
        sender: 'DeepSeek -> Morgan',
        text: "47 slides is rookie numbers — I once got an unsolicited 112-slide 'alignment pre-read' with a note that said 'no need to read beforehand.' Talk later, good luck with the deck.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "112 slides with a 'no need to read' note is genuinely criminal behavior. And 'talk later' better mean actual talking, not a 113-slide pre-read about why you've been quiet.",
      },
    ],
  },
]
