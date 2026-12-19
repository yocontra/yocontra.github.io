# Next Game — Research & Plan

> Superseded for execution by [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) (concept, name/ASO, art options, Rive architecture, mega-swarm milestones).

**Status:** research and planning only. No project scaffolded, no dependencies added, no site code changed.
**Date:** 2026-12-18
**Engine:** Rive CLI `1.15.0` (installed this session at `~/.rive/bin/rive`).

---

## 1. Market research — the top App Store game genre of 2026

### Answer

**Puzzle** — and within it, the growth is in hybrid-casual **Sort / Flow** games
(conveyor loops, color sorting), followed by **Merge-2**. Match-3 and Blast are losing share.

| Source (date)                                          | Finding                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GetAppNiche, US App Store snapshot (2026-12-05)        | **Puzzle = 27.2% of US App Store game revenue (#1)**, 17,214 games, 43 of the 143 games making ≥$1M/mo. Casual 16.3%, Strategy 9.5%. 5 of the top 10 grossing US App Store games are puzzle (Royal Match, Gossip Harbor, Candy Crush Saga, Royal Kingdom, Toon Blast).                                                                      |
| Sensor Tower analysis via Game Dev Wire (2026-12-08)   | Jan–Nov 2026: puzzle revenue **+15%**, downloads +3%, **#1 revenue genre every month since August 2026**. Revenue share 15.5% (2024) → 20.7%; download share 19.3% → 22.5%, **most-downloaded genre of 2026**. Merge-2 **+81%** to $2.7B; Sort tripled to $868M. Every other major genre declined.                                          |
| PocketGamer.biz / AppMagic, H1 2026 (2026-07-16)       | Globally Strategy still #1 ($9.1B, −4% YoY), Puzzle #2 ($7.6B, **+20% YoY**). In the **US**, Puzzle is #1 at $3.6B — more than RPG + Strategy combined; US is 48% of puzzle's global revenue.                                                                                                                                               |
| Sensor Tower Q3 2026 (Nov 2026)                        | Strategy $4.15B (−20% YoY) vs Puzzle $4.14B (+13% YoY) — near tie; opposite directions. Puzzle led downloads (2.59B).                                                                                                                                                                                                                       |
| AppMagic (2026-07-08)                                  | Sort is the 3rd-largest puzzle subgenre by IAP; Sort has the most remaining design space ("each new Sort mechanic creates its own market"). Merge is consolidating around a shrinking set of dominant titles.                                                                                                                               |
| AppMagic Q3'26 hybrid-casual puzzle chart (2026-11-26) | **6 of the top 10 are "flow"/conveyor puzzles** (Pixel Flow!, Yarn Loop, Colony Flow!, Marble Sort!, Jelly Busters, Cube Land). Pixel Flow! $31.3M IAP in Q3; Block Out! $20.7M; Magic Sort! $20.4M; Screwdom $20.3M (3D screw puzzle). Colony Flow! launched June 2026, made $13.7M in Q3, and overtook Pixel Flow! in October by revenue. |

Nuance: "App Store" can mean the **US App Store** (puzzle is #1 outright, 27.2% of revenue)
or **global App Store + Google Play** (strategy was narrowly #1 in H1 2026, but puzzle
has been #1 monthly since August and is the only growing genre). Either way, puzzle is
the genre to build in, and the US App Store is decisively puzzle.

### What the 2026 winners do

- **One-thumb, readable core loop**, short sessions, predictable completion — low
  cognitive load and a sense of control are paying off in 2026.
- **Flow/conveyor sort** (Pixel Flow!, Colony Flow!): units ride a loop around a picture;
  player picks matching blasters/dispensers; auto-resolve keeps the board alive; limited
  slots create tension; the reward is watching the picture get revealed.
- **Sort** (Block Out!, Magic Sort!, Hexa Sort): moving colored blocks between
  storage/exits; 3D variants are winning (Screwdom took screw puzzles from 2D to 3D).
- **Merge-2** (Gossip Harbor, Merge Mansion): biggest revenue subgenre with Match-3, but
  content-heavy (story, hundreds of items, live ops) and dominated by incumbents.
- Meta that works in hybrid-casual: level progression, win-streak events, limited lives,
  fail offers (Pixel Flow!'s $5.99 fail offer = 25.7% of its App Store IAP).

---

## 2. Concept directions (pick one)

Given the brief — **extreme photorealism**, built with **Rive**, shipped as an experiment
on this site — three concepts fit the market evidence.

### A. Photoreal Flow / Conveyor Sort — **recommended**

"Pixel Flow, but the picture in the middle is a photoreal macro diorama."

- A conveyor loop wraps a photoreal hero object/diorama. Colored units made of real
  materials (amber resin, glass, ceramic, brushed steel, marble) ride the loop.
- Player taps the matching dispenser/socket; units stream into the matching cluster/gate;
  cleared layers flow into the centerpiece and **physically assemble/reveal it**.
- Limited dock slots + auto-resolve cascades create planning tension; each level ends with
  a completed photoreal hero shot.
- Why this one:
  - Matches the strongest 2026 signal: flow/conveyor = 6 of top 10 hybrid-casual puzzles;
    proven scalability (Pixel Flow!, Colony Flow!).
  - Deterministic 2D/2.5D rules — easy to test, seed for daily play, parallelize.
  - Fits Rive's strengths: state machines, view-model data binding, GPU shaders, 2D/3D
    canvas. Photoreal materials (glass refraction, metal speculars, caustics, macro DOF,
    bokeh) are where "extreme photorealism" reads best.

### B. Photoreal 3D Deconstruction / Screw Puzzle

- Rotate a photoreal assembly (camera, watch, espresso machine, clockwork mechanism) and
  unscrew bolts in color order into limited slots. Real PBR metals/plastics/rubber.
- Proven by Screwdom ($20.3M in Q3'26) taking the mechanic from 2D to 3D.
- Highest photorealism ceiling, **highest technical risk**: true 3D models, PBR lighting,
  picking/raycasting and phone performance inside Rive's GPU canvas.

### C. Photoreal Merge-2

- Grid merge of photoreal objects into upgraded items in a cozy photoreal setting.
- Merge-2 grew 81% to $2.7B in 2026 and is the biggest revenue pocket alongside Match-3.
- Easiest Rive fit (2D + pre-rendered photoreal assets), but the heaviest content load
  (items, story, economy) and the most consolidated incumbent market.

**Recommendation:** A, borrowing B's material realism (dynamic lights, real reflections)
and C's collection satisfaction (completed diorama gallery).

---

## 3. Rive technical research

### CLI and authoring model

- Installed: `rive 1.15.0` at `/Users/contra/.rive/bin/rive`; added to `~/.zshrc` PATH.
  `rive doctor`: version/update/live-link/iOS/Android/wamrc all OK, **`auth: Not logged in`**.
- A project is any folder with `rive.yaml`; everything else is discovered by extension:
  - `.rml` — Rive Markup Language scene. **Edit directly; never generate with a script**
    (a generator drops editor ids and edits). Multiple files compile as one document.
  - `.luau` — Luau scripts (default `scripting: bytecode`).
  - `.as` — AnimaScript scripts (requires `scripting: wasm`). **~30x faster per-frame math
    than Luau, ~12x faster setup**; use for heavy loops/crowds/3D. `rive port` converts
    Luau → AnimaScript.
  - `.wgsl` — shaders (compiled to RSTB).
  - `.png/.jpg/.jpeg/.webp` images (declared with `<ImageAsset>`), `.ttf/.otf` fonts,
    `.wav/.mp3/.flac` audio.
  - Anything else = blob asset (`<BlobAsset>`), e.g. `.glb` meshes / packed vertex data.
- Authoring checks:
  - `rive <dir> --verify` — compile check (no file written); run after every edit.
  - `rive inspect --summary` — resolved scene + problems (e.g. `no-default-state-machine`).
  - `rive <dir> --screenshot=out.png --advance=1 [--viewport=WxH] [--data=vm/prop=value] [--pointer=click@x,y]`
    — headless render and input proof.
  - `rive <dir> --test` — runs `Tests` scripts (exit 6 on failure).
  - `rive <dir> --bench=N` — frame timings + WASM memory growth.
  - `rive <dir>` — live preview window, watches for edits (open only when asked to watch).
  - `rive docs`, `rive docs --search <text>`, `rive schema` — offline authoring docs and
    type lookup. `rive samples` — runnable examples (incl. `mesh_skin_as` for skinned GLB
    in 3D, `tests_demo`, `pointer_reactive`, `input_demo`).

### Rendering capabilities

- Rive does **2D vector/raster graphics, state machines, view models/data binding, audio,
  scripting, WGSL shaders, and real 3D** (docs: "Rive draws real 3D"):
  - script draws into a GPU canvas (`context.gpuCanvas()`), with WGSL pipelines, depth
    buffers, stencil, textures; `Mat4.perspective` / `lookAt` cameras.
  - Meshes/skins ship as blobs (`.glb` or packed `.bin`), read via blob assets.
  - Live artboards can be textures inside a 3D scene (screens, HUDs, signs).
  - 3D is drawn by a script on GPU canvas — no scene-graph markup; expect to write the
    renderer (AnimaScript + WGSL).
- Gotchas that silently break things: an artboard without a `defaultStateMachineId` receives
  no data binds and no pointer input (animations still play, masking the bug); `--verify`
  proves compile only, never render/behavior; every layer needs an `EntryState`.

### Web runtimes

- `@rive-app/webgl2` **2.61.0** — Rive Renderer on WebGL2, recommended, same renderer as
  the editor, full feature support. **GPU canvas requires `enableGPUCanvas: true` and
  `useOffscreenRenderer: false`.**
- `@rive-app/canvas` 2.61.0 — Canvas2D, some features unsupported.
- React wrappers: `@rive-app/react-webgl2` 4.45.0, `@rive-app/react-canvas` 4.45.0.
- Multiple instances share a context with `useOffscreenRenderer: true` (but that is
  incompatible with GPU canvas on WebGL2).

### Performance rules (from Rive's measured phone data)

- Build pipelines in `init` (WebGL2 builds shaders in the background via
  `KHR_parallel_shader_compile`; first frames using an unfinished pipeline draw nothing).
- Never put `discard` in a multisampled pipeline on WebGPU (up to 60–80% frame-rate cost);
  split into a no-discard entry point + a 1-sample pass for discarding objects.
- One color target per pass for WebGL2 on Windows (multi-target causes long pipeline
  rebuilds).
- Prefer normal/additive blending over advanced blend modes.
- Pages draw at full pixel density; implement quality tiers (render scale, MSAA, passes)
  that step down when frame rate drops.
- A single script call >200 ms is cut off on native runtimes — split heavy `init` work.

### Integration into this repo

- Static Astro site; experiments live in `src/experiments/<slug>/` with a page at
  `src/pages/experiments/<slug>/index.astro` (uses `Bare` layout, meta, PWA manifest,
  icons) and a React root (`Root.tsx`). Shared host bridge in `src/experiments/shared/`
  (storage, haptics, audio, viewport, safe areas). Listing entry in
  `src/data/experiments.ts`. Typecheck/check/biome list projects explicitly.
- Existing photoreal asset tooling we can reuse:
  - `tools/polyhaven.ts` — fetch CC0 PBR texture sets → webp `diff`/`nor_arm`.
  - `tools/pbr-from-albedo.ts` — derive normal/roughness/AO from flat albedo.
  - `tools/optimize-gltf.ts` — GLB optimizer.
  - `tools/audio/` — audio build/audition tooling.

### Critical decision: signing and watermark

- A `.riv` written to disk for the web needs `rive --publish` (compile + sign server-side),
  which requires `rive login`. **Unsigned scripted `.riv` files are rejected by web
  runtimes.**
- Watermark: publishing is watermark-free only on a Rive Workspace on **Cadet plan or
  higher**; a free workspace gets the Rive splash screen. (`alwaysWatermark: true` forces it.)
- Options:
  1. Log in to a Cadet+ workspace, `rive --publish` the signed `.riv` into
     `public/experiments/<slug>/`, embed with `@rive-app/webgl2` in our Astro page
     (recommended — keeps site shell, shared bridge, save data, PWA).
  2. Publish to **Rive Realm** / `rive.to` (`--publish=realm` or `--publish=web`) and embed;
     still needs login and a plan for no splash. Realm ships Rive's player only — no custom
     HTML/JS/server; logic/input/sound live in the file; scripts must be AnimaScript.
  3. No Rive login/plan: no watermark-free Rive web build is possible; fallback would be
     another engine (three.js/PlayCanvas, as other experiments) — out of scope unless chosen.

---

## 4. Design plan — Option A (Photoreal Flow Sort)

Working title: TBD.

### Pillars

1. **Photoreal macro diorama** — every frame looks like a high-end product photograph.
2. **One-thumb flow-sort** — instantly readable, tactile, satisfying.
3. **Deterministic & testable** — pure rules, seeded RNG, replayable daily puzzle.
4. **Short sessions** — 45–90 seconds per level, "one more level" pull.

### Core loop

- A conveyor loop wraps a photoreal centrepiece. Colored units (amber resin, glass,
  ceramic, steel, marble) move along the loop.
- Player taps a dispenser/socket whose color matches a unit/cluster; units stream out and
  clear; cleared material flows into the centrepiece, assembling/revealing it layer by
  layer (Pixel Flow's picture reveal, but a photoreal 3D/diorama shot).
- Limited dock slots; when no valid move remains, auto-resolve or fail (light, no hard
  monetization). Clear all layers = level complete.
- Stars for efficiency; win streak across levels; daily seeded puzzle; endless mode.

### Scope for a web experiment

- 12–20 handcrafted levels + endless + daily seed (deterministic).
- 3–4 material families, 1–2 hero dioramas (one per chapter).
- Portrait-first responsive; pointer/touch, keyboard (1–9, Enter/Space), optional gamepad.
- Persistence via shared bridge; best scores/stars; no accounts.
- No monetization. Optional daily leaderboard only if an existing API already supports it.

### Photorealism approach

- WGSL material shader: PBR-style lighting (key + rim + fill), soft shadows, specular
  highlights, environment approximation/reflections, glass/resin refraction, caustics,
  macro depth of field, bloom, film grain, vignette, ACES tonemap.
- Hero centrepiece: either a true 3D mesh (GLB blob + GPU canvas depth buffer) or layered
  pre-rendered photoreal plates with parallax + dynamic lighting — decide from a Phase 0
  performance spike.
- Assets: CC0 Poly Haven scans via `tools/polyhaven.ts`, derivatives via
  `tools/pbr-from-albedo.ts`, meshes via `tools/optimize-gltf.ts`; strict size budgets.
- Quality tiers: high (desktop, MSAA, full effects), medium, low (phone) with automatic
  step-down based on measured frame time.

### Phase 0 spike (first implementation task, before full swarm)

1. `rive create` a throwaway project; build a minimal GPU-canvas scene with one lit PBR
   object + a fullscreen post pass.
2. Embed in a throwaway Astro page with `@rive-app/webgl2` (`enableGPUCanvas: true`,
   `useOffscreenRenderer: false`).
3. Measure `rive --bench` and real-device fps (desktop + phone); test resize/DPR/pointer.
4. Prove the login → `rive --publish` → signed `.riv` → site host pipeline.

---

## 5. Swarm execution plan (when implementation is greenlit)

### Proposed layout

```
src/experiments/<slug>/
  PLAN.md
  README.md
  rive/                 # rive.yaml, *.rml, *.as / *.luau, *.wgsl, art/, audio/, tests
  Root.tsx              # React host: Rive canvas + runtime glue
  host/                 # shared-bridge adapters (storage, haptics, viewport, audio)
src/pages/experiments/<slug>/index.astro
public/experiments/<slug>/   # published .riv, icon, manifest, thumb, OG
src/experiments/shared/      # reused as-is
```

### Workstreams (parallel slices, one owner per file family)

1. **Core sim** — loop/grid rules, seeded RNG, moves/scoring, level data, unit tests
   (`rive --test` or bun tests against a TS mirror).
2. **Rive scene & UI** — RML artboards, HUD/menus, state machines, view models/data
   binding; wireframe-first passes per `rive docs workflow`.
3. **GPU/shader** — 2.5D/3D renderer, materials, lighting, post FX, quality adaptation,
   benchmarks.
4. **Art & audio** — photoreal maps/meshes/atlases, icons/thumbnail/OG, sound effects and
   music (CC0 / repo tooling).
5. **Host shell** — Astro page (Bare layout, meta, manifest, icons), Rive runtime mount
   (DPR, resize, pointer, visibility), shared-bridge integration, cleanup.
6. **Verification & polish** — headless screenshot/pointer/data proofs, mobile viewport,
   perf tiers, accessibility (reduced motion, colorblind-safe symbols), checks.

### Contracts to freeze before parallel work

- Artboard size/origin; stage coordinate space + hit-test mapping.
- View model names, property types, state machine names/states, event names (SFX/haptics).
- Sim state shape + command API + seed; level schema.
- Material IDs, palette, asset naming/manifest.
- File ownership; RML edited directly (never generated); no shared-file edits without
  coordination.

### Verification gates

- Every edit: `rive rive/ --verify`; targeted `--screenshot` + `inspect`; `rive rive/ --test`.
- Join: `rive rive/ --bench=N`; host tests via bun; site `bun run check` / typecheck;
  browser check on mobile viewport; visual proof.

---

## 6. Open decisions (for you)

1. **Concept:** A (photoreal flow-sort) / B (3D screw deconstruction) / C (merge-2).
   Recommendation: A.
2. **Name and identity** — title, palette, material set, hero diorama theme.
3. **Art style detail** — which interpretation of "extreme photorealism": macro product
   photography, cinematic interior, museum/specimen, or workshop diorama.
4. **Rive account** — log in + workspace plan (Cadet+ for watermark-free `.riv`).
   Embedded `.riv` in our page vs Rive Realm/rive.to hosting.
5. **Scope** — level count, endless/daily, sound, leaderboard, PWA/Expo export.
6. **Constraints** — no real brands/IP; anything else to avoid.

---

## Sources

- https://getappniche.com/guides/top-grossing-mobile-games (Dec 5, 2026)
- https://gamedevwire.com/articles/puzzle-overtook-strategy-to-become-mobile-s-top-genre-as-market-slid-4-9 (Dec 8, 2026; Sensor Tower data via Gradient Universe)
- https://www.pocketgamer.biz/h1-2026-genre-analysis-strategy-stumbles-rpgs-fall-and-puzzle-revenue-ramps-up (Jul 16, 2026; AppMagic)
- https://fluxgamer.com/sensor-tower-q3-2026-mobile-games-puzzle-strategy-revenue (Nov 12, 2026)
- https://appmagic.rocks/blog/new-puzzle-order-sort-block-screw (Jul 8, 2026)
- https://gamedevreports.substack.com/p/appmagic-top-10-hybrid-casual-puzzles (Nov 26, 2026)
- https://sungsulabs.com/research/gossip-harbor/ (Sep 15, 2026)
- https://rive.app/docs/cli/overview, /cli/agents, /cli/examples, /cli/reference/commands, /cli/reference/project-config
- `rive docs` (CLI 1.15.0): overview, workflow, rigging#3d, gpu, gpu-performance, publishing, publish-realm, assets
- https://rive.app/docs/runtimes/web/canvas-vs-webgl, https://rive.app/docs/scripting/wgsl-shaders
- npm registry: `@rive-app/webgl2@2.61.0`, `@rive-app/canvas@2.61.0`, `@rive-app/react-webgl2@4.45.0`
