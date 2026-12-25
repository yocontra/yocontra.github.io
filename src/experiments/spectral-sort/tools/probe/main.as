import { Context, Layout } from "rive/host";
import { Renderer } from "rive/renderer";
import { campaign, LEVELS } from "./data/levels";
import { Bot } from "./sim/bot";
import { PLAYING, Sim, STEP, WON } from "./sim/sim";

const SEEDS: i32 = 3;
// An expert, a normal player and a beginner: seconds between shots, aim error, and the part of the targets that they see.
const PACE: StaticArray<f64> = [0.6, 0.95, 1.4];
const ERROR: StaticArray<f64> = [0.01, 0.035, 0.06];
const SIGHT: StaticArray<f64> = [1, 0.22, 0.10];
const LIMIT: f64 = 420;

export class Game extends Layout {
    private at: i32 = 0;
    private to: i32 = 0;
    private tune: bool = false;
    override init(ctx: Context): bool {
        let a = ctx.arg("from"), b = ctx.arg("to");
        this.at = a == null ? 0 : <i32>I32.parseInt(a);
        this.to = b == null ? LEVELS : <i32>I32.parseInt(b);
        this.tune = ctx.arg("tune") != null;
        return true;
    }
    override draw(r: Renderer): void {}
    override advance(dt: f64): bool {
        if (this.at >= this.to) { return true; }
        if (this.tune) { this.sweep(); return true; }
        let out = "LV " + this.at.toString();
        for (let skill = 0; skill < 3; skill++) {
            let wins = 0, time: f64 = 0, lit = 0, far: f64 = 0, shots = 0;
            for (let k = 0; k < SEEDS; k++) {
                let lv = campaign(this.at, 1);
                lv.seed += k * 101;
                let s = new Sim(lv), bot = new Bot(s, PACE[skill], ERROR[skill], k + 3, SIGHT[skill]), peak: f64 = 0;
                while (s.state == PLAYING && s.time < LIMIT) {
                    bot.step(STEP); s.events.clear();
                    for (let i = 0; i < s.lines.length; i++) { peak = Math.max(peak, 1 - s.lines[i].left / s.lines[i].track.length); }
                }
                if (s.state == WON) { wins++; lit += s.candles; }
                time += s.time; far += peak; shots += s.shots;
            }
            out += (skill == 0 ? " | good" : skill == 1 ? " | human" : " | new") + " w" + wins.toString() + " c" + lit.toString() + " t" + Math.round(time / <f64>SEEDS).toString() + " far" + Math.round(far / <f64>SEEDS * 100).toString() + " s" + (shots / SEEDS).toString();
        }
        console.log(out);
        this.at++;
        return true;
    }

    /** The normal player at nine speeds: how far the line gets, and the candles that are left. */
    private sweep(): void {
        let out = "LV " + this.at.toString();
        for (let m = 0; m < 9; m++) {
            let peakSum: f64 = 0, lit = 0;
            for (let k = 0; k < 6; k++) {
                let lv = campaign(this.at, 1);
                lv.seed += k * 101; lv.speed *= 0.6 + <f64>m * 0.15;
                let s = new Sim(lv), bot = new Bot(s, PACE[1], ERROR[1], k + 3, SIGHT[1]), peak: f64 = 0;
                while (s.state == PLAYING && s.time < LIMIT) {
                    bot.step(STEP); s.events.clear();
                    for (let i = 0; i < s.lines.length; i++) { peak = Math.max(peak, 1 - s.lines[i].left / s.lines[i].track.length); }
                }
                peakSum += peak; lit += s.candles;
            }
            out += " " + Math.round(peakSum / 6 * 100).toString() + "/" + lit.toString();
        }
        console.log(out);
        this.at++;
    }
}
