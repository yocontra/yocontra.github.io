// Textures with all their smaller levels. Decoded pictures have only the first level on some hosts, so the GPU makes the rest here.
import { Buffer } from "rive/buffer";
import {
    GPUBindGroup, GPUBindGroupLayout, GPUBindGroupSampler, GPUBindGroupTexture, GPUBindGroupUBO, GPUBuffer, GPUCanvas,
    GPUColorAttachment, GPUPassDesc, GPUPipeline, GPUSampler, GPUShaderModule, GPUTexture, GPUTextureView, GPUTextureViewDesc,
} from "rive/gpu";
import { BufferUsage, Filter, TextureFormat, TextureViewDimension, WrapMode } from "rive/gpu_enums";
import { PipelineSpec, pipeline, target } from "./gpu";

const FORMAT: TextureFormat = TextureFormat.rgba8unorm;

export class Textures {
    private canvas: GPUCanvas;
    private pipe: GPUPipeline;
    private layout: GPUBindGroupLayout;
    private linear: GPUSampler = new GPUSampler(Filter.linear, Filter.linear, Filter.nearest, WrapMode.clampToEdge, WrapMode.clampToEdge);
    private whole: GPUBuffer = part(1, 1, 0, 0);

    constructor(canvas: GPUCanvas, m: GPUShaderModule) {
        this.canvas = canvas;
        this.layout = GPUBindGroupLayout.fromShader(m, 0)!;
        let s = new PipelineSpec();
        s.groups = [this.layout];
        this.pipe = pipeline(m, FORMAT, s);
    }

    /** One picture with all levels. */
    flat(src: GPUTextureView, size: u32): GPUTexture {
        let n = levels(size), t = target(size, size, FORMAT, n);
        this.fill(t, src, this.whole, 0, n);
        return t;
    }

    array(size: u32, layers: u32): GPUTexture { return target(size, size, FORMAT, levels(size), layers); }

    /** Fills one layer from a tile of a sheet that has four tiles across and two down. */
    tile(t: GPUTexture, src: GPUTextureView, k: i32): void {
        this.fill(t, src, part(0.25, 0.5, <f64>(k % 4) * 0.25, <f64>(k / 4) * 0.5), <u32>k, t.numMipmaps);
    }

    private fill(t: GPUTexture, src: GPUTextureView, from: GPUBuffer, layer: u32, n: u32): void {
        for (let i: u32 = 0; i < n; i++) {
            let to = one(t, i, layer);
            let a = new GPUColorAttachment(); a.view = to;
            let d = new GPUPassDesc(); d.color = [a];
            let p = this.canvas.beginRenderPass(d);
            p.setPipeline(this.pipe);
            p.setBindGroup(0, new GPUBindGroup(this.layout, [new GPUBindGroupUBO(2, i == 0 ? from : this.whole)],
                [new GPUBindGroupTexture(0, src)], [new GPUBindGroupSampler(1, this.linear)]));
            p.draw(3); p.finish();
            src = to;
        }
    }
}

function levels(size: u32): u32 { let n: u32 = 1; while (size > 1) { size >>= 1; n++; } return n; }

/** One level of one layer. */
function one(t: GPUTexture, level: u32, layer: u32): GPUTextureView {
    let d = new GPUTextureViewDesc();
    d.dimension = TextureViewDimension.texture2D; d.baseMipLevel = level; d.mipCount = 1; d.baseLayer = layer; d.layerCount = 1;
    return t.view(d);
}

function part(w: f64, h: f64, x: f64, y: f64): GPUBuffer {
    let b = new ArrayBuffer(16);
    Buffer.writef32(b, 0, w); Buffer.writef32(b, 4, h); Buffer.writef32(b, 8, x); Buffer.writef32(b, 12, y);
    return new GPUBuffer(BufferUsage.uniform, 16, b, true);
}
