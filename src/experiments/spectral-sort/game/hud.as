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

const HUE_R: StaticArray<i32> = [255, 70, 158, 255, 246];
const HUE_G: StaticArray<i32> = [170, 224, 126, 86, 232];
const HUE_B: StaticArray<i32> = [70, 196, 255, 106, 200];

const C_BONE_R: i32 = 244;
const C_BONE_G: i32 = 236;
const C_BONE_B: i32 = 220;
const C_GOLD_R: i32 = 236;
const C_GOLD_G: i32 = 190;
const C_GOLD_B: i32 = 108;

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
    kind: i32 = -1;
    hue: i32 = -1;
    lane: i32 = 0;
    res: bool = false;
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

    emitterR: f64 = 64.0;
    emitterCX: StaticArray<f64> = new StaticArray<f64>(5);
    emitterCY: StaticArray<f64> = new StaticArray<f64>(5);
    emitRad: StaticArray<f64> = new StaticArray<f64>(5);
    emitHit: StaticArray<f64> = new StaticArray<f64>(5);

    muteRect: Rect = new Rect();
    titleA: Rect = new Rect();
    titleB: Rect = new Rect();
    backRect: Rect = new Rect();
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

    gridX: f64 = 0.0;
    gridY: f64 = 0.0;
    gridCell: f64 = 128.0;
    gridGap: f64 = 16.0;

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
        return new Label(font, size, tracking);
    }

    private buildLabels(): void {
        this.labelsBuilt = false;
        let ft = this.fontTitle;
        let fb = this.fontBody;
        if (ft == null || fb == null) { return; }
        let p = this.portrait;
        let c = this.compact;
        let ws = p ? 78.0 : 92.0;
        let wt = p ? 5.0 : 10.0;
        this.lblWordmark = this.makeLabel(ft, <f32>ws, <f32>wt);
        this.lblSubtitle = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 28.0 : 17.0)), <f32>(p ? 6.0 : 5.0));
        this.lblHint = this.makeLabel(fb, <f32>(p ? 25.0 : (c ? 26.0 : 18.0)), 0.8);
        this.lblMute = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 24.0 : 15.0)), 2.6);
        this.lblBtnA = this.makeLabel(fb, <f32>(p ? 34.0 : (c ? 34.0 : 23.0)), 3.4);
        this.lblBtnB = this.makeLabel(fb, <f32>(p ? 30.0 : (c ? 29.0 : 20.0)), 3.0);
        this.lblBtnC = this.makeLabel(fb, <f32>(p ? 26.0 : (c ? 25.0 : 17.0)), 2.6);
        this.lblBtnD = this.makeLabel(fb, <f32>(p ? 26.0 : (c ? 25.0 : 17.0)), 2.6);
        this.lblBtnE = this.makeLabel(fb, <f32>(p ? 26.0 : (c ? 25.0 : 17.0)), 2.6);
        this.lblHeader = this.makeLabel(ft, <f32>(p ? 42.0 : (c ? 40.0 : 40.0)), 4.0);
        this.lblBack = this.makeLabel(fb, <f32>(p ? 26.0 : (c ? 26.0 : 17.0)), 2.6);
        this.lblTile = this.makeLabel(ft, <f32>(p ? 52.0 : (c ? 48.0 : 44.0)), 1.0);
        this.lblLevelTag = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 24.0 : 15.0)), 3.0);
        this.lblLevelName = this.makeLabel(ft, <f32>(p ? 40.0 : (c ? 38.0 : 26.0)), 1.2);
        this.lblScoreCap = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 23.0 : 13.0)), 3.0);
        this.lblScore = this.makeLabel(ft, <f32>(p ? 58.0 : (c ? 50.0 : 44.0)), 1.0);
        this.lblCombo = this.makeLabel(fb, <f32>(p ? 30.0 : (c ? 28.0 : 19.0)), 2.2);
        this.lblBest = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 23.0 : 13.0)), 1.8);
        this.lblStartTitle = this.makeLabel(ft, <f32>(p ? 72.0 : (c ? 62.0 : 62.0)), <f32>(p ? 3.0 : 4.0));
        this.lblStartSub = this.makeLabel(fb, <f32>(p ? 28.0 : (c ? 28.0 : 18.0)), 3.4);
        this.lblBurst = this.makeLabel(ft, <f32>(p ? 46.0 : (c ? 44.0 : 34.0)), 5.0);
        this.lblBurstSub = this.makeLabel(fb, <f32>(p ? 20.0 : (c ? 20.0 : 13.0)), 4.0);
        this.lblResTag = this.makeLabel(ft, <f32>(p ? 15.0 : (c ? 15.0 : 12.0)), 2.4);
        this.lblPanelTitle = this.makeLabel(ft, <f32>(p ? 64.0 : (c ? 56.0 : 52.0)), 4.0);
        this.lblResultTitle = this.makeLabel(ft, <f32>(p ? 58.0 : (c ? 48.0 : 48.0)), 3.0);
        this.lblResultSub = this.makeLabel(fb, <f32>(p ? 28.0 : (c ? 26.0 : 18.0)), 2.4);
        this.lblResultScoreCap = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 23.0 : 14.0)), 3.0);
        this.lblResultScore = this.makeLabel(ft, <f32>(p ? 100.0 : (c ? 76.0 : 76.0)), 1.5);
        this.lblResultBest = this.makeLabel(fb, <f32>(p ? 26.0 : (c ? 25.0 : 17.0)), 2.2);
        this.lblResultStat = this.makeLabel(fb, <f32>(p ? 24.0 : (c ? 23.0 : 15.0)), 1.4);
        this.lblFloat = this.makeLabel(ft, <f32>(p ? 40.0 : (c ? 34.0 : 28.0)), 1.0);
        this.lblKeyHint = this.makeLabel(fb, <f32>(p ? 19.0 : (c ? 19.0 : 13.0)), 0.6);

        // Tutorial typography
        let tutTitleSize: f32 = <f32>(p ? 40.0 : (c ? 32.0 : 25.0));
        let tutBodySize: f32 = <f32>(p ? 25.0 : (c ? 22.0 : 17.0));
        this.lblTutTitle = this.makeLabel(ft, tutTitleSize, 0.8);
        this.lblTutBody0 = this.makeLabel(fb, tutBodySize, 0.2);
        this.lblTutBody1 = this.makeLabel(fb, tutBodySize, 0.2);
        this.lblTutBody2 = this.makeLabel(fb, tutBodySize, 0.2);
        this.lblTutBody3 = this.makeLabel(fb, tutBodySize, 0.2);
        this.lblTutMeasure = this.makeLabel(fb, tutBodySize, 0.2);
        this.lblTutAction = this.makeLabel(fb, <f32>(p ? 21.0 : (c ? 19.0 : 13.0)), <f32>(c ? 1.4 : 1.8));
        this.lblTutBtn = this.makeLabel(fb, <f32>(p ? 26.0 : (c ? 23.0 : 17.0)), 2.6);
        this.lblTutSkip = this.makeLabel(fb, <f32>(p ? 17.0 : (c ? 19.0 : 14.0)), 2.2);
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
            this.bw = 780.0;
            this.k = width / this.bw;
            this.bh = height / this.k;
            this.pad = 44.0;
            this.topPad = 64.0;
            this.botPad = 60.0;
            this.gridY = 330.0;
            this.gridGap = 16.0;
        } else {
            this.bh = 1080.0;
            this.k = height / this.bh;
            this.bw = width / this.k;
            this.pad = c ? 44.0 : 56.0;
            this.topPad = c ? 30.0 : 42.0;
            this.botPad = c ? 30.0 : 40.0;
            this.gridY = c ? 174.0 : 214.0;
            this.gridGap = 16.0;
        }

        // Emitter control defaults (driven by setEmitters once projections exist)
        this.setEmitterDefaults();

        // Mute button (top-right)
        if (p) {
            this.muteRect.set(this.bw - this.pad - 250.0, this.topPad + 6.0, 250.0, 56.0);
        } else if (this.compact) {
            this.muteRect.set(this.bw - this.pad - 230.0, this.topPad + 2.0, 230.0, 52.0);
        } else {
            this.muteRect.set(this.bw - this.pad - 190.0, this.topPad + 4.0, 190.0, 40.0);
        }

        // Title buttons
        if (p) {
            this.titleA.set(this.bw * 0.5 - 290.0, this.bh * 0.70, 580.0, 108.0);
            this.titleB.set(this.bw * 0.5 - 200.0, this.bh * 0.70 + 132.0, 400.0, 84.0);
        } else if (this.compact) {
            this.titleA.set(this.bw * 0.5 - 300.0, this.bh * 0.58, 600.0, 116.0);
            this.titleB.set(this.bw * 0.5 - 210.0, this.bh * 0.58 + 136.0, 420.0, 92.0);
        } else {
            this.titleA.set(this.bw * 0.5 - 230.0, this.bh * 0.50, 460.0, 78.0);
            this.titleB.set(this.bw * 0.5 - 150.0, this.bh * 0.50 + 96.0, 300.0, 60.0);
        }

        // Level select back button + grid
        if (p) {
            this.backRect.set(this.pad, this.topPad, 190.0, 68.0);
        } else if (this.compact) {
            this.backRect.set(this.pad, this.topPad, 176.0, 66.0);
        } else {
            this.backRect.set(this.pad, this.topPad, 140.0, 48.0);
        }
        let availW = this.bw - this.pad * 2.0;
        let bottomMargin = p ? 90.0 : 70.0;
        let availH = this.bh - this.gridY - bottomMargin;
        let cell = (availW - this.gridGap * 4.0) / 5.0;
        let cellH = (availH - this.gridGap * 4.0) / 5.0;
        if (cellH < cell) { cell = cellH; }
        if (cell > 160.0) { cell = 160.0; }
        this.gridCell = cell;
        let gridW = cell * 5.0 + this.gridGap * 4.0;
        let gridH = cell * 5.0 + this.gridGap * 4.0;
        this.gridX = this.bw * 0.5 - gridW * 0.5;
        let areaTop = this.gridY;
        let areaBot = this.bh - bottomMargin;
        this.gridY = areaTop + (areaBot - areaTop - gridH) * 0.5;
        if (this.gridY < areaTop + 10.0) { this.gridY = areaTop + 10.0; }

        // Pause button (play HUD top-left)
        if (p) {
            this.pauseBtn.set(this.pad, this.topPad, 68.0, 68.0);
        } else if (this.compact) {
            this.pauseBtn.set(this.pad, this.topPad, 64.0, 64.0);
        } else {
            this.pauseBtn.set(this.pad, this.topPad, 44.0, 44.0);
        }

        // Pause card (5 buttons)
        if (p) {
            this.pauseCardW = 660.0;
            this.pauseCardH = 900.0;
        } else if (this.compact) {
            this.pauseCardW = 820.0;
            this.pauseCardH = 780.0;
        } else {
            this.pauseCardW = 640.0;
            this.pauseCardH = 570.0;
        }
        this.pauseCardX = this.bw * 0.5 - this.pauseCardW * 0.5;
        this.pauseCardY = this.bh * 0.5 - this.pauseCardH * 0.5;
        let pbtnW = p ? 500.0 : (this.compact ? 600.0 : 400.0);
        let pbtnH = p ? 86.0 : (this.compact ? 78.0 : 58.0);
        let pbtnGap = p ? 18.0 : (this.compact ? 14.0 : 11.0);
        let pbtnX = this.bw * 0.5 - pbtnW * 0.5;
        let pbtnY0 = this.pauseCardY + (p ? 210.0 : (this.compact ? 186.0 : 148.0));
        this.pauseA.set(pbtnX, pbtnY0, pbtnW, pbtnH);
        this.pauseB.set(pbtnX, pbtnY0 + (pbtnH + pbtnGap), pbtnW, pbtnH);
        this.pauseC.set(pbtnX, pbtnY0 + (pbtnH + pbtnGap) * 2.0, pbtnW, pbtnH);
        this.pauseD.set(pbtnX, pbtnY0 + (pbtnH + pbtnGap) * 3.0, pbtnW, pbtnH);
        this.pauseE.set(pbtnX, pbtnY0 + (pbtnH + pbtnGap) * 4.0, pbtnW, pbtnH);

        // Tutorial card geometry + rects
        if (p) {
            this.tutCard.set(40.0, this.bh - 350.0 - 120.0, 700.0, 350.0);
            this.tutBtnRect.set(this.tutCard.cx() - 260.0, this.tutCard.y + this.tutCard.h - 104.0, 520.0, 80.0);
            this.tutSkipRect.set(this.tutCard.x + this.tutCard.w - 104.0, this.tutCard.y + 14.0, 86.0, 40.0);
            this.tutBodyW = 632.0;
        } else if (this.compact) {
            this.tutCard.set(44.0, 950.0, this.bw - 88.0, 116.0);
            this.tutSkipRect.set(this.tutCard.x + this.tutCard.w - 30.0 - 104.0, this.tutCard.y + 30.0, 104.0, 56.0);
            this.tutBtnRect.set(this.tutSkipRect.x - 20.0 - 230.0, this.tutCard.y + 26.0, 230.0, 64.0);
            this.tutBodyW = this.tutCard.w - 182.0 - 30.0 - (104.0 + 20.0 + 230.0 + 24.0);
        } else {
            this.tutCard.set(44.0, 888.0, 804.0, 172.0);
            this.tutBtnRect.set(this.tutCard.x + this.tutCard.w - 220.0, this.tutCard.y + this.tutCard.h - 84.0, 190.0, 54.0);
            this.tutSkipRect.set(this.tutCard.x + this.tutCard.w - 92.0, this.tutCard.y + 12.0, 74.0, 32.0);
            this.tutBodyW = this.tutCard.w - 56.0 - 224.0;
        }

        // Result card
        if (p) {
            this.cardW = 668.0;
            this.cardH = 1000.0;
        } else if (this.compact) {
            this.cardW = 820.0;
            this.cardH = 900.0;
        } else {
            this.cardW = 760.0;
            this.cardH = 660.0;
        }
        this.cardX = this.bw * 0.5 - this.cardW * 0.5;
        this.cardY = this.bh * 0.5 - this.cardH * 0.5;
        let rbtnW = p ? 520.0 : (this.compact ? 500.0 : 420.0);
        let rbtnH = p ? 84.0 : (this.compact ? 80.0 : 60.0);
        let rbtnGap = p ? 16.0 : (this.compact ? 12.0 : 12.0);
        let rbtnX = this.bw * 0.5 - rbtnW * 0.5;
        let rbtnY0 = this.cardY + (p ? 676.0 : (this.compact ? 588.0 : 452.0));
        this.resultA.set(rbtnX, rbtnY0, rbtnW, rbtnH);
        this.resultB.set(rbtnX, rbtnY0 + rbtnH + rbtnGap, rbtnW, rbtnH);
        this.resultC.set(rbtnX, rbtnY0 + (rbtnH + rbtnGap) * 2.0, rbtnW, rbtnH);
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

    private drawButton(renderer: Renderer, rect: Rect, label: Label?, primary: bool, time: f64, enabled: bool = true, pulse: bool = true): void {
        let r = rect.h * 0.5;
        if (primary && enabled) {
            let gl = 0.55 + 0.25 * Math.sin(time * 2.6);
            this.glowCircle(renderer, rect.cx(), rect.cy(), rect.w * 0.62, C_GOLD_R, C_GOLD_G, C_GOLD_B, <i32>(60.0 + 40.0 * gl));
            this.fillRound(renderer, rect.x, rect.y, rect.w, rect.h, r, Color.rgb(232, 186, 104));
            this.fillRound(renderer, rect.x + 3.0, rect.y + 2.0, rect.w - 6.0, rect.h * 0.45, r * 0.8, Color.rgba(255, 240, 205, 70));
            this.strokeRound(renderer, rect.x, rect.y, rect.w, rect.h, r, 1.5, Color.rgba(255, 234, 190, 170));
            this.drawLabel(renderer, label, rect.cx(), rect.cy() - (label != null ? label.th * 0.5 : 0.0), Color.rgb(28, 20, 10), 1, 1.0, 1.0, false);
        } else {
            let a = enabled ? 235 : 110;
            this.fillRound(renderer, rect.x, rect.y, rect.w, rect.h, r, Color.rgba(22, 17, 14, a));
            this.strokeRound(renderer, rect.x, rect.y, rect.w, rect.h, r, 1.5, enabled ? Color.rgba(236, 190, 108, 170) : Color.rgba(200, 190, 170, 60));
            if (primary && pulse) {
                let gl = 0.5 + 0.5 * Math.sin(time * 3.0);
                this.strokeRound(renderer, rect.x - 4.0, rect.y - 4.0, rect.w + 8.0, rect.h + 8.0, r + 4.0, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, <i32>(60.0 + 90.0 * gl)));
            }
            this.drawLabel(renderer, label, rect.cx(), rect.cy() - (label != null ? label.th * 0.5 : 0.0), enabled ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgba(200, 190, 170, 120), 1);
        }
    }

    private drawPanel(renderer: Renderer, x: f64, y: f64, w: f64, h: f64, time: f64): void {
        this.glowCircle(renderer, x + w * 0.5, y + h * 0.5, w * 0.85, 60, 40, 24, 70);
        this.fillRoundGrad(renderer, x, y, w, h, 22.0, Color.rgba(20, 15, 12, 244), Color.rgba(10, 8, 7, 246));
        this.strokeRound(renderer, x, y, w, h, 22.0, 1.6, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 150));
        this.strokeRound(renderer, x + 8.0, y + 8.0, w - 16.0, h - 16.0, 16.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 30));
    }

    private dimScreen(renderer: Renderer, alpha: i32): void {
        this.fillRound(renderer, -10.0, -10.0, this.bw + 20.0, this.bh + 20.0, 0.0, Color.rgba(4, 3, 3, alpha));
    }

    // ---- play HUD: top bar, emitters, lead rings, banners, tutorial

    private drawCandle(renderer: Renderer, cx: f64, cy: f64, s: f64, lit: f64, time: f64): void {
        // cy = bottom center of the candle body
        let bw = 12.0 * s;
        let bh = 28.0 * s;
        if (lit > 0.02) {
            let fl = lit * (0.85 + 0.15 * Math.sin(time * 7.0 + cx * 0.1));
            this.glowCircle(renderer, cx, cy - bh - 8.0 * s, 34.0 * s * fl, 255, 150, 70, <i32>(120.0 * fl));
        }
        this.fillRound(renderer, cx - bw * 0.5, cy - bh, bw, bh, bw * 0.35, lit > 0.3 ? Color.rgb(244, 228, 198) : Color.rgba(120, 108, 90, 150));
        this.fillRound(renderer, cx - 1.2 * s, cy - bh - 5.0 * s, 2.4 * s, 6.0 * s, 1.0, Color.rgba(30, 22, 16, 220));
        if (lit > 0.02) {
            let fp = new Path();
            let fy = cy - bh - 6.0 * s;
            let w = 6.0 * s * (0.5 + 0.5 * lit);
            let h = 15.0 * s * (0.5 + 0.5 * lit);
            fp.moveTo(Vector.xy(<f32>cx, <f32>(fy - h)));
            fp.cubicTo(Vector.xy(<f32>(cx + w * 1.25), <f32>(fy - h * 0.35)), Vector.xy(<f32>(cx + w), <f32>(fy)), Vector.xy(<f32>cx, <f32>(fy + h * 0.12)));
            fp.cubicTo(Vector.xy(<f32>(cx - w), <f32>(fy)), Vector.xy(<f32>(cx - w * 1.25), <f32>(fy - h * 0.35)), Vector.xy(<f32>cx, <f32>(fy - h)));
            fp.close();
            let brush = new Paint();
            brush.color = Color.rgba(255, 170, 74, <i32>(120.0 + 135.0 * lit));
            renderer.drawPath(fp, brush);
            this.fillCircle(renderer, cx, fy - h * 0.12, w * 0.42, Color.rgba(255, 244, 214, <i32>(100.0 + 155.0 * lit)));
        }
    }

    private leadMatches(view: PlayView, sim: Sim, j: i32): bool {
        if (sim.state != STATE_PLAYING) { return false; }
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
        let bg = target ? Color.rgb(240, 196, 112) : Color.rgba(14, 11, 9, 214);
        let edge = target ? Color.rgba(255, 236, 196, 230) : (active ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 190) : Color.rgba(210, 198, 178, 70));
        if (target) {
            this.glowCircle(renderer, cx, cy, r * 2.2, C_GOLD_R, C_GOLD_G, C_GOLD_B, 110);
        }
        this.fillCircle(renderer, cx, cy, r, bg);
        this.strokeCircle(renderer, cx, cy, r, active ? 1.6 : 1.2, edge);
        let kh = this.lblKeyHint;
        if (kh != null) {
            kh.set(num.toString());
            let col = target ? Color.rgb(28, 20, 10) : (active ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgba(220, 206, 184, 100));
            this.drawLabel(renderer, kh, cx, cy - kh.th * 0.5, col, 1, dim ? 0.75 : 1.0, 1.0, false);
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
                this.drawArc(renderer, x, y, r + 6.0, 1.6, Color.rgba(220, 208, 188, 46), 0.0, 6.2831853);
                this.drawArc(renderer, x, y, r, 1.2, Color.rgba(cr, cg, cb, 26), 0.0, 6.2831853);
                this.drawKeycap(renderer, kcX, kcY, 12.0, j + 1, false, false, true);
                continue;
            }

            let pl = 0.5 + 0.5 * Math.sin(time * 5.0 + <f64>j * 0.7);
            let targetGlow = target ? pl : 0.0;

            // soft colored halo outside the vessel (center stays clear)
            let haloA = 34.0 + 118.0 * Math.min(pulse, 1.2) + 54.0 * targetGlow;
            this.glowRing(renderer, x, y, r * 0.82, r * 2.05, cr, cg, cb, clampA(haloA));

            // dark contrast under-ring for crispness over the scene
            this.drawArc(renderer, x, y, r + 2.0, 5.0, Color.rgba(8, 6, 5, 90), 0.0, 6.2831853);

            // hue identity ring
            this.drawArc(renderer, x, y, r, 2.6, Color.rgba(cr, cg, cb, clampA(185.0 + 60.0 * targetGlow + 40.0 * pulse)), 0.0, 6.2831853);

            // brass/gold ring
            this.drawArc(renderer, x, y, r + 6.0, 2.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(150.0 + 60.0 * targetGlow)), 0.0, 6.2831853);

            // inner fine hairline
            this.drawArc(renderer, x, y, r - 6.5, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 48), 0.0, 6.2831853);

            // small diagonal ticks on the gold ring
            let tickRot = target ? time * 0.9 + <f64>j * 0.4 : <f64>j * 0.4;
            for (let i = 0; i < 4; i++) {
                let a = tickRot + 0.7853982 + <f64>i * 1.5707963;
                let ca = Math.cos(a);
                let sa = Math.sin(a);
                let r0 = r + 10.0;
                let r1 = r + 15.0;
                this.drawLine(renderer, x + ca * r0, y + sa * r0, x + ca * r1, y + sa * r1, 2.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 150));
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
                this.drawArc(renderer, x, y, ringR, 3.4, Color.rgba(255, 222, 152, clampA(215.0 + 35.0 * pl)), 0.0, 6.2831853);
                this.drawArc(renderer, x, y, ringR + 6.0 + 2.0 * pl, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(100.0 + 70.0 * pl)), 0.0, 6.2831853);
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
                    this.fillCircle(renderer, bx, by, beadR + 1.4, Color.rgba(10, 8, 6, 190));
                    this.fillCircle(renderer, bx, by, beadR, Color.rgb(255, 247, 230));
                    this.strokeCircle(renderer, bx, by, beadR + 0.8, 1.3, Color.rgba(cr, cg, cb, 235));
                } else {
                    this.fillCircle(renderer, bx, by, beadR + 1.2, Color.rgba(18, 14, 11, 210));
                    this.strokeCircle(renderer, bx, by, beadR, 1.1, Color.rgba(255, 240, 220, 78));
                    if (charge == 4 && b == 4) {
                        let np = 0.5 + 0.5 * Math.sin(time * 9.0);
                        this.strokeCircle(renderer, bx, by, beadR + 2.0 + np * 1.2, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(90.0 + 120.0 * np)));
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
        let p = this.portrait;
        let c = this.compact;
        let chipH = p ? 26.0 : (c ? 26.0 : 22.0);
        let chipW = lbl.tw + chipH * 0.5 + 24.0;
        let bob = Math.sin(time * 4.2 + (inner ? 1.6 : 0.0)) * 2.0;
        let chipY = inner ? (y + r + 10.0 + bob) : (y - r - chipH - 10.0 + bob);
        let chipX = x - chipW * 0.5;
        chipX = clampD(chipX, 8.0, this.bw - chipW - 8.0);
        chipY = clampD(chipY, 8.0, this.bh - chipH - 8.0);
        let pulse = 0.5 + 0.5 * Math.sin(time * 6.4);
        this.glowCircle(renderer, chipX + chipW * 0.5, chipY + chipH * 0.5, chipW * 0.72, 255, 200, 100, clampA(50.0 + 45.0 * pulse));
        this.fillRound(renderer, chipX, chipY, chipW, chipH, chipH * 0.5, Color.rgba(16, 11, 7, 226));
        this.strokeRound(renderer, chipX, chipY, chipW, chipH, chipH * 0.5, 1.3, Color.rgba(255, 216, 136, clampA(165.0 + 70.0 * pulse)));
        this.fillCircle(renderer, chipX + chipH * 0.48, chipY + chipH * 0.5, 2.6, Color.rgb(255, 224, 150));
        this.drawLabel(renderer, lbl, chipX + chipW * 0.5 + 5.0, chipY + (chipH - lbl.th) * 0.5, Color.rgb(255, 230, 168), 1, 1.0, 1.0, false);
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
            this.drawResTag(renderer, time, x, y, baseR + 10.0, inner);
            return;
        }

        let s = 1.0 + 0.025 * Math.sin(time * 3.2 + (inner ? 1.3 : 0.0));
        let r = baseR * s;
        let wild = L.kind == 3;
        let veiled = L.kind == 1;
        let cracked = L.kind == 2;
        let ar = wild ? 255 : hr;
        let ag = wild ? 218 : hg;
        let ab = wild ? 140 : hb;
        let pl = 0.5 + 0.5 * Math.sin(time * 4.6 + (inner ? 1.1 : 0.0));

        // colored halo (cache the orb in its own color)
        this.glowRing(renderer, x, y, r * 0.78, r * 2.05, ar, ag, ab, clampA(wild ? 120.0 + 40.0 * pl : 66.0 + 24.0 * pl));

        if (wild) {
            this.drawArc(renderer, x, y, r, 3.2, Color.rgba(255, 214, 128, 238), 0.0, 6.2831853);
            this.drawArc(renderer, x, y, r - 2.0, 1.2, Color.rgba(255, 248, 228, 205), 0.0, 6.2831853);
            this.drawArc(renderer, x, y, r + 9.0 + 2.0 * pl, 1.8, Color.rgba(255, 230, 170, 190), 0.0, 6.2831853);
            let rot = time * 1.4 + (inner ? 0.45 : 0.0);
            for (let i = 0; i < 4; i++) {
                let a = rot + <f64>i * 1.5707963;
                let sx = x + Math.cos(a) * (r + 9.0);
                let sy = y + Math.sin(a) * (r + 9.0);
                this.drawDiamond(renderer, sx, sy, 4.2, 4.2, Color.rgb(255, 238, 186));
                this.drawDiamond(renderer, x + Math.cos(a + 0.785398) * (r + 13.0), y + Math.sin(a + 0.785398) * (r + 13.0), 2.2, 2.2, Color.rgba(255, 226, 160, 170));
            }
        } else if (cracked) {
            let rot = time * 0.9 + (inner ? 0.35 : 0.0);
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
            this.drawArc(renderer, x, y, r, 2.8, Color.rgba(214, 198, 255, 232), 0.0, 6.2831853);
            this.dashedArc(renderer, x, y, r + 10.0, 2.2, Color.rgba(186, 166, 255, 205), 0.0, 6.2831853, 12);
            this.drawArc(renderer, x, y, r - 6.0, 1.1, Color.rgba(200, 188, 255, 120), 0.0, 6.2831853);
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
            // lane pip(s) at the top: outer = one, inner = two
            let py = y - r - (inner ? -13.0 : 16.0);
            if (inner) {
                this.fillCircle(renderer, x - 5.5, py, 2.6, Color.rgba(goldR, goldG, goldB, 230));
                this.fillCircle(renderer, x + 5.5, py, 2.6, Color.rgba(goldR, goldG, goldB, 230));
            } else {
                this.fillCircle(renderer, x, py, 2.6, Color.rgba(goldR, goldG, goldB, 230));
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

        // Pause button
        let pb = this.pauseBtn;
        this.fillCircle(renderer, pb.cx(), pb.cy(), pb.w * 0.5, Color.rgba(14, 11, 9, 185));
        this.strokeCircle(renderer, pb.cx(), pb.cy(), pb.w * 0.5, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 155));
        this.strokeCircle(renderer, pb.cx(), pb.cy(), pb.w * 0.5 - 4.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 26));
        let barW = p ? 7.0 : 5.0;
        let barH = p ? 26.0 : 18.0;
        let barGap = p ? 9.0 : 6.0;
        this.fillRound(renderer, pb.cx() - barGap - barW, pb.cy() - barH * 0.5, barW, barH, 2.0, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B));
        this.fillRound(renderer, pb.cx() + barGap, pb.cy() - barH * 0.5, barW, barH, 2.0, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B));

        // Level tag + name
        let lx0 = p ? this.pad + 92.0 : (c ? this.pad + 82.0 : this.pad + 58.0);
        let tag = this.lblLevelTag;
        if (tag != null) {
            let n0 = sim.levelIndex + 1;
            tag.set("LEVEL " + (n0 < 10 ? "0" : "") + n0.toString());
        }
        let tagY = p ? this.topPad + 2.0 : (c ? this.topPad - 4.0 : this.topPad - 2.0);
        this.drawLabel(renderer, tag, lx0, tagY, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 0);
        let nm = this.lblLevelName;
        if (nm != null) { nm.set(sim.levelName()); }
        this.drawLabel(renderer, nm, lx0, p ? this.topPad + 36.0 : (c ? this.topPad + 22.0 : this.topPad + 20.0), Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0);

        // Candles + progress
        let cS = p ? 1.55 : (c ? 1.25 : 1.0);
        let candleSp = p ? 78.0 : (c ? 72.0 : 56.0);
        let candleY = p ? this.topPad + 214.0 : (c ? this.topPad + 96.0 : this.topPad + 76.0);
        let nCand = sim.candlesMax;
        if (nCand < 1) { nCand = 1; }
        if (nCand > 3) { nCand = 3; }
        for (let cc = 0; cc < nCand; cc++) {
            let ccx = cx + (<f64>cc - <f64>(nCand - 1) * 0.5) * candleSp;
            let lit: f64 = cc < 3 ? clampD(<f64>sim.candleGlow[cc], 0.0, 1.0) : 0.0;
            this.drawCandle(renderer, ccx, candleY, cS, lit, time);
        }
        let progW = p ? 320.0 : (c ? 320.0 : 240.0);
        let progH = p ? 6.0 : 4.0;
        let progY = candleY + (p ? 24.0 : 15.0);
        this.fillRound(renderer, cx - progW * 0.5 - 1.5, progY - 1.5, progW + 3.0, progH + 3.0, 4.0, Color.rgba(8, 6, 5, 150));
        this.fillRound(renderer, cx - progW * 0.5, progY, progW, progH, 3.0, Color.rgba(255, 246, 230, 36));
        let pr = clampD(<f64>sim.progress(), 0.0, 1.0);
        if (pr > 0.0) {
            this.glowCircle(renderer, cx - progW * 0.5 + progW * pr, progY + progH * 0.5, 18.0, C_GOLD_R, C_GOLD_G, C_GOLD_B, 70);
            this.fillRound(renderer, cx - progW * 0.5, progY, progW * pr, progH, 3.0, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B));
            this.fillCircle(renderer, cx - progW * 0.5 + progW * pr, progY + progH * 0.5, progH * 0.5 + 1.0, Color.rgb(255, 238, 196));
        }

        // Score / combo / best
        let rx = this.bw - this.pad;
        let sc = this.lblScoreCap;
        if (sc != null) { sc.set("SCORE"); }
        let capY = p ? this.topPad + 2.0 : (c ? this.topPad - 4.0 : this.topPad - 8.0);
        this.drawLabel(renderer, sc, rx, capY, Color.rgba(236, 224, 204, 185), 2);
        let sv = this.lblScore;
        if (sv != null) { sv.set(formatInt(<i32>Math.round(view.scoreShown))); }
        this.drawLabel(renderer, sv, rx, p ? this.topPad + 28.0 : (c ? this.topPad + 12.0 : this.topPad + 12.0), Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 2);

        let combo = view.combo;
        if (combo >= 2) {
            let cb = this.lblCombo;
            if (cb != null) { cb.set("COMBO ×" + combo.toString()); }
            let cy2 = p ? this.topPad + 102.0 : (c ? this.topPad + 70.0 : this.topPad + 68.0);
            let popScale = 1.0 + 0.22 * clampD(view.comboPop, 0.0, 1.0);
            let hot = combo >= 10;
            let crC = hot ? 255 : C_GOLD_R;
            let cgC = hot ? 228 : C_GOLD_G;
            let cbC = hot ? 160 : C_GOLD_B;
            let cp = 0.5 + 0.5 * Math.sin(time * 5.2);
            if (hot) {
                let gx = rx - 90.0;
                let gy = cy2 + (cb != null ? cb.th * 0.5 : 0.0);
                this.glowCircle(renderer, gx, gy, 110.0, 255, 210, 130, <i32>(35.0 + 35.0 * cp));
            }
            this.drawLabel(renderer, cb, rx, cy2, Color.rgb(crC, cgC, cbC), 2, 1.0, popScale);
            // combo progress ticks toward the next Ecto Burst (every 10)
            let nxt = combo % 10;
            if (nxt == 0) { nxt = 10; }
            let tickW = p ? 18.0 : (c ? 17.0 : 13.0);
            let tickGap = p ? 4.0 : 3.5;
            let totalW = 10.0 * tickW + 9.0 * tickGap;
            let tx0 = rx - totalW;
            let ty0 = cy2 + (p ? 42.0 : (c ? 38.0 : 32.0));
            for (let t = 0; t < 10; t++) {
                let on = t < nxt;
                let col = on ? (hot ? Color.rgba(255, 220, 150, 215) : Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 190)) : Color.rgba(236, 224, 204, 46);
                this.fillRound(renderer, tx0 + <f64>t * (tickW + tickGap), ty0, tickW, p ? 4.0 : 3.0, 2.0, col);
            }
        }
        if (view.bestScore > 0) {
            let bs = this.lblBest;
            if (bs != null) { bs.set("BEST " + formatInt(view.bestScore)); }
            let bestY = p ? this.topPad + 150.0 : (c ? this.topPad + 132.0 : this.topPad + 100.0);
            if (combo >= 2) {
                bestY = p ? this.topPad + 180.0 : (c ? this.topPad + 160.0 : this.topPad + 120.0);
            }
            this.drawLabel(renderer, bs, rx, bestY, Color.rgba(236, 224, 204, 135), 2);
        }
    }

    private drawStartBanner(renderer: Renderer, sim: Sim, time: f64, banner: f64): void {
        let p = this.portrait;
        let c = this.compact;
        let a = 1.0;
        if (banner > 0.9) { a = (1.1 - banner) / 0.2; }
        if (banner < 0.4) { a = banner / 0.4; }
        if (a <= 0.004) { return; }
        a = clampD(a, 0.0, 1.0);
        let cx = this.bw * 0.5;
        // Sit in the empty foreground strip below the emitter arc so the
        // level title never crosses the ghost's face or the cloche.
        let centerY = p ? this.bh - 118.0 : this.bh - 95.0;
        let slide = (1.0 - a) * 14.0;
        let bandH = p ? 170.0 : 150.0;
        this.fillRectGradH(renderer, 0.0, centerY - bandH * 0.5, this.bw, bandH, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
            GradientStop(0.32, Color.rgba(4, 3, 3, 110)),
            GradientStop(0.5, Color.rgba(4, 3, 3, 145)),
            GradientStop(0.68, Color.rgba(4, 3, 3, 110)),
            GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
        ]);
        let tag = this.lblStartSub;
        if (tag != null) {
            let n0 = sim.levelIndex + 1;
            tag.set("LEVEL " + (n0 < 10 ? "0" : "") + n0.toString());
        }
        let tagY = centerY - (p ? 56.0 : 50.0) + slide;
        this.drawLabel(renderer, tag, cx, tagY, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1, a);
        // side rules beside the level tag
        if (tag != null) {
            let rw = 46.0;
            let ly = tagY + tag.th * 0.5;
            let lx = cx - (tag.tw * 0.5 + 18.0 + rw);
            let rx2 = cx + tag.tw * 0.5 + 18.0;
            this.drawLine(renderer, lx, ly, lx + rw, ly, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(170.0 * a)));
            this.drawLine(renderer, rx2, ly, rx2 + rw, ly, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(170.0 * a)));
        }
        let st = this.lblStartTitle;
        if (st != null) { st.set(sim.levelName().toUpperCase()); }
        this.drawLabel(renderer, st, cx, centerY - (p ? 12.0 : 10.0) + slide, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, a, 1.0 + 0.02 * Math.sin(time * 2.0));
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
        let bandH = p ? 132.0 : 110.0;
        this.fillRectGradH(renderer, 0.0, centerY - bandH * 0.5, this.bw, bandH, [
            GradientStop(0.0, Color.rgba(4, 3, 3, 0)),
            GradientStop(0.28, Color.rgba(8, 6, 3, clampA(165.0 * a))),
            GradientStop(0.5, Color.rgba(14, 9, 4, clampA(218.0 * a))),
            GradientStop(0.72, Color.rgba(8, 6, 3, clampA(165.0 * a))),
            GradientStop(1.0, Color.rgba(4, 3, 3, 0)),
        ]);
        this.glowCircle(renderer, cx, centerY, p ? 260.0 : 230.0, 255, 208, 128, clampA((80.0 + 50.0 * pulse) * a));
        let bt = this.lblBurst;
        if (bt != null) { bt.set("ECTO BURST"); }
        this.drawLabel(renderer, bt, cx, centerY - (p ? 34.0 : 30.0), Color.rgb(255, 226, 156), 1, a, pop);
        let sub = this.lblBurstSub;
        if (sub != null) { sub.set("THE SPIRITS SLOW"); }
        this.fillRound(renderer, cx - 132.0, centerY + (p ? 10.0 : 6.0), 264.0, p ? 34.0 : 30.0, 16.0, Color.rgba(10, 7, 4, clampA(170.0 * a)));
        this.drawLabel(renderer, sub, cx, centerY + (p ? 16.0 : 12.0), Color.rgba(255, 242, 212, 245), 1, a, 1.0, false);
        if (bt != null) {
            let dy = centerY - (p ? 34.0 : 30.0) + bt.th * 0.5;
            let lx = cx - (bt.tw * 0.5 * pop + 26.0);
            let rx2 = cx + (bt.tw * 0.5 * pop + 26.0);
            this.drawDiamond(renderer, lx - 14.0, dy, 5.0, 5.0, Color.rgba(255, 222, 150, clampA(220.0 * a)));
            this.drawDiamond(renderer, rx2 + 14.0, dy, 5.0, 5.0, Color.rgba(255, 222, 150, clampA(220.0 * a)));
            this.drawLine(renderer, lx, dy, lx + 34.0, dy, 1.6, Color.rgba(255, 222, 150, clampA(170.0 * a)));
            this.drawLine(renderer, rx2, dy, rx2 + 34.0, dy, 1.6, Color.rgba(255, 222, 150, clampA(170.0 * a)));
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
            if (step <= 0) {
                this.fillCircle(renderer, px, y, 3.0, Color.rgba(240, 228, 204, 52));
            } else if (pipNo < step) {
                this.fillCircle(renderer, px, y, 3.2, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 190));
            } else if (pipNo == step) {
                this.glowCircle(renderer, px, y, 13.0, C_GOLD_R, C_GOLD_G, C_GOLD_B, 110);
                this.fillRound(renderer, px - 7.0, y - 3.4, 20.0, 6.8, 3.4, Color.rgb(255, 228, 160));
            } else {
                this.fillCircle(renderer, px, y, 3.0, Color.rgba(240, 228, 204, 52));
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
        this.fillRoundGrad(renderer, x, y, w, h, rad, Color.rgba(22, 17, 13, 240), Color.rgba(10, 8, 7, 242));
        // gold top sheen
        this.fillRoundGrad(renderer, x + 1.5, y + 1.5, w - 3.0, h * 0.42, rad - 1.5, Color.rgba(255, 226, 170, 18), Color.rgba(255, 226, 170, 0));
        this.strokeRound(renderer, x, y, w, h, rad, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(160.0 + 40.0 * ease)));
        this.strokeRound(renderer, x + 7.0, y + 7.0, w - 14.0, h - 14.0, rad - 7.0, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 28));
        // accent rule at the left edge of the card
        this.fillRound(renderer, x + 14.0, y + 22.0, 3.0, h - 44.0, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 170));
        if (wrongPulse > 0.0) {
            this.strokeRound(renderer, x, y, w, h, rad, 2.6, Color.rgba(255, 96, 84, clampA(235.0 * wrongPulse)));
        } else if (goodPulse > 0.0) {
            this.strokeRound(renderer, x, y, w, h, rad, 2.6, Color.rgba(255, 222, 150, clampA(220.0 * goodPulse)));
        }

        // pips
        if (p) {
            this.drawPips(renderer, x + 40.0, y + 32.0, tut.step);
        } else if (c) {
            this.drawPips(renderer, x + 34.0, y + 22.0, tut.step);
        } else {
            this.drawPips(renderer, x + 34.0, y + 24.0, tut.step);
        }

        // title + body
        let title = this.lblTutTitle;
        if (title != null) { title.set(tut.title); }
        if (p) {
            this.drawLabel(renderer, title, x + 40.0, y + 58.0, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, 1.0, false);
            this.layoutTutLines(tut.body, this.tutBodyW);
            this.drawTutLines(renderer, x + 40.0, y + 120.0, 35.0);
        } else if (c) {
            this.drawLabel(renderer, title, x + 182.0, y + 12.0, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, 1.0, false);
            this.layoutTutLines(tut.body, this.tutBodyW);
            this.drawTutLines(renderer, x + 182.0, y + 56.0, 27.0);
        } else {
            this.drawLabel(renderer, title, x + 34.0, y + 40.0, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, 1.0, false);
            this.layoutTutLines(tut.body, this.tutBodyW);
            this.drawTutLines(renderer, x + 34.0, y + 80.0, 23.0);
        }

        // SKIP control (drawn offset; hit rect stays at its resting position)
        let sk = this.tutSkipRect;
        let skx = sk.x + ox + shakeX;
        let sky = sk.y + oy;
        this.fillRound(renderer, skx, sky, sk.w, sk.h, sk.h * 0.5, Color.rgba(255, 246, 228, 14));
        this.strokeRound(renderer, skx, sky, sk.w, sk.h, sk.h * 0.5, 1.0, Color.rgba(C_BONE_R, C_BONE_G, C_BONE_B, 74));
        let skl = this.lblTutSkip;
        if (skl != null) { skl.set("SKIP"); }
        this.drawLabel(renderer, skl, skx + sk.w * 0.5, sky + sk.h * 0.5 - (skl != null ? skl.th * 0.5 : 0.0), Color.rgba(238, 226, 204, 190), 1, 1.0, 1.0, false);

        // primary button or action hint
        let br = this.tutBtnDraw;
        br.set(this.tutBtnRect.x + ox + shakeX, this.tutBtnRect.y + oy, this.tutBtnRect.w, this.tutBtnRect.h);
        if (tut.button != "") {
            let bl = this.lblTutBtn;
            if (bl != null) { bl.set(tut.button); }
            this.drawButton(renderer, br, bl, true, time, tut.pointerTappable, true);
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
                let chipW = ah.tw + 40.0;
                let chipH = p ? 52.0 : (c ? 46.0 : 40.0);
                let cxp = cxA;
                let cyp = cyA;
                if (c) {
                    // compact bar: sit in the free space left of SKIP
                    cxp = x + w - 30.0 - 104.0 - 20.0 - chipW * 0.5;
                    cyp = y + h * 0.5;
                } else if (!p) {
                    // landscape right column: center in the button column
                    cxp = x + w - 122.0;
                    cyp = y + h - 62.0;
                }
                let chipX = cxp - chipW * 0.5;
                let chipY = cyp - chipH * 0.5;
                this.fillRound(renderer, chipX, chipY, chipW, chipH, chipH * 0.5, Color.rgba(10, 8, 6, 170));
                this.strokeRound(renderer, chipX, chipY, chipW, chipH, chipH * 0.5, 1.2, wrongHint ? Color.rgba(255, 110, 96, clampA(180.0 * hInt)) : Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, clampA(80.0 + 70.0 * pulse)));
                // pulsing marker dot to the left of the label
                let dotX = chipX + 16.0;
                let dotY = chipY + chipH * 0.5;
                this.fillCircle(renderer, dotX, dotY, 3.0, col);
                this.drawArc(renderer, dotX, dotY, 5.0 + 3.5 * pulse, 1.2, Color.rgba(hcR, hcG, hcB, clampA(150.0 * (1.0 - pulse))), 0.0, 6.2831853);
                this.drawLabel(renderer, ah, cxp + 5.0, cyp - ah.th * 0.5, col, 1, aHint, 1.0 + 0.04 * (wrongHint || goodHint ? hInt : 0.0), false);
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
        let p = this.portrait;
        let c = this.compact;
        let cx = this.bw * 0.5;

        this.drawLeads(renderer, time, view, sim);
        this.drawTopHud(renderer, sim, time, view);
        this.drawEmitterControls(renderer, sim, time, view);
        this.drawTutorial(renderer, time, view, sim);
        if (!view.tut.on) {
            this.drawStartBanner(renderer, sim, time, view.startBanner);
        }
        this.drawBurstBanner(renderer, time, view.burstT);
    }

    // ---- screens

    drawTitle(renderer: Renderer, time: f64, contLevel: i32, muted: bool, hasProgress: bool): void {
        let p = this.portrait;
        this.dimScreen(renderer, 120);
        let cx = this.bw * 0.5;

        // wordmark
        let wm = this.lblWordmark;
        if (wm != null) { wm.set("SPECTRAL SORT"); }
        let titleY = p ? 190.0 : (this.compact ? 96.0 : 150.0);
        this.drawLabel(renderer, wm, cx, titleY, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1);
        let sub = this.lblSubtitle;
        if (sub != null) { sub.set("A HAUNTED FLOW OF SPIRITS"); }
        this.drawLabel(renderer, sub, cx, titleY + (p ? 104.0 : 112.0), Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 1);
        // short gold rule
        let ry = titleY + (p ? 156.0 : 152.0);
        this.fillRound(renderer, cx - 44.0, ry, 88.0, 2.0, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 200));

        // buttons
        let a = this.lblBtnA;
        if (a != null) {
            if (hasProgress) {
                a.set("CONTINUE · LEVEL " + contLevel.toString());
            } else {
                a.set("BEGIN THE SÉANCE");
            }
        }
        this.drawButton(renderer, this.titleA, a, true, time);
        let b = this.lblBtnB;
        if (b != null) { b.set("CHAPTERS"); }
        this.drawButton(renderer, this.titleB, b, false, time, true, false);

        // mute
        let m = this.lblMute;
        if (m != null) { m.set(muted ? "SOUND OFF" : "SOUND ON"); }
        this.drawLabel(renderer, m, this.muteRect.x + this.muteRect.w, this.topPad + (p ? 18.0 : 12.0), muted ? Color.rgba(220, 208, 190, 130) : Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 210), 2);

        // hint
        let hint = this.lblHint;
        if (hint != null) {
            hint.set(p ? "Match each lead spirit to its vessel." : "Tap the vessel that matches each lead spirit before it reaches the veil.");
        }
        this.drawLabel(renderer, hint, cx, this.bh - (p ? 150.0 : (this.compact ? 86.0 : 72.0)), Color.rgba(236, 224, 204, 160), 1);
    }

    drawLevels(renderer: Renderer, time: f64, maxLevel: i32, stars: StaticArray<i32>, totalLevels: i32): void {
        let p = this.portrait;
        this.dimScreen(renderer, 196);
        let hp = this.pad;
        // header
        let hd = this.lblHeader;
        if (hd != null) {
            hd.set("THE DRAWING ROOM");
            let hy = p ? this.topPad + 86.0 : this.topPad + (this.backRect.h - hd.th) * 0.5;
            this.drawLabel(renderer, hd, p ? this.bw * 0.5 : hp + 196.0, hy, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), p ? 1 : 0);
        }

        // back pill
        this.fillRound(renderer, this.backRect.x, this.backRect.y, this.backRect.w, this.backRect.h, this.backRect.h * 0.5, Color.rgba(22, 17, 14, 230));
        this.strokeRound(renderer, this.backRect.x, this.backRect.y, this.backRect.w, this.backRect.h, this.backRect.h * 0.5, 1.4, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 150));
        this.drawChevron(renderer, this.backRect.x + (p ? 38.0 : (this.compact ? 34.0 : 28.0)), this.backRect.cy(), p ? 9.0 : (this.compact ? 9.0 : 6.5), Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), 2.4);
        let bk = this.lblBack;
        if (bk != null) { bk.set("BACK"); }
        this.drawLabel(renderer, bk, this.backRect.x + (p ? 62.0 : (this.compact ? 62.0 : 46.0)), this.backRect.cy() - (bk != null ? bk.th * 0.5 : 0.0), Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 0, 1.0, 1.0, false);

        // tile grid
        let c = this.gridCell;
        let g = this.gridGap;
        let tn = this.lblTile;
        for (let i = 0; i < totalLevels && i < 25; i++) {
            let col = i % 5;
            let row = i / 5;
            let x = this.gridX + <f64>col * (c + g);
            let y = this.gridY + <f64>row * (c + g);
            let unlocked = i < maxLevel;
            let done = stars[i] > 0;
            let current = i == maxLevel - 1;
            let rad = c * 0.16;
            if (current) {
                let pl = 0.5 + 0.5 * Math.sin(time * 3.4);
                this.glowCircle(renderer, x + c * 0.5, y + c * 0.5, c * 0.85, C_GOLD_R, C_GOLD_G, C_GOLD_B, <i32>(50.0 + 60.0 * pl));
            }
            if (unlocked) {
                this.fillRound(renderer, x, y, c, c, rad, done ? Color.rgba(40, 30, 21, 240) : Color.rgba(27, 21, 17, 236));
                this.strokeRound(renderer, x, y, c, c, rad, current ? 3.0 : 1.6, done ? Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 210) : Color.rgba(236, 210, 170, current ? 220 : 100));
                if (current) {
                    let pl = 0.5 + 0.5 * Math.sin(time * 3.4);
                    this.strokeRound(renderer, x - 4.0, y - 4.0, c + 8.0, c + 8.0, rad + 4.0, 1.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, <i32>(70.0 + 120.0 * pl)));
                }
                if (tn != null) {
                    tn.set((i + 1).toString());
                    this.drawLabel(renderer, tn, x + c * 0.5, y + c * 0.16, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1, 1.0, 1.0, false);
                }
                // stars
                let sr = c * 0.075;
                let sy = y + c * 0.72;
                for (let s = 0; s < 3; s++) {
                    let sx = x + c * 0.5 + (<f64>s - 1.0) * c * 0.2;
                    if (s < stars[i]) {
                        this.drawStar(renderer, sx, sy, sr, Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B), true);
                    } else {
                        this.drawStar(renderer, sx, sy, sr * 0.85, Color.rgba(236, 220, 196, 70), false, 1.2);
                    }
                }
            } else {
                this.fillRound(renderer, x, y, c, c, rad, Color.rgba(12, 10, 9, 170));
                this.strokeRound(renderer, x, y, c, c, rad, 1.2, Color.rgba(220, 206, 184, 32));
                if (tn != null) {
                    tn.set((i + 1).toString());
                    this.drawLabel(renderer, tn, x + c * 0.5, y + c * 0.24, Color.rgba(220, 206, 184, 70), 1, 1.0, 1.0, false);
                }
                // tiny lock: body + shackle
                let lx = x + c * 0.5;
                let ly = y + c * 0.62;
                let lw = c * 0.16;
                let lh = c * 0.12;
                this.fillRound(renderer, lx - lw * 0.5, ly, lw, lh, lw * 0.18, Color.rgba(200, 186, 164, 60));
                this.drawArc(renderer, lx, ly, lw * 0.32, 2.0, Color.rgba(200, 186, 164, 60), 3.14159, 6.28318);
            }
        }
    }

    drawPause(renderer: Renderer, time: f64, muted: bool): void {
        this.dimScreen(renderer, 190);
        let px = this.pauseCardX;
        let py = this.pauseCardY;
        let pw = this.pauseCardW;
        let ph = this.pauseCardH;
        this.drawPanel(renderer, px, py, pw, ph, time);
        let cx = this.bw * 0.5;
        let title = this.lblPanelTitle;
        if (title != null) { title.set("PAUSED"); }
        let ty = py + (this.portrait ? 64.0 : (this.compact ? 50.0 : 42.0));
        this.drawLabel(renderer, title, cx, ty, Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1);
        // gold rule under the title
        let ry = ty + (title != null ? title.th : 56.0) + (this.portrait ? 22.0 : 16.0);
        this.fillRound(renderer, cx - 36.0, ry, 72.0, 2.0, 1.0, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 190));
        this.drawDiamond(renderer, cx - 48.0, ry + 1.0, 3.5, 3.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 180));
        this.drawDiamond(renderer, cx + 48.0, ry + 1.0, 3.5, 3.5, Color.rgba(C_GOLD_R, C_GOLD_G, C_GOLD_B, 180));

        let a = this.lblBtnA;
        if (a != null) { a.set("RESUME"); }
        this.drawButton(renderer, this.pauseA, a, true, time);
        let b = this.lblBtnB;
        if (b != null) { b.set("RESTART LEVEL"); }
        this.drawButton(renderer, this.pauseB, b, false, time, true, false);
        let c = this.lblBtnC;
        if (c != null) { c.set("HOW TO PLAY"); }
        this.drawButton(renderer, this.pauseC, c, false, time, true, false);
        let d = this.lblBtnD;
        if (d != null) { d.set("CHAPTERS"); }
        this.drawButton(renderer, this.pauseD, d, false, time, true, false);
        let e = this.lblBtnE;
        if (e != null) { e.set(muted ? "SOUND OFF" : "SOUND ON"); }
        this.drawButton(renderer, this.pauseE, e, false, time, true, false);
    }

    drawResult(
        renderer: Renderer,
        sim: Sim,
        time: f64,
        resultT: f64,
        newBest: bool,
        oldBest: i32,
        stars: i32,
    ): void {
        let p = this.portrait;
        let f = p ? 1.0 : (this.compact ? 1.3 : 1.0);
        this.dimScreen(renderer, 150);
        this.drawPanel(renderer, this.cardX, this.cardY, this.cardW, this.cardH, time);
        let cx = this.bw * 0.5;
        let top = this.cardY + (p ? 62.0 : 40.0 * f);
        let won = sim.state == 1;

        let title = this.lblResultTitle;
        if (title != null) { title.set(won ? "SÉANCE COMPLETE" : "THE VEIL CLOSES"); }
        this.drawLabel(renderer, title, cx, top, won ? Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B) : Color.rgb(232, 120, 110), 1, 1.0, 1.0 + 0.04 * Math.sin(resultT * 3.0));

        // stars
        let sy = this.cardY + (p ? 220.0 : 140.0 * f);
        let sr = p ? 50.0 : (this.compact ? 46.0 : 36.0);
        let sp = p ? 118.0 : (this.compact ? 112.0 : 88.0);
        for (let i = 0; i < 3; i++) {
            let sx = cx + (<f64>i - 1.0) * sp;
            let earned = won && i < stars;
            let appear = resultT - 0.18 - <f64>i * 0.26;
            if (earned) {
                if (appear > 0.0) {
                    let e = appear / 0.24;
                    if (e > 1.0) { e = 1.0; }
                    let pop = e + 0.35 * Math.sin(e * 3.14159);
                    this.glowCircle(renderer, sx, sy, sr * 2.1 * e, C_GOLD_R, C_GOLD_G, C_GOLD_B, <i32>(170.0 * e));
                    this.drawStar(renderer, sx, sy, sr * pop, Color.rgb(247, 208, 122), true);
                }
            } else {
                this.drawStar(renderer, sx, sy, sr * 0.88, Color.rgba(236, 220, 196, 70), false, 2.2);
            }
        }

        // score
        let cap = this.lblResultScoreCap;
        if (cap != null) { cap.set("SCORE"); }
        this.drawLabel(renderer, cap, cx, this.cardY + (p ? 352.0 : 250.0 * f), Color.rgba(236, 224, 204, 180), 1);
        let sc = this.lblResultScore;
        if (sc != null) { sc.set(formatInt(sim.score)); }
        this.drawLabel(renderer, sc, cx, this.cardY + (p ? 382.0 : 266.0 * f), Color.rgb(C_BONE_R, C_BONE_G, C_BONE_B), 1);

        let best = this.lblResultBest;
        if (best != null) {
            if (won && newBest) {
                best.set("NEW BEST");
            } else if (best != null) {
                let hi = sim.score > oldBest ? sim.score : oldBest;
                best.set("BEST " + formatInt(hi));
            }
        }
        this.drawLabel(renderer, best, cx, this.cardY + (p ? 512.0 : 366.0 * f), won && newBest ? Color.rgb(C_GOLD_R, C_GOLD_G, C_GOLD_B) : Color.rgba(236, 224, 204, 170), 1);

        let stat = this.lblResultStat;
        if (stat != null) {
            if (won) {
                stat.set("MAX COMBO ×" + sim.maxCombo.toString() + "  ·  ORBS " + sim.absorbed.toString());
            } else {
                stat.set("ORBS DRAWN " + sim.absorbed.toString() + "  ·  KEEP THE CANDLES LIT");
            }
        }
        this.drawLabel(renderer, stat, cx, this.cardY + (p ? 556.0 : 398.0 * f), Color.rgba(236, 224, 204, 150), 1);

        // buttons
        let a = this.lblBtnA;
        let b = this.lblBtnB;
        let c = this.lblBtnC;
        if (won) {
            if (a != null) { a.set(sim.levelIndex + 1 < 25 ? "NEXT LEVEL" : "BACK TO CHAPTERS"); }
            if (b != null) { b.set("REPLAY"); }
            if (c != null) { c.set("LEVEL SELECT"); }
            this.drawButton(renderer, this.resultA, a, true, time);
            this.drawButton(renderer, this.resultB, b, false, time, true, false);
            this.drawButton(renderer, this.resultC, c, false, time, true, false);
        } else {
            if (a != null) { a.set("TRY AGAIN"); }
            if (b != null) { b.set("LEVEL SELECT"); }
            this.drawButton(renderer, this.resultA, a, true, time);
            this.drawButton(renderer, this.resultB, b, false, time, true, false);
        }
    }

    // Floating score/banner text drawn in play screen design coords
    // kind: 0 normal +score (bone), 1 MANIFEST (gold, larger), 2 MISS (red),
    //       3 RESONANT / ECTO BURST (bright gold, slightly larger).
    drawFloating(renderer: Renderer, text: string, x: f64, y: f64, opacity: f64, scale: f64, kind: i32): void {
        let lf = this.lblFloat;
        if (lf == null || opacity <= 0.004) { return; }
        lf.set(text);
        let col: Color;
        let sc = scale;
        if (kind == 1) { col = Color.rgb(255, 220, 136); sc = scale * 1.18; }
        else if (kind == 2) { col = Color.rgb(246, 108, 98); sc = scale * 0.96; }
        else if (kind == 3) { col = Color.rgb(255, 232, 162); sc = scale * 1.12; }
        else { col = Color.rgb(255, 244, 224); }
        if (kind == 1 || kind == 3) {
            let gw = lf.tw * sc * 0.62 + 44.0;
            this.glowCircle(renderer, x, y + lf.th * 0.5, gw, 255, 214, 132, clampA(72.0 * opacity));
        }
        this.drawLabel(renderer, lf, x, y, col, 1, opacity, sc);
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
