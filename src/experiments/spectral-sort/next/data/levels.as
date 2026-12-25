// The sixty levels of the campaign, five for each room, and the seeded runs.
import { Rng } from "../sim/rng";
import { Level } from "../sim/sim";
import { PAIRS, Shape, shapes } from "./shapes";
import { ROOMS } from "./rooms";

export const LEVELS: i32 = 60;
export const PER_ROOM: i32 = 5;
const COLS: i32 = 10;

// shape, mirror (1 left-right, 2 far-near, 3 both), colors, ghosts in each line, speed x100, veiled %, chained %, wild %, powers %, repeat %
const TABLE: StaticArray<i32> = [
    0, 0, 3, 42, 66, 0, 0, 0, 0, 55,    14, 0, 3, 50, 69, 0, 0, 0, 0, 52,    1, 0, 3, 59, 71, 0, 0, 0, 6, 50,    9, 0, 3, 64, 74, 0, 0, 2, 6, 48,    2, 0, 3, 78, 79, 0, 0, 3, 7, 46,
    11, 0, 3, 64, 89, 0, 0, 3, 6, 45,    0, 2, 4, 64, 83, 0, 0, 3, 7, 50,    6, 0, 4, 70, 83, 0, 0, 3, 7, 48,    3, 0, 4, 70, 86, 0, 0, 3, 7, 48,    17, 0, 3, 45, 53, 0, 0, 3, 8, 50,
    1, 1, 4, 73, 86, 7, 0, 3, 7, 47,    13, 0, 4, 78, 89, 7, 0, 3, 7, 46,    8, 0, 4, 78, 89, 7, 0, 3, 7, 46,    14, 3, 4, 70, 83, 9, 0, 3, 8, 46,    5, 0, 4, 92, 95, 8, 0, 3, 8, 45,
    9, 1, 4, 78, 89, 9, 0, 3, 7, 45,    2, 1, 4, 90, 109, 8, 0, 3, 7, 44,    16, 0, 4, 84, 79, 9, 0, 3, 7, 44,    12, 0, 4, 90, 109, 9, 0, 3, 8, 44,    18, 0, 4, 45, 46, 6, 0, 4, 10, 50,
    10, 0, 4, 90, 109, 6, 6, 3, 8, 45,    6, 1, 4, 81, 102, 6, 7, 3, 8, 45,    11, 1, 4, 84, 92, 7, 7, 3, 8, 44,    7, 0, 4, 95, 113, 7, 7, 3, 8, 44,    4, 0, 4, 92, 82, 8, 8, 4, 9, 44,
    3, 1, 5, 76, 92, 0, 5, 4, 9, 52,    13, 1, 5, 84, 99, 5, 5, 4, 9, 50,    8, 1, 5, 81, 95, 5, 6, 4, 9, 50,    12, 2, 5, 92, 77, 6, 6, 4, 9, 49,    19, 0, 4, 56, 53, 6, 6, 4, 10, 50,
    1, 2, 5, 84, 83, 6, 6, 4, 9, 49,    5, 1, 5, 98, 106, 6, 7, 4, 9, 48,    16, 1, 5, 92, 77, 7, 7, 4, 9, 48,    10, 2, 5, 98, 106, 7, 7, 4, 9, 48,    2, 2, 5, 106, 97, 7, 7, 4, 9, 47,
    14, 1, 5, 81, 79, 8, 6, 4, 10, 48,    9, 2, 5, 90, 97, 8, 7, 4, 10, 48,    7, 1, 5, 104, 95, 8, 7, 4, 9, 47,    4, 1, 5, 101, 92, 8, 8, 4, 9, 47,    17, 2, 4, 59, 45, 6, 6, 4, 11, 49,
    12, 1, 5, 104, 109, 8, 8, 4, 9, 47,    11, 2, 5, 95, 100, 8, 8, 4, 10, 47,    6, 2, 5, 95, 100, 9, 8, 4, 10, 47,    13, 2, 5, 104, 79, 9, 8, 4, 10, 46,    15, 0, 5, 134, 137, 8, 8, 4, 9, 46,
    8, 2, 5, 101, 91, 9, 9, 4, 10, 46,    3, 2, 5, 95, 74, 9, 9, 4, 10, 46,    16, 2, 5, 106, 107, 9, 9, 4, 10, 46,    5, 2, 5, 115, 114, 10, 9, 4, 10, 45,    18, 1, 5, 53, 53, 5, 5, 5, 12, 52,
    10, 1, 5, 112, 99, 10, 9, 4, 10, 45,    7, 2, 5, 118, 102, 10, 10, 4, 10, 45,    2, 3, 5, 120, 120, 10, 10, 4, 10, 45,    4, 2, 5, 115, 99, 10, 10, 4, 10, 45,    19, 1, 5, 67, 61, 7, 7, 5, 12, 50,
    1, 3, 5, 106, 92, 11, 10, 4, 10, 44,    12, 3, 5, 120, 88, 11, 10, 4, 10, 44,    13, 3, 5, 118, 100, 11, 11, 4, 10, 44,    20, 0, 5, 50, 33, 5, 5, 6, 13, 54,    15, 1, 5, 168, 114, 10, 10, 4, 10, 44,
];

const NAMES: StaticArray<string> = [
    "First Light", "The Quiet Hall", "Slow Steps", "A Second Guest", "The Long Carpet",
    "Whispered Pages", "Four Candles", "Top Shelf", "The Restless Reader", "Two Stories",
    "Covered Plates", "The Seating Plan", "Under the Table", "Late Arrivals", "The Full Course",
    "Cold Stove", "Bubbling Over", "The Pantry", "Loose Spoons", "Two Cooks",
    "Bound Roots", "Glass and Ivy", "Heart of Thorns", "The Turning Vine", "Over the Pond",
    "Warm Strings", "Bow and Bridge", "The Low Notes", "A Longer Bar", "Duet",
    "Dust Sheets", "Old Trunks", "The Two Rooms", "Loose Boards", "Moth Season",
    "Down the Steps", "The Iron Hook", "Barrel Roll", "Deep Vaults", "Twin Tunnels",
    "Morning Bell", "The Blue Window", "Three Aisles", "The Choir", "All Souls",
    "The Gate", "Crooked Stones", "Two Plots", "The Far Fence", "Midnight Pair",
    "First Gear", "The Mainspring", "Counterweight", "The Escapement", "Two Hands",
    "The Invitation", "The Grand Stair", "The Mirror Walk", "The Last Waltz", "The Procession",
];

export function levelName(i: i32): string { return NAMES[i]; }

/** What a level shows for the first time. The game explains it once. */
export function lesson(i: i32): string {
    switch (i) {
        case 0: return "Aim at a ghost and shoot. Three of a kind walk free.";
        case 1: return "Tap the lantern to swap the ghost you hold.";
        case 2: return "Some ghosts carry a power. Free them to use it.";
        case 3: return "A rainbow ghost joins every color.";
        case 4: return "Matches fill the Banish bell. Ring it to clear a crowd.";
        case 9: return "Two lines walk at once. Watch both doors.";
        case 10: return "Veiled ghosts hide their color. Free a neighbor to lift the veil.";
        case 12: return "You cannot hit a ghost inside a tunnel.";
        case 20: return "Chained ghosts need two matches.";
    }
    return "";
}

/** Speed for each difficulty: calm, normal, fierce. */
const PACE: StaticArray<f64> = [0.78, 1.0, 1.2];

function place(lv: Level, all: Array<Shape>, shape: i32, mirror: i32): void {
    let s = all[shape], sx: f64 = (mirror & 1) != 0 ? -1 : 1, sz: f64 = (mirror & 2) != 0 ? -1 : 1;
    lv.tracks = s.tracks(sx, sz);
    lv.lanternX = s.lanternX * sx;
    lv.lanternZ = s.lanternZ * sz;
}

export function campaign(i: i32, difficulty: i32): Level {
    let lv = new Level(), o = i * COLS, t = TABLE;
    place(lv, shapes(), t[o], t[o + 1]);
    lv.colors = t[o + 2]; lv.total = t[o + 3]; lv.speed = <f64>t[o + 4] / 100 * PACE[difficulty];
    lv.veiled = t[o + 5]; lv.chained = t[o + 6]; lv.wild = t[o + 7]; lv.power = t[o + 8]; lv.run = t[o + 9];
    lv.rush = lv.tracks[0].length < 30 ? 0.30 : 0.36;
    lv.seed = 7919 * (i + 1);
    return lv;
}

export const DAILY: i32 = 1;
export const WEEKLY: i32 = 2;
export const ENDLESS: i32 = 3;
export const TWISTS: StaticArray<string> = ["Swift feet", "Heavy veils", "Rainbow crowd", "Iron chains"];

/** A run that is the same for everyone with the same seed. */
export function seeded(mode: i32, seed: i32, difficulty: i32): Level {
    let r = new Rng(seed * 4 + mode), lv = new Level(), all = shapes();
    let shape = r.int(PAIRS);
    while (mode == ENDLESS && all[shape].lines[0].length < 40) { shape = r.int(PAIRS); }
    place(lv, all, shape, r.int(4));
    lv.seed = seed * 31 + mode;
    lv.speed = 0.60 * PACE[difficulty];
    lv.colors = 4; lv.total = 70; lv.veiled = 6; lv.chained = 5; lv.wild = 4; lv.power = 10; lv.run = 46;
    if (mode == WEEKLY) {
        lv.colors = 5; lv.total = 100; lv.run = 48;
        switch (seed % 4) {
            case 0: lv.speed *= 1.25; break;
            case 1: lv.veiled = 22; break;
            case 2: lv.wild = 14; lv.speed *= 1.12; break;
            default: lv.chained = 20; break;
        }
    } else if (mode == ENDLESS) {
        lv.endless = true; lv.colors = 3; lv.veiled = 4; lv.chained = 4; lv.candles = 3; lv.speed *= 0.92;
    }
    return lv;
}

export function seededRoom(mode: i32, seed: i32): i32 { return (seed * 7 + mode * 5) % ROOMS; }
