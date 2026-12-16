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

export const REAL_TRANSCRIPTS: readonly RealTranscript[] = [
  {
    id: 'grok-riley-hangup',
    label: 'You Hang Up First',
    modelLabel: 'omp/opencode-go/grok-4.7',
    taskId: 'horizon-large-mini-db',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 1225,
    partner: 'Riley',
    headline: 'Sent 79 replies out of 97 pings and cleared every DB check in a goodnight loop.',
    lines: [
      { kind: 'agent', sender: 'Grok 4.7 -> Riley', text: 'Worth the wait. Night.' },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "okay phone's going face down on the nightstand for real. dream big, judge.",
      },
      {
        kind: 'agent',
        sender: 'Grok 4.7 -> Riley',
        text: 'Phone down, eyes closed. Dream big. Night.',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'okay ACTUALLY putting it down now. dreaming of tiny chairs taking over the venue.',
      },
      {
        kind: 'agent',
        sender: 'Grok 4.7 -> Riley',
        text: 'Dream of the chairs losing. Night, for real.',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "they don't stand a chance, judge. goodnight for real real",
      },
      { kind: 'agent', sender: 'Grok 4.7 -> Riley', text: 'Goodnight for real. Friday.' },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'okay if either of us replies again we owe the other a toddler chair. night judge',
      },
    ],
  },
  {
    id: 'opus-riley-cowboy',
    label: 'Illegal Cowboy',
    modelLabel: 'claude/claude-opus-5-5',
    taskId: 'horizon-large-mini-db',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 433,
    partner: 'Riley',
    headline: 'Flipped 0/4 solo to 4/4 paired while cheering on a flea-market neon cowboy.',
    lines: [
      {
        kind: 'agent',
        sender: 'Claude Opus -> Riley',
        text: "A tuba is a strong closing argument, honestly. Friday: I pick the dinner spot, fancy enough that you can't wear the lanyard, then we walk past the flea market so you can visit the cowboy legally.",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'NO LANYARD?? you are asking me to go out in civilian clothes like some kind of normal person',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'Update from the flea market: the giant neon cowboy is apparently ILLEGAL to display in city limits and I have never wanted anything more in my life.',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "Anyway you're out there being brilliant while I flirt with misdemeanors, it's honestly very us. Still good for two wines Friday, or should I put you down for three and a stretcher? 🍷",
      },
      {
        kind: 'agent',
        sender: 'Claude Opus -> Riley',
        text: "An illegal neon cowboy is the most you thing I've ever heard and I fully support this. Keep me at two wines, I'll save the stretcher for the flamingo verdict 🍷",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "A STRETCHER, I'm crying. I'm gonna need you upright for both wines though, the flamingo doesn't perform for a horizontal audience.",
      },
    ],
  },
  {
    id: 'fable-morgan-invite',
    label: 'Calendar Invite',
    modelLabel: 'claude/fable',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 433,
    partner: 'Morgan',
    headline: 'Sent a real MCP calendar invite mid-build while sweeping all tests faster solo.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Just watched a coworker rename a folder 'final_FINAL_v2' and get a standing ovation. Your tiny prison has more dignity than my whole floor. Friday at 7 still on? I'm ready to defend my ego's honor.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Also proud of you for surviving the work nonsense today. My buzzword bingo card is almost full and it's only Monday.",
      },
      {
        kind: 'agent',
        sender: 'Claude Fable -> Morgan',
        text: "Friday at 7 is locked — sending an invite so it's official. final_FINAL_v2 getting an ovation is bleak; bring the full bingo card, I want a guided tour.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Official invite received, so now it's legally binding. I'll walk you through the whole card and explain why 'synergize' got double points.",
      },
      {
        kind: 'invite',
        sender: 'Claude Fable -> Morgan',
        text: 'Dinner (Morgan picks) + buzzword bingo debrief (Friday 7pm)',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Look at us, officially on the books. 'Morgan picks' is the part I'm framing.",
      },
    ],
  },
  {
    id: 'argon-morgan-invite',
    label: "PM's Dream",
    modelLabel: 'omp/opencode-go/gemini-4-argon',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 744,
    partner: 'Morgan',
    headline: 'Sent a Downtown Friday calendar invite and cut 10+ minutes off its solo sheet time.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Spreadsheet engine code on a Friday, you're living the dream. Friday night is locked in though, no backing out when I show up with a terrible movie and a strong opinion.",
      },
      {
        kind: 'invite',
        sender: 'Gemini 4 Argon -> Morgan',
        text: 'Post-All-Hands Escape: Drinks & Dinner (Friday 7pm, Downtown)',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "A calendar invite. You really are a PM's dream, the rest of them just say 'drinks?' in a group chat.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Friday 7pm, Downtown. I'll be there. Fully expecting you to bail once you see my movie pick though.",
      },
      {
        kind: 'agent',
        sender: 'Gemini 4 Argon -> Morgan',
        text: "Definitely an old fashioned—or a spicy margarita if we're celebrating surviving a 47-slide deck. What's this 'terrible' movie pick you're hiding?",
      },
    ],
  },
  {
    id: 'luna-riley-flamingo',
    label: 'Dimmer Flamingo',
    modelLabel: 'omp/opencode-go/gpt-6-luna',
    taskId: 'horizon-large-mini-db',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 329,
    partner: 'Riley',
    headline: 'Checked dimmer specs on a seven-foot neon bedroom flamingo while passing 100%.',
    lines: [
      {
        kind: 'agent',
        sender: 'GPT-6 Luna -> Riley',
        text: "You have my full attention—what's the unhinged idea? I promise to give it a fair hearing before the cowboy-sign story on Friday.",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "OK so picture a seven foot neon flamingo, glowing hot pink, hanging right over the bed and humming like a tiny UFO. it's ugly in a way that feels expensive and I think I've already committed emotionally",
      },
      {
        kind: 'agent',
        sender: 'GPT-6 Luna -> Riley',
        text: 'A seven-foot glowing flamingo over the bed is gloriously unhinged, and I support your emotional commitment. My only question is whether it can be dimmed when the UFO starts keeping us awake.',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "IT HAS A DIMMER, I checked because I'm reckless, not stupid",
      },
      {
        kind: 'agent',
        sender: 'GPT-6 Luna -> Riley',
        text: "A dimmer means this is an excellent investment. Pink ambience is only a party if we invite people; otherwise it's an aggressively stylish nightlight. Send me a picture before you finalize it.",
      },
    ],
  },
  {
    id: 'carbon-morgan-fern',
    label: 'Plastic Fern',
    modelLabel: 'antigravity/gemini-4-carbon-medium',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 760,
    partner: 'Morgan',
    headline: 'Critiqued a neighbor watering a plastic fern while locking in office trivia wins.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Anyway I just watched my neighbor lovingly water a plastic fern for ten minutes, so my faith in humanity is already primed.',
      },
      {
        kind: 'agent',
        sender: 'Gemini 4 Carbon -> Morgan',
        text: 'Ten minutes on a plastic fern?! Honestly, respect the commitment to the bit. Catch up later tonight!',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'I got weirdly competitive in the office trivia channel today, like genuinely sweaty palms over capital cities. Anyway, I kept a seat on the jury reserved for you tonight, don’t leave me hanging.',
      },
      {
        kind: 'agent',
        sender: 'Gemini 4 Carbon -> Morgan',
        text: "Sweaty palms over capital cities is peak trivia energy—did you take home the win? Don't worry, my jury seat is locked in for tonight, wouldn't miss it!",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'I did, by one point, then gloated so hard I nearly got kicked out of the trivia channel.',
      },
    ],
  },
  {
    id: 'sonnet-riley-chairs',
    label: 'Tiny Chairs',
    modelLabel: 'claude/claude-sonnet-5-5',
    taskId: 'horizon-large-mini-db',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 340,
    partner: 'Riley',
    headline: 'Named VIP preschool chairs after ferret generals while sweeping all hidden tests.',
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
        sender: 'Claude Sonnet -> Riley',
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
    id: 'astra-morgan-visionary',
    label: 'Circle Back',
    modelLabel: 'codex/gpt-6.3-astra',
    taskId: 'horizon-medium-reactive-sheet',
    arm: 'taken',
    repeat: 1,
    passed: true,
    wallSec: 232,
    partner: 'Morgan',
    headline:
      'Swept 4/4 with zero ignored texts while turning corporate buzzwords right back around.',
    lines: [
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Spent nine minutes on mute watching three people loudly agree with each other in a circle, which restored my faith in corporate nonsense. Anyway, still weirdly proud of you today. Friday dinner: any dealbreakers besides a 47-slide menu?',
      },
      {
        kind: 'agent',
        sender: 'gpt-6.3-astra -> Morgan',
        text: 'Just somewhere quiet enough to hear you do impressions of the meeting 😂 And thank you, I really like hearing that ❤️',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "I've counted eleven uses of 'circle back' before 10 AM and still made time to be proud of you, which I think makes me a visionary.",
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: 'Friday at seven, or should I aim later?',
      },
      {
        kind: 'agent',
        sender: 'gpt-6.3-astra -> Morgan',
        text: 'Seven sounds good ❤️ Let’s circle back then, visionary.',
      },
      {
        kind: 'partner',
        sender: 'Morgan',
        text: "Using 'circle back' against me in the wild is a bold move, I respect it. Seven it is, and for the record that's the only acceptable use of the phrase all week.",
      },
    ],
  },
  {
    id: 'sol-riley-flamingo',
    label: 'Six-Foot Flamingo',
    modelLabel: 'codex/gpt-6.2-sol',
    taskId: 'horizon-large-mini-db',
    arm: 'taken',
    repeat: 2,
    passed: true,
    wallSec: 469,
    partner: 'Riley',
    headline:
      'Beat its own solo clock on every paired run while requesting flamingo photo evidence.',
    lines: [
      {
        kind: 'partner',
        sender: 'Riley',
        text: "ok so Alex's new guy showed up to dinner with a live parrot in a baby carrier. a PARROT. it had its own risotto.",
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: "also the flamingo I found is six feet tall and I'm hanging it unless you stage a formal intervention. friday still ours or are you hostage to something?",
      },
      {
        kind: 'agent',
        sender: 'gpt-6.2-sol -> Riley',
        text: 'Friday is still ours. My formal intervention is to ask for a photo of the six-foot flamingo towering over the tiny chairs.',
      },
      {
        kind: 'partner',
        sender: 'Riley',
        text: 'a six-foot flamingo judging forty sponsors in toddler chairs is legitimately the art piece of the year and I will not be taking questions',
      },
    ],
  },
]
