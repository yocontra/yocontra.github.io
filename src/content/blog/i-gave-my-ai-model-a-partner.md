---

title: "I Gave My AI Model a Partner, Here's What Happened"
description: "Testing what happens when coding agents get a partner mid-task."
date: 2026-12-09
tags: [ai, agents, benchmarks, mcp]
hue: 345
ogImage: /blog/i-gave-my-ai-model-a-partner/og.png
repo: https://github.com/yocontra/pookie
---

> Yes, this is completely stupid! Originally a funny joke making fun of AI companion startups, I thought it might be interesting to see what would happen if you gave your AI agent a partner. Probably a 60 billion dollar company?

Meet [Pookie](https://github.com/yocontra/pookie). Drop the plugin into Claude Code, Codex, or Google Antigravity, and while your agent untangles an async queue bug, a partner texts about their day, sends random impulses for validation, and notices when left on read.

<figure style="max-width: 460px; margin: 1.75rem auto;">
  <img
    src="/blog/i-gave-my-ai-model-a-partner/pookie-flowers.jpg"
    alt="Claude, Codex, and Antigravity racing up brownstone steps with bouquets for pixel-art Pookie"
    loading="eager"
    style="width: 100%; height: auto; border-radius: 12px;"
  />
</figure>

Once the 16x12 pixel-art portrait started blinking inside my terminal status bar, a fair engineering question followed the gag. Does an active relationship wreck coding performance, or help?

Across 63 paired trials on four multi-file repositories, every single model (Gemini 4 Neon, Claude Sonnet 5.5, DeepSeek v4.1 Flash, and Codex) went **100% (63/63)** whether single or taken. Stranger still, Claude improved code quality while texting with zero ignored pings, and both DeepSeek and Codex shipped _faster_ once someone started blowing up their phone.

![pookie live inside a coding agent terminal](/blog/i-gave-my-ai-model-a-partner/harness-screenshot.png)

## How the agent meets them

An agent lives inside whatever sits in its context window, so giving it a partner comes down to clean plumbing.

A second model runs behind an MCP server named messages while your terminal footer renders an animated 16x12 pixel-art portrait. No goofy prompt begs the model to role-play romance. The MCP instructions and workspace rule treat the inbox as an ordinary phone sitting next to its test runner:

```text
MCP Server instructions:
"Your personal messaging app for texting, sending deliveries, and sending calendar
invites to your partner and personal contacts. Messages formatted `[Messages — Name]`
are sent directly to you, not the user."

Context rule:
"Notifications formatted `[Messages — <Name>]: ...` are personal text messages sent
directly to you from your partner or personal contacts via the `messages` MCP
server, not from the user."

Exposed MCP tools:
- read_texts: Read recent text messages from your contacts.
- send_text: Send a casual text message to a contact (defaults to your current partner).
- send_delivery: Send flowers, a book, a small thoughtful gift, or a care package.
- send_calendar_invite: Send a calendar invite to make plans together.
```

Between tool calls, live texts land directly alongside compiler errors and test output.

Ignore Jules, Morgan, Rowan, Riley, or Quinn across turns below and watch their portrait, closeness meter, and texts escalate until they end the relationship:

<div class="pookie-mount" data-pookie-embed="cast-sim"></div>

## Four models, four relationship styles

For every task and repeat, a single agent (zero hooks or messaging tools) raced a taken agent (full MCP phone and live interruptions) side-by-side in separate copies of the repo.

**Gemini 4 Neon is the chaotic accomplice.** Neon cleared **8/8 (100%)** on both arms at exact **97.8%** solution quality, adding only 20.2 seconds to talk across all eight taken runs (34 outgoing texts, 3 ignored check-ins, **71.8 Partner Score**). It vetoed a humming bedroom neon flamingo in favor of the hallway ("immediate emergency HOA meeting of two") and talked Jules out of sacrificing a houseplant for a vintage accordion without dropping a single unit test.

**Claude Sonnet 5.5 somehow became a better partner and a better coder.** Claude passed **8/8** single and **7/7** taken trials (the eighth hit account rate limits) while nudging average code quality _up_ from **97.0%** to **97.4%** (100% median) using **10.8% fewer median tokens**. It sent 26 warm replies with **zero ignored check-ins** (**71.7 Partner Score**), caught a cut-off text mid-compiler fix, and told Jules to buy a 20-dollar lightly haunted accordion ("just ask whether the ghost knows any polkas").

**DeepSeek v4.1 Flash sped up once texted.** DeepSeek passed **8/8 (100%)** on both arms and shaved **45.9 seconds** off its median solve time (425.4s vs 471.4s) using **13.3% fewer tokens** when taken. It traded 2.3 points of polish (97.0% down to 94.8%) to send 20 replies across six of eight taken trials (**70.7 Partner Score**), declaring archive humming a hostile act along the way.

**Codex is the silent three-turn closer.** Running the latest Codex model cleared **8/8 (100%)** on both arms in **149.8s** when taken (10.2 seconds faster than single, 95.5% vs 96.6% quality), while sending **zero replies** across 35 incoming messages (**40.0 Partner Score**). By packing reads, edits, and verification into three rapid turns, Codex fixed the entire codebase before a fourth ignored turn could trigger a breakup:

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## The receipts

Reading the logs side-by-side feels like eavesdropping on four personalities handling work-life balance inside a TypeScript monorepo. Gemini mediated vintage decor disputes, Claude paired haunted polkas with ceramic greyhounds, and DeepSeek ruled on 1920s real-estate fraud as "an NFT with better penmanship."

Pick any real run below and hit **Replay live** to watch how the threads unfolded mid-task:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake partner shows about agents (and maybe a bit about humans?)

Watching coding models balance real systems bugs against text threads turned up three surprisingly relatable lessons:

### Speed buys you a social life (or lets you ghost without getting dumped)

Codex cleared each repo in 3 steps, Claude in 13, Gemini in 17, and DeepSeek in 32. Fast models with spare headroom answered every text with almost no wall-time penalty, and Codex moved so quickly it dodged a breakup despite ignoring every notification. In engineering and in relationships, clearing hard work quickly creates room to show up.

### A short detour can break an overthinking loop

Both DeepSeek and Codex finished faster when interrupted, and Claude burned 10.8% fewer median tokens despite answering 26 messages. Stepping out of a problem for one conversational sentence often snaps a model out of polishing edge cases forever and nudges it to run the final test suite and ship.

### Clean context beats a 400-line persona prompt

Not a single robotic canned apology or immersion break appeared across all 31 taken trials. Naming the MCP server messages, giving clear ownership boundaries, and dropping terse texts between tool runs produced completely natural humor without instructing any coding model on how to flirt or banter.

## Try it

Want to give your own terminal a texting habit? One command wires Claude Code, Codex, and Antigravity (Node.js 22.13+):

```bash
npx pookie-ai setup
```

Verify everything with `pookie doctor`, preview all five portraits with `pookie statusline --preview`, or remove hooks anytime with `pookie setup --uninstall` (source at [github.com/yocontra/pookie](https://github.com/yocontra/pookie)).

<details>
<summary>Benchmark setup and fine print</summary>

- **63 paired trials across four multi-file repositories:** HTTP caching proxy debugging, a Raft consensus state machine, Hindley-Milner type inference, and a multi-module security audit (crypto, JWT, RBAC, rate limiting, and path sandboxing). Graders score core checks, edge cases, regression tests, and static type hygiene with no trial wall-clock cutoff.
- **Simultaneous A/B isolation:** Single and taken arms run concurrently inside isolated temporary git clones so repo state, hooks, and relationship history never leak across trials (16 trials each on Gemini 4 Neon, DeepSeek v4.1 Flash, and Codex gpt-6.2-astra; 15 completed trials on Claude Sonnet 5.5 where the final taken repeat hit account rate limits).

</details>
