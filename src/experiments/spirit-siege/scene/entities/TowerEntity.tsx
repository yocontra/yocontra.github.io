import { useFrame } from '@react-three/fiber'
import {
  type ComponentType,
  createRef,
  memo,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
} from 'react'
import { DoubleSide, type Group, type Mesh, type Object3D } from 'three'
import type { TowerBranch, TowerType } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import {
  type TowerAnimRefs,
  type TowerAnimState,
  type TowerBodyProps,
  TowerFoundationRings,
} from './TowerBases.tsx'
import { FireTowerBody } from './TowerFireIce.tsx'
import { IceTowerBody } from './TowerIce.tsx'
import { AlchTowerBody, SniperTowerBody } from './TowerSniperAlch.tsx'
import { SunTowerBody } from './TowerSun.tsx'
import { ZapTowerBody } from './TowerZapSun.tsx'

const TOWER_BODY_MAP: Record<TowerType, ComponentType<TowerBodyProps>> = {
  fire: FireTowerBody,
  ice: IceTowerBody,
  zap: ZapTowerBody,
  sun: SunTowerBody,
  sniper: SniperTowerBody,
  alch: AlchTowerBody,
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
  for (const fg of anim.clockHandsRef.current?.children ?? []) {
    const h = fg.children
    if (h[2]) {
      h[2].rotation.z = -p.t * 1.4 * p.speedK
    }
    if (h[3]) {
      h[3].rotation.z = -p.t * 0.22 * p.speedK
    }
  }
  setRot(rune, 'z', p.t * (0.28 + p.level * 0.08) * p.speedK)
  setRot(aura, 'z', -p.t * 0.22)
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

  const BodyComp = TOWER_BODY_MAP[type]
  return (
    <group ref={rootScaleRef}>
      <BodyComp level={level} branch={branch} animRefs={animRefs} />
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
  const [orbRef, ringRef, groundRuneRef] = [
    useRef<Group>(null),
    useRef<Mesh>(null),
    useRef<Mesh>(null),
  ]

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (orbRef.current) {
      orbRef.current.rotation.y = t * 3.2
      orbRef.current.position.y = 1.65 + Math.sin(t * 5.2) * 0.28
    }
    setRot(ringRef, 'z', -t * 3.8)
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
        {P.x`o 0.52,0 | - | #fef08a,e=#f59e0b,ei=2.6,m=.4,r=.2`}
        <mesh ref={ringRef} rotation={[Math.PI / 2.6, 0, 0]}>
          <torusGeometry args={[0.82, 0.075, 8, 20]} />
          <meshStandardMaterial color="#fde047" emissive="#fbbf24" emissiveIntensity={2.2} />
        </mesh>
      </group>
    </group>
  )
}
