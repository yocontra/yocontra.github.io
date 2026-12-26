// Frames the board on any screen. A tall screen looks along the long side of the board.
import { BOARD_X, BOARD_Z } from '../simulation/sim.ts';

export const FOV: number = 0.56;
// Radians above the floor. A tall screen has space for the far wall, a wide screen must look lower to show it.
const TALL: number = 1.00;
const WIDE: number = 0.84;
const EDGE: number = 0.35;

export class Camera {
    yaw: number = 0;      // 0 looks toward -z, half pi looks toward -x
    ex: number = 0; ey: number = 10; ez: number = 10;
    rx: number = 1; rz: number = 0;            // right
    ux: number = 0; uy: number = 1; uz: number = 0;
    fx: number = 0; fy: number = 0; fz: number = -1;
    tx: number = 0; tz: number = 0;   // what it looks at
    private tilt: number = WIDE;
    shake: number = 0;
    zoom: number = 1;
    intro: number = 0;    // 1 at the start of a level: low and close, then it rises
    private w: number = 1;
    private h: number = 1;
    private dist: number = 20;
    private rise: number = 0;

    /** Finds the nearest place that keeps the board between the top and bottom bars. */
    fit(w: number, h: number, top: number, bottom: number, side: number): void {
        this.w = w; this.h = h;
        this.yaw = w >= h ? 0 : Math.PI * 0.5;
        this.tilt = w >= h ? WIDE : TALL;
        let intro = this.intro;
        this.shake = 0; this.intro = 0;
        let lo: number = 6, hi: number = 70;
        for (let i = 0; i < 24; i++) {
            this.dist = (lo + hi) * 0.5;
            if (this.settle(top, bottom, side)) { hi = this.dist; } else { lo = this.dist; }
        }
        this.dist = hi;
        this.settle(top, bottom, side);
        this.intro = intro;
        this.place(0);
    }

    /** Centers the board in the free area. Returns true when all of it is visible. */
    private settle(top: number, bottom: number, side: number): boolean {
        this.rise = 0;
        let span: number = 0, wide: number = 0;
        for (let k = 0; k < 3; k++) {
            this.place(0);
            let min: number = 1e9, max: number = -1e9;
            wide = 0;
            for (let i = 0; i < 4; i++) {
                let x = (BOARD_X + EDGE) * (i % 2 === 0 ? -1 : 1), z = (BOARD_Z + EDGE) * (i < 2 ? -1 : 1);
                this.project(x, i < 2 ? 0.9 : 0, z);
                min = Math.min(min, this.sy); max = Math.max(max, this.sy);
                wide = Math.max(wide, Math.abs(this.sx - this.w * 0.5));
            }
            span = max - min;
            let want = (top + this.h - bottom) * 0.5;
            this.rise += ((min + max) * 0.5 - want) / this.h * 2 * Math.tan(FOV * 0.5) * this.dist / Math.sin(this.tilt);
        }
        this.place(0);
        return span <= this.h - top - bottom && wide <= this.w * 0.5 - side;
    }

    place(time: number): void {
        let k = this.intro * this.intro * (3 - 2 * this.intro), tilt = this.tilt - k * 0.42, yaw = this.yaw + k * 0.30;
        let sy = Math.sin(yaw), cy = Math.cos(yaw);
        let flat = Math.cos(tilt), up = Math.sin(tilt);
        let s = this.shake * 0.16, d = this.dist * this.zoom * (1 - k * 0.38);
        let tx = sy * this.rise + Math.sin(time * 71) * s, tz = cy * this.rise + Math.sin(time * 83 + 1) * s;
        this.ex = tx + sy * flat * d; this.ey = up * d; this.ez = tz + cy * flat * d;
        this.fx = -sy * flat; this.fy = -up; this.fz = -cy * flat;
        this.rx = cy; this.rz = -sy;
        this.ux = -sy * up; this.uy = flat; this.uz = -cy * up;
        this.tx = tx; this.tz = tz;
    }

    // Results of project().
    sx: number = 0;
    sy: number = 0;

    /** World to screen. */
    project(x: number, y: number, z: number): void {
        let dx = x - this.ex, dy = y - this.ey, dz = z - this.ez;
        let depth = dx * this.fx + dy * this.fy + dz * this.fz;
        let k = this.h * 0.5 / Math.tan(FOV * 0.5) / Math.max(0.1, depth);
        this.sx = this.w * 0.5 + (dx * this.rx + dz * this.rz) * k;
        this.sy = this.h * 0.5 - (dx * this.ux + dy * this.uy + dz * this.uz) * k;
    }

    // Results of pick().
    px: number = 0;
    pz: number = 0;

    /** Screen to a flat plane at a height. */
    pick(sx: number, sy: number, height: number): void {
        let k = Math.tan(FOV * 0.5) / (this.h * 0.5);
        let a = (sx - this.w * 0.5) * k, b = (this.h * 0.5 - sy) * k;
        let dx = this.fx + this.rx * a + this.ux * b, dy = this.fy + this.uy * b, dz = this.fz + this.rz * a + this.uz * b;
        let t = (height - this.ey) / Math.min(-0.01, dy);
        this.px = this.ex + dx * t;
        this.pz = this.ez + dz * t;
    }
}
