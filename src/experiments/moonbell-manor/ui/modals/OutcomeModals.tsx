import { Home, Info, Play, RotateCw, Settings, Trophy, Volume2, VolumeX, Zap } from 'lucide-react'
import { formatNumber, formatRatio } from '../../../shared/utils/format.ts'
import { MANOR_TROPHIES } from '../../config/catalog.ts'
import type { MapLayoutDef } from '../../config/maps.ts'
import { getConfig } from '../../config/rules.ts'
import type { CareerRankInfo, DailyContract, DailyHauntProfile } from '../../types.ts'
import { MoonbellTitleArtwork } from '../chrome/TitleArtwork.tsx'
import {
  CarouselSelectorCard,
  DISPLAY_FONT_STYLE,
  Dt,
  formatShortDate,
  ic,
  ModalBtn,
  ModalHeading,
  mBtn,
  ShardAmount,
  StatPanel,
  VICTORIAN_BTN_SECONDARY,
  VICTORIAN_BTN_TEAL,
  VICTORIAN_PANEL,
  VictorianModalFrame,
} from '../chrome/Tokens.tsx'
import {
  ContractCrestIcon,
  HearthBlessIcon,
  PoltergeistIcon,
  StarMedallionIcon,
  TeaIcon,
} from '../icons/GameplayIcons.tsx'
import {
  CheckIcon,
  ManorLanternCrest,
  VictorianRule,
  WingEmblemIcon,
} from '../icons/UiChromeIcons.tsx'

const FULL_H = { extraClass: 'h-full' } as const
const PRI_FULL_H = { tone: 'primary', extraClass: 'h-full' } as const

export function StartModal(p: {
  dp: DailyHauntProfile
  ri: CareerRankInfo
  tr: number
  rm: MapLayoutDef
  contracts: readonly DailyContract[]
  onStepWing: (dir: 1 | -1) => void
  onStart: () => void
  onOpenLedger: () => void
  onOpenGuide: () => void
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
          {formatRatio(p.tr, MANOR_TROPHIES.length)} Trophies
        </p>
        <VictorianRule className="hidden [@media(min-height:740px)]:flex max-w-[230px] mt-2.5" />
      </div>
      <div className="w-full flex flex-col gap-2 sm:gap-2.5">
        <CarouselSelectorCard
          noun="Manor Wing"
          onStep={p.onStepWing}
          icon={<WingEmblemIcon shift={rm.shift} size={21} className="block" />}
          title={`Night ${rm.shift} · ${rm.roomName}`}
          subtitle={rm.layoutTag}
          subtitleClass="text-[#e2d3b5]"
          className="min-h-[60px] sm:min-h-[66px]"
        />
      </div>
      <div className="mb-home-actions w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2.5 sm:gap-3 pt-0.5 items-stretch">
        {mBtn([
          'Begin Shift',
          `Begin Night ${rm.shift} in ${rm.roomName}`,
          ic(Play, 15),
          p.onStart,
          { ...PRI_FULL_H, testId: 'start-button' },
        ])}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 h-full">
          {mBtn([
            'Ledger',
            'Open Manor Ledger (Spirits & Trophies)',
            ic(Trophy, 14, 'text-[#e6b04c]'),
            p.onOpenLedger,
            FULL_H,
          ])}
          {mBtn([
            'Guide',
            'Open Caretaker Guide (controls & rituals)',
            ic(Info, 14, 'text-[#4ad4c4]'),
            p.onOpenGuide,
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
              className="min-h-[38px] sm:min-h-[42px] py-2 flex items-center justify-between gap-3 px-3 sm:px-4 text-[12.5px] sm:text-[13.5px] text-[#fff6e5]"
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
  'min-h-[42px] px-1.5 sm:px-2 py-1.5 rounded-[11px] border font-bold text-[10.5px] sm:text-[11.5px] tracking-[0.04em] uppercase transition-all active:translate-y-[1px] flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed'

function ToggleChip(p: { label: string; active: boolean; tip: string; onToggle: () => void }) {
  const isZap = p.label === 'Haptics'
  const volIcon = p.active ? Volume2 : VolumeX
  const Icon = isZap ? Zap : volIcon
  const btnCls = p.active
    ? 'mb-btn-secondary border-[#d4a24c]/65'
    : 'mb-btn-muted border-[#c89643]/30'
  const activeColor = isZap ? 'text-[#f6da92]' : 'text-[#5eead4]'
  const dotOn = isZap
    ? 'bg-[#f6da92] shadow-[0_0_6px_#f6da92]'
    : 'bg-[#4ad4c4] shadow-[0_0_6px_#4ad4c4]'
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
  onOpenGuide: () => void
}) {
  const toggles = [
    ['SFX', !p.isSfxMuted, p.isSfxMuted ? 'Unmute SFX' : 'Mute SFX', p.onToggleSfx],
    ['Music', !p.isMusicMuted, p.isMusicMuted ? 'Unmute Music' : 'Mute Music', p.onToggleMusic],
    [
      'Haptics',
      p.hapticsOn,
      `${p.hapticsOn ? 'Disable' : 'Enable'} tactile haptics`,
      p.onToggleHaptics,
    ],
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
      {mBtn([
        'Resume Shift',
        'Resume your current shift',
        ic(Play, 15),
        p.onResume,
        { tone: 'primary' },
      ])}
      <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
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
        <div className="col-span-2 grid grid-cols-3 gap-1.5 sm:gap-2">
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
          'Guide',
          'Open Caretaker Guide (controls & rituals)',
          ic(Info, 14, 'text-[#4ad4c4]'),
          p.onOpenGuide,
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

export const GameOverModal = (p: {
  moonCycle: number
  level: number
  roomName: string
  score: number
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
          `Cycle ${p.moonCycle} · Night ${p.level}`,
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
    <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2.5 items-stretch">
      {mBtn([
        'Try Again',
        'Retry this shift from the beginning',
        ic(RotateCw, 15),
        p.onTryAgain,
        PRI_FULL_H,
      ])}
      {mBtn([
        'Back to Lobby',
        'Return to the Manor title lobby',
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
        title={`Moon Cycle ${p.moonCycle} Mastered`}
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
        <div className="grid grid-cols-2 gap-2">
          {mBtn([
            'Play Again',
            'Start a fresh run from Night 1',
            ic(RotateCw, 14, 'text-[#e6b04c]'),
            p.onPlayAgain,
          ])}
          {mBtn([
            'Ledger',
            'Open Manor Ledger (Spirits & Trophies)',
            ic(Trophy, 14, 'text-[#e6b04c]'),
            p.onOpenLedger,
          ])}
        </div>
      </div>
    </VictorianModalFrame>
  )
}

const hl = (txt: string, cls = 'text-[#6ee7d8]') => (
  <span className={`font-semibold ${cls}`}>{txt}</span>
)
const GUIDE_ROWS = [
  [
    'tray',
    <TeaIcon key="t" type="amber" size={17} className="block" />,
    '2-Slot Tray & Duo Rituals:',
    'text-[#f6da92]',
    <>
      Carry two Spirit Offerings (Soulflame, Ecto, Incense) to complete single &amp; two-course Duo
      orders. Chain serves to ignite {hl('Moonbell Fever')}.
    </>,
  ],
  [
    'bless',
    <HearthBlessIcon key="b" size={17} className="block" />,
    'Multi-Step Hearth Blessings:',
    'text-[#f6da92]',
    <>
      When an order shows the pearlescent {hl('Starlight Halo', 'text-[#fef3c7]')} seal, conjure the
      offering first, then tap {hl('Bless', 'text-[#f6da92]')} at the glowing{' '}
      {hl('Hearth Pedestal', 'text-[#fef3c7]')} before serving for 2× rewards.
    </>,
  ],
  [
    'haunts',
    <PoltergeistIcon key="h" size={17} className="block" />,
    'Chairs, Ectoplasm & Keepsakes:',
    'text-[#d8b4fe]',
    <>
      Tap {hl('Calm', 'text-[#fef3c7]')} on floating chairs, {hl('Dash')} through (or tap{' '}
      {hl('Cleanse')} / {hl('Bell')} near) Ectoplasm puddles for bonus points &amp; instant Dash
      resets, and ring {hl('Bell')} to reveal hidden Keepsakes in side alcoves.
    </>,
  ],
] as const

export const InnkeeperGuideModal = ({
  isMobile,
  onClose,
  onReplayWalkthrough,
}: {
  isMobile: boolean
  onClose: () => void
  onReplayWalkthrough: () => void
}) => (
  <VictorianModalFrame tone="manor" zIndex={50}>
    <ModalHeading title="Caretaker Guide" />
    <div
      className={`${VICTORIAN_PANEL} divide-y divide-[#c89643]/20 text-[12.5px] sm:text-[13.5px] text-[#e6dcf0]`}
    >
      {GUIDE_ROWS.map(([id, icon, title, titleClass, body]) => (
        <div key={id} className="p-3 sm:p-3.5 flex items-start gap-3">
          <span className="w-8 h-8 rounded-[9px] bg-[#1b122b] border border-[#c89643]/35 flex items-center justify-center shrink-0 mt-0.5">
            {icon}
          </span>
          <div className="leading-relaxed">
            <span
              className={`font-bold text-[11.5px] tracking-wide ${titleClass}`}
              style={DISPLAY_FONT_STYLE}
            >
              {title}
            </span>{' '}
            {body}
          </div>
        </div>
      ))}
      <div className="px-3 py-2 text-[12px] italic text-[#cbb692] text-center">
        {isMobile
          ? 'Left stick to move · Dash or Act on the right. Act becomes Bell away from tasks. Hold Bell to repeat.'
          : 'Move: WASD, arrows, drag, stick or D-pad · Act: Space, click or A · Bell: F, middle click or X · Dash: Shift, right click or B · Menu: Esc or Start'}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2.5">
      <ModalBtn
        label="Walkthrough"
        tone="secondary"
        title="Replay interactive onboarding walkthrough"
        onClick={onReplayWalkthrough}
        icon={<Play size={15} />}
      />
      <ModalBtn
        label="Done"
        tone="primary"
        title="Close the Caretaker Guide"
        onClick={onClose}
        icon={<CheckIcon size={16} />}
      />
    </div>
  </VictorianModalFrame>
)
