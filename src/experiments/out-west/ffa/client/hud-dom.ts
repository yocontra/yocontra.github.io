import { icon } from '../../ui/icons.ts'
import { REVOLVER_ROUNDS } from '../sim/constants.ts'
import type { HudOptions } from './hud.ts'

const BANK_HELP = 'Follow the $ marker. Stand still at a bank window to deposit your cash.'

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls: string,
  parent: HTMLElement,
  text = '',
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  e.className = cls
  if (text) {
    e.textContent = text
  }
  parent.append(e)
  return e
}

export interface HudChromeDom {
  menuBtn: HTMLButtonElement
  hpFill: HTMLElement
  hpText: HTMLElement
  pips: HTMLElement[]
  reloadEl: HTMLElement
  weaponEl: HTMLElement
  dynamiteEl: HTMLElement
  protectEl: HTMLElement
  tcEl: HTMLElement
  carriedEl: HTMLElement
  bankedEl: HTMLElement
  mwEl: HTMLElement
  mapSlot: HTMLElement
  feedEl: HTMLElement
  channelEl: HTMLElement
  channelLabel: HTMLElement
  channelFill: HTMLElement
  promptEl: HTMLElement
  toastEl: HTMLElement
  killBannerEl: HTMLElement
  hurtEl: HTMLElement
  reticle: HTMLElement
  ticks: HTMLElement
  hitEl: HTMLElement
  dmg: HTMLElement[]
  bannerEl: HTMLElement
  lowPowerEl: HTMLElement
  rotateEl: HTMLElement
  clickEl: HTMLElement
}

export function buildHudChrome(root: HTMLElement, touch: boolean): HudChromeDom {
  const tl = el('div', 'fr-tl', root)
  const menuBtn = el('button', 'fr-menu-btn fr-hit', tl, '≡')
  menuBtn.type = 'button'
  menuBtn.setAttribute('aria-label', 'Menu')
  menuBtn.title = 'Open pause menu'
  const vitals = el('div', 'fr-vitals', tl)
  const hp = el('div', 'fr-hp', vitals)
  const hpFill = el('div', 'fr-hp-fill', hp)
  const hpText = el('div', 'fr-hp-text', hp, '100')
  const ammo = el('div', 'fr-ammo', vitals)
  const pips: HTMLElement[] = []
  for (let i = 0; i < REVOLVER_ROUNDS; i++) {
    pips.push(el('div', 'fr-pip', ammo))
  }
  const reloadEl = el('div', 'fr-reload', ammo, 'RELOADING')
  const weaponEl = el('div', 'fr-weapon', vitals)
  const dynamiteEl = el('div', 'fr-dynamite', vitals, touch ? 'Dynamite' : 'Dynamite · G')
  dynamiteEl.prepend(icon('dynamite'))
  const protectEl = el('div', 'fr-protect', vitals, 'PROTECTED')

  // The money readout: only the banked purse until you carry cash, then the carry, big, with an
  // AT RISK tag (it drops if you die).
  const tcEl = el('div', 'fr-tc', root)
  const carry = el('div', 'fr-carry', tcEl)
  const carriedEl = el('div', 'fr-carried', carry, '$0')
  el('div', 'fr-carried-label', carry, 'at risk')
  const bankedEl = el('div', 'fr-banked', tcEl, '$0 banked')
  const mwEl = el('div', 'fr-mw', tcEl, '★ MOST WANTED · +50%')

  const tr = el('div', 'fr-tr', root)
  const mapSlot = el('div', 'fr-map-slot', tr)
  const feedEl = el('div', 'fr-feed', tr)

  const channelEl = el('div', 'fr-channel', root)
  const channelLabel = el('div', 'fr-channel-label', channelEl)
  const bar = el('div', 'fr-channel-bar', channelEl)
  const channelFill = el('div', 'fr-channel-fill', bar)
  const promptEl = el('div', 'fr-prompt', root)
  const toastEl = el('div', 'fr-toast', root)
  const killBannerEl = el('div', 'fr-kill-banner', root)
  const hurtEl = el('div', 'fr-hurt', root)
  const reticle = el('div', 'fr-reticle', root)
  el('div', 'fr-reticle-ring', reticle)
  // the shooter crosshair: four ticks that open with the spread, and a centre dot
  const ticks = el('div', 'fr-ticks', reticle)
  for (const side of ['t', 'r', 'b', 'l']) {
    el('div', `fr-tick fr-tick-${side}`, ticks)
  }
  el('div', 'fr-dot', ticks)
  const hitEl = el('div', 'fr-hitmark', reticle)
  const ring = el('div', 'fr-dmg-ring', root)
  const dmg: HTMLElement[] = []
  for (let i = 0; i < 4; i++) {
    dmg.push(el('div', 'fr-dmg', ring))
  }
  const bannerEl = el('div', 'fr-banner', root)
  const lowPowerEl = el('div', 'fr-lowpower', root, 'Low Power Mode: 30 fps')
  const rotateEl = el('div', 'fr-rotate', root, 'Turn your phone sideways')
  const clickEl = el('div', 'fr-rotate fr-click', root, 'Click to play')

  return {
    menuBtn,
    hpFill,
    hpText,
    pips,
    reloadEl,
    weaponEl,
    dynamiteEl,
    protectEl,
    tcEl,
    carriedEl,
    bankedEl,
    mwEl,
    mapSlot,
    feedEl,
    channelEl,
    channelLabel,
    channelFill,
    promptEl,
    toastEl,
    killBannerEl,
    hurtEl,
    reticle,
    ticks,
    hitEl,
    dmg,
    bannerEl,
    lowPowerEl,
    rotateEl,
    clickEl,
  }
}

export interface DeathCardDom {
  deathEl: HTMLElement
  deathName: HTMLElement
  deathSub: HTMLElement
  deathCount: HTMLElement
  deathPoster: HTMLButtonElement
}

export function buildDeathCard(root: HTMLElement, onKiller: () => void): DeathCardDom {
  const deathEl = el('div', 'fr-death', root)
  const poster = el('div', 'fr-poster', deathEl)
  el('div', 'fr-poster-head', poster, 'SHOT DOWN BY')
  const deathName = el('div', 'fr-poster-name', poster)
  const deathSub = el('div', 'fr-poster-sub', poster)
  const deathCount = el('div', 'fr-poster-count', poster)
  const deathPoster = el(
    'button',
    'fr-menu-item fr-hit fr-poster-link',
    poster,
    'His wanted poster',
  )
  deathPoster.type = 'button'
  deathPoster.hidden = true
  deathPoster.title = 'View your killer’s wanted poster'
  deathPoster.addEventListener('click', (e) => {
    e.stopPropagation()
    onKiller()
  })
  return { deathEl, deathName, deathSub, deathCount, deathPoster }
}

export interface PauseMenuDom {
  menuEl: HTMLElement
  menuSettings: HTMLElement
  resumeButton: HTMLButtonElement
  playersEl: HTMLButtonElement
}

export function buildPauseMenu(
  root: HTMLElement,
  menuBtn: HTMLButtonElement,
  opts: HudOptions,
  hooks: { onToggle: () => void; onClose: () => void },
): PauseMenuDom {
  const menuEl = el('div', 'fr-menu fr-hit', root)
  const card = el('div', 'fr-menu-card', menuEl)
  // the title and a close ✕, then Resume first (sticky: it never scrolls off a short screen),
  // then the settings and the way out side by side when the screen is short
  const head = el('div', 'fr-menu-head', card)
  el('h2', 'fr-menu-title', head, 'Paused')
  const shut = el('button', 'fr-menu-x fr-hit', head, '✕')
  shut.setAttribute('aria-label', 'Resume')
  shut.title = 'Resume game'
  const back = el('button', 'fr-menu-item fr-menu-resume fr-hit', card, 'Resume')
  back.title = 'Resume game'
  const cols = el('div', 'fr-menu-cols', card)
  const left = el('div', 'fr-menu-col', cols)
  const right = el('div', 'fr-menu-col', cols)
  const menuSettings = el('div', 'fr-menu-settings', left)
  el(
    'p',
    'fr-menu-note',
    right,
    'Leaving drops your carried money, unless you’re in the bank. Banked money is safe.',
  )
  const howto = el('button', 'fr-menu-item fr-menu-quiet fr-hit', right, 'How to play')
  howto.title = 'Show controls and how to play'
  const help = el('section', 'fr-help', left)
  help.hidden = true
  el('h3', '', help, 'How to play')
  const instructions = opts.touch
    ? [
        [
          'Move and look',
          'Move with your left thumb. Drag the right side to look. Push forward to sprint.',
        ],
        ['Shoot', 'FIRE shoots. Hold AIM to line up a shot. RELOAD fills your gun.'],
        ['Take cover', 'JUMP clears low cover. CROUCH lowers your stance. ROLL dodges.'],
        ['Win the money', 'Defeated riders drop bags. Walk over a bag to collect it.'],
        ['Bank it', BANK_HELP],
        ['Call a duel', 'Aim at a rider and tap CALL. Wait for the bell before firing.'],
      ]
    : [
        ['Move and look', 'Click the game to aim. WASD moves; Shift sprints.'],
        ['Shoot', 'Left click fires. Right click aims. R reloads.'],
        ['Take cover', 'Space jumps. C crouches. Alt rolls. G throws dynamite.'],
        ['Win the money', 'Defeated riders drop bags. Walk over a bag to collect it.'],
        ['Bank it', BANK_HELP],
        ['Call a duel', 'Aim at a rider and press Q. Wait for the bell before firing.'],
      ]
  for (const [label, text] of instructions) {
    el('h4', '', help, label)
    el('p', '', help, text)
  }

  // who's in town (report and block live there)
  const playersEl = el('button', 'fr-menu-item fr-menu-quiet fr-hit', right, 'Players')
  playersEl.title = 'See players in town to report or block'
  const leave = el('button', 'fr-menu-item fr-hit', right, 'Leave (5 s)')
  leave.title = 'Leave town safely after 5 seconds (keeps carried money)'
  const exit = el(
    'button',
    'fr-menu-item fr-menu-quiet fr-hit',
    right,
    'Quit now (lose carried money)',
  )
  exit.title = 'Leave immediately and drop carried money'
  playersEl.addEventListener('click', (e) => {
    e.stopPropagation()
    hooks.onClose()
    opts.onRiders()
  })
  for (const b of [howto, playersEl, leave, exit, back, shut]) {
    b.type = 'button'
  }
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation()
    hooks.onToggle()
  })
  for (const b of [back, shut]) {
    b.addEventListener('click', (e) => {
      e.stopPropagation()
      hooks.onClose()
    })
  }
  howto.addEventListener('click', (e) => {
    e.stopPropagation()
    if (opts.onHowTo) {
      hooks.onClose()
      opts.onHowTo()
    } else {
      help.hidden = !help.hidden
      menuSettings.hidden = !help.hidden
      howto.textContent = help.hidden ? 'How to play' : 'Back to settings'
      howto.title = help.hidden ? 'Show controls and how to play' : 'Return to settings'
    }
  })
  leave.addEventListener('click', () => {
    hooks.onClose()
    opts.onLeave()
  })
  exit.addEventListener('click', () => {
    hooks.onClose()
    opts.onExit()
  })
  return { menuEl, menuSettings, resumeButton: back, playersEl }
}
