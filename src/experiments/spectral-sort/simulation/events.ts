// What happened during a step. Sound, haptics, effects and HUD read these; the rules never call them.
export const EV_FIRE: number = 1;      // a: color
export const EV_SWAP: number = 2;      // a: color now held
export const EV_JOIN: number = 3;      // a: color, a shot takes its place in the line
export const EV_POP: number = 4;       // a: color, b: order in the group (one for each ghost)
export const EV_MATCH: number = 5;     // a: group size, b: chain depth, v: points
export const EV_MISS: number = 6;      // a: color
export const EV_CLASH: number = 7;     // two parts of a line meet, v: closing speed
export const EV_FREED: number = 8;     // a: color, a veil lifts or a chain breaks
export const EV_BREACH: number = 9;    // a: candles left
export const EV_DANGER: number = 10;   // a: 1 enters, 0 leaves
export const EV_POWER: number = 11;    // a: power
export const EV_GAP: number = 12;      // a: gaps passed, v: points
export const EV_WISP: number = 13;     // a: 1 appears, 2 caught, 0 fades, v: points
export const EV_READY: number = 14;    // Banish is full
export const EV_ARM: number = 15;      // a: 1 armed, 0 canceled
export const EV_BANISH: number = 16;   // a: ghosts banished
export const EV_WIN: number = 17;
export const EV_LOSE: number = 18;
export const EV_BOSS: number = 19;     // a: 0 hurt, 1 hides colors, 2 drives the line, 3 gives up. b: health left
export const EV_STREAK: number = 20;   // a: hits in a row, sent for every fifth

export class SimEvent {
    kind: number = 0;
    a: number = 0;
    b: number = 0;
    v: number = 0;
    x: number = 0;
    y: number = 0;
    z: number = 0;
}

/** Reused storage, so play allocates nothing for each frame. */
export class EventQueue {
    count: number = 0;
    private items: SimEvent[] = [];

    push(kind: number, a: number = 0, b: number = 0, v: number = 0, x: number = 0, y: number = 0, z: number = 0): void {
        if (this.count === this.items.length) { this.items.push(new SimEvent()); }
        let e = this.items[this.count++];
        e.kind = kind; e.a = a; e.b = b; e.v = v;
        e.x = x; e.y = y; e.z = z;
    }

    get(i: number): SimEvent { return this.items[i]; }
    clear(): void { this.count = 0; }
}
