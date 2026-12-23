// Spectral Sort — shared five-lap front-arc labyrinth on the séance table.
// Lanes are concentric in normalized (u, v) space and mapped to an oval
// centered behind the playfield:
//   x = TRACK_RX * u,  z = TRACK_Z0 + TRACK_RZ * v.
// Only the front-half arc (10..170 deg, z in front of the crystal orb) is
// used, so the whole populated chain sits below/in front of the orb instead
// of wrapping behind it. The chain enters at the outer left-front point,
// sweeps across the lower playfield to the right, and spirals inward through
// four side hairpins (170/10/170/10 deg) to the veil basin on the inner right.
// The shader constants in scene.wgsl mirror these values exactly.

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
export const TRACK_HANDLES: StaticArray<f32> = [0.121, 0.136, 0.136, 0.121];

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
