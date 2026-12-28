# Spectral Sort: The Procession

A marble shooter in 3D. A line of haunted dolls ("ghosts" in the code) walks on a carpet through a haunted manor. The player
turns the lantern and shoots dolls into the line. Three of a kind go free. The game has 60 levels in
12 rooms, a daily run, a weekly run and an endless run.

## Paired development

Keep this game and the sibling native project (`../spectral-sort` from the repository root) in
sync. For every Spectral Sort change, update both versions together, including gameplay rules,
achievements, save schema (`v2` with the 12-bit trophy mask), controls, and regression tests.
Compare the same scenes in headless Chrome at desktop (`1280×720`) and phone landscape/portrait
viewports.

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

## Drawing

The game always draws at the full resolution of the screen, and it must be smooth on an iPhone 13 mini.
Do not lower the resolution. Make the drawing cheaper instead:

- There are no passes over the full screen. Each material does the film colors and the dark corners, the
  canvas does the edge smoothing, and each flame is one square with its own fire, glow and
  floor reflection (`toFire` in `scene/batch.ts`). The model only marks the place and the height of a flame.
- `scene/floorlight.ts` keeps the light on the floor in small maps. The floor and the carpets read the maps.
- All candles share one highlight, and one small cube map gives the reflections (`CANDLES` in `scene/shaders.ts`).
- Phones draw light copies of the models in play, and the full models on the title, where they are large.
- A ghost or a piece of furniture has a soft dark square on the ground below it, and each window has one sheet of light.
- The front is drawn first and the floor last, so that hidden pixels cost nothing.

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

## The end of a run

- After a win a light runs along each carpet to the door, and the doors open (`celebrate` in `platform/feedback.ts`).
- The result shows the new trophies, or the locked trophy that is nearest (`nextTrophy` in `config/achievements.ts`).
- The trophy art in `assets/trophies/` is the art of the store achievements of the native game.
- A Daily, Weekly or Endless result can be shared as text (`platform/share.ts`).

The native game in `../spectral-sort` has the same screens, scene and rules. Make each change in both.

## Continues and help

`platform/care.ts` holds both rules, and the native game has the same ones in `game/logic/src/care.rs`.

- After a loss in the campaign, a player can continue the level: once for each try, three times a day.
  The day changes at midnight UTC. The native game shows a rewarded ad for it to players without Pro.
- After two losses in a row on one level, after leaving before the first win, or after three days away,
  the next campaign level starts with an extra candle and a full bell. This happens at most once a day.

## Material kinds

Each vertex has a kind, and `scene/shaders.ts` draws it: 0 cloth in the ghost color, 1 matte, 2 metal,
3 flame, 4 polished, 5 stone blocks, 6 carpet, 7 wallpaper, 8 glazed tiles, 9 colored glass, 10 night
window, 11 mirror, 12 the light behind the door, 13 a painted portrait,
14 the map on a globe.

## Tests

```sh
bun test tests/spectral-sort-*.test.ts
bun src/experiments/spectral-sort/tools/probe.ts              # wins of three bots in each room
```

`tests/fixtures/spectral-sort-runs.txt` holds recorded runs of the rules. A refactor must not change
them. After a wanted change of the rules or the balance, record them again with
`RECORD=1 bun test tests/spectral-sort-parity.test.ts`.
