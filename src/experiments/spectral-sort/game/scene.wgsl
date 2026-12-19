// Spectral Sort — game scene pass (raymarched, WGSL).
// Look 01: Séance Table — macro product photography.
// Writes linear HDR radiance in rgb and ray distance in alpha.
// UBO v2 (1200 bytes): header h0..h10 + orbs[32] at byte offset 176, stride 32.

const PI: f32 = 3.14159265;
const TAU: f32 = 6.28318530;
const MAX_ORBS: i32 = 32;

struct OrbU {
    pos: vec4<f32>,   // xyz world position, w = radius (0 hides)
    info: vec4<f32>,  // x = hue (0..4), y = flash 0..1, z = renderKind + lane*8, w = leadFlag
};

struct Frame {
    h0: vec4<f32>,   // time, aspect, resW, resH
    h1: vec4<f32>,   // comboNorm, danger, mood, flash
    h2: vec4<f32>,   // emitter charge 0..3
    h3: vec4<f32>,   // emitter4 charge, activeMask, leadHueOuter, progress
    h4: vec4<f32>,   // emitter pulse 0..3
    h5: vec4<f32>,   // emitter4 pulse, focusEmitter, ghostPop, orbCount
    h6: vec4<f32>,   // candleLit 0..2, wrongFlash
    h7: vec4<f32>,   // leadKindOuter, leadResOuter, innerLaneActive, leadResInner
    h8: vec4<f32>,   // leadHueInner, leadKindInner, winGlow, 0
    h9: vec4<f32>,   // pointerX, pointerY, shake, zoom
    h10: vec4<f32>,  // resFlash, burst, 0, 0
    orbs: array<OrbU, 32>,
};

@group(0) @binding(0) var<uniform> F: Frame;

const C_AMBER: vec3<f32> = vec3<f32>(1.00, 0.40, 0.04);
const C_TEAL: vec3<f32> = vec3<f32>(0.03, 0.86, 0.66);
const C_VIOLET: vec3<f32> = vec3<f32>(0.44, 0.18, 1.00);
const C_CRIMSON: vec3<f32> = vec3<f32>(1.00, 0.07, 0.14);
const C_BONE: vec3<f32> = vec3<f32>(1.00, 0.74, 0.38);
const C_GOLD: vec3<f32> = vec3<f32>(1.00, 0.78, 0.40);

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
    o.pos = vec4<f32>(p[vi], 0.9, 1.0);
    return o;
}

fn timeNow() -> f32 { return F.h0.x; }
fn orbCount() -> i32 {
    return clamp(i32(F.h5.w + 0.5), 0, MAX_ORBS);
}

// ---------------------------------------------------------------- noise

fn hash2(p: vec2<f32>) -> f32 {
    return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453);
}

fn hash1(x: f32) -> f32 {
    return fract(sin(x * 127.1 + 13.7) * 43758.5453);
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

// ---------------------------------------------------------------- sdf helpers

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

fn sdOcta(q: vec3<f32>, s: f32) -> f32 {
    let a = abs(q);
    return (a.x + a.y + a.z - s) * 0.57735;
}

fn smin(a: f32, b: f32, k: f32) -> f32 {
    let h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

fn normalizeSafe(v: vec3<f32>) -> vec3<f32> {
    return v / max(length(v), 0.00001);
}

fn seg2(px: vec2<f32>, a: vec2<f32>, b: vec2<f32>) -> f32 {
    let pa = px - a;
    let ba = b - a;
    let h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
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

// Emitters sit along the front arc: hue 0 (amber) left .. hue 4 (bone) right.
fn emitterPos(j: i32) -> vec3<f32> {
    let a = 2.617994 - f32(j) * 0.523599;
    return vec3<f32>(1.80 * cos(a), 0.0, 1.80 * sin(a));
}

fn emitterActive(j: i32) -> bool {
    let mask = u32(F.h3.y + 0.5);
    let bit = (mask >> u32(j)) & 1u;
    return bit == 1u;
}

fn emitterCharge(j: i32) -> f32 {
    if (j == 0) { return F.h2.x; }
    if (j == 1) { return F.h2.y; }
    if (j == 2) { return F.h2.z; }
    if (j == 3) { return F.h2.w; }
    return F.h3.x;
}

fn emitterPulse(j: i32) -> f32 {
    if (j == 0) { return F.h4.x; }
    if (j == 1) { return F.h4.y; }
    if (j == 2) { return F.h4.z; }
    if (j == 3) { return F.h4.w; }
    return F.h5.x;
}

fn emitterFocus(j: i32) -> f32 {
    return select(0.0, 1.0, i32(F.h5.y + 0.5) == j);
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

fn candleLit(i: i32) -> f32 {
    if (i == 0) { return F.h6.x; }
    if (i == 1) { return F.h6.y; }
    return F.h6.z;
}

fn flameFlick(i: i32) -> f32 {
    let t = timeNow();
    return 0.86 + 0.10 * sin(t * 7.3 + f32(i) * 2.1) + 0.04 * sin(t * 13.1 + f32(i) * 0.7);
}

fn ghostColor() -> vec3<f32> {
    return vec3<f32>(0.13, 0.88, 0.76);
}

fn ghostBob() -> f32 {
    return 0.022 * sin(timeNow() * 1.5) - 0.028 * F.h5.z;
}

fn keyDir() -> vec3<f32> {
    return normalizeSafe(vec3<f32>(-0.42, 0.95, 0.55));
}

fn keyCol() -> vec3<f32> {
    return vec3<f32>(1.00, 0.86, 0.68) * 1.55;
}

fn rimDir() -> vec3<f32> {
    return normalizeSafe(vec3<f32>(0.55, 0.42, -0.62));
}

fn rimCol() -> vec3<f32> {
    return vec3<f32>(0.34, 0.62, 0.86) * 0.85;
}

fn ambientCol() -> vec3<f32> {
    return vec3<f32>(0.024, 0.019, 0.016);
}

// ---------------------------------------------------------------- ghost sdf

fn sdGhost(p: vec3<f32>) -> f32 {
    let b = ghostBob();
    let pop = clamp(F.h5.z, 0.0, 1.0);
    let t = timeNow();
    // big rounded head
    let hp = p - vec3<f32>(0.0, 0.720 + b, 0.0);
    let head = sdEllipsoid(hp, vec3<f32>(0.150 + 0.008 * pop, 0.137, 0.134));
    // soft teardrop torso
    let bp = p - vec3<f32>(0.0, 0.535 + b, 0.0);
    let body = sdEllipsoid(bp, vec3<f32>(0.106 + 0.014 * pop, 0.170, 0.102));
    var d = smin(head, body, 0.066);
    // flowing tapered tail with drifting wisps
    let sw1 = 0.026 * sin(t * 1.7);
    let sw2 = 0.022 * sin(t * 2.1 + 1.1);
    let sw3 = 0.020 * sin(t * 1.9 + 2.4);
    let t0 = vec3<f32>(0.0, 0.415 + b, 0.0);
    let t1 = sdCapsule(p, t0, vec3<f32>(0.014 + sw1 * 0.4, 0.320 + b, 0.008), 0.056);
    let t2 = sdCapsule(p, vec3<f32>(0.014 + sw1 * 0.4, 0.325 + b, 0.008), vec3<f32>(-0.016 + sw1, 0.192 + b + 0.008 * sin(t * 2.3), 0.000), 0.026);
    let t3 = sdCapsule(p, vec3<f32>(0.010, 0.372 + b, 0.0), vec3<f32>(-0.088 + sw2, 0.292 + b + 0.010 * sin(t * 2.0), -0.010), 0.026);
    let t4 = sdCapsule(p, vec3<f32>(-0.010, 0.352 + b, 0.0), vec3<f32>(0.092 + sw3, 0.302 + b + 0.008 * sin(t * 2.5 + 1.0), 0.018), 0.021);
    d = smin(d, min(min(t1, t2), min(t3, t4)), 0.048);
    // small delicate arms, gently raised
    let aw = 0.018 * sin(t * 1.5 + 0.4);
    let shL = vec3<f32>(-0.092, 0.600 + b, 0.006);
    let elL = vec3<f32>(-0.164, 0.612 + b + aw * 0.6, 0.024);
    let haL = vec3<f32>(-0.222, 0.668 + b + aw, 0.040);
    let shR = vec3<f32>(0.092, 0.600 + b, 0.006);
    let elR = vec3<f32>(0.164, 0.612 + b - aw * 0.6, 0.024);
    let haR = vec3<f32>(0.222, 0.668 + b - aw, 0.040);
    let armL = min(sdCapsule(p, shL, elL, 0.021), sdCapsule(p, elL, haL, 0.017));
    let armR = min(sdCapsule(p, shR, elR, 0.021), sdCapsule(p, elR, haR, 0.017));
    let handL = length(p - haL) - 0.026;
    let handR = length(p - haR) - 0.026;
    d = smin(d, min(min(armL, armR), min(handL, handR)), 0.022);
    return d;
}

// ---------------------------------------------------------------- scene sdf

// Materials:
// 0 table wood (incl. brass inlay), 1 brass, 2 glass cloche, 3 ghost, 4 rail brass,
// 5 orb, 6 emitter crystal, 7 emitter halo ring, 8 wax, 9 flame, 10 backdrop wall,
// 11 veil gate filament, 12 wick, 13 resonance gold ring
fn mapScene(p: vec3<f32>, withGlass: bool) -> vec2<f32> {
    var d = p.y;
    var m = 0.0;

    // backdrop wall at z = -3.8 above the table plane
    let wall = max(p.z + 3.8, -p.y);
    if (wall < d) { d = wall; m = 10.0; }

    // --- tiered brass plinth
    let pbd = p - vec3<f32>(0.0, 0.085, 0.0);
    let plim = max(d, 0.0) + 0.74;
    if (dot(pbd, pbd) < plim * plim) {
        let pl1 = sdCyl(p - vec3<f32>(0.0, 0.024, 0.0), 0.60, 0.024);
        if (pl1 < d) { d = pl1; m = 1.0; }
        let pl2 = sdCyl(p - vec3<f32>(0.0, 0.062, 0.0), 0.505, 0.022);
        if (pl2 < d) { d = pl2; m = 1.0; }
        let pl3 = sdTorusY(p - vec3<f32>(0.0, 0.096, 0.0), 0.455, 0.020);
        if (pl3 < d) { d = pl3; m = 1.0; }
        let pl4 = sdCyl(p - vec3<f32>(0.0, 0.122, 0.0), 0.492, 0.014);
        if (pl4 < d) { d = pl4; m = 1.0; }
    }

    // --- rails (outer R 1.45 @ 0.20, inner R 1.03 @ 0.135)
    let rlim = max(d, 0.0) + 0.06;
    if (p.y < rlim + 0.28) {
        let railOut = sdTorusY(p - vec3<f32>(0.0, 0.20, 0.0), 1.45, 0.036);
        if (railOut < d) { d = railOut; m = 4.0; }
        let railIn = sdTorusY(p - vec3<f32>(0.0, 0.135, 0.0), 1.03, 0.026);
        if (railIn < d) { d = railIn; m = 4.0; }
    }

    // --- turned posts
    let rad = length(p.xz);
    let postLim = max(d, 0.0) + 0.05;
    if (p.y < postLim + 0.20 && abs(rad - 1.24) < postLim + 0.26) {
        for (var k = 0; k < 4; k = k + 1) {
            let a = f32(k) * (TAU / 4.0) + 0.785398;
            let ca = cos(a);
            let sa = sin(a);
            let ox = 1.45 * ca;
            let oz = 1.45 * sa;
            let po = sdCapsule(p, vec3<f32>(ox, 0.010, oz), vec3<f32>(ox, 0.186, oz), 0.019);
            if (po < d) { d = po; m = 4.0; }
            let ix = 1.03 * ca;
            let iz = 1.03 * sa;
            let pi = sdCapsule(p, vec3<f32>(ix, 0.010, iz), vec3<f32>(ix, 0.120, iz), 0.015);
            if (pi < d) { d = pi; m = 4.0; }
        }
    }

    // --- veil gates at GATE_A on both rails
    let gateA = 0.0872665;
    let gxr = cos(gateA);
    let gzr = sin(gateA);
    let gtx = -gzr;
    let gtz = gxr;
    if (p.y < max(d, 0.0) + 0.38 && abs(rad - 1.24) < max(d, 0.0) + 0.45) {
        let och = vec3<f32>(1.45 * gxr, 0.236, 1.45 * gzr);
        let odp = p - och;
        let oq = vec3<f32>(odp.x * gxr + odp.z * gzr, odp.y, odp.x * gtx + odp.z * gtz);
        let oring = length(vec2<f32>(length(oq.xy) - 0.082, oq.z)) - 0.013;
        if (oring < d) { d = oring; m = 1.0; }
        let ofil = sdCapsule(p, och + vec3<f32>(0.0, -0.058, 0.0), och + vec3<f32>(0.0, 0.058, 0.0), 0.009);
        if (ofil < d) { d = ofil; m = 11.0; }
        let ich = vec3<f32>(1.03 * gxr, 0.166, 1.03 * gzr);
        let idp = p - ich;
        let iq = vec3<f32>(idp.x * gxr + idp.z * gzr, idp.y, idp.x * gtx + idp.z * gtz);
        let iring = length(vec2<f32>(length(iq.xy) - 0.062, iq.z)) - 0.011;
        if (iring < d) { d = iring; m = 1.0; }
        let ifil = sdCapsule(p, ich + vec3<f32>(0.0, -0.044, 0.0), ich + vec3<f32>(0.0, 0.044, 0.0), 0.007);
        if (ifil < d) { d = ifil; m = 11.0; }
    }

    // --- glass cloche (bell jar) with brass knob and base ring
    if (withGlass) {
        let gbd = p - vec3<f32>(0.0, 0.70, 0.0);
        let glim = max(d, 0.0) + 0.82;
        if (dot(gbd, gbd) < glim * glim) {
            let gcyl = sdCyl(p - vec3<f32>(0.0, 0.45, 0.0), 0.44, 0.31);
            let gdome = length(p - vec3<f32>(0.0, 0.76, 0.0)) - 0.44;
            let glass = min(gcyl, gdome);
            if (glass < d) { d = glass; m = 2.0; }
            let k1 = sdCyl(p - vec3<f32>(0.0, 1.185, 0.0), 0.030, 0.030);
            if (k1 < d) { d = k1; m = 1.0; }
            let k2 = length(p - vec3<f32>(0.0, 1.238, 0.0)) - 0.046;
            if (k2 < d) { d = k2; m = 1.0; }
            let k3 = length(p - vec3<f32>(0.0, 1.292, 0.0)) - 0.017;
            if (k3 < d) { d = k3; m = 1.0; }
            let gbr1 = sdTorusY(p - vec3<f32>(0.0, 0.152, 0.0), 0.456, 0.018);
            if (gbr1 < d) { d = gbr1; m = 1.0; }
            let gbr2 = sdTorusY(p - vec3<f32>(0.0, 0.176, 0.0), 0.446, 0.009);
            if (gbr2 < d) { d = gbr2; m = 1.0; }
        }
    }

    // --- ghost inside the cloche
    let b = ghostBob();
    let ghc = p - vec3<f32>(0.0, 0.53 + b, 0.0);
    let ghlim = max(d, 0.0) + 0.47;
    if (dot(ghc, ghc) < ghlim * ghlim) {
        let gh = sdGhost(p);
        if (gh < d) { d = gh; m = 3.0; }
    }

    // --- dynamic orbs (glassy spirit pearls) + resonant gold halo ring
    let n = orbCount();
    for (var i = 0; i < MAX_ORBS; i = i + 1) {
        if (i >= n) { break; }
        let o = F.orbs[i];
        if (o.pos.w > 0.001) {
            let s = length(p - o.pos.xyz) - o.pos.w;
            if (s < d) { d = s; m = 5.0; }
            if (o.info.w > 0.5) {
                let res = (o.info.w < 1.5 && F.h7.y > 0.5) || (o.info.w > 1.5 && F.h7.w > 0.5);
                if (res) {
                    let rp = p - vec3<f32>(o.pos.x, o.pos.y, o.pos.z);
                    let ringR = o.pos.w * 1.75 + 0.018 * sin(timeNow() * 6.0);
                    let dd = sdTorusY(rp, ringR, 0.0075);
                    if (dd < d) { d = dd; m = 13.0; }
                }
            }
        }
    }

    // --- brass-and-glass reliquary emitters
    for (var j = 0; j < 5; j = j + 1) {
        let ep = emitterPos(j);
        let ed = p - vec3<f32>(ep.x, 0.17, ep.z);
        let elim = max(d, 0.0) + 0.34;
        if (dot(ed, ed) < elim * elim) {
            let dish = sdCyl(p - vec3<f32>(ep.x, 0.016, ep.z), 0.135, 0.016);
            if (dish < d) { d = dish; m = 1.0; }
            let tier = sdCyl(p - vec3<f32>(ep.x, 0.042, ep.z), 0.105, 0.014);
            if (tier < d) { d = tier; m = 1.0; }
            let stem = sdCapsule(p, vec3<f32>(ep.x, 0.052, ep.z), vec3<f32>(ep.x, 0.158, ep.z), 0.022);
            if (stem < d) { d = stem; m = 1.0; }
            let knop = length(p - vec3<f32>(ep.x, 0.102, ep.z)) - 0.036;
            if (knop < d) { d = knop; m = 1.0; }
            let collar = sdTorusY(p - vec3<f32>(ep.x, 0.172, ep.z), 0.085, 0.013);
            if (collar < d) { d = collar; m = 1.0; }
            let cq = vec3<f32>(p.x - ep.x, (p.y - 0.235) * 0.90, p.z - ep.z);
            let bulb = (length(cq) - 0.076) * 0.90;
            if (bulb < d) { d = bulb; m = 6.0; }
            let cap = sdTorusY(p - vec3<f32>(ep.x, 0.322, ep.z), 0.030, 0.008);
            if (cap < d) { d = cap; m = 1.0; }
            let fin = length(p - vec3<f32>(ep.x, 0.344, ep.z)) - 0.013;
            if (fin < d) { d = fin; m = 1.0; }
            let haloR = sdTorusY(p - vec3<f32>(ep.x, 0.235, ep.z), 0.104, 0.0065);
            if (haloR < d) { d = haloR; m = 7.0; }
        }
    }

    // --- candelabra-quality candles
    for (var c = 0; c < 3; c = c + 1) {
        let cp = candlePos(c);
        let ch = candleH(c);
        let lit = candleLit(c);
        let cbd = p - vec3<f32>(cp.x, ch * 0.5 + 0.05, cp.z);
        let clim = max(d, 0.0) + ch * 0.5 + 0.25;
        if (dot(cbd, cbd) < clim * clim) {
            let dish = sdCyl(p - vec3<f32>(cp.x, 0.012, cp.z), 0.112, 0.012);
            if (dish < d) { d = dish; m = 1.0; }
            let drim = sdTorusY(p - vec3<f32>(cp.x, 0.026, cp.z), 0.110, 0.010);
            if (drim < d) { d = drim; m = 1.0; }
            // wax column with melting drips sculpted into the radius
            let cqx = p.x - cp.x;
            let cqz = p.z - cp.z;
            let rr = length(vec2<f32>(cqx, cqz));
            let ang = atan2(cqz, cqx);
            let below = ch - p.y;
            let dlen = 0.05 + 0.13 * max(0.0, sin(ang * 3.0 + f32(c) * 2.3 + 0.6));
            let dr = (1.0 - smoothstep(dlen * 0.72, dlen, below)) * smoothstep(-0.01, 0.03, below);
            let waxR = 0.060 + 0.025 * dr;
            let radial = rr - waxR;
            let vert = abs(p.y - ch * 0.5) - ch * 0.5;
            let wax = min(max(radial, vert), 0.0) + length(vec2<f32>(max(radial, 0.0), max(vert, 0.0)));
            if (wax < d) { d = wax; m = 8.0; }
            let pool = sdEllipsoid(p - vec3<f32>(cp.x, ch - 0.012, cp.z), vec3<f32>(0.060, 0.024, 0.060));
            if (pool < d) { d = pool; m = 8.0; }
            let wick = sdCapsule(p, vec3<f32>(cp.x, ch + 0.004, cp.z), vec3<f32>(cp.x, ch + 0.028, cp.z), 0.0045);
            if (wick < d) { d = wick; m = 12.0; }
            if (lit > 0.02) {
                let sc = 0.55 + 0.45 * lit;
                let t = timeNow();
                let fbase = vec3<f32>(cp.x, ch + 0.020, cp.z);
                let sway = vec2<f32>(0.010 * sin(t * 3.2 + f32(c) * 1.7), 0.007 * cos(t * 4.1 + f32(c) * 0.6));
                let fq = p - fbase;
                let bulb = length(fq - vec3<f32>(0.0, 0.026 * sc, 0.0)) - 0.026 * sc;
                let tip = sdEllipsoid(fq - vec3<f32>(sway.x, 0.086 * sc, sway.y), vec3<f32>(0.019, 0.070, 0.019) * sc);
                let fl = smin(bulb, tip, 0.017 * sc);
                if (fl < d) { d = fl; m = 9.0; }
            }
        }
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
        t = t + h.x * 0.85;
        if (t > tmax) { break; }
    }
    if (m < 0.0) { return vec2<f32>(tmax, -1.0); }
    return vec2<f32>(t, m);
}

fn softShadow(p: vec3<f32>, l: vec3<f32>) -> f32 {
    var res = 1.0;
    var t = 0.035;
    for (var i = 0; i < 14; i = i + 1) {
        let h = mapScene(p + l * t, false).x;
        res = min(res, 10.0 * h / t);
        t = t + clamp(h, 0.03, 0.26);
        if (res < 0.015 || t > 2.8) { break; }
    }
    return clamp(res, 0.0, 1.0);
}

fn calcAO(p: vec3<f32>, n: vec3<f32>) -> f32 {
    var occ = 0.0;
    var sca = 1.0;
    for (var i = 0; i < 4; i = i + 1) {
        let h = 0.016 + 0.080 * f32(i);
        let d = mapScene(p + n * h, false).x;
        occ = occ + max(h - d, 0.0) * sca;
        sca = sca * 0.72;
    }
    return clamp(1.0 - 2.1 * occ, 0.0, 1.0);
}

// ---------------------------------------------------------------- environment & materials

fn envColor(d: vec3<f32>) -> vec3<f32> {
    var c = vec3<f32>(0.012, 0.009, 0.008);
    let soft = pow(max(dot(d, keyDir()), 0.0), 6.0);
    let strip = pow(max(dot(d, normalizeSafe(vec3<f32>(0.10, 0.45, 0.88))), 0.0), 18.0);
    let cool = pow(max(dot(d, normalizeSafe(vec3<f32>(0.62, 0.34, -0.68))), 0.0), 5.0);
    let win = pow(max(dot(d, normalizeSafe(vec3<f32>(-0.68, 0.32, -0.55))), 0.0), 9.0);
    let pracWarm = pow(max(dot(d, normalizeSafe(vec3<f32>(0.35, 0.06, -0.93))), 0.0), 26.0);
    let pracCrim = pow(max(dot(d, normalizeSafe(vec3<f32>(-0.80, 0.12, -0.55))), 0.0), 34.0);
    let frontWarm = pow(max(dot(d, normalizeSafe(vec3<f32>(0.15, 0.16, 0.97))), 0.0), 12.0);
    c = c + vec3<f32>(1.00, 0.84, 0.62) * soft * 1.9;
    c = c + vec3<f32>(1.00, 0.88, 0.72) * strip * 0.95;
    c = c + vec3<f32>(0.30, 0.55, 0.72) * cool * 0.75;
    c = c + vec3<f32>(0.28, 0.42, 0.52) * win * 0.65;
    c = c + vec3<f32>(1.00, 0.55, 0.22) * pracWarm * 2.2;
    c = c + vec3<f32>(1.00, 0.18, 0.22) * pracCrim * 1.6;
    c = c + vec3<f32>(1.00, 0.62, 0.30) * frontWarm * 0.9;
    c = c + vec3<f32>(0.05, 0.04, 0.034) * (0.5 + 0.5 * d.y);
    c = c + vec3<f32>(0.055, 0.070, 0.085) * smoothstep(-0.1, 0.85, d.y);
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

fn pointSpec(p: vec3<f32>, n: vec3<f32>, v: vec3<f32>, lp: vec3<f32>, lc: vec3<f32>, k: f32, f0: vec3<f32>, rough: f32) -> vec3<f32> {
    let d = lp - p;
    let d2 = max(dot(d, d), 0.015);
    let l = d / sqrt(d2);
    let atten = lc / (1.0 + d2 * k);
    return ggx(n, v, l, f0, rough) * atten;
}

fn woodColor(p: vec3<f32>) -> vec3<f32> {
    // deep polished mahogany: calm satin grain running left-right, gentle figure
    let warp = fbm2(vec2<f32>(p.x * 0.45, p.z * 1.6 + 1.3));
    let gline = 0.5 + 0.5 * sin((p.z + p.x * 0.06 + warp * 0.16) * 34.0);
    let streaks = vnoise2(vec2<f32>(p.x * 4.0 + warp * 1.5, p.z * 38.0));
    let fine = vnoise2(vec2<f32>(p.x * 14.0, p.z * 88.0));
    let broad = fbm2(vec2<f32>(p.x * 0.4, p.z * 1.0 + 3.0));
    let t = 0.5 + 0.26 * (gline - 0.5) + 0.34 * (streaks - 0.5) + 0.18 * (fine - 0.5);
    let dark = vec3<f32>(0.036, 0.012, 0.007);
    let lite = vec3<f32>(0.088, 0.031, 0.014);
    var col = mix(dark, lite, clamp(t, 0.0, 1.0));
    col = col * (0.88 + 0.22 * broad);
    return col;
}

struct Mat {
    alb: vec3<f32>,
    metal: f32,
    rough: f32,
};

fn tableInlay(p: vec3<f32>) -> f32 {
    let rr = length(p.xz);
    let ang = atan2(p.z, p.x);
    var inl = smoothstep(0.013, 0.004, abs(rr - 0.640));
    inl = max(inl, smoothstep(0.009, 0.003, abs(rr - 0.686)));
    inl = max(inl, smoothstep(0.008, 0.002, abs(rr - 1.620)));
    inl = max(inl, smoothstep(0.008, 0.002, abs(rr - 1.686)));
    let ta = abs(fract(ang * 24.0 / TAU + 0.5) - 0.5);
    let tick = smoothstep(0.035, 0.014, ta) * smoothstep(1.612, 1.628, rr) * (1.0 - smoothstep(1.678, 1.694, rr));
    inl = max(inl, tick);
    let sa = abs(fract(ang * 8.0 / TAU + 0.5) - 0.5);
    let spoke = smoothstep(0.030, 0.012, sa) * smoothstep(0.692, 0.720, rr) * (1.0 - smoothstep(0.845, 0.880, rr));
    inl = max(inl, spoke);
    return inl;
}

fn getMat(p: vec3<f32>, mat: i32) -> Mat {
    var m: Mat;
    m.alb = vec3<f32>(0.5, 0.5, 0.5);
    m.metal = 0.0;
    m.rough = 0.5;
    if (mat == 0) {
        let grain = vnoise2(vec2<f32>(p.x * 4.0, p.z * 38.0));
        let inl = tableInlay(p);
        if (inl > 0.02) {
            m.alb = mix(woodColor(p), vec3<f32>(0.86, 0.63, 0.28), inl);
            m.metal = inl;
            m.rough = mix(0.21 + 0.03 * grain, 0.24, inl);
        } else {
            m.alb = woodColor(p);
            m.metal = 0.0;
            m.rough = 0.22 + 0.05 * grain;
        }
    } else if (mat == 1 || mat == 4) {
        let n = vnoise2(vec2<f32>(p.x * 8.0 + p.y * 5.0, p.z * 7.0 + p.y * 4.0));
        var alb = mix(vec3<f32>(0.68, 0.45, 0.17), vec3<f32>(0.98, 0.80, 0.43), n);
        var rg = 0.13 + 0.13 * n;
        if (mat == 4) {
            let groove = 0.5 + 0.5 * sin(atan2(p.z, p.x) * 18.0 + p.y * 30.0);
            alb = alb * (0.95 + 0.07 * groove);
            rg = 0.12 + 0.10 * n + 0.025 * groove;
        } else {
            let lathe = 0.5 + 0.5 * sin(p.y * 220.0);
            rg = rg + 0.035 * lathe;
        }
        m.alb = alb;
        m.metal = 1.0;
        m.rough = rg;
    } else if (mat == 8) {
        let n = vnoise2(vec2<f32>(p.x * 20.0, p.y * 30.0));
        m.alb = mix(vec3<f32>(0.80, 0.67, 0.44), vec3<f32>(0.93, 0.84, 0.64), n);
        m.metal = 0.0;
        m.rough = 0.38 + 0.15 * n;
    } else if (mat == 12) {
        m.alb = vec3<f32>(0.02, 0.015, 0.012);
        m.metal = 0.0;
        m.rough = 0.9;
    }
    return m;
}

// ---------------------------------------------------------------- emissive elements

fn ghostEmission(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> vec3<f32> {
    let t = timeNow();
    let mood = F.h1.z;
    let pop = clamp(F.h5.z, 0.0, 1.0);
    let flash = F.h1.w;
    let wg = clamp(F.h8.z, 0.0, 1.0);
    let b = ghostBob();
    let v = -rd;
    let ndv = max(dot(n, v), 0.0);
    let rim = pow(1.0 - ndv, 2.8);
    var c = ghostColor();
    c = mix(c, vec3<f32>(1.0, 0.86, 0.52), 0.42 * wg);

    // internal ectoplasm: deep translucent body with drifting luminous clouds
    let cloud1 = fbm2(vec2<f32>(p.x * 13.0 + t * 0.40, p.y * 10.0 - t * 0.65 + p.z * 6.0));
    let cloud2 = vnoise2(vec2<f32>(p.x * 24.0 - t * 0.7, p.y * 19.0 + p.z * 11.0 + t * 0.45));
    let swirl = smoothstep(0.25, 0.85, cloud1);
    var cdeep = vec3<f32>(0.03, 0.34, 0.38);
    cdeep = mix(cdeep, vec3<f32>(0.45, 0.34, 0.10), 0.35 * wg);
    var e = c * (0.09 + 0.36 * swirl) * (0.12 + 0.88 * ndv);
    e = e + cdeep * (0.95 * (1.0 - smoothstep(0.0, 0.68, ndv)) * (0.35 + 0.65 * cloud2));
    e = e + mix(c, vec3<f32>(0.90, 1.0, 0.95), 0.55) * pow(ndv, 4.0) * (0.38 + 0.44 * cloud1);
    let chest = 1.0 - smoothstep(0.0, 0.15, length(p - vec3<f32>(0.0, 0.555 + b, 0.05)));
    e = e + mix(c, vec3<f32>(0.92, 1.0, 0.96), 0.45) * chest * 0.16;
    // warm key-side scatter
    let kd = max(dot(n, keyDir()), 0.0);
    e = e + vec3<f32>(1.0, 0.82, 0.56) * pow(kd, 1.6) * 0.10 * (0.65 + 0.35 * (1.0 - 0.5 * wg));

    // head region
    let hc = vec3<f32>(0.0, 0.720 + b, 0.0);
    let hp = p - hc;
    let headN = 1.0 - smoothstep(0.11, 0.19, length(hp));
    e = e * (1.0 + 0.08 * headN);

    // ---- face (front of head)
    let front = smoothstep(0.015, 0.065, hp.z);
    let faceCol = vec3<f32>(0.004, 0.015, 0.026);
    // big friendly eyes: deep glossy pupils, thin luminous iris, crisp catchlights
    let ex = abs(hp.x) - 0.054;
    let ey = hp.y - 0.012;
    let ev = length(vec2<f32>(ex / 0.0285, ey / (0.039 - 0.003 * pop)));
    let eyeMask = (1.0 - smoothstep(0.84, 1.00, ev)) * front;
    let socket = (1.0 - smoothstep(0.98, 1.58, ev)) * (1.0 - smoothstep(0.84, 1.00, ev)) * front;
    let lower = 1.0 - smoothstep(-0.026, 0.004, ey);
    let iris = smoothstep(0.13, 0.02, abs(ev - 0.72)) * (0.30 + 0.70 * lower) * front * eyeMask;
    let gl1 = 1.0 - smoothstep(0.0, 0.0125, length(vec2<f32>(ex + 0.010, ey - 0.016)));
    let gl2 = 1.0 - smoothstep(0.0, 0.0060, length(vec2<f32>(ex + 0.001, ey + 0.015)));
    e = e * (1.0 - 0.26 * socket);
    e = mix(e, faceCol, eyeMask * 0.985);
    e = e + mix(c, vec3<f32>(1.0, 1.0, 0.96), 0.65) * iris * 0.62 * eyeMask;
    e = e + vec3<f32>(1.0, 1.0, 0.97) * (gl1 * 3.8 + gl2 * 1.5) * front;
    // gently arched, raised brows (serene, curious)
    let bxc = abs(hp.x) - 0.052;
    let byv = hp.y - (0.074 + 0.008 * pop) + bxc * bxc * 12.0;
    let brow = (1.0 - smoothstep(0.0030, 0.0075, abs(byv))) * (1.0 - smoothstep(0.021, 0.033, abs(bxc))) * front;
    e = mix(e, faceCol, brow * 0.88);
    // soft warm cheeks
    let cheek = (1.0 - smoothstep(0.0, 0.038, length(vec2<f32>(abs(hp.x) - 0.088, hp.y + 0.024)))) * front;
    e = e + vec3<f32>(1.0, 0.52, 0.42) * cheek * 0.16;
    // upturned gentle smile, opening into a joyful O with ghostPop
    let smileY = hp.y + 0.040 - hp.x * hp.x * 20.0;
    let smile = (1.0 - smoothstep(0.0035, 0.0085, abs(smileY))) * (1.0 - smoothstep(0.022, 0.034, abs(hp.x))) * front;
    let popT = smoothstep(0.25, 0.65, pop);
    let mo = length(vec2<f32>(hp.x / (0.014 + 0.010 * pop), (hp.y + 0.040) / (0.010 + 0.016 * pop)));
    let openM = (1.0 - smoothstep(0.80, 1.05, mo)) * front * popT;
    let mouthMask = clamp(max(smile * (1.0 - popT), openM), 0.0, 1.0);
    e = mix(e, faceCol, mouthMask * 0.96);
    e = e + vec3<f32>(1.0, 0.6, 0.5) * openM * (1.0 - smoothstep(0.20, 0.75, mo)) * 0.22;

    // wispy tail fades downward
    let fade = 0.22 + 0.78 * smoothstep(0.22, 0.58, p.y);
    e = e * fade;
    // bright thin fresnel rim + animated wisps
    let wisp = 0.62 + 0.38 * sin(t * 2.0 + p.y * 20.0 + cloud2 * 4.0);
    e = e + mix(c, vec3<f32>(0.84, 1.0, 0.95), 0.60) * rim * (2.35 + 0.65 * wisp);
    // translucent back glow + soft sheen
    let back = pow(max(dot(-n, keyDir()), 0.0), 2.0);
    e = e + c * back * 0.18;
    let hk = normalizeSafe(keyDir() - rd);
    e = e + keyCol() * pow(max(dot(n, hk), 0.0), 64.0) * 0.14;

    let glow = min(0.96 + 0.30 * mood + 0.20 * flash + 0.20 * pop + 0.16 * wg, 1.5);
    return e * glow;
}

fn orbIsRes(lead: f32) -> bool {
    if (lead > 0.5 && lead < 1.5) { return F.h7.y > 0.5; }
    if (lead > 1.5) { return F.h7.w > 0.5; }
    return false;
}

fn shadeOrb(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, idx: i32) -> vec3<f32> {
    let o = F.orbs[idx];
    let r = max(o.pos.w, 0.02);
    let c = o.pos.xyz;
    let t = timeNow();
    let zv = i32(o.info.z + 0.5);
    let kind = zv & 7;
    let huei = i32(o.info.x + 0.5);
    let flash = clamp(o.info.y, 0.0, 1.0);
    let lead = o.info.w;
    let q = (p - c) / r;
    let v = -rd;
    let ndv = max(dot(n, v), 0.0);
    let fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
    let rim = pow(1.0 - ndv, 2.3);
    let rimT = pow(1.0 - ndv, 3.4);
    let hc = hue(huei) * select(1.0, 0.80, huei == 4);
    let white = vec3<f32>(1.0, 0.96, 0.88);

    // inner pearl nebula sampled along the refracted view ray
    var rv = refract(rd, n, 0.66);
    if (dot(rv, rv) < 0.001) { rv = rd - n * 1.2; }
    let pin = (p - c) / r + rv * 0.95;
    let t1 = sin(pin.x * 5.0 + pin.y * 3.5 + t * 1.6 + sin(pin.y * 4.0 - t * 0.8) * 1.6);
    let t2 = sin(pin.y * 6.0 - pin.z * 4.0 - t * 1.2 + pin.x * 3.0);
    let neb = 0.5 + 0.25 * (t1 + t2);
    let coreD = length(pin - vec3<f32>(0.0, 0.18, -0.25));
    let core = 1.0 - smoothstep(0.0, 0.95, coreD);
    let core2 = core * core;
    let coreWhite = select(0.30, 0.05, huei == 4);
    var inner = hc * (0.22 + 0.72 * neb * neb + 0.58 * core2) + white * (coreWhite * core2 * core2);

    let envRefl = envColor(reflect(rd, n));
    let hk = normalizeSafe(keyDir() - rd);
    let glint = pow(max(dot(n, hk), 0.0), 240.0) * keyCol() * 3.4;
    let glintT = pow(max(dot(n, hk), 0.0), 1100.0) * keyCol() * 7.0;
    let hk2 = normalizeSafe(rimDir() - rd);
    let glint2 = pow(max(dot(n, hk2), 0.0), 110.0) * vec3<f32>(0.55, 0.82, 1.0) * 0.9;
    let hr2 = normalizeSafe(normalizeSafe(vec3<f32>(-0.52, 0.42, 0.74)) - rd);
    let glintWin = pow(max(dot(n, hr2), 0.0), 55.0) * vec3<f32>(0.72, 0.86, 1.0) * 0.45;

    var e = vec3<f32>(0.0);
    var refl = envRefl * (0.035 + fres * 1.25);
    if (kind == 0) {
        let edge = 0.50 + 0.50 * ndv;
        let rimW = select(0.55, 0.12, huei == 4);
        e = inner * edge * 0.86 + hc * rim * 0.30 + mix(hc, white, rimW) * rimT * 1.35;
    } else if (kind == 1 || kind == 2) {
        let cracked = kind == 2;
        // irregular warped fracture planes: individual cracks, never a repeating lattice
        let wq = q + vec3<f32>(
            vnoise2(vec2<f32>(q.y * 2.7 + 3.1, q.z * 2.9 + t * 0.05)) - 0.5,
            vnoise2(vec2<f32>(q.z * 2.7 + 5.3, q.x * 2.9 + 1.7)) - 0.5,
            vnoise2(vec2<f32>(q.x * 2.7 + 7.7, q.y * 2.9 + 4.1)) - 0.5) * 0.62;
        let f1 = abs(wq.x * 1.35 + wq.y * 0.95 - wq.z * 1.05 + 0.28);
        let f2 = abs(-wq.x * 0.85 + wq.y * 1.30 + wq.z * 1.15 - 0.22);
        let f3 = abs(wq.x * 1.10 - wq.y * 0.80 - wq.z * 1.25 + 0.34);
        let f4 = abs(wq.x * 0.55 + wq.y * 1.45 + wq.z * 0.65 - 0.68);
        let f5 = abs(-wq.x * 1.20 + wq.y * 0.55 + wq.z * 1.35 + 0.52);
        let fm = min(min(min(f1, f2), min(f3, f4)), f5);
        let seamW = 0.042 + 0.024 * vnoise2(vec2<f32>(q.x * 4.0 + t * 0.2, q.y * 4.0 - q.z * 3.0));
        let seamRaw = 1.0 - smoothstep(0.0, seamW, fm);
        let seam = seamRaw * (0.55 + 0.45 * vnoise2(vec2<f32>(q.y * 5.0 + 2.0, q.z * 5.0 + t * 0.15)));
        let seamCore = pow(seamRaw, 3.0);
        let smoke = 0.5 + 0.5 * vnoise2(vec2<f32>(q.x * 3.2 + q.y * 2.1 + t * 0.22, q.z * 2.8 - t * 0.16));
        let seamPulse = 0.75 + 0.25 * sin(t * 2.6 + seamRaw * 4.0 + q.y * 3.0);
        if (cracked) {
            let hotCol = mix(hc, vec3<f32>(1.0, 0.80, 0.42), 0.55);
            refl = envRefl * (0.04 + fres * 0.85);
            e = hc * (0.10 + 0.16 * smoke) * (0.4 + 0.6 * rim);
            e = e + inner * (0.42 + 0.50 * seamRaw + 0.22 * rim);
            e = e + hotCol * seam * (2.0 * seamPulse) + vec3<f32>(1.0, 0.94, 0.82) * seamCore * 0.60;
            e = e + mix(hc, C_GOLD, 0.40) * rim * 1.15 + mix(hc, vec3<f32>(1.0, 0.92, 0.76), 0.4) * rimT * 1.25;
        } else {
            refl = envRefl * vec3<f32>(0.92, 0.94, 1.0) * (0.055 + fres * 1.15);
            let obsidian = vec3<f32>(0.024, 0.027, 0.038) + hc * 0.055;
            e = obsidian * (0.55 + 0.45 * smoke) * (0.35 + 0.65 * ndv);
            e = e + hc * (0.045 + 0.05 * smoke);
            e = e + inner * (0.045 + 0.09 * smoke);
            e = e + hc * seam * (1.05 * seamPulse) + mix(hc, vec3<f32>(1.0, 0.95, 0.88), 0.30) * seamCore * 0.55;
            e = e + hc * rimT * 0.85 + vec3<f32>(0.07, 0.09, 0.13) * rim * 0.35;
        }
    } else if (kind == 3) {
        // prismatic opal-gold pearl: deep golden body with saturated rainbow ribbons inside
        let goldDeep = vec3<f32>(0.50, 0.20, 0.02);
        let goldLite = vec3<f32>(0.96, 0.62, 0.15);
        let goldBody = mix(goldDeep, goldLite, clamp(0.28 + 0.50 * neb + 0.30 * core2, 0.0, 1.0));
        let flow = pin.y * 3.6 - pin.x * 2.4 + pin.z * 2.0 + sin(pin.x * 2.8 + t * 0.9) * 1.7 + t * 1.1;
        let ribbon = smoothstep(0.44, 0.94, 0.5 + 0.5 * sin(flow));
        let flow2 = pin.x * 2.6 + pin.y * 2.2 - pin.z * 2.4 + sin(pin.y * 3.0 - t * 0.8) * 1.5 - t * 0.8;
        let ribbon2 = smoothstep(0.62, 0.98, 0.5 + 0.5 * sin(flow2)) * 0.55;
        let rmask = clamp(max(ribbon, ribbon2), 0.0, 1.0);
        let hphase = pin.x * 1.15 + pin.y * 0.85 + pin.z * 1.05 + 0.28 * sin(pin.y * 2.4 - t * 1.2);
        let rainbow = 0.5 + 0.5 * cos(TAU * (hphase + vec3<f32>(0.00, 0.33, 0.67)));
        let rich = rainbow * rainbow * rainbow * 1.85;
        let opalCol = mix(vec3<f32>(0.86, 0.52, 0.13), rich, 0.88) * (0.44 + 0.38 * neb);
        let wc = mix(goldBody, opalCol, 0.06 + 0.74 * rmask);
        let edgeW = 0.42 + 0.58 * ndv;
        e = wc * (0.32 + 0.30 * neb + 0.28 * core2) * edgeW;
        e = e + vec3<f32>(1.0, 0.80, 0.42) * (0.11 * core2 * core);
        let fleck = pow(max(sin(pin.x * 12.0 + pin.y * 9.0 + t * 1.8) * sin(pin.y * 14.0 - pin.z * 11.0 - t * 1.1), 0.0), 16.0);
        e = e + vec3<f32>(1.0, 0.90, 0.62) * fleck * 0.28 * (0.35 + 0.65 * ndv);
        e = e + C_GOLD * rim * 0.75 + mix(C_GOLD, rainbow, 0.45) * rimT * 1.25;
        refl = envRefl * vec3<f32>(1.0, 0.92, 0.78) * (fres * 1.0 + 0.025);
    } else {
        let streak = 0.7 + 0.3 * sin(q.y * 9.0 - t * 16.0 + q.x * 4.0);
        e = (inner * 1.35 + white * core2 * 0.6) * streak + hc * rim * 1.0;
        e = e * (1.1 + 0.9 * flash);
        refl = envRefl * fres * 0.5;
    }

    let isLead = lead > 0.5;
    let res = orbIsRes(lead);
    if (isLead) {
        let pulse = 0.5 + 0.5 * sin(t * 5.2);
        e = e + C_GOLD * rim * (0.55 + 0.45 * pulse) + C_GOLD * 0.06 * pulse;
        if (res) {
            let hot = 0.6 + 0.4 * sin(t * 8.0);
            let goldHot = vec3<f32>(1.0, 0.80, 0.38) * (1.5 + 1.3 * hot) + white * 0.35;
            e = mix(e, goldHot * (0.55 + 0.65 * core + 0.4 * rim), 0.62 + 0.20 * hot);
            e = e + C_GOLD * rim * (1.6 * hot);
        }
    }
    e = e * (1.0 + 2.6 * flash) + white * (0.55 * flash);
    return e + refl + (glint + glintT + glint2 + glintWin) * (0.75 + 0.25 * ndv);
}

fn emitterEmission(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, j: i32) -> vec3<f32> {
    let c = hue(j);
    let ep = emitterPos(j);
    let q = (p - vec3<f32>(ep.x, 0.235, ep.z)) / vec3<f32>(0.078, 0.088, 0.078);
    let t = timeNow();
    let ndv = max(dot(n, -rd), 0.0);
    let rim = pow(1.0 - ndv, 2.6);
    if (!emitterActive(j)) {
        // dormant: tinted smoked glass with a faint ember ember glow
        let ember = (1.0 - smoothstep(-0.80, 0.10, q.y)) * 0.40;
        let tintGlass = vec3<f32>(0.020, 0.020, 0.026) + c * 0.075;
        return tintGlass * (0.45 + 0.55 * ndv) + c * (0.14 * rim + 0.13 * ember * (0.6 + 0.4 * sin(t * 1.4 + f32(j))));
    }
    let ch = clamp(emitterCharge(j), 0.0, 1.0);
    let pu = emitterPulse(j);
    let focus = emitterFocus(j);
    var matchLead = 0.0;
    if (F.h3.z > -0.5 && i32(F.h3.z + 0.5) == j) { matchLead = 1.0; }
    if (F.h8.x > -0.5 && i32(F.h8.x + 0.5) == j) { matchLead = 1.0; }
    let chase = 0.85 + 0.15 * sin(t * 2.1 + f32(j) * 1.3);
    // rising spirit fill inside the reliquary bulb
    let fillLevel = mix(-0.95, 0.95, ch);
    let fill = 1.0 - smoothstep(fillLevel - 0.28, fillLevel + 0.12, q.y);
    let fluid = 0.72 + 0.28 * sin(q.x * 5.0 + q.y * 7.0 + t * (1.2 + ch * 1.6) + q.z * 4.0 + f32(j));
    let core = pow(ndv, 2.2);
    var e = c * (0.16 + 0.30 * fill * fluid + 0.55 * core * fill);
    e = e + mix(c, vec3<f32>(1.0, 0.96, 0.88), 0.40) * (0.10 + 0.55 * fill) * core * fluid;
    e = e + c * rim * (0.55 + 0.55 * (fill + focus * 0.5 + matchLead * 0.4));
    e = e + (c * 1.9 + vec3<f32>(1.0, 0.92, 0.80) * 0.55) * pu;
    e = e + c * 0.22 * focus;
    return e * chase;
}

fn haloEmission(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, j: i32) -> vec3<f32> {
    let c = hue(j);
    if (!emitterActive(j)) { return vec3<f32>(0.03, 0.022, 0.012); }
    let ch = emitterCharge(j);
    let pu = emitterPulse(j);
    let focus = emitterFocus(j);
    let pulse = 0.5 + 0.5 * sin(timeNow() * 4.0 + f32(j));
    return c * (0.45 + 1.0 * ch + 1.9 * pu + 0.7 * focus + 0.25 * pulse);
}

fn gateEmission(p: vec3<f32>) -> vec3<f32> {
    let t = timeNow();
    let fl = 0.75 + 0.25 * sin(t * 2.6 + p.x * 8.0);
    return (vec3<f32>(0.62, 0.30, 1.0) * 1.65 + vec3<f32>(1.0, 0.62, 0.30) * 0.55) * fl;
}

fn resRingEmission() -> vec3<f32> {
    let t = timeNow();
    let pulse = 0.6 + 0.4 * sin(t * 7.0);
    return vec3<f32>(1.0, 0.80, 0.36) * (1.2 + 1.0 * pulse) + vec3<f32>(1.0, 0.96, 0.86) * 0.25;
}

fn flameEmission(p: vec3<f32>) -> vec3<f32> {
    var ci = 0;
    var best = 1e9;
    for (var c = 0; c < 3; c = c + 1) {
        let cp = candlePos(c);
        let fp = vec3<f32>(cp.x, candleH(c) + 0.05, cp.z);
        let dd = dot(p - fp, p - fp);
        if (dd < best) { best = dd; ci = c; }
    }
    let cp = candlePos(ci);
    let ch = candleH(ci);
    let lit = candleLit(ci);
    let t = timeNow();
    let sc = 0.55 + 0.45 * lit;
    let base = vec3<f32>(cp.x, ch + 0.020, cp.z);
    let q = p - base;
    let sway = vec2<f32>(0.010 * sin(t * 3.2 + f32(ci) * 1.7), 0.007 * cos(t * 4.1 + f32(ci) * 0.6));
    let hgt = clamp(q.y / (0.160 * sc), 0.0, 1.0);
    let rc = length(q.xz - sway * hgt);
    let radial = rc / (0.029 * sc + 0.0001);
    let core = 1.0 - smoothstep(0.0, 0.95, radial + hgt * 0.60);
    let flick = flameFlick(ci);
    let body = mix(vec3<f32>(1.0, 0.30, 0.04), vec3<f32>(1.0, 0.72, 0.30), core);
    var e = body * (1.45 + 1.55 * core) * flick;
    e = e + vec3<f32>(1.0, 0.95, 0.80) * pow(core, 3.0) * 2.4 * flick;
    e = e + vec3<f32>(0.16, 0.30, 1.0) * (1.0 - smoothstep(0.0, 0.30, hgt)) * 0.40;
    return e;
}

fn backdrop(p: vec3<f32>) -> vec3<f32> {
    let x = p.x;
    let y = p.y;
    let t = timeNow();
    // deep espresso drawing-room glow behind the plinth
    let cg = 1.0 - smoothstep(0.0, 4.0, length(vec2<f32>(x * 0.52, (y - 1.15) * 0.95)));
    var col = mix(vec3<f32>(0.004, 0.0025, 0.002), vec3<f32>(0.048, 0.023, 0.010), cg);
    // warm practical lamp glow upper right-center
    let lamp = 1.0 - smoothstep(0.0, 2.2, length(vec2<f32>((x - 0.8) * 0.55, (y - 1.55) * 0.75)));
    col = col + vec3<f32>(0.15, 0.065, 0.022) * lamp * lamp;
    // cool multi-pane window on the far left
    let wx = abs(x + 3.70);
    let win = (1.0 - smoothstep(0.72, 1.02, wx)) * smoothstep(0.70, 1.00, y) * (1.0 - smoothstep(2.65, 3.05, y));
    let vbar = 1.0 - smoothstep(0.02, 0.06, wx);
    let hbar = 1.0 - smoothstep(0.02, 0.06, abs(y - 1.80));
    let pane = win * (1.0 - 0.85 * max(vbar, hbar));
    col = col + vec3<f32>(0.022, 0.038, 0.052) * pane * (0.8 + 0.2 * sin(x * 9.0));
    // sheer curtain folds at the sides
    let folds = 0.5 + 0.5 * sin(x * 13.0 + 1.2 + sin(y * 2.0) * 0.5);
    let curtL = (1.0 - smoothstep(0.15, 1.20, abs(x + 4.45))) * (1.0 - smoothstep(1.6, 3.8, y));
    let curtR = (1.0 - smoothstep(0.15, 1.20, abs(x - 4.35))) * (1.0 - smoothstep(1.4, 3.6, y));
    col = col + vec3<f32>(0.026, 0.019, 0.014) * folds * (curtL + curtR);
    // wainscot rail line
    col = col + vec3<f32>(0.028, 0.019, 0.013) * (1.0 - smoothstep(0.0, 0.05, abs(y - 0.98)));
    // soft diagonal light shafts descending from the window
    let beamCoord = x * 0.85 + y * 0.55;
    let beam = pow(0.5 + 0.5 * sin(beamCoord * 2.4 + 0.8), 4.0);
    let beamMask = (1.0 - smoothstep(1.5, 4.4, length(vec2<f32>(x * 0.7 + 1.2, y - 1.7)))) * smoothstep(0.1, 0.9, y);
    col = col + vec3<f32>(0.038, 0.048, 0.053) * beam * beamMask * 0.7;
    // layered bokeh practical lights
    for (var i = 0; i < 14; i = i + 1) {
        let fi = f32(i);
        let hx = fract(sin(fi * 12.9898 + 4.1) * 43758.5453);
        let hy = fract(sin(fi * 78.233 + 1.7) * 43758.5453);
        let hr = fract(sin(fi * 3.17 + 9.2) * 43758.5453);
        let bc = vec2<f32>((hx - 0.5) * 10.4 + 0.2, 0.55 + hy * 2.35);
        let rad = 0.060 + hr * 0.16;
        let dd = length(p.xy - bc);
        let disc = 1.0 - smoothstep(rad * 0.74, rad, dd);
        let rim = smoothstep(rad * 0.52, rad * 0.88, dd) * disc;
        var lc = vec3<f32>(1.0, 0.58, 0.24);
        if (i == 1 || i == 5) { lc = vec3<f32>(1.0, 0.14, 0.22); }
        if (i == 2 || i == 7) { lc = vec3<f32>(0.09, 0.74, 0.60); }
        if (i == 3 || i == 8) { lc = vec3<f32>(0.50, 0.28, 1.0); }
        if (i == 4 || i == 9) { lc = vec3<f32>(1.0, 0.82, 0.50); }
        if (i == 10 || i == 11) { lc = vec3<f32>(1.0, 0.36, 0.14); }
        if (i == 12 || i == 13) { lc = vec3<f32>(1.0, 0.70, 0.34); }
        let inten = 0.48 + 0.52 * fract(sin(fi * 5.31 + 2.7) * 43758.5453);
        let tw = 0.88 + 0.12 * sin(t * (1.2 + hr * 1.8) + fi * 2.1);
        col = col + lc * (disc * 0.55 + rim * 0.40) * inten * tw;
    }
    return col;
}

fn nearestEmitterHead(p: vec3<f32>) -> i32 {
    var best = 1e9;
    var cj = 0;
    for (var j = 0; j < 5; j = j + 1) {
        let ep = emitterPos(j);
        let q = p - vec3<f32>(ep.x, 0.235, ep.z);
        let dd = dot(q, q);
        if (dd < best) { best = dd; cj = j; }
    }
    return cj;
}

fn nearestEmitterRing(p: vec3<f32>) -> i32 {
    var best = 1e9;
    var cj = 0;
    for (var j = 0; j < 5; j = j + 1) {
        let ep = emitterPos(j);
        let q = p - vec3<f32>(ep.x, 0.235, ep.z);
        let dd = q.x * q.x + (q.y * 3.0) * (q.y * 3.0) + q.z * q.z;
        if (dd < best) { best = dd; cj = j; }
    }
    return cj;
}

fn nearestOrb(p: vec3<f32>) -> i32 {
    var best = 1e9;
    var bi = 0;
    let n = orbCount();
    for (var i = 0; i < MAX_ORBS; i = i + 1) {
        if (i >= n) { break; }
        let o = F.orbs[i];
        let dd = dot(p - o.pos.xyz, p - o.pos.xyz);
        if (dd < best) { best = dd; bi = i; }
    }
    return bi;
}

fn emissiveColor(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, mat: i32) -> vec3<f32> {
    if (mat == 3) { return ghostEmission(p, n, rd); }
    if (mat == 5) { return shadeOrb(p, n, rd, nearestOrb(p)); }
    if (mat == 6) { return emitterEmission(p, n, rd, nearestEmitterHead(p)); }
    if (mat == 7) { return haloEmission(p, n, rd, nearestEmitterRing(p)); }
    if (mat == 9) { return flameEmission(p); }
    if (mat == 10) { return backdrop(p); }
    if (mat == 11) { return gateEmission(p); }
    if (mat == 12) { return vec3<f32>(0.015, 0.010, 0.008); }
    if (mat == 13) { return resRingEmission(); }
    return vec3<f32>(0.0);
}

fn shadeCheap(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, mat: i32, shadows: bool) -> vec3<f32> {
    if (mat == 2) { return vec3<f32>(0.0); }
    if (mat == 3 || mat == 5 || mat == 6 || mat == 7 || mat == 9 || mat == 10 || mat == 11 || mat == 12 || mat == 13) {
        return emissiveColor(p, n, rd, mat);
    }
    let v = -rd;
    let mm = getMat(p, mat);
    let f0 = mix(vec3<f32>(0.04), mm.alb, mm.metal);
    let ao = calcAO(p, n);
    var col = mm.alb * ambientCol() * (0.35 + 0.65 * ao);

    // warm key light with soft shadow
    let lk = keyDir();
    let ndl = max(dot(n, lk), 0.0);
    var sh = 1.0;
    if (shadows && ndl > 0.0) { sh = softShadow(p + n * 0.012, lk); }
    let kc = keyCol();
    col = col + mm.alb * (1.0 - mm.metal) / PI * ndl * sh * kc * (0.45 + 0.55 * ao);
    col = col + ggx(n, v, lk, f0, mm.rough) * kc * sh;

    // cool rim directional light (gentler on wax so it stays creamy)
    let lr = rimDir();
    let ndr = max(dot(n, lr), 0.0);
    let rc = rimCol() * select(1.0, 0.35, mat == 8);
    col = col + mm.alb * (1.0 - mm.metal) / PI * ndr * rc * (0.5 + 0.5 * ao);
    col = col + ggx(n, v, lr, f0, mm.rough) * rc;

    // environment reflection
    let r0 = reflect(rd, n);
    let rN = normalizeSafe(r0 + vec3<f32>(vnoise(p.x * 23.0 + p.z * 11.0) - 0.5, 0.0, vnoise(p.z * 19.0 + p.y * 13.0) - 0.5) * (0.05 + 0.22 * mm.rough));
    let env = envColor(select(rN, r0, mm.metal < 0.5));
    col = col + env * mix(vec3<f32>(0.04), mm.alb, mm.metal) * (1.0 - mm.rough * 0.5) * (0.35 + 0.65 * ao);

    // candle practicals
    for (var c = 0; c < 3; c = c + 1) {
        let lit = candleLit(c);
        if (lit > 0.02) {
            let cp = candlePos(c);
            let lp = vec3<f32>(cp.x, candleH(c) + 0.075, cp.z);
            let flick = flameFlick(c);
            let lc = vec3<f32>(1.0, 0.50, 0.17) * (1.9 * flick * lit);
            col = col + pointSpec(p, n, v, lp, lc, 1.6, f0, mm.rough) * 0.85;
            let dl = lp - p;
            let d2 = max(dot(dl, dl), 0.02);
            let l = dl / sqrt(d2);
            let atten = lc / (1.0 + d2 * 1.9);
            col = col + mm.alb * (1.0 - mm.metal) * max(dot(n, l), 0.0) * atten * 0.14;
        }
    }

    // ghost glow as a practical light
    let mood = F.h1.z;
    let pop = F.h5.z;
    let gp = vec3<f32>(0.0, 0.62, 0.02);
    let gc = ghostColor() * (0.55 + 0.55 * mood + 0.40 * pop + 0.30 * F.h1.w) * 1.45;
    col = col + pointSpec(p, n, v, gp, gc, 1.4, f0, mm.rough) * 0.9;
    let dg = gp - p;
    let d2g = max(dot(dg, dg), 0.02);
    col = col + mm.alb * (1.0 - mm.metal) * max(dot(n, dg / sqrt(d2g)), 0.0) * gc * 0.16 / (1.0 + d2g * 1.8);

    // colored local lights from orbs
    let count = orbCount();
    for (var i = 0; i < MAX_ORBS; i = i + 1) {
        if (i >= count) { break; }
        let o = F.orbs[i];
        if (o.pos.w < 0.001) { continue; }
        let dl = o.pos.xyz - p;
        let d2 = dot(dl, dl);
        if (d2 > 12.0) { continue; }
        let d2s = max(d2, 0.025);
        let l = dl / sqrt(d2s);
        var oc = hue(i32(o.info.x + 0.5));
        let zv = i32(o.info.z + 0.5);
        let okind = zv & 7;
        if (okind == 3) { oc = C_GOLD; }
        if (okind == 1) { oc = oc * 0.45; }
        if (okind == 4) { oc = oc * 1.8; }
        if (o.info.w > 0.5) { oc = mix(oc, C_GOLD, 0.45); }
        if (orbIsRes(o.info.w)) { oc = vec3<f32>(1.0, 0.82, 0.45) * 1.6; }
        oc = oc * (0.9 + 1.1 * o.info.y);
        let atten = oc / (1.0 + d2s * 3.6);
        let ndl2 = max(dot(n, l), 0.0);
        col = col + mm.alb * (1.0 - mm.metal) * ndl2 * atten * 0.80;
        col = col + ggx(n, v, l, f0, mm.rough) * atten * 0.34;
    }

    // emitter colored practicals
    for (var j = 0; j < 5; j = j + 1) {
        if (!emitterActive(j)) { continue; }
        let ep = emitterPos(j);
        let lp = vec3<f32>(ep.x, 0.235, ep.z);
        let ch = emitterCharge(j);
        let pu = emitterPulse(j);
        let focus = emitterFocus(j);
        let lc = hue(j) * (0.55 + 0.55 * ch + 1.3 * pu + 0.55 * focus) * 0.75;
        let dl = lp - p;
        let d2 = max(dot(dl, dl), 0.02);
        let l = dl / sqrt(d2);
        let atten = lc / (1.0 + d2 * 3.6);
        col = col + mm.alb * (1.0 - mm.metal) * max(dot(n, l), 0.0) * atten * 0.42;
        col = col + ggx(n, v, l, f0, mm.rough) * atten * 0.14;
    }

    // subsurface wax glow near the flame
    if (mat == 8) {
        var ci = 0;
        var bd = 1e9;
        for (var c = 0; c < 3; c = c + 1) {
            let cp = candlePos(c);
            let dx = p.x - cp.x;
            let dz = p.z - cp.z;
            let dy = p.y - candleH(c);
            let dd = dx * dx + dz * dz + dy * dy;
            if (dd < bd) { bd = dd; ci = c; }
        }
        let ch = candleH(ci);
        let lit = candleLit(ci);
        let cp = candlePos(ci);
        let topness = smoothstep(ch - 0.24, ch, p.y);
        let sss = (0.22 + 0.78 * topness) * (0.6 + 0.4 * ao);
        let topGlow = smoothstep(ch - 0.055, ch, p.y) * (1.0 - smoothstep(0.01, 0.08, length(p.xz - vec2<f32>(cp.x, cp.z))));
        col = col + vec3<f32>(1.0, 0.42, 0.13) * (0.14 + 0.34 * sss) * (0.4 + 0.6 * lit);
        col = col + mm.alb * vec3<f32>(1.0, 0.72, 0.40) * sss * 0.20 * (0.4 + 0.6 * lit);
        col = col + vec3<f32>(1.0, 0.58, 0.22) * topGlow * 0.55 * lit;
    }

    // table contact shadows & AO under objects
    if (mat == 0) {
        var occ = 0.0;
        occ = max(occ, (1.0 - smoothstep(0.54, 0.98, length(p.xz))) * 0.72);
        for (var j = 0; j < 5; j = j + 1) {
            let ep = emitterPos(j);
            let dd = length(p.xz - vec2<f32>(ep.x, ep.z));
            occ = max(occ, (1.0 - smoothstep(0.11, 0.36, dd)) * 0.78);
        }
        for (var c = 0; c < 3; c = c + 1) {
            let cp = candlePos(c);
            let dd = length(p.xz - vec2<f32>(cp.x, cp.z));
            occ = max(occ, (1.0 - smoothstep(0.09, 0.30, dd)) * 0.72);
        }
        let rr = length(p.xz);
        occ = max(occ, (1.0 - smoothstep(0.0, 0.11, abs(rr - 1.45))) * 0.24);
        occ = max(occ, (1.0 - smoothstep(0.0, 0.09, abs(rr - 1.03))) * 0.22);
        col = col * (1.0 - 0.72 * occ);
    }
    return col;
}

fn shadeGlass(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> vec3<f32> {
    let v = -rd;
    let ndv = max(dot(n, v), 0.0);
    let fres = 0.045 + 0.955 * pow(1.0 - ndv, 5.0);
    let refl = envColor(reflect(rd, n));
    let hk = normalizeSafe(keyDir() - rd);
    let glint = pow(max(dot(n, hk), 0.0), 420.0) * keyCol() * 2.6;
    let hk2 = normalizeSafe(rimDir() - rd);
    let glint2 = pow(max(dot(n, hk2), 0.0), 90.0) * vec3<f32>(0.62, 0.84, 1.0) * 0.7;
    let hr = normalizeSafe(normalizeSafe(vec3<f32>(-0.55, 0.45, 0.70)) - rd);
    let streak = pow(max(dot(n, hr), 0.0), 110.0) * vec3<f32>(0.92, 0.96, 1.0) * 0.30;
    let gdir = normalizeSafe(vec3<f32>(0.0, 0.66, 0.0) - p);
    let glint3 = pow(max(dot(n, normalizeSafe(gdir - rd)), 0.0), 160.0) * ghostColor() * (0.4 + 0.7 * F.h1.z) * 0.7;

    // refraction into the cloche (short cheap march through the interior)
    var rdir = refract(rd, n, 0.69);
    if (dot(rdir, rdir) < 0.001) { rdir = rd; }
    rdir = normalizeSafe(rdir);
    let trans = march(p + rdir * 0.06, rdir, false, 5.0, 24);
    var inner = envColor(rdir) * 0.45;
    if (trans.y >= 0.0) {
        let hp = p + rdir * (0.06 + trans.x);
        let hn = calcNormal(hp, false);
        inner = shadeCheap(hp, hn, rdir, i32(trans.y), false);
    }
    let tint = vec3<f32>(0.95, 0.992, 0.98);
    let thick = 1.0 - ndv;
    var col = (inner * 1.10 + vec3<f32>(0.014, 0.017, 0.020)) * tint * (1.0 - 0.15 * thick * thick);
    col = mix(col, refl * vec3<f32>(1.0, 0.94, 0.86) * 0.82, clamp(fres * 0.48 + 0.055, 0.0, 0.80));
    col = col + glint * 0.9 + glint2 * 0.55 + streak * 0.5 + glint3;
    // condensation fades near the base
    let cond = (1.0 - smoothstep(0.16, 0.34, p.y)) * smoothstep(0.5, 0.9, vnoise2(vec2<f32>(p.x * 16.0, p.z * 16.0 + 4.0)));
    col = col + vec3<f32>(0.75, 0.82, 0.86) * cond * 0.07 * (0.5 + 0.5 * fres);
    // thick-glass edge glow
    col = col + vec3<f32>(0.75, 0.88, 0.90) * pow(1.0 - ndv, 4.0) * 0.16;
    return col;
}

fn shadePrimary(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, mat: i32, t: f32) -> vec3<f32> {
    if (mat == 2) { return shadeGlass(p, n, rd); }
    if (mat == 3) { return ghostEmission(p, n, rd); }
    if (mat == 5) { return shadeOrb(p, n, rd, nearestOrb(p)); }
    if (mat == 6) {
        let cj = nearestEmitterHead(p);
        let v = -rd;
        let ndv = max(dot(n, v), 0.0);
        let rim = pow(1.0 - ndv, 2.6);
        let fres = 0.045 + 0.955 * pow(1.0 - ndv, 5.0);
        let c = hue(cj);
        let on = emitterActive(cj);
        var col = emitterEmission(p, n, rd, cj);
        if (on) {
            col = col + envColor(reflect(rd, n)) * fres * 0.9;
        } else {
            col = col + envColor(reflect(rd, n)) * (0.05 + fres * 0.7);
        }
        let hk = normalizeSafe(keyDir() - rd);
        col = col + keyCol() * pow(max(dot(n, hk), 0.0), 220.0) * 1.3;
        col = col + c * rim * 0.55 * select(0.25, 1.0, on);
        return col;
    }
    if (mat == 7) {
        let cj = nearestEmitterRing(p);
        return haloEmission(p, n, rd, cj) + envColor(reflect(rd, n)) * 0.15;
    }
    if (mat == 9) { return flameEmission(p); }
    if (mat == 10) { return backdrop(p); }
    if (mat == 11) { return gateEmission(p); }
    if (mat == 12) { return vec3<f32>(0.02, 0.014, 0.010); }
    if (mat == 13) { return resRingEmission(); }

    var col = shadeCheap(p, n, rd, mat, true);
    if (mat == 0) {
        let v = -rd;
        let ndv = max(dot(n, v), 0.0);
        let fres = 0.035 + 0.965 * pow(1.0 - ndv, 5.0);
        let grainR = vnoise2(vec2<f32>(p.x * 42.0 + p.z * 17.0, p.z * 38.0 + p.x * 13.0));
        var r = reflect(rd, n);
        let jit = vec3<f32>(vnoise(p.x * 31.0 + p.z * 9.0) - 0.5, 0.0, vnoise(p.z * 29.0 + p.x * 11.0) - 0.5) * (0.008 + 0.012 * grainR);
        r = normalizeSafe(r + jit);
        r = normalizeSafe(vec3<f32>(r.x, max(r.y, 0.04), r.z));
        let ro = p + n * 0.008;
        let rh = march(ro, r, false, 3.4, 26);
        let gloss = 0.58 + 0.08 * grainR;
        if (rh.y >= 0.0) {
            let rp = ro + r * rh.x;
            let rn = calcNormal(rp, false);
            let rc = shadeCheap(rp, rn, r, i32(rh.y), false);
            col = mix(col, rc, clamp((0.045 + 0.50 * fres) * gloss, 0.0, 0.70));
        } else {
            col = mix(col, envColor(r) * 0.50, clamp((0.03 + 0.30 * fres) * gloss, 0.0, 0.45));
        }
        // analytic varnish reflections of luminous elements
        let count = orbCount();
        for (var i = 0; i < MAX_ORBS; i = i + 1) {
            if (i >= count) { break; }
            let o = F.orbs[i];
            if (o.pos.w < 0.001) { continue; }
            let oc = o.pos.xyz - ro;
            let tc = dot(oc, r);
            if (tc > 0.0) {
                let d2 = dot(oc, oc) - tc * tc;
                let rad = o.pos.w * 1.35;
                let hit = 1.0 - smoothstep(rad * 0.35, rad, sqrt(max(d2, 0.0)));
                if (hit > 0.001) {
                    var lc = hue(i32(o.info.x + 0.5));
                    let zv = i32(o.info.z + 0.5);
                    let ok2 = zv & 7;
                    if (ok2 == 3) { lc = C_GOLD; }
                    if (ok2 == 1) { lc = lc * 0.5; }
                    if (o.info.w > 0.5) { lc = mix(lc, C_GOLD, 0.5); }
                    if (orbIsRes(o.info.w)) { lc = vec3<f32>(1.0, 0.82, 0.42) * 1.6; }
                    col = col + lc * hit * (0.35 + 0.9 * o.info.y) * (0.18 + 0.55 * fres) * gloss;
                }
            }
        }
        for (var c = 0; c < 3; c = c + 1) {
            let lit = candleLit(c);
            if (lit < 0.05) { continue; }
            let cp = candlePos(c);
            let fp = vec3<f32>(cp.x, candleH(c) + 0.085, cp.z);
            let oc = fp - ro;
            let tc = dot(oc, r);
            if (tc > 0.0) {
                let d2 = dot(oc, oc) - tc * tc;
                let hit = 1.0 - smoothstep(0.012, 0.075, sqrt(max(d2, 0.0)));
                let flick = flameFlick(c);
                col = col + vec3<f32>(1.0, 0.52, 0.18) * hit * (1.5 * flick * lit) * (0.12 + 0.5 * fres) * gloss;
            }
        }
        for (var j = 0; j < 5; j = j + 1) {
            if (!emitterActive(j)) { continue; }
            let ep = emitterPos(j);
            let hp = vec3<f32>(ep.x, 0.235, ep.z);
            let oc = hp - ro;
            let tc = dot(oc, r);
            if (tc > 0.0) {
                let d2 = dot(oc, oc) - tc * tc;
                let hit = 1.0 - smoothstep(0.015, 0.10, sqrt(max(d2, 0.0)));
                let lc = hue(j) * (0.5 + 0.5 * emitterCharge(j) + 1.5 * emitterPulse(j));
                col = col + lc * hit * (0.10 + 0.45 * fres) * gloss;
            }
        }
    }
    if (mat == 1 || mat == 4) {
        let hk = normalizeSafe(keyDir() - rd);
        let g = pow(max(dot(n, hk), 0.0), 180.0);
        col = col + keyCol() * g * 0.8;
    }
    return col;
}

// ---------------------------------------------------------------- air glow & dust

fn halo(ro: vec3<f32>, rd: vec3<f32>, lp: vec3<f32>, lc: vec3<f32>, k: f32, sceneDepth: f32) -> vec3<f32> {
    let oc = lp - ro;
    let tc = dot(oc, rd);
    let tcl = max(tc, 0.0);
    let d2 = max(dot(oc, oc) - tc * tc, 0.0);
    let vis = smoothstep(-0.04, 0.10, sceneDepth - tc);
    return lc * (1.0 / (1.0 + d2 * k)) * exp(-tcl * 0.15) * vis;
}

fn dustMotes(uv: vec2<f32>, aspect: f32, t: f32) -> vec3<f32> {
    var acc = vec3<f32>(0.0);
    let asp = vec2<f32>(aspect, 1.0);
    for (var layer = 0; layer < 3; layer = layer + 1) {
        let fl = f32(layer);
        let sc = 5.0 + fl * 2.5;
        let drift = vec2<f32>(t * (0.016 + 0.008 * fl), -t * (0.011 + 0.005 * fl) + fl * 0.37);
        let p = uv * asp * sc + drift;
        let cell = floor(p);
        let f = fract(p) - 0.5;
        let h1 = hash2(cell + vec2<f32>(fl * 13.1, 7.7));
        let h2 = hash2(cell * 1.7 + vec2<f32>(3.1, fl * 5.3));
        if (h1 > 0.70) {
            let off = (vec2<f32>(h2, fract(h1 * 37.7)) - 0.5) * 0.55;
            let d = length(f - off);
            let rad = 0.012 + 0.028 * fract(h1 * 91.3);
            let m = 1.0 - smoothstep(rad * 0.35, rad * 1.4, d);
            let twk = 0.55 + 0.45 * sin(t * (1.5 + 2.0 * h2) + h1 * 40.0);
            acc = acc + vec3<f32>(1.0, 0.82, 0.55) * m * m * (0.05 + 0.07 * h2) * twk;
        }
    }
    return acc;
}

@fragment
fn fs_main(in: VOut) -> @location(0) vec4<f32> {
    let uv = in.pos.xy / F.h0.zw;
    let aspect = F.h0.y;
    let t = timeNow();

    // Shared camera rig (REFINEMENT_V2 §2)
    let land = smoothstep(0.95, 1.35, aspect);
    let baseRo = mix(vec3<f32>(0.0, 5.30, 4.00), vec3<f32>(0.0, 1.80, 4.25), land);
    let baseTa = mix(vec3<f32>(0.0, 0.18, 0.42), vec3<f32>(0.0, 0.32, 0.30), land);
    let focal = mix(1.36, 2.75, land);
    let par = vec3<f32>(F.h9.x * 0.22, F.h9.y * 0.10, 0.0);
    let roPar = baseRo + par;
    let taPar = baseTa + par * 0.55;
    let shv = vec3<f32>(sin(t * 73.0), cos(t * 91.0), 0.0) * (0.045 * F.h9.z);
    var ro = roPar + shv;
    var ta = taPar + shv;
    ro = ro + (ta - ro) * (0.22 * F.h9.w);

    let p = vec2<f32>((uv.x * 2.0 - 1.0) * aspect, 1.0 - uv.y * 2.0);
    let fw = normalizeSafe(ta - ro);
    let rt = normalizeSafe(cross(fw, vec3<f32>(0.0, 1.0, 0.0)));
    let up = cross(rt, fw);
    let rd = normalizeSafe(fw * focal + rt * p.x + up * p.y);

    var col = vec3<f32>(0.0);
    var depth = 14.0;
    let h = march(ro, rd, true, 16.0, 92);
    if (h.y >= 0.0) {
        let hp = ro + rd * h.x;
        let hn = calcNormal(hp, true);
        col = shadePrimary(hp, hn, rd, i32(h.y), h.x);
        depth = select(h.x, 14.0, i32(h.y) == 10);
    } else {
        col = envColor(rd) * 0.25 + vec3<f32>(0.006, 0.005, 0.004);
    }

    // --- air glow around luminous elements
    var glow = vec3<f32>(0.0);
    let count = orbCount();
    for (var i = 0; i < MAX_ORBS; i = i + 1) {
        if (i >= count) { break; }
        let o = F.orbs[i];
        if (o.pos.w > 0.001) {
            let zv = i32(o.info.z + 0.5);
            let ok = zv & 7;
            var hc = hue(i32(o.info.x + 0.5)) * 0.55;
            if (ok == 3) { hc = C_GOLD * 0.85; }
            if (ok == 1) { hc = hc * 0.42; }
            if (ok == 2) { hc = mix(hc, C_GOLD, 0.35) * 1.15; }
            if (ok == 4) { hc = hc * 1.6; }
            let isLeadO = o.info.w > 0.5;
            if (isLeadO) { hc = hc + C_GOLD * 0.35; }
            let res = orbIsRes(o.info.w);
            if (res) { hc = vec3<f32>(1.0, 0.80, 0.40) * 1.6; }
            glow = glow + halo(ro, rd, o.pos.xyz, hc * (1.25 + 1.4 * o.info.y), 42.0, depth) * select(1.0, 1.45, isLeadO);
            if (res) {
                let hp2 = 0.65 + 0.35 * sin(t * 7.0);
                glow = glow + halo(ro, rd, o.pos.xyz, C_GOLD * (1.5 * hp2), 14.0, depth);
            }
        }
    }
    let mood = F.h1.z;
    let pop = F.h5.z;
    let flash = F.h1.w;
    let wg = clamp(F.h8.z, 0.0, 1.0);
    let ghc = ghostColor() * (0.55 + 0.70 * mood + 0.50 * flash + 0.35 * pop + 0.40 * wg);
    glow = glow + halo(ro, rd, vec3<f32>(0.0, 0.62, 0.0), ghc, 34.0, depth) * 1.15;
    glow = glow + halo(ro, rd, vec3<f32>(0.0, 0.70, 0.02), mix(ghostColor(), C_GOLD, 0.5 * wg) * (0.7 + 0.5 * pop), 130.0, depth) * 0.8;
    if (wg > 0.01) {
        glow = glow + halo(ro, rd, vec3<f32>(0.0, 0.64, 0.0), C_GOLD * (0.55 * wg), 10.0, depth);
    }
    for (var c = 0; c < 3; c = c + 1) {
        let lit = candleLit(c);
        if (lit > 0.02) {
            let cp = candlePos(c);
            let fp = vec3<f32>(cp.x, candleH(c) + 0.095, cp.z);
            let flick = flameFlick(c);
            glow = glow + halo(ro, rd, fp, vec3<f32>(1.0, 0.50, 0.18) * (0.72 * flick * lit), 46.0, depth);
            glow = glow + halo(ro, rd, fp, vec3<f32>(1.0, 0.76, 0.40) * (0.42 * lit), 150.0, depth);
        }
    }
    for (var j = 0; j < 5; j = j + 1) {
        if (!emitterActive(j)) { continue; }
        let ep = emitterPos(j);
        let ch = emitterCharge(j);
        let pu = emitterPulse(j);
        let focus = emitterFocus(j);
    let boost = 0.42 + 0.55 * ch + 1.35 * pu + 0.55 * focus;
    glow = glow + halo(ro, rd, vec3<f32>(ep.x, 0.235, ep.z), hue(j) * boost, 52.0, depth);
    }
    // veil gate auras
    let gateA = 0.0872665;
    let gflick = 0.75 + 0.25 * sin(t * 2.6);
    let gcol = (vec3<f32>(0.62, 0.30, 1.0) + vec3<f32>(1.0, 0.62, 0.30) * 0.35) * 0.70 * gflick;
    glow = glow + halo(ro, rd, vec3<f32>(1.45 * cos(gateA), 0.25, 1.45 * sin(gateA)), gcol, 80.0, depth);
    glow = glow + halo(ro, rd, vec3<f32>(1.03 * cos(gateA), 0.19, 1.03 * sin(gateA)), gcol * 0.8, 100.0, depth);
    // floating spirit motes drifting inside the bell jar (aura around the ghost)
    for (var m = 0; m < 6; m = m + 1) {
        let fm = f32(m);
        let a = t * (0.32 + 0.06 * fm) + fm * 1.05;
        let rad = 0.17 + 0.10 * fract(sin(fm * 3.1 + 0.7) * 437.58);
        let my = 0.30 + 0.44 * fract(sin(fm * 7.7 + 1.3) * 437.58) + 0.025 * sin(t * 1.2 + fm);
        let mp = vec3<f32>(cos(a) * rad, my, sin(a) * rad);
        let tw = 0.55 + 0.45 * sin(t * (1.8 + fm * 0.4) + fm * 2.3);
        glow = glow + halo(ro, rd, mp, ghostColor() * (0.5 + 0.5 * tw) * (0.75 + 0.35 * mood), 650.0, 14.0) * 0.85;
    }
    col = col + glow * 0.064;

    // --- soft light shafts in the air (from upper left)
    let sh = pow(0.5 + 0.5 * sin((uv.x * aspect * 0.9 + uv.y * 0.55) * 3.8 + 0.8), 5.0);
    let shMask = (1.0 - smoothstep(0.25, 0.95, uv.y)) * smoothstep(-0.05, 0.35, 0.55 - uv.x);
    col = col + vec3<f32>(0.048, 0.060, 0.068) * sh * shMask * 0.14;

    // --- drifting dust motes catching the light
    col = col + dustMotes(uv, aspect, t) * (0.75 + 0.55 * flash + 0.35 * mood);

    return vec4<f32>(max(col, vec3<f32>(0.0)), depth);
}
