// Shows the rules as a scene: places ghosts, furniture, the lantern and the lamps.
import { COLOR_B, COLOR_G, COLOR_R, type ModelName } from '../config/models.ts';
import type { Room } from '../config/rooms.ts';
import { Ghost, KIND_BOSS, KIND_CHAINED, KIND_VEILED, KIND_WILD } from '../simulation/line.ts';
import { BOARD_X, BOARD_Z, LANTERN_Y, Level, PLAYING, REACH, Shot, Sim } from '../simulation/sim.ts';
import { Track } from '../simulation/track.ts';
import { Actor, clamp, wrap } from './actor.ts';
import { Batch } from './batch.ts';
import { DECK } from './carpet.ts';
import { LAMP_COUNT, type World } from './world.ts';
import { DISC, SOFT, STAR } from './sparks.ts';

const GHOSTS: readonly ModelName[] = ['candle', 'diver', 'widow', 'jester', 'sheet', 'host'];
const SHEET = 4;
const HOST = 5;
/** Marks above ghosts: a chain, then the four powers. */
const SIGNS: readonly ModelName[] = ['chain', 'hourglass', 'arrow', 'eye', 'bomb'];
const LEAN: number = 0.36;
const SLOT_X: readonly number[] = [-1.09, -0.52, 0.02, 0.55, 1.09, 1.12, 1.07, 0.35, -0.42, -1.10];
const SLOT_Z: readonly number[] = [-1.16, -1.24, -1.27, -1.23, -1.14, 0.10, 1.13, 1.22, 1.22, 1.08];

const SIZE: number = 0.93;
const ROOF: number = 0.4;       // step of the table for low roofs
const NEXT_X: number = -1.42;   // where the next ghost waits beside the lantern, to the left and behind
const NEXT_Z: number = 0.74;

/** A freed ghost: it jumps with its arms up, turns around once and floats away. */
class Spirit {
    color: number = 0;
    x: number = 0; y: number = 0; z: number = 0;
    age: number = 0;       // since the match
    wait: number = 0;      // before it leaves
    low: number = 0;       // 1 under a roof: there it cannot jump and becomes light
}
const JUMP: number = 0.26;
const RISE: number = 0.85;

/** A soft step from 0 to 1. */
function ramp(v: number): number { let u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); }

export class Stage {
    readonly scene: World;
    recoil: number = 0;
    private lampX: number[] = [];
    private lampZ: number[] = [];
    private facing: number = 0;   // smooth lantern heading
    private facingV: number = 0;
    private kick: number = 0;     // spring of the lantern after a shot
    private kickV: number = 0;
    private seat: number = 1;     // 0 to 1: the next ghost hops into the bowl
    private swapping: boolean = false;
    private cast: Map<number, Actor> = new Map<number, Actor>();   // by line and ghost
    private spare: Actor[] = [];
    private frame: number = 0;
    private roofX: number[] = []; private roofZ: number[] = []; private roofY: number[] = [];   // places with a roof
    private ramps: number[] = [];         // x, y, z of raised parts
    private roofs: number[][] = [];  // how far ghosts bow along each line
    private rider: Actor = new Actor();
    private waiting: Actor = new Actor();
    private turns: number = 8;
    private doorOpen: number[] = [];
    private doorPulse: number = 0;

    private spirits: Spirit[] = [];

    constructor(world: World) { this.scene = world; }

    /** Builds the paths and the furniture. */
    build(room: Room, level: Level): void {
        let s = this.scene;
        s.setRoom(room);
        s.lay(level.tracks);
        s.sparks.clear();
        this.spirits.length = 0;
        this.cast.clear();
        this.rider.reset(3); this.waiting.reset(8);
        this.doorOpen = [];
        for (let i = 0; i < level.tracks.length; i++) { this.doorOpen.push(0); }
        this.lampX = []; this.lampZ = [];
        let b = s.props;
        b.clear();
        this.posts(level, b);
        for (let i = 0; i < level.tracks.length; i++) { this.door(level.tracks[i], b); }
        let hearth = room.walls.long[3] === 'wall_fire';   // nothing stands before the fire
        for (let i = 0; i < room.props.length; i++) { if (i === 2 && hearth) { continue; } this.furnish(room.props[i], i, level, b); }
        this.facing = this.facingV = this.kick = this.kickV = this.recoil = 0;
        this.seat = 1; this.swapping = false;
        b.upload();
        this.findRoofs(level);
    }

    /** Finds where a path has a roof: in a tunnel or under a bridge. */
    private findRoofs(level: Level): void {
        this.roofs = []; this.roofX = []; this.roofZ = []; this.roofY = []; this.ramps = [];
        for (let i = 0; i < level.tracks.length; i++) {
            let s = level.tracks[i], under: number[] = [];
            for (let d: number = 0; d < s.length; d += ROOF) {
                s.at(d);
                if (s.hidden) { under.push(d); }
                if (s.y > 0.2) { this.ramps.push(s.x); this.ramps.push(s.y); this.ramps.push(s.z); }
            }
            for (let k = 0; k < level.tracks.length; k++) {
                let t = level.tracks[k], high: number[] = [];
                for (let q: number = 0; q < t.length; q += 0.4) { t.at(q); if (t.y > 0.9) { high.push(t.x); high.push(t.y); high.push(t.z); } }
                for (let d: number = 0; high.length > 0 && d < s.length; d += 0.4) {
                    s.at(d);
                    let x = s.x, y = s.y, z = s.z;
                    for (let q = 0; q < high.length; q += 3) {
                        let dx = high[q] - x, dz = high[q + 2] - z;
                        if (high[q + 1] - y > 0.9 && dx * dx + dz * dz < 0.16) { under.push(d); break; }
                    }
                }
            }
            for (let q = 0; q < under.length; q++) { s.at(under[q]); this.roofX.push(s.x); this.roofZ.push(s.z); this.roofY.push(s.y); }
            // The table keeps how far a ghost bows, so a frame only reads it.
            let bow: number[] = [];
            for (let d: number = 0; d < s.length + ROOF; d += ROOF) {
                let near: number = 9;
                for (let q = 0; q < under.length; q++) { near = Math.min(near, Math.abs(under[q] - d)); }
                bow.push(Math.max(0, Math.min(1, (2.3 - near) / 0.9)));
            }
            this.roofs.push(bow);
        }
    }

    /** 1 under a roof, 0 far from it. */
    private duck(line: number, d: number): number {
        let r = this.roofs[line], f = Math.max(0, Math.min(r.length - 1.001, d / ROOF)), i = Math.floor(f);
        return r[i] + (r[i + 1] - r[i]) * (f - i);
    }

    /** 1 when a place on a path has a roof close above. */
    private cover(x: number, z: number, y: number): number {
        for (let i = 0; i < this.roofX.length; i++) {
            let dx = this.roofX[i] - x, dz = this.roofZ[i] - z;
            if (dx * dx + dz * dz < 1.9 && Math.abs(this.roofY[i] - y) < 0.6) { return 1; }
        }
        return 0;
    }

    /** Height of a shot on levels with bridges: over ramps, below decks, and up to the ghost it will meet. */
    private climb(sim: Sim, f: Shot): number {
        let r = this.ramps, first: number = 3.6, goal: number = 0;
        if (r.length === 0) { return 0; }
        for (let i = 0; i < sim.lines.length; i++) {
            let line = sim.lines[i], t = line.track;
            for (let k = 0; k < line.count; k++) {
                if (line.ghosts[k].d < 0) { continue; }
                t.at(line.ghosts[k].d);
                let dx = t.x - f.x, dz = t.z - f.z, along = dx * f.dx + dz * f.dz;
                if (t.hidden || along < 0 || along >= first || Math.abs(dx * f.dz - dz * f.dx) > REACH) { continue; }
                first = along; goal = t.y;
            }
        }
        let up = goal * ramp((3.6 - first) / 2.4);
        for (let i = 0; i < r.length; i += 3) {
            // Only ramps that the shot crosses, and only where it cannot go under.
            let dx = r[i] - f.x, dz = r[i + 2] - f.z;
            if (r[i + 1] > 1.15 || Math.abs(dx * f.dz - dz * f.dx) > 0.95) { continue; }
            up = Math.max(up, (r[i + 1] + 0.1) * ramp((2.0 - Math.sqrt(dx * dx + dz * dz)) / 1.1));
        }
        return up;
    }

    private door(t: Track, b: Batch): void {
        t.at(t.length);
        b.mesh('door');
        b.x = t.x + t.tx * 0.35; b.y = t.y; b.z = t.z + t.tz * 0.35;
        b.yaw = Math.atan2(-t.tx, -t.tz);
        b.wide = 0.92; b.tall = 0.92;
        b.add();
        this.light(t.x - t.tx * 0.5, t.z - t.tz * 0.5);
    }

    private light(x: number, z: number): void {
        if (this.lampX.length < LAMP_COUNT - 1) { this.lampX.push(x); this.lampZ.push(z); }
    }

    private furnish(model: ModelName, slot: number, level: Level, b: Batch): void {
        // Wide pieces need more room. A piece moves out a little until it is clear of all paths.
        let clear: number = model === 'organ' || model === 'fence' ? 2.05 : 1.72, x: number = 0, z: number = 0, free = false;
        for (let out: number = 0.94; out < 1.2 && !free; out += 0.05) {
            x = SLOT_X[slot] * (BOARD_X + 0.9) * out; z = SLOT_Z[slot] * (BOARD_Z + 0.4) * out; free = true;
            for (let i = 0; i < level.tracks.length && free; i++) {
                let t = level.tracks[i];
                for (let d: number = 0; d < t.length; d += 0.5) {
                    t.at(d);
                    let dx = t.x - x, dz = t.z - z;
                    if (dx * dx + dz * dz < clear * clear) { free = false; break; }
                }
            }
        }
        if (!free) { return; }
        b.mesh(model);
        b.x = x; b.y = 0; b.z = z;
        b.yaw = Math.atan2(-x, -z + 7) + Math.sin(slot * 2.4) * 0.25;
        b.wide = b.tall = 1.28;
        b.add();
        if (model === 'candelabra' || model === 'candles' || model === 'pumpkin') { this.light(x, z); }
    }

    /** Legs under raised parts, where no lower path is in the way. */
    private posts(level: Level, b: Batch): void {
        b.mesh('post');
        for (let i = 0; i < level.tracks.length; i++) {
            let t = level.tracks[i];
            for (let d: number = 0.8; d < t.length; d += 1.3) {
                t.at(d);
                if (t.y < 0.45) { continue; }
                for (let side: number = -1; side <= 1; side += 2) {
                    t.at(d);
                    let x = t.x - t.tz * 0.5 * side, z = t.z + t.tx * 0.5 * side, y = t.y;
                    if (!this.free(level, x, y, z)) { continue; }
                    b.x = x; b.y = 0; b.z = z; b.tall = y - 0.1; b.wide = 0.8;
                    b.add();
                }
            }
        }
    }

    private free(level: Level, x: number, y: number, z: number): boolean {
        for (let i = 0; i < level.tracks.length; i++) {
            let t = level.tracks[i];
            for (let d: number = 0; d < t.length; d += 0.3) {
                t.at(d);
                let dx = t.x - x, dz = t.z - z;
                if (t.y < y - 0.35 && dx * dx + dz * dz < 0.75) { return false; }
            }
        }
        return true;
    }

    /** Fills the scene for this frame. */
    show(sim: Sim, dt: number, aiming: boolean): void {
        let s = this.scene;
        s.time += dt;
        s.camera.intro = Math.max(0, s.camera.intro - dt / 1.5);
        s.camera.place(s.time);
        s.sparks.begin(dt);
        s.actors.clear();
        let size = aiming && sim.state === PLAYING && !sim.armed ? sim.landing() : 0;
        this.ghosts(sim, dt, size >= 3);
        this.lantern(sim, dt);
        this.shots(sim, dt);
        this.rise(dt);
        this.doors(sim, dt);
        this.dust(dt);
        if (sim.wispLeft > 0) { this.wisp(sim); }
        if (aiming && sim.state === PLAYING) { this.aim(sim, size); }
        this.lamps(sim);
    }

    /** Pushes the ghosts around a place. */
    jolt(sim: Sim, x: number, z: number, reach: number, power: number): void {
        for (let i = 0; i < sim.lines.length; i++) {
            let line = sim.lines[i];
            for (let k = 0; k < line.count; k++) {
                let g = line.ghosts[k], id = g.id * 2 + i;
                if (g.d < 0 || !this.cast.has(id)) { continue; }
                line.track.at(g.d);
                let dx = line.track.x - x, dz = line.track.z - z, d = Math.sqrt(dx * dx + dz * dz);
                if (d < reach) { this.cast.get(id)!.jolt(dx / Math.max(0.2, d), dz / Math.max(0.2, d), power * (1 - d / reach)); }
            }
        }
    }

    private actor(id: number): Actor {
        if (this.cast.has(id)) { return this.cast.get(id)!; }
        let a = this.spare.length > 0 ? this.spare.pop()! : new Actor();
        a.reset(id);
        this.cast.set(id, a);
        return a;
    }

    /** Where the next ghost waits. */
    nextX: number = 0;
    nextZ: number = 0;

    private headingFor(tx: number, tz: number): number {
        // Walks along the runner, but turns the face a little to the camera, so the player can see who it is.
        let cam = this.scene.camera, way = Math.atan2(tx, tz);
        return cam.yaw + clamp(wrap(way - cam.yaw) * 0.45, 0.72);
    }

    private paint(b: Batch, c: number): void { b.r = COLOR_R[c]; b.g = COLOR_G[c]; b.b = COLOR_B[c]; b.soft = 1; }

    private ghosts(sim: Sim, dt: number, match: boolean): void {
        let b = this.scene.actors;
        this.frame++;
        for (let c = 0; c < GHOSTS.length; c++) {
            b.mesh(GHOSTS[c]!);
            for (let i = 0; i < sim.lines.length; i++) {
                let line = sim.lines[i];
                for (let k = 0; k < line.count; k++) {
                    let g = line.ghosts[k];
                    let shape = g.kind === KIND_BOSS ? HOST : g.kind === KIND_VEILED || g.kind === KIND_WILD ? SHEET : g.color;
                    if (shape === c) { this.ghost(b, sim, line.track, g, g.id * 2 + i, dt, match && i === sim.landLine && k >= sim.landLo && k <= sim.landHi); }
                }
            }
        }
        if (this.frame % 90 === 0) { this.forget(); }
        this.extras(sim, b);
    }

    /** Takes back the actors of ghosts that left. */
    private forget(): void {
        let ids = [...this.cast.keys()];
        for (let i = 0; i < ids.length; i++) {
            let a = this.cast.get(ids[i])!;
            if (a.seen < this.frame - 60) { this.spare.push(a); this.cast.delete(ids[i]); }
        }
    }

    private ghost(b: Batch, sim: Sim, t: Track, g: Ghost, id: number, dt: number, chosen: boolean): void {
        if (g.d < 0) { return; }
        t.at(g.d);
        let time = this.scene.time, left = t.length - g.d, a = this.actor(id);
        a.seen = this.frame;
        let x = t.x, z = t.z, y = t.y + DECK;
        // It comes out of the dark at the start and becomes small in the door.
        let size = SIZE * g.span * Math.min(1, g.d * 1.6 + 0.2) * (1 - Math.max(0, 1 - left / 1.2) * 0.5);
        let low = this.duck(id % 2, g.d);
        if (g.joining) {
            // It hops over its new neighbors and grows as they make room, so nothing overlaps.
            let u = g.size;
            x = g.fromX + (t.x - g.fromX) * u; z = g.fromZ + (t.z - g.fromZ) * u;
            y += Math.sin(Math.min(1, 0.35 + u * 0.65) * Math.PI) * 0.85 * (1 - low * 0.45);
            size *= 0.45 + 0.55 * u;
        }
        a.fear += ((left < sim.near(id % 2) * 0.6 ? 1.0 : 0.0) - a.fear) * Math.min(1, dt * 4);
        a.joy += ((chosen ? 1.0 : 0.0) - a.joy) * Math.min(1, dt * 12);
        // Ghosts near a shot look at it. Ghosts in the way of the aim look at the lantern.
        let lx = sim.level.lanternX - x, lz = sim.level.lanternZ - z, alert = chosen ? 1.0 : 0.0;
        for (let i = 0; i < sim.flights.length; i++) {
            let f = sim.flights[i], dx = f.x - x, dz = f.z - z;
            if (dx * dx + dz * dz < 12) { lx = dx; lz = dz; alert = 1; }
        }
        a.move(x, z, this.headingFor(t.tx, t.tz), Math.atan2(lx, lz), alert, time, dt);
        b.still();
        b.x = x; b.z = z; b.lean = LEAN;
        b.y = y + a.pose(b, size, time);
        this.paint(b, g.color);
        // Everyone bows under a roof. The boss is tall and bows deeply.
        b.tall *= 1 - low * (g.kind === KIND_BOSS ? 0.42 : 0.17); b.nod += low * 0.2;
        if (g.kind === KIND_BOSS) {
            b.r = 0.42; b.g = 0.08; b.b = 0.55;
        }
        else if (g.kind === KIND_VEILED) { b.r = 0.16; b.g = 0.17; b.b = 0.24; }
        else if (g.kind === KIND_WILD) {
            let h = time * 2.2 + g.id;
            b.r = 0.55 + 0.45 * Math.sin(h); b.g = 0.55 + 0.45 * Math.sin(h + 2.1); b.b = 0.55 + 0.45 * Math.sin(h + 4.2);
            b.glow = 0.9;
        }
        if (g.power > 0) { b.glow = 0.5 + 0.35 * Math.sin(time * 5); }
        b.glow += a.joy * 0.55;
        b.add();
    }

    /** Sends a ghost up and away. All of a group jump together, then they leave one after the other. */
    ascend(color: number, x: number, y: number, z: number, wait: number): void {
        let p = new Spirit();
        p.color = color; p.x = x; p.y = y; p.z = z; p.wait = JUMP + wait;
        p.low = this.cover(x, z, y);
        this.spirits.push(p);
    }

    private rise(dt: number): void {
        let b = this.scene.actors, s = this.scene.sparks, time = this.scene.time;
        for (let c = 0; c < 5; c++) {
            b.mesh(GHOSTS[c]!);
            for (let i = 0; i < this.spirits.length; i++) {
                let p = this.spirits[i];
                if (p.color !== c) { continue; }
                let before = p.age, r = COLOR_R[c] * 1.5 + 0.1, g = COLOR_G[c] * 1.5 + 0.1, l = COLOR_B[c] * 1.5 + 0.1;
                p.age += dt;
                if (before < p.wait && p.age >= p.wait) { s.burst(9, p.x, p.y + 1.9 - p.low * 1.3, p.z, 3, r, g, l); s.ring(p.x, p.y + 0.15, p.z, 0.8, 0.35, r * 0.6, g * 0.6, l * 0.6); }
                let u = (p.age - p.wait) / RISE;
                if (u >= 1) {
                    if (p.low < 0.5) { s.spawn(STAR, p.x, p.y + 4.1, p.z, 0.6, 0.3, 1.8, 1.7, 1.3); }
                    this.spirits.splice(i--, 1);
                    continue;
                }
                // First a crouch, then a high jump over the line, so the ghosts that close the gap walk under it.
                let j = Math.min(1, p.age / JUMP), crouch = Math.sin(Math.min(1, j * 2.6) * Math.PI) * 0.26, up = j < 0.28 ? 0.0 : (j - 0.28) / 0.72;
                let ease = 1 - (1 - up) * (1 - up), away = Math.max(0, u), wave = Math.sin(p.age * 17) * 0.35 * up;
                this.paint(b, c);
                b.still();
                b.x = p.x + Math.sin(away * 5) * 0.06; b.z = p.z;
                b.y = p.y + DECK + (1 - p.low) * (ease * 1.45 + Math.sin(time * 6 + p.x * 3) * 0.05 * ease + away * away * 2.4);
                b.yaw = this.scene.camera.yaw + (1 - (1 - away) * (1 - away)) * Math.PI * 2; b.lean = LEAN; b.phase = p.age * 14; b.walk = up * (1 - away * 0.6);
                let stretch = 1 - crouch + Math.sin(up * Math.PI) * 0.20, k = SIZE * (1 - away * away * away * 0.85) * (1 - p.low * Math.min(1, p.age / 0.3));
                if (k < 0.05) { continue; }
                b.tall = k * stretch; b.wide = k * (1 - (stretch - 1) * 0.6);
                b.left = 0.3 + up * 2.0 + wave; b.right = 0.3 + up * 2.0 - wave;
                b.nod = -0.30 * up; b.tilt = Math.sin(p.age * 9) * 0.16 * up; b.blink = 0.75 * up;   // happy, almost closed eyes
                b.swayZ = -0.15 + crouch; b.swayX = -away * 0.4;
                b.glow = 0.25 + ease * 0.45 + away * 1.3; b.flash = Math.max(0, 0.22 - p.age * 2);
                b.add();
                if (away > 0 && s.rand() < dt * 34) {
                    let q = s.spawn(SOFT, b.x + (s.rand() - 0.5) * 0.4, b.y + 0.2, b.z, 0.20, 0.45, r * 0.7, g * 0.7, l * 0.7);
                    q.vy = -0.5; q.grow = -0.3;
                }
            }
        }
        b.still();
    }

    /** The two leaves of each door swing open when a ghost is near. */
    private doors(sim: Sim, dt: number): void {
        let b = this.scene.actors;
        this.doorPulse += dt * (2 + this.scene.danger * 9);
        b.mesh('leaf');
        for (let i = 0; i < sim.lines.length; i++) {
            let t = sim.lines[i].track, near = sim.near(i), left = sim.lines[i].left;
            let want = left < near ? 0.25 + 0.75 * Math.min(1, (near - left) / near * 1.5) : 0.10;
            this.doorOpen[i] = this.doorOpen[i] + (want + Math.sin(this.doorPulse) * 0.035 * (left < near ? 2.0 : 1.0) - this.doorOpen[i]) * Math.min(1, dt * 5);
            t.at(t.length);
            let yaw = Math.atan2(-t.tx, -t.tz), c = Math.cos(yaw), s = Math.sin(yaw), x = t.x + t.tx * 0.35, z = t.z + t.tz * 0.35;
            for (let side: number = -1; side <= 1; side += 2) {
                let ox = side * 0.79 * 0.92, oz = 0.22;
                b.x = x + ox * c + oz * s; b.z = z + oz * c - ox * s; b.y = t.y + 0.02;
                b.yaw = yaw + (side < 0 ? -this.doorOpen[i] * 1.75 : Math.PI + this.doorOpen[i] * 1.75);
                b.wide = 0.92; b.tall = 0.92;
                b.add();
            }
        }
    }

    private dust(dt: number): void {
        let s = this.scene.sparks, d = this.scene.room!.dust;
        if (s.rand() > dt * 5) { return; }
        let p = s.spawn(SOFT, (s.rand() * 2 - 1) * 10, 0.4 + s.rand() * 2, (s.rand() * 2 - 1) * 7, 0.05 + s.rand() * 0.05, 3 + s.rand() * 2, d[0] * 0.7, d[1] * 0.7, d[2] * 0.7);
        p.vx = (s.rand() - 0.5) * 0.4; p.vy = 0.18; p.vz = (s.rand() - 0.5) * 0.4;
    }

    /** Chains around bound ghosts and signs above ghosts that carry a power. */
    private extras(sim: Sim, b: Batch): void {
        for (let m: number = 0; m < 5; m++) {
            b.mesh(SIGNS[m]!);
            for (let i = 0; i < sim.lines.length; i++) {
                let line = sim.lines[i], t = line.track;
                for (let k = 0; k < line.count; k++) {
                    let g = line.ghosts[k];
                    if (g.d < 0.4 || (m === 0 ? g.kind !== KIND_CHAINED : g.power !== m)) { continue; }
                    t.at(g.d);
                    if (t.hidden) { continue; }
                    let show = m === 0 ? 1.0 : 1 - this.duck(i, g.d);   // a sign is too tall for a roof
                    if (show < 0.05) { continue; }
                    let up = m === 0 ? 0.12 : 1.50 + 0.06 * Math.sin(this.scene.time * 3 + g.id);
                    b.x = t.x - this.scene.camera.fx * (m === 0 ? 0 : -0.2); b.z = t.z; b.y = t.y + DECK + up;
                    b.yaw = m === 0 ? this.headingFor(t.tx, t.tz) : this.scene.camera.yaw + Math.sin(this.scene.time * 2) * 0.4;
                    b.lean = LEAN; b.wide = b.tall = m === 0 ? SIZE : 1.05 * show; b.glow = 0;
                    b.add();
                }
            }
        }
    }

    private lantern(sim: Sim, dt: number): void {
        let b = this.scene.actors, x = sim.level.lanternX, z = sim.level.lanternZ, cam = this.scene.camera;
        let want = Math.atan2(sim.aimX, sim.aimZ);
        if (dt > 0) {
            let n = Math.ceil(dt / 0.008), h = dt / n;
            if (this.recoil > 0) { this.kickV = 7.5; this.recoil = 0; }
            for (let i = 0; i < n; i++) {
                // Both springs are quick and swing past the goal a little.
                this.facingV += (wrap(want - this.facing) * 900 - this.facingV * 46) * h; this.facing = wrap(this.facing + this.facingV * h);
                this.kickV += (-this.kick * 420 - this.kickV * 19) * h; this.kick += this.kickV * h;
            }
            this.seat = Math.min(1, this.seat + dt * 5.5);
        }
        let kick = this.kick, sn = Math.sin(this.facing), cs = Math.cos(this.facing);
        b.mesh('lantern');
        b.x = x - sn * kick; b.z = z - cs * kick; b.y = 0;
        b.yaw = this.facing; b.wide = 1.04 + kick * 0.25; b.tall = 1.04 - kick * 0.45;
        b.add();
        // The next ghost waits beside the lantern and hops into the bowl after a shot.
        let u = this.seat, hop = ramp(u);
        let nx = this.nextX = x + cam.rx * NEXT_X + Math.sin(cam.yaw) * NEXT_Z, nz = this.nextZ = z + cam.rz * NEXT_X + Math.cos(cam.yaw) * NEXT_Z;
        let r = this.rider, w = this.waiting, ready = Math.max(0, 1 - (1 - u) * 1.2);
        if (sim.state !== PLAYING) { r.joy = sim.candles > 0 ? 1 : 0; w.joy = r.joy; r.fear = 1 - r.joy; w.fear = r.fear; } else { r.joy = w.joy = r.fear = w.fear = 0; }
        let toX = x - sn * kick, toZ = z - cs * kick;
        this.sit(b, r, sim.held, nx + (toX - nx) * hop, 0.05 + 0.33 * hop + Math.sin(u * Math.PI) * 0.95, nz + (toZ - nz) * hop, 0.70 + 0.12 * hop, want, 0.9, dt);
        b.roll += (1 - hop) * Math.sin(u * Math.PI) * 0.5; b.left += Math.sin(u * Math.PI) * 1.5; b.right += Math.sin(u * Math.PI) * 1.5;
        b.add();
        // With a swap both ghosts change places. After a shot a new one pops up from the floor.
        if (this.swapping && u < 1) { this.sit(b, w, sim.next, toX + (nx - toX) * hop, 0.38 - 0.33 * hop + Math.sin(u * Math.PI) * 0.5, toZ + (nz - toZ) * hop, 0.82 - 0.12 * hop, want, 0.4, dt); }
        else { this.sit(b, w, sim.next, nx, 0.05 + Math.sin(ready * Math.PI) * 0.25, nz, 0.70 * ready, want, 0.4, dt); }
        // It ducks when a shot flies over it.
        let near: number = 9;
        for (let i = 0; i < sim.flights.length; i++) { let f = sim.flights[i]; near = Math.min(near, Math.sqrt((f.x - nx) * (f.x - nx) + (f.z - nz) * (f.z - nz))); }
        let dodge = ramp((1.4 - near) / 0.7);
        b.tall *= 1 - dodge * 0.72; b.wide *= 1 + dodge * 0.15;
        b.add();
        b.still();
    }

    private sit(b: Batch, a: Actor, c: number, x: number, y: number, z: number, size: number, eyes: number, alert: number, dt: number): void {
        let yaw = this.scene.camera.yaw;
        a.move(x, z, yaw, eyes, alert, this.scene.time, dt);
        b.mesh(GHOSTS[c]!); this.paint(b, c);
        b.x = x; b.z = z; b.lean = LEAN;
        b.y = y + a.pose(b, size, this.scene.time);
        b.walk *= 0.4; b.glow = 0.05;
    }

    /** The next ghost hops into the bowl, or both change places. */
    reload(swap: boolean = false): void {
        // A second swap during the first one turns the hop around.
        this.seat = swap && this.swapping ? 1 - this.seat : 0; this.swapping = swap;
        let r = this.rider;
        this.rider = this.waiting; this.waiting = r;
        if (!swap) { r.reset(++this.turns); }
    }

    private shots(sim: Sim, dt: number): void {
        let b = this.scene.actors, s = this.scene.sparks;
        for (let k = 0; k < sim.flights.length; k++) {
            let f = sim.flights[k], c = f.color, up = this.climb(sim, f);
            if (f.bomb) {
                b.mesh('bomb'); b.x = f.x; b.y = LANTERN_Y + up; b.z = f.z; b.yaw = this.scene.time * 14; b.wide = b.tall = 1.9; b.add();
            } else {
                b.mesh(GHOSTS[c]!);
                this.paint(b, c);
                b.x = f.x; b.y = LANTERN_Y - 0.1 + up; b.z = f.z;
                b.still();
                // It flies like a hero: arms ahead, hat and hem behind, and it turns around its way.
                let v = this.scene.time * 9 + f.id;
                b.yaw = this.scene.camera.yaw + Math.sin(v) * 0.5; b.lean = LEAN; b.wide = 0.74; b.tall = 0.98; b.glow = 0.7;
                b.left = b.right = 2.3 + Math.sin(v * 3) * 0.15; b.phase = v * 3; b.walk = 0.9; b.tilt = Math.sin(v) * 0.2;
                b.swayX = f.dx * 0.45; b.swayZ = f.dz * 0.45;
                b.add();
            }
            let n = Math.floor(dt * 120 + s.rand());
            for (let i = 0; i < n; i++) {
                let p = s.spawn(s.rand() < 0.5 ? SOFT : STAR, f.x + (s.rand() - 0.5) * 0.4, up + 0.4 + s.rand() * 0.4, f.z + (s.rand() - 0.5) * 0.4, 0.34, 0.32,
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
            let a = t * 2.6 + i * 2.094;
            s.dot(SOFT, sim.wispX + Math.cos(a) * 0.55, y + Math.sin(a * 2) * 0.2, sim.wispZ + Math.sin(a) * 0.55, 0.17, 0.8 * fade, 2 * fade, 2.4 * fade);
        }
    }

    /** Dots run from the lantern to the first ghost in the way. */
    private aim(sim: Sim, size: number): void {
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
        s.dot(1, x, 0.35, z, (size >= 3 ? 0.62 : 0.42) + (size >= 3 ? 0.09 : 0.03) * Math.sin(this.scene.time * 9), r * 1.6, g * 1.6, b * 1.6);
    }

    private lamps(sim: Sim): void {
        let s = this.scene, t = s.time;
        for (let i = 0; i < LAMP_COUNT - 1; i++) {
            if (i >= this.lampX.length) { s.lamp(i, 0, 0, 0, 0, 0, 0, 0); continue; }
            let f = 0.86 + 0.09 * Math.sin(t * 9 + i * 4) + 0.05 * Math.sin(t * 23 + i);
            let door = i < sim.lines.length;
            s.lamp(i, this.lampX[i], door ? 0.9 : 1.7, this.lampZ[i], door ? 4.2 : 6.5, (door ? 1.2 + s.danger * 5 : 7.0) * f, (door ? 2.0 : 3.3) * f, (door ? 4.4 - s.danger * 3 : 1.05) * f);
        }
        let c = sim.held, x = sim.level.lanternX, z = sim.level.lanternZ;
        if (sim.shotLive) { let f = sim.flights[sim.flights.length - 1]; c = f.color; x = f.x; z = f.z; }
        s.lamp(LAMP_COUNT - 1, x, 2.4, z, 4.6, COLOR_R[c] * 1.3 + 0.45, COLOR_G[c] * 1.3 + 0.28, COLOR_B[c] * 1.3 + 0.15);
    }
}
