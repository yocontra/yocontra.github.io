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
    KIND_CURSED,
    MODE_CAMPAIGN,
    MODE_DAILY,
    MODE_WEEKLY,
    MODE_ENDLESS,
    WEEKLY_MOD_COUNT,
    WEEKLY_MOD_NAMES,
    LANE_OUTER,
    LANE_INNER,
    LEAD_START,
    GAP_NORMAL,
    GAP_VEILED,
    GAP_CURSED,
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
    dailyQueueA,
    dailyQueueB,
    weeklyQueueA,
    weeklyQueueB,
} from "./sim";
import {
    CHAPTER_COUNT,
    LEVELS_PER_CHAPTER,
    CHAPTER_NAMES,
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

function codeFromStringAt(q: string, i: i32): i32 {
    let c = <i32>q.charCodeAt(i);
    if (c == 42) { return KIND_WILDCARD << 3; }
    if (c >= 65 && c <= 69) { return (c - 65) | (KIND_VEILED << 3); }
    if (c >= 70 && c <= 74) { return (c - 70) | (KIND_CURSED << 3); }
    return c - 48;
}

function laneMatchesString(sim: Sim, lane: i32, q: string): bool {
    if (sim.laneTotal(lane) != <i32>q.length) { return false; }
    for (let i = 0; i < <i32>q.length; i++) {
        let code = lane == LANE_INNER ? sim.queueB[i] : sim.queueA[i];
        if (code != codeFromStringAt(q, i)) { return false; }
    }
    return true;
}

function queueCounts(q: string, kind: i32): i32 {
    let n = 0;
    let len = <i32>q.length;
    for (let i = 0; i < len; i++) {
        let code = codeFromStringAt(q, i);
        if (((code >> 3) & 7) == kind) { n += 1; }
    }
    return n;
}

function laneCharKind(q: string, p: i32): i32 {
    let c = <i32>q.charCodeAt(p);
    if (c == 42) { return 2; }
    if (c >= 48 && c <= 52) { return 0; }
    if (c >= 65 && c <= 69) { return 1; }
    if (c >= 70 && c <= 74) { return 3; }
    return -1;
}

function laneKindTotal(q: string, kind: i32): i32 {
    let n = 0;
    let len = <i32>q.length;
    for (let p = 0; p < len; p++) {
        if (laneCharKind(q, p) == kind) { n += 1; }
    }
    return n;
}

function levelKindTotal(idx: i32, kind: i32): i32 {
    return laneKindTotal(LEVEL_QUEUES_A[idx], kind) + laneKindTotal(LEVEL_QUEUES_B[idx], kind);
}

function firstSpecialAt(q: string): i32 {
    let len = <i32>q.length;
    for (let p = 0; p < len; p++) {
        if (laneCharKind(q, p) != 0) { return p; }
    }
    return len;
}

function alignedWildPairCount(qa: string, qb: string): i32 {
    let lenA = <i32>qa.length;
    let lenB = <i32>qb.length;
    let len = lenA < lenB ? lenA : lenB;
    let n = 0;
    for (let p = 0; p < len; p++) {
        if (<i32>qa.charCodeAt(p) == 42 && <i32>qb.charCodeAt(p) == 42) { n += 1; }
    }
    return n;
}

function laneHasAdjacentSpecials(q: string): bool {
    let len = <i32>q.length;
    for (let p = 1; p < len; p++) {
        let k1 = laneCharKind(q, p);
        let k0 = laneCharKind(q, p - 1);
        if (k1 != 0 && k1 != -1 && k0 != 0 && k0 != -1) { return true; }
    }
    return false;
}

function laneCursedSpaced(q: string): bool {
    let last = -10;
    let len = <i32>q.length;
    for (let p = 0; p < len; p++) {
        if (laneCharKind(q, p) == 3) {
            if (p - last < 2) { return false; }
            last = p;
        }
    }
    return true;
}

function autoTapWin(sim: Sim, maxTaps: i32): i32 {
    sim.startDelay = 0.0;
    let taps = 0;
    while (sim.state == STATE_PLAYING && taps < maxTaps) {
        let lane = -1;
        if (sim.laneActive(LANE_OUTER)) { lane = LANE_OUTER; }
        else if (sim.laneActive(LANE_INNER)) { lane = LANE_INNER; }
        if (lane < 0) { break; }
        let kind = sim.leadKind(lane);
        let j = kind == KIND_WILDCARD ? 0 : sim.leadHue(lane);
        sim.tapEmitter(j);
        taps += 1;
    }
    return taps;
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

            test("chapter 1 levels 13-25 use five colors and two lanes", (expect) => {
                let sim = new Sim();
                let ok = true;
                for (let idx = 12; idx < 25; idx++) {
                    sim.loadLevel(idx);
                    if (sim.activeColors != 5) { ok = false; }
                    if (sim.activeMask != 31) { ok = false; }
                    if (sim.laneCount != 2) { ok = false; }
                    if (sim.laneTotal(0) <= 0) { ok = false; }
                    if (sim.laneTotal(1) <= 0) { ok = false; }
                }
                expect.that(ok).is(true);
                expect.that(LEVEL_COUNT).is(300);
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

            test("all 300 levels load consistently", (expect) => {
                let sim = new Sim();
                let ok = true;
                for (let idx = 0; idx < LEVEL_COUNT; idx++) {
                    sim.loadLevel(idx);
                    if (sim.levelIndex != idx) { ok = false; }
                    if (sim.mode != MODE_CAMPAIGN) { ok = false; }
                    if (sim.weekMod != 0) { ok = false; }
                    if (sim.seed != 0) { ok = false; }
                    if (sim.state != STATE_PLAYING) { ok = false; }
                    if (sim.levelName() != LEVEL_NAMES[idx]) { ok = false; }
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
                    if ((sim.laneCount == 2) && (LEVEL_QUEUES_B[idx].length == 0)) { ok = false; }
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
                // 100 + 110 + 120 + 130 + 140 = 600, plus combo-scaled manifest 250 * 1.4 = 350.
                expect.that(sim.score).is(950);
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

            test("resonant manifest adds resonance bonus and crest feedback", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(6);
                fillCodes(codes, 6, 0);
                setupSingle(sim, codes, 6);
                for (let i = 0; i < 4; i++) { sim.tapEmitter(0); }
                sim.leadDist[0] = RES_DIST - 0.015;
                sim.tapEmitter(0);
                expect.that(sim.combo).is(5);
                expect.that(sim.lastResonant).is(true);
                expect.that(sim.resFlash).is(1.0);
                expect.that(sim.charges[0]).is(0);
                // 460 from the first four taps; fifth = round(100 * 1.4 * 1.5) = 210;
                // manifest = round(250 * 1.4) + 100 resonance tithe = 450.
                expect.that(sim.score).is(1120);
                expect.that(sim.sfx).is(4);
                expect.that(sim.haptic).is(5);
                expect.that(sim.flash >= 0.42).is(true);
                expect.that(sim.ghostPop).is(1.0);
            });

            test("manifest on tenth combo also triggers ecto burst", (expect) => {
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
                expect.that(sim.sfx).is(10);
                expect.that(sim.haptic).is(12);
                expect.that(sim.burstCount).is(1);
                expect.that(near(<f64>sim.slowTimer, 1.35)).is(true);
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
                // 100 * (1.0 + 1.1 + ... + 1.9) = 1450, plus 150 ecto-burst payout.
                expect.that(sim.score).is(1600);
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

            test("candle loss grants recovery slow-mo with last-candle mercy", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 0;
                codes[1] = 1;
                setupSingle(sim, codes, 2);
                sim.speed = 0.5;
                sim.leadDist[0] = 0.01;
                sim.tick(0.05);
                expect.that(sim.candlesLeft).is(2);
                expect.that(near(<f64>sim.slowTimer, 0.55)).is(true);
                expect.that(sim.leadDist[0] == 0.85).is(true);
                expect.that(sim.state).is(STATE_PLAYING);
                // Second slip leaves only the last candle: longer mercy window.
                sim.leadDist[0] = 0.01;
                sim.slowTimer = 0.0;
                sim.tick(0.05);
                expect.that(sim.candlesLeft).is(1);
                expect.that(near(<f64>sim.slowTimer, 0.75)).is(true);
                expect.that(sim.state).is(STATE_PLAYING);
                // Practice slips never trigger the slow-mo safety net.
                let drill = new Sim();
                setupSingle(drill, codes, 2);
                drill.practice = true;
                drill.speed = 0.5;
                drill.leadDist[0] = 0.01;
                drill.tick(0.05);
                expect.that(drill.slowTimer).is(0.0);
                expect.that(drill.candlesLeft).is(3);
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

        group("cursed spirits", () => {
            test("cursed three-tap strikes then absorbs with scores and feedback", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 2 | (KIND_CURSED << 3);
                codes[1] = 0;
                setupSingle(sim, codes, 2);
                expect.that(KIND_CURSED).is(3);
                expect.that(sim.leadKind(0)).is(KIND_CURSED);
                expect.that(sim.leadHue(0)).is(2);
                expect.that(sim.leadHits(0)).is(0);
                expect.that(sim.leadCracked(0)).is(false);
                expect.that(sim.remainingKind(KIND_CURSED)).is(1);
                // First strike.
                sim.tapEmitter(2);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.absorbed).is(0);
                expect.that(sim.combo).is(1);
                expect.that(sim.maxCombo).is(1);
                expect.that(sim.score).is(35);
                expect.that(sim.leadHits(0)).is(1);
                expect.that(sim.leadCracked(0)).is(true);
                expect.that(sim.crackFlash).is(1.0);
                expect.that(sim.pulse[2] == 0.55).is(true);
                expect.that(sim.flash >= 0.12).is(true);
                expect.that(sim.ghostPop >= 0.25).is(true);
                expect.that(sim.sfx).is(3);
                expect.that(sim.sfxHue).is(2);
                expect.that(sim.sfxTier).is(0);
                expect.that(sim.haptic).is(4);
                expect.that(sim.lastResonant).is(false);
                expect.that(sim.remainingKind(KIND_CURSED)).is(1);
                // Second strike.
                sim.tapEmitter(2);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.absorbed).is(0);
                expect.that(sim.combo).is(2);
                expect.that(sim.maxCombo).is(2);
                expect.that(sim.score).is(74);
                expect.that(sim.leadHits(0)).is(2);
                expect.that(sim.leadCracked(0)).is(true);
                expect.that(sim.sfx).is(3);
                expect.that(sim.sfxHue).is(2);
                expect.that(sim.haptic).is(4);
                expect.that(sim.lastResonant).is(false);
                // Third tap absorbs.
                sim.tapEmitter(2);
                expect.that(sim.head[0]).is(1);
                expect.that(sim.absorbed).is(1);
                expect.that(sim.combo).is(3);
                expect.that(sim.maxCombo).is(3);
                expect.that(sim.score).is(254);
                expect.that(sim.leadKind(0)).is(KIND_NORMAL);
                expect.that(sim.leadHits(0)).is(0);
                expect.that(sim.leadCracked(0)).is(false);
                expect.that(sim.sfx).is(1);
                expect.that(sim.sfxHue).is(2);
                expect.that(sim.haptic).is(1);
                expect.that(sim.charges[2]).is(1);
                expect.that(sim.flightOn[0]).is(1);
                expect.that(sim.flightHue[0]).is(2);
                expect.that(sim.remainingKind(KIND_CURSED)).is(0);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("cursed final hit applies absorb rules including resonance", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 2 | (KIND_CURSED << 3);
                codes[1] = 0;
                setupSingle(sim, codes, 2);
                sim.leadDist[0] = RES_DIST - 0.015;
                sim.tapEmitter(2);
                expect.that(sim.resFlash).is(0.0);
                expect.that(sim.lastResonant).is(false);
                sim.tapEmitter(2);
                expect.that(sim.resFlash).is(0.0);
                expect.that(sim.lastResonant).is(false);
                sim.tapEmitter(2);
                expect.that(sim.absorbed).is(1);
                expect.that(sim.combo).is(3);
                expect.that(sim.score).is(344);
                expect.that(sim.lastResonant).is(true);
                expect.that(sim.resFlash).is(1.0);
                expect.that(sim.haptic).is(11);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("cursed gaps apply entering and leaving cursed leads", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(3);
                codes[0] = 0;
                codes[1] = 1 | (KIND_CURSED << 3);
                codes[2] = 0;
                setupSingle(sim, codes, 3);
                expect.that(near(<f64>GAP_CURSED, 0.28)).is(true);
                sim.leadDist[0] = 0.5;
                sim.tapEmitter(0);
                expect.that(sim.head[0]).is(1);
                expect.that(sim.leadKind(0)).is(KIND_CURSED);
                expect.that(near(<f64>sim.leadDist[0], 0.5 + 0.28)).is(true);
                sim.tapEmitter(1);
                sim.tapEmitter(1);
                sim.tapEmitter(1);
                expect.that(sim.head[0]).is(2);
                expect.that(sim.leadKind(0)).is(KIND_NORMAL);
                expect.that(near(<f64>sim.leadDist[0], 0.5 + 0.28 + 0.17)).is(true);
                expect.that(sim.absorbed).is(2);
            });

            test("cursed orb encoding: radius 0.088 and renderKind 5/6/7 with lane bits", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(1);
                let codesB = new StaticArray<i32>(1);
                codesA[0] = 0;
                codesB[0] = 2 | (KIND_CURSED << 3);
                setup(sim, codesA, 1, codesB, 1);
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let n = sim.writeOrbs(pos, meta);
                expect.that(n).is(2);
                expect.that(pos[3] == 0.072).is(true);
                expect.that(meta[2]).is(0.0);
                expect.that(meta[3]).is(1.0);
                let b = 4;
                expect.that(pos[b + 3] == 0.088).is(true);
                expect.that(meta[b]).is(2.0);
                expect.that(meta[b + 2]).is(13.0);
                expect.that(meta[b + 3]).is(2.0);
                sim.tapEmitter(2);
                expect.that(sim.leadHits(1)).is(1);
                let n1 = sim.writeOrbs(pos, meta);
                expect.that(n1).is(2);
                expect.that(meta[2]).is(0.0);
                expect.that(meta[b + 2]).is(14.0);
                expect.that(pos[b + 3] == 0.088).is(true);
                sim.tapEmitter(2);
                expect.that(sim.leadHits(1)).is(2);
                let n2 = sim.writeOrbs(pos, meta);
                expect.that(n2).is(2);
                expect.that(meta[2]).is(0.0);
                expect.that(meta[b + 2]).is(15.0);
                sim.tapEmitter(2);
                expect.that(sim.absorbed).is(1);
                expect.that(sim.head[1]).is(1);
            });

            test("leadHits and leadCracked track veiled and cursed hits", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(2);
                codes[0] = 1 | (KIND_VEILED << 3);
                codes[1] = 3 | (KIND_CURSED << 3);
                setupSingle(sim, codes, 2);
                expect.that(sim.leadKind(0)).is(KIND_VEILED);
                expect.that(sim.leadHits(0)).is(0);
                expect.that(sim.leadCracked(0)).is(false);
                sim.tapEmitter(1);
                expect.that(sim.leadHits(0)).is(1);
                expect.that(sim.leadCracked(0)).is(true);
                sim.tapEmitter(1);
                expect.that(sim.head[0]).is(1);
                expect.that(sim.leadKind(0)).is(KIND_CURSED);
                expect.that(sim.leadHue(0)).is(3);
                expect.that(sim.leadHits(0)).is(0);
                expect.that(sim.leadCracked(0)).is(false);
                sim.tapEmitter(3);
                expect.that(sim.leadHits(0)).is(1);
                expect.that(sim.leadCracked(0)).is(true);
                sim.tapEmitter(3);
                expect.that(sim.leadHits(0)).is(2);
                sim.tapEmitter(3);
                expect.that(sim.head[0]).is(2);
                expect.that(sim.laneActive(0)).is(false);
                expect.that(sim.leadHits(0)).is(0);
                expect.that(sim.leadCracked(0)).is(false);
                expect.that(sim.leadHits(1)).is(0);
                expect.that(sim.leadHits(-1)).is(0);
                expect.that(sim.leadCracked(-1)).is(false);
            });

            test("laneAccepts matches wildcard and hue rules", (expect) => {
                let sim = new Sim();
                let codesA = new StaticArray<i32>(1);
                let codesB = new StaticArray<i32>(1);
                codesA[0] = 2 | (KIND_CURSED << 3);
                codesB[0] = 0;
                setup(sim, codesA, 1, codesB, 1);
                expect.that(sim.laneAccepts(0, 2)).is(true);
                expect.that(sim.laneAccepts(0, 0)).is(false);
                expect.that(sim.laneAccepts(1, 0)).is(true);
                expect.that(sim.laneAccepts(1, 2)).is(false);
                expect.that(sim.laneAccepts(0, -1)).is(false);
                expect.that(sim.laneAccepts(0, 5)).is(false);
                expect.that(sim.laneAccepts(2, 0)).is(false);
                expect.that(sim.laneAccepts(-1, 0)).is(false);
                sim.queueB[0] = KIND_WILDCARD << 3;
                expect.that(sim.laneAccepts(1, 0)).is(true);
                expect.that(sim.laneAccepts(1, 4)).is(true);
                sim.activeMask = 7;
                expect.that(sim.laneAccepts(1, 4)).is(false);
                expect.that(sim.laneAccepts(1, 0)).is(true);
                sim.activeMask = 31;
                sim.head[0] = 1;
                expect.that(sim.laneAccepts(0, 2)).is(false);
            });

            test("cursed strikes do not trigger ecto burst but final absorb counts", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(11);
                for (let i = 0; i < 9; i++) { codes[i] = 0; }
                codes[9] = 1 | (KIND_CURSED << 3);
                codes[10] = 0;
                setupSingle(sim, codes, 11);
                for (let i = 0; i < 9; i++) { sim.tapEmitter(0); }
                expect.that(sim.combo).is(9);
                expect.that(sim.absorbed).is(9);
                expect.that(sim.head[0]).is(9);
                // First strike reaches combo 10: no burst on a strike.
                sim.tapEmitter(1);
                expect.that(sim.combo).is(10);
                expect.that(sim.burstCount).is(0);
                expect.that(sim.slowTimer).is(0.0);
                expect.that(sim.sfx).is(3);
                expect.that(sim.haptic).is(4);
                expect.that(sim.absorbed).is(9);
                expect.that(sim.head[0]).is(9);
                sim.tapEmitter(1);
                expect.that(sim.combo).is(11);
                expect.that(sim.burstCount).is(0);
                sim.tapEmitter(1);
                expect.that(sim.head[0]).is(10);
                expect.that(sim.absorbed).is(10);
                expect.that(sim.combo).is(12);
                expect.that(sim.burstCount).is(0);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("cursed final absorb at combo 10 triggers ecto burst", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(11);
                for (let i = 0; i < 9; i++) { codes[i] = 0; }
                codes[9] = 1 | (KIND_CURSED << 3) | 128;
                codes[10] = 0;
                setupSingle(sim, codes, 11);
                for (let i = 0; i < 9; i++) { sim.tapEmitter(0); }
                expect.that(sim.combo).is(9);
                expect.that(sim.absorbed).is(9);
                expect.that(sim.leadKind(0)).is(KIND_CURSED);
                expect.that(sim.leadHits(0)).is(2);
                sim.tapEmitter(1);
                expect.that(sim.combo).is(10);
                expect.that(sim.absorbed).is(10);
                expect.that(sim.head[0]).is(10);
                expect.that(sim.burstCount).is(1);
                expect.that(near(<f64>sim.slowTimer, 1.35)).is(true);
                expect.that(sim.sfx).is(10);
                expect.that(sim.haptic).is(12);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("cursed absorb contributes to vessel charge and manifest", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(6);
                for (let i = 0; i < 4; i++) { codes[i] = 1; }
                codes[4] = 1 | (KIND_CURSED << 3);
                codes[5] = 0;
                setupSingle(sim, codes, 6);
                for (let i = 0; i < 4; i++) { sim.tapEmitter(1); }
                expect.that(sim.charges[1]).is(4);
                expect.that(sim.combo).is(4);
                sim.tapEmitter(1);
                sim.tapEmitter(1);
                expect.that(sim.charges[1]).is(4);
                expect.that(sim.combo).is(6);
                let before = sim.score;
                sim.tapEmitter(1);
                let gain = <i32>Math.round(150.0 * <f64>sim.comboMult());
                expect.that(sim.absorbed).is(5);
                expect.that(sim.combo).is(7);
                expect.that(sim.charges[1]).is(0);
                // Manifest bonus scales with combo: round(250 * 1.6) = 400 at combo 7.
                expect.that(sim.score).is(before + gain + 400);
                expect.that(sim.sfx).is(4);
                expect.that(sim.haptic).is(5);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("remainingKind supports cursed kind 3", (expect) => {
                let sim = new Sim();
                let codes = new StaticArray<i32>(4);
                codes[0] = 0;
                codes[1] = 1 | (KIND_CURSED << 3);
                codes[2] = 2 | (KIND_VEILED << 3);
                codes[3] = KIND_WILDCARD << 3;
                setupSingle(sim, codes, 4);
                expect.that(sim.remainingKind(KIND_NORMAL)).is(1);
                expect.that(sim.remainingKind(KIND_VEILED)).is(1);
                expect.that(sim.remainingKind(KIND_WILDCARD)).is(1);
                expect.that(sim.remainingKind(KIND_CURSED)).is(1);
                expect.that(sim.remainingKind(3)).is(1);
                sim.tapEmitter(0);
                expect.that(sim.remainingKind(KIND_NORMAL)).is(0);
                sim.tapEmitter(1);
                expect.that(sim.remainingKind(KIND_CURSED)).is(1);
                sim.tapEmitter(1);
                sim.tapEmitter(1);
                expect.that(sim.remainingKind(KIND_CURSED)).is(0);
                expect.that(sim.remainingKind(KIND_VEILED)).is(1);
                expect.that(sim.leadKind(0)).is(KIND_VEILED);
            });
        });

        group("campaign v3 data", () => {
            test("12 chapters and 300 unique ASCII level names", (expect) => {
                expect.that(CHAPTER_COUNT).is(12);
                expect.that(LEVELS_PER_CHAPTER).is(25);
                expect.that(LEVEL_COUNT).is(300);
                expect.that(<i32>CHAPTER_NAMES.length).is(12);
                expect.that(CHAPTER_NAMES[0]).is("The Drawing Room");
                expect.that(CHAPTER_NAMES[1]).is("The Conservatory");
                expect.that(CHAPTER_NAMES[11]).is("The Hollow Hour");
                let chapterSeen = new StaticArray<i32>(12);
                for (let i = 0; i < 12; i++) { chapterSeen[i] = 0; }
                for (let i = 0; i < 12; i++) {
                    let name = CHAPTER_NAMES[i];
                    if (name.length > 0 && name.length <= 22) { chapterSeen[i] = 1; }
                    for (let j = 0; j < 12; j++) {
                        if (j != i && name == CHAPTER_NAMES[j]) { chapterSeen[i] = 0; }
                    }
                    for (let k = 0; k < name.length; k++) {
                        let c = <i32>name.charCodeAt(k);
                        if (c < 32 || c > 126 || c == 34 || c == 92) { chapterSeen[i] = 0; }
                    }
                }
                let chaptersOk = true;
                for (let i = 0; i < 12; i++) {
                    if (chapterSeen[i] != 1) { chaptersOk = false; }
                }
                expect.that(chaptersOk).is(true);

                expect.that(<i32>LEVEL_NAMES.length).is(300);
                expect.that(LEVEL_NAMES[0]).is("First Light");
                expect.that(LEVEL_NAMES[5]).is("Twin Currents");
                expect.that(LEVEL_NAMES[7]).is("Wild Card");
                expect.that(LEVEL_NAMES[24]).is("The Medium");
                expect.that(LEVEL_NAMES[299]).is("Eclipse Requiem");
                let ok = true;
                let seen = new StaticArray<i32>(300);
                for (let i = 0; i < 300; i++) { seen[i] = 0; }
                for (let i = 0; i < 300; i++) {
                    let name = LEVEL_NAMES[i];
                    if (name.length == 0 || name.length > 22) { ok = false; }
                    for (let k = 0; k < name.length; k++) {
                        let c = <i32>name.charCodeAt(k);
                        if (c < 32 || c > 126 || c == 34 || c == 92) { ok = false; }
                    }
                    for (let j = 0; j < 300; j++) {
                        if (j != i && name == LEVEL_NAMES[j]) { ok = false; }
                    }
                    seen[i] = 1;
                }
                let seenCount = 0;
                for (let i = 0; i < 300; i++) { seenCount += seen[i]; }
                expect.that(seenCount).is(300);
                expect.that(ok).is(true);
            });

            test("chapters 2-12 follow colors, lanes, orbs, speed and cursed curves", (expect) => {
                let orbMin = new StaticArray<i32>(12);
                let orbMax = new StaticArray<i32>(12);
                orbMin[1] = 32; orbMax[1] = 48;
                orbMin[2] = 34; orbMax[2] = 50;
                orbMin[3] = 38; orbMax[3] = 54;
                orbMin[4] = 40; orbMax[4] = 58;
                orbMin[5] = 44; orbMax[5] = 62;
                orbMin[6] = 46; orbMax[6] = 66;
                orbMin[7] = 50; orbMax[7] = 70;
                orbMin[8] = 52; orbMax[8] = 74;
                orbMin[9] = 56; orbMax[9] = 78;
                orbMin[10] = 58; orbMax[10] = 80;
                orbMin[11] = 60; orbMax[11] = 84;
                let spdMin = new StaticArray<f32>(12);
                let spdMax = new StaticArray<f32>(12);
                spdMin[1] = 0.108; spdMax[1] = 0.128;
                spdMin[2] = 0.116; spdMax[2] = 0.136;
                spdMin[3] = 0.122; spdMax[3] = 0.142;
                spdMin[4] = 0.128; spdMax[4] = 0.148;
                spdMin[5] = 0.134; spdMax[5] = 0.156;
                spdMin[6] = 0.140; spdMax[6] = 0.164;
                spdMin[7] = 0.146; spdMax[7] = 0.172;
                spdMin[8] = 0.152; spdMax[8] = 0.180;
                spdMin[9] = 0.158; spdMax[9] = 0.186;
                spdMin[10] = 0.166; spdMax[10] = 0.190;
                spdMin[11] = 0.185; spdMax[11] = 0.195;
                let sim = new Sim();
                let ok = true;
                for (let c = 1; c < 12; c++) {
                    for (let local = 0; local < 25; local++) {
                        let idx = c * 25 + local;
                        sim.loadLevel(idx);
                        let wantColors = c <= 2 ? 4 : 5;
                        if (sim.activeColors != wantColors) { ok = false; }
                        if (sim.activeMask != (1 << wantColors) - 1) { ok = false; }
                        if (sim.candlesMax != 3 || sim.candlesLeft != 3) { ok = false; }
                        let sprint = local == 11 || local == 21;
                        if (sprint) {
                            if (sim.laneCount != 1) { ok = false; }
                            if (sim.laneTotal(1) != 0) { ok = false; }
                            if (LEVEL_QUEUES_B[idx] != "") { ok = false; }
                        } else {
                            if (sim.laneCount != 2) { ok = false; }
                            if (sim.laneTotal(1) <= 0) { ok = false; }
                        }
                        let total = sim.laneTotal(0) + sim.laneTotal(1);
                        if (total < orbMin[c] || total > orbMax[c]) { ok = false; }
                        if (local == 0 && total != orbMin[c]) { ok = false; }
                        if (local == 24 && total != orbMax[c]) { ok = false; }
                        let spd = <f64>sim.speed;
                        if (spd < <f64>spdMin[c] - 0.0006) { ok = false; }
                        if (spd > <f64>spdMax[c] + 0.0006) { ok = false; }
                        if (local == 0 && !near(spd, <f64>spdMin[c])) { ok = false; }
                        if (local == 24 && !near(spd, <f64>spdMax[c])) { ok = false; }
                        if (sim.remainingKind(KIND_NORMAL) <= 0) { ok = false; }
                        if (sim.remainingKind(KIND_VEILED) <= 0) { ok = false; }
                        if (sim.remainingKind(KIND_WILDCARD) <= 0) { ok = false; }
                        if (c == 1 && local < 2) {
                            if (sim.remainingKind(KIND_CURSED) != 0) { ok = false; }
                        } else if (sim.remainingKind(KIND_CURSED) <= 0) {
                            ok = false;
                        }
                    }
                }
                sim.loadLevel(299);
                expect.that(sim.laneTotal(0) + sim.laneTotal(1)).is(84);
                expect.that(near(<f64>sim.speed, 0.195)).is(true);
                expect.that(ok).is(true);
            });

            test("every level queue uses valid chars and matches its parsed codes", (expect) => {
                let sim = new Sim();
                let ok = true;
                for (let idx = 0; idx < 300; idx++) {
                    sim.loadLevel(idx);
                    let qa = LEVEL_QUEUES_A[idx];
                    let qb = LEVEL_QUEUES_B[idx];
                    if (<i32>qa.length != sim.laneTotal(0)) { ok = false; }
                    if (<i32>qb.length != sim.laneTotal(1)) { ok = false; }
                    if (!laneMatchesString(sim, 0, qa)) { ok = false; }
                    if (!laneMatchesString(sim, 1, qb)) { ok = false; }
                    let cntN = 0;
                    let cntV = 0;
                    let cntW = 0;
                    let cntC = 0;
                    for (let lane = 0; lane < 2; lane++) {
                        let q = lane == 0 ? qa : qb;
                        let len = <i32>q.length;
                        for (let p = 0; p < len; p++) {
                            let c = <i32>q.charCodeAt(p);
                            let kind = -1;
                            let hue = -1;
                            if (c == 42) { kind = 2; }
                            else if (c >= 48 && c <= 52) { kind = 0; hue = c - 48; }
                            else if (c >= 65 && c <= 69) { kind = 1; hue = c - 65; }
                            else if (c >= 70 && c <= 74) { kind = 3; hue = c - 70; }
                            else { ok = false; }
                            if (hue >= 0 && hue >= sim.activeColors) { ok = false; }
                            if (p < 2 && kind != 0) { ok = false; }
                            if (kind == 0) { cntN += 1; }
                            else if (kind == 1) { cntV += 1; }
                            else if (kind == 2) { cntW += 1; }
                            else if (kind == 3) { cntC += 1; }
                        }
                    }
                    if (cntN != sim.remainingKind(KIND_NORMAL)) { ok = false; }
                    if (cntV != sim.remainingKind(KIND_VEILED)) { ok = false; }
                    if (cntW != sim.remainingKind(KIND_WILDCARD)) { ok = false; }
                    if (cntC != sim.remainingKind(KIND_CURSED)) { ok = false; }
                    if (idx < 25 && cntC != 0) { ok = false; }
                }
                expect.that(ok).is(true);
            });

            test("cursed introduced at chapter 2 level 3 and present thereafter", (expect) => {
                let sim = new Sim();
                let ok = true;
                for (let idx = 0; idx < 25; idx++) {
                    sim.loadLevel(idx);
                    if (sim.remainingKind(KIND_CURSED) != 0) { ok = false; }
                }
                sim.loadLevel(25);
                if (sim.remainingKind(KIND_CURSED) != 0) { ok = false; }
                sim.loadLevel(26);
                if (sim.remainingKind(KIND_CURSED) != 0) { ok = false; }
                for (let idx = 27; idx < 300; idx++) {
                    sim.loadLevel(idx);
                    if (sim.remainingKind(KIND_CURSED) <= 0) { ok = false; }
                }
                expect.that(ok).is(true);
            });

            test("sample campaign cursed levels auto-tap to win", (expect) => {
                let sim = new Sim();
                let idxs = new StaticArray<i32>(4);
                idxs[0] = 26;
                idxs[1] = 50;
                idxs[2] = 150;
                idxs[3] = 299;
                let ok = true;
                for (let i = 0; i < 4; i++) {
                    let idx = idxs[i];
                    sim.loadLevel(idx);
                    let total = sim.laneTotal(0) + sim.laneTotal(1);
                    let taps = autoTapWin(sim, 512);
                    if (sim.state != STATE_WON) { ok = false; }
                    if (sim.absorbed != total) { ok = false; }
                    if (!(sim.progress() == 1.0)) { ok = false; }
                    if (sim.remainingKind(KIND_NORMAL) != 0) { ok = false; }
                    if (sim.remainingKind(KIND_VEILED) != 0) { ok = false; }
                    if (sim.remainingKind(KIND_WILDCARD) != 0) { ok = false; }
                    if (sim.remainingKind(KIND_CURSED) != 0) { ok = false; }
                    if (sim.starsEarned() != 3) { ok = false; }
                    if (taps < total) { ok = false; }
                }
                expect.that(ok).is(true);
            });
        });

        group("campaign v4 composition", () => {
            test("pacing beats carry their archetype signatures across chapters", (expect) => {
                let sim = new Sim();
                let ok = true;
                let prevFinale = -1;
                for (let c = 1; c < 12; c++) {
                    let base = c * 25;
                    // Opener statement: four clean normal orbs per lane.
                    let idx = base;
                    if (firstSpecialAt(LEVEL_QUEUES_A[idx]) < 4) { ok = false; }
                    if (firstSpecialAt(LEVEL_QUEUES_B[idx]) < 4) { ok = false; }
                    // Veiled procession: heavier veiled wave present in both lanes.
                    idx = base + 5;
                    let total = <i32>LEVEL_QUEUES_A[idx].length + <i32>LEVEL_QUEUES_B[idx].length;
                    let v = levelKindTotal(idx, KIND_VEILED);
                    let needV = <i32>Math.floor(<f64>total * (0.085 + 0.011 * <f64>c) * 1.2);
                    if (v < needV) { ok = false; }
                    if (laneKindTotal(LEVEL_QUEUES_A[idx], KIND_VEILED) < 1) { ok = false; }
                    if (laneKindTotal(LEVEL_QUEUES_B[idx], KIND_VEILED) < 1) { ok = false; }
                    // Wildcard respite: twin aligned wildcards in both lanes.
                    idx = base + 13;
                    total = <i32>LEVEL_QUEUES_A[idx].length + <i32>LEVEL_QUEUES_B[idx].length;
                    let w = levelKindTotal(idx, KIND_WILDCARD);
                    let needW = <i32>Math.floor(<f64>total * (0.045 + 0.0025 * <f64>c) * 1.7);
                    if (w < needW) { ok = false; }
                    if (alignedWildPairCount(LEVEL_QUEUES_A[idx], LEVEL_QUEUES_B[idx]) < 2) { ok = false; }
                    if (laneKindTotal(LEVEL_QUEUES_A[idx], KIND_WILDCARD) < 1) { ok = false; }
                    if (laneKindTotal(LEVEL_QUEUES_B[idx], KIND_WILDCARD) < 1) { ok = false; }
                    // Cursed gauntlet: heavy but spaced cursed beats in both lanes.
                    idx = base + 16;
                    total = <i32>LEVEL_QUEUES_A[idx].length + <i32>LEVEL_QUEUES_B[idx].length;
                    let kc = levelKindTotal(idx, KIND_CURSED);
                    let needC = <i32>Math.floor(<f64>total * (0.022 + 0.0035 * <f64>c) * 1.8);
                    if (kc < needC) { ok = false; }
                    if (!laneCursedSpaced(LEVEL_QUEUES_A[idx])) { ok = false; }
                    if (!laneCursedSpaced(LEVEL_QUEUES_B[idx])) { ok = false; }
                    if (laneKindTotal(LEVEL_QUEUES_A[idx], KIND_CURSED) < 1) { ok = false; }
                    if (laneKindTotal(LEVEL_QUEUES_B[idx], KIND_CURSED) < 1) { ok = false; }
                    // Breath vs sprint single-lane beats: calm vs fast and dense.
                    let ib = base + 11;
                    let is = base + 21;
                    let tb = <i32>LEVEL_QUEUES_A[ib].length + <i32>LEVEL_QUEUES_B[ib].length;
                    let ts = <i32>LEVEL_QUEUES_A[is].length + <i32>LEVEL_QUEUES_B[is].length;
                    if (tb >= ts) { ok = false; }
                    if (firstSpecialAt(LEVEL_QUEUES_A[ib]) < 4) { ok = false; }
                    let spB = levelKindTotal(ib, KIND_VEILED) + levelKindTotal(ib, KIND_WILDCARD) + levelKindTotal(ib, KIND_CURSED);
                    let spS = levelKindTotal(is, KIND_VEILED) + levelKindTotal(is, KIND_WILDCARD) + levelKindTotal(is, KIND_CURSED);
                    if (spB * ts >= spS * tb) { ok = false; }
                    sim.loadLevel(ib);
                    let speedB = <f64>sim.speed;
                    if (sim.laneCount != 1) { ok = false; }
                    sim.loadLevel(is);
                    if (!(speedB < <f64>sim.speed)) { ok = false; }
                    if (sim.laneCount != 1) { ok = false; }
                    // Chapter finale: special count escalates every chapter.
                    idx = base + 24;
                    let sp = levelKindTotal(idx, KIND_VEILED) + levelKindTotal(idx, KIND_WILDCARD) + levelKindTotal(idx, KIND_CURSED);
                    if (sp <= prevFinale) { ok = false; }
                    prevFinale = sp;
                    if (levelKindTotal(idx, KIND_VEILED) < 1) { ok = false; }
                    if (levelKindTotal(idx, KIND_WILDCARD) < 1) { ok = false; }
                    if (levelKindTotal(idx, KIND_CURSED) < 1) { ok = false; }
                }
                expect.that(ok).is(true);
            });
        });

        group("daily seance", () => {
            test("startDaily setup, counts, first orbs, determinism and parity", (expect) => {
                // PARITY:DAILY:0:233A21G30*23|1123*30B313C
                // PARITY:DAILY:1:033B03H10*02|1023*21D313D
                // PARITY:DAILY:20805:231C23F20*33|1203*02B300C
                // PARITY:DAILY:12345:13133C3G2*03|313023*0A32A
                let seeds = new StaticArray<i32>(4);
                seeds[0] = 0;
                seeds[1] = 1;
                seeds[2] = 20805;
                seeds[3] = 12345;
                let expA = new StaticArray<string>(4);
                let expB = new StaticArray<string>(4);
                expA[0] = "233A21G30*23";
                expB[0] = "1123*30B313C";
                expA[1] = "033B03H10*02";
                expB[1] = "1023*21D313D";
                expA[2] = "231C23F20*33";
                expB[2] = "1203*02B300C";
                expA[3] = "13133C3G2*03";
                expB[3] = "313023*0A32A";
                let sim = new Sim();
                sim.startDaily(20805);
                expect.that(sim.mode).is(MODE_DAILY);
                expect.that(sim.weekMod).is(0);
                expect.that(sim.seed).is(20805);
                expect.that(sim.levelName()).is("Daily Séance");
                expect.that(sim.laneCount).is(2);
                expect.that(sim.laneTotal(LANE_OUTER)).is(12);
                expect.that(sim.laneTotal(LANE_INNER)).is(12);
                expect.that(sim.activeColors).is(4);
                expect.that(sim.activeMask).is(15);
                expect.that(sim.candlesMax).is(3);
                expect.that(sim.candlesLeft).is(3);
                expect.that(near(<f64>sim.speed, 0.104)).is(true);
                expect.that(sim.remainingKind(KIND_NORMAL)).is(18);
                expect.that(sim.remainingKind(KIND_VEILED)).is(3);
                expect.that(sim.remainingKind(KIND_CURSED)).is(1);
                expect.that(sim.remainingKind(KIND_WILDCARD)).is(2);
                expect.that(sim.weekMod).is(0);
                expect.that(sim.mode).is(MODE_DAILY);
                let ok = true;
                let sim2 = new Sim();
                for (let i = 0; i < 4; i++) {
                    let seed = seeds[i];
                    sim.startDaily(seed);
                    if (sim.mode != MODE_DAILY) { ok = false; }
                    if (sim.weekMod != 0) { ok = false; }
                    if (sim.seed != seed) { ok = false; }
                    if (sim.levelName() != "Daily Séance") { ok = false; }
                    if (sim.laneCount != 2) { ok = false; }
                    if (sim.laneTotal(0) != 12 || sim.laneTotal(1) != 12) { ok = false; }
                    if (sim.activeColors != 4 || sim.activeMask != 15) { ok = false; }
                    if (sim.candlesMax != 3 || sim.candlesLeft != 3) { ok = false; }
                    if (!near(<f64>sim.speed, 0.104)) { ok = false; }
                    if (!laneMatchesString(sim, 0, expA[i])) { ok = false; }
                    if (!laneMatchesString(sim, 1, expB[i])) { ok = false; }
                    if (sim.remainingKind(KIND_NORMAL) != 18) { ok = false; }
                    if (sim.remainingKind(KIND_VEILED) != 3) { ok = false; }
                    if (sim.remainingKind(KIND_CURSED) != 1) { ok = false; }
                    if (sim.remainingKind(KIND_WILDCARD) != 2) { ok = false; }
                    if (queueCounts(expA[i], KIND_VEILED) + queueCounts(expB[i], KIND_VEILED) != 3) { ok = false; }
                    if (queueCounts(expA[i], KIND_CURSED) + queueCounts(expB[i], KIND_CURSED) != 1) { ok = false; }
                    if (queueCounts(expA[i], KIND_WILDCARD) + queueCounts(expB[i], KIND_WILDCARD) != 2) { ok = false; }
                    for (let p = 0; p < 2; p++) {
                        if (((sim.queueA[p] >> 3) & 7) != KIND_NORMAL) { ok = false; }
                        if (((sim.queueB[p] >> 3) & 7) != KIND_NORMAL) { ok = false; }
                    }
                    if (dailyQueueA(seed) != expA[i]) { ok = false; }
                    if (dailyQueueB(seed) != expB[i]) { ok = false; }
                    sim2.startDaily(seed);
                    for (let k = 0; k < 12; k++) {
                        if (sim.queueA[k] != sim2.queueA[k]) { ok = false; }
                        if (sim.queueB[k] != sim2.queueB[k]) { ok = false; }
                    }
                }
                expect.that(ok).is(true);
            });

            test("daily ritual spreads veiled and wild orbs across both lanes", (expect) => {
                let seeds = new StaticArray<i32>(4);
                seeds[0] = 0;
                seeds[1] = 1;
                seeds[2] = 20805;
                seeds[3] = 12345;
                let ok = true;
                for (let i = 0; i < 4; i++) {
                    let qa = dailyQueueA(seeds[i]);
                    let qb = dailyQueueB(seeds[i]);
                    if (firstSpecialAt(qa) < 3 || firstSpecialAt(qb) < 3) { ok = false; }
                    if (laneKindTotal(qa, KIND_VEILED) < 1 || laneKindTotal(qb, KIND_VEILED) < 1) { ok = false; }
                    if (laneKindTotal(qa, KIND_WILDCARD) < 1 || laneKindTotal(qb, KIND_WILDCARD) < 1) { ok = false; }
                    if (laneHasAdjacentSpecials(qa) || laneHasAdjacentSpecials(qb)) { ok = false; }
                }
                expect.that(ok).is(true);
            });

            test("daily auto-taps to win and scores three stars", (expect) => {
                let seeds = new StaticArray<i32>(2);
                seeds[0] = 20805;
                seeds[1] = 0;
                let sim = new Sim();
                let ok = true;
                for (let i = 0; i < 2; i++) {
                    sim.startDaily(seeds[i]);
                    let taps = autoTapWin(sim, 128);
                    if (sim.state != STATE_WON) { ok = false; }
                    if (sim.absorbed != 24) { ok = false; }
                    if (!(sim.progress() == 1.0)) { ok = false; }
                    if (sim.starsEarned() != 3) { ok = false; }
                    if (sim.remainingKind(KIND_NORMAL) != 0) { ok = false; }
                    if (sim.remainingKind(KIND_VEILED) != 0) { ok = false; }
                    if (sim.remainingKind(KIND_CURSED) != 0) { ok = false; }
                    if (sim.remainingKind(KIND_WILDCARD) != 0) { ok = false; }
                    if (taps < 24 || taps > 64) { ok = false; }
                }
                expect.that(ok).is(true);
            });
        });

        group("weekly haunt", () => {
            test("weekly modifiers counts, speeds, names, determinism and parity", (expect) => {
                // PARITY:WEEKLY:0:344A21*302H42C442E|1133J404E04*131*32
                // PARITY:WEEKLY:1:134B0I2H0A1D0A4J1*|3432E4A3E3*4I1D2C0
                // PARITY:WEEKLY:2:434*2*3B13*2D2*40J|3124D*13I4*04D*112
                // PARITY:WEEKLY:3:1124G4G3H2*0D3H0F2|434H2A3B3I0J2H0B1*
                let expA = new StaticArray<string>(4);
                let expB = new StaticArray<string>(4);
                expA[0] = "344A21*302H42C442E";
                expB[0] = "1133J404E04*131*32";
                expA[1] = "134B0I2H0A1D0A4J1*";
                expB[1] = "3432E4A3E3*4I1D2C0";
                expA[2] = "434*2*3B13*2D2*40J";
                expB[2] = "3124D*13I4*04D*112";
                expA[3] = "1124G4G3H2*0D3H0F2";
                expB[3] = "434H2A3B3I0J2H0B1*";
                let speeds = new StaticArray<f32>(4);
                speeds[0] = 0.132;
                speeds[1] = 0.106;
                speeds[2] = 0.118;
                speeds[3] = 0.100;
                let veiled = new StaticArray<i32>(4);
                veiled[0] = 4; veiled[1] = 9; veiled[2] = 4; veiled[3] = 4;
                let cursed = new StaticArray<i32>(4);
                cursed[0] = 2; cursed[1] = 4; cursed[2] = 2; cursed[3] = 9;
                let wild = new StaticArray<i32>(4);
                wild[0] = 3; wild[1] = 2; wild[2] = 7; wild[3] = 2;
                expect.that(WEEKLY_MOD_COUNT).is(4);
                expect.that(<i32>WEEKLY_MOD_NAMES.length).is(4);
                expect.that(WEEKLY_MOD_NAMES[0]).is("SWIFT CURRENTS");
                expect.that(WEEKLY_MOD_NAMES[1]).is("VEILED TIDE");
                expect.that(WEEKLY_MOD_NAMES[2]).is("WILD HUNT");
                expect.that(WEEKLY_MOD_NAMES[3]).is("CURSED CHOIR");
                let sim = new Sim();
                let sim2 = new Sim();
                let ok = true;
                for (let mod = 0; mod < 4; mod++) {
                    let seed = mod;
                    sim.startWeekly(seed);
                    if (sim.mode != MODE_WEEKLY) { ok = false; }
                    if (sim.weekMod != mod) { ok = false; }
                    if (sim.seed != seed) { ok = false; }
                    if (sim.levelName() != "Weekly Haunt") { ok = false; }
                    if (sim.laneCount != 2) { ok = false; }
                    if (sim.laneTotal(0) != 18 || sim.laneTotal(1) != 18) { ok = false; }
                    if (sim.activeColors != 5 || sim.activeMask != 31) { ok = false; }
                    if (sim.candlesMax != 3 || sim.candlesLeft != 3) { ok = false; }
                    if (!near(<f64>sim.speed, <f64>speeds[mod])) { ok = false; }
                    if (!laneMatchesString(sim, 0, expA[mod])) { ok = false; }
                    if (!laneMatchesString(sim, 1, expB[mod])) { ok = false; }
                    if (sim.remainingKind(KIND_VEILED) != veiled[mod]) { ok = false; }
                    if (sim.remainingKind(KIND_CURSED) != cursed[mod]) { ok = false; }
                    if (sim.remainingKind(KIND_WILDCARD) != wild[mod]) { ok = false; }
                    let rest = 36 - veiled[mod] - cursed[mod] - wild[mod];
                    if (sim.remainingKind(KIND_NORMAL) != rest) { ok = false; }
                    for (let p = 0; p < 2; p++) {
                        if (((sim.queueA[p] >> 3) & 7) != KIND_NORMAL) { ok = false; }
                        if (((sim.queueB[p] >> 3) & 7) != KIND_NORMAL) { ok = false; }
                    }
                    if (weeklyQueueA(seed) != expA[mod]) { ok = false; }
                    if (weeklyQueueB(seed) != expB[mod]) { ok = false; }
                    sim2.startWeekly(seed);
                    for (let k = 0; k < 18; k++) {
                        if (sim.queueA[k] != sim2.queueA[k]) { ok = false; }
                        if (sim.queueB[k] != sim2.queueB[k]) { ok = false; }
                    }
                }
                expect.that(ok).is(true);
            });

            test("weekly modifiers shape distinct special rhythms", (expect) => {
                let ok = true;
                for (let m = 0; m < 4; m++) {
                    for (let j = 0; j < 4; j++) {
                        let seed = m + j * 4;
                        let qa = weeklyQueueA(seed);
                        let qb = weeklyQueueB(seed);
                        if (!laneCursedSpaced(qa) || !laneCursedSpaced(qb)) { ok = false; }
                        if (laneKindTotal(qa, KIND_CURSED) + laneKindTotal(qb, KIND_CURSED) != (m == 3 ? 9 : (m == 1 ? 4 : 2))) { ok = false; }
                        if (m == 0) {
                            // SWIFT CURRENTS: even balanced cycle, no lane clusters specials.
                            if (laneHasAdjacentSpecials(qa) || laneHasAdjacentSpecials(qb)) { ok = false; }
                            if (laneKindTotal(qa, KIND_VEILED) < 1 || laneKindTotal(qb, KIND_VEILED) < 1) { ok = false; }
                            if (laneKindTotal(qa, KIND_WILDCARD) < 1 || laneKindTotal(qb, KIND_WILDCARD) < 1) { ok = false; }
                            if (laneKindTotal(qa, KIND_CURSED) < 1 || laneKindTotal(qb, KIND_CURSED) < 1) { ok = false; }
                        } else if (m == 1) {
                            // VEILED TIDE: near-processional veiled wave in both lanes.
                            if (laneKindTotal(qa, KIND_VEILED) < 4 || laneKindTotal(qb, KIND_VEILED) < 4) { ok = false; }
                        } else if (m == 2) {
                            // WILD HUNT: three paired twin-wildcard pounces, both lanes rich in wilds.
                            if (alignedWildPairCount(qa, qb) < 3) { ok = false; }
                            if (laneKindTotal(qa, KIND_WILDCARD) < 3 || laneKindTotal(qb, KIND_WILDCARD) < 3) { ok = false; }
                        } else {
                            // CURSED CHOIR: alternating cursed gauntlet with wide spacing per lane.
                            if (laneKindTotal(qa, KIND_CURSED) < 4 || laneKindTotal(qb, KIND_CURSED) < 4) { ok = false; }
                        }
                    }
                }
                expect.that(ok).is(true);
            });

            test("weekly auto-taps to win for all four modifiers", (expect) => {
                let sim = new Sim();
                let ok = true;
                for (let mod = 0; mod < 4; mod++) {
                    sim.startWeekly(mod);
                    let taps = autoTapWin(sim, 256);
                    if (sim.weekMod != mod) { ok = false; }
                    if (sim.state != STATE_WON) { ok = false; }
                    if (sim.absorbed != 36) { ok = false; }
                    if (!(sim.progress() == 1.0)) { ok = false; }
                    if (sim.starsEarned() != 3) { ok = false; }
                    if (sim.remainingKind(KIND_NORMAL) != 0) { ok = false; }
                    if (sim.remainingKind(KIND_VEILED) != 0) { ok = false; }
                    if (sim.remainingKind(KIND_CURSED) != 0) { ok = false; }
                    if (sim.remainingKind(KIND_WILDCARD) != 0) { ok = false; }
                    if (taps < 36 || taps > 128) { ok = false; }
                }
                expect.that(ok).is(true);
            });

            test("weekly modifier wraps negative seeds", (expect) => {
                let sim = new Sim();
                sim.startWeekly(-1);
                expect.that(sim.weekMod).is(3);
                expect.that(sim.mode).is(MODE_WEEKLY);
                expect.that(near(<f64>sim.speed, 0.100)).is(true);
                expect.that(sim.remainingKind(KIND_CURSED)).is(9);
                sim.startWeekly(-4);
                expect.that(sim.weekMod).is(0);
                expect.that(near(<f64>sim.speed, 0.132)).is(true);
            });
        });

        group("midnight loop", () => {
            test("startEndless initial buffers, specials cap and determinism", (expect) => {
                let sim = new Sim();
                sim.startEndless(20805);
                expect.that(sim.mode).is(MODE_ENDLESS);
                expect.that(sim.weekMod).is(0);
                expect.that(sim.seed).is(20805);
                expect.that(sim.levelName()).is("Midnight Loop");
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.laneCount).is(2);
                expect.that(sim.laneTotal(0)).is(48);
                expect.that(sim.laneTotal(1)).is(48);
                expect.that(sim.activeColors).is(3);
                expect.that(sim.activeMask).is(7);
                expect.that(sim.candlesMax).is(3);
                expect.that(sim.candlesLeft).is(3);
                expect.that(near(<f64>sim.speed, 0.088)).is(true);
                expect.that(sim.progress()).is(1.0);
                expect.that(sim.remainingKind(KIND_CURSED)).is(0);
                let ok = true;
                for (let lane = 0; lane < 2; lane++) {
                    let total = sim.laneTotal(lane);
                    let q = lane == 0 ? sim.queueA : sim.queueB;
                    for (let p = 0; p < 2; p++) {
                        if (((q[p] >> 3) & 7) != KIND_NORMAL) { ok = false; }
                    }
                    let run = 0;
                    let nrun = 0;
                    for (let i = 0; i < total; i++) {
                        let kind = (q[i] >> 3) & 7;
                        if (kind == KIND_NORMAL) {
                            run = 0;
                            nrun += 1;
                        } else {
                            run += 1;
                            nrun = 0;
                        }
                        if (run > 2) { ok = false; }
                        if (nrun > 5) { ok = false; }
                    }
                }
                expect.that(ok).is(true);
                let sim2 = new Sim();
                sim2.startEndless(20805);
                let same = true;
                for (let lane = 0; lane < 2; lane++) {
                    let qa = lane == 0 ? sim.queueA : sim.queueB;
                    let qb = lane == 0 ? sim2.queueA : sim2.queueB;
                    for (let i = 0; i < 48; i++) {
                        if (qa[i] != qb[i]) { same = false; }
                    }
                }
                expect.that(same).is(true);
                let sim3 = new Sim();
                sim3.startEndless(20806);
                let differs = false;
                for (let i = 0; i < 48; i++) {
                    if (sim3.queueA[i] != sim.queueA[i]) { differs = true; }
                    if (sim3.queueB[i] != sim.queueB[i]) { differs = true; }
                }
                expect.that(differs).is(true);
            });

            test("endless refill compacts unabsorbed orbs and appends normal first", (expect) => {
                let sim = new Sim();
                sim.startEndless(20805);
                sim.startDelay = 0.0;
                let tail = new StaticArray<i32>(23);
                for (let i = 0; i < 23; i++) { tail[i] = sim.queueA[25 + i]; }
                sim.queueA[23] = 0;
                sim.queueA[24] = 0;
                sim.head[0] = 23;
                sim.leadDist[0] = 0.5;
                sim.leadDist[1] = 2.0;
                sim.tapEmitter(0);
                expect.that(sim.head[0]).is(24);
                expect.that(sim.total[0]).is(48);
                expect.that(sim.absorbed).is(1);
                sim.tapEmitter(0);
                expect.that(sim.absorbed).is(2);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.total[0]).is(48);
                expect.that(sim.laneTotal(1)).is(48);
                let ok = true;
                for (let i = 0; i < 23; i++) {
                    if (sim.queueA[i] != tail[i]) { ok = false; }
                }
                expect.that(ok).is(true);
                expect.that(((sim.queueA[23] >> 3) & 7)).is(KIND_NORMAL);
                expect.that(sim.laneActive(0)).is(true);
            });

            test("endless color growth and effective speed ramp", (expect) => {
                let sim = new Sim();
                sim.startEndless(20805);
                sim.startDelay = 0.0;
                let sawAt10 = false;
                let taps = 0;
                while (sim.absorbed < 28 && taps < 400) {
                    let lane = sim.laneActive(LANE_OUTER) ? LANE_OUTER : LANE_INNER;
                    let kind = sim.leadKind(lane);
                    let j = kind == KIND_WILDCARD ? 0 : sim.leadHue(lane);
                    sim.tapEmitter(j);
                    taps += 1;
                    if (sim.absorbed == 10) {
                        if (sim.activeColors == 4 && sim.activeMask == 15) { sawAt10 = true; }
                    }
                }
                expect.that(sim.absorbed >= 28).is(true);
                expect.that(sawAt10).is(true);
                expect.that(sim.activeColors).is(5);
                expect.that(sim.activeMask).is(31);
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.progress()).is(1.0);

                let speedSim = new Sim();
                speedSim.startEndless(20805);
                speedSim.startDelay = 0.0;
                speedSim.absorbed = 28;
                speedSim.slowTimer = 0.0;
                speedSim.leadDist[0] = 3.0;
                speedSim.leadDist[1] = 3.0;
                speedSim.tick(0.05);
                expect.that(near(<f64>speedSim.speedNow, 0.088 * (1.0 + 28.0 * 0.012))).is(true);
                speedSim.absorbed = 100;
                speedSim.leadDist[0] = 3.0;
                speedSim.leadDist[1] = 3.0;
                speedSim.tick(0.05);
                expect.that(near(<f64>speedSim.speedNow, 0.088 * 1.8)).is(true);
            });

            test("endless never wins and refills tiny lanes", (expect) => {
                let sim = new Sim();
                sim.startEndless(20805);
                sim.startDelay = 0.0;
                sim.total[0] = 1;
                sim.total[1] = 1;
                sim.head[0] = 0;
                sim.head[1] = 0;
                sim.queueA[0] = 0;
                sim.queueB[0] = 0;
                sim.leadDist[0] = 0.24;
                sim.leadDist[1] = 0.24;
                sim.tapEmitter(0);
                expect.that(sim.absorbed).is(1);
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.head[0]).is(0);
                expect.that(sim.total[0]).is(48);
                expect.that(((sim.queueA[0] >> 3) & 7)).is(KIND_NORMAL);
                expect.that(sim.progress()).is(1.0);
                sim.tapEmitter(0);
                expect.that(sim.absorbed).is(2);
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.total[1]).is(48);
                expect.that(sim.head[1]).is(0);
                expect.that(((sim.queueB[0] >> 3) & 7)).is(KIND_NORMAL);
                let ok = true;
                for (let lane = 0; lane < 2; lane++) {
                    let q = lane == 0 ? sim.queueA : sim.queueB;
                    let total = sim.laneTotal(lane);
                    let run = 0;
                    for (let i = 0; i < total; i++) {
                        let kind = (q[i] >> 3) & 7;
                        if (kind == KIND_NORMAL) { run = 0; }
                        else { run += 1; }
                        if (run > 2) { ok = false; }
                    }
                }
                expect.that(ok).is(true);
            });

            test("endless determinism across refills", (expect) => {
                let simA = new Sim();
                let simB = new Sim();
                simA.startEndless(20805);
                simB.startEndless(20805);
                simA.startDelay = 0.0;
                simB.startDelay = 0.0;
                let steps = 0;
                while (simA.absorbed < 60 && steps < 300) {
                    let lane = simA.laneActive(LANE_OUTER) ? LANE_OUTER : LANE_INNER;
                    let kind = simA.leadKind(lane);
                    let j = kind == KIND_WILDCARD ? 0 : simA.leadHue(lane);
                    simA.tapEmitter(j);
                    simB.tapEmitter(j);
                    steps += 1;
                }
                expect.that(simA.absorbed >= 60).is(true);
                expect.that(simA.endlessGen[0] + simA.endlessGen[1] > 0).is(true);
                let same = true;
                if (simA.absorbed != simB.absorbed) { same = false; }
                if (simA.head[0] != simB.head[0] || simA.head[1] != simB.head[1]) { same = false; }
                if (simA.total[0] != simB.total[0] || simA.total[1] != simB.total[1]) { same = false; }
                if (simA.activeColors != simB.activeColors) { same = false; }
                for (let lane = 0; lane < 2; lane++) {
                    let qa = lane == 0 ? simA.queueA : simA.queueB;
                    let qb = lane == 0 ? simB.queueA : simB.queueB;
                    let total = simA.laneTotal(lane);
                    for (let i = 0; i < total; i++) {
                        if (qa[i] != qb[i]) { same = false; }
                    }
                }
                expect.that(same).is(true);
                expect.that(simA.state).is(STATE_PLAYING);
            });

            test("endless refills keep wave cadence and avoid cursed stacks", (expect) => {
                let sim = new Sim();
                sim.startEndless(20805);
                sim.startDelay = 0.0;
                let steps = 0;
                while (sim.absorbed < 80 && steps < 400) {
                    let lane = sim.laneActive(LANE_OUTER) ? LANE_OUTER : LANE_INNER;
                    let kind = sim.leadKind(lane);
                    let j = kind == KIND_WILDCARD ? 0 : sim.leadHue(lane);
                    sim.tapEmitter(j);
                    steps += 1;
                }
                expect.that(sim.absorbed >= 80).is(true);
                expect.that(sim.activeColors).is(5);
                expect.that(sim.state).is(STATE_PLAYING);
                let ok = true;
                for (let lane = 0; lane < 2; lane++) {
                    let q = lane == 0 ? sim.queueA : sim.queueB;
                    let total = sim.laneTotal(lane);
                    let srun = 0;
                    let nrun = 0;
                    let prevCursed = false;
                    for (let i = 0; i < total; i++) {
                        let kind = (q[i] >> 3) & 7;
                        if (kind == KIND_NORMAL) {
                            srun = 0;
                            nrun += 1;
                        } else {
                            srun += 1;
                            nrun = 0;
                        }
                        if (srun > 2) { ok = false; }
                        if (nrun > 6) { ok = false; }
                        if (kind == KIND_CURSED) {
                            if (prevCursed) { ok = false; }
                            prevCursed = true;
                        } else {
                            prevCursed = false;
                        }
                    }
                }
                expect.that(ok).is(true);
                let specialsLeft = sim.remainingKind(KIND_VEILED) + sim.remainingKind(KIND_WILDCARD) + sim.remainingKind(KIND_CURSED);
                expect.that(specialsLeft > 0).is(true);
            });

            test("endless ends only when candles reach zero", (expect) => {
                let sim = new Sim();
                sim.startEndless(20805);
                sim.startDelay = 0.0;
                sim.speed = 200.0;
                sim.leadDist[0] = 0.01;
                sim.leadDist[1] = 1000.0;
                sim.tick(0.05);
                expect.that(sim.candlesLeft).is(2);
                expect.that(sim.state).is(STATE_PLAYING);
                sim.tick(0.05);
                expect.that(sim.candlesLeft).is(1);
                expect.that(sim.state).is(STATE_PLAYING);
                sim.tick(0.05);
                expect.that(sim.candlesLeft).is(0);
                expect.that(sim.state).is(STATE_LOST);
                expect.that(sim.sfx).is(8);
                expect.that(sim.haptic).is(9);
                expect.that(sim.progress()).is(1.0);
            });
        });
    }
}
