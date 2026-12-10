/**
 * The Frontier HUD, all DOM above the canvas (crisp at any DPR, never waits on WebGL): health,
 * the six rounds and the reload, carried and banked cash, the channel bar (bank 2 s, Stage Line
 * 4 s, strongbox 3 s, leaving 5 s), the kill feed, toasts, the contextual prompt, the Dead-Eye
 * reticle, the hit marker, the hurt flash, the death poster with the respawn countdown, and the
 * menu (leave town). Every write is skipped when the value hasn't changed.
 */
import { buildDeathCard, buildHudChrome, buildPauseMenu, el } from './hud-dom.ts'
import { HudFeedback } from './hud-feedback.ts'

export interface HudState {
  /** Gun in hand: label and magazine size; and whether you hold dynamite. */
  weapon: { label: string; max: number }
  dynamite: boolean
  hp: number
  ammo: number
  /** 0..1 while reloading, else null. */
  reload: number | null
  carried: number
  banked: number
  players: number
  mostWanted: boolean
  /** Channel label and 0..1 progress, or null. */
  channel: { label: string; t: number } | null
  /** Contextual action prompt, or null. */
  prompt: string | null
  protectedFor: number
  lowPower: boolean
}

export interface ReticleState {
  x: number
  y: number
  visible: boolean
  /** Dead-Eye reticle closing (0 open … 1 closed), or null to hide the ring. */
  close: number | null
  ready: boolean
}

export type FeedKind = 'kill' | 'you' | 'died' | 'info' | 'gold'

const money = (n: number): string => `$${Math.max(0, Math.round(n)).toLocaleString('en-US')}`

export interface HudOptions {
  touch: boolean
  onLeave: () => void
  onExit: () => void
  /** The head count was tapped: who's in town. */
  onRiders: () => void
  /** The death card's "Wanted poster": your killer's. */
  onKiller: () => void
  /** The pause menu opened or closed (the game frees or retakes the mouse). */
  onMenu?: (open: boolean) => void
  /** The pause menu's "How to play". */
  onHowTo?: () => void
}

export class Hud {
  readonly root: HTMLElement
  private readonly hpFill: HTMLElement
  private readonly hpText: HTMLElement
  private readonly pips: HTMLElement[]
  private readonly reloadEl: HTMLElement
  private readonly weaponEl: HTMLElement
  private readonly dynamiteEl: HTMLElement
  private readonly carriedEl: HTMLElement
  private readonly bankedEl: HTMLElement
  private readonly playersEl: HTMLButtonElement
  private readonly tcEl: HTMLElement
  private readonly mwEl: HTMLElement
  private readonly channelEl: HTMLElement
  private readonly channelFill: HTMLElement
  private readonly channelLabel: HTMLElement
  private readonly promptEl: HTMLElement
  private readonly feedEl: HTMLElement
  private readonly toastEl: HTMLElement
  private readonly killBannerEl: HTMLElement
  private killBannerTimer: ReturnType<typeof setTimeout> | null = null
  private readonly hurtEl: HTMLElement
  private readonly reticle: HTMLElement
  private readonly hitEl: HTMLElement
  private readonly deathEl: HTMLElement
  private readonly deathName: HTMLElement
  private readonly deathSub: HTMLElement
  private readonly deathCount: HTMLElement
  private readonly deathPoster: HTMLButtonElement
  private readonly bannerEl: HTMLElement
  private readonly menuEl: HTMLElement
  /** The pause card (the settings panel mounts in `menuSettings`). */
  readonly menuSettings: HTMLElement
  private readonly resumeButton: HTMLButtonElement
  private focusBeforePause: HTMLElement | undefined
  private readonly opts: HudOptions
  private readonly ticks: HTMLElement
  private readonly rotateEl: HTMLElement
  private readonly clickEl: HTMLElement
  private readonly protectEl: HTMLElement
  private readonly lowPowerEl: HTMLElement
  readonly mapSlot: HTMLElement
  private readonly last = new Map<string, string | number | boolean>()
  private toastTimer: ReturnType<typeof setTimeout> | null = null
  private rotateSaid = false
  private readonly dmg: HTMLElement[]
  private dmgNext = 0
  private readonly feedback = new HudFeedback()

  constructor(parent: HTMLElement, opts: HudOptions) {
    this.opts = opts
    this.root = el('div', `fr-hud fr-ui${opts.touch ? ' fr-touchui' : ''}`, parent)
    const chrome = buildHudChrome(this.root, opts.touch)
    this.hpFill = chrome.hpFill
    this.hpText = chrome.hpText
    this.pips = chrome.pips
    this.reloadEl = chrome.reloadEl
    this.weaponEl = chrome.weaponEl
    this.dynamiteEl = chrome.dynamiteEl
    this.protectEl = chrome.protectEl
    this.tcEl = chrome.tcEl
    this.carriedEl = chrome.carriedEl
    this.bankedEl = chrome.bankedEl
    this.mwEl = chrome.mwEl
    this.mapSlot = chrome.mapSlot
    this.feedEl = chrome.feedEl
    this.channelEl = chrome.channelEl
    this.channelLabel = chrome.channelLabel
    this.channelFill = chrome.channelFill
    this.promptEl = chrome.promptEl
    this.toastEl = chrome.toastEl
    this.killBannerEl = chrome.killBannerEl
    this.hurtEl = chrome.hurtEl
    this.reticle = chrome.reticle
    this.ticks = chrome.ticks
    this.hitEl = chrome.hitEl
    this.dmg = chrome.dmg
    this.bannerEl = chrome.bannerEl
    this.lowPowerEl = chrome.lowPowerEl
    this.rotateEl = chrome.rotateEl
    this.clickEl = chrome.clickEl

    const death = buildDeathCard(this.root, opts.onKiller)
    this.deathEl = death.deathEl
    this.deathName = death.deathName
    this.deathSub = death.deathSub
    this.deathCount = death.deathCount
    this.deathPoster = death.deathPoster

    const menu = buildPauseMenu(this.root, chrome.menuBtn, opts, {
      onToggle: () => this.toggleMenu(),
      onClose: () => this.setMenu(false),
    })
    this.menuEl = menu.menuEl
    this.menuSettings = menu.menuSettings
    this.resumeButton = menu.resumeButton
    this.playersEl = menu.playersEl
  }

  get menuOpen(): boolean {
    return this.menuEl.classList.contains('on')
  }

  toggleMenu(): void {
    this.setMenu(!this.menuOpen)
  }

  setMenu(open: boolean): void {
    if (open === this.menuOpen) {
      return
    }
    this.menuEl.classList.toggle('on', open)
    this.root.classList.toggle('paused', open)
    this.opts.onMenu?.(open)
    if (open) {
      const active = document.activeElement
      this.focusBeforePause = active instanceof HTMLElement ? active : undefined
      this.resumeButton.focus({ preventScroll: true })
    } else {
      this.focusBeforePause?.focus({ preventScroll: true })
      this.focusBeforePause = undefined
    }
  }

  /** Desktop shooter view without the pointer lock: "Click to take aim". */
  clickHint(on: boolean): void {
    if (this.changed('click', on)) {
      this.clickEl.classList.toggle('on', on)
    }
  }

  /** Portrait phone in a shooter view: a polite hint to turn sideways (play still works). */
  rotateHint(on: boolean): void {
    if (this.changed('rot', on)) {
      // said once, for four seconds: a fixture over the fight is noise
      this.rotateEl.classList.toggle('on', on && !this.rotateSaid)
      if (on && !this.rotateSaid) {
        this.rotateSaid = true
        setTimeout(() => this.rotateEl.classList.remove('on'), 4000)
      }
    }
  }

  private changed(key: string, v: string | number | boolean): boolean {
    if (this.last.get(key) === v) {
      return false
    }
    this.last.set(key, v)
    return true
  }

  update(s: HudState): void {
    const hp = Math.max(0, Math.round(s.hp))
    if (this.changed('hp', hp)) {
      this.hpFill.style.transform = `scaleX(${hp / 100})`
      this.hpFill.classList.toggle('low', hp <= 34)
      this.hpText.textContent = String(hp)
    }
    if (this.changed('ammo', `${s.ammo}/${s.weapon.max}`)) {
      for (const [i, p] of this.pips.entries()) {
        p.classList.toggle('spent', i >= s.ammo)
        p.hidden = i >= s.weapon.max
      }
    }
    if (this.changed('weapon', s.weapon.label)) {
      this.weaponEl.textContent = s.weapon.label
      this.weaponEl.classList.toggle('on', s.weapon.label !== '')
    }
    if (this.changed('dyn', s.dynamite)) {
      this.dynamiteEl.classList.toggle('on', s.dynamite)
    }
    const reloading = s.reload !== null
    if (this.changed('reload', reloading)) {
      this.reloadEl.classList.toggle('on', reloading)
    }
    if (this.changed('carry', s.carried > 0)) {
      this.tcEl.classList.toggle('carry', s.carried > 0)
    }
    if (this.changed('carried', s.carried)) {
      this.carriedEl.textContent = money(s.carried)
      this.feedback.carry(this.carriedEl)
    }
    if (this.changed('banked', s.banked)) {
      this.bankedEl.textContent = `${money(s.banked)} banked`
      this.bankedEl.hidden = s.banked <= 0
    }
    if (this.changed('players', s.players)) {
      this.playersEl.textContent = `Players (${s.players})`
    }
    if (this.changed('mw', s.mostWanted)) {
      this.mwEl.classList.toggle('on', s.mostWanted)
    }
    if (this.changed('prot', s.protectedFor > 0)) {
      this.protectEl.classList.toggle('on', s.protectedFor > 0)
    }
    if (this.changed('lp', s.lowPower)) {
      // a notice, not a fixture: up for five seconds when Low Power Mode kicks in
      this.lowPowerEl.classList.toggle('on', s.lowPower)
      if (s.lowPower) {
        setTimeout(() => this.lowPowerEl.classList.remove('on'), 5000)
      }
    }
    const ch = s.channel
    if (this.changed('ch', ch ? ch.label : '')) {
      this.channelEl.classList.toggle('on', ch !== null)
      this.channelLabel.textContent = ch?.label ?? ''
    }
    if (ch) {
      this.channelFill.style.transform = `scaleX(${Math.min(1, ch.t)})`
    }
    if (this.changed('prompt', s.prompt ?? '')) {
      this.promptEl.textContent = s.prompt ?? ''
      this.promptEl.classList.toggle('on', s.prompt !== null)
    }
  }

  /**
   * One line in the kill feed. Portrait phones keep 2 single-line rows that fade after 3 s (the
   * feed shares the narrow top-right with the map); everywhere else, 4 rows for 4 s.
   */
  feed(html: string, kind: FeedKind): void {
    const portrait = matchMedia('(orientation: portrait)').matches
    const row = el('div', `fr-feed-row fr-feed-${kind}`, this.feedEl)
    row.textContent = html
    row.title = html
    while (this.feedEl.childElementCount > (portrait ? 2 : 4)) {
      this.feedEl.firstElementChild?.remove()
    }
    const ms = portrait ? 3000 : 4000
    setTimeout(() => row.classList.add('out'), ms)
    setTimeout(() => row.remove(), ms + 500)
  }

  toast(text: string, kind = '', ms = 1800): void {
    this.toastEl.textContent = text
    this.toastEl.className = `fr-toast on ${kind}`
    if (this.toastTimer) {
      clearTimeout(this.toastTimer)
    }
    this.toastTimer = setTimeout(() => {
      this.toastEl.classList.remove('on')
    }, ms)
  }

  hurt(amount: number): void {
    this.feedback.hurt(this.hurtEl, amount)
  }

  /** The hit marker: white for a hit, red for a kill, gold for a Dead-Eye (critical) hit. */
  hit(kill: boolean, crit = false): void {
    this.feedback.hit(this.hitEl, kill, crit)
  }

  /**
   * A red arc on a ring around the crosshair, pointing where the hit came from: `angle` is
   * clockwise from straight ahead (radians). Fades over a second; four at most.
   */
  damageArc(angle: number): void {
    const a = this.dmg[this.dmgNext % this.dmg.length]
    this.dmgNext++
    if (!a) {
      return
    }
    a.style.transform = `rotate(${angle}rad)`
    a.classList.remove('on')
    a.getBoundingClientRect()
    a.classList.add('on')
  }

  /**
   * Reticle at client (x, y). `close` is the Dead-Eye reticle closing (0 open … 1 closed),
   * `ready` flashes it, null hides the ring (the plain crosshair stays).
   */
  setReticle(state: ReticleState): void {
    const { x, y, visible, close, ready } = state
    if (this.changed('retv', visible)) {
      this.reticle.classList.toggle('on', visible)
    }
    if (!visible) {
      return
    }
    const at = `translate(${Math.round(x * 2) / 2}px, ${Math.round(y * 2) / 2}px)`
    if (this.changed('retxy', at)) {
      this.reticle.style.transform = at
    }
    let k = 'n'
    if (close !== null) {
      k = ready ? 'r' : 'c'
    }
    if (this.changed('retk', k)) {
      this.reticle.classList.toggle('dead-eye', close !== null)
      this.reticle.classList.toggle('ready', ready)
    }
    if (close !== null) {
      this.reticle.style.setProperty('--close', String(close))
    }
  }

  /**
   * Shooter views: the crosshair sits at the screen centre; `spread` is the gap of its ticks (px),
   * `onTarget` turns it red over a rider in range.
   */
  setCrosshair(shooter: boolean, spread: number, onTarget: boolean): void {
    if (this.changed('xshoot', shooter)) {
      this.reticle.classList.toggle('shooter', shooter)
    }
    if (!shooter) {
      return
    }
    const gap = Math.round(spread * 2) / 2
    if (this.changed('xgap', gap)) {
      this.ticks.style.setProperty('--gap', `${gap}px`)
    }
    if (this.changed('xtgt', onTarget)) {
      this.reticle.classList.toggle('target', onTarget)
    }
  }

  /** The death card; `person` shows the link to the killer's poster (a player, not a bot). */
  death(killer: string | null, sub: string, seconds: number, person = false): void {
    if (this.changed('death', killer ?? '\u0000')) {
      this.deathEl.classList.add('on')
      this.deathName.textContent = killer ?? 'The frontier'
      this.deathSub.textContent = sub
      this.deathPoster.hidden = !person
    }
    const s = Math.ceil(seconds)
    if (this.changed('deathS', s)) {
      this.deathCount.textContent = s > 0 ? `Respawn in ${s}…` : ''
    }
  }

  alive(): void {
    if (this.changed('death', '')) {
      this.deathEl.classList.remove('on')
    }
  }

  banner(text: string | null): void {
    if (this.changed('banner', text ?? '')) {
      this.bannerEl.textContent = text ?? ''
      this.bannerEl.classList.toggle('on', text !== null)
    }
  }

  /** A kill stamp: who fell, and what it paid. Fades after 1.6 s. */
  killBanner(name: string, bounty: number, deadEye: boolean): void {
    this.killBannerEl.replaceChildren()
    el('div', 'fr-kill-banner-top', this.killBannerEl, deadEye ? 'DEAD-EYE KILL' : 'KILL')
    el('div', 'fr-kill-banner-name', this.killBannerEl, name)
    if (bounty > 0) {
      el('div', 'fr-kill-banner-bounty', this.killBannerEl, `+$${bounty}`)
    }
    this.killBannerEl.className = `fr-kill-banner on${deadEye ? ' deadeye' : ''}`
    if (this.killBannerTimer) {
      clearTimeout(this.killBannerTimer)
    }
    this.killBannerTimer = setTimeout(() => {
      this.killBannerEl.classList.remove('on')
    }, 1600)
  }

  dispose(): void {
    this.feedback.dispose()
    if (this.toastTimer) {
      clearTimeout(this.toastTimer)
    }
    if (this.killBannerTimer) {
      clearTimeout(this.killBannerTimer)
    }
    this.root.remove()
  }
}
