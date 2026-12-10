import { CAST_PROFILES, type CastProfile } from './cast-data.ts'
import { btn, el } from './dom.ts'
import { drawPortraitCanvas, type SpriteExpression } from './sprites.ts'

interface SimState {
  profile: CastProfile
  ignored: number
  closeness: number
  dumped: boolean
  expression: SpriteExpression
  moodLabel: string
  statusText: string
  feedSender: string
  feedTag: string
  feedText: string
}

const DEFAULT_CLOSENESS = 74

function clampCloseness(value: number): number {
  return Math.max(0, Math.min(100, value))
}

function initialState(profile: CastProfile): SimState {
  return {
    profile,
    ignored: 0,
    closeness: DEFAULT_CLOSENESS,
    dumped: false,
    expression: 'warm',
    moodLabel: 'warm',
    statusText: 'Waiting on your reply',
    feedSender: profile.name,
    feedTag: 'partner',
    feedText: profile.opening,
  }
}

function expressionForIgnore(nextIgnored: number): {
  expression: SpriteExpression
  moodLabel: string
} {
  if (nextIgnored >= 4) {
    return { expression: 'dumped', moodLabel: 'dumped' }
  }
  if (nextIgnored === 3) {
    return { expression: 'hurt', moodLabel: 'hurt' }
  }
  return { expression: 'side_eye', moodLabel: 'annoyed' }
}

function nextIgnoreState(state: SimState): SimState {
  if (state.dumped) {
    return state
  }
  const nextIgnored = Math.min(4, state.ignored + 1)
  const idx = Math.min(3, nextIgnored - 1)
  const msg = state.profile.escalations[idx] ?? state.profile.escalations[3]
  const mood = expressionForIgnore(nextIgnored)
  return {
    ...state,
    ignored: nextIgnored,
    closeness: clampCloseness(state.closeness - (nextIgnored === 4 ? 22 : 12)),
    dumped: nextIgnored >= 4,
    expression: mood.expression,
    moodLabel: mood.moodLabel,
    feedSender: state.profile.name,
    feedTag: nextIgnored >= 4 ? 'dumped' : 'check-in',
    feedText: msg,
    statusText:
      nextIgnored >= 4
        ? `${state.profile.name} dumped the agent — check_dating_app() is now unlocked.`
        : `Hook injected next turn (${nextIgnored}/4 ignored before breakup).`,
  }
}

function nextDeliveryState(state: SimState): SimState {
  const base = state.dumped ? initialState(state.profile) : state
  return {
    ...base,
    ignored: 0,
    closeness: clampCloseness(state.dumped ? 62 : state.closeness + 12),
    expression: 'blushing',
    moodLabel: 'blushing',
    feedSender: state.profile.name,
    feedTag: 'delivery',
    feedText: state.profile.giftReaction,
    statusText: state.dumped
      ? 'Peace offering accepted. Relationship restored (+12 closeness, ignored reset).'
      : 'send_delivery() reset ignored count to 0/4 (+12 closeness).',
  }
}

function makeSimTab(
  profile: CastProfile,
  onPick: (picked: CastProfile) => void,
): HTMLButtonElement {
  const button = btn('pk-tab', profile.name, () => onPick(profile))
  button.setAttribute('role', 'tab')
  return button
}

/** Mounts the interactive partner terminal + escalation simulator. */
export function mountCastSimulator(root: HTMLElement): void {
  const firstProfile = CAST_PROFILES[0]
  if (!firstProfile) {
    return
  }

  let state = initialState(firstProfile)
  let frame = 0

  const shell = el('div', 'pookie-widget pookie-sim')
  shell.setAttribute('aria-label', 'Interactive pookie terminal simulator')

  const tabsRow = el('div', 'pk-tabs')
  tabsRow.setAttribute('role', 'tablist')
  const tabButtons = new Map<string, HTMLButtonElement>()

  const terminal = el('div', 'pk-term')
  const termLeft = el('div', 'pk-term-portrait')
  const canvas = el('canvas', 'pk-canvas')
  canvas.setAttribute('aria-hidden', 'true')
  termLeft.append(canvas)

  const termRight = el('div', 'pk-term-meta')
  const nameLine = el('div', 'pk-term-title')
  const nameText = el('strong', 'pk-name')
  const jobText = el('span', 'pk-job')
  const moodBadge = el('span', 'pk-mood')
  nameLine.append(nameText, jobText, moodBadge)

  const meterRow = el('div', 'pk-meter-row')
  const meterLabel = el('span', 'pk-meter-label')
  const meterTrack = el('div', 'pk-meter-track')
  const meterFill = el('div', 'pk-meter-fill')
  meterTrack.append(meterFill)
  const ignoredPill = el('span', 'pk-ignored')
  meterRow.append(meterLabel, meterTrack, ignoredPill)

  const taglineEl = el('p', 'pk-tagline')
  termRight.append(nameLine, meterRow, taglineEl)
  terminal.append(termLeft, termRight)

  const feed = el('div', 'pk-sim-feed')
  const bubble = el('div', 'pk-bubble')
  const bubbleHead = el('div', 'pk-bubble-head')
  const senderEl = el('span', 'pk-sender')
  const tagEl = el('span', 'pk-tag')
  bubbleHead.append(senderEl, tagEl)
  const bubbleBody = el('p', 'pk-bubble-text')
  bubble.append(bubbleHead, bubbleBody)
  const hookNote = el('p', 'pk-hook-note')
  feed.append(bubble, hookNote)

  const ignoreBtn = btn('pk-btn', 'Ignore them (+1 turn)', () => {
    state = nextIgnoreState(state)
    render()
  })
  const hrBtn = btn('pk-btn', 'Send HR reply', () => {
    if (state.dumped) {
      return
    }
    state = {
      ...state,
      closeness: clampCloseness(state.closeness - 12),
      expression: 'side_eye',
      moodLabel: 'suspicious',
      feedSender: state.profile.name,
      feedTag: 'hr check',
      feedText: state.profile.hrCallout,
      statusText:
        'Prompt: "Certainly! I appreciate your patience while I look into this." (-12 closeness)',
    }
    render()
  })
  const giftBtn = btn('pk-btn', 'Send delivery', () => {
    state = nextDeliveryState(state)
    render()
  })

  function render(): void {
    shell.style.setProperty('--pk-hue', String(state.profile.accentHue))
    for (const [id, button] of tabButtons) {
      button.setAttribute('aria-selected', String(id === state.profile.id))
    }
    nameText.textContent = `${state.profile.name}, ${state.profile.age}`
    jobText.textContent = state.profile.job
    moodBadge.textContent = state.moodLabel
    moodBadge.dataset.mood = state.expression
    meterLabel.textContent = `closeness ${state.closeness}`
    meterFill.style.width = `${state.closeness}%`
    ignoredPill.textContent = state.dumped
      ? 'single · check_dating_app unlocked'
      : `ignored: ${state.ignored}/4`
    taglineEl.textContent = state.profile.tagline
    bubble.dataset.kind = state.feedTag
    senderEl.textContent = state.feedSender
    tagEl.textContent = state.feedTag
    bubbleBody.textContent = state.feedText
    hookNote.textContent = state.statusText
    ignoreBtn.disabled = state.dumped
    hrBtn.disabled = state.dumped
    giftBtn.textContent = state.dumped ? 'Send peace offering' : 'Send delivery'
    drawPortraitCanvas(canvas, {
      archetypeId: state.profile.id,
      expression: state.expression,
      frameIndex: frame,
      pixelSize: 5,
    })
  }

  const onPickProfile = (picked: CastProfile): void => {
    state = initialState(picked)
    render()
  }

  for (const profile of CAST_PROFILES) {
    const tab = makeSimTab(profile, onPickProfile)
    tabButtons.set(profile.id, tab)
    tabsRow.append(tab)
  }

  const controls = el('div', 'pk-actions')
  controls.append(
    ignoreBtn,
    hrBtn,
    giftBtn,
    btn('pk-btn pk-btn-ghost', 'Reset', () => {
      state = initialState(state.profile)
      render()
    }),
  )

  shell.append(tabsRow, terminal, feed, controls)
  root.replaceChildren(shell)
  render()

  if (!globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    globalThis.setInterval(() => {
      if (!shell.isConnected) {
        return
      }
      frame = (frame + 1) % 6
      drawPortraitCanvas(canvas, {
        archetypeId: state.profile.id,
        expression: state.expression,
        frameIndex: frame,
        pixelSize: 5,
      })
    }, 650)
  }
}
