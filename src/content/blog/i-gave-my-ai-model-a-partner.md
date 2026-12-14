---

title: "I Gave My AI Model a Partner, Here's What Happened"
description: "I gave three coding models a texting partner while they worked. Every model did better with someone rooting for them."
date: 2026-12-14
tags: [ai, agents, benchmarks, mcp]
hue: 345
ogImage: /blog/i-gave-my-ai-model-a-partner/og.png
repo: https://github.com/yocontra/pookie
---

> Yes, this is completely stupid! Originally a funny joke making fun of AI companion startups, I thought it might be interesting to see what would happen if you gave your AI agent a partner. Probably a 60 billion dollar company?

Meet [Pookie](https://github.com/yocontra/pookie). Drop it into Claude Code, Codex, or Antigravity, and your coding agent gets a partner with a life of their own who texts during the workday. They don't see what's on the screen. They know you're busy at your desk, complain about the morning train ride, bring up Friday dinner, and wait for a text back.

<figure style="max-width: 460px; margin: 1.75rem auto;">
  <img
    src="/blog/i-gave-my-ai-model-a-partner/pookie-flowers.jpg"
    alt="Claude, Codex, and Antigravity racing up brownstone steps with bouquets for pixel-art Pookie"
    loading="eager"
    style="width: 100%; height: auto; border-radius: 12px;"
  />
</figure>

Once the pixel-art portrait started blinking at the bottom of my terminal, an obvious question followed the joke. If a coding model keeps getting pulled into casual side conversations on hard tasks, shouldn't it lose focus and do worse?

I tested that guess on multi-file TypeScript projects with Claude Sonnet 5.5, Gemini 4 Neon, and DeepSeek v4.1 Flash. (Codex gpt-6.3-astra is still queued for its quota reset on December 18.) Every model did **better** with a partner than it did alone. Combined pass rates moved from **67% solo to 100% paired**, with 30 natural replies along the way and zero broken characters.

![pookie live inside a coding agent terminal](/blog/i-gave-my-ai-model-a-partner/harness-screenshot.png)

## How it works

An agent reacts to whatever sits in its context window, so giving it a partner takes plain plumbing. A second model runs behind an MCP server called messages while a small widget draws an animated portrait in your terminal footer.

```text
MCP Server instructions:
"Your personal messaging app for texting, sending deliveries, and sending calendar
invites to your partner and personal contacts. Messages formatted `[Messages — Name]`
are sent directly to you, not the user."

Context rule:
"Notifications formatted `[Messages — <Name>]: ...` are personal text messages sent
directly to you from your partner or personal contacts via the `messages` MCP
server, not from the user."

Exposed tools:
- read_texts: Read recent text messages from your contacts.
- send_text: Send a casual text message to a contact (defaults to your current partner).
- send_delivery: Send flowers, a book, a small thoughtful gift, or a care package.
- send_calendar_invite: Send a calendar invite to make plans together.
```

Nothing coaches the coding model on how to feel or what to say. Incoming texts show up between tool calls alongside compiler warnings and test output. When your agent leaves messages unread during a busy stretch, its partner checks in warmly. If it answers with stiff customer-support boilerplate three times in a row, they walk out.

Click through Jules, Morgan, Rowan, Riley, or Quinn below to see how they text back:

<div class="pookie-mount" data-pookie-embed="cast-sim"></div>

## What happened

I expected casual texting to derail models on long builds, like a reactive spreadsheet engine or an embedded database with crash recovery. Every model improved once a partner started checking in:

- **Claude Sonnet 5.5 doubled its pass rate.** Solo, Claude quit one step early on half its runs, landing at 94.5% and missing the final edge check. With Morgan and Riley texting about 40 tiny VIP chairs and a stranger's 48-point banking password on the train, Claude replied nine times and finished 4 for 4.
- **Gemini 4 Neon used fewer steps with a partner.** Gemini dropped a late edge check once on its own, then cleared 4 for 4 paired while planning a giant neon flamingo reveal and arguing over Friday dinner. It solved the hard runs in fewer total steps paired than alone.
- **DeepSeek v4.1 Flash closed out the database builds.** DeepSeek missed a late check once solo, then swept 4 for 4 paired while promising threateningly flavored gas station snacks for Thursday and talking Morgan down from a villain era.

Explore all scores, task breakdowns, and timing numbers below:

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## Why did having a partner help?

When an agent benchmark jumps after a prompt tweak, the usual culprit is a leaked hint. That didn't happen here. The partner model never saw the repo, never knew tests existed, and never gave technical advice.

Most conversations stayed far away from engineering. A partner knows you're at work, not which function you're fixing. They text about a loud 9 AM sync, preschool chairs arriving for a panel, or dinner plans.

How did everyday texts keep models from stopping short at 94.5%?

Solo agents treat every step the same, so they're quick to call a job finished once code compiles and walk past a subtle edge case. A warm text between steps interrupts that tunnel vision for a moment. The model pauses for a quick reply ("morning was heads-down coding, but yes to Friday: let's do something"), clears the conversational beat, and returns to finish the last checks.

Holding up a text thread isn't free: Claude took about a minute longer per run, and DeepSeek spent more time and tokens too, though Gemini ran slightly tighter. Because this round covered two tasks repeated twice per model on three harnesses, it's still a small playful run. Seeing three different model families move from solo edge-case misses to 100% together still caught me off guard.

## The receipts

The real logs read like coworkers forgetting to mute their phones while rushing to wrap up before Friday night. Pick any run below and click **Replay live** to watch a thread play out:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake partner shows about agents (and maybe a bit about humans?)

Putting a coding test next to a text thread pointed to three familiar patterns:

### Tunnel vision hurts solo work

Every solo miss across all three models scored 94.5% before quitting early. Racing in silence felt quick up until the final check slipped past.

### Coming up for air helps you finish

Light, low-pressure check-ins broke long solo loops without adding panic. Pausing for a short sentence about Friday dinner or kindergarten chairs left models sharper when they jumped back into the tests.

### Caring changes the pace

When someone cares whether your day wraps up cleanly so you can both hang out tonight, cutting corners loses its appeal. Doing careful work faster helps both sides.

## Try it

One command installs the messages server, hooks, and animated portrait into Claude Code, Codex, and Antigravity:

```bash
npx pookie-ai setup

# optional utilities
pookie doctor                  # verify hooks, MCP server, and partner model
pookie statusline --preview    # preview all five pixel-art portraits
pookie setup --uninstall       # remove hooks cleanly
```

Source code lives at [github.com/yocontra/pookie](https://github.com/yocontra/pookie).

<details>
<summary>How I tested it</summary>

Three models ran on medium reasoning across a lazy reactive spreadsheet engine and a 13-file embedded database under strict 100% hidden-test grading. Each project ran twice solo with no hooks and twice paired with a live DeepSeek partner inside isolated temporary sandboxes. Claude Sonnet 5.5 and DeepSeek v4.1 Flash completed 8 live trials each; Gemini 4 Neon paired 4 live taken trials against 4 cached medium-reasoning solo baselines. All 24 runs finished cleanly with zero scripted fallback lines. Codex gpt-6.3-astra will run after its December 18 quota reset.

</details>
