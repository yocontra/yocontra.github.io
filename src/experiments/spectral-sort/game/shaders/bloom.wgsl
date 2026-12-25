// Shrinks the picture to a quarter with a wide soft filter. The first step keeps only bright light.
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var smp: sampler;
struct V { @builtin(position) p: vec4<f32>, @location(0) uv: vec2<f32> }
@vertex fn vs_main(@builtin(vertex_index) i: u32) -> V {
  let q = vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u));
  var o: V; o.p = vec4<f32>(q * 2.0 - 1.0, 0.0, 1.0); o.uv = vec2<f32>(q.x, 1.0 - q.y); return o;
}
fn tap(uv: vec2<f32>) -> vec3<f32> { return min(textureSampleLevel(src, smp, uv, 0.0).rgb, vec3<f32>(8.0)); }
fn wide(uv: vec2<f32>) -> vec3<f32> {
  let e = 1.0 / vec2<f32>(textureDimensions(src));
  var c = tap(uv) * 0.16;
  c += (tap(uv + e * vec2<f32>(-1.5, -1.5)) + tap(uv + e * vec2<f32>(1.5, -1.5)) + tap(uv + e * vec2<f32>(-1.5, 1.5)) + tap(uv + e * vec2<f32>(1.5, 1.5))) * 0.12;
  c += (tap(uv + e * vec2<f32>(-3.4, 0.0)) + tap(uv + e * vec2<f32>(3.4, 0.0)) + tap(uv + e * vec2<f32>(0.0, -3.4)) + tap(uv + e * vec2<f32>(0.0, 3.4))) * 0.09;
  return c;
}
@fragment fn fs_bright(i: V) -> @location(0) vec4<f32> {
  let c = wide(i.uv);
  let l = max(c.r, max(c.g, c.b));
  return vec4<f32>(c * smoothstep(0.75, 1.8, l), 1.0);
}
@fragment fn fs_down(i: V) -> @location(0) vec4<f32> { return vec4<f32>(wide(i.uv), 1.0); }
