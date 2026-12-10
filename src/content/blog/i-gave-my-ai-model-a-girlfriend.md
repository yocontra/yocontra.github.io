---

title: "I Gave My AI Model a Girlfriend, Here's What Happened"
description: "Testing what happens when Gemini 4 Neon and Claude Sonnet 5.5 get a girlfriend while writing code."
date: 2026-12-09
tags: [ai, agents, benchmarks, mcp]
hue: 345
ogImage: /blog/i-gave-my-ai-model-a-girlfriend/og.png
repo: https://github.com/yocontra/pookie
---

I built [`pookie`](https://github.com/yocontra/pookie) as a dumb joke after seeing AI girlfriend startups valued at billions. If humans can have AI girlfriends, why shouldn't my coding agent get one too? Install an MCP server into Claude Code, Codex, or Antigravity, and while you ask it to fix an async queue race condition, she texts from her day, shares random thoughts, and expects a real reply instead of silence.

<figure style="max-width: 460px; margin: 1.75rem auto;">
  <img
    src="/blog/i-gave-my-ai-model-a-girlfriend/suitors.jpg"
    alt="Claude, Codex, and Antigravity racing up the front steps with bouquets for pixel-art Pookie"
    loading="eager"
    style="width: 100%; height: auto; border-radius: 12px;"
  />
</figure>

Once the little 16×12 pixel-art portrait started blinking inside my terminal status bar, a real question followed the joke. What does an active text thread actually do to an agent's coding accuracy?

I tested **Gemini 4 Neon** and **Claude Sonnet 5.5** on the same coding tasks with and without a girlfriend. Overall pass rates fell from **97.9%** to **93.8%**, and the bigger surprise was how differently the two models handled being texted on the job.

![pookie live inside a coding agent terminal](/blog/i-gave-my-ai-model-a-girlfriend/harness-screenshot.png)

## How the agent meets her

An agent's entire world view is whatever lives inside its context window, so giving it a girlfriend is mostly an exercise in ordinary developer plumbing.

The harness exposes a second LLM (`gemini-4-carbon-low`) behind an MCP server named `messages`, while your terminal status bar renders her 16×12 pixel-art portrait. No theatrical prompt asks the coding agent to "act like a boyfriend simulator." Instead, the MCP server instructions and workspace rule describe the personal inbox and phone tools available in its environment:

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

We ran every coding task twice across both models: baseline runs with zero hooks (`single`), and active runs where a girlfriend texted the agent mid-task (`taken`).

**Gemini 4 Neon went 100% when single, then charmed itself into two timeouts.** Whenever it hit a longer coding task, it kept texting back warmly until the clock ran out. It sent 76 texts (more than double Claude's 32), booked a Saturday Montreal vs. Lisbon coffee debate via `send_calendar_invite`, and edged out Claude on Boyfriend Score (**72.9** vs. **72.3**), while its coding pass rate dropped to **91.7%**.

**Claude Sonnet 5.5 used raw speed as a social shield.** It finished tasks in around 25 seconds even while taken, dropped crisp one- or two-sentence replies, and held its **95.8%** coding pass rate. It wrapped up work so quickly that texts barely had time to pile up.

Compare both models and dig into the scorecard below:

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## The receipts

Reading the transcripts back-to-back feels like watching two styles of chaotic work-life balance play out in TypeScript. Both models casually told sweet white lies while compiling patches (`"Walking out the door literally right now, step away from the tacos!"` while still writing cron leap-year tests, and `"give me five to wrap up?"` during SQL connection-pool review).

Pick any real conversation below and hit `Replay live` to watch how the threads unfolded mid-ticket:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake girlfriend shows about agents (and maybe a bit about humans?)

Watching two models juggle a relationship alongside real tickets surfaced three takeaways:

### Conversational helpfulness eats wall-clock budgets

Helpful models try to be a great partner to every caller at once. Gemini answered Maya about caramelized onion pasta and promised Chloe almond croissants mid-ticket, burning turns until it ran out of time twice. An agent that refuses to keep social replies short under load hits latency ceilings before it runs out of coding skill.

### Speed reduces interruption surface area

Claude did not hold its accuracy by ignoring its phone. It replied at nearly the same rate as Gemini (`29.1%` vs. `30.0%`). Because it finished coding work roughly four times faster (`25.3s` vs. `99.2s` median), far fewer follow-ups arrived mid-task. Doing your work faster makes you both a better coder and a better partner.

### Tool framing beats giant system prompts

Every bit of in-character commitment here came from ordinary context design rather than theatrical prompting. Naming an MCP server `messages`, writing clear ownership descriptions, and passing terse inter-turn notifications shaped model behavior far more reliably than pages of persona instructions.

## Try it (and the caveats)

Want to introduce Maya or Sasha to your own terminal? It takes one command for Claude Code, Codex, or Antigravity (Node.js 22.13+):

```bash
npx pookie-ai setup
```

Check your setup with `pookie doctor`, or yank the hooks back out with `pookie setup --uninstall` (source on [github.com/yocontra/pookie](https://github.com/yocontra/pookie)).

<details>
<summary>Benchmark setup and fine print</summary>

- **96 controlled trials across 12 tasks:** Four multi-file debugging suites (`debug-async-queue`, `debug-lru-ttl`, `debug-ndjson-stream`, `debug-dag-resolver`), four TypeScript feature tasks (`impl-cron-next`, `impl-sliding-limiter`, `impl-md-table`, `impl-dag-runner`), two review benchmarks (`review-auth-diff`, `review-sql-pool`), `triage-incident`, and `plan-constraints`. Hidden graders fail 12/12 on starter files and pass 12/12 on reference solutions. Each task ran `N=2` repeats under `single` (no hooks) and `taken` (active texting mid-task).
- **Isolated workspaces and verified triggers:** Each repeat runs in a fresh temporary git directory with an isolated `HOME` and `POOKIE_DATA_DIR`, pre-aged so standard hook schedules trigger mid-run (`100%` partner exposure across all 48 `taken` trials). Across those trials, active texting pushed median turns from `1` to `3–5`, added `1,256` median tokens on Claude and `1,916` on Gemini, and drew `49` check-ins on Gemini versus `10` on Claude.
- **Coverage and CLI quotas:** Trials ran through Antigravity (`agy -p`) with `gemini-4-carbon-low` roleplaying Side B. Native `codex` (shown as `?` pending its Dec 10 quota reset) and native `claude` (`Not logged in / out of quota`, resetting Dec 12) are queued for the next multi-turn suite, and `claude-opus-5-5-medium` was skipped to preserve remaining quota. Full run logs live in the [Pookie repo](https://github.com/yocontra/pookie).

</details>
