// Spectral Sort — GPU renderer: one-time baked static plate + per-frame
// dynamic pass, composited into the Rive artboard at full native pixels.
//
// Bake (first frame, layout resize, or chapter change): the full raymarched
// look-01 scene + film post run once into a static plate texture (display
// color in rgb, linear ray depth in alpha). The scene pass is fed a neutral
// static UBO (no orbs, fixed camera, lit candles, emitters at rest).
//
// Per frame: scene.wgsl's dynamic branch samples that plate, draws the
// analytic ray-traced glass pearls, adds additive glows/cue overlays, and
// writes straight to the native-resolution GPU canvas. No raymarch, material
// shading, DOF, bloom stack, FXAA or adaptive pixel ladder runs per frame;
// the 3D target, canvas and Rive HUD all share the display's true pixel grid.
// Camera shake / zoom pushes / menu drift are applied as one 2D layer transform
// in draw() and mirrored by project()/screenToPlane() so HUD anchors stay locked.
//
// All game dynamics travel in one 1264-byte uniform buffer (layout shared
// with scene.wgsl / post.wgsl), UBO v3: orbs (32 slots), resonance, cues,
// camera modifiers and two transient world shockwave FX slots.

import { Context } from "rive/host";
import { Renderer } from "rive/renderer";
import { ImageSampler } from "rive/image";
import { Mat2D } from "rive/mat2d";
import { BlendMode } from "rive/paint";
import { Buffer } from "rive/buffer";
import {
    GPUPipeline,
    GPUPipelineDesc,
    GPUColorTargetDesc,
    GPUCanvas,
    GPUTexture,
    GPUTextureDesc,
    GPUTextureView,
    GPUPassDesc,
    GPUColorAttachment,
    GPUSampler,
    GPUBindGroupLayout,
    GPUBindGroup,
    GPUBindGroupTexture,
    GPUBindGroupSampler,
    GPUBindGroupUBO,
    GPUBuffer,
} from "rive/gpu";
import { TextureFormat, LoadOp, StoreOp, Filter, WrapMode, BufferUsage } from "rive/gpu_enums";
import {
    Sim,
    MAX_ORBS,
    LANE_OUTER,
    LANE_INNER,
    KIND_VEILED,
    KIND_WILDCARD,
    KIND_CURSED,
    STATE_WON,
} from "./sim";
import {
    cameraFocal,
    cameraRoY,
    cameraRoZ,
    cameraTaY,
    cameraTaZ,
    trackRX,
} from "./camera";
import {
    TRACK_RX,
    TRACK_RZ,
    TRACK_Z0,
    TRACK_LANE_R,
    TRACK_LANE_A0,
    TRACK_LANE_A1,
    TRACK_HANDLES,
    TRACK_SEG_LENS,
    TRACK_TOTAL_LEN,
} from "./track";

export const UBO_SIZE: u32 = 1264;
export const ORB_OFFSET: u32 = 176;
export const FX_OFFSET: u32 = 1200;

export class RenderCore {
    context: Context? = null;
    canvas: GPUCanvas? = null;
    hdr: GPUTexture? = null;
    rawPlate: GPUTexture? = null;
    plate: GPUTexture? = null;
    hdrView: GPUTextureView? = null;
    rawPlateView: GPUTextureView? = null;
    plateView: GPUTextureView? = null;
    scenePipeline: GPUPipeline? = null;
    dynamicPipeline: GPUPipeline? = null;
    postPipeline: GPUPipeline? = null;
    fxaaPipeline: GPUPipeline? = null;
    sceneLayout: GPUBindGroupLayout? = null;
    postLayout: GPUBindGroupLayout? = null;
    fxaaLayout: GPUBindGroupLayout? = null;
    sceneGroup: GPUBindGroup? = null;
    bakeGroup: GPUBindGroup? = null;
    postGroup: GPUBindGroup? = null;
    fxaaGroup: GPUBindGroup? = null;
    sampler: GPUSampler? = null;
    blitSampler: ImageSampler = ImageSampler();
    ubo: GPUBuffer? = null;
    ubuf: ArrayBuffer = Buffer.create(UBO_SIZE);
    bakeUbo: GPUBuffer? = null;
    bakeUbuf: ArrayBuffer = Buffer.create(UBO_SIZE);
    hdrFormat: TextureFormat = TextureFormat.rgba16float;
    ldrFormat: TextureFormat = TextureFormat.rgba8unorm;
    ready: bool = false;

    width: f64 = 1920.0;
    height: f64 = 1080.0;
    scale: f64 = 1.0;
    renderW: i32 = 1280;
    renderH: i32 = 720;
    quality: f32 = 1.0;
    targetW: i32 = 0;
    targetH: i32 = 0;

    // Static plate bake bookkeeping: one raymarch + post-pass bake per
    // (chapter, layout) pair; every menu/gameplay frame after that is the
    // cheap dynamic pass over the cached plate.
    chapter: f32 = 0.0;
    bakeChapter: f32 = -1.0;
    bakeW: i32 = 0;
    bakeH: i32 = 0;
    bakePending: bool = true;

    orbPos: StaticArray<f32> = new StaticArray<f32>(MAX_ORBS * 4);
    orbMeta: StaticArray<f32> = new StaticArray<f32>(MAX_ORBS * 4);

    // Camera state matching the last packed frame (used by project()).
    camTime: f32 = 0.0;
    camPx: f32 = 0.0;
    camPy: f32 = 0.0;
    camShake: f32 = 0.0;
    camZoom: f32 = 0.0;
    menuDrift: bool = false;
    // 2D camera presentation applied to the finished 3D plate + HUD anchors:
    // zoom about screen centre and a clamped shake/parallax offset in layout px.
    // At rest (gameplay, zoom=0, shake=0) this is the identity, so the native
    // 1080x2338 plate maps 1:1 with no resampling. Menus keep a 3.5% margin so
    // their slow drift/parallax/zoom always has room to pan without edge gaps.
    viewZ: f32 = 1.0;
    viewSX: f32 = 0.0;
    viewSY: f32 = 0.0;
    // Scratch table-plane point from demoPathAt (serpentine track).
    demoPX: f32 = 0.0;
    demoPZ: f32 = 0.0;
    demoRX: f32 = TRACK_RX;

    // Projection scratch (project = world->screen uv; screenToPlane = screen uv->table plane)
    px: f32 = 0.0;
    py: f32 = 0.0;
    planeX: f32 = 0.0;
    planeZ: f32 = 0.0;
    planeOk: bool = false;

    init(context: Context): bool {
        this.context = context;
        let scene = context.shader("scene");
        let post = context.shader("post");
        let fxaa = context.shader("fxaa");
        if (scene == null || post == null || fxaa == null) {
            context.log("render: missing shader scene/post/fxaa");
            return false;
        }
        let canvas = context.gpuCanvas(1280, 720);
        if (canvas == null) {
            context.log("render: no gpu canvas");
            return false;
        }
        this.canvas = canvas;

        let features = context.features();
        if (!features.colorBufferHalfFloat) {
            this.hdrFormat = TextureFormat.rgba8unorm;
        }

        this.ubo = new GPUBuffer(BufferUsage.uniform, UBO_SIZE, this.ubuf);
        this.bakeUbo = new GPUBuffer(BufferUsage.uniform, UBO_SIZE, this.bakeUbuf);

        // Bake pipeline: raymarched static scene -> HDR target.
        let sceneDesc = new GPUPipelineDesc();
        sceneDesc.vertexModule = scene;
        sceneDesc.fragmentModule = scene;
        let sceneTarget = new GPUColorTargetDesc();
        sceneTarget.format = this.hdrFormat;
        sceneDesc.colorTargets = [sceneTarget];
        this.scenePipeline = new GPUPipeline(sceneDesc);

        // Display-space canvas format for the per-frame dynamic pass.
        this.ldrFormat = <TextureFormat>canvas.format;

        let dynamicDesc = new GPUPipelineDesc();
        dynamicDesc.vertexModule = scene;
        dynamicDesc.fragmentModule = scene;
        let dynamicTarget = new GPUColorTargetDesc();
        dynamicTarget.format = this.ldrFormat;
        dynamicDesc.colorTargets = [dynamicTarget];
        this.dynamicPipeline = new GPUPipeline(dynamicDesc);

        // Bake post: writes tonemapped display color + linear depth (alpha)
        // into the RGBA16F static plate. No per-frame post or FXAA passes.
        let postDesc = new GPUPipelineDesc();
        postDesc.vertexModule = post;
        postDesc.fragmentModule = post;
        let postTarget = new GPUColorTargetDesc();
        postTarget.format = this.hdrFormat;
        postDesc.colorTargets = [postTarget];
        this.postPipeline = new GPUPipeline(postDesc);

        // Final display-space FXAA over the baked plate (one-time cost).
        let fxaaDesc = new GPUPipelineDesc();
        fxaaDesc.vertexModule = fxaa;
        fxaaDesc.fragmentModule = fxaa;
        let fxaaTarget = new GPUColorTargetDesc();
        fxaaTarget.format = this.hdrFormat;
        fxaaDesc.colorTargets = [fxaaTarget];
        this.fxaaPipeline = new GPUPipeline(fxaaDesc);

        let sceneLayout = GPUBindGroupLayout.fromShader(scene, 0);
        let postLayout = GPUBindGroupLayout.fromShader(post, 0);
        let fxaaLayout = GPUBindGroupLayout.fromShader(fxaa, 0);
        if (sceneLayout == null || postLayout == null || fxaaLayout == null) {
            context.log("render: no bind group layout");
            return false;
        }
        this.sceneLayout = sceneLayout;
        this.postLayout = postLayout;
        this.fxaaLayout = fxaaLayout;
        this.sampler = new GPUSampler(
            Filter.linear,
            Filter.linear,
            Filter.linear,
            WrapMode.clampToEdge,
            WrapMode.clampToEdge,
        );
        this.ready = true;
        return true;
    }

    resize(width: f64, height: f64, scale: f64): void {
        this.width = width;
        this.height = height;
        this.scale = scale;
        this.updateTargets();
    }

    // Aspect of the 3D render target, which is exactly what pack() sends to
    // the scene shader (h0.y). HUD projections use this so scene camera and
    // overlay anchors can never disagree, even after integer rounding.
    aspect(): f32 {
        if (this.renderH <= 0) { return 1.0; }
        return <f32>this.renderW / <f32>this.renderH;
    }

    private updateTargets(): void {
        let canvas = this.canvas;
        if (canvas == null) { return; }
        if (this.width <= 0.0 || this.height <= 0.0) { return; }
        this.computeTarget();
        if (this.targetW <= 0 || this.targetH <= 0) { return; }
        // Only layout resize (and one-time initial setup) ever reaches here;
        // applyTarget skips when the fixed target size is unchanged.
        this.applyTarget(this.targetW, this.targetH);
    }

    private computeTarget(): void {
        // Full native device pixels: plate bake, dynamic pass, canvas and HUD
        // all share the display's true pixel grid. No pixel budget or fallback.
        let w = this.width;
        let h = this.height;
        if (w <= 0.0 || h <= 0.0) { return; }
        let dpr = this.scale;
        if (dpr < 1.0) { dpr = 1.0; }
        let rw = <i32>(w * dpr + 0.5);
        let rh = <i32>(h * dpr + 0.5);
        if (rw < 1) { rw = 1; }
        if (rh < 1) { rh = 1; }
        this.targetW = rw;
        this.targetH = rh;
    }

    private applyTarget(rw: i32, rh: i32): void {
        let canvas = this.canvas;
        if (canvas == null) { return; }
        if (rw == this.renderW && rh == this.renderH && this.hdr != null) { return; }
        if (!canvas.resize(<u32>rw, <u32>rh)) { return; }
        this.renderW = rw;
        this.renderH = rh;
        this.createTargets(<u32>rw, <u32>rh);
    }

    private createTargets(w: u32, h: u32): void {
        // HDR scene target (linear radiance + ray distance in alpha).
        let hdrDesc = new GPUTextureDesc();
        hdrDesc.width = w;
        hdrDesc.height = h;
        hdrDesc.format = this.hdrFormat;
        hdrDesc.renderTarget = true;
        let hdr = new GPUTexture(hdrDesc);
        // Raw baked plate (post output) and antialiased display plate sampled
        // every frame by the dynamic pass.
        let rawPlateDesc = new GPUTextureDesc();
        rawPlateDesc.width = w;
        rawPlateDesc.height = h;
        rawPlateDesc.format = this.hdrFormat;
        rawPlateDesc.renderTarget = true;
        let rawPlate = new GPUTexture(rawPlateDesc);
        let plateDesc = new GPUTextureDesc();
        plateDesc.width = w;
        plateDesc.height = h;
        plateDesc.format = this.hdrFormat;
        plateDesc.renderTarget = true;
        let plate = new GPUTexture(plateDesc);
        let hdrView = hdr.view();
        let rawPlateView = rawPlate.view();
        let plateView = plate.view();
        this.hdr = hdr;
        this.rawPlate = rawPlate;
        this.plate = plate;
        this.hdrView = hdrView;
        this.rawPlateView = rawPlateView;
        this.plateView = plateView;
        this.bakePending = true;

        let postL = this.postLayout;
        let sceneL = this.sceneLayout;
        let fxaaL = this.fxaaLayout;
        let sampler = this.sampler;
        let ubo = this.ubo;
        let bakeUbo = this.bakeUbo;
        if (postL != null && sampler != null && bakeUbo != null) {
            this.postGroup = new GPUBindGroup(
                postL,
                [new GPUBindGroupUBO(2, bakeUbo)],
                [new GPUBindGroupTexture(0, hdrView)],
                [new GPUBindGroupSampler(1, sampler)],
            );
        } else {
            this.postGroup = null;
        }
        if (fxaaL != null && sampler != null) {
            this.fxaaGroup = new GPUBindGroup(
                fxaaL,
                [],
                [new GPUBindGroupTexture(0, rawPlateView)],
                [new GPUBindGroupSampler(1, sampler)],
            );
        } else {
            this.fxaaGroup = null;
        }
        if (sceneL != null && sampler != null && ubo != null) {
            this.sceneGroup = new GPUBindGroup(
                sceneL,
                [new GPUBindGroupUBO(0, ubo)],
                [new GPUBindGroupTexture(1, plateView)],
                [new GPUBindGroupSampler(2, sampler)],
            );
        } else {
            this.sceneGroup = null;
        }
        if (sceneL != null && sampler != null && bakeUbo != null) {
            this.bakeGroup = new GPUBindGroup(
                sceneL,
                [new GPUBindGroupUBO(0, bakeUbo)],
                [new GPUBindGroupTexture(1, plateView)],
                [new GPUBindGroupSampler(2, sampler)],
            );
        } else {
            this.bakeGroup = null;
        }
    }

    private wbf(offset: u32, value: f32): void {
        Buffer.writef32(this.bakeUbuf, <f64>offset, <f64>value);
    }

    // One-time static plate bake: packs a neutral mid-scene UBO (fixed camera,
    // 3 lit candles, emitters at rest, no orbs), runs the full raymarch once
    // into hdr, then runs post once into the plate (display color + depth).
    private bake(chapter: f32): void {
        let canvas = this.canvas;
        let hdrView = this.hdrView;
        let rawPlateView = this.rawPlateView;
        let plateView = this.plateView;
        let scenePipeline = this.scenePipeline;
        let postPipeline = this.postPipeline;
        let fxaaPipeline = this.fxaaPipeline;
        let bakeGroup = this.bakeGroup;
        let postGroup = this.postGroup;
        let fxaaGroup = this.fxaaGroup;
        let bakeUbo = this.bakeUbo;
        if (canvas == null || hdrView == null || rawPlateView == null || plateView == null) { return; }
        if (scenePipeline == null || postPipeline == null || fxaaPipeline == null) { return; }
        if (bakeGroup == null || postGroup == null || fxaaGroup == null || bakeUbo == null) { return; }

        let aspect = <f32>this.renderW / <f32>this.renderH;
        this.wbf(0, 0.0);
        this.wbf(4, aspect);
        this.wbf(8, <f32>this.renderW);
        this.wbf(12, <f32>this.renderH);
        this.wbf(16, 0.0);
        this.wbf(20, 0.0);
        this.wbf(24, 0.72);
        this.wbf(28, 0.0);
        this.wbf(32, 0.55);
        this.wbf(36, 0.32);
        this.wbf(40, 0.82);
        this.wbf(44, 0.24);
        this.wbf(48, 0.48);
        this.wbf(52, 31.0);
        this.wbf(56, -2.0);
        this.wbf(60, 0.5);
        this.wbf(64, 0.30);
        this.wbf(68, 0.26);
        this.wbf(72, 0.34);
        this.wbf(76, 0.22);
        this.wbf(80, 0.30);
        this.wbf(84, -1.0);
        this.wbf(88, 0.15);
        this.wbf(92, 0.0);
        this.wbf(96, 1.0);
        this.wbf(100, 1.0);
        this.wbf(104, 0.94);
        this.wbf(108, 0.0);
        this.wbf(112, -1.0);
        this.wbf(116, 0.0);
        this.wbf(120, 1.0);
        this.wbf(124, 0.0);
        this.wbf(128, -2.0);
        this.wbf(132, -1.0);
        this.wbf(136, 0.0);
        this.wbf(140, 1.0); // h8.w = static bake flag
        this.wbf(144, 0.0);
        this.wbf(148, 0.0);
        this.wbf(152, 0.0);
        this.wbf(156, 0.0);
        this.wbf(160, 0.0);
        this.wbf(164, 0.0);
        this.wbf(168, chapter);
        this.wbf(172, 1.0);
        bakeUbo.update(0, this.bakeUbuf);

        let att1 = new GPUColorAttachment();
        att1.view = hdrView;
        att1.loadOp = LoadOp.clear;
        att1.storeOp = StoreOp.store;
        att1.clearA = 14.0;
        let pd1 = new GPUPassDesc();
        pd1.color = [att1];
        let pass1 = canvas.beginRenderPass(pd1);
        pass1.setPipeline(scenePipeline);
        pass1.setBindGroup(0, bakeGroup);
        pass1.draw(3);
        pass1.finish();

        let att2 = new GPUColorAttachment();
        att2.view = rawPlateView;
        att2.loadOp = LoadOp.clear;
        att2.storeOp = StoreOp.store;
        att2.clearA = 14.0;
        let pd2 = new GPUPassDesc();
        pd2.color = [att2];
        let pass2 = canvas.beginRenderPass(pd2);
        pass2.setPipeline(postPipeline);
        pass2.setBindGroup(0, postGroup);
        pass2.draw(3);
        pass2.finish();

        // Display-space FXAA: smooth sub-pixel geometry once, preserving the
        // baked depth alpha so dynamic occlusion/tests stay exact.
        let att3 = new GPUColorAttachment();
        att3.view = plateView;
        att3.loadOp = LoadOp.clear;
        att3.storeOp = StoreOp.store;
        att3.clearA = 14.0;
        let pd3 = new GPUPassDesc();
        pd3.color = [att3];
        let pass3 = canvas.beginRenderPass(pd3);
        pass3.setPipeline(fxaaPipeline);
        pass3.setBindGroup(0, fxaaGroup);
        pass3.draw(3);
        pass3.finish();

        this.bakeChapter = chapter;
        this.bakeW = this.renderW;
        this.bakeH = this.renderH;
        this.bakePending = false;
    }

    // Two transient world-space shockwave slots (32 bytes each) ride after the
    // orb table: xyz = centre, w = ring radius; info = hue, age 0..1, strength, kind.
    private writeFxSlot(offset: u32, x: f32, y: f32, z: f32, radius: f32, hue: f32, age: f32, strength: f32, kind: f32): void {
        this.wf(offset, x);
        this.wf(offset + 4, y);
        this.wf(offset + 8, z);
        this.wf(offset + 12, radius);
        this.wf(offset + 16, hue);
        this.wf(offset + 20, age);
        this.wf(offset + 24, strength);
        this.wf(offset + 28, kind);
    }

    private clearFx(): void {
        this.writeFxSlot(FX_OFFSET, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
        this.writeFxSlot(FX_OFFSET + 32, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    }

    private packFx(sim: Sim): void {
        // Slot 0: veil-basin breach surge.
        if (sim.breachFxT > 0.0) {
            let t = sim.breachFxT;
            let age = 1.0 - t;
            let strength = t * (0.45 + 0.55 * t);
            this.writeFxSlot(
                FX_OFFSET,
                sim.breachFxX,
                0.22,
                sim.breachFxZ,
                0.16 + age * 1.38,
                <f32>sim.breachFxHue,
                age,
                strength * 1.25,
                1.0,
            );
        } else {
            this.writeFxSlot(FX_OFFSET, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
        }
        // Slot 1: missed-orb spectral shatter, otherwise the latest rim ricochet.
        if (sim.missFxT > 0.0) {
            let t = sim.missFxT;
            let age = 1.0 - t;
            this.writeFxSlot(
                FX_OFFSET + 32,
                sim.missFxX,
                0.22,
                sim.missFxZ,
                0.08 + age * 0.62,
                <f32>sim.missFxHue,
                age,
                t * t * 1.05,
                0.0,
            );
        } else if (sim.bounceFxT > 0.0) {
            let t = sim.bounceFxT;
            let age = 1.0 - t;
            this.writeFxSlot(
                FX_OFFSET + 32,
                sim.bounceFxX,
                0.21,
                sim.bounceFxZ,
                0.07 + age * 0.46,
                <f32>sim.bounceFxHue,
                age,
                t * t * 0.92,
                0.0,
            );
        } else {
            this.writeFxSlot(FX_OFFSET + 32, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
        }
    }

    private wf(offset: u32, value: f32): void {
        Buffer.writef32(this.ubuf, <f64>offset, <f64>value);
    }

    // Shader-facing lead kind: -1 none, 0 normal, 1 veiled, 2 cracked, 3 wildcard,
    // 4 cursed fresh, 5 cursed hit1, 6 cursed hit2.
    private leadKindCode(sim: Sim, lane: i32): f32 {
        let k = sim.leadKind(lane);
        if (k < 0) { return -1.0; }
        if (k == KIND_WILDCARD) { return 3.0; }
        if (k == KIND_VEILED) { return sim.leadCracked(lane) ? 2.0 : 1.0; }
        if (k == KIND_CURSED) {
            let h = sim.leadHits(lane);
            if (h < 0) { h = 0; }
            if (h > 2) { h = 2; }
            return 4.0 + <f32>h;
        }
        return 0.0;
    }

    // Pack all per-frame dynamics and upload the uniform buffer (UBO v3).
    // chapter (0..11) rides in h10.z for the post-pass chapter grade.
    pack(sim: Sim, px: f32, py: f32, shake: f32, zoom: f32, chapter: f32): void {
        this.camTime = sim.time;
        this.camPx = px;
        this.camPy = py;
        this.camShake = shake;
        this.camZoom = zoom;
        this.chapter = chapter;
        this.menuDrift = false;

        let aspect = <f32>this.renderW / <f32>this.renderH;
        this.wf(0, sim.time);
        this.wf(4, aspect);
        this.wf(8, <f32>this.renderW);
        this.wf(12, <f32>this.renderH);

        let comboNorm = <f32>sim.combo / 40.0;
        if (comboNorm > 1.0) { comboNorm = 1.0; }
        let lost = sim.candlesMax - sim.candlesLeft;
        let danger = <f32>lost / <f32>Math.max(sim.candlesMax, 1);
        let mood = 0.32 + 0.52 * sim.progress() + 0.30 * sim.ghostPop;
        if (mood > 1.15) { mood = 1.15; }
        if (sim.state == 1) { mood = 1.0; }
        if (sim.state == 2) { mood = 0.18; }
        this.wf(16, comboNorm);
        this.wf(20, danger);
        this.wf(24, mood);
        this.wf(28, sim.flash);

        this.wf(32, <f32>sim.charges[0] / 5.0);
        this.wf(36, <f32>sim.charges[1] / 5.0);
        this.wf(40, <f32>sim.charges[2] / 5.0);
        this.wf(44, <f32>sim.charges[3] / 5.0);

        let outerOn = sim.laneActive(LANE_OUTER);
        let innerOn = sim.laneActive(LANE_INNER);
        let lho: f32 = -2.0;
        let lko: f32 = -1.0;
        let lresO: f32 = 0.0;
        let focus: f32 = -1.0;
        if (outerOn) {
            let k = sim.leadKind(LANE_OUTER);
            lho = k == KIND_WILDCARD ? -1.0 : <f32>sim.leadHue(LANE_OUTER);
            lko = this.leadKindCode(sim, LANE_OUTER);
            lresO = sim.leadRes(LANE_OUTER) ? 1.0 : 0.0;
            if (k != KIND_WILDCARD) { focus = <f32>sim.leadHue(LANE_OUTER); }
        }
        let lhi: f32 = -2.0;
        let lki: f32 = -1.0;
        let lresI: f32 = 0.0;
        if (innerOn) {
            let k = sim.leadKind(LANE_INNER);
            lhi = k == KIND_WILDCARD ? -1.0 : <f32>sim.leadHue(LANE_INNER);
            lki = this.leadKindCode(sim, LANE_INNER);
            lresI = sim.leadRes(LANE_INNER) ? 1.0 : 0.0;
            if (k != KIND_WILDCARD && focus < 0.0) { focus = <f32>sim.leadHue(LANE_INNER); }
        }

        this.wf(48, <f32>sim.charges[4] / 5.0);
        this.wf(52, <f32>sim.activeMask);
        this.wf(56, lho);
        this.wf(60, sim.progress());

        this.wf(64, sim.pulse[0]);
        this.wf(68, sim.pulse[1]);
        this.wf(72, sim.pulse[2]);
        this.wf(76, sim.pulse[3]);

        this.wf(80, sim.pulse[4]);
        this.wf(84, focus);
        this.wf(88, sim.ghostPop);

        this.wf(96, sim.candleGlow[0]);
        this.wf(100, sim.candleGlow[1]);
        this.wf(104, sim.candleGlow[2]);
        this.wf(108, sim.wrongFlash);

        // h7
        this.wf(112, lko);
        this.wf(116, lresO);
        this.wf(120, innerOn ? 1.0 : 0.0);
        this.wf(124, lresI);
        // h8
        let winGlow: f32 = 0.0;
        if (sim.state == STATE_WON) {
            // Span the full pre-result beat so the jar-shatter breakout plays
            // before the modal appears (RESULT_DELAY_WIN = 1.05s).
            let w = <f32>sim.stateTimer / 1.05;
            if (w > 1.0) { w = 1.0; }
            winGlow = w;
        }
        this.wf(128, lhi);
        this.wf(132, lki);
        this.wf(136, winGlow);
        this.wf(140, 0.0);
        // h9
        this.wf(144, px);
        this.wf(148, py);
        this.wf(152, shake);
        this.wf(156, zoom);
        // h10.w = full shader quality (1.0; static bake + dynamic pass are full quality)
        this.wf(160, sim.resFlash);
        this.wf(164, sim.slowTimer > 0.0 ? 1.0 : 0.0);
        this.wf(168, chapter);
        this.wf(172, this.quality);

        let count = sim.writeOrbs(this.orbPos, this.orbMeta);
        if (count < 0) { count = 0; }
        if (count > MAX_ORBS) { count = MAX_ORBS; }
        this.wf(92, <f32>count);
        this.packFx(sim);
        for (let i = 0; i < count; i++) {
            let src = i * 4;
            let dst = ORB_OFFSET + <u32>i * 32;
            this.wf(dst, this.orbPos[src]);
            this.wf(dst + 4, this.orbPos[src + 1]);
            this.wf(dst + 8, this.orbPos[src + 2]);
            this.wf(dst + 12, this.orbPos[src + 3]);
            this.wf(dst + 16, this.orbMeta[src]);
            this.wf(dst + 20, this.orbMeta[src + 1]);
            this.wf(dst + 24, this.orbMeta[src + 2]);
            this.wf(dst + 28, this.orbMeta[src + 3]);
        }
        let ubo = this.ubo;
        if (ubo != null) {
            ubo.update(0, this.ubuf);
        }
    }

    // Menu attract mode: a slow procession of orbs glides along the
    // serpentine Zuma track with breathing emitters. Uses the same uniform
    // header as gameplay. packDemo keeps its original semantics (no shake/zoom).
    packDemo(t: f32, px: f32, py: f32, chapter: f32): void {
        this.packDemoCam(t, px, py, chapter, 0.0, 0.0);
    }

    // Same attract-mode pack with explicit camera modifiers (h9.z/h9.w) for
    // directed menu drift/breathing. Header layout and orb layout are
    // identical to packDemo; project() mirrors these modifiers exactly.
    packDemoCam(t: f32, px: f32, py: f32, chapter: f32, shake: f32, zoom: f32): void {
        this.camTime = t;
        this.camPx = px;
        this.camPy = py;
        this.camShake = shake;
        this.camZoom = zoom;
        this.chapter = chapter;
        this.menuDrift = true;
        let aspect = <f32>this.renderW / <f32>this.renderH;
        this.demoRX = trackRX(aspect);
        this.wf(0, t);
        this.wf(4, aspect);
        this.wf(8, <f32>this.renderW);
        this.wf(12, <f32>this.renderH);
        this.wf(16, 0.0);
        this.wf(20, 0.0);
        this.wf(24, 0.72 + 0.08 * <f32>Math.sin(t * 0.9));
        this.wf(28, 0.0);
        this.wf(32, 0.55);
        this.wf(36, 0.32);
        this.wf(40, 0.82);
        this.wf(44, 0.24);
        this.wf(48, 0.48);
        this.wf(52, 31.0);
        this.wf(56, -2.0);
        this.wf(60, 0.5);
        this.wf(64, 0.30 + 0.22 * <f32>Math.sin(t * 1.3));
        this.wf(68, 0.26 + 0.22 * <f32>Math.sin(t * 1.1 + 1.2));
        this.wf(72, 0.34 + 0.24 * <f32>Math.sin(t * 1.5 + 2.4));
        this.wf(76, 0.22 + 0.20 * <f32>Math.sin(t * 1.2 + 3.6));
        this.wf(80, 0.30 + 0.22 * <f32>Math.sin(t * 1.4 + 4.8));
        this.wf(84, -1.0);
        this.wf(88, 0.15 + 0.10 * <f32>Math.sin(t * 1.1));
        this.wf(96, 1.0);
        this.wf(100, 1.0);
        this.wf(104, 0.92);
        this.wf(108, 0.0);
        // h7..h10
        this.wf(112, -1.0);
        this.wf(116, 0.0);
        this.wf(120, 1.0);
        this.wf(124, 0.0);
        this.wf(128, -2.0);
        this.wf(132, -1.0);
        this.wf(136, 0.0);
        this.wf(140, 0.0);
        this.wf(144, px);
        this.wf(148, py);
        this.wf(152, shake);
        this.wf(156, zoom);
        this.wf(160, 0.0);
        this.wf(164, 0.0);
        this.wf(168, chapter);
        // h10.w = full shader quality (1.0).
        this.wf(172, this.quality);

        let count = 0;
        let trackN = 20;
        for (let i = 0; i < trackN; i++) {
            let u = <f32>i / <f32>trackN + t * 0.020;
            this.demoPathAt(u);
            let ox = this.demoPX;
            let oz = this.demoPZ;
            // Chain orbs rest on the carved serpentine cradle crown (slab top
            // at 0.122) with their full silhouettes clearing the brass rails.
            let oy = 0.194 + 0.004 * <f32>Math.sin(<f64>(t * 1.9 + <f32>i * 1.3));
            let dst = ORB_OFFSET + <u32>count * 32;
            this.wf(dst, ox);
            this.wf(dst + 4, oy);
            this.wf(dst + 8, oz);
            this.wf(dst + 12, 0.072);
            this.wf(dst + 16, <f32>(i % 5));
            this.wf(dst + 20, 0.0);
            this.wf(dst + 24, 0.0);
            this.wf(dst + 28, 0.0);
            count += 1;
        }
        this.wf(92, <f32>count);
        this.clearFx();
        let ubo = this.ubo;
        if (ubo != null) {
            ubo.update(0, this.ubuf);
        }
    }

    // Normalized (u,v) point -> world oval mapping used by every demo sample.
    private demoMap(u: f32, v: f32): void {
        this.demoPX = this.demoRX * u;
        this.demoPZ = TRACK_Z0 + TRACK_RZ * v;
    }

    private demoArc(R: f32, a0: f32, a1: f32, t: f32): void {
        let a = a0 + (a1 - a0) * t;
        this.demoMap(R * <f32>Math.cos(<f64>a), R * <f32>Math.sin(<f64>a));
    }

    private demoBezier(ax: f32, az: f32, bx: f32, bz: f32, cx: f32, cz: f32, dx: f32, dz: f32, t: f32): void {
        let u: f32 = 1.0 - t;
        let uu: f32 = u * u;
        let tt: f32 = t * t;
        let k1: f32 = 3.0 * uu * t;
        let k2: f32 = 3.0 * u * tt;
        this.demoMap(uu * u * ax + k1 * bx + k2 * cx + tt * t * dx, uu * u * az + k1 * bz + k2 * cz + tt * t * dz);
    }

    // Five-lap oval labyrinth point at normalized position u in [0,1). Mirrors
    // sim.as path LUT (lanes, tangent hairpins, front basin) via track.as.
    private demoPathAt(u: f32): void {
        let uu = u - <f32>Math.floor(<f64>u);
        let s = uu * TRACK_TOTAL_LEN;
        let lane = 0;
        while (lane < 5) {
            let La = TRACK_SEG_LENS[lane * 2];
            if (s < La) {
                this.demoArc(TRACK_LANE_R[lane], TRACK_LANE_A0[lane], TRACK_LANE_A1[lane], s / La);
                return;
            }
            s -= La;
            if (lane < 4) {
                let Lb = TRACK_SEG_LENS[lane * 2 + 1];
                if (s < Lb) {
                    let tt = s / Lb;
                    let r1 = TRACK_LANE_R[lane];
                    let a1 = TRACK_LANE_A1[lane];
                    let a0s = TRACK_LANE_A0[lane];
                    let r2 = TRACK_LANE_R[lane + 1];
                    let a2 = TRACK_LANE_A0[lane + 1];
                    let a2e = TRACK_LANE_A1[lane + 1];
                    let s1: f32 = a1 > a0s ? 1.0 : -1.0;
                    let s2: f32 = a2e > a2 ? 1.0 : -1.0;
                    let sa1 = <f32>Math.sin(<f64>a1);
                    let ca1 = <f32>Math.cos(<f64>a1);
                    let sa2 = <f32>Math.sin(<f64>a2);
                    let ca2 = <f32>Math.cos(<f64>a2);
                    let p0u = r1 * ca1;
                    let p0v = r1 * sa1;
                    let p3u = r2 * ca2;
                    let p3v = r2 * sa2;
                    let h = TRACK_HANDLES[lane];
                    let c1u = p0u + h * (-sa1 * s1);
                    let c1v = p0v + h * (ca1 * s1);
                    let c2u = p3u - h * (-sa2 * s2);
                    let c2v = p3v - h * (ca2 * s2);
                    this.demoBezier(p0u, p0v, c1u, c1v, c2u, c2v, p3u, p3v, tt);
                    return;
                }
                s -= Lb;
            }
            lane += 1;
        }
        this.demoArc(TRACK_LANE_R[4], TRACK_LANE_A0[4], TRACK_LANE_A1[4], 1.0);
    }

    // World -> normalized screen uv (0..1, top-left origin). Result in px/py.
    // Mirrors the camera rig in scene.wgsl (UBO v3: pointer parallax, shake, zoom).
    project(wx: f32, wy: f32, wz: f32, aspect: f32): void {
        let baseRox: f32 = 0.0;
        let baseRoy: f32 = cameraRoY(aspect);
        let baseRoz: f32 = cameraRoZ(aspect);
        let baseTax: f32 = 0.0;
        let baseTay: f32 = cameraTaY(aspect);
        let baseTaz: f32 = cameraTaZ(aspect);
        let focal: f32 = cameraFocal(aspect);

        // UBO v3 camera modifiers (h9 = pointerX, pointerY, shake, zoom).
        // Fixed stage camera matching scene.wgsl cameraBasis()/cameraRay().
        let rox = baseRox;
        let roy = baseRoy;
        let roz = baseRoz;
        let tax = baseTax;
        let tay = baseTay;
        let taz = baseTaz;

        let fx = tax - rox;
        let fy = tay - roy;
        let fz = taz - roz;
        let fl = <f32>Math.sqrt(fx * fx + fy * fy + fz * fz);
        let fwx = fx / fl;
        let fwy = fy / fl;
        let fwz = fz / fl;
        // rt = normalize(cross(fw, up=(0,1,0)))
        let rtx0 = -fwz;
        let rtz0 = fwx;
        let rl = <f32>Math.sqrt(rtx0 * rtx0 + rtz0 * rtz0);
        let rtx = rtx0 / rl;
        let rty: f32 = 0.0;
        let rtz = rtz0 / rl;
        // up = cross(rt, fw)
        let upx = rty * fwz - rtz * fwy;
        let upy = rtz * fwx - rtx * fwz;
        let upz = rtx * fwy - rty * fwx;

        let vx = wx - rox;
        let vy = wy - roy;
        let vz = wz - roz;
        let depth = vx * fwx + vy * fwy + vz * fwz;
        let pxv = vx * rtx + vy * rty + vz * rtz;
        let pyv = vx * upx + vy * upy + vz * upz;
        let sx = (pxv / depth) * focal;
        let sy = (pyv / depth) * focal;
        let baseX = (sx / aspect) * <f32>0.5 + <f32>0.5;
        let baseY = <f32>0.5 - sy * <f32>0.5;
        // Apply the same 2D zoom/shake about centre that gfx.draw applies to the
        // 3D plate so world-anchored HUD guides stay locked to the pearls.
        this.updateViewTransform();
        let wf: f32 = <f32>this.width;
        let hf: f32 = <f32>this.height;
        let dx = (baseX * wf - wf * 0.5) * this.viewZ + wf * 0.5 + this.viewSX;
        let dy = (baseY * hf - hf * 0.5) * this.viewZ + hf * 0.5 + this.viewSY;
        this.px = dx / wf;
        this.py = dy / hf;
    }

    // Inverse of project() for aim/picking: cast the pointer ray (normalized
    // screen uv, top-left origin) through the exact current camera rig and
    // intersect the horizontal plane y = planeY. Result in planeX/planeZ;
    // returns false when the ray is parallel/behind the camera (planeOk mirrors it).
    screenToPlane(uvx: f32, uvy: f32, planeY: f32): bool {
        let aspect = <f32>this.renderW / <f32>this.renderH;
        let baseRox: f32 = 0.0;
        let baseRoy: f32 = cameraRoY(aspect);
        let baseRoz: f32 = cameraRoZ(aspect);
        let baseTax: f32 = 0.0;
        let baseTay: f32 = cameraTaY(aspect);
        let baseTaz: f32 = cameraTaZ(aspect);
        let focal: f32 = cameraFocal(aspect);

        // Fixed stage camera matching scene.wgsl cameraBasis()/cameraRay().
        let rox = baseRox;
        let roy = baseRoy;
        let roz = baseRoz;
        let tax = baseTax;
        let tay = baseTay;
        let taz = baseTaz;

        let fx = tax - rox;
        let fy = tay - roy;
        let fz = taz - roz;
        let fl = <f32>Math.sqrt(fx * fx + fy * fy + fz * fz);
        let fwx = fx / fl;
        let fwy = fy / fl;
        let fwz = fz / fl;
        let rtx0 = -fwz;
        let rtz0 = fwx;
        let rl = <f32>Math.sqrt(rtx0 * rtx0 + rtz0 * rtz0);
        let rtx = rtx0 / rl;
        let rty: f32 = 0.0;
        let rtz = rtz0 / rl;
        let upx = rty * fwz - rtz * fwy;
        let upy = rtz * fwx - rtx * fwz;
        let upz = rtx * fwy - rty * fwx;

        // Invert the 2D camera presentation back into the fixed-camera uv.
        this.updateViewTransform();
        let wf: f32 = <f32>this.width;
        let hf: f32 = <f32>this.height;
        let bx = ((uvx * wf - wf * 0.5) - this.viewSX) / this.viewZ + wf * 0.5;
        let by = ((uvy * hf - hf * 0.5) - this.viewSY) / this.viewZ + hf * 0.5;
        let bux = bx / wf;
        let buy = by / hf;
        // project(): px=(sx/aspect)*0.5+0.5, py=0.5-sy*0.5, sx=(pxv/depth)*focal.
        let sx = (bux * 2.0 - 1.0) * aspect;
        let sy = (1.0 - buy * 2.0);
        let kx = sx / focal;
        let ky = sy / focal;
        let rdx = fwx + rtx * kx + upx * ky;
        let rdy = fwy + rty * kx + upy * ky;
        let rdz = fwz + rtz * kx + upz * ky;
        if (Math.abs(rdy) < 0.00001) {
            this.planeOk = false;
            return false;
        }
        let t = (planeY - roy) / rdy;
        if (t <= 0.0) {
            this.planeOk = false;
            return false;
        }
        this.planeX = rox + rdx * t;
        this.planeZ = roz + rdz * t;
        this.planeOk = true;
        return true;
    }

    // 2D presentation: impact shake, win/urgency zoom push and menu drift move
    // the finished 3D plate as one layer without re-running the raymarch. At
    // rest in gameplay this is the identity (no resampling); when zoomed or
    // shaken the scale opens the margin needed for the offset so no edge gap
    // can ever show. HUD guides use the same mapping via project().
    private updateViewTransform(): void {
        let wf: f32 = <f32>this.width;
        let hf: f32 = <f32>this.height;
        if (wf <= 0.0 || hf <= 0.0) {
            this.viewZ = 1.0;
            this.viewSX = 0.0;
            this.viewSY = 0.0;
            return;
        }
        let zc = this.camZoom;
        if (zc < -0.35) { zc = -0.35; }
        if (zc > 0.90) { zc = 0.90; }
        let z: f32 = 1.0 / (1.0 - 0.22 * zc);
        if (z < 1.0) { z = 1.0; }
        let sh = this.camShake;
        if (sh < 0.0) { sh = 0.0; }
        let zs = 1.0 + 0.055 * sh;
        if (zs > z) { z = zs; }
        if (this.menuDrift && z < 1.035) { z = 1.035; }
        let mx = wf * (z - 1.0) * 0.45;
        let my = hf * (z - 1.0) * 0.45;
        let sx: f32 = 0.0;
        let sy: f32 = 0.0;
        if (sh > 0.001) {
            sx = sx - <f32>Math.sin(<f64>(this.camTime * 73.0)) * 0.018 * sh * wf;
            sy = sy + <f32>Math.cos(<f64>(this.camTime * 91.0)) * 0.009 * sh * hf;
        }
        if (this.menuDrift) {
            sx = sx + this.camPx * 0.010 * wf + <f32>Math.sin(<f64>(this.camTime * 0.21)) * 0.004 * wf;
            sy = sy + this.camPy * 0.006 * hf + <f32>Math.cos(<f64>(this.camTime * 0.17)) * 0.003 * hf;
        }
        if (sx > mx) { sx = mx; }
        if (sx < -mx) { sx = -mx; }
        if (sy > my) { sy = my; }
        if (sy < -my) { sy = -my; }
        this.viewZ = z;
        this.viewSX = sx;
        this.viewSY = sy;
    }

    draw(renderer: Renderer): void {
        if (!this.ready) { return; }
        let canvas = this.canvas;
        let plateView = this.plateView;
        let scenePipeline = this.scenePipeline;
        let dynamicPipeline = this.dynamicPipeline;
        let postPipeline = this.postPipeline;
        let sceneGroup = this.sceneGroup;
        let bakeGroup = this.bakeGroup;
        let postGroup = this.postGroup;
        if (canvas == null || plateView == null) { return; }
        if (scenePipeline == null || dynamicPipeline == null || postPipeline == null) { return; }
        if (sceneGroup == null || bakeGroup == null || postGroup == null) { return; }

        // Re-bake only on the first frame, a layout resize, or a chapter change.
        if (this.bakePending || this.bakeChapter != this.chapter
            || this.bakeW != this.renderW || this.bakeH != this.renderH) {
            this.bake(this.chapter);
        }

        // Per-frame dynamic pass: cached plate + analytic pearls + glows + cues.
        let att = new GPUColorAttachment();
        att.loadOp = LoadOp.clear;
        att.storeOp = StoreOp.store;
        att.clearA = 1.0;
        let pd = new GPUPassDesc();
        pd.color = [att];
        let pass = canvas.beginRenderPass(pd);
        pass.setPipeline(dynamicPipeline);
        pass.setBindGroup(0, sceneGroup);
        pass.draw(3);
        pass.finish();

        this.updateViewTransform();
        let wf: f32 = <f32>this.width;
        let hf: f32 = <f32>this.height;
        let sx = wf / <f32>canvas.width;
        let sy = hf / <f32>canvas.height;
        let m = Mat2D.identity();
        m.xx = sx * this.viewZ;
        m.yy = sy * this.viewZ;
        m.tx = wf * 0.5 * (1.0 - this.viewZ) + this.viewSX;
        m.ty = hf * 0.5 * (1.0 - this.viewZ) + this.viewSY;
        renderer.save();
        renderer.transform(m);
        renderer.drawImage(canvas.image, this.blitSampler, BlendMode.srcOver, 1);
        renderer.restore();
    }
}
