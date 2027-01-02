/** The root of each garden maple, as in the native game (`lighting/environment.rs`). */
export const CROWNS = [
  { file: 'garden-crown-0.glb', root: [-12.55, -0.4, -3.6] },
  { file: 'garden-crown-1.glb', root: [12.55, -0.4, -3.6] },
  { file: 'garden-crown-2.glb', root: [-12.45, -0.4, 4.9] },
  { file: 'garden-crown-3.glb', root: [12.45, -0.4, 4.9] },
] as const

/**
 * How the night wind turns a maple's crown about its root, in radians. A slow
 * gust bends the tree, and the leaves tremble on top of it.
 */
export function wind(tree: number, t: number): [x: number, y: number, z: number] {
  const phase = tree * 1.7
  const gust = 0.6 + 0.4 * Math.sin(t * 0.23 + phase * 0.5)
  return [
    (Math.sin(t * 0.53 + phase * 1.3) * 0.005 + Math.sin(t * 1.9 + phase * 2.1) * 0.003) * gust,
    Math.sin(t * 1.3 + phase) * 0.007 * gust,
    (Math.sin(t * 0.7 + phase) * 0.006 + Math.sin(t * 2.3 + phase) * 0.004) * gust,
  ]
}
