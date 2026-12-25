// Draws and handles the interface: text, panels, buttons, pictures and focus.
import { Context } from "rive/host";
import { Image, ImageSampler } from "rive/image";
import { Mat2D } from "rive/mat2d";
import { BlendMode, Gradient, GradientStop, Paint, PaintStyle, StrokeCap, StrokeJoin } from "rive/paint";
import { Path } from "rive/path";
import { Renderer } from "rive/renderer";
import { Font, Text, TextAlign, TextOrigin, TextRunStyle, TextSizing, TextWrap } from "rive/text";
import { Vector } from "rive/vector";

export const TITLE: i32 = 0;
export const ITALIC: i32 = 1;
export const BODY: i32 = 2;
export const LEFT: i32 = 0;
export const CENTER: i32 = 1;
export const RIGHT: i32 = 2;

export const CREAM: u32 = 0xFFF6E9D2;
export const GOLD: u32 = 0xFFE9B863;
export const DIM: u32 = 0xFFB7A6BE;
export const INK: u32 = 0xFF241426;
export const NIGHT: u32 = 0xEE1B1022;
export const ROSE: u32 = 0xFFFF6A6A;

const ROUND: f32 = 0.5523;
const MAX_TEXTS: i32 = 160;

class Spot {
    id: string = "";
    x: f64 = 0; y: f64 = 0; w: f64 = 0; h: f64 = 0;
}

export class Ui {
    r: Renderer? = null;
    w: f64 = 0; h: f64 = 0;
    u: f64 = 1;               // size of one unit; a phone is about 375 units wide
    top: f64 = 0; bottom: f64 = 0; left: f64 = 0; right: f64 = 0;
    alpha: f64 = 1;
    keys: bool = false;       // the player uses keys or a gamepad, so the focus shows
    time: f64 = 0;
    px: f64 = -1; py: f64 = -1;
    down: bool = false;
    focus: string = "";
    over: bool = false;       // the pointer is on a button
    pressed: string = "";     // a button that was pressed since the last frame
    private clicked: string = "";
    private downAt: string = "";
    private spots: Array<Spot> = [];
    private last: Array<Spot> = [];
    private fonts: Array<Font> = [];
    private texts: Map<string, Text> = new Map<string, Text>();
    private images: Map<string, Image> = new Map<string, Image>();
    private sampler: ImageSampler = ImageSampler();
    private paths: Array<Path> = [];
    private paints: Array<Paint> = [];
    private usedPaths: i32 = 0;
    private usedPaints: i32 = 0;
    private ctx: Context;

    constructor(ctx: Context) {
        this.ctx = ctx;
        this.fonts = [ctx.font("CormorantGaramond-SemiBold")!, ctx.font("CormorantGaramond-Italic")!, ctx.font("Jost-Medium")!];
    }

    size(w: f64, h: f64): void {
        this.w = w; this.h = h;
        let s = Math.min(w, h);
        this.u = s < 600 ? Math.max(0.8, s / 375) : 1.6 + (s - 600) / 1200;
    }
    /** Tall screens stack things that wide screens put side by side. */
    get tall(): bool { return this.h > this.w; }

    begin(r: Renderer): void {
        this.r = r;
        this.usedPaths = 0; this.usedPaints = 0; this.alpha = 1;
        let t = this.last; this.last = this.spots; this.spots = t; this.spots.length = 0;
        this.pressed = "";
        this.over = false;
        if (this.texts.size > MAX_TEXTS) { this.texts.clear(); }
    }

    end(): void { this.clicked = ""; }

    // ---- input

    press(x: f64, y: f64): bool {
        this.px = x; this.py = y; this.down = true; this.keys = false;
        this.downAt = this.at(x, y);
        return this.downAt != "";
    }
    release(x: f64, y: f64): bool {
        this.down = false; this.px = x; this.py = y;
        if (this.downAt == "") { return false; }
        if (this.at(x, y) == this.downAt) { this.clicked = this.downAt; }
        this.downAt = "";
        return true;
    }
    at(x: f64, y: f64): string {
        for (let i = this.spots.length - 1; i >= 0; i--) {
            let s = this.spots[i];
            if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) { return s.id; }
        }
        return "";
    }
    accept(): void { if (this.focus != "") { this.clicked = this.focus; } }

    /** Moves the focus to the nearest button in a direction. */
    move(dx: f64, dy: f64): bool {
        this.keys = true;
        let from: Spot? = null;
        for (let i = 0; i < this.spots.length; i++) { if (this.spots[i].id == this.focus) { from = this.spots[i]; } }
        if (from == null) { this.focus = ""; return true; }   // the button is gone, so the screen picks its first one
        let best: f64 = 1e9, to = "";
        let fx = from.x + from.w * 0.5, fy = from.y + from.h * 0.5;
        for (let i = 0; i < this.spots.length; i++) {
            let s = this.spots[i], ax = s.x + s.w * 0.5 - fx, ay = s.y + s.h * 0.5 - fy;
            let along = ax * dx + ay * dy, side = Math.abs(ax * dy) + Math.abs(ay * dx);
            if (along < 2 || s.id == this.focus) { continue; }
            let score = along + side * 2.2;
            if (score < best) { best = score; to = s.id; }
        }
        if (to == "") { return false; }
        this.focus = to;
        return true;
    }

    // ---- shapes

    private path(): Path {
        if (this.usedPaths == this.paths.length) { this.paths.push(new Path()); }
        let p = this.paths[this.usedPaths++];
        p.reset();
        return p;
    }
    private tone(c: u32, a: f64 = 1): u32 {
        let k = <f64>(c >>> 24) * this.alpha * a;
        return (<u32>Math.max(0, Math.min(255, k)) << 24) | (c & 0xFFFFFF);
    }
    fill(c: u32): Paint {
        if (this.usedPaints == this.paints.length) { this.paints.push(new Paint()); }
        let p = this.paints[this.usedPaints++];
        p.gradient = null; p.style = PaintStyle.fill; p.color = this.tone(c); p.feather = 0; p.blendMode = BlendMode.srcOver;
        return p;
    }
    line(c: u32, width: f64): Paint {
        let p = this.fill(c);
        p.style = PaintStyle.stroke; p.thickness = <f32>width; p.cap = StrokeCap.round; p.join = StrokeJoin.round;
        return p;
    }

    box(x: f64, y: f64, w: f64, h: f64, radius: f64): Path {
        let p = this.path(), l = <f32>x, t = <f32>y, r = <f32>(x + w), b = <f32>(y + h);
        let c = <f32>Math.min(radius, Math.min(w, h) * 0.5), k = c * (1 - ROUND);
        p.moveTo(Vector(l + c, t)); p.lineTo(Vector(r - c, t)); p.cubicTo(Vector(r - k, t), Vector(r, t + k), Vector(r, t + c));
        p.lineTo(Vector(r, b - c)); p.cubicTo(Vector(r, b - k), Vector(r - k, b), Vector(r - c, b));
        p.lineTo(Vector(l + c, b)); p.cubicTo(Vector(l + k, b), Vector(l, b - k), Vector(l, b - c));
        p.lineTo(Vector(l, t + c)); p.cubicTo(Vector(l, t + k), Vector(l + k, t), Vector(l + c, t));
        p.close();
        return p;
    }
    circle(x: f64, y: f64, r: f64): Path { return this.box(x - r, y - r, r * 2, r * 2, r); }

    /** Part of a circle, clockwise from the top. amount goes from 0 to 1. */
    arc(x: f64, y: f64, r: f64, amount: f64): Path {
        let p = this.path(), n = <i32>Math.ceil(Math.max(0.01, amount) * 16), step = amount * Math.PI * 2 / <f64>n;
        let k = 4 / 3 * Math.tan(step / 4) * r;
        p.moveTo(Vector(<f32>x, <f32>(y - r)));
        for (let i = 0; i < n; i++) {
            let a = <f64>i * step - Math.PI * 0.5, b = a + step;
            p.cubicTo(Vector(<f32>(x + Math.cos(a) * r - Math.sin(a) * k), <f32>(y + Math.sin(a) * r + Math.cos(a) * k)),
                Vector(<f32>(x + Math.cos(b) * r + Math.sin(b) * k), <f32>(y + Math.sin(b) * r - Math.cos(b) * k)),
                Vector(<f32>(x + Math.cos(b) * r), <f32>(y + Math.sin(b) * r)));
        }
        return p;
    }
    draw(p: Path, paint: Paint): void { this.r!.drawPath(p, paint); }

    shade(x: f64, y: f64, w: f64, h: f64, radius: f64, c: u32, soft: f64): void {
        let p = this.fill(c);
        p.feather = <f32>soft;
        this.draw(this.box(x, y, w, h, radius), p);
    }

    /** A dark lacquered panel with a double gilded edge. */
    panel(x: f64, y: f64, w: f64, h: f64): void {
        let u = this.u, r = 16 * u;
        this.shade(x, y + 6 * u, w, h, r, 0x99000000, 18 * u);
        let p = this.fill(0xFFFFFFFF);
        p.gradient = Gradient.linear(Vector(<f32>x, <f32>y), Vector(<f32>x, <f32>(y + h)), [GradientStop(0, this.tone(0xF2331D3D)), GradientStop(1, this.tone(0xF6170D1E))]);
        this.draw(this.box(x, y, w, h, r), p);
        this.draw(this.box(x, y, w, h, r), this.line(0xFFB98642, 1.6 * u));
        this.draw(this.box(x + 5 * u, y + 5 * u, w - 10 * u, h - 10 * u, r - 4 * u), this.line(0x55E9B863, 1 * u));
    }

    star(x: f64, y: f64, r: f64, c: u32, edge: u32): void {
        let p = this.path();
        for (let i = 0; i < 10; i++) {
            let a = <f64>i * Math.PI / 5 - Math.PI / 2, d = i % 2 == 0 ? r : r * 0.47;
            let v = Vector(<f32>(x + Math.cos(a) * d), <f32>(y + Math.sin(a) * d));
            if (i == 0) { p.moveTo(v); } else { p.lineTo(v); }
        }
        p.close();
        this.draw(p, this.fill(c));
        this.draw(p, this.line(edge, r * 0.12));
    }

    /** A life. The flame is gone when it is out. */
    candle(x: f64, y: f64, s: f64, lit: bool): void {
        this.draw(this.box(x - s * 0.24, y - s * 0.1, s * 0.48, s * 0.75, s * 0.1), this.fill(lit ? 0xFFF3E2C0 : 0x88705F78));
        if (!lit) { return; }
        let f = 1 + Math.sin(this.time * 11 + x) * 0.07;
        let glow = this.fill(0x77FFA040);
        glow.feather = <f32>(s * 0.5);
        this.draw(this.circle(x, y - s * 0.42, s * 0.42), glow);
        this.drop(x, y - s * 0.14, s * 0.20, s * 0.66 * f, 0xFFFF9C33);
        this.drop(x, y - s * 0.16, s * 0.10, s * 0.38 * f, 0xFFFFF0B0);
    }
    private drop(x: f64, y: f64, w: f64, h: f64, c: u32): void {
        let p = this.path(), k = <f32>x, b = <f32>y, t = <f32>(y - h), d = <f32>w, m = <f32>(y - h * 0.3);
        p.moveTo(Vector(k, t));
        p.cubicTo(Vector(k + d * 0.3, t + <f32>h * 0.35), Vector(k + d, m - <f32>h * 0.1), Vector(k + d, m));
        p.cubicTo(Vector(k + d, b), Vector(k - d, b), Vector(k - d, m));
        p.cubicTo(Vector(k - d, m - <f32>h * 0.1), Vector(k - d * 0.3, t + <f32>h * 0.35), Vector(k, t));
        p.close();
        this.draw(p, this.fill(c));
    }

    picture(name: string, x: f64, y: f64, size: f64, opacity: f64 = 1): void {
        let i: Image? = null;
        if (this.images.has(name)) { i = this.images.get(name); }
        else { i = this.ctx.image(name); if (i != null) { this.images.set(name, i); } }
        if (i == null || i.width == 0) { return; }
        let m = Mat2D.identity(), k = size / <f64>i.width;
        m.xx = <f32>k; m.yy = <f32>k; m.tx = <f32>(x - size * 0.5); m.ty = <f32>(y - size * 0.5);
        let r = this.r!;
        r.save(); r.transform(m);
        r.drawImage(i, this.sampler, BlendMode.srcOver, <f32>(opacity * this.alpha));
        r.restore();
    }

    // ---- text

    private text(s: string, size: f64, font: i32, width: f64): Text {
        let px = Math.round(size * 2) / 2;
        let key = font.toString() + "|" + px.toString() + "|" + Math.round(width).toString() + "|" + s;
        if (this.texts.has(key)) { return this.texts.get(key); }
        let t = new Text(), style = new TextRunStyle(this.fonts[font]);
        style.size = <f32>px;
        style.foregroundColor = 0xFFFFFFFF;
        if (font == BODY) { style.letterSpacing = <f32>(px * 0.02); }
        t.origin = TextOrigin.baseline;
        t.wrap = width > 0 ? TextWrap.wrap : TextWrap.noWrap;
        if (width > 0) { t.sizing = TextSizing.autoHeight; t.maxWidth = <f32>width; t.align = TextAlign.center; }
        t.append(s, style);
        this.texts.set(key, t);
        return t;
    }
    measure(s: string, size: f64, font: i32): f64 {
        let t = this.text(s, size, font, 0);
        return t.lineCount > 0 ? <f64>t.line(0).width : 0;
    }

    /** Writes one line. y is the baseline. */
    write(s: string, x: f64, y: f64, size: f64, font: i32, color: u32, align: i32 = LEFT, shadow: bool = false): void {
        let t = this.text(s, size, font, 0);
        let w = align == LEFT || t.lineCount == 0 ? 0.0 : <f64>t.line(0).width;
        let at = align == CENTER ? x - w * 0.5 : align == RIGHT ? x - w : x;
        if (shadow) {
            let p = this.fill(0xCC0A0510);
            p.feather = <f32>(size * 0.14);
            this.put(t, at, y + size * 0.06, p);
        }
        this.put(t, at, y, this.fill(color));
    }

    /** Writes a centered paragraph. Returns its height. */
    paragraph(s: string, x: f64, y: f64, width: f64, size: f64, font: i32, color: u32): f64 {
        let t = this.text(s, size, font, width);
        this.put(t, x - width * 0.5, y, this.fill(color));
        return t.lineCount > 0 ? <f64>(t.line(t.lineCount - 1).bottom - t.line(0).top) : 0;
    }
    private put(t: Text, x: f64, y: f64, p: Paint): void {
        let r = this.r!, m = Mat2D.identity();
        m.tx = <f32>x; m.ty = <f32>y;
        r.save(); r.transform(m); t.draw(r, p); r.restore();
    }

    // ---- buttons

    /** Registers a touch area. Returns true in the frame after it was pressed. */
    area(id: string, x: f64, y: f64, w: f64, h: f64): bool {
        let s = new Spot();
        s.id = id; s.x = x; s.y = y; s.w = w; s.h = h;
        this.spots.push(s);
        if (!this.down && this.px >= x && this.px <= x + w && this.py >= y && this.py <= y + h) { this.over = true; }
        if (this.clicked != id) { return false; }
        this.pressed = id;
        this.focus = id;
        return true;
    }
    held(id: string): bool { return this.downAt == id; }
    hot(id: string): bool { return this.keys && this.focus == id; }

    ring(id: string, x: f64, y: f64, w: f64, h: f64, r: f64): void {
        if (!this.hot(id)) { return; }
        let g = 4 * this.u + Math.sin(this.time * 5) * this.u;
        this.draw(this.box(x - g, y - g, w + g * 2, h + g * 2, r + g), this.line(0xFFFFF2C8, 2.5 * this.u));
    }

    button(id: string, label: string, x: f64, y: f64, w: f64, h: f64, main: bool = false): bool {
        let hit = this.area(id, x, y, w, h), u = this.u, push = this.held(id) ? 2 * u : 0.0, r = h * 0.5;
        this.shade(x, y + 4 * u, w, h, r, 0x88000000, 7 * u);
        let p = this.fill(0xFFFFFFFF), a: u32 = main ? 0xFFFFDC8E : 0xF24A2C55, b: u32 = main ? 0xFFD98F34 : 0xF22A1734;
        p.gradient = Gradient.linear(Vector(<f32>x, <f32>y), Vector(<f32>x, <f32>(y + h)), [GradientStop(0, this.tone(a)), GradientStop(1, this.tone(b))]);
        this.draw(this.box(x, y + push, w, h, r), p);
        this.draw(this.box(x, y + push, w, h, r), this.line(main ? 0xFFFFEFC0 : 0xFFB98642, 1.4 * u));
        this.ring(id, x, y + push, w, h, r);
        let size = Math.min(h * 0.40, 19 * u);
        while (size > 9 * u && this.measure(label, size, BODY) > w - h * 0.7) { size -= u; }
        this.write(label, x + w * 0.5, y + push + h * 0.5 + size * 0.35, size, BODY, main ? INK : CREAM, CENTER);
        return hit;
    }

    /** A round button. The caller draws what is in it. */
    round(id: string, x: f64, y: f64, r: f64, lit: bool = false): bool {
        let grow = Math.max(0, 22 * this.u - r), hit = this.area(id, x - r - grow, y - r - grow, (r + grow) * 2, (r + grow) * 2);
        this.shade(x - r, y - r + 3 * this.u, r * 2, r * 2, r, 0x88000000, 6 * this.u);
        this.draw(this.circle(x, y, r), this.fill(this.held(id) ? 0xF25A3866 : lit ? 0xF26B3A2A : NIGHT));
        this.draw(this.circle(x, y, r), this.line(lit ? 0xFFFFE3A0 : 0xFFB98642, 1.6 * this.u));
        this.ring(id, x - r, y - r, r * 2, r * 2, r);
        return hit;
    }

    /** Simple line icons: pause, back, next, gear, bell, lock. */
    icon(name: string, x: f64, y: f64, s: f64, c: u32): void {
        let p = this.path(), k = <f32>s, a = <f32>x, b = <f32>y;
        if (name == "pause") {
            p.moveTo(Vector(a - k * 0.3, b - k * 0.5)); p.lineTo(Vector(a - k * 0.3, b + k * 0.5));
            p.moveTo(Vector(a + k * 0.3, b - k * 0.5)); p.lineTo(Vector(a + k * 0.3, b + k * 0.5));
        } else if (name == "back" || name == "next") {
            let d: f32 = name == "back" ? 1 : -1;
            p.moveTo(Vector(a + k * 0.28 * d, b - k * 0.55)); p.lineTo(Vector(a - k * 0.28 * d, b)); p.lineTo(Vector(a + k * 0.28 * d, b + k * 0.55));
        } else if (name == "gear") {
            for (let i = 0; i < 8; i++) {
                let g = <f64>i * Math.PI / 4, cs = <f32>Math.cos(g), sn = <f32>Math.sin(g);
                p.moveTo(Vector(a + cs * k * 0.48, b + sn * k * 0.48)); p.lineTo(Vector(a + cs * k * 0.66, b + sn * k * 0.66));
            }
            p.add(this.circle(x, y, s * 0.42));
        } else if (name == "lock") {
            this.draw(this.box(x - s * 0.4, y - s * 0.08, s * 0.8, s * 0.6, s * 0.12), this.fill(c));
            p.moveTo(Vector(a - k * 0.24, b)); p.cubicTo(Vector(a - k * 0.26, b - k * 0.7), Vector(a + k * 0.26, b - k * 0.7), Vector(a + k * 0.24, b));
        } else {
            p.moveTo(Vector(a, b - k * 0.62));
            p.cubicTo(Vector(a + k * 0.62, b - k * 0.5), Vector(a + k * 0.3, b + k * 0.1), Vector(a + k * 0.62, b + k * 0.36));
            p.lineTo(Vector(a - k * 0.62, b + k * 0.36));
            p.cubicTo(Vector(a - k * 0.3, b + k * 0.1), Vector(a - k * 0.62, b - k * 0.5), Vector(a, b - k * 0.62));
            p.close();
            this.draw(p, this.fill(c));
            this.draw(this.circle(x, y + s * 0.5, s * 0.13), this.fill(c));
            return;
        }
        this.draw(p, this.line(c, s * 0.17));
    }

    /** Darkens the picture behind a panel. */
    veil(c: u32): void { this.draw(this.box(-2, -2, this.w + 4, this.h + 4, 0), this.fill(c)); }
}
