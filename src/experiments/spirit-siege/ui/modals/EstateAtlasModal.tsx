import { Play } from 'lucide-react'
import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { BIOME_PALETTES, MAP_TIER_ORDER, MAP_TIER_SPECS } from '../../config/biomes.ts'
import { STORY_MAPS } from '../../config/maps.ts'
import { TOTAL_STORY_LEVELS } from '../../config/rules.ts'
import { THEME } from '../../config/theme.ts'
import { gameAudio } from '../../platform/audio.ts'
import { haptics } from '../../platform/haptics.ts'
import type { HouseMapDef, MapTier } from '../../types.ts'
import { GameButton } from '../chrome/GameButton.tsx'
import { GAME_PANEL_STYLE } from '../chrome/Styles.ts'
import { OrnamentalCorners } from '../icons/CrestIcons.tsx'
import { CloseCrossIcon, InfinityBadgeIcon, MasteryStarIcon } from '../icons/HudActionIcons.tsx'
import { MapPreviewThumb } from '../icons/MapThumb.tsx'

function EstateTierFilters({
  mapFilterTier,
  onFilterChange,
}: {
  mapFilterTier: 'all' | MapTier
  onFilterChange: (tier: 'all' | MapTier) => void
}) {
  return (
    <div className="shrink-0 flex flex-wrap items-center gap-1.5">
      <GameButton
        variant={mapFilterTier === 'all' ? 'gold' : 'iron'}
        size="sm"
        rivets={false}
        style={{ fontFamily: THEME.uiFont }}
        title={`Show all ${STORY_MAPS.length} estate maps`}
        onClick={() => {
          gameAudio.playCrispClick()
          onFilterChange('all')
        }}
      >
        <span>All ({STORY_MAPS.length})</span>
      </GameButton>
      {MAP_TIER_ORDER.map((tierId) => {
        const tSpec = MAP_TIER_SPECS[tierId]
        const active = mapFilterTier === tierId
        return (
          <GameButton
            key={tierId}
            variant={active ? 'ironBrass' : 'iron'}
            size="sm"
            rivets={false}
            title={`Filter estate maps by ${tSpec.label} difficulty`}
            accentBorder={active ? tSpec.color : `${tSpec.color}66`}
            style={{
              fontFamily: THEME.uiFont,
              ...(active
                ? {
                    backgroundImage: 'linear-gradient(180deg, #352942 0%, #1c1426 100%)',
                    color: '#ffffff',
                    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.22), 0 0 12px ${tSpec.color}45`,
                  }
                : { color: '#f3e7ca' }),
            }}
            onClick={() => {
              gameAudio.playCrispClick()
              onFilterChange(tierId)
            }}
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
  const tSpec = MAP_TIER_SPECS[map.tier]
  const bSpec = BIOME_PALETTES[map.biome]
  return (
    <button
      type="button"
      title={`Select #${map.level} ${map.name} (${tSpec.label}, ${bSpec.name}) — ${map.tacticalNote}`}
      onClick={() => {
        gameAudio.playCrispClick()
        haptics.tap()
        onSelect()
      }}
      className={`ss-tower-card cursor-pointer h-full text-left rounded-[10px] p-2 border-2 transition-all flex flex-col gap-1.5 ${
        isSelected
          ? 'border-[#f0d78c] ring-2 ring-[#d4af37]/50'
          : 'border-[#c9a24b]/30 hover:border-[#c9a24b]/65'
      }`}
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
          className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-[5px] text-[9px] font-bold uppercase tracking-[0.08em] backdrop-blur-sm border border-[#c9a24b]/35"
          style={{
            fontFamily: THEME.displayFont,
            backgroundColor: 'rgba(13, 9, 18, 0.88)',
            color: tSpec.color,
          }}
        >
          {tSpec.label}
        </span>
        <span
          className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-[5px] bg-[#0d0912]/88 text-[9px] font-bold text-[#c8e0f0] border border-[#c9a24b]/30"
          style={{ fontFamily: THEME.displayFont }}
        >
          {map.paths.length} {map.paths.length === 1 ? 'Lane' : 'Lanes'}
        </span>
      </div>
      <div className="flex items-start justify-between gap-1.5 leading-snug">
        <span
          className="font-bold text-xs text-[#fff7e2]"
          style={{ fontFamily: THEME.displayFont }}
        >
          #{map.level} {map.name}
        </span>
        <div className="flex items-center gap-0.5 shrink-0 mt-0.5">
          {[1, 2, 3].map((sIdx) => (
            <MasteryStarIcon key={sIdx} filled={sIdx <= stars} size={11} />
          ))}
        </div>
      </div>
      <div
        className="text-[11px] font-semibold text-[#d4c4a2]"
        style={{ fontFamily: THEME.uiFont }}
      >
        {bSpec.name}
      </div>
      <div className="text-[12px] text-[#e8dcc2] leading-snug">{map.tacticalNote}</div>
    </button>
  )
}

/** Visual 12-Map Estate Atlas modal. */
export function EstateAtlasModal({
  mapFilterTier,
  selectedStartLevel,
  selectedStartMap,
  filteredGalleryMaps,
  houseStars,
  onFilterChange,
  onSelectMap,
  onPlayMap,
  onClose,
}: {
  mapFilterTier: 'all' | MapTier
  selectedStartLevel: number
  selectedStartMap: HouseMapDef
  filteredGalleryMaps: HouseMapDef[]
  houseStars: Record<number, number>
  onFilterChange: (tier: 'all' | MapTier) => void
  onSelectMap: (level: number) => void
  onPlayMap: (level: number, endless: boolean) => void
  onClose: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={50} maxWidthClass="max-w-4xl">
      <div
        className="ss-banner-in relative w-full h-[min(680px,calc(100dvh-24px))] max-h-[calc(100dvh-24px)] overflow-hidden flex flex-col border-2 border-[#c9a24b]/55 rounded-xl p-3.5 sm:p-5 [@media(max-height:450px)]:p-3 gap-3"
        style={GAME_PANEL_STYLE}
      >
        <OrnamentalCorners color="#d4af37" />
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              className="text-xl sm:text-2xl font-black text-[#e8cf8a] tracking-[0.04em]"
              style={{ fontFamily: THEME.displayFont }}
            >
              Estate Atlas ({TOTAL_STORY_LEVELS})
            </h2>
            <p className="[@media(max-height:450px)]:hidden text-sm text-[#cbbca0]">
              Every estate has unique terrain, water moats, lane geometry, and buildable tiles.
            </p>
          </div>
          <GameButton
            variant="ironBrass"
            size="sm"
            rivets={false}
            title="Close Estate Atlas"
            onClick={onClose}
          >
            <CloseCrossIcon size={16} />
            <span>Close</span>
          </GameButton>
        </div>

        <EstateTierFilters mapFilterTier={mapFilterTier} onFilterChange={onFilterChange} />

        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 gap-2.5 content-start pb-1">
            {filteredGalleryMaps.map((m) => (
              <EstateMapCard
                key={m.level}
                map={m}
                stars={houseStars[m.level] ?? 0}
                isSelected={selectedStartLevel === m.level}
                onSelect={() => onSelectMap(m.level)}
              />
            ))}
          </div>
        </div>

        <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-amber-300/20">
          <GameButton
            variant="gold"
            size="lg"
            rivets
            title={`Start Campaign on #${selectedStartLevel} ${selectedStartMap.name}`}
            onClick={() => onPlayMap(selectedStartLevel, false)}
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
            onClick={() => onPlayMap(selectedStartLevel, true)}
            className="min-h-[50px] h-auto py-2 px-4"
          >
            <InfinityBadgeIcon size={19} color="#f7fbff" />
            <span className="text-xs sm:text-[13px] leading-tight text-center">
              ENDLESS ON #{selectedStartLevel}
            </span>
          </GameButton>
        </div>
      </div>
    </MenuOverlay>
  )
}
