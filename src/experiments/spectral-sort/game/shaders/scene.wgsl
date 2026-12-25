// Everything in the room: ghosts, furniture, the runner, the floor and the sparks.
struct Frame {
  viewProj: mat4x4<f32>,
  lightProj: mat4x4<f32>,
  eye: vec4<f32>,        // w: time
  key: vec4<f32>,        // position of the main light, w: 1 / shadow size
  keyColor: vec4<f32>,
  sky: vec4<f32>,        // w: reach of the lit area
  ground: vec4<f32>,
  floorTint: vec4<f32>,  // w: texture scale
  runner: vec4<f32>,     // w: danger pulse
  trim: vec4<f32>,
  right: vec4<f32>,      // camera axes for sparks
  up: vec4<f32>,
  lampPos: array<vec4<f32>, 6>,    // w: 1 / radius squared
  lampColor: array<vec4<f32>, 6>,
}
@group(0) @binding(0) var<uniform> f: Frame;
@group(1) @binding(0) var shadowTex: texture_depth_2d;
@group(1) @binding(1) var shadowCmp: sampler_comparison;
@group(2) @binding(0) var floorColor: texture_2d<f32>;
@group(2) @binding(1) var floorSurface: texture_2d<f32>;  // normal x and y, then roughness
@group(2) @binding(2) var tiled: sampler;

struct Vertex {
  @location(0) pos: vec3<f32>,
  @location(1) nrm: vec4<f32>,    // w: material kind / 127
  @location(2) color: vec4<f32>,  // square root of the color, w: occlusion
  @location(3) place: vec4<f32>,  // position and heading
  @location(4) tint: vec4<f32>,   // color, w: 1 for soft cloth that sways
  @location(5) shape: vec4<f32>,  // width, height, lean, phase
  @location(6) extra: vec4<f32>,  // glow, flash, wear, spare
}
struct Lit {
  @builtin(position) clip: vec4<f32>,
  @location(0) world: vec3<f32>,
  @location(1) nrm: vec3<f32>,
  @location(2) color: vec4<f32>,
  @location(3) tint: vec4<f32>,
  @location(4) extra: vec4<f32>,
  @location(5) @interpolate(flat) kind: f32,
}

fn turn(p: vec3<f32>, lean: f32, yaw: f32) -> vec3<f32> {
  let cl = cos(lean); let sl = sin(lean);
  let q = vec3<f32>(p.x, p.y * cl + p.z * sl, p.z * cl - p.y * sl);
  let cy = cos(yaw); let sy = sin(yaw);
  return vec3<f32>(q.x * cy + q.z * sy, q.y, q.z * cy - q.x * sy);
}
fn placed(v: Vertex) -> vec3<f32> {
  let t = f.eye.w * 2.7 + v.shape.w;
  let hem = clamp(1.0 - v.pos.y, 0.0, 1.0) * v.tint.w;
  var p = v.pos * vec3<f32>(v.shape.x, v.shape.y, v.shape.x);
  p.x += sin(t + v.pos.y * 4.0) * 0.065 * hem;
  p.z += cos(t * 0.8 + v.pos.y * 3.0) * 0.05 * hem;
  return turn(p, v.shape.z, v.place.w) + v.place.xyz;
}
@vertex fn vs_main(v: Vertex) -> Lit {
  var o: Lit;
  o.world = placed(v);
  o.clip = f.viewProj * vec4<f32>(o.world, 1.0);
  o.nrm = turn(v.nrm.xyz, v.shape.z, v.place.w);
  o.color = vec4<f32>(v.color.rgb * v.color.rgb, v.color.a);
  o.tint = v.tint; o.extra = v.extra;
  o.kind = v.nrm.w * 127.0;
  return o;
}
@vertex fn vs_depth(v: Vertex) -> @builtin(position) vec4<f32> {
  return f.lightProj * vec4<f32>(placed(v), 1.0);
}
@fragment fn fs_depth() {}

fn shadow(w: vec3<f32>, n: vec3<f32>) -> f32 {
  let c = f.lightProj * vec4<f32>(w + n * 0.045, 1.0);
  let s = c.xyz / c.w;
  let uv = vec2<f32>(s.x * 0.5 + 0.5, 0.5 - s.y * 0.5);
  let e = 1.4 * f.key.w;
  let z = s.z - 0.0012;
  var a = textureSampleCompareLevel(shadowTex, shadowCmp, uv, z) * 2.0;
  a += textureSampleCompareLevel(shadowTex, shadowCmp, uv + vec2<f32>(-e, -e * 0.4), z);
  a += textureSampleCompareLevel(shadowTex, shadowCmp, uv + vec2<f32>(e * 0.4, -e), z);
  a += textureSampleCompareLevel(shadowTex, shadowCmp, uv + vec2<f32>(e, e * 0.4), z);
  a += textureSampleCompareLevel(shadowTex, shadowCmp, uv + vec2<f32>(-e * 0.4, e), z);
  return a / 6.0;
}

struct Surface { base: vec3<f32>, n: vec3<f32>, ao: f32, gloss: f32, metal: f32, soft: f32 }

fn light(s: Surface, w: vec3<f32>) -> vec3<f32> {
  let v = normalize(f.eye.xyz - w);
  let toKey = f.key.xyz - w;
  let l = normalize(toKey);
  let sh = shadow(w, s.n);
  let nl = clamp((dot(s.n, l) + s.soft) / (1.0 + s.soft), 0.0, 1.0);
  let power = mix(5.0, 90.0, s.gloss);
  let edge = clamp(length(w.xz) * f.sky.w, 0.0, 1.0);
  let pool = 1.0 - edge * edge * 0.92;
  let key = f.keyColor.rgb * sh * pool;
  var diffuse = mix(f.ground.rgb, f.sky.rgb, s.n.y * 0.5 + 0.5) * s.ao * (0.35 + 0.65 * pool) + key * nl;
  var spec = key * pow(clamp(dot(s.n, normalize(l + v)), 0.0, 1.0), power) * (0.04 + s.gloss * 0.9);
  for (var i = 0; i < 6; i++) {
    let d = f.lampPos[i].xyz - w;
    let d2 = dot(d, d);
    let fall = max(0.0, 1.0 - d2 * f.lampPos[i].w);
    let c = f.lampColor[i].rgb * fall * fall / (0.35 + d2);
    let dir = d / sqrt(d2 + 0.0001);
    diffuse += c * clamp((dot(s.n, dir) + s.soft) / (1.0 + s.soft), 0.0, 1.0) * s.ao;
    spec += c * pow(clamp(dot(s.n, normalize(dir + v)), 0.0, 1.0), power) * s.gloss * 0.6;
  }
  // Metal reflects a simple room: dark floor, warm horizon, cool ceiling.
  let r = reflect(-v, s.n);
  let room = mix(f.ground.rgb, f.sky.rgb * 1.6, smoothstep(-0.3, 0.6, r.y)) + f.keyColor.rgb * 0.45 * smoothstep(0.35, 0.0, abs(r.y - 0.35)) * pool;
  let shine = mix(vec3<f32>(1.0), s.base, s.metal);
  return s.base * diffuse * (1.0 - s.metal * 0.6) + shine * (spec + room * s.ao * mix(s.gloss * 0.12, 1.1, s.metal));
}

@fragment fn fs_main(i: Lit) -> @location(0) vec4<f32> {
  let n = normalize(i.nrm);
  let v = normalize(f.eye.xyz - i.world);
  let cloth = 1.0 - step(0.5, i.kind);
  let matte = step(0.5, i.kind) * step(i.kind, 1.5);
  let metal = step(1.5, i.kind) * step(i.kind, 2.5);
  let glow = step(2.5, i.kind) * step(i.kind, 3.5);
  let polish = step(3.5, i.kind) * step(i.kind, 4.5);
  let carpet = step(5.5, i.kind);
  var s: Surface;
  s.base = mix(i.color.rgb, i.tint.rgb, cloth);
  s.n = n; s.ao = i.color.a;
  s.metal = metal * 0.9; s.soft = i.tint.w * 0.45;
  s.gloss = metal * 0.55 + polish * 0.75 + cloth * 0.22 + matte * 0.08;
  if (i.kind > 4.5 && i.kind < 5.5) {
    // Stone blocks: red and green zigzag from joint to joint, blue is the tone.
    let joint = min(min(i.color.r, 1.0 - i.color.r), min(i.color.g, 1.0 - i.color.g));
    s.base = vec3<f32>(0.75, 0.80, 1.0) * i.color.b * mix(0.22, 1.0, smoothstep(0.02, 0.14, joint));
    s.gloss = 0.1;
  }
  if (carpet > 0.5) {
    // color.r runs across the runner, color.g zigzags along it.
    let q = i.color.rg;
    let across = abs(q.x * 2.0 - 1.0);
    let diamond = abs(across * 1.25 - q.y) ;
    let band = smoothstep(0.80, 0.815, across) * (1.0 - smoothstep(0.90, 0.915, across));
    let motif = smoothstep(0.10, 0.07, diamond) * step(across, 0.76) + smoothstep(0.22, 0.19, length(vec2<f32>(across * 1.3, q.y)));
    let gold = clamp(band + motif * 0.55, 0.0, 1.0);
    s.base = mix(f.runner.rgb * (0.85 + 0.3 * q.y), f.trim.rgb, gold);
    s.gloss = gold * 0.45; s.metal = band * 0.5;
  }
  var c = light(s, i.world);
  let facing = clamp(dot(n, v), 0.0, 1.0);
  let rim = pow(1.0 - facing, 2.6) * i.tint.w;
  c += i.tint.rgb * (rim * 0.6 + 0.03 * i.tint.w * cloth) + i.tint.rgb * i.extra.x * (0.22 + rim);
  let flicker = 0.9 + 0.1 * sin(f.eye.w * 11.0 + i.world.x * 7.0 + i.world.z * 5.0);
  c = mix(c, i.color.rgb * i.color.rgb * 5.5 * flicker, glow);
  c += carpet * vec3<f32>(1.0, 0.08, 0.03) * f.runner.w * i.color.a;
  c = mix(c, vec3<f32>(3.0, 2.8, 2.5), i.extra.y);
  return vec4<f32>(c, 1.0);
}

struct FloorOut { @builtin(position) clip: vec4<f32>, @location(0) world: vec3<f32> }
@vertex fn vs_floor(@builtin(vertex_index) i: u32) -> FloorOut {
  let q = vec2<f32>(f32((0x32u >> i) & 1u), f32((0x2cu >> i) & 1u)) * 80.0 - 40.0;
  var o: FloorOut;
  o.world = vec3<f32>(q.x, 0.0, -q.y);
  o.clip = f.viewProj * vec4<f32>(o.world, 1.0);
  return o;
}
@fragment fn fs_floor(i: FloorOut) -> @location(0) vec4<f32> {
  let uv = i.world.xz * f.floorTint.w;
  // Four taps at the sharpest level: some hosts do not build smaller levels for images.
  let dx = dpdx(uv) * 0.25; let dy = dpdy(uv) * 0.25;
  let tex = (textureSampleLevel(floorColor, tiled, uv + dx + dy, 0.0).rgb + textureSampleLevel(floorColor, tiled, uv - dx + dy, 0.0).rgb
    + textureSampleLevel(floorColor, tiled, uv + dx - dy, 0.0).rgb + textureSampleLevel(floorColor, tiled, uv - dx - dy, 0.0).rgb) * 0.25;
  let k = textureSampleLevel(floorSurface, tiled, uv, 0.0).rgb;
  let b = (k.xy * 2.0 - 1.0) * 1.6;
  var s: Surface;
  s.base = pow(tex, vec3<f32>(2.2)) * f.floorTint.rgb;
  s.n = normalize(vec3<f32>(b.x, 1.0, -b.y));
  s.ao = 1.0; s.gloss = clamp(1.0 - k.z, 0.0, 1.0) * 0.45; s.metal = 0.0; s.soft = 0.0;
  return vec4<f32>(light(s, i.world), 1.0);
}

struct Spark {
  @builtin(position) clip: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) color: vec4<f32>,
  @location(2) @interpolate(flat) look: f32,
}
@vertex fn vs_spark(@builtin(vertex_index) i: u32, @location(0) place: vec4<f32>, @location(1) color: vec4<f32>, @location(2) look: vec4<f32>) -> Spark {
  // look: kind, spin, stretch, lies flat
  let corner = vec2<f32>(f32((0x32u >> i) & 1u), f32((0x2cu >> i) & 1u)) * 2.0 - 1.0;
  let c = cos(look.y); let s = sin(look.y);
  let k = corner * vec2<f32>(1.0, look.z);
  let q = vec2<f32>(k.x * c - k.y * s, k.x * s + k.y * c) * place.w;
  let r = mix(f.right.xyz, vec3<f32>(1.0, 0.0, 0.0), look.w);
  let u = mix(f.up.xyz, vec3<f32>(0.0, 0.0, 1.0), look.w);
  var o: Spark;
  o.clip = f.viewProj * vec4<f32>(place.xyz + r * q.x + u * q.y, 1.0);
  o.uv = corner; o.color = color; o.look = look.x;
  return o;
}
@fragment fn fs_spark(i: Spark) -> @location(0) vec4<f32> {
  let d = length(i.uv);
  let soft = pow(clamp(1.0 - d, 0.0, 1.0), 2.0);
  let ring = smoothstep(0.13, 0.0, abs(d - 0.82));
  let disc = smoothstep(1.0, 0.72, d);
  let star = clamp(0.055 / (abs(i.uv.x * i.uv.y) * 9.0 + 0.05) - 0.12, 0.0, 1.0) * clamp(1.0 - d, 0.0, 1.0);
  var a = soft;
  a = select(a, ring, i.look > 0.5);
  a = select(a, disc, i.look > 1.5);
  a = select(a, star, i.look > 2.5);
  // Alpha decides how much of the background stays: 0 adds light, 1 covers.
  return vec4<f32>(i.color.rgb * a, a * i.color.a);
}
