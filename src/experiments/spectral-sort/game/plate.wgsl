// Spectral Sort — static HDR plate bake pass (WGSL).
// Runs once per chapter/layout: refracted focus gather + far-room chapter
// grading + depth-integrated aerial perspective. Outputs linear HDR radiance
// in rgb (no tonemap/display grade here) and packed ray distance in alpha.
// Per-frame temporal resolve, velocity blur, bloom, ACES tonemap and display
// finishing live in post.wgsl.
//
// Legacy design notes retained for chapter grades and DOF tuning:
// Input: HDR scene texture (rgb = radiance, a = ray distance).
// Look 02 "Moonlit Victorian Séance" (v10 film pass):
//  - Crisp photographic focus: table / chain / orbs / ghost stay sharp at
//    every tier; the far room falls off softly into controlled highlight-
//    weighted bokeh (windows/tracery stay half-legible, no dreamy veil, no
//    bottom-edge melt over chain/aim).
//  - Far backdrop recedes ~1.3 stops behind the subject, is desaturated and
//    tinted into each chapter's single dominant key so it never competes
//    with the chain; top-to-horizon gradient + gentle top halo protect
//    title/HUD lockups. Peak backdrop chroma stays well below orb chroma.
//  - Gameplay readability first: chapter grades only touch the far room and
//    neutral shadow ranges. Warm practicals (candles, wax, brass/gold with
//    R>G>B) are protected from cool/pink/violet casts and receive a shared
//    warm key + bounce; jewel orbs keep their hue and saturation (no whole-
//    frame desaturation, including cold Ch10 "Cracked Cameo"). Chapter
//    grades ship in h10.z (0..11).
//  - Hue-preserving highlight rolloff (max-channel ACES scalar) so bright
//    orbs, flame cores and glass keep colour/texture instead of bleaching.
//  - Higher-threshold multi-scale bloom (tight core + mid halo + two-ring
//    wide halo + halation + thin anamorphic streak + soft vertical glint),
//    tier-normalized, attenuated on pale cores and far backdrop; still
//    driven by combo / flash / resFlash / winGlow / burst / ghostPop.
//  - Corner-weighted chromatic aberration pulsing wider on cues (edges
//    only; center stays crisp), zero extra taps for the pulse.
//  - Filmic ACES-scalar tonemap + display S-curve + split-tone: cool
//    blue-cyan (~200 deg, no green/olive) shadows against warm gold candle
//    highlights, chapter-tinted shadow floor. Soft wide vignette plus a
//    scene-tinted deep teal/indigo/plum corner ambient so engraving/wood
//    survives instead of black wedges. Luma-weighted fine grain + dither.
//  - Result-lose grade (STATE_LOST: mood~0.18, danger=1, winGlow=0):
//    intentional atmospheric grade — scene kept ~half brightness, 25%
//    desat, shadows lifted to deep indigo-violet floor (~#141223), far room
//    graded cool violet, hard edge orange spill suppressed, controlled
//    candle-gold pool bottom-right, wax/rim kept ivory-warm.
// Quality tiers from UBO h10.w (byte offset 172, 0..1 or <=0 -> 1.0):
//   q >= 0.85: full path (3 base/CA + 8 DOF + 4 tight + 4 mid + 6 wide +
//              4 streak = 29 taps; vertical star glint reuses the vertical
//              tight-ring taps, zero extra fetches)
//   q <  0.85: 3 + 6 DOF + 4 tight + 3 mid + 4 wide + 2 streak = 22 taps
//   q <  0.65: 3 + 5 DOF + 2 tight + 2 mid + 2 wide + 2 streak = 16 taps
//   q <  0.45: 3 + 2 DOF + 2 tight + 1 mid + 1 wide + 2 streak = 11 taps
//   q <  0.25: 3 base/CA taps only; no DOF gather or bloom ring taps (the
//              3D target is 0.14 MP and is bilinearly upscaled, so extra
//              taps are invisible while costing fill on slow phones)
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

fn acesScalar(x: f32) -> f32 {
    let a = 2.51;
    let b = 0.03;
    let c = 2.43;
    let d = 0.59;
    let e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

// Hue-preserving filmic rolloff: tonemap the max channel and scale the rgb
// vector by that ratio so bright orbs, glass and flame cores keep chroma
// and texture instead of per-channel bleaching to white. Only extreme
// energy drifts very slightly toward a hot white core.
fn hueTonemap(c: vec3<f32>) -> vec3<f32> {
    let mx = max(c.r, max(c.g, c.b));
    let mxS = max(mx, 1e-5);
    let t = acesScalar(mx);
    var o = c * (t / mxS);
    let wh = smoothstep(2.4, 9.0, mx);
    o = mix(o, vec3<f32>(t), wh * 0.28);
    return clamp(o, vec3<f32>(0.0), vec3<f32>(1.0));
}

fn toSRGB(c: vec3<f32>) -> vec3<f32> {
    let lo = c * 12.92;
    let hi = 1.055 * pow(max(c, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.4)) - 0.055;
    return select(lo, hi, c > vec3<f32>(0.0031308));
}

struct ChapGrade {
    bg: vec3<f32>,       // far backdrop key tint (mean ~1.0, applied in linear)
    shadow: vec3<f32>,   // chapter shadow split-tone (display additive)
    haze: vec3<f32>,     // far mist tint (restrained)
    bloom: vec3<f32>,    // subtle bloom tint
    sat: f32,            // focal saturation trim (>= 0; never desaturates)
    expo: f32,           // global exposure trim
    contrast: f32,       // S-curve trim
    bgExp: f32,          // linear backdrop exposure (~0.36-0.44 = -1.2..-1.5 stops)
    bgSat: f32,          // backdrop saturation retention (0.62-0.72)
    warm: f32,           // warm practical/gold richness (~0.98-1.10)
};

// Twelve designed chapter moods, all sharing the warm-gold candle / cool
// blue-cyan shadow language. The grade only moves the far room and neutral
// shadows; focal orbs, brass and candles are protected downstream.
fn chapterGrade(ch: i32) -> ChapGrade {
    var g: ChapGrade;
    // ch 0 — The Drawing Room (flagship Moonlit Victorian Séance):
    // silver-blue moonlight + warm gold candles, Daily silver-teal (no olive).
    g.bg = vec3<f32>(0.84, 1.00, 1.24);
    g.shadow = vec3<f32>(-0.002, 0.008, 0.030);
    g.haze = vec3<f32>(0.028, 0.050, 0.098);
    g.bloom = vec3<f32>(1.00, 0.98, 0.94);
    g.sat = 0.03;
    g.expo = 0.0;
    g.contrast = 0.040;
    g.bgExp = 0.44;
    g.bgSat = 0.70;
    g.warm = 1.00;
    if (ch == 1) {
        // The Conservatory — sea-teal moon glasshouse (Daily "silver-teal"):
        // ambient shifts blue-cyan (~200 deg) so brass/table never go olive.
        g.bg = vec3<f32>(0.74, 1.00, 1.04);
        g.shadow = vec3<f32>(-0.006, 0.016, 0.028);
        g.haze = vec3<f32>(0.016, 0.046, 0.068);
        g.bloom = vec3<f32>(0.92, 1.02, 1.00);
        g.sat = 0.03;
        g.expo = 0.0;
        g.contrast = 0.035;
        g.bgExp = 0.40;
        g.bgSat = 0.60;
        g.warm = 1.00;
    } else if (ch == 2) {
        // The Library — amber lamplight, deep teal-blue shadow
        g.bg = vec3<f32>(1.16, 0.94, 0.72);
        g.shadow = vec3<f32>(-0.008, 0.010, 0.026);
        g.haze = vec3<f32>(0.046, 0.040, 0.024);
        g.bloom = vec3<f32>(1.06, 1.00, 0.84);
        g.sat = 0.04;
        g.expo = -0.005;
        g.contrast = 0.045;
        g.bgExp = 0.40;
        g.bgSat = 0.72;
        g.warm = 1.06;
    } else if (ch == 3) {
        // The Ballroom (Velvet Chandelier) — controlled crimson candle haze
        g.bg = vec3<f32>(1.18, 0.76, 0.80);
        g.shadow = vec3<f32>(0.020, 0.002, 0.020);
        g.haze = vec3<f32>(0.068, 0.026, 0.038);
        g.bloom = vec3<f32>(1.08, 0.90, 0.92);
        g.sat = 0.03;
        g.expo = -0.005;
        g.contrast = 0.045;
        g.bgExp = 0.35;
        g.bgSat = 0.58;
        g.warm = 1.05;
    } else if (ch == 4) {
        // The Chapel — ivory highlights and moonlit sapphire
        g.bg = vec3<f32>(0.78, 0.94, 1.26);
        g.shadow = vec3<f32>(-0.008, 0.006, 0.034);
        g.haze = vec3<f32>(0.026, 0.048, 0.112);
        g.bloom = vec3<f32>(0.92, 0.98, 1.08);
        g.sat = 0.02;
        g.expo = 0.0;
        g.contrast = 0.040;
        g.bgExp = 0.42;
        g.bgSat = 0.68;
        g.warm = 0.98;
    } else if (ch == 5) {
        // The Nursery — soft pearl-mint (deep darks, not milky)
        g.bg = vec3<f32>(0.84, 1.05, 0.98);
        g.shadow = vec3<f32>(-0.004, 0.014, 0.016);
        g.haze = vec3<f32>(0.028, 0.054, 0.060);
        g.bloom = vec3<f32>(0.94, 1.02, 0.98);
        g.sat = 0.02;
        g.expo = 0.0;
        g.contrast = 0.045;
        g.bgExp = 0.44;
        g.bgSat = 0.64;
        g.warm = 0.98;
    } else if (ch == 6) {
        // The Observatory — deep indigo and starlight gold
        g.bg = vec3<f32>(0.72, 0.82, 1.26);
        g.shadow = vec3<f32>(-0.006, 0.004, 0.038);
        g.haze = vec3<f32>(0.022, 0.034, 0.108);
        g.bloom = vec3<f32>(0.90, 0.92, 1.08);
        g.sat = 0.05;
        g.expo = -0.01;
        g.contrast = 0.050;
        g.bgExp = 0.40;
        g.bgSat = 0.72;
        g.warm = 1.04;
    } else if (ch == 7) {
        // The Parlor — burgundy and candle gold
        g.bg = vec3<f32>(1.18, 0.72, 0.78);
        g.shadow = vec3<f32>(0.018, 0.002, 0.016);
        g.haze = vec3<f32>(0.058, 0.024, 0.030);
        g.bloom = vec3<f32>(1.06, 0.90, 0.90);
        g.sat = 0.03;
        g.expo = -0.005;
        g.contrast = 0.050;
        g.bgExp = 0.35;
        g.bgSat = 0.58;
        g.warm = 1.05;
    } else if (ch == 8) {
        // The Cellar — ember hearth bronze (no orange wash)
        g.bg = vec3<f32>(1.14, 0.86, 0.66);
        g.shadow = vec3<f32>(0.016, 0.006, 0.002);
        g.haze = vec3<f32>(0.058, 0.034, 0.018);
        g.bloom = vec3<f32>(1.06, 0.92, 0.80);
        g.sat = 0.04;
        g.expo = -0.01;
        g.contrast = 0.055;
        g.bgExp = 0.38;
        g.bgSat = 0.64;
        g.warm = 1.08;
    } else if (ch == 9) {
        // The Gallery (Ch10 "Cracked Cameo") — cold moon-blue, deep blue-
        // charcoal table shadows, crisp bone highlights, cameo coral accent.
        // Never desaturates or lifts gameplay; deep darks stay deep.
        g.bg = vec3<f32>(0.74, 0.94, 1.26);
        g.shadow = vec3<f32>(-0.006, 0.008, 0.034);
        g.haze = vec3<f32>(0.020, 0.046, 0.102);
        g.bloom = vec3<f32>(0.94, 0.99, 1.08);
        g.sat = 0.04;
        g.expo = 0.0;
        g.contrast = 0.065;
        g.bgExp = 0.36;
        g.bgSat = 0.66;
        g.warm = 1.04;
    } else if (ch == 10) {
        // The Bell Tower — bronze details + cold cyan relay
        g.bg = vec3<f32>(0.80, 0.98, 1.08);
        g.shadow = vec3<f32>(-0.006, 0.014, 0.028);
        g.haze = vec3<f32>(0.024, 0.046, 0.078);
        g.bloom = vec3<f32>(0.96, 0.99, 1.02);
        g.sat = 0.03;
        g.expo = -0.005;
        g.contrast = 0.050;
        g.bgExp = 0.40;
        g.bgSat = 0.64;
        g.warm = 1.10;
    } else if (ch == 11) {
        // The Hollow Hour (Ch12 "Eclipse Requiem") — deep plum and amber candles
        g.bg = vec3<f32>(0.96, 0.74, 1.24);
        g.shadow = vec3<f32>(0.010, -0.002, 0.040);
        g.haze = vec3<f32>(0.046, 0.026, 0.102);
        g.bloom = vec3<f32>(0.92, 0.88, 1.12);
        g.sat = 0.04;
        g.expo = -0.01;
        g.contrast = 0.055;
        g.bgExp = 0.35;
        g.bgSat = 0.59;
        g.warm = 1.06;
    }
    return g;
}

// Signed circle of confusion in pixels (<0 foreground, >0 background).
// Tighter than v9: table / chain / ghost stay crisp; only the far room
// ramps into soft bokeh.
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

fn tap(uv: vec2<f32>) -> vec4<f32> {
    return textureSampleLevel(srcTex, srcSamp, clamp(uv, vec2<f32>(0.001), vec2<f32>(0.999)), 0.0);
}

fn softBloom(c: vec3<f32>, thresh: f32, knee: f32) -> vec3<f32> {
    let br = max(c - vec3<f32>(thresh), vec3<f32>(0.0));
    return br * br / (br + vec3<f32>(knee));
}

// Backdrop/depth selector shared by far grade and bloom-source attenuation.
fn farDepth(d: f32, a: f32, b: f32) -> f32 {
    return smoothstep(a, b, d);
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
    var dofN: i32 = 8;
    var tightN: i32 = 4;
    var midN: i32 = 4;
    var wideN: i32 = 6;
    var streakPairs: i32 = 2;
    if (q < 0.25) { dofN = 0; tightN = 0; midN = 0; wideN = 0; streakPairs = 0; }
    else if (q < 0.45) { dofN = 2; tightN = 2; midN = 1; wideN = 1; streakPairs = 1; }
    else if (q < 0.65) { dofN = 5; tightN = 2; midN = 2; wideN = 2; streakPairs = 1; }
    else if (q < 0.85) { dofN = 6; tightN = 4; midN = 3; wideN = 4; streakPairs = 1; }

    let land = smoothstep(0.90, 1.35, aspect);
    // Tilted stage camera: landscape sits ~16.7-21.1 units from the tabletop
    // and keeps the whole front-arc field in crisp focus; portrait sits
    // ~6.7-10.4 units from the closer high-angle/lifted rig. Backdrop/sky is written
    // at FAR_DEPTH (30), so far grade/Dof only touches the room behind.
    let focus: f32 = mix(7.2, 18.5, land);
    let nearStart: f32 = mix(6.0, 15.0, land);
    let farStart: f32 = mix(10.2, 21.0, land);
    let nearSpan: f32 = mix(1.5, 2.0, land);
    let farSpan: f32 = mix(4.0, 5.0, land);
    let maxNear = clamp(res.y * 0.0022, 1.0, 3.2);
    let maxFar = clamp(res.y * 0.012, 6.0, 13.0);

    // Far room window (linear backdrop grade + haze + bloom attenuation).
    // Anything beyond the tabletop/back wall (FAR_DEPTH sentinel) is far room.
    let farA: f32 = mix(10.3, 21.1, land);
    let farB: f32 = mix(12.5, 24.0, land);

    // Result-lose detector (render.as packs mood=0.18 + danger=1 on LOST,
    // winGlow=0; menu demo mood>=0.64, gameplay mood>=0.32 or danger<1).
    let loseT = (1.0 - smoothstep(0.17, 0.26, mood))
        * smoothstep(0.86, 0.97, danger)
        * (1.0 - smoothstep(0.01, 0.06, winGlow));

    // Cue-reactive chromatic energy (edges only, no extra taps: folded into
    // the existing R/B radial offsets; center/playfield stays crisp).
    let elecCA = clamp(0.55 * flash + 0.80 * resFlash + 0.60 * burst + 0.50 * ghostPop + 0.85 * wrong, 0.0, 1.8);

    // --- Base taps: natural corner-weighted chromatic aberration (radial R/B
    // scaling, near-zero at center, strongest in the corners), widening on
    // cue flashes. The green channel holds lens center; depth comes from the
    // unshifted sample.
    let dir = uv - vec2<f32>(0.5);
    let r2n = clamp(dot(dir, dir) * 2.0, 0.0, 1.0);
    let caAmt = 0.00026 + (0.0017 + 0.0020 * elecCA + 0.0004 * combo) * r2n * r2n;
    let base0 = tap(uv);
    let baseR = tap(uv + dir * caAmt);
    let baseB = tap(uv - dir * caAmt);
    let base = vec4<f32>(baseR.r, base0.g, baseB.b, base0.a);
    let centerDepth = base0.a;

    let cocC = cocAt(centerDepth, nearStart, nearSpan, farStart, farSpan, maxNear, maxFar);

    // --- Crisp depth of field (controlled highlight-weighted bokeh gather)
    var col = base.rgb;
    let radC = abs(cocC);
    if (radC > 0.35 && dofN > 0) {
        let ign = fract(52.9829189 * fract(dot(in.pos.xy, vec2<f32>(0.06711056, 0.00583715))));
        let rot = ign * 6.2831853;
        // Highlight-weighted gather: bright practicals resolve into creamy,
        // round bokeh discs while the dark room softens evenly.
        let baseHw = 1.0 + 0.80 * smoothstep(0.55, 2.20, luminance(base.rgb));
        var acc = base.rgb * baseHw;
        var wsum = baseHw;
        for (var i = 0; i < dofN; i = i + 1) {
            let ft = (f32(i) + 0.5) / f32(dofN);
            let ang = f32(i) * 2.39996323 + rot;
            let rad = sqrt(ft) * radC;
            let off = vec2<f32>(cos(ang), sin(ang)) * rad / res;
            let s = tap(uv + off);
            let sc = cocAt(s.a, nearStart, nearSpan, farStart, farSpan, maxNear, maxFar);
            // A sample contributes only by its own blur radius: sharp
            // foreground stays crisp against bokeh (no halos / rosettes).
            let cov = smoothstep(rad - 1.0, rad + 1.0, abs(sc));
            // Smooth triangular disc kernel -> creamy, rim-free falloff.
            // Count-scaled weight keeps kernel balance constant across tiers.
            let k = (1.0 - ft) * cov * (12.0 / f32(dofN));
            let hw = 1.0 + 0.80 * smoothstep(0.55, 2.20, luminance(s.rgb));
            let w = k * hw;
            acc = acc + s.rgb * w;
            wsum = wsum + w;
        }
        col = acc / wsum;
        // Whisper of tonal separation inside blurred regions only (in-focus
        // ghost / chain / table / HUD never receive it).
        if (centerDepth > farStart) {
            let farD = smoothstep(farStart, farStart + farSpan * 0.9, centerDepth);
            col = mix(col, col * vec3<f32>(0.90, 0.98, 1.08), farD * 0.22);
        } else if (centerDepth < nearStart) {
            let nearD = 1.0 - smoothstep(nearStart - nearSpan, nearStart, centerDepth);
            col = col * mix(1.0, 0.94, nearD * 0.35);
        }
    }

    // --- Far backdrop grading (linear): desaturate + darken ~1.3 stops +
    // chapter key tint + restrained mist. Focal table/chain/ghost (depth <
    // farA) are untouched so gameplay colours/readability stay pure.
    let farT = farDepth(centerDepth, farA, farB);
    if (farT > 0.001) {
        let fl = luminance(col);
        var fc = mix(vec3<f32>(fl), col, cg.bgSat);
        fc = fc * (cg.bg * cg.bgExp);
        fc = fc + cg.haze * (0.045 + 0.060 * min(fl, 1.2)) * (0.78 + 0.22 * mood);
        col = mix(col, fc, farT);
    }

    // --- Aerial perspective: exponential depth fog tinted by chapter haze
    // and moon key, kept linear so the final post tonemap handles the rolloff.
    // The far room and any long sight-line surfaces dissolve gently into the
    // room's atmosphere; gameplay-distance subjects stay completely clear.
    if (centerDepth > farA) {
        let fogT = 1.0 - exp(-max(centerDepth - farA, 0.0) * 0.060);
        let fogCol = cg.haze * (0.78 + 0.25 * mood)
            + cg.bg * 0.022
            + vec3<f32>(0.010, 0.014, 0.020) * (0.55 + 0.25 * cg.bgExp);
        col = mix(col, fogCol, clamp(fogT, 0.0, 0.62));
    }

    // Linear HDR static lightmap/plate. Alpha carries ray depth / 16.
    return vec4<f32>(max(col, vec3<f32>(0.0)), centerDepth * 0.0625);
}
