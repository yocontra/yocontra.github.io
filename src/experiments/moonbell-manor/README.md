# Moonbell Manor

A 3D haunted-manor hospitality game. You are the caretaker of a Victorian manor whose guests are apparitions: they arrive with supernatural orders, and you fill them before patience — and the manor's Harmony — runs out.

The game ships at [`/experiments/moonbell-manor/`](../../pages/experiments/moonbell-manor/index.astro) as an Astro island (`client:only="react"`), with no backend required, and is structured around a shared Expo-ready host bridge (`../shared/`).

## How it plays

- The campaign spans **Nights** (`SHIFT_CONFIGS` in `config/rules.ts`), each with its own wing layout, guest mix, and clock.
- Guests request **Spirit Offerings**: Soulflame from the hearth, Ecto distilled at the altar, or Séance incense kindled nearby. Multi-step orders chain stations or require the Celestial Shrine blessing.
- Serving matching offerings builds a **streak** and **Moonbell Fever**; dropping Harmony or letting a guest depart resets it. Ectoplasm puddles recharge the dash and pay bonus points.
- Between Nights, the **Manor Ledger** spends Moon Shards on permanent upgrades, equips **Relics**, tracks **Guestbook Bonds**, and records unlocked trophies.
- **Moon Cycles** escalate campaign modifiers, and **Daily Contracts** are seeded deterministically by local calendar date.

## Controls

| Input                     | Action                            |
| ------------------------- | --------------------------------- |
| `WASD` / arrows           | Move                              |
| `Space` / `E`             | Act on the highlighted station    |
| `F`                       | Ring the bell / advance the shift |
| `Shift`                   | Dash                              |
| `Esc` / the `Menu` button | Pause menu                        |

Touch controls appear automatically on phones, tablets, and coarse-pointer viewports.

## Layout

| Path          | What                                                                 |
| ------------- | -------------------------------------------------------------------- |
| `Root.tsx`    | Entry point: initializes host bridge, pointer-lock guard, and fonts  |
| `App.tsx`     | Run orchestration, persistent meta progression, modals, HUD wiring   |
| `Game.tsx`    | 3D canvas shell with WebGL boundary and physics world                |
| `config/`     | Theme, rules, ghost/relic/upgrade catalogs, daily seeding, wing maps |
| `platform/`   | Validated v2 save store, procedural Web Audio SFX/music, haptics     |
| `simulation/` | Pure TypeScript order matching, scoring, and shift state rules       |
| `scene/`      | Split Three.js / R3F environment, geometries, textures, characters   |
| `ui/`         | HUD, touch controls, icons, Victorian chrome, and modals             |

## Persistence

Progress, meta-progression, daily contracts, and audio/haptics/assist preferences are stored via `moonbellSaveStore` under `contra.io/games/moonbell-manor/save:v2`, with automatic one-way migration from legacy `contra.io/experiments/ghostlight-inn/run:v1` saves.

## Expo Integration

All storage, haptics, lifecycle pause/resume, and safe-area insets flow through `../shared/host/bridge.ts` (`GameHostBridge`), auto-detecting `window.ReactNativeWebView` for Expo WebView / DOM Components while keeping `simulation/` free of DOM, React, or Three.js dependencies.

## Checks

```bash
./node_modules/.bin/tsrs -p src/experiments/moonbell-manor
bun test tests/moonbell-manor.test.ts
bun run check
```
