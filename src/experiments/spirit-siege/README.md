# Spirit Siege

A 3D Victorian tower defense. Ghosts march on a manor sanctuary through hand-built estate grounds; you place and upgrade towers along the paths, trigger active powers, and hold the keep for 20 story nights and endless waves beyond.

The game ships at [`/experiments/spirit-siege/`](../../pages/experiments/spirit-siege/index.astro) as an Astro island (`client:only="react"`), with no backend required, and is structured around a shared Expo-ready host bridge (`../shared/`).

## How it plays

- **Story** spans 24 handcrafted estates (`STORY_MAPS` in `config/maps.ts`) across 4 tiers and 6 biomes, with 20 story rounds per estate. **Normal / Hard / Nightmare** scale enemy health, speed, and rewards; **Endless** stacks infinite rounds; **Daily** seeds a layout and twist from the local calendar date.
- Six tower families (`fire`, `ice`, `zap`, `sun`, `sniper`, `alch`) upgrade across five tiers with branching tier-3+ specializations, stacked with perks and manor upgrades.
- Fourteen ghost classes range from fast wisps and splitters to armored knights, cloaked phantoms, and dreadnought bosses with elemental combos.
- Two active powers (**Shock Bell** and **Speed Boost**), fast-forward speed (`1x`/`2x`/`3x`), early round bonuses, and a 5-step interactive onboarding coach round out the loop.
- Two daily rewards, 3 of each per local day: double the Star Gems of a win, and continue a lost campaign run once with half the house health. This version counts as Pro, so it has no ads, shop or purchases.
- One offer a day at most for a player who may leave (`platform/offers.ts`): free help after two losses in a row on one estate or after a first run left early, and a small gift after three full days away.

## Paired development

Keep this game and the sibling Exact project (`../spirit-siege` from the repository root) in sync. For every Spirit Siege change, update both versions together, including gameplay rules, controls, visuals, and regression tests. Compare the same scenes in headless Chrome at desktop (`1280×720`) and phone landscape (`874×402`, `800×360`) viewports.

## Controls

| Input       | Action                                 |
| ----------- | -------------------------------------- |
| Click / tap | Place, select, or upgrade a tower      |
| `1`–`6`     | Ready or build a tower family          |
| `Q` / `E`   | Shock Bell / Speed Boost power         |
| `Space`     | Call the next round                    |
| `X`         | Cycle game speed (`1x`/`2x`/`3x`)      |
| `+` / `-`   | Zoom camera                            |
| `Esc`       | Dismiss the topmost modal or selection |

Touch controls and safe-area HUD layout adapt automatically on mobile viewports.

## Layout

| Path          | What                                                                |
| ------------- | ------------------------------------------------------------------- |
| `Root.tsx`    | Entry point: initializes host bridge, pointer-lock guard, and fonts |
| `App.tsx`     | Run control, meta progression, shortcuts, and HUD orchestration     |
| `Game.tsx`    | 3D canvas shell with WebGL boundary, pan/zoom input, and physics    |
| `config/`     | Theme, rules, towers, ghosts, progression, biomes, waves, and maps  |
| `platform/`   | Validated v2 save store, procedural Web Audio SFX/music, haptics    |
| `simulation/` | Pure TypeScript pathing, economy, waves, targeting, and combat      |
| `scene/`      | Split Three.js / R3F estate world, towers, ghosts, shaders, assets  |
| `ui/`         | HUD, tower inspector, command dock, icons, Victorian chrome, modals |

## Persistence

Campaign progress, Star Gems, estate stars, home upgrades, daily goals/streak, bestiary discoveries, and audio/haptics/assist settings persist via `spiritSiegeSaveStore` under `contra.io/games/spirit-siege/save:v2`, with automatic one-way migration from legacy `contra.io/experiments/sanctuary-defense/run:v1` saves.

## Expo Integration

All storage, haptics, lifecycle pause/resume, and safe-area insets flow through `../shared/host/bridge.ts` (`GameHostBridge`), auto-detecting `window.ReactNativeWebView` for Expo WebView / DOM Components while keeping `simulation/` free of DOM, React, or Three.js dependencies.

## Checks

```bash
./node_modules/.bin/tsrs -p src/experiments/spirit-siege
bun test tests/spirit-siege.test.ts
bun run check
```
