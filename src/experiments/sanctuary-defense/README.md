# Sanctuary Defense

A 3D Victorian tower defense. Ghosts march on a sanctuary through a hand-built manor estate; you
place and upgrade towers along the paths, trigger powers, and keep the manor heart beating for 20
story nights and beyond.

The game is an experiment at
[`/experiments/sanctuary-defense/`](../../pages/experiments/sanctuary-defense/index.astro). It ships
as an Astro island (`client:only="react"`): a single React tree rendered into the page, with no
server and no external services.

## How it plays

- **Story** is 20 nights (`STORY_MAPS`), each a layout with spawn gates, build pads and a manor
  heart. **Normal / Hard / Nightmare** scale enemy health, speed and payout; **Endless** keeps
  stacking rounds and **Daily** seeds a fixed layout from the calendar date.
- Six tower families (`fire`, `ice`, `zap`, `sun`, `sniper`, `alch`) each level up five times and
  branch into specialised tier-4/5 variants. Auras, perks and relics stack on top.
- Ghost classes range from walkers and splitters to shielded and boss types, with their own
  resistances, abilities and combo interactions.
- Kill cash follows a deliberate diminishing curve: early rounds pay for the next tower, late rounds
  demand that you commit to a build. Calling a round early pays a bonus.
- Two active powers — **Shock** and **Boost** — plus speed control, zoom and a bone-dry
  onboarding sequence that walks a first-time player through their first tower.

## Controls

| Input       | Action                                |
| ----------- | ------------------------------------- |
| Click / tap | Place, select or upgrade a tower      |
| `1`–`6`     | Ready a tower family                  |
| `Q` / `E`   | Shock / Boost power                   |
| `Space`     | Call the next round                   |
| `X`         | Toggle game speed                     |
| `+` / `-`   | Zoom                                  |
| `Esc`       | Dismiss the topmost menu or selection |

Touch controls and a mobile-safe HUD are part of the layout.

## Layout

| Path                                                        | What                                                                 |
| ----------------------------------------------------------- | -------------------------------------------------------------------- |
| `Root.tsx`                                                  | Astro island entry: styles, bootstrap patches, fonts, `App`          |
| `App.tsx`                                                   | Run control, economy, menus, HUD, progression                        |
| `Game.tsx`                                                  | react-three-fiber scene: estate, path markers, towers, enemies       |
| `game/simulation.ts`                                        | Pure match simulation: projectiles, beams, pools, waves, cash curves |
| `maps.ts`                                                   | Story maps and daily map selection                                   |
| `constants.ts`                                              | Tower specs, ghost specs, economy, ranks, tuning                     |
| `types.ts`                                                  | Shared game types                                                    |
| `components/GameEntities.tsx`                               | Ghost and tower meshes with animation state                          |
| `components/GameArt.tsx`, `components/VictorianShaders.tsx` | Gothic HUD art, crests, shaders                                      |
| `components/ModelAssets.ts`                                 | Procedural geometry and material factories                           |
| `components/GameModals.tsx`, `components/MenuOverlay.tsx`   | Start, guide, compendium, victory, defeat and settings UIs           |
| `components/TacticalSceneHelpers.tsx`                       | Placement ghosts, ranges, selection feedback                         |
| `components/WorldProps.tsx`, `components/EstateDetails.tsx` | Estate set dressing, trees and interactable details                  |
| `components/GameButtons.tsx`, `components/GameIcons.tsx`    | HUD buttons and the SVG icon set                                     |
| `bootstrap.ts`, `styles.css`                                | Pointer-lock guard and the Tailwind entry                            |
| `audio.ts`                                                  | Procedural SFX synth (Web Audio, no asset files)                     |
| `music.tsx`                                                 | Adaptive procedural score (prep / battle / boss)                     |
| `haptics.ts`                                                | Touch vibration patterns                                             |
| `platform.ts`                                               | Run persistence in `localStorage` (level + score)                    |
| `fonts.ts`                                                  | Self-hosted Fontsource faces (Cinzel, Crimson Pro)                   |
| `input.ts`, `hooks/useTouchControls.ts`                     | Pointer/keyboard input and on-screen touch controls                  |
| `hooks/useIsMobile.ts`, `format.ts`, `random.ts`             | Viewport + coarse-pointer detection, number formatting, seeded RNG   |

## Running it

The game is part of the site build:

```bash
bun install
bun dev        # http://localhost:4321/experiments/sanctuary-defense/
bun run build  # static output in dist/
```

There is no backend. Progress is stored under
`contra.io/experiments/sanctuary-defense/run:v1` as `{ level, score }`.

## Checks

```bash
bunx tsc -p src/experiments/sanctuary-defense --noEmit
bun run check  # repo-wide lint, format, type, test and asset gates
```

## Tech

React 19, three.js 0.185, `@react-three/fiber`, `@react-three/drei`, `@react-three/rapier`,
`lucide-react`, Tailwind CSS 4 and Fontsource. All art, audio and fonts are generated or bundled
locally; the game makes no third-party network requests.
