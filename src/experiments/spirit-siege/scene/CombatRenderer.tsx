import { Html } from '@react-three/drei'
import type { RefObject } from 'react'
import type { Group } from 'three'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { SimulationState } from '../simulation/types.ts'
import type {
  ComboCallout,
  GamePhase,
  GhostInstance,
  GhostMetaItem,
  PlacedTower,
} from '../types.ts'
import { GhostVisual } from './entities/GhostEntity.tsx'
import type { TowerAnimState } from './entities/TowerBases.tsx'
import { GoldenWispVisual, TowerModel } from './entities/TowerEntity.tsx'
import { PoolVisuals } from './PoolVisuals.tsx'
import type { PoolVisualRefs } from './sceneTypes.ts'

interface CombatRendererProps {
  gameStatus: GamePhase
  isPaused: boolean
  towers: PlacedTower[]
  selectedTowerId: string | null
  boostActiveVisual: boolean
  activePowerMode: 'none' | 'shock_bell'
  goldenWispVisible: boolean
  ghostMetaList: GhostMetaItem[]
  comboCallouts: ComboCallout[]
  simRef: RefObject<SimulationState>
  poolRefs: PoolVisualRefs
  ghostGroupRefs: RefObject<Map<number, Group>>
  towerAnimMapRef: RefObject<Map<string, TowerAnimState>>
  dragMovedRef: RefObject<boolean>
  onSelectTower: (towerId: string) => void
  onCastShockBellAt: (x: number, z: number) => void
  onCatchGoldenWisp: () => void
}

export function CombatRenderer({
  gameStatus,
  isPaused,
  towers,
  selectedTowerId,
  boostActiveVisual,
  activePowerMode,
  goldenWispVisible,
  ghostMetaList,
  comboCallouts,
  simRef,
  poolRefs,
  ghostGroupRefs,
  towerAnimMapRef,
  dragMovedRef,
  onSelectTower,
  onCastShockBellAt,
  onCatchGoldenWisp,
}: CombatRendererProps) {
  const ghostsById = new Map<number, GhostInstance>()
  for (const g of simRef.current.ghosts) {
    ghostsById.set(g.id, g)
  }

  return (
    <group>
      {/* Placed 3D Towers */}
      {towers.map((tower) => (
        <group
          key={tower.id}
          position={tower.position}
          onPointerUp={(e) => {
            if (e.delta > 8 || dragMovedRef.current) {
              return
            }
            e.stopPropagation()
            if (activePowerMode === 'shock_bell') {
              onCastShockBellAt(tower.position[0], tower.position[2])
              return
            }
            onSelectTower(tower.id)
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
            animMapRef={towerAnimMapRef}
          />
        </group>
      ))}

      {/* Interactive Golden Bonus Ghost Wisp */}
      {goldenWispVisible ? (
        <group
          ref={poolRefs.goldenWispGroupRef}
          position={[simRef.current.goldenWisp.x, 0, simRef.current.goldenWisp.z]}
        >
          <GoldenWispVisual onTap={onCatchGoldenWisp} />
        </group>
      ) : null}

      {/* Wandering Ghosts */}
      {ghostMetaList.map((gm) => {
        const gData = ghostsById.get(gm.id)
        return (
          <group
            key={gm.id}
            position={gData ? [gData.x, gData.y, gData.z] : [0, -20, 0]}
            ref={(el) => {
              if (el) {
                ghostGroupRefs.current.set(gm.id, el)
              } else {
                ghostGroupRefs.current.delete(gm.id)
              }
            }}
            onPointerUp={(e) => {
              if (e.delta <= 8 && activePowerMode === 'shock_bell' && gData) {
                e.stopPropagation()
                onCastShockBellAt(gData.x, gData.z)
              }
            }}
          >
            <GhostVisual
              ghostId={gm.id}
              type={gm.type}
              isChilled={gm.isChilled}
              isFrozen={gm.isFrozen}
              isBurning={gm.isBurning}
              isAcid={gm.isAcid}
              isWeak={gm.isWeak}
              isHidden={gm.isHidden}
              isArmored={gm.isArmored}
              isHitFlash={gm.isHitFlash}
              hpRatio={gm.hpBucket / 10}
            />
          </group>
        )
      })}

      <PoolVisuals refs={poolRefs} />

      {/* World-space Carved Game Combat Stamp Popups */}
      {gameStatus === 'PLAYING' && !isPaused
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
