/**
 * The in-page half of the UI audit. `probe` runs inside the page against the DOM.
 *
 * For every visible element under the screen's scope it checks:
 *  - overflow: an element's text runs outside its own box (left or right; scrollWidth misses
 *    text that overflows to the left, so the text's Range is measured against the box)
 *  - clip:     text cut off by a clipping ancestor (overflow hidden/clip) or the viewport
 *  - ellipsis: text truncated with an ellipsis or a line clamp (an error on short text)
 *  - overlap:  two different elements' text lines overlap on screen
 *  - tap:      an interactive control smaller than the tap size (44 px on touch)
 *  - font:     an interactive control whose font-family doesn't start with a game face
 *  - state:    a disabled primary button on a results receipt (an action that can't happen)
 *  - wrap:     a heading row's button wrapped under its heading
 *  - break:    a word (3 to 12 letters) split across two lines
 *  - clip also covers text faded by a scroll strip's edge mask when nothing scrolls
 */

export interface ProbeArgs {
  /** CSS selector of the screen's root; with `last`, only its last visible match. */
  scope: string
  last: boolean
  /** Minimum tap size in CSS px. */
  tap: number
  /** Subtrees to ignore (owned elsewhere, decorative). */
  skip: string[]
  /** Faces an interactive control may start its font-family with. */
  fonts: string[]
  /** Truncated text this short (in characters) is an error. */
  shortText: number
  /** Check for disabled primary buttons under this selector. */
  deadPrimary: string | null
}

export interface Finding {
  kind:
    | 'overflow'
    | 'clip'
    | 'ellipsis'
    | 'overlap'
    | 'tap'
    | 'font'
    | 'state'
    | 'wrap'
    | 'break'
    | 'scope'
  el: string
  text: string
  detail: string
}

const TOLERANCE_PX = 1.5
const WHITESPACE_RE = /\s+/gu
const WORD_RE = /[^\s\-‐–—]+/gu
const EDGE_QUOTES_RE = /^["']|["']$/gu
const INTERACTIVE_SELECTOR =
  'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="link"]'

function nameOf(e: Element): string {
  const cls = [...e.classList].slice(0, 3).join('.')
  return `${e.tagName.toLowerCase()}${cls ? `.${cls}` : ''}`
}

function ownText(e: Element): string {
  return [...e.childNodes]
    .filter((n) => n.nodeType === Node.TEXT_NODE)
    .map((n) => n.textContent ?? '')
    .join('')
    .replace(WHITESPACE_RE, ' ')
    .trim()
}

function textOf(e: Element): string {
  return (e.textContent ?? '').replace(WHITESPACE_RE, ' ').trim().slice(0, 60)
}

function isSkipped(e: Element, skip: string[]): boolean {
  return skip.some((s) => e.closest(s) !== null) || e.closest('[aria-hidden="true"]') !== null
}

function isVisible(e: Element): boolean {
  if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
    return false
  }
  const r = e.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}

function collectVisibleElements(roots: Element[], skip: string[]): HTMLElement[] {
  const els: HTMLElement[] = []
  for (const root of roots) {
    for (const e of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
      if (e instanceof HTMLElement && !(els.includes(e) || isSkipped(e, skip)) && isVisible(e)) {
        els.push(e)
      }
    }
  }
  return els
}

/** The nearest ancestor that clips (or scrolls) its content. */
function findClipper(e: Element): { el: HTMLElement; scrolls: boolean } | null {
  for (let p = e.parentElement; p; p = p.parentElement) {
    const cs = getComputedStyle(p)
    for (const o of [cs.overflowX, cs.overflowY]) {
      if (o === 'auto' || o === 'scroll') {
        return { el: p, scrolls: true }
      }
      if (o === 'hidden' || o === 'clip') {
        return { el: p, scrolls: false }
      }
    }
  }
  return null
}

function checkBoxOverflowAndEllipsis(
  e: HTMLElement,
  t: DOMRect,
  shortText: number,
  out: Finding[],
): void {
  const cs = getComputedStyle(e)
  if (cs.display === 'inline' || cs.display === 'contents') {
    return
  }
  const r = e.getBoundingClientRect()
  const bl = Number.parseFloat(cs.borderLeftWidth) || 0
  const br = Number.parseFloat(cs.borderRightWidth) || 0
  const left = r.left + bl - t.left
  const right = t.right - (r.right - br)
  if (left > TOLERANCE_PX || right > TOLERANCE_PX) {
    out.push({
      kind: 'overflow',
      el: nameOf(e),
      text: textOf(e),
      detail: `text runs ${Math.round(Math.max(left, right))} px outside its box (${left > TOLERANCE_PX ? 'left' : 'right'}; box ${Math.round(r.width)} px)`,
    })
  }
  const truncX = cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1
  const clamp = cs.getPropertyValue('-webkit-line-clamp')
  const truncY = clamp !== '' && clamp !== 'none' && e.scrollHeight > e.clientHeight + 1
  if (truncX || truncY) {
    const own = ownText(e)
    out.push({
      kind: 'ellipsis',
      el: nameOf(e),
      text: textOf(e),
      detail: `${own.length <= shortText ? 'SHORT ' : ''}text truncated (${own.length} chars, ${truncX ? `${e.scrollWidth}/${e.clientWidth} px` : 'line clamp'})`,
    })
  }
}

function checkAncestorClip(
  e: HTMLElement,
  t: DOMRect,
  c: { el: HTMLElement; scrolls: boolean } | null,
  out: Finding[],
): void {
  if (!c || c.scrolls) {
    return
  }
  const cs = getComputedStyle(e)
  const k = c.el.getBoundingClientRect()
  const ck = getComputedStyle(c.el)
  const kl = k.left + (Number.parseFloat(ck.borderLeftWidth) || 0)
  const kr = k.right - (Number.parseFloat(ck.borderRightWidth) || 0)
  const kt = k.top + (Number.parseFloat(ck.borderTopWidth) || 0)
  const kb = k.bottom - (Number.parseFloat(ck.borderBottomWidth) || 0)
  const over = Math.max(kl - t.left, t.right - kr, kt - t.top, t.bottom - kb)
  // text already reported as an ellipsis is clipped on purpose
  if (over > 2 && cs.textOverflow !== 'ellipsis') {
    out.push({
      kind: 'clip',
      el: nameOf(e),
      text: textOf(e),
      detail: `text clipped ${Math.round(over)} px by ${nameOf(c.el)}`,
    })
  }
}

function checkScrollMask(e: HTMLElement, t: DOMRect, out: Finding[]): void {
  // a scroll hint (an edge-fading mask) on a strip that has nothing to scroll fades real text
  for (let p = e.parentElement; p; p = p.parentElement) {
    const pm = getComputedStyle(p)
    const mask = pm.maskImage || pm.getPropertyValue('-webkit-mask-image')
    if (!mask || mask === 'none' || !mask.includes('gradient')) {
      continue
    }
    const k = p.getBoundingClientRect()
    const fits = p.scrollWidth <= p.clientWidth + 1
    if (fits && t.right > k.right - k.width * 0.15) {
      out.push({
        kind: 'clip',
        el: nameOf(e),
        text: textOf(e),
        detail: `text faded by ${nameOf(p)}'s edge mask, though nothing scrolls`,
      })
    } else if (!fits && p.children.length <= 3 && t.right > k.right + 1) {
      // a long tab strip scrolls on purpose; two or three tabs are meant to fit
      out.push({
        kind: 'clip',
        el: nameOf(e),
        text: textOf(e),
        detail: `text cut at the edge of ${nameOf(p)} (${p.children.length} items should fit)`,
      })
    }
    break
  }
}

function auditLeavesLayout(
  leaves: HTMLElement[],
  range: Range,
  shortText: number,
  out: Finding[],
): void {
  for (const e of leaves) {
    range.selectNodeContents(e)
    const t = range.getBoundingClientRect()
    if (t.width === 0 || t.height === 0) {
      continue
    }
    checkBoxOverflowAndEllipsis(e, t, shortText, out)
    const c = findClipper(e)
    checkAncestorClip(e, t, c, out)
    checkScrollMask(e, t, out)
    if (!c?.scrolls) {
      const over = Math.max(-t.left, t.right - innerWidth, -t.top, t.bottom - innerHeight)
      if (over > 2) {
        out.push({
          kind: 'clip',
          el: nameOf(e),
          text: textOf(e),
          detail: `text ${Math.round(over)} px off screen`,
        })
      }
    }
  }
}

function checkNodeWordBreaks(e: HTMLElement, n: ChildNode, range: Range, out: Finding[]): void {
  const str = n.textContent ?? ''
  // a hyphen is a fair place to break: "Six-Shooter" is two words here
  for (const m of str.matchAll(WORD_RE)) {
    const word = m[0]
    if (word.length < 3 || word.length > 12) {
      continue
    }
    range.setStart(n, m.index)
    range.setEnd(n, m.index + word.length)
    const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)))
    if (tops.size > 1) {
      out.push({
        kind: 'break',
        el: nameOf(e),
        text: textOf(e),
        detail: `“${word}” is split across lines`,
      })
    }
  }
}

function auditWordBreaks(leaves: HTMLElement[], range: Range, out: Finding[]): void {
  // a word broken across lines (overflow-wrap: anywhere as a fallback is fine for a 16-letter
  // name; a dictionary word split in two means the type should have shrunk)
  for (const e of leaves) {
    for (const n of e.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) {
        checkNodeWordBreaks(e, n, range, out)
      }
    }
  }
}

function clipRectToAncestors(e: Element, r: DOMRect): DOMRect | null {
  let { left, top, right, bottom } = r
  for (let p = e.parentElement; p; p = p.parentElement) {
    const cs = getComputedStyle(p)
    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') {
      continue
    }
    const k = p.getBoundingClientRect()
    left = Math.max(left, k.left)
    top = Math.max(top, k.top)
    right = Math.min(right, k.right)
    bottom = Math.min(bottom, k.bottom)
  }
  return right - left > 1 && bottom - top > 1
    ? new DOMRect(left, top, right - left, bottom - top)
    : null
}

function collectVisibleLines(
  leaves: HTMLElement[],
  range: Range,
): { e: HTMLElement; r: DOMRect }[] {
  const lines: { e: HTMLElement; r: DOMRect }[] = []
  for (const e of leaves) {
    for (const n of e.childNodes) {
      if (n.nodeType !== Node.TEXT_NODE || !(n.textContent ?? '').trim()) {
        continue
      }
      range.selectNodeContents(n)
      for (const line of range.getClientRects()) {
        const r = clipRectToAncestors(e, line)
        if (r) {
          lines.push({ e, r })
        }
      }
    }
  }
  return lines
}

function auditLineOverlaps(lines: { e: HTMLElement; r: DOMRect }[], out: Finding[]): void {
  const seen = new Set<string>()
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const p = lines[i]
      const q = lines[j]
      if (!(p && q) || p.e === q.e) {
        continue
      }
      const w = Math.min(p.r.right, q.r.right) - Math.max(p.r.left, q.r.left)
      // glyph boxes include the line's leading: trim a little top and bottom
      const pad = Math.min(p.r.height, q.r.height) * 0.18
      const h = Math.min(p.r.bottom, q.r.bottom) - Math.max(p.r.top, q.r.top) - 2 * pad
      if (w <= 2 || h <= 2) {
        continue
      }
      const key = `${nameOf(p.e)}|${nameOf(q.e)}|${textOf(p.e)}|${textOf(q.e)}`
      if (!seen.has(key)) {
        seen.add(key)
        out.push({
          kind: 'overlap',
          el: `${nameOf(p.e)} × ${nameOf(q.e)}`,
          text: `${textOf(p.e).slice(0, 28)} × ${textOf(q.e).slice(0, 28)}`,
          detail: `text lines overlap ${Math.round(w)}×${Math.round(h)} px`,
        })
      }
    }
  }
}

function auditInteractiveTargets(els: HTMLElement[], a: ProbeArgs, out: Finding[]): void {
  for (const e of els) {
    if (!e.matches(INTERACTIVE_SELECTOR)) {
      continue
    }
    // a control inside a label: the label is the target
    const label = e.closest('label')
    const target = e.matches('input') && label ? label : e
    const r = target.getBoundingClientRect()
    const cs = getComputedStyle(e)
    // inline links in running text are exempt (WCAG 2.5.8)
    const inlineLink =
      e.matches('a') &&
      cs.display === 'inline' &&
      (e.parentElement?.textContent ?? '').trim().length > (e.textContent ?? '').trim().length + 12
    if (!inlineLink && (r.width < a.tap - 0.5 || r.height < a.tap - 0.5)) {
      out.push({
        kind: 'tap',
        el: nameOf(target),
        text: textOf(target) || (e.getAttribute('aria-label') ?? ''),
        detail: `${Math.round(r.width)}×${Math.round(r.height)} px (< ${a.tap})`,
      })
    }
    const first = (cs.fontFamily.split(',')[0] ?? '').trim().replace(EDGE_QUOTES_RE, '')
    // checkboxes and radios draw no text
    const hasText =
      (e.textContent ?? '').trim().length > 0 ||
      e.matches('input:not([type="checkbox"], [type="radio"], [type="range"]), select, textarea')
    if (hasText && !a.fonts.includes(first)) {
      out.push({
        kind: 'font',
        el: nameOf(e),
        text: textOf(e),
        detail: `font-family starts with "${first}"`,
      })
    }
  }
}

function auditHeadingRowWraps(els: HTMLElement[], out: Finding[]): void {
  // a heading row (a title and its buttons): the buttons must stay on the title's line
  for (const row of els) {
    const cs = getComputedStyle(row)
    if (!(cs.display.endsWith('flex') && cs.flexDirection === 'row')) {
      continue
    }
    const kids = [...row.children].filter((k) => els.includes(k as HTMLElement))
    const head = kids.find((k) => ['H1', 'H2', 'H3'].includes(k.tagName))
    if (!head) {
      continue
    }
    const h = head.getBoundingClientRect()
    for (const k of kids) {
      if (k.matches('button, [role="button"]') && k.getBoundingClientRect().top >= h.bottom - 1) {
        out.push({
          kind: 'wrap',
          el: `${nameOf(head)} + ${nameOf(k)}`,
          text: `${textOf(head)} + ${textOf(k)}`,
          detail: 'the button wrapped under its heading',
        })
      }
    }
  }
}

function auditDeadPrimary(els: HTMLElement[], deadPrimary: string | null, out: Finding[]): void {
  if (!deadPrimary) {
    return
  }
  for (const e of els) {
    if (e.matches(`${deadPrimary} .ow-btn-primary:disabled`)) {
      out.push({
        kind: 'state',
        el: nameOf(e),
        text: textOf(e),
        detail: 'a disabled primary action is still shown (hide it when it cannot happen)',
      })
    }
  }
}

export function probe(a: ProbeArgs): Finding[] {
  const all = [...document.querySelectorAll<HTMLElement>(a.scope)].filter((e) =>
    e.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  )
  const roots = a.last ? all.slice(-1) : all
  if (roots.length === 0) {
    return [{ kind: 'scope', el: a.scope, text: '', detail: 'screen not found or not visible' }]
  }
  const out: Finding[] = []
  const els = collectVisibleElements(roots, a.skip)
  const leaves = els.filter((e) => ownText(e).length > 0)
  const range = document.createRange()
  auditLeavesLayout(leaves, range, a.shortText, out)
  auditWordBreaks(leaves, range, out)
  auditLineOverlaps(collectVisibleLines(leaves, range), out)
  auditInteractiveTargets(els, a, out)
  auditHeadingRowWraps(els, out)
  auditDeadPrimary(els, a.deadPrimary, out)
  return out
}
