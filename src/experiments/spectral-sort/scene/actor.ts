// How one ghost moves: steps, a heavy head, a hat and a hem that lag behind, looks, blinks and shocks.
import { Batch } from './batch.ts';

const STRIDE: number = 5.4;     // step angle for each unit of way
const STIFF: number = 95;       // springs of the hat and the hem
const SOFT: number = 9;
const BOUNCE: number = 210;     // spring of the body when something hits it
const FIRM: number = 13;

/** Turns an angle into the range from minus pi to pi. */
export function wrap(a: number): number {
    while (a > Math.PI) { a -= Math.PI * 2; }
    while (a < -Math.PI) { a += Math.PI * 2; }
    return a;
}
export function clamp(v: number, m: number): number { return Math.max(-m, Math.min(m, v)); }

export class Actor {
    seen: number = 0;          // last frame that used it
    yaw: number = 0;
    joy: number = 0;           // 1 when the aim would free it
    fear: number = 0;
    private seed: number = 0;
    private x: number = 0; private z: number = 0;
    private vx: number = 0; private vz: number = 0;
    private sx: number = 0; private sz: number = 0;     // lag of the hat and the hem, in the room
    private sxv: number = 0; private szv: number = 0;
    private squash: number = 0; private squashV: number = 0;
    private roll: number = 0; private rollV: number = 0;
    private steps: number = 0;
    private walk: number = 0;
    private look: number = 0;
    private blink: number = 1;
    private fresh: boolean = true;

    /** Starts again for a new ghost. */
    reset(id: number): void {
        this.seed = (id * 37 % 101) * 0.61;
        this.vx = this.vz = 0;
        this.fresh = true; this.joy = this.fear = this.sx = this.sz = this.sxv = this.szv = 0;
        this.squash = this.squashV = this.roll = this.rollV = this.walk = this.look = 0;
        this.steps = this.seed; this.blink = 0.5 + this.seed % 3;
    }

    /** A push from a place: the ghost squashes, tilts and its clothes swing away. */
    jolt(dx: number, dz: number, power: number): void {
        this.squashV -= power * 5;
        this.rollV += (dx > 0 ? 1.0 : -1.0) * power * 3.4;
        this.sxv -= dx * power * 5; this.szv -= dz * power * 5;
    }

    /**
     * Moves the ghost to a place. heading is where it wants to face, and eyes is the heading of what it looks at.
     * alert goes from 0, only short looks, to 1, a fixed look.
     */
    move(x: number, z: number, heading: number, eyes: number, alert: number, time: number, dt: number): void {
        if (this.fresh) { this.x = x; this.z = z; this.yaw = heading; this.fresh = false; }
        if (dt <= 0) { return; }
        let vx = (x - this.x) / dt, vz = (z - this.z) / dt, way = Math.sqrt((x - this.x) * (x - this.x) + (z - this.z) * (z - this.z));
        this.x = x; this.z = z;
        let k = Math.min(1, dt * 14);
        let ax = clamp((vx - this.vx) * k / dt, 60), az = clamp((vz - this.vz) * k / dt, 60);
        this.vx += (vx - this.vx) * k; this.vz += (vz - this.vz) * k;
        let speed = Math.sqrt(this.vx * this.vx + this.vz * this.vz);

        // Springs run in small steps, so a slow frame cannot make them explode.
        let n = Math.ceil(dt / 0.009), h = dt / n;
        for (let i = 0; i < n; i++) {
            this.sxv += (ax * 0.9 + this.vx * 7 - this.sx * STIFF - this.sxv * SOFT) * h; this.sx += this.sxv * h;
            this.szv += (az * 0.9 + this.vz * 7 - this.sz * STIFF - this.szv * SOFT) * h; this.sz += this.szv * h;
            this.squashV += (-this.squash * BOUNCE - this.squashV * FIRM) * h; this.squash += this.squashV * h;
            this.rollV += (-this.roll * BOUNCE * 0.6 - this.rollV * FIRM * 0.7) * h; this.roll += this.rollV * h;
        }
        this.sx = clamp(this.sx, 0.5); this.sz = clamp(this.sz, 0.5); this.squash = clamp(this.squash, 0.28); this.roll = clamp(this.roll, 0.35);

        let back = this.vx * Math.sin(heading) + this.vz * Math.cos(heading) < 0 && speed > 0.1;
        this.steps += Math.min(way, dt * 7) * STRIDE * (back ? -1 : 1);
        this.walk += (Math.min(1, speed * 1.5) - this.walk) * Math.min(1, dt * 9);
        this.yaw += wrap(heading - this.yaw) * Math.min(1, dt * 9);

        // Now and then a ghost looks around. It follows a shot and the lantern with its head.
        let idle = Math.sin(time * 0.53 + this.seed * 3) * Math.sin(time * 0.91 + this.seed) > 0.45 ? Math.sin(this.seed * 7 + Math.floor(time * 0.5)) * 0.65 : 0;
        let want = clamp(wrap(eyes - this.yaw), 0.95) * alert + idle * (1 - alert);
        this.look += (want - this.look) * Math.min(1, dt * 8);
        this.blink -= dt;
        if (this.blink < -0.13) { this.blink = 1.4 + (Math.sin(time * 13 + this.seed) + 1) * 1.7; }
    }

    /** Writes the pose. size scales the ghost. Returns the height of the step. */
    pose(b: Batch, size: number, time: number): number {
        let s = Math.sin(this.steps), c = Math.cos(this.steps), w = this.walk, j = this.joy, f = this.fear;
        let bounce = Math.abs(Math.sin(time * 7.5 + this.seed)) * j;
        // The body is low when a foot lands and high when the legs pass each other.
        let high = 0.5 + 0.5 * Math.cos(this.steps * 2), lift = high * 0.055 * w + bounce * 0.10;
        let breath = Math.sin(time * 2.1 + this.seed) * 0.012 * (1 - w);
        let tall = 1 + this.squash + high * 0.05 * w - 0.025 * w + breath + bounce * 0.05;
        b.tall = size * tall; b.wide = size * (1 - (tall - 1) * 0.55);
        b.phase = this.steps; b.walk = w; b.yaw = this.yaw;
        let shiver = f * Math.sin(time * 41 + this.seed) * 0.035;
        b.roll = c * 0.075 * w + this.roll + shiver;
        b.turn = this.look - s * 0.07 * w;
        b.nod = Math.cos(this.steps * 2 + 0.8) * 0.045 * w - this.squash * 0.9 + f * 0.10 - j * 0.12;
        b.tilt = -c * 0.055 * w - this.roll * 0.5 + Math.sin(time * 0.8 + this.seed) * 0.03 + bounce * 0.05;
        let wave = Math.sin(time * 11 + this.seed) * 0.35;
        b.left = Math.max(j * (1.5 + wave), f * 1.15) - this.squash * 1.6 + 0.05;
        b.right = Math.max(j * (1.5 - wave), f * 1.15) - this.squash * 1.6 + 0.05;
        // From the room into the frame of the ghost.
        let cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
        b.swayX = this.sx * cy - this.sz * sy; b.swayZ = this.sx * sy + this.sz * cy;
        b.blink = this.blink < 0 ? Math.sin(Math.min(1, -this.blink / 0.13) * Math.PI) : 0;
        return lift * size;
    }
}
