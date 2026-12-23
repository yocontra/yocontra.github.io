// biome-ignore-all lint/suspicious/noReactSpecificProps: React TSX component; className is required by React DOM.
// biome-ignore-all lint/style/noExcessiveLinesPerFile: React component wires Rive bridge, environment signals, and splash together.
// biome-ignore-all lint/complexity/noExcessiveCognitiveComplexity: single Rive bridge setup keeps ordering explicit
// biome-ignore-all lint/complexity/noExcessiveLinesPerFunction: React component wires Rive inputs, save state, and splash together
import {
  Fit,
  Layout,
  Rive,
  RuntimeLoader,
  type ViewModelInstanceBoolean,
  type ViewModelInstanceNumber,
  type ViewModelInstanceString,
} from '@rive-app/webgl2'
import riveWasmUrl from '@rive-app/webgl2/rive.wasm?url'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { MusicEngine } from './music.ts'

RuntimeLoader.setWasmUrl(riveWasmUrl)
RuntimeLoader.setWasmFallbackUrl(null)

const RIV_SRC = '/experiments/spectral-sort/spectral-sort.riv'
const SAVE_KEY = 'spectral-sort-save-v1'
const SPLASH_FALLBACK_MS = 600

type FailureKind = 'webgl2' | 'load' | 'bridge'

const FAILURE_MESSAGES: Record<FailureKind, string> = {
  webgl2: 'This browser or device does not support WebGL2, which the séance table needs to render.',
  bridge: 'The séance table loaded without its spirit bridge, so the game cannot start.',
  load: 'The séance table could not be conjured. Check your connection and reload the page.',
}

/** Vibration patterns indexed by the Rive bridge haptic code (0..15). */
const HAPTIC_PATTERNS: readonly (readonly number[])[] = [
  [],
  [12, 16, 22], // 1 match pop: crisp double tap
  [16, 18, 26, 16, 34], // 2 big group / veiled / cursed: heavier double pulse
  [14, 18, 20, 18, 24, 18, 40], // 3 cascade / resonant: rolling shimmer
  [7, 8, 10], // 4 launch: quick spring
  [6], // 5 insertion: tiny marble click
  [16], // 6 miss: soft dull thud
  [48, 40, 95], // 7 breach: deep rumble
  [18, 26, 20, 26, 20, 26, 24, 26, 120], // 8 win: rising cadence
  [78, 50, 140], // 9 lose: long fall
  [5], // 10 UI tick
  [8, 10, 14], // 11 swap: double flip
  [10, 24, 12, 24, 16, 24, 32], // 12 burst / milestone: rolling accent
  [10, 20, 12, 20, 26], // 13 star reveal
  [15, 18, 15, 18, 15, 18, 55], // 14 manifest: grand triple pulse
  [8, 16, 10, 16, 28], // 15 special accent
]

function readSavedGame(): string | null {
  try {
    return globalThis.localStorage.getItem(SAVE_KEY)
  } catch {
    return null
  }
}

function writeSavedGame(value: string): void {
  try {
    globalThis.localStorage.setItem(SAVE_KEY, value)
  } catch {
    // Storage may be blocked (private mode / sandboxed iframe); progress stays in-session.
  }
}

function decodeHapticCode(value: number): number {
  const code = Math.trunc(value) % 16
  if (code < 0) {
    return code + 16
  }
  return code
}

function vibrate(code: number): void {
  const pattern = HAPTIC_PATTERNS[code]
  if (!pattern || pattern.length === 0) {
    return
  }
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return
  }
  try {
    navigator.vibrate([...pattern])
  } catch {
    // Vibration can be rejected by platform policy; nothing to recover.
  }
}

function keyToCode(key: string): number {
  if (key.length === 1 && key >= '1' && key <= '5') {
    return key.charCodeAt(0) - 48
  }
  switch (key) {
    case ' ':
    case 'Spacebar':
    case 'Enter':
      return 10
    case 'Escape':
    case 'p':
    case 'P':
      return 11
    case 'r':
    case 'R':
      return 12
    case 'm':
    case 'M':
      return 13
    case 'Backspace':
      return 14
    case 'ArrowLeft':
      return 15
    case 'ArrowRight':
      return 16
    case 's':
    case 'S':
    case 'ArrowDown':
      return 17
    case 'b':
    case 'B':
      return 18
    default:
      return 0
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  if (target.isContentEditable) {
    return true
  }
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

function supportsWebGL2(): boolean {
  try {
    const probe = document.createElement('canvas')
    const gl = probe.getContext('webgl2')
    if (!gl) {
      return false
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

function dismissSplash(): void {
  const splash = document.querySelector<HTMLElement>('#spectral-splash')
  if (!splash) {
    return
  }
  splash.dataset.ready = 'true'
  splash.setAttribute('aria-hidden', 'true')
}

function hideSplash(): void {
  const splash = document.querySelector<HTMLElement>('#spectral-splash')
  if (!splash) {
    return
  }
  splash.dataset.hidden = 'true'
  splash.setAttribute('aria-hidden', 'true')
}

function resolveViewModelInstance(rive: Rive) {
  const bound = rive.viewModelInstance
  if (bound) {
    return bound
  }
  const viewModel = rive.viewModelByName('Bridge') ?? rive.defaultViewModel()
  if (!viewModel) {
    return null
  }
  const instance = viewModel.defaultInstance() ?? viewModel.instance()
  rive.setViewModelInstance(instance)
  rive.bind()
  return instance
}

function safeCleanup(instance: Rive | null): void {
  if (!instance) {
    return
  }
  try {
    instance.cleanup()
  } catch {
    // Teardown is best-effort; the instance may already be released.
  }
}

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [failure, setFailure] = useState<FailureKind | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    if (!supportsWebGL2()) {
      hideSplash()
      setFailure('webgl2')
      return
    }

    let disposed = false
    let failed = false
    let loaded = false
    let loadedAt = 0
    let splashDismissed = false
    let rive: Rive | null = null
    let rafId = 0
    let lastClockCheck = 0
    let lastClockDay = -1
    let resizeObserver: ResizeObserver | null = null
    let bootProp: ViewModelInstanceString | null = null
    let saveProp: ViewModelInstanceString | null = null
    let hapticProp: ViewModelInstanceNumber | null = null
    let keyProp: ViewModelInstanceNumber | null = null
    let readyProp: ViewModelInstanceBoolean | null = null
    let dayProp: ViewModelInstanceNumber | null = null
    let weekProp: ViewModelInstanceNumber | null = null
    let dayLabelProp: ViewModelInstanceString | null = null
    let cursorProp: ViewModelInstanceNumber | null = null
    let musicTrackProp: ViewModelInstanceNumber | null = null
    let musicMuteProp: ViewModelInstanceNumber | null = null
    let touchProp: ViewModelInstanceNumber | null = null
    let reduceMotionProp: ViewModelInstanceNumber | null = null
    let safeTopProp: ViewModelInstanceNumber | null = null
    let safeBottomProp: ViewModelInstanceNumber | null = null
    let safeLeftProp: ViewModelInstanceNumber | null = null
    let safeRightProp: ViewModelInstanceNumber | null = null
    let autoPauseProp: ViewModelInstanceNumber | null = null
    let autoPauseSeq = 0
    let lastSave = ''
    let lastHaptic = 0
    let hapticQueue: number[] = []
    let hapticTimer: NodeJS.Timeout | undefined
    let hapticBusyUntil = 0
    let lastCursor = -1
    let lastMusicTrack = Number.NaN
    let lastMusicMute: boolean | null = null

    // Procedural score engine: created client-side only; the AudioContext is
    // created lazily on the first pointer/key gesture via resumeAudio below.
    const music = new MusicEngine()
    const resumeAudio = () => {
      music.resume()
    }
    globalThis.addEventListener('pointerdown', resumeAudio, { passive: true })
    globalThis.addEventListener('keydown', resumeAudio)
    if (import.meta.env.DEV) {
      const debugGlobal = globalThis as {
        ssMusic?: MusicEngine
        ssMusicDebug?: () => unknown
      }
      debugGlobal.ssMusic = music
      debugGlobal.ssMusicDebug = () => music.getDebugInfo()
    }

    const stopLoop = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
    }

    const fail = (kind: FailureKind) => {
      if (disposed || failed) {
        return
      }
      failed = true
      loaded = false
      stopLoop()
      hideSplash()
      setFailure(kind)
      const dead = rive
      rive = null
      safeCleanup(dead)
    }

    const runHaptic = (code: number) => {
      const pattern = HAPTIC_PATTERNS[code]
      if (!pattern || pattern.length === 0) {
        return
      }
      vibrate(code)
      const duration = pattern.reduce((sum, ms) => sum + ms, 0) + pattern.length * 8
      hapticBusyUntil = performance.now() + duration
      hapticTimer = globalThis.setTimeout(() => {
        hapticTimer = undefined
        const next = hapticQueue.shift()
        if (next !== undefined) {
          runHaptic(next)
        }
      }, duration)
    }
    const enqueueHaptic = (code: number) => {
      if (hapticTimer === undefined && performance.now() >= hapticBusyUntil) {
        runHaptic(code)
      } else if (hapticQueue.length < 12) {
        hapticQueue.push(code)
      }
    }

    const dismissSplashOnce = () => {
      if (splashDismissed) {
        return
      }
      splashDismissed = true
      dismissSplash()
    }

    const poll = () => {
      if (disposed || failed) {
        return
      }
      const now = performance.now()
      if (lastClockCheck === 0 || now - lastClockCheck >= 30_000) {
        lastClockCheck = now
        applyClock()
      }
      if (readyProp?.value) {
        dismissSplashOnce()
      }
      if (!splashDismissed && loadedAt > 0 && performance.now() - loadedAt > SPLASH_FALLBACK_MS) {
        dismissSplashOnce()
      }
      if (saveProp) {
        const next = saveProp.value
        if (next !== lastSave) {
          lastSave = next
          writeSavedGame(next)
        }
      }
      if (hapticProp) {
        const value = hapticProp.value
        if (value !== lastHaptic) {
          lastHaptic = value
          enqueueHaptic(decodeHapticCode(value))
        }
      }
      if (cursorProp) {
        const code = Math.trunc(cursorProp.value)
        if (code !== lastCursor) {
          lastCursor = code
          if (code === 1) {
            canvas.style.cursor = 'pointer'
          } else if (code === 2) {
            canvas.style.cursor = 'crosshair'
          } else {
            canvas.style.cursor = 'default'
          }
        }
      }
      if (musicTrackProp) {
        const track = Math.trunc(musicTrackProp.value)
        if (track !== lastMusicTrack) {
          lastMusicTrack = track
          music.setTrack(track)
        }
      }
      if (musicMuteProp) {
        const muted = Math.trunc(musicMuteProp.value) !== 0
        if (muted !== lastMusicMute) {
          lastMusicMute = muted
          music.setMuted(muted)
        }
      }
      rafId = requestAnimationFrame(poll)
    }

    // Refresh day/week/dayLabel when UTC midnight passes while the tab stays
    // open or the app returns from the background (re-read by main.as each frame).
    const applyClock = () => {
      const dayNum = Math.floor(Date.now() / 86_400_000)
      if (dayNum === lastClockDay) {
        return
      }
      lastClockDay = dayNum
      const weekNum = Math.floor((dayNum + 3) / 7)
      if (dayProp) {
        dayProp.value = dayNum
      }
      if (weekProp) {
        weekProp.value = weekNum
      }
      if (dayLabelProp) {
        try {
          dayLabelProp.value = new Date(dayNum * 86_400_000)
            .toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
            .toUpperCase()
        } catch {
          dayLabelProp.value = 'TODAY'
        }
      }
    }

    const handleClockVisibility = () => {
      if (document.visibilityState === 'visible') {
        applyClock()
      }
    }

    const coarseMedia =
      typeof globalThis.matchMedia === 'function'
        ? globalThis.matchMedia('(pointer: coarse)')
        : null
    const reduceMedia =
      typeof globalThis.matchMedia === 'function'
        ? globalThis.matchMedia('(prefers-reduced-motion: reduce)')
        : null
    const readSafeInsets = () => {
      const probe = document.createElement('div')
      probe.style.position = 'fixed'
      probe.style.inset = '0'
      probe.style.visibility = 'hidden'
      probe.style.pointerEvents = 'none'
      probe.style.paddingTop = 'env(safe-area-inset-top, 0px)'
      probe.style.paddingRight = 'env(safe-area-inset-right, 0px)'
      probe.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)'
      probe.style.paddingLeft = 'env(safe-area-inset-left, 0px)'
      document.body.appendChild(probe)
      const style = globalThis.getComputedStyle(probe)
      const out = [
        Number.parseFloat(style.paddingTop) || 0,
        Number.parseFloat(style.paddingBottom) || 0,
        Number.parseFloat(style.paddingLeft) || 0,
        Number.parseFloat(style.paddingRight) || 0,
      ] as const
      probe.remove()
      return out
    }
    const publishEnvironment = () => {
      if (disposed || failed) {
        return
      }
      if (touchProp) {
        const coarse =
          coarseMedia === null ? (navigator.maxTouchPoints ?? 0) > 0 : coarseMedia.matches
        touchProp.value = coarse ? 1 : 0
      }
      if (reduceMotionProp) {
        reduceMotionProp.value = reduceMedia?.matches === true ? 1 : 0
      }
      if (safeTopProp && safeBottomProp && safeLeftProp && safeRightProp) {
        const [top, bottom, left, right] = readSafeInsets()
        safeTopProp.value = top
        safeBottomProp.value = bottom
        safeLeftProp.value = left
        safeRightProp.value = right
      }
    }
    const recordAutoPause = () => {
      if (document.visibilityState === 'hidden') {
        autoPauseSeq += 1
        if (autoPauseProp) {
          autoPauseProp.value = autoPauseSeq
        }
      }
    }

    const handleLoad = () => {
      if (disposed || failed || !rive) {
        return
      }
      const instance = resolveViewModelInstance(rive)
      if (!instance) {
        fail('bridge')
        return
      }
      bootProp = instance.string('boot')
      saveProp = instance.string('save')
      hapticProp = instance.number('haptic')
      keyProp = instance.number('key')
      readyProp = instance.boolean('ready')
      dayProp = instance.number('day')
      weekProp = instance.number('week')
      dayLabelProp = instance.string('dayLabel')
      cursorProp = instance.number('cursor')
      musicTrackProp = instance.number('musicTrack')
      musicMuteProp = instance.number('musicMute')
      touchProp = instance.number('touchUI')
      reduceMotionProp = instance.number('reduceMotion')
      safeTopProp = instance.number('safeTop')
      safeBottomProp = instance.number('safeBottom')
      safeLeftProp = instance.number('safeLeft')
      safeRightProp = instance.number('safeRight')
      autoPauseProp = instance.number('autoPause')
      lastSave = saveProp?.value ?? ''
      lastHaptic = hapticProp?.value ?? 0
      lastCursor = -1
      lastMusicTrack = Number.NaN
      lastMusicMute = null
      // UTC day / Monday-aligned week drive the seeded Daily Seance and Weekly
      // Haunt. The host is the clock; the Rive script stays deterministic.
      applyClock()
      publishEnvironment()
      document.addEventListener('visibilitychange', handleClockVisibility)
      document.addEventListener('visibilitychange', publishEnvironment)
      document.addEventListener('visibilitychange', recordAutoPause)
      coarseMedia?.addEventListener('change', publishEnvironment)
      reduceMedia?.addEventListener('change', publishEnvironment)
      if (bootProp) {
        bootProp.value = readSavedGame() ?? ''
      }
      const loadedNow = performance.now()
      rive.resizeDrawingSurfaceToCanvas()
      rive.play()
      loaded = true
      loadedAt = loadedNow
      stopLoop()
      rafId = requestAnimationFrame(poll)
    }

    const handleResize = () => {
      if (disposed || failed || !loaded || !rive) {
        return
      }
      rive.resizeDrawingSurfaceToCanvas()
      publishEnvironment()
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (disposed || isEditableTarget(event.target)) {
        return
      }
      const code = keyToCode(event.key)
      if (code === 0) {
        return
      }
      // Arrow keys repeat so aim rotation can be held; all other keys are one-shot.
      if (
        !keyProp ||
        (event.repeat && code !== 15 && code !== 16) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return
      }
      if (code === 10 || code === 15 || code === 16 || code === 17) {
        event.preventDefault()
      }
      keyProp.value = code
    }

    globalThis.addEventListener('keydown', handleKeyDown)
    globalThis.addEventListener('resize', handleResize)
    globalThis.visualViewport?.addEventListener('resize', handleResize)
    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(handleResize)
      resizeObserver.observe(canvas)
    }

    try {
      rive = new Rive({
        canvas,
        src: RIV_SRC,
        artboard: 'Game',
        autoplay: false,
        enableGPUCanvas: true,
        useOffscreenRenderer: false,
        autoBind: true,
        layout: new Layout({ fit: Fit.Layout }),
        onLoad: handleLoad,
        onLoadError: () => fail('load'),
      })
    } catch {
      fail('load')
    }

    return () => {
      disposed = true
      stopLoop()
      if (hapticTimer !== undefined) {
        globalThis.clearTimeout(hapticTimer)
        hapticTimer = undefined
      }
      hapticQueue = []
      document.removeEventListener('visibilitychange', handleClockVisibility)
      document.removeEventListener('visibilitychange', publishEnvironment)
      document.removeEventListener('visibilitychange', recordAutoPause)
      coarseMedia?.removeEventListener('change', publishEnvironment)
      reduceMedia?.removeEventListener('change', publishEnvironment)
      globalThis.removeEventListener('keydown', handleKeyDown)
      globalThis.removeEventListener('resize', handleResize)
      globalThis.visualViewport?.removeEventListener('resize', handleResize)
      resizeObserver?.disconnect()
      resizeObserver = null
      canvas.style.cursor = 'default'
      globalThis.removeEventListener('pointerdown', resumeAudio)
      globalThis.removeEventListener('keydown', resumeAudio)
      if (import.meta.env.DEV) {
        const debugGlobal = globalThis as {
          ssMusic?: MusicEngine
          ssMusicDebug?: () => unknown
        }
        Reflect.deleteProperty(debugGlobal, 'ssMusic')
        Reflect.deleteProperty(debugGlobal, 'ssMusicDebug')
      }
      music.dispose()
      const dead = rive
      rive = null
      safeCleanup(dead)
    }
  }, [])

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.focus({ preventScroll: true })
  }

  const handleRetry = () => {
    globalThis.location.reload()
  }

  return (
    <>
      <canvas
        ref={canvasRef}
        className="ss-canvas"
        tabIndex={0}
        aria-label="Spectral Sort. Aim and fire spirit orbs into the winding chain and match three or more to release them before the chain reaches the cloche. Build Spirit Burst charge from matches, then arm Banish and fire an explosive orb into the chain. Campaign chapters, Daily Seance, Weekly Haunt, Midnight Loop endless mode, and the Spirit Album are on the title screen. Keyboard: arrows aim, Space fires, S swaps the next orb, B arms Banish, P pauses, R restarts."
        onPointerDown={handlePointerDown}
      />
      <div className="ss-sr-only" role="note" aria-label="Spectral Sort controls">
        <p>
          Spectral Sort controls: aim with the pointer or touch and fire the held spirit orb into
          the winding chain. Match three or more of the same colour to release them; clear gaps for
          cascading combos, and do not let the chain reach the cloche. Matches charge Spirit Burst;
          when the Banish plaque reads Ready, arm it (or press B) and fire an explosive orb that
          clears a whole cluster of the chain. The next orb preview shows what follows, and Swap
          exchanges it with the held orb. Three candles mark the veil's remaining strength. The
          title screen offers Chapters, Daily Seance, Weekly Haunt, Midnight Loop, and the Spirit
          Album. Keyboard: Left and Right arrows rotate aim, Space fires, S or Down exchanges the
          held and next orb, B arms or cancels Banish, P or Escape pauses or goes back, R restarts
          the current level or mode, M mutes, Backspace goes back or skips the tutorial. In the
          Spirit Album, press 1 to 4 to switch tabs.
        </p>
      </div>
      {failure ? (
        <div className="ss-fallback" data-spectral-fallback="" role="alert">
          <div className="ss-fallback-card">
            <p className="ss-fallback-kicker">Séance Interrupted</p>
            <h1 className="ss-fallback-title">Spectral Sort</h1>
            <p className="ss-fallback-body">{FAILURE_MESSAGES[failure]}</p>
            <p className="ss-fallback-hint">
              Try a current version of Chrome, Safari, Firefox, or Edge with hardware acceleration
              enabled.
            </p>
            <button type="button" className="ss-fallback-retry" onClick={handleRetry}>
              Try Again
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}
