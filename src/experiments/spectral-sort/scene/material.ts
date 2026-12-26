import {
  Color,
  type DataArrayTexture,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBADepthPacking,
  Vector3,
} from 'three'
import { CARPET, PLACED, SURFACE } from './shaders.ts'

/** Values that all models share. */
export interface SharedUniforms {
  readonly uTime: { value: number }
  readonly uYaw: { value: number }
  readonly uDanger: { value: number }
  readonly uRunner: { value: Color }
  readonly uTrim: { value: Color }
  readonly uWall: { value: Color }
  readonly uSurfaces: { value: DataArrayTexture }
  readonly uLantern: { value: Vector3 }
}

export interface SpectralMaterials {
  readonly surface: MeshStandardMaterial
  readonly depth: MeshDepthMaterial
  readonly uniforms: SharedUniforms
}

export function makeMaterials(surfaces: DataArrayTexture): SpectralMaterials {
  const uniforms: SharedUniforms = {
    uTime: { value: 0 },
    uYaw: { value: 0 },
    uDanger: { value: 0 },
    uRunner: { value: new Color() },
    uTrim: { value: new Color() },
    uWall: { value: new Color() },
    uSurfaces: { value: surfaces },
    uLantern: { value: new Vector3() },
  }
  const surface = new MeshStandardMaterial({ roughness: 1, metalness: 0 })
  surface.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PLACED}\n${VARYINGS_OUT}`)
      .replace(
        '#include <beginnormal_vertex>',
        'Pose q = placed(); vec3 objectNormal = q.n;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(1.0, 0.0, 0.0);\n#endif',
      )
      .replace('#include <begin_vertex>', `vec3 transformed = q.p;\n${WRITE_VARYINGS}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SURFACE}\n${CARPET}`)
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
        'reflectedLight.indirectDiffuse *= sAo; reflectedLight.indirectSpecular *= sAo; reflectedLight.directDiffuse *= mix(1.0, sAo, 0.45);',
      )
  }
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  depth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PLACED}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = placed().p;')
  }
  return { surface, depth, uniforms }
}

const VARYINGS_OUT = /* glsl */ `
varying vec3 vPlace;
varying vec3 vWay;
varying vec4 vPaint;
varying vec4 vTone;
varying vec2 vLight;
varying vec2 vTile;
flat varying vec2 vKind;
`
const WRITE_VARYINGS = /* glsl */ `
vPlace = q.p; vWay = q.n;
vPaint = vec4(aColor.rgb * aColor.rgb, aColor.a);
vTone = aTint; vLight = aExtra.xy;
vKind = vec2(aKind.x, aRig.x);
vTile = aKind.x > 4.5 ? vec2(q.p.x + q.p.y * 0.6, q.p.z + q.p.y * 0.3) * 1.5 : uv * 16.0;
`
