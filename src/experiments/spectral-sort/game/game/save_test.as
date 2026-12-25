import { Tests } from "rive/test";
import { LEVELS } from "../data/levels";
import { Save } from "./save";

function digits(n: i32, c: string): string { let s = ""; for (let i = 0; i < n; i++) { s += c; } return s; }

export class SaveTest extends Tests {
    override run(): void {
        test("a save reads back the same", (e) => {
            let s = new Save();
            s.win(0, 3, 1200); s.win(1, 2, 900); s.music = 0; s.haptics = false; s.difficulty = 2; s.endlessBest = 77; s.daily(100, 500, true);
            let r = Save.read(s.write());
            e.that(r.write()).is(s.write());
            e.that(r.stars[1]).is(2);
            e.that(r.open).is(2);
        });
        test("an old save keeps its progress and mute", (e) => {
            let r = Save.read("SS4:12:1:1:400:3:5:900:7:0:0:0:0:0:0:0:0:0:0:0:0:0:" + digits(5, "3") + digits(4, "2") + "1" + digits(290, "0") + ":" + digits(299, "0,") + "0:1");
            e.that(r.stars[0]).is(3); e.that(r.stars[1]).is(1); e.that(r.stars[2]).is(0);
            e.that(r.music).is(0); e.that(r.dailyStreak).is(3); e.that(r.open).is(2);
        });
        test("the first save versions convert too", (e) => {
            e.that(Save.read("SS1:6:1:333330:").stars[0]).is(3); e.that(Save.read("SS1:6:1:333330:").music).is(0);
            e.that(Save.read("SS2:6:0:1:222220:").stars[0]).is(2);
        });
        test("broken text gives a new save", (e) => {
            let clean = new Save().write();
            e.that(Save.read("").write()).is(clean);
            e.that(Save.read("SS5:x").write()).is(clean);
            e.that(Save.read("hello:world").write()).is(clean);
            e.that(Save.read("SS5:99:99:1:0:9:-4:a:::::::999:x").stars[0]).is(3);
            e.that(Save.read("SS5:99:99:1:0:9:-4:a:::::::999:x").music).is(10);
        });
        test("the daily streak needs days in a row", (e) => {
            let s = new Save();
            s.daily(10, 1, true); s.daily(10, 1, true); e.that(s.dailyStreak).is(1);
            s.daily(11, 1, true); e.that(s.dailyStreak).is(2);
            s.daily(12, 1, false); s.daily(13, 1, true); e.that(s.dailyStreak).is(1);
        });
        test("a worse run does not lower the record", (e) => {
            let s = new Save();
            e.that(s.win(4, 3, 100)).is(true); e.that(s.win(4, 1, 50)).is(false);
            e.that(s.stars[4]).is(3); e.that(s.best[4]).is(100); e.that(s.stars.length).is(LEVELS);
        });
    }
}
