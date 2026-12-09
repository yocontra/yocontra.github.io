import type { RefObject } from 'react'
import { MathUtils } from 'three'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { getPowerMaxCooldown } from '../simulation/economy.ts'
import type { GameControlApi } from '../simulation/types.ts'
import type { PerkId } from '../types.ts'
import { pushCombatCallout, triggerCombatLightFlash } from './combatEffects.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'

export function buildPowerAndUtilityApi(
  runtime: SceneRuntimeRefs,
  setters: SceneStateSetters,
  zoomRef: RefObject<number>,
  syncHud: () => void,
): Omit<
  GameControlApi,
  'buildTower' | 'upgradeTower' | 'sellTower' | 'cycleTargetRule' | 'sendNextWave'
> {
  return {
    toggleSpeed: () => {
      const curr = runtime.simRef.current.speedMult
      let nextSpeed: 1 | 2 | 3 = 1
      if (curr === 1) {
        nextSpeed = 2
      } else if (curr === 2) {
        nextSpeed = 3
      }
      runtime.simRef.current.speedMult = nextSpeed
      gameAudio.playCrispClick()
      haptics.tick()
      syncHud()
    },
    toggleAutoNextWave: () => {
      const s = runtime.simRef.current
      s.autoNextWave = !s.autoNextWave
      s.waveCountdown = s.autoNextWave ? 1.5 : 0
      gameAudio.playCrispClick()
      haptics.tick()
      syncHud()
    },
    enterEndlessMode: () => {
      const s = runtime.simRef.current
      s.isEndless = true
      s.stageEnded = false
      s.waveCountdown = s.autoNextWave ? 2.0 : 0
      pushCombatCallout(s, setters.setComboCallouts, {
        text: 'ENDLESS FREEPLAY!',
        color: '#fde047',
        x: 0,
        y: 3.0,
        z: 0,
      })
      gameAudio.playPowerupChime()
      haptics.upgrade()
      syncHud()
    },
    activateShockBellMode: () => {
      if (runtime.simRef.current.shockCooldown > 0) {
        gameAudio.playErrorBuzz()
        haptics.error()
        return
      }
      setters.setActivePowerMode((prev) => (prev === 'shock_bell' ? 'none' : 'shock_bell'))
      setters.setSelectedPadId(null)
      setters.setSelectedTowerId(null)
      gameAudio.playCrispClick()
      haptics.tap()
    },
    castSpeedBoost: () => {
      const s = runtime.simRef.current
      const cb = runtime.callbacksRef.current
      if (s.boostCooldown > 0) {
        gameAudio.playErrorBuzz()
        haptics.error()
        return
      }
      s.boostCooldown = getPowerMaxCooldown('boost', s.perks, cb.homeUpgrades.lucky_bells)
      s.boostActiveTimer = 6.0
      s.powersUsedCount += 1
      setters.setBoostActiveVisual(true)
      gameAudio.playSpeedBoostPower()
      haptics.power()
      triggerCombatLightFlash(runtime, {
        x: 0,
        y: 4.0,
        z: 0,
        color: '#fde047',
        intensity: 46,
        shake: 0.35,
      })
      cb.onScreenFlash?.('power')
      pushCombatCallout(s, setters.setComboCallouts, {
        text: 'SPEED BOOST!',
        color: '#fde047',
        x: 0,
        y: 2.8,
        z: 0,
      })
      cb.onGoalProgress('use_powers', 1)
      syncHud()
    },
    applyPerk: (perk: PerkId) => {
      const s = runtime.simRef.current
      if (!s.perks.includes(perk)) {
        s.perks.push(perk)
      }
      if (perk === 'house_repair') {
        s.houseHealth = Math.min(s.maxHouseHealth, s.houseHealth + 4)
        runtime.lastHouseRatioRef.current = s.houseHealth / s.maxHouseHealth
      }
      if (perk === 'fast_recharge') {
        s.shockCooldown = Math.max(0, s.shockCooldown * 0.7)
        s.boostCooldown = Math.max(0, s.boostCooldown * 0.7)
      }
      gameAudio.playPerkPick()
      haptics.jackpot()
      syncHud()
    },
    selectPad: (padId: string | null) => {
      setters.setSelectedTowerId(null)
      setters.setSelectedPadId(padId)
      syncHud()
    },
    clearSelection: () => {
      setters.setSelectedPadId(null)
      setters.setSelectedTowerId(null)
      setters.setActivePowerMode('none')
      syncHud()
    },
    adjustZoom: (delta: number) => {
      zoomRef.current = MathUtils.clamp(zoomRef.current + delta, 0.62, 1.32)
    },
  }
}
