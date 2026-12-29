import { Play, X } from 'lucide-react'
import { blurActiveElement } from '../../../shared/input/touch.ts'
import { formatNumber, formatRatio } from '../../../shared/utils/format.ts'
import {
  ALL_GHOST_ARCHETYPES,
  GHOST_CATALOG,
  getCareerRankInfo,
  KEEPSAKE_META,
  MANOR_TROPHIES,
  TEA_META,
} from '../../config/catalog.ts'
import { getMapLayout, MAP_LAYOUTS } from '../../config/maps.ts'
import { MAX_BOND_LEVEL, TOTAL_SHIFTS } from '../../config/rules.ts'
import { gameAudio } from '../../platform/audio.ts'
import { haptics } from '../../platform/haptics.ts'
import type { useMoonbellController } from '../../platform/useMoonbellController.ts'
import {
  DISPLAY_FONT_STYLE,
  Dt,
  ModalBtn,
  ModalHeading,
  VICTORIAN_PANEL,
  VictorianModalFrame,
} from '../chrome/Tokens.tsx'
import {
  CheckSealIcon,
  GhostPortraitBadge,
  HarmonyHeartIcon,
  KeepsakeIcon,
  TeaIcon,
  TrophyBadgeIcon,
} from '../icons/GameplayIcons.tsx'
import { LevelPreviewThumb } from '../icons/LevelPreviewThumb.tsx'
import { CheckIcon } from '../icons/UiChromeIcons.tsx'
import { GameOverModal, PauseModal, StartModal, VictoryModal } from './OutcomeModals.tsx'
import { ShiftCompleteModal } from './ShiftCompleteModal.tsx'

type Controller = ReturnType<typeof useMoonbellController>

const tap =
  (fn: () => void): (() => void) =>
  () => {
    gameAudio.playCrispClick()
    haptics.trigger('tap')
    fn()
  }

const TAB_BASE =
  'min-w-0 min-h-[34px] py-1 px-1.5 min-[380px]:px-2 rounded-[8px] flex items-center justify-center text-[10px] min-[380px]:text-[11px] sm:text-[11.5px] leading-tight text-center font-bold tracking-[0.04em] uppercase transition-all cursor-pointer disabled:cursor-not-allowed'
const TAB_ON = `${TAB_BASE} mb-btn-secondary border border-[#fae4a4]/80`
const TAB_OFF = `${TAB_BASE} text-[#ded4ee] hover:text-[#ffffff] hover:bg-[#1e1535] border border-transparent`

function LevelPickerModal({ c }: { c: Controller }) {
  const selected = c.activeRoom
  return (
    <VictorianModalFrame tone="manor" wide zIndex={50}>
      <div className="w-full flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2
            className="font-bold leading-tight tracking-[0.05em] text-left text-[19px] sm:text-[22px] [@media(max-height:450px)]:text-[17px] text-[#f6da92]"
            style={DISPLAY_FONT_STYLE}
          >
            Choose Level ({MAP_LAYOUTS.length})
          </h2>
          <p className="[@media(max-height:450px)]:hidden text-[11.5px] sm:text-[12.5px] text-[#cbb692] leading-snug">
            {MAP_LAYOUTS.length} handcrafted manor halls
          </p>
        </div>
        <ModalBtn
          label="Close"
          tone="secondary"
          title="Return to Title"
          onClick={tap(() => c.setOpenModal('none'))}
          icon={<X size={15} />}
          extraClass="shrink-0 !w-auto min-h-[44px] px-3.5 py-1.5 text-[11px]"
        />
      </div>
      <div className="mb-scroll w-full max-h-[58dvh] [@media(max-height:450px)]:max-h-[46dvh] overflow-y-auto pr-0.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-2.5 content-start pb-1">
          {MAP_LAYOUTS.map((m) => {
            const active = selected.shift === m.shift
            return (
              <button
                key={m.shift}
                type="button"
                title={`Night ${formatNumber(m.shift)} · ${m.roomName} (${m.layoutTag}) — ${m.description}`}
                onClick={() => {
                  gameAudio.playCrispClick()
                  haptics.trigger('tap')
                  c.selectManorWing(m.shift)
                }}
                className={`cursor-pointer h-full text-left rounded-[10px] p-1.5 sm:p-2 border-2 transition-all flex flex-col gap-1.5 ${active ? 'border-[#f0d78c] ring-2 ring-[#d4af37]/45' : 'border-[#c89643]/35 hover:border-[#c89643]/70'}`}
                style={{
                  backgroundImage: active
                    ? 'linear-gradient(180deg, #2d204a 0%, #171029 100%)'
                    : 'linear-gradient(180deg, #1d1530 0%, #100b1d 100%)',
                  boxShadow: active
                    ? 'inset 0 1px 0 rgba(246,218,146,0.35), 0 3px 0 #452b07, 0 8px 18px rgba(212,175,55,0.24)'
                    : 'inset 0 1px 0 rgba(235,210,143,0.14), 0 3px 0 #07050a, 0 6px 12px rgba(0,0,0,0.55)',
                }}
              >
                <div className="relative w-full">
                  <LevelPreviewThumb map={m} className="w-full aspect-[16/10]" />
                  <span
                    className="absolute top-1 left-1 px-1.5 py-0.5 rounded-[5px] bg-[#0d0912]/88 border border-[#c89643]/45 text-[9.5px] sm:text-[10.5px] font-bold text-[#f6da92] leading-none"
                    style={DISPLAY_FONT_STYLE}
                  >
                    #{formatNumber(m.shift)}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div
                    className="text-[11.5px] sm:text-[12.5px] font-bold text-[#fff7e2] leading-tight"
                    style={DISPLAY_FONT_STYLE}
                  >
                    {m.roomName}
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-semibold text-[#d4c4a2] leading-snug">
                    {m.layoutTag}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
      <div className="w-full pt-2 border-t border-[#c89643]/25">
        <ModalBtn
          label={`Play Night ${formatNumber(selected.shift)} · ${selected.roomName}`}
          tone="primary"
          title={`Play Night ${formatNumber(selected.shift)} (${selected.roomName})`}
          onClick={() => {
            c.setOpenModal('none')
            c.initGame()
          }}
          icon={<Play size={15} />}
        />
      </div>
    </VictorianModalFrame>
  )
}

function ManorLedgerModal({
  c,
  trophies,
  rankInfo: r,
}: {
  c: Controller
  trophies: number
  rankInfo: ReturnType<typeof getCareerRankInfo>
}) {
  const { bonds, career, upgrades, moonCycle } = c.save.meta
  const dp = c.dailyProfile
  const tabs = [
    [
      'trophies',
      `Achievements (${formatRatio(trophies, MANOR_TROPHIES.length)})`,
      'View all achievements and milestones',
    ],
    [
      'guests',
      `Spirits (${formatNumber(ALL_GHOST_ARCHETYPES.length)})`,
      'View spirit guestbook and bonds',
    ],
  ] as const
  const xpText = r.next
    ? `${formatRatio(career.xp, r.next.minXp)} XP`
    : `${formatNumber(career.xp)} XP · MAX`

  return (
    <VictorianModalFrame tone="manor" wide zIndex={50}>
      <div className="w-full flex flex-col items-center gap-2">
        <ModalHeading title={c.ledgerTab === 'trophies' ? 'Achievements' : 'Spirits'} />
        <div className={`${VICTORIAN_PANEL} px-3 py-2`}>
          <div className="flex items-center justify-between gap-2 text-[11px] sm:text-[11.5px] font-bold">
            <Dt c="text-[#f6da92]">
              Rank {formatNumber(r.current.rank)} · {r.current.title}
            </Dt>
            <Dt c="text-[#cbb692] tabular-nums shrink-0">{xpText}</Dt>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#090612] border border-[#c89643]/30 overflow-hidden mt-1.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#c89643] via-[#f6da92] to-[#4ad4c4]"
              style={{ width: `${r.pct}%` }}
            />
          </div>
        </div>
        <div className="w-full grid grid-cols-2 p-1 rounded-[11px] bg-[#0e0918] border border-[#c89643]/45 gap-1">
          {tabs.map(([id, label, title]) => (
            <button
              key={id}
              type="button"
              title={title}
              onClick={() => {
                gameAudio.playCrispClick()
                c.setLedgerTab(id)
              }}
              style={DISPLAY_FONT_STYLE}
              className={c.ledgerTab === id ? TAB_ON : TAB_OFF}
            >
              <Dt>{label}</Dt>
            </button>
          ))}
        </div>
      </div>
      <div className="mb-scroll w-full h-[320px] sm:h-[410px] [@media(min-width:640px)_and_(min-height:900px)_and_(orientation:portrait)]:h-auto [@media(min-width:640px)_and_(min-height:900px)_and_(orientation:portrait)]:max-h-[62vh] [@media(max-height:450px)]:h-[150px] overflow-y-auto pr-0.5 rounded-[12px]">
        {c.ledgerTab === 'guests' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:landscape:grid-cols-3 gap-2.5 lg:portrait:[&>:last-child]:col-span-2">
            {ALL_GHOST_ARCHETYPES.map((id) => {
              const g = GHOST_CATALOG[id]
              const teaId = id === 'vip' ? dp.vipFavoriteTea : g.favoriteTea
              const bondLv = bonds[id] ?? 0
              return (
                <div key={id} className={`${VICTORIAN_PANEL} p-3 flex items-start gap-2.5 h-full`}>
                  <GhostPortraitBadge
                    archetype={id}
                    size={42}
                    className="shrink-0 mt-0.5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
                  />
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span
                        className="text-[13px] font-bold text-[#fff8ea] leading-snug"
                        style={DISPLAY_FONT_STYLE}
                      >
                        {id === 'vip' ? dp.vipName : g.name}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#fda4af] shrink-0 tabular-nums"
                        style={DISPLAY_FONT_STYLE}
                      >
                        <HarmonyHeartIcon
                          size={12}
                          filled={bondLv > 0}
                          className="block shrink-0 text-[#f47292]"
                        />
                        <Dt>Lv. {formatRatio(bondLv, MAX_BOND_LEVEL)}</Dt>
                      </span>
                    </div>
                    <div className="text-[11.5px] italic text-[#e6d5b8] leading-snug">
                      {g.title}
                    </div>
                    <div className="text-[12px] text-[#ece4f7] leading-snug">{g.bio}</div>
                    <div
                      className={`text-[11.5px] italic leading-snug ${bondLv >= 3 ? 'text-[#fae4a4]' : 'text-[#c9bddb]'}`}
                    >
                      {bondLv >= 3
                        ? `Secret: ${g.secretLore}`
                        : 'Reach Bond Lv. 3 to reveal hidden manor lore'}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] font-semibold text-[#6ee7d8] mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <TeaIcon type={teaId} size={12} className="block shrink-0" />
                        {TEA_META[teaId].label}
                      </span>
                      <span className="text-[#c89643]/50">·</span>
                      <span className="inline-flex items-center gap-1 text-[#f6da92]">
                        <KeepsakeIcon type={g.keepsake} size={12} className="block shrink-0" />
                        {KEEPSAKE_META[g.keepsake].label}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:landscape:grid-cols-3 gap-2.5">
            {MANOR_TROPHIES.map((tr) => {
              const done = tr.check(career, upgrades, moonCycle, bonds)
              return (
                <div
                  key={tr.id}
                  className={`${VICTORIAN_PANEL} p-3 flex items-center justify-between gap-2.5 ${done ? 'border-[#5eead4]/55' : ''}`}
                >
                  <TrophyBadgeIcon unlocked={done} size={32} className="shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-[12.5px] font-bold leading-snug ${done ? 'text-[#fae4a4]' : 'text-[#fff8ea]'}`}
                      style={DISPLAY_FONT_STYLE}
                    >
                      {tr.name}
                    </div>
                    <div className="text-[11.5px] text-[#e2daf0] leading-snug">{tr.goal}</div>
                  </div>
                  <div className="shrink-0 min-w-[44px] flex items-center justify-end">
                    {done ? (
                      <CheckSealIcon size={18} className="block" />
                    ) : (
                      <Dt c="inline-flex items-center justify-center h-[24px] px-2 rounded-[7px] bg-[#211738] border border-[#d4a24c]/50 text-[10.5px] leading-none font-bold text-[#fae4a4] tabular-nums">
                        {tr.progressText(career, upgrades, moonCycle, bonds)}
                      </Dt>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
      <ModalBtn
        label="Done"
        tone="primary"
        title="Close Achievements"
        onClick={tap(() => c.setOpenModal('none'))}
        icon={<CheckIcon size={16} />}
      />
    </VictorianModalFrame>
  )
}

export function MoonbellModals({ c }: { c: Controller }) {
  const { gameState: gs, activeRoom: room, dailyProfile: dp, shiftSummary: ss, openModal } = c
  const double = {
    shards: ss?.shardsEarned ?? 0,
    doubled: c.shardsDoubled,
    left: c.doublesLeft,
    onDouble: c.doubleShards,
  }
  const { moonShards, moonCycle: mc, upgrades, career, dailyContracts, bonds } = c.save.meta
  const { sfxMuted, musicMuted, hapticsOn, assistOn } = c.save.settings
  const nextRoom = getMapLayout(Math.min(TOTAL_SHIFTS, (ss?.shift ?? gs.level) + 1))
  const rankInfo = getCareerRankInfo(career.xp)
  const trophies = MANOR_TROPHIES.filter((t) => t.check(career, upgrades, mc, bonds)).length
  const toggleBool = (key: 'musicMuted' | 'assistOn') =>
    tap(() =>
      c.updateSave((prev) => ({
        ...prev,
        settings: { ...prev.settings, [key]: !prev.settings[key] },
      })),
    )
  const goLobby = tap(() => {
    c.setOpenModal('none')
    c.setGameState((prev) => ({ ...prev, status: 'START' }))
  })

  return (
    <>
      {gs.status === 'START' && (
        <StartModal
          dp={dp}
          ri={rankInfo}
          tr={trophies}
          rm={room}
          contracts={dailyContracts}
          onOpenLevels={tap(() => c.setOpenModal('levels'))}
          onStart={c.initGame}
          careNote={c.careNote}
          onOpenLedger={tap(() => c.setOpenModal('ledger'))}
          onStartTutorial={c.replayWalkthrough}
        />
      )}
      {openModal === 'menu' && gs.status === 'PLAYING' && (
        <PauseModal
          level={gs.level}
          roomName={room.roomName}
          score={gs.score}
          isSfxMuted={sfxMuted}
          isMusicMuted={musicMuted}
          hapticsOn={hapticsOn}
          assistOn={assistOn}
          showTouchControls={c.showTouchControls}
          useJoystick={c.useJoystick}
          onResume={tap(() => {
            c.setOpenModal('none')
            blurActiveElement()
          })}
          onTryAgain={tap(() => {
            c.setOpenModal('none')
            c.startRun(c.gameStateRef.current.level, c.levelStartScoreRef.current, false)
          })}
          onQuitToMenu={goLobby}
          onToggleSfx={() => {
            const next = gameAudio.toggleMute()
            c.updateSave((prev) => ({ ...prev, settings: { ...prev.settings, sfxMuted: next } }))
            haptics.trigger('tap')
          }}
          onToggleMusic={toggleBool('musicMuted')}
          onToggleHaptics={() => {
            gameAudio.playCrispClick()
            const next = haptics.toggle()
            c.updateSave((prev) => ({ ...prev, settings: { ...prev.settings, hapticsOn: next } }))
          }}
          onToggleAssist={toggleBool('assistOn')}
          onToggleTouchMove={c.toggleTouchMove}
          onStartTutorial={c.replayWalkthrough}
        />
      )}
      {gs.status === 'LEVEL_COMPLETE' && ss !== null && (
        <ShiftCompleteModal
          shiftSummary={ss}
          nextRoom={nextRoom}
          contracts={dailyContracts}
          moonShards={moonShards}
          upgrades={upgrades}
          onStartNextShift={() => {
            gameAudio.playConfirmSelect()
            haptics.trigger('serve')
            c.startRun(
              Math.min(TOTAL_SHIFTS, c.gameStateRef.current.level + 1),
              c.gameStateRef.current.score,
              false,
            )
          }}
          double={double}
          onClaimContract={c.claimContract}
          onBuyUpgrade={c.buyUpgrade}
        />
      )}
      {gs.status === 'GAME_OVER' && (
        <GameOverModal
          moonCycle={mc}
          level={gs.level}
          roomName={room.roomName}
          score={gs.score}
          continuesLeft={c.continuesLeft}
          onContinue={c.continueShift}
          careNote={c.careNote}
          onTryAgain={c.initGame}
          onBackToLobby={goLobby}
        />
      )}
      {gs.status === 'VICTORY' && (
        <VictoryModal
          moonCycle={mc}
          score={gs.score}
          rankInfo={rankInfo}
          double={double}
          onEnterNextCycle={() => {
            gameAudio.playUpgradeBuild()
            haptics.trigger('victory')
            c.updateSave((prev) => ({
              ...prev,
              meta: { ...prev.meta, moonCycle: prev.meta.moonCycle + 1 },
            }))
            c.startRun(1, c.gameStateRef.current.score, false)
          }}
          onPlayAgain={tap(() => c.startRun(1, 0, true))}
          onOpenLedger={tap(() => c.setOpenModal('ledger'))}
        />
      )}
      {openModal === 'levels' && <LevelPickerModal c={c} />}
      {openModal === 'ledger' && <ManorLedgerModal c={c} trophies={trophies} rankInfo={rankInfo} />}
    </>
  )
}
