// Spectral Sort — game scene pass (raymarched, WGSL).
// Look 01: Séance Table — macro product photography.
// Writes linear HDR radiance in rgb and ray distance in alpha.
// UBO v3 (1264 bytes): header h0..h10 + orbs[32] at byte offset 176, stride 32
// + two shockwave FX slots at byte offsets 1200 and 1232.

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
    h10: vec4<f32>,  // resFlash, burst, 0, chapter (0..11; post only)
    orbs: array<OrbU, 32>,
    fx0: vec4<f32>,  // shockwave slot 0: centre xyz, ring radius
    fx1: vec4<f32>,  // slot 0 info: hue, age 0..1, strength, kind
    fx2: vec4<f32>,  // shockwave slot 1: centre xyz, ring radius
    fx3: vec4<f32>,  // slot 1 info
    post0: vec4<f32>,  // temporal jitter x/y in px, frame index, historyValid
    curView: vec4<f32>, // viewZ, shiftX frac, shiftY frac, 0
    prevView: vec4<f32>, // prevViewZ, prevShiftX frac, prevShiftY frac, 0
    prevJitter: vec4<f32>, // prevJitter x/y px, dt, halfFloatMotion flag
    prevOrbs: array<OrbU, 32>,
};

@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var plateTex: texture_2d<f32>;
@group(0) @binding(2) var plateSamp: sampler;
@group(0) @binding(3) var hdriTex: texture_2d<f32>;
@group(0) @binding(4) var hdriSamp: sampler;
@group(0) @binding(5) var pbrTex: texture_2d<f32>;
@group(0) @binding(6) var pbrSamp: sampler;

// Five strongly separated jewel hues: amber-gold, deep teal, royal violet,
// crimson-rose and cool pearl silver-blue (no cream/pink collapse).
const C_AMBER: vec3<f32> = vec3<f32>(1.00, 0.48, 0.045);
const C_TEAL: vec3<f32> = vec3<f32>(0.015, 0.66, 0.50);
const C_VIOLET: vec3<f32> = vec3<f32>(0.40, 0.12, 0.94);
const C_CRIMSON: vec3<f32> = vec3<f32>(0.88, 0.035, 0.11);
const C_BONE: vec3<f32> = vec3<f32>(0.52, 0.70, 0.90);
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

// ---------------------------------------------------------------- adaptive quality tiers
// UBO h10.w (byte offset 172) carries the renderer's adaptive quality (0.08..1.0).
// q <= 0 (unwritten / default) or NaN means full quality. Lower tiers shrink every
// heavy bounded loop via dynamic caps while keeping the same shading equations, so
// brightness, hue and layout stay stable across tiers (no popping). Tiers 4 and 5
// are phone fallbacks (0.14 MP and 0.075 MP targets); tier 5 also drops AO/shadow
// mapScene taps and uses the minimum primary step cap so older phones hold 60 fps.
fn qualityLevel() -> f32 {
    let q = F.h10.w;
    if (q > 0.0) { return clamp(q, 0.08, 1.0); }
    return 1.0;
}

// 0 = full (q >= 0.85), 1 = q < 0.85, 2 = q < 0.65, 3 = q < 0.45,
// 4 = q < 0.25 (0.14 MP), 5 = q < 0.15 (0.075 MP emergency)
fn qualityTier() -> i32 {
    let q = qualityLevel();
    if (q < 0.15) { return 5; }
    if (q < 0.25) { return 4; }
    if (q < 0.45) { return 3; }
    if (q < 0.65) { return 2; }
    if (q < 0.85) { return 1; }
    return 0;
}

// primary raymarch step cap: 64 / 56 / 48 / 40 / 30 / 22. Analytic orb hits and
// the skipped primary ghost SDF free up enough work to keep the upper tiers rich;
// the emergency tiers lean on the reduced target and conservative strides.
fn qPrimarySteps() -> i32 {
    let t = qualityTier();
    if (t >= 5) { return 22; }
    if (t == 4) { return 30; }
    if (t == 3) { return 40; }
    if (t == 2) { return 48; }
    if (t == 1) { return 56; }
    return 64;
}

// sphere-trace step length factor: never >1 so reduced step caps cannot
// overshoot the track channel or ghost silhouette (prevents holes at low q).
fn qMarchScale() -> f32 {
    let t = qualityTier();
    if (t >= 4) { return 0.98; }
    if (t == 3) { return 0.97; }
    if (t == 2) { return 0.95; }
    if (t == 1) { return 0.92; }
    return 0.90;
}

// cloche interior refraction steps: 14 / 12 / 10 / 8 / 10 / 8. The floors keep
// the veiled apparition and its folded sleeves readable through glass; the
// cloche covers a small screen area so 8-10 steps are cheap at low resolution.
fn qClocheSteps() -> i32 {
    let t = qualityTier();
    if (t >= 5) { return 8; }
    if (t == 4) { return 10; }
    if (t == 3) { return 8; }
    if (t == 2) { return 10; }
    if (t == 1) { return 12; }
    return 14;
}

// flame volumetric samples (constant total integration length): 8 / 6 / 4 / 3 / 2 / 1
fn qFlameSteps() -> i32 {
    let t = qualityTier();
    if (t >= 5) { return 1; }
    if (t == 4) { return 2; }
    if (t == 3) { return 3; }
    if (t == 2) { return 4; }
    if (t == 1) { return 6; }
    return 8;
}

// soft shadow steps: high quality for the one-time HDR lightmap bake,
// thinning only if an interactive preview forces a lower quality tier.
// 8 / 6 / 4 / 3 / 2 / 0.
fn qShadowSteps() -> i32 {
    let t = qualityTier();
    if (t >= 5) { return 0; }
    if (t == 4) { return 2; }
    if (t == 3) { return 3; }
    if (t == 2) { return 4; }
    if (t == 1) { return 6; }
    return 8;
}

// Multi-scale contact AO tap count (with weight gain to preserve darkening):
// 5 / 4 / 3 / 2 / 1 / 0. The bake uses the full near/mid/far contact stack.
fn qAoSamples() -> i32 {
    let t = qualityTier();
    if (t >= 5) { return 0; }
    if (t == 4) { return 1; }
    if (t == 3) { return 2; }
    if (t == 2) { return 3; }
    if (t == 1) { return 4; }
    return 5;
}

fn qAoGain() -> f32 {
    let t = qualityTier();
    if (t >= 5) { return 2.30; }
    if (t == 4) { return 1.95; }
    if (t == 3) { return 1.85; }
    if (t == 2) { return 1.55; }
    if (t == 1) { return 1.28; }
    return 1.08;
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

fn hash3(p: vec3<f32>) -> f32 {
    return fract(sin(dot(p, vec3<f32>(127.1, 311.7, 74.7))) * 43758.5453);
}

fn vnoise3(p: vec3<f32>) -> f32 {
    let i = floor(p);
    let f = fract(p);
    let u = f * f * (3.0 - 2.0 * f);
    let n000 = hash3(i);
    let n100 = hash3(i + vec3<f32>(1.0, 0.0, 0.0));
    let n010 = hash3(i + vec3<f32>(0.0, 1.0, 0.0));
    let n110 = hash3(i + vec3<f32>(1.0, 1.0, 0.0));
    let n001 = hash3(i + vec3<f32>(0.0, 0.0, 1.0));
    let n101 = hash3(i + vec3<f32>(1.0, 0.0, 1.0));
    let n011 = hash3(i + vec3<f32>(0.0, 1.0, 1.0));
    let n111 = hash3(i + vec3<f32>(1.0, 1.0, 1.0));
    let nx00 = mix(n000, n100, u.x);
    let nx10 = mix(n010, n110, u.x);
    let nx01 = mix(n001, n101, u.x);
    let nx11 = mix(n011, n111, u.x);
    return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}

// smooth 2D polar helpers used by engraved table inlay and prop detailing
fn polyMask(d: f32, w: f32) -> f32 {
    return 1.0 - smoothstep(0.0, w, abs(d));
}

// Flat-topped rail band with a soft anti-aliased shoulder: keeps the thin
// inlaid rails continuous at low scene resolution instead of shimmering.
fn trackBand(d: f32, halfW: f32, feather: f32) -> f32 {
    return 1.0 - smoothstep(halfW, halfW + feather, abs(d));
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

fn smax(a: f32, b: f32, k: f32) -> f32 {
    return -smin(-a, -b, k);
}

fn sdRoundBox(p: vec3<f32>, b: vec3<f32>, r: f32) -> f32 {
    let q = abs(p) - b + vec3<f32>(r);
    return length(max(q, vec3<f32>(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

fn normalizeSafe(v: vec3<f32>) -> vec3<f32> {
    return v / max(length(v), 0.00001);
}


// ---------------------------------------------------------------- HDRI & PBR texture pipeline
// The HDRI is stored in a raw RGBA8 texture as Ward RGBE (rgb mantissa,
// alpha exponent + 128). It is uploaded unsigned-normalised so decoding is
// exact, with no sRGB transfer or premultiplication in the way.
// Diffuse irradiance uses a 9-coefficient RGB spherical-harmonic projection
// pre-integrated from the same image in tools/gen-render-assets.ts.
const HDRI_SH0: vec3<f32> = vec3<f32>(0.938600, 1.138691, 1.511413);
const HDRI_SH1: vec3<f32> = vec3<f32>(0.225885, 0.291394, 0.385804);
const HDRI_SH2: vec3<f32> = vec3<f32>(-0.016082, -0.132844, -0.333919);
const HDRI_SH3: vec3<f32> = vec3<f32>(0.244131, 0.299350, 0.366082);
const HDRI_SH4: vec3<f32> = vec3<f32>(0.062022, 0.075354, 0.093763);
const HDRI_SH5: vec3<f32> = vec3<f32>(0.034021, 0.025975, 0.007844);
const HDRI_SH6: vec3<f32> = vec3<f32>(0.223937, 0.280317, 0.370993);
const HDRI_SH7: vec3<f32> = vec3<f32>(0.098409, 0.109400, 0.122869);
const HDRI_SH8: vec3<f32> = vec3<f32>(0.026555, 0.027291, 0.032422);

fn hdriSample(dirIn: vec3<f32>) -> vec3<f32> {
    let d = normalizeSafe(dirIn);
    let uv = vec2<f32>(
        atan2(d.x, -d.z) / TAU + 0.5,
        acos(clamp(d.y, -1.0, 1.0)) / PI,
    );
    let t = textureSampleLevel(hdriTex, hdriSamp, uv, 0.0);
    let aByte = t.a * 255.0;
    if (aByte < 1.0) { return vec3<f32>(0.0); }
    return t.rgb * exp2(aByte - 128.0);
}

// Smooth diffuse irradiance/π from the HDRI SH projection.
fn hdriDiffuse(n: vec3<f32>) -> vec3<f32> {
    let x = n.x;
    let y = n.y;
    let z = n.z;
    var c = HDRI_SH0 * 0.282095;
    c = c + HDRI_SH1 * (0.488603 * y);
    c = c + HDRI_SH2 * (0.488603 * z);
    c = c + HDRI_SH3 * (0.488603 * x);
    c = c + HDRI_SH4 * (1.092548 * x * y);
    c = c + HDRI_SH5 * (1.092548 * y * z);
    c = c + HDRI_SH6 * (0.315392 * (3.0 * z * z - 1.0));
    c = c + HDRI_SH7 * (1.092548 * x * z);
    c = c + HDRI_SH8 * (0.546274 * (x * x - y * y));
    return max(c, vec3<f32>(0.0));
}

// Roughness-prefiltered lookup: four lobe directions around the mirror
// vector approximate a GGX prefiltered mip of the HDRI without requiring
// runtime mip generation. Used once in the baked lightmap, cheap enough for
// every rough opaque material.
fn hdriSpecular(dirIn: vec3<f32>, rough: f32) -> vec3<f32> {
    let d = normalizeSafe(dirIn);
    let c0 = hdriSample(d);
    if (rough <= 0.045) { return c0; }
    let up = select(vec3<f32>(0.0, 1.0, 0.0), vec3<f32>(1.0, 0.0, 0.0), abs(d.y) > 0.92);
    let tx = normalizeSafe(cross(up, d));
    let ty = cross(d, tx);
    let spread = 0.018 + rough * rough * 0.74;
    let c1 = hdriSample(normalize(d + tx * spread + ty * (spread * 0.42)));
    let c2 = hdriSample(normalize(d - tx * (spread * 0.82) + ty * (spread * 0.50)));
    let c3 = hdriSample(normalize(d + tx * (spread * 0.22) - ty * spread));
    return c0 * 0.46 + c1 * 0.18 + c2 * 0.18 + c3 * 0.18;
}

struct PbrDetail {
    n: vec3<f32>,
    roughDelta: f32,
};

fn pbrAtlasSample(tile: vec2<i32>, local: vec2<f32>) -> vec4<f32> {
    // Four 256px tiles in a 512px atlas; clamp 1.5 texels inside the cell so
    // bilinear filtering never bleeds a neighbouring material across seams.
    let inset = 1.5 / 256.0;
    let loc = clamp(local, vec2<f32>(inset), vec2<f32>(1.0 - inset));
    let uv = (vec2<f32>(f32(tile.x), f32(tile.y)) + loc) * 0.5;
    return textureSampleLevel(pbrTex, pbrSamp, uv, 0.0);
}

// World-space normal + roughness detail for every opaque material. Tile 0:
// mahogany; 1: brushed brass; 2: mineral/obsidian; 3: wax/fabric/paper.
fn pbrDetail(p: vec3<f32>, nIn: vec3<f32>, mat: i32) -> PbrDetail {
    let dn = normalizeSafe(nIn);
    var tile = vec2<i32>(1, 1);
    var nStrength = 0.30;
    var rAmp = 0.26;
    var rCenter = 0.66;
    var scale = 2.4;
    var off = vec2<f32>(0.0);
    if (mat == 0) {
        // Glossy lacquered mahogany: detail is a whisper, never plank stripes.
        tile = vec2<i32>(0, 0);
        nStrength = 0.030;
        rAmp = 0.050;
        rCenter = 0.32;
        scale = 0.95;
    } else if (mat == 1 || mat == 16 || mat == 18) {
        tile = vec2<i32>(1, 0);
        nStrength = 0.15;
        rAmp = 0.24;
        rCenter = 0.38;
        scale = 2.6;
    } else if (mat == 15 || mat == 19 || mat == 21 || mat == 23) {
        tile = vec2<i32>(0, 1);
        nStrength = 0.32;
        rAmp = 0.22;
        rCenter = 0.56;
        scale = 1.9;
        off = vec2<f32>(0.27, 0.61);
    } else if (mat == 8 || mat == 14 || mat == 12) {
        tile = vec2<i32>(1, 1);
        nStrength = select(0.24, 0.34, mat == 14);
        rAmp = 0.20;
        rCenter = 0.66;
        scale = 2.1;
        off = vec2<f32>(0.13, 0.47);
    }
    // Dominant-axis projection gives stable tiling on the table, walls, jars,
    // brass rings and props without needing a UV channel on the SDF surface.
    var uv = vec2<f32>(p.x, p.z);
    var t0 = vec3<f32>(1.0, 0.0, 0.0);
    var b0 = vec3<f32>(0.0, 0.0, 1.0);
    if (abs(dn.y) < 0.62) {
        if (abs(dn.x) > abs(dn.z)) {
            uv = vec2<f32>(p.z, p.y);
            t0 = vec3<f32>(0.0, 0.0, 1.0);
            b0 = vec3<f32>(0.0, 1.0, 0.0);
        } else {
            uv = vec2<f32>(p.x, p.y);
            t0 = vec3<f32>(1.0, 0.0, 0.0);
            b0 = vec3<f32>(0.0, 1.0, 0.0);
        }
    }
    let s = pbrAtlasSample(tile, uv * scale + off);
    let nx = (s.r * 2.0 - 1.0) * nStrength;
    let ny = (s.g * 2.0 - 1.0) * nStrength;
    var tang = t0 - dn * dot(t0, dn);
    tang = normalizeSafe(tang);
    var bitan = cross(dn, tang);
    if (dot(bitan, b0) < 0.0) { bitan = -bitan; }
    var out: PbrDetail;
    out.n = normalizeSafe(dn + tang * nx + bitan * ny);
    out.roughDelta = (s.b - rCenter) * rAmp;
    return out;
}

fn seg2(px: vec2<f32>, a: vec2<f32>, b: vec2<f32>) -> f32 {
    let pa = px - a;
    let ba = b - a;
    let h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
}

// ---------------------------------------------------------------- oval labyrinth track
// Exact five-lap front-arc labyrinth from track.as/sim.as (chain orbs rest at
// y = 0.194). Lanes are concentric circles in normalized (u,v) space, mapped
// to world by:
//   x = TRK_RX * u,  z = TRK_Z0 + TRK_RZ * v.
// Only the front-half arc (10..170 deg) is carved, so every populated lap sits
// below/in front of the crystal orb instead of wrapping behind it. The chain
// enters on the outer-left front point, sweeps down across the foreground to
// the right, and spirals inward through four side hairpins to the inner-right
// veil basin. Total world length ~22.48 units (logical chain ~18.6 after view warp).
const TRK_RX: f32 = 2.00;
const TRK_RZ: f32 = 2.05;
const TRK_Z0: f32 = 0.50;
const TRK_START_X: f32 = -1.96961551;
const TRK_START_Z: f32 = 0.85597876;
const TRK_END_X: f32 = 0.86663082;
const TRK_END_Z: f32 = 0.65663066;
// Real 3D veil well carved through table + track slab at trackEnd.
const TRK_WELL_R: f32 = 0.155;
const TRK_WELL_DEPTH: f32 = 0.36;
fn trackXScale() -> f32 {
    return trackRX() / TRK_RX;
}
// Per-level track silhouette parameters mirrored exactly from track.as
// through UBO h8.w (variant id) and baked into the static plate.
fn trackVariantMod() -> i32 {
    let v = i32(floor(F.h8.w + 0.5));
    return ((v % 300) + 300) % 300;
}
fn trackLaneCount() -> i32 {
    let r = (trackVariantMod() * 3 + 2) % 7;
    if (r < 2) { return 4; }
    return 5;
}
fn trackInnerR() -> f32 {
    let m = f32(trackVariantMod());
    return 0.44 + 0.04 * (1.0 - cos(m * 0.61));
}
fn trackHalfSpan() -> f32 {
    let m = f32(trackVariantMod());
    return 1.25663706 + 0.13962634 * cos(m * 0.61);
}
fn trackCenter() -> f32 {
    let m = f32(trackVariantMod());
    return 1.57079633 + 0.13962634 * sin(m * 0.37);
}
fn trackRZFor() -> f32 {
    let m = f32(trackVariantMod());
    return 2.05 + 0.05 * sin(m * 0.43);
}
fn trackLaneR(lane: i32) -> f32 {
    let denom = max(f32(max(trackLaneCount() - 1, 1)), 1.0);
    return mix(1.0, trackInnerR(), f32(lane) / denom);
}
fn trackStart() -> vec2<f32> {
    let trx = trackRX();
    let a = trackCenter() + trackHalfSpan();
    let r = trackLaneR(0);
    return vec2<f32>(trx * r * cos(a), TRK_Z0 + trackRZFor() * r * sin(a));
}
fn trackEnd() -> vec2<f32> {
    let trx = trackRX();
    let last = trackLaneCount() - 1;
    let even = (last % 2) == 0;
    let a = select(trackCenter() + trackHalfSpan(), trackCenter() - trackHalfSpan(), even);
    let r = trackLaneR(last);
    return vec2<f32>(trx * r * cos(a), TRK_Z0 + trackRZFor() * r * sin(a));
}
// Bell jar / ghost shooter anchor at the track center (matches sim SHOOTER_Z).
const JAR_Z: f32 = 0.50;
// Depth sentinel for the backdrop wall / sky in the baked plate.
const FAR_DEPTH: f32 = 30.0;
// Normalized arc endpoints (lo < hi) and travel direction. Every lane is the
// same 160-degree front sector (10..170 deg); travel alternates across the
// foreground so the four hairpins link lanes at the lower-left/right turns.
const TRK_R0: f32 = 1.00; const TRK_L0: f32 = 0.17453293; const TRK_H0: f32 = 2.96705973; const TRK_M0: f32 = 1.57079633; const TRK_LEN0: f32 = 2.792527; const TRK_SB0: f32 = 0.000000;
const TRK_LO0: vec2<f32> = vec2<f32>(0.98480775, 0.17364818); const TRK_HI0: vec2<f32> = vec2<f32>(-0.98480775, 0.17364818);
const TRK_R1: f32 = 0.86; const TRK_L1: f32 = 0.17453293; const TRK_H1: f32 = 2.96705973; const TRK_M1: f32 = 1.57079633; const TRK_LEN1: f32 = 2.401573; const TRK_SB1: f32 = 3.048368;
const TRK_LO1: vec2<f32> = vec2<f32>(0.84693467, 0.14933743); const TRK_HI1: vec2<f32> = vec2<f32>(-0.84693467, 0.14933743);
const TRK_R2: f32 = 0.72; const TRK_L2: f32 = 0.17453293; const TRK_H2: f32 = 2.96705973; const TRK_M2: f32 = 1.57079633; const TRK_LEN2: f32 = 2.010619; const TRK_SB2: f32 = 5.724803;
const TRK_LO2: vec2<f32> = vec2<f32>(0.70906158, 0.12502669); const TRK_HI2: vec2<f32> = vec2<f32>(-0.70906158, 0.12502669);
const TRK_R3: f32 = 0.58; const TRK_L3: f32 = 0.17453293; const TRK_H3: f32 = 2.96705973; const TRK_M3: f32 = 1.57079633; const TRK_LEN3: f32 = 1.619666; const TRK_SB3: f32 = 8.010285;
const TRK_LO3: vec2<f32> = vec2<f32>(0.57118850, 0.10071594); const TRK_HI3: vec2<f32> = vec2<f32>(-0.57118850, 0.10071594);
const TRK_R4: f32 = 0.44; const TRK_L4: f32 = 0.17453293; const TRK_H4: f32 = 2.96705973; const TRK_M4: f32 = 1.57079633; const TRK_LEN4: f32 = 1.228712; const TRK_SB4: f32 = 9.885792;
const TRK_LO4: vec2<f32> = vec2<f32>(0.43331541, 0.07640520); const TRK_HI4: vec2<f32> = vec2<f32>(-0.43331541, 0.07640520);
// Normalized cubic hairpins (side U-turns at 10/170/10/170 deg), along-offsets and conservative AABBs.
const TRK_B0_P0: vec2<f32> = vec2<f32>(0.98480775, 0.17364818); const TRK_B0_C1: vec2<f32> = vec2<f32>(1.00581918, 0.05448644); const TRK_B0_C2: vec2<f32> = vec2<f32>(0.86794610, 0.03017569); const TRK_B0_P3: vec2<f32> = vec2<f32>(0.84693467, 0.14933743); const TRK_B0_SB: f32 = 2.792527; const TRK_B0_LEN: f32 = 0.255841;
const TRK_B0_MN: vec2<f32> = vec2<f32>(0.84693467, 0.03017569); const TRK_B0_MX: vec2<f32> = vec2<f32>(1.00581918, 0.17364818);
const TRK_B1_P0: vec2<f32> = vec2<f32>(-0.84693467, 0.14933743); const TRK_B1_C1: vec2<f32> = vec2<f32>(-0.87055082, 0.01540358); const TRK_B1_C2: vec2<f32> = vec2<f32>(-0.73267773, -0.00890717); const TRK_B1_P3: vec2<f32> = vec2<f32>(-0.70906158, 0.12502669); const TRK_B1_SB: f32 = 5.449941; const TRK_B1_LEN: f32 = 0.274862;
const TRK_B1_MN: vec2<f32> = vec2<f32>(-0.87055082, -0.00890717); const TRK_B1_MX: vec2<f32> = vec2<f32>(-0.70906158, 0.14933743);
const TRK_B2_P0: vec2<f32> = vec2<f32>(0.70906158, 0.12502669); const TRK_B2_C1: vec2<f32> = vec2<f32>(0.73267773, -0.00890717); const TRK_B2_C2: vec2<f32> = vec2<f32>(0.59480465, -0.03321791); const TRK_B2_P3: vec2<f32> = vec2<f32>(0.57118850, 0.10071594); const TRK_B2_SB: f32 = 7.735423; const TRK_B2_LEN: f32 = 0.274862;
const TRK_B2_MN: vec2<f32> = vec2<f32>(0.57118850, -0.03321791); const TRK_B2_MX: vec2<f32> = vec2<f32>(0.73267773, 0.12502669);
const TRK_B3_P0: vec2<f32> = vec2<f32>(-0.57118850, 0.10071594); const TRK_B3_C1: vec2<f32> = vec2<f32>(-0.59219993, -0.01844580); const TRK_B3_C2: vec2<f32> = vec2<f32>(-0.45432684, -0.04275654); const TRK_B3_P3: vec2<f32> = vec2<f32>(-0.43331541, 0.07640520); const TRK_B3_SB: f32 = 9.629951; const TRK_B3_LEN: f32 = 0.255841;
const TRK_B3_MN: vec2<f32> = vec2<f32>(-0.59219993, -0.04275654); const TRK_B3_MX: vec2<f32> = vec2<f32>(-0.43331541, 0.10071594);
const TRK_ALONG: f32 = 2.02283;

// Distance to a cubic Bezier plus its parameter t. 16 chord segments keep the
// hairpin rails round at native resolution (chord error far below a pixel).
fn bezClosest(px: vec2<f32>, a: vec2<f32>, b: vec2<f32>, c: vec2<f32>, d: vec2<f32>) -> vec2<f32> {
    var bestD = 1e9;
    var bestT = 0.0;
    var prev = a;
    for (var i = 1; i <= 16; i = i + 1) {
        let t = f32(i) / 16.0;
        let u = 1.0 - t;
        let pt = u * u * u * a + 3.0 * u * u * t * b + 3.0 * u * t * t * c + t * t * t * d;
        let pa = px - prev;
        let ba = pt - prev;
        let h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-7), 0.0, 1.0);
        let dd = length(pa - ba * h);
        if (dd < bestD) {
            bestD = dd;
            bestT = (f32(i - 1) + h) / 16.0;
        }
        prev = pt;
    }
    return vec2<f32>(bestD, bestT);
}

fn boxDist(px: vec2<f32>, mn: vec2<f32>, mx: vec2<f32>) -> f32 {
    let d = max(max(mn - px, px - mx), vec2<f32>(0.0));
    return length(d);
}

fn wrapPi(d: f32) -> f32 {
    return d - TAU * floor((d + PI) / TAU);
}

// Nearest point on a normalized arc within [lo, hi]. The query angle is
// unwrapped around the arc midpoint so arcs that wrap past 0 rad still test
// correctly. inc selects increasing-angle travel; pLo/pHi are the lo/hi
// endpoints in normalized space.
fn arcClosest(px: vec2<f32>, rr: f32, qa: f32, R: f32, lo: f32, hi: f32, mid: f32, inc: bool, sBase: f32, pLo: vec2<f32>, pHi: vec2<f32>, arcLen: f32) -> vec2<f32> {
    let ua = mid + wrapPi(qa - mid);
    if (ua >= lo && ua <= hi) {
        let prog = select(hi - ua, ua - lo, inc) * R;
        return vec2<f32>(abs(rr - R), sBase + prog);
    }
    let dLo = length(px - pLo);
    let dHi = length(px - pHi);
    let sLo = sBase + select(arcLen, 0.0, inc);
    let sHi = sBase + select(0.0, arcLen, inc);
    if (dLo < dHi) { return vec2<f32>(dLo, sLo); }
    return vec2<f32>(dHi, sHi);
}

// Aspect-aware track width: portrait narrows the front fan in X so the nested
// arcs fill the tall screen without clipping outer orbs or shrinking the jar.
fn trackRX() -> f32 {
    let t = smoothstep(0.55, 1.05, F.h0.y);
    return mix(1.48, 2.00, t);
}

// Returns (unsigned world distance to the oval track centreline, along-track
// coordinate scaled to world units for pearl/pulse cadence).
fn trackInfo(px: vec2<f32>) -> vec2<f32> {
    let trx = trackRX();
    let lanes = trackLaneCount();
    let center = trackCenter();
    let half = trackHalfSpan();
    let innerR = trackInnerR();
    let trz = trackRZFor();
    let q = vec2<f32>(px.x / trx, (px.y - TRK_Z0) / trz);
    let rr = length(q);
    let qa = atan2(q.y, q.x);
    var best = vec2<f32>(1e9, 0.0);
    var sBase = 0.0;
    for (var i = 0; i < 5; i = i + 1) {
        if (i >= lanes) { break; }
        let fi = f32(i);
        let r = mix(1.0, innerR, fi / f32(max(lanes - 1, 1)));
        let even = (i % 2) == 0;
        let aStart = select(center - half, center + half, even);
        let aEnd = select(center + half, center - half, even);
        let lo = min(aStart, aEnd);
        let hi = max(aStart, aEnd);
        let inc = aEnd > aStart;
        let pLo = vec2<f32>(r * cos(lo), r * sin(lo));
        let pHi = vec2<f32>(r * cos(hi), r * sin(hi));
        let arcLen = abs(aEnd - aStart) * r;
        let arc = arcClosest(q, rr, qa, r, lo, hi, center, inc, sBase, pLo, pHi, arcLen);
        if (arc.x < best.x) { best = arc; }
        sBase = sBase + arcLen;
        if (i + 1 < lanes) {
            let rNext = mix(1.0, innerR, f32(i + 1) / f32(max(lanes - 1, 1)));
            let sa = sin(aEnd);
            let ca = cos(aEnd);
            let dir1 = select(-1.0, 1.0, inc);
            let t1 = vec2<f32>(-sa * dir1, ca * dir1);
            let dir2 = -dir1;
            let t2 = vec2<f32>(-sa * dir2, ca * dir2);
            let p0 = vec2<f32>(r * ca, r * sa);
            let p3 = vec2<f32>(rNext * ca, rNext * sa);
            let h = 0.86 * abs(r - rNext);
            let c1 = p0 + h * t1;
            let c2 = p3 - h * t2;
            let mn = min(min(p0, c1), min(c2, p3));
            let mx = max(max(p0, c1), max(c2, p3));
            let hLen = 2.0 * h;
            if (boxDist(q, mn, mx) <= best.x) {
                let bz = bezClosest(q, p0, c1, c2, p3);
                let e = vec2<f32>(bz.x, sBase + bz.y * hLen);
                if (e.x < best.x) { best = e; }
            }
            sBase = sBase + hLen;
        }
    }
    // Convert normalized distance to world distance using the local radial
    // scale of the oval mapping; keeps channel widths even around the table.
    let invr = 1.0 / max(rr, 0.0001);
    let cs = q.x * invr;
    let sn = q.y * invr;
    let wscale = length(vec2<f32>(trx * cs, trz * sn));
    return vec2<f32>(best.x * wscale, best.y * TRK_ALONG);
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

// Ornamental candelabra frame the four front corners of the serpentine. The old
// center emitter sat directly in front of the chain; it is retired so the lane
// stays clean and readable.
fn emitterPos(j: i32) -> vec3<f32> {
    if (j == 0) { return vec3<f32>(-2.55, 0.0, 0.75); }
    if (j == 1) { return vec3<f32>(-2.38, 0.0, -1.35); }
    if (j == 2) { return vec3<f32>(0.0, -12.0, 0.0); }
    if (j == 3) { return vec3<f32>(2.38, 0.0, -1.25); }
    return vec3<f32>(2.55, 0.0, 1.05);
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
    if (i == 0) { return vec3<f32>(-2.20, 0.0, 1.45); }
    if (i == 1) { return vec3<f32>(2.25, 0.0, -0.45); }
    return vec3<f32>(2.15, 0.0, 1.35);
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

// Camera-facing wax drips: melted channels run down the side the gameplay camera sees
// (plus a shorter flank channel), ending in rounded beads with wet glossy ridges.
// Returns (drip bulge 0..1, bead bulge 0..1).
fn waxDrip(ang: f32, below: f32, c: i32) -> vec2<f32> {
    let cf = f32(c);
    let cp = candlePos(c);
    let face = atan2(4.25 - cp.z, 0.0 - cp.x);
    let w1 = pow(max(cos(ang - (face + 0.34 * (cf - 1.0))), 0.0), 11.0);
    let w2 = pow(max(cos(ang - (face - 1.05 + 0.22 * sin(cf * 2.3))), 0.0), 16.0);
    let w3 = pow(max(cos(ang - (face + 1.32)), 0.0), 22.0);
    let len1 = 0.125 + 0.055 * sin(cf * 4.1 + 0.7);
    let len2 = 0.065 + 0.035 * sin(cf * 2.7 + 2.0);
    let len3 = 0.045 + 0.020 * cos(cf * 3.1);
    let top = smoothstep(-0.012, 0.018, below);
    let d1 = w1 * (1.0 - smoothstep(len1 - 0.016, len1 + 0.006, below)) * top;
    let d2 = w2 * (1.0 - smoothstep(len2 - 0.012, len2 + 0.005, below)) * top;
    let d3 = w3 * (1.0 - smoothstep(len3 - 0.010, len3 + 0.004, below)) * top;
    let bead = w1 * exp(-pow((below - len1 * 0.62) / 0.022, 2.0)) * 0.45 * top;
    return vec2<f32>(clamp(d1 + d2 * 0.74 + d3 * 0.55, 0.0, 1.0), bead);
}

// ---------------------------------------------------------------- chapter palette
// 12 chapter moods keyed by UBO h10.z (chapter index 0..11; 0 = flagship
// "Moonlit Victorian Séance": cold moon teal + warm gold candles). Only the
// atmospheric hues change — geometry, anchors and orb kinds stay untouched.
fn chapIdx() -> i32 {
    let r = F.h10.z;
    if (r >= -0.5 && r < 11.5) { return clamp(i32(r + 0.5), 0, 11); }
    return 0;
}

struct Chap {
    moon: vec3<f32>,    // window / moonbeam radiance tint
    ghost: vec3<f32>,   // spectral spirit tint
    sigil: vec3<f32>,   // occult table energy tint
    drape: vec3<f32>,   // velvet drape albedo tint
    haze: vec3<f32>,    // atmospheric haze / room bounce
};

fn chapPal() -> Chap {
    let ch = chapIdx();
    var p: Chap;
    // 0 — Moonlit Victorian Séance: cold indigo-teal moon, warm gold candles
    p.moon = vec3<f32>(0.16, 0.50, 0.74);
    p.ghost = vec3<f32>(0.58, 0.88, 1.00);
    p.sigil = vec3<f32>(0.10, 0.76, 0.70);
    p.drape = vec3<f32>(0.035, 0.115, 0.170);
    p.haze = vec3<f32>(0.10, 0.28, 0.46);
    if (ch == 1) {
        // The Conservatory — emerald glasshouse
        p.moon = vec3<f32>(0.13, 0.56, 0.42);
        p.ghost = vec3<f32>(0.56, 0.96, 0.80);
        p.sigil = vec3<f32>(0.22, 0.98, 0.62);
        p.drape = vec3<f32>(0.030, 0.130, 0.095);
        p.haze = vec3<f32>(0.08, 0.32, 0.24);
    } else if (ch == 2) {
        // The Library — amber lamplight, emerald shadow
        p.moon = vec3<f32>(0.34, 0.50, 0.34);
        p.ghost = vec3<f32>(0.88, 0.88, 0.66);
        p.sigil = vec3<f32>(0.98, 0.70, 0.24);
        p.drape = vec3<f32>(0.130, 0.095, 0.045);
        p.haze = vec3<f32>(0.30, 0.26, 0.14);
    } else if (ch == 3) {
        // The Ballroom — dusty rose and plum
        p.moon = vec3<f32>(0.56, 0.28, 0.62);
        p.ghost = vec3<f32>(0.96, 0.72, 0.88);
        p.sigil = vec3<f32>(1.00, 0.42, 0.74);
        p.drape = vec3<f32>(0.170, 0.045, 0.125);
        p.haze = vec3<f32>(0.36, 0.18, 0.32);
    } else if (ch == 4) {
        // The Chapel — ivory and moonlit sapphire
        p.moon = vec3<f32>(0.18, 0.32, 0.84);
        p.ghost = vec3<f32>(0.78, 0.88, 1.00);
        p.sigil = vec3<f32>(0.48, 0.66, 1.00);
        p.drape = vec3<f32>(0.040, 0.065, 0.195);
        p.haze = vec3<f32>(0.12, 0.22, 0.52);
    } else if (ch == 5) {
        // The Nursery — soft mint pastel
        p.moon = vec3<f32>(0.26, 0.60, 0.54);
        p.ghost = vec3<f32>(0.74, 0.98, 0.90);
        p.sigil = vec3<f32>(0.46, 1.00, 0.80);
        p.drape = vec3<f32>(0.045, 0.140, 0.125);
        p.haze = vec3<f32>(0.16, 0.36, 0.34);
    } else if (ch == 6) {
        // The Observatory — deep indigo and starlight gold
        p.moon = vec3<f32>(0.24, 0.24, 0.82);
        p.ghost = vec3<f32>(0.76, 0.80, 1.00);
        p.sigil = vec3<f32>(1.00, 0.78, 0.38);
        p.drape = vec3<f32>(0.050, 0.045, 0.190);
        p.haze = vec3<f32>(0.14, 0.15, 0.50);
    } else if (ch == 7) {
        // The Parlor — burgundy and candle rose
        p.moon = vec3<f32>(0.52, 0.20, 0.30);
        p.ghost = vec3<f32>(0.98, 0.74, 0.74);
        p.sigil = vec3<f32>(1.00, 0.48, 0.38);
        p.drape = vec3<f32>(0.190, 0.040, 0.060);
        p.haze = vec3<f32>(0.34, 0.12, 0.17);
    } else if (ch == 8) {
        // The Cellar — ember hearth orange
        p.moon = vec3<f32>(0.48, 0.26, 0.16);
        p.ghost = vec3<f32>(1.00, 0.80, 0.60);
        p.sigil = vec3<f32>(1.00, 0.56, 0.20);
        p.drape = vec3<f32>(0.160, 0.060, 0.030);
        p.haze = vec3<f32>(0.34, 0.17, 0.09);
    } else if (ch == 9) {
        // The Gallery — platinum silver monochrome
        p.moon = vec3<f32>(0.40, 0.46, 0.56);
        p.ghost = vec3<f32>(0.90, 0.94, 1.00);
        p.sigil = vec3<f32>(0.74, 0.84, 1.00);
        p.drape = vec3<f32>(0.075, 0.085, 0.105);
        p.haze = vec3<f32>(0.22, 0.26, 0.32);
    } else if (ch == 10) {
        // The Bell Tower — bronze and cold cyan relay
        p.moon = vec3<f32>(0.16, 0.48, 0.64);
        p.ghost = vec3<f32>(0.66, 0.92, 0.98);
        p.sigil = vec3<f32>(0.96, 0.68, 0.30);
        p.drape = vec3<f32>(0.085, 0.075, 0.055);
        p.haze = vec3<f32>(0.18, 0.26, 0.30);
    } else if (ch == 11) {
        // The Hollow Hour — eclipse violet and gold
        p.moon = vec3<f32>(0.42, 0.24, 0.76);
        p.ghost = vec3<f32>(0.84, 0.76, 1.00);
        p.sigil = vec3<f32>(1.00, 0.74, 0.36);
        p.drape = vec3<f32>(0.095, 0.040, 0.180);
        p.haze = vec3<f32>(0.24, 0.14, 0.46);
    }
    return p;
}

fn ghostColor() -> vec3<f32> {
    // Locked cold ivory/cyan spectral base; chapters only tint ambient spill.
    return vec3<f32>(0.62, 0.88, 1.00);
}
fn ghostBob() -> f32 {
    return 0.022 * sin(timeNow() * 1.5) - 0.028 * F.h5.z;
}
// Hero scale is locked to 1.0: the front-arc fan sits below the crystal orb's
// plinth, so the orb stays clear of every lane at every aspect (the portrait
// camera supplies the closer/wide framing instead).
fn heroScale() -> f32 {
    return 1.0;
}

const KEY_D: vec3<f32> = vec3<f32>(-0.35735, 0.80831, 0.46796);
const RIM_D: vec3<f32> = vec3<f32>(0.59195, 0.45203, -0.66728);
const BOX_C: vec3<f32> = vec3<f32>(0.6172, 0.3452, 0.7070);
const BOX_U: vec3<f32> = vec3<f32>(0.7530, 0.0, -0.6570);
const BOX_V: vec3<f32> = vec3<f32>(0.2267, -0.9378, 0.2598);
const COOL_C: vec3<f32> = vec3<f32>(0.29988, 0.54978, -0.77968);
const WIN_C: vec3<f32> = vec3<f32>(-0.73020, 0.34365, -0.59060);
const WARM_C: vec3<f32> = vec3<f32>(0.35163, 0.06028, -0.93433);
const CRIM_C: vec3<f32> = vec3<f32>(-0.81783, 0.12267, -0.56225);
const FRONT_C: vec3<f32> = vec3<f32>(0.15086, 0.16091, 0.97554);

fn keyDir() -> vec3<f32> {
    return KEY_D;
}

fn keyCol() -> vec3<f32> {
    // cool moon key: chapter-tinted, pushed toward pale silver so surfaces stay legible
    let pal = chapPal();
    return mix(vec3<f32>(0.92, 0.96, 1.00), pal.moon * 1.85, 0.58) * 0.74;
}

fn rimDir() -> vec3<f32> {
    return RIM_D;
}

fn rimCol() -> vec3<f32> {
    // warm candle/ember rim opposing the cold moon key
    return vec3<f32>(1.00, 0.58, 0.26) * 0.82;
}

fn ambientCol() -> vec3<f32> {
    let pal = chapPal();
    return vec3<f32>(0.0045, 0.0065, 0.011) + pal.haze * 0.011 + pal.moon * 0.004;
}

// Séance prop placement (decoration only; kept clear of the track, emitters and orbs).
// Cards: x, z, yaw, lift(y center) for the five-card tarot / spirit-photo fan.
fn cardSpec(i: i32) -> vec4<f32> {
    if (i == 0) { return vec4<f32>(1.455, -1.705, 0.16, 0.0035); }
    if (i == 1) { return vec4<f32>(1.580, -1.720, -0.20, 0.0040); }
    if (i == 2) { return vec4<f32>(1.700, -1.675, 0.60, 0.0035); }
    if (i == 3) { return vec4<f32>(1.530, -1.600, -0.72, 0.0092); }
    if (i == 4) { return vec4<f32>(1.350, -1.625, 0.95, 0.0040); }
    // rear-right spirit-photo fan on the back table ledge (outside the ring)
    if (i == 5) { return vec4<f32>(1.350, -1.800, 0.44, 0.0035); }
    if (i == 6) { return vec4<f32>(1.470, -1.880, -0.36, 0.0040); }
    return vec4<f32>(1.250, -1.880, 0.98, 0.0035);
}

fn sdCardAt(p: vec3<f32>, sp: vec4<f32>) -> f32 {
    let dx = p.x - sp.x;
    let dz = p.z - sp.y;
    let cy = cos(-sp.z);
    let sy = sin(-sp.z);
    let lx = cy * dx - sy * dz;
    let lz = sy * dx + cy * dz;
    return sdRoundBox(vec3<f32>(lx, p.y - sp.w, lz), vec3<f32>(0.050, 0.0018, 0.076), 0.0016);
}

// Faceted quartz crystal point: stretched, tilted octahedron with its base
// clipped flat so it emerges cleanly from the brass offering dish.
fn sdCrystal(l: vec3<f32>, off: vec3<f32>, rx: f32, ry: f32, tiltX: f32, tiltZ: f32) -> f32 {
    let q = l - off;
    let cz = cos(tiltZ);
    let sz = sin(tiltZ);
    let qz = vec3<f32>(cz * q.x - sz * q.y, sz * q.x + cz * q.y, q.z);
    let cx = cos(tiltX);
    let sx = sin(tiltX);
    let qx = vec3<f32>(qz.x, cx * qz.y - sx * qz.z, sx * qz.y + cx * qz.z);
    let d = sdOcta(vec3<f32>(qx.x / rx, qx.y / ry, qx.z / rx), 1.0) * min(rx, ry) * 0.86;
    return max(d, 0.016 - l.y);
}

// ---------------------------------------------------------------- ghost sdf

// Tall, graceful veiled specter: a pointed mourning cowl with a soft brow
// drape, sheer veil panels hugging the shoulders and streaming behind the
// skirt, a fitted waist, and a long asymmetric bell gown whose hem and train
// dissolve into mist. No arms, hands or foot lobes — one clean luminous
// silhouette inside the cloche.
fn ghostCenterX(y: f32) -> f32 {
    let yc = clamp(y, 0.18, 0.96);
    let t = timeNow();
    // slight living S-curve; lower train drifts left as it dissolves
    return 0.010 * sin((yc - 0.22) * 3.4)
        + 0.020 * smoothstep(0.50, 0.20, yc) * (0.72 + 0.28 * sin(t * 0.52))
        - 0.007 * smoothstep(0.82, 0.96, yc) * sin(t * 0.40);
}

// Circular crystal orb in the middle of the oval: the glass and spirit are
// compact spheres so all five track laps remain visible around them.
const GHOST_SCALE: f32 = 1.0;
const GHOST_BASE_Y: f32 = 0.140;
const GHOST_Z_OFF: f32 = 0.0;
const GHOST_ORB_Y: f32 = 0.585;
const GHOST_GLASS_R: f32 = 0.352;
const GHOST_R: f32 = 0.300;

fn ghostModel(p: vec3<f32>, bob: f32) -> vec3<f32> {
    return p - vec3<f32>(0.0, GHOST_ORB_Y + bob, 0.0);
}

fn ghostLocal(d: vec3<f32>, bob: f32) -> vec3<f32> {
    return d + vec3<f32>(0.0, GHOST_ORB_Y + bob, 0.0);
}

// Tall veiled wraith sculpted in cloth: tapered swept cowl with a recessed
// calm visage, sloping shoulders, folded gauze sleeves, fitted bodice and a
// long bell gown sweeping left into a streaming train. Geometric pleats carry
// the folds; the hem erodes into tatters.
const GHOST_HEAD_Y: f32 = 0.842;

fn sdGhost(p: vec3<f32>) -> f32 {
    let pop = clamp(F.h5.z, 0.0, 1.0);
    let t = timeNow();
    let q = ghostModel(p, ghostBob());
    let n = fbm2(q.xz * 9.0 + vec2<f32>(t * 0.10, -t * 0.07));
    let r0 = GHOST_R + 0.006 * pop + 0.004 * sin(t * 1.3);
    let swirl = 0.0022 * sin(q.x * 32.0 + q.y * 22.0 + q.z * 27.0 - t * 0.75 + 3.2 * n);
    return length(q) - (r0 + swirl + 0.0020 * (n - 0.5));
}

// Recessed calm visage: narrow luminous eyes in soft sockets, a faint brow
// veil shadow, nose ridge, and muted lips — readable at jar scale without
// cartoon eyeballs or a painted mask.
struct GhostFace {
    facing: f32,
    faceMask: f32,
    eyeSocket: f32,
    eyeMask: f32,
    eyeCore: f32,
    eyeHalo: f32,
    browShade: f32,
    noseLight: f32,
    lipMask: f32,
}

fn ghostFace(lp: vec3<f32>, n: vec3<f32>) -> GhostFace {
    let cxH = ghostCenterX(GHOST_HEAD_Y);
    let u = lp.x - cxH;
    let v = lp.y - GHOST_HEAD_Y;
    // the visage is the front-most carved surface; gate on local depth rather
    // than normal perturbation so the features stay crisp through smooth unions
    let facing = smoothstep(0.012, 0.048, lp.z);
    var f: GhostFace;
    f.facing = facing;
    let faceR = length(vec2<f32>(u / 0.040, (v + 0.004) / 0.056));
    f.faceMask = facing * (1.0 - smoothstep(0.70, 1.02, faceR));

    // narrow almond eyes, outer corners dipping slightly with sorrow
    let au = abs(u) - 0.0205;
    let ev = v - 0.0082 + au * 0.24;
    let ed = length(vec2<f32>(au / 0.0122, ev / 0.0048));
    let sd = length(vec2<f32>(au / 0.0158, ev / 0.0092));
    f.eyeSocket = facing * (1.0 - smoothstep(0.52, 1.06, sd));
    f.eyeMask = facing * (1.0 - smoothstep(0.38, 1.00, ed));
    f.eyeCore = facing * exp(-ed * ed * 11.0);
    f.eyeHalo = facing * exp(-sd * sd * 1.3);

    // soft brow shadow above the sockets
    let browD = abs(v - 0.0210 + abs(au) * 0.14);
    f.browShade = facing * (1.0 - smoothstep(0.0018, 0.0082, browD)) * smoothstep(0.050, 0.012, abs(au));

    // nose bridge catchlight
    f.noseLight = facing * exp(-u * u / 0.00013)
        * smoothstep(-0.021, 0.001, v) * (1.0 - smoothstep(0.010, 0.026, v));

    // muted spectral lips
    let ld = length(vec2<f32>(u / 0.0165, (v + 0.0260) / 0.0056));
    f.lipMask = facing * (1.0 - smoothstep(0.55, 1.05, ld));
    return f;
}

// Drifting ectoplasm density: layered fbm billows plus fine ribbon strands so
// gauze tears into luminous wisps toward the hem and trailing veil.
fn ghostSmoke(lp: vec3<f32>, t: f32) -> f32 {
    let dx = lp.x - ghostCenterX(lp.y);
    let swirl = fbm2(vec2<f32>(dx * 15.0 + 0.28 * sin(lp.y * 8.2 - t * 0.64), lp.y * 6.4 - t * 0.20));
    let curl = fbm2(vec2<f32>(dx * 27.0 - lp.y * 3.0 + t * 0.06, lp.y * 11.0 - t * 0.26));
    let strand = 0.5 + 0.5 * sin(dx * 62.0 + 2.1 * sin(lp.y * 6.8 - t * 0.34) + lp.y * 3.4 + 2.6 * swirl);
    let ribbon = smoothstep(0.36, 0.82, mix(strand, curl, 0.34));
    return clamp(0.34 * swirl + 0.34 * curl + 0.42 * ribbon, 0.0, 1.0);
}

// ---------------------------------------------------------------- scene sdf

// Materials:
// 0 table wood (incl. serpentine track inlay), 1 brass, 2 glass cloche, 3 ghost,
// 4 (retired rail brass), 5 orb, 6 emitter crystal, 7 emitter halo ring, 8 wax,
// 9 flame, 10 backdrop wall, 11 (retired veil gate), 12 wick, 13 resonance ring,
// 14 grimoire, 15 cards, 16 bell, 17 botanicals, 18 keys, 19 wax, 20 (retired seal stick),
// 21 plinth, 22 veil-basin jewel, 23 amethyst crystal
fn mapScene(p: vec3<f32>, withGlass: bool, withProps: bool) -> vec2<f32> {
    var d = 1e9;
    var m = -1.0;
    // --- round séance table: lacquered disc top, carved rim, apron skirt, brass bead
    let tr = length(p.xz);
    d = max(p.y, tr - 2.86);
    m = 0.0;
    // Cut a real cylindrical well through the tabletop at the track end.
    let e0W = trackEnd();
    let wRel = p.xz - e0W;
    let wR = length(wRel);
    let holeCut = max(wR - TRK_WELL_R, -(p.y + TRK_WELL_DEPTH));
    d = max(d, -holeCut);
    let rimT = sdTorusY(p - vec3<f32>(0.0, -0.008, 0.0), 2.86, 0.050);
    if (rimT < d) { d = rimT; m = 0.0; }
    let apron = sdCyl(p - vec3<f32>(0.0, -0.090, 0.0), 2.79, 0.074);
    if (apron < d) { d = apron; m = 0.0; }
    let apronBand = sdTorusY(p - vec3<f32>(0.0, -0.128, 0.0), 2.80, 0.011);
    if (apronBand < d) { d = apronBand; m = 1.0; }
    // Real well shell: inner cylindrical wall, deep floor and inlaid brass
    // rim/floor rings. Pearls falling into the well are depth-occluded by its lip.
    if (p.y > -(TRK_WELL_DEPTH + 0.08) && p.y < 0.20 && wR < TRK_WELL_R + 0.09) {
        let wWall = max(abs(wR - (TRK_WELL_R - 0.010)) - 0.008,
            abs(p.y + TRK_WELL_DEPTH * 0.5) - (TRK_WELL_DEPTH * 0.5 + 0.02));
        if (wWall < d) { d = wWall; m = 24.0; }
        let wFloor = max(abs(p.y + TRK_WELL_DEPTH - 0.010) - 0.010, wR - (TRK_WELL_R - 0.004));
        if (wFloor < d) { d = wFloor; m = 24.0; }
        let wRim = sdTorusY(p - vec3<f32>(e0W.x, 0.130, e0W.y), TRK_WELL_R + 0.006, 0.016);
        if (wRim < d) { d = wRim; m = 25.0; }
        let wRing = sdTorusY(p - vec3<f32>(e0W.x, 0.112, e0W.y), TRK_WELL_R - 0.028, 0.008);
        if (wRing < d) { d = wRing; m = 25.0; }
        let wFloorRing = sdTorusY(p - vec3<f32>(e0W.x, -TRK_WELL_DEPTH + 0.028, e0W.y), TRK_WELL_R * 0.56, 0.009);
        if (wFloorRing < d) { d = wFloorRing; m = 25.0; }
    }
    // backdrop wall at z = -3.8 (extends below the table rim so edges see the room)
    let wall = p.z + 3.8;
    if (wall < d) { d = wall; m = 10.0; }

    // --- turned séance plinth: smooth profile drum, polished brass bands, lacquer body
    let hsH = heroScale();
    let pJ = p - vec3<f32>(0.0, 0.0, JAR_Z);
    let phP = pJ / hsH;
    let ppl = phP - vec3<f32>(0.0, 0.075, 0.0);
    let plim = max(d, 0.0) + 0.80 * hsH;
    if (dot(ppl, ppl) * hsH * hsH < plim * plim) {
        let prr = length(phP.xz);
        let yy = clamp(phP.y, 0.0, 0.150);
        // Slim turned reliquary collar: narrower than the crystal so the orb
        // owns the silhouette instead of sitting on a broad cake-stand drum.
        let prof = 0.400
            + 0.052 * exp(-pow((yy - 0.008) / 0.030, 2.0))
            + 0.018 * exp(-pow((yy - 0.092) / 0.040, 2.0))
            - 0.038 * smoothstep(0.132, 0.150, yy);
        let body = max(max(prr - prof, phP.y - 0.150), -phP.y) * 0.72 * hsH;
        if (body < d) { d = body; m = 21.0; }
        let plb1 = sdTorusY(phP - vec3<f32>(0.0, 0.012, 0.0), 0.454, 0.0075) * hsH;
        if (plb1 < d) { d = plb1; m = 1.0; }
        let plb2 = sdTorusY(phP - vec3<f32>(0.0, 0.052, 0.0), 0.418, 0.0055) * hsH;
        if (plb2 < d) { d = plb2; m = 1.0; }
        let plb4 = sdTorusY(phP - vec3<f32>(0.0, 0.088, 0.0), 0.425, 0.0026) * hsH;
        if (plb4 < d) { d = plb4; m = 1.0; }
    }

    // --- low raised obsidian-and-brass serpentine channel (material 0): the
    // brass rail banks sit at y = 0.122 while a shallow concave cradle dips to
    // y = 0.094 along the spine. Chain orbs rest at y = 0.194 (r = 0.072) so
    // every pearl visibly rides inside the inlaid track with seating occlusion.
    // Conservative top-plane lower bound above the slab: when the current
    // nearest distance is the tabletop (p.y), rays descending from the camera
    // would otherwise think the path is clear and step straight through the
    // raised slab. Bounding steps by (p.y - 0.122) above the slab lets the
    // full SDF take over cleanly once p.y <= 0.16 without paying for trackInfo
    // across the upper half of the frame. The bound never reaches eps while
    // p.y > 0.16, so it cannot register as a phantom hit.
    if (p.y > 0.16) {
        if (tr < 2.75) {
            let slabLB = p.y - 0.122;
            if (slabLB < d) { d = slabLB; }
        }
    } else if (p.y > -0.02 && tr < 2.75) {
        let tdM = trackInfo(p.xz).x;
        // Exact box-extrusion + circular-scoop SDF: a rounded slab (top y =
        // 0.122, generous bevel r = 0.018 so its curved shoulder shades
        // smoothly) with a shallow semicircular cradle carved along the
        // path (spine dips to y = 0.094, groove half-width 0.028). The
        // narrower scoop leaves room for a broad satin rail band inset from
        // the bevel so grazing views stay smooth.
        let qM = abs(vec2<f32>(tdM, p.y - 0.061)) - vec2<f32>(0.074, 0.043);
        let boxM = length(max(qM, vec2<f32>(0.0))) + min(max(qM.x, qM.y), 0.0) - 0.018;
        let grooveM = length(vec2<f32>(tdM, p.y - 0.122)) - 0.028;
        let slabM = smax(boxM, -grooveM, 0.004);
        let slabCut = max(slabM, -holeCut);
        if (slabCut * 0.94 < d) { d = slabCut * 0.94; m = 0.0; }
        // Real raised 3D satin-brass guide rails: swept tubes flanking every
        // lane at +/-0.086 offset, radius 0.013, centred y=0.137. Distance to
        // the offset pair comes directly from trackInfo's unsigned centerline
        // distance, giving true height, normals, contact shadows and reflections.
        let railOff = 0.090;
        let railY = 0.139;
        let railRad = 0.017;
        let railD = length(vec2<f32>(abs(tdM - railOff), p.y - railY)) - railRad;
        let railCut = max(railD, -holeCut);
        if (railCut < d) { d = railCut; m = 25.0; }
    }

    // --- turned brass terminal fixtures: origin collar (spirits enter) and a
    // crescent veil-basin gate with its floating spirit jewel (spirits drain).
    // Both sit outside the orb path: rings surround the channel cap; the arch
    // spans the track just beyond its final orb, framing the goal.
    if (p.y > -0.01 && p.y < 0.42) {
        let startC = trackStart();
        let oRel = p.xz - startC;
        if (dot(oRel, oRel) < 0.030) {
            let oC = p - vec3<f32>(startC.x, 0.114, startC.y);
            let ringO = sdTorusY(oC, 0.082, 0.0090);
            if (ringO < d) { d = ringO; m = 1.0; }
            let ringO2 = sdTorusY(oC - vec3<f32>(0.0, -0.008, 0.0), 0.096, 0.0042);
            if (ringO2 < d) { d = ringO2; m = 1.0; }
            // four small compass studs pinned to the outer collar
            let oq = p - vec3<f32>(startC.x, 0.122, startC.y);
            let sX = length(vec2<f32>(abs(oq.x) - 0.090, oq.z));
            let sZ = length(vec2<f32>(abs(oq.z) - 0.090, oq.x));
            let stud = min(length(vec2<f32>(sX, oq.y)), length(vec2<f32>(sZ, oq.y))) - 0.008;
            if (stud < d) { d = stud; m = 1.0; }
        }
        let tEnd = trackEnd();
        let eRel = p.xz - tEnd;
        if (dot(eRel, eRel) < 0.080) {
            let eC = p - vec3<f32>(tEnd.x, 0.114, tEnd.y);
            let ringE1 = sdTorusY(eC, 0.102, 0.0105);
            if (ringE1 < d) { d = ringE1; m = 1.0; }
            let ringE2 = sdTorusY(eC - vec3<f32>(0.0, -0.010, 0.0), 0.124, 0.0052);
            if (ringE2 < d) { d = ringE2; m = 1.0; }
            // local gate plane at the inner-right basin: gx across the lane,
            // gz along the incoming travel direction (10 deg decreasing).
            let gx = dot(eRel, vec2<f32>(0.98480775, 0.17364818));
            let gz = dot(eRel, vec2<f32>(0.17364818, -0.98480775));
            let ay = p.y - 0.135;
            let rA = 0.124;
            // two mirrored crescent horns rising from the lane edges and
            // curling inward, leaving an open crown that cradles the jewel
            let gxa = abs(gx);
            let angA = atan2(max(ay, 0.0), max(gxa, 1e-5));
            let aa = clamp(angA, 0.0, 1.34);
            let ax = rA * cos(aa);
            let ayc = rA * sin(aa);
            let dArch = length(vec3<f32>(gxa - ax, ay - ayc, gz)) - 0.0105;
            if (dArch < d) { d = dArch; m = 1.0; }
            let kL = length(vec3<f32>(gx + rA, ay, gz)) - 0.017;
            if (kL < d) { d = kL; m = 1.0; }
            let kR = length(vec3<f32>(gx - rA, ay, gz)) - 0.017;
            if (kR < d) { d = kR; m = 1.0; }
            // floating spirit jewel nested in the open crown of the crescent
            let jewel = sdEllipsoid(p - vec3<f32>(tEnd.x, 0.292, tEnd.y), vec3<f32>(0.025, 0.039, 0.025));
            if (jewel < d) { d = jewel; m = 22.0; }
        }
    }

    // --- circular crystal orb in the centre of the track: a clean sphere,
    // low brass cradle ring, and nothing tall to obscure the inner laps.
    if (withGlass) {
        let orbC = phP - vec3<f32>(0.0, GHOST_ORB_Y, 0.0);
        let glim = max(d, 0.0) + 0.42 * hsH;
        if (dot(orbC, orbC) * hsH * hsH < glim * glim) {
            let glass = (length(orbC) - GHOST_GLASS_R) * hsH;
            if (glass < d) { d = glass; m = 2.0; }
            let gbr1 = sdTorusY(phP - vec3<f32>(0.0, 0.208, 0.0), 0.225, 0.014) * hsH;
            if (gbr1 < d) { d = gbr1; m = 1.0; }
            let gbr3 = sdTorusY(phP - vec3<f32>(0.0, 0.190, 0.0), 0.260, 0.007) * hsH;
            if (gbr3 < d) { d = gbr3; m = 1.0; }
        }
    }

    // --- round spectral spirit inside the glass orb; evaluated only on the
    // interior march after refraction through the sphere.
    if (!withGlass) {
        let b = ghostBob();
        let ghc = pJ - vec3<f32>(0.0, hsH * (GHOST_ORB_Y + b), 0.0);
        let ghlim = max(d, 0.0) + 0.34 * hsH;
        if (dot(ghc, ghc) < ghlim * ghlim) {
            let gh = sdGhost(pJ / hsH) * hsH;
            if (gh < d) { d = gh; m = 3.0; }
        }
    }

    // --- spirit pearls and the resonant ring are intersected analytically in
    // fs_main (exact ray-sphere test once per primary ray, ring drawn in the
    // orb's plane). Folding up to 32 spheres into every sphere-trace step and
    // every normal/AO/shadow call dominated the frame budget for fixed, known
    // sphere geometry; analytic hits also keep silhouettes mathematically
    // round at every resolution tier.

    // --- slender brass candelabra marking the front arc (no orb-like ringed lamps)
    // Emergency tier 4 leaves their halo flames in fs_main and skips the tiny
    // brass stems so every primary step avoids five more bounded fixtures.
    if (qualityTier() < 4) {
    for (var j = 0; j < 5; j = j + 1) {
        let ep = emitterPos(j);
        let ed = p - vec3<f32>(ep.x, 0.19, ep.z);
        let elim = max(d, 0.0) + 0.34;
        if (dot(ed, ed) < elim * elim) {
            let foot = sdCyl(p - vec3<f32>(ep.x, 0.010, ep.z), 0.072, 0.010);
            if (foot < d) { d = foot; m = 1.0; }
            let footR = sdTorusY(p - vec3<f32>(ep.x, 0.022, ep.z), 0.066, 0.008);
            if (footR < d) { d = footR; m = 1.0; }
            let stem = sdCapsule(p, vec3<f32>(ep.x, 0.028, ep.z), vec3<f32>(ep.x, 0.262, ep.z), 0.0135);
            if (stem < d) { d = stem; m = 1.0; }
            let knop = length(p - vec3<f32>(ep.x, 0.118, ep.z)) - 0.024;
            if (knop < d) { d = knop; m = 1.0; }
            let knop2 = length(p - vec3<f32>(ep.x, 0.196, ep.z)) - 0.018;
            if (knop2 < d) { d = knop2; m = 1.0; }
            let pan = sdCyl(p - vec3<f32>(ep.x, 0.272, ep.z), 0.058, 0.010);
            if (pan < d) { d = pan; m = 1.0; }
            let panR = sdTorusY(p - vec3<f32>(ep.x, 0.283, ep.z), 0.055, 0.007);
            if (panR < d) { d = panR; m = 1.0; }
            let wickC = sdCyl(p - vec3<f32>(ep.x, 0.290, ep.z), 0.021, 0.012);
            if (wickC < d) { d = wickC; m = 1.0; }
            // small flame-shaped candle end (warm glowing, mat 6 -> candle-like emission)
            let flame = length((p - vec3<f32>(ep.x, 0.326, ep.z)) * vec3<f32>(1.0, 0.72, 1.0)) - 0.024;
            if (flame < d) { d = flame; m = 6.0; }
        }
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
            // wax column: slumped melt profile with a rounded lip, sculpted drip tongues
            // ending in beads, and a shallow melted pool crater around the wick
            let cqx = p.x - cp.x;
            let cqz = p.z - cp.z;
            let rr = length(vec2<f32>(cqx, cqz));
            let ang = atan2(cqz, cqx);
            let below = ch - p.y;
            let cf = f32(c);
            let wd = waxDrip(ang, below, c);
            let slump = 0.0045 * smoothstep(0.0, ch, p.y);
            // low-frequency only: keeps the wax column smooth and turned, never
            // ringed like a stack of discs; the real drip tongues are sculpted below
            let ripple = 0.0009 * sin(ang * 3.0 + cf * 2.0);
            let waxR = 0.056 + slump + ripple + 0.004 * wd.x;
            let rnd = 0.008;
            let radial = rr - waxR + rnd;
            let vert = abs(p.y - ch * 0.5) - ch * 0.5 + rnd;
            let wax = min(max(radial, vert), 0.0) + length(vec2<f32>(max(radial, 0.0), max(vert, 0.0))) - rnd;
            // sculpted drip tongues hanging down the camera-facing flank, each ending
            // in a heavy rounded bead that merges smoothly into the melted lip
            let face = atan2(4.25 - cp.z, 0.0 - cp.x);
            let angA = face + 0.34 * (cf - 1.0);
            let lenA = 0.125 + 0.055 * sin(cf * 4.1 + 0.7);
            let angB = face - 1.05 + 0.22 * sin(cf * 2.3);
            let lenB = 0.065 + 0.035 * sin(cf * 2.7 + 2.0);
            let topA = vec3<f32>(cp.x + 0.063 * cos(angA), ch - 0.002, cp.z + 0.063 * sin(angA));
            let botA = vec3<f32>(cp.x + 0.065 * cos(angA + 0.05), ch - lenA, cp.z + 0.065 * sin(angA + 0.05));
            let topB = vec3<f32>(cp.x + 0.061 * cos(angB), ch - 0.002, cp.z + 0.061 * sin(angB));
            let botB = vec3<f32>(cp.x + 0.064 * cos(angB - 0.05), ch - lenB, cp.z + 0.064 * sin(angB - 0.05));
            let dripA = min(sdCapsule(p, topA, botA, 0.0094), sdEllipsoid(p - botA, vec3<f32>(0.0148, 0.0185, 0.0148)));
            let dripB = min(sdCapsule(p, topB, botB, 0.0084), sdEllipsoid(p - botB, vec3<f32>(0.0128, 0.0158, 0.0128)));
            let waxAll = smin(wax, min(dripA, dripB), 0.007);
            if (waxAll < d) { d = waxAll; m = 8.0; }
            // melted top pool with a concave crater around the wick and raised rim lip
            let poolE = sdEllipsoid(p - vec3<f32>(cp.x, ch - 0.008, cp.z), vec3<f32>(0.058, 0.017, 0.058));
            let crater = length(p - vec3<f32>(cp.x, ch + 0.052, cp.z)) - 0.050;
            let pool = smax(poolE, -crater, 0.006);
            if (pool < d) { d = pool; m = 8.0; }
            let wick = sdCapsule(p, vec3<f32>(cp.x, ch + 0.002, cp.z), vec3<f32>(cp.x, ch + 0.030, cp.z), 0.0042);
            if (wick < d) { d = wick; m = 12.0; }
            // pooled wax runoff on the brass dish (two irregular splats per candle)
            let pa = cf * 2.1 + 0.6;
            let puddleA = sdEllipsoid(p - vec3<f32>(cp.x + 0.078 * cos(pa), 0.030, cp.z + 0.078 * sin(pa)), vec3<f32>(0.032, 0.013, 0.022));
            let puddleB = sdEllipsoid(p - vec3<f32>(cp.x + 0.064 * cos(pa + 2.3), 0.027, cp.z + 0.064 * sin(pa + 2.3)), vec3<f32>(0.021, 0.010, 0.017));
            let runoffs = min(puddleA, puddleB);
            if (runoffs < d) { d = runoffs; m = 8.0; }
            if (lit > 0.02) {
                let sc = 0.62 + 0.38 * lit;
                let t = timeNow();
                let fbase = vec3<f32>(cp.x, ch + 0.020, cp.z);
                let sway = vec2<f32>(0.008 * sin(t * 2.7 + cf * 1.7) + 0.003 * sin(t * 5.9 + cf * 0.4), 0.006 * cos(t * 3.3 + cf * 0.6) + 0.0025 * sin(t * 6.7 + cf * 1.1));
                let fq = p - fbase;
                let bulb = length(fq - vec3<f32>(0.0, 0.030 * sc, 0.0)) - 0.0305 * sc;
                let tip = sdEllipsoid(fq - vec3<f32>(sway.x * 0.40, 0.088 * sc, sway.y * 0.40), vec3<f32>(0.0225, 0.072, 0.0225) * sc);
                let fl = smin(bulb, tip, 0.018 * sc);
                if (fl < d) { d = fl; m = 9.0; }
            }
        }
    }

    // --- aged séance props (decoration only; all outside the track and emitters)
    // Skipped in secondary marches (AO/shadow/refraction/reflection) and bounded by
    // tight AABBs so scattered rays pay almost nothing.
    // Phone/low tiers skip the purely decorative background props (each scene
    // step otherwise pays six oriented AABB bound tests even when they are off
    // screen) so the table, track, pearls, cloche, ghost, candles and gate own
    // the budget.
    if (withProps && qualityTier() < 3) {
        // grimoire: leather tome with brass plates, gilded pages and silk ribbon (rear-center ledge)
        {
            let q = max(abs(p - vec3<f32>(-1.35, 0.045, -1.85)) - vec3<f32>(0.35, 0.05, 0.35), vec3<f32>(0.0));
            let dl = max(d, 0.0);
            if (dot(q, q) < dl * dl) {
                let gc = p - vec3<f32>(-1.35, 0.0, -1.85);
                let lx = 0.939373 * gc.x - 0.342898 * gc.z;
                let lz = 0.342898 * gc.x + 0.939373 * gc.z;
                let ly = p.y;
                let pTop = sdRoundBox(vec3<f32>(lx - 0.006, ly - 0.078, lz), vec3<f32>(0.252, 0.012, 0.182), 0.009);
                let pBody = sdRoundBox(vec3<f32>(lx - 0.006, ly - 0.034, lz), vec3<f32>(0.252, 0.034, 0.182), 0.010);
                let pSpine = sdRoundBox(vec3<f32>(lx + 0.236, ly - 0.047, lz), vec3<f32>(0.022, 0.046, 0.182), 0.018);
                let pRib = sdRoundBox(vec3<f32>(lx + 0.155, ly - 0.005, lz - 0.212), vec3<f32>(0.016, 0.0035, 0.048), 0.002);
                let gd = min(min(pTop, pBody), min(pSpine, pRib));
                if (gd < d) { d = gd; m = 14.0; }
            }
        }

        // dried botanicals in a celadon bud vase (rear-left ledge, clear of the oval)
        {
            let q = max(abs(p - vec3<f32>(-2.10, 0.46, -1.75)) - vec3<f32>(0.27, 0.47, 0.17), vec3<f32>(0.0));
            let dl = max(d, 0.0);
            if (dot(q, q) < dl * dl) {
                let lp = p - vec3<f32>(-2.10, 0.0, -1.75);
                var bd = sdEllipsoid(lp - vec3<f32>(0.0, 0.115, 0.0), vec3<f32>(0.076, 0.113, 0.076));
                let vneck = sdCapsule(lp, vec3<f32>(0.0, 0.195, 0.0), vec3<f32>(0.0, 0.262, 0.0), 0.026);
                bd = smin(bd, vneck, 0.012);
                let mouth = vec3<f32>(0.0, 0.262, 0.0);
                let h0 = vec3<f32>(-0.190, 0.662, 0.048);
                let h1 = vec3<f32>(0.156, 0.742, -0.032);
                let h2 = vec3<f32>(-0.064, 0.866, -0.062);
                let h3 = vec3<f32>(0.216, 0.578, 0.072);
                let h4 = vec3<f32>(0.048, 0.764, 0.114);
                let st0 = sdCapsule(lp, mouth, h0, 0.0045);
                let st1 = sdCapsule(lp, mouth, h1, 0.0045);
                let st2 = sdCapsule(lp, mouth, h2, 0.0040);
                let st3 = sdCapsule(lp, mouth, h3, 0.0040);
                let st4 = sdCapsule(lp, mouth, h4, 0.0040);
                let f0 = length(lp - h0) - 0.032;
                let f1 = length(lp - h1) - 0.030;
                let f2 = length(lp - h2) - 0.036;
                let f3 = length(lp - h3) - 0.029;
                let f4 = sdOcta(lp - h4, 0.030);
                let stems = min(min(min(st0, st1), min(st2, st3)), st4);
                let blooms = min(min(min(f0, f1), min(f2, f3)), f4);
                let bot = min(min(bd, stems), blooms);
                if (bot < d) { d = bot; m = 17.0; }
            }
        }

        // brass hand bell (right-rear ledge, clear of the oval)
        {
            let q = max(abs(p - vec3<f32>(2.15, 0.195, -1.55)) - vec3<f32>(0.13, 0.21, 0.13), vec3<f32>(0.0));
            let dl = max(d, 0.0);
            if (dot(q, q) < dl * dl) {
                let bl = p - vec3<f32>(2.15, 0.0, -1.55);
                let lip = sdEllipsoid(bl - vec3<f32>(0.0, 0.052, 0.0), vec3<f32>(0.115, 0.050, 0.115));
                let body = sdEllipsoid(bl - vec3<f32>(0.0, 0.112, 0.0), vec3<f32>(0.094, 0.070, 0.094));
                let dome = sdEllipsoid(bl - vec3<f32>(0.0, 0.182, 0.0), vec3<f32>(0.068, 0.082, 0.068));
                let bell = smin(smin(lip, body, 0.022), dome, 0.022);
                let hnd = sdCapsule(bl, vec3<f32>(0.0, 0.246, 0.0), vec3<f32>(0.0, 0.378, 0.0), 0.015);
                let knop = length(bl - vec3<f32>(0.0, 0.278, 0.0)) - 0.024;
                let bd = min(bell, min(hnd, knop));
                if (bd < d) { d = bd; m = 16.0; }
            }
        }

        // rear-right spirit-photo fan on the back table ledge (outside the ring)
        {
            let q = max(abs(p - vec3<f32>(1.38, 0.010, -1.84)) - vec3<f32>(0.28, 0.022, 0.18), vec3<f32>(0.0));
            let dl = max(d, 0.0);
            if (dot(q, q) < dl * dl) {
                var cd = 1e9;
                for (var ci = 5; ci < 8; ci = ci + 1) {
                    cd = min(cd, sdCardAt(p, cardSpec(ci)));
                }
                if (cd < d) { d = cd; m = 15.0; }
            }
        }

        // amethyst spirit-crystal cluster on a brass offering dish (right-front)
        {
            let q = max(abs(p - vec3<f32>(2.50, 0.145, 0.42)) - vec3<f32>(0.19, 0.155, 0.19), vec3<f32>(0.0));
            let dl = max(d, 0.0);
            if (dot(q, q) < dl * dl) {
                let l = p - vec3<f32>(2.50, 0.0, 0.42);
                let dish = sdCyl(l - vec3<f32>(0.0, 0.010, 0.0), 0.096, 0.010);
                let drim = sdTorusY(l - vec3<f32>(0.0, 0.021, 0.0), 0.096, 0.008);
                if (dish < d) { d = dish; m = 21.0; }
                if (drim < d) { d = drim; m = 1.0; }
                var cr = 1e9;
                cr = min(cr, sdCrystal(l, vec3<f32>(0.000, 0.155, 0.000), 0.052, 0.155, 0.02, 0.03));
                cr = min(cr, sdCrystal(l, vec3<f32>(-0.062, 0.108, -0.018), 0.034, 0.108, -0.22, 0.24));
                cr = min(cr, sdCrystal(l, vec3<f32>(0.060, 0.102, 0.010), 0.031, 0.098, 0.20, -0.32));
                cr = min(cr, sdCrystal(l, vec3<f32>(-0.022, 0.088, 0.056), 0.026, 0.082, 0.34, 0.06));
                cr = min(cr, sdCrystal(l, vec3<f32>(0.024, 0.074, -0.058), 0.023, 0.070, -0.34, -0.12));
                cr = min(cr, sdCrystal(l, vec3<f32>(-0.088, 0.064, 0.030), 0.022, 0.062, 0.16, 0.46));
                if (cr < d) { d = cr; m = 23.0; }
            }
        }

        // antique key ring with two keys (right-side ledge)
        {
            let q = max(abs(p - vec3<f32>(2.42, 0.012, 0.02)) - vec3<f32>(0.23, 0.022, 0.19), vec3<f32>(0.0));
            let dl = max(d, 0.0);
            if (dot(q, q) < dl * dl) {
                let kl = p - vec3<f32>(2.42, 0.0, 0.02);
                var kd = sdTorusY(kl - vec3<f32>(0.0, 0.008, 0.0), 0.040, 0.0055);
                let shaftA = sdCapsule(kl, vec3<f32>(0.0318, 0.008, 0.0170), vec3<f32>(0.1552, 0.008, 0.0829), 0.0058);
                let bowA = sdTorusY(kl - vec3<f32>(0.1764, 0.008, 0.0942), 0.023, 0.0052);
                let shaftB = sdCapsule(kl, vec3<f32>(-0.0224, 0.008, -0.0282), vec3<f32>(-0.0933, 0.008, -0.1175), 0.0055);
                let bowB = sdTorusY(kl - vec3<f32>(-0.1095, 0.008, -0.1378), 0.021, 0.0050);
                kd = min(min(kd, min(shaftA, bowA)), min(shaftB, bowB));
                if (kd < d) { d = kd; m = 18.0; }
            }
        }

        // sealing wax: seal disk, puddle and wax stick (right-side ledge)
        {
            let q = max(abs(p - vec3<f32>(2.50, 0.010, -0.70)) - vec3<f32>(0.13, 0.022, 0.085), vec3<f32>(0.0));
            let dl = max(d, 0.0);
            if (dot(q, q) < dl * dl) {
                let wl = p - vec3<f32>(2.50, 0.0, -0.70);
                var wd = sdCyl(wl - vec3<f32>(0.0, 0.007, 0.0), 0.031, 0.007);
                let puddle = sdEllipsoid(wl - vec3<f32>(0.008, 0.005, 0.006), vec3<f32>(0.044, 0.010, 0.040));
                let stick = sdCapsule(wl, vec3<f32>(-0.095, 0.010, 0.032), vec3<f32>(0.022, 0.010, 0.052), 0.0085);
                wd = min(min(wd, puddle), stick);
                if (wd < d) { d = wd; m = 19.0; }
            }
        }

        // antique brass armillary sphere with a cradled spirit jewel (left table ledge)
        {
            let q = max(abs(p - vec3<f32>(-2.60, 0.245, -0.58)) - vec3<f32>(0.16, 0.25, 0.16), vec3<f32>(0.0));
            let dl = max(d, 0.0);
            if (dot(q, q) < dl * dl) {
                let l = p - vec3<f32>(-2.60, 0.0, -0.58);
                var ad = sdCyl(l - vec3<f32>(0.0, 0.014, 0.0), 0.080, 0.014);
                ad = min(ad, sdTorusY(l - vec3<f32>(0.0, 0.026, 0.0), 0.076, 0.008));
                ad = min(ad, sdCapsule(l, vec3<f32>(0.0, 0.032, 0.0), vec3<f32>(0.0, 0.160, 0.0), 0.010));
                ad = min(ad, sdEllipsoid(l - vec3<f32>(0.0, 0.098, 0.0), vec3<f32>(0.024, 0.011, 0.024)));
                ad = min(ad, sdCyl(l - vec3<f32>(0.0, 0.166, 0.0), 0.040, 0.008));
                let aq = l - vec3<f32>(0.0, 0.255, 0.0);
                let ringE = sdTorusY(aq, 0.112, 0.0078);
                let ringM = sdTorusY(vec3<f32>(aq.x, aq.z, aq.y), 0.106, 0.0068);
                let c3 = cos(0.68);
                let s3 = sin(0.68);
                let q3 = vec3<f32>(aq.x, c3 * aq.y - s3 * aq.z, s3 * aq.y + c3 * aq.z);
                let ringT = sdTorusY(q3, 0.099, 0.0060);
                ad = min(ad, min(ringE, min(ringM, ringT)));
                if (ad < d) { d = ad; m = 1.0; }
                let pearl = length(aq) - 0.027;
                if (pearl < d) { d = pearl; m = 22.0; }
            }
        }
    }

    return vec2<f32>(d, m);
}

fn calcNormal(p: vec3<f32>, withGlass: bool, withProps: bool) -> vec3<f32> {
    let e = vec2<f32>(0.0012, -0.0012);
    let a = mapScene(p + vec3<f32>(e.x, e.y, e.y), withGlass, withProps).x;
    let b = mapScene(p + vec3<f32>(e.y, e.x, e.y), withGlass, withProps).x;
    let c = mapScene(p + vec3<f32>(e.y, e.y, e.x), withGlass, withProps).x;
    let d = mapScene(p + vec3<f32>(e.y, e.y, e.y), withGlass, withProps).x;
    return normalizeSafe(vec3<f32>(a - d, b - d, c - d) + vec3<f32>(1e-6, 0.0, 0.0));
}

fn march(ro: vec3<f32>, rd: vec3<f32>, withGlass: bool, tmax: f32, steps: i32, withProps: bool, stepK: f32) -> vec2<f32> {
    var t = 0.0;
    var m = -1.0;
    for (var i = 0; i < 96; i = i + 1) {
        if (i >= steps) { break; }
        let p = ro + rd * t;
        let h = mapScene(p, withGlass, withProps);
        if (h.x < 0.0011) {
            m = h.y;
            break;
        }
        t = t + h.x * stepK;
        if (t > tmax) { break; }
    }
    if (m < 0.0) { return vec2<f32>(tmax, -1.0); }
    return vec2<f32>(t, m);
}

// Penumbra-aware SDF soft shadow with a tight contact pass. The near taps
// create crisp grounding shadows where objects touch the table; the longer
// march gives broad candle/moon penumbrae. Runs only in the one-time bake.
fn softShadow(p: vec3<f32>, l: vec3<f32>) -> f32 {
    var res = 1.0;
    let maxS = qShadowSteps();
    if (maxS < 1) { return 1.0; }
    let tier = qualityTier();
    let minStep = select(0.022, 0.038, tier >= 2);
    let maxStep = select(0.22, 0.32, tier >= 2);
    // Hard-biased contact pass catches tight crevices far below the primary march.
    let c0 = mapScene(p + l * 0.012, false, false).x;
    let c1 = mapScene(p + l * 0.034, false, false).x;
    let c2 = mapScene(p + l * 0.072, false, false).x;
    let contact = min(min(18.0 * c0 / 0.012, 18.0 * c1 / 0.034), 18.0 * c2 / 0.072);
    res = min(res, contact);
    var t = 0.095;
    for (var i = 0; i < 24; i = i + 1) {
        if (i >= maxS) { break; }
        let h = mapScene(p + l * t, false, false).x;
        let pen = 11.0 * h / t;
        res = min(res, pen);
        t = t + clamp(h, minStep, maxStep);
        if (res < 0.012 || t > 3.4) { break; }
    }
    // Soften the very bottom of the penumbra so contact transitions read
    // creamy rather than stamped.
    return clamp(res, 0.0, 1.0) * clamp(res, 0.0, 1.0) * (3.0 - 2.0 * clamp(res, 0.0, 1.0));
}

fn calcAO(p: vec3<f32>, n: vec3<f32>) -> f32 {
    // Near-field contact AO + mid-field cavity AO + broad grounding.
    var occ = 0.0;
    var sca = 1.0;
    let maxN = qAoSamples();
    if (maxN < 1) { return 1.0; }
    for (var i = 0; i < 5; i = i + 1) {
        if (i >= maxN) { break; }
        let h = 0.012 + 0.062 * f32(i) + 0.022 * f32(i * i);
        let d = mapScene(p + n * h, false, false).x;
        let cavity = clamp((h - d) / max(h, 0.001), 0.0, 1.0);
        occ = occ + cavity * (h + 0.02) * sca;
        sca = sca * 0.70;
    }
    // Contact term: very short range occlusion for crisp seams under props.
    let dContact = mapScene(p + n * 0.008, false, false).x;
    let contactOcc = clamp((0.008 - dContact) / 0.008, 0.0, 1.0);
    return clamp(1.0 - (2.3 * occ + 0.45 * contactOcc) * qAoGain(), 0.0, 1.0);
}

// ---------------------------------------------------------------- environment & materials

fn hdriTint() -> vec3<f32> {
    let pal = chapPal();
    return mix(vec3<f32>(1.0), min(pal.moon * 1.65, vec3<f32>(1.55)), 0.30);
}

fn hdriAmbient(n: vec3<f32>) -> vec3<f32> {
    return hdriDiffuse(n) * hdriTint() * 0.030;
}

fn envColor(d: vec3<f32>) -> vec3<f32> {
    let pal = chapPal();
    // Image-based reflection environment: HDRI radiance carries the moon
    // window, softboxes, gothic tracery and warm practicals around every
    // curved surface. A small chapter-coloured haze floor keeps the darks
    // from collapsing on chapters whose ambient is tinted.
    var c = hdriSample(d) * hdriTint() * 0.36;
    c = c + pal.haze * 0.004 * smoothstep(-0.2, 0.85, d.y);
    return c;
}

// Polished-crystal moonlit environment for the cloche: cool moon-white softbox
// strips, gothic moon window with mullions and warm candle practical points, so
// the glass reads as clear crystal in a moonlit parlour.
fn glassEnvEx(d: vec3<f32>, stripAmt: f32, mullAmt: f32) -> vec3<f32> {
    let pal = chapPal();
    let ibl = hdriSpecular(d, 0.028) * hdriTint() * (0.32 + 0.22 * stripAmt);
    var c = vec3<f32>(0.0028, 0.0040, 0.0072) * (0.65 + 0.50 * pal.haze);
    let bd = dot(d, BOX_C);
    let invBd = 1.0 / max(bd, 0.08);
    let bu = dot(d, BOX_U) * invBd;
    let bv = dot(d, BOX_V) * invBd;
    let strip = smoothstep(0.08, 0.26, bd) * (1.0 - smoothstep(0.025, 0.075, abs(bu))) * (1.0 - smoothstep(0.45, 0.85, abs(bv)));
    let stripLine = smoothstep(0.10, 0.30, bd) * (1.0 - smoothstep(0.004, 0.014, abs(bu + 0.140))) * (1.0 - smoothstep(0.55, 0.92, abs(bv)));
    // second, cooler softbox strip mirrored on the front-left of the crystal
    let l2 = vec3<f32>(-0.5998, 0.2999, 0.7419);
    let r2 = vec3<f32>(0.7775, 0.0, 0.6287);
    let u2 = vec3<f32>(0.1885, 0.9539, -0.2332);
    let bd2 = dot(d, l2);
    let bu2 = dot(d, r2) / max(bd2, 0.08);
    let bv2 = dot(d, u2) / max(bd2, 0.08);
    let strip2 = smoothstep(0.30, 0.60, bd2) * (1.0 - smoothstep(0.018, 0.050, abs(bu2))) * (1.0 - smoothstep(0.50, 0.90, abs(bv2)));
    let coolStrip = smoothstep(0.984, 0.9992, max(dot(d, COOL_C), 0.0));
    let coolBroad = smoothstep(0.50, 0.95, max(dot(d, RIM_D), 0.0)) * 0.14;
    let warmPoint = smoothstep(0.972, 0.9992, max(dot(d, WARM_C), 0.0));
    let warm2 = smoothstep(0.972, 0.9992, max(dot(d, vec3<f32>(-0.3503, 0.1001, -0.9308)), 0.0));
    let win = smoothstep(0.80, 0.93, dot(d, WIN_C));
    let mull = smoothstep(0.04, 0.11, abs(fract(d.x * 8.0 + d.z * 2.5) - 0.5)) * smoothstep(0.04, 0.11, abs(fract(d.y * 8.0) - 0.5));
    let winMull = mix(0.72, 0.25 + 0.75 * mull, mullAmt);
    let coolTint = mix(vec3<f32>(0.92, 0.96, 1.0), pal.moon, 0.35);
    c = c + coolTint * strip * 0.18 * stripAmt;
    c = c + vec3<f32>(0.90, 0.95, 1.0) * stripLine * 1.00 * stripAmt;
    c = c + mix(vec3<f32>(0.78, 0.90, 1.0), pal.moon, 0.40) * strip2 * 0.12 * stripAmt;
    c = c + mix(vec3<f32>(0.50, 0.72, 1.0), pal.moon, 0.55) * coolStrip * 0.28;
    c = c + mix(vec3<f32>(0.30, 0.55, 0.85), pal.moon, 0.5) * coolBroad * 0.07;
    c = c + vec3<f32>(1.0, 0.68, 0.34) * (warmPoint * 0.05 + warm2 * 0.03);
    c = c + mix(pal.moon, vec3<f32>(0.85, 0.94, 1.0), 0.35) * win * winMull * 0.38;
    c = c + pal.haze * 0.012 * (0.6 + 0.4 * d.y);
    // Keep the tailored studio calligraphy, but let the measured HDRI drive
    // most of the reflected energy and colour.
    return ibl + c * 0.52;
}

// Width-preserving wrapper for sphere reflections (orbs keep the full strips).
fn glassEnv(d: vec3<f32>) -> vec3<f32> {
    // Physical polished-crystal environment: panoramic HDRI radiance only
    // (no painted softbox/window stripes); near-field scene reflections come
    // from orbSceneReflect().
    let pal = chapPal();
    let hard = hdriSpecular(d, 0.045) * hdriTint() * 0.95;
    return hard + envColor(d) * 0.45 + vec3<f32>(0.0028, 0.0040, 0.0072) * (0.55 + 0.35 * pal.haze);
}

// Dark near-black indigo backing seen through the clear cloche: a deep chamber
// with a faint moonlit gothic hint far behind the spirit so the cold ghost pops.
fn clocheRoom(rdir: vec3<f32>, t: f32) -> vec3<f32> {
    let pal = chapPal();
    let up = smoothstep(-0.85, 0.90, rdir.y);
    var c = mix(vec3<f32>(0.00025, 0.00060, 0.00170), pal.haze * 0.0016, 0.28 + 0.32 * up);
    // Faint HDRI radiance behind the crystal: the far room is a real
    // image-lit panorama rather than a flat fill.
    c = c + hdriSample(rdir) * hdriTint() * 0.020;
    // faint distant gothic tracery hint near the back of the chamber
    let back = smoothstep(0.0, 0.84, -rdir.z);
    let panelW = 1.0 - smoothstep(0.12, 0.40, abs(rdir.x + 0.03));
    let panelH = smoothstep(-0.62, 0.14, rdir.y) * (1.0 - smoothstep(0.58, 0.97, rdir.y));
    let archT = clamp((rdir.y + 0.2) / 1.1, 0.0, 1.0);
    let archW = 0.40 * (1.0 - archT) * (1.0 + 0.55 * archT);
    let archIn = 1.0 - smoothstep(archW - 0.05, archW + 0.05, abs(rdir.x + 0.03));
    let mullV = 1.0 - smoothstep(0.02, 0.05, abs(abs(rdir.x + 0.03) - 0.19));
    let mullH = 1.0 - smoothstep(0.02, 0.05, abs(rdir.y - 0.02));
    let bars = max(mullV, mullH);
    let pane = 1.0 - 0.80 * bars;
    let moonBack = (pal.moon * 0.55 + mix(vec3<f32>(0.72, 0.88, 1.0), pal.moon, 0.30) * 0.30)
        * panelW * panelH * (0.25 + 0.75 * archIn) * pane;
    c = c + moonBack * 0.15 * back;
    // cool depth vignette toward the edges of the dome interior
    let vig = 1.0 - smoothstep(0.25, 0.85, length(rdir.xy));
    c = c * (0.60 + 0.40 * vig);
    // faint low warm bounce from the table far below
    let low = smoothstep(0.15, -0.85, rdir.y);
    c = c + vec3<f32>(0.0045, 0.0022, 0.0008) * low;
    c = c + pal.haze * 0.0035 * smoothstep(0.30, 1.0, rdir.y);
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
    // deep figured mahogany: ribbon / flame figure with crotch curls
    let broad = fbm2(vec2<f32>(p.x * 0.42, p.z * 0.95 + 3.0));
    let curl = vnoise2(vec2<f32>(p.x * 0.75 + p.z * 0.22, p.z * 1.9 + broad * 1.4));
    let warp = 0.55 * broad + 0.45 * curl;
    let band = p.z + p.x * 0.055 + warp * 0.26 + 0.06 * sin(p.x * 1.7 + curl * 5.0);
    let ring = 0.5 + 0.5 * sin(band * 46.0 + 2.2 * sin(p.x * 1.3 + 1.0));
    let ring2 = 0.5 + 0.5 * sin(band * 118.0 + warp * 9.0);
    let streak = vnoise2(vec2<f32>(p.x * 3.2 + warp * 2.2, p.z * 34.0 + p.x * 0.6));
    let t = 0.50 + 0.22 * (ring - 0.5) + 0.14 * (ring2 - 0.5) + 0.36 * (streak - 0.5);
    let dark = vec3<f32>(0.024, 0.0070, 0.0036);
    let deep = vec3<f32>(0.062, 0.0175, 0.0080);
    let lite = vec3<f32>(0.145, 0.048, 0.019);
    var col = mix(dark, deep, clamp(t * 1.6, 0.0, 1.0));
    col = mix(col, lite, clamp((t - 0.52) * 2.4, 0.0, 1.0) * (0.55 + 0.45 * curl));
    // amber chatoyance in the figured bands
    col = col + vec3<f32>(0.040, 0.012, 0.0035) * smoothstep(0.55, 0.90, warp) * (0.35 + 0.65 * ring);
    return col * (0.86 + 0.24 * broad);
}

struct Mat {
    alb: vec3<f32>,
    metal: f32,
    rough: f32,
};

// Inlaid serpentine occult track + restrained outer border inlay.
// Returns (brass wire, dark obsidian body/groove, pearl/ivory rune gem).
// The raised channel top lies exactly along the sim chain path (trackInfo returns
// distance to the four arcs + three Bezier hairpins from sim.as), with orbs
// riding inside brass rails and a rune band.
fn tableInlay(p: vec3<f32>) -> vec3<f32> {
    let rr = length(p.xz);
    var brass = 0.0;
    var dark = 0.0;
    var pearl = 0.0;

    // ---- A. serpentine gameplay channel (exact Zuma path)
    let ti = trackInfo(p.xz);
    let td = ti.x;
    let along = ti.y;
    // Planar inlays repeat in xz; gate each one to its intended surface height
    // so the slab top's rail/gem pattern never projects down its side walls.
    let topInk = smoothstep(0.105, 0.116, p.y);
    // Narrower five-lap channels: keep dark bevel within 0.094 so adjacent
    // oval lanes read as separate inlaid rails while orbs sit cleanly inside.
    dark = max(dark, (1.0 - smoothstep(0.082, 0.094, td)) * 0.96);
    // slightly deeper engraved trough along the spine
    dark = max(dark, (1.0 - smoothstep(0.018, 0.027, td)) * 0.40);
    // Raised brass rails are real swept 3D tubes in mapScene; only the dark
    // obsidian channel is inlaid on the slab surface (no painted rail bands).

    // ---- ornamental ends: left-front origin seal + right-front veil basin
    let s0 = trackStart();
    let ds0 = length(p.xz - s0);
    dark = max(dark, (1.0 - smoothstep(0.036, 0.048, ds0)) * 0.94);
    brass = max(brass, polyMask(ds0 - 0.060, 0.0042) * topInk);
    pearl = max(pearl, (1.0 - smoothstep(0.014, 0.024, ds0)) * topInk);
    // small compass cross in the origin well
    let scx = abs(p.x - s0.x);
    let scz = abs(p.z - s0.y);
    brass = max(brass, (1.0 - smoothstep(0.004, 0.008, min(scx, scz))) * (1.0 - smoothstep(0.026, 0.036, ds0)) * 0.82 * topInk);
    // End basin is now a real carved 3D well with brass rim/floor rings in
    // mapScene; no painted end medallion remains on the tabletop.

    // The ghost now fires from inside the cloche; the old front launcher dais
    // is retired so the outer oval lane owns that table space cleanly.

    // ---- B. outer table border ring (r 2.72..2.84): subtle rim framing inlay
    if (rr > 2.72 && rr < 2.84 && p.y < 0.015) {
        let ang = atan2(p.z, p.x);
        brass = max(brass, polyMask(abs(rr - 2.752) - 0.0030, 0.0026) * 0.62);
        brass = max(brass, polyMask(abs(rr - 2.790) - 0.0024, 0.0022) * 0.54);
        dark = max(dark, polyMask(abs(rr - 2.770) - 0.0022, 0.0022) * 0.66);
        let a32 = ang * (32.0 / TAU);
        let k32 = floor(a32 + 0.5);
        let ub32 = (a32 - k32) * (TAU / 32.0) * rr;
        let par32 = ((i32(k32) % 2) + 2) % 2;
        let len32 = select(0.028, 0.016, par32 == 0);
        let tk32 = polyMask(ub32, 0.0020) * smoothstep(2.790 - len32, 2.794 - len32, rr) * (1.0 - smoothstep(2.786, 2.790, rr));
        brass = max(brass, tk32 * 0.58);
        let a8d = ang * (8.0 / TAU);
        let k8d = floor(a8d + 0.5);
        let u8d = (a8d - k8d) * (TAU / 8.0) * rr;
        let dr = rr - 2.770;
        let diamond = abs(u8d) / 0.030 + abs(dr) / 0.050;
        brass = max(brass, polyMask(diamond - 0.94, 0.07) * 0.64);
        dark = max(dark, polyMask(diamond - 1.04, 0.05) * 0.50);
        pearl = max(pearl, (1.0 - smoothstep(0.008, 0.013, length(vec2<f32>(u8d, dr)))) * 0.50);
    }

    // The old astrolabe band occupied r1.90..2.24, now filled by the five oval
    // laps; the outer border and rim stringing carry the framing detail.

    // ---- D. outer rim stringing, pearl bead course and fine engraving ticks (r 2.63..2.82)
    if (rr > 2.60 && rr < 2.84 && p.y < 0.015) {
        let angD = atan2(p.z, p.x);
        brass = max(brass, polyMask(abs(rr - 2.648) - 0.0032, 0.0028) * 0.56);
        brass = max(brass, polyMask(abs(rr - 2.792) - 0.0032, 0.0028) * 0.56);
        let a16D = angD * (16.0 / TAU);
        let k16D = floor(a16D + 0.5);
        let u16D = (a16D - k16D) * (TAU / 16.0) * rr;
        let beadD = length(vec2<f32>(u16D, rr - 2.720));
        brass = max(brass, polyMask(beadD - 0.020, 0.0038) * 0.54);
        pearl = max(pearl, (1.0 - smoothstep(0.010, 0.016, beadD)) * 0.72);
        let a8D = angD * (8.0 / TAU) + 0.5;
        let k8D = floor(a8D + 0.5);
        let u8D = (a8D - k8D) * (TAU / 8.0) * rr;
        let star8D = abs(u8D) / 0.022 + abs(rr - 2.720) / 0.050;
        dark = max(dark, polyMask(star8D - 0.90, 0.08) * 0.62);
        let a32D = angD * (32.0 / TAU);
        let k32D = floor(a32D + 0.5);
        let u32D = (a32D - k32D) * (TAU / 32.0) * rr;
        let tickD = polyMask(u32D, 0.0016) * smoothstep(2.654, 2.660, rr) * (1.0 - smoothstep(2.688, 2.694, rr));
        brass = max(brass, tickD * 0.46);
    }
    return vec3<f32>(clamp(brass, 0.0, 1.0), clamp(dark, 0.0, 1.0), clamp(pearl, 0.0, 1.0));
}

fn getMat(p: vec3<f32>, mat: i32) -> Mat {
    var m: Mat;
    m.alb = vec3<f32>(0.5, 0.5, 0.5);
    m.metal = 0.0;
    m.rough = 0.5;
    if (mat == 0) {
        let grain = vnoise2(vec2<f32>(p.x * 4.0, p.z * 38.0));
        let wear = vnoise2(vec2<f32>(p.x * 1.1 + 5.0, p.z * 1.7 + 2.0));
        let roughBase = 0.15 + 0.05 * grain + 0.12 * smoothstep(0.55, 0.85, wear);
        let inlay = tableInlay(p);
        if (inlay.x > 0.004 || inlay.y > 0.004 || inlay.z > 0.004) {
            var col = woodColor(p);
            var metal = 0.0;
            var rough = roughBase;
            let dk = clamp(inlay.y, 0.0, 1.0) * (1.0 - clamp(inlay.x, 0.0, 1.0) * 0.85);
            col = mix(col, vec3<f32>(0.009, 0.011, 0.018), dk);
            rough = mix(rough, 0.35, dk);
            let br = clamp(inlay.x, 0.0, 1.0);
            col = mix(col, vec3<f32>(0.78, 0.56, 0.25) * (0.91 + 0.09 * grain), br);
            metal = br;
            // satin cast brass (broad low-glare band, no grazing sparkle)
            rough = mix(rough, 0.42 + 0.06 * grain, br);
            let pr = clamp(inlay.z, 0.0, 1.0);
            col = mix(col, vec3<f32>(0.92, 0.86, 0.70), pr);
            metal = mix(metal, 0.0, pr);
            rough = mix(rough, 0.23, pr);
            m.alb = col;
            m.metal = metal;
            m.rough = rough;
        } else {
            m.alb = woodColor(p);
            m.metal = 0.0;
            m.rough = roughBase;
        }
    } else if (mat == 24) {
        // Deep veil well: wet blackened obsidian with faint brass ribbing and
        // a cold damp sheen so falling pearls read against it in 3D.
        let e0m = trackEnd();
        let angW = atan2(p.z - e0m.y, p.x - e0m.x);
        let ribs = 0.5 + 0.5 * sin(angW * 18.0 + p.y * 9.0);
        let damp = vnoise2(vec2<f32>(angW * 4.0, p.y * 14.0));
        let deep = smoothstep(0.0, -TRK_WELL_DEPTH, p.y - 0.10);
        m.alb = mix(vec3<f32>(0.016, 0.022, 0.032), vec3<f32>(0.050, 0.058, 0.072), ribs * 0.46 + damp * 0.30 + deep * 0.10);
        m.metal = 0.38 + 0.18 * ribs;
        m.rough = 0.12 + 0.14 * damp;
    } else if (mat == 25) {
        // Smooth turned satin-brass guide rail: no high-frequency engraving
        // noise so thin 3D tubes stay clean and anti-aliased at phone DPI.
        let brush = vnoise2(vec2<f32>(p.x * 2.2 + p.y * 5.0, p.z * 1.8));
        let patina = vnoise2(vec2<f32>(p.x * 0.8 + 3.0, p.z * 0.9 + 1.7));
        m.alb = mix(vec3<f32>(0.52, 0.34, 0.12), vec3<f32>(0.92, 0.72, 0.38), 0.42 + 0.38 * brush + 0.16 * patina);
        m.metal = 1.0;
        m.rough = 0.16 + 0.10 * brush + 0.08 * patina;
    } else if (mat == 1) {
        let n1 = vnoise2(vec2<f32>(p.x * 8.0 + p.y * 5.0, p.z * 7.0 + p.y * 4.0));
        let n2 = fbm2(vec2<f32>(p.x * 13.0 + p.y * 9.0, p.z * 11.0 - p.y * 7.0));
        let ang = atan2(p.z, p.x);
        var alb = mix(vec3<f32>(0.40, 0.27, 0.100), vec3<f32>(0.78, 0.61, 0.32), n1);
        var rg = 0.16 + 0.13 * n1;
        var gp = 0.0;
        let sided = abs(sin(ang * 12.0 + p.y * 6.0));
        gp = 0.5 + 0.5 * sin(p.y * 250.0 + 1.2 * sin(ang * 8.0));
        if (p.y < 0.34 && length(p.xz) > 0.30) {
            gp = max(gp, (1.0 - smoothstep(0.05, 0.32, sided)) * (1.0 - smoothstep(0.28, 0.34, p.y)));
        }
        // engraved rosette band on the emitter dishes
        let pr2 = p.x * p.x + p.z * p.z;
        if (p.y < 0.075 && pr2 > 2.2 && pr2 < 4.4) {
            for (var j = 0; j < 5; j = j + 1) {
                let ep = emitterPos(j);
                let dxe = p.x - ep.x;
                let dze = p.z - ep.z;
                if (dxe * dxe + dze * dze < 0.045) {
                    let ea = atan2(dze, dxe);
                    let er = length(vec2<f32>(dxe, dze));
                    let ros = 0.5 + 0.5 * cos(ea * 16.0 + p.y * 90.0);
                    gp = max(gp, smoothstep(0.55, 0.9, ros) * (1.0 - smoothstep(0.02, 0.05, abs(p.y - 0.042))) * smoothstep(0.04, 0.08, er) * (1.0 - smoothstep(0.10, 0.12, er)));
                }
            }
        }
        alb = alb * (0.96 + 0.06 * gp);
        // patina: umber tarnish + verdigris bloom in crevices only
        let crevice = smoothstep(0.52, 0.88, n2) * (0.40 + 0.60 * gp);
        let low = 1.0 - smoothstep(0.02, 0.12, p.y);
        let patina = clamp(crevice * 0.55 + low * 0.26, 0.0, 1.0);
        let verd = vec3<f32>(0.10, 0.22, 0.18);
        let umber = vec3<f32>(0.085, 0.054, 0.030);
        alb = mix(alb, mix(umber, verd, smoothstep(0.55, 0.90, n2 * 0.55 + 0.45 * gp)), patina * 0.70);
        let mt = 1.0 - 0.62 * patina;
        rg = mix(rg, 0.48, patina);
        m.alb = alb;
        m.metal = mt;
        m.rough = rg;
    } else if (mat == 3) {
        m.alb = vec3<f32>(0.0);
        m.metal = 0.0;
        m.rough = 0.5;
    } else if (mat == 8) {
        let n = vnoise2(vec2<f32>(p.x * 20.0, p.y * 30.0));
        let n2 = fbm2(vec2<f32>(p.x * 7.0 + 2.0, p.y * 9.0 + p.z * 5.0));
        // local candle frame: creamy translucent wax body, wet glossy drips + melt lip
        var ci = 0;
        var cd = 1e9;
        for (var c = 0; c < 3; c = c + 1) {
            let cp = candlePos(c);
            let ddx = p.x - cp.x;
            let ddz = p.z - cp.z;
            let dd = ddx * ddx + ddz * ddz;
            if (dd < cd) { cd = dd; ci = c; }
        }
        let cp = candlePos(ci);
        let ch = candleH(ci);
        let ang = atan2(p.z - cp.z, p.x - cp.x);
        let below = ch - p.y;
        let cf = f32(ci);
        let wd = waxDrip(ang, below, ci);
        let dripRidge = wd.x;
        let topMelt = 1.0 - smoothstep(0.0, 0.05, below);
        let streak = vnoise2(vec2<f32>(ang * 9.0 + cf, p.y * 24.0));
        // warm subsurface gradient: deeper peach/ochre at the base, amber-cream near the flame
        let topness = smoothstep(ch - 0.34, ch, p.y);
        let wBase = vec3<f32>(0.31, 0.22, 0.14);
        let wMid = vec3<f32>(0.70, 0.56, 0.38);
        let wTop = vec3<f32>(0.96, 0.88, 0.70);
        var wc = mix(wBase, wMid, smoothstep(0.0, 0.55, topness));
        wc = mix(wc, wTop, smoothstep(0.50, 1.0, topness));
        wc = wc * (0.84 + 0.24 * n * 0.8 + 0.12 * streak) + vec3<f32>(0.05, 0.02, 0.0) * (1.0 - n2) * topness;
        m.alb = mix(wc, vec3<f32>(1.0, 0.92, 0.74), clamp(dripRidge * 0.26 + topMelt * 0.22, 0.0, 0.55));
        m.metal = 0.0;
        m.rough = mix(0.36 + 0.14 * n + 0.10 * (1.0 - n2), 0.13, clamp(dripRidge * 0.8 + topMelt * 0.9, 0.0, 1.0));
    } else if (mat == 12) {
        m.alb = vec3<f32>(0.02, 0.015, 0.012);
        m.metal = 0.0;
        m.rough = 0.9;
    } else if (mat == 14) {
        let dx = p.x + 1.35;
        let dz = p.z + 1.85;
        let lx = 0.939373 * dx - 0.342898 * dz;
        let lz = 0.342898 * dx + 0.939373 * dz;
        let ly = p.y;
        let isRib = lz < -0.166 && abs(lx + 0.155) < 0.024 && ly < 0.014;
        let isPages = ly > 0.016 && ly < 0.075 && lx > -0.216 && lx < 0.253 && abs(lz) < 0.172;
        if (isRib) {
            let wv = 0.5 + 0.5 * sin(lx * 420.0 + lz * 42.0);
            m.alb = vec3<f32>(0.42, 0.032, 0.045) * (0.72 + 0.38 * wv);
            m.metal = 0.0;
            m.rough = 0.44;
        } else if (isPages) {
            let leaf = 0.5 + 0.5 * sin(ly * 950.0 + 1.7 * sin(lz * 26.0));
            let fox = vnoise2(vec2<f32>(lz * 40.0, ly * 180.0 + lx * 20.0));
            m.alb = mix(vec3<f32>(0.60, 0.51, 0.36), vec3<f32>(0.87, 0.77, 0.56), leaf) * (0.80 + 0.32 * fox);
            m.metal = 0.0;
            m.rough = 0.52 + 0.16 * fox;
        } else {
            let leather = fbm2(vec2<f32>(lx * 16.0 + lz * 5.0, lz * 16.0 - lx * 4.0));
            let pebble = vnoise2(vec2<f32>(lx * 90.0, lz * 90.0 + ly * 60.0));
            var alb = mix(vec3<f32>(0.085, 0.024, 0.019), vec3<f32>(0.205, 0.060, 0.030), pebble * 0.55 + leather * 0.45);
            var rg = 0.34 + 0.22 * pebble;
            var mt = 0.0;
            if (ly > 0.073) {
                let ox = lx - 0.006;
                let oz = lz;
                let rr = length(vec2<f32>(ox, oz));
                let ao = atan2(oz, ox);
                let ring = max(polyMask(rr - 0.100, 0.0040), polyMask(rr - 0.068, 0.0030));
                let a8 = ao * (8.0 / TAU);
                let k8 = floor(a8 + 0.5);
                let u8 = (a8 - k8) * (TAU / 8.0) * rr;
                let spokes = polyMask(u8, 0.0032) * smoothstep(0.014, 0.022, rr) * (1.0 - smoothstep(0.062, 0.068, rr));
                let hub = 1.0 - smoothstep(0.010, 0.015, rr);
                let foil = clamp(max(max(ring, spokes), hub), 0.0, 1.0);
                let a8b = (a8 + 0.5) - floor(a8 + 0.5);
                let u8b = a8b * (TAU / 8.0) * rr;
                let fl = 1.0 - smoothstep(0.012, 0.026, length(vec2<f32>(u8b, rr - 0.128)));
                let corner = 1.0 - smoothstep(0.046, 0.058, (0.252 - abs(ox)) + (0.182 - abs(oz)));
                let foilAll = clamp(max(foil, fl * 0.9), 0.0, 1.0) * (1.0 - corner);
                alb = mix(alb, vec3<f32>(0.86, 0.66, 0.30), foilAll);
                mt = foilAll;
                rg = mix(rg, 0.24 + 0.06 * pebble, foilAll);
                alb = mix(alb, vec3<f32>(0.88, 0.68, 0.32) * (0.88 + 0.12 * pebble), corner);
                mt = mix(mt, 1.0, corner);
                rg = mix(rg, 0.20 + 0.08 * pebble, corner);
            }
            let clasp = smoothstep(0.238, 0.246, lx) * (1.0 - smoothstep(0.030, 0.040, abs(lz))) * smoothstep(0.018, 0.028, ly) * (1.0 - smoothstep(0.062, 0.074, ly));
            if (clasp > 0.05) {
                alb = mix(alb, vec3<f32>(0.86, 0.66, 0.30), clasp);
                mt = mix(mt, 1.0, clasp);
                rg = mix(rg, 0.22, clasp);
            }
            if (lx < -0.224) {
                let band = polyMask(abs(lz) - 0.090, 0.006) + polyMask(abs(lz) - 0.030, 0.006);
                alb = mix(alb, vec3<f32>(0.70, 0.52, 0.22), clamp(band, 0.0, 1.0) * 0.85);
            }
            m.alb = alb;
            m.metal = mt;
            m.rough = rg;
        }
    } else if (mat == 15) {
        var ci = 0;
        var best = 1e9;
        var blx = 0.0;
        var blz = 0.0;
        for (var i = 0; i < 8; i = i + 1) {
            let sp = cardSpec(i);
            let ddx = p.x - sp.x;
            let ddz = p.z - sp.y;
            let cy = cos(-sp.z);
            let sy = sin(-sp.z);
            let lx0 = cy * ddx - sy * ddz;
            let lz0 = sy * ddx + cy * ddz;
            let dd = max(abs(lx0) / 0.050, abs(lz0) / 0.076);
            if (dd < best) { best = dd; ci = i; blx = lx0; blz = lz0; }
        }
        let lx = blx;
        let lz = blz;
        let paperN = vnoise2(vec2<f32>(lx * 140.0 + 2.0, lz * 140.0));
        let edgeWear = smoothstep(0.78, 1.0, best);
        var alb = mix(vec3<f32>(0.74, 0.66, 0.50), vec3<f32>(0.92, 0.85, 0.68), paperN);
        alb = mix(alb, vec3<f32>(0.38, 0.28, 0.16), edgeWear * 0.35);
        var mt = 0.0;
        var rg = 0.50 + 0.16 * paperN;
        let ink = vec3<f32>(0.16, 0.10, 0.06);
        let gilt = vec3<f32>(0.80, 0.62, 0.29);
        let bx = abs(lx) / 0.050;
        let bz = abs(lz) / 0.076;
        let bm = max(bx, bz);
        let frame = max(polyMask(bm - 0.91, 0.025), polyMask(bm - 0.83, 0.014));
        if (ci == 2 || ci == 7) {
            let backN = fbm2(vec2<f32>(lx * 60.0, lz * 60.0));
            let c2 = mix(vec3<f32>(0.018, 0.026, 0.068), vec3<f32>(0.045, 0.055, 0.125), backN);
            let la = abs(fract((lx + lz) * 58.0) - 0.5);
            let lb = abs(fract((lx - lz) * 58.0) - 0.5);
            let lat = max(polyMask(la - 0.075, 0.085), polyMask(lb - 0.075, 0.085));
            let dia = abs(lx) / 0.032 + abs(lz) / 0.052;
            let med = max(polyMask(dia - 0.94, 0.10), polyMask(dia - 0.66, 0.07));
            let gm = clamp(max(max(lat * 0.55, med), frame * 0.95), 0.0, 1.0);
            alb = mix(c2, gilt, gm);
            mt = gm * 0.85;
            rg = mix(0.52, 0.28, gm);
        } else if (ci == 3 || ci == 5) {
            let inner = 1.0 - smoothstep(0.68, 0.72, bm);
            let pn = vnoise2(vec2<f32>(lx * 110.0, lz * 110.0));
            var c3 = mix(vec3<f32>(0.045, 0.030, 0.020), vec3<f32>(0.23, 0.155, 0.10), 1.0 - smoothstep(0.0, 0.7, bm));
            let oval = length(vec2<f32>(lx / 0.030, (lz + 0.006) / 0.050));
            let bodyF = exp(-oval * oval * 1.25);
            let headF = exp(-(lx * lx + (lz + 0.030) * (lz + 0.030)) * 5200.0);
            let veilF = bodyF * (0.72 + 0.28 * pn);
            c3 = c3 + vec3<f32>(0.58, 0.52, 0.40) * (veilF * 0.40 + headF * 0.65);
            c3 = c3 * (1.0 - 0.45 * smoothstep(0.25, 0.85, bm));
            alb = mix(alb, c3, inner);
            let photoEdge = polyMask(bm - 0.715, 0.018);
            alb = mix(alb, gilt * 0.75, photoEdge);
            mt = photoEdge * 0.6;
        } else {
            alb = mix(alb, gilt, frame * 0.92);
            mt = frame * 0.85;
            rg = mix(rg, 0.26, frame);
            let r2 = length(vec2<f32>(lx, lz + 0.004));
            let a2 = atan2(lz + 0.004, lx);
            var motif = 0.0;
            if (ci == 0) {
                let sp8 = 0.5 + 0.5 * cos(a2 * 8.0);
                let starR = 0.019 + 0.018 * sp8;
                motif = max(polyMask(r2 - starR, 0.0032) * (1.0 - smoothstep(0.040, 0.044, r2)), polyMask(r2 - 0.044, 0.0024));
            } else if (ci == 1) {
                let moonD = length(vec2<f32>(lx - 0.003, lz + 0.006)) - 0.028;
                let cutD = length(vec2<f32>(lx - 0.014, lz + 0.002)) - 0.024;
                let cres = (1.0 - smoothstep(-0.003, 0.003, moonD)) * smoothstep(-0.003, 0.003, cutD);
                motif = max(cres, polyMask(r2 - 0.043, 0.0022));
            } else {
                let sp6 = 0.5 + 0.5 * cos(a2 * 6.0);
                motif = max(polyMask(r2 - (0.016 + 0.014 * sp6), 0.0030) * (1.0 - smoothstep(0.032, 0.036, r2)), polyMask(r2 - 0.040, 0.0024));
                let hub2 = 1.0 - smoothstep(0.006, 0.010, r2);
                motif = max(motif, hub2);
            }
            motif = motif * (1.0 - smoothstep(0.66, 0.74, bm));
            alb = mix(alb, mix(ink, gilt, 0.35), motif * 0.9);
            mt = max(mt, motif * 0.45);
            rg = mix(rg, 0.35, motif * 0.5);
        }
        m.alb = alb;
        m.metal = mt;
        m.rough = rg;
    } else if (mat == 16) {
        let lx = p.x - 2.15;
        let ly = p.y;
        let lz = p.z + 1.55;
        let rr = length(vec2<f32>(lx, lz));
        let ang = atan2(lz, lx);
        if (ly > 0.240 && rr < 0.040) {
            if (ly < 0.263) {
                m.alb = vec3<f32>(0.80, 0.58, 0.24);
                m.metal = 1.0;
                m.rough = 0.22;
            } else {
                let wg = vnoise2(vec2<f32>(lx * 110.0 + ly * 24.0, lz * 110.0));
                m.alb = mix(vec3<f32>(0.018, 0.012, 0.010), vec3<f32>(0.075, 0.042, 0.024), wg);
                m.metal = 0.0;
                m.rough = 0.26 + 0.16 * wg;
            }
        } else {
            let n = fbm2(vec2<f32>(ang * 2.6 + ly * 8.0, ly * 13.0));
            let n2 = vnoise2(vec2<f32>(ang * 9.0, ly * 40.0));
            var alb = mix(vec3<f32>(0.58, 0.38, 0.13), vec3<f32>(0.99, 0.80, 0.42), n * 0.65 + n2 * 0.35);
            var rg = 0.10 + 0.10 * n2;
            let rimB = 1.0 - smoothstep(0.055, 0.075, ly);
            alb = mix(alb, vec3<f32>(1.0, 0.84, 0.48), rimB * 0.5);
            rg = mix(rg, 0.08, rimB * 0.5);
            let bandY = smoothstep(0.108, 0.118, ly) * (1.0 - smoothstep(0.162, 0.172, ly));
            let scallop = 0.5 + 0.5 * sin(ang * 20.0 + 5.0 * sin(ly * 120.0));
            let eng = bandY * polyMask(scallop - 0.42, 0.22);
            alb = alb * (1.0 - 0.55 * eng);
            rg = rg + 0.10 * eng;
            let pat = clamp(smoothstep(0.52, 0.84, n) * 0.65 + (1.0 - smoothstep(0.17, 0.23, ly)) * 0.25 * smoothstep(0.4, 0.8, n2), 0.0, 1.0);
            alb = mix(alb, mix(vec3<f32>(0.085, 0.058, 0.032), vec3<f32>(0.11, 0.26, 0.20), smoothstep(0.5, 0.85, n2)), pat * 0.75);
            m.alb = alb;
            m.metal = 1.0 - 0.65 * pat;
            m.rough = mix(rg, 0.52, pat);
        }
    } else if (mat == 17) {
        let lx = p.x + 2.10;
        let ly = p.y;
        let lz = p.z + 1.75;
        let rr = length(vec2<f32>(lx, lz));
        if (ly < 0.268 && rr < 0.094) {
            let glaze = fbm2(vec2<f32>(lx * 22.0, ly * 18.0 + lz * 9.0));
            let crackle = vnoise2(vec2<f32>(lx * 70.0 + ly * 40.0, lz * 70.0 - ly * 20.0));
            if (ly > 0.238 || ly < 0.024) {
                let gn = vnoise2(vec2<f32>(lx * 80.0, lz * 80.0 + ly * 60.0));
                m.alb = mix(vec3<f32>(0.62, 0.44, 0.18), vec3<f32>(0.90, 0.70, 0.34), gn);
                m.metal = 1.0;
                m.rough = 0.24 + 0.10 * gn;
            } else {
                m.alb = mix(vec3<f32>(0.028, 0.055, 0.052), vec3<f32>(0.082, 0.135, 0.118), glaze) * (0.86 + 0.22 * crackle);
                m.metal = 0.0;
                m.rough = 0.14 + 0.10 * glaze;
            }
        } else {
            let stemC = mix(vec3<f32>(0.085, 0.080, 0.045), vec3<f32>(0.190, 0.155, 0.080), vnoise2(vec2<f32>(lx * 60.0 + ly * 20.0, lz * 60.0)));
            var alb = stemC;
            var rg = 0.72;
            var best = 1e9;
            var hcol = vec3<f32>(0.0);
            var hs = array<vec3<f32>, 6>(
                vec3<f32>(-0.190, 0.662, 0.048),
                vec3<f32>(0.156, 0.742, -0.032),
                vec3<f32>(-0.064, 0.866, -0.062),
                vec3<f32>(0.216, 0.578, 0.072),
                vec3<f32>(0.048, 0.764, 0.114),
                vec3<f32>(-0.125, 0.558, -0.108));
            var hr = array<vec3<f32>, 6>(
                vec3<f32>(0.036, 0.034, 0.036),
                vec3<f32>(0.022, 0.044, 0.022),
                vec3<f32>(0.019, 0.052, 0.019),
                vec3<f32>(0.033, 0.030, 0.033),
                vec3<f32>(0.033, 0.033, 0.033),
                vec3<f32>(0.029, 0.028, 0.029));
            var hc = array<vec3<f32>, 6>(
                vec3<f32>(0.40, 0.155, 0.215),
                vec3<f32>(0.72, 0.61, 0.42),
                vec3<f32>(0.32, 0.25, 0.45),
                vec3<f32>(0.36, 0.10, 0.115),
                vec3<f32>(0.42, 0.28, 0.12),
                vec3<f32>(0.56, 0.36, 0.34));
            for (var i = 0; i < 6; i = i + 1) {
                let qn = (vec3<f32>(lx, ly, lz) - hs[i]) / hr[i];
                let dn = length(qn);
                if (dn < best) { best = dn; hcol = hc[i]; }
            }
            if (best < 1.22) {
                let pet = vnoise2(vec2<f32>(lx * 150.0 + lz * 90.0, ly * 170.0));
                let pet2 = vnoise2(vec2<f32>(lx * 60.0 + ly * 40.0, lz * 60.0));
                let tipL = smoothstep(0.55, 1.15, best);
                alb = hcol * (0.62 + 0.42 * pet + 0.20 * pet2) + hcol * vec3<f32>(0.55, 0.45, 0.38) * tipL * 0.55;
                rg = 0.66 + 0.20 * pet;
            }
            m.alb = alb;
            m.metal = 0.0;
            m.rough = rg;
        }
    } else if (mat == 18) {
        let lx = p.x - 2.42;
        let lz = p.z - 0.02;
        let n = vnoise2(vec2<f32>(lx * 90.0, lz * 90.0));
        let tA = lx * 0.882 + lz * 0.471;
        let tB = -lx * 0.622 - lz * 0.783;
        if (tA > 0.030) {
            let sh = fbm2(vec2<f32>(tA * 22.0, lx * 40.0 + lz * 40.0));
            m.alb = mix(vec3<f32>(0.55, 0.37, 0.14), vec3<f32>(0.98, 0.80, 0.44), sh * 0.5 + n * 0.5);
            m.metal = 1.0;
            m.rough = 0.14 + 0.14 * n;
        } else if (tB > 0.026) {
            let rust = smoothstep(0.55, 0.85, n);
            m.alb = mix(vec3<f32>(0.045, 0.040, 0.042), vec3<f32>(0.24, 0.10, 0.04), rust * 0.8);
            m.metal = 0.75 * (1.0 - rust * 0.8);
            m.rough = 0.30 + 0.35 * rust;
        } else {
            m.alb = mix(vec3<f32>(0.42, 0.29, 0.12), vec3<f32>(0.88, 0.68, 0.34), n);
            m.metal = 0.85;
            m.rough = 0.24 + 0.15 * n;
        }
    } else if (mat == 19) {
        let lx = p.x - 2.50;
        let lz = p.z + 0.70;
        let ly = p.y;
        let n = vnoise2(vec2<f32>(lx * 70.0, lz * 70.0 + ly * 50.0));
        let rr = length(vec2<f32>(lx, lz));
        var alb = mix(vec3<f32>(0.28, 0.018, 0.025), vec3<f32>(0.52, 0.045, 0.050), n);
        let onDisk = smoothstep(0.016, 0.018, ly) * (1.0 - smoothstep(0.020, 0.024, rr));
        let groove = max(polyMask(rr - 0.018, 0.0022), polyMask(rr - 0.008, 0.0018));
        alb = alb * (1.0 - 0.5 * groove * onDisk);
        alb = alb + vec3<f32>(0.14, 0.03, 0.03) * (1.0 - smoothstep(0.004, 0.008, rr)) * onDisk;
        m.alb = alb;
        m.metal = 0.0;
        m.rough = 0.20 + 0.14 * n;
    } else if (mat == 21) {
        // turned séance plinth: dark lacquered ebony/onyx with cool veins + embossed emblem band
        // (local anchor at the jar's table position; heroScale enlarges about it)
        let hs21m = heroScale();
        let pj21 = (p - vec3<f32>(0.0, 0.0, JAR_Z)) / hs21m;
        let prr = length(pj21.xz);
        let ang = atan2(pj21.z, pj21.x);
        let veinN = fbm2(vec2<f32>(pj21.x * 3.0 + ang * 0.35, pj21.y * 4.0 + pj21.z * 2.5));
        let vein = pow(max(1.0 - abs(2.0 * veinN - 1.0), 0.0), 6.0);
        let base = mix(vec3<f32>(0.028, 0.018, 0.020), vec3<f32>(0.070, 0.048, 0.066), smoothstep(0.35, 0.85, veinN));
        var alb = base + vec3<f32>(0.050, 0.068, 0.090) * vein * 0.60 + vec3<f32>(0.030, 0.016, 0.006) * (1.0 - smoothstep(0.15, 0.55, veinN));
        let bandM = smoothstep(0.078, 0.083, pj21.y) * (1.0 - smoothstep(0.093, 0.098, pj21.y));
        let cellA = ang * 24.0 / TAU;
        let kA = floor(cellA + 0.5);
        let uA = (cellA - kA) * (TAU / 24.0) * prr;
        let emblem = bandM * max(polyMask(uA, 0.009), 1.0 - smoothstep(0.018, 0.026, length(vec2<f32>(uA + 0.030, (pj21.y - 0.088) * 2.0))));
        alb = mix(alb, vec3<f32>(0.28, 0.20, 0.085), clamp(emblem, 0.0, 1.0) * 0.65);
        m.alb = alb;
        m.metal = clamp(emblem, 0.0, 1.0) * 0.70;
        m.rough = mix(0.14, 0.28, clamp(emblem, 0.0, 1.0));
    } else if (mat == 23) {
        // amethyst spirit-crystal cluster: violet core, smoky phantoms toward the base,
        // pale lilac-clear terminations at the points
        let lx = p.x - 2.50;
        let lz = p.z - 0.42;
        let n = fbm2(vec2<f32>(lx * 22.0 + p.y * 7.0, lz * 22.0 - p.y * 5.0));
        let band = vnoise2(vec2<f32>(p.y * 34.0 + lx * 9.0, lz * 9.0 + n * 2.2));
        let tip = smoothstep(0.045, 0.285, p.y);
        let vBase = mix(vec3<f32>(0.050, 0.018, 0.060), vec3<f32>(0.22, 0.070, 0.165), clamp(n * 0.72 + 0.30, 0.0, 1.0));
        let vTip = vec3<f32>(0.62, 0.42, 0.53);
        var alb = mix(vBase, vTip, clamp(tip * 0.42 + 0.14 * band, 0.0, 1.0));
        alb = alb * (0.78 + 0.28 * band) + vec3<f32>(0.055, 0.022, 0.048) * smoothstep(0.72, 0.96, n);
        m.alb = alb;
        m.metal = 0.0;
        m.rough = 0.055 + 0.09 * n;
    }
    return m;
}

// Spectral veiled visage carried inside the trapped-spirit orb: recessed
// pale mask, deep sorrowful sockets with icy pupils, hooded veil rim and a
// trailing shroud. All geometry stays inside the orb sphere so the five track
// laps remain clear while the ghost stays unmistakable at a glance.
struct OrbVisage {
    front: f32,
    faceR: f32,
    face: f32,
    hoodFill: f32,
    hoodWisp: f32,
    veilRim: f32,
    body: f32,
    brow: f32,
    cheek: f32,
    eyeSocket: f32,
    eyeMask: f32,
    eyeIris: f32,
    eyeHalo: f32,
    eyePupil: f32,
    eyeSpec: f32,
    nose: f32,
    mouth: f32,
}

fn ghostOrbVisage(u: f32, v: f32, w: f32, t: f32) -> OrbVisage {
    let front = smoothstep(-0.32, 0.28, w);
    // Tapered veil hood: narrow crown above, broad draped shoulders below.
    let hoodW = mix(0.86, 0.58, smoothstep(-0.08, 0.62, v));
    let hoodR = length(vec2<f32>(u / hoodW, (v - 0.04) / 0.69));
    let hoodFill = front * (1.0 - smoothstep(0.84, 1.06, hoodR));
    let angH = atan2(v - 0.04, u);
    let wispMod = 0.50 + 0.30 * sin(angH * 5.0 + 0.9) + 0.20 * sin(angH * 13.0 - 0.4);
    let hoodWisp = front * smoothstep(0.68, 0.91, hoodR) * (1.0 - smoothstep(0.98, 1.18, hoodR))
        * clamp(wispMod, 0.0, 1.0)
        * smoothstep(-0.52, 0.20, v + 0.11 * sin(angH * 3.0));
    // Gaunt oval mask: high brow, sunken cheeks, tapered chin.
    let faceR = length(vec2<f32>(u / 0.335, (v - 0.065) / 0.430));
    let faceGate = 1.0 - smoothstep(0.84, 1.06, faceR);
    let face = front * (1.0 - smoothstep(0.70, 1.02, faceR));
    let cheek = front * faceGate * smoothstep(0.15, 0.42, abs(u)) * (1.0 - smoothstep(0.52, 0.97, faceR));
    // Ragged veil framing the face, broken into drifting filaments.
    let angF = atan2(v - 0.065, u);
    let veilNoise = 0.46 + 0.34 * sin(angF * 4.0 + 1.2 * sin(angF * 3.0 - t * 0.25))
        + 0.20 * sin(u * 9.0 - v * 6.0 + t * 0.32);
    let veilRim = front * smoothstep(0.82, 0.97, faceR) * (1.0 - smoothstep(1.05, 1.23, faceR))
        * clamp(veilNoise, 0.0, 1.0) * smoothstep(-0.72, 0.22, v + 0.12 * sin(u * 6.0 + t * 0.4));
    // Translucent shroud flowing down inside the sphere.
    let shW = mix(0.78, 1.12, clamp((0.12 - v) * 1.1, 0.0, 1.0));
    let shX = abs(u) / shW;
    let body = front * (1.0 - smoothstep(0.00, 0.16, v)) * smoothstep(-1.90, -0.65, v)
        * (1.0 - smoothstep(0.64, 1.0, shX));
    // Sorrowful almond eyes: tilted outer corners, deep soft sockets.
    let av = abs(u) - 0.132;
    let ev = v - 0.125 + av * 0.20;
    let eyeL = length(vec2<f32>(av / 0.094, ev / 0.040));
    let eyeL2 = length(vec2<f32>(av / 0.150, ev / 0.085));
    let eyeSocket = front * faceGate * (1.0 - smoothstep(0.44, 1.20, eyeL2));
    let eyeMask = front * faceGate * (1.0 - smoothstep(0.54, 1.04, eyeL));
    let eyeIris = front * faceGate * exp(-pow(av / 0.036, 2.0) - pow(ev / 0.021, 2.0));
    let eyeHalo = front * faceGate * exp(-pow(av / 0.092, 2.0) - pow(ev / 0.064, 2.0));
    let eyePupil = front * faceGate * exp(-pow(av / 0.014, 2.0) - pow(ev / 0.013, 2.0));
    let eyeSpec = front * faceGate * exp(-pow((av + 0.012) / 0.008, 2.0) - pow((ev + 0.008) / 0.007, 2.0));
    // Soft brow shadow above the sockets.
    let bv = v - 0.228 + abs(av) * 0.22;
    let brow = front * faceGate * exp(-pow(bv / 0.032, 2.0))
        * (1.0 - smoothstep(0.03, 0.22, abs(av)));
    // Delicate nose ridge and muted parted lips.
    let nose = front * faceGate * exp(-pow(u / 0.026, 2.0))
        * smoothstep(-0.015, 0.025, v) * (1.0 - smoothstep(0.105, 0.150, v));
    let md = length(vec2<f32>(u / 0.072, (v + 0.088) / 0.042));
    let mouth = front * faceGate * (1.0 - smoothstep(0.42, 1.02, md));
    var o: OrbVisage;
    o.front = front;
    o.faceR = faceR;
    o.face = face;
    o.hoodFill = hoodFill;
    o.hoodWisp = hoodWisp;
    o.veilRim = veilRim;
    o.body = body;
    o.brow = brow;
    o.cheek = cheek;
    o.eyeSocket = eyeSocket;
    o.eyeMask = eyeMask;
    o.eyeIris = eyeIris;
    o.eyeHalo = eyeHalo;
    o.eyePupil = eyePupil;
    o.eyeSpec = eyeSpec;
    o.nose = nose;
    o.mouth = mouth;
    return o;
}

// Circular trapped-spirit core: a deep cobalt plasma sphere wrapped around a
// pale veiled specter (hood, sorrowful eyes, trailing shroud) plus rising
// spirit flame, aurora ribbons and one central ember. Everything remains
// inside the sphere so all five track laps stay clear.
fn ghostOrbEmission(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> vec3<f32> {
    let t = timeNow();
    let pal = chapPal();
    let mood = clamp(F.h1.z, 0.0, 1.0);
    let pop = clamp(F.h5.z, 0.0, 1.0);
    let flash = clamp(F.h1.w, 0.0, 1.0);
    let wg = clamp(F.h8.z, 0.0, 1.0);
    let ndv = clamp(dot(n, -rd), 0.0, 1.0);
    let rimW = 1.0 - ndv;
    let pulse = 0.72 + 0.24 * mood + 0.24 * pop + 0.28 * flash + 0.12 * wg;
    let q = ghostModel((p - vec3<f32>(0.0, 0.0, JAR_Z)) / heroScale(), ghostBob());
    let u = q.x / GHOST_R;
    let v = q.y / GHOST_R;
    let w = q.z / GHOST_R;
    let rr = length(vec2<f32>(u, v));
    let ang = atan2(v, u);
    let front = smoothstep(-0.25, 0.62, w);
    // Camera tilt projects the front hemisphere low; remap art space into
    // projected screen space so the veiled face sits centered and the full
    // hood + trailing shroud fill the visible orb.
    let vis = ghostOrbVisage(u, (v - 0.50) / 0.72, w, t);

    let swirl = fbm2(vec2<f32>(ang * 1.35 + t * 0.14, v * 2.9 - t * 0.11));
    let cloud = fbm2(vec2<f32>(u * 4.2 + 1.15 * sin(v * 5.2 - t * 0.19), v * 4.7 - t * 0.13 + 0.9 * sin(u * 4.4 + t * 0.08)));
    let fine = fbm2(vec2<f32>(u * 10.5 + t * 0.07, v * 9.4 - w * 5.5 - t * 0.05));

    // Luminous spirit flame rising through the centre (wavy spine, tapered tip).
    let sway = 0.060 * sin(v * 7.4 + t * 0.62) + 0.030 * sin(v * 13.5 - t * 0.41 + 1.7);
    let fx = u - sway * smoothstep(-0.55, 0.55, v);
    let flameW = 0.082 + 0.032 * (0.5 + 0.5 * v);
    let flame = exp(-pow(fx / flameW, 2.0)) * smoothstep(-0.62, -0.16, v) * (1.0 - smoothstep(0.24, 0.64, v));
    let flameCore = exp(-pow(fx / 0.028, 2.0)) * smoothstep(-0.38, 0.03, v) * (1.0 - smoothstep(0.16, 0.48, v));

    // Counter-orbiting spectral crescents wrap the flame at uneven radii.
    let armR1 = 0.54 + 0.065 * sin(ang + 1.10 + t * 0.21);
    let armA = exp(-pow((rr - armR1) / 0.048, 2.0))
        * pow(clamp(0.5 + 0.5 * cos(ang - 0.42 - 0.34 * sin(t * 0.23)), 0.0, 1.0), 4.0);
    let armR2 = 0.71 + 0.050 * sin(ang * 2.0 - t * 0.18);
    let armB = exp(-pow((rr - armR2) / 0.034, 2.0))
        * pow(clamp(0.5 + 0.5 * cos(ang + 2.18 + 0.30 * sin(t * 0.17)), 0.0, 1.0), 5.0);

    let ribbonA = pow(clamp(0.5 + 0.5 * sin(v * 13.0 - ang * 2.0 + swirl * 3.6 - t * 0.72), 0.0, 1.0), 8.0)
        * smoothstep(0.10, 0.42, rr) * (1.0 - smoothstep(0.84, 0.99, rr));
    let ribbonB = pow(clamp(0.5 + 0.5 * sin(v * 19.0 + ang - rr * 4.5 + cloud * 3.6 + t * 0.48), 0.0, 1.0), 14.0)
        * smoothstep(0.08, 0.34, rr) * (1.0 - smoothstep(0.86, 1.0, rr));
    let veins = pow(clamp(1.0 - abs(2.0 * fine - 1.0), 0.0, 1.0), 4.0);
    let sparks = pow(clamp(0.5 + 0.5 * sin(u * 47.0 + cloud * 5.0 + t * 0.70) * sin(v * 43.0 - swirl * 4.0 - t * 0.55), 0.0, 1.0), 20.0);

    // Two asymmetric forked arcs of static electricity thread the vortex.
    let bolt1x = 0.23 * sin(v * 5.4 + t * 0.42 + swirl * 1.8) + 0.072 * sin(v * 12.5 - t * 0.35);
    let boltA = exp(-pow((u - bolt1x) / 0.023, 2.0)) * smoothstep(-0.60, -0.28, v) * (1.0 - smoothstep(0.28, 0.56, v))
        * (0.62 + 0.38 * sin(v * 13.0 + t * 0.82 + swirl * 3.0));
    let bolt2x = -0.20 + 0.26 * sin(v * 3.9 - t * 0.31 + 1.5) + 0.090 * sin(v * 9.5 + t * 0.26);
    let boltB = exp(-pow((u - bolt2x) / 0.020, 2.0)) * smoothstep(-0.48, -0.18, v) * (1.0 - smoothstep(0.35, 0.62, v))
        * (0.58 + 0.42 * sin(v * 11.0 - t * 0.68 + 0.8));

    let hd = q - vec3<f32>(0.0, -0.010, GHOST_R * 0.30);
    let heart = exp(-dot(hd, hd) * 118.0);
    let heartHalo = exp(-dot(hd, hd) * 26.0);
    let keyWrap = clamp((dot(n, normalize(vec3<f32>(-0.38, 0.56, 0.74))) + 0.45) / 1.45, 0.0, 1.0);
    let warmD = pow(clamp(dot(n, normalize(vec3<f32>(0.68, 0.16, 0.72))), 0.0, 1.0), 2.2);

    let cDeep = vec3<f32>(0.0018, 0.0065, 0.0400) + pal.ghost * 0.0010;
    let cBlue = mix(vec3<f32>(0.014, 0.068, 0.500), pal.ghost, 0.08);
    let cCyan = vec3<f32>(0.10, 0.47, 1.00);
    let cIce = vec3<f32>(0.46, 0.80, 1.00);
    let cWhite = vec3<f32>(0.88, 0.97, 1.00);
    let cWarm = vec3<f32>(1.00, 0.58, 0.26);

    // Abyssal cobalt depth with restrained nebula clouds; brighten the body
    // separately so crisp arcs, ribbons and the core stay brilliant over it.
    var e = cDeep * 0.62 + cBlue * (0.108 + 0.072 * keyWrap) * (0.52 + 0.48 * cloud);
    e = e + cBlue * smoothstep(0.52, 0.92, swirl) * (0.055 + 0.045 * keyWrap);
    e = e + cBlue * armB * (0.22 + 0.08 * keyWrap);
    e = e * vec3<f32>(0.56, 0.66, 0.92);
    e = e + mix(cCyan, cIce, 0.55) * armA * (0.30 + 0.10 * pulse);
    e = e + cCyan * flame * (0.15 + 0.08 * keyWrap);
    e = e + cIce * flameCore * (0.40 + 0.17 * pulse);
    e = e + cCyan * boltA * (0.38 + 0.10 * pulse);
    e = e + mix(cCyan, cIce, 0.68) * boltB * (0.30 + 0.08 * pulse);
    e = e + mix(cCyan, cIce, 0.64) * ribbonA * (0.31 + 0.09 * keyWrap);
    e = e + cIce * ribbonB * (0.23 + 0.08 * pulse);
    e = e + cCyan * veins * (0.11 + 0.05 * cloud);
    e = e + cCyan * sparks * 0.14;
    e = e + mix(cCyan, cWhite, 0.78) * heart * (1.10 + 0.34 * pulse);
    e = e + mix(cCyan, cBlue, 0.38) * heartHalo * 0.22;
    e = e + cCyan * rimW * rimW * (0.44 + 0.14 * pulse);
    e = e + cWhite * pow(rimW, 5.5) * (0.32 + 0.10 * flash);
    e = e + cWarm * warmD * (0.10 + 0.04 * mood);
    e = e + cWarm * pow(max(dot(n, normalizeSafe(vec3<f32>(0.68, 0.16, 0.72) - rd)), 0.0), 26.0) * 0.07;

    // ---- veiled specter: translucent pale mask emerging from a deep
    // indigo cowl, hollow cheeks, soft sorrowful eyes and icy irises. ----
    let foldSh = 0.5 + 0.5 * sin(u * 25.0 + v * 9.0 + 1.7 * sin(v * 7.0 - t * 0.62));
    let strandSh = pow(clamp(0.5 + 0.5 * sin(u * 34.0 + v * 4.5 + 1.4 * sin(v * 8.0 - t * 0.5)), 0.0, 1.0), 9.0);
    let bodyStrand = pow(clamp(0.5 + 0.5 * sin(u * 29.0 + v * 5.2 + 1.7 * sin(v * 8.5 - t * 0.58) + 0.8), 0.0, 1.0), 6.0);
    // Deep occult cowl and shroud occlude the plasma behind the apparition.
    e = mix(e, cDeep * 1.02 + cBlue * 0.010, vis.hoodFill * 0.94);
    e = mix(e, cDeep * 0.84 + cBlue * 0.024, vis.body * 0.72);
    // Translucent gauze shroud: deep indigo valleys, pale fibrous crests.
    let shroudCol = mix(cDeep * 0.62 + cBlue * 0.38, cBlue * 0.90 + cIce * 0.42, 0.20 + 0.36 * foldSh);
    e = mix(e, shroudCol, vis.body * 0.58);
    e = e + mix(cCyan, cIce, 0.56) * vis.body
        * (strandSh * 0.40 + bodyStrand * 0.28 + pow(foldSh, 4.0) * 0.24) * (0.74 + 0.26 * pulse);
    // Recessed cowl shadow directly behind the mask, then torn hood filaments
    // and drifting veil strands catching the moon key at the outer edge.
    let cowlBack = vis.front * smoothstep(0.90, 1.00, vis.faceR) * (1.0 - smoothstep(1.18, 1.34, vis.faceR));
    e = mix(e, cDeep * 1.04, cowlBack * 0.58);
    e = e + mix(cCyan, cIce, 0.58) * vis.hoodWisp * (0.46 + 0.32 * strandSh) * (0.78 + 0.12 * pulse);
    e = e + mix(cCyan, cIce, 0.46) * vis.veilRim * (0.28 + 0.16 * strandSh) * (0.80 + 0.10 * pulse);
    // Cold shaded veil-mask, lit from the upper left, dissolving into the cowl.
    let faceLight = clamp(0.15 + 0.40 * (1.0 - vis.faceR * 0.84) + 0.14 * keyWrap - 0.36 * vis.cheek, 0.0, 0.82);
    let faceCol = mix(vec3<f32>(0.028, 0.070, 0.130), vec3<f32>(0.36, 0.52, 0.66), faceLight);
    e = mix(e, faceCol, vis.face * 0.88);
    // Hairline mist weaving across the brow and mask border.
    e = e + mix(cCyan, cIce, 0.42) * vis.face * smoothstep(0.55, 0.96, strandSh) * 0.15;
    // Hollow cheeks and brow shadow carve the sorrowful visage.
    e = e * (1.0 - 0.52 * vis.brow) * (1.0 - 0.40 * vis.cheek);
    // Soft sunken sockets, dark almond lids, glowing pale-blue irises,
    // deep pupils and a pinpoint specular catchlight on each eye.
    e = mix(e, vec3<f32>(0.005, 0.013, 0.032), vis.eyeSocket * 0.86);
    e = mix(e, vec3<f32>(0.001, 0.003, 0.010), vis.eyeMask * 0.95);
    e = e + cCyan * vis.eyeHalo * (0.18 + 0.07 * pulse);
    e = e + mix(vec3<f32>(0.34, 0.72, 1.00), cIce, 0.45) * vis.eyeIris * (1.42 + 0.30 * pulse);
    e = e * (1.0 - 0.92 * vis.eyePupil);
    e = e + mix(cIce, cWhite, 0.86) * vis.eyeSpec * (2.40 + 0.35 * pulse);
    // Nose ridge catchlight and a dark parted mouth holding a cold breath.
    e = e + cIce * vis.nose * 0.14;
    e = mix(e, vec3<f32>(0.004, 0.010, 0.024), vis.mouth * 0.84);
    e = e + cCyan * exp(-pow(u / 0.038, 2.0) - pow((v + 0.070) / 0.018, 2.0))
        * vis.face * (0.045 + 0.022 * sin(t * 1.4));
    // Slow spectral motes drifting through the orb around the apparition.
    for (var mt = 0; mt < 5; mt = mt + 1) {
        let fm = f32(mt + 1);
        let aM = t * (0.32 + 0.10 * fm) + fm * 1.73;
        let rM = 0.46 + 0.14 * sin(t * 0.45 + fm * 2.1);
        let mp = vec2<f32>(cos(aM) * rM, sin(aM) * rM * 0.80 + 0.06 * sin(t * 0.7 + fm));
        let dm = length(vec2<f32>(u, v) - mp);
        let mote = exp(-dm * dm / 0.00055) * (0.65 + 0.35 * sin(t * 2.6 + fm * 2.4));
        e = e + mix(cCyan, cWhite, 0.76) * mote * 0.85;
    }

    let frontGlow = 0.88 + 0.12 * front;
    let glow = 1.0 + 0.07 * mood + 0.11 * pop + 0.12 * flash + 0.06 * wg;
    return e * frontGlow * glow;
}

fn ghostOrbOpacity(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> f32 {
    let t = timeNow();
    let q = ghostModel((p - vec3<f32>(0.0, 0.0, JAR_Z)) / heroScale(), ghostBob());
    let ndv = max(dot(n, -rd), 0.0);
    let pop = clamp(F.h5.z, 0.0, 1.0);
    let flash = clamp(F.h1.w, 0.0, 1.0);
    let mood = clamp(F.h1.z, 0.0, 1.0);
    let ang = atan2(q.y, q.x);
    let swirl = fbm2(vec2<f32>(ang * 1.35 + t * 0.14, q.y * 2.9 - t * 0.11));
    let heartD = length(q - vec3<f32>(0.0, -0.010, GHOST_R * 0.30));
    let heart = exp(-heartD * heartD * 46.0);
    let qv = q / GHOST_R;
    let visA = ghostOrbVisage(qv.x, (qv.y - 0.50) / 0.72, qv.z, t);
    // Opaque deep-cobalt core so the glass never looks like milky blue fog;
    // the silhouette edge still fades through the glass refraction and TAA.
    var a = 0.48 + 0.16 * smoothstep(0.05, 0.92, ndv);
    a = a * (0.88 + 0.12 * swirl);
    a = mix(a, 0.96, visA.hoodFill * 0.88);
    a = mix(a, 0.94, visA.face * 0.86);
    a = mix(a, 0.86, visA.veilRim * 0.34);
    a = mix(a, 0.88, visA.body * 0.58);
    a = mix(a, 0.94, visA.eyeMask * 0.74);
    a = mix(a, 0.94, visA.eyePupil * 0.70);
    a = a + 0.07 * pow(1.0 - ndv, 3.0);
    a = a + 0.10 * heart;
    a = a + 0.05 * pop + 0.04 * flash + 0.006 * mood;
    return clamp(a, 0.44, 0.90);
}

// ---------------------------------------------------------------- emissive elements

fn ghostEmissionLegacy(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> vec3<f32> {
    let t = timeNow();
    let pal = chapPal();
    let mood = clamp(F.h1.z, 0.0, 1.0);
    let pop = clamp(F.h5.z, 0.0, 1.0);
    let flash = clamp(F.h1.w, 0.0, 1.0);
    let wg = clamp(F.h8.z, 0.0, 1.0);
    let ndv = clamp(dot(n, -rd), 0.0, 1.0);
    let rimW = 1.0 - ndv;
    let lp = ghostModel((p - vec3<f32>(0.0, 0.0, JAR_Z)) / heroScale(), ghostBob());
    let y = lp.y;
    let dx = lp.x - ghostCenterX(y);
    let fc = ghostFace(lp, n);

    let cAqua = mix(vec3<f32>(0.030, 0.45, 1.18), pal.ghost, 0.12);
    let cBody = mix(vec3<f32>(0.018, 0.080, 0.300), pal.ghost, 0.035);
    let cLight = mix(vec3<f32>(0.85, 1.28, 1.62), pal.ghost, 0.06);
    let cDeep = vec3<f32>(0.0015, 0.003, 0.012) + pal.ghost * 0.0015;
    let pulse = 0.72 + 0.24 * mood + 0.22 * pop + 0.28 * flash + 0.13 * wg;

    // soft volume: overhead key, front fill, translucent inner scatter
    let wrap = clamp(0.5 + 0.5 * dot(n, normalizeSafe(vec3<f32>(-0.30, 0.62, 0.72))), 0.0, 1.0);
    let front = clamp(dot(n, normalizeSafe(vec3<f32>(0.05, 0.25, 0.97))), 0.0, 1.0);
    let lit = 0.14 + 0.55 * wrap + 0.32 * front;
    // studio key from the upper-left sculpts the translucent drapery
    let beam = clamp(0.62 - dx * 2.25 + (y - 0.56) * 0.38, 0.0, 1.25);
    let smoke = ghostSmoke(lp, t);
    let smokeAmt = smoothstep(0.80, 0.28, y);

    // translucent azure body; gaps stay dark so smoke strands read as gauze
    var e = mix(cDeep, cBody, 0.08 + 0.72 * smoothstep(0.05, 0.88, lit));
    e = mix(e, cLight, 0.36 * pow(lit, 2.3) * (0.62 + 0.38 * beam));
    e = e * (0.58 + 0.42 * smoothstep(0.20, 0.85, y)) * (0.74 + 0.30 * beam);
    e = mix(e, cAqua * 0.30 + vec3<f32>(0.048, 0.022, 0.130), (1.0 - lit) * 0.20);
    e = e * (0.84 + 0.20 * smoke);

    // flowing vertical drapery folds, two harmonics for soft organic fabric
    let foldArg = dx * 74.0 + 1.8 * sin(y * 7.5 - t * 0.30) + y * 5.0;
    let folds = 0.5 + 0.35 * sin(foldArg) + 0.15 * sin(foldArg * 0.53 + 1.2);
    let foldZone = smoothstep(0.77, 0.33, y) * smoothstep(0.21, 0.32, y);
    let ridge = smoothstep(0.32, 0.86, folds);
    e = e * (1.0 - 0.58 * foldZone * (1.0 - ridge));
    e = e + cLight * 0.40 * foldZone * ridge * (0.50 + 0.32 * wrap + 0.22 * beam);

    // ectoplasm breaks into drifting ribbon strands toward the trailing hem
    e = e * mix(1.0, 0.08 + 1.80 * smoke, smokeAmt * 0.92);
    e = e + mix(cAqua, cLight, 0.74) * smoothstep(0.42, 0.84, smoke) * (0.18 + 0.09 * pulse) * mix(0.35, 1.0, smokeAmt);
    let veinN = fbm2(vec2<f32>(dx * 20.0 + t * 0.06, y * 7.5 - t * 0.10 + 0.6 * sin(dx * 24.0)));
    let veins = pow(clamp(1.0 - abs(2.0 * veinN - 1.0), 0.0, 1.0), 3.0);
    e = e + cLight * veins * (0.10 + 0.06 * pulse) * smoothstep(0.24, 0.46, y) * (0.35 + 0.65 * smoke);

    // glowing soul heart and head core
    let heart = exp(-dx * dx / 0.009 - pow((y - 0.585) / 0.185, 2.0));
    e = e + mix(cAqua, cLight, 0.66) * heart * (0.36 + 0.18 * pulse);
    let crown = exp(-dx * dx / 0.006 - pow((y - 0.860) / 0.060, 2.0));
    e = e + cLight * crown * 0.18 * (0.55 + 0.45 * front);

    // glossy ectoplasmic silk highlights
    let halfK = normalizeSafe(keyDir() - rd);
    let keySpec = pow(max(dot(n, halfK), 0.0), 40.0);
    let sheenN = normalizeSafe(vec3<f32>(-0.40, 0.72, 0.58));
    let sheen = pow(max(dot(n, sheenN), 0.0), 5.0);
    e = e + mix(cAqua, cLight, 0.88) * keySpec * (1.55 + 0.45 * pulse);
    e = e + cLight * sheen * (0.14 + 0.04 * pulse);

    // Fresnel rim light escaping the thin gauze, plus faint warm candle kiss
    e = e + mix(cAqua, cLight, 0.84) * pow(rimW, 2.2) * (1.55 + 0.42 * pulse);
    e = e + cLight * pow(rimW, 5.5) * (1.35 + 0.48 * flash);
    let warm = pow(max(dot(n, normalizeSafe(vec3<f32>(-0.55, 0.32, 0.72))), 0.0), 2.0);
    e = e + vec3<f32>(1.0, 0.62, 0.32) * warm * 0.024;

    // dark visage hollow in the gauze with two blazing sorrowful eyes
    e = mix(e, cDeep * 0.55 + cAqua * 0.010 + vec3<f32>(0.018, 0.006, 0.070), fc.faceMask * 0.94);
    let eyePulse = 0.80 + 0.20 * mood + 0.18 * pop + 0.26 * flash + 0.10 * wg;
    let eyeCol = mix(cAqua, cLight, 0.86);
    e = e + cAqua * fc.eyeHalo * (0.17 + 0.05 * pulse) * (1.0 - fc.eyeMask);
    e = e + eyeCol * fc.eyeMask * (1.65 + 0.45 * eyePulse);
    e = e + vec3<f32>(0.88, 0.97, 1.00) * fc.eyeCore * (1.85 + 0.55 * eyePulse);

    let glow = 1.04 + 0.08 * mood + 0.10 * pop + 0.14 * flash + 0.06 * wg;
    return e * glow * 1.80;
}

fn ghostOpacityLegacy(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> f32 {
    let t = timeNow();
    let lp = ghostModel((p - vec3<f32>(0.0, 0.0, JAR_Z)) / heroScale(), ghostBob());
    let ndv = max(dot(n, -rd), 0.0);
    let pop = clamp(F.h5.z, 0.0, 1.0);
    let flash = clamp(F.h1.w, 0.0, 1.0);
    let mood = clamp(F.h1.z, 0.0, 1.0);
    let dx = lp.x - ghostCenterX(lp.y);
    let fc = ghostFace(lp, n);
    // sheer gauze: translucent body, open smoke strands, denser around eyes
    var a = 0.050 + 0.19 * smoothstep(0.0, 0.95, ndv);
    a = a * (0.86 + 0.14 * smoothstep(0.72, 0.82, lp.y));
    let smoke = ghostSmoke(lp, t);
    let low = smoothstep(0.78, 0.27, lp.y);
    a = a * mix(0.84 + 0.26 * smoke, 0.08 + 1.36 * smoke, low * 0.94);
    a = mix(a, 0.88, fc.faceMask * 0.95);
    a = mix(a, 0.92, fc.eyeMask * 0.80);
    // softly frayed hem dissolving into mist
    let hem = smoothstep(0.185, 0.275, lp.y + 0.022 * sin(dx * 22.0 + t * 1.15) + 0.018 * (smoke - 0.5));
    a = a * mix(0.03, 1.0, hem);
    a = a + 0.012 * pop + 0.014 * flash + 0.004 * mood;
    return clamp(a, 0.012, 0.86);
}

fn ghostEmission(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> vec3<f32> {
    let t = timeNow();
    let pal = chapPal();
    let mood = clamp(F.h1.z, 0.0, 1.0);
    let pop = clamp(F.h5.z, 0.0, 1.0);
    let flash = clamp(F.h1.w, 0.0, 1.0);
    let wg = clamp(F.h8.z, 0.0, 1.0);
    let ndv = clamp(dot(n, -rd), 0.0, 1.0);
    let rimW = 1.0 - ndv;
    let lp = ghostModel((p - vec3<f32>(0.0, 0.0, JAR_Z)) / heroScale(), ghostBob());
    let y = lp.y;
    let dx = lp.x - ghostCenterX(y);
    let fc = ghostFace(lp, n);
    let smoke = ghostSmoke(lp, t);
    let pulse = 0.72 + 0.24 * mood + 0.22 * pop + 0.28 * flash + 0.13 * wg;

    let nKey = normalize(vec3<f32>(-0.36, 0.72, 0.60));
    let nWarm = normalize(vec3<f32>(0.72, 0.18, 0.67));
    let wrap = clamp((dot(n, nKey) + 0.55) / 1.55, 0.0, 1.0);
    let diff = clamp(dot(n, nKey), 0.0, 1.0);
    let rimC = pow(1.0 - ndv, 2.6);
    let rimK = pow(1.0 - ndv, 6.0);
    let warmD = pow(clamp(dot(n, nWarm), 0.0, 1.0), 2.4);

    // fine pleats and gauze weave modulate the pearlescent silk body
    let foldPhase = dx * 84.0 + 1.6 * sin(y * 8.0 - t * 0.35) + y * 4.0;
    let fold = 0.5 + 0.5 * sin(foldPhase);
    let foldFine = 0.5 + 0.5 * sin(foldPhase * 2.13 + 1.1);
    let weave = fbm2(vec2<f32>(dx * 34.0 + t * 0.07, y * 19.0 - t * 0.12));
    let cShadow = vec3<f32>(0.008, 0.014, 0.034) + pal.ghost * 0.008;
    let cIndigo = vec3<f32>(0.045, 0.090, 0.200) + pal.ghost * 0.032;
    let cSilk = mix(vec3<f32>(0.26, 0.46, 0.68), vec3<f32>(0.72, 0.88, 0.99), clamp(0.24 + 0.76 * wrap, 0.0, 1.0));
    let cAqua = ghostColor() * 1.10;
    let cWarm = vec3<f32>(1.00, 0.60, 0.28);

    // raymarch-lit gauze: luminous folds over deep translucent indigo
    var e = cShadow * 0.54 + cIndigo * (0.30 + 0.34 * wrap) * (0.58 + 0.36 * fold + 0.10 * foldFine);
    e = mix(e, cSilk * 0.58, 0.12 + 0.24 * wrap);
    e = e * (0.46 + 0.54 * smoothstep(0.18, 0.78, y));
    let soulCore = exp(-dx * dx / 0.016 - pow((y - 0.585) / 0.260, 2.0));
    e = e + cAqua * (0.045 + 0.060 * weave + 0.085 * soulCore) * (0.52 + 0.48 * smoothstep(0.22, 0.80, y));

    // satin sheen and cool pearl Fresnel; warm candle rim on the right
    let halfV = normalizeSafe(nKey - rd);
    let sheen = pow(max(dot(n, halfV), 0.0), 40.0);
    e = e + cSilk * sheen * (0.62 + 0.26 * pulse);
    e = e + cSilk * pow(clamp(dot(n, normalizeSafe(nKey + vec3<f32>(-0.10, 0.10, 0.20))), 0.0, 1.0), 12.0) * 0.10;
    e = e + mix(cAqua, cSilk, 0.56) * rimC * (1.06 + 0.30 * pulse);
    e = e + vec3<f32>(0.80, 0.93, 1.00) * rimK * (1.10 + 0.34 * flash);
    e = e + cWarm * warmD * (0.22 + 0.10 * mood) * (0.66 + 0.34 * smoothstep(0.30, 0.72, y));
    e = e + cWarm * pow(max(dot(n, nWarm), 0.0), 14.0) * 0.10;

    // inner soul heart, veiled crown ember and pleated ridge lights
    let heart = exp(-dx * dx / 0.012 - pow((y - 0.590) / 0.185, 2.0));
    e = e + mix(cAqua, vec3<f32>(0.84, 0.95, 1.00), 0.40) * heart * (0.26 + 0.11 * pulse);
    let crown = exp(-dx * dx / 0.008 - pow((y - 0.860) / 0.074, 2.0));
    e = e + cAqua * crown * 0.13 * (0.55 + 0.40 * pulse);
    let foldZone = smoothstep(0.72, 0.30, y) * smoothstep(0.19, 0.30, y);
    e = e + cSilk * smoothstep(0.46, 0.88, fold) * foldZone * (0.21 + 0.08 * weave);

    // hem dissolves into gauze ribbons and wandering strands
    let hemMask = 1.0 - smoothstep(0.25, 0.44, y);
    let wisp = smoothstep(0.42, 0.88, smoke);
    e = mix(e, cSilk * (0.16 + 0.18 * wisp) + cAqua * 0.08, hemMask * 0.74);
    e = e + mix(cAqua, cSilk, 0.55) * wisp * (0.14 + 0.21 * hemMask) * (0.55 + 0.45 * pulse);

    // cowl interior falls into deep indigo; calm pale visage reads within it
    let headZone = smoothstep(0.772, 0.818, y) * (1.0 - smoothstep(0.925, 0.975, y));
    e = e * (1.0 - 0.52 * headZone * (1.0 - fc.faceMask));
    let skin = mix(vec3<f32>(0.18, 0.29, 0.40), vec3<f32>(0.72, 0.82, 0.88), clamp(0.24 + 0.68 * wrap, 0.0, 1.0));
    e = mix(e, skin, fc.faceMask * 0.94);
    e = mix(e, cShadow * 0.50 + cAqua * 0.022, fc.eyeSocket * 0.82);
    e = e - vec3<f32>(0.045, 0.050, 0.060) * fc.browShade;
    e = mix(e, vec3<f32>(0.010, 0.017, 0.036), fc.eyeMask * 0.68);
    e = e + cAqua * fc.eyeHalo * (0.07 + 0.035 * pulse) * (1.0 - fc.eyeMask * 0.74);
    e = e + mix(cAqua, vec3<f32>(0.92, 0.99, 1.00), 0.64) * fc.eyeCore * (0.82 + 0.24 * pulse);
    e = mix(e, vec3<f32>(0.30, 0.20, 0.28) + cSilk * 0.10, fc.lipMask * 0.80);
    e = e + cSilk * fc.noseLight * 0.18;
    e = e + cSilk * 0.025 * (0.5 + 0.5 * weave) * fc.faceMask * (1.0 - fc.eyeMask);

    let glow = 1.0 + 0.07 * mood + 0.10 * pop + 0.12 * flash + 0.06 * wg;
    return e * glow * 1.30;
}

fn ghostOpacity(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> f32 {
    let t = timeNow();
    let lp = ghostModel((p - vec3<f32>(0.0, 0.0, JAR_Z)) / heroScale(), ghostBob());
    let ndv = max(dot(n, -rd), 0.0);
    let pop = clamp(F.h5.z, 0.0, 1.0);
    let flash = clamp(F.h1.w, 0.0, 1.0);
    let mood = clamp(F.h1.z, 0.0, 1.0);
    let y = lp.y;
    let dx = lp.x - ghostCenterX(y);
    let fc = ghostFace(lp, n);
    let smoke = ghostSmoke(lp, t);
    let upper = smoothstep(0.28, 0.78, y);
    let hem = smoothstep(0.18, 0.30, y + 0.022 * sin(dx * 24.0 + t * 1.1) + 0.016 * (smoke - 0.5));

    // sheer layered gauze, denser along the veil folds and luminous face
    var a = 0.032 + 0.125 * smoothstep(0.0, 0.95, ndv);
    a = a * (0.44 + 0.56 * upper);
    let wispy = 0.020 + 0.46 * smoothstep(0.28, 0.86, smoke);
    a = mix(a, wispy, (1.0 - upper) * 0.90);
    a = mix(a, max(a, 0.21 + 0.085 * ndv), smoothstep(0.78, 0.84, y));
    a = mix(a, max(a, 0.16 + 0.10 * ndv), smoothstep(0.68, 0.74, y) * (1.0 - smoothstep(0.77, 0.83, y)));
    a = mix(a, 0.38 + 0.14 * ndv, fc.faceMask * 0.88);
    a = mix(a, 0.80, fc.eyeSocket * 0.45);
    a = mix(a, 0.86, fc.eyeMask * 0.55);
    a = a * mix(0.03, 1.0, hem);
    a = a + 0.007 * pop + 0.009 * flash + 0.004 * mood;
    return clamp(a, 0.012, 0.72);
}

fn orbIsRes(lead: f32) -> bool {
    // Legacy resonance lane flag retired; h7 now carries the 3D aim guide.
    return false;
}

// Analytic environment seen through a glass sphere: refracted moonlit room
// (softbox strips, gothic window, cool sky, warm table/candle bounce) plus a
// ball-lens bright virtual image. Bounded cost — no scene march.
fn orbAnalyticBg(rv: vec3<f32>, q: vec3<f32>, hc: vec3<f32>) -> vec3<f32> {
    let pal = chapPal();
    let env = glassEnv(rv);
    let envc = envColor(rv);
    let up = smoothstep(-0.25, 0.85, rv.y);
    let down = smoothstep(0.20, -0.75, rv.y);
    let tableCol = vec3<f32>(0.050, 0.023, 0.010) + hc * 0.040;
    var bg = env * 0.52 + envc * 0.34;
    bg = mix(bg, tableCol * 0.72 + hc * 0.035, down * 0.62);
    bg = bg + pal.haze * 0.050 * up + vec3<f32>(0.012, 0.020, 0.036) * up * 0.55;
    bg = bg + vec3<f32>(1.0, 0.50, 0.20) * 0.080 * down;
    // ball lens condenses the room into a brighter virtual image near its core
    let lens = 1.0 - 0.30 * smoothstep(0.0, 0.9, length(q.xz));
    return max(bg * lens, vec3<f32>(0.0));
}

// True 3D environment reflection for polished objects: march the reflected
// ray across the baked plate depth buffer and fetch the actual scene radiance
// where it lands (table, rails, candles, cloche, gothic room). Falls back to
// the panoramic HDRI when the reflection leaves the screen or misses.
fn orbSceneReflect(p: vec3<f32>, n: vec3<f32>, rrIn: vec3<f32>) -> vec4<f32> {
    // One-tap analytic tabletop/rail reflection. A pearl's lower grazing normals
    // mirror the slab/rails beneath; intersect that plane, project the hit into
    // the baked plate and validate its depth. Much cheaper than marching six
    // SSR taps, and gives crisp real reflections on the lower-hemisphere rim.
    let cam = cameraBasis(F.h0.y);
    let aspect = F.h0.y;
    let rr = normalizeSafe(rrIn);
    if (rr.y < -0.05) {
        let tPl = (0.122 - p.y) / rr.y;
        if (tPl > 0.02 && tPl < 0.85) {
            let sp = p + rr * tPl;
            let uv = cameraProject(cam, sp, aspect);
            if (uv.x > 0.015 && uv.x < 0.985 && uv.y > 0.015 && uv.y < 0.985) {
                let smp = textureSampleLevel(plateTex, plateSamp, uv, 0.0);
                let pd = smp.a * 16.0;
                let sd = length(sp - cam.ro);
                if (abs(sd - pd) < 0.16) {
                    let edge = smoothstep(0.0, 0.065, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
                    return vec4<f32>(min(smp.rgb, vec3<f32>(3.5)), edge);
                }
            }
        }
    }
    return vec4<f32>(0.0);
}

fn shadeOrb(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, idx: i32) -> vec3<f32> {
    return shadeOrbCore(p, n, rd, idx);
}

// Secondary hits / mirror reflections share the same analytic sphere path.
fn shadeOrbCheap(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, idx: i32) -> vec3<f32> {
    return shadeOrbCore(p, n, rd, idx);
}

// Real refracted view of the baked static plate through a spirit pearl.
// Two slightly separated refractions give a restrained chromatic edge; the
// position is pushed behind the front shell so the table, rails and room
// genuinely lens through the clear glass instead of a flat analytic gradient.
// Only pixels covered by a pearl run this path (a tiny screen fraction).
fn orbPlateBg(p: vec3<f32>, rd: vec3<f32>, n: vec3<f32>, r: f32) -> vec3<f32> {
    let cam = cameraBasis(F.h0.y);
    let aspect = F.h0.y;
    var rA = refract(rd, n, 0.640);
    if (dot(rA, rA) < 0.001) { rA = reflect(rd, n); }
    rA = normalizeSafe(rA);
    var rB = refract(rd, n, 0.705);
    if (dot(rB, rB) < 0.001) { rB = reflect(rd, n); }
    rB = normalizeSafe(rB);
    // Thick glass softens the lensed room. Prefilter the baked plate with a
    // 5-tap cross (band-limits gold rails / grain so refraction never crawls
    // pixel by pixel as a pearl rolls) and keep a slight dispersion fringe.
    let bY = clamp(r * 0.060, 0.0038, 0.0085);
    let bl = vec2<f32>(bY / aspect, bY);
    let uA = cameraProject(cam, p + rA * (r * 2.15), aspect);
    let uB = cameraProject(cam, p + rB * (r * 2.30), aspect);
    let sC = textureSampleLevel(plateTex, plateSamp, clamp(uA, vec2<f32>(0.002), vec2<f32>(0.998)), 0.0).rgb;
    let sL = textureSampleLevel(plateTex, plateSamp, clamp(uA - vec2<f32>(bl.x, 0.0), vec2<f32>(0.002), vec2<f32>(0.998)), 0.0).rgb;
    let sR = textureSampleLevel(plateTex, plateSamp, clamp(uA + vec2<f32>(bl.x, 0.0), vec2<f32>(0.002), vec2<f32>(0.998)), 0.0).rgb;
    let sU = textureSampleLevel(plateTex, plateSamp, clamp(uA + vec2<f32>(0.0, bl.y), vec2<f32>(0.002), vec2<f32>(0.998)), 0.0).rgb;
    let sD = textureSampleLevel(plateTex, plateSamp, clamp(uA - vec2<f32>(0.0, bl.y), vec2<f32>(0.002), vec2<f32>(0.998)), 0.0).rgb;
    let soft = (sC * 0.34 + (sL + sR) * 0.19 + (sU + sD) * 0.14);
    let sB = textureSampleLevel(plateTex, plateSamp, clamp(uB, vec2<f32>(0.002), vec2<f32>(0.998)), 0.0).rgb;
    let s = vec3<f32>(mix(soft.r, sC.r, 0.25), soft.g, mix(soft.b, sB.b, 0.30));
    // The baked plate is already linear HDR: preserve its dynamic range and
    // apply only a gentle shoulder so lensed rails/windows keep shape without
    // clipping to a white blob inside the clear crystal.
    let lin = max(s, vec3<f32>(0.0));
    let ict = lin / (vec3<f32>(1.0) + lin * 0.42);
    return ict * 1.12 + vec3<f32>(0.010, 0.012, 0.016);
}

fn shadeOrbCore(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, idx: i32) -> vec3<f32> {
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
    let rimT = pow(1.0 - ndv, 4.0);
    let hcBase = hue(huei) * select(1.0, 1.10, huei == 4);
    // hue-tinted highlights so orbs read as jewels, not white-washed candy
    let white = mix(hcBase, vec3<f32>(1.0, 0.98, 0.94), 0.32);
    let hc = hcBase;
    let cursed = kind >= 5 && kind <= 7;
    // contact/AO seam where neighbouring chain orbs touch
    var contact = 1.0;
    let nCount = orbCount();
    // Contact only with the two chain neighbours packed in info.z, turning
    // the old O(N^2) per-pixel contact loop into two constant candidates.
    let ziC = i32(o.info.z + 0.5);
    let prevC = ((ziC >> 3) & 31) - 1;
    let nextC = ((ziC >> 8) & 31) - 1;
    for (var ci = 0; ci < 2; ci = ci + 1) {
        let oi = select(nextC, prevC, ci == 0);
        if (oi < 0 || oi >= nCount || oi == idx) { continue; }
        let oo = F.orbs[oi];
        if (oo.pos.w < 0.001) { continue; }
        let dv = oo.pos.xyz - c;
        let dl = length(dv);
        let rr2 = r + oo.pos.w;
        if (dl < rr2 * 1.18 && dl > 0.0001) {
            let nd = dot(normalizeSafe(q), dv / dl);
            contact = contact * (1.0 - 0.72 * smoothstep(-0.22, 0.82, nd) * (1.0 - smoothstep(rr2 * 0.86, rr2 * 1.18, dl)));
        }
    }

    // ---- ball-lens refraction + liquid spirit volume along the refracted chord.
    // The thick clear glass annulus (rIn..1) shows the lensed room behind the pearl;
    // inside it the swirling liquid absorbs that image (Beer-Lambert) and glows.
    var rv = refract(rd, n, 0.665);
    if (dot(rv, rv) < 0.001) { rv = reflect(rd, n); }
    rv = normalizeSafe(rv);
    // Refracted live view of the baked séance plate; falls back to the analytic
    // room when the plate is not in play (static bake has zero orbs).
    var bg = orbPlateBg(p, rd, n, r);
    if (orbCount() < 1) { bg = orbAnalyticBg(rv, q, hcBase); }
    let bq = dot(q, rv);
    let rIn = 0.84;
    let disc = bq * bq - (1.0 - rIn * rIn);
    let tsp = t * (1.0 + 0.6 * flash);
    let ql = (q + rv * 0.94) / rIn;
    // Calm, band-limited laminar swirl: fast / high-frequency whirls read as
    // temporal aliasing on phone screens once the baked plate is replaced by
    // the per-frame pass. Keep the liquid alive, slow and coherent.
    let sp = tsp * select(0.42, 0.50, kind == 1);
    // liquid currents: rotate the refracted coordinates around the pearl's Y axis
    // (sheared by height) and sample coherent 3D noise -> swirling laminar veins, not
    // radial spokes. Bright veins are dense/luminous; between them the liquid stays
    // clear so the lensed background shows through.
    let swAng = sp * 0.85 + ql.y * 1.15;
    let cR = cos(swAng);
    let sR = sin(swAng);
    let rq = vec3<f32>(cR * ql.x - sR * ql.z, ql.y, sR * ql.x + cR * ql.z);
    let qA = vec3<f32>(rq.x * 2.15 + 0.75 * sin(rq.y * 2.4 + sp * 0.5), rq.y * 1.70 - sp * 0.45, rq.z * 2.15 + 0.75 * cos(rq.y * 2.1 - sp * 0.4));
    let nA = vnoise3(qA);
    let nB = vnoise3(qA * 1.32 + vec3<f32>(3.1, 1.7 - sp * 0.32, 5.3));
    let qc = vec3<f32>(cos(ql.x * 1.5 + ql.y * 1.9 + sp * 0.3), ql.y * 2.1 - sp * 0.4, sin(ql.z * 1.6 - ql.y * 1.7 + sp * 0.22));
    let nC = vnoise3(qc * 1.55 + vec3<f32>(1.3, 4.1, 2.7));
    let vein = pow(clamp(1.0 - abs(2.0 * nA - 1.0), 0.0, 1.0), 2.3);
    let vein2 = pow(clamp(1.0 - abs(2.0 * nB - 1.0), 0.0, 1.0), 2.5);
    let cur = clamp(nB * 0.62 + nC * 0.38, 0.0, 1.0);
    let vortex = 1.0 - smoothstep(0.0, 0.58, length(ql.xz));
    let core2 = vortex * vortex;
    let core = vortex;
    // Droplet lattice is fixed in liquid space (no cells popping through a
    // step threshold every frame); only its shimmer breathes gently.
    let dp = ql * 4.2 + vec3<f32>(0.0, 0.0, 0.0);
    let dh = hash3(floor(dp));
    let drop = (1.0 - smoothstep(0.10, 0.27, length(fract(dp) - 0.5))) * smoothstep(0.78, 0.97, dh) * (0.72 + 0.20 * sin(t * 1.6 + dh * 44.0));
    let chord = 2.0 * sqrt(max(disc, 0.0));
    let caust = smoothstep(0.20, 0.95, -ql.y) * (1.0 - smoothstep(0.0, 0.72, length(ql.xz - vec2<f32>(-0.15, 0.15))));
    let dens = 0.30 + 0.55 * cur + 0.56 * vein + 0.38 * vein2;
    // A gently sloshing liquid surface inside the glass: the top of the pearl
    // stays clear crystal (showing the lensed table/room), while the lower
    // volume carries the glowing spirit current and a bright curved meniscus.
    let surfBase = 0.155 + 0.050 * sin(t * 0.75 + f32(idx) * 1.85 + c.x * 1.35);
    // Wetting meniscus: the liquid climbs the curved glass walls toward the
    // silhouette, turning the fill line into a believable shallow ellipse.
    let wcurl = q.x * q.x + q.z * q.z;
    let surfH = surfBase + 0.032 * q.x + 0.020 * q.z + 0.145 * wcurl
        + 0.008 * sin(q.x * 6.0 + t * 1.05 + f32(idx) * 1.2);
    let belowLiq = 1.0 - smoothstep(surfH - 0.032, surfH + 0.045, q.y);
    let meniscus = (1.0 - smoothstep(0.0, 0.048, abs(q.y - surfH))) * smoothstep(0.0, 0.26, ndv);

    let pbrOrb = pbrDetail(p, n, 23);
    let nD = normalizeSafe(n + (pbrOrb.n - n) * 0.10);
    let rrW = normalizeSafe(reflect(rd, nD));
    var ssrRefl = vec4<f32>(0.0);
    let qRefl = qualityTier();
    if (qRefl < 3) {
        ssrRefl = orbSceneReflect(p, nD, rrW);
    }
    let envRefl = hdriSpecular(rrW, 0.050 + abs(pbrOrb.roughDelta) * 0.14 + select(0.0, 0.12, qRefl >= 3)) * hdriTint() * 0.88;
    let sceneRefl = mix(envRefl, ssrRefl.rgb, ssrRefl.a);
    let shellEnv = glassEnv(rrW) * (1.0 + pbrOrb.roughDelta * 0.14);
    let hk = normalizeSafe(keyDir() - rd);
    // Wide, soft specular banks instead of sub-pixel pinpoints: a pinpoint
    // pow(1400) highlight turns into a sparkle/dropout per frame when a pearl
    // rolls on the phone. Keep the studio softbox read without the flicker.
    let glint = pow(max(dot(n, hk), 0.0), 92.0) * mix(keyCol(), vec3<f32>(1.0, 0.98, 0.95), 0.55) * 0.44;
    let glintT = pow(max(dot(n, hk), 0.0), 280.0) * mix(keyCol(), hcBase, 0.24) * 0.24;
    let glintSoft = pow(max(dot(n, hk), 0.0), 32.0) * mix(keyCol(), hcBase, 0.38) * 0.026;
    let hk2 = normalizeSafe(rimDir() - rd);
    let glint2 = pow(max(dot(n, hk2), 0.0), 56.0) * mix(vec3<f32>(0.72, 0.82, 1.0), hcBase, 0.48) * 0.22;
    let hr2 = normalizeSafe(normalizeSafe(vec3<f32>(-0.52, 0.42, 0.74)) - rd);
    let glintWin = pow(max(dot(n, hr2), 0.0), 38.0) * vec3<f32>(0.72, 0.86, 1.0) * 0.15;

    // Compact curved studio strip + fine companion line: hue-tinted reflection
    // shapes concentrated on the upper-left shoulder, not a milky white cap.
    let rr = reflect(rd, n);
    let at1 = normalizeSafe(cross(hk, vec3<f32>(0.0, 1.0, 0.0)));
    let at2 = cross(at1, hk);
    let au = dot(n, at1);
    let av = dot(n, at2);
    let aFace = smoothstep(0.28, 0.68, dot(n, hk));
    let arcWide = 0.0;
    let arcThin = 0.0;
    let arcCool = 0.0;
    let arcCol = mix(vec3<f32>(1.0, 0.95, 0.88), hcBase, 0.48);
    // caustic crescent pooled at the bottom of the pearl
    let botCres = 0.0;

    var e = vec3<f32>(0.0);
    var refl = envRefl * (0.030 + fres * 1.05);
    var sigmaL = 0.52;
    var glassTint = vec3<f32>(1.0);
    var shellFrost = 0.0;
    var frostCol = vec3<f32>(0.0);
    var liqE = vec3<f32>(0.0);
    var coreOn = 1.0;
    if (kind == 0) {
        // luminous pale spirit liquid in clear glass: churning currents, bright vortex
        // core, levitating droplets and a caustic pool under a see-through lens
        let spiritCol = mix(hcBase, vec3<f32>(0.97, 0.94, 0.86), 0.07);
        liqE = hcBase * (0.045 + 0.90 * vein + 0.52 * vein2 + 0.48 * cur * cur);
        liqE = liqE + spiritCol * (0.24 * drop + 0.26 * caust) + white * (0.016 * core2 * core2 + 0.008 * core2);
        sigmaL = 0.62;
        glassTint = vec3<f32>(1.0);
        e = hcBase * rim * 0.30 + mix(hcBase, white, 0.08) * rimT * 0.19;
        e = e + hcBase * pow(1.0 - ndv, 6.0) * 0.20;
        let disp = 0.5 + 0.5 * cos(TAU * (ql.y * 0.46 + ndv * 0.9 + vec3<f32>(0.0, 0.33, 0.67)));
        e = e + disp * rimT * 0.08;
        e = e + mix(arcCol, hcBase, 0.28) * botCres * 0.42;
        refl = envRefl * (0.022 + fres * 0.66);
    } else if (kind == 1 || kind == 2) {
        let cracked = kind == 2;
        // irregular warped fracture planes: individual cracks, never a repeating lattice
        let wq = q + vec3<f32>(
            vnoise2(vec2<f32>(q.y * 1.75 + 3.1, q.z * 1.85 + t * 0.025)) - 0.5,
            vnoise2(vec2<f32>(q.z * 1.75 + 5.3, q.x * 1.85 + 1.7)) - 0.5,
            vnoise2(vec2<f32>(q.x * 1.75 + 7.7, q.y * 1.85 + 4.1)) - 0.5) * 0.58;
        let f1 = abs(wq.x * 1.35 + wq.y * 0.95 - wq.z * 1.05 + 0.28);
        let f2 = abs(-wq.x * 0.85 + wq.y * 1.30 + wq.z * 1.15 - 0.22);
        let f3 = abs(wq.x * 1.10 - wq.y * 0.80 - wq.z * 1.25 + 0.34);
        let f4 = abs(wq.x * 0.55 + wq.y * 1.45 + wq.z * 0.65 - 0.68);
        let f5 = abs(-wq.x * 1.20 + wq.y * 0.55 + wq.z * 1.35 + 0.52);
        let fm = min(min(min(f1, f2), min(f3, f4)), f5);
        let seamW = 0.052 + 0.024 * vnoise2(vec2<f32>(q.x * 2.8 + t * 0.10, q.y * 2.8 - q.z * 2.2));
        let seamRaw = 1.0 - smoothstep(0.0, seamW, fm);
        let seam = seamRaw * (0.62 + 0.38 * vnoise2(vec2<f32>(q.y * 3.0 + 2.0, q.z * 3.0 + t * 0.08)));
        let seamCore = pow(seamRaw, 2.4);
        let smoke = 0.5 + 0.5 * vnoise2(vec2<f32>(q.x * 2.2 + q.y * 1.5 + t * 0.12, q.z * 2.0 - t * 0.09));
        let seamPulse = 0.80 + 0.18 * sin(t * 1.7 + seamRaw * 3.0 + q.y * 2.2);
        // liquid spirit slumbering inside the shell (denser near cracks)
        let liqCur = clamp(cur * (0.72 + 0.35 * seamRaw) + vein * 0.28, 0.0, 1.0);
        if (cracked) {
            // cracked spirit pearl: clear glass split by glowing golden fracture seams
            let hotCol = mix(hcBase, vec3<f32>(1.0, 0.80, 0.42), 0.58);
            liqE = hcBase * (0.05 + 0.55 * vein + 0.30 * vein2 + 0.22 * vortex) + hotCol * (0.55 * vein + 0.28 * cur) + white * (0.30 * drop + 0.12 * core2 * core2);
            sigmaL = 0.46;
            glassTint = vec3<f32>(1.0);
            e = hotCol * seam * (1.05 * seamPulse) + mix(hotCol, vec3<f32>(1.0, 0.94, 0.82), 0.35) * seamCore * 0.18;
            e = e + mix(hcBase, C_GOLD, 0.42) * rim * 0.58 + mix(hcBase, vec3<f32>(1.0, 0.92, 0.76), 0.30) * rimT * 0.52;
            e = e + mix(arcCol, hotCol, 0.35) * botCres * 0.30;
            refl = envRefl * (0.035 + fres * 0.78);
        } else {
            // veiled: frosted crystal crust over milk-glass; spirit liquid dimly glows within
            let frost = 0.5 + 0.5 * vnoise2(vec2<f32>(q.x * 3.0 + q.y * 1.9 + t * 0.035, q.z * 2.9 - q.y * 1.4));
            let frost2 = 0.5 + 0.5 * vnoise2(vec2<f32>(q.y * 4.4 + 3.0, q.x * 4.0 + q.z * 3.2 + t * 0.05));
            let crustN = vnoise2(vec2<f32>(q.x * 5.2 + q.y * 3.8 + t * 0.03, q.z * 5.0 - q.y * 3.4));
            let crust = smoothstep(0.50, 0.84, crustN) * (0.55 + 0.45 * frost2);
            let milk = mix(vec3<f32>(0.66, 0.80, 0.88), hcBase, 0.36);
            frostCol = milk * (0.22 + 0.20 * frost + 0.36 * crust);
            shellFrost = 0.86;
            sigmaL = 0.90;
            glassTint = mix(vec3<f32>(1.0), milk, 0.35);
            liqE = hcBase * (0.06 + 0.62 * vein + 0.38 * cur + 0.26 * vortex) + milk * (0.10 * core2 + 0.09 * drop) * 0.86;
            e = e + mix(milk, white, 0.30) * (crust * 0.20 + frost2 * 0.07) * (0.35 + 0.65 * rim);
            e = e + hcBase * seam * (0.38 * seamPulse) + mix(hcBase, white, 0.20) * seamCore * 0.16;
            e = e + hcBase * rim * 0.34 + mix(hcBase, white, 0.42) * rimT * 0.46;
            e = e + mix(arcCol, milk, 0.40) * botCres * 0.24;
            refl = envRefl * vec3<f32>(0.94, 0.96, 1.0) * (0.045 + fres * 0.92);
        }
    } else if (kind == 3) {
        // opal spirit pearl: clear glass holding a prismatic opal liquid; golden body
        // with churning rainbow ribbons, internal flecks and caustic
        let goldDeep = vec3<f32>(0.46, 0.19, 0.03);
        let goldLite = vec3<f32>(0.95, 0.64, 0.19);
        let goldBody = mix(goldDeep, goldLite, clamp(0.25 + 0.55 * cur + 0.42 * vortex, 0.0, 1.0));
        let flow = ql.y * 2.5 - ql.x * 1.7 + ql.z * 1.5 + sin(ql.x * 2.2 + t * 0.42) * 1.1 + tsp * 0.48;
        let ribbon = smoothstep(0.40, 0.94, 0.5 + 0.5 * sin(flow));
        let rmask = clamp(max(ribbon, vein * 0.64 + vein2 * 0.30), 0.0, 1.0);
        let hphase = ql.x * 1.05 + ql.y * 0.78 + ql.z * 0.96 + 0.22 * sin(ql.y * 2.0 - t * 0.55);
        let rainbow = 0.5 + 0.5 * cos(TAU * (hphase + vec3<f32>(0.00, 0.33, 0.67)));
        let rich = rainbow * rainbow * 1.08;
        let opalCol = mix(vec3<f32>(0.84, 0.56, 0.22), rich, 0.84) * (0.50 + 0.36 * cur);
        let wc = mix(goldBody, opalCol, 0.08 + 0.68 * rmask);
        liqE = wc * (0.34 + 0.44 * cur + 0.26 * vortex);
        // soft opal shimmer replaces sub-pixel high-frequency flecks
        let fleck = pow(max(sin(ql.x * 5.0 + ql.y * 4.2 + t * 0.55) * sin(ql.y * 5.6 - ql.z * 4.4 - t * 0.38), 0.0), 4.0);
        liqE = liqE + vec3<f32>(1.0, 0.90, 0.62) * (fleck * 0.24 + drop * 0.32) * (0.35 + 0.65 * ndv);
        liqE = liqE + mix(vec3<f32>(1.0, 0.95, 0.82), rainbow, 0.30) * (caust * 0.65 + 0.42 * core2 * core2);
        sigmaL = 0.58;
        glassTint = vec3<f32>(1.0);
        e = C_GOLD * rim * 0.52 + mix(C_GOLD, rainbow, 0.40) * rimT * 0.74;
        e = e + mix(hcBase, C_GOLD, 0.40) * botCres * 0.24;
        refl = envRefl * vec3<f32>(1.0, 0.92, 0.78) * (fres * 0.92 + 0.024);
    } else if (kind >= 5 && kind <= 7) {
        // cursed spirit: iron-crimson smoked pearl bound in a hammered diamond cage
        let tier = kind - 5;
        let axA = normalizeSafe(vec3<f32>(0.90, -0.20, 0.38));
        let axB = normalizeSafe(vec3<f32>(-0.22, 0.88, 0.42));
        let cells = 2.05;
        let rw = 0.086;
        let ua = dot(q, axA);
        let ub = dot(q, axB);
        let fa = fract(ua * cells + 0.5) - 0.5;
        let fb = fract(ub * cells + 0.5) - 0.5;
        let absFa = abs(fa);
        let absFb = abs(fb);
        var ka = 1.0 - smoothstep(rw * 0.72, rw, absFa);
        var kb = 1.0 - smoothstep(rw * 0.72, rw, absFb);
        var eq = 1.0 - smoothstep(0.055, 0.088, abs(q.y));
        let ang = atan2(q.z, q.x);
        let rivet = pow(max(cos(ang * 13.0), 0.0), 20.0);
        let hammer = vnoise2(vec2<f32>(q.x * 5.2 + q.y * 3.6 + t * 0.12, q.z * 5.6 - q.y * 2.6 + 3.0));
        // hit 2: cage fractures into loose shards
        let ca = floor(ua * cells + 0.5);
        let cb = floor(ub * cells + 0.5);
        let hcell = hash2(vec2<f32>(ca * 7.31 + 2.0, cb * 5.17 + 3.0));
        let hcell2 = hash2(vec2<f32>(ca * 3.73 + 11.0, cb * 4.31 + 5.0));
        var aliveA = 1.0;
        var aliveB = 1.0;
        var aliveEq = 1.0;
        if (tier == 2) {
            let keep = step(0.42, hcell);
            aliveA = keep;
            aliveB = keep;
            let eqSeg = floor((ang + PI) * 0.795775);
            aliveEq = step(0.38, hash2(vec2<f32>(eqSeg * 9.17 + 4.0, 2.3)));
        }
        ka = ka * aliveA;
        kb = kb * aliveB;
        eq = eq * aliveEq;
        let ribOn = max(max(ka, kb), eq);
        let centerA = 1.0 - smoothstep(0.0, 0.022, absFa);
        let centerB = 1.0 - smoothstep(0.0, 0.022, absFb);
        let centerEq = 1.0 - smoothstep(0.0, 0.022, abs(q.y));
        let ridge = max(max(centerA * aliveA, centerB * aliveB), centerEq * aliveEq);
        // rounded-band bump normal
        let nearA = 1.0 - smoothstep(rw, rw * 1.25, absFa);
        let nearB = 1.0 - smoothstep(rw, rw * 1.25, absFb);
        let nearEq = 1.0 - smoothstep(0.088, 0.115, abs(q.y));
        let ta = normalizeSafe(axA - q * ua);
        let tb = normalizeSafe(axB - q * ub);
        let ty = normalizeSafe(vec3<f32>(0.0, 1.0, 0.0) - q * q.y);
        let sa = clamp(fa / rw, -0.90, 0.90);
        let sb = clamp(fb / rw, -0.90, 0.90);
        let sy = clamp(q.y / 0.075, -0.90, 0.90);
        let bumpA = -sa / (1.0 - sa * sa) * ta * nearA * aliveA;
        let bumpB = -sb / (1.0 - sb * sb) * tb * nearB * aliveB;
        let bumpE = -sy / (1.0 - sy * sy) * ty * nearEq * aliveEq;
        let nb = normalizeSafe(n + (bumpA + bumpB + bumpE) * 0.34);
        // warped fracture seams across the shell
        let wq = q + vec3<f32>(
            vnoise2(vec2<f32>(q.y * 1.7 + 3.1, q.z * 1.8 + t * 0.02)) - 0.5,
            vnoise2(vec2<f32>(q.z * 1.75 + 5.3, q.x * 1.75 + 1.7)) - 0.5,
            vnoise2(vec2<f32>(q.x * 1.75 + 7.7, q.y * 1.7 + 4.1)) - 0.5) * 0.58;
        let f1 = abs(wq.x * 1.28 + wq.y * 0.88 - wq.z * 1.02 + 0.25);
        let f2 = abs(-wq.x * 0.82 + wq.y * 1.22 + wq.z * 1.14 - 0.28);
        let f3 = abs(wq.x * 1.04 - wq.y * 0.78 - wq.z * 1.20 + 0.40);
        let fm = min(min(f1, f2), f3);
        let seamW = 0.022 + 0.008 * f32(tier) + 0.008 * vnoise2(vec2<f32>(q.x * 2.6 + t * 0.08, q.y * 2.6 - q.z * 2.0));
        let seamRaw = 1.0 - smoothstep(0.0, seamW, fm);
        let seamCore = pow(seamRaw, 2.6);
        let seamPulse = 0.86 + 0.14 * sin(t * 1.5 + q.y * 2.2 + f32(tier) * 1.3);
        let smoke = 0.5 + 0.5 * vnoise2(vec2<f32>(q.x * 2.1 + q.z * 1.1 + t * 0.09, q.y * 2.0 + q.z * 0.9 - t * 0.07));
        let hotCol = mix(hc, vec3<f32>(1.0, 0.68, 0.26), 0.50);
        let paleWhite = vec3<f32>(1.0, 0.91, 0.74);
        // hit 2 shell breaches: wide glowing splits at fractured cells
        var breach = 0.0;
        if (tier == 2) {
            let bmoss = vnoise2(vec2<f32>(q.x * 1.7 + t * 0.10, q.y * 1.5 - q.z * 1.8 + 1.7));
            breach = smoothstep(0.56, 0.88, hcell2 * 0.72 + bmoss * 0.44);
            breach = breach * (0.86 + 0.14 * sin(t * 1.1 + hcell2 * 6.0));
        }
        // dark ink-smoke liquid: strongly absorbing, slowly churning inside clear glass
        sigmaL = 1.65;
        glassTint = vec3<f32>(0.60, 0.34, 0.36);
        coreOn = 0.0;
        let inkCur = clamp(nA * 0.55 + nB * 0.45, 0.0, 1.0);
        let inkE = hc * (0.045 + 0.34 * inkCur * inkCur + 0.46 * vein * smoothstep(0.35, 0.95, cur) + 0.20 * vein2);
        let cTrans = exp(-sigmaL * chord * dens);
        var body = bg * cTrans * glassTint * 0.92 + inkE * chord * 0.62;
        body = body + hc * rim * 0.16 * smoothstep(0.55, 1.0, rim) * 0.35;
        if (tier == 0) {
            body = body + hc * (0.05 * inkCur) * (0.35 + 0.65 * ndv);
        } else if (tier == 1) {
            body = body + hotCol * (0.10 * inkCur + 0.34 * seamRaw);
        } else {
            body = body + hotCol * (0.16 * inkCur + 0.34 * seamRaw + 0.26 * breach) + hc * 0.14 * vein;
        }
        // metallic rib shading: dark hammered iron with crimson grooves + crisp ridge
        let ribAlb = mix(vec3<f32>(0.058, 0.052, 0.060), vec3<f32>(0.155, 0.030, 0.033), hammer * 0.62);
        let hkR = normalizeSafe(keyDir() - rd);
        let envR = envColor(reflect(rd, nb));
        let ribLit = max(dot(nb, keyDir()), 0.0);
        let ribDiff = ribAlb * (0.34 + 0.85 * ribLit + 0.28 * ndv) * (0.78 + 0.22 * hammer);
        let ribSpec = vec3<f32>(0.58, 0.55, 0.58) * pow(max(dot(nb, hkR), 0.0), 38.0) * 0.17;
        let ribEnv = envR * (0.045 + 0.14 * fres) * vec3<f32>(0.62, 0.50, 0.50);
        let ridgeHi = vec3<f32>(0.68, 0.59, 0.50) * ridge * (0.050 + 0.30 * pow(max(dot(nb, hkR), 0.0), 8.0)) * (0.45 + 0.55 * ndv);
        let ribCol = ribDiff + ribSpec + ribEnv + ridgeHi + hc * rim * 0.22 + hotCol * seamRaw * 0.25 * f32(tier) + vec3<f32>(0.22, 0.060, 0.050) * rivet * eq;
        e = mix(body, ribCol, ribOn);
        // hue-gold seams and breaches
        if (tier == 0) {
            e = e + hc * seamRaw * (0.86 * seamPulse) + hc * seamCore * 0.34;
        } else if (tier == 1) {
            e = e + hotCol * seamRaw * (1.55 * seamPulse) + paleWhite * seamCore * 0.20;
            e = e + ribOn * hotCol * seamRaw * 0.70;
        } else {
            e = e + hotCol * seamRaw * (1.30 * seamPulse) + paleWhite * seamCore * 0.16;
            e = e + hotCol * breach * (0.48 + 0.12 * sin(t * 1.6 + q.y * 3.0));
            e = e + paleWhite * pow(breach, 4.0) * 0.06;
            e = e + ribOn * hotCol * (0.12 + 0.32 * ridge) * (0.6 + 0.4 * seamPulse);
        }
        // broad crimson underglow + hue rim (brighter toward release)
        e = e + vec3<f32>(0.14, 0.014, 0.018) * rim * (0.30 + 0.22 * f32(tier));
        let rimBoost = 0.88 + 0.20 * f32(tier) + 0.10 * f32(tier * tier);
        let rimMix = select(0.05, 0.07, tier == 2);
        e = e + hc * rim * 0.36 + mix(hc, paleWhite, rimMix) * rimT * rimBoost;
        refl = envRefl * vec3<f32>(0.95, 0.82, 0.84) * (0.020 + fres * (0.22 - 0.05 * f32(tier)));
    } else {
        let streak = 0.72 + 0.28 * sin(q.y * 5.0 - t * 3.2 + q.x * 2.6);
        liqE = (hc * (0.3 + 0.8 * cur) + white * 0.38 * vortex) * streak * 1.15 + hc * 0.65 * vortex;
        liqE = liqE * (1.1 + 0.9 * flash);
        sigmaL = 0.35;
        refl = envRefl * fres * 0.5;
    }

    // Physically based mirror reflection: real scene SSR where the ray lands,
    // HDRI fallback elsewhere, weighted by the dielectric Fresnel term. Frosted
    // veiled shells blur toward the prefiltered HDRI instead of sharp SSR.
    let physRefl = mix(sceneRefl, envRefl, clamp(shellFrost * 0.85 + abs(pbrOrb.roughDelta) * 0.25, 0.0, 1.0));
    let vDirO = -rd;
    let specK = min(ggx(nD, vDirO, normalize(keyDir()), vec3<f32>(0.04), 0.07) * keyCol(), vec3<f32>(4.0));
    let specR = min(ggx(nD, vDirO, normalize(rimDir()), vec3<f32>(0.04), 0.09) * rimCol(), vec3<f32>(4.0));
    // Real candle flames in the room: physical GGX speculars at their true
    // positions, giving each glass pearl warm pinpoint reflections that move
    // correctly with view/normal instead of painted static highlights.
    var specC = vec3<f32>(0.0);
    for (var sc = 0; sc < 3; sc = sc + 1) {
        let scLit = candleLit(sc);
        if (scLit > 0.03) {
            let scp = candlePos(sc);
            let sfl = vec3<f32>(scp.x, candleH(sc) + 0.078, scp.z);
            let slv = sfl - p;
            let sld = max(length(slv), 0.10);
            let sldir = slv / sld;
            let satt = 1.0 / (1.0 + sld * sld * 0.24);
            specC = specC + min(ggx(nD, vDirO, sldir, vec3<f32>(0.04), 0.085), vec3<f32>(3.0))
                * vec3<f32>(1.0, 0.54, 0.24) * (scLit * flameFlick(sc) * satt * 0.85);
        }
    }
    refl = physRefl * (fres * 1.35 + 0.015) * select(0.32, 1.0, cursed);

    // liquid core: refracted background attenuated through churning liquid + emission
    if (coreOn > 0.5) {
        // Beer-Lambert per-channel transmission: the liquid passes its own hue, so the
        // lensed room behind the pearl shows through strongly hue-tinted
        let transV = exp(-(sigmaL * chord * dens * 1.55) * (vec3<f32>(0.97) - mix(hcBase, vec3<f32>(1.0), 0.12)));
        // a ball lens condenses the background into a small bright virtual image:
        // boost the refracted scene inside the glass so the see-through read survives
        let lensGain = 0.88 + 0.12 * (1.0 - shellFrost) * (1.0 - ndv * 0.35);
        let bgRaw = mix(bg, frostCol, shellFrost * 0.86);
        if (kind == 0 && !cursed) {
            // Ordinary spirit pearl: clear, slightly smoky crystal headspace
            // over a deep gem-toned liquid body. Low-contrast coherent swirl
            // plus a soft curved meniscus; no milky fill or raster noise.
            // Crystal cap: dark, lightly jewel-tinted transmission of the table
            // (never a white cloud) with the liquid below deeper toward the base.
            let capTint = mix(vec3<f32>(1.0), hcBase * 2.4 + vec3<f32>(0.05, 0.04, 0.035), 0.22);
            let clearTop = bgRaw * lensGain * (0.48 + 0.12 * fres) * capTint + hcBase * 0.020;
            let liquidView = bgRaw * transV * lensGain * mix(vec3<f32>(1.0), hcBase * 1.30 + vec3<f32>(0.04, 0.03, 0.03), 0.42)
                * (0.46 + 0.36 * smoothstep(-0.90, 0.25, q.y));
            let bodySee = mix(clearTop, liquidView, belowLiq);
            let depthShade = 0.30 + 0.70 * smoothstep(-1.0, 0.30, q.y);
            let smoothGlow = hcBase * (0.24 + 0.32 * cur) * depthShade * (0.14 + 0.82 * belowLiq);
            let veinGlow = mix(hcBase, white, 0.04) * (vein * 0.26 + vein2 * 0.15) * belowLiq * (0.42 + 0.58 * cur);
            // pooled caustic crescent near the bottom of the liquid
            let pool = 0.0;
            e = e + bodySee + (smoothGlow + veinGlow + mix(hcBase, white, 0.36) * pool * 0.42) * chord * 0.56;
            let lip = (1.0 - smoothstep(0.0, 0.020, abs(q.y - surfH - 0.008)))
                * (0.40 + 0.60 * smoothstep(-0.25, 0.85, q.y));
            let ws = 0.5 + 0.5 * sin(t * 1.6 + f32(idx) * 1.3 + q.x * 2.4);
            e = e + mix(hcBase, vec3<f32>(1.0, 0.97, 0.92), 0.36) * (meniscus * 0.11 + lip * 0.13) * (0.62 + 0.16 * ws);
            // tiny suspended bubbles sitting in the clear crystal cap
            let bubCell = floor(ql * vec3<f32>(3.2, 4.2, 3.2) + vec3<f32>(0.0, 0.0, f32(idx) * 1.7));
            let bubH = hash3(bubCell + vec3<f32>(2.3, 4.1, 1.7));
            let bubF = fract(ql * vec3<f32>(3.2, 4.2, 3.2) + vec3<f32>(0.0, 0.0, f32(idx) * 1.7)) - 0.5;
            let bub = (1.0 - smoothstep(0.060, 0.170, length(bubF))) * smoothstep(0.84, 0.98, bubH) * (1.0 - belowLiq);
            e = e + mix(hcBase, vec3<f32>(1.0, 0.98, 0.94), 0.55) * bub * 0.18;
        } else {
            let bgSee = bgRaw * transV * lensGain * mix(glassTint, vec3<f32>(1.0), 1.0 - shellFrost) * (1.0 - 0.25 * shellFrost) * 0.72;
            let liqGlow = liqE * chord * (0.46 - 0.14 * shellFrost);
            e = e + bgSee + liqGlow;
        }
    }

    // ---- polished crystal shell shared by the pearl kinds: fresnel edge, curved studio
    // softbox arc, cool moon arc and a soft caustic shimmer along the bottom
    let fresEdge = pow(1.0 - ndv, 4.2);
    if (!cursed) {
        // Thick glass wall: slightly absorb light near the grazing contour so
        // the bright Fresnel rim reads as a polished crystal shell with depth.
        e = e * (1.0 - 0.17 * pow(1.0 - ndv, 3.0));
        let tintEdge = mix(vec3<f32>(0.68, 0.86, 1.0), hcBase, 0.68);
        let arcTint = mix(arcCol, hcBase, 0.60);
        // Directional Fresnel: glass catches a bright cool contour only on the
        // key/rim side; the opposite limb stays a dark, thick crystal edge.
        let rimLight = smoothstep(-0.18, 0.92, dot(n, normalizeSafe(keyDir() + rimDir())));
        e = e + mix(white, tintEdge, 0.42) * fresEdge * (0.10 + 0.25 * rimLight + 0.10 * flash)
            + mix(hcBase, vec3<f32>(0.84, 0.94, 1.0), 0.22) * pow(1.0 - ndv, 6.0) * (0.045 + 0.055 * rimLight);
        e = e + hcBase * rim * 0.07;
        e = e + shellEnv * (0.06 + 0.34 * fres) * 0.20;
        e = e + arcTint * (arcWide * 0.24 + arcThin * 0.38) * (0.50 + 0.55 * fres);
        e = e + mix(hcBase, vec3<f32>(0.60, 0.80, 1.0), 0.28) * arcCool * (0.14 + 0.16 * fres);
        e = e + mix(arcCol, hcBase, 0.45) * botCres * 0.14;
    } else {
        e = e + vec3<f32>(0.62, 0.64, 0.72) * fresEdge * 0.20;
        e = e + arcCol * (arcWide * 0.42 + arcThin * 0.70) * (0.25 + 0.55 * fres);
    }

    // jewel body shaping: saturated interior, darker outer rim, hue-specific depth
    let bodyDepth = 0.68 + 0.38 * pow(ndv, 0.72);
    e = e * bodyDepth;
    if (huei == 4) {
        e = e * 0.76;
    } else if (huei == 1) {
        e = e * (0.86 + 0.16 * smoothstep(-0.25, 0.70, q.y));
    } else if (huei == 0) {
        e = e * (0.90 + 0.22 * core);
    } else if (huei == 2) {
        e = e * (0.84 + 0.28 * abs(sin(ql.x * 3.1 + ql.y * 4.0 + ql.z * 2.0)));
    } else if (huei == 3) {
        e = e * (0.86 + 0.22 * sin(ql.z * 5.0 + ql.y * 3.0 + tsp * 0.8));
    }
    let isLead = lead > 0.5;
    let res = orbIsRes(lead);
    if (isLead) {
        let pulse = 0.5 + 0.5 * sin(t * 3.1);
        e = e + C_GOLD * rim * (0.58 + 0.36 * pulse) + C_GOLD * 0.05 * pulse;
        if (res) {
            let hot = 0.6 + 0.4 * sin(t * 4.4);
            let goldHot = vec3<f32>(1.0, 0.80, 0.38) * (1.45 + 1.05 * hot) + white * 0.28;
            e = mix(e, goldHot * (0.55 + 0.65 * core + 0.4 * rim), 0.60 + 0.18 * hot);
            e = e + C_GOLD * rim * (1.20 * hot);
        }
    }
    e = e * (1.0 + 0.50 * flash) + mix(hcBase, vec3<f32>(1.0), 0.30) * (0.12 * flash);

    // ---- 3D glass-jewel form: real spherical lighting falloff, terminator and
    // dark underside; crisp upper-left softbox + broad reflected window; cool
    // rim/Fresnel, warm candle bounce and a colored caustic pool at the bottom.
    let keyL = normalizeSafe(vec3<f32>(-0.50, 0.72, 0.48));
    let sphereLit = clamp(dot(q, keyL) * 0.5 + 0.5, 0.0, 1.0);
    let termLo = smoothstep(0.04, 0.86, sphereLit);
    let bottomDark = smoothstep(0.20, -0.86, q.y);
    let formShade = (0.58 + 0.54 * termLo) * (1.0 - 0.46 * bottomDark);
    e = e * formShade;
    if (!cursed) {
        let hkS = normalizeSafe(keyL - rd);
        let sp = max(dot(n, hkS), 0.0);
        let sp2 = sp * sp;
        let sp4 = sp2 * sp2;
        let sp8 = sp4 * sp4;
        let sp16 = sp8 * sp8;
        let topGlint = 0.0;
        e = e + mix(white, hcBase, 0.16) * topGlint * (0.80 + 0.20 * flash);
        // broad reflected studio softbox on the upper-left shoulder
        let rrS = reflect(rd, n);
        let bdS = dot(rrS, BOX_C);
        let invS = 1.0 / max(bdS, 0.07);
        let buS = dot(rrS, BOX_U) * invS;
        let bvS = dot(rrS, BOX_V) * invS;
        let softbox = 0.0;
        e = e + mix(hcBase, vec3<f32>(0.92, 0.97, 1.0), 0.44) * softbox * 0.18;
        // broad cool reflected gothic window streak opposite the softbox
        let winS = 0.0;
        e = e + mix(hcBase, vec3<f32>(0.62, 0.80, 1.0), 0.55) * winS * 0.13;
        // cool Fresnel rim
        e = e + mix(hcBase, vec3<f32>(0.58, 0.84, 1.0), 0.50) * rim * 0.30;
        // warm candle bounce from the table below
        let warmB = 0.0;
        e = e + vec3<f32>(1.0, 0.48, 0.16) * warmB * 0.22;
        // Hardcoded warm glint retired; SSR + GGX direct specular cover it.
        // colored caustic crescent pooled near the bottom of the sphere
        let caustB = 0.0;
        e = e + mix(hcBase, white, 0.35) * caustB * 0.26;
        // gentle top translucency lift
        e = e + hcBase * smoothstep(-0.1, 0.9, q.y) * 0.045;
    } else {
        e = e + vec3<f32>(1.0, 0.55, 0.24) * smoothstep(0.2, -0.8, q.y) * 0.10;
    }

    // jewel-saturated core: keep orbs below the highlight-washout shoulder so hue
    // (amber / teal / violet / crimson / bone) stays vivid through the film pass
    let orbOut = e + refl + (specK + specR) * 0.42 + specC * 0.55;
    return orbOut * 0.84 * contact;
}

// Rich thick-walled glass globe for the reliquary emitters: Fresnel glass shell with
// studio highlights, lensed background refracted through a hand-blown wall, and a
// colored liquid volume (sloshing surface, meniscus, vortex, bubbles, caustic).
// Small warm candle-flame tip atop each brass candelabrum station.
fn shadeEmitter(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, j: i32) -> vec3<f32> {
    let t = timeNow();
    let flick = 0.84 + 0.10 * sin(t * 7.7 + f32(j) * 1.9) + 0.06 * sin(t * 13.3 + f32(j) * 0.7);
    let hy = clamp((p.y - 0.292) / 0.066, 0.0, 1.0);
    let core = exp(-pow((hy - 0.42) / 0.30, 2.0));
    let ndv = max(dot(n, -rd), 0.0);
    let col = mix(vec3<f32>(1.0, 0.44, 0.12), vec3<f32>(1.0, 0.88, 0.62), core) * (1.45 + 0.55 * core) * flick;
    return col * (0.72 + 0.28 * pow(ndv, 0.7));
}
fn emitterEmission(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, j: i32) -> vec3<f32> {
    let t = timeNow();
    let flick = 0.84 + 0.10 * sin(t * 7.7 + f32(j) * 1.9);
    return vec3<f32>(1.0, 0.62, 0.24) * (0.52 + 0.18 * flick);
}
fn haloEmission(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, j: i32) -> vec3<f32> {
    return vec3<f32>(1.0, 0.60, 0.24) * 0.35;
}
fn resRingEmission() -> vec3<f32> {
    let t = timeNow();
    let pulse = 0.6 + 0.4 * sin(t * 7.0);
    return vec3<f32>(1.0, 0.80, 0.36) * (1.2 + 1.0 * pulse) + vec3<f32>(1.0, 0.96, 0.86) * 0.25;
}
// Floating spirit jewel set in the crescent veil-basin gate: faceted luminous
// pearl with a bright core, cold rim and chapter/mood-reactive heartbeat.
fn veilJewelEmission(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> vec3<f32> {
    let t = timeNow();
    let mood = clamp(F.h1.z, 0.0, 1.0);
    let pop = clamp(F.h5.z, 0.0, 1.0);
    let flash = clamp(F.h1.w, 0.0, 1.0);
    let ndv = max(dot(n, -rd), 0.0);
    let rim = pow(1.0 - ndv, 2.4);
    let beat = 0.70 + 0.30 * sin(t * 2.1 + 0.6);
    let cIvory = vec3<f32>(0.93, 0.99, 1.00);
    let cAqua = mix(vec3<f32>(0.26, 0.74, 1.00), ghostColor(), 0.35);
    // faceted spirit crystal: dark jewel body, bright rim, crisp key glint
    let facet = 0.5 + 0.5 * sin(n.x * 9.0 + n.y * 7.0 + t * 1.1) * sin(n.z * 8.0 - n.y * 6.0 - t * 0.9);
    let glint = pow(max(dot(n, normalizeSafe(keyDir() - rd)), 0.0), 38.0);
    var e = cAqua * (0.16 + 0.26 * ndv + 0.62 * rim + 0.10 * beat);
    e = e + cAqua * facet * ndv * 0.24;
    e = e + cIvory * (0.52 * glint + 0.28 * rim * rim + 0.10 * facet * ndv);
    e = e + cAqua * (0.06 + 0.05 * beat) * (0.40 + 0.30 * mood + 0.30 * pop);
    e = e + cIvory * (0.14 * flash + 0.08 * pop);
    return e * (1.0 + 0.50 * flash + 0.25 * pop);
}

// Fitted Planckian soot-incandescence ramp: 0 = deep ember red .. 1 = near-white.
fn blackbodyRamp(x: f32) -> vec3<f32> {
    let c = clamp(x, 0.0, 1.0);
    let red = vec3<f32>(1.00, 0.12, 0.010);
    let org = vec3<f32>(1.00, 0.36, 0.045);
    let amb = vec3<f32>(1.00, 0.62, 0.16);
    let ylw = vec3<f32>(1.00, 0.83, 0.44);
    let wht = vec3<f32>(1.00, 0.95, 0.80);
    var col = mix(red, org, smoothstep(0.0, 0.30, c));
    col = mix(col, amb, smoothstep(0.26, 0.56, c));
    col = mix(col, ylw, smoothstep(0.52, 0.82, c));
    col = mix(col, wht, smoothstep(0.78, 1.0, c));
    return col;
}

// Charred wick with a breathing orange ember at its tip and a faint blue root skirt.
fn wickEmission(p: vec3<f32>) -> vec3<f32> {
    var ci = 0;
    var best = 1e9;
    for (var c = 0; c < 3; c = c + 1) {
        let cp = candlePos(c);
        let ddx = p.x - cp.x;
        let ddz = p.z - cp.z;
        let dd = ddx * ddx + ddz * ddz;
        if (dd < best) { best = dd; ci = c; }
    }
    let cp = candlePos(ci);
    let ch = candleH(ci);
    let lit = clamp(candleLit(ci), 0.0, 1.0);
    let t = timeNow();
    let u = clamp((p.y - (ch + 0.002)) / 0.028, 0.0, 1.0);
    let ember = smoothstep(0.40, 1.0, u) * (0.75 + 0.25 * sin(t * 6.0 + f32(ci) * 2.1));
    let char = vec3<f32>(0.020, 0.014, 0.011) * (0.5 + 0.5 * u);
    let glow = vec3<f32>(1.0, 0.32, 0.05) * (ember * ember * 1.9 + 0.18 * smoothstep(0.1, 0.9, u)) * (0.35 + 0.65 * lit);
    return char + glow * 0.55 + vec3<f32>(0.08, 0.18, 0.85) * (1.0 - smoothstep(0.0, 0.5, u)) * 0.10 * lit;
}

// Volumetric candle flame: bounded march from the proxy surface along the view ray
// through the analytic flame domain. Combustion zones — blue chemiluminescent root,
// dark fuel-rich inner cone, soot-incandescent luminous mantle (Planckian ramp),
// cooling orange tip, broken buoyant licks — integrate into soft HDR emissive gas.
fn flameEmission(p: vec3<f32>, rd: vec3<f32>) -> vec3<f32> {
    var ci = 0;
    var best = 1e9;
    for (var c = 0; c < 3; c = c + 1) {
        let cp = candlePos(c);
        let fp = vec3<f32>(cp.x, candleH(c) + 0.06, cp.z);
        let dd = dot(p - fp, p - fp);
        if (dd < best) { best = dd; ci = c; }
    }
    let cp = candlePos(ci);
    let ch = candleH(ci);
    let lit = clamp(candleLit(ci), 0.0, 1.0);
    let t = timeNow();
    let cf = f32(ci);
    let sc = 0.62 + 0.38 * lit;
    let H = 0.156 * sc;
    let base = vec3<f32>(cp.x, ch + 0.022, cp.z);
    let seed = cf * 3.71;
    // buoyant sway: slow drift + faster flutter, growing toward the tip
    let swayX = 0.008 * sin(t * 2.7 + cf * 1.7) + 0.003 * sin(t * 5.9 + cf * 0.4);
    let swayZ = 0.006 * cos(t * 3.3 + cf * 0.6) + 0.0025 * sin(t * 6.7 + cf * 1.1);
    // balanced flicker: low-frequency breathing + fast flutter (varied per candle)
    let breath = 0.88 + 0.09 * sin(t * 7.3 + cf * 2.1) + 0.04 * sin(t * 13.1 + cf * 0.7);

    var e = vec3<f32>(0.0);
    // dynamic sample count keeps total integration length (0.0832*sc) and per-step
    // weight constant, so flame brightness stays identical across quality tiers
    let fSteps = qFlameSteps();
    let ds = (0.0832 * sc) / f32(fSteps);
    for (var i = 0; i < 16; i = i + 1) {
        if (i >= fSteps) { break; }
        let ps = p + rd * ((f32(i) + 0.5) * ds);
        let x = ps - base;
        let h = x.y / H;
        if (h > -0.16 && h < 1.10) {
            let hu = max(h, 0.0);
            // domain warp: rising turbulence bends the column (stronger near the tip)
            let warpAmp = 0.004 * sc * hu * hu + 0.006 * sc * hu * hu * hu;
            let wn1 = vnoise2(vec2<f32>(h * 3.6 - t * 2.4 + seed, seed + 11.3));
            let wn2 = vnoise2(vec2<f32>(h * 3.2 - t * 2.05 + 5.7, seed + 23.9));
            // centerline follows the SDF proxy (bulb on the wick, tip swaying at 0.40)
            let hh = h * 0.156;
            let ctrOff = vec2<f32>(swayX, swayZ) * (0.40 * smoothstep(0.035, 0.095, hh));
            let wl = x.xz - ctrOff - (vec2<f32>(wn1, wn2) - vec2<f32>(0.5)) * warpAmp;
            // gas envelope encloses the SDF proxy (bulb + tip) with margin for the warp so
            // every grazing ray integrates warm gas instead of clipping to a dark rim
            let rb2 = 0.0295 * 0.0295 - (hh - 0.030) * (hh - 0.030);
            let rt2 = 1.0 - ((hh - 0.088) / 0.076) * ((hh - 0.088) / 0.076);
            let rEnv = select(max(sqrt(max(rb2, 0.0)), 0.0225 * sqrt(max(rt2, 0.0))), 0.022, h < 0.0);
            let hFade = 1.0 - smoothstep(1.04, 1.14, h);
            let R = max((rEnv * 1.08 + 0.0038 + 0.5 * warpAmp) * sc * hFade, 0.0001);
            let rr = length(wl) / R;
            let radial = 1.0 - smoothstep(0.42, 1.0, rr);
            if (radial > 0.0005) {
                // buoyant turbulence cells rising with the gas
                let turbN = vnoise2(vec2<f32>(h * 5.2 - t * 4.6 + seed * 1.7, seed + 31.0));
                let flick2 = 0.80 + 0.20 * sin(t * 9.0 - h * 10.0 + cf * 2.3) * sin(t * 3.1 + cf);
                // slim dark fuel-rich inner cone just above the wick
                let innerDark = (1.0 - smoothstep(0.10, 0.32, h)) * (1.0 - smoothstep(0.12, 0.40, rr));
                // blue chemiluminescent root: cup wrapping the wick + thin lower rim shell
                let blueCup = smoothstep(0.08, -0.04, h) * smoothstep(-0.17, -0.04, h) * smoothstep(0.08, 0.42, rr) * (1.0 - smoothstep(0.72, 1.02, rr));
                let blueRim = (1.0 - smoothstep(0.14, 0.44, h)) * smoothstep(0.62, 0.96, rr) * radial;
                let blue = blueCup * 0.95 + blueRim * 0.50;
                // soot-incandescent luminous mantle (translucent, flickering, broken tip licks)
                let topFade = 1.0 - smoothstep(0.90, 1.04, h);
                let tipBreak = smoothstep(0.24, 0.70, vnoise2(vec2<f32>(h * 7.0 - t * 5.0 + seed * 2.3, seed + 43.0)));
                let tipMask = mix(1.0, tipBreak, smoothstep(0.68, 0.86, h));
                let mantle = radial * (1.0 - 0.78 * innerDark) * smoothstep(-0.03, 0.20, h) * topFade * tipMask * flick2;
                // temperature field: hot yellow-white mantle just above the dark cone,
                // cooling to orange at rim, tip and buoyant licks
                let coreHot = (1.0 - smoothstep(0.10, 0.84, rr)) * (1.0 - smoothstep(0.56, 0.98, h)) * smoothstep(0.08, 0.30, h);
                let temp = clamp(0.36 + 0.56 * coreHot + 0.12 * turbN, 0.0, 1.0);
                let sootGain = mantle * (0.95 + 1.45 * coreHot) * (0.80 + 0.32 * turbN) * breath;
                var em = blackbodyRamp(temp) * (sootGain * 2.55);
                em = em + vec3<f32>(0.045, 0.24, 1.0) * (blue * 2.0) * (0.72 + 0.28 * breath);
                em = em + vec3<f32>(0.08, 0.20, 0.78) * (innerDark * radial * 0.30);
                // ember at the wick root
                let wickD = length(x - vec3<f32>(0.0, 0.005, 0.0));
                em = em + vec3<f32>(1.0, 0.42, 0.10) * (exp(-wickD * wickD * 8600.0) * 0.9);
                e = e + em * (radial * 0.2184);
            }
        }
    }
    return e * (0.55 + 0.45 * lit) + vec3<f32>(0.010, 0.007, 0.006);
}

// Gothic lancet window outline on the rear parlour wall: returns (pane mask 0..1,
// arch fraction 0..1). Straight jambs below the spring line, pointed arch above.
fn gothicWin(x: f32, y: f32, cx: f32, hw: f32, y0: f32, ys: f32, y1: f32) -> vec2<f32> {
    let dx = abs(x - cx);
    let t = clamp((y - ys) / max(y1 - ys, 0.001), 0.0, 1.0);
    let w = select(hw, hw * (1.0 - t) * (1.0 + 0.55 * t), y > ys);
    let inX = 1.0 - smoothstep(w - 0.030, w + 0.030, dx);
    let inY = smoothstep(y0 - 0.035, y0 + 0.035, y) * (1.0 - smoothstep(y1 - 0.035, y1 + 0.035, y));
    return vec2<f32>(inX * inY, t);
}

// ---- defocused séance chamber backdrop helpers

// Traceried gothic lancet: pointed arch, twin mullions, transoms, sub-arches,
// quatrefoil oculus, leaded glass and an optional moon disc. Returns pane radiance.
fn backLancet(x: f32, y: f32, cx: f32, hw: f32, y0: f32, ys: f32, y1: f32, tint: vec3<f32>, bright: f32, moonPos: vec2<f32>, moonR: f32, hasMoon: f32) -> vec3<f32> {
    let w = gothicWin(x, y, cx, hw, y0, ys, y1);
    if (w.x < 0.002) { return vec3<f32>(0.0); }
    let dx = x - cx;
    let adx = abs(dx);
    let ha = max(y1 - ys, 0.05);
    let archY = smoothstep(ys - 0.02, ys + 0.02, y);
    let mullC = (1.0 - smoothstep(0.034, 0.094, adx)) * (1.0 - archY * smoothstep(0.45, 0.75, (y - ys) / ha));
    let mullS = 1.0 - smoothstep(0.028, 0.080, abs(adx - hw * 0.52));
    let trans = 1.0 - smoothstep(0.030, 0.086, abs(y - (ys - 0.16)));
    let sq = vec2<f32>(adx - hw * 0.44, y - (ys + ha * 0.30));
    let subRing = (1.0 - smoothstep(0.036, 0.088, abs(length(sq) - hw * 0.30))) * archY;
    let oc = vec2<f32>(dx, y - (ys + ha * 0.66));
    let ocu = (1.0 - smoothstep(0.030, 0.078, abs(length(oc) - hw * 0.19))) * archY;
    let ocuCross = (1.0 - smoothstep(0.022, 0.062, abs(oc.x))) * (1.0 - smoothstep(hw * 0.15, hw * 0.21, abs(oc.y))) * archY;
    let bars = clamp(max(max(mullC, mullS * (0.62 + 0.38 * archY)), max(trans, max(subRing, max(ocu, ocuCross)))), 0.0, 1.0);
    let lead = 0.5 + 0.5 * sin(dx * 44.0 + y * 34.0);
    let paneN = vnoise2(vec2<f32>(x * 5.2 + cx * 2.0, y * 6.4));
    let paneGrad = 0.20 + 0.80 * smoothstep(y0, y1, y);
    let glass = tint * bright * paneGrad * (0.70 + 0.38 * paneN) * (1.0 - 0.13 * lead);
    let archGlow = mix(tint, vec3<f32>(0.80, 0.90, 1.0), 0.30) * smoothstep(ys - 0.05, y1, y) * 0.09;
    var v = (glass + archGlow) * (1.0 - 0.92 * bars) * w.x;
    let md = length(vec2<f32>(x - moonPos.x, y - moonPos.y));
    let disc = 1.0 - smoothstep(moonR * 0.82, moonR * 1.04, md);
    let halo = exp(-md * md / max(moonR * moonR, 0.001) * 0.85);
    let mcol = mix(tint, vec3<f32>(0.92, 0.95, 0.98), 0.55) * (disc * 1.15 + halo * 0.40) * hasMoon;
    v = v + mcol * (1.0 - 0.86 * bars) * w.x;
    return v;
}

// Round-arched window (nursery / glasshouse base).
fn backRoundWin(x: f32, y: f32, cx: f32, hw: f32, y0: f32, ys: f32, tint: vec3<f32>, bright: f32) -> vec3<f32> {
    let dx = x - cx;
    let adx = abs(dx);
    let rect = (1.0 - smoothstep(hw - 0.03, hw + 0.03, adx)) * smoothstep(y0 - 0.03, y0 + 0.03, y) * (1.0 - smoothstep(ys - 0.02, ys + 0.02, y));
    let rad = length(vec2<f32>(dx, max(y - ys, 0.0)));
    let circle = (1.0 - smoothstep(hw - 0.03, hw + 0.03, rad)) * smoothstep(ys - 0.02, ys + 0.02, y);
    let mask = max(rect, circle);
    let crossB = max(1.0 - smoothstep(0.016, 0.044, adx), 1.0 - smoothstep(0.016, 0.044, abs(y - (y0 + (ys + hw - y0) * 0.48))));
    let paneN = vnoise2(vec2<f32>(x * 5.5 + cx, y * 6.5));
    let grad = 0.25 + 0.75 * smoothstep(y0, ys + hw, y);
    let glass = tint * bright * grad * (0.72 + 0.34 * paneN) * (1.0 - 0.90 * crossB);
    let halo = exp(-pow(length(vec2<f32>(dx, y - (ys + hw * 0.30))) / max(hw * 1.25, 0.05), 2.0));
    return glass * mask + tint * halo * 0.10 * mask;
}

// Heavy velvet drape panel with modeled fold shading, moonlit crests and gold tieback.
fn backDrape(x: f32, y: f32, inner: f32, outer: f32, seed: f32) -> vec4<f32> {
    let pal = chapPal();
    let adx = abs(x);
    let inE = inner + 0.24 * smoothstep(1.05, 0.34, y);
    let dm = smoothstep(inE, inE + 0.09, adx) * (1.0 - smoothstep(outer - 0.14, outer, adx)) * smoothstep(0.06, 0.20, y);
    if (dm < 0.001) { return vec4<f32>(0.0, 0.0, 0.0, 0.0); }
    let fold = 0.5 + 0.5 * sin(x * 13.0 + 1.7 * sin(y * 3.2 + x * 2.1 + seed * 1.7) + seed * 0.9);
    let fold2 = 0.5 + 0.5 * sin(x * 27.0 - y * 3.4 + 1.3 + seed);
    let foldF = 0.28 + 0.48 * fold + 0.24 * fold2;
    let base = mix(vec3<f32>(0.105, 0.016, 0.028), pal.drape * 2.4, 0.42);
    var dc = base * (0.55 + 1.65 * foldF);
    dc = dc + pal.moon * 0.22 * pow(fold, 2.6) * (0.35 + 0.65 * smoothstep(1.25, 0.25, y));
    dc = dc + vec3<f32>(0.20, 0.070, 0.024) * (0.25 + 0.75 * foldF) * smoothstep(1.30, 0.38, y) * 0.55;
    let tie = exp(-pow((y - 0.70) / 0.050, 2.0));
    dc = dc + vec3<f32>(0.42, 0.27, 0.10) * tie * 0.50;
    return vec4<f32>(dc, dm);
}

// Soft bokeh practical point (lantern / sconce / candle): tight core + halo.
fn backGlow(x: f32, y: f32, lx: f32, ly: f32, r: f32, col: vec3<f32>, tw: f32) -> vec3<f32> {
    let d = length(vec2<f32>(x - lx, y - ly));
    let core = 1.0 - smoothstep(r * 0.16, r * 0.62, d);
    let halo = exp(-d * d / max(r * r, 0.0005) * 1.7);
    return col * (core * 0.85 + halo * 0.30) * tw;
}

// Raw, unblurred chamber wall at z=-3.8. Twelve chapter identities share the dark
// stone room, wainscot, velvet drapes and warm practical points, each with its own
// central landmark silhouette and lighting geometry.
fn backdropRaw(x0: f32, y0: f32, t: f32) -> vec3<f32> {
    // Remap wall coordinates so landmarks read at bokeh scale (portrait sees the
    // central bay; landscape sees the bay plus flanking side windows).
    let x = x0 * 0.75;
    let y = y0 * 0.78 + 0.41;
    let pal = chapPal();
    let ch = chapIdx();
    let gdx = abs(x);

    // ---- dark ink-teal/violet masonry chamber wall
    let stoneN = vnoise2(vec2<f32>(x * 0.52 + 3.0, y * 0.70 + 1.0)) * 0.62 + vnoise2(vec2<f32>(x * 1.25 + 7.0, y * 1.55 + 4.0)) * 0.38;
    let course = 0.5 + 0.5 * sin(y * 12.5 + 0.35 * sin(x * 1.4));
    var col = (vec3<f32>(0.0032, 0.0042, 0.0088) + pal.haze * 0.0095) * (0.50 + 0.64 * stoneN) * (0.92 + 0.08 * course);
    // wainscot paneling low on the wall
    let wain = 1.0 - smoothstep(0.44, 0.56, y);
    let pr = smoothstep(0.08, 0.14, abs(fract(x * 0.72 + 0.25) - 0.5) * 2.0);
    let woodN = vnoise2(vec2<f32>(x * 1.2, y * 9.0 + 2.0)) * 0.6 + vnoise2(vec2<f32>(x * 3.0, y * 26.0)) * 0.4;
    let wcol = mix(vec3<f32>(0.0055, 0.0032, 0.0022), vec3<f32>(0.019, 0.0098, 0.0056), woodN * (0.42 + 0.58 * pr)) + pal.haze * 0.006 * pr;
    col = mix(col, wcol, wain * 0.94);
    let railY = exp(-pow((y - 0.505) / 0.020, 2.0));
    col = col + (pal.moon * 0.050 + vec3<f32>(0.030, 0.015, 0.006)) * railY * (0.5 + 0.5 * stoneN);

    // ---- chapter landmark geometry
    if (ch == 0) {
        // The Drawing Room: triple traceried lancets, full moon, chandelier
        col = col + backLancet(x, y, -2.05, 0.46, 0.32, 1.26, 1.82, pal.moon, 0.68, vec2<f32>(0.0), 0.0, 0.0);
        col = col + backLancet(x, y, 2.05, 0.46, 0.32, 1.26, 1.82, pal.moon, 0.68, vec2<f32>(0.0), 0.0, 0.0);
        col = col + backLancet(x, y, 0.0, 0.62, 0.30, 1.26, 1.88, pal.moon, 1.00, vec2<f32>(0.16, 1.52), 0.19, 1.0);
        let armY = 1.73 - 0.14 * (x / 0.52) * (x / 0.52);
        let armM = (1.0 - smoothstep(0.014, 0.040, abs(y - armY))) * step(gdx, 0.56);
        let stemM = (1.0 - smoothstep(0.012, 0.036, gdx)) * smoothstep(1.62, 1.68, y);
        col = mix(col, col * 0.22 + vec3<f32>(0.010, 0.009, 0.008), clamp(max(armM, stemM), 0.0, 1.0) * 0.85);
        col = col + backGlow(x, y, -0.50, 1.58, 0.024, vec3<f32>(1.0, 0.56, 0.22), 0.9);
        col = col + backGlow(x, y, -0.25, 1.66, 0.022, vec3<f32>(1.0, 0.56, 0.22), 0.85);
        col = col + backGlow(x, y, 0.00, 1.68, 0.024, vec3<f32>(1.0, 0.58, 0.24), 0.95);
        col = col + backGlow(x, y, 0.25, 1.66, 0.022, vec3<f32>(1.0, 0.56, 0.22), 0.85);
        col = col + backGlow(x, y, 0.50, 1.58, 0.024, vec3<f32>(1.0, 0.56, 0.22), 0.9);
    } else if (ch == 1) {
        // The Conservatory: iron-and-glass vault ribs, hanging vines, green moon
        let xs = x;
        let ar = length(vec2<f32>(xs, y - 0.96));
        let inRect = (1.0 - smoothstep(1.30, 1.36, abs(xs))) * smoothstep(0.30, 0.36, y) * (1.0 - smoothstep(0.94, 0.98, y));
        let inArc = (1.0 - smoothstep(1.30, 1.36, ar)) * smoothstep(0.95, 0.99, y);
        let mask = max(inRect, inArc);
        let angS = atan2(max(y - 0.96, 0.0), xs);
        let spoke = (1.0 - smoothstep(0.05, 0.16, abs(sin(angS * 7.0)))) * smoothstep(0.95, 1.00, y) * step(0.18, ar);
        let rings = (1.0 - smoothstep(0.06, 0.15, abs(sin(ar * 7.5)))) * smoothstep(0.95, 1.00, y);
        let vbar = 1.0 - smoothstep(0.03, 0.09, abs(fract(xs * 2.0 + 0.5) - 0.5) * 0.5);
        let bars = clamp(max(spoke, max(rings * 0.9, vbar * (1.0 - smoothstep(0.90, 0.98, y)) * 0.75)), 0.0, 1.0);
        let paneN = vnoise2(vec2<f32>(x * 4.5, y * 5.5));
        let glass = pal.moon * (0.28 + 0.55 * smoothstep(0.30, 1.70, y)) * (0.70 + 0.40 * paneN);
        col = col + glass * (1.0 - 0.90 * bars) * mask;
        let md = length(vec2<f32>(x - 0.34, y - 1.62));
        let mdisc = 1.0 - smoothstep(0.20, 0.25, md);
        let mhalo = exp(-md * md * 2.2);
        col = col + mix(pal.moon, vec3<f32>(0.92, 0.98, 0.90), 0.55) * (mdisc * 1.05 + mhalo * 0.38) * (1.0 - 0.82 * bars) * mask;
        // hanging vine garlands + leaf clusters silhouettes
        let v1y = 1.56 + 0.13 * sin(x * 3.1 + 0.9) + 0.04 * sin(x * 8.5 + t * 0.25);
        let v1 = exp(-pow((y - v1y) / 0.055, 2.0)) * (0.55 + 0.45 * sin(x * 13.0));
        let v2y = 1.30 + 0.16 * sin(x * 2.2 - 1.0 + 0.2 * sin(t * 0.3));
        let v2 = exp(-pow((y - v2y) / 0.050, 2.0)) * smoothstep(0.2, 0.8, sin(x * 11.0 + 2.0)) * smoothstep(1.0, 1.9, gdx);
        let leafM = clamp(max(v1, v2), 0.0, 1.0);
        col = mix(col, vec3<f32>(0.006, 0.022, 0.013) + pal.moon * 0.03, leafM * 0.82);
        col = col + backLancet(x, y, -3.35, 0.40, 0.34, 1.30, 1.78, pal.moon, 0.55, vec2<f32>(0.0), 0.0, 0.0);
        col = col + backLancet(x, y, 3.35, 0.40, 0.34, 1.30, 1.78, pal.moon, 0.55, vec2<f32>(0.0), 0.0, 0.0);
        col = col + backGlow(x, y, -1.05, 1.42, 0.036, vec3<f32>(1.0, 0.62, 0.26), 0.85 + 0.1 * sin(t * 1.7));
        col = col + backGlow(x, y, 1.18, 1.22, 0.032, vec3<f32>(1.0, 0.62, 0.26), 0.80 + 0.1 * sin(t * 2.1 + 1.0));
        col = col + backGlow(x, y, -2.6, 1.62, 0.030, vec3<f32>(1.0, 0.58, 0.24), 0.75);
        col = col + backGlow(x, y, 2.75, 1.50, 0.030, vec3<f32>(1.0, 0.58, 0.24), 0.75);
    } else if (ch == 2) {
        // The Library: floor-to-ceiling bookcases, rolling ladder, amber reading lamp
        let fullN = vnoise2(vec2<f32>(x * 1.4 + 2.0, y * 8.0));
        let wallBooks = smoothstep(0.14, 0.22, y) * (1.0 - smoothstep(1.86, 1.94, y));
        let gap = (1.0 - smoothstep(0.50, 0.60, gdx)) * smoothstep(0.55, 0.68, y);
        let shelfY = (y - 0.18) / 0.31;
        let row = floor(shelfY);
        let fy = fract(shelfY);
        let board = 1.0 - smoothstep(0.06, 0.13, fy);
        let bx = (x + 7.0) * 5.0 + row * 2.3;
        let bi = floor(bx);
        let fx = fract(bx);
        let h1 = hash1(bi * 7.3 + row * 3.1 + 1.0);
        let h2 = hash1(bi * 3.7 - row * 5.9 + 2.0);
        let gapB = smoothstep(0.0, 0.12, fx) * (1.0 - smoothstep(0.86, 1.0, fx));
        let bH = 0.52 + 0.36 * h2;
        let book = step(0.12, h1) * gapB * smoothstep(0.10, 0.18, fy) * (1.0 - smoothstep(0.10 + bH, 0.18 + bH, fy)) * (1.0 - board);
        var bcol = mix(vec3<f32>(0.020, 0.009, 0.006), vec3<f32>(0.032, 0.010, 0.012), h1);
        if (h2 > 0.72) { bcol = vec3<f32>(0.007, 0.018, 0.013); }
        if (h2 > 0.86) { bcol = vec3<f32>(0.009, 0.011, 0.030); }
        if (h2 < 0.17) { bcol = vec3<f32>(0.026, 0.018, 0.008); }
        let gilt = smoothstep(0.30, 0.36, fy) * (1.0 - smoothstep(0.40, 0.46, fy));
        let bkCol = bcol * (0.55 + 0.6 * fx + 0.2 * h1) + vec3<f32>(0.20, 0.13, 0.045) * gilt * 0.42 * h2;
        let frameW = 1.0 - smoothstep(0.03, 0.07, abs(fract(x * 0.72 + 0.25) - 0.5) * 1.9);
        let bcol2 = mix(bkCol * book + vec3<f32>(0.020, 0.009, 0.006) * (1.0 - book), vec3<f32>(0.012, 0.0065, 0.004) * (0.7 + 0.4 * fullN), frameW * 0.85);
        let bookMask = wallBooks * (1.0 - gap) * 0.94;
        col = mix(col, bcol2 + pal.moon * 0.012 * (0.5 + 0.5 * fx), bookMask);
        // central amber-lit arched window
        col = col + backLancet(x, y, 0.0, 0.50, 0.34, 1.06, 1.55, mix(pal.moon, vec3<f32>(1.0, 0.66, 0.28), 0.45), 1.15, vec2<f32>(-0.10, 1.28), 0.16, 0.8);
        // rolling ladder leaning across the right bookcase
        let la = vec2<f32>(1.02, 0.28);
        let lb = vec2<f32>(0.52, 1.74);
        let ladderRail = min(
            seg2(vec2<f32>(x, y), la + vec2<f32>(-0.13, 0.02), lb + vec2<f32>(-0.13, 0.0)),
            seg2(vec2<f32>(x, y), la + vec2<f32>(0.13, -0.02), lb + vec2<f32>(0.13, 0.0)));
        let ladderM = 1.0 - smoothstep(0.020, 0.045, ladderRail);
        col = mix(col, vec3<f32>(0.010, 0.006, 0.003), clamp(ladderM, 0.0, 1.0) * 0.88);
        let lampD = length(vec2<f32>(x + 1.38, y - 1.34));
        col = col + backGlow(x, y, -1.38, 1.34, 0.10, vec3<f32>(1.0, 0.64, 0.26), 1.0 + 0.06 * sin(t * 1.3));
        col = col + vec3<f32>(1.0, 0.58, 0.22) * 0.07 * exp(-lampD * lampD * 1.6) * (0.9 + 0.1 * sin(t * 1.1));
    } else if (ch == 3) {
        // The Ballroom: grand chandelier, tall gilded arches / mirrors, rose moon
        col = col + backLancet(x, y, -2.72, 0.52, 0.30, 1.22, 1.84, pal.moon, 0.72, vec2<f32>(-0.12, 1.52), 0.17, 0.7);
        col = col + backLancet(x, y, 2.72, 0.52, 0.30, 1.22, 1.84, pal.moon, 0.72, vec2<f32>(0.12, 1.52), 0.17, 0.7);
        let mq = vec2<f32>(gdx - 1.68, y - 1.10);
        let mrect = (1.0 - smoothstep(0.36, 0.40, abs(mq.x))) * smoothstep(0.34, 0.40, y) * (1.0 - smoothstep(1.24, 1.28, y));
        let mtop = (1.0 - smoothstep(0.36, 0.40, length(vec2<f32>(mq.x, max(y - 1.28, 0.0))))) * smoothstep(1.24, 1.30, y);
        let mirM = max(mrect, mtop);
        let mirIn = max(
            (1.0 - smoothstep(0.30, 0.34, abs(mq.x))) * smoothstep(0.40, 0.46, y) * (1.0 - smoothstep(1.12, 1.16, y)),
            (1.0 - smoothstep(0.30, 0.34, length(vec2<f32>(mq.x, max(y - 1.22, 0.0))))) * smoothstep(1.12, 1.18, y));
        let frameM = clamp(mirM - mirIn, 0.0, 1.0);
        col = mix(col, mix(vec3<f32>(0.020, 0.022, 0.034), pal.moon * 0.05, 0.4) * (0.6 + 0.4 * sin(y * 4.0 + x)), mirIn * 0.88);
        col = col + vec3<f32>(0.42, 0.27, 0.10) * frameM * (0.55 + 0.45 * pow(0.5 + 0.5 * sin(y * 3.0 + x * 2.0), 2.0));
        // grand chandelier: stem, three sweeping tiers of arms, crystal strands
        let stem = (1.0 - smoothstep(0.016, 0.048, gdx)) * smoothstep(1.50, 1.58, y);
        let arm1 = 1.0 - smoothstep(0.014, 0.040, abs(y - (1.62 - 0.30 * (x / 0.58) * (x / 0.58))));
        let a1m = arm1 * step(gdx, 0.60);
        let arm2 = 1.0 - smoothstep(0.012, 0.036, abs(y - (1.52 - 0.24 * (x / 0.38) * (x / 0.38))));
        let a2m = arm2 * step(gdx, 0.40);
        let ccell = floor(x * 9.0 + 0.5);
        let crystal = (1.0 - smoothstep(0.012, 0.036, abs(fract(x * 9.0 + 0.5) - 0.5) * 0.22 + abs(y - (1.42 - 0.38 * (x / 0.6) * (x / 0.6))) * 0.45))
            * step(gdx, 0.66) * step(0.4, fract(sin(ccell * 7.3) * 43.7));
        col = mix(col, col * 0.20 + vec3<f32>(0.012, 0.010, 0.006), clamp(max(max(stem, a1m), a2m), 0.0, 1.0) * 0.88);
        col = col + vec3<f32>(0.75, 0.82, 0.95) * crystal * 0.35 * (0.6 + 0.4 * sin(t * 1.4 + x * 5.0));
        col = col + backGlow(x, y, -0.58, 1.34, 0.028, vec3<f32>(1.0, 0.58, 0.24), 0.9 + 0.08 * sin(t * 2.0));
        col = col + backGlow(x, y, -0.30, 1.46, 0.026, vec3<f32>(1.0, 0.58, 0.24), 0.85 + 0.08 * sin(t * 1.8 + 1.0));
        col = col + backGlow(x, y, 0.00, 1.48, 0.028, vec3<f32>(1.0, 0.60, 0.26), 0.95 + 0.08 * sin(t * 2.2 + 2.0));
        col = col + backGlow(x, y, 0.30, 1.46, 0.026, vec3<f32>(1.0, 0.58, 0.24), 0.85 + 0.08 * sin(t * 1.9 + 3.0));
        col = col + backGlow(x, y, 0.58, 1.34, 0.028, vec3<f32>(1.0, 0.58, 0.24), 0.9 + 0.08 * sin(t * 2.1 + 4.0));
        col = col + backGlow(x, y, -0.38, 1.26, 0.022, vec3<f32>(1.0, 0.56, 0.24), 0.8);
        col = col + backGlow(x, y, 0.38, 1.26, 0.022, vec3<f32>(1.0, 0.56, 0.24), 0.8);
    } else if (ch == 4) {
        // The Chapel: great rose window with cross mullions, flanking lancets
        let rc = vec2<f32>(x, y - 1.34);
        let rr2 = length(rc);
        let rmask = 1.0 - smoothstep(0.58, 0.62, rr2);
        let ring1 = 1.0 - smoothstep(0.020, 0.050, abs(rr2 - 0.56));
        let ring2 = 1.0 - smoothstep(0.018, 0.048, abs(rr2 - 0.30));
        let angR = atan2(rc.y, rc.x);
        let spokes = (1.0 - smoothstep(0.05, 0.13, abs(sin(angR * 6.0)) * rr2)) * step(0.30, rr2);
        let crossM = max(1.0 - smoothstep(0.025, 0.060, abs(rc.x)), 1.0 - smoothstep(0.022, 0.055, abs(rc.y)));
        let barsR = clamp(max(max(ring1, ring2 * 0.9), max(spokes, crossM)), 0.0, 1.0);
        let paneR = vnoise2(vec2<f32>(x * 5.0 + 1.0, y * 5.0));
        let glassR = pal.moon * (0.34 + 0.55 * smoothstep(0.75, 2.0, y)) * (0.72 + 0.36 * paneR);
        col = col + glassR * (1.0 - 0.92 * barsR) * rmask;
        let haloR = exp(-rr2 * rr2 * 1.4);
        col = col + mix(pal.moon, vec3<f32>(0.75, 0.88, 1.0), 0.45) * haloR * 0.16 * (1.0 - 0.6 * rmask * barsR);
        col = col + backLancet(x, y, -1.95, 0.38, 0.34, 1.28, 1.84, pal.moon, 0.58, vec2<f32>(0.0), 0.0, 0.0);
        col = col + backLancet(x, y, 1.95, 0.38, 0.34, 1.28, 1.84, pal.moon, 0.58, vec2<f32>(0.0), 0.0, 0.0);
        col = col + backLancet(x, y, -3.20, 0.30, 0.36, 1.26, 1.72, pal.moon, 0.38, vec2<f32>(0.0), 0.0, 0.0);
        col = col + backLancet(x, y, 3.20, 0.30, 0.36, 1.26, 1.72, pal.moon, 0.38, vec2<f32>(0.0), 0.0, 0.0);
        col = col + backGlow(x, y, -1.05, 1.02, 0.030, vec3<f32>(1.0, 0.62, 0.28), 0.85);
        col = col + backGlow(x, y, 1.05, 1.02, 0.030, vec3<f32>(1.0, 0.62, 0.28), 0.85);
    } else if (ch == 5) {
        // The Nursery: twin round-arched windows, crescent moon, hanging mobile
        col = col + backRoundWin(x, y, -0.80, 0.50, 0.44, 1.08, pal.moon, 0.95);
        col = col + backRoundWin(x, y, 0.80, 0.50, 0.44, 1.08, pal.moon, 0.95);
        let cm = vec2<f32>(x - 0.94, y - 1.34);
        let cd1 = length(cm) - 0.16;
        let cd2 = length(cm - vec2<f32>(0.07, 0.04)) - 0.135;
        let cres = (1.0 - smoothstep(-0.02, 0.02, cd1)) * smoothstep(-0.02, 0.02, cd2);
        col = col + mix(pal.moon, vec3<f32>(0.94, 0.99, 0.94), 0.65) * cres * 0.9;
        let sx = x * 3.4;
        let cellx = floor(sx + 0.5);
        let dxm = fract(sx + 0.5) - 0.5;
        let mx = dxm / 3.4;
        let strM = (1.0 - smoothstep(0.008, 0.024, abs(mx))) * smoothstep(1.0, 1.8, y);
        col = mix(col, col * 0.4 + vec3<f32>(0.012, 0.014, 0.014), strM * 0.7);
        let shapeY = 1.44 + 0.10 * sin(cellx * 2.1) + 0.04 * sin(t * 0.7 + cellx);
        let sD = length(vec2<f32>(mx * 1.5, y - shapeY));
        let starM = max(1.0 - smoothstep(0.04, 0.08, sD), 1.0 - smoothstep(0.05, 0.09, abs(mx) * 1.3 + abs(y - shapeY) * 1.3));
        col = col + mix(pal.moon, vec3<f32>(1.0, 0.92, 0.78), 0.55) * starM * 0.5 * step(0.5, fract(sin(cellx * 3.3) * 43.0));
        let wp = vec2<f32>(x * 3.2, y * 3.2);
        let wc = floor(wp);
        let wf = fract(wp) - 0.5;
        let wh = hash2(wc);
        let wstar = (1.0 - smoothstep(0.03, 0.10, length(wf))) * smoothstep(0.82, 0.96, wh);
        col = col + pal.moon * wstar * 0.28 * smoothstep(0.6, 1.6, y);
    } else if (ch == 6) {
        // The Observatory: armillary rings, telescope silhouette, starfield
        let sp = vec2<f32>(x * 6.5, y * 6.5);
        let sc = floor(sp);
        let sf = fract(sp) - 0.5;
        let sh = hash2(sc + vec2<f32>(2.0, 5.0));
        let star = (1.0 - smoothstep(0.035, 0.12, length(sf))) * smoothstep(0.78, 0.95, sh) * (0.55 + 0.45 * sin(t * 1.6 + sh * 40.0));
        col = col + mix(vec3<f32>(0.85, 0.90, 1.0), pal.moon, 0.35) * star * 0.55;
        let oy = y - 1.32;
        let r1 = length(vec2<f32>(x, oy * 1.25)) - 0.68;
        let r1m = 1.0 - smoothstep(0.020, 0.050, abs(r1));
        let a2 = 0.58;
        let tx = cos(a2) * x - sin(a2) * oy;
        let ty = sin(a2) * x + cos(a2) * oy;
        let r2 = length(vec2<f32>(tx, ty * 2.15)) - 0.64;
        let r2m = 1.0 - smoothstep(0.018, 0.044, abs(r2));
        let a3 = -0.92;
        let ux = cos(a3) * x - sin(a3) * oy;
        let uy = sin(a3) * x + cos(a3) * oy;
        let r3 = length(vec2<f32>(ux, uy * 1.65)) - 0.60;
        let r3m = 1.0 - smoothstep(0.015, 0.038, abs(r3));
        let ringsM = clamp(max(r1m, max(r2m * 0.82, r3m * 0.70)), 0.0, 1.0) * step(gdx, 0.76);
        let orrC = length(vec2<f32>(x, oy));
        let coreS = 1.0 - smoothstep(0.075, 0.105, orrC);
        let coreH = exp(-orrC * orrC * 14.0);
        col = col + vec3<f32>(0.55, 0.42, 0.20) * ringsM * (0.65 + 0.35 * pow(max(0.5 + 0.5 * sin(x * 12.0 + y * 5.0), 0.0), 1.5));
        col = col + mix(pal.moon, vec3<f32>(1.0, 0.80, 0.44), 0.35) * (coreS * 0.85 + coreH * 0.32) * (0.85 + 0.15 * sin(t * 1.5));
        let telD = seg2(vec2<f32>(x, y), vec2<f32>(-1.12, 0.98), vec2<f32>(0.78, 1.70));
        let telM = 1.0 - smoothstep(0.045, 0.085, telD);
        col = mix(col, col * 0.25 + vec3<f32>(0.018, 0.020, 0.028) + pal.moon * 0.04 * smoothstep(1.10, 0.50, y), telM * 0.92);
        col = col + pal.moon * 0.10 * exp(-pow((y - 1.58) / 0.05, 2.0)) * smoothstep(0.15, 0.35, x) * (1.0 - smoothstep(0.60, 0.85, x));
        let pierM = (1.0 - smoothstep(0.05, 0.10, gdx)) * smoothstep(0.18, 0.28, y) * (1.0 - smoothstep(0.84, 0.94, y));
        col = mix(col, col * 0.45 + vec3<f32>(0.014, 0.013, 0.016), pierM * 0.75);
        col = col + backGlow(x, y, -1.10, 0.92, 0.048, vec3<f32>(1.0, 0.62, 0.28), 0.85 + 0.08 * sin(t * 1.9));
        col = col + backGlow(x, y, 1.55, 1.28, 0.036, vec3<f32>(1.0, 0.62, 0.28), 0.80 + 0.08 * sin(t * 1.5 + 1.0));
    } else if (ch == 7) {
        // The Parlor: oval gilt mirror over mantel, candelabra, swagged drapes
        let mq = vec2<f32>(x, y - 1.18);
        let mr = length(vec2<f32>(mq.x / 0.56, mq.y / 0.72));
        let mFrame = (1.0 - smoothstep(1.00, 1.04, mr)) * smoothstep(0.90, 0.96, mr);
        let mGlass = 1.0 - smoothstep(0.86, 0.90, mr);
        col = mix(col, mix(vec3<f32>(0.018, 0.017, 0.024), vec3<f32>(0.050, 0.030, 0.022), 0.45 + 0.25 * sin(mq.y * 6.0 + mq.x * 3.0)) * (0.65 + 0.35 * smoothstep(-0.7, 0.7, mq.y / 0.71)), mGlass * 0.90);
        col = col + vec3<f32>(0.48, 0.32, 0.12) * mFrame * (0.55 + 0.45 * pow(0.5 + 0.5 * sin(mq.y * 10.0 + mq.x * 8.0), 2.0));
        let shelfM = (1.0 - smoothstep(0.035, 0.065, abs(y - 0.86))) * (1.0 - smoothstep(1.35, 1.50, gdx));
        col = mix(col, vec3<f32>(0.022, 0.011, 0.006) + pal.moon * 0.03 * smoothstep(0.80, 0.86, y), shelfM * 0.92);
        col = mix(col, col * 0.30 + vec3<f32>(0.016, 0.010, 0.005), (1.0 - smoothstep(0.018, 0.045, abs(gdx - 0.88))) * smoothstep(0.86, 1.00, y) * (1.0 - smoothstep(1.10, 1.16, y)) * 0.85);
        col = col + backGlow(x, y, -0.88, 1.18, 0.034, vec3<f32>(1.0, 0.58, 0.24), 0.9 + 0.08 * sin(t * 2.0));
        col = col + backGlow(x, y, 0.88, 1.18, 0.034, vec3<f32>(1.0, 0.58, 0.24), 0.9 + 0.08 * sin(t * 1.8 + 1.0));
        col = col + backGlow(x, y, -0.72, 1.06, 0.026, vec3<f32>(1.0, 0.56, 0.24), 0.8);
        col = col + backGlow(x, y, 0.72, 1.06, 0.026, vec3<f32>(1.0, 0.56, 0.24), 0.8);
        col = col + vec3<f32>(1.0, 0.40, 0.12) * 0.10 * exp(-pow((y - 0.50) / 0.22, 2.0)) * exp(-pow(x / 0.75, 2.0));
        col = col + backLancet(x, y, -3.25, 0.36, 0.38, 1.24, 1.68, pal.moon, 0.45, vec2<f32>(0.0), 0.0, 0.0);
        col = col + backLancet(x, y, 3.25, 0.36, 0.38, 1.24, 1.68, pal.moon, 0.45, vec2<f32>(0.0), 0.0, 0.0);
    } else if (ch == 8) {
        // The Cellar: brick barrel-vault arches, hanging lantern, barrels, ember hearth
        let brickN = vnoise2(vec2<f32>(x * 8.0, y * 26.0 + 0.5 * sin(x * 3.0)));
        let brickLine = 0.5 + 0.5 * sin(y * 40.0 + floor(x * 4.0) * 2.2);
        let vr = length(vec2<f32>(x, y - 0.25));
        let arch1 = 1.0 - smoothstep(0.035, 0.085, abs(vr - 1.45));
        let arch2 = 1.0 - smoothstep(0.030, 0.075, abs(vr - 1.92));
        let arch3 = 1.0 - smoothstep(0.028, 0.070, abs(vr - 2.42));
        col = col * (0.80 + 0.35 * brickN * brickLine);
        col = col + vec3<f32>(0.045, 0.026, 0.014) * (0.6 + 0.4 * brickN) * smoothstep(0.4, 0.9, 1.0 - smoothstep(0.0, 2.2, vr) * 0.35);
        col = col + (vec3<f32>(0.050, 0.032, 0.018) + pal.moon * 0.05) * clamp(arch3 * 0.8 + arch2 * 0.7 + arch1 * 0.6, 0.0, 1.0) * (0.55 + 0.45 * brickN);
        let barrelD = length(vec2<f32>((gdx - 2.36) * 0.9, (y - 0.62) * 0.72));
        let barrel = 1.0 - smoothstep(0.28, 0.34, barrelD);
        col = mix(col, vec3<f32>(0.020, 0.011, 0.006) * (0.6 + 0.5 * brickN), barrel * 0.8);
        let chainM = (1.0 - smoothstep(0.008, 0.024, abs(x + 0.78))) * smoothstep(1.62, 1.72, y);
        col = mix(col, vec3<f32>(0.006, 0.005, 0.004), chainM * 0.8);
        let lbox = max(abs(x + 0.78), abs(y - 1.58) * 0.75);
        col = mix(col, col * 0.4 + vec3<f32>(0.016, 0.010, 0.005), (1.0 - smoothstep(0.10, 0.16, lbox)) * 0.75);
        col = col + backGlow(x, y, -0.78, 1.58, 0.075, vec3<f32>(1.0, 0.56, 0.22), 0.95 + 0.08 * sin(t * 2.2));
        col = col + backGlow(x, y, 0.95, 1.42, 0.045, vec3<f32>(1.0, 0.52, 0.20), 0.8 + 0.08 * sin(t * 1.7 + 1.2));
        col = col + vec3<f32>(1.0, 0.38, 0.10) * 0.16 * exp(-pow((x - 1.55) / 0.45, 2.0)) * exp(-pow((y - 0.42) / 0.26, 2.0)) * (0.85 + 0.15 * sin(t * 3.1));
    } else if (ch == 9) {
        // The Gallery: walls of gilt-framed portraits, central spotlit canvas
        let cellW = 0.74;
        let cX = (x + 5.55) / cellW;
        let ci = floor(cX);
        let u = fract(cX) - 0.5;
        let cY = (y - 0.82) / 0.60;
        let ri = floor(cY);
        let v = fract(cY) - 0.5;
        let hh1 = hash1(ci * 5.3 + ri * 11.7 + 1.0);
        let hh2 = hash1(ci * 9.1 - ri * 4.3 + 2.0);
        let present = step(0.06, hh1) * step(0.0, ri) * step(ri, 1.0) * step(abs(x), 4.35);
        let bw = 0.31 + 0.09 * hh2;
        let bh = 0.30 + 0.08 * hh1;
        let inF = step(abs(u), bw) * step(abs(v), bh) * present;
        let mEdge = max(abs(u) / bw, abs(v) / bh);
        let border = inF * (1.0 - smoothstep(0.80, 0.90, mEdge));
        let pic = inF * smoothstep(0.80, 0.90, mEdge);
        let fig = smoothstep(0.12, 0.04, length(vec2<f32>(u * 1.7, (v + 0.10 + 0.05 * hh2) * 1.5)));
        let figBody = smoothstep(0.30, 0.10, length(vec2<f32>(u * 0.9, (v - 0.24) * 1.1)));
        let sfig = max(fig * 0.75, figBody * 0.65);
        let picCol = mix(
            mix(vec3<f32>(0.012, 0.013, 0.018), vec3<f32>(0.036, 0.036, 0.042), 0.45 + 0.35 * sin(u * 9.0 + hh2 * 6.0) * sin(v * 7.0 + hh1 * 5.0)),
            vec3<f32>(0.075, 0.072, 0.066), sfig * 0.62);
        col = mix(col, picCol, pic * 0.92);
        col = col + vec3<f32>(0.46, 0.38, 0.18) * border * (0.55 + 0.45 * pow(0.5 + 0.5 * sin(u * 13.0 + v * 9.0), 2.0));
        let cmB = max(abs(x) / 0.62, abs(y - 1.26) / 0.46);
        let cFrame = (1.0 - smoothstep(1.00, 1.04, cmB)) * smoothstep(0.88, 0.94, cmB);
        let cIn = 1.0 - smoothstep(0.86, 0.90, cmB);
        let cFig = max(smoothstep(0.13, 0.045, length(vec2<f32>(x * 1.7, (y - 1.34) * 1.5))), smoothstep(0.32, 0.12, length(vec2<f32>(x * 0.9, (y - 1.06) * 1.2))));
        col = mix(col, mix(vec3<f32>(0.014, 0.015, 0.021), vec3<f32>(0.050, 0.052, 0.060), 0.4 + 0.3 * sin(x * 7.0 + y * 5.0) + 0.2 * cFig), cIn * 0.94);
        col = col + vec3<f32>(0.55, 0.46, 0.22) * cFrame * (0.55 + 0.45 * pow(0.5 + 0.5 * sin(x * 18.0 + y * 12.0), 2.0));
        col = col + mix(pal.moon, vec3<f32>(0.80, 0.88, 1.0), 0.4) * 0.07 * smoothstep(0.15, 0.65, (1.75 - y) * 0.9 - gdx * 0.55) * smoothstep(0.4, 1.0, y);
        col = col + backGlow(x, y, -1.72, 1.54, 0.032, vec3<f32>(1.0, 0.64, 0.30), 0.85);
        col = col + backGlow(x, y, 1.72, 1.54, 0.032, vec3<f32>(1.0, 0.64, 0.30), 0.85);
        col = col + backGlow(x, y, -3.40, 1.50, 0.028, vec3<f32>(1.0, 0.62, 0.28), 0.75);
        col = col + backGlow(x, y, 3.40, 1.50, 0.028, vec3<f32>(1.0, 0.62, 0.28), 0.75);
    } else if (ch == 10) {
        // The Bell Tower: belfry lancet opening, great bronze bell, louvers, rope
        let open = gothicWin(x, y, 0.0, 1.02, 0.56, 1.34, 1.88);
        let louver = 0.5 + 0.5 * sin(y * 46.0);
        let openCol = pal.moon * (0.24 + 0.22 * smoothstep(0.56, 1.88, y)) * (0.55 + 0.45 * louver);
        col = col + openCol * open.x * (1.0 - 0.25 * smoothstep(0.84, 0.90, abs(x)));
        let jambL = exp(-pow((abs(x) - 1.06) / 0.09, 2.0)) * smoothstep(0.5, 0.7, y);
        col = col + vec3<f32>(0.030, 0.026, 0.022) * jambL * (0.6 + 0.4 * stoneN);
        let by = y - 1.26;
        let bRad = 0.30 + 0.24 * smoothstep(0.05, -0.32, by);
        let bellBody = max(abs(x) - bRad, abs(by) - 0.29);
        let bellLip = max(abs(x) - 0.55, abs(by + 0.27) - 0.055);
        let bellCrown = max(abs(x) - 0.10, abs(by - 0.36) - 0.08);
        let bellM = max(max(1.0 - smoothstep(-0.02, 0.03, bellBody), 1.0 - smoothstep(-0.02, 0.03, bellLip)), 1.0 - smoothstep(-0.02, 0.03, bellCrown));
        let clapper = 1.0 - smoothstep(0.055, 0.085, length(vec2<f32>(x - 0.03, by + 0.40)));
        let bellAll = clamp(max(bellM, clapper), 0.0, 1.0);
        let lgrad = clamp(0.5 - x / 1.1, 0.0, 1.0);
        let bcol = mix(vec3<f32>(0.018, 0.015, 0.012), vec3<f32>(0.15, 0.115, 0.060), 0.35 + 0.55 * lgrad * lgrad);
        let bhi = 0.55 + 0.45 * sin(by * 22.0 + x * 5.0);
        col = mix(col, bcol * bhi + vec3<f32>(0.10, 0.085, 0.050) * lgrad * smoothstep(0.25, 0.55, abs(x)) * 0.5, bellAll * 0.95);
        col = col + vec3<f32>(1.0, 0.62, 0.28) * 0.06 * exp(-pow((x + 0.75) / 0.30, 2.0)) * exp(-pow((y - 0.62) / 0.30, 2.0)) * (0.85 + 0.15 * sin(t * 2.4));
        let ropeX = 0.78 + 0.03 * sin(y * 2.6 + t * 0.45);
        let ropeM = (1.0 - smoothstep(0.012, 0.036, abs(x - ropeX))) * smoothstep(0.30, 0.42, y) * (1.0 - smoothstep(1.62, 1.74, y));
        col = mix(col, vec3<f32>(0.020, 0.014, 0.009), ropeM * 0.85);
        col = col + backGlow(x, y, -1.55, 1.30, 0.036, vec3<f32>(1.0, 0.58, 0.24), 0.85 + 0.08 * sin(t * 2.0));
        col = col + backGlow(x, y, 1.55, 1.30, 0.036, vec3<f32>(1.0, 0.58, 0.24), 0.85 + 0.08 * sin(t * 1.8 + 1.0));
    } else {
        // The Hollow Hour: eclipsed moon with corona, broken gothic arches, shards
        let ec = vec2<f32>(x, y - 1.34);
        let ed = length(ec);
        let disc = 1.0 - smoothstep(0.36, 0.395, ed);
        let ring = exp(-pow((ed - 0.385) / 0.045, 2.0));
        let ringT = exp(-pow((ed - 0.375) / 0.012, 2.0));
        let angE = atan2(ec.y, ec.x);
        let rays = pow(max(0.5 + 0.5 * sin(angE * 13.0 + t * 0.25 + ed * 6.0), 0.0), 3.0);
        let corona = exp(-max(ed - 0.38, 0.0) * 3.4) * (0.55 + 0.45 * rays) * smoothstep(0.30, 0.42, ed);
        col = col + mix(pal.moon, vec3<f32>(1.0, 0.82, 0.46), 0.45) * (ring * 0.85 + ringT * 1.0 + corona * 0.65);
        col = mix(col, vec3<f32>(0.003, 0.002, 0.006), disc * 0.96);
        let rx = gdx - (0.86 - 0.40 * smoothstep(1.30, 1.88, y));
        let rib = (1.0 - smoothstep(0.028, 0.065, abs(rx))) * smoothstep(0.42, 0.55, y) * (1.0 - smoothstep(1.80, 1.90, y));
        let ribBreak = smoothstep(0.35, 0.55, sin(y * 19.0 + 1.0));
        col = col + mix(pal.moon, vec3<f32>(1.0, 0.74, 0.38), 0.4) * rib * ribBreak * 0.38;
        col = col + backLancet(x, y, -3.55, 0.36, 0.40, 1.22, 1.72, mix(pal.moon, vec3<f32>(1.0, 0.72, 0.36), 0.35), 0.42, vec2<f32>(0.0), 0.0, 0.0);
        col = col + backLancet(x, y, 3.55, 0.36, 0.40, 1.22, 1.72, mix(pal.moon, vec3<f32>(1.0, 0.72, 0.36), 0.35), 0.42, vec2<f32>(0.0), 0.0, 0.0);
        let sh1 = 1.0 - smoothstep(0.03, 0.07, abs((x + 1.10) * 0.8 + (y - 1.62 - 0.03 * sin(t * 0.5)) * 1.1));
        let sh2 = 1.0 - smoothstep(0.025, 0.06, abs((x - 1.18) * 0.9 - (y - 1.40 + 0.03 * sin(t * 0.6 + 1.0)) * 1.0));
        let sh3 = 1.0 - smoothstep(0.025, 0.055, abs((x - 0.98) * 0.8 + (y - 1.68 - 0.025 * sin(t * 0.7)) * 1.1));
        col = col + mix(pal.moon, vec3<f32>(1.0, 0.80, 0.44), 0.5) * (sh1 + sh2 + sh3) * 0.45;
    }

    // ---- flanking side lancets for the rooms without a full-wall landmark
    if (ch == 1 || ch == 2 || ch == 6 || ch == 7 || ch == 8 || ch == 10 || ch == 11) {
        col = col + backLancet(x, y, -4.42, 0.42, 0.34, 1.26, 1.76, pal.moon, 0.40, vec2<f32>(0.0), 0.0, 0.0);
        col = col + backLancet(x, y, 4.42, 0.42, 0.34, 1.26, 1.76, pal.moon, 0.40, vec2<f32>(0.0), 0.0, 0.0);
    }

    // ---- heavy velvet drapes framing the central bay + outer panels
    if (ch == 0 || ch == 3 || ch == 4 || ch == 7 || ch == 9) {
        let d0 = backDrape(x, y, 0.70, 1.26, 0.0);
        col = mix(col, d0.rgb, d0.a * 0.95);
        let d1 = backDrape(x, y, 2.58, 3.06, 1.0);
        col = mix(col, d1.rgb, d1.a * 0.92);
    } else if (ch == 1 || ch == 5 || ch == 10) {
        let d0 = backDrape(x, y, 1.30, 1.85, 0.0);
        col = mix(col, d0.rgb, d0.a * 0.88);
    }

    // ---- small warm wall sconces / lanterns at varied depths (practical bokeh only)
    let tw1 = 0.86 + 0.14 * sin(t * 1.9 + 0.4);
    let tw2 = 0.84 + 0.16 * sin(t * 1.4 + 2.1);
    let tw3 = 0.85 + 0.15 * sin(t * 1.7 + 4.2);
    col = col + backGlow(x, y, -2.18, 0.98, 0.030, vec3<f32>(1.0, 0.56, 0.22), tw1 * 0.85);
    col = col + backGlow(x, y, 2.22, 1.02, 0.028, vec3<f32>(1.0, 0.56, 0.22), tw2 * 0.85);
    col = col + backGlow(x, y, -4.05, 1.14, 0.034, vec3<f32>(1.0, 0.54, 0.20), tw3 * 0.75);
    col = col + backGlow(x, y, 4.12, 1.10, 0.032, vec3<f32>(1.0, 0.54, 0.20), tw1 * 0.75);

    // ---- cool window haze bleeding onto the stone around the central bay
    col = col + pal.moon * 0.020 * exp(-(x * x * 0.42 + (y - 1.15) * (y - 1.15) * 0.55));

    return col;
}

// Final backdrop: single procedural chamber sample (the post DOF pass already
// softens the far room, so the old 7-tap blur here was redundant cost), plus
// mid-depth drifting fog, moonbeam shafts and depth haze.
fn backdrop(p: vec3<f32>) -> vec3<f32> {
    let t = timeNow();
    let pal = chapPal();
    let x = p.x;
    let y = p.y;
    var col = backdropRaw(x, y, t);
    // mid-depth drifting fog/smoke ribbons drifting across the room
    let fog1 = vnoise2(vec2<f32>(x * 0.62 + t * 0.045, y * 0.85 - t * 0.030)) * 0.62
        + vnoise2(vec2<f32>(x * 1.35 - t * 0.055 + 5.0, y * 1.65 + t * 0.035 + 2.0)) * 0.38;
    let fogBand = smoothstep(0.10, 0.55, y) * (1.0 - smoothstep(1.2, 1.95, y));
    col = col + (pal.haze * 0.36 + vec3<f32>(0.008, 0.011, 0.016)) * fog1 * fogBand * 0.30;
    // soft diagonal moonbeam shafts fanning from the central window
    let bx = x - 0.05;
    let by = y - 1.22;
    let bd = sqrt(bx * bx * 1.1 + by * by * 0.65 + 0.05);
    let ba = atan2(bx * 0.9, -by * 1.1);
    let beams = pow(max(0.5 + 0.5 * sin(ba * 9.0 + 0.6 + 0.4 * sin(x * 1.7 + t * 0.12)), 0.0), 2.6);
    let bmask = smoothstep(0.05, 0.40, 0.10 - by) * exp(-bd * 0.55) * (1.0 - smoothstep(2.2, 3.8, bd));
    col = col + mix(pal.moon, vec3<f32>(0.75, 0.88, 1.0), 0.30) * beams * bmask * (0.10 + 0.22 * fog1) * 0.9;
    // low warm candle bounce behind the table rim, cool haze high
    col = col + vec3<f32>(1.0, 0.44, 0.15) * 0.040 * exp(-pow((y - 0.42) * 2.0, 2.0)) * (0.55 + 0.45 * cos(x * 0.9 + 0.4));
    col = col + pal.haze * 0.008 * smoothstep(0.25, 1.7, y);
    // soft vignette toward the far wall edges keeps the table the stage
    col = col * (0.62 + 0.38 * smoothstep(5.6, 2.2, abs(x)));
    // gentle vertical falloff low behind the table
    col = col * (0.72 + 0.28 * smoothstep(-0.15, 0.45, y));
    return max(col, vec3<f32>(0.0));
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

// Exact ray-sphere test against every live spirit pearl, once per primary ray.
// Returns (distance, orb index) or (1e9, -1) when the ray misses all pearls.
fn orbRayHit(ro: vec3<f32>, rd: vec3<f32>) -> vec2<f32> {
    var bestT = 1e9;
    var bestI = -1.0;
    let n = orbCount();
    for (var i = 0; i < MAX_ORBS; i = i + 1) {
        if (i >= n) { break; }
        let o = F.orbs[i];
        let r = o.pos.w;
        if (r > 0.001) {
            let oc = ro - o.pos.xyz;
            let b = dot(oc, rd);
            let c = dot(oc, oc) - r * r;
            let disc = b * b - c;
            if (disc > 0.0) {
                let t = -b - sqrt(disc);
                if (t > 0.001 && t < bestT) {
                    bestT = t;
                    bestI = f32(i);
                }
            }
        }
    }
    return vec2<f32>(bestT, bestI);
}

// Thin horizontal gold resonance ring around the suggested pearl (replaces
// the per-step torus SDF test that came from the old mapScene orb loop).
fn resRingLight(ro: vec3<f32>, rd: vec3<f32>, lp: vec3<f32>, radius: f32, sceneDepth: f32) -> vec3<f32> {
    let dy = rd.y;
    if (abs(dy) < 0.0002) { return vec3<f32>(0.0); }
    let tPlane = (lp.y - ro.y) / dy;
    if (tPlane < 0.02 || tPlane > sceneDepth) { return vec3<f32>(0.0); }
    let plane = ro + rd * tPlane;
    let rq = length(plane.xz - lp.xz);
    let dR = abs(rq - radius);
    let band = 1.0 - smoothstep(0.0030, 0.0110, dR);
    let tube = exp(-dR * dR * 16000.0);
    let pulse = 0.6 + 0.4 * sin(timeNow() * 4.4);
    let gold = vec3<f32>(1.0, 0.80, 0.36) * (1.2 + 1.0 * pulse) + vec3<f32>(1.0, 0.96, 0.86) * 0.25;
    return gold * (band * 0.62 + tube * 0.45) * 0.80;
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
    if (mat == 3) { return ghostOrbEmission(p, n, rd); }
    if (mat == 5) { return shadeOrbCheap(p, n, rd, nearestOrb(p)); }
    if (mat == 6) { return emitterEmission(p, n, rd, nearestEmitterHead(p)); }
    if (mat == 7) { return haloEmission(p, n, rd, nearestEmitterRing(p)); }
    if (mat == 9) { return flameEmission(p, rd); }
    if (mat == 10) { return backdrop(p); }
    if (mat == 12) { return wickEmission(p); }
    if (mat == 13) { return resRingEmission(); }
    if (mat == 22) { return veilJewelEmission(p, n, rd); }
    return vec3<f32>(0.0);
}

// Living occult table: the serpentine gameplay channel pulses with spectral
// energy, its brass rails and rune ticks shimmer, and a pulse runs the length
// of the chain route. A dim outer border and rotating plinth runes keep the
// séance mood. Analytic and bounded (no march loops).
fn sigilEmission(p: vec3<f32>) -> vec3<f32> {
    let t = timeNow();
    let pal = chapPal();
    let rr = length(p.xz);
    let tier = qualityTier();
    let sig = mix(pal.sigil, vec3<f32>(1.0, 0.60, 0.20), 0.74);
    let gold = vec3<f32>(1.0, 0.66, 0.26);
    let cyan = mix(ghostColor(), vec3<f32>(0.75, 0.90, 1.0), 0.35);
    let beat = 0.72 + 0.28 * sin(t * 1.45);
    var em = vec3<f32>(0.0);

    // ---- A. serpentine track: glowing recessed channel + rune ticks
    let ti = trackInfo(p.xz);
    let td = ti.x;
    let along = ti.y;
    let topInk = smoothstep(0.105, 0.116, p.y);
    if (td < 0.12) {
        // inner channel energy: slow spectral flow running down the path
        let trough = 1.0 - smoothstep(0.016, 0.029, td);
        let flow = 0.50 + 0.50 * sin(along * 5.2 - t * 2.4);
        let flow2 = 0.5 + 0.5 * sin(along * 13.0 + t * 1.1);
        em = em + mix(sig, cyan, 0.42) * trough * (0.34 + 0.48 * flow) * (0.72 + 0.28 * flow2) * 0.42;
        // hairline of spectral fire tracing the spine of the channel
        let spineT = exp(-(td * td) / (0.010 * 0.010));
        em = em + mix(sig, cyan, 0.55) * spineT * (0.10 + 0.18 * flow + 0.06 * flow2) * 0.80;
        // broad satin rails catch a smooth spectral shimmer across the curve;
        // continuous smooth emission (no dot chain) reads clean at every DPI
        let rail1 = trackBand(td - 0.0420, 0.0082, 0.0068);
        let railWave = 0.70 + 0.30 * sin(along * 2.4 - t * 1.8);
        em = em + mix(gold, sig, 0.20) * (0.0) * topInk;
    }
    // ---- track end medallions: quiet origin seal + gently pulsing veil basin
    let dsE = length(p.xz - trackStart());
    if (dsE < 0.10) {
        let ew = 0.58 + 0.42 * sin(t * 2.4 + 0.4);
        let ringS = polyMask(dsE - 0.060, 0.0055) * 0.55 + (1.0 - smoothstep(0.014, 0.028, dsE)) * 0.75;
        em = em + mix(gold, cyan, 0.32) * ringS * ew * 0.52 * topInk;
    }
    // Hand-painted end basin glow retired; the 3D well's brass rings and wet
    // obsidian wall are shaded physically in getMat/shadePrimary mat 24.

    // ---- B. outer border ring: dim framing pulse (never competes with track)
    if (tier < 3 && rr > 2.72 && rr < 2.84 && p.y < 0.015) {
        let ang = atan2(p.z, p.x);
        let pb = 0.5 + 0.5 * sin(ang * 3.0 + t * 1.1);
        let lines = exp(-pow((rr - 2.752) / 0.007, 2.0)) + exp(-pow((rr - 2.790) / 0.006, 2.0));
        em = em + sig * lines * (0.16 + 0.22 * pb) * 0.18;
        let a8d = ang * (8.0 / TAU);
        let k8d = floor(a8d + 0.5);
        let u8d = (a8d - k8d) * (TAU / 8.0) * rr;
        let dr = rr - 2.770;
        let diamond = abs(u8d) / 0.030 + abs(dr) / 0.050;
        let dmask = 1.0 - smoothstep(0.82, 1.02, diamond);
        em = em + mix(gold, sig, 0.30) * dmask * (0.22 + 0.30 * (0.5 + 0.5 * sin(t * 1.6 + k8d * 1.2))) * 0.30;
    }

    // ---- E. drifting energy motes skimming the lacquer
    if (tier < 3 && rr > 0.50 && rr < 2.24) {
        let mg = p.xz * 11.0 + vec2<f32>(t * 0.10, -t * 0.08);
        let mc = floor(mg);
        let mf = fract(mg) - 0.5;
        let mh = hash2(mc + vec2<f32>(4.7, 1.3));
        let mote = (1.0 - smoothstep(0.03, 0.17, length(mf))) * smoothstep(0.80, 0.95, mh)
            * (0.50 + 0.50 * sin(t * 2.4 + mh * 40.0));
        em = em + mix(sig, vec3<f32>(0.9, 0.97, 1.0), 0.35) * mote * 0.62;
    }

    return em * (0.13 + 0.17 * beat);
}

fn shadeCheap(p: vec3<f32>, nIn: vec3<f32>, rd: vec3<f32>, mat: i32, shadows: bool) -> vec3<f32> {
    if (mat == 2) { return vec3<f32>(0.0); }
    if (mat == 3 || mat == 5 || mat == 6 || mat == 7 || mat == 9 || mat == 10 || mat == 12 || mat == 13 || mat == 22) {
        return emissiveColor(p, nIn, rd, mat);
    }
    let v = -rd;
    // PBR detail maps: normal perturbation + local roughness variation are
    // applied to every non-emissive opaque material.
    let pbr = pbrDetail(p, nIn, mat);
    let n = pbr.n;
    var mm = getMat(p, mat);
    mm.rough = clamp(mm.rough + pbr.roughDelta, 0.035, 0.97);
    let qTier = qualityTier();
    let f0 = mix(vec3<f32>(0.04), mm.alb, mm.metal);
    let ao = calcAO(p, nIn);
    // Direct ambient + physically projected diffuse IBL from the HDRI SH.
    var col = mm.alb * (ambientCol() + hdriAmbient(n)) * (0.35 + 0.65 * ao);
    // warm table bounce onto downward-facing undersides
    if (mat != 0) {
        col = col + mm.alb * (1.0 - mm.metal) * vec3<f32>(1.0, 0.42, 0.16) * max(-n.y, 0.0) * 0.10 * ao;
    }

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

    // Roughness-prefiltered HDRI environment reflection. Micro normal and
    // per-material roughness maps from the PBR atlas steer both lobes.
    let r0 = reflect(rd, n);
    let rN = normalizeSafe(r0 + vec3<f32>(vnoise(p.x * 23.0 + p.z * 11.0) - 0.5, 0.0, vnoise(p.z * 19.0 + p.y * 13.0) - 0.5) * (0.05 + 0.22 * mm.rough));
    let env = hdriSpecular(select(rN, r0, mm.metal < 0.5), mm.rough) * hdriTint() * 0.36;
    col = col + env * mix(vec3<f32>(0.04), mm.alb, mm.metal) * (1.0 - mm.rough * 0.5) * (0.35 + 0.65 * ao);

    // candle practicals
    for (var c = 0; c < 3; c = c + 1) {
        let lit = candleLit(c);
        if (lit > 0.02) {
            let cp = candlePos(c);
            let lp = vec3<f32>(cp.x, candleH(c) + 0.075, cp.z);
            let flick = flameFlick(c);
            let lc = vec3<f32>(1.0, 0.50, 0.17) * (2.55 * flick * lit);
            col = col + pointSpec(p, n, v, lp, lc, 1.6, f0, mm.rough) * 0.68;
            let dl = lp - p;
            let d2 = max(dot(dl, dl), 0.02);
            let l = dl / sqrt(d2);
            let atten = lc / (1.0 + d2 * 1.9);
            col = col + mm.alb * (1.0 - mm.metal) * max(dot(n, l), 0.0) * atten * 0.085;
            // warm caustic pool shimmering on the lacquered table around each candle
            if (mat == 0) {
                let hx = p.x - cp.x;
                let hz = p.z - cp.z;
                let h2 = hx * hx + hz * hz;
                col = col + vec3<f32>(1.0, 0.42, 0.11) * exp(-h2 * 8.4) * (0.115 * flick * lit);
            }
        }
    }

    // ghost glow as a practical light
    let mood = F.h1.z;
    let pop = F.h5.z;
    let hsC = heroScale();
    let gp = vec3<f32>(0.0, 0.62 * hsC, JAR_Z + 0.02 * hsC);
    let gc = ghostColor() * (0.68 + 0.62 * mood + 0.45 * pop + 0.40 * F.h1.w + 0.25 * F.h8.z) * 1.0;
    col = col + pointSpec(p, n, v, gp, gc, 1.4, f0, mm.rough) * 0.68;
    let dg = gp - p;
    let d2g = max(dot(dg, dg), 0.02);
    col = col + mm.alb * (1.0 - mm.metal) * max(dot(n, dg / sqrt(d2g)), 0.0) * gc * 0.10 / (1.0 + d2g * 1.8);

    // colored local lights from orbs (low tiers skip the per-orb practical
    // loop: table pixels are the largest screen area and this loop runs for
    // every orb on every one of them)
    if (qTier < 3) {
    let count = orbCount();
    for (var i = 0; i < MAX_ORBS; i = i + 1) {
        if (i >= count) { break; }
        let o = F.orbs[i];
        if (o.pos.w < 0.001) { continue; }
        if (mat == 0) {
            let hxz = length(p.xz - o.pos.xz);
            col = col * (1.0 - 0.52 * (1.0 - smoothstep(o.pos.w * 0.50, o.pos.w * 3.2, hxz)) * smoothstep(0.0, 0.14, o.pos.y));
        }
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
        if (okind >= 5 && okind <= 7) {
            let ct = okind - 5;
            oc = mix(oc, vec3<f32>(0.46, 0.07, 0.075), 0.42);
            if (ct == 0) { oc = oc * 0.38; }
            if (ct == 1) { oc = mix(oc, C_GOLD, 0.22) * 1.05; }
            if (ct == 2) { oc = mix(oc, C_GOLD, 0.34) * 1.60; }
        }
        if (o.info.w > 0.5) { oc = mix(oc, C_GOLD, 0.45); }
        if (orbIsRes(o.info.w)) { oc = vec3<f32>(1.0, 0.82, 0.45) * 1.6; }
        oc = oc * (0.9 + 1.1 * o.info.y);
        let atten = oc / (1.0 + d2s * 3.6);
        let ndl2 = max(dot(n, l), 0.0);
        col = col + mm.alb * (1.0 - mm.metal) * ndl2 * atten * 0.20;
        // cheap glossy sheen instead of full per-orb GGX (colored spill dominates)
        let hv = l + v;
        let ndh = max(dot(n, hv) * inverseSqrt(max(dot(hv, hv), 0.0001)), 0.0);
        let ndh2 = ndh * ndh;
        let ndh4 = ndh2 * ndh2;
        let ndh8 = ndh4 * ndh4;
        let ndh16 = ndh8 * ndh8;
        let sheen = select(ndh16 * ndh16 * ndh16, ndh16, mm.rough > 0.34);
        col = col + f0 * (atten * sheen * 0.36);
        // refracted pearl caustic pool glimmering on the table beneath each orb
        if (mat == 0) {
            let hd2 = dl.x * dl.x + dl.z * dl.z;
            if (hd2 < 0.18) {
                let pool = exp(-hd2 * 52.0) * (0.35 + 0.65 * o.info.y);
                col = col + oc * pool * 0.064 / (0.35 + max(o.pos.y, 0.12));
            }
        }
    }
    }

    // emitter colored practicals
    if (qTier < 3) {
    for (var j = 0; j < 5; j = j + 1) {
        if (!emitterActive(j)) { continue; }
        let ep = emitterPos(j);
        let lp = vec3<f32>(ep.x, 0.33, ep.z);
        let ch = emitterCharge(j);
        let pu = emitterPulse(j);
        let focus = emitterFocus(j);
        let lc = mix(vec3<f32>(1.0, 0.58, 0.24), hue(j), 0.14) * (0.42 + 0.30 * ch + 0.8 * pu + 0.3 * focus) * 0.55;
        let dl = lp - p;
        let d2 = max(dot(dl, dl), 0.02);
        let l = dl / sqrt(d2);
        let atten = lc / (1.0 + d2 * 3.6);
        col = col + mm.alb * (1.0 - mm.metal) * max(dot(n, l), 0.0) * atten * 0.24;
        col = col + ggx(n, v, l, f0, mm.rough) * atten * 0.10;
    }
    }

    // subsurface wax glow near the flame: warm candlelight bleeds through thin rims,
    // glows in the melted crater around the wick, and back-lights translucent drips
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
        let lit = clamp(candleLit(ci), 0.0, 1.0);
        let cp = candlePos(ci);
        let flickW = flameFlick(ci);
        let ang = atan2(p.z - cp.z, p.x - cp.x);
        let below = ch - p.y;
        let cf = f32(ci);
        let drip = waxDrip(ang, below, ci).x;
        let topness = smoothstep(ch - 0.30, ch, p.y);
        let ndvW = max(dot(n, -rd), 0.0);
        let thin = pow(1.0 - ndvW, 1.6);
        let sss = (0.18 + 0.82 * topness) * (0.55 + 0.45 * ao);
        let depthFade = exp(-max(below, 0.0) * 5.5);
        col = col + vec3<f32>(1.0, 0.40, 0.11) * (0.045 + 0.20 * sss + 0.16 * thin * topness + 0.28 * depthFade * drip + 0.10 * depthFade) * (0.55 + 0.45 * lit * flickW);
        col = col + mm.alb * vec3<f32>(1.0, 0.72, 0.40) * (sss * 0.17 + 0.08 * depthFade) * (0.5 + 0.5 * lit);
        // hot wax pool ring glowing in the melted crater around the wick
        let poolR = length(p.xz - vec2<f32>(cp.x, cp.z));
        let topM = smoothstep(ch - 0.012, ch + 0.004, p.y);
        let ring = exp(-pow((poolR - 0.021) / 0.017, 2.0)) * topM;
        col = col + vec3<f32>(1.0, 0.52, 0.17) * ring * (0.20 + 0.70 * lit * (0.6 + 0.4 * flickW));
        // tiny wick-base hot cusp
        let cusp = exp(-poolR * poolR * 2600.0) * smoothstep(ch - 0.02, ch + 0.01, p.y);
        col = col + vec3<f32>(1.0, 0.78, 0.42) * cusp * (0.30 + 0.85 * lit * flickW);
    }

    // table contact shadows & AO under objects
    if (mat == 0) {
        var occ = 0.0;
        let jsc = heroScale();
        occ = max(occ, (1.0 - smoothstep(0.54, 0.98, length(p.xz - vec2<f32>(0.0, JAR_Z)) / jsc)) * 0.72);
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
        let rr = length(p.xz - vec2<f32>(0.0, JAR_Z)) / jsc;
        // recessed serpentine channel lip occlusion (replaces legacy rail rings)
        let tdOcc = trackInfo(p.xz).x;
        occ = max(occ, (1.0 - smoothstep(0.062, 0.112, tdOcc)) * 0.46);
        // prop contacts (oriented soft pool under the grimoire + round contacts)
        let gdx = p.x + 1.35;
        let gdz = p.z + 1.85;
        let gax = 0.939 * gdx - 0.343 * gdz;
        let gaz = 0.343 * gdx + 0.939 * gdz;
        let gbox = length(max(vec2<f32>(abs(gax) - 0.22, abs(gaz) - 0.15), vec2<f32>(0.0)));
        occ = max(occ, (1.0 - smoothstep(0.02, 0.20, gbox)) * 0.58);
        occ = max(occ, (1.0 - smoothstep(0.06, 0.24, length(p.xz - vec2<f32>(-2.10, -1.75)))) * 0.70);
        occ = max(occ, (1.0 - smoothstep(0.08, 0.26, length(p.xz - vec2<f32>(2.15, -1.55)))) * 0.70);
        occ = max(occ, (1.0 - smoothstep(0.04, 0.18, length(vec2<f32>((p.x - 2.42) * 0.9, p.z - 0.02)))) * 0.42);
        occ = max(occ, (1.0 - smoothstep(0.04, 0.15, length(p.xz - vec2<f32>(2.50, -0.70)))) * 0.42);
        occ = max(occ, (1.0 - smoothstep(0.08, 0.26, length(p.xz - vec2<f32>(-2.60, -0.58)))) * 0.62);
        occ = max(occ, (1.0 - smoothstep(0.075, 0.27, length(p.xz - vec2<f32>(2.50, 0.42)))) * 0.64);
        occ = max(occ, (1.0 - smoothstep(0.075, 0.26, length(vec2<f32>((p.x - 1.38) * 0.9, p.z + 1.84)))) * 0.44);
        // chain/held spirits cast soft contact shadows and jewel-tinted caustic pools
        // into the channel so each orb reads as seated on the serpentine track
        var orbOcc = 0.0;
        var orbPool = vec3<f32>(0.0);
        if (qTier < 3) {
        let nO = orbCount();
        for (var oi = 0; oi < MAX_ORBS; oi = oi + 1) {
            if (oi >= nO) { break; }
            let oo = F.orbs[oi];
            if (oo.pos.w < 0.001) { continue; }
            let odx = p.x - oo.pos.x;
            let odz = p.z - oo.pos.z;
            let od2 = odx * odx + odz * odz;
            let orad = oo.pos.w;
            orbOcc = max(orbOcc, (1.0 - smoothstep(orad * 0.72, orad * 1.85, sqrt(od2))) * 0.62);
            let ocore = exp(-od2 / (orad * orad * 1.05));
            let ohalo = exp(-od2 / (orad * orad * 3.8));
            let okz = i32(oo.info.z + 0.5) & 7;
            var ohc = hue(i32(oo.info.x + 0.5));
            if (okz == 3) { ohc = C_GOLD; }
            let oflash = clamp(oo.info.y, 0.0, 1.0);
            let opool = mix(ohc, vec3<f32>(1.0, 0.93, 0.82), 0.22);
            orbPool = orbPool + opool * (ocore * 0.12 + ohalo * 0.075) * (0.78 + 0.50 * oflash);
        }
        }
        // Orb pools/caustics belong on up-facing track and tabletop surfaces;
        // fading them on vertical channel walls keeps the lane clean and makes
        // the seated pearls read without a glowing skirt underneath.
        let orbUp = smoothstep(0.10, 0.68, n.y);
        occ = max(occ, orbOcc * (0.16 + 0.84 * orbUp));
        col = col * (1.0 - 0.72 * occ);
        // living occult sigils glowing on the lacquer + cold spirit light pooling below
        col = col + sigilEmission(p);
        col = col + orbPool * (0.08 + 0.92 * orbUp);
        let gpool = exp(-rr * rr * 1.55);
        let gsurge = 0.62 + 0.55 * mood + 0.45 * pop + 0.40 * F.h1.w + 0.25 * F.h8.z;
        col = col + ghostColor() * gpool * gsurge * 0.042;
        // broad warm candlelight wash spilling across the tabletop around each flame
        for (var c2 = 0; c2 < 3; c2 = c2 + 1) {
            let lit2 = candleLit(c2);
            if (lit2 > 0.02) {
                let cp2 = candlePos(c2);
                let qx = p.x - cp2.x;
                let qz = p.z - cp2.z;
                let d2c = qx * qx + qz * qz;
                col = col + vec3<f32>(1.0, 0.40, 0.12) * exp(-d2c * 2.9) * (0.012 * flameFlick(c2) * lit2);
            }
        }
    }
    return col;
}

fn shadeGlass(pW: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> vec3<f32> {
    let hsG = heroScale();
    let p = (pW - vec3<f32>(0.0, 0.0, JAR_Z)) / hsG;
    let t = timeNow();
    let v = -rd;
    let angP = atan2(p.z, p.x);
    // hand-blown antique ripple + mapped micro normal (cloche shares the
    // smoked-crystal mineral tile with the orb and plinth)
    let pbrG = pbrDetail(pW, n, 23);
    let nG = normalizeSafe(n + (pbrG.n - n) * 0.07);
    let wob1 = sin(p.y * 17.0 + angP * 3.0 + t * 0.25);
    let wob2 = cos(p.y * 21.0 - angP * 5.0 + p.x * 7.0 + 1.3);
    let nR = normalizeSafe(nG + vec3<f32>(wob1 * 0.0028 + wob2 * 0.0014, 0.0, wob2 * 0.0028 - wob1 * 0.0011));
    let ndv = max(dot(nR, v), 0.0);
    let ndvGeo = max(dot(n, v), 0.0);
    let graze = 1.0 - ndvGeo;
    let fres = 0.040 + 0.960 * pow(1.0 - ndv, 5.0);
    let skirt = 1.0 - smoothstep(0.150, 0.215, p.y);
    let lip = smoothstep(0.195, 0.140, p.y) * 0.85;
    let rrCl = normalizeSafe(reflect(rd, nR));
    let refl = glassEnv(rrCl);

    // faint dust film near the base only (not a frosted coat); skipped on low
    // tiers where fbm2 per glass pixel is not worth the 1-2% transmittance
    var film: f32 = 0.0;
    if (qualityTier() < 3) {
        let cyl = vec2<f32>(angP * 1.65, p.y * 3.4);
        let smearN = fbm2(cyl * 1.7 + vec2<f32>(3.1, 1.2));
        film = smoothstep(0.55, 0.96, smearN) * smoothstep(0.16, 0.40, p.y) * (1.0 - smoothstep(0.55, 0.95, p.y)) * 0.30;
    }
    let kdR = max(dot(nR, keyDir()), 0.0);

    // localized studio highlights on the glass flanks (soft curved spots/arcs on
    // the outer curvature — never a straight seam crossing the spirit)
    let phi = atan2(p.x, p.z);
    let py = p.y;
    // Thin curved reflection ribbons (narrow, surface-bound) rather than blobs.
    let spotKey = exp(-pow((phi + 0.74) / 0.045, 2.0) - pow((py - 1.045) / 0.020, 2.0));
    let spotKeyHalo = exp(-pow((phi + 0.74) / 0.11, 2.0) - pow((py - 1.045) / 0.042, 2.0)) * 0.10;
    let spotCool = exp(-pow((phi - 0.86) / 0.032, 2.0) - pow((py - 1.06) / 0.019, 2.0));
    let spotWarm = exp(-pow((phi - 0.98) / 0.028, 2.0) - pow((py - 0.36) / 0.018, 2.0));
    let arcPhiL = -1.22 - 0.20 * sin((py - 0.55) * 2.2);
    let arcEnvL = smoothstep(0.28, 0.44, py) * (1.0 - smoothstep(0.94, 1.10, py));
    let arcThin = exp(-pow((phi - arcPhiL) / 0.018, 2.0)) * arcEnvL;
    let arcCompanion = exp(-pow((phi - (arcPhiL + 0.115)) / 0.012, 2.0)) * smoothstep(0.42, 0.58, py) * (1.0 - smoothstep(0.86, 1.00, py));
    let arcPhiR = 1.16 + 0.16 * sin((py - 0.50) * 2.6);
    let arcWarm = exp(-pow((phi - arcPhiR) / 0.022, 2.0)) * smoothstep(0.22, 0.38, py) * (1.0 - smoothstep(0.72, 0.90, py));
    let arcCol = mix(vec3<f32>(0.88, 0.94, 1.0), ghostColor(), 0.30);

    // refraction into the cloche: slight distortion of table/rings behind + ghost
    var rdir = refract(rd, nR, 0.86);
    if (dot(rdir, rdir) < 0.001) { rdir = rd; }
    rdir = normalizeSafe(rdir);
    let trans = march(pW + rdir * (0.06 * hsG), rdir, false, 5.0 * hsG, qClocheSteps(), false, 0.82);
    let moodG = clamp(F.h1.z, 0.0, 1.0);
    let popG = clamp(F.h5.z, 0.0, 1.0);
    let flashG = clamp(F.h1.w, 0.0, 1.0);
    let wgG = clamp(F.h8.z, 0.0, 1.0);
    // dark near-black indigo interior backing/vignette so the spirit pops
    var inner = clocheRoom(rdir, t);
    // faint internal spectral mist around the apparition (kept subtle, no milky fill)
    let ghC = ghostLocal(vec3<f32>(0.0, 0.58, 0.0), ghostBob());
    let goc = ghC - p;
    let gtc = clamp(dot(goc, rdir), 0.0, 2.4);
    let gd = length(p + rdir * gtc - ghC);
    let gMist = exp(-gd * gd * 16.0);
    inner = inner + ghostColor() * gMist * (0.042 + 0.018 * moodG + 0.030 * popG + 0.040 * flashG);
    // tight spectral aura behind the cowl so the veiled silhouette reads inside glass
    let hcH = ghostLocal(vec3<f32>(0.0, 0.846, 0.0), ghostBob());
    let oh = hcH - p;
    let th = max(dot(oh, rdir), 0.0);
    let dh2 = max(dot(oh, oh) - th * th, 0.0);
    let gHalo = exp(-dh2 * 40.0) * (0.55 + 0.30 * moodG + 0.25 * popG + 0.36 * flashG);
    inner = inner + ghostColor() * gHalo * (0.115 + 0.035 * sin(t * 1.9));
    // six slow spirit motes orbit the apparition inside the cloche (occluded by the ghost)
    if (qualityTier() < 3) {
    for (var mt = 0; mt < 6; mt = mt + 1) {
        let fm = f32(mt + 1);
        let aM = t * (0.30 + 0.055 * fm) + fm * 1.71;
        let rM = 0.24 + 0.060 * sin(t * 0.42 + fm * 2.3);
        let yM = 0.58 + 0.34 * (0.5 + 0.5 * sin(t * 0.36 + fm * 1.37));
        let mW = vec3<f32>(cos(aM) * rM, yM + ghostBob() * 0.5, -0.018 + sin(aM) * rM * 0.78) * hsG + vec3<f32>(0.0, 0.0, JAR_Z);
        let om = mW - pW;
        let tm = max(dot(om, rdir), 0.0);
        let d2m = max(dot(om, om) - tm * tm, 0.0);
        let sigM = 0.0022 * hsG;
        let gmot = exp(-d2m / (sigM * sigM)) * (0.58 + 0.42 * sin(t * 2.5 + fm * 2.7));
        let cMot = mix(ghostColor(), vec3<f32>(1.0, 0.93, 0.80), 0.38);
        inner = inner + cMot * gmot * (0.72 + 0.24 * moodG + 0.16 * popG + 0.26 * flashG);
    }
    }
    let edgeT = clamp(pow(1.0 - ndvGeo, 2.2) * 1.8 + skirt * 0.45, 0.0, 1.0);
    if (trans.y >= 0.0) {
        let mi = i32(trans.y);
        let hp = pW + rdir * (0.06 * hsG + trans.x);
        if (mi == 3) {
            let hn = calcNormal(hp, false, false);
            let gcol = shadeCheap(hp, hn, rdir, mi, false);
            let ga = ghostOpacity(hp, hn, rdir);
            inner = mix(inner, gcol * 1.05, min(ga + 0.08, 0.93));
        } else if (mi == 9) {
            let hn = calcNormal(hp, false, false);
            inner = mix(inner, shadeCheap(hp, hn, rdir, mi, false), 0.80);
        } else if (mi == 0 || mi == 1 || mi == 5 || mi == 21) {
            // distorted table / track / orbs / plinth seen through the curved glass
            let hn = calcNormal(hp, false, false);
            let sc = shadeCheap(hp, hn, rdir, mi, false);
            inner = mix(inner, sc * 0.24 + inner * 0.76, 0.14 + 0.30 * edgeT);
        }
    }
    // clear center (near-zero tint), absorption only at thick grazing walls/base
    var col = mix(inner, inner * vec3<f32>(0.92, 0.97, 0.99), clamp(graze * 0.8 + skirt * 0.5, 0.0, 0.8));
    // wall thickness: faint dark inner rim just inside the silhouette + bright edge line
    let rimLine = pow(1.0 - ndvGeo, 9.0);
    col = col + vec3<f32>(0.010, 0.016, 0.024) * pow(graze, 3.0) * 0.20;
    // Fresnel reflection only near grazing edges and the flared base skirt
    let reflMix = clamp(fres * 0.16 + lip * 0.04 + skirt * 0.025, 0.0, 0.36);
    col = mix(col, refl * vec3<f32>(0.98, 0.97, 0.94), reflMix);
    // slim glass surface glints placed away from the spirit (no interior blobs)
    col = col + keyCol() * (spotKey * 0.0 + spotKeyHalo * 0.0) * (1.0 - 0.35 * film);
    col = col + mix(ghostColor(), vec3<f32>(0.82, 0.93, 1.0), 0.45) * spotCool * 0.0;
    col = col + arcCol * (arcThin * 0.0 + arcCompanion * 0.0) * (0.55 + 0.45 * fres);
    col = col + vec3<f32>(1.0, 0.70, 0.34) * (arcWarm * 0.0 + spotWarm * 0.0) * (0.50 + 0.50 * graze);
    // subtle glass wall thickness: narrow sheen just inside the silhouette
    let wallBand = smoothstep(0.055, 0.125, ndvGeo) * (1.0 - smoothstep(0.125, 0.22, ndvGeo));
    col = col + mix(ghostColor(), vec3<f32>(0.88, 0.95, 1.0), 0.58) * wallBand * (0.10 + 0.15 * fres) * (1.0 - 0.45 * smoothstep(0.88, 1.02, p.y));
    col = col + vec3<f32>(0.92, 0.97, 1.0) * pow(1.0 - ndvGeo, 38.0) * 0.34;
    // crisp glass edge hairline + flared lip catchlight
    col = col + mix(ghostColor(), vec3<f32>(0.82, 0.92, 1.0), 0.45) * pow(1.0 - ndvGeo, 24.0) * 0.55;
    col = col + vec3<f32>(0.88, 0.95, 1.0) * exp(-pow((p.y - 0.155) / 0.014, 2.0)) * (0.25 + 0.75 * pow(graze, 1.5)) * 0.35;
    // base skirt: faint wave refraction sheen + warm brass bounce from the collars below
    col = col + vec3<f32>(0.72, 0.84, 0.92) * skirt * (0.06 + 0.18 * pow(1.0 - ndvGeo, 2.0));
    col = col + vec3<f32>(1.0, 0.62, 0.28) * skirt * (0.06 + 0.26 * pow(1.0 - ndvGeo, 2.5));
    // cool cyan ghost spill onto lower glass (small, controlled)
    let footGlow = (1.0 - smoothstep(0.16, 0.46, p.y)) * (0.55 + 0.30 * moodG + 0.25 * popG + 0.20 * flashG);
    col = col + ghostColor() * footGlow * 0.055 * (0.35 + 0.65 * pow(graze, 1.5));
    // smudged film catches a subtle sheen
    col = col + (vec3<f32>(1.0, 0.84, 0.60) * kdR * 0.06 + vec3<f32>(0.42, 0.62, 0.84) * 0.05) * film * (0.02 + 0.05 * fres);
    return col;
}

// Circular crystal orb: clear spherical lens, internal spirit circle and
// orbiting motes, thin Fresnel shell, studio window arcs and warm candle kiss.
fn shadeOrbGlass(pW: vec3<f32>, n: vec3<f32>, rd: vec3<f32>) -> vec3<f32> {
    let hsG = heroScale();
    let p = (pW - vec3<f32>(0.0, 0.0, JAR_Z)) / hsG;
    let t = timeNow();
    let v = -rd;
    let oc = p - vec3<f32>(0.0, GHOST_ORB_Y, 0.0);
    let angP = atan2(oc.z, oc.x);
    let pbrG = pbrDetail(pW, n, 23);
    let nG = normalizeSafe(n + (pbrG.n - n) * 0.08);
    let wob1 = sin(p.y * 19.0 + angP * 3.0 + t * 0.25);
    let wob2 = cos(p.y * 23.0 - angP * 5.0 + p.x * 8.0 + 1.3);
    let nR = normalizeSafe(nG + vec3<f32>(wob1 * 0.0028 + wob2 * 0.0014, 0.0, wob2 * 0.0028 - wob1 * 0.0011));
    let ndv = max(dot(nR, v), 0.0);
    let ndvGeo = max(dot(n, v), 0.0);
    let fres = 0.040 + 0.960 * pow(1.0 - ndv, 5.0);
    // Keep the polished window strip alive in the crystal reflection so the
    // clear shell reads as solid glass, not a dark disc around the spirit.
    let rrG = normalizeSafe(reflect(rd, nR));
    let refl = glassEnv(rrG);

    var rdir = refract(rd, nR, 0.86);
    if (dot(rdir, rdir) < 0.001) { rdir = rd; }
    rdir = normalizeSafe(rdir);
    let trans = march(pW + rdir * (0.030 * hsG), rdir, false, 2.6 * hsG, qClocheSteps(), false, 0.82);
    let moodG = clamp(F.h1.z, 0.0, 1.0);
    let popG = clamp(F.h5.z, 0.0, 1.0);
    let flashG = clamp(F.h1.w, 0.0, 1.0);
    let wgG = clamp(F.h8.z, 0.0, 1.0);

    var inner = clocheRoom(rdir, t);
    // tight spectral mist cradling the round spirit
    let ghC = ghostLocal(vec3<f32>(0.0), ghostBob());
    let goc = ghC - p;
    let gtc = clamp(dot(goc, rdir), 0.0, 1.2);
    let gd = length(p + rdir * gtc - ghC);
    let gMist = exp(-gd * gd * 34.0);
    inner = inner + ghostColor() * gMist * (0.014 + 0.008 * moodG + 0.012 * popG + 0.016 * flashG);

    // orbiting spirit motes confined within the glass, circling the core
    if (qualityTier() < 3) {
        for (var mt = 0; mt < 6; mt = mt + 1) {
            let fm = f32(mt + 1);
            let aM = t * (0.42 + 0.070 * fm) + fm * 1.71;
            let rrM = 0.258 + 0.040 * sin(t * 0.50 + fm * 2.3);
            let yyM = (sin(t * 0.44 + fm * 1.37)) * 0.088;
            let mW = vec3<f32>(cos(aM) * rrM, GHOST_ORB_Y + 0.10 + yyM + ghostBob(), 0.07 + sin(aM) * rrM * 0.72);
            let om = mW - p;
            let tm = max(dot(om, rdir), 0.0);
            let d2m = max(dot(om, om) - tm * tm, 0.0);
            let sigM = 0.0034 * hsG;
            let gmot = exp(-d2m / (sigM * sigM)) * (0.58 + 0.42 * sin(t * 2.7 + fm * 2.7));
            let cMot = mix(ghostColor(), vec3<f32>(1.0, 0.93, 0.80), 0.38);
            inner = inner + cMot * gmot * (0.72 + 0.24 * moodG + 0.16 * popG + 0.26 * flashG);
        }
    }

    if (trans.y >= 0.0) {
        let mi = i32(trans.y);
        let hp = pW + rdir * (0.030 * hsG + trans.x);
        if (mi == 3) {
            let hn = calcNormal(hp, false, false);
            let gcol = ghostOrbEmission(hp, hn, rdir);
            let ga = ghostOrbOpacity(hp, hn, rdir);
            inner = mix(inner, gcol, min(ga + 0.10, 0.96));
        } else if (mi == 0 || mi == 1 || mi == 5 || mi == 21) {
            let hn = calcNormal(hp, false, false);
            let sc = shadeCheap(hp, hn, rdir, mi, false);
            inner = mix(inner, sc * 0.58 + inner * 0.42, 0.40 + 0.32 * pow(1.0 - ndvGeo, 1.5));
        } else if (mi == 9) {
            let hn = calcNormal(hp, false, false);
            inner = mix(inner, shadeCheap(hp, hn, rdir, mi, false), 0.80);
        }
    }

    var col = inner;
    let rimFres = clamp(0.022 + fres * 0.34 + pow(1.0 - ndvGeo, 3.0) * 0.24, 0.0, 0.74);
    col = mix(col, refl * vec3<f32>(0.97, 0.985, 1.00), rimFres);
    col = col + mix(ghostColor(), vec3<f32>(0.88, 0.95, 1.00), 0.55) * pow(1.0 - ndvGeo, 6.0) * 0.30;
    col = col + vec3<f32>(0.94, 0.98, 1.00) * pow(1.0 - ndvGeo, 5.0) * 0.08;

    // View-aligned studio reflection on the upper-left crystal shoulder: a
    // broad softbox sheet, a crisp vertical window streak and a hot catchlight.
    // Warm candle reflection and thin caustic crescents live low-right.
    let camG = cameraBasis(F.h0.y);
    let nx = dot(oc, camG.rt) / GHOST_GLASS_R;
    let ny = dot(oc, camG.up) / GHOST_GLASS_R;
    // Synthetic view-aligned painted arcs retired; physical HDRI+SSR reflection
    // above carries the shoulder/warm catches from the real scene.
    let front = 0.0;
    let win = exp(-pow((nx + 0.36) / 0.14, 2.0) - pow((ny - 0.34) / 0.16, 2.0)) * front;
    let winCore = exp(-pow((nx + 0.37) / 0.050, 2.0) - pow((ny - 0.38) / 0.16, 2.0)) * front;
    let win2 = exp(-pow((nx + 0.47) / 0.022, 2.0) - pow((ny - 0.16) / 0.28, 2.0)) * front;
    let specDot = exp(-pow((nx + 0.28) / 0.048, 2.0) - pow((ny - 0.44) / 0.060, 2.0)) * front;
    col = col + vec3<f32>(0.88, 0.95, 1.00) * (win * 0.13 + winCore * 0.25 + win2 * 0.28)
        + vec3<f32>(0.97, 0.99, 1.00) * specDot * 0.48;
    // Crisp curved studio-window crescent at 10 o'clock and a tiny warm kiss at
    // 4 o'clock give the polished crystal a readable specular signature.
    let rrV = length(vec2<f32>(nx, ny));
    let angV = atan2(ny, nx);
    let arcCool = exp(-pow((rrV - 0.68) / 0.040, 2.0)) * exp(-pow((angV - 2.28) / 0.50, 4.0)) * front;
    let arcDot = exp(-pow((rrV - 0.77) / 0.020, 2.0)) * exp(-pow((angV - 2.10) / 0.11, 2.0)) * front;
    let arcWarmR = exp(-pow((rrV - 0.78) / 0.035, 2.0)) * exp(-pow((angV + 0.58) / 0.42, 4.0)) * front;
    col = col + vec3<f32>(0.86, 0.95, 1.00) * (arcCool * 0.18 + arcDot * 0.42)
        + vec3<f32>(1.00, 0.68, 0.34) * arcWarmR * 0.16;
    let warm = exp(-pow((nx - 0.45) / 0.16, 2.0) - pow((ny + 0.08) / 0.23, 2.0)) * front;
    let warmCore = exp(-pow((nx - 0.50) / 0.045, 2.0) - pow((ny + 0.26) / 0.16, 2.0)) * front;
    col = col + vec3<f32>(1.00, 0.68, 0.34) * (warm * 0.12 + warmCore * 0.11);
    // caustic rim arcs: cool moonlight low-left, candle warmth low-right
    let rimCool = exp(-pow((ny + 0.78) / 0.16, 2.0) - pow((nx - 0.02) / 0.58, 2.0)) * front;
    let rimWarm = exp(-pow((ny + 0.70) / 0.14, 2.0) - pow((nx - 0.46) / 0.32, 2.0)) * front;
    col = col + vec3<f32>(0.34, 0.66, 0.98) * rimCool * 0.26;
    col = col + vec3<f32>(1.00, 0.62, 0.30) * rimWarm * 0.26;
    col = col + vec3<f32>(0.010, 0.016, 0.024) * pow(1.0 - ndvGeo, 9.0) * 0.08;
    return col;
}

fn shadePrimary(p: vec3<f32>, n: vec3<f32>, rd: vec3<f32>, mat: i32, t: f32) -> vec3<f32> {
    if (mat == 2) { return shadeOrbGlass(p, n, rd); }
    if (mat == 3) { return ghostOrbEmission(p, n, rd); }
    if (mat == 5) { return shadeOrb(p, n, rd, nearestOrb(p)); }
    if (mat == 6) { return shadeEmitter(p, n, rd, nearestEmitterHead(p)); }
    if (mat == 7) {
        let cj = nearestEmitterRing(p);
        return haloEmission(p, n, rd, cj) + envColor(reflect(rd, n)) * 0.15;
    }
    if (mat == 9) { return flameEmission(p, rd); }
    if (mat == 10) { return backdrop(p); }
    if (mat == 12) { return wickEmission(p); }
    if (mat == 13) { return resRingEmission(); }
    if (mat == 22) { return veilJewelEmission(p, n, rd); }

    var col = shadeCheap(p, n, rd, mat, true);
    if (mat == 0) {
        let v = -rd;
        let ndv = max(dot(n, v), 0.0);
        let fres = 0.035 + 0.965 * pow(1.0 - ndv, 5.0);
        // Lacquer gloss: analytic environment reflection (no second scene march).
        let grainR = vnoise2(vec2<f32>(p.x * 42.0 + p.z * 17.0, p.z * 38.0 + p.x * 13.0));
        var r = reflect(rd, n);
        let rjit = vec3<f32>(vnoise(p.x * 31.0 + p.z * 9.0) - 0.5, 0.0, vnoise(p.z * 29.0 + p.x * 11.0) - 0.5) * (0.010 + 0.014 * grainR);
        r = normalizeSafe(r + rjit);
        r = normalizeSafe(vec3<f32>(r.x, max(r.y, 0.04), r.z));
        let ro = p + n * 0.008;
        // satin track slab: damp mirror varnish near the channel so the
        // rounded edge reflects softly instead of sparkling at grazing angles
        let slabMute = smoothstep(0.096, 0.132, trackInfo(p.xz).x);
        let gloss = (0.64 + 0.08 * grainR) * mix(0.38, 1.0, slabMute);
        col = mix(col, envColor(r) * 0.20, clamp((0.020 + 0.16 * fres) * gloss, 0.0, 0.24));
        // tight, anchored varnish reflections of orbs (mirror position under each orb)
        if (qualityTier() < 3) {
        let count = orbCount();
        for (var i = 0; i < MAX_ORBS; i = i + 1) {
            if (i >= count) { break; }
            let o = F.orbs[i];
            if (o.pos.w < 0.001) { continue; }
            let oc = o.pos.xyz - ro;
            let tc = dot(oc, r);
            if (tc > 0.0) {
                let d2 = dot(oc, oc) - tc * tc;
                let rad = o.pos.w;
                let hit = 1.0 - smoothstep(rad * 0.82, rad, sqrt(max(d2, 0.0)));
                if (hit > 0.001) {
                    var lc = hue(i32(o.info.x + 0.5));
                    let zv = i32(o.info.z + 0.5);
                    let ok2 = zv & 7;
                    if (ok2 == 3) { lc = C_GOLD; }
                    if (ok2 == 1) { lc = lc * 0.5; }
                    if (ok2 >= 5 && ok2 <= 7) {
                        let ct2 = ok2 - 5;
                        lc = mix(lc, vec3<f32>(0.46, 0.07, 0.075), 0.42);
                        if (ct2 == 0) { lc = lc * 0.40; }
                        if (ct2 == 1) { lc = mix(lc, C_GOLD, 0.25) * 1.15; }
                        if (ct2 == 2) { lc = mix(lc, C_GOLD, 0.35) * 1.70; }
                    }
                    if (o.info.w > 0.5) { lc = mix(lc, C_GOLD, 0.5); }
                    if (orbIsRes(o.info.w)) { lc = vec3<f32>(1.0, 0.82, 0.42) * 1.6; }
                    col = col + lc * hit * (0.26 + 0.34 * min(o.info.y, 0.4)) * (0.08 + 0.36 * fres) * gloss * 0.62;
                }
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
                let hit = 1.0 - smoothstep(0.008, 0.034, sqrt(max(d2, 0.0)));
                let flick = flameFlick(c);
                col = col + vec3<f32>(1.0, 0.52, 0.18) * hit * (0.90 * flick * lit) * (0.12 + 0.40 * fres) * gloss;
            }
        }
        // ghost's spectral reflection in the varnish
        let gO = vec3<f32>(0.0, 0.62 * heroScale(), JAR_Z) - ro;
        let gT = dot(gO, r);
        if (gT > 0.0) {
            let gD2 = dot(gO, gO) - gT * gT;
            let gHit = 1.0 - smoothstep(0.05, 0.34, sqrt(max(gD2, 0.0)));
            let gmood = 0.62 + 0.45 * clamp(F.h1.z, 0.0, 1.0) + 0.38 * clamp(F.h5.z, 0.0, 1.0) + 0.28 * clamp(F.h8.z, 0.0, 1.0);
            let gcol = mix(ghostColor(), C_GOLD, 0.42 * clamp(F.h8.z, 0.0, 1.0));
            col = col + gcol * gHit * 0.42 * gmood * (0.14 + 0.46 * fres) * gloss;
        }
        if (qualityTier() < 3) {
        for (var j = 0; j < 5; j = j + 1) {
            if (!emitterActive(j)) { continue; }
            let ep = emitterPos(j);
            let hp = vec3<f32>(ep.x, 0.33, ep.z);
            let oc = hp - ro;
            let tc = dot(oc, r);
            if (tc > 0.0) {
                let d2 = dot(oc, oc) - tc * tc;
                let hit = 1.0 - smoothstep(0.010, 0.038, sqrt(max(d2, 0.0)));
                let lc = vec3<f32>(1.0, 0.58, 0.24) * (0.65 + 0.25 * sin(timeNow() * 7.7 + f32(j) * 1.9)) * 0.80;
                col = col + lc * hit * (0.12 + 0.40 * fres) * gloss * 0.62;
            }
        }
        }
    }
    if (mat == 23) {
        // polished smoky-quartz facets: crush the diffuse body, then build glassy
        // facet contrast from environment reflections, spirit bounce and sharp glints
        let v23 = -rd;
        let ndv23 = max(dot(n, v23), 0.0);
        let fres23 = pow(1.0 - ndv23, 2.6);
        let tip23 = smoothstep(0.04, 0.285, p.y);
        let cm23 = getMat(p, 23);
        col = col * 0.34;
        let rdir23 = reflect(rd, n);
        let env23 = envColor(rdir23) * (0.95 + 1.35 * fres23) * vec3<f32>(1.0, 0.88, 0.92);
        let ghostD = normalizeSafe(vec3<f32>(0.0, 0.66 * heroScale(), JAR_Z) - p);
        let cool23 = ghostColor() * pow(max(dot(rdir23, ghostD), 0.0), 5.0) * (0.40 + 0.50 * tip23);
        let cool2 = ghostColor() * pow(max(dot(n, normalizeSafe(ghostD - rd)), 0.0), 14.0) * (0.20 + 0.24 * tip23);
        let warmD = normalizeSafe(vec3<f32>(2.25, 0.48, -0.45) - p);
        let warm23 = vec3<f32>(1.0, 0.58, 0.24) * pow(max(dot(rdir23, normalizeSafe(warmD - rd)), 0.0), 6.0) * 0.62;
        let keyG = pow(max(dot(n, normalizeSafe(keyDir() - rd)), 0.0), 62.0);
        let warmG = pow(max(dot(n, normalizeSafe(warmD - rd)), 0.0), 48.0);
        // sharp pale phantom plane along one cleavage direction
        let facetLine = pow(max(1.0 - abs(dot(n, normalizeSafe(vec3<f32>(0.32, 0.84, -0.44)))), 0.0), 18.0);
        let inner23 = cm23.alb * (ghostColor() * (0.10 + 0.30 * fres23 + 0.26 * tip23) + vec3<f32>(1.0, 0.55, 0.22) * 0.10 + vec3<f32>(1.0, 0.72, 0.80) * facetLine * 0.42);
        col = col + env23 + cool23 + cool2 + warm23 + inner23 + keyCol() * keyG * 2.3 + vec3<f32>(1.0, 0.62, 0.30) * warmG * 1.15;
    }
    if (mat == 21) {
        // polished lacquer/onyx plinth: clearcoat reflection + spectral spill + warm bounce
        let v21 = -rd;
        let ndv21 = max(dot(n, v21), 0.0);
        let fres21 = 0.04 + 0.96 * pow(1.0 - ndv21, 5.0);
        col = col + envColor(reflect(rd, n)) * (0.10 + 0.42 * fres21) * (0.65 + 0.35 * smoothstep(0.0, 0.14, p.y));
        let hs21 = heroScale();
        let gd21 = length(p - vec3<f32>(0.0, 0.58 * hs21, JAR_Z));
        let mood21 = 0.62 + 0.38 * clamp(F.h1.z, 0.0, 1.0) + 0.30 * clamp(F.h5.z, 0.0, 1.0) + 0.24 * clamp(F.h8.z, 0.0, 1.0);
        col = col + ghostColor() * exp(-gd21 * gd21 * 3.4 / (hs21 * hs21)) * 0.16 * mood21 * smoothstep(-0.2, 0.12, p.y);
        col = col + vec3<f32>(1.0, 0.58, 0.24) * 0.045 * exp(-length(p.xz - vec2<f32>(2.15, 1.35)) * 2.2) * candleLit(2);
    }
    if (mat == 24) {
        // Wet obsidian well: physical environment reflection + ghost spill.
        let vW = -rd;
        let ndvW = max(dot(n, vW), 0.0);
        let fresW = 0.035 + 0.965 * pow(1.0 - ndvW, 5.0);
        let rW = reflect(rd, n);
        col = col * 0.72;
        col = col + envColor(rW) * (0.08 + 0.42 * fresW);
        let gW = normalizeSafe(vec3<f32>(0.0, 0.58 * heroScale(), JAR_Z) - p);
        col = col + ghostColor() * pow(max(dot(rW, gW), 0.0), 6.0) * 0.16;
        let cpw = candlePos(2);
        let fW = normalizeSafe(vec3<f32>(cpw.x, 0.30, cpw.z) - p);
        col = col + vec3<f32>(1.0, 0.55, 0.24) * pow(max(dot(rW, fW), 0.0), 8.0) * 0.22 * candleLit(2);
    }
    if (mat == 1 || mat == 25) {
        // coherent satin brass; smooth rail material avoids noisy thin-tube sparkle
        let hk = normalizeSafe(keyDir() - rd);
        let g = pow(max(dot(n, hk), 0.0), 110.5);
        col = col + keyCol() * g * 0.48;
        let hkr = normalizeSafe(rimDir() - rd);
        col = col + rimCol() * pow(max(dot(n, hkr), 0.0), 90.0) * 0.26;
        // brass catches a cold spectral rim kiss from the spirit above
        let gdirB = normalizeSafe(vec3<f32>(0.0, 0.64 * heroScale(), JAR_Z) - p);
        let gHalf = normalizeSafe(gdirB - rd);
        col = col + ghostColor() * pow(max(dot(n, gHalf), 0.0), 32.0)
            * (0.34 + 0.30 * clamp(F.h1.z, 0.0, 1.0) + 0.22 * clamp(F.h5.z, 0.0, 1.0)) * 0.42;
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
    let pal = chapPal();
    let asp = vec2<f32>(aspect, 1.0);
    let coolDust = mix(vec3<f32>(0.74, 0.88, 1.0), pal.moon * 1.30, 0.30);
    // localize dust into the moonbeam shafts + candle pools (not a uniform starfield)
    let shaftS = exp(-pow((uv.x * aspect - (0.18 + (uv.y - 0.35) * 0.55)) / 0.38, 2.0));
    let shaftMask = clamp(shaftS * (1.0 - smoothstep(0.10, 0.62, uv.y)) * 1.4, 0.0, 1.0);
    let warmMask = smoothstep(0.42, 0.92, uv.y) * (1.0 - smoothstep(0.92, 1.0, uv.y));
    let zone = clamp(shaftMask + 0.35 * warmMask, 0.0, 1.0);
    if (zone < 0.01) { return acc; }
    for (var layer = 0; layer < 2; layer = layer + 1) {
        let fl = f32(layer);
        let sc = 4.8 + fl * 2.6;
        let drift = vec2<f32>(t * (0.012 + 0.008 * fl), -t * (0.011 + 0.006 * fl) + fl * 0.37);
        let p = uv * asp * sc + drift;
        let cell = floor(p);
        let f = fract(p) - 0.5;
        let h1 = hash2(cell + vec2<f32>(fl * 13.1, 7.7));
        let h2 = hash2(cell * 1.7 + vec2<f32>(3.1, fl * 5.3));
        let h3 = hash2(cell * 2.3 + vec2<f32>(9.2, 1.1));
        if (h1 > 0.78) {
            let off = (vec2<f32>(h2, fract(h1 * 37.7)) - 0.5) * 0.52;
            let d = length(f - off);
            let rad = 0.008 + 0.020 * h3;
            let m = 1.0 - smoothstep(rad * 0.30, rad * 1.35, d);
            let halo = exp(-d * d / (rad * rad * 6.0)) * 0.34;
            let twk = 0.50 + 0.50 * sin(t * (1.4 + 2.2 * h2) + h1 * 40.0);
            let tint = mix(vec3<f32>(1.0, 0.70, 0.40), coolDust, smoothstep(0.35, 0.8, uv.y) * 0.72);
            acc = acc + tint * (m * m * 0.11 + halo * 0.036) * (0.35 + 0.65 * h2) * twk * zone;
        }
    }
    return acc;
}

// Analytic thin smoke wisp curling up from a candle flame: ray-to-axis closest
// approach with height drift, wispy strand modulation, warm near the tip and
// cooling to moonlit silver-blue as it rises and dissipates.
fn candleSmoke(ro: vec3<f32>, rd: vec3<f32>, a: vec3<f32>, depth: f32, sc: f32, seed: f32) -> vec3<f32> {
    let t = timeNow();
    let dxz = rd.x * rd.x + rd.z * rd.z;
    if (dxz < 0.0012) { return vec3<f32>(0.0); }
    let tAxis = dot(a.xz - ro.xz, rd.xz) / dxz;
    let tc = clamp(tAxis, 0.05, depth - 0.06);
    let p = ro + rd * tc;
    let h = p.y - a.y;
    if (h < 0.0) { return vec3<f32>(0.0); }
    let hh = max(h, 0.0);
    let driftA = 0.045 * hh * sin(hh * 5.2 + seed * 3.1 + t * 0.5);
    let driftB = 0.038 * hh * cos(hh * 4.1 + seed * 1.7 + t * 0.4);
    let cx = p.x - a.x - driftA;
    let cz = p.z - a.z - driftB;
    let radial = sqrt(cx * cx + cz * cz);
    let w = 0.018 + 0.21 * hh;
    let curl = 0.50 + 0.50 * sin(hh * 24.0 - t * 2.3 + seed * 5.0 + sin(hh * 9.0 + t * 0.8) * 2.0);
    let body = exp(-radial * radial / max(w * w, 0.0005)) * exp(-hh * 1.85)
        * smoothstep(0.0, 0.045, hh) * curl;
    let warm = exp(-hh * 5.0);
    let smokeCool = vec3<f32>(0.09, 0.12, 0.17) + chapPal().haze * 0.20;
    let smokeCol = mix(smokeCool, vec3<f32>(0.95, 0.52, 0.22), warm * 0.80);
    return smokeCol * body * sc * (0.55 + 0.45 * warm);
}

fn candleCone(ro: vec3<f32>, rd: vec3<f32>, a: vec3<f32>, depth: f32, sc: f32) -> vec3<f32> {
    // soft volumetric cone of warm scatter rising above a flame (analytic ray-to-axis)
    let dxz = rd.x * rd.x + rd.z * rd.z;
    if (dxz < 0.0008) { return vec3<f32>(0.0); }
    let tAxis = dot(a.xz - ro.xz, rd.xz) / dxz;
    let tc = clamp(tAxis, 0.05, depth - 0.04);
    let p = ro + rd * tc;
    let h = p.y - a.y;
    if (h < -0.03) { return vec3<f32>(0.0); }
    let radial = length(p.xz - a.xz);
    let hh = max(h, 0.0);
    let w = 0.020 + 0.19 * hh;
    let cone = exp(-radial * radial / max(w * w, 0.0006)) * smoothstep(-0.03, 0.045, h) * exp(-hh * 2.8);
    let near = exp(-(dot(p - a, p - a)) * 42.0);
    return vec3<f32>(1.0, 0.50, 0.18) * (cone * 0.50 + near * 0.55) * sc;
}

struct CamRig {
    ro: vec3<f32>,
    fw: vec3<f32>,
    rt: vec3<f32>,
    up: vec3<f32>,
    focal: f32,
};

// Fixed stage camera shared by the static plate bake and the per-frame
// dynamic pass. Keeping it fixed makes the baked background (color+depth)
// reusable every frame; the dynamic shader uses the identical basis for
// orb rays and depth tests.
fn cameraBasis(aspect: f32) -> CamRig {
    // Tilted macro stage matching camera.as: telephoto landscape frames the
    // inverted front fan below the orb; tall phones use the close portrait
    // rig, while wide portrait (16:9 / tablets) tilts down and pulls back to
    // keep the front lanes above the bottom dock and Banish plaque.
    let land = smoothstep(0.90, 1.35, aspect);
    let wide = smoothstep(0.48, 0.54, aspect) * (1.0 - land);
    let portRo = vec3<f32>(0.0, 6.935, 4.437);
    let landRo = vec3<f32>(0.0, 11.108, 15.015);
    let portTa = vec3<f32>(0.0, mix(-0.563, -1.80, wide), 0.379);
    let landTa = vec3<f32>(0.0, -0.323, -0.229);
    let baseRo = mix(portRo, landRo, vec3<f32>(land));
    let baseTa = mix(portTa, landTa, vec3<f32>(land));
    let portCap = mix(3.20, 2.75, wide);
    let portF = min(2.063 * aspect / 0.462, portCap);
    var focal = mix(portF, 10.790, land);
    if (aspect > 1.7777778) {
        let t = (aspect - 1.7777778) / 0.3888889;
        focal = focal * (1.0 - 0.12 * clamp(t, 0.0, 1.0));
    }
    let fw = normalizeSafe(baseTa - baseRo);
    let rt = normalizeSafe(cross(fw, vec3<f32>(0.0, 1.0, 0.0)));
    let up = cross(rt, fw);
    var cam: CamRig;
    cam.ro = baseRo;
    cam.fw = fw;
    cam.rt = rt;
    cam.up = up;
    cam.focal = focal;
    return cam;
}

fn cameraRay(cam: CamRig, uv: vec2<f32>, aspect: f32) -> vec3<f32> {
    let p = vec2<f32>((uv.x * 2.0 - 1.0) * aspect, 1.0 - uv.y * 2.0);
    return normalizeSafe(cam.fw * cam.focal + cam.rt * p.x + cam.up * p.y);
}

fn cameraProject(cam: CamRig, p: vec3<f32>, aspect: f32) -> vec2<f32> {
    let q = p - cam.ro;
    let d = max(dot(q, cam.fw), 0.001);
    let sx = (dot(q, cam.rt) / d) * cam.focal;
    let sy = (dot(q, cam.up) / d) * cam.focal;
    return vec2<f32>((sx / aspect) * 0.5 + 0.5, 0.5 - sy * 0.5);
}

fn fsStatic(in: VOut) -> vec4<f32> {
    let uv = in.pos.xy / F.h0.zw;
    let aspect = F.h0.y;
    let t = timeNow();
    let qTier = qualityTier();

    let cam = cameraBasis(aspect);
    let ro = cam.ro;
    let rd = cameraRay(cam, uv, aspect);

    // Analytic spirit-pearl hit: exact ray-sphere once, then the scene march
    // runs with tmax clamped to the orb so it can never tunnel past or through
    // a pearl. Scene hits closer than the pearl win; pearl hits are shaded with
    // their exact analytic normal (no calcNormal mapScene calls needed).
    let orbHit = orbRayHit(ro, rd);
    let hasOrb = orbHit.y >= 0.0;
    let hitOrbT = orbHit.x;
    var tSceneMax = 32.0;
    if (hasOrb && hitOrbT < tSceneMax) { tSceneMax = hitOrbT; }
    var col = vec3<f32>(0.0);
    var depth = FAR_DEPTH;
    let h = march(ro, rd, true, tSceneMax, qPrimarySteps(), true, qMarchScale());
    var hitMatF = -1;
    if (hasOrb && (h.y < 0.0 || hitOrbT <= h.x)) {
        let oi = i32(orbHit.y + 0.5);
        let hp = ro + rd * hitOrbT;
        let hn = normalizeSafe(hp - F.orbs[oi].pos.xyz);
        col = shadeOrb(hp, hn, rd, oi);
        depth = hitOrbT;
        hitMatF = 5;
    } else if (h.y >= 0.0) {
        let hp = ro + rd * h.x;
        let hn = calcNormal(hp, true, i32(h.y) >= 14);
        col = shadePrimary(hp, hn, rd, i32(h.y), h.x);
        depth = select(h.x, FAR_DEPTH, i32(h.y) == 10);
        hitMatF = i32(h.y + 0.5);
    } else {
        col = envColor(rd) * 0.25 + vec3<f32>(0.006, 0.005, 0.004);
    }
    let overHero = hitMatF == 2 || hitMatF == 3;

    // --- air glow around luminous elements
    var glow = vec3<f32>(0.0);
    var ringGlow = vec3<f32>(0.0);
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
            if (ok >= 5 && ok <= 7) {
                let ct3 = ok - 5;
                hc = mix(hc, vec3<f32>(0.30, 0.045, 0.05), 0.35);
                if (ct3 == 0) { hc = hc * 0.42; }
                if (ct3 == 1) { hc = mix(hc, C_GOLD, 0.28) * 1.20; }
                if (ct3 == 2) { hc = mix(hc, C_GOLD, 0.38) * 1.85; }
            }
            let isLeadO = o.info.w > 0.5;
            if (isLeadO) { hc = hc + C_GOLD * 0.35; }
            let res = orbIsRes(o.info.w);
            if (res) { hc = vec3<f32>(1.0, 0.80, 0.40) * 1.6; }
            let hcSpec = hc;
            let fl = min(o.info.y, 0.35);
            glow = glow + halo(ro, rd, o.pos.xyz, hcSpec * (0.58 + 0.42 * fl), 46.0, depth) * select(1.0, 1.30, isLeadO);
            if (qTier < 3) {
                glow = glow + halo(ro, rd, o.pos.xyz, hc * (0.32 + 0.20 * fl), 15.0, depth) * select(1.0, 1.12, isLeadO);
            }
            if (res) {
                if (qTier < 4) {
                    let hp2 = 0.65 + 0.35 * sin(t * 7.0);
                    glow = glow + halo(ro, rd, o.pos.xyz, C_GOLD * (1.7 * hp2), 14.0, depth);
                }
                let ringR = o.pos.w * 1.75 + 0.018 * sin(t * 6.0);
                ringGlow = ringGlow + resRingLight(ro, rd, o.pos.xyz, ringR, depth);
            }
        }
    }
    let mood = F.h1.z;
    let pop = F.h5.z;
    let flash = F.h1.w;
    let wg = clamp(F.h8.z, 0.0, 1.0);
    let palF = chapPal();
    let gcolF = ghostColor();
    let hsF = heroScale();
    let hkF = 1.0 / (hsF * hsF);
    let ghc = gcolF * (0.42 + 0.52 * mood + 0.42 * flash + 0.32 * pop + 0.28 * wg);
    glow = glow + halo(ro, rd, ghostLocal(vec3<f32>(0.0), ghostBob()) * hsF + vec3<f32>(0.0, 0.0, JAR_Z), ghc, 34.0 * hkF, depth) * 0.42;
    glow = glow + halo(ro, rd, ghostLocal(vec3<f32>(0.0), ghostBob()) * hsF + vec3<f32>(0.0, 0.0, JAR_Z), mix(gcolF, C_GOLD, 0.42 * wg) * (0.40 + 0.34 * pop + 0.24 * flash), 130.0 * hkF, depth) * 0.38;
    glow = glow + halo(ro, rd, vec3<f32>(0.0, GHOST_ORB_Y * hsF, JAR_Z + 0.03 * hsF), mix(gcolF, vec3<f32>(0.80, 0.92, 1.0), 0.40) * (0.30 + 0.32 * pop + 0.22 * flash), 260.0 * hkF, depth) * 0.38;
    glow = glow + halo(ro, rd, vec3<f32>(0.0, GHOST_ORB_Y * hsF, JAR_Z + 0.02 * hsF), mix(gcolF, palF.moon, 0.35) * (0.22 + 0.18 * mood + 0.22 * flash), 9.0 * hkF, depth) * 0.36;
    if (wg > 0.01) {
        glow = glow + halo(ro, rd, vec3<f32>(0.0, GHOST_ORB_Y * hsF, JAR_Z), C_GOLD * (0.52 * wg), 10.0 * hkF, depth);
    }
    // spirit motes leaking around the cloche base and rising on a slow spiral
    if (qTier < 3) {
    for (var m = 0; m < 6; m = m + 1) {
        let fm = f32(m);
        let s1 = fract(sin(fm * 5.7 + 1.3) * 437.58);
        let s2 = fract(sin(fm * 9.2 + 4.4) * 437.58);
        let rise = fract(t * (0.075 + 0.055 * s1) + s2);
        let a = t * (0.30 + 0.22 * s1) + fm * 2.1 + rise * 2.6;
        let rad = (0.56 + 0.22 * s1 + 0.05 * sin(rise * 9.0 + fm)) * hsF;
        let my = (0.180 + rise * 1.00 + 0.02 * sin(t * 1.6 + fm)) * hsF;
        let mp = vec3<f32>(cos(a) * rad, my, JAR_Z + sin(a) * rad);
        let fadeM = smoothstep(0.0, 0.10, rise) * (1.0 - smoothstep(0.70, 1.0, rise));
        let tw = 0.55 + 0.45 * sin(t * (1.8 + s1 * 1.4) + fm * 2.3);
        glow = glow + halo(ro, rd, mp, mix(gcolF, vec3<f32>(0.90, 0.97, 1.0), 0.45) * (0.85 + 0.40 * mood + 0.35 * pop + 0.30 * flash) * fadeM * tw, 5200.0 * hkF, depth) * 0.34;
    }
    }
    var cones = vec3<f32>(0.0);
    var smokes = vec3<f32>(0.0);
    for (var c = 0; c < 3; c = c + 1) {
        let lit = candleLit(c);
        if (lit > 0.02) {
            let cp = candlePos(c);
            let cf = f32(c);
            let fp = vec3<f32>(cp.x, candleH(c) + 0.095, cp.z);
            let flick = flameFlick(c);
            let cg = select(1.0, 0.0, overHero);
            glow = glow + halo(ro, rd, fp, vec3<f32>(1.0, 0.50, 0.18) * (0.58 * flick * lit), 96.0, depth) * cg;
            glow = glow + halo(ro, rd, fp, vec3<f32>(1.0, 0.76, 0.40) * (0.30 * lit), 260.0, depth) * cg;
            if (qTier < 3) {
                cones = cones + candleCone(ro, rd, vec3<f32>(cp.x, candleH(c) + 0.050, cp.z), depth, flick * lit);
                smokes = smokes + candleSmoke(ro, rd, vec3<f32>(cp.x, candleH(c) + 0.072, cp.z), depth, flick * lit, cf * 1.7 + 0.4);
            }
            // drifting embers / sparks lifted from the flame
            if (qTier < 3) {
            for (var e = 0; e < 2; e = e + 1) {
                let fe = f32(e);
                let se = fract(sin((cf * 3.0 + fe) * 7.31 + 2.1) * 437.58);
                let riseE = fract(t * (0.20 + 0.14 * se) + se * 3.7 + cf * 0.31);
                let ex = cp.x + (se - 0.5) * 0.13 + 0.055 * sin(t * (1.4 + se) + se * 12.0) * riseE;
                let ez = cp.z + (fract(se * 7.3) - 0.5) * 0.13 + 0.045 * cos(t * 1.1 + se * 9.0) * riseE;
                let ey = candleH(c) + 0.105 + riseE * (0.42 + 0.45 * se);
                let fadeE = smoothstep(0.0, 0.08, riseE) * (1.0 - smoothstep(0.62, 1.0, riseE));
                let flickE = 0.56 + 0.44 * sin(t * 9.0 + se * 30.0);
                let ep = vec3<f32>(ex, ey, ez);
                glow = glow + halo(ro, rd, ep, vec3<f32>(1.0, 0.50, 0.16) * (1.25 * flickE * fadeE * lit), 760.0, depth);
                glow = glow + halo(ro, rd, ep, vec3<f32>(1.0, 0.74, 0.36) * (0.46 * flickE * fadeE * lit), 190.0, depth);
            }
            }
        }
    }
    for (var j = 0; j < 5; j = j + 1) {
        if (!emitterActive(j)) { continue; }
        let ep = emitterPos(j);
        let ch = emitterCharge(j);
        let pu = emitterPulse(j);
        let focus = emitterFocus(j);
        let boost = 0.42 + 0.30 * ch + 0.70 * pu + 0.30 * focus;
        glow = glow + halo(ro, rd, vec3<f32>(ep.x, 0.335, ep.z), vec3<f32>(1.0, 0.56, 0.22) * boost, 150.0, depth) * 0.70;
        // rising motes streaming up from the active reliquary crystal
        if (qTier < 3) {
        for (var mm = 0; mm < 1; mm = mm + 1) {
            let fmj = f32(mm);
            let sj = fract(sin((f32(j) * 3.1 + fmj) * 8.17 + 1.9) * 437.58);
            let rise = fract(t * (0.16 + 0.10 * sj) + sj * 5.3 + f32(j) * 0.27);
            let angm = sj * 6.283 + rise * 2.6 + fmj * 3.14;
            let mr = 0.03 + 0.085 * rise;
            let mp = vec3<f32>(ep.x + cos(angm) * mr, 0.33 + rise * 0.42, ep.z + sin(angm) * mr);
            let fadeJ = smoothstep(0.0, 0.15, rise) * (1.0 - smoothstep(0.65, 1.0, rise));
            let twJ = 0.55 + 0.45 * sin(t * 2.7 + sj * 24.0);
            glow = glow + halo(ro, rd, mp, mix(vec3<f32>(1.0, 0.60, 0.26), hue(j), 0.22) * (0.52 + 0.30 * ch + 0.7 * pu + 0.25 * focus) * fadeJ * twJ, 620.0, depth) * 0.52;
        }
        }
    }
    // fine spirit motes drifting inside the bell jar around the apparition
    if (qTier < 3) {
    for (var m = 0; m < 4; m = m + 1) {
        let fm = f32(m);
        let a = t * (0.32 + 0.06 * fm) + fm * 1.05;
        let rad = (0.17 + 0.10 * fract(sin(fm * 3.1 + 0.7) * 437.58)) * hsF;
        let my = (0.30 + 0.44 * fract(sin(fm * 5.7 + 3.3) * 437.58) + 0.025 * sin(t * 1.2 + fm)) * hsF;
        let mp = vec3<f32>(cos(a) * rad, my, JAR_Z + sin(a) * rad);
        let tw = 0.55 + 0.45 * sin(t * (1.8 + fm * 0.4) + fm * 2.3);
        glow = glow + halo(ro, rd, mp, ghostColor() * (0.5 + 0.5 * tw) * (0.75 + 0.35 * mood), 5600.0 * hkF, depth) * 0.32;
    }
    }
    col = col + glow * 0.032;
    col = col + ringGlow;
    col = col + cones * 0.060;
    col = col + smokes * 0.120;

    // --- volumetric moonbeams: soft diagonal shafts crossing behind and above the
    // cloche with drifting smoke, chapter-tinted and depth-layered
    let beamCoordS = uv.x * aspect * 0.85 + uv.y * 0.62;
    let beamA = pow(max(0.5 + 0.5 * sin(beamCoordS * 4.2 + 1.0 + 0.15 * sin(uv.y * 5.0)), 0.0), 4.0);
    let beamB = pow(max(0.5 + 0.5 * sin((uv.x * aspect * 0.55 - uv.y * 0.50) * 6.0 + 2.1), 0.0), 6.0);
    let shMask = (1.0 - smoothstep(0.05, 0.56, uv.y))
        * smoothstep(-0.10, 0.42, 0.74 - uv.x * 0.58 - uv.y * 0.24);
    var smokeS = 0.55;
    if (qTier < 3) {
        smokeS = vnoise2(vec2<f32>(uv.x * aspect * 2.6 + t * 0.045, uv.y * 2.2 - t * 0.030)) * 0.62
            + vnoise2(vec2<f32>(uv.x * aspect * 5.2 - t * 0.032 + 3.0, uv.y * 4.4 + t * 0.022 + 1.5)) * 0.38;
    }
    let beamCol = mix(vec3<f32>(0.74, 0.88, 1.0), palF.moon * 1.65, 0.55);
    col = col + beamCol * (beamA * 0.72 + beamB * 0.30) * shMask * (0.026 + 0.062 * smokeS)
        * (0.85 + 0.22 * mood + 0.14 * F.h8.z);
    // pale moon shaft grazing the bell jar + soft cool mist pooling around its base
    let md = length(vec2<f32>((uv.x - 0.50 + (uv.y - 0.45) * 0.35) * 1.55, uv.y - 0.44));
    col = col + mix(vec3<f32>(0.34, 0.52, 0.72), palF.moon * 1.35, 0.50) * pow(max(1.0 - md * 1.35, 0.0), 2.6) * 0.032 * (0.65 + 0.35 * mood);
    let jarC = cameraProject(cam, vec3<f32>(0.0, 0.58 * hsF, JAR_Z), aspect);
    let jarD = length(vec2<f32>((uv.x - jarC.x) * aspect * 1.15, uv.y - jarC.y));
    let jarHaze = exp(-jarD * jarD * 8.0);
    col = col + mix(gcolF, palF.haze, 0.55) * jarHaze * 0.008 * (0.65 + 0.35 * mood + 0.35 * wg + 0.25 * pop);

    // --- drifting dust and foreground ash catching the light
    if (qTier < 3) {
        col = col + dustMotes(uv, aspect, t) * (1.25 + 0.55 * flash + 0.35 * mood + 0.25 * wg);
    }

    return vec4<f32>(max(col, vec3<f32>(0.0)), depth);
}

// ---------------------------------------------------------------- dynamic pass
// Runs once per frame over the baked static plate. Samples the plate color
// (display-space sRGB) and its linear depth (alpha), draws analytically
// ray-traced glass pearls, adds additive glows for luminous elements, and
// applies the reactive post overlays (flash, danger, loss, win, wrong).
// All static raymarch, material shading, DOF and bloom cost is paid once at
// bake time, never per frame.

fn haloFast(ro: vec3<f32>, rd: vec3<f32>, lp: vec3<f32>, lc: vec3<f32>, k: f32, sceneDepth: f32) -> vec3<f32> {
    let oc = lp - ro;
    let tc = dot(oc, rd);
    let d2 = max(dot(oc, oc) - tc * tc, 0.0);
    if (d2 * k > 10.0) { return vec3<f32>(0.0); }
    let vis = smoothstep(-0.04, 0.10, sceneDepth - tc);
    if (vis <= 0.001) { return vec3<f32>(0.0); }
    return lc * (1.0 / (1.0 + d2 * k)) * exp(-max(tc, 0.0) * 0.15) * vis;
}

fn dynLuma(c: vec3<f32>) -> f32 {
    return dot(c, vec3<f32>(0.2126, 0.7152, 0.0722));
}

fn dynAces(x: f32) -> f32 {
    let a = 2.51;
    let b = 0.03;
    let c = 2.43;
    let d = 0.59;
    let e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

fn dynHueTonemap(c: vec3<f32>) -> vec3<f32> {
    let mx = max(c.r, max(c.g, c.b));
    let mxS = max(mx, 1e-5);
    let t = dynAces(mx);
    var o = c * (t / mxS);
    let wh = smoothstep(2.4, 9.0, mx);
    o = mix(o, vec3<f32>(t), wh * 0.28);
    return clamp(o, vec3<f32>(0.0), vec3<f32>(1.0));
}

fn dynToSRGB(c: vec3<f32>) -> vec3<f32> {
    let lo = c * 12.92;
    let hi = 1.055 * pow(max(c, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.4)) - 0.055;
    return select(lo, hi, c > vec3<f32>(0.0031308));
}

fn dynGrade(colIn: vec3<f32>) -> vec3<f32> {
    var col = max(colIn, vec3<f32>(0.0));
    col = mix(col, col * col * (vec3<f32>(3.0) - 2.0 * col), 0.36);
    let l = dynLuma(col);
    col = mix(vec3<f32>(l), col, 1.13);
    return clamp(col, vec3<f32>(0.0), vec3<f32>(1.0));
}

// Shade the nearest visible pearl along an antialiasing sub-ray. Alpha is
// coverage (1 = pearl hit in front of the baked plate, 0 = backdrop).
fn dynOrbSample(ro: vec3<f32>, rd: vec3<f32>, plateDepth: f32, expo: f32) -> vec4<f32> {
    let hit = orbRayHit(ro, rd);
    if (hit.y < 0.0) { return vec4<f32>(0.0); }
    let oi = i32(hit.y + 0.5);
    let held = F.orbs[oi].info.y > 0.7;
    if (hit.x > plateDepth + 0.004 && !held) { return vec4<f32>(0.0); }
    let hp = ro + rd * hit.x;
    let hn = normalizeSafe(hp - F.orbs[oi].pos.xyz);
    let hdr = shadeOrb(hp, hn, rd, oi);
    var ldr = dynToSRGB(dynHueTonemap(hdr * expo));
    ldr = dynGrade(ldr);
    return vec4<f32>(ldr, 1.0);
}

struct DynOut {
    @location(0) color: vec4<f32>,
    @location(1) motion: vec4<f32>,
};

// Real 3D shot-trajectory guide: a braided luminous spirit tube following the
// true aim ray from the launcher socket to the resolved world hit, plus a
// physical 3D endpoint bead. Depth-tested against the baked plate and the
// dynamically shaded pearls so it sits in the scene, never a 2D overlay.
fn aimGuideLight(ro: vec3<f32>, rd: vec3<f32>, sceneDepth: f32) -> vec3<f32> {
    if (F.h7.z < 0.5) { return vec3<f32>(0.0); }
    let start = vec3<f32>(0.0, 0.165, 0.72);
    let end = vec3<f32>(F.h7.x, 0.194 + 0.014, F.h7.y);
    let seg = end - start;
    let c = dot(seg, seg);
    if (c < 0.0001) { return vec3<f32>(0.0); }
    let b = dot(rd, seg);
    let r = ro - start;
    let d = dot(rd, r);
    let e = dot(seg, r);
    let denom = c - b * b;
    if (denom < 0.00001) { return vec3<f32>(0.0); }
    let uRaw = (e - b * d) / denom;
    let uc = clamp(uRaw, 0.0, 1.0);
    let q = start + seg * uc;
    let tc = dot(q - ro, rd);
    if (tc < 0.06 || tc > sceneDepth + 0.025) { return vec3<f32>(0.0); }
    let hueIdx = i32(clamp(F.h7.w, 0.0, 4.0) + 0.5);
    let hc = hue(hueIdx);
    let baseCol = mix(hc, vec3<f32>(1.0, 0.96, 0.88), 0.34);
    var out = vec3<f32>(0.0);
    // Cheap straight-segment reject: braid trig/exp only near the actual ray.
    let near0 = ro + rd * tc;
    if (dot(near0 - q, near0 - q) < 0.022) {
        let dir = seg / sqrt(c);
        let refv = select(vec3<f32>(0.0, 1.0, 0.0), vec3<f32>(1.0, 0.0, 0.0), abs(dir.y) > 0.92);
        let n1 = normalizeSafe(cross(dir, refv));
        let n2 = cross(dir, n1);
        let tt = timeNow();
        // Counter-phased helical strands form a real 3D spirit braid.
        let w1 = sin(uc * 24.0 - tt * 4.2) * 0.010;
        let w2 = cos(uc * 24.0 - tt * 4.2) * 0.010;
        let wpos = start + seg * uc + n1 * w1 + n2 * w2;
        let nearest = ro + rd * max(dot(wpos - ro, rd), 0.0);
        let dd = nearest - wpos;
        let dist2 = dot(dd, dd);
        if (dist2 < 0.0045) {
            let core = exp(-dist2 / (0.0085 * 0.0085));
            let halo = exp(-dist2 / (0.030 * 0.030)) * 0.16;
            let capFade = smoothstep(0.0, 0.055, uc) * (1.0 - smoothstep(0.975, 1.0, uc));
            let run = 0.78 + 0.22 * sin(uc * 19.0 - tt * 7.0);
            out = baseCol * (core * 1.35 + halo) * capFade * run;
        }
    }
    // Endpoint bead: genuine analytic 3D sphere with depth-checked emissive
    // core + rim, radius 0.018 world units.
    let eb = end - ro;
    let tBe = dot(eb, rd);
    let cBe = dot(eb, eb) - 0.018 * 0.018;
    let discBe = tBe * tBe - cBe;
    if (discBe > 0.0) {
        let tHit = tBe - sqrt(discBe);
        if (tHit > 0.05 && tHit < sceneDepth + 0.025) {
            let pB = ro + rd * tHit;
            let nB = normalizeSafe(pB - end);
            let ndvB = max(dot(nB, -rd), 0.0);
            let bead = mix(hc, vec3<f32>(1.0, 0.97, 0.90), 0.58) * (0.85 + 0.85 * pow(ndvB, 1.6));
            let rimB = pow(1.0 - ndvB, 3.0) * 1.25;
            out = bead + baseCol * rimB + out * 0.35;
        }
    }
    return out;
}

fn fsDynamic(in: VOut) -> DynOut {
    let uv = in.pos.xy / F.h0.zw;
    let aspect = F.h0.y;
    let t = timeNow();

    let cam = cameraBasis(aspect);
    let ro = cam.ro;
    // Sub-pixel TAA jitter changes only the analytic ray; the baked plate is
    // sampled at the stable pixel centre so static backgrounds stay rock solid.
    let uvRay = uv + F.post0.xy / F.h0.zw;
    let rd = cameraRay(cam, uvRay, aspect);

    let plate = textureSampleLevel(plateTex, plateSamp, uv, 0.0);
    var col = plate.rgb;
    let plateDepth = plate.a * 16.0;

    let combo = clamp(F.h1.x, 0.0, 1.0);
    let danger = clamp(F.h1.y, 0.0, 1.0);
    let mood = clamp(F.h1.z, 0.0, 1.0);
    let flash = clamp(F.h1.w, 0.0, 1.0);
    let ghostPop = clamp(F.h5.z, 0.0, 1.0);
    let wrong = clamp(F.h6.w, 0.0, 1.0);
    let wg = clamp(F.h8.z, 0.0, 1.0);
    let resFlash = clamp(F.h10.x, 0.0, 1.0);
    let burst = clamp(F.h10.y, 0.0, 1.0);

    let expo = 0.96 + 0.05 * mood + 0.025 * resFlash + 0.012 * ghostPop;

    // --- pearls: one pass over the orb table does both jobs. The same
    // ray-sphere arithmetic yields the closest-approach distance for the halo
    // (d_perp² = r² - disc) and the exact front hit, halving per-pixel orb
    // work compared with separate hit and glow loops. Hits are depth-tested
    // against the baked static plate so orbs behind the cloche/table stay occluded.
    var glowOrb = vec3<f32>(0.0);
    var glowEnv = vec3<f32>(0.0);
    var ringGlow = vec3<f32>(0.0);
    var orbShaded = false;
    var bestT: f32 = 1e9;
    var bestI: i32 = -1;
    // Table/track-plane contact shadow receiver. Select whichever of the raised
    // track top or tabletop the ray actually hits (within a tight depth tolerance)
    // so pearls seat visually on the lacquer with soft contact shadow + caustic.
    var gOn: f32 = 0.0;
    var gpx: f32 = 0.0;
    var gpz: f32 = 0.0;
    if (rd.y < -0.02) {
        let tTop = (0.122 - ro.y) / rd.y;
        let tBot = (0.0 - ro.y) / rd.y;
        var tSel = tTop;
        if (abs(plateDepth - tBot) < abs(plateDepth - tTop)) { tSel = tBot; }
        if (tSel > 0.05 && tSel < plateDepth + 0.065 && tSel > plateDepth - 0.030) {
            let pg = ro + rd * tSel;
            gOn = 1.0;
            gpx = pg.x;
            gpz = pg.z;
        }
    }
    var groundShade: f32 = 0.0;
    var groundGlow = vec3<f32>(0.0);
    let count = orbCount();
    for (var i = 0; i < MAX_ORBS; i = i + 1) {
        if (i >= count) { break; }
        let o = F.orbs[i];
        let r = o.pos.w;
        if (r > 0.001) {
            let oc = ro - o.pos.xyz;
            let qq = dot(oc, oc);
            let b = dot(oc, rd);
            let d2O = max(qq - b * b, 0.0);
            let res = orbIsRes(o.info.w);
            if (d2O * 28.0 < 10.0) {
                let c = qq - r * r;
                let disc = b * b - c;
                let zv = i32(o.info.z + 0.5);
                let ok = zv & 7;
                var hc = hue(i32(o.info.x + 0.5)) * 0.55;
                if (ok == 3) { hc = C_GOLD * 0.85; }
                if (ok == 1) { hc = hc * 0.42; }
                if (ok == 2) { hc = mix(hc, C_GOLD, 0.35) * 1.15; }
                if (ok == 4) { hc = hc * 1.6; }
                if (ok >= 5 && ok <= 7) {
                    let ct3 = ok - 5;
                    hc = mix(hc, vec3<f32>(0.30, 0.045, 0.05), 0.35);
                    if (ct3 == 0) { hc = hc * 0.42; }
                    if (ct3 == 1) { hc = mix(hc, C_GOLD, 0.28) * 1.20; }
                    if (ct3 == 2) { hc = mix(hc, C_GOLD, 0.38) * 1.85; }
                }
                let isLeadO = o.info.w > 0.5;
                if (isLeadO) { hc = hc + C_GOLD * 0.35; }
                if (res) { hc = vec3<f32>(1.0, 0.80, 0.40) * 1.6; }
                let hcSpec = hc;
                let fl = min(o.info.y, 0.35);
                let tcO = -b;
                if (gOn > 0.5) {
                    let dgx = o.pos.x - gpx;
                    let dgz = o.pos.z - gpz;
                    let gd2 = dgx * dgx + dgz * dgz;
                    if (gd2 < r * r * 16.0) {
                        let gr = sqrt(gd2);
                        // Tight ambient contact footprint directly beneath the pearl.
                        let gshC = 1.0 - smoothstep(r * 0.20, r * 1.38, gr);
                        // Key-light cast shadow: project the pearl centre onto the
                        // receiver along the moon key, with a softer directional penumbra.
                        let kdir = keyDir();
                        let ky = max(kdir.y, 0.22);
                        let sx = o.pos.x - kdir.x * (o.pos.y / ky);
                        let sz = o.pos.z - kdir.z * (o.pos.y / ky);
                        let ds2 = (gpx - sx) * (gpx - sx) + (gpz - sz) * (gpz - sz);
                        let gshD = 1.0 - smoothstep(r * 0.42, r * 2.55, sqrt(ds2));
                        groundShade = max(groundShade, max(gshC * 0.72, gshD * 0.46));
                        groundGlow = groundGlow + hc * exp(-gd2 / max(r * r * 2.4, 0.0008)) * (0.20 + 0.30 * fl);
                    }
                }
                if (res) {
                    let ringR = r * 1.75 + 0.018 * sin(t * 6.0);
                    ringGlow = ringGlow + resRingLight(ro, rd, o.pos.xyz, ringR, plateDepth);
                }
                // The ghost's held orb lives inside the bell jar; draw it even
                // though the baked cloche glass sits in front of its depth.
                let visO = select(smoothstep(-0.04, 0.10, plateDepth - tcO), 1.0, o.info.y > 0.7);
                if (visO > 0.001) {
                    let fallO = exp(-max(tcO, 0.0) * 0.15) * visO;
                    let s1 = select(1.0, 1.30, isLeadO);
                    let s2 = select(1.0, 1.12, isLeadO);
                    let specO = hcSpec * (0.58 + 0.42 * fl) * s1 / (1.0 + d2O * 46.0);
                    let wideO = hc * (0.32 + 0.20 * fl) * s2 / (1.0 + d2O * 15.0);
                    let bloomO = hcSpec * (0.16 + 0.12 * fl) / (1.0 + d2O * 9.0);
                    glowOrb = glowOrb + (specO + wideO + bloomO) * fallO;
                    if (res) {
                        let hp2 = 0.65 + 0.35 * sin(t * 7.0);
                        glowOrb = glowOrb + C_GOLD * (1.7 * hp2) / (1.0 + d2O * 14.0) * fallO;
                    }
                }
                if (disc > 0.0) {
                    let tHit = -b - sqrt(disc);
                    if (tHit > 0.001 && tHit < bestT) {
                        bestT = tHit;
                        bestI = i;
                    }
                }
            } else if (res) {
                // The flat resonance ring can extend farther than the glow cutoff.
                let ringR = r * 1.75 + 0.018 * sin(t * 6.0);
                ringGlow = ringGlow + resRingLight(ro, rd, o.pos.xyz, ringR, plateDepth);
            }
        }
    }
    if (gOn > 0.5) {
        col = col * (1.0 - 0.44 * groundShade);
        col = col + groundGlow * 0.042;
    }
    // ---- transient world-space shockwaves: missed-shot shatters and the
    // veil-basin breach beacon. Analytic table ring + soft spectral halo.
    for (var fi2 = 0; fi2 < 2; fi2 = fi2 + 1) {
        let fxp = select(F.fx0, F.fx2, fi2 == 1);
        let fxi = select(F.fx1, F.fx3, fi2 == 1);
        let fStrength = fxi.z;
        if (fStrength > 0.001 && fxp.w > 0.001) {
            let fAge = clamp(fxi.y, 0.0, 1.0);
            let fKind = fxi.w;
            let fHue = i32(clamp(fxi.x, 0.0, 4.0) + 0.5);
            let fBase = hue(fHue);
            let fCol = mix(fBase, vec3<f32>(1.0, 0.80, 0.46), select(0.28, 0.55, fKind > 0.5));
            let fCenter = fxp.xyz;
            let fR = fxp.w;
            if (abs(rd.y) > 0.0005) {
                let tp2 = (fCenter.y - ro.y) / rd.y;
                if (tp2 > 0.0 && tp2 < plateDepth + 0.07) {
                    let pl2 = ro + rd * tp2;
                    let dxz = pl2.xz - fCenter.xz;
                    let rr2 = length(dxz);
                    let fw = 0.018 + 0.045 * fAge;
                    let ringA = exp(-pow((rr2 - fR) / fw, 2.0));
                    let ringB = exp(-pow((rr2 - fR * 0.72) / (fw * 1.9), 2.0));
                    let angZ = atan2(dxz.y, dxz.x);
                    let spinZ = select(1.0, -1.35, fKind > 0.5);
                    let teeth = select(8.0, 6.0, fKind > 0.5);
                    let swirlZ = 0.62 + 0.38 * sin(angZ * teeth + fAge * 7.0 * spinZ + fR * 9.0);
                    let pulseZ = 0.55 + 0.45 * sin(fAge * 3.14159);
                    col = col + fCol * (ringA * swirlZ + ringB * 0.36) * fStrength * pulseZ * 0.78;
                    col = col + vec3<f32>(1.0, 0.94, 0.82) * exp(-pow((rr2 - fR) / (fw * 0.40), 2.0)) * fStrength * (1.0 - fAge) * 0.42;
                }
            }
            let fh = fCenter + vec3<f32>(0.0, select(0.08, 0.16, fKind > 0.5), 0.0);
            col = col + haloFast(ro, rd, fh, fCol * (fStrength * 0.95), select(150.0, 62.0, fKind > 0.5), plateDepth) * 0.42;
        }
    }

    // Temporal anti-aliasing replaces the old 9-tap silhouette supersample:
    // one HDR pearl shade per pixel plus sub-pixel jitter in TAA gives a
    // cleaner silhouette at lower cost.
    var orbDepth: f32 = plateDepth;
    if (bestI >= 0) {
        let heldBest = F.orbs[bestI].info.y > 0.7;
        if (bestT < plateDepth + 0.004 || heldBest) {
            let hp = ro + rd * bestT;
            let hn = normalizeSafe(hp - F.orbs[bestI].pos.xyz);
            col = shadeOrb(hp, hn, rd, bestI) * expo;
            orbDepth = bestT;
            orbShaded = true;
        }
    }

    let palF = chapPal();
    let gcolF = ghostColor();
    let hsF = heroScale();
    let hkF = 1.0 / (hsF * hsF);
    let ghc = gcolF * (0.42 + 0.52 * mood + 0.42 * flash + 0.32 * ghostPop + 0.28 * wg);
    glowEnv = glowEnv + haloFast(ro, rd, ghostLocal(vec3<f32>(0.0), ghostBob()) * hsF + vec3<f32>(0.0, 0.0, JAR_Z), ghc, 34.0 * hkF, plateDepth) * 0.42;
    glowEnv = glowEnv + haloFast(ro, rd, ghostLocal(vec3<f32>(0.0), ghostBob()) * hsF + vec3<f32>(0.0, 0.0, JAR_Z), mix(gcolF, C_GOLD, 0.42 * wg) * (0.40 + 0.34 * ghostPop + 0.24 * flash), 130.0 * hkF, plateDepth) * 0.38;
    glowEnv = glowEnv + haloFast(ro, rd, vec3<f32>(0.0, GHOST_ORB_Y * hsF, JAR_Z + 0.03 * hsF), mix(gcolF, vec3<f32>(0.80, 0.92, 1.0), 0.40) * (0.30 + 0.32 * ghostPop + 0.22 * flash), 260.0 * hkF, plateDepth) * 0.38;
    glowEnv = glowEnv + haloFast(ro, rd, vec3<f32>(0.0, GHOST_ORB_Y * hsF, JAR_Z + 0.02 * hsF), mix(gcolF, palF.moon, 0.35) * (0.22 + 0.18 * mood + 0.22 * flash), 9.0 * hkF, plateDepth) * 0.36;
    if (wg > 0.01) {
        glowEnv = glowEnv + haloFast(ro, rd, vec3<f32>(0.0, GHOST_ORB_Y * hsF, JAR_Z), C_GOLD * (0.52 * wg), 10.0 * hkF, plateDepth);
    }

    for (var c = 0; c < 3; c = c + 1) {
        let lit = candleLit(c);
        let cp = candlePos(c);
        let fp = vec3<f32>(cp.x, candleH(c) + 0.095, cp.z);
        if (lit > 0.02) {
            let flick = flameFlick(c);
            glowEnv = glowEnv + haloFast(ro, rd, fp, vec3<f32>(1.0, 0.50, 0.18) * (0.58 * flick * lit), 96.0, plateDepth);
            glowEnv = glowEnv + haloFast(ro, rd, fp, vec3<f32>(1.0, 0.76, 0.40) * (0.30 * lit), 260.0, plateDepth);
        }
        // Extinguished candle: mask the baked flame blob in the plate.
        let unlit = 1.0 - clamp(lit, 0.0, 1.0);
        if (unlit > 0.01) {
            let oc = fp - ro;
            let tc = max(dot(oc, rd), 0.001);
            let perp = sqrt(max(dot(oc, oc) - tc * tc, 0.0)) / tc;
            let m = (1.0 - smoothstep(0.006, 0.022, perp)) * unlit;
            col = mix(col, col * 0.04 + vec3<f32>(0.002, 0.002, 0.003), m);
        }
    }

    for (var j = 0; j < 5; j = j + 1) {
        if (!emitterActive(j)) { continue; }
        let ep = emitterPos(j);
        let ch = emitterCharge(j);
        let pu = emitterPulse(j);
        let focus = emitterFocus(j);
        let boost = 0.42 + 0.30 * ch + 0.70 * pu + 0.30 * focus;
        glowEnv = glowEnv + haloFast(ro, rd, vec3<f32>(ep.x, 0.335, ep.z), vec3<f32>(1.0, 0.56, 0.22) * boost, 150.0, plateDepth) * 0.70;
    }

    // Ghost flare: brighten the baked apparition inside the bell jar on pops
    // and flashes without re-running the cloche raymarch.
    let gs = cameraProject(cam, ghostLocal(vec3<f32>(0.0), ghostBob()) * hsF + vec3<f32>(0.0, 0.0, JAR_Z), aspect);
    let gd = vec2<f32>((uv.x - gs.x) * aspect, uv.y - gs.y) / max(0.20 * hsF * 0.18, 0.02);
    let gm = max(1.0 - dot(gd, gd), 0.0);
    let gboost = (0.10 * ghostPop + 0.12 * flash + 0.05 * mood + 0.08 * wg) * gm * gm;
    col = col + gcolF * gboost;

    // Linear HDR dynamic glows: final post handles bloom and cinematic tonemap.
    let orbGlowSkin = select(1.0, 0.55, orbShaded);
    col = col + glowOrb * 0.032 * expo * 1.04 * orbGlowSkin;
    col = col + glowEnv * 0.032 * expo * 0.92;
    col = col + ringGlow * 0.55 * expo;

    // Win breakout is real scene geometry/lighting, kept in linear HDR.
    // Reactive flash/wrong/lose/danger screen grades live in post.wgsl.
    if (wg > 0.001) {

        // ---- win breakout: the bell jar shatters and the ghost escapes ----
        let cc = cameraProject(cam, vec3<f32>(0.0, 0.62 * hsF, JAR_Z), aspect);
        let crP = cameraProject(cam, vec3<f32>(0.47 * hsF, 0.62 * hsF, JAR_Z), aspect);
        let ctP = cameraProject(cam, vec3<f32>(0.0, 1.26 * hsF, JAR_Z), aspect);
        let cax = max((crP.x - cc.x) * aspect, 0.012);
        let cay = max(abs(ctP.y - cc.y), 0.012);
        let dq = vec2<f32>((uv.x - cc.x) * aspect, uv.y - cc.y);
        let ed = length(vec2<f32>(dq.x / cax, dq.y / cay));
        let ea = atan2(dq.y / cay, dq.x / cax);
        let burst = smoothstep(0.02, 0.52, wg);
        let fade = 1.0 - smoothstep(0.74, 0.99, wg);
        // Radial spirit light shafts bursting from behind the shattered glass.
        let shafts = pow(max(0.0, sin(ea * 9.0 + 0.7 + t * 0.6)), 8.0);
        let shaftMask = smoothstep(0.10, 1.05, ed) * (1.0 - smoothstep(1.4, 3.1, ed));
        col = col + mix(ghostColor(), vec3<f32>(1.0, 0.86, 0.55), 0.55)
            * shafts * shaftMask * burst * fade * 1.55;
        // Blinding fracture flash at break onset.
        let flashB = smoothstep(0.0, 0.20, wg) * (1.0 - smoothstep(0.28, 0.60, wg));
        col = col + vec3<f32>(1.0, 0.88, 0.62) * exp(-ed * ed * 1.8) * flashB * 1.85;
        // Glass shards: 11 angular wedges thrown outward with per-shard kick.
        let shA = ea * 11.0 / TAU;
        let shK = floor(shA + 0.5);
        let shU = (shA - shK) * (TAU / 11.0);
        let shH = hash1(shK * 7.31 + 2.17);
        let shR = 0.78 + burst * (0.55 + 0.70 * shH) + 0.05 * sin(t * 3.0 + shH * 12.0);
        let shD = length(vec2<f32>(shU * shR * 1.15, ed - shR));
        let shard = (1.0 - smoothstep(0.016, 0.046, shD)) * smoothstep(0.06, 0.32, wg) * fade;
        let shTint = mix(ghostColor() * 1.4, vec3<f32>(1.0, 0.92, 0.70), shH);
        col = col + shTint * shard * (0.85 + 0.55 * shH);
        // Freed spirit wisp rising from the broken jar: soft hooded head,
        // tapered swaying tail and delicate side wisps (never a flat blob).
        let rise = smoothstep(0.16, 0.92, wg);
        let gc = cc + vec2<f32>(0.0, -(0.025 + 0.19 * rise));
        let gq = vec2<f32>((uv.x - gc.x) * aspect, uv.y - gc.y);
        let gs = 0.028 + 0.008 * rise;
        let gHead = exp(-pow(length(gq - vec2<f32>(0.0, -gs * 0.62)) / (gs * 0.62), 2.0) * 1.55);
        let yy = (gq.y + gs * 0.18) / (gs * 2.9);
        let taper = clamp(1.0 - yy, 0.0, 1.0);
        let sway = sin(yy * 5.6 + t * 4.2 + rise * 3.0) * gs * 0.52 * clamp(yy, 0.0, 1.0);
        let bx = (gq.x - sway) / (gs * (0.62 * taper + 0.035));
        let gBody = exp(-bx * bx * 1.35) * smoothstep(-0.04, 0.20, yy)
            * (1.0 - smoothstep(0.72, 1.0, yy));
        let wingY = (gq.y - gs * 0.16) / (gs * 0.50);
        let wing = exp(-wingY * wingY * 1.4)
            * exp(-pow((abs(gq.x) - gs * 0.86) / (gs * 0.30), 2.0));
        let gA = clamp(gHead * 0.92 + gBody * 0.78 + wing * 0.46, 0.0, 1.0);
        let gAlpha = gA * smoothstep(0.22, 0.55, wg) * fade;
        let gCol = mix(ghostColor(), vec3<f32>(1.0, 0.96, 0.86), 0.36);
        col = col + gCol * gAlpha * 1.15;
        col = col + gCol * exp(-length(gq) * 10.0) * 0.40 * smoothstep(0.18, 0.5, wg) * fade;
        let eyeL = exp(-pow(length(gq - vec2<f32>(-gs * 0.26, -gs * 0.72)) / (gs * 0.11), 2.0));
        let eyeR = exp(-pow(length(gq - vec2<f32>(gs * 0.26, -gs * 0.72)) / (gs * 0.11), 2.0));
        col = col - gCol * (eyeL + eyeR) * 0.42 * smoothstep(0.30, 0.58, wg) * fade;
    }
    // MRT motion output: screen-space uv displacement of the hit pearl centre
    // relative to the previous frame, plus coverage in alpha. Camera 2D drift
    // is reprojected in post.wgsl from curView/prevView so static pixels have
    // exact, analytically smooth motion vectors.
    var motion = vec4<f32>(0.0);
    var outDepth = plateDepth;
    if (orbShaded && bestI >= 0) {
        let o = F.orbs[bestI];
        let po = F.prevOrbs[bestI];
        var ov = vec2<f32>(0.0, 0.0);
        if (po.pos.w > 0.001 && o.pos.w > 0.001) {
            let cu = cameraProject(cam, o.pos.xyz, aspect);
            let pu = cameraProject(cam, po.pos.xyz, aspect);
            ov = cu - pu;
        }
        // Half-float targets store signed uv directly; 8-bit fallback stores
        // signed velocity mapped into rg with enough range for fast launches.
        if F.prevJitter.w > 0.5 {
            motion = vec4<f32>(ov, 0.0, 1.0);
        } else {
            motion = vec4<f32>(ov * 2.0 + 0.5, 0.0, 1.0);
        }
        outDepth = orbDepth;
    }

    // 3D shot-trajectory guide (world-space braided beam + endpoint bead),
    // depth-tested against final scene/orb depth before film post.
    col = col + aimGuideLight(ro, rd, outDepth) * expo;
    var out: DynOut;
    out.color = vec4<f32>(max(col, vec3<f32>(0.0)), outDepth * 0.0625);
    out.motion = motion;
    return out;
}

@fragment
fn fsStaticMain(in: VOut) -> @location(0) vec4<f32> {
    return fsStatic(in);
}

@fragment
fn fsDynamicMain(in: VOut) -> DynOut {
    return fsDynamic(in);
}
