// Lowers the number of pixels when the device cannot hold its frame rate.
const LEVELS: StaticArray<f64> = [2200000, 1700000, 1250000, 900000, 640000];
const SLOW: f64 = 52;
const FAST: f64 = 57;

export class Quality {
    level: i32 = 1;
    fps: f64 = 60;
    private time: f64 = -1.5;  // the first moments include loading
    private frames: i32 = 0;
    private good: i32 = 0;
    private patience: i32 = 6;
    private before: f64 = 0;   // rate before the last step down
    private floor: bool = false;

    get pixels(): f64 { return LEVELS[this.level]; }

    /** Call when targets were made again, so that frame is not counted. */
    rest(): void { this.time = -0.6; this.frames = 0; }

    /** Counts a frame. Returns true when the level changed. */
    frame(dt: f64): bool {
        if (dt > 0.25) { return false; }
        this.time += dt;
        if (this.time < 0) { return false; }
        this.frames++;
        if (this.time < 1.5) { return false; }
        this.fps = <f64>this.frames / this.time;
        this.time = 0; this.frames = 0;
        if (this.before > 0 && this.fps < this.before * 1.08 && !this.floor) {
            // The last step bought nothing: this device is limited by something else.
            this.floor = true; this.before = 0;
            this.level = this.level > 0 ? this.level - 1 : 0;
            this.rest();
            return true;
        }
        this.before = 0;
        if (this.fps < SLOW && !this.floor && this.level < LEVELS.length - 1) {
            this.before = this.fps; this.level++; this.good = 0; this.patience *= 2;
            this.rest();
            return true;
        }
        this.good = this.fps > FAST ? this.good + 1 : 0;
        if (this.good < this.patience || this.level == 0 || this.floor) { return false; }
        this.level--; this.good = 0;
        this.rest();
        return true;
    }
}
