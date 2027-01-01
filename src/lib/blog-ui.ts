const copyTimers = new WeakMap<HTMLButtonElement, ReturnType<typeof setTimeout>>()

async function copyWithFeedback(button: HTMLButtonElement, text: string): Promise<void> {
  const original = button.dataset.label ?? button.textContent ?? 'Copy'
  button.dataset.label = original
  try {
    await navigator.clipboard.writeText(text)
    button.textContent = 'Copied'
    button.dataset.copied = 'true'
    const prev = copyTimers.get(button)
    if (prev !== undefined) {
      clearTimeout(prev)
    }
    const timer = setTimeout(() => {
      button.textContent = original
      delete button.dataset.copied
    }, 1600)
    copyTimers.set(button, timer)
  } catch {
    button.textContent = 'Failed'
  }
}

function readPreText(container: ParentNode | null): string {
  const pre = container?.querySelector('pre')
  if (!pre) {
    return ''
  }
  return pre.querySelector('code')?.textContent ?? pre.textContent ?? ''
}

function enhanceCodeBlocks(): void {
  for (const pre of document.querySelectorAll<HTMLPreElement>('.prose pre')) {
    if (pre.closest('[data-code-frame], [data-code-group], [data-compare], [data-sp-edit]')) {
      continue
    }
    const parent = pre.parentNode
    if (!parent) {
      continue
    }

    const frame = document.createElement('div')
    frame.className = 'code-frame'
    frame.dataset.codeFrame = 'auto'

    const head = document.createElement('div')
    head.className = 'code-frame-head'

    const meta = document.createElement('div')
    meta.className = 'code-frame-meta'
    const lang = pre.dataset.language
    if (lang && lang !== 'plaintext') {
      const badge = document.createElement('span')
      badge.className = 'code-lang'
      badge.textContent = lang
      meta.append(badge)
    }

    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'copy-btn'
    button.textContent = 'Copy'
    button.setAttribute('aria-label', 'Copy code snippet')
    button.addEventListener('click', () => {
      void copyWithFeedback(button, pre.querySelector('code')?.textContent ?? pre.textContent ?? '')
    })

    head.append(meta, button)
    parent.insertBefore(frame, pre)
    frame.append(head, pre)
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy-frame]')) {
    button.addEventListener('click', () => {
      const frame = button.closest('[data-code-frame]')
      void copyWithFeedback(button, readPreText(frame))
    })
  }
}

function activateTab(
  triggers: NodeListOf<HTMLButtonElement>,
  panels: NodeListOf<HTMLElement>,
  index: number,
  focusTrigger: boolean,
): void {
  for (const [i, trigger] of triggers.entries()) {
    const active = i === index
    trigger.setAttribute('aria-selected', String(active))
    trigger.tabIndex = active ? 0 : -1
    if (active && focusTrigger) {
      trigger.focus()
    }
  }
  for (const [i, panel] of panels.entries()) {
    panel.hidden = i !== index
  }
}

function initCodeGroups(): void {
  for (const group of document.querySelectorAll<HTMLElement>('[data-code-group]')) {
    const triggers = group.querySelectorAll<HTMLButtonElement>('[data-code-tab-trigger]')
    const panels = group.querySelectorAll<HTMLElement>('[data-code-tab-panel]')
    if (triggers.length === 0 || panels.length === 0) {
      continue
    }

    for (const [index, trigger] of triggers.entries()) {
      trigger.addEventListener('click', () => activateTab(triggers, panels, index, false))
      trigger.addEventListener('keydown', (event) => {
        let next = index
        if (event.key === 'ArrowRight') {
          next = (index + 1) % triggers.length
        } else if (event.key === 'ArrowLeft') {
          next = (index - 1 + triggers.length) % triggers.length
        } else if (event.key === 'Home') {
          next = 0
        } else if (event.key === 'End') {
          next = triggers.length - 1
        } else {
          return
        }
        event.preventDefault()
        activateTab(triggers, panels, next, true)
      })
    }

    const copyBtn = group.querySelector<HTMLButtonElement>('[data-copy-group]')
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const activePanel = Array.from(panels).find((panel) => !panel.hidden) ?? panels[0] ?? null
        void copyWithFeedback(copyBtn, readPreText(activePanel))
      })
    }
  }
}

function initBeforeAfter(): void {
  for (const stage of document.querySelectorAll<HTMLElement>('[data-before-after]')) {
    const range = stage.querySelector<HTMLInputElement>('[data-before-after-range]')
    if (!range) {
      continue
    }
    const sync = () => {
      stage.style.setProperty('--pos', `${range.value}%`)
    }
    range.addEventListener('input', sync)
    sync()
  }
}

function createLightbox(): {
  open: (img: HTMLImageElement) => void
} {
  const dialog = document.createElement('dialog')
  dialog.className = 'blog-lightbox'
  dialog.setAttribute('aria-label', 'Zoomed image')

  const figure = document.createElement('figure')
  figure.className = 'lightbox-figure'

  const closeBtn = document.createElement('button')
  closeBtn.type = 'button'
  closeBtn.className = 'lightbox-close'
  closeBtn.textContent = 'Close'
  closeBtn.setAttribute('aria-label', 'Close zoomed image')
  closeBtn.addEventListener('click', () => dialog.close())

  const fullImg = document.createElement('img')
  const caption = document.createElement('figcaption')
  caption.className = 'lightbox-caption'

  figure.append(fullImg, caption)
  dialog.append(closeBtn, figure)
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      dialog.close()
    }
  })
  document.body.append(dialog)

  return {
    open(img: HTMLImageElement) {
      fullImg.src = img.currentSrc || img.src
      fullImg.alt = img.alt
      const note = img.dataset.caption ?? img.alt
      caption.textContent = note
      caption.hidden = note.length === 0
      dialog.showModal()
    },
  }
}

function initLightbox(): void {
  const images = Array.from(document.querySelectorAll<HTMLImageElement>('.prose img')).filter(
    (img) =>
      img.dataset.noZoom !== 'true' && !img.closest('[data-no-zoom], [data-before-after], a'),
  )
  if (images.length === 0) {
    return
  }

  const lightbox = createLightbox()
  for (const img of images) {
    img.dataset.zoomable = 'true'
    img.tabIndex = 0
    img.setAttribute('role', 'button')
    img.setAttribute('aria-label', img.alt ? `Zoom image: ${img.alt}` : 'Zoom image')
    img.addEventListener('click', () => lightbox.open(img))
    img.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        lightbox.open(img)
      }
    })
  }
}

function enhanceHeadingAnchors(): void {
  for (const heading of document.querySelectorAll<HTMLElement>('.prose h2[id], .prose h3[id]')) {
    if (heading.querySelector('.heading-anchor')) {
      continue
    }
    const anchor = document.createElement('a')
    anchor.className = 'heading-anchor'
    anchor.href = `#${heading.id}`
    anchor.textContent = '#'
    anchor.setAttribute('aria-label', `Link to ${heading.textContent ?? heading.id}`)
    heading.append(anchor)
  }
}

function wrapTables(): void {
  for (const table of document.querySelectorAll<HTMLTableElement>('.prose table')) {
    if (table.parentElement?.classList.contains('table-scroll')) {
      continue
    }
    const wrap = document.createElement('div')
    wrap.className = 'table-scroll'
    table.parentNode?.insertBefore(wrap, table)
    wrap.append(table)
  }
}

function initTocScrollspy(): void {
  const tocLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.toc a[href^="#"]'))
  if (tocLinks.length === 0 || typeof IntersectionObserver === 'undefined') {
    return
  }

  const byId = new Map<string, HTMLAnchorElement>()
  const targets: HTMLElement[] = []
  for (const link of tocLinks) {
    const id = link.getAttribute('href')?.slice(1)
    if (!id) {
      continue
    }
    const target = document.querySelector<HTMLElement>(`#${CSS.escape(id)}`)
    if (!target) {
      continue
    }
    byId.set(id, link)
    targets.push(target)
  }
  if (targets.length === 0) {
    return
  }

  const setActive = (id: string) => {
    for (const [key, link] of byId) {
      if (key === id) {
        link.setAttribute('aria-current', 'true')
      } else {
        link.removeAttribute('aria-current')
      }
    }
  }

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      const top = visible[0]
      if (top) {
        setActive(top.target.id)
      }
    },
    { rootMargin: '-12% 0px -72% 0px' },
  )

  for (const target of targets) {
    observer.observe(target)
  }
  const first = targets[0]
  if (first) {
    setActive(first.id)
  }
}

function initLazyEmbeds(): void {
  for (const stage of document.querySelectorAll<HTMLElement>('[data-embed-lazy]')) {
    const button = stage.querySelector<HTMLButtonElement>('[data-embed-launch]')
    const src = stage.dataset.src
    if (!(button && src)) {
      continue
    }
    const title = stage.dataset.title ?? 'Embedded app'
    const aspect = stage.dataset.aspect
    button.addEventListener('click', () => {
      const iframe = document.createElement('iframe')
      iframe.src = src
      iframe.title = title
      iframe.setAttribute(
        'sandbox',
        'allow-scripts allow-same-origin allow-forms allow-popups allow-pointer-lock',
      )
      iframe.allow = 'fullscreen; clipboard-write; cross-origin-isolated'
      if (
        (stage.dataset.credentialless === 'true' || globalThis.crossOriginIsolated) &&
        'credentialless' in HTMLIFrameElement.prototype
      ) {
        iframe.setAttribute('credentialless', '')
      }
      if (aspect) {
        iframe.style.aspectRatio = aspect
      }
      stage.replaceChildren(iframe)
      stage.removeAttribute('data-embed-lazy')
    })
  }
}

/** Wires interactive blog UI enhancements (code frames, tabs, sliders, lightbox, TOC scrollspy). */
export function initBlogUi(): void {
  enhanceCodeBlocks()
  initCodeGroups()
  initBeforeAfter()
  initLightbox()
  initLazyEmbeds()
  enhanceHeadingAnchors()
  wrapTables()
  initTocScrollspy()
}
