/** Creates an HTML element with optional class name and text content. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) {
    node.className = className
  }
  if (text !== undefined) {
    node.textContent = text
  }
  return node
}

/** Creates a button element with `type="button"` and click listener. */
export function btn(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const button = el('button', className, label)
  button.type = 'button'
  button.addEventListener('click', onClick)
  return button
}

/** Formats an integer count with thin thousands separators (e.g. `37,862`). */
export function fmtInt(value: number): string {
  return value.toLocaleString('en-US')
}
