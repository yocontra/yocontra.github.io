import { useFrame } from '@react-three/fiber'
import { createRef, memo, type RefObject, useEffect, useMemo, useRef } from 'react'
import { DoubleSide, type Group, type Mesh, type Object3D } from 'three'
import type { TowerBranch, TowerType } from '../../types.ts'
import { GlbModel } from '../assets/glbModels.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import { type TowerAnimRefs, type TowerAnimState, TowerFoundationRings } from './TowerBases.tsx'

const BRANCH_STEM: Record<TowerBranch, string> = {
  none: '',
  big_flame: 'big',
  coin_flame: 'coin',
  deep_freeze: 'freeze',
  weak_ice: 'weak',
  multi_zap: 'chain',
  boss_beam: 'boss',
  mega_blast: 'mega',
  team_light: 'team',
  rapid_shot: 'rapid',
  heavy_cripple: 'pierce',
  acid_melt: 'acid',
  war_brew: 'brew',
}

function towerVariant(level: number, branch: TowerBranch): string {
  if (level <= 2 || branch === 'none') {
    return String(level)
  }
  const short = BRANCH_STEM[branch]
  return short ? `${short}-${level}` : String(level)
}

const ANIM_KEYS =
  'turretRef recoilBarrelRef muzzleFlashRef spinARef spinBRef swingBellRef clockHandsRef'.split(' ')
const setRot = (r: RefObject<Object3D | null>, axis: 'x' | 'y' | 'z', v: number) => {
  if (r.current) {
    r.current.rotation[axis] = v
  }
}

function updateTowerAnim(
  refs: {
    root: RefObject<Group | null>
    pop: RefObject<number>
    anim: TowerAnimRefs
    rune: RefObject<Mesh | null>
    aura: RefObject<Mesh | null>
  },
  p: { delta: number; t: number; level: number; aimYaw: number; recoil: number; speedK: number },
): void {
  const { root, pop, anim, rune, aura } = refs
  if (pop.current < 1) {
    pop.current = Math.min(1, pop.current + p.delta * 4.2)
    const ov =
      pop.current < 1
        ? 1 + Math.sin(pop.current * Math.PI) * 0.2 - (1 - pop.current) ** 2 * 0.62
        : 1
    root.current?.scale.setScalar(Math.max(0.25, ov))
  } else if (root.current && root.current.scale.x !== 1) {
    root.current.scale.setScalar(1)
  }
  setRot(anim.turretRef, 'y', p.aimYaw)
  if (anim.recoilBarrelRef.current) {
    anim.recoilBarrelRef.current.position.z = -p.recoil * 0.28
  }
  if (anim.muzzleFlashRef.current) {
    anim.muzzleFlashRef.current.visible = p.recoil > 0.55
    if (p.recoil > 0.55) {
      anim.muzzleFlashRef.current.scale.setScalar(0.6 + (p.recoil - 0.55) * 2.2)
    }
  }
  setRot(anim.spinARef, 'z', p.t * (2.6 + p.recoil * 4.5) * p.speedK)
  setRot(anim.spinBRef, 'y', p.t * (1.8 + p.level * 0.25) * p.speedK)
  setRot(anim.swingBellRef, 'z', Math.sin(p.t * 3.4 * p.speedK) * (0.18 + p.recoil * 0.44))
  setRot(rune, 'z', p.t * (0.28 + p.level * 0.08) * p.speedK)
  setRot(aura, 'z', -p.t * 0.22)
}

function TowerTopRig({
  type,
  level,
  branch,
  topStem,
  animRefs,
}: {
  type: TowerType
  level: 1 | 2 | 3 | 4 | 5
  branch: TowerBranch
  topStem: string
  animRefs: TowerAnimRefs
}) {
  if (type === 'ice' && branch === 'weak_ice') {
    return (
      <group ref={animRefs.spinARef} position={[0, 1.88, 0.98]}>
        <GlbModel stem={topStem} castShadow receiveShadow disableRaycast />
      </group>
    )
  }
  if (type === 'ice' && branch !== 'weak_ice') {
    const bellMountY = level >= 2 ? 2.58 : 1.36
    return (
      <group ref={animRefs.swingBellRef} position={[0, bellMountY, 0]}>
        <GlbModel stem={topStem} castShadow receiveShadow disableRaycast />
      </group>
    )
  }
  return (
    <group ref={animRefs.turretRef}>
      <group ref={animRefs.recoilBarrelRef}>
        <GlbModel stem={topStem} castShadow receiveShadow disableRaycast />
        {type === 'sniper' && branch === 'rapid_shot' ? (
          <group ref={animRefs.spinARef} position={[0, 2.34, 0.88]}>
            <GlbModel stem="tower-spin-sniper-gatling" castShadow receiveShadow disableRaycast />
          </group>
        ) : null}
        {type === 'fire' && branch === 'coin_flame' && level === 5 ? (
          <group ref={animRefs.spinBRef} position={[0, 1.81, -0.16]}>
            <GlbModel stem="tower-spin-fire-coin-ring" castShadow={false} disableRaycast />
          </group>
        ) : null}
        <mesh
          ref={animRefs.muzzleFlashRef}
          position={[0, type === 'sniper' ? 2.36 : 1.15, 1.45]}
          visible={false}
        >
          <octahedronGeometry args={[0.38, 0]} />
          <meshBasicMaterial color="#fef08a" transparent opacity={0.92} />
        </mesh>
      </group>
    </group>
  )
}

export const TowerModel = memo(function TowerModelImpl({
  towerId,
  type,
  level,
  branch,
  isSelected,
  isBoosted,
  animMapRef,
}: {
  towerId: string
  type: TowerType
  level: 1 | 2 | 3 | 4 | 5
  branch: TowerBranch
  isSelected: boolean
  isBoosted: boolean
  animMapRef: RefObject<Map<string, TowerAnimState>>
}) {
  const rootScaleRef = useRef<Group>(null)
  const popAnimRef = useRef(0)
  const lastAnimKeyRef = useRef(`${level}_${branch}`)
  const runeBaseRef = useRef<Mesh>(null)
  const sunAuraMeshRef = useRef<Mesh>(null)
  const animRefs = useMemo(
    () => Object.fromEntries(ANIM_KEYS.map((k) => [k, createRef()])) as unknown as TowerAnimRefs,
    [],
  )

  useEffect(() => {
    const nextKey = `${level}_${branch}`
    if (nextKey !== lastAnimKeyRef.current) {
      lastAnimKeyRef.current = nextKey
      popAnimRef.current = 0
    }
  }, [level, branch])

  useFrame(({ clock }, delta) => {
    const anim = animMapRef.current.get(towerId)
    updateTowerAnim(
      {
        root: rootScaleRef,
        pop: popAnimRef,
        anim: animRefs,
        rune: runeBaseRef,
        aura: sunAuraMeshRef,
      },
      {
        delta,
        t: clock.getElapsedTime(),
        level,
        aimYaw: anim?.aimYaw ?? 0,
        recoil: anim?.recoil ?? 0,
        speedK: isBoosted ? 2.1 : 1.0,
      },
    )
  })

  const vKey = towerVariant(level, branch)
  const baseStem = `tower-${type}-base-${vKey}`
  const topStem = `tower-${type}-top-${vKey}`

  return (
    <group ref={rootScaleRef}>
      <GlbModel stem={baseStem} castShadow receiveShadow disableRaycast />
      <TowerTopRig
        type={type}
        level={level}
        branch={branch}
        topStem={topStem}
        animRefs={animRefs}
      />
      {type === 'ice' && branch !== 'weak_ice' && level === 5 ? (
        <group ref={animRefs.spinBRef} position={[0, 5.01, 0]}>
          <GlbModel stem="tower-ice-crown-5" castShadow={false} disableRaycast />
        </group>
      ) : null}
      {type === 'zap' && branch !== 'boss_beam' && level >= 2 ? (
        <group ref={animRefs.spinARef} position={[0.66, 0.72, -0.18]} rotation={[0, P.HPI, 0]}>
          <GlbModel stem="tower-spin-zap-flywheel" castShadow={false} disableRaycast />
        </group>
      ) : null}
      {type === 'zap' && branch !== 'boss_beam' && level <= 2 ? (
        <group ref={animRefs.spinBRef} position={[0, 2.53, 0]}>
          <GlbModel stem="tower-spin-zap-ring" castShadow={false} disableRaycast />
        </group>
      ) : null}
      {type === 'zap' && branch === 'boss_beam' && level === 5 ? (
        <group ref={animRefs.spinBRef} position={[0, 1.52, 0.8]}>
          <GlbModel stem="tower-spin-zap-halo" castShadow={false} disableRaycast />
        </group>
      ) : null}
      {type === 'alch' && level >= 3 ? (
        <group ref={animRefs.spinBRef} position={[0, 1.45, 0]}>
          <GlbModel stem="tower-spin-alch-crystals" castShadow={false} disableRaycast />
        </group>
      ) : null}
      <TowerFoundationRings
        towerId={towerId}
        type={type}
        level={level}
        branch={branch}
        isSelected={isSelected}
        isBoosted={isBoosted}
        runeBaseRef={runeBaseRef}
        sunAuraMeshRef={sunAuraMeshRef}
      />
    </group>
  )
})

export const TowerPlacementGhost = memo(function TowerPlacementGhostImpl({
  type,
}: {
  type: TowerType
}) {
  const emptyAnimRef = useRef<Map<string, TowerAnimState>>(new Map())
  return (
    <group scale={0.96} raycast={() => null}>
      <TowerModel
        towerId={`__preview_${type}`}
        type={type}
        level={1}
        branch="none"
        isSelected={false}
        isBoosted={false}
        animMapRef={emptyAnimRef}
      />
    </group>
  )
})

export function GoldenWispVisual({ onTap }: { onTap: () => void }) {
  const assets = getSharedModelAssets()
  const [orbRef, groundRuneRef] = [useRef<Group>(null), useRef<Mesh>(null)]

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (orbRef.current) {
      orbRef.current.rotation.y = t * 3.2
      orbRef.current.position.y = 1.65 + Math.sin(t * 5.2) * 0.28
    }
    setRot(groundRuneRef, 'z', t * 2.1)
  })

  return (
    <group
      onPointerUp={(e) => {
        if (e.delta <= 8) {
          e.stopPropagation()
          onTap()
        }
      }}
    >
      <mesh position={[0, 1.6, 0]} visible={false}>
        <sphereGeometry args={[1.35, 10, 10]} />
        <meshBasicMaterial />
      </mesh>
      <mesh ref={groundRuneRef} position={[0, 0.1, 0]} rotation={[-P.HPI, 0, 0]}>
        <planeGeometry args={[2.1, 2.1]} />
        <meshBasicMaterial
          map={assets.sunRuneTex}
          color="#fef08a"
          transparent
          opacity={0.9}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
      <group ref={orbRef} position={[0, 1.65, 0]}>
        <GlbModel stem="golden-wisp" castShadow={false} receiveShadow={false} disableRaycast />
      </group>
    </group>
  )
}
