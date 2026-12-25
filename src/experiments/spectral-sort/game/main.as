// The Procession. This file only connects the host to the app.
import { Context, Layout } from "rive/host";
import { GamepadEvent, KeyboardEvent, PointerEvent } from "rive/events";
import { Renderer } from "rive/renderer";
import { App } from "./game/app";

export class Game extends Layout {
    private app: App? = null;

    override init(context: Context): bool { this.app = new App(context); return true; }
    override resize(w: f64, h: f64, scale: f64): void { this.app!.resize(w, h, scale); }
    override advance(seconds: f64): bool { this.app!.advance(seconds); return true; }
    override draw(renderer: Renderer): void { this.app!.draw(renderer); }

    override pointerDown(e: PointerEvent): void { this.app!.pointerDown(e.position.x, e.position.y, e.button, <i32>e.id); e.hit(); }
    override pointerMove(e: PointerEvent): void { this.app!.pointerMove(e.position.x, e.position.y, <i32>e.id); e.hit(); }
    override pointerUp(e: PointerEvent): void { this.app!.pointerUp(e.position.x, e.position.y, <i32>e.id); e.hit(); }
    override keyboardEvent(e: KeyboardEvent): bool { return this.app!.keyboard(<i32>e.key, e.phase); }
    override gamepadEvent(e: GamepadEvent): bool { this.app!.gamepad(e); return true; }
    override gamepadDisconnected(e: GamepadEvent): void { this.app!.gamepadGone(); }
}
