// Final picture: smooth edges, bloom, film curve and grading.
struct Look { grade: vec4<f32>, fx: vec4<f32> }  // grade: tint, exposure. fx: danger, flash, fade, saturation
@group(0) @binding(0) var hdr: texture_2d<f32>;
@group(0) @binding(1) var near: texture_2d<f32>;
@group(0) @binding(2) var far: texture_2d<f32>;
@group(0) @binding(3) var smp: sampler;
@group(0) @binding(4) var<uniform> k: Look;
struct V { @builtin(position) p: vec4<f32>, @location(0) uv: vec2<f32> }
@vertex fn vs_main(@builtin(vertex_index) i: u32) -> V {
  let q = vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u));
  var o: V; o.p = vec4<f32>(q * 2.0 - 1.0, 0.0, 1.0); o.uv = vec2<f32>(q.x, 1.0 - q.y); return o;
}
fn film(c: vec3<f32>) -> vec3<f32> { return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), vec3<f32>(0.0), vec3<f32>(1.0)); }
fn pic(uv: vec2<f32>) -> vec3<f32> { return film(textureSampleLevel(hdr, smp, uv, 0.0).rgb * k.grade.w); }
fn luma(c: vec3<f32>) -> f32 { return sqrt(dot(c, vec3<f32>(0.299, 0.587, 0.114))); }
fn tent(t: texture_2d<f32>, uv: vec2<f32>) -> vec3<f32> {
  let e = 1.0 / vec2<f32>(textureDimensions(t));
  var c = textureSampleLevel(t, smp, uv + e * vec2<f32>(-0.75, -0.75), 0.0).rgb + textureSampleLevel(t, smp, uv + e * vec2<f32>(0.75, -0.75), 0.0).rgb;
  c += textureSampleLevel(t, smp, uv + e * vec2<f32>(-0.75, 0.75), 0.0).rgb + textureSampleLevel(t, smp, uv + e * vec2<f32>(0.75, 0.75), 0.0).rgb;
  return c * 0.25;
}
@fragment fn fs_main(i: V) -> @location(0) vec4<f32> {
  let e = 1.0 / vec2<f32>(textureDimensions(hdr));
  let m = pic(i.uv);
  let a = luma(pic(i.uv + e * vec2<f32>(-0.75, -0.75))); let b = luma(pic(i.uv + e * vec2<f32>(0.75, -0.75)));
  let c = luma(pic(i.uv + e * vec2<f32>(-0.75, 0.75))); let d = luma(pic(i.uv + e * vec2<f32>(0.75, 0.75)));
  let mid = luma(m);
  let lo = min(mid, min(min(a, b), min(c, d))); let hi = max(mid, max(max(a, b), max(c, d)));
  var o = m;
  if (hi - lo > max(0.045, hi * 0.11)) {
    var dir = vec2<f32>((c + d) - (a + b), (a + c) - (b + d));
    let cut = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((a + b + c + d) * 0.03, 0.008));
    dir = clamp(dir * cut, vec2<f32>(-6.0), vec2<f32>(6.0)) * e;
    let p = 0.5 * (pic(i.uv - dir * 0.1667) + pic(i.uv + dir * 0.1667));
    let q = p * 0.5 + 0.25 * (pic(i.uv - dir * 0.5) + pic(i.uv + dir * 0.5));
    let lq = luma(q);
    o = select(q, p, lq < lo || lq > hi);
  }
  let bloom = tent(near, i.uv) * 0.32 + tent(far, i.uv) * 0.42;
  o = 1.0 - (1.0 - o) * (1.0 - film(bloom * 0.85));
  let r = i.uv - 0.5;
  let edge = dot(r, r);
  o *= 1.0 - edge * 0.75;
  o = mix(vec3<f32>(dot(o, vec3<f32>(0.3, 0.59, 0.11))), o, k.fx.w) * k.grade.rgb;
  o += vec3<f32>(0.55, 0.02, 0.03) * k.fx.x * smoothstep(0.08, 0.5, edge) + vec3<f32>(k.fx.y);
  o = pow(clamp(o, vec3<f32>(0.0), vec3<f32>(1.0)), vec3<f32>(0.4545));
  let grain = fract(sin(dot(i.p.xy, vec2<f32>(12.9898, 78.233))) * 43758.5453) - 0.5;
  return vec4<f32>(o * (1.0 - k.fx.z) + grain * 0.012, 1.0);
}
