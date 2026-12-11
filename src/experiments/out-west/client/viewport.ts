import { type Entity, Vec3 } from 'playcanvas'
import { isCoarsePointer } from '../../shared/platform/device.ts'
import { type FrontierSettings, loadSettings } from '../ffa/client/settings.ts'
import { viewport as browserViewport } from '../ffa/client/viewport.ts'
import { BankGuide } from '../ffa/client/wayfinding.ts'
import { canFire } from '../ffa/sim/combat.ts'
import { zoneAt } from '../ffa/sim/layout.ts'
import type { SimEvent } from '../ffa/sim/types.ts'
import type { CollisionData, PlayerInput, PlayerState } from '../runtime/protocol.ts'
import { Buttons } from '../runtime/protocol.ts'
import { reducedMotion } from '../settings.ts'
import { btn, h } from '../ui/sheet.ts'
import type { Actors, Appearance } from './actors.ts'
import { GameApplication } from './application.ts'
import { GameEffects } from './effects.ts'
import type { BreakableProps } from './environment-response.ts'
import { FrontierScene, type FrontierSceneState, firstFrame } from './frontier-scene.ts'
import { GameInput } from './input.ts'
import type { FrontierItems } from './items.ts'
import { nativeFrameStats } from './native-frame-stats.ts'
import { ownAfterLoad } from './pc-utils.ts'
import { FollowCamera } from './player-camera.ts'
import type { NativeRagdolls } from './ragdolls.ts'
import { aimedTarget, controllerAimScale } from './targeting.ts'
import { touchActions } from './touch-actions.ts'
import type { BreakableWindows } from './windows.ts'
export interface GameSession extends FrontierSceneState {
  update: (dt: number, input: PlayerInput, frameTime?: number) => void
  /** Raycasts the authoritative collision scene to keep the follow camera out of walls. */
  cameraTrace?: (from: Vec3, to: Vec3) => Vec3 | null
  dispose: () => void
}
export interface ViewportOptions {
  collision: CollisionData
  townUrl: string
  playerUrl: string
  createSession: () => Promise<GameSession>
  prepareAppearance?: (signal: AbortSignal) => Promise<Appearance | undefined>
  firstPerson?: boolean
  onState?: (player: PlayerState, players: number) => void
  onReady?: () => void
  onStage?: (stage: string) => void
  onError?: (error: unknown) => void
}
type InputBlock = 'connection' | 'menu' | 'summary'
export interface GameViewport {
  audioContext: () => AudioContext | null
  ready: Promise<void>
  destroy: () => void
  firstPerson: (value: boolean) => void
  configure: (settings: FrontierSettings) => void
  blockInput: (reason: InputBlock, blocked: boolean) => void
  resetFeedback: () => void
  tap: (bit: number) => void
  event: (event: SimEvent) => void
  aimPoint: () => { x: number; y: number; shooter: boolean; focalPixels: number }
  debug: () => ReturnType<typeof buildDebug>
}
const target = new Vec3()
function sampleInput(
  opts: {
    session: GameSession
    input: GameInput
    settings: FrontierSettings
    touch: boolean
    dt: number
  },
  camera: Entity,
  sequence: number,
): PlayerInput {
  const { session, input, settings, touch, dt } = opts
  const intent = input.sample(sequence, dt, () =>
    session.world
      ? controllerAimScale(
          {
            world: session.world,
            selfSlot: Number(session.selfId),
            cameraTrace: session.cameraTrace,
          },
          { seq: sequence, yaw: input.yaw, pitch: input.pitch, moveX: 0, moveZ: 0, buttons: 0 },
        )
      : 1,
  )
  if (!input.enabled) {
    return intent
  }
  const before = session.players.get(session.selfId)
  if (settings.view === 'top' && input.cursorAim && before && camera.camera) {
    camera.camera.screenToWorld(input.cursor.x, input.cursor.y, 30, target)
    intent.yaw = Math.atan2(before.x - target.x, before.z - target.z)
    intent.pitch = 0
    input.yaw = intent.yaw
  }
  if (settings.autoReload && before?.ammo === 0 && intent.buttons & Buttons.fire) {
    intent.buttons |= Buttons.reload
  }
  const combat = session.world?.players[Number(session.selfId)]
  if (touch && session.world && combat) {
    input.setContext(touchActions(session.world, combat))
  }
  if (
    touch &&
    settings.autoFire &&
    session.world &&
    combat &&
    canFire(combat, true, combat.alive) &&
    aimedTarget(
      { world: session.world, selfSlot: Number(session.selfId), cameraTrace: session.cameraTrace },
      intent,
    ) !== null
  ) {
    intent.buttons |= Buttons.fire
  }
  return intent
}
function buildEffects(
  app: GameApplication,
  actors: Actors,
  session: GameSession,
  scenery: { windows: BreakableWindows; items: FrontierItems; props: BreakableProps },
): GameEffects {
  const { windows, items, props } = scenery
  return new GameEffects(app, {
    event: (event) => {
      windows.event(event)
      if (event.type === 'prop_break' || event.type === 'prop_rattle') {
        return props.event(event)
      }
      if (event.type === 'dynamite_thrown') {
        const id = String(event.player)
        const player = session.players.get(id)
        const hand = actors.throwDynamite(id)
        if (player) {
          items.throwDynamite(event, new Vec3(player.x, player.y + 0.45, player.z), {
            hand,
            world: session.world,
          })
        }
      } else if (event.type === 'respawn') {
        actors.cancelThrow(String(event.player))
      }
      return false
    },
    fire: (id, weapon) => actors.fire(id, weapon),
    muzzle: (id) => actors.muzzle(id),
    trace: (from, to) => session.cameraTrace?.(from, to),
    riders: () => session.players,
    selfId: () => session.selfId,
    world: () => session.world,
    spurs: (id) => session.appearance?.(id)?.loadout.spurs,
  })
}
interface PerfDebugExtra {
  nativeAppStats?: ReturnType<typeof nativeFrameStats>
  camera?: {
    position: number[]
    forward: number[]
    fov: number
    horizontalFov: boolean
  } | null
  renderer?: {
    tier: GameApplication['tier']
    backBufferSamples: number | null
    nativePost: ReturnType<NonNullable<GameApplication['post']>['diagnostics']> | null
  } | null
}

function buildDebug(state: {
  application: GameApplication | undefined
  session: GameSession | undefined
  windows: BreakableWindows | undefined
  actors: Actors | undefined
  ragdolls: NativeRagdolls | undefined
  props: BreakableProps | undefined
}) {
  const { application, session, windows, actors, ragdolls, props } = state
  const extra: PerfDebugExtra =
    import.meta.env.PUBLIC_OW_PERF_HARNESS === '1'
      ? {
          nativeAppStats: nativeFrameStats(application?.app),
          camera: application?.camera.camera
            ? {
                position: application.camera.getPosition().toArray(),
                forward: application.camera.forward.toArray(),
                fov: application.camera.camera.fov,
                horizontalFov: application.camera.camera.horizontalFov,
              }
            : null,
          renderer: application
            ? {
                tier: application.tier,
                backBufferSamples: application.app.graphicsDevice.backBuffer?.samples ?? null,
                nativePost: application.post?.diagnostics() ?? null,
              }
            : null,
        }
      : {}
  return {
    fps: application?.quality.fps ?? 0,
    worstFps: application?.quality.worstFps ?? 0,
    pixelRatio: application?.quality.pixelRatio ?? 0,
    players: session?.players.size ?? 0,
    props: props?.stats() ?? { broken: 0, pieces: 0, bodies: 0 },
    windows: windows?.stats() ?? { total: 0, intact: 0, shards: 0 },
    actors: actors?.stats() ?? { loaded: 0, loading: 0, failed: 0, fallbacks: 0, visible: 0 },
    drawCalls: application?.app.stats.drawCalls.total ?? 0,
    ragdolls: ragdolls?.stats() ?? { active: 0, frozen: 0, bodies: 0 },
    ...extra,
  }
}
function createNotice(root: HTMLElement, signal: AbortSignal, retry: () => void): HTMLElement {
  const notice = h(
    'div',
    { className: 'pc-game-status', role: 'status' },
    h('span', {}, 'Some riders are still loading.'),
    btn('Retry loading riders', {}, retry),
  )
  notice.hidden = true
  notice.style.cssText = 'top:auto;bottom:20px;left:50%;transform:translateX(-50%)'
  root.append(notice)
  signal.addEventListener('abort', () => notice.remove(), { once: true })
  return notice
}
function updateGuide(
  guide: BankGuide | undefined,
  camera: Entity,
  session: GameSession,
  dt: number,
): void {
  const domain = session.world?.players[Number(session.selfId)]
  if (camera.camera && domain && session.world) {
    guide?.setGrid(session.world.grid)
    guide?.update(
      camera.camera,
      {
        x: domain.x,
        z: domain.z,
        carried: domain.carried,
        alive: domain.alive,
        inZone: Boolean(zoneAt(session.world.layout, domain.x, domain.z, domain.y)),
      },
      dt,
    )
  }
}
/** The viewport consumes either a Colyseus session or a local native-physics session. */
export function mountGameViewport(root: HTMLElement, options: ViewportOptions): GameViewport {
  const canvas = h('canvas', { className: 'pc-game-canvas' })
  canvas.setAttribute('aria-label', 'Out West game')
  root.append(canvas)
  let application: GameApplication | undefined
  let session: GameSession | undefined
  let scene: FrontierScene | undefined
  let input: GameInput | undefined
  let effects: GameEffects | undefined
  let guide: BankGuide | undefined
  let riderNotice: HTMLElement | undefined
  const lifecycle = new AbortController()
  const { signal } = lifecycle
  let settings = loadSettings()
  const cameraRig = new FollowCamera()
  let first = options.firstPerson ?? settings.view === 'first'
  let seq = 0
  let frameTime: number | undefined
  const touch = isCoarsePointer()
  let playing = false
  const inputBlocks = new Set<InputBlock>()
  const update = (dt: number): void => {
    if (signal.aborted || !session || !input || !application || document.hidden) {
      return
    }
    const intent = sampleInput({ session, input, settings, touch, dt }, application.camera, seq++)
    if (playing) {
      effects?.predictShot(session.world?.players[Number(session.selfId)], intent)
      session.update(Math.min(dt, 0.1), intent, frameTime)
    }
    scene?.present(session, dt, { first, intent, aim: playing && first && input.enabled })
    const player = session.players.get(session.selfId)
    if (!player) {
      return
    }
    cameraRig.place({
      camera: application.camera,
      player,
      input,
      settings,
      first,
      recoil: effects?.recoilPitch ?? 0,
      trace: session.cameraTrace,
      dt,
      reducedMotion: reducedMotion(),
    })
    scene?.actors?.presentFirstPerson(application.camera, dt)
    effects?.flushShot(player)
    updateGuide(guide, application.camera, session, dt)
    options.onState?.(player, session.players.size)
  }
  const ready = (async () => {
    options.onStage?.('Preparing the trail…')
    try {
      const created = await GameApplication.create({ canvas, viewport: root, frontier: true })
      application = ownAfterLoad(signal, created, (v) => v.destroy())
      const tick = created.app.tick
      created.app.tick = (time, xrFrame) => {
        frameTime = time
        tick(time, xrFrame)
      }
      const presentation = new FrontierScene(created, signal)
      scene = presentation
      await presentation.load({
        ...options,
        prepareAudio: () => GameEffects.preloadAudio(created),
      })
      signal.throwIfAborted()
      options.onStage?.('Finding your place in town…')
      const createdSession = ownAfterLoad(signal, await options.createSession(), (v) => v.dispose())
      session = createdSession
      const notice = createNotice(root, signal, () => presentation.actors?.retry())
      riderNotice = notice
      const scenery = await presentation.bind(createdSession, (visible) => {
        if (notice.hidden === visible) {
          notice.hidden = !visible
        }
      })
      const gi = new GameInput(canvas, root)
      const initial = createdSession.players.get(createdSession.selfId)
      if (initial) {
        gi.yaw = initial.yaw
        gi.pitch = initial.pitch
      }
      gi.configure(settings)
      gi.setEnabled(false)
      input = gi
      effects = buildEffects(created, scenery.actors, createdSession, scenery)
      await effects.ready
      signal.throwIfAborted()
      if (createdSession.world) {
        guide = new BankGuide(root, createdSession.world.grid)
      }
      presentation.discardItemsWithoutWorld(createdSession.world)
      created.app.on('update', update)
      await firstFrame(created, signal)
      signal.throwIfAborted()
      created.quality.beginMeasurement()
      playing = true
      input.setEnabled(inputBlocks.size === 0)
      options.onReady?.()
    } catch (error) {
      if (!signal.aborted) {
        options.onError?.(error)
        destroy()
        throw error
      }
    }
  })()
  function destroy(): void {
    if (signal.aborted) {
      return
    }
    lifecycle.abort()
    application?.app.off('update', update)
    input?.destroy()
    guide?.destroy()
    effects?.destroy()
    riderNotice?.remove()
    scene?.destroy()
    session?.dispose()
    application?.destroy()
    canvas.remove()
  }
  return {
    audioContext: () => {
      const manager = application?.app.soundManager
      return !signal.aborted && manager && !manager.suspended ? manager.context : null
    },
    ready,
    destroy,
    event: (event) => effects?.event(event),
    configure(value) {
      settings = value
      first = value.view === 'first'
      input?.configure(value)
    },
    blockInput(reason, blocked) {
      if (blocked) {
        inputBlocks.add(reason)
      } else {
        inputBlocks.delete(reason)
      }
      input?.setEnabled(playing && inputBlocks.size === 0)
    },
    resetFeedback() {
      cameraRig.reset()
      effects?.reset()
      scene?.windows?.reset()
    },
    tap: (bit) => input?.tap(bit),
    firstPerson(value) {
      first = value
      settings = { ...settings, view: value ? 'first' : 'third' }
    },
    aimPoint() {
      const { view } = settings
      const cursor = view === 'top' ? input?.cursor : undefined
      const fov =
        application?.camera.camera?.fov ??
        (view === 'first' ? settings.fovFirst : settings.fovThird)
      const height = application?.app.graphicsDevice.clientRect.height || browserViewport.h
      return {
        x: cursor?.x ?? browserViewport.w / 2,
        y: cursor?.y ?? browserViewport.h / 2,
        shooter: view !== 'top',
        focalPixels: height / (2 * Math.tan((fov * Math.PI) / 360)),
      }
    },
    debug: () =>
      buildDebug({
        application,
        session,
        windows: scene?.windows,
        actors: scene?.actors,
        ragdolls: scene?.ragdolls,
        props: scene?.props,
      }),
  }
}
