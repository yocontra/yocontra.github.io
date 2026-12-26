// Turns a track into a carpet runner with gilded edges, and its hidden parts into stone tunnels.
import { Buffer } from "rive/buffer";
import { GPUBuffer, GPURenderPass } from "rive/gpu";
import { BufferUsage, IndexFormat } from "rive/gpu_enums";
import { Track } from "../sim/track";
import { VERTEX } from "./gpu";

export const DECK: f64 = 0.07;  // height of the carpet above the track
const ROW: f64 = 0.1;
const HALF: f64 = 0.58;
const TUNNEL_R: f64 = 0.86;
const TUNNEL_SIDES: i32 = 15;
const STONES: f64 = 0.4;
const METAL: i32 = 2;
const POLISH: i32 = 4;
const BLOCKS: i32 = 5;
const CARPET: i32 = 6;
// Layers of textures/surfaces.webp.
const WALNUT: u32 = 1;
const BRASS: u32 = 2;
const STONE: u32 = 3;
const VELVET: u32 = 4;

export class PathMesh {
    private vb: GPUBuffer? = null;
    private ib: GPUBuffer? = null;
    private verts: ArrayBuffer = new ArrayBuffer(0);
    private index: Array<i32> = [];
    private n: i32 = 0;

    release(): void {
        if (this.vb != null) { this.vb!.release(); }
        if (this.ib != null) { this.ib!.release(); }
    }

    constructor(track: Track) {
        let rows = <i32>Math.ceil(track.length / ROW) + 1;
        this.verts = new ArrayBuffer((rows * 6 + (<i32>Math.ceil(track.length / STONES) + 9) * 20 * (TUNNEL_SIDES + 1)) * VERTEX);
        for (let i = 0; i < rows; i++) {
            track.at(Math.min(track.length, <f64>i * ROW));
            this.deck(track, i);
        }
        // Tunnels are vaults of stone. They have raised ribs, and a thick arch with a brass rim at each mouth.
        let open = false, skin = -1, n = <i32>Math.ceil(track.length / STONES) + 1;
        for (let i = 0; i < n; i++) {
            let d = Math.min(track.length, <f64>i * STONES);
            track.at(Math.min(track.length, d + STONES));
            let more = track.hidden && i + 1 < n;
            track.at(d);
            if (!track.hidden) { open = false; skin = -1; continue; }
            if (!open) { this.rib(track, d, 0.16, 1.15, 0.92, BLOCKS); this.rib(track, d - 0.17, 0.035, 1.18, 1.0, METAL); this.rib(track, d + 0.17, 0.035, 1.10, 1.0, METAL); }
            else if (!more) { this.rib(track, d, 0.16, 1.15, 0.92, BLOCKS); this.rib(track, d + 0.17, 0.035, 1.18, 1.0, METAL); this.rib(track, d - 0.17, 0.035, 1.10, 1.0, METAL); }
            else if (i % 3 == 0) { this.rib(track, d, 0.09, 1.075, 0.99, BLOCKS); }
            track.at(d);
            skin = this.arch(track, skin, i, 1, 0, BLOCKS, 0.20);
            open = true;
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
        // The shader takes the texture coordinates of paths from the place in the room.
        Buffer.writeu32(d, o + 20, 0); Buffer.writeu32(d, o + 24, kind == CARPET ? VELVET : kind == BLOCKS ? STONE : kind == METAL ? BRASS : WALNUT);
    }

    private quad(a: i32, b: i32, c: i32, d: i32): void {
        let i = this.index;
        i.push(a); i.push(b); i.push(c); i.push(a); i.push(c); i.push(d);
    }

    private deck(t: Track, row: i32): void {
        let sx = -t.tz, sz = t.tx, top = t.y + DECK, low = t.y > 0.2 ? t.y - 0.14 : 0.0;
        let zig = <f64>(row % 8) / 4, slow = <f64>(row % 16) / 8;
        if (zig > 1) { zig = 2 - zig; }
        if (slow > 1) { slow = 2 - slow; }
        this.put(t.x + sx * HALF, top, t.z + sz * HALF, 0, 1, 0, CARPET, 0, zig, slow, 1);
        this.put(t.x - sx * HALF, top, t.z - sz * HALF, 0, 1, 0, CARPET, 1, zig, slow, 1);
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

    /** A band around the tunnel at a distance: up, across and down again, with hard corners. */
    private rib(t: Track, d: f64, half: f64, high: f64, low: f64, kind: i32): void {
        let last = -1;
        for (let k = 0; k < 6; k++) {
            t.at(Math.max(0, Math.min(t.length, d + (k < 3 ? -half : half))));
            let side: f64 = k < 2 ? -1 : k > 3 ? 1 : 0;
            last = this.arch(t, k % 2 == 1 ? last : -1, k < 3 ? 0 : 2, k == 0 || k == 5 ? low : high, side, kind, 0.36);
        }
    }

    /** One row of points over the path, joined to the row that starts at point from. Returns its own first point. side turns the light direction along the path. */
    private arch(t: Track, from: i32, row: i32, size: f64, side: f64, kind: i32, tone: f64): i32 {
        let first = this.n, sx = -t.tz, sz = t.tx, up = side == 0 ? 1.0 : 0.0;
        for (let i = 0; i <= TUNNEL_SIDES; i++) {
            let a = <f64>i / <f64>TUNNEL_SIDES * Math.PI, c = Math.cos(a), h = Math.sin(a), ao = 0.35 + 0.65 * h;
            let nx = sx * c * up * 0.86 + t.tx * side, ny = h * up * 0.99, nz = sz * c * up * 0.86 + t.tz * side;
            let x = t.x + sx * c * TUNNEL_R * size, y = t.y + h * 1.42 * size, z = t.z + sz * c * TUNNEL_R * size;
            if (kind == METAL) { this.put(x, y, z, nx, ny, nz, METAL, 0.80, 0.43, 0.12, ao); }
            else { this.put(x, y, z, nx, ny, nz, BLOCKS, <f64>(i % 2), row % 4 == 0 ? 0.0 : row % 4 == 2 ? 1.0 : 0.5, tone, ao); }
        }
        for (let i = 0; from >= 0 && i < TUNNEL_SIDES; i++) { this.quad(from + i, from + i + 1, first + i + 1, first + i); }
        return first;
    }

    draw(p: GPURenderPass): void {
        p.setVertexBuffer(0, this.vb!);
        p.setIndexBuffer(this.ib!, IndexFormat.uint16);
        p.drawIndexed(<u32>this.index.length, 1);
    }
}
