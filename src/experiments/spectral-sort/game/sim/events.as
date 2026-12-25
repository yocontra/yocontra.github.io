// What happened during a step. Sound, haptics, effects and HUD read these; the rules never call them.
export const EV_FIRE: i32 = 1;      // a: color
export const EV_SWAP: i32 = 2;      // a: color now held
export const EV_JOIN: i32 = 3;      // a: color, a shot takes its place in the line
export const EV_POP: i32 = 4;       // a: color, b: order in the group (one for each ghost)
export const EV_MATCH: i32 = 5;     // a: group size, b: chain depth, v: points
export const EV_MISS: i32 = 6;      // a: color
export const EV_CLASH: i32 = 7;     // two parts of a line meet, v: closing speed
export const EV_FREED: i32 = 8;     // a: color, a veil lifts or a chain breaks
export const EV_BREACH: i32 = 9;    // a: candles left
export const EV_DANGER: i32 = 10;   // a: 1 enters, 0 leaves
export const EV_POWER: i32 = 11;    // a: power
export const EV_GAP: i32 = 12;      // a: gaps passed, v: points
export const EV_WISP: i32 = 13;     // a: 1 appears, 2 caught, 0 fades, v: points
export const EV_READY: i32 = 14;    // Banish is full
export const EV_ARM: i32 = 15;      // a: 1 armed, 0 canceled
export const EV_BANISH: i32 = 16;   // a: ghosts banished
export const EV_WIN: i32 = 17;
export const EV_LOSE: i32 = 18;
export const EV_BOSS: i32 = 19;     // a: 0 hurt, 1 hides colors, 2 drives the line, 3 gives up. b: health left
export const EV_STREAK: i32 = 20;   // a: hits in a row, sent for every fifth

export class SimEvent {
    kind: i32 = 0;
    a: i32 = 0;
    b: i32 = 0;
    v: f64 = 0;
    x: f64 = 0;
    y: f64 = 0;
    z: f64 = 0;
}

/** Reused storage, so play allocates nothing for each frame. */
export class EventQueue {
    count: i32 = 0;
    private items: Array<SimEvent> = [];

    push(kind: i32, a: i32 = 0, b: i32 = 0, v: f64 = 0, x: f64 = 0, y: f64 = 0, z: f64 = 0): void {
        if (this.count == this.items.length) { this.items.push(new SimEvent()); }
        let e = this.items[this.count++];
        e.kind = kind; e.a = a; e.b = b; e.v = v;
        e.x = x; e.y = y; e.z = z;
    }

    get(i: i32): SimEvent { return this.items[i]; }
    clear(): void { this.count = 0; }
}
