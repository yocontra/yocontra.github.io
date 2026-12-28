import type { Dispatch, SetStateAction } from 'react'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { buildGhostMetaSnapshot } from '../simulation/snapshots.ts'
import type { SimAudioCue, SimEvent, SimHapticCue } from '../simulation/types.ts'
import type { GameState } from '../types.ts'
import { lightEdge, strikeLight, strikeManor } from './flash.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'

const seconds = () => performance.now() / 1000

/** An intensity of 0 only shakes the camera. */
export function triggerCombatLightFlash(
  runtime: Pick<SceneRuntimeRefs, 'combatFlashRef' | 'flashGateRef' | 'camShakeRef'>,
  [x, y, z, color, intensity = 14, shake = 0]: readonly [
    number,
    number,
    number,
    string,
    number?,
    number?,
  ],
): void {
  if (intensity > 0) {
    const at = [x, y, z, color, intensity] as const
    strikeLight(runtime.combatFlashRef.current, runtime.flashGateRef.current, seconds(), at)
  }
  if (shake > 0) {
    runtime.camShakeRef.current = Math.min(1.4, Math.max(runtime.camShakeRef.current, shake))
  }
}

type AudioHandlerMap = {
  [K in SimAudioCue['kind']]: (cue: Extract<SimAudioCue, { kind: K }>) => void
}
const AUDIO_HANDLERS: AudioHandlerMap = {
  crisp_click: () => gameAudio.playCrispClick(),
  error_buzz: () => gameAudio.playErrorBuzz(),
  tower_build: (c) => gameAudio.playTowerBuild(c.towerType),
  tower_upgrade: (c) => gameAudio.playTowerUpgrade(c.level),
  tower_sell: () => gameAudio.playTowerSell(),
  sun_cast: () => gameAudio.playSunCast(),
  fire_cast: (c) => gameAudio.playFireCast(c.level),
  alch_splash: (c) => gameAudio.playAlchSplash(c.level),
  zap_arc: (c) => gameAudio.playZapArc(c.chains),
  ice_chime: (c) => gameAudio.playIceChime(c.level),
  sniper_crack: (c) => gameAudio.playSniperCrack(c.level),
  hit_impact: (c) => gameAudio.playHitImpact(c.towerType, c.blocked),
  sword_clash: () => gameAudio.playSwordClash(),
  ghost_banish: (c) => gameAudio.playGhostBanish(c.isGiant, c.ghostType),
  boss_roar: () => gameAudio.playBossRoar(),
  wave_horn: () => gameAudio.playWaveHorn(),
  wave_clear: () => gameAudio.playWaveClear(),
  house_alarm: () => gameAudio.playHouseAlarm(),
  shock_bell: () => gameAudio.playShockBellPower(),
  speed_boost: () => gameAudio.playSpeedBoostPower(),
  perk_pick: () => gameAudio.playPerkPick(),
  golden_wisp: () => gameAudio.playGoldenWispCatch(),
  powerup_chime: () => gameAudio.playPowerupChime(),
  coin_pickup: () => gameAudio.playCoinPickup(),
  ice_break_combo: (c) => gameAudio.playIceBreakCombo(c.streak),
  shock_chain_combo: (c) => gameAudio.playShockChainCombo(c.streak),
}

type HapticHandlerMap = {
  [K in SimHapticCue['kind']]: (cue: Extract<SimHapticCue, { kind: K }>) => void
}
const HAPTIC_HANDLERS: HapticHandlerMap = {
  tap: () => haptics.tap(),
  tick: () => haptics.tick(),
  error: () => haptics.error(),
  build: () => haptics.build(),
  upgrade: (c) => haptics.upgrade(c.level),
  sell: () => haptics.sell(),
  power: () => haptics.power(),
  wave_start: () => haptics.waveStart(),
  wave_clear: () => haptics.waveClear(),
  house_hit: () => haptics.houseHit(),
  boss_spawn: () => haptics.bossSpawn(),
  boss_kill: () => haptics.bossKill(),
  pop: (c) => haptics.pop(c.streak),
  combo: (c) => haptics.combo(c.streak),
  jackpot: () => haptics.jackpot(),
}

export const playSimAudioCue = <K extends SimAudioCue['kind']>(
  cue: Extract<SimAudioCue, { kind: K }>,
): void => AUDIO_HANDLERS[cue.kind](cue)

export const playSimHapticCue = <K extends SimHapticCue['kind']>(
  cue: Extract<SimHapticCue, { kind: K }>,
): void => HAPTIC_HANDLERS[cue.kind](cue)

export interface SimEventDispatchTarget {
  runtime: SceneRuntimeRefs
  setters: SceneStateSetters
  setGameState: Dispatch<SetStateAction<GameState>>
  onSyncHud: () => void
}

interface BatchFlags {
  scoreDelta: number
  terminalStatus: 'VICTORY' | 'LEVEL_COMPLETE' | 'GAME_OVER' | null
  syncTowers: boolean
  syncGhostMeta: boolean
  syncCallouts: boolean
  syncHud: boolean
}

type EventHandlerMap = {
  [K in SimEvent['type']]: (
    ev: Extract<SimEvent, { type: K }>,
    target: SimEventDispatchTarget,
    flags: BatchFlags,
  ) => void
}

const EVENT_HANDLERS: EventHandlerMap = {
  audio: (ev) => playSimAudioCue(ev.cue),
  haptic: (ev) => playSimHapticCue(ev.cue),
  light_flash: (ev, t) => triggerCombatLightFlash(t.runtime, ev.args),
  screen_flash: (ev, t) => {
    const kind = lightEdge(t.runtime.flashGateRef.current, seconds(), ev.kind)
    if (kind) {
      t.runtime.callbacksRef.current.onScreenFlash?.(kind)
    }
  },
  cam_shake: (ev, t) => {
    t.runtime.camShakeRef.current = Math.max(t.runtime.camShakeRef.current, ev.minShake)
  },
  goal_progress: (ev, t) => t.runtime.callbacksRef.current.onGoalProgress(ev.kind, ev.amount),
  discover_ghost: (ev, t) => t.runtime.callbacksRef.current.onDiscoverGhost(ev.ghostType),
  discover_combo: (ev, t) => t.runtime.callbacksRef.current.onDiscoverCombo(ev.combo),
  score_delta: (ev, _t, f) => {
    f.scoreDelta += ev.delta
  },
  bonus_gems: (ev, t) => t.runtime.callbacksRef.current.onBonusGems?.(ev.gems),
  round_banner: (ev, t) => t.runtime.callbacksRef.current.onRoundBanner?.(ev.banner),
  perk_draft: (ev, t) => t.runtime.callbacksRef.current.onRequestPerkDraft(ev.choices),
  century_reached: (_ev, t) => t.runtime.callbacksRef.current.onCenturyReached?.(),
  stage_win: (ev, t, f) => {
    t.runtime.callbacksRef.current.onStageWin(ev.reward)
    f.scoreDelta += ev.finalScoreDelta
    f.terminalStatus = ev.isFinal ? 'VICTORY' : 'LEVEL_COMPLETE'
  },
  stage_lose: (ev, _t, f) => {
    f.scoreDelta += ev.finalScoreDelta
    f.terminalStatus = 'GAME_OVER'
  },
  house_hit: (ev, t) => {
    t.runtime.lastHouseRatioRef.current = ev.ratio
    t.runtime.houseHitPulseRef.current = 1
    strikeManor(t.runtime.flashGateRef.current, seconds())
  },
  sync_towers: (_ev, _t, f) => {
    f.syncTowers = true
  },
  sync_ghost_meta: (_ev, _t, f) => {
    f.syncGhostMeta = true
  },
  sync_callouts: (_ev, _t, f) => {
    f.syncCallouts = true
  },
  sync_hud: (_ev, _t, f) => {
    f.syncHud = true
  },
  wave_active: (ev, t) => t.setters.setWaveActiveState(ev.active),
  boost_visual: (ev, t) => t.setters.setBoostActiveVisual(ev.active),
  wisp_visible: (ev, t) => t.setters.setGoldenWispVisible(ev.visible),
  power_mode: (ev, t) => {
    if (ev.mode !== 'none') {
      t.runtime.callbacksRef.current.onClearQuickBuild()
    }
    t.setters.setActivePowerMode(ev.mode)
    t.runtime.callbacksRef.current = { ...t.runtime.callbacksRef.current, activePowerMode: ev.mode }
  },
  select_pad: (ev, t) => {
    t.setters.setSelectedPadId(ev.padId)
    t.runtime.callbacksRef.current = { ...t.runtime.callbacksRef.current, selectedPadId: ev.padId }
  },
  select_tower: (ev, t) => {
    t.setters.setSelectedTowerId(ev.towerId)
    t.runtime.callbacksRef.current = {
      ...t.runtime.callbacksRef.current,
      selectedTowerId: ev.towerId,
    }
  },
  tower_anim: (ev, t) => {
    const map = t.runtime.towerAnimMapRef.current
    const anim = map.get(ev.towerId) ?? { aimYaw: ev.aimYaw, recoil: 0 }
    anim.aimYaw = ev.aimYaw
    if (ev.recoil !== undefined) {
      anim.recoil = ev.recoil
    }
    if (ev.shotCount !== undefined) {
      anim.shotCount = ev.shotCount
    }
    map.set(ev.towerId, anim)
  },
  tower_anim_delete: (ev, t) => {
    t.runtime.towerAnimMapRef.current.delete(ev.towerId)
  },
}

function applySingleSimEvent<K extends SimEvent['type']>(
  ev: Extract<SimEvent, { type: K }>,
  target: SimEventDispatchTarget,
  flags: BatchFlags,
): void {
  EVENT_HANDLERS[ev.type](ev, target, flags)
}

export function dispatchSimEvents(
  events: readonly SimEvent[],
  target: SimEventDispatchTarget,
): void {
  if (events.length === 0) {
    return
  }
  const flags: BatchFlags = {
    scoreDelta: 0,
    terminalStatus: null,
    syncTowers: false,
    syncGhostMeta: false,
    syncCallouts: false,
    syncHud: false,
  }
  for (const ev of events) {
    applySingleSimEvent(ev, target, flags)
  }
  const sim = target.runtime.simRef.current
  if (flags.scoreDelta !== 0 || flags.terminalStatus !== null) {
    // A continue must not raise the score that the run had at the loss.
    const scoreDelta = sim.continued ? 0 : flags.scoreDelta
    const { terminalStatus } = flags
    target.setGameState((prev) => ({
      ...prev,
      score: prev.score + scoreDelta,
      ...(terminalStatus ? { status: terminalStatus } : {}),
    }))
  }
  if (flags.syncTowers) {
    target.setters.setTowers([...sim.towers])
  }
  if (flags.syncGhostMeta) {
    target.setters.setGhostMetaList(buildGhostMetaSnapshot(sim))
  }
  if (flags.syncCallouts) {
    target.setters.setComboCallouts([...sim.callouts])
  }
  if (flags.syncHud) {
    target.onSyncHud()
  }
}
