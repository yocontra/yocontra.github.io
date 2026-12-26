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
  right: vec4<f32>,      // camera axes for sparks, w: heading of the camera
  up: vec4<f32>,
  lampPos: array<vec4<f32>, 6>,    // w: 1 / radius squared
  lampColor: array<vec4<f32>, 6>,
}
@group(0) @binding(0) var<uniform> f: Frame;
@group(1) @binding(0) var shadowTex: texture_depth_2d;
@group(1) @binding(1) var shadowCmp: sampler_comparison;
@group(2) @binding(0) var floorColor: texture_2d<f32>;
@group(2) @binding(1) var floorSurface: texture_2d<f32>;  // normal x and y, then roughness

@group(1) @binding(2) var surfaces: texture_2d_array<f32>;  // tone around one half, then the normal
@group(1) @binding(3) var wrapped: sampler;

struct Vertex {
  @location(0) pos: vec3<f32>,
  @location(1) nrm: vec4<f32>,    // w: material kind / 127
  @location(2) color: vec4<f32>,  // square root of the color, w: occlusion
  @location(3) uv: vec2<f32>,     // 0 to 16 tiles
  @location(4) rig: vec4<f32>,    // layer, bone, weight, height of the eyes or of a pivot / 2
  @location(5) place: vec4<f32>,  // position and heading
  @location(6) tint: vec4<f32>,   // color, w: 1 for ghosts
  @location(7) shape: vec4<f32>,  // width, height, lean, phase of the steps
  @location(8) extra: vec4<f32>,  // glow, flash, walk, blink
  @location(9) head: vec4<f32>,   // turn, nod, tilt, roll of the body
  @location(10) limbs: vec4<f32>, // arms, then the lag of the hat and the hem
}
struct Lit {
  @builtin(position) clip: vec4<f32>,
  @location(0) world: vec3<f32>,
  @location(1) nrm: vec3<f32>,
  @location(2) color: vec4<f32>,
  @location(3) tint: vec4<f32>,
  @location(4) extra: vec2<f32>,
  @location(5) uv: vec2<f32>,
  @location(6) @interpolate(flat) kind: vec2<f32>,  // material kind, layer
}
struct Point { p: vec3<f32>, n: vec3<f32> }

fn spinX(v: vec3<f32>, a: f32) -> vec3<f32> { let c = cos(a); let s = sin(a); return vec3<f32>(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
fn spinY(v: vec3<f32>, a: f32) -> vec3<f32> { let c = cos(a); let s = sin(a); return vec3<f32>(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }
fn spinZ(v: vec3<f32>, a: f32) -> vec3<f32> { let c = cos(a); let s = sin(a); return vec3<f32>(v.x * c - v.y * s, v.x * s + v.y * c, v.z); }

// BONES. Every ghost has the same skeleton: neck at 0.60, shoulders at 0.25 and 0.60, hat from 0.95. The front is +z.
const NECK = vec3<f32>(0.0, 0.60, 0.0);
fn posed(v: Vertex) -> Point {
  var o = Point(v.pos, v.nrm.xyz);
  let bone = i32(v.rig.y * 255.0 + 0.5);
  let w = v.rig.z;
  let t = f.eye.w;
  if (v.tint.w < 0.5) {
    // Furniture: 4 is a plant or a flag in the air, 5 is a pendulum below its pivot.
    let phase = v.place.x * 1.7 + v.place.z;
    if (bone == 4) { o.p.x += sin(t * 1.3 + phase + o.p.y * 1.5) * 0.045 * w; o.p.z += cos(t * 1.1 + phase) * 0.03 * w; }
    if (bone == 5) { o.p.x += (v.rig.w * 2.0 - o.p.y) * sin(t * 3.1 + phase) * 0.16 * w; }
    if (v.nrm.w * 127.0 > 2.5 && v.nrm.w * 127.0 < 3.5 && bone == 6) {
      o.p.x += sin(t * 11.0 + phase * 5.0 + o.p.y * 9.0) * 0.022 * w; o.p.y += sin(t * 17.0 + phase * 3.0) * 0.03 * w;
    }
    return o;
  }
  let s = sin(v.shape.w); let c = cos(v.shape.w);
  let walk = v.extra.z;
  let eye = v.rig.w * 2.0;
  let side = select(1.0, -1.0, bone == 2 || bone == 6);
  if (bone == 5) { o.p.y = eye + (o.p.y - eye) * (1.0 - 0.92 * v.extra.w); }
  if (bone == 4) {
    // The hat, the horns or the flame bend back when the ghost speeds up.
    let bend = (o.p.y - 0.93) * w;
    o.p.x -= v.limbs.z * bend * 1.5; o.p.z -= v.limbs.w * bend * 1.5;
    o.p.y -= (abs(v.limbs.z) + abs(v.limbs.w)) * bend * 0.35;
    if (v.nrm.w * 127.0 > 2.5) { o.p.x += sin(t * 13.0 + v.place.w + v.shape.w + o.p.y * 10.0) * 0.03 * w; o.p.y += sin(t * 19.0 + v.shape.w) * 0.02 * w; }
  }
  if (bone == 1 || bone == 4 || bone == 5) {
    let k = select(1.0, w, bone == 1);
    let e = v.head.xyz * k;
    o.p = spinY(spinZ(spinX(o.p - NECK, e.y), e.z), e.x) + NECK; o.n = spinY(spinZ(spinX(o.n, e.y), e.z), e.x);
  }
  if (bone == 2 || bone == 3) {
    let pivot = vec3<f32>(0.25 * side, 0.60, 0.02);
    let up = select(v.limbs.y, v.limbs.x, bone == 2) * w * side;
    let swing = s * side * walk * 0.55 * w;
    o.p = spinZ(spinX(o.p - pivot, swing), up) + pivot; o.n = spinZ(spinX(o.n, swing), up);
  }
  if (bone == 6 || bone == 7) {
    o.p.z += s * side * 0.12 * walk;
    o.p.y += max(0.0, c * side) * walk * (0.10 - 0.35 * (o.p.z - 0.27));
  } else {
    // The hem is pushed by the legs, trails behind and ripples.
    let hem = 1.0 - smoothstep(0.08, 0.60, v.pos.y);
    let round = atan2(v.pos.x, v.pos.z);
    o.p.x -= v.limbs.z * hem * 0.55; o.p.z -= v.limbs.w * hem * 0.55;
    o.p += vec3<f32>(v.nrm.x, 0.0, v.nrm.z) * sin(t * 3.0 + v.shape.w * 2.0 + round * 3.0) * 0.014 * hem;
    o.p.z += s * sign(v.pos.x) * 0.045 * walk * hem * smoothstep(-0.1, 0.3, v.pos.z);
    o.p.y += max(0.0, c * sign(v.pos.x)) * 0.035 * walk * hem;
  }
  o.p = spinZ(o.p, v.head.w); o.n = spinZ(o.n, v.head.w);
  return o;
}

fn turn(p: vec3<f32>, lean: f32, yaw: f32) -> vec3<f32> {
  let cl = cos(lean); let sl = sin(lean);
  return spinY(vec3<f32>(p.x, p.y * cl + p.z * sl, p.z * cl - p.y * sl), yaw);
}
fn placed(v: Vertex) -> Point {
  var o = posed(v);
  let yaw = v.place.w - f.right.w;
  o.p = turn(spinY(o.p * v.shape.xyx, yaw), v.shape.z, f.right.w) + v.place.xyz;
  o.n = turn(spinY(o.n / v.shape.xyx, yaw), v.shape.z, f.right.w);
  return o;
}
@vertex fn vs_main(v: Vertex) -> Lit {
  var o: Lit;
  let q = placed(v);
  o.world = q.p;
  o.clip = f.viewProj * vec4<f32>(q.p, 1.0);
  o.nrm = q.n;
  o.color = vec4<f32>(v.color.rgb * v.color.rgb, v.color.a);
  o.tint = v.tint; o.extra = v.extra.xy;
  o.kind = vec2<f32>(v.nrm.w * 127.0, v.rig.x * 255.0);
  o.uv = select(v.uv * 16.0, vec2<f32>(q.p.x + q.p.y * 0.6, q.p.z + q.p.y * 0.3) * 1.5, o.kind.x > 4.5);
  return o;
}
@vertex fn vs_depth(v: Vertex) -> @builtin(position) vec4<f32> {
  return f.lightProj * vec4<f32>(placed(v).p, 1.0);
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
  let pool = 1.0 - edge * edge * 0.80;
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

// Strength of the relief and of the tone for each layer: linen, walnut, metal, stone, velvet, bark, plaster, leather.
const RELIEF = array<f32, 8>(1.5, 0.5, 0.5, 1.3, 1.2, 1.6, 0.7, 1.1);
const TONE = array<f32, 8>(0.85, 1.2, 1.1, 1.1, 1.0, 1.1, 0.8, 1.0);

@fragment fn fs_main(i: Lit) -> @location(0) vec4<f32> {
  let layer = i32(i.kind.y + 0.5);
  let tex = textureSample(surfaces, wrapped, i.uv, layer).rgb;
  // The directions of the texture on the surface come from how position and coordinates change between pixels.
  let px = dpdx(i.world); let py = dpdy(i.world); let ux = dpdx(i.uv); let uy = dpdy(i.uv);
  let n0 = normalize(i.nrm);
  let a = cross(py, n0); let b = cross(n0, px);
  let tu = a * ux.x + b * uy.x; let tv = a * ux.y + b * uy.y;
  let size = inverseSqrt(max(max(dot(tu, tu), dot(tv, tv)), 1e-12));
  let bump = (tex.yz * 2.0 - 1.0) * RELIEF[layer];
  let n = normalize(n0 + (tu * bump.x + tv * bump.y) * size);
  let tone = 1.0 + (tex.x * 2.0 - 1.0) * TONE[layer];
  let v = normalize(f.eye.xyz - i.world);
  let kind = i.kind.x;
  let cloth = 1.0 - step(0.5, kind);
  let matte = step(0.5, kind) * step(kind, 1.5);
  let metal = step(1.5, kind) * step(kind, 2.5);
  let glow = step(2.5, kind) * step(kind, 3.5);
  let polish = step(3.5, kind) * step(kind, 4.5);
  let carpet = step(5.5, kind);
  var s: Surface;
  s.base = mix(i.color.rgb, i.tint.rgb, cloth);
  s.n = n; s.ao = i.color.a;
  s.metal = metal * 0.9; s.soft = i.tint.w * 0.45;
  let wax = cloth * step(1.5, i.kind.y);   // wax and painted metal shine more than cloth
  s.gloss = (metal * 0.62 + polish * 0.75 + cloth * 0.12 + wax * 0.45 + matte * 0.08) * clamp(tone, 0.5, 1.35);
  if (kind > 4.5 && kind < 5.5) {
    // Stone blocks: red and green zigzag from joint to joint, blue is the tone.
    let joint = min(min(i.color.r, 1.0 - i.color.r), min(i.color.g, 1.0 - i.color.g));
    s.base = vec3<f32>(0.75, 0.80, 1.0) * i.color.b * mix(0.25, 1.0, smoothstep(0.02, 0.09, joint));
    s.gloss = 0.1;
  }
  if (carpet > 0.5) {
    // color.r runs across the runner, color.g zigzags along it, and color.b at half the speed.
    let q = i.color.rgb;
    let across = abs(q.x * 2.0 - 1.0);
    let w = (length(px) + length(py)) * 0.7 + 0.004;
    // Border: a cord, a dark band with a row of beads, and a thin line.
    let cord = smoothstep(0.93 - w, 0.93 + w, across);
    let band = smoothstep(0.76 - w, 0.76 + w, across) * (1.0 - cord);
    let bead = 1.0 - smoothstep(0.050 - w, 0.050 + w, length(vec2<f32>(across - 0.855, (abs(fract(q.y * 2.0) - 0.5)) * 0.35)));
    let line = 1.0 - smoothstep(0.012, 0.012 + 2.0 * w, abs(across - 0.76));
    // Field: a double lattice around medallions with petals. Every second medallion is a small star.
    let d = abs(across / 0.76 - q.y);
    let lattice = (1.0 - smoothstep(0.045, 0.045 + 2.5 * w, abs(d - 0.05))) * step(across, 0.76);
    let m = vec2<f32>(q.x * 2.0 - 1.0, (1.0 - q.y) * 0.69);
    let r = length(m); let turn8 = cos(atan2(m.y, m.x) * 8.0);
    let big = smoothstep(0.45, 0.55, q.z);
    let petal = mix(0.17, 0.25, big) + turn8 * mix(0.05, 0.045, big);
    let flower = 1.0 - smoothstep(petal - w, petal + w, r);
    let heart = 1.0 - smoothstep(0.075 - w, 0.075 + w, r);
    let ringed = 1.0 - smoothstep(0.012, 0.012 + 2.0 * w, abs(r - petal * 0.62));
    let gold = clamp(cord + band * bead + line + lattice * 0.42 + flower * (1.0 - heart) * mix(0.25, 0.85, ringed) + heart, 0.0, 1.0);
    let inside = step(across / 0.76, q.y);
    let field = f.runner.rgb * mix(0.62, 1.15, inside) * (1.0 - band * 0.62);
    s.base = mix(field, f.trim.rgb * 0.78, gold);
    s.gloss = gold * 0.5; s.metal = gold * 0.45;
  }
  s.base *= max(tone, 0.12);
  var c = light(s, i.world);
  let facing = clamp(dot(n, v), 0.0, 1.0);
  let rim = pow(1.0 - facing, 2.6) * i.tint.w;
  c += i.tint.rgb * (rim * 0.42 + 0.02 * i.tint.w * cloth) + i.tint.rgb * i.extra.x * (0.22 + rim);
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
  let tex = textureSample(floorColor, wrapped, uv).rgb;
  let k = textureSample(floorSurface, wrapped, uv).rgb;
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
