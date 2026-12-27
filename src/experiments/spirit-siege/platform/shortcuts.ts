import { type RefObject, useEffect, useRef } from 'react'
import { TOWER_ORDER } from '../config/towers.ts'
import type { GameControlApi } from '../simulation/types.ts'
import type { ActiveSubModal, GameState, HudSnapshot, PerkId, TowerType } from '../types.ts'
import { gameAudio } from './audio.ts'

const DIGIT_CODE_RE = /^Digit(?<digit>[1-6])$/u

export interface GameplayShortcutsOptions {
  readonly gameStateRef: RefObject<GameState>
  readonly gameApiRef: RefObject<GameControlApi | null>
  readonly isSimPaused: boolean
  readonly hud: HudSnapshot
  readonly onToggleQuickBuild: (type: TowerType) => void
}

function dispatchActionHotkey(key: string, hud: HudSnapshot, api: GameControlApi): void {
  if (key === 'q') {
    api.activateShockBellMode()
  } else if (key === 'e') {
    api.castSpeedBoost()
  } else if (key === 'x') {
    api.toggleSpeed()
  } else if (key === '=' || key === '+') {
    api.adjustZoom(-0.12)
  } else if (key === '-' || key === '_') {
    api.adjustZoom(0.12)
  } else if (key === 'u' && hud.selectedTower && hud.selectedTower.level !== 2) {
    api.upgradeTower(hud.selectedTower.id)
  } else if ((key === 'backspace' || key === 'delete') && hud.selectedTower) {
    api.sellTower(hud.selectedTower.id)
  }
}

export function useGameplayShortcuts(options: GameplayShortcutsOptions): void {
  const optionsRef = useRef(options)
  optionsRef.current = options
  // One listener for the whole session. A key press can re-render the HUD while
  // the event is still in flight; a listener attached anew then misses the key.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const { gameStateRef, gameApiRef, isSimPaused, hud, onToggleQuickBuild } = optionsRef.current
      if (gameStateRef.current.status !== 'PLAYING' || isSimPaused) {
        return
      }
      const api = gameApiRef.current
      if (e.key === ' ') {
        e.preventDefault()
        api?.sendNextWave()
        return
      }
      const key = e.key.toLowerCase()
      const digitFromCode = DIGIT_CODE_RE.exec(e.code)?.groups?.digit
      const type = TOWER_ORDER[Number(digitFromCode ?? key) - 1]
      if (type) {
        e.preventDefault()
        if (hud.selectedPadId && api) {
          api.buildTower(hud.selectedPadId, type)
        } else {
          onToggleQuickBuild(type)
          gameAudio.playCrispClick()
        }
      } else if (api) {
        if (key === 'q' || key === 'e' || key === 'x' || key === 'u') {
          e.preventDefault()
        }
        dispatchActionHotkey(key, hud, api)
      }
    }
    globalThis.addEventListener('keydown', onKeyDown)
    return () => globalThis.removeEventListener('keydown', onKeyDown)
  }, [])
}

export function isModalBlocking(o: {
  readonly isGameMenuOpen: boolean
  readonly isHowToPlayOpen: boolean
  readonly centuryModalOpen: boolean
  readonly activeSubModal: ActiveSubModal
  readonly perkChoices: PerkId[]
}): boolean {
  return (
    o.isGameMenuOpen ||
    o.isHowToPlayOpen ||
    o.centuryModalOpen ||
    o.activeSubModal !== 'none' ||
    o.perkChoices.length > 0
  )
}
