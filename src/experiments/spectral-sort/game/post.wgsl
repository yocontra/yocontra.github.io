// Spectral Sort — game post pass (WGSL).
// Input: HDR scene texture (rgb = radiance, a = ray distance).
// Look 01 v5 cinematic film pipeline (crisp pass):
//  - Photographic focus-plane depth of field centered on the ghost / lead
//    spirits: in-focus emitters and orb arc stay sharp, the front table edge
//    and far room fall off subtly into highlight-weighted, per-pixel-rotated
//    creamy bokeh; blurred regions keep only a whisper of cool tonal separation
//    (no multiplicative haze veil).
//  - Higher-threshold multi-scale bloom: tight core + mid halo + restrained
//    two-ring wide halo + thin cool anamorphic streak on candle/ghost
//    highlights, plus creamy warm halation; all driven by combo / flash /
//    resFlash / winGlow / burst. No foggy wide veil over table/ghost mids.
//  - Gentle corner-weighted chromatic aberration (lens radial scaling).
//  - Filmic ACES tonemap with controlled shoulder, slightly lower exposure and
//    deeper S-curve: rich mahogany shadows, cool-ink/moonlit shadow split-tone
//    against warm gold highlights, refined per-chapter grades (chapter 0 =
//    Look 01 gold; chapters 1-11 distinct and moodier).
//  - Optical lens vignette (tightens with danger) + letterbox-less top/bottom
//    frame falloff, luma-weighted fine 35mm grain at film cadence + dither.
// Quality tiers from UBO h10.w (byte offset 172, 0..1 or <=0 -> 1.0):
//   q >= 0.85: full path (worst-case 3 base/CA + 24 DOF + 8 tight + 10 mid +
//              12 wide + 8 streak = 65 taps)
//   q <  0.85: 16 DOF, mid 8, wide 8, streak 3 pairs (49 taps)
//   q <  0.65: 12 DOF, mid 6, wide 6, streak 2 pairs (39 taps)
//   q <  0.45:  8 DOF, mid 4, wide 4, streak 1 pair  (29 taps)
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
    sat: f32,
    expo: f32,
    contrast: f32,
};

// Per-chapter film grades. Chapter 0 is the untouched Look 01 gold baseline;
// chapters 1-11 are distinct but restrained: linear white-balance bias,
// bloom tint, split-tone shadows/highlights, saturation and contrast trim.
fn chapterGrade(ch: i32) -> ChapGrade {
    var g: ChapGrade;
    g.bloom = vec3<f32>(1.0, 0.97, 0.92);
    g.shadow = vec3<f32>(0.0);
    g.high = vec3<f32>(0.0);
    g.wb = vec3<f32>(1.0);
    g.sat = 0.0;
    g.expo = 0.0;
    g.contrast = 0.0;
    if (ch == 1) {
        // The Conservatory — cool emerald glasshouse
        g.bloom = vec3<f32>(0.86, 1.05, 0.96);
        g.shadow = vec3<f32>(-0.008, 0.026, 0.018);
        g.high = vec3<f32>(-0.004, 0.032, 0.016);
        g.wb = vec3<f32>(0.95, 1.03, 0.99);
        g.sat = -0.05;
        g.expo = -0.01;
        g.contrast = 0.0;
    } else if (ch == 2) {
        // The Library — amber lamplight, emerald shadow
        g.bloom = vec3<f32>(1.07, 1.00, 0.74);
        g.shadow = vec3<f32>(-0.008, 0.028, 0.008);
        g.high = vec3<f32>(0.042, 0.030, -0.024);
        g.wb = vec3<f32>(1.05, 1.00, 0.90);
        g.sat = 0.05;
        g.expo = -0.01;
        g.contrast = 0.02;
    } else if (ch == 3) {
        // The Ballroom — dusty rose and plum
        g.bloom = vec3<f32>(1.13, 0.80, 0.94);
        g.shadow = vec3<f32>(0.008, 0.000, 0.028);
        g.high = vec3<f32>(0.048, 0.008, 0.026);
        g.wb = vec3<f32>(1.06, 0.94, 0.99);
        g.sat = 0.03;
        g.expo = 0.0;
        g.contrast = 0.01;
    } else if (ch == 4) {
        // The Chapel — ivory and moonlit sapphire
        g.bloom = vec3<f32>(0.86, 0.96, 1.13);
        g.shadow = vec3<f32>(-0.010, 0.008, 0.032);
        g.high = vec3<f32>(0.012, 0.022, 0.036);
        g.wb = vec3<f32>(0.93, 0.99, 1.08);
        g.sat = -0.08;
        g.expo = 0.0;
        g.contrast = 0.0;
    } else if (ch == 5) {
        // The Nursery — soft mint pastel
        g.bloom = vec3<f32>(0.88, 1.08, 0.96);
        g.shadow = vec3<f32>(-0.008, 0.020, 0.012);
        g.high = vec3<f32>(0.004, 0.030, 0.018);
        g.wb = vec3<f32>(0.96, 1.05, 0.99);
        g.sat = -0.09;
        g.expo = 0.03;
        g.contrast = -0.03;
    } else if (ch == 6) {
        // The Observatory — deep indigo and starlight gold
        g.bloom = vec3<f32>(0.84, 0.84, 1.17);
        g.shadow = vec3<f32>(-0.004, 0.006, 0.040);
        g.high = vec3<f32>(0.048, 0.032, -0.014);
        g.wb = vec3<f32>(0.92, 0.92, 1.09);
        g.sat = 0.06;
        g.expo = -0.02;
        g.contrast = 0.02;
    } else if (ch == 7) {
        // The Parlor — burgundy and candle rose
        g.bloom = vec3<f32>(1.15, 0.82, 0.84);
        g.shadow = vec3<f32>(0.016, 0.000, 0.014);
        g.high = vec3<f32>(0.054, 0.010, -0.002);
        g.wb = vec3<f32>(1.08, 0.92, 0.91);
        g.sat = 0.04;
        g.expo = -0.01;
        g.contrast = 0.02;
    } else if (ch == 8) {
        // The Cellar — ember hearth orange
        g.bloom = vec3<f32>(1.17, 0.86, 0.68);
        g.shadow = vec3<f32>(0.018, 0.006, 0.000);
        g.high = vec3<f32>(0.062, 0.026, -0.034);
        g.wb = vec3<f32>(1.10, 0.95, 0.81);
        g.sat = 0.06;
        g.expo = -0.01;
        g.contrast = 0.03;
    } else if (ch == 9) {
        // The Gallery — platinum silver monochrome
        g.bloom = vec3<f32>(0.97, 0.99, 1.04);
        g.shadow = vec3<f32>(-0.008, 0.000, 0.012);
        g.high = vec3<f32>(0.018, 0.020, 0.024);
        g.wb = vec3<f32>(0.98, 1.00, 1.04);
        g.sat = -0.26;
        g.expo = 0.0;
        g.contrast = 0.04;
    } else if (ch == 10) {
        // The Bell Tower — bronze and cold cyan relay
        g.bloom = vec3<f32>(1.05, 0.98, 0.84);
        g.shadow = vec3<f32>(-0.012, 0.028, 0.042);
        g.high = vec3<f32>(0.058, 0.026, -0.020);
        g.wb = vec3<f32>(1.02, 0.97, 0.93);
        g.sat = 0.05;
        g.expo = -0.01;
        g.contrast = 0.02;
    } else if (ch == 11) {
        // The Hollow Hour — eclipse violet and gold
        g.bloom = vec3<f32>(0.86, 0.80, 1.17);
        g.shadow = vec3<f32>(0.004, -0.004, 0.044);
        g.high = vec3<f32>(0.058, 0.032, -0.018);
        g.wb = vec3<f32>(0.93, 0.89, 1.11);
        g.sat = 0.05;
        g.expo = -0.03;
        g.contrast = 0.03;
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
    var midN: i32 = 10;
    var wideN: i32 = 12;
    var streakPairs: i32 = 4;
    if (q < 0.45) { dofN = 8; midN = 4; wideN = 4; streakPairs = 1; }
    else if (q < 0.65) { dofN = 12; midN = 6; wideN = 6; streakPairs = 2; }
    else if (q < 0.85) { dofN = 16; midN = 8; wideN = 8; streakPairs = 3; }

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

    // --- Base taps: natural corner-weighted chromatic aberration (radial R/B
    // scaling, near-zero at center, strongest in the corners). The green
    // channel holds lens center; depth comes from the unshifted sample.
    let dir = uv - vec2<f32>(0.5);
    let r2n = clamp(dot(dir, dir) * 2.0, 0.0, 1.0);
    let caAmt = 0.00025 + 0.0019 * r2n * r2n;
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
            col = mix(col, col * vec3<f32>(0.94, 0.98, 1.05), farD * 0.28);
        } else if (centerDepth < nearStart) {
            let nearD = 1.0 - smoothstep(nearStart - nearSpan, nearStart, centerDepth);
            col = col * mix(1.0, 0.94, nearD * 0.40);
        }
    }

    // --- Thresholded multi-scale bloom (38 taps):
    //     8 tight core + 10 mid halo + 12 wide halo + 8 anamorphic streak
    let ry = res.y;

    // Tight core (candle / ghost / orb speculars) — higher threshold keeps
    // flat table/ghost mids clean while hot cores still bloom.
    var tight = softBloom(base.rgb, 0.96, 0.50);
    for (var i = 0; i < 8; i = i + 1) {
        let ang = f32(i) * 0.785398 + 0.35;
        let off = vec2<f32>(cos(ang), sin(ang)) * (0.0052 * ry) / res;
        tight = tight + softBloom(tap(uv + off).rgb, 0.96, 0.50) * 0.85;
    }
    tight = tight / 7.8;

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
    // up to 4 mirrored pairs along the lens axis, count-tiered + normalized.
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

    let bloomStr = 0.34 + 0.12 * combo + 0.70 * flash + 0.64 * resFlash + 0.60 * winGlow + 0.26 * burst;
    let glow = (tight * 0.48 + mid * 0.28 + wide * 0.22) * bloomStr * cg.bloom;
    col = col + glow;
    // creamy warm halation tight around the hottest cores only (no foggy veil)
    let haloR = wide.r * 0.80 + mid.r * 0.12;
    col = col + vec3<f32>(haloR) * bloomStr * vec3<f32>(0.14, 0.044, 0.003);
    // anamorphic streak (cool lens coating, picked slightly toward grade)
    let streakStr = 0.82 + 0.10 * combo + 0.60 * flash + 0.50 * resFlash + 0.60 * winGlow + 0.25 * burst;
    let streakLum = dot(streak, vec3<f32>(0.2126, 0.7152, 0.0722));
    let streakTint = vec3<f32>(0.46, 0.72, 1.0) * mix(vec3<f32>(1.0), cg.bloom, 0.16);
    col = col + vec3<f32>(streakLum) * streakTint * streakStr * 0.40;

    // --- Filmic tonemap: slightly lower exposure, warmer Look 01 balance,
    //     clean ACES highlight shoulder, chapter white balance
    col = col * vec3<f32>(1.075, 0.995, 0.885) * cg.wb;
    let expo = 0.895 + 0.06 * mood + 0.05 * resFlash + cg.expo;
    col = col * expo;
    var tm = aces(col * 1.055);
    // gentle highlight rolloff toward luminous film white (keeps hue, avoids clipping neon)
    let tl = luminance(tm);
    tm = mix(tm, vec3<f32>(tl) + (tm - vec3<f32>(tl)) * 0.86, smoothstep(0.68, 1.0, tl) * 0.68);
    col = toSRGB(tm);

    // --- Display-space Look 01 split-tone: cool-ink/moonlit shadows, golden highlights
    let l2 = luminance(col);
    let shadowW = 1.0 - smoothstep(0.0, 0.44, l2);
    let hiW = smoothstep(0.50, 1.0, l2);
    col = col + vec3<f32>(-0.013, 0.003, 0.024) * shadowW;
    col = col + vec3<f32>(0.028, 0.012, -0.017) * hiW;
    // saturation (+ chapter trim) and deeper filmic S-curve (rich mahogany mids)
    col = mix(vec3<f32>(luminance(col)), col, 1.09 + cg.sat);
    let scMix = clamp(0.32 + cg.contrast, 0.08, 0.54);
    col = mix(col, col * col * (vec3<f32>(3.0) - 2.0 * col), scMix);
    // chapter split-tone (0 = bypass); shadow tint fades out of pure black
    if (chap > 0) {
        let cgl = luminance(col);
        let cshW = (1.0 - smoothstep(0.0, 0.48, cgl)) * smoothstep(0.0, 0.08, cgl);
        let chiW = smoothstep(0.42, 0.98, cgl);
        col = col + cg.shadow * cshW + cg.high * chiW;
    }

    // --- Event flashes & tints
    if (flash > 0.001) {
        col = col + vec3<f32>(1.0, 0.86, 0.66) * flash * 0.17;
        col = col * (1.0 + 0.045 * flash);
    }
    if (resFlash > 0.001) {
        col = col + vec3<f32>(1.0, 0.78, 0.34) * resFlash * 0.08;
        col = mix(col, col * vec3<f32>(1.15, 1.04, 0.82) + vec3<f32>(0.022, 0.013, 0.0), clamp(resFlash * 0.55, 0.0, 0.55));
    }
    if (burst > 0.001) {
        col = mix(col, col * vec3<f32>(0.86, 0.98, 1.14) + vec3<f32>(0.0, 0.012, 0.026), 0.55 * burst);
    }
    if (winGlow > 0.001) {
        col = col + vec3<f32>(1.0, 0.82, 0.45) * winGlow * 0.055;
        col = mix(col, col * vec3<f32>(1.07, 1.02, 0.92), winGlow * 0.55);
    }
    if (wrong > 0.001) {
        let wl = luminance(col);
        col = mix(col, vec3<f32>(wl) * vec3<f32>(1.18, 0.74, 0.72), clamp(wrong * 0.38, 0.0, 0.42));
        let wdv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
        let we = smoothstep(0.26, 0.78, wdv);
        col = col * mix(1.0, 0.72, we * wrong) + vec3<f32>(0.10, 0.0, 0.0) * we * wrong;
    }

    // --- Lens vignette + letterbox-less top/bottom frame focus + danger cue
    col = col * (1.0 - 0.07 * danger);
    let dl = luminance(col);
    col = mix(col, vec3<f32>(dl, dl, dl), 0.12 * danger);
    let dv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
    let vedge = smoothstep(0.30, 0.86, dv);
    let vig = clamp(0.31 + 0.34 * danger - 0.05 * winGlow, 0.0, 0.83);
    col = col * (1.0 - vig * vedge * (0.80 + 0.20 * vedge));
    // subtle cinema framing: gentle falloff at top/bottom edges, stronger in corners
    let tbed = smoothstep(0.70, 1.06, abs(uv.y * 2.0 - 1.0));
    let sidef = smoothstep(0.55, 1.0, abs(uv.x * 2.0 - 1.0));
    let frameDark = 0.13 * tbed * (0.72 + 0.28 * sidef);
    col = col * (1.0 - frameDark);
    col = mix(col, col * vec3<f32>(1.0, 0.82, 0.78), danger * vedge * 0.85);

    // --- Fine 35mm grain (luma-weighted, film cadence) + triangular dither
    let tf = floor(time * 18.0);
    let gp = in.pos.xy;
    let gseed = vec2<f32>(tf * 13.73, tf * 7.31);
    let fine = (hash2(gp + gseed) + hash2(gp * 1.07 + vec2<f32>(19.3, 41.1) + gseed * 1.9)) - 1.0;
    let coarse = vnoise(gp * 0.54 + vec2<f32>(tf * 5.3, tf * 3.1)) - 0.5;
    let gl = luminance(col);
    let gsh = smoothstep(0.010, 0.12, gl);
    let ghl = 1.0 - 0.55 * smoothstep(0.65, 0.98, gl);
    let gw = gsh * ghl;
    let grain = (fine * 0.56 + coarse * 0.44) * 0.038 * gw;
    col = col + vec3<f32>(grain);
    let dth = (hash2(in.pos.xy + vec2<f32>(0.37, 0.71)) + hash2(in.pos.xy + vec2<f32>(11.3, 5.9)) - 1.0) / 255.0;
    col = col + vec3<f32>(dth);

    col = clamp(col, vec3<f32>(0.0), vec3<f32>(1.0));
    return vec4<f32>(col, 1.0);
}
