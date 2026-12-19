import { Layout, Context } from "rive/host";
import { Renderer } from "rive/renderer";
import { RenderCore } from "./render_core";

export class LookMacro extends Layout {
    core: RenderCore = new RenderCore(
        "scene_macro",
        "post_macro",
        "LOOK 01 / 04  ·  SÉANCE TABLE",
        "Macro product photography",
    );

    override init(context: Context): boolean {
        return this.core.init(context);
    }

    override resize(width: f64, height: f64, scale: f64): void {
        this.core.resize(width, height, scale);
    }

    override draw(renderer: Renderer): void {
        this.core.draw(renderer);
    }
}
