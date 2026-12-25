// Plays the real rules, to check levels. Skill sets how often and how well it shoots.
import { Rng } from "./rng";
import { Sim, PLAYING } from "./sim";
import { KIND_BOSS } from "./line";

const RAYS: i32 = 120;

export class Bot {
    private sim: Sim;
    private rng: Rng;
    private wait: f64 = 1;
    private pace: f64;   // seconds between shots
    private error: f64;  // aim error in radians
    private sight: f64;  // part of the targets that it sees, people miss many

    constructor(sim: Sim, pace: f64, error: f64, seed: i32, sight: f64 = 1) {
        this.sim = sim; this.pace = pace; this.error = error; this.sight = sight;
        this.rng = new Rng(seed);
    }

    /** Runs one simulation step and shoots when it is time. */
    step(dt: f64): void { this.act(dt); this.sim.step(); }

    /** Shoots when it is time. */
    act(dt: f64): void {
        let s = this.sim;
        this.wait -= dt;
        if (this.wait <= 0 && s.state == PLAYING) {
            this.wait = this.pace * (0.7 + 0.6 * this.rng.unit());
            this.shoot();
        }
    }

    private shoot(): void {
        let s = this.sim;
        if (s.ready && s.danger) { s.arm(); }
        let bestX: f64 = 0, bestZ: f64 = 1, best: f64 = -1, swap = false;
        for (let k = 0; k < RAYS; k++) {
            if (this.sight < 1 && this.rng.unit() > this.sight) { continue; }
            let a = <f64>k / <f64>RAYS * 6.283185307;
            let dx = Math.cos(a), dz = Math.sin(a);
            if (!s.trace(s.level.lanternX, s.level.lanternZ, dx, dz, 30)) { continue; }
            let i = s.hitLine, at = s.hitIndex, front = s.hitFront;
            let urgent = s.lines[i].ghosts[at].d / s.lines[i].track.length;
            for (let c = 0; c < 2; c++) {
                let v = this.value(i, at, front, c == 0 ? s.held : s.next) + urgent * 0.8 - <f64>c * 0.05;
                if (v > best) { best = v; bestX = dx; bestZ = dz; swap = c == 1; }
            }
        }
        if (best < 0) { return; }
        if (swap && !s.armed) { s.swap(); }
        s.aim(s.level.lanternX + bestX, s.level.lanternZ + bestZ);
        s.turn((this.rng.unit() - 0.5) * 2 * this.error);
        s.fire();
    }

    /** Size of the group that a color makes at a place, with a bonus for a match, more beside the boss. */
    private value(i: i32, at: i32, front: bool, color: i32): f64 {
        let line = this.sim.lines[i], n = line.meet(at, front, color);
        if (n < 3) { return <f64>(n - 1); }
        let boss = (line.lo > 0 && line.ghosts[line.lo - 1].kind == KIND_BOSS) || (line.hi + 1 < line.count && line.ghosts[line.hi + 1].kind == KIND_BOSS);
        return 3.0 + <f64>n * 0.3 + (boss ? 1.5 : 0);
    }
}
