// The rules of The Procession. No drawing, sound or screen size here: see events.as.
import { Rng } from "./rng";
import { Track } from "./track";
import { Ghost, KIND_BOSS, KIND_CHAINED, KIND_PLAIN, KIND_VEILED, KIND_WILD, Line, SPACING } from "./line";
import {
    EventQueue, EV_ARM, EV_BANISH, EV_BOSS, EV_BREACH, EV_CLASH, EV_DANGER, EV_FIRE, EV_FREED, EV_GAP, EV_JOIN, EV_LOSE,
    EV_MATCH, EV_MISS, EV_POP, EV_POWER, EV_READY, EV_SWAP, EV_STREAK, EV_WIN, EV_WISP,
} from "./events";

export const STEP: f64 = 1.0 / 120.0;
const ALIKE: i32 = 4;            // the longest row of one color that walks in
const RADIUS: f64 = 0.46;
export const REACH: f64 = RADIUS * 1.72;   // a shot hits a ghost that is this near to its way
export const BOARD_X: f64 = 8.6;
export const BOARD_Z: f64 = 5.4;
const SHOT_SPEED: f64 = 24;
const DANGER: f64 = 9;
export const LANTERN_Y: f64 = 0.3;
export const PLAYING: i32 = 0;
export const WON: i32 = 1;
export const LOST: i32 = 2;
export const POWER_SLOW: i32 = 1;
export const POWER_REVERSE: i32 = 2;
const POWER_BEAM: i32 = 3;
export const POWER_BURST: i32 = 4;

const MAX_STEPS: i32 = 6;
const COOLDOWN: f64 = 0.17;
const FLIGHTS: i32 = 3;          // shots in the air at once
const BOSS_SPAN: f64 = 1.55;
const BOSS_WAIT: f64 = 7;        // time between two orders of the boss
const SURGE: f64 = 1.3;
const HEAD: i32 = 14;            // ghosts at the front that the color pick prefers
const BURST_RADIUS: f64 = 3.05;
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
    boss: i32 = 0;         // health of the boss at the head of each line, 0 for none
    seed: i32 = 1;
    endless: bool = false;
}

/** A ghost in the air. */
export class Shot {
    id: i32 = 0;
    color: i32 = 0;
    bomb: bool = false;
    x: f64 = 0; z: f64 = 0;
    dx: f64 = 0; dz: f64 = 0;
    gaps: i32 = 0;
    gapAt: i32 = 0;  // the ghost in front of the last gap, so a gap counts once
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
    colors: i32 = 3;      // colors that can come now; an endless run adds more
    combo: i32 = 0;       // matches in the last chain reaction
    streak: i32 = 0;      // shots in a row that made a match
    bestCombo: i32 = 0;
    shots: i32 = 0;
    hits: i32 = 0;
    held: i32 = 0;
    next: i32 = 0;
    aimX: f64 = 0;
    aimZ: f64 = 1;
    charge: f64 = 0;
    armed: bool = false;
    danger: bool = false;
    slow: f64 = 0;
    reverse: f64 = 0;
    beam: f64 = 0;
    surge: f64 = 0;
    flights: Array<Shot> = [];
    wispLeft: f64 = 0;
    wispX: f64 = 0;
    wispZ: f64 = 0;
    // Results of the last trace() call.
    hitLine: i32 = -1;
    hitIndex: i32 = -1;
    hitFront: bool = false;
    hitAt: f64 = 0;
    // Results of the last landing() call: the members of the group that the held ghost would free.
    landLine: i32 = -1;
    landLo: i32 = 0;
    landHi: i32 = -1;

    private rng: Rng;
    private spawned: Array<i32> = [];
    private lastColor: Array<i32> = [];
    private alike: Array<i32> = [];   // how many ghosts of the last color came one after the other
    private rushing: Array<bool> = [];
    private cool: f64 = 0;
    private blasts: i32 = 0;  // blasts that run now, one inside the other
    private last: i32 = -1;   // color of the shot before
    private wispWait: f64 = 12;
    private bossWait: f64 = BOSS_WAIT;
    private orders: i32 = 0;
    private carry: f64 = 0;

    constructor(level: Level) {
        this.level = level;
        this.colors = level.endless ? 3 : level.colors;
        this.rng = new Rng(level.seed);
        this.candles = level.candles;
        for (let i = 0; i < level.tracks.length; i++) {
            this.lines.push(new Line(level.tracks[i]));
            this.spawned.push(0);
            this.lastColor.push(this.rng.int(this.colors));
            this.alike.push(0);
            this.rushing.push(true);
        }
        this.held = this.rng.int(this.colors);
        this.next = this.rng.int(this.colors);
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
    get shotLive(): bool { return this.flights.length > 0; }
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
        if (this.state != PLAYING || this.flights.length >= FLIGHTS || this.cool > 0) { return false; }
        let f = new Shot();
        f.id = this.shots; f.bomb = this.armed; f.color = this.held;
        f.x = this.level.lanternX; f.z = this.level.lanternZ; f.dx = this.aimX; f.dz = this.aimZ;
        this.flights.push(f);
        this.shots++;
        this.cool = COOLDOWN;
        if (this.armed) { this.armed = false; this.charge = 0; }
        else { this.last = this.held; this.held = this.next; this.next = this.pickColor(); }
        this.events.push(EV_FIRE, f.color, f.bomb ? 1 : 0, 0, f.x, LANTERN_Y, f.z);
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
        this.surge = Math.max(0, this.surge - STEP);
        if (this.level.endless) { this.colors = this.freed < 45 ? 3 : this.freed < 120 ? 4 : 5; }
        for (let i = 0; i < this.lines.length && this.state == PLAYING; i++) {
            this.spawn(i);
            this.walk(i);
        }
        if (this.state != PLAYING) { return; }
        for (let i = 0; i < this.flights.length; i++) { if (!this.fly(this.flights[i])) { this.flights.splice(i--, 1); } }
        if (this.level.boss > 0) { this.command(); }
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
        if (lv.boss > 0 && this.spawned[i] == 0) {
            let b = line.make(0, KIND_BOSS, 0);
            b.d = -SPACING * 0.5; b.span = BOSS_SPAN; b.health = lv.boss;
            line.insert(n, b);
            this.spawned[i] = 1;
            return;
        }
        let color = r.int(100) < lv.run ? this.lastColor[i] : r.int(this.colors);
        // Long rows of one color are dull, because there is nothing to think about.
        if (color == this.lastColor[i] && this.alike[i] >= ALIKE && this.colors > 1) { color = (color + 1 + r.int(this.colors - 1)) % this.colors; }
        this.alike[i] = color == this.lastColor[i] ? this.alike[i] + 1 : 1;
        this.lastColor[i] = color;
        let kind = KIND_PLAIN, power = 0;
        let roll = r.int(100);
        if (roll < lv.veiled) { kind = KIND_VEILED; }
        else if (roll < lv.veiled + lv.chained) { kind = KIND_CHAINED; }
        else if (roll < lv.veiled + lv.chained + lv.wild) { kind = KIND_WILD; }
        else if (roll < lv.veiled + lv.chained + lv.wild + lv.power) { power = 1 + r.int(4); }
        let g = line.make(color, kind, power);
        g.d = n > 0 ? Math.min(-SPACING * 0.5, line.ghosts[n - 1].d - SPACING * 0.5 * (1 + line.ghosts[n - 1].span)) : -SPACING * 0.5;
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
        // The pace rises while the level goes on.
        let v = lv.speed * (0.86 + 0.28 * this.progress) * (this.surge > 0 ? 2.2 : 1);
        // A short line hurries, so the board never stays empty.
        let more = lv.endless || this.spawned[i] < lv.total;
        if (more && line.count > 0) { v += 3.2 * Math.max(0, Math.min(1, (lv.rush * 0.75 - line.ghosts[0].d / line.track.length) * 8)); }
        if (lv.endless) { v *= 1 + Math.min(1.2, <f64>this.freed * 0.004); }
        // The last steps to the door are slower, so a save is always possible.
        let near = this.near(i);
        if (line.left < near) { v *= 0.55 + 0.45 * Math.max(0, line.left / near); }
        return this.slow > 0 ? v * 0.4 : v;
    }

    private walk(i: i32): void {
        let line = this.lines[i];
        line.move(this.pace(i) * STEP, STEP);
        for (let k = 0; k < line.count; k++) {
            let g = line.ghosts[k];
            if (!g.joining || g.size < 1) { continue; }
            g.joining = false;
            // A match by a shot starts a new chain, but it does not cut one that still runs.
            if (!line.rushing) { line.chain = 0; }
            line.track.at(g.d);
            let x = line.track.x, y = line.track.y, z = line.track.z;
            if (this.match(i, k, false)) {
                this.streak++;
                if (this.streak % 5 == 0) { this.events.push(EV_STREAK, this.streak, 0, 0, x, y, z); }
            } else { this.streak = 0; }
            break;
        }
        for (let k = 0; k < line.count; k++) {
            let g = line.ghosts[k];
            if (!g.closed) { continue; }
            let speed = g.pull;
            g.closed = false; g.pull = 0;
            if (k + 1 >= line.count) { break; }
            line.track.at(g.d);
            this.events.push(EV_CLASH, i, 0, speed, line.track.x, line.track.y, line.track.z);
            // A match removes ghosts, so the search for the next closed gap starts again.
            if (line.attracts(k) && this.match(i, k, true)) { k = -1; }
        }
        // After a breach the line walks back, so one visit to the door costs one candle.
        if (line.count > 0 && line.left <= 0 && this.reverse <= 0) { this.breach(i); }
    }

    private match(i: i32, k: i32, chain: bool): bool {
        let line = this.lines[i];
        let color = line.colorAt(k);
        let r = line.group(k, color);
        let lo = r / 1000, hi = r % 1000;
        if (hi - lo + 1 < 3) { return false; }
        this.combo = ++line.chain;
        this.bestCombo = this.combo > this.bestCombo ? this.combo : this.bestCombo;
        let n = hi - lo + 1;
        let points = (n * 10 + (n > 3 ? (n - 3) * 20 : 0) + (chain ? 60 : 0)) * (this.combo < 10 ? this.combo : 10);
        line.track.at((line.ghosts[lo].d + line.ghosts[hi].d) * 0.5);
        if (!chain && this.streak >= 2) { points += 20 * Math.min(10, this.streak) as i32; }
        this.events.push(EV_MATCH, n, this.combo, <f64>points, line.track.x, line.track.y, line.track.z);
        this.score += points;
        this.fill(0.010 * <f64>n + (chain ? 0.04 : 0));
        this.clear(i, lo, hi, false);
        return true;
    }

    /** Frees a range. A chained ghost loses its chain first unless the light is strong. */
    private clear(i: i32, lo: i32, hi: i32, strong: bool): i32 {
        let line = this.lines[i];
        let order = 0, burstAt = -1000.0;
        if (lo > 0 && line.ghosts[lo - 1].kind == KIND_VEILED) { this.unmask(line, lo - 1); }
        if (hi + 1 < line.count && line.ghosts[hi + 1].kind == KIND_VEILED) { this.unmask(line, hi + 1); }
        let boss = !strong && lo > 0 && line.ghosts[lo - 1].kind == KIND_BOSS && line.touching(lo - 1) ? lo - 1
            : !strong && hi + 1 < line.count && line.ghosts[hi + 1].kind == KIND_BOSS && line.touching(hi) ? hi + 1 : -1;
        if (boss >= 0) { this.hurt(line, line.ghosts[boss], 1); }
        for (let k = hi; k >= lo; k--) {
            let g = line.ghosts[k];
            line.track.at(g.d);
            if (g.kind == KIND_BOSS) { this.hurt(line, g, 2); continue; }
            if (g.kind == KIND_CHAINED && !strong) { this.unmask(line, k); continue; }
            this.events.push(EV_POP, g.color, order++, 0, line.track.x, line.track.y, line.track.z);
            if (g.power == POWER_BURST) { burstAt = g.d; }
            else if (g.power > 0) { this.usePower(g.power, line.track); }
            line.remove(k);
            this.freed++;
        }
        if (burstAt > -999.0) {
            line.track.at(burstAt);
            this.usePower(POWER_BURST, line.track);
            order += this.blast(line.track.x, line.track.z);
        }
        return order;
    }

    private hurt(line: Line, g: Ghost, by: i32): void {
        g.health = g.health > by ? g.health - by : 0;
        this.score += 150;
        line.track.at(g.d);
        this.events.push(EV_BOSS, 0, g.health, 150, line.track.x, line.track.y, line.track.z);
    }

    /** Orders of the boss, and its end when it has no health or no followers. */
    private command(): void {
        this.bossWait -= STEP;
        let order = this.bossWait <= 0;
        if (order) { this.bossWait = BOSS_WAIT; this.orders++; }
        for (let i = 0; i < this.lines.length; i++) {
            let line = this.lines[i], at = line.boss;
            if (at < 0) { continue; }
            let g = line.ghosts[at], t = line.track;
            t.at(Math.max(0, g.d));
            if (g.health <= 0 || (line.count == 1 && this.spawned[i] >= this.level.total)) {
                line.remove(at);
                this.score += 1000;
                this.freed++;
                this.slow = 5;
                this.events.push(EV_BOSS, 3, 0, 1000, t.x, t.y, t.z);
                continue;
            }
            if (!order || t.hidden) { continue; }
            if (this.orders % 2 == 0) { this.surge = SURGE; }
            else {
                for (let n = 0, k = at + 2; k < line.count && n < 3; k += 2) {
                    if (line.ghosts[k].kind == KIND_PLAIN && line.ghosts[k].power == 0) { line.ghosts[k].kind = KIND_VEILED; n++; }
                }
            }
            this.events.push(EV_BOSS, this.orders % 2 == 0 ? 2 : 1, g.health, 0, t.x, t.y, t.z);
        }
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
        this.blasts++;
        for (let i = 0; i < this.lines.length; i++) {
            let line = this.lines[i];
            for (let k = line.count - 1; k >= 0; k--) {
                if (k >= line.count) { continue; }
                line.track.at(line.ghosts[k].d);
                let dx = line.track.x - x, dz = line.track.z - z;
                if (!line.track.hidden && dx * dx + dz * dz < BURST_RADIUS * BURST_RADIUS) { n += this.clear(i, k, k, true); }
            }
        }
        // n holds the ghosts of blasts that this one started, so only the first one scores.
        if (--this.blasts == 0) { this.score += n * 15; }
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
        this.streak = 0;
        line.track.at(line.track.length);
        this.events.push(EV_BREACH, this.candles, i, 0, line.track.x, line.track.y, line.track.z);
        if (this.candles <= 0) {
            this.state = LOST;
            this.events.push(EV_LOSE);
            return;
        }
        // The first ghosts escape and the rest is thrown back. The boss never leaves.
        for (let n = 0; n < 4; n++) {
            let boss = line.boss, k = boss == 0 ? 1 : 0;
            if (line.count <= (boss >= 0 ? 2 : 1)) { break; }
            line.remove(k); this.freed++;
        }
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
        let r = REACH;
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

    /** Finds where the held ghost would land. Returns the size of the group it would make, 0 for no ghost. */
    landing(): i32 {
        this.landLine = -1;
        if (!this.trace(this.level.lanternX, this.level.lanternZ, this.aimX, this.aimZ, 30)) { return 0; }
        let line = this.lines[this.hitLine], n = line.meet(this.hitIndex, this.hitFront, this.held);
        this.landLine = this.hitLine; this.landLo = line.lo; this.landHi = line.hi;
        return n;
    }

    /** Moves a shot. Returns false when its flight ends. */
    private fly(f: Shot): bool {
        let reach = SHOT_SPEED * STEP;
        if (this.trace(f.x, f.z, f.dx, f.dz, reach)) {
            let i = this.hitLine, k = this.hitIndex;
            f.x += f.dx * this.hitAt;
            f.z += f.dz * this.hitAt;
            this.hits++;
            if (f.gaps > 0) {
                let bonus = 100 * f.gaps;
                this.score += bonus;
                this.fill(0.08);
                this.events.push(EV_GAP, f.gaps, 0, <f64>bonus, f.x, LANTERN_Y, f.z);
            }
            if (f.bomb) {
                let n = this.blast(f.x, f.z);
                this.events.push(EV_BANISH, n, 0, 0, f.x, LANTERN_Y, f.z);
            } else { this.join(f, i, k, this.hitFront); }
            return false;
        }
        this.countGaps(f, reach);
        f.x += f.dx * reach;
        f.z += f.dz * reach;
        let wx = f.x - this.wispX, wz = f.z - this.wispZ;
        if (this.wispLeft > 0 && wx * wx + wz * wz < (WISP_RADIUS + RADIUS) * (WISP_RADIUS + RADIUS)) {
            this.wispLeft = 0;
            this.score += 250;
            this.fill(0.15);
            this.events.push(EV_WISP, 2, 0, 250, this.wispX, 0.6, this.wispZ);
        }
        if (Math.abs(f.x) > BOARD_X + 1 || Math.abs(f.z) > BOARD_Z + 1) {
            this.streak = 0;
            this.events.push(EV_MISS, f.color, 0, 0, f.x, LANTERN_Y, f.z);
            return false;
        }
        return true;
    }

    private join(f: Shot, i: i32, k: i32, front: bool): void {
        let line = this.lines[i];
        let g = line.make(f.color, KIND_PLAIN, 0);
        let other = line.ghosts[k];
        // With no size it fits between two touching ghosts, then it grows and they make room.
        g.size = 0;
        g.d = other.d + (front ? 0.5 : -0.5) * SPACING * other.size * other.span;
        g.fromX = f.x;
        g.fromZ = f.z;
        g.joining = true;
        // Behind the last ghost of a waiting part, the open space is now behind the new ghost.
        if (!front && other.gap) { other.gap = false; g.gap = true; }
        line.insert(front ? k : k + 1, g);
        this.events.push(EV_JOIN, g.color, g.id, 0, f.x, LANTERN_Y, f.z);
    }

    /** Counts gaps inside a line that the shot flies through. */
    private countGaps(f: Shot, reach: f64): void {
        for (let i = 0; i < this.lines.length; i++) {
            let line = this.lines[i], t = line.track;
            for (let k = 0; k + 1 < line.count; k++) {
                let a = line.ghosts[k].d, b = line.ghosts[k + 1].d;
                if (b < 0) { break; }
                if (a - b < SPACING * 1.9 || line.ghosts[k].id * 2 + i == f.gapAt) { continue; }
                for (let d = b; d < a; d += 0.2) {
                    t.at(d);
                    let along = (t.x - f.x) * f.dx + (t.z - f.z) * f.dz;
                    if (along < 0 || along >= reach || t.hidden) { continue; }
                    let side = (t.x - f.x) * f.dz - (t.z - f.z) * f.dx;
                    if (Math.abs(side) < 0.11) { f.gaps++; f.gapAt = line.ghosts[k].id * 2 + i; return; }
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
        // One place for each try, because the search reads whole paths.
        let x = (this.rng.unit() * 2 - 1) * (BOARD_X - 1), z = (this.rng.unit() * 2 - 1) * (BOARD_Z - 1);
        if (!this.open(x, z)) { this.wispWait = 0.05; return; }
        this.wispWait = 14 + this.rng.unit() * 10;
        this.wispX = x; this.wispZ = z; this.wispLeft = 9;
        this.events.push(EV_WISP, 1, 0, 0, x, 0.6, z);
    }

    /** True for a place that is clear of the lantern, the ghost that waits beside it, and every track. */
    private open(x: f64, z: f64): bool {
        let lx = x - this.level.lanternX, lz = z - this.level.lanternZ;
        if (lx * lx + lz * lz < 6.8) { return false; }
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
            for (let k = 0; k < g.length; k++) { if (g[k].kind != KIND_WILD && g[k].kind != KIND_BOSS) { bits |= 1 << g[k].color; } }
        }
        return bits;
    }

    /** A color that is on the board. Colors near the front come more often, and three times the same is rare. */
    private pickColor(): i32 {
        let bits = this.colorsLeft(), r = this.rng;
        for (let i = 0; i < this.flights.length; i++) { bits |= 1 << this.flights[i].color; }
        if (bits == 0) { return r.int(this.colors); }
        let c = this.anyOf(bits);
        if (r.int(100) < 60) {
            let g = this.lines[r.int(this.lines.length)].ghosts;
            if (g.length > 0) {
                let k = r.int(Math.min(HEAD, g.length) as i32);
                if (g[k].kind != KIND_WILD && g[k].kind != KIND_BOSS) { c = g[k].color; }
            }
        }
        return c == this.next && c == this.last ? this.anyOf(bits) : c;
    }

    private anyOf(bits: i32): i32 {
        let n = 0;
        for (let c = 0; c < 8; c++) { n += (bits >> c) & 1; }
        let k = this.rng.int(n);
        for (let c = 0; c < 8; c++) { if (((bits >> c) & 1) == 1 && k-- == 0) { return c; } }
        return 0;
    }

    /** The lantern never holds a color that has left the board. */
    private keepColors(): void {
        let bits = this.colorsLeft();
        if (bits == 0 || this.shotLive) { return; }
        if ((bits & (1 << this.held)) == 0) { this.held = this.anyOf(bits); }
        if ((bits & (1 << this.next)) == 0) { this.next = this.anyOf(bits); }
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
