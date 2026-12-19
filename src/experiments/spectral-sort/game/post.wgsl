// Spectral Sort — game post pass (WGSL).
// Input: HDR scene texture (rgb = radiance, a = ray distance).
// Look 02 "Moonlit Victorian Séance" (v6 film pass):
//  - Photographic focus-plane depth of field centered on the ghost / lead
//    spirits: in-focus emitters and orb arc stay sharp, the front table edge
//    and far room fall off subtly into highlight-weighted, per-pixel-rotated
//    creamy bokeh; blurred regions keep a whisper of cool tonal separation.
//  - Depth-based cool moonlit haze only on the far background (scene depth
//    past the table/orb focal band; aspect-aware so portrait cameras match),
//    leaving the focal table, orbs, ghost and cloche crisp and unlifted.
//  - Higher-threshold multi-scale bloom (tight core + mid halo + two-ring
//    wide halo + restrained warm/cool halation + thin anamorphic streak +
//    soft vertical star glints on the hottest candle/ghost/sigil points),
//    driven by combo / flash / resFlash / winGlow / burst / ghostPop.
//  - Corner-weighted chromatic aberration that pulses wider on cue flashes
//    (edges only; center stays crisp), zero extra taps for the pulse.
//  - Filmic ACES tonemap, deeper S-curve toe, richer saturation, and a
//    Moonlit Séance split-tone: cold indigo/teal shadows against warm
//    amber/gold candle highlights. Hand-tuned 12 chapter grades keyed by
//    h10.z (0 = flagship cold moon + warm gold; 1-11 distinct moods).
//  - Optical lens vignette (tightens with danger) + crimson edge pulse on
//    candle loss, soft frame falloff, luma-weighted fine 35mm grain + dither.
// Quality tiers from UBO h10.w (byte offset 172, 0..1 or <=0 -> 1.0):
//   q >= 0.85: full path (3 base/CA + 24 DOF + 8 tight + 10 mid + 12 wide +
//              8 streak = 65 taps; vertical star glint reuses the vertical
//              tight-ring taps, zero extra fetches)
//   q <  0.85: 3 + 16 DOF + 6 tight + 8 mid + 8 wide + 6 streak = 47 taps
//   q <  0.65: 3 + 12 DOF + 4 tight + 6 mid + 6 wide + 4 streak = 35 taps
//   q <  0.45: 3 +  8 DOF + 2 tight + 4 mid + 4 wide + 2 streak = 23 taps
//   All tiers renormalize kernel weights so brightness/bokeh balance holds.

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

fn vnoise(p: vec2<f32>) -> f32 {
    let i = floor(p);
    let f = fract(p);
    let u = f * f * (vec2<f32>(3.0) - 2.0 * f);
    let a = hash2(i);
    let b = hash2(i + vec2<f32>(1.0, 0.0));
    let c = hash2(i + vec2<f32>(0.0, 1.0));
    let d = hash2(i + vec2<f32>(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

fn luminance(c: vec3<f32>) -> f32 {
    return dot(c, vec3<f32>(0.2126, 0.7152, 0.0722));
}

fn aces(x: vec3<f32>) -> vec3<f32> {
    let a = 2.51;
    let b = 0.03;
    let c = 2.43;
    let d = 0.59;
    let e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3<f32>(0.0), vec3<f32>(1.0));
}

fn toSRGB(c: vec3<f32>) -> vec3<f32> {
    let lo = c * 12.92;
    let hi = 1.055 * pow(max(c, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.4)) - 0.055;
    return select(lo, hi, c > vec3<f32>(0.0031308));
}

struct ChapGrade {
    bloom: vec3<f32>,
    shadow: vec3<f32>,
    high: vec3<f32>,
    wb: vec3<f32>,
    haze: vec3<f32>,
    sat: f32,
    expo: f32,
    contrast: f32,
};

// Per-chapter film grades (12 chapters keyed by h10.z). Chapter 0 is the
// flagship Moonlit Victorian Séance: cold indigo/teal shadows against warm
// amber/gold candle highlights. Chapters 1-11 keep the same moonlit film
// family but each carries a distinct mood: linear white-balance bias, bloom
// tint, far-haze tint, split-tone shadows/highlights, saturation and contrast.
fn chapterGrade(ch: i32) -> ChapGrade {
    var g: ChapGrade;
    // ch 0 — Moonlit Victorian Séance (flagship): cold moon + warm gold
    g.bloom = vec3<f32>(1.00, 0.97, 0.90);
    g.shadow = vec3<f32>(-0.010, 0.012, 0.038);
    g.high = vec3<f32>(0.040, 0.022, -0.024);
    g.wb = vec3<f32>(1.02, 1.00, 0.975);
    g.haze = vec3<f32>(0.030, 0.062, 0.115);
    g.sat = 0.06;
    g.expo = 0.0;
    g.contrast = 0.03;
    if (ch == 1) {
        // The Conservatory — emerald moon glasshouse
        g.bloom = vec3<f32>(0.84, 1.06, 0.94);
        g.shadow = vec3<f32>(-0.014, 0.028, 0.010);
        g.high = vec3<f32>(0.004, 0.038, 0.016);
        g.wb = vec3<f32>(0.94, 1.04, 0.99);
        g.haze = vec3<f32>(0.022, 0.075, 0.060);
        g.sat = 0.04;
        g.expo = 0.0;
        g.contrast = 0.02;
    } else if (ch == 2) {
        // The Library — amber lamplight, deep teal shadow
        g.bloom = vec3<f32>(1.10, 1.00, 0.72);
        g.shadow = vec3<f32>(-0.014, 0.014, 0.028);
        g.high = vec3<f32>(0.050, 0.030, -0.026);
        g.wb = vec3<f32>(1.05, 1.00, 0.90);
        g.haze = vec3<f32>(0.025, 0.060, 0.095);
        g.sat = 0.06;
        g.expo = -0.01;
        g.contrast = 0.03;
    } else if (ch == 3) {
        // The Ballroom — dusty rose and plum
        g.bloom = vec3<f32>(1.13, 0.82, 0.96);
        g.shadow = vec3<f32>(0.016, 0.000, 0.036);
        g.high = vec3<f32>(0.052, 0.010, 0.034);
        g.wb = vec3<f32>(1.06, 0.95, 1.00);
        g.haze = vec3<f32>(0.075, 0.040, 0.080);
        g.sat = 0.04;
        g.expo = 0.0;
        g.contrast = 0.02;
    } else if (ch == 4) {
        // The Chapel — ivory and moonlit sapphire
        g.bloom = vec3<f32>(0.86, 0.96, 1.14);
        g.shadow = vec3<f32>(-0.012, 0.010, 0.040);
        g.high = vec3<f32>(0.016, 0.026, 0.044);
        g.wb = vec3<f32>(0.93, 0.99, 1.08);
        g.haze = vec3<f32>(0.035, 0.060, 0.130);
        g.sat = 0.0;
        g.expo = 0.0;
        g.contrast = 0.02;
    } else if (ch == 5) {
        // The Nursery — soft mint pastel
        g.bloom = vec3<f32>(0.88, 1.08, 0.96);
        g.shadow = vec3<f32>(-0.010, 0.024, 0.018);
        g.high = vec3<f32>(0.004, 0.034, 0.022);
        g.wb = vec3<f32>(0.96, 1.05, 0.99);
        g.haze = vec3<f32>(0.035, 0.075, 0.075);
        g.sat = 0.0;
        g.expo = 0.03;
        g.contrast = -0.01;
    } else if (ch == 6) {
        // The Observatory — deep indigo and starlight gold
        g.bloom = vec3<f32>(0.82, 0.84, 1.18);
        g.shadow = vec3<f32>(-0.012, 0.006, 0.044);
        g.high = vec3<f32>(0.050, 0.034, -0.018);
        g.wb = vec3<f32>(0.92, 0.93, 1.09);
        g.haze = vec3<f32>(0.030, 0.045, 0.135);
        g.sat = 0.08;
        g.expo = -0.02;
        g.contrast = 0.03;
    } else if (ch == 7) {
        // The Parlor — burgundy and candle rose
        g.bloom = vec3<f32>(1.15, 0.82, 0.86);
        g.shadow = vec3<f32>(0.022, 0.002, 0.018);
        g.high = vec3<f32>(0.056, 0.014, 0.004);
        g.wb = vec3<f32>(1.08, 0.92, 0.92);
        g.haze = vec3<f32>(0.070, 0.030, 0.045);
        g.sat = 0.05;
        g.expo = -0.01;
        g.contrast = 0.03;
    } else if (ch == 8) {
        // The Cellar — ember hearth orange
        g.bloom = vec3<f32>(1.17, 0.86, 0.66);
        g.shadow = vec3<f32>(0.020, 0.008, 0.002);
        g.high = vec3<f32>(0.064, 0.028, -0.036);
        g.wb = vec3<f32>(1.10, 0.95, 0.82);
        g.haze = vec3<f32>(0.080, 0.045, 0.020);
        g.sat = 0.07;
        g.expo = -0.01;
        g.contrast = 0.04;
    } else if (ch == 9) {
        // The Gallery — platinum silver monochrome
        g.bloom = vec3<f32>(0.97, 0.99, 1.05);
        g.shadow = vec3<f32>(-0.010, 0.002, 0.018);
        g.high = vec3<f32>(0.018, 0.020, 0.026);
        g.wb = vec3<f32>(0.98, 1.00, 1.04);
        g.haze = vec3<f32>(0.050, 0.055, 0.065);
        g.sat = -0.50;
        g.expo = 0.0;
        g.contrast = 0.05;
    } else if (ch == 10) {
        // The Bell Tower — bronze and cold cyan relay
        g.bloom = vec3<f32>(1.05, 0.99, 0.86);
        g.shadow = vec3<f32>(-0.014, 0.028, 0.040);
        g.high = vec3<f32>(0.060, 0.028, -0.020);
        g.wb = vec3<f32>(1.02, 0.97, 0.93);
        g.haze = vec3<f32>(0.025, 0.070, 0.105);
        g.sat = 0.06;
        g.expo = -0.01;
        g.contrast = 0.03;
    } else if (ch == 11) {
        // The Hollow Hour — eclipse violet and gold
        g.bloom = vec3<f32>(0.84, 0.80, 1.18);
        g.shadow = vec3<f32>(0.010, -0.004, 0.046);
        g.high = vec3<f32>(0.060, 0.034, -0.020);
        g.wb = vec3<f32>(0.93, 0.89, 1.11);
        g.haze = vec3<f32>(0.060, 0.035, 0.130);
        g.sat = 0.07;
        g.expo = -0.02;
        g.contrast = 0.04;
    }
    return g;
}

// Signed circle of confusion in pixels (<0 foreground, >0 background).
// Focus band covers emitters + leads + ghost; far ramp is soft near the rail
// and steep for the room so the backdrop melts without touching the orbs.
fn cocAt(d: f32, ns: f32, nsp: f32, fs: f32, fsp: f32, mn: f32, mf: f32) -> f32 {
    if (d < ns) {
        let t = clamp((ns - d) / nsp, 0.0, 1.0);
        return -(t * t) * mn;
    }
    if (d > fs) {
        let t = clamp((d - fs) / fsp, 0.0, 1.0);
        return (t * t) * mf;
    }
    return 0.0;
}

// Subtle lens foreground melt at the very bottom of the landscape frame
// (front table edge / reflections below the emitter arc).
fn bottomCoc(py: f32, land: f32, maxBottom: f32) -> f32 {
    let bt = smoothstep(0.84, 1.06, py) * land;
    return -bt * bt * maxBottom;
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
    let ghostPop = clamp(F.h5.z, 0.0, 1.0);
    let wrong = clamp(F.h6.w, 0.0, 1.0);
    let winGlow = clamp(F.h8.z, 0.0, 1.0);
    let resFlash = clamp(F.h10.x, 0.0, 1.0);
    let burst = clamp(F.h10.y, 0.0, 1.0);
    // Chapter palette index from F.h10.z (halves); bad values fall back to 0.
    var chap = 0;
    let chapRaw = F.h10.z;
    if (chapRaw >= 0.0 && chapRaw <= 11.0) {
        let ci = i32(chapRaw + 0.5);
        if (chapRaw == f32(ci)) { chap = ci; }
    }
    let cg = chapterGrade(chap);

    // Quality tier from UBO h10.w (byte offset 172; FxaaDpiV5 writes
    // this.quality). <= 0 means full quality for legacy callers/previews.
    var q = F.h10.w;
    if (q <= 0.0) { q = 1.0; }
    if (q > 1.0) { q = 1.0; }
    var dofN: i32 = 24;
    var tightN: i32 = 8;
    var midN: i32 = 10;
    var wideN: i32 = 12;
    var streakPairs: i32 = 4;
    if (q < 0.45) { dofN = 8; tightN = 2; midN = 4; wideN = 4; streakPairs = 1; }
    else if (q < 0.65) { dofN = 12; tightN = 4; midN = 6; wideN = 6; streakPairs = 2; }
    else if (q < 0.85) { dofN = 16; tightN = 6; midN = 8; wideN = 8; streakPairs = 3; }

    let land = smoothstep(0.95, 1.35, aspect);
    let focus = mix(6.05, 4.02, land);
    let nearStart = focus - mix(0.62, 1.06, land);
    let farStart = focus + mix(0.56, 0.53, land);
    let nearSpan = mix(1.10, 0.55, land);
    let farSpan = mix(2.70, 3.40, land);
    // Photographic sharpness: subtle lens falloff, never dreamy/soft.
    let maxNear = clamp(res.y * 0.008, 4.0, 10.0);
    let maxFar = clamp(res.y * 0.028, 14.0, 28.0);
    let maxBottom = clamp(res.y * 0.007, 2.0, 8.0);

    // Cue-reactive chromatic energy (edges only, no extra taps: folded into
    // the existing R/B radial offsets; center/playfield stays crisp).
    let elecCA = clamp(0.55 * flash + 0.80 * resFlash + 0.60 * burst + 0.50 * ghostPop + 0.85 * wrong, 0.0, 1.8);

    // --- Base taps: natural corner-weighted chromatic aberration (radial R/B
    // scaling, near-zero at center, strongest in the corners), widening on
    // cue flashes. The green channel holds lens center; depth comes from the
    // unshifted sample.
    let dir = uv - vec2<f32>(0.5);
    let r2n = clamp(dot(dir, dir) * 2.0, 0.0, 1.0);
    let caAmt = 0.00028 + (0.0020 + 0.0022 * elecCA + 0.0005 * combo) * r2n * r2n;
    let base0 = tap(uv);
    let baseR = tap(uv + dir * caAmt);
    let baseB = tap(uv - dir * caAmt);
    let base = vec4<f32>(baseR.r, base0.g, baseB.b, base0.a);
    let centerDepth = base0.a;

    var cocC = cocAt(centerDepth, nearStart, nearSpan, farStart, farSpan, maxNear, maxFar);
    if (centerDepth < farStart) {
        let bc = bottomCoc(uv.y, land, maxBottom);
        if (bc < cocC) { cocC = bc; }
    }

    // --- Creamy depth of field (highlight-weighted soft bokeh gather)
    var col = base.rgb;
    let radC = abs(cocC);
    if (radC > 0.35) {
        let ign = fract(52.9829189 * fract(dot(in.pos.xy, vec2<f32>(0.06711056, 0.00583715))));
        let rot = ign * 6.2831853;
        // Highlight-weighted gather: bright practicals resolve into creamy,
        // round bokeh discs while the dark room softens evenly.
        let baseHw = 1.0 + 1.15 * smoothstep(0.40, 1.90, luminance(base.rgb));
        var acc = base.rgb * baseHw;
        var wsum = baseHw;
        for (var i = 0; i < dofN; i = i + 1) {
            let ft = (f32(i) + 0.5) / f32(dofN);
            let ang = f32(i) * 2.39996323 + rot;
            let rad = sqrt(ft) * radC;
            let off = vec2<f32>(cos(ang), sin(ang)) * rad / res;
            let suv = uv + off;
            let s = tap(suv);
            var sc = cocAt(s.a, nearStart, nearSpan, farStart, farSpan, maxNear, maxFar);
            if (s.a < farStart) {
                let sbc = bottomCoc(suv.y, land, maxBottom);
                if (sbc < sc) { sc = sbc; }
            }
            // A sample contributes only by its own blur radius: sharp
            // foreground stays crisp against bokeh (no halos / rosettes).
            let cov = smoothstep(rad - 1.0, rad + 1.0, abs(sc));
            // Smooth triangular disc kernel -> creamy, rim-free falloff.
            // Count-scaled weight keeps kernel balance constant across tiers.
            let k = (1.0 - ft) * cov * (24.0 / f32(dofN));
            let hw = 1.0 + 1.15 * smoothstep(0.40, 1.90, luminance(s.rgb));
            let w = k * hw;
            acc = acc + s.rgb * w;
            wsum = wsum + w;
        }
        col = acc / wsum;
        // Whisper of tonal separation inside blurred regions only (in-focus
        // ghost / leads / emitters / HUD never receive it): cool far room,
        // slightly deeper warm foreground; no haze/lift over image detail.
        if (centerDepth > farStart) {
            let farD = smoothstep(farStart, farStart + farSpan * 0.9, centerDepth);
            col = mix(col, col * vec3<f32>(0.90, 0.97, 1.08), farD * 0.34);
        } else if (centerDepth < nearStart) {
            let nearD = 1.0 - smoothstep(nearStart - nearSpan, nearStart, centerDepth);
            col = col * mix(1.0, 0.92, nearD * 0.45);
        }
    }

    // --- Depth-based moonlit haze: only the far background past the focal
    // table / orb / ghost band (aspect-aware depth window so portrait cameras
    // match). Blends toward cool indigo-teal mist; focal subjects untouched.
    let hazeStart = mix(8.2, 6.5, land);
    let hazeEnd = mix(13.2, 12.2, land);
    let hazeT = smoothstep(hazeStart, hazeEnd, centerDepth);
    if (hazeT > 0.001) {
        let hl = min(luminance(col), 1.6);
        let mist = col * vec3<f32>(0.47, 0.73, 1.17) + cg.haze * (0.34 + 0.48 * hl) * (0.72 + 0.20 * mood);
        col = mix(col, mist, hazeT * 0.66);
    }

    // --- Thresholded multi-scale bloom:
    //     tight core + mid halo + two-ring wide halo + streak + star glint
    let ry = res.y;

    // Tight core (candle / ghost / orb speculars) — higher threshold keeps
    // flat table/ghost mids clean while hot cores still bloom. The ring is
    // phase-aligned so samples 0 and tightN/2 sit exactly above/below the
    // pixel; their hot cores also feed the vertical star glint for free
    // (no extra texture fetches).
    var tight = softBloom(base.rgb, 0.96, 0.50);
    var vglint = vec3<f32>(0.0);
    for (var i = 0; i < tightN; i = i + 1) {
        let ang = f32(i) * 6.2831853 / f32(tightN) + 1.5707963;
        let off = vec2<f32>(cos(ang), sin(ang)) * (0.0052 * ry) / res;
        let s = tap(uv + off);
        tight = tight + softBloom(s.rgb, 0.96, 0.50) * 0.85;
        if (i == 0 || i == tightN / 2) {
            vglint = vglint + softBloom(s.rgb, 1.16, 0.34) * 0.90;
        }
    }
    tight = tight / (1.0 + 0.85 * f32(tightN));
    // Soft vertical star-ray core (combined with horizontal streak = cross)
    let glint = (softBloom(base.rgb, 1.16, 0.34) + vglint) / 2.8;

    // Mid halo (tighter threshold/knee: controlled glow, no table veil)
    var mid = softBloom(base.rgb, 0.84, 0.42) * 0.8;
    for (var i = 0; i < midN; i = i + 1) {
        let ang = f32(i) * 6.2831853 / f32(midN) + 0.6;
        let off = vec2<f32>(cos(ang), sin(ang)) * (0.0140 * ry) / res;
        mid = mid + softBloom(tap(uv + off).rgb, 0.84, 0.42);
    }
    mid = mid / (0.8 + f32(midN));

    // Wide soft halo: wideN taps split across two concentric rings (half inner
    // at 0.026 ry + half outer at 0.046 ry), threshold tight so only hot
    // candle/ghost cores bloom; weights renormalize per tier.
    var wide = softBloom(base.rgb, 0.74, 0.34) * 0.6;
    let wideIn = wideN / 2;
    let wideOut = wideN - wideIn;
    for (var i = 0; i < wideN; i = i + 1) {
        let inner = i < wideIn;
        let ang = select(
            f32(i - wideIn) * 6.2831853 / f32(wideOut) + 1.628599,
            f32(i) * 6.2831853 / f32(wideIn) + 1.1,
            inner);
        let wr = select(0.046, 0.026, inner) * ry;
        let off = vec2<f32>(cos(ang), sin(ang)) * wr / res;
        wide = wide + softBloom(tap(uv + off).rgb, 0.74, 0.34);
    }
    wide = wide / (0.6 + f32(wideN));

    // Restrained anamorphic horizontal streak on candle / ghost highlights:
    // mirrored pairs along the lens axis, count-tiered + normalized.
    var streak = softBloom(base.rgb, 1.00, 0.44);
    var srad = array<f32, 4>(0.0045, 0.0115, 0.020, 0.028);
    var swt = array<f32, 4>(0.90, 0.72, 0.50, 0.32);
    var ssum: f32 = 1.0;
    for (var i = 0; i < streakPairs; i = i + 1) {
        let sx = srad[i] * ry;
        let wt = swt[i];
        streak = streak + softBloom(tap(uv + vec2<f32>(sx / res.x, 0.0)).rgb, 1.00, 0.44) * wt;
        streak = streak + softBloom(tap(uv - vec2<f32>(sx / res.x, 0.0)).rgb, 1.00, 0.44) * wt;
        ssum = ssum + wt * 2.0;
    }
    streak = streak / ssum;

    // Cue-reactive spectral energy (zero when calm).
    let elec = clamp(0.45 * flash + 0.70 * resFlash + 0.55 * burst + 0.45 * ghostPop + 0.14 * combo, 0.0, 1.25);
    let bloomStr = 0.30 + 0.12 * combo + 0.62 * flash + 0.55 * resFlash + 0.52 * winGlow + 0.30 * burst + 0.24 * ghostPop;
    let glow = (tight * 0.46 + mid * 0.30 + wide * 0.24) * bloomStr * cg.bloom;
    col = col + glow;
    // electric spectral bloom on pops / resonant / burst / ghost manifest:
    // cool cyan-violet lift drawn from the hottest cores (never a veil)
    col = col + (tight * 0.12 + mid * 0.05) * elec * vec3<f32>(0.30, 0.63, 1.15);
    // filmic halation around strong highlights: warm amber on candle cores,
    // cool blue around moon/ghost/spectral cores (no foggy veil)
    let haloR = wide.r * 0.80 + mid.r * 0.14;
    let haloB = wide.b * 0.80 + mid.b * 0.14;
    col = col + vec3<f32>(haloR) * bloomStr * vec3<f32>(0.15, 0.046, 0.004);
    col = col + vec3<f32>(haloB) * bloomStr * (0.50 + 0.35 * elec) * vec3<f32>(0.012, 0.040, 0.100);
    // anamorphic streak (cool lens coating, picks up electric violet on cues)
    let streakStr = 0.72 + 0.10 * combo + 0.58 * flash + 0.60 * resFlash + 0.50 * winGlow + 0.45 * burst + 0.32 * ghostPop;
    let streakLum = dot(streak, vec3<f32>(0.2126, 0.7152, 0.0722));
    let streakTint = mix(
        vec3<f32>(0.44, 0.72, 1.00) * mix(vec3<f32>(1.0), cg.bloom, 0.14),
        vec3<f32>(0.64, 0.56, 1.08),
        clamp(0.45 * burst + 0.30 * ghostPop + 0.25 * resFlash, 0.0, 0.75));
    col = col + vec3<f32>(streakLum) * streakTint * streakStr * 0.42;
    // soft star glint: warm-white on candle sparks, cool spectral on cues
    let glintStr = 0.55 + 0.25 * combo + 0.65 * ghostPop + 0.55 * resFlash + 0.45 * flash + 0.40 * burst;
    let glintLum = dot(glint, vec3<f32>(0.2126, 0.7152, 0.0722));
    let glintTint = mix(
        vec3<f32>(1.0, 0.91, 0.76),
        vec3<f32>(0.62, 0.84, 1.18),
        clamp(0.28 * elec, 0.0, 0.68));
    col = col + vec3<f32>(glintLum) * glintTint * glintStr * 0.56;

    // --- Filmic tonemap: balanced exposure, slightly cool WB (warmth lives in
    //     the candles + highlight grade), clean ACES highlight shoulder.
    col = col * vec3<f32>(0.985, 0.990, 1.010) * cg.wb;
    let expo = 0.905 + 0.06 * mood + 0.035 * resFlash + 0.012 * ghostPop + cg.expo;
    col = col * expo;
    var tm = aces(col * 1.06);
    // gentle highlight rolloff toward luminous film white (keeps hue, avoids clipping neon)
    let tl = luminance(tm);
    tm = mix(tm, vec3<f32>(tl) + (tm - vec3<f32>(tl)) * 0.86, smoothstep(0.68, 1.0, tl) * 0.68);
    col = toSRGB(tm);

    // --- Display-space film finish: deeper S-curve, richer saturation, and
    //     the Moonlit Séance split-tone.
    let scMix = clamp(0.44 + cg.contrast, 0.10, 0.60);
    col = mix(col, col * col * (vec3<f32>(3.0) - 2.0 * col), scMix);
    // deepen the toe gently (keeps rich detail, pure black stays black)
    let lToe = luminance(col);
    col = max(col - vec3<f32>(0.020) * (1.0 - smoothstep(0.0, 0.22, lToe)), vec3<f32>(0.0));
    // saturation (+ chapter trim)
    let lSat = luminance(col);
    col = mix(vec3<f32>(lSat), col, 1.17 + cg.sat);

    let l2 = luminance(col);
    // cool indigo/teal shadows into the lacquer midtones (multiplicative so
    // pure black never lifts; fades out before candle / orb / gold highlights)
    let shW = 1.0 - smoothstep(0.04, 0.58, l2);
    let coolTint = mix(vec3<f32>(1.0), vec3<f32>(0.64, 0.87, 1.22), shW * 0.88);
    col = col * coolTint;
    // warm amber/gold candle highlights
    let hiW = smoothstep(0.44, 0.98, l2);
    col = col * mix(vec3<f32>(1.0), vec3<f32>(1.10, 1.00, 0.84), hiW * 0.92);
    col = col + cg.high * hiW * 0.92;
    // chapter split-tone shadow tint (fades out of pure black, avoids muddy lift)
    let cshW = (1.0 - smoothstep(0.03, 0.56, l2)) * smoothstep(0.02, 0.14, l2);
    col = col + cg.shadow * cshW * 0.80;

    // --- Event flashes & tints (clean when calm; never a flashbang)
    if (flash > 0.001) {
        col = col + vec3<f32>(1.0, 0.84, 0.62) * flash * 0.065;
        col = col * (1.0 + 0.035 * flash);
    }
    if (resFlash > 0.001) {
        let rs = clamp(resFlash, 0.0, 1.0);
        col = col + vec3<f32>(1.0, 0.80, 0.40) * rs * 0.045;
        col = mix(col, col * vec3<f32>(1.10, 1.05, 0.94) + vec3<f32>(0.016, 0.010, 0.0), rs * 0.45);
        let rdv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
        let re = smoothstep(0.34, 0.82, rdv);
        col = col + vec3<f32>(0.04, 0.12, 0.24) * re * rs * 0.26;
    }
    if (burst > 0.001) {
        let bdv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
        let be = smoothstep(0.30, 0.84, bdv);
        col = mix(col, col * vec3<f32>(0.88, 0.98, 1.14) + vec3<f32>(0.0, 0.010, 0.024), 0.45 * burst);
        col = col + vec3<f32>(0.05, 0.14, 0.26) * be * burst * 0.30;
    }
    if (ghostPop > 0.001) {
        col = mix(col, col * vec3<f32>(0.94, 1.00, 1.10) + vec3<f32>(0.0, 0.006, 0.018), 0.35 * ghostPop);
        col = col + vec3<f32>(0.05, 0.10, 0.16) * ghostPop * 0.12;
    }
    if (winGlow > 0.001) {
        col = col + vec3<f32>(1.0, 0.84, 0.50) * winGlow * 0.040;
        col = mix(col, col * vec3<f32>(1.08, 1.02, 0.90), winGlow * 0.50);
    }
    if (wrong > 0.001) {
        let wdv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
        let we = smoothstep(0.26, 0.80, wdv);
        let wl = luminance(col);
        col = mix(col, vec3<f32>(wl) * vec3<f32>(1.10, 0.84, 0.80), clamp(wrong * 0.30, 0.0, 0.34));
        col = mix(col, col * vec3<f32>(1.18, 0.62, 0.56) + vec3<f32>(0.045, 0.0, 0.0), clamp(we * wrong * 0.80, 0.0, 0.80));
    }

    // --- Lens vignette + cinema frame falloff + candle-loss crimson pulse
    let dv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
    let vedge = smoothstep(0.30, 0.86, dv);
    let vig = clamp(0.38 + 0.28 * danger - 0.06 * winGlow, 0.0, 0.85);
    col = col * (1.0 - vig * vedge * (0.80 + 0.20 * vedge));
    // subtle cinema framing: gentle falloff at top/bottom edges, stronger in corners
    let tbed = smoothstep(0.72, 1.06, abs(uv.y * 2.0 - 1.0));
    let sidef = smoothstep(0.58, 1.0, abs(uv.x * 2.0 - 1.0));
    let frameDark = 0.14 * tbed * (0.72 + 0.28 * sidef);
    col = col * (1.0 - frameDark);
    // danger: breathing crimson edge pulse only (center/playfield untouched)
    if (danger > 0.001) {
        let dPulse = danger * (0.78 + 0.22 * sin(time * 4.2 + 0.6));
        let dV = smoothstep(0.26, 0.80, dv);
        let dEdge = dV * dPulse;
        let dl = luminance(col);
        col = mix(col, vec3<f32>(dl), 0.08 * danger);
        col = col * (1.0 - 0.08 * danger);
        col = mix(col, col * vec3<f32>(1.30, 0.44, 0.38) + vec3<f32>(0.075, 0.0, 0.005), clamp(dEdge * 1.15, 0.0, 0.95));
    }

    // --- Fine 35mm grain (luma-weighted, film cadence) + triangular dither
    let tf = floor(time * 18.0);
    let gp = in.pos.xy;
    let gseed = vec2<f32>(tf * 13.73, tf * 7.31);
    let fine = (hash2(gp + gseed) + hash2(gp * 1.07 + vec2<f32>(19.3, 41.1) + gseed * 1.9)) - 1.0;
    let coarse = vnoise(gp * 0.54 + vec2<f32>(tf * 5.3, tf * 3.1)) - 0.5;
    let gl = luminance(col);
    let gsh = smoothstep(0.012, 0.14, gl);
    let ghl = 1.0 - 0.55 * smoothstep(0.65, 0.98, gl);
    let gw = gsh * ghl;
    let grain = (fine * 0.56 + coarse * 0.44) * 0.040 * gw;
    col = col + vec3<f32>(grain);
    let dth = (hash2(in.pos.xy + vec2<f32>(0.37, 0.71)) + hash2(in.pos.xy + vec2<f32>(11.3, 5.9)) - 1.0) / 255.0;
    col = col + vec3<f32>(dth);

    col = clamp(col, vec3<f32>(0.0), vec3<f32>(1.0));
    return vec4<f32>(col, 1.0);
}
