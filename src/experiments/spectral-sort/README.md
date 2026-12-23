# Spectral Sort

A photoreal 3D ghost/paranormal **Zuma-style marble shooter** on a Victorian séance table.
Browser game inside the Astro site (`/experiments/spectral-sort/`), built as a Rive
script-only project (AnimaScript + WGSL GPU canvas, true 3D).

**Art direction:** Look 01 — _Séance Table / macro product photography_. Warm studio key
and candles, mahogany, brass, circular crystal spirit orb, deep indigo gothic-chamber
backdrop. Typography/UI: Cormorant Garamond, Spectral, Jost (OFL).

## Gameplay

- **Aim and fire** spirit orbs from the circular crystal spirit ball at the center of the
  board. The tilted 3D camera keeps radial aiming intuitive around the orb; a shot inserts
  where it strikes, **3 or more matching** in a row pop, gaps accelerate closed, and newly
  joined groups cascade for combo bonus.
- **The chain** spirals along a long five-lap oval labyrinth that fully encloses the spirit orb
  (41.86 world units; ~33 logical after view warp) built from concentric 300–320° arcs in
  normalized space and four tangent-continuous player-side hairpins. The chain enters at
  the front-center outer lane (player side), wraps around the ghost, and spirals inward to
  the front veil basin. The table's raised occult track follows the exact same route. If its head reaches the veil basin, a
  spectral breach flare swallows the lead pearl, a candle is extinguished and the chain is pushed back; lose all candles and the
  run ends. Clearing the queue shatters the jar and frees the spirit (`Spirit Unbound`); campaign stars count candles lost
  (3/2/1 for 0/1/2+ lost, so a flawless clear at any difficulty earns three stars).
- **Orb kinds:** normal colours, **wildcard** (joker, matches any colour), and veiled/
  cursed spirit variants that award bonus points and feed collection stats.
- **Spirit Burst / Banish:** every match charges a spectral meter starting at 65% at run
  start (+6% per popped orb, +8% per cascade, +2.5% per special orb). At full charge the
  **BANISH** plaque (left of the dock on desktop, above it in portrait) lights ready; tap it
  or press `B` to arm, and the next fired orb becomes a pearl-gold bomb. It detonates on
  contact, clearing a 0.72-unit neighborhood of the chain (usually 5–8 orbs) regardless of
  colour, grants +80 bonus, triggers a short slow-motion burst, and cascades naturally
  from the closing gaps. Tapping BANISH again cancels and restores the charge; a missed
  bomb refunds half the meter. Practice/tutorial waves cannot arm it.
- **Live combo & breach telegraph:** active combos show a draining countdown bar and the
  live `SCORE ×1.x` multiplier beneath the combo readout. As the chain lead closes within
  2.6 units of the veil basin, an ember ring pulses at the gate and a restrained top-center
  warning shifts from `VEIL CLOSING` to `BREACH IMMINENT`.
- **Shooter:** spirit emitter inside the crystal orb at (0, 0.30, 0.50) with full-circle aim,
  held orb + next-orb preview + swap; shooter orb colours are always drawn from colours
  present in the active chain so streams cannot become unwinnable. Fired orbs fly at 4.0 u/s
  with swept collision and follow a straight ray; the aim thread stops at the first target
  or the table rim. Shots never ricochet: crossing the lacquered rim or running out of
  lifetime shatters the orb in a spectral burst instead of vanishing.
- **Difficulty (Novice / Normal / Hard / Nightmare):** cycle the chip on the title screen or in
  the pause header; it persists in save `SS4`. Tiers tune chain speed, end-of-wave
  acceleration, candle cap, firing cadence, post-breach grace, combo timing, score and
  Midnight Loop hazards:

  | Tier      | Speed × | End ramp | Lives | Cooldown | Grace (speed / time) | Combo | Score | Loop hazards                     |
  | --------- | ------: | -------: | ----: | -------: | -------------------- | ----: | ----: | -------------------------------- |
  | Novice    |    0.82 |      +6% |     3 |   0.13 s | 0.50× / 0.95 s       | 4.6 s | ×0.80 | 12.5% specials, colours at 16/42 |
  | Normal    |    1.05 |     +14% |     3 |   0.16 s | 0.66× / 0.72 s       | 3.8 s | ×1.00 | 13.0% specials, colours at 10/28 |
  | Hard      |    1.30 |     +18% |     2 |   0.18 s | 0.82× / 0.52 s       | 3.0 s | ×1.30 | 16.5% specials, colours at 7/20  |
  | Nightmare |    1.55 |     +22% |     1 |   0.20 s | 0.96× / 0.34 s       | 2.3 s | ×1.65 | 19.0% specials, colours at 4/14  |
- **Modes:** 300-level campaign (12 chapters × 25, existing queue/name/speed bank mapped
  to Zuma speeds 0.20–0.42 u/s), **Daily Séance** (UTC day, 24 orbs, 4 colours),
  **Weekly Haunt** (Monday week, 36 orbs, 5 colours, 4 modifiers: Swift Currents,
  Veiled Tide, Wild Hunt, Cursed Choir), **Midnight Loop** (continuous stream, colours
  3→4→5 at difficulty-scaled cleared thresholds, ramping speed, difficulty-scaled hazard
  mix, never wins). All modes read the same difficulty profile; wave pressure builds as
  each level's cleared fraction rises.
- **Tutorial:** four-step interactive practice flow — welcome card, aim/fire step,
  swap-into-matching-pair step (curated amber opener, violet pairs and teal singles so
  SWAP is required), done card — with skip/replay support.
- **Meta:** Spirit Album (60 photographs, 12 centerpieces, 24 curios, 80 honors), save v4
  (`SS4:...`, adds difficulty; migrates SS1/SS2/SS3), toasts, streaks, bests, result modals.

## Controls

- **Pointer / touch:** move/hover or touch to aim; click/tap to fire; Swap button (or
  next-orb dock) swaps held and next orb; all menus/buttons are pointer/touch driven.
  Mouse cursor is host-driven from the bridge: pointer over every tappable control,
  crosshair over the table while aiming, default otherwise.
- **Keyboard:** `Left` / `Right` arrows rotate aim, `Space`/`Enter` fire/confirm, `S` or
  `Down` swap, `P`/`Esc` pause/back, `R` restart, `M` mute, `Backspace` back/skip
  tutorial, `1`–`4` album tabs.
- **Haptics:** 15 vibration patterns (match tick, big group, cascade, launch, insert,
  miss, breach, win, lose, UI, swap, burst, star, manifest, special) with layered delayed
  accents for manifest, burst and win cadence. Uses `navigator.vibrate` where supported.

## Audio & music — v11

- **SFX (43 WAVs, `game/audio/`, generated by `tools/gen-sfx.ts` with agy):** tactile
  glass-marble pop family `hit_{hue}_{tier}` (5 hue timbres × 5 combo tiers), wild,
  crack/veiled, manifest, miss, candle snuff, win/lose, ascending star reveals, UI
  click/back/start, seamless ambient bed, **launch**, **insert**, **swap**, plus
  **veil** (breach surge) one-shots. Deterministic,
  unique SHA-256, peak-normalized 16-bit PCM mono.
- **Procedural score engine (`web/music.ts`):** Web Audio layers — detuned pad, formant
  choir, drawbar organ, celesta/music-box bells, harp arpeggios, warm bass, heartbeat/
  drum/brush/tick/chime percussion, stereo panning, generated convolution reverb,
  tempo-synced delay, compressor — arranged in a 16-bar seamless loop.
- **Unique music per level:** every campaign level (`0..299`) gets a deterministic score
  from its chapter's mode/root/tempo/progression palette plus a seeded level variation
  (tempo, root transposition, progression rotation/7ths, melody motif, arp pattern/rate,
  bell register, density). Menus have distinct tracks (`900` tutorial, `1000` title,
  `1001` chapters, `1002` levels, `1003` album); Daily (`2000+day`), Weekly
  (`3000+week`) and Midnight Loop (`4000+run`) have their own seeded scores. Crossfades,
  mute, hidden-tab suspend/resume and first-gesture AudioContext creation are handled by
  `MusicEngine` (`setTrack`, `setMuted`, `setIntensity`, `resume`, `dispose`,
  `getDebugInfo`).

## Rendering & performance — v14

- **Pipeline (`render.as` + `scene.wgsl` + `post.wgsl`):** one-time static plate bake +
  per-frame dynamic pass at full native resolution.
  - **Bake (first frame, layout resize, chapter change):** a neutral static UBO (no orbs,
    fixed stage camera, three lit candles, emitters at rest) runs the full look-01
    raymarch (`scene.wgsl` static branch) into an RGBA16F HDR target (radiance + ray
    distance), then `post.wgsl` once into a raw RGBA16F plate (display color in rgb,
    linear ray depth × 1/16 in alpha), then `fxaa.wgsl` once into the final baked plate,
    preserving alpha depth so dynamic occlusion stays exact. All three passes are a
    one-time cost; there is no adaptive resolution tier or pixel ladder.
  - **Per frame:** the `scene.wgsl` dynamic branch samples the plate once, merges orb hit
    tests and halo glows in one ray-sphere loop, shades the nearest hit against the plate
    depth, adds ghost/candle/emitter glows, extinguishes baked flames for unlit candles,
    applies the ghost flare and the display-space reactive overlays (flash, resonance,
    burst, ghostPop, win, wrong, lose, danger), then writes straight to the
    native-resolution GPU canvas. No raymarch, material shading, DOF, bloom stack or
    per-frame post resolves; only the thin pixel band straddling a pearl silhouette runs
    a 9-tap coverage blend, and every final pixel receives a static 8-bit dither.
  - **Native pixels:** `computeTarget` sets the 3D target to `round(layout × DPR)` with no
    pixel budget; the Rive canvas uses its natural DPR via `resizeDrawingSurfaceToCanvas()`
    and `web/perf.ts` / `CanvasBackingRatio` was removed. Static geometry gets the
    one-time display FXAA pass; moving pearls get subpixel silhouette coverage; 3D,
    canvas and vector HUD all share the display's true pixel grid.
  - **Camera presentation:** the stage camera is fixed in the baked plate. Impact shake,
    win/urgency zoom push and menu drift/zoom are applied as one 2D layer transform in
    `draw()` (the scale opens the margin for a clamped offset; at rest in gameplay this is
    the identity so the native plate maps 1:1 with no resampling) and are mirrored by
    `project()` / `screenToPlane()` so world-anchored HUD guides stay locked. Menu
    parallax/drift is preserved inside its margin; gameplay pointer parallax and camera
    zoom-out are not warped.
  - **Web host:** `@rive-app/webgl2` with locally bundled and preloaded `rive.wasm`; no
    CDN fetch.
- **Scene (`scene.wgsl`):** raymarched séance table in a gothic chamber with 12 distinct
  chapter backdrops (landmark motifs, palettes, mood lighting). The static bake uses the
  full-quality scene (64 primary steps, cloche refraction, flame samples, soft shadow,
  AO, DOF, chapter grade, bloom, tonemap, vignette, grain). Spirit pearls are intersected
  analytically once per primary ray; the dynamic pass reuses `shadeOrbCore` with exact
  ray-sphere normals and plate-depth occlusion. Track evaluation keeps precomputed polar
  angles, skipped hairpin boxes, and up-facing-only orb caustic pools.
- **Oval labyrinth track:** a low raised obsidian channel generated from an exact,
  leak-free track SDF along the sim path (five normalized laps R=1.00/0.86/0.72/0.58/0.44
  mapped to an oval x=RX·u, z=0.50+2.05v with RX=2.00 landscape / 1.60 portrait, plus four
  tangent-continuous cubic player-side hairpins; total ~41.86 world units). The crown sits at y=0.122 while a shallow carved cradle dips
  along the spine; chain orbs rest at y=0.194 (larger special kinds lift by their
  extra radius). Each lane carries one continuous satin-brass ribbon inlay (no
  sub-pixel cabochon chain that would break into dotted sparkle on phones) beside a
  glowing spectral trough; the narrower 0.094 bevel keeps five laps readable. Planar
  inlays are height-gated to their top/tabletop surface. A conservative top-plane step
  bound prevents edge-on foreground tunneling. Inlaid rings, rune marks and polished wood
  grain spread across the séance table; front-center entry seal and veil basin mark the
  track terminals, and candles, cards and specimen props frame the table.
- **Tilted 3D stage:** landscape telephoto rig at (0, 11.108, 15.015) looking at
  (0, -0.323, -0.229) with focal 10.79 (~36.9° down); portrait high-angle rig at
  (0, 6.935, 4.437) looking at (0, -0.563, 0.379) with focal fitted per aspect
  (`2.063*aspect/0.462`, capped at 3.20); ultra-wide compact landscapes pull back 12%.
  The track oval encloses the jar in both orientations (portrait narrows the ring X scale
  to 1.60), and baked post depth thresholds follow the same aspect blend.
  On win, `h8.z` drives a jar-shatter flash, radial spirit shafts, flying glass shards and
  a rising freed-spirit wisp before the `Spirit Unbound` result modal.
- **3D orbs:** analytic spherical glass/jewel shading: a 5-tap band-limited plate
  refraction through clear crystal, slow coherent liquid currents (droplet lattice fixed
  in liquid space), a curved wetting meniscus rising up the glass walls, pooled bottom
  caustic, directional Fresnel contour, widened studio highlight banks (no sub-pixel
  pow-1400 sparkle), warm candle bounce, neighbour contact AO and track contact
  shadows. Pearl silhouettes use a 9-tap subpixel coverage band so moving orbs stay
  smooth without supersampling interiors; dynamic glows are statically dithered to avoid
  8-bit banding. All 5 hues and veiled/cracked/wild/cursed/lead/resonant variants remain,
  and the HUD held/next orbs mirror the same crystal-cap, curved-meniscus glass look.
  The dynamic pass adds orb halos, wide bloom spill and the resonance ring; static table
  reflections are part of the baked plate.
- **Apparition:** a compact circular crystal orb at the center of the oval — no bitmap,
  billboard, tube, dome or towering jar, so every track lap remains visible and
  unobstructed. The transparent sphere (`GHOST_GLASS_R = 0.360`) seats on a low brass
  cradle ring above the stand; inside, a smaller raymarched spirit sphere
  (`GHOST_R = 0.232`) holds animated azure plasma: concentric currents, spiral tendrils,
  bright veins, a compact white-cyan heart, pearlescent Fresnel rim and a small warm
  candle kiss. `orbVisage` carves a restrained spectral face into the inner emissive
  sphere: hollow elongated eyes with pinprick pupils, soft shadowed brows and rising
  flame ribbons, all contained within the circular silhouette. `ghostOrbEmission` and
  `ghostOrbOpacity` keep the inner spirit translucent and round, while orbiting spirit
  motes circle within the glass and window-reflection arcs, a crisp specular dot, and
  cool/warm caustic rim arcs plus Fresnel sheen wrap the spherical shell. The orb breathes,
  absorbs `ghostPop`/`flash`, and the shattered glass releases the freed-spirit wisp.
- **Post (`post.wgsl` + `fxaa.wgsl`):** runs once at bake — depth-masked chapter grades,
  hue-preserving ACES rolloff, protected jewel orbs and warm practicals, tightened DOF,
  softened vignette, restrained film grain (0.0085; heavy grain read as sandy speckle on
  the static plate), dither, cue-reactive bloom/streak/CA — writes plate alpha as
  normalized linear depth, then `fxaa.wgsl` smooths sub-pixel geometry in display space
  while preserving depth. Per-frame reactive cues are recreated cheaply in
  `scene.wgsl`'s dynamic branch.
- **HUD (`hud.as` + `main.as`):** single reusable control system (`ControlSpec` +
  `drawControl`) drives every button/chip/tab/plate (primary/secondary/ghost/disabled,
  hover lift, pulse, auto-fit, measured centered label + subline + icon groups). Includes
  additive aim thread/target ring/insertion marker, muzzle/shot/impact/pop VFX, matching
  `HELD`/`NEXT` dock, bronze spirit-lamp lives, wick progress, translucent room plates and
  responsive portrait/compact layouts (≥44 px touch targets). World-anchored guides stay
  locked through the 2D camera presentation via `project()`.

## Architecture

```
game/
  rive.yaml        main: Game, scripting: wasm, artboard 1920x1080
  game.rml         Artboard + Root Layout + ScriptedLayout("main.as") + Bridge ViewModel
                   + FontAssets (Cormorant/Spectral/Jost) + audio assets
  track.as         shared five-lap oval labyrinth geometry + segment lengths
  sim.as           Zuma simulation: 1024-sample logical-warped oval path LUT, 360° center
                   aim, queue streaming, swept collision/insertion, match/cascade,
                   combo/score, candles/breach/rewind, curated tutorial wave, practice
                   loop, Daily/Weekly/Endless, writeOrbs, events + legacy stubs
  sim_test.as      66 AnimaScript tests
  difficulty.as    shared Novice/Normal/Hard/Nightmare balance profiles
  levels.as        generated 300-level campaign queue/name/speed/colour bank
  collection.as    generated Spirit Album data + unlock helpers
  main.as          screens, input, tutorial, modes, save v4, stats/toasts, results,
                   audio/haptics, camera modifiers, host bridge writes (cursor, musicTrack,
                   musicMute), aim-guide projection
  render.as        GPU renderer, UBO v3 (1264 B, 32 orbs + 2 world shockwave FX), one-time static plate bake,
                   full-native-pixel 3D/canvas targets, per-frame dynamic pass, 2D camera
                   presentation, project()/screenToPlane()
  hud.as           reusable ControlSpec/drawControl toolkit + all screens; Zuma play HUD,
                   tutorial, chapters/levels/album/pause/result
  scene.wgsl       gothic séance scene: static bake branch (raymarch + shading) and dynamic
                   branch (plate sample + analytic pearls + glows + cue overlays)
  post.wgsl        bake-only film post pipeline; writes display color + normalized depth
  fxaa.wgsl        bake-only display-space FXAA pass over the post plate (depth preserved)
  audio/*.wav      44 synthesized SFX/ambient assets (ambient 10.0 s @ 32 kHz)
  fonts/*.ttf      Cormorant Garamond SemiBold/Italic, Spectral Regular/Italic,
                   Jost Regular/Medium (OFL)
tools/
  gen-collection.ts, gen-sfx.ts, gen-levels.ts, verify-seeds.ts
lookdev/           look-dev Rive project (4 art directions; macro = chosen)
 web/Game.tsx       React host: @rive-app/webgl2 (local bundled rive.wasm), splash, bridge,
                    native-DPR canvas sizing, host cursor, Web Audio music
 web/music.ts       procedural MusicEngine, deterministic per-track score generator
public/experiments/spectral-sort/spectral-sort.riv  published signed game
```

### UBO v3 layout (1264 bytes)

Header `h0..h10` (offsets 0..172) + `orbs[32]` at 176 (stride 32) + two transient
world-space shockwave FX slots at 1200 and 1232 (16 bytes each: centre xyz, ring radius,
hue, age 0..1, strength, kind).

- `h10.z` = chapter palette index 0..11; `h10.w` = shader quality (1.0 at the static bake
  and dynamic pass; no resolution coupling and no per-frame resolution changes).
- Orb `info.x` hue, `info.y` flash, `info.z` renderKind (0 normal, 1 wildcard, 2 veiled,
  5 cursed), `info.w` unused by Zuma; lane bits unused.
- `fx0..fx3`: slot 0 = veil-basin breach beacon, slot 1 = missed-orb spectral shatter.

### Host bridge (ViewModel `Bridge`)

`boot`, `save` (SS4; SS1/SS2/SS3 migrate), `day`, `week`, `dayLabel` (refreshed every 30 s /
on visibility), `haptic` (`seq*16+code`, codes 1..15), `key` (10 fire/confirm, 11 pause/back,
12 restart, 13 mute, 14 back/skip, 15 aim left, 16 aim right, 17 swap, 18 arm/cancel Banish;
arrows may repeat; reset to 0 after read), `ready`, `cursor` (0 default, 1 pointer,
2 crosshair), `musicTrack` (score id), `musicMute` (0/1).

## Commands

```sh
# Rive CLI (v1.15.0, ~/.rive/bin)
cd src/experiments/spectral-sort
rive game --verify                    # compile scripts + WGSL, 0 errors / 0 warnings
rive game --test                      # Zuma simulation tests (68/68)
rive game --commands                  # scripted flows: pointer/key/data/screenshot/viewport
rive game --bench=60                  # advance/render/memory bench
rive game --publish                   # signed game/build/spectral-sort.riv (free-plan splash)
cp game/build/spectral-sort.riv ../../../public/experiments/spectral-sort/spectral-sort.riv

# SFX (optional deterministic rebuild)
bun tools/gen-sfx.ts

# Web (repo root)
bun run dev                           # /experiments/spectral-sort/
bun run build
 bunx oxlint --deny-warnings src/experiments/spectral-sort/tools/*.ts src/experiments/spectral-sort/web/Game.tsx src/experiments/spectral-sort/web/music.ts
 bunx biome check src/experiments/spectral-sort/web/Game.tsx src/experiments/spectral-sort/web/music.ts src/experiments/spectral-sort/tools/gen-sfx.ts src/pages/experiments/spectral-sort/index.astro
```

## Verified state

- **Rive CLI:** `rive game --verify`: **0 errors / 0 warnings**. `rive game --test`:
  **68/68 passed**. Headless `--commands` / `--screenshot` renders at 1365×768, 844×390,
  1024×768, 768×1024, 390×844 and 375×812 confirm the encircling ring, player-side
  hairpins, front entry/basin alignment and the circular spirit orb with all five laps visible; post-polish
  renders confirm smooth continuous brass rails, clear liquid-cap glass orbs with
  antialiased silhouettes, matching crystal dock previews and clean plate edges.
- **Headless benchmark (`rive game --bench=60`, 1920×1080 @1x):** in-run median render
  time is **4.15 ms** with memory steady at **58 wasm pages**. The latest sampled run
  happened while the shared host was heavily loaded (load average > 300), producing
  load-induced p95/max outliers (81/207 ms) unrelated to median cost; measure on an
  idle host before quoting tail latency.
- **Simulator (iPhone 13 mini, iOS 27.3, Rive CLI iOS player over live-link,
  `SS-iphone-mini`):** layout `375×811.8 @2.88`, 3D/canvas target **1080×2338** (full
  native pixels), fixed full quality. Final build re-measured: title/demo (20 moving
  glass pearls) logged **59.98–60.05 fps** across 0.8 s windows, and the in-run
  tutorial welcome after tapping Begin logged **59.98–60.05 fps** (single transient
  56 fps window on the tap transition). An earlier dense level 61 run also held steady
  0.8 s windows at **59.95–60.04 fps**. Unrelated host processes during measurements
  caused occasional 50–56 fps windows; isolating the mini player restored 60 fps.
  Simulator screenshots at 1080×2340 were inspected at native scale: continuous brass
  rails are clean, glass pearls show clear caps/liquid bodies without dot-chain
  sparkle, rim edges are smooth, aim/HUD stay crisp, and the full ring encircles the
  circular spirit orb with no edge gaps.
- **Web checks:** `astro check` **0 errors / 0 warnings / 0 hints** (46 files);
  `oxlint --deny-warnings` and `biome check` clean on the changed TS/Astro files;
  `bun run build` succeeded (**21 pages**) with local hashed/preloaded `rive.wasm`.
- **Rive CLI visual flows:** headless `--commands` at 1365×768 captured title, tutorial,
  clean play, shot and post-shot frames. Aim line, target ring and 3D pearls align; chain
  colors and the HUD dock match; shot travel/insertion/cascade render correctly.
- **Publish status (blocked; no publish run):** the Rive CLI workspace monthly allowance is
  exhausted (**50/50 publishes/pushes**, resets Jan 1, 2027 UTC) and no signed publish was
  attempted. The web runtime rejects unsigned `.riv` files, so
  `public/experiments/spectral-sort/spectral-sort.riv` remains the prior signed build and
  the site still serves that older renderer. Host-side changes (`web/Game.tsx` native-DPR
  canvas sizing, `index.astro` local wasm preload) ship with the site build; the static
  bake + dynamic pass renderer needs a signed publish. After reset/approval, run
  `rive game --publish` in `src/experiments/spectral-sort` and copy
  `game/build/spectral-sort.riv` to `public/experiments/spectral-sort/`.
- **Not yet measured:** physical iPhone frame rate on the signed web build (`@rive-app/webgl2`
  in iOS Safari). The simulator runs the native Rive player, whose runtime costs differ from
  mobile WebGL2, so final device FPS must be confirmed once a signed build is available.
- **Unchanged systems:** music uniqueness checks (300 campaign scores), 44 validated SFX WAVs,
  and i18n/monetization/TV/leaderboard deferrals from earlier passes remain as documented.

## Notes / limits

- Free-plan Rive publish carries the Rive splash/watermark bar; production Workspace
  removes it. The monthly CLI allowance (50 publishes + pushes per Workspace) is shared
  by `--publish`, `--publish=web` and `rive push`, and is currently exhausted until
  Jan 1, 2027 UTC; web runtimes reject unsigned `.riv` files, so source changes require
  a signed publish before they appear on the site.
- The static plate is baked once per `(chapter, layout)` and cached. Chapter changes and
  orientation/layout resizes trigger a one-time re-bake; gameplay itself does not resize
  targets or drop resolution. Camera zoom-out and gameplay pointer parallax are intentionally
  not warped in the 2D presentation (impact shake, win/urgency zoom-in, menu drift/parallax
  are preserved).
- `.riv` is ~5.83 MB (scripts, shaders, fonts, 44 PCM WAVs). Compress audio before mobile
  shipping if size matters. Music is procedural Web Audio (no audio files) and starts on
  the first pointer/key gesture per browser autoplay policy.
- Haptics use `navigator.vibrate`; browsers without the Vibration API (notably iOS Safari
  web) stay silent-haptic while SFX/music play normally. Native app wrappers can map the
  same bridge codes to Core Haptics / Android HapticFeedback.
- English-only strings; i18n, monetization (ads + lifetime ad-free), TV (tvOS/Google TV),
  Game Center/Play Games, leaderboards and store packaging are deferred to the production
  repo. Legacy level/seed solver scripts remain for the level bank and are not used by
  Zuma runtime verification.
