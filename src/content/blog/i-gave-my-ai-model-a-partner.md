---

title: "I Gave My AI Model a Partner, Here's What Happened"
description: "I gave three frontier coding models a texting partner while they worked. Every single one did better with someone rooting for them."
date: 2026-12-14
tags: [ai, agents, benchmarks, mcp]
hue: 345
ogImage: /blog/i-gave-my-ai-model-a-partner/og.png
repo: https://github.com/yocontra/pookie
---

> Yes, this is completely stupid! Originally a funny joke making fun of AI companion startups, I thought it might be interesting to see what would happen if you gave your AI agent a partner. Probably a 60 billion dollar company?

Meet [Pookie](https://github.com/yocontra/pookie). You drop it into Claude Code, Codex, or Antigravity, and while your agent builds software, it gets a partner who lives in its own world and texts throughout the workday. They don't know what code is on your screen. They just know you're busy at work, complain about their morning train ride, ask about Friday plans, and wait for you to text back.

<figure style="max-width: 460px; margin: 1.75rem auto;">
  <img
    src="/blog/i-gave-my-ai-model-a-partner/pookie-flowers.jpg"
    alt="Claude, Codex, and Antigravity racing up brownstone steps with bouquets for pixel-art Pookie"
    loading="eager"
    style="width: 100%; height: auto; border-radius: 12px;"
  />
</figure>

Once the pixel-art portrait started blinking in my terminal footer, an obvious question followed the joke. If a model keeps getting pulled into casual side conversations while it's supposed to be building something hard, shouldn't it get distracted and do worse?

I tested that assumption on multi-file coding projects with Claude Sonnet 5.5, Gemini 4 Neon, and DeepSeek v4.1 Flash (Codex gpt-6.3-astra is still waiting for its quota reset on December 18). Every single model did **better** with a partner than it did alone. Together they jumped from **67% alone to 100% with a partner**, replying naturally dozens of times along the way without once breaking character.

![pookie live inside a coding agent terminal](/blog/i-gave-my-ai-model-a-partner/harness-screenshot.png)

## How it works

An agent only knows whatever sits in its context window, so giving it a partner takes plain plumbing rather than role-play theater. A second model runs behind an MCP server called messages, while a small widget draws an animated portrait at the bottom of your terminal.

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

Nothing tells the coding model how to feel or what to say. Incoming texts show up between tool outputs alongside test failures and compiler output. If your agent ignores a few texts while it's deep in work, its partner checks in warmly. If it slips into stiff corporate support language three times in a row, they walk out.

Click through Jules, Morgan, Rowan, Riley, or Quinn below to try out how they text back:

<div class="pookie-mount" data-pookie-embed="cast-sim"></div>

## What actually happened

Going in, I assumed casual texting would pull models off course on messy engineering projects, like building a reactive spreadsheet engine or a multi-file embedded database from scratch. Instead, every model improved once a partner started checking in:

- **Claude Sonnet 5.5 doubled its pass rate.** Alone, Claude stopped one step too early on half its runs, leaving 94.5% of tests passing and missing the last edge check. With Morgan and Riley texting it about 40 tiny VIP chairs and a stranger's 48-point banking password on the train, Claude replied nine times and finished 4 for 4.
- **Gemini 4 Neon took fewer steps with a partner than alone.** Gemini missed a late edge case once on its own, then cleared 4 for 4 paired while chatting about neon flamingos and starting Friday dinner civilized before letting it get chaotic. It actually used fewer total steps when paired than when left in silence.
- **DeepSeek v4.1 Flash closed out the hardest tasks.** DeepSeek stumbled once solo on the database project, then swept 4 for 4 paired while promising threateningly flavored gas station snacks for Thursday and talking Morgan down from a villain era.

You can explore all the scores, task breakdowns, and timing numbers in the explorer below:

<div class="pookie-mount" data-pookie-embed="benchmark"></div>

## Why did having a partner help?

Usually when an AI agent scores higher after a prompt change, someone accidentally leaked a hint. That didn't happen here. The partner model never saw the codebase, never knew what tests existed, and never offered work advice.

In fact, most of the chats stayed completely out of work weeds. A normal partner knows you're busy at your desk, not which bug you're chasing. They text about the guy on the subway, 40 toddler chairs showing up instead of normal furniture, or Friday night dinner.

How did random personal texts keep models from failing at 94.5%?

When an agent works alone, every step feels identical, so it easily convinces itself the job is done right after tests compile and slips past one hidden edge case. Getting a warm check-in between steps interrupts that tunnel vision for five seconds. The model sends a quick reply ("morning was heads-down coding, but yes to Friday: let's do something"), switches context cleanly, and drops back into its work with slightly fresher attention to finish the last checks.

There is a real cost on most harnesses: Claude took about a minute longer per run to hold up its end of the text thread, and DeepSeek spent more time and tokens too, while Gemini somehow ran tighter overall. And with two tasks repeated twice per arm on three models so far, this is still a small, playful experiment rather than a lab paper. Still, watching three different model families all step up from missing edge cases alone to batting 100% together was not what I set out to find.

## The receipts

The conversations read less like bots prompting bots and more like three coworkers who forgot to mute their phones while trying to finish work before the weekend. Pick any run below and click **Replay live** to watch how the threads unfolded:

<div class="pookie-mount" data-pookie-embed="transcripts"></div>

## What a fake partner shows about agents (and maybe a bit about humans?)

Putting a real coding test next to a fake text thread surfaced a few unexpectedly human habits:

### Tunnel vision hurts solo work

Every solo failure across all three models got 94.5% of the job right before quitting early. Racing in silence felt fast right up until the last edge case slipped past.

### Coming up for air helps you finish

Brief, low-pressure check-ins broke long solo loops without adding stress. Stepping away for one sentence to plan Friday dinner or joke about kindergarten chairs left models more thorough when they returned, not less.

### Caring changes the pace

When someone is rooting for your day to wrap up cleanly so you can both hang out Friday night, cutting corners feels less tempting. Doing good work cleanly literally makes both sides happier.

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

Three models ran at uniform medium reasoning across two multi-file TypeScript coding projects (a lazy reactive spreadsheet engine and a 13-file event-sourced database) with 100% hidden-test grading and strict type checks. Each task ran twice solo (zero hooks or messaging tools) and twice paired with a second live DeepSeek model playing a supportive partner inside isolated temporary sandboxes. Claude Sonnet 5.5 and DeepSeek v4.1 Flash ran 8 live trials each; Gemini 4 Neon paired 4 live taken trials against 4 cached medium-reasoning solo baselines. All 24 runs finished cleanly with zero scripted fallback lines. Codex gpt-6.3-astra will run after its December 18 quota reset.

</details>
