import { Html } from '@react-three/drei'
import { memo, useEffect, useMemo } from 'react'
import { type CanvasTexture, DoubleSide, type Mesh } from 'three'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import {
  MAX_BEAMS,
  MAX_PARTICLES,
  MAX_POOLS,
  MAX_PROJECTILES,
  MAX_RINGS,
} from '../simulation/types.ts'
import { getSharedModelAssets } from './assets/index.ts'
import { GhostVisual } from './entities/GhostEntity.tsx'
import { GoldenWispVisual, TowerModel } from './entities/TowerEntity.tsx'
import { initParticleInstancedMesh } from './poolSync.ts'
import type { PoolVisualRefs, SceneInnerProps } from './sceneTypes.ts'
import type { SceneControllerState } from './useSceneControllerLogic.ts'

const slots = (n: number) => Array.from({ length: n }, (_, i) => i)

function FlatPoolMeshes({
  count,
  plane,
  map,
  color,
  opacity,
  target,
}: {
  count: number
  plane: [number, number]
  map: CanvasTexture
  color: string
  opacity: number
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
      />
    </mesh>
  ))
}

const PoolVisuals = memo(function PoolVisualsImpl({ refs }: { refs: PoolVisualRefs }) {
  const { impactBurstTex, acidPoolTex } = useMemo(() => getSharedModelAssets(), [])
  useEffect(() => initParticleInstancedMesh(refs.particleMeshRef.current), [refs.particleMeshRef])
  const setRef =
    <T,>(arr: { current: (T | null)[] }, i: number) =>
    (el: T | null) => {
      arr.current[i] = el
    }
  return (
    <group>
      {slots(MAX_PROJECTILES).map((i) => (
        <group key={i} ref={setRef(refs.projGroupRefs, i)} visible={false}>
          <mesh scale={[0.55, 1.35, 0.55]} raycast={() => null}>
            <octahedronGeometry args={[0.85, 0]} />
            <meshBasicMaterial ref={setRef(refs.projCoreMatRefs, i)} color="#fef9c3" />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.72, 0.16, 6, 12]} />
            <meshBasicMaterial
              ref={setRef(refs.projShellMatRefs, i)}
              color="#fb923c"
              transparent
              opacity={0.82}
            />
          </mesh>
          <mesh position={[0, -1.5, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
            <coneGeometry args={[0.48, 2.5, 6]} />
            <meshBasicMaterial
              ref={setRef(refs.projTailMatRefs, i)}
              color="#fb923c"
              transparent
              opacity={0.55}
            />
          </mesh>
        </group>
      ))}
      <FlatPoolMeshes
        count={MAX_POOLS}
        plane={[1, 1]}
        map={acidPoolTex}
        color="#34d399"
        opacity={0.82}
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
        <mesh key={i} ref={setRef(refs.beamMeshRefs, i)} visible={false}>
          <cylinderGeometry args={[0.08, 0.08, 1, 6]} />
          <meshBasicMaterial color="#c084fc" transparent opacity={0.9} />
        </mesh>
      ))}
      <FlatPoolMeshes
        count={MAX_RINGS}
        plane={[2.1, 2.1]}
        map={impactBurstTex}
        color="#fde047"
        opacity={0.9}
        target={refs.ringMeshRefs}
      />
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
        ? comboCallouts.map((c) => (
            <Html
              key={c.id}
              position={[c.x, c.y, c.z]}
              center
              zIndexRange={[10, 0]}
              style={{ pointerEvents: 'none' }}
            >
              <div
                className="px-2.5 py-0.5 rounded-[6px] font-bold text-[11px] tracking-[0.06em] uppercase whitespace-nowrap border-2"
                style={{
                  fontFamily: "'Cinzel', Georgia, serif",
                  backgroundImage:
                    'linear-gradient(180deg, rgba(28, 21, 35, 0.97) 0%, rgba(13, 9, 18, 0.98) 100%)',
                  borderColor: c.color,
                  color: c.color,
                  boxShadow: `0 6px 16px rgba(0,0,0,0.82), 0 0 12px ${c.color}44`,
                  textShadow: '0 2px 4px rgba(0,0,0,0.95)',
                }}
              >
                {c.text}
              </div>
            </Html>
          ))
        : null}
    </group>
  )
}
