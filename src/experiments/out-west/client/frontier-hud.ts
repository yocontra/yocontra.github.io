import { isCoarsePointer } from '../../shared/platform/device.ts'
import {
  ANGLE_SCALE,
  CHANNEL_BANK,
  CHANNEL_LEAVE,
  CHANNEL_STAGE,
  CHANNEL_STRONGBOX,
  type RosterEntry,
  WEAPON_REVOLVER,
  WEAPON_RIFLE,
  WEAPON_SHOTGUN,
} from '../contract/town.ts'
import { Hud, type ReticleState } from '../ffa/client/hud.ts'
import { Minimap } from '../ffa/client/minimap.ts'
import { Riders } from '../ffa/client/riders.ts'
import { Rounds } from '../ffa/client/round.ts'
import { Scoreboard } from '../ffa/client/scoreboard.ts'
import { loadSettings, saveSettings } from '../ffa/client/settings.ts'
import { SettingsPanel } from '../ffa/client/settings-panel.ts'
import { deadEyeReady, spreadFor } from '../ffa/sim/combat.ts'
import {
  DEAD_EYE_CLOSE_TICKS,
  RELOAD_TICKS,
  RIFLE_ROUNDS,
  SHOTGUN_SHELLS,
  TICK_HZ,
} from '../ffa/sim/constants.ts'
import { zoneAt } from '../ffa/sim/layout.ts'
import { canStartChannel } from '../ffa/sim/money.ts'
import { calloutChallenger } from '../ffa/sim/showdown.ts'
import type { Player, SimEvent } from '../ffa/sim/types.ts'
import { Buttons } from '../runtime/protocol.ts'
import type { FrontierSession } from './frontier-session.ts'
import type { GameViewport } from './viewport.ts'

const CHANNELS = new Map([
  [CHANNEL_BANK, 'Banking…'],
  [CHANNEL_STAGE, 'Shipping…'],
  [CHANNEL_STRONGBOX, 'Opening the strongbox…'],
  [CHANNEL_LEAVE, 'Leaving…'],
])
const WEAPONS = new Map([
  [WEAPON_REVOLVER, { label: 'REVOLVER', max: 6 }],
  [WEAPON_RIFLE, { label: 'RIFLE', max: RIFLE_ROUNDS }],
  [WEAPON_SHOTGUN, { label: 'SHOTGUN', max: SHOTGUN_SHELLS }],
])
const escaped = (name: string): string => {
  const el = document.createElement('span')
  el.textContent = name
  return el.innerHTML
}
/** Existing product HUD consumes domain state independently of the selected renderer. */
export class FrontierHud {
  readonly hud: Hud
  private readonly session: FrontierSession
  private readonly scoreboard: Scoreboard
  private readonly unsubscribe: () => void
  private readonly unsubscribeControl: () => void
  private readonly rounds: Rounds
  private readonly minimap: Minimap
  private readonly riders: Riders
  private readonly abort = new AbortController()
  private killer: string | null = null
  private readonly viewport: GameViewport
  private mapPaint: { at: number; x: number; z: number; aim: number; shooter: boolean } | undefined
  private readonly reticleState: ReticleState = {
    x: 0,
    y: 0,
    visible: true,
    close: null,
    ready: false,
  }
  constructor(
    root: HTMLElement,
    session: FrontierSession,
    viewport: GameViewport,
    actions: { exit: () => void; blocksChanged: () => void },
  ) {
    this.session = session
    this.viewport = viewport
    const coarse = isCoarsePointer()
    this.hud = new Hud(root, {
      touch: coarse,
      onLeave: () => viewport.tap(Buttons.leave),
      onExit: actions.exit,
      onRiders: () => this.riders.open(),
      onKiller: () => {
        if (this.killer) {
          this.riders.poster(this.killer)
        }
      },
      onMenu: (open) => viewport.blockInput('menu', open),
    })
    this.scoreboard = new Scoreboard(root, {
      roster: () => this.roster(),
      you: () => session.selfSlot,
      mostWanted: () => session.world.mostWanted,
    })
    this.riders = new Riders({
      root,
      roster: () => this.roster(),
      you: () => session.selfSlot,
      lobbyId: () => session.lobbyId,
      onBlocksChanged: actions.blocksChanged,
    })
    this.minimap = new Minimap(session.world.layout, coarse ? 100 : 140)
    this.hud.mapSlot.append(this.minimap.el)
    let settings = loadSettings()
    const panel = new SettingsPanel(
      {
        settings: () => settings,
        onChange: (value) => {
          settings = value
          saveSettings(value)
          viewport.configure(value)
        },
      },
      coarse,
      this.abort.signal,
    )
    this.hud.menuSettings.append(panel.el)
    viewport.configure(settings)
    this.rounds = new Rounds(root, this.hud.root, {
      practice: session.practice,
      audio: null,
      you: () => session.selfSlot,
      alive: () => session.world.players[session.selfSlot]?.alive ?? false,
      carried: () => session.world.players[session.selfSlot]?.carried ?? 0,
      banked: () => session.banked,
      isBot: (id) => session.world.players[id]?.bot ?? false,
      send: (text) => session.control(text),
      feed: (text) => this.hud.feed(escaped(text), 'info'),
      onOpen: (open) => viewport.blockInput('summary', open),
      leave: () => viewport.tap(Buttons.leave),
      canLeave: () => {
        const rider = session.world.players[session.selfSlot]
        return Boolean(rider && canStartChannel(rider))
      },
      blocked: () => this.hud.menuOpen || root.classList.contains('pc-loading'),
    })
    this.unsubscribeControl = session.subscribeControl((c) => this.rounds.control(c))
    this.unsubscribe = session.subscribe((e) => this.event(e))
    globalThis.addEventListener(
      'keydown',
      (raw) => {
        const e = raw as KeyboardEvent
        if (e.defaultPrevented || root.classList.contains('pc-loading')) {
          return
        }
        const target = e.target
        if (
          target instanceof Element &&
          target.closest('[role=dialog]') &&
          !this.rounds.summaryOpen &&
          !this.hud.menuOpen
        ) {
          return
        }
        const nativeActivation =
          (e.code === 'Enter' || e.code === 'Space') &&
          target instanceof Element &&
          Boolean(target.closest('button, a, input, select, textarea'))
        if (!nativeActivation && this.rounds.key(e.code)) {
          e.preventDefault()
          return
        }
        if (e.code === 'Escape') {
          this.scoreboard.show(false)
          this.hud.toggleMenu()
        }
        if (e.code === 'Tab' && !this.hud.menuOpen && !this.rounds.summaryOpen) {
          e.preventDefault()
          this.scoreboard.show(true)
        }
      },
      { signal: this.abort.signal },
    )
    globalThis.addEventListener(
      'keyup',
      (raw) => {
        if ((raw as KeyboardEvent).code === 'Tab') {
          this.scoreboard.show(false)
        }
      },
      { signal: this.abort.signal },
    )
  }
  private roster(): ReadonlyMap<number, RosterEntry> {
    return new Map(
      this.session.world.players.flatMap((p) =>
        p
          ? [
              [
                p.id,
                {
                  id: p.id,
                  name: p.name,
                  level: p.level,
                  prestige: p.prestige,
                  bot: p.bot,
                  loadout: [],
                  saddlebag: p.saddlebag,
                } as RosterEntry,
              ],
            ]
          : [],
      ),
    )
  }
  update(): void {
    const { world, selfSlot } = this.session
    const player = world.players[selfSlot]
    if (!player) {
      return
    }
    const aim = this.viewport.aimPoint()
    const challenger = calloutChallenger(world, player)
    this.paintMinimap(player, aim.shooter, challenger)
    const zone = zoneAt(world.layout, player.x, player.z, player.y)
    const duel = world.showdowns.get(player.showdown)
    const cue = duel?.phase === 'called' ? 'DRAW!' : 'Wait for the bell…'
    this.hud.banner(duel ? cue : null)
    const touch = this.hud.root.classList.contains('fr-touchui')
    let prompt: string | null = null
    if (zone && player.carried > 0 && !player.channel) {
      prompt =
        zone.kind === 'bank'
          ? 'Stand still at the window to deposit your cash'
          : 'Stand still at the counter to ship your cash'
    }
    if (challenger) {
      prompt = `${challenger.name} called you out · ${touch ? 'Tap CALL' : 'Q'} to accept`
    }
    this.hud.update({
      hp: player.hp,
      ammo: player.weapon === WEAPON_REVOLVER ? player.ammo : player.weaponRounds,
      weapon: WEAPONS.get(player.weapon) ??
        WEAPONS.get(WEAPON_REVOLVER) ?? { label: 'REVOLVER', max: 6 },
      dynamite: player.dynamite > 0,
      reload: player.reloadTicks > 0 ? 1 - player.reloadTicks / RELOAD_TICKS : null,
      carried: player.carried,
      banked: this.session.banked,
      players: world.players.filter((p) => p && !p.gone).length,
      mostWanted: world.mostWanted === selfSlot,
      channel: player.channel
        ? {
            label: CHANNELS.get(player.channel.kind) ?? 'Interacting…',
            t: player.channel.ticks / player.channel.total,
          }
        : null,
      prompt,
      protectedFor: Math.max(0, (player.protectUntil - world.tick) / TICK_HZ),
    })
    this.reticleState.x = aim.x
    this.reticleState.y = aim.y
    this.reticleState.visible = true
    this.reticleState.close =
      player.deadEyeStart >= 0
        ? Math.min(1, (world.tick - player.deadEyeStart) / DEAD_EYE_CLOSE_TICKS)
        : null
    this.reticleState.ready = deadEyeReady(world, player)
    this.hud.setReticle(this.reticleState)
    const half = player.weapon === WEAPON_SHOTGUN ? 0.5 : 1
    const spread = Math.tan((spreadFor(player) * half * Math.PI) / 180)
    this.hud.setCrosshair(aim.shooter, Math.max(4, spread * aim.focalPixels), false)
    if (player.alive) {
      this.hud.alive()
    } else {
      this.hud.death(
        this.killer,
        'Your carry stays in town.',
        Math.max(0, (player.respawnTick - world.tick) / TICK_HZ),
      )
    }
  }
  private paintMinimap(player: Player, shooter: boolean, challenger: Player | null): void {
    const now = performance.now()
    const last = this.mapPaint
    if (
      last &&
      now - last.at < 100 &&
      Math.abs(last.x - player.x) < 0.001 &&
      Math.abs(last.z - player.z) < 0.001 &&
      last.aim === player.aim &&
      last.shooter === shooter
    ) {
      return
    }
    this.mapPaint = { at: now, x: player.x, z: player.z, aim: player.aim, shooter }
    const { world, selfSlot } = this.session
    const wanted = world.players[world.mostWanted]
    this.minimap.draw(
      {
        self: { x: player.x, z: player.z, aim: player.aim },
        others: world.players.flatMap((p) =>
          p && p.id !== selfSlot && p.alive ? [{ x: p.x, z: p.z }] : [],
        ),
        bags: world.bags,
        strongbox: world.strongbox
          ? (world.layout.strongboxes[world.strongbox.spot] ?? null)
          : null,
        mostWanted: wanted ? { x: wanted.x, z: wanted.z, you: wanted.id === selfSlot } : null,
        callout: challenger ?? null,
        heading: shooter ? (player.aim / ANGLE_SCALE) * Math.PI * 2 : null,
      },
      now / 1000,
    )
  }
  blocksName(name: string | undefined): boolean {
    return this.riders.blocksName(name)
  }
  private event(event: SimEvent): void {
    const { selfSlot, world } = this.session
    this.rounds.event(event)
    if (event.type === 'damage') {
      if (event.victim === selfSlot) {
        this.hud.hurt(event.amount)
      }
      if (event.attacker === selfSlot) {
        this.hud.hit(false)
      }
    } else if (event.type === 'kill') {
      const killer = world.players[event.killer]?.name ?? 'The frontier'
      const victim = world.players[event.victim]?.name ?? 'A rider'
      this.scoreboard.kill(event.killer, event.victim)
      this.hud.feed(
        `${escaped(killer)} shot ${escaped(victim)}`,
        event.killer === selfSlot ? 'you' : 'kill',
      )
      if (event.victim === selfSlot) {
        this.killer = killer
      }
      if (event.killer === selfSlot) {
        this.hud.hit(true)
        this.hud.killBanner(victim, event.bounty, false)
      }
    } else if (event.type === 'deposit' && event.player === selfSlot) {
      this.hud.toast(`Banked $${event.amount}`, 'gold')
    } else if (event.type === 'showdown_end') {
      this.hud.banner(null)
    } else if (event.type === 'left' && event.player === selfSlot) {
      this.hud.toast('Left town')
    }
  }
  destroy(): void {
    this.unsubscribe()
    this.unsubscribeControl()
    this.rounds.dispose()
    this.abort.abort()
    this.scoreboard.dispose()
    this.hud.dispose()
  }
}
