// Spectral Sort look-dev renderer: two GPU passes (raymarched HDR scene,
// then post) composited through the Rive renderer with a minimal HUD.

import { Context } from "rive/host";
import { Renderer } from "rive/renderer";
import { ImageSampler } from "rive/image";
import { Paint, PaintStyle, BlendMode } from "rive/paint";
import { Path } from "rive/path";
import { Vector } from "rive/vector";
import { Color } from "rive/color";
import { Mat2D } from "rive/mat2d";
import { Text, TextRunStyle } from "rive/text";
import {
    GPUPipeline,
    GPUPipelineDesc,
    GPUColorTargetDesc,
    GPUCanvas,
    GPUTexture,
    GPUTextureDesc,
    GPUPassDesc,
    GPUColorAttachment,
    GPUSampler,
    GPUBindGroupLayout,
    GPUBindGroup,
    GPUBindGroupTexture,
    GPUBindGroupSampler,
} from "rive/gpu";
import { TextureFormat, LoadOp, StoreOp, Filter, WrapMode } from "rive/gpu_enums";

export class RenderCore {
    sceneName: string;
    postName: string;
    lookLabel: string;
    lookSub: string;
    hdrFormat: TextureFormat = TextureFormat.rgba16float;

    context: Context? = null;
    canvas: GPUCanvas? = null;
    hdr: GPUTexture? = null;
    scenePipeline: GPUPipeline? = null;
    postPipeline: GPUPipeline? = null;
    postLayout: GPUBindGroupLayout? = null;
    postGroup: GPUBindGroup? = null;
    gpuSampler: GPUSampler? = null;
    blitSampler: ImageSampler = ImageSampler();
    ready: bool = false;

    width: f64 = 1920.0;
    height: f64 = 1080.0;
    scale: f64 = 1.0;

    titlePaint: Paint = new Paint();
    subPaint: Paint = new Paint();
    hintPaint: Paint = new Paint();
    shadowPaint: Paint = new Paint();
    linePaint: Paint = new Paint();
    chipStroke: Paint = new Paint();
    bonePaint: Paint = new Paint();

    titleText: Text? = null;
    subText: Text? = null;
    dailyText: Text? = null;
    scoreText: Text? = null;
    emitText: Text? = null;
    hintText: Text? = null;

    constructor(sceneName: string, postName: string, lookLabel: string, lookSub: string) {
        this.sceneName = sceneName;
        this.postName = postName;
        this.lookLabel = lookLabel;
        this.lookSub = lookSub;
    }

    private setupPaints(): void {
        this.bonePaint.color = Color.rgb(242, 233, 214);
        this.shadowPaint.color = Color.rgba(4, 4, 8, 170);
        this.titlePaint.color = Color.rgb(244, 236, 220);
        this.subPaint.color = Color.rgba(240, 226, 200, 200);
        this.hintPaint.color = Color.rgba(232, 222, 205, 150);
        this.linePaint.color = Color.rgba(224, 178, 92, 180);
        this.linePaint.style = PaintStyle.stroke;
        this.linePaint.thickness = 2;
        this.chipStroke.color = Color.rgba(240, 226, 200, 90);
        this.chipStroke.style = PaintStyle.stroke;
        this.chipStroke.thickness = 2;
    }

    private makeText(context: Context, fontName: string, content: string, size: f32, tracking: f32, paint: Paint): Text? {
        let font = context.font(fontName);
        if (font == null) { return null; }
        let style = new TextRunStyle(font);
        style.size = size;
        style.letterSpacing = tracking;
        style.paint = paint;
        let text = new Text();
        text.append(content, style);
        return text;
    }

    private setupText(context: Context): void {
        this.titleText = this.makeText(context, "Cinzel-SemiBold", "SPECTRAL SORT", 56, 6, this.titlePaint);
        this.subText = this.makeText(context, "InterTight-Medium", this.lookLabel, 19, 3.2, this.subPaint);
        this.dailyText = this.makeText(context, "InterTight-Medium", "DAILY SÉANCE", 15, 3, this.subPaint);
        this.scoreText = this.makeText(context, "Cinzel-SemiBold", "12,480", 28, 1, this.titlePaint);
        this.emitText = this.makeText(context, "InterTight-Medium", "EMITTERS", 14, 3, this.hintPaint);
        this.hintText = this.makeText(context, "InterTight-Medium", this.lookSub, 17, 1.4, this.hintPaint);
    }

    private createTargets(w: u32, h: u32): void {
        let desc = new GPUTextureDesc();
        desc.width = w;
        desc.height = h;
        desc.format = this.hdrFormat;
        desc.renderTarget = true;
        let tex = new GPUTexture(desc);
        this.hdr = tex;
        let layout = this.postLayout;
        let sampler = this.gpuSampler;
        if (layout != null && sampler != null) {
            this.postGroup = new GPUBindGroup(
                layout,
                [],
                [new GPUBindGroupTexture(0, tex.view())],
                [new GPUBindGroupSampler(1, sampler)],
            );
        }
    }

    init(context: Context): bool {
        this.context = context;
        this.setupPaints();
        this.setupText(context);

        let scene = context.shader(this.sceneName);
        let post = context.shader(this.postName);
        if (scene == null || post == null) {
            context.log("lookdev: missing shader " + this.sceneName + " / " + this.postName);
            return false;
        }

        let canvas = context.gpuCanvas(1920, 1080);
        if (canvas == null) {
            context.log("lookdev: no gpu canvas");
            return false;
        }
        this.canvas = canvas;

        let features = context.features();
        if (!features.colorBufferHalfFloat) {
            this.hdrFormat = TextureFormat.rgba8unorm;
        }

        let sceneDesc = new GPUPipelineDesc();
        sceneDesc.vertexModule = scene;
        sceneDesc.fragmentModule = scene;
        let sceneTarget = new GPUColorTargetDesc();
        sceneTarget.format = this.hdrFormat;
        sceneDesc.colorTargets = [sceneTarget];
        this.scenePipeline = new GPUPipeline(sceneDesc);

        let postDesc = new GPUPipelineDesc();
        postDesc.vertexModule = post;
        postDesc.fragmentModule = post;
        let postTarget = new GPUColorTargetDesc();
        postTarget.format = <TextureFormat>canvas.format;
        postDesc.colorTargets = [postTarget];
        this.postPipeline = new GPUPipeline(postDesc);

        let layout = GPUBindGroupLayout.fromShader(post, 0);
        if (layout == null) {
            context.log("lookdev: no bind group layout");
            return false;
        }
        this.postLayout = layout;
        this.gpuSampler = new GPUSampler(
            Filter.linear,
            Filter.linear,
            Filter.linear,
            WrapMode.clampToEdge,
            WrapMode.clampToEdge,
        );
        this.createTargets(3840, 2160);
        this.ready = true;
        return true;
    }

    resize(width: f64, height: f64, scale: f64): void {
        this.width = width;
        this.height = height;
        this.scale = scale;
        let canvas = this.canvas;
        if (canvas == null) { return; }
        let pw = <u32>(width * scale + 0.5);
        let ph = <u32>(height * scale + 0.5);
        if (pw == 0 || ph == 0) { return; }
        if (canvas.width == pw && canvas.height == ph) { return; }
        if (!canvas.resize(pw, ph)) { return; }
        // Scene pass renders at 2× for supersampling (as in the scene shaders).
        this.createTargets(pw * 2, ph * 2);
    }

    private drawText(renderer: Renderer, text: Text?, x: f64, y: f64): void {
        if (text == null) { return; }
        // soft shadow for legibility over any backdrop
        renderer.save();
        renderer.transform(Mat2D.withTranslation(<f32>(x + 2.0), <f32>(y + 2.0)));
        text.draw(renderer, this.shadowPaint);
        renderer.restore();

        renderer.save();
        renderer.transform(Mat2D.withTranslation(<f32>x, <f32>y));
        text.draw(renderer);
        renderer.restore();
    }

    private fillCircle(renderer: Renderer, cx: f64, cy: f64, r: f64, paint: Paint): void {
        let p = new Path();
        p.moveTo(Vector.xy(<f32>(cx + r), <f32>(cy)));
        p.cubicTo(
            Vector.xy(<f32>(cx + r), <f32>(cy + r * 0.5523)),
            Vector.xy(<f32>(cx + r * 0.5523), <f32>(cy + r)),
            Vector.xy(<f32>(cx), <f32>(cy + r)),
        );
        p.cubicTo(
            Vector.xy(<f32>(cx - r * 0.5523), <f32>(cy + r)),
            Vector.xy(<f32>(cx - r), <f32>(cy + r * 0.5523)),
            Vector.xy(<f32>(cx - r), <f32>(cy)),
        );
        p.cubicTo(
            Vector.xy(<f32>(cx - r), <f32>(cy - r * 0.5523)),
            Vector.xy(<f32>(cx - r * 0.5523), <f32>(cy - r)),
            Vector.xy(<f32>(cx), <f32>(cy - r)),
        );
        p.cubicTo(
            Vector.xy(<f32>(cx + r * 0.5523), <f32>(cy - r)),
            Vector.xy(<f32>(cx + r), <f32>(cy - r * 0.5523)),
            Vector.xy(<f32>(cx + r), <f32>(cy)),
        );
        p.close();
        renderer.drawPath(p, paint);
    }

    private drawHud(renderer: Renderer): void {
        let w = this.width;
        let h = this.height;
        let pad = 88.0;

        // Title block
        this.drawText(renderer, this.titleText, pad, pad - 14.0);
        this.drawText(renderer, this.subText, pad + 2.0, pad + 58.0);
        // Short gold rule
        let rule = new Path();
        rule.moveTo(Vector.xy(<f32>(pad + 2.0), <f32>(pad + 96.0)));
        rule.lineTo(Vector.xy(<f32>(pad + 74.0), <f32>(pad + 96.0)));
        renderer.drawPath(rule, this.linePaint);

        // Top-right daily chip
        let chipW = 236.0;
        let chipH = 86.0;
        let cx = w - pad - chipW;
        let cy = pad - 18.0;
        let chip = new Path();
        chip.moveTo(Vector.xy(<f32>(cx), <f32>(cy)));
        chip.lineTo(Vector.xy(<f32>(cx + chipW), <f32>(cy)));
        chip.lineTo(Vector.xy(<f32>(cx + chipW), <f32>(cy + chipH)));
        chip.lineTo(Vector.xy(<f32>(cx), <f32>(cy + chipH)));
        chip.close();
        let chipBg = new Paint();
        chipBg.color = Color.rgba(8, 8, 12, 130);
        renderer.drawPath(chip, chipBg);
        renderer.drawPath(chip, this.chipStroke);
        this.drawText(renderer, this.dailyText, cx + 22.0, cy + 16.0);
        this.drawText(renderer, this.scoreText, cx + 22.0, cy + 42.0);

        // Bottom-left emitter pips
        let pipsY = h - pad - 6.0;
        this.drawText(renderer, this.emitText, pad + 2.0, pipsY - 34.0);
        let hues = [Color.rgb(255, 179, 71), Color.rgb(63, 224, 197), Color.rgb(155, 123, 255), Color.rgb(255, 77, 109), Color.rgb(243, 230, 200)];
        for (let i = 0; i < 5; i++) {
            let p = new Paint();
            p.color = hues[i];
            this.fillCircle(renderer, pad + 12.0 + <f64>i * 42.0, pipsY + 12.0, 10.0, p);
            let ring = new Paint();
            ring.color = Color.rgba(10, 10, 14, 200);
            ring.style = PaintStyle.stroke;
            ring.thickness = 2;
            this.fillCircle(renderer, pad + 12.0 + <f64>i * 42.0, pipsY + 12.0, 14.0, ring);
        }

        // Bottom-right caption
        let hint = this.hintText;
        if (hint != null) {
            let b = hint.bounds();
            let tw = <f64>(b.v1.x - b.v0.x);
            this.drawText(renderer, hint, w - pad - tw, h - pad - 12.0);
        }
    }

    draw(renderer: Renderer): void {
        if (!this.ready) { return; }
        let canvas = this.canvas;
        let hdr = this.hdr;
        let scenePipeline = this.scenePipeline;
        let postPipeline = this.postPipeline;
        let postGroup = this.postGroup;
        if (canvas == null || hdr == null || scenePipeline == null || postPipeline == null || postGroup == null) {
            return;
        }

        // Pass 1 — scene into the HDR target
        let att1 = new GPUColorAttachment();
        att1.view = hdr.view();
        att1.loadOp = LoadOp.clear;
        att1.storeOp = StoreOp.store;
        att1.clearA = 14.0;
        let pd1 = new GPUPassDesc();
        pd1.color = [att1];
        let pass1 = canvas.beginRenderPass(pd1);
        pass1.setPipeline(scenePipeline);
        pass1.draw(3);
        pass1.finish();

        // Pass 2 — post into the canvas
        let att2 = new GPUColorAttachment();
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

        // Composite to the artboard
        let sx = <f32>(this.width / <f64>canvas.width);
        let sy = <f32>(this.height / <f64>canvas.height);
        renderer.save();
        renderer.transform(Mat2D.withScale(sx, sy));
        renderer.drawImage(canvas.image, this.blitSampler, BlendMode.srcOver, 1);
        renderer.restore();

        this.drawHud(renderer);
    }
}
