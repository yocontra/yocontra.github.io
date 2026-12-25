# Spectral Sort: The Procession

A 3D marble shooter made with Rive scripts (AnimaScript and WGSL). A line of ghosts walks along a carpet to a
door. The player shoots ghosts from a lantern. Three of one color walk free. Ghosts that reach the door put out a
candle. Three candles are three lives.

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
- Each ghost has at most 1,508 triangles. All models are 21,766 triangles in one buffer.
- `render/quality.as` lowers the pixel count in five steps when frames are late.
- Keep the `.riv` under 10 MB.

## Levels

`data/shapes.as` has 21 track shapes. `data/levels.as` has one row of ten numbers for each level. After a change:

```sh
python3 tools/shapes.py /tmp/shapes.jpg   # draws the shapes, prints tracks that are too close
tools/probe.sh                            # two bots play every level: wins, candles, time, how far the line came
tools/probe.sh --arg tune=1               # the slow bot at six speeds
```

## Assets

Work files go to `.spectral-art-work/` at the repository root (ignored), or to `ART_WORK`.

1. `tools/fetch.py` downloads the floor textures.
2. Run `tools/ghosts.py`, `tools/props.py` and `tools/icons.py` in Blender 4.5.
3. `tools/pack.py` writes `meshes.bin` and the textures. `tools/sfx.py` makes the sounds.
4. `tools/audio.sh <music folder>` compresses the audio. The original music is in the git history of this folder.
5. `tools/rml.py` writes the asset list in `game.rml`. Run it after you add or remove a file.

Floor textures are from [Poly Haven](https://polyhaven.com), CC0: herringbone_parquet, diagonal_parquet,
wood_floor_worn, floor_tiles_06, marble_01, monastery_stone_floor, cobblestone_floor_04, forrest_ground_01.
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

Store builds are open work: iOS, tvOS, macOS, Android and TV hosts that use the Rive native runtimes with GPU Canvas,
and a Rive plan without the splash screen.
