// Deterministic random numbers. The same seed gives the same run on every device.
export class Rng {
    private s: u32;

    constructor(seed: i32) {
        let v = <u32>seed * 2654435761 + 1013904223;
        this.s = v == 0 ? 1 : v;
    }

    next(): u32 {
        let x = this.s;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        this.s = x;
        return x;
    }

    /** Integer in [0, n). */
    int(n: i32): i32 {
        return n <= 1 ? 0 : <i32>(this.next() % <u32>n);
    }

    /** Number in [0, 1). */
    unit(): f64 {
        return <f64>this.next() / 4294967296.0;
    }
}
