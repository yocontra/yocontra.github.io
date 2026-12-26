import { Tests } from "rive/test";
import { Track } from "../sim/track";
import { Bot } from "../sim/bot";
import { Level, PLAYING, Sim, STEP, WON } from "../sim/sim";
import { campaign, DAILY, ENDLESS, LEVELS, levelName, seeded, WEEKLY } from "./levels";
import { ROOMS } from "./rooms";

const CLEAR: f64 = 1.9;   // free floor around the lantern

function nearest(t: Track, x: f64, z: f64): f64 {
    let best: f64 = 99;
    for (let d: f64 = 0; d < t.length; d += 0.2) { t.at(d); best = Math.min(best, Math.sqrt((t.x - x) * (t.x - x) + (t.z - z) * (t.z - z))); }
    return best;
}
function lowest(t: Track): f64 {
    let y: f64 = 0;
    for (let d: f64 = 0; d < t.length; d += 0.2) { t.at(d); y = Math.min(y, t.y); }
    return y;
}
function wins(lv: Level): bool {
    let s = new Sim(lv), b = new Bot(s, 1.0, 0.02, 3);
    while (s.state == PLAYING && s.time < 400) { b.step(STEP); s.events.clear(); }
    return s.state == WON;
}

/** The smallest distances between parts of the paths: side by side, above each other, and to a door. */
class Clear {
    lane: f64 = 99;
    under: f64 = 99;
    door: f64 = 99;
    constructor(tracks: Array<Track>) {
        for (let a = 0; a < tracks.length; a++) {
            for (let b = a; b < tracks.length; b++) {
                let s = tracks[a], t = tracks[b];
                for (let d: f64 = 0; d < s.length; d += 0.3) {
                    s.at(d);
                    let x = s.x, y = s.y, z = s.z;
                    for (let k: f64 = a == b ? d + 2.4 : 0; k < t.length; k += 0.3) {
                        t.at(k);
                        let far = Math.sqrt((x - t.x) * (x - t.x) + (z - t.z) * (z - t.z)), high = Math.abs(t.y - y);
                        if (high > 0.9) { if (far < 0.35) { this.under = Math.min(this.under, high); } continue; }
                        this.lane = Math.min(this.lane, far);
                        if ((k > t.length - 0.6 && (a != b || d < t.length - 3)) || (a != b && d > s.length - 0.6)) { this.door = Math.min(this.door, far); }
                    }
                }
            }
        }
    }
}

export class LevelsTest extends Tests {
    override run(): void {
        test("every level is complete and keeps the lantern clear", (e) => {
            e.that(ROOMS * 5).is(LEVELS);
            for (let i = 0; i < LEVELS; i++) {
                let lv = campaign(i, 1);
                e.that(levelName(i).length).greaterThan(0);
                e.that(lv.colors).greaterThanOrEqual(3); e.that(lv.colors).lessThanOrEqual(5);
                for (let k = 0; k < lv.tracks.length; k++) {
                    let t = lv.tracks[k];
                    t.at(0); e.that(t.hidden).is(true);
                    e.that(lowest(t)).greaterThanOrEqual(0);
                    e.that(nearest(t, lv.lanternX, lv.lanternZ)).greaterThan(CLEAR);
                }
            }
        });
        test("ghosts have room beside, under and at the end of every path", (e) => {
            for (let i = 0; i < LEVELS; i++) {
                let c = new Clear(campaign(i, 1).tracks);
                e.that(c.lane).greaterThan(1.3); e.that(c.under).greaterThan(1.6); e.that(c.door).greaterThan(1.9);
            }
        });
        test("the daily run is the same for one day and differs between days", (e) => {
            let a = new Sim(seeded(DAILY, 500, 1)), b = new Sim(seeded(DAILY, 500, 1)), c = new Sim(seeded(DAILY, 501, 1));
            for (let i = 0; i < 1200; i++) { a.step(); b.step(); c.step(); }
            e.that(a.hash() == b.hash()).is(true); e.that(a.hash() == c.hash()).is(false);
        });
        test("no level sends a long row of one color", (e) => {
            let longest = 0;
            for (let i = 0; i < LEVELS; i++) {
                let s = new Sim(campaign(i, 1)), line = s.lines[0], row = 0;
                for (let k = 0; k < 900; k++) { s.step(); }
                for (let k = 0; k < line.count; k++) {
                    let g = line.ghosts[k];
                    row = k > 0 && g.color == line.ghosts[k - 1].color ? row + 1 : 1;
                    if (row > longest) { longest = row; }
                }
            }
            e.that(longest < 6).is(true);   // the boss carries color 0, so it can add one
        });
        test("weekly twist 1 can be won", (e) => { e.that(wins(seeded(WEEKLY, 1, 1))).is(true); });
        test("weekly twist 2 can be won", (e) => { e.that(wins(seeded(WEEKLY, 2, 1))).is(true); });
        test("weekly twist 3 can be won", (e) => { e.that(wins(seeded(WEEKLY, 3, 1))).is(true); });
        test("weekly twist 4 can be won", (e) => { e.that(wins(seeded(WEEKLY, 4, 1))).is(true); });
        test("the first level can be won", (e) => { e.that(wins(campaign(0, 1))).is(true); });
        test("the last level can be won", (e) => { 
            // One deal can be unlucky, also for a good player.
            let won = false;
            for (let deal = 0; deal < 3 && !won; deal++) { let lv = campaign(LEVELS - 1, 1); lv.seed += deal; won = wins(lv); }
            e.that(won).is(true);
        });
        test("the endless night gets harder", (e) => {
            let s = new Sim(seeded(ENDLESS, 3, 1));
            e.that(s.colors).is(3);
            s.freed = 130; s.step();
            e.that(s.colors).is(5);
        });
    }
}
