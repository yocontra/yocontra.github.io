import { Expect, Tests } from "rive/test";
import { Track } from "./track";
import { KIND_BOSS, KIND_CHAINED, KIND_PLAIN, KIND_VEILED, KIND_WILD, Line, SPACING } from "./line";
import { Level, LOST, POWER_BURST, POWER_REVERSE, POWER_SLOW, Sim, STEP, WON } from "./sim";
import { EV_BOSS, EV_BREACH, EV_FREED, EV_GAP, EV_MATCH, EV_MISS, EV_POP } from "./events";
import { Bot } from "./bot";

function straight(): Track { return new Track([-20, 0, 4, 0, 0, 0, 4, 0, 20, 0, 4, 0]); }

/** A quiet level: nothing enters and nothing walks. */
function still(near: bool = false): Sim {
    let lv = new Level();
    lv.tracks = [straight()];
    if (near) { lv.tracks.push(new Track([-20, 0, 2, 0, 0, 0, 2, 0, 20, 0, 2, 0])); }
    lv.total = 0; lv.speed = 0; lv.rush = 0; lv.colors = 5;
    let s = new Sim(lv);
    put(s.lines[0], "4", 1); // keeps the level from being won
    return s;
}

/** Adds touching ghosts behind the rest. The first letter leads and stands at d. */
function put(line: Line, colors: string, d: f64): void {
    for (let i = 0; i < colors.length; i++) {
        let g = line.make(colors.charCodeAt(i) - 48, KIND_PLAIN, 0);
        g.d = d - <f64>i * SPACING;
        let at = 0;
        while (at < line.count && line.ghosts[at].d > g.d) { at++; }
        line.insert(at, g);
    }
}

function tick(s: Sim, seconds: f64): void {
    let n = <i32>Math.round(seconds / STEP);
    for (let i = 0; i < n; i++) { s.step(); }
}

/** Shoots a color at the ghost with an index and waits for the result. */
function shootAt(s: Sim, i: i32, color: i32, side: f64 = 0): void {
    let t = s.lines[0].track;
    t.at(s.lines[0].ghosts[i].d + side);
    s.aim(t.x, t.z);
    s.held = color;
    s.fire();
    tick(s, 0.6);
}

function count(s: Sim, kind: i32): i32 {
    let n = 0;
    for (let i = 0; i < s.events.count; i++) { if (s.events.get(i).kind == kind) { n++; } }
    return n;
}

function letters(line: Line): string {
    let r = "";
    for (let i = 0; i < line.count; i++) { r += line.ghosts[i].color.toString(); }
    return r;
}

@editTime
function near(e: Expect, a: f64, b: f64, tol: f64): void { e.that(Math.abs(a - b)).lessThanOrEqual(tol); }

function play(seed: i32): Sim {
    let lv = new Level();
    lv.tracks = [new Track([-9, 0, -4, 0, 7, 0, -4, 0, 7, 0, 4, 0, -7, 0, 4, 0, -6, 0, -1.5, 0, 4, 0, -1.6, 0])];
    lv.seed = seed; lv.total = 45; lv.lanternZ = 1.4;
    let s = new Sim(lv);
    let bot = new Bot(s, 0.62, 0.02, seed);
    for (let i = 0; i < 120 * 240 && s.state == 0; i++) { bot.step(STEP); s.events.clear(); }
    return s;
}

export class SimTests extends Tests {
    override run(): void {
        group("track", () => {
            test("samples a curve at equal distances", (e) => {
                let t = new Track([-6, 0, 0, 0, 0, 0, 5, 0, 6, 0, 0, 0]);
                t.at(1);
                let x = t.x, z = t.z;
                for (let d: f64 = 1.5; d < t.length; d += 0.5) {
                    t.at(d);
                    near(e, Math.hypot(t.x - x, t.z - z), 0.5, 0.02);
                    near(e, Math.hypot(t.tx, t.tz), 1, 0.0001);
                    x = t.x; z = t.z;
                }
            });
        });
        group("line", () => {
            test("the front part rolls back and closes a gap between different colors", (e) => {
                let line = new Line(straight());
                put(line, "01", 12); put(line, "23", 5);
                let front = line.ghosts[0].d;
                for (let i = 0; i < 30; i++) { line.move(0, STEP); }
                e.that(line.ghosts[0].d).lessThan(front);
                e.that(line.rushing).is(false);
                for (let i = 0; i < 270; i++) { line.move(0, STEP); }
                near(e, line.ghosts[2].d, 5, 0.001);
                for (let i = 0; i + 1 < line.count; i++) { near(e, line.ghosts[i].d - line.ghosts[i + 1].d, SPACING, 0.001); }
            });
            test("equal colors at a gap pull the front part back as one body", (e) => {
                let line = new Line(straight());
                put(line, "10", 12); put(line, "02", 6);
                for (let i = 0; i < 240; i++) { line.move(0, STEP); }
                near(e, line.ghosts[1].d, 6 + SPACING, 0.001);
                near(e, line.ghosts[0].d, 6 + 2 * SPACING, 0.001);
            });
            test("reverse walks everything back without overlap", (e) => {
                let line = new Line(straight());
                put(line, "012", 9); put(line, "34", 4);
                for (let i = 0; i < 400; i++) { line.move(-0.01, STEP); }
                near(e, line.ghosts[0].d, 5, 0.001);
                for (let i = 0; i + 1 < line.count; i++) { e.that(line.ghosts[i].d - line.ghosts[i + 1].d).greaterThanOrEqual(SPACING - 0.001); }
            });
        });
        group("shot", () => {
            test("joins in front or behind the ghost that it hits", (e) => {
                let s = still(); put(s.lines[0], "01", 20);
                shootAt(s, 0, 3, 0.4);
                e.that(letters(s.lines[0])).is("3014");
                s = still(); put(s.lines[0], "01", 20);
                shootAt(s, 0, 3, -0.4);
                e.that(letters(s.lines[0])).is("0314");
            });
            test("joining never makes a neighbor jump", (e) => {
                let s = still(); put(s.lines[0], "0123", 20);
                s.lines[0].track.at(18.6); s.aim(s.lines[0].track.x, s.lines[0].track.z);
                s.held = 3; s.fire();
                let last = s.lines[0].ghosts[0].d;
                for (let i = 0; i < 90; i++) {
                    s.step();
                    e.that(Math.abs(s.lines[0].ghosts[0].d - last)).lessThan(0.09);
                    last = s.lines[0].ghosts[0].d;
                }
                e.that(s.lines[0].count).is(6);
            });
            test("a miss ends the combo and costs no candle", (e) => {
                let s = still(); s.streak = 4;
                s.aim(0, -5); s.fire(); tick(s, 1);
                e.that(count(s, EV_MISS)).is(1); e.that(s.streak).is(0); e.that(s.candles).is(3);
            });
            test("a tunnel hides ghosts from shots", (e) => {
                let s = still();
                s.lines[0].track = new Track([-20, 0, 4, 1, 0, 0, 4, 1, 20, 0, 4, 1]);
                put(s.lines[0], "000", 20);
                e.that(s.trace(0, 0, 0, 1, 30)).is(false);
            });
            test("a shot through a gap earns a bonus", (e) => {
                let s = still(true);
                put(s.lines[1], "01", 23); put(s.lines[1], "23", 17); put(s.lines[0], "01", 20);
                s.aim(0, 4); s.fire(); tick(s, 0.5);
                e.that(count(s, EV_GAP)).is(1);
            });
        });
        group("match", () => {
            test("three of a color are freed and score", (e) => {
                let s = still(); put(s.lines[0], "1002", 20);
                shootAt(s, 1, 0);
                e.that(letters(s.lines[0])).is("124");
                e.that(count(s, EV_POP)).is(3); e.that(s.score).is(30);
            });
            test("a matching gap makes a chain reaction worth more", (e) => {
                let s = still(); put(s.lines[0], "3110012", 22);
                shootAt(s, 3, 0); tick(s, 1);
                e.that(letters(s.lines[0])).is("324");
                e.that(count(s, EV_MATCH)).is(2); e.that(s.combo).is(2); e.that(s.score).is(30 + 180);
            });
            test("ghosts across an open gap do not match", (e) => {
                let s = still(); put(s.lines[0], "10", 22); put(s.lines[0], "02", 14);
                s.lines[0].ghosts[1].kind = KIND_VEILED;
                shootAt(s, 2, 0);
                e.that(count(s, EV_POP)).is(0);
            });
            test("a wild ghost completes a group", (e) => {
                let s = still(); put(s.lines[0], "1302", 20);
                s.lines[0].ghosts[1].kind = KIND_WILD;
                shootAt(s, 2, 0);
                e.that(letters(s.lines[0])).is("124");
            });
            test("a chained ghost needs two matches", (e) => {
                let s = still(); put(s.lines[0], "1002", 20);
                s.lines[0].ghosts[1].kind = KIND_CHAINED;
                shootAt(s, 2, 0);
                e.that(letters(s.lines[0])).is("1024");
                e.that(s.lines[0].ghosts[1].kind).is(KIND_PLAIN); e.that(count(s, EV_FREED)).is(1);
            });
            test("a match beside a veil lifts it", (e) => {
                let s = still(); put(s.lines[0], "3001", 20);
                s.lines[0].ghosts[0].kind = KIND_VEILED;
                shootAt(s, 1, 0, -0.1);
                e.that(s.lines[0].ghosts[0].kind).is(KIND_PLAIN);
            });
        });
        group("powers and Banish", () => {
            test("slow and reverse change the pace", (e) => {
                let s = still(); s.level.speed = 1; put(s.lines[0], "1002", 20);
                tick(s, 0.1);
                let normal = s.pace(0);
                s.lines[0].ghosts[1].power = POWER_SLOW; shootAt(s, 1, 0);
                e.that(s.pace(0)).lessThan(normal * 0.5);
                s.reverse = 1; e.that(s.pace(0)).lessThan(0);
                e.that(POWER_REVERSE).is(2);
            });
            test("a burst frees the ghosts around it", (e) => {
                let s = still(); put(s.lines[0], "31002123", 24);
                s.lines[0].ghosts[2].power = POWER_BURST; shootAt(s, 2, 0);
                e.that(s.lines[0].count).lessThan(5);
            });
            test("Banish needs a full charge, can be canceled, and then clears an area", (e) => {
                let s = still(); put(s.lines[0], "0123012", 23);
                e.that(s.arm()).is(false);
                s.charge = 1; e.that(s.arm()).is(true); e.that(s.arm()).is(true); e.that(s.armed).is(false); e.that(s.charge).is(1);
                s.arm(); shootAt(s, 3, 0);
                e.that(s.charge).is(0); e.that(s.lines[0].count).lessThan(5);
            });
        });
        group("run", () => {
            test("a breach costs one candle and the third one ends the run", (e) => {
                let s = still();
                for (let k = 0; k < 3; k++) {
                    put(s.lines[0], "0123012", s.lines[0].track.length + 0.1);
                    s.reverse = 0; tick(s, 0.05);
                    e.that(s.candles).is(2 - k);
                    while (s.lines[0].count > 0) { s.lines[0].remove(0); }
                }
                e.that(count(s, EV_BREACH)).is(3); e.that(s.state).is(LOST);
            });
            test("a gap that closes while the line walks back still makes a chain", (e) => {
                let s = still(), l = s.lines[0]; put(l, "01", 24); put(l, "11", 20);
                s.reverse = 1.7; tick(s, 3);
                e.that(count(s, EV_MATCH)).is(1);
            });
            test("two gaps that close together both match", (e) => {
                let s = still(), l = s.lines[0]; put(l, "011", 26); put(l, "1", 22); put(l, "22", 22 - SPACING); put(l, "23", 18);
                s.reverse = 2.6; tick(s, 4);
                e.that(count(s, EV_MATCH)).is(2);
            });
            test("a shot at the back of a waiting part is not a chain", (e) => {
                let s = still(), l = s.lines[0]; put(l, "011", 24); put(l, "3", 12);
                l.track.at(l.ghosts[2].d - 0.45); s.held = 1; s.aim(l.track.x, l.track.z); tick(s, 0.1); s.fire(); tick(s, 0.6);
                e.that(count(s, EV_MATCH)).is(1); e.that(s.score).is(30);
            });
            test("a run on a used endless level starts again with three colors", (e) => {
                let lv = new Level();
                lv.tracks = [straight()]; lv.endless = true; lv.colors = 5; lv.speed = 1;
                let s = new Sim(lv);
                tick(s, 4);
                e.that(s.colors).is(3); e.that(s.held).lessThan(3); e.that(s.next).lessThan(3); e.that(lv.colors).is(5);
            });
            test("three shots can fly, and a second landing does not cut a chain", (e) => {
                let s = still(); put(s.lines[0], "3110012", 22);
                for (let i = 0; i < 4; i++) { s.aim(-20, 0); s.fire(); tick(s, 0.18); }
                e.that(s.shots).greaterThanOrEqual(3); e.that(s.flights.length).lessThanOrEqual(3);
            });
            test("the boss leads, is hurt by matches beside it, and gives up", (e) => {
                let s = still(), line = s.lines[0], b = line.make(0, KIND_BOSS, 0);
                s.level.boss = 1; b.d = 24; b.span = 1.5; b.health = 1;
                line.insert(0, b);
                put(line, "0012", 24 - 1.25 * SPACING);
                let at = line.ghosts[1];
                line.track.at(at.d); s.held = 0; s.aim(line.track.x, line.track.z); s.fire(); tick(s, 1.2);
                e.that(count(s, EV_BOSS)).greaterThanOrEqual(2); e.that(line.ghosts[0].kind == KIND_BOSS).is(false);
            });
            test("a breach never takes the boss, even with a ghost before them", (e) => {
                let s = still(), line = s.lines[0];
                put(line, "0123", 20);
                let b = line.make(0, KIND_BOSS, 0); b.d = 21.5; b.span = 1.5; b.health = 3;
                line.insert(0, b);
                let front = line.make(1, 0, 0); front.d = line.track.length + 0.1;
                line.insert(0, front);
                let before = line.count;
                tick(s, 0.05);
                e.that(count(s, EV_BREACH)).is(1); e.that(line.boss).is(0); e.that(line.count).is(before - 4);
            });
            test("a boss at the door costs one candle, also when a ghost joins behind them", (e) => {
                for (let at: f64 = 0.3; at < 0.7; at += 0.02) {
                    let s = still(), line = s.lines[0], b = line.make(0, KIND_BOSS, 0);
                    b.d = line.track.length - at; b.span = 1.55; b.health = 3;
                    line.insert(0, b);
                    put(line, "01230123", b.d - 1.275 * SPACING);
                    let g = line.make(2, 0, 0); g.d = b.d - 1.0; g.size = 0; g.joining = true;
                    line.insert(1, g);
                    tick(s, 0.5);
                    e.that(s.candles).greaterThanOrEqual(2);
                }
            });
            test("the lantern holds only colors that are on the board", (e) => {
                let s = still(); s.held = 0; s.next = 1; tick(s, 0.05);
                e.that(s.held).is(4); e.that(s.next).is(4);
            });
            test("the same seed gives the same run", (e) => {
                e.that(play(7).hash()).is(play(7).hash());
                e.that(play(7).hash()).never.is(play(8).hash());
            });
            test("frame rate does not change the result", (e) => {
                let a = still(), b = still();
                a.level.speed = 1; b.level.speed = 1;
                put(a.lines[0], "0011223", 15); put(b.lines[0], "0011223", 15);
                for (let i = 0; i < 120; i++) { a.advance(1.0 / 30.0 + 0.0000001); }
                for (let i = 0; i < 480; i++) { b.advance(1.0 / 120.0 + 0.000000025); }
                e.that(a.hash()).is(b.hash());
            });
            test("a careful bot wins a normal level", (e) => {
                let wins = 0;
                for (let i = 1; i <= 5; i++) { if (play(i).state == WON) { wins++; } }
                e.that(wins).greaterThanOrEqual(4);
            });
        });
    }
}