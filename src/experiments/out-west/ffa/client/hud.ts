import { money } from '../../data/economy.ts'
import { el } from '../../ui/sheet.ts'
import { buildDeathCard, buildHudChrome, buildPauseMenu } from './hud-dom.ts'
export interface HudState {
  weapon: { label: string; max: number }
  dynamite: boolean
  hp: number
  ammo: number
  reload: number | null
  carried: number
  banked: number
  players: number
  mostWanted: boolean
  channel: { label: string; t: number } | null
  prompt: string | null
  protectedFor: number
}
export interface ReticleState {
  x: number
  y: number
  visible: boolean
  close: number | null
  ready: boolean
}
export type FeedKind = 'kill' | 'you' | 'died' | 'info' | 'gold'
export interface HudOptions {
  touch: boolean
  onLeave: () => void
  onExit: () => void
  onRiders: () => void
  onKiller: () => void
  onMenu?: (open: boolean) => void
}

export class Hud {
  readonly root: HTMLElement
  readonly menuSettings: HTMLElement
  readonly mapSlot: HTMLElement
  private readonly c: ReturnType<typeof buildHudChrome>
  private readonly d: ReturnType<typeof buildDeathCard>
  private readonly m: ReturnType<typeof buildPauseMenu>
  private focusBeforePause: HTMLElement | undefined
  private readonly opts: HudOptions
  private readonly last = new Map<string, string | number | boolean>()
  private killBannerTimer: ReturnType<typeof setTimeout> | undefined = undefined
  private toastTimer: ReturnType<typeof setTimeout> | undefined = undefined
  private readonly animations = new Map<string, Animation>()
  constructor(parent: HTMLElement, opts: HudOptions) {
    this.opts = opts
    this.root = el('div', `fr-hud fr-ui${opts.touch ? ' fr-touchui' : ''}`, parent)
    this.c = buildHudChrome(this.root, opts.touch)
    this.mapSlot = this.c.mapSlot
    this.d = buildDeathCard(this.root, opts.onKiller)
    this.m = buildPauseMenu(this.root, this.c.menuBtn, opts, {
      onToggle: () => this.toggleMenu(),
      onClose: () => this.setMenu(false),
    })
    this.menuSettings = this.m.menuSettings
  }
  get menuOpen(): boolean {
    return this.m.menuEl.classList.contains('on')
  }
  toggleMenu(): void {
    this.setMenu(!this.menuOpen)
  }
  setMenu(open: boolean): void {
    if (open === this.menuOpen) {
      return
    }
    this.m.menuEl.classList.toggle('on', open)
    this.root.classList.toggle('paused', open)
    this.opts.onMenu?.(open)
    if (open) {
      const active = document.activeElement
      this.focusBeforePause = active instanceof HTMLElement ? active : undefined
      this.m.resumeButton.focus({ preventScroll: true })
    } else {
      this.focusBeforePause?.focus({ preventScroll: true })
      this.focusBeforePause = undefined
    }
  }
  private changed(key: string, v: string | number | boolean): boolean {
    if (this.last.get(key) === v) {
      return false
    }
    this.last.set(key, v)
    return true
  }
  private playAnim(name: string, target: HTMLElement, frames: Keyframe[], duration: number): void {
    this.animations.get(name)?.cancel()
    this.animations.set(name, target.animate(frames, { duration, easing: 'ease-out' }))
  }
  update(s: HudState): void {
    const c = this.c
    const hp = Math.max(0, Math.round(s.hp))
    if (this.changed('hp', hp)) {
      c.hpFill.style.transform = `scaleX(${hp / 100})`
      c.hpFill.classList.toggle('low', hp <= 34)
      c.hpText.textContent = String(hp)
    }
    if (this.changed('ammo', `${s.ammo}/${s.weapon.max}`)) {
      for (const [i, p] of c.pips.entries()) {
        p.classList.toggle('spent', i >= s.ammo)
        p.hidden = i >= s.weapon.max
      }
    }
    if (this.changed('weapon', s.weapon.label)) {
      c.weaponEl.textContent = s.weapon.label
      c.weaponEl.classList.toggle('on', s.weapon.label !== '')
    }
    for (const [key, node, on] of [
      ['dyn', c.dynamiteEl, s.dynamite],
      ['reload', c.reloadEl, s.reload !== null],
      ['carry', c.tcEl, s.carried > 0],
      ['mw', c.mwEl, s.mostWanted],
      ['prot', c.protectEl, s.protectedFor > 0],
    ] as const) {
      if (this.changed(key, on)) {
        node.classList.toggle('on', on)
      }
    }
    c.tcEl.classList.toggle('carry', s.carried > 0)
    if (this.changed('carried', s.carried)) {
      c.carriedEl.textContent = money(s.carried)
      this.playAnim(
        'carry',
        c.carriedEl,
        [{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }],
        350,
      )
    }
    if (this.changed('banked', s.banked)) {
      c.bankedEl.textContent = `${money(s.banked)} banked`
      c.bankedEl.hidden = s.banked <= 0
    }
    if (this.changed('players', s.players)) {
      this.m.playersEl.textContent = `Players (${s.players})`
    }
    const ch = s.channel
    if (this.changed('ch', ch ? ch.label : '')) {
      c.channelEl.classList.toggle('on', ch !== null)
      c.channelLabel.textContent = ch?.label ?? ''
    }
    if (ch) {
      c.channelFill.style.transform = `scaleX(${Math.min(1, ch.t)})`
    }
    if (this.changed('prompt', s.prompt ?? '')) {
      c.promptEl.textContent = s.prompt ?? ''
      c.promptEl.classList.toggle('on', s.prompt !== null)
    }
  }
  feed(html: string, kind: FeedKind): void {
    const portrait = matchMedia('(orientation: portrait)').matches
    const row = el('div', `fr-feed-row fr-feed-${kind}`, this.c.feedEl, html)
    row.title = html
    while (this.c.feedEl.childElementCount > (portrait ? 2 : 4)) {
      this.c.feedEl.firstElementChild?.remove()
    }
    const ms = portrait ? 3000 : 4000
    setTimeout(() => row.classList.add('out'), ms)
    setTimeout(() => row.remove(), ms + 500)
  }
  toast(text: string, kind = '', ms = 1800): void {
    this.c.toastEl.textContent = text
    this.c.toastEl.className = `fr-toast on ${kind}`
    clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => this.c.toastEl.classList.remove('on'), ms)
  }
  hurt(amount: number): void {
    this.playAnim(
      'hurt',
      this.c.hurtEl,
      [{ opacity: Math.min(0.9, 0.25 + amount / 70) }, { opacity: 0 }],
      600,
    )
  }
  hit(kill: boolean, crit = false): void {
    this.c.hitEl.className = `fr-hitmark${kill ? ' kill' : ''}${crit ? ' crit' : ''}`
    this.playAnim(
      'hit-scale',
      this.c.hitEl,
      [{ transform: 'scale(1.7)' }, { transform: 'scale(1)' }],
      kill ? 200 : 120,
    )
    this.playAnim('hit-opacity', this.c.hitEl, [{ opacity: 1 }, { opacity: 0 }], 350)
  }
  setReticle(state: ReticleState): void {
    const { x, y, visible, close, ready } = state
    if (this.changed('retv', visible)) {
      this.c.reticle.classList.toggle('on', visible)
    }
    if (!visible) {
      return
    }
    const at = `translate(${Math.round(x * 2) / 2}px, ${Math.round(y * 2) / 2}px)`
    if (this.changed('retxy', at)) {
      this.c.reticle.style.transform = at
    }
    let k = 'n'
    if (close !== null) {
      k = ready ? 'r' : 'c'
    }
    if (this.changed('retk', k)) {
      this.c.reticle.classList.toggle('dead-eye', close !== null)
      this.c.reticle.classList.toggle('ready', ready)
    }
    if (close !== null) {
      this.c.reticle.style.setProperty('--close', String(close))
    }
  }
  setCrosshair(shooter: boolean, spread: number, onTarget: boolean): void {
    if (this.changed('xshoot', shooter)) {
      this.c.reticle.classList.toggle('shooter', shooter)
    }
    if (!shooter) {
      return
    }
    const gap = Math.round(spread * 2) / 2
    if (this.changed('xgap', gap)) {
      this.c.ticks.style.setProperty('--gap', `${gap}px`)
    }
    if (this.changed('xtgt', onTarget)) {
      this.c.reticle.classList.toggle('target', onTarget)
    }
  }
  death(killer: string | null, sub: string, seconds: number, person = false): void {
    if (this.changed('death', killer ?? '\u0000')) {
      this.d.deathEl.classList.add('on')
      this.d.deathName.textContent = killer ?? 'The frontier'
      this.d.deathSub.textContent = sub
      this.d.deathPoster.hidden = !person
    }
    const s = Math.ceil(seconds)
    if (this.changed('deathS', s)) {
      this.d.deathCount.textContent = s > 0 ? `Respawn in ${s}…` : ''
    }
  }
  alive(): void {
    if (this.changed('death', '')) {
      this.d.deathEl.classList.remove('on')
    }
  }
  banner(text: string | null): void {
    if (this.changed('banner', text ?? '')) {
      this.c.bannerEl.textContent = text ?? ''
      this.c.bannerEl.classList.toggle('on', text !== null)
    }
  }
  killBanner(name: string, bounty: number, deadEye: boolean): void {
    this.c.killBannerEl.replaceChildren(
      el('div', 'fr-kill-banner-top', undefined, deadEye ? 'DEAD-EYE KILL' : 'KILL'),
      el('div', 'fr-kill-banner-name', undefined, name),
      ...(bounty > 0 ? [el('div', 'fr-kill-banner-bounty', undefined, `+$${bounty}`)] : []),
    )
    this.c.killBannerEl.className = `fr-kill-banner on${deadEye ? ' deadeye' : ''}`
    clearTimeout(this.killBannerTimer)
    this.killBannerTimer = setTimeout(() => this.c.killBannerEl.classList.remove('on'), 1600)
  }
  dispose(): void {
    for (const anim of this.animations.values()) {
      anim.cancel()
    }
    this.animations.clear()
    clearTimeout(this.toastTimer)
    clearTimeout(this.killBannerTimer)
    this.root.remove()
  }
}
