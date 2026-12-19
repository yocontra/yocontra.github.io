// Spectral Sort — look-dev procedural 3D scene (raymarched, WGSL).
// One scene, four art directions selected by STYLE:
//   0 = Séance Table (macro product photography)
//   1 = Gothic Cinema (cinematic film still)
//   2 = Cabinet of Curiosities (museum specimen)
//   3 = Spirit Photograph (long-exposure ether)
// Pass 1 writes linear HDR radiance in rgb and ray distance in alpha.

const STYLE: i32 = __STYLE__;
const RES: vec2<f32> = vec2<f32>(1920.0, 1080.0);
const SS: f32 = 2.0;
const PI: f32 = 3.14159265;
const TAU: f32 = 6.28318530;
const TIME: f32 = 2.4;

const C_AMBER: vec3<f32> = vec3<f32>(1.00, 0.50, 0.10);
const C_TEAL: vec3<f32> = vec3<f32>(0.05, 0.90, 0.72);
const C_VIOLET: vec3<f32> = vec3<f32>(0.45, 0.25, 1.00);
const C_CRIMSON: vec3<f32> = vec3<f32>(1.00, 0.12, 0.22);
const C_BONE: vec3<f32> = vec3<f32>(1.00, 0.90, 0.62);

struct VOut {
    @builtin(position) pos: vec4<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VOut {
    var p = array<vec2<f32>, 3>(
        vec2<f32>(-1.0, -1.0),
        vec2<f32>(3.0, -1.0),
        vec2<f32>(-1.0, 3.0),
    );
    var o: VOut;
    o.pos = vec4<f32>(p[vi], 0.0, 1.0);
    return o;
}

// ---------------------------------------------------------------- noise

fn hash2(p: vec2<f32>) -> f32 {
    return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453);
}

fn vnoise(x: f32) -> f32 {
    let i = floor(x);
    let f = fract(x);
    let u = f * f * (3.0 - 2.0 * f);
    return mix(hash2(vec2<f32>(i, 13.0)), hash2(vec2<f32>(i + 1.0, 13.0)), u);
}

fn vnoise2(p: vec2<f32>) -> f32 {
    let i = floor(p);
    let f = fract(p);
    let u = f * f * (3.0 - 2.0 * f);
    let a = hash2(i);
    let b = hash2(i + vec2<f32>(1.0, 0.0));
    let c = hash2(i + vec2<f32>(0.0, 1.0));
    let d = hash2(i + vec2<f32>(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

fn fbm2(p: vec2<f32>) -> f32 {
    var v = 0.0;
    var a = 0.5;
    var q = p;
    for (var i = 0; i < 3; i = i + 1) {
        v = v + a * vnoise2(q);
        q = q * 2.07 + vec2<f32>(7.3, 3.1);
        a = a * 0.5;
    }
    return v;
}

// ---------------------------------------------------------------- sdf

fn sdCyl(p: vec3<f32>, r: f32, h: f32) -> f32 {
    let radial = length(p.xz) - r;
    let d = abs(p.y) - h;
    return min(max(radial, d), 0.0) + length(max(vec2<f32>(radial, d), vec2<f32>(0.0)));
}

fn sdTorusY(p: vec3<f32>, R: f32, r: f32) -> f32 {
    let q = vec2<f32>(length(p.xz) - R, p.y);
    return length(q) - r;
}

fn sdCapsule(p: vec3<f32>, a: vec3<f32>, b: vec3<f32>, r: f32) -> f32 {
    let pa = p - a;
    let ba = b - a;
    let h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - r;
}

fn sdEllipsoid(p: vec3<f32>, r: vec3<f32>) -> f32 {
    let k0 = length(p / r);
    let k1 = length(p / (r * r));
    return k0 * (k0 - 1.0) / max(k1, 0.0001);
}

fn normalizeSafe(v: vec3<f32>) -> vec3<f32> {
    return v / max(length(v), 0.00001);
}

// ---------------------------------------------------------------- layout

fn hue(i: i32) -> vec3<f32> {
    let k = ((i % 5) + 5) % 5;
    if (k == 0) { return C_AMBER; }
    if (k == 1) { return C_TEAL; }
    if (k == 2) { return C_VIOLET; }
    if (k == 3) { return C_CRIMSON; }
    return C_BONE;
}

fn orbCenter(i: i32) -> vec3<f32> {
    let a = f32(i) * TAU / 11.0 + 0.28;
    let bob = 0.035 * sin(f32(i) * 1.7 + TIME * 0.8);
    return vec3<f32>(1.45 * cos(a), 0.275 + bob, 1.45 * sin(a));
}

fn emitterPos(j: i32) -> vec3<f32> {
    let a = f32(j) * TAU / 5.0 + 0.55;
    return vec3<f32>(1.80 * cos(a), 0.0, 1.80 * sin(a));
}

fn candlePos(i: i32) -> vec3<f32> {
    if (i == 0) { return vec3<f32>(-2.05, 0.0, 0.30); }
    if (i == 1) { return vec3<f32>(2.05, 0.0, -0.35); }
    return vec3<f32>(1.42, 0.0, 1.55);
}

fn candleH(i: i32) -> f32 {
    if (i == 0) { return 0.58; }
    if (i == 1) { return 0.44; }
    return 0.72;
}

fn bgLightPos(i: i32) -> vec3<f32> {
    let a = f32(i) * 0.83 + 0.4;
    let x = 2.35 * cos(a * 1.7 + 0.5);
    let z = -0.95 - 1.35 * abs(sin(a * 0.9));
    let y = 0.50 + 1.45 * fract(sin(f32(i) * 12.9898) * 43758.5453);
    return vec3<f32>(x, y, z);
}

fn ghostColor() -> vec3<f32> {
    if (STYLE == 0) { return vec3<f32>(0.22, 0.92, 0.78); }
    if (STYLE == 1) { return vec3<f32>(0.38, 0.82, 1.00); }
    if (STYLE == 2) { return vec3<f32>(0.30, 0.86, 0.64); }
    return vec3<f32>(0.48, 0.52, 1.00);
}

fn ghostBob() -> f32 {
    return 0.025 * sin(TIME * 1.6);
}

fn sdGhost(p: vec3<f32>) -> f32 {
    let b = ghostBob();
    let head = length(p - vec3<f32>(0.0, 0.70 + b, 0.0)) - 0.140;
    let body = sdCapsule(p, vec3<f32>(0.0, 0.40 + b, 0.0), vec3<f32>(0.0, 0.58 + b, 0.0), 0.128);
    let tail1 = sdCapsule(p, vec3<f32>(0.0, 0.40 + b, 0.0), vec3<f32>(0.085, 0.235 + b, 0.02), 0.052);
    let tail2 = sdCapsule(p, vec3<f32>(0.0, 0.40 + b, 0.0), vec3<f32>(-0.075, 0.26 + b, 0.01), 0.044);
    let tail3 = sdCapsule(p, vec3<f32>(0.0, 0.40 + b, 0.0), vec3<f32>(0.0, 0.22 + b, 0.0), 0.040);
    let arm_l = sdCapsule(p, vec3<f32>(-0.11, 0.57 + b, 0.02), vec3<f32>(-0.185, 0.63 + b, 0.04), 0.032);
    let arm_r = sdCapsule(p, vec3<f32>(0.11, 0.57 + b, 0.02), vec3<f32>(0.185, 0.63 + b, 0.04), 0.032);
    return min(min(head, body), min(min(min(tail1, tail2), tail3), min(arm_l, arm_r)));
}

// Returns vec2(distance, material). Materials:
// 0 table, 1 brass, 2 glass, 3 ghost, 4 rail, 5 orb, 6 pedestal, 7 gem,
// 8 wax, 9 flame, 10 backdrop, 11 background lights
fn mapScene(p: vec3<f32>, withGlass: bool) -> vec2<f32> {
    var d = p.y;
    var m = 0.0;

    let plinth = sdCyl(p - vec3<f32>(0.0, 0.065, 0.0), 0.52, 0.065);
    if (plinth < d) { d = plinth; m = 1.0; }
    let rim = sdTorusY(p - vec3<f32>(0.0, 0.135, 0.0), 0.50, 0.030);
    if (rim < d) { d = rim; m = 1.0; }
    let ring1 = sdTorusY(p - vec3<f32>(0.0, 0.025, 0.0), 0.78, 0.024);
    if (ring1 < d) { d = ring1; m = 1.0; }
    let ring2 = sdTorusY(p - vec3<f32>(0.0, 0.025, 0.0), 0.66, 0.016);
    if (ring2 < d) { d = ring2; m = 1.0; }
    let knob = length(p - vec3<f32>(0.0, 1.245, 0.0)) - 0.055;
    if (knob < d) { d = knob; m = 1.0; }

    let rail = sdTorusY(p - vec3<f32>(0.0, 0.20, 0.0), 1.45, 0.040);
    if (rail < d) { d = rail; m = 4.0; }

    for (var k = 0; k < 4; k = k + 1) {
        let a = f32(k) * TAU / 4.0 + 0.785398;
        let px = 1.45 * cos(a);
        let pz = 1.45 * sin(a);
        let post = sdCyl(p - vec3<f32>(px, 0.095, pz), 0.026, 0.095);
        if (post < d) { d = post; m = 1.0; }
    }

    for (var i = 0; i < 11; i = i + 1) {
        let c = orbCenter(i);
        let s = length(p - c) - 0.072;
        if (s < d) { d = s; m = 5.0; }
        // Brass cradle under each orb
        let cradle = sdTorusY(p - vec3<f32>(c.x, 0.205, c.z), 0.062, 0.014);
        if (cradle < d) { d = cradle; m = 1.0; }
    }

    for (var j = 0; j < 5; j = j + 1) {
        let ep = emitterPos(j);
        let ped = sdCyl(p - vec3<f32>(ep.x, 0.075, ep.z), 0.145, 0.075);
        if (ped < d) { d = ped; m = 6.0; }
        let collar = sdTorusY(p - vec3<f32>(ep.x, 0.162, ep.z), 0.108, 0.020);
        if (collar < d) { d = collar; m = 6.0; }
        let gem = length(p - vec3<f32>(ep.x, 0.235, ep.z)) - 0.075;
        if (gem < d) { d = gem; m = 7.0; }
    }

    for (var c = 0; c < 3; c = c + 1) {
        let cp = candlePos(c);
        let ch = candleH(c);
        let wax = sdCyl(p - vec3<f32>(cp.x, ch * 0.5, cp.z), 0.070, ch * 0.5);
        if (wax < d) { d = wax; m = 8.0; }
        let flame = sdEllipsoid(p - vec3<f32>(cp.x, ch + 0.085, cp.z), vec3<f32>(0.036, 0.072, 0.036));
        if (flame < d) { d = flame; m = 9.0; }
        let dish = sdCyl(p - vec3<f32>(cp.x, 0.016, cp.z), 0.11, 0.016);
        if (dish < d) { d = dish; m = 1.0; }
    }

    let ghost = sdGhost(p);
    if (ghost < d) { d = ghost; m = 3.0; }

    for (var b = 0; b < 9; b = b + 1) {
        let bp = bgLightPos(b);
        let s = length(p - bp) - 0.060;
        if (s < d) { d = s; m = 11.0; }
    }

    let wall = p.z + 3.6;
    if (wall < d) { d = wall; m = 10.0; }

    if (withGlass) {
        let cyl = sdCyl(p - vec3<f32>(0.0, 0.45, 0.0), 0.45, 0.32);
        let dome = length(p - vec3<f32>(0.0, 0.77, 0.0)) - 0.45;
        let glass = min(cyl, dome);
        if (glass < d) { d = glass; m = 2.0; }
    }

    return vec2<f32>(d, m);
}

fn calcNormal(p: vec3<f32>, withGlass: bool) -> vec3<f32> {
    let e = vec2<f32>(0.0012, -0.0012);
    let a = mapScene(p + vec3<f32>(e.x, e.y, e.y), withGlass).x;
    let b = mapScene(p + vec3<f32>(e.y, e.x, e.y), withGlass).x;
    let c = mapScene(p + vec3<f32>(e.y, e.y, e.x), withGlass).x;
    let d = mapScene(p + vec3<f32>(e.y, e.y, e.y), withGlass).x;
    return normalizeSafe(vec3<f32>(a - d, b - d, c - d) + vec3<f32>(1e-6, 0.0, 0.0));
}

fn march(ro: vec3<f32>, rd: vec3<f32>, withGlass: bool, tmax: f32, steps: i32) -> vec2<f32> {
    var t = 0.0;
    var m = -1.0;
    for (var i = 0; i < 96; i = i + 1) {
        if (i >= steps) { break; }
        let p = ro + rd * t;
        let h = mapScene(p, withGlass);
        if (h.x < 0.0011) {
            m = h.y;
            break;
        }
        t = t + h.x * 0.88;
        if (t > tmax) { break; }
    }
    if (m < 0.0) { return vec2<f32>(tmax, -1.0); }
    return vec2<f32>(t, m);
}

fn softShadow(p: vec3<f32>, l: vec3<f32>) -> f32 {
    var res = 1.0;
    var t = 0.04;
    for (var i = 0; i < 18; i = i + 1) {
        let h = mapScene(p + l * t, false).x;
        res = min(res, 9.0 * h / t);
        t = t + clamp(h, 0.03, 0.28);
        if (res < 0.015 || t > 2.6) { break; }
    }
    return clamp(res, 0.0, 1.0);
}

fn calcAO(p: vec3<f32>, n: vec3<f32>) -> f32 {
    var occ = 0.0;
    var sca = 1.0;
    for (var i = 0; i < 5; i = i + 1) {
        let h = 0.015 + 0.065 * f32(i);
        let d = mapScene(p + n * h, false).x;
        occ = occ + max(h - d, 0.0) * sca;
        sca = sca * 0.72;
    }
    return clamp(1.0 - 2.4 * occ, 0.0, 1.0);
}

// ---------------------------------------------------------------- lighting

fn keyDir() -> vec3<f32> {
    if (STYLE == 1) { return normalizeSafe(vec3<f32>(0.55, 0.75, -0.35)); }
    return normalizeSafe(vec3<f32>(-0.42, 0.95, 0.55));
}

fn keyCol() -> vec3<f32> {
    if (STYLE == 0) { return vec3<f32>(1.00, 0.86, 0.70) * 1.05; }
    if (STYLE == 1) { return vec3<f32>(0.46, 0.66, 1.00) * 1.05; }
    if (STYLE == 2) { return vec3<f32>(0.86, 0.93, 1.00) * 1.05; }
    return vec3<f32>(0.86, 0.80, 0.70) * 0.62;
}

fn ambientCol() -> vec3<f32> {
    if (STYLE == 0) { return vec3<f32>(0.028, 0.023, 0.020); }
    if (STYLE == 1) { return vec3<f32>(0.013, 0.019, 0.032); }
    if (STYLE == 2) { return vec3<f32>(0.026, 0.028, 0.032); }
    return vec3<f32>(0.018, 0.016, 0.014);
}

fn envColor(d: vec3<f32>) -> vec3<f32> {
    var c = vec3<f32>(0.012, 0.010, 0.009);
    if (STYLE == 0) {
        let soft = pow(max(dot(d, normalizeSafe(vec3<f32>(-0.35, 0.85, 0.45))), 0.0), 7.0);
        let rim = pow(max(dot(d, normalizeSafe(vec3<f32>(0.55, 0.35, -0.70))), 0.0), 5.0);
        c = c + vec3<f32>(1.00, 0.82, 0.58) * soft * 1.6;
        c = c + vec3<f32>(0.30, 0.55, 0.62) * rim * 0.6;
        c = c + vec3<f32>(0.06, 0.048, 0.040) * smoothstep(0.05, 0.95, d.y);
    } else if (STYLE == 1) {
        let moon = pow(max(dot(d, normalizeSafe(vec3<f32>(0.45, 0.65, -0.60))), 0.0), 9.0);
        let fill = pow(max(dot(d, normalizeSafe(vec3<f32>(-0.60, 0.30, 0.70))), 0.0), 4.0);
        c = c + vec3<f32>(0.42, 0.60, 0.95) * moon * 1.8;
        c = c + vec3<f32>(0.55, 0.34, 0.18) * fill * 0.45;
    } else if (STYLE == 2) {
        c = c + vec3<f32>(0.70, 0.80, 0.90) * smoothstep(0.15, 0.95, d.y) * 1.15;
        let side = pow(max(dot(d, normalizeSafe(vec3<f32>(0.60, 0.30, 0.50))), 0.0), 5.0);
        c = c + vec3<f32>(0.44, 0.40, 0.34) * side * 0.5;
    } else {
        c = c + vec3<f32>(0.68, 0.62, 0.52) * smoothstep(0.10, 0.90, d.y) * 0.7;
    }
    return c;
}

fn ggx(n: vec3<f32>, v: vec3<f32>, l: vec3<f32>, f0: vec3<f32>, rough: f32) -> vec3<f32> {
    let ndl = max(dot(n, l), 0.0);
    if (ndl <= 0.0) { return vec3<f32>(0.0); }
    let h = normalizeSafe(v + l);
    let ndh = max(dot(n, h), 0.0);
    let ndv = max(dot(n, v), 0.001);
    let vdh = max(dot(v, h), 0.0);
    let a = max(rough * rough, 0.003);
    let a2 = a * a;
    let denom = ndh * ndh * (a2 - 1.0) + 1.0;
    let D = a2 / (PI * denom * denom);
    let k = a * 0.5;
    let G = (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
    let F = f0 + (vec3<f32>(1.0) - f0) * pow(1.0 - vdh, 5.0);
    return F * (D * G / (4.0 * ndv * ndl + 0.0001)) * ndl;
}

struct Mat {
    alb: vec3<f32>,
    metal: f32,
    rough: f32,
};

fn getMat(p: vec3<f32>, mat: i32) -> Mat {
    var m: Mat;
    m.alb = vec3<f32>(0.5, 0.5, 0.5);
    m.metal = 0.0;
    m.rough = 0.5;
    if (mat == 0) {
        if (STYLE == 2) {
            // Museum display baize (matte green felt)
            let n = vnoise2(vec2<f32>(p.x * 18.0, p.z * 18.0));
            m.alb = vec3<f32>(0.030, 0.055, 0.040) * (0.86 + 0.28 * n);
            m.metal = 0.0;
            m.rough = 0.88;
        } else {
            let g = fbm2(vec2<f32>(p.x * 3.4 + p.z * 2.8, p.z * 6.2 + p.x * 1.3));
            let g2 = vnoise(p.x * 11.0 + p.z * 4.0);
            m.alb = mix(vec3<f32>(0.050, 0.020, 0.011), vec3<f32>(0.135, 0.060, 0.027), g) * (0.85 + 0.30 * g2);
            m.metal = 0.0;
            m.rough = 0.16 + 0.24 * g;
        }
    } else if (mat == 1 || mat == 4 || mat == 6) {
        let n = vnoise2(vec2<f32>(p.x * 8.0 + p.y * 5.0, p.z * 7.0 + p.y * 4.0));
        m.alb = mix(vec3<f32>(0.66, 0.44, 0.17), vec3<f32>(0.98, 0.78, 0.40), n);
        m.metal = 1.0;
        m.rough = 0.14 + 0.12 * n;
    } else if (mat == 8) {
        let n = vnoise2(vec2<f32>(p.x * 20.0, p.y * 30.0));
        m.alb = mix(vec3<f32>(0.82, 0.72, 0.55), vec3<f32>(0.96, 0.90, 0.78), n);
        m.metal = 0.0;
        m.rough = 0.40 + 0.15 * n;
    } else if (mat == 10) {
        if (STYLE == 0) {
            m.alb = vec3<f32>(0.018, 0.014, 0.012);
            m.rough = 0.9;
        } else if (STYLE == 1) {
            m.alb = vec3<f32>(0.028, 0.032, 0.046);
            m.rough = 0.9;
        } else if (STYLE == 2) {
            // Oak cabinet back panel: vertical boards with grooves and grain
            let g = fbm2(vec2<f32>(p.x * 3.5, p.y * 6.0));
            let groove = smoothstep(0.035, 0.0, abs(fract(p.x / 0.92 + 0.5) - 0.5) * 0.92);
            m.alb = mix(vec3<f32>(0.085, 0.056, 0.034), vec3<f32>(0.190, 0.128, 0.074), g) * (1.0 - 0.55 * groove);
            m.rough = 0.5;
        } else {
            m.alb = vec3<f32>(0.010, 0.009, 0.008);
            m.rough = 0.95;
        }
    }
    return m;
}

fn ghostEmission(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> vec3<f32> {
    let c = ghostColor();
    let view = -rd;
    let ndv = max(dot(n, view), 0.0);
    let rim = pow(1.0 - ndv, 2.6);
    let n1 = vnoise(p.y * 15.0 + TIME * 1.3);
    let n2 = vnoise2(vec2<f32>(p.x * 20.0 + TIME * 0.2, p.y * 13.0 - TIME * 0.8));
    let wisp = 0.5 + 0.5 * (n1 * 0.55 + n2 * 0.45);
    var e = c * (0.10 + 0.16 * wisp);
    // Tail fades towards the wisp tips; head stays luminous
    let fade = 0.45 + 0.55 * smoothstep(0.22, 0.62, p.y);
    e = e * fade;
    e = e + c * rim * (1.15 + 0.35 * wisp);
    let b = ghostBob();
    let headD = length(p - vec3<f32>(0.0, 0.70 + b, 0.0));
    e = e + mix(c, vec3<f32>(1.0, 1.0, 0.96), 0.55) * smoothstep(0.17, 0.0, headD) * 0.62;
    let band = smoothstep(0.06, 0.0, abs(p.x)) * smoothstep(0.34, 0.52, p.y) * smoothstep(0.86, 0.62, p.y);
    e = e + c * band * 0.20;
    // Face: dark eye ovals with a tiny catchlight, and a small mouth
    let eye_l = length((p - vec3<f32>(-0.052, 0.728 + b, 0.124)) * vec3<f32>(1.0, 1.35, 1.0)) - 0.021;
    let eye_r = length((p - vec3<f32>(0.052, 0.728 + b, 0.124)) * vec3<f32>(1.0, 1.35, 1.0)) - 0.021;
    let mouth = length((p - vec3<f32>(0.0, 0.664 + b, 0.132)) * vec3<f32>(1.0, 2.1, 1.0)) - 0.015;
    let face = smoothstep(0.012, -0.008, min(min(eye_l, eye_r), mouth));
    let glintL = length(p - vec3<f32>(-0.058, 0.735 + b, 0.140)) - 0.0065;
    let glintR = length(p - vec3<f32>(0.046, 0.735 + b, 0.140)) - 0.0065;
    let glint = smoothstep(0.004, -0.003, min(glintL, glintR));
    e = e * mix(1.0, 0.04, face);
    e = e + vec3<f32>(1.0, 1.0, 0.98) * glint * 0.9;
    return e;
}

fn emissiveColor(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, mat: i32) -> vec3<f32> {
    if (mat == 3) { return ghostEmission(p, n, rd); }
    if (mat == 5) {
        var best = 1e9;
        var ci = 0;
        for (var i = 0; i < 11; i = i + 1) {
            let d = dot(p - orbCenter(i), p - orbCenter(i));
            if (d < best) { best = d; ci = i; }
        }
        let c = hue(ci);
        let ndv = max(dot(n, -rd), 0.0);
        let rim = pow(1.0 - ndv, 2.0);
        let core = pow(ndv, 3.0);
        let swirl = 0.80 + 0.20 * sin(p.x * 55.0 + p.y * 38.0 + TIME);
        return c * (0.55 + 0.85 * core) * swirl + vec3<f32>(1.0, 0.97, 0.9) * pow(ndv, 7.0) * 0.65 + c * rim * 0.80;
    }
    if (mat == 7) {
        var best = 1e9;
        var cj = 0;
        for (var j = 0; j < 5; j = j + 1) {
            let ep = emitterPos(j);
            let d = dot(p - ep, p - ep);
            if (d < best) { best = d; cj = j; }
        }
        let c = hue(cj);
        return c * 0.72 + c * pow(1.0 - max(dot(n, -rd), 0.0), 2.5) * 0.45;
    }
    if (mat == 9) {
        return vec3<f32>(1.0, 0.52, 0.16) * 1.45 + vec3<f32>(1.0, 0.90, 0.66) * 0.55;
    }
    if (mat == 11) {
        var best = 1e9;
        var cb = 0;
        for (var b = 0; b < 9; b = b + 1) {
            let d = dot(p - bgLightPos(b), p - bgLightPos(b));
            if (d < best) { best = d; cb = b; }
        }
        let ndv = max(dot(n, -rd), 0.0);
        return (hue(cb) * 0.34 + vec3<f32>(0.85, 0.75, 0.55) * 0.14) * (0.55 + 0.45 * ndv);
    }
    return vec3<f32>(0.0);
}

fn backdropEmission(p: vec3<f32>) -> vec3<f32> {
    var e = vec3<f32>(0.0);
    if (STYLE == 0) {
        // Deep studio backdrop: warm pool of light behind the reliquary
        e = e + vec3<f32>(0.125, 0.078, 0.040) * smoothstep(2.1, 0.15, length(p.xy - vec2<f32>(0.0, 1.05)));
        e = e + vec3<f32>(0.020, 0.038, 0.048) * smoothstep(2.4, 0.4, length(p.xy - vec2<f32>(-1.4, 1.8)));
    } else if (STYLE == 1) {
        // Gothic lancet window, cold moonlight (left of centre)
        let wx = p.x + 2.10;
        let wy = p.y;
        let rect_w = max(abs(wx) - 0.32, max(1.20 - wy, wy - 2.20));
        let arch = max(abs(wx) * 1.70 + (wy - 2.20) - 0.48, wy - 2.82);
        let in_win = min(rect_w, arch);
        let win = smoothstep(0.045, -0.035, in_win);
        let bar_v = smoothstep(0.015, 0.050, abs(wx));
        let bar_h = smoothstep(0.015, 0.050, abs(wy - 1.85));
        // diamond leading
        let leadA = abs(fract((wx + wy) * 2.4) - 0.5);
        let leadB = abs(fract((wx - wy) * 2.4) - 0.5);
        let lead = smoothstep(0.36, 0.45, max(leadA, leadB));
        let pane2 = bar_v * bar_h * (0.35 + 0.65 * lead);
        let leaf = 0.45 + 0.55 * vnoise2(vec2<f32>(wx * 4.0, wy * 4.0));
        e = e + win * pane2 * vec3<f32>(0.14, 0.27, 0.68) * 0.62 * leaf;
        let stone = fbm2(vec2<f32>(p.x * 2.2, p.y * 2.2));
        e = e + vec3<f32>(0.010, 0.012, 0.018) * stone;
    } else if (STYLE == 2) {
        // Museum cabinet woodwork: vertical boards, a shelf, soft top light
        let groove = smoothstep(0.025, 0.0, abs(fract(p.x / 0.92 + 0.5) - 0.5) * 0.92);
        let shelf = smoothstep(0.045, 0.0, abs(p.y - 1.46));
        e = e + vec3<f32>(0.050, 0.040, 0.028) * smoothstep(2.6, 0.3, length(p.xy - vec2<f32>(0.0, 1.7)));
        e = e + vec3<f32>(0.12, 0.10, 0.076) * shelf * 0.55;
        e = e * (1.0 - 0.55 * groove);
    } else {
        e = e + vec3<f32>(0.004, 0.004, 0.004);
    }
    return e;
}

fn pointSpec(p: vec3<f32>, n: vec3<f32>, v: vec3<f32>, lp: vec3<f32>, lc: vec3<f32>, k: f32, f0: vec3<f32>, rough: f32) -> vec3<f32> {
    let d = lp - p;
    let d2 = max(dot(d, d), 0.015);
    let l = d / sqrt(d2);
    let atten = lc / (1.0 + d2 * k);
    return ggx(n, v, l, f0, rough) * atten;
}

fn shadeCheap(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, mat: i32, shadows: bool) -> vec3<f32> {
    if (mat == 2) { return vec3<f32>(0.0); }
    if (mat == 3 || mat == 5 || mat == 7 || mat == 9 || mat == 11) {
        return emissiveColor(p, n, rd, mat);
    }
    let v = -rd;
    let mm = getMat(p, mat);
    let f0 = mix(vec3<f32>(0.04), mm.alb, mm.metal);
    let ao = calcAO(p, n);
    var col = mm.alb * ambientCol() * (0.3 + 0.7 * ao);

    let lk = keyDir();
    let ndl = max(dot(n, lk), 0.0);
    var sh = 1.0;
    if (shadows && ndl > 0.0) { sh = softShadow(p + n * 0.012, lk); }
    let kc = keyCol();
    col = col + (mm.alb * (1.0 - mm.metal) / PI * ndl * sh * (0.45 + 0.55 * ao) + ggx(n, v, lk, f0, mm.rough) * sh) * kc;

    let r0 = reflect(rd, n);
    let rN = normalizeSafe(r0 + vec3<f32>(vnoise(p.x * 23.0 + p.z * 11.0) - 0.5, 0.0, vnoise(p.z * 19.0 + p.y * 13.0) - 0.5) * (0.10 + 0.25 * mm.rough));
    let env = envColor(select(rN, r0, mm.metal < 0.5));
    col = col + env * mix(vec3<f32>(0.04), mm.alb, mm.metal) * (1.0 - mm.rough * 0.55);

    for (var c = 0; c < 3; c = c + 1) {
        let cp = candlePos(c);
        let lp = vec3<f32>(cp.x, candleH(c) + 0.10, cp.z);
        let flick = 0.86 + 0.14 * sin(TIME * 7.0 + f32(c) * 2.1);
        let lc = vec3<f32>(1.0, 0.52, 0.20) * 1.55 * flick;
        col = col + pointSpec(p, n, v, lp, lc, 2.4, f0, mm.rough) * 0.7;
        let dl = lp - p;
        col = col + mm.alb * (1.0 - mm.metal) * max(dot(n, normalizeSafe(dl)), 0.0) * lc * 0.055 / (1.0 + dot(dl, dl) * 2.4);
    }

    let gp = vec3<f32>(0.0, 0.60, 0.0);
    let gc = ghostColor() * 0.80;
    col = col + pointSpec(p, n, v, gp, gc, 1.9, f0, mm.rough) * 0.8;
    let dg = gp - p;
    col = col + mm.alb * (1.0 - mm.metal) * max(dot(n, normalizeSafe(dg)), 0.0) * gc * 0.07 / (1.0 + dot(dg, dg) * 2.2);

    for (var i = 0; i < 11; i = i + 1) {
        let op = orbCenter(i);
        let oc = hue(i) * 0.85;
        let dl = op - p;
        let d2 = max(dot(dl, dl), 0.02);
        let l = dl / sqrt(d2);
        let atten = oc / (1.0 + d2 * 5.5);
        col = col + mm.alb * (1.0 - mm.metal) * max(dot(n, l), 0.0) * atten * 0.45;
        col = col + ggx(n, v, l, f0, mm.rough) * atten * 0.10;
    }

    for (var j = 0; j < 5; j = j + 1) {
        let ep = emitterPos(j);
        let lp = vec3<f32>(ep.x, 0.26, ep.z);
        let lc = hue(j) * 0.55;
        let dl = lp - p;
        let d2 = max(dot(dl, dl), 0.02);
        let l = dl / sqrt(d2);
        col = col + mm.alb * (1.0 - mm.metal) * max(dot(n, l), 0.0) * lc * 0.33 / (1.0 + d2 * 4.5);
    }

    if (mat == 10) {
        col = col + backdropEmission(p);
    }
    if (mat == 8) {
        col = col + vec3<f32>(0.55, 0.30, 0.12) * 0.055;
    }
    return col;
}

fn shadePrimary(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, mat: i32, t: f32) -> vec3<f32> {
    if (mat == 2) {
        let ndv = max(dot(n, -rd), 0.0);
        let fres = 0.045 + 0.955 * pow(1.0 - ndv, 5.0);
        let refl = envColor(reflect(rd, n)) * 0.95;
        let lk = keyDir();
        let hk = normalizeSafe(lk - rd);
        let glint = pow(max(dot(n, hk), 0.0), 520.0) * keyCol() * 1.5;
        let hk2 = normalizeSafe(normalizeSafe(vec3<f32>(0.55, 0.55, 0.65)) - rd);
        let glint2 = pow(max(dot(n, hk2), 0.0), 55.0) * vec3<f32>(0.70, 0.86, 1.0) * 0.22;
        let gdir = normalizeSafe(vec3<f32>(0.0, 0.62, 0.0) - p);
        let glint3 = pow(max(dot(n, normalizeSafe(gdir - rd)), 0.0), 240.0) * ghostColor() * 0.65;
        let rdir = normalizeSafe(rd + n * 0.12);
        let trans = march(p + rdir * 0.05, rdir, false, 3.2, 46);
        var inner = envColor(rdir) * 0.85;
        if (trans.y >= 0.0) {
            let hp = p + rdir * (0.05 + trans.x);
            let hn = calcNormal(hp, false);
            inner = shadeCheap(hp, hn, rdir, i32(trans.y), false);
        }
        let tint = vec3<f32>(0.98, 0.998, 0.99);
        var col = mix(inner * tint, refl, clamp(fres * 1.10 + 0.02, 0.0, 1.0));
        col = col + glint * 1.9 + glint2 * 0.8 + glint3;
        col = col + vec3<f32>(0.78, 0.86, 0.90) * pow(1.0 - ndv, 5.0) * 0.30;
        return col;
    }
    var col = shadeCheap(p, n, rd, mat, true);
    if (mat == 0 && STYLE != 2) {
        let rj = vec3<f32>(vnoise(p.x * 37.0 + p.z * 13.0) - 0.5, 0.0, vnoise(p.z * 33.0 + p.x * 11.0) - 0.5) * 0.06;
        var r = normalizeSafe(reflect(rd, n) + rj);
        r = normalizeSafe(vec3<f32>(r.x, max(r.y, 0.06), r.z));
        let ro = p + n * 0.006;
        let rh = march(ro, r, true, 2.6, 30);
        let fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
        if (rh.y >= 0.0 && rh.y != 0.0 && rh.y != 10.0) {
            let rp = ro + r * rh.x;
            let rn = calcNormal(rp, true);
            let rc = shadeCheap(rp, rn, r, i32(rh.y), false);
            col = mix(col, rc, clamp(0.10 + 0.42 * fres, 0.0, 0.68));
        } else if (rh.y >= 0.0) {
            col = mix(col, envColor(r) * 0.6, clamp(0.06 + 0.30 * fres, 0.0, 0.5));
        }
    }
    return col;
}

fn halo(ro: vec3<f32>, rd: vec3<f32>, lp: vec3<f32>, lc: vec3<f32>, k: f32) -> vec3<f32> {
    let oc = lp - ro;
    let tc = max(dot(oc, rd), 0.0);
    let d2 = max(dot(oc, oc) - tc * tc, 0.0);
    return lc * (1.0 / (1.0 + d2 * k)) * exp(-tc * 0.16);
}

@fragment
fn fs_main(in: VOut) -> @location(0) vec4<f32> {
    // Rendered at SS× resolution; map back to logical 1920×1080 pixels.
    let lp = in.pos.xy / SS;
    let p = (vec2<f32>(lp.x, RES.y - lp.y) * 2.0 - RES) / RES.y;
    let ro = vec3<f32>(0.0, 1.42, 3.05);
    let ta = vec3<f32>(0.0, 0.34, 0.0);
    let fw = normalizeSafe(ta - ro);
    let rt = normalizeSafe(cross(fw, vec3<f32>(0.0, 1.0, 0.0)));
    let up = cross(rt, fw);
    let rd = normalizeSafe(fw * 2.75 + rt * p.x + up * p.y);

    var col = vec3<f32>(0.0);
    var depth = 14.0;
    let h = march(ro, rd, true, 16.0, 94);
    if (h.y >= 0.0) {
        depth = h.x;
        let hp = ro + rd * h.x;
        let hn = calcNormal(hp, true);
        col = shadePrimary(hp, hn, rd, i32(h.y), h.x);
    } else {
        col = envColor(rd) * 0.30 + vec3<f32>(0.006, 0.005, 0.004);
    }

    // Air glow around luminous elements (tight halos, style-weighted)
    var sty = 0.8;
    if (STYLE == 0) { sty = 0.7; }
    if (STYLE == 1) { sty = 1.35; }
    if (STYLE == 2) { sty = 0.4; }
    if (STYLE == 3) { sty = 1.05; }
    var glow = vec3<f32>(0.0);
    glow = glow + halo(ro, rd, vec3<f32>(0.0, 0.66, 0.0), ghostColor() * 0.9, 40.0);
    for (var i = 0; i < 11; i = i + 1) {
        glow = glow + halo(ro, rd, orbCenter(i), hue(i) * 0.55, 55.0);
    }
    for (var c = 0; c < 3; c = c + 1) {
        let cp = candlePos(c);
        glow = glow + halo(ro, rd, vec3<f32>(cp.x, candleH(c) + 0.10, cp.z), vec3<f32>(1.0, 0.55, 0.22) * 0.6, 44.0);
    }
    for (var j = 0; j < 5; j = j + 1) {
        let ep = emitterPos(j);
        glow = glow + halo(ro, rd, vec3<f32>(ep.x, 0.235, ep.z), hue(j) * 0.30, 70.0);
    }
    col = col + glow * (0.038 * sty);

    return vec4<f32>(max(col, vec3<f32>(0.0)), depth);
}
