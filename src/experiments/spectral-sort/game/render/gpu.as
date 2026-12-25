// Small helpers over the GPU API, and the packed models.
import { Context } from "rive/host";
import { Buffer } from "rive/buffer";
import {
    GPUBindGroupLayout, GPUBlendState, GPUBuffer, GPUColorTargetDesc, GPUDepthStencilDesc, GPUPipeline, GPUPipelineDesc,
    GPURenderPass, GPUShaderModule, GPUTexture, GPUTextureDesc, GPUVertexAttribute, GPUVertexBufferLayout,
} from "rive/gpu";
import {
    BlendFactor, BufferUsage, CompareFunction, IndexFormat, TextureFormat, TextureType, VertexFormat, VertexStepMode,
} from "rive/gpu_enums";

export const VERTEX: i32 = 28;
export const INSTANCE: i32 = 96;
export const SPARK: i32 = 48;
export const DEPTH: TextureFormat = TextureFormat.depth32float;

export function target(w: u32, h: u32, format: TextureFormat, levels: u32 = 1, layers: u32 = 1): GPUTexture {
    let d = new GPUTextureDesc();
    d.numMipmaps = levels;
    if (layers > 1) { d.depthOrArrayLayers = layers; d.textureType = TextureType.array2D; }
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
        new GPUVertexAttribute(VertexFormat.unorm16x2, 3, 20),
        new GPUVertexAttribute(VertexFormat.unorm8x4, 4, 24),
    ];
    return [v, floats(<u32>INSTANCE, 5, 6)];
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

/** The packed models. Each one has its own buffers, because the runtime checks all indices of a buffer against one draw. */
export class MeshPack {
    private vb: Array<GPUBuffer> = [];
    private ib: Array<GPUBuffer> = [];
    private size: Array<u32> = [];

    constructor(ctx: Context) {
        let b = ctx.blob("meshes")!.toArrayBuffer();
        let n = <i32>Buffer.readu32(b, 0), vn = <i32>Buffer.readu32(b, 4), verts = 12 + n * 12, index = verts + vn * VERTEX;
        for (let i = 0; i < n; i++) {
            let row = 12 + i * 12, first = <i32>Buffer.readu32(b, row), size = <i32>Buffer.readu32(b, row + 4), base = <i32>Buffer.readu32(b, row + 8);
            let end = i + 1 < n ? <i32>Buffer.readu32(b, row + 20) : vn;
            this.size.push(<u32>size);
            this.vb.push(new GPUBuffer(BufferUsage.vertex, <u32>((end - base) * VERTEX), b.slice(verts + base * VERTEX, verts + end * VERTEX), true));
            let bytes = new ArrayBuffer((size * 2 + 3) & ~3);
            for (let k = 0; k < size; k++) { Buffer.writeu16(bytes, <f64>(k * 2), Buffer.readu16(b, index + (first + k) * 2)); }
            this.ib.push(new GPUBuffer(BufferUsage.index, <u32>bytes.byteLength, bytes, true));
        }
    }

    draw(p: GPURenderPass, mesh: i32, count: i32): void {
        p.setVertexBuffer(0, this.vb[mesh]);
        p.setIndexBuffer(this.ib[mesh], IndexFormat.uint16);
        p.drawIndexed(this.size[mesh], <u32>count);
    }
}
