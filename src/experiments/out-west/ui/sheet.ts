/**
 * Shared DOM, button, and modal sheet helpers for Out West panels and Frontier overlays.
 */
import { money } from '../data/economy.ts'
import { reducedMotion } from '../settings.ts'
export type DomChild = Node | string | number | null | undefined | false
export interface DomProps {
  className?: string | undefined
  id?: string | undefined
  title?: string | undefined
  type?: string | undefined
  disabled?: boolean | undefined
  hidden?: boolean | undefined
  text?: string | undefined
  ariaLabel?: string | undefined
  role?: string | undefined
  tabIndex?: number | undefined
  dataset?: Readonly<Record<string, string | undefined>> | undefined
  attrs?: Readonly<Record<string, string | number | boolean | undefined>> | undefined
  props?: Readonly<Record<string, unknown>> | undefined
  style?: Readonly<Partial<CSSStyleDeclaration>> | undefined
  onClick?: ((e: MouseEvent) => void) | undefined
}
function applyDomProps<K extends keyof HTMLElementTagNameMap>(
  node: HTMLElementTagNameMap[K],
  props: DomProps,
): void {
  const {
    className,
    id,
    title,
    hidden,
    tabIndex,
    text,
    type,
    disabled,
    ariaLabel,
    role,
    attrs,
    dataset,
    style,
    onClick,
  } = props
  for (const [k, v] of [
    ['className', className],
    ['id', id],
    ['title', title],
    ['hidden', hidden],
    ['tabIndex', tabIndex],
    ['textContent', text],
  ] as const) {
    if (v !== undefined) {
      ;(node as unknown as Record<string, unknown>)[k] = v
    }
  }
  if (type && 'type' in node) {
    ;(node as HTMLButtonElement | HTMLInputElement).type = type
  }
  if (disabled !== undefined && 'disabled' in node) {
    ;(node as HTMLButtonElement | HTMLInputElement).disabled = disabled
  }
  for (const [k, v] of [
    ['aria-label', ariaLabel],
    ['role', role],
    ...Object.entries(attrs ?? {}),
  ] as const) {
    if (v !== undefined) {
      node.setAttribute(k, String(v))
    }
  }
  if (dataset) {
    Object.assign(node.dataset, dataset)
  }
  if (props.props) {
    Object.assign(node, props.props)
  }
  if (style) {
    Object.assign(node.style, style)
  }
  if (onClick) {
    ;(node as HTMLElement).addEventListener('click', onClick)
  }
}
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: DomProps | null,
  ...children: DomChild[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (props) {
    applyDomProps(node, props)
  }
  for (const child of children) {
    if (child !== null && child !== undefined && child !== false) {
      node.append(typeof child === 'number' ? String(child) : child)
    }
  }
  return node
}
export function btn(
  label: string,
  opts: (Omit<DomProps, 'onClick'> & { primary?: boolean | undefined }) | null,
  onClick: (e: MouseEvent) => void,
): HTMLButtonElement {
  const b = h('button', {
    ...opts,
    type: opts?.type ?? 'button',
    title: opts?.title ?? label,
    className: opts?.className ?? (opts?.primary ? 'ow-btn ow-btn-primary' : 'ow-btn'),
    text: label,
  })
  b.addEventListener('click', (e) => {
    e.stopPropagation()
    onClick(e)
  })
  b.addEventListener('pointerdown', (e) => e.stopPropagation())
  return b
}
export type BtnOpts =
  | string
  | (Omit<DomProps, 'onClick'> & { primary?: boolean; kind?: string })
  | null
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls: string,
  parent: HTMLElement | null = null,
  textOrProps: string | Omit<DomProps, 'className'> = '',
): HTMLElementTagNameMap[K] {
  const opts = typeof textOrProps === 'string' ? { text: textOrProps } : textOrProps
  const e = h(tag, { ...opts, ...(cls ? { className: cls } : {}) })
  parent?.append(e)
  return e
}
export function addBtn(
  parent: HTMLElement,
  label: string,
  opts?: BtnOpts,
  onClick?: (e: MouseEvent) => void,
): HTMLButtonElement {
  const o = typeof opts === 'string' ? { kind: opts } : opts
  const kindCls = o?.kind
    ? `ow-btn ${o.kind
        .split(' ')
        .filter(Boolean)
        .map((k) => `ow-btn-${k}`)
        .join(' ')}`
    : undefined
  const b = btn(label, { ...o, className: o?.className ?? kindCls }, onClick ?? (() => undefined))
  parent.append(b)
  return b
}
export const button = (parent: HTMLElement, label: string, onClick: () => void, primary = false) =>
  addBtn(parent, label, { primary }, () => onClick())
export function toggleRow(
  parent: HTMLElement,
  o: {
    label: string
    hint?: string
    checked: boolean
    disabled?: boolean
    labelCls?: string
    onChange: (checked: boolean, input: HTMLInputElement) => void
  },
): HTMLInputElement {
  const row = el('label', 'ow-toggle', parent)
  const input = el('input', '', row, {
    props: { type: 'checkbox', checked: o.checked, disabled: o.disabled === true },
  })
  el('span', o.labelCls ?? 'ow-toggle-label', row, o.label)
  if (o.hint) {
    el('span', 'ow-toggle-hint', row, o.hint)
  }
  input.addEventListener('change', () => o.onChange(input.checked, input))
  return input
}
export function listRow(
  parent: HTMLElement,
  cells: readonly (readonly ['span' | 'b' | 'i' | 'time', string, string])[],
  cls = '',
): HTMLLIElement {
  const li = el('li', cls, parent)
  for (const [tag, c, text] of cells) {
    el(tag, c, li, text)
  }
  return li
}
/**
 * Label and value rows ("Tries left · 3 of 3") for facts a player scans: rules, rewards, times.
 * A row with an empty value is left out.
 */
export function facts(
  parent: HTMLElement,
  rows: readonly (readonly [string, string])[],
  cls = '',
): HTMLUListElement {
  const list = el('ul', `ow-results-lines ow-facts${cls ? ` ${cls}` : ''}`, parent)
  for (const [k, v] of rows) {
    if (v) {
      listRow(list, [
        ['span', '', k],
        ['b', '', v],
      ])
    }
  }
  return list
}
/** Fill a bar (`.ow-xp-fill`) to a fraction, 0..1. Scales on the compositor, never relayouts. */
export function setBar(fill: HTMLElement, fraction: number): void {
  const f = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0
  fill.style.transform = `scaleX(${f.toFixed(4)})`
}
/**
 * Count a number up (or down) in an element's text, easing out over `ms`. Text only, so it never
 * relayouts anything but its own line; tabular figures keep the width steady. Reduced motion
 * snaps straight to the end.
 */
export function countUp(
  target: HTMLElement,
  range: { from: number; to: number },
  format: (n: number) => string,
  ms = 900,
): void {
  const { from, to } = range
  if (reducedMotion() || from === to) {
    target.textContent = format(to)
    return
  }
  const t0 = performance.now()
  const step = (now: number): void => {
    const t = Math.min(1, (now - t0) / ms)
    target.textContent = format(Math.round(from + (to - from) * (1 - (1 - t) ** 3)))
    if (t < 1 && target.isConnected) {
      requestAnimationFrame(step)
    }
  }
  target.textContent = format(from)
  requestAnimationFrame(step)
}
/** "+$150", "−$40", "$0". */
export function signedMoney(n: number): string {
  if (n === 0) {
    return money(0)
  }
  return n > 0 ? `+${money(n)}` : `−${money(-n)}`
}
/** Keep presses (and optionally keys) on an overlay from reaching the canvas. */
export function swallow(e: HTMLElement, keys = false): void {
  const evs = keys
    ? ['keydown', 'keyup', 'pointerdown', 'pointerup', 'touchstart']
    : ['pointerdown', 'pointerup', 'touchstart']
  for (const t of evs) {
    e.addEventListener(t, (ev) => ev.stopPropagation())
  }
}
/** The one close control a modal gets: an X, never a text button or a second footer "Close". */
export const closeButton = (parent: HTMLElement, onClose: () => void): HTMLButtonElement =>
  addBtn(
    parent,
    '×',
    { className: 'ow-btn ow-sheet-close', ariaLabel: 'Close', title: 'Close' },
    () => onClose(),
  )
/**
 * Swipe down to dismiss a modal on a touch screen. Only starts on non-interactive content and
 * only when the scroll container is at its top, so a normal scroll or a button press is untouched.
 */
export function onSwipeDown(target: HTMLElement, close: () => void, threshold = 90): () => void {
  let [id, y0, x0, y, x, live] = [-1, 0, 0, 0, 0, false]
  const ac = new AbortController()
  const opts = { passive: true, signal: ac.signal }
  target.addEventListener(
    'pointerdown',
    (e) => {
      if (
        e.pointerType === 'mouse' ||
        (target.scrollTop ?? 0) > 0 ||
        (e.target as HTMLElement | null)?.closest('button, a, input, textarea, select, .ow-btn')
      ) {
        return
      }
      id = e.pointerId
      ;[x0, x, y0, y, live] = [e.clientX, e.clientX, e.clientY, e.clientY, true]
    },
    opts,
  )
  target.addEventListener(
    'pointermove',
    (e) => {
      if (live && e.pointerId === id) {
        ;[y, x] = [e.clientY, e.clientX]
      }
    },
    opts,
  )
  const up = (e: PointerEvent): void => {
    if (!live || e.pointerId !== id) {
      return
    }
    live = false
    if (y - y0 > threshold && Math.abs(x - x0) < Math.abs(y - y0)) {
      close()
    }
  }
  target.addEventListener('pointerup', up, opts)
  target.addEventListener('pointercancel', up, opts)
  return () => ac.abort()
}
export interface ConfirmOpts {
  title: string
  body: string
  yes: string
  no?: string
  danger?: boolean
  /** Focus the safe choice (a sheet that can open under a player's key presses). */
  focusNo?: boolean
  /** Dismiss without accepting when the owning view is disposed. */
  signal?: AbortSignal
}
/** Open panel sheets, oldest first: Escape closes the newest only. */
const openSheets: HTMLElement[] = []
function modalBackdrop(
  root: HTMLElement,
  role: 'dialog' | 'alertdialog',
  o: {
    title: string
    cls?: string | undefined
    paper?: boolean | undefined
    modal?: boolean | undefined
    topOnly?: boolean | undefined
  },
  onDismiss: () => void,
) {
  const back = el('div', `ow-sheet on${o.cls ? ` ${o.cls}` : ''}`, root, {
    role,
    ariaLabel: o.title,
    ...(o.modal ? { attrs: { 'aria-modal': 'true' } } : {}),
  })
  swallow(back)
  const panel = el('div', `ow-hub-panel ow-sheet-panel${o.paper ? ' ow-paper-doc' : ''}`, back)
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && (!o.topOnly || back === openSheets.at(-1))) {
      e.stopImmediatePropagation()
      onDismiss()
    }
  }
  if (o.topOnly) {
    openSheets.push(back)
  }
  globalThis.addEventListener('keydown', onKey, true)
  back.addEventListener('click', (e) => {
    if (e.target === back) {
      onDismiss()
    }
  })
  const cleanup = (): void => {
    globalThis.removeEventListener('keydown', onKey, true)
    if (o.topOnly) {
      openSheets.splice(openSheets.indexOf(back), 1)
    }
    back.remove()
  }
  return { back, panel, cleanup }
}
/** A modal sheet with two buttons. Resolves true for yes, false for no, Escape or a tap outside. */
export function confirmSheet(root: HTMLElement, o: ConfirmOpts): Promise<boolean> {
  return new Promise((resolve) => {
    if (o.signal?.aborted) {
      resolve(false)
      return
    }
    const behind = [...root.children].filter(
      (c): c is HTMLElement => c instanceof HTMLElement && !c.inert,
    )
    for (const c of behind) {
      c.inert = true
    }
    let settled = false
    const onAbort = () => done(false)
    const { panel, cleanup } = modalBackdrop(
      root,
      'alertdialog',
      { title: o.title, modal: true },
      () => done(false),
    )
    const done = (v: boolean): void => {
      if (settled) {
        return
      }
      settled = true
      o.signal?.removeEventListener('abort', onAbort)
      for (const c of behind) {
        c.inert = false
      }
      cleanup()
      resolve(v)
    }
    el('h2', 'ow-hub-h', panel, o.title)
    el('p', 'ow-hub-note', panel, o.body)
    const row = el('div', 'ow-hub-row', panel)
    o.signal?.addEventListener('abort', onAbort, { once: true })
    const no = button(row, o.no ?? 'Not now', () => done(false))
    const yes = button(row, o.yes, () => done(true), true)
    if (o.danger) {
      yes.classList.add('ow-btn-danger')
    }
    ;(o.focusNo ? no : yes).focus()
  })
}
export interface PanelSheet {
  /** The sheet's scrolling body. */
  body: HTMLElement
  /** The panel itself (for a footer row under the body). */
  panel: HTMLElement
  close: () => void
}
/**
 * A modal panel with a title and a Close button (the hub's sheet, reusable anywhere): Escape or a
 * tap outside closes it too. `paper` prints it on the receipt stock.
 */
export function panelSheet(
  root: HTMLElement,
  o: { title: string; paper?: boolean; cls?: string; onClose?: () => void },
): PanelSheet {
  let open = true
  const close = (): void => {
    if (!open) {
      return
    }
    open = false
    cleanup()
    o.onClose?.()
  }
  const { back, panel, cleanup } = modalBackdrop(
    root,
    'dialog',
    { title: o.title, cls: o.cls, paper: o.paper, topOnly: true },
    close,
  )
  const head = el('div', 'ow-hub-row ow-sheet-head', panel)
  el('h2', 'ow-hub-h', head, o.title)
  closeButton(head, close)
  onSwipeDown(panel, close)
  onSwipeDown(back, close)
  const body = el('div', 'ow-sheet-body', panel)
  return { body, panel, close }
}
/** A one-line status under a form (info, error or ok); returns its setter. */
export function statusLine(
  parent: HTMLElement,
  cls = 'ow-hub-note ow-feat-status',
): (text: string, kind?: 'info' | 'error' | 'ok') => void {
  const p = el('p', cls, parent, { attrs: { 'aria-live': 'polite' } })
  return (text, kind = 'info') => {
    p.textContent = text
    p.dataset.kind = kind
  }
}
export function xpBar(parent: HTMLElement, cls = ''): HTMLElement {
  return el('div', 'ow-xp-fill', el('div', `ow-xp${cls ? ` ${cls}` : ''}`, parent))
}
export function withBusy<T>(
  b: HTMLButtonElement,
  busyTitle: string,
  fn: () => Promise<T>,
): Promise<T> {
  const prevTitle = b.title
  b.disabled = true
  b.title = busyTitle
  return fn().finally(() => {
    b.disabled = false
    b.title = prevTitle
  })
}
export function radioGroup<T extends string>(
  parent: HTMLElement,
  opts: {
    cls: string
    itemCls: string
    role?: 'radiogroup' | 'tablist'
    ariaLabel?: string
    activeCls?: string
    current: T | null
    items: readonly { id: T; label: string; title?: string; extraCls?: string; swatch?: string }[]
    onPick: (id: T, btn: HTMLButtonElement) => void
  },
): { bar: HTMLElement; sync: (active: T | null) => void } {
  const role = opts.role ?? 'radiogroup'
  const attr = role === 'tablist' ? 'aria-selected' : 'aria-checked'
  const activeCls = opts.activeCls ?? 'on'
  const bar = el('div', opts.cls, parent, {
    role,
    ...(opts.ariaLabel ? { ariaLabel: opts.ariaLabel } : {}),
  })
  const btns: [T, HTMLButtonElement][] = opts.items.map((item) => {
    const on = item.id === opts.current
    const cls = `${opts.itemCls}${on ? ` ${activeCls}` : ''}${item.extraCls ? ` ${item.extraCls}` : ''}`
    const b = addBtn(
      bar,
      item.label,
      {
        className: cls,
        role: role === 'tablist' ? 'tab' : 'radio',
        title: item.title ?? item.label,
        attrs: { [attr]: String(on) },
      },
      (e) => {
        e.stopPropagation()
        opts.onPick(item.id, b)
      },
    )
    if (item.swatch) {
      b.style.setProperty('--swatch', item.swatch)
    }
    return [item.id, b]
  })
  return {
    bar,
    sync: (active) => {
      for (const [id, b] of btns) {
        b.classList.toggle(activeCls, id === active)
        b.setAttribute(attr, String(id === active))
      }
    },
  }
}
