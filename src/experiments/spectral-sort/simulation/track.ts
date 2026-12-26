// An authored path. Control points become a smooth curve, sampled at equal distances.
// Points are x, y, z, hidden: y lifts bridges, hidden marks tunnels that block shots.
const STEP: number = 0.05;
const STRIDE: number = 4;
const FINE: number = 48;
const RAMP: number = 4.4;   // length of the way up to a bridge

export class Track {
    length: number = 0;
    count: number = 0;
    private data: number[] = [];

    // Results of the last at() call.
    x: number = 0;
    y: number = 0;
    z: number = 0;
    tx: number = 0;
    tz: number = 1;
    hidden: boolean = false;

    constructor(points: number[]) {
        let n = points.length / STRIDE;
        let px = points[0], py = points[1], pz = points[2];
        let carry: number = 0;
        this.push(px, py, pz, points[3]);
        for (let i = 0; i < n - 1; i++) {
            let a = i > 0 ? i - 1 : 0;
            let d = i + 2 < n ? i + 2 : n - 1;
            for (let k = 1; k <= FINE; k++) {
                let t = k / FINE;
                let x = spline(points, a, i, d, 0, t);
                // Height eases between the points. A spline would dip below the floor beside a bridge.
                let y0 = points[i * STRIDE + 1], y = y0 + (points[(i + 1) * STRIDE + 1] - y0) * t * t * (3 - 2 * t);
                let z = spline(points, a, i, d, 2, t);
                let h = points[(t < 0.5 ? i : i + 1) * STRIDE + 3];
                let dx = x - px, dy = y - py, dz = z - pz;
                let len = Math.sqrt(dx * dx + dz * dz);
                let at = STEP - carry;
                while (at <= len) {
                    let u = at / len;
                    this.push(px + dx * u, py + dy * u, pz + dz * u, h);
                    at += STEP;
                }
                carry = len - (at - STEP);
                px = x; py = y; pz = z;
            }
        }
        this.length = (this.count - 1) * STEP;
        this.ramps();
    }

    /** Gives each bridge a long, soft way up and down. The highest part keeps its height. */
    private ramps(): void {
        let top: number = 0, g = this.data, n = this.count;
        for (let i = 0; i < n; i++) { top = Math.max(top, g[i * STRIDE + 1]); }
        if (top === 0) { return; }
        // Distance to the nearest high part: one look forward and one look back.
        let near: number[] = [], far: number = RAMP;
        for (let i = 0; i < n; i++) { far = g[i * STRIDE + 1] > top * 0.8 ? 0 : far + STEP; near.push(far); }
        far = RAMP;
        for (let i = n - 1; i >= 0; i--) {
            far = g[i * STRIDE + 1] > top * 0.8 ? 0 : far + STEP;
            let u = Math.max(0, 1 - Math.min(far, near[i]) / RAMP);
            g[i * STRIDE + 1] = top * u * u * (3 - 2 * u);
        }
    }

    private push(x: number, y: number, z: number, h: number): void {
        this.data.push(x);
        this.data.push(y);
        this.data.push(z);
        this.data.push(h);
        this.count++;
    }

    /** Reads position, heading and cover at a distance. Off the ends it continues straight. */
    at(d: number): void {
        let last = this.count - 1;
        let f = d / STEP;
        let i = Math.floor(f);
        if (i < 0) { i = 0; }
        if (i > last - 1) { i = last - 1; }
        let u = f - i;
        let o = i * STRIDE;
        let g = this.data;
        let dx = g[o + 4] - g[o], dy = g[o + 5] - g[o + 1], dz = g[o + 6] - g[o + 2];
        this.x = g[o] + dx * u;
        this.y = g[o + 1] + dy * u;
        this.z = g[o + 2] + dz * u;
        let l = Math.sqrt(dx * dx + dz * dz);
        if (l > 0.000001) { this.tx = dx / l; this.tz = dz / l; }
        this.hidden = g[o + 3] > 0.5;
    }
}

function spline(p: number[], a: number, b: number, d: number, k: number, t: number): number {
    let p0 = p[a * STRIDE + k], p1 = p[b * STRIDE + k], p2 = p[(b + 1) * STRIDE + k], p3 = p[d * STRIDE + k];
    let t2 = t * t, t3 = t2 * t;
    return 0.5 * (2.0 * p1 + (p2 - p0) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
        + (3.0 * p1 - p0 - 3.0 * p2 + p3) * t3);
}
