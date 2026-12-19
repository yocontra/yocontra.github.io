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

## Rendering & performance — v10 visual overhaul

- **3D scene (`scene.wgsl`):** raymarched séance table staged in a readable defocused
  gothic chamber: dark panelled wall, traceried lancet windows/mullions/moon disc, modeled
  velvet drapes, sconces/lantern bokeh, fog and moonbeams; all 12 chapters have distinct
  landmark backdrops (Drawing Room chandelier/triple lancets, Conservatory glass vault,
  Library book wall/ladder, Ballroom chandelier/gilt mirrors, Chapel rose window, Nursery
  round windows/mobile, Observatory armillary/telescope/starfield, Parlor mirror/mantel,
  Cellar vault/barrels/embers, Gallery portrait wall/spotlight, Bell Tower belfry/bell,
  Hollow Hour eclipse/corona/broken arches). The 1.55× portrait hero scale and camera
  framing (landscape `ro(0,1.86,4.38)`, portrait `ro(0,4.77,4.46)`, aspect-aware) are
  mirrored in `render.as::project`/`screenToPlane`; a subtle camera float stays in sync.
  The redesigned apparition is an asymmetric hooded veiled spirit with raised beckoning
  hand, lowered hand, drifting tail/streamers, gaunt shadowed face with cold eye pinpoints
  and animated hover/breath/arm/veil motion, cold ivory/cyan/violet folds and two-layer
  translucent core + Fresnel rim. The clear bell cloche has dark indigo backing, refracted
  table/rings, Fresnel-only edges and localized curved highlights (no cylinder stripe or
  centerline seam), a cast-brass loop finial, and a smooth turned ebony/onyx plinth with
  3 polished brass bands. Mahogany lacquer table has wood grain/chatoyance, a carved rim,
  apron and brass bead; candelabra, wax-gradient candles with drips/melted rims/warm
  flame geometry, brass cups, smoke/embers/dust in beams, rotating compass/constellation
  inlays and warm ember-gold sigils. Chain orbs use five separated jewel hues (amber-gold,
  deep teal, royal violet, crimson-rose, pearl silver-blue) with tinted highlights, per-hue
  internal signatures and contact AO; held/shot orbs use the same material. `chapPal()`
  keys the 12 chapter moods from `h10.z`. Bounded adaptive quality tiers keyed by UBO
  `h10.w` (q<0.85/<0.65/<0.45) remain in place.
- **Post (`post.wgsl`):** depth-masked grade so far backdrop recedes (~1.3–1.5 stops
  darker, desaturated) while gameplay orbs, brass and warm practicals are protected
  (Ch10 "Cracked Cameo" is deep blue-charcoal with bone highlights and coral accent, not
  a pastel wash; Daily teal no longer shifts brass olive). 12 chapter grades keep distinct
  moods (Ballroom crimson, Observatory indigo/starlight, Parlor burgundy, Gallery moon-blue,
  Hollow Hour plum + amber candles, etc.). Hue-preserving max-channel ACES rolloff, raised
  bloom thresholds/radii (base 0.17) with pale-core protection, tightened photographic DOF
  (no bottom melt), softened vignette with scene-tinted corner lift, fine film grain +
  dither against banding, and cue-reactive spectral bloom/streak/CA retained. Lose-result
  grade preserves scene detail at ~40–50% with indigo-violet ambient, controlled candle
  pool and no edge orange spill. Tap count 65→47→35→23 across quality tiers with matched
  brightness.
- **Renderer (`render.as`):** native-DPI target capped at 2.2 MP / side 2400, internal 2×
  supersample-friendly render target, HDR→LDR→FXAA 3.11 pass. Adaptive quality steps a
  uniform-only shader tier (no target resize/hitch) targeting 50–59 fps; floor 0.35.
  `project` and `screenToPlane` mirror the scene camera including portrait framing, hero
  scale anchors and camera float.
- **HUD (`hud.as` + `main.as`):** luxury type/button/panel system with measured text fitting;
  redesigned additive spectral aim system (dotted hue-tinted thread, target-orb ring/halo,
  dashed insertion marker, open no-hit endpoint) plus muzzle pulse, hue comet/shot trail,
  impact ring/sparks and pop burst driven by PlayView VFX fields. Loaded/NEXT dock shows
  matching `HELD` + `NEXT` marble swatches; lives are bronze spirit lamps in the top-left
  cluster; progress is a recessed wick. Title uses a low dark-glass nav strip (landscape)
  or bottom tray (portrait), centered auto-fit portrait lockup, scrims, single Daily entry.
  Chapters/levels use translucent room plates with chapter motifs/palettes, capped grid and
  clear empty-progress treatment; Spirit Album uses distinct locked silhouettes/cameos,
  names/chips and fixed padding; unified tutorial card template with stepper pips, gated
  captions and consistent CTA/SKIP; smoked-glass result modal with radial scrim, balanced
  two-column stats and brass filigree; portrait bottom tray and compact dock with ≥44px
  touch targets and hidden desktop keycap on narrow layouts. Full fit audit across
  1920×1080, 1024×768, 844×390, 390×844, 360×800.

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

## Verified state (v10 visual overhaul)

- Six independent visual critics reviewed v9 scene proofs; the resulting scene/camera,
  post, and HUD/aim/VFX briefs were implemented and merged, then re-verified.
- `rive game --verify`: 0 errors / 0 warnings. `rive game --test`: **57/57 passed**.
- Merged CLI proof set inspected from repo: title (1920/390/844), chapters full, album,
  Daily/Weekly/Endless, play L1 + Ch4/Ch7/Ch10/Ch12 (start/shot/later), tutorial
  welcome/aim/shot, three-breach lose result, portrait 390×844 and compact 844×390 play.
  Ghost seam artifact removed; title menu strip labels fit after layout overlap fix.
- `rive game --publish`: 0 errors/0 warnings; signed build (4.93 MB) copied to `public/`.
- Web: `bun run build` completes (21 pages); `oxlint` + `biome check` clean on changed
  TSX/Astro. Spectral Sort is listed on `/experiments/` (`src/data/experiments.ts` +
  1600×1000 card thumbnail from the new title scene).
- Headless software bench (`--bench=60`): advance mean 0.082 ms; render mean 95.4 ms
  (software raster, load-dependent — real GPU/device timing still to be validated;
  adaptive shader tiers cut scene/post work on slower devices).
- Content: 300 campaign levels load/interleave queues deterministically; Daily/Weekly/
  Endless seeds and colour growth verified in `sim_test.as`; 39 audio assets intact.

## Notes / limits

- Free-plan Rive publish carries the Rive splash/watermark bar; production Workspace
  removes it.
- `.riv` is ~4.93 MB (script+pod, shaders, fonts, 2.05 MiB PCM audio); compress audio
  before mobile shipping.
- English-only strings; i18n, monetization (ads + lifetime ad-free), TV (tvOS/Google TV),
  Game Center/Play Games, leaderboards and store packaging are deferred to the production
  repo. Legacy level/seed solver scripts remain for the level bank and are not used by
  Zuma runtime verification.
