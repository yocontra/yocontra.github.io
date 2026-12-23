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
import { Sim, STATE_PLAYING, BURST_READY } from "./sim";
import { CHAPTER_NAMES } from "./levels";
import { DIFF_NAMES, DIFF_NORMAL } from "./difficulty";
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

// Mirrors scene.wgsl's amber / teal / violet / crimson / cool pearl-blue
// jewel hues so the dock swatches always match the orb that will fire.
const HUE_R: StaticArray<i32> = [255, 70, 158, 255, 158];
const HUE_G: StaticArray<i32> = [170, 224, 126, 86, 190];
const HUE_B: StaticArray<i32> = [70, 196, 255, 106, 232];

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
    statL1: string = "";
    statV1: string = "";
    statL2: string = "";
    statV2: string = "";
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
    burstKind: i32 = 0;
    comboPop: f64 = 0.0;
    comboFrac: f64 = 0.0;
    threat: f64 = 0.0;
    basinX: f64 = 0.0;
    basinY: f64 = 0.0;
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
    heldR: f64 = 30.0;
    // Live VFX projections
    shotOn: bool = false;
    shotHX: f64 = 0.0;
    shotHY: f64 = 0.0;
    shotTX: f64 = 0.0;
    shotTY: f64 = 0.0;
    shotHue: i32 = 0;
    muzzleT: f64 = 0.0;
    muzzleHue: i32 = 0;
    impactT: f64 = 0.0;
    impactX: f64 = 0.0;
    impactY: f64 = 0.0;
    impactHue: i32 = 0;
    difficulty: i32 = DIFF_NORMAL;
    popT: f64 = 0.0;
    popX: f64 = 0.0;
    popY: f64 = 0.0;
    popHue: i32 = 0;
    popCount: i32 = 0;
    missT: f64 = 0.0;
    missX: f64 = 0.0;
    missY: f64 = 0.0;
    missHue: i32 = 0;
    breachT: f64 = 0.0;
    breachX: f64 = 0.0;
    breachY: f64 = 0.0;
    breachHue: i32 = 0;
}

class Label {
    text: Text = new Text();
    style: TextRunStyle;
    content: string = "";
    tw: f64 = 0.0;
    th: f64 = 0.0;
    ox: f64 = 0.0;
    oy: f64 = 0.0;
    track: f64 = 0.0;
    // Optical vertical centre as a fraction of the measured line box.
    // Cinzel caps sit slightly above the font box centre; Inter Tight caps centre.
    vc: f64 = 0.5;

    constructor(font: Font, size: f32, tracking: f32) {
        let style = new TextRunStyle(font);
        style.size = size;
        style.letterSpacing = tracking;
        style.paint = new Paint();
        this.style = style;
        this.track = <f64>tracking;
    }

    rebuild(font: Font, size: f32, tracking: f32): void {
        this.style.size = size;
        this.style.letterSpacing = tracking;
        this.track = <f64>tracking;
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

// ---- Reusable interactive control system -------------------------------------
// Single source of truth for every button-like element: plate style, hover
// lift, measured optical text layout, icon/subline grouping, auto-fit scale.
const CTRL_PRIMARY: i32 = 0;
const CTRL_SECONDARY: i32 = 1;
const CTRL_GHOST: i32 = 2;
const CTRL_TAB: i32 = 3;

const CTRL_ICON_NONE: i32 = 0;
const CTRL_ICON_CHECK: i32 = 1;
const CTRL_ICON_SPEAKER: i32 = 2;
const CTRL_ICON_SPEAKER_OFF: i32 = 3;
const CTRL_ICON_CHEVRON_LEFT: i32 = 4;
const CTRL_ICON_CHEVRON_RIGHT: i32 = 5;
const CTRL_ICON_X: i32 = 6;
const CTRL_ICON_SWAP: i32 = 7;
const CTRL_ICON_PAUSE: i32 = 8;

class ControlSpec {
    label: Label? = null;
    subLabel: Label? = null;
    text: string = "";
    subText: string = "";
    style: i32 = CTRL_SECONDARY;
    icon: i32 = CTRL_ICON_NONE;
    enabled: bool = true;
    pulse: bool = false;
    hover: f64 = 0.0;
    done: bool = false;
    streak: i32 = 0;
    daily: bool = false;
    selected: bool = false;
    muted: bool = false;
    tone: i32 = 0;          // 0 auto, 1 sound-chip (bone text)
    radius: f64 = -1.0;     // < 0 uses the style default
    lift: f64 = -1.0;       // < 0 uses the style default
    circle: bool = false;
    indicator: i32 = 0;     // selected tab underline: 0 none, 1 inside, 2 below
    iconOnly: bool = false;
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

    // Reusable control scratch (reset before every drawControl call)
    ctrl: ControlSpec = new ControlSpec();

    // Labels
    lblWordmark: Label? = null;
    lblSubtitle: Label? = null;
    lblHint: Label? = null;
    lblMute: Label? = null;
    lblDiff: Label? = null;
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
    lblComboSub: Label? = null;
    lblThreat: Label? = null;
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
    lblRange: Label? = null;
    lblCardChip: Label? = null;
    lblTutStep: Label? = null;
    lblResultVal: Label? = null;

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
    lblAimHint: Label? = null;
    lblBanish: Label? = null;
    lblBanishSub: Label? = null;

    // Hit rects & geometry
    pad: f64 = 56.0;
    topPad: f64 = 44.0;
    botPad: f64 = 40.0;
    // Bottom-centre safe band (web watermark) expressed in design units (~44 CSS px min).
    safeBot: f64 = 56.0;
    // Host-reported CSS-pixel safe-area insets (notches, rounded corners, home bar).
    safeTopPx: f64 = 0.0;
    safeBottomPx: f64 = 0.0;
    safeLeftPx: f64 = 0.0;
    safeRightPx: f64 = 0.0;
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
    resBtnW: f64 = 420.0;
    resBtnH: f64 = 48.0;
    resBtnGap: f64 = 8.0;
    tutTrayLift: f64 = 0.0;
    zumaHeldSeen: i32 = -1;
    zumaHeldT: f64 = -1000.0;

    emitterR: f64 = 64.0;
    emitterCX: StaticArray<f64> = new StaticArray<f64>(5);
    emitterCY: StaticArray<f64> = new StaticArray<f64>(5);
    emitRad: StaticArray<f64> = new StaticArray<f64>(5);
    emitHit: StaticArray<f64> = new StaticArray<f64>(5);

    muteRect: Rect = new Rect();
    diffRect: Rect = new Rect();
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
    abilityRect: Rect = new Rect();
    playDockRect: Rect = new Rect();
    pauseA: Rect = new Rect();
    pauseB: Rect = new Rect();
    pauseC: Rect = new Rect();
    pauseD: Rect = new Rect();
    pauseE: Rect = new Rect();
    pauseDiffRect: Rect = new Rect();
    resultA: Rect = new Rect();
    resultB: Rect = new Rect();
    resultC: Rect = new Rect();
    tutCard: Rect = new Rect();
    tutHintRect: Rect = new Rect();
    tutBtnRect: Rect = new Rect();
    tutSkipRect: Rect = new Rect();
    tutSkipCard: Rect = new Rect();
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
        let ws = p ? 68.0 : (c ? 52.0 : 86.0);
        let wt = p ? 4.8 : (c ? 4.4 : 8.0);
        this.lblWordmark = this.makeLabel(fd, <f32>ws, <f32>wt);
        this.lblSubtitle = this.makeLabel(fi, <f32>(p ? 28.0 : (c ? 25.0 : 28.0)), <f32>(p ? 0.5 : 0.4));
        this.lblHint = this.makeLabel(fi, <f32>(p ? 24.0 : (c ? 23.0 : 19.0)), 0.2);
        this.lblMute = this.makeLabel(fj, <f32>(p ? 23.0 : (c ? 22.0 : 17.0)), <f32>(p ? 1.8 : (c ? 1.6 : 2.2)));
        this.lblDiff = this.makeLabel(fj, <f32>(p ? 20.0 : (c ? 18.0 : 16.0)), <f32>(p ? 1.4 : (c ? 1.2 : 1.5)));
        this.lblChip = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 21.0 : 17.0)), <f32>(p ? 1.8 : (c ? 1.6 : 2.0)));

        // ---- Button labels (Jost Medium; tracked couture caps)
        this.lblBtnA = this.makeLabel(fuj, <f32>(p ? 32.0 : (c ? 27.0 : 21.0)), <f32>(p ? 2.6 : (c ? 2.0 : 2.2)));
        this.lblBtnB = this.makeLabel(fuj, <f32>(p ? 29.0 : (c ? 25.0 : 20.0)), <f32>(p ? 2.2 : (c ? 1.8 : 2.0)));
        this.lblBtnC = this.makeLabel(fuj, <f32>(p ? 28.0 : (c ? 24.0 : 19.0)), <f32>(p ? 2.0 : (c ? 1.6 : 1.8)));
        this.lblBtnD = this.makeLabel(fuj, <f32>(p ? 28.0 : (c ? 24.0 : 19.0)), <f32>(p ? 2.0 : (c ? 1.6 : 1.8)));
        this.lblBtnE = this.makeLabel(fuj, <f32>(p ? 28.0 : (c ? 24.0 : 19.0)), <f32>(p ? 2.0 : (c ? 1.6 : 1.8)));
        this.lblMenu = this.makeLabel(fuj, <f32>(p ? 26.0 : (c ? 21.0 : 19.0)), <f32>(p ? 1.8 : (c ? 1.6 : 2.0)));
        this.lblMenuSub = this.makeLabel(fj, <f32>(p ? 24.0 : (c ? 20.0 : 15.5)), <f32>(p ? 1.4 : (c ? 1.2 : 1.5)));
        this.lblPrimary = this.makeLabel(fuj, <f32>(p ? 33.0 : (c ? 28.0 : 21.0)), <f32>(p ? 2.6 : (c ? 2.2 : 2.6)));
        this.lblBack = this.makeLabel(fuj, <f32>(p ? 24.0 : (c ? 23.0 : 18.0)), <f32>(p ? 2.2 : (c ? 2.0 : 2.0)));
        this.lblTutBtn = this.makeLabel(fuj, <f32>(p ? 30.0 : (c ? 26.0 : 22.0)), 2.2);
        this.lblTutSkip = this.makeLabel(fj, <f32>(p ? 23.0 : (c ? 21.0 : 17.0)), 2.0);
        this.lblTutAction = this.makeLabel(fuj, <f32>(p ? 26.0 : (c ? 23.0 : 19.5)), <f32>(p ? 1.8 : (c ? 1.6 : 1.8)));
        this.lblNextCap = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 19.0 : 16.5)), <f32>(p ? 2.2 : (c ? 2.0 : 2.4)));
        this.lblSwap = this.makeLabel(fuj, <f32>(p ? 29.0 : (c ? 24.0 : 21.0)), <f32>(p ? 2.4 : (c ? 2.0 : 2.2)));
        this.lblAimHint = this.makeLabel(fj, <f32>(p ? 21.0 : (c ? 19.0 : 15.5)), <f32>(p ? 2.4 : (c ? 2.0 : 2.4)));
        this.lblBanish = this.makeLabel(fuj, <f32>(p ? 27.0 : (c ? 22.0 : 20.0)), <f32>(p ? 2.2 : (c ? 1.8 : 2.0)));
        this.lblBanishSub = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 18.0 : 15.0)), <f32>(p ? 1.6 : (c ? 1.4 : 1.6)));

        // ---- Display / editorial (Cormorant SemiBold)
        this.lblHeader = this.makeLabel(fd, <f32>(p ? 56.0 : (c ? 42.0 : 50.0)), 1.0);
        this.lblTile = this.makeLabel(fuj, <f32>(p ? 32.0 : (c ? 25.0 : 34.0)), 0.4);
        this.lblLevelName = this.makeLabel(fd, <f32>(p ? 40.0 : (c ? 34.0 : 30.0)), 0.6);
        this.lblScore = this.makeLabel(fuj, <f32>(p ? 52.0 : (c ? 42.0 : 44.0)), 0.5);
        this.lblStartTitle = this.makeLabel(fd, <f32>(p ? 64.0 : (c ? 48.0 : 58.0)), <f32>(p ? 2.6 : (c ? 2.0 : 2.4)));
        this.lblBurst = this.makeLabel(fd, <f32>(p ? 50.0 : (c ? 42.0 : 42.0)), <f32>(p ? 3.2 : (c ? 2.8 : 3.0)));
        this.lblPanelTitle = this.makeLabel(fd, <f32>(p ? 64.0 : (c ? 50.0 : 54.0)), 1.6);
        this.lblResultTitle = this.makeLabel(fd, <f32>(p ? 58.0 : (c ? 44.0 : 50.0)), <f32>(p ? 1.6 : (c ? 1.2 : 1.6)));
        this.lblResultScore = this.makeLabel(fuj, <f32>(p ? 72.0 : (c ? 52.0 : 62.0)), 0.8);
        this.lblFloat = this.makeLabel(fd, <f32>(p ? 44.0 : (c ? 36.0 : 34.0)), 0.4);
        this.lblScreenTitle = this.makeLabel(fd, <f32>(p ? 54.0 : (c ? 42.0 : 54.0)), <f32>(p ? 1.4 : (c ? 1.2 : 1.4)));
        this.lblChapterBig = this.makeLabel(fd, <f32>(p ? 56.0 : (c ? 44.0 : 48.0)), 1.0);
        this.lblChName = this.makeLabel(fd, <f32>(p ? 29.0 : (c ? 24.0 : 26.0)), 0.3);
        this.lblChNum = this.makeLabel(fd, <f32>(p ? 28.0 : (c ? 24.0 : 26.0)), 0.2);
        this.lblCardName = this.makeLabel(fd, <f32>(p ? 30.0 : (c ? 22.0 : 23.0)), 0.2);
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
        this.lblCardFlavor = this.makeLabel(fsi, <f32>(p ? 24.0 : (c ? 18.0 : 17.0)), 0.0);
        this.lblHonorDesc = this.makeLabel(fs, <f32>(p ? 24.0 : (c ? 20.0 : 16.5)), 0.0);
        this.lblDetailBody = this.makeLabel(fsi, <f32>(p ? 26.0 : (c ? 22.0 : 20.0)), 0.0);
        this.lblDetailReq = this.makeLabel(fs, <f32>(p ? 25.0 : (c ? 21.0 : 17.5)), 0.0);
        this.lblToastBody = this.makeLabel(fs, <f32>(p ? 25.0 : (c ? 22.0 : 18.0)), 0.0);

        // ---- Labels / metadata (Jost Regular)
        this.lblLevelTag = this.makeLabel(fj, <f32>(p ? 23.0 : (c ? 22.0 : 17.0)), <f32>(p ? 2.6 : (c ? 2.2 : 2.8)));
        this.lblScoreCap = this.makeLabel(fj, <f32>(p ? 25.0 : (c ? 24.0 : 18.5)), <f32>(p ? 2.4 : (c ? 2.2 : 2.8)));
        this.lblCombo = this.makeLabel(fuj, <f32>(p ? 28.0 : (c ? 26.0 : 20.0)), 2.0);
        this.lblComboSub = this.makeLabel(fj, <f32>(p ? 17.0 : (c ? 16.0 : 13.0)), 1.6);
        this.lblThreat = this.makeLabel(fj, <f32>(p ? 22.0 : (c ? 20.0 : 18.0)), <f32>(p ? 3.0 : 2.8));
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
        this.lblOverline = this.makeLabel(fj, <f32>(p ? 24.0 : (c ? 22.0 : 17.5)), <f32>(p ? 2.4 : (c ? 2.2 : 2.8)));
        this.lblRange = this.makeLabel(fuj, <f32>(p ? 28.0 : (c ? 26.0 : 16.0)), <f32>(p ? 2.4 : (c ? 2.2 : 2.6)));
        this.lblCardChip = this.makeLabel(fuj, <f32>(p ? 19.0 : (c ? 17.0 : 13.5)), <f32>(p ? 1.4 : (c ? 1.2 : 1.4)));
        this.lblTutStep = this.makeLabel(fuj, <f32>(p ? 28.0 : (c ? 24.0 : 17.5)), <f32>(p ? 2.0 : (c ? 1.8 : 2.2)));
        this.lblResultVal = this.makeLabel(fuj, <f32>(p ? 32.0 : (c ? 24.0 : 28.0)), 0.8);
        this.lblResultStat = this.makeLabel(fj, <f32>(p ? 21.0 : (c ? 17.0 : 15.0)), <f32>(p ? 2.0 : (c ? 1.6 : 2.0)));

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
            this.k = Math.min(width / 780.0, 0.82);
            this.bw = width / this.k;
            this.bh = height / this.k;
            this.pad = clampD(this.bw * 0.055, 36.0, 56.0);
            // Native/full-screen phones draw under the status bar: keep the top
            // HUD chrome and headers below the ~50pt safe area on a 780-unit stage.
            this.topPad = 84.0;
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
        if (this.safeTopPx > 0.0) {
            let needTop = this.safeTopPx / this.k + 10.0;
            if (this.topPad < needTop) { this.topPad = needTop; }
        }
        if (this.safeBottomPx > 0.0) {
            let needBot = this.safeBottomPx / this.k + 8.0;
            if (this.safeBot < needBot) { this.safeBot = needBot; this.botPad = needBot; }
        }
        let sideInset = this.safeLeftPx > this.safeRightPx ? this.safeLeftPx : this.safeRightPx;
        if (sideInset > 0.0) {
            let needPad = sideInset / this.k + 10.0;
            if (this.pad < needPad) { this.pad = needPad; }
        }

        // Emitter control defaults (driven by setEmitters once projections exist)
        this.setEmitterDefaults();

        // Mute button (top-right). Portrait uses 44pt-class plates so both
        // utility chips stay comfortably tappable above the wordmark.
        if (p) {
            this.muteRect.set(this.bw - this.pad - 224.0, this.topPad, 224.0, 88.0);
        } else if (this.compact) {
            this.muteRect.set(this.bw - this.pad - 196.0, this.topPad + 2.0, 196.0, 48.0);
        } else {
            this.muteRect.set(this.bw - this.pad - 190.0, this.topPad + 4.0, 190.0, 46.0);
        }
        // Difficulty chip sits beside the sound chip on the title screen.
        let diffW = p ? 212.0 : (c ? 224.0 : 232.0);
        this.diffRect.set(this.muteRect.x - diffW - 10.0, this.muteRect.y, diffW, this.muteRect.h);

        // Title buttons: primary continue + 2x2 menu + album.
        // Portrait: lower command stack leaving the hero window free above.
        // Desktop/compact: low dark-glass strip along the bottom edge (<120px tall).
        if (p) {
            let cw = Math.min(this.bw - this.pad * 2.0, 740.0);
            let dx = this.bw * 0.5 - cw * 0.5;
            let dockY = this.bh - this.safeBot - 448.0;
            this.titleDock.set(dx, dockY, cw, 448.0);
            this.titleA.set(dx, dockY, cw, 108.0);
            let halfW = (cw - 14.0) * 0.5;
            let row1 = dockY + 124.0;
            let row2 = row1 + 118.0;
            this.titleB.set(dx, row1, halfW, 112.0);
            this.titleC.set(dx + halfW + 14.0, row1, halfW, 112.0);
            this.titleD.set(dx, row2, halfW, 112.0);
            this.titleE.set(dx + halfW + 14.0, row2, halfW, 112.0);
            this.titleF.set(dx, row2 + 118.0, cw, 88.0);
        } else if (this.compact) {
            let dw = this.bw - this.pad * 2.0;
            let dx = this.pad;
            let dh = 132.0;
            let dy = this.bh - this.safeBot - 4.0 - dh;
            this.titleDock.set(dx, dy, dw, dh);
            let ip = 14.0;
            let gap = 10.0;
            let btnH = 96.0;
            let by = dy + (dh - btnH) * 0.5;
            let totalW = dw - ip * 2.0 - gap * 5.0;
            let contW = totalW * 0.23;
            let albW = totalW * 0.14;
            let menuW = (totalW - contW - albW) * 0.25;
            let x0 = dx + ip;
            this.titleA.set(x0, by, contW, btnH);
            let mx = x0 + contW + gap;
            this.titleB.set(mx, by, menuW, btnH);
            this.titleC.set(mx + (menuW + gap), by, menuW, btnH);
            this.titleD.set(mx + (menuW + gap) * 2.0, by, menuW, btnH);
            this.titleE.set(mx + (menuW + gap) * 3.0, by, menuW, btnH);
            this.titleF.set(x0 + totalW + gap * 5.0 - albW, by, albW, btnH);
        } else {
            let dw = Math.min(this.bw - this.pad * 2.0, 1560.0);
            let dx = this.bw * 0.5 - dw * 0.5;
            let dh = 112.0;
            let dy = this.bh - this.safeBot - 6.0 - dh;
            this.titleDock.set(dx, dy, dw, dh);
            let ip = 16.0;
            let gap = 10.0;
            let btnH = 80.0;
            let by = dy + (dh - btnH) * 0.5;
            let totalW = dw - ip * 2.0 - gap * 5.0;
            let contW = totalW * 0.23;
            let albW = totalW * 0.14;
            let menuW = (totalW - contW - albW) * 0.25;
            let x0 = dx + ip;
            this.titleA.set(x0, by, contW, btnH);
            let mx = x0 + contW + gap;
            this.titleB.set(mx, by, menuW, btnH);
            this.titleC.set(mx + (menuW + gap), by, menuW, btnH);
            this.titleD.set(mx + (menuW + gap) * 2.0, by, menuW, btnH);
            this.titleE.set(mx + (menuW + gap) * 3.0, by, menuW, btnH);
            this.titleF.set(x0 + totalW + gap * 5.0 - albW, by, albW, btnH);
        }
        let tcx = this.bw * 0.5;

        // Standardized back controls: 44px-class dark glass ghost plates.
        if (p) {
            this.backRect.set(this.pad, this.topPad, 176.0, 88.0);
        } else if (this.compact) {
            this.backRect.set(this.pad, this.topPad, 180.0, 82.0);
        } else {
            this.backRect.set(this.pad, this.topPad, 158.0, 48.0);
        }
        // 5x5 tile grid fits between the header block and the bottom safe band.
        let areaTop = 0.0;
        let areaBot = 0.0;
        if (p) {
            areaTop = this.topPad + 312.0;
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
        let cellMax = p ? 150.0 : (this.compact ? 98.0 : 148.0);
        if (cell > cellMax) { cell = cellMax; }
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
        let pdw = p ? 190.0 : (this.compact ? 186.0 : 172.0);
        let pdh = p ? 48.0 : (this.compact ? 42.0 : 38.0);
        this.pauseDiffRect.set(
            this.pauseCardX + this.pauseCardW - pdw - (p ? 26.0 : (this.compact ? 20.0 : 24.0)),
            this.pauseCardY + (p ? 26.0 : (this.compact ? 16.0 : 18.0)),
            pdw, pdh);

        // Tutorial card geometry + rects (fixed header/content/footer template).
        // The cards sit in the upper window so the front playfield stays visible.
        if (p) {
            let tw = Math.min(this.bw - this.pad * 2.0, 700.0);
            let thT = 384.0;
            let tyT = this.topPad + 150.0;
            this.tutCard.set(this.bw * 0.5 - tw * 0.5, tyT, tw, thT);
            this.tutBtnRect.set(this.tutCard.x + tw - 36.0 - 360.0, this.tutCard.y + thT - 16.0 - 80.0, 360.0, 80.0);
            this.tutSkipCard.set(this.tutCard.x + tw - 36.0 - 144.0, this.tutCard.y + 10.0, 144.0, 88.0);
            this.tutSkipRect.set(this.tutSkipCard.x, this.tutSkipCard.y, this.tutSkipCard.w, this.tutSkipCard.h);
            this.tutBodyW = tw - 80.0;
            this.tutTrayLift = 144.0;
        } else if (this.compact) {
            let cw = this.bw - this.pad * 2.0;
            let thC = 236.0;
            let tyC = this.topPad + 144.0;
            this.tutCard.set(this.pad, tyC, cw, thC);
            this.tutBtnRect.set(this.pad + cw - 22.0 - 320.0, tyC + thC - 12.0 - 72.0, 320.0, 72.0);
            this.tutSkipCard.set(this.pad + cw - 22.0 - 112.0, tyC + 10.0, 112.0, 52.0);
            this.tutSkipRect.set(this.tutSkipCard.x, this.tutSkipCard.y, this.tutSkipCard.w, this.tutSkipCard.h);
            this.tutBodyW = cw - 64.0;
            this.tutTrayLift = 112.0;
        } else {
            // Desktop/tablet landscape: upper-left card keeps its right edge
            // clear of the crystal orb and its bottom clear of the front lanes.
            let dw = this.bw - this.pad * 2.0;
            if (dw > 900.0) { dw = 900.0; }
            let dwCap = this.bw * 0.5 - this.pad - 120.0;
            if (dwCap < 420.0) { dwCap = 420.0; }
            if (dw > dwCap) { dw = dwCap; }
            let thD = 224.0;
            let tyD = this.topPad + 130.0;
            this.tutCard.set(this.pad, tyD, dw, thD);
            this.tutBtnRect.set(this.pad + dw - 26.0 - 220.0, tyD + thD - 16.0 - 48.0, 220.0, 48.0);
            this.tutSkipCard.set(this.pad + dw - 22.0 - 104.0, tyD + 12.0, 104.0, 44.0);
            this.tutSkipRect.set(this.tutSkipCard.x, this.tutSkipCard.y, this.tutSkipCard.w, this.tutSkipCard.h);
            this.tutBodyW = dw - 68.0;
            this.tutTrayLift = 0.0;
        }

        // Result card + vertical rhythm (balanced, shorter panels; buttons anchored in drawResult).
        if (p) {
            this.cardW = Math.min(this.bw - this.pad * 2.0, 668.0);
            this.cardH = 800.0;
            this.resTitleOff = 18.0;
            this.resSubOff = 94.0;
            this.resEmOff = 174.0;
            this.resCapOff = 232.0;
            this.resScoreOff = 252.0;
            this.resBestOff = 358.0;
            this.resStat1Off = 402.0;
            this.resStat2Off = 420.0;
            this.resRuleHalf = 130.0;
            this.resStarR = 38.0;
            this.resStarSp = 104.0;
            this.resBtnW = Math.min(this.cardW - 120.0, 500.0);
            this.resBtnH = 88.0;
            this.resBtnGap = 10.0;
        } else if (this.compact) {
            this.cardW = Math.min(this.bw - this.pad * 2.0 - 80.0, 860.0);
            this.cardH = 630.0;
            this.resTitleOff = 6.0;
            this.resSubOff = 58.0;
            this.resEmOff = 124.0;
            this.resCapOff = 156.0;
            this.resScoreOff = 170.0;
            this.resBestOff = 244.0;
            this.resStat1Off = 280.0;
            this.resStat2Off = 294.0;
            this.resRuleHalf = 140.0;
            this.resStarR = 26.0;
            this.resStarSp = 72.0;
            this.resBtnW = 460.0;
            this.resBtnH = 82.0;
            this.resBtnGap = 8.0;
        } else {
            this.cardW = Math.min(this.bw - this.pad * 2.0 - 40.0, 760.0);
            this.cardH = 620.0;
            this.resTitleOff = 18.0;
            this.resSubOff = 80.0;
            this.resEmOff = 146.0;
            this.resCapOff = 202.0;
            this.resScoreOff = 220.0;
            this.resBestOff = 314.0;
            this.resStat1Off = 352.0;
            this.resStat2Off = 370.0;
            this.resRuleHalf = 112.0;
            this.resStarR = 30.0;
            this.resStarSp = 86.0;
            this.resBtnW = 420.0;
            this.resBtnH = 48.0;
            this.resBtnGap = 8.0;
        }
        this.cardX = this.bw * 0.5 - this.cardW * 0.5;
        this.cardY = this.bh * 0.5 - this.cardH * 0.5;
        let rbtnX = this.bw * 0.5 - this.resBtnW * 0.5;
        let rbtnY0 = this.cardY + this.cardH - 34.0 - this.resBtnH;
        this.resultA.set(rbtnX, rbtnY0, this.resBtnW, this.resBtnH);
        this.resultB.set(rbtnX, rbtnY0 + this.resBtnH + this.resBtnGap, this.resBtnW, this.resBtnH);
        this.resultC.set(rbtnX, rbtnY0 + (this.resBtnH + this.resBtnGap) * 2.0, this.resBtnW, this.resBtnH);

        // Chapters grid (12 cards) — always 2x6 in portrait so names never truncate.
        if (p) {
            this.chapCols = 2;
            this.chapRows = 6;
            this.chapGap = 14.0;
            let gTop = 220.0;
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
            this.chapGap = 20.0;
            let lTop = 164.0;
            let lBot = this.bh - this.safeBot - 8.0;
            let lW = Math.min(this.bw - this.pad * 2.0, 1320.0);
            let cw = (lW - this.chapGap * 3.0) / 4.0;
            let ch = (lBot - lTop - this.chapGap * 2.0) / 3.0;
            if (ch > 310.0) { ch = 310.0; }
            this.chapCellW = cw;
            this.chapCellH = ch;
            this.chapX = this.bw * 0.5 - lW * 0.5;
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
            // 2x2 tab grid, 44px-class touch targets.
            let tabH = 88.0;
            let tabW = (this.albW - 8.0) / 2.0;
            let tabY0 = 196.0;
            this.albumTabRects[0].set(this.albX, tabY0, tabW, tabH);
            this.albumTabRects[1].set(this.albX + tabW + 8.0, tabY0, tabW, tabH);
            this.albumTabRects[2].set(this.albX, tabY0 + tabH + 8.0, tabW, tabH);
            this.albumTabRects[3].set(this.albX + tabW + 8.0, tabY0 + tabH + 8.0, tabW, tabH);
            this.albY = tabY0 + tabH * 2.0 + 8.0 + 14.0;
            let pagerH = 92.0;
            let pagerY = this.bh - this.safeBot - pagerH;
            let pw = 104.0;
            this.albumPrevRect.set(this.bw * 0.5 - 140.0 - pw, pagerY, pw, pagerH);
            this.albumNextRect.set(this.bw * 0.5 + 140.0, pagerY, pw, pagerH);
            this.albH = pagerY - 12.0 - this.albY;
            this.albCols[0] = 2; this.albRows[0] = 3;
            this.albCols[1] = 2; this.albRows[1] = 2;
            this.albCols[2] = 2; this.albRows[2] = 3;
            this.albCols[3] = 1; this.albRows[3] = 4;
        } else if (this.compact) {
            this.albX = this.pad;
            this.albW = this.bw - this.pad * 2.0;
            this.albGap = 10.0;
            let tabY = 108.0;
            this.albY = tabY + 82.0 + 10.0;
            let tabW = (this.albW - 36.0) / 4.0;
            for (let i = 0; i < 4; i++) {
                this.albumTabRects[i].set(this.albX + <f64>i * (tabW + 12.0), tabY, tabW, 82.0);
            }
            let pagerH = 84.0;
            let pagerY = this.bh - this.safeBot - pagerH;
            this.albumPrevRect.set(this.bw * 0.5 - 130.0 - 100.0, pagerY, 100.0, pagerH);
            this.albumNextRect.set(this.bw * 0.5 + 130.0, pagerY, 100.0, pagerH);
            this.albH = pagerY - 10.0 - this.albY;
            this.albCols[0] = 5; this.albRows[0] = 2;
            this.albCols[1] = 4; this.albRows[1] = 3;
            this.albCols[2] = 5; this.albRows[2] = 2;
            this.albCols[3] = 2; this.albRows[3] = 2;
        } else {
            this.albGap = 14.0;
            this.albW = Math.min(this.bw - this.pad * 2.0, 1480.0);
            this.albX = this.bw * 0.5 - this.albW * 0.5;
            this.albY = 168.0;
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
            this.albCols[0] = 5; this.albRows[0] = 2;
            this.albCols[1] = 4; this.albRows[1] = 3;
            this.albCols[2] = 5; this.albRows[2] = 2;
            this.albCols[3] = 2; this.albRows[3] = 4;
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
            // Shrink anchored to the requested alignment edge, not the old
            // text centre, so fit-to-width never pushes left/right labels
            // past their container bounds.
            let ccx = <f32>(align == 0 ? tx : (align == 2 ? x : x));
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

    // Draw a numeric label (uniform, clean lining numerals).
    private drawNumLabel(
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
        this.drawLabel(renderer, label, x, y, color, align, opacity, scale, shadow);
    }

    // ---- Additive light helpers (spectral aim/thread + VFX); always restore srcOver.

    private addLine(renderer: Renderer, x0: f64, y0: f64, x1: f64, y1: f64, thickness: f64, color: Color): void {
        if (thickness <= 0.0) { return; }
        let p = new Path();
        p.moveTo(Vector.xy(<f32>x0, <f32>y0));
        p.lineTo(Vector.xy(<f32>x1, <f32>y1));
        this.paintStroke.gradient = null;
        this.paintStroke.blendMode = BlendMode.additive;
        this.paintStroke.color = color;
        this.paintStroke.thickness = <f32>thickness;
        renderer.drawPath(p, this.paintStroke);
        this.paintStroke.blendMode = BlendMode.srcOver;
    }

    // Clean right-pointing action arrow for tutorial transitions (no stray dot).
    private drawActionArrow(renderer: Renderer, cx: f64, cy: f64, span: f64, thickness: f64, color: Color): void {
        let x0 = cx - span * 0.46;
        let x1 = cx + span * 0.46;
        let hw = span * 0.36;
        let hh = span * 0.30;
        this.addLine(renderer, x0, cy, x1, cy, thickness, color);
        this.addLine(renderer, x1 - hw, cy - hh, x1, cy, thickness, color);
        this.addLine(renderer, x1 - hw, cy + hh, x1, cy, thickness, color);
    }

    private addStrokeCircle(renderer: Renderer, cx: f64, cy: f64, r: f64, thickness: f64, color: Color): void {
        if (r <= 0.0 || thickness <= 0.0) { return; }
        this.paintStroke.gradient = null;
        this.paintStroke.blendMode = BlendMode.additive;
        this.paintStroke.color = color;
        this.paintStroke.thickness = <f32>thickness;
        renderer.drawPath(this.circlePath(cx, cy, r), this.paintStroke);
        this.paintStroke.blendMode = BlendMode.srcOver;
    }

    private addDiamond(renderer: Renderer, cx: f64, cy: f64, rx: f64, ry: f64, color: Color): void {
        let p = new Path();
        p.moveTo(Vector.xy(<f32>cx, <f32>(cy - ry)));
        p.lineTo(Vector.xy(<f32>(cx + rx), <f32>cy));
        p.lineTo(Vector.xy(<f32>cx, <f32>(cy + ry)));
        p.lineTo(Vector.xy(<f32>(cx - rx), <f32>cy));
        p.close();
        this.paintFill.gradient = null;
        this.paintFill.blendMode = BlendMode.additive;
        this.paintFill.color = color;
        renderer.drawPath(p, this.paintFill);
        this.paintFill.blendMode = BlendMode.srcOver;
    }

    private glowCircleAdd(renderer: Renderer, cx: f64, cy: f64, r: f64, cr: i32, cg: i32, cb: i32, alpha: i32): void {
        if (r <= 0.0 || alpha <= 0) { return; }
        let a = alpha > 255 ? 255 : alpha;
        let p = this.paintFill;
        p.blendMode = BlendMode.additive;
        p.color = Color.rgba(cr, cg, cb, 0);
        p.gradient = Gradient.radial(
            Vector.xy(<f32>cx, <f32>cy),
            <f32>r,
            [GradientStop(0.0, Color.rgba(cr, cg, cb, a)), GradientStop(0.55, Color.rgba(cr, cg, cb, a / 2)), GradientStop(1.0, Color.rgba(cr, cg, cb, 0))],
        );
        renderer.drawPath(this.circlePath(cx, cy, r), p);
        p.gradient = null;
        p.blendMode = BlendMode.srcOver;
    }

    private glowRingAdd(renderer: Renderer, cx: f64, cy: f64, rInner: f64, rOuter: f64, cr: i32, cg: i32, cb: i32, alpha: i32): void {
        if (rOuter <= 0.0 || alpha <= 0 || rInner >= rOuter) { return; }
        let a = alpha > 255 ? 255 : alpha;
        let p = this.paintFill;
        p.blendMode = BlendMode.additive;
        p.color = Color.rgba(cr, cg, cb, 0);
        let mid = rInner / rOuter;
        let hi = mid + (1.0 - mid) * 0.32;
        p.gradient = Gradient.radial(
            Vector.xy(<f32>cx, <f32>cy),
            <f32>rOuter,
            [
                GradientStop(0.0, Color.rgba(cr, cg, cb, 0)),
                GradientStop(<f32>mid, Color.rgba(cr, cg, cb, 0)),
                GradientStop(<f32>hi, Color.rgba(cr, cg, cb, a)),
                GradientStop(1.0, Color.rgba(cr, cg, cb, 0)),
            ],
        );
        renderer.drawPath(this.circlePath(cx, cy, rOuter), p);
        p.gradient = null;
        p.blendMode = BlendMode.srcOver;
    }

    private addDashedArc(renderer: Renderer, cx: f64, cy: f64, r: f64, thickness: f64, color: Color, a0: f64, a1: f64, count: i32): void {
        if (r <= 0.0 || count <= 0 || thickness <= 0.0) { return; }
        let total = a1 - a0;
        let seg = total / <f64>count;
        let dash = seg * 0.56;
        for (let i = 0; i < count; i++) {
            let s0 = a0 + seg * <f64>i;
            let s1 = s0 + dash;
            let steps = 4;
            let k = 0;
            while (k < steps) {
                let aa = s0 + (s1 - s0) * (<f64>k / <f64>steps);
                let ab = s0 + (s1 - s0) * (<f64>(k + 1) / <f64>steps);
                this.addLine(renderer, cx + Math.cos(aa) * r, cy + Math.sin(aa) * r, cx + Math.cos(ab) * r, cy + Math.sin(ab) * r, thickness, color);
                k += 1;
            }
        }
    }

    private drawSwapIcon(renderer: Renderer, cx: f64, cy: f64, s: f64, col: Color): void {
        let a = s * 0.5;
        this.drawLine(renderer, cx - a, cy - a * 0.45, cx + a * 0.75, cy - a * 0.45, 1.8, col);
        this.drawChevron(renderer, cx + a * 0.95, cy - a * 0.45, a * 0.45, col, 1.8);
        this.drawLine(renderer, cx + a, cy + a * 0.45, cx - a * 0.75, cy + a * 0.45, 1.8, col);
        this.drawChevron(renderer, cx - a * 0.95, cy + a * 0.45, -a * 0.45, col, 1.8);
    }

    // Generous measured side breathing room for every interactive label.
    private buttonMaxW(w: f64, h: f64): f64 {
        let side = w * 0.10;
        let byH = h * 0.22;
        if (side < byH) { side = byH; }
        if (side < 14.0) { side = 14.0; }
        let mw = w - side * 2.0;
        if (mw < 32.0) { mw = w - 16.0; }
        return mw;
    }

    // Reset the scratch control spec before configuring a drawControl call.
    private prepControl(style: i32): ControlSpec {
        let s = this.ctrl;
        s.label = null;
        s.subLabel = null;
        s.text = "";
        s.subText = "";
        s.style = style;
        s.icon = CTRL_ICON_NONE;
        s.enabled = true;
        s.pulse = false;
        s.hover = 0.0;
        s.done = false;
        s.streak = 0;
        s.daily = false;
        s.selected = false;
        s.muted = false;
        s.tone = 0;
        s.radius = -1.0;
        s.lift = -1.0;
        s.circle = false;
        s.indicator = 0;
        s.iconOnly = false;
        return s;
    }

    // Optical top edge for a scaled label whose ink centre must land on cy.
    private vCenterTopScaled(lbl: Label, cy: f64, scale: f64): f64 {
        return cy - lbl.th * (0.5 + scale * (lbl.vc - 0.5));
    }

    // Shared icon geometry for text+icon controls and icon-only plates.
    private drawControlIcon(renderer: Renderer, icon: i32, cx: f64, cy: f64, h: f64, col: Color): void {
        if (icon == CTRL_ICON_CHECK) {
            let cs = clampD(h * 0.22, 8.0, 16.0);
            this.drawCheck(renderer, cx, cy, cs * 0.42, col);
        } else if (icon == CTRL_ICON_SPEAKER || icon == CTRL_ICON_SPEAKER_OFF) {
            let isz = clampD(h * 0.42, 12.0, 20.0);
            this.drawSpeaker(renderer, cx - isz * 0.06, cy, isz, col, icon == CTRL_ICON_SPEAKER_OFF, 1.55);
        } else if (icon == CTRL_ICON_CHEVRON_LEFT) {
            let chs = clampD(h * 0.10, 5.0, 9.5);
            let th = clampD(h * 0.028, 1.6, 2.3);
            this.drawChevron(renderer, cx, cy, chs, col, th);
        } else if (icon == CTRL_ICON_CHEVRON_RIGHT) {
            let chs2 = clampD(h * 0.10, 5.0, 9.5);
            let th2 = clampD(h * 0.028, 1.6, 2.3);
            this.drawChevron(renderer, cx, cy, -chs2, col, th2);
        } else if (icon == CTRL_ICON_X) {
            let xr = h * 0.17;
            let th3 = clampD(h * 0.055, 1.6, 2.4);
            this.drawLine(renderer, cx - xr, cy - xr, cx + xr, cy + xr, th3, col);
            this.drawLine(renderer, cx - xr, cy + xr, cx + xr, cy - xr, th3, col);
        } else if (icon == CTRL_ICON_SWAP) {
            let sws = clampD(h * 0.18, 9.0, 22.0);
            this.drawSwapIcon(renderer, cx - sws * 0.044, cy, sws, col);
        } else if (icon == CTRL_ICON_PAUSE) {
            let barW = this.portrait ? 8.0 : (this.compact ? 7.4 : 5.0);
            let barH = this.portrait ? 30.0 : (this.compact ? 25.0 : 19.0);
            let barGap = this.portrait ? 10.0 : (this.compact ? 8.6 : 6.0);
            this.fillRound(renderer, cx - barGap - barW, cy - barH * 0.5, barW, barH, barW * 0.30, col);
            this.fillRound(renderer, cx + barGap, cy - barH * 0.5, barW, barH, barW * 0.30, col);
        }
    }

    // Single source of truth for every button-like control: plate, hover lift,
    // pulse, icon/subline grouping and measured optical text centring.
    private drawControl(renderer: Renderer, rect: Rect, spec: ControlSpec): void {
        let style = spec.style;
        let enabled = spec.enabled;
        let hov = enabled ? clampD(spec.hover, 0.0, 1.0) : 0.0;
        let defLift = style == CTRL_GHOST ? 1.2 : (style == CTRL_TAB ? 1.4 : 1.8);
        let liftBy = spec.lift >= 0.0 ? spec.lift : defLift;
        let lift = enabled ? liftBy * hov : 0.0;
        let x = rect.x;
        let y = rect.y - lift;
        let w = rect.w;
        let h = rect.h;
        let cx = x + w * 0.5;
        let cy = y + h * 0.5;
        let isCircle = spec.circle;
        let defR = style == CTRL_GHOST ? clampD(h * 0.22, 4.0, 8.0) : (style == CTRL_TAB ? 4.0 : clampD(h * 0.085, 3.0, 6.0));
        let r = spec.radius >= 0.0 ? spec.radius : defR;
        if (isCircle) { r = Math.min(w, h) * 0.5; }
        let isPrimary = style == CTRL_PRIMARY && enabled;
        let maxW = this.buttonMaxW(w, h);

        // ---- plate
        if (isPrimary) {
            this.fillRound(renderer, x, y + 4.0, w, h, r, Color.rgba(0, 0, 0, clampA(58.0 + 24.0 * hov)));
            this.fillRoundGradStops(renderer, x, y, w, h, r, [
                GradientStop(0.0, Color.rgba(242, 223, 184, 255)),
                GradientStop(0.46, Color.rgba(228, 202, 154, 255)),
                GradientStop(0.80, Color.rgba(210, 176, 120, 255)),
                GradientStop(1.0, Color.rgba(186, 148, 92, 255)),
            ]);
            let sh = h * 0.42;
            this.fillRoundGradStops(renderer, x + 1.5, y + 1.5, w - 3.0, sh, Math.max(1.0, r - 1.0), [
                GradientStop(0.0, Color.rgba(255, 238, 194, clampA(44.0 + 20.0 * hov))),
                GradientStop(1.0, Color.rgba(255, 238, 194, 0)),
            ]);
            if (spec.pulse) {
                let ph = this.fTime * 0.20 + x * 0.0037;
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
            this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r, 1.15, Color.rgba(252, 232, 188, 196));
            this.strokeRound(renderer, x + 3.8, y + 3.8, w - 7.6, h - 7.6, Math.max(1.0, r - 2.2), 1.0, Color.rgba(86, 56, 24, clampA(72.0 + 26.0 * hov)));
            if (hov > 0.01) {
                this.strokeRound(renderer, x - 2.2, y - 2.2, w + 4.4, h + 4.4, r + 2.0, 1.1, Color.rgba(255, 240, 200, clampA(118.0 * hov)));
            }
        } else if (style == CTRL_GHOST) {
            if (!enabled) {
                this.fillRound(renderer, x, y + 2.5, w, h, r, Color.rgba(0, 0, 0, 38));
                this.fillRoundGradStops(renderer, x, y, w, h, r, [
                    GradientStop(0.0, Color.rgba(18, 15, 13, 176)),
                    GradientStop(1.0, Color.rgba(9, 8, 7, 190)),
                ]);
                this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r, 1.05, Color.rgba(200, 186, 164, 44));
            } else if (isCircle) {
                this.fillRound(renderer, x, y + 2.0, w, h, r, Color.rgba(0, 0, 0, 54));
                this.fillRound(renderer, x, y, w, h, r, Color.rgba(19, 15, 12, clampA(196.0 + 36.0 * hov)));
                if (hov > 0.01) {
                    this.fillCircle(renderer, cx, cy, Math.max(1.0, r - 1.5), Color.rgba(240, 204, 142, clampA(18.0 * hov)));
                }
                this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r, 1.15, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(126.0 + 90.0 * hov)));
            } else {
                this.fillRound(renderer, x, y + 2.5, w, h, r, Color.rgba(0, 0, 0, 46));
                this.fillRoundGradStops(renderer, x, y, w, h, r, [
                    GradientStop(0.0, Color.rgba(32, 26, 20, clampA(206.0 + 20.0 * hov))),
                    GradientStop(1.0, Color.rgba(12, 10, 8, clampA(220.0 + 14.0 * hov))),
                ]);
                if (hov > 0.01) {
                    this.fillRound(renderer, x + 1.0, y + 1.0, w - 2.0, h - 2.0, Math.max(1.0, r - 1.0), Color.rgba(240, 204, 142, clampA(15.0 * hov)));
                }
                this.fillRoundGradStops(renderer, x + 1.0, y + 1.0, w - 2.0, h * 0.42, Math.max(1.0, r - 1.0), [
                    GradientStop(0.0, Color.rgba(255, 236, 198, 14)),
                    GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
                ]);
                let edgeA = 112.0 + 88.0 * hov;
                if (spec.tone == 1) { edgeA = spec.muted ? 62.0 + 44.0 * hov : 100.0 + 84.0 * hov; }
                this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(edgeA)));
                this.strokeRound(renderer, x + 3.0, y + 3.0, w - 6.0, h - 6.0, Math.max(1.0, r - 2.0), 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 16));
            }
        } else if (style == CTRL_TAB) {
            this.fillRound(renderer, x, y + 2.5, w, h, r, Color.rgba(0, 0, 0, 46));
            if (spec.selected) {
                this.fillRoundGradStops(renderer, x, y, w, h, r, [
                    GradientStop(0.0, Color.rgba(62, 47, 28, 226)),
                    GradientStop(1.0, Color.rgba(26, 19, 12, 234)),
                ]);
            } else {
                this.fillRoundGradStops(renderer, x, y, w, h, r, [
                    GradientStop(0.0, Color.rgba(28, 23, 18, clampA(188.0 + 26.0 * hov))),
                    GradientStop(1.0, Color.rgba(12, 10, 8, clampA(202.0 + 18.0 * hov))),
                ]);
                if (hov > 0.01) {
                    this.fillRound(renderer, x + 1.0, y + 1.0, w - 2.0, h - 2.0, Math.max(1.0, r - 1.0), Color.rgba(240, 204, 142, clampA(14.0 * hov)));
                }
            }
            this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r, spec.selected ? 1.4 : 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, spec.selected ? 212 : clampA(92.0 + 62.0 * hov)));
        } else {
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
        }

        // ---- text / icon palette
        let txt = Color.rgb(242, 232, 214);
        let subCol = Color.rgb(216, 195, 154);
        let iconCol = Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B);
        let icon = spec.icon;
        if (isPrimary) {
            txt = Color.rgb(34, 23, 11);
            subCol = Color.rgba(64, 44, 20, 220);
            iconCol = Color.rgba(52, 36, 18, 176);
        } else if (style == CTRL_GHOST) {
            if (!enabled) {
                txt = Color.rgba(214, 202, 182, 122);
                subCol = txt;
                iconCol = Color.rgba(200, 186, 164, 76);
            } else if (spec.tone == 1) {
                txt = spec.muted ? Color.rgba(220, 208, 190, 170) : Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B);
                subCol = txt;
                if (spec.muted) { iconCol = Color.rgba(206, 192, 168, 160); }
                else { iconCol = hov > 0.05 ? Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B) : Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B); }
            } else {
                txt = hov > 0.05 ? Color.rgb(255, 244, 222) : Color.rgb(238, 216, 176);
                subCol = txt;
                iconCol = hov > 0.05 ? Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B) : Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B);
                if (icon == CTRL_ICON_PAUSE || icon == CTRL_ICON_X) {
                    iconCol = hov > 0.05 ? Color.rgb(255, 242, 220) : Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B);
                }
            }
        } else if (style == CTRL_TAB) {
            if (spec.selected) { txt = Color.rgb(255, 240, 208); }
            else { txt = Color.rgba(236, 224, 204, clampA(222.0 + 30.0 * hov)); }
            subCol = txt;
            iconCol = txt;
        } else {
            if (enabled) { txt = hov > 0.05 ? Color.rgb(255, 242, 220) : Color.rgb(242, 232, 214); }
            else { txt = Color.rgba(214, 202, 182, 122); }
            if (spec.done) { subCol = Color.rgba(232, 206, 156, 232); }
            else if (enabled) { subCol = Color.rgb(216, 195, 154); }
            else { subCol = Color.rgba(214, 202, 182, 122); }
            if (enabled) { iconCol = hov > 0.05 ? Color.rgb(255, 242, 220) : Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B); }
            else { iconCol = Color.rgba(200, 186, 164, 76); }
        }

        // ---- selected tab indicator
        if (style == CTRL_TAB && spec.selected && spec.indicator > 0) {
            let indW = w * 0.34;
            if (indW > 120.0) { indW = 120.0; }
            let ix0 = cx - indW * 0.5;
            let iy = spec.indicator == 1 ? (y + h - 4.4) : (y + h + (this.compact ? 4.4 : 3.6));
            this.fillRoundGradHStops(renderer, ix0, iy, indW, 2.0, 1.0, [
                GradientStop(0.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
                GradientStop(0.5, Color.rgba(255, 232, 178, 238)),
                GradientStop(1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
            ]);
            this.drawDiamond(renderer, cx, iy + 1.0, 3.0, 3.0, Color.rgba(255, 240, 204, 228));
        }

        // ---- measured content layout
        let ml = spec.label;
        let sl = spec.subLabel;
        let hasSub = false;
        let subStr = "";
        if (ml != null && sl != null && !spec.iconOnly) {
            if (spec.daily) {
                if (spec.done) {
                    subStr = spec.streak > 1 ? "DONE · " + spec.streak.toString() + "-DAY STREAK" : "DONE TODAY";
                } else {
                    subStr = "READY · PLAY TODAY";
                }
            } else {
                subStr = spec.subText;
            }
            if (subStr != "") {
                sl.set(subStr);
                hasSub = true;
            }
        }
        if (ml != null && !spec.iconOnly) {
            ml.set(spec.text);
            let iw = 0.0;
            let ig = 0.0;
            if (icon == CTRL_ICON_SPEAKER || icon == CTRL_ICON_SPEAKER_OFF) {
                let isz = clampD(h * 0.42, 12.0, 20.0);
                iw = isz * 1.56;
                ig = clampD(h * 0.20, 7.0, 11.0);
            } else if (icon == CTRL_ICON_CHEVRON_LEFT || icon == CTRL_ICON_CHEVRON_RIGHT) {
                let chs = clampD(h * 0.10, 5.0, 9.5);
                iw = chs * 1.30;
                ig = chs * 1.65;
            } else if (icon == CTRL_ICON_SWAP) {
                let sws = clampD(h * 0.18, 9.0, 22.0);
                iw = sws * 1.12;
                ig = clampD(h * 0.10, 6.0, 12.0);
            } else if (icon == CTRL_ICON_CHECK) {
                let cs = clampD(h * 0.22, 8.0, 16.0);
                iw = cs;
                ig = cs * 0.45;
            }
            let textMax = maxW - iw - ig;
            if (textMax < 18.0) { textMax = 18.0; }
            let sM = this.fitScale(ml, textMax);
            let mtw = ml.tw * sM;
            let vthM = ml.th * sM;

            let sS = 1.0;
            let checkR = 0.0;
            let checkW = 0.0;
            let cgap = 0.0;
            if (hasSub && sl != null) {
                let subAvail = maxW;
                if (spec.done) {
                    let cr0 = clampD(sl.th * 0.22, 3.5, 6.5);
                    subAvail = maxW - cr0 * 3.0;
                    if (subAvail < 24.0) { subAvail = 24.0; }
                }
                sS = this.fitScale(sl, subAvail);
                if (spec.done) {
                    checkR = clampD(sl.th * sS * 0.22, 3.2, 6.5);
                    checkW = checkR * 1.9;
                    cgap = checkR * 1.1;
                }
            }

            let mainY = this.vCenterTopScaled(ml, cy, sM);
            let mainCy = cy;
            let subY = cy;
            let subCy = cy;
            if (hasSub && sl != null) {
                // Keep the primary caption on the exact same optical centre as
                // sibling controls; hang the state line beneath it instead of
                // lifting the whole label block above the row baseline.
                let vthS = sl.th * sS;
                let lineGap = clampD(h * 0.030, 2.0, 4.5);
                subCy = cy + vthM * 0.5 + lineGap + vthS * 0.5;
                subY = this.vCenterTopScaled(sl, subCy, sS);
            }

            if (icon != CTRL_ICON_NONE) {
                let groupW = iw + ig + mtw;
                let startX = cx - groupW * 0.5;
                this.drawControlIcon(renderer, icon, startX + iw * 0.5, mainCy, h, iconCol);
                this.drawLabel(renderer, ml, startX + iw + ig + mtw * 0.5, mainY, txt, 1, 1.0, sM, false);
            } else {
                this.drawLabel(renderer, ml, cx, mainY, txt, 1, 1.0, sM, false);
                if (isPrimary && w > 190.0 && mtw + 84.0 < w) {
                    let off = mtw * 0.5 + 19.0;
                    this.drawDiamond(renderer, cx - off, mainCy, 2.7, 2.7, Color.rgba(92, 62, 28, 132));
                    this.drawDiamond(renderer, cx + off, mainCy, 2.7, 2.7, Color.rgba(92, 62, 28, 132));
                }
            }

            if (hasSub && sl != null) {
                let stw = sl.tw * sS;
                if (spec.done) {
                    let gw = checkW + cgap + stw;
                    let sx0 = cx - gw * 0.5;
                    this.drawCheck(renderer, sx0 + checkW * 0.5, subCy, checkR, subCol);
                    this.drawLabel(renderer, sl, sx0 + checkW + cgap + stw * 0.5, subY, subCol, 1, 1.0, sS, false);
                } else {
                    this.drawLabel(renderer, sl, cx, subY, subCol, 1, 1.0, sS, false);
                }
            }
        } else if (icon != CTRL_ICON_NONE) {
            this.drawControlIcon(renderer, icon, cx, cy, h, iconCol);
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

    // Lower/front half of an ellipse (from the left equator through the bottom
    // to the right equator). Used as the front lip mask of the veil drain well.
    private fillEllipseFront(renderer: Renderer, cx: f64, cy: f64, rx: f64, ry: f64, color: Color): void {
        if (rx <= 0.0 || ry <= 0.0) { return; }
        let fx: f32 = <f32>cx;
        let fy: f32 = <f32>cy;
        let frx: f32 = <f32>rx;
        let fry: f32 = <f32>ry;
        let kx: f32 = frx * 0.5522847498;
        let ky: f32 = fry * 0.5522847498;
        let p = new Path();
        p.moveTo(Vector.xy(fx - frx, fy));
        p.cubicTo(Vector.xy(fx - frx, fy + ky), Vector.xy(fx - kx, fy + fry), Vector.xy(fx, fy + fry));
        p.cubicTo(Vector.xy(fx + kx, fy + fry), Vector.xy(fx + frx, fy + ky), Vector.xy(fx + frx, fy));
        p.close();
        this.paintFill.gradient = null;
        this.paintFill.blendMode = BlendMode.srcOver;
        this.paintFill.color = color;
        renderer.drawPath(p, this.paintFill);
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
        // Standardized dark-glass ghost plate with a warm hairline and chevron.
        let sp = this.prepControl(CTRL_GHOST);
        sp.label = this.lblBack;
        sp.text = "BACK";
        sp.icon = CTRL_ICON_CHEVRON_LEFT;
        sp.hover = hov;
        this.drawControl(renderer, rect, sp);
    }

    // Per-chapter atmospheric landmark motif for room plates / level cards.
    private drawChapterMotif(renderer: Renderer, ch: i32, x: f64, y: f64, w: f64, h: f64, cr: i32, cg: i32, cb: i32, alpha: i32): void {
        if (w < 16.0 || h < 16.0 || alpha <= 2) { return; }
        let a = clampA(<f64>alpha);
        let line = Color.rgba(cr, cg, cb, a);
        let fill = Color.rgba(cr, cg, cb, clampA(<f64>a * 0.30));
        let cx = x + w * 0.5;
        let cy = y + h * 0.5;
        let u = (w < h ? w : h) * 0.5;
        if (ch == 0) {
            // Fireplace mantel + flame
            this.fillRound(renderer, cx - u * 0.55, cy - u * 0.48, u * 1.10, u * 0.16, 2.0, fill);
            this.fillRound(renderer, cx - u * 0.40, cy - u * 0.30, u * 0.20, u * 0.78, 1.5, fill);
            this.fillRound(renderer, cx + u * 0.20, cy - u * 0.30, u * 0.20, u * 0.78, 1.5, fill);
            this.drawDiamond(renderer, cx, cy + u * 0.08, u * 0.15, u * 0.28, line);
        } else if (ch == 1) {
            // Conservatory glasshouse + fronds
            this.drawArc(renderer, cx, cy + u * 0.36, u * 0.52, 1.5, line, 3.14159, 6.28318, 18);
            this.drawLine(renderer, cx - u * 0.52, cy + u * 0.36, cx - u * 0.52, cy + u * 0.62, 1.4, line);
            this.drawLine(renderer, cx + u * 0.52, cy + u * 0.36, cx + u * 0.52, cy + u * 0.62, 1.4, line);
            this.drawLine(renderer, cx, cy - u * 0.16, cx, cy + u * 0.60, 1.2, line);
            for (let k = 0; k < 4; k++) {
                let aa = -0.65 + <f64>k * 0.42;
                this.drawLine(renderer, cx, cy + u * 0.44, cx + Math.cos(aa) * u * 0.58, cy + u * 0.44 - Math.sin(aa + 0.9) * u * 0.46, 1.1, line);
                this.drawLine(renderer, cx, cy + u * 0.44, cx - Math.cos(aa) * u * 0.58, cy + u * 0.44 - Math.sin(aa + 0.9) * u * 0.46, 1.1, line);
            }
        } else if (ch == 2) {
            // Library shelves
            for (let r = 0; r < 3; r++) {
                let sy = cy - u * 0.50 + <f64>r * u * 0.42;
                this.drawLine(renderer, cx - u * 0.62, sy + u * 0.24, cx + u * 0.62, sy + u * 0.24, 1.3, line);
                for (let b = 0; b < 5; b++) {
                    let bx = cx - u * 0.54 + <f64>b * u * 0.24;
                    let bh = u * (0.16 + <f64>((b + r) % 3) * 0.035);
                    this.fillRound(renderer, bx, sy + u * 0.24 - bh, u * 0.14, bh, 1.0, fill);
                }
            }
        } else if (ch == 3) {
            // Ballroom chandelier + sparkles
            this.drawArc(renderer, cx, cy - u * 0.22, u * 0.48, 1.5, line, 0.25, 2.89, 18);
            this.drawLine(renderer, cx, cy - u * 0.66, cx, cy - u * 0.18, 1.3, line);
            for (let k = 0; k < 5; k++) {
                let dx = cx + (<f64>k - 2.0) * u * 0.22;
                let dy = cy - u * 0.02 + Math.abs(<f64>k - 2.0) * u * 0.07;
                this.drawLine(renderer, dx, dy, dx, dy + u * 0.22, 1.1, line);
                this.drawDiamond(renderer, dx, dy + u * 0.28, u * 0.06, u * 0.10, line);
            }
            this.drawDiamond(renderer, cx + u * 0.70, cy - u * 0.42, u * 0.05, u * 0.08, line);
            this.drawDiamond(renderer, cx - u * 0.72, cy - u * 0.18, u * 0.04, u * 0.07, line);
        } else if (ch == 4) {
            // Chapel lancet arch + altar
            this.drawArc(renderer, cx, cy - u * 0.02, u * 0.40, 1.5, line, 3.14159, 6.28318, 18);
            this.drawLine(renderer, cx - u * 0.40, cy - u * 0.02, cx - u * 0.40, cy + u * 0.58, 1.4, line);
            this.drawLine(renderer, cx + u * 0.40, cy - u * 0.02, cx + u * 0.40, cy + u * 0.58, 1.4, line);
            this.drawLine(renderer, cx, cy - u * 0.38, cx, cy + u * 0.16, 1.3, line);
            this.drawLine(renderer, cx - u * 0.16, cy - u * 0.20, cx + u * 0.16, cy - u * 0.20, 1.3, line);
            this.fillRound(renderer, cx - u * 0.58, cy + u * 0.46, u * 1.16, u * 0.12, 2.0, fill);
        } else if (ch == 5) {
            // Nursery paper moon + rocking horse curve
            this.drawArc(renderer, cx - u * 0.10, cy - u * 0.18, u * 0.40, 1.5, line, 1.0, 5.2, 20);
            this.drawArc(renderer, cx - u * 0.02, cy - u * 0.18, u * 0.30, 5.0, fill, 1.0, 5.2, 20);
            this.drawArc(renderer, cx, cy + u * 0.42, u * 0.56, 1.5, line, 0.35, 2.78, 18);
            this.drawLine(renderer, cx - u * 0.34, cy + u * 0.22, cx + u * 0.20, cy + u * 0.22, 1.2, line);
            this.drawDiamond(renderer, cx + u * 0.66, cy - u * 0.46, u * 0.05, u * 0.08, line);
        } else if (ch == 6) {
            // Observatory telescope + orbit rings
            this.strokeCircle(renderer, cx, cy + u * 0.06, u * 0.42, 1.2, line);
            this.drawArc(renderer, cx, cy + u * 0.06, u * 0.62, 1.1, line, 0.5, 2.3, 16);
            this.drawLine(renderer, cx - u * 0.40, cy + u * 0.42, cx + u * 0.36, cy - u * 0.30, 3.0, fill);
            this.drawLine(renderer, cx - u * 0.40, cy + u * 0.42, cx + u * 0.36, cy - u * 0.30, 1.5, line);
            this.drawDiamond(renderer, cx + u * 0.52, cy - u * 0.40, u * 0.06, u * 0.10, line);
        } else if (ch == 7) {
            // Parlor oval mirror + tea table
            this.strokeEllipse(renderer, cx, cy - u * 0.16, u * 0.30, u * 0.42, 1.5, line);
            this.strokeEllipse(renderer, cx, cy - u * 0.16, u * 0.21, u * 0.32, 1.0, line);
            this.strokeEllipse(renderer, cx, cy + u * 0.46, u * 0.46, u * 0.14, 1.4, line);
            this.drawLine(renderer, cx, cy + u * 0.58, cx, cy + u * 0.72, 1.2, line);
        } else if (ch == 8) {
            // Cellar barrel arches + droplets
            this.drawArc(renderer, cx, cy + u * 0.20, u * 0.48, 1.5, line, 3.14159, 6.28318, 18);
            this.drawLine(renderer, cx - u * 0.48, cy + u * 0.20, cx - u * 0.48, cy + u * 0.58, 1.4, line);
            this.drawLine(renderer, cx + u * 0.48, cy + u * 0.20, cx + u * 0.48, cy + u * 0.58, 1.4, line);
            this.drawLine(renderer, cx - u * 0.42, cy + u * 0.34, cx + u * 0.42, cy + u * 0.34, 1.1, line);
            this.drawLine(renderer, cx - u * 0.42, cy + u * 0.48, cx + u * 0.42, cy + u * 0.48, 1.1, line);
            this.drawDiamond(renderer, cx - u * 0.26, cy - u * 0.34, u * 0.05, u * 0.10, line);
            this.drawDiamond(renderer, cx + u * 0.22, cy - u * 0.22, u * 0.04, u * 0.08, line);
        } else if (ch == 9) {
            // Gallery staggered frames
            this.strokeRound(renderer, cx - u * 0.62, cy - u * 0.46, u * 0.58, u * 0.44, 2.0, 1.4, line);
            this.strokeRound(renderer, cx + u * 0.02, cy - u * 0.30, u * 0.48, u * 0.58, 2.0, 1.4, line);
            this.strokeRound(renderer, cx - u * 0.42, cy + u * 0.10, u * 0.40, u * 0.42, 2.0, 1.2, line);
            this.drawDiamond(renderer, cx - u * 0.33, cy - u * 0.24, u * 0.10, u * 0.14, line);
        } else if (ch == 10) {
            // Bell tower: arch + bell silhouette
            this.drawLine(renderer, cx - u * 0.42, cy + u * 0.62, cx - u * 0.42, cy - u * 0.30, 1.4, line);
            this.drawLine(renderer, cx + u * 0.42, cy + u * 0.62, cx + u * 0.42, cy - u * 0.30, 1.4, line);
            this.drawArc(renderer, cx, cy - u * 0.30, u * 0.42, 1.4, line, 3.14159, 6.28318, 16);
            this.fillEllipse(renderer, cx, cy + u * 0.04, u * 0.26, u * 0.24, fill);
            this.drawArc(renderer, cx, cy + u * 0.04, u * 0.26, 1.4, line, 3.14159, 6.28318, 16);
            this.drawLine(renderer, cx - u * 0.26, cy + u * 0.04, cx - u * 0.34, cy + u * 0.28, 1.3, line);
            this.drawLine(renderer, cx + u * 0.26, cy + u * 0.04, cx + u * 0.34, cy + u * 0.28, 1.3, line);
            this.drawLine(renderer, cx, cy + u * 0.28, cx, cy + u * 0.38, 1.2, line);
            this.drawDiamond(renderer, cx, cy + u * 0.42, u * 0.05, u * 0.08, line);
        } else {
            // Hollow Hour: clock face + toll ripples
            this.strokeCircle(renderer, cx, cy, u * 0.40, 1.5, line);
            this.drawLine(renderer, cx, cy, cx + u * 0.22, cy - u * 0.20, 1.4, line);
            this.drawLine(renderer, cx, cy, cx - u * 0.06, cy - u * 0.30, 1.2, line);
            this.dashedArc(renderer, cx, cy, u * 0.60, 1.1, line, 0.0, 6.2831853, 12);
            this.dashedArc(renderer, cx, cy, u * 0.78, 1.0, line, 0.0, 6.2831853, 16);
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

        // Chapter II (The Conservatory) gets its own silhouettes so the
        // glasshouse row reads as five distinct plates rather than recolored
        // repeats of Chapter I; the bell-jar slot already has its own variant.
        if (ch == 1) {
            let handledPhoto = true;
            if (slot == 0) {
                // Fernlight Apparition: pale wisp rising from a fan of ferns
                this.glowCircle(renderer, cx, cy - s * 0.04, s * 0.36, aR, aG, aB, 92);
                this.fillEllipse(renderer, cx, cy + s * 0.29, s * 0.33, s * 0.07, Color.rgba(tR, tG, tB, 210));
                for (let i = 0; i < 7; i++) {
                    let ang = -1.35 + <f64>i * 0.45;
                    let flen = s * (0.30 + <f64>((i * 3) % 3) * 0.025);
                    let ex = cx + Math.sin(ang) * flen;
                    let ey = cy + s * 0.28 - Math.cos(ang) * flen;
                    this.drawLine(renderer, cx, cy + s * 0.28, ex, ey, s * 0.014, Color.rgba(aR, aG, aB, 200));
                    for (let j = 1; j <= 3; j++) {
                        let f = <f64>j / 3.0;
                        let px2 = cx + (ex - cx) * f;
                        let py2 = cy + s * 0.28 + (ey - (cy + s * 0.28)) * f;
                        let lr = Math.sin(f * 1.8) * s * 0.085 + s * 0.025;
                        this.fillEllipse(renderer, px2 - Math.cos(ang) * lr, py2 + Math.sin(ang) * lr * 0.9, s * 0.052, s * 0.018, Color.rgba(aR, aG, aB, 185));
                        this.fillEllipse(renderer, px2 + Math.cos(ang) * lr, py2 - Math.sin(ang) * lr * 0.9, s * 0.052, s * 0.018, Color.rgba(aR, aG, aB, 185));
                    }
                }
                this.glowCircle(renderer, cx, cy - s * 0.06, s * 0.16, 244, 250, 226, 160);
                this.fillEllipse(renderer, cx, cy - s * 0.06, s * 0.052, s * 0.150, Color.rgba(244, 249, 232, 210));
                this.fillCircle(renderer, cx, cy - s * 0.19, s * 0.047, Color.rgba(252, 252, 242, 235));
                this.fillEllipse(renderer, cx - s * 0.10, cy + s * 0.05, s * 0.05, s * 0.018, Color.rgba(255, 250, 232, 150));
                this.fillEllipse(renderer, cx + s * 0.11, cy - s * 0.01, s * 0.04, s * 0.015, Color.rgba(255, 250, 232, 130));
            } else if (slot == 2) {
                // Mist Among the Palms: fronds over drifting glasshouse mist
                this.glowCircle(renderer, cx, cy - s * 0.02, s * 0.36, aR, aG, aB, 86);
                this.fillEllipse(renderer, cx - s * 0.04, cy + s * 0.25, s * 0.36, s * 0.07, Color.rgba(220, 238, 226, 75));
                this.fillEllipse(renderer, cx + s * 0.12, cy + s * 0.16, s * 0.25, s * 0.045, Color.rgba(232, 244, 234, 48));
                this.fillEllipse(renderer, cx - s * 0.18, cy + s * 0.11, s * 0.20, s * 0.040, Color.rgba(232, 244, 234, 40));
                this.drawLine(renderer, cx - s * 0.20, cy + s * 0.34, cx - s * 0.25, cy - s * 0.02, s * 0.030, Color.rgba(aR, aG, aB, 215));
                this.drawLine(renderer, cx - s * 0.25, cy - s * 0.02, cx - s * 0.10, cy - s * 0.26, s * 0.024, Color.rgba(aR, aG, aB, 205));
                this.drawLine(renderer, cx - s * 0.04, cy + s * 0.32, cx - s * 0.02, cy - s * 0.08, s * 0.026, Color.rgba(aR, aG, aB, 185));
                let crownX = cx - s * 0.10;
                let crownY = cy - s * 0.27;
                for (let i = 0; i < 5; i++) {
                    let ang = -2.55 + <f64>i * 0.72;
                    let ex = crownX + Math.cos(ang) * s * 0.33;
                    let ey = crownY + Math.sin(ang) * s * 0.24 + s * 0.08;
                    this.drawLine(renderer, crownX, crownY, ex, ey, s * 0.020, Color.rgba(aR, aG, aB, 205));
                    for (let j = 1; j <= 3; j++) {
                        let f = <f64>j / 3.0;
                        let px2 = crownX + (ex - crownX) * f;
                        let py2 = crownY + (ey - crownY) * f;
                        this.fillEllipse(renderer, px2, py2 + s * 0.020, s * 0.075 * (1.2 - f * 0.4), s * 0.018, Color.rgba(aR, aG, aB, 190));
                        this.fillEllipse(renderer, px2, py2 - s * 0.015, s * 0.060 * (1.2 - f * 0.4), s * 0.016, Color.rgba(230, 242, 220, 140));
                    }
                }
                this.glowCircle(renderer, cx + s * 0.10, cy + s * 0.02, s * 0.14, 240, 248, 234, 125);
                this.fillEllipse(renderer, cx + s * 0.10, cy + s * 0.05, s * 0.042, s * 0.115, Color.rgba(246, 250, 238, 190));
                this.fillCircle(renderer, cx + s * 0.10, cy - s * 0.07, s * 0.038, Color.rgba(252, 252, 242, 215));
            } else if (slot == 3) {
                // Orchid in Mourning: drooping bloom over a dark memorial urn
                this.glowCircle(renderer, cx, cy - s * 0.04, s * 0.34, aR, aG, aB, 82);
                this.fillEllipse(renderer, cx, cy + s * 0.31, s * 0.30, s * 0.055, Color.rgba(tR, tG, tB, 215));
                this.fillRound(renderer, cx - s * 0.11, cy + s * 0.18, s * 0.22, s * 0.10, s * 0.035, Color.rgba(244, 236, 220, 225));
                this.fillEllipse(renderer, cx, cy + s * 0.18, s * 0.12, s * 0.03, Color.rgba(aR, aG, aB, 210));
                this.fillRound(renderer, cx - s * 0.02, cy + s * 0.18, s * 0.04, s * 0.12, s * 0.015, Color.rgba(244, 236, 220, 225));
                this.fillEllipse(renderer, cx, cy + s * 0.30, s * 0.11, s * 0.028, Color.rgba(244, 236, 220, 225));
                this.drawLine(renderer, cx, cy + s * 0.18, cx + s * 0.04, cy - s * 0.04, s * 0.020, Color.rgba(176, 222, 186, 220));
                this.fillEllipse(renderer, cx - s * 0.16, cy + s * 0.10, s * 0.14, s * 0.045, Color.rgba(aR, aG, aB, 190));
                this.fillEllipse(renderer, cx + s * 0.17, cy + s * 0.13, s * 0.14, s * 0.040, Color.rgba(aR, aG, aB, 170));
                let ox = cx + s * 0.04;
                let oy = cy - s * 0.08;
                this.glowCircle(renderer, ox, oy, s * 0.20, 214, 190, 238, 95);
                this.fillEllipse(renderer, ox, oy - s * 0.07, s * 0.055, s * 0.100, Color.rgba(238, 226, 246, 230));
                this.fillEllipse(renderer, ox - s * 0.10, oy - s * 0.01, s * 0.095, s * 0.048, Color.rgba(226, 210, 240, 225));
                this.fillEllipse(renderer, ox + s * 0.10, oy - s * 0.01, s * 0.095, s * 0.048, Color.rgba(226, 210, 240, 225));
                this.fillEllipse(renderer, ox - s * 0.065, oy + s * 0.085, s * 0.070, s * 0.095, Color.rgba(206, 188, 230, 220));
                this.fillEllipse(renderer, ox + s * 0.065, oy + s * 0.085, s * 0.070, s * 0.095, Color.rgba(206, 188, 230, 220));
                this.fillCircle(renderer, ox, oy + s * 0.012, s * 0.040, Color.rgb(255, 226, 164));
                this.drawDiamond(renderer, ox, oy + s * 0.022, s * 0.020, s * 0.028, Color.rgb(180, 110, 150));
                this.fillEllipse(renderer, cx + s * 0.19, cy + s * 0.10, s * 0.036, s * 0.062, Color.rgba(216, 198, 236, 190));
            } else if (slot == 4) {
                // Roots That Remember: fig tree above a luminous root spread
                this.glowCircle(renderer, cx, cy + s * 0.05, s * 0.34, aR, aG, aB, 82);
                this.fillEllipse(renderer, cx, cy + s * 0.12, s * 0.34, s * 0.055, Color.rgba(tR, tG, tB, 210));
                this.fillPoly4(renderer, cx - s * 0.075, cy + s * 0.12, cx + s * 0.075, cy + s * 0.12, cx + s * 0.045, cy - s * 0.27, cx - s * 0.045, cy - s * 0.27, Color.rgba(246, 238, 220, 225));
                this.drawLine(renderer, cx, cy - s * 0.08, cx - s * 0.17, cy - s * 0.24, s * 0.024, Color.rgba(246, 238, 220, 210));
                this.drawLine(renderer, cx, cy - s * 0.02, cx + s * 0.18, cy - s * 0.18, s * 0.022, Color.rgba(246, 238, 220, 205));
                this.fillEllipse(renderer, cx - s * 0.19, cy - s * 0.24, s * 0.13, s * 0.050, Color.rgba(aR, aG, aB, 190));
                this.fillEllipse(renderer, cx + s * 0.20, cy - s * 0.18, s * 0.13, s * 0.045, Color.rgba(aR, aG, aB, 180));
                this.fillEllipse(renderer, cx, cy - s * 0.31, s * 0.15, s * 0.055, Color.rgba(aR, aG, aB, 175));
                this.drawLine(renderer, cx - s * 0.32, cy + s * 0.12, cx + s * 0.32, cy + s * 0.12, s * 0.014, Color.rgba(232, 224, 206, 120));
                for (let i = 0; i < 7; i++) {
                    let f = <f64>i / 6.0;
                    let sx2 = cx + (f - 0.5) * s * 0.09;
                    let ex = cx + (f - 0.5) * s * 0.62;
                    let ey = cy + s * (0.20 + 0.13 * Math.abs(f - 0.5) * 2.0);
                    let mx = cx + (f - 0.5) * s * 0.28;
                    let my = cy + s * 0.17;
                    this.drawLine(renderer, sx2, cy + s * 0.12, mx, my, s * 0.016, Color.rgba(aR, aG, aB, 185));
                    this.drawLine(renderer, mx, my, ex, ey, s * 0.012, Color.rgba(aR, aG, aB, 170));
                    this.drawDiamond(renderer, mx, my, s * 0.022, s * 0.026, Color.rgba(255, 238, 198, 205));
                    this.drawDiamond(renderer, ex, ey, s * 0.016, s * 0.022, Color.rgba(230, 242, 222, 185));
                }
                this.fillCircle(renderer, cx - s * 0.14, cy + s * 0.24, s * 0.022, Color.rgba(255, 238, 198, 220));
                this.fillCircle(renderer, cx + s * 0.16, cy + s * 0.21, s * 0.018, Color.rgba(230, 246, 230, 200));
            } else {
                handledPhoto = false;
            }
            if (handledPhoto) {
                this.drawArtFinish(renderer, x, y, w, h, rad, s, idx * 7 + 3, aR, aG, aB);
                return;
            }
        }

        // Chapter I slot 5 — Hands in the Dark: two spirit hands reach for a
        // planchette on a lettered talking board. Dedicated motif so the plate
        // matches its title instead of reusing the generic chalice art.
        if (idx == 4) {
            this.glowCircle(renderer, cx, cy - s * 0.02, s * 0.38, aR, aG, aB, 78);
            // Talking board: slanted dark slab with brass rim and arc of letters.
            this.fillEllipse(renderer, cx, cy + s * 0.23, s * 0.40, s * 0.16, Color.rgba(18, 15, 12, 238));
            this.fillEllipse(renderer, cx, cy + s * 0.215, s * 0.37, s * 0.14, Color.rgba(tR + 12, tG + 10, tB + 8, 245));
            this.strokeEllipse(renderer, cx, cy + s * 0.23, s * 0.40, s * 0.16, 2.0, Color.rgba(aR, aG, aB, 205));
            this.strokeEllipse(renderer, cx, cy + s * 0.225, s * 0.33, s * 0.115, 1.0, Color.rgba(aR, aG, aB, 116));
            for (let i = 0; i < 9; i++) {
                let la = 0.45 + <f64>i * 0.28;
                let lx = cx + Math.cos(la) * s * 0.29;
                let ly = cy + s * 0.225 + Math.sin(la) * s * 0.092;
                this.drawLine(renderer, lx, ly - s * 0.016, lx + s * 0.012, ly + s * 0.016, s * 0.010, Color.rgba(246, 236, 212, 180));
                if ((i % 2) == 0) {
                    this.drawLine(renderer, lx - s * 0.010, ly - s * 0.005, lx + s * 0.016, ly - s * 0.005, s * 0.008, Color.rgba(246, 236, 212, 140));
                }
            }
            // Planchette: ivory heart-shaped pointer with a glowing window.
            let px0 = cx;
            let py0 = cy + s * 0.055;
            this.glowCircle(renderer, px0, py0 + s * 0.035, s * 0.20, aR, aG, aB, 120);
            this.fillCircle(renderer, px0 - s * 0.070, py0, s * 0.082, Color.rgba(244, 236, 218, 232));
            this.fillCircle(renderer, px0 + s * 0.070, py0, s * 0.082, Color.rgba(244, 236, 218, 232));
            this.fillPoly4(renderer, px0 - s * 0.142, py0 + s * 0.035, px0 + s * 0.142, py0 + s * 0.035, px0 + s * 0.092, py0 + s * 0.175, px0 - s * 0.092, py0 + s * 0.175, Color.rgba(244, 236, 218, 232));
            this.strokeCircle(renderer, px0, py0 + s * 0.06, s * 0.042, 1.8, Color.rgba(aR, aG, aB, 220));
            this.fillCircle(renderer, px0, py0 + s * 0.06, s * 0.026, Color.rgba(210, 240, 250, 235));
            this.fillCircle(renderer, px0 - s * 0.006, py0 + s * 0.052, s * 0.010, Color.rgba(255, 252, 242, 245));
            // Left spectral hand reaching in from the dark.
            let lhC = Color.rgba(214, 230, 238, 224);
            let lhS = Color.rgba(164, 190, 206, 196);
            this.fillEllipse(renderer, cx - s * 0.32, cy + s * 0.095, s * 0.105, s * 0.070, lhS);
            this.fillEllipse(renderer, cx - s * 0.205, cy + s * 0.085, s * 0.120, s * 0.082, lhC);
            this.drawLine(renderer, cx - s * 0.155, cy + s * 0.045, cx - s * 0.055, cy + s * 0.018, s * 0.034, lhC);
            this.drawLine(renderer, cx - s * 0.145, cy + s * 0.075, cx - s * 0.038, cy + s * 0.070, s * 0.036, lhC);
            this.drawLine(renderer, cx - s * 0.155, cy + s * 0.110, cx - s * 0.060, cy + s * 0.128, s * 0.034, lhC);
            this.drawLine(renderer, cx - s * 0.185, cy + s * 0.140, cx - s * 0.115, cy + s * 0.178, s * 0.030, lhS);
            // Right spectral hand, slightly lower and reaching across.
            let rhC = Color.rgba(204, 222, 232, 218);
            let rhS = Color.rgba(154, 180, 198, 190);
            this.fillEllipse(renderer, cx + s * 0.32, cy + s * 0.140, s * 0.105, s * 0.066, rhS);
            this.fillEllipse(renderer, cx + s * 0.205, cy + s * 0.128, s * 0.118, s * 0.078, rhC);
            this.drawLine(renderer, cx + s * 0.150, cy + s * 0.086, cx + s * 0.052, cy + s * 0.082, s * 0.034, rhC);
            this.drawLine(renderer, cx + s * 0.150, cy + s * 0.120, cx + s * 0.045, cy + s * 0.134, s * 0.036, rhC);
            this.drawLine(renderer, cx + s * 0.165, cy + s * 0.154, cx + s * 0.082, cy + s * 0.184, s * 0.032, rhS);
            this.drawLine(renderer, cx + s * 0.200, cy + s * 0.170, cx + s * 0.135, cy + s * 0.212, s * 0.028, rhS);
            // Crisp spectral fingers reaching onto the planchette rim.
            let hCol = Color.rgba(234, 247, 252, 242);
            let hCol2 = Color.rgba(188, 216, 232, 218);
            this.drawLine(renderer, cx - s * 0.44, cy + s * 0.18, cx - s * 0.27, cy + s * 0.115, s * 0.095, hCol2);
            this.fillEllipse(renderer, cx - s * 0.225, cy + s * 0.10, s * 0.10, s * 0.075, hCol);
            this.drawLine(renderer, cx - s * 0.18, cy + s * 0.035, cx - s * 0.035, cy + s * 0.005, s * 0.030, hCol);
            this.drawLine(renderer, cx - s * 0.17, cy + s * 0.070, cx - s * 0.015, cy + s * 0.060, s * 0.032, hCol);
            this.drawLine(renderer, cx - s * 0.18, cy + s * 0.105, cx - s * 0.040, cy + s * 0.120, s * 0.030, hCol);
            this.drawLine(renderer, cx - s * 0.22, cy + s * 0.140, cx - s * 0.105, cy + s * 0.185, s * 0.026, hCol2);
            this.drawLine(renderer, cx - s * 0.235, cy + s * 0.060, cx - s * 0.130, cy + s * 0.005, s * 0.028, hCol2);
            this.drawLine(renderer, cx + s * 0.44, cy + s * 0.225, cx + s * 0.27, cy + s * 0.155, s * 0.095, hCol2);
            this.fillEllipse(renderer, cx + s * 0.225, cy + s * 0.145, s * 0.10, s * 0.072, hCol);
            this.drawLine(renderer, cx + s * 0.18, cy + s * 0.085, cx + s * 0.045, cy + s * 0.072, s * 0.030, hCol);
            this.drawLine(renderer, cx + s * 0.175, cy + s * 0.120, cx + s * 0.030, cy + s * 0.125, s * 0.032, hCol);
            this.drawLine(renderer, cx + s * 0.190, cy + s * 0.155, cx + s * 0.065, cy + s * 0.175, s * 0.030, hCol);
            this.drawLine(renderer, cx + s * 0.230, cy + s * 0.185, cx + s * 0.145, cy + s * 0.225, s * 0.026, hCol2);
            this.drawLine(renderer, cx + s * 0.240, cy + s * 0.105, cx + s * 0.150, cy + s * 0.045, s * 0.028, hCol2);
            // cold mist curls between the fingertips
            this.glowCircle(renderer, cx, cy + s * 0.055, s * 0.21, 214, 238, 250, 115);
            this.drawArc(renderer, cx - s * 0.04, cy + s * 0.015, s * 0.13, s * 0.014, Color.rgba(230, 244, 250, 176), 3.2, 5.0, 12);
            this.drawArtFinish(renderer, x, y, w, h, rad, s, idx * 7 + 3, aR, aG, aB);
            return;
        }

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
        let m = idx;
        if (m < 0) { m = 0; }
        let gold = Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B);
        let cream = Color.rgba(246, 238, 220, 220);
        let acc = Color.rgba(aR, aG, aB, 225);

        if (m == 0) {
            // Watch of Still Hours — pocket watch, crown and bow
            this.fillRound(renderer, cx - s * 0.034, cy - s * 0.295, s * 0.068, s * 0.064, s * 0.014, gold);
            this.strokeCircle(renderer, cx, cy - s * 0.325, s * 0.050, s * 0.018, gold);
            this.strokeCircle(renderer, cx, cy + s * 0.015, s * 0.215, s * 0.036, gold);
            this.fillCircle(renderer, cx, cy + s * 0.015, s * 0.185, Color.rgba(20, 16, 14, 210));
            this.strokeCircle(renderer, cx, cy + s * 0.015, s * 0.165, s * 0.014, acc);
            for (let i = 0; i < 12; i++) {
                let a = <f64>i * 0.5235988;
                let r0 = s * (i % 3 == 0 ? 0.130 : 0.145);
                this.drawLine(renderer, cx + Math.cos(a) * r0, cy + s * 0.015 + Math.sin(a) * r0, cx + Math.cos(a) * s * 0.158, cy + s * 0.015 + Math.sin(a) * s * 0.158, s * 0.010, gold);
            }
            this.drawLine(renderer, cx, cy + s * 0.015, cx, cy - s * 0.105, s * 0.022, cream);
            this.drawLine(renderer, cx, cy + s * 0.015, cx + s * 0.085, cy + s * 0.065, s * 0.020, cream);
            this.fillCircle(renderer, cx, cy + s * 0.015, s * 0.020, gold);
            this.glowCircle(renderer, cx, cy + s * 0.015, s * 0.18, aR, aG, aB, 55);
        } else if (m == 1) {
            // Phial of First Ectoplasm — stoppered glowing vial
            this.fillRound(renderer, cx - s * 0.060, cy - s * 0.275, s * 0.120, s * 0.095, s * 0.025, bone);
            this.fillRound(renderer, cx - s * 0.036, cy - s * 0.190, s * 0.072, s * 0.070, s * 0.015, Color.rgba(aR, aG, aB, 210));
            this.fillEllipse(renderer, cx, cy + s * 0.050, s * 0.125, s * 0.155, Color.rgba(246, 238, 220, 205));
            this.fillEllipse(renderer, cx, cy + s * 0.095, s * 0.092, s * 0.090, acc);
            this.glowCircle(renderer, cx, cy + s * 0.10, s * 0.16, aR, aG, aB, 140);
            this.fillCircle(renderer, cx - s * 0.048, cy + s * 0.045, s * 0.022, Color.rgba(255, 250, 238, 205));
        } else if (m == 2) {
            // Casket of Gathered Wisps — reliquary chest with rising mist
            this.glowCircle(renderer, cx, cy - s * 0.16, s * 0.18, aR, aG, aB, 110);
            this.drawArc(renderer, cx - s * 0.035, cy - s * 0.15, s * 0.060, s * 0.022, Color.rgba(246, 238, 220, 190), 3.45, 5.20, 12);
            this.drawArc(renderer, cx + s * 0.050, cy - s * 0.18, s * 0.050, s * 0.020, acc, 3.30, 5.05, 12);
            this.fillRound(renderer, cx - s * 0.205, cy - s * 0.020, s * 0.410, s * 0.220, s * 0.030, Color.rgba(aR, aG, aB, 180));
            this.fillRound(renderer, cx - s * 0.220, cy - s * 0.095, s * 0.440, s * 0.100, s * 0.045, bone);
            this.drawLine(renderer, cx - s * 0.195, cy + s * 0.040, cx + s * 0.195, cy + s * 0.040, s * 0.016, dk);
            this.fillCircle(renderer, cx, cy + s * 0.005, s * 0.050, gold);
            this.fillCircle(renderer, cx, cy + s * 0.005, s * 0.024, dk);
        } else if (m == 3) {
            // Brass Star Chart — rolled celestial chart with gold constellation
            this.fillRound(renderer, cx - s * 0.225, cy - s * 0.210, s * 0.450, s * 0.420, s * 0.020, Color.rgba(228, 214, 184, 225));
            this.fillRound(renderer, cx - s * 0.245, cy - s * 0.255, s * 0.490, s * 0.070, s * 0.034, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.fillRound(renderer, cx - s * 0.245, cy + s * 0.185, s * 0.490, s * 0.070, s * 0.034, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.strokeCircle(renderer, cx - s * 0.020, cy - s * 0.020, s * 0.115, s * 0.012, Color.rgba(90, 58, 20, 180));
            this.drawLine(renderer, cx - s * 0.135, cy + s * 0.085, cx - s * 0.045, cy + s * 0.010, s * 0.013, Color.rgba(90, 58, 20, 180));
            this.drawLine(renderer, cx - s * 0.045, cy + s * 0.010, cx + s * 0.055, cy + s * 0.070, s * 0.013, Color.rgba(90, 58, 20, 180));
            this.drawLine(renderer, cx - s * 0.045, cy + s * 0.010, cx + s * 0.110, cy - s * 0.070, s * 0.013, Color.rgba(90, 58, 20, 180));
            this.drawStar(renderer, cx - s * 0.135, cy + s * 0.085, s * 0.038, gold, true);
            this.drawStar(renderer, cx - s * 0.045, cy + s * 0.010, s * 0.045, gold, true);
            this.drawStar(renderer, cx + s * 0.055, cy + s * 0.070, s * 0.034, gold, true);
            this.drawStar(renderer, cx + s * 0.110, cy - s * 0.070, s * 0.038, gold, true);
        } else if (m == 4) {
            // Gilded Laurel Pin — wreath, leaves and pin stem
            this.drawLine(renderer, cx + s * 0.160, cy + s * 0.150, cx + s * 0.245, cy + s * 0.280, s * 0.030, gold);
            this.drawArc(renderer, cx, cy - s * 0.020, s * 0.165, s * 0.038, gold, 0.70, 2.44, 16);
            this.drawArc(renderer, cx, cy - s * 0.020, s * 0.165, s * 0.038, gold, 3.84, 5.58, 16);
            for (let i = 0; i < 8; i++) {
                let a = 0.82 + <f64>i * 0.235;
                let lx0 = cx + Math.cos(a) * s * 0.180;
                let ly0 = cy - s * 0.020 + Math.sin(a) * s * 0.180;
                this.drawDiamond(renderer, lx0 + Math.cos(a) * s * 0.030, ly0 + Math.sin(a) * s * 0.030, s * 0.026, s * 0.048, Color.rgba(aR, aG, aB, 230));
                let ax = Math.PI - a;
                this.drawDiamond(renderer, cx + Math.cos(ax) * s * 0.175, cy - s * 0.020 + Math.sin(ax) * s * 0.175, s * 0.024, s * 0.044, Color.rgba(246, 238, 220, 215));
            }
            this.drawStar(renderer, cx, cy - s * 0.020, s * 0.085, cream, true);
            this.glowCircle(renderer, cx, cy - s * 0.020, s * 0.22, C_GOLD_R, C_GOLD_G, C_GOLD_B, 90);
        } else if (m == 5) {
            // Candle Stub Shelf — row of spent tapers with warm flames
            this.fillRound(renderer, cx - s * 0.245, cy + s * 0.145, s * 0.490, s * 0.075, s * 0.025, Color.rgba(92, 62, 34, 225));
            for (let i = 0; i < 4; i++) {
                let fx = cx + (<f64>i - 1.5) * s * 0.105;
                let candleH = s * (0.17 + 0.05 * <f64>(i % 2));
                this.fillRound(renderer, fx - s * 0.038, cy + s * 0.145 - candleH, s * 0.076, candleH, s * 0.022, Color.rgba(236, 220, 186, 235));
                this.drawDiamond(renderer, fx, cy + s * 0.140 - candleH - s * 0.045, s * 0.026, s * 0.052, Color.rgba(255, 206, 126, 245));
                this.glowCircle(renderer, fx, cy + s * 0.140 - candleH - s * 0.045, s * 0.070, 255, 176, 78, 150);
            }
        } else if (m == 6) {
            // Half-House Ledger — open ledger, one half lit and one half shadowed
            this.fillRound(renderer, cx - s * 0.225, cy - s * 0.145, s * 0.215, s * 0.310, s * 0.024, cream);
            this.fillRound(renderer, cx + s * 0.010, cy - s * 0.145, s * 0.215, s * 0.310, s * 0.024, Color.rgba(aR, aG, aB, 190));
            this.drawLine(renderer, cx, cy - s * 0.160, cx, cy + s * 0.180, s * 0.018, Color.rgba(70, 44, 20, 210));
            for (let i = 0; i < 4; i++) {
                let ly = cy - s * 0.085 + <f64>i * s * 0.060;
                this.drawLine(renderer, cx - s * 0.190, ly, cx - s * 0.045, ly, s * 0.012, Color.rgba(90, 58, 20, 150));
                this.drawLine(renderer, cx + s * 0.045, ly, cx + s * 0.190, ly, s * 0.012, Color.rgba(250, 238, 214, 150));
            }
            this.drawDiamond(renderer, cx, cy - s * 0.185, s * 0.040, s * 0.052, gold);
        } else if (m == 7) {
            // Twin Wax Seals — paired crimson seals and ribbon tails
            this.drawLine(renderer, cx - s * 0.085, cy + s * 0.075, cx - s * 0.135, cy + s * 0.245, s * 0.026, Color.rgba(C_CRIM_R, C_CRIM_G, C_CRIM_B, 210));
            this.drawLine(renderer, cx + s * 0.085, cy + s * 0.075, cx + s * 0.135, cy + s * 0.245, s * 0.026, Color.rgba(C_CRIM_R, C_CRIM_G, C_CRIM_B, 210));
            this.fillCircle(renderer, cx - s * 0.095, cy - s * 0.025, s * 0.115, Color.rgba(156, 42, 42, 240));
            this.fillCircle(renderer, cx + s * 0.095, cy - s * 0.025, s * 0.115, Color.rgba(176, 52, 48, 240));
            this.strokeCircle(renderer, cx - s * 0.095, cy - s * 0.025, s * 0.082, s * 0.014, Color.rgba(255, 174, 138, 190));
            this.strokeCircle(renderer, cx + s * 0.095, cy - s * 0.025, s * 0.082, s * 0.014, Color.rgba(255, 174, 138, 190));
            this.drawDiamond(renderer, cx - s * 0.095, cy - s * 0.025, s * 0.032, s * 0.040, Color.rgba(255, 206, 160, 225));
            this.drawDiamond(renderer, cx + s * 0.095, cy - s * 0.025, s * 0.032, s * 0.040, Color.rgba(255, 206, 160, 225));
            this.glowCircle(renderer, cx, cy, s * 0.24, 255, 110, 86, 70);
        } else if (m == 8) {
            // Eight-Pointed Compass — gilt compass rose and bezel
            this.strokeCircle(renderer, cx, cy, s * 0.245, s * 0.020, gold);
            for (let i = 0; i < 8; i++) {
                let a = <f64>i * 0.7853982;
                let rr = s * (i % 2 == 0 ? 0.230 : 0.155);
                this.drawLine(renderer, cx + Math.cos(a) * s * 0.045, cy + Math.sin(a) * s * 0.045, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, i % 2 == 0 ? s * 0.028 : s * 0.018, i % 2 == 0 ? gold : acc);
            }
            this.fillPoly4(renderer, cx, cy - s * 0.220, cx + s * 0.050, cy, cx, cy + s * 0.220, cx - s * 0.050, cy, cream);
            this.fillCircle(renderer, cx, cy, s * 0.036, Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B));
            this.glowCircle(renderer, cx, cy, s * 0.22, C_GOLD_R, C_GOLD_G, C_GOLD_B, 90);
        } else if (m == 9) {
            // Rosary of Linked Beads — loop of pearls with drop tassel
            this.strokeEllipse(renderer, cx, cy - s * 0.040, s * 0.175, s * 0.205, s * 0.012, Color.rgba(230, 208, 170, 130));
            for (let i = 0; i < 14; i++) {
                let a = <f64>i * (6.2831853 / 14.0);
                let bx = cx + Math.cos(a) * s * 0.175;
                let by = cy - s * 0.040 + Math.sin(a) * s * 0.205;
                this.fillCircle(renderer, bx, by, s * 0.032, i % 4 == 0 ? gold : cream);
            }
            this.drawLine(renderer, cx, cy + s * 0.175, cx, cy + s * 0.265, s * 0.016, gold);
            this.fillCircle(renderer, cx, cy + s * 0.275, s * 0.042, gold);
            this.fillCircle(renderer, cx, cy - s * 0.040, s * 0.045, acc);
            this.glowCircle(renderer, cx, cy - s * 0.040, s * 0.13, aR, aG, aB, 90);
        } else if (m == 10) {
            // Sable Bead Spindle — dark beads threaded on a turned spindle
            this.drawLine(renderer, cx, cy - s * 0.265, cx, cy + s * 0.250, s * 0.028, Color.rgba(196, 160, 104, 210));
            this.drawDiamond(renderer, cx, cy - s * 0.285, s * 0.040, s * 0.050, gold);
            this.drawDiamond(renderer, cx, cy + s * 0.270, s * 0.036, s * 0.046, gold);
            for (let i = 0; i < 5; i++) {
                let by = cy - s * 0.150 + <f64>i * s * 0.075;
                this.fillCircle(renderer, cx, by, s * (i == 2 ? 0.078 : 0.064), Color.rgba(18, 16, 22, 240));
                this.fillCircle(renderer, cx - s * 0.020, by - s * 0.020, s * 0.016, Color.rgba(196, 182, 220, 165));
            }
            this.glowCircle(renderer, cx, cy, s * 0.20, aR, aG, aB, 60);
        } else if (m == 11) {
            // Tuning Fork of the Veil — resonant fork with stem and halo
            this.drawLine(renderer, cx - s * 0.085, cy - s * 0.235, cx - s * 0.085, cy + s * 0.020, s * 0.048, cream);
            this.drawLine(renderer, cx + s * 0.085, cy - s * 0.235, cx + s * 0.085, cy + s * 0.020, s * 0.048, cream);
            this.drawArc(renderer, cx, cy + s * 0.020, s * 0.085, s * 0.048, cream, 0.0, 3.14159, 14);
            this.drawLine(renderer, cx, cy + s * 0.100, cx, cy + s * 0.255, s * 0.046, cream);
            this.fillCircle(renderer, cx, cy + s * 0.270, s * 0.048, gold);
            this.drawArc(renderer, cx, cy - s * 0.020, s * 0.180, s * 0.020, acc, -0.35, 0.35, 8);
            this.drawArc(renderer, cx, cy - s * 0.020, s * 0.180, s * 0.020, acc, 2.79, 3.49, 8);
            this.glowCircle(renderer, cx, cy - s * 0.100, s * 0.18, aR, aG, aB, 100);
        } else if (m == 12) {
            // Empty Manifest Jar — wide glass jar with lid and faint trapped glow
            this.fillRound(renderer, cx - s * 0.130, cy - s * 0.265, s * 0.260, s * 0.085, s * 0.026, gold);
            this.fillRound(renderer, cx - s * 0.170, cy - s * 0.185, s * 0.340, s * 0.405, s * 0.060, Color.rgba(218, 234, 238, 90));
            this.strokeRound(renderer, cx - s * 0.170, cy - s * 0.185, s * 0.340, s * 0.405, s * 0.060, s * 0.020, Color.rgba(246, 238, 220, 200));
            this.drawLine(renderer, cx - s * 0.130, cy - s * 0.100, cx - s * 0.130, cy + s * 0.120, s * 0.018, Color.rgba(255, 250, 238, 170));
            this.glowCircle(renderer, cx + s * 0.020, cy + s * 0.020, s * 0.130, aR, aG, aB, 95);
            this.drawDiamond(renderer, cx + s * 0.030, cy + s * 0.015, s * 0.035, s * 0.050, Color.rgba(aR, aG, aB, 200));
        } else if (m == 13) {
            // Joker's Ivory Token — ivory token stamped with a wild diamond
            this.fillCircle(renderer, cx, cy, s * 0.225, Color.rgba(242, 232, 208, 240));
            this.strokeCircle(renderer, cx, cy, s * 0.185, s * 0.018, Color.rgba(120, 88, 42, 180));
            this.drawDiamond(renderer, cx, cy, s * 0.090, s * 0.130, acc);
            this.drawDiamond(renderer, cx, cy, s * 0.038, s * 0.055, Color.rgba(255, 246, 222, 235));
            for (let i = 0; i < 4; i++) {
                let a = 0.7853982 + <f64>i * 1.5707963;
                this.drawDiamond(renderer, cx + Math.cos(a) * s * 0.150, cy + Math.sin(a) * s * 0.150, s * 0.022, s * 0.028, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            }
        } else if (m == 14) {
            // Star-Marked Die — tilted die face with star pip
            this.fillPoly4(renderer, cx - s * 0.020, cy - s * 0.205, cx + s * 0.215, cy - s * 0.125, cx + s * 0.105, cy + s * 0.205, cx - s * 0.175, cy + s * 0.095, Color.rgba(230, 218, 192, 235));
            this.fillPoly4(renderer, cx - s * 0.175, cy + s * 0.095, cx + s * 0.105, cy + s * 0.205, cx + s * 0.040, cy + s * 0.250, cx - s * 0.230, cy + s * 0.145, Color.rgba(aR, aG, aB, 190));
            this.drawStar(renderer, cx + s * 0.000, cy - s * 0.010, s * 0.092, Color.rgba(64, 40, 22, 230), true);
            this.drawStar(renderer, cx + s * 0.000, cy - s * 0.010, s * 0.040, gold, true);
            this.drawDiamond(renderer, cx - s * 0.105, cy - s * 0.065, s * 0.018, s * 0.024, Color.rgba(70, 44, 24, 210));
            this.drawDiamond(renderer, cx + s * 0.115, cy + s * 0.070, s * 0.018, s * 0.024, Color.rgba(70, 44, 24, 210));
            this.glowCircle(renderer, cx, cy, s * 0.20, C_GOLD_R, C_GOLD_G, C_GOLD_B, 55);
        } else if (m == 15) {
            // Cracked Opera Glass — brass spyglass with a fractured lens glint
            this.drawLine(renderer, cx - s * 0.220, cy + s * 0.180, cx + s * 0.155, cy - s * 0.145, s * 0.170, gold);
            this.drawLine(renderer, cx - s * 0.080, cy + s * 0.055, cx + s * 0.190, cy - s * 0.185, s * 0.205, Color.rgba(aR, aG, aB, 185));
            this.drawLine(renderer, cx - s * 0.150, cy + s * 0.115, cx - s * 0.060, cy + s * 0.035, s * 0.030, dk);
            this.drawLine(renderer, cx + s * 0.105, cy - s * 0.045, cx + s * 0.135, cy - s * 0.085, s * 0.018, dk);
            this.drawLine(renderer, cx + s * 0.135, cy - s * 0.085, cx + s * 0.115, cy - s * 0.135, s * 0.014, dk);
            this.drawLine(renderer, cx + s * 0.135, cy - s * 0.085, cx + s * 0.185, cy - s * 0.075, s * 0.014, dk);
            this.strokeEllipse(renderer, cx + s * 0.190, cy - s * 0.195, s * 0.075, s * 0.052, s * 0.022, gold);
            this.drawDiamond(renderer, cx + s * 0.190, cy - s * 0.195, s * 0.030, s * 0.030, Color.rgba(246, 238, 220, 190));
        } else if (m == 16) {
            // Mourning Veil Fragment — sheer lace drape with scalloped hem
            this.drawArc(renderer, cx, cy - s * 0.035, s * 0.235, s * 0.130, Color.rgba(246, 238, 220, 160), 3.55, 5.88, 20);
            this.fillPoly4(renderer, cx - s * 0.205, cy - s * 0.045, cx - s * 0.155, cy + s * 0.195, cx + s * 0.170, cy + s * 0.155, cx + s * 0.205, cy - s * 0.045, Color.rgba(aR, aG, aB, 155));
            for (let i = 0; i < 5; i++) {
                let dx = (<f64>i - 2.0) * s * 0.072;
                this.strokeCircle(renderer, cx + dx, cy + s * 0.145 - Math.abs(<f64>i - 2.0) * s * 0.022, s * 0.038, s * 0.014, Color.rgba(246, 238, 220, 205));
                this.fillCircle(renderer, cx + dx, cy - s * 0.040 - Math.abs(<f64>i - 2.0) * s * 0.030, s * 0.016, Color.rgba(246, 238, 220, 150));
            }
            this.drawLine(renderer, cx - s * 0.190, cy - s * 0.020, cx + s * 0.190, cy - s * 0.020, s * 0.012, Color.rgba(246, 238, 220, 170));
            this.glowCircle(renderer, cx, cy, s * 0.23, aR, aG, aB, 55);
        } else if (m == 17) {
            // Charred Spirit Ledger — scorched tome with glowing ember seam
            this.fillRound(renderer, cx - s * 0.185, cy - s * 0.215, s * 0.390, s * 0.440, s * 0.032, Color.rgba(28, 22, 18, 240));
            this.fillRound(renderer, cx - s * 0.205, cy - s * 0.235, s * 0.060, s * 0.470, s * 0.026, Color.rgba(110, 28, 22, 220));
            this.fillRound(renderer, cx - s * 0.120, cy - s * 0.170, s * 0.265, s * 0.350, s * 0.022, Color.rgba(12, 9, 8, 230));
            this.drawLine(renderer, cx - s * 0.095, cy - s * 0.115, cx + s * 0.115, cy - s * 0.115, s * 0.016, Color.rgba(255, 120, 48, 185));
            this.drawLine(renderer, cx - s * 0.095, cy - s * 0.115, cx + s * 0.025, cy + s * 0.030, s * 0.014, Color.rgba(255, 148, 62, 210));
            this.drawLine(renderer, cx + s * 0.025, cy + s * 0.030, cx + s * 0.085, cy + s * 0.120, s * 0.012, Color.rgba(255, 180, 92, 220));
            this.drawLine(renderer, cx + s * 0.025, cy + s * 0.030, cx + s * 0.115, cy - s * 0.005, s * 0.010, Color.rgba(255, 140, 56, 190));
            this.glowCircle(renderer, cx + s * 0.015, cy - s * 0.045, s * 0.165, 255, 110, 42, 135);
        } else if (m == 18) {
            // Iron Hex Nail — hammered nail crossing a broken hex ring
            this.drawArc(renderer, cx, cy, s * 0.175, s * 0.034, Color.rgba(186, 190, 202, 180), 0.25, 2.85, 14);
            this.drawArc(renderer, cx, cy, s * 0.175, s * 0.034, Color.rgba(186, 190, 202, 180), 3.42, 6.03, 14);
            this.drawLine(renderer, cx - s * 0.190, cy - s * 0.190, cx + s * 0.185, cy + s * 0.185, s * 0.060, Color.rgba(88, 92, 104, 240));
            this.drawLine(renderer, cx - s * 0.190, cy - s * 0.190, cx - s * 0.095, cy - s * 0.095, s * 0.030, Color.rgba(210, 216, 228, 225));
            this.fillPoly4(renderer, cx + s * 0.120, cy + s * 0.120, cx + s * 0.245, cy + s * 0.105, cx + s * 0.255, cy + s * 0.245, cx + s * 0.160, cy + s * 0.180, Color.rgba(112, 116, 130, 235));
            this.glowCircle(renderer, cx, cy, s * 0.19, 150, 120, 255, 85);
        } else if (m == 19) {
            // Almanac of Three Mornings — page with three rising suns
            this.fillRound(renderer, cx - s * 0.205, cy - s * 0.235, s * 0.410, s * 0.465, s * 0.026, Color.rgba(230, 216, 186, 232));
            this.fillRound(renderer, cx - s * 0.205, cy - s * 0.235, s * 0.410, s * 0.070, s * 0.026, Color.rgba(150, 42, 34, 220));
            for (let i = 0; i < 3; i++) {
                let sx = cx + (<f64>i - 1.0) * s * 0.115;
                let sy = cy - s * 0.095;
                this.fillCircle(renderer, sx, sy, s * 0.038, gold);
                for (let k = 0; k < 8; k++) {
                    let a = <f64>k * 0.7853982;
                    this.drawLine(renderer, sx + Math.cos(a) * s * 0.056, sy + Math.sin(a) * s * 0.056, sx + Math.cos(a) * s * 0.082, sy + Math.sin(a) * s * 0.082, s * 0.010, gold);
                }
            }
            for (let i = 0; i < 3; i++) {
                let ly = cy + s * 0.035 + <f64>i * s * 0.060;
                this.drawLine(renderer, cx - s * 0.160, ly, cx + s * 0.160, ly, s * 0.012, Color.rgba(90, 58, 20, 155));
            }
            this.fillCircle(renderer, cx + s * 0.150, cy + s * 0.170, s * 0.036, Color.rgba(140, 42, 34, 220));
        } else if (m == 20) {
            // Six-Day Candle Ring — six small tapers arranged in a wreath
            this.strokeCircle(renderer, cx, cy, s * 0.205, s * 0.018, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 185));
            for (let i = 0; i < 6; i++) {
                let a = <f64>i * (6.2831853 / 6.0) - 1.5707963;
                let fx = cx + Math.cos(a) * s * 0.170;
                let fy = cy + Math.sin(a) * s * 0.170;
                this.fillCircle(renderer, fx, fy, s * 0.036, i % 2 == 0 ? cream : acc);
                this.drawDiamond(renderer, fx, fy, s * 0.014, s * 0.022, Color.rgba(255, 220, 152, 235));
            }
            this.glowCircle(renderer, cx, cy, s * 0.240, C_GOLD_R, C_GOLD_G, C_GOLD_B, 95);
            this.fillCircle(renderer, cx, cy, s * 0.025, gold);
        } else if (m == 21) {
            // Silver Séance Medal — silver disk, star and ribbon
            this.drawLine(renderer, cx - s * 0.070, cy + s * 0.090, cx - s * 0.130, cy + s * 0.265, s * 0.060, Color.rgba(206, 216, 232, 220));
            this.drawLine(renderer, cx + s * 0.070, cy + s * 0.090, cx + s * 0.130, cy + s * 0.265, s * 0.060, Color.rgba(168, 180, 202, 220));
            this.fillCircle(renderer, cx, cy - s * 0.050, s * 0.190, Color.rgba(206, 214, 230, 240));
            this.strokeCircle(renderer, cx, cy - s * 0.050, s * 0.155, s * 0.018, Color.rgba(82, 92, 116, 200));
            this.drawStar(renderer, cx, cy - s * 0.050, s * 0.105, Color.rgba(58, 66, 88, 225), true);
            this.drawStar(renderer, cx, cy - s * 0.050, s * 0.050, Color.rgba(240, 244, 255, 230), true);
            this.glowCircle(renderer, cx, cy - s * 0.050, s * 0.21, 180, 206, 255, 95);
        } else if (m == 22) {
            // Bottomless Hourglass — open frame with looping sand
            this.fillRound(renderer, cx - s * 0.195, cy - s * 0.250, s * 0.390, s * 0.060, s * 0.020, gold);
            this.fillRound(renderer, cx - s * 0.195, cy + s * 0.190, s * 0.390, s * 0.060, s * 0.020, gold);
            this.drawArc(renderer, cx - s * 0.085, cy - s * 0.045, s * 0.105, s * 0.024, Color.rgba(246, 238, 220, 210), -0.72, 1.62, 14);
            this.drawArc(renderer, cx + s * 0.085, cy + s * 0.045, s * 0.105, s * 0.024, Color.rgba(246, 238, 220, 210), 2.42, 4.76, 14);
            this.drawLine(renderer, cx - s * 0.125, cy - s * 0.190, cx, cy, s * 0.020, Color.rgba(aR, aG, aB, 190));
            this.drawLine(renderer, cx + s * 0.125, cy - s * 0.190, cx, cy, s * 0.020, Color.rgba(aR, aG, aB, 190));
            this.drawLine(renderer, cx - s * 0.115, cy + s * 0.175, cx + s * 0.115, cy + s * 0.175, s * 0.050, Color.rgba(aR, aG, aB, 205));
            this.fillCircle(renderer, cx, cy - s * 0.185, s * 0.050, cream);
            this.fillCircle(renderer, cx, cy + s * 0.165, s * 0.055, acc);
            this.glowCircle(renderer, cx, cy, s * 0.21, aR, aG, aB, 85);
        } else {
            // Midnight Loop Charm — circular loop, orbiting bead and charm
            this.drawArc(renderer, cx, cy, s * 0.185, s * 0.040, gold, -0.35, 5.30, 28);
            this.fillPoly4(renderer, cx, cy - s * 0.255, cx + s * 0.070, cy - s * 0.065, cx, cy + s * 0.125, cx - s * 0.070, cy - s * 0.065, Color.rgba(aR, aG, aB, 215));
            this.fillCircle(renderer, cx, cy - s * 0.065, s * 0.045, Color.rgba(255, 238, 200, 230));
            this.drawDiamond(renderer, cx + s * 0.180, cy + s * 0.125, s * 0.040, s * 0.055, cream);
            this.glowCircle(renderer, cx, cy, s * 0.22, aR, aG, aB, 90);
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

    private drawCollectionCard(renderer: Renderer, time: f64, x: f64, y: f64, w: f64, h: f64, tab: i32, idx: i32, unlocked: bool, hov: f64 = 0.0): void {
        let p = this.portrait;
        let c = this.compact;
        let mn = w < h ? w : h;
        let rad = clampD(mn * 0.055, 7.0, 12.0);
        let y0 = y - 1.8 * hov;
        // Per-entry accent (chapter palette / rarity tier)
        let cr = 236; let cg = 190; let cb = 108;
        if (tab == 0) {
            let ch = idx / 5;
            if (ch < 0) { ch = 0; }
            if (ch > 11) { ch = 11; }
            cr = CHAP_ACC_R[ch]; cg = CHAP_ACC_G[ch]; cb = CHAP_ACC_B[ch];
        } else if (tab == 1) {
            let ch = idx;
            if (ch < 0) { ch = 0; }
            if (ch > 11) { ch = 11; }
            cr = CHAP_ACC_R[ch]; cg = CHAP_ACC_G[ch]; cb = CHAP_ACC_B[ch];
        } else {
            let tier = idx / 6;
            if (tier < 0) { tier = 0; }
            if (tier > 3) { tier = 3; }
            if (tier == 0) { cr = 112; cg = 208; cb = 214; }
            else if (tier == 1) { cr = 156; cg = 226; cb = 198; }
            else if (tier == 2) { cr = 214; cg = 172; cb = 240; }
            else { cr = 250; cg = 202; cb = 134; }
        }
        let cx = x + w * 0.5;
        if (hov > 0.01) {
            this.glowCircle(renderer, cx, y0 + h * 0.5, w * 0.58, cr, cg, cb, clampA(22.0 * hov));
        }
        // translucent smoked glass card
        this.fillRound(renderer, x, y0 + 3.0, w, h, rad, Color.rgba(0, 0, 0, 58));
        this.fillRoundGradStops(renderer, x, y0, w, h, rad, [
            GradientStop(0.0, Color.rgba(34, 29, 23, unlocked ? 206 : 192)),
            GradientStop(0.5, Color.rgba(20, 16, 13, unlocked ? 216 : 204)),
            GradientStop(1.0, Color.rgba(10, 8, 7, unlocked ? 228 : 218)),
        ]);
        this.fillRoundGradStops(renderer, x + 1.0, y0 + 1.0, w - 2.0, h * 0.34, Math.max(1.0, rad - 1.0), [
            GradientStop(0.0, Color.rgba(255, 236, 200, 16)),
            GradientStop(1.0, Color.rgba(255, 236, 200, 0)),
        ]);
        this.glowCircle(renderer, x + w * 0.80, y0 + h * 0.20, w * 0.52, cr, cg, cb, unlocked ? 28 : 14);
        this.strokeRound(renderer, x + 0.6, y0 + 0.6, w - 1.2, h - 1.2, rad, 1.15, Color.rgba(cr, cg, cb, clampA((unlocked ? 108.0 : 78.0) + 78.0 * hov)));
        this.strokeRound(renderer, x + 3.2, y0 + 3.2, w - 6.4, h - 6.4, Math.max(1.0, rad - 1.8), 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 16));

        let name = "";
        let flavor = "";
        if (tab == 0) { name = PHOTO_NAMES[idx]; flavor = PHOTO_FLAVOR[idx]; }
        else if (tab == 1) { name = CENTERPIECE_NAMES[idx]; flavor = CENTERPIECE_FLAVOR[idx]; }
        else { name = CURIO_NAMES[idx]; flavor = CURIO_FLAVOR[idx]; }

        let nl = this.lblCardName;
        let fl = this.lblCardFlavor;
        let cl = this.lblCardChip;
        if (nl == null || fl == null || cl == null) { return; }
        let chipText = "";
        if (tab == 0) {
            let ch = idx / 5;
            if (ch < 0) { ch = 0; }
            if (ch > 11) { ch = 11; }
            let slot = idx % 5;
            if (slot < 0) { slot = 0; }
            if (slot > 4) { slot = 4; }
            chipText = unlocked ? ("CH. " + romanNum(ch + 1) + " · UNLOCKED") : ("CH. " + romanNum(ch + 1) + " · " + PHOTO_STAR_MIN[slot].toString() + " STARS");
        } else if (tab == 1) {
            let ch = idx;
            if (ch < 0) { ch = 0; }
            if (ch > 11) { ch = 11; }
            chipText = unlocked ? ("CH. " + romanNum(ch + 1) + " · CLEARED") : ("CLEAR CH. " + romanNum(ch + 1));
        } else {
            let st = CURIO_STAT[idx];
            if (st < 0 || st >= 20) { st = 0; }
            chipText = unlocked ? (this.albumCur(tab, idx).toString() + " / " + this.albumMax(tab, idx).toString()) : STAT_LABELS[st];
        }

        let wide = w > h * 1.18;
        let pd = clampD(mn * 0.052, 6.0, 11.0);
        let chipH = clampD(h * 0.082, 18.0, 27.0);
        if (chipH < this.textH(cl) + 8.0) { chipH = this.textH(cl) + 8.0; }
        let nLH = this.textH(nl) * 1.06;
        let fLH = this.textH(fl) * 0.98;
        let frameX = 0.0; let frameY = 0.0; let frameW = 0.0; let frameH = 0.0;
        let textX = 0.0; let textY = 0.0; let textW = 0.0;
        let nameLines = 0; let flavorLines = 0;
        let lockedChipY = -1.0;
        let gapA = wide ? 6.0 : 7.0;
        let gapB = 3.0;
        if (wide) {
            frameH = h - pd * 2.0;
            frameW = Math.min(frameH, w * 0.38);
            frameX = x + pd;
            frameY = y0 + pd;
            textX = frameX + frameW + Math.max(8.0, pd + 2.0);
            textW = x + w - pd - textX;
            if (textW < 40.0) { textW = 40.0; }
            let nameWrapW = textW;
            if (name == "The Nursery Music Box") { nameWrapW = textW * 0.66; }
            nameLines = this.wrapInto(nl, name, nameWrapW, 3, this.wrapA);
            if (unlocked) { flavorLines = this.wrapInto(fl, flavor, textW, p ? 3 : 2, this.wrapB); }
            if (!unlocked) {
                let slotLines = nameLines > 2 ? nameLines : 2;
                let slotH = <f64>slotLines * nLH + gapA + chipH;
                textY = y0 + (h - slotH) * 0.5;
                lockedChipY = textY + <f64>slotLines * nLH + gapA;
            } else {
                let blockH = <f64>nameLines * nLH + (flavorLines > 0 ? (gapB + <f64>flavorLines * fLH) : 0.0) + gapA + chipH;
                textY = y0 + (h - blockH) * 0.5;
            }
        } else {
            textW = w - pd * 2.0;
            nameLines = this.wrapInto(nl, name, textW, 2, this.wrapA);
            if (unlocked) { flavorLines = this.wrapInto(fl, flavor, textW, 3, this.wrapB); }
            let blockH = <f64>nameLines * nLH + (flavorLines > 0 ? (gapB + <f64>flavorLines * fLH) : 0.0) + gapA + chipH;
            let frameMaxH = h - pd * 2.0 - 10.0 - blockH;
            if (frameMaxH < h * 0.32 && flavorLines > 2) {
                flavorLines = this.wrapInto(fl, flavor, textW, 2, this.wrapB);
                blockH = <f64>nameLines * nLH + (flavorLines > 0 ? (gapB + <f64>flavorLines * fLH) : 0.0) + gapA + chipH;
                frameMaxH = h - pd * 2.0 - 10.0 - blockH;
            }
            if (frameMaxH < h * 0.28 && flavorLines > 1) {
                flavorLines = this.wrapInto(fl, flavor, textW, 1, this.wrapB);
                blockH = <f64>nameLines * nLH + (flavorLines > 0 ? (gapB + <f64>flavorLines * fLH) : 0.0) + gapA + chipH;
                frameMaxH = h - pd * 2.0 - 10.0 - blockH;
            }
            frameH = frameMaxH;
            if (frameH < h * 0.28) { frameH = h * 0.28; }
            frameW = w - pd * 2.0;
            frameX = x + pd;
            frameY = y0 + pd;
            textX = x + pd;
            textY = frameY + frameH + 10.0;
        }

        // Framed cameo: full-color if unlocked; backlit dim silhouette/silhouette-cameo if locked.
        let fRad = clampD((frameW < frameH ? frameW : frameH) * 0.11, 6.0, 12.0);
        this.fillRound(renderer, frameX, frameY + 2.5, frameW, frameH, fRad, Color.rgba(0, 0, 0, 86));
        this.fillRound(renderer, frameX, frameY, frameW, frameH, fRad, Color.rgba(8, 6, 5, 236));
        renderer.save();
        if (!unlocked) { renderer.modulateOpacity(0.42); }
        if (tab == 0) { this.drawPhotoArt(renderer, frameX + 2.0, frameY + 2.0, frameW - 4.0, frameH - 4.0, idx); }
        else if (tab == 1) { this.drawCenterpieceArt(renderer, frameX + 2.0, frameY + 2.0, frameW - 4.0, frameH - 4.0, idx); }
        else { this.drawCurioArt(renderer, frameX + 2.0, frameY + 2.0, frameW - 4.0, frameH - 4.0, idx); }
        renderer.restore();
        if (!unlocked) {
            this.fillRound(renderer, frameX, frameY, frameW, frameH, fRad, Color.rgba(6, 5, 4, 108));
            this.glowRingAdd(renderer, frameX + frameW * 0.5, frameY + frameH * 0.5, (frameW < frameH ? frameW : frameH) * 0.20, (frameW < frameH ? frameW : frameH) * 0.52, cr, cg, cb, 80);
        } else {
            this.fillRoundGradStops(renderer, frameX + 1.0, frameY + 1.0, frameW - 2.0, frameH * 0.22, Math.max(1.0, fRad - 1.0), [
                GradientStop(0.0, Color.rgba(255, 246, 224, 24)),
                GradientStop(1.0, Color.rgba(255, 246, 224, 0)),
            ]);
        }
        this.strokeRound(renderer, frameX + 0.6, frameY + 0.6, frameW - 1.2, frameH - 1.2, fRad, 1.4, Color.rgba(cr, cg, cb, unlocked ? 196 : 138));
        this.strokeRound(renderer, frameX + 3.0, frameY + 3.0, frameW - 6.0, frameH - 6.0, Math.max(1.0, fRad - 1.5), 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 26));
        // rarity / lock corner badge
        let br = clampD((frameW < frameH ? frameW : frameH) * 0.115, 7.5, 14.0);
        let badX = frameX + frameW - br - Math.max(4.0, pd * 0.5);
        let badY = frameY + br + Math.max(4.0, pd * 0.5);
        this.glowCircle(renderer, badX, badY, br * 2.4, cr, cg, cb, unlocked ? 76 : 42);
        this.fillCircle(renderer, badX, badY, br * 1.08, Color.rgba(18, 13, 9, 248));
        this.strokeCircle(renderer, badX, badY, br, 1.2, Color.rgba(cr, cg, cb, 214));
        if (!unlocked) {
            this.drawLock(renderer, badX, badY, br * 0.92, Color.rgb(238, 206, 154));
        } else {
            this.drawDiamond(renderer, badX, badY, br * 0.40, br * 0.48, Color.rgb(255, 236, 188));
            this.drawDiamond(renderer, badX, badY, br * 0.18, br * 0.22, Color.rgb(cr, cg, cb));
        }

        // Text: name, flavor (unlocked), compact requirement/count chip
        let nameCol = unlocked ? (hov > 0.05 ? Color.rgb(255, 234, 194) : Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B)) : Color.rgba(232, 218, 192, 210);
        let ty = textY;
        this.drawWrappedLines(renderer, nl, this.wrapA, nameLines, textX, ty, nLH, nameCol, 0, false);
        ty += <f64>nameLines * nLH;
        if (flavorLines > 0) {
            ty += gapB;
            this.drawWrappedLines(renderer, fl, this.wrapB, flavorLines, textX, ty, fLH, Color.rgba(C_PARCH_R, C_PARCH_G, C_PARCH_B, 184), 0, false);
            ty += <f64>flavorLines * fLH;
        }
        ty += gapA;
        // chip pill
        cl.set(chipText);
        let chipMaxW = wide ? textW : textW;
        let fitC = this.fitScale(cl, chipMaxW - 18.0);
        let chipW = Math.min(chipMaxW, cl.tw * fitC + 20.0);
        let cx0 = textX;
        let cy0 = lockedChipY >= 0.0 ? lockedChipY : ty;
        this.fillRound(renderer, cx0, cy0 + 1.5, chipW, chipH, chipH * 0.5, Color.rgba(0, 0, 0, 48));
        this.fillRoundGradStops(renderer, cx0, cy0, chipW, chipH, chipH * 0.5, [
            GradientStop(0.0, Color.rgba(36, 28, 20, 214)),
            GradientStop(1.0, Color.rgba(14, 11, 9, 226)),
        ]);
        this.strokeRound(renderer, cx0 + 0.5, cy0 + 0.5, chipW - 1.0, chipH - 1.0, chipH * 0.5, 1.0, Color.rgba(cr, cg, cb, unlocked ? 156 : 124));
        let chipCol = unlocked ? Color.rgb(250, 226, 178) : Color.rgb(226, 200, 152);
        this.drawFit(renderer, cl, cx0 + 10.0, this.vCenterTop(cl, cy0 + chipH * 0.5) * 0.0 + cy0 + chipH * 0.5 - cl.th * fitC * cl.vc, chipCol, 0, 1.0, chipW - 20.0, false);
        // tiny progress tick for locked cards under chip? draw slim recessed wick at card bottom edge
        if (!unlocked) {
            let cur = this.albumCur(tab, idx);
            let maxV = this.albumMax(tab, idx);
            let frac = maxV > 0 ? clampD(<f64>cur / <f64>maxV, 0.0, 1.0) : 0.0;
            let bw = w - pd * 2.0;
            let bh = p ? 4.0 : (c ? 4.0 : 3.0);
            let byy = y0 + h - pd * 0.52;
            this.fillRound(renderer, x + pd, byy, bw, bh, bh * 0.5, Color.rgba(8, 6, 5, 160));
            if (frac > 0.001) {
                this.fillRound(renderer, x + pd, byy, Math.max(bh, bw * frac), bh, bh * 0.5, Color.rgba(cr, cg, cb, 206));
            }
        }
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
                GradientStop(0.0, Color.rgba(34, 28, 21, 250)),
                GradientStop(0.55, Color.rgba(22, 18, 14, 252)),
                GradientStop(1.0, Color.rgba(12, 10, 8, 254)),
            ]);
            this.fillRoundGradStops(renderer, x + 1.0, y0 + 1.0, w - 2.0, h * 0.40, Math.max(1.0, rad - 1.0), [
                GradientStop(0.0, Color.rgba(255, 236, 200, 14)),
                GradientStop(1.0, Color.rgba(255, 236, 200, 0)),
            ]);
            this.strokeRound(renderer, x + 0.6, y0 + 0.6, w - 1.2, h - 1.2, rad, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(100.0 + 84.0 * hov)));
        } else {
            this.fillRoundGradStops(renderer, x, y0, w, h, rad, [
                GradientStop(0.0, Color.rgba(27, 22, 17, 248)),
                GradientStop(1.0, Color.rgba(14, 12, 10, 252)),
            ]);
            this.strokeRound(renderer, x + 0.6, y0 + 0.6, w - 1.2, h - 1.2, rad, 1.05, Color.rgba(212, 198, 172, 82));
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
        let nameCol = unlocked ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgba(236, 224, 204, 224);
        let descCol = unlocked ? Color.rgba(238, 228, 210, 226) : Color.rgba(224, 212, 192, 198);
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
        this.fillRound(renderer, tx, barY - 1.2, barW + 2.4, barH + 2.4, (barH + 2.4) * 0.5, Color.rgba(6, 5, 4, 190));
        this.fillRound(renderer, tx, barY, barW, barH, barH * 0.5, Color.rgba(236, 224, 198, 88));
        this.strokeRound(renderer, tx + 0.5, barY + 0.5, barW - 1.0, Math.max(1.0, barH - 1.0), barH * 0.5, 1.0, Color.rgba(236, 224, 198, 58));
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
        this.drawLabel(renderer, vl, vlx, barY + barH * 0.5 - vl.th * 0.5, unlocked ? Color.rgb(250, 228, 178) : Color.rgba(234, 222, 202, 226), 0, 1.0, 1.0, false);
    }

    // ---- play HUD: top bar, Zuma aim guide + controls, banners, tutorial

    // Premium life indicator: brass reliquary socket holding a molten-ember glass pip.
    // A lost life (lit -> 0) cools to a charred ash socket with drifting smoke.
    // Small recessed bronze spirit lamp with warm-gold / ectoplasm flame fill.
    private drawLifeLamp(renderer: Renderer, cx: f64, cy: f64, w: f64, h: f64, lit: f64, time: f64): void {
        let litNow = clampD(lit, 0.0, 1.0);
        let x = cx - w * 0.5;
        let y = cy - h * 0.5;
        let rad = w * 0.46;
        let ph = cx * 0.031;
        let flick = 0.86 + 0.14 * Math.sin(time * 6.6 + ph * 9.0) + 0.05 * Math.sin(time * 11.3 + ph * 17.0);
        let litF = litNow * flick;
        this.fillRound(renderer, x, y + 2.4, w, h, rad, Color.rgba(0, 0, 0, 96));
        this.fillRoundGradStops(renderer, x, y, w, h, rad, [
            GradientStop(0.0, Color.rgba(132, 92, 44, 250)),
            GradientStop(0.46, Color.rgba(76, 50, 24, 252)),
            GradientStop(1.0, Color.rgba(26, 17, 10, 252)),
        ]);
        this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, rad, 1.1, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(168.0 - 60.0 * (1.0 - litNow))));
        this.drawDiamond(renderer, cx, y - 1.8, w * 0.12, w * 0.16, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 206));
        // dark recessed well
        let iw = w * 0.66;
        let ih = h * 0.68;
        let ix = cx - iw * 0.5;
        let iy = cy - ih * 0.5 + 1.0;
        let radIn = iw * 0.46;
        this.fillRound(renderer, ix, iy, iw, ih, radIn, Color.rgba(9, 7, 6, 250));
        this.strokeRound(renderer, ix, iy, iw, ih, radIn, 1.0, Color.rgba(34, 22, 11, 234));
        if (litNow > 0.03) {
            let breathe = 1.0 + 0.06 * Math.sin(time * 5.2 + ph * 5.0);
            let wob = Math.sin(time * 7.4 + ph * 13.0) * iw * 0.06;
            this.glowCircle(renderer, cx, cy + ih * 0.08, iw * 1.55 * (0.82 + 0.18 * litF), 255, 184, 92, clampA(96.0 * litF));
            // pale ectoplasm pool at the wick
            this.fillEllipse(renderer, cx, cy + ih * 0.27, iw * 0.34, ih * 0.12, Color.rgba(190, 216, 156, clampA(128.0 * litNow)));
            // warm-gold flame body (no white-clipped core)
            this.fillEllipse(renderer, cx + wob * 0.35, cy + ih * 0.04, iw * 0.26, ih * 0.30 * breathe, Color.rgba(246, 156, 62, clampA(240.0 * litNow)));
            this.fillEllipse(renderer, cx + wob * 0.55, cy - ih * 0.02, iw * 0.15, ih * 0.20 * breathe, Color.rgba(255, 212, 126, clampA(232.0 * litNow)));
            this.drawDiamond(renderer, cx + wob * 0.7, cy - ih * 0.24, iw * 0.08, ih * 0.14, Color.rgba(255, 226, 160, clampA(206.0 * litNow)));
            // tiny warm glass glint
            let gx = cx - iw * 0.20;
            let gy = cy - ih * 0.20;
            this.glowCircle(renderer, gx, gy, w * 0.32, 255, 236, 186, clampA(120.0 * litNow));
            this.fillCircle(renderer, gx, gy, w * 0.075, Color.rgba(255, 240, 200, clampA(226.0 * litNow)));
        } else {
            this.fillEllipse(renderer, cx, cy + ih * 0.16, iw * 0.30, ih * 0.22, Color.rgba(28, 25, 23, 240));
            this.drawLine(renderer, cx - iw * 0.14, cy + ih * 0.26, cx + iw * 0.10, cy - ih * 0.02, 1.2, Color.rgba(104, 94, 82, 180));
            let mp = (time * 0.42 + ph * 2.0) - Math.floor(time * 0.42 + ph * 2.0);
            this.glowCircle(renderer, cx + Math.sin(time * 1.7 + ph) * iw * 0.18, cy - ih * (0.42 + mp * 0.55), w * (0.30 - mp * 0.12), 176, 164, 148, clampA((1.0 - mp) * 42.0));
        }
    }

    private drawTopHud(renderer: Renderer, sim: Sim, time: f64, view: PlayView): void {
        let p = this.portrait;
        let c = this.compact;
        let cx = this.bw * 0.5;

        // Soft top scrim keeps top HUD legible over bright backdrop/hero.
        let scrimH = p ? 330.0 : (c ? 176.0 : 190.0);
        this.fillRectGradV(renderer, 0.0, 0.0, this.bw, scrimH, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 188)),
            GradientStop(0.50, Color.rgba(4, 3, 3, 86)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
        ]);

        // Pause medallion (hover channel 7): quiet smoke glass, single hairline, two bars.
        let pb = this.pauseBtn;
        let spPause = this.prepControl(CTRL_GHOST);
        spPause.icon = CTRL_ICON_PAUSE;
        spPause.circle = true;
        spPause.hover = this.hoverFor(7, pb);
        this.drawControl(renderer, pb, spPause);

        // Header: accent rule + Jost overline tag + Cormorant level name (top-left cluster).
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
            this.drawNumLabel(renderer, tag, lx0, tagY, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 0, 1.0, 1.0, true);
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

        // Lives + progress wick sit in the top-left cluster (clear of the hero dome centre).
        let lampW = p ? 30.0 : (c ? 28.0 : 24.0);
        let lampH = p ? 42.0 : (c ? 38.0 : 32.0);
        let lampGap = p ? 8.0 : (c ? 7.0 : 8.0);
        let headerBot = nameY + nameH;
        let lifeTop = headerBot + (p ? 12.0 : (c ? 9.0 : 12.0));
        let pauseBot = this.pauseBtn.y + this.pauseBtn.h + (p ? 6.0 : (c ? 2.0 : 8.0));
        if (lifeTop < pauseBot) { lifeTop = pauseBot; }
        let nCand = sim.candlesMax;
        if (nCand < 1) { nCand = 1; }
        if (nCand > 3) { nCand = 3; }
        let lifeCy = lifeTop + lampH * 0.5;
        // subtle hairline rail with small brass diamonds, behind the lamps
        let railX0 = lx0 - 6.0;
        let railX1 = lx0 + <f64>nCand * lampW + <f64>(nCand - 1) * lampGap + 6.0;
        this.drawLine(renderer, railX0, lifeTop + lampH + 4.0, railX1, lifeTop + lampH + 4.0, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 64));
        this.drawDiamond(renderer, railX0, lifeTop + lampH + 4.0, 2.4, 2.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 132));
        this.drawDiamond(renderer, railX1, lifeTop + lampH + 4.0, 2.4, 2.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 132));
        for (let cc = 0; cc < nCand; cc++) {
            let ccx = lx0 + lampW * 0.5 + <f64>cc * (lampW + lampGap);
            let lit: f64 = cc < 3 ? clampD(<f64>sim.candleGlow[cc], 0.0, 1.0) : 0.0;
            this.drawLifeLamp(renderer, ccx, lifeCy, lampW, lampH, lit, time);
        }
        let clusterEnd = railX1;
        if (view.mode != 3) {
            let wickX = railX1 + (p ? 16.0 : (c ? 22.0 : 24.0));
            let wickW = p ? 150.0 : (c ? 230.0 : 260.0);
            let rightLimit = this.bw - this.pad - (p ? 250.0 : (c ? 290.0 : 280.0));
            let maxWick = rightLimit - wickX - 16.0;
            if (wickW > maxWick) { wickW = maxWick; }
            if (wickW > 46.0) {
                clusterEnd = wickX + wickW;
                let wickH = p ? 6.0 : (c ? 6.0 : 5.0);
                let wickY = lifeCy - wickH * 0.5;
                // Deep recessed gauge: dark trough, quarter ticks, and brass end
                // pips stay visible at zero so an empty wick never reads as a
                // finished divider line.
                this.fillRound(renderer, wickX, wickY, wickW, wickH, wickH * 0.5, Color.rgba(2, 2, 3, 232));
                this.fillRound(renderer, wickX + 1.0, wickY + 0.6, wickW - 2.0, wickH * 0.44, wickH * 0.22, Color.rgba(80, 64, 44, 88));
                this.strokeRound(renderer, wickX, wickY, wickW, wickH, wickH * 0.5, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 66));
                for (let q = 1; q < 4; q++) {
                    let qx = wickX + wickW * <f64>q * 0.25;
                    this.fillRound(renderer, qx - 0.7, wickY - 1.7, 1.4, wickH + 3.4, 0.7, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 72));
                }
                this.drawDiamond(renderer, wickX, lifeCy, 2.0, 2.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 142));
                this.drawDiamond(renderer, wickX + wickW, lifeCy, 2.0, 2.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 142));
                // Tutorial intro has no orb quota yet; progress() reports 1 for
                // that sentinel, so keep the gauge visibly empty until a clear
                // actually registers.
                let pr = sim.cleared <= 0 ? 0.0 : clampD(<f64>sim.progress(), 0.0, 1.0);
                if (pr > 0.002) {
                    let fw = wickW * pr;
                    if (fw < wickH) { fw = wickH; }
                    this.fillRoundGradHStops(renderer, wickX, wickY, fw, wickH, wickH * 0.5, [
                        GradientStop(0.0, Color.rgba(168, 122, 58, 245)),
                        GradientStop(0.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 255)),
                        GradientStop(1.0, Color.rgba(255, 230, 172, 240)),
                    ]);
                }
                let tx = wickX + wickW * pr;
                if (tx < wickX + 4.0) { tx = wickX + 4.0; }
                this.glowCircle(renderer, tx, lifeCy, 11.0, C_GOLD_R, C_GOLD_G, C_GOLD_B, 46);
                this.drawDiamond(renderer, tx, lifeCy, 2.8, 3.2, Color.rgba(255, 236, 190, 226));
            }
        }

        // Score / combo / best (right-aligned numeric rhythm, clean lining zeros)
        let rx = this.bw - this.pad;
        let sc = this.lblScoreCap;
        let capY = p ? this.topPad + 2.0 : (c ? this.topPad : this.topPad - 2.0);
        let capH = sc != null ? sc.th : 20.0;
        if (sc != null) {
            let dIdx = view.difficulty;
            if (dIdx < 0) { dIdx = 0; }
            if (dIdx > 3) { dIdx = 3; }
            sc.set(dIdx != DIFF_NORMAL ? DIFF_NAMES[dIdx] + " · SCORE" : "SCORE");
            let capW = sc.tw;
            this.drawLabel(renderer, sc, rx, capY, Color.rgba(240, 214, 160, 236), 2, 1.0, 1.0, true);
            this.drawDiamond(renderer, rx - capW - 11.0, capY + sc.th * 0.5, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 154));
        }
        let sv = this.lblScore;
        let scoreY = capY + capH + 2.0;
        if (p && scoreY < capY + 54.0) { scoreY = capY + 54.0; }
        if (c && scoreY < capY + 34.0) { scoreY = capY + 34.0; }
        let scoreBot = scoreY;
        if (sv != null) {
            sv.set(formatInt(<i32>Math.round(view.scoreShown)));
            let fitS = this.fitScale(sv, p ? 240.0 : (c ? 300.0 : 240.0));
            scoreBot = scoreY + sv.th * fitS;
            this.glowCircle(renderer, rx - sv.tw * fitS * 0.5, scoreY + sv.th * fitS * 0.5, sv.tw * fitS * 0.54 + 20.0, 255, 214, 150, 22);
            this.drawNumLabel(renderer, sv, rx, scoreY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 2, 1.0, fitS, true);
        }
        let combo = view.combo;
        let bestY = scoreBot + 8.0;
        if (combo >= 2) {
            let cb = this.lblCombo;
            if (cb != null) { cb.set("COMBO ×" + combo.toString()); }
            let cy2 = scoreBot + 8.0;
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
            this.drawNumLabel(renderer, cb, rx, cy2, Color.rgb(crC, cgC, cbC), 2, 1.0, popScale, true);
            let barW = p ? 156.0 : (c ? 128.0 : 140.0);
            let barH = p ? 4.5 : 4.0;
            let barX = rx - barW;
            let barY = cy2 + cbH + 2.0;
            this.fillRound(renderer, barX, barY, barW, barH, barH * 0.5, Color.rgba(8, 6, 5, 190));
            let cf = clampD(view.comboFrac, 0.0, 1.0);
            if (cf > 0.004) {
                let fillW = Math.max(barH, barW * cf);
                this.fillRound(renderer, barX, barY, fillW, barH, barH * 0.5, Color.rgba(crC, cgC, cbC, 238));
                this.glowCircle(renderer, barX + fillW, barY + barH * 0.5, 9.0, crC, cgC, cbC, 92);
                this.fillCircle(renderer, barX + fillW, barY + barH * 0.5, 2.1, Color.rgba(255, 246, 222, 240));
            }
            let subY = barY + barH + 4.0;
            let subH = 14.0;
            let cs = this.lblComboSub;
            if (cs != null) {
                cs.set("SCORE " + comboMultText(combo));
                let fitCS = this.fitScale(cs, p ? 230.0 : 200.0);
                subH = cs.th * fitCS;
                this.drawNumLabel(renderer, cs, rx, subY, Color.rgba(236, 220, 190, 204), 2, 1.0, fitCS, true);
            }
            bestY = subY + subH + 5.0;
        }
        if (view.bestScore > 0) {
            let bs = this.lblBest;
            if (bs != null) {
                bs.set("BEST " + formatInt(view.bestScore));
                let fitBS = this.fitScale(bs, p ? 230.0 : (c ? 260.0 : 230.0));
                this.drawNumLabel(renderer, bs, rx, bestY, Color.rgba(232, 216, 190, 190), 2, 1.0, fitBS, true);
                let bhalf = bs.tw * fitBS * 0.5 + 13.0;
                this.drawDiamond(renderer, rx - bhalf - 4.0, bestY + bs.th * fitBS * 0.5, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 140));
            }
        }

        // Veil-basin proximity telegraph: a closing ember ring at the gate and a
        // restrained warning line so players can feel the breach coming.
        let threat = clampD(view.threat, 0.0, 1.0);
        if (threat > 0.03) {
            let tt = (threat - 0.03) / 0.97;
            let tp = 0.5 + 0.5 * Math.sin(time * (5.5 + 4.5 * tt));
            let ba = view.basinX;
            let bb = view.basinY;
            if (ba > 8.0 && ba < this.bw - 8.0 && bb > 8.0 && bb < this.bh - 8.0) {
                let baseR = p ? 38.0 : 30.0;
                let ringR = baseR + 7.0 * tt + 3.0 * tp;
                this.glowRingAdd(renderer, ba, bb, baseR * 0.7, ringR + 18.0, 255, 140, 72,
                    clampA((108.0 + 88.0 * tt) * (0.55 + 0.45 * tp)));
                this.addStrokeCircle(renderer, ba, bb, ringR, 2.6 + 1.4 * tt,
                    Color.rgba(255, 172, 96, clampA(170.0 + 70.0 * tt)));
                this.addDashedArc(renderer, ba, bb, ringR + 9.0, 2.0,
                    Color.rgba(255, 226, 180, clampA(176.0 + 64.0 * tp)), time * 1.6, time * 1.6 + 4.5, 8);
            }
            let lt = this.lblThreat;
            if (lt != null) {
                lt.set(threat > 0.72 ? "BREACH IMMINENT" : "VEIL CLOSING");
                let ty = p ? this.topPad + 82.0 : this.topPad + 3.0;
                let tx = this.bw * 0.5 - lt.tw * 0.5;
                let tcol = threat > 0.72
                    ? Color.rgba(255, 178, 126, clampA(228.0 + 27.0 * tp))
                    : Color.rgba(252, 220, 168, 236);
                this.glowCircle(renderer, this.bw * 0.5, ty + lt.th * 0.5, lt.tw * 0.58 + 22.0,
                    255, 168, 92, clampA(18.0 + 34.0 * tt));
                this.drawLabel(renderer, lt, tx, ty, tcol, 0, 1.0, 1.0, false);
                this.addDiamond(renderer, tx - 16.0, ty + lt.th * 0.5, 3.0, 4.0, Color.rgba(255, 186, 120, clampA(160.0 + 70.0 * tt)));
                this.addDiamond(renderer, tx + lt.tw + 16.0, ty + lt.th * 0.5, 3.0, 4.0, Color.rgba(255, 186, 120, clampA(160.0 + 70.0 * tt)));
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
        let centerY = p ? this.bh - this.safeBot - 4.0 - 144.0 - 106.0 : this.bh - 98.0;
        let slide = (1.0 - a) * 14.0;
        let bandH = p ? 190.0 : 174.0;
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
    private drawBurstBanner(renderer: Renderer, time: f64, burstT: f64, kind: i32): void {
        let p = this.portrait;
        let c = this.compact;
        let maxT = burstT > 1.0 ? 1.4 : 1.0;
        let appear = clampD((maxT - burstT) / 0.12, 0.0, 1.0);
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
        let deny = kind == 2;
        let bt = this.lblBurst;
        if (bt != null) { bt.set(deny ? "BANISH NOT READY" : (kind == 1 ? "SPIRIT BURST" : "ECTO BURST")); }
        let fitB = bt != null ? this.fitScale(bt, this.bw - 260.0) : 1.0;
        let bTh = bt != null ? bt.th * fitB : 48.0;
        let sub = this.lblBurstSub;
        if (sub != null) { sub.set(deny ? "BUILD CHARGE WITH MATCHES" : (kind == 1 ? "THE VEIL RECOILS" : "THE SPIRITS SLOW")); }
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

    private drawPips(renderer: Renderer, x: f64, y: f64, step: i32, size: f64): void {
        // 8px-class diamond pips: gold active, dim future, hollow complete.
        let cur = step - 1;
        if (cur > 2) { cur = 2; }
        let gap = size * 2.5;
        for (let i = 0; i < 3; i++) {
            let px = x + <f64>i * gap;
            if (i == cur) {
                this.glowCircle(renderer, px, y, size * 2.2, C_GOLD_R, C_GOLD_G, C_GOLD_B, 92);
                this.drawDiamond(renderer, px, y, size, size, Color.rgba(255, 226, 160, 248));
                this.drawDiamond(renderer, px, y, size * 0.44, size * 0.44, Color.rgba(255, 246, 220, 236));
            } else if (i < cur) {
                // hollow complete
                let s = size * 0.88;
                this.drawLine(renderer, px, y - s, px + s, y, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 206));
                this.drawLine(renderer, px + s, y, px, y + s, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 206));
                this.drawLine(renderer, px, y + s, px - s, y, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 206));
                this.drawLine(renderer, px - s, y, px, y - s, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 206));
            } else {
                // Unstarted steps read as quiet hollow diamonds, never filled.
                let s = size * 0.74;
                let lc = Color.rgba(236, 222, 198, 114);
                this.drawLine(renderer, px, y - s, px + s, y, 1.15, lc);
                this.drawLine(renderer, px + s, y, px, y + s, 1.15, lc);
                this.drawLine(renderer, px, y + s, px - s, y, 1.15, lc);
                this.drawLine(renderer, px - s, y, px, y - s, 1.15, lc);
            }
        }
    }

    // Compact top hint strip for interactive tutorial steps on portrait/compact
    // stages; keeps the chain, launcher and aim guide fully visible while the
    // player aims and fires.
    private drawTutorialHintBar(renderer: Renderer, time: f64, tut: TutInfo, p: bool, c: bool, ease: f64): void {
        let card = this.tutCard;
        let w = card.w;
        let h = p ? 142.0 : 120.0;
        let x = card.x;
        // Clear the full top HUD cluster (level, candles, score, best).
        let y = p ? (this.topPad + 156.0) : (this.topPad + 132.0);
        y -= (1.0 - ease) * (p ? 12.0 : 10.0);
        this.tutHintRect.set(x, y, w, h);
        let rad = p ? 12.0 : 10.0;
        renderer.save();
        renderer.modulateOpacity(ease);
        this.fillRound(renderer, x, y + 4.0, w, h, rad, Color.rgba(0, 0, 0, 86));
        this.fillRoundGradStops(renderer, x, y, w, h, rad, [
            GradientStop(0.0, Color.rgba(34, 28, 22, 232)),
            GradientStop(0.5, Color.rgba(19, 15, 12, 240)),
            GradientStop(1.0, Color.rgba(9, 8, 7, 244)),
        ]);
        this.fillRoundGradStops(renderer, x + 1.0, y + 1.0, w - 2.0, Math.min(h * 0.36, 56.0), Math.max(1.0, rad - 1.0), [
            GradientStop(0.0, Color.rgba(255, 232, 184, 22)),
            GradientStop(1.0, Color.rgba(255, 232, 184, 0)),
        ]);
        this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, rad, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(146.0 + 40.0 * ease)));
        this.strokeRound(renderer, x + 3.6, y + 3.6, w - 7.2, h - 7.2, Math.max(1.0, rad - 2.0), 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 14));

        let skipW = p ? 128.0 : 112.0;
        let skipH = p ? 64.0 : 48.0;
        let skx = x + w - (p ? 22.0 : 16.0) - skipW;
        let sky = y + (h - skipH) * 0.5;
        this.tutSkipRect.set(skx, sky, skipW, skipH);
        let spSkip = this.prepControl(CTRL_GHOST);
        spSkip.label = this.lblTutSkip;
        spSkip.text = "SKIP";
        spSkip.hover = this.hoverFor(111, this.tutSkipRect);
        this.tmpRect.set(skx, sky, skipW, skipH);
        this.drawControl(renderer, this.tmpRect, spSkip);

        let side = p ? 28.0 : 24.0;
        let cx0 = x + side;
        let avail = skx - 18.0 - cx0;
        if (avail < 120.0) { avail = 120.0; }
        let rowY = y + (p ? 13.0 : 9.0);
        let stepL = this.lblTutStep;
        if (stepL != null) {
            stepL.set(tut.step == 1 ? "STEP 1 OF 3" : "STEP 2 OF 3");
            let stepMax = Math.max(60.0, avail * 0.45);
            let sScale = this.fitScale(stepL, stepMax);
            this.drawFit(renderer, stepL, cx0, rowY, Color.rgb(240, 214, 160), 0, 1.0, stepMax, false);
            let stepW = stepL.tw * sScale;
            let pipSize = p ? 11.5 : 10.5;
            this.drawPips(renderer, cx0 + stepW + pipSize + (p ? 12.0 : 10.0), rowY + stepL.th * stepL.vc, tut.step, pipSize);
        }
        let title = this.lblTutTitle;
        let titleY = rowY + (stepL != null ? stepL.th : 22.0) + (p ? 1.0 : 0.0);
        let titleH = 0.0;
        if (title != null) {
            title.set(tut.title);
            let tFit = this.fitScale(title, avail);
            titleH = title.th * tFit;
            this.drawFit(renderer, title, cx0, titleY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, avail, false);
        }
        let ah = this.lblTutAction;
        if (ah != null) {
            ah.set(this.actionHint(tut.step));
            let ringS = p ? 22.0 : 18.0;
            let gapR = p ? 12.0 : 9.0;
            let textMax = avail - ringS - gapR;
            let aFit = this.fitScale(ah, textMax);
            let textAnchor = cx0 + ringS + gapR - ah.tw * (1.0 - aFit) * 0.5;
            let cyHint = titleY + titleH + (p ? 15.0 : 12.0);
            let pulse = 0.5 + 0.5 * Math.sin(time * 4.4);
            let rcx = cx0 + ringS * 0.5;
            this.glowCircle(renderer, rcx, cyHint, ringS * 0.78, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(40.0 * pulse));
            this.drawActionArrow(renderer, rcx + ringS * 0.04, cyHint, ringS * 0.92, p ? 2.6 : 2.3, Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B));
            this.drawFit(renderer, ah, textAnchor, cyHint - ah.th * aFit * ah.vc, Color.rgb(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B), 0, 0.92, textMax, false);
        }
        renderer.restore();
    }

    private drawTutorial(renderer: Renderer, time: f64, view: PlayView, sim: Sim): void {
        let tut = view.tut;
        this.tutHintRect.set(-10000.0, -10000.0, 0.0, 0.0);
        if (!tut.on) {
            this.tutStepSeen = -1;
            return;
        }
        let p = this.portrait;
        let c = this.compact;

        if (tut.step != this.tutStepSeen || time < this.tutStepT) {
            this.tutStepSeen = tut.step;
            this.tutStepT = time;
        }
        let appT = clampD((time - this.tutStepT) / 0.34, 0.0, 1.0);
        let ease = 1.0 - (1.0 - appT) * (1.0 - appT);
        if ((p || c) && (tut.step == 1 || tut.step == 2)) {
            this.drawTutorialHintBar(renderer, time, tut, p, c, ease);
            return;
        }
        this.tutSkipRect.set(this.tutSkipCard.x, this.tutSkipCard.y, this.tutSkipCard.w, this.tutSkipCard.h);
        let hInt = clampD(tut.hintT, 0.0, 1.0);
        let card = this.tutCard;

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

        let wrongPulse = tut.hint == 1 ? hInt : 0.0;
        let goodPulse = tut.hint == 2 ? hInt : 0.0;
        this.fillRectGradV(renderer, 0.0, 0.0, this.bw, this.bh, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 86)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 132)),
        ]);
        this.glowCircle(renderer, x + w * 0.5, y + h * 0.5, w * 0.7, 0, 0, 0, 120);
        if (wrongPulse > 0.0) {
            this.glowCircle(renderer, x + w * 0.5, y + h * 0.5, w * 0.66, 255, 80, 70, clampA(70.0 * wrongPulse));
        } else if (goodPulse > 0.0) {
            this.glowCircle(renderer, x + w * 0.5, y + h * 0.5, w * 0.66, 255, 214, 140, clampA(70.0 * goodPulse));
        }
        let shakeX = 0.0;
        if (wrongPulse > 0.0) { shakeX = Math.sin(time * 62.0) * 4.0 * wrongPulse; }
        renderer.save();
        renderer.transform(Mat2D.withTranslation(<f32>shakeX, 0.0));
        // Smoked-glass card: soft gradient, sparse brass hairlines, quiet top highlight.
        this.fillRound(renderer, x, y + 4.0, w, h, rad, Color.rgba(0, 0, 0, 82));
        this.fillRoundGradStops(renderer, x, y, w, h, rad, [
            GradientStop(0.0, Color.rgba(34, 28, 22, 228)),
            GradientStop(0.5, Color.rgba(19, 15, 12, 238)),
            GradientStop(1.0, Color.rgba(9, 8, 7, 244)),
        ]);
        this.fillRoundGradStops(renderer, x + 1.0, y + 1.0, w - 2.0, Math.min(h * 0.36, 72.0), Math.max(1.0, rad - 1.0), [
            GradientStop(0.0, Color.rgba(255, 232, 184, 22)),
            GradientStop(1.0, Color.rgba(255, 232, 184, 0)),
        ]);
        this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, rad, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(146.0 + 40.0 * ease)));
        this.strokeRound(renderer, x + 3.6, y + 3.6, w - 7.2, h - 7.2, Math.max(1.0, rad - 2.0), 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 14));
        if (wrongPulse > 0.0) {
            this.strokeRound(renderer, x, y, w, h, rad, 2.8, Color.rgba(255, 96, 84, clampA(238.0 * wrongPulse)));
        } else if (goodPulse > 0.0) {
            this.strokeRound(renderer, x, y, w, h, rad, 2.8, Color.rgba(255, 222, 150, clampA(224.0 * goodPulse)));
        }

        // ---- Fixed header row: step indicator + pips (left), SKIP ghost plate (right)
        let side = p ? 40.0 : (c ? 30.0 : 34.0);
        let sk = this.tutSkipRect;
        let skx = sk.x + ox + shakeX;
        let sky = sk.y + oy;
        let headerCy = sky + sk.h * 0.5;
        let stepText = "WELCOME · 3 STEPS";
        if (tut.step == 1) { stepText = "STEP 1 OF 3"; }
        else if (tut.step == 2) { stepText = "STEP 2 OF 3"; }
        else if (tut.step == 3) { stepText = "STEP 3 OF 3"; }
        let stepL = this.lblTutStep;
        if (stepL != null) {
            stepL.set(stepText);
            let stepMax = Math.max(80.0, skx - 12.0 - (x + side) - 120.0);
            this.drawFit(renderer, stepL, x + side, this.vCenterTop(stepL, headerCy), Color.rgb(240, 214, 160), 0, 1.0, stepMax, false);
            let stepW = stepL.tw * this.fitScale(stepL, stepMax);
            let pipSize = p ? 12.5 : (c ? 11.5 : 8.0);
            this.drawPips(renderer, x + side + stepW + pipSize + (p ? 12.0 : (c ? 12.0 : 10.0)), headerCy, tut.step, pipSize);
        }
        let hovSkip = this.hoverFor(111, sk, true);
        this.tmpRect.set(skx, sky, sk.w, sk.h);
        let spSkip = this.prepControl(CTRL_GHOST);
        spSkip.label = this.lblTutSkip;
        spSkip.text = "SKIP";
        spSkip.hover = hovSkip;
        this.drawControl(renderer, this.tmpRect, spSkip);

        // ---- Content area (fixed top, no jump between steps)
        let contentTop = sky + sk.h + (p ? 16.0 : (c ? 8.0 : 10.0));
        let title = this.lblTutTitle;
        if (title != null) { title.set(tut.title); }
        let tMaxW = w - side * 2.0;
        let titleH = title != null ? title.th : 32.0;
        let tFit = title != null ? this.fitScale(title, tMaxW) : 1.0;
        if (title != null) {
            this.drawFit(renderer, title, x + side, contentTop, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, tMaxW, false);
            titleH = title.th * tFit;
        }
        let bodyY = contentTop + titleH + (p ? 8.0 : (c ? 4.0 : 6.0));
        let lineH = p ? 31.0 : (c ? 23.0 : 25.0);
        this.layoutTutLines(tut.body, this.tutBodyW);
        this.drawTutLines(renderer, x + side, bodyY, lineH);

        // ---- Fixed footer row: primary CTA (always right-aligned, same size) or gated caption
        let br = this.tutBtnDraw;
        br.set(this.tutBtnRect.x + ox + shakeX, this.tutBtnRect.y + oy, this.tutBtnRect.w, this.tutBtnRect.h);
        if (tut.button != "") {
            let bl = this.lblTutBtn;
            let spBtn = this.prepControl(CTRL_PRIMARY);
            spBtn.label = bl;
            spBtn.text = tut.button;
            spBtn.enabled = tut.pointerTappable;
            spBtn.pulse = true;
            spBtn.hover = this.hoverFor(110, this.tutBtnRect);
            this.drawControl(renderer, br, spBtn);
        } else {
            let cxA = br.cx();
            let cyA = br.cy();
            let pulse = 0.5 + 0.5 * Math.sin(time * 4.4);
            let wrongHint = tut.hint == 1 && hInt > 0.02;
            let goodHint = tut.hint == 2 && hInt > 0.02;
            let hintStr = this.actionHint(tut.step);
            let hcR: i32 = C_GOLD_R;
            let hcG: i32 = C_GOLD_G;
            let hcB: i32 = C_GOLD_B;
            let aHint = 0.84 + 0.16 * pulse;
            if (wrongHint) { hcR = 255; hcG = 124; hcB = 108; aHint = 1.0; }
            else if (goodHint) { hcR = C_GOLD_HI_R; hcG = C_GOLD_HI_G; hcB = C_GOLD_HI_B; aHint = 1.0; }
            let col = Color.rgb(hcR, hcG, hcB);
            let ah = this.lblTutAction;
            if (ah != null) { ah.set(hintStr); }
            let ringS = p ? 34.0 : (c ? 28.0 : 24.0);
            let gapR = p ? 12.0 : (c ? 10.0 : 10.0);
            let textMax = br.w - ringS - gapR;
            let aFit = ah != null ? this.fitScale(ah, textMax) : 1.0;
            let fullW = ah != null ? ah.tw : 0.0;
            let visW = fullW * aFit;
            // drawLabel scales about the text centre; position by visual edges
            // so shrink-to-fit text keeps a fixed gap from the action chevron.
            let rightEdge = br.x + br.w;
            let anchorX = rightEdge - fullW * (0.5 + 0.5 * aFit);
            let visLeft = rightEdge - visW;
            let iconX = visLeft - gapR - ringS * 0.5;
            if (iconX < br.x + ringS * 0.5) { iconX = br.x + ringS * 0.5; }
            let rcx = iconX;
            let rcy = cyA;
            // pulsing action arrow (never reads as a loading spinner)
            this.glowCircle(renderer, rcx, rcy, ringS * 0.78, hcR, hcG, hcB, clampA(42.0 * pulse));
            this.drawActionArrow(renderer, rcx + ringS * 0.04, rcy, ringS * 0.92, p ? 3.0 : (c ? 2.6 : 2.4), col);
            if (ah != null) {
                let ty2 = cyA - ah.th * aFit * ah.vc;
                this.drawFit(renderer, ah, anchorX, ty2, col, 0, aHint, textMax, false);
            }
        }
        renderer.restore(); // shake
        renderer.restore(); // opacity
    }

    private actionHint(step: i32): string {
        if (step == 2) { return "Swap, then match 3"; }
        return "Aim and fire to continue";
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

    // Shot / impact / pop VFX: muzzle pulse, comet trail, insertion ring, match-3 burst.
    private drawPlayVfx(renderer: Renderer, time: f64, view: PlayView): void {
        let p = this.portrait;
        let c = this.compact;
        // 1. Muzzle pulse at the launcher
        if (view.muzzleT > 0.004) {
            let t = clampD(view.muzzleT, 0.0, 1.0);
            let u = 1.0 - t;
            let hue = view.muzzleHue;
            if (hue < 0) { hue = 0; }
            if (hue > 4) { hue = 4; }
            let cr = HUE_R[hue]; let cg = HUE_G[hue]; let cb = HUE_B[hue];
            let base = view.heldR + (p ? 6.0 : 5.0);
            let rr = base + u * (p ? 72.0 : (c ? 56.0 : 60.0));
            let a = clampA(210.0 * t);
            this.glowRingAdd(renderer, view.aimSX, view.aimSY, rr * 0.55, rr * 1.08, cr, cg, cb, a);
            this.addStrokeCircle(renderer, view.aimSX, view.aimSY, rr, 2.4 + 1.2 * t, Color.rgba(this.mix(cr, 255, 0.35), this.mix(cg, 255, 0.35), this.mix(cb, 255, 0.35), a));
            for (let k = 0; k < 10; k++) {
                let aa = <f64>k * 0.6283185 + <f64>(hue) * 0.35;
                let ca = Math.cos(aa);
                let sa = Math.sin(aa);
                let r0 = base + u * 18.0 + (p ? 8.0 : 6.0);
                let r1 = base + u * (p ? 78.0 : (c ? 62.0 : 66.0)) * (0.82 + 0.24 * <f64>(k % 3));
                this.addLine(renderer, view.aimSX + ca * r0, view.aimSY + sa * r0, view.aimSX + ca * r1, view.aimSY + sa * r1, 2.6 * t, Color.rgba(this.mix(cr, 255, 0.28), this.mix(cg, 255, 0.28), this.mix(cb, 255, 0.28), clampA(220.0 * t)));
            }
        }
        // 2. Comet trail along the flying shot
        if (view.shotOn) {
            let hx = view.shotHX; let hy = view.shotHY;
            let tx = view.shotTX; let ty = view.shotTY;
            let dx = hx - tx; let dy = hy - ty;
            let len = Math.sqrt(dx * dx + dy * dy);
            let hue = view.shotHue;
            if (hue < 0) { hue = 0; }
            if (hue > 4) { hue = 4; }
            let cr = HUE_R[hue]; let cg = HUE_G[hue]; let cb = HUE_B[hue];
            if (len > 1.5) {
                let ux = dx / len; let uy = dy / len;
                let px = -uy; let py = ux;
                // layered comet ribbon (tail -> head)
                for (let i = 0; i < 7; i++) {
                    let f0 = <f64>i / 7.0;
                    let f1 = <f64>(i + 1) / 7.0;
                    let ax = tx + dx * f0; let ay = ty + dy * f0;
                    let bx = tx + dx * f1; let by = ty + dy * f1;
                    let al = 0.20 + 0.80 * f1;
                    this.addLine(renderer, ax, ay, bx, by, (p ? 15.0 : 12.0) * al, Color.rgba(cr, cg, cb, clampA(110.0 * al)));
                    this.addLine(renderer, ax, ay, bx, by, (p ? 6.0 : 5.0) * al, Color.rgba(this.mix(cr, 255, 0.55), this.mix(cg, 255, 0.55), this.mix(cb, 255, 0.55), clampA(222.0 * al)));
                }
                // braided sparks + tail beads
                for (let k = 0; k < 6; k++) {
                    let f = (<f64>k + 0.4) / 6.0;
                    let wob = Math.sin(time * 7.0 + <f64>k * 1.3) * (p ? 5.0 : 4.0) * (1.0 - f * 0.4);
                    let bx = tx + dx * f + px * wob;
                    let by = ty + dy * f + py * wob;
                    this.glowCircleAdd(renderer, bx, by, p ? 12.0 : 9.0, this.mix(cr, 255, 0.35), this.mix(cg, 255, 0.35), this.mix(cb, 255, 0.35), clampA(80.0 + 110.0 * f));
                    this.addDiamond(renderer, bx, by, 2.4, 2.4, Color.rgba(255, 240, 204, clampA(150.0 + 90.0 * f)));
                }
                // head sparkle (kept clear of scene orb core)
                this.glowCircleAdd(renderer, hx, hy, p ? 30.0 : 25.0, cr, cg, cb, 110);
                this.addDiamond(renderer, hx, hy, 3.6, 3.6, Color.rgba(255, 244, 212, 210));
                this.addLine(renderer, hx + px * (p ? 13.0 : 10.0), hy + py * (p ? 13.0 : 10.0), hx + px * (p ? 22.0 : 18.0), hy + py * (p ? 22.0 : 18.0), 2.0, Color.rgba(255, 240, 200, 180));
                this.addLine(renderer, hx - px * (p ? 13.0 : 10.0), hy - py * (p ? 13.0 : 10.0), hx - px * (p ? 22.0 : 18.0), hy - py * (p ? 22.0 : 18.0), 2.0, Color.rgba(255, 240, 200, 180));
            }
        }
        // 3. Impact / insertion ring + ripple + sparks
        if (view.impactT > 0.004) {
            let age = 1.0 - clampD(view.impactT, 0.0, 1.0);
            let a = clampD(1.0 - age, 0.0, 1.0);
            let hue = view.impactHue;
            if (hue < 0) { hue = 0; }
            if (hue > 4) { hue = 4; }
            let cr = HUE_R[hue]; let cg = HUE_G[hue]; let cb = HUE_B[hue];
            let base = p ? 24.0 : (c ? 18.0 : 20.0);
            let rr = base * 0.7 + age * (p ? 56.0 : (c ? 46.0 : 50.0));
            this.glowRingAdd(renderer, view.impactX, view.impactY, rr * 0.72, rr * 1.16, cr, cg, cb, clampA(125.0 * a));
            this.addStrokeCircle(renderer, view.impactX, view.impactY, rr, 1.0 + 2.0 * a, Color.rgba(this.mix(cr, 255, 0.40), this.mix(cg, 255, 0.40), this.mix(cb, 255, 0.40), clampA(165.0 * a)));
            for (let k = 0; k < 6; k++) {
                let aa = <f64>k * 1.0471976 + 0.18;
                let ca = Math.cos(aa);
                let sa = Math.sin(aa);
                let r0 = base * 0.8 + age * 12.0;
                let r1 = r0 + (p ? 26.0 : (c ? 22.0 : 24.0)) * (0.55 + 0.55 * <f64>(k % 3) * 0.5) * (0.4 + 0.6 * age);
                let col = (k % 2) == 0 ? Color.rgba(this.mix(cr, 255, 0.25), this.mix(cg, 255, 0.25), this.mix(cb, 255, 0.25), clampA(160.0 * a)) : Color.rgba(255, 232, 172, clampA(145.0 * a));
                this.addLine(renderer, view.impactX + ca * r0, view.impactY + sa * r0, view.impactX + ca * r1, view.impactY + sa * r1, 1.6 * a + 0.5, col);
                this.addDiamond(renderer, view.impactX + ca * r1, view.impactY + sa * r1, 1.5, 1.5, col);
            }
        }
        // 4. Match-3 pop burst + score flourish rays. Delayed a beat so the
        // impacted pearls visibly seat and compress before the spirit bursts.
        if (view.popT > 0.004) {
            let rawAge = 1.0 - clampD(view.popT, 0.0, 1.0);
            let delay = 0.13;
            if (rawAge > delay) {
                let age = (rawAge - delay) / (1.0 - delay);
                let a = clampD(1.0 - age, 0.0, 1.0);
                let hue = view.popHue;
                if (hue < 0) { hue = 0; }
                if (hue > 4) { hue = 4; }
                let cr = HUE_R[hue]; let cg = HUE_G[hue]; let cb = HUE_B[hue];
                let sz = 1.0 + <f64>(view.popCount > 8 ? 8 : view.popCount) * 0.09;
                let base = p ? 22.0 : (c ? 17.0 : 19.0);
                let rr = base * sz + age * (p ? 62.0 : (c ? 52.0 : 55.0)) * sz;
                this.glowRingAdd(renderer, view.popX, view.popY, rr * 0.62, rr * 1.20, cr, cg, cb, clampA(165.0 * a));
                this.addStrokeCircle(renderer, view.popX, view.popY, rr, 1.5 + 2.4 * a, Color.rgba(this.mix(cr, 255, 0.40), this.mix(cg, 255, 0.40), this.mix(cb, 255, 0.40), clampA(200.0 * a)));
                this.addDashedArc(renderer, view.popX, view.popY, rr * 1.26, 1.7, Color.rgba(255, 232, 172, clampA(132.0 * a)), age * 2.0, age * 2.0 + 6.2831853, 10);
                for (let k = 0; k < 9; k++) {
                    let aa = <f64>k * 0.6981317 + age * 0.8 + <f64>(hue) * 0.4;
                    let ca = Math.cos(aa);
                    let sa = Math.sin(aa);
                    let spike = 0.62 + 0.55 * <f64>((k * 3 + 1) % 4) * 0.333;
                    let r0 = rr * 0.34;
                    let r1 = r0 + (p ? 40.0 : (c ? 33.0 : 35.0)) * sz * spike * (0.35 + 0.65 * age);
                    let gold = (k % 4) == 0;
                    let col = gold ? Color.rgba(255, 236, 182, clampA(190.0 * a)) : Color.rgba(this.mix(cr, 255, 0.28), this.mix(cg, 255, 0.28), this.mix(cb, 255, 0.28), clampA(195.0 * a));
                    this.addLine(renderer, view.popX + ca * r0, view.popY + sa * r0, view.popX + ca * r1, view.popY + sa * r1, (gold ? 2.4 : 1.8) * a + 0.6, col);
                    this.addDiamond(renderer, view.popX + ca * r1, view.popY + sa * r1, gold ? 2.6 : 2.0, gold ? 3.0 : 2.3, col);
                }
                // restrained central glint
                let cr0 = (p ? 10.0 : 8.0) * sz * (1.0 - age * 0.45);
                this.addDiamond(renderer, view.popX, view.popY, cr0, cr0 * 1.2, Color.rgba(255, 238, 190, clampA(175.0 * a)));
                let fl = (p ? 30.0 : 24.0) * sz * (0.5 + 0.5 * age);
                this.addLine(renderer, view.popX - fl, view.popY, view.popX + fl, view.popY, 1.4 * a + 0.4, Color.rgba(255, 232, 172, clampA(120.0 * a)));
                this.addLine(renderer, view.popX, view.popY - fl * 0.75, view.popX, view.popY + fl * 0.75, 1.4 * a + 0.4, Color.rgba(255, 232, 172, clampA(120.0 * a)));
            }
        }
        // 5. Missed orb shattering at the rim: implosion glint + shard halo + rising wisps.
        if (view.missT > 0.004) {
            let age = 1.0 - clampD(view.missT, 0.0, 1.0);
            let a = clampD(1.0 - age, 0.0, 1.0);
            let hue = view.missHue;
            if (hue < 0) { hue = 0; }
            if (hue > 4) { hue = 4; }
            let cr = HUE_R[hue]; let cg = HUE_G[hue]; let cb = HUE_B[hue];
            let ir = this.mix(cr, 255, 0.42); let ig = this.mix(cg, 255, 0.42); let ib = this.mix(cb, 255, 0.42);
            let sz = p ? 1.18 : (c ? 0.86 : 1.0);
            let base = p ? 20.0 : (c ? 16.0 : 18.0);
            let rr = base + age * (p ? 98.0 : (c ? 78.0 : 82.0)) * sz;
            let burst = Math.sin(Math.min(age * 1.35, 1.0) * 3.14159);
            this.glowCircleAdd(renderer, view.missX, view.missY, rr * 0.62, cr, cg, cb, clampA(72.0 * a * (0.4 + 0.6 * burst)));
            this.glowRingAdd(renderer, view.missX, view.missY, rr * 0.68, rr * 1.20, cr, cg, cb, clampA(142.0 * a));
            this.addStrokeCircle(renderer, view.missX, view.missY, rr, 1.2 + 2.2 * a, Color.rgba(ir, ig, ib, clampA(192.0 * a)));
            this.addDashedArc(renderer, view.missX, view.missY, rr * 1.34, 1.6, Color.rgba(255, 234, 186, clampA(142.0 * a)), age * 2.6, age * 2.6 + 6.2831853, 12);
            for (let k = 0; k < 12; k++) {
                let aa = <f64>k * 0.5235988 + age * 0.55 + <f64>(hue) * 0.31;
                let ca = Math.cos(aa); let sa = Math.sin(aa);
                let spike = 0.56 + 0.52 * <f64>((k * 5 + 2) % 4) * 0.333;
                let r0 = base * 0.75 + age * 18.0;
                let r1 = r0 + (p ? 54.0 : (c ? 42.0 : 46.0)) * sz * spike * (0.32 + 0.68 * age);
                let gold = (k % 4) == 0;
                let col = gold
                    ? Color.rgba(255, 238, 194, clampA(186.0 * a))
                    : Color.rgba(ir, ig, ib, clampA(196.0 * a));
                this.addLine(renderer, view.missX + ca * r0, view.missY + sa * r0, view.missX + ca * r1, view.missY + sa * r1, (gold ? 2.4 : 1.7) * a + 0.5, col);
                this.addDiamond(renderer, view.missX + ca * r1, view.missY + sa * r1, gold ? 3.2 : 2.3, gold ? 3.6 : 2.6, col);
            }
            // drifting spirit wisps that curl upward as the glass fades
            let wn = p ? 6 : 5;
            for (let k = 0; k < wn; k++) {
                let f = (<f64>k + 0.5) / <f64>wn;
                let sway = Math.sin(time * 4.0 + <f64>k * 1.7) * (p ? 12.0 : 9.0) * age;
                let wx = view.missX + (f - 0.5) * (p ? 78.0 : 62.0) + sway;
                let wy = view.missY - age * (p ? 76.0 : 62.0) * (0.45 + 0.55 * f) - 6.0 * f;
                let wfade = a * (0.35 + 0.65 * burst);
                this.glowCircleAdd(renderer, wx, wy, p ? 9.0 : 7.0, ir, ig, ib, clampA(78.0 * wfade));
                this.addDiamond(renderer, wx, wy, 2.0 + 1.0 * (1.0 - age), 3.0 + 1.6 * (1.0 - age), Color.rgba(255, 242, 212, clampA(162.0 * wfade)));
            }
            let core = (p ? 18.0 : 14.0) * (1.0 - age) * (1.0 - age);
            if (core > 0.6) {
                this.addDiamond(renderer, view.missX, view.missY, core, core * 1.25, Color.rgba(255, 248, 228, clampA(210.0 * (1.0 - age))));
            }
        }
        // 7. Veil-basin breach: the haunted gate swallows the chain in a
        // spectral implosion, rolling shock rings and rising torch wisps.
        if (view.breachT > 0.004) {
            let age = 1.0 - clampD(view.breachT, 0.0, 1.0);
            let a = clampD(1.0 - age, 0.0, 1.0);
            let hue = view.breachHue;
            if (hue < 0) { hue = 0; }
            if (hue > 4) { hue = 0; }
            let cr0 = HUE_R[hue]; let cg0 = HUE_G[hue]; let cb0 = HUE_B[hue];
            // Veil energy leans cold aqua + antique gold regardless of pearl hue.
            let kr = 168.0; let kg = 232.0; let kb = 255.0;
            let cr = <i32>(<f64>cr0 * 0.42 + kr * 0.58);
            let cg = <i32>(<f64>cg0 * 0.42 + kg * 0.58);
            let cb = <i32>(<f64>cb0 * 0.42 + kb * 0.58);
            let sz = p ? 1.25 : (c ? 0.86 : 1.0);
            let base = p ? 26.0 : (c ? 20.0 : 22.0);
            let onset = clampD(1.0 - age * 3.2, 0.0, 1.0);
            let roll = Math.sin(Math.min(age * 1.25, 1.0) * 3.14159);
            // hot white-cyan flash at the basin at the instant of breach
            if (onset > 0.003) {
                this.glowCircleAdd(renderer, view.breachX, view.breachY, (p ? 76.0 : 60.0) * (0.55 + 0.45 * onset), cr, cg, cb, clampA(178.0 * onset));
                this.addDiamond(renderer, view.breachX, view.breachY, (p ? 21.0 : 16.0) * (0.45 + 0.75 * onset), (p ? 32.0 : 24.0) * (0.45 + 0.75 * onset), Color.rgba(255, 250, 232, clampA(226.0 * onset)));
            }
            // three staggered shock rings rolling out of the veil well
            let tiers = 3;
            for (let k = 0; k < tiers; k++) {
                let stag = <f64>k * 0.16;
                let ua = clampD((age - stag) / (1.0 - stag), 0.0, 1.0);
                if (age > stag && ua < 0.999) {
                    let aa2 = clampD(1.0 - ua, 0.0, 1.0);
                    let rr = base + ua * (p ? 168.0 : (c ? 132.0 : 140.0)) * sz * (1.0 - 0.10 * <f64>k);
                    this.glowRingAdd(renderer, view.breachX, view.breachY, rr * 0.74, rr * 1.12, cr, cg, cb, clampA((132.0 - 26.0 * <f64>k) * aa2));
                    this.addStrokeCircle(renderer, view.breachX, view.breachY, rr, (1.4 + 2.0 * aa2) * (1.0 - 0.16 * <f64>k), Color.rgba(this.mix(cr, 255, 0.28), this.mix(cg, 255, 0.28), this.mix(cb, 255, 0.28), clampA(178.0 * aa2)));
                    this.addDashedArc(renderer, view.breachX, view.breachY, rr * 1.18, 1.5, Color.rgba(255, 232, 174, clampA(124.0 * aa2)), ua * 3.4 + <f64>k, ua * 3.4 + 6.2831853 + <f64>k, 10);
                }
            }
            // spiralling veil arcs pulled down into the jewel
            let rrA = base * 1.2 + (1.0 - age) * (p ? 74.0 : 58.0) * sz;
            for (let k = 0; k < 2; k++) {
                let ph = age * 5.4 + <f64>k * 3.14159;
                this.addDashedArc(renderer, view.breachX, view.breachY, rrA * (1.0 - 0.26 * <f64>k), 2.2 * a + 0.5, Color.rgba(this.mix(cr, 255, 0.35), this.mix(cg, 255, 0.35), this.mix(cb, 255, 0.35), clampA(166.0 * a)), ph, ph + 4.35, 7);
            }
            // rising spectral torch wisps
            let wn = p ? 9 : 7;
            for (let k = 0; k < wn; k++) {
                let f = (<f64>k + 0.5) / <f64>wn;
                let spread = (f - 0.5) * (p ? 88.0 : 68.0);
                let lift = (p ? 126.0 : 98.0) * age * (0.42 + 0.58 * f);
                let sway = Math.sin(time * 4.6 + <f64>k * 1.9 + age * 4.0) * (10.0 + 8.0 * age);
                let wx = view.breachX + spread + sway;
                let wy = view.breachY - 8.0 - lift;
                let wfade = a * (0.4 + 0.6 * roll);
                this.glowCircleAdd(renderer, wx, wy, p ? 10.0 : 8.0, cr, cg, cb, clampA(92.0 * wfade));
                this.addDiamond(renderer, wx, wy, 1.8 + 1.8 * (1.0 - age), 2.8 + 2.6 * (1.0 - age), Color.rgba(255, 244, 216, clampA(184.0 * wfade)));
            }
            // vertical veil beam at the well, fading from the start burst
            if (roll > 0.02) {
                let bh = (p ? 128.0 : 94.0) * roll;
                this.addLine(renderer, view.breachX, view.breachY, view.breachX, view.breachY - bh, 12.0 * roll, Color.rgba(cr, cg, cb, clampA(58.0 * roll)));
                this.addLine(renderer, view.breachX, view.breachY, view.breachX, view.breachY - bh * 0.9, 3.2 * roll, Color.rgba(255, 244, 218, clampA(156.0 * roll)));
            }
        }
    }

    // Veil-basin drain: when the lead reaches the track end the front pearls
    // visibly spiral down through the opened well instead of teleport-rewinding.
    private drawDrainVfx(renderer: Renderer, time: f64, sim: Sim, view: PlayView): void {
        if (sim.drainFxT <= 0.002 || sim.drainCount <= 0) { return; }
        let p = this.portrait;
        let c = this.compact;
        let cx = view.basinX;
        let cy = view.basinY;
        let age = 1.0 - clampD(<f64>sim.drainFxT, 0.0, 1.0);
        let open = clampD(age / 0.11, 0.0, 1.0);
        let fade = clampD((1.0 - age) / 0.16, 0.0, 1.0);
        let rx = (p ? 54.0 : (c ? 42.0 : 48.0)) * open;
        let ry = rx * 0.46;
        if (rx < 1.0 || fade <= 0.001) { return; }

        // Soft spectral rim, dark throat, and rotating inner currents.
        this.fillEllipse(renderer, cx, cy, rx * 1.55, ry * 1.85, Color.rgba(84, 176, 238, clampA(30.0 * fade)));
        this.fillEllipse(renderer, cx, cy, rx, ry, Color.rgba(2, 5, 10, clampA(238.0 * fade)));
        this.fillEllipse(renderer, cx, cy + ry * 0.10, rx * 0.76, ry * 0.68, Color.rgba(0, 2, 6, clampA(236.0 * fade)));
        let sw = 0.5 + 0.5 * Math.sin(time * 10.0 + age * 9.0);
        this.strokeEllipse(renderer, cx, cy + ry * 0.04, rx * 0.84, ry * 0.72, 1.8, Color.rgba(124, 216, 255, clampA((56.0 + 72.0 * sw) * fade)));
        this.strokeEllipse(renderer, cx, cy + ry * 0.12, rx * 0.54, ry * 0.44, 1.3, Color.rgba(255, 220, 164, clampA(74.0 * fade)));
        // Counter-rotating dashed current hints in the back of the throat.
        this.addDashedArc(renderer, cx, cy + ry * 0.05, rx * 0.62, 1.5, Color.rgba(168, 228, 255, clampA(116.0 * fade)), age * 8.0, age * 8.0 + 4.4, 6);
        this.addDashedArc(renderer, cx, cy + ry * 0.05, rx * 0.82, 1.3, Color.rgba(255, 226, 170, clampA(82.0 * fade)), -age * 6.4, -age * 6.4 + 3.6, 6);

        // Four leading pearls peel off the procession and spiral down the well.
        let orbR = view.heldR > 8.0 ? view.heldR : 20.0;
        if (p) { orbR = orbR * 0.98; } else { orbR = orbR * 0.93; }
        let k = 0;
        while (k < sim.drainCount) {
            let delay = 0.042 * <f64>k;
            let u = (age - delay) / 0.56;
            if (u > 0.0 && u < 1.0) {
                let hue = sim.drainHue[k];
                if (hue < 0) { hue = 0; }
                if (hue > 4) { hue = 4; }
                let dir = (k & 1) == 0 ? 1.0 : -1.0;
                let ang = <f64>k * 1.57 + u * 5.1 * dir;
                let swirl = Math.cos(ang) * rx * (0.74 * (1.0 - u * 0.74) + 0.08);
                let ox = cx + swirl;
                let oy = cy - ry * (1.62 - 3.05 * u) + Math.sin(ang) * ry * 0.32 * (1.0 - u * 0.45);
                let rr = orbR * (1.0 - 0.38 * u);
                if (rr > 2.0) {
                    let cr = HUE_R[hue]; let cg = HUE_G[hue]; let cb = HUE_B[hue];
                    this.glowCircleAdd(renderer, ox, oy, rr * 2.1, cr, cg, cb, clampA(88.0 * (1.0 - u * 0.62)));
                    // brief motion streak behind each descending pearl
                    let sdx = -Math.sin(ang) * dir;
                    let sdy = -1.0;
                    this.addLine(renderer, ox - sdx * rr * 1.4, oy - sdy * rr * 1.7, ox, oy, rr * 0.24, Color.rgba(cr, cg, cb, clampA(70.0 * (1.0 - u * 0.5))));
                    this.drawHueOrb(renderer, ox, oy, rr, hue, time);
                }
            }
            k += 1;
        }

        // Front lip covers the half of each orb that has sunk below the mouth.
        this.fillEllipseFront(renderer, cx, cy, rx, ry, Color.rgba(2, 5, 10, clampA(240.0 * fade)));
        this.strokeEllipse(renderer, cx, cy, rx, ry, 2.6, Color.rgba(255, 224, 168, clampA(164.0 * fade)));
        this.strokeEllipse(renderer, cx, cy, rx * 1.045, ry * 1.09, 1.3, Color.rgba(130, 220, 255, clampA(116.0 * fade)));

        // Final gulp glint deep in the well as the last pearl drops.
        let gulp = clampD(1.0 - Math.abs(age - 0.48) / 0.28, 0.0, 1.0);
        if (gulp > 0.01) {
            this.glowCircleAdd(renderer, cx, cy + ry * 0.24, rx * 0.42 * gulp, 165, 228, 255, clampA(82.0 * gulp * fade));
            this.fillEllipse(renderer, cx, cy + ry * 0.20, rx * 0.30 * gulp, ry * 0.26 * gulp, Color.rgba(224, 246, 255, clampA(150.0 * gulp * fade)));
        }
    }

    // One braided guide-thread segment; alpha is scaled down on reflected legs.
    private drawGuideSegment(renderer: Renderer, time: f64, x0In: f64, y0In: f64, x1: f64, y1: f64, cr: i32, cg: i32, cb: i32, ir: i32, ig: i32, ib: i32, p: bool, c: bool, pulse: f64, shimmer: f64, weight: f64, chevrons: bool, startPad: f64): void {
        let dx = x1 - x0In;
        let dy = y1 - y0In;
        let len = Math.sqrt(dx * dx + dy * dy);
        if (len <= startPad + 12.0) { return; }
        let ux = dx / len;
        let uy = dy / len;
        let px = -uy;
        let py = ux;
        let s0 = startPad;
        if (s0 > len * 0.45) { s0 = len * 0.45; }
        let s1 = len - 2.0;
        let x0 = x0In + ux * s0;
        let y0 = y0In + uy * s0;
        let x1c = x0In + ux * s1;
        let y1c = y0In + uy * s1;
        let sh = shimmer * weight;
        this.addLine(renderer, x0, y0, x1c, y1c, p ? 10.5 : 8.4, Color.rgba(cr, cg, cb, clampA(34.0 * sh)));
        this.addLine(renderer, x0, y0, x1c, y1c, p ? 5.4 : 4.4, Color.rgba(cr, cg, cb, clampA(74.0 * sh)));
        this.addLine(renderer, x0, y0, x1c, y1c, p ? 2.2 : 1.8, Color.rgba(ir, ig, ib, clampA(180.0 * sh)));
        let count = <i32>clampD((s1 - s0) / 22.0, 3.0, 32.0);
        for (let i = 0; i < count; i++) {
            let f = (<f64>i + 0.5) / <f64>count;
            let bx = x0 + (x1c - x0) * f;
            let by = y0 + (y1c - y0) * f;
            let amp = (p ? 4.8 : 4.0) * (1.0 - 0.35 * f) * weight;
            let side = (i & 1) == 0 ? 1.0 : -1.0;
            let weave = Math.sin(f * <f64>count * 1.9 + time * 2.8) * amp * side;
            let wx = bx + px * weave;
            let wy = by + py * weave;
            if ((i % 2) == 0) {
                this.glowCircleAdd(renderer, wx, wy, p ? 6.4 : 5.2, cr, cg, cb, clampA((86.0 - 26.0 * f) * weight));
                this.addDiamond(renderer, wx, wy, p ? 2.2 : 1.9, p ? 2.2 : 1.9, Color.rgba(ir, ig, ib, clampA((214.0 - 58.0 * f) * weight)));
            } else {
                this.addDiamond(renderer, wx, wy, p ? 1.5 : 1.3, p ? 1.5 : 1.3, Color.rgba(cr, cg, cb, clampA((168.0 - 44.0 * f) * weight)));
            }
        }
        let bp = time * 0.72;
        let bu = bp - Math.floor(bp);
        let bx2 = x0 + (x1c - x0) * bu;
        let by2 = y0 + (y1c - y0) * bu;
        this.glowCircleAdd(renderer, bx2, by2, p ? 12.0 : 10.0, ir, ig, ib, clampA((104.0 + 26.0 * pulse) * weight));
        this.addDiamond(renderer, bx2, by2, p ? 2.8 : 2.4, p ? 2.8 : 2.4, Color.rgba(255, 248, 226, clampA(234.0 * weight)));
        this.addDiamond(renderer, bx2, by2, p ? 1.3 : 1.1, p ? 1.3 : 1.1, Color.rgba(cr, cg, cb, clampA(224.0 * weight)));
        if (chevrons) {
            let cLen = Math.min(13.0, len * 0.16);
            let cHalf = cLen * 0.58;
            let cPos = s0 + Math.min(10.0, len * 0.05);
            for (let k = 0; k < 2; k++) {
                let cp = cPos + <f64>k * 14.0;
                if (cp + cLen < len - 10.0) {
                    let tx = x0In + ux * cp;
                    let ty = y0In + uy * cp;
                    let wx = tx - ux * cLen;
                    let wy = ty - uy * cLen;
                    let aCh = clampA((198.0 - 56.0 * <f64>k) * (0.84 + 0.16 * pulse));
                    let ccol = Color.rgba(ir, ig, ib, aCh);
                    this.addLine(renderer, wx + px * cHalf, wy + py * cHalf, tx, ty, p ? 2.4 : 2.0, ccol);
                    this.addLine(renderer, wx - px * cHalf, wy - py * cHalf, tx, ty, p ? 2.4 : 2.0, ccol);
                }
            }
        }
    }

    // Spectral aim guide: additive braided thread, launcher chevrons, target-orb ring + insertion marker.
    private drawZumaAim(renderer: Renderer, time: f64, view: PlayView, sim: Sim): void {
        if (!view.aimOn || sim.state != STATE_PLAYING) { return; }
        let p = this.portrait;
        let c = this.compact;
        let sx = view.aimSX;
        let sy = view.aimSY;
        let ex = view.aimEX;
        let ey = view.aimEY;
        let armed = sim.burstArmed;
        let hue = armed ? 4 : sim.heldHue;
        if (hue < 0) { hue = 0; }
        if (hue > 4) { hue = 4; }
        let cr = HUE_R[hue]; let cg = HUE_G[hue]; let cb = HUE_B[hue];
        let pulse = 0.5 + 0.5 * Math.sin(time * (armed ? 6.4 : 4.2));
        let shimmer = 0.88 + 0.12 * Math.sin(time * 3.4);

        // Held-orb seating: subtle brass cradle arc with tiny hue jewels (no white halo/ring).
        let heldR = view.heldR;
        if (heldR < 14.0) { heldR = 14.0; }
        let cradleR = heldR + (p ? 10.0 : (c ? 8.0 : 8.0));
        this.drawArc(renderer, sx, sy, cradleR + 1.4, p ? 4.0 : 3.2, Color.rgba(6, 5, 4, 130), 0.15 * 3.14159, 0.85 * 3.14159, 16);
        this.drawArc(renderer, sx, sy, cradleR, p ? 2.0 : 1.7, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 176), 0.15 * 3.14159, 0.85 * 3.14159, 16);
        for (let k = 0; k < 2; k++) {
            let aa = (0.24 + <f64>k * 0.36) * 3.14159;
            let jx = sx + Math.cos(aa) * cradleR;
            let jy = sy + Math.sin(aa) * cradleR;
            this.addDiamond(renderer, jx, jy, 2.2, 2.6, Color.rgba(cr, cg, cb, 212));
        }

        // Clamp the endpoint along the aim ray so guide/markers never clip off-screen.
        let r = p ? 16.0 : (c ? 13.0 : 14.0);
        let mx = r + 14.0;
        let myTop = 92.0;
        let myBot = this.bh - this.safeBot - r - 14.0;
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
        // Playable shots keep only a short directional thread near the launcher.
        // The tutorial (practice) may draw the full guide, but no target-orb
        // reticle or predicted insertion diamond is ever shown.
        let rawDx = ex - sx;
        let rawDy = ey - sy;
        let rawLen = Math.sqrt(rawDx * rawDx + rawDy * rawDy);
        let shortLen = p ? 132.0 : (c ? 116.0 : 118.0);
        let maxLen = sim.practice ? 1000000.0 : shortLen;
        if (rawLen > maxLen) {
            ex = sx + rawDx * (maxLen / rawLen);
            ey = sy + rawDy * (maxLen / rawLen);
        }
        let dx = ex - sx;
        let dy = ey - sy;
        let len = Math.sqrt(dx * dx + dy * dy);

        // Spectral braided thread from launcher mouth -> contact/snap point.
        // Regular shots read as a cold cyan-white spirit thread (clear of brass
        // rails); only the armed Spirit Burst burns gold.
        let gcR = armed ? 255 : 82;
        let gcG = armed ? 212 : 188;
        let gcB = armed ? 128 : 255;
        let giR = armed ? 255 : 222;
        let giG = armed ? 244 : 245;
        let giB = armed ? 210 : 255;
        if (len > heldR + 14.0) {
            this.drawGuideSegment(renderer, time, sx, sy, ex, ey, gcR, gcG, gcB, giR, giG, giB, p, c, pulse, shimmer, 1.0, armed, heldR + (p ? 12.0 : 9.0));
        }

        // Quiet open diamond at the end of the guide (never a rune on a pearl).
        let mr = Math.max(5.0, heldR * 0.22);
        this.glowCircleAdd(renderer, ex, ey, mr * 2.2, cr, cg, cb, clampA(42.0 + 20.0 * pulse));
        this.addDiamond(renderer, ex, ey, mr * 0.78, mr * 1.02, Color.rgba(255, 240, 206, clampA(190.0 + 34.0 * pulse)));
        this.addDiamond(renderer, ex, ey, mr * 0.34, mr * 0.48, Color.rgba(cr, cg, cb, 218));
    }

    // Glass orb preview in the shared 5-hue spirit palette (amber/teal/violet/crimson/bone).
    // Mirrors the 3D pearl: clear crystal cap with a polished specular arc over
    // layered hue liquid, soft caustic pools and a crisp glass rim (no hard seam).
    private drawHueOrb(renderer: Renderer, cx: f64, cy: f64, r: f64, hue: i32, time: f64): void {
        let h = hue;
        if (h < 0) { h = 0; }
        if (h > 4) { h = 4; }
        let cr = HUE_R[h];
        let cg = HUE_G[h];
        let cb = HUE_B[h];
        let rv: f32 = <f32>r;
        let cxv: f32 = <f32>cx;
        let cyv: f32 = <f32>cy;
        let sh = clampD(r * 0.42, 8.0, 16.0);
        this.fillEllipse(renderer, cx, cy + r * 0.94, r * 0.94, sh * 0.44, Color.rgba(4, 3, 3, 150));
        this.glowCircle(renderer, cx, cy, r * 2.05, cr, cg, cb, 76);
        let br = r + 2.6;
        this.fillCircle(renderer, cx, cy + 1.0, br + 1.4, Color.rgba(20, 13, 8, 214));
        this.strokeCircle(renderer, cx, cy, br, 2.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 214));
        this.strokeCircle(renderer, cx, cy, br - 1.6, 1.0, Color.rgba(255, 244, 214, 92));

        // Dark crystal cap (translucent smoky glass body).
        this.fillCircle(renderer, cx, cy, r, Color.rgba(mix(cr, 13, 0.60), mix(cg, 16, 0.55), mix(cb, 20, 0.52), 252));
        this.fillCircle(renderer, cx - r * 0.12, cy - r * 0.16, r * 0.72, Color.rgba(mix(cr, 36, 0.34), mix(cg, 38, 0.31), mix(cb, 44, 0.29), 200));

        // Curved liquid body: meniscus climbs the glass walls, dips at center.
        let xe = rv * 0.985;
        let yc = cyv + rv * 0.10;
        let dip = rv * 0.13;
        let surf = new Path();
        surf.moveTo(Vector.xy(cxv - xe, yc - dip));
        for (let k = 1; k <= 14; k++) {
            let t = -1.0 + 2.0 * <f32>k / 14.0;
            let sx = cxv + xe * t;
            let sy = yc - dip * (1.0 - t * t) + rv * 0.025 * <f32>Math.sin(<f64>(t * 4.6 + <f32>h * 1.1));
            surf.lineTo(Vector.xy(sx, sy));
        }
        // follow the bottom glass contour back to the start
        let aR: f32 = -0.22;
        let aL: f32 = 3.14159265 + 0.22;
        for (let k = 1; k <= 20; k++) {
            let a = aR + (aL - aR) * <f32>k / 20.0;
            surf.lineTo(Vector.xy(
                cxv + rv * 0.975 * <f32>Math.cos(<f64>a),
                cyv + rv * 0.975 * <f32>Math.sin(<f64>a)));
        }
        surf.close();
        let pf = this.paintFill;
        pf.gradient = null;
        pf.blendMode = BlendMode.srcOver;
        pf.color = Color.rgba(mix(cr, 14, 0.42), mix(cg, 10, 0.44), mix(cb, 10, 0.42), 250);
        renderer.drawPath(surf, pf);
        // Soft liquid inner depth + luminous swirl core + bottom caustic pool.
        // Layered low-alpha ellipses replace the old hard meniscus stripe so the
        // tray reads as polished crystal liquid, never a white split shell.
        this.glowCircle(renderer, cx, cy + r * 0.44, r * 0.68, cr, cg, cb, 146);
        this.fillEllipse(renderer, cx, cy + r * 0.28, r * 0.60, r * 0.46,
            Color.rgba(mix(cr, 255, 0.08), mix(cg, 255, 0.10), mix(cb, 255, 0.12), 54));
        this.fillEllipse(renderer, cx - r * 0.04, cy + r * 0.38, r * 0.44, r * 0.30,
            Color.rgba(mix(cr, 255, 0.26), mix(cg, 255, 0.26), mix(cb, 255, 0.32), 76));
        this.fillEllipse(renderer, cx - r * 0.10, cy + r * 0.64, r * 0.36, r * 0.13,
            Color.rgba(mix(cr, 255, 0.66), mix(cg, 255, 0.64), mix(cb, 255, 0.58), 66));
        this.drawArc(renderer, cx, cy, r * 0.78, <f32>Math.max(1.0, r * 0.040),
            Color.rgba(mix(cr, 255, 0.52), mix(cg, 255, 0.52), mix(cb, 255, 0.56), 58), 0.58, 2.08, 14);

        // Glass shell: dark thick lower rim, bright cool key-side Fresnel arc,
        // broad studio softbox highlight on the upper-left shoulder, and a
        // secondary window reflection opposite it.
        this.drawArc(renderer, cx, cy, r * 0.94, <f32>Math.max(1.4, r * 0.075),
            Color.rgba(228, 242, 255, 86), 3.50, 5.30, 14);
        this.drawArc(renderer, cx, cy, r * 0.84, <f32>Math.max(1.2, r * 0.065),
            Color.rgba(mix(cr, 255, 0.45), mix(cg, 255, 0.45), mix(cb, 255, 0.45), 150), 3.56, 4.86, 12);
        this.fillEllipse(renderer, cx - r * 0.32, cy - r * 0.40, r * 0.25, r * 0.12,
            Color.rgba(255, 251, 240, 190));
        this.fillEllipse(renderer, cx - r * 0.38, cy - r * 0.44, r * 0.10, r * 0.055,
            Color.rgba(255, 255, 250, 232));
        this.fillEllipse(renderer, cx + r * 0.34, cy - r * 0.34, r * 0.085, r * 0.050,
            Color.rgba(232, 244, 255, 96));
        this.drawArc(renderer, cx, cy, r * 0.76, <f32>Math.max(1.0, r * 0.045),
            Color.rgba(186, 222, 255, 72), 0.42, 1.32, 10);
        // subtle breathing inner glint (very small, never a pulsing blob)
        let pu = 0.5 + 0.5 * Math.sin(time * 3.4 + <f64>h * 1.3);
        this.fillEllipse(renderer, cx - r * 0.36, cy - r * 0.42, r * 0.07, r * 0.038,
            Color.rgba(255, 250, 238, clampA(120.0 + 50.0 * pu)));
    }

    // Spirit Burst control: rune plaque beside the dock (desktop) or above it
    // (portrait). It shows charge fill, lights READY, and ARMED for a bomb shot.
    private drawBanishPlaque(renderer: Renderer, sim: Sim, time: f64, gx: f64, gy: f64, gw: f64, gh: f64, show: bool): void {
        if (!show) {
            this.abilityRect.set(-10000.0, -10000.0, 0.0, 0.0);
            return;
        }
        let p = this.portrait;
        let c = this.compact;
        let aw = p ? 300.0 : (c ? 196.0 : 170.0);
        let ah = p ? 88.0 : (c ? 76.0 : 80.0);
        let bx = 0.0;
        let by = 0.0;
        // Right-aligned directly above the held/next/swap tray, clear of the
        // front track lanes on desktop and compact landscape.
        bx = gx + gw - aw;
        by = gy - ah - 10.0;
        if (bx < 8.0) { bx = 8.0; }
        if (by < 8.0) { by = 8.0; }
        this.abilityRect.set(bx, by, aw, ah);
        let ready = sim.burstMeter >= BURST_READY;
        let armed = sim.burstArmed;
        let active = ready || armed;
        let hov = this.hoverFor(122, this.abilityRect, true);
        let pulse = 0.5 + 0.5 * Math.sin(time * (armed ? 6.6 : 4.0));
        let ar: i32 = armed ? 156 : 255;
        let ag: i32 = armed ? 238 : 221;
        let ab: i32 = armed ? 255 : 152;
        let lift = 1.5 * hov;
        let y0 = by - lift;
        if (active) {
            this.glowCircle(renderer, bx + aw * 0.5, y0 + ah * 0.5, aw * 0.62, ar, ag, ab,
                clampA((armed ? 46.0 : 32.0) * (0.55 + 0.45 * pulse) + 22.0 * hov));
        }
        this.fillRound(renderer, bx - 1.0, y0 + 4.0, aw + 2.0, ah, ah * 0.31, Color.rgba(0, 0, 0, 120));
        if (armed) {
            this.fillRoundGrad(renderer, bx, y0, aw, ah, ah * 0.30, Color.rgba(28, 44, 50, 252), Color.rgba(8, 16, 20, 254));
        } else if (ready) {
            this.fillRoundGrad(renderer, bx, y0, aw, ah, ah * 0.30, Color.rgba(45, 33, 19, 252), Color.rgba(17, 12, 8, 254));
        } else {
            this.fillRoundGrad(renderer, bx, y0, aw, ah, ah * 0.30, Color.rgba(29, 24, 19, 250), Color.rgba(11, 9, 8, 252));
        }
        let edgeA = active ? clampA(150.0 + 84.0 * pulse + 20.0 * hov) : clampA(82.0 + 26.0 * hov);
        this.strokeRound(renderer, bx + 0.6, y0 + 0.6, aw - 1.2, ah - 1.2, ah * 0.30, 1.25, Color.rgba(ar, ag, ab, edgeA));
        this.strokeRound(renderer, bx + 3.4, y0 + 3.4, aw - 6.8, ah - 6.8, Math.max(1.0, ah * 0.30 - 1.8), 0.9, Color.rgba(255, 246, 224, 18));
        let rr = ah * 0.29;
        let cx0 = bx + ah * 0.48;
        let cy0 = y0 + ah * 0.5;
        this.fillCircle(renderer, cx0, cy0, rr + 3.2, Color.rgba(5, 5, 6, 244));
        this.strokeCircle(renderer, cx0, cy0, rr + 3.2, 1.1, Color.rgba(ar, ag, ab, active ? clampA(132.0 + 80.0 * pulse) : 86));
        this.strokeCircle(renderer, cx0, cy0, rr + 0.6, 3.4, Color.rgba(84, 72, 54, 190));
        this.drawArc(renderer, cx0, cy0, rr + 0.6, 3.2, Color.rgba(255, 244, 220, 34), -1.5707963, 4.7123890, 28);
        let frac = clampD(<f64>sim.burstMeter, 0.0, 1.0);
        if (armed) {
            this.drawArc(renderer, cx0, cy0, rr + 0.6, 4.0, Color.rgba(ar, ag, ab, clampA(220.0 + 30.0 * pulse)), -1.5707963, 4.7123890, 28);
            this.addDashedArc(renderer, cx0, cy0, rr + 7.0, 1.5, Color.rgba(170, 240, 255, clampA(140.0 + 80.0 * pulse)), time * 2.2, time * 2.2 + 6.2831853, 8);
        } else if (frac > 0.004) {
            let endA = -1.5707963 + 6.2831853 * frac;
            this.drawArc(renderer, cx0, cy0, rr + 0.6, 3.8, Color.rgba(ar, ag, ab, ready ? clampA(210.0 + 35.0 * pulse) : 214), -1.5707963, endA, 28);
            let exx = cx0 + Math.cos(endA) * (rr + 0.6);
            let eyy = cy0 + Math.sin(endA) * (rr + 0.6);
            if (ready) {
                this.glowCircle(renderer, exx, eyy, rr * 0.28, ar, ag, ab, clampA(110.0 + 50.0 * pulse));
            } else {
                this.fillCircle(renderer, exx, eyy, 2.4, Color.rgba(255, 244, 214, 228));
            }
        }
        if (active) {
            this.glowCircle(renderer, cx0, cy0, rr * 0.88, ar, ag, ab, clampA(64.0 + 30.0 * pulse));
        }
        let icon = active ? Color.rgba(ar, ag, ab, clampA(230.0 + 25.0 * pulse)) : Color.rgba(192, 168, 130, 210);
        this.drawDiamond(renderer, cx0, cy0, rr * 0.34, rr * 0.48, icon);
        this.drawDiamond(renderer, cx0, cy0, rr * 0.13, rr * 0.19, Color.rgba(10, 11, 14, 224));
        if (armed) {
            let a0 = time * 1.7;
            let k = 0;
            while (k < 4) {
                let aa = a0 + <f64>k * 1.5707963;
                let d0 = rr * 0.58;
                let d1 = rr * (0.82 + 0.10 * pulse);
                this.addLine(renderer, cx0 + Math.cos(aa) * d0, cy0 + Math.sin(aa) * d0,
                    cx0 + Math.cos(aa) * d1, cy0 + Math.sin(aa) * d1, 1.7,
                    Color.rgba(190, 246, 255, clampA(180.0 + 50.0 * pulse)));
                k += 1;
            }
        }
        let tx = bx + ah * 0.83;
        let tw = bx + aw - 12.0 - tx;
        let bl = this.lblBanish;
        if (bl != null) {
            bl.set("BANISH");
            let tc = active ? Color.rgba(255, 247, 226, 250) : Color.rgba(232, 208, 170, 226);
            this.drawFit(renderer, bl, tx, y0 + ah * 0.13, tc, 0, 1.0, tw, active);
        }
        let bs = this.lblBanishSub;
        if (bs != null) {
            let pct = ready ? 100 : <i32>(Math.round(<f64>sim.burstMeter * 100.0));
            if (!ready && pct > 99) { pct = 99; }
            let sub = armed ? "ARMED · FIRE" : (ready ? (p ? "READY · TAP" : "READY · B") : "CHARGE " + pct.toString() + "%");
            bs.set(sub);
            let sc = armed ? Color.rgba(180, 240, 255, 244) : (ready ? Color.rgba(255, 224, 160, clampA(220.0 + 30.0 * pulse)) : Color.rgba(230, 206, 172, 226));
            this.drawFit(renderer, bs, tx, y0 + ah * 0.57, sc, 0, 1.0, tw, false);
        }
    }

    // Bottom-right Zuma control dock: next-orb preview + SWAP button (desktop/touch).
    private drawZumaControls(renderer: Renderer, sim: Sim, time: f64, view: PlayView): void {
        let p = this.portrait;
        let c = this.compact;
        let tut = view.tut;
        let cardShown = tut.on && (tut.step == 0 || tut.step == 3);
        if (cardShown) {
            this.swapRect.set(-10000.0, -10000.0, 0.0, 0.0);
            this.abilityRect.set(-10000.0, -10000.0, 0.0, 0.0);
            this.playDockRect.set(-10000.0, -10000.0, 0.0, 0.0);
            return;
        }
        let gw = 0.0;
        let gh = 0.0;
        let gx = 0.0;
        let gy = 0.0;
        if (p) {
            let margin = Math.max(this.pad, 46.0);
            let cssCap = 430.0 / this.k;
            gw = this.bw - margin * 2.0;
            if (gw > cssCap) { gw = cssCap; }
            gh = 144.0;
            gx = this.bw * 0.5 - gw * 0.5;
            gy = this.bh - this.safeBot - 4.0 - gh;
        } else if (c) {
            gw = 360.0;
            gh = 112.0;
            gx = this.bw - this.pad - gw;
            gy = this.bh - this.safeBot - 2.0 - gh;
        } else {
            gw = 380.0;
            gh = 92.0;
            gx = this.bw - this.pad - gw;
            gy = this.bh - this.safeBot - 10.0 - gh;
        }
        // Lift desktop/compact dock clear of the start banner's title lockup.
        if (!p && !tut.on && view.startBanner > 0.0) {
            let bandH = 174.0;
            let centerY = this.bh - 98.0;
            let bandTop = centerY - bandH * 0.5;
            let bandBot = centerY + bandH * 0.5;
            let halfW = 0.0;
            let st = this.lblStartTitle;
            if (st != null) {
                let fitS = this.fitScale(st, this.bw - 200.0);
                halfW = st.tw * fitS * 0.5;
            }
            if (halfW < 160.0) { halfW = 160.0; }
            halfW += 40.0;
            let bx0 = this.bw * 0.5 - halfW;
            let bx1 = this.bw * 0.5 + halfW;
            if (gx < bx1 && gx + gw > bx0 && gy < bandBot && gy + gh > bandTop) {
                gy = bandTop - 12.0 - gh;
            }
        }
        if (gx < 8.0) { gx = 8.0; }
        if (gy < 8.0) { gy = 8.0; }
        this.playDockRect.set(gx, gy, gw, gh);

        // Smoked-glass / bronze tray seat with stronger opaque backing.
        let rad = p ? 22.0 : (c ? 18.0 : 16.0);
        this.fillRound(renderer, gx - 2.0, gy + 6.0, gw + 4.0, gh, rad, Color.rgba(0, 0, 0, 128));
        this.fillRound(renderer, gx, gy + 3.0, gw, gh, rad, Color.rgba(0, 0, 0, 86));
        this.fillRoundGradStops(renderer, gx, gy, gw, gh, rad, [
            GradientStop(0.0, Color.rgba(32, 26, 20, 252)),
            GradientStop(0.52, Color.rgba(17, 13, 11, 253)),
            GradientStop(1.0, Color.rgba(7, 6, 6, 255)),
        ]);
        let shH = Math.min(gh * 0.40, 42.0);
        this.fillRoundGradStops(renderer, gx + 1.0, gy + 1.0, gw - 2.0, shH, Math.max(1.0, rad - 1.0), [
            GradientStop(0.0, Color.rgba(255, 232, 184, 20)),
            GradientStop(1.0, Color.rgba(255, 232, 184, 0)),
        ]);
        this.strokeRound(renderer, gx + 0.6, gy + 0.6, gw - 1.2, gh - 1.2, rad, 1.25, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 158));
        this.strokeRound(renderer, gx + 3.6, gy + 3.6, gw - 7.2, gh - 7.2, Math.max(1.0, rad - 2.0), 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 15));

        // HELD + NEXT swatches (same jewel material; exact sim.heldHue / sim.nextHue)
        let leftW = p ? 276.0 : (c ? 174.0 : 194.0);
        let splitX = gx + leftW;
        let orbR = p ? 29.0 : (c ? 22.0 : 20.0);
        let heldCX = gx + leftW * 0.28;
        let nextCX = gx + leftW * 0.72;
        let capY = gy + (p ? 15.0 : (c ? 10.0 : 10.0));
        let orbCY = gy + gh * (p ? 0.64 : (c ? 0.64 : 0.65));
        if (sim.heldHue != this.zumaHeldSeen || time < this.zumaHeldT) {
            this.zumaHeldSeen = sim.heldHue;
            this.zumaHeldT = time;
        }
        if (sim.nextHue != this.zumaNextSeen || time < this.zumaNextT) {
            this.zumaNextSeen = sim.nextHue;
            this.zumaNextT = time;
        }
        let hPopT = clampD((time - this.zumaHeldT) / 0.22, 0.0, 1.0);
        let hPop = 1.0 + 0.10 * (1.0 - hPopT) * (1.0 - hPopT);
        let nPopT = clampD((time - this.zumaNextT) / 0.22, 0.0, 1.0);
        let nPop = 1.0 + 0.10 * (1.0 - nPopT) * (1.0 - nPopT);
        this.drawHueOrb(renderer, heldCX, orbCY, orbR * hPop, sim.heldHue, time);
        this.drawHueOrb(renderer, nextCX, orbCY, orbR * nPop, sim.nextHue, time);
        if (sim.burstArmed) {
            let bp = 0.5 + 0.5 * Math.sin(time * 6.6);
            this.glowCircle(renderer, heldCX, orbCY, orbR * 2.35, 255, 232, 176, clampA(88.0 + 42.0 * bp));
            this.strokeCircle(renderer, heldCX, orbCY, orbR + 5.5 + 1.5 * bp, 2.0, Color.rgba(170, 240, 255, clampA(178.0 + 56.0 * bp)));
            this.addDashedArc(renderer, heldCX, orbCY, orbR + 10.0 + 2.0 * bp, 1.4, Color.rgba(255, 236, 184, clampA(140.0 * bp + 72.0)), -time * 1.6, -time * 1.6 + 6.2831853, 8);
        }
        let capLbl = this.lblNextCap;
        if (capLbl != null) {
            capLbl.set("HELD");
            this.drawFit(renderer, capLbl, heldCX, capY, Color.rgba(240, 214, 160, 236), 1, 1.0, leftW * 0.40, true);
            capLbl.set("NEXT");
            this.drawFit(renderer, capLbl, nextCX, capY, Color.rgba(240, 214, 160, 236), 1, 1.0, leftW * 0.40, true);
        }
        // Hairline divider with a tiny diamond
        this.drawLine(renderer, splitX, gy + gh * 0.20, splitX, gy + gh * 0.80, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 78));
        this.drawDiamond(renderer, splitX, gy + gh * 0.5, 3.0, 3.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 138));

        // SWAP plaque (right-aligned, generous height)
        let swMargin = p ? 13.0 : (c ? 10.0 : 11.0);
        let swX = splitX + (p ? 14.0 : (c ? 12.0 : 14.0));
        let swY = gy + swMargin;
        let swW = gx + gw - swMargin - swX;
        let swH = gh - swMargin * 2.0;
        this.tmpRect.set(swX, swY, swW, swH);
        this.swapRect.set(swX, swY, swW, swH);
        let against = this.lblSwap;
        let canSwap = sim.heldHue != sim.nextHue || (tut.on && tut.step == 2);
        let hovSw = this.hoverFor(121, this.tmpRect, canSwap);
        let spSwap = this.prepControl(CTRL_GHOST);
        spSwap.label = against;
        spSwap.text = "SWAP";
        spSwap.icon = CTRL_ICON_SWAP;
        spSwap.pulse = false;
        spSwap.enabled = canSwap;
        spSwap.hover = hovSw;
        this.drawControl(renderer, this.tmpRect, spSwap);
        this.drawBanishPlaque(renderer, sim, time, gx, gy, gw, gh, !tut.on && view.startBanner <= 0.82);

        // Quiet start-of-run control hint (bottom-left, clear of the dock and banner lockup)
        if (!p && !tut.on && view.startBanner > 0.0) {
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

        // Quiet the table underside / flat backdrop below the playfield so the
        // dock never floats over hard cut-out wedges on portrait tablets.
        let scrimH = p ? 300.0 : (c ? 140.0 : 76.0);
        this.fillRectGradV(renderer, 0.0, this.bh - scrimH, this.bw, scrimH, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
            GradientStop(0.58, Color.rgba(4, 3, 3, 86)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 196)),
        ]);
        this.drawPlayVfx(renderer, time, view);
        this.drawDrainVfx(renderer, time, sim, view);
        this.drawZumaAim(renderer, time, view, sim);
        this.drawTopHud(renderer, sim, time, view);
        if (!view.tut.on) {
            this.drawStartBanner(renderer, sim, time, view.startBanner, view);
        }
        this.drawZumaControls(renderer, sim, time, view);
        this.drawTutorial(renderer, time, view, sim);
        this.drawBurstBanner(renderer, time, view.burstT, view.burstKind);
    }

    // ---- screens

    private drawTitleDailyChip(renderer: Renderer, time: f64, state: HomeState, dock: Rect, c: bool, p: bool): void {
        // Plain top-left status line (not a bordered pill): the Daily button carries the READY tag.
        let chip = this.lblChip;
        if (chip == null) { return; }
        let done = state.dailyDone;
        let streak = state.dailyStreak;
        let txt = p ? "DAILY READY" : "DAILY SÉANCE READY";
        if (done) {
            if (streak > 1) {
                txt = p ? "DONE · " + streak.toString() + "d" : "DONE · " + streak.toString() + "-DAY STREAK";
            } else {
                txt = p ? "DAILY COMPLETE" : "TODAY COMPLETE";
            }
        }
        chip.set(txt);
        let leftEdge = this.diffRect.x < this.muteRect.x ? this.diffRect.x : this.muteRect.x;
        let maxW = leftEdge - this.pad - 34.0;
        if (maxW < 120.0) { maxW = 120.0; }
        let cy = this.muteRect.cy();
        let startX = this.pad;
        let dotP = 0.5 + 0.5 * Math.sin(time * 2.1);
        if (done) {
            this.drawCheck(renderer, startX, cy, 5.2, Color.rgba(232, 206, 156, 240));
        } else {
            this.glowCircle(renderer, startX, cy, 12.0 + 2.0 * dotP, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(54.0 + 34.0 * dotP));
            this.drawDiamond(renderer, startX, cy, 3.6, 3.6, Color.rgba(255, 222, 156, 238));
        }
        let col = done ? Color.rgb(236, 222, 196) : Color.rgb(244, 226, 188);
        this.drawFit(renderer, chip, startX + 15.0, this.vCenterTop(chip, cy), col, 0, 1.0, maxW - 15.0, true);
    }

    drawTitle(renderer: Renderer, time: f64, muted: bool, difficulty: i32, state: HomeState): void {
        this.beginFrame(time);
        this.lastRoot = 0;
        let p = this.portrait;
        let c = this.compact;
        let cx = this.bw * 0.5;
        let dock = this.titleDock;

        // Backdrop scrims protect the type without veiling the séance hero.
        if (p) {
            this.fillRectGradV(renderer, 0.0, 0.0, this.bw, this.topPad + 340.0, [
                GradientStop(0.0, Color.rgba(4, 3, 3, 168)),
                GradientStop(0.55, Color.rgba(4, 3, 3, 62)),
                GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
            ]);
            let sy = Math.max(200.0, dock.y - 160.0);
            this.fillRectGradV(renderer, 0.0, sy, this.bw, this.bh - sy, [
                GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
                GradientStop(0.45, Color.rgba(4, 3, 3, 96)),
                GradientStop(1.0, Color.rgba(4, 3, 3, 188)),
            ]);
        } else {
            let topH = c ? 190.0 : 250.0;
            this.fillRectGradV(renderer, 0.0, 0.0, this.bw, topH, [
                GradientStop(0.0, Color.rgba(4, 3, 3, 192)),
                GradientStop(0.55, Color.rgba(4, 3, 3, 88)),
                GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
            ]);
            if (c) {
                // Compact landscapes: feather the lowest board orbs into the
                // dock shadow so no half-orb is sliced by its straight top edge.
                let sy = dock.y - 126.0;
                this.fillRectGradV(renderer, 0.0, sy, this.bw, this.bh - sy, [
                    GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
                    GradientStop(0.36, Color.rgba(4, 3, 3, 190)),
                    GradientStop(0.58, Color.rgba(4, 3, 3, 240)),
                    GradientStop(0.80, Color.rgba(4, 3, 3, 252)),
                    GradientStop(1.0, Color.rgba(4, 3, 3, 255)),
                ]);
            } else {
                let sy = dock.y - 120.0;
                // Opaque enough at the bottom edge to sink the launcher dais fully
                // beneath the title dock instead of clipping it at the viewport rim.
                this.fillRectGradV(renderer, 0.0, sy, this.bw, this.bh - sy, [
                    GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
                    GradientStop(0.48, Color.rgba(4, 3, 3, 106)),
                    GradientStop(0.76, Color.rgba(4, 3, 3, 240)),
                    GradientStop(1.0, Color.rgba(4, 3, 3, 255)),
                ]);
            }
            if (!c) {
                // Soft dark veil behind the wordmark keeps track orbs from
                // glowing through the title lettering.
                this.glowCircle(renderer, cx, 86.0, 575.0, 4, 3, 3, 176);
            }
        }

        // Wordmark lockup, measured so tagline + ornament rule never collide.
        let wm = this.lblWordmark;
        if (wm != null) { wm.set("SPECTRAL SORT"); }
        let lcx = cx;
        let wmY = 0.0;
        let wmMax = 0.0;
        if (p) {
            wmY = this.topPad + 104.0;
            wmMax = Math.min(this.bw - 96.0, 660.0);
            this.glowCircle(renderer, lcx, wmY + 46.0, 380.0, 4, 3, 3, 142);
        } else if (c) {
            wmY = this.topPad + 56.0;
            wmMax = Math.min(this.bw - this.pad * 2.0 - 220.0, 880.0);
        } else {
            wmY = 44.0;
            wmMax = Math.min(this.bw - this.pad * 2.0 - 80.0, 820.0);
            // Narrow landscape (iPad 4:3 class): keep the wordmark clear of
            // the DIFF/SOUND chips instead of letting the chip row dim it.
            if (this.diffRect.x < cx + wmMax * 0.5 + 28.0) {
                wmY = this.muteRect.y + this.muteRect.h + 24.0;
            }
        }
        let wmSc = wm != null ? this.fitScale(wm, wmMax) : 1.0;
        let wmH = wm != null ? wm.th * wmSc : 60.0;
        if (wm != null) {
            if (c) { this.glowCircle(renderer, lcx, wmY + wmH * 0.5, 330.0, 4, 3, 3, 140); }
            let wl = c ? 180.0 : (p ? 230.0 : 300.0);
            this.glowCircle(renderer, lcx, wmY + wmH * 0.5, wl, 255, 214, 150, 22);
            this.drawFit(renderer, wm, lcx, wmY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, wmMax, true);
            let halfW = wm.tw * wmSc * 0.5;
            let midY = wmY + wmH * 0.5;
            let reach = p ? 64.0 : (c ? 100.0 : 180.0);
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
        let sub = this.lblSubtitle;
        if (sub != null) { sub.set("A Haunted Flow of Spirits"); }
        let subY = wmY + wmH + (p ? 0.0 : (c ? -1.0 : -8.0));
        let subMax = p ? this.bw - this.pad * 2.0 - 40.0 : (c ? this.bw - this.pad * 2.0 - 120.0 : 720.0);
        this.drawFit(renderer, sub, lcx, subY, Color.rgb(242, 221, 176), 1, 1.0, subMax, true);
        let subH = sub != null ? sub.th * this.fitScale(sub, subMax) : 20.0;
        let ry = subY + subH + (p ? 6.0 : (c ? 3.0 : 0.0));
        let rHalf = c ? Math.min(170.0, this.bw * 0.18) : (p ? 128.0 : 176.0);
        let breath = <i32>(140.0 + 34.0 * (0.5 + 0.5 * Math.sin(time * 1.6)));
        this.drawOrnamentRule(renderer, lcx, ry, rHalf, breath, 1.2, c ? 3.6 : 3.2);

        // Plain top-left status (no duplicate pill); Daily button carries the READY tag.
        this.drawTitleDailyChip(renderer, time, state, dock, c, p);

        // Low dark-glass strip behind desktop/compact navigation (keeps hero intact).
        if (!p) {
            let dr = dock;
            let rad = clampD(dr.h * 0.20, 8.0, 14.0);
            this.fillRound(renderer, dr.x, dr.y + 8.0, dr.w, dr.h, rad, Color.rgba(0, 0, 0, 92));
            this.fillRoundGradStops(renderer, dr.x, dr.y, dr.w, dr.h, rad, [
                GradientStop(0.0, Color.rgba(26, 22, 18, 214)),
                GradientStop(0.45, Color.rgba(14, 11, 9, 226)),
                GradientStop(1.0, Color.rgba(6, 5, 5, 236)),
            ]);
            this.fillRoundGradStops(renderer, dr.x + 1.0, dr.y + 1.0, dr.w - 2.0, Math.min(dr.h * 0.42, 42.0), Math.max(1.0, rad - 1.0), [
                GradientStop(0.0, Color.rgba(255, 236, 198, 18)),
                GradientStop(1.0, Color.rgba(255, 236, 198, 0)),
            ]);
            this.strokeRound(renderer, dr.x + 0.6, dr.y + 0.6, dr.w - 1.2, dr.h - 1.2, rad, 1.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 108));
            this.strokeRound(renderer, dr.x + 3.6, dr.y + 3.6, dr.w - 7.2, dr.h - 7.2, Math.max(1.0, rad - 2.0), 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 14));
        }

        // Primary CTA
        let primaryText = "BEGIN THE SÉANCE";
        if (state.hasProgress) {
            let cl = state.contLevel;
            if (cl < 1) { cl = 1; }
            if (cl > 300) { cl = 300; }
            primaryText = "CONTINUE · LEVEL " + pad2(cl);
        }
        let spA = this.prepControl(CTRL_PRIMARY);
        spA.label = this.lblPrimary;
        spA.text = primaryText;
        spA.pulse = true;
        spA.hover = this.hoverFor(0, this.titleA);
        this.drawControl(renderer, this.titleA, spA);

        // Channels
        let spB = this.prepControl(CTRL_SECONDARY);
        spB.label = this.lblMenu;
        spB.text = "CHAPTERS";
        spB.hover = this.hoverFor(1, this.titleB);
        this.drawControl(renderer, this.titleB, spB);
        let spC = this.prepControl(CTRL_SECONDARY);
        spC.label = this.lblMenu;
        spC.subLabel = this.lblMenuSub;
        spC.text = "DAILY SÉANCE";
        spC.daily = true;
        spC.done = state.dailyDone;
        spC.streak = state.dailyStreak;
        spC.hover = this.hoverFor(2, this.titleC);
        this.drawControl(renderer, this.titleC, spC);
        let spD = this.prepControl(CTRL_SECONDARY);
        spD.label = this.lblMenu;
        spD.text = "WEEKLY HAUNT";
        spD.hover = this.hoverFor(3, this.titleD);
        this.drawControl(renderer, this.titleD, spD);
        let spE = this.prepControl(CTRL_SECONDARY);
        spE.label = this.lblMenu;
        spE.text = "MIDNIGHT LOOP";
        spE.hover = this.hoverFor(4, this.titleE);
        this.drawControl(renderer, this.titleE, spE);
        let spF = this.prepControl(CTRL_SECONDARY);
        spF.label = this.lblMenu;
        spF.text = "SPIRIT ALBUM";
        spF.hover = this.hoverFor(5, this.titleF);
        this.drawControl(renderer, this.titleF, spF);

        // Sound chip (top-right): matching engraved ghost plate, minimal line speaker.
        let mr = this.muteRect;
        let spM = this.prepControl(CTRL_GHOST);
        spM.label = this.lblMute;
        spM.text = muted ? "SOUND OFF" : "SOUND ON";
        spM.icon = muted ? CTRL_ICON_SPEAKER_OFF : CTRL_ICON_SPEAKER;
        spM.muted = muted;
        spM.tone = 1;
        spM.radius = 4.0;
        spM.lift = 1.0;
        spM.hover = this.hoverFor(6, mr);
        this.drawControl(renderer, mr, spM);

        // Difficulty chip: cycles Novice / Normal / Hard / Nightmare.
        let diffR = this.diffRect;
        let spDiff = this.prepControl(CTRL_GHOST);
        spDiff.label = this.lblDiff;
        let di = difficulty;
        if (di < 0) { di = 0; }
        if (di > 3) { di = 3; }
        spDiff.text = "DIFF · " + DIFF_NAMES[di];
        spDiff.tone = 1;
        spDiff.radius = 4.0;
        spDiff.lift = 1.0;
        spDiff.hover = this.hoverFor(7, diffR);
        this.drawControl(renderer, diffR, spDiff);
    }

    drawChapters(renderer: Renderer, time: f64, maxLevel: i32, stars: StaticArray<i32>): void {
        this.beginFrame(time);
        this.lastRoot = 1;
        let p = this.portrait;
        let c = this.compact;
        this.chapMaxLevel = maxLevel;
        this.dimScreen(renderer, 116);
        this.fillRectGradV(renderer, 0.0, 0.0, this.bw, this.bh, [
            GradientStop(0.0, Color.rgba(5, 4, 3, 150)),
            GradientStop(0.32, Color.rgba(5, 4, 3, 44)),
            GradientStop(0.75, Color.rgba(4, 3, 3, 30)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 138)),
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
            let mn = w < h ? w : h;
            let rad = clampD(mn * 0.055, 8.0, 14.0);
            let pd = clampD(mn * 0.062, 10.0, 20.0);
            let tR = CHAP_TOP_R[ch]; let tG = CHAP_TOP_G[ch]; let tB = CHAP_TOP_B[ch];
            let bR = CHAP_BOT_R[ch]; let bG = CHAP_BOT_G[ch]; let bB = CHAP_BOT_B[ch];
            let aR = CHAP_ACC_R[ch]; let aG = CHAP_ACC_G[ch]; let aB = CHAP_ACC_B[ch];
            if (current) {
                let pl = 0.5 + 0.5 * Math.sin(time * 2.4 + <f64>ch * 0.4);
                this.glowCircle(renderer, x + w * 0.5, y + h * 0.5, w * 0.58, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(34.0 + 26.0 * pl));
            }
            this.fillRound(renderer, x, y + 4.0, w, h, rad, Color.rgba(0, 0, 0, 72));
            if (unlocked) {
                let topC = Color.rgba(this.mix(30, tR, 0.30), this.mix(24, tG, 0.24), this.mix(18, tB, 0.18), 198);
                let midC = Color.rgba(this.mix(20, tR, 0.14), this.mix(16, tG, 0.11), this.mix(12, tB, 0.09), 212);
                let botC = Color.rgba(this.mix(10, bR, 0.32), this.mix(8, bG, 0.24), this.mix(7, bB, 0.20), 228);
                this.fillRoundGradStops(renderer, x, y, w, h, rad, [
                    GradientStop(0.0, topC),
                    GradientStop(0.52, midC),
                    GradientStop(1.0, botC),
                ]);
                // atmospheric chapter accent glow + landmark motif + serif numeral watermark
                this.glowCircle(renderer, x + w * 0.76, y + h * 0.26, w * 0.46, aR, aG, aB, 40);
                this.drawChapterMotif(renderer, ch, x + w * 0.42, y + h * 0.12, w * 0.54, h * 0.68, aR, aG, aB, 52);
                if (numL != null) {
                    numL.set(romanNum(ch + 1));
                    let nsc = (h * 0.52) / numL.th;
                    if (nsc > 4.5) { nsc = 4.5; }
                    let nyW = y + h * 0.50 - numL.th * nsc * 0.5;
                    this.drawLabel(renderer, numL, x + w * 0.78, nyW, Color.rgba(aR, aG, aB, 48), 1, 1.0, nsc, false);
                }
                if (hov > 0.01) {
                    this.fillRound(renderer, x + 1.0, y + 1.0, w - 2.0, h - 2.0, Math.max(1.0, rad - 1.0), Color.rgba(240, 204, 142, clampA(13.0 * hov)));
                }
                this.fillRoundGradStops(renderer, x + 1.0, y + 1.0, w - 2.0, h * 0.34, Math.max(1.0, rad - 1.0), [
                    GradientStop(0.0, Color.rgba(255, 238, 206, clampA(18.0 + 8.0 * hov))),
                    GradientStop(1.0, Color.rgba(255, 238, 206, 0)),
                ]);
                // Single clear selected treatment: outer gold border + glow only (no inset brackets).
                if (current) {
                    this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, rad, 2.2, Color.rgba(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B, 242));
                    this.strokeRound(renderer, x + 3.4, y + 3.4, w - 6.8, h - 6.8, Math.max(1.0, rad - 2.0), 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 96));
                } else {
                    this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, rad, 1.15, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(78.0 + 84.0 * hov)));
                }
                this.strokeRound(renderer, x + 3.0, y + 3.0, w - 6.0, h - 6.0, Math.max(1.0, rad - 2.0), 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 16));
            } else {
                // Locked chapter plaques are opaque: the scene's bright glass
                // orbs behind the grid must never bleed through card text.
                this.fillRoundGradStops(renderer, x, y, w, h, rad, [
                    GradientStop(0.0, Color.rgba(27, 23, 18, 252)),
                    GradientStop(0.55, Color.rgba(19, 16, 13, 254)),
                    GradientStop(1.0, Color.rgba(12, 10, 8, 255)),
                ]);
                this.drawChapterMotif(renderer, ch, x + w * 0.42, y + h * 0.12, w * 0.54, h * 0.68, 188, 176, 156, 26);
                this.strokeRound(renderer, x + 0.6, y + 0.6, w - 1.2, h - 1.2, rad, 1.05, Color.rgba(204, 190, 166, 58));
            }

            // top row: chapter tag + star total (high-contrast counts)
            let tagY = y + pd * 0.62;
            let tagH = tagL != null ? this.textH(tagL) : 20.0;
            let shortTag = w < 280.0;
            let starR = clampD(h * 0.032, 6.5, 9.0);
            let starReserve = 0.0;
            if (unlocked && starL != null) {
                starL.set(sSum.toString() + " / 75");
                starReserve = starL.tw + starR * 2.0 + 12.0;
            }
            if (tagL != null) {
                tagL.set(shortTag ? ("CH. " + romanNum(ch + 1)) : ("CHAPTER " + romanNum(ch + 1)));
                this.drawFit(renderer, tagL, x + pd, tagY, unlocked ? Color.rgb(244, 218, 162) : Color.rgba(222, 210, 190, 206), 0, 1.0, w - pd * 2.0 - starReserve, true);
            }
            if (unlocked && starL != null) {
                let tw = starL.tw;
                let sxr = x + w - pd;
                this.drawStar(renderer, sxr - tw - starR - 6.0, tagY + starL.th * 0.5, starR, Color.rgb(255, 218, 138), true);
                this.drawNumLabel(renderer, starL, sxr, tagY, Color.rgb(250, 238, 214), 2, 1.0, 1.0, true);
            }

            // chapter name (serif, left aligned, wrapped up to 2 lines) + bottom wick
            let barH = clampD(h * 0.022, 4.0, 5.5);
            let barY = y + h - pd * 0.62 - barH;
            let hintB = hintL != null ? this.textH(hintL) + 10.0 : 0.0;
            if (nameL != null) {
                let nTh = this.textH(nameL);
                let nLH = nTh * 1.06;
                let nm = CHAPTER_NAMES[ch];
                let nameMaxW = w - pd * 2.0 - w * 0.24;
                if (nameMaxW < 90.0) { nameMaxW = w - pd * 2.0; }
                let lines = this.wrapInto(nameL, nm, nameMaxW, 2, this.wrapA);
                let blockH = <f64>lines * nLH;
                let regionTop = tagY + tagH + pd * 0.55;
                let regionBot = y + h - pd * 0.62 - hintB;
                let ny = regionTop + (regionBot - regionTop - blockH) * 0.5;
                if (ny < regionTop) { ny = regionTop; }
                let nameCol = unlocked ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgba(228, 216, 198, 208);
                this.drawWrappedLines(renderer, nameL, this.wrapA, lines, x + pd, ny, nLH, nameCol, 0, true);
            }

            if (unlocked) {
                let barW = w - pd * 2.0;
                // recessed warm track with hairline (not a grey loading bar)
                this.fillRound(renderer, x + pd, barY, barW, barH, barH * 0.5, Color.rgba(8, 6, 5, 170));
                this.strokeRound(renderer, x + pd, barY, barW, barH, barH * 0.5, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 50));
                let frac = clampD(<f64>sSum / 75.0, 0.0, 1.0);
                if (frac > 0.001) {
                    let fw = barW * frac;
                    if (fw < barH) { fw = barH; }
                    this.fillRoundGradHStops(renderer, x + pd, barY, fw, barH, barH * 0.5, [
                        GradientStop(0.0, Color.rgba(172, 124, 58, 250)),
                        GradientStop(0.6, Color.rgba(aR, aG, aB, 240)),
                        GradientStop(1.0, Color.rgba(255, 236, 190, 230)),
                    ]);
                    // small end ornament diamond; no bright slug/large glow
                    this.drawDiamond(renderer, x + pd + fw, barY + barH * 0.5, 3.4, 3.8, Color.rgba(255, 240, 204, 226));
                    this.drawDiamond(renderer, x + pd + fw, barY + barH * 0.5, 1.5, 1.7, Color.rgba(aR, aG, aB, 220));
                }
                if (sSum >= 75) {
                    this.drawDiamond(renderer, x + w - pd - 4.0, barY + barH * 0.5, 3.0, 3.4, Color.rgba(255, 234, 190, 196));
                }
            } else if (hintL != null) {
                let ht = ch > 0 ? (shortTag ? ("FINISH " + romanNum(ch)) : ("FINISH CHAPTER " + romanNum(ch))) : "LOCKED";
                hintL.set(ht);
                let ls = p ? 22.0 : (c ? 20.0 : 16.0);
                let maxHW = w - pd * 2.0 - ls * 1.1 - 8.0;
                let fitH = this.fitScale(hintL, maxHW);
                let totalW = ls * 1.1 + 8.0 + hintL.tw * fitH;
                let sx0 = x + w * 0.5 - totalW * 0.5;
                let hy = y + h - pd * 0.62 - hintL.th * fitH;
                this.drawLock(renderer, sx0 + ls * 0.55, hy + hintL.th * fitH * 0.5, ls * 0.98, Color.rgba(220, 206, 180, 196));
                this.drawLabel(renderer, hintL, sx0 + ls * 1.1 + 8.0, hy, Color.rgba(230, 218, 196, 238), 0, 1.0, fitH, true);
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
        this.dimScreen(renderer, 116);
        this.fillRectGradV(renderer, 0.0, 0.0, this.bw, this.bh, [
            GradientStop(0.0, Color.rgba(5, 4, 3, 150)),
            GradientStop(0.30, Color.rgba(5, 4, 3, 42)),
            GradientStop(0.78, Color.rgba(4, 3, 3, 28)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 140)),
        ]);
        let cx = this.bw * 0.5;
        let cname = CHAPTER_NAMES[ch];
        let tR = CHAP_TOP_R[ch]; let tG = CHAP_TOP_G[ch]; let tB = CHAP_TOP_B[ch];
        let bR = CHAP_BOT_R[ch]; let bG = CHAP_BOT_G[ch]; let bB = CHAP_BOT_B[ch];
        let aR = CHAP_ACC_R[ch]; let aG = CHAP_ACC_G[ch]; let aB = CHAP_ACC_B[ch];
        let sSum = 0;
        for (let i = 0; i < 25; i++) {
            let g = ch * 25 + i;
            if (g < stars.length) { sSum += stars[g]; }
        }

        // ---- Header
        let rangeTxt = "LEVELS " + (ch * 25 + 1).toString() + " – " + (ch * 25 + 25).toString();
        if (p) {
            let tag = this.lblHeaderSmall;
            let tagY = this.backRect.y + this.backRect.h + 8.0;
            if (tag != null) {
                tag.set("CHAPTER " + romanNum(ch + 1));
                let tw = tag.tw;
                this.drawLabel(renderer, tag, cx, tagY, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, 1.0, 1.0, true);
                let ly = tagY + tag.th * 0.5;
                let l0 = cx - tw * 0.5 - 18.0;
                let r0 = cx + tw * 0.5 + 18.0;
                this.drawLine(renderer, l0 - 54.0, ly, l0, ly, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130));
                this.drawLine(renderer, r0, ly, r0 + 54.0, ly, 1.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 130));
                this.drawDiamond(renderer, l0 - 62.0, ly, 3.0, 3.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 160));
                this.drawDiamond(renderer, r0 + 62.0, ly, 3.0, 3.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 160));
            }
            let titleY = tagY + (tag != null ? tag.th : 24.0) + 4.0;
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
            }
        } else if (c) {
            let hd = this.lblHeader;
            let hdMax = this.bw - 2.0 * (this.backRect.x + this.backRect.w + 26.0);
            if (hd != null) {
                hd.set("CHAPTER " + romanNum(ch + 1) + " · " + cname);
                let hsc = this.fitScale(hd, hdMax);
                let hh = hd.th * hsc;
                let titleY = 6.0;
                this.drawFit(renderer, hd, cx, titleY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, hdMax);
                let ruleY = titleY + hh + 4.0;
                this.drawOrnamentRule(renderer, cx, ruleY, 150.0, 152, 1.2, 3.0);
                let chipCx = cx + hd.tw * hsc * 0.5 + 94.0;
                if (chipCx + 120.0 > this.bw - this.pad) { chipCx = this.bw - this.pad - 120.0; }
                this.drawStarChip(renderer, chipCx, titleY + hh * 0.5, sSum, 75, time);
            }
        } else {
            let ov = this.lblOverline;
            if (ov != null) {
                ov.set("CHAPTER " + romanNum(ch + 1));
                let ty = 14.0;
                let tw = ov.tw;
                this.drawLabel(renderer, ov, cx, ty, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, 1.0, 1.0, true);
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
            }
        }
        // Range overline ("LEVELS 76 – 100"): gold/tan uppercase with rules, 22-24px above grid.
        let rngL = this.lblRange;
        if (rngL != null) {
            rngL.set(rangeTxt);
            let thR = rngL.th;
            let yR = this.gridY - 24.0 - thR;
            let minY = p ? (this.backRect.y + this.backRect.h + 160.0) : (c ? 60.0 : 132.0);
            if (yR < minY) { yR = minY; }
            let twR = rngL.tw;
            let cR = Color.rgb(240, 214, 160);
            this.drawFit(renderer, rngL, cx, yR, cR, 1, 1.0, this.bw - this.pad * 2.0 - 40.0, true);
            let lyR = yR + thR * rngL.vc;
            let l0 = cx - twR * 0.5 - 18.0;
            let r0 = cx + twR * 0.5 + 18.0;
            let reach = p ? 46.0 : (c ? 70.0 : 96.0);
            this.drawLine(renderer, l0 - reach, lyR, l0, lyR, 1.2, Color.rgba(236, 206, 146, 148));
            this.drawLine(renderer, r0, lyR, r0 + reach, lyR, 1.2, Color.rgba(236, 206, 146, 148));
            this.drawDiamond(renderer, l0 - reach - 7.0, lyR, 2.8, 2.8, Color.rgba(240, 214, 160, 188));
            this.drawDiamond(renderer, r0 + reach + 7.0, lyR, 2.8, 2.8, Color.rgba(240, 214, 160, 188));
        }
        this.drawBackButton(renderer, this.backRect, this.hoverFor(17, this.backRect));

        // ---- 5x5 tile grid (smaller chapter-tinted glass tiles + motif watermark)
        let cell = this.gridCell;
        let gap = this.gridGap;
        let tn = this.lblTile;
        let tr = this.tmpRect;
        let digitH = 20.0;
        if (tn != null) { tn.set("0"); digitH = tn.th; if (digitH < 1.0) { digitH = 1.0; } }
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
                    this.glowCircle(renderer, x + cell * 0.5, y + cell * 0.5, cell * 0.80, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(34.0 + 36.0 * pl));
                }
                this.fillRound(renderer, x, y + cell * 0.035, cell, cell, rad, Color.rgba(0, 0, 0, 68));
                let topR = this.mix(30, tR, 0.24 + (done ? 0.10 : 0.0));
                let topG = this.mix(24, tG, 0.20 + (done ? 0.08 : 0.0));
                let topB = this.mix(18, tB, 0.16 + (done ? 0.06 : 0.0));
                let botR = this.mix(12, bR, 0.26 + (done ? 0.10 : 0.0));
                let botG = this.mix(9, bG, 0.20 + (done ? 0.08 : 0.0));
                let botB = this.mix(7, bB, 0.16 + (done ? 0.06 : 0.0));
                this.fillRoundGradStops(renderer, x, y, cell, cell, rad, [
                    GradientStop(0.0, Color.rgba(topR, topG, topB, done ? 210 : 194)),
                    GradientStop(0.55, Color.rgba(this.mix(topR, botR, 0.5), this.mix(topG, botG, 0.5), this.mix(topB, botB, 0.5), done ? 216 : 202)),
                    GradientStop(1.0, Color.rgba(botR, botG, botB, done ? 228 : 216)),
                ]);
                // chapter emblem watermark + accent wash
                this.glowCircle(renderer, x + cell * 0.78, y + cell * 0.22, cell * 0.55, aR, aG, aB, done ? 30 : 22);
                this.drawChapterMotif(renderer, ch, x + cell * 0.16, y + cell * 0.08, cell * 0.68, cell * 0.62, aR, aG, aB, done ? 38 : 30);
                if (hov > 0.01) {
                    this.fillRound(renderer, x + 1.0, y + 1.0, cell - 2.0, cell - 2.0, Math.max(1.0, rad - 1.0), Color.rgba(240, 204, 142, clampA(16.0 * hov)));
                }
                this.fillRoundGradStops(renderer, x + 1.0, y + 1.0, cell - 2.0, cell * 0.36, Math.max(1.0, rad - 1.0), [
                    GradientStop(0.0, Color.rgba(255, 238, 206, clampA(17.0 + 8.0 * hov))),
                    GradientStop(1.0, Color.rgba(255, 238, 206, 0)),
                ]);
                if (current) {
                    let pl2 = 0.5 + 0.5 * Math.sin(time * 3.2 + <f64>i * 0.22);
                    this.strokeRound(renderer, x + 0.6, y + 0.6, cell - 1.2, cell - 1.2, rad, 2.2, Color.rgba(C_GOLD_HI_R, C_GOLD_HI_G, C_GOLD_HI_B, 246));
                    let dbr = clampD(cell * 0.052, 4.0, 7.2);
                    this.glowCircle(renderer, x + cell - dbr - 8.0, y + dbr + 7.0, dbr * 2.3, C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(42.0 + 36.0 * pl2));
                    this.drawDiamond(renderer, x + cell - dbr - 8.0, y + dbr + 7.0, dbr, dbr, Color.rgb(255, 224, 156));
                } else {
                    this.strokeRound(renderer, x + 0.6, y + 0.6, cell - 1.2, cell - 1.2, rad, 1.15, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA((done ? 126.0 : 92.0) + 76.0 * hov)));
                }
                this.strokeRound(renderer, x + 2.6, y + 2.6, cell - 5.2, cell - 5.2, Math.max(1.0, rad - 1.5), 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 16));
                if (tn != null) {
                    tn.set((i + 1).toString());
                    let tsc = (cell * 0.44) / digitH;
                    if (tsc > 1.0) { tsc = 1.0; }
                    this.drawNumLabel(renderer, tn, x + cell * 0.5, this.vCenterTop(tn, y + cell * 0.33), current ? Color.rgb(255, 236, 196) : Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, tsc, true);
                }
                let midY = y + cell * 0.56;
                this.drawLine(renderer, x + cell * 0.30, midY, x + cell * 0.5 - 8.0, midY, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 74));
                this.drawLine(renderer, x + cell * 0.5 + 8.0, midY, x + cell * 0.70, midY, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 74));
                this.drawDiamond(renderer, x + cell * 0.5, midY, 2.3, 2.3, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 142));
                let sr = cell * 0.080;
                let sy = y + cell * 0.77;
                for (let s = 0; s < 3; s++) {
                    let sx = x + cell * 0.5 + (<f64>s - 1.0) * cell * 0.21;
                    if (s < st) {
                        this.drawStar(renderer, sx, sy, sr, Color.rgb(255, 216, 136), true);
                    } else {
                        // dimmer unearned stars
                        this.drawStar(renderer, sx, sy, sr * 0.88, Color.rgba(232, 220, 196, 112), false, 1.2);
                    }
                }
            } else {
                // Fully opaque locked tile so bright chain orbs behind the grid
                // never show as coloured blobs through the number/lock area.
                this.fillRoundGradStops(renderer, x, y, cell, cell, rad, [
                    GradientStop(0.0, Color.rgba(27, 23, 18, 252)),
                    GradientStop(1.0, Color.rgba(12, 10, 8, 255)),
                ]);
                this.drawChapterMotif(renderer, ch, x + cell * 0.16, y + cell * 0.08, cell * 0.68, cell * 0.62, 206, 194, 172, 28);
                this.strokeRound(renderer, x + 0.6, y + 0.6, cell - 1.2, cell - 1.2, rad, 1.05, Color.rgba(224, 210, 186, 62));
                if (tn != null) {
                    tn.set((i + 1).toString());
                    let tsc2 = (cell * 0.44) / digitH;
                    if (tsc2 > 1.0) { tsc2 = 1.0; }
                    this.drawNumLabel(renderer, tn, x + cell * 0.5, this.vCenterTop(tn, y + cell * 0.33), Color.rgba(228, 214, 190, 152), 1, 1.0, tsc2, false);
                }
                let midY = y + cell * 0.56;
                this.drawLine(renderer, x + cell * 0.36, midY, x + cell * 0.64, midY, 1.0, Color.rgba(200, 186, 162, 36));
                this.drawLock(renderer, x + cell * 0.5, y + cell * 0.74, cell * 0.16, Color.rgba(214, 200, 176, 144));
            }
        }
    }

    drawPause(renderer: Renderer, time: f64, muted: bool, difficulty: i32): void {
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
        let spA = this.prepControl(CTRL_PRIMARY);
        spA.label = this.lblBtnA;
        spA.text = "RESUME";
        spA.pulse = true;
        spA.hover = this.hoverFor(90, this.pauseA);
        this.drawControl(renderer, this.pauseA, spA);
        let spB = this.prepControl(CTRL_SECONDARY);
        spB.label = this.lblBtnB;
        spB.text = "RESTART LEVEL";
        spB.hover = this.hoverFor(91, this.pauseB);
        this.drawControl(renderer, this.pauseB, spB);
        let spC = this.prepControl(CTRL_SECONDARY);
        spC.label = this.lblBtnC;
        spC.text = "HOW TO PLAY";
        spC.hover = this.hoverFor(92, this.pauseC);
        this.drawControl(renderer, this.pauseC, spC);
        // Difficulty chip in the pause header: cycles for this and future runs.
        let pdRect = this.pauseDiffRect;
        let spPd = this.prepControl(CTRL_GHOST);
        spPd.label = this.lblDiff;
        let dc = difficulty;
        if (dc < 0) { dc = 0; }
        if (dc > 3) { dc = 3; }
        spPd.text = "DIFF · " + DIFF_NAMES[dc];
        spPd.tone = 1;
        spPd.radius = 4.0;
        spPd.lift = 1.0;
        spPd.hover = this.hoverFor(95, pdRect);
        this.drawControl(renderer, pdRect, spPd);
        let spD = this.prepControl(CTRL_SECONDARY);
        spD.label = this.lblBtnD;
        spD.text = "CHAPTERS";
        spD.hover = this.hoverFor(93, this.pauseD);
        this.drawControl(renderer, this.pauseD, spD);
        let spE = this.prepControl(CTRL_SECONDARY);
        spE.label = this.lblBtnE;
        spE.text = muted ? "SOUND OFF" : "SOUND ON";
        spE.hover = this.hoverFor(94, this.pauseE);
        this.drawControl(renderer, this.pauseE, spE);

        // Footer ornament
        let ruleFY = py + ph - (p ? 26.0 : (c ? 22.0 : 26.0));
        if (ov != null) {
            ov.set("THE SÉANCE WAITS");
            let fy = ruleFY - ov.th - (p ? 14.0 : (c ? 12.0 : 12.0));
            this.drawLabel(renderer, ov, cx, fy, Color.rgba(226, 214, 192, 208), 1, 1.0, 1.0, false);
        }
        this.drawOrnamentRule(renderer, cx, ruleFY, p ? 108.0 : (c ? 98.0 : 88.0), 104, 1.1, 2.8);
    }

    private resultTitleTitle(raw: string): string {
        if (raw == "SÉANCE COMPLETE") { return "Séance Complete"; }
        if (raw == "SPIRIT UNBOUND") { return "Spirit Unbound"; }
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
        let cx = this.bw * 0.5;
        let cy = this.cardY;
        let won = info.won;
        // Full-screen multi-stop atmospheric scrim (keeps rim-lit scene hints outside panel).
        this.fillRectGradV(renderer, 0.0, 0.0, this.bw, this.bh, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 190)),
            GradientStop(0.38, Color.rgba(5, 4, 3, 136)),
            GradientStop(0.72, Color.rgba(4, 3, 3, 154)),
            GradientStop(1.0, Color.rgba(3, 2, 2, 208)),
        ]);
        this.fillRectGradH(renderer, 0.0, 0.0, this.bw, this.bh, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 104)),
            GradientStop(0.22, Color.rgba(4, 3, 3, 0)),
            GradientStop(0.78, Color.rgba(4, 3, 3, 0)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 104)),
        ]);
        this.glowCircle(renderer, cx, cy + this.cardH * 0.56, this.cardW * 0.62, won ? 255 : 210, won ? 196 : 122, won ? 120 : 104, 26);
        // Smoked-glass / brass-filigree panel with warm bottom glow.
        let rad = 14.0;
        this.fillRound(renderer, this.cardX, this.cardY + 10.0, this.cardW, this.cardH, rad, Color.rgba(0, 0, 0, 132));
        this.fillRoundGradStops(renderer, this.cardX, this.cardY, this.cardW, this.cardH, rad, [
            GradientStop(0.0, Color.rgba(36, 30, 23, 230)),
            GradientStop(0.42, Color.rgba(21, 17, 14, 238)),
            GradientStop(1.0, Color.rgba(9, 8, 7, 246)),
        ]);
        let sh = Math.min(this.cardH * 0.26, 120.0);
        this.fillRoundGradStops(renderer, this.cardX + 1.5, this.cardY + 1.5, this.cardW - 3.0, sh, rad - 1.5, [
            GradientStop(0.0, Color.rgba(255, 238, 204, 20)),
            GradientStop(1.0, Color.rgba(255, 238, 204, 0)),
        ]);
        this.glowCircle(renderer, cx, cy + this.cardH - 12.0, this.cardW * 0.42, won ? 255 : 208, won ? 196 : 118, won ? 118 : 100, 30);
        this.strokeRound(renderer, this.cardX + 0.6, this.cardY + 0.6, this.cardW - 1.2, this.cardH - 1.2, rad, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 166));
        this.strokeRound(renderer, this.cardX + 5.0, this.cardY + 5.0, this.cardW - 10.0, this.cardH - 10.0, Math.max(2.0, rad - 3.0), 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 18));
        // corner filigree
        let fIn = 16.0;
        let fLen = p ? 22.0 : (c ? 18.0 : 18.0);
        let fx0 = this.cardX + fIn;
        let fx1 = this.cardX + this.cardW - fIn;
        let fy0 = this.cardY + fIn;
        let fy1 = this.cardY + this.cardH - fIn;
        let fcol = Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 108);
        this.drawLine(renderer, fx0, fy0, fx0 + fLen, fy0, 1.2, fcol);
        this.drawLine(renderer, fx0, fy0, fx0, fy0 + fLen, 1.2, fcol);
        this.drawLine(renderer, fx1, fy0, fx1 - fLen, fy0, 1.2, fcol);
        this.drawLine(renderer, fx1, fy0, fx1, fy0 + fLen, 1.2, fcol);
        this.drawLine(renderer, fx0, fy1, fx0 + fLen, fy1, 1.2, fcol);
        this.drawLine(renderer, fx0, fy1, fx0, fy1 - fLen, 1.2, fcol);
        this.drawLine(renderer, fx1, fy1, fx1 - fLen, fy1, 1.2, fcol);
        this.drawLine(renderer, fx1, fy1, fx1, fy1 - fLen, 1.2, fcol);
        this.drawDiamond(renderer, fx0, fy0, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 168));
        this.drawDiamond(renderer, fx1, fy0, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 168));
        this.drawDiamond(renderer, fx0, fy1, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 168));
        this.drawDiamond(renderer, fx1, fy1, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 168));
        // top spirit motif diamond
        this.drawDiamond(renderer, cx, this.cardY + 0.6, 4.2, 4.2, Color.rgba(12, 9, 7, 250));
        this.drawDiamond(renderer, cx, this.cardY + 0.6, 2.6, 2.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 210));

        let showStars = info.mode == 0 && won && info.stars > 0;
        // Win stars carry a wider glow than the loss emblem: give the star row
        // extra breathing room under the subtitle divider and nudge the score
        // block with it so every result layout stays clear and balanced.
        let starShift: f64 = showStars ? (p ? 26.0 : (c ? 14.0 : 20.0)) : 0.0;
        let starScoreShift: f64 = showStars ? (p ? 20.0 : (c ? 10.0 : 16.0)) : 0.0;

        let titleY = cy + this.resTitleOff;
        let subY = cy + this.resSubOff;
        let emY = cy + this.resEmOff + starShift;
        let capY = cy + this.resCapOff + starScoreShift;
        let scoreY = cy + this.resScoreOff + starScoreShift;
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
        let ruleY = subY + subTh + (p ? 10.0 : (c ? 8.0 : 6.0));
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
                        this.glowCircle(renderer, sx, emY, sr * 1.72 * e, C_GOLD_R, C_GOLD_G, C_GOLD_B, <i32>(105.0 * e));
                        this.drawStar(renderer, sx, emY, sr * pop * 1.10, Color.rgba(188, 128, 48, <i32>(230.0 * e)), true);
                        this.drawStar(renderer, sx, emY, sr * pop, Color.rgb(250, 214, 136), true);
                        this.drawStar(renderer, sx, emY, sr * pop * 0.52, Color.rgb(255, 242, 204), true);
                    }
                } else {
                    let emOp = clampD((resultT - 0.16) / 0.18, 0.0, 1.0);
                    renderer.save();
                    renderer.modulateOpacity(emOp);
                    this.drawStar(renderer, sx, emY, sr * 0.88, Color.rgba(236, 220, 196, 110), false, 1.6);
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
        this.drawLabel(renderer, cap, cx, capY, Color.rgba(238, 210, 154, 226), 1, 1.0, 1.0, false);
        let sc = this.lblResultScore;
        if (sc != null) {
            sc.set(formatInt(info.score));
            let fitSc = this.fitScale(sc, this.cardW - 100.0);
            this.glowCircle(renderer, cx, scoreY + sc.th * fitSc * 0.5, this.cardW * 0.28, 255, 212, 144, 20);
            this.drawNumLabel(renderer, sc, cx, scoreY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, fitSc, false);
        }
        renderer.restore();

        // 4. Best / NEW BEST (staged) — champagne typographic marker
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
                let twB2 = best.tw * fitB2;
                this.drawNumLabel(renderer, best, cx, bestY, Color.rgba(234, 218, 186, 206), 1, 1.0, fitB2, false);
                let half = twB2 * 0.5 + 16.0;
                let cyB2 = bestY + thB2 * best.vc;
                this.drawDiamond(renderer, cx - half, cyB2, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 140));
                this.drawDiamond(renderer, cx + half, cyB2, 2.8, 2.8, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 140));
            }
        }
        renderer.restore();

        // 5. Structured two-column stats (hairline dividers, one label font, Jost values)
        let stOp = clampD((resultT - 0.64) / 0.22, 0.0, 1.0);
        renderer.save();
        renderer.modulateOpacity(stOp);
        let stat = this.lblResultStat;
        let valL = this.lblResultVal;
        let hasNew = info.statL1 != "" || info.statV1 != "";
        if (hasNew && stat != null && valL != null) {
            let colSpan = Math.min(this.cardW - (p ? 72.0 : (c ? 96.0 : 120.0)), p ? 560.0 : (c ? 620.0 : 540.0));
            let ruleTop = stat1Y - (p ? 14.0 : (c ? 10.0 : 10.0));
            this.fillRoundGradHStops(renderer, cx - colSpan * 0.5, ruleTop, colSpan, 1.2, 0.6, [
                GradientStop(0.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
                GradientStop(0.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 120)),
                GradientStop(1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 0)),
            ]);
            this.drawDiamond(renderer, cx, ruleTop + 0.6, 2.8, 2.8, Color.rgba(240, 214, 160, 190));
            let has2 = info.statL2 != "" || info.statV2 != "";
            let c1 = has2 ? cx - colSpan * 0.25 : cx;
            let c2 = cx + colSpan * 0.25;
            let colW = has2 ? colSpan * 0.46 : colSpan;
            stat.set(info.statL1);
            this.drawFit(renderer, stat, c1, stat1Y, Color.rgba(232, 210, 168, 222), 1, 1.0, colW, false);
            if (info.statV1 != "") {
                valL.set(info.statV1);
                this.drawNumLabel(renderer, valL, c1, stat2Y, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, 1.0, false);
            }
            if (has2) {
                this.drawLine(renderer, cx, stat1Y - 2.0, cx, stat2Y + valL.th + 6.0, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 92));
                stat.set(info.statL2);
                this.drawFit(renderer, stat, c2, stat1Y, Color.rgba(232, 210, 168, 222), 1, 1.0, colW, false);
                if (info.statV2 != "") {
                    valL.set(info.statV2);
                    this.drawNumLabel(renderer, valL, c2, stat2Y, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, 1.0, false);
                }
            }
        } else if (stat != null) {
            // Fallback for legacy stat strings
            let maxS = this.cardW - 140.0;
            if (info.stat1 != "") {
                stat.set(info.stat1);
                let fit1 = this.fitScale(stat, maxS);
                this.drawLabel(renderer, stat, cx, stat1Y, Color.rgba(236, 224, 204, 214), 1, 1.0, fit1, false);
            }
            if (info.stat2 != "") {
                stat.set(info.stat2);
                this.drawFit(renderer, stat, cx, stat2Y, Color.rgba(230, 214, 188, 190), 1, 1.0, maxS, false);
            }
        }
        renderer.restore();

        // 6. Buttons anchored to bottom with consistent padding, staggered reveal
        let a = this.lblBtnA;
        let b = this.lblBtnB;
        let cbtn = this.lblBtnC;
        if (info.btnA != "" && a != null) { a.set(info.btnA); }
        if (info.btnB != "" && b != null) { b.set(info.btnB); }
        if (info.btnC != "" && cbtn != null) { cbtn.set(info.btnC); }
        let aPrim = info.btnA != "";
        let bPrim = !aPrim && info.btnB != "";
        let cPrim = !aPrim && !bPrim && info.btnC != "";
        let nBtn = 0;
        if (info.btnA != "") { nBtn += 1; }
        if (info.btnB != "") { nBtn += 1; }
        if (info.btnC != "") { nBtn += 1; }
        let bottomPad = p ? 38.0 : (c ? 24.0 : 34.0);
        let btnBlock = <f64>nBtn * this.resBtnH + <f64>(nBtn - 1) * this.resBtnGap;
        let by0 = cy + this.cardH - bottomPad - btnBlock;
        let rbtnX = cx - this.resBtnW * 0.5;
        let curY = by0;
        if (info.btnA != "") {
            this.resultA.set(rbtnX, curY, this.resBtnW, this.resBtnH);
            curY += this.resBtnH + this.resBtnGap;
        }
        if (info.btnB != "") {
            this.resultB.set(rbtnX, curY, this.resBtnW, this.resBtnH);
            curY += this.resBtnH + this.resBtnGap;
        }
        if (info.btnC != "") {
            this.resultC.set(rbtnX, curY, this.resBtnW, this.resBtnH);
        }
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
        let sp = this.prepControl(primary ? CTRL_PRIMARY : CTRL_SECONDARY);
        sp.label = label;
        sp.text = txt;
        sp.pulse = primary;
        sp.hover = this.hoverFor(id, rect);
        this.drawControl(renderer, rect, sp);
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

        this.dimScreen(renderer, 112);
        this.fillRectGradV(renderer, 0.0, 0.0, this.bw, this.bh, [
            GradientStop(0.0, Color.rgba(8, 6, 4, 168)),
            GradientStop(0.28, Color.rgba(8, 6, 5, 46)),
            GradientStop(0.72, Color.rgba(6, 5, 4, 38)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 144)),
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
                this.drawFit(renderer, ic, cx, countY, Color.rgba(246, 220, 164, 242), 1, 1.0, cmax, true);
            } else {
                let fitC = this.fitScale(ic, 300.0);
                let ix = this.bw - this.pad;
                this.drawFit(renderer, ic, ix, countY, Color.rgba(246, 220, 164, 242), 2, 1.0, 300.0, true);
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
            let tabText = "HONORS";
            if (i == 0) { tabText = "PHOTOGRAPHS"; }
            else if (i == 1) { tabText = "CENTERPIECES"; }
            else if (i == 2) { tabText = "CURIOS"; }
            let spT = this.prepControl(CTRL_TAB);
            spT.label = tabL;
            spT.text = tabText;
            spT.selected = sel;
            spT.radius = 4.0;
            spT.lift = 1.4;
            spT.indicator = p ? 1 : 2;
            spT.hover = hov;
            this.drawControl(renderer, r, spT);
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
        let spPrev = this.prepControl(CTRL_GHOST);
        spPrev.icon = CTRL_ICON_CHEVRON_LEFT;
        spPrev.iconOnly = true;
        spPrev.enabled = canPrev;
        spPrev.radius = 4.0;
        spPrev.lift = 1.4;
        spPrev.hover = this.hoverFor(14, prev, canPrev && detail < 0);
        this.drawControl(renderer, prev, spPrev);
        let spNext = this.prepControl(CTRL_GHOST);
        spNext.icon = CTRL_ICON_CHEVRON_RIGHT;
        spNext.iconOnly = true;
        spNext.enabled = canNext;
        spNext.radius = 4.0;
        spNext.lift = 1.4;
        spNext.hover = this.hoverFor(15, next, canNext && detail < 0);
        this.drawControl(renderer, next, spNext);
        let pgL = this.lblPage;
        let cyPage = prev.y + prev.h * 0.5;
        let pgStr = "PAGE " + (pg + 1).toString() + " / " + pages.toString();
        let thP = p ? 25.0 : (c ? 24.0 : 18.0);
        if (pgL != null) {
            pgL.set(pgStr);
            if (pgL.th > 1.0) { thP = pgL.th; }
        }
        let pipH = p ? 4.6 : (c ? 5.6 : 4.0);
        let pipGap = p ? 8.0 : (c ? 7.0 : 7.0);
        let pgBackH = thP + (p ? 18.0 : (c ? 18.0 : 16.0));
        let blockH = pgBackH + pipGap + pipH;
        let pillTop = cyPage - blockH * 0.5;
        if (pgL != null) {
            let centerMaxW = (p ? 250.0 : (c ? 240.0 : 200.0));
            let pgBackW = centerMaxW + (p ? 28.0 : (c ? 30.0 : 34.0));
            this.fillRound(renderer, cx - pgBackW * 0.5, pillTop, pgBackW, pgBackH, 6.0, Color.rgba(9, 7, 6, 168));
            this.strokeRound(renderer, cx - pgBackW * 0.5 + 0.5, pillTop + 0.5, pgBackW - 1.0, pgBackH - 1.0, 6.0, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 48));
            this.drawNumLabel(renderer, pgL, cx, pillTop + (pgBackH - thP) * 0.5, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, 1.0, true);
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
        let pipY = pillTop + pgBackH + pipGap;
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
        let spClose = this.prepControl(CTRL_GHOST);
        spClose.icon = CTRL_ICON_X;
        spClose.iconOnly = true;
        spClose.circle = true;
        spClose.lift = 1.0;
        spClose.hover = this.hoverForCircle(84, ccx, ccy, closeR * 1.7, true);
        this.tmpRect.set(ccx - closeR, ccy - closeR, closeR * 2.0, closeR * 2.0);
        this.drawControl(renderer, this.tmpRect, spClose);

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
            // Spirit lost: a dark-glass crimson-edged plate keeps the alert
            // legible over bright rails and the jar's spectral glow.
            col = Color.rgb(255, 226, 212);
            sc = scale * 1.04;
            let pillW = lf.tw * sc * 0.5 + 38.0;
            let pillH = lf.th * sc + 22.0;
            let pillY = y - 11.0;
            this.fillRound(renderer, x - pillW, pillY + 4.0, pillW * 2.0, pillH, pillH * 0.5, Color.rgba(0, 0, 0, clampA(96.0 * opacity)));
            this.fillRound(renderer, x - pillW, pillY, pillW * 2.0, pillH, pillH * 0.5, Color.rgba(24, 9, 13, clampA(212.0 * opacity)));
            this.strokeRound(renderer, x - pillW + 1.2, pillY + 1.2, pillW * 2.0 - 2.4, pillH - 2.4, (pillH - 2.4) * 0.5, 1.3, Color.rgba(238, 142, 118, clampA(160.0 * opacity)));
            this.glowCircle(renderer, x, y + lf.th * sc * 0.5, lf.th * sc * 1.55, 206, 56, 46, clampA(62.0 * opacity));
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

function comboMultText(combo: i32): string {
    let c = combo - 1;
    if (c < 0) { c = 0; }
    if (c > 40) { c = 40; }
    let tenths = 10 + c;
    return "×" + (tenths / 10).toString() + "." + (tenths % 10).toString();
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
