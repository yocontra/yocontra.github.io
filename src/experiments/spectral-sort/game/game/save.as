// Progress and settings as one short line of text. Reads the lines of the older versions too.
import { LEVELS, PER_ROOM } from "../data/levels";

const VERSION: string = "SS5";
const OLD_LEVELS: i32 = 300;

export class Save {
    stars: Array<i32> = [];
    best: Array<i32> = [];
    music: i32 = 7;        // 0 to 10
    sound: i32 = 9;
    haptics: bool = true;
    calm: bool = false;    // less motion
    difficulty: i32 = 1;
    dailyDay: i32 = 0;
    dailyStreak: i32 = 0;
    dailyBest: i32 = 0;
    weeklyWeek: i32 = 0;
    weeklyBest: i32 = 0;
    endlessBest: i32 = 0;
    freed: i32 = 0;
    combo: i32 = 0;

    constructor() { for (let i = 0; i < LEVELS; i++) { this.stars.push(0); this.best.push(0); } }

    /** Levels up to and including this one can be played. */
    get open(): i32 {
        let i = 0;
        while (i < LEVELS - 1 && this.stars[i] > 0) { i++; }
        return i;
    }
    get total(): i32 {
        let n = 0;
        for (let i = 0; i < LEVELS; i++) { n += this.stars[i]; }
        return n;
    }
    roomStars(r: i32): i32 {
        let n = 0;
        for (let i = 0; i < PER_ROOM; i++) { n += this.stars[r * PER_ROOM + i]; }
        return n;
    }

    /** Records a win. Returns true for a new best score. */
    win(i: i32, stars: i32, score: i32): bool {
        if (stars > this.stars[i]) { this.stars[i] = stars; }
        if (score <= this.best[i]) { return false; }
        this.best[i] = score;
        return true;
    }

    /** Records the daily run. The streak grows only on the next day. */
    daily(day: i32, score: i32, won: bool): bool {
        if (won && day != this.dailyDay) {
            this.dailyStreak = day == this.dailyDay + 1 ? this.dailyStreak + 1 : 1;
            this.dailyDay = day;
        }
        if (score <= this.dailyBest) { return false; }
        this.dailyBest = score;
        return true;
    }

    write(): string {
        let head = [this.music, this.sound, this.haptics ? 1 : 0, this.calm ? 1 : 0, this.difficulty, this.dailyDay, this.dailyStreak,
            this.dailyBest, this.weeklyWeek, this.weeklyBest, this.endlessBest, this.freed, this.combo];
        let out = VERSION;
        for (let i = 0; i < head.length; i++) { out += ":" + head[i].toString(); }
        out += ":";
        for (let i = 0; i < LEVELS; i++) { out += this.stars[i].toString(); }
        out += ":";
        for (let i = 0; i < LEVELS; i++) { out += (i > 0 ? "," : "") + this.best[i].toString(); }
        return out;
    }

    static read(text: string): Save {
        let s = new Save(), p = text.split(":");
        if (p[0] == VERSION && p.length >= 16) {
            s.music = num(p[1], 10); s.sound = num(p[2], 10); s.haptics = p[3] == "1"; s.calm = p[4] == "1"; s.difficulty = num(p[5], 2);
            s.dailyDay = num(p[6]); s.dailyStreak = num(p[7]); s.dailyBest = num(p[8]); s.weeklyWeek = num(p[9]); s.weeklyBest = num(p[10]);
            s.endlessBest = num(p[11]); s.freed = num(p[12]); s.combo = num(p[13]);
            let best = p[15].split(",");
            for (let i = 0; i < LEVELS; i++) {
                if (i < p[14].length) { s.stars[i] = num(p[14].charAt(i), 3); }
                if (i < best.length) { s.best[i] = num(best[i]); }
            }
        } else if ((p[0] == "SS3" || p[0] == "SS4") && p.length >= 22) {
            if (p[2] == "1") { s.music = 0; s.sound = 0; }
            s.dailyDay = num(p[4]); s.dailyStreak = num(p[5]);
            if (p.length > 24) { s.difficulty = num(p[24], 2); }
            s.convert(p[22 < p.length ? 22 : p.length - 1]);
        } else if ((p[0] == "SS1" && p.length >= 4) || (p[0] == "SS2" && p.length >= 5)) {
            if (p[2] == "1") { s.music = 0; s.sound = 0; }
            s.convert(p[p[0] == "SS1" ? 3 : 4]);
        }
        return s;
    }

    /** Stars of the old game. It had 300 levels, and five of them count as one new level. */
    private convert(old: string): void {
        for (let i = 0; i < LEVELS; i++) {
            let low = 3;
            for (let k = 0; k < OLD_LEVELS / LEVELS; k++) {
                let at = i * (OLD_LEVELS / LEVELS) + k, v = at < old.length ? num(old.charAt(at), 3) : 0;
                if (v < low) { low = v; }
            }
            this.stars[i] = low;
        }
    }
}

/** A whole number from 0 to max. Anything else is 0. */
function num(t: string, max: i32 = 1000000000): i32 {
    let v = 0;
    for (let i = 0; i < t.length; i++) {
        let c = t.charCodeAt(i) - 48;
        if (c < 0 || c > 9 || v > 100000000) { return 0; }
        v = v * 10 + c;
    }
    return v > max ? max : v;
}
