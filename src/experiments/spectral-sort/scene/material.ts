import {
  Color,
  type CubeTexture,
  CustomBlending,
  type DataArrayTexture,
  DoubleSide,
  MeshDepthMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcColorFactor,
  RGBADepthPacking,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import { FloorLight } from './floorlight.ts'
import { LAMP_COUNT } from './lamps.ts'
import {
  CANDLES,
  CARPET,
  CONTACT_FRAGMENT,
  CONTACT_VERTEX,
  FINISH,
  FINISH_PARS,
  FIRE_FRAGMENT,
  FIRE_VERTEX,
  FLOORLIGHT,
  GLINT_FRAGMENT,
  GLINT_VERTEX,
  GLOWS,
  MOONS,
  NIGHT,
  PLACED,
  ROOMLIGHT,
  SHAFT_FRAGMENT,
  SHAFT_VERTEX,
  SURFACE,
  WALLS,
} from './shaders.ts'

/** Values that all models share. */
interface SharedUniforms {
  readonly uTime: { value: number }
  readonly uYaw: { value: number }
  readonly uDanger: { value: number }
  readonly uPlain: { value: number }
  /** From 0 to 1: the flames of the room go out, one after the other. */
  readonly uGloom: { value: number }
  readonly uRunner: { value: Color }
  readonly uTrim: { value: Color }
  readonly uWall: { value: Color }
  readonly uSurfaces: { value: DataArrayTexture }
}

/** The lamps, fires and windows of a room. The models and the floor read them. */
export interface LightUniforms {
  readonly uGlowAt: { value: Vector4[] }
  readonly uGlowColor: { value: Vector3[] }
  readonly uGlows: { value: number }
  readonly uMoonAt: { value: Vector4[] }
  readonly uMoonColor: { value: Vector3 }
  readonly uMoons: { value: number }
  /** How well the floor mirrors a flame. */
  readonly uPolish: { value: number }
  readonly uStained: { value: number }
  /** The middle of the one window that shows the moon. */
  readonly uSky: { value: Texture | null }
  readonly uSkyTurn: { value: Vector2 }
  readonly uSkyMoon: { value: Vector2 }
  readonly uLampAt: { value: Vector4[] }
  readonly uLampColor: { value: Vector3[] }
  readonly uRoom: { value: CubeTexture | null }
  readonly uScreen: { value: Vector2 }
}

export interface SpectralMaterials {
  readonly surface: MeshStandardMaterial
  readonly depth: MeshDepthMaterial
  readonly fire: ShaderMaterial
  readonly glint: ShaderMaterial
  readonly contact: ShaderMaterial
  readonly shaft: ShaderMaterial
  readonly floorLight: FloorLight
  readonly uniforms: SharedUniforms
  readonly lights: LightUniforms
}

/** `right` and `up` are the directions of the screen in the room. */
export function makeMaterials(
  surfaces: DataArrayTexture,
  right: Vector3,
  up: Vector3,
): SpectralMaterials {
  const uniforms: SharedUniforms = {
    uTime: { value: 0 },
    uYaw: { value: 0 },
    uDanger: { value: 0 },
    uPlain: { value: 0 },
    uGloom: { value: 0 },
    uRunner: { value: new Color() },
    uTrim: { value: new Color() },
    uWall: { value: new Color() },
    uSurfaces: { value: surfaces },
  }
  const lights: LightUniforms = {
    uGlowAt: { value: Array.from({ length: GLOWS }, () => new Vector4()) },
    uGlowColor: { value: Array.from({ length: GLOWS }, () => new Vector3()) },
    uGlows: { value: 0 },
    uMoonAt: { value: Array.from({ length: MOONS }, () => new Vector4()) },
    uMoonColor: { value: new Vector3() },
    uMoons: { value: 0 },
    uStained: { value: 0 },
    uSky: { value: null },
    uSkyTurn: { value: new Vector2(0, 1) },
    uSkyMoon: { value: new Vector2() },
    uPolish: { value: 1 },
    uLampAt: { value: Array.from({ length: LAMP_COUNT }, () => new Vector4()) },
    uLampColor: { value: Array.from({ length: LAMP_COUNT }, () => new Vector3()) },
    uRoom: { value: null },
    uScreen: { value: new Vector2() },
  }
  const floorLight = new FloorLight(lights)
  const surface = new MeshStandardMaterial({ roughness: 1, metalness: 0 })
  surface.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, lights, floorLight.maps)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PLACED}\n${ROOMLIGHT}\n${VARYINGS_OUT}`)
      .replace(
        '#include <beginnormal_vertex>',
        'Pose q = placed(); vec3 objectNormal = q.n;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(1.0, 0.0, 0.0);\n#endif',
      )
      .replace('#include <begin_vertex>', `vec3 transformed = q.p;\n${WRITE_VARYINGS}`)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${SURFACE}\n${CARPET}\n${WALLS}\n${ROOMLIGHT}\n${NIGHT}\n${CANDLES}\n${FLOORLIGHT}\n${FINISH_PARS}`,
      )
      .replace('#include <map_fragment>', 'readSurface(); diffuseColor.rgb = sBase;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sMetal;')
      .replace(
        '#include <normal_fragment_maps>',
        'normal = normalize((viewMatrix * vec4(bumped(), 0.0)).xyz);',
      )
      .replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance = ownLight(normal, normalize(vViewPosition));',
      )
      .replace(
        '#include <aomap_fragment>',
        'vec3 wn = inverseTransformDirection(normal, viewMatrix);\nbool low = sCarpet > 0.5 && vPlace.y < 0.3;\nCandles lit;\nif (low) { lit = floorCandles(vPlace, wn); } else { lit = candlesAt(vPlace, wn); }\nshine(lit, wn, normalize(cameraPosition - vPlace), diffuseColor.rgb, roughnessFactor, metalnessFactor, reflectedLight);\nif (!low) { reflectedLight.directDiffuse += diffuseColor.rgb * (vRoom.w > 0.5 ? roomLight(vPlace, normalize(vWay)) : vRoom.rgb); }\nreflectedLight.indirectDiffuse *= sAo; reflectedLight.indirectSpecular *= sAo; reflectedLight.directDiffuse *= mix(1.0, sAo, 0.45);',
      )
      .replace('#include <tonemapping_fragment>', FINISH)
  }
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  depth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PLACED}`)
      .replace(
        '#include <begin_vertex>',
        'vec3 transformed = placed().p;\nif (aTint.w > 1.0 && aTint.w < 1.5) { transformed = vec3(0.0, -50.0, 0.0); }',
      )
  }
  const glow = {
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcColorFactor,
  } as const
  const fire = new ShaderMaterial({
    uniforms: { ...uniforms, ...lights, uRight: { value: right }, uUp: { value: up } },
    vertexShader: `${PLACED}\n${FIRE_VERTEX}`,
    fragmentShader: `${FINISH_PARS}\n${FIRE_FRAGMENT}`,
    ...glow,
  })
  const glint = new ShaderMaterial({
    uniforms: fire.uniforms,
    vertexShader: `${PLACED}\n${GLINT_VERTEX}`,
    fragmentShader: `${FINISH_PARS}\n${GLINT_FRAGMENT}`,
    ...glow,
  })
  const contact = new ShaderMaterial({
    vertexShader: CONTACT_VERTEX,
    fragmentShader: CONTACT_FRAGMENT,
    transparent: true,
    depthWrite: false,
  })
  const shaft = new ShaderMaterial({
    uniforms: { ...uniforms, ...lights },
    vertexShader: SHAFT_VERTEX,
    fragmentShader: `${FINISH_PARS}\n${SHAFT_FRAGMENT}`,
    side: DoubleSide,
    ...glow,
  })
  return { surface, depth, fire, glint, contact, shaft, uniforms, lights, floorLight }
}

const VARYINGS_OUT = /* glsl */ `
varying vec3 vPlace;
varying vec3 vWay;
varying vec4 vPaint;
varying vec4 vTone;
varying vec4 vRoom;
varying float vHigh;
varying vec2 vLight;
varying vec2 vTile;
flat varying vec2 vKind;
`
const WRITE_VARYINGS = /* glsl */ `
vPlace = q.p; vWay = q.n;
vPaint = vec4(aColor.rgb * aColor.rgb, aColor.a);
vTone = aTint; if (aTint.w > 1.5) { vTone = vec4(0.5 + 0.5 * cos(6.2832 * (position.y * 1.15 - uTime * 0.22 + vec3(0.0, 0.33, 0.67))), 1.0); vTone.rgb *= vTone.rgb; } vLight = aExtra.xy;
// The corners of furniture carry the light of the walls. The large flat parts of a wall need it for each pixel.
vRoom = aTint.w < -0.5 ? vec4(0.0, 0.0, 0.0, 1.0) : vec4(aTint.w < 0.5 ? roomLight(vPlace, normalize(vWay)) : vec3(0.0), 0.0);
vTone.w = max(vTone.w, 0.0); vHigh = position.y;
vKind = vec2(aKind.x, aRig.x);
vTile = aKind.x > 5.5 && aKind.x < 6.5 ? vec2(q.p.x + q.p.y * 0.6, q.p.z + q.p.y * 0.3) * 1.5 : uv * 16.0;
`
