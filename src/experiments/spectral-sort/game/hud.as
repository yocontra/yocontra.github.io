// Spectral Sort — HUD, menus and overlays drawn with the Rive renderer on
// top of the 3D scene. All layout happens in "design units" scaled uniformly
// to the viewport: landscape base 1920x1080 (height fixed at 1080), portrait
// base 780 wide (design height grows with tall phones).

import { Renderer } from "rive/renderer";
import { Context } from "rive/host";
import {
    Paint,
    PaintStyle,
    BlendMode,
    Gradient,
    GradientStop,
    StrokeJoin,
    StrokeCap,
} from "rive/paint";
import { Path } from "rive/path";
import { Vector } from "rive/vector";
import { Color } from "rive/color";
import { Font, Text, TextRunStyle } from "rive/text";
import { Mat2D } from "rive/mat2d";
import { Sim, STATE_PLAYING } from "./sim";
import { CHAPTER_NAMES } from "./levels";
import {
    STAT_COUNT,
    PHOTO_COUNT,
    CENTERPIECE_COUNT,
    CURIO_COUNT,
    ACH_COUNT,
    PHOTO_NAMES,
    PHOTO_FLAVOR,
    PHOTO_STAR_MIN,
    CENTERPIECE_NAMES,
    CENTERPIECE_FLAVOR,
    CURIO_NAMES,
    CURIO_FLAVOR,
    CURIO_STAT,
    CURIO_THRESHOLD,
    ACH_NAMES,
    ACH_DESC,
    ACH_STAT,
    ACH_THRESHOLD,
    photoUnlockedFor,
    centerpieceUnlockedFor,
    curioUnlockedFor,
    curioProgressFor,
    achUnlockedFor,
    achProgressFor,
} from "./collection";

const HUE_R: StaticArray<i32> = [255, 70, 158, 255, 246];
const HUE_G: StaticArray<i32> = [170, 224, 126, 86, 232];
const HUE_B: StaticArray<i32> = [70, 196, 255, 106, 200];

const C_BONE_R: i32 = 244;
const C_BONE_G: i32 = 236;
const C_BONE_B: i32 = 220;
const C_GOLD_R: i32 = 236;
const C_GOLD_G: i32 = 190;
const C_GOLD_B: i32 = 108;
// v4 palette: burnished highlight, parchment body, deep ink, sealing-wax crimson.
const C_GOLD_HI_R: i32 = 255;
const C_GOLD_HI_G: i32 = 228;
const C_GOLD_HI_B: i32 = 170;
const C_GOLD_LO_R: i32 = 142;
const C_GOLD_LO_G: i32 = 94;
const C_GOLD_LO_B: i32 = 44;
const C_PARCH_R: i32 = 230;
const C_PARCH_G: i32 = 217;
const C_PARCH_B: i32 = 194;
const C_INK_R: i32 = 12;
const C_INK_G: i32 = 9;
const C_INK_B: i32 = 8;
const C_CRIM_R: i32 = 206;
const C_CRIM_G: i32 = 72;
const C_CRIM_B: i32 = 58;

// Chapter palette (12 chapters): top / bottom gradient + accent for album art.
const CHAP_TOP_R: StaticArray<i32> = [42, 14, 18, 40, 18, 20, 16, 42, 40, 28, 24, 28];
const CHAP_TOP_G: StaticArray<i32> = [28, 34, 32, 20, 26, 38, 18, 16, 18, 30, 32, 16];
const CHAP_TOP_B: StaticArray<i32> = [16, 28, 24, 30, 42, 34, 48, 22, 12, 34, 38, 48];
const CHAP_BOT_R: StaticArray<i32> = [92, 30, 40, 88, 44, 46, 42, 86, 82, 60, 54, 62];
const CHAP_BOT_G: StaticArray<i32> = [58, 72, 66, 38, 62, 82, 46, 30, 36, 62, 68, 40];
const CHAP_BOT_B: StaticArray<i32> = [26, 60, 42, 52, 98, 74, 104, 42, 20, 70, 80, 98];
const CHAP_ACC_R: StaticArray<i32> = [244, 150, 216, 250, 206, 194, 244, 238, 252, 234, 152, 226];
const CHAP_ACC_G: StaticArray<i32> = [198, 226, 214, 172, 224, 240, 214, 172, 168, 234, 222, 192];
const CHAP_ACC_B: StaticArray<i32> = [120, 196, 134, 192, 252, 220, 140, 162, 108, 238, 238, 252];

// Stat display labels + requirement phrasing (star glyph is drawn, never in text).
const STAT_LABELS: StaticArray<string> = [
    "LEVELS CLEARED",
    "CAMPAIGN STARS",
    "THREE-STAR LEVELS",
    "CHAPTERS COMPLETE",
    "SPIRITS ABSORBED",
    "BEST COMBO",
    "RESONANT RELEASES",
    "VESSELS MANIFESTED",
    "WILDCARDS ABSORBED",
    "VEILED SPIRITS",
    "CURSED SPIRITS",
    "DAILY WINS",
    "DAILY STREAK",
    "BEST DAILY STREAK",
    "DAILY BEST",
    "WEEKLY WINS",
    "WEEKLY BEST",
    "ENDLESS BEST",
    "ENDLESS ORBS",
    "ENDLESS RUNS"
];

const ROMAN_NUM: StaticArray<string> = [
    "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"
];

function romanNum(c: i32): string {
    if (c < 1 || c > 12) { return "I"; }
    return ROMAN_NUM[c - 1];
}

function pad2(v: i32): string {
    let n = v < 0 ? -v : v;
    if (n < 10) { return "0" + n.toString(); }
    return n.toString();
}

function statRequirement(stat: i32, n: i32): string {
    if (stat == 0) { return "Clear " + n.toString() + " campaign levels"; }
    if (stat == 1) { return "Earn " + n.toString() + " campaign stars"; }
    if (stat == 2) { return "Earn 3 stars on " + n.toString() + " levels"; }
    if (stat == 3) { return "Complete " + n.toString() + " chapters"; }
    if (stat == 4) { return "Absorb " + n.toString() + " spirits"; }
    if (stat == 5) { return "Reach a ×" + n.toString() + " combo"; }
    if (stat == 6) { return "Release " + n.toString() + " resonant spirits"; }
    if (stat == 7) { return "Manifest " + n.toString() + " vessels"; }
    if (stat == 8) { return "Absorb " + n.toString() + " wildcards"; }
    if (stat == 9) { return "Crack " + n.toString() + " veiled spirits"; }
    if (stat == 10) { return "Break " + n.toString() + " cursed spirits"; }
    if (stat == 11) { return "Win " + n.toString() + " Daily Séances"; }
    if (stat == 12) { return "Hold a " + n.toString() + "-day streak"; }
    if (stat == 13) { return "Best streak of " + n.toString() + " days"; }
    if (stat == 14) { return "Score " + formatInt(n) + " in Daily Séance"; }
    if (stat == 15) { return "Win " + n.toString() + " Weekly Haunts"; }
    if (stat == 16) { return "Score " + formatInt(n) + " in Weekly Haunt"; }
    if (stat == 17) { return "Score " + formatInt(n) + " in Midnight Loop"; }
    if (stat == 18) { return "Absorb " + n.toString() + " orbs in a loop"; }
    return "Play " + n.toString() + " Midnight Loops";
}

export class Rect {
    x: f64 = 0.0;
    y: f64 = 0.0;
    w: f64 = 0.0;
    h: f64 = 0.0;
    has(px: f64, py: f64): bool {
        return px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.h;
    }
    set(x: f64, y: f64, w: f64, h: f64): void {
        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;
    }
    cx(): f64 { return this.x + this.w * 0.5; }
    cy(): f64 { return this.y + this.h * 0.5; }
}

// ---- v2 view payloads (contract §4.3)

export class LeadInfo {
    on: bool = false;
    x: f64 = 0.0;
    y: f64 = 0.0;
    // -1 none, 0 normal, 1 veiled, 2 cracked, 3 wildcard, 4 cursed0, 5 cursed1, 6 cursed2
    kind: i32 = -1;
    hue: i32 = -1;
    lane: i32 = 0;
    res: bool = false;
}

export class HomeState {
    hasProgress: bool = false;
    contLevel: i32 = 1;
    dailyDone: bool = false;
    dailyStreak: i32 = 0;
}

export class ResultInfo {
    mode: i32 = 0;
    won: bool = false;
    title: string = "";
    subtitle: string = "";
    score: i32 = 0;
    best: i32 = 0;
    newBest: bool = false;
    stars: i32 = 0;
    stat1: string = "";
    stat2: string = "";
    btnA: string = "";
    btnB: string = "";
    btnC: string = "";
}

export class TutInfo {
    on: bool = false;
    step: i32 = 0;
    title: string = "";
    body: string = "";
    targets: i32 = 0;
    pointer: i32 = -1;
    button: string = "";
    hint: i32 = 0;
    hintT: f64 = 0.0;
    hintEmitter: i32 = -1;
    pointerTappable: bool = false;
}

export class PlayView {
    scoreShown: f64 = 0.0;
    startBanner: f64 = 0.0;
    burstT: f64 = 0.0;
    comboPop: f64 = 0.0;
    bestScore: i32 = 0;
    combo: i32 = 0;
    mode: i32 = 0;
    headerTag: string = "";
    headerName: string = "";
    lead0: LeadInfo = new LeadInfo();
    lead1: LeadInfo = new LeadInfo();
    tut: TutInfo = new TutInfo();
}

class Label {
    text: Text = new Text();
    style: TextRunStyle;
    content: string = "";
    tw: f64 = 0.0;
    th: f64 = 0.0;
    ox: f64 = 0.0;
    oy: f64 = 0.0;
    // Optical vertical centre as a fraction of the measured line box.
    // Cinzel caps sit slightly above the font box centre; Inter Tight caps centre.
    vc: f64 = 0.5;

    constructor(font: Font, size: f32, tracking: f32) {
        let style = new TextRunStyle(font);
        style.size = size;
        style.letterSpacing = tracking;
        style.paint = new Paint();
        this.style = style;
    }

    rebuild(font: Font, size: f32, tracking: f32): void {
        this.style.size = size;
        this.style.letterSpacing = tracking;
        this.text.clear();
        this.text.append(this.content, this.style);
        this.measure();
    }

    set(value: string): void {
        if (value == this.content) { return; }
        this.content = value;
        this.text.clear();
        this.text.append(value, this.style);
        this.measure();
    }

    measure(): void {
        let b = this.text.bounds();
        this.ox = <f64>b.v0.x;
        this.oy = <f64>b.v0.y;
        this.tw = <f64>(b.v1.x - b.v0.x);
        this.th = <f64>(b.v1.y - b.v0.y);
    }
}

function clampA(v: f64): i32 {
    if (v < 0.0) { return 0; }
    if (v > 255.0) { return 255; }
    return <i32>v;
}

function clampD(v: f64, lo: f64, hi: f64): f64 {
    if (v < lo) { return lo; }
    if (v > hi) { return hi; }
    return v;
}

export class Hud {
    ctx: Context? = null;
    fontTitle: Font? = null;
    fontBody: Font? = null;
    portrait: bool = false;
    compact: bool = false;
    labelsBuilt: bool = false;

    // Actual layout + design space
    w: f64 = 1920.0;
    h: f64 = 1080.0;
    k: f64 = 1.0;
    bw: f64 = 1920.0;
    bh: f64 = 1080.0;
    scale: f64 = 1.0;

    // Design-space pointer
    pdx: f64 = 0.0;
    pdy: f64 = 0.0;

    // Shared paints / paths
    paintFill: Paint = new Paint();
    paintStroke: Paint = new Paint()..style = PaintStyle.stroke..join = StrokeJoin.round..cap = StrokeCap.round;
    paintShadow: Paint = new Paint()..color = Color.rgba(0, 0, 0, 150);

    // Labels
    lblWordmark: Label? = null;
    lblSubtitle: Label? = null;
    lblHint: Label? = null;
    lblMute: Label? = null;
    lblBtnA: Label? = null;
    lblBtnB: Label? = null;
    lblBtnC: Label? = null;
    lblBtnD: Label? = null;
    lblBtnE: Label? = null;
    lblHeader: Label? = null;
    lblBack: Label? = null;
    lblTile: Label? = null;
    lblLevelTag: Label? = null;
    lblLevelName: Label? = null;
    lblScoreCap: Label? = null;
    lblScore: Label? = null;
    lblCombo: Label? = null;
    lblBest: Label? = null;
    lblStartTitle: Label? = null;
    lblStartSub: Label? = null;
    lblBurst: Label? = null;
    lblBurstSub: Label? = null;
    lblResTag: Label? = null;
    lblPanelTitle: Label? = null;
    lblResultTitle: Label? = null;
    lblResultSub: Label? = null;
    lblResultScoreCap: Label? = null;
    lblResultScore: Label? = null;
    lblResultBest: Label? = null;
    lblResultStat: Label? = null;
    lblFloat: Label? = null;
    lblKeyHint: Label? = null;

    // v3 labels
    lblMenu: Label? = null;
    lblMenuSub: Label? = null;
    lblPrimary: Label? = null;
    lblScreenTitle: Label? = null;
    lblScreenSub: Label? = null;
    lblHeaderSmall: Label? = null;
    lblChapterBig: Label? = null;
    lblLvlStars: Label? = null;
    lblChTag: Label? = null;
    lblChName: Label? = null;
    lblChStars: Label? = null;
    lblChHint: Label? = null;
    lblTab: Label? = null;
    lblCardName: Label? = null;
    lblCardFlavor: Label? = null;
    lblCardHint: Label? = null;
    lblPage: Label? = null;
    lblItemCount: Label? = null;
    lblHonorName: Label? = null;
    lblHonorDesc: Label? = null;
    lblHonorVal: Label? = null;
    lblDetailName: Label? = null;
    lblDetailBody: Label? = null;
    lblDetailTag: Label? = null;
    lblDetailReq: Label? = null;
    lblDetailVal: Label? = null;
    lblToastTitle: Label? = null;
    lblToastBody: Label? = null;
    // v4 editorial labels
    lblOverline: Label? = null;
    lblChip: Label? = null;
    lblChNum: Label? = null;

    // Tutorial labels
    lblTutTitle: Label? = null;
    lblTutBody0: Label? = null;
    lblTutBody1: Label? = null;
    lblTutBody2: Label? = null;
    lblTutBody3: Label? = null;
    lblTutMeasure: Label? = null;
    lblTutAction: Label? = null;
    lblTutBtn: Label? = null;
    lblTutSkip: Label? = null;

    // Hit rects & geometry
    pad: f64 = 56.0;
    topPad: f64 = 44.0;
    botPad: f64 = 40.0;
    // Bottom-centre safe band (web watermark) expressed in design units (~44 CSS px min).
    safeBot: f64 = 56.0;
    // Result card vertical rhythm (offsets from cardY), computed per mode in layout().
    resTitleOff: f64 = 26.0;
    resSubOff: f64 = 92.0;
    resEmOff: f64 = 168.0;
    resCapOff: f64 = 236.0;
    resScoreOff: f64 = 254.0;
    resBestOff: f64 = 356.0;
    resStat1Off: f64 = 390.0;
    resStat2Off: f64 = 414.0;
    resRuleHalf: f64 = 112.0;
    resStarR: f64 = 34.0;
    resStarSp: f64 = 88.0;

    emitterR: f64 = 64.0;
    emitterCX: StaticArray<f64> = new StaticArray<f64>(5);
    emitterCY: StaticArray<f64> = new StaticArray<f64>(5);
    emitRad: StaticArray<f64> = new StaticArray<f64>(5);
    emitHit: StaticArray<f64> = new StaticArray<f64>(5);

    muteRect: Rect = new Rect();
    titleA: Rect = new Rect();
    titleB: Rect = new Rect();
    titleC: Rect = new Rect();
    titleD: Rect = new Rect();
    titleE: Rect = new Rect();
    titleF: Rect = new Rect();
    backRect: Rect = new Rect();
    albumTabRects: StaticArray<Rect> = new StaticArray<Rect>(4);
    albumPrevRect: Rect = new Rect();
    albumNextRect: Rect = new Rect();
    albumBackRect: Rect = new Rect();
    pauseBtn: Rect = new Rect();
    pauseA: Rect = new Rect();
    pauseB: Rect = new Rect();
    pauseC: Rect = new Rect();
    pauseD: Rect = new Rect();
    pauseE: Rect = new Rect();
    resultA: Rect = new Rect();
    resultB: Rect = new Rect();
    resultC: Rect = new Rect();
    tutCard: Rect = new Rect();
    tutBtnRect: Rect = new Rect();
    tutSkipRect: Rect = new Rect();
    tutBtnDraw: Rect = new Rect();

    // Result card
    cardX: f64 = 0.0;
    cardY: f64 = 0.0;
    cardW: f64 = 0.0;
    cardH: f64 = 0.0;
    // Pause card
    pauseCardX: f64 = 0.0;
    pauseCardY: f64 = 0.0;
    pauseCardW: f64 = 0.0;
    pauseCardH: f64 = 0.0;

    // v4 title command dock (desktop) / ledger panel (compact)
    titleDock: Rect = new Rect();
    tmpRect: Rect = new Rect();

    // v4 hover easing channels + frame clock
    hov: StaticArray<f64> = new StaticArray<f64>(128);
    fTime: f64 = -1000.0;
    fdt: f64 = 0.016;
    lastRoot: i32 = -1;

    gridX: f64 = 0.0;
    gridY: f64 = 0.0;
    gridCell: f64 = 128.0;
    gridGap: f64 = 16.0;

    // v3 chapters grid geometry
    chapCols: i32 = 4;
    chapRows: i32 = 3;
    chapX: f64 = 0.0;
    chapY: f64 = 0.0;
    chapCellW: f64 = 300.0;
    chapCellH: f64 = 200.0;
    chapGap: f64 = 20.0;
    chapMaxLevel: i32 = 1;

    // v3 album geometry + collection state
    albX: f64 = 0.0;
    albY: f64 = 0.0;
    albW: f64 = 1600.0;
    albH: f64 = 700.0;
    albGap: f64 = 16.0;
    albCols: StaticArray<i32> = new StaticArray<i32>(4);
    albRows: StaticArray<i32> = new StaticArray<i32>(4);
    albTabNow: i32 = 0;
    albPageNow: i32 = 0;
    albDetailNow: i32 = -1;
    colStats: StaticArray<i32> = new StaticArray<i32>(20);
    colChapStars: StaticArray<i32> = new StaticArray<i32>(12);
    colChapCleared: StaticArray<i32> = new StaticArray<i32>(12);
    colReady: bool = false;

    // text wrap scratch buffers (used synchronously while drawing)
    wrapA: StaticArray<string> = new StaticArray<string>(6);
    wrapB: StaticArray<string> = new StaticArray<string>(6);
    wrapC: StaticArray<string> = new StaticArray<string>(6);
    wrapD: StaticArray<string> = new StaticArray<string>(6);

    // Tutorial body wrap cache + appear animation state
    tutWrapBody: string = "";
    tutWrapW: f64 = -1.0;
    tutLine0: string = "";
    tutLine1: string = "";
    tutLine2: string = "";
    tutLine3: string = "";
    tutLineCount: i32 = 0;
    tutBodyW: f64 = 500.0;
    tutStepSeen: i32 = -1;
    tutStepT: f64 = 0.0;

    init(context: Context): bool {
        this.ctx = context;
        let ft = context.font("Cinzel");
        let fb = context.font("InterTight");
        if (ft == null || fb == null) {
            context.log("hud: missing fonts Cinzel/InterTight");
            return false;
        }
        this.fontTitle = ft;
        this.fontBody = fb;
        this.buildLabels();
        return true;
    }

    private makeLabel(font: Font, size: f32, tracking: f32): Label {
        let l = new Label(font, size, tracking);
        let ft = this.fontTitle;
        if (ft != null && font == ft) { l.vc = 0.456; }
        return l;
    }

    // Top edge for a label optically centred on cy (ink centre, not line box).
    private vCenterTop(lbl: Label, cy: f64): f64 {
        return cy - lbl.th * lbl.vc;
    }

    private clampI(v: i32, lo: i32, hi: i32): i32 {
        if (v < lo) { return lo; }
        if (v > hi) { return hi; }
        return v;
    }

    private buildLabels(): void {
        this.labelsBuilt = false;
        let ft = this.fontTitle;
        let fb = this.fontBody;
        if (ft == null || fb == null) { return; }
        let p = this.portrait;
        let c = this.compact;
        let ws = p ? 70.0 : (c ? 46.0 : 68.0);
        let wt = p ? 4.6 : (c ? 3.4 : 6.5);
        this.lblWordmark = this.makeLabel(ft, <f32>ws, <f32>wt);
        this.lblSubtitle = this.makeLabel(fb, <f32>(p ? 22.0 : (c ? 20.0 : 17.0)), <f32>(p ? 3.0 : (c ? 2.2 : 4.6)));
        this.lblHint = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 16.0)), 0.8);
        this.lblMute = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 21.0 : 16.0)), <f32>(p ? 1.4 : (c ? 1.4 : 1.8)));
        this.lblBtnA = this.makeLabel(fb, <f32>(p ? 32.0 : (c ? 30.0 : 22.0)), 2.8);
        this.lblBtnB = this.makeLabel(fb, <f32>(p ? 29.0 : (c ? 27.0 : 21.0)), 2.6);
        this.lblBtnC = this.makeLabel(fb, <f32>(p ? 27.0 : (c ? 25.0 : 20.0)), 2.2);
        this.lblBtnD = this.makeLabel(fb, <f32>(p ? 27.0 : (c ? 25.0 : 20.0)), 2.2);
        this.lblBtnE = this.makeLabel(fb, <f32>(p ? 27.0 : (c ? 25.0 : 20.0)), 2.2);
        this.lblHeader = this.makeLabel(ft, <f32>(p ? 40.0 : (c ? 36.0 : 40.0)), 3.2);
        this.lblBack = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 24.0 : 18.0)), 2.2);
        this.lblTile = this.makeLabel(ft, <f32>(p ? 44.0 : (c ? 40.0 : 46.0)), 1.0);
        this.lblLevelTag = this.makeLabel(fb, <f32>(p ? 22.0 : (c ? 22.0 : 16.0)), 2.6);
        this.lblLevelName = this.makeLabel(ft, <f32>(p ? 34.0 : (c ? 34.0 : 26.0)), 1.2);
        this.lblScoreCap = this.makeLabel(fb, <f32>(p ? 22.0 : (c ? 22.0 : 15.0)), 2.6);
        this.lblScore = this.makeLabel(ft, <f32>(p ? 56.0 : (c ? 48.0 : 46.0)), 1.0);
        this.lblCombo = this.makeLabel(fb, <f32>(p ? 28.0 : (c ? 27.0 : 20.0)), 2.0);
        this.lblBest = this.makeLabel(fb, <f32>(p ? 22.0 : (c ? 22.0 : 15.0)), 1.6);
        this.lblStartTitle = this.makeLabel(ft, <f32>(p ? 56.0 : (c ? 48.0 : 56.0)), <f32>(p ? 3.0 : 4.0));
        this.lblStartSub = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 22.0 : 18.0)), 3.0);
        this.lblBurst = this.makeLabel(ft, <f32>(p ? 44.0 : (c ? 40.0 : 36.0)), 4.4);
        this.lblBurstSub = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), 3.0);
        this.lblResTag = this.makeLabel(ft, <f32>(p ? 22.0 : (c ? 21.0 : 16.0)), 1.8);
        this.lblPanelTitle = this.makeLabel(ft, <f32>(p ? 52.0 : (c ? 42.0 : 46.0)), 3.4);
        this.lblResultTitle = this.makeLabel(ft, <f32>(p ? 46.0 : (c ? 38.0 : 42.0)), 2.6);
        this.lblResultSub = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 21.0 : 18.0)), 2.0);
        this.lblResultScoreCap = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), 2.6);
        this.lblResultScore = this.makeLabel(ft, <f32>(p ? 86.0 : (c ? 60.0 : 66.0)), 1.4);
        this.lblResultBest = this.makeLabel(fb, <f32>(p ? 22.0 : (c ? 21.0 : 16.0)), 1.8);
        this.lblResultStat = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), 1.2);
        this.lblFloat = this.makeLabel(ft, <f32>(p ? 40.0 : (c ? 34.0 : 30.0)), 1.0);
        this.lblKeyHint = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), 0.4);

        // v3 typography (CSS-aware minimums: primary >= 13-14 px, secondary >= 11-12 px, sublines >= 10 px on phones)
        this.lblMenu = this.makeLabel(fb, <f32>(p ? 26.0 : (c ? 24.0 : 19.0)), <f32>(p ? 1.6 : (c ? 1.2 : 1.4)));
        this.lblMenuSub = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), 1.2);
        this.lblPrimary = this.makeLabel(fb, <f32>(p ? 34.0 : (c ? 29.0 : 22.0)), <f32>(p ? 2.2 : (c ? 1.8 : 2.4)));
        this.lblScreenTitle = this.makeLabel(ft, <f32>(p ? 42.0 : (c ? 36.0 : 44.0)), <f32>(p ? 3.0 : (c ? 2.6 : 3.6)));
        this.lblScreenSub = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), <f32>(p ? 1.6 : (c ? 1.4 : 2.4)));
        this.lblHeaderSmall = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), <f32>(p ? 1.8 : (c ? 1.6 : 2.6)));
        this.lblChapterBig = this.makeLabel(ft, <f32>(p ? 36.0 : (c ? 34.0 : 42.0)), 1.6);
        this.lblLvlStars = this.makeLabel(fb, <f32>(p ? 22.0 : (c ? 22.0 : 16.0)), 1.6);
        this.lblChTag = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 19.5 : 15.0)), <f32>(p ? 1.2 : (c ? 0.6 : 2.0)));
        this.lblChName = this.makeLabel(ft, <f32>(p ? 24.0 : (c ? 23.0 : 23.0)), 0.8);
        this.lblChStars = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 19.5 : 15.0)), 1.0);
        this.lblChHint = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 19.5 : 15.0)), 1.4);
        this.lblTab = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 24.0 : 17.0)), <f32>(p ? 0.8 : (c ? 1.0 : 1.6)));
        this.lblCardName = this.makeLabel(ft, <f32>(p ? 22.0 : (c ? 23.0 : 19.0)), 0.6);
        this.lblCardFlavor = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), 0.1);
        this.lblCardHint = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), 1.2);
        this.lblPage = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 24.0 : 17.0)), 2.2);
        this.lblItemCount = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), 1.8);
        this.lblHonorName = this.makeLabel(ft, <f32>(p ? 24.0 : (c ? 23.0 : 20.0)), 0.6);
        this.lblHonorDesc = this.makeLabel(fb, <f32>(p ? 22.0 : (c ? 20.0 : 15.5)), 0.1);
        this.lblHonorVal = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), 1.0);
        this.lblDetailName = this.makeLabel(ft, <f32>(p ? 36.0 : (c ? 34.0 : 34.0)), 1.2);
        this.lblDetailBody = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 24.0 : 18.0)), 0.1);
        this.lblDetailTag = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 22.0 : 15.0)), 2.2);
        this.lblDetailReq = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 23.0 : 17.0)), 0.3);
        this.lblDetailVal = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 22.0 : 15.0)), 1.0);
        this.lblToastTitle = this.makeLabel(ft, <f32>(p ? 24.0 : (c ? 26.0 : 22.0)), 2.0);
        this.lblToastBody = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 22.0 : 16.0)), 0.1);
        // v4 editorial labels
        this.lblOverline = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 22.0 : 15.0)), <f32>(p ? 2.2 : (c ? 2.0 : 3.0)));
        this.lblChip = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 21.0 : 16.0)), <f32>(p ? 1.4 : (c ? 1.2 : 1.8)));
        this.lblChNum = this.makeLabel(ft, <f32>(p ? 22.0 : (c ? 24.0 : 19.0)), 1.0);

        // Tutorial typography
        let tutTitleSize: f32 = <f32>(p ? 34.0 : (c ? 27.0 : 26.0));
        let tutBodySize: f32 = <f32>(p ? 23.0 : (c ? 20.0 : 17.5));
        this.lblTutTitle = this.makeLabel(ft, tutTitleSize, 0.8);
        this.lblTutBody0 = this.makeLabel(fb, tutBodySize, 0.2);
        this.lblTutBody1 = this.makeLabel(fb, tutBodySize, 0.2);
        this.lblTutBody2 = this.makeLabel(fb, tutBodySize, 0.2);
        this.lblTutBody3 = this.makeLabel(fb, tutBodySize, 0.2);
        this.lblTutMeasure = this.makeLabel(fb, tutBodySize, 0.2);
        this.lblTutAction = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 14.5)), <f32>(c ? 1.2 : 1.6));
        this.lblTutBtn = this.makeLabel(fb, <f32>(p ? 28.0 : (c ? 25.0 : 21.0)), 2.4);
        this.lblTutSkip = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), 1.8);
        this.tutWrapBody = "";
        this.tutWrapW = -1.0;
        this.labelsBuilt = true;
    }

    private setEmitterDefaults(): void {
        let p = this.portrait;
        let c = this.compact;
        let u: StaticArray<f64> = new StaticArray<f64>(5);
        let v: StaticArray<f64> = new StaticArray<f64>(5);
        if (p) {
            u[0] = 0.113; u[1] = 0.262; u[2] = 0.500; u[3] = 0.738; u[4] = 0.887;
            v[0] = 0.541; v[1] = 0.611; v[2] = 0.638; v[3] = 0.611; v[4] = 0.541;
        } else if (c) {
            u[0] = 0.232; u[1] = 0.314; u[2] = 0.500; u[3] = 0.686; u[4] = 0.769;
            v[0] = 0.608; v[1] = 0.733; v[2] = 0.793; v[3] = 0.733; v[4] = 0.608;
        } else {
            u[0] = 0.173; u[1] = 0.273; u[2] = 0.500; u[3] = 0.727; u[4] = 0.827;
            v[0] = 0.608; v[1] = 0.733; v[2] = 0.793; v[3] = 0.733; v[4] = 0.608;
        }
        for (let j = 0; j < 5; j++) {
            this.emitterCX[j] = u[j] * this.bw;
            this.emitterCY[j] = v[j] * this.bh;
        }
        this.recomputeEmitterMetrics();
    }

    private recomputeEmitterMetrics(): void {
        let sumR = 0.0;
        for (let j = 0; j < 5; j++) {
            let dmin = 1.0e9;
            for (let i = 0; i < 5; i++) {
                if (i == j) { continue; }
                let dx = this.emitterCX[i] - this.emitterCX[j];
                let dy = this.emitterCY[i] - this.emitterCY[j];
                let d = Math.sqrt(dx * dx + dy * dy);
                if (d < dmin) { dmin = d; }
            }
            if (dmin > 1.0e8 || dmin < 1.0) { dmin = 170.0; }
            let rr = dmin * 0.27;
            if (rr < 36.0) { rr = 36.0; }
            let cap = this.portrait ? 54.0 : (this.compact ? 56.0 : 66.0);
            if (rr > cap) { rr = cap; }
            this.emitRad[j] = rr;
            let hr = dmin * 0.46;
            if (hr < 78.0) { hr = 78.0; }
            if (hr > 118.0) { hr = 118.0; }
            this.emitHit[j] = hr;
            sumR += rr;
        }
        this.emitterR = sumR * 0.2;
    }

    // Compute design space + hit geometry. Call on resize / before events.
    layout(width: f64, height: f64, scale: f64): void {
        this.w = width;
        this.h = height;
        this.scale = scale;
        if (width <= 0.0 || height <= 0.0) { return; }
        let p = height > width * 1.05;
        let c = !p && height < 670.0;
        if (p != this.portrait || c != this.compact || !this.labelsBuilt) {
            this.portrait = p;
            this.compact = c;
            this.buildLabels();
        }
        if (p) {
            // Portrait: 780-wide phone stage; cap scale on tablets so CSS type stays proportionate.
            this.k = Math.min(width / 780.0, 1.0);
            this.bw = width / this.k;
            this.bh = height / this.k;
            this.pad = clampD(this.bw * 0.055, 36.0, 56.0);
            this.topPad = 40.0;
            this.safeBot = Math.max(48.0, 44.0 / this.k);
            this.botPad = this.safeBot;
            this.gridGap = 14.0;
        } else if (c) {
            // Compact landscape: 720-unit tall stage (not 1080) keeps CSS type legible.
            this.bh = 720.0;
            this.k = height / this.bh;
            this.bw = width / this.k;
            this.pad = clampD(this.bw * 0.02, 24.0, 32.0);
            this.topPad = 18.0;
            this.safeBot = Math.max(40.0, 44.0 / this.k);
            this.botPad = this.safeBot;
            this.gridGap = 10.0;
        } else {
            this.bh = 1080.0;
            this.k = height / this.bh;
            this.bw = width / this.k;
            this.pad = clampD(this.bw * 0.036, 38.0, 56.0);
            this.topPad = 30.0;
            this.safeBot = Math.max(48.0, 44.0 / this.k);
            this.botPad = 40.0;
            this.gridGap = 14.0;
        }

        // Emitter control defaults (driven by setEmitters once projections exist)
        this.setEmitterDefaults();

        // Mute button (top-right)
        if (p) {
            this.muteRect.set(this.bw - this.pad - 230.0, this.topPad + 2.0, 230.0, 54.0);
        } else if (this.compact) {
            this.muteRect.set(this.bw - this.pad - 196.0, this.topPad + 2.0, 196.0, 48.0);
        } else {
            this.muteRect.set(this.bw - this.pad - 190.0, this.topPad + 4.0, 190.0, 46.0);
        }

        // Title buttons: primary continue + 2x2 menu + album.
        // Portrait: lower command stack leaving the hero window free above.
        // Compact: left ledger panel beside the hero with generous buttons.
        // Desktop: bottom command dock with tall single/two-line caps.
        if (p) {
            let cw = Math.min(this.bw - this.pad * 2.0, 740.0);
            let dx = this.bw * 0.5 - cw * 0.5;
            let dockY = this.bh - this.safeBot - 444.0;
            this.titleDock.set(dx, dockY, cw, 444.0);
            this.titleA.set(dx, dockY, cw, 108.0);
            let halfW = (cw - 14.0) * 0.5;
            let row1 = dockY + 124.0;
            let row2 = row1 + 118.0;
            this.titleB.set(dx, row1, halfW, 104.0);
            this.titleC.set(dx + halfW + 14.0, row1, halfW, 104.0);
            this.titleD.set(dx, row2, halfW, 104.0);
            this.titleE.set(dx + halfW + 14.0, row2, halfW, 104.0);
            this.titleF.set(dx, row2 + 118.0, cw, 84.0);
        } else if (this.compact) {
            let dw = clampD(this.bw * 0.40, 560.0, 640.0);
            let dx = this.pad;
            this.titleDock.set(dx, 14.0, dw, this.bh - 28.0);
            let ix = dx + 22.0;
            let iw = dw - 44.0;
            let ctaY = 198.0;
            let row1 = ctaY + 102.0;
            let row2 = row1 + 98.0;
            let halfW = (iw - 10.0) * 0.5;
            this.titleA.set(ix, ctaY, iw, 92.0);
            this.titleB.set(ix, row1, halfW, 88.0);
            this.titleC.set(ix + halfW + 10.0, row1, halfW, 88.0);
            this.titleD.set(ix, row2, halfW, 88.0);
            this.titleE.set(ix + halfW + 10.0, row2, halfW, 88.0);
            this.titleF.set(ix, row2 + 98.0, iw, 74.0);
        } else {
            let dw = clampD(this.bw - this.pad * 2.0, 1120.0, 1280.0);
            let dx = this.bw * 0.5 - dw * 0.5;
            let dh = 166.0;
            let dy = this.bh - this.safeBot - dh;
            this.titleDock.set(dx, dy, dw, dh);
            let ip = 16.0;
            let gap = 12.0;
            let contW = clampD(dw * 0.29, 310.0, 372.0);
            let albW = clampD(dw * 0.18, 190.0, 224.0);
            let menuW = (dw - ip * 2.0 - contW - albW - gap * 3.0) * 0.5;
            let menuX = dx + ip + contW + gap;
            let m2X = menuX + menuW + gap;
            this.titleA.set(dx + ip, dy + (dh - 88.0) * 0.5, contW, 88.0);
            this.titleB.set(menuX, dy + 14.0, menuW, 64.0);
            this.titleC.set(m2X, dy + 14.0, menuW, 64.0);
            this.titleD.set(menuX, dy + 88.0, menuW, 64.0);
            this.titleE.set(m2X, dy + 88.0, menuW, 64.0);
            this.titleF.set(dx + dw - ip - albW, dy + (dh - 76.0) * 0.5, albW, 76.0);
        }
        let tcx = this.bw * 0.5;

        // Level select back button + grid
        if (p) {
            this.backRect.set(this.pad, this.topPad, 168.0, 76.0);
        } else if (this.compact) {
            this.backRect.set(this.pad, this.topPad, 170.0, 60.0);
        } else {
            this.backRect.set(this.pad, this.topPad, 150.0, 50.0);
        }
        // 5x5 tile grid fits between the header block and the bottom safe band.
        let areaTop = 0.0;
        let areaBot = 0.0;
        if (p) {
            areaTop = this.topPad + 252.0;
            areaBot = this.bh - this.safeBot - 10.0;
        } else if (this.compact) {
            areaTop = 126.0;
            areaBot = this.bh - this.safeBot - 2.0;
        } else {
            areaTop = 184.0;
            areaBot = this.bh - this.safeBot - 6.0;
        }
        let availW = this.bw - this.pad * 2.0;
        let availH = areaBot - areaTop;
        let gap = this.gridGap;
        let cell = (availW - gap * 4.0) / 5.0;
        let cellH = (availH - gap * 4.0) / 5.0;
        if (cellH < cell) { cell = cellH; }
        if (cell > 210.0) { cell = 210.0; }
        if (cell < 28.0) { cell = 28.0; }
        this.gridCell = cell;
        let gridW = cell * 5.0 + gap * 4.0;
        let gridH = gridW;
        this.gridX = this.bw * 0.5 - gridW * 0.5;
        this.gridY = areaTop + (areaBot - areaTop - gridH) * 0.5;
        if (this.gridY < areaTop) { this.gridY = areaTop; }

        // Pause button (play HUD top-left)
        if (p) {
            this.pauseBtn.set(this.pad, this.topPad, 84.0, 84.0);
        } else if (this.compact) {
            this.pauseBtn.set(this.pad, this.topPad, 72.0, 72.0);
        } else {
            this.pauseBtn.set(this.pad, this.topPad, 46.0, 46.0);
        }

        // Pause card (5 buttons) fits short portrait/tablet and compact stages.
        if (p) {
            this.pauseCardW = Math.min(this.bw - this.pad * 2.0, 660.0);
            this.pauseCardH = 720.0;
        } else if (this.compact) {
            this.pauseCardW = Math.min(this.bw - this.pad * 2.0 - 100.0, 760.0);
            this.pauseCardH = Math.min(this.bh - 48.0, 640.0);
        } else {
            this.pauseCardW = 640.0;
            this.pauseCardH = 570.0;
        }
        this.pauseCardX = this.bw * 0.5 - this.pauseCardW * 0.5;
        this.pauseCardY = this.bh * 0.5 - this.pauseCardH * 0.5;
        let pbtnW = p ? Math.min(this.pauseCardW - 100.0, 500.0) : (this.compact ? Math.min(this.pauseCardW - 120.0, 600.0) : 400.0);
        let pbtnH = p ? 80.0 : (this.compact ? 66.0 : 56.0);
        let pbtnGap = p ? 12.0 : (this.compact ? 10.0 : 10.0);
        let pbtnX = this.bw * 0.5 - pbtnW * 0.5;
        let pbtnY0 = this.pauseCardY + (p ? 186.0 : (this.compact ? 140.0 : 136.0));
        this.pauseA.set(pbtnX, pbtnY0, pbtnW, pbtnH);
        this.pauseB.set(pbtnX, pbtnY0 + (pbtnH + pbtnGap), pbtnW, pbtnH);
        this.pauseC.set(pbtnX, pbtnY0 + (pbtnH + pbtnGap) * 2.0, pbtnW, pbtnH);
        this.pauseD.set(pbtnX, pbtnY0 + (pbtnH + pbtnGap) * 3.0, pbtnW, pbtnH);
        this.pauseE.set(pbtnX, pbtnY0 + (pbtnH + pbtnGap) * 4.0, pbtnW, pbtnH);

        // Tutorial card geometry + rects
        if (p) {
            let tw = Math.min(this.bw - this.pad * 2.0, 700.0);
            this.tutCard.set(this.bw * 0.5 - tw * 0.5, this.bh - this.safeBot - 24.0 - 372.0, tw, 372.0);
            this.tutBtnRect.set(this.tutCard.cx() - 210.0, this.tutCard.y + this.tutCard.h - 100.0, 420.0, 78.0);
            this.tutSkipRect.set(this.tutCard.x + this.tutCard.w - 24.0 - 96.0, this.tutCard.y + 14.0, 96.0, 42.0);
            this.tutBodyW = this.tutCard.w - 80.0;
        } else if (this.compact) {
            let cw = this.bw - this.pad * 2.0;
            this.tutCard.set(this.pad, this.bh - 132.0, cw, 118.0);
            let bx = this.tutCard.x + cw - 18.0 - 230.0;
            this.tutBtnRect.set(bx, this.tutCard.y + 25.0, 230.0, 68.0);
            this.tutSkipRect.set(bx - 14.0 - 96.0, this.tutCard.y + 35.0, 96.0, 48.0);
            this.tutBodyW = bx - 92.0 - (this.tutCard.x + 168.0);
        } else {
            let dw = Math.min(this.bw - this.pad * 2.0, 844.0);
            this.tutCard.set(this.pad, this.bh - this.safeBot - 12.0 - 196.0, dw, 196.0);
            this.tutBtnRect.set(this.tutCard.x + dw - 24.0 - 210.0, this.tutCard.y + this.tutCard.h - 72.0, 210.0, 56.0);
            this.tutSkipRect.set(this.tutCard.x + dw - 20.0 - 84.0, this.tutCard.y + 12.0, 84.0, 38.0);
            this.tutBodyW = dw - 56.0 - 250.0 - 20.0;
        }

        // Result card + vertical rhythm (fits short portrait/tablet and compact stages).
        if (p) {
            this.cardW = Math.min(this.bw - this.pad * 2.0, 668.0);
            this.cardH = 860.0;
            this.resTitleOff = 24.0;
            this.resSubOff = 92.0;
            this.resEmOff = 210.0;
            this.resCapOff = 296.0;
            this.resScoreOff = 326.0;
            this.resBestOff = 452.0;
            this.resStat1Off = 496.0;
            this.resStat2Off = 524.0;
            this.resRuleHalf = 130.0;
            this.resStarR = 42.0;
            this.resStarSp = 104.0;
        } else if (this.compact) {
            this.cardW = 820.0;
            this.cardH = 646.0;
            this.resTitleOff = 10.0;
            this.resSubOff = 64.0;
            this.resEmOff = 156.0;
            this.resCapOff = 214.0;
            this.resScoreOff = 240.0;
            this.resBestOff = 326.0;
            this.resStat1Off = 357.0;
            this.resStat2Off = 385.0;
            this.resRuleHalf = 140.0;
            this.resStarR = 30.0;
            this.resStarSp = 72.0;
        } else {
            this.cardW = Math.min(this.bw - this.pad * 2.0 - 40.0, 760.0);
            this.cardH = 680.0;
            this.resTitleOff = 22.0;
            this.resSubOff = 84.0;
            this.resEmOff = 174.0;
            this.resCapOff = 236.0;
            this.resScoreOff = 258.0;
            this.resBestOff = 356.0;
            this.resStat1Off = 394.0;
            this.resStat2Off = 420.0;
            this.resRuleHalf = 112.0;
            this.resStarR = 30.0;
            this.resStarSp = 84.0;
        }
        this.cardX = this.bw * 0.5 - this.cardW * 0.5;
        this.cardY = this.bh * 0.5 - this.cardH * 0.5;
        let rbtnW = p ? Math.min(this.cardW - 120.0, 520.0) : (this.compact ? 500.0 : 420.0);
        let rbtnH = p ? 82.0 : (this.compact ? 62.0 : 56.0);
        let rbtnGap = p ? 12.0 : (this.compact ? 8.0 : 10.0);
        let rbtnX = this.bw * 0.5 - rbtnW * 0.5;
        let rbtnY0 = this.cardY + (p ? 570.0 : (this.compact ? 424.0 : 458.0));
        this.resultA.set(rbtnX, rbtnY0, rbtnW, rbtnH);
        this.resultB.set(rbtnX, rbtnY0 + rbtnH + rbtnGap, rbtnW, rbtnH);
        this.resultC.set(rbtnX, rbtnY0 + (rbtnH + rbtnGap) * 2.0, rbtnW, rbtnH);

        // Chapters grid (12 cards) — 2x6 on tall phones, 3x4 on short portrait/tablets.
        if (p) {
            let triple = this.bh < 1260.0 || this.bw >= 900.0;
            this.chapCols = triple ? 3 : 2;
            this.chapRows = triple ? 4 : 6;
            this.chapGap = 14.0;
            let gTop = 160.0;
            let gBot = this.bh - this.safeBot - 8.0;
            let pW = this.bw - this.pad * 2.0;
            let cw = (pW - this.chapGap * <f64>(this.chapCols - 1)) / <f64>this.chapCols;
            let ch = (gBot - gTop - this.chapGap * <f64>(this.chapRows - 1)) / <f64>this.chapRows;
            if (ch > 260.0) { ch = 260.0; }
            this.chapCellW = cw;
            this.chapCellH = ch;
            this.chapX = this.pad;
            let gh = ch * <f64>this.chapRows + this.chapGap * <f64>(this.chapRows - 1);
            this.chapY = gTop + (gBot - gTop - gh) * 0.5;
            if (this.chapY < gTop) { this.chapY = gTop; }
        } else if (this.compact) {
            this.chapCols = 6;
            this.chapRows = 2;
            this.chapGap = 12.0;
            let kTop = 120.0;
            let kBot = this.bh - this.safeBot - 2.0;
            let kW = this.bw - this.pad * 2.0;
            let cw = (kW - this.chapGap * 5.0) / 6.0;
            let ch = (kBot - kTop - this.chapGap) / 2.0;
            this.chapCellW = cw;
            this.chapCellH = ch;
            this.chapX = this.pad;
            let gh = ch * 2.0 + this.chapGap;
            this.chapY = kTop + (kBot - kTop - gh) * 0.5;
        } else {
            this.chapCols = 4;
            this.chapRows = 3;
            this.chapGap = 14.0;
            let lTop = 144.0;
            let lBot = this.bh - this.safeBot - 6.0;
            let lW = this.bw - this.pad * 2.0;
            let cw = (lW - this.chapGap * 3.0) / 4.0;
            let ch = (lBot - lTop - this.chapGap * 2.0) / 3.0;
            if (ch > 330.0) { ch = 330.0; }
            this.chapCellW = cw;
            this.chapCellH = ch;
            this.chapX = this.pad;
            let gh = ch * 3.0 + this.chapGap * 2.0;
            this.chapY = lTop + (lBot - lTop - gh) * 0.5;
            if (this.chapY < lTop) { this.chapY = lTop; }
        }

        // Album geometry (header, tabs, grid, pager) recomputed from bh/bw.
        this.albumBackRect.set(this.backRect.x, this.backRect.y, this.backRect.w, this.backRect.h);
        for (let i = 0; i < 4; i++) {
            this.albumTabRects[i] = new Rect();
        }
        if (p) {
            this.albX = this.pad;
            this.albW = this.bw - this.pad * 2.0;
            this.albGap = 12.0;
            // 2x2 tab grid keeps PHOTOGRAPHS / CENTERPIECES comfortably roomy on phones.
            let tabH = this.bh < 1260.0 ? 62.0 : 72.0;
            let tabW = (this.albW - 8.0) / 2.0;
            let tabY0 = 136.0;
            this.albumTabRects[0].set(this.albX, tabY0, tabW, tabH);
            this.albumTabRects[1].set(this.albX + tabW + 8.0, tabY0, tabW, tabH);
            this.albumTabRects[2].set(this.albX, tabY0 + tabH + 8.0, tabW, tabH);
            this.albumTabRects[3].set(this.albX + tabW + 8.0, tabY0 + tabH + 8.0, tabW, tabH);
            this.albY = tabY0 + tabH * 2.0 + 8.0 + 14.0;
            let pagerH = this.bh < 1260.0 ? 60.0 : 84.0;
            let pagerY = this.bh - this.safeBot - pagerH;
            let pw = this.bh < 1260.0 ? 90.0 : 110.0;
            this.albumPrevRect.set(this.bw * 0.5 - 140.0 - pw, pagerY, pw, pagerH);
            this.albumNextRect.set(this.bw * 0.5 + 140.0, pagerY, pw, pagerH);
            this.albH = pagerY - 12.0 - this.albY;
            let big = this.albW >= 820.0;
            let cols = big ? 3 : 2;
            let rows = this.clampI(<i32>((this.albH + this.albGap) / 290.0), 2, 4);
            this.albCols[0] = cols; this.albRows[0] = rows;
            this.albCols[1] = cols; this.albRows[1] = rows;
            this.albCols[2] = cols; this.albRows[2] = rows;
            this.albCols[3] = 1;
            this.albRows[3] = this.clampI(<i32>((this.albH + this.albGap) / 170.0), 2, 6);
        } else if (this.compact) {
            this.albX = this.pad;
            this.albW = this.bw - this.pad * 2.0;
            this.albY = 142.0;
            this.albGap = 10.0;
            let tabW = (this.albW - 36.0) / 4.0;
            for (let i = 0; i < 4; i++) {
                this.albumTabRects[i].set(this.albX + <f64>i * (tabW + 12.0), 70.0, tabW, 60.0);
            }
            let pagerH = 56.0;
            let pagerY = this.bh - this.safeBot - pagerH;
            this.albumPrevRect.set(this.bw * 0.5 - 130.0 - 96.0, pagerY, 96.0, pagerH);
            this.albumNextRect.set(this.bw * 0.5 + 130.0, pagerY, 96.0, pagerH);
            this.albH = pagerY - 10.0 - this.albY;
            this.albCols[0] = 3; this.albRows[0] = 2;
            this.albCols[1] = 3; this.albRows[1] = 2;
            this.albCols[2] = 3; this.albRows[2] = 2;
            this.albCols[3] = 3; this.albRows[3] = 2;
        } else {
            this.albX = this.pad;
            this.albW = this.bw - this.pad * 2.0;
            this.albY = 168.0;
            this.albGap = 14.0;
            let totalW = Math.min(this.albW, 1120.0);
            let tabW = (totalW - 36.0) / 4.0;
            let tx0 = this.bw * 0.5 - totalW * 0.5;
            for (let i = 0; i < 4; i++) {
                this.albumTabRects[i].set(tx0 + <f64>i * (tabW + 12.0), 94.0, tabW, 56.0);
            }
            let pagerH = 56.0;
            let pagerY = this.bh - this.safeBot - pagerH;
            this.albumPrevRect.set(this.bw * 0.5 - 136.0 - 84.0, pagerY, 84.0, pagerH);
            this.albumNextRect.set(this.bw * 0.5 + 136.0, pagerY, 84.0, pagerH);
            this.albH = pagerY - 12.0 - this.albY;
            this.albCols[0] = 4; this.albRows[0] = 2;
            this.albCols[1] = 3; this.albRows[1] = 2;
            this.albCols[2] = 4; this.albRows[2] = 2;
            this.albCols[3] = 1;
            this.albRows[3] = this.clampI(<i32>((this.albH + this.albGap) / 150.0), 4, 6);
        }
    }

    // Design-space projected positions of the 5 3D emitter vessel heads.
    setEmitters(xs: StaticArray<f64>, ys: StaticArray<f64>): void {
        for (let j = 0; j < 5; j++) {
            this.emitterCX[j] = xs[j];
            this.emitterCY[j] = ys[j];
        }
        this.recomputeEmitterMetrics();
    }

    // ---- pointer helpers (actual pixels in -> design coords)

    setPointer(px: f64, py: f64): void {
        this.pdx = px / this.k;
        this.pdy = py / this.k;
    }

    emitterAt(): i32 {
        let best = -1;
        let bestD = 1.0e12;
        for (let j = 0; j < 5; j++) {
            let dx = this.pdx - this.emitterCX[j];
            let dy = this.pdy - this.emitterCY[j];
            let d2 = dx * dx + dy * dy;
            let hr = this.emitHit[j];
            if (d2 <= hr * hr && d2 < bestD) {
                bestD = d2;
                best = j;
            }
        }
        return best;
    }

    tileAt(): i32 {
        let c = this.gridCell;
        let g = this.gridGap;
        for (let row = 0; row < 5; row++) {
            for (let col = 0; col < 5; col++) {
                let x = this.gridX + <f64>col * (c + g);
                let y = this.gridY + <f64>row * (c + g);
                if (this.pdx >= x && this.pdx <= x + c && this.pdy >= y && this.pdy <= y + c) {
                    return row * 5 + col;
                }
            }
        }
        return -1;
    }

    // ---- low level drawing helpers

    private pathRoundRect(x: f64, y: f64, w: f64, h: f64, r: f64): Path {
        let p = new Path();
        let rr: f32 = <f32>Math.min(r, Math.min(w, h) * 0.5);
        let fx: f32 = <f32>x;
        let fy: f32 = <f32>y;
        let fw: f32 = <f32>w;
        let fh: f32 = <f32>h;
        p.moveTo(Vector.xy(fx + rr, fy));
        p.lineTo(Vector.xy(fx + fw - rr, fy));
        p.quadTo(Vector.xy(fx + fw, fy), Vector.xy(fx + fw, fy + rr));
        p.lineTo(Vector.xy(fx + fw, fy + fh - rr));
        p.quadTo(Vector.xy(fx + fw, fy + fh), Vector.xy(fx + fw - rr, fy + fh));
        p.lineTo(Vector.xy(fx + rr, fy + fh));
        p.quadTo(Vector.xy(fx, fy + fh), Vector.xy(fx, fy + fh - rr));
        p.lineTo(Vector.xy(fx, fy + rr));
        p.quadTo(Vector.xy(fx, fy), Vector.xy(fx + rr, fy));
        p.close();
        return p;
    }

    private circlePath(cx: f64, cy: f64, r: f64): Path {
        let p = new Path();
        let k93: f32 = <f32>(r * 0.5522847498);
        let fx: f32 = <f32>cx;
        let fy: f32 = <f32>cy;
        let fr: f32 = <f32>r;
        p.moveTo(Vector.xy(fx + fr, fy));
        p.cubicTo(Vector.xy(fx + fr, fy + k93), Vector.xy(fx + k93, fy + fr), Vector.xy(fx, fy + fr));
        p.cubicTo(Vector.xy(fx - k93, fy + fr), Vector.xy(fx - fr, fy + k93), Vector.xy(fx - fr, fy));
        p.cubicTo(Vector.xy(fx - fr, fy - k93), Vector.xy(fx - k93, fy - fr), Vector.xy(fx, fy - fr));
        p.cubicTo(Vector.xy(fx + k93, fy - fr), Vector.xy(fx + fr, fy - k93), Vector.xy(fx + fr, fy));
        p.close();
        return p;
    }

    private fillCircle(renderer: Renderer, cx: f64, cy: f64, r: f64, color: Color): void {
        if (r <= 0.0) { return; }
        this.paintFill.gradient = null;
        this.paintFill.blendMode = BlendMode.srcOver;
        this.paintFill.color = color;
        renderer.drawPath(this.circlePath(cx, cy, r), this.paintFill);
    }

    private strokeCircle(renderer: Renderer, cx: f64, cy: f64, r: f64, thickness: f64, color: Color): void {
        if (r <= 0.0) { return; }
        this.paintStroke.gradient = null;
        this.paintStroke.color = color;
        this.paintStroke.thickness = <f32>thickness;
        renderer.drawPath(this.circlePath(cx, cy, r), this.paintStroke);
    }

    private fillRound(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, r: f64, color: Color): void {
        this.paintFill.gradient = null;
        this.paintFill.blendMode = BlendMode.srcOver;
        this.paintFill.color = color;
        renderer.drawPath(this.pathRoundRect(x, y, w, h, r), this.paintFill);
    }

    private fillRoundGrad(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, r: f64, top: Color, bot: Color): void {
        let p = this.paintFill;
        p.blendMode = BlendMode.srcOver;
        p.gradient = Gradient.linear(
            Vector.xy(<f32>x, <f32>y),
            Vector.xy(<f32>x, <f32>(y + h)),
            [GradientStop(0.0, top), GradientStop(1.0, bot)],
        );
        renderer.drawPath(this.pathRoundRect(x, y, w, h, r), p);
        p.gradient = null;
    }

    private fillRectGradV(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, stops: Array<GradientStop>): void {
        let p = this.paintFill;
        p.blendMode = BlendMode.srcOver;
        p.gradient = Gradient.linear(Vector.xy(<f32>x, <f32>y), Vector.xy(<f32>x, <f32>(y + h)), stops);
        let path = new Path();
        path.moveTo(Vector.xy(<f32>x, <f32>y));
        path.lineTo(Vector.xy(<f32>(x + w), <f32>y));
        path.lineTo(Vector.xy(<f32>(x + w), <f32>(y + h)));
        path.lineTo(Vector.xy(<f32>x, <f32>(y + h)));
        path.close();
        renderer.drawPath(path, p);
        p.gradient = null;
    }

    private fillRectGradH(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, stops: Array<GradientStop>): void {
        let p = this.paintFill;
        p.blendMode = BlendMode.srcOver;
        p.gradient = Gradient.linear(Vector.xy(<f32>x, <f32>y), Vector.xy(<f32>(x + w), <f32>y), stops);
        let path = new Path();
        path.moveTo(Vector.xy(<f32>x, <f32>y));
        path.lineTo(Vector.xy(<f32>(x + w), <f32>y));
        path.lineTo(Vector.xy(<f32>(x + w), <f32>(y + h)));
        path.lineTo(Vector.xy(<f32>x, <f32>(y + h)));
        path.close();
        renderer.drawPath(path, p);
        p.gradient = null;
    }

    private strokeRound(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, r: f64, thickness: f64, color: Color): void {
        this.paintStroke.gradient = null;
        this.paintStroke.color = color;
        this.paintStroke.thickness = <f32>thickness;
        renderer.drawPath(this.pathRoundRect(x, y, w, h, r), this.paintStroke);
    }

    private glowCircle(renderer: Renderer, cx: f64, cy: f64, r: f64, cr: i32, cg: i32, cb: i32, alpha: i32): void {
        if (r <= 0.0 || alpha <= 0) { return; }
        let a = alpha > 255 ? 255 : alpha;
        let p = this.paintFill;
        p.blendMode = BlendMode.srcOver;
        p.color = Color.rgba(cr, cg, cb, 0);
        p.gradient = Gradient.radial(
            Vector.xy(<f32>cx, <f32>cy),
            <f32>r,
            [GradientStop(0.0, Color.rgba(cr, cg, cb, a)), GradientStop(0.55, Color.rgba(cr, cg, cb, a / 2)), GradientStop(1.0, Color.rgba(cr, cg, cb, 0))],
        );
        renderer.drawPath(this.circlePath(cx, cy, r), p);
        p.gradient = null;
    }

    // Soft halo that stays clear in the middle so the 3D vessel stays visible.
    private glowRing(renderer: Renderer, cx: f64, cy: f64, rInner: f64, rOuter: f64, cr: i32, cg: i32, cb: i32, alpha: i32): void {
        if (rOuter <= 0.0 || alpha <= 0 || rInner >= rOuter) { return; }
        let a = alpha > 255 ? 255 : alpha;
        let p = this.paintFill;
        p.blendMode = BlendMode.srcOver;
        p.color = Color.rgba(cr, cg, cb, 0);
        let mid = rInner / rOuter;
        let hi = mid + (1.0 - mid) * 0.32;
        let midF: f32 = <f32>mid;
        let hiF: f32 = <f32>hi;
        p.gradient = Gradient.radial(
            Vector.xy(<f32>cx, <f32>cy),
            <f32>rOuter,
            [
                GradientStop(0.0, Color.rgba(cr, cg, cb, 0)),
                GradientStop(midF, Color.rgba(cr, cg, cb, 0)),
                GradientStop(hiF, Color.rgba(cr, cg, cb, a)),
                GradientStop(1.0, Color.rgba(cr, cg, cb, 0)),
            ],
        );
        renderer.drawPath(this.circlePath(cx, cy, rOuter), p);
        p.gradient = null;
    }

    private drawArc(renderer: Renderer, cx: f64, cy: f64, r: f64, thickness: f64, color: Color, a0: f64, a1: f64, steps: i32 = 24): void {
        if (r <= 0.0) { return; }
        let p = new Path();
        let n = steps < 3 ? 3 : steps;
        for (let i = 0; i <= n; i++) {
            let a = a0 + (a1 - a0) * (<f64>i / <f64>n);
            let x = <f32>(cx + Math.cos(a) * r);
            let y = <f32>(cy + Math.sin(a) * r);
            if (i == 0) { p.moveTo(Vector.xy(x, y)); } else { p.lineTo(Vector.xy(x, y)); }
        }
        this.paintStroke.gradient = null;
        this.paintStroke.color = color;
        this.paintStroke.thickness = <f32>thickness;
        renderer.drawPath(p, this.paintStroke);
    }

    private dashedArc(renderer: Renderer, cx: f64, cy: f64, r: f64, thickness: f64, color: Color, a0: f64, a1: f64, count: i32): void {
        if (r <= 0.0 || count <= 0) { return; }
        let p = new Path();
        let total = a1 - a0;
        let seg = total / <f64>count;
        let dash = seg * 0.58;
        for (let i = 0; i < count; i++) {
            let s0 = a0 + seg * <f64>i;
            let s1 = s0 + dash;
            let steps = 6;
            for (let k = 0; k <= steps; k++) {
                let a = s0 + (s1 - s0) * (<f64>k / <f64>steps);
                let x = <f32>(cx + Math.cos(a) * r);
                let y = <f32>(cy + Math.sin(a) * r);
                if (k == 0) { p.moveTo(Vector.xy(x, y)); } else { p.lineTo(Vector.xy(x, y)); }
            }
        }
        this.paintStroke.gradient = null;
        this.paintStroke.color = color;
        this.paintStroke.thickness = <f32>thickness;
        renderer.drawPath(p, this.paintStroke);
    }

    private drawLine(renderer: Renderer, x0: f64, y0: f64, x1: f64, y1: f64, thickness: f64, color: Color): void {
        let p = new Path();
        p.moveTo(Vector.xy(<f32>x0, <f32>y0));
        p.lineTo(Vector.xy(<f32>x1, <f32>y1));
        this.paintStroke.gradient = null;
        this.paintStroke.color = color;
        this.paintStroke.thickness = <f32>thickness;
        renderer.drawPath(p, this.paintStroke);
    }

    private drawDiamond(renderer: Renderer, cx: f64, cy: f64, rx: f64, ry: f64, color: Color): void {
        let p = new Path();
        p.moveTo(Vector.xy(<f32>cx, <f32>(cy - ry)));
        p.lineTo(Vector.xy(<f32>(cx + rx), <f32>cy));
        p.lineTo(Vector.xy(<f32>cx, <f32>(cy + ry)));
        p.lineTo(Vector.xy(<f32>(cx - rx), <f32>cy));
        p.close();
        this.paintFill.gradient = null;
        this.paintFill.blendMode = BlendMode.srcOver;
        this.paintFill.color = color;
        renderer.drawPath(p, this.paintFill);
    }

    private starPath(cx: f64, cy: f64, r: f64): Path {
        let p = new Path();
        for (let i = 0; i < 10; i++) {
            let rr = (i & 1) == 0 ? r : r * 0.44;
            let a = -1.5707963 + <f64>i * 0.62831853;
            let x = <f32>(cx + Math.cos(a) * rr);
            let y = <f32>(cy + Math.sin(a) * rr);
            if (i == 0) { p.moveTo(Vector.xy(x, y)); } else { p.lineTo(Vector.xy(x, y)); }
        }
        p.close();
        return p;
    }

    private drawStar(renderer: Renderer, cx: f64, cy: f64, r: f64, color: Color, filled: bool, thickness: f64 = 2.0): void {
        let path = this.starPath(cx, cy, r);
        if (filled) {
            this.paintFill.color = color;
            this.paintFill.gradient = null;
            this.paintFill.blendMode = BlendMode.srcOver;
            renderer.drawPath(path, this.paintFill);
        } else {
            this.paintStroke.color = color;
            this.paintStroke.gradient = null;
            this.paintStroke.thickness = <f32>thickness;
            renderer.drawPath(path, this.paintStroke);
        }
    }

    private drawChevron(renderer: Renderer, cx: f64, cy: f64, s: f64, color: Color, thickness: f64): void {
        let p = new Path();
        p.moveTo(Vector.xy(<f32>(cx + s * 0.5), <f32>(cy - s)));
        p.lineTo(Vector.xy(<f32>(cx - s * 0.5), <f32>(cy)));
        p.lineTo(Vector.xy(<f32>(cx + s * 0.5), <f32>(cy + s)));
        this.paintStroke.gradient = null;
        this.paintStroke.color = color;
        this.paintStroke.thickness = <f32>thickness;
        renderer.drawPath(p, this.paintStroke);
    }

    private drawLabel(
        renderer: Renderer,
        label: Label?,
        x: f64,
        y: f64,
        color: Color,
        align: i32 = 0,
        opacity: f64 = 1.0,
        scale: f64 = 1.0,
        shadow: bool = true,
    ): void {
        if (label == null || opacity <= 0.004) { return; }
        let tx = x;
        if (align == 1) { tx = x - label.tw * 0.5; }
        if (align == 2) { tx = x - label.tw; }
        renderer.save();
        renderer.modulateOpacity(opacity);
        if (scale != 1.0) {
            let ccx = <f32>(tx + label.tw * 0.5);
            let ccy = <f32>(y + label.th * 0.5);
            renderer.transform(Mat2D.withTranslation(ccx, ccy));
            renderer.transform(Mat2D.withScale(<f32>scale, <f32>scale));
            renderer.transform(Mat2D.withTranslation(-ccx, -ccy));
        }
        if (shadow) {
            renderer.save();
            renderer.transform(Mat2D.withTranslation(<f32>(tx - label.ox + 2.0), <f32>(y - label.oy + 2.5)));
            label.text.draw(renderer, this.paintShadow);
            renderer.restore();
        }
        renderer.save();
        renderer.transform(Mat2D.withTranslation(<f32>(tx - label.ox), <f32>(y - label.oy)));
        let tp = new Paint();
        tp.color = color;
        label.text.draw(renderer, tp);
        renderer.restore();
        renderer.restore();
    }

    private drawButton(
        renderer: Renderer,
        rect: Rect,
        label: Label?,
        primary: bool,
        time: f64,
        enabled: bool = true,
        pulse: bool = true,
        hov: f64 = 0.0,
        icon: i32 = -1,
    ): void {
        let r = <f64>Math.min(rect.h * 0.34, 18.0);
        if (rect.h < 44.0) { r = rect.h * 0.42; }
        let lift = enabled ? (primary ? 2.4 : 1.5) * hov : 0.0;
        let x = rect.x;
        let y = rect.y - lift;
        let w = rect.w;
        let h = rect.h;
        let cx = x + w * 0.5;
        let cy = y + h * 0.5;
        let isPrimary = primary && enabled;
        if (isPrimary) {
            let gl = 0.5 + 0.5 * Math.sin(time * 2.4);
            this.glowCircle(renderer, cx, cy + 1.0, w * 0.60 + 10.0 * hov, C_GOLD_R, C_GOLD_G, C_GOLD_B, <i32>(50.0 + 26.0 * gl + 44.0 * hov));
            this.fillRound(renderer, x, y + 6.0, w, h, r, Color.rgba(0, 0, 0, 105));
            this.fillRoundGradStops(renderer, x, y, w, h, r, [
                GradientStop(0.0, Color.rgba(255, 233, 184, 255)),
                GradientStop(0.40, Color.rgba(240, 194, 112, 255)),
                GradientStop(0.78, Color.rgba(205, 152, 74, 255)),
                GradientStop(1.0, Color.rgba(150, 102, 48, 255)),
            ]);
            let sh = h * 0.48;
            this.fillRoundGradStops(renderer, x + 2.5, y + 2.5, w - 5.0, sh, r - 2.0, [
                GradientStop(0.0, Color.rgba(255, 248, 224, 96)),
                GradientStop(1.0, Color.rgba(255, 248, 224, 0)),
            ]);
            let bsh = h * 0.20;
            this.fillRoundGradStops(renderer, x + 2.5, y + h - bsh - 2.5, w - 5.0, bsh, r - 2.0, [
                GradientStop(0.0, Color.rgba(70, 40, 10, 0)),
                GradientStop(1.0, Color.rgba(70, 40, 10, 64)),
            ]);
            if (pulse) {
                let ph = time * 0.23 + x * 0.0041;
                let u = ph - Math.floor(ph);
                let bandW = w * 0.20;
                if (bandW > 96.0) { bandW = 96.0; }
                let bx = x + r + bandW * 0.5 + u * (w - r * 2.0 - bandW);
                this.fillRoundGradHStops(renderer, bx - bandW * 0.5, y + 3.0, bandW, h * 0.26, h * 0.13, [
                    GradientStop(0.0, Color.rgba(255, 252, 238, 0)),
                    GradientStop(0.5, Color.rgba(255, 252, 238, 66)),
                    GradientStop(1.0, Color.rgba(255, 252, 238, 0)),
                ]);
            }
            this.strokeRound(renderer, x + 0.8, y + 0.8, w - 1.6, h - 1.6, r, 1.8, Color.rgba(255, 243, 208, 214));
            this.strokeRound(renderer, x + 3.4, y + 3.4, w - 6.8, h - 6.8, r - 2.4, 1.0, Color.rgba(96, 60, 20, 82));
            if (hov > 0.01) {
                this.strokeRound(renderer, x - 3.0, y - 3.0, w + 6.0, h + 6.0, r + 3.0, 1.4, Color.rgba(255, 236, 180, clampA(150.0 * hov)));
            }
            let ink = Color.rgb(C_INK_R + 22, C_INK_G + 15, C_INK_B + 3);
            if (icon >= 0) {
                let iconS = clampD(h * 0.20, 13.0, 18.0);
                let iconX = x + clampD(h * 0.32, 22.0, 34.0);
                this.drawIcon(renderer, icon, iconX, cy, iconS, ink, 2.2);
            } else if (w > 132.0) {
                let dx = x + (h > 70.0 ? 26.0 : 18.0);
                this.drawDiamond(renderer, dx, cy, 3.2, 3.2, Color.rgba(96, 62, 22, 150));
                this.drawDiamond(renderer, x + w - (dx - x), cy, 3.2, 3.2, Color.rgba(96, 62, 22, 150));
            }
            let maxW = w - (icon >= 0 ? 72.0 : 44.0);
            if (icon >= 0) {
                let ly = label != null ? this.vCenterTop(label, cy) : cy;
                this.drawFit(renderer, label, cx + 8.0, ly, ink, 1, 1.0, maxW, false);
            } else {
                let ly = label != null ? this.vCenterTop(label, cy) : cy;
                this.drawFit(renderer, label, cx, ly, ink, 1, 1.0, maxW, false);
            }
            return;
        }
        // secondary / disabled plate
        if (hov > 0.01 && enabled) {
            this.glowCircle(renderer, cx, cy, w * 0.56, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(34.0 * hov));
        }
        this.fillRound(renderer, x, y + 4.0, w, h, r, Color.rgba(0, 0, 0, 84));
        let top = enabled ? Color.rgba(32, 24, 18, 242) : Color.rgba(24, 19, 15, 226);
        let bot = enabled ? Color.rgba(14, 11, 9, 246) : Color.rgba(11, 9, 8, 232);
        this.fillRoundGradStops(renderer, x, y, w, h, r, [
            GradientStop(0.0, top),
            GradientStop(1.0, bot),
        ]);
        this.fillRoundGradStops(renderer, x + 1.5, y + 1.5, w - 3.0, h * 0.44, r - 1.5, [
            GradientStop(0.0, Color.rgba(255, 236, 198, 20)),
            GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
        ]);
        if (enabled && hov > 0.01) {
            this.fillRoundGradStops(renderer, x + 1.5, y + 1.5, w - 3.0, h - 3.0, r - 1.5, [
                GradientStop(0.0, Color.rgba(255, 234, 188, clampA(30.0 * hov))),
                GradientStop(1.0, Color.rgba(255, 234, 188, clampA(8.0 * hov))),
            ]);
        }
        let edgeA = enabled ? clampA(118.0 + 96.0 * hov) : 58;
        this.strokeRound(renderer, x + 0.7, y + 0.7, w - 1.4, h - 1.4, r, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, edgeA));
        this.strokeRound(renderer, x + 3.6, y + 3.6, w - 7.2, h - 7.2, r - 2.4, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, enabled ? clampA(22.0 + 16.0 * hov) : 14));
        if (primary && pulse) {
            let gl = 0.5 + 0.5 * Math.sin(time * 3.0);
            this.strokeRound(renderer, x - 4.0, y - 4.0, w + 8.0, h + 8.0, r + 4.0, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(56.0 + 80.0 * gl)));
        }
        let boneCol = enabled ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgba(202, 192, 174, 134);
        if (icon >= 0) {
            let padI = clampD(h * 0.40, 20.0, 36.0);
            let isz = clampD(h * 0.26, 13.0, 19.0);
            let icol = enabled ? (hov > 0.05 ? Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B) : Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B)) : Color.rgba(190, 174, 146, 110);
            this.drawIcon(renderer, icon, x + padI, cy, isz, icol, 1.9);
            let lx = x + padI + isz + clampD(h * 0.20, 10.0, 16.0);
            let ly = label != null ? this.vCenterTop(label, cy) : cy;
            this.drawFit(renderer, label, lx, ly, boneCol, 0, 1.0, x + w - lx - 18.0);
        } else {
            let ly = label != null ? this.vCenterTop(label, cy) : cy;
            this.drawFit(renderer, label, cx, ly, boneCol, 1, 1.0, w - 40.0);
        }
    }

    private drawPanel(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, time: f64): void {
        this.drawGlassPanel(renderer, x, y, w, h, 22.0, time, 72, 48, 26, 58, 18.0);
    }

    private dimScreen(renderer: Renderer, alpha: i32): void {
        this.fillRound(renderer, -10.0, -10.0, this.bw + 20.0, this.bh + 20.0, 0.0, Color.rgba(4, 3, 3, alpha));
    }

    // ---- v4 premium drawing toolkit

    private mix(a: i32, b: i32, t: f64): i32 {
        let v = <f64>a + (<f64>b - <f64>a) * t;
        let iv = <i32>(v + 0.5);
        if (iv < 0) { return 0; }
        if (iv > 255) { return 255; }
        return iv;
    }

    private beginFrame(time: f64): void {
        let d = time - this.fTime;
        if (d < 0.0 || d > 0.25) { d = 0.16; }
        this.fTime = time;
        this.fdt = d;
    }

    private hoverFor(id: i32, rect: Rect, active: bool = true): f64 {
        if (id < 11 || id >= 128) {
            // ids 0..10 are also valid channel slots
            if (id < 0 || id >= 128) { return 0.0; }
        }
        let target = active && rect.has(this.pdx, this.pdy) ? 1.0 : 0.0;
        let k = this.fdt * 16.0;
        if (k > 1.0) { k = 1.0; }
        let v = this.hov[id] + (target - this.hov[id]) * k;
        if (v < 0.001) { v = 0.0; }
        this.hov[id] = v;
        return v;
    }

    private hoverForCircle(id: i32, cx: f64, cy: f64, r: f64, active: bool = true): f64 {
        if (id < 0 || id >= 128) { return 0.0; }
        let dx = this.pdx - cx;
        let dy = this.pdy - cy;
        let target = active && dx * dx + dy * dy <= r * r ? 1.0 : 0.0;
        let k = this.fdt * 16.0;
        if (k > 1.0) { k = 1.0; }
        let v = this.hov[id] + (target - this.hov[id]) * k;
        if (v < 0.001) { v = 0.0; }
        this.hov[id] = v;
        return v;
    }

    private fitScale(lbl: Label, maxW: f64): f64 {
        if (maxW <= 8.0 || lbl.tw <= maxW) { return 1.0; }
        let s = maxW / lbl.tw;
        if (s < 0.45) { s = 0.45; }
        return s;
    }

    private drawFit(
        renderer: Renderer,
        label: Label?,
        x: f64,
        y: f64,
        color: Color,
        align: i32,
        opacity: f64,
        maxW: f64,
        shadow: bool = true,
    ): void {
        if (label == null || opacity <= 0.004) { return; }
        let s = this.fitScale(label, maxW);
        this.drawLabel(renderer, label, x, y, color, align, opacity, s, shadow);
    }

    private fillRoundGradStops(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, r: f64, stops: Array<GradientStop>): void {
        if (w <= 0.0 || h <= 0.0) { return; }
        let p = this.paintFill;
        p.blendMode = BlendMode.srcOver;
        p.gradient = Gradient.linear(Vector.xy(<f32>x, <f32>y), Vector.xy(<f32>x, <f32>(y + h)), stops);
        renderer.drawPath(this.pathRoundRect(x, y, w, h, r), p);
        p.gradient = null;
    }

    private fillRoundGradHStops(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, r: f64, stops: Array<GradientStop>): void {
        if (w <= 0.0 || h <= 0.0) { return; }
        let p = this.paintFill;
        p.blendMode = BlendMode.srcOver;
        p.gradient = Gradient.linear(Vector.xy(<f32>x, <f32>y), Vector.xy(<f32>(x + w), <f32>y), stops);
        renderer.drawPath(this.pathRoundRect(x, y, w, h, r), p);
        p.gradient = null;
    }

    private drawCornerMarks(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, s: f64, col: Color, pad: f64 = 10.0): void {
        if (s <= 2.0 || w < s * 2.0 + pad * 2.1 || h < s * 2.0 + pad * 2.1) { return; }
        let p = new Path();
        for (let k = 0; k < 4; k++) {
            let left = (k % 2) == 0;
            let top = k < 2;
            let cx = left ? x + pad : x + w - pad;
            let cy = top ? y + pad : y + h - pad;
            let dx = left ? 1.0 : -1.0;
            let dy = top ? 1.0 : -1.0;
            // outer bracket
            p.moveTo(Vector.xy(<f32>cx, <f32>(cy + dy * s)));
            p.lineTo(Vector.xy(<f32>cx, <f32>cy));
            p.lineTo(Vector.xy(<f32>(cx + dx * s), <f32>cy));
            // inner filigree curve hugging the corner
            let o = s * 0.30;
            p.moveTo(Vector.xy(<f32>(cx + dx * (o + s * 0.48)), <f32>(cy + dy * o)));
            p.lineTo(Vector.xy(<f32>(cx + dx * (o + s * 0.22)), <f32>(cy + dy * o)));
            p.quadTo(
                Vector.xy(<f32>(cx + dx * o), <f32>(cy + dy * o)),
                Vector.xy(<f32>(cx + dx * o), <f32>(cy + dy * (o + s * 0.22))),
            );
            p.lineTo(Vector.xy(<f32>(cx + dx * o), <f32>(cy + dy * (o + s * 0.48))));
        }
        this.paintStroke.gradient = null;
        this.paintStroke.color = col;
        this.paintStroke.thickness = 1.25;
        renderer.drawPath(p, this.paintStroke);
        // 4 tiny corner diamonds, batched into one fill path
        let d = s * 0.115;
        let dp = new Path();
        for (let k = 0; k < 4; k++) {
            let left = (k % 2) == 0;
            let top = k < 2;
            let cx = left ? x + pad : x + w - pad;
            let cy = top ? y + pad : y + h - pad;
            let dx = left ? 1.0 : -1.0;
            let dy = top ? 1.0 : -1.0;
            let qx = cx + dx * s * 0.52;
            let qy = cy + dy * s * 0.52;
            dp.moveTo(Vector.xy(<f32>qx, <f32>(qy - d)));
            dp.lineTo(Vector.xy(<f32>(qx + d), <f32>qy));
            dp.lineTo(Vector.xy(<f32>qx, <f32>(qy + d)));
            dp.lineTo(Vector.xy(<f32>(qx - d), <f32>qy));
            dp.close();
        }
        this.paintFill.gradient = null;
        this.paintFill.blendMode = BlendMode.srcOver;
        this.paintFill.color = col;
        renderer.drawPath(dp, this.paintFill);
    }

    private drawOrnamentRule(renderer: Renderer, cx: f64, y: f64, halfW: f64, alpha: i32, thick: f64 = 1.4, dia: f64 = 3.6): void {
        if (halfW < 14.0) { return; }
        let a = clampA(<f64>alpha);
        let cO = Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(<f64>a * 0.5));
        let cI = Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(<f64>a * 0.95));
        this.drawLine(renderer, cx - halfW, y, cx - halfW * 0.44, y, thick, cO);
        this.drawLine(renderer, cx - halfW * 0.72, y, cx - 15.0, y, thick, cI);
        this.drawLine(renderer, cx + halfW * 0.44, y, cx + halfW, y, thick, cO);
        this.drawLine(renderer, cx + 15.0, y, cx + halfW * 0.72, y, thick, cI);
        this.drawDiamond(renderer, cx, y, dia * 1.62, dia * 1.62, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, a));
        this.drawDiamond(renderer, cx, y, dia * 0.85, dia * 0.85, Color.rgba(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B, clampA(<f64>a * 1.15)));
        this.drawDiamond(renderer, cx - halfW - 6.0, y, dia * 0.62, dia * 0.62, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(<f64>a * 0.7)));
        this.drawDiamond(renderer, cx + halfW + 6.0, y, dia * 0.62, dia * 0.62, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(<f64>a * 0.7)));
    }

    private drawRuleGlint(renderer: Renderer, cx: f64, y: f64, halfW: f64, time: f64, strength: i32 = 190): void {
        let ph = time * 0.32 + 0.17;
        let u = ph - Math.floor(ph);
        let gx = cx - halfW + u * halfW * 2.0;
        let pulse = Math.sin(u * 3.1415927);
        if (pulse <= 0.02) { return; }
        this.glowCircle(renderer, gx, y, 26.0, 255, 220, 158, clampA(<f64>strength * pulse * 0.8));
        this.drawDiamond(renderer, gx, y, 3.4, 3.4, Color.rgba(255, 244, 214, clampA(<f64>strength * pulse)));
    }

    private drawGlassPanel(
        renderer: Renderer,
        x: f64,
        y: f64,
        w: f64,
        h: f64,
        r: f64,
        time: f64,
        glowR: i32,
        glowG: i32,
        glowB: i32,
        glowAmt: i32,
        ornament: f64,
    ): void {
        let cx = x + w * 0.5;
        let cy = y + h * 0.5;
        this.glowCircle(renderer, cx, cy + 10.0, w * 0.58, 0, 0, 0, 120);
        if (glowAmt > 0) {
            let pl = 0.5 + 0.5 * Math.sin(time * 1.7);
            this.glowCircle(renderer, cx, cy, w * 0.60, glowR, glowG, glowB, clampA(<f64>glowAmt * (0.78 + 0.22 * pl)));
        }
        this.fillRoundGradStops(renderer, x, y, w, h, r, [
            GradientStop(0.0, Color.rgba(36, 27, 20, 250)),
            GradientStop(0.42, Color.rgba(21, 16, 12, 251)),
            GradientStop(1.0, Color.rgba(9, 7, 6, 253)),
        ]);
        let sh = h * 0.34;
        if (sh > 96.0) { sh = 96.0; }
        this.fillRoundGradStops(renderer, x + 2.0, y + 2.0, w - 4.0, sh, r - 2.0, [
            GradientStop(0.0, Color.rgba(255, 236, 198, 26)),
            GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
        ]);
        let bh = h * 0.16;
        if (bh > 76.0) { bh = 76.0; }
        this.fillRoundGradStops(renderer, x + 2.0, y + h - bh - 2.0, w - 4.0, bh, r - 2.0, [
            GradientStop(0.0, Color.rgba(0, 0, 0, 0)),
            GradientStop(1.0, Color.rgba(0, 0, 0, 76)),
        ]);
        this.strokeRound(renderer, x + 0.8, y + 0.8, w - 1.6, h - 1.6, r, 1.7, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 176));
        this.strokeRound(renderer, x + 2.6, y + 2.6, w - 5.2, h - 5.2, r - 1.6, 1.0, Color.rgba(0, 0, 0, 96));
        this.strokeRound(renderer, x + 7.0, y + 7.0, w - 14.0, h - 14.0, r - 6.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 26));
        if (ornament > 0.0) {
            this.drawCornerMarks(renderer, x, y, w, h, ornament, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 150), 11.0);
        }
    }

    private iconForLabel(txt: string): i32 {
        if (txt == "RESUME") { return 0; }
        if (txt == "RESTART LEVEL" || txt == "REPLAY" || txt == "TRY AGAIN") { return 1; }
        if (txt == "HOW TO PLAY") { return 2; }
        if (txt == "CHAPTERS" || txt == "LEVEL SELECT") { return 3; }
        if (txt == "SOUND ON") { return 4; }
        if (txt == "SOUND OFF") { return 5; }
        if (txt == "NEXT LEVEL") { return 6; }
        if (txt == "TITLE") { return 7; }
        return -1;
    }

    private drawIcon(renderer: Renderer, kind: i32, cx: f64, cy: f64, s: f64, col: Color, th: f64 = 1.9): void {
        if (kind < 0 || s <= 0.5) { return; }
        if (kind == 0) {
            this.fillTri(renderer, cx - s * 0.38, cy - s * 0.52, cx + s * 0.56, cy, cx - s * 0.38, cy + s * 0.52, col);
        } else if (kind == 1) {
            let rr = s * 0.58;
            this.drawArc(renderer, cx, cy, rr, th, col, 0.75, 5.55, 18);
            let a = 5.55;
            let ex = cx + Math.cos(a) * rr;
            let ey = cy + Math.sin(a) * rr;
            let tx = -Math.sin(a);
            let ty = Math.cos(a);
            let bx = ex - tx * s * 0.34;
            let by = ey - ty * s * 0.34;
            let px = -ty * s * 0.24;
            let py = tx * s * 0.24;
            this.drawLine(renderer, bx + px, by + py, ex, ey, th, col);
            this.drawLine(renderer, bx - px, by - py, ex, ey, th, col);
        } else if (kind == 2) {
            let pw = s * 0.56;
            let ph = s * 0.78;
            this.strokeRound(renderer, cx - pw - s * 0.02, cy - ph * 0.5, pw, ph, s * 0.12, th, col);
            this.strokeRound(renderer, cx + s * 0.02, cy - ph * 0.5, pw, ph, s * 0.12, th, col);
            this.drawLine(renderer, cx, cy - ph * 0.42, cx, cy + ph * 0.42, th * 0.8, col);
        } else if (kind == 3) {
            let q = s * 0.34;
            let o = s * 0.22;
            this.strokeRound(renderer, cx - o - q, cy - o - q, q, q, s * 0.07, th, col);
            this.strokeRound(renderer, cx + o, cy - o - q, q, q, s * 0.07, th, col);
            this.strokeRound(renderer, cx - o - q, cy + o, q, q, s * 0.07, th, col);
            this.strokeRound(renderer, cx + o, cy + o, q, q, s * 0.07, th, col);
        } else if (kind == 4 || kind == 5) {
            this.fillRound(renderer, cx - s * 0.64, cy - s * 0.18, s * 0.3, s * 0.36, s * 0.04, col);
            this.fillPoly4(renderer, cx - s * 0.38, cy - s * 0.40, cx + s * 0.0, cy - s * 0.62, cx + s * 0.0, cy + s * 0.62, cx - s * 0.38, cy + s * 0.40, col);
            if (kind == 4) {
                this.drawArc(renderer, cx + s * 0.06, cy, s * 0.26, th, col, -0.72, 0.72, 8);
                this.drawArc(renderer, cx + s * 0.06, cy, s * 0.48, th, col, -0.72, 0.72, 10);
            } else {
                this.drawLine(renderer, cx + s * 0.12, cy - s * 0.4, cx + s * 0.58, cy + s * 0.4, th * 1.15, col);
            }
        } else if (kind == 6) {
            this.drawLine(renderer, cx - s * 0.56, cy, cx + s * 0.52, cy, th * 1.1, col);
            this.drawLine(renderer, cx + s * 0.12, cy - s * 0.40, cx + s * 0.56, cy, th * 1.1, col);
            this.drawLine(renderer, cx + s * 0.12, cy + s * 0.40, cx + s * 0.56, cy, th * 1.1, col);
        } else if (kind == 7) {
            this.drawLine(renderer, cx - s * 0.58, cy - s * 0.04, cx, cy - s * 0.52, th, col);
            this.drawLine(renderer, cx, cy - s * 0.52, cx + s * 0.58, cy - s * 0.04, th, col);
            this.drawLine(renderer, cx - s * 0.42, cy - s * 0.12, cx - s * 0.42, cy + s * 0.48, th, col);
            this.drawLine(renderer, cx - s * 0.42, cy + s * 0.48, cx + s * 0.42, cy + s * 0.48, th, col);
            this.drawLine(renderer, cx + s * 0.42, cy + s * 0.48, cx + s * 0.42, cy - s * 0.12, th, col);
        } else if (kind == 8) {
            this.strokeRound(renderer, cx - s * 0.62, cy - s * 0.50, s * 1.24, s * 1.0, s * 0.15, th, col);
            this.fillCircle(renderer, cx - s * 0.14, cy - s * 0.12, s * 0.14, col);
            this.fillTri(renderer, cx - s * 0.46, cy + s * 0.34, cx - s * 0.04, cy - s * 0.06, cx + s * 0.34, cy + s * 0.34, col);
        } else if (kind == 9) {
            this.drawArc(renderer, cx + s * 0.06, cy, s * 0.48, s * 0.26, col, 0.82, 5.46, 20);
        } else if (kind == 10) {
            this.fillEllipse(renderer, cx, cy + s * 0.10, s * 0.26, s * 0.40, col);
            this.fillTri(renderer, cx, cy - s * 0.62, cx + s * 0.22, cy - s * 0.04, cx - s * 0.22, cy - s * 0.04, col);
        } else if (kind == 11) {
            this.strokeCircle(renderer, cx - s * 0.29, cy, s * 0.30, th, col);
            this.strokeCircle(renderer, cx + s * 0.29, cy, s * 0.30, th, col);
        } else if (kind == 12) {
            this.fillRound(renderer, cx - s * 0.42, cy - s * 0.08, s * 0.84, s * 0.58, s * 0.12, col);
            this.drawArc(renderer, cx, cy - s * 0.08, s * 0.27, th, col, 3.14159, 6.28318, 12);
        } else if (kind == 13) {
            this.drawStar(renderer, cx, cy, s * 0.56, col, true);
        } else if (kind == 14) {
            this.drawChevron(renderer, cx, cy, s * 0.42, col, th);
        } else if (kind == 15) {
            this.drawLine(renderer, cx - s * 0.42, cy + s * 0.02, cx - s * 0.10, cy + s * 0.34, th * 1.1, col);
            this.drawLine(renderer, cx - s * 0.10, cy + s * 0.34, cx + s * 0.46, cy - s * 0.30, th * 1.1, col);
        }
    }

    // ---- v3 shared drawing helpers

    private ellipsePath(cx: f64, cy: f64, rx: f64, ry: f64): Path {
        let p = new Path();
        let kx: f32 = <f32>(rx * 0.5522847498);
        let ky: f32 = <f32>(ry * 0.5522847498);
        let fx: f32 = <f32>cx;
        let fy: f32 = <f32>cy;
        let frx: f32 = <f32>rx;
        let fry: f32 = <f32>ry;
        p.moveTo(Vector.xy(fx + frx, fy));
        p.cubicTo(Vector.xy(fx + frx, fy + ky), Vector.xy(fx + kx, fy + fry), Vector.xy(fx, fy + fry));
        p.cubicTo(Vector.xy(fx - kx, fy + fry), Vector.xy(fx - frx, fy + ky), Vector.xy(fx - frx, fy));
        p.cubicTo(Vector.xy(fx - frx, fy - ky), Vector.xy(fx - kx, fy - fry), Vector.xy(fx, fy - fry));
        p.cubicTo(Vector.xy(fx + kx, fy - fry), Vector.xy(fx + frx, fy - ky), Vector.xy(fx + frx, fy));
        p.close();
        return p;
    }

    private fillEllipse(renderer: Renderer, cx: f64, cy: f64, rx: f64, ry: f64, color: Color): void {
        if (rx <= 0.0 || ry <= 0.0) { return; }
        this.paintFill.gradient = null;
        this.paintFill.blendMode = BlendMode.srcOver;
        this.paintFill.color = color;
        renderer.drawPath(this.ellipsePath(cx, cy, rx, ry), this.paintFill);
    }

    private strokeEllipse(renderer: Renderer, cx: f64, cy: f64, rx: f64, ry: f64, thickness: f64, color: Color): void {
        this.paintStroke.gradient = null;
        this.paintStroke.color = color;
        this.paintStroke.thickness = <f32>thickness;
        renderer.drawPath(this.ellipsePath(cx, cy, rx, ry), this.paintStroke);
    }

    private fillTri(renderer: Renderer, x0: f64, y0: f64, x1: f64, y1: f64, x2: f64, y2: f64, color: Color): void {
        let p = new Path();
        p.moveTo(Vector.xy(<f32>x0, <f32>y0));
        p.lineTo(Vector.xy(<f32>x1, <f32>y1));
        p.lineTo(Vector.xy(<f32>x2, <f32>y2));
        p.close();
        this.paintFill.gradient = null;
        this.paintFill.blendMode = BlendMode.srcOver;
        this.paintFill.color = color;
        renderer.drawPath(p, this.paintFill);
    }

    private fillPoly4(renderer: Renderer, x0: f64, y0: f64, x1: f64, y1: f64, x2: f64, y2: f64, x3: f64, y3: f64, color: Color): void {
        let p = new Path();
        p.moveTo(Vector.xy(<f32>x0, <f32>y0));
        p.lineTo(Vector.xy(<f32>x1, <f32>y1));
        p.lineTo(Vector.xy(<f32>x2, <f32>y2));
        p.lineTo(Vector.xy(<f32>x3, <f32>y3));
        p.close();
        this.paintFill.gradient = null;
        this.paintFill.blendMode = BlendMode.srcOver;
        this.paintFill.color = color;
        renderer.drawPath(p, this.paintFill);
    }

    private wrapInto(lbl: Label, text: string, maxW: f64, maxLines: i32, out: StaticArray<string>): i32 {
        let n = text.length;
        let i = 0;
        let line = "";
        let idx = 0;
        let truncated = false;
        let lim = maxLines;
        if (lim > 5) { lim = 5; }
        if (lim < 1) { return 0; }
        while (i < n) {
            while (i < n && text.charAt(i) == " ") { i++; }
            if (i >= n) { break; }
            let ws = i;
            while (i < n && text.charAt(i) != " ") { i++; }
            let word = text.substring(ws, i);
            let cand = line == "" ? word : line + " " + word;
            lbl.set(cand);
            if (lbl.tw > maxW && line != "") {
                if (idx >= lim - 1) {
                    truncated = true;
                    break;
                }
                out[idx] = line;
                idx++;
                line = word;
            } else {
                line = cand;
            }
        }
        if (line != "" && idx < lim) {
            out[idx] = line;
            idx++;
        }
        if (truncated && idx > 0) {
            let last = out[idx - 1] + "...";
            lbl.set(last);
            while (lbl.tw > maxW && last.length > 4) {
                last = last.substring(0, last.length - 4) + "...";
                lbl.set(last);
            }
            out[idx - 1] = last;
        }
        return idx;
    }

    private drawWrappedLines(renderer: Renderer, lbl: Label, out: StaticArray<string>, count: i32, x: f64, y: f64, lineH: f64, col: Color, align: i32, shadow: bool = true): void {
        for (let i = 0; i < count; i++) {
            lbl.set(out[i]);
            this.drawLabel(renderer, lbl, x, y + <f64>i * lineH, col, align, 1.0, 1.0, shadow);
        }
    }

    private textH(lbl: Label): f64 {
        lbl.set("Ag");
        let h = lbl.th;
        if (h < 1.0) { h = 1.0; }
        return h;
    }

    private drawCheck(renderer: Renderer, cx: f64, cy: f64, r: f64, col: Color): void {
        this.fillCircle(renderer, cx, cy, r, col);
        let dk = Color.rgba(26, 20, 10, 240);
        this.drawLine(renderer, cx - r * 0.44, cy + r * 0.02, cx - r * 0.10, cy + r * 0.36, r * 0.26, dk);
        this.drawLine(renderer, cx - r * 0.10, cy + r * 0.36, cx + r * 0.48, cy - r * 0.32, r * 0.26, dk);
    }

    private drawLock(renderer: Renderer, cx: f64, cy: f64, s: f64, col: Color): void {
        let bw = s * 0.92;
        let bh = s * 0.62;
        this.fillRound(renderer, cx - bw * 0.5, cy - s * 0.10, bw, bh, s * 0.15, col);
        this.drawArc(renderer, cx, cy - s * 0.12, s * 0.28, s * 0.15, col, 3.14159, 6.28318, 16);
        this.fillCircle(renderer, cx, cy + s * 0.18, s * 0.10, Color.rgba(26, 20, 10, 235));
        this.fillRound(renderer, cx - s * 0.045, cy + s * 0.20, s * 0.09, s * 0.16, s * 0.02, Color.rgba(26, 20, 10, 235));
    }

    private drawLockSeal(renderer: Renderer, cx: f64, cy: f64, r: f64, time: f64): void {
        if (r <= 1.0) { return; }
        let pl = 0.5 + 0.5 * Math.sin(time * 2.2 + cx * 0.01);
        this.glowCircle(renderer, cx, cy, r * 1.9, 186, 66, 54, <i32>(38.0 + 22.0 * pl));
        this.fillCircle(renderer, cx, cy, r * 1.07, Color.rgba(8, 6, 5, 150));
        this.fillCircle(renderer, cx, cy, r, Color.rgb(74, 34, 30));
        this.dashedArc(renderer, cx, cy, r * 1.03, r * 0.13, Color.rgba(198, 126, 84, 150), 0.0, 6.2831853, 18);
        this.strokeCircle(renderer, cx, cy, r * 0.86, r * 0.055, Color.rgba(216, 156, 100, 200));
        this.fillCircle(renderer, cx, cy, r * 0.72, Color.rgb(52, 24, 22));
        this.drawLock(renderer, cx, cy + r * 0.03, r * 0.66, Color.rgb(236, 198, 144));
    }

    private drawHonorSeal(renderer: Renderer, cx: f64, cy: f64, r: f64, unlocked: bool, time: f64, idx: i32): void {
        if (r <= 1.0) { return; }
        if (!unlocked) {
            this.fillCircle(renderer, cx, cy, r * 1.05, Color.rgba(10, 8, 7, 140));
            this.fillCircle(renderer, cx, cy, r, Color.rgba(28, 23, 20, 240));
            this.dashedArc(renderer, cx, cy, r * 1.0, r * 0.10, Color.rgba(170, 158, 140, 80), 0.0, 6.2831853, 16);
            this.strokeCircle(renderer, cx, cy, r * 0.82, r * 0.05, Color.rgba(170, 158, 140, 70));
            this.drawStar(renderer, cx, cy, r * 0.44, Color.rgba(180, 168, 150, 90), false, r * 0.075);
            return;
        }
        let pl = 0.5 + 0.5 * Math.sin(time * 2.6 + <f64>idx * 0.7);
        this.glowCircle(renderer, cx, cy, r * 1.9, 255, 206, 126, <i32>(48.0 + 30.0 * pl));
        this.fillCircle(renderer, cx, cy, r * 1.06, Color.rgba(8, 6, 5, 140));
        this.fillCircle(renderer, cx, cy, r, Color.rgb(52, 36, 20));
        // notched rim rays
        for (let i = 0; i < 12; i++) {
            let a = <f64>i * 0.5235988;
            let ca = Math.cos(a);
            let sa = Math.sin(a);
            this.drawLine(renderer, cx + ca * r * 1.01, cy + sa * r * 1.01, cx + ca * r * 1.12, cy + sa * r * 1.12, r * 0.06, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 200));
        }
        this.strokeCircle(renderer, cx, cy, r * 0.92, r * 0.075, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
        this.strokeCircle(renderer, cx, cy, r * 0.78, r * 0.035, Color.rgba(255, 234, 190, 150));
        this.drawStar(renderer, cx, cy, r * 0.44, Color.rgb(250, 214, 134), true);
        // small diamonds flanking star
        this.drawDiamond(renderer, cx - r * 0.50, cy, r * 0.08, r * 0.08, Color.rgba(255, 226, 170, 210));
        this.drawDiamond(renderer, cx + r * 0.50, cy, r * 0.08, r * 0.08, Color.rgba(255, 226, 170, 210));
    }

    private drawStarChip(renderer: Renderer, cx: f64, cy: f64, cur: i32, maxS: i32, time: f64): void {
        let p = this.portrait;
        let c = this.compact;
        let lbl = this.lblLvlStars;
        if (lbl == null) { return; }
        lbl.set(cur.toString() + " / " + maxS.toString());
        let th = lbl.th;
        if (th < 1.0) { th = 1.0; }
        let ph = p ? 42.0 : (c ? 46.0 : 36.0);
        let padX = p ? 22.0 : (c ? 24.0 : 17.0);
        let sr = p ? 11.0 : (c ? 11.5 : 8.8);
        let gap = p ? 9.0 : (c ? 9.0 : 7.0);
        let w = padX * 2.0 + sr * 2.2 + gap + lbl.tw;
        let x = cx - w * 0.5;
        let y = cy - ph * 0.5;
        let r = ph * 0.5;
        let pl = 0.5 + 0.5 * Math.sin(time * 2.1);
        this.glowCircle(renderer, cx, cy, w * 0.62, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(20.0 + 12.0 * pl));
        this.fillRound(renderer, x, y + 2.0, w, ph, r, Color.rgba(0, 0, 0, 70));
        this.fillRoundGradStops(renderer, x, y, w, ph, r, [
            GradientStop(0.0, Color.rgba(28, 21, 16, 232)),
            GradientStop(1.0, Color.rgba(12, 9, 8, 238)),
        ]);
        this.fillRoundGradStops(renderer, x + 2.0, y + 2.0, w - 4.0, ph * 0.44, r - 2.0, [
            GradientStop(0.0, Color.rgba(255, 236, 198, 20)),
            GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
        ]);
        this.strokeRound(renderer, x + 0.7, y + 0.7, w - 1.4, ph - 1.4, r, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 160));
        this.strokeRound(renderer, x + 4.0, y + 4.0, w - 8.0, ph - 8.0, r - 4.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 22));
        let sx = x + padX + sr;
        this.glowCircle(renderer, sx, cy, sr * 2.1, 255, 214, 140, clampA(46.0 + 20.0 * pl));
        this.drawStar(renderer, sx, cy, sr, Color.rgb(252, 212, 132), true);
        this.drawDiamond(renderer, sx, cy, sr * 0.26, sr * 0.26, Color.rgba(255, 250, 236, 190));
        this.drawLabel(renderer, lbl, sx + sr + gap + 2.0, cy - th * 0.5, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, 1.0, false);
    }

    private drawBackButton(renderer: Renderer, rect: Rect, hov: f64 = 0.0): void {
        let p = this.portrait;
        let c = this.compact;
        let y = rect.y - 1.3 * hov;
        let r = rect.h * 0.42;
        let cx = rect.cx();
        if (hov > 0.01) {
            this.glowCircle(renderer, cx, y + rect.h * 0.5, rect.w * 0.60, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(34.0 * hov));
        }
        this.fillRound(renderer, rect.x, y + 3.0, rect.w, rect.h, r, Color.rgba(0, 0, 0, 80));
        this.fillRoundGradStops(renderer, rect.x, y, rect.w, rect.h, r, [
            GradientStop(0.0, Color.rgba(30, 23, 17, 238)),
            GradientStop(1.0, Color.rgba(13, 10, 8, 244)),
        ]);
        this.fillRoundGradStops(renderer, rect.x + 1.5, y + 1.5, rect.w - 3.0, rect.h * 0.44, r - 1.5, [
            GradientStop(0.0, Color.rgba(255, 236, 198, 18)),
            GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
        ]);
        this.strokeRound(renderer, rect.x + 0.7, y + 0.7, rect.w - 1.4, rect.h - 1.4, r, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(132.0 + 84.0 * hov)));
        this.strokeRound(renderer, rect.x + 3.4, y + 3.4, rect.w - 6.8, rect.h - 6.8, r - 2.2, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, clampA(20.0 + 14.0 * hov)));
        let chs = p ? 8.4 : (c ? 8.4 : 6.0);
        let chx = rect.x + (p ? 38.0 : (c ? 34.0 : 28.0));
        let ccy = y + rect.h * 0.5;
        let icol = hov > 0.05 ? Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B) : Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B);
        this.drawChevron(renderer, chx, ccy, chs, icol, 2.3);
        this.drawChevron(renderer, chx + chs * 0.72, ccy, chs * 0.72, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(110.0 + 60.0 * hov)), 1.5);
        let bk = this.lblBack;
        if (bk != null) { bk.set("BACK"); }
        let bx = rect.x + (p ? 62.0 : (c ? 62.0 : 46.0));
        this.drawFit(renderer, bk, bx, ccy - (bk != null ? bk.th * 0.5 : 0.0), Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, rect.x + rect.w - bx - 14.0, false);
    }

    // ---- v4 procedural spirit-plate art helpers

    private drawArtSpecks(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, seed: i32, sized: f64, col: Color): void {
        if (w < 8.0 || h < 8.0) { return; }
        let p = new Path();
        let st = (<f64>seed * 0.137 + 0.317) - Math.floor(<f64>seed * 0.137 + 0.317);
        for (let i = 0; i < 9; i++) {
            st = st * 1.6180339887 + 0.7548776662; st = st - Math.floor(st);
            let gx = x + 4.0 + st * (w - 8.0);
            st = st * 1.6180339887 + 0.7548776662; st = st - Math.floor(st);
            let gy = y + 4.0 + st * (h - 8.0);
            let rr = sized * (0.55 + <f64>(i % 3) * 0.38);
            p.moveTo(Vector.xy(<f32>(gx - rr), <f32>gy));
            p.lineTo(Vector.xy(<f32>gx, <f32>(gy - rr)));
            p.lineTo(Vector.xy(<f32>(gx + rr), <f32>gy));
            p.lineTo(Vector.xy(<f32>gx, <f32>(gy + rr)));
            p.close();
        }
        this.paintFill.gradient = null;
        this.paintFill.blendMode = BlendMode.srcOver;
        this.paintFill.color = col;
        renderer.drawPath(p, this.paintFill);
    }

    private drawArtBackdrop(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, ch: i32, cx: f64, cy: f64, s: f64, aR: i32, aG: i32, aB: i32): void {
        let m = ch % 6;
        let sil = Color.rgba(7, 5, 4, 102);
        let acc = Color.rgba(aR, aG, aB, 84);
        let accHi = Color.rgba(aR, aG, aB, 142);
        if (m == 0) {
            // high drapes + valance
            this.fillPoly4(renderer, x, y, x + w * 0.24, y, x + w * 0.15, y + h, x, y + h, sil);
            this.fillPoly4(renderer, x + w, y, x + w * 0.76, y, x + w * 0.85, y + h, x + w, y + h, sil);
            this.drawLine(renderer, x + w * 0.075, y, x + w * 0.045, y + h, 2.0, acc);
            this.drawLine(renderer, x + w * 0.925, y, x + w * 0.955, y + h, 2.0, acc);
            this.drawArc(renderer, cx, y + h * 0.04, w * 0.42, 2.2, acc, 0.24, 2.90, 18);
            this.drawDiamond(renderer, x + w * 0.10, y + h * 0.48, s * 0.018, s * 0.03, accHi);
            this.drawDiamond(renderer, x + w * 0.90, y + h * 0.48, s * 0.018, s * 0.03, accHi);
        } else if (m == 1) {
            // glasshouse arches + mullions
            let rr = s * 0.36;
            this.drawArc(renderer, cx, cy - s * 0.10, rr, 2.0, acc, 3.14159, 6.28318, 18);
            this.drawLine(renderer, cx - rr, cy - s * 0.10, cx - rr, cy + s * 0.46, 1.8, acc);
            this.drawLine(renderer, cx + rr, cy - s * 0.10, cx + rr, cy + s * 0.46, 1.8, acc);
            this.drawLine(renderer, cx, cy - s * 0.45, cx, cy + s * 0.46, 1.4, acc);
            this.drawLine(renderer, cx - rr * 0.52, cy - s * 0.30, cx - rr * 0.52, cy + s * 0.46, 1.1, acc);
            this.drawLine(renderer, cx + rr * 0.52, cy - s * 0.30, cx + rr * 0.52, cy + s * 0.46, 1.1, acc);
            this.drawLine(renderer, cx - rr, cy, cx + rr, cy, 1.1, acc);
            this.drawArc(renderer, cx, cy + s * 0.44, s * 0.22, 1.4, accHi, 3.4, 5.9, 12);
        } else if (m == 2) {
            // archive window + shelves
            this.drawLine(renderer, cx - s * 0.40, cy - s * 0.02, cx - s * 0.40, cy + s * 0.48, 2.0, acc);
            this.drawLine(renderer, cx + s * 0.40, cy - s * 0.02, cx + s * 0.40, cy + s * 0.48, 2.0, acc);
            this.drawArc(renderer, cx, cy - s * 0.02, s * 0.40, 2.0, acc, 3.14159, 6.28318, 18);
            this.drawLine(renderer, cx - s * 0.40, cy + s * 0.16, cx + s * 0.40, cy + s * 0.16, 1.4, acc);
            this.drawLine(renderer, cx - s * 0.40, cy + s * 0.34, cx + s * 0.40, cy + s * 0.34, 1.4, acc);
            this.drawLine(renderer, cx - s * 0.16, cy - s * 0.38, cx - s * 0.16, cy + s * 0.15, 1.1, acc);
            this.drawLine(renderer, cx + s * 0.14, cy - s * 0.38, cx + s * 0.14, cy + s * 0.15, 1.1, acc);
        } else if (m == 3) {
            // gothic arch + pillars
            this.drawLine(renderer, cx - s * 0.34, cy + s * 0.46, cx - s * 0.34, cy - s * 0.10, 2.0, acc);
            this.drawLine(renderer, cx + s * 0.34, cy + s * 0.46, cx + s * 0.34, cy - s * 0.10, 2.0, acc);
            this.drawLine(renderer, cx - s * 0.34, cy - s * 0.10, cx, cy - s * 0.46, 2.0, acc);
            this.drawLine(renderer, cx + s * 0.34, cy - s * 0.10, cx, cy - s * 0.46, 2.0, acc);
            this.drawLine(renderer, cx - s * 0.20, cy - s * 0.08, cx, cy - s * 0.32, 1.2, accHi);
            this.drawLine(renderer, cx + s * 0.20, cy - s * 0.08, cx, cy - s * 0.32, 1.2, accHi);
            this.drawLine(renderer, cx, cy - s * 0.30, cx, cy + s * 0.44, 1.1, acc);
        } else if (m == 4) {
            // celestial rings + rays
            this.strokeCircle(renderer, cx, cy - s * 0.04, s * 0.42, 1.8, acc);
            this.dashedArc(renderer, cx, cy - s * 0.04, s * 0.35, 1.6, accHi, 0.0, 6.2831853, 16);
            for (let i = 0; i < 12; i++) {
                let a = <f64>i * 0.5235988 + 0.2617994;
                let ca = Math.cos(a);
                let sa = Math.sin(a);
                let r1 = s * (i % 2 == 0 ? 0.52 : 0.48);
                this.drawLine(renderer, cx + ca * s * 0.43, cy - s * 0.04 + sa * s * 0.43, cx + ca * r1, cy - s * 0.04 + sa * r1, 1.2, acc);
            }
        } else {
            // panelled window lattice
            for (let i = -2; i <= 2; i++) {
                if (i == 0) { continue; }
                this.drawLine(renderer, cx + <f64>i * s * 0.19, cy - s * 0.44, cx + <f64>i * s * 0.19, cy + s * 0.46, 1.1, acc);
            }
            for (let i = -1; i <= 1; i++) {
                this.drawLine(renderer, cx - s * 0.42, cy + <f64>i * s * 0.22, cx + s * 0.42, cy + <f64>i * s * 0.22, 1.1, acc);
            }
            this.drawArc(renderer, cx, cy - s * 0.06, s * 0.40, 1.8, acc, 3.14159, 6.28318, 16);
        }
        this.drawArtSpecks(renderer, x + s * 0.04, y + s * 0.04, w - s * 0.08, h - s * 0.08, ch * 5 + 2, s * 0.013, Color.rgba(246, 238, 220, 104));
    }

    private drawArtFinish(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, rad: f64, s: f64, seed: i32, aR: i32, aG: i32, aB: i32): void {
        // deep bottom vignette + soft top key light
        this.fillRoundGradStops(renderer, x, y + h * 0.56, w, h * 0.44, rad, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 152)),
        ]);
        this.fillRoundGradStops(renderer, x + rad * 0.6, y + 2.0, w - rad * 1.2, h * 0.30, rad * 0.6, [
            GradientStop(0.0, Color.rgba(255, 246, 230, 30)),
            GradientStop(1.0, Color.rgba(255, 246, 230, 0)),
        ]);
        // fine film grain (batched diamonds)
        this.drawArtSpecks(renderer, x + 4.0, y + 4.0, w - 8.0, h - 8.0, seed + 91, s * 0.0075, Color.rgba(255, 244, 226, 30));
        // double plate hairline
        this.strokeRound(renderer, x + 1.4, y + 1.4, w - 2.8, h - 2.8, rad, 1.3, Color.rgba(aR, aG, aB, 116));
        this.strokeRound(renderer, x + 4.6, y + 4.6, w - 9.2, h - 9.2, rad - 3.0, 1.0, Color.rgba(246, 238, 220, 44));
        if (s > 64.0) {
            this.drawCornerMarks(renderer, x, y, w, h, s * 0.065, Color.rgba(246, 238, 220, 100), s * 0.048);
        }
        this.strokeRound(renderer, x + 0.8, y + 0.8, w - 1.6, h - 1.6, rad, 2.2, Color.rgba(0, 0, 0, 40));
    }

    // Procedural spirit-photograph: palette by chapter (idx/5), motif by slot (idx%5), seeded by idx exotic variation.
    private drawPhotoArt(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, idx: i32): void {
        let s = w < h ? w : h;
        if (s <= 2.0) { return; }
        let cx = x + w * 0.5;
        let cy = y + h * 0.5;
        let ch = idx / 5;
        if (ch < 0) { ch = 0; }
        if (ch > 11) { ch = 11; }
        let slot = idx % 5;
        if (slot < 0) { slot = 0; }
        let tR = CHAP_TOP_R[ch]; let tG = CHAP_TOP_G[ch]; let tB = CHAP_TOP_B[ch];
        let bR = CHAP_BOT_R[ch]; let bG = CHAP_BOT_G[ch]; let bB = CHAP_BOT_B[ch];
        let aR = CHAP_ACC_R[ch]; let aG = CHAP_ACC_G[ch]; let aB = CHAP_ACC_B[ch];
        let rad = s * 0.10;
        this.fillRoundGrad(renderer, x, y, w, h, rad, Color.rgb(tR, tG, tB), Color.rgb(bR, bG, bB));
        this.glowCircle(renderer, cx, cy, s * 0.46, aR, aG, aB, 62);
        this.drawArtBackdrop(renderer, x, y, w, h, ch, cx, cy, s, aR, aG, aB);

        if (slot == 0) {
            // Spirit orb with orbit rings and rising wisps
            let R = s * 0.185;
            this.glowCircle(renderer, cx, cy, s * 0.40, aR, aG, aB, 82);
            this.strokeEllipse(renderer, cx, cy, s * 0.34, s * 0.135, 1.4, Color.rgba(aR, aG, aB, 112));
            this.strokeCircle(renderer, cx, cy, R * 1.55, 1.5, Color.rgba(aR, aG, aB, 120));
            this.dashedArc(renderer, cx, cy, R * 1.82, 1.6, Color.rgba(aR, aG, aB, 120), 0.0, 6.2831853, 14);
            this.fillCircle(renderer, cx, cy, R, Color.rgba(aR, aG, aB, 205));
            this.fillCircle(renderer, cx - R * 0.16, cy - R * 0.18, R * 0.44, Color.rgba(255, 248, 232, 235));
            this.drawArc(renderer, cx, cy, R * 0.64, R * 0.13, Color.rgba(255, 248, 232, 160), 3.5, 5.25, 10);
            this.strokeCircle(renderer, cx, cy, R * 1.12, 2.0, Color.rgba(244, 236, 220, 130));
            for (let i = 0; i < 3; i++) {
                let wx = cx + (<f64>i - 1.0) * s * 0.075 + <f64>((idx % 3) - 1) * 2.0;
                let wy = cy - R * 1.7 - <f64>i * s * 0.03;
                this.fillCircle(renderer, wx, wy, s * (0.022 - <f64>i * 0.004), Color.rgba(244, 236, 220, 150 - i * 35));
            }
            for (let i = 0; i < 4; i++) {
                let a = 0.7 + <f64>i * 1.5707963 + <f64>(idx % 5) * 0.2;
                let rr = s * 0.36;
                this.fillCircle(renderer, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, s * 0.013, Color.rgba(aR, aG, aB, 190));
            }
            // orbiting satellite spirits (count varies by chapter)
            let orbN = 2 + (idx / 5) % 3;
            for (let i = 0; i < orbN; i++) {
                let oa = <f64>(idx % 5) * 0.5 + <f64>i * 6.2831853 / <f64>(orbN);
                this.fillCircle(renderer, cx + Math.cos(oa) * R * 1.82, cy + Math.sin(oa) * R * 1.82, s * 0.017, Color.rgba(aR, aG, aB, 220));
            }
        } else if (slot == 1) {
            // Slot 1 used to repeat one crescent for every chapter. Vary it by
            // chapter so adjacent plates read as distinct silhouettes.
            let v = ch % 6;
            if (v == 0) {
                // Crescent moon over dark hills (celestial chapters)
                let tilt = <f64>(ch) * 0.52;
                this.glowCircle(renderer, cx, cy - s * 0.03, s * 0.40, aR, aG, aB, 74);
                this.drawArc(renderer, cx + s * 0.15, cy + s * 0.11, s * 0.115, s * 0.032, Color.rgba(246, 238, 220, 124), 1.0 + tilt, 5.2 + tilt, 20);
                this.strokeEllipse(renderer, cx, cy + s * 0.30, s * 0.36, s * 0.085, 1.1, Color.rgba(aR, aG, aB, 74));
                if ((ch % 2) == 0) {
                    this.strokeCircle(renderer, cx, cy - s * 0.03, s * 0.27, 1.4, Color.rgba(aR, aG, aB, 105));
                }
                this.drawArc(renderer, cx, cy - s * 0.03, s * 0.19, s * 0.08, Color.rgba(aR, aG, aB, 240), 0.95 + tilt, 5.33 + tilt, 30);
                this.drawArc(renderer, cx, cy - s * 0.03, s * 0.19, s * 0.028, Color.rgba(255, 250, 234, 190), 1.25 + tilt, 5.03 + tilt, 26);
                for (let i = 0; i < 7; i++) {
                    let a = <f64>i * 0.9 + <f64>(idx % 7) * 0.35;
                    let rr = s * (0.26 + <f64>(i % 2) * 0.08);
                    this.fillCircle(renderer, cx + Math.cos(a) * rr, cy - s * 0.03 + Math.sin(a) * rr * 0.85, s * 0.012, Color.rgba(255, 248, 228, 190));
                }
                this.fillEllipse(renderer, cx - s * 0.10, cy + s * 0.35, s * 0.34, s * 0.10, Color.rgba(tR, tG, tB, 230));
                this.fillEllipse(renderer, cx + s * 0.13, cy + s * 0.38, s * 0.31, s * 0.08, Color.rgba(<i32>(<f64>tR * 0.6), <i32>(<f64>tG * 0.6), <i32>(<f64>tB * 0.6), 240));
            } else if (v == 1) {
                // Bell jar / glasshouse veil with rising wisp and foliage
                this.glowCircle(renderer, cx, cy + s * 0.02, s * 0.40, aR, aG, aB, 76);
                this.fillEllipse(renderer, cx, cy + s * 0.37, s * 0.30, s * 0.055, Color.rgba(tR, tG, tB, 220));
                this.fillRound(renderer, cx - s * 0.31, cy + s * 0.285, s * 0.62, s * 0.075, s * 0.032, Color.rgba(246, 238, 220, 228));
                this.drawArc(renderer, cx, cy + s * 0.10, s * 0.26, s * 0.032, Color.rgba(aR, aG, aB, 230), 3.14159, 6.28318, 22);
                this.drawLine(renderer, cx - s * 0.26, cy + s * 0.10, cx - s * 0.26, cy + s * 0.29, s * 0.024, Color.rgba(aR, aG, aB, 205));
                this.drawLine(renderer, cx + s * 0.26, cy + s * 0.10, cx + s * 0.26, cy + s * 0.29, s * 0.024, Color.rgba(aR, aG, aB, 205));
                this.drawArc(renderer, cx, cy + s * 0.10, s * 0.205, s * 0.010, Color.rgba(246, 238, 220, 178), 3.45, 4.95, 12);
                this.fillCircle(renderer, cx, cy - s * 0.182, s * 0.030, Color.rgba(246, 238, 220, 228));
                // veiled wisp inside the glass
                this.glowCircle(renderer, cx, cy + s * 0.03, s * 0.15, aR, aG, aB, 132);
                this.fillEllipse(renderer, cx, cy + s * 0.06, s * 0.045, s * 0.150, Color.rgba(246, 238, 220, 205));
                this.fillCircle(renderer, cx, cy - s * 0.085, s * 0.050, Color.rgba(252, 246, 232, 225));
                this.fillCircle(renderer, cx - s * 0.055, cy + s * 0.02, s * 0.026, Color.rgba(255, 248, 232, 180));
                this.fillEllipse(renderer, cx - s * 0.145, cy + s * 0.255, s * 0.085, s * 0.034, Color.rgba(aR, aG, aB, 205));
                this.fillEllipse(renderer, cx + s * 0.145, cy + s * 0.255, s * 0.085, s * 0.034, Color.rgba(aR, aG, aB, 205));
                this.fillEllipse(renderer, cx, cy + s * 0.245, s * 0.045, s * 0.085, Color.rgba(aR, aG, aB, 215));
            } else if (v == 2) {
                // Open grimoire on a reading stand with a floating ember
                this.glowCircle(renderer, cx, cy + s * 0.02, s * 0.40, aR, aG, aB, 74);
                this.fillEllipse(renderer, cx, cy + s * 0.36, s * 0.32, s * 0.055, Color.rgba(tR, tG, tB, 225));
                this.strokeEllipse(renderer, cx, cy + s * 0.36, s * 0.32, s * 0.055, 1.1, Color.rgba(aR, aG, aB, 132));
                // stand stem + arms
                this.fillRound(renderer, cx - s * 0.022, cy + s * 0.22, s * 0.044, s * 0.14, s * 0.018, Color.rgba(aR, aG, aB, 190));
                this.drawLine(renderer, cx - s * 0.22, cy + s * 0.18, cx, cy + s * 0.24, s * 0.018, Color.rgba(aR, aG, aB, 190));
                this.drawLine(renderer, cx + s * 0.22, cy + s * 0.18, cx, cy + s * 0.24, s * 0.018, Color.rgba(aR, aG, aB, 190));
                // open pages
                this.fillPoly4(renderer, cx - s * 0.29, cy + s * 0.03, cx - s * 0.03, cy - s * 0.01, cx - s * 0.03, cy + s * 0.20, cx - s * 0.25, cy + s * 0.26, Color.rgba(246, 238, 220, 230));
                this.fillPoly4(renderer, cx + s * 0.29, cy + s * 0.03, cx + s * 0.03, cy - s * 0.01, cx + s * 0.03, cy + s * 0.20, cx + s * 0.25, cy + s * 0.26, Color.rgba(246, 238, 220, 230));
                this.drawLine(renderer, cx, cy - s * 0.01, cx, cy + s * 0.21, s * 0.016, Color.rgba(aR, aG, aB, 224));
                this.drawLine(renderer, cx - s * 0.23, cy + s * 0.10, cx - s * 0.09, cy + s * 0.07, 1.2, Color.rgba(aR, aG, aB, 148));
                this.drawLine(renderer, cx - s * 0.23, cy + s * 0.17, cx - s * 0.11, cy + s * 0.14, 1.2, Color.rgba(aR, aG, aB, 130));
                this.drawLine(renderer, cx + s * 0.09, cy + s * 0.07, cx + s * 0.23, cy + s * 0.10, 1.2, Color.rgba(aR, aG, aB, 148));
                this.drawLine(renderer, cx + s * 0.11, cy + s * 0.14, cx + s * 0.23, cy + s * 0.17, 1.2, Color.rgba(aR, aG, aB, 130));
                // floating ember
                this.glowCircle(renderer, cx, cy - s * 0.16, s * 0.15, 255, 222, 152, 136);
                this.fillEllipse(renderer, cx, cy - s * 0.16, s * 0.032, s * 0.070, Color.rgb(255, 226, 158));
                this.fillCircle(renderer, cx, cy - s * 0.155, s * 0.016, Color.rgb(255, 248, 228));
                this.drawArc(renderer, cx, cy - s * 0.02, s * 0.25, s * 0.012, Color.rgba(aR, aG, aB, 158), 3.55, 5.85, 14);
            } else if (v == 3) {
                // Masquerade mask with plumes and ribbon tails
                this.glowCircle(renderer, cx, cy + s * 0.01, s * 0.40, aR, aG, aB, 74);
                this.fillEllipse(renderer, cx - s * 0.115, cy + s * 0.02, s * 0.145, s * 0.115, Color.rgba(246, 238, 220, 230));
                this.fillEllipse(renderer, cx + s * 0.115, cy + s * 0.02, s * 0.145, s * 0.115, Color.rgba(246, 238, 220, 230));
                this.fillRound(renderer, cx - s * 0.13, cy - s * 0.036, s * 0.26, s * 0.078, s * 0.03, Color.rgba(246, 238, 220, 230));
                this.fillEllipse(renderer, cx - s * 0.115, cy + s * 0.016, s * 0.085, s * 0.052, Color.rgba(20, 14, 11, 216));
                this.fillEllipse(renderer, cx + s * 0.115, cy + s * 0.016, s * 0.085, s * 0.052, Color.rgba(20, 14, 11, 216));
                this.drawLine(renderer, cx - s * 0.195, cy - s * 0.060, cx - s * 0.040, cy - s * 0.028, 1.8, Color.rgba(aR, aG, aB, 224));
                this.drawLine(renderer, cx + s * 0.195, cy - s * 0.060, cx + s * 0.040, cy - s * 0.028, 1.8, Color.rgba(aR, aG, aB, 224));
                this.drawDiamond(renderer, cx, cy - s * 0.075, s * 0.036, s * 0.052, Color.rgba(255, 232, 176, 232));
                // plumes from the right temple
                this.drawArc(renderer, cx + s * 0.20, cy + s * 0.02, s * 0.22, s * 0.032, Color.rgba(aR, aG, aB, 228), -1.25, -0.25, 12);
                this.drawArc(renderer, cx + s * 0.21, cy + s * 0.04, s * 0.28, s * 0.022, Color.rgba(246, 238, 220, 190), -1.15, -0.35, 12);
                this.drawArc(renderer, cx - s * 0.20, cy + s * 0.03, s * 0.18, s * 0.022, Color.rgba(aR, aG, aB, 178), -2.9, -1.95, 10);
                // ribbon tails
                this.drawLine(renderer, cx - s * 0.20, cy + s * 0.085, cx - s * 0.31, cy + s * 0.24, 2.4, Color.rgba(aR, aG, aB, 220));
                this.drawLine(renderer, cx - s * 0.17, cy + s * 0.105, cx - s * 0.24, cy + s * 0.285, 1.6, Color.rgba(246, 238, 220, 190));
                this.drawLine(renderer, cx + s * 0.20, cy + s * 0.085, cx + s * 0.30, cy + s * 0.22, 2.0, Color.rgba(aR, aG, aB, 190));
            } else if (v == 4) {
                // Pointed lancet window with a rose light
                this.glowCircle(renderer, cx, cy - s * 0.02, s * 0.42, aR, aG, aB, 78);
                this.drawLine(renderer, cx - s * 0.20, cy + s * 0.34, cx - s * 0.20, cy - s * 0.06, s * 0.028, Color.rgba(aR, aG, aB, 222));
                this.drawLine(renderer, cx + s * 0.20, cy + s * 0.34, cx + s * 0.20, cy - s * 0.06, s * 0.028, Color.rgba(aR, aG, aB, 222));
                this.drawLine(renderer, cx - s * 0.20, cy - s * 0.06, cx, cy - s * 0.38, s * 0.028, Color.rgba(aR, aG, aB, 222));
                this.drawLine(renderer, cx + s * 0.20, cy - s * 0.06, cx, cy - s * 0.38, s * 0.028, Color.rgba(aR, aG, aB, 222));
                this.drawLine(renderer, cx - s * 0.12, cy + s * 0.30, cx - s * 0.12, cy - s * 0.03, 1.4, Color.rgba(246, 238, 220, 152));
                this.drawLine(renderer, cx + s * 0.12, cy + s * 0.30, cx + s * 0.12, cy - s * 0.03, 1.4, Color.rgba(246, 238, 220, 152));
                this.drawLine(renderer, cx, cy - s * 0.23, cx, cy + s * 0.33, 1.6, Color.rgba(246, 238, 220, 182));
                this.fillRound(renderer, cx - s * 0.28, cy + s * 0.31, s * 0.56, s * 0.065, s * 0.026, Color.rgba(246, 238, 220, 228));
                this.glowCircle(renderer, cx, cy - s * 0.03, s * 0.16, 255, 226, 164, 124);
                this.drawArc(renderer, cx, cy - s * 0.13, s * 0.083, s * 0.028, Color.rgba(255, 236, 180, 224), 0.0, 6.2831853, 18);
                this.fillEllipse(renderer, cx, cy + s * 0.015, s * 0.050, s * 0.108, Color.rgb(255, 232, 176));
                this.fillCircle(renderer, cx, cy + s * 0.03, s * 0.028, Color.rgb(255, 248, 228));
                this.fillEllipse(renderer, cx - s * 0.10, cy + s * 0.26, s * 0.075, s * 0.030, Color.rgba(aR, aG, aB, 180));
                this.fillEllipse(renderer, cx + s * 0.10, cy + s * 0.26, s * 0.075, s * 0.030, Color.rgba(aR, aG, aB, 180));
            } else {
                // Hanging spirit lantern with warm flame
                this.glowCircle(renderer, cx, cy + s * 0.02, s * 0.42, 255, 214, 140, 124);
                this.drawLine(renderer, cx, cy - s * 0.37, cx, cy - s * 0.23, 1.8, Color.rgba(246, 238, 220, 184));
                this.drawArc(renderer, cx, cy - s * 0.235, s * 0.12, s * 0.026, Color.rgba(aR, aG, aB, 228), 3.14159, 6.28318, 16);
                this.fillRound(renderer, cx - s * 0.16, cy - s * 0.235, s * 0.32, s * 0.066, s * 0.028, Color.rgba(246, 238, 220, 232));
                this.fillPoly4(renderer, cx - s * 0.13, cy - s * 0.165, cx + s * 0.13, cy - s * 0.165, cx + s * 0.185, cy + s * 0.15, cx - s * 0.185, cy + s * 0.15, Color.rgba(tR + 18, tG + 12, tB + 8, 226));
                this.drawLine(renderer, cx - s * 0.13, cy - s * 0.165, cx - s * 0.185, cy + s * 0.15, s * 0.022, Color.rgba(aR, aG, aB, 226));
                this.drawLine(renderer, cx + s * 0.13, cy - s * 0.165, cx + s * 0.185, cy + s * 0.15, s * 0.022, Color.rgba(aR, aG, aB, 226));
                this.drawLine(renderer, cx, cy - s * 0.16, cx, cy + s * 0.12, s * 0.012, Color.rgba(aR, aG, aB, 190));
                this.fillRound(renderer, cx - s * 0.21, cy + s * 0.14, s * 0.42, s * 0.066, s * 0.028, Color.rgba(246, 238, 220, 232));
                this.fillEllipse(renderer, cx, cy - s * 0.005, s * 0.052, s * 0.095, Color.rgb(255, 224, 156));
                this.fillCircle(renderer, cx, cy + s * 0.028, s * 0.028, Color.rgb(255, 248, 224));
                this.fillEllipse(renderer, cx, cy + s * 0.37, s * 0.22, s * 0.045, Color.rgba(tR, tG, tB, 210));
            }
        } else if (slot == 2) {
            // Three candles on a stone table
            let tblY = cy + s * 0.25;
            this.glowCircle(renderer, cx, cy - s * 0.05, s * 0.38, aR, aG, aB, 76);
            this.fillEllipse(renderer, cx, tblY + s * 0.035, s * 0.35, s * 0.055, Color.rgba(tR, tG, tB, 220));
            this.drawLine(renderer, cx - s * 0.35, tblY, cx + s * 0.35, tblY, s * 0.016, Color.rgba(aR, aG, aB, 160));
            this.strokeEllipse(renderer, cx, tblY + s * 0.035, s * 0.35, s * 0.055, 1.2, Color.rgba(aR, aG, aB, 120));
            let five = (ch % 2) == 1;
            let cnt = five ? 5 : 3;
            let cspan = five ? 0.30 : 0.21;
            let mid = cnt / 2;
            if (five) {
                this.fillRound(renderer, cx - s * 0.016, tblY, s * 0.032, s * 0.115, s * 0.012, Color.rgba(aR, aG, aB, 190));
                this.fillEllipse(renderer, cx, tblY + s * 0.115, s * 0.11, s * 0.028, Color.rgba(aR, aG, aB, 180));
                this.drawLine(renderer, cx - s * 0.30, tblY + s * 0.045, cx + s * 0.30, tblY + s * 0.045, s * 0.014, Color.rgba(aR, aG, aB, 185));
            }
            for (let i = 0; i < cnt; i++) {
                let f = <f64>i - <f64>(cnt - 1) * 0.5;
                let ox = cx + f * s * (cspan / (<f64>(cnt - 1) * 0.5));
                let chh = (i == mid) ? s * 0.22 : s * (0.14 + <f64>((idx + i) % 3) * 0.012);
                let bw = s * (five ? 0.048 : 0.062);
                this.fillRound(renderer, ox - bw * 0.5, tblY - chh, bw, chh, s * 0.016, Color.rgba(244, 232, 208, 232));
                let fx = ox;
                let fy = tblY - chh - s * 0.028;
                this.glowCircle(renderer, fx, fy, five ? s * 0.072 : s * 0.09, 255, 190, 110, 145);
                this.fillEllipse(renderer, fx, fy, s * (five ? 0.018 : 0.022), s * (five ? 0.036 : 0.042), Color.rgb(255, 216, 150));
                this.fillCircle(renderer, fx, fy + s * 0.008, s * 0.010, Color.rgb(255, 248, 224));
            }
        } else if (slot == 3) {
            // Séance table with floating orbs
            this.glowCircle(renderer, cx, cy - s * 0.05, s * 0.40, aR, aG, aB, 70);
            this.strokeEllipse(renderer, cx, cy - s * 0.15, s * 0.24, s * 0.075, 1.2, Color.rgba(aR, aG, aB, 96));
            this.drawLine(renderer, cx - s * 0.28, cy - s * 0.16, cx + s * 0.28, cy - s * 0.16, 1.0, Color.rgba(aR, aG, aB, 66));
            let fiveOrb = (ch % 2) == 1;
            let orbCnt = fiveOrb ? 5 : 3;
            let oSpan = fiveOrb ? 0.32 : 0.20;
            let oMid = orbCnt / 2;
            for (let i = 0; i < orbCnt; i++) {
                let of = <f64>i - <f64>(orbCnt - 1) * 0.5;
                let ox = cx + of * s * (oSpan / (<f64>(orbCnt - 1) * 0.5));
                let oy = cy - s * 0.19 - (i == oMid ? s * 0.06 : 0.0) - ((i % 2) == 0 ? 0.0 : s * 0.012);
                this.glowCircle(renderer, ox, oy, fiveOrb ? s * 0.07 : s * 0.085, aR, aG, aB, 110);
                this.fillCircle(renderer, ox, oy, fiveOrb ? s * 0.025 : s * 0.030, Color.rgba(255, 246, 230, 225));
                this.drawLine(renderer, ox, oy + s * 0.045, ox, oy + s * 0.12, 1.2, Color.rgba(aR, aG, aB, 85));
            }
            this.fillEllipse(renderer, cx, cy + s * 0.17, s * 0.33, s * 0.085, Color.rgba(aR, aG, aB, 175));
            this.fillEllipse(renderer, cx, cy + s * 0.155, s * 0.33, s * 0.075, Color.rgba(tR, tG, tB, 235));
            this.strokeEllipse(renderer, cx, cy + s * 0.17, s * 0.33, s * 0.085, 1.6, Color.rgba(aR, aG, aB, 200));
            this.strokeEllipse(renderer, cx, cy + s * 0.155, s * 0.235, s * 0.052, 1.0, Color.rgba(aR, aG, aB, 118));
            this.fillRound(renderer, cx - s * 0.034, cy + s * 0.20, s * 0.068, s * 0.17, s * 0.02, Color.rgba(aR, aG, aB, 135));
            this.fillEllipse(renderer, cx, cy + s * 0.38, s * 0.15, s * 0.04, Color.rgba(aR, aG, aB, 135));
            for (let i = 0; i < 6; i++) {
                let a = 0.35 + <f64>i * 0.49;
                this.fillCircle(renderer, cx + Math.cos(a) * s * 0.29, cy + s * 0.17 + Math.sin(a) * s * 0.065, s * 0.014, Color.rgb(255, 236, 196));
            }
        } else {
            // Radiant chalice
            let rays = 12 + (idx % 4) * 2;
            this.glowCircle(renderer, cx, cy - s * 0.02, s * 0.42, aR, aG, aB, 80);
            this.strokeCircle(renderer, cx, cy - s * 0.02, s * 0.245, 1.3, Color.rgba(246, 238, 220, 92));
            if ((ch % 3) == 0) {
                this.dashedArc(renderer, cx, cy - s * 0.02, s * 0.30, 1.5, Color.rgba(aR, aG, aB, 125), 0.0, 6.2831853, 16);
            }
            for (let i = 0; i < rays; i++) {
                let a = <f64>i * 6.2831853 / <f64>rays + <f64>(idx % 3) * 0.12;
                let ca = Math.cos(a);
                let sa = Math.sin(a);
                let r0 = s * 0.29;
                let r1 = s * (0.395 + <f64>(i % 2) * 0.04);
                this.drawLine(renderer, cx + ca * r0, cy + sa * r0, cx + ca * r1, cy + sa * r1, 1.6, Color.rgba(aR, aG, aB, 150));
            }
            this.fillEllipse(renderer, cx, cy - s * 0.125, s * 0.17, s * 0.055, Color.rgba(aR, aG, aB, 235));
            this.fillPoly4(renderer, cx - s * 0.17, cy - s * 0.12, cx - s * 0.09, cy + s * 0.06, cx + s * 0.09, cy + s * 0.06, cx + s * 0.17, cy - s * 0.12, Color.rgba(244, 236, 220, 225));
            this.strokeEllipse(renderer, cx, cy - s * 0.12, s * 0.17, s * 0.055, 1.6, Color.rgba(aR, aG, aB, 220));
            this.fillRound(renderer, cx - s * 0.022, cy + s * 0.05, s * 0.044, s * 0.18, s * 0.016, Color.rgba(244, 236, 220, 210));
            this.fillEllipse(renderer, cx, cy + s * 0.105, s * 0.058, s * 0.024, Color.rgba(aR, aG, aB, 200));
            this.drawDiamond(renderer, cx, cy - s * 0.015, s * 0.036, s * 0.052, Color.rgba(aR, aG, aB, 235));
            this.fillEllipse(renderer, cx, cy + s * 0.265, s * 0.13, s * 0.045, Color.rgba(244, 236, 220, 220));
            this.glowCircle(renderer, cx, cy - s * 0.02, s * 0.09, 255, 246, 226, 150);
            this.fillCircle(renderer, cx, cy - s * 0.02, s * 0.042, Color.rgba(255, 246, 226, 220));
        }

        this.drawArtFinish(renderer, x, y, w, h, rad, s, idx * 7 + 3, aR, aG, aB);
    }

    // Procedural centerpiece art: one silhouette per chapter (idx 0..11), chapter palette.
    private drawCenterpieceArt(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, idx: i32): void {
        let s = w < h ? w : h;
        if (s <= 2.0) { return; }
        let cx = x + w * 0.5;
        let cy = y + h * 0.5;
        let ch = idx;
        if (ch < 0) { ch = 0; }
        if (ch > 11) { ch = 11; }
        let tR = CHAP_TOP_R[ch]; let tG = CHAP_TOP_G[ch]; let tB = CHAP_TOP_B[ch];
        let bR = CHAP_BOT_R[ch]; let bG = CHAP_BOT_G[ch]; let bB = CHAP_BOT_B[ch];
        let aR = CHAP_ACC_R[ch]; let aG = CHAP_ACC_G[ch]; let aB = CHAP_ACC_B[ch];
        let bd = Color.rgba(20, 14, 11, 220);
        let bone = Color.rgba(246, 238, 220, 230);
        let rad = s * 0.10;
        this.fillRoundGrad(renderer, x, y, w, h, rad, Color.rgb(tR, tG, tB), Color.rgb(bR, bG, bB));
        this.glowCircle(renderer, cx, cy, s * 0.46, aR, aG, aB, 70);
        this.drawArtBackdrop(renderer, x, y, w, h, ch, cx, cy, s, aR, aG, aB);
        this.strokeCircle(renderer, cx, cy, s * 0.385, 1.2, Color.rgba(246, 238, 220, 74));
        this.drawArtSpecks(renderer, x + s * 0.05, y + s * 0.05, w - s * 0.10, h - s * 0.10, ch * 3 + 11, s * 0.011, Color.rgba(255, 244, 222, 130));

        if (ch == 0) {
            // Chandelier
            this.strokeCircle(renderer, cx, cy - s * 0.28, s * 0.045, s * 0.018, Color.rgba(aR, aG, aB, 220));
            this.drawLine(renderer, cx, cy - s * 0.24, cx, cy + s * 0.16, s * 0.026, bone);
            this.drawArc(renderer, cx, cy + s * 0.02, s * 0.28, s * 0.03, Color.rgba(aR, aG, aB, 230), 0.25, 2.89, 20);
            this.drawArc(renderer, cx, cy + s * 0.06, s * 0.18, s * 0.026, Color.rgba(aR, aG, aB, 210), 0.3, 2.84, 16);
            this.fillEllipse(renderer, cx, cy + s * 0.20, s * 0.09, s * 0.035, bone);
            for (let i = 0; i < 5; i++) {
                let ax = cx + (<f64>i - 2.0) * s * 0.14;
                let ay = cy + s * (0.02 + (2.0 - Math.abs(<f64>i - 2.0)) * 0.06);
                this.drawLine(renderer, ax, ay, ax, ay - s * 0.08, s * 0.024, bone);
                this.glowCircle(renderer, ax, ay - s * 0.125, s * 0.065, 255, 214, 140, 130);
                this.fillEllipse(renderer, ax, ay - s * 0.115, s * 0.018, s * 0.036, Color.rgb(255, 224, 160));
            }
        } else if (ch == 1) {
            // Bell jar terrarium
            this.drawArc(renderer, cx, cy + s * 0.10, s * 0.26, s * 0.032, Color.rgba(aR, aG, aB, 210), 3.14159, 6.28318, 24);
            this.drawLine(renderer, cx - s * 0.26, cy + s * 0.10, cx - s * 0.26, cy + s * 0.28, s * 0.026, Color.rgba(aR, aG, aB, 200));
            this.drawLine(renderer, cx + s * 0.26, cy + s * 0.10, cx + s * 0.26, cy + s * 0.28, s * 0.026, Color.rgba(aR, aG, aB, 200));
            this.fillRound(renderer, cx - s * 0.32, cy + s * 0.28, s * 0.64, s * 0.07, s * 0.03, bone);
            this.fillCircle(renderer, cx, cy - s * 0.18, s * 0.055, Color.rgba(aR, aG, aB, 220));
            this.fillRound(renderer, cx - s * 0.022, cy - s * 0.17, s * 0.044, s * 0.22, s * 0.02, Color.rgba(180, 232, 190, 210));
            // leaves
            this.fillEllipse(renderer, cx - s * 0.10, cy - s * 0.03, s * 0.11, s * 0.05, Color.rgba(aR, aG, aB, 200));
            this.fillEllipse(renderer, cx + s * 0.10, cy + s * 0.02, s * 0.11, s * 0.05, Color.rgba(aR, aG, aB, 200));
            this.fillEllipse(renderer, cx - s * 0.02, cy + s * 0.12, s * 0.10, s * 0.045, Color.rgba(aR, aG, aB, 180));
        } else if (ch == 2) {
            // Astrolabe
            this.strokeCircle(renderer, cx, cy, s * 0.30, s * 0.03, bone);
            this.strokeCircle(renderer, cx, cy, s * 0.23, s * 0.016, Color.rgba(aR, aG, aB, 220));
            this.strokeEllipse(renderer, cx, cy, s * 0.30, s * 0.12, s * 0.016, Color.rgba(aR, aG, aB, 200));
            this.strokeEllipse(renderer, cx, cy, s * 0.13, s * 0.28, s * 0.014, Color.rgba(aR, aG, aB, 180));
            for (let i = 0; i < 12; i++) {
                let a = <f64>i * 0.5235988;
                this.drawLine(renderer, cx + Math.cos(a) * s * 0.25, cy + Math.sin(a) * s * 0.25, cx + Math.cos(a) * s * 0.29, cy + Math.sin(a) * s * 0.29, s * 0.014, Color.rgba(246, 238, 220, 180));
            }
            this.drawLine(renderer, cx, cy, cx + s * 0.17, cy - s * 0.16, s * 0.02, Color.rgb(255, 226, 160));
            this.drawLine(renderer, cx, cy, cx - s * 0.10, cy - s * 0.20, s * 0.016, Color.rgba(aR, aG, aB, 220));
            this.fillCircle(renderer, cx, cy, s * 0.035, Color.rgb(255, 226, 160));
        } else if (ch == 3) {
            // Crystal goblet
            this.fillEllipse(renderer, cx, cy - s * 0.14, s * 0.18, s * 0.06, Color.rgba(aR, aG, aB, 235));
            this.fillPoly4(renderer, cx - s * 0.18, cy - s * 0.13, cx - s * 0.10, cy + s * 0.08, cx + s * 0.10, cy + s * 0.08, cx + s * 0.18, cy - s * 0.13, bone);
            this.fillTri(renderer, cx - s * 0.10, cy + s * 0.08, cx + s * 0.10, cy + s * 0.08, cx, cy + s * 0.16, bone);
            this.fillRound(renderer, cx - s * 0.024, cy + s * 0.16, s * 0.048, s * 0.13, s * 0.016, bone);
            this.fillEllipse(renderer, cx, cy + s * 0.30, s * 0.14, s * 0.045, bone);
            this.strokeEllipse(renderer, cx, cy - s * 0.14, s * 0.18, s * 0.06, 1.6, Color.rgba(aR, aG, aB, 230));
            this.glowCircle(renderer, cx, cy - s * 0.02, s * 0.13, 255, 236, 190, 140);
            this.drawDiamond(renderer, cx, cy - s * 0.02, s * 0.045, s * 0.06, Color.rgb(255, 240, 200));
        } else if (ch == 4) {
            // Stained glass arch
            this.drawArc(renderer, cx, cy - s * 0.02, s * 0.21, s * 0.034, Color.rgba(aR, aG, aB, 215), 3.14159, 6.28318, 24);
            this.drawLine(renderer, cx - s * 0.21, cy - s * 0.02, cx - s * 0.21, cy + s * 0.28, s * 0.028, Color.rgba(aR, aG, aB, 200));
            this.drawLine(renderer, cx + s * 0.21, cy - s * 0.02, cx + s * 0.21, cy + s * 0.28, s * 0.028, Color.rgba(aR, aG, aB, 200));
            this.fillRound(renderer, cx - s * 0.26, cy + s * 0.28, s * 0.52, s * 0.065, s * 0.03, bone);
            this.fillCircle(renderer, cx, cy - s * 0.13, s * 0.075, Color.rgba(255, 232, 170, 210));
            this.drawDiamond(renderer, cx, cy + s * 0.03, s * 0.075, s * 0.10, Color.rgba(aR, aG, aB, 220));
            this.drawDiamond(renderer, cx - s * 0.12, cy + s * 0.13, s * 0.055, s * 0.075, Color.rgba(255, 246, 228, 190));
            this.drawDiamond(renderer, cx + s * 0.12, cy + s * 0.13, s * 0.055, s * 0.075, Color.rgba(255, 246, 228, 190));
        } else if (ch == 5) {
            // Music box
            this.fillRound(renderer, cx - s * 0.26, cy - s * 0.06, s * 0.52, s * 0.32, s * 0.05, Color.rgba(tR + 20, tG + 20, tB + 20, 240));
            this.strokeRound(renderer, cx - s * 0.26, cy - s * 0.06, s * 0.52, s * 0.32, s * 0.05, 1.8, Color.rgba(aR, aG, aB, 220));
            this.fillRound(renderer, cx - s * 0.26, cy - s * 0.14, s * 0.52, s * 0.075, s * 0.03, bone);
            this.fillRound(renderer, cx - s * 0.30, cy + s * 0.25, s * 0.60, s * 0.05, s * 0.02, bone);
            this.drawLine(renderer, cx + s * 0.26, cy + s * 0.06, cx + s * 0.36, cy + s * 0.06, s * 0.024, Color.rgba(aR, aG, aB, 230));
            this.strokeCircle(renderer, cx + s * 0.36, cy + s * 0.02, s * 0.035, s * 0.018, Color.rgba(aR, aG, aB, 230));
            // notes
            this.fillCircle(renderer, cx - s * 0.10, cy - s * 0.24, s * 0.035, Color.rgb(255, 236, 190));
            this.drawLine(renderer, cx - s * 0.07, cy - s * 0.24, cx - s * 0.07, cy - s * 0.34, s * 0.02, Color.rgb(255, 236, 190));
            this.drawLine(renderer, cx - s * 0.07, cy - s * 0.34, cx + s * 0.02, cy - s * 0.31, s * 0.02, Color.rgb(255, 236, 190));
            this.fillCircle(renderer, cx + s * 0.10, cy - s * 0.29, s * 0.028, Color.rgba(aR, aG, aB, 220));
            this.drawLine(renderer, cx + s * 0.122, cy - s * 0.29, cx + s * 0.122, cy - s * 0.38, s * 0.018, Color.rgba(aR, aG, aB, 220));
        } else if (ch == 6) {
            // Orrery
            this.glowCircle(renderer, cx, cy, s * 0.13, 255, 220, 150, 150);
            this.fillCircle(renderer, cx, cy, s * 0.085, Color.rgb(255, 220, 150));
            this.strokeEllipse(renderer, cx, cy, s * 0.32, s * 0.14, s * 0.016, Color.rgba(aR, aG, aB, 200));
            this.strokeEllipse(renderer, cx, cy, s * 0.25, s * 0.29, s * 0.014, Color.rgba(aR, aG, aB, 170));
            this.strokeEllipse(renderer, cx, cy, s * 0.15, s * 0.36, s * 0.012, Color.rgba(246, 238, 220, 150));
            this.fillCircle(renderer, cx + s * 0.32, cy, s * 0.045, bone);
            this.fillCircle(renderer, cx - s * 0.15, cy - s * 0.26, s * 0.04, Color.rgba(aR, aG, aB, 230));
            this.fillCircle(renderer, cx + s * 0.06, cy + s * 0.33, s * 0.032, Color.rgb(255, 236, 190));
        } else if (ch == 7) {
            // Gramophone
            this.fillRound(renderer, cx - s * 0.24, cy + s * 0.14, s * 0.48, s * 0.12, s * 0.04, bone);
            this.fillEllipse(renderer, cx - s * 0.02, cy + s * 0.16, s * 0.16, s * 0.04, Color.rgb(40, 26, 20));
            this.fillTri(renderer, cx + s * 0.06, cy + s * 0.12, cx + s * 0.32, cy - s * 0.28, cx + s * 0.34, cy - s * 0.02, Color.rgba(aR, aG, aB, 235));
            this.fillEllipse(renderer, cx + s * 0.32, cy - s * 0.18, s * 0.07, s * 0.15, Color.rgba(aR, aG, aB, 210));
            this.strokeEllipse(renderer, cx + s * 0.32, cy - s * 0.18, s * 0.07, s * 0.15, 1.6, bone);
            this.drawArc(renderer, cx + s * 0.37, cy - s * 0.22, s * 0.12, s * 0.014, Color.rgba(255, 238, 200, 150), -0.7, 0.5, 12);
            this.drawArc(renderer, cx + s * 0.37, cy - s * 0.18, s * 0.17, s * 0.012, Color.rgba(255, 238, 200, 110), -0.7, 0.5, 12);
        } else if (ch == 8) {
            // Lantern
            this.drawArc(renderer, cx, cy - s * 0.24, s * 0.14, s * 0.026, Color.rgba(aR, aG, aB, 220), 3.14159, 6.28318, 18);
            this.fillRound(renderer, cx - s * 0.18, cy - s * 0.23, s * 0.36, s * 0.06, s * 0.025, bone);
            this.fillRound(renderer, cx - s * 0.16, cy - s * 0.17, s * 0.32, s * 0.36, s * 0.05, Color.rgba(tR + 18, tG + 12, tB + 8, 230));
            this.strokeRound(renderer, cx - s * 0.16, cy - s * 0.17, s * 0.32, s * 0.36, s * 0.05, 2.0, Color.rgba(aR, aG, aB, 220));
            this.fillRound(renderer, cx - s * 0.20, cy + s * 0.19, s * 0.40, s * 0.065, s * 0.025, bone);
            this.glowCircle(renderer, cx, cy, s * 0.20, 255, 214, 140, 150);
            this.fillEllipse(renderer, cx, cy + s * 0.02, s * 0.05, s * 0.10, Color.rgb(255, 226, 160));
            this.fillCircle(renderer, cx, cy + s * 0.04, s * 0.028, Color.rgb(255, 248, 224));
            this.drawLine(renderer, cx - s * 0.16, cy - s * 0.17, cx - s * 0.16, cy + s * 0.19, s * 0.018, bone);
            this.drawLine(renderer, cx + s * 0.16, cy - s * 0.17, cx + s * 0.16, cy + s * 0.19, s * 0.018, bone);
        } else if (ch == 9) {
            // Antique mirror
            this.strokeEllipse(renderer, cx, cy - s * 0.02, s * 0.21, s * 0.28, s * 0.035, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.fillEllipse(renderer, cx, cy - s * 0.02, s * 0.19, s * 0.26, Color.rgba(tR + 18, tG + 22, tB + 26, 235));
            this.fillEllipse(renderer, cx - s * 0.06, cy - s * 0.10, s * 0.07, s * 0.13, Color.rgba(246, 240, 228, 120));
            this.fillRound(renderer, cx - s * 0.035, cy + s * 0.25, s * 0.07, s * 0.10, s * 0.02, bone);
            this.fillEllipse(renderer, cx, cy + s * 0.35, s * 0.15, s * 0.04, bone);
            this.drawDiamond(renderer, cx, cy - s * 0.36, s * 0.045, s * 0.065, Color.rgb(255, 230, 170));
        } else if (ch == 10) {
            // Bell
            this.strokeCircle(renderer, cx, cy - s * 0.30, s * 0.045, s * 0.02, Color.rgba(aR, aG, aB, 230));
            this.fillEllipse(renderer, cx, cy - s * 0.02, s * 0.20, s * 0.21, Color.rgba(aR, aG, aB, 225));
            this.fillRound(renderer, cx - s * 0.25, cy - s * 0.02, s * 0.50, s * 0.16, s * 0.07, Color.rgba(aR, aG, aB, 235));
            this.fillEllipse(renderer, cx, cy + s * 0.12, s * 0.25, s * 0.055, bone);
            this.fillCircle(renderer, cx, cy + s * 0.19, s * 0.05, Color.rgb(255, 232, 170));
            this.drawLine(renderer, cx - s * 0.20, cy - s * 0.02, cx + s * 0.20, cy - s * 0.02, s * 0.024, Color.rgba(246, 238, 220, 180));
            this.drawArc(renderer, cx, cy + s * 0.02, s * 0.32, s * 0.018, Color.rgba(255, 238, 200, 140), 0.5, 1.2, 10);
            this.drawArc(renderer, cx, cy + s * 0.02, s * 0.32, s * 0.018, Color.rgba(255, 238, 200, 140), 1.94, 2.64, 10);
        } else {
            // Hourglass
            this.fillRound(renderer, cx - s * 0.20, cy - s * 0.31, s * 0.40, s * 0.055, s * 0.02, bone);
            this.fillRound(renderer, cx - s * 0.20, cy + s * 0.255, s * 0.40, s * 0.055, s * 0.02, bone);
            this.fillTri(renderer, cx - s * 0.15, cy - s * 0.26, cx + s * 0.15, cy - s * 0.26, cx, cy, Color.rgba(tR + 26, tG + 22, tB + 14, 220));
            this.fillTri(renderer, cx - s * 0.15, cy + s * 0.255, cx + s * 0.15, cy + s * 0.255, cx, cy, Color.rgba(tR + 26, tG + 22, tB + 14, 220));
            this.strokeCircleTip(renderer, cx, cy, s * 0.15, s * 0.026, Color.rgba(aR, aG, aB, 220));
            this.fillTri(renderer, cx - s * 0.11, cy - s * 0.23, cx + s * 0.11, cy - s * 0.23, cx, cy - s * 0.07, Color.rgba(aR, aG, aB, 225));
            this.fillTri(renderer, cx - s * 0.10, cy + s * 0.245, cx + s * 0.10, cy + s * 0.245, cx, cy + s * 0.13, Color.rgba(aR, aG, aB, 200));
            this.drawLine(renderer, cx, cy - s * 0.06, cx, cy + s * 0.10, s * 0.018, Color.rgba(255, 240, 200, 200));
            this.drawLine(renderer, cx - s * 0.16, cy - s * 0.26, cx - s * 0.16, cy + s * 0.26, s * 0.02, Color.rgba(aR, aG, aB, 190));
            this.drawLine(renderer, cx + s * 0.16, cy - s * 0.26, cx + s * 0.16, cy + s * 0.26, s * 0.02, Color.rgba(aR, aG, aB, 190));
        }

        this.drawArtFinish(renderer, x, y, w, h, rad, s, idx * 11 + 5, aR, aG, aB);
    }

    private strokeCircleTip(renderer: Renderer, cx: f64, cy: f64, r: f64, w: f64, col: Color): void {
        this.drawArc(renderer, cx, cy, r, w, col, -0.55, 0.55, 12);
        this.drawArc(renderer, cx, cy, r, w, col, 2.59, 3.69, 12);
    }

    // Procedural curio art: 8 motifs x 12-color palette derived from index.
    private drawCurioArt(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, idx: i32): void {
        let s = w < h ? w : h;
        if (s <= 2.0) { return; }
        let cx = x + w * 0.5;
        let cy = y + h * 0.5;
        let ch = (idx * 5 + 3) % 12;
        if (ch < 0) { ch = 0; }
        let tR = CHAP_TOP_R[ch]; let tG = CHAP_TOP_G[ch]; let tB = CHAP_TOP_B[ch];
        let bR = CHAP_BOT_R[ch]; let bG = CHAP_BOT_G[ch]; let bB = CHAP_BOT_B[ch];
        let aR = CHAP_ACC_R[ch]; let aG = CHAP_ACC_G[ch]; let aB = CHAP_ACC_B[ch];
        let bone = Color.rgba(246, 238, 220, 230);
        let dk = Color.rgba(26, 18, 14, 235);
        let rad = s * 0.09;
        this.fillRoundGrad(renderer, x, y, w, h, rad, Color.rgb(tR, tG, tB), Color.rgb(bR, bG, bB));
        this.glowCircle(renderer, cx, cy, s * 0.44, aR, aG, aB, 75);
        this.drawArtSpecks(renderer, x + s * 0.05, y + s * 0.05, w - s * 0.10, h - s * 0.10, idx * 3 + 7, s * 0.012, Color.rgba(246, 238, 220, 108));
        this.dashedArc(renderer, cx, cy, s * 0.41, 1.4, Color.rgba(aR, aG, aB, 104), 0.0, 6.2831853, 18);
        this.strokeEllipse(renderer, cx, cy + s * 0.335, s * 0.26, s * 0.05, 1.1, Color.rgba(aR, aG, aB, 86));
        this.fillCircle(renderer, cx, cy + s * 0.345, s * 0.30, Color.rgba(6, 5, 4, 56));
        this.fillCircle(renderer, cx, cy, s * 0.33, Color.rgba(12, 9, 8, 110));
        this.strokeCircle(renderer, cx, cy, s * 0.33, 1.4, Color.rgba(aR, aG, aB, 110));
        let m = idx % 8;
        if (m < 0) { m = 0; }

        if (m == 0) {
            // Vial
            this.fillRound(renderer, cx - s * 0.055, cy - s * 0.28, s * 0.11, s * 0.11, s * 0.025, bone);
            this.fillRound(renderer, cx - s * 0.032, cy - s * 0.18, s * 0.064, s * 0.06, s * 0.015, Color.rgba(aR, aG, aB, 210));
            this.fillEllipse(renderer, cx, cy + s * 0.05, s * 0.13, s * 0.16, Color.rgba(246, 238, 220, 210));
            this.fillEllipse(renderer, cx, cy + s * 0.10, s * 0.095, s * 0.09, Color.rgba(aR, aG, aB, 225));
            this.glowCircle(renderer, cx, cy + s * 0.10, s * 0.14, aR, aG, aB, 130);
            this.fillCircle(renderer, cx - s * 0.05, cy + s * 0.05, s * 0.022, Color.rgba(255, 250, 238, 200));
        } else if (m == 1) {
            // Key
            this.strokeCircle(renderer, cx, cy - s * 0.17, s * 0.075, s * 0.045, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.drawLine(renderer, cx, cy - s * 0.095, cx, cy + s * 0.23, s * 0.045, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.drawLine(renderer, cx, cy + s * 0.13, cx + s * 0.09, cy + s * 0.13, s * 0.04, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.drawLine(renderer, cx, cy + s * 0.20, cx + s * 0.07, cy + s * 0.20, s * 0.04, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.glowCircle(renderer, cx, cy - s * 0.17, s * 0.16, C_GOLD_R, C_GOLD_G, C_GOLD_B, 80);
        } else if (m == 2) {
            // Feather quill
            this.drawArc(renderer, cx + s * 0.03, cy + s * 0.02, s * 0.24, s * 0.13, Color.rgba(aR, aG, aB, 225), 3.35, 5.35, 18);
            this.drawLine(renderer, cx - s * 0.07, cy + s * 0.25, cx + s * 0.11, cy - s * 0.25, s * 0.028, bone);
            for (let i = 0; i < 5; i++) {
                let t = <f64>i / 4.0;
                let px = cx - s * 0.04 + t * s * 0.14;
                let py = cy + s * 0.12 - t * s * 0.34;
                this.drawLine(renderer, px, py, px - s * 0.09, py - s * 0.03, s * 0.022, Color.rgba(246, 238, 220, 200));
                this.drawLine(renderer, px, py, px + s * 0.07, py - s * 0.065, s * 0.02, Color.rgba(aR, aG, aB, 190));
            }
        } else if (m == 3) {
            // Crystal
            this.glowCircle(renderer, cx, cy, s * 0.25, aR, aG, aB, 120);
            this.fillPoly4(renderer, cx, cy - s * 0.27, cx + s * 0.13, cy - s * 0.03, cx, cy + s * 0.26, cx - s * 0.13, cy - s * 0.03, Color.rgba(246, 238, 220, 215));
            this.fillPoly4(renderer, cx, cy - s * 0.27, cx + s * 0.13, cy - s * 0.03, cx + s * 0.04, cy - s * 0.01, cx + s * 0.04, cy - s * 0.21, Color.rgba(aR, aG, aB, 225));
            this.drawLine(renderer, cx, cy - s * 0.27, cx, cy + s * 0.26, s * 0.014, Color.rgba(aR, aG, aB, 200));
            this.drawLine(renderer, cx - s * 0.13, cy - s * 0.03, cx + s * 0.13, cy - s * 0.03, s * 0.014, Color.rgba(aR, aG, aB, 200));
        } else if (m == 4) {
            // Medallion coin
            this.fillCircle(renderer, cx, cy, s * 0.22, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.strokeCircle(renderer, cx, cy, s * 0.17, s * 0.02, Color.rgba(90, 58, 20, 200));
            this.drawStar(renderer, cx, cy, s * 0.105, Color.rgba(90, 58, 20, 220), true);
            this.drawDiamond(renderer, cx - s * 0.23, cy, s * 0.03, s * 0.05, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.drawDiamond(renderer, cx + s * 0.23, cy, s * 0.03, s * 0.05, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
        } else if (m == 5) {
            // Bell
            this.fillEllipse(renderer, cx, cy - s * 0.02, s * 0.17, s * 0.17, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.fillRound(renderer, cx - s * 0.20, cy - s * 0.02, s * 0.40, s * 0.12, s * 0.055, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.strokeCircle(renderer, cx, cy - s * 0.20, s * 0.04, s * 0.018, Color.rgba(255, 226, 170, 220));
            this.fillCircle(renderer, cx, cy + s * 0.13, s * 0.045, Color.rgb(255, 226, 170));
            this.drawLine(renderer, cx - s * 0.16, cy - s * 0.02, cx + s * 0.16, cy - s * 0.02, s * 0.022, Color.rgba(90, 58, 20, 170));
        } else if (m == 6) {
            // Eye charm
            this.fillEllipse(renderer, cx, cy, s * 0.22, s * 0.115, Color.rgba(246, 238, 220, 225));
            this.strokeEllipse(renderer, cx, cy, s * 0.22, s * 0.115, s * 0.022, Color.rgba(aR, aG, aB, 235));
            this.fillCircle(renderer, cx, cy, s * 0.08, Color.rgba(aR, aG, aB, 235));
            this.fillCircle(renderer, cx, cy, s * 0.036, dk);
            this.fillCircle(renderer, cx - s * 0.02, cy - s * 0.02, s * 0.014, Color.rgba(255, 250, 238, 230));
            for (let i = 0; i < 5; i++) {
                let a = -2.4 + <f64>i * 0.5;
                this.drawLine(renderer, cx + Math.cos(a) * s * 0.20, cy - s * 0.12 + Math.sin(a) * s * 0.08, cx + Math.cos(a) * s * 0.25, cy - s * 0.16 + Math.sin(a) * s * 0.10, s * 0.018, Color.rgba(246, 238, 220, 200));
            }
        } else {
            // Ring with gem
            this.drawArc(renderer, cx, cy + s * 0.06, s * 0.17, s * 0.06, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 0.85, 5.43, 26);
            this.drawDiamond(renderer, cx, cy - s * 0.17, s * 0.065, s * 0.08, Color.rgba(aR, aG, aB, 240));
            this.drawDiamond(renderer, cx, cy - s * 0.17, s * 0.032, s * 0.04, Color.rgba(255, 250, 238, 220));
            this.glowCircle(renderer, cx, cy - s * 0.17, s * 0.12, 255, 236, 190, 110);
        }

        this.drawArtFinish(renderer, x, y, w, h, rad, s, idx * 13 + 9, aR, aG, aB);
    }

    // ---- collection lookups + cards

    private albumItemCount(tab: i32): i32 {
        if (tab == 0) { return PHOTO_COUNT; }
        if (tab == 1) { return CENTERPIECE_COUNT; }
        if (tab == 2) { return CURIO_COUNT; }
        return ACH_COUNT;
    }

    private albumPerPage(tab: i32): i32 {
        if (tab < 0 || tab > 3) { return 1; }
        let p = this.albCols[tab] * this.albRows[tab];
        if (p < 1) { return 1; }
        return p;
    }

    private albumItemUnlocked(tab: i32, idx: i32): bool {
        if (tab == 0) { return photoUnlockedFor(this.colChapStars, idx); }
        if (tab == 1) { return centerpieceUnlockedFor(this.colChapCleared, idx); }
        if (tab == 2) { return curioUnlockedFor(this.colStats, idx); }
        return achUnlockedFor(this.colStats, idx);
    }

    private albumCur(tab: i32, idx: i32): i32 {
        if (tab == 0) {
            let ch = idx / 5;
            if (ch < 0) { ch = 0; }
            if (ch > 11) { ch = 11; }
            let slot = idx % 5;
            if (slot < 0) { slot = 0; }
            if (slot > 4) { slot = 4; }
            let v = this.colChapStars[ch];
            let m = PHOTO_STAR_MIN[slot];
            if (v > m) { v = m; }
            if (v < 0) { v = 0; }
            return v;
        }
        if (tab == 1) {
            if (idx < 0 || idx > 11) { return 0; }
            let v = this.colChapCleared[idx];
            if (v > 25) { v = 25; }
            if (v < 0) { v = 0; }
            return v;
        }
        if (tab == 2) { return curioProgressFor(this.colStats, idx); }
        return achProgressFor(this.colStats, idx);
    }

    private albumMax(tab: i32, idx: i32): i32 {
        if (tab == 0) {
            let slot = idx % 5;
            if (slot < 0) { slot = 0; }
            return PHOTO_STAR_MIN[slot];
        }
        if (tab == 1) { return 25; }
        if (tab == 2) { return CURIO_THRESHOLD[idx]; }
        return ACH_THRESHOLD[idx];
    }

    private albumReq(tab: i32, idx: i32): string {
        if (tab == 0) {
            let ch = idx / 5;
            if (ch < 0) { ch = 0; }
            if (ch > 11) { ch = 11; }
            let slot = idx % 5;
            if (slot < 0) { slot = 0; }
            return "Reach " + PHOTO_STAR_MIN[slot].toString() + " stars in Chapter " + romanNum(ch + 1);
        }
        if (tab == 1) {
            let ch = idx;
            if (ch < 0) { ch = 0; }
            if (ch > 11) { ch = 11; }
            return "Clear all 25 levels of Chapter " + romanNum(ch + 1);
        }
        if (tab == 2) {
            return statRequirement(CURIO_STAT[idx], CURIO_THRESHOLD[idx]);
        }
        return statRequirement(ACH_STAT[idx], ACH_THRESHOLD[idx]);
    }

    private albumHint1(tab: i32, idx: i32): string {
        if (tab == 0) {
            let slot = idx % 5;
            if (slot < 0) { slot = 0; }
            return "EARN " + PHOTO_STAR_MIN[slot].toString() + " STARS";
        }
        if (tab == 1) { return "CLEAR ALL 25 LEVELS"; }
        let st = CURIO_STAT[idx];
        if (st < 0 || st >= 20) { st = 0; }
        return STAT_LABELS[st];
    }

    private albumHint2(tab: i32, idx: i32): string {
        if (tab == 0) {
            let ch = idx / 5;
            if (ch < 0) { ch = 0; }
            if (ch > 11) { ch = 11; }
            return "IN CHAPTER " + romanNum(ch + 1);
        }
        if (tab == 1) {
            let ch = idx;
            if (ch < 0) { ch = 0; }
            if (ch > 11) { ch = 11; }
            return "OF CHAPTER " + romanNum(ch + 1);
        }
        return this.albumCur(tab, idx).toString() + " / " + this.albumMax(tab, idx).toString();
    }

    private drawLockedCard(renderer: Renderer, time: f64, x: f64, y: f64, w: f64, h: f64, h1: string, h2: string, hov: f64 = 0.0): void {
        let p = this.portrait;
        let c = this.compact;
        let rad = 14.0;
        this.fillRound(renderer, x, y + 4.0, w, h, rad, Color.rgba(0, 0, 0, 72));
        this.fillRoundGradStops(renderer, x, y, w, h, rad, [
            GradientStop(0.0, Color.rgba(24, 20, 17, 244)),
            GradientStop(0.55, Color.rgba(15, 12, 10, 246)),
            GradientStop(1.0, Color.rgba(9, 7, 6, 250)),
        ]);
        this.fillRoundGradStops(renderer, x + 2.0, y + 2.0, w - 4.0, h * 0.30, rad - 2.0, [
            GradientStop(0.0, Color.rgba(236, 224, 204, 12)),
            GradientStop(1.0, Color.rgba(236, 224, 204, 0)),
        ]);
        this.strokeRound(renderer, x + 0.8, y + 0.8, w - 1.6, h - 1.6, rad, 1.3, Color.rgba(190, 176, 154, clampA(56.0 + 40.0 * hov)));
        this.strokeRound(renderer, x + 5.0, y + 5.0, w - 10.0, h - 10.0, rad - 3.6, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, clampA(14.0 + 10.0 * hov)));
        let mn = w < h ? w : h;
        this.drawCornerMarks(renderer, x, y, w, h, mn * 0.055, Color.rgba(190, 178, 158, clampA(36.0 + 24.0 * hov)), mn * 0.045);
        let r = mn * 0.185;
        let gl = this.lblCardHint;
        if (gl == null) { return; }
        let maxW = w - 26.0;
        let n1 = this.wrapInto(gl, h1, maxW, 1, this.wrapA);
        let n2 = this.wrapInto(gl, h2, maxW, 1, this.wrapB);
        let lh = this.textH(gl) * 1.42;
        let blockH = (n1 + n2) * lh;
        let totalH = r * 2.0 + 16.0 + blockH;
        let top = y + (h - totalH) * 0.5;
        let scy = top + r;
        this.drawLockSeal(renderer, x + w * 0.5, scy, r, time);
        let hy = scy + r + 16.0;
        if (n1 > 0) {
            gl.set(this.wrapA[0]);
            this.drawFit(renderer, gl, x + w * 0.5, hy, Color.rgba(228, 190, 126, 196), 1, 1.0, maxW, false);
        }
        if (n2 > 0) {
            gl.set(this.wrapB[0]);
            this.drawFit(renderer, gl, x + w * 0.5, hy + lh, Color.rgba(200, 188, 168, 168), 1, 1.0, maxW, false);
        }
    }

    private drawCollectionCard(renderer: Renderer, time: f64, x: f64, y: f64, w: f64, h: f64, tab: i32, idx: i32, unlocked: bool, hov: f64 = 0.0): void {
        if (!unlocked) {
            this.drawLockedCard(renderer, time, x, y, w, h, this.albumHint1(tab, idx), this.albumHint2(tab, idx), hov);
            return;
        }
        let p = this.portrait;
        let c = this.compact;
        let rad = 14.0;
        let y0 = y - 2.2 * hov;
        let cx = x + w * 0.5;
        if (hov > 0.01) {
            this.glowCircle(renderer, cx, y0 + h * 0.5, w * 0.58, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(30.0 * hov));
        }
        this.fillRound(renderer, x, y0 + 4.0, w, h, rad, Color.rgba(0, 0, 0, 88));
        this.fillRoundGradStops(renderer, x, y0, w, h, rad, [
            GradientStop(0.0, Color.rgba(36, 28, 20, 246)),
            GradientStop(0.5, Color.rgba(22, 17, 13, 248)),
            GradientStop(1.0, Color.rgba(12, 9, 8, 250)),
        ]);
        this.fillRoundGradStops(renderer, x + 2.0, y0 + 2.0, w - 4.0, h * 0.32, rad - 2.0, [
            GradientStop(0.0, Color.rgba(255, 236, 200, 18)),
            GradientStop(1.0, Color.rgba(255, 236, 200, 0)),
        ]);
        this.strokeRound(renderer, x + 0.8, y0 + 0.8, w - 1.6, h - 1.6, rad, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(118.0 + 96.0 * hov)));
        this.strokeRound(renderer, x + 4.6, y0 + 4.6, w - 9.2, h - 9.2, rad - 3.2, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, clampA(18.0 + 14.0 * hov)));

        let name = "";
        let flavor = "";
        if (tab == 0) { name = PHOTO_NAMES[idx]; flavor = PHOTO_FLAVOR[idx]; }
        else if (tab == 1) { name = CENTERPIECE_NAMES[idx]; flavor = CENTERPIECE_FLAVOR[idx]; }
        else { name = CURIO_NAMES[idx]; flavor = CURIO_FLAVOR[idx]; }

        let nl = this.lblCardName;
        let fl = this.lblCardFlavor;
        if (nl == null || fl == null) { return; }
        let pd = p ? 8.0 : (c ? 10.0 : 9.0);
        let innerW = w - pd * 2.0;
        let nTh = this.textH(nl);
        let fTh = this.textH(fl);
        let nLH = nTh * 1.08;
        let fLH = fTh * 1.34;
        let nameLines = this.wrapInto(nl, name, innerW, 2, this.wrapA);
        let flavorLines = this.wrapInto(fl, flavor, innerW, 3, this.wrapB);
        let gapA = p ? 6.0 : (c ? 8.0 : 7.0);
        let gapB = p ? 2.0 : (c ? 4.0 : 3.0);
        let botExtra = p ? 10.0 : (c ? 14.0 : 12.0);
        let artH = h - pd * 2.0 - botExtra - gapA - <f64>nameLines * nLH - gapB - <f64>flavorLines * fLH;
        if (artH < h * 0.32 && flavorLines > 2) {
            flavorLines = this.wrapInto(fl, flavor, innerW, 2, this.wrapB);
            artH = h - pd * 2.0 - botExtra - gapA - <f64>nameLines * nLH - gapB - <f64>flavorLines * fLH;
        }
        let minArt = h * 0.28;
        if (artH < minArt) { artH = minArt; }
        if (hov > 0.02) {
            let u = time * 0.32 - Math.floor(time * 0.32);
            let sw = w * 0.26;
            if (sw > 180.0) { sw = 180.0; }
            let sxc = x + 16.0 + sw * 0.5 + u * (w - 32.0 - sw);
            this.fillRoundGradHStops(renderer, sxc - sw * 0.5, y0 + 2.0, sw, h * 0.11, h * 0.055, [
                GradientStop(0.0, Color.rgba(255, 246, 224, 0)),
                GradientStop(0.5, Color.rgba(255, 246, 224, clampA(26.0 * hov))),
                GradientStop(1.0, Color.rgba(255, 246, 224, 0)),
            ]);
        }
        let ax = x + pd;
        let ay = y0 + pd;
        let aw = w - pd * 2.0;
        if (tab == 0) { this.drawPhotoArt(renderer, ax, ay, aw, artH, idx); }
        else if (tab == 1) { this.drawCenterpieceArt(renderer, ax, ay, aw, artH, idx); }
        else { this.drawCurioArt(renderer, ax, ay, aw, artH, idx); }

        let tx = x + pd;
        let ty = ay + artH + gapA;
        let nameCol = hov > 0.05 ? Color.rgb(255, 232, 190) : Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B);
        this.drawWrappedLines(renderer, nl, this.wrapA, nameLines, tx, ty, nLH, nameCol, 0, false);
        let fy = ty + <f64>nameLines * nLH + gapB;
        this.drawWrappedLines(renderer, fl, this.wrapB, flavorLines, tx, fy, fLH, Color.rgba(C_PARCH_R, C_PARCH_G, C_PARCH_B, 172), 0, false);
    }

    private drawHonorsRow(renderer: Renderer, time: f64, x: f64, y: f64, w: f64, h: f64, idx: i32, unlocked: bool, hov: f64 = 0.0): void {
        let p = this.portrait;
        let c = this.compact;
        let rad = 14.0;
        let y0 = y - 1.8 * hov;
        if (hov > 0.01) {
            this.glowCircle(renderer, x + w * 0.5, y0 + h * 0.5, w * 0.45, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(24.0 * hov));
        }
        this.fillRound(renderer, x, y0 + 3.0, w, h, rad, Color.rgba(0, 0, 0, 72));
        if (unlocked) {
            this.fillRoundGradStops(renderer, x, y0, w, h, rad, [
                GradientStop(0.0, Color.rgba(36, 28, 20, 246)),
                GradientStop(0.55, Color.rgba(22, 17, 13, 248)),
                GradientStop(1.0, Color.rgba(12, 9, 8, 250)),
            ]);
            this.fillRoundGradStops(renderer, x + 2.0, y0 + 2.0, w - 4.0, h * 0.40, rad - 2.0, [
                GradientStop(0.0, Color.rgba(255, 236, 200, 16)),
                GradientStop(1.0, Color.rgba(255, 236, 200, 0)),
            ]);
            this.strokeRound(renderer, x + 0.8, y0 + 0.8, w - 1.6, h - 1.6, rad, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(124.0 + 92.0 * hov)));
            this.strokeRound(renderer, x + 4.6, y0 + 4.6, w - 9.2, h - 9.2, rad - 3.2, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, clampA(18.0 + 14.0 * hov)));
        } else {
            this.fillRoundGradStops(renderer, x, y0, w, h, rad, [
                GradientStop(0.0, Color.rgba(22, 18, 15, 242)),
                GradientStop(1.0, Color.rgba(11, 9, 8, 248)),
            ]);
            this.strokeRound(renderer, x + 0.8, y0 + 0.8, w - 1.6, h - 1.6, rad, 1.3, Color.rgba(190, 176, 154, 54));
            this.strokeRound(renderer, x + 4.6, y0 + 4.6, w - 9.2, h - 9.2, rad - 3.2, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 12));
        }
        let pd = p ? 14.0 : (c ? 14.0 : 12.0);
        let dia = h - pd * 2.0;
        if (dia > 130.0) { dia = 130.0; }
        let icx = x + pd + dia * 0.5;
        let icy = y0 + h * 0.5;
        this.drawHonorSeal(renderer, icx, icy, dia * 0.36, unlocked, time, idx);
        let tx = x + pd + dia + (p ? 20.0 : (c ? 18.0 : 16.0));
        let rightW = w - (tx - x) - pd;
        if (rightW < 40.0) { rightW = 40.0; }

        let nl = this.lblHonorName;
        let dl = this.lblHonorDesc;
        let vl = this.lblHonorVal;
        if (nl == null || dl == null || vl == null) { return; }
        let nameCol = unlocked ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgba(220, 208, 188, 156);
        let descCol = unlocked ? Color.rgba(232, 220, 200, 188) : Color.rgba(206, 194, 176, 116);
        let nTh = this.textH(nl);
        let dTh = this.textH(dl);
        let nLH = nTh * 1.08;
        let dLH = dTh * 1.34;
        let nameLines = this.wrapInto(nl, ACH_NAMES[idx], rightW, 1, this.wrapA);
        let descLines = this.wrapInto(dl, ACH_DESC[idx], rightW, 2, this.wrapB);
        let ny = y0 + pd;
        this.drawWrappedLines(renderer, nl, this.wrapA, nameLines, tx, ny, nLH, nameCol, 0, false);
        let dy = ny + <f64>nameLines * nLH + 3.0;
        this.drawWrappedLines(renderer, dl, this.wrapB, descLines, tx, dy, dLH, descCol, 0, false);

        let cur = this.albumCur(3, idx);
        let maxV = this.albumMax(3, idx);
        let frac = maxV > 0 ? clampD(<f64>cur / <f64>maxV, 0.0, 1.0) : 0.0;
        vl.set(cur.toString() + " / " + maxV.toString());
        let valW = vl.tw;
        let barW = rightW - valW - 14.0;
        if (barW < 60.0) { barW = 60.0; }
        let barH = p ? 7.0 : (c ? 8.0 : 6.0);
        let barY = y0 + h - pd - 12.0;
        this.fillRound(renderer, tx, barY - 1.2, barW + 2.4, barH + 2.4, (barH + 2.4) * 0.5, Color.rgba(6, 5, 4, 150));
        this.fillRound(renderer, tx, barY, barW, barH, barH * 0.5, Color.rgba(240, 228, 208, 28));
        if (frac > 0.001) {
            let fw = barW * frac;
            if (fw < barH) { fw = barH; }
            if (unlocked) {
                this.fillRoundGradHStops(renderer, tx, barY, fw, barH, barH * 0.5, [
                    GradientStop(0.0, Color.rgba(170, 122, 58, 255)),
                    GradientStop(1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 255)),
                ]);
            } else {
                this.fillRound(renderer, tx, barY, fw, barH, barH * 0.5, Color.rgba(162, 138, 104, 178));
            }
        }
        let vlx = tx + barW + 14.0;
        this.drawLabel(renderer, vl, vlx, barY + barH * 0.5 - vl.th * 0.5, unlocked ? Color.rgb(242, 216, 160) : Color.rgba(200, 188, 168, 146), 0, 1.0, 1.0, false);
    }

    // ---- play HUD: top bar, emitters, lead rings, banners, tutorial

    // Premium life indicator: brass reliquary socket holding a molten-ember glass pip.
    // A lost life (lit -> 0) cools to a charred ash socket with drifting smoke.
    private drawLifePip(renderer: Renderer, cx: f64, cy: f64, s: f64, lit: f64, time: f64): void {
        let litNow = clampD(lit, 0.0, 1.0);
        let dead = clampD(1.0 - litNow, 0.0, 1.0);
        let R = 19.0 * s;
        let ph = cx * 0.031;
        let flick = 0.86 + 0.14 * Math.sin(time * 6.6 + ph * 9.0) + 0.05 * Math.sin(time * 11.3 + ph * 17.0);
        let litF = litNow * flick;
        // warm living halo
        if (litF > 0.02) {
            this.glowCircle(renderer, cx, cy, R * 3.6 * (0.72 + 0.28 * litF), 255, 168, 84, clampA(104.0 * litF));
            this.glowCircle(renderer, cx, cy, R * 1.95, 255, 214, 148, clampA(128.0 * litF));
        }
        // seat shadow + turned brass bezel (layered rings, no subpixel detail)
        this.fillEllipse(renderer, cx, cy + R * 0.86, R * 1.16, R * 0.36, Color.rgba(4, 3, 3, 150));
        this.fillCircle(renderer, cx, cy + R * 0.06, R + 5.6, Color.rgba(38, 24, 13, 248));
        this.fillCircle(renderer, cx, cy + R * 0.02, R + 4.2, Color.rgba(112 + <i32>((1.0 - dead) * 34.0), 76 + <i32>((1.0 - dead) * 20.0), 34 + <i32>((1.0 - dead) * 8.0), 250));
        this.fillCircle(renderer, cx, cy - R * 0.02, R + 2.4, Color.rgba(186, 136, 66, 250));
        this.strokeCircle(renderer, cx, cy - R * 0.02, R + 2.4, 1.7, Color.rgba(255, 228, 170, clampA(196.0 - 96.0 * dead)));
        this.strokeCircle(renderer, cx, cy, R + 5.0, 1.4, Color.rgba(30, 18, 10, 220));
        // four filigree claws gripping the glass
        for (let i = 0; i < 4; i++) {
            let a = <f64>i * 1.5707963 + 0.7853982;
            let ca = Math.cos(a);
            let sa = Math.sin(a);
            let kx = cx + ca * (R + 0.8);
            let ky = cy + sa * (R + 0.8);
            this.drawLine(renderer, kx - sa * R * 0.16, ky + ca * R * 0.16, kx + sa * R * 0.16, ky - ca * R * 0.16, 2.6, Color.rgba(255, 220, 154, clampA(200.0 - 110.0 * dead)));
        }
        // dark glass well
        this.fillCircle(renderer, cx, cy, R, Color.rgba(10, 8, 7, 252));
        this.strokeCircle(renderer, cx, cy, R - 0.6, 1.3, Color.rgba(60, 38, 20, 220));
        if (litNow > 0.04) {
            // molten ember glass: deep amber shell, bright molten heart, living flicker
            let breathe = 1.0 + 0.06 * Math.sin(time * 5.2 + ph * 5.0);
            let wob = Math.sin(time * 7.4 + ph * 13.0) * R * 0.05;
            this.glowCircle(renderer, cx + wob * 0.4, cy + R * 0.04, R * 1.08, 255, 124, 44, clampA(190.0 * litNow));
            this.fillCircle(renderer, cx, cy, R * 0.78 * breathe, Color.rgba(126, 44, 16, clampA(248.0 * litNow)));
            this.fillCircle(renderer, cx, cy + R * 0.04, R * 0.60 * breathe, Color.rgba(232, 104, 36, clampA(244.0 * litNow)));
            this.glowCircle(renderer, cx + wob * 0.5, cy - R * 0.10, R * 0.74 * breathe, 255, 206, 118, clampA(224.0 * litNow));
            this.fillCircle(renderer, cx + wob * 0.5, cy - R * 0.10, R * 0.31 * breathe, Color.rgba(255, 240, 198, clampA(246.0 * litNow)));
            // glass dome specular + rim arc
            this.fillEllipse(renderer, cx - R * 0.30, cy - R * 0.40, R * 0.26, R * 0.14, Color.rgba(255, 250, 236, clampA(148.0 * litNow)));
            this.drawArc(renderer, cx, cy, R * 0.86, 1.8, Color.rgba(255, 224, 160, clampA(150.0 * litNow)), 3.55, 5.55, 14);
            // tiny rising ember mote
            let mp = (time * 0.55 + ph * 3.0) - Math.floor(time * 0.55 + ph * 3.0);
            this.glowCircle(renderer, cx + Math.sin(time * 2.0 + ph) * R * 0.22, cy - R * (0.95 + mp * 0.85), R * (0.22 - mp * 0.10), 255, 196, 120, clampA((1.0 - mp) * 150.0 * litNow));
        }
        if (dead > 0.02) {
            // charred ash socket + cooling smoke wisp
            this.fillCircle(renderer, cx, cy, R * 0.94, Color.rgba(24, 22, 21, clampA(236.0 * dead)));
            this.glowCircle(renderer, cx, cy + R * 0.16, R * 0.74, 118, 106, 96, clampA(52.0 * dead));
            this.fillCircle(renderer, cx, cy + R * 0.10, R * 0.44, Color.rgba(38, 33, 29, clampA(230.0 * dead)));
            this.fillCircle(renderer, cx - R * 0.16, cy + R * 0.02, R * 0.14, Color.rgba(156, 144, 128, clampA(120.0 * dead)));
            // cracked ash glint
            this.drawLine(renderer, cx - R * 0.34, cy + R * 0.22, cx + R * 0.18, cy - R * 0.08, 2.0, Color.rgba(146, 132, 114, clampA(126.0 * dead)));
            this.drawLine(renderer, cx + R * 0.04, cy + R * 0.34, cx + R * 0.30, cy - R * 0.24, 1.7, Color.rgba(96, 86, 76, clampA(140.0 * dead)));
            for (let i = 0; i < 3; i++) {
                let u = (time * 0.36 + <f64>i * 0.33 + ph * 2.0) - Math.floor(time * 0.36 + <f64>i * 0.33 + ph * 2.0);
                let sx = cx + Math.sin((u + <f64>i * 0.4) * 5.2 + ph) * R * 0.30 * u;
                let sy = cy - R * (0.55 + u * 1.25);
                this.glowCircle(renderer, sx, sy, R * (0.36 + 0.32 * u), 176, 164, 150, clampA((1.0 - u) * 54.0 * dead));
            }
        }
    }

    private leadMatches(view: PlayView, sim: Sim, j: i32): bool {
        if (sim.state != STATE_PLAYING) { return false; }
        // Wildcards (kind 3) match any vessel; every other kind (normal, veiled,
        // cracked, cursed 4/5/6) matches by hue.
        let l0 = view.lead0;
        if (l0.on) {
            if (l0.kind == 3 || l0.hue == j) { return true; }
        }
        let l1 = view.lead1;
        if (l1.on) {
            if (l1.kind == 3 || l1.hue == j) { return true; }
        }
        return false;
    }

    private drawKeycap(renderer: Renderer, cx: f64, cy: f64, r: f64, num: i32, active: bool, target: bool, dim: bool): void {
        if (target) {
            this.glowCircle(renderer, cx, cy, r * 2.4, C_GOLD_R, C_GOLD_G, C_GOLD_B, 128);
        }
        this.fillCircle(renderer, cx, cy + 1.6, r, Color.rgba(0, 0, 0, 86));
        if (target) {
            this.fillRoundGradStops(renderer, cx - r, cy - r, r * 2.0, r * 2.0, r * 0.46, [
                GradientStop(0.0, Color.rgba(255, 238, 194, 255)),
                GradientStop(0.55, Color.rgba(240, 194, 112, 255)),
                GradientStop(1.0, Color.rgba(190, 140, 66, 255)),
            ]);
            this.strokeRound(renderer, cx - r + 0.6, cy - r + 0.6, r * 2.0 - 1.2, r * 2.0 - 1.2, r * 0.46, 1.4, Color.rgba(255, 246, 214, 232));
            this.strokeRound(renderer, cx - r + 3.0, cy - r + 3.0, r * 2.0 - 6.0, r * 2.0 - 6.0, r * 0.34, 1.0, Color.rgba(110, 72, 24, 74));
        } else {
            this.fillCircle(renderer, cx, cy, r, active ? Color.rgba(18, 13, 10, 228) : Color.rgba(12, 10, 8, 208));
            this.fillEllipse(renderer, cx, cy - r * 0.46, r * 0.62, r * 0.26, Color.rgba(255, 236, 198, active ? 26 : 12));
            this.strokeCircle(renderer, cx, cy, r, active ? 1.6 : 1.2, active ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 194) : Color.rgba(210, 198, 178, 70));
            this.strokeCircle(renderer, cx, cy, r - 3.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, active ? 22 : 10));
        }
        let kh = this.lblKeyHint;
        if (kh != null) {
            kh.set(num.toString());
            let th = kh.th;
            let col = target ? Color.rgb(30, 21, 10) : (active ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgba(220, 206, 184, 108));
            this.drawLabel(renderer, kh, cx, cy - th * 0.5, col, 1, dim ? 0.74 : 1.0, 1.0, false);
        }
    }

    private drawEmitterControls(renderer: Renderer, sim: Sim, time: f64, view: PlayView): void {
        let tut = view.tut;
        for (let j = 0; j < 5; j++) {
            let cx = this.emitterCX[j];
            let cy = this.emitterCY[j];
            let baseR = this.emitRad[j];
            let active = sim.emitterActive(j);
            let pulse = clampD(<f64>sim.pulse[j], 0.0, 1.8);
            let wrong = 0.0;
            if (sim.wrongEmitter == j) { wrong = clampD(<f64>sim.wrongFlash, 0.0, 1.0); }
            let shake = wrong > 0.0 ? Math.sin(time * 74.0 + <f64>j * 0.9) * 6.0 * wrong : 0.0;
            let x = cx + shake;
            let y = cy;

            let target = active && this.leadMatches(view, sim, j);
            let tutTarget = tut.on && ((tut.targets >> j) & 1) != 0;
            let hInt = tut.on ? clampD(tut.hintT, 0.0, 1.0) : 0.0;
            let hintWrong = tut.on && tut.hint == 1 && hInt > 0.0 && tut.hintEmitter == j;
            let hintGood = tutTarget && tut.hint == 2 && hInt > 0.0;
            if (hintWrong) {
                x += Math.sin(time * 66.0 + <f64>j * 1.3) * 6.5 * hInt;
            }
            if (tut.on && tut.pointer == j) {
                x += Math.sin(time * 58.0) * 2.5 * hInt;
            }

            let cr = HUE_R[j];
            let cg = HUE_G[j];
            let cb = HUE_B[j];
            let pulseS = 1.0 + 0.11 * Math.min(pulse, 1.4);
            let r = baseR * pulseS;

            // keycap position on upper-left of the ring
            let kcAng = -2.3561945;
            let kcR = r + 6.0;
            let kcX = x + Math.cos(kcAng) * kcR;
            let kcY = y + Math.sin(kcAng) * kcR;

            if (!active) {
                // dim inactive style: quiet hairline rings, no glow
                this.drawArc(renderer, x, y, r + 6.0, 3.2, Color.rgba(8, 6, 5, 68), 0.0, 6.2831853);
                this.drawArc(renderer, x, y, r + 6.0, 1.4, Color.rgba(220, 208, 188, 56), 0.0, 6.2831853);
                this.drawArc(renderer, x, y, r, 1.2, Color.rgba(cr, cg, cb, 34), 0.0, 6.2831853);
                this.drawKeycap(renderer, kcX, kcY, 12.0, j + 1, false, false, true);
                continue;
            }

            let pl = 0.5 + 0.5 * Math.sin(time * 5.0 + <f64>j * 0.7);
            let targetGlow = target ? pl : 0.0;

            // soft colored halo outside the vessel (center stays clear)
            let haloA = 34.0 + 118.0 * Math.min(pulse, 1.2) + 54.0 * targetGlow;
            this.glowRing(renderer, x, y, r * 0.82, r * 2.05, cr, cg, cb, clampA(haloA));

            // dark contrast under-ring for crispness over the scene
            this.drawArc(renderer, x, y, r + 2.0, 6.0, Color.rgba(8, 6, 5, 108), 0.0, 6.2831853);

            // hue identity ring
            this.drawArc(renderer, x, y, r, 3.0, Color.rgba(cr, cg, cb, clampA(190.0 + 56.0 * targetGlow + 40.0 * pulse)), 0.0, 6.2831853);
            this.drawArc(renderer, x, y, r - 1.5, 1.0, Color.rgba(255, 246, 230, 88), 0.0, 6.2831853);

            // brass/gold rings
            this.drawArc(renderer, x, y, r + 6.0, 3.4, Color.rgba(8, 6, 5, 96), 0.0, 6.2831853);
            this.drawArc(renderer, x, y, r + 6.0, 2.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(156.0 + 58.0 * targetGlow)), 0.0, 6.2831853);
            this.drawArc(renderer, x, y, r + 9.6, 1.0, Color.rgba(255, 236, 196, clampA(70.0 + 50.0 * targetGlow)), 0.0, 6.2831853);

            // inner fine hairline
            this.drawArc(renderer, x, y, r - 6.5, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 52), 0.0, 6.2831853);

            // small diagonal ticks on the gold ring
            let tickRot = target ? time * 0.9 + <f64>j * 0.4 : <f64>j * 0.4;
            for (let i = 0; i < 4; i++) {
                let a = tickRot + 0.7853982 + <f64>i * 1.5707963;
                let ca = Math.cos(a);
                let sa = Math.sin(a);
                let r0 = r + 10.0;
                let r1 = r + 15.0;
                this.drawLine(renderer, x + ca * r0, y + sa * r0, x + ca * r1, y + sa * r1, 2.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 158));
                this.drawLine(renderer, x + ca * (r + 20.0), y + sa * (r + 20.0), x + ca * (r + 22.5), y + sa * (r + 22.5), 1.4, Color.rgba(255, 236, 196, 90));
            }

            // absorb / manifest pulse ripple
            if (pulse > 0.05) {
                let p01 = Math.min(pulse, 1.0);
                let ripR = r + 12.0 + (1.0 - p01) * 30.0;
                this.drawArc(renderer, x, y, ripR, 2.4, Color.rgba(cr, cg, cb, clampA(210.0 * p01)), 0.0, 6.2831853);
                if (pulse > 1.0) {
                    // manifest bonus flash
                    let mf = (pulse - 1.0) / 0.8;
                    this.glowRing(renderer, x, y, r * 0.9, r * 2.8, 255, 232, 176, clampA(200.0 * mf));
                    this.drawArc(renderer, x, y, r + 18.0 + (1.0 - mf) * 26.0, 3.0, Color.rgba(255, 238, 190, clampA(230.0 * mf)), 0.0, 6.2831853);
                }
            }

            // bright pulsing gold target ring when matching a lead
            if (target && !tutTarget) {
                let ringR = r + 13.0 + 2.5 * pl;
                this.glowRing(renderer, x, y, ringR * 0.82, ringR * 1.55, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(110.0 + 60.0 * pl));
                this.drawArc(renderer, x, y, ringR, 3.6, Color.rgba(255, 224, 156, clampA(220.0 + 32.0 * pl)), 0.0, 6.2831853);
                this.drawArc(renderer, x, y, ringR + 6.0 + 2.0 * pl, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(100.0 + 70.0 * pl)), 0.0, 6.2831853);
                let rotD = time * 0.7 + <f64>j * 0.3;
                for (let i = 0; i < 4; i++) {
                    let a = rotD + <f64>i * 1.5707963 + 0.7853982;
                    this.drawDiamond(renderer, x + Math.cos(a) * (ringR + 14.0), y + Math.sin(a) * (ringR + 14.0), 4.2, 4.2, Color.rgba(255, 240, 196, clampA(180.0 + 60.0 * pl)));
                }
            }

            // five charge beads along the bottom arc of the ring
            let charge = sim.charges[j];
            if (charge < 0) { charge = 0; }
            if (charge > 5) { charge = 5; }
            let beadR = 4.2;
            let beadRingR = r + 6.0;
            for (let b = 0; b < 5; b++) {
                let a = 1.5707963 + (<f64>b - 2.0) * 0.26;
                let bx = x + Math.cos(a) * beadRingR;
                let by = y + Math.sin(a) * beadRingR;
                if (b < charge) {
                    this.fillCircle(renderer, bx, by, beadR + 1.8, Color.rgba(8, 6, 5, 205));
                    this.strokeCircle(renderer, bx, by, beadR + 1.2, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 190));
                    this.fillCircle(renderer, bx, by, beadR, Color.rgb(255, 247, 230));
                    this.fillCircle(renderer, bx - beadR * 0.26, by - beadR * 0.28, beadR * 0.36, Color.rgba(255, 255, 250, 245));
                    this.strokeCircle(renderer, bx, by, beadR + 0.7, 1.2, Color.rgba(cr, cg, cb, 240));
                } else {
                    this.fillCircle(renderer, bx, by, beadR + 1.6, Color.rgba(8, 6, 5, 170));
                    this.fillCircle(renderer, bx, by, beadR + 0.3, Color.rgba(24, 18, 13, 232));
                    this.strokeCircle(renderer, bx, by, beadR, 1.1, Color.rgba(255, 240, 220, 84));
                    this.strokeCircle(renderer, bx, by, beadR + 1.2, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 64));
                    if (charge == 4 && b == 4) {
                        let np = 0.5 + 0.5 * Math.sin(time * 9.0);
                        this.glowCircle(renderer, bx, by, 13.0 + np * 4.0, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(70.0 + 80.0 * np));
                        this.strokeCircle(renderer, bx, by, beadR + 2.0 + np * 1.2, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(110.0 + 120.0 * np)));
                    }
                }
            }

            // wrong tap: red ring + shake handled above
            if (wrong > 0.0) {
                this.glowRing(renderer, x, y, r * 0.85, r * 2.1, 255, 86, 74, clampA(170.0 * wrong));
                this.drawArc(renderer, x, y, r + 12.0, 3.4, Color.rgba(255, 96, 84, clampA(235.0 * wrong)), 0.0, 6.2831853);
            }

            // keycap
            this.drawKeycap(renderer, kcX, kcY, 12.0, j + 1, true, target || tutTarget, false);

            // tutorial target emphasis
            if (tutTarget) {
                let tp = 0.5 + 0.5 * Math.sin(time * 4.6 + <f64>j * 0.5);
                this.glowRing(renderer, x, y, r * 0.95, r * 2.35, 255, 238, 204, clampA(34.0 + 28.0 * tp));
                this.drawArc(renderer, x, y, r + 21.0 + 2.2 * tp, 2.6, Color.rgba(252, 242, 218, clampA(170.0 + 60.0 * tp)), 0.0, 6.2831853);
                this.drawArc(renderer, x, y, r + 27.0 + 3.0 * tp, 1.3, Color.rgba(255, 226, 160, clampA(85.0 + 60.0 * tp)), 0.0, 6.2831853);
                // expanding attention ripple
                let ph = time * 0.9 + <f64>j * 0.23;
                let pp = ph - Math.floor(ph);
                this.drawArc(renderer, x, y, r + 15.0 + pp * 30.0, 1.6, Color.rgba(255, 232, 180, clampA(120.0 * (1.0 - pp))), 0.0, 6.2831853);
                if (hintGood) {
                    this.glowRing(renderer, x, y, r * 0.9, r * 2.7, 255, 226, 150, clampA(190.0 * hInt));
                    this.drawArc(renderer, x, y, r + 18.0 + (1.0 - hInt) * 26.0, 3.6, Color.rgba(255, 232, 170, clampA(235.0 * hInt)), 0.0, 6.2831853);
                }
            }
            // Wrong-vessel hint belongs on the tapped emitter.
            if (hintWrong) {
                this.glowRing(renderer, x, y, r * 0.85, r * 2.35, 255, 80, 70, clampA(185.0 * hInt));
                this.drawArc(renderer, x, y, r + 15.0 + 4.0 * Math.sin(time * 40.0) * hInt, 4.6, Color.rgba(255, 92, 80, clampA(250.0 * hInt)), 0.0, 6.2831853);
                this.drawArc(renderer, x, y, r + 22.0, 2.0, Color.rgba(255, 150, 130, clampA(160.0 * hInt)), 0.0, 6.2831853);
            }
        }
    }

    private drawResTag(renderer: Renderer, time: f64, x: f64, y: f64, r: f64, inner: bool): void {
        let lbl = this.lblResTag;
        if (lbl == null) { return; }
        lbl.set("RESONANT");
        let th = lbl.th;
        let p = this.portrait;
        let c = this.compact;
        // Chip sized from the measured label so the caps sit optically centred.
        let chipH = p ? 38.0 : (c ? 36.0 : 30.0);
        if (chipH < th + 12.0) { chipH = th + 12.0; }
        let diaR = chipH * 0.125;
        let gap = p ? 9.0 : (c ? 8.0 : 7.0);
        let padX = chipH * 0.50;
        let contentW = diaR * 2.0 + gap + lbl.tw;
        let chipW = contentW + padX * 2.0;
        let bob = Math.sin(time * 4.2 + (inner ? 1.6 : 0.0)) * 2.0;
        let chipY = inner ? (y + r + 10.0 + bob) : (y - r - chipH - 10.0 + bob);
        let chipX = clampD(x - chipW * 0.5, 8.0, this.bw - chipW - 8.0);
        chipY = clampD(chipY, 8.0, this.bh - chipH - 8.0);
        let pulse = 0.5 + 0.5 * Math.sin(time * 6.4);
        let cyc = chipY + chipH * 0.5;
        this.glowCircle(renderer, chipX + chipW * 0.5, cyc, chipW * 0.70, 255, 200, 100, clampA(50.0 + 46.0 * pulse));
        this.fillRound(renderer, chipX, chipY + 2.0, chipW, chipH, chipH * 0.5, Color.rgba(0, 0, 0, 86));
        this.fillRoundGradStops(renderer, chipX, chipY, chipW, chipH, chipH * 0.5, [
            GradientStop(0.0, Color.rgba(54, 37, 17, 244)),
            GradientStop(1.0, Color.rgba(20, 13, 7, 248)),
        ]);
        this.fillRoundGradStops(renderer, chipX + 2.0, chipY + 2.0, chipW - 4.0, chipH * 0.44, chipH * 0.44, [
            GradientStop(0.0, Color.rgba(255, 238, 196, 44)),
            GradientStop(1.0, Color.rgba(255, 238, 196, 0)),
        ]);
        this.strokeRound(renderer, chipX + 0.7, chipY + 0.7, chipW - 1.4, chipH - 1.4, chipH * 0.5, 1.4, Color.rgba(255, 218, 140, clampA(170.0 + 68.0 * pulse)));
        this.strokeRound(renderer, chipX + 4.0, chipY + 4.0, chipW - 8.0, chipH - 8.0, chipH * 0.5 - 3.0, 1.0, Color.rgba(255, 240, 208, 30));
        let startX = chipX + (chipW - contentW) * 0.5;
        let dx = startX + diaR;
        this.glowCircle(renderer, dx, cyc, diaR * 2.3, 255, 226, 160, clampA(76.0 + 40.0 * pulse));
        this.drawDiamond(renderer, dx, cyc, diaR, diaR, Color.rgb(255, 224, 148));
        this.drawDiamond(renderer, dx, cyc, diaR * 0.46, diaR * 0.46, Color.rgb(255, 248, 224));
        let tx = startX + diaR * 2.0 + gap;
        let ty = this.vCenterTop(lbl, cyc);
        this.drawLabel(renderer, lbl, tx, ty, Color.rgb(255, 232, 172), 0, 1.0, 1.0, false);
    }

    private drawCursedPips(renderer: Renderer, cx: f64, py: f64, hitsLeft: i32, hot: f64): void {
        if (hitsLeft < 1) { hitsLeft = 1; }
        if (hitsLeft > 3) { hitsLeft = 3; }
        let plateW = 72.0;
        let plateH = 25.0;
        this.fillRound(renderer, cx - plateW * 0.5, py - plateH * 0.5 + 2.5, plateW, plateH, plateH * 0.5, Color.rgba(0, 0, 0, 96));
        this.fillRoundGradStops(renderer, cx - plateW * 0.5, py - plateH * 0.5, plateW, plateH, plateH * 0.5, [
            GradientStop(0.0, Color.rgba(40, 21, 17, 244)),
            GradientStop(0.55, Color.rgba(24, 12, 10, 248)),
            GradientStop(1.0, Color.rgba(12, 7, 6, 250)),
        ]);
        this.fillRoundGradStops(renderer, cx - plateW * 0.5 + 2.0, py - plateH * 0.5 + 2.0, plateW - 4.0, plateH * 0.42, plateH * 0.42, [
            GradientStop(0.0, Color.rgba(255, 214, 176, 28)),
            GradientStop(1.0, Color.rgba(255, 214, 176, 0)),
        ]);
        this.strokeRound(renderer, cx - plateW * 0.5 + 0.7, py - plateH * 0.5 + 0.7, plateW - 1.4, plateH - 1.4, plateH * 0.5, 1.3, Color.rgba(C_CRIM_R, C_CRIM_G, C_CRIM_B, clampA(142.0 + 68.0 * hot)));
        this.strokeRound(renderer, cx - plateW * 0.5 + 4.0, py - plateH * 0.5 + 4.0, plateW - 8.0, plateH - 8.0, plateH * 0.5 - 3.0, 1.0, Color.rgba(255, 220, 196, 22));
        for (let i = 0; i < 3; i++) {
            let px = cx + (<f64>i - 1.0) * 18.5;
            if (i < hitsLeft) {
                let isLast = hitsLeft == 1;
                let ps = isLast ? 1.0 + 0.16 * hot : 1.0;
                if (isLast) {
                    this.glowCircle(renderer, px, py, 15.0 * ps, 255, 176, 116, clampA(158.0 + 66.0 * hot));
                } else {
                    this.glowCircle(renderer, px, py, 11.5, 240, 112, 82, 86);
                }
                this.drawDiamond(renderer, px, py, 7.6 * ps, 7.6 * ps, Color.rgb(54, 24, 18));
                this.drawDiamond(renderer, px, py, 7.0 * ps, 7.0 * ps, isLast ? Color.rgb(255, 232, 178) : Color.rgb(242, 122, 88));
                this.drawDiamond(renderer, px, py, 4.9 * ps, 4.9 * ps, isLast ? Color.rgb(255, 244, 212) : Color.rgb(255, 196, 154));
                this.drawDiamond(renderer, px, py, isLast ? 2.4 : 2.0, isLast ? 2.4 : 2.0, isLast ? Color.rgb(255, 252, 238) : Color.rgb(255, 228, 200));
            } else {
                this.drawDiamond(renderer, px, py, 6.6, 6.6, Color.rgba(38, 19, 16, 240));
                this.drawDiamond(renderer, px, py, 4.5, 4.5, Color.rgba(104, 54, 46, 210));
                this.drawDiamond(renderer, px, py, 2.2, 2.2, Color.rgba(28, 14, 12, 240));
            }
        }
    }

    private drawLeadRing(renderer: Renderer, time: f64, L: LeadInfo, isInner: bool = false): void {
        if (!L.on || L.kind < 0) { return; }
        let p = this.portrait;
        let c = this.compact;
        let inner = L.lane == 1 || isInner;
        let x = L.x;
        let y = L.y;
        let baseR = inner ? (p ? 38.0 : (c ? 42.0 : 44.0)) : (p ? 48.0 : (c ? 52.0 : 54.0));
        let hue = L.hue;
        if (hue < 0 || hue > 4) { hue = 0; }
        let hr = HUE_R[hue];
        let hg = HUE_G[hue];
        let hb = HUE_B[hue];
        let goldR = inner ? 244 : C_GOLD_R;
        let goldG = inner ? 224 : C_GOLD_G;
        let goldB = inner ? 184 : C_GOLD_B;

        // RESONANCE: hot gold, tightening/pulsing double ring + tag
        if (L.res) {
            let rp = 0.5 + 0.5 * Math.sin(time * 6.4 + (inner ? 1.7 : 0.0));
            let r1 = baseR - 6.0 + 2.4 * rp;
            let r2 = baseR + 10.0 - 4.8 * rp;
            let r3 = baseR + 17.0 + 3.0 * rp;
            this.glowRing(renderer, x, y, r1 * 0.72, r1 * 2.5, 255, 204, 108, clampA(140.0 + 80.0 * rp));
            // expanding ember ripple
            let ph = time * 1.35 + (inner ? 0.55 : 0.0);
            let pp = ph - Math.floor(ph);
            this.drawArc(renderer, x, y, baseR * 0.78 + pp * baseR * 1.2, 2.2, Color.rgba(255, 214, 130, clampA(160.0 * (1.0 - pp))), 0.0, 6.2831853);
            // tightening outer ring
            this.drawArc(renderer, x, y, r2, 2.2, Color.rgba(255, 222, 148, clampA(185.0 + 60.0 * rp)), 0.0, 6.2831853);
            // hot main ring
            this.drawArc(renderer, x, y, r1, 4.0, Color.rgba(255, 204, 110, 242), 0.0, 6.2831853);
            this.drawArc(renderer, x, y, r1 - 2.2, 1.3, Color.rgba(255, 248, 224, 232), 0.0, 6.2831853);
            // radial embers
            let rot = time * 1.9 + (inner ? 0.4 : 0.0);
            for (let i = 0; i < 8; i++) {
                let a = rot + <f64>i * 0.7853982;
                let ca = Math.cos(a);
                let sa = Math.sin(a);
                let len = (inner ? 4.5 : 6.5) + 3.0 * rp;
                this.drawLine(renderer, x + ca * r3, y + sa * r3, x + ca * (r3 + len), y + sa * (r3 + len), 2.2, Color.rgba(255, 222, 148, clampA(150.0 + 90.0 * rp)));
            }
            if (L.kind >= 4 && L.kind <= 6) {
                // Keep the remaining-strike pips readable while Resonant gold takes over.
                let py = inner ? (y - baseR - 24.0) : (y + baseR + 24.0);
                this.drawCursedPips(renderer, x, py, 7 - L.kind, 0.65);
            }
            this.drawResTag(renderer, time, x, y, baseR + 10.0, inner);
            return;
        }

        let s = 1.0 + 0.025 * Math.sin(time * 3.2 + (inner ? 1.3 : 0.0));
        let r = baseR * s;
        let wild = L.kind == 3;
        let veiled = L.kind == 1;
        let cracked = L.kind == 2;
        let cursed = L.kind >= 4 && L.kind <= 6;
        let ar = wild ? 255 : hr;
        let ag = wild ? 218 : hg;
        let ab = wild ? 140 : hb;
        let pl = 0.5 + 0.5 * Math.sin(time * 4.6 + (inner ? 1.1 : 0.0));

        // colored halo (cache the orb in its own color)
        this.glowRing(renderer, x, y, r * 0.78, r * 2.05, ar, ag, ab, clampA(wild ? 120.0 + 40.0 * pl : 66.0 + 24.0 * pl));
        // dark contrast under-ring
        if (!cursed) {
            this.drawArc(renderer, x, y, r, 7.0, Color.rgba(7, 5, 4, 106), 0.0, 6.2831853);
        }

        if (wild) {
            // prismatic hint arcs: wildcards answer to any vessel
            this.drawArc(renderer, x, y, r + 2.0, 1.4, Color.rgba(255, 122, 112, 150), 0.25, 1.15, 8);
            this.drawArc(renderer, x, y, r + 2.0, 1.4, Color.rgba(140, 222, 132, 150), 1.82, 2.72, 8);
            this.drawArc(renderer, x, y, r + 2.0, 1.4, Color.rgba(146, 208, 255, 160), 3.39, 4.29, 8);
            this.drawArc(renderer, x, y, r + 2.0, 1.4, Color.rgba(250, 232, 176, 160), 4.96, 5.86, 8);
            this.drawArc(renderer, x, y, r, 3.4, Color.rgba(255, 214, 128, 242), 0.0, 6.2831853);
            this.drawArc(renderer, x, y, r - 2.0, 1.2, Color.rgba(255, 248, 228, 215), 0.0, 6.2831853);
            this.drawArc(renderer, x, y, r + 9.0 + 2.0 * pl, 2.0, Color.rgba(255, 232, 174, 200), 0.0, 6.2831853);
            let rot = time * 1.4 + (inner ? 0.45 : 0.0);
            for (let i = 0; i < 4; i++) {
                let a = rot + <f64>i * 1.5707963;
                let sx = x + Math.cos(a) * (r + 9.0);
                let sy = y + Math.sin(a) * (r + 9.0);
                this.drawDiamond(renderer, sx, sy, 4.2, 4.2, Color.rgb(255, 238, 186));
                this.drawDiamond(renderer, x + Math.cos(a + 0.785398) * (r + 13.0), y + Math.sin(a + 0.785398) * (r + 13.0), 2.2, 2.2, Color.rgba(255, 226, 160, 170));
            }
        } else if (cursed) {
            // Cursed: dark iron-crimson triple ring + fracture seams + 3 hit pips.
            let hitsLeft = 7 - L.kind;
            if (hitsLeft < 1) { hitsLeft = 1; }
            if (hitsLeft > 3) { hitsLeft = 3; }
            let open = <f64>(3 - hitsLeft);
            let hot = 0.5 + 0.5 * Math.sin(time * 5.2 + (inner ? 1.4 : 0.0));
            this.glowRing(renderer, x, y, r * 0.82, r * 2.0, 196, 58, 48, clampA(42.0 + 26.0 * open + 22.0 * hot));
            let rot = time * (0.55 + 0.22 * open) + (inner ? 0.4 : 0.0);
            // heavy dark iron outer band split into three segments
            this.drawArc(renderer, x, y, r + 7.5, 6.6, Color.rgba(8, 4, 4, 150), 0.0, 6.2831853);
            let gapA = 0.10 + 0.06 * open;
            for (let i = 0; i < 3; i++) {
                let a0 = rot + <f64>i * 2.0943951 + gapA;
                let a1 = rot + <f64>(i + 1) * 2.0943951 - gapA;
                this.drawArc(renderer, x, y, r + 7.0, 5.0, Color.rgba(58, 26, 24, 248), a0, a1, 14);
                this.drawArc(renderer, x, y, r + 7.0, 1.7, Color.rgba(186, 66, 54, clampA(170.0 + 40.0 * open)), a0 + 0.08, a1 - 0.08, 12);
                // rivet on each iron band segment
                let am = rot + (<f64>i + 0.5) * 2.0943951;
                this.drawDiamond(renderer, x + Math.cos(am) * (r + 7.0), y + Math.sin(am) * (r + 7.0), 3.0, 3.0, Color.rgba(255, 158, 126, clampA(150.0 + 70.0 * open)));
            }
            // crimson middle ring (starts to break apart once struck)
            if (open < 0.5) {
                this.drawArc(renderer, x, y, r, 3.8, Color.rgba(196, 54, 48, 240), 0.0, 6.2831853);
                this.drawArc(renderer, x, y, r - 2.2, 1.4, Color.rgba(255, 138, 108, 215), 0.0, 6.2831853);
            } else {
                let cut = 0.34 + 0.16 * open;
                for (let i = 0; i < 3; i++) {
                    let a0 = -rot * 0.8 + <f64>i * 2.0943951 + cut;
                    let a1 = -rot * 0.8 + <f64>(i + 1) * 2.0943951 - cut;
                    this.drawArc(renderer, x, y, r, 4.0, Color.rgba(226, 76, 60, 244), a0, a1, 12);
                    this.drawArc(renderer, x, y, r - 2.4, 1.5, Color.rgba(255, 162, 120, 225), a0 + 0.08, a1 - 0.08, 10);
                }
            }
            // inner hue rim keeps the matching color readable
            this.drawArc(renderer, x, y, r - 7.5, 2.0, Color.rgba(hr, hg, hb, clampA(170.0 + 50.0 * open)), 0.0, 6.2831853);
            // fracture seams opening as strikes land
            if (open > 0.5) {
                for (let i = 0; i < 6; i++) {
                    let a = rot * 1.4 + <f64>i * 1.0471976;
                    let ca = Math.cos(a);
                    let sa = Math.sin(a);
                    let r0 = r - 6.0 + 2.0 * open;
                    let r1 = r + 5.0 + 7.0 * open;
                    if (open > 1.5) {
                        this.drawLine(renderer, x + ca * r0, y + sa * r0, x + ca * r1, y + sa * r1, 2.3, Color.rgba(255, 214, 150, 225));
                    } else {
                        this.drawLine(renderer, x + ca * r0, y + sa * r0, x + ca * r1, y + sa * r1, 1.9, Color.rgba(hr, hg, hb, 200));
                    }
                }
                if (open > 1.5) {
                    this.glowRing(renderer, x, y, r * 0.72, r * 1.9, 255, 206, 140, clampA(60.0 + 70.0 * hot));
                }
            }
            // hit pips above the ring: remaining strikes burn hot iron-gold
            this.drawCursedPips(renderer, x, y - r - 23.0, hitsLeft, hot);
        } else if (cracked) {
            let rot = time * 0.9 + (inner ? 0.35 : 0.0);
            this.glowRing(renderer, x, y, r * 0.80, r * 1.7, 232, 214, 255, clampA(58.0 + 26.0 * pl));
            for (let i = 0; i < 4; i++) {
                let a0 = rot + <f64>i * 1.5707963 + 0.16;
                let a1 = rot + (<f64>i + 1.0) * 1.5707963 - 0.16;
                this.drawArc(renderer, x, y, r, 3.4, Color.rgba(238, 228, 255, 238), a0, a1, 12);
                this.drawArc(renderer, x, y, r + 8.0, 1.6, Color.rgba(200, 180, 255, 155), a0 + 0.12, a1 - 0.12, 10);
                // flare at the fracture
                let ga = rot + <f64>i * 1.5707963;
                let ca = Math.cos(ga);
                let sa = Math.sin(ga);
                this.drawLine(renderer, x + ca * (r - 4.0), y + sa * (r - 4.0), x + ca * (r + 13.0), y + sa * (r + 13.0), 2.6, Color.rgba(255, 244, 220, 220));
                this.drawLine(renderer, x + ca * (r + 1.0) - sa * 5.0, y + sa * (r + 1.0) + ca * 5.0, x + ca * (r + 8.0) - sa * 3.0, y + sa * (r + 8.0) + ca * 3.0, 1.5, Color.rgba(214, 196, 255, 190));
            }
            this.drawArc(renderer, x, y, r - 8.0, 1.2, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 95), 0.0, 6.2831853);
        } else if (veiled) {
            this.drawArc(renderer, x, y, r, 3.0, Color.rgba(224, 210, 255, 240), 0.0, 6.2831853);
            this.drawArc(renderer, x, y, r - 1.6, 1.0, Color.rgba(255, 250, 255, 150), 0.0, 6.2831853);
            this.dashedArc(renderer, x, y, r + 10.0, 2.2, Color.rgba(196, 176, 255, 212), 0.0, 6.2831853, 12);
            this.drawArc(renderer, x, y, r - 6.0, 1.1, Color.rgba(208, 196, 255, 130), 0.0, 6.2831853);
            let rot = time * 0.8 + (inner ? 0.4 : 0.0);
            for (let i = 0; i < 4; i++) {
                let a = rot + <f64>i * 1.5707963;
                let ca = Math.cos(a);
                let sa = Math.sin(a);
                let r0 = inner ? r - 8.0 : r + 4.0;
                let r1 = inner ? r - 15.0 : r + 15.0;
                this.drawLine(renderer, x + ca * r0, y + sa * r0, x + ca * r1, y + sa * r1, 2.4, Color.rgba(220, 208, 255, 210));
            }
        } else {
            // normal: gold ring, subtle inner hairline, lane-aware ticks
            this.drawArc(renderer, x, y, r, inner ? 2.5 : 2.8, Color.rgba(goldR, goldG, goldB, 238), 0.0, 6.2831853);
            this.drawArc(renderer, x, y, r - 6.5, 1.1, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, inner ? 85 : 90), 0.0, 6.2831853);
            let rot = time * 0.75 + (inner ? 0.4 : 0.0);
            for (let i = 0; i < 4; i++) {
                let a = rot + <f64>i * 1.5707963;
                let ca = Math.cos(a);
                let sa = Math.sin(a);
                let r0 = inner ? r - 8.0 : r + 4.0;
                let r1 = inner ? r - 15.0 : r + 15.0;
                this.drawLine(renderer, x + ca * r0, y + sa * r0, x + ca * r1, y + sa * r1, inner ? 2.4 : 2.8, Color.rgba(goldR, goldG, goldB, inner ? 225 : 225));
            }
            // lane pips at the top: outer = one, inner = two (gilt diamonds with dark seats)
            let py = y - r - (inner ? -13.0 : 17.0);
            if (inner) {
                this.drawDiamond(renderer, x - 6.0, py, 4.8, 4.8, Color.rgba(8, 6, 5, 160));
                this.drawDiamond(renderer, x + 6.0, py, 4.8, 4.8, Color.rgba(8, 6, 5, 160));
                this.drawDiamond(renderer, x - 6.0, py, 3.1, 3.1, Color.rgba(goldR, goldG, goldB, 245));
                this.drawDiamond(renderer, x + 6.0, py, 3.1, 3.1, Color.rgba(goldR, goldG, goldB, 245));
            } else {
                this.drawDiamond(renderer, x, py, 5.2, 5.2, Color.rgba(8, 6, 5, 160));
                this.drawDiamond(renderer, x, py, 3.4, 3.4, Color.rgba(goldR, goldG, goldB, 245));
            }
        }
    }

    private drawLeads(renderer: Renderer, time: f64, view: PlayView, sim: Sim): void {
        if (sim.state != STATE_PLAYING) { return; }
        this.drawLeadRing(renderer, time, view.lead1, true);
        this.drawLeadRing(renderer, time, view.lead0, false);
    }

    private drawTopHud(renderer: Renderer, sim: Sim, time: f64, view: PlayView): void {
        let p = this.portrait;
        let c = this.compact;
        let cx = this.bw * 0.5;

        // soft top scrim for readability
        let scrimH = p ? 360.0 : 200.0;
        this.fillRectGradV(renderer, 0.0, 0.0, this.bw, scrimH, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 165)),
            GradientStop(0.55, Color.rgba(4, 3, 3, 70)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
        ]);

        // Pause medallion (hover channel 7)
        let pb = this.pauseBtn;
        let hovP = this.hoverFor(7, pb);
        let orR = pb.w * 0.5;
        let pbcx = pb.cx();
        let pbcy = pb.cy() - 1.6 * hovP;
        if (hovP > 0.01) {
            this.glowCircle(renderer, pbcx, pbcy, orR * 2.2, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(46.0 * hovP));
        }
        this.fillCircle(renderer, pbcx, pbcy + 2.6, orR, Color.rgba(0, 0, 0, 86));
        this.fillCircle(renderer, pbcx, pbcy, orR, Color.rgba(16, 12, 9, 224));
        this.fillEllipse(renderer, pbcx, pbcy - orR * 0.50, orR * 0.66, orR * 0.30, Color.rgba(255, 236, 198, 18));
        this.strokeCircle(renderer, pbcx, pbcy, orR, 1.7, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(158.0 + 84.0 * hovP)));
        this.strokeCircle(renderer, pbcx, pbcy, orR - 4.4, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 30));
        let barW = p ? 9.0 : (c ? 8.0 : 5.5);
        let barH = p ? 32.0 : (c ? 26.0 : 20.0);
        let barGap = p ? 11.0 : (c ? 9.0 : 6.5);
        this.fillRound(renderer, pbcx - barGap - barW, pbcy - barH * 0.5, barW, barH, barW * 0.36, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B));
        this.fillRound(renderer, pbcx + barGap, pbcy - barH * 0.5, barW, barH, barW * 0.36, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B));

        // Header: accent rule + overline tag + Cinzel name (kept clear of the life rail)
        let lx0 = this.pad + this.pauseBtn.w + (p ? 16.0 : (c ? 14.0 : 14.0));
        let tag = this.lblLevelTag;
        let nm = this.lblLevelName;
        let tagStr = "";
        if (view.headerTag != "") {
            tagStr = view.headerTag;
        } else {
            let n0 = sim.levelIndex + 1;
            tagStr = "LEVEL " + (n0 < 10 ? "0" : "") + n0.toString();
        }
        let nmStr = view.headerName != "" ? view.headerName : sim.levelName();
        let nameMaxW = 0.0;
        if (p) {
            nameMaxW = this.bw - this.pad - 200.0 - lx0 - 10.0;
        } else if (c) {
            nameMaxW = this.bw * 0.5 - 118.0 - lx0;
        } else {
            nameMaxW = this.bw * 0.5 - 112.0 - lx0;
        }
        if (nameMaxW < 120.0) { nameMaxW = 120.0; }
        let tagY = p ? this.topPad + 2.0 : (c ? this.topPad + 2.0 : this.topPad - 2.0);
        if (tag != null) { tag.set(tagStr); }
        let tagH = tag != null ? tag.th : 24.0;
        let nameY = tagY + tagH + 2.0;
        if (tag != null) {
            this.drawFit(renderer, tag, lx0, tagY, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 0, 1.0, nameMaxW, true);
        }
        let nameH = 32.0;
        if (nm != null) {
            nm.set(nmStr);
            let nsc = this.fitScale(nm, nameMaxW);
            nameH = nm.th * nsc;
            this.drawFit(renderer, nm, lx0, nameY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, nameMaxW, true);
        }
        // vertical gold rule left of the header block
        this.drawLine(renderer, lx0 - 15.0, tagY + 3.0, lx0 - 15.0, nameY + nameH, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 154));
        this.drawDiamond(renderer, lx0 - 15.0, tagY - 1.0, 3.0, 3.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 196));

        // Life reliquary rail + progress
        let pS = p ? 1.35 : (c ? 1.15 : 1.0);
        let pipR = 19.0 * pS;
        let pipSp = p ? 76.0 : (c ? 64.0 : 54.0);
        let lifeCy = p ? this.topPad + 128.0 : (c ? this.topPad + 42.0 : this.topPad + 56.0);
        let nCand = sim.candlesMax;
        if (nCand < 1) { nCand = 1; }
        if (nCand > 3) { nCand = 3; }
        let railW = pipSp * <f64>(nCand - 1) + pipR * 2.0 + 30.0;
        let railH = pipR * 2.0 + 20.0;
        let railX = cx - railW * 0.5;
        let railY = lifeCy - railH * 0.5;
        this.fillRound(renderer, railX + 2.0, railY + 4.5, railW, railH, railH * 0.5, Color.rgba(4, 3, 3, 130));
        this.fillRoundGradStops(renderer, railX, railY, railW, railH, railH * 0.5, [
            GradientStop(0.0, Color.rgba(46, 33, 19, 238)),
            GradientStop(0.5, Color.rgba(20, 14, 10, 246)),
            GradientStop(1.0, Color.rgba(8, 6, 5, 250)),
        ]);
        this.fillRoundGradStops(renderer, railX + 2.0, railY + 2.0, railW - 4.0, railH * 0.42, railH * 0.42, [
            GradientStop(0.0, Color.rgba(255, 236, 198, 26)),
            GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
        ]);
        this.strokeRound(renderer, railX + 0.8, railY + 0.8, railW - 1.6, railH - 1.6, railH * 0.5, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 146));
        this.strokeRound(renderer, railX + 4.6, railY + 4.6, railW - 9.2, railH - 9.2, railH * 0.5 - 4.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 22));
        this.drawDiamond(renderer, railX + railH * 0.5, lifeCy, 3.4, 3.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 176));
        this.drawDiamond(renderer, railX + railW - railH * 0.5, lifeCy, 3.4, 3.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 176));
        for (let cc = 0; cc < nCand; cc++) {
            let ccx = cx + (<f64>cc - <f64>(nCand - 1) * 0.5) * pipSp;
            let lit: f64 = cc < 3 ? clampD(<f64>sim.candleGlow[cc], 0.0, 1.0) : 0.0;
            this.drawLifePip(renderer, ccx, lifeCy, pS, lit, time);
        }
        // Progress bar: hidden for endless (mode 3); the header shows WAVE text instead.
        if (view.mode != 3) {
            let progW = p ? 320.0 : (c ? 360.0 : 280.0);
            let progH = p ? 8.0 : (c ? 7.0 : 5.0);
            let progY = lifeCy + pipR + (p ? 18.0 : 14.0);
            let pxL = cx - progW * 0.5;
            this.fillRound(renderer, pxL - 2.0, progY - 2.0, progW + 4.0, progH + 4.0, (progH + 4.0) * 0.5, Color.rgba(6, 5, 4, 166));
            this.fillRound(renderer, pxL, progY, progW, progH, progH * 0.5, Color.rgba(255, 246, 230, 32));
            this.strokeRound(renderer, pxL, progY, progW, progH, progH * 0.5, 1.0, Color.rgba(236, 222, 198, 40));
            for (let m = 1; m < 4; m++) {
                let mx = pxL + progW * (<f64>m * 0.25);
                this.drawLine(renderer, mx, progY + 1.0, mx, progY + progH - 1.0, 1.0, Color.rgba(6, 5, 4, 110));
            }
            let pr = clampD(<f64>sim.progress(), 0.0, 1.0);
            if (pr > 0.0) {
                let fw = progW * pr;
                if (fw < progH) { fw = progH; }
                this.fillRoundGradHStops(renderer, pxL, progY, fw, progH, progH * 0.5, [
                    GradientStop(0.0, Color.rgba(172, 124, 58, 255)),
                    GradientStop(0.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 255)),
                    GradientStop(1.0, Color.rgba(255, 238, 192, 255)),
                ]);
                let fx = pxL + fw;
                this.glowCircle(renderer, fx, progY + progH * 0.5, 17.0, C_GOLD_R, C_GOLD_G, C_GOLD_B, 76);
                this.fillRound(renderer, fx - progH * 0.5 - 1.2, progY - 1.2, progH * 0.9 + 2.4, progH + 2.4, (progH + 2.4) * 0.5, Color.rgb(255, 240, 202));
            }
        }

        // Score / combo / best (measured right-aligned numeric rhythm)
        let rx = this.bw - this.pad;
        let sc = this.lblScoreCap;
        let capY = p ? this.topPad + 2.0 : (c ? this.topPad : this.topPad - 2.0);
        let capH = sc != null ? sc.th : 20.0;
        if (sc != null) {
            sc.set("SCORE");
            let capW = sc.tw;
            this.drawLabel(renderer, sc, rx, capY, Color.rgba(236, 208, 152, 220), 2, 1.0, 1.0, true);
            this.drawDiamond(renderer, rx - capW - 11.0, capY + sc.th * 0.5, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 154));
        }
        let sv = this.lblScore;
        let scoreY = capY + capH + 2.0;
        let scoreBot = scoreY;
        if (sv != null) {
            sv.set(formatInt(<i32>Math.round(view.scoreShown)));
            let fitS = this.fitScale(sv, p ? 240.0 : (c ? 300.0 : 240.0));
            scoreBot = scoreY + sv.th * fitS;
            this.glowCircle(renderer, rx - sv.tw * fitS * 0.5, scoreY + sv.th * fitS * 0.5, sv.tw * fitS * 0.54 + 20.0, 255, 214, 150, 22);
            this.drawLabel(renderer, sv, rx, scoreY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 2, 1.0, fitS, true);
        }

        let combo = view.combo;
        let bestY = scoreBot + 6.0;
        if (combo >= 2) {
            let cb = this.lblCombo;
            if (cb != null) { cb.set("COMBO ×" + combo.toString()); }
            let cy2 = scoreBot + 6.0;
            let popScale = 1.0 + 0.16 * clampD(view.comboPop, 0.0, 1.0);
            let hot = combo >= 10;
            let crC = hot ? 255 : C_GOLD_R;
            let cgC = hot ? 228 : C_GOLD_G;
            let cbC = hot ? 160 : C_GOLD_B;
            let cp = 0.5 + 0.5 * Math.sin(time * 5.2);
            let cbH = cb != null ? cb.th : 28.0;
            if (hot) {
                let gx = rx - 90.0;
                let gy = cy2 + cbH * 0.5;
                this.glowCircle(renderer, gx, gy, 112.0, 255, 210, 130, <i32>(36.0 + 34.0 * cp));
            }
            this.drawLabel(renderer, cb, rx, cy2, Color.rgb(crC, cgC, cbC), 2, 1.0, popScale, true);
            // combo progress ticks toward the next Ecto Burst (every 10)
            let nxt = combo % 10;
            if (nxt == 0) { nxt = 10; }
            let tickW = p ? 18.0 : (c ? 16.0 : 13.0);
            let tickGap = p ? 4.0 : (c ? 3.6 : 3.4);
            let tickH = p ? 4.4 : (c ? 4.0 : 3.4);
            let totalW = 10.0 * tickW + 9.0 * tickGap;
            let tx0 = rx - totalW;
            let ty0 = cy2 + cbH + 8.0;
            this.fillRound(renderer, tx0 - 3.0, ty0 - 2.0, totalW + 6.0, tickH + 4.0, (tickH + 4.0) * 0.5, Color.rgba(6, 5, 4, 140));
            for (let t = 0; t < 10; t++) {
                let on = t < nxt;
                if (on) {
                    let colT = hot ? Color.rgba(255, 224, 158, 235) : Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 214);
                    this.fillRound(renderer, tx0 + <f64>t * (tickW + tickGap), ty0, tickW, tickH, tickH * 0.5, colT);
                } else {
                    this.fillRound(renderer, tx0 + <f64>t * (tickW + tickGap), ty0, tickW, tickH, tickH * 0.5, Color.rgba(236, 224, 204, 38));
                }
            }
            if (hot) {
                let gx = tx0 + (<f64>nxt - 0.5) * (tickW + tickGap);
                this.glowCircle(renderer, gx, ty0 + tickH * 0.5, 22.0, 255, 220, 156, clampA(44.0 + 40.0 * cp));
            }
            bestY = ty0 + tickH + 10.0;
        }
        if (view.bestScore > 0) {
            let bs = this.lblBest;
            if (bs != null) {
                bs.set("BEST " + formatInt(view.bestScore));
                let fitBS = this.fitScale(bs, p ? 230.0 : (c ? 260.0 : 230.0));
                this.drawLabel(renderer, bs, rx, bestY, Color.rgba(230, 214, 188, 168), 2, 1.0, fitBS, true);
                let bhalf = bs.tw * fitBS * 0.5 + 13.0;
                this.drawDiamond(renderer, rx - bhalf - 4.0, bestY + bs.th * fitBS * 0.5, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 140));
            }
        }
    }

    private drawStartBanner(renderer: Renderer, sim: Sim, time: f64, banner: f64, view: PlayView): void {
        let p = this.portrait;
        let c = this.compact;
        let a = 1.0;
        if (banner > 0.9) { a = (1.1 - banner) / 0.2; }
        if (banner < 0.4) { a = banner / 0.4; }
        if (a <= 0.004) { return; }
        a = clampD(a, 0.0, 1.0);
        let cx = this.bw * 0.5;
        let centerY = p ? this.bh - 118.0 : this.bh - 95.0;
        let slide = (1.0 - a) * 14.0;
        let bandH = p ? 176.0 : 154.0;
        this.fillRectGradH(renderer, 0.0, centerY - bandH * 0.5, this.bw, bandH, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
            GradientStop(0.30, Color.rgba(4, 3, 3, clampA(118.0 * a))),
            GradientStop(0.5, Color.rgba(4, 3, 3, clampA(158.0 * a))),
            GradientStop(0.70, Color.rgba(4, 3, 3, clampA(118.0 * a))),
            GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
        ]);
        // tag + flanking double rules
        let tag = this.lblStartSub;
        let tagStr = view.headerTag != "" ? view.headerTag : "LEVEL " + pad2(sim.levelIndex + 1);
        let tagY = centerY - (p ? 58.0 : 52.0) + slide;
        let tagTh = p ? 26.0 : 18.0;
        if (tag != null) {
            tag.set(tagStr);
            let fitT = this.fitScale(tag, this.bw * 0.52);
            let tw = tag.tw * fitT;
            let thT = tag.th * fitT;
            this.drawLabel(renderer, tag, cx, tagY, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, a, fitT, true);
            let ly = tagY + thT * 0.5;
            let rw = p ? 64.0 : 54.0;
            let l0 = cx - tw * 0.5 - 20.0;
            let r0 = cx + tw * 0.5 + 20.0;
            this.drawLine(renderer, l0 - rw, ly, l0, ly, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(96.0 * a)));
            this.drawLine(renderer, l0 - rw * 0.55, ly, l0, ly, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(190.0 * a)));
            this.drawLine(renderer, r0, ly, r0 + rw * 0.55, ly, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(190.0 * a)));
            this.drawLine(renderer, r0 + rw * 0.55, ly, r0 + rw, ly, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(96.0 * a)));
            this.drawDiamond(renderer, l0 - 8.0, ly, 3.4, 3.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(210.0 * a)));
            this.drawDiamond(renderer, r0 + 8.0, ly, 3.4, 3.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(210.0 * a)));
            this.drawDiamond(renderer, l0 - rw - 8.0, ly, 2.2, 2.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(150.0 * a)));
            this.drawDiamond(renderer, r0 + rw + 8.0, ly, 2.2, 2.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(150.0 * a)));
        }
        // main title (fitted so long level names never clip)
        let st = this.lblStartTitle;
        let titleY = centerY - (p ? 14.0 : 11.0) + slide;
        if (st != null) {
            let tstr = view.headerName != "" ? view.headerName.toUpperCase() : sim.levelName().toUpperCase();
            st.set(tstr);
            let fitS = this.fitScale(st, this.bw - (p ? 110.0 : 180.0));
            let thS = st.th * fitS;
            let popS = 1.0 + 0.02 * Math.sin(time * 2.0);
            this.glowCircle(renderer, cx, titleY + thS * 0.5, Math.min(this.bw * 0.34, st.tw * fitS * 0.62 + 60.0), 255, 214, 150, clampA(30.0 * a));
            this.drawLabel(renderer, st, cx, titleY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, a, fitS * popS, true);
            let ruleY = titleY + thS + (p ? 13.0 : 9.0);
            this.drawOrnamentRule(renderer, cx, ruleY, p ? 140.0 : 150.0, clampA(160.0 * a), 1.3, p ? 3.8 : 3.0);
        }
    }

    private drawBurstBanner(renderer: Renderer, time: f64, burstT: f64): void {
        let p = this.portrait;
        let c = this.compact;
        let appear = clampD((1.0 - burstT) / 0.12, 0.0, 1.0);
        let fade = clampD(burstT / 0.32, 0.0, 1.0);
        let a = appear * fade;
        if (a <= 0.004) { return; }
        let cx = this.bw * 0.5;
        let centerY = p ? 420.0 : (c ? 230.0 : 224.0);
        let pop = 1.0 + 0.14 * Math.sin(appear * 3.14159) + 0.02 * Math.sin(time * 7.0);
        let pulse = 0.5 + 0.5 * Math.sin(time * 8.0);
        let bandH = p ? 136.0 : 112.0;
        this.fillRectGradH(renderer, 0.0, centerY - bandH * 0.5, this.bw, bandH, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
            GradientStop(0.28, Color.rgba(8, 6, 3, clampA(170.0 * a))),
            GradientStop(0.5, Color.rgba(14, 9, 4, clampA(222.0 * a))),
            GradientStop(0.72, Color.rgba(8, 6, 3, clampA(170.0 * a))),
            GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
        ]);
        // top and bottom hairlines on the burst band
        this.fillRoundGradHStops(renderer, cx - this.bw * 0.30, centerY - bandH * 0.5 + 10.0, this.bw * 0.60, 1.6, 0.8, [
            GradientStop(0.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
            GradientStop(0.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(150.0 * a))),
            GradientStop(1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
        ]);
        this.fillRoundGradHStops(renderer, cx - this.bw * 0.30, centerY + bandH * 0.5 - 11.6, this.bw * 0.60, 1.6, 0.8, [
            GradientStop(0.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
            GradientStop(0.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(150.0 * a))),
            GradientStop(1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
        ]);
        this.glowCircle(renderer, cx, centerY, p ? 270.0 : 240.0, 255, 208, 128, clampA((80.0 + 50.0 * pulse) * a));
        let bt = this.lblBurst;
        if (bt != null) { bt.set("ECTO BURST"); }
        let titleY = centerY - (p ? 36.0 : 32.0);
        let fitB = bt != null ? this.fitScale(bt, this.bw - 260.0) : 1.0;
        if (bt != null) {
            this.drawLabel(renderer, bt, cx, titleY, Color.rgb(255, 228, 160), 1, a, pop * fitB, true);
        }
        let sub = this.lblBurstSub;
        if (sub != null) { sub.set("THE SPIRITS SLOW"); }
        let pillW = p ? 280.0 : 264.0;
        let pillH = p ? 36.0 : 31.0;
        let pillX = cx - pillW * 0.5;
        let pillY = centerY + (p ? 12.0 : 8.0);
        this.fillRoundGradStops(renderer, pillX, pillY, pillW, pillH, pillH * 0.5, [
            GradientStop(0.0, Color.rgba(46, 32, 15, clampA(224.0 * a))),
            GradientStop(1.0, Color.rgba(16, 11, 6, clampA(228.0 * a))),
        ]);
        this.strokeRound(renderer, pillX + 0.7, pillY + 0.7, pillW - 1.4, pillH - 1.4, pillH * 0.5, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(190.0 * a)));
        this.strokeRound(renderer, pillX + 4.0, pillY + 4.0, pillW - 8.0, pillH - 8.0, pillH * 0.5 - 3.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, clampA(28.0 * a)));
        this.drawLabel(renderer, sub, cx, pillY + (pillH - (sub != null ? sub.th : 14.0)) * 0.5, Color.rgba(255, 242, 214, 246), 1, a, 1.0, false);
        if (bt != null) {
            let dy = titleY + bt.th * fitB * 0.5;
            let lx = cx - (bt.tw * 0.5 * pop * fitB + 30.0);
            let rx2 = cx + (bt.tw * 0.5 * pop * fitB + 30.0);
            this.drawDiamond(renderer, lx - 16.0, dy, 5.0, 5.0, Color.rgba(255, 222, 150, clampA(226.0 * a)));
            this.drawDiamond(renderer, rx2 + 16.0, dy, 5.0, 5.0, Color.rgba(255, 222, 150, clampA(226.0 * a)));
            this.drawLine(renderer, lx, dy, lx + 40.0, dy, 1.6, Color.rgba(255, 222, 150, clampA(170.0 * a)));
            this.drawLine(renderer, rx2, dy, rx2 + 40.0, dy, 1.6, Color.rgba(255, 222, 150, clampA(170.0 * a)));
        }
    }

    // ---- tutorial overlay

    private wrapTutBody(body: string, maxW: f64): void {
        this.tutWrapBody = body;
        this.tutWrapW = maxW;
        this.tutLineCount = 0;
        this.tutLine0 = "";
        this.tutLine1 = "";
        this.tutLine2 = "";
        this.tutLine3 = "";
        let n = body.length;
        let i = 0;
        let line = "";
        let idx = 0;
        while (i < n) {
            while (i < n && body.charAt(i) == " ") { i++; }
            if (i >= n) { break; }
            let ws = i;
            while (i < n && body.charAt(i) != " ") { i++; }
            let word = body.substring(ws, i);
            let cand = line == "" ? word : line + " " + word;
            let m = this.lblTutMeasure;
            if (m == null) { break; }
            m.set(cand);
            if (m.tw > maxW && line != "") {
                if (idx == 0) { this.tutLine0 = line; }
                else if (idx == 1) { this.tutLine1 = line; }
                else if (idx == 2) { this.tutLine2 = line; }
                else if (idx == 3) { this.tutLine3 = line; }
                idx++;
                if (idx >= 4) { break; }
                line = word;
            } else {
                line = cand;
            }
        }
        if (line != "" && idx < 4) {
            if (idx == 0) { this.tutLine0 = line; }
            else if (idx == 1) { this.tutLine1 = line; }
            else if (idx == 2) { this.tutLine2 = line; }
            else if (idx == 3) { this.tutLine3 = line; }
            idx++;
        }
        this.tutLineCount = idx;
    }

    private drawPips(renderer: Renderer, x: f64, y: f64, step: i32): void {
        // 8 pips for learning steps 1..8; step 0 (welcome) shows none active.
        let sp = 16.0;
        for (let i = 0; i < 8; i++) {
            let px = x + <f64>i * sp;
            let pipNo = i + 1;
            if (pipNo < step) {
                this.drawDiamond(renderer, px, y, 4.2, 4.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 210));
                this.drawDiamond(renderer, px, y, 2.2, 2.2, Color.rgba(255, 240, 200, 230));
            } else if (pipNo == step) {
                this.glowCircle(renderer, px + 3.0, y, 15.0, C_GOLD_R, C_GOLD_G, C_GOLD_B, 116);
                this.fillRoundGradHStops(renderer, px - 5.0, y - 3.4, 18.0, 6.8, 3.4, [
                    GradientStop(0.0, Color.rgba(214, 164, 86, 255)),
                    GradientStop(1.0, Color.rgba(255, 238, 192, 255)),
                ]);
                this.fillCircle(renderer, px + 11.0, y, 2.0, Color.rgba(255, 250, 234, 230));
            } else {
                this.drawDiamond(renderer, px, y, 3.4, 3.4, Color.rgba(240, 228, 204, 48));
                this.strokeCircle(renderer, px, y, 4.8, 1.0, Color.rgba(240, 228, 204, 26));
            }
        }
    }

    private drawGhostFinger(renderer: Renderer, time: f64, j: i32): void {
        if (j < 0 || j >= 5) { return; }
        let c = this.compact;
        let cx = this.emitterCX[j];
        let cy = this.emitterCY[j];
        let R = this.emitRad[j];
        let hs = c ? 0.92 : (this.portrait ? 1.0 : 1.12);
        let lenH = 61.0 * hs;
        let tipDist = R + 42.0;
        let card = this.tutCard;
        // pick the approach direction that keeps the hand clear of other emitters, the card and edges
        let angs: StaticArray<f64> = new StaticArray<f64>(4);
        angs[0] = 0.62; angs[1] = 2.5216; angs[2] = -0.62; angs[3] = -2.5216;
        let bestA = 0.62;
        let bestScore = -1.0e9;
        for (let k = 0; k < 4; k++) {
            let a = angs[k];
            let ca = Math.cos(a);
            let sa = Math.sin(a);
            let tX = cx + ca * tipDist;
            let tY = cy + sa * tipDist;
            let pX = cx + ca * (tipDist + 46.0 * hs);
            let pY = cy + sa * (tipDist + 46.0 * hs);
            let score = sa * 80.0;
            if (tX < 24.0 || tX > this.bw - 24.0 || tY < 140.0 || tY > this.bh - 24.0) { score -= 900.0; }
            if (pX < 24.0 || pX > this.bw - 24.0 || pY < 140.0 || pY > this.bh - 24.0) { score -= 900.0; }
            if (pX > card.x - 22.0 && pX < card.x + card.w + 22.0 && pY > card.y - 14.0 && pY < card.y + card.h + 14.0) { score -= 600.0; }
            if (tX > card.x - 22.0 && tX < card.x + card.w + 22.0 && tY > card.y - 14.0 && tY < card.y + card.h + 14.0) { score -= 600.0; }
            let minD = 1.0e9;
            for (let i = 0; i < 5; i++) {
                if (i == j) { continue; }
                let dxa = pX - this.emitterCX[i];
                let dya = pY - this.emitterCY[i];
                let d = Math.sqrt(dxa * dxa + dya * dya);
                if (d < minD) { minD = d; }
            }
            score += minD;
            if (score > bestScore) { bestScore = score; bestA = a; }
        }
        let ca = Math.cos(bestA);
        let sa = Math.sin(bestA);
        let tipBaseX = cx + ca * tipDist;
        let tipBaseY = cy + sa * tipDist;

        // tap cycle: 1.15 s period, quick dip toward the vessel
        let ph = time / 1.15;
        let pp = ph - Math.floor(ph);
        let tap = 0.0;
        if (pp < 0.26) {
            tap = Math.sin(pp / 0.26 * 3.14159);
        }
        let bob = Math.sin(time * 4.4) * 2.6;
        let dip = 10.0 + 15.0 * tap;
        let tx = tipBaseX - ca * dip;
        let ty = tipBaseY - sa * dip + bob * (1.0 - tap);

        // ripple at the vessel when the finger lands
        let rpp = ph - Math.floor(ph);
        if (rpp < 0.55) {
            let q = rpp / 0.55;
            this.drawArc(renderer, cx, cy, R * 0.72 + q * R * 1.4, 2.4, Color.rgba(255, 238, 200, clampA(170.0 * (1.0 - q))), 0.0, 6.2831853);
            this.drawArc(renderer, cx, cy, R * 0.5 + q * R * 0.85, 1.6, Color.rgba(255, 224, 160, clampA(115.0 * (1.0 - q))), 0.0, 6.2831853);
        }
        // soft target spot under the tip
        this.glowCircle(renderer, cx, cy, R * 1.4, 255, 238, 204, <i32>(45.0 + 45.0 * tap));

        renderer.save();
        renderer.transform(Mat2D.withTranslation(<f32>tx, <f32>ty));
        renderer.transform(Mat2D.withRotation(<f32>bestA));
        renderer.transform(Mat2D.withScale(<f32>hs, <f32>hs));
        // shadow
        let bodyFill = Color.rgba(252, 246, 232, 248);
        let edgeCol = Color.rgba(176, 132, 62, 242);
        renderer.save();
        renderer.transform(Mat2D.withTranslation(3.0, 5.0));
        this.fillRound(renderer, 37.0, -13.0, 27.0, 26.5, 12.5, Color.rgba(4, 3, 3, 150));
        this.fillRound(renderer, -0.5, -6.6, 44.0, 13.2, 6.6, Color.rgba(4, 3, 3, 150));
        renderer.restore();
        // ghostly wisp trailing from the wrist
        this.fillCircle(renderer, 68.0, 4.0, 7.5, Color.rgba(246, 238, 222, 78));
        this.fillCircle(renderer, 80.0, 8.0, 5.5, Color.rgba(246, 238, 222, 48));
        this.fillCircle(renderer, 90.0, 11.0, 3.6, Color.rgba(246, 238, 222, 26));
        // palm / fist
        this.fillRound(renderer, 37.0, -13.0, 27.0, 26.5, 12.5, bodyFill);
        this.strokeRound(renderer, 37.0, -13.0, 27.0, 26.5, 12.5, 1.8, edgeCol);
        // finger capsule fill + open outline (tip at origin)
        this.fillRound(renderer, -0.5, -6.6, 44.5, 13.2, 6.6, bodyFill);
        let op = new Path();
        op.moveTo(Vector.xy(37.0, -6.6));
        op.lineTo(Vector.xy(6.1, -6.6));
        op.cubicTo(Vector.xy(2.45, -6.6), Vector.xy(-0.5, -3.65), Vector.xy(-0.5, 0.0));
        op.cubicTo(Vector.xy(-0.5, 3.65), Vector.xy(2.45, 6.6), Vector.xy(6.1, 6.6));
        op.lineTo(Vector.xy(37.0, 6.6));
        this.paintStroke.gradient = null;
        this.paintStroke.color = edgeCol;
        this.paintStroke.thickness = 1.8;
        renderer.drawPath(op, this.paintStroke);
        // knuckle creases
        this.drawArc(renderer, 25.0, 0.0, 4.4, 1.2, Color.rgba(132, 104, 62, 110), -1.35, 1.35, 6);
        this.drawArc(renderer, 44.0, 1.0, 5.5, 1.1, Color.rgba(132, 104, 62, 85), 1.3, 4.4, 6);
        // fingertip glint
        this.glowCircle(renderer, 1.0, 0.0, 16.0, 255, 242, 212, 90);
        renderer.restore();
    }

    private drawTutorial(renderer: Renderer, time: f64, view: PlayView, sim: Sim): void {
        let tut = view.tut;
        if (!tut.on) {
            this.tutStepSeen = -1;
            return;
        }
        let p = this.portrait;
        let c = this.compact;

        // step-change animation clock (smooth slide/fade, no hard cuts)
        if (tut.step != this.tutStepSeen || time < this.tutStepT) {
            this.tutStepSeen = tut.step;
            this.tutStepT = time;
        }
        let appT = clampD((time - this.tutStepT) / 0.34, 0.0, 1.0);
        let ease = 1.0 - (1.0 - appT) * (1.0 - appT);
        let hInt = clampD(tut.hintT, 0.0, 1.0);
        let card = this.tutCard;

        // ghost-finger pointer on the target emitter (under the card so the card stays readable)
        if (tut.pointer >= 0 && tut.pointer < 5) {
            this.drawGhostFinger(renderer, time, tut.pointer);
        }

        // card slide offset
        let slide = (1.0 - ease) * (p ? 18.0 : (c ? 12.0 : 14.0));
        let ox = p ? 0.0 : (c ? 0.0 : -slide);
        let oy = p ? slide : (c ? slide : 0.0);
        let x = card.x + ox;
        let y = card.y + oy;
        let w = card.w;
        let h = card.h;
        let rad = p ? 24.0 : (c ? 22.0 : 20.0);

        renderer.save();
        renderer.modulateOpacity(ease);

        // shadow + glass panel
        let wrongPulse = tut.hint == 1 ? hInt : 0.0;
        let goodPulse = tut.hint == 2 ? hInt : 0.0;
        this.glowCircle(renderer, x + w * 0.5, y + h * 0.5, w * 0.7, 0, 0, 0, 120);
        if (wrongPulse > 0.0) {
            this.glowCircle(renderer, x + w * 0.5, y + h * 0.5, w * 0.66, 255, 80, 70, clampA(70.0 * wrongPulse));
        } else if (goodPulse > 0.0) {
            this.glowCircle(renderer, x + w * 0.5, y + h * 0.5, w * 0.66, 255, 214, 140, clampA(70.0 * goodPulse));
        }
        // shake on wrong tap
        let shakeX = 0.0;
        if (wrongPulse > 0.0) { shakeX = Math.sin(time * 62.0) * 4.0 * wrongPulse; }
        renderer.save();
        renderer.transform(Mat2D.withTranslation(<f32>shakeX, 0.0));
        // leather/glass body + inner depth
        this.fillRound(renderer, x, y + 4.0, w, h, rad, Color.rgba(0, 0, 0, 72));
        this.fillRoundGradStops(renderer, x, y, w, h, rad, [
            GradientStop(0.0, Color.rgba(35, 27, 20, 248)),
            GradientStop(0.5, Color.rgba(20, 15, 12, 250)),
            GradientStop(1.0, Color.rgba(9, 7, 6, 252)),
        ]);
        this.fillRoundGradStops(renderer, x + 2.0, y + 2.0, w - 4.0, h * 0.36, rad - 2.0, [
            GradientStop(0.0, Color.rgba(255, 232, 184, 24)),
            GradientStop(1.0, Color.rgba(255, 232, 184, 0)),
        ]);
        let tbh = h * 0.18;
        if (tbh > 36.0) { tbh = 36.0; }
        this.fillRoundGradStops(renderer, x + 2.0, y + h - tbh - 2.0, w - 4.0, tbh, rad - 2.0, [
            GradientStop(0.0, Color.rgba(0, 0, 0, 0)),
            GradientStop(1.0, Color.rgba(0, 0, 0, 60)),
        ]);
        this.strokeRound(renderer, x + 0.8, y + 0.8, w - 1.6, h - 1.6, rad, 1.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(166.0 + 40.0 * ease)));
        this.strokeRound(renderer, x + 6.6, y + 6.6, w - 13.2, h - 13.2, rad - 6.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 26));
        this.drawCornerMarks(renderer, x, y, w, h, p ? 16.0 : (c ? 12.0 : 14.0), Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130), 10.0);
        // gilt spine at the left edge of the card
        this.fillRoundGradStops(renderer, x + 14.0, y + 22.0, 3.6, h - 44.0, 1.8, [
            GradientStop(0.0, Color.rgba(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B, 235)),
            GradientStop(0.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 216)),
            GradientStop(1.0, Color.rgba(C_GOLD_LO_R, C_GOLD_LO_G, C_GOLD_LO_B, 216)),
        ]);
        if (wrongPulse > 0.0) {
            this.strokeRound(renderer, x, y, w, h, rad, 2.8, Color.rgba(255, 96, 84, clampA(238.0 * wrongPulse)));
        } else if (goodPulse > 0.0) {
            this.strokeRound(renderer, x, y, w, h, rad, 2.8, Color.rgba(255, 222, 150, clampA(224.0 * goodPulse)));
        }

        // pips
        if (p) {
            this.drawPips(renderer, x + 40.0, y + 30.0, tut.step);
        } else if (c) {
            this.drawPips(renderer, x + 40.0, y + 28.0, tut.step);
        } else {
            this.drawPips(renderer, x + 34.0, y + 24.0, tut.step);
        }

        // title + body
        let title = this.lblTutTitle;
        if (title != null) { title.set(tut.title); }
        if (p) {
            let tMaxW = w - 80.0;
            this.drawFit(renderer, title, x + 40.0, y + 44.0, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, tMaxW, false);
            this.layoutTutLines(tut.body, this.tutBodyW);
            this.drawTutLines(renderer, x + 40.0, y + 106.0, 33.0);
        } else if (c) {
            let tMaxW = this.tutBtnRect.x - 24.0 - (x + 168.0);
            this.drawFit(renderer, title, x + 168.0, y + 10.0, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, tMaxW, false);
            this.layoutTutLines(tut.body, this.tutBodyW);
            this.drawTutLines(renderer, x + 168.0, y + 50.0, 26.0);
        } else {
            let tMaxW = Math.min(w - 300.0, 460.0);
            this.drawFit(renderer, title, x + 34.0, y + 30.0, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, tMaxW, false);
            this.layoutTutLines(tut.body, this.tutBodyW);
            this.drawTutLines(renderer, x + 34.0, y + 74.0, 23.0);
        }

        // SKIP control (drawn offset; hit rect stays at its resting position)
        let sk = this.tutSkipRect;
        let hovSkip = this.hoverFor(111, sk, true);
        let skx = sk.x + ox + shakeX;
        let sky = sk.y + oy - 1.2 * hovSkip;
        this.fillRound(renderer, skx, sky + 2.0, sk.w, sk.h, sk.h * 0.5, Color.rgba(0, 0, 0, 66));
        this.fillRoundGradStops(renderer, skx, sky, sk.w, sk.h, sk.h * 0.5, [
            GradientStop(0.0, Color.rgba(36, 28, 21, 222)),
            GradientStop(1.0, Color.rgba(16, 12, 9, 230)),
        ]);
        this.strokeRound(renderer, skx + 0.6, sky + 0.6, sk.w - 1.2, sk.h - 1.2, sk.h * 0.5, 1.2, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, clampA(74.0 + 68.0 * hovSkip)));
        let skl = this.lblTutSkip;
        if (skl != null) { skl.set("SKIP"); }
        let sly = skl != null ? this.vCenterTop(skl, sky + sk.h * 0.5) : sky + sk.h * 0.5;
        this.drawLabel(renderer, skl, skx + sk.w * 0.5, sly, Color.rgba(238, 226, 204, clampA(194.0 + 40.0 * hovSkip)), 1, 1.0, 1.0, false);

        // primary button or action hint
        let br = this.tutBtnDraw;
        br.set(this.tutBtnRect.x + ox + shakeX, this.tutBtnRect.y + oy, this.tutBtnRect.w, this.tutBtnRect.h);
        if (tut.button != "") {
            let bl = this.lblTutBtn;
            if (bl != null) { bl.set(tut.button); }
            this.drawButton(renderer, br, bl, true, time, tut.pointerTappable, true, this.hoverFor(110, this.tutBtnRect), -1);
        } else {
            // action step: pulsing hint + animated marker
            let cxA = br.cx();
            let cyA = br.cy();
            let pulse = 0.5 + 0.5 * Math.sin(time * 4.4);
            let wrongHint = tut.hint == 1 && hInt > 0.02;
            let goodHint = tut.hint == 2 && hInt > 0.02;
            let hintStr = this.actionHint(tut.step);
            let hcR: i32 = C_GOLD_R;
            let hcG: i32 = C_GOLD_G;
            let hcB: i32 = C_GOLD_B;
            let aHint = 0.72 + 0.28 * pulse;
            if (wrongHint) {
                hintStr = tut.step == 4 ? "WAIT FOR THE GOLD GLOW" : "TAP THE MATCHING COLOR";
                hcR = 255; hcG = 124; hcB = 108;
                aHint = 1.0;
            } else if (goodHint) {
                hintStr = "PERFECT";
                hcR = 255; hcG = 232; hcB = 170;
                aHint = 1.0;
            }
            let col = Color.rgb(hcR, hcG, hcB);
            // hint chip backdrop
            let ah = this.lblTutAction;
            if (ah != null) { ah.set(hintStr); }
            if (ah != null) {
                let chipH = p ? 50.0 : (c ? 46.0 : 40.0);
                let cxp = cxA;
                let cyp = cyA;
                let chipMaxW = br.w;
                if (c) {
                    // compact bar: sit in the button + freed body space, left of SKIP
                    let slotL = this.tutBtnRect.x - 84.0;
                    let slotR = this.tutSkipRect.x - 10.0;
                    cxp = (slotL + slotR) * 0.5;
                    cyp = y + h * 0.5;
                    chipMaxW = slotR - slotL;
                } else if (!p) {
                    // landscape right column: center in the button rect
                    cxp = this.tutBtnRect.cx();
                    cyp = this.tutBtnRect.cy();
                    chipMaxW = w - (this.tutBtnRect.x - x) - 12.0;
                }
                let aFit = this.fitScale(ah, chipMaxW - 40.0);
                let chipW = ah.tw * aFit + 40.0;
                let chipX = cxp - chipW * 0.5;
                let chipY = cyp - chipH * 0.5;
                this.fillRound(renderer, chipX, chipY + 2.2, chipW, chipH, chipH * 0.5, Color.rgba(0, 0, 0, 72));
                this.fillRoundGradStops(renderer, chipX, chipY, chipW, chipH, chipH * 0.5, [
                    GradientStop(0.0, Color.rgba(32, 24, 17, 228)),
                    GradientStop(1.0, Color.rgba(12, 9, 7, 236)),
                ]);
                this.fillRoundGradStops(renderer, chipX + 2.0, chipY + 2.0, chipW - 4.0, chipH * 0.42, chipH * 0.42, [
                    GradientStop(0.0, Color.rgba(255, 236, 198, 18)),
                    GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
                ]);
                this.strokeRound(renderer, chipX + 0.7, chipY + 0.7, chipW - 1.4, chipH - 1.4, chipH * 0.5, 1.3, wrongHint ? Color.rgba(255, 110, 96, clampA(190.0 * hInt)) : Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(86.0 + 72.0 * pulse)));
                // pulsing diamond marker to the left of the label
                let dotX = chipX + 18.0;
                let dotY = chipY + chipH * 0.5;
                this.glowCircle(renderer, dotX, dotY, 12.0, hcR, hcG, hcB, clampA(80.0 * pulse));
                this.drawDiamond(renderer, dotX, dotY, 4.6, 4.6, col);
                this.drawArc(renderer, dotX, dotY, 6.5 + 3.2 * pulse, 1.1, Color.rgba(hcR, hcG, hcB, clampA(150.0 * (1.0 - pulse))), 0.0, 6.2831853);
                this.drawLabel(renderer, ah, cxp + 6.0, cyp - ah.th * aFit * 0.5, col, 1, aHint, aFit * (1.0 + 0.04 * (wrongHint || goodHint ? hInt : 0.0)), false);
            }
        }
        renderer.restore(); // shake
        renderer.restore(); // opacity
    }

    private actionHint(step: i32): string {
        if (step == 1) { return "TAP THE MATCHING VESSEL"; }
        if (step == 2) { return "CHAIN THE MATCHES"; }
        if (step == 4) { return "WAIT FOR GOLD · THEN TAP"; }
        if (step == 5) { return "TAP THE VEILED SPIRIT TWICE"; }
        if (step == 7) { return "TAP ANY ACTIVE VESSEL"; }
        return "TAP THE GLOWING VESSEL";
    }

    private layoutTutLines(body: string, maxW: f64): void {
        if (body != this.tutWrapBody || maxW != this.tutWrapW) {
            this.wrapTutBody(body, maxW);
        }
        let l0 = this.lblTutBody0;
        let l1 = this.lblTutBody1;
        let l2 = this.lblTutBody2;
        let l3 = this.lblTutBody3;
        if (l0 != null) { l0.set(this.tutLine0); }
        if (l1 != null) { l1.set(this.tutLine1); }
        if (l2 != null) { l2.set(this.tutLine2); }
        if (l3 != null) { l3.set(this.tutLine3); }
    }

    private drawTutLines(renderer: Renderer, x: f64, y: f64, lineH: f64): void {
        let col = Color.rgba(232, 222, 204, 238);
        let n = this.tutLineCount;
        if (n > 0) { this.drawLabel(renderer, this.lblTutBody0, x, y, col, 0, 1.0, 1.0, false); }
        if (n > 1) { this.drawLabel(renderer, this.lblTutBody1, x, y + lineH, col, 0, 1.0, 1.0, false); }
        if (n > 2) { this.drawLabel(renderer, this.lblTutBody2, x, y + lineH * 2.0, col, 0, 1.0, 1.0, false); }
        if (n > 3) { this.drawLabel(renderer, this.lblTutBody3, x, y + lineH * 3.0, col, 0, 1.0, 1.0, false); }
    }

    // New v2 play draw.
    drawPlay(renderer: Renderer, sim: Sim, time: f64, view: PlayView): void {
        this.beginFrame(time);
        this.lastRoot = 3;
        let p = this.portrait;
        let c = this.compact;
        let cx = this.bw * 0.5;

        this.drawLeads(renderer, time, view, sim);
        this.drawTopHud(renderer, sim, time, view);
        this.drawEmitterControls(renderer, sim, time, view);
        this.drawTutorial(renderer, time, view, sim);
        if (!view.tut.on) {
            this.drawStartBanner(renderer, sim, time, view.startBanner, view);
        }
        this.drawBurstBanner(renderer, time, view.burstT);
    }

    // ---- screens

    private drawModeButton(
        renderer: Renderer,
        rect: Rect,
        labelText: string,
        subText: string,
        icon: i32,
        time: f64,
        hov: f64,
        done: bool,
        streak: i32,
    ): void {
        let lift = 2.0 * hov;
        let x = rect.x;
        let y = rect.y - lift;
        let w = rect.w;
        let h = rect.h;
        let r = <f64>Math.min(h * 0.28, 15.0);
        if (h < 60.0) { r = h * 0.34; }
        let cx = x + w * 0.5;
        let cy = y + h * 0.5;
        if (hov > 0.01) {
            this.glowCircle(renderer, cx, cy, w * 0.55, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(42.0 * hov));
        }
        this.fillRound(renderer, x, y + 3.5, w, h, r, Color.rgba(0, 0, 0, 80));
        this.fillRoundGradStops(renderer, x, y, w, h, r, [
            GradientStop(0.0, Color.rgba(30, 23, 17, 238)),
            GradientStop(1.0, Color.rgba(13, 10, 8, 244)),
        ]);
        this.fillRoundGradStops(renderer, x + 1.5, y + 1.5, w - 3.0, h * 0.44, r - 1.5, [
            GradientStop(0.0, Color.rgba(255, 236, 198, 18)),
            GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
        ]);
        if (hov > 0.01) {
            this.fillRoundGradStops(renderer, x + 1.5, y + 1.5, w - 3.0, h - 3.0, r - 1.5, [
                GradientStop(0.0, Color.rgba(255, 234, 188, clampA(34.0 * hov))),
                GradientStop(1.0, Color.rgba(255, 234, 188, clampA(10.0 * hov))),
            ]);
        }
        this.strokeRound(renderer, x + 0.7, y + 0.7, w - 1.4, h - 1.4, r, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(112.0 + 108.0 * hov)));
        this.strokeRound(renderer, x + 3.4, y + 3.4, w - 6.8, h - 6.8, r - 2.2, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, clampA(18.0 + 14.0 * hov)));

        let ml = this.lblMenu;
        if (ml == null) { return; }
        ml.set(labelText);
        let mTh = ml.th;
        if (mTh < 1.0) { mTh = 1.0; }
        // Paddings/icon scale with the button, never fixed pixel offsets.
        let iconS = clampD(h * 0.21, 15.0, 24.0);
        let iconX = x + clampD(h * 0.30, 16.0, 34.0);
        let gap = clampD(h * 0.13, 7.0, 14.0);
        let lx = iconX + iconS * 0.5 + gap;
        let rpad = clampD(h * 0.18, 12.0, 20.0);
        let maxW = x + w - lx - rpad;
        let icol = hov > 0.05 ? Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B) : Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B);
        let sl = this.lblMenuSub;
        if (sl == null || subText == "") {
            this.drawIcon(renderer, icon, iconX, cy, iconS, icol, 1.9);
            this.drawFit(renderer, ml, lx, this.vCenterTop(ml, cy), Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, maxW);
            return;
        }
        let sL = sl;
        let sTh = this.textH(sL);
        let sgap = clampD(h * 0.055, 2.0, 6.0);
        let top = cy - (mTh + sgap + sTh) * 0.5;
        this.drawIcon(renderer, icon, iconX, cy, iconS, icol, 1.85);
        this.drawFit(renderer, ml, lx, top, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, maxW);
        if (done) {
            let stxt = streak > 1 ? "DONE · STREAK " + streak.toString() : "DONE TODAY";
            sL.set(stxt);
            let cr = clampD(h * 0.08, 5.0, 8.0);
            let sx0 = lx + cr;
            let sy0 = top + mTh + sgap + sTh * 0.5;
            this.drawCheck(renderer, sx0, sy0, cr, Color.rgb(176, 228, 170));
            this.drawFit(renderer, sL, sx0 + cr + 6.0, top + mTh + sgap, Color.rgb(196, 232, 184), 0, 1.0, maxW - cr * 2.0 - 6.0, false);
        } else {
            sL.set("PLAY TODAY");
            this.drawFit(renderer, sL, lx, this.vCenterTop(sL, top + mTh + sgap + sTh * 0.5), Color.rgba(226, 190, 128, 190), 0, 1.0, maxW, false);
        }
    }

    private drawTitleDailyChip(renderer: Renderer, time: f64, state: HomeState, dock: Rect, c: bool, p: bool): void {
        let chip = this.lblChip;
        if (chip == null) { return; }
        let done = state.dailyDone;
        let streak = state.dailyStreak;
        let txt = "DAILY SÉANCE READY";
        if (done) {
            txt = streak > 1 ? "DONE · " + streak.toString() + "-DAY STREAK" : "TODAY COMPLETE";
        }
        chip.set(txt);
        let x = 0.0;
        let y = 0.0;
        let w = 0.0;
        let h = 0.0;
        if (c) {
            x = dock.x + 22.0;
            y = dock.y + 130.0;
            w = dock.w - 44.0;
            h = 44.0;
        } else if (p) {
            x = this.pad;
            y = this.topPad;
            h = 54.0;
            let avail = this.muteRect.x - 14.0 - this.pad;
            if (avail < 120.0) { avail = 120.0; }
            w = Math.min(chip.tw + h * 1.15 + h * 0.55, avail);
        } else {
            x = this.pad;
            y = this.topPad;
            h = 46.0;
            let avail = this.muteRect.x - 16.0 - this.pad;
            if (avail < 140.0) { avail = 140.0; }
            w = Math.min(chip.tw + h * 1.15 + h * 0.55, avail);
        }
        let r = h * 0.5;
        this.fillRoundGradStops(renderer, x, y, w, h, r, [
            GradientStop(0.0, Color.rgba(30, 22, 16, 218)),
            GradientStop(1.0, Color.rgba(12, 9, 8, 226)),
        ]);
        this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, done ? 136 : 96));
        let dotP = 0.5 + 0.5 * Math.sin(time * 2.1);
        let isz = h * 0.30;
        let ix = x + h * 0.5;
        let iy = y + h * 0.5;
        if (done) {
            this.glowCircle(renderer, ix, iy, h * 0.52, 176, 228, 170, clampA(34.0 + 16.0 * dotP));
            this.drawCheck(renderer, ix, iy, isz * 0.62, Color.rgb(176, 228, 170));
        } else {
            this.drawIcon(renderer, 9, ix, iy, isz, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1.8);
        }
        let lx = x + h * 0.92;
        this.drawFit(renderer, chip, lx, this.vCenterTop(chip, iy), done ? Color.rgb(208, 228, 190) : Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, x + w - lx - h * 0.24, false);
    }

    drawTitle(renderer: Renderer, time: f64, muted: bool, state: HomeState): void {
        this.beginFrame(time);
        this.lastRoot = 0;
        let p = this.portrait;
        let c = this.compact;
        let cx = this.bw * 0.5;
        let dock = this.titleDock;

        // Backdrop scrims protect the type without veiling the séance hero.
        if (p) {
            this.fillRectGradV(renderer, 0.0, 0.0, this.bw, this.topPad + 300.0, [
                GradientStop(0.0, Color.rgba(4, 3, 3, 140)),
                GradientStop(0.55, Color.rgba(4, 3, 3, 52)),
                GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
            ]);
            let sy = Math.max(200.0, dock.y - 150.0);
            this.fillRectGradV(renderer, 0.0, sy, this.bw, this.bh - sy, [
                GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
                GradientStop(0.45, Color.rgba(4, 3, 3, 96)),
                GradientStop(1.0, Color.rgba(4, 3, 3, 178)),
            ]);
        } else if (c) {
            this.fillRound(renderer, dock.x + 6.0, dock.y + 10.0, dock.w, dock.h, 28.0, Color.rgba(0, 0, 0, 110));
            this.drawGlassPanel(renderer, dock.x, dock.y, dock.w, dock.h, 28.0, time, C_GOLD_R, C_GOLD_G, C_GOLD_B, 30, 24.0);
            this.fillRectGradH(renderer, this.bw - 380.0, 0.0, 380.0, 160.0, [
                GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
                GradientStop(1.0, Color.rgba(4, 3, 3, 104)),
            ]);
        } else {
            this.fillRectGradV(renderer, 0.0, 0.0, this.bw, 250.0, [
                GradientStop(0.0, Color.rgba(4, 3, 3, 136)),
                GradientStop(0.55, Color.rgba(4, 3, 3, 44)),
                GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
            ]);
            let sy = Math.max(300.0, dock.y - 140.0);
            this.fillRectGradV(renderer, 0.0, sy, this.bw, this.bh - sy, [
                GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
                GradientStop(0.42, Color.rgba(4, 3, 3, 108)),
                GradientStop(1.0, Color.rgba(4, 3, 3, 214)),
            ]);
            this.drawGlassPanel(renderer, dock.x, dock.y, dock.w, dock.h, 24.0, time, C_GOLD_R, C_GOLD_G, C_GOLD_B, 26, 18.0);
        }

        // Wordmark lockup, measured so tagline + ornament rule never collide.
        let wm = this.lblWordmark;
        if (wm != null) { wm.set("SPECTRAL SORT"); }
        let lcx = c ? dock.cx() : cx;
        let wmY = 0.0;
        let wmMax = 0.0;
        if (p) {
            wmY = this.topPad + 54.0 + 18.0;
            wmMax = Math.min(this.bw - this.pad * 2.0 - 40.0, 660.0);
        } else if (c) {
            wmY = dock.y + 18.0;
            wmMax = dock.w - 80.0;
        } else {
            wmY = this.topPad + 46.0 + 14.0;
            wmMax = Math.min(this.bw - this.pad * 2.0 - 80.0, 820.0);
        }
        let wmSc = wm != null ? this.fitScale(wm, wmMax) : 1.0;
        let wmH = wm != null ? wm.th * wmSc : 60.0;
        if (wm != null) {
            let wl = c ? 200.0 : (p ? 260.0 : 340.0);
            this.glowCircle(renderer, lcx, wmY + wmH * 0.5, wl, 255, 214, 150, 30);
            this.drawFit(renderer, wm, lcx, wmY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, wmMax);
            let halfW = wm.tw * wmSc * 0.5;
            if (!c) {
                let midY = wmY + wmH * 0.5;
                let reach = p ? 64.0 : 200.0;
                let gapW = p ? 28.0 : 40.0;
                if (lcx - halfW - gapW - reach > this.pad + 8.0) {
                    let lx0 = lcx - halfW - gapW;
                    let lx1 = lx0 - reach;
                    this.drawLine(renderer, lx1, midY, lx0, midY, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 112));
                    this.drawLine(renderer, lx1, midY, lx1 + reach * 0.38, midY, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 190));
                    this.drawDiamond(renderer, lx0 + 12.0, midY, 3.6, 3.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 172));
                    let rx0 = lcx + halfW + gapW;
                    let rx1 = rx0 + reach;
                    this.drawLine(renderer, rx0, midY, rx1, midY, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 112));
                    this.drawLine(renderer, rx1 - reach * 0.38, midY, rx1, midY, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 190));
                    this.drawDiamond(renderer, rx0 - 12.0, midY, 3.6, 3.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 172));
                }
            }
            for (let i = 0; i < 3; i++) {
                let tw = 0.5 + 0.5 * Math.sin(time * 0.8 + <f64>i * 2.1 + 0.4);
                if (tw > 0.55) {
                    let gx = lcx + (i == 0 ? -halfW - 26.0 : (i == 1 ? halfW + 28.0 : halfW * 0.42));
                    let gy = wmY + (i == 2 ? -2.0 : (i == 0 ? wmH * 0.72 : wmH * 0.16));
                    this.drawDiamond(renderer, gx, gy, 3.2, 3.2, Color.rgba(255, 240, 200, clampA((tw - 0.55) * 360.0)));
                }
            }
        }
        let sub = this.lblSubtitle;
        if (sub != null) { sub.set("A HAUNTED FLOW OF SPIRITS"); }
        let subY = wmY + wmH + (p ? 8.0 : (c ? 5.0 : 6.0));
        let subMax = p ? this.bw - this.pad * 2.0 - 40.0 : (c ? dock.w - 80.0 : 720.0);
        this.drawFit(renderer, sub, lcx, subY, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, 1.0, subMax, false);
        let subH = sub != null ? sub.th * this.fitScale(sub, subMax) : 20.0;
        let ry = subY + subH + (p ? 12.0 : (c ? 8.0 : 10.0));
        let rHalf = c ? Math.min(180.0, dock.w * 0.30) : (p ? 146.0 : 210.0);
        let breath = <i32>(178.0 + 52.0 * (0.5 + 0.5 * Math.sin(time * 1.6)));
        this.drawOrnamentRule(renderer, lcx, ry, rHalf, breath, 1.4, c ? 4.2 : 3.6);
        this.drawRuleGlint(renderer, lcx, ry, rHalf, time, 190);

        this.drawTitleDailyChip(renderer, time, state, dock, c, p);

        // Primary CTA
        let pl = this.lblPrimary;
        if (pl != null) {
            if (state.hasProgress) {
                let cl = state.contLevel;
                if (cl < 1) { cl = 1; }
                if (cl > 300) { cl = 300; }
                pl.set("CONTINUE · LEVEL " + pad2(cl));
            } else {
                pl.set("BEGIN THE SÉANCE");
            }
        }
        let hovA = this.hoverFor(0, this.titleA);
        this.drawButton(renderer, this.titleA, pl, true, time, true, true, hovA, state.hasProgress ? 6 : 0);

        // 2x2 modes
        this.drawModeButton(renderer, this.titleB, "CHAPTERS", "", 2, time, this.hoverFor(1, this.titleB), false, 0);
        this.drawModeButton(renderer, this.titleC, "DAILY SÉANCE", "sub", 9, time, this.hoverFor(2, this.titleC), state.dailyDone, state.dailyStreak);
        this.drawModeButton(renderer, this.titleD, "WEEKLY HAUNT", "", 10, time, this.hoverFor(3, this.titleD), false, 0);
        this.drawModeButton(renderer, this.titleE, "MIDNIGHT LOOP", "", 11, time, this.hoverFor(4, this.titleE), false, 0);
        let ml = this.lblMenu;
        if (ml != null) { ml.set("SPIRIT ALBUM"); }
        this.drawButton(renderer, this.titleF, ml, false, time, true, false, this.hoverFor(5, this.titleF), 8);

        // Mute chip (top-right safe area)
        let mr = this.muteRect;
        let hovM = this.hoverFor(6, mr);
        let mw = mr.w;
        let mh = mr.h;
        let mx = mr.x;
        let my = mr.y - 1.5 * hovM;
        let mrR = mh * 0.5;
        if (hovM > 0.01) {
            this.glowCircle(renderer, mx + mw * 0.5, my + mh * 0.5, mw * 0.58, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(30.0 * hovM));
        }
        this.fillRound(renderer, mx, my + 3.0, mw, mh, mrR, Color.rgba(0, 0, 0, 80));
        this.fillRoundGradStops(renderer, mx, my, mw, mh, mrR, [
            GradientStop(0.0, Color.rgba(28, 21, 16, 224)),
            GradientStop(1.0, Color.rgba(12, 9, 8, 232)),
        ]);
        this.fillRoundGradStops(renderer, mx + 2.0, my + 2.0, mw - 4.0, mh * 0.44, mrR - 2.0, [
            GradientStop(0.0, Color.rgba(255, 236, 198, 20)),
            GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
        ]);
        this.strokeRound(renderer, mx + 0.7, my + 0.7, mw - 1.4, mh - 1.4, mrR, 1.3, muted ? Color.rgba(200, 186, 160, clampA(70.0 + 54.0 * hovM)) : Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(140.0 + 90.0 * hovM)));
        this.strokeRound(renderer, mx + 4.0, my + 4.0, mw - 8.0, mh - 8.0, mrR - 4.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 20));
        let m = this.lblMute;
        if (m != null) {
            m.set(muted ? "SOUND OFF" : "SOUND ON");
            let isz = mh * 0.28;
            let padX = mh * 0.48;
            let icol = muted ? Color.rgba(206, 192, 168, 150) : (hovM > 0.05 ? Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B) : Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.drawIcon(renderer, muted ? 5 : 4, mx + padX, my + mh * 0.5, isz, icol, 1.8);
            let lx = mx + padX + isz * 0.5 + mh * 0.20;
            this.drawFit(renderer, m, lx, this.vCenterTop(m, my + mh * 0.5), muted ? Color.rgba(220, 208, 190, 160) : Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, mx + mw - lx - mh * 0.30, false);
        }

        // Hint: compact only, kept well above the bottom watermark / safe area.
        // Desktop and portrait rely on the tagline + mode labels so nothing
        // sits in the bottom bar zone.
        if (c) {
            let hint = this.lblHint;
            if (hint != null) {
                hint.set("Tap the vessel that matches each lead spirit.");
                let albBot = this.titleF.y + this.titleF.h;
                let hry = albBot + 52.0;
                this.drawOrnamentRule(renderer, dock.cx(), hry, Math.min(170.0, dock.w * 0.30), 116, 1.2, 3.0);
                this.drawFit(renderer, hint, dock.cx(), hry + 16.0, Color.rgba(230, 216, 190, 186), 1, 1.0, dock.w - 56.0);
            }
        }
    }

    drawChapters(renderer: Renderer, time: f64, maxLevel: i32, stars: StaticArray<i32>): void {
        this.beginFrame(time);
        this.lastRoot = 1;
        let p = this.portrait;
        let c = this.compact;
        this.chapMaxLevel = maxLevel;
        this.dimScreen(renderer, 196);
        this.fillRectGradV(renderer, 0.0, 0.0, this.bw, this.bh, [
            GradientStop(0.0, Color.rgba(26, 20, 15, 44)),
            GradientStop(0.5, Color.rgba(8, 6, 5, 12)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 92)),
        ]);
        let cx = this.bw * 0.5;

        // Editorial header (measured layout, never colliding with back/title/rule)
        let ttl = this.lblScreenTitle;
        if (ttl != null) { ttl.set("CHAPTERS"); }
        let ty = this.topPad;
        let ttlMax = p ? Math.min(this.bw - 2.0 * (this.pad + this.backRect.w + 18.0), 560.0) : (c ? 560.0 : 620.0);
        let ttlSc = ttl != null ? this.fitScale(ttl, ttlMax) : 1.0;
        let ttlH = ttl != null ? ttl.th * ttlSc : 48.0;
        this.glowCircle(renderer, cx, ty + ttlH * 0.5, p ? 250.0 : 280.0, 255, 214, 150, 24);
        this.drawFit(renderer, ttl, cx, ty, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, ttlMax);
        let ruleY = ty + ttlH + (p ? 8.0 : (c ? 6.0 : 8.0));
        this.drawOrnamentRule(renderer, cx, ruleY, p ? 130.0 : (c ? 160.0 : 140.0), 168, 1.3, 3.2);
        let sub = this.lblScreenSub;
        if (sub != null) { sub.set("TWELVE ROOMS · THREE HUNDRED SÉANCES"); }
        let sy = ruleY + (p ? 14.0 : (c ? 10.0 : 12.0));
        let subMax = p ? Math.min(this.bw - this.pad * 2.0 - 20.0, 640.0) : (c ? 660.0 : 720.0);
        this.drawFit(renderer, sub, cx, sy, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, 1.0, subMax, false);
        this.drawBackButton(renderer, this.backRect, this.hoverFor(17, this.backRect));

        let tagL = this.lblChTag;
        let nameL = this.lblChName;
        let starL = this.lblChStars;
        let hintL = this.lblChHint;
        let numL = this.lblChNum;
        for (let ch = 0; ch < 12; ch++) {
            let col = ch % this.chapCols;
            let row = ch / this.chapCols;
            let bx = this.chapX + <f64>col * (this.chapCellW + this.chapGap);
            let by = this.chapY + <f64>row * (this.chapCellH + this.chapGap);
            let w = this.chapCellW;
            let h = this.chapCellH;
            let unlocked = maxLevel > ch * 25;
            let current = unlocked && maxLevel > 0 && ((maxLevel - 1) / 25) == ch;
            let sSum = 0;
            for (let i = 0; i < 25; i++) {
                let g = ch * 25 + i;
                if (g < stars.length) { sSum += stars[g]; }
            }
            let hRect = new Rect();
            hRect.set(bx, by, w, h);
            let hov = this.hoverFor(20 + ch, hRect, unlocked);
            let y = by - 2.0 * hov;
            let x = bx;
            let rad = clampD((w < h ? w : h) * 0.07, 12.0, 18.0);
            let pd = clampD((w < h ? w : h) * 0.06, 10.0, 18.0);
            let tR = CHAP_TOP_R[ch]; let tG = CHAP_TOP_G[ch]; let tB = CHAP_TOP_B[ch];
            let bR = CHAP_BOT_R[ch]; let bG = CHAP_BOT_G[ch]; let bB = CHAP_BOT_B[ch];
            let aR = CHAP_ACC_R[ch]; let aG = CHAP_ACC_G[ch]; let aB = CHAP_ACC_B[ch];
            if (unlocked) {
                let pl = 0.5 + 0.5 * Math.sin(time * 3.0 + <f64>ch * 0.35);
                if (current) {
                    this.glowCircle(renderer, x + w * 0.5, y + h * 0.5, w * 0.62, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(42.0 + 42.0 * pl));
                } else if (hov > 0.01) {
                    this.glowCircle(renderer, x + w * 0.5, y + h * 0.5, w * 0.60, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(34.0 * hov));
                }
                // leather plate tinted by chapter palette
                let topC = Color.rgba(this.mix(34, tR, 0.20), this.mix(27, tG, 0.16), this.mix(20, tB, 0.12), 246);
                let botC = Color.rgba(this.mix(18, bR, 0.30), this.mix(13, bG, 0.24), this.mix(10, bB, 0.22), 248);
                this.fillRoundGradStops(renderer, x, y, w, h, rad, [
                    GradientStop(0.0, topC),
                    GradientStop(0.55, Color.rgba(this.mix(24, tR, 0.10), this.mix(18, tG, 0.08), this.mix(14, tB, 0.06), 248)),
                    GradientStop(1.0, botC),
                ]);
                this.glowCircle(renderer, x + w * 0.80, y + h * 0.20, w * 0.46, aR, aG, aB, current ? clampA(38.0 + 18.0 * pl) : 24);
                this.fillRoundGradStops(renderer, x + 2.0, y + 2.0, w - 4.0, h * 0.36, rad - 2.0, [
                    GradientStop(0.0, Color.rgba(255, 238, 206, 22)),
                    GradientStop(1.0, Color.rgba(255, 238, 206, 0)),
                ]);
                if (current) {
                    // slow card sheen on the active chapter
                    let u = time * 0.16 + 0.11 - Math.floor(time * 0.16 + 0.11);
                    let sw = w * 0.22;
                    let sx0 = x + rad + sw * 0.5 + u * (w - rad * 2.0 - sw);
                    this.fillRoundGradHStops(renderer, sx0 - sw * 0.5, y + 2.0, sw, h * 0.15, h * 0.075, [
                        GradientStop(0.0, Color.rgba(255, 244, 220, 0)),
                        GradientStop(0.5, Color.rgba(255, 244, 220, 30)),
                        GradientStop(1.0, Color.rgba(255, 244, 220, 0)),
                    ]);
                }
                this.strokeRound(renderer, x + 0.8, y + 0.8, w - 1.6, h - 1.6, rad, current ? 2.4 : 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, current ? 255 : clampA(128.0 + 84.0 * hov)));
                this.strokeRound(renderer, x + 5.2, y + 5.2, w - 10.4, h - 10.4, rad - 4.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, current ? 42 : clampA(18.0 + 14.0 * hov)));
                if (current) {
                    this.strokeRound(renderer, x - 4.0, y - 4.0, w + 8.0, h + 8.0, rad + 4.0, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(55.0 + 105.0 * pl)));
                }
                this.drawCornerMarks(renderer, x, y, w, h, p ? 12.0 : (c ? 15.0 : 14.0), Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, current ? 168 : clampA(74.0 + 62.0 * hov)), 9.0);
            } else {
                this.fillRoundGradStops(renderer, x, y, w, h, rad, [
                    GradientStop(0.0, Color.rgba(22, 18, 15, 228)),
                    GradientStop(1.0, Color.rgba(11, 9, 8, 236)),
                ]);
                this.strokeRound(renderer, x + 0.8, y + 0.8, w - 1.6, h - 1.6, rad, 1.3, Color.rgba(190, 176, 154, 52));
                this.strokeRound(renderer, x + 5.2, y + 5.2, w - 10.4, h - 10.4, rad - 4.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 12));
                this.drawCornerMarks(renderer, x, y, w, h, p ? 11.0 : (c ? 14.0 : 13.0), Color.rgba(190, 176, 154, 36), 9.0);
            }

            // top row: chapter tag + star total (fitted, never overlapping)
            let tagY = y + pd * 0.70;
            let shortTag = w < 280.0;
            let starR = clampD(h * 0.032, 6.5, 9.0);
            let starReserve = 0.0;
            if (unlocked && starL != null) {
                starL.set(sSum.toString() + " / 75");
                starReserve = starL.tw + starR * 2.0 + 12.0;
            }
            if (tagL != null) {
                tagL.set(shortTag ? ("CH. " + romanNum(ch + 1)) : ("CHAPTER " + romanNum(ch + 1)));
                this.drawFit(renderer, tagL, x + pd, tagY, unlocked ? Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B) : Color.rgba(200, 188, 168, 112), 0, 1.0, w - pd * 2.0 - starReserve, false);
            }
            if (unlocked && starL != null) {
                let tw = starL.tw;
                let sxr = x + w - pd;
                this.drawStar(renderer, sxr - tw - starR - 6.0, tagY + starL.th * 0.5, starR, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), true);
                this.drawLabel(renderer, starL, sxr, tagY, Color.rgba(240, 226, 200, 212), 2, 1.0, 1.0, false);
            }

            // chapter numeral medallion + name
            let mcy = y + h * (h < 215.0 ? 0.33 : 0.35);
            let rM = clampD((w < h ? w : h) * 0.095, 15.0, 26.0);
            let mcx = x + w * 0.5;
            if (unlocked) {
                this.fillCircle(renderer, mcx, mcy, rM, Color.rgba(15, 11, 8, 224));
                this.strokeCircle(renderer, mcx, mcy, rM, 1.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 205));
                this.strokeCircle(renderer, mcx, mcy, rM - 4.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 34));
                this.drawDiamond(renderer, mcx - rM - 30.0, mcy, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130));
                this.drawDiamond(renderer, mcx + rM + 30.0, mcy, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130));
                this.drawLine(renderer, mcx - rM - 12.0, mcy, mcx - rM - 23.0, mcy, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 120));
                this.drawLine(renderer, mcx + rM + 12.0, mcy, mcx + rM + 23.0, mcy, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 120));
            } else {
                this.fillCircle(renderer, mcx, mcy, rM, Color.rgba(12, 10, 8, 190));
                this.strokeCircle(renderer, mcx, mcy, rM, 1.4, Color.rgba(190, 176, 154, 72));
            }
            if (numL != null) {
                numL.set(romanNum(ch + 1));
                let fitN = this.fitScale(numL, rM * 1.45);
                let nyN = mcy - numL.th * (0.5 + (numL.vc - 0.5) * fitN);
                this.drawLabel(renderer, numL, mcx, nyN, unlocked ? (current ? Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B) : Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B)) : Color.rgba(204, 190, 166, 130), 1, 1.0, fitN, false);
            }

            // chapter name (wrapped up to 2 lines, centered)
            let barH = clampD(h * 0.032, 6.0, 8.0);
            let barY = y + h - pd * 0.80 - barH - 8.0;
            let hintB = 0.0;
            if (!unlocked && hintL != null) {
                let ls = p ? 21.0 : (c ? 19.5 : 15.0);
                hintB = hintL.th * 1.0 + 10.0;
            }
            if (nameL != null) {
                let nTh = this.textH(nameL);
                let nLH = nTh * 1.07;
                let nm = CHAPTER_NAMES[ch].toUpperCase();
                let lines = this.wrapInto(nameL, nm, w - pd * 2.0, 2, this.wrapA);
                let blockH = <f64>lines * nLH;
                let regionTop = mcy + rM + clampD(h * 0.035, 6.0, 10.0);
                let regionBot = unlocked ? (barY - 8.0) : (y + h - pd * 0.80 - hintB);
                let ny = regionTop + (regionBot - regionTop - blockH) * 0.5;
                if (ny < regionTop) { ny = regionTop; }
                let nameCol = unlocked ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgba(214, 202, 184, 118);
                this.drawWrappedLines(renderer, nameL, this.wrapA, lines, x + w * 0.5, ny, nLH, nameCol, 1, false);
            }

            if (unlocked) {
                let barW = w - pd * 2.0;
                this.fillRound(renderer, x + pd, barY - 1.5, barW + 3.0, barH + 3.0, (barH + 3.0) * 0.5, Color.rgba(8, 6, 5, 160));
                this.fillRound(renderer, x + pd, barY, barW, barH, barH * 0.5, Color.rgba(255, 246, 230, 28));
                let frac = clampD(<f64>sSum / 75.0, 0.0, 1.0);
                if (frac > 0.001) {
                    let fw = barW * frac;
                    if (fw < barH) { fw = barH; }
                    if (sSum >= 75) {
                        this.fillRoundGradHStops(renderer, x + pd, barY, fw, barH, barH * 0.5, [
                            GradientStop(0.0, Color.rgba(232, 186, 104, 255)),
                            GradientStop(1.0, Color.rgba(255, 238, 190, 255)),
                        ]);
                    } else {
                        this.fillRoundGradHStops(renderer, x + pd, barY, fw, barH, barH * 0.5, [
                            GradientStop(0.0, Color.rgba(170, 122, 58, 255)),
                            GradientStop(1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 255)),
                        ]);
                    }
                    if (frac > 0.04) {
                        this.fillCircle(renderer, x + pd + fw - barH * 0.5, barY + barH * 0.5, barH * 0.34, Color.rgba(255, 246, 220, 235));
                    }
                }
                if (sSum >= 75) {
                    let gl = 0.5 + 0.5 * Math.sin(time * 3.0 + <f64>ch * 0.5);
                    this.glowCircle(renderer, x + w - pd - 14.0, barY + barH * 0.5, 26.0, 255, 222, 150, clampA(46.0 + 44.0 * gl));
                }
            } else if (hintL != null) {
                let ht = ch > 0 ? (shortTag ? ("FINISH CH. " + romanNum(ch)) : ("FINISH CHAPTER " + romanNum(ch))) : "LOCKED";
                hintL.set(ht);
                let ls = p ? 21.0 : (c ? 19.5 : 15.0);
                let maxHW = w - pd * 2.0 - ls * 1.2 - 8.0;
                let fitH = this.fitScale(hintL, maxHW);
                let totalW = ls * 1.2 + 8.0 + hintL.tw * fitH;
                let sx0 = x + w * 0.5 - totalW * 0.5;
                let hy = y + h - pd * 0.80 - hintL.th * fitH;
                this.drawLock(renderer, sx0 + ls * 0.55, hy + hintL.th * fitH * 0.5 - ls * 0.06, ls * 1.05, Color.rgba(200, 186, 164, 132));
                this.drawLabel(renderer, hintL, sx0 + ls * 1.2 + 8.0, hy, Color.rgba(200, 186, 164, 138), 0, 1.0, fitH, false);
            }
        }
    }

    chapterAt(): i32 {
        for (let ch = 0; ch < 12; ch++) {
            let col = ch % this.chapCols;
            let row = ch / this.chapCols;
            let x = this.chapX + <f64>col * (this.chapCellW + this.chapGap);
            let y = this.chapY + <f64>row * (this.chapCellH + this.chapGap);
            if (this.pdx >= x && this.pdx <= x + this.chapCellW && this.pdy >= y && this.pdy <= y + this.chapCellH) {
                if (this.chapMaxLevel > ch * 25) { return ch; }
                return -1;
            }
        }
        return -1;
    }

    drawLevels(renderer: Renderer, time: f64, chapter: i32, maxLevel: i32, stars: StaticArray<i32>): void {
        this.beginFrame(time);
        this.lastRoot = 2;
        let p = this.portrait;
        let c = this.compact;
        let ch = chapter;
        if (ch < 0) { ch = 0; }
        if (ch > 11) { ch = 11; }
        this.dimScreen(renderer, 196);
        this.fillRectGradV(renderer, 0.0, 0.0, this.bw, this.bh, [
            GradientStop(0.0, Color.rgba(26, 20, 15, 46)),
            GradientStop(0.5, Color.rgba(8, 6, 5, 12)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 96)),
        ]);
        let cx = this.bw * 0.5;
        let cname = CHAPTER_NAMES[ch].toUpperCase();
        let tR = CHAP_TOP_R[ch]; let tG = CHAP_TOP_G[ch]; let tB = CHAP_TOP_B[ch];
        let aR = CHAP_ACC_R[ch]; let aG = CHAP_ACC_G[ch]; let aB = CHAP_ACC_B[ch];
        let sSum = 0;
        for (let i = 0; i < 25; i++) {
            let g = ch * 25 + i;
            if (g < stars.length) { sSum += stars[g]; }
        }

        // Header
        let rangeTxt = "LEVELS " + (ch * 25 + 1).toString() + " – " + (ch * 25 + 25).toString();
        if (p) {
            let tag = this.lblHeaderSmall;
            if (tag != null) {
                tag.set("CHAPTER " + romanNum(ch + 1));
                let ty = this.topPad + 18.0;
                let tw = tag.tw;
                this.drawLabel(renderer, tag, cx, ty, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, 1.0, 1.0, false);
                let ly = ty + tag.th * 0.5;
                let l0 = cx - tw * 0.5 - 18.0;
                let r0 = cx + tw * 0.5 + 18.0;
                this.drawLine(renderer, l0 - 54.0, ly, l0, ly, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130));
                this.drawLine(renderer, r0, ly, r0 + 54.0, ly, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130));
                this.drawDiamond(renderer, l0 - 62.0, ly, 3.0, 3.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 160));
                this.drawDiamond(renderer, r0 + 62.0, ly, 3.0, 3.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 160));
            }
            let titleY = this.topPad + 86.0;
            let big = this.lblChapterBig;
            let bigMax = this.bw - this.pad * 2.0;
            if (big != null) {
                big.set(cname);
                let bsc = this.fitScale(big, bigMax);
                let bh2 = big.th * bsc;
                this.glowCircle(renderer, cx, titleY + bh2 * 0.5, 250.0, 255, 214, 150, 24);
                this.drawFit(renderer, big, cx, titleY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, bigMax);
                let ruleY = titleY + bh2 + 10.0;
                this.drawOrnamentRule(renderer, cx, ruleY, 120.0, 158, 1.3, 3.2);
                let chipCy = ruleY + 14.0 + 23.0;
                this.drawStarChip(renderer, cx, chipCy, sSum, 75, time);
                let rng = this.lblHeaderSmall;
                if (rng != null) {
                    rng.set(rangeTxt);
                    this.drawFit(renderer, rng, cx, chipCy + 23.0 + 8.0, Color.rgba(214, 200, 176, 164), 1, 1.0, bigMax, false);
                }
            }
        } else if (c) {
            let hd = this.lblHeader;
            let hdMax = this.bw - 2.0 * (this.backRect.x + this.backRect.w + 26.0);
            if (hd != null) {
                hd.set("CHAPTER " + romanNum(ch + 1) + " · " + cname);
                let hsc = this.fitScale(hd, hdMax);
                let hh = hd.th * hsc;
                this.drawFit(renderer, hd, cx, 8.0, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, hdMax);
                let ruleY = 8.0 + hh + 4.0;
                this.drawOrnamentRule(renderer, cx, ruleY, 150.0, 152, 1.2, 3.0);
                let chipCy = ruleY + 10.0 + 23.0;
                this.drawStarChip(renderer, cx, chipCy, sSum, 75, time);
                let rng = this.lblHeaderSmall;
                if (rng != null) {
                    rng.set(rangeTxt);
                    this.drawFit(renderer, rng, this.bw - this.pad, 82.0, Color.rgba(214, 200, 176, 170), 2, 1.0, 300.0, false);
                }
            }
        } else {
            let ov = this.lblOverline;
            if (ov != null) {
                ov.set("CHAPTER " + romanNum(ch + 1));
                let ty = 16.0;
                let tw = ov.tw;
                this.drawLabel(renderer, ov, cx, ty, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, 1.0, 1.0, false);
                let ly = ty + ov.th * 0.5;
                let l0 = cx - tw * 0.5 - 18.0;
                let r0 = cx + tw * 0.5 + 18.0;
                this.drawLine(renderer, l0 - 64.0, ly, l0, ly, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 122));
                this.drawLine(renderer, r0, ly, r0 + 64.0, ly, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 122));
                this.drawDiamond(renderer, l0 - 72.0, ly, 3.0, 3.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 160));
                this.drawDiamond(renderer, r0 + 72.0, ly, 3.0, 3.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 160));
            }
            let titleY = 40.0;
            let hd = this.lblHeader;
            let hdMax = this.bw - 2.0 * (this.pad + this.backRect.w + 40.0);
            if (hd != null) {
                hd.set(cname);
                let hsc = this.fitScale(hd, hdMax);
                let hh = hd.th * hsc;
                this.drawFit(renderer, hd, cx, titleY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, hdMax);
                let ruleY = titleY + hh + 8.0;
                this.drawOrnamentRule(renderer, cx, ruleY, 140.0, 156, 1.2, 3.0);
                let chipCy = ruleY + 12.0 + 18.0;
                this.drawStarChip(renderer, cx, chipCy, sSum, 75, time);
                let rng = this.lblHeaderSmall;
                if (rng != null) {
                    rng.set(rangeTxt);
                    this.drawFit(renderer, rng, cx, chipCy + 18.0 + 8.0, Color.rgba(214, 200, 176, 164), 1, 1.0, hdMax, false);
                }
            }
        }
        this.drawBackButton(renderer, this.backRect, this.hoverFor(17, this.backRect));

        // 5x5 tile grid
        let cell = this.gridCell;
        let gap = this.gridGap;
        let tn = this.lblTile;
        let tr = this.tmpRect;
        for (let i = 0; i < 25; i++) {
            let g = ch * 25 + i;
            let col = i % 5;
            let row = i / 5;
            let bx = this.gridX + <f64>col * (cell + gap);
            let by = this.gridY + <f64>row * (cell + gap);
            let unlocked = g < maxLevel;
            let st = g < stars.length ? stars[g] : 0;
            let done = st > 0;
            let current = g == maxLevel - 1 && unlocked;
            tr.set(bx, by, cell, cell);
            let hov = unlocked ? this.hoverFor(32 + i, tr) : 0.0;
            let x = bx;
            let y = by - 2.0 * hov;
            let rad = cell * 0.17;
            if (unlocked) {
                let pl = 0.5 + 0.5 * Math.sin(time * 3.2 + <f64>i * 0.22);
                if (current) {
                    this.glowCircle(renderer, x + cell * 0.5, y + cell * 0.5, cell * 0.86, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(48.0 + 54.0 * pl));
                } else if (hov > 0.01) {
                    this.glowCircle(renderer, x + cell * 0.5, y + cell * 0.5, cell * 0.80, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(56.0 * hov));
                }
                this.fillRound(renderer, x, y + cell * 0.025, cell, cell, rad, Color.rgba(0, 0, 0, 74));
                let topR = this.mix(40, tR, 0.12);
                let topG = this.mix(30, tG, 0.10);
                let topB = this.mix(21, tB, 0.08);
                let botR = this.mix(18, tR, 0.16);
                let botG = this.mix(14, tG, 0.12);
                let botB = this.mix(11, tB, 0.10);
                this.fillRoundGradStops(renderer, x, y, cell, cell, rad, [
                    GradientStop(0.0, Color.rgba(done ? topR : 30, done ? topG : 24, done ? topB : 18, 244)),
                    GradientStop(1.0, Color.rgba(done ? botR : 17, done ? botG : 13, done ? botB : 10, 246)),
                ]);
                this.fillRoundGradStops(renderer, x + 2.0, y + 2.0, cell - 4.0, cell * 0.38, rad - 2.0, [
                    GradientStop(0.0, Color.rgba(255, 238, 206, 20)),
                    GradientStop(1.0, Color.rgba(255, 238, 206, 0)),
                ]);
                if (hov > 0.01) {
                    this.fillRoundGradStops(renderer, x + 1.5, y + 1.5, cell - 3.0, cell - 3.0, rad - 1.5, [
                        GradientStop(0.0, Color.rgba(255, 234, 188, clampA(26.0 * hov))),
                        GradientStop(1.0, Color.rgba(255, 234, 188, clampA(6.0 * hov))),
                    ]);
                }
                this.drawLine(renderer, x + rad * 1.4, y + 3.0, x + cell - rad * 1.4, y + 3.0, 1.3, Color.rgba(aR, aG, aB, current ? 180 : clampA(88.0 + 50.0 * hov)));
                this.strokeRound(renderer, x + 0.8, y + 0.8, cell - 1.6, cell - 1.6, rad, current ? 2.7 : 1.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, current ? 255 : clampA((done ? 186.0 : 132.0) + 64.0 * hov)));
                this.strokeRound(renderer, x + 4.8, y + 4.8, cell - 9.6, cell - 9.6, rad - 3.8, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, current ? 48 : clampA(20.0 + 14.0 * hov)));
                this.drawCornerMarks(renderer, x, y, cell, cell, cell * 0.060, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, current ? 160 : clampA(66.0 + 50.0 * hov)), cell * 0.055);
                if (current) {
                    this.strokeRound(renderer, x - 3.5, y - 3.5, cell + 7.0, cell + 7.0, rad + 3.5, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(66.0 + 112.0 * pl)));
                }
                if (tn != null) {
                    tn.set((i + 1).toString());
                    this.drawLabel(renderer, tn, x + cell * 0.5, this.vCenterTop(tn, y + cell * 0.30), Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, 1.0, false);
                }
                let midY = y + cell * 0.55;
                this.drawLine(renderer, x + cell * 0.33, midY, x + cell * 0.5 - 8.0, midY, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 88));
                this.drawLine(renderer, x + cell * 0.5 + 8.0, midY, x + cell * 0.67, midY, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 88));
                this.drawDiamond(renderer, x + cell * 0.5, midY, 2.4, 2.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 150));
                let sr = cell * 0.078;
                let sy = y + cell * 0.74;
                for (let s = 0; s < 3; s++) {
                    let sx = x + cell * 0.5 + (<f64>s - 1.0) * cell * 0.21;
                    if (s < st) {
                        this.drawStar(renderer, sx, sy, sr, Color.rgb(255, 214, 134), true);
                    } else {
                        this.drawStar(renderer, sx, sy, sr * 0.86, Color.rgba(236, 220, 196, 64), false, 1.2);
                    }
                }
                if (current) {
                    let br = cell * 0.085;
                    if (br < 14.0) { br = 14.0; }
                    let bx2 = x + cell - br - 8.0;
                    let by2 = y + br + 7.0;
                    this.glowCircle(renderer, bx2, by2, br * 2.2, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(56.0 + 50.0 * pl));
                    this.fillCircle(renderer, bx2, by2, br, Color.rgb(240, 194, 112));
                    this.strokeCircle(renderer, bx2, by2, br, 1.0, Color.rgba(255, 244, 212, 190));
                    this.fillTri(renderer, bx2 - br * 0.28, by2 - br * 0.40, bx2 + br * 0.46, by2, bx2 - br * 0.28, by2 + br * 0.40, Color.rgb(34, 24, 11));
                }
            } else {
                this.fillRoundGradStops(renderer, x, y, cell, cell, rad, [
                    GradientStop(0.0, Color.rgba(14, 11, 9, 186)),
                    GradientStop(1.0, Color.rgba(9, 7, 6, 198)),
                ]);
                this.strokeRound(renderer, x + 0.8, y + 0.8, cell - 1.6, cell - 1.6, rad, 1.2, Color.rgba(214, 200, 176, 34));
                this.strokeRound(renderer, x + 4.6, y + 4.6, cell - 9.2, cell - 9.2, rad - 3.6, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 10));
                if (tn != null) {
                    tn.set((i + 1).toString());
                    this.drawLabel(renderer, tn, x + cell * 0.5, this.vCenterTop(tn, y + cell * 0.30), Color.rgba(220, 206, 184, 74), 1, 1.0, 1.0, false);
                }
                let midY = y + cell * 0.55;
                this.drawLine(renderer, x + cell * 0.36, midY, x + cell * 0.64, midY, 1.0, Color.rgba(200, 186, 162, 34));
                this.drawLock(renderer, x + cell * 0.5, y + cell * 0.70, cell * 0.16, Color.rgba(200, 186, 162, 78));
            }
        }
    }

    drawPause(renderer: Renderer, time: f64, muted: bool): void {
        this.beginFrame(time);
        this.lastRoot = 4;
        let p = this.portrait;
        let c = this.compact;
        this.dimScreen(renderer, 190);
        let px = this.pauseCardX;
        let py = this.pauseCardY;
        let pw = this.pauseCardW;
        let ph = this.pauseCardH;
        this.drawGlassPanel(renderer, px, py, pw, ph, 24.0, time, 92, 64, 34, 62, 20.0);
        let cx = this.bw * 0.5;

        // Overline + title + ornament rule (measured rhythm)
        let ov = this.lblOverline;
        let oy = py + (p ? 34.0 : (c ? 20.0 : 16.0));
        if (ov != null) {
            ov.set("INTERMISSION");
            this.drawLabel(renderer, ov, cx, oy, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, 1.0, 1.0, false);
        }
        let oyH = ov != null ? ov.th : 20.0;
        let title = this.lblPanelTitle;
        if (title != null) { title.set("PAUSED"); }
        let ty = oy + oyH + (p ? 10.0 : (c ? 8.0 : 6.0));
        let tyH = title != null ? title.th : 52.0;
        this.glowCircle(renderer, cx, ty + tyH * 0.5, p ? 250.0 : 230.0, 255, 216, 154, 26);
        this.drawFit(renderer, title, cx, ty, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, pw - 80.0);
        let ry = ty + tyH + (p ? 20.0 : (c ? 14.0 : 12.0));
        let breath = <i32>(176.0 + 48.0 * (0.5 + 0.5 * Math.sin(time * 1.7)));
        this.drawOrnamentRule(renderer, cx, ry, p ? 130.0 : (c ? 150.0 : 98.0), breath, 1.4, 3.6);

        // Menu buttons (hover channels 90..94)
        let a = this.lblBtnA;
        if (a != null) { a.set("RESUME"); }
        this.drawButton(renderer, this.pauseA, a, true, time, true, true, this.hoverFor(90, this.pauseA), 0);
        let b = this.lblBtnB;
        if (b != null) { b.set("RESTART LEVEL"); }
        this.drawButton(renderer, this.pauseB, b, false, time, true, false, this.hoverFor(91, this.pauseB), 1);
        let cbtn = this.lblBtnC;
        if (cbtn != null) { cbtn.set("HOW TO PLAY"); }
        this.drawButton(renderer, this.pauseC, cbtn, false, time, true, false, this.hoverFor(92, this.pauseC), 2);
        let d = this.lblBtnD;
        if (d != null) { d.set("CHAPTERS"); }
        this.drawButton(renderer, this.pauseD, d, false, time, true, false, this.hoverFor(93, this.pauseD), 3);
        let e = this.lblBtnE;
        if (e != null) { e.set(muted ? "SOUND OFF" : "SOUND ON"); }
        this.drawButton(renderer, this.pauseE, e, false, time, true, false, this.hoverFor(94, this.pauseE), muted ? 5 : 4);

        // Footer ornament
        let ruleFY = py + ph - (p ? 26.0 : (c ? 22.0 : 26.0));
        if (ov != null) {
            ov.set("THE SÉANCE WAITS");
            let fy = ruleFY - ov.th - (p ? 16.0 : (c ? 14.0 : 12.0));
            this.drawLabel(renderer, ov, cx, fy, Color.rgba(214, 200, 176, 136), 1, 1.0, 1.0, false);
        }
        this.drawOrnamentRule(renderer, cx, ruleFY, p ? 110.0 : (c ? 100.0 : 90.0), 108, 1.1, 2.8);
    }

    drawResult(
        renderer: Renderer,
        sim: Sim,
        time: f64,
        resultT: f64,
        info: ResultInfo,
    ): void {
        this.beginFrame(time);
        this.lastRoot = 5;
        let p = this.portrait;
        let c = this.compact;
        this.dimScreen(renderer, 150);
        this.drawGlassPanel(renderer, this.cardX, this.cardY, this.cardW, this.cardH, 24.0, time, 96, 66, 36, 60, 20.0);
        let cx = this.bw * 0.5;
        let cy = this.cardY;
        let won = info.won;
        let showStars = info.mode == 0 && won && info.stars > 0;

        // Vertical rhythm computed per mode in layout() so it always clears resultA..C.
        let titleY = cy + this.resTitleOff;
        let subY = cy + this.resSubOff;
        let emY = cy + this.resEmOff;
        let capY = cy + this.resCapOff;
        let scoreY = cy + this.resScoreOff;
        let bestY = cy + this.resBestOff;
        let stat1Y = cy + this.resStat1Off;
        let stat2Y = cy + this.resStat2Off;
        let sr = this.resStarR;
        let sp = this.resStarSp;
        let ruleHalf = this.resRuleHalf;

        // 1. Title + subtitle + ornament rule (staged)
        let tRaw = clampD(resultT / 0.24, 0.0, 1.0);
        let tEase = 1.0 - (1.0 - tRaw) * (1.0 - tRaw);
        renderer.save();
        renderer.modulateOpacity(clampD(resultT / 0.16, 0.0, 1.0));
        if (tEase < 0.999) { renderer.transform(Mat2D.withTranslation(0.0, <f32>((1.0 - tEase) * 12.0))); }
        let title = this.lblResultTitle;
        if (title != null) { title.set(info.title); }
        this.glowCircle(renderer, cx, titleY + (title != null ? title.th * 0.5 : 24.0), this.cardW * 0.34, won ? 255 : 200, won ? 214 : 96, won ? 150 : 84, won ? 26 : 20);
        this.drawFit(renderer, title, cx, titleY, won ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgb(236, 128, 114), 1, 1.0, this.cardW - 96.0, false);
        let sub = this.lblResultSub;
        if (sub != null) { sub.set(info.subtitle); }
        this.drawFit(renderer, sub, cx, subY, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, 1.0, this.cardW - 96.0, false);
        renderer.restore();
        let subTh = sub != null ? sub.th : 18.0;
        let ruleY = subY + subTh + (p ? 14.0 : (c ? 14.0 : 8.0));
        renderer.save();
        renderer.modulateOpacity(clampD((resultT - 0.10) / 0.24, 0.0, 1.0));
        this.drawOrnamentRule(renderer, cx, ruleY, ruleHalf, 164, 1.3, 3.2);
        this.drawRuleGlint(renderer, cx, ruleY, ruleHalf, time, 160);
        renderer.restore();

        // 2. Stars / emblem (staged)
        if (showStars) {
            let emOp = clampD((resultT - 0.16) / 0.18, 0.0, 1.0);
            for (let i = 0; i < 3; i++) {
                let sx = cx + (<f64>i - 1.0) * sp;
                let earned = i < info.stars;
                let appear = resultT - 0.18 - <f64>i * 0.26;
                if (earned) {
                    if (appear > 0.0) {
                        let e = appear / 0.24;
                        if (e > 1.0) { e = 1.0; }
                        let pop = e + 0.35 * Math.sin(e * 3.14159);
                        this.glowCircle(renderer, sx, emY, sr * 2.1 * e, C_GOLD_R, C_GOLD_G, C_GOLD_B, <i32>(170.0 * e));
                        // medallion ring behind star
                        this.strokeCircle(renderer, sx, emY, sr * 1.42, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(120.0 * e)));
                        this.dashedArc(renderer, sx, emY, sr * 1.64, 1.2, Color.rgba(255, 230, 176, clampA(110.0 * e)), 0.0, 6.2831853, 12);
                        // two-tone gem star
                        this.drawStar(renderer, sx, emY, sr * pop * 1.12, Color.rgba(188, 128, 48, <i32>(230.0 * e)), true);
                        this.drawStar(renderer, sx, emY, sr * pop, Color.rgb(250, 214, 136), true);
                        this.drawStar(renderer, sx, emY, sr * pop * 0.54, Color.rgb(255, 242, 204), true);
                        this.glowCircle(renderer, sx - sr * pop * 0.22, emY - sr * pop * 0.24, sr * pop * 0.5, 255, 250, 232, clampA(130.0 * e));
                    }
                } else {
                    renderer.save();
                    renderer.modulateOpacity(emOp);
                    this.strokeCircle(renderer, sx, emY, sr * 1.42, 1.2, Color.rgba(236, 220, 196, 46));
                    this.drawStar(renderer, sx, emY, sr * 0.88, Color.rgba(236, 220, 196, 76), false, 2.2);
                    renderer.restore();
                }
            }
        } else {
            this.drawResultEmblem(renderer, time, cx, emY, info, resultT);
        }

        // 3. Score block (staged)
        let sRaw = clampD((resultT - 0.44) / 0.24, 0.0, 1.0);
        let sOp = clampD((resultT - 0.44) / 0.20, 0.0, 1.0);
        let sEase = 1.0 - (1.0 - sRaw) * (1.0 - sRaw);
        renderer.save();
        renderer.modulateOpacity(sOp);
        if (sEase < 0.999) { renderer.transform(Mat2D.withTranslation(0.0, <f32>((1.0 - sEase) * 10.0))); }
        let cap = this.lblResultScoreCap;
        if (cap != null) { cap.set("SCORE"); }
        this.drawLabel(renderer, cap, cx, capY, Color.rgba(236, 208, 152, 210), 1, 1.0, 1.0, false);
        let sc = this.lblResultScore;
        if (sc != null) { sc.set(formatInt(info.score)); }
        if (sc != null) {
            this.glowCircle(renderer, cx, scoreY + sc.th * 0.5, this.cardW * 0.30, 255, 212, 144, 26);
        }
        this.drawFit(renderer, sc, cx, scoreY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, this.cardW - 100.0);
        renderer.restore();

        // 4. Best / NEW BEST badge (staged)
        let bOp = clampD((resultT - 0.56) / 0.22, 0.0, 1.0);
        renderer.save();
        renderer.modulateOpacity(bOp);
        let best = this.lblResultBest;
        if (info.newBest) {
            if (best != null) {
                best.set("NEW BEST");
                let bh = p ? 42.0 : (c ? 42.0 : 30.0);
                let fitB = this.fitScale(best, this.cardW - 220.0);
                let bw = best.tw * fitB + (p ? 70.0 : (c ? 70.0 : 54.0));
                let bx = cx - bw * 0.5;
                let by = bestY + best.th * 0.5 - bh * 0.5;
                let pl = 0.5 + 0.5 * Math.sin(time * 2.8);
                this.glowCircle(renderer, cx, by + bh * 0.5, bw * 0.66, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(78.0 + 22.0 * pl));
                this.fillRound(renderer, bx, by + 2.0, bw, bh, bh * 0.5, Color.rgba(0, 0, 0, 80));
                this.fillRoundGradStops(renderer, bx, by, bw, bh, bh * 0.5, [
                    GradientStop(0.0, Color.rgba(255, 228, 168, 255)),
                    GradientStop(1.0, Color.rgba(214, 162, 82, 255)),
                ]);
                this.fillRoundGradStops(renderer, bx + 2.0, by + 2.0, bw - 4.0, bh * 0.44, bh * 0.44, [
                    GradientStop(0.0, Color.rgba(255, 250, 232, 92)),
                    GradientStop(1.0, Color.rgba(255, 250, 232, 0)),
                ]);
                this.strokeRound(renderer, bx + 0.8, by + 0.8, bw - 1.6, bh - 1.6, bh * 0.5, 1.4, Color.rgba(255, 246, 216, 216));
                this.drawDiamond(renderer, bx + bh * 0.44, by + bh * 0.5, 3.6, 3.6, Color.rgb(92, 58, 20));
                this.drawDiamond(renderer, bx + bw - bh * 0.44, by + bh * 0.5, 3.6, 3.6, Color.rgb(92, 58, 20));
                this.drawFit(renderer, best, cx, by + bh * 0.5 - best.th * fitB * 0.5, Color.rgb(32, 22, 10), 1, 1.0, this.cardW - 220.0, false);
            }
        } else if (info.best > 0) {
            if (best != null) {
                best.set("BEST " + formatInt(info.best));
                let bth = best.th;
                let fitB2 = this.fitScale(best, this.cardW - 200.0);
                this.drawFit(renderer, best, cx, bestY, Color.rgba(232, 214, 180, 184), 1, 1.0, this.cardW - 200.0);
                let half = best.tw * fitB2 * 0.5 + 16.0;
                this.drawDiamond(renderer, cx - half, bestY + bth * fitB2 * 0.5, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 140));
                this.drawDiamond(renderer, cx + half, bestY + bth * fitB2 * 0.5, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 140));
            }
        }
        renderer.restore();

        // 5. Stat lines (staged)
        let stOp = clampD((resultT - 0.64) / 0.22, 0.0, 1.0);
        renderer.save();
        renderer.modulateOpacity(stOp);
        let stat = this.lblResultStat;
        if (stat != null) {
            let has1 = info.stat1 != "";
            let has2 = info.stat2 != "";
            let maxS = this.cardW - 140.0;
            if (has1) {
                stat.set(info.stat1);
                let fit1 = this.fitScale(stat, maxS);
                this.drawLabel(renderer, stat, cx, stat1Y, Color.rgba(236, 224, 204, 194), 1, 1.0, fit1);
                if (!has2) {
                    let hx = stat.tw * fit1 * 0.5 + 16.0;
                    let hy = stat1Y + stat.th * fit1 * 0.5;
                    this.drawDiamond(renderer, cx - hx, hy, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130));
                    this.drawDiamond(renderer, cx + hx, hy, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130));
                }
            }
            if (has2) {
                stat.set(info.stat2);
                this.drawFit(renderer, stat, cx, stat2Y, Color.rgba(230, 214, 188, 162), 1, 1.0, maxS);
            }
        }
        renderer.restore();

        // 6. Buttons staggered (hit rects are live immediately; visuals settle in)
        let a = this.lblBtnA;
        let b = this.lblBtnB;
        let cbtn = this.lblBtnC;
        if (info.btnA != "" && a != null) { a.set(info.btnA); }
        if (info.btnB != "" && b != null) { b.set(info.btnB); }
        if (info.btnC != "" && cbtn != null) { cbtn.set(info.btnC); }
        let aPrim = info.btnA != "";
        let bPrim = !aPrim && info.btnB != "";
        let cPrim = !aPrim && !bPrim && info.btnC != "";
        if (info.btnA != "") {
            this.drawResultButton(renderer, this.resultA, a, info.btnA, true, time, 100, 0.76, resultT);
        }
        if (info.btnB != "") {
            this.drawResultButton(renderer, this.resultB, b, info.btnB, bPrim, time, 101, 0.83, resultT);
        }
        if (info.btnC != "") {
            this.drawResultButton(renderer, this.resultC, cbtn, info.btnC, cPrim, time, 102, 0.90, resultT);
        }
    }

    private drawResultButton(
        renderer: Renderer,
        rect: Rect,
        label: Label?,
        txt: string,
        primary: bool,
        time: f64,
        id: i32,
        delay: f64,
        resultT: f64,
    ): void {
        let raw = clampD((resultT - delay) / 0.22, 0.0, 1.0);
        if (raw <= 0.004) { return; }
        let e = 1.0 - (1.0 - raw) * (1.0 - raw);
        renderer.save();
        renderer.modulateOpacity(raw);
        if (e < 0.999) { renderer.transform(Mat2D.withTranslation(0.0, <f32>((1.0 - e) * 10.0))); }
        this.drawButton(renderer, rect, label, primary, time, true, primary, this.hoverFor(id, rect), this.iconForLabel(txt));
        renderer.restore();
    }

    private drawResultEmblem(renderer: Renderer, time: f64, cx: f64, cy: f64, info: ResultInfo, resultT: f64): void {
        let p = this.portrait;
        let c = this.compact;
        let fade = clampD(resultT / 0.25, 0.0, 1.0);
        if (info.mode == 0 && !info.won) {
            this.fillRound(renderer, cx - 74.0, cy - 1.0, 148.0, 2.0, 1.0, Color.rgba(232, 120, 110, clampA(110.0 * fade)));
            this.drawDiamond(renderer, cx - 88.0, cy, 4.0, 4.0, Color.rgba(232, 120, 110, clampA(130.0 * fade)));
            this.drawDiamond(renderer, cx + 88.0, cy, 4.0, 4.0, Color.rgba(232, 120, 110, clampA(130.0 * fade)));
            this.drawDiamond(renderer, cx, cy, 6.0, 6.0, Color.rgba(236, 190, 108, clampA(170.0 * fade)));
            return;
        }
        let r = p ? 40.0 : (c ? 40.0 : 30.0);
        let pl = 0.5 + 0.5 * Math.sin(time * 2.4);
        this.glowCircle(renderer, cx, cy, r * 1.9, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA((46.0 + 26.0 * pl) * fade));
        this.fillCircle(renderer, cx, cy, r, Color.rgba(38, 28, 18, clampA(230.0 * fade)));
        this.strokeCircle(renderer, cx, cy, r, 2.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(190.0 * fade)));
        this.strokeCircle(renderer, cx, cy, r * 0.82, 1.0, Color.rgba(244, 236, 220, clampA(60.0 * fade)));
        // notched rim ticks
        for (let i = 0; i < 8; i++) {
            let a = <f64>i * 0.7853982 + 0.3926991;
            let ca = Math.cos(a);
            let sa = Math.sin(a);
            this.drawLine(renderer, cx + ca * r * 1.12, cy + sa * r * 1.12, cx + ca * r * 1.24, cy + sa * r * 1.24, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(150.0 * fade)));
        }
        let gold = Color.rgba(255, 226, 160, clampA(235.0 * fade));
        if (info.mode == 1) {
            this.drawArc(renderer, cx, cy, r * 0.40, r * 0.18, gold, 0.85, 5.42, 24);
            this.drawDiamond(renderer, cx + r * 0.26, cy - r * 0.20, r * 0.13, r * 0.13, gold);
        } else if (info.mode == 2) {
            this.drawDiamond(renderer, cx, cy - r * 0.30, r * 0.14, r * 0.14, gold);
            this.drawDiamond(renderer, cx, cy + r * 0.30, r * 0.14, r * 0.14, gold);
            this.drawDiamond(renderer, cx - r * 0.30, cy, r * 0.14, r * 0.14, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(170.0 * fade)));
            this.drawDiamond(renderer, cx + r * 0.30, cy, r * 0.14, r * 0.14, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(170.0 * fade)));
            this.fillCircle(renderer, cx, cy, r * 0.10, gold);
        } else if (info.mode == 3) {
            this.strokeCircle(renderer, cx - r * 0.17, cy, r * 0.28, 2.6, gold);
            this.strokeCircle(renderer, cx + r * 0.17, cy, r * 0.28, 2.6, gold);
            this.fillCircle(renderer, cx, cy, r * 0.09, gold);
        } else {
            this.drawDiamond(renderer, cx, cy, r * 0.34, r * 0.44, gold);
        }
    }

    // ---- Spirit Album

    setCollection(stats: StaticArray<i32>, chapStars: StaticArray<i32>, chapCleared: StaticArray<i32>): void {
        for (let i = 0; i < STAT_COUNT; i++) { this.colStats[i] = stats[i]; }
        for (let i = 0; i < 12; i++) {
            this.colChapStars[i] = chapStars[i];
            this.colChapCleared[i] = chapCleared[i];
        }
        this.colReady = true;
    }

    albumPageCount(tab: i32): i32 {
        let t = tab;
        if (t < 0) { t = 0; }
        if (t > 3) { t = 3; }
        let cnt = this.albumItemCount(t);
        let per = this.albumPerPage(t);
        let pages = (cnt + per - 1) / per;
        if (pages < 1) { pages = 1; }
        return pages;
    }

    albumTabAt(): i32 {
        for (let i = 0; i < 4; i++) {
            let r = this.albumTabRects[i];
            if (r != null && r.has(this.pdx, this.pdy)) { return i; }
        }
        return -1;
    }

    albumItemAt(): i32 {
        let tab = this.albTabNow;
        if (tab < 0 || tab > 3) { return -1; }
        let cols = this.albCols[tab];
        let rows = this.albRows[tab];
        if (cols < 1 || rows < 1) { return -1; }
        let gap = this.albGap;
        let cellW = (this.albW - gap * <f64>(cols - 1)) / <f64>cols;
        let cellH = (this.albH - gap * <f64>(rows - 1)) / <f64>rows;
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                let x = this.albX + <f64>col * (cellW + gap);
                let y = this.albY + <f64>row * (cellH + gap);
                if (this.pdx >= x && this.pdx <= x + cellW && this.pdy >= y && this.pdy <= y + cellH) {
                    let idx = this.albPageNow * (cols * rows) + row * cols + col;
                    if (idx < this.albumItemCount(tab)) { return idx; }
                    return -1;
                }
            }
        }
        return -1;
    }

    drawAlbum(renderer: Renderer, time: f64, tab: i32, page: i32, detail: i32): void {
        this.beginFrame(time);
        this.lastRoot = 6;
        let p = this.portrait;
        let c = this.compact;
        let cx = this.bw * 0.5;
        let t = tab;
        if (t < 0) { t = 0; }
        if (t > 3) { t = 3; }
        let pages = this.albumPageCount(t);
        let pg = page;
        if (pg < 0) { pg = 0; }
        if (pg >= pages) { pg = pages - 1; }
        this.albTabNow = t;
        this.albPageNow = pg;
        this.albDetailNow = detail;

        this.dimScreen(renderer, 214);
        this.fillRectGradV(renderer, 0.0, 0.0, this.bw, this.bh, [
            GradientStop(0.0, Color.rgba(30, 23, 16, 104)),
            GradientStop(0.5, Color.rgba(10, 8, 6, 36)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 128)),
        ]);

        // Header (fits between the back button and item count on every width)
        let ttl = this.lblScreenTitle;
        if (ttl != null) { ttl.set("SPIRIT ALBUM"); }
        let ty = p ? (this.topPad + 2.0) : (c ? 14.0 : 14.0);
        let tMax = this.bw - 2.0 * (this.albumBackRect.x + this.albumBackRect.w + (p ? 18.0 : 26.0));
        if (tMax < 160.0) { tMax = 160.0; }
        let ttlSc = ttl != null ? this.fitScale(ttl, tMax) : 1.0;
        let ttlH = ttl != null ? ttl.th * ttlSc : 50.0;
        this.glowCircle(renderer, cx, ty + ttlH * 0.5, p ? 250.0 : 300.0, 255, 214, 150, 24);
        this.drawFit(renderer, ttl, cx, ty, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, tMax);
        let countY = 0.0;
        if (p) {
            countY = ty + ttlH + 3.0;
        } else if (!c) {
            this.drawOrnamentRule(renderer, cx, ty + ttlH + 10.0, 124.0, 150, 1.2, 3.0);
            countY = ty + 18.0;
        } else {
            if (ttl != null) {
                let tw = ttl.tw * ttlSc;
                let ly = ty + ttlH * 0.5;
                let l0 = cx - tw * 0.5 - 26.0;
                let r0 = cx + tw * 0.5 + 26.0;
                this.drawLine(renderer, l0 - 130.0, ly, l0, ly, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 128));
                this.drawLine(renderer, r0, ly, r0 + 130.0, ly, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 128));
                this.drawDiamond(renderer, l0 - 140.0, ly, 3.2, 3.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 166));
                this.drawDiamond(renderer, r0 + 140.0, ly, 3.2, 3.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 166));
            }
            countY = ty + 16.0;
        }
        let cnt = this.albumItemCount(t);
        let unl = 0;
        for (let i = 0; i < cnt; i++) {
            if (this.albumItemUnlocked(t, i)) { unl++; }
        }
        let ic = this.lblItemCount;
        if (ic != null) {
            ic.set((t == 3 ? "EARNED " : "UNLOCKED ") + unl.toString() + " / " + cnt.toString());
            if (p) {
                let cmax = this.bw - this.pad * 2.0 - 20.0;
                this.drawFit(renderer, ic, cx, countY, Color.rgba(238, 210, 150, 206), 1, 1.0, cmax, false);
            } else {
                let fitC = this.fitScale(ic, 300.0);
                let ix = this.bw - this.pad;
                this.drawFit(renderer, ic, ix, countY, Color.rgba(238, 210, 150, 206), 2, 1.0, 300.0, false);
                if (!c) {
                    let twC = ic.tw * fitC;
                    this.drawDiamond(renderer, ix - twC - 12.0, countY + ic.th * fitC * 0.5, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 170));
                }
            }
        }
        this.drawBackButton(renderer, this.albumBackRect, this.hoverFor(17, this.albumBackRect));

        // Refined tabs with animated underline indicator
        let tabL = this.lblTab;
        let tabRect = this.tmpRect;
        for (let i = 0; i < 4; i++) {
            let r = this.albumTabRects[i];
            if (r == null) { continue; }
            let sel = i == t;
            tabRect.set(r.x, r.y, r.w, r.h);
            let hov = this.hoverFor(10 + i, tabRect, detail < 0);
            let y0 = r.y - 1.6 * hov;
            let rad = <f64>Math.min(r.h * 0.28, 18.0);
            if (rad > 16.0) { rad = 16.0; }
            if (r.h > 70.0) { rad = 16.0; }
            let cxr = r.cx();
            let cyr = y0 + r.h * 0.5;
            if (sel) {
                let pl = 0.5 + 0.5 * Math.sin(time * 2.2);
                this.glowCircle(renderer, cxr, cyr, r.w * 0.58, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(38.0 + 22.0 * pl));
            } else if (hov > 0.01) {
                this.glowCircle(renderer, cxr, cyr, r.w * 0.54, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(28.0 * hov));
            }
            this.fillRound(renderer, r.x, y0 + 3.0, r.w, r.h, rad, Color.rgba(0, 0, 0, 74));
            if (sel) {
                this.fillRoundGradStops(renderer, r.x, y0, r.w, r.h, rad, [
                    GradientStop(0.0, Color.rgba(94, 66, 32, 246)),
                    GradientStop(0.55, Color.rgba(58, 40, 21, 248)),
                    GradientStop(1.0, Color.rgba(32, 22, 13, 250)),
                ]);
            } else {
                this.fillRoundGradStops(renderer, r.x, y0, r.w, r.h, rad, [
                    GradientStop(0.0, Color.rgba(28, 22, 17, clampA(216.0 + 18.0 * hov))),
                    GradientStop(1.0, Color.rgba(12, 9, 8, 228)),
                ]);
            }
            this.fillRoundGradStops(renderer, r.x + 2.0, y0 + 2.0, r.w - 4.0, r.h * 0.44, rad - 2.0, [
                GradientStop(0.0, Color.rgba(255, 236, 198, sel ? 34 : 16)),
                GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
            ]);
            if (sel) {
                this.strokeRound(renderer, r.x + 0.8, y0 + 0.8, r.w - 1.6, r.h - 1.6, rad, 1.8, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
                this.strokeRound(renderer, r.x + 4.4, y0 + 4.4, r.w - 8.8, r.h - 8.8, rad - 3.0, 1.0, Color.rgba(255, 240, 204, 46));
            } else {
                this.strokeRound(renderer, r.x + 0.8, y0 + 0.8, r.w - 1.6, r.h - 1.6, rad, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(62.0 + 72.0 * hov)));
                this.strokeRound(renderer, r.x + 4.2, y0 + 4.2, r.w - 8.4, r.h - 8.4, rad - 2.8, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, clampA(14.0 + 12.0 * hov)));
            }
            if (tabL != null) {
                if (i == 0) { tabL.set("PHOTOGRAPHS"); }
                else if (i == 1) { tabL.set("CENTERPIECES"); }
                else if (i == 2) { tabL.set("CURIOS"); }
                else { tabL.set("HONORS"); }
                let col = sel ? Color.rgb(255, 236, 196) : Color.rgba(226, 214, 194, clampA(156.0 + 54.0 * hov));
                this.drawFit(renderer, tabL, cxr, this.vCenterTop(tabL, cyr), col, 1, 1.0, r.w - 14.0, false);
            }
            if (sel) {
                // animated gold underline indicator with traveling glint
                let indW = r.w * 0.44;
                if (indW > 180.0) { indW = 180.0; }
                let ix0 = cxr - indW * 0.5;
                let iy = r.y + r.h + (p ? 5.0 : (c ? 5.0 : 4.0));
                let pl = 0.5 + 0.5 * Math.sin(time * 2.4);
                this.glowCircle(renderer, cxr, iy + 1.5, indW * 0.55, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(58.0 + 30.0 * pl));
                this.fillRoundGradHStops(renderer, ix0, iy, indW, 3.0, 1.5, [
                    GradientStop(0.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
                    GradientStop(0.5, Color.rgba(255, 232, 178, 255)),
                    GradientStop(1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
                ]);
                let u = (time * 0.42) - Math.floor(time * 0.42);
                this.drawDiamond(renderer, ix0 + indW * u, iy + 1.5, 3.4, 3.4, Color.rgba(255, 246, 220, clampA(150.0 + 100.0 * Math.sin(u * 3.14159))));
            }
        }

        // Cards
        let cols = this.albCols[t];
        let rows = this.albRows[t];
        let gap = this.albGap;
        let cellW = (this.albW - gap * <f64>(cols - 1)) / <f64>cols;
        let cellH = (this.albH - gap * <f64>(rows - 1)) / <f64>rows;
        let per = cols * rows;
        let total = this.albumItemCount(t);
        let cardRect = this.tmpRect;
        for (let i = 0; i < per; i++) {
            let idx = pg * per + i;
            if (idx >= total) { break; }
            let col = i % cols;
            let row = i / cols;
            let x = this.albX + <f64>col * (cellW + gap);
            let y = this.albY + <f64>row * (cellH + gap);
            let unlocked = this.albumItemUnlocked(t, idx);
            cardRect.set(x, y, cellW, cellH);
            let hov = detail < 0 ? this.hoverFor(60 + i, cardRect) : 0.0;
            if (t == 3) {
                this.drawHonorsRow(renderer, time, x, y, cellW, cellH, idx, unlocked, hov);
            } else {
                this.drawCollectionCard(renderer, time, x, y, cellW, cellH, t, idx, unlocked, hov);
            }
        }

        // Pager: refined arrows, page label and pip track
        let prev = this.albumPrevRect;
        let next = this.albumNextRect;
        let canPrev = pg > 0;
        let canNext = pg < pages - 1;
        let prR = <f64>Math.min(prev.h * 0.36, 20.0);
        let chs = p ? 9.0 : (c ? 10.0 : 6.6);
        let chTh = p ? 2.4 : (c ? 2.4 : 1.9);
        // prev
        let hvP = this.hoverFor(14, prev, canPrev && detail < 0);
        if (hvP > 0.01) { this.glowCircle(renderer, prev.cx(), prev.cy(), prev.w * 0.66, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(32.0 * hvP)); }
        let pyP = prev.y - 1.5 * hvP;
        this.fillRound(renderer, prev.x, pyP + 3.0, prev.w, prev.h, prR, Color.rgba(0, 0, 0, 74));
        this.fillRoundGradStops(renderer, prev.x, pyP, prev.w, prev.h, prR, [
            GradientStop(0.0, Color.rgba(30, 23, 17, canPrev ? 238 : 196)),
            GradientStop(1.0, Color.rgba(13, 10, 8, canPrev ? 244 : 204)),
        ]);
        this.strokeRound(renderer, prev.x + 0.8, pyP + 0.8, prev.w - 1.6, prev.h - 1.6, prR, 1.4, canPrev ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(150.0 + 90.0 * hvP)) : Color.rgba(200, 186, 164, 50));
        this.drawChevron(renderer, prev.cx(), pyP + prev.h * 0.5, chs, canPrev ? Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B) : Color.rgba(200, 186, 164, 76), chTh);
        // next
        let hvN = this.hoverFor(15, next, canNext && detail < 0);
        if (hvN > 0.01) { this.glowCircle(renderer, next.cx(), next.cy(), next.w * 0.66, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(32.0 * hvN)); }
        let pyN = next.y - 1.5 * hvN;
        this.fillRound(renderer, next.x, pyN + 3.0, next.w, next.h, prR, Color.rgba(0, 0, 0, 74));
        this.fillRoundGradStops(renderer, next.x, pyN, next.w, next.h, prR, [
            GradientStop(0.0, Color.rgba(30, 23, 17, canNext ? 238 : 196)),
            GradientStop(1.0, Color.rgba(13, 10, 8, canNext ? 244 : 204)),
        ]);
        this.strokeRound(renderer, next.x + 0.8, pyN + 0.8, next.w - 1.6, next.h - 1.6, prR, 1.4, canNext ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(150.0 + 90.0 * hvN)) : Color.rgba(200, 186, 164, 50));
        let ncy = pyN + next.h * 0.5;
        let ncx = next.cx();
        let ncol = canNext ? Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B) : Color.rgba(200, 186, 164, 76);
        this.drawLine(renderer, ncx - chs * 0.34, ncy - chs, ncx + chs * 0.42, ncy, chTh, ncol);
        this.drawLine(renderer, ncx - chs * 0.34, ncy + chs, ncx + chs * 0.42, ncy, chTh, ncol);
        let pgL = this.lblPage;
        let cyPage = prev.cy();
        let pgStr = "PAGE " + (pg + 1).toString() + " / " + pages.toString();
        let thP = p ? 22.0 : (c ? 26.0 : 17.0);
        if (pgL != null) {
            pgL.set(pgStr);
            if (pgL.th > 1.0) { thP = pgL.th; }
        }
        let blockH = thP + 6.0 + 6.0;
        let topP = cyPage - blockH * 0.5;
        if (pgL != null) {
            let centerMaxW = (p ? 250.0 : (c ? 240.0 : 200.0));
            this.drawFit(renderer, pgL, cx, topP, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, centerMaxW, false);
        }
        // pip track
        let maxPipW = p ? 220.0 : (c ? 240.0 : 180.0);
        let tickW = p ? 6.0 : (c ? 7.0 : 5.4);
        let tickGap = p ? 4.0 : (c ? 4.0 : 3.2);
        let actW = p ? 18.0 : (c ? 20.0 : 15.0);
        let total0 = (<f64>pages - 1.0) * (tickW + tickGap) + actW;
        let scP = 1.0;
        if (total0 > maxPipW) { scP = maxPipW / total0; }
        let totalW = (<f64>pages - 1.0) * (tickW + tickGap) * scP + actW * scP;
        let px0 = cx - totalW * 0.5;
        let pipY = topP + thP + (c ? 7.0 : 6.0);
        let pipH = p ? 5.0 : (c ? 6.4 : 4.2);
        for (let i = 0; i < pages; i++) {
            let wI = (i == pg ? actW : tickW) * scP;
            if (i == pg) {
                this.glowCircle(renderer, px0 + wI * 0.5, pipY + pipH * 0.5, 14.0, C_GOLD_R, C_GOLD_G, C_GOLD_B, 96);
                this.fillRoundGradHStops(renderer, px0, pipY, wI, pipH, pipH * 0.5, [
                    GradientStop(0.0, Color.rgba(214, 164, 86, 255)),
                    GradientStop(1.0, Color.rgba(255, 236, 190, 255)),
                ]);
            } else {
                this.fillRound(renderer, px0, pipY, wI, pipH, pipH * 0.5, Color.rgba(236, 222, 198, 86));
            }
            px0 += wI + tickGap * scP;
        }

        if (detail >= 0) {
            this.drawAlbumDetail(renderer, time, t, detail);
        }
    }

    private drawAlbumDetail(renderer: Renderer, time: f64, tab: i32, detail: i32): void {
        let p = this.portrait;
        let c = this.compact;
        let total = this.albumItemCount(tab);
        if (detail >= total) { return; }
        this.dimScreen(renderer, 200);
        let pw = 0.0;
        let ph = 0.0;
        if (p) {
            let m = clampD(this.safeBot * 0.4, 16.0, 32.0);
            pw = Math.min(this.bw - m * 2.0, 700.0);
            ph = Math.min(this.bh - m * 2.0, 1020.0);
        } else if (c) {
            pw = Math.min(this.bw - this.pad * 2.0 - 40.0, 1320.0);
            ph = Math.min(this.bh - 48.0, 660.0);
        } else {
            pw = Math.min(this.bw - 80.0, 920.0);
            ph = Math.min(this.bh - 64.0, 640.0);
        }
        let px = this.bw * 0.5 - pw * 0.5;
        let py = this.bh * 0.5 - ph * 0.5;
        this.drawGlassPanel(renderer, px, py, pw, ph, 24.0, time, 100, 68, 38, 60, 20.0);

        let unlocked = this.albumItemUnlocked(tab, detail);

        // Modal overline
        let ov = this.lblOverline;
        if (ov != null) {
            let otxt = "HONOR";
            if (tab == 0) {
                let ch = detail / 5;
                if (ch < 0) { ch = 0; }
                if (ch > 11) { ch = 11; }
                otxt = "PHOTOGRAPH · CHAPTER " + romanNum(ch + 1);
            } else if (tab == 1) {
                let ch = detail;
                if (ch < 0) { ch = 0; }
                if (ch > 11) { ch = 11; }
                otxt = "CENTERPIECE · CHAPTER " + romanNum(ch + 1);
            } else if (tab == 2) {
                otxt = "CURIO";
            }
            ov.set(otxt);
            this.drawFit(renderer, ov, px + pw * 0.5, py + 16.0, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, 1.0, pw - 200.0, false);
        }

        if (tab == 3) {
            this.drawHonorDetail(renderer, time, px, py, pw, ph, detail, unlocked);
        } else {
            // Art + text panel geometry, fitted within the modal on every family.
            let ax = px + 40.0;
            let ay = py + 58.0;
            let aw = pw - 80.0;
            let ah = clampD(ph - 600.0, 200.0, 420.0);
            let tx = ax;
            let tw = aw;
            let ty0 = ay + ah + 20.0;
            if (c) {
                let side = 30.0;
                aw = clampD(pw * 0.42, 420.0, 540.0);
                ah = clampD(ph - 150.0, 200.0, 520.0);
                ax = px + side;
                ay = py + 58.0;
                tx = ax + aw + 40.0;
                tw = px + pw - tx - 34.0;
                ty0 = py + 74.0;
            } else if (!p) {
                aw = 400.0;
                ah = clampD(ph - 120.0, 240.0, 520.0);
                ax = px + 44.0;
                ay = py + 54.0;
                tx = ax + aw + 38.0;
                tw = px + pw - tx - 36.0;
                ty0 = py + 64.0;
            }
            let artRad = (aw < ah ? aw : ah) * 0.10;
            this.fillRound(renderer, ax + 4.0, ay + 9.0, aw, ah, artRad, Color.rgba(0, 0, 0, 96));
            if (tab == 0) { this.drawPhotoArt(renderer, ax, ay, aw, ah, detail); }
            else if (tab == 1) { this.drawCenterpieceArt(renderer, ax, ay, aw, ah, detail); }
            else { this.drawCurioArt(renderer, ax, ay, aw, ah, detail); }
            this.strokeRound(renderer, ax - 1.0, ay - 1.0, aw + 2.0, ah + 2.0, artRad + 1.0, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 112));
            if (!unlocked) {
                this.fillRound(renderer, ax, ay, aw, ah, artRad, Color.rgba(8, 6, 5, 162));
                this.drawLockSeal(renderer, ax + aw * 0.5, ay + ah * 0.5, (aw < ah ? aw : ah) * 0.17, time);
            }
            let name = "";
            let flavor = "";
            if (tab == 0) { name = PHOTO_NAMES[detail]; flavor = PHOTO_FLAVOR[detail]; }
            else if (tab == 1) { name = CENTERPIECE_NAMES[detail]; flavor = CENTERPIECE_FLAVOR[detail]; }
            else { name = CURIO_NAMES[detail]; flavor = CURIO_FLAVOR[detail]; }
            let req = this.albumReq(tab, detail);
            let cur = this.albumCur(tab, detail);
            let maxV = this.albumMax(tab, detail);
            this.drawDetailBody(renderer, tx, ty0, tw, name, flavor, req, cur, maxV, unlocked, 0, true);
        }

        // Close affordance (hit is handled by main: any pointerDown closes detail)
        let closeR = p ? 26.0 : (c ? 30.0 : 24.0);
        let ccx = px + pw - (closeR + 18.0);
        let ccy = py + (closeR + 16.0);
        let hovC = this.hoverForCircle(84, ccx, ccy, closeR * 1.7, true);
        let ccyL = ccy - 1.4 * hovC;
        this.glowCircle(renderer, ccx, ccyL, closeR * (2.0 + 0.3 * hovC), C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(44.0 + 36.0 * hovC));
        this.fillRound(renderer, ccx - closeR, ccyL - closeR + 2.5, closeR * 2.0, closeR * 2.0, closeR, Color.rgba(0, 0, 0, 70));
        this.fillRoundGradStops(renderer, ccx - closeR, ccyL - closeR, closeR * 2.0, closeR * 2.0, closeR, [
            GradientStop(0.0, Color.rgba(34, 26, 19, 246)),
            GradientStop(1.0, Color.rgba(14, 11, 9, 250)),
        ]);
        this.strokeCircle(renderer, ccx, ccyL, closeR, 1.7, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(170.0 + 70.0 * hovC)));
        this.strokeCircle(renderer, ccx, ccyL, closeR - 4.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 26));
        let xr = closeR * 0.40;
        let xTh = p ? 2.5 : (c ? 2.9 : 2.1);
        this.drawLine(renderer, ccx - xr, ccyL - xr, ccx + xr, ccyL + xr, xTh, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B));
        this.drawLine(renderer, ccx - xr, ccyL + xr, ccx + xr, ccyL - xr, xTh, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B));

        // Footer hint with ornament rule
        let hint = this.lblItemCount;
        let hy = py + ph - 54.0;
        if (hint != null) {
            hint.set("TAP ANYWHERE TO CLOSE");
            let fitH = this.fitScale(hint, pw - 140.0);
            hy = py + ph - 20.0 - hint.th * fitH;
            this.drawLabel(renderer, hint, px + pw * 0.5, hy, Color.rgba(214, 200, 176, 150), 1, 1.0, fitH, false);
            if (!c) {
                let hw = hint.tw * fitH * 0.5 + 22.0;
                this.drawLine(renderer, px + pw * 0.5 - hw - 40.0, hy + hint.th * fitH * 0.5, px + pw * 0.5 - hw, hy + hint.th * fitH * 0.5, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 96));
                this.drawLine(renderer, px + pw * 0.5 + hw, hy + hint.th * fitH * 0.5, px + pw * 0.5 + hw + 40.0, hy + hint.th * fitH * 0.5, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 96));
            }
        }
    }

    // Shared detail text column (tab != 3). align: 0 left, 1 centered.
    private drawDetailBody(
        renderer: Renderer,
        tx: f64,
        tyIn: f64,
        tw: f64,
        name: string,
        flavor: string,
        req: string,
        cur: i32,
        maxV: i32,
        unlocked: bool,
        align: i32,
        showRule: bool,
    ): void {
        let p = this.portrait;
        let c = this.compact;
        let ty = tyIn;
        let nl = this.lblDetailName;
        let bl = this.lblDetailBody;
        let tl = this.lblDetailTag;
        let rl = this.lblDetailReq;
        let vl = this.lblDetailVal;
        let ax = align == 1 ? tx + tw * 0.5 : tx;

        if (nl != null) {
            let nTh = this.textH(nl);
            let nLH = nTh * 1.10;
            let nLines = this.wrapInto(nl, name, tw, 2, this.wrapA);
            this.drawWrappedLines(renderer, nl, this.wrapA, nLines, ax, ty, nLH, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), align, false);
            ty += <f64>nLines * nLH + (p ? 12.0 : (c ? 14.0 : 9.0));
        }
        if (showRule) {
            if (align == 1) {
                this.drawOrnamentRule(renderer, ax, ty + 1.0, 82.0, 176, 1.3, 3.2);
            } else {
                this.drawLine(renderer, tx, ty + 1.0, tx + 48.0, ty + 1.0, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 196));
                this.drawLine(renderer, tx + 48.0, ty + 1.0, tx + 86.0, ty + 1.0, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 70));
                this.drawDiamond(renderer, tx + 56.0, ty + 1.0, 3.8, 3.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 200));
                this.drawDiamond(renderer, tx + 86.0, ty + 1.0, 2.2, 2.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130));
            }
            ty += (p ? 22.0 : (c ? 22.0 : 16.0));
        }
        if (bl != null) {
            let fTh = this.textH(bl);
            let fLH = fTh * 1.38;
            let fLines = this.wrapInto(bl, flavor, tw, 3, this.wrapB);
            this.drawWrappedLines(renderer, bl, this.wrapB, fLines, ax, ty, fLH, Color.rgba(C_PARCH_R, C_PARCH_G, C_PARCH_B, 204), align, false);
            ty += <f64>fLines * fLH + (p ? 22.0 : (c ? 24.0 : 16.0));
        }
        if (tl != null) {
            let stxt = unlocked ? "UNLOCKED" : "LOCKED";
            tl.set(stxt);
            let bh = p ? 34.0 : (c ? 42.0 : 28.0);
            let fitT = this.fitScale(tl, tw - 30.0);
            let bw = tl.tw * fitT + (p ? 52.0 : (c ? 60.0 : 42.0));
            let bx = align == 1 ? tx + tw * 0.5 - bw * 0.5 : tx;
            let by = ty;
            if (unlocked) {
                this.glowCircle(renderer, bx + bw * 0.5, by + bh * 0.5, bw * 0.66, C_GOLD_R, C_GOLD_G, C_GOLD_B, 30);
                this.fillRoundGradStops(renderer, bx, by, bw, bh, bh * 0.5, [
                    GradientStop(0.0, Color.rgba(82, 59, 28, 244)),
                    GradientStop(1.0, Color.rgba(42, 30, 15, 246)),
                ]);
                this.fillRoundGradStops(renderer, bx + 2.0, by + 2.0, bw - 4.0, bh * 0.44, bh * 0.44, [
                    GradientStop(0.0, Color.rgba(255, 238, 200, 42)),
                    GradientStop(1.0, Color.rgba(255, 238, 200, 0)),
                ]);
                this.strokeRound(renderer, bx + 0.7, by + 0.7, bw - 1.4, bh - 1.4, bh * 0.5, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 214));
                this.drawLabel(renderer, tl, bx + bw * 0.5, by + bh * 0.5 - tl.th * fitT * 0.5, Color.rgb(250, 224, 164), 1, 1.0, fitT, false);
            } else {
                this.fillRoundGradStops(renderer, bx, by, bw, bh, bh * 0.5, [
                    GradientStop(0.0, Color.rgba(72, 32, 28, 242)),
                    GradientStop(1.0, Color.rgba(38, 19, 17, 246)),
                ]);
                this.strokeRound(renderer, bx + 0.7, by + 0.7, bw - 1.4, bh - 1.4, bh * 0.5, 1.3, Color.rgba(C_CRIM_R, C_CRIM_G, C_CRIM_B, 180));
                this.strokeRound(renderer, bx + 3.8, by + 3.8, bw - 7.6, bh - 7.6, bh * 0.5 - 3.0, 1.0, Color.rgba(255, 210, 194, 24));
                this.drawLabel(renderer, tl, bx + bw * 0.5, by + bh * 0.5 - tl.th * fitT * 0.5, Color.rgb(246, 182, 164), 1, 1.0, fitT, false);
            }
            ty += bh + (p ? 18.0 : (c ? 20.0 : 14.0));
        }
        if (rl != null && req != "") {
            let rTh = this.textH(rl);
            let rLH = rTh * 1.36;
            let rOff = align == 0 ? 16.0 : 0.0;
            let rLines = this.wrapInto(rl, req, tw - rOff, 2, this.wrapC);
            this.drawWrappedLines(renderer, rl, this.wrapC, rLines, ax + rOff, ty, rLH, Color.rgba(236, 224, 204, 192), align, false);
            if (align == 0) {
                this.drawDiamond(renderer, tx + 4.5, ty + rTh * 0.55, 3.0, 3.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 176));
            }
            ty += <f64>rLines * rLH + (p ? 16.0 : (c ? 18.0 : 12.0));
        }
        let frac = maxV > 0 ? clampD(<f64>cur / <f64>maxV, 0.0, 1.0) : 0.0;
        let barH = p ? 12.0 : (c ? 16.0 : 10.0);
        if (vl != null) {
            vl.set(cur.toString() + " / " + maxV.toString());
            this.drawLabel(renderer, vl, ax, ty, unlocked ? Color.rgb(244, 218, 162) : Color.rgba(214, 190, 168, 198), align, 1.0, 1.0, false);
            ty += vl.th + (p ? 10.0 : (c ? 10.0 : 8.0));
        }
        let bx0 = tx;
        this.fillRound(renderer, bx0, ty - 1.5, tw + 3.0, barH + 3.0, (barH + 3.0) * 0.5, Color.rgba(6, 5, 4, 168));
        this.fillRound(renderer, bx0, ty, tw, barH, barH * 0.5, Color.rgba(240, 228, 208, 30));
        this.strokeRound(renderer, bx0, ty, tw, barH, barH * 0.5, 1.0, Color.rgba(236, 220, 194, 34));
        if (frac > 0.001) {
            let fw = tw * frac;
            if (fw < barH) { fw = barH; }
            if (unlocked) {
                this.fillRoundGradHStops(renderer, bx0, ty, fw, barH, barH * 0.5, [
                    GradientStop(0.0, Color.rgba(170, 122, 58, 255)),
                    GradientStop(0.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 255)),
                    GradientStop(1.0, Color.rgba(255, 236, 188, 255)),
                ]);
            } else {
                this.fillRound(renderer, bx0, ty, fw, barH, barH * 0.5, Color.rgba(188, 144, 112, 210));
            }
            this.glowCircle(renderer, bx0 + fw, ty + barH * 0.5, barH * 2.6, C_GOLD_R, C_GOLD_G, C_GOLD_B, unlocked ? 84 : 40);
            if (fw > barH * 0.9) {
                this.fillCircle(renderer, bx0 + fw - barH * 0.5, ty + barH * 0.5, barH * 0.34, Color.rgba(255, 246, 222, 240));
            }
        }
    }

    private drawHonorDetail(renderer: Renderer, time: f64, px: f64, py: f64, pw: f64, ph: f64, idx: i32, unlocked: bool): void {
        let p = this.portrait;
        let c = this.compact;
        let cx = px + pw * 0.5;
        let sealR = p ? clampD(pw * 0.11, 56.0, 76.0) : (c ? clampD(ph * 0.09, 44.0, 58.0) : clampD(ph * 0.095, 44.0, 58.0));
        let topPad2 = p ? 60.0 : (c ? 46.0 : 46.0);
        let sealCy = py + topPad2 + sealR * 1.64;
        // ornamental ring + rays around the honor seal
        this.dashedArc(renderer, cx, sealCy, sealR * 1.44, 1.4, unlocked ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 110) : Color.rgba(190, 176, 154, 62), 0.0, 6.2831853, 20);
        for (let i = 0; i < 8; i++) {
            let a = <f64>i * 0.7853982 + 0.3926991;
            let ca = Math.cos(a);
            let sa = Math.sin(a);
            this.drawLine(renderer, cx + ca * sealR * 1.52, sealCy + sa * sealR * 1.52, cx + ca * sealR * 1.64, sealCy + sa * sealR * 1.64, 1.5, unlocked ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 170) : Color.rgba(190, 176, 154, 74));
        }
        this.drawHonorSeal(renderer, cx, sealCy, sealR, unlocked, time, idx);
        let tx = px + (p ? 48.0 : (c ? 120.0 : 100.0));
        let tw = pw - (tx - px) * 2.0;
        let ty = sealCy + sealR * 1.64 + (p ? 20.0 : (c ? 12.0 : 16.0));
        let name = ACH_NAMES[idx];
        let desc = ACH_DESC[idx];
        this.drawDetailBody(renderer, tx, ty, tw, name, desc, "", achProgressFor(this.colStats, idx), ACH_THRESHOLD[idx], unlocked, 1, true);
    }

    // ---- Toast (top-layer glass pill)

    drawToast(renderer: Renderer, time: f64, title: string, body: string, alpha: f64): void {
        let a = clampD(alpha, 0.0, 1.0);
        if (a <= 0.004) { return; }
        let p = this.portrait;
        let c = this.compact;
        let tl = this.lblToastTitle;
        let bl = this.lblToastBody;
        if (tl == null || bl == null) { return; }
        let padX = p ? 36.0 : (c ? 46.0 : 33.0);
        let padY = p ? 22.0 : (c ? 24.0 : 18.0);
        let gap = p ? 12.0 : (c ? 10.0 : 10.0);
        let maxW = p ? this.bw - 88.0 : (c ? 1100.0 : 760.0);
        let contentW = maxW - padX * 2.0;
        let tTh = this.textH(tl);
        let bTh = this.textH(bl);
        let bLines = 0;
        if (body != "") {
            bLines = this.wrapInto(bl, body, contentW, 3, this.wrapA);
        }
        tl.set(title);
        let tFit = this.fitScale(tl, contentW);
        let titleW = tl.tw * tFit;
        let maxLineW = titleW;
        for (let i = 0; i < bLines; i++) {
            bl.set(this.wrapA[i]);
            if (bl.tw > maxLineW) { maxLineW = bl.tw; }
        }
        let minW = p ? 290.0 : (c ? 430.0 : 310.0);
        let pillW = maxLineW + padX * 2.0 + (p ? 26.0 : (c ? 28.0 : 26.0));
        if (pillW < minW) { pillW = minW; }
        if (pillW > maxW) { pillW = maxW; }
        let bLH = bTh * 1.34;
        let pillH = padY * 2.0 + tTh + (bLines > 0 ? gap + <f64>bLines * bLH : 0.0);
        let x = this.bw * 0.5 - pillW * 0.5;
        let y = p ? this.topPad + 14.0 : (c ? this.topPad + 2.0 : this.topPad + 8.0);
        if (this.lastRoot == 0 && !p && !c) {
            // keep the title wordmark unobstructed: float above the command dock
            y = this.titleDock.y - pillH - 14.0;
            if (y < 150.0) { y = 150.0; }
        }
        let yy = y - (1.0 - a) * 8.0;

        renderer.save();
        renderer.modulateOpacity(a);
        let rad = pillH * 0.5;
        if (rad > 34.0) { rad = 34.0; }
        this.fillRound(renderer, x + 1.5, yy + 6.0, pillW, pillH, rad, Color.rgba(0, 0, 0, 112));
        this.glowCircle(renderer, this.bw * 0.5, yy + pillH * 0.5, pillW * 0.56, 236, 190, 108, 40);
        this.fillRoundGradStops(renderer, x, yy, pillW, pillH, rad, [
            GradientStop(0.0, Color.rgba(38, 29, 21, 246)),
            GradientStop(0.52, Color.rgba(22, 17, 13, 248)),
            GradientStop(1.0, Color.rgba(11, 9, 8, 250)),
        ]);
        this.fillRoundGradStops(renderer, x + 2.0, yy + 2.0, pillW - 4.0, pillH * 0.46, rad * 0.9, [
            GradientStop(0.0, Color.rgba(255, 236, 190, 30)),
            GradientStop(1.0, Color.rgba(255, 236, 190, 0)),
        ]);
        this.strokeRound(renderer, x + 0.8, yy + 0.8, pillW - 1.6, pillH - 1.6, rad, 1.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 216));
        this.strokeRound(renderer, x + 5.6, yy + 5.6, pillW - 11.2, pillH - 11.2, rad - 4.6, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 34));
        // end finials
        let finY = yy + pillH * 0.5;
        this.drawDiamond(renderer, x + rad * 0.92, finY, 3.2, 3.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 176));
        this.drawDiamond(renderer, x + pillW - rad * 0.92, finY, 3.2, 3.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 176));

        let tcx = this.bw * 0.5;
        let tY = yy + padY;
        this.drawLabel(renderer, tl, tcx, tY, Color.rgb(255, 228, 164), 1, 1.0, tFit, true);
        let fgap = p ? 16.0 : (c ? 18.0 : 14.0);
        if (titleW + fgap * 2.0 + 30.0 < pillW) {
            let fdx = tcx - titleW * 0.5 - fgap - 4.0;
            let mY = tY + tTh * tFit * 0.5;
            this.drawDiamond(renderer, fdx, mY, 3.8, 3.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 200));
            this.drawDiamond(renderer, tcx + titleW * 0.5 + fgap + 4.0, mY, 3.8, 3.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 200));
            this.drawLine(renderer, fdx - 22.0, mY, fdx - 9.0, mY, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 116));
            this.drawLine(renderer, tcx + titleW * 0.5 + fgap + 9.0, mY, tcx + titleW * 0.5 + fgap + 22.0, mY, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 116));
        }
        if (bLines > 0) {
            // hairline divider between title and body
            let dY = tY + tTh * tFit + gap * 0.42;
            this.fillRoundGradHStops(renderer, tcx - pillW * 0.34, dY, pillW * 0.68, 1.2, 0.6, [
                GradientStop(0.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
                GradientStop(0.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 126)),
                GradientStop(1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
            ]);
            let bY = tY + tTh * tFit + gap;
            for (let i = 0; i < bLines; i++) {
                bl.set(this.wrapA[i]);
                this.drawLabel(renderer, bl, tcx, bY + <f64>i * bLH, Color.rgba(242, 232, 216, 244), 1, 1.0, 1.0, false);
            }
        }
        renderer.restore();
    }

    // Floating score/banner text drawn in play screen design coords
    // kind: 0 normal +score (bone), 1 MANIFEST (gold, larger), 2 MISS (red),
    //       3 RESONANT / ECTO BURST (bright gold, slightly larger).
    drawFloating(renderer: Renderer, text: string, x: f64, y: f64, opacity: f64, scale: f64, kind: i32): void {
        let lf = this.lblFloat;
        if (lf == null || opacity <= 0.004) { return; }
        lf.set(text);
        let col = Color.rgb(255, 246, 232);
        let sc = scale;
        if (kind == 1) {
            col = Color.rgb(255, 222, 140);
            sc = scale * 1.20;
            let gw = lf.tw * sc * 0.62 + 50.0;
            this.glowCircle(renderer, x, y + lf.th * sc * 0.5, gw, 255, 214, 132, clampA(96.0 * opacity));
            this.glowCircle(renderer, x, y + lf.th * sc * 0.5, gw * 0.55, 255, 240, 200, clampA(56.0 * opacity));
        } else if (kind == 2) {
            col = Color.rgb(250, 112, 102);
            sc = scale * 0.98;
            let gw = lf.tw * sc * 0.58 + 34.0;
            this.glowCircle(renderer, x, y + lf.th * sc * 0.5, gw, 210, 52, 44, clampA(58.0 * opacity));
        } else if (kind == 3) {
            col = Color.rgb(255, 236, 170);
            sc = scale * 1.14;
            let gw = lf.tw * sc * 0.62 + 46.0;
            this.glowCircle(renderer, x, y + lf.th * sc * 0.5, gw, 255, 224, 150, clampA(86.0 * opacity));
            this.glowCircle(renderer, x, y + lf.th * sc * 0.5, gw * 0.52, 255, 246, 214, clampA(46.0 * opacity));
        } else {
            sc = scale;
        }
        this.drawLabel(renderer, lf, x, y, col, 1, opacity, sc, true);
        if (kind == 1 || kind == 3) {
            let half = lf.tw * sc * 0.5 + 19.0;
            let dy = y + lf.th * sc * 0.5;
            this.drawDiamond(renderer, x - half, dy, 3.4, 3.4, Color.rgba(255, 238, 192, clampA(210.0 * opacity)));
            this.drawDiamond(renderer, x + half, dy, 3.4, 3.4, Color.rgba(255, 238, 192, clampA(210.0 * opacity)));
        }
    }

    // Returns design-space screen coords from normalized uv
    designX(uv: f64): f64 { return uv * this.bw; }
    designY(uv: f64): f64 { return uv * this.bh; }
}

export function formatInt(n: i32): string {
    let neg = n < 0;
    let v = neg ? -n : n;
    if (v == 0) { return "0"; }
    let digits = "0123456789";
    let out0 = "";
    let out = out0;
    while (v > 0) {
        let d = v % 10;
        out = digits.charAt(d) + out;
        v = v / 10;
    }
    if (neg) { out = "-" + out; }
    // insert commas every 3 digits
    let len = out.length;
    if (len <= 3) { return out; }
    let withCommas = "";
    for (let i = 0; i < len; i++) {
        if (i > 0 && (len - i) % 3 == 0) { withCommas = withCommas + ","; }
        withCommas = withCommas + out.charAt(i);
    }
    return withCommas;
}
