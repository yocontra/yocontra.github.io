import { icon } from '../../ui/icons.ts'
import { btn, el, h } from '../../ui/sheet.ts'
import { REVOLVER_ROUNDS } from '../sim/constants.ts'
import type { HudOptions } from './hud.ts'
export function buildHudChrome(root: HTMLElement, touch: boolean) {
  const tl = el('div', 'fr-tl', root)
  const menuBtn = btn(
    '≡',
    { className: 'fr-menu-btn fr-hit', ariaLabel: 'Menu', title: 'Open pause menu' },
    () => undefined,
  )
  const vitals = el('div', 'fr-vitals')
  tl.append(menuBtn, vitals)
  const hp = el('div', 'fr-hp', vitals)
  const hpFill = el('div', 'fr-hp-fill', hp)
  const hpText = el('div', 'fr-hp-text', hp, '100')
  const ammo = el('div', 'fr-ammo', vitals)
  const pips = Array.from({ length: REVOLVER_ROUNDS }, () => el('div', 'fr-pip', ammo))
  const reloadEl = el('div', 'fr-reload', ammo, 'RELOADING')
  const weaponEl = el('div', 'fr-weapon', vitals)
  const dynamiteEl = el('div', 'fr-dynamite', vitals, touch ? 'Dynamite' : 'Dynamite · G')
  dynamiteEl.prepend(icon('dynamite'))
  const protectEl = el('div', 'fr-protect', vitals, 'PROTECTED')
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
  const channelFill = el('div', 'fr-channel-fill', el('div', 'fr-channel-bar', channelEl))
  const reticle = el('div', 'fr-reticle', root)
  el('div', 'fr-reticle-ring', reticle)
  const ticks = el('div', 'fr-ticks', reticle)
  for (const side of ['t', 'r', 'b', 'l']) {
    el('div', `fr-tick fr-tick-${side}`, ticks)
  }
  el('div', 'fr-dot', ticks)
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
    promptEl: el('div', 'fr-prompt', root),
    toastEl: el('div', 'fr-toast', root),
    killBannerEl: el('div', 'fr-kill-banner', root),
    hurtEl: el('div', 'fr-hurt', root),
    reticle,
    ticks,
    hitEl: el('div', 'fr-hitmark', reticle),
    bannerEl: el('div', 'fr-banner', root),
  }
}
export function buildDeathCard(root: HTMLElement, onKiller: () => void) {
  const deathEl = el('div', 'fr-death', root)
  const poster = el('div', 'fr-poster', deathEl)
  el('div', 'fr-poster-head', poster, 'SHOT DOWN BY')
  const deathName = el('div', 'fr-poster-name', poster)
  const deathSub = el('div', 'fr-poster-sub', poster)
  const deathCount = el('div', 'fr-poster-count', poster)
  const deathPoster = btn(
    'His wanted poster',
    {
      className: 'fr-menu-item fr-hit fr-poster-link',
      title: 'View your killer’s wanted poster',
      hidden: true,
    },
    onKiller,
  )
  poster.append(deathPoster)
  return { deathEl, deathName, deathSub, deathCount, deathPoster }
}
export function buildPauseMenu(
  root: HTMLElement,
  menuBtn: HTMLButtonElement,
  opts: HudOptions,
  hooks: { onToggle: () => void; onClose: () => void },
) {
  const menuEl = el('div', 'fr-menu fr-hit', root)
  const card = el('div', 'fr-menu-card', menuEl)
  const head = el('div', 'fr-menu-head', card)
  el('h2', 'fr-menu-title', head, 'Paused')
  head.append(
    btn(
      '✕',
      { className: 'fr-menu-x fr-hit', ariaLabel: 'Resume', title: 'Resume game' },
      hooks.onClose,
    ),
  )
  const resumeButton = btn(
    'Resume',
    { className: 'fr-menu-item fr-menu-resume fr-hit', title: 'Resume game' },
    hooks.onClose,
  )
  card.append(resumeButton)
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
  const help = el('section', 'fr-help', left, { hidden: true })
  el('h3', '', help, 'How to play')
  const instructions = [
    [
      'Move and look',
      opts.touch
        ? 'Move with your left thumb. Drag the right side to look. Push forward to sprint.'
        : 'Click the game to aim. WASD moves; Shift sprints.',
    ],
    [
      'Shoot',
      opts.touch
        ? 'FIRE shoots. Hold AIM to line up a shot. RELOAD fills your gun.'
        : 'Left click fires. Right click aims. R reloads.',
    ],
    [
      'Take cover',
      opts.touch
        ? 'JUMP clears low cover. CROUCH lowers your stance. ROLL dodges.'
        : 'Space jumps. C crouches. Alt rolls. G throws dynamite.',
    ],
    ['Win the money', 'Defeated riders drop bags. Walk over a bag to collect it.'],
    ['Bank it', 'Follow the $ marker. Stand still at a bank window to deposit your cash.'],
    [
      'Call a duel',
      `Aim at a rider and ${opts.touch ? 'tap CALL' : 'press Q'}. Wait for the bell before firing.`,
    ],
  ] as const
  for (const [label, text] of instructions) {
    help.append(h('h4', { text: label }), h('p', { text }))
  }
  const actionBtn = (label: string, title: string, run: () => void, quiet = true) =>
    btn(label, { className: `fr-menu-item${quiet ? ' fr-menu-quiet' : ''} fr-hit`, title }, run)
  const howto = actionBtn('How to play', 'Show controls and how to play', () => {
    help.hidden = !help.hidden
    menuSettings.hidden = !help.hidden
    howto.textContent = help.hidden ? 'How to play' : 'Back to settings'
    howto.title = help.hidden ? 'Show controls and how to play' : 'Return to settings'
  })
  const playersEl = actionBtn('Players', 'See players in town to report or block', () => {
    hooks.onClose()
    opts.onRiders()
  })
  const leave = actionBtn(
    'Leave (5 s)',
    'Leave town safely after 5 seconds (keeps carried money)',
    () => {
      hooks.onClose()
      opts.onLeave()
    },
    false,
  )
  const exit = actionBtn(
    'Quit now (lose carried money)',
    'Leave immediately and drop carried money',
    () => {
      hooks.onClose()
      opts.onExit()
    },
  )
  right.append(howto, playersEl, leave, exit)
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation()
    hooks.onToggle()
  })
  return { menuEl, menuSettings, resumeButton, playersEl }
}
