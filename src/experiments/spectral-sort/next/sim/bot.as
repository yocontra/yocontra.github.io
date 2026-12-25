// Plays the real rules, to check levels. Skill sets how often and how well it shoots.
import { Rng } from "./rng";
import { Sim, PLAYING } from "./sim";
import { KIND_VEILED } from "./line";

const RAYS: i32 = 120;

export class Bot {
    private sim: Sim;
    private rng: Rng;
    private wait: f64 = 1;
    private pace: f64;   // seconds between shots
    private error: f64;  // aim error in radians

    constructor(sim: Sim, pace: f64, error: f64, seed: i32) {
        this.sim = sim; this.pace = pace; this.error = error;
        this.rng = new Rng(seed);
    }

    /** Runs one simulation step and shoots when it is time. */
    step(dt: f64): void { this.act(dt); this.sim.step(); }

    /** Shoots when it is time. */
    act(dt: f64): void {
        let s = this.sim;
        this.wait -= dt;
        if (this.wait <= 0 && s.state == PLAYING && !s.shotLive) {
            this.wait = this.pace * (0.7 + 0.6 * this.rng.unit());
            this.shoot();
        }
    }

    private shoot(): void {
        let s = this.sim;
        if (s.ready && s.danger) { s.arm(); }
        let bestX: f64 = 0, bestZ: f64 = 1, best: f64 = -1, swap = false;
        for (let k = 0; k < RAYS; k++) {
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

    /** Size of the group that a color makes at a place, with a bonus for a match. */
    private value(i: i32, at: i32, front: bool, color: i32): f64 {
        let line = this.sim.lines[i], g = line.ghosts;
        let n = 1;
        let a = front ? at - 1 : at, b = front ? at : at + 1;
        if (a >= 0 && a + 1 < g.length && !line.touching(a) && !front) { b = g.length; }
        for (let k = a; k >= 0 && line.fits(k, color); k--) {
            n++;
            if (k > 0 && !line.touching(k - 1)) { break; }
        }
        for (let k = b; k < g.length && line.fits(k, color); k++) {
            n++;
            if (k + 1 < g.length && !line.touching(k)) { break; }
        }
        if (g[at].kind == KIND_VEILED) { n = 1; }
        return n >= 3 ? 3.0 + <f64>n * 0.3 : <f64>(n - 1);
    }
}
