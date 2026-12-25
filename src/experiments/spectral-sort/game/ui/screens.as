// What each screen looks like. Buttons call the app; nothing here changes the rules.
import { ENDLESS, levelName, LEVELS, PER_ROOM, TWISTS } from "../data/levels";
import { ROOMS } from "../data/rooms";
import { KIND_BOSS } from "../sim/line";
import { App, Screen } from "../game/app";
import { Save } from "../game/save";
import { BODY, CENTER, CREAM, DIM, GOLD, ITALIC, LEFT, RIGHT, ROSE, TITLE, Ui } from "./kit";

export const GHOST_ICONS: StaticArray<string> = ["icon_candle", "icon_diver", "icon_widow", "icon_jester", "icon_sheet"];
const DIFFICULTY: StaticArray<string> = ["Calm", "Normal", "Fierce"];

/** 12345 becomes 12,345. */
export function grouped(v: i32): string {
    let s = v.toString(), out = "";
    for (let i = 0; i < s.length; i++) {
        if (i > 0 && (s.length - i) % 3 == 0) { out += ","; }
        out += s.charAt(i);
    }
    return out;
}

function ease(t: f64): f64 { let k = 1 - Math.min(1, Math.max(0, t)); return 1 - k * k * k; }

export class Screens {
    private taken: Array<f64> = [];  // places of the words: x, half width, baseline, size

    /** The button that gets the focus first. */
    first(a: App): string {
        switch (a.screen) {
            case Screen.title: return "play";
            case Screen.rooms: return "level" + (<i32>Math.min(PER_ROOM - 1, Math.max(0, a.save.open - a.page * PER_ROOM))).toString();
            case Screen.pause: return "resume";
            case Screen.won: return a.last ? "again" : "next";
            case Screen.lost: return "again";
            case Screen.settings: return "back";
        }
        return "";
    }

    draw(a: App): void {
        switch (a.screen) {
            case Screen.title: this.title(a); break;
            case Screen.rooms: this.rooms(a); break;
            case Screen.play: this.hud(a); break;
            case Screen.pause: this.hud(a, false); this.pause(a); break;
            case Screen.won: case Screen.lost: this.result(a); break;
            case Screen.settings: this.settings(a); break;
        }
    }

    // ---- title

    private title(a: App): void {
        let ui = a.ui, u = ui.u, x = ui.w * 0.5, t = ease(a.since / 0.8);
        ui.shade(-40 * u, -40 * u, ui.w + 80 * u, ui.h * 0.50, 0, 0xB0100616, 60 * u);
        ui.shade(-40 * u, ui.h * 0.66, ui.w + 80 * u, ui.h * 0.45, 0, 0xB0100616, 60 * u);
        ui.alpha = t;
        let big = Math.min(ui.w * 0.128, (ui.tall ? 62 : 58) * u), y = ui.top + ui.h * (ui.tall ? 0.17 : 0.22) - (1 - t) * 18 * u;
        ui.write("A Spectral Sort", x, y - big * 0.92, big * 0.36, ITALIC, GOLD, CENTER, true);
        ui.write("The Procession", x, y, big, TITLE, CREAM, CENTER, true);
        ui.draw(ui.box(x - big * 1.5, y + big * 0.30, big * 3, 1.2 * u, 1), ui.fill(0xAAE9B863));
        for (let i = 0; i < 5; i++) {
            let hop = Math.abs(Math.sin(ui.time * 3.2 - <f64>i * 0.55)) * 7 * u;
            ui.picture(GHOST_ICONS[i], x + (<f64>i - 2) * 46 * u, y + big * 0.30 + 34 * u - hop, 50 * u);
        }
        let w = Math.min(ui.w - 48 * u, 300 * u), h = 54 * u, by = ui.h - ui.bottom - (ui.tall ? 212 : 144) * u;
        if (ui.button("play", a.save.total > 0 ? "Continue" : "Begin", x - w * 0.5, by, w, h, true)) { a.go(() => { a.openRooms(); }); }
        this.runs(a, by + h + 14 * u);
        this.gear(a);
        if (a.save.total > 0) { this.total(ui, a.save, ui.w - ui.right - 18 * u, ui.top + 34 * u); }
    }

    private total(ui: Ui, s: Save, x: f64, y: f64): void {
        let u = ui.u;
        ui.write(s.total.toString() + " / " + (LEVELS * 3).toString(), x, y, 16 * u, BODY, CREAM, RIGHT, true);
        ui.star(x - ui.measure(s.total.toString() + " / " + (LEVELS * 3).toString(), 16 * u, BODY) - 14 * u, y - 6 * u, 9 * u, GOLD, 0xFF7A4A18);
    }

    private gear(a: App): void {
        let ui = a.ui, u = ui.u, x = ui.left + 32 * u, y = ui.top + 30 * u;
        if (ui.round("settings", x, y, 19 * u)) { a.openSettings(); }
        ui.icon("gear", x, y, 13 * u, CREAM);
    }

    private runs(a: App, y: f64): void {
        let ui = a.ui, u = ui.u, open = a.save.open >= 3;
        let ids: StaticArray<string> = ["daily", "weekly", "endless"], names: StaticArray<string> = ["Daily", "Weekly", "Endless"];
        let gap = 10 * u, w = Math.min((ui.w - 48 * u - gap * 2) / 3, 150 * u), x = ui.w * 0.5 - w * 1.5 - gap;
        for (let i = 0; i < 3; i++) {
            let mode = i + 1, bx = x + <f64>i * (w + gap);
            if (!open) { ui.alpha *= 0.55; }
            if (ui.button(ids[i], names[i], bx, y, w, 42 * u) && open) { a.go(() => { a.begin(mode); }); }
            let note = !open ? "" : i == 0 ? (a.save.dailyStreak > 0 && a.save.dailyDay >= a.host.day - 1 ? a.save.dailyStreak.toString() + " day streak" : "New today")
                : i == 1 ? TWISTS[a.host.week % 4] : a.save.endlessBest > 0 ? grouped(a.save.endlessBest) : "How long?";
            ui.write(note, bx + w * 0.5, y + 60 * u, 12 * u, BODY, DIM, CENTER, true);
            ui.alpha = 1;
        }
        if (!open) { ui.write("Win three levels to open these", ui.w * 0.5, y + 60 * u, 13 * u, BODY, DIM, CENTER, true); }
    }

    // ---- rooms

    private rooms(a: App): void {
        let ui = a.ui, u = ui.u, x = ui.w * 0.5, r = a.page, t = ease(a.since / 0.5);
        ui.shade(-40 * u, -40 * u, ui.w + 80 * u, ui.top + 130 * u, 0, 0xC0100616, 40 * u);
        ui.write("Room " + (r + 1).toString() + " of " + ROOMS.toString(), x, ui.top + 30 * u, 13 * u, BODY, GOLD, CENTER, true);
        ui.write(a.room.name, x, ui.top + 62 * u, 32 * u, TITLE, CREAM, CENTER, true);
        this.total(ui, a.save, ui.w - ui.right - 18 * u, ui.top + 34 * u);
        let bx = ui.left + 32 * u, by = ui.top + 30 * u;
        if (ui.round("back", bx, by, 19 * u)) { a.go(() => { a.title(); }); }
        ui.icon("back", bx, by, 14 * u, CREAM);

        let w = Math.min(ui.w - 24 * u, 520 * u), h = 150 * u, y = ui.h - ui.bottom - h - 16 * u + (1 - t) * 40 * u;
        ui.alpha = t;
        ui.panel(x - w * 0.5, y, w, h);
        let slot = (w - 28 * u) / <f64>PER_ROOM, size = Math.min(27 * u, slot * 0.40), focus = a.save.open;
        for (let i = 0; i < PER_ROOM; i++) {
            let n = r * PER_ROOM + i, cx = x - w * 0.5 + 14 * u + slot * (<f64>i + 0.5), cy = y + 58 * u, open = n <= a.save.open;
            if (ui.round("level" + i.toString(), cx, cy, size, n == a.save.open) && open) { a.go(() => { a.level = n; a.begin(0); }); }
            if (!open) { ui.icon("lock", cx, cy, size * 0.62, 0x99B7A6BE); }
            else { ui.write((n + 1).toString(), cx, cy + size * 0.27, size * 0.78, BODY, CREAM, CENTER); }
            for (let s = 0; s < 3 && open; s++) {
                ui.star(cx + (<f64>s - 1) * size * 0.62, cy + size + 14 * u - (s == 1 ? 0 : 3 * u), size * 0.27, s < a.save.stars[n] ? GOLD : 0xFF3A2744, s < a.save.stars[n] ? 0xFF7A4A18 : 0xFF6B4F70);
            }
            if (ui.hot("level" + i.toString())) { focus = n; }
        }
        let inside = focus / PER_ROOM == r;
        let line = !inside ? (r * PER_ROOM <= a.save.open ? a.save.roomStars(r).toString() + " of 15 stars" : "Win the room before this one") : (focus <= a.save.open ? levelName(focus) : "Locked");
        ui.write(line, x, y + h - 20 * u, 18 * u, ITALIC, inside ? CREAM : DIM, CENTER);
        ui.alpha = 1;
        let ay = ui.tall ? y - 40 * u : ui.h * 0.5, ax = ui.tall ? 40 * u : 44 * u;
        if (r > 0) { if (ui.round("prev", ui.left + ax, ay, 24 * u)) { a.turnPage(-1); } ui.icon("back", ui.left + ax, ay, 18 * u, CREAM); }
        if (r < ROOMS - 1) { if (ui.round("more", ui.w - ui.right - ax, ay, 24 * u)) { a.turnPage(1); } ui.icon("next", ui.w - ui.right - ax, ay, 18 * u, CREAM); }
    }

    // ---- play

    private hud(a: App, live: bool = true): void {
        let ui = a.ui, u = ui.u, s = a.sim, x = ui.w * 0.5, top = ui.top + 10 * u;
        ui.shade(-40 * u, -50 * u, ui.w + 80 * u, ui.top + 88 * u, 0, 0xA00E0614, 26 * u);
        for (let i = 0; i < s.level.candles; i++) { ui.candle(ui.left + (24 + <f64>i * 21) * u, top + 22 * u, 25 * u, i < s.candles); }
        ui.write(grouped(<i32>Math.round(a.shownScore)), x, top + 26 * u, 24 * u, BODY, CREAM, CENTER, true);
        this.progress(ui, a, x, top + 36 * u);
        if (live) {
            let px = ui.w - ui.right - 30 * u, py = top + 20 * u;
            if (ui.round("pause", px, py, 18 * u)) { a.pause(); }
            ui.icon("pause", px, py, 14 * u, CREAM);
            if (s.streak > 1) {
                ui.write(s.streak.toString() + " in a row", px - 30 * u, py + 6 * u, 13 * u, BODY, GOLD, RIGHT, true);
            }
            this.tools(a);
            this.powers(a, top + 62 * u);
            this.hosts(a);
            this.words(a);
            if (a.hintLeft > 0) { this.hint(a); }
        }
    }

    private progress(ui: Ui, a: App, x: f64, y: f64): void {
        let u = ui.u, w = 120 * u, s = a.sim;
        if (s.level.endless) { ui.write(s.freed.toString() + " freed", x, y + 12 * u, 13 * u, BODY, DIM, CENTER, true); return; }
        let left = 0;
        for (let i = 0; i < s.lines.length; i++) { left += s.lines[i].count; }
        let k = Math.max(0.03, s.progress - <f64>left / <f64>Math.max(1, s.total));
        ui.draw(ui.box(x - w * 0.5, y, w, 6 * u, 3 * u), ui.fill(0xAA1B1022));
        ui.draw(ui.box(x - w * 0.5, y, w * Math.min(1, k), 6 * u, 3 * u), ui.fill(GOLD));
        ui.draw(ui.box(x - w * 0.5, y, w, 6 * u, 3 * u), ui.line(0x88E9B863, 1 * u));
    }

    /** The swap spot beside the lantern and the Banish bell. */
    private tools(a: App): void {
        let ui = a.ui, u = ui.u, s = a.sim, c = a.stage.scene.camera, l = s.level;
        // The lantern and the ghost that waits beside it are one button.
        c.project(l.lanternX, 0.4, l.lanternZ);
        let lx = c.sx, ly = c.sy;
        c.project(a.stage.nextX, 0.4, a.stage.nextZ);
        let left = Math.min(lx, c.sx) - 24 * u, up = Math.min(ly, c.sy) - 24 * u;
        if (ui.area("swap", left, up, Math.abs(lx - c.sx) + 48 * u, Math.abs(ly - c.sy) + 48 * u)) { s.swap(); }

        let R = 29 * u, x = ui.w - ui.right - R - 16 * u, y = ui.h - ui.bottom - R - 24 * u;
        let pulse = s.ready || s.armed ? 0.5 + 0.5 * Math.sin(ui.time * 6) : 0.0;
        if (pulse > 0) { ui.shade(x - R - 6 * u, y - R - 6 * u, R * 2 + 12 * u, R * 2 + 12 * u, R * 2, (<u32>(60 + pulse * 130) << 24) | 0xFFB040, 14 * u); }
        if (ui.round("banish", x, y, R, s.armed)) { if (!s.arm()) { a.sound.play("back", 0.6); } }
        ui.draw(ui.arc(x, y, R - 4 * u, Math.max(0.01, s.charge)), ui.line(s.ready ? 0xFFFFE9A8 : 0xFFD98F34, 4 * u));
        ui.icon("bell", x, y - 1 * u, 19 * u, s.ready || s.armed ? 0xFFFFE3A0 : 0xFF8E7690);
        ui.write(s.armed ? "Shoot!" : "Banish", x, y + R + 12 * u, 11 * u, BODY, s.ready ? CREAM : DIM, CENTER, true);
    }

    private powers(a: App, y: f64): void {
        let ui = a.ui, u = ui.u, s = a.sim, x = ui.left + 30 * u;
        let names: StaticArray<string> = ["icon_hourglass", "icon_arrow", "icon_eye"], left: StaticArray<f64> = [s.slow / 7, s.reverse / 1.7, s.beam / 12];
        for (let i = 0; i < 3; i++) {
            if (left[i] <= 0) { continue; }
            ui.draw(ui.circle(x, y, 16 * u), ui.fill(0xCC1B1022));
            ui.draw(ui.arc(x, y, 16 * u, Math.min(1, left[i])), ui.line(GOLD, 2.4 * u));
            ui.picture(names[i], x, y, 23 * u);
            x += 40 * u;
        }
    }

    /** One light above the hat of the boss for each hit that is left. */
    private hosts(a: App): void {
        let ui = a.ui, u = ui.u, s = a.sim, full = s.level.boss;
        for (let i = 0; i < s.lines.length; i++) {
            let line = s.lines[i];
            if (line.count == 0 || line.ghosts[0].kind != KIND_BOSS || line.ghosts[0].d < 0) { continue; }
            line.track.at(line.ghosts[0].d);
            if (line.track.hidden) { continue; }
            a.stage.scene.camera.project(line.track.x, line.track.y + 2.6, line.track.z);
            let x = a.stage.scene.camera.sx - <f64>(full - 1) * 5.5 * u, y = Math.max(ui.top + 10 * u, a.stage.scene.camera.sy - 6 * u);
            for (let k = 0; k < full; k++) {
                ui.draw(ui.circle(x + <f64>k * 11 * u, y, 4.4 * u), ui.fill(0xE0140A18));
                ui.draw(ui.circle(x + <f64>k * 11 * u, y, 3 * u), ui.fill(k < line.ghosts[0].health ? 0xFFFF6A4A : 0xFF4A3546));
            }
        }
    }

    private words(a: App): void {
        let ui = a.ui, c = a.stage.scene.camera, w = a.feedback.words;
        this.taken.length = 0;
        for (let i = 0; i < w.length; i++) {
            let k = w[i], t = k.age / k.life;
            c.project(k.x, k.y, k.z);
            ui.alpha = Math.min(1, (1 - t) * 3) * Math.min(1, k.age * 12);
            let pop = 1 + Math.max(0, 0.16 - k.age) * 3.0, size = Math.round(23 * k.size * pop) * ui.u;
            let half = ui.measure(k.text, size, TITLE) * 0.5 + 8 * ui.u;
            let x = Math.max(ui.left + half, Math.min(ui.w - ui.right - half, c.sx));
            ui.write(k.text, x, this.free(x, half, Math.max(ui.top + 84 * ui.u, c.sy - ease(t) * 30 * ui.u), size, ui.h * 0.9), size, k.text.charAt(0) == "+" ? BODY : TITLE, k.color, CENTER, true);
        }
        ui.alpha = 1;
    }

    /** Moves a word down until it covers no other word. Returns its baseline. */
    private free(x: f64, half: f64, y: f64, size: f64, end: f64): f64 {
        let t = this.taken;
        for (let i = 0; i + 3 < t.length && y < end; i += 4) {
            if (Math.abs(x - t[i]) < half + t[i + 1] && y > t[i + 2] - t[i + 3] && y - size < t[i + 2]) { y = t[i + 2] + size + 1; i = -4; }  // the extra pixel makes sure that each move ends the overlap
        }
        t.push(x); t.push(half); t.push(y); t.push(size);
        return y;
    }

    private hint(a: App): void {
        let ui = a.ui, u = ui.u, k = Math.min(1, a.hintLeft * 2) * Math.min(1, a.since * 3);
        let w = Math.min(ui.w - 110 * u, 330 * u), x = ui.tall ? ui.left + 14 * u + w * 0.5 : ui.w * 0.5, y = ui.h - ui.bottom - 76 * u;
        if (ui.tall && ui.w < 460 * u) { w = ui.w - ui.left - ui.right - 104 * u; x = ui.left + 14 * u + w * 0.5; }
        ui.alpha = k;
        ui.panel(x - w * 0.5, y, w, 60 * u);
        ui.paragraph(a.hint, x, y + (ui.measure(a.hint, 14 * u, BODY) > w - 24 * u ? 26 : 35) * u, w - 24 * u, 14 * u, BODY, CREAM);
        ui.alpha = 1;
    }

    // ---- panels

    private pause(a: App): void {
        let ui = a.ui, u = ui.u, w = 280 * u, h = 300 * u, x = ui.w * 0.5 - w * 0.5, y = (ui.h - h) * 0.5, bw = w - 48 * u, bx = x + 24 * u;
        ui.veil(0x88080410);
        ui.panel(x, y, w, h);
        ui.write("Paused", ui.w * 0.5, y + 46 * u, 32 * u, TITLE, CREAM, CENTER);
        ui.write(a.title_, ui.w * 0.5, y + 70 * u, 16 * u, ITALIC, GOLD, CENTER);
        if (ui.button("resume", "Resume", bx, y + 86 * u, bw, 46 * u, true)) { a.show(Screen.play); }
        if (ui.button("restart", "Start over", bx, y + 140 * u, bw, 42 * u)) { a.go(() => { a.begin(a.mode); }); }
        if (ui.button("settings", "Settings", bx, y + 190 * u, bw, 42 * u)) { a.openSettings(); }
        if (ui.button("leave", "Leave", bx, y + 240 * u, bw, 42 * u)) { a.go(() => { if (a.mode == 0) { let p = a.level / PER_ROOM; a.openRooms(); a.page = p; } else { a.title(); } }); }
    }

    private result(a: App): void {
        let ui = a.ui, u = ui.u, s = a.sim, won = a.screen == Screen.won, t = ease(a.since / 0.45);
        let w = Math.min(ui.w - 32 * u, 330 * u), h = (won ? 338 : 282) * u, x = ui.w * 0.5, y = (ui.h - h) * 0.5 + (1 - t) * 30 * u;
        ui.alpha = t;
        ui.veil(0x7A080410);
        ui.panel(x - w * 0.5, y, w, h);
        ui.write(won ? "They rest" : a.mode == ENDLESS ? "The night ends" : "The candles are out", x, y + 48 * u, (won ? 34 : 29) * u, TITLE, won ? CREAM : ROSE, CENTER);
        ui.write(a.title_, x, y + 72 * u, 16 * u, ITALIC, GOLD, CENTER);
        let at = y + 86 * u;
        if (won) {
            for (let i = 0; i < 3; i++) {
                let age = a.since - 0.45 - <f64>i * 0.38, on = i < a.stars && age > 0, pop = on ? 1 + Math.max(0, 0.25 - age) * 3 : 1;
                ui.star(x + (<f64>i - 1) * 62 * u, at + (i == 1 ? 26 : 34) * u, (i == 1 ? 27 : 22) * u * pop, on ? 0xFFFFCF66 : 0xFF3A2744, on ? 0xFF8A5318 : 0xFF6B4F70);
            }
            at += 62 * u;
        }
        ui.write(grouped(<i32>(<f64>s.score * ease((a.since - 0.2) / 0.9))), x, at + 34 * u, 32 * u, BODY, CREAM, CENTER);
        let aim = s.shots > 0 ? <i32>Math.round(<f64>s.hits * 100 / <f64>s.shots) : 0;
        ui.write(a.record ? "New best!" : "Best chain x" + s.bestCombo.toString() + "   Aim " + aim.toString() + "%", x, at + 56 * u, 14 * u, BODY, a.record ? GOLD : DIM, CENTER);
        let bw = w - 48 * u, bx = x - bw * 0.5, by = y + h - 112 * u;
        if (won && !a.last) { if (ui.button("next", "Next level", bx, by, bw, 46 * u, true)) { a.go(() => { a.level++; a.begin(0); }); } }
        else if (ui.button("again", won ? "Play again" : "Try again", bx, by, bw, 46 * u, true)) { a.go(() => { a.begin(a.mode); }); }
        let half = (bw - 10 * u) * 0.5;
        if (won && !a.last) { if (ui.button("again", "Play again", bx, by + 54 * u, half, 40 * u)) { a.go(() => { a.begin(a.mode); }); } }
        let lx = won && !a.last ? bx + half + 10 * u : bx, lw = won && !a.last ? half : bw;
        if (ui.button("leave", a.mode == 0 ? "Rooms" : "Title", lx, by + 54 * u, lw, 40 * u)) { a.go(() => { if (a.mode == 0) { a.openRooms(); } else { a.title(); } }); }
        ui.alpha = 1;
    }

    private settings(a: App): void {
        let ui = a.ui, u = ui.u, v = a.save, w = Math.min(ui.w - 32 * u, 340 * u), h = 330 * u, x = ui.w * 0.5 - w * 0.5, y = (ui.h - h) * 0.5;
        ui.veil(0xA0080410);
        ui.panel(x, y, w, h);
        ui.write("Settings", ui.w * 0.5, y + 42 * u, 30 * u, TITLE, CREAM, CENTER);
        let at = y + 60 * u, row = 42 * u;
        let m = this.amount(ui, "music", "Music", v.music, x, at, w);
        if (m != v.music) { v.music = m; a.store(); }
        let e = this.amount(ui, "sound", "Sound", v.sound, x, at + row, w);
        if (e != v.sound) { v.sound = e; a.store(); a.sound.play("pop_4"); }
        if (this.pick(ui, "haptics", "Vibration", v.haptics ? "On" : "Off", x, at + row * 2, w)) { v.haptics = !v.haptics; a.store(); }
        if (this.pick(ui, "calm", "Screen motion", v.calm ? "Less" : "Full", x, at + row * 3, w)) { v.calm = !v.calm; a.store(); }
        if (this.pick(ui, "pace", "Difficulty", DIFFICULTY[v.difficulty], x, at + row * 4, w)) { v.difficulty = (v.difficulty + 1) % 3; a.store(); }
        if (ui.button("back", "Done", ui.w * 0.5 - 80 * u, y + h - 58 * u, 160 * u, 42 * u, true)) { a.closeSettings(); }
    }

    private amount(ui: Ui, id: string, label: string, value: i32, x: f64, y: f64, w: f64): i32 {
        let u = ui.u, cy = y + 21 * u, right = x + w - 40 * u, bar = 84 * u;
        ui.write(label, x + 24 * u, cy + 6 * u, 17 * u, BODY, CREAM);
        if (ui.round(id + "+", right, cy, 14 * u)) { value = Math.min(10, value + 1) as i32; }
        if (ui.round(id + "-", right - bar - 40 * u, cy, 14 * u)) { value = Math.max(0, value - 1) as i32; }
        ui.write("+", right, cy + 6 * u, 18 * u, BODY, CREAM, CENTER);
        ui.write("-", right - bar - 40 * u, cy + 5 * u, 18 * u, BODY, CREAM, CENTER);
        for (let i = 0; i < 10; i++) {
            ui.draw(ui.box(right - bar - 18 * u + <f64>i * bar / 10, cy - 7 * u, bar / 10 - 2.5 * u, 14 * u, 2 * u), ui.fill(i < value ? GOLD : 0xFF3A2744));
        }
        return value;
    }

    private pick(ui: Ui, id: string, label: string, value: string, x: f64, y: f64, w: f64): bool {
        let u = ui.u;
        ui.write(label, x + 24 * u, y + 27 * u, 17 * u, BODY, CREAM, LEFT);
        return ui.button(id, value, x + w - 126 * u, y + 5 * u, 104 * u, 32 * u);
    }
}
