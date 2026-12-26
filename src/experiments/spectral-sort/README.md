# Spectral Sort: The Procession

A marble shooter in 3D. A line of ghosts walks on a carpet through a haunted manor. The player
turns the lantern and shoots ghosts into the line. Three of a kind go free. The game has 60 levels in
12 rooms, a daily run, a weekly run and an endless run.

## Structure

| Path          | Contents                                                                             |
| ------------- | ------------------------------------------------------------------------------------ |
| `simulation/` | The rules. A fixed step of 1/120 s and 32-bit random numbers. No DOM and no three.js |
| `config/`     | Levels, path shapes, rooms and model names                                           |
| `platform/`   | `director.ts` runs the screens and levels; also sound, haptics, saves and input      |
| `scene/`      | The three.js world: models in batches, room walls and light, carpets, effects        |
| `ui/`         | React for the menus, the HUD and the cards                                           |
| `assets/`     | One GLB with all models, WebP textures and MP3 sound                                 |
| `tools/`      | Blender, sound and packing scripts                                                   |

React does not render for each frame. `Game.tsx` gives each frame to the director. The director steps
the rules, and `scene/stage.ts` writes all copies of the models into GPU buffers.

## Art

The models come from Blender scripts. `ART_WORK` is a directory for work files outside git.

```sh
export ART_WORK=~/.cache/spectral-sort
python3 tools/fetch.py                                        # scans from Poly Haven, rock and bark grown by Matsynth
for f in ghosts props rooms; do blender -b --factory-startup -P tools/$f.py; done
python3 tools/pack.py                                         # textures and meshes.bin
bun tools/pack-glb.ts "$ART_WORK/meshes.bin"                  # assets/models.glb.gz
```

`ONLY=wall_fire,hedge` limits `rooms.py` and `props.py` to those models. `music.py` and `sfx.py` make
all sound from code.

## Material kinds

Each vertex has a kind, and `scene/shaders.ts` draws it: 0 cloth in the ghost color, 1 matte, 2 metal,
3 flame, 4 polished, 5 stone blocks, 6 carpet, 7 wallpaper, 8 glazed tiles, 9 colored glass, 10 night
window, 11 mirror, 12 the light behind the door, 13 a painted portrait.

## Tests

```sh
bun test tests/spectral-sort-*.test.ts
bun src/experiments/spectral-sort/tools/probe.ts              # wins of three bots in each room
```

`tests/fixtures/spectral-sort-runs.txt` holds recorded runs of the first version of the rules. A change of
the rules or the balance changes them on purpose; a refactor must not.
