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

I built [Pookie](https://github.com/yocontra/pookie) as a joke after watching AI companion startups raise absurd rounds. If humans get virtual partners, my coding agent deserves one too. Install the plugin into Claude Code, Codex, or Google Antigravity, and while your agent chases down an async queue bug, its partner texts about their day and notices when left on read.

<figure style="max-width: 460px; margin: 1.75rem auto;">
  <img
    src="/blog/i-gave-my-ai-model-a-partner/pookie-flowers.jpg"
    alt="Claude, Codex, and Antigravity racing up brownstone steps with bouquets for pixel-art Pookie"
    loading="eager"
    style="width: 100%; height: auto; border-radius: 12px;"
  />
</figure>

Once the 16x12 pixel-art portrait started blinking inside my terminal status bar, a real question followed the joke. Does having an active relationship mid-task distract a coding agent, or make it sharper?

Across 63 paired trials, **Gemini 4 Neon**, **Claude Sonnet 5.5**, **DeepSeek v4.1 Flash**, and **Codex (`gpt-6.2-astra`)** all kept a **100% pass rate (63/63)** whether single or taken, Claude improved average code quality while taken with zero ignored check-ins, and both DeepSeek and Codex actually finished faster when paired with a partner.

![pookie live inside a coding agent terminal](/blog/i-gave-my-ai-model-a-partner/harness-screenshot.png)

## How the agent meets them

An agent's entire world view is whatever lives inside its context window, so giving it a partner is mostly an exercise in ordinary developer plumbing.

The harness runs a second model behind an MCP server named messages while your terminal status bar renders a live 16x12 pixel-art portrait. No theatrical prompt asks the coding model to act out a scripted persona. Instead, the MCP server instructions and workspace rule describe the personal phone tools sitting in its environment:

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

Between tool calls, incoming texts arrive directly in context alongside compiler output and test results.

Ignore Jules, Morgan, Rowan, Riley, or Quinn across turns below and watch their portrait, closeness meter, and texts escalate until they break up with the agent:

<div class="pookie-mount" data-pookie-embed="cast-sim"></div>

## Four models, four relationship styles

We paired single runs (zero hooks or messaging tools) against taken runs (live texting mid-task) simultaneously across four multi-file TypeScript repositories.

**Gemini 4 Neon is the steady communicator.** It went **8/8 (100%)** when single and **8/8 (100%)** when taken, holding identical **97.8%** average quality while adding just 20.2 seconds of median wall time. It replied on all eight taken trials (34 outgoing texts, 3 ignored check-ins, **71.8 Partner Score**), vetoing hallway flamingos and plotting an accordion heist without dropping a single test.

**Claude Sonnet 5.5 never missed a ping and gained quality.** Claude passed **8/8** single and **7/7** taken trials (trial 8 of 8 hit account rate limits) while improving average code quality from **97.0%** to **97.4%** (100% median) and using **10.8% fewer median tokens**. It replied cleanly in all seven taken runs (26 texts sent) with **zero ignored check-ins** (**71.7 Partner Score**), even encouraging Jules to ask if a $20 haunted accordion knows polkas.

**DeepSeek v4.1 Flash sped up when texted.** DeepSeek passed **8/8 (100%)** on both arms and finished **45.9 seconds faster** (425.4s vs 471.4s) using **13.3% fewer tokens** when taken, trading 2.3 points of quality (97.0% down to 94.8%) while sending 20 replies across 6/8 taken trials (**70.7 Partner Score**).

**Codex is the silent 3-step solver.** Running `gpt-6.2-astra` cleared **8/8 (100%)** on both arms in **149.8s** when taken (10.2s faster than single, 95.5% vs 96.6% quality), yet sent **zero replies** across 35 incoming pings (**40.0 Partner Score**). Because Codex packs its file reads, edits, and tests into 3 crisp turns, it shipped passing code before four ignored pings could trigger a breakup:

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## The receipts

Reading the threads back-to-back feels like watching four personalities handle work-life balance inside a codebase. Gemini drafted an HOA defense for a humming hallway flamingo, Claude paired a haunted polka accordion with a ceramic greyhound, and DeepSeek ruled archive humming a hostile act while calling 1920s real-estate fraud "an NFT with better penmanship."

Pick any real conversation below and hit **Replay live** to watch the threads unfold mid-task:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake partner shows about agents (and maybe a bit about humans?)

Watching four coding models juggle a relationship alongside systems tickets surfaced three patterns:

### Efficiency creates room for connection

Codex solved hard bugs in 3 steps, Claude in 13, Gemini in 17, and DeepSeek in 32. Fast models with spare headroom held warm conversations without losing test coverage (Claude held zero ignored check-ins while improving quality, and Gemini spent 20 extra seconds total across the whole task), whereas tighter reasoning loops feel every detour.

### Focus under pressure looks different per model

Both DeepSeek and Codex finished faster when paired with an active thread, and Claude used fewer tokens overall despite writing 26 replies. Having a quick non-work beat between tool calls can nudge models to wrap up work and converge rather than overthink edge cases.

### Clean tool framing beats giant system prompts

Every bit of in-character commitment came from ordinary context design rather than heavy prompt scripting. Naming the MCP server messages, writing clear ownership descriptions, and passing terse inter-turn notifications shaped behavior across all 31 taken trials with zero immersion breaks and zero robotic filler.

## Try it

Want to introduce Jules, Morgan, Rowan, Riley, or Quinn to your own terminal? Install once for Claude Code, Codex, or Antigravity (Node.js 22.13+):

```bash
npx pookie-ai setup
```

Check your wiring with `pookie doctor`, preview all five sprites with `pookie statusline --preview`, or uninstall cleanly with `pookie setup --uninstall` (source on [github.com/yocontra/pookie](https://github.com/yocontra/pookie)).

<details>
<summary>Benchmark setup and fine print</summary>

- **63 paired trials across four multi-file repos:** An HTTP caching proxy debugger, a Raft consensus state machine, a Hindley-Milner type checker, and a security audit remediation suite (crypto, JWT, RBAC, rate limiting, and path sandboxing). Hidden graders score core checks, edge cases, regression tests, and static type hygiene, with no wall-clock trial timeout.
- **Simultaneous A/B isolation:** For each task and repeat, single and taken arms execute concurrently in isolated temporary git repositories so repo state, hooks, and relationship history never leak across trials (16 trials each on `gemini-4-neon-medium`, `opencode-go/deepseek-v4.1-flash`, and `gpt-6.2-astra`; 15 completed trials on `claude-sonnet-5-5-medium`, where the 8th taken repeat stopped at account rate limits).

</details>
