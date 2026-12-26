import {
  Color,
  type DataArrayTexture,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBADepthPacking,
  Vector3,
  Vector4,
} from 'three'
import { CARPET, GLOWS, MOONS, NIGHT, PLACED, ROOMLIGHT, SURFACE, WALLS } from './shaders.ts'

/** Values that all models share. */
export interface SharedUniforms {
  readonly uTime: { value: number }
  readonly uYaw: { value: number }
  readonly uDanger: { value: number }
  readonly uRunner: { value: Color }
  readonly uTrim: { value: Color }
  readonly uTunnel: { value: Color }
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
  readonly uStained: { value: number }
}

export interface SpectralMaterials {
  readonly surface: MeshStandardMaterial
  readonly depth: MeshDepthMaterial
  readonly uniforms: SharedUniforms
  readonly lights: LightUniforms
}

export function makeMaterials(surfaces: DataArrayTexture): SpectralMaterials {
  const uniforms: SharedUniforms = {
    uTime: { value: 0 },
    uYaw: { value: 0 },
    uDanger: { value: 0 },
    uRunner: { value: new Color() },
    uTrim: { value: new Color() },
    uTunnel: { value: new Color() },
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
  }
  const surface = new MeshStandardMaterial({ roughness: 1, metalness: 0 })
  surface.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, lights)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PLACED}\n${VARYINGS_OUT}`)
      .replace(
        '#include <beginnormal_vertex>',
        'Pose q = placed(); vec3 objectNormal = q.n;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(1.0, 0.0, 0.0);\n#endif',
      )
      .replace('#include <begin_vertex>', `vec3 transformed = q.p;\n${WRITE_VARYINGS}`)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${SURFACE}\n${CARPET}\n${WALLS}\n${ROOMLIGHT}\n${NIGHT}`,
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
        'if (vTone.w < 0.5) { reflectedLight.directDiffuse += diffuseColor.rgb * roomLight(vPlace, normalize(vWay)); }\nreflectedLight.indirectDiffuse *= sAo; reflectedLight.indirectSpecular *= sAo; reflectedLight.directDiffuse *= mix(1.0, sAo, 0.45);',
      )
  }
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  depth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PLACED}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = placed().p;')
  }
  return { surface, depth, uniforms, lights }
}

const VARYINGS_OUT = /* glsl */ `
varying vec3 vPlace;
varying vec3 vWay;
varying vec4 vPaint;
varying vec4 vTone;
varying float vFire;
varying vec2 vLight;
varying vec2 vTile;
flat varying vec2 vKind;
`
const WRITE_VARYINGS = /* glsl */ `
vPlace = q.p; vWay = q.n;
vPaint = vec4(aColor.rgb * aColor.rgb, aColor.a);
vFire = aKind.x > 2.5 && aKind.x < 3.5 ? aRig.z / 255.0 : 0.0; vTone = aTint; vLight = aExtra.xy;
vKind = vec2(aKind.x, aRig.x);
vTile = aKind.x > 4.5 && aKind.x < 6.5 ? vec2(q.p.x + q.p.y * 0.6, q.p.z + q.p.y * 0.3) * 1.5 : uv * 16.0;
`
