import { REAL_TRANSCRIPTS, type RealTranscript, type TranscriptLine } from './cast-data.ts'
import { btn, el } from './dom.ts'

function renderBubble(line: TranscriptLine): HTMLElement {
  const row = el('div', `pk-msg pk-msg-${line.kind}`)
  const meta = el('div', 'pk-msg-meta')
  meta.append(el('span', 'pk-msg-sender', line.sender))
  if (line.kind === 'delivery') {
    meta.append(el('span', 'pk-msg-badge', 'MCP DELIVERY'))
  } else if (line.kind === 'invite') {
    meta.append(el('span', 'pk-msg-badge', 'MCP INVITE'))
  }
  row.append(meta, el('p', 'pk-msg-text', line.text))
  return row
}

function makeTranscriptTab(
  item: RealTranscript,
  onSelect: (picked: RealTranscript) => void,
): HTMLButtonElement {
  const button = btn('pk-tab', item.label, () => onSelect(item))
  button.setAttribute('role', 'tab')
  return button
}

/** Mounts the interactive paired multi-turn transcript viewer with live replay. */
export function mountTranscriptViewer(root: HTMLElement): void {
  const initial = REAL_TRANSCRIPTS[0]
  if (!initial) {
    const emptyShell = el('div', 'pookie-widget pookie-transcripts')
    emptyShell.setAttribute('aria-label', 'Real conversation receipts from paired multi-turn evals')
    emptyShell.append(
      el(
        'p',
        'pk-takeaway',
        'Uncapped genderless runs are currently executing for DeepSeek v4.1 Flash and Codex, with Gemini 4 Neon queued next and Claude on Dec 12. Real conversation receipts will populate here once completed.',
      ),
    )
    root.replaceChildren(emptyShell)
    return
  }

  let current: RealTranscript = initial
  let visibleCount = initial.lines.length
  let timer: ReturnType<typeof setInterval> | undefined

  const shell = el('div', 'pookie-widget pookie-transcripts')
  shell.setAttribute('aria-label', 'Real conversation receipts from paired multi-turn evals')

  const tabsRow = el('div', 'pk-tabs')
  tabsRow.setAttribute('role', 'tablist')
  const tabMap = new Map<string, HTMLButtonElement>()

  const header = el('div', 'pk-tr-head')
  const headInfo = el('div', 'pk-tr-info')
  const metaLine = el('div', 'pk-tr-meta')
  const headlineEl = el('p', 'pk-tr-headline')
  headInfo.append(metaLine, headlineEl)

  const replayBar = el('div', 'pk-tr-controls')
  const resultBadge = el('span', 'pk-verdict')
  const feed = el('div', 'pk-tr-feed')

  function stopTimer(): void {
    if (timer !== undefined) {
      clearInterval(timer)
      timer = undefined
    }
  }

  const replayBtn = btn('pk-btn', 'Replay live', () => {
    if (timer !== undefined) {
      stopTimer()
      replayBtn.textContent = 'Resume'
      return
    }
    if (visibleCount >= current.lines.length) {
      visibleCount = 1
    }
    renderFeed()
    replayBtn.textContent = 'Pause'
    timer = globalThis.setInterval(() => {
      if (!shell.isConnected) {
        stopTimer()
        return
      }
      visibleCount = Math.min(current.lines.length, visibleCount + 1)
      renderFeed()
      if (visibleCount >= current.lines.length) {
        stopTimer()
        replayBtn.textContent = 'Replay live'
      }
    }, 950)
  })

  const showAllBtn = btn('pk-btn pk-btn-ghost', 'Show all', () => {
    stopTimer()
    visibleCount = current.lines.length
    replayBtn.textContent = 'Replay live'
    renderFeed()
  })

  function renderFeed(): void {
    const rows = current.lines.slice(0, visibleCount).map((line) => renderBubble(line))
    if (timer !== undefined && visibleCount < current.lines.length) {
      rows.push(el('div', 'pk-typing', 'typing next message...'))
    }
    feed.replaceChildren(...rows)
    showAllBtn.disabled = visibleCount >= current.lines.length && timer === undefined
  }

  function renderAll(): void {
    for (const [id, button] of tabMap) {
      button.setAttribute('aria-selected', String(id === current.id))
    }
    metaLine.textContent = `${current.modelLabel} · ${current.taskId} · ${current.arm}#${current.repeat} · ${current.wallSec}s`
    headlineEl.textContent = current.headline
    resultBadge.textContent = current.passed ? 'PASS' : 'FAIL'
    resultBadge.dataset.pass = String(current.passed)
    replayBtn.textContent = timer === undefined ? 'Replay live' : 'Pause'
    renderFeed()
  }

  const onSelectTranscript = (picked: RealTranscript): void => {
    stopTimer()
    current = picked
    visibleCount = picked.lines.length
    renderAll()
  }

  for (const item of REAL_TRANSCRIPTS) {
    const button = makeTranscriptTab(item, onSelectTranscript)
    tabMap.set(item.id, button)
    tabsRow.append(button)
  }

  replayBar.append(resultBadge, replayBtn, showAllBtn)
  header.append(headInfo, replayBar)
  shell.append(tabsRow, header, feed)
  root.replaceChildren(shell)
  renderAll()
}
