const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false
  }
  return (
    EDITABLE_TAGS.has(target.tagName) || (target instanceof HTMLElement && target.isContentEditable)
  )
}

/**
 * Prevents long-press browser context menus inside game views while keeping form fields editable.
 */
export function installWebViewTouchHygiene(
  root: Document | HTMLElement | null = typeof document === 'undefined' ? null : document,
): () => void {
  if (!root) {
    return () => undefined
  }
  const onContextMenu = (event: Event): void => {
    if (!isEditableTarget(event.target)) {
      event.preventDefault()
    }
  }
  root.addEventListener('contextmenu', onContextMenu)
  return () => {
    root.removeEventListener('contextmenu', onContextMenu)
  }
}
