import { Html } from '@react-three/drei'
import { memo, useEffect, useMemo } from 'react'
import { AdditiveBlending, type CanvasTexture, DoubleSide, type Mesh, Vector2 } from 'three'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import {
  MAX_BEAMS,
  MAX_PARTICLES,
  MAX_POOLS,
  MAX_PROJECTILES,
  MAX_RINGS,
  MAX_SOULS,
} from '../simulation/types.ts'
import type { CalloutKind } from '../types.ts'
import { getSharedModelAssets } from './assets/index.ts'
import { GhostVisual } from './entities/GhostEntity.tsx'
import { GoldenWispVisual, TowerModel } from './entities/TowerEntity.tsx'
import { initParticleInstancedMesh } from './poolSync.ts'
import type {
  BeamVisualSlot,
  PoolVisualRefs,
  ProjectileVisualSlot,
  SceneInnerProps,
} from './sceneTypes.ts'
import type { SceneControllerState } from './useSceneControllerLogic.ts'

/** A sheet-ghost outline, from the hem to the crown (radius, height). */
const SOUL_PROFILE = [
  [0.0, 0],
  [0.06, 0.18],
  [0.16, 0.5],
  [0.28, 0.86],
  [0.37, 1.16],
  [0.36, 1.38],
  [0.24, 1.55],
  [0.0, 1.62],
].map(([r, h]) => new Vector2(r, h))

const CALLOUT_SVG: Record<CalloutKind, string> = {
  armor:
    'M6 1.5L10.5 3.2V6C10.5 8.6 8.5 10.4 6 11.2C3.5 10.4 1.5 8.6 1.5 6V3.2L6 1.5ZM6 2.8L5 5.6L7.2 6.8L5.4 9.8',
  shock: 'M6.8 1L2.6 6.6H5.8L4.8 11L9.6 5.2H6.4L6.8 1Z',
  ice: 'M6 1V11M1.8 3.5L10.2 8.5M10.2 3.5L1.8 8.5',
  immune_fire: 'M6 1.6C7.8 3.6 9 5.2 9 7A3 3 0 0 1 3 7C3 5.7 3.8 4.6 4.7 3.8M2 10L10 2',
  immune_ice: 'M6 1.5V10.5M2.2 3.8L9.8 8.2M2 10L10 2',
  immune_iron: 'M3 2.5H9V6.5C9 8.5 7.5 10 6 10.5C4.5 10 3 8.5 3 6.5V2.5ZM2 10L10 2',
  reveal:
    'M1.2 6C2.6 3.5 4.3 2.5 6 2.5C7.7 2.5 9.4 3.5 10.8 6C9.4 8.5 7.7 9.5 6 9.5C4.3 9.5 2.6 8.5 1.2 6Z',
  shatter:
    'M6 1.2L7.4 4.2L10.6 3.2L8.4 6L10.6 8.8L7.4 7.8L6 10.8L4.6 7.8L1.4 8.8L3.6 6L1.4 3.2L4.6 4.2Z',
  coins: 'M6 1.8A4.2 4.2 0 1 1 5.99 1.8ZM6 4V8',
  gems: 'M6 1.5L10.2 4.8L8.6 10.5H3.4L1.8 4.8Z',
  boss: 'M2 9.2L2.8 3.8L5 6.2L6 2.8L7 6.2L9.2 3.8L10 9.2H2Z',
  wisp: 'M6 1.2L7.2 4.8L10.8 6L7.2 7.2L6 10.8L4.8 7.2L1.2 6L4.8 4.8Z',
  power: 'M6 2C4.2 2 3.2 3.5 3.2 5.4V7.8L2 9H10L8.8 7.8V5.4C8.8 3.5 7.8 2 6 2ZM5 10.2H7',
}

function CalloutGlyph({ kind, color }: { kind: CalloutKind; color: string }) {
  const filled = kind === 'shock' || kind === 'gems' || kind === 'boss' || kind === 'wisp'
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0 block">
      <path
        d={CALLOUT_SVG[kind]}
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={filled ? 0.9 : 1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {kind === 'reveal' ? <circle cx={6} cy={6} r={1.4} fill={color} /> : null}
    </svg>
  )
}

const slots = (n: number) => Array.from({ length: n }, (_, i) => i)

function FlatPoolMeshes({
  count,
  plane,
  map,
  color,
  opacity,
  additive = false,
  target,
}: {
  count: number
  plane: [number, number]
  map: CanvasTexture
  color: string
  opacity: number
  additive?: boolean
  target: { current: (Mesh | null)[] }
}) {
  return slots(count).map((i) => (
    <mesh
      key={i}
      ref={(el) => {
        target.current[i] = el
      }}
      rotation={[-Math.PI / 2, 0, 0]}
      visible={false}
      raycast={() => null}
    >
      <planeGeometry args={plane} />
      <meshBasicMaterial
        map={map}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        side={DoubleSide}
        {...(additive ? { blending: AdditiveBlending } : {})}
      />
    </mesh>
  ))
}

const makeProjSlot = (): ProjectileVisualSlot => ({
  fireGroup: null,
  sunGroup: null,
  alchGroup: null,
  fireCoreMat: null,
  fireShellMat: null,
  fireTailMat: null,
  sunCoreMat: null,
  sunGlowMat: null,
  alchLiquidMat: null,
  alchGlowMat: null,
})

const makeBeamSlot = (): BeamVisualSlot => ({
  group: null,
  coreMat: null,
  glowMat: null,
})

const setSlotField =
  <S, K extends keyof S>(arr: { current: S[] }, i: number, key: K, mk: () => S) =>
  (el: S[K]) => {
    let slot = arr.current[i]
    if (!slot) {
      slot = mk()
      arr.current[i] = slot
    }
    slot[key] = el
  }

const PoolVisuals = memo(function PoolVisualsImpl({ refs }: { refs: PoolVisualRefs }) {
  const { impactBurstTex, acidPoolTex } = useMemo(() => getSharedModelAssets(), [])
  useEffect(() => initParticleInstancedMesh(refs.particleMeshRef.current), [refs.particleMeshRef])
  const setRef =
    <T,>(arr: { current: (T | null)[] }, i: number) =>
    (el: T | null) => {
      arr.current[i] = el
    }
  const setProj = <K extends keyof ProjectileVisualSlot>(i: number, key: K) =>
    setSlotField(refs.projSlotRefs, i, key, makeProjSlot)
  const setBeam = <K extends keyof BeamVisualSlot>(i: number, key: K) =>
    setSlotField(refs.beamSlotRefs, i, key, makeBeamSlot)

  return (
    <group>
      {slots(MAX_PROJECTILES).map((i) => (
        <group key={i} ref={setRef(refs.projGroupRefs, i)} visible={false}>
          <group ref={setProj(i, 'fireGroup')}>
            <mesh position={[0, 0.25, 0]} scale={[0.48, 1.55, 0.48]} raycast={() => null}>
              <octahedronGeometry args={[0.82, 0]} />
              <meshBasicMaterial ref={setProj(i, 'fireCoreMat')} color="#fef9c3" />
            </mesh>
            <mesh scale={[0.82, 1.25, 0.82]} raycast={() => null}>
              <octahedronGeometry args={[0.92, 0]} />
              <meshBasicMaterial
                ref={setProj(i, 'fireShellMat')}
                color="#fb923c"
                transparent
                opacity={0.62}
                depthWrite={false}
                blending={AdditiveBlending}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <torusGeometry args={[0.78, 0.14, 6, 12]} />
              <meshBasicMaterial color="#fef08a" transparent opacity={0.78} depthWrite={false} />
            </mesh>
            <mesh position={[0, -1.35, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
              <coneGeometry args={[0.56, 2.7, 7]} />
              <meshBasicMaterial
                ref={setProj(i, 'fireTailMat')}
                color="#fb923c"
                transparent
                opacity={0.58}
                depthWrite={false}
                blending={AdditiveBlending}
              />
            </mesh>
            <mesh position={[0, -0.95, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
              <coneGeometry args={[0.28, 1.75, 6]} />
              <meshBasicMaterial
                color="#ffffff"
                transparent
                opacity={0.72}
                depthWrite={false}
                blending={AdditiveBlending}
              />
            </mesh>
          </group>

          <group ref={setProj(i, 'sunGroup')} visible={false}>
            <mesh scale={[0.38, 1.45, 0.38]} raycast={() => null}>
              <octahedronGeometry args={[0.9, 0]} />
              <meshBasicMaterial ref={setProj(i, 'sunCoreMat')} color="#ffffff" />
            </mesh>
            <mesh scale={[0.34, 1.4, 0.34]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
              <octahedronGeometry args={[0.85, 0]} />
              <meshBasicMaterial color="#fef9c3" />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <torusGeometry args={[0.86, 0.15, 6, 14]} />
              <meshBasicMaterial
                ref={setProj(i, 'sunGlowMat')}
                color="#fde047"
                transparent
                opacity={0.75}
                depthWrite={false}
                blending={AdditiveBlending}
              />
            </mesh>
            <mesh position={[0, -1.1, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
              <coneGeometry args={[0.36, 2.2, 6]} />
              <meshBasicMaterial
                color="#fef08a"
                transparent
                opacity={0.52}
                depthWrite={false}
                blending={AdditiveBlending}
              />
            </mesh>
          </group>

          <group ref={setProj(i, 'alchGroup')} visible={false}>
            <mesh raycast={() => null}>
              <sphereGeometry args={[0.76, 10, 8]} />
              <meshBasicMaterial ref={setProj(i, 'alchLiquidMat')} color="#34d399" />
            </mesh>
            <mesh raycast={() => null}>
              <sphereGeometry args={[1.05, 10, 8]} />
              <meshBasicMaterial
                ref={setProj(i, 'alchGlowMat')}
                color="#dcfce7"
                transparent
                opacity={0.36}
                depthWrite={false}
                blending={AdditiveBlending}
              />
            </mesh>
            <mesh position={[0, 0.84, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.26, 0.34, 0.45, 8]} />
              <meshBasicMaterial color="#cbd5e1" />
            </mesh>
            <mesh position={[0, 1.15, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.28, 0.28, 0.22, 8]} />
              <meshBasicMaterial color="#b45309" />
            </mesh>
          </group>
        </group>
      ))}
      <FlatPoolMeshes
        count={MAX_POOLS}
        plane={[1, 1]}
        map={acidPoolTex}
        color="#34d399"
        opacity={0.86}
        target={refs.poolMeshRefs}
      />
      <instancedMesh
        ref={refs.particleMeshRef}
        args={[undefined, undefined, MAX_PARTICLES]}
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
      {slots(MAX_BEAMS).map((i) => (
        <group key={i} ref={setBeam(i, 'group')} visible={false}>
          <mesh raycast={() => null}>
            <cylinderGeometry args={[0.045, 0.045, 1, 6]} />
            <meshBasicMaterial
              ref={setBeam(i, 'coreMat')}
              color="#ffffff"
              transparent
              opacity={0.95}
              depthWrite={false}
            />
          </mesh>
          <mesh raycast={() => null}>
            <cylinderGeometry args={[0.14, 0.14, 1, 8]} />
            <meshBasicMaterial
              ref={setBeam(i, 'glowMat')}
              color="#c084fc"
              transparent
              opacity={0.78}
              depthWrite={false}
              blending={AdditiveBlending}
            />
          </mesh>
        </group>
      ))}
      <FlatPoolMeshes
        count={MAX_RINGS}
        plane={[2.1, 2.1]}
        map={impactBurstTex}
        color="#fde047"
        opacity={0.94}
        additive
        target={refs.ringMeshRefs}
      />
      <instancedMesh
        ref={refs.soulMeshRef}
        args={[undefined, undefined, MAX_SOULS]}
        count={0}
        frustumCulled={false}
        raycast={() => null}
      >
        <latheGeometry args={[SOUL_PROFILE, 14]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          depthWrite={false}
          side={DoubleSide}
          blending={AdditiveBlending}
        />
      </instancedMesh>
    </group>
  )
})

export function CombatRenderer({
  props,
  ctrl,
}: {
  props: SceneInnerProps
  ctrl: SceneControllerState
}) {
  const {
    runtime,
    towers,
    selectedTowerId,
    boostActiveVisual,
    activePowerMode,
    goldenWispVisible,
    ghostMetaList,
    comboCallouts,
  } = ctrl
  const ghostsById = new Map(runtime.simRef.current.ghosts.map((g) => [g.id, g]))

  return (
    <group>
      {towers.map((tower) => (
        <group
          key={tower.id}
          position={tower.position}
          onPointerUp={(e) => {
            if (e.delta > 8 || props.dragMovedRef.current) {
              return
            }
            e.stopPropagation()
            if (activePowerMode === 'shock_bell') {
              ctrl.castShockBellAt(tower.position[0], tower.position[2])
              return
            }
            ctrl.handleSelectTower(tower.id)
            gameAudio.playCrispClick()
            haptics.tap()
          }}
        >
          <TowerModel
            towerId={tower.id}
            type={tower.type}
            level={tower.level}
            branch={tower.branch}
            isSelected={selectedTowerId === tower.id}
            isBoosted={boostActiveVisual}
            animMapRef={runtime.towerAnimMapRef}
          />
        </group>
      ))}

      {goldenWispVisible ? (
        <group
          ref={runtime.poolRefs.goldenWispGroupRef}
          position={[runtime.simRef.current.goldenWisp.x, 0, runtime.simRef.current.goldenWisp.z]}
        >
          <GoldenWispVisual onTap={ctrl.catchGoldenWisp} />
        </group>
      ) : null}

      {ghostMetaList.map((gm) => {
        const gData = ghostsById.get(gm.id)
        return (
          <group
            key={gm.id}
            position={gData ? [gData.x, gData.y, gData.z] : [0, -20, 0]}
            ref={(el) => {
              if (el) {
                runtime.ghostGroupRefs.current.set(gm.id, el)
              } else {
                runtime.ghostGroupRefs.current.delete(gm.id)
              }
            }}
            onPointerUp={(e) => {
              if (e.delta <= 8 && activePowerMode === 'shock_bell' && gData) {
                e.stopPropagation()
                ctrl.castShockBellAt(gData.x, gData.z)
              }
            }}
          >
            <GhostVisual ghostId={gm.id} {...gm} hpRatio={gm.hpBucket / 10} />
          </group>
        )
      })}

      <PoolVisuals refs={runtime.poolRefs} />

      {props.gameState.status === 'PLAYING' && !props.isPaused
        ? comboCallouts.map((c) => {
            const hasText = c.text.length > 0
            return (
              <Html
                key={c.id}
                position={[c.x, c.y, c.z]}
                center
                zIndexRange={[10, 0]}
                style={{ pointerEvents: 'none' }}
              >
                <div
                  className={`ss-callout-rise inline-flex items-center justify-center rounded-full border bg-[#0d0914]/78 whitespace-nowrap font-bold text-[10px] tracking-[0.04em] uppercase leading-none ${hasText ? 'h-[20px] px-1.5 gap-1' : 'w-[20px] h-[20px]'}`}
                  style={{
                    fontFamily: "'Cinzel', Georgia, serif",
                    borderColor: `${c.color}99`,
                    color: c.color,
                    boxShadow: `0 2px 8px rgba(0,0,0,0.65), 0 0 8px ${c.color}33`,
                  }}
                >
                  {c.kind ? <CalloutGlyph kind={c.kind} color={c.color} /> : null}
                  {hasText ? <span>{c.text}</span> : null}
                </div>
              </Html>
            )
          })
        : null}
    </group>
  )
}
