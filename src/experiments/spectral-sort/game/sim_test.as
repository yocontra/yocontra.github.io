// Unit tests for the Spectral Sort Zuma marble-shooter simulation (edit-time only).

import { Tests } from "rive/test";
import { cameraWide, cameraTaY, cameraFocal } from "./camera";
import { trackLaneCount, trackInnerR } from "./track";
import {
    Sim,
    STATE_PLAYING,
    STATE_WON,
    STATE_LOST,
    KIND_NORMAL,
    KIND_VEILED,
    KIND_WILDCARD,
    KIND_CURSED,
    MODE_CAMPAIGN,
    MODE_DAILY,
    MODE_WEEKLY,
    MODE_ENDLESS,
    WEEKLY_MOD_NAMES,
    LANE_OUTER,
    LANE_INNER,
    MAX_CHAIN,
    MAX_ORBS,
    PATH_Y,
    ORB_RADIUS,
    HIT_RADIUS,
    SPACING,
    SHOOTER_X,
    SHOOTER_Y,
    SHOOTER_Z,
    SHOT_SPEED,
    SHOT_LIFE,
    AIM_MAX,
    TABLE_RADIUS,
    BREACH_REWIND,
    COMBO_TIME,
    WEEKLY_SPEEDS,
    ENDLESS_SPEED_RAMP,
    POP_BASE,
    BONUS_MATCH4,
    BONUS_MANIFEST,
    BONUS_CASCADE,
    BONUS_VEILED,
    BONUS_CURSED,
    BONUS_BURST,
    BONUS_BANISH,
    BURST_START,
    START_DELAY,
    SEAT_DUR,
    IMPACT_RIPPLE_DUR,
    PUSH_DUR,
    POP_FX_DUR,
    MAX_POP_FX,
    speedFromRad,
    emitterX,
    emitterZ,
} from "./sim";
import {
    LEVEL_COUNT,
    LEVEL_NAMES,
    LEVEL_QUEUES_A,
    LEVEL_QUEUES_B,
    LEVEL_SPEEDS,
    LEVEL_COLORS,
    LEVEL_CANDLES,
} from "./levels";
import {
    DIFFICULTY_COUNT,
    DIFF_NOVICE,
    DIFF_NORMAL,
    DIFF_HARD,
    DIFF_NIGHTMARE,
    DIFF_NAMES,
    DIFF_SPEED,
    DIFF_RAMP,
    DIFF_COOLDOWN,
    DIFF_LIVES,
    DIFF_GRACE_SPEED,
    DIFF_GRACE_TIME,
    DIFF_COMBO_TIME,
    DIFF_SCORE_PCT,
} from "./difficulty";

function near(a: f64, b: f64): bool {
    let d = a - b;
    if (d < 0.0) { d = -d; }
    return d < 0.002;
}

function nearEps(a: f32, b: f32, eps: f32): bool {
    let d = a - b;
    if (d < 0.0) { d = -d; }
    return d < eps;
}

function tickFor(sim: Sim, seconds: f32): void {
    let steps = <i32>Math.ceil(<f64>(seconds * 60.0));
    let i = 0;
    while (i < steps) {
        sim.tick(1.0 / 60.0);
        i += 1;
    }
}

function tickShot(sim: Sim, maxSteps: i32): i32 {
    let steps = 0;
    while (sim.shotActive && steps < maxSteps) {
        sim.tick(1.0 / 60.0);
        steps += 1;
    }
    return steps;
}

function baseD(sim: Sim): f32 {
    // ~85.5% along the inverted front-arc fan sits on the inner right front
    // arc with its tangent near-perpendicular to the shooter's line of fire,
    // so direct shots and tangent-offset insertion tests are clean.
    return sim.pathLength() * 0.855;
}

function orbCode(hue: i32, kind: i32): i32 {
    if (kind == KIND_WILDCARD) { return KIND_WILDCARD << 3; }
    return hue | (kind << 3);
}

function codeFromStringAt(q: string, i: i32): i32 {
    let c = <i32>q.charCodeAt(i);
    if (c == 42) { return KIND_WILDCARD << 3; }
    if (c >= 65 && c <= 69) { return (c - 65) | (KIND_VEILED << 3); }
    if (c >= 70 && c <= 74) { return (c - 70) | (KIND_CURSED << 3); }
    return c - 48;
}

// Clean deterministic state after loadLevel(0), with no start delay or motion.
function fresh(sim: Sim): void {
    sim.loadLevel(0);
    sim.startDelay = 0.0;
    sim.practice = false;
    sim.state = STATE_PLAYING;
    sim.stateTimer = 0.0;
    sim.candlesMax = 3;
    sim.candlesLeft = 3;
    sim.speed = 0.0;
    sim.speedNow = 0.0;
    sim.slowTimer = 0.0;
    sim.graceTimer = 0.0;
    sim.fireCooldown = 0.0;
    sim.shotActive = false;
    sim.shotT = 0.0;
    sim.shotVX = 0.0;
    sim.shotVZ = 0.0;
    sim.combo = 0;
    sim.maxCombo = 0;
    sim.comboTimer = 0.0;
    sim.score = 0;
    sim.absorbed = 0;
    sim.cleared = 0;
    sim.totalOrbs = 0;
    sim.remainingOrbs = 0;
    sim.popsCount = 0;
    sim.popsSinceShot = 0;
    sim.shotsFired = 0;
    sim.burstCount = 0;
    sim.burstMeter = BURST_START;
    sim.burstArmed = false;
    sim.shotBomb = false;
    sim.lastBanish = false;
    sim.poppedVeiled = 0;
    sim.poppedWild = 0;
    sim.poppedCursed = 0;
    sim.activeColors = 5;
    sim.activeMask = 31;
    sim.chainCount = 0;
    sim.queueCount = 0;
    sim.spawnIndex = 0;
    sim.deferredCount = 0;
    sim.lastResonant = false;
    sim.lastManifest = false;
    sim.lastBreach = false;
    sim.lastPopCount = 0;
    sim.lastGain = 0;
    sim.heldHue = 0;
    sim.nextHue = 0;
    sim.hueCursor = 0;
    sim.wrongTaps = 0;
    sim.candlesMax = 3;
    sim.aimAngle = 0.0;
    sim.aimX = 0.0;
    sim.aimZ = -1.0;
    let i = 0;
    while (i < MAX_CHAIN) {
        sim.seamFlag[i] = 0;
        i += 1;
    }
}

// Replace only the chain (leaves run counters alone so combo tests can chain pops).
function placeChain(sim: Sim, codes: StaticArray<i32>, dists: StaticArray<f32>, n: i32): void {
    sim.chainCount = n;
    let i = 0;
    while (i < n) {
        sim.chainCode[i] = codes[i];
        sim.chainDist[i] = dists[i];
        sim.seamFlag[i] = 0;
        i += 1;
    }
    while (i < MAX_CHAIN) {
        sim.seamFlag[i] = 0;
        i += 1;
    }
    sim.queueCount = 0;
    sim.spawnIndex = 0;
    sim.deferredCount = 0;
    sim.totalOrbs = n;
    sim.remainingOrbs = n;
    sim.shotActive = false;
    sim.shotT = 0.0;
    sim.fireCooldown = 0.0;
}

function aimBall(sim: Sim, index: i32, offset: f32): void {
    let d = sim.chainDist[index];
    let bx = sim.pathPointX(d);
    let bz = sim.pathPointZ(d);
    let tx = sim.pathTangentX(d);
    let tz = sim.pathTangentZ(d);
    sim.aimAt(bx + tx * offset, bz + tz * offset);
}

function fireAtBall(sim: Sim, hue: i32, index: i32, offset: f32): bool {
    sim.heldHue = hue;
    sim.nextHue = hue;
    aimBall(sim, index, offset);
    return sim.fire();
}

function placePairPlusSentinel(sim: Sim, hue: i32, sentinel: i32): void {
    let codes = new StaticArray<i32>(3);
    let dists = new StaticArray<f32>(3);
    let b = baseD(sim);
    codes[0] = orbCode(hue, KIND_NORMAL);
    codes[1] = orbCode(hue, KIND_NORMAL);
    codes[2] = orbCode(sentinel, KIND_NORMAL);
    dists[0] = b;
    dists[1] = b - 0.26;
    dists[2] = b - 0.52;
    placeChain(sim, codes, dists, 3);
}

function popPair(sim: Sim, hue: i32, sentinel: i32): void {
    placePairPlusSentinel(sim, hue, sentinel);
    fireAtBall(sim, hue, 0, 0.0);
    tickShot(sim, 200);
}

// ---- Auto-player helpers (targets clear-line balls that complete a match).

function compatibleBall(sim: Sim, idx: i32, hue: i32): bool {
    if (sim.ballKind(idx) == KIND_WILDCARD) { return true; }
    return sim.ballHue(idx) == hue;
}

function hasPairAt(sim: Sim, idx: i32, hue: i32): bool {
    if (!compatibleBall(sim, idx, hue)) { return false; }
    if (idx > 0 && compatibleBall(sim, idx - 1, hue)) { return true; }
    if (idx + 1 < sim.chainCount && compatibleBall(sim, idx + 1, hue)) { return true; }
    return false;
}

function clearAimAt(sim: Sim, idx: i32): bool {
    let d = sim.chainDist[idx];
    let bx = sim.pathPointX(d);
    let bz = sim.pathPointZ(d);
    let dx = bx - sim.shooterX;
    let dz = bz - sim.shooterZ;
    let dist = <f32>Math.sqrt(<f64>(dx * dx + dz * dz));
    sim.aimAt(bx, bz);
    if (!sim.guideHit) { return false; }
    return sim.guideDist >= dist - HIT_RADIUS - 0.05;
}

function tryAimForHue(sim: Sim, hue: i32, requirePair: bool): bool {
    let i = 0;
    while (i < sim.chainCount) {
        let ok = requirePair ? hasPairAt(sim, i, hue) : compatibleBall(sim, i, hue);
        if (ok) {
            if (clearAimAt(sim, i)) { return true; }
        }
        i += 1;
    }
    return false;
}

function chooseAutoAim(sim: Sim): bool {
    let h = sim.heldHue;
    let n = sim.nextHue;
    if (tryAimForHue(sim, h, true)) { return true; }
    if (tryAimForHue(sim, n, true)) {
        sim.swapOrb();
        return true;
    }
    if (tryAimForHue(sim, h, false)) { return true; }
    if (tryAimForHue(sim, n, false)) {
        sim.swapOrb();
        return true;
    }
    // Last resort: clear shot at the frontmost visible ball.
    let i = 0;
    while (i < sim.chainCount) {
        if (clearAimAt(sim, i)) { return true; }
        i += 1;
    }
    return false;
}

function autoPlayWin(sim: Sim, maxSeconds: f32, maxShots: i32): bool {
    let t: f32 = 0.0;
    let shots = 0;
    while (t < maxSeconds && sim.state == STATE_PLAYING && shots < maxShots) {
        if (!sim.shotActive && sim.fireCooldown <= 0.0 && sim.startDelay <= 0.0 && sim.chainCount > 0) {
            if (chooseAutoAim(sim)) {
                if (sim.fire()) { shots += 1; }
            }
        }
        sim.tick(1.0 / 60.0);
        t += 1.0 / 60.0;
    }
    return sim.state == STATE_WON;
}

export class SimTests extends Tests {
    override run(): void {
        group("path & geometry", () => {
            test("wide portrait camera lifts the front fan above the bottom dock", (expect) => {
                let phoneAspect: f32 = 0.4620853;
                let wideAspect: f32 = 0.75;
                expect.that(nearEps(cameraWide(phoneAspect), 0.0, 0.001)).is(true);
                expect.that(cameraWide(wideAspect) > 0.99).is(true);
                expect.that(nearEps(cameraTaY(phoneAspect), -0.563, 0.002)).is(true);
                expect.that(nearEps(cameraTaY(wideAspect), -1.80, 0.002)).is(true);
                expect.that(cameraFocal(phoneAspect) > 2.0 && cameraFocal(phoneAspect) < 2.12).is(true);
                expect.that(cameraFocal(wideAspect) > 2.70 && cameraFocal(wideAspect) < 2.80).is(true);
                // 16:9 portrait is fully on the lifted framing as well.
                let nineSixteen: f32 = 0.5625;
                expect.that(cameraWide(nineSixteen) > 0.99).is(true);
                expect.that(nearEps(cameraTaY(nineSixteen), -1.80, 0.002)).is(true);
            });

            test("path length and endpoints are deterministic", (expect) => {
                let sim = new Sim();
                let len = sim.pathLength();
                expect.that(len > 18.0 && len < 19.2).is(true);
                expect.that(near(<f64>len, <f64>sim.pathLen)).is(true);
                let sx = sim.pathPointX(0.0);
                let sz = sim.pathPointZ(0.0);
                let ex = sim.pathPointX(len);
                let ez = sim.pathPointZ(len);
                // Outer-left front entry seal, inner-right front veil basin.
                expect.that(nearEps(sx, -1.96961551, 0.004)).is(true);
                expect.that(nearEps(sz, 0.85597876, 0.004)).is(true);
                expect.that(sx < 0.0 && sz > 0.0).is(true);
                expect.that(nearEps(ex, 0.86663082, 0.004)).is(true);
                expect.that(nearEps(ez, 0.65663066, 0.004)).is(true);
                expect.that(ex > 0.0 && ez > 0.0).is(true);
                let sim2 = new Sim();
                expect.that(near(<f64>sim2.pathLength(), <f64>len)).is(true);
                expect.that(near(<f64>sim2.pathPointX(3.0), <f64>sim.pathPointX(3.0))).is(true);
            });

            test("path sampling is smooth with view-warped spacing", (expect) => {
                let sim = new Sim();
                let len = sim.pathLength();
                let samples = 120;
                let step = len / <f32>samples;
                let px = sim.pathPointX(0.0);
                let pz = sim.pathPointZ(0.0);
                let ok = true;
                let i = 1;
                while (i <= samples) {
                    let d = step * <f32>i;
                    if (d > len) { d = len; }
                    let x = sim.pathPointX(d);
                    let z = sim.pathPointZ(d);
                    let seg = <f32>Math.sqrt(<f64>((x - px) * (x - px) + (z - pz) * (z - pz)));
                    // Logical spacing stretches physical distance on depth-facing
                    // tangents so orbs stay evenly separated on screen.
                    if (seg < step * 0.55 || seg > step * 2.60) { ok = false; }
                    px = x;
                    pz = z;
                    i += 1;
                }
                expect.that(ok).is(true);
                // Five front arcs cross x=0 below the orb at z 2.55/2.263/1.976/1.689/1.402.
                let l0 = false;
                let l1 = false;
                let l2 = false;
                let l3 = false;
                let l4 = false;
                let k = 0;
                while (k <= 720) {
                    let d2 = len * <f32>k / 720.0;
                    let x2 = sim.pathPointX(d2);
                    if (x2 < 0.05 && x2 > -0.05) {
                        let z2 = sim.pathPointZ(d2);
                        if (z2 > 2.51 && z2 < 2.59) { l0 = true; }
                        if (z2 > 2.22 && z2 < 2.30) { l1 = true; }
                        if (z2 > 1.93 && z2 < 2.02) { l2 = true; }
                        if (z2 > 1.65 && z2 < 1.73) { l3 = true; }
                        if (z2 > 1.36 && z2 < 1.44) { l4 = true; }
                    }
                    k += 1;
                }
                expect.that(l0).is(true);
                expect.that(l1).is(true);
                expect.that(l2).is(true);
                expect.that(l3).is(true);
                expect.that(l4).is(true);
            });

            test("path stays front-visible on table and away from shooter", (expect) => {
                let sim = new Sim();
                let len = sim.pathLength();
                let minShooter: f32 = 100.0;
                let maxR: f32 = 0.0;
                let minR: f32 = 100.0;
                let minZ: f32 = 100.0;
                let maxZ: f32 = -100.0;
                let i = 0;
                while (i <= 200) {
                    let d = len * <f32>i / 200.0;
                    let x = sim.pathPointX(d);
                    let z = sim.pathPointZ(d);
                    let r = <f32>Math.sqrt(<f64>(x * x + z * z));
                    if (r > maxR) { maxR = r; }
                    if (r < minR) { minR = r; }
                    if (z < minZ) { minZ = z; }
                    if (z > maxZ) { maxZ = z; }
                    expect.that(r < TABLE_RADIUS).is(true);
                    let dx = x - sim.shooterX;
                    let dz = z - sim.shooterZ;
                    let sd = <f32>Math.sqrt(<f64>(dx * dx + dz * dz));
                    if (sd < minShooter) { minShooter = sd; }
                    i += 1;
                }
                expect.that(maxR <= 2.60 && maxR > 2.50).is(true);
                expect.that(minR >= 0.95 && minR <= 1.20).is(true);
                // Entire route stays in the front playfield below the orb (z > 0.45).
                expect.that(minZ >= 0.45 && minZ < 0.60).is(true);
                expect.that(maxZ > 2.50 && maxZ < 2.60).is(true);
                expect.that(minShooter > 0.65).is(true);
                expect.that(sim.shooterX == SHOOTER_X).is(true);
                expect.that(sim.shooterY == SHOOTER_Y).is(true);
                expect.that(near(<f64>sim.shooterZ, <f64>SHOOTER_Z)).is(true);
                expect.that(sim.shooterZ >= 0.65 && sim.shooterZ <= 0.75).is(true);
            });

            test("tangents are unit length and follow finite differences", (expect) => {
                let sim = new Sim();
                let len = sim.pathLength();
                let ok = true;
                let i = 1;
                while (i < 60) {
                    let d = len * <f32>i / 60.0;
                    let tx = sim.pathTangentX(d);
                    let tz = sim.pathTangentZ(d);
                    let tl = <f32>Math.sqrt(<f64>(tx * tx + tz * tz));
                    if (!nearEps(tl, 1.0, 0.02)) { ok = false; }
                    let x0 = sim.pathPointX(d - 0.02);
                    let z0 = sim.pathPointZ(d - 0.02);
                    let x1 = sim.pathPointX(d + 0.02);
                    let z1 = sim.pathPointZ(d + 0.02);
                    let dx = x1 - x0;
                    let dz = z1 - z0;
                    let dl = <f32>Math.sqrt(<f64>(dx * dx + dz * dz));
                    let dot = (dx / dl) * tx + (dz / dl) * tz;
                    if (dot < 0.95) { ok = false; }
                    i += 1;
                }
                expect.that(ok).is(true);
                // Clamping outside the path range.
                expect.that(near(<f64>sim.pathPointX(-5.0), <f64>sim.pathPointX(0.0))).is(true);
                expect.that(near(<f64>sim.pathPointZ(99.0), <f64>sim.pathPointZ(len))).is(true);
            });
        });

        group("shooter & shot", () => {
            test("initial aim points forward into the table", (expect) => {
                let sim = new Sim();
                fresh(sim);
                expect.that(near(<f64>sim.aimX, 0.0)).is(true);
                expect.that(near(<f64>sim.aimZ, -1.0)).is(true);
                expect.that(sim.aimAngle == 0.0).is(true);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.heldHue >= 0 && sim.heldHue < 5).is(true);
            });

            test("aimAt points at target and aimRotate wraps full circle", (expect) => {
                let sim = new Sim();
                fresh(sim);
                sim.aimAt(1.5, 2.50);
                let tl = <f32>Math.sqrt(<f64>(sim.aimX * sim.aimX + sim.aimZ * sim.aimZ));
                expect.that(nearEps(tl, 1.0, 0.001)).is(true);
                // Direction points toward (1.5, 2.50) from the current front socket.
                expect.that(sim.aimX > 0.5 && sim.aimZ > 0.5).is(true);
                sim.aimRotate(100.0);
                expect.that(sim.aimAngle >= -AIM_MAX - 0.0001).is(true);
                expect.that(sim.aimAngle <= AIM_MAX + 0.0001).is(true);
                sim.aimRotate(-100.0);
                expect.that(sim.aimAngle >= -AIM_MAX - 0.0001).is(true);
                expect.that(sim.aimAngle <= AIM_MAX + 0.0001).is(true);
                // Every cardinal direction is reachable around the shooter.
                sim.aimAt(0.0, 1.50);
                expect.that(sim.aimZ > 0.99 && sim.aimX < 0.01).is(true);
                sim.aimAt(0.0, -0.50);
                expect.that(sim.aimZ < -0.99 && sim.aimX < 0.01).is(true);
                sim.aimAt(2.0, sim.shooterZ);
                expect.that(sim.aimX > 0.99 && sim.aimZ < 0.01 && sim.aimZ > -0.01).is(true);
                sim.aimAt(-2.0, sim.shooterZ);
                expect.that(sim.aimX < -0.99 && sim.aimZ < 0.01 && sim.aimZ > -0.01).is(true);
            });

            test("aim guide reports table edge and chain hit point", (expect) => {
                let sim = new Sim();
                fresh(sim);
                // With an empty table, aim around the central orb toward the back rim.
                sim.aimAt(2.0, -2.0);
                expect.that(sim.guideHit).is(false);
                expect.that(sim.guideDist > 1.5).is(true);
                let gx = sim.guideX;
                let gz = sim.guideZ;
                let gr = <f32>Math.sqrt(<f64>(gx * gx + gz * gz));
                expect.that(nearEps(gr, TABLE_RADIUS, 0.03)).is(true);
                // Place a ball on the right-side lap and check the guide stops on it.
                let codes = new StaticArray<i32>(1);
                let dists = new StaticArray<f32>(1);
                codes[0] = orbCode(0, KIND_NORMAL);
                dists[0] = baseD(sim);
                placeChain(sim, codes, dists, 1);
                sim.aimAt(sim.ballX(0), sim.ballZ(0));
                expect.that(sim.guideHit).is(true);
                expect.that(sim.aimGuideDistance() < 4.0).is(true);
                expect.that(sim.aimGuideDistance() > 0.5).is(true);
            });

            test("central spirit orb blocks the aim guide and shatters shots", (expect) => {
                let sim = new Sim();
                fresh(sim);
                sim.aimAt(0.0, -2.0);
                expect.that(sim.guideHit).is(false);
                expect.that(sim.guideDist > 0.05).is(true);
                expect.that(sim.guideDist < 0.8).is(true);
                let codes = new StaticArray<i32>(1);
                let dists = new StaticArray<f32>(1);
                codes[0] = orbCode(2, KIND_NORMAL);
                dists[0] = baseD(sim);
                placeChain(sim, codes, dists, 1);
                sim.heldHue = 1;
                sim.nextHue = 1;
                sim.aimAt(0.0, -2.0);
                expect.that(sim.fire()).is(true);
                tickFor(sim, 0.2);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.missFxT > 0.0).is(true);
                expect.that(sim.ghostPop > 0.0).is(true);
                expect.that(sim.chainCount).is(1);
            });

            test("fire applies cooldown, consumes shot and reloads held from next", (expect) => {
                let sim = new Sim();
                fresh(sim);
                // One ball keeps the level alive during flight.
                let codes = new StaticArray<i32>(1);
                let dists = new StaticArray<f32>(1);
                codes[0] = orbCode(1, KIND_NORMAL);
                dists[0] = 0.0;
                placeChain(sim, codes, dists, 1);
                sim.heldHue = 3;
                sim.nextHue = 1;
                expect.that(sim.fire()).is(true);
                expect.that(sim.shotActive).is(true);
                expect.that(sim.shotHue).is(3);
                expect.that(sim.shotsFired).is(1);
                expect.that(sim.heldHue).is(1);
                expect.that(sim.fireCooldown > 0.0).is(true);
                expect.that(sim.fire()).is(false); // shotActive + cooldown
                // While cooldown remains, firing is rejected even after the shot is gone.
                sim.shotActive = false;
                sim.tick(0.05);
                expect.that(sim.fireCooldown > 0.0).is(true);
                expect.that(sim.fire()).is(false);
                sim.tick(0.05);
                sim.tick(0.05);
                sim.tick(0.05);
                expect.that(sim.fireCooldown == 0.0).is(true);
                expect.that(sim.fire()).is(true);
                expect.that(sim.shotsFired).is(2);
            });

            test("Spirit Burst charges then arms and cancels a bomb shot", (expect) => {
                let sim = new Sim();
                fresh(sim);
                expect.that(sim.armBurst()).is(false);
                sim.burstMeter = 1.0;
                sim.practice = true;
                expect.that(sim.armBurst()).is(false);
                sim.practice = false;
                expect.that(sim.armBurst()).is(true);
                expect.that(sim.burstArmed).is(true);
                expect.that(sim.burstMeter).is(0.0);
                expect.that(sim.armBurst()).is(false);
                sim.cancelBurst();
                expect.that(sim.burstArmed).is(false);
                expect.that(sim.burstMeter).is(1.0);
                expect.that(sim.armBurst()).is(true);
                expect.that(sim.fire()).is(true);
                expect.that(sim.shotBomb).is(true);
                expect.that(sim.burstArmed).is(false);
                expect.that(sim.shotHue).is(4);
            });

            test("banish shot clears a neighborhood without self-charging meter", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(9);
                let dists = new StaticArray<f32>(9);
                let d0 = baseD(sim);
                let i = 0;
                while (i < 9) {
                    codes[i] = orbCode(i % 5, KIND_NORMAL);
                    dists[i] = d0 - <f32>i * SPACING;
                    i += 1;
                }
                placeChain(sim, codes, dists, 9);
                sim.burstMeter = 1.0;
                expect.that(sim.armBurst()).is(true);
                aimBall(sim, 4, 0.0);
                expect.that(sim.fire()).is(true);
                expect.that(sim.shotBomb).is(true);
                let steps = tickShot(sim, 180);
                expect.that(steps > 0).is(true);
                expect.that(sim.lastBanish).is(true);
                expect.that(sim.chainCount < 9).is(true);
                expect.that(sim.chainCount >= 1).is(true);
                expect.that(sim.lastPopCount >= 5).is(true);
                expect.that(sim.popsCount).is(1);
                expect.that(sim.combo).is(1);
                expect.that(sim.sfx).is(9);
                expect.that(sim.score >= BONUS_BANISH).is(true);
                // The ultimate spends its meter and does not refund charge from
                // its own Banish pop; cascades can still earn charge normally.
                expect.that(sim.burstMeter).is(0.0);
                expect.that(sim.slowTimer > 0.0).is(true);
            });

            test("shot advances at configured speed", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(1);
                let dists = new StaticArray<f32>(1);
                codes[0] = orbCode(2, KIND_NORMAL);
                dists[0] = 0.0;
                placeChain(sim, codes, dists, 1);
                sim.heldHue = 1;
                sim.aimAt(2.0, 0.0); // right of the central orb
                expect.that(sim.fire()).is(true);
                let x0 = sim.shotX;
                let z0 = sim.shotZ;
                sim.tick(0.05);
                expect.that(sim.shotActive).is(true);
                let mdx = sim.shotX - x0;
                let mdz = sim.shotZ - z0;
                let moved = <f32>Math.sqrt(<f64>(mdx * mdx + mdz * mdz));
                expect.that(nearEps(moved, SHOT_SPEED * 0.05, 0.01)).is(true);
            });

            test("swept collision catches a fast shot without tunneling", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(1);
                let dists = new StaticArray<f32>(1);
                codes[0] = orbCode(2, KIND_NORMAL);
                dists[0] = baseD(sim);
                placeChain(sim, codes, dists, 1);
                // Stage a double-speed shot 0.25 before the ball: a 0.05s tick carries it
                // 0.4 units to 0.15 past the center (outside HIT_RADIUS), so endpoint-only
                // collision would tunnel while the swept segment must hit.
                fireAtBall(sim, 1, 0, 0.0);
                let bx = sim.ballX(0);
                let bz = sim.ballZ(0);
                let dx = bx - sim.shooterX;
                let dz = bz - sim.shooterZ;
                let dl = <f32>Math.sqrt(<f64>(dx * dx + dz * dz));
                let ux = dx / dl;
                let uz = dz / dl;
                sim.shotX = bx - ux * 0.25;
                sim.shotZ = bz - uz * 0.25;
                sim.shotVX = ux * SHOT_SPEED * 2.0;
                sim.shotVZ = uz * SHOT_SPEED * 2.0;
                sim.tick(0.05);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.chainCount).is(2);
                expect.that(sim.sfx == 5).is(false);
                expect.that(sim.candlesLeft).is(3);
            });

            test("shot miss emits miss event, resets combo and costs no candle", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(1);
                let dists = new StaticArray<f32>(1);
                codes[0] = orbCode(0, KIND_NORMAL);
                dists[0] = 0.0; // far left entrance, away from rightward aim
                placeChain(sim, codes, dists, 1);
                sim.combo = 4;
                sim.comboTimer = 2.0;
                sim.heldHue = 3;
                sim.nextHue = 1;
                // Aim at +75 degrees (right-forward), well clear of the chain.
                sim.aimAt(2.0, 2.15);
                expect.that(sim.fire()).is(true);
                let steps = tickShot(sim, 200);
                expect.that(steps > 0).is(true);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.sfx).is(5);
                expect.that(sim.sfxHue).is(3);
                expect.that(sim.haptic).is(6);
                expect.that(sim.candlesLeft).is(3);
                expect.that(sim.combo).is(0);
                expect.that(sim.comboTimer == 0.0).is(true);
                expect.that(sim.chainCount).is(1);
                expect.that(sim.absorbed).is(0);
            });

            test("shot lifetime timeout counts as a miss", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(1);
                let dists = new StaticArray<f32>(1);
                codes[0] = orbCode(0, KIND_NORMAL);
                dists[0] = 0.0;
                placeChain(sim, codes, dists, 1);
                sim.shotActive = true;
                sim.shotX = 0.0;
                sim.shotZ = 1.0;
                sim.shotVX = 0.0;
                sim.shotVZ = 0.0;
                sim.shotT = SHOT_LIFE - 0.01;
                sim.shotHue = 2;
                sim.combo = 3;
                sim.comboTimer = 2.0;
                sim.tick(0.05);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.sfx).is(5);
                expect.that(sim.haptic).is(6);
                expect.that(sim.combo).is(0);
                expect.that(sim.candlesLeft).is(3);
            });

            test("shot aimed between foreshortened orbs still seats on a visible orb", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(2);
                let dists = new StaticArray<f32>(2);
                codes[0] = orbCode(0, KIND_NORMAL);
                codes[1] = orbCode(2, KIND_NORMAL);
                dists[0] = 0.35;
                dists[1] = 0.35 + SPACING;
                placeChain(sim, codes, dists, 2);
                let mx = (sim.ballX(0) + sim.ballX(1)) * 0.5;
                let mz = (sim.ballZ(0) + sim.ballZ(1)) * 0.5;
                sim.heldHue = 4;
                sim.nextHue = 1;
                sim.aimAt(mx, mz);
                expect.that(sim.fire()).is(true);
                tickFor(sim, 0.5);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.shotsHit).is(1);
                expect.that(sim.chainCount).is(3);
            });

            test("campaign levels vary track silhouette and lane count", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                let len0 = sim.pathLength();
                let sx0 = sim.pathPointX(len0 * 0.37);
                expect.that(trackLaneCount(sim.trackVariant)).is(5);
                sim.loadLevel(2);
                let len2 = sim.pathLength();
                let sx2 = sim.pathPointX(len2 * 0.37);
                expect.that(trackLaneCount(sim.trackVariant)).is(4);
                expect.that(sim.trackVariant).is(2);
                expect.that(nearEps(len0, len2, 0.001)).is(false);
                expect.that(nearEps(sx0, sx2, 0.001)).is(false);
                expect.that(trackInnerR(2) > trackInnerR(0)).is(true);
                sim.loadLevel(7);
                expect.that(trackLaneCount(sim.trackVariant) >= 4).is(true);
                expect.that(sim.pathLength() > 8.0).is(true);
            });
        });

        group("chain & spawning", () => {
            test("initial wave starts at the track entry on level 0", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                let len = sim.pathLength();
                let totalWave = 12;
                expect.that(sim.chainCount).is(totalWave);
                expect.that(sim.spawnIndex).is(totalWave);
                expect.that(sim.totalOrbs).is(totalWave);
                expect.that(sim.remainingOrbs).is(totalWave);
                // The tail sits on the entry seal and the head extends along the
                // outer lane by the active chain's spacing.
                let expectedHead = <f32>(totalWave - 1) * SPACING;
                expect.that(near(<f64>sim.chainDist[0], <f64>expectedHead)).is(true);
                let i = 1;
                while (i < sim.chainCount) {
                    let gap = sim.chainDist[i - 1] - sim.chainDist[i];
                    expect.that(near(<f64>gap, <f64>SPACING)).is(true);
                    i += 1;
                }
                expect.that(near(<f64>sim.chainDist[sim.chainCount - 1], 0.0)).is(true);
                expect.that(nearEps(sim.ballX(sim.chainCount - 1), sim.pathPointX(0.0), 0.002)).is(true);
                expect.that(nearEps(sim.ballZ(sim.chainCount - 1), sim.pathPointZ(0.0), 0.002)).is(true);
                expect.that(len > expectedHead).is(true);
            });

            test("First Light introduces only plain matching orbs", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                let allNormal = true;
                let i = 0;
                while (i < sim.queueCount) {
                    if (((sim.queue[i] >> 3) & 7) != KIND_NORMAL) { allNormal = false; }
                    i += 1;
                }
                expect.that(allNormal).is(true);
                expect.that(sim.queueCount).is(12);
                expect.that(sim.heldHue != sim.nextHue).is(true);
            });

            test("new stream pearls spawn at the track entry", (expect) => {
                let sim = new Sim();
                fresh(sim);
                sim.queueCount = 1;
                sim.queue[0] = orbCode(1, KIND_NORMAL);
                sim.spawnIndex = 0;
                sim.totalOrbs = 1;
                sim.remainingOrbs = 1;
                sim.tick(1.0 / 60.0);
                expect.that(sim.chainCount).is(1);
                expect.that(near(<f64>sim.chainDist[0], 0.0)).is(true);
                expect.that(nearEps(sim.ballX(0), sim.pathPointX(0.0), 0.002)).is(true);
                expect.that(nearEps(sim.ballZ(0), sim.pathPointZ(0.0), 0.002)).is(true);
            });

            test("long levels cap active chain at MAX_CHAIN and queue the rest", (expect) => {
                let sim = new Sim();
                sim.loadLevel(LEVEL_COUNT - 1);
                let na = <i32>LEVEL_QUEUES_A[LEVEL_COUNT - 1].length;
                let nb = <i32>LEVEL_QUEUES_B[LEVEL_COUNT - 1].length;
                expect.that(na + nb > MAX_CHAIN).is(true);
                expect.that(sim.totalOrbs).is(na + nb);
                expect.that(sim.chainCount).is(MAX_CHAIN);
                expect.that(sim.spawnIndex).is(MAX_CHAIN);
                expect.that(sim.queueCount).is(na + nb);
                let expectedHead = <f32>(MAX_CHAIN - 1) * SPACING;
                expect.that(near(<f64>sim.chainDist[0], <f64>expectedHead)).is(true);
                expect.that(near(<f64>sim.chainDist[MAX_CHAIN - 1], 0.0)).is(true);
            });

            test("head advances with speed and followers keep spacing without overlap", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(4);
                let dists = new StaticArray<f32>(4);
                let b = baseD(sim);
                let i = 0;
                while (i < 4) {
                    codes[i] = orbCode(i, KIND_NORMAL);
                    dists[i] = b - <f32>i * SPACING;
                    i += 1;
                }
                placeChain(sim, codes, dists, 4);
                sim.speed = 0.24;
                let d0 = sim.chainDist[0];
                sim.tick(0.05);
                expect.that(near(<f64>sim.chainDist[0] - d0, <f64>(0.24 * 0.05))).is(true);
                i = 1;
                while (i < 4) {
                    let gap = sim.chainDist[i - 1] - sim.chainDist[i];
                    expect.that(gap >= SPACING - 0.001).is(true);
                    expect.that(near(<f64>gap, <f64>SPACING)).is(true);
                    i += 1;
                }
            });

            test("gaps close with faster catch-up and never overlap", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(4);
                let dists = new StaticArray<f32>(4);
                let b = baseD(sim);
                codes[0] = 0;
                codes[1] = 1;
                codes[2] = 2;
                codes[3] = 3;
                dists[0] = b + 0.5;
                dists[1] = b;
                dists[2] = b - SPACING;
                dists[3] = b - 2.0 * SPACING;
                placeChain(sim, codes, dists, 4);
                sim.speed = 0.2;
                let gapBefore = sim.chainDist[0] - sim.chainDist[1];
                sim.tick(0.05);
                let gapAfter = sim.chainDist[0] - sim.chainDist[1];
                let closed = gapBefore - gapAfter;
                // Catch-up closes faster than the head speed step (0.2*0.05).
                expect.that(closed > 0.2 * 0.05 * 1.5).is(true);
                let guard = 0;
                while (guard < 400) {
                    sim.tick(1.0 / 60.0);
                    let i = 1;
                    while (i < 4) {
                        let gap = sim.chainDist[i - 1] - sim.chainDist[i];
                        expect.that(gap >= SPACING - 0.002).is(true);
                        i += 1;
                    }
                    guard += 1;
                }
                expect.that(near(<f64>(sim.chainDist[0] - sim.chainDist[3]), <f64>(3.0 * SPACING))).is(true);
            });

            test("queued orbs spawn at entrance only when tail clears spacing", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(2);
                let dists = new StaticArray<f32>(2);
                codes[0] = 0;
                codes[1] = 1;
                dists[0] = baseD(sim);
                dists[1] = baseD(sim) - SPACING;
                placeChain(sim, codes, dists, 2);
                // Refill queue with two waiting orbs and force a roomy chain.
                sim.chainCount = 2;
                sim.chainDist[0] = baseD(sim);
                sim.chainDist[1] = 0.01; // tail has not cleared SPACING yet
                sim.queueCount = 4;
                sim.spawnIndex = 2;
                sim.queue[2] = orbCode(3, KIND_NORMAL);
                sim.queue[3] = orbCode(4, KIND_NORMAL);
                sim.totalOrbs = 4;
                sim.remainingOrbs = 4;
                sim.speed = 0.2;
                sim.tick(0.01);
                expect.that(sim.chainCount).is(2);
                expect.that(sim.spawnIndex).is(2);
                // Let the tail advance past SPACING; next spawn appears at d=0.
                let guard = 0;
                while (guard < 200 && sim.spawnIndex < 3) {
                    sim.tick(1.0 / 60.0);
                    guard += 1;
                }
                expect.that(sim.spawnIndex).is(3);
                expect.that(sim.chainCount).is(3);
                expect.that(sim.chainCode[2]).is(orbCode(3, KIND_NORMAL));
                expect.that(sim.chainDist[2] >= 0.0).is(true);
                expect.that(sim.chainDist[2] <= SPACING).is(true);
            });

            test("insertion into a full 26-ball chain ejects the tail to deferred", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(MAX_CHAIN);
                let dists = new StaticArray<f32>(MAX_CHAIN);
                let b = baseD(sim) + 0.5;
                let i = 0;
                while (i < MAX_CHAIN) {
                    codes[i] = orbCode(i % 4, KIND_NORMAL);
                    dists[i] = b - <f32>i * SPACING;
                    i += 1;
                }
                codes[0] = orbCode(0, KIND_NORMAL);
                codes[1] = orbCode(1, KIND_NORMAL);
                codes[2] = orbCode(2, KIND_NORMAL);
                placeChain(sim, codes, dists, MAX_CHAIN);
                // Shoot hue 3 at the front ball; no adjacent 3-pair so no pop.
                fireAtBall(sim, 3, 0, 0.0);
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(MAX_CHAIN);
                expect.that(sim.deferredCount).is(1);
                expect.that(sim.deferredCode[0]).is(codes[MAX_CHAIN - 1]);
                let j = 1;
                while (j < sim.chainCount) {
                    let gap = sim.chainDist[j - 1] - sim.chainDist[j];
                    expect.that(gap >= SPACING - 0.002).is(true);
                    j += 1;
                }
            });

            test("shot inserts on the front side of a single hit ball", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(1);
                let dists = new StaticArray<f32>(1);
                codes[0] = orbCode(2, KIND_NORMAL);
                dists[0] = baseD(sim);
                placeChain(sim, codes, dists, 1);
                fireAtBall(sim, 1, 0, 0.10); // offset along +tangent -> front side
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(2);
                expect.that(sim.chainCode[0]).is(orbCode(1, KIND_NORMAL));
                expect.that(sim.chainCode[1]).is(orbCode(2, KIND_NORMAL));
                expect.that(near(<f64>(sim.chainDist[0] - sim.chainDist[1]), <f64>SPACING)).is(true);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.sfx == 5).is(false);
            });

            test("shot inserts on the back side of a single hit ball", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(1);
                let dists = new StaticArray<f32>(1);
                codes[0] = orbCode(2, KIND_NORMAL);
                dists[0] = baseD(sim);
                placeChain(sim, codes, dists, 1);
                fireAtBall(sim, 1, 0, -0.10); // offset along -tangent -> back side
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(2);
                expect.that(sim.chainCode[0]).is(orbCode(2, KIND_NORMAL));
                expect.that(sim.chainCode[1]).is(orbCode(1, KIND_NORMAL));
                expect.that(near(<f64>(sim.chainDist[0] - sim.chainDist[1]), <f64>SPACING)).is(true);
                expect.that(sim.shotActive).is(false);
            });

            test("contiguous chain insertion pushes neighbors and honors spacing", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(3);
                let dists = new StaticArray<f32>(3);
                let b = baseD(sim);
                codes[0] = orbCode(2, KIND_NORMAL);
                codes[1] = orbCode(3, KIND_NORMAL);
                codes[2] = orbCode(4, KIND_NORMAL);
                dists[0] = b;
                dists[1] = b - SPACING;
                dists[2] = b - 2.0 * SPACING;
                placeChain(sim, codes, dists, 3);
                fireAtBall(sim, 1, 0, -0.05); // insert behind front ball -> pushes front
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(4);
                let i = 1;
                while (i < sim.chainCount) {
                    let gap = sim.chainDist[i - 1] - sim.chainDist[i];
                    expect.that(gap >= SPACING - 0.002).is(true);
                    i += 1;
                }
                // Insertion alone must not breach even if the front is at the gate.
                let codes2 = new StaticArray<i32>(2);
                let dists2 = new StaticArray<f32>(2);
                let lim = sim.pathLength() - 0.03;
                codes2[0] = orbCode(0, KIND_NORMAL);
                codes2[1] = orbCode(1, KIND_NORMAL);
                dists2[0] = lim;
                dists2[1] = lim - SPACING;
                placeChain(sim, codes2, dists2, 2);
                sim.candlesLeft = 3;
                fireAtBall(sim, 2, 0, -0.05);
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(3);
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.candlesLeft).is(3);
                expect.that(sim.chainDist[0] <= sim.pathLength() - 0.019).is(true);
            });
        });

        group("matching & scoring", () => {
            test("three-match pops, scores and clears the group", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(3);
                let dists = new StaticArray<f32>(3);
                let b = baseD(sim);
                codes[0] = orbCode(1, KIND_NORMAL);
                codes[1] = orbCode(1, KIND_NORMAL);
                codes[2] = orbCode(2, KIND_NORMAL);
                dists[0] = b;
                dists[1] = b - 0.26;
                dists[2] = b - 0.52;
                placeChain(sim, codes, dists, 3);
                expect.that(fireAtBall(sim, 1, 0, 0.0)).is(true);
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(1);
                expect.that(sim.chainCode[0]).is(orbCode(2, KIND_NORMAL));
                expect.that(sim.combo).is(1);
                expect.that(sim.maxCombo).is(1);
                expect.that(sim.comboTimer > 3.5).is(true);
                expect.that(sim.score).is(POP_BASE * 3);
                expect.that(sim.lastGain).is(POP_BASE * 3);
                expect.that(sim.lastPopCount).is(3);
                expect.that(sim.lastResonant).is(false);
                expect.that(sim.lastManifest).is(false);
                expect.that(sim.absorbed).is(3);
                expect.that(sim.cleared).is(3);
                expect.that(sim.popsCount).is(1);
                expect.that(sim.popsSinceShot).is(1);
                expect.that(sim.sfx).is(1);
                expect.that(sim.sfxHue).is(1);
                expect.that(sim.haptic).is(1);
                expect.that(sim.lastPopX > -2.5 && sim.lastPopX < 2.5).is(true);
                expect.that(sim.lastPopZ > -2.5 && sim.lastPopZ < 2.5).is(true);
                expect.that(sim.remainingOrbs).is(0);
            });

            test("consecutive pops ramp combo multiplier and timer resets combo", (expect) => {
                let sim = new Sim();
                fresh(sim);
                popPair(sim, 1, 2);
                expect.that(sim.combo).is(1);
                expect.that(sim.score).is(30);
                popPair(sim, 1, 2);
                expect.that(sim.combo).is(2);
                expect.that(sim.maxCombo).is(2);
                expect.that(near(<f64>sim.comboMult(), 1.1)).is(true);
                expect.that(sim.score).is(30 + 33);
                expect.that(sim.popsCount).is(2);
                // Let the 4s combo window lapse with the chain stationary.
                let before = sim.score;
                tickFor(sim, COMBO_TIME + 0.2);
                expect.that(sim.combo).is(0);
                expect.that(sim.comboTimer == 0.0).is(true);
                expect.that(sim.maxCombo).is(2);
                expect.that(sim.score).is(before);
            });

            test("comboMult clamps at five", (expect) => {
                let sim = new Sim();
                fresh(sim);
                sim.combo = 0;
                expect.that(sim.comboMult() == 1.0).is(true);
                sim.combo = 1;
                expect.that(sim.comboMult() == 1.0).is(true);
                sim.combo = 11;
                expect.that(near(<f64>sim.comboMult(), 2.0)).is(true);
                sim.combo = 41;
                expect.that(near(<f64>sim.comboMult(), 5.0)).is(true);
                sim.combo = 999;
                expect.that(near(<f64>sim.comboMult(), 5.0)).is(true);
            });

            test("four-match grants bonus and larger haptic", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(4);
                let dists = new StaticArray<f32>(4);
                let b = baseD(sim);
                codes[0] = orbCode(2, KIND_NORMAL);
                codes[1] = orbCode(2, KIND_NORMAL);
                codes[2] = orbCode(2, KIND_NORMAL);
                codes[3] = orbCode(0, KIND_NORMAL);
                let i = 0;
                while (i < 4) {
                    dists[i] = b - <f32>i * 0.26;
                    i += 1;
                }
                placeChain(sim, codes, dists, 4);
                fireAtBall(sim, 2, 0, 0.0);
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(1);
                expect.that(sim.chainCode[0]).is(orbCode(0, KIND_NORMAL));
                expect.that(sim.lastPopCount).is(4);
                expect.that(sim.lastGain).is(4 * POP_BASE + BONUS_MATCH4);
                expect.that(sim.score).is(4 * POP_BASE + BONUS_MATCH4);
                expect.that(sim.lastManifest).is(false);
                expect.that(sim.sfx).is(1);
                expect.that(sim.haptic).is(2);
            });

            test("five-match manifests with bonus and event", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(5);
                let dists = new StaticArray<f32>(5);
                let b = baseD(sim);
                let i = 0;
                while (i < 4) {
                    codes[i] = orbCode(3, KIND_NORMAL);
                    dists[i] = b - <f32>i * 0.26;
                    i += 1;
                }
                codes[4] = orbCode(0, KIND_NORMAL);
                dists[4] = b - <f32>(4.0 * 0.26);
                placeChain(sim, codes, dists, 5);
                fireAtBall(sim, 3, 0, 0.0);
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(1);
                expect.that(sim.lastPopCount).is(5);
                expect.that(sim.lastManifest).is(true);
                expect.that(sim.lastResonant).is(false);
                expect.that(sim.lastGain).is(5 * POP_BASE + BONUS_MANIFEST);
                expect.that(sim.score).is(5 * POP_BASE + BONUS_MANIFEST);
                expect.that(sim.sfx).is(4);
                expect.that(sim.haptic).is(3);
            });

            test("wildcard matches any hue, pops and emits wildcard sfx", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(3);
                let dists = new StaticArray<f32>(3);
                let b = baseD(sim);
                codes[0] = orbCode(1, KIND_NORMAL);
                codes[1] = orbCode(0, KIND_WILDCARD);
                codes[2] = orbCode(0, KIND_NORMAL);
                dists[0] = b;
                dists[1] = b - 0.26;
                dists[2] = b - 0.52;
                placeChain(sim, codes, dists, 3);
                fireAtBall(sim, 1, 0, 0.0);
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(1);
                expect.that(sim.chainCode[0]).is(orbCode(0, KIND_NORMAL));
                expect.that(sim.lastPopCount).is(3);
                expect.that(sim.poppedWild).is(1);
                expect.that(sim.sfx).is(2);
                expect.that(sim.lastGain).is(3 * POP_BASE);
            });

            test("veiled and cursed orbs add special bonuses and counters", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(3);
                let dists = new StaticArray<f32>(3);
                let b = baseD(sim);
                codes[0] = orbCode(1, KIND_VEILED);
                codes[1] = orbCode(1, KIND_CURSED);
                codes[2] = orbCode(0, KIND_NORMAL);
                dists[0] = b;
                dists[1] = b - 0.26;
                dists[2] = b - 0.52;
                placeChain(sim, codes, dists, 3);
                fireAtBall(sim, 1, 0, 0.0);
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(1);
                expect.that(sim.poppedVeiled).is(1);
                expect.that(sim.poppedCursed).is(1);
                expect.that(sim.poppedWild).is(0);
                expect.that(sim.lastPopCount).is(3);
                expect.that(sim.lastGain).is(3 * POP_BASE + BONUS_VEILED + BONUS_CURSED);
                expect.that(sim.score).is(3 * POP_BASE + BONUS_VEILED + BONUS_CURSED);
                expect.that(sim.sfx).is(3);
                expect.that(sim.sfxHue).is(1);
            });

            test("cascade closes the gap, pops resonant seam and adds bonus", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(6);
                let dists = new StaticArray<f32>(6);
                let b = baseD(sim);
                codes[0] = orbCode(3, KIND_NORMAL);
                codes[1] = orbCode(3, KIND_NORMAL);
                codes[2] = orbCode(1, KIND_NORMAL);
                codes[3] = orbCode(1, KIND_NORMAL);
                codes[4] = orbCode(3, KIND_NORMAL);
                codes[5] = orbCode(2, KIND_NORMAL);
                let i = 0;
                while (i < 6) {
                    dists[i] = b - <f32>i * 0.26;
                    i += 1;
                }
                placeChain(sim, codes, dists, 6);
                fireAtBall(sim, 1, 2, 0.0);
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(4);
                expect.that(sim.combo).is(1);
                expect.that(sim.lastResonant).is(false);
                expect.that(sim.seamFlag[2]).is(1);
                expect.that(sim.score).is(30);
                // Now let the gap collapse at speed; seam pops the 3-hue run.
                sim.speed = 0.2;
                let guard = 0;
                while (guard < 300 && sim.chainCount > 1) {
                    sim.tick(1.0 / 60.0);
                    guard += 1;
                }
                expect.that(sim.chainCount).is(1);
                expect.that(sim.chainCode[0]).is(orbCode(2, KIND_NORMAL));
                expect.that(sim.combo).is(2);
                expect.that(sim.maxCombo).is(2);
                expect.that(sim.lastPopCount).is(3);
                expect.that(sim.lastResonant).is(true);
                expect.that(sim.lastGain).is(33 + BONUS_CASCADE);
                expect.that(sim.score).is(30 + 33 + BONUS_CASCADE);
                expect.that(sim.absorbed).is(6);
                expect.that(sim.popsCount).is(2);
                expect.that(sim.sfx).is(1);
                expect.that(sim.haptic).is(3);
            });

            test("ten-pop combo milestone triggers burst slow-mo and bonus", (expect) => {
                let sim = new Sim();
                fresh(sim);
                sim.combo = 9;
                sim.comboTimer = 4.0;
                placePairPlusSentinel(sim, 1, 2);
                fireAtBall(sim, 1, 0, 0.0);
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(1);
                expect.that(sim.combo).is(10);
                expect.that(sim.maxCombo).is(10);
                expect.that(sim.burstCount).is(1);
                expect.that(sim.slowTimer > 1.2).is(true);
                expect.that(sim.sfx).is(10);
                expect.that(sim.haptic).is(12);
                // combo 10 -> multiplier 1.9; base 3*10*1.9 = 57, plus burst 150.
                let baseGain = <i32>Math.round(<f64>(30.0 * 1.9));
                expect.that(sim.score).is(baseGain + BONUS_BURST);
                expect.that(sim.lastGain).is(baseGain + BONUS_BURST);
            });
        });

        group("breach, win & practice", () => {
            test("breach costs a candle, drains leading orbs, rewinds rest and grants grace", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(6);
                let dists = new StaticArray<f32>(6);
                let len = sim.pathLength();
                let k0 = 0;
                while (k0 < 6) {
                    codes[k0] = k0 % 3;
                    dists[k0] = len - 0.001 - <f32>k0 * SPACING;
                    k0 += 1;
                }
                placeChain(sim, codes, dists, 6);
                sim.speed = 0.2;
                sim.combo = 5;
                sim.comboTimer = 3.0;
                sim.tick(0.05);
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.candlesLeft).is(2);
                expect.that(sim.sfx).is(6);
                expect.that(sim.haptic).is(7);
                expect.that(sim.combo).is(0);
                expect.that(sim.comboTimer == 0.0).is(true);
                expect.that(sim.lastBreach).is(true);
                expect.that(sim.drainFxT > 0.0).is(true);
                expect.that(sim.drainCount).is(4);
                expect.that(sim.drainHue[0]).is(0);
                expect.that(sim.graceTimer > 0.0).is(true);
                expect.that(sim.chainCount).is(2);
                expect.that(sim.chainDist[0] < len - BREACH_REWIND + 0.2).is(true);
                let i = 0;
                while (i < 2) {
                    expect.that(sim.chainDist[i] >= 0.0).is(true);
                    i += 1;
                }
                let j = 1;
                while (j < 2) {
                    expect.that(sim.chainDist[j - 1] - sim.chainDist[j] >= SPACING - 0.002).is(true);
                    j += 1;
                }
                // Grace slows the chain briefly and the breach flag clears next tick.
                sim.tick(0.05);
                expect.that(sim.lastBreach).is(false);
                expect.that(sim.speedNow < sim.speed).is(true);
            });

            test("breached pearls physically fall through the 3D well and render", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(6);
                let dists = new StaticArray<f32>(6);
                let len = sim.pathLength();
                let k0 = 0;
                while (k0 < 6) {
                    codes[k0] = k0 % 3;
                    dists[k0] = len - 0.001 - <f32>k0 * SPACING;
                    k0 += 1;
                }
                placeChain(sim, codes, dists, 6);
                sim.speed = 0.2;
                sim.tick(0.05);
                expect.that(sim.fallCount > 0).is(true);
                let y0 = sim.fallY[0];
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let count = sim.writeOrbs(pos, meta);
                expect.that(count > sim.chainCount).is(true);
                sim.tick(0.12);
                expect.that(sim.fallY[0] < y0).is(true);
                tickFor(sim, 1.2);
                expect.that(sim.fallCount).is(0);
            });

            test("non-practice breach drain never empties the chain into a win", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(2);
                let dists = new StaticArray<f32>(2);
                let len = sim.pathLength();
                codes[0] = 0;
                codes[1] = 1;
                dists[0] = len - 0.01;
                dists[1] = len - 0.01 - SPACING;
                placeChain(sim, codes, dists, 2);
                sim.totalOrbs = 2;
                sim.remainingOrbs = 2;
                sim.speed = 0.2;
                sim.tick(0.05);
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.state == STATE_WON).is(false);
                expect.that(sim.chainCount).is(1);
                expect.that(sim.candlesLeft).is(2);
            });

            test("third breach enters STATE_LOST", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(2);
                let dists = new StaticArray<f32>(2);
                let len = sim.pathLength();
                codes[0] = 0;
                codes[1] = 1;
                dists[0] = len - 0.01;
                dists[1] = len - 0.01 - SPACING;
                placeChain(sim, codes, dists, 2);
                sim.candlesLeft = 1;
                sim.speed = 0.2;
                sim.tick(0.05);
                expect.that(sim.candlesLeft).is(0);
                expect.that(sim.state).is(STATE_LOST);
                expect.that(sim.sfx).is(8);
                expect.that(sim.haptic).is(9);
                expect.that(sim.playing()).is(false);
                expect.that(sim.phase()).is(STATE_LOST);
                let front = sim.chainDist[0];
                sim.tick(0.05);
                expect.that(sim.stateTimer > 0.0).is(true);
                expect.that(sim.chainDist[0]).is(front);
                expect.that(sim.speedNow == 0.0).is(true);
            });

            test("win triggers when queue, chain and shot are all clear", (expect) => {
                let sim = new Sim();
                fresh(sim);
                // Two 1-hue balls; firing 1 at the pair clears all three.
                let codes = new StaticArray<i32>(2);
                let dists = new StaticArray<f32>(2);
                let b = baseD(sim);
                codes[0] = orbCode(1, KIND_NORMAL);
                codes[1] = orbCode(1, KIND_NORMAL);
                dists[0] = b;
                dists[1] = b - 0.26;
                placeChain(sim, codes, dists, 2);
                sim.totalOrbs = 2;
                sim.remainingOrbs = 2;
                sim.candlesLeft = 3;
                expect.that(sim.state).is(STATE_PLAYING);
                fireAtBall(sim, 1, 0, 0.0);
                let steps = tickShot(sim, 200);
                expect.that(steps > 0).is(true);
                // Two existing + inserted = 3; after hit chain is empty and the same tick wins.
                expect.that(sim.chainCount).is(0);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.state).is(STATE_WON);
                expect.that(sim.sfx).is(7);
                expect.that(sim.haptic).is(8);
                expect.that(sim.playing()).is(false);
                expect.that(sim.progress() == 1.0).is(true);
                sim.tick(0.05);
                expect.that(sim.stateTimer > 0.0).is(true);
                expect.that(sim.speedNow == 0.0).is(true);
            });

            test("win waits for an active shot to resolve", (expect) => {
                let sim = new Sim();
                fresh(sim);
                sim.chainCount = 0;
                sim.queueCount = 0;
                sim.spawnIndex = 0;
                sim.deferredCount = 0;
                sim.shotActive = true;
                sim.shotX = 0.0;
                sim.shotZ = 1.0;
                sim.shotVX = 0.0;
                sim.shotVZ = 0.0;
                sim.shotT = 0.0;
                sim.shotHue = 1;
                sim.speed = 0.2;
                sim.tick(0.05);
                expect.that(sim.state).is(STATE_PLAYING);
                // Shot expires out of bounds/lifetime, then win wins the same tick.
                sim.shotT = SHOT_LIFE - 0.01;
                sim.tick(0.05);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.state).is(STATE_WON);
            });

            test("starsEarned follows actual breaches across difficulty profiles", (expect) => {
                let sim = new Sim();
                fresh(sim);
                sim.state = STATE_PLAYING;
                sim.livesLost = 0;
                expect.that(sim.starsEarned()).is(0);
                sim.state = STATE_WON;
                sim.livesLost = 0;
                expect.that(sim.starsEarned()).is(3);
                sim.livesLost = 1;
                expect.that(sim.starsEarned()).is(2);
                sim.livesLost = 2;
                expect.that(sim.starsEarned()).is(1);
                // Hard/Nightmare flawless clears still earn three stars.
                let hard = new Sim();
                hard.setDifficulty(DIFF_HARD);
                hard.loadLevel(0);
                hard.state = STATE_WON;
                expect.that(hard.starsEarned()).is(3);
                let night = new Sim();
                night.setDifficulty(DIFF_NIGHTMARE);
                night.loadLevel(0);
                night.state = STATE_WON;
                expect.that(night.starsEarned()).is(3);
            });

            test("practice breach never loses and still emits breach event", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(2);
                let dists = new StaticArray<f32>(2);
                let len = sim.pathLength();
                codes[0] = 0;
                codes[1] = 1;
                dists[0] = len - 0.01;
                dists[1] = len - 0.01 - SPACING;
                placeChain(sim, codes, dists, 2);
                sim.practice = true;
                sim.candlesLeft = 1;
                sim.speed = 0.2;
                for (let k = 0; k < 3; k++) {
                    sim.chainDist[0] = len - 0.001;
                    sim.chainDist[1] = len - 0.001 - SPACING;
                    sim.tick(0.05);
                    expect.that(sim.state).is(STATE_PLAYING);
                    expect.that(sim.candlesLeft >= 1).is(true);
                    expect.that(sim.sfx).is(6);
                    expect.that(sim.lastBreach).is(true);
                    expect.that(sim.drainFxT > 0.0).is(true);
                    expect.that(sim.drainCount).is(2);
                    expect.that(sim.chainDist[0] < len - 1.5).is(true);
                }
            });

            test("practice refills a gentle wave instead of winning", (expect) => {
                let sim = new Sim();
                fresh(sim);
                sim.practice = true;
                // Empty queue and chain with no active shot: practice should loop, not win.
                sim.chainCount = 0;
                sim.queueCount = 0;
                sim.spawnIndex = 0;
                sim.deferredCount = 0;
                sim.shotActive = false;
                sim.tick(0.016);
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.chainCount).is(6);
                expect.that(sim.chainCount <= MAX_CHAIN).is(true);
                let i = 0;
                while (i < sim.chainCount) {
                    expect.that(sim.ballKind(i)).is(KIND_NORMAL);
                    expect.that(sim.ballHue(i) >= 0 && sim.ballHue(i) < 3).is(true);
                    i += 1;
                }
                // Turning practice off lets a cleared board win normally.
                sim.practice = false;
                sim.chainCount = 0;
                sim.queueCount = 0;
                sim.spawnIndex = 0;
                sim.deferredCount = 0;
                sim.shotActive = false;
                sim.tick(0.016);
                expect.that(sim.state).is(STATE_WON);
            });

            test("startDelay pauses chain and shot cooldown then counts down", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                expect.that(near(<f64>sim.startDelay, <f64>START_DELAY)).is(true);
                let front = sim.chainDist[0];
                expect.that(sim.fire()).is(false);
                sim.tick(0.05);
                expect.that(near(<f64>sim.chainDist[0], <f64>front)).is(true);
                expect.that(sim.speedNow == 0.0).is(true);
                expect.that(sim.startDelay < START_DELAY).is(true);
                tickFor(sim, START_DELAY + 0.1);
                expect.that(sim.startDelay == 0.0).is(true);
                expect.that(sim.chainDist[0] > front).is(true);
            });
        });

        group("modes", () => {
            test("all 300 campaign levels load with expected totals and chains", (expect) => {
                let sim = new Sim();
                let ok = true;
                let idx = 0;
                while (idx < LEVEL_COUNT) {
                    sim.loadLevel(idx);
                    let na = <i32>LEVEL_QUEUES_A[idx].length;
                    let nb = <i32>LEVEL_QUEUES_B[idx].length;
                    let total = na + nb;
                    let expectedChain = total < MAX_CHAIN ? total : MAX_CHAIN;
                    if (sim.mode != MODE_CAMPAIGN) { ok = false; }
                    if (sim.levelIndex != idx) { ok = false; }
                    if (sim.levelName() != LEVEL_NAMES[idx]) { ok = false; }
                    if (sim.totalOrbs != total) { ok = false; }
                    if (sim.remainingOrbs != total) { ok = false; }
                    if (sim.chainCount != expectedChain) { ok = false; }
                    if (sim.spawnIndex != expectedChain) { ok = false; }
                    if (sim.activeColors != LEVEL_COLORS[idx]) { ok = false; }
                    if (sim.activeMask != (1 << LEVEL_COLORS[idx]) - 1) { ok = false; }
                    if (sim.candlesMax != LEVEL_CANDLES[idx]) { ok = false; }
                    if (sim.candlesLeft != LEVEL_CANDLES[idx]) { ok = false; }
                    if (sim.state != STATE_PLAYING) { ok = false; }
                    if (!near(<f64>sim.speed, <f64>(speedFromRad(LEVEL_SPEEDS[idx]) * DIFF_SPEED[DIFF_NORMAL]))) { ok = false; }
                    if (!(sim.pathLen > 8.0 && sim.pathLen <= 23.0)) { ok = false; }
                    if (sim.trackVariant != idx % 12) { ok = false; }
                    if (sim.heldHue < 0 || sim.heldHue >= LEVEL_COLORS[idx]) { ok = false; }
                    if (sim.nextHue < 0 || sim.nextHue >= LEVEL_COLORS[idx]) { ok = false; }
                    let head = <f32>(expectedChain - 1) * SPACING;
                    if (expectedChain > 0) {
                        if (!near(<f64>sim.chainDist[0], <f64>head)) { ok = false; }
                        let i = 1;
                        while (i < expectedChain) {
                            let gap = sim.chainDist[i - 1] - sim.chainDist[i];
                            if (!near(<f64>gap, <f64>SPACING)) { ok = false; }
                            i += 1;
                        }
                        if (!near(<f64>sim.chainDist[expectedChain - 1], 0.0)) { ok = false; }
                    }
                    idx += 1;
                }
                expect.that(ok).is(true);
            });

            test("campaign interleaves A and B queues alternately", (expect) => {
                let sim = new Sim();
                // Level 25 (index 24) has both lanes populated.
                sim.loadLevel(24);
                let qa = LEVEL_QUEUES_A[24];
                let qb = LEVEL_QUEUES_B[24];
                let na = <i32>qa.length;
                let nb = <i32>qb.length;
                expect.that(na > 0 && nb > 0).is(true);
                let total = na + nb;
                expect.that(sim.queueCount).is(total);
                let n = total < MAX_CHAIN ? total : MAX_CHAIN;
                let ia = 0;
                let ib = 0;
                let p = 0;
                while (p < n) {
                    let expectA = codeFromStringAt(qa, ia);
                    let expectB = codeFromStringAt(qb, ib);
                    expect.that(sim.queue[p]).is(expectA);
                    expect.that(sim.chainCode[p]).is(expectA);
                    p += 1;
                    ia += 1;
                    if (p < n) {
                        expect.that(sim.queue[p]).is(expectB);
                        expect.that(sim.chainCode[p]).is(expectB);
                        p += 1;
                        ib += 1;
                    }
                }
                // Last queue entry matches the tail of the interleave.
                let lastA = codeFromStringAt(qa, na - 1);
                let lastB = codeFromStringAt(qb, nb - 1);
                expect.that(sim.queue[total - 2]).is(lastA);
                expect.that(sim.queue[total - 1]).is(lastB);
                expect.that(sim.queueCount).is(na + nb);
            });

            test("daily is deterministic, 24 orbs, 4 colors, moderate speed", (expect) => {
                let sim1 = new Sim();
                sim1.startDaily(12345);
                let sim2 = new Sim();
                sim2.startDaily(12345);
                expect.that(sim1.mode).is(MODE_DAILY);
                expect.that(sim1.weekMod).is(0);
                expect.that(sim1.seed).is(12345);
                expect.that(sim1.levelName()).is("Daily Séance");
                expect.that(sim1.totalOrbs).is(24);
                expect.that(sim1.remainingOrbs).is(24);
                expect.that(sim1.queueCount).is(24);
                expect.that(sim1.activeColors).is(4);
                expect.that(sim1.activeMask).is(15);
                expect.that(sim1.candlesMax).is(3);
                expect.that(sim1.speed >= 0.24 && sim1.speed <= 0.28).is(true);
                expect.that(sim1.chainCount).is(24);
                let same = true;
                let i = 0;
                while (i < 24) {
                    if (sim1.queue[i] != sim2.queue[i]) { same = false; }
                    if (sim1.chainCode[i] != sim2.chainCode[i]) { same = false; }
                    if (!near(<f64>sim1.chainDist[i], <f64>sim2.chainDist[i])) { same = false; }
                    i += 1;
                }
                expect.that(same).is(true);
                expect.that(sim1.heldHue).is(sim2.heldHue);
                expect.that(sim1.nextHue).is(sim2.nextHue);
                expect.that(sim1.pathLength() == sim2.pathLength()).is(true);
            });

            test("daily seeds differ and stay deterministic on reload", (expect) => {
                let sim = new Sim();
                sim.startDaily(111);
                let codes = new StaticArray<i32>(24);
                let i = 0;
                while (i < 24) {
                    codes[i] = sim.queue[i];
                    i += 1;
                }
                sim.startDaily(222);
                let diffs = 0;
                i = 0;
                while (i < 24) {
                    if (sim.queue[i] != codes[i]) { diffs += 1; }
                    i += 1;
                }
                expect.that(diffs > 0).is(true);
                sim.startDaily(111);
                i = 0;
                while (i < 24) {
                    expect.that(sim.queue[i]).is(codes[i]);
                    i += 1;
                }
            });

            test("weekly modifiers have 36 orbs, 5 colors and distinct speeds", (expect) => {
                expect.that(WEEKLY_MOD_NAMES.length).is(4);
                let seen = new StaticArray<i32>(4);
                let mod = 0;
                while (mod < 4) {
                    let sim = new Sim();
                    sim.startWeekly(100 + mod);
                    expect.that(sim.mode).is(MODE_WEEKLY);
                    expect.that(sim.weekMod).is(mod);
                    expect.that(sim.seed).is(100 + mod);
                    expect.that(sim.levelName()).is("Weekly Haunt");
                    expect.that(sim.totalOrbs).is(36);
                    expect.that(sim.remainingOrbs).is(36);
                    expect.that(sim.queueCount).is(36);
                    expect.that(sim.activeColors).is(5);
                    expect.that(sim.activeMask).is(31);
                    expect.that(sim.candlesMax).is(3);
                    expect.that(near(<f64>sim.speed, <f64>(WEEKLY_SPEEDS[mod] * DIFF_SPEED[DIFF_NORMAL]))).is(true);
                    expect.that(sim.chainCount).is(MAX_CHAIN);
                    seen[mod] = <i32>Math.round(<f64>(sim.speed * 10000.0));
                    mod += 1;
                }
                let a = 0;
                while (a < 4) {
                    let b = a + 1;
                    while (b < 4) {
                        expect.that(seen[a] != seen[b]).is(true);
                        b += 1;
                    }
                    a += 1;
                }
            });

            test("weekly is deterministic and wraps negative seeds", (expect) => {
                let sim1 = new Sim();
                sim1.startWeekly(77);
                let sim2 = new Sim();
                sim2.startWeekly(77);
                let same = true;
                let i = 0;
                while (i < 36) {
                    if (sim1.queue[i] != sim2.queue[i]) { same = false; }
                    i += 1;
                }
                i = 0;
                while (i < sim1.chainCount) {
                    if (sim1.chainCode[i] != sim2.chainCode[i]) { same = false; }
                    if (!near(<f64>sim1.chainDist[i], <f64>sim2.chainDist[i])) { same = false; }
                    i += 1;
                }
                expect.that(same).is(true);
                expect.that(sim1.heldHue).is(sim2.heldHue);
                sim1.startWeekly(-1);
                expect.that(sim1.weekMod).is(3);
                sim1.startWeekly(-7);
                expect.that(sim1.weekMod).is(1);
                sim1.startWeekly(6);
                expect.that(sim1.weekMod).is(2);
            });

            test("endless initial stream is deterministic and distinct by seed", (expect) => {
                let sim1 = new Sim();
                sim1.startEndless(2026);
                let sim2 = new Sim();
                sim2.startEndless(2026);
                expect.that(sim1.mode).is(MODE_ENDLESS);
                expect.that(sim1.levelName()).is("Midnight Loop");
                expect.that(sim1.activeColors).is(3);
                expect.that(sim1.activeMask).is(7);
                expect.that(sim1.totalOrbs >= 64).is(true);
                expect.that(sim1.remainingOrbs >= 64).is(true);
                expect.that(sim1.chainCount).is(MAX_CHAIN);
                let same = true;
                let i = 0;
                while (i < sim1.queueCount) {
                    if (sim1.queue[i] != sim2.queue[i]) { same = false; }
                    i += 1;
                }
                expect.that(same).is(true);
                expect.that(sim1.heldHue).is(sim2.heldHue);
                expect.that(sim1.nextHue).is(sim2.nextHue);
                // Same evolution over ticks.
                sim1.startDelay = 0.0;
                sim2.startDelay = 0.0;
                sim1.speed = 0.2;
                sim2.speed = 0.2;
                tickFor(sim1, 1.0);
                tickFor(sim2, 1.0);
                same = true;
                i = 0;
                while (i < sim1.chainCount) {
                    if (sim1.chainCode[i] != sim2.chainCode[i]) { same = false; }
                    if (!near(<f64>sim1.chainDist[i], <f64>sim2.chainDist[i])) { same = false; }
                    i += 1;
                }
                expect.that(same).is(true);
                let sim3 = new Sim();
                sim3.startEndless(2027);
                let diffs = 0;
                i = 0;
                while (i < sim1.queueCount) {
                    if (sim1.queue[i] != sim3.queue[i]) { diffs += 1; }
                    i += 1;
                }
                expect.that(diffs > 0).is(true);
            });

            test("endless grows colors at 10 and 28 cleared", (expect) => {
                let sim = new Sim();
                sim.startEndless(4242);
                sim.startDelay = 0.0;
                sim.speed = 0.0;
                // Keep a tail sentinel pinned at the entrance so nothing spawns mid-test.
                let pops = 0;
                let sawFour = false;
                let sawFive = false;
                while (pops < 10) {
                    let codes = new StaticArray<i32>(3);
                    let dists = new StaticArray<f32>(3);
                    let b = baseD(sim);
                    codes[0] = orbCode(0, KIND_NORMAL);
                    codes[1] = orbCode(0, KIND_NORMAL);
                    codes[2] = orbCode(1, KIND_NORMAL);
                    dists[0] = b;
                    dists[1] = b - 0.26;
                    dists[2] = 0.0;
                    placeChain(sim, codes, dists, 3);
                    fireAtBall(sim, 0, 0, 0.0);
                    tickShot(sim, 200);
                    pops += 1;
                    if (sim.activeColors >= 4) {
                        expect.that(sim.activeMask >= 15).is(true);
                        let ci = 0;
                        while (ci < sim.chainCount) {
                            let ck = (sim.chainCode[ci] >> 3) & 7;
                            if (ck != KIND_WILDCARD && (sim.chainCode[ci] & 7) == 3) { sawFour = true; }
                            ci += 1;
                        }
                        let qi = sim.spawnIndex;
                        let qe = qi + 4 < sim.queueCount ? qi + 4 : sim.queueCount;
                        while (qi < qe) {
                            let kk = (sim.queue[qi] >> 3) & 7;
                            if (kk != KIND_WILDCARD && (sim.queue[qi] & 7) == 3) { sawFour = true; }
                            qi += 1;
                        }
                    }
                    if (sim.activeColors >= 5) {
                        expect.that(sim.activeMask).is(31);
                        let ci2 = 0;
                        while (ci2 < sim.chainCount) {
                            let ck2 = (sim.chainCode[ci2] >> 3) & 7;
                            if (ck2 != KIND_WILDCARD && (sim.chainCode[ci2] & 7) == 4) { sawFive = true; }
                            ci2 += 1;
                        }
                        let qi2 = sim.spawnIndex;
                        let qe2 = qi2 + 4 < sim.queueCount ? qi2 + 4 : sim.queueCount;
                        while (qi2 < qe2) {
                            let kk2 = (sim.queue[qi2] >> 3) & 7;
                            if (kk2 != KIND_WILDCARD && (sim.queue[qi2] & 7) == 4) { sawFive = true; }
                            qi2 += 1;
                        }
                    }
                }
                expect.that(sim.cleared).is(30);
                expect.that(sim.activeColors).is(5);
                expect.that(sim.activeMask).is(31);
                expect.that(sawFour).is(true);
                expect.that(sawFive).is(true);
                expect.that(sim.state).is(STATE_PLAYING);
            });

            test("endless never wins on empty board and loses at zero candles", (expect) => {
                let sim = new Sim();
                sim.startEndless(5150);
                sim.startDelay = 0.0;
                sim.chainCount = 0;
                sim.queueCount = 0;
                sim.spawnIndex = 0;
                sim.deferredCount = 0;
                sim.shotActive = false;
                sim.tick(0.05);
                expect.that(sim.state).is(STATE_PLAYING);
                expect.that(sim.chainCount >= 1).is(true);
                expect.that(sim.remainingOrbs > 0).is(true);
                expect.that(sim.progress() == 1.0).is(true);
                // Breaching the last candle ends the endless run.
                let sim2 = new Sim();
                sim2.startEndless(5151);
                sim2.startDelay = 0.0;
                sim2.chainCount = 2;
                sim2.chainCode[0] = 0;
                sim2.chainCode[1] = 1;
                sim2.chainDist[0] = sim2.pathLen - 0.01;
                sim2.chainDist[1] = sim2.pathLen - 0.01 - SPACING;
                sim2.candlesLeft = 1;
                sim2.speed = 0.24;
                sim2.tick(0.05);
                expect.that(sim2.candlesLeft).is(0);
                expect.that(sim2.state).is(STATE_LOST);
                expect.that(sim2.sfx).is(8);
            });

            test("endless speed ramps with cleared and caps", (expect) => {
                let sim = new Sim();
                sim.startEndless(8080);
                sim.startDelay = 0.0;
                sim.speed = 0.24;
                sim.cleared = 0;
                sim.chainCount = 1;
                sim.chainCode[0] = 0;
                sim.chainDist[0] = 0.0;
                sim.queueCount = 0;
                sim.spawnIndex = 0;
                tickFor(sim, 0.05);
                expect.that(near(<f64>sim.speedNow, 0.24)).is(true);
                sim.cleared = 10;
                tickFor(sim, 0.05);
                let expect10 = <f32>(0.24 * (1.0 + 10.0 * ENDLESS_SPEED_RAMP));
                expect.that(near(<f64>sim.speedNow, <f64>expect10)).is(true);
                sim.cleared = 200;
                tickFor(sim, 0.05);
                let expectMax = <f32>(0.24 * (1.0 + 0.8));
                expect.that(near(<f64>sim.speedNow, <f64>expectMax)).is(true);
            });
        });

        group("campaign sweep & auto-play", () => {
            test("ticking all 300 levels keeps invariants and safe render output", (expect) => {
                let sim = new Sim();
                let ok = true;
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let idx = 0;
                while (idx < LEVEL_COUNT) {
                    sim.loadLevel(idx);
                    sim.startDelay = 0.0;
                    let step = 0;
                    while (step < 20) {
                        sim.tick(1.0 / 60.0);
                        step += 1;
                    }
                    if (sim.state != STATE_PLAYING) { ok = false; }
                    if (sim.chainCount > MAX_CHAIN) { ok = false; }
                    let i = 0;
                    while (i < sim.chainCount) {
                        let d = sim.chainDist[i];
                        if (!(d >= -0.001 && d <= sim.pathLen + 0.001)) { ok = false; }
                        let x = sim.pathPointX(d);
                        let z = sim.pathPointZ(d);
                        if (x < -3.0 || x > 3.0 || z < -3.0 || z > 3.0) { ok = false; }
                        if (i > 0) {
                            let gap = sim.chainDist[i - 1] - sim.chainDist[i];
                            if (gap < SPACING - 0.003) { ok = false; }
                        }
                        i += 1;
                    }
                    let count = sim.writeOrbs(pos, meta);
                    if (count > 28 || count > MAX_ORBS) { ok = false; }
                    if (count < 1) { ok = false; }
                    let k = 0;
                    while (k < count) {
                        let b = k * 4;
                        if (pos[b] < -3.0 || pos[b] > 3.0 || pos[b + 1] < 0.0 || pos[b + 1] > 1.0 || pos[b + 2] < -3.0 || pos[b + 2] > 3.0) { ok = false; }
                        if (!(pos[b + 3] > 0.0)) { ok = false; }
                        if (meta[b + 3] != 0.0) { ok = false; }
                        k += 1;
                    }
                    idx += 1;
                }
                expect.that(ok).is(true);
            });

            test("scripted auto-player wins First Light", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                let won = autoPlayWin(sim, 45.0, 300);
                expect.that(won).is(true);
                expect.that(sim.state).is(STATE_WON);
                expect.that(sim.shotsFired > 0).is(true);
                expect.that(sim.absorbed > 0).is(true);
                expect.that(sim.progress() == 1.0).is(true);
                expect.that(sim.starsEarned() >= 1).is(true);
                expect.that(sim.popsCount > 0).is(true);
            });

            test("scripted auto-player wins Cold Brass", (expect) => {
                let sim = new Sim();
                sim.loadLevel(1);
                let won = autoPlayWin(sim, 50.0, 400);
                expect.that(won).is(true);
                expect.that(sim.state).is(STATE_WON);
                expect.that(sim.absorbed > 0).is(true);
                expect.that(sim.starsEarned() >= 1).is(true);
            });

            test("harder tiers remain winnable from the opening level", (expect) => {
                let hard = new Sim();
                hard.setDifficulty(DIFF_HARD);
                hard.loadLevel(0);
                expect.that(hard.candlesMax).is(2);
                expect.that(autoPlayWin(hard, 45.0, 400)).is(true);

                let night = new Sim();
                night.setDifficulty(DIFF_NIGHTMARE);
                night.loadLevel(0);
                expect.that(night.candlesMax).is(1);
                expect.that(autoPlayWin(night, 45.0, 400)).is(true);
            });
        });

        group("render & legacy surface", () => {
            test("writeOrbs encodes chain kinds, shot and held launcher bob", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(4);
                let dists = new StaticArray<f32>(4);
                let b = baseD(sim);
                codes[0] = orbCode(0, KIND_NORMAL);
                codes[1] = orbCode(0, KIND_WILDCARD);
                codes[2] = orbCode(1, KIND_VEILED);
                codes[3] = orbCode(2, KIND_CURSED);
                let i = 0;
                while (i < 4) {
                    dists[i] = b - <f32>i * SPACING;
                    i += 1;
                }
                placeChain(sim, codes, dists, 4);
                sim.shotActive = true;
                sim.shotX = 0.1;
                sim.shotZ = 1.8;
                sim.shotHue = 2;
                sim.heldHue = 3;
                sim.nextHue = 4;
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let count = sim.writeOrbs(pos, meta);
                expect.that(count).is(7);
                // Chain slots (info.z packs renderKind in bits 0..2 plus
                // prev/next neighbour indices for O(1) contact shading).
                expect.that(meta[0]).is(0.0);
                expect.that((<i32>meta[2]) & 7).is(0); // normal
                expect.that((<i32>meta[4 + 2]) & 7).is(1); // wildcard
                expect.that((<i32>meta[8 + 2]) & 7).is(2); // veiled
                expect.that((<i32>meta[12 + 2]) & 7).is(5); // cursed
                expect.that(meta[8]).is(1.0); // veiled hue
                expect.that(meta[12]).is(2.0); // cursed hue
                expect.that(meta[3]).is(0.0);
                expect.that(meta[7]).is(0.0);
                // Chain y bobs near PATH_Y.
                i = 0;
                while (i < 4) {
                    let y = pos[i * 4 + 1];
                    expect.that(y > PATH_Y - 0.03 && y < PATH_Y + 0.03).is(true);
                    i += 1;
                }
                // Shot slot (index 4).
                let sb = 4 * 4;
                expect.that(near(<f64>pos[sb], 0.1)).is(true);
                expect.that(near(<f64>pos[sb + 2], 1.8)).is(true);
                expect.that(meta[sb]).is(2.0);
                expect.that(meta[sb + 2]).is(0.0);
                expect.that(meta[sb + 3]).is(0.0);
                // Held slot (index 5) at launcher.
                let hb = 5 * 4;
                expect.that(near(<f64>pos[hb], <f64>sim.shooterX)).is(true);
                expect.that(near(<f64>pos[hb + 2], <f64>sim.shooterZ)).is(true);
                expect.that(pos[hb + 1] > SHOOTER_Y - 0.04 && pos[hb + 1] < SHOOTER_Y + 0.04).is(true);
                expect.that(meta[hb]).is(3.0);
                expect.that((<i32>meta[hb + 2]) & 7).is(0);
                expect.that(meta[hb + 3]).is(0.0);
                expect.that(pos[sb + 3] > 0.0 && pos[hb + 3] > 0.0).is(true);
                // Without a shot the held orb is slot 4.
                sim.shotActive = false;
                let c2 = sim.writeOrbs(pos, meta);
                expect.that(c2).is(6);
                expect.that(meta[16]).is(3.0);
            });

            test("full chain plus shot and held stays within 28 slots", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(MAX_CHAIN);
                let dists = new StaticArray<f32>(MAX_CHAIN);
                let b = baseD(sim);
                let i = 0;
                while (i < MAX_CHAIN) {
                    codes[i] = orbCode(i % 4, KIND_NORMAL);
                    dists[i] = b - <f32>i * SPACING;
                    i += 1;
                }
                placeChain(sim, codes, dists, MAX_CHAIN);
                sim.shotActive = true;
                sim.shotX = 0.0;
                sim.shotZ = 1.9;
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let count = sim.writeOrbs(pos, meta);
                expect.that(count).is(29);
                expect.that(count <= 29).is(true);
                expect.that(MAX_ORBS >= 29).is(true);
            });

            test("shot impact seats the new orb and springs the pushed chain", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(4);
                let dists = new StaticArray<f32>(4);
                let b = baseD(sim);
                codes[0] = orbCode(0, KIND_NORMAL);
                codes[1] = orbCode(1, KIND_NORMAL);
                codes[2] = orbCode(2, KIND_NORMAL);
                codes[3] = orbCode(3, KIND_NORMAL);
                let i = 0;
                while (i < 4) {
                    dists[i] = b - <f32>i * SPACING;
                    i += 1;
                }
                placeChain(sim, codes, dists, 4);
                let oldFX = sim.pathPointX(sim.chainDist[0]);
                let oldFZ = sim.pathPointZ(sim.chainDist[0]);
                fireAtBall(sim, 4, 1, 0.10);
                tickShot(sim, 200);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.chainCount).is(5);
                expect.that(sim.seatT > 0.0).is(true);
                expect.that(sim.rippleT > 0.0).is(true);
                expect.that(sim.pushT > 0.0).is(true);
                let p = sim.lastInsertIndex;
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let count = sim.writeOrbs(pos, meta);
                expect.that(count).is(7);
                // At the impact frame the new pearl starts at its contact point and
                // the pushed front orb is still at its old on-screen position.
                expect.that(nearEps(pos[p * 4], sim.seatFromX, 0.02)).is(true);
                expect.that(nearEps(pos[p * 4 + 2], sim.seatFromZ, 0.02)).is(true);
                expect.that(nearEps(pos[0], oldFX, 0.012)).is(true);
                expect.that(nearEps(pos[2], oldFZ, 0.012)).is(true);
                tickFor(sim, PUSH_DUR + SEAT_DUR + IMPACT_RIPPLE_DUR + 0.05);
                expect.that(sim.seatT == 0.0).is(true);
                expect.that(sim.pushT == 0.0).is(true);
                sim.writeOrbs(pos, meta);
                let tx = sim.pathPointX(sim.chainDist[p]);
                let tz = sim.pathPointZ(sim.chainDist[p]);
                expect.that(nearEps(pos[p * 4], tx, 0.005)).is(true);
                expect.that(nearEps(pos[p * 4 + 2], tz, 0.005)).is(true);
            });

            test("matched pearls linger through the impact beat before fading", (expect) => {
                let sim = new Sim();
                fresh(sim);
                placePairPlusSentinel(sim, 1, 2);
                expect.that(fireAtBall(sim, 1, 0, 0.0)).is(true);
                tickShot(sim, 200);
                expect.that(sim.chainCount).is(1);
                expect.that(sim.popFxOn).is(true);
                expect.that(sim.popFxCount >= 3 && sim.popFxCount <= MAX_POP_FX).is(true);
                let pos = new StaticArray<f32>(MAX_ORBS * 4);
                let meta = new StaticArray<f32>(MAX_ORBS * 4);
                let count = sim.writeOrbs(pos, meta);
                expect.that(count >= 4 && count <= MAX_ORBS).is(true);
                let k = 0;
                let ok = true;
                while (k < count) {
                    let base = k * 4;
                    if (!(pos[base + 3] > 0.0)) { ok = false; }
                    if (meta[base + 3] != 0.0) { ok = false; }
                    k += 1;
                }
                expect.that(ok).is(true);
                tickFor(sim, POP_FX_DUR + 0.1);
                expect.that(sim.popFxOn).is(false);
                let c2 = sim.writeOrbs(pos, meta);
                expect.that(c2).is(3);
            });

            test("held and next hues are drawn from chain colors and reload from next", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(2);
                let dists = new StaticArray<f32>(2);
                let b = baseD(sim);
                codes[0] = orbCode(1, KIND_NORMAL);
                codes[1] = orbCode(3, KIND_NORMAL);
                dists[0] = b;
                dists[1] = b - SPACING;
                placeChain(sim, codes, dists, 2);
                sim.speed = 0.0;
                sim.tick(0.016);
                let h = sim.heldHue;
                let n = sim.nextHue;
                expect.that(h == 1 || h == 3).is(true);
                expect.that(n == 1 || n == 3).is(true);
                expect.that(h != n).is(true);
                sim.swapOrb();
                expect.that(sim.heldHue).is(n);
                expect.that(sim.nextHue).is(h);
                sim.swapOrb();
                expect.that(sim.heldHue).is(h);
                // Level color cap: activeColors=2 restricts to hues 0/1.
                sim.activeColors = 2;
                sim.activeMask = 3;
                sim.chainCode[0] = orbCode(0, KIND_NORMAL);
                sim.chainCode[1] = orbCode(1, KIND_NORMAL);
                sim.tick(0.016);
                expect.that(sim.heldHue >= 0 && sim.heldHue < 2).is(true);
                expect.that(sim.nextHue >= 0 && sim.nextHue < 2).is(true);
                // Fire consumes held into the shot and reloads held from next.
                sim.activeColors = 5;
                sim.activeMask = 31;
                let oldHeld = sim.heldHue;
                let oldNext = sim.nextHue;
                sim.startDelay = 0.0;
                sim.fireCooldown = 0.0;
                expect.that(sim.fire()).is(true);
                expect.that(sim.shotHue).is(oldHeld);
                expect.that(sim.heldHue).is(oldNext);
                expect.that(sim.nextHue >= 0 && sim.nextHue < 5).is(true);
            });

            test("chain colors are respected after pops and upcoming queue hue on empty chain", (expect) => {
                let sim = new Sim();
                fresh(sim);
                let codes = new StaticArray<i32>(1);
                let dists = new StaticArray<f32>(1);
                codes[0] = orbCode(2, KIND_NORMAL);
                dists[0] = baseD(sim);
                placeChain(sim, codes, dists, 1);
                sim.tick(0.016);
                expect.that(sim.heldHue).is(2);
                expect.that(sim.nextHue).is(2);
                // Empty chain with one queued orb spawns it immediately and refreshes held.
                let sim2 = new Sim();
                fresh(sim2);
                sim2.queueCount = 1;
                sim2.spawnIndex = 0;
                sim2.queue[0] = orbCode(1, KIND_NORMAL);
                sim2.totalOrbs = 1;
                sim2.remainingOrbs = 1;
                sim2.speed = 0.0;
                sim2.tick(0.016);
                expect.that(sim2.chainCount).is(1);
                expect.that(sim2.chainCode[0]).is(orbCode(1, KIND_NORMAL));
                expect.that(sim2.heldHue).is(1);
                expect.that(sim2.nextHue).is(1);
                expect.that(sim2.state).is(STATE_PLAYING);
            });

            test("legacy stubs stay inactive and fields remain compatible", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                expect.that(sim.leadCode(LANE_OUTER)).is(-1);
                expect.that(sim.leadHue(LANE_OUTER)).is(-1);
                expect.that(sim.leadKind(LANE_INNER)).is(-1);
                expect.that(sim.leadHits(LANE_OUTER)).is(0);
                expect.that(sim.leadCracked(LANE_OUTER)).is(false);
                expect.that(sim.leadRes(LANE_OUTER)).is(false);
                expect.that(sim.laneActive(LANE_OUTER)).is(false);
                expect.that(sim.laneActive(LANE_INNER)).is(false);
                expect.that(sim.laneAccepts(LANE_OUTER, 0)).is(false);
                expect.that(sim.laneLeadDist(LANE_OUTER) == 0.0).is(true);
                expect.that(sim.laneTotal(LANE_OUTER)).is(sim.totalOrbs);
                expect.that(sim.laneTotal(1)).is(0);
                expect.that(sim.laneHead(LANE_OUTER)).is(sim.cleared);
                expect.that(sim.emitterActive(0)).is(true);
                expect.that(sim.emitterActive(1)).is(true);
                expect.that(sim.emitterActive(2)).is(true);
                expect.that(sim.emitterActive(3)).is(false);
                expect.that(sim.emitterActive(-1)).is(false);
                expect.that(sim.emitterActive(5)).is(false);
                expect.that(sim.practice).is(false);
                expect.that(sim.charges.length).is(5);
                expect.that(sim.pulse.length).is(5);
                expect.that(sim.candleGlow.length).is(3);
                expect.that(sim.startDelay > 0.0).is(true);
                let c = sim.chainCount;
                let sc = sim.score;
                sim.tapEmitter(0);
                sim.tapEmitter(4);
                expect.that(sim.chainCount).is(c);
                expect.that(sim.score).is(sc);
                expect.that(sim.state).is(STATE_PLAYING);
                // remainingKind counts every orb still on the board or in the queue.
                let total = sim.remainingKind(KIND_NORMAL) + sim.remainingKind(KIND_VEILED)
                    + sim.remainingKind(KIND_WILDCARD) + sim.remainingKind(KIND_CURSED);
                expect.that(total).is(sim.totalOrbs);
                // Legacy emitter helpers still evaluate.
                expect.that(emitterX(0) == emitterX(0)).is(true);
                expect.that(emitterZ(4) == emitterZ(4)).is(true);
                expect.that(ORB_RADIUS > 0.0 && PATH_Y > 0.0).is(true);
            });

            test("difficulty tiers scale speed, survival, cadence, grace and score monotonically", (expect) => {
                let sim = new Sim();
                let d = 0;
                while (d < DIFFICULTY_COUNT) {
                    expect.that(DIFF_NAMES[d].length > 2).is(true);
                    expect.that(DIFF_SPEED[d] > 0.0).is(true);
                    expect.that(DIFF_COOLDOWN[d] > 0.0).is(true);
                    if (d > 0) {
                        expect.that(DIFF_SPEED[d] > DIFF_SPEED[d - 1]).is(true);
                        expect.that(DIFF_RAMP[d] > DIFF_RAMP[d - 1]).is(true);
                        expect.that(DIFF_COOLDOWN[d] > DIFF_COOLDOWN[d - 1]).is(true);
                        expect.that(DIFF_SCORE_PCT[d] > DIFF_SCORE_PCT[d - 1]).is(true);
                        expect.that(DIFF_GRACE_TIME[d] < DIFF_GRACE_TIME[d - 1]).is(true);
                        expect.that(DIFF_GRACE_SPEED[d] > DIFF_GRACE_SPEED[d - 1]).is(true);
                        expect.that(DIFF_COMBO_TIME[d] < DIFF_COMBO_TIME[d - 1]).is(true);
                    }
                    d += 1;
                }
                expect.that(DIFF_LIVES[DIFF_NOVICE]).is(3);
                expect.that(DIFF_LIVES[DIFF_NORMAL]).is(3);
                expect.that(DIFF_LIVES[DIFF_HARD]).is(2);
                expect.that(DIFF_LIVES[DIFF_NIGHTMARE]).is(1);

                // Changing profile mid-run preserves actual breaches, refuses a
                // lethal switch, and never heals a lost candle.
                sim.setDifficulty(DIFF_HARD);
                sim.loadLevel(0);
                expect.that(sim.candlesMax).is(2);
                expect.that(sim.candlesLeft).is(2);
                expect.that(near(<f64>sim.speed, <f64>(speedFromRad(LEVEL_SPEEDS[0]) * DIFF_SPEED[DIFF_HARD]))).is(true);
                sim.livesLost = 1;
                sim.candlesLeft = 1;
                expect.that(sim.setDifficulty(DIFF_NIGHTMARE)).is(false);
                expect.that(sim.difficulty).is(DIFF_HARD);
                expect.that(sim.candlesLeft).is(1);
                expect.that(sim.setDifficulty(DIFF_NOVICE)).is(true);
                expect.that(sim.candlesMax).is(3);
                expect.that(sim.candlesLeft).is(2);
                // Title/menu changes ignore stale live-run lives from an earlier run.
                sim.livesLost = 2;
                expect.that(sim.setDifficulty(DIFF_NIGHTMARE, false)).is(true);
                expect.that(sim.difficulty).is(DIFF_NIGHTMARE);
            });

            test("difficulty alters firing cadence, score multiplier and in-wave pressure", (expect) => {
                let sim = new Sim();
                sim.setDifficulty(DIFF_HARD);
                fresh(sim);
                placePairPlusSentinel(sim, 1, 2);
                sim.heldHue = 1;
                sim.nextHue = 1;
                aimBall(sim, 0, 0.0);
                expect.that(sim.fire()).is(true);
                expect.that(near(<f64>sim.fireCooldown, <f64>DIFF_COOLDOWN[DIFF_HARD])).is(true);
                tickShot(sim, 200);
                let base = POP_BASE * 3;
                let expectGain = <i32>Math.round(<f64>(<f32>base * <f32>DIFF_SCORE_PCT[DIFF_HARD] / 100.0));
                expect.that(sim.score).is(expectGain);
                expect.that(sim.lastGain).is(expectGain);
                expect.that(sim.comboTimer > DIFF_COMBO_TIME[DIFF_HARD] - 0.1).is(true);

                // Normal campaign pressure ramps with cleared progress (Endless uses its own ramp).
                let run = new Sim();
                fresh(run);
                run.speed = 0.2;
                run.totalOrbs = 10;
                run.cleared = 5;
                run.queueCount = 1;
                run.spawnIndex = 1;
                run.chainCount = 1;
                run.chainCode[0] = 0;
                run.chainDist[0] = 0.0;
                run.tick(1.0 / 60.0);
                let expectSpeed = <f32>(0.2 * (1.0 + DIFF_RAMP[DIFF_NORMAL] * 0.5));
                expect.that(near(<f64>run.speedNow, <f64>expectSpeed)).is(true);
            });
            test("swapOrb and fire counters reset on loadLevel", (expect) => {
                let sim = new Sim();
                sim.loadLevel(2);
                expect.that(sim.shotsFired).is(0);
                expect.that(sim.popsCount).is(0);
                expect.that(sim.popsSinceShot).is(0);
                expect.that(sim.lastBreach).is(false);
                sim.startDelay = 0.0;
                sim.fireCooldown = 0.0;
                let h = sim.heldHue;
                let n = sim.nextHue;
                sim.swapOrb();
                expect.that(sim.heldHue).is(n);
                expect.that(sim.nextHue).is(h);
                expect.that(sim.fire()).is(true);
                expect.that(sim.shotsFired).is(1);
                expect.that(sim.popsSinceShot).is(0);
                sim.loadLevel(2);
                expect.that(sim.shotsFired).is(0);
                expect.that(sim.popsCount).is(0);
                expect.that(sim.popsSinceShot).is(0);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.state).is(STATE_PLAYING);
            });
        });

        group("difficulty rebalance & rim misses", () => {
            test("out-of-bounds shots shatter at the rim without bouncing", (expect) => {
                let sim = new Sim();
                fresh(sim);
                sim.mode = MODE_ENDLESS;
                sim.queueCount = 0;
                sim.spawnIndex = 0;
                sim.totalOrbs = 0;
                sim.chainCount = 0;
                sim.shotActive = true;
                sim.shotX = TABLE_RADIUS - 0.02;
                sim.shotZ = 0.0;
                sim.shotY = PATH_Y;
                sim.shotVX = SHOT_SPEED;
                sim.shotVZ = 0.0;
                sim.shotHue = 2;
                sim.shotT = 0.0;
                sim.tick(0.02);
                expect.that(sim.shotActive).is(false);
                expect.that(sim.shotVX > 0.0).is(true);
                expect.that(sim.missFxT > 0.0).is(true);
                expect.that(sim.sfx).is(5);
                expect.that(sim.haptic).is(6);
            });

            test("aim guide stops at the rim when no chain intercepts the ray", (expect) => {
                let sim = new Sim();
                fresh(sim);
                sim.aimAt(2.0, -2.0);
                let r1 = <f32>Math.sqrt(<f64>(sim.guideX * sim.guideX + sim.guideZ * sim.guideZ));
                expect.that(nearEps(r1, TABLE_RADIUS, 0.03)).is(true);
                expect.that(sim.guideHit).is(false);
            });
        });

        group("play HUD telemetry", () => {
            test("combo timer fraction mirrors remaining combo window", (expect) => {
                let sim = new Sim();
                fresh(sim);
                expect.that(sim.comboTimeFrac()).is(0.0);
                sim.combo = 3;
                sim.comboTimer = DIFF_COMBO_TIME[DIFF_NORMAL];
                expect.that(near(<f64>sim.comboTimeFrac(), 1.0)).is(true);
                sim.comboTimer = DIFF_COMBO_TIME[DIFF_NORMAL] * 0.5;
                expect.that(near(<f64>sim.comboTimeFrac(), 0.5)).is(true);
                sim.comboTimer = 0.0;
                expect.that(sim.comboTimeFrac()).is(0.0);
                sim.combo = 0;
                sim.comboTimer = DIFF_COMBO_TIME[DIFF_NORMAL];
                expect.that(sim.comboTimeFrac()).is(0.0);
            });

            test("breach threat stays quiet until the lead nears the basin", (expect) => {
                let sim = new Sim();
                sim.loadLevel(0);
                sim.startDelay = 0.0;
                sim.state = STATE_PLAYING;
                expect.that(sim.chainCount > 0).is(true);
                sim.chainDist[0] = 0.0;
                expect.that(sim.breachThreat() < 0.02).is(true);
                let total = sim.pathLength();
                sim.chainDist[0] = total - 1.3;
                expect.that(near(<f64>sim.breachThreat(), 0.5)).is(true);
                sim.chainDist[0] = total + 0.2;
                expect.that(sim.breachThreat()).is(1.0);
            });
        });
    }
}
