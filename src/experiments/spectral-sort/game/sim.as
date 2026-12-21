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
export const ORB_Y: f32 = 0.194;
export const INNER_ORB_Y: f32 = 0.194;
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

// ---- Zuma gameplay constants (front-visible nested serpentine on the séance table).
export const MAX_CHAIN: i32 = 26;
export const PATH_SAMPLES: i32 = 512;
export const PATH_Y: f32 = 0.194;
// Four-lane front serpentine: outer arc (10deg -> 170deg), left hairpin,
// middle arc (164deg -> 16deg), right hairpin, inner arc (22deg -> 158deg),
// left hairpin, core arc (152deg -> 30deg). Total route ~14.53 world units.
export const PATH_OUTER_R: f32 = 1.74;
export const PATH_OUTER_A0: f32 = 0.17453293;
export const PATH_OUTER_A1: f32 = 2.96705973;
export const PATH_MID_R: f32 = 1.40;
export const PATH_MID_A0: f32 = 2.86233997;
export const PATH_MID_A1: f32 = 0.27925268;
export const PATH_INNER_R: f32 = 1.06;
export const PATH_INNER_A0: f32 = 0.38397244;
export const PATH_INNER_A1: f32 = 2.75762022;
export const PATH_CORE_R: f32 = 0.72;
export const PATH_CORE_A0: f32 = 2.65290046;
export const PATH_CORE_A1: f32 = 0.52359878;
// Cubic Bezier hairpin handles along the arc tangents.
export const PATH_HANDLE_12: f32 = 0.34;
export const PATH_HANDLE_23: f32 = 0.34;
export const PATH_HANDLE_34: f32 = 0.30;
// Chain spacing is logical: the path sampler stretches physical distance on
// foreshortened track sections so every orb lands the same number of apparent
// orb-diameters apart on screen (no bunching/interpenetration at hairpins).
export const SPACING: f32 = 0.230;
export const ORB_RADIUS: f32 = 0.072;
export const HIT_RADIUS: f32 = 0.144;
export const SHOOTER_X: f32 = 0.0;
export const SHOOTER_Y: f32 = 0.300;
export const SHOOTER_Z: f32 = 2.15;
export const SHOT_SPEED: f32 = 4.0;
export const SHOT_LIFE: f32 = 1.6;
export const FIRE_COOLDOWN: f32 = 0.16;
export const AIM_MAX: f32 = 1.308997;
export const TABLE_RADIUS: f32 = 2.40;
export const BREACH_REWIND: f32 = 1.8;
export const BREACH_GRACE: f32 = 0.8;
export const GRACE_SPEED: f32 = 0.5;
export const COMBO_TIME: f32 = 4.0;
export const CATCHUP_MULT: f32 = 3.0;
export const GAP_CLOSED_EPS: f32 = 0.004;
export const DAILY_SPEED: f32 = 0.25;
export const WEEKLY_SPEEDS: StaticArray<f32> = [0.28, 0.215, 0.255, 0.205];
export const ENDLESS_BASE_SPEED: f32 = 0.24;
export const ENDLESS_SPEED_RAMP: f32 = 0.012;
export const ENDLESS_RAMP_MAX: f32 = 0.8;
export const POP_BASE: i32 = 10;
export const BONUS_MATCH4: i32 = 50;
export const BONUS_MANIFEST: i32 = 120;
export const BONUS_CASCADE: i32 = 60;
export const BONUS_VEILED: i32 = 15;
export const BONUS_CURSED: i32 = 30;
export const BONUS_BURST: i32 = 150;
export const START_DELAY: f32 = 0.85;

// Linear map from legacy radial speed (rad/s) to world units/s.
export function speedFromRad(rad: f32): f32 {
    let r = rad;
    if (r < 0.07) { r = 0.07; }
    if (r > 0.195) { r = 0.195; }
    let span = <f32>0.22 / <f32>0.125;
    let out: f32 = <f32>0.20 + (r - <f32>0.07) * span;
    return out;
}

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
    // ---- mode / flow
    levelIndex: i32 = 0;
    mode: i32 = MODE_CAMPAIGN;
    weekMod: i32 = 0;
    seed: i32 = 0;
    seedState: f64 = 1.0;
    practice: bool = false;

    time: f32 = 0.0;
    elapsed: f32 = 0.0;
    startDelay: f32 = 0.0;
    state: i32 = STATE_PLAYING;
    stateTimer: f32 = 0.0;

    candlesMax: i32 = 3;
    candlesLeft: i32 = 3;
    candleGlow: StaticArray<f32> = new StaticArray<f32>(3);

    activeColors: i32 = 3;
    activeMask: i32 = 7;

    // ---- path LUT (equal-arc Archimedean spiral around the cloche)
    pathX: StaticArray<f32> = new StaticArray<f32>(PATH_SAMPLES + 1);
    pathZ: StaticArray<f32> = new StaticArray<f32>(PATH_SAMPLES + 1);
    pathTX: StaticArray<f32> = new StaticArray<f32>(PATH_SAMPLES + 1);
    pathTZ: StaticArray<f32> = new StaticArray<f32>(PATH_SAMPLES + 1);
    pathLen: f32 = 0.0;
    pathForeshorten: f32 = 0.3605;
    pathReady: bool = false;

    // ---- orb queue / stream
    queue: StaticArray<i32> = new StaticArray<i32>(MAX_QUEUE);
    queueCount: i32 = 0;
    spawnIndex: i32 = 0;
    totalOrbs: i32 = 0;
    remainingOrbs: i32 = 0;

    // ---- active chain, index 0 = front (closest to veil well), tail last
    chainCount: i32 = 0;
    chainCode: StaticArray<i32> = new StaticArray<i32>(MAX_CHAIN);
    chainDist: StaticArray<f32> = new StaticArray<f32>(MAX_CHAIN);
    seamFlag: StaticArray<i32> = new StaticArray<i32>(MAX_CHAIN);
    flagScratch: StaticArray<i32> = new StaticArray<i32>(MAX_CHAIN);
    // Balls pushed off the tail of a full chain wait here to re-enter at the entrance.
    deferredCode: StaticArray<i32> = new StaticArray<i32>(MAX_QUEUE);
    deferredCount: i32 = 0;

    // ---- shooter / held orbs
    shooterX: f32 = SHOOTER_X;
    shooterY: f32 = SHOOTER_Y;
    shooterZ: f32 = SHOOTER_Z;
    aimAngle: f32 = 0.0;
    aimX: f32 = 0.0;
    aimZ: f32 = -1.0;
    heldHue: i32 = 0;
    nextHue: i32 = 0;
    hueCursor: i32 = 0;
    fireCooldown: f32 = 0.0;
    shotActive: bool = false;
    shotX: f32 = SHOOTER_X;
    shotZ: f32 = SHOOTER_Z;
    shotY: f32 = PATH_Y;
    shotHue: i32 = 0;
    shotT: f32 = 0.0;
    shotVX: f32 = 0.0;
    shotVZ: f32 = 0.0;

    // ---- aim guide (first collision or table edge along current aim)
    guideX: f32 = 0.0;
    guideZ: f32 = -1.0;
    guideDist: f32 = 0.0;
    guideHit: bool = false;

    // ---- scoring / combos
    combo: i32 = 0;
    maxCombo: i32 = 0;
    comboTimer: f32 = 0.0;
    score: i32 = 0;
    absorbed: i32 = 0;
    cleared: i32 = 0;
    poppedVeiled: i32 = 0;
    poppedWild: i32 = 0;
    poppedCursed: i32 = 0;
    burstCount: i32 = 0;
    shotsFired: i32 = 0;
    popsCount: i32 = 0;
    popsSinceShot: i32 = 0;
    wrongTaps: i32 = 0;

    // ---- speed / timers
    speedRad: f32 = 0.07;
    speed: f32 = 0.20;
    speedNow: f32 = 0.20;
    slowTimer: f32 = 0.0;
    graceTimer: f32 = 0.0;
    lastBreach: bool = false;

    // ---- feedback / events for the host layer
    flash: f32 = 0.0;
    wrongFlash: f32 = 0.0;
    wrongEmitter: i32 = -1;
    ghostPop: f32 = 0.0;
    crackFlash: f32 = 0.0;
    resFlash: f32 = 0.0;
    shake: f32 = 0.0;
    lastResonant: bool = false;
    lastManifest: bool = false;
    lastLane: i32 = LANE_OUTER;
    sfx: i32 = 0;
    sfxHue: i32 = 0;
    sfxTier: i32 = 0;
    haptic: i32 = 0;
    lastPopX: f32 = 0.0;
    lastPopZ: f32 = 0.0;
    lastPopCount: i32 = 0;
    lastGain: i32 = 0;
    charges: StaticArray<i32> = new StaticArray<i32>(5);
    pulse: StaticArray<f32> = new StaticArray<f32>(5);

    // ---- scratch for match resolution
    matchLo: i32 = 0;
    matchHi: i32 = 0;
    matchHue: i32 = 0;
    matchSize: i32 = 0;
    lastInsertIndex: i32 = 0;

    constructor() {
        this.ensurePath();
        this.loadLevel(0);
    }

    // ================================================================
    // Path LUT
    // ================================================================

    // Match the stage camera's vertical foreshortening so logical chain
    // spacing maps to uniform apparent spacing in either landscape or portrait.
    setPathView(aspect: f32): void {
        let t: f32 = (aspect - 0.95) / 0.4;
        if (t < 0.0) { t = 0.0; }
        if (t > 1.0) { t = 1.0; }
        let land: f32 = t * t * (3.0 - 2.0 * t);
        let roY: f32 = 4.773 + (1.86 - 4.773) * land;
        let roZ: f32 = 4.455 + (4.38 - 4.455) * land;
        let taY: f32 = 0.30 + (0.26 - 0.30) * land;
        let taZ: f32 = 0.38 + (0.24 - 0.38) * land;
        let dy: f32 = roY - taY;
        let dz: f32 = roZ - taZ;
        let len: f32 = <f32>Math.sqrt(<f64>(dy * dy + dz * dz));
        let k: f32 = len > 0.0001 ? dy / len : 0.3605;
        if (k < 0.18) { k = 0.18; }
        if (k > 1.0) { k = 1.0; }
        let dk: f32 = k - this.pathForeshorten;
        if (dk < 0.0) { dk = -dk; }
        if (dk > 0.004) {
            this.pathForeshorten = k;
            this.pathReady = false;
        }
    }

    private ensurePath(): void {
        if (this.pathReady) { return; }
        let narc: i32 = 256;
        let nbez: i32 = 128;
        let fine: i32 = narc * 4 + nbez * 3;
        let fx = new StaticArray<f32>(2049);
        let fz = new StaticArray<f32>(2049);
        let cum = new StaticArray<f32>(2049);
        // Arc 1 (outer) travels counter-clockwise to its left endpoint.
        let p1ex: f32 = PATH_OUTER_R * <f32>Math.cos(<f64>PATH_OUTER_A1);
        let p1ez: f32 = PATH_OUTER_R * <f32>Math.sin(<f64>PATH_OUTER_A1);
        let t1ex: f32 = -<f32>Math.sin(<f64>PATH_OUTER_A1);
        let t1ez: f32 = <f32>Math.cos(<f64>PATH_OUTER_A1);
        // Arc 2 (middle) travels clockwise from left to right.
        let p2sx: f32 = PATH_MID_R * <f32>Math.cos(<f64>PATH_MID_A0);
        let p2sz: f32 = PATH_MID_R * <f32>Math.sin(<f64>PATH_MID_A0);
        let t2sx: f32 = <f32>Math.sin(<f64>PATH_MID_A0);
        let t2sz: f32 = -<f32>Math.cos(<f64>PATH_MID_A0);
        let p2ex: f32 = PATH_MID_R * <f32>Math.cos(<f64>PATH_MID_A1);
        let p2ez: f32 = PATH_MID_R * <f32>Math.sin(<f64>PATH_MID_A1);
        let t2ex: f32 = <f32>Math.sin(<f64>PATH_MID_A1);
        let t2ez: f32 = -<f32>Math.cos(<f64>PATH_MID_A1);
        // Arc 3 (inner) travels counter-clockwise from right to left.
        let p3sx: f32 = PATH_INNER_R * <f32>Math.cos(<f64>PATH_INNER_A0);
        let p3sz: f32 = PATH_INNER_R * <f32>Math.sin(<f64>PATH_INNER_A0);
        let t3sx: f32 = -<f32>Math.sin(<f64>PATH_INNER_A0);
        let t3sz: f32 = <f32>Math.cos(<f64>PATH_INNER_A0);
        let p3ex: f32 = PATH_INNER_R * <f32>Math.cos(<f64>PATH_INNER_A1);
        let p3ez: f32 = PATH_INNER_R * <f32>Math.sin(<f64>PATH_INNER_A1);
        let t3ex: f32 = -<f32>Math.sin(<f64>PATH_INNER_A1);
        let t3ez: f32 = <f32>Math.cos(<f64>PATH_INNER_A1);
        // Arc 4 (core) travels clockwise from left to the veil basin.
        let p4sx: f32 = PATH_CORE_R * <f32>Math.cos(<f64>PATH_CORE_A0);
        let p4sz: f32 = PATH_CORE_R * <f32>Math.sin(<f64>PATH_CORE_A0);
        let t4sx: f32 = <f32>Math.sin(<f64>PATH_CORE_A0);
        let t4sz: f32 = -<f32>Math.cos(<f64>PATH_CORE_A0);
        // Hairpin Bezier controls along the arc endpoints' travel tangents.
        let b1x: f32 = p1ex + PATH_HANDLE_12 * t1ex;
        let b1z: f32 = p1ez + PATH_HANDLE_12 * t1ez;
        let b2x: f32 = p2sx - PATH_HANDLE_12 * t2sx;
        let b2z: f32 = p2sz - PATH_HANDLE_12 * t2sz;
        let c1x: f32 = p2ex + PATH_HANDLE_23 * t2ex;
        let c1z: f32 = p2ez + PATH_HANDLE_23 * t2ez;
        let c2x: f32 = p3sx - PATH_HANDLE_23 * t3sx;
        let c2z: f32 = p3sz - PATH_HANDLE_23 * t3sz;
        let d1x: f32 = p3ex + PATH_HANDLE_34 * t3ex;
        let d1z: f32 = p3ez + PATH_HANDLE_34 * t3ez;
        let d2x: f32 = p4sx - PATH_HANDLE_34 * t4sx;
        let d2z: f32 = p4sz - PATH_HANDLE_34 * t4sz;
        let seg1: i32 = narc;
        let seg2: i32 = narc + nbez;
        let seg3: i32 = narc * 2 + nbez;
        let seg4: i32 = narc * 2 + nbez * 2;
        let seg5: i32 = narc * 3 + nbez * 2;
        let seg6: i32 = narc * 3 + nbez * 3;
        let prevX: f32 = 0.0;
        let prevZ: f32 = 0.0;
        let acc: f32 = 0.0;
        let i = 0;
        while (i <= fine) {
            let x: f32 = 0.0;
            let z: f32 = 0.0;
            if (i <= seg1) {
                let t: f32 = <f32>i / <f32>narc;
                let a: f32 = PATH_OUTER_A0 + (PATH_OUTER_A1 - PATH_OUTER_A0) * t;
                x = PATH_OUTER_R * <f32>Math.cos(<f64>a);
                z = PATH_OUTER_R * <f32>Math.sin(<f64>a);
            } else if (i <= seg2) {
                let t: f32 = <f32>(i - seg1) / <f32>nbez;
                let u: f32 = 1.0 - t;
                let uu: f32 = u * u;
                let tt: f32 = t * t;
                let uuu: f32 = uu * u;
                let ttt: f32 = tt * t;
                let k1: f32 = <f32>3.0 * uu * t;
                let k2: f32 = <f32>3.0 * u * tt;
                x = uuu * p1ex + k1 * b1x + k2 * b2x + ttt * p2sx;
                z = uuu * p1ez + k1 * b1z + k2 * b2z + ttt * p2sz;
            } else if (i <= seg3) {
                let t: f32 = <f32>(i - seg2) / <f32>narc;
                let a: f32 = PATH_MID_A0 + (PATH_MID_A1 - PATH_MID_A0) * t;
                x = PATH_MID_R * <f32>Math.cos(<f64>a);
                z = PATH_MID_R * <f32>Math.sin(<f64>a);
            } else if (i <= seg4) {
                let t: f32 = <f32>(i - seg3) / <f32>nbez;
                let u: f32 = 1.0 - t;
                let uu: f32 = u * u;
                let tt: f32 = t * t;
                let uuu: f32 = uu * u;
                let ttt: f32 = tt * t;
                let k1: f32 = <f32>3.0 * uu * t;
                let k2: f32 = <f32>3.0 * u * tt;
                x = uuu * p2ex + k1 * c1x + k2 * c2x + ttt * p3sx;
                z = uuu * p2ez + k1 * c1z + k2 * c2z + ttt * p3sz;
            } else if (i <= seg5) {
                let t: f32 = <f32>(i - seg4) / <f32>narc;
                let a: f32 = PATH_INNER_A0 + (PATH_INNER_A1 - PATH_INNER_A0) * t;
                x = PATH_INNER_R * <f32>Math.cos(<f64>a);
                z = PATH_INNER_R * <f32>Math.sin(<f64>a);
            } else if (i <= seg6) {
                let t: f32 = <f32>(i - seg5) / <f32>nbez;
                let u: f32 = 1.0 - t;
                let uu: f32 = u * u;
                let tt: f32 = t * t;
                let uuu: f32 = uu * u;
                let ttt: f32 = tt * t;
                let k1: f32 = <f32>3.0 * uu * t;
                let k2: f32 = <f32>3.0 * u * tt;
                x = uuu * p3ex + k1 * d1x + k2 * d2x + ttt * p4sx;
                z = uuu * p3ez + k1 * d1z + k2 * d2z + ttt * p4sz;
            } else {
                let t: f32 = <f32>(i - seg6) / <f32>narc;
                let a: f32 = PATH_CORE_A0 + (PATH_CORE_A1 - PATH_CORE_A0) * t;
                x = PATH_CORE_R * <f32>Math.cos(<f64>a);
                z = PATH_CORE_R * <f32>Math.sin(<f64>a);
            }
            fx[i] = x;
            fz[i] = z;
            if (i > 0) {
                let dx = x - prevX;
                let dz = z - prevZ;
                acc += <f32>Math.sqrt(<f64>(dx * dx + dz * dz));
            }
            cum[i] = acc;
            prevX = x;
            prevZ = z;
            i += 1;
        }
        this.pathLen = acc;
        // Build a logical measure along the path whose local rate is the
        // screen-projected tangent length (vertical/depth tangents counted by
        // sin(elevation)). Resampling physical positions uniformly in this
        // measure makes a fixed SPACING appear equidistant on screen.
        let cumL = new StaticArray<f32>(2049);
        let kf = this.pathForeshorten;
        cumL[0] = 0.0;
        let fi = 1;
        while (fi <= fine) {
            let dx = fx[fi] - fx[fi - 1];
            let dz = fz[fi] - fz[fi - 1];
            let fl = <f32>Math.sqrt(<f64>(dx * dx + dz * dz));
            let w: f32 = 1.0;
            if (fl > 0.0000001) {
                let tx = dx / fl;
                let tz = dz / fl;
                w = <f32>Math.sqrt(<f64>(tx * tx + tz * tz * kf * kf));
                if (w < 0.05) { w = 0.05; }
            }
            cumL[fi] = cumL[fi - 1] + fl * w;
            fi += 1;
        }
        let fineL = cumL[fine];
        let j = 0;
        let s = 0;
        while (s <= PATH_SAMPLES) {
            let target = fineL * <f32>s / <f32>PATH_SAMPLES;
            while (j < fine - 1 && cumL[j + 1] < target) { j += 1; }
            let seg = cumL[j + 1] - cumL[j];
            let f: f32 = 0.0;
            if (seg > 0.0000001) { f = (target - cumL[j]) / seg; }
            if (f < 0.0) { f = 0.0; }
            if (f > 1.0) { f = 1.0; }
            this.pathX[s] = fx[j] + (fx[j + 1] - fx[j]) * f;
            this.pathZ[s] = fz[j] + (fz[j + 1] - fz[j]) * f;
            s += 1;
        }
        s = 0;
        while (s <= PATH_SAMPLES) {
            let i0 = s > 0 ? s - 1 : 0;
            let i1 = s < PATH_SAMPLES ? s + 1 : PATH_SAMPLES;
            let tx = this.pathX[i1] - this.pathX[i0];
            let tz = this.pathZ[i1] - this.pathZ[i0];
            let l = <f32>Math.sqrt(<f64>(tx * tx + tz * tz));
            if (l < 0.000001) { tx = 1.0; tz = 0.0; l = 1.0; }
            this.pathTX[s] = tx / l;
            this.pathTZ[s] = tz / l;
            s += 1;
        }
        this.pathReady = true;
    }

    pathLength(): f32 {
        this.ensurePath();
        return this.pathLen;
    }

    private pathU(d: f32): f32 {
        this.ensurePath();
        if (d <= 0.0) { return 0.0; }
        if (d >= this.pathLen) { return <f32>PATH_SAMPLES; }
        return d / this.pathLen * <f32>PATH_SAMPLES;
    }

    private pathInterp(d: f32, arr: StaticArray<f32>): f32 {
        let u = this.pathU(d);
        let i = <i32>Math.floor(<f64>u);
        if (i < 0) { i = 0; }
        if (i >= PATH_SAMPLES) { return arr[PATH_SAMPLES]; }
        let f = u - <f32>i;
        return arr[i] + (arr[i + 1] - arr[i]) * f;
    }

    pathPointX(d: f32): f32 { return this.pathInterp(d, this.pathX); }
    pathPointZ(d: f32): f32 { return this.pathInterp(d, this.pathZ); }
    pathTangentX(d: f32): f32 { return this.pathInterp(d, this.pathTX); }
    pathTangentZ(d: f32): f32 { return this.pathInterp(d, this.pathTZ); }

    // ================================================================
    // Aiming / shooter
    // ================================================================

    private setAimAngle(a: f32): void {
        let ang = a;
        if (ang < -AIM_MAX) { ang = -AIM_MAX; }
        if (ang > AIM_MAX) { ang = AIM_MAX; }
        this.aimAngle = ang;
        this.aimX = <f32>Math.sin(<f64>ang);
        this.aimZ = -<f32>Math.cos(<f64>ang);
        this.updateAimGuide();
    }

    aimAt(tx: f32, tz: f32): void {
        let dx = tx - this.shooterX;
        let dz = tz - this.shooterZ;
        if (dx * dx + dz * dz < 0.00000001) { return; }
        let ang = <f32>Math.atan2(<f64>dx, <f64>(-dz));
        this.setAimAngle(ang);
    }

    // Default aim for a fresh level: point the guide at the chain orb nearest
    // the launcher so the opening shot and aim line always read toward the
    // spirit chain instead of firing into empty space.
    private aimAtInitialTarget(): void {
        let n = this.chainCount;
        if (n <= 0) {
            this.aimAngle = 0.0;
            this.aimX = 0.0;
            this.aimZ = -1.0;
            this.updateAimGuide();
            return;
        }
        let best = 1.0e9;
        let bd: f32 = this.chainDist[0];
        let i = 0;
        while (i < n) {
            let d = this.chainDist[i];
            let bx = this.pathPointX(d);
            let bz = this.pathPointZ(d);
            let dx = bx - this.shooterX;
            let dz = bz - this.shooterZ;
            let q = dx * dx + dz * dz;
            if (q < best) {
                best = q;
                bd = d;
            }
            i += 1;
        }
        this.aimAt(this.pathPointX(bd), this.pathPointZ(bd));
    }

    aimRotate(delta: f32): void {
        this.setAimAngle(this.aimAngle + delta);
    }

    // Guide for a hypothetical ray from the shooter through (mx, mz).
    aimGuide(mx: f32, mz: f32): void {
        let dx = mx - this.shooterX;
        let dz = mz - this.shooterZ;
        let l = <f32>Math.sqrt(<f64>(dx * dx + dz * dz));
        if (l < 0.000001) {
            this.computeAimGuideDir(this.aimX, this.aimZ);
            return;
        }
        this.computeAimGuideDir(dx / l, dz / l);
    }

    aimGuideDistance(): f32 {
        return this.guideDist;
    }

    private updateAimGuide(): void {
        this.computeAimGuideDir(this.aimX, this.aimZ);
    }

    private computeAimGuideDir(dx: f32, dz: f32): void {
        this.ensurePath();
        let x0 = this.shooterX;
        let z0 = this.shooterZ;
        // Table edge intersection (ray starts inside the circle).
        let b = 2.0 * (x0 * dx + z0 * dz);
        let c = x0 * x0 + z0 * z0 - TABLE_RADIUS * TABLE_RADIUS;
        let disc = b * b - 4.0 * c;
        let edgeT: f32 = 1000.0;
        if (disc > 0.0) {
            let t = (-b + <f32>Math.sqrt(<f64>disc)) * 0.5;
            if (t > 0.0) { edgeT = t; }
        }
        let bestT = edgeT;
        let hit = false;
        let i = 0;
        while (i < this.chainCount) {
            let bx = this.pathPointX(this.chainDist[i]);
            let bz = this.pathPointZ(this.chainDist[i]);
            let fx = x0 - bx;
            let fz = z0 - bz;
            let c2 = fx * fx + fz * fz - HIT_RADIUS * HIT_RADIUS;
            let b2 = fx * dx + fz * dz;
            if (c2 <= 0.0) {
                if (0.0 < bestT) { bestT = 0.0; hit = true; }
            } else {
                let disc2 = b2 * b2 - c2;
                if (disc2 >= 0.0) {
                    let t2 = -b2 - <f32>Math.sqrt(<f64>disc2);
                    if (t2 >= 0.0 && t2 < bestT) { bestT = t2; hit = true; }
                }
            }
            i += 1;
        }
        this.guideHit = hit;
        this.guideDist = bestT;
        this.guideX = x0 + dx * bestT;
        this.guideZ = z0 + dz * bestT;
    }

    swapOrb(): void {
        if (this.state != STATE_PLAYING) { return; }
        let t = this.heldHue;
        this.heldHue = this.nextHue;
        this.nextHue = t;
    }

    fire(): bool {
        if (this.state != STATE_PLAYING) { return false; }
        if (this.startDelay > 0.0) { return false; }
        if (this.fireCooldown > 0.0) { return false; }
        if (this.shotActive) { return false; }
        this.shotActive = true;
        this.shotX = this.shooterX;
        this.shotZ = this.shooterZ;
        this.shotY = SHOOTER_Y;
        this.shotHue = this.heldHue;
        this.shotT = 0.0;
        this.shotVX = this.aimX * SHOT_SPEED;
        this.shotVZ = this.aimZ * SHOT_SPEED;
        this.fireCooldown = FIRE_COOLDOWN;
        this.shotsFired += 1;
        this.popsSinceShot = 0;
        this.heldHue = this.nextHue;
        this.nextHue = this.pickHueFromChain();
        this.refreshHeldColors();
        return true;
    }

    private pickHueFromChain(): i32 {
        let mask = 0;
        let i = 0;
        while (i < this.chainCount) {
            let code = this.chainCode[i];
            let k = (code >> 3) & 7;
            if (k != KIND_WILDCARD) {
                let h = code & 7;
                if (h >= 0 && h < 5 && h < this.activeColors) { mask = mask | (1 << h); }
            }
            i += 1;
        }
        if (mask == 0) {
            let uh = this.upcomingHue();
            if (uh >= 0) { return uh; }
            return 0;
        }
        let cnt = 0;
        let h2 = 0;
        while (h2 < 5) {
            if ((mask & (1 << h2)) != 0) { cnt += 1; }
            h2 += 1;
        }
        if (cnt <= 0) { return 0; }
        let pick = this.hueCursor % cnt;
        if (pick < 0) { pick = 0; }
        this.hueCursor += 1;
        let h3 = 0;
        while (h3 < 5) {
            if ((mask & (1 << h3)) != 0) {
                if (pick == 0) { return h3; }
                pick -= 1;
            }
            h3 += 1;
        }
        return 0;
    }

    private upcomingHue(): i32 {
        let code = -1;
        if (this.deferredCount > 0) {
            code = this.deferredCode[0];
        } else if (this.spawnIndex < this.queueCount) {
            code = this.queue[this.spawnIndex];
        } else {
            return -1;
        }
        let h = code & 7;
        if (h < 0 || h > 4) { h = 0; }
        return h;
    }

    private chainHueMask(): i32 {
        let mask = 0;
        let i = 0;
        while (i < this.chainCount) {
            let code = this.chainCode[i];
            let k = (code >> 3) & 7;
            if (k != KIND_WILDCARD) {
                let h = code & 7;
                if (h >= 0 && h < 5 && h < this.activeColors) { mask = mask | (1 << h); }
            }
            i += 1;
        }
        return mask;
    }

    private refreshHeldColors(): void {
        if (this.state != STATE_PLAYING) { return; }
        let mask = this.chainHueMask();
        if (mask == 0) { return; }
        if ((mask & (1 << this.heldHue)) == 0) {
            let h = this.pickHueFromChain();
            this.heldHue = h;
        }
        if ((mask & (1 << this.nextHue)) == 0) {
            let h2 = this.pickHueFromChain();
            this.nextHue = h2;
        }
    }

    // ================================================================
    // Mode setup
    // ================================================================

    private staticCodeFromChar(ch: i32): i32 {
        if (ch >= 48 && ch <= 52) { return ch - 48; }
        if (ch >= 65 && ch <= 69) { return (ch - 65) | (KIND_VEILED << 3); }
        if (ch >= 70 && ch <= 74) { return (ch - 70) | (KIND_CURSED << 3); }
        if (ch == 42) { return KIND_WILDCARD << 3; }
        return 0;
    }

    private fillQueueInterleaved(qa: string, qb: string): i32 {
        let na = <i32>qa.length;
        let nb = <i32>qb.length;
        let ia = 0;
        let ib = 0;
        let n = 0;
        while (ia < na || ib < nb) {
            if (ia < na && n < MAX_QUEUE) {
                this.queue[n] = this.staticCodeFromChar(<i32>qa.charCodeAt(ia));
                n += 1;
                ia += 1;
            }
            if (ib < nb && n < MAX_QUEUE) {
                this.queue[n] = this.staticCodeFromChar(<i32>qb.charCodeAt(ib));
                n += 1;
                ib += 1;
            }
        }
        this.queueCount = n;
        this.totalOrbs = n;
        this.remainingOrbs = n;
        return n;
    }

    loadLevel(index: i32): void {
        if (index < 0) { index = 0; }
        if (index >= LEVEL_COUNT) { index = LEVEL_COUNT - 1; }
        this.ensurePath();
        this.levelIndex = index;
        this.mode = MODE_CAMPAIGN;
        this.weekMod = 0;
        this.seed = index;
        this.fillQueueInterleaved(LEVEL_QUEUES_A[index], LEVEL_QUEUES_B[index]);
        this.speedRad = LEVEL_SPEEDS[index];
        this.speed = speedFromRad(LEVEL_SPEEDS[index]);
        this.resetPlay(LEVEL_COLORS[index], LEVEL_CANDLES[index]);
    }

    startDaily(seed: i32): void {
        this.ensurePath();
        let q = buildDailyQueues(seed);
        this.levelIndex = 0;
        this.mode = MODE_DAILY;
        this.weekMod = 0;
        this.seed = seed;
        this.fillQueueInterleaved(q.a, q.b);
        this.speedRad = 0.095;
        this.speed = DAILY_SPEED;
        this.resetPlay(4, 3);
    }

    startWeekly(seed: i32): void {
        this.ensurePath();
        let mod = ((seed % 4) + 4) % 4;
        let q = buildWeeklyQueues(seed);
        this.levelIndex = 0;
        this.mode = MODE_WEEKLY;
        this.weekMod = mod;
        this.seed = seed;
        this.fillQueueInterleaved(q.a, q.b);
        this.speedRad = 0.12;
        this.speed = WEEKLY_SPEEDS[mod];
        this.resetPlay(5, 3);
    }

    startEndless(seed: i32): void {
        this.ensurePath();
        this.levelIndex = 0;
        this.mode = MODE_ENDLESS;
        this.weekMod = 0;
        this.seed = seed;
        let v: f64 = <f64>seed;
        let m = SEED_PM_MOD - 1.0;
        let q = Math.floor(v / m);
        let r = v - q * m;
        this.seedState = r + 1.0;
        this.queueCount = 0;
        this.spawnIndex = 0;
        this.totalOrbs = 0;
        this.remainingOrbs = 0;
        this.cleared = 0;
        this.absorbed = 0;
        this.activeColors = 3;
        this.activeMask = 7;
        this.speedRad = 0.095;
        this.speed = ENDLESS_BASE_SPEED;
        this.deferredCount = 0;
        this.endlessAppend(64);
        this.resetPlay(3, 3);
    }

    private resetPlay(colors: i32, candles: i32): void {
        this.ensurePath();
        this.practice = false;
        this.time = 0.0;
        this.elapsed = 0.0;
        this.startDelay = START_DELAY;
        this.state = STATE_PLAYING;
        this.stateTimer = 0.0;
        this.candlesMax = candles;
        this.candlesLeft = candles;
        let c = 0;
        while (c < 3) {
            this.candleGlow[c] = c < candles ? 1.0 : 0.0;
            c += 1;
        }
        this.activeColors = colors;
        this.activeMask = (1 << colors) - 1;
        this.combo = 0;
        this.maxCombo = 0;
        this.comboTimer = 0.0;
        this.score = 0;
        this.absorbed = 0;
        this.cleared = 0;
        this.poppedVeiled = 0;
        this.poppedWild = 0;
        this.poppedCursed = 0;
        this.burstCount = 0;
        this.shotsFired = 0;
        this.popsCount = 0;
        this.popsSinceShot = 0;
        this.wrongTaps = 0;
        this.wrongFlash = 0.0;
        this.wrongEmitter = -1;
        this.flash = 0.0;
        this.ghostPop = 0.0;
        this.crackFlash = 0.0;
        this.resFlash = 0.0;
        this.shake = 0.0;
        this.lastResonant = false;
        this.lastManifest = false;
        this.lastBreach = false;
        this.lastLane = LANE_OUTER;
        this.lastPopX = 0.0;
        this.lastPopZ = 0.0;
        this.lastPopCount = 0;
        this.lastGain = 0;
        this.sfx = 0;
        this.sfxHue = 0;
        this.sfxTier = 0;
        this.haptic = 0;
        let j = 0;
        while (j < 5) {
            this.charges[j] = 0;
            this.pulse[j] = 0.0;
            j += 1;
        }
        this.speedNow = 0.0;
        this.slowTimer = 0.0;
        this.graceTimer = 0.0;
        this.fireCooldown = 0.0;
        this.shotActive = false;
        this.shotX = this.shooterX;
        this.shotZ = this.shooterZ;
        this.shotT = 0.0;
        this.shotHue = 0;
        this.shotVX = 0.0;
        this.shotVZ = 0.0;
        this.aimAngle = 0.0;
        this.aimX = 0.0;
        this.aimZ = -1.0;
        this.deferredCount = 0;
        this.spawnIndex = 0;
        this.chainCount = 0;
        this.remainingOrbs = this.totalOrbs;
        this.cleared = 0;
        this.absorbed = 0;
        // Initial wave fill: front starts ~55% along the longer four-lane
        // serpentine so the opening chain lies across the visible middle lane.
        let n = this.queueCount;
        if (n > MAX_CHAIN) { n = MAX_CHAIN; }
        let head = this.pathLen * 0.55;
        let alt = <f32>n * SPACING + 0.18;
        if (head < alt) { head = alt; }
        let maxHead = this.pathLen - 0.4;
        if (head > maxHead) { head = maxHead; }
        let i = 0;
        while (i < n) {
            this.chainCode[i] = this.queue[i];
            this.chainDist[i] = head - <f32>i * SPACING;
            this.seamFlag[i] = 0;
            i += 1;
        }
        while (i < MAX_CHAIN) {
            this.seamFlag[i] = 0;
            i += 1;
        }
        this.chainCount = n;
        if (n > 0) {
            let tail = this.chainDist[n - 1];
            if (tail < 0.0) {
                let add = -tail;
                let k = 0;
                while (k < n) {
                    this.chainDist[k] += add;
                    k += 1;
                }
            }
        }
        this.spawnIndex = n;
        this.hueCursor = 0;
        this.heldHue = this.pickHueFromChain();
        this.nextHue = this.pickHueFromChain();
        this.aimAtInitialTarget();
    }

    // ================================================================
    // Endless stream
    // ================================================================

    private nextRand(): f64 {
        let p = this.seedState * SEED_PM_MUL;
        let q = Math.floor(p / SEED_PM_MOD);
        let n = p - q * SEED_PM_MOD;
        if (n < 1.0) { n = 1.0; }
        this.seedState = n;
        return n;
    }

    private randInt(n: i32): i32 {
        return <i32>Math.floor((this.nextRand() * <f64>n) / SEED_PM_MOD);
    }

    private endlessRollOrb(): i32 {
        let colors = this.activeColors;
        if (colors < 3) { colors = 3; }
        if (colors > 5) { colors = 5; }
        let hue = this.randInt(colors);
        if (hue < 0) { hue = 0; }
        if (hue > 4) { hue = 4; }
        let roll = this.randInt(1000);
        let code = hue;
        if (roll < 60) {
            code = hue | (KIND_VEILED << 3);
        } else if (roll < 100) {
            code = KIND_WILDCARD << 3;
        } else if (roll < 130) {
            code = hue | (KIND_CURSED << 3);
        }
        return code;
    }

    private compactQueue(): void {
        let rem = this.queueCount - this.spawnIndex;
        if (rem < 0) { rem = 0; }
        let i = 0;
        while (i < rem) {
            this.queue[i] = this.queue[this.spawnIndex + i];
            i += 1;
        }
        this.queueCount = rem;
        this.spawnIndex = 0;
    }

    private endlessAppend(n: i32): void {
        let added = 0;
        while (added < n) {
            if (this.queueCount >= MAX_QUEUE) {
                this.compactQueue();
                if (this.queueCount >= MAX_QUEUE) { break; }
            }
            let code = this.endlessRollOrb();
            this.queue[this.queueCount] = code;
            this.queueCount += 1;
            this.totalOrbs += 1;
            this.remainingOrbs += 1;
            added += 1;
        }
    }

    private ensureEndlessAhead(): void {
        if (this.mode != MODE_ENDLESS) { return; }
        let unspawned = this.queueCount - this.spawnIndex;
        if (unspawned < 32) {
            let need = 32 - unspawned;
            if (this.queueCount + need > MAX_QUEUE) { this.compactQueue(); }
            this.endlessAppend(need);
        }
    }

    private updateEndlessColors(): void {
        if (this.mode != MODE_ENDLESS) { return; }
        if (this.cleared >= 28) {
            this.activeColors = 5;
            this.activeMask = 31;
        } else if (this.cleared >= 10) {
            if (this.activeColors < 4) {
                this.activeColors = 4;
                this.activeMask = 15;
            }
        }
    }

    // ================================================================
    // Matching / popping
    // ================================================================

    private kindOf(code: i32): i32 {
        return (code >> 3) & 7;
    }

    private hueOf(code: i32): i32 {
        return code & 7;
    }

    private ballMatches(i: i32, th: i32): bool {
        let code = this.chainCode[i];
        let k = (code >> 3) & 7;
        if (k == KIND_WILDCARD) { return true; }
        return (code & 7) == th;
    }

    private gapBetween(i: i32, j: i32): f32 {
        return this.chainDist[i] - this.chainDist[j] - SPACING;
    }

    private scanGroupAround(idx: i32, th: i32): void {
        let lo = idx;
        while (lo > 0 && this.ballMatches(lo - 1, th)) { lo -= 1; }
        let hi = idx;
        while (hi + 1 < this.chainCount && this.ballMatches(hi + 1, th)) { hi += 1; }
        this.matchLo = lo;
        this.matchHi = hi;
        this.matchHue = th;
        this.matchSize = hi - lo + 1;
    }

    private applyPop(lo: i32, hi: i32, th: i32, cascade: bool): void {
        let count = hi - lo + 1;
        if (count <= 0) { return; }
        this.combo += 1;
        if (this.combo > this.maxCombo) { this.maxCombo = this.combo; }
        this.comboTimer = COMBO_TIME;
        let mult = this.comboMult();
        let baseGain = <i32>Math.round(<f64>(<f32>count * 10.0 * mult));
        let gain = baseGain;
        let wildCount = 0;
        let veiledCount = 0;
        let cursedCount = 0;
        let sumX: f32 = 0.0;
        let sumZ: f32 = 0.0;
        let i = lo;
        while (i <= hi) {
            let code = this.chainCode[i];
            let k = (code >> 3) & 7;
            let h = code & 7;
            if (k == KIND_WILDCARD) { wildCount += 1; }
            else if (k == KIND_VEILED) { veiledCount += 1; }
            else if (k == KIND_CURSED) { cursedCount += 1; }
            if (h < 5 && k != KIND_WILDCARD) {
                let ch = this.charges[h] + 1;
                if (ch >= 5) { ch = 0; }
                this.charges[h] = ch;
                this.pulse[h] = 1.0;
            }
            let d = this.chainDist[i];
            sumX += this.pathPointX(d);
            sumZ += this.pathPointZ(d);
            i += 1;
        }
        let manifest = count >= 5;
        if (count == 4) { gain += BONUS_MATCH4; }
        if (manifest) { gain += BONUS_MANIFEST; }
        if (cascade) { gain += BONUS_CASCADE; }
        gain += veiledCount * BONUS_VEILED + cursedCount * BONUS_CURSED;
        this.score += gain;
        this.lastGain = gain;
        this.lastPopCount = count;
        this.lastPopX = sumX / <f32>count;
        this.lastPopZ = sumZ / <f32>count;
        this.lastResonant = cascade;
        this.lastManifest = manifest;
        this.absorbed += count;
        this.cleared += count;
        this.remainingOrbs -= count;
        if (this.remainingOrbs < 0) { this.remainingOrbs = 0; }
        this.poppedVeiled += veiledCount;
        this.poppedWild += wildCount;
        this.poppedCursed += cursedCount;
        this.popsCount += 1;
        this.popsSinceShot += 1;
        if (this.mode == MODE_ENDLESS) { this.updateEndlessColors(); }
        let tier = (this.combo - 1) / 6;
        if (tier < 0) { tier = 0; }
        if (tier > 4) { tier = 4; }
        this.sfxTier = tier;
        if (manifest) { this.sfx = 4; }
        else if (wildCount > 0) { this.sfx = 2; }
        else if (veiledCount + cursedCount > 0) { this.sfx = 3; }
        else { this.sfx = 1; }
        this.sfxHue = th;
        if (cascade || manifest || this.combo >= 10) { this.haptic = 3; }
        else if (count >= 4 || veiledCount + cursedCount > 0 || this.combo >= 5) { this.haptic = 2; }
        else { this.haptic = 1; }
        this.flash += 0.08 * <f32>count + (cascade ? 0.05 : 0.0);
        if (this.flash > 0.7) { this.flash = 0.7; }
        this.ghostPop += 0.25 * <f32>count;
        if (this.ghostPop > 1.0) { this.ghostPop = 1.0; }
        if (veiledCount + cursedCount > 0) { this.crackFlash = 1.0; }
        if (cascade) { this.resFlash = 1.0; }

        // Remove the group and re-index seam flags.
        let n = this.chainCount;
        let shift = count;
        let r = hi + 1;
        while (r < n) {
            this.chainCode[r - shift] = this.chainCode[r];
            this.chainDist[r - shift] = this.chainDist[r];
            r += 1;
        }
        let q = 0;
        while (q < MAX_CHAIN) {
            this.flagScratch[q] = 0;
            q += 1;
        }
        q = 1;
        while (q < lo) {
            if (this.seamFlag[q] != 0) { this.flagScratch[q] = 1; }
            q += 1;
        }
        q = hi + 2;
        while (q < n) {
            if (this.seamFlag[q] != 0) { this.flagScratch[q - shift] = 1; }
            q += 1;
        }
        this.chainCount = n - shift;
        q = 0;
        while (q < MAX_CHAIN) {
            this.seamFlag[q] = this.flagScratch[q];
            q += 1;
        }
        if (lo > 0 && lo < this.chainCount) {
            this.seamFlag[lo] = 1;
        }

        // Combo milestone: burst slow-mo + bonus.
        if (this.combo > 0 && (this.combo % 10) == 0) {
            this.slowTimer = 1.35;
            this.burstCount += 1;
            this.score += BONUS_BURST;
            this.lastGain += BONUS_BURST;
            if (this.flash < 0.3) { this.flash = 0.3; }
            this.ghostPop = 1.0;
            this.sfx = 10;
            this.haptic = 12;
        }
        if (this.state == STATE_PLAYING) { this.refreshHeldColors(); }
    }

    // ================================================================
    // Insertion / shot resolution
    // ================================================================

    private insertBallAt(hitIndexIn: i32, hue: i32, frontSide: bool): i32 {
        if (this.chainCount <= 0) {
            this.chainCode[0] = hue;
            this.chainDist[0] = 0.0;
            this.seamFlag[0] = 0;
            this.chainCount = 1;
            this.lastInsertIndex = 0;
            return 0;
        }
        let k = hitIndexIn;
        if (k < 0) { k = 0; }
        if (k >= this.chainCount) { k = this.chainCount - 1; }
        if (this.chainCount >= MAX_CHAIN) {
            let tailCode = this.chainCode[this.chainCount - 1];
            if (this.deferredCount < MAX_QUEUE) {
                this.deferredCode[this.deferredCount] = tailCode;
                this.deferredCount += 1;
            }
            this.chainCount -= 1;
            if (k >= this.chainCount) { k = this.chainCount - 1; }
            if (k < 0) { k = 0; }
        }
        let n = this.chainCount;
        let p = frontSide ? k : k + 1;
        if (p > n) { p = n; }
        if (p < 0) { p = 0; }
        let dAnchor = this.chainDist[k];
        let dNew: f32 = frontSide ? (dAnchor + SPACING) : (dAnchor - SPACING);
        if (!frontSide) {
            if (p < n) {
                let rearD = this.chainDist[p];
                let needRear = rearD + SPACING;
                if (dNew < needRear) {
                    let delta = needRear - dNew;
                    let q = 0;
                    while (q < p) {
                        this.chainDist[q] += delta;
                        q += 1;
                    }
                    dNew = needRear;
                }
            }
            if (dNew < 0.0) {
                let delta2 = -dNew;
                let q2 = 0;
                while (q2 < p) {
                    this.chainDist[q2] += delta2;
                    q2 += 1;
                }
                dNew = 0.0;
            }
        }
        let i = n;
        while (i > p) {
            this.chainCode[i] = this.chainCode[i - 1];
            this.chainDist[i] = this.chainDist[i - 1];
            this.seamFlag[i] = this.seamFlag[i - 1];
            i -= 1;
        }
        this.chainCode[p] = hue;
        this.chainDist[p] = dNew;
        this.chainCount = n + 1;
        this.seamFlag[p] = 0;
        if (p + 1 < MAX_CHAIN) { this.seamFlag[p + 1] = 0; }
        let j = p - 1;
        while (j >= 0) {
            let need = this.chainDist[j + 1] + SPACING;
            if (this.chainDist[j] < need) { this.chainDist[j] = need; }
            j -= 1;
        }
        // Never breach from insertion alone: slide the chain back to keep the front inside the gate.
        let limit = this.pathLen - 0.02;
        if (this.chainDist[0] > limit) {
            let over = this.chainDist[0] - limit;
            let z = 0;
            while (z < this.chainCount) {
                this.chainDist[z] -= over;
                z += 1;
            }
            if (this.chainDist[this.chainCount - 1] < 0.0) {
                this.chainDist[this.chainCount - 1] = 0.0;
                let r = this.chainCount - 2;
                while (r >= 0) {
                    let need2 = this.chainDist[r + 1] + SPACING;
                    if (this.chainDist[r] < need2) { this.chainDist[r] = need2; }
                    r -= 1;
                }
            }
        }
        this.lastInsertIndex = p;
        return p;
    }

    private resolveShotHit(hitIndex: i32, hue: i32, frontSide: bool): void {
        this.shotActive = false;
        this.shotT = 0.0;
        let p = this.insertBallAt(hitIndex, hue, frontSide);
        // Match around inserted normal ball.
        this.scanGroupAround(p, hue);
        if (this.matchSize >= 3) {
            this.applyPop(this.matchLo, this.matchHi, hue, false);
        }
    }

    private sweepCircle(x0: f32, z0: f32, x1: f32, z1: f32, cx: f32, cz: f32, r: f32): f32 {
        let dx = x1 - x0;
        let dz = z1 - z0;
        let fx = x0 - cx;
        let fz = z0 - cz;
        let a = dx * dx + dz * dz;
        let c = fx * fx + fz * fz - r * r;
        if (c <= 0.0) { return 0.0; }
        if (a < 0.00000001) { return 2.0; }
        let b = 2.0 * (fx * dx + fz * dz);
        let disc = b * b - 4.0 * a * c;
        if (disc < 0.0) { return 2.0; }
        let sq = <f32>Math.sqrt(<f64>disc);
        let t = (-b - sq) / (2.0 * a);
        if (t >= 0.0 && t <= 1.0) { return t; }
        return 2.0;
    }

    private updateShot(dt: f32): void {
        if (!this.shotActive) { return; }
        let x0 = this.shotX;
        let z0 = this.shotZ;
        let x1 = x0 + this.shotVX * dt;
        let z1 = z0 + this.shotVZ * dt;
        let bestT: f32 = 2.0;
        let bestI = -1;
        let i = 0;
        while (i < this.chainCount) {
            let bx = this.pathPointX(this.chainDist[i]);
            let bz = this.pathPointZ(this.chainDist[i]);
            let t = this.sweepCircle(x0, z0, x1, z1, bx, bz, HIT_RADIUS);
            if (t < bestT - 0.000001) {
                bestT = t;
                bestI = i;
            }
            i += 1;
        }
        if (bestI >= 0 && bestT <= 1.0) {
            let cx = x0 + (x1 - x0) * bestT;
            let cz = z0 + (z1 - z0) * bestT;
            this.shotX = cx;
            this.shotZ = cz;
            let d = this.chainDist[bestI];
            let bx2 = this.pathPointX(d);
            let bz2 = this.pathPointZ(d);
            let tx = this.pathTangentX(d);
            let tz = this.pathTangentZ(d);
            let dot = (cx - bx2) * tx + (cz - bz2) * tz;
            this.resolveShotHit(bestI, this.shotHue, dot >= 0.0);
            return;
        }
        this.shotX = x1;
        this.shotZ = z1;
        this.shotT += dt;
        // Ease the launched spirit from the hovering launcher down into the
        // chain's lane plane over the first 0.12s of flight.
        let lift = 1.0 - this.shotT * 8.0;
        if (lift < 0.0) { lift = 0.0; }
        this.shotY = PATH_Y + (SHOOTER_Y - PATH_Y) * lift;
        if (this.shotT >= SHOT_LIFE || x1 * x1 + z1 * z1 > TABLE_RADIUS * TABLE_RADIUS) {
            this.shotMiss();
        }
    }

    private shotMiss(): void {
        this.shotActive = false;
        this.shotT = 0.0;
        this.combo = 0;
        this.comboTimer = 0.0;
        this.lastResonant = false;
        this.lastManifest = false;
        this.sfx = 5;
        this.sfxHue = this.shotHue;
        this.sfxTier = 0;
        this.haptic = 6;
    }

    // ================================================================
    // Cascade seams
    // ================================================================

    private nearestClosedHue(seam: i32, dir: i32): i32 {
        let i = seam;
        while (i >= 0 && i < this.chainCount) {
            if (dir < 0) {
                if (i + 1 < this.chainCount && this.gapBetween(i, i + 1) > GAP_CLOSED_EPS) { break; }
            } else {
                if (i - 1 >= 0 && this.gapBetween(i - 1, i) > GAP_CLOSED_EPS) { break; }
            }
            let code = this.chainCode[i];
            let k = (code >> 3) & 7;
            if (k != KIND_WILDCARD) { return code & 7; }
            i += dir;
        }
        return -1;
    }

    private matchAcrossSeam(seam: i32): void {
        this.matchSize = 0;
        this.matchLo = seam;
        this.matchHi = seam - 1;
        this.matchHue = 0;
        let hl = this.nearestClosedHue(seam - 1, -1);
        let hr = this.nearestClosedHue(seam, 1);
        // Candidate hues: left run, right run, and wild-only.
        let c0 = hl;
        let c1 = hr;
        let pass = 0;
        while (pass < 3) {
            let runIt = false;
            let th = -1;
            if (pass == 0) {
                if (c0 >= 0) { runIt = true; th = c0; }
            } else if (pass == 1) {
                if (c1 >= 0 && c1 != c0) { runIt = true; th = c1; }
            } else {
                if (c0 < 0 && c1 < 0) { runIt = true; th = -1; }
            }
            if (runIt) {
                let okL = false;
                let okR = false;
                if (th < 0) {
                    let cl = this.chainCode[seam - 1];
                    let cr = this.chainCode[seam];
                    okL = ((cl >> 3) & 7) == KIND_WILDCARD;
                    okR = ((cr >> 3) & 7) == KIND_WILDCARD;
                } else {
                    okL = this.ballMatches(seam - 1, th);
                    okR = this.ballMatches(seam, th);
                }
                if (okL && okR) {
                    let lo = seam - 1;
                    let hi = seam;
                    let i = seam - 2;
                    while (i >= 0 && this.gapBetween(i, i + 1) <= GAP_CLOSED_EPS && this.ballMatches(i, th)) {
                        lo = i;
                        i -= 1;
                    }
                    let j = seam + 1;
                    while (j < this.chainCount && this.gapBetween(j - 1, j) <= GAP_CLOSED_EPS && this.ballMatches(j, th)) {
                        hi = j;
                        j += 1;
                    }
                    let size = hi - lo + 1;
                    if (size > this.matchSize) {
                        this.matchSize = size;
                        this.matchLo = lo;
                        this.matchHi = hi;
                        this.matchHue = th < 0 ? 0 : th;
                    }
                }
            }
            pass += 1;
        }
    }

    private resolveClosedCascades(): void {
        let guard = 0;
        while (guard < 32) {
            guard += 1;
            let didPop = false;
            let i = 1;
            while (i < this.chainCount) {
                if (this.seamFlag[i] != 0 && this.gapBetween(i - 1, i) <= GAP_CLOSED_EPS) {
                    this.seamFlag[i] = 0;
                    this.matchAcrossSeam(i);
                    if (this.matchSize >= 3) {
                        let lo = this.matchLo;
                        let hi = this.matchHi;
                        let th = this.matchHue;
                        this.applyPop(lo, hi, th, true);
                        didPop = true;
                        break;
                    }
                }
                i += 1;
            }
            if (!didPop) { break; }
        }
    }

    // ================================================================
    // Breach / win / practice
    // ================================================================

    private rewindChain(): void {
        if (this.chainCount <= 0) { return; }
        let n = this.chainCount;
        let i = 0;
        while (i < n) {
            this.chainDist[i] -= BREACH_REWIND;
            if (this.chainDist[i] < 0.0) { this.chainDist[i] = 0.0; }
            i += 1;
        }
        let j = n - 2;
        while (j >= 0) {
            let need = this.chainDist[j + 1] + SPACING;
            if (this.chainDist[j] < need) { this.chainDist[j] = need; }
            j -= 1;
        }
        i = 0;
        while (i < MAX_CHAIN) {
            this.seamFlag[i] = 0;
            i += 1;
        }
    }

    private triggerBreach(): void {
        this.combo = 0;
        this.comboTimer = 0.0;
        this.lastResonant = false;
        this.lastManifest = false;
        this.lastBreach = true;
        this.shake = 1.0;
        if (this.practice) {
            this.rewindChain();
            if (this.candlesLeft < 1) { this.candlesLeft = 1; }
            this.graceTimer = BREACH_GRACE;
            this.sfx = 6;
            this.sfxHue = 0;
            this.sfxTier = 0;
            this.haptic = 7;
            return;
        }
        this.candlesLeft -= 1;
        if (this.candlesLeft <= 0) {
            this.candlesLeft = 0;
            this.lose();
            return;
        }
        this.rewindChain();
        this.graceTimer = BREACH_GRACE;
        this.sfx = 6;
        this.sfxHue = 0;
        this.sfxTier = 0;
        this.haptic = 7;
    }

    private win(): void {
        this.state = STATE_WON;
        this.stateTimer = 0.0;
        this.flash = 0.55;
        this.ghostPop = 1.0;
        this.sfx = 7;
        this.haptic = 8;
        this.speedNow = 0.0;
    }

    private lose(): void {
        this.state = STATE_LOST;
        this.stateTimer = 0.0;
        this.sfx = 8;
        this.haptic = 9;
        this.speedNow = 0.0;
    }

    // Gentle looping tutorial wave: 6 normal orbs cycling exposure hues.
    private practiceRefill(): void {
        this.deferredCount = 0;
        this.spawnIndex = 0;
        this.queueCount = 0;
        let n = 6;
        let head = this.pathLen * 0.28;
        let alt = <f32>n * SPACING + 0.6;
        if (alt < head) { head = alt; }
        let i = 0;
        while (i < n) {
            this.chainCode[i] = i % 3;
            this.chainDist[i] = head - <f32>i * SPACING;
            this.seamFlag[i] = 0;
            i += 1;
        }
        while (i < MAX_CHAIN) {
            this.seamFlag[i] = 0;
            i += 1;
        }
        this.chainCount = n;
        this.refreshHeldColors();
    }

    // ================================================================
    // Tick
    // ================================================================

    tick(dt: f32): void {
        if (dt < 0.0) { dt = 0.0; }
        if (dt > 0.05) { dt = 0.05; }
        this.time += dt;
        this.lastBreach = false;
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
        let pj = 0;
        while (pj < 5) {
            this.pulse[pj] = this.pulse[pj] * <f32>Math.max(0.0, 1.0 - <f64>dt * 4.5);
            if (this.pulse[pj] < 0.001) { this.pulse[pj] = 0.0; }
            pj += 1;
        }
        let c = 0;
        while (c < 3) {
            let target: f32 = this.state == STATE_LOST ? 0.0 : (c < this.candlesLeft ? 1.0 : 0.0);
            let cur = this.candleGlow[c];
            if (cur < target) {
                cur += dt * 2.5;
                if (cur > target) { cur = target; }
            } else if (cur > target) {
                cur -= dt * 3.0;
                if (cur < target) { cur = target; }
            }
            this.candleGlow[c] = cur;
            c += 1;
        }

        if (this.state != STATE_PLAYING) {
            this.speedNow = 0.0;
            this.updateAimGuide();
            return;
        }

        // Intro pause: chain and shot cooldown hold still while startDelay counts down.
        if (this.startDelay > 0.0) {
            this.startDelay -= dt;
            if (this.startDelay < 0.0) { this.startDelay = 0.0; }
            this.speedNow = 0.0;
            this.updateAimGuide();
            return;
        }

        if (this.fireCooldown > 0.0) {
            this.fireCooldown -= dt;
            if (this.fireCooldown < 0.0) { this.fireCooldown = 0.0; }
        }
        if (this.combo > 0) {
            this.comboTimer -= dt;
            if (this.comboTimer <= 0.0) {
                this.comboTimer = 0.0;
                this.combo = 0;
            }
        }
        if (this.graceTimer > 0.0) {
            this.graceTimer -= dt;
            if (this.graceTimer < 0.0) { this.graceTimer = 0.0; }
        }
        let gra: f32 = this.graceTimer > 0.0 ? GRACE_SPEED : 1.0;
        let slow: f32 = 1.0;
        if (this.slowTimer > 0.0) {
            this.slowTimer -= dt;
            if (this.slowTimer < 0.0) { this.slowTimer = 0.0; }
            slow = 0.55;
        }
        let ramp: f32 = 1.0;
        if (this.mode == MODE_ENDLESS) {
            let add = <f32>this.cleared * ENDLESS_SPEED_RAMP;
            if (add > ENDLESS_RAMP_MAX) { add = ENDLESS_RAMP_MAX; }
            ramp = 1.0 + add;
        }
        this.speedNow = this.speed * ramp * slow * gra;

        // Movement: head advances at head speed; rear balls catch up faster, never overlapping.
        if (this.chainCount > 0) {
            this.chainDist[0] += this.speedNow * dt;
            if (this.chainDist[0] >= this.pathLen) {
                this.triggerBreach();
                if (this.state != STATE_PLAYING) {
                    this.speedNow = 0.0;
                    this.updateAimGuide();
                    return;
                }
            } else {
                let step = this.speedNow * CATCHUP_MULT * dt;
                let i = 1;
                let n = this.chainCount;
                while (i < n) {
                    let lim = this.chainDist[i - 1] - SPACING;
                    let want = this.chainDist[i] + step;
                    if (want > lim) { want = lim; }
                    if (want < this.chainDist[i]) { want = this.chainDist[i]; }
                    this.chainDist[i] = want;
                    i += 1;
                }
            }
        }

        this.resolveClosedCascades();
        this.updateShot(dt);
        if (this.mode == MODE_ENDLESS) {
            this.ensureEndlessAhead();
            this.updateEndlessColors();
        }

        // Spawn from entrance when there is room and the tail has cleared spacing.
        this.spawnStep();
        this.refreshHeldColors();

        // Win / practice loop.
        if (this.state == STATE_PLAYING && this.mode != MODE_ENDLESS) {
            if (this.deferredCount == 0 && this.spawnIndex >= this.queueCount && this.chainCount == 0 && !this.shotActive) {
                if (this.practice) {
                    this.practiceRefill();
                    this.refreshHeldColors();
                } else {
                    this.win();
                }
            }
        }
        this.updateAimGuide();
    }

    private spawnStep(): void {
        if (this.chainCount >= MAX_CHAIN) { return; }
        if (this.deferredCount <= 0 && this.spawnIndex >= this.queueCount) { return; }
        let canSpawn = false;
        if (this.chainCount == 0) {
            canSpawn = true;
        } else {
            let tail = this.chainDist[this.chainCount - 1];
            if (tail >= SPACING) { canSpawn = true; }
        }
        if (!canSpawn) { return; }
        let code = 0;
        if (this.deferredCount > 0) {
            code = this.deferredCode[0];
            let i = 1;
            while (i < this.deferredCount) {
                this.deferredCode[i - 1] = this.deferredCode[i];
                i += 1;
            }
            this.deferredCount -= 1;
        } else {
            code = this.queue[this.spawnIndex];
            this.spawnIndex += 1;
        }
        let idx = this.chainCount;
        this.chainCode[idx] = code;
        this.chainDist[idx] = 0.0;
        if (idx < MAX_CHAIN) { this.seamFlag[idx] = 0; }
        this.chainCount = idx + 1;
    }

    // ================================================================
    // Queries / legacy-compatible surface
    // ================================================================

    playing(): bool { return this.state == STATE_PLAYING; }
    phase(): i32 { return this.state; }

    frontDistance(): f32 {
        if (this.chainCount <= 0) { return 0.0; }
        return this.chainDist[0];
    }

    tailDistance(): f32 {
        if (this.chainCount <= 0) { return 0.0; }
        return this.chainDist[this.chainCount - 1];
    }

    ballDist(i: i32): f32 {
        if (i < 0 || i >= this.chainCount) { return 0.0; }
        return this.chainDist[i];
    }

    ballX(i: i32): f32 {
        if (i < 0 || i >= this.chainCount) { return 0.0; }
        return this.pathPointX(this.chainDist[i]);
    }

    ballZ(i: i32): f32 {
        if (i < 0 || i >= this.chainCount) { return 0.0; }
        return this.pathPointZ(this.chainDist[i]);
    }

    ballHue(i: i32): i32 {
        if (i < 0 || i >= this.chainCount) { return -1; }
        return this.chainCode[i] & 7;
    }

    ballKind(i: i32): i32 {
        if (i < 0 || i >= this.chainCount) { return -1; }
        return (this.chainCode[i] >> 3) & 7;
    }

    levelName(): string {
        if (this.mode == MODE_DAILY) { return "Daily Séance"; }
        if (this.mode == MODE_WEEKLY) { return "Weekly Haunt"; }
        if (this.mode == MODE_ENDLESS) { return "Midnight Loop"; }
        return LEVEL_NAMES[this.levelIndex];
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
        if (this.totalOrbs <= 0) { return 1.0; }
        if (this.state == STATE_WON) { return 1.0; }
        let p = <f32>this.cleared / <f32>this.totalOrbs;
        if (p < 0.0) { p = 0.0; }
        if (p > 1.0) { p = 1.0; }
        return p;
    }

    remainingCount(): i32 {
        return this.remainingOrbs;
    }

    starsEarned(): i32 {
        if (this.state != STATE_WON) { return 0; }
        if (this.candlesLeft >= 3) { return 3; }
        if (this.candlesLeft == 2) { return 2; }
        return 1;
    }

    remainingKind(kind: i32): i32 {
        let n = 0;
        let i = 0;
        while (i < this.chainCount) {
            if (((this.chainCode[i] >> 3) & 7) == kind) { n += 1; }
            i += 1;
        }
        i = 0;
        while (i < this.deferredCount) {
            if (((this.deferredCode[i] >> 3) & 7) == kind) { n += 1; }
            i += 1;
        }
        i = this.spawnIndex;
        while (i < this.queueCount) {
            if (((this.queue[i] >> 3) & 7) == kind) { n += 1; }
            i += 1;
        }
        return n;
    }

    // ---- legacy Twin-Currents stubs (no old lead orbs; leads inactive -1)

    laneTotal(lane: i32): i32 {
        if (lane == 0) { return this.totalOrbs; }
        return 0;
    }

    laneHead(lane: i32): i32 {
        if (lane == 0) { return this.cleared; }
        return 0;
    }

    laneLeadDist(lane: i32): f32 { return 0.0; }
    laneActive(lane: i32): bool { return false; }
    leadCode(lane: i32): i32 { return -1; }
    leadHue(lane: i32): i32 { return -1; }
    leadKind(lane: i32): i32 { return -1; }
    leadHits(lane: i32): i32 { return 0; }
    leadCracked(lane: i32): bool { return false; }
    laneAccepts(lane: i32, j: i32): bool { return false; }
    leadRes(lane: i32): bool { return false; }
    tapEmitter(j: i32): void { }

    // ---- render orb encoding (chain, shot, held launcher bob)

    writeOrbs(pos: StaticArray<f32>, meta: StaticArray<f32>): i32 {
        let count = 0;
        let i = 0;
        while (i < this.chainCount) {
            if (count >= MAX_ORBS) { break; }
            let d = this.chainDist[i];
            let code = this.chainCode[i];
            let hue = code & 7;
            let kind = (code >> 3) & 7;
            let px = this.pathPointX(d);
            let pz = this.pathPointZ(d);
            let r = ORB_RADIUS;
            if (kind == KIND_WILDCARD) { r = 0.080; }
            else if (kind == KIND_VEILED) { r = 0.082; }
            else if (kind == KIND_CURSED) { r = 0.088; }
            let py = PATH_Y + (r - ORB_RADIUS) + 0.004 * <f32>Math.sin(<f64>(this.time * 2.0) + <f64>i * 0.65);
            let renderKind = 0;
            if (kind == KIND_WILDCARD) { renderKind = 1; }
            else if (kind == KIND_VEILED) { renderKind = 2; }
            else if (kind == KIND_CURSED) { renderKind = 5; }
            let base = count * 4;
            pos[base] = px;
            pos[base + 1] = py;
            pos[base + 2] = pz;
            pos[base + 3] = r;
            meta[base] = <f32>hue;
            meta[base + 1] = 0.0;
            meta[base + 2] = <f32>renderKind;
            meta[base + 3] = 0.0;
            count += 1;
            i += 1;
        }
        if (this.shotActive && count < MAX_ORBS) {
            let base2 = count * 4;
            pos[base2] = this.shotX;
            pos[base2 + 1] = this.shotY;
            pos[base2 + 2] = this.shotZ;
            pos[base2 + 3] = ORB_RADIUS;
            meta[base2] = <f32>this.shotHue;
            meta[base2 + 1] = 0.6;
            meta[base2 + 2] = 0.0;
            meta[base2 + 3] = 0.0;
            count += 1;
        }
        if (count < MAX_ORBS) {
            let base3 = count * 4;
            let bob = 0.022 * <f32>Math.sin(<f64>(this.time * 3.0));
            pos[base3] = this.shooterX;
            pos[base3 + 1] = SHOOTER_Y + bob;
            pos[base3 + 2] = this.shooterZ;
            pos[base3 + 3] = ORB_RADIUS;
            meta[base3] = <f32>this.heldHue;
            meta[base3 + 1] = 0.8;
            meta[base3 + 2] = 0.0;
            meta[base3 + 3] = 0.0;
            count += 1;
        }
        return count;
    }
}
