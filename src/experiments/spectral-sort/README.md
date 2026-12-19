# Spectral Sort

A photoreal 3D ghost/paranormal **Zuma-style marble shooter** on a Victorian séance table.
Browser game inside the Astro site (`/experiments/spectral-sort/`), built as a Rive
script-only project (AnimaScript + WGSL GPU canvas, true 3D).

**Art direction:** Look 01 — _Séance Table / macro product photography_. Warm studio key
and candles, mahogany, brass, glass cloche, veiled spirit, deep espresso bokeh backdrop.
Typography/UI: Cormorant Garamond, Spectral, Jost (OFL).

## Gameplay

- **Aim and fire** spirit orbs from the launcher into a winding chain of coloured orbs.
  A shot inserts where it strikes; **3 or more matching** in a row pop, gaps accelerate
  closed, and newly joined groups cascade for combo bonus.
- **The chain** flows along a front-visible three-arc serpentine around the cloche. If its
  head reaches the veil well, a candle is extinguished and the chain is pushed back; lose
  all three candles and the run ends. Clear the level's orb queue to win; campaign stars
  are 3/2/1 for 0/1/2 candles lost.
- **Orb kinds:** normal colours, **wildcard** (joker, matches any colour), and veiled/
  cursed spirit variants that award bonus points and feed collection stats.
- **Shooter:** held orb + next-orb preview + swap; shooter orb colours are always drawn
  from colours present in the active chain so streams cannot become unwinnable. Hold
  ~0.16 s cooldown; fired orbs fly at 4.0 u/s and collide via swept checks.
- **Modes:** 300-level campaign (12 chapters × 25, existing queue/name/speed bank mapped
  to Zuma speeds 0.20–0.42 u/s), **Daily Séance** (UTC day, 24 orbs, 4 colours),
  **Weekly Haunt** (Monday week, 36 orbs, 5 colours, 4 modifiers: Swift Currents,
  Veiled Tide, Wild Hunt, Cursed Choir), **Midnight Loop** (continuous stream, colours
  3→4→5 at 10/28 released, ramping speed, never wins).
- **Tutorial:** four-step interactive practice flow — welcome card, aim/fire step,
  match-3 step, done card — with skip/replay support.
- **Meta:** Spirit Album (60 photographs, 12 centerpieces, 24 curios, 80 honors), save v3
  (`SS3:...`) with legacy migration, toasts, streaks, bests, result modals.

## Controls

- **Pointer / touch:** move/hover or touch to aim; click/tap to fire; Swap button (or
  next-orb dock) swaps held and next orb; all menus/buttons are pointer/touch driven.
- **Keyboard:** `Left` / `Right` arrows rotate aim, `Space`/`Enter` fire/confirm, `S` or
  `Down` swap, `P`/`Esc` pause/back, `R` restart, `M` mute, `Backspace` back/skip
  tutorial, `1`–`4` album tabs.
- **Haptics:** layered host codes for pop, cascade, manifest, crack, miss, breach, win,
  lose, UI and toast (no new native codes required).

## Rendering & performance — "Moonlit Victorian Séance" look

- **3D scene (`scene.wgsl`):** raymarched séance table staged in a defocused gothic
  parlour: central traceried lancet window with moon disc plus flanking lancets, heavy
  teal/wine drapes, wainscot/bookcase silhouettes and chandelier bokeh; radial volumetric
  moonbeam shafts with drifting smoke/dust. A larger spectral apparition in the cloche —
  gothic hood/veil, cape, bell gown, curling ectoplasm tendrils, swirling nebula core,
  hollow eyes, feathered cyan rim, ecto motes — responds to mood/pop/flash/win. Living
  table: rotating rune band, glowing engraved compass rings, constellation lines, molten
  gold + spectral teal sigils, candle pools/smoke wisps/rising embers, reflective navy
  lacquer; turned brass, wax subsurface, liquid-filled emitter reliquaries; jewel-saturated
  glass chain orbs with spectral rims. `chapPal()` keys 12 chapter moods (moon, ghost,
  sigil, drape, haze) from `h10.z`. Bounded adaptive quality tiers keyed by UBO `h10.w`
  (q<0.85/<0.65/<0.45): raymarch 92→74→58→44 steps, cloche 24→16→12→8, reflections
  18→12→8→6, lens 14→10→6→4, flame 16→12→8→5, shadows 14→10→8→6, AO 4→3→2→1.
- **Post (`post.wgsl`):** cold indigo/teal moonlit shadows + warm amber/gold candle
  highlights, deeper S-curve/ACES, richer saturation, split-tone, 12 hand-tuned chapter
  grades (flagship Moonlit Séance through emerald/sapphire/rose/burgundy/ember/silver/
  bronze/violet variants), depth-hazed far background (focal table/orbs stay clear),
  warm/cool halation, restrained anamorphic streak + soft vertical glint, tightened
  photographic DOF, chromatic aberration, cinema vignette, luma-weighted 35 mm grain +
  dither. Existing cues drive spectral bloom/streak/CA on pop/cascade/manifest/burst,
  golden win bloom, and edge-only crimson danger/wrong pulses. Tap count 65→47→35→23
  across quality tiers with matched brightness.
- **Renderer (`render.as`):** native-DPI target capped at 2.2 MP / side 2400, internal 2×
  supersample-friendly render target, HDR→LDR→FXAA 3.11 pass. Adaptive quality steps a
  uniform-only shader tier (no target resize/hitch) targeting 50–59 fps; floor 0.35.
- **HUD (`hud.as`):** luxury type/button/panel system with measured text fitting; Zuma
  aim guide/reticle, next-orb + Swap dock, tutorial overlay/cards, no legacy emitter
  targets. Full control fit audit across 22 viewports.

## Architecture

```
game/
  rive.yaml        main: Game, scripting: wasm, artboard 1920x1080
  game.rml         Artboard + Root Layout + ScriptedLayout("main.as") + Bridge ViewModel
                   + FontAssets (Cormorant/Spectral/Jost) + audio assets
  sim.as           Zuma simulation: 512-sample equal-arc serpentine path LUT, chain/queue
                   streaming, swept shot collision/insertion, match/cascade, combo/score,
                   candles/breach/rewind, practice loop, Daily/Weekly/Endless, writeOrbs,
                   events + legacy stubs
  sim_test.as      57 AnimaScript tests (path, chain, shots, matching/cascades, breach,
                   modes, 300-level sweep, scripted wins, render slots, legacy surface)
  levels.as        generated 300-level campaign queue/name/speed/colour bank
  collection.as    generated Spirit Album data + unlock helpers
  main.as          screens, input (pointer aim + keyboard), tutorial flow, modes, save v3,
                   stats/toasts, results, audio/haptics, camera, adaptive shader-tier loop,
                   aim-guide projection (render.screenToPlane / project)
  render.as        GPU renderer, UBO v2 (1200 B, 32 orbs), h10.w quality tier, aspect-exact
                   project(), screenToPlane() inverse camera raycast, DPR/2.2 MP caps, FXAA
  hud.as           luxury HUD toolkit + all screens; Zuma play HUD (aim guide, reticle,
                   next/swap dock, top HUD), tutorial, chapters/levels/album/pause/result
  scene.wgsl       hyperreal séance table scene + adaptive quality tiers
  post.wgsl        film post pipeline + adaptive tap tiers
  fxaa.wgsl        FXAA 3.11
  audio/*.wav      39 synthesized SFX/ambient assets (ambient 10.0 s @ 32 kHz)
  fonts/*.ttf      Cormorant Garamond SemiBold/Italic, Spectral Regular/Italic,
                   Jost Regular/Medium (OFL)
tools/
  gen-collection.ts, gen-sfx.ts, gen-levels.ts, verify-seeds.ts (level-bank generation/
                    legacy solver tools), build-lookdev-shaders.ts
lookdev/           look-dev Rive project (4 art directions; macro = chosen)
web/Game.tsx       React host: @rive-app/webgl2, splash, save/haptic/key/clock bridge
public/experiments/spectral-sort/spectral-sort.riv  published signed game
```

### UBO v2 layout (unchanged 1200 bytes)

Header `h0..h10` (offsets 0..172) + `orbs[32]` at 176 (stride 32).

- `h10.z` = chapter palette index 0..11; `h10.w` = adaptive shader quality tier 0.35..1.0
  (0/unwritten falls back to full quality).
- Orb `info.x` hue, `info.z` = renderKind (0 normal, 1 wildcard, 2 veiled, 5 cursed), lane
  bits unused by Zuma; `info.w` unused.
- Legacy lead/emitter channels remain allocated for shader compatibility; Zuma writes
  no lead orbs (chain + shot + held ≤28 slots).

### Host bridge (ViewModel `Bridge`)

`boot`, `save` (SS3; SS1/SS2 migrate), `day`, `week`, `dayLabel` (refreshed every 30 s /
on visibility), `haptic` (`seq*16+code`), `key` (10 fire/confirm, 11 pause/back,
12 restart, 13 mute, 14 back/skip, 15 aim left, 16 aim right, 17 swap; arrows may repeat;
reset to 0 after read), `ready`.

## Commands

```sh
# Rive CLI (v1.15.0, ~/.rive/bin)
cd src/experiments/spectral-sort
rive game --verify                    # compile scripts + WGSL, 0 errors / 0 warnings
rive game --test                      # Zuma simulation tests (57/57)
rive game --commands                  # scripted flows: pointer/key/data/screenshot/viewport
rive game --bench=60                  # advance/render/memory bench
rive game --publish                   # signed game/build/spectral-sort.riv (free-plan splash)
cp game/build/spectral-sort.riv ../../../public/experiments/spectral-sort/spectral-sort.riv

# Web (repo root)
bun run dev                           # /experiments/spectral-sort/
bun run build
bunx oxlint --deny-warnings src/experiments/spectral-sort/tools/*.ts src/experiments/spectral-sort/web/Game.tsx
bunx biome check src/experiments/spectral-sort/web/Game.tsx src/pages/experiments/spectral-sort/index.astro
```

## Verified state (v7)

- `rive game --verify`: 0 errors / 0 warnings. `rive game --test`: **57/57 passed**.
- CLI flow proofs: fresh title → Tutorial WELCOME → BEGIN → AIM shot → MATCH pop → DONE →
  fresh level start + save; pointer aim/fire/swap; three-breach loss → result modal;
  landscape 1920×1080, portrait 390×844, compact 844×390, iPad/tablet layouts.
- `rive game --publish`: signed local build (4.36 MB) copied to `public/`.
- Web: `bun run build` completes (21 pages); `oxlint` + `biome check` clean on changed
  TSX/Astro.
- Final visual proof inspected from repo: title/play 1920×1080, portrait 390×844,
  compact 844×390; chapter grades 0–11 and quality tiers previewed by worker copies.
- Headless software bench (`--bench=60`): advance mean 0.091 ms; render mean 108.7 ms
  (software raster, load-dependent — real GPU/device timing still to be validated;
  adaptive shader tiers cut scene/post work on slower devices).
- Content: 300 campaign levels load/interleave queues deterministically; Daily/Weekly/
  Endless seeds and colour growth verified in `sim_test.as`; 39 audio assets intact.

## Notes / limits

- Free-plan Rive publish carries the Rive splash/watermark bar; production Workspace
  removes it.
- `.riv` is ~4.65 MB (script+pod, shaders, fonts, 2.05 MiB PCM audio); compress audio
  before mobile shipping.
- English-only strings; i18n, monetization (ads + lifetime ad-free), TV (tvOS/Google TV),
  Game Center/Play Games, leaderboards and store packaging are deferred to the production
  repo. Legacy level/seed solver scripts remain for the level bank and are not used by
  Zuma runtime verification.
