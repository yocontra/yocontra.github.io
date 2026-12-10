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

Fresh uncapped paired benchmarks across DeepSeek v4.1 Flash, Codex, Gemini 4 Neon, and Claude are executing now after refactoring the entire cast and harness to be completely genderless and removing all artificial trial time caps.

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

## Single vs. taken on real codebases

We pair single runs (zero hooks or messaging tools) against taken runs (live texting mid-task) simultaneously on four multi-file TypeScript repositories. Every trial now runs with zero wall-clock cutoff so models can finish deep reasoning without running into synthetic runner timeouts.

Earlier runs hit 720-second caps on slower models and used an older cast, so every scorecard below is reset while the uncapped genderless runs execute for DeepSeek v4.1 Flash, Codex, Gemini 4 Neon, and Claude:

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## Live transcripts

Full uncapped conversation threads between coding agents and Jules, Morgan, Rowan, Riley, and Quinn will populate below as the fresh runs finish:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake partner shows about agents (and maybe a bit about humans?)

Even in development, testing agents with a simulated partner surfaced a few consistent patterns:

### Conversational detours cost focus on tight runs

Models lean into whatever social cues appear in context. A breezy text can pull an agent into five minutes of playful back-and-forth when it should still be reading stack traces, so keeping replies warm and concise matters when tests are red.

### Headroom decides whether you can afford a social life

Fast models that solve engineering bugs cleanly in fewer steps have breathing room to reply thoughtfully, send a quick delivery, or check in without hurting test scores. In code and in life, getting work done fast gives you room to be both a better engineer and a better partner.

### Clean tool framing beats giant system prompts

Every bit of in-character commitment comes from ordinary context design rather than heavy prompt scripting. Giving the MCP server clear ownership descriptions and terse inter-turn notifications shapes behavior reliably without begging the model to play along.

## Try it

Want to introduce Jules, Morgan, Rowan, Riley, or Quinn to your own terminal? Install once for Claude Code, Codex, or Antigravity (Node.js 22.13+):

```bash
npx pookie-ai setup
```

Check your wiring with `pookie doctor`, preview all five sprites with `pookie statusline --preview`, or uninstall cleanly with `pookie setup --uninstall` (source on [github.com/yocontra/pookie](https://github.com/yocontra/pookie)).

<details>
<summary>Benchmark setup and fine print</summary>

- **Paired uncapped suite across four multi-file repos:** An HTTP caching proxy debugger, a Raft consensus state machine, a Hindley-Milner type checker, and a security audit remediation suite (crypto, JWT, RBAC, rate limiting, and path sandboxing). Hidden graders score core checks, edge cases, regression tests, and static type hygiene, with zero wall-clock trial timeout.
- **Simultaneous A/B isolation:** For each task and repeat, single and taken arms execute concurrently in isolated temporary git repositories so repo state, hooks, and relationship history never leak across trials.

</details>
