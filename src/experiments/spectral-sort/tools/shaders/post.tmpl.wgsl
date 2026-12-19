// Spectral Sort — look-dev post pass (WGSL).
// Input: HDR scene texture, rgb = linear radiance, a = ray distance.
// Depth-of-field gather, bloom, anamorphic streak, chromatic aberration,
// ACES tonemap, style grade, vignette and film grain.

const STYLE: i32 = __STYLE__;
const RES: vec2<f32> = vec2<f32>(1920.0, 1080.0);
const TIME: f32 = 2.4;

@group(0) @binding(0) var srcTex: texture_2d<f32>;
@group(0) @binding(1) var srcSamp: sampler;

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

fn hash2(p: vec2<f32>) -> f32 {
    return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453);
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
    for (var i = 0; i < 4; i = i + 1) {
        v = v + a * vnoise2(q);
        q = q * 2.03 + vec2<f32>(5.1, 9.7);
        a = a * 0.5;
    }
    return v;
}

fn aces(x: vec3<f32>) -> vec3<f32> {
    let a = 2.51;
    let b = 0.03;
    let c = 2.43;
    let d = 0.59;
    let e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3<f32>(0.0), vec3<f32>(1.0));
}

fn luminance(c: vec3<f32>) -> f32 {
    return dot(c, vec3<f32>(0.2126, 0.7152, 0.0722));
}

fn cocOf(depth: f32, maxCoc: f32) -> f32 {
    // Focus at the reliquary centre (~3.2 m from the camera)
    let f = abs(depth - 3.2) / max(depth, 0.3);
    return clamp(f * 1.1, 0.0, 1.0) * maxCoc;
}

fn tap(uv: vec2<f32>) -> vec4<f32> {
    return textureSample(srcTex, srcSamp, clamp(uv, vec2<f32>(0.001), vec2<f32>(0.999)));
}

@fragment
fn fs_main(in: VOut) -> @location(0) vec4<f32> {
    let uv = in.pos.xy / RES;
    let aspect = RES.x / RES.y;

    let base = tap(uv);
    let centerDepth = base.a;

    var maxCoc = 12.0;
    var bloomThresh = 1.05;
    var bloomStrength = 0.45;
    if (STYLE == 0) { maxCoc = 16.0; bloomThresh = 1.0; bloomStrength = 0.46; }
    if (STYLE == 1) { maxCoc = 15.0; bloomThresh = 0.95; bloomStrength = 0.48; }
    if (STYLE == 2) { maxCoc = 11.0; bloomThresh = 1.15; bloomStrength = 0.30; }
    if (STYLE == 3) { maxCoc = 15.0; bloomThresh = 0.90; bloomStrength = 0.52; }

    // --- Depth of field (scatter-as-gather, 24 taps)
    let cocCenter = cocOf(centerDepth, maxCoc);
    var dofCol = base.rgb;
    var dofW = 1.0;
    for (var i = 0; i < 24; i = i + 1) {
        let t = (f32(i) + 0.5) / 24.0;
        let ang = f32(i) * 2.399963 + 0.4;
        let rad = sqrt(t) * maxCoc * 1.25;
        let off = vec2<f32>(cos(ang), sin(ang)) * rad / RES;
        let s = tap(uv + off);
        let tapCoc = cocOf(s.a, maxCoc);
        let w = smoothstep(rad - 1.5, rad + 1.5, tapCoc);
        dofCol = dofCol + s.rgb * w;
        dofW = dofW + w;
    }
    let blurMix = smoothstep(0.25, 0.85, cocCenter / max(maxCoc, 1.0)) * 0.95;
    var col = mix(base.rgb, dofCol / dofW, blurMix);

    // --- Bloom (16 taps; anamorphic horizontal stretch for cinema)
    var bloom = vec3<f32>(0.0);
    var stretch = 1.0;
    if (STYLE == 1) { stretch = 1.7; }
    for (var i = 0; i < 16; i = i + 1) {
        let t = (f32(i) + 0.5) / 16.0;
        let ang = f32(i) * 2.399963 + 1.7;
        let rad = (5.0 + 30.0 * sqrt(t)) / 1080.0;
        let off = vec2<f32>(cos(ang) * aspect * stretch, sin(ang)) * rad;
        let s = tap(uv + off);
        let b = max(s.rgb - vec3<f32>(bloomThresh), vec3<f32>(0.0));
        bloom = bloom + b * (1.0 - t * 0.45);
    }
    bloom = bloom / 17.0;
    col = col + bloom * bloomStrength * vec3<f32>(1.0, 1.0, 1.05);

    // --- Chromatic aberration (2 extra samples)
    let dir = uv - vec2<f32>(0.5);
    let caAmt = 0.0007 + 0.0006 * dot(dir, dir);
    let rS = tap(uv + dir * caAmt).r;
    let bS = tap(uv - dir * caAmt).b;
    col.r = mix(col.r, rS, 0.6);
    col.b = mix(col.b, bS, 0.6);

    // --- Style grade + tone map
    let lum = luminance(col);
    if (STYLE == 0) {
        // Séance Table — warm macro product: clean contrast, creamy highlights
        col = col * vec3<f32>(1.06, 1.0, 0.94);
        col = aces(col * 0.95);
        col = pow(col, vec3<f32>(1.0 / 2.2));
        col = mix(col, col * col * (vec3<f32>(3.0) - 2.0 * col), 0.22);
        col = col * vec3<f32>(1.02, 0.995, 0.96);
    } else if (STYLE == 1) {
        // Gothic Cinema — cool moonlight / warm candle split tone, high contrast
        col = col * mix(vec3<f32>(0.84, 0.95, 1.08), vec3<f32>(1.12, 1.02, 0.88), smoothstep(0.05, 0.65, lum));
        col = aces(col * 1.16);
        col = pow(col, vec3<f32>(1.0 / 2.2));
        col = (col - vec3<f32>(0.5)) * 1.18 + vec3<f32>(0.5);
        col = col + vec3<f32>(0.010, 0.018, 0.034) * (1.0 - smoothstep(0.0, 0.35, lum));
        // Volumetric moonbeam from the lancet window (upper left to lower right)
        let beamCoord = (uv.x - 0.18) * 0.55 + (uv.y - 0.12) * 0.75;
        let beam = exp(-beamCoord * beamCoord * 16.0) * smoothstep(0.0, 0.45, uv.y) * (1.0 - uv.y * 0.6);
        let dust = 0.55 + 0.45 * fbm2(uv * vec2<f32>(5.0, 8.0) + vec2<f32>(1.3, 2.1));
        col = col + vec3<f32>(0.34, 0.50, 0.86) * beam * dust * 0.13;
    } else if (STYLE == 2) {
        // Cabinet of Curiosities — museum specimen: neutral-cool, clinical
        col = mix(vec3<f32>(luminance(col)), col, 0.86);
        col = col * vec3<f32>(0.97, 1.0, 1.05);
        col = aces(col * 1.02);
        col = pow(col, vec3<f32>(1.0 / 2.2));
        col = (col - vec3<f32>(0.5)) * 1.08 + vec3<f32>(0.5);
    } else {
        // Spirit Photograph — sepia silver gelatin plate; only spirits keep color
        let chroma = max(max(col.r, col.g), col.b) - min(min(col.r, col.g), col.b);
        let spectral = smoothstep(0.08, 0.36, chroma) * smoothstep(0.06, 0.30, lum);
        let mono = luminance(col);
        let sepia = vec3<f32>(mono * 1.12 + 0.025, mono * 0.94, mono * 0.72);
        let graded = mix(sepia, col * vec3<f32>(1.30, 1.15, 1.18), clamp(spectral * 1.2, 0.0, 1.0));
        col = aces(graded * 1.22);
        col = pow(col, vec3<f32>(1.0 / 2.2));
        col = (col - vec3<f32>(0.5)) * 1.14 + vec3<f32>(0.5);
        // Ectoplasm wisps around the reliquary (long-exposure smoke)
        let q = vec2<f32>((uv.x - 0.5) * aspect * 1.6, uv.y - 0.52);
        let swirl = fbm2(q * 3.2 + vec2<f32>(vnoise2(q * 4.0 + 1.3), vnoise2(q * 4.0 + 7.1)) * 1.8);
        let wispMask = smoothstep(0.42, 0.02, length(q * vec2<f32>(1.0, 1.35)));
        col = col + vec3<f32>(0.62, 0.86, 1.0) * smoothstep(0.52, 0.78, swirl) * wispMask * 0.26;
        // Photographic light leaks
        let leak = smoothstep(0.55, 0.0, length(vec2<f32>((uv.x - 1.02) * 1.3, uv.y - 0.1)));
        col = col + vec3<f32>(1.0, 0.62, 0.30) * leak * 0.14;
    }

    // --- Vignette
    var vig = 0.0;
    if (STYLE == 0) { vig = 0.30; }
    if (STYLE == 1) { vig = 0.52; }
    if (STYLE == 2) { vig = 0.42; }
    if (STYLE == 3) { vig = 0.58; }
    let dv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 0.82));
    let v = smoothstep(0.86, 0.28, dv);
    col = col * mix(1.0, v, vig);

    // --- Film grain + dither
    var grain = 0.026;
    if (STYLE == 1) { grain = 0.055; }
    if (STYLE == 2) { grain = 0.018; }
    if (STYLE == 3) { grain = 0.085; }
    let n = hash2(in.pos.xy + vec2<f32>(TIME * 13.0, TIME * 7.0)) - 0.5;
    let g2 = hash2(in.pos.xy * 1.7 + vec2<f32>(4.0, 9.0)) - 0.5;
    col = col + vec3<f32>(n * grain + g2 * 0.005);

    // --- Cinema letterbox (2.2:1 inside 16:9)
    if (STYLE == 1) {
        let bar = 0.048;
        let edge = smoothstep(bar + 0.004, bar, uv.y) + smoothstep(1.0 - bar - 0.004, 1.0 - bar, uv.y);
        col = mix(col, vec3<f32>(0.0), clamp(edge, 0.0, 1.0));
    }

    col = clamp(col, vec3<f32>(0.0), vec3<f32>(1.0));
    return vec4<f32>(col, 1.0);
}
