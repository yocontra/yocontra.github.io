// Spectral Sort — shared front-arc labyrinth geometry on the séance table.
// Lanes are concentric in normalized (u, v) space and mapped to an oval
// centered behind the playfield:
//   x = pathRX * u,  z = TRACK_Z0 + rz * v.
// Only the front-half arc is carved so the whole populated chain sits below /
// in front of the crystal orb. Levels select one of 12 deterministic variant
// silhouettes (4/5 laps, inner radius, arc span, left/right skew and depth)
// cycling across chapters so every stage changes track shape and challenge. Variant 0
// matches the original 5-lap / 10..170 deg reference shape; scene.wgsl mirrors
// these formulas through h8.w = variant id.

export const TRACK_RX: f32 = 2.00;
export const TRACK_RZ: f32 = 2.05;
export const TRACK_Z0: f32 = 0.50;
export const TRACK_LANE_COUNT: i32 = 5;

// Normalized lane radii (outer -> inner), start/end angles, hairpin handles.
export const TRACK_LANE_R: StaticArray<f32> = [1.00, 0.86, 0.72, 0.58, 0.44];
export const TRACK_LANE_A0: StaticArray<f32> = [
    2.96705973, 0.17453293, 2.96705973, 0.17453293, 2.96705973
];
export const TRACK_LANE_A1: StaticArray<f32> = [
    0.17453293, 2.96705973, 0.17453293, 2.96705973, 0.17453293
];
// Hairpin endpoints share the same angle on both lanes (true semicircular
// U-turns); the cubic handles are tuned per lane for curvature-matched joins.
export const TRACK_HANDLES: StaticArray<f32> = [0.1204, 0.1204, 0.1204, 0.1204];

// Approximate physical length of each segment in travel order:
// lane0 arc, hp0, lane1 arc, hp1, lane2 arc, hp2, lane3 arc, hp3, lane4 arc.
export const TRACK_SEG_LENS: StaticArray<f32> = [
    5.64656, 0.51922, 4.85604, 0.55834, 4.06552, 0.55834, 3.27500, 0.51922, 2.48448
];
export const TRACK_TOTAL_LEN: f32 = 22.48272;

// Front playfield: outer entry on the left, inner veil basin on the right.
export const TRACK_START_X: f32 = -1.96961551;
export const TRACK_START_Z: f32 = 0.85597876;
export const TRACK_END_X: f32 = 0.86663082;
export const TRACK_END_Z: f32 = 0.65663066;
// Real 3D veil well carved through the table and track slab at trackEnd.
export const TRACK_WELL_R: f32 = 0.155;
export const TRACK_WELL_DEPTH: f32 = 0.36;

// ---- Per-level variant geometry (mirrored in scene.wgsl trackInfo / trackStart / end)
// Each parameter is a pure function of the variant id so the baked shader plate
// and the simulation path LUT stay mathematically identical without tables.
export function trackVariantMod(variant: i32): i32 {
    let m = variant % 300;
    if (m < 0) { m += 300; }
    return m;
}

export function trackLaneCount(variant: i32): i32 {
    let m = trackVariantMod(variant);
    let r = (m * 3 + 2) % 7;
    if (r < 2) { return 4; }
    return 5;
}

export function trackInnerR(variant: i32): f32 {
    let m = <f32>trackVariantMod(variant);
    return <f32>0.44 + <f32>0.04 * (<f32>1.0 - <f32>Math.cos(<f64>(m * <f32>0.61)));
}

export function trackHalfSpan(variant: i32): f32 {
    let m = <f32>trackVariantMod(variant);
    let rad = <f32>1.25663706 + <f32>0.13962634 * <f32>Math.cos(<f64>(m * <f32>0.61));
    return rad;
}

export function trackCenter(variant: i32): f32 {
    let m = <f32>trackVariantMod(variant);
    return <f32>1.57079633 + <f32>0.13962634 * <f32>Math.sin(<f64>(m * <f32>0.37));
}

export function trackRZFor(variant: i32): f32 {
    let m = <f32>trackVariantMod(variant);
    return <f32>2.05 + <f32>0.05 * <f32>Math.sin(<f64>(m * <f32>0.43));
}

export function trackLaneR(variant: i32, lane: i32): f32 {
    let lanes = trackLaneCount(variant);
    let denom: f32 = <f32>(lanes - 1);
    let t: f32 = denom > 0.0 ? <f32>lane / denom : 0.0;
    return <f32>1.0 + (trackInnerR(variant) - <f32>1.0) * t;
}

export function trackLaneA0(variant: i32, lane: i32): f32 {
    let c = trackCenter(variant);
    let h = trackHalfSpan(variant);
    return (lane % 2) == 0 ? (c + h) : (c - h);
}

export function trackLaneA1(variant: i32, lane: i32): f32 {
    let c = trackCenter(variant);
    let h = trackHalfSpan(variant);
    return (lane % 2) == 0 ? (c - h) : (c + h);
}

export function trackHandle(variant: i32, lane: i32): f32 {
    let gap = trackLaneR(variant, lane) - trackLaneR(variant, lane + 1);
    return <f32>0.86 * gap;
}

export function trackStartX(variant: i32, pathRX: f32): f32 {
    let a = trackLaneA0(variant, 0);
    return pathRX * trackLaneR(variant, 0) * <f32>Math.cos(<f64>a);
}

export function trackStartZ(variant: i32): f32 {
    let a = trackLaneA0(variant, 0);
    return TRACK_Z0 + trackRZFor(variant) * trackLaneR(variant, 0) * <f32>Math.sin(<f64>a);
}

export function trackEndX(variant: i32, pathRX: f32): f32 {
    let last = trackLaneCount(variant) - 1;
    let a = trackLaneA1(variant, last);
    return pathRX * trackLaneR(variant, last) * <f32>Math.cos(<f64>a);
}

export function trackEndZ(variant: i32): f32 {
    let last = trackLaneCount(variant) - 1;
    let a = trackLaneA1(variant, last);
    return TRACK_Z0 + trackRZFor(variant) * trackLaneR(variant, last) * <f32>Math.sin(<f64>a);
}
