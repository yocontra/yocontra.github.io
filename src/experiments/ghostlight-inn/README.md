# Ghostlight Inn

A 3D haunted-manor hospitality game. You are the innkeeper of a Victorian manor whose guests are
apparitions: they arrive with supernatural orders, and you have to fill them before patience — and
the manor's Harmony — runs out.

The game is an experiment at [`/experiments/ghostlight-inn/`](../../pages/experiments/ghostlight-inn/index.astro).
It ships as an Astro island (`client:only="react"`): a single React tree rendered into the page,
with no server and no external services.

## How it plays

- The campaign is a series of **Nights** (`SHIFT_CONFIGS` in `constants.ts`), each with its own
  room layout, guest mix and clock.
- Every guest wants **Spirit Offerings**: a Soulflame from the hearth, Ecto distilled at the altar,
  or Séance incense kindled nearby. Multi-step orders chain those stations.
- Carrying the right offering back to the guest scores points and builds a **streak**; dropping
  Harmony or letting a guest leave breaks it. Ectoplasm puddles reset the dash and pay a bonus.
- Between Nights the **Ledger** spends Shards on permanent inn upgrades (Copper Kettle, Gramophone,
  Spirit Cat, Chandelier), equips one of the manor **relics**, tracks **guestbook bonds** and the
  trophy wall.
- **Moon Cycles** restart the campaign with escalating modifiers, and **daily contracts** are seeded
  by calendar date, so the day's objectives and featured relic are stable across reloads.

## Controls

| Input                     | Action                            |
| ------------------------- | --------------------------------- |
| `WASD` / arrows           | Move                              |
| `Space`                   | Act on the highlighted station    |
| `F`                       | Ring the bell / advance the shift |
| `Shift`                   | Dash                              |
| `Esc` / the `Menu` button | Pause menu                        |

Touch controls appear automatically on phones and tablets.

## Layout

| Path                                                             | What                                                                       |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `Root.tsx`, `bootstrap.ts`                                       | Astro island entry and the pointer-lock guard                              |
| `App.tsx`                                                        | Game orchestration, meta progression, menus, HUD state                     |
| `Game.tsx`                                                       | The react-three-fiber scene: room, physics, guests, stations, shift loop   |
| `GhostCharacters.tsx`, `InnkeeperCharacter.tsx`                  | Animated characters and overhead order medallions                          |
| `GameWorldProps.tsx`, `HauntedEffects.tsx`, `HauntedShaders.ts`  | Scene props, particles and custom shaders                                  |
| `PaintedTextures.ts`, `SculptedGeometries.ts`                    | Procedural texture and geometry factories                                  |
| `ManorDetails.tsx`, `ManorRichDetails.tsx`, `InnEnvironment.tsx` | Manor dressing and rooms                                                   |
| `MapLayouts.ts`                                                  | Night-by-night room layouts and prop placement                             |
| `GameModals.tsx`                                                 | Title, guide, ledger, guestbook, shift-complete, victory and game-over UIs |
| `GameGraphics.tsx`                                               | Victorian HUD chrome, buttons and typography                               |
| `GameIcons.tsx`                                                  | Hand-drawn SVG icon set                                                    |
| `HauntedMusic.tsx`                                              | Procedural WebAudio waltz (no audio files)                                 |
| `audio.ts`                                                      | Procedural WebAudio sound effects (`gameAudio`)                            |
| `overlay.tsx`                                                   | Accessible full-screen menu dialog shell                                   |
| `constants.ts`                                                  | Tuning, themes, upgrades, relics, trophies, daily contracts                |
| `platform.ts`                                                    | Run persistence in `localStorage`, coarse-pointer and mobile detection     |
| `fonts.ts`                                                       | Self-hosted Fontsource faces (Cinzel, Lora, Spectral)                      |
| `TouchControls.tsx`, `input.ts`, `haptics.ts`                    | Touch pads, keyboard state, device haptics                                 |
| `format.ts`, `physics.ts`                                        | UI number formatting and Rapier-safe vector helpers                        |
| `styles.css`                                                     | Tailwind entry, base viewport rules and Victorian component classes        |
| `types.ts`                                                       | Shared game types                                                          |

The installable-app manifest and icons are static files served from
`public/experiments/ghostlight-inn/`; the Astro page links them.

## Running it

The game is part of the site build:

```bash
bun install
bun dev        # http://localhost:4321/experiments/ghostlight-inn/
bun run build  # static output in dist/
```

There is no backend. Progress is stored under
`contra.io/experiments/ghostlight-inn/run:v1` as `{ level, score }`; clearing site data resets the
campaign.

## Checks

```bash
bunx tsc -p src/experiments/ghostlight-inn --noEmit
bun run check  # repo-wide lint, format, type, test and asset gates
```

## Tech

React 19, three.js 0.185, `@react-three/fiber`, `@react-three/drei`, `@react-three/rapier` for
physics, `@react-three/postprocessing`, `lucide-react`, Tailwind CSS 4 and Fontsource. Fonts, sounds
and textures are generated or bundled locally; the game makes no third-party network requests.
