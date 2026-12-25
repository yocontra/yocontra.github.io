// The bridge to the page or the app around the game: save text, clock, keys, haptics and safe areas.
import { Context } from "rive/host";
import { ViewModel } from "rive/data";

export const BUZZ_MATCH: i32 = 1;
export const BUZZ_BIG: i32 = 2;
export const BUZZ_CHAIN: i32 = 3;
export const BUZZ_FIRE: i32 = 4;
export const BUZZ_JOIN: i32 = 5;
export const BUZZ_MISS: i32 = 6;
export const BUZZ_BREACH: i32 = 7;
export const BUZZ_WIN: i32 = 8;
export const BUZZ_LOSE: i32 = 9;
export const BUZZ_TICK: i32 = 10;
export const BUZZ_SWAP: i32 = 11;
export const BUZZ_BURST: i32 = 12;
export const BUZZ_STAR: i32 = 13;
export const BUZZ_GRAND: i32 = 14;
export const BUZZ_POWER: i32 = 15;

export class Host {
    haptics: bool = true;
    private vm: ViewModel?;
    private buzzes: i32 = 0;
    private paused: f64 = 0;
    private cursorSent: i32 = -1;

    constructor(ctx: Context) { this.vm = ctx.viewModel(); }

    private num(name: string): f64 {
        let v = this.vm;
        if (v == null) { return 0; }
        let p = v.getNumber(name);
        return p == null ? 0 : p.value;
    }
    private set(name: string, value: f64): void {
        let v = this.vm;
        if (v == null) { return; }
        let p = v.getNumber(name);
        if (p != null) { p.value = value; }
    }

    get boot(): string {
        let v = this.vm;
        if (v == null) { return ""; }
        let p = v.getString("boot");
        return p == null ? "" : p.value;
    }
    save(text: string): void {
        let v = this.vm;
        if (v == null) { return; }
        let p = v.getString("save");
        if (p != null) { p.value = text; }
    }
    ready(): void {
        let v = this.vm;
        if (v == null) { return; }
        let p = v.getBoolean("ready");
        if (p != null) { p.value = true; }
    }

    get day(): i32 { return <i32>Math.max(1, this.num("day")); }
    get week(): i32 { return <i32>Math.max(1, this.num("week")); }
    get touch(): bool { return this.num("touchUI") > 0.5; }
    get lessMotion(): bool { return this.num("reduceMotion") > 0.5; }
    get top(): f64 { return this.num("safeTop"); }
    get bottom(): f64 { return this.num("safeBottom"); }
    get left(): f64 { return this.num("safeLeft"); }
    get right(): f64 { return this.num("safeRight"); }

    /** The next key that the page sent, or 0. */
    key(): i32 {
        let k = <i32>this.num("key");
        if (k != 0) { this.set("key", 0); }
        return k;
    }

    /** True once each time the page went to the background. */
    wentAway(): bool {
        let n = this.num("autoPause");
        if (n <= this.paused) { return false; }
        this.paused = n;
        return true;
    }

    /** 0 arrow, 1 hand, 2 crosshair. */
    cursor(kind: i32): void {
        if (kind == this.cursorSent) { return; }
        this.cursorSent = kind;
        this.set("cursor", kind);
    }

    buzz(code: i32): void {
        if (!this.haptics) { return; }
        this.buzzes++;
        this.set("haptic", this.buzzes * 16 + code);
    }
}
