// Spectral Sort — game post pass (WGSL).
// Input: HDR scene texture (rgb = radiance, a = ray distance).
// Look 01 grade: warm macro product photography, creamy DOF on the ghost/rail
// plane, thresholded bloom, subtle CA, ACES warm film grade, split-tone,
// danger vignette, flash / wrongFlash / resFlash / burst / winGlow, grain + dither.

@group(0) @binding(0) var srcTex: texture_2d<f32>;
@group(0) @binding(1) var srcSamp: sampler;
@group(0) @binding(2) var<uniform> F: Frame;

const MAX_ORBS: i32 = 32;

struct OrbU {
    pos: vec4<f32>,
    info: vec4<f32>,
};

struct Frame {
    h0: vec4<f32>,
    h1: vec4<f32>,
    h2: vec4<f32>,
    h3: vec4<f32>,
    h4: vec4<f32>,
    h5: vec4<f32>,
    h6: vec4<f32>,
    h7: vec4<f32>,
    h8: vec4<f32>,
    h9: vec4<f32>,
    h10: vec4<f32>,
    orbs: array<OrbU, 32>,
};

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

fn tap(uv: vec2<f32>) -> vec4<f32> {
    return textureSampleLevel(srcTex, srcSamp, clamp(uv, vec2<f32>(0.001), vec2<f32>(0.999)), 0.0);
}

fn softBloom(c: vec3<f32>, thresh: f32, knee: f32) -> vec3<f32> {
    let br = max(c - vec3<f32>(thresh), vec3<f32>(0.0));
    return br * br / (br + vec3<f32>(knee));
}

@fragment
fn fs_main(in: VOut) -> @location(0) vec4<f32> {
    let res = F.h0.zw;
    let aspect = F.h0.y;
    let time = F.h0.x;
    let uv = in.pos.xy / res;

    let combo = clamp(F.h1.x, 0.0, 1.0);
    let danger = clamp(F.h1.y, 0.0, 1.0);
    let mood = clamp(F.h1.z, 0.0, 1.0);
    let flash = clamp(F.h1.w, 0.0, 1.0);
    let wrong = clamp(F.h6.w, 0.0, 1.0);
    let winGlow = clamp(F.h8.z, 0.0, 1.0);
    let resFlash = clamp(F.h10.x, 0.0, 1.0);
    let burst = clamp(F.h10.y, 0.0, 1.0);

    let land = smoothstep(0.95, 1.35, aspect);
    // Focus follows the ghost / central rail plane; the front emitters stay
    // crisp, the far backdrop melts into creamy bokeh.
    let focus = mix(6.00, 3.90, land);
    let nearStart = mix(4.35, 2.50, land);
    let farStart = mix(6.60, 4.45, land);
    let nearSpan = mix(2.20, 1.60, land);
    let farSpan = mix(4.50, 5.00, land);
    let maxCoc = clamp(res.y * 0.016, 8.0, 20.0);

    let base = tap(uv);
    let centerDepth = base.a;
    var cocC = 0.0;
    if (centerDepth < nearStart) {
        cocC = (nearStart - centerDepth) / nearSpan;
    } else if (centerDepth > farStart) {
        cocC = (centerDepth - farStart) / farSpan;
    }
    cocC = clamp(cocC, 0.0, 1.0) * maxCoc;

    // --- Creamy depth of field (golden-angle disc, scatter-as-gather)
    var col = base.rgb;
    if (cocC > 0.35) {
        var acc = base.rgb;
        var wsum = 1.0;
        for (var i = 0; i < 32; i = i + 1) {
            let tt = (f32(i) + 0.5) / 32.0;
            let ang = f32(i) * 2.39996323 + 0.6;
            let rad = sqrt(tt) * cocC;
            let off = vec2<f32>(cos(ang), sin(ang)) * rad / res;
            let s = tap(uv + off);
            var sc = 0.0;
            if (s.a < nearStart) {
                sc = (nearStart - s.a) / nearSpan;
            } else if (s.a > farStart) {
                sc = (s.a - farStart) / farSpan;
            }
            sc = clamp(sc, 0.0, 1.0) * maxCoc;
            let w = smoothstep(rad - 1.4, rad + 1.4, sc);
            acc = acc + s.rgb * w;
            wsum = wsum + w;
        }
        col = acc / wsum;
    }

    // --- Thresholded two-scale bloom: ring-sampled for smooth circular bokeh (no rosettes)
    let spx = res.y / 1080.0;
    var bloom = softBloom(base.rgb, 1.05, 0.55) * 1.3;
    for (var i = 0; i < 8; i = i + 1) {
        let ang = f32(i) * 0.785398 + 0.2;
        let off = vec2<f32>(cos(ang), sin(ang)) * (4.5 * spx) / res;
        bloom = bloom + softBloom(tap(uv + off).rgb, 1.05, 0.55) * 1.15;
    }
    for (var i = 0; i < 10; i = i + 1) {
        let ang = f32(i) * 0.628319 + 0.6;
        let off = vec2<f32>(cos(ang), sin(ang)) * (8.0 * spx) / res;
        bloom = bloom + softBloom(tap(uv + off).rgb, 1.05, 0.55) * 0.85;
    }
    for (var i = 0; i < 16; i = i + 1) {
        let ang = f32(i) * 0.392699 + 1.1;
        let off = vec2<f32>(cos(ang), sin(ang)) * (14.0 * spx) / res;
        bloom = bloom + softBloom(tap(uv + off).rgb, 1.05, 0.55) * 0.60;
    }
    bloom = bloom / 28.6;
    var tight = softBloom(base.rgb, 1.65, 0.8) * 1.2;
    for (var i = 0; i < 8; i = i + 1) {
        let ang = f32(i) * 0.785398 + 0.35;
        let off = vec2<f32>(cos(ang), sin(ang)) * (4.0 * spx) / res;
        tight = tight + softBloom(tap(uv + off).rgb, 1.65, 0.8);
    }
    tight = tight / 9.2;
    let bloomStr = 0.28 + 0.10 * combo + 0.50 * flash + 0.45 * resFlash + 0.42 * winGlow + 0.16 * burst;
    col = col + (bloom * 0.95 + tight * 0.35) * bloomStr * vec3<f32>(1.0, 0.97, 0.92);
    // warm halation on highlights
    col = col + bloom.r * bloomStr * vec3<f32>(0.14, 0.02, -0.05);

    // --- Subtle chromatic aberration
    let dir = uv - vec2<f32>(0.5);
    let caAmt = 0.0009 + 0.0012 * dot(dir, dir);
    let rS = tap(uv + dir * caAmt).r;
    let bS = tap(uv - dir * caAmt).b;
    col.r = mix(col.r, rS, 0.55);
    col.b = mix(col.b, bS, 0.55);

    // --- ACES filmic warm grade + split tone
    col = col * vec3<f32>(1.07, 1.0, 0.91);
    col = col * (0.94 + 0.06 * mood + 0.05 * resFlash);
    col = aces(col * 1.06);
    col = pow(col, vec3<f32>(1.0 / 2.2));
    let l2 = luminance(col);
    let shadowW = 1.0 - smoothstep(0.0, 0.45, l2);
    let hiW = smoothstep(0.50, 1.0, l2);
    col = col + vec3<f32>(-0.006, 0.004, 0.014) * shadowW;
    col = col + vec3<f32>(0.022, 0.010, -0.012) * hiW;
    // gentle contrast + saturation
    col = mix(vec3<f32>(luminance(col)), col, 1.08);
    col = col * (1.0 - 0.20) + (col * col * (vec3<f32>(3.0) - 2.0 * col)) * 0.20;

    // --- Event flashes & tints
    if (flash > 0.001) {
        col = col + vec3<f32>(1.0, 0.86, 0.66) * flash * 0.15;
        col = col * (1.0 + 0.04 * flash);
    }
    if (resFlash > 0.001) {
        col = col + vec3<f32>(1.0, 0.78, 0.34) * resFlash * 0.075;
        col = mix(col, col * vec3<f32>(1.13, 1.03, 0.84) + vec3<f32>(0.02, 0.012, 0.0), clamp(resFlash * 0.55, 0.0, 0.55));
    }
    if (burst > 0.001) {
        col = mix(col, col * vec3<f32>(0.86, 0.98, 1.13) + vec3<f32>(0.0, 0.010, 0.022), 0.55 * burst);
    }
    if (winGlow > 0.001) {
        col = col + vec3<f32>(1.0, 0.82, 0.45) * winGlow * 0.05;
        col = mix(col, col * vec3<f32>(1.06, 1.01, 0.92), winGlow * 0.55);
    }
    if (wrong > 0.001) {
        let wl = luminance(col);
        col = mix(col, vec3<f32>(wl) * vec3<f32>(1.18, 0.74, 0.72), clamp(wrong * 0.38, 0.0, 0.42));
        let wdv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
        let we = smoothstep(0.26, 0.78, wdv);
        col = col * mix(1.0, 0.72, we * wrong) + vec3<f32>(0.10, 0.0, 0.0) * we * wrong;
    }

    // --- Danger: exposure dip, slight drain, tightening vignette
    col = col * (1.0 - 0.07 * danger);
    let dl = luminance(col);
    col = mix(col, vec3<f32>(dl, dl, dl), 0.12 * danger);
    let vig = clamp(0.28 + 0.34 * danger - 0.05 * winGlow, 0.0, 0.80);
    let dv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
    let v = 1.0 - smoothstep(0.30, 0.82, dv);
    col = col * mix(1.0, v, vig);
    col = mix(col, col * vec3<f32>(1.0, 0.82, 0.78), danger * (1.0 - v) * 0.8);

    // --- Fine film grain + dither
    let n = hash2(in.pos.xy + vec2<f32>(time * 17.0, time * 9.0)) - 0.5;
    let g2 = hash2(in.pos.xy * 1.9 + vec2<f32>(4.0, 9.0)) - 0.5;
    let dth = (hash2(in.pos.xy + vec2<f32>(0.37, 0.71)) - 0.5) / 255.0;
    col = col + vec3<f32>(n * 0.020 + g2 * 0.004 + dth);

    col = clamp(col, vec3<f32>(0.0), vec3<f32>(1.0));
    return vec4<f32>(col, 1.0);
}
