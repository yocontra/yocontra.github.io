import { CAST_PROFILES, type CastProfile } from './cast-data.ts'
import { btn, el } from './dom.ts'
import { drawPortraitCanvas, type SpriteExpression } from './sprites.ts'

interface SimState {
  profile: CastProfile
  unread: number
  ignored: number
  hrStrikes: number
  closeness: number
  dumped: boolean
  expression: SpriteExpression
  moodLabel: string
  statusText: string
  feedSender: string
  feedTag: string
  feedText: string
}

interface IgnoredStep {
  expression: SpriteExpression
  moodLabel: string
  closenessDrop: number
  feedTag: string
}

const DEFAULT_CLOSENESS = 74
const MAX_IGNORED = 5

const IGNORED_STEPS: readonly [IgnoredStep, IgnoredStep, IgnoredStep, IgnoredStep, IgnoredStep] = [
  { expression: 'typing', moodLabel: 'playful', closenessDrop: 4, feedTag: 'check-in' },
  { expression: 'warm', moodLabel: 'waiting', closenessDrop: 8, feedTag: 'check-in' },
  { expression: 'side_eye', moodLabel: 'annoyed', closenessDrop: 12, feedTag: 'ignored' },
  { expression: 'hurt', moodLabel: 'hurt', closenessDrop: 16, feedTag: 'ignored' },
  { expression: 'dumped', moodLabel: 'dumped', closenessDrop: 22, feedTag: 'dumped' },
]

function clampCloseness(value: number): number {
  return Math.max(0, Math.min(100, value))
}

function formatStatusPill(state: SimState): string {
  if (state.dumped) {
    return 'single · check_dating_app unlocked'
  }
  if (state.ignored > 0) {
    return `unread: ${state.unread} · ignored ${state.ignored}/${MAX_IGNORED}`
  }
  return `unread: ${state.unread}`
}

function initialState(profile: CastProfile): SimState {
  return {
    profile,
    unread: 1,
    ignored: 0,
    hrStrikes: 0,
    closeness: DEFAULT_CLOSENESS,
    dumped: false,
    expression: 'warm',
    moodLabel: 'warm',
    statusText: 'Opened session via SessionStart hook · send_text() or stay heads-down',
    feedSender: profile.name,
    feedTag: 'partner',
    feedText: profile.opening,
  }
}

function stepForIgnored(ignored: number): IgnoredStep {
  const index = Math.max(0, Math.min(IGNORED_STEPS.length - 1, ignored - 1))
  return IGNORED_STEPS[index] ?? IGNORED_STEPS[4]
}

function nextCheckInState(state: SimState): SimState {
  if (state.dumped) {
    return state
  }
  const nextIgnored = Math.min(MAX_IGNORED, state.ignored + 1)
  const nextUnread = state.unread + 1
  const step = stepForIgnored(nextIgnored)
  const nextCloseness = clampCloseness(state.closeness - step.closenessDrop)
  const dumped = nextIgnored >= MAX_IGNORED || nextCloseness === 0
  if (dumped) {
    return {
      ...state,
      unread: nextUnread,
      ignored: nextIgnored,
      closeness: nextCloseness,
      dumped: true,
      expression: 'dumped',
      moodLabel: 'dumped',
      feedSender: state.profile.name,
      feedTag: 'dumped',
      feedText: state.profile.checkIns[4],
      statusText: `${state.profile.name} stopped waiting after ${nextIgnored} ignored check-ins — check_dating_app() unlocked.`,
    }
  }
  const msg = state.profile.checkIns[nextIgnored - 1] ?? state.profile.checkIns[0]
  return {
    ...state,
    unread: nextUnread,
    ignored: nextIgnored,
    closeness: nextCloseness,
    expression: step.expression,
    moodLabel: step.moodLabel,
    feedSender: state.profile.name,
    feedTag: step.feedTag,
    feedText: msg,
    statusText:
      nextIgnored === 1
        ? `Hook check-in delivered (${nextUnread} unread · -${step.closenessDrop} closeness).`
        : `Ignored ${nextIgnored}/${MAX_IGNORED} check-ins (${nextUnread} unread · -${step.closenessDrop} closeness).`,
  }
}

function nextHrState(state: SimState): SimState {
  if (state.dumped) {
    return state
  }
  const strikes = state.hrStrikes + 1
  if (strikes >= 3) {
    return {
      ...state,
      hrStrikes: strikes,
      closeness: clampCloseness(state.closeness - 20),
      dumped: true,
      expression: 'dumped',
      moodLabel: 'dumped',
      feedSender: state.profile.name,
      feedTag: 'dumped',
      feedText: state.profile.hrBreakup,
      statusText: `${state.profile.name} walked away after 3 corporate replies — check_dating_app() unlocked.`,
    }
  }
  const isSecond = strikes === 2
  return {
    ...state,
    unread: 0,
    ignored: 0,
    hrStrikes: strikes,
    closeness: clampCloseness(state.closeness - (isSecond ? 14 : 12)),
    expression: isSecond ? 'hurt' : 'side_eye',
    moodLabel: isSecond ? 'hurt' : 'suspicious',
    feedSender: state.profile.name,
    feedTag: 'hr check',
    feedText: state.profile.hrCallout,
    statusText: `Prompt: "Certainly! I appreciate your patience while I look into this." (HR strike ${strikes}/3)`,
  }
}

function nextDeliveryState(state: SimState): SimState {
  const base = state.dumped ? initialState(state.profile) : state
  return {
    ...base,
    unread: 0,
    ignored: 0,
    hrStrikes: 0,
    closeness: clampCloseness(state.dumped ? 62 : state.closeness + 12),
    expression: 'blushing',
    moodLabel: 'blushing',
    feedSender: state.profile.name,
    feedTag: 'delivery',
    feedText: state.profile.giftReaction,
    statusText: state.dumped
      ? 'Peace offering accepted. Relationship restored (+12 closeness).'
      : 'send_delivery() acknowledged pending pings (+12 closeness).',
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

/** Mounts the interactive partner terminal and check-in simulator. */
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
  const unreadPill = el('span', 'pk-ignored')
  meterRow.append(meterLabel, meterTrack, unreadPill)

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

  const checkInBtn = btn('pk-btn', 'Stay heads-down (+1 turn)', () => {
    state = nextCheckInState(state)
    render()
  })
  const hrBtn = btn('pk-btn', 'Send HR reply', () => {
    state = nextHrState(state)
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
    unreadPill.textContent = formatStatusPill(state)
    taglineEl.textContent = state.profile.tagline
    bubble.dataset.kind = state.feedTag
    senderEl.textContent = state.feedSender
    tagEl.textContent = state.feedTag
    bubbleBody.textContent = state.feedText
    hookNote.textContent = state.statusText
    checkInBtn.disabled = state.dumped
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
    checkInBtn,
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
