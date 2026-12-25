// Copies a part of a picture. It fills the layers and the smaller levels of textures.
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var smp: sampler;
@group(0) @binding(2) var<uniform> part: vec4<f32>;  // size and corner
struct V { @builtin(position) p: vec4<f32>, @location(0) uv: vec2<f32> }
@vertex fn vs_main(@builtin(vertex_index) i: u32) -> V {
  let q = vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u));
  var o: V; o.p = vec4<f32>(q * 2.0 - 1.0, 0.0, 1.0); o.uv = vec2<f32>(q.x, 1.0 - q.y); return o;
}
@fragment fn fs_main(i: V) -> @location(0) vec4<f32> { return textureSampleLevel(src, smp, i.uv * part.xy + part.zw, 0.0); }
