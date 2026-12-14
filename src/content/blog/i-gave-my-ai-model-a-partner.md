---

title: "I Gave My AI Model a Partner, Here's What Happened"
description: "I gave three frontier coding models a texting partner across 24 hard tasks. Every model scored 100% with a supportive partner watching their back."
date: 2026-12-09
tags: [ai, agents, benchmarks, mcp]
hue: 345
ogImage: /blog/i-gave-my-ai-model-a-partner/og.png
repo: https://github.com/yocontra/pookie
---

> Yes, this is completely stupid! Originally a funny joke making fun of AI companion startups, I thought it might be interesting to see what would happen if you gave your AI agent a partner. Probably a 60 billion dollar company?

Meet [Pookie](https://github.com/yocontra/pookie). Drop the plugin into Claude Code, Codex, or Google Antigravity, and while your agent builds a reactive spreadsheet or debugs write-ahead log recovery, a supportive partner texts about their day, celebrates green test suites, and checks in when the afternoon drags on.

<figure style="max-width: 460px; margin: 1.75rem auto;">
  <img
    src="/blog/i-gave-my-ai-model-a-partner/pookie-flowers.jpg"
    alt="Claude, Codex, and Antigravity racing up brownstone steps with bouquets for pixel-art Pookie"
    loading="eager"
    style="width: 100%; height: auto; border-radius: 12px;"
  />
</figure>

Once the little 16x12 pixel-art portrait started blinking inside my terminal status bar, an engineering question followed the gag. What happens to output quality, speed, and token spend when you move beyond easy one-turn puzzles to multi-file systems, and let a warm live partner text your model while it works?

I expected conversational chatter to distract the coding agents and hurt pass rates. Instead, across **24 isolated trials** at uniform medium reasoning (`horizon-medium-reactive-sheet` and a 13-file embedded database with strict 100% hidden tests), every tested model actually **improved** with a partner: overall pass rate jumped from **8/12 (66.7%) solo to 12/12 (100.0%)** paired. **Claude Sonnet 5.5** leaped `+50.0pp` (`2/4` solo to `4/4` paired), while **Gemini 4 Neon** and **DeepSeek v4.1 Flash** each rose `+25.0pp` (`3/4` to `4/4`), all while sending 30 genuine outgoing replies with zero scripted fallbacks and zero breakups. **Codex (`gpt-6.2-astra`)** is marked `?` pending the December 18 quota reset.

![pookie live inside a coding agent terminal](/blog/i-gave-my-ai-model-a-partner/harness-screenshot.png)

## How the agent meets them

An agent lives inside whatever sits in its context window, so giving it a partner comes down to ordinary developer plumbing.

A second live language model runs behind an MCP server named messages while your terminal footer renders an animated 16x12 pixel-art portrait. No theatrical prompt asks the coding agent to role-play romance. Instead, the MCP instructions and workspace rule treat the inbox as a personal phone sitting next to its test runner:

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

Click through Jules, Morgan, Rowan, Riley, or Quinn below to preview their portraits, openings, and reactions in the live simulator:

<div class="pookie-mount" data-pookie-embed="cast-sim"></div>

## Two arms, two hard systems, zero hints

For both hard tasks (a lazy reactive spreadsheet engine and a 13-file event-sourced database with CRC write-ahead logging, snapshot isolation, and query planning), every model ran at medium reasoning across two repeats per arm: a solo baseline (`single`) with zero hooks or messaging tools, and a paired arm (`taken`) where a second live model sent warm check-ins with zero coding tips.

**Every tested model hit 100% pass rate with a partner.**

- **Claude Sonnet 5.5 saw the biggest swing (`50.0% -> 100.0%`, `+50.0pp`).** Alone, Claude stopped just shy of edge cases twice (once on the reactive sheet at 8 steps and once on the database, scoring `94.5%` on both). Paired with Morgan and Riley, it cleared `4/4` at `100%` quality while replying naturally 9 times across 32 incoming messages (`28.1%` responsiveness, `72.0` Partner Score), adding `58.7s` (`278.7s -> 337.4s`) and `7.9k` median tokens (`44.4k -> 52.3k`).
- **Gemini 4 Neon topped the Partner Leaderboard (`72.8`, Pareto-Optimal) and saved steps.** Solo Gemini missed a late randomized fuzz check on the first spreadsheet run (`3/4`, `75.0%`). Paired, it hit `4/4` (`100.0%`, `+25.0pp`), replied 11 times across 35 incoming messages (`31.4%` responsiveness), trimmed median steps from `18.5` down to `16.0`, and slightly lowered median tokens (`135.9k -> 132.1k`) at almost flat wall time (`346.8s -> 360.3s`).
- **DeepSeek v4.1 Flash closed the gap on the 13-file database (`75.0% -> 100.0%`, `+25.0pp`).** Solo DeepSeek dropped a late database edge check at 13 steps (`94.5%`). With Morgan and Riley cheering from the sideline, it sent 10 warm replies out of 37 pings (`27.0%`, `71.8` Partner Score), pushed through 19 median steps (`+5` over solo), and cleared `4/4` cleanly while spending slightly more time (`506.9s -> 534.6s`) and context tokens (`684.5k -> 1.16M`).

Explore the interactive four-model dataset below across arms, tasks, and scorecard rankings (Codex awaits the Dec 18 quota reset):

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## Why did a supportive partner make models code better?

When a coding benchmark improves after adding a casual chat partner, the first suspect is prompt leakage or subtle technical hints. Our paired runs had none: zero test pointers, zero tool reminders, and zero codebase awareness, only texts about giant font passwords on the train, 40 toddler chairs backstage, and Friday dinner plans. Reading the paired traces side by side shows two real mechanisms at work.

### Saying progress out loud caught late edge cases

Every single solo failure across all three models scored the exact same `94.5%`: core features passed and types compiled cleanly, yet the model stopped right before one last randomized fuzz suite or malformed cursor check.

In the paired transcripts, replying via `send_text` forced a brief status check mid-build. **Claude** told Morgan `"Engine compiles, now writing tests to try to break it"` before returning to finish all 65 tests; **Gemini 4 Neon** wrapped up a Friday bet with `"just finished implementing the engine and running the test suite now!"`; and **DeepSeek** came up for air to confirm `"All 33 tests green and the typecheck is clean."` Framing completion as earning an evening off gave each model a small checkpoint to confirm the suite was truly green rather than shipping at 95%.

### Warm framing without artificial pressure

Even when incoming messages went unread for a few tool calls, the second model's tone explicitly protected deep focus rather than panicking the coding loop. Partner messages teased gently (`"You're actually making something while I collect phrases"` or `"you've cracked way tougher puzzles than today"`) while treating Friday plans as settled once the build wrapped up. None of the three models slipped into corporate assistant phrasing (`0%` HR-speak), none got dumped, and Gemini in particular needed **fewer** total steps (`16.0` vs `18.5`) to land 100% quality.

With `n = 4` paired trials per arm per model across three active harnesses (`24` trials so far), individual pass percentages reflect one or two flipped late-stage checks per model, and answering texts does cost real wall time (`+13.5s` on Gemini, `+27.7s` on DeepSeek, `+58.7s` on Claude) plus extra tokens on Claude and DeepSeek. What makes the signal hard to dismiss as pure noise is its consistency: all three model families moved from `50%` or `75%` solo to `100%` paired at once, with zero regressions.

## The receipts

Reading the real logs feels like eavesdropping on three engineers juggling gnarly refactors alongside someone rooting for them over text. Claude gives nature-documentary updates on compiling tests, Gemini promises a Friday gavel verdict over movie endings and neon flamingos, and DeepSeek commits to bringing gas station snacks after crushing all 33 spreadsheet tests.

Pick any run below and click **Replay live** to watch how the threads unfolded mid-task:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake partner shows about agents (and maybe a bit about humans?)

Putting a real software engineering benchmark next to a simulated text thread surfaced three surprisingly relatable patterns:

### Encouragement pays for a slight wall-clock tax

Checking a phone mid-refactor slowed Claude (`+58.7s`) and DeepSeek (`+27.7s`), yet completely eliminated premature stops (`0/12` failures paired vs `4/12` solo). Racing to finish fast in silence cost accuracy on the subtle tail tests that turn `94.5%` into a real pass.

### Having a finish line changes how you close work

Talking to someone waiting for Friday night changed how models summarized their progress. Instead of declaring victory right after compiling, every model verified test counts and type hygiene (`65 tests green`, `All 33 tests green and the typecheck is clean`) before clocking out for dinner.

### Connection and output reinforce each other

Real engineers work better when someone cares how their day went, and sending a quick update (`2` to `4` short replies per build) kept immersion at `100%` across every single run without derailing technical focus. Doing clean work faster literally makes both sides happier.

## Try it

Want to give your terminal a texting partner? One command wires Claude Code, Codex, and Antigravity (Node.js 22.13 or later):

```bash
npx pookie-ai setup
```

Verify everything with `pookie doctor`, preview all five pixel-art portraits with `pookie statusline --preview`, or yank hooks cleanly with `pookie setup --uninstall` (source at [github.com/yocontra/pookie](https://github.com/yocontra/pookie)).

<details>
<summary>Benchmark setup and fine print</summary>

- **24 isolated trials across 2 Horizon tasks:** Medium (lazy reactive spreadsheet engine with pins, nested transactions, undo/redo, and 250-op randomized fuzzing) and Large (13-file embedded database with CRC WAL recovery, snapshot-pinned compaction, MVCC OCC conflicts, query planner, paginated cursors, atomic batching, idempotency deduplication, and rate-limited drain). Passing requires 100% pass across all hidden tests, strict TypeScript hygiene, and zero regressions.
- **Standardized medium reasoning and live partner simulation:** All harnesses ran at medium reasoning across `single` (zero hooks or MCP tools) and `taken` (supportive live partner check-ins generated by DeepSeek v4.1 Flash with zero coding hints and zero scripted fallbacks) inside isolated temporary home/config sandboxes.
- **Model coverage:** Gemini 4 Neon (`antigravity`, 4 live taken trials paired with 4 cached medium-reasoning solo baselines), Claude Sonnet 5.5 (`claude`, 8 live trials), and DeepSeek v4.1 Flash (`omp`, 8 live trials) completed 24/24 trials with zero runner errors; Codex (`gpt-6.2-astra`) resets December 18.

</details>
