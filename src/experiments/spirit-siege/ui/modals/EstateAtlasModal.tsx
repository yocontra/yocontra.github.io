import { Play } from 'lucide-react'
import { BIOME_PALETTES, MAP_TIER_ORDER, MAP_TIER_SPECS } from '../../config/biomes.ts'
import { STORY_MAPS } from '../../config/maps.ts'
import { TOTAL_STORY_LEVELS } from '../../config/rules.ts'
import { gameAudio } from '../../platform/audio.ts'
import { haptics } from '../../platform/haptics.ts'
import type { SiegeController } from '../../platform/useSpiritSiegeController.ts'
import type { HouseMapDef, MapTier } from '../../types.ts'
import { GameButton } from '../chrome/GameButton.tsx'
import { ModalShell } from '../chrome/ModalShell.tsx'
import { CloseCrossIcon, InfinityBadgeIcon, MasteryStarIcon } from '../icons/HudActionIcons.tsx'
import { MapPreviewThumb } from '../icons/MapThumb.tsx'

function EstateTierFilters({
  mapFilterTier,
  onFilterChange,
}: {
  mapFilterTier: 'all' | MapTier
  onFilterChange: (tier: 'all' | MapTier) => void
}) {
  const pick = (tier: 'all' | MapTier) => {
    gameAudio.playCrispClick()
    onFilterChange(tier)
  }
  return (
    <div className="shrink-0 flex flex-wrap items-center gap-1.5">
      <GameButton
        ui
        variant={mapFilterTier === 'all' ? 'gold' : 'iron'}
        size="sm"
        rivets={false}
        title={`Show all ${STORY_MAPS.length} estate maps`}
        onClick={() => pick('all')}
      >
        <span>All ({STORY_MAPS.length})</span>
      </GameButton>
      {MAP_TIER_ORDER.map((tierId) => {
        const [tSpec, active] = [MAP_TIER_SPECS[tierId], mapFilterTier === tierId]
        return (
          <GameButton
            ui
            key={tierId}
            variant={active ? 'ironBrass' : 'iron'}
            size="sm"
            title={`Filter estate maps by ${tSpec.label} difficulty`}
            accentBorder={active ? tSpec.color : `${tSpec.color}66`}
            style={
              active
                ? {
                    backgroundImage: 'linear-gradient(180deg, #352942 0%, #1c1426 100%)',
                    color: '#ffffff',
                    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.22), 0 0 12px ${tSpec.color}45`,
                  }
                : { color: '#f3e7ca' }
            }
            onClick={() => pick(tierId)}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: tSpec.color }}
            />
            <span>{tSpec.label}</span>
          </GameButton>
        )
      })}
    </div>
  )
}

function EstateMapCard({
  map,
  stars,
  isSelected,
  onSelect,
}: {
  map: HouseMapDef
  stars: number
  isSelected: boolean
  onSelect: () => void
}) {
  const [tSpec, bSpec] = [MAP_TIER_SPECS[map.tier], BIOME_PALETTES[map.biome]]
  return (
    <button
      type="button"
      title={`Select #${map.level} ${map.name} (${tSpec.label}, ${bSpec.name}) — ${map.tacticalNote}`}
      onClick={() => {
        gameAudio.playCrispClick()
        haptics.tap()
        onSelect()
      }}
      className={`ss-tower-card cursor-pointer h-full text-left rounded-[10px] p-2 border-2 transition-all flex flex-col gap-1.5 ${isSelected ? 'border-[#f0d78c] ring-2 ring-[#d4af37]/50' : 'border-[#c9a24b]/30 hover:border-[#c9a24b]/65'}`}
      style={{
        backgroundImage: isSelected
          ? 'linear-gradient(180deg, #2b2135 0%, #16101d 100%)'
          : 'linear-gradient(180deg, #1d1626 0%, #100c16 100%)',
        boxShadow: isSelected
          ? 'inset 0 1px 0 rgba(245,228,179,0.35), 0 4px 0 #452b07, 0 10px 22px rgba(212,175,55,0.26)'
          : 'inset 0 1px 0 rgba(235,210,143,0.14), 0 3px 0 #07050a, 0 6px 14px rgba(0,0,0,0.55)',
      }}
    >
      <div className="relative w-full">
        <MapPreviewThumb
          map={map}
          className="w-full h-[92px] [@media(max-height:450px)]:h-[72px]"
        />
        <span
          className="ss-disp absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-[5px] text-[9px] md:text-[11px] font-bold uppercase tracking-[0.08em] backdrop-blur-sm border border-[#c9a24b]/35 bg-[#0d0912]/88"
          style={{ color: tSpec.color }}
        >
          {tSpec.label}
        </span>
        <span className="ss-disp absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-[5px] bg-[#0d0912]/88 text-[9px] md:text-[11px] font-bold text-[#c8e0f0] border border-[#c9a24b]/30">
          {map.paths.length} {map.paths.length === 1 ? 'Lane' : 'Lanes'}
        </span>
      </div>
      <div className="flex items-start justify-between gap-1.5 leading-snug">
        <span className="ss-disp font-bold text-xs md:text-sm text-[#fff7e2]">
          #{map.level} {map.name}
        </span>
        <div className="flex items-center gap-0.5 shrink-0 mt-0.5">
          {[1, 2, 3].map((sIdx) => (
            <MasteryStarIcon key={sIdx} filled={sIdx <= stars} size={11} />
          ))}
        </div>
      </div>
      <div className="ss-ui text-[11px] md:text-[13px] font-semibold text-[#d4c4a2]">
        {bSpec.name}
      </div>
      <div className="text-[12px] md:text-[13px] text-[#e8dcc2] leading-snug">
        {map.tacticalNote}
      </div>
    </button>
  )
}

export function EstateAtlasModal({ c }: { c: SiegeController }) {
  const { mapFilterTier, selectedStartLevel, selectedStartMap, filteredGalleryMaps } = c
  const playMap = (endless: boolean) => {
    gameAudio.playConfirmSelect()
    haptics.tap()
    c.startRun(selectedStartLevel, 0, false, endless)
  }
  return (
    <ModalShell
      maxWidthClass="max-w-4xl"
      showDivider={false}
      panelClass="ss-banner-in h-[min(680px,calc(100dvh-24px))] max-h-[calc(100dvh-24px)] overflow-hidden p-3.5 sm:p-5 [@media(max-height:450px)]:p-3 gap-3 items-stretch"
      titleNode={
        <div>
          <h2 className="ss-disp text-xl sm:text-2xl font-black text-[#e8cf8a] tracking-[0.04em]">
            Estate Atlas ({TOTAL_STORY_LEVELS})
          </h2>
          <p className="[@media(max-height:450px)]:hidden text-sm text-[#cbbca0]">
            Every estate has unique terrain, water moats, lane geometry, and buildable tiles.
          </p>
        </div>
      }
      headerRight={
        <GameButton
          variant="ironBrass"
          size="sm"
          title="Close Estate Atlas"
          className="shrink-0 whitespace-nowrap min-w-[88px] px-3"
          onClick={() => {
            gameAudio.playCrispClick()
            c.setActiveSubModal('none')
          }}
        >
          <CloseCrossIcon size={16} />
          <span>Close</span>
        </GameButton>
      }
    >
      <EstateTierFilters mapFilterTier={mapFilterTier} onFilterChange={c.setMapFilterTier} />
      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 gap-2.5 content-start pb-1">
          {filteredGalleryMaps.map((m) => (
            <EstateMapCard
              key={m.level}
              map={m}
              stars={c.save.meta.houseStars[m.level] ?? 0}
              isSelected={selectedStartLevel === m.level}
              onSelect={() => c.selectMapLevel(m.level)}
            />
          ))}
        </div>
      </div>
      <div className="shrink-0 grid grid-cols-2 gap-2 sm:gap-2.5 pt-2 border-t border-amber-300/20">
        <GameButton
          variant="gold"
          size="lg"
          rivets
          title={`Start Campaign on #${selectedStartLevel} ${selectedStartMap.name}`}
          onClick={() => playMap(false)}
          className="min-h-[50px] h-auto py-2 px-4"
        >
          <Play size={18} />
          <span className="text-xs sm:text-[13px] leading-tight text-center">
            PLAY #{selectedStartLevel} — {selectedStartMap.name}
          </span>
        </GameButton>
        <GameButton
          variant="sky"
          size="lg"
          rivets
          title={`Start Endless Freeplay on #${selectedStartLevel} ${selectedStartMap.name}`}
          onClick={() => playMap(true)}
          className="min-h-[50px] h-auto py-2 px-4"
        >
          <InfinityBadgeIcon size={19} color="#f7fbff" />
          <span className="text-xs sm:text-[13px] leading-tight text-center">
            ENDLESS ON #{selectedStartLevel}
          </span>
        </GameButton>
      </div>
    </ModalShell>
  )
}
