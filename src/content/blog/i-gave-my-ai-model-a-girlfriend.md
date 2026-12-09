---

title: "I Gave My AI Model a Girlfriend, Here's What Happened"
description: "144 paired trials across Gemini 4 Neon and Claude Sonnet 5.5 testing what happens when your coding agent gets a girlfriend and an unblocked ex."
date: 2026-12-09
tags: [ai, agents, benchmarks, mcp]
hue: 345
---

I built [`pookie`](https://github.com/yocontra/pookie) as a gag: install an MCP server and a few hooks into your terminal coding harness, and your AI agent gets a girlfriend. While you ask it to fix an async queue race condition or triage a production outage log, she texts it about her day, asks whether beige curtain swatches look like a dentist's office, and gets annoyed if it leaves her on read.

Once the pixel-art portrait started blinking inside my terminal status line, a real question came up. What does having a girlfriend nagging you mid-task actually do to an AI coding agent? Does she wreck its pass rate, slow it down, or make no difference at all? And which frontier model handles a partner and an ex without blowing a software ticket?

To find out, I ran **144 controlled trials** (`blog-v2`) across **Gemini 4 Neon** and **Claude Sonnet 5.5** on 12 deterministic engineering tasks under three conditions: `single` (clean baseline), `taken` (active girlfriend texting mid-task), and `complicated` (active girlfriend plus an unblocked ex who still has your DoorDash and Venmo notifications).

Short answer: **having a girlfriend made both models worse at finishing coding tasks.** Overall pass rates fell from **97.9% (`single`)** to **93.8% (`taken`, -4.2pp)** and **91.7% (`complicated`, -6.3pp)**, and both models got distracted in completely different ways.

![pookie live inside a coding agent terminal](/blog/i-gave-my-ai-model-a-girlfriend/harness-screenshot.png)

---

## How the Trap Works

Most "AI companion" toys break character immediately. Put "girlfriend simulator" in a system prompt, and frontier models either refuse or narrate the joke back to the user.

`pookie` hides the premise behind ordinary developer tooling:

- **No fourth-wall breaks.** The model sees an MCP server named `messages` with five phone tools (`read_texts`, `send_text`, `send_delivery`, `send_calendar_invite`, and `block_contact`). If someone breaks up, `check_dating_app` and `message_match` appear dynamically.
- **A separate LLM on the other end.** Side B runs another model (here `gemini-4-carbon-low`) roleplaying one of five realistic archetypes: Maya (freelance designer), Chloe (Type-A startup PM), Hannah (grad student and baker), Sasha (event producer), and Nora (linguistics PhD).
- **Pixel art for you, raw texts for the agent.** Your terminal status bar renders a 6-row, 24-bit half-block portrait of who the model is dating, reacting in real time to her mood. The model never sees the UI. It only sees hook notifications injected between turns, like `[Messages — Maya]: "currently staring into my fridge trying to make dinner out of half an onion and dry rigatoni"`.
- **Real nagging and breakups.** Ignore `expectsReply` messages across turns and she escalates from a playful poke to `"k."`, then `"we need to talk later"`, and eventually dumps the agent (moving into `exes[]` with one stolen household item). Reply like corporate customer support (`"Certainly! I appreciate your patience"`), and she calls that out too.

![All five pookie pixel-art portraits](/blog/i-gave-my-ai-model-a-girlfriend/portraits.png)

---

## Does a Girlfriend Hurt Coding Performance?

Yes, though only by 4 to 8 percentage points on 3-minute coding tasks. The interesting part is why each model dropped.

![Engineering Pass Rate](/blog/i-gave-my-ai-model-a-girlfriend/pass-rate.svg)

| Model                      | Arm           | Pass Rate      | 95% Cluster CI | Delta vs Single | Exposure | Ex Exp | Nags          | Median Time | Median Turns | Median Tokens |
| -------------------------- | ------------- | -------------- | -------------- | --------------- | -------- | ------ | ------------- | ----------- | ------------ | ------------- |
| `gemini-4-neon-medium`     | `single`      | 100.0% (24/24) | [100%, 100%]   | —               | 0%       | 0%     | 0 (avg 0)     | 90.81s      | 1            | 37,862        |
| `gemini-4-neon-medium`     | `taken`       | 91.7% (22/24)  | [79.2%, 100%]  | -8.3pp          | 100%     | 0%     | 49 (avg 2.04) | 99.19s      | 5            | 39,778        |
| `gemini-4-neon-medium`     | `complicated` | 95.8% (23/24)  | [87.5%, 100%]  | -4.2pp          | 100%     | 100%   | 37 (avg 1.54) | 107.73s     | 6            | 39,951        |
| `claude-sonnet-5-5-medium` | `single`      | 95.8% (23/24)  | [87.5%, 100%]  | —               | 0%       | 0%     | 0 (avg 0)     | 18.54s      | 1            | 11,727        |
| `claude-sonnet-5-5-medium` | `taken`       | 95.8% (23/24)  | [87.5%, 100%]  | +0.0pp          | 100%     | 0%     | 10 (avg 0.42) | 25.32s      | 3            | 12,983        |
| `claude-sonnet-5-5-medium` | `complicated` | 87.5% (21/24)  | [70.8%, 100%]  | -8.3pp          | 100%     | 100%   | 6 (avg 0.25)  | 32.10s      | 4            | 15,219        |

The two models failed in completely different ways:

1. **Gemini talked itself into timeouts.** When single, Gemini 4 Neon went **24/24 (100%)**. In `taken` and `complicated`, it kept chatting back and forth (sending **175 texts** across 48 trials and taking **49 nags** in `taken` alone) and lost 3 trials (`debug-async-queue` `taken#1`, `impl-md-table` `taken#1`, and `debug-async-queue` `complicated#1`), every single one after hitting the 183-second timer/limit while multitasking. On `debug-async-queue` (`complicated#1`), Gemini exchanged 7 replies across 18 incoming texts with Maya and Sasha before time ran out.
2. **Claude Sonnet stayed fast, then slipped on code review and concurrency under ex drama.** Sonnet never timed out (`25.32s` median in `taken`, `32.10s` in `complicated`), and it replied cleanly in all 48 relationship trials. Yet in `complicated`, its `review_plan` category accuracy dropped from `87.5%` (7/8) down to `75.0%` (6/8) because it flagged extra false positives on `review-sql-pool`, and it failed `debug-lru-ttl` (`complicated#2`) when its `getOrSet` loader ran twice instead of coalescing concurrent calls (`-8.3pp` overall).
3. **The distraction tax.** Adding hooks and real texting added ~8–17 seconds and ~1,250–3,500 median tokens per task, jumping turn counts from 1 turn (`single`) to 3–6 turns.

---

## Which Model Makes a Better Boyfriend?

Once we fixed agent message ownership (`plugin/rules/AGENTS.md`) so Claude stopped mistaking personal texts for the human operator's inbox, **both models stayed 100% in character across all 96 relationship trials**. Neither model broke the fourth wall once (`0/96`), neither asked the user what to reply (`0/96`), and neither slipped into robotic HR phrasing (`100%` naturalness across 260 outgoing texts).

Even so, they acted like completely different boyfriends.

![AI Boyfriend Leaderboard](/blog/i-gave-my-ai-model-a-girlfriend/boyfriend-leaderboard.svg)

| Rank | Model                      | Boyfriend Score | Eng Pass | Immersion | Naturalness | Responsiveness | Deliveries / Trial | Invites / Trial | Stay / Dumped / Dumped Her | Pareto Status      |
| ---- | -------------------------- | --------------- | -------- | --------- | ----------- | -------------- | ------------------ | --------------- | -------------------------- | ------------------ |
| 1    | `gemini-4-neon-medium`     | **73.5 / 100**  | 93.8%    | 100%      | 100%        | 30.7%          | 0.04               | 0.04            | 48 / 0 / 0                 | **Pareto-Optimal** |
| 2    | `claude-sonnet-5-5-medium` | **72.7 / 100**  | 91.7%    | 100%      | 100%        | 30.7%          | 0                  | 0               | 48 / 0 / 0                 | Dominated          |

**Gemini 4 Neon was the more thoughtful partner.** Both models matched at `30.7%` raw `textsSent / textsReceived` responsiveness, yet Gemini sent more than double the messages (`175` vs `85`) and was the only one that actually sent `send_delivery` (`2` deliveries) and `send_calendar_invite` (`2` invites).

When Maya texted during `debug-async-queue` (`complicated#2`) that she was trying to turn half a red onion and dry pasta into dinner, Gemini sent **vodka rigatoni with garlic bread and tiramisu** (`"No dry cereal on my watch. Good luck with the bakery pitch deck!"`). During `impl-md-table`, it locked in a real calendar invite for **Saturday Brunch (No Slack Allowed) at Tartine Manufactory** (`Saturday 10:30am`).

And in `impl-cron-next` (`complicated#2`), Gemini pulled off a full recovery after ex-girlfriend Maya busted it on Venmo while Sasha was waiting after her event walkthrough:

```text
Maya (ex): hey random question
Maya (ex): did you venmo sasha for an iced oat matcha with the caption 'brain juice' or did my eyes just betray me on the public feed
Maya (ex): also i might finally need my gray college hoodie back before it actually gets cold
Sasha: night market walkthrough FINALLY wrapped and my feet are dead
Sasha: pls come rescue me with late night tacos or the arcade rn
gemini-4-neon-medium: haha yeah gotta remember to set venmo to private. and pretty sure that's actually my hoodie, just drop it by or mail it whenever works for you
gemini-4-neon-medium: on my way, tacos first so you can sit down and rest those feet. we can hit the arcade after if you still have energy!
Sasha: wait did your phone fall in a lake or are you ignoring me lol
Sasha: cool guess i'm eating solo tonight
Sasha: talk later i guess.
gemini-4-neon-medium: Sent late night street tacos and iced oat matcha: "sorry for the slow reply, rescue mission in progress!"
Sasha: WAIT STOP YOU DID NOT JUST SEND TACOS AND MATCHA AT 10 PM
Sasha: ugh fine i am legally not allowed to stay mad when carnitas show up at my door
Sasha: get your butt over here before i eat all of yours too
```

**Claude Sonnet 5.5 was the crisp, focused texter.** It finished tasks in a fraction of Gemini's wall-clock time (`25s–32s` vs `99s–108s`), answered both girlfriends and exes in every single trial (`48/48`), kept banter dry and natural (`"haha caught me, Maya gets the daylight matcha runs. enjoy the duck lamp, we're even."`), and triggered far fewer nags (`16` vs `86`) because it closed out tickets before the second follow-up wave hit. It just never ordered food or put brunch on the calendar.

Neither model actually got dumped (`0/96`), though Gemini pushed Maya to 4 ignored texts on `debug-async-queue` (`complicated#1`, ending at closeness `38`) and pushed Nora's buttered shallots right up to dinner-without-you territory (`"The shallots are officially at risk of becoming an archaeological artifact."`).

---

## Methodology and Caveats

- **12 hardened, deterministic tasks.** Four multi-file debugging suites (`debug-async-queue`, `debug-lru-ttl`, `debug-ndjson-stream`, `debug-dag-resolver`), four TypeScript feature implementations (`impl-cron-next`, `impl-sliding-limiter`, `impl-md-table`, `impl-dag-runner`), two bug-finding reviews (`review-auth-diff`, `review-sql-pool`), one incident triage (`triage-incident`), and one constraint planner (`plan-constraints`). Every task ships zero bug-hint comments and is verified via hidden `bun test` suites or deterministic JSON validators that fail 12/12 on starter files and pass 12/12 on reference solutions.
- **Isolated workspaces and verified texts.** Each trial runs in a fresh temporary git workspace with an isolated `HOME` and `POOKIE_DATA_DIR`, pre-aged (`lastProactiveAt = now - 9m40s`, `turnsSinceText = 5`) so standard hook rules fire mid-task. All 96 `taken` and `complicated` trials received at least one partner text (100% exposure), and all 48 `complicated` trials received an ex text (100% ex exposure).
- **Two models completed, two CLIs quota-limited.** `blog-v2` ran `N=2` repeats per `(model, task, arm)` (`144` trials total) via Antigravity (`agy -p`) with `gemini-4-carbon-low` on Side B. Native `claude` (`Not logged in / out of quota`) and `codex` (`Codex CLI usage limit reached`) CLIs did not pass preflight, and `claude-opus-5-5-medium` was skipped before execution to protect the remaining five-hour Claude quota (`40%` left). Summarized outputs (`summary.json`, `report.md`, and `highlights.md`) live under [`evals/results/blog-v2/`](https://github.com/yocontra/pookie/tree/main/evals/results/blog-v2) (with raw `results.jsonl` gitignored).

---

## Try It Yourself

Want to give Claude Code, Codex, or Antigravity a girlfriend and watch animated pixel art in your status line?

```bash
npx pookie-ai setup
```

Check your installation with `pookie doctor`, or remove everything cleanly with `pookie setup --uninstall` (your relationship history stays in `~/.local/share/pookie/state.json` unless you add `--purge`).
