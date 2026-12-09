import { useFrame } from '@react-three/fiber'
import { memo, type RefObject, useEffect, useMemo, useRef } from 'react'
import { DoubleSide, type Group, type Mesh } from 'three'
import type { TowerBranch, TowerType } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { type TowerAnimRefs, type TowerAnimState, TowerFoundationRings } from './TowerBases.tsx'
import { FireTowerBody } from './TowerFireIce.tsx'
import { IceTowerBody } from './TowerIce.tsx'
import { AlchTowerBody, SniperTowerBody } from './TowerSniperAlch.tsx'
import { SunTowerBody } from './TowerSun.tsx'
import { ZapTowerBody } from './TowerZapSun.tsx'

function updateTowerPopAndRecoil(
  rootScaleRef: RefObject<Group | null>,
  popAnimRef: RefObject<number>,
  animRefs: TowerAnimRefs,
  params: { delta: number; aimYaw: number; recoil: number },
): void {
  const { delta, aimYaw, recoil } = params
  if (popAnimRef.current < 1) {
    popAnimRef.current = Math.min(1, popAnimRef.current + delta * 4.2)
    const p = popAnimRef.current
    const overshoot = p < 1 ? 1 + Math.sin(p * Math.PI) * 0.2 - (1 - p) ** 2 * 0.62 : 1
    if (rootScaleRef.current) {
      rootScaleRef.current.scale.setScalar(Math.max(0.25, overshoot))
    }
  } else if (rootScaleRef.current && rootScaleRef.current.scale.x !== 1) {
    rootScaleRef.current.scale.setScalar(1)
  }

  if (animRefs.turretRef.current) {
    animRefs.turretRef.current.rotation.y = aimYaw
  }
  if (animRefs.recoilBarrelRef.current) {
    animRefs.recoilBarrelRef.current.position.z = -recoil * 0.28
  }
  if (animRefs.muzzleFlashRef.current) {
    if (recoil > 0.55) {
      animRefs.muzzleFlashRef.current.visible = true
      animRefs.muzzleFlashRef.current.scale.setScalar(0.6 + (recoil - 0.55) * 2.2)
    } else {
      animRefs.muzzleFlashRef.current.visible = false
    }
  }
}

function updateTowerSpinAndClock(
  animRefs: TowerAnimRefs,
  runeBaseRef: RefObject<Mesh | null>,
  sunAuraMeshRef: RefObject<Mesh | null>,
  params: { t: number; level: number; recoil: number; speedK: number },
): void {
  const { t, level, recoil, speedK } = params
  if (animRefs.spinARef.current) {
    animRefs.spinARef.current.rotation.z = t * (2.6 + recoil * 4.5) * speedK
  }
  if (animRefs.spinBRef.current) {
    animRefs.spinBRef.current.rotation.y = t * (1.8 + level * 0.25) * speedK
  }
  if (animRefs.swingBellRef.current) {
    animRefs.swingBellRef.current.rotation.z = Math.sin(t * 3.4 * speedK) * (0.18 + recoil * 0.44)
  }
  if (animRefs.clockHandsRef.current) {
    for (const faceGrp of animRefs.clockHandsRef.current.children) {
      const hands = faceGrp.children
      if (hands[2]) {
        hands[2].rotation.z = -t * 1.4 * speedK
      }
      if (hands[3]) {
        hands[3].rotation.z = -t * 0.22 * speedK
      }
    }
  }
  if (runeBaseRef.current) {
    runeBaseRef.current.rotation.z = t * (0.28 + level * 0.08) * speedK
  }
  if (sunAuraMeshRef.current) {
    sunAuraMeshRef.current.rotation.z = -t * 0.22
  }
}

/**
 * Studio-Sculpted 3D Tower Models resting strictly at Y = 0!
 * Evolves unmistakably across Levels 1..5 and both Level-3 branches!
 */
function TowerModelImpl({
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
  const lastAnimKeyRef = useRef<string>(`${level}_${branch}`)
  const runeBaseRef = useRef<Mesh>(null)
  const sunAuraMeshRef = useRef<Mesh>(null)

  const turretRef = useRef<Group>(null)
  const recoilBarrelRef = useRef<Group>(null)
  const muzzleFlashRef = useRef<Mesh>(null)
  const spinARef = useRef<Group>(null)
  const spinBRef = useRef<Group>(null)
  const swingBellRef = useRef<Group>(null)
  const clockHandsRef = useRef<Group>(null)

  const animRefs = useMemo<TowerAnimRefs>(
    () => ({
      turretRef,
      recoilBarrelRef,
      muzzleFlashRef,
      spinARef,
      spinBRef,
      swingBellRef,
      clockHandsRef,
    }),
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
    const t = clock.getElapsedTime()
    const speedK = isBoosted ? 2.1 : 1.0
    const anim = animMapRef.current.get(towerId)
    const aimYaw = anim ? anim.aimYaw : 0
    const recoil = anim ? anim.recoil : 0

    updateTowerPopAndRecoil(rootScaleRef, popAnimRef, animRefs, { delta, aimYaw, recoil })
    updateTowerSpinAndClock(animRefs, runeBaseRef, sunAuraMeshRef, { t, level, recoil, speedK })
  })

  return (
    <group ref={rootScaleRef}>
      {type === 'fire' ? <FireTowerBody level={level} branch={branch} animRefs={animRefs} /> : null}
      {type === 'ice' ? <IceTowerBody level={level} branch={branch} animRefs={animRefs} /> : null}
      {type === 'zap' ? <ZapTowerBody level={level} branch={branch} animRefs={animRefs} /> : null}
      {type === 'sun' ? <SunTowerBody level={level} branch={branch} animRefs={animRefs} /> : null}
      {type === 'sniper' ? (
        <SniperTowerBody level={level} branch={branch} animRefs={animRefs} />
      ) : null}
      {type === 'alch' ? <AlchTowerBody level={level} branch={branch} animRefs={animRefs} /> : null}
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
}

export const TowerModel = memo(TowerModelImpl)

/** Live 3D Placement Preview of the actual tower you're about to build! */
function TowerPlacementGhostImpl({ type }: { type: TowerType }) {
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
}

export const TowerPlacementGhost = memo(TowerPlacementGhostImpl)

/** Interactive Bonus Golden Ghost Wisp (Tap for bonus Ghost Coins!). */
export function GoldenWispVisual({ onTap }: { onTap: () => void }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const orbRef = useRef<Group>(null)
  const ringRef = useRef<Mesh>(null)
  const groundRuneRef = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (orbRef.current) {
      orbRef.current.rotation.y = t * 3.2
      orbRef.current.position.y = 1.65 + Math.sin(t * 5.2) * 0.28
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = -t * 3.8
    }
    if (groundRuneRef.current) {
      groundRuneRef.current.rotation.z = t * 2.1
    }
  })

  return (
    <group
      onPointerUp={(e) => {
        if (e.delta > 8) {
          return
        }
        e.stopPropagation()
        onTap()
      }}
    >
      <mesh position={[0, 1.6, 0]} visible={false}>
        <sphereGeometry args={[1.35, 10, 10]} />
        <meshBasicMaterial />
      </mesh>
      <mesh ref={groundRuneRef} position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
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
        <mesh castShadow>
          <octahedronGeometry args={[0.52, 0]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#f59e0b"
            emissiveIntensity={2.6}
            metalness={0.4}
            roughness={0.2}
          />
        </mesh>
        <mesh ref={ringRef} rotation={[Math.PI / 2.6, 0, 0]}>
          <torusGeometry args={[0.82, 0.075, 8, 20]} />
          <meshStandardMaterial color="#fde047" emissive="#fbbf24" emissiveIntensity={2.2} />
        </mesh>
      </group>
    </group>
  )
}
