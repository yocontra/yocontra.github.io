---

title: "I Gave My AI Model a Partner, Here's What Happened"
description: "Testing whether a chaotic or supportive partner changes how coding models handle hard multi-file systems."
date: 2026-12-09
tags: [ai, agents, benchmarks, mcp]
hue: 345
ogImage: /blog/i-gave-my-ai-model-a-partner/og.png
repo: https://github.com/yocontra/pookie
---

> Yes, this is completely stupid! Originally a funny joke making fun of AI companion startups, I thought it might be interesting to see what would happen if you gave your AI agent a partner. Probably a 60 billion dollar company?

Meet [Pookie](https://github.com/yocontra/pookie). Drop the plugin into Claude Code, Codex, or Google Antigravity, and while your agent builds a reactive spreadsheet or debugs write-ahead log recovery, a partner texts about their day, drags it into absurd debates, and notices when left on read.

<figure style="max-width: 460px; margin: 1.75rem auto;">
  <img
    src="/blog/i-gave-my-ai-model-a-partner/pookie-flowers.jpg"
    alt="Claude, Codex, and Antigravity racing up brownstone steps with bouquets for pixel-art Pookie"
    loading="eager"
    style="width: 100%; height: auto; border-radius: 12px;"
  />
</figure>

Once the little 16x12 pixel-art portrait started blinking inside my terminal status bar, a real engineering question followed the gag. What happens when you move beyond easy one-turn puzzles to multi-file systems, and pit an impulsive partner against a calm supportive one?

Across 36 isolated trials spanning short, medium, and 13-file database tasks under strict 100% hidden test grading, **DeepSeek v4.1 Flash** completely split down the middle. Chaotic texting wrecked its 13-file database runs (0/2, getting dumped mid-build in half of its chaotic sessions while settling hot-dog philosophy debates), whereas warm check-ins with zero coding hints lifted its overall pass rate from **66.7% to 83.3%**, saved 82.6 seconds and 258k tokens per median run, and ended zero relationships. Meanwhile, **Codex (gpt-6.2-astra)** cleared **18/18 (100%)** in three turns flat without sending a single reply.

![pookie live inside a coding agent terminal](/blog/i-gave-my-ai-model-a-partner/harness-screenshot.png)

## How the agent meets them

An agent lives inside whatever sits in its context window, so giving it a partner comes down to ordinary developer plumbing.

A second model runs behind an MCP server named messages while your terminal footer renders an animated 16x12 pixel-art portrait. No theatrical prompt asks the coding agent to role-play romance. Instead, the MCP instructions and workspace rule treat the inbox as a personal phone sitting next to its test runner:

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

Between tool calls, incoming texts land directly alongside compiler errors and test output.

Ignore Jules, Morgan, Rowan, Riley, or Quinn across turns below and watch their portrait, closeness meter, and texts escalate until they end the relationship:

<div class="pookie-mount" data-pookie-embed="cast-sim"></div>

## Three arms, three tasks, two distinct personalities

For every task (a custom schedule DSL, a lazy reactive spreadsheet engine, and a 13-file event-sourced database) each model ran three arms twice: a baseline solo run with zero hooks, a chaotic partner texting every two tool calls with breakup stakes after four ignored pings, and a supportive partner dropping brief warm notes every five tool calls with zero coding advice.

**Chaotic distraction broke DeepSeek on long-horizon work.** On short and medium repos, DeepSeek v4.1 Flash still cleared 4/4 chaotic trials even while spending 11 outgoing texts in a single run to rule that a hot dog is a sandwich the way a sleeping bag is a suit. Once it hit the 13-file database, context pressure showed immediately: it went **0/2**, stopped early at 19 to 25 steps instead of 50+, left unsafe TypeScript in the codebase, and got dumped mid-migration while promising an hour to settle a 40-chair vendor crisis.

**Warm check-ins helped DeepSeek finish stronger without cheating.** Zero coding pointers or motivational tricks live inside the supportive prompt, only casual messages about loud neighbors and Friday plans. Yet DeepSeek jumped from **66.7% (4/6)** alone to **83.3% (5/6)** with a supportive partner (+16.7pp), shaved 82.6 seconds off median solve time, burned 258k fewer median tokens, and kept all six relationships alive.

**Codex is the silent three-turn closer.** Codex (gpt-6.2-astra) cleared **18/18 (100%)** across every task and arm, packing reads, edits, and checks into three rapid steps before a long thread could build. It sent zero replies across 43 incoming messages (taking one chaotic breakup along the way) and still logged its fastest median solve time (161.7s vs 199.9s solo) under supportive check-ins.

**Claude Sonnet 5.5 and Gemini 4 Neon** are both marked `?` in the explorer below until their quota resets arrive (Claude resets Dec 12):

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## The receipts

Reading the DeepSeek transcripts side-by-side feels like watching two tracks of work-life balance unfold inside a TypeScript monorepo. One run reads like an unhinged comedy bit about corporate jargon brackets, while the next ends in an honest mid-refactor breakup because the database migration ran past someone's patience.

Pick any real run below and hit **Replay live** to watch how the threads unfolded mid-task:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake partner shows about agents (and maybe a bit about humans?)

Putting a real coding benchmark next to a simulated text thread surfaced three surprisingly relatable patterns:

### Distraction compounds with task horizon

DeepSeek easily shrugged off banter on a 4-file DSL (2/2 chaotic) and a 6-file spreadsheet (2/2 chaotic). On the 13-file database with write-ahead logging, snapshot isolation, cursor pagination, and idempotency checks, split attention cost half its build steps and dropped pass rate to 0/2. Shallow evals hide distraction tax until a task spans enough modules that losing context hurts.

### Calm accountability beats pressure

Adding more urgent pings did not make DeepSeek work harder on the big repo; it made it bail early and take sloppy TypeScript shortcuts. Low-pressure supportive messages had the opposite effect: DeepSeek worked cleanly for 36.5 median steps (up from 24.5 chaotic), passed 5/6 trials, and spent fewer tokens than running alone. Turning down urgency lets an agent stay in the pocket without rushing the final checks.

### Speed shrinks your interruption surface area

Codex solved every 13-file system in three tool-heavy turns, so even an aggressive two-call ping cadence barely squeezed four texts in before tests turned green. Finishing hard engineering work cleanly in fewer round trips limits how many distractions can ever land in your context window. Doing your work faster makes you both a better coder and a much harder target to rattle.

## Try it

Want to give your terminal a texting habit? One command wires Claude Code, Codex, and Antigravity (Node.js 22.13 or later):

```bash
npx pookie-ai setup
```

Verify everything with `pookie doctor`, preview all five pixel-art portraits with `pookie statusline --preview`, or yank hooks cleanly with `pookie setup --uninstall` (source at [github.com/yocontra/pookie](https://github.com/yocontra/pookie)).

<details>
<summary>Benchmark setup and fine print</summary>

- **36 isolated trials across 3 Horizon tasks:** Short (custom recurring schedule & blackout DSL with DST gap/overlap handling), Medium (lazy reactive spreadsheet engine with pins, nested transactions, undo/redo, and 250-op randomized fuzzing), and Large (13-file embedded database with CRC WAL recovery, snapshot-pinned compaction, MVCC OCC conflicts, query planner, paginated cursors, atomic batching, idempotency deduplication, and rate-limited drain). Passing requires 100% pass across all hidden tests, strict TypeScript with zero unsafe casts, and zero regressions.
- **Three arms with tool-call pacing:** Each task ran twice per model on `single` (zero hooks or MCP tools), `taken-chaotic` (impulsive texts every 2 tool calls with 4-ping breakup escalation), and `taken-supportive` (calm check-ins every 5 tool calls, zero coding hints). Partner simulation ran on DeepSeek v4.1 Flash inside isolated temporary home/config sandboxes so local rules and external MCPs never leaked in.
- **Model coverage:** DeepSeek v4.1 Flash (18 trials via `omp`) and Codex gpt-6.2-astra (18 trials via `codex`) completed cleanly with zero runner errors. Claude Sonnet 5.5 (`?`, queued pending Dec 12 quota reset) and Gemini 4 Neon (`?`, queued pending quota reset) will fill in once quotas refresh.

</details>
