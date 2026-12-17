import type { Position3D, TowerBranch, TowerType } from '../types.ts'

function getFireOffset(level: number, branch: TowerBranch, shotIndex: number): Position3D {
  if (branch === 'coin_flame') {
    return [0, 1.17, 1.03]
  }
  if (level === 1) {
    return [0, 1.13, 0.86]
  }
  const sy = 1.08 + (level - 2) * 0.08
  return [
    shotIndex % 2 === 0 ? -0.2 : 0.2,
    1.06 + 0.58 * sy * Math.sin(0.12),
    0.28 + 0.58 * sy * Math.cos(0.12),
  ]
}

function getLocalMuzzleOffsets(
  type: TowerType,
  level: 1 | 2 | 3 | 4 | 5,
  branch: TowerBranch,
  shotIndex: number,
): Position3D {
  if (type === 'fire') {
    return getFireOffset(level, branch, shotIndex)
  }
  if (type === 'ice') {
    return branch === 'weak_ice' ? [0, 1.88, 1.06] : [0, level >= 2 ? 1.94 : 0.72, 0.52]
  }
  if (type === 'zap') {
    return branch === 'boss_beam'
      ? [0, 1.52, 1.45 + (level - 3) * 0.18]
      : [0, level <= 2 ? 2.53 : 3.33 + (level - 3) * 0.3, 0]
  }
  if (type === 'sun') {
    return [0, 1.36, 0.78]
  }
  if (type === 'sniper') {
    const rapid = branch === 'rapid_shot'
    const len = rapid ? 1.15 + (level - 3) * 0.16 : 1.45 + (level - 1) * 0.14
    return [0, rapid ? 2.34 : 2.36, (rapid ? 0.88 : 0.96) + len * 0.5]
  }
  const [cScale, scaleY] = [1.18 + (level - 1) * 0.06, 0.78 + (level - 1) * 0.06]
  return [
    0,
    0.46 + 0.78 * cScale + 0.58 * scaleY * Math.sin(0.42),
    0.36 + 0.58 * scaleY * Math.cos(0.42),
  ]
}

/** Computes the world-space muzzle position of a placed tower for firing & VFX. */
export function getTowerMuzzleWorldPos(p: {
  readonly towerPos: Position3D
  readonly type: TowerType
  readonly level: 1 | 2 | 3 | 4 | 5
  readonly branch: TowerBranch
  readonly aimYaw: number
  readonly shotIndex?: number
}): [number, number, number] {
  const [sinY, cosY] = [Math.sin(p.aimYaw), Math.cos(p.aimYaw)]
  const [r, u, f] = getLocalMuzzleOffsets(p.type, p.level, p.branch, p.shotIndex ?? 0)
  return [
    p.towerPos[0] + sinY * f + cosY * r,
    p.towerPos[1] + u,
    p.towerPos[2] + cosY * f - sinY * r,
  ]
}
