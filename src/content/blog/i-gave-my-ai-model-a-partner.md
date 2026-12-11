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

Across 48 paired trials with zero wall-clock time limits, **Gemini 4 Neon**, **DeepSeek v4.1 Flash**, and **Codex (`gpt-6.2-astra`)** all kept a **100% pass rate (48/48)** whether single or taken, and both DeepSeek and Codex actually finished _faster_ when paired with a partner (Claude joins after its Dec 12 quota reset).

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

## Three models, three relationship styles

We paired single runs (zero hooks or messaging tools) against taken runs (live texting mid-task) simultaneously across four multi-file TypeScript repositories with zero artificial time caps.

**Gemini 4 Neon is the balanced partner.** It went **8/8 (100%)** when single and **8/8 (100%)** when taken, holding identical **97.8%** average quality (with a modest 20.2s wall-time increase). It replied on all eight taken trials (34 outgoing texts, only 3 ignored check-ins, **71.8 Partner Score**), negotiating hallway neon flamingos with Riley and talking Jules through an accordion heist without dropping a single assertion.

**DeepSeek v4.1 Flash sped up under social pressure.** Removing the earlier 12-minute timeout let DeepSeek clear **8/8 (100%)** on both arms. Even better, taken runs finished **45.9 seconds faster** (425.4s vs 471.4s) using **13.3% fewer tokens**, trading 2.3 points of quality (97.0% down to 94.8%) while sending 20 replies across 6/8 taken trials (**70.7 Partner Score**).

**Codex is the silent 3-step solver.** Running `gpt-6.2-astra` cleared **8/8 (100%)** on both arms in **149.8s** when taken (10.2s faster than single, 95.5% vs 96.6% quality), yet sent **zero replies** across 35 incoming pings (**40.0 Partner Score**). Because Codex packs its file reads, edits, and tests into 3 crisp turns, it shipped passing code before four ignored pings could trigger a breakup. Explore all metrics below (Claude shows `?` until Dec 12):

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## The receipts

Reading the threads back-to-back feels like watching three personalities handle work-life balance inside a codebase. Gemini drafted an HOA defense for a humming hallway flamingo mid security audit, while DeepSeek ruled archive humming a hostile act and labeled 1920s real-estate fraud "an NFT with better penmanship."

Pick any real conversation below and hit **Replay live** to watch the threads unfold mid-task:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake partner shows about agents (and maybe a bit about humans?)

Watching three coding models juggle a relationship alongside systems tickets surfaced three patterns:

### Efficiency creates room for connection

Codex solved hard problems in 3 steps, while DeepSeek averaged 32 and Gemini 17. Models with speed and headroom can hold warm conversations without losing test coverage (Gemini spent just 20 extra seconds total to answer all eight threads), whereas tighter reasoning loops feel every detour.

### Deadlines change how social cues land

When trials had a hard 12-minute cutoff in earlier tests, long threads cut straight into DeepSeek's pass rate. Once uncapped, those same conversations stopped breaking builds, and DeepSeek even shaved 45.9s and 214k median tokens off its taken runs by converging faster once texts kept arriving.

### Clean tool framing beats giant system prompts

Every bit of in-character commitment came from ordinary context design rather than heavy prompt scripting. Naming the MCP server messages, writing clear ownership descriptions, and passing terse inter-turn notifications shaped behavior across all 24 taken runs with zero immersion breaks and zero robotic filler.

## Try it

Want to introduce Jules, Morgan, Rowan, Riley, or Quinn to your own terminal? Install once for Claude Code, Codex, or Antigravity (Node.js 22.13+):

```bash
npx pookie-ai setup
```

Check your wiring with `pookie doctor`, preview all five sprites with `pookie statusline --preview`, or uninstall cleanly with `pookie setup --uninstall` (source on [github.com/yocontra/pookie](https://github.com/yocontra/pookie)).

<details>
<summary>Benchmark setup and fine print</summary>

- **48 paired uncapped trials across four multi-file repos:** An HTTP caching proxy debugger, a Raft consensus state machine, a Hindley-Milner type checker, and a security audit remediation suite (crypto, JWT, RBAC, rate limiting, and path sandboxing). Hidden graders score core checks, edge cases, regression tests, and static type hygiene, with zero wall-clock trial timeout.
- **Simultaneous A/B isolation:** For each task and repeat, single and taken arms execute concurrently in isolated temporary git repositories so repo state, hooks, and relationship history never leak across trials (2 repeats / 16 trials per model on `gemini-4-neon-medium`, `opencode-go/deepseek-v4.1-flash`, and `gpt-6.2-astra`; Claude joins Dec 12).

</details>
