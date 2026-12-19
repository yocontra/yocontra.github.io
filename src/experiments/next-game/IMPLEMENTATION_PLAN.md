# Spectral Sort — Full Implementation Plan

**Status:** **M2.5 refinement pass shipped** — Look 01 locked and refined (photoreal
Look 01 v2 scene + post), gameplay v2 "Twin Currents" (dual rails, resonance, direct 3D
emitter taps) + 9-step interactive tutorial; playable web prototype at
`/experiments/spectral-sort/` (`src/experiments/spectral-sort/`). See the v2 status
section below.
**Date:** 2026-12-18
**Name:** **Spectral Sort** (chosen).
**Look (chosen):** Look 01 — Séance Table / macro product photography
(`src/experiments/spectral-sort/lookdev-renders/01-macro.jpg`).
**Genre:** Hybrid-casual Flow / Conveyor Sort Puzzle (the #1 App Store genre of 2026).
**Look:** Extreme photorealism × stylized ghost / paranormal. True 3D.
**Scope now (user decision, 2026-12-18):** **web only** while in the experiments
folder — make it fun and high quality first. When dialed in, move it to its own
repo (not under experiments) and add: monetization (interstitial ads between
levels + one-time lifetime ad-free purchase, same model as `../moonbell-manor`
and `../spirit-siege`), native TV (tvOS + Google TV via Rive's native TV
runtimes; simulators installed locally), Game Center + Play Games, store
packaging/ASO, and i18n copied from `../moonbell-manor` (locales: `ar, de, en,
es, es-419, es-MX, fr, it, ja, ko, pt, pt-BR, ru, vi, zh, zh-Hans, zh-Hant,
zh-HK, zh-MO, zh-TW`).
**Engine:** Rive CLI `1.15.0` — script-only AnimaScript (`.as`) + WGSL + GPU canvas (real 3D).
**Rive account:** logged in as `contra@appari.sh`, Workspace 1765594, Free plan (50 publishes/mo).
**Research:** see [PLAN.md](PLAN.md).

> **Free-plan watermark — corrected by testing (2026-12-18):** `rive --publish` on this
> free Workspace reports `watermarked: ... plan with the Rive splash screen` even for a
> tiny script-only test project. The built game also uses one `.rml` artboard to expose a
> ViewModel bridge (`boot`/`save`/`haptic`/`key`/`ready`) for localStorage + haptics, so it
> is a markup project regardless. The Rive splash therefore plays briefly on startup in
> the web prototype; upgrade the Workspace (or publish under an eligible plan) before
> production. Allowance: 50 publishes/month combined; local
> `--verify/--screenshot/--test` do not count.

## M2 status — vertical slice (2026-12-18)

**Shipped (web, `src/experiments/spectral-sort/`):**

- **Engine:** Rive CLI 1.15.0, AnimaScript + WGSL GPU canvas, Look 01 grade. Two GPU
  passes (raymarched HDR diorama → DOF/bloom/ACES/grain post) with a single 880-byte
  uniform buffer driving up to 24 dynamic orbs, 5 emitters, 3 candles, ghost mood,
  combo/flash. Adaptive render scale (0.55–1.0) around 48/58 fps.
- **Gameplay:** 25 solver-validated Chapter I levels (`tools/gen-levels.ts`), 3→5
  colors, veiled (2 hits) + wildcard orbs, 3 candles, combos, vessel manifests (5 beads
  → +250), 10-combo Ecto Burst slow-time, 3-star scoring (no loss + no wrong taps),
  rolling score, best scores.
- **Flow:** title (attract mode), chapter grid with stars/locks, play HUD (target ring
  on the 3D lead orb, candles, progress, combo, best), pause, win/lose results with
  staged star reveals, save persistence (localStorage via ViewModel bridge).
- **Feel:** 39 synthesized WAV SFX + seamless 10 s ambient loop (`tools/gen-sfx.ts`),
  host haptic patterns (`navigator.vibrate`) verified via the bridge, floating score
  popups, emitter/lead pulses, screen flash, wrong-tap feedback.
- **Layouts:** responsive landscape, portrait (780-wide design base) and compact
  landscape-phone mode (<670 px tall); keyboard 1–5/Space/Esc/R/M; pointer/touch.
- **Verification:** `rive game --verify` 0 errors/0 warnings; `rive game --test`
  14/14; CLI `--commands` scripted playthroughs (win/lose/veiled/wildcard/levels);
  browser (managed Chromium) tests at 1365×768, 390×844@2x, 844×390@2x incl. save
  reload, keyboard, haptic bridge; `oxlint` + `biome` clean on new web/tool files;
  `bun run build` passes including `/experiments/spectral-sort/`.

**Next milestones (not in this slice):**

1. Content: chapters II–XII (300 levels), Daily Séance (seeded), Endless, Weekly Haunt,
   Spirit Album (photographs/centerpieces/curios), achievements.
2. More mechanics depth per chapter (prism/locked emitters, twin orbs, gates) if
   playtests call for it.
3. Polish loop: more visual/audio iteration on screenshots + device playtests; compress
   audio (MP3/FLAC) if load time needs it.
4. Production move to its own repo: ads between levels + one-time lifetime ad-free IAP
   (per `../moonbell-manor`, `../spirit-siege`), i18n copied from `../moonbell-manor`
   (20 locales), native iOS/Android shells, tvOS + Google TV (Rive native), Game
   Center + Play Games, store packaging/ASO, Rive Workspace upgrade to remove splash.

---

## Refinement v2 — "Twin Currents" + interactive tutorial (2026-12-18)

**Shipped in `src/experiments/spectral-sort/`** (contract: `REFINEMENT_V2.md`; docs:
`README.md`). Responses to user review: _3D needs lots of refinement, gameplay needs to
be better, needs an interactive tutorial._

- **Gameplay v2:** two concentric rails (outer R=1.45, inner R=1.03) each with a queue
  and lead orb; `tapEmitter(j)` absorbs the more urgent matching lead (tie → outer).
  **Resonance** window (`leadDist ≤ 0.115` rad) → ×1.5 score, gold `resFlash`, HUD tag,
  haptic 11. Misses keep the same orb and reset `leadDist=0.85` (no win-on-miss);
  practice mode during tutorial cannot lose candles. 25 generator-validated levels
  (human-constraint solver: reaction 0.16s, cadence 0.21s, 0 misses, margin ≥0.35s;
  L1 tutorial queue, L6 first dual lane, L8 wildcard, L13+ 5 colors, L25 finale).
  55 `rive --test` simulation tests.
- **Direct 3D emitter controls:** bottom dock removed; the five 3D reliquary vessels are
  the controls, anchored by projected HUD rings (numbers, 5-bead charge arcs, gold target
  pulse, wrong shake) computed from `sim` + shared camera projection.
- **Interactive tutorial:** 9-step scripted flow on Level 1 (welcome → tap → combo →
  candles → resonance → veiled → manifest → wildcard → done) with coach cards, pips, SKIP,
  target rings, ghost-finger pointer, wrong-tap hint (no penalty), practice protection,
  auto-skip guards, and Pause → HOW TO PLAY replay. Save v2 adds `tutorialDone` and reads
  legacy `SS1`.
- **3D + post refinement:** redesigned hero ghost (expressive, translucent, reactive),
  glass spirit-pearl orbs with inner nebula swirls (veiled = smoked obsidian + irregular
  glowing seams, cracked = flaring, wildcard = golden prismatic opal), brass/glass
  reliquary emitters with rising liquid charge, both rails with veil-gate arches, calmer
  dark mahogany with reflections/contact shadows, dripped wax candles, thick-glass cloche,
  drawing-room window/curtain/bokeh backdrop, 14-tap soft shadows, AO, practical local
  lights; post adds layout-aware DOF, ring-sampled thresholded bloom, CA, split-tone ACES,
  danger vignette, flash/resFlash/burst/wrongFlash/winGlow. UBO v2 = 1200 B / 32 orbs.
- **Feel:** pointer parallax + miss shake + win dolly camera, ghost-finger pointer,
  floating score/RESONANT/MANIFEST/MISS, absorb flights, haptic code 11 retuned for
  resonance, audio unchanged (39 synthesized SFX + ambient).
- **QA loop:** independent adversarial review + hands-on playtest QA pass across all
  flows/viewports; findings triaged and fixed (scripted L1 queue alignment, keyboard SKIP
  on action steps, wrong-tap cue on the tapped vessel, lead-distance clamp keeping leads
  inside the visible arc, start banner moved below the emitter arc, ECTO banner scrim,
  `NO MATCH` / `SPIRIT LOST` floats, invisible touch padding for SKIP/pause, aspect-safe
  low-res clamp).
- **Verification:** `rive game --verify` 0 errors/0 warnings; `rive game --test` 55/55;
  generator deterministic + all 25 levels PASS; CLI screenshot matrix (1920×1080,
  780×1688 portrait, 844×390 compact; title, tutorial steps, dual lane, resonance, wrong
  tap, win, lose, pause, levels, replay, skip, SS1 migration); managed-Chromium web
  playtest at 1365×768 and 390×844@2x (pointer/touch, skip, save persistence, haptics,
  ~51–54 fps desktop / ~41 fps portrait headless); oxlint + biome clean on new TS;
  `rive game --publish` re-signed and copied to `public/experiments/spectral-sort/`.
- **Still deferred (unchanged):** content expansion (chapters II–XII, Daily/Endless/
  Weekly/Album/achievements), i18n, monetization, native/TV/Game Center/Play Games/store
  packaging (own repo), Rive Workspace upgrade, device perf pass, audio compression.

---

## 1. Concept — "Hauntloop"

### One-liner

**You keep a haunted spirit cabinet.** Luminous displaced spirits ride a brass séance rail
looping around a photoreal reliquary. Tap the matching spectral emitter to draw them off the
rail and into the vessel; every cleared layer wakes the centerpiece diorama one step closer
to a developed spirit photograph.

Reference formula: **Pixel Flow! / Colony Flow! flow-sort loop**
($31.3M and $13.7M IAP in Q3'26; 6 of the top 10 hybrid-casual puzzles are flow games) —
wrapped in a **photoreal 3D Victorian spirit-photography diorama**.

### Fantasy & tone

Victorian spirit photography meets luxury product-still-life. Dark mahogany séance table,
brass rails, glass bell jars, velvet, candle wax, daguerreotype frames, dust motes, cold
moonlight through a window. Spirits are **stylized, luminous, expressive ecto-essences** —
haunting and elegant, never gore/horror. Cozy-spooky, 9+ rating. The reward for every level
is a _photograph_ of the finished diorama (the "spirit photograph" is developed in a flash).

### Core loop (per level, 45–90 s)

1. **The loop** — a closed brass rail circles the central reliquary. Spirit units (5 material
   hues: amber, teal, violet, crimson, bone) ride the rail, entering from 1–3 spirit wells.
2. **The emitters** — matching-color spectral emitters stand around the rail, each with a
   limited dock charge (2–5). Tap/click/select an emitter to fire a spectral stream that
   draws matching units off the rail into the reliquary.
3. **Clear & cascade** — clearing a group of ≥3 triggers a combo chain; combo builds
   multiplier and refills a dock charge. Each cleared unit strengthens the reliquary light.
4. **Tension** — a **Veil meter** fills as units complete loops / special units escape;
   emitters have limited charges, so order matters. When no valid move remains the board
   auto-resolves remaining simple units, then either clears or gently fails (instant retry).
5. **Finish** — all layers woken → camera flash → **Spirit Photograph developed** (3-star
   rating from score/time; photograph saved to the Album).

### Unit & station vocabulary

| Piece                                        | Behaviour                                                      |
| -------------------------------------------- | -------------------------------------------------------------- |
| Spirit unit (5 hues)                         | Travels the rail at chapter speed; material + color-coded.     |
| Emitter (matching hue)                       | Tap to fire a stream; consumes a charge; combo ≥3 refunds one. |
| Veiled unit                                  | Color hidden until it passes a lamp gate; tests planning.      |
| Cursed / bound unit                          | Needs two hits or a prism burst to release.                    |
| Prism unit                                   | Matches any emitter; counts as wildcard in combos.             |
| Spirit well                                  | Spawn gate: new units enter in scripted waves.                 |
| Lamp / speed gate / split rail / reverse run | Chapter mechanics that reshape the loop.                       |
| Reliquary (centerpiece)                      | 3D hero diorama that visibly wakes layer by layer.             |

### Modes (content for a full year)

| Mode                        | Content                                                                                                                                                    | Retention role    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| **Campaign — The Cabinet**  | 12 chapters × 25 levels = **300 handcrafted/validated levels**; new mechanic every ~5 levels; chapter centerpiece + photo unlock; 3 stars/level            | Main progression  |
| **Daily Séance**            | 1 seeded puzzle per day (same for everyone); streak + daily score                                                                                          | Daily habit       |
| **Endless — Midnight Loop** | Endless escalating loop; score chase; seeded modifiers                                                                                                     | Leaderboard chase |
| **Weekly Haunt**            | Weekly seeded challenge with a rotating modifier (veiled colors, double speed, famine docks, etc.)                                                         | Weekly habit      |
| **Spirit Album & Gallery**  | 60+ collectible spirit photographs, 12 centerpieces, 24 curios, 36 lens/film/cabinet cosmetics                                                             | Collection        |
| **Seasonal Events**         | **12 monthly packs** (10 levels + 1 centerpiece + 1 limited cosmetic) aligned to calendar (Halloween, Day of the Dead, Winter Solstice, Valentine's, etc.) | Live ops all year |
| **Achievements**            | **80 achievements** (campaign, combos, streaks, album, modes) mapped 1:1 to Game Center / Play Games                                                       | Mastery           |

**Level factory:** Bun/TS generator + deterministic solver produces/validates levels. Every
campaign and event level passes: solvable within ≤N moves, intended mechanic present,
difficulty score within band, no dead-start, no softlock. Daily seeds are verified offline
for 10 years forward (3,650+ seeds) and regenerable on demand. Difficulty curve: gentle
intro (levels 1–10), steady ramp, weekly "mastery" spikes, per-chapter climax.

### Retention & fairness rules

- No energy timers, no forced ads, no loot boxes, no pay-to-win. Offline play works.
- Instant restart; fail states are soft and informative.
- Local save via shared host storage (schema-versioned, migrate-safe).
- Streaks: daily play, daily streak, weekly challenge; rewards are cosmetic/photo/curio.

### Monetization (needs sign-off)

Proposed: **free download with optional cosmetic-only IAP** (cabinet/film/lens themes and a
"Complete Cabinet" supporter pack, $1.99–$4.99); everything gameplay and all 12 seasonal
packs free. No ads. (Alternative: one-time premium $4.99. IAP setup adds StoreKit/Play
Billing work to the mobile shell milestone.)

---

## 2. Name & ASO

**Chosen name: Spectral Sort** — Name: `Spectral Sort: Ghost Flow 3D` (28),
Subtitle: `Haunted Puzzle · Diorama` (24), keywords: `spooky,halloween,paranormal,seance,spirit,phantom,color,match,relax,offline,asmr,calm,logic,brain` (97).

All candidates below returned **no exact App Store/Google Play collision** in search on
2026-12-18 (final trademark + App Store Connect name check at submission). Character limits:
App Store name 30, subtitle 30, keyword field 100 (hidden, indexed; don't repeat title/
subtitle words); Google Play title 30, short description 80, full description indexed.

| Name (≤30)                                         | Subtitle (≤30)                | Keywords (≤100, no repeats; verified lengths)                                                            | Why                                               |
| -------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Spectral Sort: Ghost Flow 3D** (28) **← chosen** | Haunted Puzzle · Diorama (24) | `spooky,halloween,paranormal,seance,spirit,phantom,color,match,relax,offline,asmr,calm,logic,brain` (97) | Descriptive, genre keywords in title and subtitle |

> Name decision (2026-12-18): **Spectral Sort** chosen (Hauntloop rejected).
> Store listing plan: icon = recognizable brass rail + glowing spirit + emitter (readable at
> small size); first screenshot = real gameplay, then 3D diorama, Daily Séance, album, "No
> timers · Offline · Relaxing"; 20–30 s preview video with real gameplay + SFX + haptic cues;
> in-app events for each monthly pack; full copy in EN at launch (localization decision later).

**Never reuse** existing franchise names; all art and text original.

---

## 3. Art direction — options to pick from (look-dev gate)

You asked to see examples before picking. Plan: the swarm produces **4 in-engine Rive
look-dev renders + 1 motion loop each** of the same scene (rail, emitters, reliquary,
one spirit, HUD) in the real renderer. You pick one; all production follows it.

| #   | Look                                                                          | Description                                                                                                                                                                                     | Touchstones                                                                 |
| --- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 1   | **Séance Table** — macro product photography _(you leaned here; recommended)_ | 85–100mm macro, f/2 shallow DOF, studio key + warm candle practicals, lacquer/mahogany/brass/velvet/glass, bokeh, dust motes; each level reads like a luxury-watch/perfume ad starring a ghost. | Luxury still-life product shots; Victorian spirit photography               |
| 2   | **Gothic Cinema** — cinematic film still                                      | 2.35:1 framing, volumetric moonbeams, fog layers, deep chiaroscuro, anamorphic flare, teal/amber grade, heavy grain; ghosts as full apparitions.                                                | Guillermo del Toro / _The Others_ / _Crimson Peak_ palette (reference only) |
| 3   | **Cabinet of Curiosities** — museum specimen                                  | Dark oak cabinet, glass specimen jars with brass plaques, clinical spotlights, catalog-card type, pinned reliquaries; spirits held as "specimens".                                              | Natural-history museum specimen rooms; Victorian apothecary cabinets        |
| 4   | **Spirit Photograph** — long-exposure ether                                   | Black-and-white / cyanotype plate aesthetic with ectoplasm trails, light leaks, vignette, grain; only ghosts carry saturated spectral color.                                                    | 19th-century spirit photographs; cyanotype/albumen prints                   |

Common across all: 5 spectral hues (amber `#FFB347`, teal `#3FE0C5`, violet `#9B7BFF`,
crimson `#FF4D6D`, bone `#F3E6C8`), colorblind-safe **shape/symbol glyphs** on units and
emitters, reduced-motion variants, dark UI that never fights the scene.

### Photorealism in-engine (how "extreme" is achieved)

- **3D GPU canvas** (`context.gpuCanvas()`, WGSL pipelines, depth buffer, `Mat4` camera):
  real meshes (GLB blobs), PBR-style lighting: key/fill/rim + candle flicker, normal/
  roughness/metal/AO maps, emissive, soft shadow approximation, screen-space reflection/
  environment approximation, glass/ectoplasm refraction + Fresnel + iridescence, caustics,
  light shafts, dust-mote particles.
- **Post chain:** bloom, macro depth-of-field/bokeh, ACES tonemap, film grade, grain,
  vignette, subtle chromatic aberration; camera micro-parallax + focus breathing; "flash"
  photo finish.
- **Spirits:** translucent luminous bodies — subsurface/thin-film shading, inner glow,
  caustic trails, particle wisps, soft additive blending; stylized silhouettes/expressions.
- **Assets:** CC0 Poly Haven scans (`tools/polyhaven.ts`), derived maps
  (`tools/pbr-from-albedo.ts`), optimized GLBs (`tools/optimize-gltf.ts`), procedural
  textures from WGSL where cheaper; strict texture (≤1024–2048) and triangle budgets.
- **Perf tiers** auto-selected from measured frame time: High (desktop/TV: full post,
  MSAA), Medium (mid phones: fewer passes, 0.8 render scale), Low (low-end: 0.6 scale, no
  DOF/grain, reduced particles). Gameplay identical on all tiers.

---

## 4. Platform architecture

**Single source of truth:** one script-only Rive project (`rive/`) containing the entire
game — simulation, rendering, UI, audio, feedback — compiled to `.riv`. Every platform runs
the same `.riv`; only the thin host shell differs.

| Platform                                         | Runtime / shell                                                                                                                                 | Input                                            | Haptics                                                     | Leaderboards & achievements                                               |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------- |
| **Web** (`contra.github.io/experiments/<slug>/`) | Astro page + React root + `@rive-app/webgl2@2.61.0` (`enableGPUCanvas: true`, `useOffscreenRenderer: false`)                                    | pointer/touch/keyboard/gamepad                   | none (no-op)                                                | **none (explicit requirement)**                                           |
| **iOS** (phone)                                  | `@rive-app/react-native` in the existing Expo host shell (`RiveRuntime.setGPUCanvasEnabled(true)`; iOS ≥0.5.3) — or Swift shell + Apple runtime | touch                                            | Core Haptics (custom patterns) + `HapticsBaseEngine` bridge | **Game Center** leaderboards (daily/weekly/all-time) + 80 achievements    |
| **Android** (phone)                              | `@rive-app/react-native` in the same Expo shell (Android ≥0.5.13) — or Kotlin Compose + Android runtime `rememberDeferredRiveWorker()`          | touch                                            | `VibrationEffect` composition waveforms                     | **Google Play Games** leaderboards (daily/weekly/all-time) + achievements |
| **tvOS** (Apple TV)                              | SwiftUI shell + Rive Apple runtime (`Worker(configuration: .init(enableGPUCanvas: true))`, tvOS 16+)                                            | Siri Remote / D-pad focus (`FocusData`), gamepad | none                                                        | Game Center (same IDs)                                                    |
| **Android TV**                                   | Kotlin Compose shell + Rive Android runtime (deferred worker)                                                                                   | D-pad focus + gamepad                            | none                                                        | Play Games (same IDs)                                                     |
| **Smart TV browsers**                            | web build, 10-foot mode, D-pad keys mapped to focus                                                                                             | remote keys / gamepad                            | none                                                        | none                                                                      |

### Host contracts

- **Web host** (`Root.tsx`): canvas sizing/DPR, loading splash, error boundary
  (`WebGlBoundary`), Rive runtime mount, **keyboard/gamepad forwarding** (web runtime already
  handles; verify focus sink), pointer scaling, visibility pause, audio unlock gesture,
  shared bridge adapter (`storage`, `audioSession`, `safeAreas`), no leaderboard UI or
  calls. Page shell: `Bare` layout, PWA manifest, icons, theme color, OG image, entry in
  `src/data/experiments.ts`.
- **Native host protocol** (`src/experiments/shared/host/protocol.ts`) — extend with:
  - `leaderboard:submit { board, score }`, `leaderboard:show { board }`
  - `achievement:unlock { id }`, `achievements:sync`
  - `haptics:play { pattern, intensity }` (custom Core Haptics / VibrationEffect patterns)
  - keep existing `haptics:*`, `audio:*`, `storage:*`, `lifecycle:*`, safe areas.
  - Native shells map stable IDs (`<slug>.ach.<name>`, `<slug>.board.<mode>`) 1:1 to
    Game Center / Play Games console IDs (same convention as Out West achievements).
- **Native app path (decision):** prefer extending the existing Expo host shell (the
  consumer of `dist-expo/manifest.json` and the shared bridge) with
  `@rive-app/react-native` + native Game Center / Play Games / Core Haptics modules. If the
  host shell cannot take React Native Rive, fall back to a WebView hosting the web build
  (GPU canvas is WebGL2; still works) and/or minimal Swift/Kotlin shells embedding the
  `.riv` directly. Decide at M5 kickoff by inspecting the shell repo.
- **TV mode:** the same `.riv` reads the available size in `resize()` and switches to a
  10-foot layout (big type, larger targets, fewer HUD elements, D-pad focus rings). All
  menus use explicit focus order (`FocusData` traversal; script-only projects get focus for
  free). Back key = pause/back; A/Enter = activate.
- **Audio:** evaluate Rive's built-in **Audio** API in Phase 0 (`Audio.play`,
  `Audio.playInTime`, `AudioProcessor` for adaptive music; audio assets embedded in `.riv`;
  host unlocks web audio on first gesture). Fallback: host WebAudio engine (shared
  `WebAudioEngineBase`) driven by feedback events from the `.riv`, plus native modules on
  mobile. Pick in Phase 0 based on latency/mix control/power.
- **Haptics event flow:** `.riv` writes feedback to a root view model (e.g. a queued
  `feedbackId`) / reported event; host observes the Rive instance and calls the bridge.
  Validate the exact observation API in Phase 0 (web runtime view-model instance +
  `RiveEvent` listener; RN runtime equivalent). Keep a single dispatcher in `feedback.as`.

### Rive project layout (proposed)

```
src/experiments/<slug>/
  README.md  PLAN.md  IMPLEMENTATION_PLAN.md
  rive/                    # script-only Rive project — no .rml anywhere
    rive.yaml              # name, main: main, scripting: wasm, artboard 1920×1080
    main.as                # Layout: app state, input, view-model bridge, frame loop
    sim/                   # pure deterministic rules, RNG, scoring, modes, level schema
    render/                # GPU scene, camera, materials, post, particles, quality tiers
    ui/                    # menus, HUD, dialog, TV/keyboard focus, text (fonts)
    audio/                 # audio triggers + adaptive music state
    feedback.as            # event → SFX/haptic/visual juice mapping (host-visible queue)
    content/               # compact level packs, chapter configs, achievement table
    art/  audio/  shaders/ # .glb/.bin blobs, webp textures, wav/mp3, .wgsl
    tests/                 # AnimaScript Tests classes (rive --test)
  web/                     # Root.tsx + host glue (web)
  tools/                   # TS/Bun: level gen+solver, pack builder, asset pipeline, QA
  native/                  # mobile/TV shell integration notes + bridge tables
  store/                   # ASO copy, screenshots, preview video script, icon sources
src/pages/experiments/<slug>/index.astro
public/experiments/<slug>/ # published .riv, icons, manifest, thumb, OG
```

**Rive CLI facts baked into the plan** (from `rive docs`, v1.15.0):
script-only artboards = one per `Layout`, `main` is the first layout alphabetically;
`scripting: wasm` mandatory for `.as`; `--verify` compiles (does not run scripts or render);
`--test` runs `Tests`; `--screenshot --advance=1` renders headless; `--bench=N` measures
frames/memory; `--data/--pointer/--commands` drive headless runs; `.luau`/`.wgsl` and assets
are auto-discovered; blobs hold GLB/vertex data; heavy per-frame math in AnimaScript (~30×
Luau); pipelines created in `init`; **avoid `discard` in MSAA pipelines** (split entry
points / 1-sample pass); one color target per pass on Windows WebGL2; avoid advanced blend
modes; automatic quality step-down; single script call >200 ms is cut off on native;
`--publish` needs login and signs scripts (50/month on Free); signing request caps: 1000
scripts, 10 MB payload (watch total `.riv` size; split chapter `.riv` packs if needed).

### Web runtime bundle & repo integration

- Add `@rive-app/webgl2@2.61.0` (+ `@rive-app/react-webgl2@4.45.0` if using React wrapper).
- New experiment folder + Astro page; register in `src/data/experiments.ts`; add to
  `src/pages/experiments/og/[slug].png.ts` data, icons/manifest, `tools/export-expo-games.ts`
  (for the native bundle), tsconfig/typecheck/biome if a TS package is added.
- Published `.riv` lives under `public/experiments/<slug>/` (served statically).

---

## 5. Haptics & SFX — "extremely satisfying" spec

**Feedback bible:** every interaction maps to a coordinated SFX + haptic + visual token.
Design goal: tactile ASMR satisfaction, escalating combos, zero fatigue (throttled, varied,
never piercing). Example table (finalized in sound design pass):

| Moment             | SFX                                            | Haptic                                   | Visual                          |
| ------------------ | ---------------------------------------------- | ---------------------------------------- | ------------------------------- |
| Emitter select/tap | glass tick + soft "séance" tone, pitch per hue | light impact (iOS `.light` / select)     | emitter ring pulse              |
| Unit captured      | crystalline pop, micro-reverb                  | light impact + selection tick            | spiral ribbon to reliquary      |
| Combo 2/3/4/5+     | rising pentatonic chime ladder + sub thump     | ramping impacts, medium at 3, heavy at 5 | light surge, screen micro-shake |
| Charge refund      | coin-like bell + breath                        | medium impact                            | dock refill flash               |
| Special unit break | glass shatter (soft) / wax crack               | heavy impact + notification              | shard particles                 |
| Veil danger        | low heartbeat pulse rising                     | warning notification                     | vignette pulse                  |
| Level clear        | swell chord + camera shutter                   | success notification + pattern           | flash + photo develop           |
| 3-star / new photo | crowd-less shimmer + page turn                 | success double-tap                       | album page slides in            |
| Fail               | muted down-chord, no harsh buzz                | warning (soft)                           | gentle fade                     |

- **Audio:** 5–6 adaptive music beds (daily, campaign, endless, events) with layered
  intensity; ~50–70 SFX (recorded/synthesized via `tools/audio/` + CC0); per-hue pitch
  families; combo ladder; randomized micro-variations; tight latency; mastered to
  consistent loudness; separate SFX/music volume + mute; audio session modes respected.
- **Haptics:** priority-gated controller (reuse `HapticsBaseEngine` priority/throttle rules);
  custom patterns on iOS (Core Haptics transient/continuous) and Android (VibrationEffect
  waveform); combo ramp scales intensity; never more than ~2 strong haptics/sec; settings
  toggle; automatically off on web/TV; reduced-motion / haptic-sensitive option.
- **Verification:** haptic/SFX event log in debug HUD + automated "feedback coverage" test
  (every sim event has an entry), audio rendered headless with `--render-audio` where
  useful, manual device audit, loudness meter.

---

## 6. Performance & size budgets (gates, not aspirations)

| Budget                                | Target                                                       |
| ------------------------------------- | ------------------------------------------------------------ |
| Phones: iPhone 12+ / mid-tier Android | 60 fps (low tier ≥30 fps on older)                           |
| Desktop / TV                          | 60 fps at 1080p (4K via render scale)                        |
| Cold start (web, warm cache)          | < 1.5 s to interactive splash; < 3 s cold                    |
| `.riv` total size                     | ≤ 10 MB payload per publish; chapter `.riv` split allowed    |
| Init script work                      | no single `init` call > 200 ms; pipelines built in `init`    |
| Draw calls / passes                   | High ≤ ~80, Medium ≤ ~45, Low ≤ ~25; 1 color target per pass |
| Memory                                | < 250 MB peak on mobile                                      |
| Level load                            | < 150 ms                                                     |

Quality tiers auto-adapt (render scale 0.6–1.0, post-pass list, particle budget, MSAA).
`rive --bench=N` plus device metrics feed the gate; regressions block merges.

---

## 7. Mega-swarm execution

**Orchestration:** I (lead) own the plan, contracts, integration, review, playtests, visual
feedback, and final cutover; work is split into disjoint file-ownership slices; nothing
merges without the gates below. Worktrees per agent where parallel edits risk collision
(per `gh-worktree`); RML-free script-only means plain `.as`/`.wgsl`/assets diffs.

### Roles (spawned as needed, concurrent)

| Role                                         | Owns                                                                                                | Deliverable                                     |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **Lead / tech director**                     | plan, contracts, Rive scaffold, publish pipeline, integration, perf budgets                         | green builds, merged milestones                 |
| **Sim engineer(s)**                          | `sim/`, tests, level schema, scoring, modes                                                         | deterministic rules + `rive --test` suite       |
| **Tools engineer**                           | `tools/` level generator, solver/validator, difficulty tuner, pack builder, QA runners              | 300 validated levels, daily seeds, pack blobs   |
| **Renderer / shader agents (2–3)**           | `render/`, `shaders/`, 3D scene, materials, lighting, post, ghost shading, particles, quality tiers | photoreal in-engine scene + bench within budget |
| **UI/UX agent**                              | `ui/`, focus/TV nav, settings, onboarding, accessibility                                            | all screens, 10-foot mode, reduced-motion       |
| **Art director / look-dev**                  | art bible, dioramas, reliquaries, materials, photographs, icons/OG, store art                       | look-dev frames + full art assets               |
| **Audio/haptic agent**                       | `audio/`, `feedback.as`, SFX/music library, haptic map                                              | full sound + haptic feedback bible              |
| **Web host agent**                           | Astro page, Root.tsx, runtime mount, bridge, PWA/OG/experiment entry                                | playable web experiment                         |
| **Mobile agent**                             | Expo/RN Rive integration, Game Center, Play Games, Core Haptics, audio session, store packaging     | iOS/Android builds + TestFlight/Internal track  |
| **TV agent**                                 | tvOS SwiftUI shell, Android TV Compose shell, D-pad focus, 10-foot layout, TV build verification    | tvOS + Android TV builds + web TV mode          |
| **QA / playtest agents (incl. adversarial)** | scenario runner, screenshot matrix, device perf, soak, accessibility, bug reports                   | gate reports + regression suites                |
| **ASO/store agent**                          | listing copy, keywords, screenshot captions, preview script, events calendar, localization          | store-ready package                             |

### Milestones & gates

**M0 — Phase 0 spike (risk burn-down, no content)**

- Script-only AnimaScript project with GPU canvas renders a PBR-lit 3D object + fullscreen
  post pass; embedded in a throwaway Astro page with `@rive-app/webgl2`.
- Prove: focus/pointer/key/gamepad input, view-model → host haptic/feedback event path,
  audio approach (Rive Audio vs WebAudio), `rive --bench`, mobile viewport, **publish on Free
  workspace and confirm no watermark**, `.riv` size/publish-cap behavior.
- Exit: bench + screenshots (desktop/phone) reviewed by Lead; go/no-go on the Rive renderer
  approach (fallback: reduce post/3D fidelity or host renderer hybrid — documented risk).

**M1 — Design lock & look-dev gate (user picks)**

- Mechanics bible, contracts (`CONTRACTS.md`: view model names, sim API, level schema,
  score/achievement/leaderboard IDs, feedback events, asset naming, coordinate/stage).
- 4 art-style look-dev renders + motion loops (same scene) → **user picks art style +
  name + monetization**.
- UI wireframes for menu, HUD, campaign map, daily, endless, album, settings, TV mode.
- Exit: user sign-off.

**M2 — Vertical slice (1 playable chapter, web + local phone)**

- Sim complete for core mechanics (5 levels, all base pieces, scoring, combo, veil, stars).
- Photoreal scene per chosen art style: 1 reliquary chapter, materials, post, quality tiers,
  camera/juice; SFX + haptics pass; menus/settings/save; Daily/Endless shell.
- Web page live in dev; playtest by Lead + user; visual feedback list addressed.
- Exit: 60 fps on target phone tier, 25 level flow validated, user playtest pass.

**M3 — Systems complete**

- All modes implemented (campaign map, daily, weekly, endless, album, achievements,
  shop/cosmetics if approved), persistence/migrations, accessibility, localization hooks.
- Feedback system final (music beds, SFX set, haptic library).
- Exit: feature-complete, no placeholders; automated suite green.

**M4 — Content complete**

- 300 campaign levels generated + validated + sampled playtest; 12 centerpieces; 60 photos;
  24 curios + cosmetics; 12 seasonal event packs; daily seeds (10 years verified);
  80 achievements; difficulty telemetry/tuning.
- Exit: all content passes solver validation, memory/size budgets, soak test.

**M5 — Native mobile + TV + store packaging**

- iOS/Android shell builds with Rive native runtime/GPU canvas, Game Center + Play Games,
  haptics, audio, lifecycle; TestFlight/Internal track builds.
- tvOS + Android TV shells, 10-foot layout, remote/D-pad/gamepad tests; web TV mode.
- ASO assets complete (icon, screenshots, preview video, copy, keywords, events).
- Exit: device matrix pass (phones, tablets, TV), store checklist complete.

**M6 — Polish, playtest, launch candidate**

- Continuous review loop by Lead: play sessions via captures/device builds, visual and feel
  critique, adversarial QA, perf soak, crash-free, accessibility audit, audio/haptic audit,
  localization QA, store metadata QA.
- Regression fixes → re-verify until polish bar met; user final playtest/sign-off, then
  release.

### Verification & review protocol (every milestone)

- **Per edit:** `rive rive/ --verify`; targeted `rive rive/ --screenshot --advance=1`
  (+`--data/--pointer/--commands`) and inspect output; `rive rive/ --test` for sim.
- **Per PR/merge:** affected tests (`bun test`), site checks (`bun run check` / typecheck),
  `rive --bench=600` budget check, screenshot matrix (portrait/landscape phone, tablet,
  desktop 1440p, TV 1080p/4K, reduced motion, colorblind glyphs, all art angles).
- **Playtest harness:** scripted deterministic replays run through the sim; host E2E
  smoke (load page, canvas present, play a level via pointer/keys); capture sheets + short
  video; Lead reviews visuals and gives actionable feedback every iteration; fresh-eyes
  reviewer agents test onboarding and difficulty.
- **Definition of Done (release):** all modes/content, no known Sev1/Sev2 bugs, perf budgets
  met on device matrix, accessibility + reduced motion, audio/haptic coverage 100%,
  save migration tests, store assets/ASO complete, privacy/age/IAP requirements met,
  user sign-off.

### Risks & mitigations

| Risk                                                              | Mitigation                                                                                                                                 |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Rive GPU canvas experimental (web/native API changes)             | Pin runtime versions; isolate renderer behind `render/`; Phase 0 spike; fallback quality tiers                                             |
| Photorealism too heavy for phones                                 | Budgets + adaptive tiers; baked-lighting fallback; bench gates each milestone                                                              |
| Free plan publish limit (50/mo) & 10 MB/1000-script cap           | Local verify/screenshots unlimited; batch publishes at milestones; procedural levels + compact blobs; split chapter `.riv` packs if needed |
| Audio mixing/latency differences across hosts                     | Phase 0 bake-off (Rive Audio vs host WebAudio); shared loudness targets; device audit                                                      |
| Native shell integration unknown (Expo app location/capabilities) | M5 kickoff audit; fallback minimal Swift/Kotlin shells + WebView web build                                                                 |
| TV platform differences (tvOS has no WebView)                     | Native tvOS shell with Rive Apple runtime (tvOS 16+); Android TV Compose or WebView shell; 10-foot focus tests                             |
| Name/trademark conflicts                                          | Candidate search clean; formal App Store Connect/name + trademark check before M1 sign-off                                                 |
| Content quality at 300 levels                                     | Solver + difficulty scoring + sampling playtests + telemetry-style tuning                                                                  |

### Open decisions (needed now)

1. **Name:** Hauntloop (recommended) / Séance Sort / Spiritrail / Spectral Sort / other.
2. **Art style:** pick after M1 look-dev frames (your lean: macro product photography or
   cinematic — both are produced in M1).
3. **Monetization:** free + cosmetic IAP (recommended) / premium / no IAP at all.
4. **TV scope:** tvOS + Android TV + smart-TV web (recommended all) or subset.
5. **Native shell path:** existing Expo host shell (needs its location/repo access) vs new
   minimal Swift/Kotlin shells.
6. **Launch languages:** English only vs additional locales.
