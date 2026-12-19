# Spectral Sort

Photoreal 3D ghost/paranormal flow-sort puzzle. Browser game inside the Astro site
(`/experiments/spectral-sort/`), built as a Rive script-only project (AnimaScript + WGSL
GPU canvas, true 3D).

**Art direction (locked):** Look 01 — _Séance Table / macro product photography_.
Warm studio key + candles, mahogany, brass, glass cloche, deep espresso bokeh backdrop,
bone/gold UI with Cinzel + Inter Tight. The four look-dev candidates are kept in
`lookdev/` and `lookdev-renders/`.

## Quality pass v4 — AAA polish

![Title](game-renders/v4/01-title.jpg)

The operator asked for higher quality across the board; v4 is a full-stack craft pass over
the complete v3 game (no new feature count, same 300 levels and save format):

- **3D séance table, rebuilt.** The cartoon bell-jar ghost is replaced by a slender veiled
  Victorian spirit — translucent shrouded figure with downcast glowing eye smudges, draped
  mantle, flowing S-plume tail, internal ectoplasm noise, Fresnel/moon rim and key sheen;
  reacts to mood/pop/flash/winGlow. Richer cloche glass (Fresnel/refraction/dispersion,
  thickness, smudge film, studio strip highlights, dark cool transmitted room wash; orbs
  behind the dome no longer leak in as warped blobs), turned 7-piece brass finial and base,
  figured mahogany with varnish micro-roughness and engraved occult compass + constellation
  inlay, aged props (embossed grimoire, dried botanicals, hand bell, tarot/spirit cards,
  key ring, sealing wax, candlestick with wax drip), damask/mullioned backdrop, moon wash +
  warm key, volumetric candle cones, dust motes, contact AO and richer reflections.
- **Filmic post pipeline.** 24-tap golden-angle DOF focused on the ghost/lead orbs with
  highlight-weighted creamy bokeh and foreground melt, two-scale bloom (tight core, mid
  halo, wide halo, subtle cool anamorphic highlight streak), corner-weighted chromatic
  aberration, ACES + sRGB transfer with highlight rolloff, 12 distinct restrained chapter
  grades (ch 0 = warm gold Look 01 baseline), vignette, 35 mm luma-weighted grain and
  triangular dither. Tap budget cut (65 worst-case vs v3's 77).
- **HUD/UX redesign.** New gold/bone/ink visual system with leather/glass panels, beveled
  gradient buttons, filigree corners, double hairlines, ornaments with animated glint,
  micro-icons and fitted text. Title is now hero-first: top wordmark lockup + daily chip +
  sound chip, bottom command dock (Continue, Chapters, Daily, Weekly, Endless, Album);
  compact uses a left ledger panel beside the hero. Chapters (chapter-tinted cards, roman
  medallions, progress gems), Level grid, Play HUD (medallion pause, brass candle dish,
  glass progress bar, jeweled emitter rings, refined lead rings including cursed 3-pip
  plates), Pause, Tutorial, staged Result modals, Album plates (chapter-silhouette motifs,
  vignettes, grain, double frames, upgraded detail modal), toasts. Hover lift/glow, sheen
  and tab animations added; watermark-safe title bottoms.
- **Richer sound world.** New deterministic synth toolkit (inharmonic bell/glass modes,
  membrane drums, wood bodies, bowed-glass, formant choir, noise textures, saturation,
  FDN reverb, soft limiter) rebuilding all 39 mono PCM WAVs: five distinct hit families
  with tier-brightening, layered event one-shots, and a 10.0 s loop-safe séance ambient
  (32 kHz, warm choir/drone, hearth, clock, distant chimes/whispers). Total 2.05 MiB,
  peaks −3..−1.6 dBFS one-shots / −12 dBFS ambient, no clipping.
- **Motion, camera & feel.** Directed menu camera drift/breathing + pointer lean, wide→tight
  play-entry zoom, win push/lose pull-back spring, damped shake spring, one-candle tension
  breath, 250 ms dip-to-dark screen transitions with input locking and midpoint navigation
  (pause/resume 200 ms), sim freeze during play fade-out, result reveal lock/staging,
  spring score roll, eased floats, star/haptic timing, richer haptic sequences (existing
  host codes), toast slide/scale, and adaptive resolution targeting a 50–59 fps deadband
  (down −0.09 after 2 windows <50 fps, up +0.05 after 3 windows >59 fps, handheld caps).
- **Gameplay depth & level composition.** Chapter I locked; Chapters II–XII rebuilt with
  eight pacing archetypes (opener, Veiled Procession, single-lane Breath, Wildcard Respite,
  Cursed Gauntlet, single-lane Sprint, chapter Finale, interleaved rises), curated
  evocative names, climaxes escalating per chapter. Manifest payout scales with combo
  mult (+ resonance tithe), Ecto Burst always fires at 10-combo with a bonus, candle loss
  grants a mercy slow-mo on the returning spirit, and Resonance absorb feedback is juicier.
  Daily gets a ritual V-W-C spread; each Weekly modifier has a recognizable pattern
  personality; Endless special cadence is wave-shaped with capped special runs.
- **Web host polish.** Riv preload, Retry button + refined fallback copy, live UTC
  day/week refresh on timer/visibilitychange, updated accessible instructions, reduced
  motion support, social/meta tags.

| Chapters (1920×1080)                                     | Level select — Chapter II                                    |
| -------------------------------------------------------- | ------------------------------------------------------------ |
| ![Chapters](game-renders/v4/02-chapters.jpg)             | ![Levels](game-renders/v4/03-levels.jpg)                     |
| **Play — crystal cloche, jewel orbs, emitters**          | **Cursed spirit — strike two**                               |
| ![Play](game-renders/v4/04-play.jpg)                     | ![Cursed](game-renders/v4/05-cursed-strike.jpg)              |
| **Campaign result**                                      | **Spirit Album — plates**                                    |
| ![Result](game-renders/v4/06-result.jpg)                 | ![Album](game-renders/v4/07-album.jpg)                       |
| **Portrait — Title (780×1688)**                          | **Portrait — Album**                                         |
| ![Portrait title](game-renders/v4/08-portrait-title.jpg) | ![Portrait album](game-renders/v4/09-portrait-album.jpg)     |
| **Compact — Title (844×390)**                            | **Compact — Chapters**                                       |
| ![Compact title](game-renders/v4/10-compact-title.jpg)   | ![Compact chapters](game-renders/v4/11-compact-chapters.jpg) |

## Game overview

- **300-level campaign, 12 chapters × 25.** Chapter I _The Drawing Room_ keeps the
  original tutorial and curve; Chapters II–XII ramp 32→84 orbs, speed 0.108→0.195, 4 then
  5 colors, with archetype-paced set-pieces and a distinctive finale in every chapter.
  Every level is generated and validated by a human constraint solver (reaction 0.16 s,
  cadence 0.21 s, 0 candles lost, margin ≥ 0.35 s).
- **Spirits.** Normal, **veiled** (two taps: crack then release), **wildcard** (any active
  emitter), **cursed** (three taps: two 35×mult strikes then 150 base absorb). Resonance
  ×1.5 window, MANIFEST every 5 charged spirits in a vessel (combo-scaled + resonance
  tithe), ECTO BURST slow-mo every 10-combo (+ bonus), three candles with mercy slow-mo
  after a loss. Wrong taps only break combo.
- **Daily Séance** (UTC-day seed: 24 orbs, 4 colors, 3 veiled/1 cursed/2 wildcard, ritual
  spread), **Weekly Haunt** (Monday-week seed, 36 orbs, 5 colors, four pattern-shaped
  modifiers: Swift Currents, Veiled Tide, Wild Hunt, Cursed Choir), **Midnight Loop**
  (auto-refilling endless lanes, colors 3→4→5 at 10/28 absorbed, wave-shaped special
  cadence, speed ramp, never wins).
- **Spirit Album** — 60 spirit photographs (chapter-star thresholds 3/9/18/30/45), 12
  centerpieces (all 25 levels in a chapter), 24 curios, 80 honors with procedural spirit
  plates, locks/hints, detail modals and progress.
- **Save v3** `SS3:...` (21 ints, 300 stars, 300 bests) with `SS1`/`SS2` migration;
  host supplies UTC `day`/`week`/`dayLabel`, localStorage save, haptic patterns, keyboard
  bridge.

## Controls

- **Pointer / touch:** tap the glowing 3D emitter vessel matching the lead spirit;
  chapter cards, level tiles, album tabs/cards/pagers/detail close, pause and result
  buttons are clickable.
- **Keyboard:** `1`–`5` emitters, `Space`/`Enter` confirm, `Esc`/`P` pause/back, `R`
  restart current level/mode, `M` mute, `Backspace` back / skip tutorial, `1`–`4` album
  tabs while in the album.
- **Haptics:** resonant `11`, burst `12`, manifest `5` (+echo `10`), absorb `1`/`2`/`3`,
  crack/strike `4`, wrong `6`, candle lost `7`, win `8`, lose `9`, UI/toast `10`, plus
  timed echo sequences added in v4.

## Architecture

```
game/
  rive.yaml           main: Game, scripting: wasm, artboard 1920x1080
  game.rml            Artboard + Root Layout + ScriptedLayout("main.as") + Bridge ViewModel
                      + FontAssets + 39 AudioAssets
  sim.as              v3/v4 simulation: dual lanes, resonance, veiled/wildcard/cursed,
                      practice, deterministic Daily/Weekly solver-retry, Endless refill,
                      v4 pacing/feedback tunes, events, writeOrbs/remainingKind/leadHits
  sim_test.as         87 AnimaScript tests (excluded from shipped rev)
  levels.as           generated 300-level campaign (Chapter I locked + v4 archetypes)
  collection.as       generated Spirit Album data (60/12/24/80) + helpers
  main.as             screens, tutorial, modes, save v3, stats/toasts, results, audio/haptic,
                      v4 transitions/camera springs/haptic queue/adaptive quality controller
  render.as           GPU renderer, UBO v2 (1200 B, 32 orbs), chapter grade in h10.z,
                      aspect-exact projection, DPR/handheld resolution caps, smooth scaler
  hud.as              v4 HUD toolkit + all screens (hero-first title, chapters, levels,
                      play HUD, pause, tutorial, staged results, album plates, toasts)
  scene.wgsl          v4 raymarched Look 01 diorama: veiled spirit, cloche glass, brass,
                      figured mahogany + inlay, aged props, candles/moon lighting, jewel orbs
  post.wgsl           v4 film pipeline: 24-tap DOF, 38-tap bloom/streak, CA, ACES+sRGB,
                      12 chapter grades, vignette, 35 mm grain + dither (65 taps worst case)
  audio/*.wav         39 synthesized SFX/ambient assets (v4 mix; ambient 10.0 s @ 32 kHz)
  fonts/*.ttf         Cinzel SemiBold, Inter Tight Medium (OFL 1.1)
tools/
  gen-levels.ts       deterministic 300-level generator + solver + archetype validation
  gen-collection.ts   deterministic Spirit Album content generator + validator
  verify-seeds.ts     Daily/Weekly generator mirror + 3650/520-seed solver verification
  gen-sfx.ts          deterministic v4 39-WAV synthesizer (FDN reverb, layered synthesis)
  build-lookdev-shaders.ts   lookdev template generator (lookdev/ only)
  shaders/            lookdev templates (not used by game/)
lookdev/              look-dev Rive project (4 art directions; macro = chosen)
lookdev-renders/      01-macro.jpg (chosen), 02-cinema.jpg, 03-cabinet.jpg, 04-photo.jpg
game-renders/         v2/v3 archive + v4/ curated quality-pass screenshots (JPEG)
web/Game.tsx          React host: @rive-app/webgl2, splash, save/haptic/key/clock bridge
QUALITY_V4.md         v4 quality-pass brief and delivery record
RELEASE_V3.md         v3 complete-web-game contract
REFINEMENT_V2.md      v2 contract (gameplay, UBO, camera, tutorial, 3D brief)
```

### Uniform buffer contract (UBO v2 — unchanged layout)

1200 bytes: header `h0..h10` (offsets 0..172) + `orbs[32]` at offset 176 (stride 32).

- `h7.x` / `h8.y` lead kind codes: -1 none, 0 normal, 1 veiled, 2 cracked, 3 wildcard,
  4/5/6 cursed fresh/hit1/hit2.
- `h10.z` (byte 168) = chapter palette index `0..11`; `h9` pointer/shake/zoom (also v4
  directed menu camera channels).
- Orb `info.z` = `renderKind + lane*8` (5/6/7 = cursed states); `info.x` hue; `info.w`
  lead flag 1 outer / 2 inner.

### Host bridge (ViewModel `Bridge`)

- `boot`, `save` (SS3; legacy SS1/SS2 migrate), `day`, `week`, `dayLabel` (refreshed by
  the host every 30 s / on visibility and re-read by `main.as` each frame), `haptic`
  (`seq*16+code`), `key` (1–5 emitters, 10 confirm, 11 pause/back, 12 restart, 13 mute,
  14 back/skip; reset to 0 after read), `ready`.

## Commands

```sh
# From repo root
bun src/experiments/spectral-sort/tools/gen-levels.ts     # 300 levels, solver + archetypes
bun src/experiments/spectral-sort/tools/gen-collection.ts # album content + validation
bun src/experiments/spectral-sort/tools/verify-seeds.ts   # 3650 daily + 520 weekly seeds
bun src/experiments/spectral-sort/tools/gen-sfx.ts        # regenerate 39 v4 WAV assets (deterministic)

# Rive CLI (v1.15.0, ~/.rive/bin)
cd src/experiments/spectral-sort
rive game --verify                    # compile all scripts + WGSL, 0 errors / 0 warnings
rive game --test                      # 87/87 simulation tests
rive game --screenshot=out.png --advance=1s --viewport=1920x1080
rive game --commands                  # scripted flows, data key=N, screenshots, data-dump
rive game --bench=120                 # advance/render/memory bench
rive game --publish                   # signed game/build/spectral-sort.riv (free-plan splash)
cp game/build/spectral-sort.riv ../../../public/experiments/spectral-sort/spectral-sort.riv

# Web
bun run dev                           # /experiments/spectral-sort/
bun run build                         # production build
bunx oxlint --deny-warnings src/experiments/spectral-sort/tools/*.ts src/experiments/spectral-sort/web/Game.tsx
bunx biome check src/experiments/spectral-sort/web/Game.tsx src/pages/experiments/spectral-sort/index.astro
```

## Verified state (v4)

- `rive game --verify`: 0 errors, 0 warnings; `rive game --test`: **87/87 passed**.
- `gen-levels.ts`: **300/300 PASS**, min margin **0.402 s**, 16467 orbs, speed
  0.070–0.195, deterministic byte-identical output.
- `verify-seeds.ts`: daily **3650/3650** (minMargin 0.484 s, avgAttempts 1.00), weekly
  **520/520** (minMargin 0.350 s), parity 8. `gen-collection.ts`: PASS deterministic.
- `gen-sfx.ts`: deterministic; 39/39 valid mono 16-bit PCM; audio 2.05 MiB; ambient
  10.000 s @ 32 kHz with loop seam at 9.85 s; one-shot peaks −3..−1.6 dBFS.
- `bun run build`: exit 0; oxlint + biome clean on changed TS/TSX/Astro.
- Browser (headless WebKit 1365×768, final published `.riv`): loads without fallback,
  preload works, title/tutorial/skip/save SS3 persists across reload, no runtime errors,
  adaptive scaler settles to a 50–59 fps band; final title/play screenshots captured.
- CLI matrix (v4): title→chapters→levels→play, cursed fresh/hit1/hit2, campaign win +
  result staging, Daily/Weekly/Endless flows, album tabs/detail, portrait 780×1688,
  compact 844×390, transition input-lock checks, save v3 round-trip + legacy migration.
- Curated final renders: `game-renders/v4/01…12*.jpg`.

## Notes / limits of this prototype

- Rive web files are signed via `rive game --publish`; on the free Workspace the Rive
  splash/watermark bar plays (production upgrades Workspace).
- `.riv` is ~3.92 MB (script + shader text + 2.05 MiB PCM audio): compress audio before
  shipping mobile; stream or pack assets in production.
- Shader cost is bounded (march ≤92 steps, post 65 worst-case taps) with DPR/handheld
  caps and adaptive resolution; real-device phone/TV performance is still untested.
- English-only strings for now; i18n (20 locales from `../moonbell-manor`), monetization
  (ads + lifetime ad-free), TV (tvOS/Google TV), Game Center/Play Games, leaderboards and
  store packaging remain deferred to the production repo (see
  `../next-game/IMPLEMENTATION_PLAN.md`).
