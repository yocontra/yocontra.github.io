// Shows the rules as a scene: places ghosts, furniture, the lantern and the lamps.
import { Context } from "rive/host";
import { COLOR_B, COLOR_G, COLOR_R, Model } from "../data/models";
import { Room } from "../data/rooms";
import { Ghost, KIND_CHAINED, KIND_VEILED, KIND_WILD } from "../sim/line";
import { BOARD_X, BOARD_Z, LANTERN_Y, Level, PLAYING, Sim } from "../sim/sim";
import { Track } from "../sim/track";
import { Batch } from "./batch";
import { DECK, PathMesh } from "./path_mesh";
import { LAMP_COUNT, Scene } from "./scene";
import { DISC, SOFT, STAR } from "./sparks";

const LEAN: f64 = 0.36;
const SLOT_X: StaticArray<f64> = [-1.09, -0.52, 0.02, 0.55, 1.09, 1.12, 1.07, 0.35, -0.42, -1.10];
const SLOT_Z: StaticArray<f64> = [-1.16, -1.24, -1.27, -1.23, -1.14, 0.10, 1.13, 1.22, 1.22, 1.08];

/** A freed ghost on its way up. */
class Spirit {
    color: i32 = 0;
    x: f64 = 0; y: f64 = 0; z: f64 = 0;
    age: f64 = 0;
}
const RISE: f64 = 0.62;

export class Stage {
    scene: Scene;
    recoil: f64 = 0;
    private lampX: Array<f64> = [];
    private lampZ: Array<f64> = [];
    private facing: f64 = 0;   // smooth lantern heading
    private seat: f64 = 1;     // the next ghost hops into the bowl

    private spirits: Array<Spirit> = [];

    constructor(ctx: Context) { this.scene = new Scene(ctx); }

    /** Builds the paths and the furniture. */
    build(room: Room, level: Level): void {
        let s = this.scene;
        s.setRoom(room);
        s.paths = [];
        s.sparks.clear();
        this.spirits.length = 0;
        this.lampX = []; this.lampZ = [];
        for (let i = 0; i < level.tracks.length; i++) { s.paths.push(new PathMesh(level.tracks[i])); }
        let b = s.props;
        b.clear();
        this.posts(level, b);
        for (let i = 0; i < level.tracks.length; i++) { this.door(level.tracks[i], b); }
        for (let i = 0; i < room.props.length; i++) { this.furnish(room.props[i], i, level, b); }
        this.facing = Math.atan2(0, 1);
    }

    private door(t: Track, b: Batch): void {
        t.at(t.length);
        b.mesh(Model.door);
        b.x = t.x + t.tx * 0.35; b.y = t.y; b.z = t.z + t.tz * 0.35;
        b.yaw = Math.atan2(-t.tx, -t.tz);
        b.wide = 0.92; b.tall = 0.92;
        b.add();
        this.light(t.x - t.tx * 0.5, t.z - t.tz * 0.5);
    }

    private light(x: f64, z: f64): void {
        if (this.lampX.length < LAMP_COUNT - 1) { this.lampX.push(x); this.lampZ.push(z); }
    }

    private furnish(model: i32, slot: i32, level: Level, b: Batch): void {
        let x = SLOT_X[slot] * (BOARD_X + 0.9), z = SLOT_Z[slot] * (BOARD_Z + 0.4);
        for (let i = 0; i < level.tracks.length; i++) {
            let t = level.tracks[i];
            for (let d: f64 = 0; d < t.length; d += 0.5) {
                t.at(d);
                let dx = t.x - x, dz = t.z - z;
                if (dx * dx + dz * dz < 2.6) { return; }
            }
        }
        b.mesh(model);
        b.x = x; b.y = 0; b.z = z;
        b.yaw = Math.atan2(-x, -z + 7) + Math.sin(<f64>slot * 2.4) * 0.25;
        b.wide = b.tall = 1.12;
        b.add();
        if (model == Model.candelabra || model == Model.candles || model == Model.pumpkin) { this.light(x, z); }
    }

    /** Legs under raised parts, where no lower path is in the way. */
    private posts(level: Level, b: Batch): void {
        for (let i = 0; i < level.tracks.length; i++) {
            let t = level.tracks[i];
            for (let d: f64 = 0.8; d < t.length; d += 1.3) {
                t.at(d);
                if (t.y < 0.45) { continue; }
                for (let side: f64 = -1; side <= 1; side += 2) {
                    t.at(d);
                    let x = t.x - t.tz * 0.5 * side, z = t.z + t.tx * 0.5 * side, y = t.y;
                    if (!this.free(level, x, y, z)) { continue; }
                    b.mesh(Model.post);
                    b.x = x; b.y = 0; b.z = z; b.tall = y - 0.1; b.wide = 0.8;
                    b.add();
                }
            }
        }
    }

    private free(level: Level, x: f64, y: f64, z: f64): bool {
        for (let i = 0; i < level.tracks.length; i++) {
            let t = level.tracks[i];
            for (let d: f64 = 0; d < t.length; d += 0.3) {
                t.at(d);
                let dx = t.x - x, dz = t.z - z;
                if (t.y < y - 0.35 && dx * dx + dz * dz < 0.75) { return false; }
            }
        }
        return true;
    }

    /** Fills the scene for this frame. */
    show(sim: Sim, dt: f64, aiming: bool): void {
        let s = this.scene;
        s.time += dt;
        s.camera.place(s.time);
        s.sparks.begin(dt);
        s.actors.clear();
        this.ghosts(sim);
        this.lantern(sim, dt);
        this.shots(sim);
        this.rise(dt);
        this.dust(dt);
        if (sim.wispLeft > 0) { this.wisp(sim); }
        if (aiming && sim.state == PLAYING) { this.aim(sim); }
        this.lamps(sim);
    }

    private yawFor(tx: f64, tz: f64): f64 {
        // Faces the camera, turned a little toward the walk.
        let cam = this.scene.camera;
        return cam.yaw + (tx * cam.rx + tz * cam.rz) * 0.55;
    }

    private paint(b: Batch, c: i32): void { b.r = COLOR_R[c]; b.g = COLOR_G[c]; b.b = COLOR_B[c]; b.soft = 1; }

    private ghosts(sim: Sim): void {
        let b = this.scene.actors;
        for (let c = 0; c < 5; c++) {
            b.mesh(c);
            for (let i = 0; i < sim.lines.length; i++) {
                let line = sim.lines[i];
                for (let k = 0; k < line.count; k++) {
                    let g = line.ghosts[k];
                    let shape = g.kind == KIND_VEILED || g.kind == KIND_WILD ? Model.sheet : g.color;
                    if (shape == c) { this.ghost(b, line.track, g); }
                }
            }
        }
        this.extras(sim, b);
    }

    private ghost(b: Batch, t: Track, g: Ghost): void {
        if (g.d < 0) { return; }
        t.at(g.d);
        let time = this.scene.time, step = g.d * 3.4;
        let near = Math.max(0, 1 - (t.length - g.d) / 1.2);
        let u = 1 - (1 - g.size) * (1 - g.size);
        let grow = Math.min(1, g.d * 1.6 + 0.2) * (1 - near * 0.5);
        b.x = t.x; b.z = t.z;
        if (g.joining) { b.x = g.fromX + (t.x - g.fromX) * u; b.z = g.fromZ + (t.z - g.fromZ) * u; }
        // Small bouncy steps, with squash when a foot lands.
        let hop = Math.abs(Math.sin(step));
        b.y = t.y + DECK + 0.03 + hop * 0.10;
        b.yaw = this.yawFor(t.tx, t.tz) + Math.sin(step) * 0.10;
        b.lean = LEAN + Math.cos(step * 2) * 0.03;
        let squash = 0.94 + hop * 0.08 + (g.joining ? Math.sin(u * Math.PI) * 0.18 : 0);
        b.tall = 0.93 * grow * squash; b.wide = 0.93 * grow * (2 - squash);
        b.phase = <f64>g.id * 1.7;
        b.glow = 0; b.flash = 0;
        this.paint(b, g.color);
        if (g.kind == KIND_VEILED) { b.r = 0.16; b.g = 0.17; b.b = 0.24; }
        else if (g.kind == KIND_WILD) {
            let h = time * 2.2 + <f64>g.id;
            b.r = 0.55 + 0.45 * Math.sin(h); b.g = 0.55 + 0.45 * Math.sin(h + 2.1); b.b = 0.55 + 0.45 * Math.sin(h + 4.2);
            b.glow = 0.9;
        }
        if (g.power > 0) { b.glow = 0.5 + 0.35 * Math.sin(time * 5); }
        b.add();
    }

    /** Sends a ghost up and away after a wait. */
    ascend(color: i32, x: f64, y: f64, z: f64, wait: f64): void {
        let p = new Spirit();
        p.color = color; p.x = x; p.y = y; p.z = z; p.age = -wait;
        this.spirits.push(p);
    }

    private rise(dt: f64): void {
        let b = this.scene.actors, s = this.scene.sparks;
        for (let c = 0; c < 5; c++) {
            b.mesh(c);
            for (let i = 0; i < this.spirits.length; i++) {
                let p = this.spirits[i];
                if (p.color != c) { continue; }
                let before = p.age;
                p.age += dt;
                if (before < 0 && p.age >= 0) { s.burst(7, p.x, p.y + 0.5, p.z, 3, COLOR_R[c] * 1.5 + 0.1, COLOR_G[c] * 1.5 + 0.1, COLOR_B[c] * 1.5 + 0.1); }
                if (p.age >= RISE) {
                    s.spawn(STAR, p.x, p.y + 2.5, p.z, 0.5, 0.25, 1.6, 1.5, 1.2);
                    this.spirits.splice(i--, 1);
                    continue;
                }
                let u = Math.max(0, p.age) / RISE, jump = Math.sin(Math.min(1, u * 4) * Math.PI) * 0.35;
                this.paint(b, c);
                b.x = p.x; b.y = p.y + DECK + u * u * 2.5; b.z = p.z;
                b.yaw = this.scene.camera.yaw + u * u * 9; b.lean = LEAN; b.phase = p.x;
                b.wide = 0.93 * (1 + jump) * (1 - u * u); b.tall = 0.93 * (1 + jump * 0.6 + u * 0.7) * (1 - u * u * u * 0.7);
                b.glow = 0.35 + u * 1.5; b.flash = p.age >= 0 ? Math.max(0, 0.7 - u * 5) : 0;
                b.add();
            }
        }
        b.flash = 0;
    }

    private dust(dt: f64): void {
        let s = this.scene.sparks, d = this.scene.room!.dust;
        if (s.rand() > dt * 5) { return; }
        let p = s.spawn(SOFT, (s.rand() * 2 - 1) * 10, 0.4 + s.rand() * 2, (s.rand() * 2 - 1) * 7, 0.05 + s.rand() * 0.05, 3 + s.rand() * 2, d[0] * 0.7, d[1] * 0.7, d[2] * 0.7);
        p.vx = (s.rand() - 0.5) * 0.4; p.vy = 0.18; p.vz = (s.rand() - 0.5) * 0.4;
    }

    /** Chains around bound ghosts and signs above ghosts that carry a power. */
    private extras(sim: Sim, b: Batch): void {
        for (let m: i32 = 0; m < 5; m++) {
            b.mesh(Model.chain + m);
            for (let i = 0; i < sim.lines.length; i++) {
                let line = sim.lines[i], t = line.track;
                for (let k = 0; k < line.count; k++) {
                    let g = line.ghosts[k];
                    if (g.d < 0.4 || (m == 0 ? g.kind != KIND_CHAINED : g.power != m)) { continue; }
                    t.at(g.d);
                    let up = m == 0 ? 0.12 : 1.22 + 0.07 * Math.sin(this.scene.time * 3 + <f64>g.id);
                    b.x = t.x - this.scene.camera.fx * (m == 0 ? 0 : -0.2); b.z = t.z; b.y = t.y + DECK + up;
                    b.yaw = m == 0 ? this.yawFor(t.tx, t.tz) : this.scene.camera.yaw + Math.sin(this.scene.time * 2) * 0.4;
                    b.lean = LEAN; b.wide = b.tall = m == 0 ? 1.0 : 1.05; b.glow = 0;
                    b.add();
                }
            }
        }
    }

    private lantern(sim: Sim, dt: f64): void {
        let b = this.scene.actors, x = sim.level.lanternX, z = sim.level.lanternZ;
        let want = Math.atan2(sim.aimX, sim.aimZ), diff = want - this.facing;
        while (diff > Math.PI) { diff -= Math.PI * 2; }
        while (diff < -Math.PI) { diff += Math.PI * 2; }
        this.facing += diff * Math.min(1, dt * 28);
        this.recoil = Math.max(0, this.recoil - dt * 5);
        this.seat = Math.min(1, this.seat + dt * 6);
        let kick = this.recoil * this.recoil * 0.28;
        b.mesh(Model.lantern);
        b.x = x - Math.sin(this.facing) * kick; b.z = z - Math.cos(this.facing) * kick; b.y = 0;
        b.yaw = this.facing; b.wide = 1.08 + kick * 0.2; b.tall = 1.08 - kick * 0.4;
        b.add();
        let hop = Math.sin(this.seat * Math.PI) * 0.5;
        this.passenger(b, sim.held, x - Math.sin(this.facing) * kick, 0.42 + hop, z - Math.cos(this.facing) * kick, 0.92 * (0.4 + 0.6 * this.seat));
    }

    /** Starts the hop of the next ghost into the bowl. */
    reload(): void { this.seat = 0; }

    private passenger(b: Batch, c: i32, x: f64, y: f64, z: f64, size: f64): void {
        b.mesh(c);
        this.paint(b, c);
        b.x = x; b.y = y; b.z = z; b.yaw = this.scene.camera.yaw; b.lean = LEAN; b.wide = b.tall = size; b.glow = 0.05;
        b.add();
    }

    private shots(sim: Sim): void {
        let b = this.scene.actors, s = this.scene.sparks;
        for (let k = 0; k < sim.flights.length; k++) {
            let f = sim.flights[k], c = f.color;
            if (f.bomb) {
                b.mesh(Model.bomb); b.x = f.x; b.y = LANTERN_Y; b.z = f.z; b.yaw = this.scene.time * 14; b.wide = b.tall = 1.9; b.add();
            } else {
                b.mesh(c);
                this.paint(b, c);
                b.x = f.x; b.y = LANTERN_Y - 0.1; b.z = f.z;
                b.yaw = this.scene.camera.yaw; b.lean = LEAN; b.wide = 0.80; b.tall = 1.02; b.glow = 0.7;
                b.add();
            }
            for (let i = 0; i < 2; i++) {
                let p = s.spawn(i == 0 ? SOFT : STAR, f.x + (s.rand() - 0.5) * 0.4, 0.4 + s.rand() * 0.4, f.z + (s.rand() - 0.5) * 0.4, 0.34, 0.32,
                    COLOR_R[c] * 1.4 + 0.1, COLOR_G[c] * 1.4 + 0.1, COLOR_B[c] * 1.4 + 0.1);
                p.vx = -f.dx * 3; p.vz = -f.dz * 3; p.grow = -0.6;
            }
        }
    }

    private wisp(sim: Sim): void {
        let s = this.scene.sparks, t = this.scene.time;
        let fade = Math.min(1, Math.min(sim.wispLeft, 9 - sim.wispLeft) * 2), y = 0.75 + Math.sin(t * 3) * 0.14;
        s.dot(SOFT, sim.wispX, y, sim.wispZ, 1.05, 0.35 * fade, 1.1 * fade, 1.5 * fade);
        s.dot(STAR, sim.wispX, y, sim.wispZ, 0.75 + 0.1 * Math.sin(t * 9), 1.5 * fade, 2.4 * fade, 2.8 * fade, 0, t);
        s.dot(DISC, sim.wispX, y, sim.wispZ, 0.17, 2 * fade, 3 * fade, 3 * fade);
        for (let i = 0; i < 3; i++) {
            let a = t * 2.6 + <f64>i * 2.094;
            s.dot(SOFT, sim.wispX + Math.cos(a) * 0.55, y + Math.sin(a * 2) * 0.2, sim.wispZ + Math.sin(a) * 0.55, 0.17, 0.8 * fade, 2 * fade, 2.4 * fade);
        }
    }

    /** Dots run from the lantern to the first ghost in the way. */
    private aim(sim: Sim): void {
        let s = this.scene.sparks, l = sim.level, c = sim.held;
        let r = COLOR_R[c] + 0.12, g = COLOR_G[c] + 0.12, b = COLOR_B[c] + 0.12;
        if (sim.armed) { r = 1.4; g = 0.6; b = 0.2; }
        let hit = sim.trace(l.lanternX, l.lanternZ, sim.aimX, sim.aimZ, 22), far = sim.hitAt;
        let limit = hit ? far : Math.min(far, sim.beam > 0 ? 22.0 : 9.0), gap = 0.52, run = (this.scene.time * 2.2) % gap;
        for (let d = 1.45 + run; d < limit; d += gap) {
            let k = Math.min(1, (d - 1.2) * 1.5) * (hit ? 1 : Math.max(0.1, 1 - d / limit)) * (sim.beam > 0 ? 2.4 : 1.35);
            s.dot(DISC, l.lanternX + sim.aimX * d, 0.12, l.lanternZ + sim.aimZ * d, sim.beam > 0 ? 0.13 : 0.085, r * k, g * k, b * k, 0, 0, 1, true);
        }
        if (!hit) { return; }
        let x = l.lanternX + sim.aimX * far, z = l.lanternZ + sim.aimZ * far;
        s.dot(1, x, 0.35, z, 0.46 + 0.04 * Math.sin(this.scene.time * 8), r * 1.6, g * 1.6, b * 1.6);
    }

    private lamps(sim: Sim): void {
        let s = this.scene, t = s.time;
        for (let i = 0; i < LAMP_COUNT - 1; i++) {
            if (i >= this.lampX.length) { s.lamp(i, 0, 0, 0, 0, 0, 0, 0); continue; }
            let f = 0.86 + 0.09 * Math.sin(t * 9 + <f64>i * 4) + 0.05 * Math.sin(t * 23 + <f64>i);
            let door = i < sim.lines.length;
            s.lamp(i, this.lampX[i], door ? 0.9 : 1.7, this.lampZ[i], door ? 4.2 : 6.5, (door ? 1.2 + s.danger * 5 : 7.0) * f, (door ? 2.0 : 3.3) * f, (door ? 4.4 - s.danger * 3 : 1.05) * f);
        }
        let c = sim.held, x = sim.level.lanternX, z = sim.level.lanternZ;
        if (sim.shotLive) { let f = sim.flights[sim.flights.length - 1]; c = f.color; x = f.x; z = f.z; }
        s.lamp(LAMP_COUNT - 1, x, 2.4, z, 4.6, COLOR_R[c] * 1.8 + 1.0, COLOR_G[c] * 1.8 + 0.6, COLOR_B[c] * 1.8 + 0.3);
    }
}
