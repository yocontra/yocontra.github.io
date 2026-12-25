// Turns what the rules report into sound, light, touch and floating words.
import { COLOR_B, COLOR_G, COLOR_R } from "../data/models";
import { Stage } from "../render/stage";
import { RING, SOFT, STAR } from "../render/sparks";
import {
    EV_ARM, EV_BANISH, EV_BOSS, EV_BREACH, EV_CLASH, EV_DANGER, EV_FIRE, EV_FREED, EV_GAP, EV_JOIN, EV_LOSE, EV_MATCH, EV_MISS,
    EV_POP, EV_POWER, EV_READY, EV_SWAP, EV_WIN, EV_WISP, SimEvent,
} from "../sim/events";
import { Sim } from "../sim/sim";
import {
    BUZZ_BIG, BUZZ_BREACH, BUZZ_BURST, BUZZ_CHAIN, BUZZ_FIRE, BUZZ_GRAND, BUZZ_JOIN, BUZZ_LOSE, BUZZ_MATCH, BUZZ_MISS,
    BUZZ_POWER, BUZZ_STAR, BUZZ_SWAP, BUZZ_TICK, BUZZ_WIN, Host,
} from "./host";
import { Sound } from "./sound";

const POP_STEP: f64 = 0.055;   // time between two ghosts of one group
const POPS: i32 = 14;
const POWER_NAMES: StaticArray<string> = ["", "Slow", "Turn back", "True sight", "Burst"];
const POWER_SOUNDS: StaticArray<string> = ["", "slow", "reverse", "beam", "burst"];

export class Word {
    text: string = "";
    x: f64 = 0; y: f64 = 0; z: f64 = 0;
    age: f64 = 0; life: f64 = 1; size: f64 = 1;
    color: u32 = 0xFFFFFFFF;
}

class Later {
    at: f64 = 0;
    sound: string = "";
    volume: f64 = 1;
    buzz: i32 = 0;
}

export class Feedback {
    words: Array<Word> = [];
    calm: bool = false;
    speed: f64 = 1;            // play slows down for a moment on great moves
    private stage: Stage;
    private sound: Sound;
    private host: Host;
    private queue: Array<Later> = [];
    private time: f64 = 0;
    private hold: f64 = 0;
    private beat: f64 = 0;
    private combo: i32 = 0;

    constructor(stage: Stage, sound: Sound, host: Host) { this.stage = stage; this.sound = sound; this.host = host; }

    later(wait: f64, sound: string, volume: f64, buzz: i32 = 0): void {
        let l = new Later();
        l.at = this.time + wait; l.sound = sound; l.volume = volume; l.buzz = buzz;
        this.queue.push(l);
    }

    word(text: string, x: f64, y: f64, z: f64, size: f64, color: u32, life: f64 = 1.0): void {
        let w = new Word();
        w.text = text; w.x = x; w.y = y; w.z = z; w.size = size; w.color = color; w.life = life;
        this.words.push(w);
        if (this.words.length > 10) { this.words.splice(0, 1); }
    }

    clear(): void { this.words.length = 0; this.queue.length = 0; this.hold = 0; this.speed = 1; }

    tick(dt: f64): void {
        this.time += dt;
        for (let i = 0; i < this.queue.length; i++) {
            let l = this.queue[i];
            if (l.at > this.time) { continue; }
            if (l.sound != "") { this.sound.play(l.sound, l.volume); }
            if (l.buzz > 0) { this.host.buzz(l.buzz); }
            this.queue.splice(i--, 1);
        }
        for (let i = 0; i < this.words.length; i++) {
            this.words[i].age += dt;
            if (this.words[i].age >= this.words[i].life) { this.words.splice(i--, 1); }
        }
        this.hold = Math.max(0, this.hold - dt);
        let want = this.hold > 0 && !this.calm ? 0.35 : 1.0;
        this.speed += (want - this.speed) * Math.min(1, dt * (want < 1 ? 30 : 6));
        let s = this.stage.scene;
        s.flash = Math.max(0, s.flash - dt * 1.6);
        s.camera.shake = Math.max(0, s.camera.shake - dt * 2.6);
        s.camera.zoom += (1 - s.camera.zoom) * Math.min(1, dt * 7);
    }

    /** The heartbeat while a line is close to a door. */
    danger(sim: Sim, dt: f64): void {
        let s = this.stage.scene, near: f64 = 0;
        for (let i = 0; i < sim.lines.length; i++) { near = Math.max(near, 1 - sim.lines[i].left / sim.near(i)); }
        near = sim.state == 0 ? Math.max(0, near) : 0;
        this.beat += dt * (0.8 + near * 1.3);
        let pulse = near > 0 ? near * (0.45 + 0.55 * Math.max(0, Math.sin(this.beat * Math.PI * 2))) : 0;
        s.danger += (pulse - s.danger) * Math.min(1, dt * 12);
        if (near > 0 && this.beat >= 1) { this.sound.play("heart", 0.4 + near * 0.6); this.host.buzz(BUZZ_MISS); }
        if (this.beat >= 1) { this.beat -= 1; }
    }

    private shake(v: f64): void { if (!this.calm) { this.stage.scene.camera.shake = Math.max(this.stage.scene.camera.shake, v); } }
    private punch(v: f64): void { if (!this.calm) { this.stage.scene.camera.zoom = Math.min(this.stage.scene.camera.zoom, 1 - v); } }

    read(sim: Sim): void {
        for (let i = 0; i < sim.events.count; i++) { this.event(sim, sim.events.get(i)); }
        sim.events.clear();
    }

    private event(sim: Sim, e: SimEvent): void {
        let sparks = this.stage.scene.sparks;
        switch (e.kind) {
            case EV_FIRE:
                this.stage.recoil = 1; this.stage.reload();
                this.sound.play("fire", e.b == 1 ? 1 : 0.65); this.host.buzz(BUZZ_FIRE);
                sparks.ring(e.x + sim.aimX, 0.4, e.z + sim.aimZ, 0.9, 0.25, COLOR_R[e.a], COLOR_G[e.a], COLOR_B[e.a]);
                break;
            case EV_SWAP: this.stage.reload(true); this.sound.play("swap", 0.7); this.host.buzz(BUZZ_SWAP); break;
            case EV_JOIN:
                this.stage.jolt(sim, e.x, e.z, 2.4, 0.55);
                this.sound.play("join", 0.8); this.host.buzz(BUZZ_JOIN);
                sparks.burst(4, e.x, 0.5, e.z, 1.6, COLOR_R[e.a], COLOR_G[e.a], COLOR_B[e.a]);
                break;
            case EV_POP: this.pop(e); break;
            case EV_MATCH: this.match(e); this.stage.jolt(sim, e.x, e.z, 3.2, 0.5); this.streak(sim, e); break;
            case EV_MISS:
                this.sound.play("miss", 0.8); this.host.buzz(BUZZ_MISS);
                sparks.burst(8, e.x, 0.4, e.z, 2.2, 0.5, 0.5, 0.7);
                break;
            case EV_CLASH:
                this.stage.jolt(sim, e.x, e.z, 3.4, Math.min(1, 0.3 + e.v * 0.09));
                this.sound.play("clash", Math.min(1, 0.25 + e.v * 0.08)); this.host.buzz(BUZZ_JOIN);
                if (e.v > 2) { sparks.ring(e.x, e.y + 0.1, e.z, 1.0, 0.3, 0.9, 0.7, 0.4); }
                break;
            case EV_FREED:
                this.sound.play("freed", 0.7); this.host.buzz(BUZZ_TICK);
                sparks.burst(10, e.x, e.y + 0.6, e.z, 2.6, 0.9, 0.9, 1.1);
                break;
            case EV_BREACH:
                this.sound.play("breach"); this.sound.duck = 0.25; this.host.buzz(BUZZ_BREACH);
                this.shake(1); this.stage.scene.flash = 0.10;
                sparks.ring(e.x, 0.3, e.z, 5, 0.8, 1.6, 0.2, 0.15); sparks.burst(26, e.x, 0.8, e.z, 5, 1.6, 0.3, 0.2);
                this.word(e.a == 1 ? "One candle left" : e.a > 0 ? "A candle goes out" : "Dark", e.x, 1.6, e.z, 1.2, 0xFFFF8A7A, 1.6);
                break;
            case EV_DANGER: break;
            case EV_POWER: this.power(e); break;
            case EV_GAP:
                this.sound.play("gap", 0.9); this.host.buzz(BUZZ_STAR);
                this.word("Through the gap +" + (<i32>e.v).toString(), e.x, 1.4, e.z, 1.0, 0xFF9BE8FF, 1.3);
                break;
            case EV_WISP:
                if (e.a == 0) { break; }
                this.sound.play(e.a == 1 ? "wisp" : "catch", e.a == 1 ? 0.6 : 1);
                sparks.burst(e.a == 1 ? 8 : 26, e.x, e.y, e.z, e.a == 1 ? 1.5 : 4, 0.5, 1.4, 1.8);
                if (e.a == 2) { this.host.buzz(BUZZ_STAR); this.word("Wisp +" + (<i32>e.v).toString(), e.x, 1.4, e.z, 1.1, 0xFFB9F4FF, 1.3); }
                break;
            case EV_READY: this.sound.play("ready"); this.host.buzz(BUZZ_POWER); break;
            case EV_ARM: this.sound.play(e.a == 1 ? "arm" : "back", 0.9); this.host.buzz(BUZZ_TICK); break;
            case EV_BOSS: this.boss(sim, e); break;
            case EV_BANISH:
                this.sound.play("banish"); this.sound.duck = 0.3; this.host.buzz(BUZZ_GRAND);
                this.shake(0.9); this.hold = 0.30; this.stage.scene.flash = 0.16;
                this.blast(e.x, e.z);
                this.word("Banished " + e.a.toString(), e.x, 1.6, e.z, 1.4, 0xFFFFD98A, 1.4);
                break;
            case EV_WIN: this.sound.play("win"); this.sound.duck = 0; this.host.buzz(BUZZ_WIN); break;
            case EV_LOSE: this.sound.play("lose"); this.sound.duck = 0; this.host.buzz(BUZZ_LOSE); break;
        }
    }

    private blast(x: f64, z: f64): void {
        let s = this.stage.scene.sparks;
        s.ring(x, 0.25, z, 3.2, 0.45, 2.2, 1.2, 0.4); s.ring(x, 0.45, z, 2.2, 0.6, 1.6, 0.6, 0.2);
        s.burst(34, x, 0.6, z, 6.5, 1.8, 0.9, 0.3);
        let p = s.spawn(SOFT, x, 0.8, z, 2.6, 0.30, 2.6, 1.6, 0.7);
        p.grow = 4;
    }

    /** One freed ghost. Each one in a group plays the next note and gives a small tick. */
    private pop(e: SimEvent): void {
        let wait = <f64>e.b * POP_STEP, note = this.combo * 2 + e.b;
        this.stage.ascend(e.a, e.x, e.y, e.z, wait);
        if (e.b < 9) { this.later(wait, "pop_" + (note < POPS ? note : POPS - 1 - (note % 3)).toString(), 0.85, e.b > 0 && e.b < 6 ? BUZZ_TICK : 0); }
    }

    private match(e: SimEvent): void {
        this.combo = e.b - 1;
        let big = e.a >= 5, y = e.y + 1.3;
        let words = e.b >= 8 ? "Unearthly" : e.b >= 6 ? "Phantasmal" : e.b >= 5 ? "Haunting" : e.b >= 4 ? "Marvelous" : e.b >= 3 ? "Lovely" : big ? "Grand" : "";
        this.word("+" + (<i32>e.v).toString(), e.x, y, e.z, 0.95 + Math.min(0.8, e.v / 700), 0xFFFFF0C8);
        if (words != "") { this.word(words, e.x, y + 0.8, e.z, 1.35, 0xFFFFC96B, 1.25); }
        if (e.b > 1) { this.word("Chain x" + e.b.toString(), e.x, y - 0.75, e.z, 0.85, 0xFFFF9FD0, 1.1); }
        this.stage.scene.sparks.ring(e.x, e.y + 0.12, e.z, 1.0 + <f64>e.a * 0.2, 0.4, 1.3, 1.0, 0.5);
        if (e.b % 5 == 0 || e.a >= 8) { this.later(0.05, "grand", 0.9, BUZZ_GRAND); this.hold = 0.22; this.punch(0.05); this.shake(0.35); }
        else if (e.b >= 2) { this.later(0.05, "chain", 0.7, BUZZ_CHAIN); this.punch(0.028); }
        else if (e.a >= 4) { this.later(0.04, "match_big", 0.7, BUZZ_BIG); this.punch(0.018); }
        else { this.later(0.04, "match", 0.5, BUZZ_MATCH); }
    }

    /** Every fifth hit in a row is worth a word. */
    private streak(sim: Sim, e: SimEvent): void {
        if (e.b != 1 || (sim.streak + 1) % 5 != 0) { return; }
        this.word((sim.streak + 1).toString() + " in a row", e.x, e.y + 2.3, e.z, 1.2, 0xFFFFC96B, 1.3);
        this.later(0.1, "chain", 0.8, BUZZ_CHAIN);
    }

    private boss(sim: Sim, e: SimEvent): void {
        let sparks = this.stage.scene.sparks;
        if (e.a == 0) {
            this.sound.play("clash"); this.host.buzz(BUZZ_BIG); this.shake(0.35);
            sparks.burst(18, e.x, 1.4, e.z, 4, 1.4, 0.5, 1.6);
            this.word(e.b > 0 ? e.b.toString() + " more" : "Enough!", e.x, 2.6, e.z, 1.15, 0xFFE3A6FF, 1.2);
            this.stage.jolt(sim, e.x, e.z, 2.0, 1);
        } else if (e.a == 3) {
            this.sound.play("grand"); this.host.buzz(BUZZ_GRAND); this.hold = 0.3; this.shake(0.8); this.punch(0.06);
            sparks.ring(e.x, 0.3, e.z, 6, 0.8, 1.4, 0.6, 1.8); sparks.burst(40, e.x, 1.2, e.z, 6, 1.6, 0.8, 2.0);
            this.word("The host gives up", e.x, 2.4, e.z, 1.4, 0xFFFFC96B, 1.8);
        } else {
            this.sound.play(e.a == 1 ? "freed" : "breach", e.a == 1 ? 0.8 : 0.45); this.host.buzz(BUZZ_POWER);
            sparks.ring(e.x, 0.3, e.z, 4.5, 0.6, 0.7, 0.25, 1.0);
            this.word(e.a == 1 ? "Hide!" : "Faster!", e.x, 2.6, e.z, 1.2, 0xFFFF9FD0, 1.2);
            this.stage.jolt(sim, e.x, e.z, 4.5, 0.6);
        }
    }

    private power(e: SimEvent): void {
        this.sound.play(POWER_SOUNDS[e.a]); this.host.buzz(e.a == 4 ? BUZZ_BURST : BUZZ_POWER);
        this.word(POWER_NAMES[e.a], e.x, 2.0, e.z, 1.2, 0xFFD9C4FF, 1.3);
        if (e.a == 4) { this.blast(e.x, e.z); this.shake(0.6); return; }
        let s = this.stage.scene.sparks;
        for (let i = 0; i < 14; i++) {
            let a = <f64>i / 14 * Math.PI * 2, p = s.spawn(i % 2 == 0 ? STAR : RING, e.x, 0.8, e.z, 0.22, 0.7, 1.0, 0.8, 1.6);
            p.vx = Math.cos(a) * 3.4; p.vz = Math.sin(a) * 3.4; p.vy = 1.4; p.drag = 2.4;
        }
    }
}
