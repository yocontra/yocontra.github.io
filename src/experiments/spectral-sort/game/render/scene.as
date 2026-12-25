// Owns the GPU objects and draws one frame: shadows, room, bloom, final picture.
import { Context } from "rive/host";
import { Buffer } from "rive/buffer";
import { Image, ImageSampler } from "rive/image";
import { Mat2D } from "rive/mat2d";
import { Mat4 } from "rive/mat4";
import { BlendMode } from "rive/paint";
import { Renderer } from "rive/renderer";
import {
    GPUBindGroup, GPUBindGroupLayout, GPUBindGroupSampler, GPUBindGroupTexture, GPUBindGroupUBO, GPUBuffer, GPUCanvas,
    GPUColorAttachment, GPUPassDesc, GPUPipeline, GPURenderPass, GPUSampler, GPUShaderModule, GPUTexture, GPUTextureView,
} from "rive/gpu";
import { BufferUsage, CompareFunction, Filter, StoreOp, TextureFormat, WrapMode } from "rive/gpu_enums";
import { Room } from "../data/rooms";
import { Batch } from "./batch";
import { Camera } from "./camera";
import { DEPTH, floats, INSTANCE, meshLayouts, MeshPack, pipeline, PipelineSpec, SPARK, target } from "./gpu";
import { PathMesh } from "./path_mesh";
import { Textures } from "./textures";
import { Sparks } from "./sparks";

const SHADOW: u32 = 1024;
const SURFACE: u32 = 512;
const SURFACES: i32 = 8;
const FRAME: i32 = 480;
const KEY: f64 = 0.62;
const LAMPS: i32 = 288;  // where the lamps start in the frame data
export const LAMP_COUNT: i32 = 6;

export class Scene {
    camera: Camera = new Camera();
    props: Batch;      // furniture, set once for each room
    actors: Batch;     // everything that moves
    sparks: Sparks;
    paths: Array<PathMesh> = [];
    room: Room? = null;
    time: f64 = 0;
    danger: f64 = 0;
    flash: f64 = 0;
    fade: f64 = 0;
    saturation: f64 = 1.08;

    private ctx: Context;
    private pack: MeshPack;
    private canvas: GPUCanvas;
    private format: TextureFormat = TextureFormat.rgba16float;
    private frame: ArrayBuffer = new ArrayBuffer(FRAME);
    private look: ArrayBuffer = new ArrayBuffer(32);
    private origin: GPUBuffer;  // one neutral instance for the paths
    private frameBuffer: GPUBuffer;
    private lookBuffer: GPUBuffer;
    private solid: GPUPipeline;
    private floor: GPUPipeline;
    private depth: GPUPipeline;
    private spark: GPUPipeline;
    private bright: GPUPipeline;
    private down: GPUPipeline;
    private tone: GPUPipeline;
    private bloomLayout: GPUBindGroupLayout;
    private toneLayout: GPUBindGroupLayout;
    private floorLayout: GPUBindGroupLayout;
    private frameGroup: GPUBindGroup;
    private shadowGroup: GPUBindGroup;
    private textures: Textures;
    private surfaces: GPUTexture;    // the materials of all models, one in each layer
    private layers: i32 = 0;         // layers that are ready
    private floors: Array<GPUTexture> = [];
    private floorGroup: GPUBindGroup? = null;
    private brightGroup: GPUBindGroup? = null;
    private downGroup: GPUBindGroup? = null;
    private toneGroup: GPUBindGroup? = null;
    private shadowView: GPUTextureView;
    private targets: Array<GPUTexture> = [];
    private hdr: GPUTextureView? = null;
    private zbuf: GPUTextureView? = null;
    private near: GPUTextureView? = null;
    private far: GPUTextureView? = null;
    private linear: GPUSampler;
    private tiled: GPUSampler;
    private images: Array<Image> = [];
    private blit: ImageSampler = ImageSampler();
    private lightAt: StaticArray<f64> = [-5.5, 13.0, -4.5];

    constructor(ctx: Context) {
        this.ctx = ctx;
        let canvas = ctx.gpuCanvas(1280, 720)!;
        this.canvas = canvas;
        if (!ctx.features().colorBufferHalfFloat) { this.format = TextureFormat.rgba8unorm; }
        let m = ctx.shader("shaders/scene")!, bloom = ctx.shader("shaders/bloom")!, tone = ctx.shader("shaders/tone")!;
        this.pack = new MeshPack(ctx);
        this.props = new Batch(64);
        this.actors = new Batch(420);
        this.sparks = new Sparks();
        let one = new ArrayBuffer(INSTANCE);
        for (let i = 4; i < 10; i++) { if (i != 7) { Buffer.writef32(one, i * 4, 1); } }
        this.textures = new Textures(canvas, ctx.shader("shaders/copy")!);
        this.surfaces = this.textures.array(SURFACE, SURFACES);
        this.origin = new GPUBuffer(BufferUsage.vertex, <u32>INSTANCE, one, true);
        this.frameBuffer = new GPUBuffer(BufferUsage.uniform, <u32>FRAME, this.frame);
        this.lookBuffer = new GPUBuffer(BufferUsage.uniform, 32, this.look);
        let c = WrapMode.clampToEdge;
        this.linear = new GPUSampler(Filter.linear, Filter.linear, Filter.nearest, c, c);
        this.tiled = new GPUSampler(Filter.linear, Filter.linear, Filter.linear, WrapMode.repeat, WrapMode.repeat, CompareFunction.none, 4);
        let cmp = new GPUSampler(Filter.linear, Filter.linear, Filter.nearest, c, c, CompareFunction.lessEqual);

        let g0 = GPUBindGroupLayout.fromShader(m, 0)!, g1 = GPUBindGroupLayout.fromShader(m, 1)!, g2 = GPUBindGroupLayout.fromShader(m, 2)!;
        this.floorLayout = g2;
        this.solid = this.make(m, this.format, "vs_main", "fs_main", [g0, g1]);
        this.floor = this.make(m, this.format, "vs_floor", "fs_floor", [g0, g1, g2]);
        this.depth = this.make(m, DEPTH, "vs_depth", "fs_depth", [g0]);
        this.spark = this.make(m, this.format, "vs_spark", "fs_spark", [g0]);
        this.bloomLayout = GPUBindGroupLayout.fromShader(bloom, 0)!;
        this.toneLayout = GPUBindGroupLayout.fromShader(tone, 0)!;
        this.bright = this.screen(bloom, this.format, "fs_bright", this.bloomLayout);
        this.down = this.screen(bloom, this.format, "fs_down", this.bloomLayout);
        this.tone = this.screen(tone, <TextureFormat>canvas.format, "fs_main", this.toneLayout);

        this.shadowView = target(SHADOW, SHADOW, DEPTH).view();
        this.frameGroup = new GPUBindGroup(g0, [new GPUBindGroupUBO(0, this.frameBuffer)]);
        this.shadowGroup = new GPUBindGroup(g1, [], [new GPUBindGroupTexture(0, this.shadowView), new GPUBindGroupTexture(2, this.surfaces.view())],
            [new GPUBindGroupSampler(1, cmp), new GPUBindGroupSampler(3, this.tiled)]);
    }

    private make(m: GPUShaderModule, format: TextureFormat, vs: string, fs: string, groups: Array<GPUBindGroupLayout?>): GPUPipeline {
        let s = new PipelineSpec();
        s.vertex = vs; s.fragment = fs; s.groups = groups; s.depth = true;
        if (vs == "vs_spark") { s.buffers = [floats(<u32>SPARK, 0, 3)]; s.additive = true; s.write = false; }
        else if (vs != "vs_floor") { s.buffers = meshLayouts(); }
        if (vs == "vs_depth") { s.bias = 2; }
        return pipeline(m, format, s);
    }

    private screen(m: GPUShaderModule, format: TextureFormat, fs: string, group: GPUBindGroupLayout): GPUPipeline {
        let s = new PipelineSpec();
        s.fragment = fs; s.groups = [group];
        return pipeline(m, format, s);
    }

    /** Makes the targets for a size in points. pixels is the most that the room may use. */
    resize(w: f64, h: f64, scale: f64, pixels: f64): void {
        let k = Math.min(scale, Math.sqrt(pixels / (w * h)));
        let pw = <u32>Math.max(8, Math.round(w * k)), ph = <u32>Math.max(8, Math.round(h * k));
        this.canvas.resize(pw, ph);
        for (let i = 0; i < this.targets.length; i++) { this.targets[i].release(); }
        this.targets = [target(pw, ph, this.format), target(pw, ph, DEPTH), target((pw >> 2) + 1, (ph >> 2) + 1, this.format),
            target((pw >> 4) + 1, (ph >> 4) + 1, this.format)];
        this.hdr = this.targets[0].view(); this.zbuf = this.targets[1].view();
        this.near = this.targets[2].view(); this.far = this.targets[3].view();
        this.brightGroup = this.pair(this.hdr!); this.downGroup = this.pair(this.near!);
        this.toneGroup = new GPUBindGroup(this.toneLayout, [new GPUBindGroupUBO(4, this.lookBuffer)],
            [new GPUBindGroupTexture(0, this.hdr!), new GPUBindGroupTexture(1, this.near!), new GPUBindGroupTexture(2, this.far!)], [new GPUBindGroupSampler(3, this.linear)]);
    }

    private pair(v: GPUTextureView): GPUBindGroup {
        return new GPUBindGroup(this.bloomLayout, [], [new GPUBindGroupTexture(0, v)], [new GPUBindGroupSampler(1, this.linear)]);
    }

    setRoom(r: Room): void {
        // The same floor again needs no new textures.
        let same = this.floorGroup != null && this.room!.floor == r.floor;
        this.room = r;
        if (same) { return; }
        this.floorGroup = null;
        this.images = [this.ctx.image(r.floor)!, this.ctx.image(r.floor + "_s")!];
    }

    /** True when all pictures are decoded and copied. Each call does a small part, so no frame takes long. */
    get ready(): bool {
        if (this.layers < SURFACES) {
            let m = this.ctx.image("surfaces")!;
            if (m.width == 0) { return false; }
            this.textures.tile(this.surfaces, m.view()!, this.layers++);
            return false;
        }
        if (this.floorGroup != null) { return true; }
        if (this.images.length < 2 || this.images[0].width == 0 || this.images[1].width == 0) { return false; }
        for (let i = 0; i < this.floors.length; i++) { this.floors[i].release(); }
        this.floors = [this.textures.flat(this.images[0].view()!, 1024), this.textures.flat(this.images[1].view()!, 512)];
        this.floorGroup = new GPUBindGroup(this.floorLayout, [],
            [new GPUBindGroupTexture(0, this.floors[0].view()), new GPUBindGroupTexture(1, this.floors[1].view())], [new GPUBindGroupSampler(2, this.tiled)]);
        return true;
    }

    /** Sets one lamp. Lamps with no reach are off. */
    lamp(i: i32, x: f64, y: f64, z: f64, reach: f64, r: f64, g: f64, b: f64): void {
        this.vec(LAMPS + i * 16, x, y, z, reach > 0 ? 1 / (reach * reach) : 1e6);
        this.vec(LAMPS + LAMP_COUNT * 16 + i * 16, r, g, b, 0);
    }

    private vec(at: i32, x: f64, y: f64, z: f64, w: f64): void {
        let o = <f64>at, d = this.frame;
        Buffer.writef32(d, o, x); Buffer.writef32(d, o + 4, y); Buffer.writef32(d, o + 8, z); Buffer.writef32(d, o + 12, w);
    }
    private rgb(at: i32, c: StaticArray<f64>, w: f64): void { this.vec(at, c[0], c[1], c[2], w); }

    private uploadFrame(r: Room): void {
        let c = this.camera, l = this.lightAt;
        c.view.writeToBuffer(this.frame, 0);
        let lp = Mat4.perspective(1.30, 1.0, 5.0, 30.0) * Mat4.lookAt(<f32>l[0], <f32>l[1], <f32>l[2], 0.0, 0.0, 0.0, 0.0, 1.0, 0.0);
        lp.writeToBuffer(this.frame, 64);
        this.vec(128, c.ex, c.ey, c.ez, this.time);
        this.vec(144, l[0], l[1], l[2], 1.0 / <f64>SHADOW);
        let key = r.key;
        this.vec(160, key[0] * KEY, key[1] * KEY, key[2] * KEY, 0);
        this.rgb(176, r.sky, 1.0 / 17.0);
        this.rgb(192, r.ground, 0);
        this.rgb(208, r.tint, r.scale);
        this.rgb(224, r.runner, this.danger);
        this.rgb(240, r.trim, 0);
        this.vec(256, c.rx, 0, c.rz, c.yaw);
        this.vec(272, c.ux, c.uy, c.uz, 0);
        this.frameBuffer.update(0, this.frame);
        let k = this.look;
        Buffer.writef32(k, 0, 1.0); Buffer.writef32(k, 4, 0.985); Buffer.writef32(k, 8, 0.97); Buffer.writef32(k, 12, 1.05);
        Buffer.writef32(k, 16, this.danger); Buffer.writef32(k, 20, this.flash); Buffer.writef32(k, 24, this.fade); Buffer.writef32(k, 28, this.saturation);
        this.lookBuffer.update(0, k);
    }

    private models(p: GPURenderPass, far: bool): void {
        this.props.draw(p, this.pack);
        this.actors.draw(p, this.pack, far);
    }

    private post(view: GPUTextureView, pipe: GPUPipeline, group: GPUBindGroup): void {
        let c = new GPUColorAttachment(); c.view = view;
        let d = new GPUPassDesc(); d.color = [c];
        let p = this.canvas.beginRenderPass(d);
        p.setPipeline(pipe); p.setBindGroup(0, group); p.draw(3); p.finish();
    }

    /** Draws the room. */
    draw(renderer: Renderer, w: f64, h: f64): void {
        let r = this.room;
        if (r == null || this.hdr == null || !this.ready) { return; }
        this.actors.upload(); this.props.upload(); this.sparks.upload();
        this.uploadFrame(r);

        let sd = new GPUPassDesc(); sd.depthView = this.shadowView; sd.depthStoreOp = StoreOp.store;
        let p = this.canvas.beginRenderPass(sd);
        p.setPipeline(this.depth); p.setBindGroup(0, this.frameGroup);
        this.models(p, true);
        this.runners(p);
        p.finish();

        let a = new GPUColorAttachment(); a.view = this.hdr;
        let md = new GPUPassDesc(); md.color = [a]; md.depthView = this.zbuf;
        p = this.canvas.beginRenderPass(md);
        p.setPipeline(this.solid); p.setBindGroup(0, this.frameGroup); p.setBindGroup(1, this.shadowGroup);
        this.models(p, false);
        this.runners(p);
        p.setPipeline(this.floor); p.setBindGroup(0, this.frameGroup); p.setBindGroup(1, this.shadowGroup); p.setBindGroup(2, this.floorGroup!);
        p.draw(6);
        p.setPipeline(this.spark); p.setBindGroup(0, this.frameGroup);
        this.sparks.draw(p);
        p.finish();

        this.post(this.near!, this.bright, this.brightGroup!);
        this.post(this.far!, this.down, this.downGroup!);
        this.post(this.canvas.colorView(), this.tone, this.toneGroup!);

        let m = Mat2D.identity();
        m.xx = <f32>(w / <f64>this.canvas.width); m.yy = <f32>(h / <f64>this.canvas.height);
        renderer.save(); renderer.transform(m);
        renderer.drawImage(this.canvas.image, this.blit, BlendMode.srcOver, 1);
        renderer.restore();
    }

    private runners(p: GPURenderPass): void {
        p.setVertexBuffer(1, this.origin);
        for (let i = 0; i < this.paths.length; i++) { this.paths[i].draw(p); }
    }
}
