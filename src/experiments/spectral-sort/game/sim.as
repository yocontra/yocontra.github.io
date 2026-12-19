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
export const GATE_A: f32 = 0.0872665;
export const RAIL_R: f32 = 1.45;
export const INNER_R: f32 = 1.03;
export const ORB_Y: f32 = 0.312;
export const INNER_ORB_Y: f32 = 0.240;
export const RES_DIST: f32 = 0.115;

export const KIND_NORMAL: i32 = 0;
export const KIND_VEILED: i32 = 1;
export const KIND_WILDCARD: i32 = 2;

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

export class Sim {
    levelIndex: i32 = 0;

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
            } else if (ch == 42) {
                code = KIND_WILDCARD << 3;
            } else {
                code = 0;
            }
            this.setQ(lane, i, code);
        }
        return n;
    }

    loadLevel(index: i32): void {
        if (index < 0) { index = 0; }
        if (index >= LEVEL_COUNT) { index = LEVEL_COUNT - 1; }
        this.levelIndex = index;

        let na = this.parseQueue(LANE_OUTER, LEVEL_QUEUES_A[index]);
        let nb = this.parseQueue(LANE_INNER, LEVEL_QUEUES_B[index]);
        this.total[LANE_OUTER] = na;
        this.total[LANE_INNER] = nb;
        this.laneCount = nb > 0 ? 2 : 1;

        this.head[LANE_OUTER] = 0;
        this.head[LANE_INNER] = 0;
        this.leadDist[LANE_OUTER] = LEAD_START;
        this.leadDist[LANE_INNER] = LEAD_START;

        this.practice = false;
        this.speed = LEVEL_SPEEDS[index];
        this.speedNow = this.speed;
        this.slowTimer = 0.0;
        this.startDelay = 0.85;
        this.elapsed = 0.0;
        this.state = STATE_PLAYING;
        this.stateTimer = 0.0;

        this.candlesMax = LEVEL_CANDLES[index];
        this.candlesLeft = this.candlesMax;
        for (let c = 0; c < 3; c++) {
            this.candleGlow[c] = c < this.candlesLeft ? 1.0 : 0.0;
        }

        this.activeColors = LEVEL_COLORS[index];
        this.activeMask = (1 << this.activeColors) - 1;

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
    }

    levelName(): string {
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

    leadCracked(lane: i32): bool {
        let code = this.leadCode(lane);
        if (code < 0) { return false; }
        return (code & 64) != 0;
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
            if (!this.laneActive(lane)) { continue; }
            let code = this.getQ(lane, this.head[lane]);
            let kind = (code >> 3) & 7;
            let ok = false;
            if (kind == KIND_WILDCARD) {
                ok = true;
            } else if ((kind == KIND_NORMAL || kind == KIND_VEILED) && (code & 7) == j) {
                ok = true;
            }
            if (ok) {
                if (lane == LANE_OUTER) { has0 = true; } else { has1 = true; }
            }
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
        let base = wildcard ? 150 : 100;
        let gain: f32 = resonant ? 1.5 : 1.0;
        this.score += <i32>Math.round(<f64>(<f32>base * mult * gain));
        this.absorbed += 1;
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
        if (this.flash > 0.7) { this.flash = 0.7; }
        this.ghostPop += 0.30;
        if (this.ghostPop > 1.0) { this.ghostPop = 1.0; }

        // Vessel fills: every 5 absorbed orbs of a color manifests a burst.
        if (this.charges[j] >= 5) {
            this.charges[j] = 0;
            this.score += 250;
            this.pulse[j] = 1.8;
            if (this.flash < 0.42) { this.flash = 0.42; }
            this.ghostPop = 1.0;
            this.sfx = 4;
            this.sfxHue = j;
            this.sfxTier = 0;
            this.haptic = 5;
        }

        // Every 10-combo: ecto burst slows the rail briefly.
        if (this.combo % 10 == 0 && (this.sfx == 1 || this.sfx == 2)) {
            this.slowTimer = 1.35;
            this.burstCount += 1;
            if (this.flash < 0.30) { this.flash = 0.30; }
            this.ghostPop = 1.0;
            this.sfx = 10;
            this.haptic = 12;
        }

        // Advance this lane only.
        this.head[lane] += 1;
        if (this.head[lane] < this.total[lane]) {
            let nextCode = this.getQ(lane, this.head[lane]);
            let nextKind = (nextCode >> 3) & 7;
            let gap = nextKind == KIND_VEILED ? GAP_VEILED : GAP_NORMAL;
            this.leadDist[lane] += gap;
            if (this.leadDist[lane] > MAX_LEAD) { this.leadDist[lane] = MAX_LEAD; }
        }

        // Win when every lane is finished.
        let allDone = true;
        for (let l = 0; l < this.laneCount; l++) {
            if (this.head[l] < this.total[l]) { allDone = false; }
        }
        if (allDone) { this.win(); }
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
        // Keep the SAME lead orb; spirit returns for another pass.
        this.leadDist[lane] = 0.85;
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

        let totalAll = this.total[LANE_OUTER] + this.total[LANE_INNER];
        let ramp = 1.0 + 0.25 * (<f32>this.absorbed / <f32>Math.max(totalAll, 1));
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
                let cracked = (code & 64) != 0;
                let a = GATE_A + d;
                let px = rad * <f32>Math.cos(a);
                let pz = rad * <f32>Math.sin(a);
                let py = y0 + 0.028 * <f32>Math.sin(<f64>(this.time * 2.0 + <f32>i * 0.7));
                let r: f32 = kind == KIND_WILDCARD ? 0.084 : (kind == KIND_VEILED ? (cracked ? 0.078 : 0.082) : 0.072);
                let flash: f32 = i == 0 ? this.crackFlash : 0.0;
                let renderKind: i32 = kind == KIND_WILDCARD ? 3 : (kind == KIND_VEILED ? (cracked ? 2 : 1) : 0);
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
                d += nextKind == KIND_VEILED ? GAP_VEILED : GAP_NORMAL;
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
