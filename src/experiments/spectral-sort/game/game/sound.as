// Plays effects and crossfades the music.
import { Audio, AudioSound, AudioSource } from "rive/audio";
import { Context } from "rive/host";

const FADE: f64 = 0.8;
const MASTER: f64 = 0.62;      // leaves room for about ten sounds at once
const MUSIC: f64 = 0.38;

export class Sound {
    effects: f64 = 0.9;
    music: f64 = 0.7;
    duck: f64 = 1;            // lowers the music for a moment
    private ctx: Context;
    private cache: Map<string, AudioSource> = new Map<string, AudioSource>();
    private song: string = "";
    private now: AudioSound? = null;
    private old: AudioSound? = null;
    private level: f64 = 0;
    private oldLevel: f64 = 0;

    constructor(ctx: Context) { this.ctx = ctx; }

    private source(name: string): AudioSource? {
        if (this.cache.has(name)) { return this.cache.get(name); }
        let s = this.ctx.audio(name);
        if (s != null) { this.cache.set(name, s); }
        return s;
    }

    play(name: string, volume: f64 = 1): void {
        if (this.effects <= 0) { return; }
        let s = this.source(name);
        if (s == null) { return; }
        let p = Audio.play(s);
        if (p != null) { p.volume = volume * this.effects * MASTER; }
    }

    track(name: string): void {
        if (name == this.song) { return; }
        this.song = name;
        if (this.old != null) { this.old!.stop(); }
        this.old = this.now; this.oldLevel = this.level;
        this.now = null; this.level = 0;
    }

    tick(dt: f64): void {
        this.duck = Math.min(1, this.duck + dt * 0.7);
        if (this.old != null) {
            this.oldLevel -= dt / FADE;
            if (this.oldLevel <= 0) { this.old!.stop(); this.old = null; }
            else { this.old!.volume = this.oldLevel * this.music * MUSIC; }
        }
        if (this.song == "" || this.music <= 0) {
            if (this.now != null) { this.now!.stop(); this.now = null; }
            return;
        }
        if (this.now == null || this.now!.completed()) {
            let s = this.source(this.song);
            if (s == null) { return; }
            this.now = Audio.play(s);
        }
        this.level = Math.min(1, this.level + dt / FADE);
        if (this.now != null) { this.now!.volume = this.level * this.music * MUSIC * this.duck; }
    }
}
