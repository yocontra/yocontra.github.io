// Spectral Sort — GPU renderer: HDR raymarched scene pass -> LDR look-01 post
// pass -> FXAA 3.11 pass, composited into the Rive artboard. All game dynamics
// travel in one 1200-byte uniform buffer (layout shared with scene.wgsl /
// post.wgsl), UBO v2: orbs (32 slots), resonance, pointer parallax, shake,
// zoom, and the adaptive quality tier in h10.w. Scene/post targets resize
// only when adaptive quality changes bands or layout resizes (HUD stays
// crisp on top); nothing resizes per frame. At the emergency floor the post
// pass writes straight to the GPU canvas, dropping the LDR target and FXAA
// pass so slow phones pay for one fewer full-target pass.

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

export const UBO_SIZE: u32 = 1200;
export const ORB_OFFSET: u32 = 176;

export class RenderCore {
    context: Context? = null;
    canvas: GPUCanvas? = null;
    hdr: GPUTexture? = null;
    ldr: GPUTexture? = null;
    hdrView: GPUTextureView? = null;
    ldrView: GPUTextureView? = null;
    scenePipeline: GPUPipeline? = null;
    postPipeline: GPUPipeline? = null;
    fxaaPipeline: GPUPipeline? = null;
    sceneLayout: GPUBindGroupLayout? = null;
    postLayout: GPUBindGroupLayout? = null;
    fxaaLayout: GPUBindGroupLayout? = null;
    sceneGroup: GPUBindGroup? = null;
    postGroup: GPUBindGroup? = null;
    fxaaGroup: GPUBindGroup? = null;
    sampler: GPUSampler? = null;
    blitSampler: ImageSampler = ImageSampler();
    ubo: GPUBuffer? = null;
    ubuf: ArrayBuffer = Buffer.create(UBO_SIZE);
    hdrFormat: TextureFormat = TextureFormat.rgba16float;
    ldrFormat: TextureFormat = TextureFormat.rgba8unorm;
    ready: bool = false;

    width: f64 = 1920.0;
    height: f64 = 1080.0;
    scale: f64 = 1.0;
    renderW: i32 = 1280;
    renderH: i32 = 720;
    quality: f32 = 1.0;
    // Adaptive 3D resolution ladder (0 = full 0.60 MP .. 4 = 0.14 MP). Only
    // changes when quality crosses a hysteresis band in setQuality().
    resTier: i32 = 0;
    targetW: i32 = 0;
    targetH: i32 = 0;
    private phonePreset: bool = false;

    orbPos: StaticArray<f32> = new StaticArray<f32>(MAX_ORBS * 4);
    orbMeta: StaticArray<f32> = new StaticArray<f32>(MAX_ORBS * 4);

    // Camera state matching the last packed frame (used by project()).
    camTime: f32 = 0.0;
    camPx: f32 = 0.0;
    camPy: f32 = 0.0;
    camShake: f32 = 0.0;
    camZoom: f32 = 0.0;
    // Scratch table-plane point from demoPathAt (serpentine track).
    demoPX: f32 = 0.0;
    demoPZ: f32 = 0.0;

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

        let sceneDesc = new GPUPipelineDesc();
        sceneDesc.vertexModule = scene;
        sceneDesc.fragmentModule = scene;
        let sceneTarget = new GPUColorTargetDesc();
        sceneTarget.format = this.hdrFormat;
        sceneDesc.colorTargets = [sceneTarget];
        this.scenePipeline = new GPUPipeline(sceneDesc);

        // Final LDR target and the FXAA destination share the canvas format,
        // so FXAA reads display-space sRGB values as stored and writes them
        // back without any format conversion.
        this.ldrFormat = <TextureFormat>canvas.format;

        let postDesc = new GPUPipelineDesc();
        postDesc.vertexModule = post;
        postDesc.fragmentModule = post;
        let postTarget = new GPUColorTargetDesc();
        postTarget.format = this.ldrFormat;
        postDesc.colorTargets = [postTarget];
        this.postPipeline = new GPUPipeline(postDesc);

        let fxaaDesc = new GPUPipelineDesc();
        fxaaDesc.vertexModule = fxaa;
        fxaaDesc.fragmentModule = fxaa;
        let fxaaTarget = new GPUColorTargetDesc();
        fxaaTarget.format = this.ldrFormat;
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
        let ubo = this.ubo;
        if (ubo != null) {
            this.sceneGroup = new GPUBindGroup(sceneLayout, [new GPUBindGroupUBO(0, ubo)]);
        }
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

    setQuality(q: f32): void {
        // q drives both the shader tier (h10.w) and, across wide hysteresis
        // bands, the 3D target pixel budget. A tier change recreates the HDR
        // target once and then stays put, so normal quality nudges never
        // allocate textures or hitch. On a slow phone the floor is q=0.08 with
        // a 0.075 MP target (tier 5); on a fast GPU q stays 1.0 and the target
        // stays 0.60 MP.
        if (q < 0.08) { q = 0.08; }
        if (q > 1.0) { q = 1.0; }
        this.quality = q;
        // Drops jump straight to the band implied by q (so an emergency drop
        // reaches the floor in one step); recovery climbs one band at a time
        // only after q clears a higher hysteresis threshold.
        let lowBand = 0;
        if (q < 0.14) { lowBand = 5; }
        else if (q < 0.24) { lowBand = 4; }
        else if (q < 0.36) { lowBand = 3; }
        else if (q < 0.55) { lowBand = 2; }
        else if (q < 0.76) { lowBand = 1; }
        let nt = this.resTier;
        if (lowBand > nt) { nt = lowBand; }
        if (nt == 5 && q > 0.145) { nt = 4; }
        else if (nt == 4 && q > 0.33) { nt = 3; }
        else if (nt == 3 && q > 0.48) { nt = 2; }
        else if (nt == 2 && q > 0.68) { nt = 1; }
        else if (nt == 1 && q > 0.88) { nt = 0; }
        if (nt != this.resTier) {
            this.resTier = nt;
            if (this.canvas != null && this.width > 0.0 && this.height > 0.0) {
                this.computeTarget();
                if (this.targetW > 0 && this.targetH > 0
                    && (this.targetW != this.renderW || this.targetH != this.renderH)) {
                    this.applyTarget(this.targetW, this.targetH);
                }
            }
        }
    }

    resize(width: f64, height: f64, scale: f64): void {
        this.width = width;
        this.height = height;
        this.scale = scale;
        // A compact CSS side (<= 520) identifies a phone in portrait or
        // landscape. Apply a mid-tier start the first time we see such a
        // layout (even if Rive invoked resize once earlier with the desktop
        // artboard size) so the first seconds already approach 60 fps, then
        // let the adaptive controller climb toward full quality on capable
        // devices. Never reset a quality the controller already adjusted.
        if (!this.phonePreset && (width <= 520.0 || height <= 520.0)) {
            this.phonePreset = true;
            if (this.quality > 0.999) {
                this.quality = 0.42;
                this.resTier = 2;
            }
        }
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
        let w = this.width;
        let h = this.height;
        if (w <= 0.0 || h <= 0.0) { return; }
        let aspect = w / h;
        // `scale` from Layout.resize is device pixels per layout point (DPR).
        // Clamp to [1, 2]: crisp native density on 1x and Retina panels
        // without paying 9x pixels at 3x. The adaptive tier lives in the UBO
        // (h10.w) and drives both the shader tier and this pixel ladder.
        let dpr = this.scale;
        if (dpr < 1.0) { dpr = 1.0; }
        if (dpr > 2.0) { dpr = 2.0; }
        // Adaptive pixel budget ladder, preserving aspect: full quality caps
        // the 3D scene target at ~0.60 MP (1280 max side), then sustained low
        // FPS steps the target down through 0.45 / 0.32 / 0.22 / 0.14 / 0.075
        // MP via the hysteresis bands in setQuality(). The host caps the Rive
        // HUD's canvas backing DPR at 2x (with its own slow-device fallback),
        // and FXAA smooths the upscaled 3D plate except at tiers 4-5, where
        // post draws straight to the canvas. Targets are only recreated on a
        // band change, not per frame.
        let budgetPx: f64 = 600000.0;
        if (this.resTier == 1) {
            budgetPx = 450000.0;
        } else if (this.resTier == 2) {
            budgetPx = 320000.0;
        } else if (this.resTier == 3) {
            budgetPx = 220000.0;
        } else if (this.resTier == 4) {
            budgetPx = 140000.0;
        } else if (this.resTier >= 5) {
            budgetPx = 75000.0;
        }
        let MAX_SIDE: f64 = 1280.0;
        let nativePx = w * dpr * h * dpr;
        let budget = nativePx < budgetPx ? nativePx : budgetPx;
        let th = Math.sqrt(budget / aspect);
        let tw = th * aspect;
        if (tw > MAX_SIDE) { tw = MAX_SIDE; th = MAX_SIDE / aspect; }
        if (th > MAX_SIDE) { th = MAX_SIDE; tw = MAX_SIDE * aspect; }
        let rh = <i32>(th + 0.5);
        let rw = <i32>(<f64>rh * aspect + 0.5);
        // Preserve aspect on tiny budgets so the camera framing stays sane;
        // renderW/renderH are kept even so sampling stays stable.
        if (rw < 128) {
            rw = 128;
            rh = <i32>(128.0 / aspect + 0.5);
        }
        if (rh < 128) {
            rh = 128;
            rw = <i32>(128.0 * aspect + 0.5);
        }
        if ((rw & 1) != 0) { rw += 1; }
        if ((rh & 1) != 0) { rh += 1; }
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
        // LDR post target in the canvas format (display-space sRGB bytes).
        let ldrDesc = new GPUTextureDesc();
        ldrDesc.width = w;
        ldrDesc.height = h;
        ldrDesc.format = this.ldrFormat;
        ldrDesc.renderTarget = true;
        let ldr = new GPUTexture(ldrDesc);
        // Views are immutable: build them once per target recreation.
        let hdrView = hdr.view();
        let ldrView = ldr.view();
        this.hdr = hdr;
        this.ldr = ldr;
        this.hdrView = hdrView;
        this.ldrView = ldrView;

        let layout = this.postLayout;
        let sampler = this.sampler;
        let ubo = this.ubo;
        if (layout != null && sampler != null && ubo != null) {
            this.postGroup = new GPUBindGroup(
                layout,
                [new GPUBindGroupUBO(2, ubo)],
                [new GPUBindGroupTexture(0, hdrView)],
                [new GPUBindGroupSampler(1, sampler)],
            );
        } else {
            this.postGroup = null;
        }
        let fxaaLayout = this.fxaaLayout;
        if (fxaaLayout != null && sampler != null) {
            this.fxaaGroup = new GPUBindGroup(
                fxaaLayout,
                [],
                [new GPUBindGroupTexture(0, ldrView)],
                [new GPUBindGroupSampler(1, sampler)],
            );
        } else {
            this.fxaaGroup = null;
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

    // Pack all per-frame dynamics and upload the uniform buffer (UBO v2).
    // chapter (0..11) rides in h10.z for the post-pass chapter grade.
    pack(sim: Sim, px: f32, py: f32, shake: f32, zoom: f32, chapter: f32): void {
        this.camTime = sim.time;
        this.camPx = px;
        this.camPy = py;
        this.camShake = shake;
        this.camZoom = zoom;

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
            let w = <f32>sim.stateTimer / 0.5;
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
        // h10 (w = quality tier: 1.0 full, lower = cheaper scene/post loops)
        this.wf(160, sim.resFlash);
        this.wf(164, sim.slowTimer > 0.0 ? 1.0 : 0.0);
        this.wf(168, chapter);
        this.wf(172, this.quality);

        let count = sim.writeOrbs(this.orbPos, this.orbMeta);
        if (count < 0) { count = 0; }
        if (count > MAX_ORBS) { count = MAX_ORBS; }
        this.wf(92, <f32>count);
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
        let aspect = <f32>this.renderW / <f32>this.renderH;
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
        // h10.w = quality tier, same as gameplay pack.
        this.wf(172, this.quality);

        let count = 0;
        let trackN = 14;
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
        let ubo = this.ubo;
        if (ubo != null) {
            ubo.update(0, this.ubuf);
        }
    }

    private demoArc(R: f32, a0: f32, a1: f32, t: f32): void {
        let a = a0 + (a1 - a0) * t;
        this.demoPX = R * <f32>Math.cos(<f64>a);
        this.demoPZ = R * <f32>Math.sin(<f64>a);
    }

    private demoBezier(ax: f32, az: f32, bx: f32, bz: f32, cx: f32, cz: f32, dx: f32, dz: f32, t: f32): void {
        let u: f32 = 1.0 - t;
        let uu: f32 = u * u;
        let tt: f32 = t * t;
        let k1: f32 = 3.0 * uu * t;
        let k2: f32 = 3.0 * u * tt;
        this.demoPX = uu * u * ax + k1 * bx + k2 * cx + tt * t * dx;
        this.demoPZ = uu * u * az + k1 * bz + k2 * cz + tt * t * dz;
    }

    // Serpentine Zuma track point at normalized position u in [0,1). Mirrors
    // sim.as path LUT: outer arc -> left hairpin -> middle arc -> right hairpin
    // -> inner arc -> left hairpin -> core arc. Result in demoPX/demoPZ.
    private demoPathAt(u: f32): void {
        let R1: f32 = 1.74;
        let A10: f32 = 0.17453293;
        let A11: f32 = 2.96705973;
        let R2: f32 = 1.40;
        let A20: f32 = 2.86233997;
        let A21: f32 = 0.27925268;
        let R3: f32 = 1.06;
        let A30: f32 = 0.38397244;
        let A31: f32 = 2.75762022;
        let R4: f32 = 0.72;
        let A40: f32 = 2.65290046;
        let A41: f32 = 0.52359878;
        let L1: f32 = (A11 - A10) * R1;
        let LB1: f32 = 0.69158111;
        let L2: f32 = (A20 - A21) * R2;
        let LB2: f32 = 0.68398007;
        let L3: f32 = (A31 - A30) * R3;
        let LB3: f32 = 0.62858917;
        let L4: f32 = (A40 - A41) * R4;
        let tot: f32 = L1 + LB1 + L2 + LB2 + L3 + LB3 + L4;
        let uu = u - <f32>Math.floor(<f64>u);
        let s0 = uu * tot;
        if (s0 < L1) {
            this.demoArc(R1, A10, A11, s0 / L1);
            return;
        }
        let s1 = s0 - L1;
        if (s1 < LB1) {
            let tt = s1 / LB1;
            let p1ex = R1 * <f32>Math.cos(<f64>A11);
            let p1ez = R1 * <f32>Math.sin(<f64>A11);
            let t1ex = -<f32>Math.sin(<f64>A11);
            let t1ez = <f32>Math.cos(<f64>A11);
            let p2sx = R2 * <f32>Math.cos(<f64>A20);
            let p2sz = R2 * <f32>Math.sin(<f64>A20);
            let t2sx = <f32>Math.sin(<f64>A20);
            let t2sz = -<f32>Math.cos(<f64>A20);
            let b1x = p1ex + 0.34 * t1ex;
            let b1z = p1ez + 0.34 * t1ez;
            let b2x = p2sx - 0.34 * t2sx;
            let b2z = p2sz - 0.34 * t2sz;
            this.demoBezier(p1ex, p1ez, b1x, b1z, b2x, b2z, p2sx, p2sz, tt);
            return;
        }
        let s2 = s1 - LB1;
        if (s2 < L2) {
            this.demoArc(R2, A20, A21, s2 / L2);
            return;
        }
        let s3 = s2 - L2;
        if (s3 < LB2) {
            let tt = s3 / LB2;
            let p2ex = R2 * <f32>Math.cos(<f64>A21);
            let p2ez = R2 * <f32>Math.sin(<f64>A21);
            let t2ex = <f32>Math.sin(<f64>A21);
            let t2ez = -<f32>Math.cos(<f64>A21);
            let p3sx = R3 * <f32>Math.cos(<f64>A30);
            let p3sz = R3 * <f32>Math.sin(<f64>A30);
            let t3sx = -<f32>Math.sin(<f64>A30);
            let t3sz = <f32>Math.cos(<f64>A30);
            let c1x = p2ex + 0.34 * t2ex;
            let c1z = p2ez + 0.34 * t2ez;
            let c2x = p3sx - 0.34 * t3sx;
            let c2z = p3sz - 0.34 * t3sz;
            this.demoBezier(p2ex, p2ez, c1x, c1z, c2x, c2z, p3sx, p3sz, tt);
            return;
        }
        let s4 = s3 - LB2;
        if (s4 < L3) {
            this.demoArc(R3, A30, A31, s4 / L3);
            return;
        }
        let s5 = s4 - L3;
        if (s5 < LB3) {
            let tt = s5 / LB3;
            let p3ex = R3 * <f32>Math.cos(<f64>A31);
            let p3ez = R3 * <f32>Math.sin(<f64>A31);
            let t3ex = -<f32>Math.sin(<f64>A31);
            let t3ez = <f32>Math.cos(<f64>A31);
            let p4sx = R4 * <f32>Math.cos(<f64>A40);
            let p4sz = R4 * <f32>Math.sin(<f64>A40);
            let t4sx = <f32>Math.sin(<f64>A40);
            let t4sz = -<f32>Math.cos(<f64>A40);
            let d1x = p3ex + 0.30 * t3ex;
            let d1z = p3ez + 0.30 * t3ez;
            let d2x = p4sx - 0.30 * t4sx;
            let d2z = p4sz - 0.30 * t4sz;
            this.demoBezier(p3ex, p3ez, d1x, d1z, d2x, d2z, p4sx, p4sz, tt);
            return;
        }
        let s6 = s5 - LB3;
        this.demoArc(R4, A40, A41, s6 / L4);
    }

    // World -> normalized screen uv (0..1, top-left origin). Result in px/py.
    // Mirrors the camera rig in scene.wgsl (UBO v2: pointer parallax, shake, zoom).
    project(wx: f32, wy: f32, wz: f32, aspect: f32): void {
        let land = smoothstep(0.95, 1.35, aspect);
        let baseRox: f32 = 0.0;
        let baseRoy: f32 = 4.773 + (1.86 - 4.773) * land;
        let baseRoz: f32 = 4.455 + (4.38 - 4.455) * land;
        let baseTax: f32 = 0.0;
        let baseTay: f32 = 0.30 + (0.26 - 0.30) * land;
        let baseTaz: f32 = 0.38 + (0.24 - 0.38) * land;
        let focalP: f32 = aspect * 2.75;
        if (focalP > 1.96) { focalP = 1.96; }
        let focal: f32 = focalP + (2.62 - focalP) * land;

        // UBO v2 camera modifiers (h9 = pointerX, pointerY, shake, zoom).
        let parx = this.camPx * 0.22;
        let pary = this.camPy * 0.10;
        let shvx = <f32>Math.sin(<f64>(this.camTime * 73.0)) * 0.045 * this.camShake;
        let shvy = <f32>Math.cos(<f64>(this.camTime * 91.0)) * 0.045 * this.camShake;

        let prx = baseRox + parx + shvx;
        let pry = baseRoy + pary + shvy;
        let prz = baseRoz;
        let ptx = baseTax + parx * 0.55 + shvx;
        let pty = baseTay + pary * 0.55 + shvy;
        let ptz = baseTaz;

        let zk = 0.22 * this.camZoom;
        let flx = 0.010 * <f32>Math.sin(<f64>(this.camTime * 0.27 + 0.6));
        let fly = 0.008 * <f32>Math.sin(<f64>(this.camTime * 0.36));
        let rox = prx + (ptx - prx) * zk + flx;
        let roy = pry + (pty - pry) * zk + fly;
        let roz = prz + (ptz - prz) * zk;
        let tax = ptx + flx * 0.35;
        let tay = pty + fly * 0.35;
        let taz = ptz;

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
        this.px = (sx / aspect) * <f32>0.5 + <f32>0.5;
        this.py = <f32>0.5 - sy * <f32>0.5;
    }

    // Inverse of project() for aim/picking: cast the pointer ray (normalized
    // screen uv, top-left origin) through the exact current camera rig and
    // intersect the horizontal plane y = planeY. Result in planeX/planeZ;
    // returns false when the ray is parallel/behind the camera (planeOk mirrors it).
    screenToPlane(uvx: f32, uvy: f32, planeY: f32): bool {
        let aspect = <f32>this.renderW / <f32>this.renderH;
        let land = smoothstep(0.95, 1.35, aspect);
        let baseRox: f32 = 0.0;
        let baseRoy: f32 = 4.773 + (1.86 - 4.773) * land;
        let baseRoz: f32 = 4.455 + (4.38 - 4.455) * land;
        let baseTax: f32 = 0.0;
        let baseTay: f32 = 0.30 + (0.26 - 0.30) * land;
        let baseTaz: f32 = 0.38 + (0.24 - 0.38) * land;
        let focalP: f32 = aspect * 2.75;
        if (focalP > 1.96) { focalP = 1.96; }
        let focal: f32 = focalP + (2.62 - focalP) * land;

        let parx = this.camPx * 0.22;
        let pary = this.camPy * 0.10;
        let shvx = <f32>Math.sin(<f64>(this.camTime * 73.0)) * 0.045 * this.camShake;
        let shvy = <f32>Math.cos(<f64>(this.camTime * 91.0)) * 0.045 * this.camShake;

        let prx = baseRox + parx + shvx;
        let pry = baseRoy + pary + shvy;
        let prz = baseRoz;
        let ptx = baseTax + parx * 0.55 + shvx;
        let pty = baseTay + pary * 0.55 + shvy;
        let ptz = baseTaz;

        let zk = 0.22 * this.camZoom;
        let flx = 0.010 * <f32>Math.sin(<f64>(this.camTime * 0.27 + 0.6));
        let fly = 0.008 * <f32>Math.sin(<f64>(this.camTime * 0.36));
        let rox = prx + (ptx - prx) * zk + flx;
        let roy = pry + (pty - pry) * zk + fly;
        let roz = prz + (ptz - prz) * zk;
        let tax = ptx + flx * 0.35;
        let tay = pty + fly * 0.35;
        let taz = ptz;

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

        // project(): px=(sx/aspect)*0.5+0.5, py=0.5-sy*0.5, sx=(pxv/depth)*focal.
        let sx = (uvx * 2.0 - 1.0) * aspect;
        let sy = (1.0 - uvy * 2.0);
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

    draw(renderer: Renderer): void {
        if (!this.ready) { return; }
        let canvas = this.canvas;
        let hdrView = this.hdrView;
        let ldrView = this.ldrView;
        let scenePipeline = this.scenePipeline;
        let postPipeline = this.postPipeline;
        let fxaaPipeline = this.fxaaPipeline;
        let sceneGroup = this.sceneGroup;
        let postGroup = this.postGroup;
        let fxaaGroup = this.fxaaGroup;
        if (canvas == null || hdrView == null || ldrView == null) { return; }
        if (scenePipeline == null || postPipeline == null || fxaaPipeline == null) { return; }
        if (sceneGroup == null || postGroup == null || fxaaGroup == null) { return; }

        // Pass 1: raymarched scene -> HDR target.
        let att1 = new GPUColorAttachment();
        att1.view = hdrView;
        att1.loadOp = LoadOp.clear;
        att1.storeOp = StoreOp.store;
        att1.clearA = 14.0;
        let pd1 = new GPUPassDesc();
        pd1.color = [att1];
        let pass1 = canvas.beginRenderPass(pd1);
        pass1.setPipeline(scenePipeline);
        pass1.setBindGroup(0, sceneGroup);
        pass1.draw(3);
        pass1.finish();

        let skipFxaa = this.quality < 0.25;
        // Pass 2: film post/tone. Normally targets the offscreen LDR texture;
        // at the emergency floor it writes straight to the GPU canvas and
        // skips FXAA entirely (the upscaled 3D plate is already soft at
        // 0.14 MP, and dropping the pass saves mobile fill/memory).
        let att2 = new GPUColorAttachment();
        if (!skipFxaa) {
            att2.view = ldrView;
        }
        att2.loadOp = LoadOp.clear;
        att2.storeOp = StoreOp.store;
        att2.clearA = 1.0;
        let pd2 = new GPUPassDesc();
        pd2.color = [att2];
        let pass2 = canvas.beginRenderPass(pd2);
        pass2.setPipeline(postPipeline);
        pass2.setBindGroup(0, postGroup);
        pass2.draw(3);
        pass2.finish();

        // Pass 3: FXAA on the LDR image -> GPU canvas, then blit into Rive.
        if (!skipFxaa) {
            let att3 = new GPUColorAttachment();
            att3.loadOp = LoadOp.clear;
            att3.storeOp = StoreOp.store;
            att3.clearA = 1.0;
            let pd3 = new GPUPassDesc();
            pd3.color = [att3];
            let pass3 = canvas.beginRenderPass(pd3);
            pass3.setPipeline(fxaaPipeline);
            pass3.setBindGroup(0, fxaaGroup);
            pass3.draw(3);
            pass3.finish();
        }

        let sx = <f32>(this.width / <f64>canvas.width);
        let sy = <f32>(this.height / <f64>canvas.height);
        renderer.save();
        renderer.transform(Mat2D.withScale(sx, sy));
        renderer.drawImage(canvas.image, this.blitSampler, BlendMode.srcOver, 1);
        renderer.restore();
    }
}

function smoothstep(edge0: f32, edge1: f32, x: f32): f32 {
    let t = (x - edge0) / (edge1 - edge0);
    if (t < 0.0) { t = 0.0; }
    if (t > 1.0) { t = 1.0; }
    return t * t * (3.0 - 2.0 * t);
}
