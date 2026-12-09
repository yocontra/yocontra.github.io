import { type RefObject, useEffect } from 'react'
import { TOWER_ORDER } from '../config/towers.ts'
import type { GameControlApi } from '../simulation/types.ts'
import type { ActiveSubModal, GameState, HudSnapshot, PerkId, TowerType } from '../types.ts'
import { gameAudio } from './audio.ts'

export interface GameplayShortcutsOptions {
  readonly gameStateRef: RefObject<GameState>
  readonly gameApiRef: RefObject<GameControlApi | null>
  readonly isSimPaused: boolean
  readonly hud: HudSnapshot
  readonly onToggleQuickBuild: (type: TowerType) => void
}

function handleTowerHotkey(
  key: string,
  selectedPadId: string | null,
  gameApi: GameControlApi | null,
  onToggleQuickBuild: (type: TowerType) => void,
): boolean {
  const idx = Number(key) - 1
  const type = TOWER_ORDER[idx]
  if (!type) {
    return false
  }
  if (selectedPadId && gameApi) {
    gameApi.buildTower(selectedPadId, type)
  } else {
    onToggleQuickBuild(type)
    gameAudio.playCrispClick()
  }
  return true
}

function dispatchActionHotkey(key: string, hud: HudSnapshot, gameApi: GameControlApi | null): void {
  if (!gameApi) {
    return
  }
  if (key === 'q') {
    gameApi.activateShockBellMode()
  } else if (key === 'e') {
    gameApi.castSpeedBoost()
  } else if (key === 'x') {
    gameApi.toggleSpeed()
  } else if (key === '=' || key === '+') {
    gameApi.adjustZoom(-0.12)
  } else if (key === '-' || key === '_') {
    gameApi.adjustZoom(0.12)
  } else if (key === 'u' && hud.selectedTower && hud.selectedTower.level !== 2) {
    gameApi.upgradeTower(hud.selectedTower.id)
  } else if ((key === 'backspace' || key === 'delete') && hud.selectedTower) {
    gameApi.sellTower(hud.selectedTower.id)
  }
}

/** Registers desktop tactical keyboard shortcuts (1-6 towers, Q/E powers, X speed, +/- zoom, Space wave). */
export function useGameplayShortcuts({
  gameStateRef,
  gameApiRef,
  isSimPaused,
  hud,
  onToggleQuickBuild,
}: GameplayShortcutsOptions): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (gameStateRef.current.status !== 'PLAYING' || isSimPaused) {
        return
      }
      if (e.key === ' ') {
        e.preventDefault()
        gameApiRef.current?.sendNextWave()
        return
      }
      const key = e.key.toLowerCase()
      if (handleTowerHotkey(key, hud.selectedPadId, gameApiRef.current, onToggleQuickBuild)) {
        return
      }
      dispatchActionHotkey(key, hud, gameApiRef.current)
    }
    globalThis.addEventListener('keydown', onKeyDown)
    return () => {
      globalThis.removeEventListener('keydown', onKeyDown)
    }
  }, [gameStateRef, gameApiRef, isSimPaused, hud, onToggleQuickBuild])
}

export function isModalBlocking(options: {
  readonly isGameMenuOpen: boolean
  readonly isHowToPlayOpen: boolean
  readonly centuryModalOpen: boolean
  readonly activeSubModal: ActiveSubModal
  readonly perkChoices: PerkId[]
}): boolean {
  return (
    options.isGameMenuOpen ||
    options.isHowToPlayOpen ||
    options.centuryModalOpen ||
    options.activeSubModal !== 'none' ||
    options.perkChoices.length > 0
  )
}
