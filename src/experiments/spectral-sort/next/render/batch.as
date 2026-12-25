// Instances of models, grouped by model.
import { Buffer } from "rive/buffer";
import { GPUBuffer, GPURenderPass } from "rive/gpu";
import { BufferUsage } from "rive/gpu_enums";
import { INSTANCE, MeshPack } from "./gpu";

/** One model to draw. Fill the fields, then call add. */
export class Batch {
    x: f64 = 0; y: f64 = 0; z: f64 = 0; yaw: f64 = 0;
    r: f64 = 1; g: f64 = 1; b: f64 = 1; soft: f64 = 0;
    wide: f64 = 1; tall: f64 = 1; lean: f64 = 0; phase: f64 = 0;
    glow: f64 = 0; flash: f64 = 0;
    count: i32 = 0;
    private max: i32;
    private data: ArrayBuffer;
    private buffer: GPUBuffer;
    private meshes: Array<i32> = [];
    private starts: Array<i32> = [];

    constructor(max: i32) {
        this.max = max;
        this.data = new ArrayBuffer(max * INSTANCE);
        this.buffer = new GPUBuffer(BufferUsage.vertex, <u32>(max * INSTANCE), this.data);
    }

    clear(): void { this.count = 0; this.meshes.length = 0; this.starts.length = 0; }

    /** The next instances use this model. */
    mesh(i: i32): void {
        this.meshes.push(i);
        this.starts.push(this.count);
        this.r = this.g = this.b = this.wide = this.tall = 1;
        this.soft = this.lean = this.phase = this.glow = this.flash = this.yaw = 0;
    }

    add(): void {
        if (this.count >= this.max) { return; }
        let o = <f64>(this.count++ * INSTANCE), d = this.data;
        Buffer.writef32(d, o, this.x); Buffer.writef32(d, o + 4, this.y); Buffer.writef32(d, o + 8, this.z); Buffer.writef32(d, o + 12, this.yaw);
        Buffer.writef32(d, o + 16, this.r); Buffer.writef32(d, o + 20, this.g); Buffer.writef32(d, o + 24, this.b); Buffer.writef32(d, o + 28, this.soft);
        Buffer.writef32(d, o + 32, this.wide); Buffer.writef32(d, o + 36, this.tall); Buffer.writef32(d, o + 40, this.lean); Buffer.writef32(d, o + 44, this.phase);
        Buffer.writef32(d, o + 48, this.glow); Buffer.writef32(d, o + 52, this.flash);
    }

    upload(): void { if (this.count > 0) { this.buffer.update(0, this.data); } }

    draw(p: GPURenderPass, pack: MeshPack): void {
        for (let i = 0; i < this.meshes.length; i++) {
            let from = this.starts[i], to = i + 1 < this.starts.length ? this.starts[i + 1] : this.count;
            if (to <= from) { continue; }
            p.setVertexBuffer(1, this.buffer, <u32>(from * INSTANCE));
            pack.draw(p, this.meshes[i], to - from);
        }
    }
}
