import {
  Gamepad,
  Home,
  Info,
  Play,
  RotateCw,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import {
  BONUS_PERKS,
  GHOST_SPECS,
  HOME_UPGRADES,
  THEME,
  TOTAL_STORY_LEVELS,
} from '../constants'
import type {
  DailyGoal,
  GhostType,
  HomeUpgradeId,
  HomeUpgradesState,
  HouseMapDef,
  MapTier,
  PerkId,
  RunStatsSummary,
  StageWinReward,
} from '../types'
import { formatNumber, formatSignedNumber } from '../format'
import { haptics } from '../haptics'
import { BIOME_PALETTES, MAP_TIER_ORDER, MAP_TIER_SPECS, STORY_MAPS } from '../maps'
import { gameAudio } from '../audio'
import { MenuOverlay } from './MenuOverlay'
import {
  GAME_DOCK_STYLE,
  GAME_PANEL_STYLE,
  VICTORIAN_CARD_STYLE,
  VICTORIAN_CHIP_STYLE,
} from './GameArt'
import { GameButton } from './GameButtons'
import {
  BrassDivider,
  CenturyCrownCrest,
  CheckSealIcon,
  ChevronNavIcon,
  CloseCrossIcon,
  DefeatLanternCrest,
  GhostPortraitIcon,
  HomeUpgradeIcon,
  HouseProtectedShield,
  InfinityBadgeIcon,
  MapPreviewThumb,
  MasteryStarIcon,
  OrnamentalCorners,
  PerkIcon,
  StarGemIcon,
  TowerArtIcon,
  UpgradeArrowIcon,
  VictoryTrophyCrest,
} from './GameIcons'

/** Reusable 3-column post-match breakdown grid shared by Level Complete, Victory & Game Over. */
function PostMatchStatsGrid({
  runStats,
  labelColor = '#b8a786',
}: {
  runStats: RunStatsSummary
  labelColor?: string
}) {
  return (
    <div className="[@media(max-height:450px)]:hidden w-full grid grid-cols-3 gap-1.5 text-center tabular-nums">
      <div
        className="h-[56px] p-2 rounded-[8px] border flex flex-col items-center justify-center gap-1.5 leading-none"
        style={VICTORIAN_CARD_STYLE}
      >
        <div
          className="text-[10px] font-semibold uppercase tracking-wide leading-none"
          style={{ color: labelColor, fontFamily: THEME.displayFont }}
        >
          Stopped
        </div>
        <div className="h-[18px] flex items-center justify-center text-sm font-bold text-[#f7ecd0] leading-none">
          {formatNumber(runStats.ghostsStopped)}
        </div>
      </div>
      <div
        className="h-[56px] p-2 rounded-[8px] border flex flex-col items-center justify-center gap-1.5 leading-none"
        style={VICTORIAN_CARD_STYLE}
      >
        <div
          className="text-[10px] font-semibold uppercase tracking-wide leading-none"
          style={{ color: labelColor, fontFamily: THEME.displayFont }}
        >
          Combos
        </div>
        <div className="h-[18px] flex items-center justify-center text-sm font-bold text-[#8fe0cb] leading-none">
          {formatNumber(runStats.combosTriggered)}
        </div>
      </div>
      <div
        className="h-[56px] p-2 rounded-[8px] border flex flex-col items-center justify-center gap-1.5 leading-none"
        style={VICTORIAN_CARD_STYLE}
      >
        <div
          className="text-[10px] font-semibold uppercase tracking-wide leading-none"
          style={{ color: labelColor, fontFamily: THEME.displayFont }}
        >
          MVP
        </div>
        {runStats.mvpTower ? (
          <div className="h-[18px] flex items-center justify-center gap-1 leading-none">
            <TowerArtIcon type={runStats.mvpTower.type} size={18} />
            <span className="text-xs font-bold text-[#f0dba3] leading-none">
              {formatNumber(runStats.mvpTower.pops)}
            </span>
          </div>
        ) : (
          <div className="h-[18px] flex items-center justify-center text-xs font-bold text-[#7c6f59] leading-none">
            —
          </div>
        )}
      </div>
    </div>
  )
}

/** Round 100 legendary achievement celebration modal. */
export function CenturyCrownModal({ onClaim }: { onClaim: () => void }) {
  return (
    <MenuOverlay tone="victory" zIndex={55}>
      <div
        className="ghd-banner-in relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border-2 border-[#fef08a] rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-center"
        style={{
          ...GAME_PANEL_STYLE,
          backgroundImage:
            'linear-gradient(180deg, rgba(44, 32, 16, 0.97) 0%, rgba(15, 10, 22, 0.99) 100%)',
          boxShadow:
            'inset 0 1px 0 rgba(254,240,138,0.45), 0 0 42px rgba(250,204,21,0.35), 0 24px 60px rgba(0,0,0,0.88)',
        }}
      >
        <OrnamentalCorners color="#fef08a" />
        <div className="[@media(max-height:450px)]:hidden">
          <CenturyCrownCrest size={72} />
        </div>
        <span
          className="px-2.5 py-1 rounded-full bg-[#3b290b] border border-[#fef08a]/75 text-[#fef08a] text-[10px] font-extrabold uppercase tracking-[0.14em] leading-none"
          style={{ fontFamily: THEME.uiFont }}
        >
          Round 100 Conquered
        </span>
        <h2
          className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black bg-gradient-to-b from-[#fffbeb] via-[#fef08a] to-[#d4af37] bg-clip-text text-transparent tracking-[0.04em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          Centurion of the Sanctuary!
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#fef08a" />
        </div>
        <p className="text-xs sm:text-sm text-[#f3e7ca] leading-snug">
          You survived the impossible and conquered <strong>The Century Reckoning</strong>! Your
          Sanctuary is permanently crowned with a mythic relic:
        </p>
        <div
          className="w-full p-3 rounded-[10px] border text-left space-y-2 text-xs"
          style={VICTORIAN_CARD_STYLE}
        >
          <div className="flex items-start gap-2">
            <span className="text-[#fef08a] font-black shrink-0">★</span>
            <span className="text-[#f7ecd0] leading-snug">
              <strong className="text-[#fef08a]">Astral Century Crown (3D Relic):</strong> A radiant
              hovering golden halo &amp; starlight beam now permanently crowns your 3D Sanctuary!
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#6ee7b7] font-black shrink-0">★</span>
            <span className="text-[#f7ecd0] leading-snug">
              <strong className="text-[#6ee7b7]">Centurion&apos;s Ward Blessing:</strong>{' '}
              Permanently grants <strong>+15% Tower Damage &amp; +15% Attack Speed</strong> across
              every estate!
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#93c5fd] font-black shrink-0">★</span>
            <span className="text-[#f7ecd0] leading-snug">
              <strong className="text-[#93c5fd]">Mythic Jackpot &amp; Crest:</strong> Awarded{' '}
              <strong>+250 Star Gems</strong>, <strong>+25,000 Score</strong> &amp; the permanent{' '}
              <strong>R100 CENTURION</strong> crest!
            </span>
          </div>
        </div>
        <GameButton variant="gold" size="lg" rivets autoFocus onClick={onClaim} className="w-full">
          <Play size={18} />
          <span>CLAIM CROWN &amp; CONTINUE</span>
        </GameButton>
      </div>
    </MenuOverlay>
  )
}

/** Mid-run Bonus Perk draft modal. */
export function PerkDraftModal({
  perkChoices,
  onPickPerk,
}: {
  perkChoices: PerkId[]
  onPickPerk: (perk: PerkId) => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={45}>
      <div
        className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#c9a24b]/60 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5"
        style={GAME_PANEL_STYLE}
      >
        <OrnamentalCorners color="#d4af37" />
        <h2
          className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-[#e8cf8a] tracking-[0.04em] text-center"
          style={{ fontFamily: THEME.displayFont }}
        >
          Pick a Bonus Perk
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#d4af37" />
        </div>
        <p className="[@media(max-height:450px)]:hidden text-[#cbbca0] text-sm text-center">
          Choose 1 free arcane boon for the rest of this estate!
        </p>
        <div className="w-full flex flex-col gap-2">
          {perkChoices.map((pid, idx) => {
            const perk = BONUS_PERKS.find((p) => p.id === pid)
            if (!perk) return null
            return (
              <GameButton
                key={pid}
                variant="ironBrass"
                size="md"
                rivets={false}
                accentBorder={perk.color}
                autoFocus={idx === 0}
                onClick={() => onPickPerk(pid)}
                className="w-full min-h-[60px] h-auto p-3 text-left"
              >
                <div className="w-full flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PerkIcon id={perk.id} size={32} />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#f7ecd0] leading-tight">
                        {perk.name}
                      </div>
                      <div
                        className="text-xs text-[#cbbca0] font-medium"
                        style={{ fontFamily: THEME.fontFamily }}
                      >
                        {perk.desc}
                      </div>
                    </div>
                  </div>
                  <span
                    className="ghd-chip shrink-0 inline-flex items-center justify-center h-[24px] px-2 rounded-[6px] bg-[#0a070e]/85 border border-[#c9a24b]/40 font-bold text-[10px] leading-none"
                    style={{ color: perk.color }}
                  >
                    <span>{perk.badge}</span>
                  </span>
                </div>
              </GameButton>
            )
          })}
        </div>
      </div>
    </MenuOverlay>
  )
}

/** Pause / Game Menu modal (ONLY Resume is full-width; all secondary actions in 2-col grid). */
export function PauseMenuModal({
  sfxMuted,
  musicMuted,
  hapticsOn,
  assistOn,
  onResume,
  onRetryLevel,
  onQuitToMenu,
  onToggleSfx,
  onToggleMusic,
  onToggleHaptics,
  onToggleAssist,
  onOpenHowToPlay,
  onOpenGoals,
}: {
  sfxMuted: boolean
  musicMuted: boolean
  hapticsOn: boolean
  assistOn: boolean
  onResume: () => void
  onRetryLevel: () => void
  onQuitToMenu: () => void
  onToggleSfx: () => void
  onToggleMusic: () => void
  onToggleHaptics: () => void
  onToggleAssist: () => void
  onOpenHowToPlay: () => void
  onOpenGoals: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={40}>
      <div
        className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#c9a24b]/55 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5"
        style={GAME_PANEL_STYLE}
      >
        <OrnamentalCorners color="#d4af37" />
        <h2
          className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-[#e8cf8a] tracking-[0.05em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          Game Menu
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#d4af37" />
        </div>

        <GameButton
          variant="gold"
          size="lg"
          rivets
          autoFocus
          title="Resume defending your sanctuary"
          onClick={onResume}
          className="w-full"
        >
          <Play size={22} />
          <span>Resume</span>
        </GameButton>

        <div className="w-full grid grid-cols-2 gap-2.5 [@media(max-height:450px)]:gap-1.5">
          <GameButton
            variant="ironBrass"
            size="md"
            style={{ fontFamily: THEME.uiFont }}
            title="Restart this estate from Round 1"
            onClick={onRetryLevel}
            className="h-[52px] [@media(max-height:450px)]:h-[44px]"
          >
            <div className="flex flex-col items-center justify-center gap-1 leading-none">
              <span className="h-[18px] flex items-center justify-center">
                <RotateCw size={18} className="text-amber-300" />
              </span>
              <span className="text-[11px] font-bold leading-none">Retry Level</span>
            </div>
          </GameButton>

          <GameButton
            variant="crimsonDark"
            size="md"
            style={{ fontFamily: THEME.uiFont }}
            title="Return to the main Estate Hub"
            onClick={onQuitToMenu}
            className="h-[52px] [@media(max-height:450px)]:h-[44px]"
          >
            <div className="flex flex-col items-center justify-center gap-1 leading-none">
              <span className="h-[18px] flex items-center justify-center">
                <Home size={18} className="text-rose-300" />
              </span>
              <span className="text-[11px] font-bold leading-none">Main Menu</span>
            </div>
          </GameButton>

          <GameButton
            variant={sfxMuted ? 'iron' : 'ironBrass'}
            size="md"
            style={{ fontFamily: THEME.uiFont }}
            title="Toggle sound effects on or off"
            onClick={onToggleSfx}
            className="h-[52px] [@media(max-height:450px)]:h-[44px]"
          >
            <div className="flex flex-col items-center justify-center gap-1 leading-none">
              <span className="h-[18px] flex items-center justify-center">
                {sfxMuted ? (
                  <VolumeX size={18} />
                ) : (
                  <Volume2 size={18} className="text-amber-300" />
                )}
              </span>
              <span className="text-[11px] font-bold leading-none">
                SFX {sfxMuted ? 'Off' : 'On'}
              </span>
            </div>
          </GameButton>

          <GameButton
            variant={musicMuted ? 'iron' : 'ironBrass'}
            size="md"
            style={{ fontFamily: THEME.uiFont }}
            title="Toggle adaptive soundtrack music on or off"
            onClick={onToggleMusic}
            className="h-[52px] [@media(max-height:450px)]:h-[44px]"
          >
            <div className="flex flex-col items-center justify-center gap-1 leading-none">
              <span className="h-[18px] flex items-center justify-center">
                {musicMuted ? (
                  <VolumeX size={18} />
                ) : (
                  <Volume2 size={18} className="text-amber-300" />
                )}
              </span>
              <span className="text-[11px] font-bold leading-none">
                Music {musicMuted ? 'Off' : 'On'}
              </span>
            </div>
          </GameButton>

          <GameButton
            variant={hapticsOn ? 'amethyst' : 'iron'}
            size="md"
            style={{ fontFamily: THEME.uiFont }}
            title="Toggle tactile vibration feedback on supported phones"
            onClick={onToggleHaptics}
            className="h-[52px] [@media(max-height:450px)]:h-[44px]"
          >
            <div className="flex flex-col items-center justify-center gap-1 leading-none">
              <span className="h-[18px] flex items-center justify-center">
                <Zap size={18} />
              </span>
              <span className="text-[11px] font-bold leading-none">
                Haptics {hapticsOn ? 'On' : 'Off'}
              </span>
            </div>
          </GameButton>

          <GameButton
            variant={assistOn ? 'emerald' : 'iron'}
            size="md"
            rivets={false}
            style={{ fontFamily: THEME.uiFont }}
            title="Assist Mode — slower ghosts, +15% tower power, and extra starting coins"
            onClick={onToggleAssist}
            className="h-[52px] [@media(max-height:450px)]:h-[44px]"
          >
            <div className="flex flex-col items-center justify-center gap-1 leading-none">
              <span className="h-[18px] flex items-center justify-center">
                <Settings size={18} />
              </span>
              <span className="text-[11px] font-bold leading-none">
                Assist {assistOn ? 'On' : 'Off'}
              </span>
            </div>
          </GameButton>

          <GameButton
            variant="iron"
            size="md"
            style={{ fontFamily: THEME.uiFont }}
            title="Open How to Play guide & replay tutorial"
            onClick={onOpenHowToPlay}
            className="h-[52px] [@media(max-height:450px)]:h-[44px]"
          >
            <div className="flex flex-col items-center justify-center gap-1 leading-none">
              <span className="h-[18px] flex items-center justify-center">
                <Info size={18} className="text-sky-300" />
              </span>
              <span className="text-[11px] font-bold leading-none">How to Play</span>
            </div>
          </GameButton>

          <GameButton
            variant="ironBrass"
            size="md"
            style={{ fontFamily: THEME.uiFont }}
            title="View Daily Contracts & 7-Night Vigil streak rewards"
            accentBorder="rgba(52,211,153,0.58)"
            onClick={onOpenGoals}
            className="h-[52px] [@media(max-height:450px)]:h-[44px]"
          >
            <div className="flex flex-col items-center justify-center gap-1 leading-none">
              <span className="h-[18px] flex items-center justify-center">
                <Trophy size={18} className="text-emerald-300" />
              </span>
              <span className="text-[11px] font-bold leading-none">Contracts</span>
            </div>
          </GameButton>
        </div>
      </div>
    </MenuOverlay>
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
        className="ghd-banner-in relative w-full h-[min(680px,calc(100dvh-24px))] max-h-[calc(100dvh-24px)] overflow-hidden flex flex-col border-2 border-[#c9a24b]/55 rounded-xl p-3.5 sm:p-5 [@media(max-height:450px)]:p-3 gap-3"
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

        <div className="shrink-0 flex flex-wrap items-center gap-1.5">
          <GameButton
            variant={mapFilterTier === 'all' ? 'gold' : 'iron'}
            size="sm"
            rivets={false}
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

        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 gap-2.5 content-start pb-1">
            {filteredGalleryMaps.map((m) => {
              const tSpec = MAP_TIER_SPECS[m.tier]
              const bSpec = BIOME_PALETTES[m.biome]
              const stars = houseStars[m.level] ?? 0
              const isSelected = selectedStartLevel === m.level
              return (
                <button
                  key={m.level}
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick()
                    haptics.tap()
                    onSelectMap(m.level)
                  }}
                  className={`ghd-tower-card h-full text-left rounded-[10px] p-2 border-2 transition-all flex flex-col gap-1.5 ${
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
                      map={m}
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
                      {m.paths.length} {m.paths.length === 1 ? 'Lane' : 'Lanes'}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-1.5 leading-snug">
                    <span
                      className="font-bold text-xs text-[#fff7e2]"
                      style={{ fontFamily: THEME.displayFont }}
                    >
                      #{m.level} {m.name}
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
                  <div className="text-[12px] text-[#e8dcc2] leading-snug">{m.tacticalNote}</div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-amber-300/20">
          <GameButton
            variant="gold"
            size="lg"
            rivets
            autoFocus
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

/** Live 3D Sanctuary showcase + Sanctuary Upgrades drawer. */
export function SanctuaryUpgradesDrawer({
  currentMapName,
  starGems,
  homeUpgrades,
  onBuyUpgrade,
  onClose,
}: {
  currentMapName: string
  starGems: number
  homeUpgrades: HomeUpgradesState
  onBuyUpgrade: (id: HomeUpgradeId) => void
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none flex flex-col md:flex-row justify-between"
      role="dialog"
      aria-modal="true"
      data-game-modal="true"
      style={{
        background:
          'linear-gradient(180deg, rgba(10,7,15,0.45) 0%, rgba(10,7,15,0.02) 32%, rgba(10,7,15,0.12) 60%, rgba(10,7,15,0.72) 100%)',
        paddingTop: 'max(10px, env(safe-area-inset-top, 0px))',
        paddingRight: 'max(10px, env(safe-area-inset-right, 0px))',
        paddingBottom: 'max(10px, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(10px, env(safe-area-inset-left, 0px))',
      }}
    >
      <div className="flex-1 min-h-[34vh] md:min-h-0 flex flex-col justify-between p-1.5 sm:p-3">
        <div
          className="pointer-events-auto self-start inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 border-[#c9a24b]/55 backdrop-blur-md"
          style={GAME_DOCK_STYLE}
        >
          <Home size={18} className="text-[#e8cf8a]" />
          <div>
            <div
              className="text-xs sm:text-sm font-black text-[#f5e1a4] leading-none"
              style={{ fontFamily: THEME.displayFont }}
            >
              {currentMapName}
            </div>
            <div className="text-[10px] text-[#cbbca0] mt-0.5">
              Live 3D Sanctuary Preview — upgrades appear immediately!
            </div>
          </div>
        </div>
      </div>

      <div className="pointer-events-auto w-full md:w-[400px] lg:w-[430px] md:self-center shrink-0">
        <div
          className="relative w-full max-h-[58dvh] md:max-h-[calc(100dvh-28px)] overflow-y-auto touch-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#c9a24b]/60 rounded-xl p-3.5 sm:p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5"
          style={GAME_PANEL_STYLE}
        >
          <OrnamentalCorners color="#d4af37" />
          <div className="w-full flex items-center justify-between gap-2">
            <h2
              className="text-lg sm:text-2xl font-black text-[#e8cf8a] tracking-[0.04em] leading-none"
              style={{ fontFamily: THEME.displayFont }}
            >
              Sanctuary Upgrades
            </h2>
            <span
              title={`Available Star Gems: ${formatNumber(starGems)}`}
              className="ghd-chip inline-flex items-center justify-center gap-1.5 h-[28px] px-2.5 rounded-[7px] bg-[#2a1f0f] border border-[#c9a24b]/60 text-[#f5e1a4] font-bold text-xs leading-none tabular-nums"
              style={{ fontFamily: THEME.displayFont }}
            >
              <StarGemIcon size={13} />
              <span className="leading-none">{formatNumber(starGems)}</span>
            </span>
          </div>
          <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
            <BrassDivider color="#d4af37" />
          </div>

          <div className="w-full flex flex-col gap-2">
            {HOME_UPGRADES.map((up) => {
              const lvl = homeUpgrades[up.id]
              const maxed = lvl >= up.maxLevel
              const cost = up.baseCost + lvl * up.costStep
              const canBuy = !maxed && starGems >= cost
              return (
                <div
                  key={up.id}
                  className="w-full p-2.5 rounded-[9px] border flex items-center justify-between gap-2.5"
                  style={VICTORIAN_CARD_STYLE}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <HomeUpgradeIcon id={up.id} size={34} />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#f7ecd0] flex items-center gap-2 leading-none mb-1">
                        <span
                          className="ghd-opt-text"
                          style={{ color: up.color, fontFamily: THEME.displayFont }}
                        >
                          {up.name}
                        </span>
                        <span
                          className="ghd-chip inline-flex items-center justify-center h-[18px] px-1.5 rounded-[4px] bg-[#0a070f] border border-[#c9a24b]/35 text-[9.5px] text-[#d4c4a2] tabular-nums leading-none"
                          style={{ fontFamily: THEME.displayFont }}
                        >
                          <span>
                            Lv.{lvl}/{up.maxLevel}
                          </span>
                        </span>
                      </div>
                      <div className="text-xs text-[#cbbca0] leading-snug">{up.desc}</div>
                    </div>
                  </div>
                  <GameButton
                    variant={maxed ? 'iron' : 'gold'}
                    size="sm"
                    rivets={false}
                    disabled={!canBuy}
                    title={
                      maxed
                        ? `${up.name} is at maximum level`
                        : `Upgrade ${up.name} for ${formatNumber(cost)} Star Gems — ${up.desc}`
                    }
                    onClick={() => onBuyUpgrade(up.id)}
                    className="shrink-0 h-[48px] w-[78px] px-1"
                  >
                    <div className="flex flex-col items-center justify-center gap-1 leading-none">
                      {maxed ? (
                        <>
                          <span className="h-[16px] flex items-center justify-center">
                            <CheckSealIcon size={16} />
                          </span>
                          <span className="text-[9px] leading-none">MAX</span>
                        </>
                      ) : (
                        <>
                          <span className="h-[16px] flex items-center justify-center">
                            <UpgradeArrowIcon size={16} />
                          </span>
                          <span className="inline-flex items-center justify-center gap-0.5 text-[10px] leading-none tabular-nums">
                            <StarGemIcon size={10} />
                            <span>{formatNumber(cost)}</span>
                          </span>
                        </>
                      )}
                    </div>
                  </GameButton>
                </div>
              )
            })}
          </div>

          <GameButton
            variant="ironBrass"
            size="md"
            autoFocus
            title="Return from Sanctuary Upgrades"
            onClick={onClose}
            className="w-full"
          >
            <ChevronNavIcon dir="left" size={16} />
            <span>Done</span>
          </GameButton>
        </div>
      </div>
    </div>
  )
}

/** Daily Contracts & 7-Night Vigil streak modal. */
export function DailyContractsModal({
  starGems,
  dailyStreak,
  dailyGoals,
  onClaimGoal,
  onClose,
}: {
  starGems: number
  dailyStreak: number
  dailyGoals: DailyGoal[]
  onClaimGoal: (goalId: string) => void
  onClose: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={50}>
      <div
        className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#52bfa4]/55 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5"
        style={GAME_PANEL_STYLE}
      >
        <OrnamentalCorners color="#52bfa4" />
        <div className="w-full flex items-center justify-between gap-2">
          <h2
            className="text-xl sm:text-2xl font-black text-[#8fe0cb] tracking-[0.04em] leading-none"
            style={{ fontFamily: THEME.displayFont }}
          >
            Daily Contracts
          </h2>
          <span
            className="ghd-chip inline-flex items-center justify-center gap-1.5 h-[28px] px-2.5 rounded-[7px] bg-[#2a1f0f] border border-[#c9a24b]/60 text-[#f5e1a4] font-bold text-xs leading-none tabular-nums"
            style={{ fontFamily: THEME.displayFont }}
          >
            <StarGemIcon size={13} />
            <span className="leading-none">{formatNumber(starGems)}</span>
          </span>
        </div>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#52bfa4" />
        </div>

        <div className="w-full p-2.5 rounded-[9px] border" style={VICTORIAN_CARD_STYLE}>
          <div
            className="text-[11px] font-bold text-[#d4c4a2] mb-2 flex items-center justify-between leading-none"
            style={{ fontFamily: THEME.displayFont }}
          >
            <span className="ghd-opt-text">7-Night Vigil</span>
            <span className="ghd-opt-text text-[#e8cf8a]">Day {dailyStreak} / 7</span>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => (
              <div
                key={day}
                className={`h-[28px] rounded-[5px] flex items-center justify-center text-[10px] font-bold leading-none border ${
                  day <= dailyStreak
                    ? 'text-[#1b1104] border-[#f5e4b3]'
                    : 'bg-[#120d17] text-[#8a7c62] border-[#c9a24b]/25'
                }`}
                style={{
                  fontFamily: THEME.displayFont,
                  ...(day <= dailyStreak
                    ? { backgroundImage: 'linear-gradient(180deg, #ebd28f 0%, #b88b32 100%)' }
                    : {}),
                }}
              >
                <span className="ghd-opt-text">D{day}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="w-full flex flex-col gap-2">
          {dailyGoals.map((goal) => {
            const done = goal.progress >= goal.target
            return (
              <div
                key={goal.id}
                className="w-full p-2.5 rounded-[9px] border flex items-center justify-between gap-2"
                style={VICTORIAN_CARD_STYLE}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-xs sm:text-sm text-[#f7ecd0]">{goal.label}</div>
                  <div className="w-full h-2 rounded-[3px] bg-[#08060c] border border-[#c9a24b]/30 mt-1 overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        background: 'linear-gradient(90deg, #1d6e5c 0%, #52bfa4 100%)',
                        width: `${Math.min(100, (goal.progress / goal.target) * 100)}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[#b8a786] mt-1 leading-none tabular-nums">
                    <span className="leading-none">
                      {formatNumber(goal.progress)} / {formatNumber(goal.target)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#a9cce3] font-bold leading-none">
                      <StarGemIcon size={10} />
                      <span className="leading-none">+{formatNumber(goal.rewardGems)}</span>
                    </span>
                  </div>
                </div>
                <GameButton
                  variant={done && !goal.claimed ? 'emerald' : 'iron'}
                  size="sm"
                  rivets={false}
                  disabled={!done || goal.claimed}
                  title={
                    goal.claimed
                      ? 'Contract reward already claimed'
                      : done
                        ? `Claim +${formatNumber(goal.rewardGems)} Star Gems`
                        : `Progress: ${formatNumber(goal.progress)} / ${formatNumber(goal.target)}`
                  }
                  onClick={() => onClaimGoal(goal.id)}
                  className="shrink-0 h-[46px] w-[72px] px-1"
                >
                  <div className="flex flex-col items-center justify-center gap-1 leading-none">
                    {goal.claimed ? (
                      <>
                        <span className="h-[16px] flex items-center justify-center">
                          <CheckSealIcon size={16} />
                        </span>
                        <span className="text-[9px] leading-none">Done</span>
                      </>
                    ) : done ? (
                      <>
                        <span className="h-[16px] flex items-center justify-center">
                          <StarGemIcon size={16} />
                        </span>
                        <span className="text-[9px] leading-none">Claim</span>
                      </>
                    ) : (
                      <span className="text-[10px] leading-none tabular-nums">
                        {formatNumber(goal.progress)}/{formatNumber(goal.target)}
                      </span>
                    )}
                  </div>
                </GameButton>
              </div>
            )
          })}
        </div>

        <GameButton
          variant="ironBrass"
          size="md"
          autoFocus
          title="Close Daily Contracts"
          onClick={onClose}
          className="w-full"
        >
          <ChevronNavIcon dir="left" size={16} />
          <span>Back</span>
        </GameButton>
      </div>
    </MenuOverlay>
  )
}

/** Spectral Compendium (Ghost Guide & Combo Tracker) modal. */
export function SpectralCompendiumModal({
  seenGhosts,
  seenCombos,
  onClose,
}: {
  seenGhosts: GhostType[]
  seenCombos: string[]
  onClose: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={50} maxWidthClass="max-w-2xl">
      <div
        className="relative w-full max-h-[calc(100dvh-24px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#79a7c7]/55 rounded-xl p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5"
        style={GAME_PANEL_STYLE}
      >
        <OrnamentalCorners color="#79a7c7" />
        <h2
          className="text-xl sm:text-2xl font-black text-[#c8e0f0] tracking-[0.05em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          Spectral Compendium
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#79a7c7" />
        </div>

        <div className="w-full p-2.5 rounded-[9px] border text-xs" style={VICTORIAN_CARD_STYLE}>
          <div
            className="font-bold text-[#e8cf8a] mb-1.5 tracking-[0.04em]"
            style={{ fontFamily: THEME.displayFont }}
          >
            Arcane Tower Combos
          </div>
          <div className="text-[#e2d4b5] space-y-1.5">
            <div className="flex items-start gap-2">
              <span className="w-[14px] h-[16px] mt-[1px] flex items-center justify-center shrink-0">
                {seenCombos.includes('Ice Break') ? (
                  <CheckSealIcon size={14} />
                ) : (
                  <span className="w-2 h-2 rotate-45 bg-[#79a7c7]" />
                )}
              </span>
              <span className="leading-snug">
                <strong className="text-[#f7ecd0]">Ice Break:</strong> Spirit Lantern bolts shatter
                chilled ghosts for +50% burst &amp; stop Split Ghosts!
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-[14px] h-[16px] mt-[1px] flex items-center justify-center shrink-0">
                {seenCombos.includes('Shock Chain') ? (
                  <CheckSealIcon size={14} />
                ) : (
                  <span className="w-2 h-2 rotate-45 bg-[#9d75b8]" />
                )}
              </span>
              <span className="leading-snug">
                <strong className="text-[#f7ecd0]">Shock Chain:</strong> Aether Coil hits chilled
                ghost for +2 extra lightning jumps!
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-[14px] h-[16px] mt-[1px] flex items-center justify-center shrink-0">
                {seenCombos.includes('Coin Burn') ? (
                  <CheckSealIcon size={14} />
                ) : (
                  <span className="w-2 h-2 rotate-45 bg-[#d4af37]" />
                )}
              </span>
              <span className="leading-snug">
                <strong className="text-[#f7ecd0]">Coin Burn:</strong> Burning ghosts drop extra
                Coins &amp; cuts Heart Ghost healing in half!
              </span>
            </div>
          </div>
        </div>

        <div className="w-full p-2.5 rounded-[9px] border text-xs" style={VICTORIAN_CARD_STYLE}>
          <div
            className="font-bold text-[#e8cf8a] mb-1.5 tracking-[0.04em]"
            style={{ fontFamily: THEME.displayFont }}
          >
            Special Traits (Round 3+)
          </div>
          <div className="text-[#e2d4b5] space-y-1.5 text-[12px]">
            <div className="flex items-start gap-2">
              <span className="w-[14px] h-[16px] mt-[1px] flex items-center justify-center shrink-0">
                <span className="w-2 h-2 rotate-45 bg-[#cbd5e1]" />
              </span>
              <span className="leading-snug">
                <strong className="text-[#f7ecd0]">Armored Bands:</strong> +42% HP &amp; takes less
                damage until cracked below 50% HP!
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-[14px] h-[16px] mt-[1px] flex items-center justify-center shrink-0">
                <span className="w-2 h-2 rotate-45 bg-[#c084fc]" />
              </span>
              <span className="leading-snug">
                <strong className="text-[#f7ecd0]">Cloaked Shimmer:</strong> Hidden from standard
                towers—reveal with Chilling Belfry, Seance Shrine, Relic Rifle, or Shock Bell!
              </span>
            </div>
          </div>
        </div>

        <div className="w-full grid grid-cols-1 min-[370px]:grid-cols-2 md:grid-cols-3 gap-1.5">
          {(Object.keys(GHOST_SPECS) as GhostType[]).map((gt) => {
            const sp = GHOST_SPECS[gt]
            const seen = seenGhosts.includes(gt)
            return (
              <div
                key={gt}
                className="p-2 rounded-[9px] border flex items-start gap-2"
                style={VICTORIAN_CARD_STYLE}
              >
                <GhostPortraitIcon type={gt} locked={!seen} size={32} />
                <div className="min-w-0">
                  <div
                    className="font-bold text-xs leading-tight"
                    style={{
                      color: seen
                        ? gt === 'wraith_knight'
                          ? '#a5b4fc'
                          : gt === 'dreadnought'
                            ? '#fca5a5'
                            : sp.color
                        : '#b8aa8f',
                      fontFamily: THEME.displayFont,
                    }}
                  >
                    {seen ? sp.name : 'Unknown Spirit'}
                  </div>
                  <div className="text-[11px] text-[#cbbca0] leading-snug mt-0.5">
                    {seen ? sp.tip : 'Play more rounds to log this spirit.'}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <GameButton
          variant="ironBrass"
          size="md"
          autoFocus
          title="Close Spectral Compendium"
          onClick={onClose}
          className="w-full"
        >
          <ChevronNavIcon dir="left" size={16} />
          <span>Back</span>
        </GameButton>
      </div>
    </MenuOverlay>
  )
}

/** High-z-index How to Play modal returning cleanly to caller. */
export function HowToPlayModal({
  isMobile,
  onRestartTutorial,
  onClose,
}: {
  isMobile: boolean
  onRestartTutorial: () => void
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 bg-[#07050b]/90 overflow-y-auto touch-auto"
      style={{ zIndex: 1001 }}
      role="dialog"
      aria-modal="true"
      data-game-modal="true"
    >
      <div
        className="min-h-full flex flex-col items-center"
        style={{
          paddingTop: 'max(12px, env(safe-area-inset-top, 0px))',
          paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
          paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
        }}
      >
        <div
          className="relative m-auto w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#c9a24b]/55 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5"
          style={GAME_PANEL_STYLE}
        >
          <OrnamentalCorners color="#d4af37" />
          <h2
            className="ghd-chip text-2xl font-black text-[#e8cf8a] tracking-[0.04em] leading-none flex items-center justify-center gap-2"
            style={{ fontFamily: THEME.displayFont }}
          >
            <Gamepad size={22} />
            <span className="leading-none">How to Play</span>
          </h2>
          <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
            <BrassDivider color="#d4af37" />
          </div>

          <div
            className="w-full space-y-2 text-xs sm:text-sm text-[#e2d4b5] p-3.5 rounded-[9px] border"
            style={VICTORIAN_CARD_STYLE}
          >
            <p>
              <strong>1. Place for Strategic Patterns:</strong> Line up{' '}
              <strong>Soul Culverins (1)</strong> down straightaways to pierce columns; tuck{' '}
              <strong>Chilling Belfries (2)</strong> &amp; 8-way{' '}
              <strong>Spirit Lanterns (4)</strong> into tight bends &amp; corners; cluster{' '}
              <strong>Aether Coils (3)</strong> &amp; acid-pool <strong>Alchemists (6)</strong> at
              merges; put global <strong>Marksmen (5)</strong> on back tiles!
            </p>
            <p>
              <strong>2. Counter Immunities &amp; Combos:</strong> Mix towers to break Ember
              (Fire-immune), Frost (Ice-immune), Iron, Porcelain &amp; Cloaked Phantom Steeds. Pair
              Belfry + Spirit Lantern/Aether for huge combo bursts!
            </p>
            <p>
              <strong>3. 20-Round Campaign, Endless &amp; Round 100 Relic:</strong> Beat 20
              escalating rounds per estate to advance, then push into Endless Freeplay toward the
              brutal Round 80+ wall—and conquer <strong>Round 100</strong> to unlock the permanent{' '}
              <strong>Astral Century Crown</strong> (+15% DMG &amp; SPD forever)!
            </p>
            <p>
              <strong>4. Camera &amp; Shortcuts:</strong>{' '}
              {isMobile
                ? 'Drag with one finger to pan, pinch with two fingers to zoom. External keyboards also work!'
                : 'Drag or WASD/Arrows to pan; scroll, trackpad pinch, or +/- to zoom. Keys 1–6 pick towers, Space sends round, X cycles speed, U upgrades.'}
            </p>
          </div>

          <div className="w-full grid grid-cols-2 gap-2.5">
            <GameButton
              variant="sky"
              size="md"
              title="Restart the 5-step interactive guided tutorial"
              onClick={onRestartTutorial}
            >
              <RotateCw size={16} />
              <span>Tutorial</span>
            </GameButton>
            <GameButton
              variant="gold"
              size="md"
              autoFocus
              title="Close How to Play"
              onClick={onClose}
            >
              <CloseCrossIcon size={16} />
              <span>Close</span>
            </GameButton>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Stage outcome overlays: Level Complete, Victory, and Game Over. */
export function StageOutcomeOverlays({
  status,
  hideForUpgrades,
  isDailyMode,
  score,
  wave,
  totalWaves,
  isEndless,
  starGems,
  lastStageReward,
  runStats,
  onNextStoryHouse,
  onContinueEndless,
  onOpenUpgrades,
  onPlayAgain,
  onTryAgain,
  onQuitToMenu,
}: {
  status: string
  hideForUpgrades: boolean
  isDailyMode: boolean
  score: number
  wave: number
  totalWaves: number
  isEndless: boolean
  starGems: number
  lastStageReward: StageWinReward | null
  runStats: RunStatsSummary
  onNextStoryHouse: () => void
  onContinueEndless: () => void
  onOpenUpgrades: () => void
  onPlayAgain: () => void
  onTryAgain: () => void
  onQuitToMenu: () => void
}) {
  if (status === 'LEVEL_COMPLETE' && !hideForUpgrades) {
    return (
      <MenuOverlay tone="victory" zIndex={40}>
        <div
          className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border-2 border-[#52bfa4]/65 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-center"
          style={{
            ...GAME_PANEL_STYLE,
            backgroundImage:
              'linear-gradient(180deg, rgba(16, 40, 36, 0.97) 0%, rgba(9, 20, 19, 0.99) 100%)',
          }}
        >
          <OrnamentalCorners color="#52bfa4" />
          <div className="[@media(max-height:450px)]:hidden">
            <HouseProtectedShield size={54} />
          </div>
          <h2
            className="text-3xl [@media(max-height:450px)]:text-2xl font-black text-[#8fe0cb] tracking-[0.04em]"
            style={{ fontFamily: THEME.displayFont }}
          >
            Sanctuary Safe!
          </h2>
          <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
            <BrassDivider color="#52bfa4" />
          </div>
          <div className="flex items-center justify-center gap-2">
            {[1, 2, 3].map((sIdx) => (
              <MasteryStarIcon
                key={sIdx}
                filled={sIdx <= (lastStageReward?.stars ?? 3)}
                size={34}
              />
            ))}
          </div>
          <div
            className="ghd-chip h-[30px] px-3.5 rounded-lg border border-[#52bfa4]/40 flex items-center justify-center gap-3 text-sm text-[#e8f5f0] font-bold leading-none tabular-nums"
            style={{ ...VICTORIAN_CHIP_STYLE, fontFamily: THEME.displayFont }}
          >
            <span
              className="inline-flex items-center justify-center gap-1.5 leading-none"
              title="Run Score"
            >
              <Trophy size={14} className="text-[#d4af37]" />
              <span className="ghd-opt-text">{formatNumber(score)}</span>
            </span>
            <span className="w-px h-3.5 bg-[#52bfa4]/35 shrink-0" />
            <span
              className="inline-flex items-center justify-center gap-1 leading-none text-[#c8e0f0]"
              title="Star Gems earned"
            >
              <StarGemIcon size={14} />
              <span className="ghd-opt-text">
                {formatSignedNumber(lastStageReward?.gemsEarned ?? 20)}
              </span>
            </span>
          </div>
          <PostMatchStatsGrid runStats={runStats} />
          <div className="w-full flex flex-col gap-2.5">
            <GameButton
              variant="emerald"
              size="lg"
              rivets
              autoFocus
              title="Advance to the next sanctuary estate in the campaign"
              onClick={onNextStoryHouse}
              className="w-full"
            >
              <Play size={20} />
              <span>NEXT SANCTUARY</span>
            </GameButton>
            <div className="w-full grid grid-cols-2 gap-2.5">
              <GameButton
                variant="sky"
                size="md"
                title="Keep defending this sanctuary into infinite Endless rounds"
                onClick={onContinueEndless}
              >
                <InfinityBadgeIcon size={18} color="#e0f2fe" />
                <span>Endless</span>
              </GameButton>
              <GameButton
                variant="ironBrass"
                size="md"
                title="Preview your 3D Sanctuary & spend Star Gems on Sanctuary Upgrades"
                onClick={onOpenUpgrades}
              >
                <Home size={16} className="text-amber-300" />
                <span>Upgrades ({formatNumber(starGems)})</span>
              </GameButton>
            </div>
          </div>
        </div>
      </MenuOverlay>
    )
  }

  if (status === 'VICTORY') {
    return (
      <MenuOverlay tone="victory" zIndex={40}>
        <div
          className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border-2 border-[#d4af37]/75 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-center"
          style={{
            ...GAME_PANEL_STYLE,
            backgroundImage:
              'linear-gradient(180deg, rgba(22, 40, 35, 0.97) 0%, rgba(12, 18, 17, 0.99) 100%)',
          }}
        >
          <OrnamentalCorners color="#d4af37" />
          <div className="[@media(max-height:450px)]:hidden">
            <VictoryTrophyCrest size={58} />
          </div>
          <h2
            className="text-3xl [@media(max-height:450px)]:text-2xl font-black text-[#e8cf8a] tracking-[0.04em]"
            style={{ fontFamily: THEME.displayFont }}
          >
            {isDailyMode ? 'Daily Challenge Won!' : 'All Sanctuaries Safe!'}
          </h2>
          <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
            <BrassDivider color="#d4af37" />
          </div>
          <div className="flex items-center justify-center gap-2">
            {[1, 2, 3].map((sIdx) => (
              <MasteryStarIcon
                key={sIdx}
                filled={sIdx <= (lastStageReward?.stars ?? 3)}
                size={36}
              />
            ))}
          </div>
          <div
            className="ghd-chip h-[30px] px-3.5 rounded-lg border border-[#d4af37]/45 flex items-center justify-center gap-3 text-sm text-[#e8f5f0] font-bold leading-none tabular-nums"
            style={{ ...VICTORIAN_CHIP_STYLE, fontFamily: THEME.displayFont }}
          >
            <span
              className="inline-flex items-center justify-center gap-1.5 leading-none"
              title="Final Score"
            >
              <Trophy size={14} className="text-[#d4af37]" />
              <span className="ghd-opt-text">{formatNumber(score)}</span>
            </span>
            <span className="w-px h-3.5 bg-[#d4af37]/35 shrink-0" />
            <span
              className="inline-flex items-center justify-center gap-1 leading-none text-[#c8e0f0]"
              title="Star Gems earned"
            >
              <StarGemIcon size={14} />
              <span className="ghd-opt-text">
                {formatSignedNumber(lastStageReward?.gemsEarned ?? 30)}
              </span>
            </span>
          </div>
          <PostMatchStatsGrid runStats={runStats} />
          <div className="w-full flex flex-col gap-2.5">
            <GameButton
              variant="sky"
              size="lg"
              rivets
              autoFocus
              title="Continue into infinite Endless Freeplay with all current towers"
              onClick={onContinueEndless}
              className="w-full"
            >
              <InfinityBadgeIcon size={22} color="#e0f2fe" />
              <span>KEEP PLAYING ENDLESS</span>
            </GameButton>
            <div className="w-full grid grid-cols-2 gap-2.5">
              <GameButton
                variant="gold"
                size="md"
                title="Start a fresh campaign run from Estate #1"
                onClick={onPlayAgain}
              >
                <RotateCw size={17} />
                <span>Play Again</span>
              </GameButton>
              <GameButton
                variant="ironBrass"
                size="md"
                title="Return to the main Estate Hub"
                onClick={onQuitToMenu}
              >
                <Home size={17} className="text-amber-300" />
                <span>Main Menu</span>
              </GameButton>
            </div>
          </div>
        </div>
      </MenuOverlay>
    )
  }

  if (status === 'GAME_OVER') {
    return (
      <MenuOverlay tone="danger" zIndex={40}>
        <div
          className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border-2 border-[#c9546b]/70 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-center"
          style={{
            ...GAME_PANEL_STYLE,
            backgroundImage:
              'linear-gradient(180deg, rgba(46, 15, 24, 0.97) 0%, rgba(20, 7, 12, 0.99) 100%)',
          }}
        >
          <OrnamentalCorners color="#c9546b" />
          <div className="[@media(max-height:450px)]:hidden">
            <DefeatLanternCrest size={54} />
          </div>
          <h2
            className="text-3xl [@media(max-height:450px)]:text-2xl font-black text-[#e898a7] tracking-[0.04em]"
            style={{ fontFamily: THEME.displayFont }}
          >
            Sanctuary Breached!
          </h2>
          <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
            <BrassDivider color="#c9546b" />
          </div>
          <div
            className="ghd-chip h-[30px] px-3.5 rounded-lg border border-[#c9546b]/45 flex items-center justify-center gap-3 text-sm text-[#f7dce1] font-bold leading-none tabular-nums"
            style={{ ...VICTORIAN_CHIP_STYLE, fontFamily: THEME.displayFont }}
          >
            <span
              className="inline-flex items-center justify-center gap-1.5 leading-none"
              title="Final Score"
            >
              <Trophy size={14} className="text-[#d4af37]" />
              <span className="ghd-opt-text">{formatNumber(score)}</span>
            </span>
            <span className="w-px h-3.5 bg-[#c9546b]/35 shrink-0" />
            <span className="ghd-opt-text">
              Rd {formatNumber(wave)}
              {isEndless ? ' (Endless)' : `/${formatNumber(totalWaves)}`}
            </span>
          </div>
          <PostMatchStatsGrid runStats={runStats} labelColor="#c99aa3" />
          <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2.5">
            <GameButton
              variant="crimson"
              size="lg"
              rivets
              autoFocus
              title="Retry defending this sanctuary from Round 1"
              onClick={onTryAgain}
              className="w-full"
            >
              <RotateCw size={20} />
              <span>TRY AGAIN</span>
            </GameButton>
            <GameButton
              variant="ironBrass"
              size="md"
              title="Return to the main Estate Hub"
              onClick={onQuitToMenu}
              className="w-full"
            >
              <Home size={18} className="text-amber-300" />
              <span>Main Menu</span>
            </GameButton>
          </div>
        </div>
      </MenuOverlay>
    )
  }

  return null
}
