// Turns a track into a carpet runner with gilded edges, and its hidden parts into stone tunnels.
import { Buffer } from "rive/buffer";
import { GPUBuffer, GPURenderPass } from "rive/gpu";
import { BufferUsage, IndexFormat } from "rive/gpu_enums";
import { Track } from "../sim/track";
import { VERTEX } from "./gpu";

export const DECK: f64 = 0.07;  // height of the carpet above the track
const ROW: f64 = 0.2;
const HALF: f64 = 0.58;
const TUNNEL_R: f64 = 0.86;
const TUNNEL_SIDES: i32 = 9;
const POLISH: i32 = 4;
const BLOCKS: i32 = 5;
const CARPET: i32 = 6;

export class PathMesh {
    private vb: GPUBuffer? = null;
    private ib: GPUBuffer? = null;
    private verts: ArrayBuffer = new ArrayBuffer(0);
    private index: Array<i32> = [];
    private n: i32 = 0;

    constructor(track: Track) {
        let rows = <i32>Math.ceil(track.length / ROW) + 1;
        this.verts = new ArrayBuffer(rows * (6 + (TUNNEL_SIDES + 1)) * VERTEX);
        for (let i = 0; i < rows; i++) {
            track.at(Math.min(track.length, <f64>i * ROW));
            this.deck(track, i);
        }
        let open = false;
        for (let i = 0; i < rows; i++) {
            track.at(Math.min(track.length, <f64>i * ROW));
            if (track.hidden) { this.arch(track, open, i); }
            open = track.hidden;
        }
        this.vb = new GPUBuffer(BufferUsage.vertex, <u32>(this.n * VERTEX), this.verts.slice(0, this.n * VERTEX), true);
        let bytes = new ArrayBuffer((this.index.length * 2 + 3) & ~3);
        for (let i = 0; i < this.index.length; i++) { Buffer.writeu16(bytes, <f64>(i * 2), this.index[i]); }
        this.ib = new GPUBuffer(BufferUsage.index, <u32>bytes.byteLength, bytes, true);
        this.verts = new ArrayBuffer(0);
    }

    private put(x: f64, y: f64, z: f64, nx: f64, ny: f64, nz: f64, kind: i32, r: f64, g: f64, b: f64, ao: f64): void {
        let o = <f64>(this.n++ * VERTEX), d = this.verts;
        Buffer.writef32(d, o, x); Buffer.writef32(d, o + 4, y); Buffer.writef32(d, o + 8, z);
        Buffer.writei8(d, o + 12, <i32>Math.round(nx * 127)); Buffer.writei8(d, o + 13, <i32>Math.round(ny * 127));
        Buffer.writei8(d, o + 14, <i32>Math.round(nz * 127)); Buffer.writei8(d, o + 15, kind);
        Buffer.writeu8(d, o + 16, <i32>Math.round(Math.sqrt(r) * 255)); Buffer.writeu8(d, o + 17, <i32>Math.round(Math.sqrt(g) * 255));
        Buffer.writeu8(d, o + 18, <i32>Math.round(Math.sqrt(b) * 255)); Buffer.writeu8(d, o + 19, <i32>Math.round(ao * 255));
    }

    private quad(a: i32, b: i32, c: i32, d: i32): void {
        let i = this.index;
        i.push(a); i.push(b); i.push(c); i.push(a); i.push(c); i.push(d);
    }

    private deck(t: Track, row: i32): void {
        let sx = -t.tz, sz = t.tx, top = t.y + DECK, low = t.y > 0.2 ? t.y - 0.14 : 0.0;
        let zig = row % 4 == 0 ? 0.0 : row % 4 == 2 ? 1.0 : 0.5;
        this.put(t.x + sx * HALF, top, t.z + sz * HALF, 0, 1, 0, CARPET, 0, zig, 0, 1);
        this.put(t.x - sx * HALF, top, t.z - sz * HALF, 0, 1, 0, CARPET, 1, zig, 0, 1);
        for (let s: f64 = 1; s >= -1; s -= 2) {
            this.put(t.x + sx * HALF * s, top, t.z + sz * HALF * s, sx * s * 0.8, 0.6, sz * s * 0.8, POLISH, 0.16, 0.07, 0.03, 1);
            this.put(t.x + sx * (HALF + 0.07) * s, low, t.z + sz * (HALF + 0.07) * s, sx * s, 0, sz * s, POLISH, 0.12, 0.05, 0.02, 0.5);
        }
        if (row == 0) { return; }
        let b = this.n - 6, a = b - 6;
        this.quad(a, a + 1, b + 1, b);
        this.quad(a + 2, b + 2, b + 3, a + 3);
        this.quad(a + 4, a + 5, b + 5, b + 4);
    }

    private arch(t: Track, joined: bool, row: i32): void {
        let sx = -t.tz, sz = t.tx;
        let rib = row % 5 == 0 || !joined ? 1.07 : 1.0;
        for (let i = 0; i <= TUNNEL_SIDES; i++) {
            let a = <f64>i / <f64>TUNNEL_SIDES * Math.PI, c = Math.cos(a), h = Math.sin(a);
            let tone = rib > 1 ? 0.36 : 0.20;
            this.put(t.x + sx * c * TUNNEL_R * rib, t.y + h * 1.42 * rib, t.z + sz * c * TUNNEL_R * rib, sx * c * 0.8, h, sz * c * 0.8, BLOCKS, <f64>(i % 2), row % 4 == 0 ? 0.0 : row % 4 == 2 ? 1.0 : 0.5, tone, 0.45 + 0.55 * h);
        }
        if (!joined) { return; }
        let b = this.n - TUNNEL_SIDES - 1, p = b - TUNNEL_SIDES - 1;
        for (let i = 0; i < TUNNEL_SIDES; i++) { this.quad(p + i, p + i + 1, b + i + 1, b + i); }
    }

    draw(p: GPURenderPass): void {
        p.setVertexBuffer(0, this.vb!);
        p.setIndexBuffer(this.ib!, IndexFormat.uint16);
        p.drawIndexed(<u32>this.index.length, 1);
    }
}
