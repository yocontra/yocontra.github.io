# Spectral Sort — Refinement v2 contract (gameplay + 3D + tutorial)

Status: **implemented 2026-12-18** in `src/experiments/spectral-sort/` (sim, levels,
main, render, hud, scene, post). Kept as the authoritative v2 contract; see `README.md`
for the shipped summary and verification commands.
Owner hierarchy (during swarm): Lead (integration) > sim/levels worker, scene-art worker,
hud/tutorial worker.

This file is the single source of truth for interfaces. If code and this doc disagree,
the doc wins until the Lead updates it.

---

## 0. What we are fixing

1. **3D needs lots of refinement.** Look 01 (Séance Table / macro product photography)
   stays, but the current raymarch reads flat: disc-like pastel orbs, clip-art gummy ghost,
   coffee-grinder emitters, murky wood, weak shadows/reflections, fuzzy halos.
2. **Gameplay needs to be better.** Today there is one valid action at every moment
   (tap the only matching color button in a 2D dock). Orbs in the queue are decoration,
   and the 3D emitters are not the controls.
3. **Interactive tutorial.** Level 1 becomes a scripted, hands-on tutorial (replayable from
   pause: HOW TO PLAY) with coach cards, highlighted emitters, ghost-finger hint and real
   gated actions.

---

## 1. Gameplay v2 — "Twin Currents"

### 1.1 Rails / lanes

- **Outer rail** (`LANE_OUTER = 0`): radius `RAIL_R = 1.45`, orb center height `ORB_Y = 0.312`,
  brass torus at `y = 0.20`, r = 0.036. Existing rail.
- **Inner rail** (`LANE_INNER = 1`): radius `INNER_R = 1.03`, orb center height
  `INNER_ORB_Y = 0.240`, brass torus at `y = 0.135`, r = 0.026.
- Both rails are coplanar concentric rings. Both gates (veil) sit at `GATE_A = 0.0872665` rad
  (right side of the table, where the current lead spawns). Orb angle is `GATE_A + d`.
- `d` (also called `leadDist`) is the angular distance from the veil gate, in radians,
  decreasing as the orb approaches. When a lead's `leadDist <= 0`, it reaches the veil.
- Each lane has its own queue and its own lead orb. A level may have 1 lane (outer only)
  or 2 lanes. `sim.laneCount` is 1 or 2.
- Spacing/gaps per lane stay `GAP_NORMAL = 0.17`, `GAP_VEILED = 0.24` (added to `leadDist` when
  advancing to the next lead: `leadDist += gap`). `LEAD_START = 0.24`. `ARC_LEN = 3.316`.

### 1.2 Tap resolution

`sim.tapEmitter(j)` (`j` = 0..4):

1. Ignore if not `STATE_PLAYING`, or `startDelay > 0`, or `j` out of 0..4, or `!emitterActive(j)`.
2. Collect **candidate lanes**: lanes with a lead orb whose code accepts `j`:
   - wildcard (`KIND_WILDCARD`) accepts any active emitter;
   - normal / veiled accepts `hue == j`.
3. If no candidates -> **wrong tap**: `wrongTaps += 1`, `combo = 0`, `wrongFlash = 1.0`,
   `wrongEmitter = j`, `pulse[j] = 0.35`, `shake = max(shake, 0.35)`, `sfx = 5`,
   `sfxHue = 0`, `sfxTier = 0`, `haptic = 6`, `lastResonant = false`. No candle loss.
4. If two candidates -> pick the **more urgent** one (smaller `leadDist`; tie -> outer).
   Set `lastLane = lane`.
5. Veiled + not cracked -> **crack**: mark code `| 64`; `combo += 1`; score `+= round(40 * mult)`;
   `pulse[j] = 0.55`; `flash = max(flash, 0.12)`; `ghostPop = max(ghostPop, 0.25)`;
   `sfx = 3`; `sfxHue = j`; `sfxTier = 0`; `haptic = 4`; `lastResonant = false`.
   (`resFlash` not set for a crack.)
6. Otherwise **absorb**:
   - `resonant = leadRes(lane)` evaluated BEFORE advancing the lane
     (`leadDist <= RES_DIST`, `RES_DIST = 0.115`).
   - `combo += 1`; `mult = comboMult()` (`1 + 0.1 * clamp(combo-1, 0, 40)`).
   - `base = wildcard ? 150 : 100`; `score += round(base * mult * (resonant ? 1.5 : 1.0))`.
   - `absorbed += 1`; `lastResonant = resonant`.
   - Spawn flight from the lane's lead orb position to emitter `j`.
   - `pulse[j] = max(pulse[j], 0.95)`; `charges[j] += 1`.
   - `tier = clamp((combo - 1) / 6, 0, 4)`.
   - `sfx = wildcard ? 2 : 1`; `sfxHue = j`; `sfxTier = tier`.
   - `haptic = combo >= 24 ? 3 : (combo >= 8 ? 2 : 1)`.
   - if `resonant`: `resFlash = 1.0`; `haptic = 11`.
   - `flash = min(flash + 0.085 + 0.02 * tier, 0.7)`; `ghostPop = min(ghostPop + 0.30, 1.0)`.
   - **Manifest**: if `charges[j] >= 5`: `charges[j] = 0`; `score += 250`; `pulse[j] = 1.8`;
     `flash = max(flash, 0.42)`; `ghostPop = 1.0`; `sfx = 4`; `sfxHue = j`; `haptic = 5`.
   - **Ecto burst**: if `combo % 10 == 0` and `sfx` is still `1` or `2`:
     `slowTimer = 1.35`; `burstCount += 1`; `flash = max(flash, 0.30)`; `ghostPop = 1.0`;
     `sfx = 10`; `haptic = 12`.
   - Advance that lane (`head++`; if lane remains, `leadDist += gap` of the new lead).
   - If **every lane is finished** -> `win()`.

### 1.3 Miss / candles / practice

- `candlesMax` (normally 3), `candlesLeft` are global to the level.
- When a lane's `leadDist <= 0` (unless `state != STATE_PLAYING` or `startDelay > 0`):
  - If `sim.practice == true` (tutorial safety net): keep the same orb; reset
    `leadDist = 0.85`; no candle loss, no combo reset, no sfx/haptic; return.
  - Else: `candlesLeft -= 1`; `combo = 0`; `wrongEmitter = -1`; `shake = 1.0`.
    - If `candlesLeft <= 0`: `candlesLeft = 0`; `lose()`; return.
    - Otherwise `sfx = 6`; `haptic = 7`; `flash = 0.0`.
    - **Keep the same lead orb** and reset `leadDist = 0.85` (spirit returns for another
      pass; no win-on-miss bug, no head advance).
- `win()`: `state = STATE_WON`; `stateTimer = 0`; `flash = 0.55`; `ghostPop = 1.0`; `sfx = 7`;
  `haptic = 8`.
- `lose()`: `state = STATE_LOST`; `stateTimer = 0`; `sfx = 8`; `haptic = 9`.
- `starsEarned()`: only when won. `lost = candlesMax - candlesLeft`.
  3 if `lost == 0 && wrongTaps == 0`; 2 if `lost <= 1`; else 1.
- `progress()`: `(sum over lanes of head) / (sum over lanes of total)` (1.0 if total 0).

### 1.4 Decay / timers (per tick)

- `speedNow` ramps `1.0 + 0.25 * (absorbed / max(totalAll, 1))` while playing, `0.55` while
  `slowTimer > 0`, `0` during `startDelay` or when not playing.
- Start delay: `0.85s` (a fixed `startDelay` while state playing; tutorial may override
  speed/practice externally).
- `resFlash`, `shake` decay like existing `flash`/`wrongFlash` (multiplicative ~4.5-5/s,
  clamp to 0 below 0.001).
- `candles` glow arrays: identical behaviour to existing code.
- Flights: identical behaviour to existing code.

### 1.5 Sim API (used by main / render / hud / tests)

Fields kept (same names/semantics as today unless noted):
`levelIndex, time, elapsed, state, stateTimer, startDelay, speed, speedNow, slowTimer,
candlesMax, candlesLeft, candleGlow[3], activeColors, activeMask, combo, maxCombo,
wrongTaps, absorbed, score, charges[5], pulse[5], flash, wrongFlash, wrongEmitter, ghostPop,
crackFlash, burstCount, sfx, sfxHue, sfxTier, haptic`.

New fields: `laneCount: i32`, `practice: bool` (default false), `resFlash: f32`,
`shake: f32`, `lastResonant: bool`, `lastLane: i32`.

Constants exported: `MAX_QUEUE = 128`, `MAX_FLIGHTS = 6`, `MAX_ORBS = 32`,
`LANE_OUTER = 0`, `LANE_INNER = 1`, `ARC_LEN`, `LEAD_START`, `GAP_NORMAL`, `GAP_VEILED`,
`GATE_A`, `RAIL_R`, `INNER_R`, `ORB_Y`, `INNER_ORB_Y`, `RES_DIST`,
`KIND_NORMAL = 0`, `KIND_VEILED = 1`, `KIND_WILDCARD = 2`,
`STATE_PLAYING = 0`, `STATE_WON = 1`, `STATE_LOST = 2`.
Existing helpers `emitterX(j)`, `emitterZ(j)` unchanged.

Methods:

- `loadLevel(index: i32)`: loads `LEVEL_QUEUES_A[index]` into outer lane and
  `LEVEL_QUEUES_B[index]` into inner lane (empty string -> laneCount = 1; `practice = false`
  reset here; main sets `practice = true` after load for tutorial).
- `levelName(): string`
- `laneTotal(lane: i32): i32`, `laneHead(lane: i32): i32`, `laneLeadDist(lane: i32): f32`,
  `laneActive(lane: i32): bool` (lane < laneCount && head < total)
- `leadCode(lane: i32): i32` (-1 if none), `leadHue(lane: i32): i32` (-1 none; for
  wildcard returns `code & 7` as today), `leadKind(lane: i32): i32` (-1 none; else 0/1/2),
  `leadCracked(lane: i32): bool`, `leadRes(lane: i32): bool` (`laneActive && leadDist <= RES_DIST`)
- `emitterActive(j: i32): bool`, `comboMult(): f32`, `progress(): f32`, `starsEarned(): i32`
- `tapEmitter(j: i32): void`, `tick(dt: f32): void`
- `writeOrbs(pos: StaticArray<f32>, meta: StaticArray<f32>): i32` — see §2.
- `remainingKind(kind: i32): i32` — count of unabsorbed orbs in all lanes whose kind matches
  (0 = normal, 1 = veiled, 2 = wildcard). Tutorial skip guard uses this.
- Convenience aliases for lane 0 are NOT required; main will be rewritten.

### 1.6 Level data + generator (`tools/gen-levels.ts` -> `game/levels.as`)

Exports from `levels.as`:

```
LEVEL_COUNT (25), LEVEL_NAMES[25], LEVEL_QUEUES_A[25], LEVEL_QUEUES_B[25],
LEVEL_SPEEDS[25], LEVEL_COLORS[25], LEVEL_CANDLES[25]
```
Queue encoding unchanged: chars `'0'..'4'` = normal hue; `'A'..'E'` = veiled hue 0..4;
`'*'` = wildcard. `LEVEL_QUEUES_B[i] == ""` means single-lane level.

Curve (Chapter I, 25 levels; names may be refined in generator, keep flavor):

- L1 "First Light": **tutorial script** (see §4), single lane, 3 colors, slow (~0.070).
  Shipped queue (retuned after playtest so each lesson's orb leads immediately):
  `0 1 2 C * B * 1 0 2 1 0` — 12 orbs: amber → teal → violet (resonance; veiled C doubles
  as retry) → veiled hue 2 ('C') → wildcard → veiled hue 1 ('B') → wildcard → 5 normals.
  (Original draft was `0 1 2 2 2 C B * * 1 0 2 1 0 2`, 14 orbs.)
- L2-3: single lane, 3 colors, normal + a few veiled, building speed.
- L4-5: single lane, 4 colors introduced, veiled focus.
- L6 "Twin Currents": **first dual-lane level**, 3 colors, slower, short (~10 + 10).
- L7: dual lane + veiled.
- L8 "Wild Card": introduces wildcard orbs (dual lane, 3 colors).
- L9-12: dual lane, 4 colors, veiled + wildcard mixes, speed ramping.
- L13+: 5 colors introduced; L14-24 dual lane ramping length/speed and special density.
- L25 "The Medium": finale, dual lane, 5 colors, long, fast, all mechanics.

Generator must include a solver/validator (Node/TS) that simulates the sim rules:

- Greedy/scheduler policy with human constraints: reaction latency >= 0.16s, max tap cadence
  > = 0.21s (≈4.8 taps/s), always pick a valid candidate among the two leads (prefer the
  one with smaller margin-to-veil). Verify every level can be cleared with 0 candles lost
  and a minimum margin (time before a lost candle) >= 0.35s. Also report a difficulty score
  (peak taps/s needed, taps, max simultaneous lanes, speed) and print the summary.
- The generated `levels.as` must remain deterministic (fixed seed) and compile as plain data.
- Do not hand-edit `game/levels.as`.

---

## 2. Rendering contract — UBO v2 (1200 bytes)

`render.as` packs this; **both** `scene.wgsl` and `post.wgsl` declare:

```wgsl
const MAX_ORBS: i32 = 32;
struct OrbU { pos: vec4<f32>, info: vec4<f32> };
struct Frame {
    h0: vec4<f32>, h1: vec4<f32>, h2: vec4<f32>, h3: vec4<f32>, h4: vec4<f32>,
    h5: vec4<f32>, h6: vec4<f32>, h7: vec4<f32>, h8: vec4<f32>, h9: vec4<f32>,
    h10: vec4<f32>,
    orbs: array<OrbU, 32>,
};
```
Byte offsets (`vec4` = 16 bytes; orbs start at 176; each orb 32 bytes; total 1200):

| offset     | fields                                                                                                                                    |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 0          | h0: time, aspect, renderW, renderH                                                                                                        |
| 16         | h1: comboNorm (0..1), danger (0..1), mood, flash (0..1)                                                                                   |
| 32         | h2: charge 0..3 (0..1)                                                                                                                    |
| 48         | h3: charge4, activeMask, leadHueOuter (-2 none / -1 wildcard / 0..4), progress (0..1)                                                     |
| 64         | h4: pulse 0..3                                                                                                                            |
| 80         | h5: pulse4, focusEmitter (-1 none else 0..4), ghostPop (0..1), orbCount                                                                   |
| 96         | h6: candleLit 0..2, wrongFlash (0..1)                                                                                                     |
| 112        | h7: leadKindOuter (-1 none / 0 normal / 1 veiled / 2 cracked / 3 wildcard), leadResOuter (0/1), innerLaneActive (0/1), leadResInner (0/1) |
| 128        | h8: leadHueInner (-2 none / -1 wildcard / 0..4), leadKindInner (-1/0/1/2/3), winGlow (0..1), 0                                            |
| 144        | h9: pointerX (-1..1), pointerY (-1..1), shake (0..1), zoom (0..1)                                                                         |
| 160        | h10: resFlash (0..1), burst (0/1 slow-mo active), 0, 0                                                                                    |
| 176 + i*32 | orb i: pos.xyz + radius, info = hue(0..4), flash(0..1), renderKind + lane*8, leadFlag                                                     |

- `renderKind`: 0 normal, 1 veiled, 2 cracked, 3 wildcard, 4 projectile. `lane` = 0 outer,
  1 inner. Projectiles use `renderKind = 4`, lane 0.
- `leadFlag` (info.w): 0 = not lead, **1 = outer lead**, **2 = inner lead**.
- `leadHueOuter` / `leadHueInner`: `-2` when no lead, `-1` when the lead is wildcard,
  else 0..4 (matches the old convention so `h3.z >= -0.5` style checks port directly).
- `leadKind*`: as defined above (veiled cracked -> 2).
- `focusEmitter`: first active emitter matching a non-wildcard lead hue (outer preferred),
  else -1.
- `winGlow`: 0..1 (e.g. `min(stateTimer / 0.5, 1)` when won, else 0).
- `burst`: 1.0 while `slowTimer > 0` (slow-mo active).
- `mood`: existing formula (`0.32 + 0.52*progress + 0.30*ghostPop`, clamp, won -> 1,
  lost -> 0.18).
- `danger`: existing formula `(candlesMax - candlesLeft) / max(candlesMax,1)`.

### Camera / projection contract

`scene.wgsl` and `render.as::project()` MUST share the same camera rig:

```
land = smoothstep(0.95, 1.35, aspect)
baseRo    = mix(vec3(0.0, 5.30, 4.00), vec3(0.0, 1.80, 4.25), land)
baseTa    = mix(vec3(0.0, 0.18, 0.42), vec3(0.0, 0.32, 0.30), land)
focal     = mix(1.36, 2.75, land)

// UBO v2 camera modifiers (h9 = pointerX, pointerY, shake, zoom)
par          = vec3(h9.x * 0.22, h9.y * 0.10, 0.0)
ro_par       = baseRo + par
ta_par       = baseTa + par * 0.55
shv          = vec3(sin(time * 73.0), cos(time * 91.0), 0.0) * (0.045 * h9.z)
ro           = ro_par + shv
ta           = ta_par + shv
ro           = ro + (ta - ro) * (0.22 * h9.w)     // zoom dollies toward target
```

- In `render.as::project(wx, wy, wz, aspect)`, use the Lead-supplied camera state fields
  (`camTime`, `camPx`, `camPy`, `camShake`, `camZoom`) which fed the last `pack()`; it
  replicates the same math. The Lead owns `render.as`.
- The scene artist MAY keep the base camera values above unchanged. If they propose new
  base `ro/ta/focal` values, they must report the exact final values and formulas so the
  Lead can port them to `render.as`.

---

## 3. 3D refinement brief (scene-art worker owns `game/scene.wgsl`, `game/post.wgsl`)

Identity: **Look 01 — Séance Table / macro product photography**. Warm studio key, candles,
mahogany, brass, glass bell jar over a patio of ghost light, deep espresso bokeh backdrop,
bone/gold UI. Photoreal + stylized ghostly. Do not switch to Look 02–04.

Current weaknesses to fix (all visible in `game-renders/02-play-start.jpg`):

1. **Orbs read as flat 2D pastel discs.** Make them glassy spirit pearls: inner nebula /
   animated swirl, luminous core, Fresnel rim, crisp specular glint, colored light spill on
   brass/table, soft halo; lead orbs get a gold aura (use `leadFlag` 1/2). Veiled = smoky
   obsidian shell with glowing seams (using `renderKind` 1); cracked = seams flaring (2);
   wildcard = prismatic opal/gold pearl (3); projectile = streaking spirit (4).
2. **Ghost is a gummy worm.** Sculpt a refined apparition: fuller head, expressive readable
   eyes/brows/mouth, tapered wispy tail, delicate arms, translucent ectoplasm with internal
   depth, subsurface glow, rim light, animated wisps; reacts to `ghostPop`, `mood`, `flash`.
3. **Emitters look like coffee grinders.** Refine to brass-and-glass reliquary vessels
   (tiered base, slender stem, engraved collar, glass cup/crystal core, fine halo ring),
   with readable color identity, charge fill glow (`charge 0..1`), pulse flashes, focus aura,
   dormant/dim inactive state. Keep positions at `emitterPos(j)` = radius 1.80, angles
   `2.617994 - j*0.523599`, height reference head at y≈0.235.
4. **Add the inner rail** (R = 1.03, y ≈ 0.135) with matching craftsmanship; keep outer rail
   (R = 1.45, y = 0.20). Rails should look like turned brass with specular highlights, fine
   filigree/spokes, and a subtle "veil gate" accent at `GATE_A` on the right of each rail
   (where spirits enter), glowing warm/violet. Orb heights: outer `ORB_Y = 0.312`, inner
   `INNER_ORB_Y = 0.240` (do not move orb positions; sim/UBO provides them).
5. **Wood table**: readable mahogany grain + satin specular sheen + real reflections of
   candle flames, vessels, ghost and orbs; inlaid brass séance circle rings under the plinth;
   polished bevel at the table edge if visible. Contact shadows/AO under objects.
6. **Candles**: creamy wax with subsurface warmth near the flame, wax drips, melted pool,
   refined teardrop flame with soft flicker + warm halo + light on nearby wood/brass,
   brass drip dish.
7. **Bell jar**: thicker glass with refraction, Fresnel reflections, key-light glint streaks,
   condensation fades, brass knob/base ring, contact shadow.
8. **Backdrop**: deep espresso drawing-room bokeh with layered colored/isometric practical
   lights, subtle window/curtain light shafts, drifting dust motes catching light. No noisy
   grid; keep it moody and photographic.
9. **Lighting & shading**: stronger key rim, colored local lights from orbs/emitters on
   nearby surfaces, soft shadows (key + practicals where affordable), AO, Fresnel,
   GGX highlights; keep exposure controlled (no clipped whites, no muddy blacks).
10. **Post (`post.wgsl`)**: cinematic DOF focused on the ghost/rail plane with creamy
    near/far bokeh, thresholded bloom that doesn't wash the image, subtle CA, ACES /
    filmic warm grade, split-tone, fine grain + dither, vignette tightened as candles are
    lost (`danger`), flash wash on absorb, red shift on `wrongFlash`, slight golden burst on
    `resFlash` (h10.x), subtle zoom/shake impact (camera handles), win glow.
11. **Performance**: target the existing adaptive-scaled 3D pass (budget 0.26–1.15 MP,
    quality 0.55–1.0). Keep primary march <= 96 steps, shadow <= 16, AO <= 4, reflection
    marches cheap/simplified; avoid nested heavy raymarches (e.g. no full refraction marcher
    per glass hit). Watch compile time; the shader must build with `rive game --verify`
    (0 errors, 0 warnings). Prefer quality on hero elements (ghost, orbs, emitters) and
    keep backdrop cheap.
12. **Responsive**: landscape (aspect > 1.35) low hero macro angle; portrait (aspect < 0.95)
    higher/wider framing so both rails + all 5 emitters + 3 candles stay in frame. Keep
    camera rig formula from §2.

---

## 4. Interactive tutorial (Lead flow + HUD worker visuals)

### 4.1 Save format v2

`SS2:<maxLevel>:<muted 0/1>:<tutorialDone 0/1>:<25 star digits>:<25 comma bests>`

- Parse `SS1:` (old) too: same fields without the tutorialDone digit; old saves imply
  `tutorialDone = true` (they're past onboarding; replay is in pause).
- Fresh/boot empty: `maxLevel=1`, `muted=0`, `tutorialDone=false`, stars 0, bests 0.
- `localStorage` key stays `spectral-sort-save-v1` (host passes strings through).

### 4.2 Tutorial flow (runs on Level 1 "First Light")

Entered when: primary title button starts level 1 and `!tutorialDone`; OR pause -> HOW TO
PLAY (replay mode; finishing returns to level select).

Mechanhes: main owns a tutorial state machine watching sim events. `sim.practice = true`
during tutorial. While a coach card is up, sim is not ticked (paused); while an action step
is active, sim ticks and HUD highlights the target(s) and shows a ghost-finger hint.

Steps (`TUT_*` ids; pips 1..8):
0. **WELCOME** (card, button `BEGIN`): "THE SÉANCE BEGINS" — "Spirits circle the table,
drawn toward the veil. Send each one home before it reaches the other side."

1. **TAP** (action): advance on first absorb. Card: "MATCH THE SPIRIT" — "Tap the vessel
   that glows the same color as the lead spirit — before it reaches the veil." Pointer on
   the matching emitter if there is exactly one candidate and it isn't wildcard; targets =
   all matching emitters. Intercept wrong taps: soft thud, shake hint, no sim penalty,
   stay on step.
2. **COMBO** (action): advance when combo reaches 2 after this step starts (i.e., next
   absorb). Card: "KEEP THE RHYTHM" — "Chain matches to build your combo. Ten in a row
   summons an Ecto Burst that slows the spirits."
3. **CANDLES** (card, button `GOT IT`): "THREE CANDLES" — "If a spirit reaches the veil,
   a candle goes out. Lose all three and the séance ends."
4. **RESONANCE** (action): advance on any absorb with `sim.lastResonant == true`. Card:
   "RESONANT RELEASE" — "Wait until the spirit near the veil burns gold, then absorb it for
   a 50% bonus — but don't let it cross." (In practice mode a missed spirit simply returns;
   if the player absorbs early, the next lead is another chance.)
5. **VEIL** (action): advance on any veiled orb absorbed (crack + release). Card: "VEILED
   SPIRITS" — "Some spirits wear a veil. Tap twice: crack the shell, then release the
   spirit." (If no veiled orb remains in the queue — skip guard `sim.remainingKind(1) == 0`
   — auto-advance to next step.)
6. **MANIFEST** (card, button `GOT IT`): "MANIFEST" — "Each vessel holds five spirits.
   Fill one to manifest a bonus and a burst of light."
7. **WILDCARD** (action): advance on any wildcard absorbed. Card: "WILDCARD" — "A wildcard
   spirit accepts any vessel. Send it wherever you like." Targets = all active emitters;
   no pointer.
8. **DONE** (card, button `FINISH`): "THE SÉANCE IS YOURS" — "Fill vessels, chain combos,
   and chase Resonance for three stars." On finish: `tutorialDone = true`, save, dismiss
   tutorial, `sim.practice = false`.
   - First-run: level 1 continues in normal play with whatever orbs remain until the win
     result -> next level 2.
   - Replay: go to `SCREEN_LEVELS` (or title if no progress).

Wrong-tap interception: on action steps, before calling `sim.tapEmitter(j)`, main checks
the candidate rule (any lead accepts j). If the tap isn't valid for current leads, do NOT
call sim; instead trigger a HUD hint (target ring pulse/shake on tapped emitter, brief
"TAP THE MATCHING COLOR" coach microcopy if supported) + `ui_click` soft / haptic code 10.
Valid taps always go to sim.

Tutorial skip: a small `SKIP` text button on every card/action step, hit rect exposed by
HUD (`tutSkipRect`). On skip: mark tutorialDone, save, and — first-run — continue current
level 1 normally (practice off, card off, sim resumes); replay -> level select.

### 4.3 HUD API (hud/tutorial worker owns `game/hud.as`; Lead wires `main.as`)

The HUD must export and main will call:

```ts
export class LeadInfo {
    on: bool = false;
    x: f64 = 0.0;      // design-space position of the lead orb
    y: f64 = 0.0;
    kind: i32 = -1;    // -1 none, 0 normal, 1 veiled, 2 cracked, 3 wildcard
    hue: i32 = -1;     // 0..4 (wildcard: arbitrary/0)
    lane: i32 = 0;     // 0 outer, 1 inner
    res: bool = false; // in resonance zone
}
export class TutInfo {
    on: bool = false;
    step: i32 = 0;     // 0..8 for pips/labels
    title: string = "";
    body: string = "";
    targets: i32 = 0;  // bitmask of emitters to highlight (0..31)
    pointer: i32 = -1; // emitter index for ghost-finger hint, -1 none
    button: string = ""; // "" = action step (no primary button); else card button text
    hint: i32 = 0;     // 1 = wrong-tap hint pulse (decays via hintT), 2 = success
    hintT: f64 = 0.0;  // main decays to 0; HUD animates hint intensity
    pointerTappable: bool = false; // button rect active when button != ""
}
export class PlayView {
    scoreShown: f64 = 0.0;
    startBanner: f64 = 0.0;
    burstT: f64 = 0.0;
    comboPop: f64 = 0.0;
    bestScore: i32 = 0;
    combo: i32 = 0;
    lead0: LeadInfo = new LeadInfo();
    lead1: LeadInfo = new LeadInfo();
    tut: TutInfo = new TutInfo();
}

// Called by main every frame before input/draw (design-space projected positions
// of the 5 3D emitter vessel heads).
setEmitters(xs: StaticArray<f64>, ys: StaticArray<f64>): void
// Hit-test in design space: nearest emitter within hit radius (non-overlapping,
// generous touch target ~min(0.46 * nearest-neighbour distance, 118 design units,
// at least 78)). Returns -1 if none.
emitterAt(): i32

// New play draw. Replaces the old 14-arg drawPlay.
drawPlay(renderer: Renderer, sim: Sim, time: f64, view: PlayView): void

// Tutorial hit rects (design space, valid when view.tut.on):
tutBtnRect: Rect    // primary button on cards
tutSkipRect: Rect   // SKIP link/button
// Pause rects: pauseA resume, pauseB restart, pauseC HOW TO PLAY, pauseD CHAPTERS,
// pauseE SOUND ON/OFF. (5 buttons; reflow card for landscape/portrait/compact.)
```

- `emitterCX[j]`, `emitterCY[j]` arrays are driven by `setEmitters`; `layout()` sets sane
  defaults until main provides projections.
- Play HUD redesign: **remove the bottom dock**; draw integrated emitter controls around
  the projected 3D vessels: color halo, ring, gold target ring when matching any lead,
  keycap number hint (1–5), 5 charge beads as an arc/fill, absorb pulse scale, wrong shake.
  Inactive emitters show a dim ring.
- Lead rings: one per active lead (outer + inner), styled for lane (subtle lane tick),
  veiled double ring (and cracked style), wildcard gold, **resonance** = gold-hot ring
  tightening/pulsing + small "RESONANT" micro-tag near the lead when `res` is true; also
  ring radius can gently contract with approach to veil (optional, main only passes no
  distance — skip if not provided).
- Tutorial overlay: cinematic glass/dark panel (Cinzel title + Inter body), pips, primary
  button or action hint, SKIP, target-emitter emphasis (bright pulsing double ring + soft
  spotlight behind), animated ghost-finger pointer (tap ripple) at the pointer emitter,
  wrong-tap hint feedback. Card must not cover the lead orb or the emitter arc in
  landscape, portrait, or compact. Keep within safe areas.
- Pause: 5 buttons per above ("RESUME", "RESTART LEVEL", "HOW TO PLAY", "CHAPTERS",
  "SOUND ON/OFF"); portrait/compact cards must fit.
- Keep existing title/levels/result visuals (minor consistency polish allowed).
- Only `game/hud.as` is delivered.

### 4.4 Lead (`main.as`, `render.as`, `web/Game.tsx`) responsibilities

- UBO v2 packing + camera state; emitter projections each frame via `gfx.project`; pass
  design coords to `hud.setEmitters`.
- Lead projections for both lanes (`project(outer lead)` / `project(inner lead)`), filled
  into `PlayView.lead0/lead1`.
- Direct emitter taps: `hud.emitterAt()` for pointer; keys 1–5 unchanged.
- Tutorial state machine + save v2 + pause How to Play + replay mode.
- Floating texts (`+score`, `RESONANT`, `MANIFEST`, `ECTO BURST`, `MISS`) positioned near
  the absorbed lead's projected point; resonator gets gold style.
- Adaptive quality, ambient audio, haptics, sfx unchanged except where v2 events need it.

---

## 5. Verification gates for workers

- `cd <your-copy> && rive game --verify` -> 0 errors, 0 warnings.
- Sim: `rive game --test` -> all tests pass.
- Screenshots at 1920x1080 AND 390x844 (portrait; use `--viewport=390x844`) plus
  `844x390` compact if relevant; inspect with the Read tool (you can see images).
- `--commands` stream is the fast iteration loop:
  `printf 'advance 30\nscreenshot a.png\nviewport 390x844\nscreenshot b.png\nquit\n' | rive game --commands`
  (see `rive docs workflow`).
- Do not run `rive game --publish` (Lead handles publishes; free-plan quota).
- Do not edit files outside your ownership. In your copy, temporary local edits to other
  files are allowed to compile/test, but only your owned files will be pulled by the Lead.
- Keep code style consistent with the project (no console logs where lint forbids them;
  AnimaScript caveats: explicit numeric casts, StaticArray for fixed arrays).
