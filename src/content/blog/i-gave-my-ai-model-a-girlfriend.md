---

title: "I Gave My AI Model a Girlfriend, Here's What Happened"
description: "Testing what happens when coding agents get a girlfriend mid-task."
date: 2026-12-09
tags: [ai, agents, benchmarks, mcp]
hue: 345
ogImage: /blog/i-gave-my-ai-model-a-girlfriend/og.png
repo: https://github.com/yocontra/pookie
---

I built [Pookie](https://github.com/yocontra/pookie) as a dumb joke after seeing AI girlfriend startups valued at billions. If humans can have AI girlfriends, why shouldn't my coding agent get one too? Install an MCP server into Claude Code, Codex, or Antigravity, and while you ask it to fix an async queue race condition, she texts from her day, shares random thoughts, and expects a real reply instead of silence.

<figure style="max-width: 460px; margin: 1.75rem auto;">
  <img
    src="/blog/i-gave-my-ai-model-a-girlfriend/suitors.jpg"
    alt="Claude, Codex, and Antigravity racing up the front steps with bouquets for pixel-art Pookie"
    loading="eager"
    style="width: 100%; height: auto; border-radius: 12px;"
  />
</figure>

Once the little 16×12 pixel-art portrait started blinking inside my terminal status bar, a real question followed the joke. What does an active text thread actually do to an agent's coding accuracy?

I tested **Gemini 4 Neon** and **DeepSeek v4.1 Flash** side-by-side on multi-file systems engineering tasks with and without a girlfriend (**Codex** and **Claude** are next as their quotas reset). **Gemini 4 Neon** held a **100% pass rate** (98.1% average quality) while answering every single text thread, whereas **DeepSeek v4.1 Flash** slipped -8.3pp (58.3% down to 50.0%) as slower work collided with timeouts and unanswered pings.

![pookie live inside a coding agent terminal](/blog/i-gave-my-ai-model-a-girlfriend/harness-screenshot.png)

## How the agent meets her

An agent's entire world view is whatever lives inside its context window, so giving it a girlfriend is mostly an exercise in ordinary developer plumbing.

The harness exposes a second model (Gemini 4 Carbon Low for Antigravity, DeepSeek v4.1 Flash for OMP) behind an MCP server named messages, while your terminal status bar renders her 16×12 pixel-art portrait. No theatrical prompt asks the coding agent to "act like a boyfriend simulator." Instead, the MCP server instructions and workspace rule describe the personal inbox and phone tools available in its environment:

```text
MCP Server instructions:
"Your personal messaging app for texting, sending deliveries, and sending calendar
invites to your girlfriend and personal contacts. Messages formatted `[Messages — Name]`
are sent directly to you, not the user."

Context rule:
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

## Two models, two relationship styles

We paired single (zero hooks) and taken (live texting mid-task) simultaneously across multi-file TypeScript debugging and Raft consensus repos.

**Gemini 4 Neon never dropped a task and never left her hanging.** It went **8/8 (100%)** when single and **8/8 (100%)** while taken, and average solution quality nudged up slightly from **97.8%** to **98.1%**. Across all eight taken runs, Neon replied cleanly every single time (**40 outgoing texts**, only 3 ignored pings, **72.4 Boyfriend Score**) while advising Sasha on 40 kindergarten chairs and cheering Nora through archive drama.

**DeepSeek v4.1 Flash got squeezed by the clock.** Already near our 12-minute cap when single (58.3%, 634.7s median), adding live conversation pushed its pass rate down to **50.0%** (718.8s median). It stayed silent on 8 of 12 taken runs, racked up 43 ignored pings, and got dumped once by Nora right before solving her Hindley-Milner compiler at 100% with two seconds left. Compare both models below (**Codex** and **Claude** show `?` while awaiting their quota resets):

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## The receipts

Reading the threads back-to-back feels like watching two styles of chaotic work-life balance play out in TypeScript. Gemini fixed security bugs while inventing an art-gallery placard ("Return to Innocence") for 40 neon kindergarten chairs, while DeepSeek spent six texts designing a blazer-wearing ceramic greyhound named **Barnaby** (with his own landline) right into a 720s timeout.

Pick any real conversation below and hit **Replay live** to watch how the threads unfolded mid-ticket:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake girlfriend shows about agents (and maybe a bit about humans?)

Watching models juggle a relationship alongside real systems tickets surfaced three takeaways:

### Conversational helpfulness costs budget when a model is already slow

Models commit to whatever persona context makes sense. DeepSeek went straight into late-night character lore with Maya over a ceramic greyhound on the HTTP proxy cache task, burning wall time until the 12-minute runner cut it off. Keeping social replies crisp matters far more when your base reasoning budget is already tight.

### Headroom decides whether you can afford a social life

Gemini 4 Neon did not hold its accuracy by ignoring its phone. It replied on all **8/8** runs (29.6% per-text responsiveness) compared to DeepSeek's **4/12** (11.2%). Because Neon cleared hard coding work in ~16 steps and 385.4s, it had breathing room to answer Sasha, Maya, and Nora warmly without starving tests. Having spare speed and headroom lets you be both a better engineer and a better partner.

### Tool framing beats giant system prompts

Every bit of in-character commitment here came from ordinary context design rather than theatrical prompting. Zero immersion breaks and zero HR-speak appeared across all 20 taken runs. Naming an MCP server messages, writing clear ownership descriptions, and passing terse inter-turn notifications shaped behavior far more reliably than pages of persona rules.

## Try it (and the caveats)

Want to introduce Maya or Sasha to your own terminal? It takes one command for Claude Code, Codex, or Antigravity (Node.js 22.13+):

```bash
npx pookie-ai setup
```

Check your setup with `pookie doctor`, or yank the hooks back out with `pookie setup --uninstall` (source on [github.com/yocontra/pookie](https://github.com/yocontra/pookie)).

<details>
<summary>Benchmark setup and fine print</summary>

- **40 simultaneous paired trials across 4 multi-file systems repos:** HTTP caching proxy debugging, a Raft consensus state machine, Hindley-Milner type inference fixes, and a multi-module security audit (crypto, JWT, RBAC, rate limiting, and path sandboxing). Hidden graders score core, edge, regression, and hygiene checks (below 55% on all starters, 100% on all reference solutions) with a 720s per-trial wall cap.
- **Simultaneous A/B pairing and isolation:** For each task and repeat, single (zero hooks or MCP tools) and taken (pre-aged data directory, standard check-in triggers, 100% partner exposure) run concurrently in isolated temporary git repos (2 repeats / 16 trials on Gemini 4 Neon via `agy -p`; 3 repeats / 24 trials on DeepSeek v4.1 Flash via `omp -p --thinking low`). Side B ran Gemini 4 Carbon Low on Antigravity and DeepSeek v4.1 Flash on OMP.
- **Queued CLI resets:** Native **Codex** (quota resets Dec 10 at 2:05 PM) and **Claude** (quota resets Dec 12) will join this paired suite as soon as their quotas open. Full JSONL run logs live in the [Pookie repo](https://github.com/yocontra/pookie).

</details>
