import { Home, Play, RotateCw, Trophy } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { formatNumber, formatSignedNumber } from '../../../shared/utils/format.ts'
import { TOTAL_STORY_LEVELS } from '../../config/rules.ts'
import { gameAudio } from '../../platform/audio.ts'
import { haptics } from '../../platform/haptics.ts'
import type { SiegeController } from '../../platform/useSpiritSiegeController.ts'
import type { RunStatsSummary } from '../../types.ts'
import { GameButton, type GameButtonVariant } from '../chrome/GameButton.tsx'
import { ModalShell } from '../chrome/ModalShell.tsx'
import {
  DefeatLanternCrest,
  HouseProtectedShield,
  VictoryTrophyCrest,
} from '../icons/CrestIcons.tsx'
import { InfinityBadgeIcon, MasteryStarIcon, StarGemIcon } from '../icons/HudActionIcons.tsx'
import { TowerArtIcon } from '../icons/TowerIcons.tsx'

function PostMatchStatsGrid({
  runStats,
  labelColor = '#b8a786',
}: {
  runStats: RunStatsSummary
  labelColor?: string
}) {
  const mvpBody = runStats.mvpTower ? (
    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#f0dba3]">
      <TowerArtIcon type={runStats.mvpTower.type} size={18} />
      <span>{formatNumber(runStats.mvpTower.pops)}</span>
    </span>
  ) : (
    <span className="text-xs font-bold text-[#7c6f59]">—</span>
  )
  const cells = [
    ['Stopped', formatNumber(runStats.ghostsStopped), 'text-sm text-[#f7ecd0]'],
    ['Combos', formatNumber(runStats.combosTriggered), 'text-sm text-[#8fe0cb]'],
    ['MVP', mvpBody, ''],
  ] as const
  return (
    <div className="[@media(max-height:450px)]:hidden w-full grid grid-cols-3 gap-1.5 text-center tabular-nums">
      {cells.map(([label, val, cls]) => (
        <div
          key={label}
          className="ss-card h-[56px] p-2 rounded-[8px] border flex flex-col items-center justify-center gap-1.5 leading-none"
        >
          <div
            className="ss-disp text-[10px] md:text-xs font-semibold uppercase tracking-wide leading-none"
            style={{ color: labelColor }}
          >
            {label}
          </div>
          <div
            className={`h-[18px] flex items-center justify-center font-bold leading-none ${cls}`}
          >
            {val}
          </div>
        </div>
      ))}
    </div>
  )
}

type BtnIcon = 'play' | 'inf18' | 'inf22' | 'home16' | 'home17' | 'home18' | 'rot17' | 'rot20'
type BtnTuple = readonly [GameButtonVariant, string, () => void, BtnIcon, string]

const btnIcon = (k: BtnIcon): ReactNode => {
  const sz = Number(k.slice(-2))
  if (k === 'play') {
    return <Play size={20} />
  }
  if (k[0] === 'i') {
    return <InfinityBadgeIcon size={sz} color="#e0f2fe" />
  }
  if (k[0] === 'r') {
    return <RotateCw size={sz} />
  }
  return <Home size={sz} className="text-amber-300" />
}

interface OutcomeCardProps {
  tone: 'victory' | 'danger'
  theme: readonly [string, string, string, string, string]
  title: string
  crest: ReactNode
  score: number
  rightChip: ReactNode
  runStats: RunStatsSummary
  stars?: number
  labelColor?: string
  primary: BtnTuple
  secondaries: readonly BtnTuple[]
}

const mkBtn = (
  [variant, title, onClick, icon, label]: BtnTuple,
  size: 'lg' | 'md',
  cls?: string,
) => (
  <GameButton
    key={label}
    variant={variant}
    size={size}
    rivets={size === 'lg'}
    title={title}
    onClick={onClick}
    className={cls}
  >
    {btnIcon(icon)}
    <span>{label}</span>
  </GameButton>
)

function OutcomeCard(p: OutcomeCardProps) {
  const [borderClass, bg, accent, titleClass, chipBorder] = p.theme
  const single = p.secondaries.length === 1
  const secBtns = p.secondaries.map((b) =>
    mkBtn(b, 'md', single ? 'w-full [@media(max-height:450px)]:h-[44px]' : undefined),
  )
  return (
    <ModalShell
      tone={p.tone}
      zIndex={40}
      accent={accent}
      borderClass={borderClass}
      title={p.title}
      titleClass={`text-3xl [@media(max-height:450px)]:text-2xl ${titleClass}`}
      panelClass="max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-center"
      panelStyle={{ backgroundImage: bg }}
      topSlot={<div className="[@media(max-height:450px)]:hidden">{p.crest}</div>}
    >
      {p.tone === 'victory' ? (
        <div className="flex items-center justify-center gap-2">
          {[1, 2, 3].map((s) => (
            <span key={s} className="ss-star-land" style={{ '--i': s } as CSSProperties}>
              <MasteryStarIcon filled={false} size={36} />
              {s <= (p.stars ?? 3) ? <MasteryStarIcon filled={true} size={36} /> : null}
            </span>
          ))}
        </div>
      ) : null}
      <div
        className={`ss-chip ss-chip-bg ss-disp h-[30px] px-3.5 rounded-lg border ${chipBorder} flex items-center justify-center gap-3 text-sm text-[#e8f5f0] font-bold leading-none tabular-nums`}
      >
        <span
          className="inline-flex items-center justify-center gap-1.5 leading-none"
          title={p.title === 'House Safe!' ? 'Run Score' : 'Final Score'}
        >
          <Trophy size={14} className="text-[#d4af37]" />
          <span className="ss-opt-text">{formatNumber(p.score)}</span>
        </span>
        <span className="w-px h-3.5 shrink-0" style={{ backgroundColor: `${accent}59` }} />
        {p.rightChip}
      </div>
      <PostMatchStatsGrid runStats={p.runStats} labelColor={p.labelColor} />
      <div
        className={
          single
            ? 'w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2.5'
            : 'w-full flex flex-col gap-2.5'
        }
      >
        {mkBtn(p.primary, 'lg', 'w-full')}
        {single ? secBtns : <div className="w-full grid grid-cols-2 gap-2.5">{secBtns}</div>}
      </div>
    </ModalShell>
  )
}

const gemChip = (gems: number) => (
  <span
    className="inline-flex items-center justify-center gap-1 leading-none text-[#c8e0f0]"
    title="Star Gems earned"
  >
    <StarGemIcon size={14} />
    <span className="ss-opt-text">{formatSignedNumber(gems)}</span>
  </span>
)

const THEMES = {
  safe: [
    'border-[#52bfa4]/65',
    'linear-gradient(180deg, rgba(16, 40, 36, 0.97) 0%, rgba(9, 20, 19, 0.99) 100%)',
    '#52bfa4',
    'text-[#8fe0cb]',
    'border-[#52bfa4]/40',
  ],
  victory: [
    'border-[#d4af37]/75',
    'linear-gradient(180deg, rgba(22, 40, 35, 0.97) 0%, rgba(12, 18, 17, 0.99) 100%)',
    '#d4af37',
    'text-[#e8cf8a]',
    'border-[#d4af37]/45',
  ],
  defeat: [
    'border-[#c9546b]/70',
    'linear-gradient(180deg, rgba(46, 15, 24, 0.97) 0%, rgba(20, 7, 12, 0.99) 100%)',
    '#c9546b',
    'text-[#e898a7]',
    'border-[#c9546b]/45',
  ],
} as const

export function StageOutcomeOverlays({ c }: { c: SiegeController }) {
  const { gameState, hud, lastStageReward, isDailyMode } = c
  const continueEndless = () => {
    c.flagsRef.current.won = false
    c.setGameState((prev) => ({ ...prev, status: 'PLAYING' }))
    c.gameApiRef.current?.enterEndlessMode()
  }
  const mainMenuBtn: BtnTuple = [
    'ironBrass',
    'Return to the main Estate Hub',
    c.quitToMainMenu,
    gameState.status === 'GAME_OVER' ? 'home18' : 'home17',
    'Main Menu',
  ]

  let spec: OutcomeCardProps | null = null
  if (gameState.status === 'LEVEL_COMPLETE' && c.activeSubModal !== 'upgrades') {
    spec = {
      tone: 'victory',
      theme: THEMES.safe,
      title: 'House Safe!',
      crest: <HouseProtectedShield size={54} />,
      score: gameState.score,
      stars: lastStageReward?.stars ?? 3,
      rightChip: gemChip(lastStageReward?.gemsEarned ?? 20),
      runStats: hud.runStats,
      primary: [
        'emerald',
        'Advance to the next house estate in the campaign',
        () => {
          const nextLvl = Math.min(TOTAL_STORY_LEVELS, c.gameStateRef.current.level + 1)
          c.setSelectedStartLevel(nextLvl)
          gameAudio.playConfirmSelect()
          c.startRun(nextLvl, c.gameStateRef.current.score, false)
        },
        'play',
        'NEXT HOUSE',
      ],
      secondaries: [
        [
          'sky',
          'Keep defending this house into infinite Endless rounds',
          continueEndless,
          'inf18',
          'Endless',
        ],
        [
          'ironBrass',
          'Preview your 3D House & spend Star Gems on House Upgrades',
          () => {
            gameAudio.playCrispClick()
            c.setActiveSubModal('upgrades')
          },
          'home16',
          `Upgrades (${formatNumber(c.save.meta.starGems)})`,
        ],
      ],
    }
  } else if (gameState.status === 'VICTORY') {
    spec = {
      tone: 'victory',
      theme: THEMES.victory,
      title: isDailyMode ? 'Daily Challenge Won!' : 'All Houses Safe!',
      crest: <VictoryTrophyCrest size={58} />,
      score: gameState.score,
      stars: lastStageReward?.stars ?? 3,
      rightChip: gemChip(lastStageReward?.gemsEarned ?? 30),
      runStats: hud.runStats,
      primary: [
        'sky',
        'Continue into infinite Endless Freeplay with all current towers',
        continueEndless,
        'inf22',
        'KEEP PLAYING ENDLESS',
      ],
      secondaries: [
        [
          'gold',
          'Start a fresh campaign run from Estate #1',
          () => {
            gameAudio.playConfirmSelect()
            haptics.tap()
            c.startRun(1, 0, false)
          },
          'rot17',
          'Play Again',
        ],
        mainMenuBtn,
      ],
    }
  } else if (gameState.status === 'GAME_OVER') {
    spec = {
      tone: 'danger',
      theme: THEMES.defeat,
      title: 'House Breached!',
      crest: <DefeatLanternCrest size={54} />,
      score: gameState.score,
      labelColor: '#c99aa3',
      rightChip: (
        <span className="ss-opt-text text-[#f7dce1]">
          Rd {formatNumber(hud.wave)}
          {hud.isEndless ? ' (Endless)' : `/${formatNumber(hud.totalWaves)}`}
        </span>
      ),
      runStats: hud.runStats,
      primary: [
        'crimson',
        'Retry defending this house from Round 1',
        () => {
          gameAudio.playConfirmSelect()
          haptics.tap()
          c.startRun(
            c.gameStateRef.current.level,
            c.levelStartScoreRef.current,
            c.isDailyMode,
            c.startEndlessMode,
          )
        },
        'rot20',
        'TRY AGAIN',
      ],
      secondaries: [mainMenuBtn],
    }
  }

  return spec ? <OutcomeCard {...spec} /> : null
}
