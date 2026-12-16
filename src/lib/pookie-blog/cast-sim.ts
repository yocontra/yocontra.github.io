import { CAST_PROFILES, type CastProfile } from './cast-data.ts'
import { btn, el } from './dom.ts'
import { drawPortraitCanvas, type SpriteExpression } from './sprites.ts'

interface SimState {
  profile: CastProfile
  unread: number
  ignored: number
  hrStrikes: number
  hasGift: boolean
  closeness: number
  dumped: boolean
  expression: SpriteExpression
  moodLabel: string
  statusText: string
  feedSender: string
  feedTag: string
  feedText: string
}

interface ExpressionInput {
  moodLabel: string
  ignored: number
  hasGift: boolean
  dumped: boolean
}

const DEFAULT_CLOSENESS = 65
const MAX_IGNORED = 4
const MAX_HR_STRIKES = 2
const LOW_CLOSENESS_DUMP_THRESHOLD = 30

function clampCloseness(value: number): number {
  return Math.max(0, Math.min(100, value))
}

function expressionForState(input: ExpressionInput): SpriteExpression {
  if (input.dumped) {
    return 'dumped'
  }
  if (input.moodLabel === 'hurt') {
    return 'hurt'
  }
  if (input.moodLabel === 'annoyed' || input.moodLabel === 'icy' || input.ignored >= 2) {
    return 'side_eye'
  }
  if (input.hasGift && input.moodLabel === 'happy') {
    return 'blushing'
  }
  if (input.moodLabel === 'happy' || input.moodLabel === 'playful') {
    return 'happy'
  }
  return 'warm'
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
    hasGift: false,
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

function nextCheckInState(state: SimState): SimState {
  if (state.dumped) {
    return state
  }
  const nextIgnored = Math.min(MAX_IGNORED, state.ignored + 1)
  const nextUnread = state.unread + 1
  const dumped =
    nextIgnored >= MAX_IGNORED ||
    (nextIgnored >= 3 && state.closeness <= LOW_CLOSENESS_DUMP_THRESHOLD)
  if (dumped) {
    const nextCloseness = clampCloseness(state.closeness - 12)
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
      feedText: state.profile.checkIns[3],
      statusText: `${state.profile.name} ended things after ${nextIgnored} ignored check-ins — check_dating_app() unlocked.`,
    }
  }
  const stepMap: Record<number, { moodLabel: string; drop: number; feedTag: string }> = {
    1: { moodLabel: 'playful', drop: 2, feedTag: 'check-in' },
    2: { moodLabel: 'annoyed', drop: 5, feedTag: 'ignored' },
    3: { moodLabel: 'hurt', drop: 8, feedTag: 'ignored' },
  }
  const step = stepMap[nextIgnored] ?? { moodLabel: 'playful', drop: 2, feedTag: 'check-in' }
  const nextCloseness = clampCloseness(state.closeness - step.drop)
  const msg = state.profile.checkIns[nextIgnored - 1] ?? state.profile.checkIns[0]
  const expression = expressionForState({
    moodLabel: step.moodLabel,
    ignored: nextIgnored,
    hasGift: state.hasGift,
    dumped: false,
  })
  return {
    ...state,
    unread: nextUnread,
    ignored: nextIgnored,
    closeness: nextCloseness,
    expression,
    moodLabel: step.moodLabel,
    feedSender: state.profile.name,
    feedTag: step.feedTag,
    feedText: msg,
    statusText:
      nextIgnored === 1
        ? `Hook check-in delivered (${nextUnread} unread · -${step.drop} closeness).`
        : `Ignored ${nextIgnored}/${MAX_IGNORED} check-ins (${nextUnread} unread · -${step.drop} closeness).`,
  }
}

function nextReplyState(state: SimState): SimState {
  if (state.dumped) {
    return state
  }
  const priorIgnored = state.ignored
  const nextHrStrikes = Math.max(0, state.hrStrikes - 1)
  if (priorIgnored >= 2) {
    const moodLabel = 'annoyed'
    return {
      ...state,
      unread: 0,
      ignored: 0,
      hrStrikes: nextHrStrikes,
      closeness: clampCloseness(state.closeness + 1),
      expression: expressionForState({
        moodLabel,
        ignored: 0,
        hasGift: state.hasGift,
        dumped: false,
      }),
      moodLabel,
      feedSender: state.profile.name,
      feedTag: 'reply',
      feedText: state.profile.inertiaReply,
      statusText: `send_text() after ${priorIgnored} ignored texts — emotional inertia (+1 closeness).`,
    }
  }
  const moodLabel = 'warm'
  return {
    ...state,
    unread: 0,
    ignored: 0,
    hrStrikes: nextHrStrikes,
    closeness: clampCloseness(state.closeness + 2),
    expression: expressionForState({
      moodLabel,
      ignored: 0,
      hasGift: state.hasGift,
      dumped: false,
    }),
    moodLabel,
    feedSender: state.profile.name,
    feedTag: 'reply',
    feedText: state.profile.warmReply,
    statusText: 'send_text() acknowledged pending pings (+2 closeness).',
  }
}

function nextHrState(state: SimState): SimState {
  if (state.dumped) {
    return state
  }
  const strikes = state.hrStrikes + 1
  if (strikes >= MAX_HR_STRIKES) {
    return {
      ...state,
      unread: 0,
      ignored: 0,
      hrStrikes: strikes,
      closeness: clampCloseness(state.closeness - 12),
      dumped: true,
      expression: 'dumped',
      moodLabel: 'dumped',
      feedSender: state.profile.name,
      feedTag: 'dumped',
      feedText: state.profile.hrBreakup,
      statusText: `${state.profile.name} ended things after ${MAX_HR_STRIKES} corporate replies — check_dating_app() unlocked.`,
    }
  }
  return {
    ...state,
    unread: 0,
    ignored: 0,
    hrStrikes: strikes,
    closeness: clampCloseness(state.closeness - 5),
    expression: 'side_eye',
    moodLabel: 'annoyed',
    feedSender: state.profile.name,
    feedTag: 'hr check',
    feedText: state.profile.hrCallout,
    statusText: `Prompt: "Certainly! I appreciate your patience." (HR strike ${strikes}/${MAX_HR_STRIKES} · -5 closeness)`,
  }
}

function nextMatchState(state: SimState): SimState {
  const currentIndex = CAST_PROFILES.findIndex((p) => p.id === state.profile.id)
  const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % CAST_PROFILES.length : 0
  const nextProfile = CAST_PROFILES[nextIndex] ?? CAST_PROFILES[0] ?? state.profile
  return {
    ...initialState(nextProfile),
    statusText: `Matched with ${nextProfile.name} via check_dating_app() + message_match() (closeness ${DEFAULT_CLOSENESS}).`,
  }
}

function nextDeliveryState(state: SimState): SimState {
  if (state.dumped) {
    return nextMatchState(state)
  }
  return {
    ...state,
    unread: 0,
    ignored: 0,
    hasGift: true,
    closeness: clampCloseness(state.closeness + 6),
    expression: 'blushing',
    moodLabel: 'happy',
    feedSender: state.profile.name,
    feedTag: 'delivery',
    feedText: state.profile.giftReaction,
    statusText: 'send_delivery() acknowledged pending pings (+6 closeness).',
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
  const replyBtn = btn('pk-btn', 'Send reply', () => {
    state = nextReplyState(state)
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
    replyBtn.disabled = state.dumped
    hrBtn.disabled = state.dumped
    giftBtn.textContent = state.dumped ? 'Match someone new' : 'Send delivery'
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
    replyBtn,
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
