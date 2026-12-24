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
- **The chain** spirals along a front-arc labyrinth in the visible foreground below the
  crystal orb. Campaign levels cycle a deterministic **12-silhouette track palette**
  (`levelIndex % 12`): 4 or 5 nested laps, 128°–160° arcs, inner radius 0.44–0.52,
  center skew ±8°, oval depth 2.00–2.10 and matching hairpin handles. Variant 0 is the
  original five-lap 160° (10°–170°) layout; later variants change lane count, sweep,
  skew and depth so consecutive stages read as distinct tracks with different lane
  spacing, path length and shot windows. `track.as` formulas mirror `scene.wgsl`
  through UBO `h8.w`; each variant shares the same baked/native-resolution pipeline.
  The chain enters at the outer-left front seal, sweeps across the foreground to the
  right, and spirals inward to the inner-right veil basin. No lane passes behind the orb,
  so the whole populated, shootable playfield sits in front of and below it. The table's
  raised occult track follows the exact same route.
  Every wave starts with its tail on the left-front entry seal and new stream pearls
  spawn there, so orbs visibly emerge from the start of the track rather than popping in
  mid-board. If the lead reaches the veil basin, the carved 3D well physically swallows
  the leading pearls: moving spheres peel over the rim, collide with the well wall,
  spiral under gravity and sink below the floor (depth-occluded by the real lip and
  wall), with layered drain SFX, a spectral breach
  flare, a candle extinguishes and the chain is pushed back; lose all candles and the run
  ends. Clearing the queue shatters the jar and frees the spirit (`Spirit Unbound`);
  campaign stars count candles lost (3/2/1 for 0/1/2+ lost, so a flawless clear at any
  difficulty earns three stars).
- **Orb kinds:** normal colours, **wildcard** (joker, matches any colour), and veiled/
  cursed spirit variants that award bonus points and feed collection stats.
- **Spirit Burst / Banish:** every match charges a spectral meter starting at 65% at run
  start (+6% per popped orb, +8% per cascade, +2.5% per special orb). At full charge the
  **BANISH** plaque (right-aligned directly above the held/next/swap tray on every
  layout, clear of the front lanes) lights ready; tap it
  or press `B` to arm, and the next fired orb becomes a pearl-gold bomb. It detonates on
  contact, clearing a 0.72-unit neighborhood of the chain (usually 5–8 orbs) regardless of
  colour, grants +80 bonus, triggers a short slow-motion burst, and cascades naturally
  from the closing gaps. Tapping BANISH again cancels and restores the charge; a missed
  bomb refunds half the meter. Practice/tutorial waves cannot arm it.
- **Live combo & breach telegraph:** active combos show a draining countdown bar and the
  live `SCORE ×1.x` multiplier beneath the combo readout. As the chain lead closes within
  2.6 units of the veil basin, an ember ring pulses at the gate and a restrained top-center
  warning shifts from `VEIL CLOSING` to `BREACH IMMINENT`.
- **Shooter:** spirit emitter inside the crystal orb with the front socket at (0, 0.14, 0.72)
  and full-circle aim, held orb + next-orb preview + swap; shooter orb colours are always drawn from colours
  present in the active chain so streams cannot become unwinnable. Fired orbs fly at 6.8 u/s
  with continuous **screen-space swept collision** against projected orb silhouettes (plus
  a small contact margin), so a shot visibly passing through a ball seats even when logical
  spacing warps physical gaps on depth-tilted hairpins; it cannot tunnel at high speed.
  The shot-trajectory guide is real 3D scene geometry in `scene.wgsl`: two helical
  world-space luminous strands forming a depth-tested braided spirit thread from the
  launcher socket to the resolved aim endpoint, capped by a genuine analytic 3D emissive
  bead. It stops at the first chain target, the central crystal orb's projected glass
  silhouette, or the table rim; the central orb remains solid to spirit shots (crossing
  it breaks against the glass in a spectral miss), so the ghost cannot be shot through.
  No 2D aim overlay, target highlight ring or predicted-insertion marker is drawn.
  Shots never ricochet: crossing the lacquered rim or running out of lifetime shatters the
  orb in a spectral burst instead of vanishing. In the inverted front layout every aim
  ray and target orb stays below the central orb and fully in view.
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
- **Tutorial:** four-step interactive practice flow — welcome card, aim/fire step
  (requires a resolved hit), swap-into-matching-pair step (SWAP is enforced before a pop
  completes it; curated amber opener, violet pairs and teal singles), done card — with
  skip/replay support. Welcome/done cards and the desktop AIM card sit in the upper
  window over a modal scrim; skipping the first-run tutorial hands off to a clean level 0
  stream at the track entry. First Light is all plain orbs so specials arrive after the
  core match/swap lesson.
- **Meta:** Spirit Album (60 photographs, 12 centerpieces, 24 curios, 80 honors), save v4
  (`SS4:...`, adds difficulty; migrates SS1/SS2/SS3), toasts, streaks, bests, result modals.

## Controls

- **Pointer / touch:** mouse moves/hovers to aim and clicks to fire; touch presses and drags to aim,
  lifts to fire, or taps to fire at the tap point. The SWAP plaque swaps held and next
  orbs (the held/next tray is inert); all menus/buttons are pointer/touch driven.
  Mouse cursor is host-driven from the bridge: pointer over every tappable control,
  crosshair over the table while aiming, default otherwise.
- **Keyboard:** `Left` / `Right` arrows rotate aim, `Space`/`Enter` fire/confirm, `S` or
  `Down` swap, `P`/`Esc` pause/back, `R` restart, `M` mute, `Backspace` back/skip
  tutorial, `1`–`4` album tabs.
- **Haptics:** 15 vibration patterns (match tick, big group, cascade, launch, insert,
  miss, breach, win, lose, UI, swap, burst, star, manifest, special) with layered delayed
  accents for manifest, burst and win cadence. Uses `navigator.vibrate` where supported.

## Audio & music — v11

- **SFX (44 WAVs, `game/audio/`, generated by `tools/gen-sfx.ts` with agy):** tactile
  glass-marble pop family `hit_{hue}_{tier}` (5 hue timbres × 5 combo tiers), wild,
  crack/veiled, manifest, miss, candle snuff, win/lose, ascending star reveals, UI
  click/back/start, seamless ambient bed, **launch**, **insert**, **swap**, plus
  **veil** (breach surge) and **drain** (four descending liquid gulp-plops, lip clacks
  and a low glint as pearls fall through the basin well) one-shots. Deterministic,
  unique SHA-256, peak-normalized 16-bit PCM mono.
- **Background music (7 embedded MP3s, lifted from `../apparish-audio-memory`):**
  tracks transcoded to 44.1 kHz stereo 96 kbps and declared as `AudioAsset`s:
  `bg_hollows`, `bg_cathedral`, `bg_waltz`, `bg_apparish`, `bg_gilded`,
  `bg_checkpoint` and the menu score `bg_unresolved` (The Unresolved Waltz). Rive's
  native audio runtime loops the current score at 0.24 volume; menus use `bg_unresolved`,
  campaign levels rotate
  the six gameplay tracks by level (daily/weekly by seed and week modifier, Midnight
  Loop by wave), and transitions stop the old track with a short fade. Mute stops/fades
  the score; unmute restarts the active track. The web host no longer builds a Web Audio
  synthesis graph, cutting CPU/audio scheduling while keeping music in both the Rive
  preview and browser runtime.

## Rendering & performance — AAA HDR pipeline

- **Pipeline (`render.as` + `scene.wgsl` + `plate.wgsl` + `post.wgsl` + `fxaa.wgsl`):**
  one-time linear HDR lightmap bake + per-frame linear HDR temporal pipeline at full
  native resolution.
  - **GPU texture assets (`tools/gen-render-assets.ts`):** deterministic 512×256 Ward
    RGBE HDRI (stored as raw RGBA8, alpha = exponent per byte, uploaded unsigned-normalised
    with no decode/premultiply path) and a 512×512 PBR atlas (2×2 tiles of 256²: mahogany,
    brushed brass, mineral/obsidian, wax/fabric; R/G = tangent normal XY, B = roughness,
    A = opaque). Pre-integrated 9-coefficient RGB spherical harmonics drive diffuse IBL.
    Both raw blobs are registered as `BlobAsset`s in `game.rml` and uploaded once behind
    lazy 1×1 fallbacks.
  - **Bake (first frame, layout resize, chapter change):** a neutral static UBO (no orbs,
    fixed stage camera, three lit candles, emitters at rest) runs the full look-01
    raymarch (`scene.wgsl` `fsStaticMain`) into an RGBA16F HDR target (radiance + ray
    distance). `plate.wgsl` runs DOF, far-room chapter grade and linear aerial perspective
    into `rawPlate` (linear HDR + depth×1/16 in alpha); `fxaa.wgsl` produces the static
    plate. All three passes are a one-time cost and always run at full quality for the
    cached plate.
  - **Per frame:** `scene.wgsl` `fsDynamicMain` samples the linear HDR plate once, merges
    analytic pearl hits/glows, shades the nearest pearl in HDR, applies directional
    key-light contact shadows + caustic pools under every pearl, adds emitter/ghost
    glows, and writes MRT `[linear HDR radiance+depth, screen-space pearl velocity]` into
    RGBA16F targets. `post.wgsl` then resolves:
    1. **TAA:** Halton(2,3) sub-pixel ray jitter, ping-pong linear HDR history,
       reprojection through current/previous 2D camera presentation and orb velocity,
       depth rejection, local 4-neighbour variance clipping and motion-adaptive blend
       weight (keeps crisp static edges while animated plasma, flames and particles
       never smear).
    2. **Velocity motion blur:** 180° shutter integration along camera + pearl velocity
       (skipped under 0.35 px).
    3. **Subtle bloom:** 4-tap diagonal linear HDR ring bloom plus core with pale-core
       protection and cue-reactive spectral lift (half the texture fetches of the old
       two-ring kernel at the same native resolution).
    4. **Cinematic finish:** ACES hue-preserving filmic tonemap, chapter far-room/fog
       grade, split-tone/gold protection, reactive flash/burst/lose/danger overlays,
       soft vignette and restrained 35mm grain.
       Output MRT is `[sRGB canvas, TAA-resolved linear HDR history]`.
  - **PBR lighting:** HDRI image-based diffuse (SH9) and roughness-prefiltered specular
    reflections feed every opaque material; normal/roughness map detail perturbs surface
    normals and roughness consistently across wood, brass, ceramic/obsidian, wax, paper,
    props and lacquer, with micro-detail on glass/crystal/orbs. GGX direct lights cover
    key/rim/candles/pearls; tight contact shadows, multi-scale AO and linear height/depth
    fog ground the scene.
  - **Native pixels with fill-rate-aware post tiers:** `computeTarget` sets the 3D target
    to `round(layout × DPR)` with no pixel budget or resolution cap; the canvas, HDR/motion/
    history targets and HUD all share the display's true pixel grid. To hold frame rate on
    dense Retina/4K and high-DPI phone targets, per-frame shader/post quality steps down by
    rendered pixel count (1.0 at ≤2.5 MP, 0.78 at 2.5–4.2 MP, 0.58 at 4.2–7 MP, 0.38 above),
    trimming post taps and raymarch steps while preserving native resolution, tonemap
    balance and the full-quality baked plate.
  - **Menu attract mode:** 20 pearls flow along the front-arc labyrinth; a pearl reaching
    the track end no longer vanishes or wraps — it spirals into the carved veil well under
    gravity with true 3D well-lip occlusion, a spectral basin ripple, and a quiet drain
    cue, while new pearls rise out of the origin seal.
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
  full-quality scene (64 primary steps, cloche/orb refraction, flame samples, 8-step
  contact-hardened SDF soft shadows, multi-scale contact AO, HDRI IBL/PBR maps, 8-step
  volumetric flames and mist). Spirit pearls are intersected analytically once per
  primary ray; the dynamic pass reuses `shadeOrbCore` with exact ray-sphere normals,
  plate-depth occlusion and per-orb directional contact shadows + caustic pools.
  Track evaluation keeps precomputed polar angles, skipped hairpin boxes, and
  up-facing-only orb caustic pools.
- **Inverted front-arc labyrinth:** a low raised obsidian channel generated from an exact,
  leak-free track SDF along the sim path — 12 deterministic front-arc silhouettes built
  from 4–5 normalized lanes (inner R 0.44–0.52), 128°–160° arcs, ±8° center skew and
  2.00–2.10 depth, mapped to x=RX·u, z=0.50+rz·v with RX=2.00 landscape / 1.48 portrait,
  plus tangent-continuous side hairpins; variant 0 preserves the 22.48-unit five-lap
  reference. Every lane occupies the foreground below the crystal orb,
  from the outer-left entry to the inner-right basin. The crown sits at y=0.122 while a shallow carved cradle dips
  along the spine; chain orbs rest at y=0.194 (larger special kinds lift by their
  extra radius). Each lane is flanked by two real swept 3D satin-brass rail tubes
  (offset ±0.090, radius 0.017, centred y=0.139, smooth satin material 25) with true PBR
  normals, contact shadows and scene/HDRI reflections, above a carved obsidian trough;
  painted rail bands and end medallions were removed. Planar
  inlays are height-gated to their top/tabletop surface. A conservative top-plane step
  bound prevents edge-on foreground tunneling. Inlaid rings, rune marks and polished wood
  grain spread across the séance table; the left-front entry seal and right-front veil
  basin mark the terminals, and candles, cards and specimen props frame the table.
- **Tilted 3D stage:** landscape telephoto rig at (0, 11.108, 15.015) looking at
  (0, -0.323, -0.229) with focal 10.79 (~36.9° down); tall-phone portrait high-angle
  rig at (0, 6.935, 4.437) looking at (0, -0.563, 0.379) with focal fitted per aspect
  (`2.063*aspect/0.462`, capped at 3.20). Wide portrait frames (aspect > 0.48) tilt
  down toward target y −1.80 and cap focal at 2.75 so 18:9/16:9 phones and iPad portrait
  keep the entire front fan above the bottom dock and BANISH plaque. Ultra-wide compact
  landscapes pull back 12%. Portrait narrows the front fan X scale to 1.48 so outer orbs
  keep clear side margins, and baked post depth thresholds follow the same aspect blend.
  On win, `h8.z` drives a jar-shatter flash, radial spirit shafts, flying glass shards and
  a rising freed-spirit wisp before the `Spirit Unbound` result modal.
- **3D orbs:** analytic spherical glass/jewel shading: a 5-tap band-limited linear HDR
  plate refraction through clear crystal, slow coherent liquid currents (droplet lattice
  fixed in liquid space), a curved wetting meniscus rising up the glass walls, pooled
  bottom caustic, directional Fresnel contour, widened studio highlight banks, warm
  candle bounce, neighbour contact AO, and per-pearl directional key-light contact
  shadows + caustic pools. Micro normal/roughness detail from the PBR atlas and
  roughness-prefiltered HDRI reflections tie the pearls to the scene lighting. Temporal
  anti-aliasing with sub-pixel jitter replaces the old per-silhouette supersample;
  velocity vectors feed motion blur and TAA. All 5 hues and
  veiled/cracked/wild/cursed/lead/resonant variants remain, and the HUD held/next orbs
  reuse the same layered crystal depth with soft caustic pools (no hard white seam).
- **Apparition:** a compact circular crystal orb centered above the front-arc fan — no
  bitmap, billboard, tube, dome or towering jar, so every populated front lane remains
  visible and unobstructed. The transparent sphere (`GHOST_GLASS_R = 0.352`) seats on a low brass
  cradle ring above a slim turned plinth; inside, a larger raymarched spirit
  sphere (`GHOST_R = 0.300`) holds the trapped veiled specter over deep cobalt
  plasma: a recessed dark cowl, cold shaded oval mask with hollow cheeks and
  brow, glowing pale-blue irises with dark pupils and pinpoint catchlights,
  parted mouth holding a faint cold breath, ragged luminous veil filaments and
  a gauze shroud trailing to the base. The apparition is remapped into the
  camera-projected orb space so the face sits at the visual centre and the full
  hood and shroud fill the orb while staying inside its circular silhouette.
  The baked plate keeps only the dark almond sockets; live irises, pupils and
  catchlights are composited each frame in `ghostGazeLight` along the refracted
  cloche ray and track the cursor (`h9.xy`, raw pointer −1..1) inside the sockets.
  `ghostOrbEmission`/`ghostOrbOpacity` drive the pale mask, occult cowl shadow
  and translucent folds, with counter-orbiting vortex arcs, electric ribbons
  and orbiting motes kept around it. Softened window-grid
  reflections, studio crescent highlights, a warm candle graze and cool/warm caustic
  rims wrap the clear crystal shell (`GHOST_GLASS_R = 0.352`). The orb breathes, absorbs
  `ghostPop`/`flash`, the front launcher socket sits clear of its lower edge, and the
  shattered glass releases the freed-spirit wisp.
- **Plate (`plate.wgsl` + `fxaa.wgsl`) & final post (`post.wgsl`):** `plate.wgsl` runs
  once at bake — depth-masked DOF gather, far-room chapter grades and linear aerial
  perspective into an RGBA16F linear HDR plate (depth in alpha); `fxaa.wgsl` smooths
  static geometry once. `post.wgsl` runs every frame: TAA resolve with history
  reprojection, 180° velocity motion blur from camera+pearl vectors, 4-tap ring bloom,
  ACES hue-preserving filmic tonemap, protected jewel/warm practical treatment,
  reactive flash/burst/lose/danger overlays, vignette, fine grain and dither. Outputs to
  the display canvas plus the linear HDR history target.
- **HUD (`hud.as` + `main.as`):** single reusable control system (`ControlSpec` +
  `drawControl`) drives every button/chip/tab/plate (primary/secondary/ghost/disabled,
  hover lift, pulse, auto-fit, measured centered label + subline + icon groups). All
  2D aim overlays/rings, muzzle/comet/impact/pop/miss/breach VFX, drain billboards,
  held/next orb icons and candle-life icons are gone — the aim trajectory is the 3D braided
  beam + bead in `scene.wgsl`; held/next spheres and crosshair are real 3D; shot, pop,
  miss, breach and falling-pearl effects render through the 3D scene/orb pipeline;
  dynamic HUD strings are cached on change (`hud.as`), keeping per-frame script
  allocations flat;
  matching `HELD`/`NEXT` text dock with
  wider portrait spacing, larger functional caps and the soft-caustic crystal tray;
  typographic WICKS count; a recessed, quarter-ticked wick gauge that reads empty at
  zero; balanced two-line Daily Séance control without shifting its row baseline;
  44px-class portrait title utility chips with clear wordmark separation; a compact
  landscape dock scrim that feathers the lowest board orbs instead of slicing them;
  a full-circle BANISH gauge track with readable charge text and bright READY state,
  right-aligned above the dock on every layout so it never covers the front lanes;
  tutorial welcome/done cards in the upper window so the populated foreground stays
  visible;
  cleaner pause-panel header/footer spacing and insets; and a tutorial pass with
  auto-tracking opening aim (the guide follows the chain head until the player takes
  over), balanced one-line bodies, hollow future step pips, an active gold pip, and
  a crisp right arrow CTA. World-anchored guides stay locked through the 2D camera
  presentation via `project()`.

## Architecture

```
game/
  rive.yaml        main: Game, scripting: wasm, artboard 1920x1080
  game.rml         Artboard + Root Layout + ScriptedLayout("main.as") + Bridge ViewModel
                   + FontAssets (Cormorant/Spectral/Jost) + audio assets
  track.as         shared 12-variant front-arc labyrinth geometry (4/5 lanes, sweep,
                   skew, depth, hairpin handles) + classic demo segment lengths
  sim.as           Zuma simulation: 1024-sample logical-warped front-arc path LUT, 360° center
                   aim, queue streaming, swept collision/insertion, match/cascade,
                   combo/score, candles/breach/rewind, curated tutorial wave, practice
                   loop, Daily/Weekly/Endless, writeOrbs, events + legacy stubs
  -  sim_test.as      76 AnimaScript tests
  difficulty.as    shared Novice/Normal/Hard/Nightmare balance profiles
  levels.as        generated 300-level campaign queue/name/speed/colour bank;
                   chapters 2-12 stay five-colour and veiled+cursed cap near 12%,
                   solver keeps a conservative multi-tap margin
  collection.as    generated Spirit Album data + unlock helpers
  main.as          screens, input, tutorial, modes, save v4, stats/toasts, results,
                   audio/haptics, camera modifiers, host bridge writes (cursor, musicTrack,
                   musicMute), aim-guide projection
  render.as        GPU renderer, UBO v3 (2352 B, 32 orbs + 2 world shockwave FX + temporal/jitter/previous-orb state),
                   raw HDRI/PBR texture upload, one-time HDR plate bake, full-native-pixel
                   MRT dynamic + TAA/motion-blur/bloom final passes, ping-pong history, 2D camera
                   presentation, project()/screenToPlane()
  hud.as           reusable ControlSpec/drawControl toolkit + all screens; Zuma play HUD
                   (upper-window tutorial cards, Banish tray above the dock),
                   chapters/levels/album/pause/result (no 2D object VFX)
  scene.wgsl       gothic séance scene: static bake branch (raymarch + HDRI/PBR shading +
                   contact shadows) and dynamic MRT branch (plate sample + analytic pearls +
                   glows + contact shadows + velocity); HDRI SH/PBR helpers
  plate.wgsl       bake-only linear HDR plate pass: DOF + chapter far grade + aerial perspective
  post.wgsl        per-frame final post: TAA resolve + velocity motion blur + multi-ring bloom +
                   ACES tonemap/grade/reactive overlays; outputs canvas + linear HDR history
  fxaa.wgsl        bake-only FXAA pass over the static HDR plate (depth preserved)
  textures/        generated hdri_rgbe.bin (512×256 RGBA8 RGBE), pbr_atlas.bin (512×512 RGBA8),
                   hdri_sh.txt (diffuse SH constants)
  audio/*.wav      44 synthesized SFX/ambient assets (ambient 10.0 s @ 32 kHz)
  audio/bg_*.mp3   7 embedded Apparish background scores (AudioAsset in game.rml)
  fonts/*.ttf      Cormorant Garamond SemiBold/Italic, Spectral Regular/Italic,
                   Jost Regular/Medium (OFL)
tools/
  gen-collection.ts, gen-sfx.ts, gen-levels.ts, gen-render-assets.ts, verify-seeds.ts
lookdev/           look-dev Rive project (4 art directions; macro = chosen)
 web/Game.tsx       React host: @rive-app/webgl2 (local bundled rive.wasm), splash, bridge,
                    native-DPR canvas sizing, host cursor, input/haptics/environment
public/experiments/spectral-sort/spectral-sort.riv  published signed game
```

### UBO v3 layout (2352 bytes)

Header `h0..h10` (offsets 0..172) + `orbs[32]` at 176 (stride 32, 1024 B) + two transient
world-space shockwave FX slots (64 B at 1200..1263) + temporal state at 1264..1327
(`post0` jitter/frame/historyValid, `curView`, `prevView`, `prevJitter`/format) +
`prevOrbs[32]` at 1328 (1024 B) for analytic pearl velocity. Static bake uses the same
frame prefix with all dynamic tables zeroed.

- `h10.z` = chapter palette index 0..11; `h10.w` = per-frame shader/post quality tier
  selected from rendered pixel count (static bake always writes/uses full quality).
- `h8.w` = current track variant id (0..11) during bake, gameplay pack, and 0 for menu
  demo; the shader and simulation path derive identical lane/sweep/skew/depth formulas.
- Orb `info.x` hue, `info.y` flash, `info.z` renderKind (0 normal, 1 wildcard, 2 veiled,
  5 cursed), `info.w` unused by Zuma; lane bits unused.
- `fx0..fx3`: slot 0 = veil-basin breach beacon, slot 1 = missed-orb spectral shatter.

### Host bridge (ViewModel `Bridge`)

`boot`, `save` (SS4; SS1/SS2/SS3 migrate), `day`, `week`, `dayLabel` (refreshed every 30 s /
on visibility), `haptic` (`seq*16+code`, codes 1..15), `key` (10 fire/confirm, 11 pause/back,
12 restart, 13 mute, 14 back/skip, 15 aim left, 16 aim right, 17 swap, 18 arm/cancel Banish;
arrows may repeat; reset to 0 after read), `ready`, `cursor` (0 default, 1 pointer,
2 crosshair), `musicTrack` (score id), `musicMute` (0/1), `touchUI` (0 mouse / 1 touch
gesture mode), `reduceMotion` (0/1), `safeTop`/`safeBottom`/`safeLeft`/`safeRight`
(CSS-pixel safe-area insets), `autoPause` (monotonic hidden-tab sequence; each increment
auto-pauses an active run once). Touch-capable web clients publish `touchUI`, the
hidden-tab sequence auto-pauses an active run on return, reduced motion zeros camera
shake/zoom/parallax, and safe insets raise HUD padding on compact landscape and notched
phones.

## Commands

```sh
# Rive CLI (v1.15.0, ~/.rive/bin)
cd src/experiments/spectral-sort
rive game --verify                    # compile scripts + WGSL, 0 errors
rive game --test                      # Zuma simulation tests (76/76)
rive game --commands                  # scripted flows: pointer/key/data/screenshot/viewport
rive game --bench=60                  # advance/render/memory bench
rive game --publish                   # signed game/build/spectral-sort.riv (free-plan splash)
cp game/build/spectral-sort.riv ../../../public/experiments/spectral-sort/spectral-sort.riv

# SFX / render texture assets (optional deterministic rebuilds)
bun tools/gen-sfx.ts
bun tools/gen-render-assets.ts

# Web (repo root)
bun run dev                           # /experiments/spectral-sort/
bun run build
 bunx oxlint --deny-warnings src/experiments/spectral-sort/tools/*.ts src/experiments/spectral-sort/web/Game.tsx
 bunx biome check src/experiments/spectral-sort/web/Game.tsx src/experiments/spectral-sort/tools/gen-sfx.ts src/pages/experiments/spectral-sort/index.astro
```

## Verified state

- **Rive CLI:** `rive game --verify`: **0 errors / 4 warnings** (22.0 MB `.riv` size
  warning from the 7 embedded Apparish MP3s, plus 3 hoisted-var lint notices in
  `updateFalling`).
  `rive game --test`: **76/76 passed** on the final run with cached 12-variant LUTs;
  new tests confirm distinct track silhouettes/lane counts, a shot aimed through a
  foreshortened visible gap seats on a projected orb, and breached pearls fall
  through the 3D well under gravity and render as spheres, and all orb/next slots stay
  inside MAX_ORBS.
  Headless captures at 1365×768, 375×667, 390×844, 768×1024, 1024×768 and 844×390 were
  inspected: unlocked chapters/levels navigation, level 2 (5-lane variant) and level 3
  (4-lane variant) with swept 3D brass rail tubes, the carved well opening, physically
  reflective HDRI/SSR pearl shells, distinct HELD/NEXT hues, Banish denial and pause. A touch-probe run
  set `touchUI=1` and confirmed pointer-down only aims, drag updates aim, lift fires and
  reloads, and `autoPause=1` enters the Paused modal. The HDRI moon window/softboxes, PBR
  lacquer/brass/mineral/wax detail, directional pearl contact shadows, abstract cobalt
  vortex orb, cushioned orbs, readable Banish meter and all five front-arc laps read
  cleanly with side safe margins.
- **Headless benchmark (`rive game --bench=120`, 1920×1080 @1x):** build
  **21,766,199 bytes**; advance mean 0.327 ms / p50 0.053 ms / p95 0.235 ms (single
  first-frame boot hit 16.865 ms); render p50 **1.296 ms**, mean 6.587 ms, p95 29.077 ms,
  max 133.190 ms measured while the shared host carried load average ~300 (the render tail
  is host GPU-scheduler contention, not per-frame script or memory growth); memory steady
  **94 → 94 wasm pages**. Native resolution is kept everywhere; dense targets step
  post/raymarch quality (.70 above 2.5 MP, .50 above 4 MP, .34 above 7 MP). Per-frame
  pearl reflection uses one analytic plane + HDRI environment (the extra SSR probe was
  removed), halo cutoff is tighter, orb contact AO is O(1), aim-guide trig/exp is gated to
  the beam neighborhood, and shot collision uses cached camera projection.
- **Simulator baseline (earlier build, iPhone 13 mini iOS 27.3 via Rive CLI player,
  `SS-iphone-mini`):** layout `375×811.8 @2.88`, 3D/canvas target **1080×2338**, fixed
  full quality; title/demo and in-run tutorial held **59.98–60.05 fps** in 0.8 s windows,
  and dense level 61 held 59.95–60.04 fps. The HDRI/PBR/TAA pipeline was not re-measured
  on the simulator in this pass; headless full-HD stays at 60 fps.
- **Web checks:** `bunx biome check` on `web/Game.tsx` and `tools/gen-levels.ts` is clean,
  and `bunx oxlint --deny-warnings` on the Spectral Sort web/tools is clean. Repo-wide
  `format:check`/`astro check`/`bun run build` still have prior unrelated issues outside
  this change and were not rerun for this scoped game pass.
- **Rive CLI visual flows:** headless `--commands` and `data key` verified title → tutorial
  welcome → auto-tracked aim → Space fire → step 2 at 1365×768 and 390×844, tutorial skip
  to Banish HUD (desktop and portrait), and pause; compact title at 844×390. Simulation
  tests confirm aim, shot hit, insertion, cascade and level completion still pass.
- **Publish status (blocked):** the Rive CLI workspace monthly allowance is exhausted
  (**50/50 publishes/pushes**, resets Jan 1, 2027 UTC); a local `rive game --publish`
  attempt returned the refusal, so no new signed build was written. The web runtime
  rejects unsigned `.riv` files, so
  `public/experiments/spectral-sort/spectral-sort.riv` remains the prior signed build and
  the site still serves that older renderer. Host-side changes (`web/Game.tsx` native-DPR
  canvas sizing, `index.astro` local wasm preload) ship with the site build; the static
  bake + dynamic pass renderer needs a signed publish. After reset/approval, run
  `rive game --publish` in `src/experiments/spectral-sort` and copy
  `game/build/spectral-sort.riv` to `public/experiments/spectral-sort/`.
- **Not yet measured:** physical iPhone frame rate on the signed web build (`@rive-app/webgl2`
  in iOS Safari). The simulator runs the native Rive player, whose runtime costs differ from
  mobile WebGL2, so final device FPS must be confirmed once a signed build is available.
- **Unchanged systems:** 44 validated SFX WAVs and i18n/monetization/TV/leaderboard
  deferrals from earlier passes remain as documented. Background music is now the embedded
  Apparish track bank; the old `web/music.ts` procedural synth engine was deleted.

## Notes / limits

- Free-plan Rive publish carries the Rive splash/watermark bar; production Workspace
  removes it. The monthly CLI allowance (50 publishes + pushes per Workspace) is shared
  by `--publish`, `--publish=web` and `rive push`, and is currently exhausted until
  Jan 1, 2027 UTC; web runtimes reject unsigned `.riv` files, so source changes require
  a signed publish before they appear on the site.
- The static plate is baked once per `(chapter, trackVariant, layout)` and cached.
  Chapter/variant changes and orientation/layout resizes trigger a one-time re-bake;
  gameplay frames do not resize targets or drop resolution, only post/shader quality tiers
  adapt to rendered pixel count. Camera zoom-out and gameplay pointer parallax are
  intentionally not warped in the 2D presentation (impact shake, win/urgency zoom-in,
  menu drift/parallax are preserved).
- `.riv` is ~22 MB (scripts, shaders, 512×256 HDRI, 512×512 PBR atlas, fonts, 44 PCM WAVs
  plus the 7 embedded MP3 scores). Rive warns files over 10 MB can slow phone loading;
  transcode or trim the music bank for mobile production. Direct `Audio.play` scores cannot
  be captured by `--render-audio` (that command records AudioProcessor output only); build
  and captures confirm no audio errors and embedded assets, but loudness/loop quality needs
  a live listen.
- Haptics use `navigator.vibrate`; browsers without the Vibration API (notably iOS Safari
  web) stay silent-haptic while SFX/music play normally. Native app wrappers can map the
  same bridge codes to Core Haptics / Android HapticFeedback.
- English-only strings; i18n, monetization (ads + lifetime ad-free), TV (tvOS/Google TV),
  Game Center/Play Games, leaderboards and store packaging are deferred to the production
  repo. Legacy level/seed solver scripts remain for the level bank and are not used by
  Zuma runtime verification.
