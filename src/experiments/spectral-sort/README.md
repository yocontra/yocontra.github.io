# Spectral Sort

Photoreal 3D ghost/paranormal flow-sort puzzle. Browser prototype inside the Astro site
(`/experiments/spectral-sort/`), built as a Rive script-only project (AnimaScript + WGSL
GPU canvas, true 3D).

**Art direction (locked):** Look 01 — _Séance Table / macro product photography_.
Warm studio key + candles, mahogany, brass, glass cloche, deep espresso bokeh backdrop,
bone/gold UI with Cinzel + Inter Tight. The four look-dev candidates are kept in
`lookdev/` and `lookdev-renders/`.

## Playable v2 — "Twin Currents" + interactive tutorial (Chapter I, 25 levels)

![Title](game-renders/01-title.jpg)

- **Two concentric rails.** Outer (`R=1.45`) and inner (`R=1.03`) brass rails each carry
  their own spirit queue and lead orb. Tapping an emitter absorbs the matching lead that is
  more urgent (smaller distance to the veil; tie → outer). Single-lane levels use the outer
  rail only; **L6 Twin Currents** introduces the inner rail.
- **Direct 3D emitter taps.** The bottom dock is gone: the five 3D brass/glass reliquary
  emitters are the controls. Each is anchored by a projected HUD ring with keycap number,
  charge beads, gold target pulse when it matches any lead, absorb flange and wrong shake.
- **Resonance.** A lead glows gold once it is within the last `0.115` rad of the veil
  (~0.8–1.6 s depending on speed). Absorbing it then scores ×1.5, fires a gold `resFlash`,
  a `RESONANT` HUD tag + floating text, and haptic code 11. Waiting is risk/reward.
- **Orbs.** Normal, **veiled** (cracked crystal shell — two taps), **wildcard**
  (golden-rainbow opal — accepts any active emitter). Every 5 absorbed in a vessel →
  **MANIFEST** (+250, 5 beads reset). Every 10-combo → **ECTO BURST** slow-mo + banner.
- **Candles.** Three candles per level. A spirit that reaches the veil snuffs one and
  returns for another pass; three misses end the séance. Wrong taps only break combo.
- **Interactive tutorial (Level 1 "First Light").** Nine scripted steps: welcome,
  match-the-spirit, combo, three-candles, resonant release, veiled (two taps), manifest,
  wildcard, finish. Glass coach cards with pips, SKIP, target-emitter double rings, a
  ghost-finger pointer, wrong-tap hint on the tapped vessel (no penalty), and a practice
  safety net (missed spirits return without losing a candle). The scripted L1 queue keeps
  veiled and wildcard leads directly on the lesson's orb. Finishing resumes the remaining
  orbs for a real win; **Pause → HOW TO PLAY** replays it (returns to level select / title).
- **Progression & persistence.** Title (attract mode on both rails), chapter grid with
  stars/locks/bests, 5-button pause, win/lose result with staged star reveals. Save v2
  `SS2:<maxLevel>:<muted>:<tutorialDone>:<stars>:<bests>` with legacy `SS1` migration.

| Tutorial — tap step                           | Dual-lane play (L6)                         |
| --------------------------------------------- | ------------------------------------------- |
| ![Tutorial](game-renders/02-tutorial-tap.jpg) | ![Dual lane](game-renders/03-play-dual.jpg) |
| **Resonance (both leads gold)**               | **Result**                                  |
| ![Resonance](game-renders/04-resonance.jpg)   | ![Result](game-renders/07-result-win.jpg)   |
| **Level select**                              | **Pause (5 buttons)**                       |
| ![Levels](game-renders/08-levels.jpg)         | ![Pause](game-renders/09-pause.jpg)         |

| Portrait — tutorial                                         | Portrait — 5-color play                             | Compact landscape — play                     |
| ----------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------- |
| ![Portrait tutorial](game-renders/10-portrait-tutorial.jpg) | ![Portrait play](game-renders/11-portrait-play.jpg) | ![Compact](game-renders/12-compact-play.jpg) |

Also in `game-renders/`: `05-tutorial-welcome.jpg`, `06-tutorial-done.jpg`,
`13-wrong-tap.jpg`.

## Controls

- **Pointer / touch:** tap the glowing 3D emitter vessel that matches the lead spirit;
  wildcards accept any active emitter. Tutorial cards use their gold button; SKIP skips.
- **Keyboard:** `1`–`5` emitters, `Space`/`Enter` confirm (cards / result),
  `Esc`/`P` pause, `R` restart (restarts tutorial while in tutorial), `M` mute,
  `Backspace` back / skip tutorial card.
- **Haptics:** `navigator.vibrate` patterns driven by the Rive bridge with this priority:
  resonant `11`, burst `12`, manifest `5`, absorb `1`/`2`/`3` (combo-scaled), crack `4`,
  wrong tap `6`, candle lost `7`, win `8`, lose `9`, UI `10`. Android web vibrates; iOS
  web has no vibration API (native haptics later).

## Architecture

```
game/                 Rive project (script-only scripts + one RML artboard for the bridge)
  rive.yaml           main: Game, scripting: wasm, artboard 1920x1080
  game.rml            Artboard + Root Layout + ScriptedLayout("main.as") + Bridge ViewModel
                      + FontAssets (Cinzel, InterTight) + 39 AudioAssets
  sim.as              gameplay v2 simulation: two lanes, resonance, practice mode, events,
                      writeOrbs (32 slots, kind+lane*8, lead flags 1/2), remainingKind
  sim_test.as         55 AnimaScript tests (edit-time only, excluded from shipped rev)
  levels.as           generated chapter 1 data + names/speeds/colors/candles (do not edit)
  main.as             screen flow, 9-step tutorial state machine, direct emitter input,
                      camera parallax/zoom, save v2 + SS1 migration, audio/haptic/float bridge
  render.as           two-pass GPU renderer; UBO v2 (1200 B, 32 orbs), HDR target, blit,
                      shared camera rig + world->uv projection for HUD anchors
  hud.as              PlayView/LeadInfo/TutInfo; 3D-anchored emitter rings, dual lead rings,
                      tutorial cards/pointer/hints, 5-button pause, title/levels/result,
                      3 responsive modes (landscape 1080h, portrait 780w, compact <670h)
  scene.wgsl          raymarched Look 01 diorama: ghost, dual rails + veil gates, glass
                      spirit-pearl orbs, reliquary emitters, mahogany table, candles, cloche,
                      drawing-room backdrop, soft shadows/AO/reflections, UBO v2 dynamics
  post.wgsl           layout-aware DOF, ring-sampled thresholded bloom, CA, ACES + split
                      tone, danger vignette, flash/resFlash/burst/wrongFlash/winGlow, grain
  audio/*.wav         39 synthesized SFX/ambient assets (do not edit by hand)
  fonts/*.ttf         Cinzel SemiBold, Inter Tight Medium (OFL 1.1)
tools/
  gen-levels.ts       deterministic generator + human-constraint solver (reaction 0.16s,
                      cadence 0.21s, 0 misses, margin >= 0.35s) -> game/levels.as + table
  gen-sfx.ts          deterministic 39-WAV synthesizer
  build-lookdev-shaders.ts   lookdev template generator (lookdev/ only)
  shaders/            lookdev templates (not used by game/)
lookdev/              look-dev Rive project (4 art directions; macro = chosen)
lookdev-renders/      01-macro.jpg (chosen), 02-cinema.jpg, 03-cabinet.jpg, 04-photo.jpg
game-renders/         curated v2 gameplay screenshots (JPEG)
web/Game.tsx          React host: @rive-app/webgl2 runtime, splash, save/haptic/key bridge
REFINEMENT_V2.md      authoritative v2 contract (gameplay, UBO, camera, tutorial, 3D brief)
```

### Uniform buffer contract (UBO v2 — `scene.wgsl` / `post.wgsl` / `render.as`)

1200 bytes: header `h0..h10` (offsets 0..172) + `orbs[32]` at offset 176 (stride 32).
Full table and semantics in `REFINEMENT_V2.md` §2. Highlights:

- `h0` time/aspect/res; `h1` combo/danger/mood/flash; `h2–h4` emitter charges/pulses;
  `h3.z` outer lead hue; `h5` focusEmitter/ghostPop/orbCount; `h6` candles/wrongFlash.
- `h7` outer lead kind (-1/0/1/2/3)/res/innerLaneActive/inner res;
  `h8` inner lead hue/kind/winGlow; `h9` pointerX/Y, shake, zoom; `h10` resFlash, burst.
- Orb `info`: hue, flash, `renderKind + lane*8` (0 normal/1 veiled/2 cracked/3 wildcard/
  4 projectile), lead flag (0 none / 1 outer lead / 2 inner lead).
- Camera rig (shared verbatim by `scene.wgsl` and `render.as::project`): aspect-mixed
  base `ro/ta/focal` + pointer parallax + deterministic shake + win zoom dolly.

### Host bridge (ViewModel `Bridge`, bound to artboard `Game`)

- `boot` (string): host writes saved game before `play()`; script reads once.
- `save` (string): `SS2:<maxLevel>:<muted>:<tutorialDone>:<25 stars>:<25 comma bests>`;
  legacy `SS1:<maxLevel>:<muted>:<stars>:<bests>` loads with `tutorialDone=true`.
- `haptic` (number): `seq * 16 + code`; host decodes `code = trunc(v) % 16`.
- `key` (number): 1–5 emitters, 10 confirm, 11 pause, 12 restart, 13 mute, 14 back/skip;
  script resets to 0.
- `ready` (boolean): set after boot; host dismisses splash.

## Commands

```sh
# From repo root
bun src/experiments/spectral-sort/tools/gen-levels.ts   # regenerate + validate levels.as
bun src/experiments/spectral-sort/tools/gen-sfx.ts      # regenerate 39 WAV assets (unchanged)

# Rive CLI (v1.15.0, ~/.rive/bin)
cd src/experiments/spectral-sort
rive game --verify                    # compile all AnimaScript + WGSL, 0 errors/0 warnings
rive game --test                      # 55/55 simulation tests
rive game --screenshot=out.png --advance=30
rive game --screenshot=out.png --advance=30 --viewport=780x1688
rive game --publish                   # signed build/game/spectral-sort.riv (free plan splash)
cp game/build/spectral-sort.riv ../../../public/experiments/spectral-sort/spectral-sort.riv

# Web
bun run dev                           # page at /experiments/spectral-sort/
bun run build                         # production build includes the page
bunx oxlint --deny-warnings src/experiments/spectral-sort/tools/gen-levels.ts src/experiments/spectral-sort/web/Game.tsx
bunx biome lint src/experiments/spectral-sort/tools/gen-levels.ts src/experiments/spectral-sort/web/Game.tsx src/pages/experiments/spectral-sort/index.astro
```

`rive game --commands` takes one command per line (`advance 1s`, `viewport 390x844`,
`pointer click@x,y`, `data key=10`, `data boot=<save>`, `screenshot path`, `data-dump path`,
`reload`, `quit`); see `rive docs workflow`. Key codes are tested through `data key=<code>`
followed by a short `advance`.

## Notes / limits of this prototype

- Rive web files must be signed via `rive game --publish`; on the free Workspace the Rive
  splash plays at startup (watermark). Production should upgrade the Workspace.
- `.riv` is ~2.65 MB: PCM WAVs are ~1.7 MB of it; compress audio before shipping mobile.
- 3D perf: headless Chromium measured ~51–54 fps at 1365×768 desktop and ~41 fps @2x
  portrait emulation (software-ish GL); adaptive render scale steps 0.55–1.0 around 48/58
  fps. Real-device phone/TV performance is still untested; post grows DOF to 34 taps and
  bloom to 34 taps, scene march ≤92 steps, glass refraction 24 steps.
- Tutorial copy and HUD strings are English-only for now; i18n (20 locales from
  `../moonbell-manor`), monetization (ads + lifetime ad-free), TV (tvOS/Google TV via Rive),
  Game Center/Play Games, and store packaging are deferred to the move into the game's own
  repo (see `../next-game/IMPLEMENTATION_PLAN.md`).
- Keyboard back/skip (`Backspace` = key 14) is the only way to skip the tutorial card from
  a keyboard; pointer/touch use the SKIP pill.
