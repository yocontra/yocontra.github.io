import {
  Heart,
  Home,
  Info,
  Music,
  Play,
  RotateCw,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { formatNumber, formatRatio } from '../../../shared/utils/format.ts'
import { MANOR_TROPHIES } from '../../config/catalog.ts'
import type { MapLayoutDef } from '../../config/maps.ts'
import { getConfig } from '../../config/rules.ts'
import type { CareerRankInfo, DailyContract, DailyHauntProfile } from '../../types.ts'
import { MoonbellTitleArtwork } from '../chrome/TitleArtwork.tsx'
import {
  DISPLAY_FONT_STYLE,
  type DoubleShards,
  DoubleShardsOffer,
  Dt,
  formatShortDate,
  ic,
  ModalHeading,
  mBtn,
  RewardButton,
  ShardAmount,
  StatPanel,
  VICTORIAN_BTN_SECONDARY,
  VICTORIAN_BTN_TEAL,
  VICTORIAN_PANEL,
  VictorianModalFrame,
} from '../chrome/Tokens.tsx'
import { ContractCrestIcon, StarMedallionIcon } from '../icons/GameplayIcons.tsx'
import { LevelPreviewThumb } from '../icons/LevelPreviewThumb.tsx'
import { ManorLanternCrest, VictorianRule } from '../icons/UiChromeIcons.tsx'

const FULL_H = { extraClass: 'h-full' } as const
const PRI_FULL_H = { tone: 'primary', extraClass: 'h-full' } as const

export function StartModal(p: {
  dp: DailyHauntProfile
  ri: CareerRankInfo
  tr: number
  rm: MapLayoutDef
  contracts: readonly DailyContract[]
  onOpenLevels: () => void
  onStart: () => void
  onOpenLedger: () => void
  onStartTutorial: () => void
  careNote: string
}) {
  const { dp, ri, rm } = p
  return (
    <VictorianModalFrame tone="manor" home>
      <div className="mb-home-heading text-center flex flex-col items-center w-full">
        <MoonbellTitleArtwork />
        <h1
          className="hidden [@media(max-height:450px)]:block text-[21px] font-bold text-[#f6da92] leading-tight tracking-[0.06em]"
          style={DISPLAY_FONT_STYLE}
        >
          {getConfig('title')}
        </h1>
        <p className="text-[12px] sm:text-[13px] font-medium text-[#d8cbe6] mt-2 sm:mt-2.5 leading-snug">
          Rank {formatNumber(ri.current.rank)} · {ri.current.title} ·{' '}
          {formatRatio(p.tr, MANOR_TROPHIES.length)} Achievements
        </p>
        <VictorianRule className="flex [@media(max-height:450px)]:hidden max-w-[230px] mt-1.5 [@media(min-height:740px)]:mt-2.5" />
      </div>
      <div className="w-full flex flex-col gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={p.onOpenLevels}
          data-testid="open-levels"
          title={`Choose Manor Level (current: Night ${formatNumber(rm.shift)} · ${rm.roomName})`}
          className={`${VICTORIAN_PANEL} w-full flex items-center gap-2 min-[380px]:gap-3 px-2 min-[380px]:px-3 py-2 min-h-[60px] min-[380px]:min-h-[64px] cursor-pointer hover:border-[#fae4a4] active:translate-y-[1px] transition-all text-left`}
        >
          <LevelPreviewThumb
            map={rm}
            className="w-[56px] h-[36px] min-[380px]:w-[78px] min-[380px]:h-[49px] shrink-0"
          />
          <div className="flex flex-col justify-center items-start gap-0.5 min-w-0 flex-1">
            <span
              className="w-full text-left text-[12px] sm:text-[13px] font-bold leading-snug tracking-[0.02em] text-[#fff8ea]"
              style={DISPLAY_FONT_STYLE}
            >
              Night {formatNumber(rm.shift)} · {rm.roomName}
            </span>
            <span className="w-full text-left text-[11px] min-[380px]:text-[11.5px] sm:text-[12px] leading-snug text-[#e2d3b5]">
              {rm.layoutTag}
            </span>
          </div>
          <span
            className="shrink-0 px-2 py-1 rounded-[8px] border border-[#d4a24c]/55 bg-[#22183a] text-[9.5px] min-[380px]:text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#f6da92]"
            style={DISPLAY_FONT_STYLE}
          >
            Levels
          </span>
        </button>
      </div>
      <CareNote note={p.careNote} />
      <div className="mb-home-actions w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2 min-[380px]:gap-2.5 sm:gap-3 pt-0.5 items-stretch">
        {mBtn([
          'Play',
          `Play Night ${formatNumber(rm.shift)} in ${rm.roomName}`,
          ic(Play, 15),
          p.onStart,
          { ...PRI_FULL_H, testId: 'start-button' },
        ])}
        <div className="grid grid-cols-2 gap-1.5 min-[380px]:gap-2.5 sm:gap-3 h-full">
          {mBtn([
            'Achievements',
            'Open Achievements and Spirits',
            ic(Trophy, 14, 'text-[#e6b04c]'),
            p.onOpenLedger,
            {
              extraClass: `${FULL_H.extraClass} [@media(max-height:450px)]:!px-2 [@media(max-height:450px)]:!text-[11px] [@media(max-height:450px)]:!tracking-normal`,
            },
          ])}
          {mBtn([
            'Tutorial',
            'Start the interactive tutorial walkthrough',
            ic(Info, 14, 'text-[#4ad4c4]'),
            p.onStartTutorial,
            FULL_H,
          ])}
        </div>
      </div>
      <div className="mb-home-contracts w-full pt-1 sm:pt-1.5">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1 mb-2 text-[11px] sm:text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#e6d5b8]">
          <Dt>Daily Challenges · {formatShortDate(dp.dateKey)}</Dt>
        </div>
        <div className={`${VICTORIAN_PANEL} divide-y divide-[#c89643]/25 overflow-hidden`}>
          {p.contracts.map((c) => (
            <div
              key={c.id}
              className="min-h-[38px] sm:min-h-[42px] py-2 flex items-center justify-between gap-2 min-[380px]:gap-3 px-2.5 min-[380px]:px-3 sm:px-4 text-[11.5px] min-[380px]:text-[12.5px] sm:text-[13.5px] text-[#fff6e5]"
            >
              <span className="flex items-center gap-2.5 min-w-0 flex-1">
                <ContractCrestIcon size={13} className="block shrink-0" />
                <span className="font-medium leading-snug">{c.label}</span>
              </span>
              <ShardAmount
                amount={c.rewardShards}
                signed
                className="justify-end min-w-[46px] text-[#fae4a4] font-bold text-[12px] gap-1.5 shrink-0"
              />
            </div>
          ))}
        </div>
      </div>
    </VictorianModalFrame>
  )
}

const TOGGLE_BASE =
  'min-w-0 min-h-[44px] px-1 min-[380px]:px-2 py-1.5 rounded-[11px] border font-bold text-[9.5px] min-[380px]:text-[10.5px] sm:text-[11.5px] tracking-[0.02em] min-[380px]:tracking-[0.04em] uppercase transition-all active:translate-y-[1px] flex items-center justify-center gap-1 min-[380px]:gap-1.5 cursor-pointer disabled:cursor-not-allowed'

function ToggleChip(p: { label: string; active: boolean; tip: string; onToggle: () => void }) {
  const isZap = p.label === 'Haptics'
  const isMusic = p.label === 'Music'
  let Icon = p.active ? Volume2 : VolumeX
  if (isZap) {
    Icon = Zap
  } else if (isMusic) {
    Icon = Music
  }
  const btnCls = p.active
    ? 'mb-btn-secondary border-[#d4a24c]/65'
    : 'mb-btn-muted border-[#c89643]/30'
  const activeColor = 'text-[#5eead4]'
  const dotOn = 'bg-[#4ad4c4] shadow-[0_0_6px_#4ad4c4]'
  return (
    <button
      type="button"
      onClick={p.onToggle}
      title={p.tip}
      style={DISPLAY_FONT_STYLE}
      className={`${TOGGLE_BASE} ${btnCls}`}
    >
      <Icon size={13} className={`block shrink-0 ${p.active ? activeColor : 'text-[#c9bddb]'}`} />
      <Dt>{p.label}</Dt>
      <span
        className={`max-[350px]:hidden w-1.5 h-1.5 rounded-full shrink-0 ${p.active ? dotOn : 'bg-[#7d7096]'}`}
      />
    </button>
  )
}

export function PauseModal(p: {
  level: number
  roomName: string
  score: number
  isSfxMuted: boolean
  isMusicMuted: boolean
  hapticsOn: boolean
  assistOn: boolean
  showTouchControls?: boolean
  useJoystick?: boolean
  onResume: () => void
  onTryAgain: () => void
  onQuitToMenu: () => void
  onToggleSfx: () => void
  onToggleMusic: () => void
  onToggleHaptics: () => void
  onToggleAssist: () => void
  onToggleTouchMove?: () => void
  onStartTutorial: () => void
}) {
  const toggles = [
    ['SFX', !p.isSfxMuted, p.isSfxMuted ? 'Unmute SFX' : 'Mute SFX', p.onToggleSfx],
    ['Music', !p.isMusicMuted, p.isMusicMuted ? 'Unmute Music' : 'Mute Music', p.onToggleMusic],
    ...(p.showTouchControls
      ? ([
          [
            'Haptics',
            p.hapticsOn,
            `${p.hapticsOn ? 'Disable' : 'Enable'} tactile haptics`,
            p.onToggleHaptics,
          ],
        ] as const)
      : []),
  ] as const
  return (
    <VictorianModalFrame tone="manor">
      <div className="text-center flex flex-col items-center w-full">
        <ModalHeading
          title="Manor Paused"
          titleClass="text-[23px] sm:text-[26px] [@media(max-height:450px)]:text-[19px] text-[#f6da92]"
          ruleClass="[@media(max-height:450px)]:hidden max-w-[200px] my-1.5"
        />
        <p className="[@media(max-height:450px)]:hidden text-[12px] sm:text-[13px] text-[#d5c7e3] tabular-nums">
          Night {formatNumber(p.level)} · {p.roomName} ·{' '}
          <span className="font-bold text-[#f6da92]" style={DISPLAY_FONT_STYLE}>
            {formatNumber(p.score)} pts
          </span>
        </p>
      </div>
      {mBtn(['Resume', 'Resume your current game', ic(Play, 15), p.onResume, { tone: 'primary' }])}
      <div className="w-full grid grid-cols-2 gap-1.5 min-[380px]:gap-2 [@media(max-height:450px)]:gap-1.5">
        {mBtn([
          'Try Level Again',
          "Restart this night's shift",
          ic(RotateCw, 14, 'text-[#e6b04c]'),
          p.onTryAgain,
        ])}
        {mBtn([
          'Quit to Menu',
          'Return to the Manor title lobby',
          ic(Home, 14, 'text-[#fda4af]'),
          p.onQuitToMenu,
          { tone: 'danger' },
        ])}
        <div
          className={`col-span-2 grid gap-1.5 sm:gap-2 ${toggles.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}
        >
          {toggles.map(([label, active, tip, onToggle]) => (
            <ToggleChip key={label} label={label} active={active} tip={tip} onToggle={onToggle} />
          ))}
        </div>
        <button
          type="button"
          title={`${p.assistOn ? 'Disable' : 'Enable'} Caretaker Assist (slower patience drain and gentler haunts)`}
          onClick={p.onToggleAssist}
          style={DISPLAY_FONT_STYLE}
          className={p.assistOn ? VICTORIAN_BTN_TEAL : VICTORIAN_BTN_SECONDARY}
        >
          <Settings
            size={14}
            className={`block shrink-0 ${p.assistOn ? 'text-[#89f2e4]' : 'text-[#f6da92]'}`}
          />
          <Dt>
            Assist:{' '}
            <span className="inline-block min-w-[24px] text-left">{p.assistOn ? 'On' : 'Off'}</span>
          </Dt>
        </button>
        {mBtn([
          'Tutorial',
          'Replay the interactive tutorial walkthrough',
          ic(Info, 14, 'text-[#4ad4c4]'),
          p.onStartTutorial,
        ])}
        {p.showTouchControls && p.onToggleTouchMove ? (
          <button
            type="button"
            title={
              p.useJoystick
                ? 'Switch to Tap-to-Move with automatic pathfinding'
                : 'Switch to Virtual Joystick movement'
            }
            onClick={p.onToggleTouchMove}
            style={DISPLAY_FONT_STYLE}
            className={`col-span-2 ${VICTORIAN_BTN_SECONDARY}`}
          >
            <Dt>Move: {p.useJoystick ? 'Stick' : 'Tap'}</Dt>
          </button>
        ) : null}
      </div>
    </VictorianModalFrame>
  )
}

/** What the manor gives to a player who is stuck or was away. */
const CareNote = ({ note }: { note: string }) =>
  note ? (
    <p
      role="status"
      data-testid="care-note"
      className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-[10px] border border-[#4ad4c4]/50 bg-[#0f2a30]/70 text-[12.5px] leading-snug text-[#ccfbf1] text-center"
    >
      {ic(Heart, 14, 'shrink-0 text-[#89f2e4]')}
      {note}
    </p>
  ) : null

export const GameOverModal = (p: {
  moonCycle: number
  level: number
  roomName: string
  score: number
  continuesLeft: number
  careNote: string
  onContinue: () => void
  onTryAgain: () => void
  onBackToLobby: () => void
}) => (
  <VictorianModalFrame tone="danger">
    <ModalHeading
      title="Harmony Lost"
      titleClass="text-[24px] sm:text-[28px] [@media(max-height:450px)]:text-[20px] text-[#f4a4b6]"
    />
    <StatPanel
      colsClass="grid-cols-2"
      panelClass="divide-[#c89643]/25 py-2.5"
      items={[
        [
          `Cycle ${formatNumber(p.moonCycle)} · Night ${formatNumber(p.level)}`,
          p.roomName,
          'text-[14px] sm:text-[15px] text-[#f4a4b6]',
        ],
        [
          formatNumber(p.score),
          'Final Score',
          'text-[15px] sm:text-[17px] text-[#f6da92] tabular-nums',
        ],
      ]}
    />
    {p.continuesLeft > 0 && (
      <RewardButton
        title="Continue with 50% Harmony"
        detail={`Left today: ${formatNumber(p.continuesLeft)}`}
        icon={ic(Heart, 16, 'text-[#f4a4b6]')}
        onClick={p.onContinue}
      />
    )}
    <CareNote note={p.careNote} />
    <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2.5 items-stretch">
      {mBtn([
        'Try Again',
        'Retry this shift from the beginning',
        ic(RotateCw, 15),
        p.onTryAgain,
        PRI_FULL_H,
      ])}
      {mBtn([
        'Back to Manor',
        'Return to the Manor title screen',
        ic(Home, 14, 'text-[#e6b04c]'),
        p.onBackToLobby,
        { extraClass: 'h-full w-full' },
      ])}
    </div>
  </VictorianModalFrame>
)

export function VictoryModal(p: {
  moonCycle: number
  score: number
  rankInfo: CareerRankInfo
  double: DoubleShards
  onEnterNextCycle: () => void
  onPlayAgain: () => void
  onOpenLedger: () => void
}) {
  const nc = p.moonCycle + 1
  return (
    <VictorianModalFrame tone="victory">
      <div className="flex items-center justify-center gap-2">
        <StarMedallionIcon size={24} filled />
        <ManorLanternCrest size={48} />
        <StarMedallionIcon size={24} filled />
      </div>
      <ModalHeading
        title={`Moon Cycle ${formatNumber(p.moonCycle)} Mastered`}
        titleClass="text-[22px] sm:text-[26px] [@media(max-height:450px)]:text-[19px] text-[#f6da92]"
      />
      <StatPanel
        colsClass="grid-cols-2"
        panelClass="divide-[#c89643]/25 py-2.5"
        items={[
          [
            formatNumber(p.score),
            'Total Score',
            'text-[16px] sm:text-[18px] text-[#f6da92] tabular-nums',
          ],
          [
            `Rank ${formatNumber(p.rankInfo.current.rank)}`,
            p.rankInfo.current.title,
            'text-[13.5px] sm:text-[15px] text-[#6ee7d8]',
            'text-[11.5px] text-[#e6d5b8] text-center leading-snug',
          ],
        ]}
      />
      <DoubleShardsOffer {...p.double} />
      <div className="w-full flex flex-col gap-2">
        {mBtn([
          `Enter Moon Cycle ${nc}`,
          `Advance to Moon Cycle ${nc} with all upgrades and bonds`,
          ic(Play, 15),
          p.onEnterNextCycle,
          { tone: 'primary' },
        ])}
        <p className="[@media(max-height:450px)]:hidden text-[12px] italic text-[#89e8dc]/85 text-center -mt-0.5">
          Carries over all Manor Upgrades &amp; Spirit Bonds
        </p>
        <div className="grid grid-cols-2 gap-1.5 min-[380px]:gap-2">
          {mBtn([
            'Play Again',
            'Start a fresh run from Night 1',
            ic(RotateCw, 14, 'text-[#e6b04c]'),
            p.onPlayAgain,
          ])}
          {mBtn([
            'Achievements',
            'Open Achievements and Spirits',
            ic(Trophy, 14, 'text-[#e6b04c]'),
            p.onOpenLedger,
          ])}
        </div>
      </div>
    </VictorianModalFrame>
  )
}
