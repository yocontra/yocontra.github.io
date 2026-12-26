import {
    BufferAttribute, CustomBlending, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer,
    InterleavedBufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3,
} from 'three';
// Every glowing bit: trails, bursts, rings, dust and the aim line.

export const SOFT: number = 0;
export const RING: number = 1;
export const DISC: number = 2;
export const STAR: number = 3;
const MAX: number = 420;
const STRIDE: number = 12;

class Bit {
    look: number = 0;
    flat: boolean = false;
    x: number = 0; y: number = 0; z: number = 0;
    vx: number = 0; vy: number = 0; vz: number = 0;
    r: number = 1; g: number = 1; b: number = 1;
    size: number = 0.1; grow: number = 0; spin: number = 0;
    drag: number = 0; fall: number = 0;
    age: number = 0; life: number = 1;
}

export class Sparks {
    count: number = 0;
    private bits: Bit[] = [];
    private live: number = 0;
    readonly data: Float32Array = new Float32Array(MAX * STRIDE);
    readonly mesh: Mesh;
    private readonly buffer: InstancedInterleavedBuffer;
    private readonly geometry: InstancedBufferGeometry;
    readonly right: Vector3 = new Vector3(1, 0, 0);
    readonly up: Vector3 = new Vector3(0, 1, 0);
    private seed: number = 12345;

    constructor() {
        this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE);
        this.buffer.setUsage(DynamicDrawUsage);
        const g = this.geometry = new InstancedBufferGeometry();
        g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        g.setAttribute('aPlace', new InterleavedBufferAttribute(this.buffer, 4, 0));
        g.setAttribute('aTint', new InterleavedBufferAttribute(this.buffer, 4, 4));
        g.setAttribute('aLook', new InterleavedBufferAttribute(this.buffer, 4, 8));
        const material = new ShaderMaterial({
            uniforms: { uRight: { value: this.right }, uUp: { value: this.up } },
            vertexShader: SPARK_VERTEX, fragmentShader: SPARK_FRAGMENT,
            transparent: true, depthWrite: false, toneMapped: false,
            blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
        });
        this.mesh = new Mesh(g, material);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 10;
    }

    /** Looks only: this random source never touches the rules. */
    rand(): number {
        this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
        return (this.seed >>> 8) / 16777216.0;
    }

    spawn(look: number, x: number, y: number, z: number, size: number, life: number, r: number, g: number, b: number): Bit {
        if (this.live === this.bits.length) { this.bits.push(new Bit()); }
        if (this.live >= MAX) { this.live = MAX - 1; }
        let p = this.bits[this.live++];
        p.look = look; p.flat = false; p.x = x; p.y = y; p.z = z; p.size = size; p.life = life; p.age = 0;
        p.r = r; p.g = g; p.b = b; p.vx = p.vy = p.vz = p.grow = p.spin = p.drag = p.fall = 0;
        return p;
    }

    /** Throws bits in all directions. */
    burst(n: number, x: number, y: number, z: number, speed: number, r: number, g: number, b: number): void {
        for (let i = 0; i < n; i++) {
            let a = this.rand() * Math.PI * 2, s = speed * (0.35 + 0.65 * this.rand());
            let p = this.spawn(i % 3 === 0 ? STAR : SOFT, x, y, z, 0.10 + 0.14 * this.rand(), 0.35 + 0.45 * this.rand(), r, g, b);
            p.vx = Math.cos(a) * s; p.vz = Math.sin(a) * s; p.vy = speed * (0.2 + 0.8 * this.rand());
            p.drag = 2.6; p.fall = 7; p.spin = this.rand() * 6;
        }
    }

    ring(x: number, y: number, z: number, size: number, life: number, r: number, g: number, b: number): void {
        let p = this.spawn(RING, x, y, z, 0.25, life, r, g, b);
        p.flat = true; p.grow = size / life;
    }

    clear(): void { this.live = 0; }

    begin(dt: number): void {
        this.count = 0;
        for (let i = 0; i < this.live; i++) {
            let p = this.bits[i];
            p.age += dt;
            if (p.age >= p.life) {
                this.live--;
                this.bits[i] = this.bits[this.live];
                this.bits[this.live] = p;
                i--;
                continue;
            }
            let k = Math.max(0, 1 - p.drag * dt);
            p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.fall * dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
            if (p.y < 0.03 && p.fall > 0) { p.y = 0.03; p.vy = -p.vy * 0.4; }
            p.size += p.grow * dt;
            let u = p.age / p.life, f = Math.min(1, (1 - u) * (1 - u) * 1.6);
            this.dot(p.look, p.x, p.y, p.z, p.size, p.r * f, p.g * f, p.b * f, 0, p.spin, 1, p.flat);
        }
    }

    /** Draws one mark for this frame only. cover: 0 adds light, 1 hides what is behind it. */
    dot(look: number, x: number, y: number, z: number, size: number, r: number, g: number, b: number, cover: number = 0, spin: number = 0, stretch: number = 1, flat: boolean = false): void {
        if (this.count >= MAX) { return; }
        const o = this.count++ * STRIDE, d = this.data;
        d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size;
        d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = cover;
        d[o + 8] = look; d[o + 9] = spin; d[o + 10] = stretch; d[o + 11] = flat ? 1 : 0;
    }

    upload(): void {
        this.geometry.instanceCount = this.count;
        this.mesh.visible = this.count > 0;
        this.buffer.clearUpdateRanges();
        this.buffer.addUpdateRange(0, this.count * STRIDE);
        this.buffer.needsUpdate = true;
    }

    dispose(): void { this.geometry.dispose(); (this.mesh.material as ShaderMaterial).dispose(); }
}

const SPARK_VERTEX = /* glsl */ `
attribute vec4 aPlace;
attribute vec4 aTint;
attribute vec4 aLook;  // kind, spin, stretch, lies flat
uniform vec3 uRight;
uniform vec3 uUp;
varying vec2 vAt;
varying vec4 vTint;
flat varying float vLook;
void main() {
  float c = cos(aLook.y); float s = sin(aLook.y);
  vec2 k = position.xy * vec2(1.0, aLook.z);
  vec2 q = vec2(k.x * c - k.y * s, k.x * s + k.y * c) * aPlace.w;
  vec3 r = mix(uRight, vec3(1.0, 0.0, 0.0), aLook.w);
  vec3 u = mix(uUp, vec3(0.0, 0.0, -1.0), aLook.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.xyz + r * q.x + u * q.y, 1.0);
  vAt = position.xy; vTint = aTint; vLook = aLook.x;
}`;
const SPARK_FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vTint;
flat varying float vLook;
void main() {
  float d = length(vAt);
  float a = pow(clamp(1.0 - d, 0.0, 1.0), 2.0);
  if (vLook > 2.5) { a = clamp(0.055 / (abs(vAt.x * vAt.y) * 9.0 + 0.05) - 0.12, 0.0, 1.0) * clamp(1.0 - d, 0.0, 1.0); }
  else if (vLook > 1.5) { a = smoothstep(1.0, 0.72, d); }
  else if (vLook > 0.5) { a = smoothstep(0.13, 0.0, abs(d - 0.82)); }
  // Alpha decides how much of the background stays: 0 adds light, 1 covers.
  gl_FragColor = vec4(vTint.rgb * a, a * vTint.a);
}`;
