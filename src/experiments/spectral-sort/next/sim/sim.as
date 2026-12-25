// The rules of The Procession. No drawing, sound or screen size here: see events.as.
import { Rng } from "./rng";
import { Track } from "./track";
import { Line, SPACING, KIND_CHAINED, KIND_PLAIN, KIND_VEILED, KIND_WILD } from "./line";
import {
    EventQueue, EV_ARM, EV_BANISH, EV_BREACH, EV_CLASH, EV_DANGER, EV_FIRE, EV_FREED, EV_GAP, EV_JOIN, EV_LOSE,
    EV_MATCH, EV_MISS, EV_POP, EV_POWER, EV_READY, EV_SWAP, EV_WIN, EV_WISP,
} from "./events";

export const STEP: f64 = 1.0 / 120.0;
export const RADIUS: f64 = 0.46;
export const BOARD_X: f64 = 8.6;
export const BOARD_Z: f64 = 5.4;
export const SHOT_SPEED: f64 = 24;
const DANGER: f64 = 9;
export const LANTERN_Y: f64 = 0.3;
export const PLAYING: i32 = 0;
export const WON: i32 = 1;
export const LOST: i32 = 2;
export const POWER_SLOW: i32 = 1;
export const POWER_REVERSE: i32 = 2;
export const POWER_BEAM: i32 = 3;
export const POWER_BURST: i32 = 4;

const MAX_STEPS: i32 = 12;
const COOLDOWN: f64 = 0.2;
const COMBO_TIME: f64 = 3.6;
const BURST_RADIUS: f64 = 2.8;
const WISP_RADIUS: f64 = 0.62;

/** Everything that makes one level different from another. */
export class Level {
    tracks: Array<Track> = [];
    lanternX: f64 = 0;
    lanternZ: f64 = 0;
    colors: i32 = 3;
    total: i32 = 40;       // ghosts in each line
    speed: f64 = 0.62;
    candles: i32 = 3;
    run: i32 = 45;         // percent chance that a ghost repeats the last color
    veiled: i32 = 0;       // percent
    chained: i32 = 0;
    wild: i32 = 2;
    power: i32 = 5;
    rush: f64 = 0.4;       // part of the track covered fast at the start
    seed: i32 = 1;
    endless: bool = false;
}

export class Sim {
    level: Level;
    lines: Array<Line> = [];
    events: EventQueue = new EventQueue();
    state: i32 = PLAYING;
    time: f64 = 0;
    score: i32 = 0;
    candles: i32 = 3;
    freed: i32 = 0;
    combo: i32 = 0;
    bestCombo: i32 = 0;
    comboLeft: f64 = 0;
    shots: i32 = 0;
    hits: i32 = 0;
    held: i32 = 0;
    next: i32 = 0;
    aimX: f64 = 0;
    aimZ: f64 = 1;
    charge: f64 = 0.3;
    armed: bool = false;
    danger: bool = false;
    slow: f64 = 0;
    reverse: f64 = 0;
    beam: f64 = 0;
    shotLive: bool = false;
    shotBomb: bool = false;
    shotColor: i32 = 0;
    shotX: f64 = 0;
    shotZ: f64 = 0;
    shotDX: f64 = 0;
    shotDZ: f64 = 0;
    shotGaps: i32 = 0;
    wispLeft: f64 = 0;
    wispX: f64 = 0;
    wispZ: f64 = 0;
    // Results of the last trace() call.
    hitLine: i32 = -1;
    hitIndex: i32 = -1;
    hitFront: bool = false;
    hitAt: f64 = 0;

    private rng: Rng;
    private spawned: Array<i32> = [];
    private lastColor: Array<i32> = [];
    private rushing: Array<bool> = [];
    private cool: f64 = 0;
    private wispWait: f64 = 12;
    private carry: f64 = 0;

    constructor(level: Level) {
        this.level = level;
        this.rng = new Rng(level.seed);
        this.candles = level.candles;
        for (let i = 0; i < level.tracks.length; i++) {
            this.lines.push(new Line(level.tracks[i]));
            this.spawned.push(0);
            this.lastColor.push(this.rng.int(level.colors));
            this.rushing.push(true);
        }
        this.held = this.rng.int(level.colors);
        this.next = this.rng.int(level.colors);
    }

    get total(): i32 { return this.level.total * this.lines.length; }
    /** True when every ghost has come and gone. */
    get cleared(): bool {
        if (this.level.endless) { return false; }
        for (let i = 0; i < this.lines.length; i++) {
            if (this.spawned[i] < this.level.total || this.lines[i].count > 0) { return false; }
        }
        return true;
    }
    /** Part of the ghosts that have entered, from 0 to 1. */
    get progress(): f64 {
        let n = 0;
        for (let i = 0; i < this.spawned.length; i++) { n += this.spawned[i]; }
        return this.total > 0 ? <f64>n / <f64>this.total : 0;
    }
    get ready(): bool { return this.charge >= 1; }

    /** Runs whole fixed steps for the elapsed time. */
    advance(seconds: f64): void {
        this.carry = Math.min(this.carry + seconds, STEP * <f64>MAX_STEPS);
        while (this.carry >= STEP) {
            this.carry -= STEP;
            this.step();
        }
    }

    aim(x: f64, z: f64): void {
        let dx = x - this.level.lanternX, dz = z - this.level.lanternZ;
        let l = Math.sqrt(dx * dx + dz * dz);
        if (l > 0.05) { this.aimX = dx / l; this.aimZ = dz / l; }
    }

    turn(radians: f64): void {
        let c = Math.cos(radians), s = Math.sin(radians);
        let x = this.aimX * c - this.aimZ * s;
        this.aimZ = this.aimX * s + this.aimZ * c;
        this.aimX = x;
    }

    fire(): bool {
        if (this.state != PLAYING || this.shotLive || this.cool > 0) { return false; }
        this.shotLive = true;
        this.shotBomb = this.armed;
        this.shotColor = this.held;
        this.shotX = this.level.lanternX;
        this.shotZ = this.level.lanternZ;
        this.shotDX = this.aimX;
        this.shotDZ = this.aimZ;
        this.shotGaps = 0;
        this.shots++;
        this.cool = COOLDOWN;
        if (this.armed) { this.armed = false; this.charge = 0; }
        else { this.held = this.next; this.next = this.pickColor(); }
        this.events.push(EV_FIRE, this.shotColor, this.shotBomb ? 1 : 0, 0, this.shotX, LANTERN_Y, this.shotZ);
        return true;
    }

    swap(): bool {
        if (this.state != PLAYING || this.held == this.next) { return false; }
        let h = this.held;
        this.held = this.next;
        this.next = h;
        this.events.push(EV_SWAP, this.held);
        return true;
    }

    arm(): bool {
        if (this.state != PLAYING || (!this.armed && !this.ready)) { return false; }
        this.armed = !this.armed;
        this.events.push(EV_ARM, this.armed ? 1 : 0);
        return true;
    }

    step(): void {
        this.time += STEP;
        if (this.state != PLAYING) { return; }
        this.cool = Math.max(0, this.cool - STEP);
        this.slow = Math.max(0, this.slow - STEP);
        this.reverse = Math.max(0, this.reverse - STEP);
        this.beam = Math.max(0, this.beam - STEP);
        if (this.comboLeft > 0) {
            this.comboLeft -= STEP;
            if (this.comboLeft <= 0) { this.combo = 0; }
        }
        if (this.level.endless) { this.level.colors = this.freed < 45 ? 3 : this.freed < 120 ? 4 : 5; }
        for (let i = 0; i < this.lines.length && this.state == PLAYING; i++) {
            this.spawn(i);
            this.walk(i);
        }
        if (this.state != PLAYING) { return; }
        this.fly();
        this.wisp();
        this.keepColors();
        this.checkDanger();
        if (this.cleared && !this.shotLive) {
            this.state = WON;
            this.events.push(EV_WIN);
        }
    }

    // ---- the line

    private spawn(i: i32): void {
        let line = this.lines[i], lv = this.level;
        if (!lv.endless && this.spawned[i] >= lv.total) { return; }
        let n = line.count;
        if (n > 0 && line.ghosts[n - 1].d < 0) { return; }
        let r = this.rng;
        let color = r.int(100) < lv.run ? this.lastColor[i] : r.int(lv.colors);
        this.lastColor[i] = color;
        let kind = KIND_PLAIN, power = 0;
        let roll = r.int(100);
        if (roll < lv.veiled) { kind = KIND_VEILED; }
        else if (roll < lv.veiled + lv.chained) { kind = KIND_CHAINED; }
        else if (roll < lv.veiled + lv.chained + lv.wild) { kind = KIND_WILD; }
        else if (roll < lv.veiled + lv.chained + lv.wild + lv.power) { power = 1 + r.int(4); }
        let g = line.make(color, kind, power);
        g.d = n > 0 ? Math.min(-SPACING * 0.5, line.ghosts[n - 1].d - SPACING) : -SPACING * 0.5;
        line.insert(n, g);
        this.spawned[i] = this.spawned[i] + 1;
    }

    /** Distance from the door where the danger starts. */
    near(i: i32): f64 { return Math.min(DANGER, this.lines[i].track.length * 0.28); }

    /** Current walking speed of a line. */
    pace(i: i32): f64 {
        let line = this.lines[i], lv = this.level;
        let done = line.count > 0 ? line.ghosts[0].d / line.track.length : 0;
        if (this.rushing[i]) {
            if (done >= lv.rush) { this.rushing[i] = false; }
            else { return lv.speed + 7.0 * Math.min(1, (lv.rush - done) * 5 + 0.08); }
        }
        if (this.reverse > 0) { return -2.4 * Math.min(1, this.reverse * 2); }
        let v = lv.speed;
        if (lv.endless) { v *= 1 + Math.min(1.2, <f64>this.freed * 0.004); }
        // The last steps to the door are slower, so a save is always possible.
        let near = this.near(i);
        if (line.left < near) { v *= 0.55 + 0.45 * Math.max(0, line.left / near); }
        return this.slow > 0 ? v * 0.4 : v;
    }

    private walk(i: i32): void {
        let line = this.lines[i];
        let closed = line.move(this.pace(i) * STEP, STEP);
        for (let k = 0; k < line.count; k++) {
            let g = line.ghosts[k];
            if (!g.joining || g.size < 1) { continue; }
            g.joining = false;
            this.match(i, k, false);
            break;
        }
        if (closed >= 0 && closed + 1 < line.count) {
            line.track.at(line.ghosts[closed].d);
            this.events.push(EV_CLASH, i, 0, line.ghosts[closed].pull, line.track.x, line.track.y, line.track.z);
            line.ghosts[closed].pull = 0;
            if (line.attracts(closed)) { this.match(i, closed, true); }
        }
        if (line.count > 0 && line.left <= 0) { this.breach(i); }
    }

    private match(i: i32, k: i32, chain: bool): bool {
        let line = this.lines[i];
        let color = line.colorAt(k);
        let r = line.group(k, color);
        let lo = r / 1000, hi = r % 1000;
        if (hi - lo + 1 < 3) { return false; }
        this.combo++;
        this.bestCombo = this.combo > this.bestCombo ? this.combo : this.bestCombo;
        this.comboLeft = COMBO_TIME;
        let n = hi - lo + 1;
        let points = (n * 10 + (n > 3 ? (n - 3) * 20 : 0) + (chain ? 60 : 0)) * (this.combo < 10 ? this.combo : 10);
        line.track.at((line.ghosts[lo].d + line.ghosts[hi].d) * 0.5);
        this.events.push(EV_MATCH, n, this.combo, <f64>points, line.track.x, line.track.y, line.track.z);
        this.score += points;
        this.fill(0.018 * <f64>n + (chain ? 0.05 : 0));
        this.clear(i, lo, hi, false);
        return true;
    }

    /** Frees a range. A chained ghost loses its chain first unless the light is strong. */
    private clear(i: i32, lo: i32, hi: i32, strong: bool): i32 {
        let line = this.lines[i];
        let order = 0, burstAt = -1000.0;
        if (lo > 0 && line.ghosts[lo - 1].kind == KIND_VEILED) { this.unmask(line, lo - 1); }
        if (hi + 1 < line.count && line.ghosts[hi + 1].kind == KIND_VEILED) { this.unmask(line, hi + 1); }
        for (let k = hi; k >= lo; k--) {
            let g = line.ghosts[k];
            line.track.at(g.d);
            if (g.kind == KIND_CHAINED && !strong) { this.unmask(line, k); continue; }
            this.events.push(EV_POP, g.color, order++, 0, line.track.x, line.track.y, line.track.z);
            if (g.power == POWER_BURST) { burstAt = g.d; }
            else if (g.power > 0) { this.usePower(g.power, line.track); }
            line.remove(k);
            this.freed++;
        }
        if (burstAt > -999.0) {
            this.usePower(POWER_BURST, line.track);
            line.track.at(burstAt);
            order += this.blast(line.track.x, line.track.z);
        }
        return order;
    }

    private unmask(line: Line, k: i32): void {
        let g = line.ghosts[k];
        g.kind = KIND_PLAIN;
        line.track.at(g.d);
        this.events.push(EV_FREED, g.color, 0, 0, line.track.x, line.track.y, line.track.z);
    }

    private usePower(p: i32, t: Track): void {
        if (p == POWER_SLOW) { this.slow = 7; }
        else if (p == POWER_REVERSE) { this.reverse = 1.7; }
        else if (p == POWER_BEAM) { this.beam = 12; }
        this.events.push(EV_POWER, p, 0, 0, t.x, t.y, t.z);
    }

    /** Frees every visible ghost near a point. */
    private blast(x: f64, z: f64): i32 {
        let n = 0;
        for (let i = 0; i < this.lines.length; i++) {
            let line = this.lines[i];
            for (let k = line.count - 1; k >= 0; k--) {
                if (k >= line.count) { continue; }
                line.track.at(line.ghosts[k].d);
                let dx = line.track.x - x, dz = line.track.z - z;
                if (!line.track.hidden && dx * dx + dz * dz < BURST_RADIUS * BURST_RADIUS) { n += this.clear(i, k, k, true); }
            }
        }
        this.score += n * 15;
        return n;
    }

    private fill(v: f64): void {
        if (this.armed || this.charge >= 1) { return; }
        this.charge = Math.min(1, this.charge + v);
        if (this.charge >= 1) { this.events.push(EV_READY); }
    }

    private breach(i: i32): void {
        let line = this.lines[i];
        this.candles--;
        this.combo = 0;
        line.track.at(line.track.length);
        this.events.push(EV_BREACH, this.candles, i, 0, line.track.x, line.track.y, line.track.z);
        if (this.candles <= 0) {
            this.state = LOST;
            this.events.push(EV_LOSE);
            return;
        }
        // The first ghosts escape and the rest is thrown back.
        for (let k = 0; k < 4 && line.count > 1; k++) { line.remove(0); this.freed++; }
        this.reverse = 2.6;
    }

    private checkDanger(): void {
        let now = false;
        for (let i = 0; i < this.lines.length; i++) { if (this.lines[i].left < this.near(i)) { now = true; } }
        if (now != this.danger) { this.danger = now; this.events.push(EV_DANGER, now ? 1 : 0); }
    }

    // ---- the shot

    /** Finds the first visible ghost on a straight path. */
    trace(x: f64, z: f64, dx: f64, dz: f64, reach: f64): bool {
        let best = reach;
        this.hitLine = -1;
        let r = RADIUS * 1.72;
        for (let i = 0; i < this.lines.length; i++) {
            let line = this.lines[i], t = line.track;
            for (let k = 0; k < line.count; k++) {
                let d = line.ghosts[k].d;
                if (d < 0) { break; }
                t.at(d);
                if (t.hidden) { continue; }
                let ox = t.x - x, oz = t.z - z;
                let along = ox * dx + oz * dz;
                if (along < 0) { continue; }
                let miss = ox * ox + oz * oz - along * along;
                if (miss >= r * r) { continue; }
                let at = Math.max(0, along - Math.sqrt(r * r - miss));
                if (at < best) {
                    best = at;
                    this.hitLine = i;
                    this.hitIndex = k;
                    this.hitFront = (x + dx * at - t.x) * t.tx + (z + dz * at - t.z) * t.tz >= 0;
                }
            }
        }
        this.hitAt = best;
        return this.hitLine >= 0;
    }

    private fly(): void {
        if (!this.shotLive) { return; }
        let reach = SHOT_SPEED * STEP;
        if (this.trace(this.shotX, this.shotZ, this.shotDX, this.shotDZ, reach)) {
            let i = this.hitLine, k = this.hitIndex;
            this.shotX += this.shotDX * this.hitAt;
            this.shotZ += this.shotDZ * this.hitAt;
            this.shotLive = false;
            this.hits++;
            if (this.shotGaps > 0) {
                let bonus = 100 * this.shotGaps;
                this.score += bonus;
                this.fill(0.08);
                this.events.push(EV_GAP, this.shotGaps, 0, <f64>bonus, this.shotX, LANTERN_Y, this.shotZ);
            }
            if (this.shotBomb) {
                let n = this.blast(this.shotX, this.shotZ);
                this.events.push(EV_BANISH, n, 0, 0, this.shotX, LANTERN_Y, this.shotZ);
            } else { this.join(i, k, this.hitFront); }
            return;
        }
        this.countGaps(reach);
        this.shotX += this.shotDX * reach;
        this.shotZ += this.shotDZ * reach;
        let wx = this.shotX - this.wispX, wz = this.shotZ - this.wispZ;
        if (this.wispLeft > 0 && wx * wx + wz * wz < (WISP_RADIUS + RADIUS) * (WISP_RADIUS + RADIUS)) {
            this.wispLeft = 0;
            this.score += 250;
            this.fill(0.2);
            this.events.push(EV_WISP, 2, 0, 250, this.wispX, 0.6, this.wispZ);
        }
        if (Math.abs(this.shotX) > BOARD_X + 1 || Math.abs(this.shotZ) > BOARD_Z + 1) {
            this.shotLive = false;
            this.combo = 0;
            this.comboLeft = 0;
            this.events.push(EV_MISS, this.shotColor, 0, 0, this.shotX, LANTERN_Y, this.shotZ);
        }
    }

    private join(i: i32, k: i32, front: bool): void {
        let line = this.lines[i];
        let g = line.make(this.shotColor, KIND_PLAIN, 0);
        let other = line.ghosts[k];
        // With no size it fits between two touching ghosts, then it grows and they make room.
        g.size = 0;
        g.d = other.d + (front ? 0.5 : -0.5) * SPACING * other.size;
        g.fromX = this.shotX;
        g.fromZ = this.shotZ;
        g.joining = true;
        line.insert(front ? k : k + 1, g);
        this.events.push(EV_JOIN, g.color, 0, 0, this.shotX, LANTERN_Y, this.shotZ);
    }

    /** Counts gaps inside a line that the shot flies through. */
    private countGaps(reach: f64): void {
        for (let i = 0; i < this.lines.length; i++) {
            let line = this.lines[i], t = line.track;
            for (let k = 0; k + 1 < line.count; k++) {
                let a = line.ghosts[k].d, b = line.ghosts[k + 1].d;
                if (b < 0) { break; }
                if (a - b < SPACING * 1.9) { continue; }
                for (let d = b; d < a; d += 0.2) {
                    t.at(d);
                    let along = (t.x - this.shotX) * this.shotDX + (t.z - this.shotZ) * this.shotDZ;
                    if (along < 0 || along >= reach || t.hidden) { continue; }
                    let side = (t.x - this.shotX) * this.shotDZ - (t.z - this.shotZ) * this.shotDX;
                    if (Math.abs(side) < 0.11) { this.shotGaps++; return; }
                }
            }
        }
    }

    // ---- small extras

    private wisp(): void {
        if (this.wispLeft > 0) {
            this.wispLeft -= STEP;
            if (this.wispLeft <= 0) { this.events.push(EV_WISP, 0, 0, 0, this.wispX, 0.6, this.wispZ); }
            return;
        }
        this.wispWait -= STEP;
        if (this.wispWait > 0) { return; }
        this.wispWait = 14 + this.rng.unit() * 10;
        for (let tries = 0; tries < 12; tries++) {
            let x = (this.rng.unit() * 2 - 1) * (BOARD_X - 1), z = (this.rng.unit() * 2 - 1) * (BOARD_Z - 1);
            if (!this.open(x, z)) { continue; }
            this.wispX = x; this.wispZ = z; this.wispLeft = 9;
            this.events.push(EV_WISP, 1, 0, 0, x, 0.6, z);
            return;
        }
    }

    /** True for a place that is clear of the lantern and of every track. */
    private open(x: f64, z: f64): bool {
        let lx = x - this.level.lanternX, lz = z - this.level.lanternZ;
        if (lx * lx + lz * lz < 4) { return false; }
        for (let i = 0; i < this.lines.length; i++) {
            let t = this.lines[i].track;
            for (let d: f64 = 0; d < t.length; d += 0.4) {
                t.at(d);
                let dx = t.x - x, dz = t.z - z;
                if (dx * dx + dz * dz < 1.0) { return false; }
            }
        }
        return true;
    }

    /** Colors that are still on the board, as bits. */
    colorsLeft(): i32 {
        let bits = 0;
        for (let i = 0; i < this.lines.length; i++) {
            let g = this.lines[i].ghosts;
            for (let k = 0; k < g.length; k++) { if (g[k].kind != KIND_WILD) { bits |= 1 << g[k].color; } }
        }
        return bits;
    }

    private pickColor(): i32 {
        let bits = this.colorsLeft();
        if (bits == 0) { return this.rng.int(this.level.colors); }
        for (;;) {
            let c = this.rng.int(this.level.colors);
            if ((bits & (1 << c)) != 0) { return c; }
        }
    }

    /** The lantern never holds a color that has left the board. */
    private keepColors(): void {
        let bits = this.colorsLeft();
        if (bits == 0 || this.shotLive) { return; }
        if ((bits & (1 << this.held)) == 0) { this.held = this.pickColor(); }
        if ((bits & (1 << this.next)) == 0) { this.next = this.pickColor(); }
    }

    /** One number for the full state. Equal runs give equal numbers. */
    hash(): u32 {
        let h: u32 = 2166136261;
        for (let i = 0; i < this.lines.length; i++) {
            let g = this.lines[i].ghosts;
            for (let k = 0; k < g.length; k++) {
                h = (h ^ <u32>(<i32>Math.round(g[k].d * 4096))) * 16777619;
                h = (h ^ <u32>(g[k].color * 8 + g[k].kind)) * 16777619;
            }
        }
        h = (h ^ <u32>this.score) * 16777619;
        return (h ^ <u32>(this.held * 8 + this.next)) * 16777619;
    }
}
