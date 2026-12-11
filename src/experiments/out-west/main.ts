import { getHostBridge, initHostBridge } from '../shared/host/bridge.ts'
import { installWebViewTouchHygiene } from '../shared/platform/webviewHygiene.ts'
import { attachWebGlContextLossReporter } from '../shared/ui/WebGlBoundary.tsx'
import { AudioEngine } from './audio/audio.ts'
import { startupFailure } from './client/startup-error.ts'
import { OUTLAWS } from './data/outlaws.ts'
import type { NativeRankedConnect as RankedConnect } from './duel/native-director.ts'
import type { Game } from './game.ts'
import { Meta } from './meta/progress.ts'
import { restoreSession } from './net/auth.ts'
import { RankedSession } from './net/ranked.ts'
import { Turnstile } from './net/turnstile.ts'
import { setAudioSessionMode, unlockAudio } from './platform/audio.ts'
import { installDevice } from './platform/device.ts'
import { installGamepad } from './platform/gamepad.ts'
import { setHapticsEnabled } from './platform/haptics.ts'
import { pickTier } from './platform/render-tier.ts'
import { registerServiceWorker } from './platform/sw.ts'
import { installViewportVars } from './platform/viewport.ts'
import { load, type SaveData, save } from './save.ts'
import { DRAW_SOUNDS } from './scene/draw-sounds.ts'
import { bindRunFlags, getSettings, onSettings, type Settings } from './settings.ts'
import { Board, lastBoardTab } from './ui/board.ts'
import { installGazette } from './ui/gazette.ts'
import { Hub } from './ui/hub.ts'
import { hubMeta } from './ui/meta-hub.ts'
import { loadPosterArt } from './ui/poster.ts'
import { installUiSounds } from './ui/sfx.ts'
import { installTitleInput } from './ui/title-input.ts'
import { wireTitleLinks } from './ui/title-links.ts'
import { Toaster } from './ui/toast.ts'

const UNRANKED_HASHES = ['level', 'legend', 'lineup', 'posters']
const QUIET_PHASES = new Set(
  'cock walk turn wait call win lose coward bossClock bossWound'.split(' '),
)
function applyLevelJump(data: SaveData, param: string | null): boolean {
  const n = param ? Number.parseInt(param, 10) : Number.NaN
  if (!Number.isFinite(n)) {
    return false
  }
  data.level = Math.min(OUTLAWS.length, Math.max(1, n)) - 1
  data.seenIntro = true
  save(data)
  return true
}
function rankedConnector(root: HTMLElement, hash: URLSearchParams): RankedConnect | null {
  if (UNRANKED_HASHES.some((h) => hash.has(h))) {
    return null
  }
  const turnstile = new Turnstile(root)
  const ac = new AbortController()
  const warm = (): void => {
    ac.abort()
    turnstile.warm()
  }
  for (const ev of ['pointerdown', 'keydown'] as const) {
    globalThis.addEventListener(ev, warm, { capture: true, signal: ac.signal })
  }
  return async () => {
    const token = await turnstile.take()
    if (!token) {
      return {
        ok: false,
        error: 'Couldn’t verify this device, so this run is practice. Restart to try ranked again.',
      }
    }
    return await RankedSession.connect(token)
  }
}
function queueTokens(root: HTMLElement): () => Promise<string | null> {
  let t: Turnstile | null = null
  return () => {
    t ??= new Turnstile(root)
    t.warm()
    return t.take()
  }
}
function unlockGameAudio(audio: AudioEngine, song: 'intro' | 'boss' | 'saloon'): void {
  const mode = getSettings().silentAudio ? 'playback' : 'ambient'
  setAudioSessionMode(mode)
  audio.unlock()
  if (audio.ctx) {
    unlockAudio(audio.ctx, { mode })
  }
  audio.playSong(song)
}
function showDebugView(g: Game, hash: URLSearchParams, title: HTMLElement): void {
  title.remove()
  if (hash.has('lineup')) {
    g.director.lineup(Number(hash.get('day') ?? '0.3')).catch(() => undefined)
  }
  if (hash.has('posters')) {
    g.director.posters().catch(() => undefined)
  }
}
function makeHub(
  root: HTMLElement,
  o: { data: SaveData; rankedOk: boolean; game: () => Game | null; meta: Meta; audio: AudioEngine },
): Hub {
  const { data, rankedOk, game, meta, audio } = o
  let board: Board | null = null
  const hub: Hub = new Hub(root, {
    meta: hubMeta(root, meta, {
      ready: () => game() !== null,
      token: queueTokens(root),
      start: (spec, session, back) => {
        const g = game()
        if (!g) {
          session.close()
          return
        }
        hub.hide()
        g.playDaily({ spec, session, onExit: back })
      },
      home: () => hub.show(),
    }),
    ready: () => game() !== null,
    continueAt: () => data.level,
    rankedOk,
    stage: (shot) => game()?.hubShot(shot),
    dress: (l, dyes) => game()?.dress(l, dyes),
    thumb: (id) => game()?.itemThumb(id) ?? null,
    previewItem: (id) => game()?.previewItem(id),
    rotatePreview: (degrees) => game()?.rotatePreview(degrees),
    previewSound: (id) => {
      if (!id.startsWith('sound.')) {
        return
      }
      const s = DRAW_SOUNDS[id] ?? { rate: 1, gain: 0.7 }
      const shot = audio.play('fireBig', { gain: s.gain, rate: s.rate, reverb: 0.8 })
      const hawk = s.hawk ? audio.play('hawk', { gain: 0.5, when: audio.now + 0.35 }) : null
      return () => {
        shot?.stop()
        hawk?.stop()
      }
    },
    playGauntlet: (c) => game()?.playGauntlet(c),
    bountyHunt: (match, xpBefore) =>
      game()?.startPvp({
        wsUrl: match.wsUrl,
        opponent: match.opponent,
        xpBefore,
        purse: hub.profile?.purse ?? null,
        refreshXp: async () => {
          await hub.refresh()
          return hub.profile?.xp ?? null
        },
        onExit: (how) => (how === 'next' ? hub.requeue() : hub.show()),
      }),
    token: queueTokens(root),
    openBoard: () => {
      board ??= new Board(root)
      board.open({ tab: lastBoardTab('most-wanted') })
    },
  })
  return hub
}
function wireSettings(
  root: HTMLElement,
  audio: AudioEngine,
  data: SaveData,
  game: () => Game | null,
): void {
  const apply = (s: Readonly<Settings>): void => {
    audio.setMusicVolume(s.music)
    audio.setSfxVolume(s.sfx)
    audio.setVoiceVolume(s.voice)
    audio.setVoiceChatVolume(s.voiceChatVolume)
    setHapticsEnabled(s.vibration)
    setAudioSessionMode(s.silentAudio ? 'playback' : 'ambient')
    root.classList.toggle('ow-reduced', data.settings.reducedMotion)
  }
  bindRunFlags(
    (k) => data.settings[k],
    (k, on) => {
      data.settings[k] = on
      save(data)
      game()?.director.applySettings()
    },
  )
  apply(getSettings())
  onSettings(apply)
}
/**
 * Entry point. Kept tiny so the title broadside is interactive immediately; the
 * native game streams in behind it via a dynamic import.
 */
export function boot(root: HTMLElement): void {
  initHostBridge('out-west', { orientation: 'any' })
  installWebViewTouchHygiene(root)
  root.style.setProperty('-webkit-touch-callout', 'none')
  registerServiceWorker()
  const audio = new AudioEngine()
  audio.prefetch()
  installUiSounds(audio)
  const data = load()
  const hash = new URLSearchParams(location.hash.slice(1))
  const debug = hash.has('debug')
  globalThis.addEventListener('hashchange', () => location.reload())
  const jump = applyLevelJump(data, hash.get('level'))
  if (hash.has('legend')) {
    data.legend = true
  }
  const tier = pickTier(hash.get('tier'))
  const canvas = root.querySelector<HTMLCanvasElement>('canvas.ow-canvas')
  const title = root.querySelector<HTMLElement>('.ow-title')
  const loading = root.querySelector<HTMLElement>('.ow-loading')
  const startText = root.querySelector<HTMLElement>('.ow-start')
  if (!(canvas && title && startText)) {
    return
  }
  attachWebGlContextLossReporter(canvas, 'out-west')
  wireTitleLinks(root, title)
  const connectRanked = rankedConnector(root, hash)
  let game: Game | null = null
  let pressed = false
  let started = false
  const toaster = new Toaster(
    root,
    () =>
      QUIET_PHASES.has(root.dataset.duel ?? '') ||
      root.querySelector('.ow-menu.on, .ow-card.on') !== null,
  )
  const meta = new Meta({
    save: () => game?.director.c.save ?? data,
    runId: () => game?.rankedRunId() ?? null,
    toast: (t) => toaster.push(t),
  })
  installGazette(root, meta)
  const hub =
    jump || debug
      ? null
      : makeHub(root, { data, rankedOk: connectRanked !== null, game: () => game, meta, audio })
  wireSettings(root, audio, data, () => game)
  installViewportVars()
  globalThis.requestAnimationFrame(() => getHostBridge().notifyFirstFrame('out-west'))
  installDevice()
  installGamepad()
  restoreSession()
    .then(() => Promise.all([hub?.refresh(), meta.sync()]))
    .catch(() => undefined)
  const go = () => {
    if (started || !game) {
      return
    }
    started = true
    const g = game
    void g
      .whenWarm()
      .catch(() => undefined)
      .then(() => {
        void audio.loadPacks()
        title.inert = true
        title.classList.add('wipe')
        setTimeout(() => title.remove(), 420)
        if (hub) {
          hub.show()
          hub.root
            .querySelector<HTMLButtonElement>('.ow-tile-gauntlet')
            ?.focus({ preventScroll: true })
        } else {
          g.begin(jump)
        }
      })
  }
  let stopTitleInput: () => void = () => undefined
  const press = () => {
    if (pressed) {
      return
    }
    stopTitleInput()
    pressed = true
    unlockGameAudio(audio, data.level >= 15 ? 'boss' : 'intro')
    title.classList.add('pressed')
    if (!game) {
      startText.textContent = 'Loading…'
      startText.setAttribute('aria-busy', 'true')
    }
    go()
  }
  stopTitleInput = installTitleInput(title, startText, press)
  if (hub && new URLSearchParams(location.search).has('saloon')) {
    pressed = true
    stopTitleInput()
    history.replaceState(null, '', location.pathname + location.hash)
    const ac = new AbortController()
    const unlockOnce = () => {
      ac.abort()
      unlockGameAudio(audio, 'saloon')
    }
    globalThis.addEventListener('pointerdown', unlockOnce, { signal: ac.signal })
    globalThis.addEventListener('touchend', unlockOnce, { signal: ac.signal })
  }
  Promise.all([import('./game.ts'), loadPosterArt()])
    .then(([m]) =>
      m.createGame({
        root,
        canvas,
        audio,
        save: data,
        debug,
        tier,
        onProgress: (f) => {
          if (loading) {
            loading.textContent = f >= 1 ? '' : `loading ${Math.round(f * 100)}%`
          }
        },
        connectRanked,
        onSaloon: hub ? () => hub.show() : null,
      }),
    )
    .then((g) => {
      game = g
      globalThis.addEventListener('pagehide', (e) => !e.persisted && g.destroy())
      if (import.meta.env.DEV && debug) {
        Reflect.set(globalThis, '__ow', g)
      }
      if (hash.has('lineup') || hash.has('posters')) {
        stopTitleInput()
        void (async () => {
          try {
            await g.whenWarm()
          } catch {
            // draw anyway
          }
          showDebugView(g, hash, title)
        })()
        return
      }
      hub?.gameReady()
      title.classList.add('ready')
      if (pressed) {
        go()
      }
    })
    .catch((error: unknown) => {
      const message = startupFailure(error)
      getHostBridge().reportError({ gameId: 'out-west', source: 'startup', message, fatal: true })
      stopTitleInput()
      game?.destroy()
      game = null
      title.classList.remove('ready', 'pressed', 'wipe')
      startText.removeAttribute('aria-busy')
      startText.textContent = 'Retry loading'
      if (loading) {
        loading.textContent = message
      }
      startText.addEventListener('click', () => location.reload(), { once: true })
    })
}
