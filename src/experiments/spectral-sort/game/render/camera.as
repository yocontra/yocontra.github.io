// Frames the board on any screen. A tall screen looks along the long side of the board.
import { Mat4 } from "rive/mat4";
import { BOARD_X, BOARD_Z } from "../sim/sim";

const FOV: f64 = 0.56;
const TILT: f64 = 1.02;  // radians above the floor
const EDGE: f64 = 0.35;

export class Camera {
    yaw: f64 = 0;      // 0 looks toward -z, half pi looks toward -x
    ex: f64 = 0; ey: f64 = 10; ez: f64 = 10;
    rx: f64 = 1; rz: f64 = 0;            // right
    ux: f64 = 0; uy: f64 = 1; uz: f64 = 0;
    fx: f64 = 0; fy: f64 = 0; fz: f64 = -1;
    view: Mat4 = Mat4.identity();
    shake: f64 = 0;
    zoom: f64 = 1;
    intro: f64 = 0;    // 1 at the start of a level: low and close, then it rises
    private aspect: f64 = 1;
    private w: f64 = 1;
    private h: f64 = 1;
    private dist: f64 = 20;
    private rise: f64 = 0;

    /** Finds the nearest place that keeps the board between the top and bottom bars. */
    fit(w: f64, h: f64, top: f64, bottom: f64, side: f64): void {
        this.w = w; this.h = h; this.aspect = w / h;
        this.yaw = w >= h ? 0 : Math.PI * 0.5;
        let intro = this.intro;
        this.shake = 0; this.intro = 0;
        let lo: f64 = 6, hi: f64 = 70;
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
    private settle(top: f64, bottom: f64, side: f64): bool {
        this.rise = 0;
        let span: f64 = 0, wide: f64 = 0;
        for (let k = 0; k < 3; k++) {
            this.place(0);
            let min: f64 = 1e9, max: f64 = -1e9;
            wide = 0;
            for (let i = 0; i < 4; i++) {
                let x = (BOARD_X + EDGE) * (i % 2 == 0 ? -1 : 1), z = (BOARD_Z + EDGE) * (i < 2 ? -1 : 1);
                this.project(x, i < 2 ? 0.9 : 0, z);
                min = Math.min(min, this.sy); max = Math.max(max, this.sy);
                wide = Math.max(wide, Math.abs(this.sx - this.w * 0.5));
            }
            span = max - min;
            let want = (top + this.h - bottom) * 0.5;
            this.rise += ((min + max) * 0.5 - want) / this.h * 2 * Math.tan(FOV * 0.5) * this.dist / Math.sin(TILT);
        }
        this.place(0);
        return span <= this.h - top - bottom && wide <= this.w * 0.5 - side;
    }

    place(time: f64): void {
        let k = this.intro * this.intro * (3 - 2 * this.intro), tilt = TILT - k * 0.42, yaw = this.yaw + k * 0.30;
        let sy = Math.sin(yaw), cy = Math.cos(yaw);
        let flat = Math.cos(tilt), up = Math.sin(tilt);
        let s = this.shake * 0.16, d = this.dist * this.zoom * (1 - k * 0.38);
        let tx = sy * this.rise + Math.sin(time * 71) * s, tz = cy * this.rise + Math.sin(time * 83 + 1) * s;
        this.ex = tx + sy * flat * d; this.ey = up * d; this.ez = tz + cy * flat * d;
        this.fx = -sy * flat; this.fy = -up; this.fz = -cy * flat;
        this.rx = cy; this.rz = -sy;
        this.ux = -sy * up; this.uy = flat; this.uz = -cy * up;
        this.view = Mat4.perspective(<f32>FOV, <f32>this.aspect, 1.0, 120.0)
            * Mat4.lookAt(<f32>this.ex, <f32>this.ey, <f32>this.ez, <f32>tx, 0, <f32>tz, 0, 1, 0);
    }

    // Results of project().
    sx: f64 = 0;
    sy: f64 = 0;

    /** World to screen. */
    project(x: f64, y: f64, z: f64): void {
        let dx = x - this.ex, dy = y - this.ey, dz = z - this.ez;
        let depth = dx * this.fx + dy * this.fy + dz * this.fz;
        let k = this.h * 0.5 / Math.tan(FOV * 0.5) / Math.max(0.1, depth);
        this.sx = this.w * 0.5 + (dx * this.rx + dz * this.rz) * k;
        this.sy = this.h * 0.5 - (dx * this.ux + dy * this.uy + dz * this.uz) * k;
    }

    // Results of pick().
    px: f64 = 0;
    pz: f64 = 0;

    /** Screen to a flat plane at a height. */
    pick(sx: f64, sy: f64, height: f64): void {
        let k = Math.tan(FOV * 0.5) / (this.h * 0.5);
        let a = (sx - this.w * 0.5) * k, b = (this.h * 0.5 - sy) * k;
        let dx = this.fx + this.rx * a + this.ux * b, dy = this.fy + this.uy * b, dz = this.fz + this.rz * a + this.uz * b;
        let t = (height - this.ey) / Math.min(-0.01, dy);
        this.px = this.ex + dx * t;
        this.pz = this.ez + dz * t;
    }
}
