// Every glowing bit: trails, bursts, rings, dust and the aim line.
import { Buffer } from "rive/buffer";
import { GPUBuffer, GPURenderPass } from "rive/gpu";
import { BufferUsage } from "rive/gpu_enums";
import { SPARK } from "./gpu";

export const SOFT: i32 = 0;
export const RING: i32 = 1;
export const DISC: i32 = 2;
export const STAR: i32 = 3;
const MAX: i32 = 420;

class Bit {
    look: i32 = 0;
    flat: bool = false;
    x: f64 = 0; y: f64 = 0; z: f64 = 0;
    vx: f64 = 0; vy: f64 = 0; vz: f64 = 0;
    r: f64 = 1; g: f64 = 1; b: f64 = 1;
    size: f64 = 0.1; grow: f64 = 0; spin: f64 = 0;
    drag: f64 = 0; fall: f64 = 0;
    age: f64 = 0; life: f64 = 1;
}

export class Sparks {
    count: i32 = 0;
    private bits: Array<Bit> = [];
    private live: i32 = 0;
    private data: ArrayBuffer = new ArrayBuffer(MAX * SPARK);
    private buffer: GPUBuffer;
    private seed: u32 = 12345;

    constructor() { this.buffer = new GPUBuffer(BufferUsage.vertex, <u32>(MAX * SPARK), this.data); }

    /** Looks only: this random source never touches the rules. */
    rand(): f64 {
        this.seed = this.seed * 1664525 + 1013904223;
        return <f64>(this.seed >> 8) / 16777216.0;
    }

    spawn(look: i32, x: f64, y: f64, z: f64, size: f64, life: f64, r: f64, g: f64, b: f64): Bit {
        if (this.live == this.bits.length) { this.bits.push(new Bit()); }
        if (this.live >= MAX) { this.live = MAX - 1; }
        let p = this.bits[this.live++];
        p.look = look; p.flat = false; p.x = x; p.y = y; p.z = z; p.size = size; p.life = life; p.age = 0;
        p.r = r; p.g = g; p.b = b; p.vx = p.vy = p.vz = p.grow = p.spin = p.drag = p.fall = 0;
        return p;
    }

    /** Throws bits in all directions. */
    burst(n: i32, x: f64, y: f64, z: f64, speed: f64, r: f64, g: f64, b: f64): void {
        for (let i = 0; i < n; i++) {
            let a = this.rand() * Math.PI * 2, s = speed * (0.35 + 0.65 * this.rand());
            let p = this.spawn(i % 3 == 0 ? STAR : SOFT, x, y, z, 0.10 + 0.14 * this.rand(), 0.35 + 0.45 * this.rand(), r, g, b);
            p.vx = Math.cos(a) * s; p.vz = Math.sin(a) * s; p.vy = speed * (0.2 + 0.8 * this.rand());
            p.drag = 2.6; p.fall = 7; p.spin = this.rand() * 6;
        }
    }

    ring(x: f64, y: f64, z: f64, size: f64, life: f64, r: f64, g: f64, b: f64): void {
        let p = this.spawn(RING, x, y, z, 0.25, life, r, g, b);
        p.flat = true; p.grow = size / life;
    }

    clear(): void { this.live = 0; }

    begin(dt: f64): void {
        this.count = 0;
        for (let i = 0; i < this.live; i++) {
            let p = this.bits[i];
            p.age += dt;
            if (p.age >= p.life) {
                this.live--;
                this.bits[i] = this.bits[this.live];
                this.bits[this.live] = p;
                i--;
                continue;
            }
            let k = Math.max(0, 1 - p.drag * dt);
            p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.fall * dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
            if (p.y < 0.03 && p.fall > 0) { p.y = 0.03; p.vy = -p.vy * 0.4; }
            p.size += p.grow * dt;
            let u = p.age / p.life, f = Math.min(1, (1 - u) * (1 - u) * 1.6);
            this.dot(p.look, p.x, p.y, p.z, p.size, p.r * f, p.g * f, p.b * f, 0, p.spin, 1, p.flat);
        }
    }

    /** Draws one mark for this frame only. cover: 0 adds light, 1 hides what is behind it. */
    dot(look: i32, x: f64, y: f64, z: f64, size: f64, r: f64, g: f64, b: f64, cover: f64 = 0, spin: f64 = 0, stretch: f64 = 1, flat: bool = false): void {
        if (this.count >= MAX) { return; }
        let o = <f64>(this.count++ * SPARK), d = this.data;
        Buffer.writef32(d, o, x); Buffer.writef32(d, o + 4, y); Buffer.writef32(d, o + 8, z); Buffer.writef32(d, o + 12, size);
        Buffer.writef32(d, o + 16, r); Buffer.writef32(d, o + 20, g); Buffer.writef32(d, o + 24, b); Buffer.writef32(d, o + 28, cover);
        Buffer.writef32(d, o + 32, <f64>look); Buffer.writef32(d, o + 36, spin); Buffer.writef32(d, o + 40, stretch); Buffer.writef32(d, o + 44, flat ? 1 : 0);
    }

    upload(): void { if (this.count > 0) { this.buffer.update(0, this.data); } }
    draw(p: GPURenderPass): void {
        if (this.count == 0) { return; }
        p.setVertexBuffer(0, this.buffer);
        p.draw(6, <u32>this.count);
    }
}
