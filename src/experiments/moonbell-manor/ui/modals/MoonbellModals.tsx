import { blurActiveElement } from '../../../shared/input/touch.ts'
import { formatNumber, formatRatio } from '../../../shared/utils/format.ts'
import {
  ALL_GHOST_ARCHETYPES,
  GHOST_CATALOG,
  getCareerRankInfo,
  getRelicById,
  KEEPSAKE_META,
  MANOR_TROPHIES,
  TEA_META,
} from '../../config/catalog.ts'
import { getMapLayout } from '../../config/maps.ts'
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
import { CheckIcon } from '../icons/UiChromeIcons.tsx'
import {
  GameOverModal,
  InnkeeperGuideModal,
  PauseModal,
  StartModal,
  VictoryModal,
} from './OutcomeModals.tsx'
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
  'h-[34px] px-2 rounded-[8px] flex items-center justify-center text-[11px] sm:text-[11.5px] font-bold tracking-[0.05em] uppercase transition-all cursor-pointer disabled:cursor-not-allowed'
const TAB_ON = `${TAB_BASE} mb-btn-secondary border border-[#fae4a4]/80`
const TAB_OFF = `${TAB_BASE} text-[#ded4ee] hover:text-[#ffffff] hover:bg-[#1e1535] border border-transparent`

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
    ['guests', 'Spirits', 'View ghost guestbook bonds and favorite offerings'],
    [
      'trophies',
      `Trophies (${formatRatio(trophies, MANOR_TROPHIES.length)})`,
      'View Manor Trophies and career milestones',
    ],
  ] as const
  const xpText = r.next
    ? `${formatRatio(career.xp, r.next.minXp)} XP`
    : `${formatNumber(career.xp)} XP · MAX`

  return (
    <VictorianModalFrame tone="manor" zIndex={50}>
      <div className="w-full flex flex-col items-center gap-2">
        <ModalHeading title="Manor Ledger" />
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
      <div className="mb-scroll w-full h-[268px] sm:h-[332px] [@media(min-height:820px)]:h-[372px] [@media(max-height:450px)]:h-[136px] overflow-y-auto rounded-[12px]">
        <div className={`${VICTORIAN_PANEL} divide-y divide-[#c89643]/20 overflow-hidden`}>
          {c.ledgerTab === 'guests'
            ? ALL_GHOST_ARCHETYPES.map((id) => {
                const g = GHOST_CATALOG[id]
                const teaId = id === 'vip' ? dp.vipFavoriteTea : g.favoriteTea
                const bondLv = bonds[id] ?? 0
                return (
                  <div key={id} className="p-2.5 flex items-start gap-2.5">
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
                      <div className="text-[12.5px] text-[#ece4f7] leading-snug">{g.bio}</div>
                      <div
                        className={`text-[12px] italic leading-snug ${bondLv >= 3 ? 'text-[#fae4a4]' : 'text-[#c9bddb]'}`}
                      >
                        {bondLv >= 3
                          ? `Secret: ${g.secretLore}`
                          : 'Reach Bond Lv. 3 to reveal hidden manor lore'}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] font-semibold text-[#6ee7d8]">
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
              })
            : MANOR_TROPHIES.map((tr) => {
                const done = tr.check(career, upgrades, moonCycle)
                return (
                  <div key={tr.id} className="p-2.5 flex items-center justify-between gap-2.5">
                    <TrophyBadgeIcon unlocked={done} size={32} className="shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-[12.5px] font-bold leading-snug ${done ? 'text-[#fae4a4]' : 'text-[#fff8ea]'}`}
                        style={DISPLAY_FONT_STYLE}
                      >
                        {tr.name}
                      </div>
                      <div className="text-[12px] text-[#e2daf0] leading-snug">{tr.goal}</div>
                    </div>
                    <div className="shrink-0 min-w-[48px] flex items-center justify-end">
                      {done ? (
                        <CheckSealIcon size={18} className="block" />
                      ) : (
                        <Dt c="inline-flex items-center justify-center h-[24px] px-2 rounded-[7px] bg-[#211738] border border-[#d4a24c]/50 text-[10.5px] leading-none font-bold text-[#fae4a4] tabular-nums">
                          {tr.progressText(career, upgrades, moonCycle)}
                        </Dt>
                      )}
                    </div>
                  </div>
                )
              })}
        </div>
      </div>
      <ModalBtn
        label="Done"
        tone="primary"
        title="Close the Manor Ledger"
        onClick={tap(() => c.setOpenModal('none'))}
        icon={<CheckIcon size={16} />}
      />
    </VictorianModalFrame>
  )
}

export function MoonbellModals({ c }: { c: Controller }) {
  const { gameState: gs, activeRoom: room, dailyProfile: dp, shiftSummary: ss, openModal } = c
  const { moonShards, moonCycle: mc, activeRelic, upgrades, career, dailyContracts } = c.save.meta
  const { sfxMuted, musicMuted, hapticsOn, assistOn } = c.save.settings
  const nextRoom = getMapLayout(Math.min(TOTAL_SHIFTS, (ss?.shift ?? gs.level) + 1))
  const relic = getRelicById(activeRelic)
  const rankInfo = getCareerRankInfo(career.xp)
  const trophies = MANOR_TROPHIES.filter((t) => t.check(career, upgrades, mc)).length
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
          relic={relic}
          contracts={dailyContracts}
          onStepWing={c.stepManorWing}
          onCycleRelic={c.cycleRelic}
          onStart={c.initGame}
          onOpenLedger={tap(() => c.setOpenModal('ledger'))}
          onOpenGuide={tap(() => c.setOpenModal('guide'))}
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
          onOpenGuide={tap(() => c.setOpenModal('guide'))}
        />
      )}
      {gs.status === 'LEVEL_COMPLETE' && ss !== null && (
        <ShiftCompleteModal
          shiftSummary={ss}
          nextRoom={nextRoom}
          contracts={dailyContracts}
          moonShards={moonShards}
          upgrades={upgrades}
          equippedRelic={relic}
          onStartNextShift={() => {
            gameAudio.playConfirmSelect()
            haptics.trigger('serve')
            c.startRun(
              Math.min(TOTAL_SHIFTS, c.gameStateRef.current.level + 1),
              c.gameStateRef.current.score,
              false,
            )
          }}
          onClaimContract={c.claimContract}
          onBuyUpgrade={c.buyUpgrade}
          onCycleRelic={c.cycleRelic}
        />
      )}
      {gs.status === 'GAME_OVER' && (
        <GameOverModal
          moonCycle={mc}
          level={gs.level}
          roomName={room.roomName}
          score={gs.score}
          onTryAgain={c.initGame}
          onBackToLobby={goLobby}
        />
      )}
      {gs.status === 'VICTORY' && (
        <VictoryModal
          moonCycle={mc}
          score={gs.score}
          rankInfo={rankInfo}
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
      {openModal === 'guide' && (
        <InnkeeperGuideModal
          isMobile={c.isMobile}
          onClose={tap(() => c.setOpenModal('none'))}
          onReplayWalkthrough={c.replayWalkthrough}
        />
      )}
      {openModal === 'ledger' && <ManorLedgerModal c={c} trophies={trophies} rankInfo={rankInfo} />}
    </>
  )
}
