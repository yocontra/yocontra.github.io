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
const C_PARCH_R: i32 = 230;
const C_PARCH_G: i32 = 217;
const C_PARCH_B: i32 = 194;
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
    "SPIRIT MANIFESTS",
    "WILDCARDS RELEASED",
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
    if (stat == 7) { return "Trigger " + n.toString() + " spirit manifests"; }
    if (stat == 8) { return "Release " + n.toString() + " wildcards"; }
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
    aimOn: bool = false;
    aimSX: f64 = 0.0;
    aimSY: f64 = 0.0;
    aimEX: f64 = 0.0;
    aimEY: f64 = 0.0;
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
    // Luxury type system (OFL): Cormorant Garamond display/accent, Spectral literary body, Jost couture UI.
    fontTitle: Font? = null;       // Cormorant Garamond SemiBold — display / editorial
    fontItalic: Font? = null;      // Cormorant Garamond Italic — taglines / subtitles
    fontText: Font? = null;        // Spectral Regular — literary body
    fontTextItalic: Font? = null;  // Spectral Italic — album flavors / descriptions
    fontBody: Font? = null;        // Jost Regular — labels / metadata
    fontUIMedium: Font? = null;    // Jost Medium — buttons / tabs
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
    lblNextCap: Label? = null;
    lblSwap: Label? = null;
    lblKeyS: Label? = null;
    lblAimHint: Label? = null;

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
    swapRect: Rect = new Rect();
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
    zumaNextSeen: i32 = -1;
    zumaNextT: f64 = -1000.0;

    init(context: Context): bool {
        this.ctx = context;
        let fc = context.font("Cormorant");
        let fci = context.font("CormorantItalic");
        let fs = context.font("Spectral");
        let fsi = context.font("SpectralItalic");
        let fj = context.font("Jost");
        let fjm = context.font("JostMedium");
        if (fc == null || fci == null || fs == null || fsi == null || fj == null || fjm == null) {
            context.log("hud: missing Cormorant/Spectral/Jost fonts");
            return false;
        }
        this.fontTitle = fc;
        this.fontItalic = fci;
        this.fontText = fs;
        this.fontTextItalic = fsi;
        this.fontBody = fj;
        this.fontUIMedium = fjm;
        this.buildLabels();
        return true;
    }

    private makeLabel(font: Font, size: f32, tracking: f32): Label {
        let l = new Label(font, size, tracking);
        // Optical vertical centre = ink centre as a fraction of the measured line box,
        // derived from each family's ascent/descent/cap-height metrics.
        let ft = this.fontTitle;
        let fi = this.fontItalic;
        let fts = this.fontText;
        let ftsi = this.fontTextItalic;
        let fjm = this.fontUIMedium;
        let fb = this.fontBody;
        if (ft != null && font == ft) { l.vc = 0.505; }
        else if (fi != null && font == fi) { l.vc = 0.515; }
        else if (fts != null && font == fts) { l.vc = 0.52; }
        else if (ftsi != null && font == ftsi) { l.vc = 0.52; }
        else if (fjm != null && font == fjm) { l.vc = 0.50; }
        else if (fb != null && font == fb) { l.vc = 0.50; }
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
        let fd = this.fontTitle;        // Cormorant SemiBold
        let fi = this.fontItalic;       // Cormorant Italic
        let fs = this.fontText;         // Spectral Regular
        let fsi = this.fontTextItalic;  // Spectral Italic
        let fj = this.fontBody;         // Jost Regular
        let fuj = this.fontUIMedium;    // Jost Medium
        if (fd == null || fi == null || fs == null || fsi == null || fj == null || fuj == null) { return; }
        let p = this.portrait;
        let c = this.compact;

        // ---- Title lockup: Cormorant display wordmark + italic tagline
        let ws = p ? 72.0 : (c ? 52.0 : 86.0);
        let wt = p ? 7.0 : (c ? 4.4 : 8.0);
        this.lblWordmark = this.makeLabel(fd, <f32>ws, <f32>wt);
        this.lblSubtitle = this.makeLabel(fi, <f32>(p ? 30.0 : (c ? 25.0 : 28.0)), <f32>(p ? 0.5 : 0.4));
        this.lblHint = this.makeLabel(fi, <f32>(p ? 24.0 : (c ? 23.0 : 19.0)), 0.2);
        this.lblMute = this.makeLabel(fj, <f32>(p ? 23.0 : (c ? 22.0 : 17.0)), <f32>(p ? 1.8 : (c ? 1.6 : 2.2)));
        this.lblChip = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 21.0 : 17.0)), <f32>(p ? 1.8 : (c ? 1.6 : 2.0)));

        // ---- Button labels (Jost Medium; tracked couture caps)
        this.lblBtnA = this.makeLabel(fuj, <f32>(p ? 32.0 : (c ? 27.0 : 21.0)), <f32>(p ? 2.6 : (c ? 2.0 : 2.2)));
        this.lblBtnB = this.makeLabel(fuj, <f32>(p ? 29.0 : (c ? 25.0 : 20.0)), <f32>(p ? 2.2 : (c ? 1.8 : 2.0)));
        this.lblBtnC = this.makeLabel(fuj, <f32>(p ? 28.0 : (c ? 24.0 : 19.0)), <f32>(p ? 2.0 : (c ? 1.6 : 1.8)));
        this.lblBtnD = this.makeLabel(fuj, <f32>(p ? 28.0 : (c ? 24.0 : 19.0)), <f32>(p ? 2.0 : (c ? 1.6 : 1.8)));
        this.lblBtnE = this.makeLabel(fuj, <f32>(p ? 28.0 : (c ? 24.0 : 19.0)), <f32>(p ? 2.0 : (c ? 1.6 : 1.8)));
        this.lblMenu = this.makeLabel(fuj, <f32>(p ? 26.0 : (c ? 21.0 : 19.0)), <f32>(p ? 1.8 : (c ? 1.6 : 2.0)));
        this.lblMenuSub = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 20.0 : 15.5)), <f32>(p ? 1.4 : (c ? 1.2 : 1.5)));
        this.lblPrimary = this.makeLabel(fuj, <f32>(p ? 33.0 : (c ? 28.0 : 21.0)), <f32>(p ? 2.6 : (c ? 2.2 : 2.6)));
        this.lblBack = this.makeLabel(fuj, <f32>(p ? 24.0 : (c ? 23.0 : 18.0)), <f32>(p ? 2.2 : (c ? 2.0 : 2.0)));
        this.lblTutBtn = this.makeLabel(fuj, <f32>(p ? 30.0 : (c ? 26.0 : 22.0)), 2.2);
        this.lblTutSkip = this.makeLabel(fj, <f32>(p ? 23.0 : (c ? 21.0 : 17.0)), 2.0);
        this.lblTutAction = this.makeLabel(fuj, <f32>(p ? 23.0 : (c ? 21.0 : 17.5)), <f32>(p ? 1.8 : (c ? 1.6 : 1.8)));
        this.lblNextCap = this.makeLabel(fj, <f32>(p ? 18.0 : (c ? 16.0 : 13.5)), <f32>(p ? 2.4 : (c ? 2.2 : 2.6)));
        this.lblSwap = this.makeLabel(fuj, <f32>(p ? 29.0 : (c ? 24.0 : 21.0)), <f32>(p ? 2.4 : (c ? 2.0 : 2.2)));
        this.lblKeyS = this.makeLabel(fuj, <f32>(p ? 18.0 : (c ? 16.0 : 13.0)), 0.4);
        this.lblAimHint = this.makeLabel(fj, <f32>(p ? 21.0 : (c ? 19.0 : 15.5)), <f32>(p ? 2.4 : (c ? 2.0 : 2.4)));

        // ---- Display / editorial (Cormorant SemiBold)
        this.lblHeader = this.makeLabel(fd, <f32>(p ? 56.0 : (c ? 42.0 : 50.0)), 1.0);
        this.lblTile = this.makeLabel(fd, <f32>(p ? 38.0 : (c ? 28.0 : 36.0)), 0.4);
        this.lblLevelName = this.makeLabel(fd, <f32>(p ? 40.0 : (c ? 34.0 : 30.0)), 0.6);
        this.lblScore = this.makeLabel(fd, <f32>(p ? 62.0 : (c ? 48.0 : 50.0)), 0.5);
        this.lblStartTitle = this.makeLabel(fd, <f32>(p ? 64.0 : (c ? 48.0 : 58.0)), <f32>(p ? 2.6 : (c ? 2.0 : 2.4)));
        this.lblBurst = this.makeLabel(fd, <f32>(p ? 50.0 : (c ? 42.0 : 42.0)), <f32>(p ? 3.2 : (c ? 2.8 : 3.0)));
        this.lblPanelTitle = this.makeLabel(fd, <f32>(p ? 64.0 : (c ? 50.0 : 54.0)), 1.6);
        this.lblResultTitle = this.makeLabel(fd, <f32>(p ? 58.0 : (c ? 44.0 : 50.0)), <f32>(p ? 1.6 : (c ? 1.2 : 1.6)));
        this.lblResultScore = this.makeLabel(fd, <f32>(p ? 100.0 : (c ? 68.0 : 80.0)), 0.8);
        this.lblFloat = this.makeLabel(fd, <f32>(p ? 44.0 : (c ? 36.0 : 34.0)), 0.4);
        this.lblScreenTitle = this.makeLabel(fd, <f32>(p ? 54.0 : (c ? 42.0 : 54.0)), <f32>(p ? 1.4 : (c ? 1.2 : 1.4)));
        this.lblChapterBig = this.makeLabel(fd, <f32>(p ? 56.0 : (c ? 44.0 : 48.0)), 1.0);
        this.lblChName = this.makeLabel(fd, <f32>(p ? 29.0 : (c ? 24.0 : 26.0)), 0.3);
        this.lblChNum = this.makeLabel(fd, <f32>(p ? 28.0 : (c ? 24.0 : 26.0)), 0.2);
        this.lblCardName = this.makeLabel(fd, <f32>(p ? 30.0 : (c ? 24.0 : 23.0)), 0.2);
        this.lblHonorName = this.makeLabel(fd, <f32>(p ? 28.0 : (c ? 24.0 : 24.0)), 0.2);
        this.lblDetailName = this.makeLabel(fd, <f32>(p ? 46.0 : (c ? 40.0 : 42.0)), 0.5);
        this.lblToastTitle = this.makeLabel(fd, <f32>(p ? 30.0 : (c ? 27.0 : 25.0)), 2.0);
        this.lblTutTitle = this.makeLabel(fd, <f32>(p ? 40.0 : (c ? 30.0 : 32.0)), 1.6);

        // ---- Accent / literary (Cormorant Italic + Spectral Regular/Italic)
        this.lblScreenSub = this.makeLabel(fi, <f32>(p ? 28.0 : (c ? 23.0 : 25.0)), 0.3);
        this.lblResultSub = this.makeLabel(fi, <f32>(p ? 30.0 : (c ? 24.0 : 26.0)), 0.3);
        let tutBodySize: f32 = <f32>(p ? 27.0 : (c ? 23.0 : 21.0));
        this.lblTutBody0 = this.makeLabel(fs, tutBodySize, 0.0);
        this.lblTutBody1 = this.makeLabel(fs, tutBodySize, 0.0);
        this.lblTutBody2 = this.makeLabel(fs, tutBodySize, 0.0);
        this.lblTutBody3 = this.makeLabel(fs, tutBodySize, 0.0);
        this.lblTutMeasure = this.makeLabel(fs, tutBodySize, 0.0);
        this.lblCardFlavor = this.makeLabel(fsi, <f32>(p ? 24.0 : (c ? 20.0 : 17.0)), 0.0);
        this.lblHonorDesc = this.makeLabel(fs, <f32>(p ? 24.0 : (c ? 20.0 : 16.5)), 0.0);
        this.lblDetailBody = this.makeLabel(fsi, <f32>(p ? 26.0 : (c ? 22.0 : 20.0)), 0.0);
        this.lblDetailReq = this.makeLabel(fs, <f32>(p ? 25.0 : (c ? 21.0 : 17.5)), 0.0);
        this.lblToastBody = this.makeLabel(fs, <f32>(p ? 25.0 : (c ? 22.0 : 18.0)), 0.0);

        // ---- Labels / metadata (Jost Regular)
        this.lblLevelTag = this.makeLabel(fj, <f32>(p ? 23.0 : (c ? 22.0 : 17.0)), <f32>(p ? 2.6 : (c ? 2.2 : 2.8)));
        this.lblScoreCap = this.makeLabel(fj, <f32>(p ? 23.0 : (c ? 22.0 : 16.5)), <f32>(p ? 2.6 : (c ? 2.2 : 2.8)));
        this.lblCombo = this.makeLabel(fuj, <f32>(p ? 28.0 : (c ? 26.0 : 20.0)), 2.0);
        this.lblBest = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 21.0 : 16.0)), 1.6);
        this.lblStartSub = this.makeLabel(fj, <f32>(p ? 25.0 : (c ? 22.0 : 18.0)), <f32>(p ? 3.0 : (c ? 2.4 : 3.0)));
        this.lblBurstSub = this.makeLabel(fj, <f32>(p ? 24.0 : (c ? 21.0 : 16.5)), 2.8);
        this.lblResTag = this.makeLabel(fuj, <f32>(p ? 23.0 : (c ? 22.0 : 17.0)), <f32>(p ? 1.8 : (c ? 1.6 : 2.0)));
        this.lblResultScoreCap = this.makeLabel(fj, <f32>(p ? 23.0 : (c ? 22.0 : 16.5)), 2.6);
        this.lblResultBest = this.makeLabel(fuj, <f32>(p ? 23.0 : (c ? 22.0 : 17.0)), <f32>(p ? 2.2 : (c ? 2.0 : 2.4)));
        this.lblResultStat = this.makeLabel(fj, <f32>(p ? 23.0 : (c ? 22.0 : 16.5)), <f32>(p ? 1.8 : (c ? 1.6 : 1.6)));
        this.lblKeyHint = this.makeLabel(fuj, <f32>(p ? 22.0 : (c ? 20.0 : 15.5)), 0.2);
        this.lblHeaderSmall = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 21.0 : 17.0)), <f32>(p ? 2.2 : (c ? 2.0 : 2.4)));
        this.lblLvlStars = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 21.0 : 16.0)), 1.4);
        this.lblChTag = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 20.0 : 16.0)), <f32>(p ? 1.8 : (c ? 1.4 : 2.0)));
        this.lblChStars = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 20.0 : 16.0)), 0.8);
        this.lblChHint = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 20.0 : 16.0)), 1.2);
        this.lblTab = this.makeLabel(fuj, <f32>(p ? 25.0 : (c ? 23.0 : 19.0)), <f32>(p ? 1.2 : (c ? 1.0 : 1.6)));
        this.lblCardHint = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 20.0 : 16.0)), 1.0);
        this.lblPage = this.makeLabel(fj, <f32>(p ? 25.0 : (c ? 24.0 : 18.0)), 1.8);
        this.lblItemCount = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 21.0 : 16.0)), 1.8);
        this.lblHonorVal = this.makeLabel(fj, <f32>(p ? 21.0 : (c ? 20.0 : 15.0)), 1.0);
        this.lblDetailTag = this.makeLabel(fuj, <f32>(p ? 22.0 : (c ? 21.0 : 16.0)), 2.0);
        this.lblDetailVal = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 21.0 : 16.0)), 1.0);
        this.lblOverline = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 21.0 : 16.0)), <f32>(p ? 2.4 : (c ? 2.2 : 2.8)));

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
            let contW = clampD(dw * 0.34, 350.0, 440.0);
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
            this.tutCard.set(this.pad, this.bh - this.safeBot - 12.0 - 150.0, cw, 150.0);
            let bx = this.tutCard.x + cw - 18.0 - 230.0;
            this.tutBtnRect.set(bx, this.tutCard.y + 41.0, 230.0, 68.0);
            this.tutSkipRect.set(bx - 14.0 - 96.0, this.tutCard.y + 51.0, 96.0, 48.0);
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
            this.resBestOff = 458.0;
            this.resStat1Off = 496.0;
            this.resStat2Off = 524.0;
            this.resRuleHalf = 130.0;
            this.resStarR = 45.0;
            this.resStarSp = 110.0;
        } else if (this.compact) {
            this.cardW = 820.0;
            this.cardH = 646.0;
            this.resTitleOff = 10.0;
            this.resSubOff = 64.0;
            this.resEmOff = 156.0;
            this.resCapOff = 214.0;
            this.resScoreOff = 240.0;
            this.resBestOff = 330.0;
            this.resStat1Off = 357.0;
            this.resStat2Off = 385.0;
            this.resRuleHalf = 140.0;
            this.resStarR = 32.0;
            this.resStarSp = 76.0;
        } else {
            this.cardW = Math.min(this.bw - this.pad * 2.0 - 40.0, 760.0);
            this.cardH = 680.0;
            this.resTitleOff = 22.0;
            this.resSubOff = 84.0;
            this.resEmOff = 174.0;
            this.resCapOff = 236.0;
            this.resScoreOff = 258.0;
            this.resBestOff = 362.0;
            this.resStat1Off = 394.0;
            this.resStat2Off = 420.0;
            this.resRuleHalf = 112.0;
            this.resStarR = 35.0;
            this.resStarSp = 92.0;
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
            let gTop = 176.0;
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
            let lTop = 150.0;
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
            let tabY0 = 152.0;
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

    // Generous measured side breathing room for every interactive label.
    private buttonMaxW(w: f64, h: f64): f64 {
        let side = w * 0.14;
        let byH = h * 0.44;
        if (side < byH) { side = byH; }
        if (side < 14.0) { side = 14.0; }
        let mw = w - side * 2.0;
        if (mw < 32.0) { mw = w - 16.0; }
        return mw;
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
        // Tactile language: restrained radius; primary = warm ivory/brushed-brass plaque with
        // dark ink label + engraved inner hairline; secondary = obsidian leather with burnished
        // hairline. No icons, no glossy pills, no stacked glow rings.
        let r = clampD(rect.h * 0.085, 3.0, 6.0);
        let lift = enabled ? 1.8 * hov : 0.0;
        let x = rect.x;
        let y = rect.y - lift;
        let w = rect.w;
        let h = rect.h;
        let cx = x + w * 0.5;
        let cy = y + h * 0.5;
        let maxW = this.buttonMaxW(w, h);
        let isPrimary = primary && enabled;
        if (isPrimary) {
            this.fillRound(renderer, x, y + 4.0, w, h, r, Color.rgba(0, 0, 0, clampA(58.0 + 24.0 * hov)));
            this.fillRoundGradStops(renderer, x, y, w, h, r, [
                GradientStop(0.0, Color.rgba(249, 238, 218, 255)),
                GradientStop(0.46, Color.rgba(235, 218, 186, 255)),
                GradientStop(0.80, Color.rgba(219, 194, 150, 255)),
                GradientStop(1.0, Color.rgba(198, 166, 114, 255)),
            ]);
            let sh = h * 0.42;
            this.fillRoundGradStops(renderer, x + 1.5, y + 1.5, w - 3.0, sh, Math.max(1.0, r - 1.0), [
                GradientStop(0.0, Color.rgba(255, 250, 236, clampA(62.0 + 24.0 * hov))),
                GradientStop(1.0, Color.rgba(255, 250, 236, 0)),
            ]);
            if (pulse) {
                let ph = time * 0.20 + x * 0.0037;
                let u = ph - Math.floor(ph);
                let bandW = w * 0.22;
                if (bandW > 112.0) { bandW = 112.0; }
                let bx = x + r + bandW * 0.5 + u * (w - r * 2.0 - bandW);
                this.fillRoundGradHStops(renderer, bx - bandW * 0.5, y + 2.0, bandW, h * 0.32, h * 0.16, [
                    GradientStop(0.0, Color.rgba(255, 252, 240, 0)),
                    GradientStop(0.5, Color.rgba(255, 252, 240, clampA(18.0 + 10.0 * hov))),
                    GradientStop(1.0, Color.rgba(255, 252, 240, 0)),
                ]);
            }
            this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r, 1.15, Color.rgba(255, 246, 226, 208));
            this.strokeRound(renderer, x + 3.8, y + 3.8, w - 7.6, h - 7.6, Math.max(1.0, r - 2.2), 1.0, Color.rgba(86, 56, 24, clampA(72.0 + 26.0 * hov)));
            if (hov > 0.01) {
                this.strokeRound(renderer, x - 2.2, y - 2.2, w + 4.4, h + 4.4, r + 2.0, 1.1, Color.rgba(255, 240, 200, clampA(118.0 * hov)));
            }
            let ink = Color.rgb(34, 23, 11);
            if (label != null) {
                let s = this.fitScale(label, maxW);
                let tws = label.tw * s;
                let ly = this.vCenterTop(label, cy);
                this.drawFit(renderer, label, cx, ly, ink, 1, 1.0, maxW, false);
                // typographic bookend diamonds only when there is genuine air around the label
                if (w > 190.0 && tws + 84.0 < w) {
                    let off = tws * 0.5 + 19.0;
                    this.drawDiamond(renderer, cx - off, cy, 2.7, 2.7, Color.rgba(92, 62, 28, 132));
                    this.drawDiamond(renderer, cx + off, cy, 2.7, 2.7, Color.rgba(92, 62, 28, 132));
                }
            }
            return;
        }
        // secondary / disabled obsidian plate
        this.fillRound(renderer, x, y + 3.0, w, h, r, Color.rgba(0, 0, 0, enabled ? 54 : 36));
        this.fillRoundGradStops(renderer, x, y, w, h, r, [
            GradientStop(0.0, enabled ? Color.rgba(31, 25, 19, 236) : Color.rgba(20, 16, 13, 214)),
            GradientStop(1.0, enabled ? Color.rgba(13, 10, 8, 242) : Color.rgba(10, 8, 7, 222)),
        ]);
        if (enabled && hov > 0.01) {
            this.fillRound(renderer, x + 1.0, y + 1.0, w - 2.0, h - 2.0, Math.max(1.0, r - 1.0), Color.rgba(240, 204, 142, clampA(16.0 * hov)));
        }
        let sh2 = h * 0.40;
        if (sh2 > 6.0) {
            this.fillRoundGradStops(renderer, x + 1.0, y + 1.0, w - 2.0, sh2, Math.max(1.0, r - 1.0), [
                GradientStop(0.0, Color.rgba(255, 236, 198, clampA(13.0 + 9.0 * hov))),
                GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
            ]);
        }
        this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r, 1.15, enabled ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(92.0 + 96.0 * hov)) : Color.rgba(190, 176, 154, 44));
        let txt = enabled ? (hov > 0.05 ? Color.rgb(255, 242, 220) : Color.rgb(242, 232, 214)) : Color.rgba(214, 202, 182, 122);
        if (label != null) {
            let ly2 = this.vCenterTop(label, cy);
            this.drawFit(renderer, label, cx, ly2, txt, 1, 1.0, maxW, false);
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
        // Single hairline corner brackets (no nested filigree): restrained editorial framing.
        if (s <= 2.0 || w < s * 2.0 + pad * 2.1 || h < s * 2.0 + pad * 2.1) { return; }
        let p = new Path();
        for (let k = 0; k < 4; k++) {
            let left = (k % 2) == 0;
            let top = k < 2;
            let cx = left ? x + pad : x + w - pad;
            let cy = top ? y + pad : y + h - pad;
            let dx = left ? 1.0 : -1.0;
            let dy = top ? 1.0 : -1.0;
            p.moveTo(Vector.xy(<f32>cx, <f32>(cy + dy * s)));
            p.lineTo(Vector.xy(<f32>cx, <f32>cy));
            p.lineTo(Vector.xy(<f32>(cx + dx * s), <f32>cy));
        }
        this.paintStroke.gradient = null;
        this.paintStroke.color = col;
        this.paintStroke.thickness = 1.15;
        renderer.drawPath(p, this.paintStroke);
    }

    private drawOrnamentRule(renderer: Renderer, cx: f64, y: f64, halfW: f64, alpha: i32, thick: f64 = 1.4, dia: f64 = 3.6): void {
        if (halfW < 14.0) { return; }
        let a = clampA(<f64>alpha);
        let cO = Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(<f64>a * 0.38));
        let cI = Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(<f64>a * 0.78));
        this.drawLine(renderer, cx - halfW, y, cx - halfW * 0.30, y, thick, cO);
        this.drawLine(renderer, cx - halfW * 0.86, y, cx - 13.0, y, thick, cI);
        this.drawLine(renderer, cx + halfW * 0.30, y, cx + halfW, y, thick, cO);
        this.drawLine(renderer, cx + 13.0, y, cx + halfW * 0.86, y, thick, cI);
        this.drawDiamond(renderer, cx, y, dia, dia, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, a));
        this.drawDiamond(renderer, cx, y, dia * 0.46, dia * 0.46, Color.rgba(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B, clampA(<f64>a * 1.2)));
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
        // Smoky glass: one soft seat shadow, one warm breath, a single old-gold hairline.
        this.fillRound(renderer, x, y + 8.0, w, h, r, Color.rgba(0, 0, 0, 96));
        if (glowAmt > 0) {
            let pl = 0.55 + 0.45 * Math.sin(time * 1.3);
            this.glowCircle(renderer, x + w * 0.5, y + h * 0.42, w * 0.56, glowR, glowG, glowB, clampA(<f64>glowAmt * 0.34 * pl));
        }
        this.fillRoundGradStops(renderer, x, y, w, h, r, [
            GradientStop(0.0, Color.rgba(34, 28, 22, 238)),
            GradientStop(0.40, Color.rgba(20, 16, 13, 242)),
            GradientStop(1.0, Color.rgba(9, 8, 7, 247)),
        ]);
        let sh = h * 0.30;
        if (sh > 84.0) { sh = 84.0; }
        if (sh > 8.0) {
            this.fillRoundGradStops(renderer, x + 1.5, y + 1.5, w - 3.0, sh, r - 1.5, [
                GradientStop(0.0, Color.rgba(255, 238, 204, 18)),
                GradientStop(1.0, Color.rgba(255, 238, 204, 0)),
            ]);
        }
        this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r, 1.25, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 124));
        this.strokeRound(renderer, x + 5.0, y + 5.0, w - 10.0, h - 10.0, Math.max(2.0, r - 3.5), 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 14));
        if (ornament > 0.0) {
            let dcx = x + w * 0.5;
            let dcy = y + 0.6;
            this.drawDiamond(renderer, dcx, dcy, 4.2, 4.2, Color.rgba(12, 9, 7, 250));
            this.drawDiamond(renderer, dcx, dcy, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 205));
        }
    }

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
        let th = r * 0.30;
        if (th < 1.3) { th = 1.3; }
        this.drawLine(renderer, cx - r * 0.72, cy + r * 0.02, cx - r * 0.18, cy + r * 0.56, th, col);
        this.drawLine(renderer, cx - r * 0.18, cy + r * 0.56, cx + r * 0.80, cy - r * 0.52, th, col);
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
        if (ph < th + 12.0) { ph = th + 12.0; }
        let padX = p ? 20.0 : (c ? 24.0 : 17.0);
        let sr = p ? 8.6 : (c ? 9.2 : 7.2);
        let gap = p ? 9.0 : (c ? 9.0 : 7.0);
        let w = padX * 2.0 + sr * 2.0 + gap + lbl.tw;
        let x = cx - w * 0.5;
        let y = cy - ph * 0.5;
        this.fillRound(renderer, x, y + 2.5, w, ph, 4.0, Color.rgba(0, 0, 0, 52));
        this.fillRoundGradStops(renderer, x, y, w, ph, 4.0, [
            GradientStop(0.0, Color.rgba(28, 22, 17, 226)),
            GradientStop(1.0, Color.rgba(12, 9, 8, 232)),
        ]);
        this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, ph - 1.2, 4.0, 1.05, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 136));
        let sx = x + padX + sr;
        this.drawStar(renderer, sx, cy, sr, Color.rgb(250, 212, 134), true);
        this.drawLabel(renderer, lbl, sx + sr + gap, this.vCenterTop(lbl, cy), Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, 1.0, false);
    }

    private drawSpeaker(renderer: Renderer, cx: f64, cy: f64, s: f64, col: Color, muted: bool, th: f64 = 1.6): void {
        let p = new Path();
        p.moveTo(Vector.xy(<f32>(cx - s * 0.60), <f32>(cy - s * 0.20)));
        p.lineTo(Vector.xy(<f32>(cx - s * 0.28), <f32>(cy - s * 0.20)));
        p.lineTo(Vector.xy(<f32>(cx + s * 0.10), <f32>(cy - s * 0.52)));
        p.lineTo(Vector.xy(<f32>(cx + s * 0.10), <f32>(cy + s * 0.52)));
        p.lineTo(Vector.xy(<f32>(cx - s * 0.28), <f32>(cy + s * 0.20)));
        p.lineTo(Vector.xy(<f32>(cx - s * 0.60), <f32>(cy + s * 0.20)));
        p.close();
        this.paintStroke.gradient = null;
        this.paintStroke.color = col;
        this.paintStroke.thickness = <f32>th;
        renderer.drawPath(p, this.paintStroke);
        if (muted) {
            this.drawLine(renderer, cx + s * 0.46, cy - s * 0.28, cx + s * 0.84, cy + s * 0.28, th, col);
            this.drawLine(renderer, cx + s * 0.84, cy - s * 0.28, cx + s * 0.46, cy + s * 0.28, th, col);
        } else {
            this.drawArc(renderer, cx + s * 0.10, cy, s * 0.32, th, col, -0.88, 0.88, 10);
            this.drawArc(renderer, cx + s * 0.10, cy, s * 0.56, th, col, -0.80, 0.80, 12);
        }
    }

    private drawBackButton(renderer: Renderer, rect: Rect, hov: f64 = 0.0): void {
        // Quiet tertiary link: single burnished chevron + tracked Jost label, hairline on hover.
        let p = this.portrait;
        let c = this.compact;
        let lift = 1.0 * hov;
        let cy = rect.y + rect.h * 0.5 - lift;
        let chs = p ? 6.8 : (c ? 6.8 : 5.0);
        let padL = p ? 16.0 : (c ? 14.0 : 8.0);
        let chx = rect.x + padL + chs * 0.9;
        let icol = Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(182.0 + 64.0 * hov));
        this.drawChevron(renderer, chx, cy, chs, icol, p ? 1.9 : (c ? 1.9 : 1.6));
        let bk = this.lblBack;
        if (bk != null) { bk.set("BACK"); }
        let lx = chx + chs * 1.15 + (p ? 10.0 : (c ? 10.0 : 8.0));
        let col = hov > 0.05 ? Color.rgb(255, 242, 220) : Color.rgba(242, 232, 214, 232);
        if (bk != null) {
            let maxW = rect.x + rect.w - lx - 8.0;
            let ly = this.vCenterTop(bk, cy);
            this.drawFit(renderer, bk, lx, ly, col, 0, 1.0, maxW, false);
            if (hov > 0.01) {
                let uw = bk.tw * this.fitScale(bk, maxW);
                this.drawLine(renderer, lx, cy + bk.th * 0.34, lx + uw, cy + bk.th * 0.34, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(150.0 * hov)));
            }
        }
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
        let rad = 8.0;
        this.fillRound(renderer, x, y + 3.0, w, h, rad, Color.rgba(0, 0, 0, 54));
        this.fillRoundGradStops(renderer, x, y, w, h, rad, [
            GradientStop(0.0, Color.rgba(24, 20, 17, 232)),
            GradientStop(0.55, Color.rgba(15, 12, 10, 238)),
            GradientStop(1.0, Color.rgba(9, 7, 6, 242)),
        ]);
        this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, rad, 1.05, Color.rgba(190, 176, 154, clampA(46.0 + 40.0 * hov)));
        let mn = w < h ? w : h;
        let r = mn * 0.17;
        let gl = this.lblCardHint;
        if (gl == null) { return; }
        let maxW = w - 30.0;
        let n1 = this.wrapInto(gl, h1, maxW, 1, this.wrapA);
        let n2 = this.wrapInto(gl, h2, maxW, 1, this.wrapB);
        let lh = this.textH(gl) * 1.22;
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
        let rad = 8.0;
        let y0 = y - 1.6 * hov;
        let cx = x + w * 0.5;
        if (hov > 0.01) {
            this.glowCircle(renderer, cx, y0 + h * 0.5, w * 0.58, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(22.0 * hov));
        }
        this.fillRound(renderer, x, y0 + 3.0, w, h, rad, Color.rgba(0, 0, 0, 58));
        this.fillRoundGradStops(renderer, x, y0, w, h, rad, [
            GradientStop(0.0, Color.rgba(32, 26, 20, 228)),
            GradientStop(0.5, Color.rgba(20, 16, 13, 236)),
            GradientStop(1.0, Color.rgba(11, 9, 8, 240)),
        ]);
        this.fillRoundGradStops(renderer, x + 1.0, y0 + 1.0, w - 2.0, h * 0.32, Math.max(1.0, rad - 1.0), [
            GradientStop(0.0, Color.rgba(255, 236, 200, 16)),
            GradientStop(1.0, Color.rgba(255, 236, 200, 0)),
        ]);
        this.strokeRound(renderer, x + 0.6, y0 + 0.6, w - 1.2, h - 1.2, rad, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(94.0 + 84.0 * hov)));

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
        let nLH = nTh * 1.06;
        let fLH = fTh * 0.92;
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
        let rad = 8.0;
        let y0 = y - 1.6 * hov;
        if (hov > 0.01) {
            this.glowCircle(renderer, x + w * 0.5, y0 + h * 0.5, w * 0.45, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(20.0 * hov));
        }
        this.fillRound(renderer, x, y0 + 3.0, w, h, rad, Color.rgba(0, 0, 0, 54));
        if (unlocked) {
            this.fillRoundGradStops(renderer, x, y0, w, h, rad, [
                GradientStop(0.0, Color.rgba(32, 26, 20, 228)),
                GradientStop(0.55, Color.rgba(20, 16, 13, 236)),
                GradientStop(1.0, Color.rgba(11, 9, 8, 240)),
            ]);
            this.fillRoundGradStops(renderer, x + 1.0, y0 + 1.0, w - 2.0, h * 0.40, Math.max(1.0, rad - 1.0), [
                GradientStop(0.0, Color.rgba(255, 236, 200, 14)),
                GradientStop(1.0, Color.rgba(255, 236, 200, 0)),
            ]);
            this.strokeRound(renderer, x + 0.6, y0 + 0.6, w - 1.2, h - 1.2, rad, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(100.0 + 84.0 * hov)));
        } else {
            this.fillRoundGradStops(renderer, x, y0, w, h, rad, [
                GradientStop(0.0, Color.rgba(22, 18, 15, 228)),
                GradientStop(1.0, Color.rgba(11, 9, 8, 236)),
            ]);
            this.strokeRound(renderer, x + 0.6, y0 + 0.6, w - 1.2, h - 1.2, rad, 1.05, Color.rgba(190, 176, 154, 44));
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
        let nLH = nTh * 1.06;
        let dLH = dTh * 0.98;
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

    // ---- play HUD: top bar, Zuma aim guide + controls, banners, tutorial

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

        // Pause medallion (hover channel 7): quiet smoke glass, single hairline, two bars.
        let pb = this.pauseBtn;
        let hovP = this.hoverFor(7, pb);
        let orR = pb.w * 0.5;
        let pbcx = pb.cx();
        let pbcy = pb.cy() - 1.2 * hovP;
        this.fillRound(renderer, pbcx - orR, pbcy - orR + 2.0, orR * 2.0, orR * 2.0, orR, Color.rgba(0, 0, 0, 54));
        this.fillCircle(renderer, pbcx, pbcy, orR, Color.rgba(18, 14, 11, clampA(196.0 + 34.0 * hovP)));
        if (hovP > 0.01) {
            this.fillCircle(renderer, pbcx, pbcy, orR - 1.5, Color.rgba(240, 204, 142, clampA(18.0 * hovP)));
        }
        this.strokeCircle(renderer, pbcx, pbcy, orR, 1.15, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(124.0 + 92.0 * hovP)));
        let barW = p ? 8.0 : (c ? 7.4 : 5.0);
        let barH = p ? 30.0 : (c ? 25.0 : 19.0);
        let barGap = p ? 10.0 : (c ? 8.6 : 6.0);
        this.fillRound(renderer, pbcx - barGap - barW, pbcy - barH * 0.5, barW, barH, barW * 0.30, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B));
        this.fillRound(renderer, pbcx + barGap, pbcy - barH * 0.5, barW, barH, barW * 0.30, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B));

        // Header: accent rule + Jost overline tag + Cormorant level name (kept clear of the life rail)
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
        this.fillRound(renderer, railX + 1.0, railY + 4.0, railW, railH, railH * 0.5, Color.rgba(0, 0, 0, 62));
        this.fillRoundGradStops(renderer, railX, railY, railW, railH, railH * 0.5, [
            GradientStop(0.0, Color.rgba(34, 27, 20, 218)),
            GradientStop(0.55, Color.rgba(18, 14, 11, 228)),
            GradientStop(1.0, Color.rgba(9, 7, 6, 234)),
        ]);
        this.strokeRound(renderer, railX + 0.6, railY + 0.6, railW - 1.2, railH - 1.2, railH * 0.5, 1.15, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 118));
        this.drawDiamond(renderer, railX + railH * 0.5, lifeCy, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 156));
        this.drawDiamond(renderer, railX + railW - railH * 0.5, lifeCy, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 156));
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
        let centerY = p ? this.bh - 128.0 : this.bh - 98.0;
        let slide = (1.0 - a) * 14.0;
        let bandH = p ? 200.0 : 174.0;
        this.fillRectGradH(renderer, 0.0, centerY - bandH * 0.5, this.bw, bandH, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
            GradientStop(0.30, Color.rgba(4, 3, 3, clampA(112.0 * a))),
            GradientStop(0.5, Color.rgba(4, 3, 3, clampA(152.0 * a))),
            GradientStop(0.70, Color.rgba(4, 3, 3, clampA(112.0 * a))),
            GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
        ]);
        let tag = this.lblStartSub;
        let st = this.lblStartTitle;
        let tagStr = view.headerTag != "" ? view.headerTag : "LEVEL " + pad2(sim.levelIndex + 1);
        let titleStr = view.headerName != "" ? view.headerName : sim.levelName();
        if (tag != null) { tag.set(tagStr); }
        if (st != null) { st.set(titleStr); }
        let fitT = tag != null ? this.fitScale(tag, this.bw * 0.62) : 1.0;
        let fitS = st != null ? this.fitScale(st, this.bw - (p ? 120.0 : 200.0)) : 1.0;
        let thT = tag != null ? tag.th * fitT : 20.0;
        let thS = st != null ? st.th * fitS : 60.0;
        let gap1 = p ? 6.0 : 5.0;
        let gap2 = p ? 12.0 : 9.0;
        let totalH = thT + gap1 + thS + gap2;
        let top = centerY - totalH * 0.5 + slide;
        let tagY = top;
        let titleY = top + thT + gap1;
        let ruleY = titleY + thS + gap2;
        if (tag != null) {
            let twT = tag.tw * fitT;
            this.drawLabel(renderer, tag, cx, tagY, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, a, fitT, true);
            let ly = tagY + thT * tag.vc;
            let rw = p ? 58.0 : 48.0;
            let l0 = cx - twT * 0.5 - 18.0;
            let r0 = cx + twT * 0.5 + 18.0;
            this.drawLine(renderer, l0 - rw, ly, l0, ly, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(124.0 * a)));
            this.drawLine(renderer, r0, ly, r0 + rw, ly, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(124.0 * a)));
            this.drawDiamond(renderer, l0 - 7.0, ly, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(196.0 * a)));
            this.drawDiamond(renderer, r0 + 7.0, ly, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(196.0 * a)));
        }
        if (st != null) {
            this.glowCircle(renderer, cx, titleY + thS * 0.5, Math.min(this.bw * 0.32, st.tw * fitS * 0.60 + 50.0), 255, 214, 150, clampA(22.0 * a));
            this.drawLabel(renderer, st, cx, titleY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, a, fitS, true);
        }
        this.drawOrnamentRule(renderer, cx, ruleY, p ? 132.0 : 148.0, clampA(146.0 * a), 1.2, p ? 3.4 : 3.0);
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
        let pop = 1.0 + 0.12 * Math.sin(appear * 3.14159) + 0.015 * Math.sin(time * 7.0);
        let pulse = 0.5 + 0.5 * Math.sin(time * 8.0);
        let bandH = p ? 154.0 : 128.0;
        this.fillRectGradH(renderer, 0.0, centerY - bandH * 0.5, this.bw, bandH, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
            GradientStop(0.28, Color.rgba(8, 6, 3, clampA(166.0 * a))),
            GradientStop(0.5, Color.rgba(14, 9, 4, clampA(216.0 * a))),
            GradientStop(0.72, Color.rgba(8, 6, 3, clampA(166.0 * a))),
            GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
        ]);
        this.fillRoundGradHStops(renderer, cx - this.bw * 0.28, centerY - bandH * 0.5 + 9.0, this.bw * 0.56, 1.2, 0.6, [
            GradientStop(0.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
            GradientStop(0.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(130.0 * a))),
            GradientStop(1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
        ]);
        this.fillRoundGradHStops(renderer, cx - this.bw * 0.28, centerY + bandH * 0.5 - 10.2, this.bw * 0.56, 1.2, 0.6, [
            GradientStop(0.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
            GradientStop(0.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(130.0 * a))),
            GradientStop(1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
        ]);
        this.glowCircle(renderer, cx, centerY, p ? 250.0 : 220.0, 255, 208, 128, clampA((50.0 + 34.0 * pulse) * a));
        let bt = this.lblBurst;
        if (bt != null) { bt.set("ECTO BURST"); }
        let fitB = bt != null ? this.fitScale(bt, this.bw - 260.0) : 1.0;
        let bTh = bt != null ? bt.th * fitB : 48.0;
        let sub = this.lblBurstSub;
        if (sub != null) { sub.set("THE SPIRITS SLOW"); }
        let sTh = sub != null ? sub.th : 24.0;
        let pillH = p ? 44.0 : 36.0;
        if (pillH < sTh + 12.0) { pillH = sTh + 12.0; }
        let pillW = Math.max(p ? 280.0 : 240.0, (sub != null ? sub.tw : 180.0) + 64.0);
        let totalH = bTh + (p ? 4.0 : 2.0) + pillH;
        let top = centerY - totalH * 0.5;
        let titleY = top;
        let pillX = cx - pillW * 0.5;
        let pillY = titleY + bTh + (p ? 4.0 : 2.0);
        if (bt != null) {
            this.drawLabel(renderer, bt, cx, titleY, Color.rgb(255, 228, 160), 1, a, pop * fitB, true);
            let dy = titleY + bTh * 0.5;
            let lx = cx - (bt.tw * 0.5 * pop * fitB + 30.0);
            let rx2 = cx + (bt.tw * 0.5 * pop * fitB + 30.0);
            this.drawDiamond(renderer, lx - 12.0, dy, 3.6, 3.6, Color.rgba(255, 222, 150, clampA(210.0 * a)));
            this.drawDiamond(renderer, rx2 + 12.0, dy, 3.6, 3.6, Color.rgba(255, 222, 150, clampA(210.0 * a)));
            this.drawLine(renderer, lx, dy, lx + 34.0, dy, 1.3, Color.rgba(255, 222, 150, clampA(150.0 * a)));
            this.drawLine(renderer, rx2, dy, rx2 + 34.0, dy, 1.3, Color.rgba(255, 222, 150, clampA(150.0 * a)));
        }
        this.fillRound(renderer, pillX, pillY + 2.2, pillW, pillH, 4.0, Color.rgba(0, 0, 0, clampA(52.0 * a)));
        this.fillRoundGradStops(renderer, pillX, pillY, pillW, pillH, 4.0, [
            GradientStop(0.0, Color.rgba(40, 29, 15, clampA(224.0 * a))),
            GradientStop(1.0, Color.rgba(15, 11, 7, clampA(230.0 * a))),
        ]);
        this.strokeRound(renderer, pillX + 0.6, pillY + 0.6, pillW - 1.2, pillH - 1.2, 4.0, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(164.0 * a)));
        if (sub != null) {
            this.drawFit(renderer, sub, cx, this.vCenterTop(sub, pillY + pillH * 0.5), Color.rgba(255, 242, 214, clampA(244.0 * a)), 1, a, pillW - 36.0, false);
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
        // Hairline step ticks (no pill/dot clutter); hidden on the welcome plate.
        if (step <= 0) { return; }
        let curStep = step > 3 ? 3 : step;
        let gap = 4.6;
        let px = x;
        for (let i = 0; i < 3; i++) {
            let cur = i + 1 == curStep;
            let wI = cur ? 18.0 : 9.0;
            if (cur) {
                this.fillRoundGradHStops(renderer, px, y - 1.5, wI, 3.0, 1.5, [
                    GradientStop(0.0, Color.rgba(206, 158, 84, 255)),
                    GradientStop(1.0, Color.rgba(255, 236, 190, 255)),
                ]);
            } else if (i + 1 < curStep) {
                this.fillRound(renderer, px, y - 1.2, wI, 2.4, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 148));
            } else {
                this.fillRound(renderer, px, y - 1.1, wI, 2.2, 1.1, Color.rgba(236, 222, 198, 44));
            }
            px += wI + gap;
        }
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

        // card slide offset
        let slide = (1.0 - ease) * (p ? 18.0 : (c ? 12.0 : 14.0));
        let ox = p ? 0.0 : (c ? 0.0 : -slide);
        let oy = p ? slide : (c ? slide : 0.0);
        let x = card.x + ox;
        let y = card.y + oy;
        let w = card.w;
        let h = card.h;
        let rad = p ? 12.0 : (c ? 10.0 : 10.0);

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
        // Smoky glass card: single old-gold hairline and a quiet top highlight.
        this.fillRound(renderer, x, y + 4.0, w, h, rad, Color.rgba(0, 0, 0, 70));
        this.fillRoundGradStops(renderer, x, y, w, h, rad, [
            GradientStop(0.0, Color.rgba(33, 27, 21, 244)),
            GradientStop(0.5, Color.rgba(19, 15, 12, 246)),
            GradientStop(1.0, Color.rgba(9, 8, 7, 248)),
        ]);
        this.fillRoundGradStops(renderer, x + 1.0, y + 1.0, w - 2.0, Math.min(h * 0.36, 72.0), Math.max(1.0, rad - 1.0), [
            GradientStop(0.0, Color.rgba(255, 232, 184, 20)),
            GradientStop(1.0, Color.rgba(255, 232, 184, 0)),
        ]);
        this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, rad, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(146.0 + 40.0 * ease)));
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
            this.drawTutLines(renderer, x + 40.0, y + 104.0, 35.0);
        } else if (c) {
            let tMaxW = this.tutBtnRect.x - 24.0 - (x + 168.0);
            this.drawFit(renderer, title, x + 168.0, y + 8.0, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, tMaxW, false);
            this.layoutTutLines(tut.body, this.tutBodyW);
            this.drawTutLines(renderer, x + 168.0, y + 40.0, 25.0);
        } else {
            let tMaxW = Math.min(w - 300.0, 460.0);
            this.drawFit(renderer, title, x + 34.0, y + 30.0, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, tMaxW, false);
            this.layoutTutLines(tut.body, this.tutBodyW);
            this.drawTutLines(renderer, x + 34.0, y + 72.0, 24.0);
        }

        // SKIP control: quiet tertiary link, hairline underline on hover (hit rect unchanged)
        let sk = this.tutSkipRect;
        let hovSkip = this.hoverFor(111, sk, true);
        let skx = sk.x + ox + shakeX;
        let sky = sk.y + oy - 1.0 * hovSkip;
        let skl = this.lblTutSkip;
        if (skl != null) { skl.set("SKIP"); }
        let scy = sky + sk.h * 0.5;
        let slFit = skl != null ? this.fitScale(skl, sk.w - 18.0) : 1.0;
        let sly = skl != null ? this.vCenterTop(skl, scy) : scy;
        this.drawFit(renderer, skl, skx + sk.w * 0.5, sly, Color.rgba(238, 226, 204, clampA(178.0 + 66.0 * hovSkip)), 1, 1.0, sk.w - 18.0, false);
        if (skl != null) {
            let uw = skl.tw * slFit;
            let ucx = skx + sk.w * 0.5;
            let uy = scy + skl.th * slFit * 0.28;
            this.drawLine(renderer, ucx - uw * 0.5, uy, ucx + uw * 0.5, uy, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(56.0 + 128.0 * hovSkip)));
        }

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
                hcR = 255; hcG = 124; hcB = 108;
                aHint = 1.0;
            } else if (goodHint) {
                hcR = C_GOLD_HI_R; hcG = C_GOLD_HI_G; hcB = C_GOLD_HI_B;
                aHint = 1.0;
            }
            let col = Color.rgb(hcR, hcG, hcB);
            // hint chip backdrop
            let ah = this.lblTutAction;
            if (ah != null) { ah.set(hintStr); }
            if (ah != null) {
                let chipH = p ? 50.0 : (c ? 38.0 : 40.0);
                let cxp = cxA;
                let cyp = cyA;
                let chipMaxW = br.w;
                if (c) {
                    // compact action row: full-width engraved hint bar below the copy
                    cxp = x + w * 0.5;
                    cyp = y + h - 8.0 - chipH * 0.5;
                    chipMaxW = w - 48.0;
                } else if (p) {
                    // portrait: hint plaque may use the full card width beneath the copy
                    cxp = x + w * 0.5;
                    cyp = this.tutBtnRect.cy() + oy;
                    chipMaxW = w - 80.0;
                } else {
                    // landscape: center in the freed column left of the button
                    let slotL = x + 34.0;
                    let slotR = this.tutBtnRect.x + ox - 20.0;
                    cxp = (slotL + slotR) * 0.5;
                    cyp = this.tutBtnRect.cy() + oy;
                    chipMaxW = slotR - slotL;
                }
                let ahMax = chipMaxW - 42.0;
                let aFit = this.fitScale(ah, ahMax);
                let chipW = ah.tw * aFit + 42.0;
                let chipX = cxp - chipW * 0.5;
                let chipY = cyp - chipH * 0.5;
                this.fillRound(renderer, chipX, chipY + 2.2, chipW, chipH, 4.0, Color.rgba(0, 0, 0, 56));
                this.fillRoundGradStops(renderer, chipX, chipY, chipW, chipH, 4.0, [
                    GradientStop(0.0, Color.rgba(27, 21, 16, 222)),
                    GradientStop(1.0, Color.rgba(11, 9, 7, 230)),
                ]);
                this.strokeRound(renderer, chipX + 0.6, chipY + 0.6, chipW - 1.2, chipH - 1.2, 4.0, 1.1, wrongHint ? Color.rgba(255, 110, 96, clampA(190.0 * hInt)) : Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(74.0 + 66.0 * pulse)));
                // pulsing diamond marker to the left of the label
                let dotX = chipX + 17.0;
                let dotY = chipY + chipH * 0.5;
                this.glowCircle(renderer, dotX, dotY, 10.0, hcR, hcG, hcB, clampA(54.0 * pulse));
                this.drawDiamond(renderer, dotX, dotY, 3.8, 3.8, col);
                this.drawLabel(renderer, ah, cxp + 6.0, cyp - ah.th * aFit * ah.vc, col, 1, aHint, aFit * (1.0 + 0.04 * (wrongHint || goodHint ? hInt : 0.0)), false);
            }
        }
        renderer.restore(); // shake
        renderer.restore(); // opacity
    }

    private actionHint(step: i32): string {
        if (step == 2) { return "MATCH 3 TO POP"; }
        return "AIM & TAP TO FIRE";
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

    // Luminous aim guide: gold-to-bone tapered dashes, launcher chevrons, ring reticle.
    private drawZumaAim(renderer: Renderer, time: f64, view: PlayView, sim: Sim): void {
        if (!view.aimOn || sim.state != STATE_PLAYING) { return; }
        let p = this.portrait;
        let c = this.compact;
        let sx = view.aimSX;
        let sy = view.aimSY;
        let r = p ? 19.0 : (c ? 15.5 : 16.5);
        let ex = view.aimEX;
        let ey = view.aimEY;
        // Keep the reticle fully on-screen (clamp along the aim ray) so it is never clipped.
        let mx = r + 14.0;
        let myTop = r + 14.0;
        let myBot = this.bh - this.safeBot - r - 10.0;
        if (ex < mx || ex > this.bw - mx || ey < myTop || ey > myBot) {
            let cdx = ex - sx;
            let cdy = ey - sy;
            let ct = 1.0;
            if (cdx > 0.0001) {
                let tt = (this.bw - mx - sx) / cdx;
                if (tt >= 0.0 && tt < ct) { ct = tt; }
            } else if (cdx < -0.0001) {
                let tt = (mx - sx) / cdx;
                if (tt >= 0.0 && tt < ct) { ct = tt; }
            }
            if (cdy > 0.0001) {
                let tt = (myBot - sy) / cdy;
                if (tt >= 0.0 && tt < ct) { ct = tt; }
            } else if (cdy < -0.0001) {
                let tt = (myTop - sy) / cdy;
                if (tt >= 0.0 && tt < ct) { ct = tt; }
            }
            if (ct < 0.0) { ct = 0.0; }
            ex = clampD(sx + cdx * ct, mx, this.bw - mx);
            ey = clampD(sy + cdy * ct, myTop, myBot);
        }
        let dx = ex - sx;
        let dy = ey - sy;
        let len = Math.sqrt(dx * dx + dy * dy);
        let pulse = 0.5 + 0.5 * Math.sin(time * 3.8);
        let shimmer = 0.88 + 0.12 * Math.sin(time * 3.2);
        if (len > 14.0) {
            let ux = dx / len;
            let uy = dy / len;
            let px = -uy;
            let py = ux;
            // Emerge just past the 3D held orb so the guide never paints over it.
            let s0 = Math.min(36.0, len * 0.42);
            let s1 = Math.max(s0 + 1.0, len - r * 0.8);
            let x0 = sx + ux * s0;
            let y0 = sy + uy * s0;
            let x1 = sx + ux * s1;
            let y1 = sy + uy * s1;
            // Dark contrast underlay + warm luminous bed so the guide reads on any scene.
            this.drawLine(renderer, x0, y0, x1, y1, 13.0, Color.rgba(255, 214, 146, clampA(22.0 * shimmer)));
            this.drawLine(renderer, x0, y0, x1, y1, 6.6, Color.rgba(8, 6, 5, 96));
            this.drawLine(renderer, x0, y0, x1, y1, 3.6, Color.rgba(255, 226, 166, clampA(66.0 * shimmer)));
            // Tapered dashes, burnished gold near launcher fading to ivory bone.
            let count = <i32>clampD(len / 40.0, 4.0, 24.0);
            let seg = 1.0 / <f64>count;
            for (let i = 0; i < count; i++) {
                let t0 = <f64>i * seg + seg * 0.10;
                let t1 = t0 + seg * 0.58;
                if (t1 > 1.0) { t1 = 1.0; }
                let tM = (t0 + t1) * 0.5;
                let ax = x0 + (x1 - x0) * t0;
                let ay = y0 + (y1 - y0) * t0;
                let bx = x0 + (x1 - x0) * t1;
                let by = y0 + (y1 - y0) * t1;
                let rC = <i32>(255.0 - 8.0 * tM);
                let gC = <i32>(228.0 + 14.0 * tM);
                let bC = <i32>(170.0 + 46.0 * tM);
                let aC = clampA((248.0 - 108.0 * tM) * shimmer);
                let th = 4.4 - 2.4 * tM;
                this.drawLine(renderer, ax, ay, bx, by, th + 2.4, Color.rgba(8, 6, 5, clampA(88.0 - 44.0 * tM)));
                this.drawLine(renderer, ax, ay, bx, by, th, Color.rgba(rC, gC, bC, aC));
            }
            // Traveling ember bead along the guide.
            let bp = time * 0.62;
            let bu = bp - Math.floor(bp);
            let bx2 = x0 + (x1 - x0) * bu;
            let by2 = y0 + (y1 - y0) * bu;
            this.glowCircle(renderer, bx2, by2, 15.0, 255, 232, 180, clampA(104.0 + 20.0 * pulse));
            this.drawDiamond(renderer, bx2, by2, 3.4, 3.4, Color.rgba(255, 248, 226, 236));
            // Small directional chevrons just past the launcher.
            let cLen = Math.min(15.0, len * 0.18);
            let cHalf = cLen * 0.60;
            let cPos = s0 + Math.min(8.0, len * 0.06);
            for (let k = 0; k < 2; k++) {
                let cp = cPos + <f64>k * 15.0;
                if (cp + cLen < len - r * 0.5) {
                    let tx = sx + ux * cp;
                    let ty = sy + uy * cp;
                    let wx = tx - ux * cLen;
                    let wy = ty - uy * cLen;
                    let aCh = clampA((246.0 - 76.0 * <f64>k) * (0.84 + 0.16 * pulse));
                    this.drawLine(renderer, wx + px * cHalf, wy + py * cHalf, tx, ty, 5.2, Color.rgba(8, 6, 5, 104));
                    this.drawLine(renderer, wx - px * cHalf, wy - py * cHalf, tx, ty, 5.2, Color.rgba(8, 5, 4, 104));
                    this.drawLine(renderer, wx + px * cHalf, wy + py * cHalf, tx, ty, 2.8, Color.rgba(255, 236, 186, aCh));
                    this.drawLine(renderer, wx - px * cHalf, wy - py * cHalf, tx, ty, 2.8, Color.rgba(255, 236, 186, aCh));
                }
            }
            // Soft warmth at the launcher mouth.
            this.glowCircle(renderer, sx + ux * 22.0, sy + uy * 22.0, 46.0, 255, 224, 166, clampA(36.0 + 16.0 * pulse));
        }
        // Crisp reticle at the aim endpoint (neutral gold/ivory, small enough to read the chain).
        this.glowCircle(renderer, ex, ey, r * 3.0, 255, 214, 146, clampA(42.0 + 30.0 * pulse));
        this.strokeCircle(renderer, ex, ey, r + 1.6, 5.2, Color.rgba(6, 5, 4, 168));
        this.strokeCircle(renderer, ex, ey, r + 6.4 + 2.0 * pulse, 1.3, Color.rgba(255, 222, 154, clampA(92.0 + 76.0 * pulse)));
        this.strokeCircle(renderer, ex, ey, r, 2.6, Color.rgba(255, 224, 158, clampA(232.0 + 20.0 * pulse)));
        this.strokeCircle(renderer, ex, ey, r - 3.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 118));
        for (let i = 0; i < 4; i++) {
            let a = <f64>i * 1.5707963;
            let ca = Math.cos(a);
            let sa = Math.sin(a);
            this.drawLine(renderer, ex + ca * (r + 3.4), ey + sa * (r + 3.4), ex + ca * (r + 9.6), ey + sa * (r + 9.6), 4.4, Color.rgba(6, 5, 4, 140));
            this.drawLine(renderer, ex + ca * (r + 3.4), ey + sa * (r + 3.4), ex + ca * (r + 9.6), ey + sa * (r + 9.6), 2.3, Color.rgba(255, 230, 176, clampA(214.0 + 32.0 * pulse)));
        }
        this.fillCircle(renderer, ex, ey, 6.0, Color.rgba(6, 5, 4, 176));
        this.fillCircle(renderer, ex, ey, 3.6, Color.rgba(255, 248, 228, 250));
        this.glowCircle(renderer, ex, ey, 14.0, 255, 232, 184, clampA(100.0 + 40.0 * pulse));
    }

    // Glass orb preview in the shared 5-hue spirit palette (amber/teal/violet/crimson/bone).
    private drawHueOrb(renderer: Renderer, cx: f64, cy: f64, r: f64, hue: i32, time: f64): void {
        let h = hue;
        if (h < 0) { h = 0; }
        if (h > 4) { h = 4; }
        let cr = HUE_R[h];
        let cg = HUE_G[h];
        let cb = HUE_B[h];
        let sh = clampD(r * 0.42, 8.0, 16.0);
        this.fillEllipse(renderer, cx, cy + r * 0.92, r * 0.94, sh * 0.42, Color.rgba(4, 3, 3, 138));
        this.glowCircle(renderer, cx, cy, r * 2.05, cr, cg, cb, 80);
        let br = r + 2.6;
        this.fillCircle(renderer, cx, cy + 1.0, br + 1.4, Color.rgba(20, 13, 8, 210));
        this.strokeCircle(renderer, cx, cy, br, 2.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 214));
        this.strokeCircle(renderer, cx, cy, br - 1.6, 1.0, Color.rgba(255, 244, 214, 88));
        // Dark glass well + deep hue body + luminous core.
        this.fillCircle(renderer, cx, cy, r, Color.rgba(mix(cr, 12, 0.58), mix(cg, 8, 0.58), mix(cb, 6, 0.58), 252));
        this.fillCircle(renderer, cx, cy + r * 0.04, r * 0.86, Color.rgba(mix(cr, 16, 0.28), mix(cg, 10, 0.28), mix(cb, 8, 0.28), 250));
        this.glowCircle(renderer, cx, cy - r * 0.06, r * 0.84, cr, cg, cb, 184);
        this.fillCircle(renderer, cx, cy, r * 0.68, Color.rgba(mix(cr, 255, 0.16), mix(cg, 255, 0.16), mix(cb, 255, 0.16), 246));
        this.fillCircle(renderer, cx - r * 0.05, cy - r * 0.10, r * 0.36, Color.rgba(mix(cr, 255, 0.52), mix(cg, 255, 0.52), mix(cb, 255, 0.52), 248));
        // Glass dome specular + lower rim arc + breathing glint.
        this.fillEllipse(renderer, cx - r * 0.30, cy - r * 0.42, r * 0.28, r * 0.15, Color.rgba(255, 250, 236, 164));
        this.drawArc(renderer, cx, cy, r * 0.82, 1.7, Color.rgba(255, 238, 204, 110), 0.55, 2.55, 12);
        this.strokeCircle(renderer, cx, cy, r - 0.8, 1.0, Color.rgba(255, 246, 230, 58));
        let pu = 0.5 + 0.5 * Math.sin(time * 3.4 + <f64>h * 1.3);
        this.glowCircle(renderer, cx - r * 0.30, cy - r * 0.40, r * 0.42, 255, 244, 214, clampA(36.0 + 26.0 * pu));
    }

    // Bottom-right Zuma control dock: next-orb preview + SWAP button (desktop/touch).
    private drawZumaControls(renderer: Renderer, sim: Sim, time: f64, view: PlayView): void {
        let p = this.portrait;
        let c = this.compact;
        let tut = view.tut;
        let cardShown = tut.on && (tut.step == 0 || tut.step == 3);
        if (cardShown) {
            this.swapRect.set(-10000.0, -10000.0, 0.0, 0.0);
            return;
        }
        let gw = p ? 318.0 : (c ? 276.0 : 324.0);
        let gh = p ? 88.0 : (c ? 68.0 : 82.0);
        let gx = this.bw - this.pad - gw;
        let gy = this.bh - this.safeBot - 14.0 - gh;
        // Interactive tutorial steps keep the dock visible, lifted clear of the tutorial card.
        if (tut.on && !cardShown) {
            let tc = this.tutCard;
            if (gx < tc.x + tc.w + 10.0 && gx + gw > tc.x - 10.0 && gy < tc.y + tc.h + 10.0 && gy + gh > tc.y - 10.0) {
                gy = tc.y - 20.0 - gh;
            }
        }
        // Lift clear of the start banner's title lockup (portrait/narrow stages).
        if (!tut.on && view.startBanner > 0.0) {
            let bandH = p ? 200.0 : 174.0;
            let centerY = p ? this.bh - 128.0 : this.bh - 98.0;
            let bandTop = centerY - bandH * 0.5;
            let bandBot = centerY + bandH * 0.5;
            let halfW = 0.0;
            let st = this.lblStartTitle;
            if (st != null) {
                let fitS = this.fitScale(st, this.bw - (p ? 120.0 : 200.0));
                halfW = st.tw * fitS * 0.5;
            }
            if (halfW < 120.0) { halfW = 120.0; }
            halfW += 36.0;
            let bx0 = this.bw * 0.5 - halfW;
            let bx1 = this.bw * 0.5 + halfW;
            if (gx < bx1 && gx + gw > bx0 && gy < bandBot && gy + gh > bandTop) {
                gy = bandTop - 12.0 - gh;
            }
        }
        if (gx < 8.0) { gx = 8.0; }
        if (gy < 8.0) { gy = 8.0; }

        // Smoked-glass capsule seat
        let rad = p ? 20.0 : (c ? 14.0 : 16.0);
        this.fillRound(renderer, gx, gy + 4.0, gw, gh, rad, Color.rgba(0, 0, 0, 74));
        this.fillRoundGradStops(renderer, gx, gy, gw, gh, rad, [
            GradientStop(0.0, Color.rgba(33, 27, 21, 236)),
            GradientStop(0.55, Color.rgba(18, 14, 11, 242)),
            GradientStop(1.0, Color.rgba(9, 8, 7, 246)),
        ]);
        let shH = Math.min(gh * 0.42, 34.0);
        this.fillRoundGradStops(renderer, gx + 1.0, gy + 1.0, gw - 2.0, shH, Math.max(1.0, rad - 1.0), [
            GradientStop(0.0, Color.rgba(255, 232, 184, 18)),
            GradientStop(1.0, Color.rgba(255, 232, 184, 0)),
        ]);
        this.strokeRound(renderer, gx + 0.6, gy + 0.6, gw - 1.2, gh - 1.2, rad, 1.15, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 148));

        // Next-orb preview
        let leftW = p ? 106.0 : (c ? 88.0 : 106.0);
        let splitX = gx + leftW;
        let orbR = p ? 21.0 : (c ? 16.0 : 20.0);
        let orbCX = gx + leftW * 0.5;
        let capLbl = this.lblNextCap;
        let labY = gy + (p ? 8.0 : (c ? 5.0 : 7.0));
        let orbCY = gy + gh - (p ? 9.0 : (c ? 6.0 : 8.0)) - orbR;
        if (sim.nextHue != this.zumaNextSeen) {
            this.zumaNextSeen = sim.nextHue;
            this.zumaNextT = time;
        }
        let popT = clampD((time - this.zumaNextT) / 0.22, 0.0, 1.0);
        let pop = 1.0 + 0.10 * (1.0 - popT) * (1.0 - popT);
        this.drawHueOrb(renderer, orbCX, orbCY, orbR * pop, sim.nextHue, time);
        if (capLbl != null) {
            capLbl.set("NEXT");
            this.drawFit(renderer, capLbl, orbCX, labY, Color.rgba(236, 208, 152, 220), 1, 1.0, leftW - 24.0, true);
        }
        // Hairline divider with a tiny diamond
        this.drawLine(renderer, splitX, gy + gh * 0.24, splitX, gy + gh * 0.76, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 74));
        this.drawDiamond(renderer, splitX, gy + gh * 0.5, 3.0, 3.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 132));

        // SWAP plaque
        let swMargin = p ? 13.0 : (c ? 10.0 : 12.0);
        let swX = splitX + (p ? 14.0 : (c ? 12.0 : 14.0));
        let swY = gy + swMargin;
        let swW = gx + gw - swMargin - swX;
        let swH = gh - swMargin * 2.0;
        this.tmpRect.set(swX, swY, swW, swH);
        this.swapRect.set(swX, swY, swW, swH);
        let against = this.lblSwap;
        if (against != null) { against.set("SWAP"); }
        let hovSw = this.hoverFor(121, this.tmpRect);
        this.drawButton(renderer, this.tmpRect, against, true, time, true, false, hovSw, -1);
        // Keyboard hint keycap "S" on landscape / compact keyboards
        if (!p) {
            let ks = c ? 20.0 : 22.0;
            let kx = swX + swW - ks - (c ? 7.0 : 10.0);
            let ky = swY + (swH - ks) * 0.5 - 1.8 * hovSw;
            this.fillRound(renderer, kx, ky, ks, ks, ks * 0.24, Color.rgba(34, 23, 11, 34));
            this.strokeRound(renderer, kx + 0.5, ky + 0.5, ks - 1.0, ks - 1.0, ks * 0.24, 1.0, Color.rgba(92, 62, 28, 142));
            let keyS = this.lblKeyS;
            if (keyS != null) {
                keyS.set("S");
                this.drawLabel(renderer, keyS, kx + ks * 0.5, this.vCenterTop(keyS, ky + ks * 0.5), Color.rgba(54, 38, 21, 224), 1, 1.0, 1.0, false);
            }
        }

        // Quiet start-of-run control hint (bottom-left, clear of the dock and banner lockup)
        if (!tut.on && view.startBanner > 0.0) {
            let ha = 1.0;
            if (view.startBanner > 0.9) { ha = (1.1 - view.startBanner) / 0.2; }
            if (view.startBanner < 0.4) { ha = view.startBanner / 0.4; }
            ha = clampD(ha, 0.0, 1.0);
            let ah = this.lblAimHint;
            if (ah != null && ha > 0.004) {
                ah.set("AIM · TAP TO FIRE");
                let hx = this.pad;
                let hy = this.vCenterTop(ah, gy + gh * 0.5);
                let hMax = gx - hx - 24.0;
                if (hMax > 80.0) {
                    this.drawFit(renderer, ah, hx, hy, Color.rgba(244, 236, 220, clampA(172.0 * ha)), 0, 1.0, hMax, true);
                }
            }
        }
    }

    // New v2 play draw.
    drawPlay(renderer: Renderer, sim: Sim, time: f64, view: PlayView): void {
        this.beginFrame(time);
        this.lastRoot = 3;
        let p = this.portrait;
        let c = this.compact;
        let cx = this.bw * 0.5;

        this.drawZumaAim(renderer, time, view, sim);
        this.drawTopHud(renderer, sim, time, view);
        if (!view.tut.on) {
            this.drawStartBanner(renderer, sim, time, view.startBanner, view);
        }
        this.drawZumaControls(renderer, sim, time, view);
        this.drawTutorial(renderer, time, view, sim);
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
        let lift = 1.6 * hov;
        let x = rect.x;
        let y = rect.y - lift;
        let w = rect.w;
        let h = rect.h;
        let r = clampD(h * 0.085, 3.0, 6.0);
        let cx = x + w * 0.5;
        let cy = y + h * 0.5;
        let maxW = this.buttonMaxW(w, h);
        this.fillRound(renderer, x, y + 3.0, w, h, r, Color.rgba(0, 0, 0, 52));
        this.fillRoundGradStops(renderer, x, y, w, h, r, [
            GradientStop(0.0, Color.rgba(31, 25, 19, 236)),
            GradientStop(1.0, Color.rgba(13, 10, 8, 242)),
        ]);
        if (hov > 0.01) {
            this.fillRound(renderer, x + 1.0, y + 1.0, w - 2.0, h - 2.0, Math.max(1.0, r - 1.0), Color.rgba(240, 204, 142, clampA(16.0 * hov)));
        }
        let sh2 = h * 0.40;
        this.fillRoundGradStops(renderer, x + 1.0, y + 1.0, w - 2.0, sh2, Math.max(1.0, r - 1.0), [
            GradientStop(0.0, Color.rgba(255, 236, 198, clampA(13.0 + 9.0 * hov))),
            GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
        ]);
        this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r, 1.15, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(92.0 + 96.0 * hov)));

        let ml = this.lblMenu;
        if (ml == null) { return; }
        ml.set(labelText);
        let mainCol = hov > 0.05 ? Color.rgb(255, 242, 220) : (done ? Color.rgba(247, 236, 216, 240) : Color.rgb(242, 232, 214));
        let sl = this.lblMenuSub;
        if (sl == null || subText == "") {
            this.drawFit(renderer, ml, cx, this.vCenterTop(ml, cy), mainCol, 1, 1.0, maxW, false);
            return;
        }
        let fitM = this.fitScale(ml, maxW);
        let mTh = ml.th * fitM;
        let subStr = "PLAY TODAY";
        if (done) {
            subStr = streak > 1 ? "DONE · STREAK " + streak.toString() : "DONE TODAY";
        }
        sl.set(subStr);
        let subMaxW = maxW - (done ? 17.0 : 0.0);
        let fitS = this.fitScale(sl, subMaxW);
        let sTh = sl.th * fitS;
        let gap = 1.0;
        let totalH = mTh + gap + sTh;
        let top = cy - totalH * 0.5;
        this.drawFit(renderer, ml, cx, top, mainCol, 1, 1.0, maxW, false);
        let subCol = done ? Color.rgba(232, 206, 156, 232) : Color.rgba(222, 192, 140, 200);
        let subW = sl.tw * fitS + (done ? 17.0 : 0.0);
        let sx = cx - subW * 0.5;
        if (done) {
            this.drawCheck(renderer, sx + 5.4, top + mTh + gap + sTh * 0.5, 4.6, Color.rgba(232, 206, 156, 232));
            sx += 17.0;
        }
        this.drawFit(renderer, sl, sx, top + mTh + gap, subCol, 0, 1.0, subMaxW, false);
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
        let r = 4.0;
        this.fillRound(renderer, x, y + 2.5, w, h, r, Color.rgba(0, 0, 0, 48));
        this.fillRoundGradStops(renderer, x, y, w, h, r, [
            GradientStop(0.0, Color.rgba(28, 22, 17, 214)),
            GradientStop(1.0, Color.rgba(11, 9, 8, 224)),
        ]);
        this.fillRoundGradStops(renderer, x + 1.0, y + 1.0, w - 2.0, h * 0.42, 3.0, [
            GradientStop(0.0, Color.rgba(255, 238, 204, 14)),
            GradientStop(1.0, Color.rgba(255, 238, 204, 0)),
        ]);
        this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r, 1.05, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, done ? 124 : 94));
        let cy = y + h * 0.5;
        let dotP = 0.5 + 0.5 * Math.sin(time * 2.1);
        let markW = 15.0;
        let gap = h * 0.20;
        let fit = this.fitScale(chip, w - h * 0.9 - markW - gap);
        let textW = chip.tw * fit;
        let contentW = markW + gap + textW;
        let startX = x + (w - contentW) * 0.5;
        if (done) {
            this.glowCircle(renderer, startX + 5.0, cy, h * 0.44, 232, 200, 144, clampA(22.0 + 10.0 * dotP));
            this.drawCheck(renderer, startX + 5.0, cy, 5.0, Color.rgba(232, 206, 156, 240));
        } else {
            this.glowCircle(renderer, startX + 5.0, cy, 9.0 + 2.0 * dotP, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(70.0 + 44.0 * dotP));
            this.drawDiamond(renderer, startX + 5.0, cy, 3.8, 3.8, Color.rgba(255, 222, 156, 235));
        }
        this.drawFit(renderer, chip, startX + markW + gap, this.vCenterTop(chip, cy), done ? Color.rgb(236, 222, 196) : Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, w - h * 0.9 - markW - gap, false);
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
            this.drawGlassPanel(renderer, dock.x, dock.y, dock.w, dock.h, 12.0, time, C_GOLD_R, C_GOLD_G, C_GOLD_B, 22, 12.0);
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
            this.drawGlassPanel(renderer, dock.x, dock.y, dock.w, dock.h, 14.0, time, C_GOLD_R, C_GOLD_G, C_GOLD_B, 22, 12.0);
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
            wmY = 46.0;
            wmMax = Math.min(this.bw - this.pad * 2.0 - 80.0, 820.0);
        }
        let wmSc = wm != null ? this.fitScale(wm, wmMax) : 1.0;
        let wmH = wm != null ? wm.th * wmSc : 60.0;
        if (wm != null) {
            let wl = c ? 180.0 : (p ? 230.0 : 300.0);
            this.glowCircle(renderer, lcx, wmY + wmH * 0.5, wl, 255, 214, 150, 22);
            this.drawFit(renderer, wm, lcx, wmY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, wmMax, true);
            let halfW = wm.tw * wmSc * 0.5;
            if (!c) {
                let midY = wmY + wmH * 0.5;
                let reach = p ? 64.0 : 180.0;
                let gapW = p ? 28.0 : 44.0;
                if (lcx - halfW - gapW - reach > this.pad + 8.0) {
                    let lx0 = lcx - halfW - gapW;
                    let lx1 = lx0 - reach;
                    this.drawLine(renderer, lx1, midY, lx0, midY, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 108));
                    this.drawDiamond(renderer, lx0 - 7.0, midY, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 152));
                    let rx0 = lcx + halfW + gapW;
                    let rx1 = rx0 + reach;
                    this.drawLine(renderer, rx0, midY, rx1, midY, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 108));
                    this.drawDiamond(renderer, rx0 + 7.0, midY, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 152));
                }
            }
        }
        let sub = this.lblSubtitle;
        if (sub != null) { sub.set("A Haunted Flow of Spirits"); }
        let subY = wmY + wmH + (p ? 0.0 : (c ? -1.0 : -10.0));
        let subMax = p ? this.bw - this.pad * 2.0 - 40.0 : (c ? dock.w - 80.0 : 720.0);
        this.drawFit(renderer, sub, lcx, subY, Color.rgb(246, 218, 164), 1, 1.0, subMax, true);
        let subH = sub != null ? sub.th * this.fitScale(sub, subMax) : 20.0;
        let ry = subY + subH + (p ? 6.0 : (c ? 3.0 : 0.0));
        let rHalf = c ? Math.min(170.0, dock.w * 0.30) : (p ? 128.0 : 176.0);
        let breath = <i32>(140.0 + 34.0 * (0.5 + 0.5 * Math.sin(time * 1.6)));
        this.drawOrnamentRule(renderer, lcx, ry, rHalf, breath, 1.2, c ? 3.6 : 3.2);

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

        // Sound chip (top-right): matching engraved glass plate, minimal line speaker.
        let mr = this.muteRect;
        let hovM = this.hoverFor(6, mr);
        let mw = mr.w;
        let mh = mr.h;
        let mx = mr.x;
        let my = mr.y - 1.0 * hovM;
        let mrR = 4.0;
        this.fillRound(renderer, mx, my + 2.5, mw, mh, mrR, Color.rgba(0, 0, 0, 48));
        this.fillRoundGradStops(renderer, mx, my, mw, mh, mrR, [
            GradientStop(0.0, Color.rgba(28, 22, 17, 214)),
            GradientStop(1.0, Color.rgba(11, 9, 8, 224)),
        ]);
        if (hovM > 0.01) {
            this.fillRound(renderer, mx + 1.0, my + 1.0, mw - 2.0, mh - 2.0, 3.0, Color.rgba(240, 204, 142, clampA(12.0 * hovM)));
        }
        this.fillRoundGradStops(renderer, mx + 1.0, my + 1.0, mw - 2.0, mh * 0.42, 3.0, [
            GradientStop(0.0, Color.rgba(255, 238, 204, 14)),
            GradientStop(1.0, Color.rgba(255, 238, 204, 0)),
        ]);
        this.strokeRound(renderer, mx + 0.6, my + 0.6, mw - 1.2, mh - 1.2, mrR, 1.05, muted ? Color.rgba(200, 186, 160, clampA(62.0 + 44.0 * hovM)) : Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(100.0 + 84.0 * hovM)));
        let m = this.lblMute;
        if (m != null) {
            m.set(muted ? "SOUND OFF" : "SOUND ON");
            let cyM = my + mh * 0.5;
            let isz = clampD(mh * 0.42, 12.0, 20.0);
            let gapM = clampD(mh * 0.20, 7.0, 11.0);
            let fitM = this.fitScale(m, mw - mh * 0.8 - isz * 1.55 - gapM);
            let contentW = isz * 1.55 + gapM + m.tw * fitM;
            let startX = mx + (mw - contentW) * 0.5;
            let icol = muted ? Color.rgba(206, 192, 168, 160) : (hovM > 0.05 ? Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B) : Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.drawSpeaker(renderer, startX + isz * 0.72, cyM, isz, icol, muted, 1.55);
            this.drawFit(renderer, m, startX + isz * 1.55 + gapM, this.vCenterTop(m, cyM), muted ? Color.rgba(220, 208, 190, 170) : Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, mw - mh * 0.8 - isz * 1.55 - gapM, false);
        }

        // Hint: compact only, kept well above the bottom watermark / safe area.
        // Desktop and portrait rely on the tagline + mode labels so nothing
        // sits in the bottom bar zone.
        if (c) {
            let hint = this.lblHint;
            if (hint != null) {
                hint.set("Aim and fire into the chain. Match three to release them.");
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
        if (ttl != null) { ttl.set("Chapters"); }
        let ty = this.topPad;
        let ttlMax = p ? Math.min(this.bw - 2.0 * (this.pad + this.backRect.w + 18.0), 560.0) : (c ? 560.0 : 620.0);
        let ttlSc = ttl != null ? this.fitScale(ttl, ttlMax) : 1.0;
        let ttlH = ttl != null ? ttl.th * ttlSc : 48.0;
        this.glowCircle(renderer, cx, ty + ttlH * 0.5, p ? 250.0 : 280.0, 255, 214, 150, 24);
        this.drawFit(renderer, ttl, cx, ty, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, ttlMax);
        let ruleY = ty + ttlH + (p ? 8.0 : (c ? 6.0 : 8.0));
        this.drawOrnamentRule(renderer, cx, ruleY, p ? 130.0 : (c ? 160.0 : 140.0), 168, 1.3, 3.2);
        let sub = this.lblScreenSub;
        if (sub != null) { sub.set("Twelve rooms · Three hundred séances"); }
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
            let rad = clampD((w < h ? w : h) * 0.05, 8.0, 12.0);
            let pd = clampD((w < h ? w : h) * 0.06, 10.0, 18.0);
            let tR = CHAP_TOP_R[ch]; let tG = CHAP_TOP_G[ch]; let tB = CHAP_TOP_B[ch];
            let bR = CHAP_BOT_R[ch]; let bG = CHAP_BOT_G[ch]; let bB = CHAP_BOT_B[ch];
            if (unlocked) {
                let topC = Color.rgba(this.mix(32, tR, 0.18), this.mix(25, tG, 0.14), this.mix(19, tB, 0.10), 238);
                let botC = Color.rgba(this.mix(17, bR, 0.26), this.mix(13, bG, 0.20), this.mix(10, bB, 0.18), 242);
                this.fillRound(renderer, x, y + 4.0, w, h, rad, Color.rgba(0, 0, 0, 64));
                this.fillRoundGradStops(renderer, x, y, w, h, rad, [
                    GradientStop(0.0, topC),
                    GradientStop(0.55, Color.rgba(this.mix(22, tR, 0.08), this.mix(17, tG, 0.06), this.mix(13, tB, 0.05), 240)),
                    GradientStop(1.0, botC),
                ]);
                if (hov > 0.01) {
                    this.fillRound(renderer, x + 1.0, y + 1.0, w - 2.0, h - 2.0, Math.max(1.0, rad - 1.0), Color.rgba(240, 204, 142, clampA(12.0 * hov)));
                }
                this.fillRoundGradStops(renderer, x + 1.0, y + 1.0, w - 2.0, h * 0.36, Math.max(1.0, rad - 1.0), [
                    GradientStop(0.0, Color.rgba(255, 238, 206, clampA(16.0 + 8.0 * hov))),
                    GradientStop(1.0, Color.rgba(255, 238, 206, 0)),
                ]);
                this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, rad, current ? 1.9 : 1.15, current ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 236) : Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(88.0 + 80.0 * hov)));
                if (current) {
                    this.drawCornerMarks(renderer, x, y, w, h, p ? 10.0 : 12.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 150), 8.0);
                }
            } else {
                this.fillRound(renderer, x, y, w, h, rad, Color.rgba(13, 11, 9, 186));
                this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, rad, 1.05, Color.rgba(190, 176, 154, 44));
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
                this.drawFit(renderer, tagL, x + pd, tagY, unlocked ? Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B) : Color.rgba(206, 194, 174, 140), 0, 1.0, w - pd * 2.0 - starReserve, false);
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
                this.fillCircle(renderer, mcx, mcy, rM, Color.rgba(15, 11, 8, 222));
                this.strokeCircle(renderer, mcx, mcy, rM, current ? 1.6 : 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, current ? 214 : 152));
            } else {
                this.fillCircle(renderer, mcx, mcy, rM, Color.rgba(12, 10, 8, 176));
                this.strokeCircle(renderer, mcx, mcy, rM, 1.0, Color.rgba(190, 176, 154, 54));
            }
            if (numL != null) {
                numL.set(romanNum(ch + 1));
                let fitN = this.fitScale(numL, rM * 1.45);
                this.drawLabel(renderer, numL, mcx, this.vCenterTop(numL, mcy), unlocked ? (current ? Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B) : Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B)) : Color.rgba(208, 194, 170, 158), 1, 1.0, fitN, false);
            }

            // chapter name (wrapped up to 2 lines, centered, Cormorant title case)
            let barH = clampD(h * 0.032, 6.0, 8.0);
            let barY = y + h - pd * 0.80 - barH - 8.0;
            let hintB = 0.0;
            if (!unlocked && hintL != null) {
                let ls = p ? 22.0 : (c ? 20.0 : 16.0);
                hintB = hintL.th * 1.0 + 10.0;
            }
            if (nameL != null) {
                let nTh = this.textH(nameL);
                let nLH = nTh * 1.06;
                let nm = CHAPTER_NAMES[ch];
                let lines = this.wrapInto(nameL, nm, w - pd * 2.0, 2, this.wrapA);
                let blockH = <f64>lines * nLH;
                let regionTop = mcy + rM + clampD(h * 0.035, 6.0, 10.0);
                let regionBot = unlocked ? (barY - 8.0) : (y + h - pd * 0.80 - hintB);
                let ny = regionTop + (regionBot - regionTop - blockH) * 0.5;
                if (ny < regionTop) { ny = regionTop; }
                let nameCol = unlocked ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgba(224, 212, 194, 158);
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
                let ht = ch > 0 ? (shortTag ? ("FINISH " + romanNum(ch)) : ("FINISH CHAPTER " + romanNum(ch))) : "LOCKED";
                hintL.set(ht);
                let ls = p ? 22.0 : (c ? 20.0 : 16.0);
                let maxHW = w - pd * 2.0 - ls * 1.1 - 8.0;
                let fitH = this.fitScale(hintL, maxHW);
                let totalW = ls * 1.1 + 8.0 + hintL.tw * fitH;
                let sx0 = x + w * 0.5 - totalW * 0.5;
                let hy = y + h - pd * 0.80 - hintL.th * fitH;
                this.drawLock(renderer, sx0 + ls * 0.55, hy + hintL.th * fitH * 0.5, ls * 0.98, Color.rgba(200, 186, 164, 132));
                this.drawLabel(renderer, hintL, sx0 + ls * 1.1 + 8.0, hy, Color.rgba(212, 198, 174, 178), 0, 1.0, fitH, false);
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
        let cname = CHAPTER_NAMES[ch];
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
            let titleY = this.topPad + 70.0;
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
                let chipCy = ruleY + 12.0 + 21.0;
                this.drawStarChip(renderer, cx, chipCy, sSum, 75, time);
                let rng = this.lblHeaderSmall;
                if (rng != null) {
                    rng.set(rangeTxt);
                    this.drawFit(renderer, rng, cx, chipCy + 21.0 + 8.0, Color.rgba(214, 200, 176, 168), 1, 1.0, bigMax, false);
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
                let chipCy = ruleY + 8.0 + 23.0;
                this.drawStarChip(renderer, cx, chipCy, sSum, 75, time);
                let rng = this.lblHeaderSmall;
                if (rng != null) {
                    rng.set(rangeTxt);
                    this.drawFit(renderer, rng, this.bw - this.pad, 84.0, Color.rgba(214, 200, 176, 172), 2, 1.0, 300.0, false);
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
            let titleY = 34.0;
            let hd = this.lblHeader;
            let hdMax = this.bw - 2.0 * (this.pad + this.backRect.w + 40.0);
            if (hd != null) {
                hd.set(cname);
                let hsc = this.fitScale(hd, hdMax);
                let hh = hd.th * hsc;
                this.drawFit(renderer, hd, cx, titleY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, hdMax);
                let ruleY = titleY + hh + 8.0;
                this.drawOrnamentRule(renderer, cx, ruleY, 140.0, 156, 1.2, 3.0);
                let chipCy = ruleY + 10.0 + 18.0;
                this.drawStarChip(renderer, cx, chipCy, sSum, 75, time);
                let rng = this.lblHeaderSmall;
                if (rng != null) {
                    rng.set(rangeTxt);
                    this.drawFit(renderer, rng, cx, chipCy + 18.0 + 7.0, Color.rgba(214, 200, 176, 168), 1, 1.0, hdMax, false);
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
            let rad = clampD(cell * 0.11, 5.0, 10.0);
            if (unlocked) {
                if (current) {
                    let pl = 0.5 + 0.5 * Math.sin(time * 3.2 + <f64>i * 0.22);
                    this.glowCircle(renderer, x + cell * 0.5, y + cell * 0.5, cell * 0.78, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(30.0 + 34.0 * pl));
                }
                this.fillRound(renderer, x, y + cell * 0.03, cell, cell, rad, Color.rgba(0, 0, 0, 62));
                let topR = this.mix(34, tR, 0.10);
                let topG = this.mix(27, tG, 0.08);
                let topB = this.mix(20, tB, 0.06);
                let botR = this.mix(16, tR, 0.12);
                let botG = this.mix(12, tG, 0.10);
                let botB = this.mix(10, tB, 0.08);
                this.fillRoundGradStops(renderer, x, y, cell, cell, rad, [
                    GradientStop(0.0, Color.rgba(done ? topR : 28, done ? topG : 23, done ? topB : 18, 234)),
                    GradientStop(1.0, Color.rgba(done ? botR : 16, done ? botG : 12, done ? botB : 10, 240)),
                ]);
                if (hov > 0.01) {
                    this.fillRound(renderer, x + 1.0, y + 1.0, cell - 2.0, cell - 2.0, Math.max(1.0, rad - 1.0), Color.rgba(240, 204, 142, clampA(15.0 * hov)));
                }
                this.fillRoundGradStops(renderer, x + 1.0, y + 1.0, cell - 2.0, cell * 0.36, Math.max(1.0, rad - 1.0), [
                    GradientStop(0.0, Color.rgba(255, 238, 206, clampA(15.0 + 8.0 * hov))),
                    GradientStop(1.0, Color.rgba(255, 238, 206, 0)),
                ]);
                this.strokeRound(renderer, x + 0.6, y + 0.6, cell - 1.2, cell - 1.2, rad, current ? 2.0 : 1.15, current ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 244) : Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA((done ? 124.0 : 92.0) + 76.0 * hov)));
                if (current) {
                    let pl2 = 0.5 + 0.5 * Math.sin(time * 3.2 + <f64>i * 0.22);
                    this.drawCornerMarks(renderer, x, y, cell, cell, cell * 0.075, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(120.0 + 70.0 * pl2)), cell * 0.07);
                    let dbr = clampD(cell * 0.055, 4.2, 8.0);
                    this.glowCircle(renderer, x + cell - dbr - 9.0, y + dbr + 8.0, dbr * 2.4, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(46.0 + 38.0 * pl2));
                    this.drawDiamond(renderer, x + cell - dbr - 9.0, y + dbr + 8.0, dbr, dbr, Color.rgb(255, 224, 156));
                }
                if (tn != null) {
                    tn.set((i + 1).toString());
                    this.drawLabel(renderer, tn, x + cell * 0.5, this.vCenterTop(tn, y + cell * 0.34), current ? Color.rgb(255, 234, 190) : Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, 1.0, false);
                }
                let midY = y + cell * 0.58;
                this.drawLine(renderer, x + cell * 0.30, midY, x + cell * 0.5 - 8.0, midY, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 82));
                this.drawLine(renderer, x + cell * 0.5 + 8.0, midY, x + cell * 0.70, midY, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 82));
                this.drawDiamond(renderer, x + cell * 0.5, midY, 2.3, 2.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 152));
                let sr = cell * 0.082;
                let sy = y + cell * 0.77;
                for (let s = 0; s < 3; s++) {
                    let sx = x + cell * 0.5 + (<f64>s - 1.0) * cell * 0.21;
                    if (s < st) {
                        this.drawStar(renderer, sx, sy, sr, Color.rgb(255, 214, 134), true);
                    } else {
                        this.drawStar(renderer, sx, sy, sr * 0.86, Color.rgba(236, 220, 196, 58), false, 1.2);
                    }
                }
            } else {
                this.fillRoundGradStops(renderer, x, y, cell, cell, rad, [
                    GradientStop(0.0, Color.rgba(14, 11, 9, 178)),
                    GradientStop(1.0, Color.rgba(9, 7, 6, 190)),
                ]);
                this.strokeRound(renderer, x + 0.6, y + 0.6, cell - 1.2, cell - 1.2, rad, 1.05, Color.rgba(214, 200, 176, 34));
                if (tn != null) {
                    tn.set((i + 1).toString());
                    this.drawLabel(renderer, tn, x + cell * 0.5, this.vCenterTop(tn, y + cell * 0.34), Color.rgba(224, 210, 188, 106), 1, 1.0, 1.0, false);
                }
                let midY = y + cell * 0.58;
                this.drawLine(renderer, x + cell * 0.36, midY, x + cell * 0.64, midY, 1.0, Color.rgba(200, 186, 162, 30));
                this.drawLock(renderer, x + cell * 0.5, y + cell * 0.74, cell * 0.16, Color.rgba(210, 196, 172, 108));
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
        this.drawGlassPanel(renderer, px, py, pw, ph, 14.0, time, 92, 64, 34, 44, 14.0);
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
        if (title != null) { title.set("Paused"); }
        let ty = oy + oyH + (p ? 10.0 : (c ? 8.0 : 6.0));
        let tyH = title != null ? title.th : 52.0;
        this.glowCircle(renderer, cx, ty + tyH * 0.5, p ? 230.0 : 210.0, 255, 216, 154, 20);
        this.drawFit(renderer, title, cx, ty, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, pw - 80.0, false);
        let ry = ty + tyH + (p ? 18.0 : (c ? 12.0 : 10.0));
        let breath = <i32>(140.0 + 36.0 * (0.5 + 0.5 * Math.sin(time * 1.7)));
        this.drawOrnamentRule(renderer, cx, ry, p ? 128.0 : (c ? 148.0 : 98.0), breath, 1.2, 3.2);

        // Menu buttons (hover channels 90..94); typographic labels only.
        let a = this.lblBtnA;
        if (a != null) { a.set("RESUME"); }
        this.drawButton(renderer, this.pauseA, a, true, time, true, true, this.hoverFor(90, this.pauseA), -1);
        let b = this.lblBtnB;
        if (b != null) { b.set("RESTART LEVEL"); }
        this.drawButton(renderer, this.pauseB, b, false, time, true, false, this.hoverFor(91, this.pauseB), -1);
        let cbtn = this.lblBtnC;
        if (cbtn != null) { cbtn.set("HOW TO PLAY"); }
        this.drawButton(renderer, this.pauseC, cbtn, false, time, true, false, this.hoverFor(92, this.pauseC), -1);
        let d = this.lblBtnD;
        if (d != null) { d.set("CHAPTERS"); }
        this.drawButton(renderer, this.pauseD, d, false, time, true, false, this.hoverFor(93, this.pauseD), -1);
        let e = this.lblBtnE;
        if (e != null) { e.set(muted ? "SOUND OFF" : "SOUND ON"); }
        this.drawButton(renderer, this.pauseE, e, false, time, true, false, this.hoverFor(94, this.pauseE), -1);

        // Footer ornament
        let ruleFY = py + ph - (p ? 26.0 : (c ? 22.0 : 26.0));
        if (ov != null) {
            ov.set("THE SÉANCE WAITS");
            let fy = ruleFY - ov.th - (p ? 14.0 : (c ? 12.0 : 12.0));
            this.drawLabel(renderer, ov, cx, fy, Color.rgba(214, 200, 176, 140), 1, 1.0, 1.0, false);
        }
        this.drawOrnamentRule(renderer, cx, ruleFY, p ? 108.0 : (c ? 98.0 : 88.0), 104, 1.1, 2.8);
    }

    private resultTitleTitle(raw: string): string {
        if (raw == "SÉANCE COMPLETE") { return "Séance Complete"; }
        if (raw == "THE VEIL CLOSES") { return "The Veil Closes"; }
        if (raw == "MIDNIGHT LOOP") { return "Midnight Loop"; }
        return raw;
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
        this.drawGlassPanel(renderer, this.cardX, this.cardY, this.cardW, this.cardH, 14.0, time, 96, 66, 36, 44, 14.0);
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
        if (title != null) { title.set(this.resultTitleTitle(info.title)); }
        this.glowCircle(renderer, cx, titleY + (title != null ? title.th * 0.5 : 24.0), this.cardW * 0.34, won ? 255 : 200, won ? 214 : 96, won ? 150 : 84, won ? 20 : 14);
        this.drawFit(renderer, title, cx, titleY, won ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgb(238, 136, 122), 1, 1.0, this.cardW - 96.0, false);
        let sub = this.lblResultSub;
        if (sub != null) { sub.set(info.subtitle); }
        this.drawFit(renderer, sub, cx, subY, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, 1.0, this.cardW - 96.0, false);
        renderer.restore();
        let subTh = sub != null ? sub.th : 18.0;
        let ruleY = subY + subTh + (p ? 10.0 : (c ? 10.0 : 6.0));
        renderer.save();
        renderer.modulateOpacity(clampD((resultT - 0.10) / 0.24, 0.0, 1.0));
        this.drawOrnamentRule(renderer, cx, ruleY, ruleHalf, 142, 1.2, 3.0);
        renderer.restore();

        // 2. Stars / emblem (staged)
        if (showStars) {
            for (let i = 0; i < 3; i++) {
                let sx = cx + (<f64>i - 1.0) * sp;
                let earned = i < info.stars;
                let appear = resultT - 0.18 - <f64>i * 0.26;
                if (earned) {
                    if (appear > 0.0) {
                        let e = appear / 0.24;
                        if (e > 1.0) { e = 1.0; }
                        let pop = e + 0.35 * Math.sin(e * 3.14159);
                        this.glowCircle(renderer, sx, emY, sr * 1.9 * e, C_GOLD_R, C_GOLD_G, C_GOLD_B, <i32>(140.0 * e));
                        this.drawStar(renderer, sx, emY, sr * pop * 1.10, Color.rgba(188, 128, 48, <i32>(230.0 * e)), true);
                        this.drawStar(renderer, sx, emY, sr * pop, Color.rgb(250, 214, 136), true);
                        this.drawStar(renderer, sx, emY, sr * pop * 0.52, Color.rgb(255, 242, 204), true);
                    }
                } else {
                    let emOp = clampD((resultT - 0.16) / 0.18, 0.0, 1.0);
                    renderer.save();
                    renderer.modulateOpacity(emOp);
                    this.drawStar(renderer, sx, emY, sr * 0.88, Color.rgba(236, 220, 196, 124), false, 1.8);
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
        this.drawLabel(renderer, cap, cx, capY, Color.rgba(236, 208, 152, 214), 1, 1.0, 1.0, false);
        let sc = this.lblResultScore;
        if (sc != null) { sc.set(formatInt(info.score)); }
        if (sc != null) {
            this.glowCircle(renderer, cx, scoreY + sc.th * 0.5, this.cardW * 0.28, 255, 212, 144, 20);
        }
        this.drawFit(renderer, sc, cx, scoreY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, this.cardW - 100.0, false);
        renderer.restore();

        // 4. Best / NEW BEST (staged) — champagne typographic marker, no glossy pill
        let bOp = clampD((resultT - 0.56) / 0.22, 0.0, 1.0);
        renderer.save();
        renderer.modulateOpacity(bOp);
        let best = this.lblResultBest;
        if (info.newBest) {
            if (best != null) {
                best.set("NEW BEST");
                let fitB = this.fitScale(best, this.cardW - 240.0);
                let thB = best.th * fitB;
                let twB = best.tw * fitB;
                let cyB = bestY + thB * best.vc;
                this.drawFit(renderer, best, cx, bestY, Color.rgb(250, 226, 172), 1, 1.0, this.cardW - 240.0, false);
                let off = twB * 0.5 + 18.0;
                this.drawDiamond(renderer, cx - off, cyB, 3.4, 3.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 205));
                this.drawDiamond(renderer, cx + off, cyB, 3.4, 3.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 205));
                let lw = p ? 44.0 : (c ? 54.0 : 36.0);
                this.drawLine(renderer, cx - off - lw - 10.0, cyB, cx - off - 10.0, cyB, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 120));
                this.drawLine(renderer, cx + off + 10.0, cyB, cx + off + lw + 10.0, cyB, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 120));
            }
        } else if (info.best > 0) {
            if (best != null) {
                best.set("BEST " + formatInt(info.best));
                let fitB2 = this.fitScale(best, this.cardW - 200.0);
                let thB2 = best.th * fitB2;
                this.drawFit(renderer, best, cx, bestY, Color.rgba(232, 214, 180, 188), 1, 1.0, this.cardW - 200.0, false);
                let half = best.tw * fitB2 * 0.5 + 16.0;
                let cyB2 = bestY + thB2 * best.vc;
                this.drawDiamond(renderer, cx - half, cyB2, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 140));
                this.drawDiamond(renderer, cx + half, cyB2, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 140));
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
                this.drawLabel(renderer, stat, cx, stat1Y, Color.rgba(236, 224, 204, 198), 1, 1.0, fit1, false);
                if (!has2) {
                    let hx = stat.tw * fit1 * 0.5 + 16.0;
                    let hy = stat1Y + stat.th * fit1 * stat.vc;
                    this.drawDiamond(renderer, cx - hx, hy, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130));
                    this.drawDiamond(renderer, cx + hx, hy, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130));
                }
            }
            if (has2) {
                stat.set(info.stat2);
                this.drawFit(renderer, stat, cx, stat2Y, Color.rgba(230, 214, 188, 166), 1, 1.0, maxS, false);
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
        this.drawButton(renderer, rect, label, primary, time, true, primary, this.hoverFor(id, rect), -1);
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
        if (ttl != null) { ttl.set("Spirit Album"); }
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

        // Engraved tabs: restrained plates, single hairline, warm selected state.
        let tabL = this.lblTab;
        let tabRect = this.tmpRect;
        for (let i = 0; i < 4; i++) {
            let r = this.albumTabRects[i];
            if (r == null) { continue; }
            let sel = i == t;
            tabRect.set(r.x, r.y, r.w, r.h);
            let hov = this.hoverFor(10 + i, tabRect, detail < 0);
            let y0 = r.y - 1.4 * hov;
            let rad = 4.0;
            let cxr = r.cx();
            let cyr = y0 + r.h * 0.5;
            this.fillRound(renderer, r.x, y0 + 2.5, r.w, r.h, rad, Color.rgba(0, 0, 0, 46));
            if (sel) {
                this.fillRoundGradStops(renderer, r.x, y0, r.w, r.h, rad, [
                    GradientStop(0.0, Color.rgba(58, 44, 26, 230)),
                    GradientStop(1.0, Color.rgba(26, 19, 12, 238)),
                ]);
            } else {
                this.fillRoundGradStops(renderer, r.x, y0, r.w, r.h, rad, [
                    GradientStop(0.0, Color.rgba(24, 19, 15, clampA(198.0 + 22.0 * hov))),
                    GradientStop(1.0, Color.rgba(11, 9, 8, 212)),
                ]);
            }
            if (hov > 0.01 && !sel) {
                this.fillRound(renderer, r.x + 1.0, y0 + 1.0, r.w - 2.0, r.h - 2.0, 3.0, Color.rgba(240, 204, 142, clampA(12.0 * hov)));
            }
            this.strokeRound(renderer, r.x + 0.6, y0 + 0.6, r.w - 1.2, r.h - 1.2, rad, sel ? 1.3 : 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, sel ? 198 : clampA(56.0 + 66.0 * hov)));
            if (tabL != null) {
                if (i == 0) { tabL.set("PHOTOGRAPHS"); }
                else if (i == 1) { tabL.set("CENTERPIECES"); }
                else if (i == 2) { tabL.set("CURIOS"); }
                else { tabL.set("HONORS"); }
                let tabMax = r.w - Math.max(16.0, r.w * 0.10) * 2.0;
                let col = sel ? Color.rgb(255, 238, 202) : Color.rgba(228, 216, 196, clampA(160.0 + 54.0 * hov));
                this.drawFit(renderer, tabL, cxr, this.vCenterTop(tabL, cyr), col, 1, 1.0, tabMax, false);
            }
            if (sel) {
                let indW = r.w * 0.34;
                if (indW > 120.0) { indW = 120.0; }
                let ix0 = cxr - indW * 0.5;
                let iy = p ? (r.y + r.h - 4.4) : (r.y + r.h + (c ? 4.4 : 3.6));
                this.fillRoundGradHStops(renderer, ix0, iy, indW, 2.0, 1.0, [
                    GradientStop(0.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
                    GradientStop(0.5, Color.rgba(255, 232, 178, 238)),
                    GradientStop(1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
                ]);
                this.drawDiamond(renderer, cxr, iy + 1.0, 3.0, 3.0, Color.rgba(255, 240, 204, 228));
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

        // Pager: quiet engraved arrow plates, tracked page label, hairline pip track.
        let prev = this.albumPrevRect;
        let next = this.albumNextRect;
        let canPrev = pg > 0;
        let canNext = pg < pages - 1;
        let prR = 4.0;
        let chs = p ? 8.2 : (c ? 9.0 : 6.0);
        let chTh = p ? 2.0 : (c ? 2.1 : 1.7);
        let hvP = this.hoverFor(14, prev, canPrev && detail < 0);
        let pyP = prev.y - 1.4 * hvP;
        this.fillRound(renderer, prev.x, pyP + 2.5, prev.w, prev.h, prR, Color.rgba(0, 0, 0, 46));
        this.fillRoundGradStops(renderer, prev.x, pyP, prev.w, prev.h, prR, [
            GradientStop(0.0, Color.rgba(25, 20, 16, canPrev ? 224 : 170)),
            GradientStop(1.0, Color.rgba(11, 9, 8, canPrev ? 232 : 180)),
        ]);
        this.strokeRound(renderer, prev.x + 0.6, pyP + 0.6, prev.w - 1.2, prev.h - 1.2, prR, 1.05, canPrev ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(112.0 + 78.0 * hvP)) : Color.rgba(200, 186, 164, 44));
        this.drawChevron(renderer, prev.cx(), pyP + prev.h * 0.5, chs, canPrev ? Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B) : Color.rgba(200, 186, 164, 76), chTh);
        let hvN = this.hoverFor(15, next, canNext && detail < 0);
        let pyN = next.y - 1.4 * hvN;
        this.fillRound(renderer, next.x, pyN + 2.5, next.w, next.h, prR, Color.rgba(0, 0, 0, 46));
        this.fillRoundGradStops(renderer, next.x, pyN, next.w, next.h, prR, [
            GradientStop(0.0, Color.rgba(25, 20, 16, canNext ? 224 : 170)),
            GradientStop(1.0, Color.rgba(11, 9, 8, canNext ? 232 : 180)),
        ]);
        this.strokeRound(renderer, next.x + 0.6, pyN + 0.6, next.w - 1.2, next.h - 1.2, prR, 1.05, canNext ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(112.0 + 78.0 * hvN)) : Color.rgba(200, 186, 164, 44));
        let ncol = canNext ? Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B) : Color.rgba(200, 186, 164, 76);
        this.drawChevron(renderer, next.cx() - chs * 0.12, pyN + next.h * 0.5, -chs, ncol, chTh);
        let pgL = this.lblPage;
        let cyPage = prev.y + prev.h * 0.5;
        let pgStr = "PAGE " + (pg + 1).toString() + " / " + pages.toString();
        let thP = p ? 25.0 : (c ? 24.0 : 18.0);
        if (pgL != null) {
            pgL.set(pgStr);
            if (pgL.th > 1.0) { thP = pgL.th; }
        }
        let blockH = thP + 6.0 + 5.0;
        let topP = cyPage - blockH * 0.5;
        if (pgL != null) {
            let centerMaxW = (p ? 250.0 : (c ? 240.0 : 200.0));
            this.drawFit(renderer, pgL, cx, topP, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, centerMaxW, false);
        }
        let maxPipW = p ? 220.0 : (c ? 240.0 : 180.0);
        let tickW = p ? 6.0 : (c ? 7.0 : 5.4);
        let tickGap = p ? 4.0 : (c ? 4.0 : 3.2);
        let actW = p ? 18.0 : (c ? 20.0 : 15.0);
        let total0 = (<f64>pages - 1.0) * (tickW + tickGap) + actW;
        let scP = 1.0;
        if (total0 > maxPipW) { scP = maxPipW / total0; }
        let totalW = (<f64>pages - 1.0) * (tickW + tickGap) * scP + actW * scP;
        let px0 = cx - totalW * 0.5;
        let pipY = topP + thP + (c ? 6.0 : 5.0);
        let pipH = p ? 4.6 : (c ? 5.6 : 4.0);
        for (let i = 0; i < pages; i++) {
            let wI = (i == pg ? actW : tickW) * scP;
            if (i == pg) {
                this.fillRoundGradHStops(renderer, px0, pipY, wI, pipH, pipH * 0.5, [
                    GradientStop(0.0, Color.rgba(214, 164, 86, 255)),
                    GradientStop(1.0, Color.rgba(255, 236, 190, 255)),
                ]);
            } else {
                this.fillRound(renderer, px0, pipY, wI, pipH, pipH * 0.5, Color.rgba(236, 222, 198, 78));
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
        this.drawGlassPanel(renderer, px, py, pw, ph, 14.0, time, 100, 68, 38, 44, 14.0);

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
        let closeR = p ? 25.0 : (c ? 29.0 : 23.0);
        let ccx = px + pw - (closeR + 18.0);
        let ccy = py + (closeR + 16.0);
        let hovC = this.hoverForCircle(84, ccx, ccy, closeR * 1.7, true);
        let ccyL = ccy - 1.0 * hovC;
        this.fillRound(renderer, ccx - closeR, ccyL - closeR + 2.0, closeR * 2.0, closeR * 2.0, closeR, Color.rgba(0, 0, 0, 54));
        this.fillCircle(renderer, ccx, ccyL, closeR, Color.rgba(20, 16, 12, clampA(190.0 + 40.0 * hovC)));
        if (hovC > 0.01) {
            this.fillCircle(renderer, ccx, ccyL, closeR - 1.5, Color.rgba(240, 204, 142, clampA(18.0 * hovC)));
        }
        this.strokeCircle(renderer, ccx, ccyL, closeR, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(130.0 + 90.0 * hovC)));
        let xr = closeR * 0.34;
        let xTh = p ? 2.0 : (c ? 2.3 : 1.8);
        let xcol = hovC > 0.05 ? Color.rgb(255, 242, 220) : Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B);
        this.drawLine(renderer, ccx - xr, ccyL - xr, ccx + xr, ccyL + xr, xTh, xcol);
        this.drawLine(renderer, ccx - xr, ccyL + xr, ccx + xr, ccyL - xr, xTh, xcol);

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
            let nLH = nTh * 1.06;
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
            let fLH = fTh * 0.94;
            let fLines = this.wrapInto(bl, flavor, tw, 3, this.wrapB);
            this.drawWrappedLines(renderer, bl, this.wrapB, fLines, ax, ty, fLH, Color.rgba(C_PARCH_R, C_PARCH_G, C_PARCH_B, 204), align, false);
            ty += <f64>fLines * fLH + (p ? 22.0 : (c ? 24.0 : 16.0));
        }
        if (tl != null) {
            let stxt = unlocked ? "UNLOCKED" : "LOCKED";
            tl.set(stxt);
            let bh = p ? 36.0 : (c ? 40.0 : 30.0);
            let fitT = this.fitScale(tl, tw - 30.0);
            let bw = tl.tw * fitT + (p ? 46.0 : (c ? 52.0 : 36.0));
            let bx = align == 1 ? tx + tw * 0.5 - bw * 0.5 : tx;
            let by = ty;
            if (unlocked) {
                this.fillRound(renderer, bx, by, bw, bh, 4.0, Color.rgba(42, 33, 20, 214));
                this.fillRoundGradStops(renderer, bx + 1.0, by + 1.0, bw - 2.0, bh * 0.42, 3.0, [
                    GradientStop(0.0, Color.rgba(255, 238, 200, 26)),
                    GradientStop(1.0, Color.rgba(255, 238, 200, 0)),
                ]);
                this.strokeRound(renderer, bx + 0.6, by + 0.6, bw - 1.2, bh - 1.2, 4.0, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 190));
                this.drawFit(renderer, tl, bx + bw * 0.5, this.vCenterTop(tl, by + bh * 0.5), Color.rgb(250, 228, 174), 1, 1.0, tw - 24.0, false);
            } else {
                this.fillRound(renderer, bx, by, bw, bh, 4.0, Color.rgba(44, 24, 21, 220));
                this.strokeRound(renderer, bx + 0.6, by + 0.6, bw - 1.2, bh - 1.2, 4.0, 1.1, Color.rgba(C_CRIM_R, C_CRIM_G, C_CRIM_B, 160));
                this.drawFit(renderer, tl, bx + bw * 0.5, this.vCenterTop(tl, by + bh * 0.5), Color.rgb(244, 190, 174), 1, 1.0, tw - 24.0, false);
            }
            ty += bh + (p ? 18.0 : (c ? 20.0 : 14.0));
        }
        if (rl != null && req != "") {
            let rTh = this.textH(rl);
            let rLH = rTh * 0.98;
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
        let bLH = bTh * 0.94;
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
        let rad = 8.0;
        this.fillRound(renderer, x + 1.0, yy + 5.0, pillW, pillH, rad, Color.rgba(0, 0, 0, 84));
        this.fillRoundGradStops(renderer, x, yy, pillW, pillH, rad, [
            GradientStop(0.0, Color.rgba(32, 26, 20, 242)),
            GradientStop(0.52, Color.rgba(19, 15, 12, 244)),
            GradientStop(1.0, Color.rgba(10, 8, 7, 247)),
        ]);
        this.fillRoundGradStops(renderer, x + 1.0, yy + 1.0, pillW - 2.0, Math.min(pillH * 0.46, 64.0), Math.max(1.0, rad - 1.0), [
            GradientStop(0.0, Color.rgba(255, 236, 190, 20)),
            GradientStop(1.0, Color.rgba(255, 236, 190, 0)),
        ]);
        this.strokeRound(renderer, x + 0.6, yy + 0.6, pillW - 1.2, pillH - 1.2, rad, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 176));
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
