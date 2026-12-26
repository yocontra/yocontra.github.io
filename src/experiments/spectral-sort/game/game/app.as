// The flow of the game: which screen shows, which level runs and what the player presses.
import { Context } from "rive/host";
import { GamepadEvent } from "rive/events";
import { Renderer } from "rive/renderer";
import { campaign, DAILY, ENDLESS, lesson, LEVELS, levelName, PER_ROOM, seeded, seededRoom, TWISTS, WEEKLY } from "../data/levels";
import { makeRoom, Room, ROOMS } from "../data/rooms";
import { Quality } from "../render/quality";
import { Stage } from "../render/stage";
import { Bot } from "../sim/bot";
import { Level, PLAYING, Sim, STEP, WON } from "../sim/sim";
import { Ui } from "../ui/kit";
import { Screens } from "../ui/screens";
import { Feedback } from "./feedback";
import { BUZZ_STAR, BUZZ_TICK, Host } from "./host";
import { Save } from "./save";
import { Sound } from "./sound";

export const enum Screen { title, rooms, play, pause, won, lost, settings }

const FADE_OUT: f64 = 0.22;
const FADE_IN: f64 = 0.38;
const TURN: f64 = 1.5;       // radians each second when a key is held
const END_WAIT: f64 = 1.5;   // time from the last ghost to the result

export class App {
    host: Host;
    save: Save = new Save();
    sound: Sound;
    stage: Stage;
    ui: Ui;
    screens: Screens;
    feedback: Feedback;
    quality: Quality = new Quality();
    sim: Sim;
    room: Room;
    screen: Screen = Screen.title;
    under: Screen = Screen.title;   // where settings goes back to
    mode: i32 = 0;                  // 0 is the campaign
    level: i32 = 0;
    page: i32 = 0;                  // the room on the room screen
    seed: i32 = 1;
    hint: string = "";
    hintLeft: f64 = 0;
    stars: i32 = 0;
    record: bool = false;
    since: f64 = 0;                 // time on this screen
    shownScore: f64 = 0;
    private scale: f64 = 1;
    private booted: bool = false;
    private bot: Bot? = null;       // plays behind the title and the room screen
    private pageKeys: bool = false; // the page sends the keys, so the same key from the runtime is ignored
    private pilot: Bot? = null;     // plays the real game in checks
    private keyTime: f64 = -1;      // when the runtime last sent a key
    private quiet: Array<i32> = [7, 9]; // volumes from before mute
    private pointer: i32 = -1;      // the finger that aims
    private kept: bool = false;     // the result is stored
    private saved: string = "";
    private fade: f64 = 1;
    private fading: i32 = -1;       // 1 darkens, -1 brightens
    private idle: bool = false;     // the fade that runs only starts the demo again
    private todo: (() => void)? = null;
    private turning: f64 = 0;
    private turnTime: f64 = 0;
    private stickX: f64 = 0;
    private stickY: f64 = 0;
    private pad: i32 = 0;           // buttons that are down, as bits
    private aimDrag: bool = false;
    private ended: f64 = 0;
    private starShown: i32 = 0;

    constructor(ctx: Context) {
        this.host = new Host(ctx);
        this.sound = new Sound(ctx);
        this.stage = new Stage(ctx);
        this.ui = new Ui(ctx);
        this.screens = new Screens();
        this.feedback = new Feedback(this.stage, this.sound, this.host);
        this.room = makeRoom(0);
        this.sim = new Sim(campaign(4, 1));
        this.load(campaign(4, 1), 0, true);
        this.sound.track("music_menu");
        let jump = ctx.arg("level");
        if (jump != null) { this.debug(jump, ctx.arg("auto")); }
    }

    /** Opens a level at once, for checks: --arg level=12. With --arg auto=1.2 a bot shoots every 1.2 seconds. */
    private debug(text: string, auto: string?): void {
        this.level = Math.min(LEVELS - 1, I32.parseInt(text)) as i32;
        this.begin(0);
        this.screen = Screen.play;
        if (auto != null) { this.pilot = new Bot(this.sim, F64.parseFloat(auto), 0.02, 4); }
    }

    resize(w: f64, h: f64, scale: f64): void {
        if (w <= 0 || h <= 0) { return; }
        this.scale = scale;
        this.ui.size(w, h);
        this.fit();
        this.quality.rest();
    }

    private fit(): void {
        let ui = this.ui, u = ui.u;
        ui.top = this.host.top; ui.bottom = this.host.bottom; ui.left = this.host.left; ui.right = this.host.right;
        if (ui.w <= 0) { return; }
        this.stage.scene.resize(ui.w, ui.h, this.scale, this.quality.pixels);
        this.stage.scene.camera.fit(ui.w, ui.h, ui.top + (ui.tall ? 76 : 40) * u, ui.bottom + (ui.tall ? 92 : 14) * u, ui.tall ? 0 : Math.max(ui.left, ui.right) + 48 * u);
    }

    // ---- flow

    /** Darkens the screen, runs the action and shows the result. */
    go(action: () => void): void {
        // An action of the player replaces a restart of the demo.
        if (this.fading == 1 && !this.idle) { return; }
        this.idle = false;
        this.todo = action;
        this.fading = 1;
    }

    show(s: Screen): void {
        this.screen = s;
        this.turning = 0; this.aimDrag = false;
        this.since = 0;
        this.ui.focus = "";
    }

    private load(level: Level, room: i32, demo: bool): void {
        this.sim = new Sim(level);
        this.room = makeRoom(room);
        this.feedback.clear();
        this.stage.build(this.room, level);
        let t = level.tracks[0];
        t.at(t.length * 0.25);
        this.sim.aim(t.x, t.z);
        this.pilot = null;
        this.bot = demo ? new Bot(this.sim, 1.0, 0.015, 9) : null;
        if (this.bot != null) { this.bot!.rays = 3; }
        this.ended = 0; this.kept = false; this.shownScore = 0;
    }

    /** Starts a run. 0 is the campaign level, the others are seeded. */
    begin(mode: i32): void {
        this.mode = mode;
        let d = this.save.difficulty;
        if (mode == 0) {
            this.load(campaign(this.level, d), this.level / PER_ROOM, false);
            this.hint = lesson(this.level);
        } else {
            this.seed = mode == DAILY ? this.host.day : mode == WEEKLY ? this.host.week : this.save.freed + this.host.day;
            // Everyone gets the same speed in the daily and the weekly run.
            this.load(seeded(mode, this.seed, mode == ENDLESS ? d : 1), seededRoom(mode, this.seed), false);
            this.hint = mode == WEEKLY ? TWISTS[this.seed % 4] : "";
        }
        this.hintLeft = this.hint == "" ? 0 : 8;
        this.sound.track(this.sim.level.boss > 0 ? "music_boss" : ["music_a", "music_b", "music_c", "music_d"][(mode == 0 ? this.level / PER_ROOM : this.seed) % 4]);
        this.sound.play("start", 0.8);
        this.stage.scene.camera.intro = this.feedback.calm ? 0 : 1;
        this.show(Screen.play);
    }

    title(): void { this.demo(this.save.open / PER_ROOM); this.show(Screen.title); }

    openRooms(): void { this.page = this.save.open / PER_ROOM; this.demo(this.page); this.show(Screen.rooms); }

    turnPage(by: i32): void {
        let to = this.page + by;
        if (to < 0 || to >= ROOMS) { return; }
        this.sound.play("swap", 0.7);
        this.go(() => { this.page = to; this.demo(to); let f = this.ui.focus; this.show(Screen.rooms); if (to > 0 && to < ROOMS - 1) { this.ui.focus = f; } });
    }

    private demo(room: i32): void {
        this.load(campaign(room * PER_ROOM + 2, 1), room, true);
        this.sound.track("music_menu");
    }

    get title_(): string {
        if (this.mode == DAILY) { return "Daily Procession"; }
        if (this.mode == WEEKLY) { return "Weekly Procession"; }
        return this.mode == ENDLESS ? "Endless Night" : levelName(this.level);
    }
    get last(): bool { return this.mode != 0 || this.level == LEVELS - 1; }

    store(): void {
        this.host.haptics = this.save.haptics;
        this.sound.music = <f64>this.save.music / 10;
        this.sound.effects = <f64>this.save.sound / 10;
        this.feedback.calm = this.save.calm || this.host.lessMotion;
        let text = this.save.write();
        if (text == this.saved || !this.booted) { return; }
        this.saved = text;
        this.host.save(text);
    }

    /** Stores the result at once. The screen for it comes a moment later. */
    private keep(): void {
        this.kept = true;
        let s = this.sim, v = this.save, won = s.state == WON;
        v.freed += s.freed;
        if (s.bestCombo > v.combo) { v.combo = s.bestCombo; }
        this.stars = won ? Math.max(1, 3 - (s.level.candles - s.candles)) as i32 : 0;
        this.record = false; this.starShown = 0;
        if (this.mode == 0) { if (won) { this.record = v.win(this.level, this.stars, s.score); } }
        else if (this.mode == DAILY) { this.record = v.daily(this.seed, s.score, won); }
        else if (this.mode == WEEKLY) {
            if (v.weeklyWeek != this.seed) { v.weeklyWeek = this.seed; v.weeklyBest = 0; }
            if (s.score > v.weeklyBest) { v.weeklyBest = s.score; this.record = true; }
        } else if (s.score > v.endlessBest) { v.endlessBest = s.score; this.record = true; }
        this.store();
    }

    // ---- each frame

    advance(dt: f64): void {
        dt = Math.min(0.1, Math.max(0, dt));
        if (!this.booted) {
            this.save = Save.read(this.host.boot);
            this.booted = true;
            this.saved = this.save.write();
            this.store();
            this.host.ready();
        }
        this.ui.time += dt; this.since += dt;
        this.watch(dt);
        this.pressFocused();
        this.sound.tick(dt);
        this.feedback.tick(dt);
        let live = this.screen != Screen.pause && !(this.screen == Screen.settings && this.under == Screen.pause);
        if (live) { this.play(dt * this.feedback.speed, dt); }
        this.stage.show(this.sim, live ? dt * this.feedback.speed : 0, this.screen == Screen.play && this.bot == null);
        this.moveFade(dt);
        if (this.quality.frame(dt)) { this.fit(); }
    }

    private watch(dt: f64): void {
        let h = this.host, ui = this.ui;
        if (h.top != ui.top || h.bottom != ui.bottom || h.left != ui.left || h.right != ui.right) { this.fit(); }
        if (h.wentAway() && this.screen == Screen.play) { this.pause(); }
        let k = h.key();
        if (k > 0) {
            // The runtime may have handled this first key already.
            let twice = !this.pageKeys && this.ui.time - this.keyTime < 0.2;
            this.pageKeys = true;
            if (twice) { this.turning = 0; } else { this.pageKey(k); }
        }
        let v = this.stickX * this.stickX + this.stickY * this.stickY;
        if (this.screen == Screen.play && v > 0.2) {
            // The stick points where to aim, as the player sees it.
            let c = this.stage.scene.camera, l = this.sim.level;
            this.sim.aim(l.lanternX + this.stickX * c.rx + this.stickY * Math.sin(c.yaw), l.lanternZ + this.stickX * c.rz + this.stickY * Math.cos(c.yaw));
        }
        if (this.turning != 0 && this.screen == Screen.play) {
            this.turnTime += dt;
            this.sim.turn(this.turning * dt * TURN * Math.min(1.5, 0.25 + this.turnTime * 1.8));
        }
        h.cursor(ui.over ? 1 : this.screen == Screen.play && this.bot == null ? 2 : 0);
    }

    private play(dt: f64, real: f64): void {
        let s = this.sim;
        if (this.bot != null) {
            // The demo starts over before it ends.
            let n = Math.min(4, Math.round(dt / STEP));
            for (let i = 0; i < n; i++) { this.bot!.step(STEP); }
            s.events.clear();
            if (s.state != PLAYING && this.fading != 1) {
                this.go(() => { this.demo(this.screen == Screen.rooms ? this.page : this.save.open / PER_ROOM); });
                this.idle = true;
            }
            return;
        }
        if (this.pilot != null) { this.pilot!.act(dt); }
        s.advance(dt);
        this.feedback.read(s);
        this.feedback.danger(s, real);
        this.hintLeft = Math.max(0, this.hintLeft - real);
        this.shownScore += (<f64>s.score - this.shownScore) * Math.min(1, real * 9);
        if (s.state != PLAYING && (this.screen == Screen.play)) {
            if (!this.kept) { this.keep(); }
            this.ended += real;
            if (this.ended > END_WAIT) { this.show(s.state == WON ? Screen.won : Screen.lost); }
        }
        if (this.screen == Screen.won && this.starShown < this.stars && this.since > 0.45 + <f64>this.starShown * 0.38) {
            this.starShown++;
            this.sound.play("star_" + this.starShown.toString());
            this.host.buzz(BUZZ_STAR);
        }
    }

    private moveFade(dt: f64): void {
        if (this.fading == 1) {
            this.fade = Math.min(1, this.fade + dt / FADE_OUT);
            if (this.fade >= 1) {
                let t = this.todo;
                this.todo = null; this.fading = -1;
                if (t != null) { t(); }
            }
        } else if (this.stage.scene.ready) { this.fade = Math.max(0, this.fade - dt / FADE_IN); }
    }

    draw(r: Renderer): void {
        if (this.ui.w <= 0) { return; }
        this.stage.scene.draw(r, this.ui.w, this.ui.h);
        this.ui.begin(r);
        this.screens.draw(this);
        if (this.ui.pressed != "") { this.sound.play(this.ui.pressed == "back" ? "back" : "click", 0.8); this.host.buzz(BUZZ_TICK); }
        this.ui.end();
        if (this.fade > 0) { this.ui.alpha = 1; this.ui.veil((<u32>(this.fade * 255) << 24) | 0x08040C); }
    }

    // ---- input

    pause(): void { if (this.screen == Screen.play && this.sim.state == PLAYING) { this.turning = 0; this.show(Screen.pause); } }

    private aimAt(x: f64, y: f64): void {
        let c = this.stage.scene.camera;
        c.pick(x, y, 0.4);
        this.sim.aim(c.px, c.pz);
    }

    get aiming(): bool { return this.screen == Screen.play && this.bot == null && this.sim.state == PLAYING && this.fading != 1; }

    pointerDown(x: f64, y: f64, button: i32, id: i32 = 0): void {
        // One finger acts at a time: a second one on a button works while the first one aims.
        if (this.aimDrag && id != this.pointer && this.ui.at(x, y) == "") { return; }
        if (this.ui.press(x, y) || !this.aiming) { return; }
        if (button == 1 || button == 2) { this.sim.swap(); return; }
        this.aimDrag = true; this.pointer = id;
        this.aimAt(x, y);
    }
    pointerMove(x: f64, y: f64, id: i32 = 0): void {
        if (this.aimDrag && id != this.pointer) { return; }
        this.ui.px = x; this.ui.py = y;
        if (this.aiming && (this.aimDrag || !this.ui.down) && !this.host.touch || this.aimDrag) { this.aimAt(x, y); }
    }
    pointerUp(x: f64, y: f64, id: i32 = 0): void {
        if (this.aimDrag && id == this.pointer) { this.ui.down = false; } else { this.ui.release(x, y); return; }
        let onButton = this.ui.at(x, y) != "";
        this.aimDrag = false;
        if (onButton || !this.aiming) { return; }
        this.aimAt(x, y);
        this.shoot();
    }

    shoot(): void { if (this.aiming && this.sim.fire() && this.hintLeft > 1.5 && this.sim.shots > 2) { this.hintLeft = 1.5; } }

    /** Focus moves and presses that work the same for keys, remotes and gamepads. */
    private step(dx: f64, dy: f64): void {
        if (this.ui.move(dx, dy)) { this.sound.play("click", 0.4); this.host.buzz(BUZZ_TICK); return; }
        if (this.screen == Screen.rooms && dx != 0) { this.turnPage(dx > 0 ? 1 : -1); }
    }
    private pressFocused(): void { if (this.ui.focus == "" && this.ui.keys) { this.ui.focus = this.screens.first(this); } }

    private back(): void {
        switch (this.screen) {
            case Screen.play: this.pause(); break;
            case Screen.pause: this.show(Screen.play); break;
            case Screen.settings: this.closeSettings(); break;
            case Screen.rooms: case Screen.won: case Screen.lost: this.go(() => { this.title(); }); break;
            default: break;
        }
        this.sound.play("back", 0.8);
    }
    openSettings(): void { this.under = this.screen; this.show(Screen.settings); }
    closeSettings(): void { this.store(); this.show(this.under); }

    private action(): void {
        if (this.screen == Screen.play) { this.shoot(); return; }
        this.ui.keys = true;
        if (this.ui.focus == "") { this.ui.focus = this.screens.first(this); }
        this.ui.accept();
    }

    private mute(): void {
        let v = this.save, on = v.music + v.sound > 0;
        if (on) { this.quiet = [v.music, v.sound]; }
        v.music = on ? 0 : this.quiet[0]; v.sound = on ? 0 : this.quiet[1];
        this.store();
    }

    /** Keys that the page forwards, see keyToCode in web/Game.tsx. */
    private pageKey(k: i32): void {
        let playing = this.screen == Screen.play;
        if (k == 10) { this.action(); }
        else if (k == 11 || k == 14) { this.back(); }
        else if (k == 12) { if (playing || this.screen == Screen.lost) { this.go(() => { this.begin(this.mode); }); } }
        else if (k == 13) { this.mute(); }
        else if (k == 15) { if (playing) { this.sim.turn(-0.07); } else { this.step(-1, 0); } }
        else if (k == 16) { if (playing) { this.sim.turn(0.07); } else { this.step(1, 0); } }
        else if (k == 17) { if (playing) { this.sim.swap(); } else { this.step(0, 1); } }
        else if (k == 18 && playing) { this.sim.arm(); }
    }

    /** Keys and TV remotes in native hosts. key uses the GLFW numbers. */
    keyboard(key: i32, phase: string): bool {
        let playing = this.screen == Screen.play, up = phase == "up";
        if (up) { this.turning = 0; }
        this.keyTime = this.ui.time;
        // The page sends every key but Up.
        if (this.pageKeys && key != 265) { return false; }
        if (key == 263 || key == 262) {
            let d: f64 = key == 262 ? 1 : -1;
            if (playing) { if (up) { this.turning = 0; } else if (phase == "down") { this.turning = d; this.turnTime = 0; } }
            else if (!up) { this.step(d, 0); }
            return true;
        }
        if (phase != "down") { return key == 32 || key == 257; }
        if (key == 264) { if (playing) { this.sim.swap(); } else { this.step(0, 1); } }
        else if (key == 265) { if (playing) { this.sim.arm(); } else { this.step(0, -1); } }
        else if (key == 32 || key == 257 || key == 335) { this.action(); }
        else if (key == 256 || key == 80 || key == 259) { this.back(); }
        else if (key == 82) { this.pageKey(12); }
        else if (key == 77) { this.pageKey(13); }
        else if (key == 83) { this.pageKey(17); }
        else if (key == 66) { this.pageKey(18); }
        else { return false; }
        return true;
    }

    gamepad(e: GamepadEvent): void {
        this.stickX = e.leftX; this.stickY = e.leftY;
        let playing = this.screen == Screen.play, x = this.stickX, y = this.stickY;
        let left = e.dpadLeft || (!playing && x < -0.6), right = e.dpadRight || (!playing && x > 0.6);
        let up = e.dpadUp || (!playing && y < -0.6), down = e.dpadDown || (!playing && y > 0.6);
        let fire = e.south || e.rightTriggerPressed, swap = e.west || e.leftShoulder, bell = e.north || e.rightShoulder;
        let now = (left ? 1 : 0) | (right ? 2 : 0) | (up ? 4 : 0) | (down ? 8 : 0) | (fire ? 16 : 0) | (e.east ? 32 : 0) | (swap ? 64 : 0)
            | (bell ? 128 : 0) | (e.start ? 256 : 0);
        let hit = now & ~this.pad;   // only new presses act
        this.pad = now;
        if (playing) {
            let d: f64 = left ? -1 : right ? 1 : 0;
            if (d != this.turning) { this.turning = d; this.turnTime = 0; }
        }
        if ((hit & 256) != 0) { this.back(); return; }
        if (playing) {
            if ((hit & 16) != 0) { this.shoot(); }
            if ((hit & (64 | 8)) != 0) { this.sim.swap(); }
            if ((hit & (128 | 4)) != 0) { this.sim.arm(); }
            return;
        }
        if ((hit & 16) != 0) { this.action(); }
        else if ((hit & 32) != 0) { this.back(); }
        else if ((hit & 1) != 0) { this.step(-1, 0); }
        else if ((hit & 2) != 0) { this.step(1, 0); }
        else if ((hit & 4) != 0) { this.step(0, -1); }
        else if ((hit & 8) != 0) { this.step(0, 1); }
    }

    /** The controller went away, so nothing stays pressed. */
    gamepadGone(): void { this.stickX = 0; this.stickY = 0; this.turning = 0; this.pad = 0; }
}
