// Spectral Sort — gameplay simulation v2 "Twin Currents" (pure logic, no rendering/audio).
// Two concentric rails: outer (LANE_OUTER) and inner (LANE_INNER). Each lane's
// lead spirit rides toward the veil gate; tap the matching emitter to absorb it.
// 3 candles = lives, shared across lanes.

import {
    LEVEL_COUNT,
    LEVEL_NAMES,
    LEVEL_QUEUES_A,
    LEVEL_QUEUES_B,
    LEVEL_SPEEDS,
    LEVEL_COLORS,
    LEVEL_CANDLES,
} from "./levels";

export const MAX_QUEUE: i32 = 128;
export const MAX_FLIGHTS: i32 = 6;
export const MAX_ORBS: i32 = 32;

export const LANE_OUTER: i32 = 0;
export const LANE_INNER: i32 = 1;

export const ARC_LEN: f32 = 3.316;
// Upper bound for a lane's buffered lead distance. Keeps the lead (and its
// queue) inside the visible arc window even after fast, early absorbs.
export const MAX_LEAD: f32 = 3.10;
export const LEAD_START: f32 = 0.24;
export const GAP_NORMAL: f32 = 0.17;
export const GAP_VEILED: f32 = 0.24;
export const GAP_CURSED: f32 = 0.28;
export const GATE_A: f32 = 0.0872665;
export const RAIL_R: f32 = 1.45;
export const INNER_R: f32 = 1.03;
export const ORB_Y: f32 = 0.312;
export const INNER_ORB_Y: f32 = 0.240;
export const RES_DIST: f32 = 0.115;

export const KIND_NORMAL: i32 = 0;
export const KIND_VEILED: i32 = 1;
export const KIND_WILDCARD: i32 = 2;
export const KIND_CURSED: i32 = 3;

export const MODE_CAMPAIGN: i32 = 0;
export const MODE_DAILY: i32 = 1;
export const MODE_WEEKLY: i32 = 2;
export const MODE_ENDLESS: i32 = 3;
export const WEEKLY_MOD_COUNT: i32 = 4;
export const WEEKLY_MOD_NAMES: StaticArray<string> = [
    "SWIFT CURRENTS",
    "VEILED TIDE",
    "WILD HUNT",
    "CURSED CHOIR"
];

export const STATE_PLAYING: i32 = 0;
export const STATE_WON: i32 = 1;
export const STATE_LOST: i32 = 2;

// Emitter world positions (must match scene.wgsl emitterPos).
export function emitterX(j: i32): f32 {
    let a = 2.617994 - <f32>j * 0.523599;
    return 1.80 * <f32>Math.cos(a);
}

export function emitterZ(j: i32): f32 {
    let a = 2.617994 - <f32>j * 0.523599;
    return 1.80 * <f32>Math.sin(a);
}

// ---- Deterministic seed generators (Daily / Weekly / Endless).
// Park-Miller LCG: s = (s * 48271) % 2147483647, exact integer math in f64.
const SEED_PM_MOD: f64 = 2147483647.0;
const SEED_PM_MUL: f64 = 48271.0;
const SEED_CHAR_NORMAL: StaticArray<string> = ["0", "1", "2", "3", "4"];
const SEED_CHAR_VEILED: StaticArray<string> = ["A", "B", "C", "D", "E"];
const SEED_CHAR_CURSED: StaticArray<string> = ["F", "G", "H", "I", "J"];
const SEED_MAX_ATTEMPTS: i32 = 256;

class SeedRng {
    state: f64 = 1.0;

    constructor(seed: i32) {
        let v: f64 = <f64>seed;
        let m = SEED_PM_MOD - 1.0;
        let q = Math.floor(v / m);
        let r = v - q * m;
        this.state = r + 1.0;
    }

    next(): f64 {
        let p = this.state * SEED_PM_MUL;
        let q = Math.floor(p / SEED_PM_MOD);
        let n = p - q * SEED_PM_MOD;
        if (n < 1.0) { n = 1.0; }
        this.state = n;
        return n;
    }

    int(n: i32): i32 {
        return <i32>Math.floor((this.next() * <f64>n) / SEED_PM_MOD);
    }
}

class SeedQueues {
    a: string = "";
    b: string = "";
}

function seedCharString(c: i32): string {
    if (c == 42) { return "*"; }
    if (c >= 48 && c <= 52) { return SEED_CHAR_NORMAL[c - 48]; }
    if (c >= 65 && c <= 69) { return SEED_CHAR_VEILED[c - 65]; }
    return SEED_CHAR_CURSED[c - 70];
}

function seedCharCode(c: i32): i32 {
    if (c == 42) { return KIND_WILDCARD << 3; }
    if (c >= 65 && c <= 69) { return (c - 65) | (KIND_VEILED << 3); }
    if (c >= 70 && c <= 74) { return (c - 70) | (KIND_CURSED << 3); }
    return c - 48;
}

function seedFillHues(
    rng: SeedRng,
    len: i32,
    colors: i32,
    types: StaticArray<i32>,
    hues: StaticArray<i32>,
    otherHues: StaticArray<i32>,
    hasOther: bool,
): void {
    let last0 = -1;
    let last1 = -1;
    let nlast = 0;
    for (let p = 0; p < len; p++) {
        let valid = 0;
        for (let h = 0; h < colors; h++) {
            if (hasOther && h == otherHues[p]) { continue; }
            if (nlast >= 2 && last0 == h && last1 == h) { continue; }
            valid += 1;
        }
        let pick = rng.int(valid);
        let chosen = 0;
        for (let h = 0; h < colors; h++) {
            if (hasOther && h == otherHues[p]) { continue; }
            if (nlast >= 2 && last0 == h && last1 == h) { continue; }
            if (pick == 0) { chosen = h; break; }
            pick -= 1;
        }
        hues[p] = chosen;
        if (types[p] != KIND_WILDCARD) {
            last1 = last0;
            last0 = chosen;
            nlast += 1;
        }
    }
}

function seedPlaceSpread(
    seq: StaticArray<i32>,
    used: StaticArray<i32>,
    n: i32,
    kind: i32,
    count: i32,
): void {
    if (count <= 0) { return; }
    let free = new StaticArray<i32>(64);
    let m = 0;
    for (let i = 0; i < n; i++) {
        if (used[i] == 0) {
            free[m] = i;
            m += 1;
        }
    }
    for (let j = 0; j < count; j++) {
        let idx = free[<i32>Math.floor((<f64>j * <f64>m) / <f64>count)];
        used[idx] = 1;
        seq[idx] = kind;
    }
}

// Pattern ids: 0 daily ritual (veil/wild/cursed cycle), 1 swift currents (balanced cycle),
// 2 veiled tide (veiled-first procession spread), 3 wild hunt (paired twin wildcards),
// 4 cursed choir (cursed-first gauntlet spread). Mirrors tools/verify-seeds.ts exactly.
function seedBuildKindSeq(
    seq: StaticArray<i32>,
    used: StaticArray<i32>,
    n: i32,
    veiled: i32,
    cursed: i32,
    wild: i32,
    pattern: i32,
): void {
    for (let i = 0; i < n; i++) {
        seq[i] = 0;
        used[i] = 0;
    }
    if (pattern == 0 || pattern == 1) {
        let order = new StaticArray<i32>(3);
        if (pattern == 0) {
            order[0] = KIND_VEILED;
            order[1] = KIND_WILDCARD;
            order[2] = KIND_CURSED;
        } else {
            order[0] = KIND_VEILED;
            order[1] = KIND_CURSED;
            order[2] = KIND_WILDCARD;
        }
        let rem = new StaticArray<i32>(4);
        rem[KIND_VEILED] = veiled;
        rem[KIND_WILDCARD] = wild;
        rem[KIND_CURSED] = cursed;
        let cursor = 0;
        for (let b = 0; b < n; b++) {
            let guard = 0;
            while (rem[order[cursor]] <= 0 && guard < 3) {
                cursor = (cursor + 1) % 3;
                guard += 1;
            }
            let k = order[cursor];
            seq[b] = k;
            rem[k] -= 1;
            cursor = (cursor + 1) % 3;
        }
        return;
    }
    let pairsPlaced = 0;
    if (pattern == 3) {
        let pairs = <i32>Math.floor(<f64>wild / 2.0);
        let starts = new StaticArray<i32>(64);
        let sc = 0;
        let p0 = 0;
        while (p0 + 1 < n) {
            starts[sc] = p0;
            sc += 1;
            p0 += 2;
        }
        for (let k = 0; k < pairs && sc > 0; k++) {
            let pick = <i32>Math.floor((<f64>(2 * k + 1) * <f64>sc) / <f64>(2 * pairs));
            if (pick >= sc) { pick = sc - 1; }
            let idx = starts[pick];
            if (used[idx] == 0 && used[idx + 1] == 0) {
                used[idx] = 1;
                used[idx + 1] = 1;
                seq[idx] = KIND_WILDCARD;
                seq[idx + 1] = KIND_WILDCARD;
                pairsPlaced += 1;
            }
        }
    }
    let order = new StaticArray<i32>(3);
    if (pattern == 2) {
        order[0] = KIND_VEILED;
        order[1] = KIND_CURSED;
        order[2] = KIND_WILDCARD;
    } else if (pattern == 4) {
        order[0] = KIND_CURSED;
        order[1] = KIND_VEILED;
        order[2] = KIND_WILDCARD;
    } else {
        order[0] = KIND_WILDCARD;
        order[1] = KIND_VEILED;
        order[2] = KIND_CURSED;
    }
    let rem = new StaticArray<i32>(4);
    rem[KIND_VEILED] = veiled;
    rem[KIND_WILDCARD] = wild - pairsPlaced * 2;
    rem[KIND_CURSED] = cursed;
    for (let t = 0; t < 3; t++) {
        let kind = order[t];
        let count = rem[kind];
        if (count > 0) {
            seedPlaceSpread(seq, used, n, kind, count);
            rem[kind] = 0;
        }
    }
}

function generateSeedCandidate(
    rng: SeedRng,
    len: i32,
    colors: i32,
    veiled: i32,
    cursed: i32,
    wild: i32,
    pattern: i32,
): SeedQueues {
    let n = veiled + cursed + wild;
    let seq = new StaticArray<i32>(64);
    let used = new StaticArray<i32>(64);
    seedBuildKindSeq(seq, used, n, veiled, cursed, wild, pattern);
    let startLane = rng.int(2);
    let phase = rng.int(3);
    let typesA = new StaticArray<i32>(32);
    let typesB = new StaticArray<i32>(32);
    let occA = new StaticArray<i32>(32);
    let occB = new StaticArray<i32>(32);
    for (let p = 0; p < len; p++) {
        typesA[p] = 0;
        typesB[p] = 0;
        occA[p] = 0;
        occB[p] = 0;
    }
    let startPos = 3;
    let usable = len - 1 - startPos;
    if (usable < 0) { usable = 0; }
    let ph = phase;
    if (ph > usable) { ph = usable; }
    let span = usable - ph;
    let denom = n - 1;
    if (denom < 1) { denom = 1; }
    let prevPos = -1;
    let prevLane = -1;
    for (let i = 0; i < n; i++) {
        let kind = seq[i];
        let lane = (startLane + i) % 2;
        let pos = -1;
        let aligned = false;
        if (pattern == 3 && kind == KIND_WILDCARD && i > 0 && seq[i - 1] == KIND_WILDCARD && prevLane != lane && prevPos >= startPos && prevPos < len) {
            if (lane == 0) {
                if (occA[prevPos] == 0) { aligned = true; }
            } else {
                if (occB[prevPos] == 0) { aligned = true; }
            }
        }
        if (aligned) {
            pos = prevPos;
        } else {
            let base = startPos + ph + <i32>Math.floor((<f64>(i * span)) / <f64>denom);
            for (let p = base; p < len; p++) {
                let taken = 0;
                if (lane == 0) { taken = occA[p]; } else { taken = occB[p]; }
                if (taken == 0) {
                    pos = p;
                    break;
                }
            }
            if (pos < 0) {
                let p2 = base - 1;
                while (p2 >= startPos) {
                    let taken2 = 0;
                    if (lane == 0) { taken2 = occA[p2]; } else { taken2 = occB[p2]; }
                    if (taken2 == 0) {
                        pos = p2;
                        break;
                    }
                    p2 -= 1;
                }
            }
        }
        if (pos < 0) {
            for (let p3 = 0; p3 < len; p3++) {
                let taken3 = 0;
                if (lane == 0) { taken3 = occA[p3]; } else { taken3 = occB[p3]; }
                if (taken3 == 0) {
                    pos = p3;
                    break;
                }
            }
        }
        if (lane == 0) {
            occA[pos] = 1;
            typesA[pos] = kind;
        } else {
            occB[pos] = 1;
            typesB[pos] = kind;
        }
        prevPos = pos;
        prevLane = lane;
    }

    let huesA = new StaticArray<i32>(32);
    let huesB = new StaticArray<i32>(32);
    seedFillHues(rng, len, colors, typesA, huesA, huesA, false);
    seedFillHues(rng, len, colors, typesB, huesB, huesA, true);

    let qa = "";
    let qb = "";
    for (let p = 0; p < len; p++) {
        let h = huesA[p];
        let t = typesA[p];
        let c = 48 + h;
        if (t == KIND_WILDCARD) { c = 42; }
        else if (t == KIND_VEILED) { c = 65 + h; }
        else if (t == KIND_CURSED) { c = 70 + h; }
        qa = qa + seedCharString(c);
    }
    for (let p = 0; p < len; p++) {
        let h = huesB[p];
        let t = typesB[p];
        let c = 48 + h;
        if (t == KIND_WILDCARD) { c = 42; }
        else if (t == KIND_VEILED) { c = 65 + h; }
        else if (t == KIND_CURSED) { c = 70 + h; }
        qb = qb + seedCharString(c);
    }
    let out = new SeedQueues();
    out.a = qa;
    out.b = qb;
    return out;
}

// Human-solver mirror for seed-generated modes (same policy/numbers as tools/verify-seeds.ts).
function seedCandidatePasses(qa: string, qb: string, speed: f64): bool {
    let lenA = <i32>qa.length;
    let lenB = <i32>qb.length;
    let laneCount = 2;
    if (lenB <= 0) { laneCount = 1; }
    let total = new StaticArray<i32>(2);
    let head = new StaticArray<i32>(2);
    let dist = new StaticArray<f64>(2);
    let readyAt = new StaticArray<f64>(2);
    let q = new StaticArray<i32>(MAX_QUEUE * 2);
    total[0] = lenA;
    total[1] = lenB;
    for (let i = 0; i < lenA; i++) {
        q[i] = seedCharCode(<i32>qa.charCodeAt(i));
    }
    for (let i = 0; i < lenB; i++) {
        q[MAX_QUEUE + i] = seedCharCode(<i32>qb.charCodeAt(i));
    }
    for (let lane = 0; lane < 2; lane++) {
        head[lane] = 0;
        dist[lane] = 0.24;
        readyAt[lane] = 0.85 + 0.16;
    }
    let totalAll = <f64>(lenA + lenB);
    let startDelay: f64 = 0.85;
    let slowTimer: f64 = 0.0;
    let combo = 0;
    let absorbed = 0;
    let lastTap: f64 = -1000000000.0;
    let t: f64 = 0.0;
    let minMargin: f64 = 1000000000.0;
    let dt: f64 = 1.0 / 240.0;

    while (t < 900.0) {
        if (startDelay <= 0.0 && t - lastTap >= 0.21 - 0.000000001) {
            let slow: f64 = 1.0;
            if (slowTimer > 0.0) { slow = 0.55; }
            let speedBase = speed * (1.0 + 0.25 * (<f64>absorbed / totalAll));
            let speedNow = speedBase * slow;
            let bestLane = -1;
            let bestTtl: f64 = 1000000000.0;
            for (let lane = 0; lane < laneCount; lane++) {
                if (head[lane] >= total[lane]) { continue; }
                if (t < readyAt[lane] - 0.000000001) { continue; }
                let ttl = dist[lane] / speedBase;
                if (ttl < bestTtl) {
                    bestTtl = ttl;
                    bestLane = lane;
                }
            }
            if (bestLane >= 0 && bestTtl <= 1.05) {
                let leadCode = q[bestLane * MAX_QUEUE + head[bestLane]];
                let leadKind = (leadCode >> 3) & 7;
                let j = leadCode & 7;
                if (leadKind == KIND_WILDCARD) { j = 0; }
                let candLane = -1;
                let candDist = 1000000000.0;
                for (let lane = 0; lane < laneCount; lane++) {
                    if (head[lane] >= total[lane]) { continue; }
                    let c = q[lane * MAX_QUEUE + head[lane]];
                    let k = (c >> 3) & 7;
                    let accepts = false;
                    if (k == KIND_WILDCARD) {
                        accepts = true;
                    } else if ((k == KIND_NORMAL || k == KIND_VEILED || k == KIND_CURSED) && (c & 7) == j) {
                        accepts = true;
                    }
                    if (!accepts) { continue; }
                    if (dist[lane] < candDist) {
                        candDist = dist[lane];
                        candLane = lane;
                    }
                }
                if (candLane < 0) { return false; }
                let code = q[candLane * MAX_QUEUE + head[candLane]];
                let kind = (code >> 3) & 7;
                let margin = dist[candLane] / speedNow;
                if (margin < minMargin) { minMargin = margin; }
                lastTap = t;
                let strike = false;
                if (kind == KIND_VEILED && (code & 64) == 0) {
                    q[candLane * MAX_QUEUE + head[candLane]] = code | 64;
                    combo += 1;
                    strike = true;
                } else if (kind == KIND_CURSED && ((code >> 6) & 3) < 2) {
                    q[candLane * MAX_QUEUE + head[candLane]] = code + 64;
                    combo += 1;
                    strike = true;
                }
                if (!strike) {
                    combo += 1;
                    absorbed += 1;
                    // Ecto-burst slow-mo at every 10-combo absorb (manifest no longer suppresses it).
                    if (combo % 10 == 0) {
                        slowTimer = 1.35;
                    }
                    head[candLane] += 1;
                    if (head[candLane] < total[candLane]) {
                        let nextCode = q[candLane * MAX_QUEUE + head[candLane]];
                        let nextKind = (nextCode >> 3) & 7;
                        let gap: f64 = 0.17;
                        if (nextKind == KIND_VEILED) { gap = 0.24; }
                        else if (nextKind == KIND_CURSED) { gap = 0.28; }
                        dist[candLane] += gap;
                        readyAt[candLane] = t + 0.16;
                    } else {
                        dist[candLane] = 0.0;
                    }
                    let allDone = true;
                    for (let lane = 0; lane < laneCount; lane++) {
                        if (head[lane] < total[lane]) { allDone = false; }
                    }
                    if (allDone) { return minMargin >= 0.35; }
                }
            }
        }
        if (startDelay > 0.0) {
            let nextStart = startDelay - dt;
            if (nextStart > 0.0) { startDelay = nextStart; } else { startDelay = 0.0; }
            t += dt;
            continue;
        }
        let slow2: f64 = 1.0;
        if (slowTimer > 0.0) {
            let nt = slowTimer - dt;
            if (nt > 0.0) { slowTimer = nt; } else { slowTimer = 0.0; }
            slow2 = 0.55;
        }
        let speedNow2 = speed * (1.0 + 0.25 * (<f64>absorbed / totalAll)) * slow2;
        for (let lane = 0; lane < laneCount; lane++) {
            if (head[lane] >= total[lane]) { continue; }
            dist[lane] -= speedNow2 * dt;
            if (dist[lane] <= 0.0) { return false; }
        }
        t += dt;
    }
    return false;
}

function buildDailyQueues(seed: i32): SeedQueues {
    let rng = new SeedRng(seed);
    let out = new SeedQueues();
    for (let attempt = 0; attempt < SEED_MAX_ATTEMPTS; attempt++) {
        let cand = generateSeedCandidate(rng, 12, 4, 3, 1, 2, 0);
        out.a = cand.a;
        out.b = cand.b;
        if (seedCandidatePasses(cand.a, cand.b, 0.104)) { return out; }
    }
    return out;
}

function buildWeeklyQueues(seed: i32): SeedQueues {
    let mod = ((seed % 4) + 4) % 4;
    let veiled = 4;
    let cursed = 2;
    let wild = 3;
    let speed: f64 = 0.132;
    if (mod == 1) {
        veiled = 9;
        cursed = 4;
        wild = 2;
        speed = 0.106;
    } else if (mod == 2) {
        veiled = 4;
        cursed = 2;
        wild = 7;
        speed = 0.118;
    } else if (mod == 3) {
        veiled = 4;
        cursed = 9;
        wild = 2;
        speed = 0.100;
    }
    let rng = new SeedRng(seed);
    let out = new SeedQueues();
    for (let attempt = 0; attempt < SEED_MAX_ATTEMPTS; attempt++) {
        let cand = generateSeedCandidate(rng, 18, 5, veiled, cursed, wild, mod + 1);
        out.a = cand.a;
        out.b = cand.b;
        if (seedCandidatePasses(cand.a, cand.b, speed)) { return out; }
    }
    return out;
}

export function dailyQueueA(seed: i32): string {
    return buildDailyQueues(seed).a;
}

export function dailyQueueB(seed: i32): string {
    return buildDailyQueues(seed).b;
}

export function weeklyQueueA(seed: i32): string {
    return buildWeeklyQueues(seed).a;
}

export function weeklyQueueB(seed: i32): string {
    return buildWeeklyQueues(seed).b;
}

export class Sim {
    levelIndex: i32 = 0;
    mode: i32 = MODE_CAMPAIGN;
    weekMod: i32 = 0;
    seed: i32 = 0;
    endlessGen: StaticArray<i32> = new StaticArray<i32>(2);

    // Per-lane queues and progress. Index 0 = outer, index 1 = inner.
    queueA: StaticArray<i32> = new StaticArray<i32>(MAX_QUEUE);
    queueB: StaticArray<i32> = new StaticArray<i32>(MAX_QUEUE);
    total: StaticArray<i32> = new StaticArray<i32>(2);
    head: StaticArray<i32> = new StaticArray<i32>(2);
    leadDist: StaticArray<f32> = new StaticArray<f32>(2);

    laneCount: i32 = 1;
    practice: bool = false;

    speed: f32 = 0.085;
    speedNow: f32 = 0.085;
    slowTimer: f32 = 0.0;
    startDelay: f32 = 0.85;
    elapsed: f32 = 0.0;
    time: f32 = 0.0;

    state: i32 = STATE_PLAYING;
    stateTimer: f32 = 0.0;

    candlesMax: i32 = 3;
    candlesLeft: i32 = 3;
    candleGlow: StaticArray<f32> = new StaticArray<f32>(3);

    activeColors: i32 = 3;
    activeMask: i32 = 7;

    combo: i32 = 0;
    maxCombo: i32 = 0;
    wrongTaps: i32 = 0;
    absorbed: i32 = 0;
    score: i32 = 0;

    charges: StaticArray<i32> = new StaticArray<i32>(5);
    pulse: StaticArray<f32> = new StaticArray<f32>(5);

    flash: f32 = 0.0;
    wrongFlash: f32 = 0.0;
    wrongEmitter: i32 = -1;
    ghostPop: f32 = 0.0;
    crackFlash: f32 = 0.0;
    burstCount: i32 = 0;
    resFlash: f32 = 0.0;
    shake: f32 = 0.0;
    lastResonant: bool = false;
    lastLane: i32 = LANE_OUTER;

    // Pending feedback for the host layer (audio/haptics).
    sfx: i32 = 0;
    sfxHue: i32 = 0;
    sfxTier: i32 = 0;
    haptic: i32 = 0;

    // Flight projectiles (absorbed orb flying to its emitter).
    flightOn: StaticArray<i32> = new StaticArray<i32>(MAX_FLIGHTS);
    flightT: StaticArray<f32> = new StaticArray<f32>(MAX_FLIGHTS);
    flightDur: StaticArray<f32> = new StaticArray<f32>(MAX_FLIGHTS);
    flightSX: StaticArray<f32> = new StaticArray<f32>(MAX_FLIGHTS);
    flightSY: StaticArray<f32> = new StaticArray<f32>(MAX_FLIGHTS);
    flightSZ: StaticArray<f32> = new StaticArray<f32>(MAX_FLIGHTS);
    flightTX: StaticArray<f32> = new StaticArray<f32>(MAX_FLIGHTS);
    flightTY: StaticArray<f32> = new StaticArray<f32>(MAX_FLIGHTS);
    flightTZ: StaticArray<f32> = new StaticArray<f32>(MAX_FLIGHTS);
    flightHue: StaticArray<i32> = new StaticArray<i32>(MAX_FLIGHTS);

    private getQ(lane: i32, i: i32): i32 {
        if (lane == LANE_INNER) { return this.queueB[i]; }
        return this.queueA[i];
    }

    private setQ(lane: i32, i: i32, v: i32): void {
        if (lane == LANE_INNER) {
            this.queueB[i] = v;
            return;
        }
        this.queueA[i] = v;
    }

    private parseQueue(lane: i32, q: string): i32 {
        let n = <i32>q.length;
        if (n > MAX_QUEUE) { n = MAX_QUEUE; }
        for (let i = 0; i < n; i++) {
            let ch = <i32>q.charCodeAt(i);
            let code = 0;
            if (ch >= 48 && ch <= 52) {
                code = ch - 48;
            } else if (ch >= 65 && ch <= 69) {
                code = (ch - 65) | (KIND_VEILED << 3);
            } else if (ch >= 70 && ch <= 74) {
                code = (ch - 70) | (KIND_CURSED << 3);
            } else if (ch == 42) {
                code = KIND_WILDCARD << 3;
            } else {
                code = 0;
            }
            this.setQ(lane, i, code);
        }
        return n;
    }

    private resetPlay(speedVal: f32, colors: i32, candles: i32): void {
        this.head[LANE_OUTER] = 0;
        this.head[LANE_INNER] = 0;
        this.leadDist[LANE_OUTER] = LEAD_START;
        this.leadDist[LANE_INNER] = LEAD_START;

        this.practice = false;
        this.speed = speedVal;
        this.speedNow = speedVal;
        this.slowTimer = 0.0;
        this.startDelay = 0.85;
        this.elapsed = 0.0;
        this.state = STATE_PLAYING;
        this.stateTimer = 0.0;

        this.candlesMax = candles;
        this.candlesLeft = candles;
        for (let c = 0; c < 3; c++) {
            this.candleGlow[c] = c < this.candlesLeft ? 1.0 : 0.0;
        }

        this.activeColors = colors;
        this.activeMask = (1 << colors) - 1;

        this.combo = 0;
        this.maxCombo = 0;
        this.wrongTaps = 0;
        this.absorbed = 0;
        this.score = 0;
        for (let j = 0; j < 5; j++) {
            this.charges[j] = 0;
            this.pulse[j] = 0.0;
        }
        this.flash = 0.0;
        this.wrongFlash = 0.0;
        this.wrongEmitter = -1;
        this.ghostPop = 0.0;
        this.crackFlash = 0.0;
        this.burstCount = 0;
        this.resFlash = 0.0;
        this.shake = 0.0;
        this.lastResonant = false;
        this.lastLane = LANE_OUTER;
        for (let f = 0; f < MAX_FLIGHTS; f++) {
            this.flightOn[f] = 0;
        }
        this.sfx = 0;
        this.sfxHue = 0;
        this.sfxTier = 0;
        this.haptic = 0;
        this.endlessGen[LANE_OUTER] = 0;
        this.endlessGen[LANE_INNER] = 0;
    }

    loadLevel(index: i32): void {
        if (index < 0) { index = 0; }
        if (index >= LEVEL_COUNT) { index = LEVEL_COUNT - 1; }
        this.levelIndex = index;
        this.mode = MODE_CAMPAIGN;
        this.weekMod = 0;
        this.seed = 0;

        let na = this.parseQueue(LANE_OUTER, LEVEL_QUEUES_A[index]);
        let nb = this.parseQueue(LANE_INNER, LEVEL_QUEUES_B[index]);
        this.total[LANE_OUTER] = na;
        this.total[LANE_INNER] = nb;
        this.laneCount = nb > 0 ? 2 : 1;
        this.resetPlay(LEVEL_SPEEDS[index], LEVEL_COLORS[index], LEVEL_CANDLES[index]);
    }

    startDaily(seed: i32): void {
        let q = buildDailyQueues(seed);
        this.levelIndex = 0;
        this.mode = MODE_DAILY;
        this.weekMod = 0;
        this.seed = seed;
        let na = this.parseQueue(LANE_OUTER, q.a);
        let nb = this.parseQueue(LANE_INNER, q.b);
        this.total[LANE_OUTER] = na;
        this.total[LANE_INNER] = nb;
        this.laneCount = 2;
        this.resetPlay(0.104, 4, 3);
    }

    startWeekly(seed: i32): void {
        let mod = ((seed % 4) + 4) % 4;
        let q = buildWeeklyQueues(seed);
        this.levelIndex = 0;
        this.mode = MODE_WEEKLY;
        this.weekMod = mod;
        this.seed = seed;
        let na = this.parseQueue(LANE_OUTER, q.a);
        let nb = this.parseQueue(LANE_INNER, q.b);
        this.total[LANE_OUTER] = na;
        this.total[LANE_INNER] = nb;
        this.laneCount = 2;
        let sp: f32 = 0.132;
        if (mod == 1) { sp = 0.106; }
        else if (mod == 2) { sp = 0.118; }
        else if (mod == 3) { sp = 0.100; }
        this.resetPlay(sp, 5, 3);
    }

    startEndless(seed: i32): void {
        this.levelIndex = 0;
        this.mode = MODE_ENDLESS;
        this.weekMod = 0;
        this.seed = seed;
        this.laneCount = 2;
        this.total[LANE_OUTER] = 0;
        this.total[LANE_INNER] = 0;
        this.resetPlay(0.088, 3, 3);
        this.endlessAppend(LANE_OUTER, 48, 2, 0);
        this.endlessAppend(LANE_INNER, 48, 2, 0);
    }

    private endlessAppend(lane: i32, target: i32, forcedNormal: i32, gen: i32): void {
        if (this.total[lane] >= target) { return; }
        let rng = new SeedRng(this.seed + lane * 7919 + gen * 104729);

        let a = this.absorbed;
        let ta = a;
        if (ta > 32) { ta = 32; }
        // Eased special ramp: veiled/wild lead early, cursed wakes with 4 colors at 10 absorbed.
        let pv = 70 + (110 * ta) / 32;
        let pw = 35 + (45 * ta) / 32;
        let pc = 0;
        if (a >= 10) {
            let tb = a - 10;
            if (tb > 24) { tb = 24; }
            pc = 25 + (80 * tb) / 24;
        }

        let totalNow = this.total[lane];
        let specialRun = 0;
        let normalsRun = 0;
        let scan = totalNow - 1;
        while (scan >= 0) {
            let code = this.getQ(lane, scan);
            let k = (code >> 3) & 7;
            if (k == KIND_NORMAL) {
                if (specialRun > 0) { break; }
                normalsRun += 1;
            } else {
                if (normalsRun > 0) { break; }
                specialRun += 1;
            }
            scan -= 1;
        }
        let lastKind = KIND_NORMAL;
        if (totalNow > 0) {
            let lastCode = this.getQ(lane, totalNow - 1);
            lastKind = (lastCode >> 3) & 7;
        }
        let last0 = -1;
        let last1 = -1;
        let nlast = 0;
        scan = totalNow - 1;
        while (scan >= 0 && nlast < 2) {
            let code = this.getQ(lane, scan);
            let k = (code >> 3) & 7;
            if (k != KIND_WILDCARD) {
                if (nlast == 0) { last0 = code & 7; } else { last1 = code & 7; }
                nlast += 1;
            }
            scan -= 1;
        }

        let appended = 0;
        while (this.total[lane] < target) {
            let type = KIND_NORMAL;
            if (appended >= forcedNormal && specialRun < 2) {
                let roll = rng.int(1000);
                if (roll < pv) { type = KIND_VEILED; }
                else if (roll < pv + pw) { type = KIND_WILDCARD; }
                else if (roll < pv + pw + pc) { type = KIND_CURSED; }
                // Wave cadence: after five plain orbs the next beat tolls a special.
                if (type == KIND_NORMAL && normalsRun >= 5) {
                    let toll = rng.int(1000);
                    if (toll < pv) { type = KIND_VEILED; }
                    else if (toll < pv + pw) { type = KIND_WILDCARD; }
                    else if (toll < pv + pw + pc) { type = KIND_CURSED; }
                    else { type = KIND_WILDCARD; }
                }
            }
            // Smooth the gauntlet: two cursed leads never stack back to back.
            if (type == KIND_CURSED && lastKind == KIND_CURSED) { type = KIND_VEILED; }
            let colors = this.activeColors;
            let valid = 0;
            for (let h = 0; h < colors; h++) {
                if (nlast >= 2 && last0 == h && last1 == h) { continue; }
                valid += 1;
            }
            let pick = rng.int(valid);
            let hue = 0;
            for (let h = 0; h < colors; h++) {
                if (nlast >= 2 && last0 == h && last1 == h) { continue; }
                if (pick == 0) { hue = h; break; }
                pick -= 1;
            }
            let code = hue;
            if (type == KIND_WILDCARD) { code = KIND_WILDCARD << 3; }
            else if (type == KIND_VEILED) { code = hue | (KIND_VEILED << 3); }
            else if (type == KIND_CURSED) { code = hue | (KIND_CURSED << 3); }
            this.setQ(lane, this.total[lane], code);
            this.total[lane] += 1;
            if (type != KIND_NORMAL) {
                specialRun += 1;
                normalsRun = 0;
            } else {
                specialRun = 0;
                normalsRun += 1;
            }
            lastKind = type;
            if (type != KIND_WILDCARD) {
                last1 = last0;
                last0 = hue;
                nlast += 1;
            }
            appended += 1;
        }
    }

    private endlessRefill(lane: i32): void {
        let rem = this.total[lane] - this.head[lane];
        if (rem >= 24) { return; }
        if (this.head[lane] > 0) {
            for (let i = 0; i < rem; i++) {
                let code = this.getQ(lane, this.head[lane] + i);
                this.setQ(lane, i, code);
            }
            this.head[lane] = 0;
            this.total[lane] = rem;
        }
        this.endlessGen[lane] += 1;
        this.endlessAppend(lane, 48, 1, this.endlessGen[lane]);
    }

    levelName(): string {
        if (this.mode == MODE_DAILY) { return "Daily Séance"; }
        if (this.mode == MODE_WEEKLY) { return "Weekly Haunt"; }
        if (this.mode == MODE_ENDLESS) { return "Midnight Loop"; }
        return LEVEL_NAMES[this.levelIndex];
    }

    // ---- per-lane queries

    laneTotal(lane: i32): i32 {
        if (lane < 0 || lane > 1) { return 0; }
        return this.total[lane];
    }

    laneHead(lane: i32): i32 {
        if (lane < 0 || lane > 1) { return 0; }
        return this.head[lane];
    }

    laneLeadDist(lane: i32): f32 {
        if (lane < 0 || lane > 1) { return 0.0; }
        return this.leadDist[lane];
    }

    laneActive(lane: i32): bool {
        if (lane < 0 || lane >= this.laneCount) { return false; }
        return this.head[lane] < this.total[lane];
    }

    leadCode(lane: i32): i32 {
        if (!this.laneActive(lane)) { return -1; }
        return this.getQ(lane, this.head[lane]);
    }

    leadHue(lane: i32): i32 {
        let code = this.leadCode(lane);
        if (code < 0) { return -1; }
        return code & 7;
    }

    leadKind(lane: i32): i32 {
        let code = this.leadCode(lane);
        if (code < 0) { return -1; }
        return (code >> 3) & 7;
    }

    leadHits(lane: i32): i32 {
        let code = this.leadCode(lane);
        if (code < 0) { return 0; }
        return (code >> 6) & 3;
    }

    leadCracked(lane: i32): bool {
        let code = this.leadCode(lane);
        if (code < 0) { return false; }
        return ((code >> 6) & 3) != 0;
    }

    laneAccepts(lane: i32, j: i32): bool {
        if (j < 0 || j >= 5) { return false; }
        if (!this.emitterActive(j)) { return false; }
        if (lane < 0 || lane >= this.laneCount) { return false; }
        if (this.head[lane] >= this.total[lane]) { return false; }
        let code = this.getQ(lane, this.head[lane]);
        let kind = (code >> 3) & 7;
        if (kind == KIND_WILDCARD) { return true; }
        if (kind == KIND_NORMAL || kind == KIND_VEILED || kind == KIND_CURSED) {
            return (code & 7) == j;
        }
        return false;
    }

    leadRes(lane: i32): bool {
        if (!this.laneActive(lane)) { return false; }
        return this.leadDist[lane] <= RES_DIST;
    }

    emitterActive(j: i32): bool {
        if (j < 0 || j >= 5) { return false; }
        return ((this.activeMask >> j) & 1) != 0;
    }

    comboMult(): f32 {
        let c = this.combo - 1;
        if (c < 0) { c = 0; }
        if (c > 40) { c = 40; }
        return 1.0 + 0.1 * <f32>c;
    }

    progress(): f32 {
        if (this.mode == MODE_ENDLESS) { return 1.0; }
        let sumHead = this.head[LANE_OUTER] + this.head[LANE_INNER];
        let sumTotal = this.total[LANE_OUTER] + this.total[LANE_INNER];
        if (sumTotal <= 0) { return 1.0; }
        return <f32>sumHead / <f32>sumTotal;
    }

    remainingKind(kind: i32): i32 {
        let n = 0;
        for (let lane = 0; lane < this.laneCount; lane++) {
            let total = this.total[lane];
            let head = this.head[lane];
            for (let i = head; i < total; i++) {
                let code = this.getQ(lane, i);
                if (((code >> 3) & 7) == kind) { n += 1; }
            }
        }
        return n;
    }

    starsEarned(): i32 {
        if (this.state != STATE_WON) { return 0; }
        let lost = this.candlesMax - this.candlesLeft;
        if (lost == 0 && this.wrongTaps == 0) { return 3; }
        if (lost <= 1) { return 2; }
        return 1;
    }

    // ---- events

    private win(): void {
        this.state = STATE_WON;
        this.stateTimer = 0.0;
        this.flash = 0.55;
        this.ghostPop = 1.0;
        this.sfx = 7;
        this.haptic = 8;
    }

    private lose(): void {
        this.state = STATE_LOST;
        this.stateTimer = 0.0;
        this.sfx = 8;
        this.haptic = 9;
    }

    private spawnFlight(fromX: f32, fromY: f32, fromZ: f32, j: i32): void {
        let slot = -1;
        for (let f = 0; f < MAX_FLIGHTS; f++) {
            if (this.flightOn[f] == 0) { slot = f; break; }
        }
        if (slot < 0) { slot = 0; }
        this.flightOn[slot] = 1;
        this.flightT[slot] = 0.0;
        this.flightDur[slot] = 0.24;
        this.flightSX[slot] = fromX;
        this.flightSY[slot] = fromY;
        this.flightSZ[slot] = fromZ;
        this.flightTX[slot] = emitterX(j);
        this.flightTY[slot] = 0.30;
        this.flightTZ[slot] = emitterZ(j);
        this.flightHue[slot] = j;
    }

    // Tap emitter vessel j (0..4).
    tapEmitter(j: i32): void {
        if (this.state != STATE_PLAYING) { return; }
        if (this.startDelay > 0.0) { return; }
        if (j < 0 || j >= 5) { return; }
        if (!this.emitterActive(j)) { return; }

        // Collect candidate lanes whose lead accepts j.
        let has0 = false;
        let has1 = false;
        for (let lane = 0; lane < this.laneCount; lane++) {
            if (!this.laneAccepts(lane, j)) { continue; }
            if (lane == LANE_OUTER) { has0 = true; } else { has1 = true; }
        }

        if (!has0 && !has1) {
            // Wrong tap: no candle loss.
            this.wrongTaps += 1;
            this.combo = 0;
            this.wrongFlash = 1.0;
            this.wrongEmitter = j;
            this.pulse[j] = 0.35;
            if (this.shake < 0.35) { this.shake = 0.35; }
            this.sfx = 5;
            this.sfxHue = 0;
            this.sfxTier = 0;
            this.haptic = 6;
            this.lastResonant = false;
            return;
        }

        // Pick the more urgent candidate (smaller leadDist; tie -> outer).
        let lane = LANE_OUTER;
        if (has0 && has1) {
            lane = this.leadDist[LANE_INNER] < this.leadDist[LANE_OUTER] ? LANE_INNER : LANE_OUTER;
        } else if (has1) {
            lane = LANE_INNER;
        }
        this.lastLane = lane;

        let code = this.getQ(lane, this.head[lane]);
        let hue = code & 7;
        let kind = (code >> 3) & 7;

        if (kind == KIND_VEILED && (code & 64) == 0) {
            // Crack the shell: first of two hits.
            this.setQ(lane, this.head[lane], code | 64);
            this.crackFlash = 1.0;
            this.combo += 1;
            if (this.combo > this.maxCombo) { this.maxCombo = this.combo; }
            let mult = this.comboMult();
            this.score += <i32>Math.round(40.0 * <f64>mult);
            this.pulse[j] = 0.55;
            if (this.flash < 0.12) { this.flash = 0.12; }
            if (this.ghostPop < 0.25) { this.ghostPop = 0.25; }
            this.sfx = 3;
            this.sfxHue = j;
            this.sfxTier = 0;
            this.haptic = 4;
            this.lastResonant = false;
            return;
        }

        if (kind == KIND_CURSED) {
            if (((code >> 6) & 3) < 2) {
                // Strike the iron shell: first or second of three hits.
                this.setQ(lane, this.head[lane], code + 64);
                this.crackFlash = 1.0;
                this.combo += 1;
                if (this.combo > this.maxCombo) { this.maxCombo = this.combo; }
                let mult = this.comboMult();
                this.score += <i32>Math.round(35.0 * <f64>mult);
                this.pulse[j] = 0.55;
                if (this.flash < 0.12) { this.flash = 0.12; }
                if (this.ghostPop < 0.25) { this.ghostPop = 0.25; }
                this.sfx = 3;
                this.sfxHue = j;
                this.sfxTier = 0;
                this.haptic = 4;
                this.lastResonant = false;
                return;
            }
        }

        this.absorb(lane, j, kind);
    }

    private absorb(lane: i32, j: i32, kind: i32): void {
        let wildcard = kind == KIND_WILDCARD;
        let resonant = this.leadRes(lane);

        let angle = GATE_A + this.leadDist[lane];
        let rad = lane == LANE_INNER ? INNER_R : RAIL_R;
        let y0 = lane == LANE_INNER ? INNER_ORB_Y : ORB_Y;
        let fromX = rad * <f32>Math.cos(angle);
        let fromZ = rad * <f32>Math.sin(angle);
        let fromY = y0 + 0.028 * <f32>Math.sin(this.time * 2.0);

        this.combo += 1;
        if (this.combo > this.maxCombo) { this.maxCombo = this.combo; }
        let mult = this.comboMult();
        let base = (wildcard || kind == KIND_CURSED) ? 150 : 100;
        let gain: f32 = resonant ? 1.5 : 1.0;
        this.score += <i32>Math.round(<f64>(<f32>base * mult * gain));
        this.absorbed += 1;
        if (this.mode == MODE_ENDLESS) {
            if (this.absorbed >= 28) {
                this.activeColors = 5;
                this.activeMask = 31;
            } else if (this.absorbed >= 10 && this.activeColors < 4) {
                this.activeColors = 4;
                this.activeMask = 15;
            }
        }
        this.lastResonant = resonant;

        this.spawnFlight(fromX, fromY, fromZ, j);

        if (this.pulse[j] < 0.95) { this.pulse[j] = 0.95; }
        this.charges[j] += 1;
        let tier = (this.combo - 1) / 6;
        if (tier > 4) { tier = 4; }

        this.sfx = wildcard ? 2 : 1;
        this.sfxHue = j;
        this.sfxTier = tier;
        this.haptic = this.combo >= 24 ? 3 : (this.combo >= 8 ? 2 : 1);
        if (resonant) {
            this.resFlash = 1.0;
            this.haptic = 11;
        }

        this.flash += 0.085 + 0.02 * <f32>tier;
        if (resonant) { this.flash += 0.04; }
        if (this.flash > 0.7) { this.flash = 0.7; }
        this.ghostPop += resonant ? 0.36 : 0.30;
        if (this.ghostPop > 1.0) { this.ghostPop = 1.0; }

        // Vessel fills: every 5 absorbed orbs of a color manifests a burst.
        // Payout tracks the combo and gains a resonance tithe so late streaks feel richer.
        if (this.charges[j] >= 5) {
            this.charges[j] = 0;
            let manifestBonus = <i32>Math.round(<f64>(250.0 * mult));
            if (resonant) { manifestBonus += 100; }
            this.score += manifestBonus;
            this.pulse[j] = 1.8;
            if (this.flash < 0.42) { this.flash = 0.42; }
            this.ghostPop = 1.0;
            this.sfx = 4;
            this.sfxHue = j;
            this.sfxTier = 0;
            this.haptic = 5;
        }

        // Every 10-combo: ecto burst slows the rail briefly, even when a manifest lands
        // on the same beat (the burst cue takes precedence, manifest crest still fires).
        if (this.combo % 10 == 0) {
            this.slowTimer = 1.35;
            this.burstCount += 1;
            this.score += 150;
            if (this.flash < 0.30) { this.flash = 0.30; }
            this.ghostPop = 1.0;
            this.sfx = 10;
            this.haptic = 12;
        }

        // Advance this lane only.
        this.head[lane] += 1;
        if (this.mode == MODE_ENDLESS) { this.endlessRefill(lane); }
        if (this.head[lane] < this.total[lane]) {
            let nextCode = this.getQ(lane, this.head[lane]);
            let nextKind = (nextCode >> 3) & 7;
            let gap = GAP_NORMAL;
            if (nextKind == KIND_VEILED) { gap = GAP_VEILED; }
            else if (nextKind == KIND_CURSED) { gap = GAP_CURSED; }
            this.leadDist[lane] += gap;
            if (this.leadDist[lane] > MAX_LEAD) { this.leadDist[lane] = MAX_LEAD; }
        }

        // Win when every lane is finished (endless never wins).
        if (this.mode != MODE_ENDLESS) {
            let allDone = true;
            for (let l = 0; l < this.laneCount; l++) {
                if (this.head[l] < this.total[l]) { allDone = false; }
            }
            if (allDone) { this.win(); }
        }
    }

    private missLane(lane: i32): void {
        this.lastLane = lane;
        if (this.practice) {
            // Tutorial safety net: spirit returns for another pass, no penalty.
            this.leadDist[lane] = 0.85;
            return;
        }
        this.candlesLeft -= 1;
        this.combo = 0;
        this.wrongEmitter = -1;
        this.shake = 1.0;
        if (this.candlesLeft <= 0) {
            this.candlesLeft = 0;
            this.lose();
            return;
        }
        this.sfx = 6;
        this.haptic = 7;
        this.flash = 0.0;
        // Keep the SAME lead orb; spirit returns for another pass with a breath of
        // recovery slow-mo so one slip never cascades into a lost run.
        this.leadDist[lane] = 0.85;
        let mercy: f32 = 0.55;
        if (this.candlesLeft == 1) { mercy = 0.75; }
        if (this.slowTimer < mercy) { this.slowTimer = mercy; }
    }

    tick(dt: f32): void {
        if (dt < 0.0) { dt = 0.0; }
        if (dt > 0.05) { dt = 0.05; }
        this.time += dt;
        if (this.state == STATE_PLAYING) {
            this.elapsed += dt;
        } else {
            this.stateTimer += dt;
        }

        // Decay feedback timers.
        this.flash = this.flash * <f32>Math.max(0.0, 1.0 - <f64>dt * 4.2);
        if (this.flash < 0.001) { this.flash = 0.0; }
        this.wrongFlash = this.wrongFlash * <f32>Math.max(0.0, 1.0 - <f64>dt * 5.0);
        if (this.wrongFlash < 0.001) { this.wrongFlash = 0.0; }
        this.crackFlash = this.crackFlash * <f32>Math.max(0.0, 1.0 - <f64>dt * 6.0);
        if (this.crackFlash < 0.001) { this.crackFlash = 0.0; }
        this.ghostPop = this.ghostPop * <f32>Math.max(0.0, 1.0 - <f64>dt * 3.2);
        if (this.ghostPop < 0.001) { this.ghostPop = 0.0; }
        this.resFlash = this.resFlash * <f32>Math.max(0.0, 1.0 - <f64>dt * 4.5);
        if (this.resFlash < 0.001) { this.resFlash = 0.0; }
        this.shake = this.shake * <f32>Math.max(0.0, 1.0 - <f64>dt * 5.0);
        if (this.shake < 0.001) { this.shake = 0.0; }
        for (let j = 0; j < 5; j++) {
            this.pulse[j] = this.pulse[j] * <f32>Math.max(0.0, 1.0 - <f64>dt * 4.5);
            if (this.pulse[j] < 0.001) { this.pulse[j] = 0.0; }
        }

        // Candle glow eases toward its target.
        for (let c = 0; c < 3; c++) {
            let target: f32 = this.state == STATE_LOST ? 0.0 : (c < this.candlesLeft ? 1.0 : 0.0);
            if (c == 2 && this.state == STATE_LOST && this.candlesLeft == 0) { target = 0.0; }
            let cur = this.candleGlow[c];
            if (cur < target) {
                cur += dt * 2.5;
                if (cur > target) { cur = target; }
            } else if (cur > target) {
                cur -= dt * 3.0;
                if (cur < target) { cur = target; }
            }
            this.candleGlow[c] = cur;
        }

        // Flight projectiles.
        for (let f = 0; f < MAX_FLIGHTS; f++) {
            if (this.flightOn[f] != 0) {
                this.flightT[f] += dt / this.flightDur[f];
                if (this.flightT[f] >= 1.0) {
                    this.flightOn[f] = 0;
                }
            }
        }

        if (this.state != STATE_PLAYING) {
            this.speedNow = 0.0;
            return;
        }

        if (this.startDelay > 0.0) {
            this.startDelay -= dt;
            if (this.startDelay < 0.0) { this.startDelay = 0.0; }
            this.speedNow = 0.0;
            return;
        }

        let slow: f32 = 1.0;
        if (this.slowTimer > 0.0) {
            this.slowTimer -= dt;
            if (this.slowTimer < 0.0) { this.slowTimer = 0.0; }
            slow = 0.55;
        }

        let ramp: f32 = 1.0;
        if (this.mode == MODE_ENDLESS) {
            let add = <f32>this.absorbed * 0.012;
            if (add > 0.80) { add = 0.80; }
            ramp = 1.0 + add;
        } else {
            let totalAll = this.total[LANE_OUTER] + this.total[LANE_INNER];
            ramp = 1.0 + 0.25 * (<f32>this.absorbed / <f32>Math.max(totalAll, 1));
        }
        this.speedNow = this.speed * ramp * slow;

        for (let lane = 0; lane < this.laneCount; lane++) {
            if (!this.laneActive(lane)) { continue; }
            this.leadDist[lane] -= this.speedNow * dt;
            if (this.leadDist[lane] <= 0.0) {
                this.missLane(lane);
                if (this.state != STATE_PLAYING) { break; }
            }
        }
    }

    // ---- write render uniform orb arrays (pos x,y,z,radius / hue,flash,kind,lead)

    private writeLaneOrbs(
        pos: StaticArray<f32>,
        meta: StaticArray<f32>,
        lane: i32,
        start: i32,
    ): i32 {
        let count = start;
        let head = this.head[lane];
        let total = this.total[lane];
        let remaining = total - head;
        if (remaining <= 0) { return count; }
        let cap = lane == LANE_INNER ? 8 : 14;
        if (remaining > cap) { remaining = cap; }
        let rad = lane == LANE_INNER ? INNER_R : RAIL_R;
        let y0 = lane == LANE_INNER ? INNER_ORB_Y : ORB_Y;
        let leadFlag: f32 = lane == LANE_INNER ? 2.0 : 1.0;
        let laneBits = lane * 8;
        let d = this.leadDist[lane];
        for (let i = 0; i < remaining; i++) {
            if (d > ARC_LEN + 0.06) { break; }
            if (d > -0.35) {
                if (count >= MAX_ORBS) { break; }
                let code = this.getQ(lane, head + i);
                let hue = code & 7;
                let kind = (code >> 3) & 7;
                let hits = (code >> 6) & 3;
                let cracked = hits != 0;
                let a = GATE_A + d;
                let px = rad * <f32>Math.cos(a);
                let pz = rad * <f32>Math.sin(a);
                let py = y0 + 0.028 * <f32>Math.sin(<f64>(this.time * 2.0 + <f32>i * 0.7));
                let r: f32 = 0.072;
                if (kind == KIND_WILDCARD) { r = 0.084; }
                else if (kind == KIND_VEILED) { r = cracked ? 0.078 : 0.082; }
                else if (kind == KIND_CURSED) { r = 0.088; }
                let flash: f32 = i == 0 ? this.crackFlash : 0.0;
                let renderKind = 0;
                if (kind == KIND_WILDCARD) { renderKind = 3; }
                else if (kind == KIND_VEILED) { renderKind = cracked ? 2 : 1; }
                else if (kind == KIND_CURSED) { renderKind = 5 + hits; }
                let base = count * 4;
                pos[base] = px;
                pos[base + 1] = py;
                pos[base + 2] = pz;
                pos[base + 3] = r;
                meta[base] = <f32>hue;
                meta[base + 1] = flash;
                meta[base + 2] = <f32>(renderKind + laneBits);
                meta[base + 3] = i == 0 ? leadFlag : 0.0;
                count += 1;
            }
            // Distance to the next orb behind this one.
            let nextIndex = head + i + 1;
            if (nextIndex < total) {
                let nextCode = this.getQ(lane, nextIndex);
                let nextKind = (nextCode >> 3) & 7;
                if (nextKind == KIND_VEILED) { d += GAP_VEILED; }
                else if (nextKind == KIND_CURSED) { d += GAP_CURSED; }
                else { d += GAP_NORMAL; }
            }
        }
        return count;
    }

    writeOrbs(pos: StaticArray<f32>, meta: StaticArray<f32>): i32 {
        let count = this.writeLaneOrbs(pos, meta, LANE_OUTER, 0);
        if (this.laneCount > 1) {
            count = this.writeLaneOrbs(pos, meta, LANE_INNER, count);
        }
        for (let f = 0; f < MAX_FLIGHTS; f++) {
            if (this.flightOn[f] != 0 && count < MAX_ORBS) {
                let t = this.flightT[f];
                if (t < 0.0) { t = 0.0; }
                if (t > 1.0) { t = 1.0; }
                let e = t * t * (3.0 - 2.0 * t);
                let sx = this.flightSX[f];
                let sy = this.flightSY[f];
                let sz = this.flightSZ[f];
                let tx = this.flightTX[f];
                let ty = this.flightTY[f];
                let tz = this.flightTZ[f];
                let px = sx + (tx - sx) * e;
                let pz = sz + (tz - sz) * e;
                let arc = 0.42 * <f32>Math.sin(t * 3.14159265);
                let py = sy + (ty - sy) * e + arc;
                let r = 0.064 * (1.0 - 0.3 * t);
                let base = count * 4;
                pos[base] = px;
                pos[base + 1] = py;
                pos[base + 2] = pz;
                pos[base + 3] = r;
                meta[base] = <f32>this.flightHue[f];
                meta[base + 1] = 0.6;
                meta[base + 2] = 4.0;
                meta[base + 3] = 0.0;
                count += 1;
            }
        }
        return count;
    }
}
