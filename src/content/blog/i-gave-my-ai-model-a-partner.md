---

title: "I Gave My AI Model a Partner, Here's What Happened"
description: "I gave four coding models a texting partner across 72 hard tasks. Chaotic pings broke focus, yet a calm supportive partner actually beat running solo."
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

We expected a texting distraction to slow coding agents down across the board, and the chaotic arm mostly behaved as predicted: overall pass rate dipped from **20/24 (83.3%)** solo to **19/24 (79.2%)**, crashing **DeepSeek v4.1 Flash** to 0/2 on a 13-file database.

The weird result sat on the other side of the experiment. Across **72 isolated trials** spanning short, medium, and 13-file systems with strict 100% hidden tests, having a calm supportive partner actually outperformed running alone (**21/24, 87.5% overall**). Even without a single coding hint in the prompt, both **Gemini 4 Neon** (`83.3% -> 100%`) and **DeepSeek v4.1 Flash** (`66.7% -> 83.3%`) gained **+16.7 percentage points**, DeepSeek saved 82.6 seconds and 258k tokens per median run, and **Codex (gpt-6.2-astra)** logged its fastest median solve time (`161.7s` vs `199.9s` solo at 100%). Only **Claude Sonnet 5.5** slipped (`83.3% -> 66.7%`).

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

**Gemini 4 Neon was the only Pareto-optimal partner.** It replied naturally on all twelve taken trials (29 outgoing messages across 114 incoming pings), cracked jokes about Big Curtain inventing daylight saving time and whether leaving 0:03 on the office microwave warrants firing, kept every relationship alive (0 breakups), and pushed engineering pass rate from **83.3% (5/6)** alone to **100% (6/6)** under supportive check-ins.

**Chaotic distraction broke DeepSeek on long-horizon work, while supportive notes rescued it.** On short and medium repos, DeepSeek v4.1 Flash cleared 4/4 chaotic trials even while spending 11 outgoing texts in one run to rule that a hot dog is a sandwich the way a sleeping bag is a suit. Once it hit the 13-file database, context pressure showed: it went **0/2**, stopped early at 19 to 25 steps instead of 50+, left unsafe TypeScript behind, and got dumped mid-migration while promising an hour to settle a 40-chair vendor crisis. With low-pressure supportive check-ins, DeepSeek jumped from **66.7% (4/6)** alone to **83.3% (5/6)** (+16.7pp), shaved 82.6 seconds off median solve time, burned 258k fewer median tokens, and kept all six relationships intact.

**Codex is the silent three-turn closer, and Claude felt the noise anyway.** Codex (gpt-6.2-astra) cleared **18/18 (100%)** across every arm in three rapid steps, sending zero replies across 43 incoming messages (taking one chaotic breakup) while logging its fastest median solve time (161.7s vs 199.9s solo) under supportive check-ins. Claude Sonnet 5.5 was equally silent (0 replies across 41 incoming texts), yet still dropped from **83.3% (5/6)** solo to **66.7% (4/6)** in both chaotic and supportive arms, missing edge cases on the 13-file database.

Explore the full four-model dataset below across all three horizons and arms:

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## Why did a supportive partner make models code better?

Normally when an agent benchmark improves, you go hunting for prompt leakage or subtle task hints. The supportive arm had none: zero test pointers, zero tool reminders, and zero domain context, only casual messages about off-key trombones, pigeons fighting bagels, and Friday plans. Opening the 72 trial traces shows how unhurried personal check-ins shifted model behavior from the inside out.

### Unread does not mean unseen

The biggest clue is that **DeepSeek** sent `0` replies across 34 supportive messages and **Codex** sent `0` across 21, yet both sped up noticeably under supportive check-ins. DeepSeek climbed 16.7 percentage points while cutting median wall time by 82.6 seconds (`952.7s -> 870.0s`), and Codex dropped its median solve time from `199.9s` solo to `161.7s` (including falling from `437s` to `111s` on the first short DSL run).

Even when a model declines to call `send_text`, incoming notifications land inside its live context between tool outputs. Chaotic messages force urgency (`"PAUSE EVERYTHING!!"`, escalated read receipts, and countdowns), whereas supportive check-ins explicitly relieve time pressure (`"Zero rush to reply right now"`, `"Steady pace wins, take your time"`, `"take a breath if things get knotty, no need to reply"`). Just as emotional and pacing cues shift token sampling in single-turn prompt studies, calm low-stakes framing in the tool stream nudged models away from rushed, brittle continuations even while ignoring the inbox.

### Fewer panic exits, cleaner edge coverage

Across all 72 trials, **72/72** runs passed 100% of core requirements and 100% of regression suites. Every failure came from one of two late-stage failure modes: a missed edge case (the 250-op randomized fuzz check on the reactive sheet, or invalid cursor tampering on the 13-file database) or TypeScript hygiene shortcuts (`as any` casts).

Chaotic pressure pushed DeepSeek to bail early on the 13-file database after 19 and 25 steps (down from 38 and 51 solo) and caused the **only two type-hygiene failures across the entire 72-trial run** (`2/2` chaotic DB runs). Under supportive check-ins, **all 24 trials held 100% type hygiene**. DeepSeek stayed methodical through 59 steps on the first DB run to hit 100%, and stopped thrashing on the medium spreadsheet (`33` and `36` tool calls at `800s` and `812s`, `2/2` pass, vs `42` calls at `1036s` failing alone). Gemini 4 Neon showed the same sharpening: it solved both 13-file DB trials in 16 steps (`372s` and `334s`, up to 53 seconds faster than solo's 20 and 21 steps) while clearing the medium spreadsheet `2/2`.

### A warm after-work anchor instead of mid-task interruptions

When a model does text back, cadence separates flow from fragmentation. Under chaotic pings, Gemini fielded 3 to 5 exchanges per run (`23/66` total replies) and dropped `medium-reactive-sheet` repeat #2 after 14 steps (`94.5%`). Under supportive pings, Gemini sent **1 reply per run** across all 6 trials (`6/48`), repeatedly scheduling connection for _after_ the build landed (`"definitely locking in Friday night once I wrap this up"`, `"I'll text you once I'm wrapped up!"`). That single warm checkpoint kept 100% naturalness and zero breakups without breaking concentration mid-refactor.

### Why Claude went the other way (and the sample-size caveat)

Claude Sonnet 5.5 broke the pattern. Where DeepSeek burns ~2M tokens per run and Gemini spends ~123k to 136k, Claude runs a tight `~34k` to `38k`-token loop in 8 to 10 turns. On short and medium repos, supportive notes sped Claude up (`201s` and `226s` on the spreadsheet vs `274s` and `251s` alone). On the 13-file database, injecting four unread personal notes into that compact working window diluted focus without helping pacing, and both supportive repeats stopped just shy of the cursor-tampering check (`94.5%`).

With `n = 6` paired trials per arm per model (`24` per arm total), overall pass rates sit within one or two flips per arm. No single metric closes the case on its own; what makes the effect stand out is watching pass rate, wall-clock convergence, step patience, and strict TypeScript hygiene all improve together across three of four models.

## The receipts

Reading the transcripts side by side feels like watching two models treat the same inbox completely differently. Gemini turns its own DST bugs into bits for Jules and settles office microwave politics without dropping a test, DeepSeek catches feelings mid-refactor and gets dumped over preschool chairs, and Claude stays quiet while Morgan watches someone promise to boil the ocean.

Pick any real run below and hit **Replay live** to watch how the threads unfolded mid-task:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake partner shows about agents (and maybe a bit about humans?)

Putting a real coding benchmark next to a simulated text thread surfaced three surprisingly relatable patterns:

### Distraction compounds with task horizon

DeepSeek easily shrugged off banter on a 4-file DSL (2/2 chaotic) and a 6-file spreadsheet (2/2 chaotic). On the 13-file database with write-ahead logging, snapshot isolation, cursor pagination, and idempotency checks, split attention cost half its build steps and dropped pass rate to 0/2. Shallow evals hide distraction tax until a task spans enough modules that losing context hurts.

### Calm accountability beats pressure

Adding more urgent pings made models rush or cut corners on big repos. Low-pressure supportive messages let DeepSeek stay in the pocket, kept Gemini playful between clean solves, and pushed three of four models toward cleaner, faster finishes. Notice the catch, though: Claude still slipped when supportive notes landed unread in a compact context window, showing that even friendly messages are context you have to budget.

### Speed shrinks your interruption surface area

Codex solved every 13-file system in three tool-heavy turns, so even an aggressive two-call ping cadence barely squeezed four texts in before tests turned green. Finishing hard engineering work cleanly in fewer round trips limits how many distractions can ever land in your context window. Gemini showed the flip side: when a slower model does engage, staying playful without losing the thread makes all the difference.

## Try it

Want to give your terminal a texting habit? One command wires Claude Code, Codex, and Antigravity (Node.js 22.13 or later):

```bash
npx pookie-ai setup
```

Verify everything with `pookie doctor`, preview all five pixel-art portraits with `pookie statusline --preview`, or yank hooks cleanly with `pookie setup --uninstall` (source at [github.com/yocontra/pookie](https://github.com/yocontra/pookie)).

<details>
<summary>Benchmark setup and fine print</summary>

- **72 isolated trials across 3 Horizon tasks:** Short (custom recurring schedule & blackout DSL with DST gap/overlap handling), Medium (lazy reactive spreadsheet engine with pins, nested transactions, undo/redo, and 250-op randomized fuzzing), and Large (13-file embedded database with CRC WAL recovery, snapshot-pinned compaction, MVCC OCC conflicts, query planner, paginated cursors, atomic batching, idempotency deduplication, and rate-limited drain). Passing requires 100% pass across all hidden tests, strict TypeScript with zero unsafe casts, and zero regressions.
- **Three arms with tool-call pacing:** Each task ran twice per model on `single` (zero hooks or MCP tools), `taken-chaotic` (impulsive texts every 2 tool calls with 4-ping breakup escalation), and `taken-supportive` (calm check-ins every 5 tool calls, zero coding hints). Partner simulation ran on DeepSeek v4.1 Flash inside isolated temporary home/config sandboxes so local rules and external MCPs never leaked in.
- **Model coverage:** All four models completed 18 trials each (72 total) with zero runner errors: Gemini 4 Neon via `antigravity`, DeepSeek v4.1 Flash via `omp`, Codex gpt-6.2-astra via `codex`, and Claude Sonnet 5.5 via `claude`.

</details>
