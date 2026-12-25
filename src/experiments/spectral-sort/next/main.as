import { Layout, Context } from "rive/host";
import { Renderer } from "rive/renderer";
import { Track } from "./sim/track";
import { Level, Sim } from "./sim/sim";

export class Game extends Layout {
    sim: Sim? = null;
    override init(context: Context): bool {
        let level = new Level();
        level.tracks = [new Track([-8, 0, 0, 0, 0, 0, 4, 0, 8, 0, 0, 0])];
        this.sim = new Sim(level);
        return true;
    }
    override advance(seconds: f64): bool { this.sim!.advance(seconds); return true; }
    override draw(renderer: Renderer): void {}
}
