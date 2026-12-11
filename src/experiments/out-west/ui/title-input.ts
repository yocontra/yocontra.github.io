/** Title activation stays separate from links, dialogs and focused controls. */
const START_KEYS = new Set(['Space', 'Enter', 'KeyJ', 'KeyW', 'ArrowUp', 'ArrowLeft'])
const CONTROL = 'a, button, input, textarea, select, [contenteditable], [role=dialog]'
/** Returns an idempotent cleanup; the title relinquishes every listener after starting. */
export function installTitleInput(
  title: HTMLElement,
  start: HTMLElement,
  begin: () => void,
): () => void {
  const events = new AbortController()
  const opts = { signal: events.signal }
  const activate = () => {
    events.abort()
    begin()
  }
  title.addEventListener(
    'click',
    (e) => {
      const t = e.target
      if (t instanceof Element && (!t.closest(CONTROL) || start.contains(t))) {
        activate()
      }
    },
    opts,
  )
  globalThis.addEventListener(
    'keydown',
    (e) => {
      const t = e.target
      if (
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        !START_KEYS.has(e.code) ||
        (t instanceof Element && t.closest(CONTROL)) ||
        title.querySelector('.ow-credits.on') ||
        document.querySelector('.ow-sheet.on')
      ) {
        return
      }
      e.preventDefault()
      e.stopImmediatePropagation()
      activate()
    },
    opts,
  )
  return () => events.abort()
}
