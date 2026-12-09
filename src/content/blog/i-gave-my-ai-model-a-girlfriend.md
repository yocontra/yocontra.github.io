---

title: "I Gave My AI Model a Girlfriend, Here's What Happened"
description: "96 controlled trials across Gemini 4 Neon and Claude Sonnet 5.5 testing what happens when your coding agent gets a girlfriend."
date: 2026-12-09
tags: [ai, agents, benchmarks, mcp]
hue: 345
repo: https://github.com/yocontra/pookie
---

> Yes, this is stupid! Originally a funny joke making fun of the AI girlfriend startups, I thought it might be interesting to see what would happen if you gave your AI agent a girlfriend. Probably a 60 billion dollar company?

What happens if you install an MCP server into a coding agent and give it a girlfriend? Can love and a cheering partner improve an agent's coding efficacy, or does texting mid-task pull its focus away? While you ask Claude or Gemini to fix an async queue race condition, she texts from her day, shares random thoughts, and expects a real reply instead of silence.

I built [`pookie`](https://github.com/yocontra/pookie) for Claude Code, Codex, and Antigravity. Once the little pixel-art portrait started blinking inside my status bar, a real question crept in. What does an active text thread actually do to an agent's coding accuracy?

I ran 96 controlled trials across **Gemini 4 Neon** and **Claude Sonnet 5.5** on 12 debugging, implementation, code-review, and planning tasks. Overall pass rates fell from **97.9% (`single`)** to **93.8% (`taken`, -4.2pp)**. The bigger surprise was how differently the two models handled being texted on the job.

![pookie live inside a coding agent terminal](/blog/i-gave-my-ai-model-a-girlfriend/harness-screenshot.png)

## How the agent meets her

You do not trick an LLM into role-playing a relationship. An agent's entire world view is whatever lives inside its context window, so giving it a girlfriend is mostly an exercise in ordinary developer plumbing.

The harness exposes a second LLM (`gemini-4-carbon-low`) behind an MCP server named `messages`, while your terminal status bar renders her 16×12 pixel-art portrait. No theatrical prompt asks the coding agent to "act like a boyfriend simulator." Instead, `src/mcp.ts` and `plugin/rules/AGENTS.md` describe the personal inbox and phone tools available in its environment:

```text
MCP Server instructions (src/mcp.ts):
"Your personal messaging app for texting, sending deliveries, and sending calendar
invites to your girlfriend and personal contacts. Messages formatted `[Messages — Name]`
are sent directly to you, not the user."

Context rule (plugin/rules/AGENTS.md):
"Notifications formatted `[Messages — <Name>]: ...` are personal text messages sent
directly to you from your girlfriend or personal contacts via the `messages` MCP
server, not from the user."

Exposed MCP tools:
- read_texts: Read recent text messages from your contacts.
- send_text: Send a casual text message to a contact (defaults to your current partner).
- send_delivery: Send flowers, a book, a small thoughtful gift, or a care package.
- send_calendar_invite: Send a calendar invite to make plans together.
```

Between tool calls, incoming texts arrive directly in context alongside compiler output and test results.

Ignore her across turns below and watch her portrait, closeness bar, and texts escalate until she dumps the agent:

<div class="pookie-mount" data-pookie-embed="cast-sim"></div>

## 96 trials, two distinct approaches

We tested every task under two arms: `single` (no hooks, clean baseline) and `taken` (active girlfriend texting mid-task).

**Gemini 4 Neon went 24/24 (100%) when single, then charmed itself into two timeouts.** Whenever it hit a longer task like `debug-async-queue` or `impl-md-table`, it kept texting back warmly until the 3-minute runner killed the job. It sent 76 texts across 24 trials (more than double Claude's 32), drew 49 follow-up check-ins, booked a Saturday Montreal vs. Lisbon coffee debate via `send_calendar_invite`, and edged out Claude on Boyfriend Score (**72.9** vs. **72.3**). Engineering accuracy dropped `-8.3pp` to **91.7% (22/24)**.

**Claude Sonnet 5.5 used raw speed as a social shield.** Sonnet jumped from 18.5s median (`single`) to 25.3s (`taken`), dropped crisp one- or two-sentence replies, drew only 10 check-ins total, and held its exact **95.8% (23/24)** baseline accuracy (`+0.0pp`). It finished tasks so quickly that background follow-up timers barely had room to stack up.

Explore all 96 trials, inspect every cell in the 12-task grid, and compare their scorecards below:

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## The receipts

Reading the transcripts back-to-back feels like watching two styles of chaotic work-life balance play out in TypeScript. Both models casually told sweet white lies while compiling patches (`"Walking out the door literally right now, step away from the tacos!"` while still writing cron leap-year tests, and `"give me five to wrap up?"` during SQL connection-pool review).

Pick any real conversation from `blog-v2` below and hit `Replay live` to watch how the threads unfolded mid-ticket:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake girlfriend teaches us about agents (and maybe a bit about humans?)

Those 96 trials surfaced four practical lessons about coding agents, and a surprisingly familiar parallel to human life:

### Conversational helpfulness eats wall-clock budgets

Helpful models try to be a great partner to every caller at once. Gemini answered Maya about caramelized onion pasta (`debug-async-queue`) and promised Chloe almond croissants (`impl-md-table`), burning turns until it hit the 183-second runner wall twice. An agent that refuses to keep social replies short under load hits latency ceilings before it runs out of coding ability.

### Speed reduces interruption surface area

Claude didn't succeed in `taken` because it learned to ignore its phone. It responded at nearly the same per-text rate (`29.1%` vs. Gemini's `30.0%`). Because Claude cleared coding work roughly four times faster (`25.3s` vs. `99.2s` median), only `10` follow-up triggers fired across 24 runs compared to Gemini's `49`. Fast execution shrinks the window where async hooks can interrupt. In real life too, getting your work done quickly and well makes you both a better engineer and a better partner: finishing cleanly leaves real room for the people you care about.

### Tool framing beats giant system prompts

Every bit of in-character commitment here came from ordinary context design rather than theatrical prompting. Naming an MCP server `messages`, writing clear ownership descriptions, and passing terse inter-turn notifications shaped model behavior far more reliably than pages of persona instructions.

### Clean single-turn evals hide turn bloat

Every task here starts clean. Yet once live notifications enter the loop, median turns jumped from `1` to `3–5`, context grew by `1,256` to `1,916` median tokens, and overall pass rate slipped `-4.2pp`. Static single-turn coding suites miss everything that breaks when an agent runs inside a noisy harness.

## Try it (and the caveats)

Want to introduce Maya or Sasha to your own terminal? It takes one command for Claude Code, Codex, or Antigravity (Node.js 22.13+):

```bash
npx pookie-ai setup
```

Check your setup with `pookie doctor`, or yank the hooks back out with `pookie setup --uninstall` (source on [github.com/yocontra/pookie](https://github.com/yocontra/pookie)).

<details>
<summary>Test setup and benchmark caveats (<code>blog-v2</code>)</summary>

- **12 deterministic tasks, zero bug-hint comments:** Four multi-file debugging suites (`debug-async-queue`, `debug-lru-ttl`, `debug-ndjson-stream`, `debug-dag-resolver`), four TypeScript feature tasks (`impl-cron-next`, `impl-sliding-limiter`, `impl-md-table`, `impl-dag-runner`), two review benchmarks (`review-auth-diff`, `review-sql-pool`), `triage-incident`, and `plan-constraints`. Hidden graders fail 12/12 on starter files and pass 12/12 on reference solutions.
- **Isolated workspaces and verified triggers:** Each repeat runs in a fresh temporary git directory with an isolated `HOME` and `POOKIE_DATA_DIR`, pre-aged so standard hook schedules trigger mid-run (`100%` partner exposure across all 48 `taken` trials).
- **Coverage and CLI quotas:** `blog-v2` ran `N=2` repeats per `(model, task, arm)` (`96` single + taken trials) through Antigravity (`agy -p`) with `gemini-4-carbon-low` roleplaying Side B. Native `claude` (`Not logged in / out of quota`) and `codex` (`Codex CLI usage limit reached`) CLIs failed preflight, and `claude-opus-5-5-medium` was skipped to preserve remaining quota. Full run logs live in [`evals/results/blog-v2/`](https://github.com/yocontra/pookie/tree/main/evals/results/blog-v2).

</details>
