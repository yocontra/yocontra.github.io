# Out West

A 3D western quick-draw duel and multiplayer frontier town built on PlayCanvas. Walk out from back-to-back, wait for the bell, and draw first — or ride into a 32-player free-for-all in town.

The game ships at [`/experiments/out-west/`](../../pages/experiments/out-west/index.astro) (Quick Draw, Daily Outlaw, 1v1 PvP, and the Saloon hub) and [`/experiments/out-west/frontier/`](../../pages/experiments/out-west/frontier.astro) (Frontier free-for-all), with a link to the [2019 Classic original](../../pages/experiments/out-west/classic.astro) (`../out-west-classic/`). Storage, haptics, lifecycle, auth tokens, and safe-area insets route through the shared Expo-ready host bridge (`../shared/`).

## How it plays

- **Quick Draw** (`duel/`): Walk out to your mark, read the outlaw's tells while ignoring fake-outs, and draw on the twelfth bell. Clear the 17-outlaw gauntlet (`data/outlaws.ts`), unlock **Legend** mode, earn medals and purses for the **Outfitter**, or compete in ranked runs and **1v1 PvP**.
- **Daily Outlaw** (`data/daily.ts`): A seeded daily duel with rotating modifiers and leaderboard scoring.
- **Frontier** (`ffa/`): A 32-player first-person free-for-all across a western town. Defeated riders drop cash bags that you collect and bank, call nearby rivals into **Showdowns**, and optionally enable proximity voice chat (`voice/`).
- **2019 Classic**: The original 2D western duel remains playable at [`/experiments/out-west/classic/`](../../pages/experiments/out-west/classic.astro).

## Controls

### Quick Draw

| Input                                 | Action                     |
| ------------------------------------- | -------------------------- |
| `W` / `↑` / `←` or hold pointer/touch | Walk                       |
| `Space` / `J` / `Enter` or click/tap  | Fire / draw                |
| `Esc` / `P`                           | Pause menu                 |
| `R`                                   | Retry duel                 |
| `Tab`                                 | Skip cutscene              |
| Gamepad (`A` / `RT` / `X` / `LT`)     | Walk, draw, and menu focus |

### Frontier (32-player FFA)

| Input                          | Action                          |
| ------------------------------ | ------------------------------- |
| `WASD` / `Shift`               | Move / sprint                   |
| Mouse / touch drag             | Aim and look                    |
| Left click / Right click / `R` | Fire / aim / reload             |
| `Space` / `C` / `Alt` / `G`    | Jump / crouch / roll / dynamite |
| `Q`                            | Call a showdown duel            |

Touch controls appear automatically on phones, tablets, and coarse-pointer viewports.

## Layout

| Path          | What                                                                                |
| ------------- | ----------------------------------------------------------------------------------- |
| `main.ts`     | Entry point: boots host bridge, audio, settings, saloon hub, and PlayCanvas app     |
| `game.ts`     | Top-level `Game` controller wiring `Client` scene, `Input`, `Hud`, and directors    |
| `save.ts`     | Run save (`out-west-3d`) and persistent solo meta-progression (`out-west-meta`)     |
| `settings.ts` | Device settings (`ow.settings.v1`) and synchronized run-flag bindings               |
| `audio/`      | Procedural + streamed Web Audio engine, spatial buses, deck pools, and voice lines  |
| `client/`     | PlayCanvas application, actors, first-person viewmodels, effects, and town scene    |
| `content/`    | Asset manifest, town layouts, collision data, skies, lighting, and equipment specs  |
| `contract/`   | Shared client/server schemas and validation for duels, meta, ranked, and Frontier   |
| `data/`       | Outlaw roster, economy, medals, daily modifiers, dyes, catalog, and achievements    |
| `duel/`       | Solo, daily, and PvP duel director, camera rig, framing, combat, and judging        |
| `engine/`     | Timestamped keyboard, pointer, touch, and gamepad input manager (`input.ts`)        |
| `ffa/`        | 32-player Frontier simulation (`sim/`) and multiplayer client (`client/`)           |
| `meta/`       | Solo progression, licence unlocks, and achievement event tracking                   |
| `net/`        | API client, passkey auth, Turnstile, matchmaking queue, PvP, ranked, and social     |
| `platform/`   | Out West host bridge facade, gamepad polling, haptics, lifecycle, and render tier   |
| `runtime/`    | Shared Frontier world collision, ammo, abilities, showdowns, and Colyseus protocol  |
| `scene/`      | PlayCanvas actor materials, attachments, weapon animations, mounts, and debris      |
| `ui/`         | Saloon hub, Outfitter store, Gazette, wanted posters, HUD, sheets, and toasts       |
| `voice/`      | Opt-in proximity voice chat transport, rank gating, mic picker, and spatial playout |
| `../shared/`  | Unified Expo/web `GameHostBridge` (`host/bridge.ts`) shared across experiments      |

## Persistence & Native Host Bridge

- **Run save (`'out-west-3d'`)**: Current gauntlet progress, Legend state, per-outlaw best times, purse, and input/accessibility flags (`save.ts`).
- **Meta save (`'out-west-meta'`)**: Outlaw medals, 17-outlaw clear bitmask, Legend best, achievements, stats, and account migration markers (`save.ts`).
- **Device settings (`'ow.settings.v1'`)**: Music/SFX/voice volumes, proximity voice chat toggles, vibration, iOS silent-switch audio mode, and graphics tier (`settings.ts`).
- **Host bridge (`../shared/host/bridge.ts`)**: `platform/bridge.ts` wraps `getHostBridge()` (`GameHostBridge`), auto-detecting `window.ReactNativeWebView` for Expo WebView / native shells while routing storage, haptics, auth tokens, share sheets, safe-area insets, and lifecycle pause/resume uniformly across web and app hosts.

## Checks

```bash
./node_modules/.bin/tsrs --noEmit
bun test tests/out-west-platform.test.ts tests/duel-playcanvas/presentation.test.ts
bun run check
```
