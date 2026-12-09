import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  getCareerRankInfo,
  getConfig,
  getDailyHauntProfile,
  getRelicById,
  getUpgradeCost,
  INN_UPGRADES,
  MANOR_RELICS,
  MANOR_TROPHIES,
  MAX_BOND_LEVEL,
  MAX_UPGRADE_LEVEL,
  SHIFT_CONFIGS,
  THEME,
  TOTAL_SHIFTS,
} from './constants'
import { Game } from './Game'
import {
  GameBannerRibbon,
  GameHudHarmonyMeter,
  GameHudMidnightClock,
  GameHudNightPlaque,
  GameHudStreakBadge,
  GameHudTrayPlatter,
  GameplayAtmosphereFrame,
  installVictorianThemeStyles,
  VICTORIAN_KBD_CAP,
} from './GameGraphics'
import { MenuBarsIcon, SurgeEventIcon } from './GameIcons'
import {
  GameOverModal,
  InnkeeperGuideModal,
  ManorLedgerModal,
  PauseModal,
  ShiftCompleteModal,
  StartModal,
  VictoryModal,
} from './GameModals'
import { haptics } from './haptics'
import { HauntedMusic } from './HauntedMusic'
import { createInitialInputSnapshot, type InputSnapshot } from './input'
import { getMapLayout, MAP_LAYOUTS } from './MapLayouts'
import { installHomeScreenMetadata } from './pwaMetadata'
import { createTouchState, InnTouchControls, useTouchMode, useTouchReset } from './TouchControls'
import type {
  CareerStats,
  ContractKind,
  DailyContract,
  GhostArchetypeId,
  GuestbookBonds,
  HudTelemetry,
  InnUpgradeId,
  InnUpgrades,
  LedgerTab,
  RelicId,
  ShiftSummary,
} from './types'
import { gameAudio, type GameState, useIsMobile } from './utils/helper'
import { useRunPersistence, useSavedRun } from './platform'

const DEFAULT_UPGRADES: InnUpgrades = {
  copperKettle: 0,
  gramophone: 0,
  spiritCat: 0,
  chandelier: 0,
}

const DEFAULT_BONDS: GuestbookBonds = {
  gentleman: 0,
  countess: 0,
  sailor: 0,
  bookworm: 0,
  automaton: 0,
  botanist: 0,
  musician: 0,
  chef: 0,
  vip: 0,
}

const DEFAULT_CAREER: CareerStats = {
  totalServed: 0,
  totalBlessed: 0,
  totalDuos: 0,
  totalKeepsakes: 0,
  totalCalmed: 0,
  totalCleansed: 0,
  bestStreak: 0,
  threeStarShifts: 0,
  xp: 0,
}

const DISPLAY_FONT_STYLE = { fontFamily: THEME.displayFont }

function createInitialHud(level: number): HudTelemetry {
  const cfg = SHIFT_CONFIGS[Math.max(0, Math.min(SHIFT_CONFIGS.length - 1, level - 1))]
  return {
    harmony: getConfig('maxHarmony'),
    maxHarmony: getConfig('maxHarmony'),
    timeLeft: getConfig('shiftDuration') + cfg.durationBonus,
    served: 0,
    targetServes: cfg.targetServes,
    streak: 0,
    tray: [],
    heldItem: { kind: 'none' },
    toast: '',
    toastTone: 'gold',
    bellReady: true,
    dashReady: true,
    activeHaunts: 0,
    keepsakeActive: false,
    keepsakeRevealed: false,
    contextActionLabel: 'Act',
    contextActionTone: 'idle',
    contextPrompt: '',
    witchingHour: false,
    lastCall: false,
    feverActive: false,
    ectoCount: 0,
    surgeEventName: '',
  }
}

function blurActiveElement(): void {
  if (typeof window === 'undefined') return
  window.requestAnimationFrame(() => {
    ;(document.activeElement as HTMLElement | null)?.blur?.()
  })
}

export default function App() {
  const isMobile = useIsMobile()
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot())
  const touchRef = useRef(createTouchState())
  const showTouchControls = useTouchMode(touchRef)

  // Inject PWA Home Screen metadata & Victorian CSS once
  useEffect(() => {
    installHomeScreenMetadata()
    installVictorianThemeStyles()
  }, [])

  // Calendar-seeded daily profile (Moon Phase + Haunt Forecast + Featured Relic + Daily VIP + 3 Daily Contracts)
  const dailyProfile = useMemo(() => getDailyHauntProfile(), [])
  const [contracts, setContracts] = useState<DailyContract[]>(() =>
    dailyProfile.contracts.map((c) => ({ ...c })),
  )

  // Long-term Inn Restoration, Relics, Endless Moon Cycles, Guestbook Bonds & Career Rank
  const [moonShards, setMoonShards] = useState(0)
  const [moonCycle, setMoonCycle] = useState(1)
  const [activeRelic, setActiveRelic] = useState<RelicId>(dailyProfile.featuredRelic)
  const [upgrades, setUpgrades] = useState<InnUpgrades>(DEFAULT_UPGRADES)
  const [bonds, setBonds] = useState<GuestbookBonds>(DEFAULT_BONDS)
  const [career, setCareer] = useState<CareerStats>(DEFAULT_CAREER)
  const [shiftSummary, setShiftSummary] = useState<ShiftSummary | null>(null)

  // Overlay & settings state
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false)
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false)
  const [isGuestbookOpen, setIsGuestbookOpen] = useState(false)
  const [ledgerTab, setLedgerTab] = useState<LedgerTab>('guests')
  const [isSfxMuted, setIsSfxMuted] = useState(false)
  const [isMusicMuted, setIsMusicMuted] = useState(false)
  const [hapticsOn, setHapticsOn] = useState(true)
  const [assistOn, setAssistOn] = useState(false)
  const assistOnRef = useRef(assistOn)
  assistOnRef.current = assistOn

  const [launchBadge, setLaunchBadge] = useState<string | null>(null)

  const { initialLevel, initialScore, persistenceEnabled } = useSavedRun()

  const startLevel = Math.min(initialLevel, TOTAL_SHIFTS)
  const startScore = initialScore

  const levelStartScoreRef = useRef(startScore)
  const prevLevelRef = useRef(startLevel)
  const runWonRef = useRef(false)
  const userPickedRoomRef = useRef(false)

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  })

  const gameStateRef = useRef(gameState)
  gameStateRef.current = gameState

  const [gameKey, setGameKey] = useState(0)
  const [hud, setHud] = useState<HudTelemetry>(() => createInitialHud(startLevel))

  useTouchReset(touchRef, gameState.status, showTouchControls, isGameMenuOpen)

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level
      levelStartScoreRef.current = gameStateRef.current.score
    }
  }, [gameState.level])

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true
    }
  }, [gameState.status])

  useEffect(() => {
    if (gameState.status === 'GAME_OVER') gameAudio.playDefeatMotif()
    if (gameState.status === 'VICTORY') gameAudio.playVictoryFanfare()
    if (gameState.status === 'LEVEL_COMPLETE') gameAudio.playLevelUpStinger()
  }, [gameState.status])

  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'))
  }, [])

  const startRun = useCallback(
    (level: number, score: number, freshMeta = false) => {
      const clampedLevel = Math.max(1, Math.min(TOTAL_SHIFTS, level))
      levelStartScoreRef.current = score
      prevLevelRef.current = clampedLevel
      runWonRef.current = false
      Object.assign(sharedInputRef.current, createInitialInputSnapshot())
      setIsGameMenuOpen(false)
      setIsHowToPlayOpen(false)
      setIsGuestbookOpen(false)
      setShiftSummary(null)
      setLaunchBadge(null)
      blurActiveElement()
      if (freshMeta) {
        setMoonShards(0)
        setMoonCycle(1)
        setUpgrades(DEFAULT_UPGRADES)
        setContracts(dailyProfile.contracts.map((c) => ({ ...c })))
      }
      setHud(createInitialHud(clampedLevel))
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: clampedLevel,
        score,
      }))
      setGameKey((prev) => prev + 1)
    },
    [dailyProfile.contracts],
  )

  const initGame = useCallback(() => {
    gameAudio.playCrispClick()
    haptics.trigger('tap')
    if (persistenceEnabled && !runWonRef.current) {
      userPickedRoomRef.current = false
      startRun(gameStateRef.current.level, levelStartScoreRef.current, false)
    } else if (userPickedRoomRef.current) {
      userPickedRoomRef.current = false
      startRun(gameStateRef.current.level, 0, true)
    } else {
      startRun(1, 0, true)
    }
  }, [startRun, persistenceEnabled])

  const resetGame = useCallback(() => {
    gameAudio.playCrispClick()
    haptics.trigger('tap')
    startRun(1, 0, true)
  }, [startRun])

  const startNextShift = useCallback(() => {
    gameAudio.playConfirmSelect()
    haptics.trigger('serve')
    const nextLevel = Math.min(TOTAL_SHIFTS, gameStateRef.current.level + 1)
    startRun(nextLevel, gameStateRef.current.score, false)
  }, [startRun])

  const enterNextMoonCycle = useCallback(() => {
    gameAudio.playUpgradeBuild()
    haptics.trigger('victory')
    setMoonCycle((c) => c + 1)
    startRun(1, gameStateRef.current.score, false)
  }, [startRun])

  useRunPersistence(gameState)

  const hasAutoplayed = useRef(false)
  useEffect(() => {
    if (!hasAutoplayed.current && new URLSearchParams(window.location.search).has('autoplay')) {
      hasAutoplayed.current = true
      initGame()
    }
  }, [initGame])

  const handleToggleMenu = useCallback(() => {
    gameAudio.playCrispClick()
    haptics.trigger('tap')
    if (isHowToPlayOpen) {
      setIsHowToPlayOpen(false)
      return
    }
    if (isGuestbookOpen) {
      setIsGuestbookOpen(false)
      return
    }
    setIsGameMenuOpen((open) => {
      const next = !open
      if (!next) blurActiveElement()
      return next
    })
  }, [isGuestbookOpen, isHowToPlayOpen])

  const handleContractEvent = useCallback(
    (kind: ContractKind, archetype?: GhostArchetypeId, streak?: number) => {
      if (archetype) {
        setBonds((prev) => ({
          ...prev,
          [archetype]: Math.min(MAX_BOND_LEVEL, (prev[archetype] ?? 0) + 1),
        }))
      }
      setCareer((prev) => ({
        ...prev,
        totalServed:
          kind === 'serve_teas' || kind === 'reunite_keepsakes'
            ? prev.totalServed + 1
            : prev.totalServed,
        totalBlessed: kind === 'bless_offerings' ? prev.totalBlessed + 1 : prev.totalBlessed,
        totalDuos: kind === 'complete_duos' ? prev.totalDuos + 1 : prev.totalDuos,
        totalKeepsakes:
          kind === 'reunite_keepsakes' ? prev.totalKeepsakes + 1 : prev.totalKeepsakes,
        totalCalmed: kind === 'calm_props' ? prev.totalCalmed + 1 : prev.totalCalmed,
        totalCleansed: kind === 'cleanse_ecto' ? prev.totalCleansed + 1 : prev.totalCleansed,
        bestStreak: Math.max(prev.bestStreak, streak ?? 0),
      }))
      setContracts((prev) =>
        prev.map((c) =>
          c.id === kind ? { ...c, progress: Math.min(c.target, c.progress + 1) } : c,
        ),
      )
    },
    [],
  )

  const handleShiftComplete = useCallback((summary: ShiftSummary) => {
    setShiftSummary(summary)
    setMoonShards((prev) => prev + summary.shardsEarned)
    setCareer((prev) => ({
      ...prev,
      xp: prev.xp + summary.xpEarned,
      threeStarShifts: summary.stars >= 3 ? prev.threeStarShifts + 1 : prev.threeStarShifts,
      bestStreak: Math.max(prev.bestStreak, summary.bestStreak),
    }))
  }, [])

  const claimContract = useCallback(
    (contractId: DailyContract['id']) => {
      const target = contracts.find((c) => c.id === contractId)
      if (!target || target.claimed || target.progress < target.target) return
      gameAudio.playKeepsakeAscend()
      haptics.trigger('upgrade')
      setContracts((prev) => prev.map((c) => (c.id === contractId ? { ...c, claimed: true } : c)))
      setMoonShards((ms) => ms + target.rewardShards)
      setCareer((cr) => ({ ...cr, xp: cr.xp + 120 }))
      setGameState((gs) => ({ ...gs, score: gs.score + target.rewardScore }))
    },
    [contracts],
  )

  const buyUpgrade = useCallback(
    (id: InnUpgradeId) => {
      const def = INN_UPGRADES.find((u) => u.id === id)
      if (!def) return
      const curLv = upgrades[id] ?? 0
      const cost = getUpgradeCost(def, curLv)
      if (curLv >= MAX_UPGRADE_LEVEL || moonShards < cost) {
        gameAudio.playErrorBuzz()
        haptics.trigger('error')
        return
      }
      gameAudio.playUpgradeBuild()
      haptics.trigger('upgrade')
      setMoonShards((ms) => ms - cost)
      setUpgrades((prev) => ({
        ...prev,
        [id]: Math.min(MAX_UPGRADE_LEVEL, curLv + 1),
      }))
    },
    [moonShards, upgrades],
  )

  const cycleRelic = useCallback((dir: 1 | -1) => {
    gameAudio.playCrispClick()
    haptics.trigger('detent')
    setActiveRelic((cur) => {
      const idx = MANOR_RELICS.findIndex((r) => r.id === cur)
      const nextIdx = (idx + dir + MANOR_RELICS.length) % MANOR_RELICS.length
      return MANOR_RELICS[nextIdx].id
    })
  }, [])

  const stepManorWing = useCallback((dir: 1 | -1) => {
    gameAudio.playCrispClick()
    haptics.trigger('detent')
    userPickedRoomRef.current = true
    setGameState((prev) => {
      const next =
        dir < 0
          ? prev.level <= 1
            ? MAP_LAYOUTS.length
            : prev.level - 1
          : prev.level >= MAP_LAYOUTS.length
            ? 1
            : prev.level + 1
      return { ...prev, level: next }
    })
  }, [])

  const isOverlayPaused = isGameMenuOpen || isHowToPlayOpen || isGuestbookOpen
  const isMusicPlaying = ['PLAYING', 'LEVEL_COMPLETE'].includes(gameState.status) && !isGameMenuOpen

  const activeShiftCfg =
    SHIFT_CONFIGS[Math.max(0, Math.min(SHIFT_CONFIGS.length - 1, (gameState.level || 1) - 1))]
  const shiftTotalDuration = getConfig('shiftDuration') + activeShiftCfg.durationBonus

  const activeRoom = getMapLayout(gameState.level || 1)
  const nextRoom = getMapLayout(
    Math.min(TOTAL_SHIFTS, (shiftSummary?.shift ?? gameState.level) + 1),
  )
  const equippedRelic = getRelicById(activeRelic)
  const rankInfo = getCareerRankInfo(career.xp)
  const unlockedTrophies = MANOR_TROPHIES.filter((t) => t.check(career, upgrades, moonCycle)).length

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none flex flex-col bg-[#0f0c1d] text-white/95 select-none antialiased"
      style={{
        fontFamily: THEME.fontFamily,
        WebkitFontSmoothing: 'antialiased',
        WebkitTapHighlightColor: 'transparent',
        overscrollBehavior: 'none',
      }}
    >
      <HauntedMusic
        isPlaying={isMusicPlaying}
        isMuted={isMusicMuted}
        volume={getConfig('defaultMusicVolume')}
        shiftLevel={gameState.level}
        witchingHour={hud.witchingHour}
      />

      {/* 3D CANVAS CONTAINER + NON-SHIFTING HUD OVERLAY + SIBLING TOUCH CONTROLS */}
      <div className="flex-1 w-full h-full min-h-0 relative overflow-hidden">
        <Game
          key={gameKey}
          gameStatus={gameState.status}
          shiftLevel={gameState.level}
          setGameState={setGameState}
          gameStateRef={gameStateRef}
          externalInputRef={sharedInputRef}
          touchRef={touchRef}
          isPaused={isOverlayPaused}
          onToggleMenu={handleToggleMenu}
          upgrades={upgrades}
          activeRelic={activeRelic}
          moonCycle={moonCycle}
          dailyProfile={dailyProfile}
          assistOnRef={assistOnRef}
          onHudUpdate={setHud}
          onShiftComplete={handleShiftComplete}
          onContractEvent={handleContractEvent}
          onLaunchCountdown={setLaunchBadge}
        />

        {/* ROCK-SOLID VICTORIAN HUD BAR (Overlay-pinned so 3D Canvas never resizes) */}
        {gameState.status === 'PLAYING' && (
          <header
            className="absolute top-0 inset-x-0 w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1.5 bg-gradient-to-b from-[#1a122c]/95 to-[#0f0a1b]/92 backdrop-blur-xl border-b border-[#c89643]/40 shadow-[0_6px_24px_rgba(0,0,0,0.55)] z-20"
            style={{
              paddingTop: 'max(6px, env(safe-area-inset-top, 0px))',
              paddingBottom: '6px',
              paddingLeft: 'max(10px, env(safe-area-inset-left, 0px))',
              paddingRight: 'max(10px, env(safe-area-inset-right, 0px))',
            }}
          >
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
              <GameHudNightPlaque
                shift={gameState.level}
                moonCycle={moonCycle}
                roomName={activeRoom.roomName}
                score={gameState.score}
              />
              <GameHudHarmonyMeter
                harmony={hud.harmony}
                maxHarmony={hud.maxHarmony}
                activeHaunts={hud.activeHaunts}
              />
              <GameHudMidnightClock
                timeLeft={hud.timeLeft}
                totalTime={shiftTotalDuration}
                witchingHour={hud.witchingHour}
                lastCall={hud.lastCall}
              />
              <GameHudTrayPlatter tray={hud.tray} />
            </div>

            <button
              type="button"
              onClick={handleToggleMenu}
              aria-label="Open Game Menu"
              style={DISPLAY_FONT_STYLE}
              className="gl-btn-secondary shrink-0 h-[32px] sm:h-[34px] px-2.5 sm:px-3.5 rounded-[8px] sm:rounded-[9px] active:translate-y-[1px] font-bold text-[11px] sm:text-[12px] tracking-[0.06em] uppercase border border-[#d4a24c]/65 hover:border-[#fae4a4] transition-all flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6da92]"
            >
              <MenuBarsIcon size={13} className="text-[#f6da92]" />
              <span className="max-[330px]:hidden gl-display-text">Menu</span>
            </button>
          </header>
        )}

        {/* Screen-Edge Filigree Atmosphere Frame during Fever / Witching Hour */}
        {gameState.status === 'PLAYING' && !isOverlayPaused && (
          <GameplayAtmosphereFrame feverActive={hud.feverActive} witchingHour={hud.witchingHour} />
        )}

        {/* Fixed-Position Streak / Surge Crest Row */}
        {gameState.status === 'PLAYING' &&
          !isOverlayPaused &&
          (hud.streak >= 2 || hud.surgeEventName) && (
            <div
              className="absolute inset-x-2.5 flex flex-wrap items-center justify-center gap-1.5 pointer-events-none z-20"
              style={{
                top: 'calc(max(6px, env(safe-area-inset-top, 0px)) + 48px)',
              }}
            >
              {hud.streak >= 2 && (
                <GameHudStreakBadge streak={hud.streak} feverActive={hud.feverActive} />
              )}
              {hud.surgeEventName && (
                <div
                  className="h-[28px] sm:h-[30px] px-2.5 rounded-[8px] bg-gradient-to-b from-[#452811]/95 to-[#241308]/95 border border-[#e6b04c]/65 text-[10px] sm:text-[10.5px] font-bold tracking-[0.05em] text-[#f6da92] whitespace-nowrap flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(246,218,146,0.24),0_4px_12px_rgba(0,0,0,0.48)]"
                  style={DISPLAY_FONT_STYLE}
                >
                  <SurgeEventIcon size={13} className="block shrink-0" />
                  <span className="gl-display-text">{hud.surgeEventName}</span>
                </div>
              )}
            </div>
          )}

        {/* Fixed-Position Event Toast Row */}
        {gameState.status === 'PLAYING' && !isOverlayPaused && hud.toast && (
          <div
            className="absolute inset-x-2.5 flex justify-center pointer-events-none z-20"
            style={{
              top: 'calc(max(6px, env(safe-area-inset-top, 0px)) + 84px)',
            }}
          >
            <GameBannerRibbon text={hud.toast} tone={hud.toastTone} />
          </div>
        )}

        {/* Ornate Gothic Ribbon Launch Announcement */}
        {gameState.status === 'PLAYING' && launchBadge && !isOverlayPaused && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20 px-4">
            <GameBannerRibbon text={launchBadge} tone="gold" large />
          </div>
        )}

        {/* Two-Thumb Touch Controls (sibling overlay outside Canvas) */}
        {showTouchControls && gameState.status === 'PLAYING' && !isOverlayPaused && (
          <InnTouchControls
            touchRef={touchRef}
            bellReady={hud.bellReady}
            dashReady={hud.dashReady}
            actionLabel={hud.contextActionLabel}
            actionTone={hud.contextActionTone}
            keepsakeNeedsPing={hud.keepsakeActive && !hud.keepsakeRevealed}
          />
        )}

        {/* Desktop Action Prompt & Brass Typewriter Keycap Legend */}
        {!showTouchControls && gameState.status === 'PLAYING' && !isOverlayPaused && (
          <div className="absolute bottom-3 inset-x-0 flex flex-col items-center gap-1.5 pointer-events-none z-10 px-4">
            {hud.contextPrompt && (
              <div
                className={`min-h-[34px] max-w-full px-3.5 py-1.5 rounded-[10px] border text-[13px] font-semibold shadow-[inset_0_1px_0_rgba(246,218,146,0.2),0_8px_22px_rgba(0,0,0,0.58)] backdrop-blur-xl flex items-center gap-2 ${
                  hud.contextActionTone === 'emerald'
                    ? 'bg-gradient-to-b from-[#114540] to-[#0a2624] border-[#5eead4]/75 text-[#f0fdfa]'
                    : hud.contextActionTone === 'violet'
                      ? 'bg-gradient-to-b from-[#3b195e] to-[#1f0d33] border-[#d8b4fe]/75 text-[#faf5ff]'
                      : hud.contextActionTone === 'gold'
                        ? 'bg-gradient-to-b from-[#472911] to-[#261508] border-[#f6da92]/80 text-[#fff8ea]'
                        : hud.contextActionTone === 'teal'
                          ? 'bg-gradient-to-b from-[#114047] to-[#0a2429] border-[#5eead4]/75 text-[#f0fdfa]'
                          : hud.contextActionTone === 'rose'
                            ? 'bg-gradient-to-b from-[#4d1429] to-[#290a16] border-[#f08aa3]/75 text-[#fff2f5]'
                            : 'bg-gradient-to-b from-[#281c42] to-[#140e24] border-[#d4a24c]/60 text-[#fff8ea]'
                }`}
              >
                {hud.contextActionTone !== 'idle' && (
                  <kbd className={`${VICTORIAN_KBD_CAP} shrink-0`} style={DISPLAY_FONT_STYLE}>
                    <span className="gl-display-text">
                      {hud.contextActionLabel === 'Bell' ? 'F' : 'Space'}
                    </span>
                  </kbd>
                )}
                <span className="leading-snug">{hud.contextPrompt}</span>
              </div>
            )}
            <div className="h-[32px] px-3.5 rounded-[10px] bg-gradient-to-b from-[#1d1430]/90 to-[#110b1f]/90 backdrop-blur-md text-[#d5c7e3] text-[12px] font-medium border border-[#c89643]/35 shadow-[0_6px_18px_rgba(0,0,0,0.48)] flex items-center justify-center gap-3">
              {(
                [
                  ['WASD', 'Move'],
                  ['Space', 'Act'],
                  ['F', 'Bell'],
                  ['Shift', 'Dash'],
                ] as const
              ).map(([cap, label]) => (
                <span key={cap} className="inline-flex items-center gap-1.5">
                  <kbd className={VICTORIAN_KBD_CAP} style={DISPLAY_FONT_STYLE}>
                    <span className="gl-display-text">{cap}</span>
                  </kbd>
                  <span className="gl-body-inline">{label}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* === MODALS === */}
      {gameState.status === 'START' && (
        <StartModal
          dailyProfile={dailyProfile}
          rankInfo={rankInfo}
          unlockedTrophies={unlockedTrophies}
          activeRoom={activeRoom}
          equippedRelic={equippedRelic}
          contracts={contracts}
          onPrevWing={() => stepManorWing(-1)}
          onNextWing={() => stepManorWing(1)}
          onCycleRelic={cycleRelic}
          onStart={initGame}
          onOpenLedger={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            setIsGuestbookOpen(true)
          }}
          onOpenGuide={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            setIsHowToPlayOpen(true)
          }}
        />
      )}

      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <PauseModal
          level={gameState.level}
          roomName={activeRoom.roomName}
          score={gameState.score}
          isSfxMuted={isSfxMuted}
          isMusicMuted={isMusicMuted}
          hapticsOn={hapticsOn}
          assistOn={assistOn}
          onResume={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            setIsGameMenuOpen(false)
            blurActiveElement()
          }}
          onTryAgain={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            setIsGameMenuOpen(false)
            startRun(gameStateRef.current.level, levelStartScoreRef.current, false)
          }}
          onQuitToMenu={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            setIsGameMenuOpen(false)
            setIsHowToPlayOpen(false)
            setIsGuestbookOpen(false)
            setGameState((prev) => ({ ...prev, status: 'START' }))
          }}
          onToggleSfx={() => {
            setIsSfxMuted(gameAudio.toggleMute())
            haptics.trigger('tap')
          }}
          onToggleMusic={() => {
            setIsMusicMuted((m) => !m)
            haptics.trigger('tap')
          }}
          onToggleHaptics={() => {
            gameAudio.playCrispClick()
            setHapticsOn(haptics.toggle())
          }}
          onToggleAssist={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            setAssistOn((a) => !a)
          }}
          onOpenGuide={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            setIsHowToPlayOpen(true)
          }}
        />
      )}

      {gameState.status === 'LEVEL_COMPLETE' && shiftSummary && (
        <ShiftCompleteModal
          shiftSummary={shiftSummary}
          nextRoom={nextRoom}
          contracts={contracts}
          moonShards={moonShards}
          upgrades={upgrades}
          equippedRelic={equippedRelic}
          onStartNextShift={startNextShift}
          onClaimContract={claimContract}
          onBuyUpgrade={buyUpgrade}
          onCycleRelic={cycleRelic}
        />
      )}

      {gameState.status === 'GAME_OVER' && (
        <GameOverModal
          moonCycle={moonCycle}
          level={gameState.level}
          roomName={activeRoom.roomName}
          score={gameState.score}
          onTryAgain={initGame}
          onBackToLobby={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            setGameState((prev) => ({ ...prev, status: 'START' }))
          }}
        />
      )}

      {gameState.status === 'VICTORY' && (
        <VictoryModal
          moonCycle={moonCycle}
          score={gameState.score}
          rankInfo={rankInfo}
          onEnterNextCycle={enterNextMoonCycle}
          onPlayAgain={resetGame}
          onOpenLedger={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            setIsGuestbookOpen(true)
          }}
        />
      )}

      {isHowToPlayOpen && (
        <InnkeeperGuideModal
          isMobile={isMobile}
          onClose={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            setIsHowToPlayOpen(false)
          }}
        />
      )}

      {isGuestbookOpen && (
        <ManorLedgerModal
          rankInfo={rankInfo}
          career={career}
          ledgerTab={ledgerTab}
          unlockedTrophies={unlockedTrophies}
          dailyProfile={dailyProfile}
          bonds={bonds}
          upgrades={upgrades}
          moonCycle={moonCycle}
          onSelectTab={setLedgerTab}
          onClose={() => setIsGuestbookOpen(false)}
        />
      )}
    </div>
  )
}
