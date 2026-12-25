// One line of ghosts on one track. Index 0 is the leader, nearest the door.
import { Track } from "./track";

export const SPACING: f64 = 0.92;
export const KIND_PLAIN: i32 = 0;
export const KIND_VEILED: i32 = 1;  // color hidden until a neighbor is freed
export const KIND_CHAINED: i32 = 2; // the first match breaks the chain, the second frees it
export const KIND_WILD: i32 = 3;    // matches every color

const TOUCH: f64 = 0.0001;
const JOIN_TIME: f64 = 0.11;
const PULL_ACCEL: f64 = 26;
const PULL_MAX: f64 = 13;

export class Ghost {
    id: i32 = 0;
    color: i32 = 0;
    kind: i32 = 0;
    power: i32 = 0;
    d: f64 = 0;
    size: f64 = 1;   // grows from 0 while a shot joins, and the neighbors make room
    fromX: f64 = 0;  // where the shot touched the line
    fromZ: f64 = 0;
    pull: f64 = 0;   // speed of a front part that rushes back, kept on its last ghost
    gap: bool = false;     // there is open space behind this ghost
    joining: bool = false; // a shot that has not been tested for a match yet
}

export class Line {
    track: Track;
    ghosts: Array<Ghost> = [];
    private pool: Array<Ghost> = [];
    private ids: i32 = 0;

    constructor(track: Track) { this.track = track; }

    get count(): i32 { return this.ghosts.length; }
    /** Distance of the leader from the door. */
    get left(): f64 { return this.ghosts.length > 0 ? this.track.length - this.ghosts[0].d : this.track.length; }

    make(color: i32, kind: i32, power: i32): Ghost {
        let g = this.pool.length > 0 ? this.pool.pop() : new Ghost();
        g.id = ++this.ids; g.color = color; g.kind = kind; g.power = power;
        g.d = 0; g.size = 1; g.pull = 0; g.gap = false; g.joining = false;
        return g;
    }

    remove(i: i32): void {
        this.pool.push(this.ghosts[i]);
        this.ghosts.splice(i, 1);
    }

    insert(i: i32, g: Ghost): void {
        this.ghosts.push(g);
        for (let k = this.ghosts.length - 1; k > i; k--) { this.ghosts[k] = this.ghosts[k - 1]; }
        this.ghosts[i] = g;
    }

    /** Room that ghosts i and i + 1 need between their centers. */
    room(i: i32): f64 { return SPACING * 0.5 * (this.ghosts[i].size + this.ghosts[i + 1].size); }
    touching(i: i32): bool { return this.ghosts[i].d - this.ghosts[i + 1].d <= this.room(i) + TOUCH; }

    fits(i: i32, color: i32): bool {
        let g = this.ghosts[i];
        return g.kind == KIND_WILD || (g.kind != KIND_VEILED && g.color == color);
    }

    /** True when the ghosts on both sides of a gap attract each other. */
    attracts(i: i32): bool {
        let a = this.ghosts[i], b = this.ghosts[i + 1];
        if (a.kind == KIND_VEILED || b.kind == KIND_VEILED) { return false; }
        return a.kind == KIND_WILD || b.kind == KIND_WILD || a.color == b.color;
    }

    /**
     * Moves the line. The tail part walks and pushes what it touches. A part in front of a gap
     * stands still, or rushes back when the colors at the gap match.
     * Returns the index in front of a gap that closed in this step, or -1.
     */
    move(walk: f64, dt: f64): i32 {
        let g = this.ghosts;
        let n = g.length;
        for (let i = 0; i < n; i++) {
            if (g[i].size < 1) { g[i].size = Math.min(1, g[i].size + dt / JOIN_TIME); }
        }
        if (n == 0) { return -1; }
        let closed = -1;
        if (walk < 0) {
            // Reverse: the front part walks back and pushes the rest toward the entry.
            g[0].d += walk;
            for (let i = 1; i < n; i++) {
                let lim = g[i - 1].d - this.room(i - 1);
                if (g[i].d > lim) { g[i].d = lim; }
            }
            return -1;
        }
        g[n - 1].d += walk;
        for (let i = n - 2; i >= 0; i--) {
            let need = g[i + 1].d + this.room(i);
            if (g[i].d < need) {
                if (g[i].gap) { closed = i; g[i].gap = false; }
                g[i].d = need;
                g[i].pull = 0;
                continue;
            }
            if (g[i].d - need <= TOUCH) { continue; }
            g[i].gap = true;
            if (!this.attracts(i)) { g[i].pull = 0; continue; }
            g[i].pull = Math.min(PULL_MAX, g[i].pull + PULL_ACCEL * dt);
            let back = Math.min(g[i].pull * dt, g[i].d - need);
            // The touching part in front moves as one body.
            let lead = i;
            while (lead > 0 && g[lead - 1].d - g[lead].d <= this.room(lead - 1) + TOUCH) { lead--; }
            for (let k = lead; k <= i; k++) { g[k].d -= back; }
            if (g[i].d - need <= TOUCH) { closed = i; g[i].gap = false; }
        }
        return closed;
    }

    /** First and last index of the touching group that fits a color around i, packed as lo * 1000 + hi. */
    group(i: i32, color: i32): i32 {
        let lo = i, hi = i;
        while (lo > 0 && this.touching(lo - 1) && this.fits(lo - 1, color)) { lo--; }
        while (hi + 1 < this.ghosts.length && this.touching(hi) && this.fits(hi + 1, color)) { hi++; }
        return lo * 1000 + hi;
    }

    /** The color that ghost i matches with. A wild ghost takes the color of its best neighbor. */
    colorAt(i: i32): i32 {
        if (this.ghosts[i].kind != KIND_WILD) { return this.ghosts[i].color; }
        let best = this.ghosts[i].color, size = 0;
        for (let c = 0; c < 6; c++) {
            let r = this.group(i, c);
            let s = r % 1000 - r / 1000 + 1;
            if (s > size) { size = s; best = c; }
        }
        return best;
    }
}
