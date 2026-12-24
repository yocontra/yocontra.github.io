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
    ORB_Y,
    ORB_RADIUS,
    MODE_CAMPAIGN,
    MODE_DAILY,
    MODE_WEEKLY,
    MODE_ENDLESS,
    WEEKLY_MOD_NAMES,
    STATE_PLAYING,
    STATE_WON,
    STATE_LOST,
    BURST_READY,
} from "./sim";
import { RenderCore } from "./render";
import { DIFFICULTY_COUNT, DIFF_NORMAL, difficultyClamp } from "./difficulty";
import { Hud, PlayView, TutInfo, HomeState, ResultInfo } from "./hud";
import { LEVEL_COUNT, CHAPTER_COUNT, LEVELS_PER_CHAPTER } from "./levels";
import {
    PHOTO_COUNT,
    CENTERPIECE_COUNT,
    CURIO_COUNT,
    ACH_COUNT,
    PHOTO_NAMES,
    CENTERPIECE_NAMES,
    CURIO_NAMES,
    ACH_NAMES,
    STAT_LEVELS_CLEARED,
    STAT_STARS_ALL,
    STAT_THREE_STARS,
    STAT_CHAPTERS_COMPLETE,
    STAT_ABSORBED,
    STAT_MAX_COMBO,
    STAT_RESONANT,
    STAT_MANIFEST,
    STAT_WILD,
    STAT_VEILED,
    STAT_CURSED,
    STAT_DAILY_WINS,
    STAT_DAILY_STREAK,
    STAT_DAILY_BEST_STREAK,
    STAT_DAILY_BEST,
    STAT_WEEKLY_WINS,
    STAT_WEEKLY_BEST,
    STAT_ENDLESS_BEST,
    STAT_ENDLESS_ORBS,
    STAT_ENDLESS_RUNS,
    photoUnlockedFor,
    centerpieceUnlockedFor,
    curioUnlockedFor,
    achUnlockedFor,
} from "./collection";

const SCREEN_TITLE: i32 = 0;
const SCREEN_LEVELS: i32 = 1;
const SCREEN_PLAY: i32 = 2;
const SCREEN_PAUSE: i32 = 3;
const SCREEN_CHAPTERS: i32 = 4;
const SCREEN_ALBUM: i32 = 5;

const TOAST_MAX: i32 = 96;
const TOAST_DUR: f64 = 2.4;

// CLI fallback clock (UTC 2026-12-18); the web host supplies the real one.
const FALLBACK_DAY: i32 = 20805;
const FALLBACK_WEEK: i32 = 2972;

// Tutorial steps (interactive Zuma intro): WELCOME/AIM/MATCH/DONE.
const TUT_WELCOME: i32 = 0;
const TUT_AIM: i32 = 1;
const TUT_MATCH: i32 = 2;
const TUT_DONE: i32 = 3;

const FX_MAX: i32 = 12;
const RESULT_DELAY_WIN: f64 = 1.05;
const RESULT_DELAY_LOSE: f64 = 0.95;
const RESULT_TAP_LOCK: f64 = 1.16;

// Screen transition timing (dip-to-dark + focus ease). All transitions stay
// within ~180-260 ms end to end.
const TRANS_OUT_DUR: f64 = 0.10;
const TRANS_IN_DUR: f64 = 0.15;
const TRANS_FAST_OUT: f64 = 0.075;
const TRANS_FAST_IN: f64 = 0.125;

const TRANS_NONE: i32 = 0;
const TRANS_OUT: i32 = 1;
const TRANS_IN: i32 = 2;

// Deferred navigation actions executed at the dark midpoint of a transition.
const ACT_NONE: i32 = 0;
const ACT_SCREEN: i32 = 1;
const ACT_START_LEVEL: i32 = 2;
const ACT_START_DAILY: i32 = 3;
const ACT_START_WEEKLY: i32 = 4;
const ACT_START_ENDLESS: i32 = 5;
const ACT_START_TUTORIAL: i32 = 6;
const ACT_RESTART: i32 = 7;
const ACT_RESULT: i32 = 8;
const ACT_TUT_SKIP: i32 = 9;
const ACT_TUT_FINISH: i32 = 10;
const ACT_PAUSE_CHAPTERS: i32 = 11;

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
    muted: bool = false;
    difficulty: i32 = DIFF_NORMAL;
    hapticSeq: f64 = 0.0;
    cursorSent: f64 = -1.0;
    musicTrackSent: i32 = -1;
    musicMuteSent: i32 = -1;

    // Screen transition state (dip-to-dark fade + focus ease, input locked)
    transPhase: i32 = TRANS_NONE;
    transT: f64 = 0.0;
    transOutDur: f64 = TRANS_OUT_DUR;
    transInDur: f64 = TRANS_IN_DUR;
    pendingAct: i32 = ACT_NONE;
    pendingArg: i32 = 0;

    // Timed haptic sequencer (uses existing host codes 1..12 only)
    hapQueueT: StaticArray<f64> = new StaticArray<f64>(8);
    hapQueueCode: StaticArray<i32> = new StaticArray<i32>(8);

    // Progress
    progMaxLevel: i32 = 1;
    progStars: StaticArray<i32> = new StaticArray<i32>(300);
    progBest: StaticArray<i32> = new StaticArray<i32>(300);
    tutorialDone: bool = false;
    lastSave: string = "";
    levelChapter: i32 = 0;

    // Host clock (UTC day / week / label)
    dayNum: i32 = FALLBACK_DAY;
    weekNum: i32 = FALLBACK_WEEK;
    dayLabel: string = "DEC 18";

    // Save v3 progression
    dailyLastDay: i32 = 0;
    dailyStreak: i32 = 0;
    dailyBestStreak: i32 = 0;
    dailyBest: i32 = 0;
    dailyWins: i32 = 0;
    weeklyLastWeek: i32 = 0;
    weeklyBest: i32 = 0;
    weeklyWins: i32 = 0;
    endlessBest: i32 = 0;
    endlessOrbs: i32 = 0;
    endlessRuns: i32 = 0;
    absorbedAll: i32 = 0;
    maxComboAll: i32 = 0;
    resonantAll: i32 = 0;
    manifestAll: i32 = 0;
    wildAll: i32 = 0;
    veiledAll: i32 = 0;
    cursedAll: i32 = 0;
    savePos: i32 = 0;

    // Per-run stat counters (merged once at run completion)
    runAbsorbed: i32 = 0;
    runResonant: i32 = 0;
    runManifests: i32 = 0;
    runWild: i32 = 0;
    runVeiled: i32 = 0;
    runCursed: i32 = 0;

    // Derived collection stats
    stats: StaticArray<i32> = new StaticArray<i32>(20);
    chapStars: StaticArray<i32> = new StaticArray<i32>(12);
    chapCleared: StaticArray<i32> = new StaticArray<i32>(12);
    achSeen: StaticArray<i32> = new StaticArray<i32>(80);
    photoSeen: StaticArray<i32> = new StaticArray<i32>(60);
    cpSeen: StaticArray<i32> = new StaticArray<i32>(12);
    curioSeen: StaticArray<i32> = new StaticArray<i32>(24);

    // Album UI state
    albumTab: i32 = 0;
    albumPage: i32 = 0;
    albumDetail: i32 = -1;

    // Toast queue
    toastTitle: StaticArray<string> = new StaticArray<string>(TOAST_MAX);
    toastBody: StaticArray<string> = new StaticArray<string>(TOAST_MAX);
    toastCount: i32 = 0;
    toastHead: i32 = 0;
    toastActive: bool = false;
    toastT: f64 = 0.0;
    toastCur: i32 = -1;

    // HUD transient objects
    home: HomeState = new HomeState();
    resultInfo: ResultInfo = new ResultInfo();

    // Run presentation state
    bannerT: f64 = 0.0;
    burstT: f64 = 0.0;
    burstKind: i32 = 0;
    comboPop: f64 = 0.0;
    lastComboSeen: i32 = 0;
    burstSeen: i32 = 0;
    scoreShown: f64 = 0.0;
    bestShown: i32 = 0;
    resultHandled: bool = false;
    resultShown: bool = false;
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
    zoomVel: f32 = 0.0;
    zoomTarget: f32 = 0.0;
    shakeNow: f32 = 0.0;
    shakeVel: f32 = 0.0;
    extraShake: f32 = 0.0;
    camZoomOut: f32 = 0.0;
    camShakeOut: f32 = 0.0;
    urgeNow: f32 = 0.0;
    prevSimState: i32 = 0;
    ptrX: f32 = 0.0;
    ptrY: f32 = 0.0;
    scoreVel: f64 = 0.0;

    // Projected aim guide anchors (design units)
    aimSX: f64 = 0.0;
    aimSY: f64 = 0.0;
    aimEX: f64 = 0.0;
    aimEY: f64 = 0.0;
    heldR: f64 = 24.0;
    shotHX: f64 = 0.0;
    shotHY: f64 = 0.0;
    shotTX: f64 = 0.0;
    shotTY: f64 = 0.0;
    // VFX timers / world anchors
    seenShotsFired: i32 = 0;
    prevShotOn: bool = false;
    prevChainCount: i32 = 0;
    muzzleT: f64 = 0.0;
    muzzleHue: i32 = 0;
    impactT: f64 = 0.0;
    impactWX: f32 = 0.0;
    impactWZ: f32 = 0.0;
    impactHue: i32 = 0;
    impactX: f64 = 0.0;
    impactY: f64 = 0.0;
    popFxT: f64 = 0.0;
    popFxWX: f32 = 0.0;
    popFxWZ: f32 = 0.0;
    popFxHue: i32 = 0;
    popFxCount: i32 = 0;
    popX: f64 = 0.0;
    popY: f64 = 0.0;
    missX: f64 = 0.0;
    missY: f64 = 0.0;
    breachX: f64 = 0.0;
    breachY: f64 = 0.0;
    waveHeader: string = "";
    waveHeaderVal: i32 = -1;
    basinX: f64 = 0.0;
    basinY: f64 = 0.0;

    // Tutorial state machine
    tutOn: bool = false;
    tutStep: i32 = TUT_WELCOME;
    tutReplay: bool = false;
    tutMarkShots: i32 = 0;
    tutMarkHits: i32 = 0;
    tutMarkPops: i32 = 0;
    tutMarkAbsorbed: i32 = 0;
    tutSwapped: bool = false;
    tutAutoAim: bool = false;
    // Host-published pointer and accessibility capabilities.
    touchUI: bool = false;
    reduceMotion: bool = false;
    ptrTouchDown: bool = false;
    ptrTouchId: f64 = -1.0;
    ptrTouchX: f64 = 0.0;
    ptrTouchY: f64 = 0.0;
    autoPauseSeen: f64 = -1.0;

    // Run counter snapshots (merged into totals at run completion)
    seenAbsorbed: i32 = 0;
    seenWild: i32 = 0;
    seenVeiled: i32 = 0;
    seenCursed: i32 = 0;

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
    srcLaunch: AudioSource? = null;
    srcInsert: AudioSource? = null;
    srcSwap: AudioSource? = null;
    srcVeil: AudioSource? = null;
    srcDrain: AudioSource? = null;
    // Background score files lifted from Apparish's audio library: six
    // level tracks rotated by level/mode plus a dedicated menu loop.
    srcMusic: Array<AudioSource> = new Array<AudioSource>();
    bgSound: AudioSound? = null;
    bgTrack: i32 = -1;
    bgStartT: f64 = 0.0;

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
        for (let i = 0; i < 8; i++) { this.hapQueueT[i] = -1.0; }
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
        this.sim.setPathView(this.gfx.aspect());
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
        this.srcLaunch = context.audio("launch");
        this.srcInsert = context.audio("insert");
        this.srcSwap = context.audio("swap");
        this.srcVeil = context.audio("veil");
        this.srcDrain = context.audio("drain");
        let bgNames: Array<string> = [
            "bg_hollows",
            "bg_cathedral",
            "bg_waltz",
            "bg_apparish",
            "bg_gilded",
            "bg_checkpoint",
            "bg_seance",
        ];
        let bi = 0;
        while (bi < bgNames.length) {
            let src = context.audio(bgNames[bi]);
            if (src != null) { this.srcMusic.push(src!); }
            bi += 1;
        }
    }

    // Pick one of the Apparish tracks by level/mode. Menu screens use the
    // dedicated seance parlor loop; campaign levels rotate across all six
    // gameplay tracks so consecutive stages never share a score.
    private desiredMusicBank(): i32 {
        if (this.isMenuScreen()) { return 6; }
        if (this.sim.mode == MODE_CAMPAIGN) {
            let id = this.sim.levelIndex;
            return (id * 5 + (id / 7) + (id / 19)) % 6;
        }
        if (this.sim.mode == MODE_DAILY) { return this.dayNum % 6; }
        if (this.sim.mode == MODE_WEEKLY) { return (this.sim.weekMod + 2) % 6; }
        let wave = this.sim.absorbed / 10;
        return (wave + 1) % 6;
    }

    private updateMusic(): void {
        if (this.muted || this.srcMusic.length < 7) {
            if (this.bgSound != null) {
                this.bgSound!.stop(Audio.sampleRate() * 0.16);
                this.bgSound = null;
                this.bgTrack = -1;
            }
            return;
        }
        let want = this.desiredMusicBank();
        if (want < 0 || want >= 6) { want = 0; }
        if (this.bgSound == null || this.bgTrack != want) {
            if (this.bgSound != null) {
                this.bgSound!.stop(Audio.sampleRate() * 0.24);
                this.bgSound = null;
            }
            this.bgTrack = want;
            let snd = Audio.play(this.srcMusic[want]);
            if (snd != null) {
                let s = snd!;
                s.volume = 0.24;
                this.bgSound = s;
                this.bgStartT = this.time;
            }
            return;
        }
        let snd2 = this.bgSound!;
        // Loop the track when it completes; the guard avoids rapid retries
        // while the host audio device is still starting up.
        if (snd2.completed() && this.time - this.bgStartT > 1.0) {
            snd2.stop();
            let again = Audio.play(this.srcMusic[want]);
            if (again != null) {
                let s2 = again!;
                s2.volume = 0.24;
                this.bgSound = s2;
                this.bgStartT = this.time;
            }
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
        } else if (code == 9) {
            this.playSource(this.srcManifest, 1.0);
            this.playSource(this.srcCrack, 0.58);
            this.playSource(this.srcWild, 0.46);
        } else if (code == 10) {
            let idx = hue * 5 + tier;
            if (idx >= 0 && idx < this.hits.length) {
                let src = this.hits[idx];
                this.playSource(src, 0.95);
            }
        }
    }

    // ---- host bridge (view model)

    // Cursor contract with the web host: 0 = default, 1 = pointer (tappable
    // control), 2 = crosshair (aiming over the séance table in play). The host
    // writes this to canvas.style.cursor; every interactive rect is derived
    // from the same fields main.as hit-tests, so hover feedback cannot drift.
    private desiredCursor(): f64 {
        if (!this.booted || this.transPhase != TRANS_NONE) { return 0.0; }
        let x = this.hud.pdx;
        let y = this.hud.pdy;
        if (this.screen == SCREEN_TITLE) {
            let mutePad = this.hud.portrait ? 22.0 : (this.hud.compact ? 30.0 : 4.0);
        if (this.hitPad(this.hud.diffRect.x, this.hud.diffRect.y, this.hud.diffRect.w, this.hud.diffRect.h, 4.0)) { return 1.0; }
        if (this.hitPad(this.hud.muteRect.x, this.hud.muteRect.y, this.hud.muteRect.w, this.hud.muteRect.h, mutePad)) { return 1.0; }
        if (this.hud.titleA.has(x, y) || this.hud.titleB.has(x, y) || this.hud.titleC.has(x, y)
                || this.hud.titleD.has(x, y) || this.hud.titleE.has(x, y) || this.hud.titleF.has(x, y)) { return 1.0; }
            return 0.0;
        }
        if (this.screen == SCREEN_CHAPTERS) {
            if (this.hud.backRect.has(x, y)) { return 1.0; }
            let c = this.hud.chapterAt();
            if (c >= 0 && c < CHAPTER_COUNT && this.progMaxLevel > c * LEVELS_PER_CHAPTER) { return 1.0; }
            return 0.0;
        }
        if (this.screen == SCREEN_LEVELS) {
            if (this.hud.backRect.has(x, y)) { return 1.0; }
            let t = this.hud.tileAt();
            if (t >= 0 && t < LEVELS_PER_CHAPTER) {
                let idx = this.levelChapter * LEVELS_PER_CHAPTER + t;
                if (idx >= 0 && idx < this.progMaxLevel && idx < LEVEL_COUNT) { return 1.0; }
            }
            return 0.0;
        }
        if (this.screen == SCREEN_ALBUM) {
            if (this.albumDetail >= 0) { return 1.0; }
            if (this.hud.albumBackRect.has(x, y)) { return 1.0; }
            let tab = this.hud.albumTabAt();
            if (tab >= 0 && tab < 4) { return 1.0; }
            let pc = this.hud.albumPageCount(this.albumTab);
            if (this.hud.albumPrevRect.has(x, y) && this.albumPage > 0) { return 1.0; }
            if (this.hud.albumNextRect.has(x, y) && this.albumPage + 1 < pc) { return 1.0; }
            if (this.hud.albumItemAt() >= 0) { return 1.0; }
            return 0.0;
        }
        if (this.screen == SCREEN_PAUSE) {
            if (this.hitPad(this.hud.pauseDiffRect.x, this.hud.pauseDiffRect.y, this.hud.pauseDiffRect.w, this.hud.pauseDiffRect.h, 4.0)) { return 1.0; }
            if (this.hitPad(this.hud.pauseA.x, this.hud.pauseA.y, this.hud.pauseA.w, this.hud.pauseA.h, 5.0)
                || this.hitPad(this.hud.pauseB.x, this.hud.pauseB.y, this.hud.pauseB.w, this.hud.pauseB.h, 5.0)
                || this.hitPad(this.hud.pauseC.x, this.hud.pauseC.y, this.hud.pauseC.w, this.hud.pauseC.h, 5.0)
                || this.hitPad(this.hud.pauseD.x, this.hud.pauseD.y, this.hud.pauseD.w, this.hud.pauseD.h, 5.0)
                || this.hitPad(this.hud.pauseE.x, this.hud.pauseE.y, this.hud.pauseE.w, this.hud.pauseE.h, 5.0)) { return 1.0; }
            return 0.0;
        }
        if (this.screen == SCREEN_PLAY) {
            if (this.tutOn) {
                if (this.hitPad(this.hud.tutSkipRect.x, this.hud.tutSkipRect.y, this.hud.tutSkipRect.w, this.hud.tutSkipRect.h, 20.0)) { return 1.0; }
                if (this.tutIsCard(this.tutStep)) {
                    if (this.hitPad(this.hud.tutBtnRect.x, this.hud.tutBtnRect.y, this.hud.tutBtnRect.w, this.hud.tutBtnRect.h, 14.0)) { return 1.0; }
                    return 0.0;
                }
                if (this.tutGlassBlocked(x, y)) { return 0.0; }
            }
            let rt = this.resultT();
            if (rt >= 0.0) {
                if (rt < RESULT_TAP_LOCK) { return 0.0; }
                if ((this.resultInfo.btnA != "" && this.hud.resultA.has(x, y))
                    || (this.resultInfo.btnB != "" && this.hud.resultB.has(x, y))
                    || (this.resultInfo.btnC != "" && this.hud.resultC.has(x, y))) { return 1.0; }
                return 0.0;
            }
            if (this.sim.state == STATE_PLAYING) {
                if (this.hitPad(this.hud.pauseBtn.x, this.hud.pauseBtn.y, this.hud.pauseBtn.w, this.hud.pauseBtn.h, 18.0)
                    || (this.hud.swapRect.has(x, y) && this.sim.heldHue != this.sim.nextHue)
                    || this.hud.abilityRect.has(x, y)) { return 1.0; }
                if (this.hud.playDockRect.has(x, y)) { return 0.0; }
                return 2.0;
            }
            return 0.0;
        }
        return 0.0;
    }

    // Unique score id per context: campaign levels 0..299, tutorial 900,
    // menus 1000..1003, Daily 2000+, Weekly 3000+, Endless 4000+.
    private desiredMusicTrack(): i32 {
        if (this.screen == SCREEN_TITLE) { return 1000; }
        if (this.screen == SCREEN_CHAPTERS) { return 1001; }
        if (this.screen == SCREEN_LEVELS) { return 1002; }
        if (this.screen == SCREEN_ALBUM) { return 1003; }
        if (this.tutOn) { return 900; }
        let mode = this.sim.mode;
        if (mode == MODE_CAMPAIGN) { return this.clampI(this.sim.levelIndex, 0, LEVEL_COUNT - 1); }
        if (mode == MODE_DAILY) { return 2000 + (this.dayNum % 100000); }
        if (mode == MODE_WEEKLY) { return 3000 + (this.weekNum % 100000); }
        return 4000 + (this.endlessSeed() % 100000);
    }

    private updateHostBridge(vm: ViewModel): void {
        let cur = this.desiredCursor();
        if (cur != this.cursorSent) {
            let p = vm.getNumber("cursor");
            if (p != null) { let pp = p!; pp.value = cur; }
            this.cursorSent = cur;
        }
        let track = this.desiredMusicTrack();
        if (track != this.musicTrackSent) {
            let p = vm.getNumber("musicTrack");
            if (p != null) { let pp = p!; pp.value = <f64>track; }
            this.musicTrackSent = track;
        }
        let mute = this.muted ? 1 : 0;
        if (mute != this.musicMuteSent) {
            let p = vm.getNumber("musicMute");
            if (p != null) { let pp = p!; pp.value = <f64>mute; }
            this.musicMuteSent = mute;
        }
    }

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

    // Queue an extra haptic accent on top of the primary event pulse. Uses
    // only existing host codes (1..12); no new host vibration patterns needed.
    private queueHaptic(delay: f64, code: i32): void {
        if (code <= 0) { return; }
        for (let i = 0; i < 8; i++) {
            if (this.hapQueueT[i] < 0.0) {
                this.hapQueueT[i] = delay;
                this.hapQueueCode[i] = code;
                return;
            }
        }
        this.hapQueueT[7] = delay;
        this.hapQueueCode[7] = code;
    }

    private tickHaptics(dt: f64): void {
        for (let i = 0; i < 8; i++) {
            let t = this.hapQueueT[i];
            if (t >= 0.0) {
                t -= dt;
                if (t <= 0.0) {
                    let c = this.hapQueueCode[i];
                    this.hapQueueT[i] = -1.0;
                    if (c > 0) { this.sendHaptic(c); }
                } else {
                    this.hapQueueT[i] = t;
                }
            }
        }
    }

    // ---- transitions (dip-to-dark fade + subtle HUD focus ease)

    private beginTransition(act: i32, arg: i32, outDur: f64, inDur: f64): void {
        if (this.transPhase != TRANS_NONE) { return; }
        this.ptrTouchDown = false;
        this.pendingAct = act;
        this.pendingArg = arg;
        this.transOutDur = outDur;
        this.transInDur = inDur;
        this.transPhase = TRANS_OUT;
        this.transT = 0.0;
    }

    private tickTransition(dt: f64): void {
        if (this.transPhase == TRANS_NONE) { return; }
        this.transT += dt;
        if (this.transPhase == TRANS_OUT) {
            if (this.transT >= this.transOutDur) {
                let act = this.pendingAct;
                let arg = this.pendingArg;
                this.pendingAct = ACT_NONE;
                this.pendingArg = 0;
                this.applyPendingAction(act, arg);
                this.transPhase = TRANS_IN;
                this.transT = 0.0;
            }
        } else if (this.transPhase == TRANS_IN) {
            if (this.transT >= this.transInDur) {
                this.transPhase = TRANS_NONE;
                this.transT = 0.0;
            }
        }
    }

    private applyPendingAction(act: i32, arg: i32): void {
        if (act == ACT_SCREEN) {
            this.screen = arg;
        } else if (act == ACT_START_LEVEL) {
            this.startLevel(arg);
        } else if (act == ACT_START_DAILY) {
            this.startDaily();
        } else if (act == ACT_START_WEEKLY) {
            this.startWeekly();
        } else if (act == ACT_START_ENDLESS) {
            this.startEndless();
        } else if (act == ACT_START_TUTORIAL) {
            this.startTutorial(arg != 0);
        } else if (act == ACT_RESTART) {
            this.restartRun();
        } else if (act == ACT_RESULT) {
            this.resultAction(arg);
        } else if (act == ACT_TUT_SKIP) {
            this.doSkipTutorial();
        } else if (act == ACT_TUT_FINISH) {
            this.doFinishTutorial();
        } else if (act == ACT_PAUSE_CHAPTERS) {
            this.tutOn = false;
            this.tutReplay = false;
            this.sim.practice = false;
            if (this.sim.mode == MODE_CAMPAIGN) {
                this.levelChapter = this.clampI(this.sim.levelIndex / LEVELS_PER_CHAPTER, 0, CHAPTER_COUNT - 1);
            }
            this.screen = SCREEN_CHAPTERS;
        }
    }

    // Fade multiplier for the whole frame (1 = visible, 0 = dark midpoint).
    private transAlpha(): f64 {
        if (this.transPhase == TRANS_NONE) { return 1.0; }
        if (this.transPhase == TRANS_OUT) {
            let p = this.transOutDur > 0.0 ? this.transT / this.transOutDur : 1.0;
            return 1.0 - smooth01(p);
        }
        let p = this.transInDur > 0.0 ? this.transT / this.transInDur : 1.0;
        return easeOutCubic01(p);
    }

    // Subtle HUD focus ease paired with the fade (1.6% push, continuous at midpoint).
    private transScale(): f64 {
        if (this.transPhase == TRANS_NONE) { return 1.0; }
        if (this.transPhase == TRANS_OUT) {
            let p = this.transOutDur > 0.0 ? this.transT / this.transOutDur : 1.0;
            return 1.0 + 0.016 * smooth01(p);
        }
        let p = this.transInDur > 0.0 ? this.transT / this.transInDur : 1.0;
        return 1.0 + 0.016 * (1.0 - easeOutCubic01(p));
    }

    // ---- save v4 (difficulty added to SS3 format)
    // SS4:<22 int fields>:<300 stars>:<300 comma bests>:<difficulty>
    // Also migrates legacy SS2 / SS1 saves (chapter-1 progress only).

    private pos(v: i32): i32 {
        return v < 0 ? 0 : v;
    }

    private clampI(v: i32, lo: i32, hi: i32): i32 {
        if (v < lo) { return lo; }
        if (v > hi) { return hi; }
        return v;
    }

    private resetSaveState(): void {
        this.progMaxLevel = 1;
        this.muted = false;
        this.difficulty = DIFF_NORMAL;
        this.tutorialDone = false;
        this.dailyLastDay = 0;
        this.dailyStreak = 0;
        this.dailyBestStreak = 0;
        this.dailyBest = 0;
        this.dailyWins = 0;
        this.weeklyLastWeek = 0;
        this.weeklyBest = 0;
        this.weeklyWins = 0;
        this.endlessBest = 0;
        this.endlessOrbs = 0;
        this.endlessRuns = 0;
        this.absorbedAll = 0;
        this.maxComboAll = 0;
        this.resonantAll = 0;
        this.manifestAll = 0;
        this.wildAll = 0;
        this.veiledAll = 0;
        this.cursedAll = 0;
        for (let i = 0; i < LEVEL_COUNT; i++) {
            this.progStars[i] = 0;
            this.progBest[i] = 0;
        }
    }

    private nextSaveInt(s: string): i32 {
        let len = s.length;
        let p = this.savePos;
        let start = p;
        while (p < len && s.charCodeAt(p) != 58) { p++; }
        let v = 0;
        if (p > start) {
            v = I32.parseInt(s.substring(start, p));
        }
        if (p < len && s.charCodeAt(p) == 58) { p++; }
        this.savePos = p;
        return v;
    }

    private loadLegacy(str: string, hasTut: bool): void {
        this.savePos = 4;
        this.progMaxLevel = this.clampI(this.nextSaveInt(str), 1, LEVEL_COUNT);
        this.muted = this.nextSaveInt(str) == 1;
        this.tutorialDone = hasTut ? this.nextSaveInt(str) == 1 : true;
        let len = str.length;
        let p = this.savePos;
        for (let i = 0; i < LEVELS_PER_CHAPTER; i++) {
            if (p < len) {
                let ch = str.charCodeAt(p);
                p++;
                if (ch >= 48 && ch <= 51) { this.progStars[i] = ch - 48; }
            }
        }
        if (p < len && str.charCodeAt(p) == 58) { p++; }
        for (let i = 0; i < LEVELS_PER_CHAPTER; i++) {
            if (p >= len) { break; }
            let s2 = p;
            while (p < len && str.charCodeAt(p) != 44) { p++; }
            if (p > s2) {
                this.progBest[i] = this.pos(I32.parseInt(str.substring(s2, p)));
            }
            if (p < len && str.charCodeAt(p) == 44) { p++; }
        }
    }

    private loadSave(str: string): void {
        this.resetSaveState();
        let len = str.length;
        if (len < 6) { return; }
        let ver = str.substring(0, 3);
        if (ver == "SS1") {
            this.loadLegacy(str, false);
        } else if (ver == "SS2") {
            this.loadLegacy(str, true);
        } else if (ver == "SS3" || ver == "SS4") {
            this.savePos = 4;
            this.progMaxLevel = this.clampI(this.nextSaveInt(str), 1, LEVEL_COUNT);
            this.muted = this.nextSaveInt(str) == 1;
            this.tutorialDone = this.nextSaveInt(str) == 1;
            this.dailyLastDay = this.pos(this.nextSaveInt(str));
            this.dailyStreak = this.pos(this.nextSaveInt(str));
            this.dailyBestStreak = this.pos(this.nextSaveInt(str));
            this.dailyBest = this.pos(this.nextSaveInt(str));
            this.dailyWins = this.pos(this.nextSaveInt(str));
            this.weeklyLastWeek = this.pos(this.nextSaveInt(str));
            this.weeklyBest = this.pos(this.nextSaveInt(str));
            this.weeklyWins = this.pos(this.nextSaveInt(str));
            this.endlessBest = this.pos(this.nextSaveInt(str));
            this.endlessOrbs = this.pos(this.nextSaveInt(str));
            this.endlessRuns = this.pos(this.nextSaveInt(str));
            this.absorbedAll = this.pos(this.nextSaveInt(str));
            this.maxComboAll = this.pos(this.nextSaveInt(str));
            this.resonantAll = this.pos(this.nextSaveInt(str));
            this.manifestAll = this.pos(this.nextSaveInt(str));
            this.wildAll = this.pos(this.nextSaveInt(str));
            this.veiledAll = this.pos(this.nextSaveInt(str));
            this.cursedAll = this.pos(this.nextSaveInt(str));
            let p = this.savePos;
            for (let i = 0; i < LEVEL_COUNT; i++) {
                if (p < len) {
                    let ch = str.charCodeAt(p);
                    p++;
                    if (ch >= 48 && ch <= 51) { this.progStars[i] = ch - 48; }
                }
            }
            if (p < len && str.charCodeAt(p) == 58) { p++; }
            for (let i = 0; i < LEVEL_COUNT; i++) {
                if (p >= len) { break; }
                let s2 = p;
                while (p < len && str.charCodeAt(p) != 44) { p++; }
                if (p > s2) {
                    this.progBest[i] = this.pos(I32.parseInt(str.substring(s2, p)));
                }
                if (p < len && str.charCodeAt(p) == 44) { p++; }
            }
            if (ver == "SS4") {
                this.savePos = p;
                if (p < len && str.charCodeAt(p) == 58) { this.savePos = p + 1; }
                this.difficulty = difficultyClamp(this.nextSaveInt(str));
            }
        } else {
            return;
        }
        if (this.progMaxLevel < 1) { this.progMaxLevel = 1; }
        if (this.progMaxLevel > LEVEL_COUNT) { this.progMaxLevel = LEVEL_COUNT; }
        this.levelChapter = this.clampI((this.progMaxLevel - 1) / LEVELS_PER_CHAPTER, 0, CHAPTER_COUNT - 1);
        this.sim.setDifficulty(this.difficulty);
    }

    private writeSave(): void {
        if (!this.booted) { return; }
        let vm = this.vm;
        if (vm == null) { return; }
        let prop = vm.getString("save");
        if (prop == null) { return; }
        let out = "SS4:" + this.progMaxLevel.toString()
            + ":" + (this.muted ? "1" : "0")
            + ":" + (this.tutorialDone ? "1" : "0")
            + ":" + this.dailyLastDay.toString()
            + ":" + this.dailyStreak.toString()
            + ":" + this.dailyBestStreak.toString()
            + ":" + this.dailyBest.toString()
            + ":" + this.dailyWins.toString()
            + ":" + this.weeklyLastWeek.toString()
            + ":" + this.weeklyBest.toString()
            + ":" + this.weeklyWins.toString()
            + ":" + this.endlessBest.toString()
            + ":" + this.endlessOrbs.toString()
            + ":" + this.endlessRuns.toString()
            + ":" + this.absorbedAll.toString()
            + ":" + this.maxComboAll.toString()
            + ":" + this.resonantAll.toString()
            + ":" + this.manifestAll.toString()
            + ":" + this.wildAll.toString()
            + ":" + this.veiledAll.toString()
            + ":" + this.cursedAll.toString()
            + ":";
        for (let i = 0; i < LEVEL_COUNT; i++) {
            out = out + this.progStars[i].toString();
        }
        out = out + ":";
        for (let i = 0; i < LEVEL_COUNT; i++) {
            if (i > 0) { out = out + ","; }
            out = out + this.progBest[i].toString();
        }
        out = out + ":" + this.difficulty.toString();
        if (out != this.lastSave) {
            this.lastSave = out;
            let p = prop!;
            p.value = out;
        }
    }

    private setMuted(m: bool): void {
        if (this.muted == m) { return; }
        this.muted = m;
        this.writeSave();
    }

    private cycleDifficulty(): void {
        let next = difficultyClamp((this.difficulty + 1) % DIFFICULTY_COUNT);
        if (!this.sim.setDifficulty(next, this.screen == SCREEN_PAUSE)) {
            this.playUi("back");
            this.sendHaptic(7);
            return;
        }
        this.difficulty = this.sim.difficulty;
        this.playUi("click");
        this.sendHaptic(10);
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
        // Big reward pops lift faster; a loss/NO MATCH note sinks gently.
        this.fxVy[slot] = kind == 2 ? 34.0 : (kind == 1 ? -175.0 : (kind == 3 ? -160.0 : -148.0));
        this.fxT[slot] = 0.0;
        this.fxDur[slot] = kind == 1 ? 1.1 : (kind == 3 ? 0.95 : 0.82);
        this.fxKind[slot] = kind;
        this.fxStr[slot] = text;
    }

    private clearFloats(): void {
        for (let i = 0; i < FX_MAX; i++) {
            this.fxOn[i] = 0;
        }
    }

    private tickFloats(dt: f64): void {
        let damp = Math.exp(-dt * 4.0);
        for (let i = 0; i < FX_MAX; i++) {
            if (this.fxOn[i] != 0) {
                this.fxT[i] += dt;
                this.fxVy[i] *= damp;
                this.fxY[i] += this.fxVy[i] * dt;
                if (this.fxT[i] >= this.fxDur[i]) {
                    this.fxOn[i] = 0;
                }
            }
        }
    }

    // ---- 3D projections (design-space overlay anchors)

    // Pointer/touch aim: cast the pointer ray through the packed camera onto
    // the orb plane and hand the table point to the sim.
    private aimFromPointer(px: f64, py: f64): void {
        this.tutAutoAim = false;
        if (this.w <= 0.0 || this.h <= 0.0) { return; }
        let uvx = <f32>(px / this.w);
        let uvy = <f32>(py / this.h);
        if (this.gfx.screenToPlane(uvx, uvy, ORB_Y)) {
            this.sim.aimAt(this.gfx.planeX, this.gfx.planeZ);
        }
    }

    // Requires the current frame's camera state in gfx (packed in draw()).
    private updateAimScreens(): void {
        let aspect = this.gfx.aspect();
        let sim = this.sim;
        this.gfx.project(sim.shooterX, sim.shooterY, sim.shooterZ, aspect);
        this.aimSX = this.hud.designX(<f64>this.gfx.px);
        this.aimSY = this.hud.designY(<f64>this.gfx.py);
        // held orb screen radius from world-radius projection
        this.gfx.project(sim.shooterX + ORB_RADIUS, sim.shooterY, sim.shooterZ, aspect);
        let hr1 = Math.abs(this.hud.designX(<f64>this.gfx.px) - this.aimSX);
        this.gfx.project(sim.shooterX, sim.shooterY, sim.shooterZ + ORB_RADIUS, aspect);
        let hdx = this.hud.designX(<f64>this.gfx.px) - this.aimSX;
        let hdy = this.hud.designY(<f64>this.gfx.py) - this.aimSY;
        let hr2 = Math.sqrt(hdx * hdx + hdy * hdy);
        this.heldR = (hr1 + hr2) * 0.5;
        if (this.heldR < 10.0) { this.heldR = 22.0; }
        this.gfx.project(sim.guideX, ORB_Y, sim.guideZ, aspect);
        this.aimEX = this.hud.designX(<f64>this.gfx.px);
        this.aimEY = this.hud.designY(<f64>this.gfx.py);
        // Live shot comet trail endpoints
        if (sim.shotActive && sim.state == STATE_PLAYING) {
            let sy = sim.shotY;
            this.gfx.project(sim.shotX, sy, sim.shotZ, aspect);
            this.shotHX = this.hud.designX(<f64>this.gfx.px);
            this.shotHY = this.hud.designY(<f64>this.gfx.py);
            this.gfx.project(sim.shotX - sim.shotVX * 0.11, sy, sim.shotZ - sim.shotVZ * 0.11, aspect);
            this.shotTX = this.hud.designX(<f64>this.gfx.px);
            this.shotTY = this.hud.designY(<f64>this.gfx.py);
        }
        // Impact / pop burst anchors
        if (this.impactT > 0.0) {
            this.gfx.project(this.impactWX, ORB_Y, this.impactWZ, aspect);
            this.impactX = this.hud.designX(<f64>this.gfx.px);
            this.impactY = this.hud.designY(<f64>this.gfx.py);
        }
        if (this.popFxT > 0.0) {
            this.gfx.project(this.popFxWX, ORB_Y, this.popFxWZ, aspect);
            this.popX = this.hud.designX(<f64>this.gfx.px);
            this.popY = this.hud.designY(<f64>this.gfx.py);
        }
        if (sim.missFxT > 0.0) {
            this.gfx.project(sim.missFxX, ORB_Y, sim.missFxZ, aspect);
            this.missX = this.hud.designX(<f64>this.gfx.px);
            this.missY = this.hud.designY(<f64>this.gfx.py);
        }
        if (sim.breachFxT > 0.0) {
            this.gfx.project(sim.breachFxX, ORB_Y, sim.breachFxZ, aspect);
            this.breachX = this.hud.designX(<f64>this.gfx.px);
            this.breachY = this.hud.designY(<f64>this.gfx.py);
        }
        let basinEnd = sim.pathLength();
        this.gfx.project(sim.pathPointX(basinEnd), ORB_Y, sim.pathPointZ(basinEnd), aspect);
        this.basinX = this.hud.designX(<f64>this.gfx.px);
        this.basinY = this.hud.designY(<f64>this.gfx.py);
    }

    // ---- game flow

    private resetRunPresentation(): void {
        this.bannerT = 1.1;
        this.burstT = 0.0;
        this.burstKind = 0;
        this.comboPop = 0.0;
        this.lastComboSeen = 0;
        this.burstSeen = 0;
        this.scoreShown = 0.0;
        this.scoreVel = 0.0;
        this.resultHandled = false;
        this.resultShown = false;
        this.newBestFlag = false;
        this.starsEarnedResult = 0;
        this.starsPlayed = 0;
        this.seenShotsFired = this.sim.shotsFired;
        this.prevShotOn = this.sim.shotActive;
        this.prevChainCount = this.sim.chainCount;
        this.muzzleT = 0.0;
        this.impactT = 0.0;
        this.popFxT = 0.0;
        // Ease into play framing from a slightly wide establishing view.
        this.zoomNow = -0.65;
        this.zoomVel = 0.0;
        this.zoomTarget = 0.0;
        this.shakeNow = 0.0;
        this.shakeVel = 0.0;
        this.extraShake = 0.0;
        this.urgeNow = 0.0;
        this.prevSimState = STATE_PLAYING;
        this.runAbsorbed = 0;
        this.runResonant = 0;
        this.runManifests = 0;
        this.runWild = 0;
        this.runVeiled = 0;
        this.runCursed = 0;
        this.seenAbsorbed = this.sim.absorbed;
        this.seenWild = this.sim.poppedWild;
        this.seenVeiled = this.sim.poppedVeiled;
        this.seenCursed = this.sim.poppedCursed;
        this.clearFloats();
    }

    private startLevel(index: i32): void {
        let idx = index;
        if (idx < 0) { idx = 0; }
        if (idx >= LEVEL_COUNT) { idx = LEVEL_COUNT - 1; }
        this.ptrTouchDown = false;
        this.ptrTouchId = -1.0;
        this.tutOn = false;
        this.tutReplay = false;
        this.sim.loadLevel(idx);
        this.sim.practice = false;
        this.levelChapter = this.clampI(idx / LEVELS_PER_CHAPTER, 0, CHAPTER_COUNT - 1);
        this.bestShown = this.progBest[idx];
        this.oldBestResult = this.progBest[idx];
        this.resetRunPresentation();
        this.screen = SCREEN_PLAY;
        this.playUi("start");
    }

    // ---- v3 modes + derived collection state

    private dailySeed(): i32 {
        return (this.dayNum * 7919 + 1013) % 2147483647;
    }

    private weeklySeed(): i32 {
        return (this.weekNum * 7919 + 3037) % 2147483647;
    }

    private endlessSeed(): i32 {
        return (this.dayNum * 7919 + (this.endlessRuns % 997) * 104729 + 101) % 2147483647;
    }

    private weeklyBestCur(): i32 {
        return this.weeklyLastWeek == this.weekNum ? this.weeklyBest : 0;
    }

    private effectiveDailyStreak(): i32 {
        if (this.dailyLastDay == this.dayNum || this.dailyLastDay == this.dayNum - 1) {
            return this.dailyStreak;
        }
        return 0;
    }

    private startDaily(): void {
        this.tutOn = false;
        this.tutReplay = false;
        this.sim.startDaily(this.dailySeed());
        this.sim.practice = false;
        this.bestShown = this.dailyBest;
        this.oldBestResult = this.dailyBest;
        this.resetRunPresentation();
        this.screen = SCREEN_PLAY;
        this.playUi("start");
    }

    private startWeekly(): void {
        this.tutOn = false;
        this.tutReplay = false;
        this.sim.startWeekly(this.weeklySeed());
        this.sim.practice = false;
        this.bestShown = this.weeklyBestCur();
        this.oldBestResult = this.bestShown;
        this.resetRunPresentation();
        this.screen = SCREEN_PLAY;
        this.playUi("start");
    }

    private startEndless(): void {
        this.tutOn = false;
        this.tutReplay = false;
        this.sim.startEndless(this.endlessSeed());
        this.sim.practice = false;
        this.bestShown = this.endlessBest;
        this.oldBestResult = this.endlessBest;
        this.resetRunPresentation();
        this.screen = SCREEN_PLAY;
        this.playUi("start");
    }

    private restartRun(): void {
        if (this.tutOn) {
            this.startTutorial(this.tutReplay);
            return;
        }
        if (this.sim.mode == MODE_DAILY) {
            this.startDaily();
        } else if (this.sim.mode == MODE_WEEKLY) {
            this.startWeekly();
        } else if (this.sim.mode == MODE_ENDLESS) {
            this.startEndless();
        } else {
            this.startLevel(this.sim.levelIndex);
        }
    }

    private rebuildStats(): void {
        let cleared = 0;
        let totalStars = 0;
        let three = 0;
        let chaptersDone = 0;
        for (let i = 0; i < LEVEL_COUNT; i++) {
            if (this.progStars[i] > 0) { cleared += 1; }
            totalStars += this.progStars[i];
            if (this.progStars[i] == 3) { three += 1; }
        }
        for (let c = 0; c < CHAPTER_COUNT; c++) {
            let n = 0;
            let st = 0;
            let base = c * LEVELS_PER_CHAPTER;
            for (let i = 0; i < LEVELS_PER_CHAPTER; i++) {
                let s = this.progStars[base + i];
                if (s > 0) { n += 1; }
                st += s;
            }
            this.chapStars[c] = st;
            this.chapCleared[c] = n;
            if (n >= LEVELS_PER_CHAPTER) { chaptersDone += 1; }
        }
        this.stats[STAT_LEVELS_CLEARED] = cleared;
        this.stats[STAT_STARS_ALL] = totalStars;
        this.stats[STAT_THREE_STARS] = three;
        this.stats[STAT_CHAPTERS_COMPLETE] = chaptersDone;
        this.stats[STAT_ABSORBED] = this.absorbedAll;
        this.stats[STAT_MAX_COMBO] = this.maxComboAll;
        this.stats[STAT_RESONANT] = this.resonantAll;
        this.stats[STAT_MANIFEST] = this.manifestAll;
        this.stats[STAT_WILD] = this.wildAll;
        this.stats[STAT_VEILED] = this.veiledAll;
        this.stats[STAT_CURSED] = this.cursedAll;
        this.stats[STAT_DAILY_WINS] = this.dailyWins;
        this.stats[STAT_DAILY_STREAK] = this.effectiveDailyStreak();
        this.stats[STAT_DAILY_BEST_STREAK] = this.dailyBestStreak;
        this.stats[STAT_DAILY_BEST] = this.dailyBest;
        this.stats[STAT_WEEKLY_WINS] = this.weeklyWins;
        this.stats[STAT_WEEKLY_BEST] = this.weeklyBestCur();
        this.stats[STAT_ENDLESS_BEST] = this.endlessBest;
        this.stats[STAT_ENDLESS_ORBS] = this.endlessOrbs;
        this.stats[STAT_ENDLESS_RUNS] = this.endlessRuns;
        this.hud.setCollection(this.stats, this.chapStars, this.chapCleared);
    }

    private initSeen(): void {
        for (let i = 0; i < ACH_COUNT; i++) {
            this.achSeen[i] = achUnlockedFor(this.stats, i) ? 1 : 0;
        }
        for (let i = 0; i < CENTERPIECE_COUNT; i++) {
            this.cpSeen[i] = centerpieceUnlockedFor(this.chapCleared, i) ? 1 : 0;
        }
        for (let i = 0; i < PHOTO_COUNT; i++) {
            this.photoSeen[i] = photoUnlockedFor(this.chapStars, i) ? 1 : 0;
        }
        for (let i = 0; i < CURIO_COUNT; i++) {
            this.curioSeen[i] = curioUnlockedFor(this.stats, i) ? 1 : 0;
        }
    }

    private enqueueToast(title: string, body: string): void {
        if (this.toastCount >= TOAST_MAX) { return; }
        let idx = this.toastCount;
        this.toastTitle[idx] = title;
        this.toastBody[idx] = body;
        this.toastCount += 1;
    }

    private checkUnlocks(): void {
        for (let i = 0; i < ACH_COUNT; i++) {
            if (this.achSeen[i] == 0 && achUnlockedFor(this.stats, i)) {
                this.achSeen[i] = 1;
                this.enqueueToast("ACHIEVEMENT", ACH_NAMES[i]);
            }
        }
        for (let i = 0; i < CENTERPIECE_COUNT; i++) {
            if (this.cpSeen[i] == 0 && centerpieceUnlockedFor(this.chapCleared, i)) {
                this.cpSeen[i] = 1;
                this.enqueueToast("CENTERPIECE UNLOCKED", CENTERPIECE_NAMES[i]);
            }
        }
        for (let i = 0; i < PHOTO_COUNT; i++) {
            if (this.photoSeen[i] == 0 && photoUnlockedFor(this.chapStars, i)) {
                this.photoSeen[i] = 1;
                this.enqueueToast("SPIRIT PHOTOGRAPH", PHOTO_NAMES[i]);
            }
        }
        for (let i = 0; i < CURIO_COUNT; i++) {
            if (this.curioSeen[i] == 0 && curioUnlockedFor(this.stats, i)) {
                this.curioSeen[i] = 1;
                this.enqueueToast("CURIO", CURIO_NAMES[i]);
            }
        }
    }

    private tickToasts(dt: f64): void {
        if (this.toastActive) {
            this.toastT += dt;
            if (this.toastT >= TOAST_DUR) {
                this.toastActive = false;
                this.toastT = 0.0;
            }
        }
        if (!this.toastActive && this.toastHead < this.toastCount) {
            this.toastCur = this.toastHead;
            this.toastHead += 1;
            this.toastActive = true;
            this.toastT = 0.0;
            this.playUi("star2");
            this.sendHaptic(10);
            this.queueHaptic(0.12, 1);
        }
        if (!this.toastActive && this.toastHead >= this.toastCount) {
            if (this.toastCount > 0) {
                this.toastHead = 0;
                this.toastCount = 0;
                this.toastCur = -1;
            }
        }
    }

    private startTutorial(replay: bool): void {
        this.sim.loadLevel(0);
        this.sim.practice = true;
        this.sim.setupTutorialChain();
        this.tutOn = true;
        this.tutReplay = replay;
        this.bestShown = this.progBest[0];
        this.oldBestResult = this.progBest[0];
        this.resetRunPresentation();
        this.enterTutStep(TUT_WELCOME);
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

    private handleRunProgress(): void {
        this.resultHandled = true;
        let mode = this.sim.mode;
        let won = this.sim.state == STATE_WON;
        let score = this.sim.score;
        // Merge per-run counters once (win or lose).
        this.absorbedAll += this.runAbsorbed;
        if (this.sim.maxCombo > this.maxComboAll) { this.maxComboAll = this.sim.maxCombo; }
        this.resonantAll += this.runResonant;
        this.manifestAll += this.runManifests;
        this.wildAll += this.runWild;
        this.veiledAll += this.runVeiled;
        this.cursedAll += this.runCursed;
        this.newBestFlag = false;
        this.starsEarnedResult = 0;
        if (mode == MODE_CAMPAIGN) {
            let idx = this.sim.levelIndex;
            if (idx >= 0 && idx < LEVEL_COUNT) {
                this.oldBestResult = this.progBest[idx];
                if (won) {
                    this.newBestFlag = score > this.progBest[idx];
                    if (score > this.progBest[idx]) { this.progBest[idx] = score; }
                    let stars = this.sim.starsEarned();
                    if (stars > this.progStars[idx]) { this.progStars[idx] = stars; }
                    if (idx + 2 > this.progMaxLevel && idx + 2 <= LEVEL_COUNT) {
                        this.progMaxLevel = idx + 2;
                    }
                    this.starsEarnedResult = stars;
                    if (!this.tutorialDone) { this.tutorialDone = true; }
                }
            }
        } else if (mode == MODE_DAILY) {
            this.oldBestResult = this.dailyBest;
            if (won) {
                this.newBestFlag = score > this.dailyBest;
                if (this.dailyLastDay != this.dayNum) {
                    if (this.dailyLastDay == this.dayNum - 1) {
                        this.dailyStreak += 1;
                    } else {
                        this.dailyStreak = 1;
                    }
                    if (this.dailyStreak > this.dailyBestStreak) {
                        this.dailyBestStreak = this.dailyStreak;
                    }
                    this.dailyLastDay = this.dayNum;
                    this.dailyWins += 1;
                }
                if (score > this.dailyBest) { this.dailyBest = score; }
            }
        } else if (mode == MODE_WEEKLY) {
            let prevBest = this.weeklyBestCur();
            this.oldBestResult = prevBest;
            if (won) {
                this.newBestFlag = score > prevBest;
                if (this.weeklyLastWeek != this.weekNum) {
                    this.weeklyLastWeek = this.weekNum;
                    this.weeklyWins += 1;
                    this.weeklyBest = score;
                } else if (score > this.weeklyBest) {
                    this.weeklyBest = score;
                }
            }
        } else {
            this.oldBestResult = this.endlessBest;
            this.newBestFlag = score > this.endlessBest;
            this.endlessRuns += 1;
            if (score > this.endlessBest) { this.endlessBest = score; }
            if (this.sim.absorbed > this.endlessOrbs) { this.endlessOrbs = this.sim.absorbed; }
        }
        this.rebuildStats();
        this.checkUnlocks();
        this.writeSave();
    }

    private syncRunCounters(): void {
        let s = this.sim;
        if (s.absorbed > this.seenAbsorbed) {
            this.runAbsorbed += s.absorbed - this.seenAbsorbed;
            this.seenAbsorbed = s.absorbed;
        }
        if (s.poppedWild > this.seenWild) {
            this.runWild += s.poppedWild - this.seenWild;
            this.seenWild = s.poppedWild;
        }
        if (s.poppedVeiled > this.seenVeiled) {
            this.runVeiled += s.poppedVeiled - this.seenVeiled;
            this.seenVeiled = s.poppedVeiled;
        }
        if (s.poppedCursed > this.seenCursed) {
            this.runCursed += s.poppedCursed - this.seenCursed;
            this.seenCursed = s.poppedCursed;
        }
    }

    private tryFire(): void {
        let armed = this.sim.burstArmed;
        if (this.sim.fire()) {
            this.playSource(this.srcLaunch, armed ? 0.96 : 0.72);
            if (armed) {
                this.sendHaptic(12);
                this.queueHaptic(0.12, 3);
            } else {
                this.sendHaptic(4);
            }
            this.drainSimEvents();
            this.tutorialProgress();
        }
    }

    private tryArm(): void {
        if (this.tutOn || this.sim.state != STATE_PLAYING) { return; }
        if (this.sim.burstArmed) {
            this.sim.cancelBurst();
            this.playUi("back");
            this.sendHaptic(10);
            return;
        }
        if (this.sim.burstMeter < BURST_READY) {
            this.playUi("back");
            this.sendHaptic(7);
            this.burstT = 1.4;
            this.burstKind = 2;
            return;
        }
        if (this.sim.armBurst()) {
            this.playUi("click");
            this.playSource(this.srcWild, 0.58);
            this.sendHaptic(11);
            this.queueHaptic(0.12, 1);
            this.zoomVel += 0.35;
        }
    }

    private trySwap(): void {
        if (this.sim.state != STATE_PLAYING) { return; }
        if (this.sim.heldHue == this.sim.nextHue) {
            if (this.tutOn && this.tutStep == TUT_MATCH) {
                this.tutSwapped = true;
                this.playUi("click");
                this.sendHaptic(10);
            }
            return;
        }
        this.sim.swapOrb();
        this.playSource(this.srcSwap, 0.68);
        this.sendHaptic(11);
        if (this.tutOn && this.tutStep == TUT_MATCH) { this.tutSwapped = true; }
    }

    private drainSimEvents(): void {
        let sim = this.sim;
        let hap = sim.haptic;
        let sfx = sim.sfx;
        let popCount = sim.lastPopCount;
        let gain = sim.lastGain;
        let resonant = sim.lastResonant;
        let manifest = sim.lastManifest;
        let breach = sim.lastBreach || sfx == 6 || sfx == 8;
        let banish = sim.lastBanish;
        let practice = sim.practice;
        let popX = sim.lastPopX;
        let popZ = sim.lastPopZ;
        // Haptic choreography: crisp match tick -> double pulse on big groups ->
        // cascade shimmer -> manifest overtone; non-pop events keep miss/breach/win/lose.
        if (hap != 0) {
            if (practice && hap == 7) {
                sim.haptic = 0;
            } else if (hap == 12) {
                this.sendHaptic(12);
                this.queueHaptic(0.18, 1);
                if (banish) { this.queueHaptic(0.10, 2); }
            } else if (manifest) {
                this.sendHaptic(14);
                this.queueHaptic(0.10, 3);
                this.queueHaptic(0.22, 1);
            } else if (resonant) {
                this.sendHaptic(3);
                this.queueHaptic(0.11, 1);
            } else if (hap == 1) {
                this.sendHaptic(1);
                if (popCount >= 4) { this.queueHaptic(0.08, 2); }
            } else if (hap == 2) {
                this.sendHaptic(2);
                this.queueHaptic(0.09, 1);
            } else if (hap == 3) {
                this.sendHaptic(3);
                this.queueHaptic(0.10, 2);
            } else {
                this.sendHaptic(hap);
            }
            sim.haptic = 0;
        }
        if (sfx != 0) {
            // Practice breaches rewind silently for the tutorial instead of
            // sounding like a real lost spirit.
            if (!(practice && sfx == 6)) {
                this.playSfx(sfx, sim.sfxHue, sim.sfxTier);
            }
            sim.sfx = 0;
        }
        // Consume sticky event fields so each pop/breach reports once.
        sim.lastPopCount = 0;
        sim.lastGain = 0;
        sim.lastResonant = false;
        sim.lastManifest = false;
        sim.lastBreach = false;
        sim.lastBanish = false;

        if (this.screen == SCREEN_PLAY) {
            if (popCount > 0) {
                this.popFxT = 1.0;
                this.popFxWX = popX;
                this.popFxWZ = popZ;
                this.popFxHue = sim.sfxHue;
                this.popFxCount = popCount;
                this.gfx.project(popX, ORB_Y, popZ, this.gfx.aspect());
                let fx = this.hud.designX(<f64>this.gfx.px);
                let fy = this.hud.designY(<f64>this.gfx.py) - (this.hud.portrait ? 54.0 : 34.0);
                if (gain > 0) {
                    this.spawnFloat("+" + gain.toString(), fx, fy, manifest ? 1 : 0);
                }
                if (resonant) {
                    this.spawnFloat("RESONANT", fx, fy - (this.hud.portrait ? 42.0 : 34.0), 3);
                    this.runResonant += 1;
                }
                if (manifest) {
                    let my = fy - (this.hud.portrait ? 42.0 : 34.0);
                    if (resonant) { my -= this.hud.portrait ? 42.0 : 34.0; }
                    this.spawnFloat("MANIFEST", fx, my, 1);
                    this.runManifests += 1;
                }
                if (banish) {
                    this.burstT = 1.0;
                    this.burstKind = 1;
                    this.zoomVel += 1.1;
                    this.extraShake += 0.16;
                    if (this.extraShake > 0.35) { this.extraShake = 0.35; }
                    this.spawnFloat("BANISHED", fx, fy - (this.hud.portrait ? 150.0 : 122.0), 3);
                }
                // Pop-scaled camera accent: bigger pops punch the zoom/shake.
                let pc = popCount > 8 ? 8 : popCount;
                this.extraShake += <f32>0.012 * <f32>pc;
                if (this.extraShake > 0.35) { this.extraShake = 0.35; }
                this.zoomVel += <f32>0.06 * <f32>pc;
            }
            if (breach) {
                if (!practice) {
                    this.playSource(this.srcDrain, 0.82);
                    this.playSource(this.srcVeil, 0.88);
                    let endD = sim.pathLength();
                    let bx = sim.pathPointX(endD);
                    let bz = sim.pathPointZ(endD);
                    this.gfx.project(bx, ORB_Y, bz, this.gfx.aspect());
                    let bxD = this.hud.designX(<f64>this.gfx.px);
                    let byD = this.hud.designY(<f64>this.gfx.py) - (this.hud.portrait ? 66.0 : 46.0);
                    this.spawnFloat("SPIRIT LOST", bxD, byD, 2);
                }
            }
        }
        this.syncRunCounters();
    }

    // ---- tap resolution helpers + tutorial interception

    // Design-space hit test with invisible padding (touch ergonomics).
    private hitPad(rx: f64, ry: f64, rw: f64, rh: f64, pad: f64): bool {
        return this.hud.pdx >= rx - pad && this.hud.pdx <= rx + rw + pad && this.hud.pdy >= ry - pad && this.hud.pdy <= ry + rh + pad;
    }

    // ---- tutorial state machine

    private tutIsCard(step: i32): bool {
        return step == TUT_WELCOME || step == TUT_DONE;
    }

    // Instruction surfaces on steps 1-2 are glass, not playfield: block
    // pointer throughput so tapping the hint strip or step card never fires.
    private tutGlassBlocked(px: f64, py: f64): bool {
        if (!this.tutOn || this.tutIsCard(this.tutStep)) { return false; }
        if (this.hud.portrait || this.hud.compact) { return this.hud.tutHintRect.has(px, py); }
        return this.hud.tutCard.has(px, py);
    }

    private enterTutStep(step: i32): void {
        if (step > TUT_DONE) { step = TUT_DONE; }
        this.tutStep = step;
        this.hud.tutStepSeen = step;
        this.hud.tutStepT = this.time;
        this.tutAutoAim = step == TUT_AIM;
        if (step == TUT_AIM) {
            // Dismissing the WELCOME card releases the frozen sim right away.
            this.sim.startDelay = 0.0;
        }
        if (step == TUT_MATCH) { this.tutSwapped = false; }
        this.tutMarkShots = this.sim.shotsFired;
        this.tutMarkHits = this.sim.shotsHit;
        this.tutMarkPops = this.sim.popsCount;
        this.tutMarkAbsorbed = this.sim.absorbed;
    }

    private tutorialProgress(): void {
        if (!this.tutOn) { return; }
        if (this.sim.state == STATE_WON && this.tutStep != TUT_DONE) {
            this.enterTutStep(TUT_DONE);
            return;
        }
        let step = this.tutStep;
        if (step == TUT_AIM) {
            if (this.sim.shotsHit > this.tutMarkHits) {
                this.enterTutStep(TUT_MATCH);
            }
        } else if (step == TUT_MATCH) {
            if (this.tutSwapped
                && (this.sim.popsCount > this.tutMarkPops || this.sim.absorbed > this.tutMarkAbsorbed)) {
                this.enterTutStep(TUT_DONE);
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
            this.enterTutStep(TUT_AIM);
        }
    }

    private finishTutorial(): void {
        if (!this.tutOn) { return; }
        if (this.tutReplay) {
            this.beginTransition(ACT_TUT_FINISH, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
            return;
        }
        this.doFinishTutorial();
    }

    private doFinishTutorial(): void {
        let replay = this.tutReplay;
        this.tutOn = false;
        this.tutReplay = false;
        this.sim.practice = false;
        if (!this.tutorialDone) {
            this.tutorialDone = true;
            this.writeSave();
        }
        if (replay) {
            this.playUi("start");
            this.sendHaptic(10);
            this.screen = this.progMaxLevel > 1 ? SCREEN_CHAPTERS : SCREEN_TITLE;
            return;
        }
        // First run: hand off to a clean, full level 0 (practice off).
        this.sendHaptic(10);
        this.startLevel(0);
    }

    private skipTutorial(): void {
        if (!this.tutOn) { return; }
        if (this.tutReplay) {
            this.beginTransition(ACT_TUT_SKIP, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
            return;
        }
        this.doSkipTutorial();
    }

    private doSkipTutorial(): void {
        if (!this.tutOn) { return; }
        let replay = this.tutReplay;
        this.tutOn = false;
        this.tutReplay = false;
        this.sim.practice = false;
        if (!this.tutorialDone) {
            this.tutorialDone = true;
            this.writeSave();
        }
        if (replay) {
            this.screen = this.progMaxLevel > 1 ? SCREEN_CHAPTERS : SCREEN_TITLE;
            this.playUi("back");
            this.sendHaptic(10);
            return;
        }
        // First run: skip hands off to the real level 0 stream at the track
        // entry rather than leaving the curated practice chain mid-board.
        this.startLevel(0);
        this.sim.startDelay = 0.8;
        this.zoomVel += 0.5;
        this.sendHaptic(10);
    }

    // ---- input

    override pointerMove(event: PointerEvent): void {
        let px = <f64>event.position.x;
        let py = <f64>event.position.y;
        this.hud.setPointer(px, py);
        if (this.w > 0.0 && this.h > 0.0) {
            this.ptrX = <f32>fClampD(px / this.w * 2.0 - 1.0, -1.0, 1.0);
            this.ptrY = <f32>fClampD(1.0 - py / this.h * 2.0, -1.0, 1.0);
            if (!this.isMenuScreen()) {
                this.parTargetX = this.ptrX;
                this.parTargetY = this.ptrY;
            }
        }
        if (this.transPhase == TRANS_NONE && this.screen == SCREEN_PLAY
            && this.sim.state == STATE_PLAYING
            && !(this.tutOn && this.tutIsCard(this.tutStep))) {
            let overDock = this.hud.playDockRect.has(this.hud.pdx, this.hud.pdy);
            let overPause = this.hitPad(this.hud.pauseBtn.x, this.hud.pauseBtn.y, this.hud.pauseBtn.w, this.hud.pauseBtn.h, 18.0);
            let overSkip = this.tutOn && this.hitPad(this.hud.tutSkipRect.x, this.hud.tutSkipRect.y, this.hud.tutSkipRect.w, this.hud.tutSkipRect.h, 20.0);
            if (this.touchUI) {
                if (this.ptrTouchDown && event.id == this.ptrTouchId && this.transPhase == TRANS_NONE) {
                    this.aimFromPointer(px, py);
                }
            } else if (!overDock && !overPause && !overSkip
                && !this.tutGlassBlocked(this.hud.pdx, this.hud.pdy)) {
                this.aimFromPointer(px, py);
            }
        }
        event.hit();
    }

    override pointerExit(event: PointerEvent): void {
        event.hit();
        if (this.touchUI && this.ptrTouchDown && event.id == this.ptrTouchId) {
            this.ptrTouchDown = false;
        }
    }

    override pointerUp(event: PointerEvent): void {
        let px = <f64>event.position.x;
        let py = <f64>event.position.y;
        this.hud.setPointer(px, py);
        event.hit();
        if (!this.booted || !this.touchUI || !this.ptrTouchDown || event.id != this.ptrTouchId) {
            return;
        }
        this.ptrTouchDown = false;
        if (this.transPhase != TRANS_NONE || this.screen != SCREEN_PLAY
            || this.sim.state != STATE_PLAYING) { return; }
        if (this.tutOn) {
            if (this.tutIsCard(this.tutStep)) { return; }
            if (this.tutGlassBlocked(this.hud.pdx, this.hud.pdy)) { return; }
        }
        if (this.hud.playDockRect.has(this.hud.pdx, this.hud.pdy)
            || this.hud.abilityRect.has(this.hud.pdx, this.hud.pdy)
            || this.hud.swapRect.has(this.hud.pdx, this.hud.pdy)) { return; }
        if (this.hitPad(this.hud.pauseBtn.x, this.hud.pauseBtn.y, this.hud.pauseBtn.w, this.hud.pauseBtn.h, 18.0)) { return; }
        this.aimFromPointer(px, py);
        this.tryFire();
    }

    override pointerDown(event: PointerEvent): void {
        let px = <f64>event.position.x;
        let py = <f64>event.position.y;
        this.hud.setPointer(px, py);
        event.hit();
        if (!this.booted) { return; }
        if (this.w > 0.0 && this.h > 0.0) {
            this.ptrX = <f32>fClampD(px / this.w * 2.0 - 1.0, -1.0, 1.0);
            this.ptrY = <f32>fClampD(1.0 - py / this.h * 2.0, -1.0, 1.0);
            if (!this.isMenuScreen()) {
                this.parTargetX = this.ptrX;
                this.parTargetY = this.ptrY;
            }
        }
        // Input locks while a screen transition is running so a click can
        // neither leak into the incoming screen nor double-fire an action.
        if (this.transPhase != TRANS_NONE) { return; }

        if (this.screen == SCREEN_TITLE) {
            let mutePad = this.hud.portrait ? 22.0 : (this.hud.compact ? 30.0 : 4.0);
            // Check the neighboring difficulty chip first: the sound chip's
            // generous touch padding extends 10-20 design units into it.
            if (this.hitPad(this.hud.diffRect.x, this.hud.diffRect.y, this.hud.diffRect.w, this.hud.diffRect.h, 4.0)) {
                this.cycleDifficulty();
                return;
            }
            if (this.hitPad(this.hud.muteRect.x, this.hud.muteRect.y, this.hud.muteRect.w, this.hud.muteRect.h, mutePad)) {
                this.setMuted(!this.muted);
                this.playUi("click");
                this.sendHaptic(10);
                return;
            }
            if (this.hud.titleA.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("click");
                this.sendHaptic(10);
                if (!this.tutorialDone) {
                    this.beginTransition(ACT_START_TUTORIAL, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
                } else {
                    let idx = this.progMaxLevel - 1;
                    if (idx < 0) { idx = 0; }
                    this.beginTransition(ACT_START_LEVEL, idx, TRANS_OUT_DUR, TRANS_IN_DUR);
                }
                return;
            }
            if (this.hud.titleB.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("click");
                this.sendHaptic(10);
                this.beginTransition(ACT_SCREEN, SCREEN_CHAPTERS, TRANS_OUT_DUR, TRANS_IN_DUR);
                return;
            }
            if (this.hud.titleC.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("start");
                this.sendHaptic(10);
                this.beginTransition(ACT_START_DAILY, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
                return;
            }
            if (this.hud.titleD.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("start");
                this.sendHaptic(10);
                this.beginTransition(ACT_START_WEEKLY, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
                return;
            }
            if (this.hud.titleE.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("start");
                this.sendHaptic(10);
                this.beginTransition(ACT_START_ENDLESS, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
                return;
            }
            if (this.hud.titleF.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("click");
                this.sendHaptic(10);
                this.albumTab = 0;
                this.albumPage = 0;
                this.albumDetail = -1;
                this.beginTransition(ACT_SCREEN, SCREEN_ALBUM, TRANS_OUT_DUR, TRANS_IN_DUR);
                return;
            }
        } else if (this.screen == SCREEN_CHAPTERS) {
            if (this.hud.backRect.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("back");
                this.sendHaptic(10);
                this.beginTransition(ACT_SCREEN, SCREEN_TITLE, TRANS_OUT_DUR, TRANS_IN_DUR);
                return;
            }
            let c = this.hud.chapterAt();
            if (c >= 0 && c < CHAPTER_COUNT && this.progMaxLevel > c * LEVELS_PER_CHAPTER) {
                this.playUi("click");
                this.sendHaptic(10);
                this.levelChapter = c;
                this.beginTransition(ACT_SCREEN, SCREEN_LEVELS, TRANS_OUT_DUR, TRANS_IN_DUR);
            }
            return;
        } else if (this.screen == SCREEN_LEVELS) {
            if (this.hud.backRect.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("back");
                this.sendHaptic(10);
                this.beginTransition(ACT_SCREEN, SCREEN_CHAPTERS, TRANS_OUT_DUR, TRANS_IN_DUR);
                return;
            }
            let t = this.hud.tileAt();
            if (t >= 0 && t < LEVELS_PER_CHAPTER) {
                let idx = this.levelChapter * LEVELS_PER_CHAPTER + t;
                if (idx >= 0 && idx < this.progMaxLevel && idx < LEVEL_COUNT) {
                    this.playUi("click");
                    this.sendHaptic(10);
                    if (idx == 0 && !this.tutorialDone) {
                        this.beginTransition(ACT_START_TUTORIAL, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
                    } else {
                        this.beginTransition(ACT_START_LEVEL, idx, TRANS_OUT_DUR, TRANS_IN_DUR);
                    }
                }
            }
            return;
        } else if (this.screen == SCREEN_ALBUM) {
            if (this.albumDetail >= 0) {
                this.albumDetail = -1;
                this.playUi("back");
                this.sendHaptic(10);
                return;
            }
            if (this.hud.albumBackRect.has(this.hud.pdx, this.hud.pdy)) {
                this.playUi("back");
                this.sendHaptic(10);
                this.beginTransition(ACT_SCREEN, SCREEN_TITLE, TRANS_OUT_DUR, TRANS_IN_DUR);
                return;
            }
            let tab = this.hud.albumTabAt();
            if (tab >= 0 && tab < 4) {
                if (tab != this.albumTab) {
                    this.albumTab = tab;
                    this.albumPage = 0;
                    this.albumDetail = -1;
                    this.playUi("click");
                    this.sendHaptic(10);
                }
                return;
            }
            if (this.hud.albumPrevRect.has(this.hud.pdx, this.hud.pdy)) {
                if (this.albumPage > 0) {
                    this.albumPage -= 1;
                    this.playUi("click");
                    this.sendHaptic(10);
                }
                return;
            }
            if (this.hud.albumNextRect.has(this.hud.pdx, this.hud.pdy)) {
                let pc = this.hud.albumPageCount(this.albumTab);
                if (this.albumPage + 1 < pc) {
                    this.albumPage += 1;
                    this.playUi("click");
                    this.sendHaptic(10);
                }
                return;
            }
            let item = this.hud.albumItemAt();
            if (item >= 0) {
                this.albumDetail = item;
                this.playUi("click");
                this.sendHaptic(10);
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
                if (this.tutGlassBlocked(this.hud.pdx, this.hud.pdy)) { return; }
            }
            let rt = this.resultT();
            if (rt >= 0.0) {
                if (rt < RESULT_TAP_LOCK) { return; }
                this.handleResultTap();
                return;
            }
            if (this.sim.state == STATE_PLAYING) {
                if (this.hitPad(this.hud.pauseBtn.x, this.hud.pauseBtn.y, this.hud.pauseBtn.w, this.hud.pauseBtn.h, 18.0)) {
                    this.playUi("click");
                    this.sendHaptic(10);
                    this.beginTransition(ACT_SCREEN, SCREEN_PAUSE, TRANS_FAST_OUT, TRANS_FAST_IN);
                    return;
                }
                if (this.hud.abilityRect.has(this.hud.pdx, this.hud.pdy)) {
                    this.tryArm();
                    return;
                }
                if (this.hud.swapRect.has(this.hud.pdx, this.hud.pdy)) {
                    this.trySwap();
                    return;
                }
                // Taps on the held/next swatch tray are inert; never fire through the HUD.
                if (this.hud.playDockRect.has(this.hud.pdx, this.hud.pdy)) { return; }
                if (this.touchUI) {
                    if (this.ptrTouchDown) { return; }
                    this.ptrTouchDown = true;
                    this.ptrTouchId = event.id;
                    this.ptrTouchX = px;
                    this.ptrTouchY = py;
                    this.aimFromPointer(px, py);
                    return;
                }
                this.aimFromPointer(px, py);
                this.tryFire();
            }
            return;
        } else if (this.screen == SCREEN_PAUSE) {
            if (this.hitPad(this.hud.pauseA.x, this.hud.pauseA.y, this.hud.pauseA.w, this.hud.pauseA.h, 5.0)) {
                this.playUi("click");
                this.sendHaptic(10);
                this.beginTransition(ACT_SCREEN, SCREEN_PLAY, TRANS_FAST_OUT, TRANS_FAST_IN);
            } else if (this.hitPad(this.hud.pauseB.x, this.hud.pauseB.y, this.hud.pauseB.w, this.hud.pauseB.h, 5.0)) {
                this.playUi("click");
                this.sendHaptic(10);
                this.beginTransition(ACT_RESTART, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
            } else if (this.hitPad(this.hud.pauseDiffRect.x, this.hud.pauseDiffRect.y, this.hud.pauseDiffRect.w, this.hud.pauseDiffRect.h, 4.0)) {
                this.cycleDifficulty();
            } else if (this.hitPad(this.hud.pauseC.x, this.hud.pauseC.y, this.hud.pauseC.w, this.hud.pauseC.h, 5.0)) {
                // Help stays in-place so pausing to check controls never
                // abandons the live level state or score.
                this.playUi("click");
                this.sendHaptic(10);
                let helpBody = this.touchUI
                    ? "Drag to aim, lift to fire. SWAP changes HELD/NEXT; match 3+ to pop. Charge BANISH from matches, then arm and fire it."
                    : "Aim and click/Space to fire. S / Down swaps HELD/NEXT; match 3+ to pop. Charge BANISH from matches, then arm with B and fire.";
                this.enqueueToast("HOW TO PLAY", helpBody);
            } else if (this.hitPad(this.hud.pauseD.x, this.hud.pauseD.y, this.hud.pauseD.w, this.hud.pauseD.h, 5.0)) {
                this.playUi("back");
                this.sendHaptic(10);
                this.beginTransition(ACT_PAUSE_CHAPTERS, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
            } else if (this.hitPad(this.hud.pauseE.x, this.hud.pauseE.y, this.hud.pauseE.w, this.hud.pauseE.h, 5.0)) {
                this.setMuted(!this.muted);
                this.playUi("click");
                this.sendHaptic(10);
            }
            return;
        }
    }

    private resultAction(slot: i32): void {
        let won = this.sim.state == STATE_WON;
        let mode = this.sim.mode;
        if (mode == MODE_CAMPAIGN) {
            let idx = this.sim.levelIndex;
            if (won) {
                if (slot == 0) {
                    if (idx + 1 < LEVEL_COUNT) {
                        this.startLevel(idx + 1);
                    } else {
                        this.playUi("back");
                        this.levelChapter = CHAPTER_COUNT - 1;
                        this.screen = SCREEN_CHAPTERS;
                    }
                } else if (slot == 1) {
                    this.startLevel(idx);
                } else if (slot == 2) {
                    this.playUi("back");
                    this.levelChapter = this.clampI(idx / LEVELS_PER_CHAPTER, 0, CHAPTER_COUNT - 1);
                    this.screen = SCREEN_LEVELS;
                }
            } else {
                if (slot == 0) {
                    this.startLevel(idx);
                } else if (slot == 1) {
                    this.playUi("back");
                    this.levelChapter = this.clampI(idx / LEVELS_PER_CHAPTER, 0, CHAPTER_COUNT - 1);
                    this.screen = SCREEN_LEVELS;
                }
            }
        } else if (mode == MODE_DAILY) {
            if (slot == 0) {
                this.startDaily();
            } else if (slot == 1) {
                this.playUi("back");
                this.screen = SCREEN_TITLE;
            }
        } else if (mode == MODE_WEEKLY) {
            if (slot == 0) {
                this.startWeekly();
            } else if (slot == 1) {
                this.playUi("back");
                this.screen = SCREEN_TITLE;
            }
        } else {
            if (slot == 0) {
                this.startEndless();
            } else if (slot == 1) {
                this.playUi("back");
                this.screen = SCREEN_TITLE;
            }
        }
    }

    private handleResultTap(): void {
        let slot = -1;
        if (this.hud.resultA.has(this.hud.pdx, this.hud.pdy) && this.resultInfo.btnA != "") {
            slot = 0;
        } else if (this.hud.resultB.has(this.hud.pdx, this.hud.pdy) && this.resultInfo.btnB != "") {
            slot = 1;
        } else if (this.hud.resultC.has(this.hud.pdx, this.hud.pdy) && this.resultInfo.btnC != "") {
            slot = 2;
        }
        if (slot >= 0) {
            this.playUi("click");
            this.sendHaptic(10);
            this.beginTransition(ACT_RESULT, slot, TRANS_OUT_DUR, TRANS_IN_DUR);
        }
    }

    private handleKey(k: i32): void {
        if (this.transPhase != TRANS_NONE) { return; }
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
                    this.beginTransition(ACT_START_TUTORIAL, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
                } else {
                    let idx = this.progMaxLevel - 1;
                    if (idx < 0) { idx = 0; }
                    this.beginTransition(ACT_START_LEVEL, idx, TRANS_OUT_DUR, TRANS_IN_DUR);
                }
            }
        } else if (this.screen == SCREEN_CHAPTERS) {
            if (k == 11 || k == 14) {
                this.playUi("back");
                this.sendHaptic(10);
                this.beginTransition(ACT_SCREEN, SCREEN_TITLE, TRANS_OUT_DUR, TRANS_IN_DUR);
            }
        } else if (this.screen == SCREEN_LEVELS) {
            if (k == 11 || k == 14) {
                this.playUi("back");
                this.sendHaptic(10);
                this.beginTransition(ACT_SCREEN, SCREEN_CHAPTERS, TRANS_OUT_DUR, TRANS_IN_DUR);
            }
        } else if (this.screen == SCREEN_ALBUM) {
            if (this.albumDetail >= 0) {
                if (k == 10 || k == 11 || k == 14) {
                    this.albumDetail = -1;
                    this.playUi("back");
                    this.sendHaptic(10);
                }
                return;
            }
            if (k == 11 || k == 14) {
                this.playUi("back");
                this.sendHaptic(10);
                this.beginTransition(ACT_SCREEN, SCREEN_TITLE, TRANS_OUT_DUR, TRANS_IN_DUR);
                return;
            }
            if (k >= 1 && k <= 4) {
                let tab = k - 1;
                if (tab != this.albumTab) {
                    this.albumTab = tab;
                    this.albumPage = 0;
                    this.albumDetail = -1;
                    this.playUi("click");
                    this.sendHaptic(10);
                }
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
                if (rt < RESULT_TAP_LOCK) { return; }
                if (k == 10) {
                    this.playUi("click");
                    this.sendHaptic(10);
                    this.beginTransition(ACT_RESULT, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
                } else if (k == 12) {
                    this.beginTransition(ACT_RESTART, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
                }
                return;
            }
            if (this.sim.state == STATE_PLAYING) {
                if (k == 11) {
                    this.playUi("click");
                    this.sendHaptic(10);
                    this.beginTransition(ACT_SCREEN, SCREEN_PAUSE, TRANS_FAST_OUT, TRANS_FAST_IN);
                } else if (k == 12) {
                    this.beginTransition(ACT_RESTART, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
                } else if (k == 15) {
                    this.tutAutoAim = false;
                    this.sim.aimRotate(-0.09);
                } else if (k == 16) {
                    this.tutAutoAim = false;
                    this.sim.aimRotate(0.09);
                } else if (k == 17) {
                    this.trySwap();
                } else if (k == 18) {
                    this.tryArm();
                } else if (k == 10) {
                    this.tryFire();
                }
            }
        } else if (this.screen == SCREEN_PAUSE) {
            if (k == 11 || k == 10) {
                this.playUi("click");
                this.sendHaptic(10);
                this.beginTransition(ACT_SCREEN, SCREEN_PLAY, TRANS_FAST_OUT, TRANS_FAST_IN);
            } else if (k == 12) {
                this.beginTransition(ACT_RESTART, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
            } else if (k == 14) {
                this.playUi("back");
                this.sendHaptic(10);
                this.beginTransition(ACT_PAUSE_CHAPTERS, 0, TRANS_OUT_DUR, TRANS_IN_DUR);
            }
        }
    }

    // ---- frame update

    private isMenuScreen(): bool {
        return this.screen == SCREEN_TITLE || this.screen == SCREEN_CHAPTERS
            || this.screen == SCREEN_LEVELS || this.screen == SCREEN_ALBUM;
    }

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
            let dp = vm.getNumber("day");
            if (dp != null) {
                let d = <i32>dp!.value;
                if (d > 0) { this.dayNum = d; }
            }
            let wp = vm.getNumber("week");
            if (wp != null) {
                let w = <i32>wp!.value;
                if (w > 0) { this.weekNum = w; }
            }
            let lp = vm.getString("dayLabel");
            if (lp != null) {
                let l = lp!.value;
                if (l.length > 0) { this.dayLabel = l; }
            }
            this.loadSave(str);
            this.booted = true;
            this.rebuildStats();
            this.initSeen();
            let ready = vm.getBoolean("ready");
            if (ready != null) {
                let rp = ready!;
                rp.value = true;
            }
        }

        if (vm != null && this.booted) {
            // Keep the UTC day/week fresh if the tab stays open across midnight
            // (the host refreshes the clock values on a timer/visibilitychange).
            let ndp = vm.getNumber("day");
            if (ndp != null) {
                let nd = <i32>ndp!.value;
                if (nd > 0 && nd != this.dayNum) {
                    this.dayNum = nd;
                    this.rebuildStats();
                }
            }
            let nwp = vm.getNumber("week");
            if (nwp != null) {
                let nw = <i32>nwp!.value;
                if (nw > 0) { this.weekNum = nw; }
            }
            let nlp = vm.getString("dayLabel");
            if (nlp != null) {
                let nl = nlp!.value;
                if (nl.length > 0) { this.dayLabel = nl; }
            }
            let hostVm = vm!;
            this.updateHostBridge(hostVm);
            let tp = hostVm.getNumber("touchUI");
            if (tp != null) { this.touchUI = tp!.value > 0.5; }
            let rmp = hostVm.getNumber("reduceMotion");
            if (rmp != null) { this.reduceMotion = rmp!.value > 0.5; }
            let stp = hostVm.getNumber("safeTop");
            let sbp = hostVm.getNumber("safeBottom");
            let slp = hostVm.getNumber("safeLeft");
            let srp = hostVm.getNumber("safeRight");
            let nTop = stp != null ? stp!.value : 0.0;
            let nBot = sbp != null ? sbp!.value : 0.0;
            let nLeft = slp != null ? slp!.value : 0.0;
            let nRight = srp != null ? srp!.value : 0.0;
            if (nTop != this.hud.safeTopPx || nBot != this.hud.safeBottomPx
                || nLeft != this.hud.safeLeftPx || nRight != this.hud.safeRightPx) {
                this.hud.safeTopPx = nTop;
                this.hud.safeBottomPx = nBot;
                this.hud.safeLeftPx = nLeft;
                this.hud.safeRightPx = nRight;
                this.hud.layout(this.w, this.h, this.scale);
            }
            let ap = hostVm.getNumber("autoPause");
            let apv = ap != null ? ap!.value : 0.0;
            if (apv > this.autoPauseSeen && this.transPhase == TRANS_NONE) {
                this.autoPauseSeen = apv;
                if (this.screen == SCREEN_PLAY && this.sim.state == STATE_PLAYING
                    && !(this.tutOn && this.tutIsCard(this.tutStep))) {
                    this.beginTransition(ACT_SCREEN, SCREEN_PAUSE, TRANS_FAST_OUT, TRANS_FAST_IN);
                }
            }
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

        // Transition timing + delayed haptic accents run every frame.
        this.tickTransition(dt);
        this.tickHaptics(dt);

        this.tickToasts(dt);

        if (this.isMenuScreen()) {
            this.demoTime += <f32>dt;
        }

        if (this.screen == SCREEN_PLAY) {
            let tutCard = this.tutOn && this.tutIsCard(this.tutStep);
            // Freeze the sim while fading out of play (pause/restart/exit) so
            // a spirit cannot slip past the veil during the dip to dark.
            if (!tutCard && this.transPhase == TRANS_NONE) {
                let wasShotOn = this.sim.shotActive;
                let prevChain = this.sim.chainCount;
                this.sim.tick(<f32>dt);
                if (this.tutAutoAim && this.tutOn && this.tutStep == TUT_AIM && this.sim.state == STATE_PLAYING) {
                    this.sim.aimAtTutorialHead();
                }
                if (this.sim.shotsFired > this.seenShotsFired) {
                    this.seenShotsFired = this.sim.shotsFired;
                    this.muzzleT = 1.0;
                    this.muzzleHue = this.sim.shotHue;
                } else if (this.sim.shotsFired < this.seenShotsFired) {
                    this.seenShotsFired = this.sim.shotsFired;
                }
                // Hit vs miss: shotMiss sets sfx=5; a hit leaves sfx 0 or a pop code.
                // (Chain may be at MAX_CHAIN so chainCount alone is not reliable.)
                if (wasShotOn && !this.sim.shotActive && this.sim.sfx != 5) {
                    this.impactT = 1.0;
                    this.impactWX = this.sim.shotX;
                    this.impactWZ = this.sim.shotZ;
                    this.impactHue = this.sim.shotHue;
                    // Small tactile camera punch on contact; matches add their
                    // own pop-scaled accent in drainSimEvents.
                    this.extraShake += 0.018;
                    if (this.extraShake > 0.35) { this.extraShake = 0.35; }
                    this.zoomVel += 0.03;
                    if (this.sim.sfx == 0) {
                        // Insertion with no match: crisp marble clack + light tick.
                        this.playSource(this.srcInsert, 0.72);
                        this.sendHaptic(5);
                    }
                }
                this.prevShotOn = this.sim.shotActive;
                this.prevChainCount = this.sim.chainCount;
                this.drainSimEvents();
                this.tutorialProgress();
            }
            if (this.muzzleT > 0.0) {
                this.muzzleT -= dt / 0.30;
                if (this.muzzleT < 0.0) { this.muzzleT = 0.0; }
            }
            if (this.impactT > 0.0) {
                this.impactT -= dt / 0.30;
                if (this.impactT < 0.0) { this.impactT = 0.0; }
            }
            if (this.popFxT > 0.0) {
                this.popFxT -= dt / 0.55;
                if (this.popFxT < 0.0) { this.popFxT = 0.0; }
            }
            if (this.bannerT > 0.0) {
                this.bannerT -= dt;
                if (this.bannerT < 0.0) { this.bannerT = 0.0; }
            }
            if (this.burstT > 0.0) {
                this.burstT -= dt;
                if (this.burstT < 0.0) { this.burstT = 0.0; }
            }
            // Smooth, frame-rate independent combo pop decay.
            this.comboPop = this.comboPop * Math.exp(-dt * 6.0);
            if (this.comboPop < 0.001) { this.comboPop = 0.0; }
            this.tickFloats(dt);

            // Rolling score cadence: critically damped, exact closed-form
            // solution so it stays stable at any frame step and lands cleanly.
            let target = <f64>this.sim.score;
            let x0 = target - this.scoreShown;
            let v0 = this.scoreVel;
            let w = 21.0;
            let decay = Math.exp(-w * dt);
            let c = v0 + w * x0;
            let nx = (x0 + c * dt) * decay;
            this.scoreVel = (v0 - w * c * dt) * decay;
            this.scoreShown = target - nx;
            if (Math.abs(target - this.scoreShown) < 0.04 && Math.abs(this.scoreVel) < 0.4) {
                this.scoreShown = target;
                this.scoreVel = 0.0;
            }

            // Combo pop
            if (this.sim.combo > this.lastComboSeen) {
                this.comboPop = 1.0;
            }
            this.lastComboSeen = this.sim.combo;

            // Ecto burst banner + milestone camera/haptic accent
            if (this.sim.burstCount > this.burstSeen) {
                this.burstSeen = this.sim.burstCount;
                if (this.burstT < 0.6) {
                    this.burstT = 1.0;
                    this.burstKind = 0;
                }
                this.zoomVel += 0.9;
                this.extraShake += 0.09;
                if (this.extraShake > 0.35) { this.extraShake = 0.35; }
                this.queueHaptic(0.20, 1);
            }

            // Win / lose staging: kick the zoom on the state change, ease the
            // result camera, then sync star reveal audio/haptics with the HUD.
            let st = this.sim.state;
            if (st != this.prevSimState) {
                if (st == STATE_WON) {
                    this.zoomVel += 4.2;
                    if (this.extraShake < 0.16) { this.extraShake = 0.16; }
                } else if (st == STATE_LOST) {
                    this.zoomVel -= 0.9;
                    if (this.extraShake < 0.08) { this.extraShake = 0.08; }
                }
                this.prevSimState = st;
            }

            let rt = this.resultT();
            if ((this.sim.state == STATE_WON || this.sim.state == STATE_LOST) && !this.resultHandled && !this.tutOn) {
                this.handleRunProgress();
            }
            if (rt >= 0.0 && !this.resultShown) {
                this.resultShown = true;
                this.sendHaptic(10);
                if (this.newBestFlag) { this.queueHaptic(0.22, 2); }
            }
            if (rt >= 0.0 && this.sim.state == STATE_WON) {
                let stars = this.starsEarnedResult;
                for (let i = 0; i < stars; i++) {
                    let th = 0.18 + <f64>i * 0.26;
                    if (rt >= th && this.starsPlayed <= i) {
                        this.starsPlayed = i + 1;
                        this.playUi("star" + (i + 1).toString());
                        if (i == 0) {
                            this.sendHaptic(13);
                        } else if (i == 1) {
                            this.sendHaptic(13);
                            this.queueHaptic(0.07, 1);
                        } else {
                            this.sendHaptic(13);
                            this.queueHaptic(0.09, 3);
                        }
                    }
                }
            }
        }
        this.tickCamera(dt);
        this.updateMusic();
        return true;
    }

    // ---- camera feel (always mirrors what render.as packs into h9)

    private tickCamera(dt: f64): void {
        if (this.reduceMotion) {
            this.parX = 0.0;
            this.parY = 0.0;
            this.zoomNow = 0.0;
            this.zoomVel = 0.0;
            this.shakeNow = 0.0;
            this.shakeVel = 0.0;
            this.extraShake = 0.0;
            this.urgeNow = 0.0;
            this.camZoomOut = 0.0;
            this.camShakeOut = 0.0;
            return;
        }
        if (this.isMenuScreen()) {
            // Directed cinematic drift + breathing dolly, per screen, with a
            // delicate pointer lean layered on top. Never camera-shakes menus.
            let t = <f64>this.demoTime;
            let dx = 0.0;
            let dy = 0.0;
            let dz = 0.0;
            if (this.screen == SCREEN_TITLE) {
                dx = 0.50 * Math.sin(t * 0.19);
                dy = 0.30 * Math.sin(t * 0.14 + 0.7) + 0.06 * Math.sin(t * 0.37 + 1.9);
                dz = 0.12 + 0.085 * Math.sin(t * 0.16 + 0.4);
            } else if (this.screen == SCREEN_CHAPTERS) {
                dx = 0.42 * Math.sin(t * 0.17 + 1.5);
                dy = 0.26 * Math.sin(t * 0.12 + 2.2);
                dz = 0.15 + 0.075 * Math.sin(t * 0.14 + 1.2);
            } else if (this.screen == SCREEN_LEVELS) {
                let chN = <f64>this.clampI(this.levelChapter, 0, CHAPTER_COUNT - 1);
                let focus = (chN - 5.5) / 5.5;
                dx = 0.16 * focus + 0.30 * Math.sin(t * 0.15 + 0.8);
                dy = 0.24 * Math.sin(t * 0.11 + 2.5);
                dz = 0.18 + 0.06 * Math.sin(t * 0.13 + 0.5);
            } else {
                dx = 0.40 * Math.sin(t * 0.15 + 0.3);
                dy = 0.28 * Math.sin(t * 0.10 + 3.1) + 0.05 * Math.sin(t * 0.31 + 0.6);
                dz = 0.17 + 0.09 * Math.sin(t * 0.12 + 2.0);
            }
            let tx = dx + <f64>this.ptrX * 0.30;
            let ty = dy + <f64>this.ptrY * 0.15;
            this.parTargetX = <f32>fClampD(tx, -0.95, 0.95);
            this.parTargetY = <f32>fClampD(ty, -0.85, 0.85);
            let pk = 1.0 - Math.exp(-2.6 * dt);
            this.parX += (this.parTargetX - this.parX) * <f32>pk;
            this.parY += (this.parTargetY - this.parY) * <f32>pk;
            let zk = 1.0 - Math.exp(-2.0 * dt);
            this.zoomNow += (<f32>dz - this.zoomNow) * <f32>zk;
            this.zoomVel = 0.0;
            this.extraShake = 0.0;
            this.urgeNow += (0.0 - this.urgeNow) * <f32>pk;
            this.camZoomOut = this.zoomNow;
            this.camShakeOut = 0.0;
            return;
        }

        // Play: full pointer parallax; pause: softer, dimmed-world lean.
        if (this.screen == SCREEN_PLAY) {
            this.parTargetX = this.ptrX;
            this.parTargetY = this.ptrY;
        } else {
            this.parTargetX = this.ptrX * 0.45;
            this.parTargetY = this.ptrY * 0.30;
        }
        let prate = this.screen == SCREEN_PLAY ? 4.2 : 2.8;
        let pk = <f32>(1.0 - Math.exp(-prate * dt));
        this.parX += (this.parTargetX - this.parX) * pk;
        this.parY += (this.parTargetY - this.parY) * pk;

        let steps = 1;
        if (dt > 0.017) {
            steps = <i32>(dt / 0.0167) + 1;
            if (steps > 6) { steps = 6; }
        }
        let sdt = <f32>(dt / <f64>steps);

        if (this.screen == SCREEN_PLAY) {
            let st = this.sim.state;
            if (st == STATE_WON) {
                this.zoomTarget = 0.55;
            } else if (st == STATE_LOST) {
                this.zoomTarget = -0.30;
            } else {
                this.zoomTarget = 0.0;
            }
            let urgent: f32 = 0.0;
            if (st == STATE_PLAYING && this.sim.candlesLeft == 1 && this.sim.candlesMax >= 2) {
                urgent = 1.0;
            }
            this.urgeNow += (urgent - this.urgeNow) * <f32>(1.0 - Math.exp(-2.2 * dt));
            for (let s = 0; s < steps; s++) {
                let acc = (this.zoomTarget - this.zoomNow) * 52.0 - this.zoomVel * 12.5;
                this.zoomVel += acc * sdt;
                this.zoomNow += this.zoomVel * sdt;
                let ts = st == STATE_PLAYING ? this.sim.shake : 0.0;
                let sacc = (ts - this.shakeNow) * 150.0 - this.shakeVel * 21.0;
                this.shakeVel += sacc * sdt;
                this.shakeNow += this.shakeVel * sdt;
            }
            if (this.shakeNow < 0.0) { this.shakeNow = 0.0; }
            if (this.shakeNow > 1.1) { this.shakeNow = 1.1; }
            this.extraShake *= <f32>Math.exp(-dt * 6.5);
            if (this.extraShake < 0.001) { this.extraShake = 0.0; }
            // Last-candle urgency: a slow, tense breathing push in the camera.
            let u = this.urgeNow;
            let breath = u * (0.050 + 0.040 * <f32>Math.sin(<f64>(this.sim.time * 3.4)));
            this.camZoomOut = this.zoomNow + breath;
            let sh = this.shakeNow + this.extraShake
                + u * 0.030 * (0.5 + 0.5 * <f32>Math.sin(<f64>(this.sim.time * 6.2)));
            this.camShakeOut = fClamp(sh, 0.0, 1.2);
        } else {
            for (let s = 0; s < steps; s++) {
                let sacc = (0.0 - this.shakeNow) * 150.0 - this.shakeVel * 21.0;
                this.shakeVel += sacc * sdt;
                this.shakeNow += this.shakeVel * sdt;
            }
            if (this.shakeNow < 0.0) { this.shakeNow = 0.0; }
            this.extraShake *= <f32>Math.exp(-dt * 6.5);
            if (this.extraShake < 0.001) { this.extraShake = 0.0; }
            this.camZoomOut = this.zoomNow;
            this.camShakeOut = fClamp(this.shakeNow + this.extraShake, 0.0, 1.2);
        }
    }

    // ---- play view (HUD data)

    private fillTutorial(t: TutInfo): void {
        t.on = this.tutOn;
        t.step = this.tutStep;
        t.title = "";
        t.body = "";
        t.targets = 0;
        t.pointer = -1;
        t.button = "";
        t.hint = 0;
        t.hintT = 0.0;
        t.hintEmitter = -1;
        t.pointerTappable = false;
        if (!this.tutOn) { return; }
        let step = this.tutStep;
        if (step == TUT_WELCOME) {
            t.title = "THE VEIL STIRS";
            t.body = "Spirits coil around the crystal orb. Fire matching spirits from the orb into the chain to break the seal before it reaches the veil.";
            t.button = "BEGIN";
        } else if (step == TUT_AIM) {
            let touchUI = this.touchUI;
            t.title = touchUI ? "AIM & LIFT TO FIRE" : "AIM & CLICK TO FIRE";
            t.body = touchUI
                ? "Drag to aim the crystal spirit, then lift your finger to fire."
                : "Move the pointer or arrow keys, then click or press Space to fire.";
        } else if (step == TUT_MATCH) {
            t.title = "SWAP TO MATCH 3";
            t.body = "Swap in the next spirit, then fire it into a matching pair to pop three.";
        } else if (step == TUT_DONE) {
            t.title = "CLEAR THE VEIL";
            t.body = "Pop matching spirits and spare the candles. Never let the chain reach the veil.";
            t.button = "PLAY";
        }
        t.pointerTappable = t.button != "";
    }

    private fillPlayView(): void {
        let v = this.view;
        v.scoreShown = this.scoreShown;
        v.startBanner = this.bannerT;
        v.burstT = this.burstT;
        v.burstKind = this.burstKind;
        v.comboPop = this.comboPop;
        v.combo = this.sim.combo;
        v.comboFrac = this.sim.comboTimeFrac();
        v.threat = this.sim.practice ? 0.0 : this.sim.breachThreat();
        v.basinX = this.basinX;
        v.basinY = this.basinY;
        let mode = this.sim.mode;
        v.mode = mode;
        if (mode == MODE_CAMPAIGN) {
            let idx = this.sim.levelIndex;
            // HUD builds and caches "LEVEL NN" on change; no per-frame string concat.
            v.headerTag = "";
            v.headerName = this.sim.levelName();
            if (idx >= 0 && idx < LEVEL_COUNT) {
                v.bestScore = this.progBest[idx];
            } else {
                v.bestScore = 0;
            }
        } else if (mode == MODE_DAILY) {
            v.headerTag = "DAILY SÉANCE";
            v.headerName = this.dayLabel;
            v.bestScore = this.dailyBest;
        } else if (mode == MODE_WEEKLY) {
            v.headerTag = "WEEKLY HAUNT";
            let wi = this.sim.weekMod;
            if (wi < 0 || wi > 3) { wi = 0; }
            v.headerName = WEEKLY_MOD_NAMES[wi];
            v.bestScore = this.weeklyBestCur();
        } else {
            v.headerTag = "MIDNIGHT LOOP";
            let wave = 1 + this.sim.absorbed / 10;
            if (this.waveHeaderVal != wave) {
                this.waveHeader = "WAVE " + wave.toString();
                this.waveHeaderVal = wave;
            }
            v.headerName = this.waveHeader;
            v.bestScore = this.endlessBest;
        }
        v.aimOn = this.screen == SCREEN_PLAY && this.sim.state == STATE_PLAYING
            && !(this.tutOn && this.tutIsCard(this.tutStep))
            && !this.sim.shotActive && this.sim.seatT <= 0.0 && this.sim.rippleT <= 0.0;
        v.aimSX = this.aimSX;
        v.aimSY = this.aimSY;
        v.aimEX = this.aimEX;
        v.aimEY = this.aimEY;
        v.heldR = this.heldR;
        v.shotOn = this.sim.shotActive && this.sim.state == STATE_PLAYING;
        v.shotHX = this.shotHX;
        v.shotHY = this.shotHY;
        v.shotTX = this.shotTX;
        v.shotTY = this.shotTY;
        v.shotHue = this.sim.shotHue;
        v.muzzleT = this.muzzleT;
        v.muzzleHue = this.muzzleHue;
        v.impactT = this.impactT;
        v.impactX = this.impactX;
        v.impactY = this.impactY;
        v.impactHue = this.impactHue;
        v.popT = this.popFxT;
        v.popX = this.popX;
        v.popY = this.popY;
        v.popHue = this.popFxHue;
        v.popCount = this.popFxCount;
        v.difficulty = this.difficulty;
        v.missT = this.sim.missFxT;
        v.missX = this.missX;
        v.missY = this.missY;
        v.missHue = this.sim.missFxHue;
        v.breachT = this.sim.practice ? 0.0 : this.sim.breachFxT;
        v.breachX = this.breachX;
        v.breachY = this.breachY;
        v.breachHue = this.sim.breachFxHue;
        this.fillTutorial(v.tut);
    }

    private fillHomeState(): void {
        this.home.hasProgress = this.progMaxLevel > 1;
        this.home.contLevel = this.progMaxLevel;
        this.home.dailyDone = this.dailyLastDay == this.dayNum;
        this.home.dailyStreak = this.effectiveDailyStreak();
    }

    private fillResultInfo(): void {
        let info = this.resultInfo;
        let won = this.sim.state == STATE_WON;
        let mode = this.sim.mode;
        let maxCombo = this.sim.maxCombo;
        info.mode = mode;
        info.won = won;
        info.score = this.sim.score;
        info.newBest = this.newBestFlag;
        info.stars = (mode == MODE_CAMPAIGN && won) ? this.starsEarnedResult : 0;
        info.title = won ? "SPIRIT UNBOUND" : "THE VEIL CLOSES";
        info.subtitle = "";
        info.stat1 = "";
        info.stat2 = "";
        info.statL1 = "";
        info.statV1 = "";
        info.statL2 = "";
        info.statV2 = "";
        info.btnA = "";
        info.btnB = "";
        info.btnC = "";
        info.best = 0;
        let comboStr = maxCombo > 0 ? "×" + maxCombo.toString() : "—";
        if (mode == MODE_CAMPAIGN) {
            let idx = this.sim.levelIndex;
            let n = idx + 1;
            let num = n < 10 ? "0" + n.toString() : n.toString();
            info.subtitle = "LEVEL " + num + " · " + this.sim.levelName();
            info.statL1 = "MAX COMBO";
            info.statV1 = comboStr;
            info.statL2 = "SPIRITS RELEASED";
            info.statV2 = this.sim.absorbed.toString();
            info.stat1 = "MAX COMBO " + comboStr;
            info.stat2 = "SPIRITS RELEASED " + this.sim.absorbed.toString();
            if (idx >= 0 && idx < LEVEL_COUNT) { info.best = this.progBest[idx]; }
            if (won) {
                info.btnA = idx + 1 < LEVEL_COUNT ? "NEXT LEVEL" : "CHAPTERS";
                info.btnB = "REPLAY";
                info.btnC = "LEVEL SELECT";
            } else {
                info.btnA = "TRY AGAIN";
                info.btnB = "LEVEL SELECT";
            }
        } else if (mode == MODE_DAILY) {
            info.subtitle = this.dayLabel;
            let streak = this.effectiveDailyStreak();
            info.statL1 = "STREAK";
            info.statV1 = streak.toString() + (streak == 1 ? " DAY" : " DAYS");
            info.statL2 = "MAX COMBO";
            info.statV2 = comboStr;
            info.stat1 = "STREAK " + streak.toString() + (streak == 1 ? " DAY" : " DAYS");
            info.stat2 = "MAX COMBO " + comboStr;
            info.best = this.dailyBest;
            info.btnA = won ? "REPLAY" : "TRY AGAIN";
            info.btnB = "TITLE";
        } else if (mode == MODE_WEEKLY) {
            let wi = this.sim.weekMod;
            if (wi < 0 || wi > 3) { wi = 0; }
            info.subtitle = WEEKLY_MOD_NAMES[wi];
            info.statL1 = "BEST THIS WEEK";
            info.statV1 = this.weeklyBestCur().toString();
            info.statL2 = "MAX COMBO";
            info.statV2 = comboStr;
            info.stat1 = "BEST THIS WEEK " + this.weeklyBestCur().toString();
            info.stat2 = "MAX COMBO " + comboStr;
            info.best = this.weeklyBestCur();
            info.btnA = won ? "REPLAY" : "TRY AGAIN";
            info.btnB = "TITLE";
        } else {
            let wave = 1 + this.sim.absorbed / 10;
            info.title = "MIDNIGHT LOOP";
            info.subtitle = "WAVE " + wave.toString();
            info.statL1 = "SPIRITS RELEASED";
            info.statV1 = this.sim.absorbed.toString();
            info.statL2 = "MAX COMBO";
            info.statV2 = comboStr;
            info.stat1 = "SPIRITS RELEASED " + this.sim.absorbed.toString();
            info.stat2 = "MAX COMBO " + comboStr;
            info.best = this.endlessBest;
            info.btnA = "TRY AGAIN";
            info.btnB = "TITLE";
        }
    }

    // ---- draw

    private demoChapter(): f32 {
        if (this.screen == SCREEN_LEVELS) {
            return <f32>this.clampI(this.levelChapter, 0, CHAPTER_COUNT - 1);
        }
        if (this.screen == SCREEN_ALBUM) {
            return 3.0;
        }
        return 0.0;
    }

    private simChapter(): i32 {
        if (this.sim.mode == MODE_CAMPAIGN) {
            return this.clampI(this.sim.levelIndex / LEVELS_PER_CHAPTER, 0, CHAPTER_COUNT - 1);
        }
        if (this.sim.mode == MODE_DAILY) { return 1; }
        if (this.sim.mode == MODE_WEEKLY) { return 4; }
        return 11;
    }

    override draw(renderer: Renderer): void {
        if (this.isMenuScreen()) {
            this.gfx.trackVariant = 0;
            // On the title the command dock covers the lower front arcs;
            // cull attract orbs that would peek out behind its buttons.
            if (this.screen == SCREEN_TITLE) {
                this.gfx.demoBottomY = <f32>(this.hud.titleDock.y * this.hud.k - 16.0);
            } else {
                this.gfx.demoBottomY = 1000000.0;
            }
            this.gfx.packDemoCam(
                this.demoTime,
                this.parX,
                this.parY,
                this.demoChapter(),
                this.camShakeOut,
                this.camZoomOut,
            );
        } else {
            this.gfx.trackVariant = this.sim.trackVariant;
            this.gfx.aimGuide = this.screen == SCREEN_PLAY
                && this.sim.state == STATE_PLAYING
                && !(this.tutOn && this.tutIsCard(this.tutStep))
                && !this.sim.shotActive && this.sim.seatT <= 0.0 && this.sim.rippleT <= 0.0;
            this.gfx.pack(this.sim, this.parX, this.parY, this.camShakeOut, this.camZoomOut, <f32>this.simChapter());
        }
        let fade = this.transAlpha();
        if (fade > 0.001) {
            if (fade < 0.999) {
                renderer.save();
                renderer.modulateOpacity(fade);
                this.gfx.draw(renderer);
                renderer.restore();
            } else {
                this.gfx.draw(renderer);
            }
        }

        // Camera state is final for this frame -> project aim guide anchors.
        this.updateAimScreens();
        if (fade <= 0.001) { return; }

        let k = <f32>this.hud.k;
        let tScale = this.transScale();
        renderer.save();
        renderer.transform(Mat2D.withScale(k, k));
        if (tScale != 1.0) {
            let fm = Mat2D.identity();
            fm.xx = <f32>tScale;
            fm.yy = <f32>tScale;
            fm.tx = <f32>(this.hud.bw * 0.5 * (1.0 - tScale));
            fm.ty = <f32>(this.hud.bh * 0.5 * (1.0 - tScale));
            renderer.transform(fm);
        }
        if (fade < 0.999) { renderer.modulateOpacity(fade); }

        if (this.screen == SCREEN_TITLE) {
            this.fillHomeState();
            this.hud.drawTitle(renderer, this.time, this.muted, this.difficulty, this.home);
        } else if (this.screen == SCREEN_CHAPTERS) {
            this.hud.drawChapters(renderer, this.time, this.progMaxLevel, this.progStars);
        } else if (this.screen == SCREEN_LEVELS) {
            this.hud.drawLevels(renderer, this.time, this.levelChapter, this.progMaxLevel, this.progStars);
        } else if (this.screen == SCREEN_ALBUM) {
            let pc = this.hud.albumPageCount(this.albumTab);
            if (pc < 1) { pc = 1; }
            if (this.albumPage >= pc) { this.albumPage = pc - 1; }
            if (this.albumPage < 0) { this.albumPage = 0; }
            this.hud.drawAlbum(renderer, this.time, this.albumTab, this.albumPage, this.albumDetail);
        } else if (this.screen == SCREEN_PAUSE) {
            this.hud.drawPause(renderer, this.time, this.muted, this.difficulty);
        } else if (this.screen == SCREEN_PLAY) {
            let rt = this.resultT();
            if (rt >= 0.0) {
                // Staged result reveal: card/overlay eases in before stars pop.
                let enter = rt / 0.22;
                if (enter > 1.0) { enter = 1.0; }
                let ea = easeOutCubic01(enter);
                if (ea > 0.001) {
                    renderer.save();
                    renderer.modulateOpacity(ea);
                    this.fillResultInfo();
                    this.hud.drawResult(renderer, this.sim, this.time, rt, this.resultInfo);
                    renderer.restore();
                }
            } else {
                this.fillPlayView();
                this.hud.drawPlay(renderer, this.sim, this.time, this.view);
                for (let i = 0; i < FX_MAX; i++) {
                    if (this.fxOn[i] != 0) {
                        let t = this.fxT[i];
                        let d = this.fxDur[i];
                        let p = t / d;
                        if (p > 1.0) { p = 1.0; }
                        let u = t / 0.17;
                        if (u > 1.0) { u = 1.0; }
                        let pop = backOut01(u);
                        let base = this.fxKind[i] == 1 ? 0.72 : 0.84;
                        let scale = base + (1.0 - base) * pop;
                        let fadeIn = t < 0.06 ? t / 0.06 : 1.0;
                        let outP = (p - 0.50) / 0.50;
                        if (outP < 0.0) { outP = 0.0; }
                        let alpha = fadeIn * (1.0 - smooth01(outP));
                        this.hud.drawFloating(renderer, this.fxStr[i], this.fxX[i], this.fxY[i], alpha, scale, this.fxKind[i]);
                    }
                }
            }
        }

        // Toast overlay above every screen (design space).
        if (this.toastActive && this.toastCur >= 0 && this.toastCur < TOAST_MAX) {
            let t = this.toastT;
            let inP = t / 0.28;
            if (inP > 1.0) { inP = 1.0; }
            let inE = easeOutCubic01(inP);
            let outP = (TOAST_DUR - t) / 0.36;
            if (outP > 1.0) { outP = 1.0; }
            if (outP < 0.0) { outP = 0.0; }
            let outE = smooth01(outP);
            let a = inE * outE;
            if (a > 0.004) {
                let slide = -(1.0 - inE) * 18.0 - (1.0 - outE) * 12.0;
                let sc = 0.965 + 0.035 * backOut01(inP);
                let px = this.hud.bw * 0.5;
                let py = this.hud.portrait ? this.hud.topPad + 46.0 : (this.hud.compact ? this.hud.topPad + 34.0 : this.hud.topPad + 36.0);
                let tm = Mat2D.identity();
                tm.xx = <f32>sc;
                tm.yy = <f32>sc;
                tm.tx = <f32>(px * (1.0 - sc));
                tm.ty = <f32>(py * (1.0 - sc) + slide);
                renderer.save();
                renderer.transform(tm);
                this.hud.drawToast(renderer, this.time, this.toastTitle[this.toastCur], this.toastBody[this.toastCur], a);
                renderer.restore();
            }
        }
        renderer.restore();
    }
}

function fClamp(v: f32, lo: f32, hi: f32): f32 {
    if (v < lo) { return lo; }
    if (v > hi) { return hi; }
    return v;
}

function fClampD(v: f64, lo: f64, hi: f64): f64 {
    if (v < lo) { return lo; }
    if (v > hi) { return hi; }
    return v;
}

function smooth01(p: f64): f64 {
    let u = fClampD(p, 0.0, 1.0);
    return u * u * (3.0 - 2.0 * u);
}

function easeOutCubic01(p: f64): f64 {
    let u = fClampD(p, 0.0, 1.0);
    let v = 1.0 - u;
    return 1.0 - v * v * v;
}

function backOut01(p: f64): f64 {
    let u = fClampD(p, 0.0, 1.0);
    let c1 = 1.70158;
    let c3 = c1 + 1.0;
    let v = u - 1.0;
    return 1.0 + c3 * v * v * v + c1 * v * v;
}
