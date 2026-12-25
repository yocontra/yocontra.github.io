// Small helpers over the GPU API, and the packed models.
import { Context } from "rive/host";
import { Buffer } from "rive/buffer";
import {
    GPUBindGroupLayout, GPUBlendState, GPUBuffer, GPUColorTargetDesc, GPUDepthStencilDesc, GPUPipeline, GPUPipelineDesc,
    GPURenderPass, GPUShaderModule, GPUTexture, GPUTextureDesc, GPUVertexAttribute, GPUVertexBufferLayout,
} from "rive/gpu";
import {
    BlendFactor, BufferUsage, CompareFunction, IndexFormat, TextureFormat, VertexFormat, VertexStepMode,
} from "rive/gpu_enums";

export const VERTEX: i32 = 20;
export const INSTANCE: i32 = 64;
export const SPARK: i32 = 48;
export const DEPTH: TextureFormat = TextureFormat.depth32float;

export function target(w: u32, h: u32, format: TextureFormat): GPUTexture {
    let d = new GPUTextureDesc();
    d.width = w; d.height = h; d.format = format; d.renderTarget = true;
    return new GPUTexture(d);
}

export function meshLayouts(): Array<GPUVertexBufferLayout> {
    let v = new GPUVertexBufferLayout();
    v.stride = <u32>VERTEX;
    v.attributes = [
        new GPUVertexAttribute(VertexFormat.float3, 0, 0),
        new GPUVertexAttribute(VertexFormat.snorm8x4, 1, 12),
        new GPUVertexAttribute(VertexFormat.unorm8x4, 2, 16),
    ];
    return [v, floats(<u32>INSTANCE, 3, 4)];
}

/** One layout of float4 attributes that advances for each instance. */
export function floats(stride: u32, slot: u32, n: u32): GPUVertexBufferLayout {
    let l = new GPUVertexBufferLayout();
    l.stride = stride; l.stepMode = VertexStepMode.instance;
    for (let i: u32 = 0; i < n; i++) { l.attributes.push(new GPUVertexAttribute(VertexFormat.float4, slot + i, i * 16)); }
    return l;
}

export class PipelineSpec {
    vertex: string = "vs_main";
    fragment: string = "fs_main";
    buffers: Array<GPUVertexBufferLayout> = [];
    groups: Array<GPUBindGroupLayout?> = [];
    depth: bool = false;
    write: bool = true;
    additive: bool = false;
    bias: i32 = 0;
}

export function pipeline(m: GPUShaderModule, format: TextureFormat, s: PipelineSpec): GPUPipeline {
    let d = new GPUPipelineDesc();
    d.vertexModule = m; d.fragmentModule = m;
    d.vertexEntryPoint = s.vertex; d.fragmentEntryPoint = s.fragment;
    d.vertexBuffers = s.buffers; d.bindGroupLayouts = s.groups;
    if (format != DEPTH) {
        let c = new GPUColorTargetDesc();
        c.format = format;
        if (s.additive) {
            let b = new GPUBlendState();
            b.dstColor = BlendFactor.oneMinusSrcAlpha; b.dstAlpha = BlendFactor.one;
            c.blend = b;
        }
        d.colorTargets = [c];
    }
    if (s.depth) {
        let z = new GPUDepthStencilDesc();
        z.format = DEPTH; z.compare = CompareFunction.lessEqual; z.write = s.write;
        z.depthBias = s.bias; z.depthBiasSlopeScale = <f32>s.bias;
        d.depthStencil = z;
    }
    return new GPUPipeline(d);
}

/** All models share one vertex buffer and one index buffer. */
export class MeshPack {
    private vb: GPUBuffer;
    private ib: GPUBuffer;
    private first: Array<u32> = [];
    private size: Array<u32> = [];

    constructor(ctx: Context) {
        let b = ctx.blob("meshes")!.toArrayBuffer();
        let n = <i32>Buffer.readu32(b, 0), vn = <i32>Buffer.readu32(b, 4), ni = <i32>Buffer.readu32(b, 8);
        for (let i = 0; i < n; i++) {
            this.first.push(<u32>Buffer.readu32(b, 12 + i * 8));
            this.size.push(<u32>Buffer.readu32(b, 16 + i * 8));
        }
        let at = 12 + n * 8;
        this.vb = new GPUBuffer(BufferUsage.vertex, <u32>(vn * VERTEX), b.slice(at, at + vn * VERTEX), true);
        this.ib = new GPUBuffer(BufferUsage.index, <u32>(ni * 2), b.slice(at + vn * VERTEX, at + vn * VERTEX + ni * 2), true);
    }

    bind(p: GPURenderPass): void {
        p.setVertexBuffer(0, this.vb);
        p.setIndexBuffer(this.ib, IndexFormat.uint16);
    }

    draw(p: GPURenderPass, mesh: i32, count: i32): void {
        p.drawIndexed(this.size[mesh], <u32>count, this.first[mesh]);
    }
}
