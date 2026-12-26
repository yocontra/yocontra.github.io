const CHOICES = 'button:not(:disabled), input:not(:disabled)'

const choices = (root: ParentNode): HTMLElement[] =>
  [...root.querySelectorAll<HTMLElement>(CHOICES)].filter((e) => e.offsetParent !== null)

/** The topmost open card holds the focus, so that keys cannot reach what is below it. */
function scope(root: ParentNode): ParentNode {
  const cards = root.querySelectorAll<HTMLElement>('[role="dialog"]')
  return cards[cards.length - 1] ?? root
}

/** Gives the focus to the main button of the screen when nothing has it. */
export function focusFirst(root: ParentNode): void {
  const all = choices(scope(root))
  const now = document.activeElement
  if (now instanceof HTMLElement && all.includes(now)) {
    return
  }
  const first = all.find((e) => e.dataset.first !== undefined) ?? all[0]
  first?.focus({ preventScroll: true })
}

/** Moves the focus to the nearest control in a direction. Returns false when there is none. */
export function moveFocus(root: ParentNode, dx: number, dy: number): boolean {
  const all = choices(scope(root))
  const now = document.activeElement
  if (!(now instanceof HTMLElement && all.includes(now))) {
    focusFirst(root)
    return true
  }
  const from = middle(now)
  let best: HTMLElement | null = null
  let least = Number.POSITIVE_INFINITY
  for (const e of all) {
    const to = middle(e)
    const along = (to.x - from.x) * dx + (to.y - from.y) * dy
    const off = Math.abs((to.x - from.x) * dy) + Math.abs((to.y - from.y) * dx)
    if (e !== now && along > 4 && along + off * 2.5 < least) {
      least = along + off * 2.5
      best = e
    }
  }
  best?.focus({ preventScroll: true })
  return best !== null
}

function middle(e: HTMLElement): { x: number; y: number } {
  const r = e.getBoundingClientRect()
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}

/** Presses the control that has the focus, or the main button of the screen. */
export function pressFocused(root: ParentNode): void {
  focusFirst(root)
  const now = document.activeElement
  if (now instanceof HTMLElement && choices(scope(root)).includes(now)) {
    now.click()
  }
}
