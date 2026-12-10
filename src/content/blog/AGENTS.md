# Writing Blog Posts on contra.io

Posts live in `src/content/blog/` as either `.md` (plain Markdown) or `.mdx` (Markdown + interactive components). The filename becomes the URL slug (`/blog/<slug>/`).

## Directory & Assets

- Post file: `src/content/blog/<slug>.md` or `src/content/blog/<slug>.mdx`
- Static assets for a post: `public/blog/<slug>/...` — reference them with root-relative paths like `/blog/<slug>/diagram.png`
- This file (`AGENTS.md`) and `CLAUDE.md` are excluded from the content collection glob in `src/content.config.ts`.

## Anti-Slop Policy (Mandatory)

Every post in `src/content/blog/` **must** read like a real engineer talking to peers and makers, never like AI-generated filler.

1. **Always run `humanizer` before finishing any post.** Apply `/Users/contra/.agents/skills/humanizer/SKILL.md` across the entire file (title, description, prose, and captions) before committing.
2. **Pass Vale prose linting (`scripts/vale-lint.sh`).** Configured in `.vale.ini` with rules in `styles/Blog/` (`Filler`, `Wordiness`, `AISlop`, `EmDash`) plus `write-good`, and enforced in `bun run check:static`, `.githooks/pre-push`, and CI.
3. **Hard style rules:**
   - **No AI vocabulary or templates:** no `delve`, `pivotal`, `landscape`, `game-changer`, `seamlessly`, `utilize`, `table stakes`, `unlock`, `simply`, `obviously`, `it's not just X, it's Y`, or `in this post, we will...`.
   - **No em-dashes (`—`) in prose.** Use periods, commas, parentheses, or colons instead.
   - **No project source file paths or line numbers in blog prose:** never cite internal repo files or line numbers (such as `src/foo.c`, `api/src/bar.ts`, or `line 42`) when writing about projects. Describe subsystems, behaviors, and ideas instead, and let the `repo` button link readers to the source.
   - **Keep inline code sparse:** reserve inline backticks for runnable shell commands, flags, and exact syntax where raw characters matter (such as `` `0x00RRGGBB` `` or `` `POST /gists` ``). Write numbers, HTTP verbs, domain names, tool/symbol names, and UI labels in plain English so prose reads cleanly instead of looking like inline code dumps.
   - **Keep `description` within 150 characters** so auto-generated `/blog/og/<slug>.png` cards fit cleanly without truncation.
   - **Prefer concrete facts over hype:** exact commands, frame timings, byte sizes, live demo links, and honest trade-offs.

## Frontmatter Reference

```yaml
---
title: Post title
description: One-sentence summary shown on cards, standfirst, RSS, and Open Graph.
date: 2026-12-09
updated: 2026-12-12 # optional
tags: [systems, webgpu, tooling]
hue: 150 # optional oklch hue (0–360) to tint the article ambient glow, accents, and cards
cover: /blog/my-post/cover.webp # optional hero cover image at top of the post
coverAlt: Descriptive alt text for the cover image
coverCaption: Optional caption under the cover image
ogImage: /blog/my-post/og.png # optional override for the auto-generated /blog/og/<slug>.png card
repo: https://github.com/yocontra/my-project # optional (recommended); renders the standard "See the code" button
repoLabel: See the code # optional button label override
demo: /experiments/out-west/ # optional live demo link rendered beside the repo button
demoLabel: Try live demo # optional demo button label
toc: true # optional (default true); sticky TOC auto-hides if fewer than two ## / ### headings
draft: false # optional (default false); omitted from build + RSS when true unless unlisted is also true
unlisted: false # optional (default false); omits post from /, /blog/, RSS, and sitemap while keeping its direct URL buildable with noindex
---
```

Keep frontmatter formatting clean: when using `.md` files, Biome formats YAML fences with a blank line after the opening `---` and before the closing `---` (or run `biome format --write src/content/blog/<slug>.md`). `.mdx` files are ignored by Biome and validated by `astro check` and `tsrs`.

---

## Automatic Features (Every Post)

Even in plain `.md` posts without imports, the blog engine ([blog-ui.ts](file:///Users/contra/Projects/contra.github.io/src/lib/blog-ui.ts) and [blog.css](file:///Users/contra/Projects/contra.github.io/src/styles/blog.css)) automatically applies:

1. **960px (`60rem`) reading stage & breakout grid**: Article body text fills the full `60rem` (`960px`) column cleanly, while code frames, figures, tables, and visual widgets expand to `72rem` / `84rem` when TOC is off or fewer than two headings exist.
2. **Standard "See the code" repo button**: Set `repo` in frontmatter to render a top GitHub repo button and footer link automatically (plus optional `demo` button for live playable apps).
3. **Code frames**: Fenced code blocks get Shiki `github-dark-default` highlighting, a header bar with language badge, and a working `Copy` button.
4. **Image zoom lightbox**: Any image inside `.prose` (unless wrapped in a link or `BeforeAfter` or marked `zoom={false}`) opens in a blurred full-resolution `<dialog>` modal on click or `Enter`/`Space`.
5. **Heading anchors**: `##` and `###` headings get clickable `#` permalink anchors on hover/focus.
6. **Responsive tables**: Markdown tables automatically wrap in a horizontal scroll container on narrow screens.
7. **Scroll-driven reading progress & TOC scrollspy**: Top progress bar + sticky right-hand table of contents on `>= 82rem` viewports.
8. **Automatic Open Graph social previews**: Every post automatically gets a `1200×630` PNG card at `/blog/og/<slug>.png` rendered at build time with `takumi-js` using the post's `hue`, title, description, tags, date, and reading time (or set `ogImage` in frontmatter to override it).

---

## Rich MDX Component System (`src/components/blog/`)

Use `.mdx` when a post needs rich visuals, comparisons, benchmarks, tabs, or interactive embeds. Import only the components you use at the top of the `.mdx` file (right below the closing `---`):

```mdx
import Figure from '~/components/blog/Figure.astro'
import BeforeAfter from '~/components/blog/BeforeAfter.astro'
import Compare from '~/components/blog/Compare.astro'
import Callout from '~/components/blog/Callout.astro'
import CodeFrame from '~/components/blog/CodeFrame.astro'
import CodeGroup from '~/components/blog/CodeGroup.astro'
import CodeTab from '~/components/blog/CodeTab.astro'
import Gallery from '~/components/blog/Gallery.astro'
import Stats from '~/components/blog/Stats.astro'
import BarChart from '~/components/blog/BarChart.astro'
import Steps from '~/components/blog/Steps.astro'
import Details from '~/components/blog/Details.astro'
import Embed from '~/components/blog/Embed.astro'
```

Most visual components accept `width?: 'prose' | 'wide' | 'full'` (default `'wide'`). On posts without a TOC, `'wide'` breaks out to `68rem` and `'full'` breaks out to `80rem`.

### 1. `<Figure>` — Images and looping videos

Props: `src`, `alt`, `caption?`, `credit?`, `width?` (`'prose' | 'wide' | 'full'`), `video?` (`boolean`), `autoplay?` (`boolean`, default `true`), `zoom?` (`boolean`, default `true`), `border?` (`boolean`, default `true`).

```mdx
<Figure
  src="/blog/my-post/pipeline.webp"
  alt="Render graph before and after culling"
  caption="Frame render graph after merging shadow passes."
  width="wide"
/>

<Figure
  src="/blog/my-post/demo.mp4"
  alt="Real-time shader loop"
  caption="60 FPS capture in Safari WebGPU."
  video
/>
```

### 2. `<BeforeAfter>` — Interactive drag/keyboard image comparison slider

Props: `before`, `after`, `beforeAlt`, `afterAlt`, `beforeLabel?` (default `'Before'`), `afterLabel?` (default `'After'`), `caption?`, `initial?` (`0–100`, default `50`), `width?`.

```mdx
<BeforeAfter
  before="/blog/my-post/old-render.png"
  after="/blog/my-post/new-render.png"
  beforeAlt="Flat unlit pass"
  afterAlt="PBR pass with screen-space ambient occlusion"
  beforeLabel="Flat"
  afterLabel="PBR + SSAO"
  caption="Drag the divider to inspect shadow contact around the porch posts."
  initial={45}
/>
```

### 3. `<Compare>` — Side-by-side panels (code, text, or visuals)

Props: `leftTitle?` (`'Before'`), `rightTitle?` (`'After'`), `leftTone?` (`'neutral' | 'bad' | 'good' | 'accent'`, default `'bad'`), `rightTone?` (default `'good'`), `caption?`, `width?`. Use named slots `slot="left"` and `slot="right"`.

````mdx
<Compare leftTitle="Before (122s serialized)" rightTitle="After (parallel workers)" caption="Splitting workerd tests">
  <div slot="left">

```ts
await runReservationTest()
await runSessionTest()
await runLeaseTest()
````

  </div>
  <div slot="right">

```ts
// Runs in separate Bun workers concurrently
bun test --parallel=5
```

  </div>
</Compare>
```

### 4. `<Callout>` — Highlighted notes, warnings, TL;DRs

Props: `kind?: 'note' | 'tip' | 'warn' | 'danger' | 'tldr' | 'quote'` (default `'note'`), `title?`.

```mdx
<Callout kind="tldr">
Splitting one monolithic test file and caching Bun shaved CI runtime from 11m down to ~3m.
</Callout>

<Callout kind="warn" title="Minifier trap">
Keep `animation-timeline` in a higher-specificity rule so CSS minifiers do not fold it into `animation`.
</Callout>
```

### 5. `<CodeFrame>` — Named file header, badge, and copy button

Props: `title?`, `lang?`, `badge?`, `caption?`, `width?`.

````mdx
<CodeFrame title="src/lib/hero/index.ts" lang="ts" badge="WebGPU">

```ts
export async function mountHero(canvas: HTMLCanvasElement) {
  return (await createWebGPU(canvas)) ?? createWebGL2(canvas)
}
````

</CodeFrame>
```

### 6. `<CodeGroup>` + `<CodeTab>` — Tabbed code switcher

Props on `CodeGroup`: `labels: readonly string[]`, `width?`.
Props on `CodeTab`: `label: string`, `active?: boolean` (set `active` on the first tab).

````mdx
<CodeGroup labels={['Bun', 'npm', 'pnpm']}>
  <CodeTab label="Bun" active>

```bash
bun add @astrojs/mdx
````

  </CodeTab>
  <CodeTab label="npm">

```bash
npm install @astrojs/mdx
```

  </CodeTab>
  <CodeTab label="pnpm">

```bash
pnpm add @astrojs/mdx
```

  </CodeTab>
</CodeGroup>
```

### 7. `<Gallery>` — Single-row zoomable image strip

Props: `cols?: 2 | 3` (default `2`), `compact?: boolean` (centers snug portrait screenshots), `maxHeight?: string` (default `34rem`, or `30rem` when `compact`), `caption?`, `width?`.

```mdx
<Gallery cols={3} caption="LOD levels from left to right: LOD0, LOD1, LOD2.">
  ![LOD0](/blog/my-post/lod0.webp)
  ![LOD1](/blog/my-post/lod1.webp)
  ![LOD2](/blog/my-post/lod2.webp)
</Gallery>
```

### 8. `<Stats>` — Big display metric cards

Props: `items: { label: string; value: string; delta?: string; tone?: 'accent' | 'good' | 'bad' | 'neutral'; note?: string }[]`, `width?`.

```mdx
<Stats
  items={[
    { label: 'Pass Rate', value: '91.7%', delta: '-6.3pp', tone: 'bad', note: 'With partner + ex' },
    { label: 'CI Wall Time', value: '2m 40s', delta: '-75%', tone: 'good', note: 'Parallel static + test' },
    { label: 'Bundle Size', value: '18.4 KB', delta: 'gzip', tone: 'neutral' },
  ]}
/>
```

### 9. `<BarChart>` — Clean horizontal comparison bars

Props: `title?`, `items: { label: string; value: number; display?: string; highlight?: boolean }[]`, `max?`, `unit?`, `caption?`, `width?`.

```mdx
<BarChart
  title="Static Check Duration (lower is better)"
  unit="s"
  items={[
    { label: 'Unscoped astro check', value: 28.4 },
    { label: 'Scoped tsconfig.astro.json', value: 12.5, highlight: true },
    { label: 'tsrs --noEmit', value: 0.7, highlight: true },
  ]}
/>
```

### 10. `<Steps>` — Numbered vertical walkthrough

Wrap either an ordered list or `###` subheadings:

```mdx
<Steps>
1. **Sync content types** with `astro check --tsconfig tsconfig.astro.json`.
2. **Run static checks** across Biome, Oxlint, Oxfmt, and `tsrs`.
3. **Build static output** into `dist/` and validate with `prepare-pages-artifact.ts`.
</Steps>
```

### 11. `<Details>` — Collapsible raw logs, schemas, or deep dives

Props: `summary: string`, `open?: boolean`.

````mdx
<Details summary="Raw benchmark JSON output">

```json
{ "trials": 144, "single": 97.9, "taken": 93.8, "complicated": 91.7 }
````

</Details>
```

### 12. `<Embed>` — Framed interactive demo or experiment iframe

Props: `src: string`, `title: string`, `openHref?: string` (defaults to `src` for the header `Open ↗` link), `aspect?` (default `'16 / 10'`), `caption?`, `width?`, `clickToLoad?: boolean` (defers loading until clicked), `poster?: string`, `posterAlt?: string`, `launchLabel?: string` (default `'Launch'`), `launchNote?: string`.

```mdx
<Embed
  src="/experiments/flow/"
  title="Flow shader playground"
  aspect="16 / 9"
  caption="Live WebGPU/WebGL2 shader running inside the article."
/>
```

---

## How to Write a Great Post Here

- **Lead with the thesis and concrete stakes** in the first two paragraphs. If there is a surprising finding, benchmark, or visual, put a `<Stats>` strip, `<Callout kind="tldr">`, or `<Figure>` high up in the post.
- **Keep prose tight and specific.** Write short, concrete paragraphs; name exact commands, numbers, shaders, and trade-offs. Avoid throat-clearing ("In this blog post, we will explore...") and stacked filler.
- **Break up walls of text.** Alternate 2–4 paragraphs of narrative with a `CodeFrame`, `Compare`, `BeforeAfter`, `BarChart`, or `Figure`.
- **Pick a fitting `hue`.** `150` matches the site's signature green; `25` works for warm/out-west pieces; `210`–`240` for systems/CSS; `345` for punchy experimental posts.
- **Verify locally before pushing**:
  - `scripts/vale-lint.sh`
  - `bun test tests/blog.test.ts`
  - `bun run check:static`
  - `bun run build` and preview at `http://localhost:4321/blog/<slug>/` via `bun dev` or `bun run preview`.
