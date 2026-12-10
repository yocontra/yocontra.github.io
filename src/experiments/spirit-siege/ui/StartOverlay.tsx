import { Activity, Home, Info, Play, Trophy, Zap } from 'lucide-react'
import { formatNumber } from '../../shared/utils/format.ts'
import { BIOME_PALETTES, MAP_TIER_SPECS } from '../config/biomes.ts'
import { DAILY_TWISTS } from '../config/progression.ts'
import {
  DIFFICULTY_ORDER,
  DIFFICULTY_SPECS,
  getConfig,
  STORY_CAMPAIGN_ROUNDS,
  TOTAL_STORY_LEVELS,
} from '../config/rules.ts'
import { THEME } from '../config/theme.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { ActiveSubModal, DailyTwistId, DifficultyId, HouseMapDef } from '../types.ts'
import { GameButton } from './chrome/GameButton.tsx'
import { GAME_PANEL_STYLE } from './chrome/Styles.ts'
import { GameTitleCrestBanner } from './chrome/TitleCrest.tsx'
import { OrnamentalCorners } from './icons/CrestIcons.tsx'
import {
  AtlasMapIcon,
  CheckSealIcon,
  ChevronNavIcon,
  InfinityBadgeIcon,
  MasteryStarIcon,
} from './icons/HudActionIcons.tsx'
import { MapPreviewThumb } from './icons/MapThumb.tsx'

export interface StartOverlayProps {
  readonly starGems: number
  readonly dailyStreak: number
  readonly bestEndlessRound: number
  readonly centuryUnlocked: boolean
  readonly claimableGoalsCount: number
  readonly selectedStartLevel: number
  readonly selectedStartMap: HouseMapDef
  readonly houseStars: Record<number, number>
  readonly difficulty: DifficultyId
  readonly dailyCompletedToday: boolean
  readonly dailyTwist: DailyTwistId
  readonly onSelectMapLevel: (level: number) => void
  readonly onSetDifficulty: (difficulty: DifficultyId) => void
  readonly onOpenSubModal: (modal: ActiveSubModal) => void
  readonly onOpenHowToPlay: () => void
  readonly onStartCampaign: () => void
  readonly onStartEndless: () => void
  readonly onStartDaily: () => void
}

const STAR_INDICES = [1, 2, 3] as const

function StartHeaderBar({
  starGems,
  dailyStreak,
  bestEndlessRound,
  centuryUnlocked,
  claimableGoalsCount,
  onOpenSubModal,
  onOpenHowToPlay,
}: Pick<
  StartOverlayProps,
  | 'starGems'
  | 'dailyStreak'
  | 'bestEndlessRound'
  | 'centuryUnlocked'
  | 'claimableGoalsCount'
  | 'onOpenSubModal'
  | 'onOpenHowToPlay'
>) {
  return (
    <div
      className="pointer-events-auto w-full max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2"
      style={{
        paddingTop: 'max(12px, var(--game-safe-top, env(safe-area-inset-top, 0px)))',
        paddingLeft: 'max(12px, var(--game-safe-left, env(safe-area-inset-left, 0px)))',
        paddingRight: 'max(12px, var(--game-safe-right, env(safe-area-inset-right, 0px)))',
      }}
    >
      <GameTitleCrestBanner
        title={getConfig('title')}
        starGems={starGems}
        dailyStreak={dailyStreak}
        bestEndlessRound={bestEndlessRound}
        centuryUnlocked={centuryUnlocked}
      />

      <div className="grid grid-cols-4 sm:flex items-center gap-1.5 w-full sm:w-auto">
        <GameButton
          variant="ironBrass"
          size="sm"
          rivets={false}
          style={{ fontFamily: THEME.uiFont }}
          title="Sanctuary Upgrades — inspect your 3D manor up close & spend Star Gems on permanent visual upgrades"
          onClick={() => {
            gameAudio.playCrispClick()
            haptics.tap()
            onOpenSubModal('upgrades')
          }}
          className="h-[48px] sm:w-[76px] px-1.5"
        >
          <div className="flex flex-col items-center justify-center gap-1 leading-none">
            <span className="h-[18px] flex items-center justify-center">
              <Home size={18} className="text-amber-300" />
            </span>
            <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">
              Sanctuary
            </span>
          </div>
        </GameButton>
        <GameButton
          variant={claimableGoalsCount > 0 ? 'emerald' : 'ironBrass'}
          size="sm"
          rivets={false}
          style={{ fontFamily: THEME.uiFont }}
          badge={
            claimableGoalsCount > 0 ? (
              <span className="px-1 py-[1px] rounded bg-[#072620]/95 border border-[#7ee6cc]/70 text-[8.5px] font-extrabold text-[#fef08a] leading-none tabular-nums">
                {formatNumber(claimableGoalsCount)}
              </span>
            ) : undefined
          }
          title="Daily Contracts & 7-Night Vigil Streak — complete tasks to earn Star Gems"
          accentBorder={claimableGoalsCount > 0 ? undefined : 'rgba(52,211,153,0.58)'}
          onClick={() => {
            gameAudio.playCrispClick()
            haptics.tap()
            onOpenSubModal('goals')
          }}
          className="h-[48px] sm:w-[76px] px-1.5"
        >
          <div className="flex flex-col items-center justify-center gap-1 leading-none">
            <span className="h-[18px] flex items-center justify-center">
              <Trophy
                size={18}
                className={claimableGoalsCount > 0 ? 'text-[#fef08a]' : 'text-emerald-300'}
              />
            </span>
            <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">Goals</span>
          </div>
        </GameButton>
        <GameButton
          variant="ironBrass"
          size="sm"
          rivets={false}
          style={{ fontFamily: THEME.uiFont }}
          title="Spectral Compendium — inspect all 14 paranormal ghost classes, immunities, and tower combos"
          accentBorder="rgba(56,189,248,0.55)"
          onClick={() => {
            gameAudio.playCrispClick()
            haptics.tap()
            onOpenSubModal('guide')
          }}
          className="h-[48px] sm:w-[76px] px-1.5"
        >
          <div className="flex flex-col items-center justify-center gap-1 leading-none">
            <span className="h-[18px] flex items-center justify-center">
              <Activity size={18} className="text-sky-300" />
            </span>
            <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">Guide</span>
          </div>
        </GameButton>
        <GameButton
          variant="iron"
          size="sm"
          rivets={false}
          style={{ fontFamily: THEME.uiFont }}
          title="How to Play — controls, tower combos & replay interactive tutorial"
          onClick={() => {
            gameAudio.playCrispClick()
            haptics.tap()
            onOpenHowToPlay()
          }}
          className="h-[48px] sm:w-[76px] px-1.5"
        >
          <div className="flex flex-col items-center justify-center gap-1 leading-none">
            <span className="h-[18px] flex items-center justify-center">
              <Info size={18} className="text-amber-200" />
            </span>
            <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">Help</span>
          </div>
        </GameButton>
      </div>
    </div>
  )
}

function StartMapCard({
  selectedStartLevel,
  selectedStartMap,
  houseStars,
  onSelectMapLevel,
  onOpenSubModal,
}: Pick<
  StartOverlayProps,
  'selectedStartLevel' | 'selectedStartMap' | 'houseStars' | 'onSelectMapLevel' | 'onOpenSubModal'
>) {
  const selectedTierSpec = MAP_TIER_SPECS[selectedStartMap.tier]
  const selectedBiomeSpec = BIOME_PALETTES[selectedStartMap.biome]
  return (
    <div className="flex items-center gap-2.5 flex-1 min-w-0">
      <button
        type="button"
        onClick={() => {
          gameAudio.playCrispClick()
          haptics.tap()
          onOpenSubModal('maps')
        }}
        className="ss-tower-card cursor-pointer shrink-0 w-[110px] sm:w-[132px] rounded-[9px] overflow-hidden border-2 border-[#c9a24b]/65 hover:border-[#f5e4b3] transition-all"
        style={{
          boxShadow: '0 3px 0 #07050a, 0 8px 18px rgba(0,0,0,0.68)',
        }}
        title={`Browse all ${TOTAL_STORY_LEVELS} maps`}
      >
        <MapPreviewThumb
          map={selectedStartMap}
          className="w-full h-[80px] sm:h-[90px] [@media(max-height:450px)]:h-[66px]"
        />
      </button>
      <div className="min-w-0 flex-1 flex flex-col justify-center">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <span
            className="shrink-0 inline-flex items-center justify-center h-[20px] px-2 rounded-[5px] text-[10px] font-bold uppercase tracking-[0.04em] leading-none border"
            style={{
              fontFamily: THEME.uiFont,
              backgroundColor: '#120d1a',
              borderColor: `${selectedTierSpec.color}88`,
              color: selectedTierSpec.color,
            }}
          >
            {selectedTierSpec.label}
          </span>
          <span
            className="text-xs font-semibold text-[#dfd2b4] leading-none"
            style={{ fontFamily: THEME.uiFont }}
          >
            {selectedBiomeSpec.name}
          </span>
          <div className="flex items-center gap-0.5 ml-auto shrink-0">
            {STAR_INDICES.map((sIdx) => (
              <MasteryStarIcon
                key={sIdx}
                filled={sIdx <= (houseStars[selectedStartMap.level] ?? 0)}
                size={12}
              />
            ))}
          </div>
        </div>
        <div
          className="font-bold text-sm sm:text-base text-[#fff7e2] mt-1 leading-tight tracking-[0.02em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          #{selectedStartMap.level} {selectedStartMap.name}
        </div>
        <div className="[@media(max-height:450px)]:hidden text-[12.5px] text-[#dcd0b6] leading-snug mt-0.5">
          {selectedStartMap.tacticalNote}
        </div>
        <div className="flex items-center gap-1.5 mt-1.5">
          <GameButton
            variant="iron"
            size="xs"
            rivets={false}
            title="Previous Estate Map"
            onClick={() => {
              gameAudio.playCrispClick()
              haptics.tap()
              onSelectMapLevel(
                selectedStartLevel <= 1 ? TOTAL_STORY_LEVELS : selectedStartLevel - 1,
              )
            }}
            className="h-[28px] w-[32px] px-0"
          >
            <ChevronNavIcon dir="left" size={15} />
          </GameButton>
          <GameButton
            variant="ironBrass"
            size="xs"
            rivets={false}
            title={`Open the Estate Atlas to browse all ${TOTAL_STORY_LEVELS} handcrafted maps`}
            onClick={() => {
              gameAudio.playCrispClick()
              haptics.tap()
              onOpenSubModal('maps')
            }}
            className="h-[28px] px-2.5"
          >
            <AtlasMapIcon size={15} />
            <span>Atlas ({TOTAL_STORY_LEVELS})</span>
          </GameButton>
          <GameButton
            variant="iron"
            size="xs"
            rivets={false}
            title="Next Estate Map"
            onClick={() => {
              gameAudio.playCrispClick()
              haptics.tap()
              onSelectMapLevel(
                selectedStartLevel >= TOTAL_STORY_LEVELS ? 1 : selectedStartLevel + 1,
              )
            }}
            className="h-[28px] w-[32px] px-0"
          >
            <ChevronNavIcon dir="right" size={15} />
          </GameButton>
        </div>
      </div>
    </div>
  )
}

/** Full-bleed start screen header crest + floating tactical command dock. */
export function StartOverlay(props: StartOverlayProps) {
  const { selectedStartMap, difficulty, dailyCompletedToday, dailyTwist } = props
  return (
    <div
      className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between"
      data-game-modal="true"
      style={{
        background:
          'linear-gradient(180deg, rgba(11,7,16,0.78) 0%, rgba(11,7,16,0.06) 28%, rgba(11,7,16,0.08) 62%, rgba(11,7,16,0.9) 100%)',
      }}
    >
      <StartHeaderBar
        starGems={props.starGems}
        dailyStreak={props.dailyStreak}
        bestEndlessRound={props.bestEndlessRound}
        centuryUnlocked={props.centuryUnlocked}
        claimableGoalsCount={props.claimableGoalsCount}
        onOpenSubModal={props.onOpenSubModal}
        onOpenHowToPlay={props.onOpenHowToPlay}
      />

      <div
        className="pointer-events-auto w-full max-w-4xl mx-auto"
        style={{
          paddingBottom: 'calc(12px + var(--game-safe-bottom, env(safe-area-inset-bottom, 0px)))',
          paddingLeft: 'max(12px, var(--game-safe-left, env(safe-area-inset-left, 0px)))',
          paddingRight: 'max(12px, var(--game-safe-right, env(safe-area-inset-right, 0px)))',
        }}
      >
        <div
          className="relative w-full max-h-[calc(100dvh-96px)] overflow-y-auto backdrop-blur-xl border-2 border-[#c9a24b]/55 rounded-xl p-3 sm:p-4 [@media(max-height:450px)]:p-2.5 flex flex-col md:flex-row items-stretch md:items-center gap-3 [@media(max-height:450px)]:gap-2"
          style={GAME_PANEL_STYLE}
        >
          <OrnamentalCorners color="#d4af37" />
          <StartMapCard
            selectedStartLevel={props.selectedStartLevel}
            selectedStartMap={selectedStartMap}
            houseStars={props.houseStars}
            onSelectMapLevel={props.onSelectMapLevel}
            onOpenSubModal={props.onOpenSubModal}
          />

          <div className="w-full md:w-[324px] shrink-0 flex flex-col gap-2">
            <div
              className="w-full p-1 rounded-[9px] bg-[#08060c] border border-[#c9a24b]/35 grid grid-cols-3 gap-1"
              style={{ boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.9)' }}
            >
              {DIFFICULTY_ORDER.map((did) => {
                const dSpec = DIFFICULTY_SPECS[did]
                const active = difficulty === did
                return (
                  <button
                    key={did}
                    type="button"
                    title={`${dSpec.label} Mode: ${Math.round(getConfig('startingHouseHealth') * dSpec.houseHpScale)} Sanctuary HP, ${dSpec.scoreMult}x Score & ${dSpec.gemMult}x Star Gems`}
                    onClick={() => {
                      gameAudio.playCrispClick()
                      haptics.tap()
                      props.onSetDifficulty(did)
                    }}
                    className={`cursor-pointer h-[32px] px-1.5 rounded-[6px] border-2 inline-flex items-center justify-center text-[11px] font-bold tracking-[0.03em] uppercase leading-none transition-colors ${
                      active ? '' : 'text-[#d9cba8] hover:text-[#ffffff] border-transparent'
                    }`}
                    style={{
                      fontFamily: THEME.uiFont,
                      ...(active
                        ? {
                            backgroundImage: 'linear-gradient(180deg, #35273e 0%, #1a1222 100%)',
                            borderColor: dSpec.accentColor,
                            color: '#ffffff',
                            boxShadow: `inset 0 1px 0 rgba(255,248,224,0.28), 0 2px 0 #060409, 0 0 12px ${dSpec.accentColor}48`,
                          }
                        : {}),
                    }}
                  >
                    <span>{dSpec.label}</span>
                  </button>
                )
              })}
            </div>

            <div className="flex items-stretch gap-1.5 sm:gap-2">
              <GameButton
                variant="gold"
                size="lg"
                rivets
                title={`Start ${STORY_CAMPAIGN_ROUNDS}-Round Campaign on #${selectedStartMap.level} ${selectedStartMap.name}`}
                onClick={props.onStartCampaign}
                data-testid="start-button"
                className="flex-1 h-[54px] [@media(max-height:450px)]:h-[46px] px-3 sm:px-5"
              >
                <Play size={21} />
                <span className="text-sm sm:text-base">PLAY</span>
              </GameButton>
              <GameButton
                variant="sky"
                size="md"
                rivets={false}
                style={{ fontFamily: THEME.uiFont }}
                onClick={props.onStartEndless}
                className="h-[54px] [@media(max-height:450px)]:h-[46px] w-[72px] px-1.5"
                title={`Endless Freeplay on #${selectedStartMap.level} ${selectedStartMap.name} — survive infinite escalating waves`}
              >
                <div className="flex flex-col items-center justify-center gap-1 leading-none">
                  <span className="h-[22px] flex items-center justify-center">
                    <InfinityBadgeIcon size={22} color="#f7fbff" />
                  </span>
                  <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">
                    Endless
                  </span>
                </div>
              </GameButton>
              <GameButton
                variant="amethyst"
                size="md"
                rivets={false}
                style={{ fontFamily: THEME.uiFont }}
                badge={dailyCompletedToday ? <CheckSealIcon size={12} /> : undefined}
                accentBorder="rgba(251,191,36,0.75)"
                onClick={props.onStartDaily}
                className="h-[54px] [@media(max-height:450px)]:h-[46px] w-[72px] px-1.5"
                title={`Today's Daily Challenge: ${DAILY_TWISTS[dailyTwist].name} — bonus Star Gems & Streak progress`}
              >
                <div className="flex flex-col items-center justify-center gap-1 leading-none">
                  <span className="h-[22px] flex items-center justify-center">
                    <Zap size={19} className="text-amber-300" />
                  </span>
                  <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">
                    Daily
                  </span>
                </div>
              </GameButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
