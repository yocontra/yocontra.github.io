# Spectral Sort: The Procession

A 3D marble shooter made with Rive scripts (AnimaScript and WGSL). A line of ghosts walks along a carpet to a
door. The player shoots ghosts from a lantern. Three of one color walk free. Ghosts that reach the door put out a
candle. Three candles are three lives. The last level of each room has a boss: the host leads the line, hides colors and
drives the others. Matches beside the host break their hold.

There are 60 levels in 12 rooms, a daily run, a weekly run with a twist, and an endless run.

## Run it

You need the Rive CLI 1.15 or later.

```sh
rive game                      # opens the game
rive game --test               # rules, levels and saves
rive game --verify             # compiles and checks
rive game --bench=1200 --arg level=24 --arg auto=0.8
rive game --screenshot --advance=9s --viewport=390x844 --arg level=2 --arg auto=1
```

`--arg level=N` opens a level at once (0 to 59). `--arg auto=S` lets a bot shoot every S seconds.

## Controls

|         | Aim and shoot               | Swap                       | Banish                | Pause    |
| ------- | --------------------------- | -------------------------- | --------------------- | -------- |
| Touch   | Drag and let go, or tap     | Tap the lantern            | Bell                  | Button   |
| Mouse   | Move and click              | Right click or the lantern | Bell                  | Button   |
| Keys    | Left, Right, Space          | Down or S                  | Up or B               | Esc or P |
| Gamepad | Stick or D-pad, South or RT | West, LB or D-pad down     | North, RB or D-pad up | Start    |

The ghost that waits beside the lantern is part of the swap button.

Menus work with arrows, a gamepad or a TV remote. The focused button has a bright ring.

## Code

```text
game/main.as        connects the host to the app
game/game/          flow (app), saves, sound, feedback, host bridge
game/sim/           the rules: fixed 120 steps each second, no drawing, same result for the same seed
game/render/        scene passes, batches, camera, sparks, pixel budget
game/shaders/       scene (light, shadow, floor, sparks), bloom, tone
game/ui/            drawing kit with focus, and the screens
game/data/          levels, track shapes, rooms, models, packed meshes
web/Game.tsx        the page host
tools/              scripts that make the models, textures, sounds and icons
```

`sim` reports events. `game/feedback.as` turns them into sound, vibration, light and words. Nothing in `ui` or
`render` changes the rules.

### Budgets

- One 4-channel color target, no multisampling, no `discard`.
- A vertex is 28 bytes. All 38 models have about 190,000 vertices and 235,000 triangles.
  No model may have fewer than 100 triangles; `tools/pack.py` stops if one does. Ghosts have a second, smaller
  model (`_far`) that the shadow pass uses. Each model has its own buffers, because the runtime checks every draw against
  the largest index in its buffer.
- Ghosts move with eight bones in the vertex shader (`posed` in `scene.wgsl`). `render/actor.as` holds the springs.
- `textures/surfaces.webp` has eight surfaces. `render/textures.as` makes its mip levels on the GPU.
- `render/quality.as` lowers the pixel count in five steps when frames are late.
- One script call must stay far below 200 ms. The hosts stop a script that takes longer.
- Keep the `.riv` under 17 MB.

## Levels

`data/shapes.as` has 21 track shapes. `data/levels.as` has one row of ten numbers for each level. After a change:

```sh
python3 tools/shapes.py /tmp/shapes.jpg   # draws the shapes, prints tracks that are too close
tools/probe.sh                            # three bots (expert, normal, new player) play every level: wins, candles, time, pressure
tools/probe.sh --arg tune=1               # the same at nine speeds
```

## Assets

Work files go to `.spectral-art-work/` at the repository root (ignored), or to `ART_WORK`.

1. `tools/fetch.py` downloads the floor and surface textures.
2. `tools/ghosts.py`, `tools/props.py` and `tools/icons.py` make the models and icons without a window:
   `Blender -b --factory-startup -P tools/ghosts.py`. `tools/kit.py` has the shared parts.
3. `tools/pack.py` writes `meshes.bin` and the textures. `tools/pack.py meshes` writes only the models.
4. `tools/sfx.py` makes the sounds and `tools/audio.sh` compresses the long ones. `tools/music.py [song ...]` holds the
   score of the six songs, plays it with its own instruments and writes the MP3 files.
5. `tools/rml.py` writes the asset list in `game.rml`. Run it after you add or remove a file.

Floor textures are from [Poly Haven](https://polyhaven.com), CC0: herringbone_parquet, diagonal_parquet,
wood_floor_worn, floor_tiles_06, marble_01, monastery_stone_floor, cobblestone_floor_04, forrest_ground_01.
Surface textures, also CC0: hessian_230, walnut_veneer, metal_plate_02, grey_plaster_03, velour_velvet, bark_brown_02,
plaster_grey_04, brown_leather.
Fonts are Cormorant Garamond and Jost, SIL Open Font License. Models and sounds are made by the scripts here.

## Host bridge

The `Bridge` view model connects the game and its host. `web/Game.tsx` is the reference host.

| Property                                                                    | Direction | Use                                                              |
| --------------------------------------------------------------------------- | --------- | ---------------------------------------------------------------- |
| `boot`, `save`                                                              | in, out   | the save text (`SS5:`); older text, `SS1` to `SS4`, is converted |
| `ready`                                                                     | out       | the game read `boot`                                             |
| `day`, `week`                                                               | in        | numbers for the daily and weekly runs                            |
| `key`                                                                       | in        | a key code; the game sets it back to 0                           |
| `autoPause`                                                                 | in        | a growing number; each change pauses the game                    |
| `touchUI`, `reduceMotion`, `safeTop`, `safeBottom`, `safeLeft`, `safeRight` | in        | device facts                                                     |
| `cursor`                                                                    | out       | 0 arrow, 1 hand, 2 crosshair                                     |
| `haptic`                                                                    | out       | `sequence * 16 + code`, codes in `game/game/host.as`             |

## Publish

The site serves `public/experiments/spectral-sort/spectral-sort.riv`. Web runtimes run scripts only from a signed
file, so a new version needs `rive publish` and a free publish in the Rive plan. Until then the site keeps the last
signed build, which uses the same bridge.

With the new signed file, also change `web/Game.tsx`:

- The `aria-label` and the screen reader note still describe the old game (orbs, cloche, plaque).
- A `touchcancel` reaches the game as a normal release, so it shoots. Drop it, or raise `autoPause`.

Store builds are open work: iOS, tvOS, macOS, Android and TV hosts that use the Rive native runtimes with GPU Canvas,
and a Rive plan without the splash screen.

iOS has no just-in-time compiler. There, scripts that are not compiled run in a slow interpreter. The game
works in it on a simulator, but only because long searches run in parts (see `rays` in `sim/bot.as`). For speed, compile
them for each app build with `rive aot <file> --ios` or `--android`. Test it with
`rive game --aot --device=<simulator>`.
