// The light on the floor. It changes slowly from place to place, so small maps hold it, and each pixel of the
// floor reads them instead of all lamps.
import {
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import type { LightUniforms } from './material.ts'
import { CANDLE_SUM, FLOOR_X, FLOOR_Z, ROOMLIGHT } from './shaders.ts'

const VERTEX = `
out vec3 vGround;
void main() {
  gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  vGround = vec3(position.x * ${(FLOOR_X * 2).toFixed(1)}, 0.0, position.y * ${(FLOOR_Z * 2).toFixed(1)});
}`
const MOVING = `
layout(location = 0) out vec4 light;
layout(location = 1) out vec4 way;
in vec3 vGround;
void main() {
  Candles c = candlesAt(vGround, vec3(0.0, 1.0, 0.0));
  light = vec4(c.sum + roomLight(vGround, vec3(0.0, 1.0, 0.0)), max(c.all.r, max(c.all.g, c.all.b)));
  way = vec4(c.way, 1.0);
}`
const STILL = `
layout(location = 0) out vec4 light;
in vec3 vGround;
float grid(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wide(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(grid(i), grid(i + vec2(1.0, 0.0)), f.x), mix(grid(i + vec2(0.0, 1.0)), grid(i + 1.0), f.x), f.y);
}
void main() {
  light = vec4(moonLight(vGround), 0.86 + 0.28 * wide(vGround.xz * 0.33) * wide(vGround.zx * 0.71 + 5.0));
}`

export class FloorLight {
  private readonly moving = target(160, 128, 2)
  private readonly still = target(1280, 1024, 1)
  private readonly camera = new OrthographicCamera()
  private readonly page = new PlaneGeometry(1, 1)
  private readonly movingPass: Mesh
  private readonly stillPass: Mesh

  constructor(lights: LightUniforms) {
    const pass = (main: string) => {
      const m = new Mesh(
        this.page,
        new ShaderMaterial({
          glslVersion: GLSL3,
          uniforms: { ...lights },
          vertexShader: VERTEX,
          fragmentShader: `${ROOMLIGHT}\n${CANDLE_SUM}\n${main}`,
          depthTest: false,
          depthWrite: false,
        }),
      )
      m.frustumCulled = false
      return m
    }
    this.movingPass = pass(MOVING)
    this.stillPass = pass(STILL)
  }

  get maps(): Record<'uFloorLight' | 'uFloorWay' | 'uFloorStill', { value: Texture | null }> {
    return {
      uFloorLight: { value: this.moving.textures[0] ?? null },
      uFloorWay: { value: this.moving.textures[1] ?? null },
      uFloorStill: { value: this.still.texture },
    }
  }

  /** Draws the moonlight and the stains of a new room. */
  settle(gl: WebGLRenderer): void {
    this.draw(gl, this.still, this.stillPass)
  }

  /** Draws the light of the lamps and candles, for each frame. */
  update(gl: WebGLRenderer): void {
    this.draw(gl, this.moving, this.movingPass)
  }

  private draw(gl: WebGLRenderer, to: WebGLRenderTarget, pass: Mesh): void {
    const before = gl.getRenderTarget()
    const shadows = gl.shadowMap.autoUpdate
    gl.shadowMap.autoUpdate = false
    gl.setRenderTarget(to)
    gl.render(pass, this.camera)
    gl.setRenderTarget(before)
    gl.shadowMap.autoUpdate = shadows
  }

  dispose(): void {
    this.moving.dispose()
    this.still.dispose()
    this.page.dispose()
    for (const m of [this.movingPass, this.stillPass]) {
      ;(m.material as ShaderMaterial).dispose()
    }
  }
}

function target(width: number, height: number, count: number): WebGLRenderTarget {
  return new WebGLRenderTarget(width, height, {
    count,
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  })
}
