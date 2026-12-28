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
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { SiegeController } from '../platform/useSpiritSiegeController.ts'
import { GameButton, StackBtn } from './chrome/GameButton.tsx'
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
import { OfferCard } from './OfferCard.tsx'

const STAR_INDICES = [1, 2, 3] as const
const clickFeedback = () => {
  gameAudio.playCrispClick()
  haptics.tap()
}

function StartHeaderBar({ c }: { c: SiegeController }) {
  const { achievementCounts, claimableAchievements, setActiveSubModal, setIsHowToPlayOpen } = c
  const m = c.save.meta
  const hasClaim = claimableAchievements > 0
  const buttons = [
    [
      'House',
      'ironBrass',
      'House Upgrades — inspect your 3D house up close & spend Star Gems on permanent visual upgrades',
      <Home key="h" size={18} className="text-amber-300" />,
      () => setActiveSubModal('upgrades'),
    ],
    [
      'Challenges',
      hasClaim ? 'emerald' : 'ironBrass',
      'Challenges — complete 30 achievements to earn Star Gems',
      <Trophy key="g" size={18} className={hasClaim ? 'text-[#fef08a]' : 'text-emerald-300'} />,
      () => setActiveSubModal('goals'),
      hasClaim ? undefined : 'rgba(52,211,153,0.58)',
      hasClaim ? (
        <span
          key="b"
          className="px-1 py-[1px] rounded bg-[#072620]/95 border border-[#7ee6cc]/70 text-[8.5px] md:text-[10.5px] font-extrabold text-[#fef08a] leading-none tabular-nums"
        >
          {formatNumber(claimableAchievements)}
        </span>
      ) : undefined,
    ],
    [
      'Guide',
      'ironBrass',
      'Spectral Compendium — inspect all 14 paranormal ghost classes, immunities, and tower combos',
      <Activity key="c" size={18} className="text-sky-300" />,
      () => setActiveSubModal('guide'),
      'rgba(56,189,248,0.55)',
    ],
    [
      'Help',
      'iron',
      'How to Play — controls, tower combos & replay interactive tutorial',
      <Info key="i" size={18} className="text-amber-200" />,
      () => setIsHowToPlayOpen(true),
    ],
  ] as const

  return (
    <div className="ss-safe-t12 ss-safe-x12 pointer-events-auto w-full max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
      <GameTitleCrestBanner
        title={getConfig('title')}
        starGems={m.starGems}
        achievementsUnlocked={achievementCounts.unlocked}
        achievementsTotal={achievementCounts.total}
        bestEndlessRound={m.bestEndlessRound}
        centuryUnlocked={m.centuryUnlocked}
      />
      <div className="grid grid-cols-4 sm:flex items-center gap-1.5 w-full sm:w-auto">
        {buttons.map(([label, variant, title, icon, onClick, accentBorder, badge]) => (
          <StackBtn
            ui
            key={label}
            variant={variant}
            size="sm"
            rivets={false}
            badge={badge}
            accentBorder={accentBorder}
            title={title}
            onClick={() => {
              clickFeedback()
              onClick()
            }}
            className="h-[48px] sm:w-[84px] md:w-[94px] md:h-[52px] px-1.5"
            icon={icon}
            label={label}
          />
        ))}
      </div>
    </div>
  )
}

function StartMapCard({ c }: { c: SiegeController }) {
  const { selectedStartLevel, selectedStartMap } = c
  const tierSpec = MAP_TIER_SPECS[selectedStartMap.tier]
  return (
    <div className="flex items-center gap-2.5 flex-1 min-w-0">
      <button
        type="button"
        onClick={() => {
          clickFeedback()
          c.setActiveSubModal('maps')
        }}
        className="ss-tower-card cursor-pointer shrink-0 w-[110px] sm:w-[132px] rounded-[9px] overflow-hidden border-2 border-[#c9a24b]/65 hover:border-[#f5e4b3] transition-all"
        style={{ boxShadow: '0 3px 0 #07050a, 0 8px 18px rgba(0,0,0,0.68)' }}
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
            className="ss-ui shrink-0 inline-flex items-center justify-center h-[20px] md:h-[24px] px-2 rounded-[5px] text-[10px] md:text-xs font-bold uppercase tracking-[0.04em] leading-none border bg-[#120d1a]"
            style={{ borderColor: `${tierSpec.color}88`, color: tierSpec.color }}
          >
            {tierSpec.label}
          </span>
          <span className="ss-ui text-xs md:text-sm font-semibold text-[#dfd2b4] leading-none">
            {BIOME_PALETTES[selectedStartMap.biome].name}
          </span>
          <div className="flex items-center gap-0.5 ml-auto shrink-0">
            {STAR_INDICES.map((sIdx) => (
              <MasteryStarIcon
                key={sIdx}
                filled={sIdx <= (c.save.meta.houseStars[selectedStartMap.level] ?? 0)}
                size={12}
              />
            ))}
          </div>
        </div>
        <div className="ss-disp font-bold text-sm sm:text-base md:text-lg text-[#fff7e2] mt-1 leading-tight tracking-[0.02em]">
          #{selectedStartMap.level} {selectedStartMap.name}
        </div>
        <div className="[@media(max-height:450px)]:hidden text-[12.5px] md:text-sm text-[#dcd0b6] leading-snug mt-0.5">
          {selectedStartMap.tacticalNote}
        </div>
        <div className="flex items-center gap-1.5 mt-1.5">
          {([-1, 1] as const).map((delta) => {
            const target =
              delta < 0
                ? ((selectedStartLevel - 2 + TOTAL_STORY_LEVELS) % TOTAL_STORY_LEVELS) + 1
                : (selectedStartLevel % TOTAL_STORY_LEVELS) + 1
            return (
              <GameButton
                key={delta}
                variant="iron"
                size="xs"
                title={delta < 0 ? 'Previous Estate Map' : 'Next Estate Map'}
                onClick={() => {
                  clickFeedback()
                  c.selectMapLevel(target)
                }}
                className="h-[28px] w-[32px] px-0"
              >
                <ChevronNavIcon dir={delta < 0 ? 'left' : 'right'} size={15} />
              </GameButton>
            )
          })}
          <GameButton
            variant="ironBrass"
            size="xs"
            title={`Open the Estate Atlas to browse all ${TOTAL_STORY_LEVELS} handcrafted maps`}
            onClick={() => {
              clickFeedback()
              c.setActiveSubModal('maps')
            }}
            className="h-[28px] px-2.5"
          >
            <AtlasMapIcon size={15} />
            <span>Atlas ({TOTAL_STORY_LEVELS})</span>
          </GameButton>
        </div>
      </div>
    </div>
  )
}

export function StartOverlay({ c }: { c: SiegeController }) {
  const { selectedStartMap, dailyCompletedToday, dailyTwist } = c
  const difficulty = c.save.meta.difficulty
  const launch = (lvl: number, daily: boolean, endless: boolean) => {
    gameAudio.playConfirmSelect()
    haptics.tap()
    c.startRun(lvl, 0, daily, endless)
  }
  return (
    <div
      className="absolute inset-0 z-40 pointer-events-none flex flex-col justify-between"
      data-overlay-container=""
      data-game-modal="true"
      style={{
        background:
          'linear-gradient(180deg, rgba(11,7,16,0.78) 0%, rgba(11,7,16,0.06) 28%, rgba(11,7,16,0.08) 62%, rgba(11,7,16,0.9) 100%)',
      }}
    >
      <StartHeaderBar c={c} />
      <div className="ss-safe-b12 ss-safe-x12 pointer-events-auto w-full max-w-4xl mx-auto">
        <OfferCard c={c} />
        <div
          className="relative w-full max-h-[calc(100dvh-96px)] overflow-y-auto backdrop-blur-xl border-2 border-[#c9a24b]/55 rounded-xl p-3 sm:p-4 [@media(max-height:450px)]:p-2.5 flex flex-col md:flex-row items-stretch md:items-center gap-3 [@media(max-height:450px)]:gap-2"
          style={GAME_PANEL_STYLE}
        >
          <OrnamentalCorners color="#d4af37" />
          <StartMapCard c={c} />
          <div className="w-full md:w-[324px] shrink-0 flex flex-col gap-2">
            <div
              className="w-full p-1 rounded-[9px] bg-[#08060c] border border-[#c9a24b]/35 grid grid-cols-3 gap-1"
              style={{ boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.9)' }}
            >
              {DIFFICULTY_ORDER.map((did) => {
                const [dSpec, active] = [DIFFICULTY_SPECS[did], difficulty === did]
                return (
                  <button
                    key={did}
                    type="button"
                    title={`${dSpec.label} Mode: ${Math.round(getConfig('startingHouseHealth') * dSpec.houseHpScale)} House HP, ${dSpec.scoreMult}x Score & ${dSpec.gemMult}x Star Gems`}
                    onClick={() => {
                      clickFeedback()
                      c.updateSave((prev) => ({
                        ...prev,
                        meta: { ...prev.meta, difficulty: did },
                      }))
                    }}
                    className={`ss-ui cursor-pointer h-[32px] md:h-[36px] px-1.5 rounded-[6px] border-2 inline-flex items-center justify-center text-[11px] md:text-[13px] font-bold tracking-[0.03em] uppercase leading-none transition-colors ${active ? '' : 'text-[#d9cba8] hover:text-[#ffffff] border-transparent'}`}
                    style={
                      active
                        ? {
                            backgroundImage: 'linear-gradient(180deg, #35273e 0%, #1a1222 100%)',
                            borderColor: dSpec.accentColor,
                            color: '#ffffff',
                            boxShadow: `inset 0 1px 0 rgba(255,248,224,0.28), 0 2px 0 #060409, 0 0 12px ${dSpec.accentColor}48`,
                          }
                        : undefined
                    }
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
                onClick={c.initGame}
                data-testid="start-button"
                className="flex-1 h-[54px] [@media(max-height:450px)]:h-[46px] px-3 sm:px-5"
              >
                <Play size={21} />
                <span className="text-sm sm:text-base">PLAY</span>
              </GameButton>
              <StackBtn
                ui
                variant="sky"
                size="md"
                onClick={() => launch(c.selectedStartLevel, false, true)}
                className="h-[54px] [@media(max-height:450px)]:h-[46px] w-[72px] px-1.5"
                title={`Endless Freeplay on #${selectedStartMap.level} ${selectedStartMap.name} — survive infinite escalating waves`}
                icon={<InfinityBadgeIcon size={22} color="#f7fbff" />}
                label="Endless"
                iconClass="h-[22px]"
              />
              <StackBtn
                ui
                variant="amethyst"
                size="md"
                badge={dailyCompletedToday ? <CheckSealIcon size={12} /> : undefined}
                accentBorder="rgba(251,191,36,0.75)"
                onClick={() => launch(c.dailyInfo.mapLevel, true, false)}
                className="h-[54px] [@media(max-height:450px)]:h-[46px] w-[72px] px-1.5"
                title={`Today's Daily Challenge: ${DAILY_TWISTS[dailyTwist].name} — bonus Star Gems & Streak progress`}
                icon={<Zap size={19} className="text-amber-300" />}
                label="Daily"
                iconClass="h-[22px]"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
