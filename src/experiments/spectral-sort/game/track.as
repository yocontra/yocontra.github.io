// Spectral Sort — shared five-lap oval labyrinth geometry encircling the jar.
// Lanes are concentric in normalized (u, v) space and mapped to an oval that
// wraps around the ghost on the séance table:
//   x = TRACK_RX * u,  z = TRACK_Z0 + TRACK_RZ * v.
// The chain enters at front-center (90 deg, player side), wraps a full lap
// around the ghost, and spirals inward through four player-side hairpins
// (50/110/70/130 deg) to the veil basin at front-center (90 deg).
// The shader constants in scene.wgsl mirror these values exactly.

export const TRACK_RX: f32 = 2.00;
export const TRACK_RZ: f32 = 2.05;
export const TRACK_Z0: f32 = 0.50;
export const TRACK_LANE_COUNT: i32 = 5;

// Normalized lane radii (outer -> inner), start/end angles, hairpin handles.
export const TRACK_LANE_R: StaticArray<f32> = [1.00, 0.86, 0.72, 0.58, 0.44];
export const TRACK_LANE_A0: StaticArray<f32> = [
    1.57079633, 0.87266463, -4.36332313, 1.22173048, -4.01425728
];
export const TRACK_LANE_A1: StaticArray<f32> = [
    7.15584993, -4.36332313, 1.22173048, -4.01425728, 1.57079633
];
// Hairpin endpoints share the same angle on both lanes (true semicircular
// U-turns); the cubic handles are tuned per lane for curvature-matched joins.
export const TRACK_HANDLES: StaticArray<f32> = [0.121, 0.136, 0.136, 0.121];

// Approximate physical length of each segment in travel order:
// lane0 arc, hp0, lane1 arc, hp1, lane2 arc, hp2, lane3 arc, hp3, lane4 arc.
export const TRACK_SEG_LENS: StaticArray<f32> = [
    11.27862, 0.51789, 9.13618, 0.55520, 8.15476, 0.55520, 6.16161, 0.51789, 4.98179
];
export const TRACK_TOTAL_LEN: f32 = 41.8591;

export const TRACK_START_X: f32 = 0.0;
export const TRACK_START_Z: f32 = 2.55;
export const TRACK_END_X: f32 = 0.0;
export const TRACK_END_Z: f32 = 1.402;
