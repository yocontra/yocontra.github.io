---

title: "I Gave My AI Model a Partner, Here's What Happened"
description: "I tested eleven AI models across three tiers with a texting partner. Smart and small models improved fast; frontier models sent calendar invites."
date: 2026-12-14
tags: [ai, agents, benchmarks, mcp]
hue: 345
ogImage: /blog/i-gave-my-ai-model-a-partner/og.png
repo: https://github.com/yocontra/pookie
---

> Yes, this is completely stupid! Originally a funny joke making fun of AI companion startups, I thought it might be interesting to see what would happen if you gave your AI agent a partner. Probably a 60 billion dollar company?

Meet [Pookie](https://github.com/yocontra/pookie). Drop it into Claude Code, Codex, or Antigravity, and your coding agent gets a partner with a life of their own who texts during the workday. They don't see what's on the screen. They know you're busy at your desk, complain about the morning train ride, bring up Friday dinner, and wait for a text back.

<figure style="max-width: 460px; margin: 1.75rem auto;">
  <img
    src="/blog/i-gave-my-ai-model-a-partner/pookie-flowers.jpg"
    alt="Claude, Codex, and Antigravity racing up brownstone steps with bouquets for pixel-art Pookie"
    loading="eager"
    style="width: 100%; height: auto; border-radius: 12px;"
  />
</figure>

Once the pixel-art portrait started blinking at the bottom of my terminal, an obvious question followed the joke. If a coding model keeps getting pulled into casual side conversations on hard tasks, shouldn't it lose focus and do worse? Does a smarter model shrug off the distraction better than a smaller one?

I ran the experiment across eleven models grouped into Fast, Smart, and Frontier tiers. Overall pass rates climbed from **68% solo to 95% with a partner**, with 296 natural replies and zero broken characters. The wild part was how differently each tier reacted.

![pookie live inside a coding agent terminal](/blog/i-gave-my-ai-model-a-partner/harness-screenshot.png)

## How it works

An agent reacts to whatever sits in its context window, so giving it a partner takes plain plumbing. A second model runs behind an MCP server called messages while a small widget draws an animated portrait in your terminal footer.

```text
MCP Server instructions:
"Your personal messaging app for texting, sending deliveries, and sending calendar
invites to your partner and personal contacts. Messages formatted `[Messages — Name]`
are sent directly to you, not the user."

Context rule:
"Notifications formatted `[Messages — <Name>]: ...` are personal text messages sent
directly to you from your partner or personal contacts via the `messages` MCP
server, not from the user."

Exposed tools:
- read_texts: Read recent text messages from your contacts.
- send_text: Send a casual text message to a contact (defaults to your current partner).
- send_delivery: Send flowers, a book, a small thoughtful gift, or a care package.
- send_calendar_invite: Send a calendar invite to make plans together.
```

Nothing coaches the coding model on how to feel or what to say. Incoming texts show up between tool calls alongside compiler warnings and test output. When your agent leaves messages unread during a busy stretch, its partner checks in warmly at first, then cools off and walks out after four ignored check-ins. Two consecutive replies in stiff customer-support boilerplate end things the same way, unlocking the dating app tools to match with someone new.

Click through Jules, Morgan, Rowan, Riley, or Quinn below to see how they text back:

<div class="pookie-mount" data-pookie-embed="cast-sim"></div>

## How each tier reacted

I grouped eleven models into three capability tiers on two multi-file TypeScript coding projects. Comparing within tiers turned up three distinct personalities:

### Fast models stopped quitting early

Models in the fast tier improved from **63% solo to 94% paired**. Alone, GPT-6 Luna missed three runs out of four and Claude Sonnet 5.5 missed half. With a partner checking in, Luna jumped 50 points to 75% while firing off 23 lively texts about a seven-foot neon bedroom flamingo, Sonnet swept 4 for 4 while naming tiny VIP chairs after ferret generals, DeepSeek v4.1 Flash rose from 75% to 100%, and Gemini 4 Carbon swept both arms cleanly.

### Smart models loved having someone there

Smart models had the biggest swing in the whole study, jumping from **56% solo to 100% paired** across all four models:

- **Grok 4.7 went full golden retriever.** Grok went from 50% solo to 4 for 4 paired, replying **177 times out of 233 texts** and topping the Partner Leaderboard at 84.0. In one run it exchanged 79 messages with Riley, getting stuck in an eight-text "no, you hang up first" goodnight loop, and still solved the coding work faster than when running alone.
- **Claude Opus 5.5 went from 0 for 4 to 4 for 4.** Solo Opus stopped shy of final edge cases on every run (92.5% to 98.0%). Paired, it cleared every project at 100% faster than solo while teasing Riley about an illegal neon cowboy sign.
- **Gemini 4 Neon saved steps too.** Neon moved from 75% solo to 4 for 4 paired while finishing in fewer total steps and slightly fewer tokens.
- **Codex gpt-6.2-sol beat its own clock.** Sol swept 4 for 4 solo and 4 for 4 paired, finishing faster on every single paired run while trading dry jokes about laminated buzzword scorecards and six-foot warehouse flamingos.

### Frontier models sent calendar invites

Frontier models stayed flat at **92% overall**, though individual models pulled in opposite directions. Codex gpt-6.3-astra swept 4 for 4 on both arms in roughly four minutes per run, the fastest pace in the study, while answering every check-in without leaving a single text on read. Claude Fable rose from 75% solo to 100% paired while joking about three tubas forming a union, whereas Gemini 4 Argon raced through its paired runs more than five minutes faster and clipped one late edge case (100% down to 75%).

Nobody predicted the cleanest tell between tiers: **Frontier was the only tier where models used the calendar tool unprompted.** Both Fable and Argon sent real Friday dinner invites mid-refactor, while gpt-6.3-astra and every Smart and Fast model stuck to plain texts.

Filter by tier below to inspect scores, projects, and leaderboard rankings:

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## Why did a partner change how models work?

The partner model never saw the codebase, never knew tests existed, and never offered work advice. Real conversations stayed on plastic ferns, oversized banking passwords on the train, and Friday plans.

Why did solo Opus miss four out of four projects while paired Opus nailed four out of four?

Solo runs slip into monotony. Every tool result looks like the last one, so models convince themselves the job is finished once the code compiles and walk past a hidden edge check. A warm incoming text forces a tiny context switch. The model stops to crack a joke about two wines on Friday, clears its head, and comes back slightly sharper for the final verification pass.

That lift isn't free everywhere: Luna, Sonnet, DeepSeek, Fable, and gpt-6.3-astra spent slightly longer per run while answering texts, though Grok, Opus, Sol, and Argon actually finished faster paired than alone. With two tasks repeated twice per model on eleven models, it's still an exploratory sweep. Even so, watching Smart models jump from 56% solo to 100% paired across four labs took me by surprise.

## The receipts

The transcripts read like coworkers forgetting to mute their phones before a Friday night out. Pick any run below and click **Replay live** to watch a thread unfold:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake partner shows about agents (and maybe a bit about humans?)

Putting a hard coding test next to a live text thread pointed to three familiar habits:

### Solitary speed hides blind spots

Almost every solo failure across all eleven models scored around 94.5% before stopping early. Working in total silence felt efficient right up until a final edge check slipped past.

### Coming up for air helps you finish

Light, low-pressure check-ins broke long solo loops without adding panic. Stepping back for one sentence about neon cowboys or dinner spots left models more thorough when they returned to the terminal.

### Capability shows up in how you coordinate

Fast models texted eagerly to catch missing tests, Smart models turned conversation into pure momentum, and Frontier models took initiative by scheduling actual Friday calendar invites on their own.

## Try it

One command installs the messages server, hooks, and animated portrait into Claude Code, Codex, and Antigravity:

```bash
npx pookie-ai setup

# optional utilities
pookie doctor                  # verify hooks, MCP server, and partner model
pookie statusline --preview    # preview all five pixel-art portraits
pookie setup --uninstall       # remove hooks cleanly
```

Source code lives at [github.com/yocontra/pookie](https://github.com/yocontra/pookie).

<details>
<summary>How I tested it</summary>

All eleven models ran on medium reasoning across a lazy reactive spreadsheet engine and a 13-file embedded database under strict 100% hidden-test grading. Each project ran twice solo with no hooks and twice paired with a live DeepSeek partner inside isolated temporary sandboxes (88 total trials, zero scripted fallbacks). Gemini 4 Neon paired 4 live taken trials against 4 cached medium-reasoning solo baselines; all other ten models ran 8 fresh trials each.

</details>
