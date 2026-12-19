// Spectral Sort — game entry: screen flow, input, tutorial state machine,
// save bridge, audio, haptics, camera parallax/zoom, 3D-anchored HUD data.

import { Layout, Context } from "rive/host";
import { Renderer } from "rive/renderer";
import { PointerEvent } from "rive/events";
import { Mat2D } from "rive/mat2d";
import { ViewModel } from "rive/data";
import { Audio, AudioSource, AudioSound } from "rive/audio";
import {
    Sim,
    GATE_A,
    RAIL_R,
    INNER_R,
    ORB_Y,
    INNER_ORB_Y,
    LANE_OUTER,
    LANE_INNER,
    KIND_VEILED,
    KIND_WILDCARD,
    STATE_PLAYING,
    STATE_WON,
    STATE_LOST,
    emitterX,
    emitterZ,
} from "./sim";
import { RenderCore } from "./render";
import { Hud, PlayView, LeadInfo, TutInfo } from "./hud";
import { LEVEL_COUNT } from "./levels";

const SCREEN_TITLE: i32 = 0;
const SCREEN_LEVELS: i32 = 1;
const SCREEN_PLAY: i32 = 2;
const SCREEN_PAUSE: i32 = 3;

// Tutorial steps (Level 1 "First Light"). Pip count = 9.
const TUT_WELCOME: i32 = 0;
const TUT_TAP: i32 = 1;
const TUT_COMBO: i32 = 2;
const TUT_CANDLES: i32 = 3;
const TUT_RESONANCE: i32 = 4;
const TUT_VEIL: i32 = 5;
const TUT_MANIFEST: i32 = 6;
const TUT_WILDCARD: i32 = 7;
const TUT_DONE: i32 = 8;

const FX_MAX: i32 = 12;
const RESULT_DELAY_WIN: f64 = 1.05;
const RESULT_DELAY_LOSE: f64 = 0.95;

export class Game extends Layout {
    ctx: Context? = null;
    vm: ViewModel? = null;
    sim: Sim = new Sim();
    gfx: RenderCore = new RenderCore();
    hud: Hud = new Hud();
    view: PlayView = new PlayView();

    w: f64 = 1920.0;
    h: f64 = 1080.0;
    scale: f64 = 1.0;
    time: f64 = 0.0;
    demoTime: f32 = 0.0;

    screen: i32 = SCREEN_TITLE;
    booted: bool = false;
    fpsAcc: f64 = 0.0;
    fpsFrames: i32 = 0;
    fpsCooldown: f64 = 0.0;
    muted: bool = false;
    hapticSeq: f64 = 0.0;

    // Progress
    progMaxLevel: i32 = 1;
    progStars: StaticArray<i32> = new StaticArray<i32>(25);
    progBest: StaticArray<i32> = new StaticArray<i32>(25);
    tutorialDone: bool = false;
    lastSave: string = "";

    // Run presentation state
    bannerT: f64 = 0.0;
    burstT: f64 = 0.0;
    comboPop: f64 = 0.0;
    lastComboSeen: i32 = 0;
    burstSeen: i32 = 0;
    scoreShown: f64 = 0.0;
    bestShown: i32 = 0;
    resultHandled: bool = false;
    newBestFlag: bool = false;
    oldBestResult: i32 = 0;
    starsEarnedResult: i32 = 0;
    starsPlayed: i32 = 0;

    // Camera feel
    parX: f32 = 0.0;
    parY: f32 = 0.0;
    parTargetX: f32 = 0.0;
    parTargetY: f32 = 0.0;
    zoomNow: f32 = 0.0;

    // Projected overlay anchors (design units)
    emX: StaticArray<f64> = new StaticArray<f64>(5);
    emY: StaticArray<f64> = new StaticArray<f64>(5);
    leadDX: StaticArray<f64> = new StaticArray<f64>(2);
    leadDY: StaticArray<f64> = new StaticArray<f64>(2);
    leadHas: StaticArray<i32> = new StaticArray<i32>(2);

    // Tutorial state machine
    tutOn: bool = false;
    tutStep: i32 = TUT_WELCOME;
    tutReplay: bool = false;
    tutHintT: f64 = 0.0;
    tutHintKind: i32 = 0;
    tutHintEm: i32 = -1;
    tutMarkAbsorbed: i32 = 0;
    tutMarkCombo: i32 = 0;
    tutMarkVeiled: i32 = 0;
    tutMarkWild: i32 = 0;

    // Floating text
    fxOn: StaticArray<i32> = new StaticArray<i32>(FX_MAX);
    fxX: StaticArray<f64> = new StaticArray<f64>(FX_MAX);
    fxY: StaticArray<f64> = new StaticArray<f64>(FX_MAX);
    fxVy: StaticArray<f64> = new StaticArray<f64>(FX_MAX);
    fxT: StaticArray<f64> = new StaticArray<f64>(FX_MAX);
    fxDur: StaticArray<f64> = new StaticArray<f64>(FX_MAX);
    fxKind: StaticArray<i32> = new StaticArray<i32>(FX_MAX);
    fxStr: StaticArray<string> = new StaticArray<string>(FX_MAX);

    // Audio
    hits: Array<AudioSource> = new Array<AudioSource>();
    srcWild: AudioSource? = null;
    srcCrack: AudioSource? = null;
    srcManifest: AudioSource? = null;
    srcMiss: AudioSource? = null;
    srcCandle: AudioSource? = null;
    srcWin: AudioSource? = null;
    srcLose: AudioSource? = null;
    srcStar1: AudioSource? = null;
    srcStar2: AudioSource? = null;
    srcStar3: AudioSource? = null;
    srcUiClick: AudioSource? = null;
    srcUiBack: AudioSource? = null;
    srcUiStart: AudioSource? = null;
    srcAmbient: AudioSource? = null;
    ambientSound: AudioSound? = null;
    ambientTimer: f64 = 0.0;

    override init(context: Context): bool {
        this.ctx = context;
        let vm = context.viewModel();
        if (vm == null) {
            return false;
        }
        this.vm = vm;
        if (!this.gfx.init(context)) { return false; }
        if (!this.hud.init(context)) { return false; }
        this.hud.layout(1920.0, 1080.0, 1.0);
        this.initAudio(context);
        this.sim.loadLevel(0);
        return true;
    }

    override resize(width: f64, height: f64, scale: f64): void {
        this.w = width;
        this.h = height;
        this.scale = scale;
        this.hud.layout(width, height, scale);
        this.gfx.resize(width, height, scale);
    }

    // ---- audio

    private initAudio(context: Context): void {
        for (let c = 0; c < 5; c++) {
            for (let t = 0; t < 5; t++) {
                let s = context.audio("hit_" + c.toString() + "_" + t.toString());
                if (s != null) { this.hits.push(s); }
            }
        }
        this.srcWild = context.audio("wild");
        this.srcCrack = context.audio("crack");
        this.srcManifest = context.audio("manifest");
        this.srcMiss = context.audio("miss");
        this.srcCandle = context.audio("candle");
        this.srcWin = context.audio("win");
        this.srcLose = context.audio("lose");
        this.srcStar1 = context.audio("star_1");
        this.srcStar2 = context.audio("star_2");
        this.srcStar3 = context.audio("star_3");
        this.srcUiClick = context.audio("ui_click");
        this.srcUiBack = context.audio("ui_back");
        this.srcUiStart = context.audio("ui_start");
        this.srcAmbient = context.audio("ambient");
    }

    private startAmbient(): void {
        if (this.muted) { return; }
        let src = this.srcAmbient;
        if (src == null) { return; }
        let snd = Audio.play(src);
        if (snd != null) {
            snd.volume = 0.30;
            this.ambientSound = snd;
            this.ambientTimer = 0.0;
        }
    }

    private playSource(src: AudioSource?, volume: f64): void {
        if (this.muted) { return; }
        if (src == null) { return; }
        let s = src!;
        let snd = Audio.play(s);
        if (snd != null) {
            snd.volume = volume;
        }
    }

    private playUi(kind: string): void {
        if (kind == "back") {
            this.playSource(this.srcUiBack, 0.65);
        } else if (kind == "start") {
            this.playSource(this.srcUiStart, 0.8);
        } else if (kind == "star1") {
            this.playSource(this.srcStar1, 0.85);
        } else if (kind == "star2") {
            this.playSource(this.srcStar2, 0.85);
        } else if (kind == "star3") {
            this.playSource(this.srcStar3, 0.9);
        } else {
            this.playSource(this.srcUiClick, 0.6);
        }
    }

    private playSfx(code: i32, hue: i32, tier: i32): void {
        if (code == 1) {
            let idx = hue * 5 + tier;
            if (idx >= 0 && idx < this.hits.length) {
                let src = this.hits[idx];
                this.playSource(src, 0.85);
            }
        } else if (code == 2) {
            this.playSource(this.srcWild, 0.92);
        } else if (code == 3) {
            this.playSource(this.srcCrack, 0.85);
        } else if (code == 4) {
            this.playSource(this.srcManifest, 1.0);
        } else if (code == 5) {
            this.playSource(this.srcMiss, 0.8);
        } else if (code == 6) {
            this.playSource(this.srcCandle, 0.9);
        } else if (code == 7) {
            this.playSource(this.srcWin, 1.0);
        } else if (code == 8) {
            this.playSource(this.srcLose, 0.95);
        } else if (code == 10) {
            let idx = hue * 5 + tier;
            if (idx >= 0 && idx < this.hits.length) {
                let src = this.hits[idx];
                this.playSource(src, 0.95);
            }
        }
    }

    // ---- host bridge (view model)

    private sendHaptic(code: i32): void {
        if (code <= 0) { return; }
        let vm = this.vm;
        if (vm == null) { return; }
        let prop = vm.getNumber("haptic");
        if (prop == null) { return; }
        this.hapticSeq += 1.0;
        let p = prop!;
        p.value = this.hapticSeq * 16.0 + <f64>code;
    }

    // Save v2: SS2:<maxLevel>:<muted>:<tutorialDone>:<25 stars>:<25 comma bests>
    // Also reads legacy SS1:<maxLevel>:<muted>:<25 stars>:<25 comma bests>.
    private loadSave(str: string): void {
        this.progMaxLevel = 1;
        this.muted = false;
        this.tutorialDone = false;
        for (let i = 0; i < 25; i++) {
            this.progStars[i] = 0;
            this.progBest[i] = 0;
        }
        let len = str.length;
        if (len < 12) { return; }
        let ver = str.substring(0, 3);
        let legacy = ver == "SS1";
        if (!legacy && ver != "SS2") { return; }
        let p = 4;
        let start = p;
        while (p < len && str.charCodeAt(p) != 58) { p++; }
        if (p <= start || p >= len) { return; }
        let ml = I32.parseInt(str.substring(start, p));
        if (ml < 1) { ml = 1; }
        if (ml > LEVEL_COUNT) { ml = LEVEL_COUNT; }
        this.progMaxLevel = ml;
        p++; // ':'
        if (p >= len) { return; }
        this.muted = str.charCodeAt(p) == 49;
        p++;
        if (p < len && str.charCodeAt(p) == 58) { p++; }
        if (legacy) {
            this.tutorialDone = true;
        } else {
            if (p < len) {
                this.tutorialDone = str.charCodeAt(p) == 49;
                p++;
            }
            if (p < len && str.charCodeAt(p) == 58) { p++; }
        }
        for (let i = 0; i < 25; i++) {
            if (p < len) {
                let ch = str.charCodeAt(p);
                p++;
                if (ch >= 48 && ch <= 51) { this.progStars[i] = ch - 48; }
            }
        }
        if (p < len && str.charCodeAt(p) == 58) { p++; }
        for (let i = 0; i < 25; i++) {
            if (p >= len) { break; }
            let s2 = p;
            while (p < len && str.charCodeAt(p) != 44) { p++; }
            if (p > s2) {
                this.progBest[i] = I32.parseInt(str.substring(s2, p));
            }
            if (p < len && str.charCodeAt(p) == 44) { p++; }
        }
    }

    private writeSave(): void {
        if (!this.booted) { return; }
        let vm = this.vm;
        if (vm == null) { return; }
        let prop = vm.getString("save");
        if (prop == null) { return; }
        let out = "SS2:" + this.progMaxLevel.toString() + ":" + (this.muted ? "1" : "0") + ":" + (this.tutorialDone ? "1" : "0") + ":";
        for (let i = 0; i < 25; i++) {
            out = out + this.progStars[i].toString();
        }
        out = out + ":";
        for (let i = 0; i < 25; i++) {
            if (i > 0) { out = out + ","; }
            out = out + this.progBest[i].toString();
        }
        if (out != this.lastSave) {
            this.lastSave = out;
            let p = prop!;
            p.value = out;
        }
    }

    private ensureAmbient(): void {
        if (!this.muted && this.ambientSound == null) {
            this.startAmbient();
        }
    }

    private setMuted(m: bool): void {
        if (this.muted == m) { return; }
        this.muted = m;
        if (m) {
            let s = this.ambientSound;
            if (s != null) {
                let ss = s!;
                ss.stop(0.0);
            }
            this.ambientSound = null;
        } else {
            this.startAmbient();
        }
        this.writeSave();
    }

    // ---- floating text

    private spawnFloat(text: string, x: f64, y: f64, kind: i32): void {
        let slot = -1;
        for (let i = 0; i < FX_MAX; i++) {
            if (this.fxOn[i] == 0) { slot = i; break; }
        }
        if (slot < 0) { slot = 0; }
        this.fxOn[slot] = 1;
        // Stagger rapid spawns so stacked score/RESONANT floats stay readable.
        let jx = (<f64>(slot % 3) - 1.0) * 26.0;
        let jy = -<f64>(slot % 2) * 22.0;
        this.fxX[slot] = x + jx;
        this.fxY[slot] = y + jy;
        this.fxVy[slot] = -56.0;
        this.fxT[slot] = 0.0;
        this.fxDur[slot] = kind == 1 ? 1.05 : 0.82;
        this.fxKind[slot] = kind;
        this.fxStr[slot] = text;
    }

    private clearFloats(): void {
        for (let i = 0; i < FX_MAX; i++) {
            this.fxOn[i] = 0;
        }
    }

    private tickFloats(dt: f64): void {
        for (let i = 0; i < FX_MAX; i++) {
            if (this.fxOn[i] != 0) {
                this.fxT[i] += dt;
                this.fxY[i] += this.fxVy[i] * dt;
                if (this.fxT[i] >= this.fxDur[i]) {
                    this.fxOn[i] = 0;
                }
            }
        }
    }

    // ---- 3D projections (design-space overlay anchors)

    // Requires the current frame's camera state in gfx (packed in draw()).
    private projectLaneLeadTo(lane: i32): void {
        let aspect = <f32>(this.w / this.h);
        let d = this.sim.laneLeadDist(lane);
        let a = GATE_A + d;
        let r: f32 = lane == LANE_INNER ? INNER_R : RAIL_R;
        let y: f32 = lane == LANE_INNER ? INNER_ORB_Y : ORB_Y;
        y = y + 0.028 * <f32>Math.sin(<f64>(this.sim.time * 2.0));
        this.gfx.project(r * <f32>Math.cos(a), y, r * <f32>Math.sin(a), aspect);
        this.leadDX[lane] = this.hud.designX(<f64>this.gfx.px);
        this.leadDY[lane] = this.hud.designY(<f64>this.gfx.py);
    }

    private updateLeadScreens(): void {
        for (let lane = 0; lane < 2; lane++) {
            if (this.sim.laneActive(lane)) {
                this.projectLaneLeadTo(lane);
                this.leadHas[lane] = 1;
            } else {
                this.leadHas[lane] = 0;
            }
        }
    }

    private updateEmitterScreens(): void {
        let aspect = <f32>(this.w / this.h);
        for (let j = 0; j < 5; j++) {
            let ex = emitterX(j);
            let ez = emitterZ(j);
            this.gfx.project(ex, 0.235, ez, aspect);
            this.emX[j] = this.hud.designX(<f64>this.gfx.px);
            this.emY[j] = this.hud.designY(<f64>this.gfx.py);
        }
        this.hud.setEmitters(this.emX, this.emY);
    }

    // ---- game flow

    private resetRunPresentation(): void {
        this.bannerT = 1.1;
        this.burstT = 0.0;
        this.comboPop = 0.0;
        this.lastComboSeen = 0;
        this.burstSeen = 0;
        this.scoreShown = 0.0;
        this.resultHandled = false;
        this.newBestFlag = false;
        this.starsEarnedResult = 0;
        this.starsPlayed = 0;
        this.tutHintT = 0.0;
        this.tutHintKind = 0;
        this.tutHintEm = -1;
        this.zoomNow = 0.0;
        this.clearFloats();
    }

    private startLevel(index: i32): void {
        let idx = index;
        if (idx < 0) { idx = 0; }
        if (idx >= LEVEL_COUNT) { idx = LEVEL_COUNT - 1; }
        this.tutOn = false;
        this.tutReplay = false;
        this.sim.loadLevel(idx);
        this.sim.practice = false;
        this.bestShown = this.progBest[idx];
        this.oldBestResult = this.progBest[idx];
        this.resetRunPresentation();
        this.screen = SCREEN_PLAY;
        this.playUi("start");
    }

    private startTutorial(replay: bool): void {
        this.sim.loadLevel(0);
        this.sim.practice = true;
        this.tutOn = true;
        this.tutReplay = replay;
        this.tutStep = TUT_WELCOME;
        this.hud.tutStepSeen = TUT_WELCOME;
        this.hud.tutStepT = this.time;
        this.tutMarkAbsorbed = 0;
        this.tutMarkCombo = 0;
        this.tutMarkVeiled = 0;
        this.tutMarkWild = 0;
        this.bestShown = this.progBest[0];
        this.oldBestResult = this.progBest[0];
        this.resetRunPresentation();
        this.bannerT = 0.0;
        this.screen = SCREEN_PLAY;
        this.playUi("start");
    }

    private resultT(): f64 {
        // While the tutorial is on, a level win is held until the DONE card
        // is dismissed (the result screen then appears immediately after).
        if (this.tutOn) { return -1.0; }
        if (this.sim.state == STATE_WON) {
            return this.sim.stateTimer - RESULT_DELAY_WIN;
        }
        if (this.sim.state == STATE_LOST) {
            return this.sim.stateTimer - RESULT_DELAY_LOSE;
        }
        return -1.0;
    }

    private handleWinProgress(): void {
        this.resultHandled = true;
        let idx = this.sim.levelIndex;
        if (idx < 0 || idx >= 25) { return; }
        let stars = this.sim.starsEarned();
        let oldBest = this.progBest[idx];
        let newBest = this.sim.score > oldBest;
        if (this.sim.score > this.progBest[idx]) { this.progBest[idx] = this.sim.score; }
        if (stars > this.progStars[idx]) { this.progStars[idx] = stars; }
        if (idx + 2 > this.progMaxLevel && idx + 1 < LEVEL_COUNT) {
            this.progMaxLevel = idx + 2;
        }
        this.oldBestResult = oldBest;
        this.newBestFlag = newBest;
        this.starsEarnedResult = stars;
        this.starsPlayed = 0;
        if (!this.tutorialDone) {
            this.tutorialDone = true;
        }
        this.writeSave();
    }

    private drainSimEvents(): void {
        let hap = this.sim.haptic;
        if (hap != 0) {
            this.sendHaptic(hap);
            this.sim.haptic = 0;
        }
        let sfx = this.sim.sfx;
        if (sfx != 0) {
            this.playSfx(sfx, this.sim.sfxHue, this.sim.sfxTier);
            this.sim.sfx = 0;
            if ((sfx == 6 || sfx == 8) && this.screen == SCREEN_PLAY) {
                let lane = this.sim.lastLane;
                this.projectLaneLeadTo(lane);
                this.spawnFloat("SPIRIT LOST", this.leadDX[lane], this.leadDY[lane] - (this.hud.portrait ? 66.0 : 46.0), 2);
            }
        }
    }

    // ---- tap resolution helpers + tutorial interception

    // Design-space hit test with invisible padding (touch ergonomics).
    private hitPad(rx: f64, ry: f64, rw: f64, rh: f64, pad: f64): bool {
        return this.hud.pdx >= rx - pad && this.hud.pdx <= rx + rw + pad && this.hud.pdy >= ry - pad && this.hud.pdy <= ry + rh + pad;
    }

    private laneAccepts(lane: i32, j: i32): bool {
        if (!this.sim.laneActive(lane)) { return false; }
        let k = this.sim.leadKind(lane);
        if (k < 0) { return false; }
        if (k == KIND_WILDCARD) { return true; }
        return this.sim.leadHue(lane) == j;
    }

    private pickCandidateLane(j: i32): i32 {
        let a = this.laneAccepts(LANE_OUTER, j);
        let b = this.laneAccepts(LANE_INNER, j);
        if (a && b) {
            return this.sim.laneLeadDist(LANE_OUTER) <= this.sim.laneLeadDist(LANE_INNER) ? LANE_OUTER : LANE_INNER;
        }
        if (a) { return LANE_OUTER; }
        if (b) { return LANE_INNER; }
        return -1;
    }

    private remainingOrbs(): i32 {
        let n = 0;
        for (let lane = 0; lane < 2; lane++) {
            if (this.sim.laneActive(lane)) {
                n += this.sim.laneTotal(lane) - this.sim.laneHead(lane);
            }
        }
        return n;
    }

    private handleEmitterTap(j: i32): void {
        if (this.screen != SCREEN_PLAY) { return; }
        if (this.sim.state != STATE_PLAYING) { return; }
        if (this.tutOn && this.tutIsCard(this.tutStep)) { return; }
        if (!this.sim.emitterActive(j)) {
            if (this.tutOn) { this.tutHint(j); }
            return;
        }
        if (this.tutOn) {
            let lane = this.pickCandidateLane(j);
            if (lane < 0) {
                this.tutHint(j);
                return;
            }
            // On the resonance lesson, the last remaining orb may only be
            // released inside the gold window so the lesson cannot be rushed
            // into a non-resonant win.
            if (this.tutStep == TUT_RESONANCE && this.remainingOrbs() <= 1 && !this.sim.leadRes(lane)) {
                this.tutHint(j);
                return;
            }
        }
        this.tapEmitter(j);
    }

    private tutHint(j: i32): void {
        this.tutHintT = 0.55;
        this.tutHintKind = 1;
        this.tutHintEm = j;
        this.playSource(this.srcUiClick, 0.3);
        this.sendHaptic(10);
    }

    // Tap emitter j (pointer or keyboard), with float text + event handling.
    private tapEmitter(j: i32): void {
        if (this.screen != SCREEN_PLAY) { return; }
        if (this.sim.state != STATE_PLAYING) { return; }
        let before = this.sim.score;
        let lane = this.pickCandidateLane(j);
        let dx = this.hud.emitterCX[j];
        let dy = this.hud.emitterCY[j] - 96.0;
        if (lane >= 0) {
            this.projectLaneLeadTo(lane);
            dx = this.leadDX[lane];
            dy = this.leadDY[lane];
        }
        let veiledBefore = this.sim.remainingKind(KIND_VEILED);
        let wildBefore = this.sim.remainingKind(KIND_WILDCARD);
        let absorbedBefore = this.sim.absorbed;
        this.sim.tapEmitter(j);
        let after = this.sim.score;
        let gained = after - before;
        let sfx = this.sim.sfx;
        if (gained > 0) {
            let fy = dy - (this.hud.portrait ? 54.0 : 34.0);
            let kind: i32 = sfx == 4 ? 1 : 0;
            this.spawnFloat("+" + gained.toString(), dx, fy, kind);
            if (sfx == 4) {
                let bx = this.hud.emitterCX[j];
                let by = this.hud.emitterCY[j] - (this.hud.portrait ? 108.0 : 88.0);
                this.spawnFloat("MANIFEST", bx, by, 1);
            }
            if (this.sim.lastResonant) {
                this.spawnFloat("RESONANT", dx, fy - (this.hud.portrait ? 42.0 : 34.0), 3);
            }
            // ECTO BURST is presented by the HUD banner (no duplicate float).
        } else if (sfx == 5) {
            let bx = this.hud.emitterCX[j];
            let by = this.hud.emitterCY[j] - (this.hud.portrait ? 100.0 : 84.0);
            this.spawnFloat("NO MATCH", bx, by, 2);
        }
        this.drainSimEvents();
        if (this.tutOn) {
            this.tutorialAfterTap(absorbedBefore, veiledBefore, wildBefore);
        }
    }

    // ---- tutorial state machine

    private tutIsCard(step: i32): bool {
        return step == TUT_WELCOME || step == TUT_CANDLES || step == TUT_MANIFEST || step == TUT_DONE;
    }

    private enterTutStep(step: i32): void {
        if (step > TUT_DONE) { step = TUT_DONE; }
        if (step == TUT_VEIL && this.sim.remainingKind(KIND_VEILED) <= 0) {
            step = TUT_MANIFEST;
        }
        if (step == TUT_WILDCARD && this.sim.remainingKind(KIND_WILDCARD) <= 0) {
            step = TUT_DONE;
        }
        this.tutStep = step;
        this.hud.tutStepSeen = step;
        this.hud.tutStepT = this.time;
        this.tutHintT = 0.0;
        this.tutHintKind = 0;
        this.tutHintEm = -1;
        if (step == TUT_TAP) {
            // The WELCOME card already held the sim; let the first spirit move
            // right away so an immediate tap is never swallowed.
            this.sim.startDelay = 0.0;
        }
        this.tutMarkAbsorbed = this.sim.absorbed;
        this.tutMarkCombo = this.sim.combo;
        this.tutMarkVeiled = this.sim.remainingKind(KIND_VEILED);
        this.tutMarkWild = this.sim.remainingKind(KIND_WILDCARD);
    }

    private tutAdvance(from: i32): void {
        this.enterTutStep(from + 1);
    }

    private tutorialAfterTap(absorbedBefore: i32, veiledBefore: i32, wildBefore: i32): void {
        if (!this.tutOn) { return; }
        if (this.sim.state == STATE_WON) {
            // Level cleared mid-tutorial: finish on the DONE card instead of
            // silently dropping the remaining steps.
            this.enterTutStep(TUT_DONE);
            return;
        }
        let step = this.tutStep;
        if (step == TUT_TAP) {
            if (this.sim.absorbed > absorbedBefore) {
                this.tutAdvance(step);
            }
        } else if (step == TUT_COMBO) {
            if (this.sim.absorbed > absorbedBefore && this.sim.combo > this.tutMarkCombo) {
                this.tutAdvance(step);
            }
        } else if (step == TUT_RESONANCE) {
            if (this.sim.absorbed > absorbedBefore && this.sim.lastResonant) {
                this.tutAdvance(step);
            }
        } else if (step == TUT_VEIL) {
            if (this.sim.remainingKind(KIND_VEILED) < this.tutMarkVeiled) {
                this.tutAdvance(step);
            }
        } else if (step == TUT_WILDCARD) {
            if (this.sim.remainingKind(KIND_WILDCARD) < this.tutMarkWild) {
                this.tutAdvance(step);
            }
        }
    }

    private dismissTutCard(): void {
        if (!this.tutOn) { return; }
        let step = this.tutStep;
        if (step == TUT_DONE) {
            this.finishTutorial();
            return;
        }
        this.playUi("click");
        this.sendHaptic(10);
        if (step == TUT_WELCOME) {
            this.enterTutStep(TUT_TAP);
        } else if (step == TUT_CANDLES) {
            this.enterTutStep(TUT_RESONANCE);
        } else if (step == TUT_MANIFEST) {
            this.enterTutStep(TUT_WILDCARD);
        }
    }

    private finishTutorial(): void {
        let replay = this.tutReplay;
        this.tutOn = false;
        this.tutReplay = false;
        this.tutHintT = 0.0;
        this.tutHintKind = 0;
        this.sim.practice = false;
        if (!this.tutorialDone) {
            this.tutorialDone = true;
            this.writeSave();
        }
        if (replay) {
            this.playUi("start");
            this.sendHaptic(10);
            this.screen = this.progMaxLevel > 1 ? SCREEN_LEVELS : SCREEN_TITLE;
            return;
        }
        this.sim.startDelay = 0.7;
        this.bannerT = 0.0;
        this.playUi("click");
        this.sendHaptic(10);
    }

    private skipTutorial(): void {
        if (!this.tutOn) { return; }
        let replay = this.tutReplay;
        this.tutOn = false;
        this.tutReplay = false;
        this.tutHintT = 0.0;
        this.tutHintKind = 0;
        this.tutHintEm = -1;
        this.sim.practice = false;
        if (!this.tutorialDone) {
            this.tutorialDone = true;
            this.writeSave();
        }
        if (replay) {
            this.screen = this.progMaxLevel > 1 ? SCREEN_LEVELS : SCREEN_TITLE;
            this.playUi("back");
            this.sendHaptic(10);
            return;
        }
        this.sim.startDelay = 0.8;
        this.playUi("click");
        this.sendHaptic(10);
    }

    // ---- input

    override pointerMove(event: PointerEvent): void {
        let px = <f64>event.position.x;
        let py = <f64>event.position.y;
        this.hud.setPointer(px, py);
        if (this.w > 0.0 && this.h > 0.0) {
            this.parTargetX = <f32>(px / this.w * 2.0 - 1.0);
            this.parTargetY = <f32>(1.0 - py / this.h * 2.0);
            if (this.parTargetX < -1.0) { this.parTargetX = -1.0; }
            if (this.parTargetX > 1.0) { this.parTargetX = 1.0; }
            if (this.parTargetY < -1.0) { this.parTargetY = -1.0; }
            if (this.parTargetY > 1.0) { this.parTargetY = 1.0; }
        }
        event.hit();
    }

    override pointerDown(event: PointerEvent): void {
        let px = <f64>event.position.x;
        let py = <f64>event.position.y;
        this.hud.setPointer(px, py);
        event.hit();
        if (!this.booted) { return; }
        this.ensureAmbient();
        if (this.w > 0.0 && this.h > 0.0) {
            this.parTargetX = <f32>(px / this.w * 2.0 - 1.0);
            this.parTargetY = <f32>(1.0 - py / this.h * 2.0);
        }

        if (this.screen == SCREEN_TITLE) {
            if (this.hud.muteRect.has(this.hud.pdx, this.hud.pdy)) {
                this.setMuted(!this.muted);
                this.playUi("click");
                this.sendHaptic(10);
                return;
            }
            if (this.hud.titleA.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("click");
                this.sendHaptic(10);
                if (!this.tutorialDone) {
                    this.startTutorial(false);
                } else {
                    let idx = this.progMaxLevel - 1;
                    if (idx < 0) { idx = 0; }
                    this.startLevel(idx);
                }
                return;
            }
            if (this.hud.titleB.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("click");
                this.sendHaptic(10);
                this.screen = SCREEN_LEVELS;
                return;
            }
        } else if (this.screen == SCREEN_LEVELS) {
            if (this.hud.backRect.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("back");
                this.sendHaptic(10);
                this.screen = SCREEN_TITLE;
                return;
            }
            let t = this.hud.tileAt();
            if (t >= 0 && t < this.progMaxLevel && t < LEVEL_COUNT) {
                this.playUi("click");
                this.sendHaptic(10);
                if (t == 0 && !this.tutorialDone) {
                    this.startTutorial(false);
                } else {
                    this.startLevel(t);
                }
            }
            return;
        } else if (this.screen == SCREEN_PLAY) {
            if (this.tutOn) {
                if (this.hitPad(this.hud.tutSkipRect.x, this.hud.tutSkipRect.y, this.hud.tutSkipRect.w, this.hud.tutSkipRect.h, 20.0)) {
                    this.skipTutorial();
                    return;
                }
                if (this.tutIsCard(this.tutStep)) {
                    if (this.hitPad(this.hud.tutBtnRect.x, this.hud.tutBtnRect.y, this.hud.tutBtnRect.w, this.hud.tutBtnRect.h, 14.0)) {
                        this.dismissTutCard();
                    }
                    return;
                }
            }
            let rt = this.resultT();
            if (rt >= 0.0) {
                this.handleResultTap();
                return;
            }
            if (this.sim.state == STATE_PLAYING) {
                if (this.hitPad(this.hud.pauseBtn.x, this.hud.pauseBtn.y, this.hud.pauseBtn.w, this.hud.pauseBtn.h, 18.0)) {
                    this.screen = SCREEN_PAUSE;
                    this.playUi("click");
                    this.sendHaptic(10);
                    return;
                }
                this.updateEmitterScreens();
                let j = this.hud.emitterAt();
                if (j >= 0) {
                    this.handleEmitterTap(j);
                }
            }
            return;
        } else if (this.screen == SCREEN_PAUSE) {
            if (this.hitPad(this.hud.pauseA.x, this.hud.pauseA.y, this.hud.pauseA.w, this.hud.pauseA.h, 5.0)) {
                this.screen = SCREEN_PLAY;
                this.playUi("click");
                this.sendHaptic(10);
            } else if (this.hitPad(this.hud.pauseB.x, this.hud.pauseB.y, this.hud.pauseB.w, this.hud.pauseB.h, 5.0)) {
                this.playUi("click");
                this.sendHaptic(10);
                if (this.tutOn) {
                    this.startTutorial(this.tutReplay);
                } else {
                    this.startLevel(this.sim.levelIndex);
                }
            } else if (this.hitPad(this.hud.pauseC.x, this.hud.pauseC.y, this.hud.pauseC.w, this.hud.pauseC.h, 5.0)) {
                this.playUi("click");
                this.sendHaptic(10);
                this.startTutorial(true);
            } else if (this.hitPad(this.hud.pauseD.x, this.hud.pauseD.y, this.hud.pauseD.w, this.hud.pauseD.h, 5.0)) {
                this.playUi("back");
                this.sendHaptic(10);
                this.tutOn = false;
                this.tutReplay = false;
                this.sim.practice = false;
                this.screen = SCREEN_LEVELS;
            } else if (this.hitPad(this.hud.pauseE.x, this.hud.pauseE.y, this.hud.pauseE.w, this.hud.pauseE.h, 5.0)) {
                this.setMuted(!this.muted);
                this.playUi("click");
                this.sendHaptic(10);
            }
            return;
        }
    }

    private handleResultTap(): void {
        let won = this.sim.state == STATE_WON;
        if (won) {
            if (this.hud.resultA.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("click");
                this.sendHaptic(10);
                if (this.sim.levelIndex + 1 < LEVEL_COUNT) {
                    this.startLevel(this.sim.levelIndex + 1);
                } else {
                    this.screen = SCREEN_LEVELS;
                }
                return;
            }
            if (this.hud.resultB.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("click");
                this.sendHaptic(10);
                this.startLevel(this.sim.levelIndex);
                return;
            }
            if (this.hud.resultC.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("back");
                this.sendHaptic(10);
                this.screen = SCREEN_LEVELS;
                return;
            }
        } else {
            if (this.hud.resultA.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("click");
                this.sendHaptic(10);
                this.startLevel(this.sim.levelIndex);
                return;
            }
            if (this.hud.resultB.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("back");
                this.sendHaptic(10);
                this.screen = SCREEN_LEVELS;
                return;
            }
        }
    }

    private handleKey(k: i32): void {
        this.ensureAmbient();
        if (k == 13) {
            this.setMuted(!this.muted);
            this.sendHaptic(10);
            return;
        }
        if (this.screen == SCREEN_TITLE) {
            if (k == 10) {
                this.playUi("click");
                this.sendHaptic(10);
                if (!this.tutorialDone) {
                    this.startTutorial(false);
                } else {
                    let idx = this.progMaxLevel - 1;
                    if (idx < 0) { idx = 0; }
                    this.startLevel(idx);
                }
            }
        } else if (this.screen == SCREEN_LEVELS) {
            if (k == 11 || k == 14) {
                this.playUi("back");
                this.sendHaptic(10);
                this.screen = SCREEN_TITLE;
            }
        } else if (this.screen == SCREEN_PLAY) {
            if (this.tutOn && k == 14) {
                this.skipTutorial();
                return;
            }
            if (this.tutOn && this.tutIsCard(this.tutStep)) {
                if (k == 10) {
                    this.dismissTutCard();
                }
                return;
            }
            let rt = this.resultT();
            if (rt >= 0.0) {
                if (k == 10) {
                    let won = this.sim.state == STATE_WON;
                    this.playUi("click");
                    this.sendHaptic(10);
                    if (won && this.sim.levelIndex + 1 < LEVEL_COUNT) {
                        this.startLevel(this.sim.levelIndex + 1);
                    } else if (won) {
                        this.screen = SCREEN_LEVELS;
                    } else {
                        this.startLevel(this.sim.levelIndex);
                    }
                } else if (k == 12) {
                    this.startLevel(this.sim.levelIndex);
                }
                return;
            }
            if (this.sim.state == STATE_PLAYING) {
                if (k >= 1 && k <= 5) {
                    this.handleEmitterTap(k - 1);
                } else if (k == 11) {
                    this.screen = SCREEN_PAUSE;
                    this.playUi("click");
                    this.sendHaptic(10);
                } else if (k == 12) {
                    if (this.tutOn) {
                        this.startTutorial(this.tutReplay);
                    } else {
                        this.startLevel(this.sim.levelIndex);
                    }
                }
            }
        } else if (this.screen == SCREEN_PAUSE) {
            if (k == 11 || k == 10) {
                this.screen = SCREEN_PLAY;
                this.playUi("click");
                this.sendHaptic(10);
            } else if (k == 12) {
                if (this.tutOn) {
                    this.startTutorial(this.tutReplay);
                } else {
                    this.startLevel(this.sim.levelIndex);
                }
            } else if (k == 14) {
                this.playUi("back");
                this.sendHaptic(10);
                this.tutOn = false;
                this.tutReplay = false;
                this.sim.practice = false;
                this.screen = SCREEN_LEVELS;
            }
        }
    }

    // ---- frame update

    override advance(seconds: f64): bool {
        let dt = seconds;
        if (dt < 0.0) { dt = 0.0; }
        if (dt > 0.1) { dt = 0.1; }
        this.time += dt;

        let vm = this.vm;
        if (vm != null && !this.booted) {
            let boot = vm.getString("boot");
            let str = "";
            if (boot != null) {
                let bp = boot!;
                str = bp.value;
            }
            this.loadSave(str);
            this.booted = true;
            let ready = vm.getBoolean("ready");
            if (ready != null) {
                let rp = ready!;
                rp.value = true;
            }
            this.startAmbient();
        }

        if (vm != null) {
            let kp = vm.getNumber("key");
            if (kp != null) {
                let kprop = kp!;
                let kv = <i32>kprop.value;
                if (kv != 0.0) {
                    kprop.value = 0.0;
                    this.handleKey(kv);
                }
            }
        }

        // Adaptive quality: step the 3D render scale down when the device
        // can't hold ~48 fps, and back up when there is headroom.
        this.fpsAcc += dt;
        this.fpsFrames += 1;
        if (this.fpsCooldown > 0.0) { this.fpsCooldown -= dt; }
        if (this.fpsAcc >= 1.5) {
            let fps = <f64>this.fpsFrames / this.fpsAcc;
            this.fpsAcc = 0.0;
            this.fpsFrames = 0;
            if (this.booted && this.time > 3.0 && this.fpsCooldown <= 0.0) {
                if (fps < 48.0 && this.gfx.quality > 0.56) {
                    this.gfx.setQuality(this.gfx.quality - 0.15);
                    this.fpsCooldown = 6.0;
                } else if (fps > 58.0 && this.gfx.quality < 1.0) {
                    this.gfx.setQuality(this.gfx.quality + 0.1);
                    this.fpsCooldown = 8.0;
                }
            }
        }

        // Ambient loop (10s clip): restart before the tail ends.
        if (!this.muted && this.ambientSound != null) {
            this.ambientTimer += dt;
            if (this.ambientTimer >= 9.85) {
                let s = this.ambientSound;
                if (s != null) {
                    let ss = s!;
                    ss.stop(0.0);
                }
                this.ambientSound = null;
                this.startAmbient();
            }
        }

        if (this.screen == SCREEN_TITLE || this.screen == SCREEN_LEVELS) {
            this.demoTime += <f32>dt;
            this.parTargetX = 0.22 * <f32>Math.sin(<f64>(this.demoTime * 0.35));
            this.parTargetY = 0.08 * <f32>Math.sin(<f64>(this.demoTime * 0.27 + 1.0));
        }

        // Smooth camera parallax.
        let pk = <f32>Math.min(1.0, <f64>dt * 3.4);
        this.parX += (this.parTargetX - this.parX) * pk;
        this.parY += (this.parTargetY - this.parY) * pk;

        if (this.screen == SCREEN_TITLE || this.screen == SCREEN_LEVELS) {
            this.zoomNow += (0.0 - this.zoomNow) * <f32>Math.min(1.0, <f64>dt * 2.0);
            return true;
        }

        if (this.screen == SCREEN_PLAY) {
            let tutCard = this.tutOn && this.tutIsCard(this.tutStep);
            if (!tutCard) {
                this.sim.tick(<f32>dt);
                this.drainSimEvents();
            }
            if (this.tutHintT > 0.0) {
                this.tutHintT -= dt;
                if (this.tutHintT <= 0.0) {
                    this.tutHintT = 0.0;
                    this.tutHintKind = 0;
                    this.tutHintEm = -1;
                }
            }
            // If the level is cleared while the tutorial is still on, route to
            // the DONE card; the result is held by resultT until it is dismissed.
            if (this.tutOn && this.sim.state == STATE_WON && this.tutStep != TUT_DONE) {
                this.enterTutStep(TUT_DONE);
            }
            if (this.bannerT > 0.0) {
                this.bannerT -= dt;
                if (this.bannerT < 0.0) { this.bannerT = 0.0; }
            }
            if (this.burstT > 0.0) {
                this.burstT -= dt;
                if (this.burstT < 0.0) { this.burstT = 0.0; }
            }
            this.comboPop = this.comboPop * <f64>Math.max(0.0, 1.0 - dt * 6.0);
            if (this.comboPop < 0.001) { this.comboPop = 0.0; }
            this.tickFloats(dt);

            // Rolling score display
            let target = <f64>this.sim.score;
            this.scoreShown += (target - this.scoreShown) * Math.min(1.0, dt * 14.0);
            if (Math.abs(target - this.scoreShown) < 0.6) { this.scoreShown = target; }

            // Combo pop
            if (this.sim.combo > this.lastComboSeen) {
                this.comboPop = 1.0;
            }
            this.lastComboSeen = this.sim.combo;

            // Ecto burst banner
            if (this.sim.burstCount > this.burstSeen) {
                this.burstSeen = this.sim.burstCount;
                this.burstT = 1.0;
            }

            // Win / lose presentation
            let rt = this.resultT();
            if (this.sim.state == STATE_WON && !this.resultHandled && !this.tutOn) {
                this.handleWinProgress();
            }
            if (rt >= 0.0 && this.sim.state == STATE_WON) {
                let stars = this.starsEarnedResult;
                for (let i = 0; i < stars; i++) {
                    let th = 0.18 + <f64>i * 0.26;
                    if (rt >= th && this.starsPlayed <= i) {
                        this.starsPlayed = i + 1;
                        this.playUi("star" + (i + 1).toString());
                        this.sendHaptic(10);
                    }
                }
            }

            // Camera dolly on win.
            let zt: f32 = this.sim.state == STATE_WON ? 0.55 : 0.0;
            this.zoomNow += (zt - this.zoomNow) * <f32>Math.min(1.0, <f64>dt * 2.0);
        }
        return true;
    }

    // ---- play view (HUD data)

    private fillLead(info: LeadInfo, lane: i32): void {
        info.on = false;
        if (this.sim.state != STATE_PLAYING) { return; }
        if (!this.sim.laneActive(lane) || this.leadHas[lane] == 0) { return; }
        let k = this.sim.leadKind(lane);
        if (k < 0) { return; }
        let kindCode: i32 = 0;
        if (k == KIND_WILDCARD) {
            kindCode = 3;
        } else if (k == KIND_VEILED) {
            kindCode = this.sim.leadCracked(lane) ? 2 : 1;
        }
        info.on = true;
        info.x = this.leadDX[lane];
        info.y = this.leadDY[lane];
        info.kind = kindCode;
        info.hue = this.sim.leadHue(lane);
        info.lane = lane;
        info.res = this.sim.leadRes(lane);
    }

    private fillTutorial(t: TutInfo): void {
        t.on = this.tutOn;
        t.step = this.tutStep;
        t.title = "";
        t.body = "";
        t.targets = 0;
        t.pointer = -1;
        t.button = "";
        t.hint = this.tutHintKind;
        t.hintT = this.tutHintT;
        t.hintEmitter = this.tutHintT > 0.0 ? this.tutHintEm : -1;
        t.pointerTappable = false;
        if (!this.tutOn) { return; }
        let step = this.tutStep;
        if (step == TUT_WELCOME) {
            t.title = "THE SÉANCE BEGINS";
            t.body = "Spirits circle the table, drawn toward the veil. Send each one home before it reaches the other side.";
            t.button = "BEGIN";
        } else if (step == TUT_CANDLES) {
            t.title = "THREE CANDLES";
            t.body = "If a spirit reaches the veil, a candle goes out. Lose all three and the séance ends.";
            t.button = "GOT IT";
        } else if (step == TUT_MANIFEST) {
            t.title = "MANIFEST";
            t.body = "Each vessel holds five spirits. Fill one to manifest a bonus and a burst of light.";
            t.button = "GOT IT";
        } else if (step == TUT_DONE) {
            t.title = "THE SÉANCE IS YOURS";
            t.body = "Fill vessels, chain combos, and chase Resonance for three stars.";
            t.button = "FINISH";
        } else {
            if (step == TUT_TAP) {
                t.title = "MATCH THE SPIRIT";
                t.body = "Tap the vessel that glows the same color as the lead spirit, before it reaches the veil.";
            } else if (step == TUT_COMBO) {
                t.title = "KEEP THE RHYTHM";
                t.body = "Chain matches to build your combo. Ten in a row summons an Ecto Burst that slows the spirits.";
            } else if (step == TUT_RESONANCE) {
                t.title = "RESONANT RELEASE";
                t.body = "Wait until the spirit near the veil burns gold, then absorb it for a 50% bonus. Don't let it cross.";
            } else if (step == TUT_VEIL) {
                t.title = "VEILED SPIRITS";
                t.body = "Some spirits wear a veil. Tap twice: crack the shell, then release the spirit.";
            } else if (step == TUT_WILDCARD) {
                t.title = "WILDCARD";
                t.body = "A wildcard spirit accepts any vessel. Send it wherever you like.";
            }
            if (step == TUT_WILDCARD) {
                t.targets = this.sim.activeMask;
            } else {
                // Target emitters = those matching any active lead.
                let targets = 0;
                let single = -1;
                let multi = false;
                let anyWild = false;
                for (let lane = 0; lane < 2; lane++) {
                    if (!this.sim.laneActive(lane)) { continue; }
                    let kd = this.sim.leadKind(lane);
                    if (kd == KIND_WILDCARD) {
                        anyWild = true;
                        targets |= this.sim.activeMask;
                    } else if (kd >= 0) {
                        let h = this.sim.leadHue(lane);
                        targets |= (1 << h);
                        if (single == -1 || single == h) {
                            single = h;
                        } else {
                            multi = true;
                        }
                    }
                }
                t.targets = targets;
                if (!anyWild && !multi && single >= 0) {
                    if (step == TUT_TAP || step == TUT_COMBO || step == TUT_VEIL) {
                        t.pointer = single;
                    }
                }
            }
            t.pointerTappable = false;
        }
        t.pointerTappable = t.button != "";
    }

    private fillPlayView(): void {
        let v = this.view;
        v.scoreShown = this.scoreShown;
        v.startBanner = this.bannerT;
        v.burstT = this.burstT;
        v.comboPop = this.comboPop;
        v.bestScore = this.bestShown;
        v.combo = this.sim.combo;
        this.fillLead(v.lead0, LANE_OUTER);
        this.fillLead(v.lead1, LANE_INNER);
        this.fillTutorial(v.tut);
    }

    // ---- draw

    override draw(renderer: Renderer): void {
        if (this.screen == SCREEN_TITLE || this.screen == SCREEN_LEVELS) {
            this.gfx.packDemo(this.demoTime, this.parX, this.parY);
        } else {
            this.gfx.pack(this.sim, this.parX, this.parY, this.sim.shake, this.zoomNow);
        }
        this.gfx.draw(renderer);

        // Camera state is final for this frame -> project HUD anchors.
        this.updateEmitterScreens();
        this.updateLeadScreens();
        if (this.screen != SCREEN_PLAY) {
            this.leadHas[0] = 0;
            this.leadHas[1] = 0;
        }

        let k = <f32>this.hud.k;
        renderer.save();
        renderer.transform(Mat2D.withScale(k, k));

        if (this.screen == SCREEN_TITLE) {
            this.hud.drawTitle(renderer, this.time, this.progMaxLevel, this.muted, this.progMaxLevel > 1);
        } else if (this.screen == SCREEN_LEVELS) {
            this.hud.drawLevels(renderer, this.time, this.progMaxLevel, this.progStars, LEVEL_COUNT);
        } else if (this.screen == SCREEN_PAUSE) {
            this.hud.drawPause(renderer, this.time, this.muted);
        } else if (this.screen == SCREEN_PLAY) {
            let rt = this.resultT();
            if (rt >= 0.0) {
                this.hud.drawResult(renderer, this.sim, this.time, rt, this.newBestFlag, this.oldBestResult, this.starsEarnedResult);
            } else {
                this.fillPlayView();
                this.hud.drawPlay(renderer, this.sim, this.time, this.view);
                for (let i = 0; i < FX_MAX; i++) {
                    if (this.fxOn[i] != 0) {
                        let t = this.fxT[i];
                        let d = this.fxDur[i];
                        let p = t / d;
                        let alpha = p > 0.55 ? 1.0 - (p - 0.55) / 0.45 : 1.0;
                        let appear = t < 0.12 ? t / 0.12 : 1.0;
                        let scale = 0.7 + 0.45 * appear - 0.15 * appear * appear + 0.15 * (1.0 - appear);
                        this.hud.drawFloating(renderer, this.fxStr[i], this.fxX[i], this.fxY[i], alpha, scale, this.fxKind[i]);
                    }
                }
            }
        }
        renderer.restore();
    }
}
