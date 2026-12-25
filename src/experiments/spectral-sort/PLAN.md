# Spectral Sort overhaul plan

Status: approved 2026-12-25, in progress on `feat/spectral-procession`.

## 1. Summary

Keep the match, insert and cascade rules. Replace almost everything around them.

- **Theme:** the chain becomes a procession of small ghosts, not glass marbles.
- **Render:** replace the raymarched scene with real meshes, materials and lights.
- **Levels:** replace the one repeated track shape with authored tracks for each room.
- **UI:** replace the hand-drawn, pointer-only HUD with Rive layouts, focus and gamepad input.
- **Code:** split four very large files into small modules, and delete the remains of the older game.
- **Stores:** put one `.riv` in thin hosts for web, iOS, tvOS, macOS, Android, Google TV and Steam.

Phase 0 is a gate. It proves the renderer and the TV and PC hosts before we make content.

## 2. What is wrong now

Checked in the CLI at 1920x1080, 390x844 and 844x390. All 76 simulation tests pass.

### Art

| Finding                                                                                                                     | Evidence                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| There are no models. Each object is a distance formula in one shader.                                                       | `scene.wgsl`: 5,216 lines, 137 functions. `mapScene` and `shadeOrbCore` are 463 lines each. |
| The game has almost no ghosts. The chain is glass marbles, and the only ghost is a small face in a ball.                    | All play captures                                                                           |
| Half of the table is empty. The track, the action and the HUD share the lower half.                                         | Play captures                                                                               |
| The scene is dark navy on dark navy. The brass rails break into bright dashes and compete with the orbs.                    | Worst at 390x844 and 844x390                                                                |
| All rooms look the same. The table, props and camera do not change, and the 12 room backdrops are almost fully out of view. | Level 1, 40, 110 and 290 captures                                                           |
| Pops have little impact: a small "+30" and a gap.                                                                           | Midnight Loop capture                                                                       |

### Gameplay

| Finding                                                                                                          | Evidence                     |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| The 12 track variants are one shape. Lane count is 4 or 5, and the other values change only a little.            | `track.as:48-79`             |
| All targets are below the launcher, so half of the aim circle has no use.                                        | Track layout                 |
| The 300 levels come from an older two-lane tap game. Their validator tests that old game, not this one.          | `tools/gen-levels.ts` header |
| Color is the only difference between normal orbs. This fails for color-blind players and for a TV across a room. | Play captures                |
| Daily and weekly checks also use a copy of the old rules.                                                        | `tools/verify-seeds.ts`      |

### UI

- The HELD and NEXT labels sit above an empty tray. The orbs are drawn at the launcher instead.
- The title screen has eight controls of similar weight, and the dock covers the track.
- Input has no gamepad or focus code. Menus are pointer hit tests plus some keys, so a TV player cannot use them.
- Album art is about 1,700 lines of drawing code and looks like placeholder icons.
- All text is English and is hard-coded in the scripts.

### Code

| File         | Lines | Problem                                                                       |
| ------------ | ----: | ----------------------------------------------------------------------------- |
| `hud.as`     | 6,614 | One class with about 120 methods and 300 fields. `drawPhotoArt` is 425 lines. |
| `scene.wgsl` | 5,216 | Geometry, materials, light, ghost, orbs and 12 rooms in one file.             |
| `sim.as`     | 3,529 | Rules, feedback timers, camera projection and render packing are mixed.       |
| `main.as`    | 2,913 | Screens, input, save, audio, tutorial and camera in one class.                |

- Track math exists in both `track.as` and `scene.wgsl`. Color grading exists in both `plate.wgsl` and `post.wgsl`.
- `sim.as:3310` still has stubs for the old two-lane game. A text search finds 14 methods in `sim.as` with no caller in the game.
- The simulation step follows the frame time (`main.as:2310`), so results can differ by device. Below 20 fps the game also runs in slow motion, because a step stops at 50 ms.
- The README describes a `lookdev/` folder that does not exist.
- The built `.riv` is about 24 MB. The seven MP3 files are 16 MB of that.
- The website still serves the December 20 build. The monthly publish limit is used up until January 1, 2027 UTC.

### What to keep

- Match, insertion, gap close, cascade, combo and breach rules, with their tests.
- Banish, difficulty levels, and Daily, Weekly and Endless modes.
- The 12 room names, the fonts, the music and the best sound effects.
- Save migration from `SS1` to `SS4`.
- Headless performance is not the problem: render p50 is 1.5 ms on this Mac. Phones and TVs are not measured.

## 3. New direction

### Theme (your decision, recommendation below)

**Recommended: "The Procession".** Restless ghosts walk in a line through a haunted manor toward an open grave-door. You are the medium's lantern in the center. You throw ghosts into the line. Three of a kind find peace and rise as light.

- Each color is a different ghost with its own silhouette, face and idle motion. Players can read it without color.

  | Color   | Ghost            | Silhouette          |
  | ------- | ---------------- | ------------------- |
  | Amber   | Candle ghost     | Flame on the head   |
  | Teal    | Drowned sailor   | Round diving helmet |
  | Violet  | Widow            | Pointed veil        |
  | Crimson | Jester           | Two-horned hat      |
  | Pearl   | Child in a sheet | Plain round sheet   |

- Ghosts lean into curves, look at the lantern, bump when a shot lands, and panic near the door.
- Special ghosts use different bodies: wild (mirror mask), veiled (covered cage), cursed (chains).
- Style is a stylized, hand-painted miniature: warm light pools, cool fill, simple shapes, bright ghosts on a dark floor.

Alternatives: keep the marbles and put a small ghost in each one (cheaper, less character), or keep photoreal glass (the current look, not recommended).

The name "Spectral Sort" describes the older sorting game. I recommend a new name before the store pages exist. Check trademarks and store names first.

### Rooms and tracks

- 12 rooms, each with its own model set, light setup, track family and one mechanic.
- Tracks are authored splines that use the full board: spirals, figure eights, bridges, tunnels, and two lines at once.
- The 3D earns its place: ghosts go over bridges, under stairs and through walls, and a tunnel hides them from shots.
- Replace 300 weak levels with **60 good ones** (12 rooms x 5), then add more only when a bot and a person both pass them.
- Each room ends with a boss ghost that changes the rules for one level.

### Game feel

- Shot travel, hit squash, line recoil, short hit-stop on 5+, and a pitch that rises with each cascade.
- Popped ghosts smile, rise and leave light trails that fill Banish.
- Danger is visible in the world: the door opens, candles bend, music adds a layer.
- Rewards for skill: gap shots, bank bonus targets, no-miss streaks and a fast-finish bonus.
- Power-ups drop from marked ghosts: slow, reverse, lantern beam, and color burst.

## 4. Technical design

### Renderer

Forward-rendered meshes on Rive GPU Canvas in one main HDR pass, plus a small bloom and tone-map pass.

- **Ghosts:** instanced mesh for each type. The vertex shader makes the cloth motion from a phase value, so there are no bones for each ghost.
- **Hero lantern and bosses:** skinned meshes with a few clips.
- **Rooms:** merged static meshes, a small texture atlas, baked light and AO, and one real-time shadow light.
- **Glow and mist:** instanced cards with soft edges. No raymarching.
- **Quality:** three tiers with a pixel budget, chosen from measured frame time.

Rive ships a `mesh_skin_as` sample that loads and skins a `.glb`, but it only draws a wireframe. A lit GPU version is therefore part of the Phase 0 test.

### Asset pipeline

`source .blend/.glb -> tools/build-assets.ts -> packed vertex blobs + atlas + manifest -> .riv`

- Make all models, UVs, light bakes and levels of detail in Blender. Use CC0 PBR textures from sources such as Poly Haven.
- Store sources and licenses with the assets. The build fails if a mesh is over budget.
- Tracks are spline data. The rules, the track mesh and the level tools all read the same file.

### Code layout

```text
game/
  sim/       chain, shot, match, powers, track, rng, step (fixed 120 Hz, no render code)
  modes/     campaign, daily, weekly, endless, tutorial
  render/    gpu, meshes, ghosts, room, lights, effects, post, quality
  shaders/   ghost, room, effects, post, shared code (one source)
  ui/        RML screens + small controllers, one file for each screen
  input/     actions from pointer, touch, keys, gamepad and TV remote
  services/  save, audio, haptics, host bridge, strings
  data/      levels, tracks, rooms, ghosts, balance
  main.as    wiring only
```

Rules:

- The simulation sends events. It does not know about the camera, HUD or effects.
- Target 400 lines for each file and 60 lines for each function. A check script enforces hard limits of 600 and 100.
- One source for each constant. Tools import data files and do not copy rules.
- Level checks run the real simulation with a bot, not a second model.

### Input on every device

| Device    | Aim                                                        | Fire       | Swap            | Banish            |
| --------- | ---------------------------------------------------------- | ---------- | --------------- | ----------------- |
| Mouse     | Move                                                       | Left click | Right click     | Middle click or B |
| Touch     | Drag                                                       | Lift       | Tap the lantern | Tap the button    |
| Gamepad   | Left stick                                                 | A          | X               | Y                 |
| TV remote | Left/right rotates with acceleration, light snap to ghosts | Select     | Down            | Up                |

All menus work with focus only. Remote aim is the highest design risk, so Phase 0 tests it.

### Hosts

| Store                  | Host                                          | Known limits                                                                                         |
| ---------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Web                    | Current React host, reduced                   | GPU Canvas is experimental and opt-in                                                                |
| iOS, tvOS, macOS       | One Swift project with the Rive Apple runtime | iOS 14, tvOS 16, macOS 13.1 minimum. GPU Canvas is off by default. tvOS GPU Canvas is not confirmed. |
| Android, Google TV     | One Kotlin project with `RiveCanvasSession`   | Android 10 minimum. GPU Canvas is experimental. No Rive statement about TV was found.                |
| Steam (Windows, Linux) | Electron with the web runtime                 | Lowest-risk desktop option. The native C++ runtime is the fallback.                                  |

- `rive build` makes iOS and Android apps, but the CLI docs show no save, purchase or achievement service. Use it for device tests, not for the stores.
- The hosts own saves, purchases, achievements, cloud sync, haptics and lifecycle. They share one versioned bridge contract.
- Reuse the store process from Spirit Siege: separate Google TV bundle, universal Apple purchase and local upload steps.

## 5. Work plan

Each phase ends with a gate. Do not start the next phase until the gate passes.

### Phase 0: prove the risky parts

- [ ] Get the prerequisites: Blender with its MCP add-on running, one mid-range iPhone, one mid-range Android phone, an Apple TV and a low-cost Google TV device.
- [ ] Capture reference screens, a scripted input replay and baseline timings, including shader compile and plate bake time.
- [ ] Render one lit ghost type (40 instances), one room and the lantern with real meshes.
- [ ] Start that scene in small hosts: web, iPhone, Apple TV, Android phone, Google TV and Electron.
- [ ] Save, quit and reload a value in each host. Send gamepad and remote input into the file.
- [ ] Test remote aim in a gray-box level with at least three people.
- [ ] Make one finished-quality still of the first room for style approval.

The mesh test, `rive build` device runs and remote test can start now, because they do not use the publish allowance. The web and Electron tests need a signed `.riv`, so they wait for January 1 or a paid plan. The custom Swift and Kotlin hosts probably need one too; confirm this first.

**Gate:** the scene runs at 60 fps on a mid-range phone and at a stable 30 fps or better on the weakest TV. You approve the still. If a TV or PC host fails, choose a different host before we make content. If lit meshes fail on WebGL2, keep the analytic orb shader and use pre-rendered rooms.

### Phase 1: clean the base

- [ ] Add a fixed-step simulation and a replay test that gives the same hash on each run.
- [ ] Split `sim.as` into modules. Move effects, camera projection and orb packing out.
- [ ] Delete lane stubs, dead members, the old level validator and the copied seed rules.
- [ ] Split `main.as` into modes, input and services. Put saves behind `SS5` with migration tests.
- [ ] Split `sim_test.as` by topic. Rewrite the tests that only check old stubs.

**Gate:** all kept rule tests pass, the replay hash is stable, and the current game still plays the same.

### Phase 2: one finished room

- [ ] Build the asset pipeline and the mesh renderer.
- [ ] Make five ghosts, three special ghosts, the lantern, and the Drawing Room.
- [ ] Add spline tracks, one bridge, one tunnel and five levels.
- [ ] Add hit, pop, cascade, danger, win and loss effects with sound.
- [ ] Delete `scene.wgsl`, `plate.wgsl`, `fxaa.wgsl` and the old textures. If Phase 0 chose the fallback, first move the orb shader to its own file and keep it.

**Gate:** five people play the room without help, and you agree that it looks and feels ready for a store trailer.

### Phase 3: UI and input

- [ ] Collect reference screens from the OpenGame UI database and choose one direction.
- [ ] Rebuild title, room map, HUD, pause, results, settings and album as RML layouts.
- [ ] Reduce the title to Play, Modes, Album and Settings.
- [ ] Put the next ghost at the lantern and remove the empty tray.
- [ ] Add focus, gamepad, remote, button prompts for each device and TV safe areas.
- [ ] Add string tables, text scaling, reduced motion, color-blind check and separate volume controls.
- [ ] Replace the drawn album with images of real game models. Delete `hud.as`.

**Gate:** each screen works with only a remote, only touch and only a mouse at 390x844, 844x390, 1024x768 and 1920x1080.

### Phase 4: content

- [ ] Build the other 11 rooms in groups of three. Each has one mechanic, five levels and one boss.
- [ ] Balance with the bot, then with a person. Record win rate, time and lives lost.
- [ ] Rebuild Daily, Weekly and Endless from the new tracks and rules.
- [ ] Move music to separate files for each platform, with intro, loop and danger layers.

**Gate:** 60 levels pass the bot and a person who did not author them. The initial web download is under 10 MB.

### Phase 5: stores

- [ ] Move the game to its own repository, as with Spirit Siege. The website keeps only the built file and page.
- [ ] Finish the hosts: purchases, achievements, cloud saves, crash reports and privacy data.
- [ ] Test old saves, interrupted runs, sleep and wake, controller loss and offline play.
- [ ] Make icons, TV banners, Top Shelf art, screenshots and trailers from the real game.
- [ ] Release to TestFlight, Play internal test and a private Steam branch. Then submit after your approval.

**Gate:** a complete device matrix with no failed or untested row.

## 6. Budgets (starting targets, confirm in Phase 0)

| Item                  | Target                                         |
| --------------------- | ---------------------------------------------- |
| Ghost mesh            | 1,500 triangles or fewer, 600 for the low tier |
| Visible scene         | 150,000 triangles, 60 draw calls               |
| Render passes         | 4 or fewer, including shadow and bloom         |
| Web file before music | 10 MB                                          |
| Phones and PC         | 60 fps                                         |
| Weak TVs              | 60 fps goal, stable 30 fps minimum             |
| First playable frame  | 5 seconds on a mid-range phone                 |

## 7. Decisions

Approved on 2026-12-25:

1. **Theme:** The Procession.
2. **Levels:** 60 authored levels replace the 300. The new save keeps mode records, settings and earned album items, and unlocks each room the player already reached.
3. **Art:** no Meshy. All models are made in Blender through its MCP add-on. Free online sources are allowed for PBR textures.
4. **Rive plan:** later, when the game is good. Until then there is no publish from this work.
5. **Quality bar:** polished graphics at 60 fps on an iPhone 13 mini, fun play, and satisfying haptics and sound.

Open, with the recommendation in use until you decide:

- **Name:** keep Spectral Sort for now. Choose a new name before the store pages exist.
- **Price:** one paid purchase on all stores.
- **Steam host:** Electron.
- **Repository:** move to its own repository in Phase 5.

## 8. Main risks

| Risk                                          | Action                                                                       |
| --------------------------------------------- | ---------------------------------------------------------------------------- |
| GPU Canvas is experimental on web and Android | Pin runtime versions. Run the host matrix on each upgrade.                   |
| Rive on TV devices is not proven              | Phase 0 device test before content work                                      |
| Remote aim is slow or not fun                 | Snap aim, a separate TV speed profile, and an early test                     |
| Models look inconsistent                      | One style sheet, one paint palette, manual cleanup and approval for each set |
| The scope grows                               | Finish one room first. Add no room before the Phase 2 gate.                  |

Sources: Rive CLI 1.15.0 docs, [Apple runtime](https://rive.app/docs/runtimes/apple/apple), [Android GPU Canvas](https://rive.app/docs/runtimes/android/gpu-canvas), [web GPU Canvas](https://rive.app/docs/runtimes/web/gpu-canvas), [pricing](https://rive.app/pricing).
