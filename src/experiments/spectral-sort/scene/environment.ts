import {
  BackSide,
  BoxGeometry,
  Color,
  CubeCamera,
  HalfFloatType,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Scene,
  WebGLCubeRenderTarget,
  type WebGLRenderer,
} from 'three'
import type { Room } from '../config/rooms.ts'

const color = (c: readonly number[], k: number) =>
  new Color((c[0] ?? 0) * k, (c[1] ?? 0) * k, (c[2] ?? 0) * k)

/**
 * The room as metal and polish see it: a dark floor, a cool ceiling, a row of warm lamps on the walls and tall windows.
 * Small bright shapes on a dark ground give brass its sharp highlights.
 */
export function makeEnvironment(gl: WebGLRenderer, room: Room): WebGLCubeRenderTarget {
  const scene = new Scene()
  const box = new BoxGeometry(20, 10, 20)
  const side = new MeshBasicMaterial({ color: color(room.sky, 0.7), side: BackSide })
  const top = new MeshBasicMaterial({ color: color(room.sky, 1.1), side: BackSide })
  const bottom = new MeshBasicMaterial({ color: color(room.ground, 1.2), side: BackSide })
  scene.add(new Mesh(box, [side, side, top, bottom, side, side]))
  const plane = new PlaneGeometry(1, 1)
  const warm = new MeshBasicMaterial({ color: color(room.key, 5) })
  const cool = new MeshBasicMaterial({ color: new Color(1.1, 1.9, 3.4) })
  const put = (m: MeshBasicMaterial, x: number, y: number, z: number, w: number, h: number) => {
    const p = new Mesh(plane, m)
    p.position.set(x, y, z)
    p.scale.set(w, h, 1)
    p.lookAt(0, 0, 0)
    scene.add(p)
  }
  for (const s of [-1, 1]) {
    put(warm, s * 5, 1.6, -9.6, 1.2, 1.6)
    put(warm, s * 9.6, 1.8, 3, 1.2, 1.6)
    put(cool, s * 9.6, 2.4, -4, 2.2, 4.6)
    put(warm, s * 3.5, 4.8, 2, 1.8, 1.8)
  }
  put(cool, 0, 2.6, -9.6, 2.6, 4.6)
  put(warm, 0, 4.9, -3, 3, 1.4)
  // Small copies of the picture are the blurred looks for rough materials: one read instead of many.
  const target = new WebGLCubeRenderTarget(128, {
    type: HalfFloatType,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
  })
  new CubeCamera(0.1, 100, target).update(gl, scene)
  box.dispose()
  plane.dispose()
  for (const m of [side, top, bottom, warm, cool]) {
    m.dispose()
  }
  return target
}
