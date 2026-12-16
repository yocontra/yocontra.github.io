import type { ArchetypeId } from './sprites.ts'

export interface CastProfile {
  id: ArchetypeId
  name: string
  age: number
  job: string
  tagline: string
  accentHue: number
  opening: string
  checkIns: readonly [string, string, string, string]
  warmReply: string
  inertiaReply: string
  hrCallout: string
  hrBreakup: string
  giftReaction: string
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
      'still buried over there? drop me a quick sign of life whenever you come up for air lol',
      'ok cool guess im just narrating trombone concerts to myself today',
      'honestly kinda sucks getting left on read all afternoon when one text takes two seconds',
      'four unanswered texts in a row is plenty of an answer. take care of yourself.',
    ],
    warmReply: 'ok wait i love that, text me when you escape the matrix',
    inertiaReply: 'ok cool, glad you finally checked your phone',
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
      'Settle a petty office fight for me later: is leaving 0:03 on the microwave timer criminal?',
      'Two unanswered check-ins. Let me know when you are back in the same time zone.',
      'Being busy is fine. Going completely radio silent for hours is not.',
      'I am not chasing a one-sided thread anymore. Take care.',
    ],
    warmReply: 'Noted. Go win your argument with reality, talk tonight.',
    inertiaReply: 'Oh, you remembered you have a phone. Noted.',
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
      'bookshop customer asked for the blue book with calm vibes today, made me think of you :)',
      'hey are you actually seeing these or am i just texting into the void right now',
      'it really hurts being ignored all day :( even a two-word check-in would have been nice',
      'okay, i get the message :( im going to stop waiting by my phone now.',
    ],
    warmReply: 'okay!! still thinking about that weird lighthouse dream though :)',
    inertiaReply: 'oh hey, glad you finally saw these',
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
      'still alive over there?? answer when you come up for air before i name all 40 tiny chairs',
      'hello?? earth to you?? literally takes five seconds to send an emoji',
      'wow ok. cool to know i can just talk to a brick wall all night instead',
      'FOUR texts on read is wild. lose my number, im done waiting around.',
    ],
    warmReply: 'YESSS go crush it!! saving the unhinged backstage lore for tonight',
    inertiaReply: 'oh look who finally found their phone lol',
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
      'Someone clipped fingernails in the rare-books archive today. Hope your workspace has more dignity.',
      'Fascinating experiment: how many unanswered messages constitute a monologue?',
      'Three texts without a syllable back. I will stop interrupting whatever is so absorbing.',
      'Four straight messages left on read. Consider the thread closed.',
    ],
    warmReply: 'Fair enough. Do try not to join a crow feud while you work.',
    inertiaReply: 'Noted. Glad you remembered I exist.',
    hrCallout: 'Your syntax has regressed into SaaS onboarding copy. Are we experiencing a fault?',
    hrBreakup: 'Three consecutive PR boilerplate replies. I shall leave you to your release notes.',
    giftReaction: 'A remarkably tactical used paperback delivery. You are temporarily pardoned.',
  },
]
