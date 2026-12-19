// Unit tests for the Spectral Sort twin-currents simulation (edit-time only).

import { Tests } from "rive/test";
import {
    Sim,
    STATE_PLAYING,
    STATE_WON,
    STATE_LOST,
    KIND_NORMAL,
    KIND_VEILED,
    KIND_WILDCARD,
    LANE_OUTER,
    LANE_INNER,
    LEAD_START,
    GAP_NORMAL,
    GAP_VEILED,
    GATE_A,
    RAIL_R,
    INNER_R,
    ORB_Y,
    INNER_ORB_Y,
    RES_DIST,
    ARC_LEN,
    MAX_LEAD,
    MAX_ORBS,
    MAX_FLIGHTS,
    emitterX,
    emitterZ,
} from "./sim";
import {
    LEVEL_COUNT,
    LEVEL_NAMES,
    LEVEL_QUEUES_A,
    LEVEL_QUEUES_B,
    LEVEL_SPEEDS,
    LEVEL_COLORS,
    LEVEL_CANDLES,
} from "./levels";

function near(a: f64, b: f64): bool {
    let d = a - b;
    if (d < 0.0) { d = -d; }
    return d < 0.001;
}

function tickFor(sim: Sim, seconds: f32): void {
    let steps = <i32>Math.ceil(<f64>(seconds * 60.0));
    for (let i = 0; i < steps; i++) {
        sim.tick(1.0 / 60.0);
    }
}

// Build a synthetic level state on top of loadLevel(0) with explicit lane queues.
function setup(sim: Sim, codesA: StaticArray<i32>, na: i32, codesB: StaticArray<i32>, nb: i32): void {
    sim.loadLevel(0);
    sim.total[0] = na;
    sim.total[1] = nb;
    for (let i = 0; i < na; i++) { sim.queueA[i] = codesA[i]; }
    for (let i = 0; i < nb; i++) { sim.queueB[i] = codesB[i]; }
    sim.laneCount = nb > 0 ? 2 : 1;
    sim.head[0] = 0;
    sim.head[1] = 0;
    sim.leadDist[0] = LEAD_START;
    sim.leadDist[1] = LEAD_START;
    sim.speed = 0.0;
    sim.speedNow = 0.0;
    sim.startDelay = 0.0;
    sim.activeMask = 31;
    sim.activeColors = 5;
    sim.candlesMax = 3;
    sim.candlesLeft = 3;
    sim.practice = false;
    sim.state = STATE_PLAYING;
    sim.stateTimer = 0.0;
}

function setupSingle(sim: Sim, codes: StaticArray<i32>, n: i32): void {
    setup(sim, codes, n, codes, 0);
}

function fillCodes(arr: StaticArray<i32>, n: i32, value: i32): void {
    for (let i = 0; i < n; i++) { arr[i] = value; }
}

export class SimTests extends Tests {
    override run(): void {
        group("level data", () => {
            test("level 1 loads tutorial defaults", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                expect.that(sim.levelName() == LEVEL_NAMES[0]).is(true);
                expect.that(sim.levelName()).is("First Light");
                expect.that(sim.laneCount).is(1);
                expect.that(sim.laneTotal(LANE_OUTER)).is(12);
                expect.that(sim.laneTotal(LANE_INNER)).is(0);
                expect.that(sim.activeColors).is(3);
                expect.that(sim.activeMask).is(7);
                expect.that(sim.candlesMax).is(3);
                expect.that(sim.candlesLeft).is(3);
                expect.that(sim.score).is(0);
                expect.that(sim.combo).is(0);
                expect.that(sim.absorbed).is(0);
                expect.that(sim.wrongTaps).is(0);
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.practice).is(false);
                expect.that(sim.startDelay > 0.8).is(true);
                expect.that(near(<f64>sim.speed, <f64>LEVEL_SPEEDS[0])).is(true);
                expect.that(sim.resFlash).is(0.0);
                expect.that(sim.shake).is(0.0);
                expect.that(sim.lastResonant).is(false);
                expect.that(sim.lastLane).is(LANE_OUTER);
                expect.that(sim.laneLeadDist(0) == LEAD_START).is(true);
                expect.that(sim.leadKind(0)).is(KIND_NORMAL);
                expect.that(sim.leadHue(0)).is(0);
                expect.that(sim.laneActive(0)).is(true);
                expect.that(sim.laneActive(1)).is(false);
                expect.that(sim.laneActive(2)).is(false);
                expect.that(sim.leadCode(1)).is(-1);
                expect.that(sim.leadHue(1)).is(-1);
                expect.that(sim.leadKind(1)).is(-1);
                expect.that(sim.leadCracked(1)).is(false);
            });

            test("level 1 queue has required tutorial kinds", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                expect.that(sim.remainingKind(KIND_NORMAL)).is(8);
                expect.that(sim.remainingKind(KIND_VEILED)).is(2);
                expect.that(sim.remainingKind(KIND_WILDCARD)).is(2);
                expect.that(sim.queueA[0]).is(0);
                expect.that(sim.queueA[1]).is(1);
                expect.that(sim.queueA[2]).is(2);
                expect.that(sim.queueA[3] == (2 | (KIND_VEILED << 3))).is(true);
                expect.that(sim.queueA[4] == (KIND_WILDCARD << 3)).is(true);
                expect.that(sim.queueA[5] == (1 | (KIND_VEILED << 3))).is(true);
                expect.that(sim.queueA[6] == (KIND_WILDCARD << 3)).is(true);
            });

            test("level 6 is dual lane (Twin Currents)", (expect) => {
                let sim = new Sim();
                sim.loadLevel(5);
                expect.that(sim.levelName()).is("Twin Currents");
                expect.that(sim.laneCount).is(2);
                expect.that(sim.laneTotal(LANE_OUTER)).is(10);
                expect.that(sim.laneTotal(LANE_INNER)).is(10);
                expect.that(sim.laneActive(0)).is(true);
                expect.that(sim.laneActive(1)).is(true);
                expect.that(sim.laneLeadDist(0) == LEAD_START).is(true);
                expect.that(sim.laneLeadDist(1) == LEAD_START).is(true);
                expect.that(sim.activeColors).is(3);
                expect.that(sim.activeMask).is(7);
            });

            test("level 8 introduces wildcards on two lanes", (expect) => {
                let sim = new Sim();
                sim.loadLevel(7);
                expect.that(sim.levelName()).is("Wild Card");
                expect.that(sim.laneCount).is(2);
                expect.that(sim.remainingKind(KIND_WILDCARD) > 0).is(true);
                expect.that(sim.activeColors).is(3);
            });

            test("levels 13+ use five colors and two lanes", (expect) => {
                let sim = new Sim();
                let ok = true;
                for (let idx = 12; idx < LEVEL_COUNT; idx++) {
                    sim.loadLevel(idx);
                    if (sim.activeColors != 5) { ok = false; }
                    if (sim.activeMask != 31) { ok = false; }
                    if (sim.laneCount != 2) { ok = false; }
                    if (sim.laneTotal(0) <= 0) { ok = false; }
                    if (sim.laneTotal(1) <= 0) { ok = false; }
                }
                expect.that(ok).is(true);
                expect.that(LEVEL_COUNT).is(25);
            });

            test("level 25 finale is dual lane with all mechanics", (expect) => {
                let sim = new Sim();
                sim.loadLevel(24);
                expect.that(sim.levelName()).is("The Medium");
                expect.that(sim.laneCount).is(2);
                expect.that(sim.activeColors).is(5);
                expect.that(sim.remainingKind(KIND_NORMAL) > 0).is(true);
                expect.that(sim.remainingKind(KIND_VEILED) > 0).is(true);
                expect.that(sim.remainingKind(KIND_WILDCARD) > 0).is(true);
                expect.that(sim.laneTotal(0) + sim.laneTotal(1) >= 50).is(true);
            });

            test("all 25 levels load consistently", (expect) => {
                let sim = new Sim();
                let ok = true;
                for (let idx = 0; idx < LEVEL_COUNT; idx++) {
                    sim.loadLevel(idx);
                    if (sim.levelIndex != idx) { ok = false; }
                    if (sim.state != STATE_PLAYING) { ok = false; }
                    if (sim.laneCount < 1 || sim.laneCount > 2) { ok = false; }
                    if (sim.laneTotal(0) <= 0) { ok = false; }
                    let dual = sim.laneTotal(1) > 0;
                    if (dual && sim.laneCount != 2) { ok = false; }
                    if (!dual && sim.laneCount != 1) { ok = false; }
                    if (near(<f64>sim.speed, <f64>LEVEL_SPEEDS[idx]) == false) { ok = false; }
                    if (sim.activeColors != LEVEL_COLORS[idx]) { ok = false; }
                    if (sim.candlesMax != LEVEL_CANDLES[idx]) { ok = false; }
                    if (sim.candlesLeft != sim.candlesMax) { ok = false; }
                    if (sim.activeMask != (1 << sim.activeColors) - 1) { ok = false; }
                    if (sim.laneActive(0) == false) { ok = false; }
                    if (LEVEL_QUEUES_A[idx].length < 10) { ok = false; }
                    if ((sim.laneCount == 1) && (LEVEL_QUEUES_B[idx].length != 0)) { ok = false; }
                }
                expect.that(ok).is(true);
            });

            test("level 1 tutorial queue clears to win", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                sim.startDelay = 0.0;
                for (let step = 0; step < 64; step++) {
                    if (sim.state != STATE_PLAYING) { break; }
                    let kind = sim.leadKind(0);
                    let hue = sim.leadHue(0);
                    let j = kind == KIND_WILDCARD ? 0 : hue;
                    sim.tapEmitter(j);
                }
                expect.that(sim.state).is(STATE_WON);
                expect.that(sim.absorbed).is(12);
                expect.that(sim.progress() == 1.0).is(true);
                expect.that(sim.starsEarned()).is(3);
                expect.that(sim.remainingKind(KIND_NORMAL)).is(0);
                expect.that(sim.remainingKind(KIND_VEILED)).is(0);
                expect.that(sim.remainingKind(KIND_WILDCARD)).is(0);
            });

            test("level 6 dual-lane queue clears to win", (expect) => {
                let sim = new Sim();
                sim.loadLevel(5);
                sim.startDelay = 0.0;
                for (let step = 0; step < 64; step++) {
                    if (sim.state != STATE_PLAYING) { break; }
                    let lane = sim.laneActive(0) ? LANE_OUTER : LANE_INNER;
                    sim.tapEmitter(sim.leadHue(lane));
                }
                expect.that(sim.state).is(STATE_WON);
                expect.that(sim.absorbed).is(20);
                expect.that(sim.progress() == 1.0).is(true);
            });
        });

        group("queries and multipliers", () => {
            test("emitterActive respects active mask", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                expect.that(sim.emitterActive(0)).is(true);
                expect.that(sim.emitterActive(1)).is(true);
                expect.that(sim.emitterActive(2)).is(true);
                expect.that(sim.emitterActive(3)).is(false);
                expect.that(sim.emitterActive(4)).is(false);
                expect.that(sim.emitterActive(-1)).is(false);
                expect.that(sim.emitterActive(5)).is(false);
                sim.activeMask = 31;
                expect.that(sim.emitterActive(4)).is(true);
            });

            test("comboMult ramps and clamps", (expect) => {
                let sim = new Sim();
                sim.combo = 0;
                expect.that(sim.comboMult()).is(1.0);
                sim.combo = 1;
                expect.that(sim.comboMult()).is(1.0);
                sim.combo = 2;
                expect.that(near(<f64>sim.comboMult(), 1.1)).is(true);
                sim.combo = 11;
                expect.that(near(<f64>sim.comboMult(), 2.0)).is(true);
                sim.combo = 41;
                expect.that(near(<f64>sim.comboMult(), 5.0)).is(true);
                sim.combo = 99;
                expect.that(near(<f64>sim.comboMult(), 5.0)).is(true);
            });

            test("progress sums both lanes", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(8);
                fillCodes(codes, 8, 0);
                setup(sim, codes, 4, codes, 2);
                expect.that(sim.progress() == 0.0).is(true);
                sim.head[0] = 2;
                sim.head[1] = 1;
                expect.that(near(<f64>sim.progress(), 3.0 / 6.0)).is(true);
                sim.total[0] = 0;
                sim.total[1] = 0;
                sim.head[0] = 0;
                sim.head[1] = 0;
                expect.that(sim.progress()).is(1.0);
            });

            test("lead accessors and resonance threshold", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 1 | (KIND_VEILED << 3);
                codes[1] = 0;
                setupSingle(sim, codes, 1);
                expect.that(sim.leadKind(0)).is(KIND_VEILED);
                expect.that(sim.leadHue(0)).is(1);
                expect.that(sim.leadCracked(0)).is(false);
                sim.leadDist[0] = RES_DIST + 0.01;
                expect.that(sim.leadRes(0)).is(false);
                sim.leadDist[0] = RES_DIST;
                expect.that(sim.leadRes(0)).is(true);
                sim.queueA[0] = sim.queueA[0] | 64;
                expect.that(sim.leadCracked(0)).is(true);
                expect.that(sim.leadKind(0)).is(KIND_VEILED);
                sim.leadDist[0] = 0.0;
                expect.that(sim.leadRes(0)).is(true);
                // Out-of-range / inactive lanes.
                expect.that(sim.leadRes(1)).is(false);
                expect.that(sim.leadCode(3)).is(-1);
                sim.head[0] = 1;
                expect.that(sim.laneActive(0)).is(false);
                expect.that(sim.leadCode(0)).is(-1);
                expect.that(sim.leadRes(0)).is(false);
            });

            test("starsEarned rules", (expect) => {
                let sim = new Sim();
                sim.state = STATE_PLAYING;
                sim.candlesMax = 3;
                sim.candlesLeft = 3;
                sim.wrongTaps = 0;
                expect.that(sim.starsEarned()).is(0);
                sim.state = STATE_WON;
                expect.that(sim.starsEarned()).is(3);
                sim.wrongTaps = 1;
                expect.that(sim.starsEarned()).is(2);
                sim.wrongTaps = 0;
                sim.candlesLeft = 2;
                expect.that(sim.starsEarned()).is(2);
                sim.candlesLeft = 1;
                expect.that(sim.starsEarned()).is(1);
                sim.state = STATE_LOST;
                expect.that(sim.starsEarned()).is(0);
            });

            test("remainingKind counts unabsorbed orbs", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(4);
                codes[0] = 0;
                codes[1] = 1 | (KIND_VEILED << 3);
                codes[2] = KIND_WILDCARD << 3;
                codes[3] = 2;
                setupSingle(sim, codes, 4);
                expect.that(sim.remainingKind(KIND_NORMAL)).is(2);
                expect.that(sim.remainingKind(KIND_VEILED)).is(1);
                expect.that(sim.remainingKind(KIND_WILDCARD)).is(1);
                sim.tapEmitter(0);
                expect.that(sim.remainingKind(KIND_NORMAL)).is(1);
                expect.that(sim.remainingKind(KIND_VEILED)).is(1);
                sim.tapEmitter(1);
                expect.that(sim.leadCracked(0)).is(true);
                expect.that(sim.remainingKind(KIND_VEILED)).is(1);
                sim.tapEmitter(1);
                expect.that(sim.remainingKind(KIND_VEILED)).is(0);
                expect.that(sim.remainingKind(KIND_WILDCARD)).is(1);
            });
        });

        group("tap resolution", () => {
            test("correct emitter absorbs the lead", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 1;
                codes[1] = 0;
                setupSingle(sim, codes, 2);
                sim.tapEmitter(1);
                expect.that(sim.head[0]).is(1);
                expect.that(sim.absorbed).is(1);
                expect.that(sim.combo).is(1);
                expect.that(sim.maxCombo).is(1);
                expect.that(sim.score).is(100);
                expect.that(sim.charges[1]).is(1);
                expect.that(sim.sfx).is(1);
                expect.that(sim.sfxHue).is(1);
                expect.that(sim.sfxTier).is(0);
                expect.that(sim.haptic).is(1);
                expect.that(sim.pulse[1] >= 0.95).is(true);
                expect.that(sim.flash > 0.0).is(true);
                expect.that(sim.ghostPop > 0.0).is(true);
                expect.that(sim.lastResonant).is(false);
                expect.that(sim.lastLane).is(LANE_OUTER);
                expect.that(sim.flightOn[0]).is(1);
                expect.that(sim.flightHue[0]).is(1);
            });

            test("wrong emitter resets combo without losing orb", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(3);
                codes[0] = 0;
                codes[1] = 0;
                codes[2] = 1;
                setupSingle(sim, codes, 3);
                sim.tapEmitter(0);
                expect.that(sim.combo).is(1);
                sim.tapEmitter(2);
                expect.that(sim.head[0]).is(1);
                expect.that(sim.combo).is(0);
                expect.that(sim.wrongTaps).is(1);
                expect.that(sim.wrongFlash).is(1.0);
                expect.that(sim.wrongEmitter).is(2);
                expect.that(sim.pulse[2] == 0.35).is(true);
                expect.that(sim.shake >= 0.35).is(true);
                expect.that(sim.sfx).is(5);
                expect.that(sim.sfxHue).is(0);
                expect.that(sim.sfxTier).is(0);
                expect.that(sim.haptic).is(6);
                expect.that(sim.lastResonant).is(false);
                expect.that(sim.candlesLeft).is(3);
                expect.that(sim.absorbed).is(1);
            });

            test("ignored taps: delay, dormant, out of range, finished", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                // During startDelay.
                sim.tapEmitter(0);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.wrongTaps).is(0);
                sim.startDelay = 0.0;
                // Dormant emitter (level 1 has 3 colors).
                sim.tapEmitter(4);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.wrongTaps).is(0);
                // Out of range.
                sim.tapEmitter(-1);
                sim.tapEmitter(5);
                expect.that(sim.wrongTaps).is(0);
                // After win.
                sim.state = STATE_WON;
                sim.tapEmitter(0);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.score).is(0);
                // After lose.
                sim.state = STATE_LOST;
                sim.tapEmitter(0);
                expect.that(sim.head[0]).is(0);
            });

            test("wildcard accepts any active emitter", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = KIND_WILDCARD << 3;
                codes[1] = 0;
                setupSingle(sim, codes, 2);
                sim.tapEmitter(4);
                expect.that(sim.absorbed).is(1);
                expect.that(sim.score).is(150);
                expect.that(sim.sfx).is(2);
                expect.that(sim.sfxHue).is(4);
                expect.that(sim.charges[4]).is(1);
                expect.that(sim.haptic).is(1);
                expect.that(sim.head[0]).is(1);
            });

            test("veiled orb cracks then absorbs", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 2 | (KIND_VEILED << 3);
                codes[1] = 0;
                setupSingle(sim, codes, 2);
                sim.tapEmitter(2);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.leadCracked(0)).is(true);
                expect.that(sim.absorbed).is(0);
                expect.that(sim.combo).is(1);
                expect.that(sim.maxCombo).is(1);
                expect.that(sim.score).is(40);
                expect.that(sim.pulse[2] == 0.55).is(true);
                expect.that(sim.flash >= 0.12).is(true);
                expect.that(sim.ghostPop >= 0.25).is(true);
                expect.that(sim.sfx).is(3);
                expect.that(sim.sfxHue).is(2);
                expect.that(sim.sfxTier).is(0);
                expect.that(sim.haptic).is(4);
                expect.that(sim.lastResonant).is(false);
                expect.that(sim.resFlash).is(0.0);
                expect.that(sim.crackFlash).is(1.0);
                sim.tapEmitter(2);
                expect.that(sim.head[0]).is(1);
                expect.that(sim.absorbed).is(1);
                expect.that(sim.combo).is(2);
                expect.that(sim.score).is(150);
                expect.that(sim.sfx).is(1);
                expect.that(sim.haptic).is(1);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("cracked veiled absorbs with resonance", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 2 | (KIND_VEILED << 3);
                codes[1] = 0;
                setupSingle(sim, codes, 2);
                sim.leadDist[0] = RES_DIST - 0.015;
                sim.tapEmitter(2);
                expect.that(sim.resFlash).is(0.0);
                expect.that(sim.lastResonant).is(false);
                sim.tapEmitter(2);
                expect.that(sim.absorbed).is(1);
                expect.that(sim.lastResonant).is(true);
                expect.that(sim.resFlash).is(1.0);
                expect.that(sim.haptic).is(11);
                expect.that(sim.score).is(205);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("resonant absorb scores 1.5x", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 0;
                codes[1] = 0;
                setupSingle(sim, codes, 2);
                sim.leadDist[0] = RES_DIST - 0.015;
                sim.tapEmitter(0);
                expect.that(sim.score).is(150);
                expect.that(sim.lastResonant).is(true);
                expect.that(sim.resFlash).is(1.0);
                expect.that(sim.haptic).is(11);
                // Second lead spawned behind the veil is not resonant.
                sim.tapEmitter(0);
                expect.that(sim.lastResonant).is(false);
                expect.that(sim.score).is(260);
                expect.that(sim.state).is(STATE_WON);
            });

            test("veiled first tap score uses combo multiplier", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(4);
                codes[0] = 0;
                codes[1] = 0;
                codes[2] = 0;
                codes[3] = 2 | (KIND_VEILED << 3);
                setupSingle(sim, codes, 4);
                sim.tapEmitter(0);
                sim.tapEmitter(0);
                sim.tapEmitter(0);
                expect.that(sim.combo).is(3);
                sim.tapEmitter(2);
                // combo becomes 4 -> mult 1.3 -> round(40 * 1.3) = 52
                expect.that(sim.combo).is(4);
                expect.that(sim.score).is(100 + 110 + 120 + 52);
            });

            test("dual-lane urgency picks smaller leadDist", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(1);
                let codesB = new StaticArray<i32>(1);
                codesA[0] = 1;
                codesB[0] = 1;
                setup(sim, codesA, 1, codesB, 1);
                sim.leadDist[0] = 0.5;
                sim.leadDist[1] = 0.3;
                sim.tapEmitter(1);
                expect.that(sim.lastLane).is(LANE_INNER);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.head[1]).is(1);
                expect.that(sim.absorbed).is(1);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("dual-lane urgency tie prefers outer", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(1);
                let codesB = new StaticArray<i32>(1);
                codesA[0] = 1;
                codesB[0] = 1;
                setup(sim, codesA, 1, codesB, 1);
                sim.leadDist[0] = 0.4;
                sim.leadDist[1] = 0.4;
                sim.tapEmitter(1);
                expect.that(sim.lastLane).is(LANE_OUTER);
                expect.that(sim.head[0]).is(1);
                expect.that(sim.head[1]).is(0);
            });

            test("tap only considers lanes whose lead accepts hue", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(1);
                let codesB = new StaticArray<i32>(1);
                codesA[0] = 0;
                codesB[0] = 2;
                setup(sim, codesA, 1, codesB, 1);
                sim.leadDist[0] = 0.6;
                sim.leadDist[1] = 0.2;
                sim.tapEmitter(0);
                expect.that(sim.head[0]).is(1);
                expect.that(sim.head[1]).is(0);
                expect.that(sim.lastLane).is(LANE_OUTER);
                sim.tapEmitter(1);
                expect.that(sim.wrongTaps).is(1);
                expect.that(sim.head[1]).is(0);
                sim.tapEmitter(2);
                expect.that(sim.head[1]).is(1);
                expect.that(sim.state).is(STATE_WON);
            });

            test("wildcard inner lane can beat normals for shared emitter", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(1);
                let codesB = new StaticArray<i32>(1);
                codesA[0] = 0;
                codesB[0] = KIND_WILDCARD << 3;
                setup(sim, codesA, 1, codesB, 1);
                sim.leadDist[0] = 0.5;
                sim.leadDist[1] = 0.3;
                sim.tapEmitter(0);
                expect.that(sim.lastLane).is(LANE_INNER);
                expect.that(sim.head[1]).is(1);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.score).is(150);
                expect.that(sim.sfx).is(2);
            });

            test("dual-lane nonlinear absorb only affects chosen lane", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(1);
                let codesB = new StaticArray<i32>(1);
                codesA[0] = 0;
                codesB[0] = 1;
                setup(sim, codesA, 1, codesB, 1);
                sim.leadDist[0] = 0.07;
                sim.leadDist[1] = 0.10;
                sim.tapEmitter(1);
                expect.that(sim.lastLane).is(LANE_INNER);
                expect.that(sim.lastResonant).is(true);
                expect.that(sim.resFlash).is(1.0);
                expect.that(sim.score).is(150);
                expect.that(sim.head[1]).is(1);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.leadRes(0)).is(true);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("win requires all lanes finished", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(1);
                let codesB = new StaticArray<i32>(1);
                codesA[0] = 0;
                codesB[0] = 0;
                setup(sim, codesA, 1, codesB, 1);
                sim.tapEmitter(0);
                expect.that(sim.head[0]).is(1);
                expect.that(sim.head[1]).is(0);
                expect.that(sim.state).is(STATE_PLAYING);
                sim.tapEmitter(0);
                expect.that(sim.head[1]).is(1);
                expect.that(sim.state).is(STATE_WON);
                expect.that(sim.sfx).is(7);
                expect.that(sim.haptic).is(8);
                expect.that(sim.flash).is(0.55);
                expect.that(sim.ghostPop).is(1.0);
                expect.that(sim.stateTimer).is(0.0);
                expect.that(sim.progress()).is(1.0);
            });

            test("flight follows lane radius and target emitter", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(1);
                let codesB = new StaticArray<i32>(1);
                codesA[0] = 0;
                codesB[0] = 3;
                setup(sim, codesA, 1, codesB, 1);
                sim.leadDist[1] = 0.4;
                sim.tapEmitter(3);
                let ang = GATE_A + 0.4;
                let sx = INNER_R * <f32>Math.cos(ang);
                let sz = INNER_R * <f32>Math.sin(ang);
                expect.that(sim.flightOn[0]).is(1);
                expect.that(sim.flightHue[0]).is(3);
                expect.that(near(<f64>sim.flightSX[0], <f64>sx)).is(true);
                expect.that(near(<f64>sim.flightSY[0], <f64>INNER_ORB_Y)).is(true);
                expect.that(near(<f64>sim.flightSZ[0], <f64>sz)).is(true);
                expect.that(near(<f64>sim.flightTX[0], <f64>emitterX(3))).is(true);
                expect.that(near(<f64>sim.flightTZ[0], <f64>emitterZ(3))).is(true);
                expect.that(sim.flightTY[0] == 0.30).is(true);
                expect.that(sim.flightDur[0] == 0.24).is(true);
            });

            test("five charges manifest a vessel", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(6);
                fillCodes(codes, 6, 0);
                setupSingle(sim, codes, 6);
                for (let i = 0; i < 5; i++) { sim.tapEmitter(0); }
                expect.that(sim.charges[0]).is(0);
                expect.that(sim.score).is(850);
                expect.that(near(<f64>sim.pulse[0], 1.8)).is(true);
                expect.that(sim.flash >= 0.42).is(true);
                expect.that(sim.ghostPop).is(1.0);
                expect.that(sim.sfx).is(4);
                expect.that(sim.sfxHue).is(0);
                expect.that(sim.haptic).is(5);
                expect.that(sim.combo).is(5);
                expect.that(sim.head[0]).is(5);
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.burstCount).is(0);
            });

            test("manifest on tenth combo suppresses ecto burst", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(11);
                for (let i = 0; i < 4; i++) { codes[i] = 0; }
                for (let i = 4; i < 9; i++) { codes[i] = 1; }
                codes[9] = 0;
                codes[10] = 2;
                setupSingle(sim, codes, 11);
                let taps = new StaticArray<i32>(10);
                for (let i = 0; i < 4; i++) { taps[i] = 0; }
                for (let i = 4; i < 9; i++) { taps[i] = 1; }
                taps[9] = 0;
                for (let i = 0; i < 10; i++) { sim.tapEmitter(taps[i]); }
                expect.that(sim.combo).is(10);
                expect.that(sim.charges[0]).is(0);
                expect.that(sim.charges[1]).is(0);
                expect.that(sim.sfx).is(4);
                expect.that(sim.haptic).is(5);
                expect.that(sim.burstCount).is(0);
                expect.that(sim.slowTimer).is(0.0);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("ten combo triggers an ecto burst", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(11);
                for (let i = 0; i < 11; i++) { codes[i] = i % 3; }
                setupSingle(sim, codes, 11);
                for (let i = 0; i < 10; i++) { sim.tapEmitter(i % 3); }
                expect.that(sim.combo).is(10);
                expect.that(sim.maxCombo).is(10);
                expect.that(sim.burstCount).is(1);
                expect.that(near(<f64>sim.slowTimer, 1.35)).is(true);
                expect.that(sim.flash >= 0.30).is(true);
                expect.that(sim.ghostPop).is(1.0);
                expect.that(sim.sfx).is(10);
                expect.that(sim.haptic).is(12);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("combo haptic tiers and score tier", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(9);
                fillCodes(codes, 9, 0);
                setupSingle(sim, codes, 9);
                for (let i = 0; i < 7; i++) { sim.tapEmitter(0); }
                expect.that(sim.combo).is(7);
                expect.that(sim.haptic).is(1);
                sim.tapEmitter(0);
                expect.that(sim.combo).is(8);
                expect.that(sim.haptic).is(2);
                expect.that(sim.sfxTier).is(1);
            });
        });

        group("candles, misses and practice", () => {
            test("missing the veil costs a candle and keeps the orb", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 0;
                codes[1] = 1;
                setupSingle(sim, codes, 2);
                sim.speed = 0.5;
                sim.leadDist[0] = 0.01;
                sim.tick(0.05);
                expect.that(sim.candlesLeft).is(2);
                expect.that(sim.combo).is(0);
                expect.that(sim.wrongEmitter).is(-1);
                expect.that(sim.shake).is(1.0);
                expect.that(sim.sfx).is(6);
                expect.that(sim.haptic).is(7);
                expect.that(sim.flash).is(0.0);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.laneActive(0)).is(true);
                expect.that(sim.leadHue(0)).is(0);
                expect.that(sim.leadDist[0] == 0.85).is(true);
                expect.that(sim.absorbed).is(0);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("miss resets combo without advancing", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 0;
                codes[1] = 1;
                setupSingle(sim, codes, 2);
                sim.tapEmitter(0);
                expect.that(sim.combo).is(1);
                sim.speed = 0.5;
                sim.leadDist[0] = 0.01;
                sim.tick(0.05);
                expect.that(sim.head[0]).is(1);
                expect.that(sim.leadHue(0)).is(1);
                expect.that(sim.combo).is(0);
                expect.that(sim.candlesLeft).is(2);
                expect.that(sim.leadDist[0] == 0.85).is(true);
            });

            test("practice miss returns orb with no penalty", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 0;
                codes[1] = 1;
                setupSingle(sim, codes, 2);
                sim.practice = true;
                sim.speed = 0.5;
                sim.leadDist[0] = 0.01;
                sim.tick(0.05);
                expect.that(sim.candlesLeft).is(3);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.leadDist[0] == 0.85).is(true);
                expect.that(sim.sfx).is(0);
                expect.that(sim.haptic).is(0);
                expect.that(sim.shake).is(0.0);
                expect.that(sim.flash).is(0.0);
                expect.that(sim.combo).is(0);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("three misses lose the level", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(1);
                codes[0] = 0;
                setupSingle(sim, codes, 1);
                sim.speed = 0.6;
                tickFor(sim, 5.0);
                expect.that(sim.state).is(STATE_LOST);
                expect.that(sim.candlesLeft).is(0);
                expect.that(sim.sfx).is(8);
                expect.that(sim.haptic).is(9);
                expect.that(sim.head[0]).is(0);
            });

            test("single-orb miss does not win the level", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(1);
                codes[0] = 0;
                setupSingle(sim, codes, 1);
                sim.speed = 0.6;
                tickFor(sim, 1.0);
                expect.that(sim.candlesLeft).is(2);
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.laneActive(0)).is(true);
            });

            test("dual-lane miss only resets the missed lane", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(1);
                let codesB = new StaticArray<i32>(1);
                codesA[0] = 0;
                codesB[0] = 1;
                setup(sim, codesA, 1, codesB, 1);
                sim.speed = 0.4;
                sim.leadDist[0] = 0.01;
                sim.leadDist[1] = 0.5;
                sim.tick(0.05);
                expect.that(sim.candlesLeft).is(2);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.head[1]).is(0);
                expect.that(sim.leadDist[0] == 0.85).is(true);
                expect.that(sim.leadDist[1] > 0.47 && sim.leadDist[1] < 0.49).is(true);
                expect.that(sim.laneActive(0)).is(true);
                expect.that(sim.laneActive(1)).is(true);
            });

            test("practice flag resets on loadLevel", (expect) => {
                let sim = new Sim();
                sim.loadLevel(5);
                sim.practice = true;
                sim.loadLevel(2);
                expect.that(sim.practice).is(false);
                expect.that(sim.laneCount).is(1);
                expect.that(sim.laneTotal(1)).is(0);
            });
        });

        group("tick timers and decay", () => {
            test("start delay freezes the rail and blocks taps", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                sim.tick(0.05);
                let d0 = sim.startDelay;
                expect.that(near(<f64>d0, 0.8)).is(true);
                expect.that(sim.speedNow).is(0.0);
                expect.that(sim.laneLeadDist(0) == LEAD_START).is(true);
                sim.startDelay = 0.02;
                sim.tick(0.05);
                expect.that(sim.startDelay).is(0.0);
                expect.that(sim.speedNow).is(0.0);
                expect.that(sim.laneLeadDist(0) == LEAD_START).is(true);
                sim.tick(0.01);
                expect.that(sim.speedNow > 0.0).is(true);
                expect.that(sim.laneLeadDist(0) < LEAD_START).is(true);
            });

            test("speed ramps with absorption and slows on burst", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(4);
                fillCodes(codes, 4, 0);
                setupSingle(sim, codes, 4);
                sim.speed = 0.1;
                sim.tapEmitter(0);
                sim.tapEmitter(0);
                sim.tick(0.05);
                // 0.1 * (1 + 0.25 * 2/4) = 0.1125
                expect.that(near(<f64>sim.speedNow, 0.1125)).is(true);
                sim.slowTimer = 1.0;
                sim.tick(0.05);
                expect.that(near(<f64>sim.slowTimer, 0.95)).is(true);
                expect.that(near(<f64>sim.speedNow, 0.1125 * 0.55)).is(true);
                sim.slowTimer = 0.01;
                sim.tick(0.05);
                expect.that(sim.slowTimer).is(0.0);
                expect.that(near(<f64>sim.speedNow, 0.1125 * 0.55)).is(true);
                sim.tick(0.05);
                expect.that(near(<f64>sim.speedNow, 0.1125)).is(true);
                sim.state = STATE_WON;
                sim.tick(0.05);
                expect.that(sim.speedNow).is(0.0);
            });

            test("feedback timers decay and clamp", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                sim.state = STATE_WON;
                sim.flash = 1.0;
                sim.wrongFlash = 1.0;
                sim.crackFlash = 1.0;
                sim.ghostPop = 1.0;
                sim.resFlash = 1.0;
                sim.shake = 1.0;
                sim.pulse[0] = 1.0;
                sim.tick(0.05);
                expect.that(near(<f64>sim.flash, 0.79)).is(true);
                expect.that(near(<f64>sim.wrongFlash, 0.75)).is(true);
                expect.that(near(<f64>sim.crackFlash, 0.7)).is(true);
                expect.that(near(<f64>sim.ghostPop, 0.84)).is(true);
                expect.that(near(<f64>sim.resFlash, 0.775)).is(true);
                expect.that(near(<f64>sim.shake, 0.75)).is(true);
                expect.that(near(<f64>sim.pulse[0], 0.775)).is(true);
                tickFor(sim, 3.0);
                expect.that(sim.flash).is(0.0);
                expect.that(sim.wrongFlash).is(0.0);
                expect.that(sim.crackFlash).is(0.0);
                expect.that(sim.ghostPop).is(0.0);
                expect.that(sim.resFlash).is(0.0);
                expect.that(sim.shake).is(0.0);
                expect.that(sim.pulse[0]).is(0.0);
            });

            test("candle glow eases toward candlesLeft", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                sim.startDelay = 0.0;
                sim.speed = 0.0;
                sim.candlesLeft = 2;
                sim.candleGlow[2] = 1.0;
                sim.tick(0.05);
                expect.that(near(<f64>sim.candleGlow[2], 0.85)).is(true);
                expect.that(near(<f64>sim.candleGlow[0], 1.0)).is(true);
                sim.candleGlow[2] = 0.0;
                sim.candlesLeft = 3;
                sim.tick(0.05);
                expect.that(near(<f64>sim.candleGlow[2], 0.125)).is(true);
            });

            test("flights finish after their duration", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 0;
                codes[1] = 1;
                setupSingle(sim, codes, 2);
                sim.tapEmitter(0);
                expect.that(sim.flightOn[0]).is(1);
                expect.that(sim.flightT[0]).is(0.0);
                tickFor(sim, 0.3);
                expect.that(sim.flightOn[0]).is(0);
            });
        });

        group("writeOrbs encoding", () => {
            test("level 1 outer rail positions and kinds", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                sim.time = 0.0;
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let n = sim.writeOrbs(pos, meta);
                expect.that(n).is(12);
                // Lead orb (normal hue 0).
                expect.that(near(<f64>pos[0], <f64>(RAIL_R * <f32>Math.cos(GATE_A + LEAD_START)))).is(true);
                expect.that(near(<f64>pos[1], <f64>ORB_Y)).is(true);
                expect.that(near(<f64>pos[2], <f64>(RAIL_R * <f32>Math.sin(GATE_A + LEAD_START)))).is(true);
                expect.that(pos[3] == 0.072).is(true);
                expect.that(meta[0]).is(0.0);
                expect.that(meta[1]).is(0.0);
                expect.that(meta[2]).is(0.0);
                expect.that(meta[3]).is(1.0);
                // Second orb (normal hue 1) is one normal gap behind.
                let a1 = GATE_A + LEAD_START + GAP_NORMAL;
                expect.that(near(<f64>pos[4], <f64>(RAIL_R * <f32>Math.cos(a1)))).is(true);
                expect.that(meta[4]).is(1.0);
                expect.that(meta[7]).is(0.0);
                // Index 3 is veiled hue 2; index 4 is a wildcard; index 5 is
                // veiled hue 1; index 6 is a wildcard.
                expect.that(meta[3 * 4]).is(2.0);
                expect.that(meta[3 * 4 + 2]).is(1.0);
                expect.that(meta[4 * 4 + 2]).is(3.0);
                expect.that(pos[4 * 4 + 3] == 0.084).is(true);
                expect.that(meta[5 * 4]).is(1.0);
                expect.that(meta[5 * 4 + 2]).is(1.0);
                expect.that(meta[6 * 4 + 2]).is(3.0);
                // Only the outer lead is flagged.
                let leadCount = 0;
                for (let i = 0; i < n; i++) {
                    if (meta[i * 4 + 3] == 1.0) { leadCount += 1; }
                    if (meta[i * 4 + 2] >= 8.0) { leadCount += 100; }
                }
                expect.that(leadCount).is(1);
            });

            test("lead distance clamps inside the visible arc", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                sim.startDelay = 0.0;
                sim.speed = 0.0;
                sim.leadDist[LANE_OUTER] = MAX_LEAD - 0.02;
                sim.tapEmitter(0);
                expect.that(sim.leadDist[LANE_OUTER] <= MAX_LEAD + 0.0001).is(true);
                expect.that(sim.leadDist[LANE_OUTER] >= MAX_LEAD - 0.0001).is(true);
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let n = sim.writeOrbs(pos, meta);
                expect.that(n > 0).is(true);
                expect.that(meta[3]).is(1.0);
            });

            test("bob height follows time", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(1);
                codes[0] = 0;
                setupSingle(sim, codes, 1);
                sim.time = 1.0;
                sim.leadDist[0] = 0.5;
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let n = sim.writeOrbs(pos, meta);
                expect.that(n).is(1);
                let py = ORB_Y + 0.028 * <f32>Math.sin(2.0);
                expect.that(near(<f64>pos[1], <f64>py)).is(true);
            });

            test("inner lane encoding: height, lane bits, cracked lead", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(1);
                let codesB = new StaticArray<i32>(2);
                codesA[0] = 1;
                codesB[0] = 2 | (KIND_VEILED << 3) | 64;
                codesB[1] = KIND_WILDCARD << 3;
                setup(sim, codesA, 1, codesB, 2);
                sim.leadDist[1] = 0.3;
                sim.crackFlash = 0.6;
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let n = sim.writeOrbs(pos, meta);
                expect.that(n).is(3);
                // Outer lead at index 0.
                expect.that(meta[3]).is(1.0);
                expect.that(meta[2]).is(0.0);
                // Inner lead at index 1.
                let b = 4;
                let ang = GATE_A + 0.3;
                expect.that(near(<f64>pos[b], <f64>(INNER_R * <f32>Math.cos(ang)))).is(true);
                expect.that(near(<f64>pos[b + 1], <f64>INNER_ORB_Y)).is(true);
                expect.that(near(<f64>pos[b + 2], <f64>(INNER_R * <f32>Math.sin(ang)))).is(true);
                expect.that(pos[b + 3] == 0.078).is(true);
                expect.that(meta[b]).is(2.0);
                expect.that(near(<f64>meta[b + 1], 0.6)).is(true);
                expect.that(meta[b + 2]).is(10.0);
                expect.that(meta[b + 3]).is(2.0);
                // Second inner orb: wildcard (lane bits included).
                let b2 = 8;
                expect.that(meta[b2 + 2]).is(11.0);
                expect.that(meta[b2 + 3]).is(0.0);
                expect.that(pos[b2 + 3] == 0.084).is(true);
            });

            test("level 6 dual lane has both leads flagged", (expect) => {
                let sim = new Sim();
                sim.loadLevel(5);
                sim.time = 0.0;
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let n = sim.writeOrbs(pos, meta);
                expect.that(n).is(18);
                expect.that(meta[3]).is(1.0);
                let inner = 10 * 4;
                expect.that(meta[inner + 3]).is(2.0);
                expect.that(meta[inner + 2]).is(8.0);
                expect.that(pos[inner + 3] == 0.072).is(true);
                expect.that(near(<f64>pos[inner + 1], <f64>INNER_ORB_Y)).is(true);
                let outerLeads = 0;
                let innerLeads = 0;
                for (let i = 0; i < n; i++) {
                    if (meta[i * 4 + 3] == 1.0) { outerLeads += 1; }
                    if (meta[i * 4 + 3] == 2.0) { innerLeads += 1; }
                }
                expect.that(outerLeads).is(1);
                expect.that(innerLeads).is(1);
            });

            test("flight projectile encodes renderKind 4 lane 0", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 0;
                codes[1] = 1;
                setupSingle(sim, codes, 2);
                sim.tapEmitter(0);
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let n = sim.writeOrbs(pos, meta);
                expect.that(n).is(2);
                let b = 4;
                expect.that(meta[b + 2]).is(4.0);
                expect.that(meta[b + 3]).is(0.0);
                expect.that(meta[b]).is(0.0);
                expect.that(pos[b + 3] > 0.0).is(true);
            });

            test("visible orb caps and MAX_ORBS bound", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(40);
                let codesB = new StaticArray<i32>(40);
                fillCodes(codesA, 40, 0);
                fillCodes(codesB, 40, 0);
                setup(sim, codesA, 30, codesB, 30);
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let n = sim.writeOrbs(pos, meta);
                expect.that(n).is(22);
                expect.that(meta[3]).is(1.0);
                expect.that(meta[14 * 4 + 3]).is(2.0);
                expect.that(meta[14 * 4 + 2]).is(8.0);
                // Add the maximum six flights.
                for (let f = 0; f < MAX_FLIGHTS; f++) {
                    sim.flightOn[f] = 1;
                    sim.flightT[f] = 0.5;
                    sim.flightDur[f] = 0.24;
                    sim.flightHue[f] = f;
                }
                n = sim.writeOrbs(pos, meta);
                expect.that(n).is(28);
                expect.that(n <= MAX_ORBS).is(true);
                expect.that(meta[22 * 4 + 2]).is(4.0);
                expect.that(meta[22 * 4 + 3]).is(0.0);
                expect.that(meta[27 * 4 + 2]).is(4.0);
            });

            test("visibility window hides distant and passed orbs", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(1);
                codes[0] = 0;
                setupSingle(sim, codes, 1);
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                sim.leadDist[0] = ARC_LEN + 0.2;
                expect.that(sim.writeOrbs(pos, meta)).is(0);
                sim.leadDist[0] = -0.4;
                expect.that(sim.writeOrbs(pos, meta)).is(0);
                sim.leadDist[0] = -0.3;
                expect.that(sim.writeOrbs(pos, meta)).is(1);
            });

            test("veiled gap spacing is used in writeOrbs visibility", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 0;
                codes[1] = 1 | (KIND_VEILED << 3);
                setupSingle(sim, codes, 2);
                sim.leadDist[0] = 0.2;
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let n = sim.writeOrbs(pos, meta);
                expect.that(n).is(2);
                // Second orb sits GAP_VEILED behind the lead.
                let a = GATE_A + 0.2 + GAP_VEILED;
                expect.that(near(<f64>pos[4], <f64>(RAIL_R * <f32>Math.cos(a)))).is(true);
                expect.that(meta[4 + 2]).is(1.0);
            });
        });
    }
}
