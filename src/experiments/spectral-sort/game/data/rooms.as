// The look of the twelve rooms.
import { Model } from "./models";

export const ROOMS: i32 = 12;

export class Room {
    name: string;
    floor: string;
    scale: f64;               // texture repeats for each unit
    tint: StaticArray<f64>;
    key: StaticArray<f64>;    // main light
    sky: StaticArray<f64>;    // light from above and from below
    ground: StaticArray<f64>;
    runner: StaticArray<f64>;
    trim: StaticArray<f64>;
    dust: StaticArray<f64>;
    props: StaticArray<i32>;  // furniture around the board, clockwise from the far left corner

    constructor(name: string, floor: string, scale: f64, tint: StaticArray<f64>, key: StaticArray<f64>, sky: StaticArray<f64>, ground: StaticArray<f64>,
                runner: StaticArray<f64>, trim: StaticArray<f64>, dust: StaticArray<f64>, props: StaticArray<i32>) {
        this.name = name; this.floor = floor; this.scale = scale; this.tint = tint; this.key = key; this.sky = sky; this.ground = ground;
        this.runner = runner; this.trim = trim; this.dust = dust; this.props = props;
    }
}

const GOLD: StaticArray<f64> = [0.95, 0.58, 0.18];
const SILVER: StaticArray<f64> = [0.70, 0.76, 0.86];
const WARM: StaticArray<f64> = [2.7, 1.75, 1.0];
const MOON: StaticArray<f64> = [1.25, 1.65, 2.6];

export function makeRoom(i: i32): Room {
    switch (i) {
        case 0: return new Room("The Drawing Room", "parquet", 0.17, [0.95, 0.62, 0.45], WARM, [0.17, 0.20, 0.42], [0.10, 0.06, 0.07], [0.20, 0.012, 0.030], GOLD, [1.0, 0.6, 0.3],
            [Model.clock, Model.candles, Model.chair, Model.candelabra, Model.globe, Model.books, Model.chair, Model.candelabra, Model.urn, Model.books]);
        case 1: return new Room("The Library", "diagonal", 0.17, [0.70, 0.42, 0.28], [2.5, 1.8, 0.95], [0.12, 0.24, 0.28], [0.08, 0.06, 0.05], [0.012, 0.085, 0.060], GOLD, [0.9, 0.8, 0.4],
            [Model.books, Model.candelabra, Model.globe, Model.books, Model.clock, Model.books, Model.chair, Model.candles, Model.books, Model.chest]);
        case 2: return new Room("The Dining Hall", "marble", 0.20, [0.42, 0.34, 0.36], [2.8, 1.6, 0.85], [0.24, 0.14, 0.34], [0.10, 0.05, 0.06], [0.11, 0.016, 0.105], GOLD, [1.0, 0.5, 0.3],
            [Model.chair, Model.candelabra, Model.urn, Model.candelabra, Model.chair, Model.chair, Model.candelabra, Model.barrel, Model.candelabra, Model.chair]);
        case 3: return new Room("The Kitchen", "tiles", 0.22, [0.55, 0.62, 0.60], [2.6, 1.8, 1.15], [0.16, 0.26, 0.30], [0.08, 0.07, 0.06], [0.25, 0.07, 0.012], SILVER, [1.0, 0.7, 0.4],
            [Model.barrel, Model.crate, Model.pumpkin, Model.barrel, Model.candles, Model.crate, Model.pumpkin, Model.barrel, Model.candles, Model.crate]);
        case 4: return new Room("The Conservatory", "cobble", 0.16, [0.48, 0.60, 0.46], [1.6, 2.1, 1.7], [0.14, 0.32, 0.30], [0.05, 0.10, 0.06], [0.020, 0.11, 0.035], GOLD, [0.5, 1.0, 0.5],
            [Model.topiary, Model.urn, Model.topiary, Model.candles, Model.topiary, Model.urn, Model.pumpkin, Model.topiary, Model.candles, Model.urn]);
        case 5: return new Room("The Music Room", "diagonal", 0.15, [0.85, 0.50, 0.50], [2.4, 1.6, 1.5], [0.26, 0.16, 0.42], [0.09, 0.05, 0.08], [0.040, 0.022, 0.18], GOLD, [0.9, 0.5, 1.0],
            [Model.urn, Model.candelabra, Model.organ, Model.candelabra, Model.chair, Model.chair, Model.books, Model.candelabra, Model.globe, Model.chair]);
        case 6: return new Room("The Attic", "boards", 0.16, [0.60, 0.50, 0.44], [1.7, 1.75, 2.0], [0.16, 0.20, 0.36], [0.07, 0.06, 0.06], [0.13, 0.055, 0.020], SILVER, [0.8, 0.8, 0.9],
            [Model.chest, Model.crate, Model.clock, Model.books, Model.crate, Model.globe, Model.chest, Model.candles, Model.chair, Model.crate]);
        case 7: return new Room("The Cellar", "stone", 0.17, [0.46, 0.44, 0.46], [2.5, 1.35, 0.60], [0.10, 0.14, 0.28], [0.08, 0.045, 0.03], [0.12, 0.010, 0.014], SILVER, [1.0, 0.5, 0.2],
            [Model.barrel, Model.barrel, Model.candles, Model.crate, Model.barrel, Model.pillar, Model.barrel, Model.candles, Model.chest, Model.pillar]);
        case 8: return new Room("The Chapel", "stone", 0.15, [0.58, 0.60, 0.72], MOON, [0.18, 0.24, 0.52], [0.06, 0.05, 0.10], [0.018, 0.030, 0.17], GOLD, [0.6, 0.8, 1.0],
            [Model.pillar, Model.candelabra, Model.organ, Model.candelabra, Model.pillar, Model.pillar, Model.candles, Model.urn, Model.candles, Model.pillar]);
        case 9: return new Room("The Graveyard", "earth", 0.15, [0.42, 0.46, 0.50], MOON, [0.12, 0.24, 0.42], [0.04, 0.07, 0.07], [0.060, 0.035, 0.10], SILVER, [0.4, 1.0, 0.9],
            [Model.tree, Model.grave, Model.grave, Model.fence, Model.tree, Model.grave, Model.pumpkin, Model.grave, Model.candles, Model.grave]);
        case 10: return new Room("The Clock Tower", "boards", 0.19, [0.72, 0.56, 0.36], [2.7, 2.0, 0.95], [0.20, 0.20, 0.36], [0.09, 0.07, 0.04], [0.075, 0.060, 0.070], GOLD, [1.0, 0.8, 0.4],
            [Model.clock, Model.candles, Model.clock, Model.crate, Model.clock, Model.clock, Model.chest, Model.candelabra, Model.crate, Model.clock]);
        default: return new Room("The Ballroom", "marble", 0.17, [0.80, 0.72, 0.78], [2.7, 2.0, 1.75], [0.30, 0.22, 0.52], [0.12, 0.07, 0.10], [0.22, 0.010, 0.075], GOLD, [1.0, 0.7, 0.9],
            [Model.pillar, Model.candelabra, Model.urn, Model.candelabra, Model.pillar, Model.pillar, Model.candelabra, Model.urn, Model.candelabra, Model.pillar]);
    }
}
