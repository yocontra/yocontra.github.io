import type { AudioEngine } from '../audio/audio.ts'
import { ASSETS } from '../content/manifest.ts'
import type { FrontierHandle, FrontierOptions } from '../ffa/client/index.ts'
import { COLLISION } from '../runtime/collision.ts'
import { Buttons } from '../runtime/protocol.ts'
import { getSettings, onSettings } from '../settings.ts'
import { btn, h } from '../ui/sheet.ts'
import { NativeVoiceAudio } from '../voice/native-audio.ts'
import { VoiceChat } from '../voice/voice-chat.ts'
import { VoiceControls } from '../voice/voice-ui.ts'
import { FrontierHud } from './frontier-hud.ts'
import { createLocalFrontierSession, type FrontierSession } from './frontier-session.ts'
import { createRemoteFrontierSession, loadRemoteAppearance } from './remote-session.ts'
import { mountGameViewport } from './viewport.ts'
import '../ui/tokens.css'
import '../ffa/client/frontier.css'
import '../ffa/client/shooter.css'
import './playcanvas.css'

const collisionData = COLLISION
function createVoice(
  root: HTMLElement,
  session: FrontierSession,
  opts: {
    audio: AudioEngine | null
    context: () => AudioContext | null
    blocksName: (name: string | undefined) => boolean
  },
) {
  const nativeAudio = new NativeVoiceAudio(opts.context, () => getSettings().voiceChatVolume)
  const controls = new VoiceControls({
    connect: () => chat.retry(),
    settings: getSettings,
    talk: (on) => chat.setTalking(on),
    mute: (on) => chat.setMicMuted(on),
  })
  root.append(controls.root)
  const chat = new VoiceChat({
    audio: opts.audio ?? nativeAudio,
    microphone: (track) => nativeAudio.createMicrophone(track),
    activity: (track, interrupted) => nativeAudio.analyse(track, interrupted),
    audioRunning: () => nativeAudio.running,
    settings: getSettings,
    listening: () => getSettings().voiceChatVolume > 0,
    send: (control) => session.control(JSON.stringify(control)),
    muted: (id) => opts.blocksName(session.world.players[id]?.name),
    onState: (state, message) => controls.setState(state, message),
  })
  const unsubscribe = session.subscribeControl((msg) => {
    if (
      msg.type === 'voice_ready' ||
      msg.type === 'voice_error' ||
      msg.type === 'voice_standby' ||
      msg.type === 'voice_status'
    ) {
      chat.receive(msg)
    }
  })
  const configure = () => {
    chat.setEnabled(getSettings().voiceChat && !session.practice)
    controls.refresh()
  }
  const unsubscribeSettings = onSettings(configure)
  configure()
  return {
    setLinked: (on: boolean) => chat.setLinked(on),
    update: () => {
      const { world, selfSlot } = session
      const self = world.players[selfSlot]
      const silenced = Boolean(self && self.showdown >= 0)
      chat.setSilenced(silenced)
      controls.setSilenced(silenced)
      if (getSettings().voiceChat) {
        chat.update(
          world.players.flatMap((p) => (p && p.id !== selfSlot && p.alive ? [p] : [])),
          self ?? undefined,
        )
      }
    },
    destroy: () => {
      unsubscribe()
      unsubscribeSettings()
      controls.dispose()
      void chat.dispose()
      nativeAudio.dispose()
    },
  }
}
/** A single native renderer serves local practice and authenticated online Frontier. */
export function mountNativeFrontier(
  root: HTMLElement,
  options: FrontierOptions = {},
): FrontierHandle {
  const lifecycle = new AbortController()
  root.classList.add('pc-game-root', 'fr-root', 'pc-loading')
  const title = h('strong', {}, 'PERDITION')
  const message = h('span', {}, 'Saddling up…')
  const art = h('img', { className: 'pc-travel-art' })
  art.src = '/experiments/out-west/ui/title-duel.svg'
  art.alt = ''
  const status = h(
    'div',
    { className: 'pc-game-status pc-travel', role: 'status' },
    art,
    title,
    message,
  )
  status.setAttribute('aria-live', 'polite')
  let presentation: FrontierHud | undefined
  let voice: ReturnType<typeof createVoice> | undefined
  let removePerformanceSnapshot: (() => void) | undefined
  let started = false
  let connection: 'open' | 'retrying' | 'closed' = 'open'
  const finishTravel = (): void => {
    status.remove()
    root.classList.remove('pc-loading')
  }
  const exit = (reason: 'left' | 'quit' | 'lost' | 'refused', detail?: string): void => {
    destroy()
    if (options.onExit) {
      options.onExit(reason, detail)
    } else {
      location.href = '/experiments/out-west/?saloon'
    }
  }
  const leaveStatus = (reason: 'lost' | 'refused', detail: string): void => {
    message.textContent = detail
    const back = btn('Back to saloon', {}, () => exit(reason, detail))
    status.hidden = false
    root.classList.add('pc-loading')
    status.append(back)
    root.append(status)
    back.focus()
  }
  const game = mountGameViewport(root, {
    collision: collisionData,
    townUrl: ASSETS.frontier.url,
    playerUrl: ASSETS.player.url,
    ...(options.server === 'loopback'
      ? {}
      : {
          prepareAppearance: (signal) =>
            loadRemoteAppearance(
              {
                ...(options.apiUrl ? { apiUrl: options.apiUrl } : {}),
                ...(options.getToken ? { getToken: options.getToken } : {}),
              },
              signal,
            ),
        }),
    createSession: async () => {
      const session =
        options.server === 'loopback'
          ? await createLocalFrontierSession(collisionData, options)
          : await createRemoteFrontierSession(collisionData, {
              ...(options.apiUrl ? { apiUrl: options.apiUrl } : {}),
              ...(options.lobbyId ? { lobbyId: options.lobbyId } : {}),
              ...(options.getToken ? { getToken: options.getToken } : {}),
              onState(state, detail) {
                if (lifecycle.signal.aborted) {
                  return
                }
                connection = state
                voice?.setLinked(state === 'open')
                game.blockInput('connection', state !== 'open')
                if (state === 'retrying') {
                  game.resetFeedback()
                  status.hidden = false
                  root.append(status)
                  title.textContent = 'Rejoining Perdition'
                  message.textContent = 'Finding your place in town…'
                  root.classList.add('pc-loading')
                } else if (state === 'closed') {
                  title.textContent = 'Connection closed'
                  leaveStatus('lost', detail ?? 'Connection lost.')
                } else if (started) {
                  finishTravel()
                }
              },
            })
      if (lifecycle.signal.aborted) {
        session.dispose()
        throw new DOMException('Game was closed', 'AbortError')
      }
      session.subscribe((event) => game.event(event))
      const hud = new FrontierHud(root, session, game, {
        exit: () => exit('quit'),
        blocksChanged: () => {
          if (!lifecycle.signal.aborted) {
            voice?.update()
          }
        },
      })
      presentation = hud
      if (!session.practice) {
        voice = createVoice(root, session, {
          audio: options.audio ?? null,
          context: game.audioContext,
          blocksName: (name) => hud.blocksName(name),
        })
        voice.setLinked(connection === 'open')
      }
      session.subscribe((event) => {
        if (event.type === 'left' && event.player === session.selfSlot) {
          queueMicrotask(() => exit('left'))
        }
      })
      if (import.meta.env.DEV) {
        Reflect.set(globalThis, '__nativeFrontierSession', session)
      }
      if (import.meta.env.PUBLIC_OW_PERF_HARNESS === '1') {
        const { performanceSnapshot } = await import('./performance-snapshot.ts')
        if (!lifecycle.signal.aborted) {
          removePerformanceSnapshot = performanceSnapshot(session, game)
        }
      }
      return session
    },
    onStage(text) {
      if (!started && connection === 'open') {
        message.textContent = text
      }
    },
    onState() {
      presentation?.update()
      voice?.update()
    },
  })
  root.append(status)
  const ready = game.ready
    .then(() => {
      if (lifecycle.signal.aborted || connection === 'closed') {
        return
      }
      started = true
      if (connection === 'open') {
        finishTravel()
      }
      if (import.meta.env.DEV) {
        Reflect.set(globalThis, '__playcanvasFrontier', game)
        Reflect.set(globalThis, '__frontier', () => game.debug())
      }
    })
    .catch((error) => {
      if (lifecycle.signal.aborted) {
        return
      }
      presentation?.destroy()
      if (connection === 'closed') {
        return
      }
      leaveStatus('refused', error instanceof Error ? error.message : 'Could not load Perdition.')
    })
  function destroy(): void {
    if (lifecycle.signal.aborted) {
      return
    }
    lifecycle.abort()
    removePerformanceSnapshot?.()
    presentation?.destroy()
    voice?.destroy()
    game.destroy()
    status.remove()
    root.classList.remove('pc-game-root', 'fr-root', 'pc-loading')
    if (import.meta.env.DEV) {
      Reflect.deleteProperty(globalThis, '__playcanvasFrontier')
      Reflect.deleteProperty(globalThis, '__nativeFrontierSession')
      Reflect.deleteProperty(globalThis, '__frontier')
    }
  }
  return { ready, destroy, leave: () => game.tap(Buttons.leave), debug: () => game.debug() }
}
